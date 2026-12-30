// The sickness that leaks out of an open gateway, laid over the picture of the
// world. It is a picture and nothing else: it reads the map, the flags
// `restored.d0N` and where the hero stands, and writes to none of them.
//
//   land.ts     where it may grow, how sick each room and screen is
//   net.ts      the roots: one net for a whole map, thicker toward the gateway
//   paint.ts    one screen of it in pixels, the beat in it, and its dying
//   flora.ts    sick leaves        nests.ts   pods and eyes
//   strains.ts  what each dungeon makes of it
//
// The renderer calls four hooks (ground, walls, crowns, air) and `tend` once a
// frame. Work is done ahead, a slice at a time: the net of a map when it is
// entered, then the screen in view, then its neighbours.

import { VIEW_H, VIEW_W } from '../../core/config';
import type { GameMap } from '../../core/mapFormat';
import { DUNGEONS } from '../../game/data';
import type { Game } from '../../game/game';
import type { SaveData } from '../../game/save';
import type { Actor } from '../../game/types';
import { onLost } from '../lost';
import { toCanvas } from '../art/autotile';
import { hash, Pix } from '../art/draw';
import { levelAt } from './flora';
import { effects } from '../fx/hooks';
import { LIE, surveying } from './land';
import { growNet, type Net } from './net';
import { EYE_H, EYE_W, moodOf, nestsOf, paintEye, paintPods, POD_H, POD_W, type Nest } from './nests';
import { BEAT, paintBeat, paintSheet, span, wither, type Sheet } from './paint';
import { strainOf, type Strain } from './strains';
import { grain, ink, noise, SH, SN, SW } from './tone';

type Canvas = HTMLCanvasElement;
interface Layer { cv: Canvas; ctx: CanvasRenderingContext2D; own: { img: ImageData; px: Uint32Array } | null }
/** One screen of it, ready to be laid down. */
interface Panel {
  map: GameMap;
  x: number; y: number; mask: number; used: number;
  sheet: Sheet; nests: Nest[];
  floor: Layer; high: Layer | null; crown: Layer | null;
  lit: [Layer, Layer]; was: number[]; step: number;
  haze: { mask: Layer; now: Layer; at: number } | null;
  /** When it was first laid down (it comes up softly if he was there already). */
  born: number;
  /** The dying: which gateways, since when, from where to where the front runs, how long, and the last step painted of each layer. */
  dead: number; from: number; run: [number, number]; long: number; shown: [number, number, number]; buds: Bud[];
}
/** A panel in this frame: where it lies on the picture, and how far it has come up. */
interface Laid { p: Panel; X: number; Y: number; a: number }
/** Something small and green that comes up where it has died: its foot in map pixels, whose land, when (seconds after the front), which. */
interface Bud { x: number; y: number; who: number; at: number; look: number }

/** Bits of the gateways that are open: bit n = the gateway of d0n. */
export function openGates(flags: { has(f: string): boolean }): number {
  let m = 0;
  for (const d of DUNGEONS) if (!flags.has(`restored.${d.id}`)) m |= 1 << Number(d.id.slice(2));
  return m;
}
export const infected = (map: GameMap): boolean => (map.kind === 'overworld' && map.properties.world === true) || (map.kind === 'dungeon' && /^d0[1-8]$/.test(String(map.properties.dungeon ?? '')));

/** Seconds the dying takes on a screen out of doors, and in the room of the gateway (it is over before the ring in the floor wakes: src/game/bossend.ts). */
export const DIE = { out: 2.1, room: 1.9 };
/** Seconds a screen takes to come up that was not ready in time. */
const RISE = 0.35;
/** The name of a screen, made once (asked for many times a frame). */
const names = new Map<number, string>();
const numbers = new Map<string, number>();
const numberOf = (m: GameMap): number => { let n = numbers.get(m.id); if (n === undefined) numbers.set(m.id, (n = numbers.size + 1)); return n; };
const keyOf = (m: GameMap, x: number, y: number): string => { const n = numberOf(m) * 65536 + (y / SH) * 256 + x / SW; let k = names.get(n); if (k === undefined) names.set(n, (k = `${m.id}:${x},${y}`)); return k; };
/** Milliseconds a frame may spend on work ahead: calm, while the screen in view is still missing, and behind a black picture. */
const SLICE = { ahead: 1.4, now: 4, dark: 11, held: 26 };
/** Longest that the game waits for a picture, in milliseconds: behind black, and before the picture slides on. After that it goes on, and the growth fades in when it comes. */
const PATIENCE = { black: 2500, slide: 1200 };
/** What stands for a while after the last flake: the new growth has a moment to itself. */
const REST = 1.6;
/** Screens kept: those in view and round them, and behind the doors at hand (15 at most), and one more. A screen is about 1.1 MB. */
export const KEEP = 16;
/** Pictures of screens that were put away, kept to be used again, because making one is dear: enough for two screens. */
const SPARE = 14;
const spare: Layer[] = [];
/** One sheet of paper for all pictures that are laid down once and stay as they are. */
let sheetOfAll: { img: ImageData; px: Uint32Array } | null = null;
function paper(ctx: CanvasRenderingContext2D): { img: ImageData; px: Uint32Array } { const img = ctx.createImageData(SW, SH); return { img, px: new Uint32Array(img.data.buffer) }; }
/** The pixels of a picture that is written again and again (the light, and whatever dies). The others do without. */
const pixels = (l: Layer): { img: ImageData; px: Uint32Array } => (l.own ??= paper(l.ctx));
const layer = (px?: Uint32Array): Layer => {
  let l = spare.pop();
  if (l) l.ctx.globalCompositeOperation = 'source-over';
  else {
    const cv = document.createElement('canvas');
    cv.width = SW; cv.height = SH;
    l = { cv, ctx: cv.getContext('2d')!, own: null };
  }
  if (px) { const all = (sheetOfAll ??= paper(l.ctx)); all.px.set(px); l.ctx.putImageData(all.img, 0, 0); }
  else l.ctx.clearRect(0, 0, SW, SH);
  return l;
};
export const kept = (): { panels: number; spare: number } => ({ panels: (rot as unknown as { panels: Map<string, unknown> }).panels.size, spare: spare.length });

/** The rift's own small creatures, as dark and as purple as what they stand on. */
const DIM = new Set(['rift_mite', 'd01_rift_mite', 'veil_shade']);

class Rot {
  /** False: not drawn at all (previews, comparisons). */
  on = true;
  private nets = new WeakMap<GameMap, Net>();
  private netJob: { map: GameMap; work: Generator<void, Net> } | null = null;
  private job: { key: string; map: GameMap; x: number; y: number; mask: number; work: Generator<void, Panel> } | null = null;
  private panels = new Map<string, Panel>();
  private map: GameMap | null = null;
  private game: Game | null = null;
  private turn = 0;
  private last = 0;
  /** Ways into other maps from the room he is in: their first screens are painted before he goes. */
  private ways = new WeakMap<GameMap, { x: number; y: number; map: GameMap; tx: number; ty: number }[]>();
  /** Gateways that have been shut while the land outside has not been seen to heal yet, and screens that have. */
  private owed = 0;
  private open = 0;
  private healed = new Map<string, number>();
  /** New growth on screens that have healed, for as long as he stays outside. */
  private grown = new Map<string, Bud[]>();
  /** The save this is about: another one is another land. */
  private save: SaveData | null = null;
  /** The picture that was written last: never two costly ones in one frame. */
  private wrote = -1;
  /** The gateway of the room he stands in was shut at this time. */
  private shut = -99;
  private gloom = 0;
  private bank: CanvasPattern | null = null;
  private pics = new Map<string, Canvas>();
  /** Milliseconds: the last frame of drawing, the last slice of work, the longest whole screen and net (for measuring). */
  readonly cost = { draw: 0, work: 0, paint: 0, net: 0, mostWork: 0 };
  private busy = 0;

  /** Milliseconds this frame has to spare for work ahead (the page measures it). */
  spare = SLICE.ahead;
  private heldFrom = 0;
  private held = false;
  /** It is waited for, and the clean land would show: the picture is black till then. */
  blind = false;

  /** The screens he sees now, and those he will see when the picture has stopped sliding. */
  private near(g: Game): readonly number[] {
    this.eyes.length = 0;
    this.inView(g, g.cam.x, g.cam.y, this.eyes);
    if (g.slide) { const to = g.camTarget(); this.inView(g, to.x, to.y, this.eyes); }
    return this.eyes;
  }
  private eyes: number[] = [];
  /** Something of it is missing that he would see. */
  private missing(g: Game): boolean {
    if (!this.on || g.mode !== 'play' || !g.map || this.map !== g.map || this.save !== g.save || !infected(g.map) || (this.open | this.owed) === 0 || g.cinema.covers(g)) return false;
    // (On the way out the old place is still in view, and it is going.)
    if (g.fade?.out) return false;
    if (!this.nets.has(g.map)) return g.map.kind === 'overworld' || ((this.open >> Number(String(g.map.properties.dungeon).slice(2))) & 1) === 1;
    const v = this.near(g);
    for (let i = 0; i < v.length; i += 2) if (this.wants(g, g.map, v[i]!, v[i + 1]!)) return true;
    return false;
  }
  /** The page asks before it lets the game go on: it was always there, so nobody may see it come. */
  holds(g: Game): boolean {
    const miss = this.missing(g), now = performance.now();
    if (!miss) this.heldFrom = 0;
    else if (this.heldFrom === 0) this.heldFrom = now;
    this.held = miss && now - this.heldFrom < (g.slide ? PATIENCE.slide : PATIENCE.black);
    this.blind = this.held && !g.slide && (!this.nets.has(g.map) || this.wants(g, g.map, Math.floor((g.p.x + 5) / SW) * SW, Math.floor((g.p.y + 4) / SH) * SH));
    return this.held;
  }

  /** Is a screen in view still to be worked out (behind a film, too)? Then no other work ahead comes before it. */
  first(g: Game): boolean {
    if (!this.on || !g.map || this.map !== g.map || !infected(g.map)) return false;
    if (!this.nets.has(g.map)) return true;
    const v = this.near(g);
    for (let i = 0; i < v.length; i += 2) if (this.wants(g, g.map, v[i]!, v[i + 1]!)) return true;
    return false;
  }

  /** Is this screen of the map he is on still to be worked out? */
  lacks(g: Game, x: number, y: number): boolean { return this.ours(g) && this.nets.has(g.map) && this.wants(g, g.map, x, y); }
  /** Is there work for the screens round him or behind the doors at hand? */
  working(g: Game): boolean {
    if (!this.ours(g)) return false;
    this.next(g);
    return this.job !== null;
  }
  private ours(g: Game): boolean { return this.on && this.map === g.map && this.save === g.save && this.open === openGates(g.flags); }

  /** Once per drawn frame, before the world is painted. `took`: milliseconds of the time to spare that are gone already. `least`: so many it may take in any case. */
  tend(g: Game, took = 0, least = 0): void {
    const t0 = performance.now() - took;
    this.least = least;
    this.step(g, t0);
    this.spent(t0);
  }
  private least = 0;
  private step(g: Game, t0: number): void {
    if (!this.on) return;
    this.cost.draw = 0;
    // (Another save in the same page is another land: nothing of the old one counts.)
    if (this.game !== g || this.save !== g.save) { this.game = g; this.save = g.save; this.wipe(g); this.map = null; this.gloom = 0; }
    const now = openGates(g.flags), gone = this.open & ~now;
    if (now & ~this.open) { this.clear(); for (const [k, v] of this.healed) this.healed.set(k, v & ~now); this.owed &= ~now; }
    this.open = now;
    if (gone) {
      // Shut before his eyes, in this very dungeon; anything else is not play (a tool, the console).
      const here = this.map === g.map && g.map?.kind === 'dungeon' && (gone >> Number(String(g.map.properties.dungeon).slice(2))) & 1;
      if (here) { this.owed |= gone; this.shut = g.time; } else this.wipe(g);
    }
    if (!g.map) return;
    if (this.map !== g.map) { this.map = g.map; this.shut = -99; this.grown.clear(); if (g.map.kind !== 'overworld' && !infected(g.map)) this.gloom = 0; }
    this.turn++;
    // A dying picture waits while a painted scene covers it.
    if (g.map && g.cinema.covers(g)) for (const p of this.panels.values()) if (p.dead) p.from += Math.max(0, g.time - this.last);
    this.last = g.time;
    if (!infected(g.map)) { this.next(g); if (this.job) this.work(g, t0 + this.spare); else this.ahead(g, t0 + this.spare); return; }
    // A gateway just shut while the game was loaded or the talks were skipped: nothing is owed twice.
    const net = this.nets.get(g.map), black = g.fade !== null && (g.fade.out ? g.fade.t : 1 - g.fade.t) > 0.8;
    if (!net) { this.grow(g, g.map, t0 + (this.held ? SLICE.held : black ? SLICE.dark : SLICE.now)); return; }
    let need = false;
    for (let v = this.near(g), i = 0; i < v.length; i += 2) if (this.wants(g, g.map, v[i]!, v[i + 1]!)) { need = true; this.start(g, net, g.map, v[i]!, v[i + 1]!, true); break; }
    if (!this.job) this.next(g);
    this.work(g, t0 + (this.held ? SLICE.held : g.fade !== null && (black || need) ? SLICE.dark : need ? Math.max(SLICE.now, this.spare) : Math.max(this.least, this.spare)));
    if (!this.job && !need) this.ahead(g, t0 + this.spare);
    // How deep in it he is, for the colour of the air: it comes and goes slowly.
    const p = this.panels.get(keyOf(g.map, Math.floor(g.p.x / SW) * SW, Math.floor(g.p.y / SH) * SH)), want = p && p.dead === 0 ? Math.max(0, p.sheet.mean - 0.34) * (g.boss && !g.boss.dead ? 0.5 : 1.5) : 0; // (a fight needs its warnings clear)
    this.gloom += Math.max(-0.012, Math.min(0.012, want - this.gloom));
  }
  /** Nothing missing in view: the screens round it, and those behind the doors of this room. */
  private next(g: Game): void {
    if (this.job) return;
    const cx = Math.round(g.cam.x / SW) * SW, cy = Math.round(g.cam.y / SH) * SH, net = this.nets.get(g.map);
    // (the one he is nearest to first, and the one he looks at before the one behind him)
    const u = g.p.x + 5 - cx, v = g.p.y + 4 - cy, way = g.p.facing;
    const round = ([[0, -1, v, 'up'], [0, 1, SH - v, 'down'], [1, 0, SW - u, 'right'], [-1, 0, u, 'left']] as const).map(([a, b, far, dir]) => ({ a, b, far: far - (dir === way ? 60 : 0) })).sort((p, q) => p.far - q.far);
    if (net) for (const { a, b } of round) {
      const x = cx + a * SW, y = cy + b * SH;
      if (x >= 0 && y >= 0 && x < g.map.width * 16 && y < g.map.height * 16 && this.wants(g, g.map, x, y)) return this.start(g, net, g.map, x, y, false);
    }
    // (In a large room the picture may go two ways at once.)
    if (net && g.map.kind !== 'overworld') for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const x = cx + a * SW, y = cy + b * SH;
      if (x >= 0 && y >= 0 && x < g.map.width * 16 && y < g.map.height * 16 && this.wants(g, g.map, x, y)) return this.start(g, net, g.map, x, y, false);
    }
    let list = this.ways.get(g.map);
    if (!list) {
      this.ways.set(g.map, (list = []));
      const add = (x: number, y: number, map: string, spawn: string): void => {
        const to = g.maps.get(map), e = to?.entities.find((o) => o.id === spawn);
        if (to && e && infected(to)) list!.push({ x: x * 16, y: y * 16, map: to, tx: Math.floor((e.x * 16) / SW) * SW, ty: Math.floor((e.y * 16) / SH) * SH });
      };
      for (const e of g.map.entities) {
        if (e.type === 'transition') add(e.x, e.y, String(e.props.targetMap ?? ''), String(e.props.targetSpawn ?? ''));
        // (the ring in the floor of the last room lifts him to the front door)
        if (e.type === 'wayring') add(e.x, e.y, 'overworld', `from_${String(e.props.dungeon ?? '')}`);
      }
    }
    for (const w of list) {
      const far = this.nets.get(w.map);
      if (far && Math.abs(w.x - g.p.x) < SW && Math.abs(w.y - g.p.y) < SH && this.wants(g, w.map, w.tx, w.ty)) return this.start(g, far, w.map, w.tx, w.ty, false);
    }
  }
  private spent(t0: number): void { this.cost.work = performance.now() - t0; this.cost.mostWork = Math.max(this.cost.mostWork, this.cost.work); }

  /** Forget all pictures (the layers are kept to be used again). */
  private clear(): void { for (const p of this.panels.values()) this.away(p); this.panels.clear(); this.job = null; }
  /** All pictures are lost, those kept to be used again as well. */
  lost(): void { this.clear(); spare.length = 0; sheetOfAll = null; this.bank = null; this.pics.clear(); }
  private away(p: Panel): void { for (const l of [p.floor, p.high, p.crown, p.lit[0], p.lit[1], p.haze?.mask, p.haze?.now]) if (l && spare.length < SPARE) { l.own = null; spare.push(l); } }
  /** Begin again with this save: what is open, and what has yet to be seen to heal. */
  private wipe(g: Game): void { this.clear(); this.healed.clear(); this.grown.clear(); this.shut = -99; this.open = openGates(g.flags); this.owed = 0; this.owe(g); }
  /** The painted story of the land that heals is still to come, or runs, or its circle has not opened yet: he must see the real thing after it. */
  private filmed(g: Game): boolean { return g.cinema.covers(g) || /^healed_/.test(g.cinema.id) || g.cinema.stage.iris < 1 || g.script.toCome(/^healed_/); }

  /** A save made between the closing and the way home: the land still has to be seen to heal. */
  private owe(g: Game): void {
    for (const d of DUNGEONS) if (g.flags.has(`restored.${d.id}`) && !g.flags.has(`seen.after_${d.id}`) && !g.flags.has(`seen.story_tier_${d.tier}`)) this.owed |= 1 << Number(d.id.slice(2));
  }
  /** Gateways whose growth is on a screen now: the open ones, and those it has yet to be seen to die of. */
  private maskFor(g: Game, map: GameMap, x: number, y: number): number {
    if (map.kind === 'overworld') return this.open | (this.owed & ~(this.healed.get(`${x},${y}`) ?? 0));
    const bit = 1 << Number(String(map.properties.dungeon).slice(2));
    // (Below, all rooms but the one of the gateway are clean at once.)
    return this.open & bit || (g.time - this.shut < DIE.room + 0.6 && map === g.map && this.panels.has(keyOf(map, x, y))) ? bit : 0;
  }
  /** Is there something to paint for this screen, and not painted yet (or painted for other gateways)? */
  private wants(g: Game, map: GameMap, x: number, y: number): boolean {
    const mask = this.maskFor(g, map, x, y), p = this.panels.get(keyOf(map, x, y));
    if (p) p.used = this.turn; // (who asks wants it: it is not put away next)
    return mask !== 0 && !p;
  }

  private grow(g: Game, map: GameMap, until: number): boolean {
    if (this.nets.has(map)) return true;
    if (this.netJob?.map !== map) {
      const d = String(map.properties.dungeon ?? ''), kin = d ? [...g.maps.values()].filter((m) => m.properties.dungeon === d) : [map];
      const lines = g.map === map ? [...g.wires, ...g.chains, ...g.lines].flatMap((w) => w.cells) : [];
      this.netJob = { map, work: (function* () { return yield* growNet(yield* surveying(map, lines, kin)); })() };
      this.busy = 0;
    }
    const t = performance.now();
    do {
      const r = this.netJob.work.next();
      if (r.done) { this.nets.set(map, r.value); this.netJob = null; break; }
    } while (performance.now() < until);
    this.busy += performance.now() - t;
    this.cost.net = Math.max(this.cost.net, this.busy);
    return this.nets.has(map);
  }
  /** Time left: the net of the world outside, long before he comes to where it shows. */
  ahead(g: Game, until: number): void {
    if (!this.on || typeof document === 'undefined') return;
    noise();
    const world = g.maps.get('overworld');
    if (world && !this.nets.has(world)) this.grow(g, world, until);
  }
  private start(g: Game, net: Net, map: GameMap, x: number, y: number, now: boolean): void {
    const key = keyOf(map, x, y);
    if (this.job && (this.job.key === key || !now)) return;
    const mask = this.maskFor(g, map, x, y);
    this.job = { key, map, x, y, mask, work: this.make(net, map, x, y, mask) };
    this.busy = 0;
  }
  private work(g: Game, until: number): void {
    const j = this.job;
    if (!j) return;
    const t = performance.now();
    do {
      const r = j.work.next();
      // (It fades in only where he has seen the place without it.)
      if (r.done) { this.job = null; r.value.born = this.held || this.heldFrom === 0 || !this.looksAt(g, j.key) ? -99 : g.time; r.value.used = this.turn; const old = this.panels.get(j.key); if (old) this.away(old); this.panels.set(j.key, r.value); this.trim(); break; }
    } while (performance.now() < until);
    this.busy += performance.now() - t;
    this.cost.paint = Math.max(this.cost.paint, this.busy);
  }
  private trim(): void {
    while (this.panels.size > KEEP) { let old = '', at = Infinity; for (const [k, p] of this.panels) if (p.used < at) { at = p.used; old = k; } this.away(this.panels.get(old)!); this.panels.delete(old); }
  }
  /** Paint a screen and make its pictures, a small step at a time. */
  private *make(net: Net, map: GameMap, x: number, y: number, mask: number): Generator<void, Panel> {
    const sheet = yield* paintSheet(net, mask, x, y);
    yield;
    const floor = layer(sheet.floor); yield;
    const high = sheet.high && layer(sheet.high); yield;
    const crown = sheet.crown && layer(sheet.crown); yield;
    const lit: [Layer, Layer] = [layer(), layer()]; yield;
    let haze: Panel['haze'] = null;
    if (sheet.air) { const m = new Uint32Array(SN); for (let k = 0; k < SN; k++) if (sheet.air[k]) m[k] = 0xffffffff; haze = { mask: layer(m), now: layer(), at: -1 }; yield; }
    const nests = nestsOf(net, mask, x, y);
    return { map, born: 0, x, y, mask, used: 0, sheet, nests, floor, high, crown, lit, was: [], step: -1, haze, dead: 0, from: 0, run: [0, 0], long: 1, shown: [-1, -1, -1], buds: [] };
  }

  /** The corners of the screens that a camera at (cx, cy) sees, two numbers each, added to `out`. */
  private inView(g: Game, cx: number, cy: number, out: number[]): void {
    for (let y = Math.max(0, Math.floor(cy / SH)) * SH; y < Math.min(cy + VIEW_H, g.map.height * 16); y += SH) for (let x = Math.max(0, Math.floor(cx / SW)) * SW; x < Math.min(cx + VIEW_W, g.map.width * 16); x += SW) out.push(x, y);
  }
  private looksAt(g: Game, key: string): boolean {
    const v: number[] = [];
    this.inView(g, g.cam.x, g.cam.y, v);
    for (let i = 0; i < v.length; i += 2) if (keyOf(g.map, v[i]!, v[i + 1]!) === key) return true;
    return false;
  }
  /** The panels in view, and where each is laid. The same list every time: read it before asking again. */
  private shown(g: Game, cx: number, cy: number): readonly Laid[] {
    const list = this.laid;
    list.length = 0;
    if (!this.on || this.map !== g.map || !infected(g.map)) return list;
    const v = this.spots;
    v.length = 0;
    this.inView(g, g.cam.x, g.cam.y, v);
    for (let i = 0; i < v.length; i += 2) {
      const p = this.panels.get(keyOf(g.map, v[i]!, v[i + 1]!));
      if (!p || (p.sheet.arms === 0 && p.sheet.worst === 0)) continue;
      p.used = this.turn;
      const l = (this.pool[list.length] ??= { p, X: 0, Y: 0, a: 1 });
      l.p = p; l.X = Math.round(p.x - cx); l.Y = Math.round(p.y - cy); l.a = Math.min(1, Math.max(0, (g.time - p.born) / RISE));
      list.push(l);
    }
    return list;
  }
  private laid: Laid[] = [];
  private pool: Laid[] = [];
  private spots: number[] = [];

  // ---------------------------------------------------------------- the dying
  /** Begin or go on with the dying of a panel; false when nothing of it is left. */
  private die(g: Game, p: Panel): boolean {
    const mask = p.mask & ~this.open;
    if (mask === 0) return true;
    const out = g.map.kind === 'overworld';
    if (p.dead !== mask) {
      // Out of doors it waits until he is there to see it: no fade, no moving picture, no scene over it or about to be.
      const here = !g.fade && !g.slide && g.p.x >= p.x && g.p.y >= p.y && g.p.x < p.x + SW && g.p.y < p.y + SH;
      if (out && (!here || this.filmed(g))) return true;
      p.dead = mask; p.from = out ? g.time + 0.2 : this.shut; p.run = span(p.sheet, mask); p.shown = [-1, -1, -1];
      if (!out) { let a = Infinity, b = 0; for (const o of this.panels.values()) if (o.map === g.map) { const [u, v] = span(o.sheet, mask); if (v > 0) { a = Math.min(a, u); b = Math.max(b, v); } } p.run = [a === Infinity ? 0 : a, b]; }
      p.long = out ? DIE.out : DIE.room;
      if (out) p.buds = this.sow(p, mask);
    }
    const t = (g.time - p.from) / p.long;
    if (t < 0) return true;
    if (t > 1 && g.time - p.from > p.long + REST) {
      if (out) { const key = `${p.x},${p.y}`; this.healed.set(key, (this.healed.get(key) ?? 0) | mask); if (p.buds.length > 0) this.grown.set(keyOf(p.map, p.x, p.y), p.buds); }
      if ((p.mask & this.open) === 0) { this.away(p); this.panels.delete(keyOf(p.map, p.x, p.y)); return false; }
      // Another gateway's growth is on this screen as well: that stays as it is.
      const left = (l: Layer | null, src: Uint32Array | null): void => { if (l && src) { wither(src, p.sheet, mask, p.run[1] + 1, p.x, p.y, pixels(l).px); l.ctx.putImageData(pixels(l).img, 0, 0); src.set(pixels(l).px); l.own = null; } };
      left(p.floor, p.sheet.floor); left(p.high, p.sheet.high); left(p.crown, p.sheet.crown);
      p.sheet.beat = p.sheet.beat.map((b) => { const keep: number[] = []; for (let q = 0; q < b.length; q += 4) if (!((mask >> p.sheet.whose[b[q + 1]! * SW + b[q]!]!) & 1)) keep.push(b[q]!, b[q + 1]!, b[q + 2]!, b[q + 3]!); return Int16Array.from(keep); });
      p.nests = p.nests.filter((o) => !((mask >> o.who) & 1));
      p.mask &= this.open; p.dead = 0; p.buds = [];
      // (the air clears of what has gone, for good)
      const net = this.nets.get(p.map);
      let sum = 0;
      if (net) for (let c = 0; c < 90; c++) { const q = ((p.y >> 4) + ((c / 10) | 0)) * p.map.width + (p.x >> 4) + (c % 10); if ((this.open >> net.whose[q]!) & 1) sum += net.ill[q]!; }
      p.sheet.mean = sum / 90; p.haze = null;
      return true;
    }
    // (One layer in a frame, the one that is furthest behind.)
    const step = Math.min(15 * p.long, Math.floor((g.time - p.from) * 15)), layers = [[p.floor, p.sheet.floor], [p.high, p.sheet.high], [p.crown, p.sheet.crown]] as const;
    let i = -1;
    for (let q = 0; q < 3; q++) if (layers[q]![0] && layers[q]![1] && p.shown[q]! < step && (i < 0 || p.shown[q]! < p.shown[i]!)) i = q;
    if (i < 0) return true;
    p.shown[i] = step;
    const front = p.run[0] + (p.run[1] - p.run[0]) * Math.min(1, step / (15 * p.long)), [l, src] = layers[i]!;
    wither(src!, p.sheet, mask, front, p.x, p.y, pixels(l!).px);
    l!.ctx.putImageData(pixels(l!).img, 0, 0);
    return true;
  }
  /** Where something will come up on this screen: on open ground that was sick, away from each other and from everything that matters. */
  private sow(p: Panel, mask: number): Bud[] {
    const out: Bud[] = [], net = this.nets.get(p.map), W = p.map.width;
    if (!net) return out;
    const free = (x: number, y: number): boolean => net.land.lie[(y >> 4) * W + (x >> 4)] === LIE.open;
    for (let i = 0; i < 160 && out.length < 14; i++) {
      const x = 8 + Math.floor(hash(i, p.x + p.y * 3, 97) * (SW - 16)), y = 12 + Math.floor(hash(i, p.x + p.y * 3, 98) * (SH - 18)), k = y * SW + x, who = p.sheet.whose[k]!, X = p.x + x, Y = p.y + y;
      if (p.sheet.when[k] === 0 || !((mask >> who) & 1) || !free(X - 4, Y - 7) || !free(X + 4, Y - 7) || !free(X - 4, Y + 1) || !free(X + 4, Y + 1) || out.some((o) => Math.hypot(o.x - X, (o.y - Y) * 1.3) < 19)) continue;
      out.push({ x: X, y: Y, who, at: Math.max(0, ((p.sheet.when[k]! + 150 - p.run[0]) / Math.max(1, p.run[1] - p.run[0])) * p.long) + hash(i, 3, 99) * 0.25, look: i });
    }
    return out;
  }
  private front(g: Game, p: Panel): number { return p.run[0] + (p.run[1] - p.run[0]) * Math.min(1, Math.max(0, (g.time - p.from) / p.long)); }

  // ---------------------------------------------------------------- the four hooks
  /** Right after the ground. */
  ground(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now(), level = effects.quality.level;
    if (this.grown.size > 0 && g.map) for (const [k, b] of this.grown) if (k.startsWith(`${g.map.id}:`)) this.buds(ctx, b, 99, cx, cy);
    for (const { p, X, Y, a } of this.shown(g, cx, cy)) {
      ctx.globalAlpha = a;
      if (!this.die(g, p)) { this.buds(ctx, this.grown.get(keyOf(g.map, p.x, p.y)) ?? [], 99, cx, cy); continue; }
      ctx.drawImage(p.floor.cv, X, Y);
      if (p.dead) { this.ripple(ctx, g, p, cx, cy); this.buds(ctx, p.buds, g.time - p.from, cx, cy); continue; }
      if (level === 0) continue;
      // A slow swallow toward the gateway; half steps are not seen, so the light is written anew eleven times a second at most, and half as often where time is short.
      const at = level > 2 ? (Math.floor(g.time * 11) * 2) % BEAT : (Math.floor(g.time * 5.5) * 4) % BEAT;
      if (p.step !== at) {
        p.step = at; this.wrote = this.turn;
        const [lo, hi] = paintBeat(p.sheet, at, [pixels(p.lit[0]).px, pixels(p.lit[1]).px], p.was, g.save.settings.reduceFlash);
        for (const [l, r] of [[p.lit[0], lo], [p.lit[1], hi]] as const) if (r[2] >= r[0]) l.ctx.putImageData(pixels(l).img, 0, 0, r[0], r[1], r[2] - r[0] + 1, r[3] - r[1] + 1);
      }
      ctx.drawImage(p.lit[0].cv, X, Y);
    }
    ctx.globalAlpha = 1;
    this.cost.draw += performance.now() - t0;
  }
  /** Right after walls, rock and the lower halves of the trees. */
  walls(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now();
    for (const { p, X, Y, a } of this.shown(g, cx, cy)) {
      ctx.globalAlpha = a;
      if (p.high) { ctx.drawImage(p.high.cv, X, Y); if (!p.dead && p.sheet.climbs && effects.quality.level > 0) ctx.drawImage(p.lit[1].cv, X, Y); }
      for (const o of p.nests) this.nest(ctx, g, p, o, cx, cy);
    }
    ctx.globalAlpha = 1;
    this.cost.draw += performance.now() - t0;
  }
  /** Right after the crowns. */
  crowns(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now();
    for (const { p, X, Y, a } of this.shown(g, cx, cy)) if (p.crown) { ctx.globalAlpha = a; ctx.drawImage(p.crown.cv, X, Y); }
    ctx.globalAlpha = 1;
    this.cost.draw += performance.now() - t0;
  }
  /** Haze at everybody's feet. */
  haze(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number, foes: readonly Actor[] = g.actors): void {
    if (!this.on || this.map !== g.map || !infected(g.map)) return;
    this.breath(ctx, g, cx, cy, foes);
    // (Nothing may lie over the warnings of a guardian.)
    if (effects.quality.level < 2 || (g.boss && !g.boss.dead)) return;
    const t0 = performance.now();
    for (const { p, X, Y, a } of this.shown(g, cx, cy)) {
      const h = p.haze;
      if (!h || p.dead) continue;
      // (it drifts five pixels a second, in whole pixels)
      const at = Math.floor(g.time * 5) % 128;
      if (h.at < 0 || (h.at !== at && this.wrote !== this.turn)) {
        h.at = at;
        const c = h.now.ctx;
        c.globalCompositeOperation = 'copy';
        c.drawImage(h.mask.cv, 0, 0);
        c.globalCompositeOperation = 'source-in';
        c.fillStyle = (this.bank ??= c.createPattern(hazeBank(), 'repeat')!);
        c.setTransform(1, 0, 0, 1, -((p.x + at) % 128), -(p.y % 128));
        c.fillRect((p.x + at) % 128, p.y % 128, SW, SH);
        c.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.globalAlpha = a;
      ctx.drawImage(h.now.cv, X, Y);
    }
    ctx.globalAlpha = 1;
    this.cost.draw += performance.now() - t0;
  }
  /** The skin on a piece of water, once more: over the feet of whoever wades there (render.ts puts the water back over them). */
  over(ctx: CanvasRenderingContext2D, cx: number, cy: number, x: number, y: number, w: number, h: number): void {
    if (this.game?.map) for (const { p, X, Y, a: up } of this.shown(this.game, cx, cy)) {
      const a = Math.max(x, X), b = Math.max(y, Y), W = Math.min(x + w, X + SW) - a, H = Math.min(y + h, Y + SH) - b;
      if (W <= 0 || H <= 0) continue;
      ctx.globalAlpha = up;
      ctx.drawImage(p.floor.cv, a - X, b - Y, W, H, a, b, W, H);
      ctx.globalAlpha = 1;
    }
  }
  /** Dark creatures on dark ground: where one stands on it there is a torn, paler breath of haze low behind it, so that none is overlooked. */
  private breath(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number, foes: readonly Actor[]): void {
    const net = this.nets.get(g.map), t = noise();
    if (!net) return;
    for (const a of foes) {
      if (a.type !== 'enemy' || a.dead || a.remove || a.off || a.d.veiled === true || !DIM.has(String(a.props.kind))) continue;
      const mx = a.x + a.w / 2, my = a.y + a.h / 2, c = Math.floor(my / 16) * g.map.width + Math.floor(mx / 16), x = Math.round(mx - cx), y = Math.round(my - cy);
      if (x < -16 || y < -16 || x > VIEW_W + 16 || y > VIEW_H + 16 || (net.ill[c] ?? 0) < 0.4 || !((this.open >> net.whose[c]!) & 1)) continue;
      const p = this.panels.get(keyOf(g.map, Math.floor(mx / SW) * SW, Math.floor(my / SH) * SH));
      if (!p || p.dead) continue;
      let on = 0;
      for (const [u, v] of [[-7, 4], [0, 6], [7, 4], [-5, -4], [5, -4]] as const) { const X = Math.floor(mx + u) - p.x, Y = Math.floor(my + v) - p.y; if (X >= 0 && Y >= 0 && X < SW && Y < SH && p.sheet.floor[Y * SW + X]) on++; }
      if (on < 2) continue;
      const look = Math.floor(g.time * 2.5) % 3, was = ctx.globalAlpha;
      ctx.globalAlpha = on / 5;
      ctx.drawImage(this.pic(`breath${look}`, 30, 18, (q) => { for (let v = 0; v < 18; v++) for (let u = 0; u < 30; u++) { const d = Math.hypot((u + 0.5 - 15) / 15, (v + 0.5 - 9) / 9) + (grain(t.n8, u + look * 5, v * 2 + 40) - 0.5) * 0.9; if (d < 0.86) q.px(u, v, d < 0.56 ? '#cdb4dc8c' : '#b294c84c'); } }), x - 15, y - 9);
      ctx.globalAlpha = was;
    }
  }
  /** What rises off the thick of it, and the dimmer colour of the air there. Before the light. */
  air(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    if (!this.on || !g.map || !infected(g.map)) return;
    const t0 = performance.now(), level = effects.quality.level;
    const deep = Math.round(this.gloom * 12) / 12;
    if (deep > 0) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${Math.round(255 - 52 * deep)},${Math.round(255 - 74 * deep)},${Math.round(255 - 30 * deep)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalCompositeOperation = 'source-over';
    }
    const net = this.nets.get(g.map), many = [0, 6, 12, 18][level]!;
    if (net) for (let i = 0; i < many; i++) {
      const m = (this.dust[i] ??= { k: -1, x: 0, y: 0, least: 0, u: hash(i, 1, 951) }), life = 5 + (i % 4), u = g.time / life + m.u, k = Math.floor(u), t = u - k;
      // (Its place is thrown once in its life.)
      if (m.k !== k) { m.k = k; m.x = hash(i, k, 952) * SW; m.y = 6 + hash(i, k, 953) * (SH - 6); m.least = 0.36 + hash(i, k, 954) * 0.4; }
      const wx = Math.floor(cx / SW + 0.5) * SW + m.x, wy = Math.floor(cy / SH + 0.5) * SH + m.y, c = Math.floor(wy / 16) * g.map.width + Math.floor(wx / 16), who = net.whose[c] ?? 0;
      if (!((this.open >> who) & 1) || (net.ill[c] ?? 0) < m.least) continue;
      const s = strainOf(who), X = Math.round(wx - cx + Math.sin(t * 7 + i) * 3), Y = Math.round(wy - cy - t * 30 * s.drift), size = i % 4 === 0 && t > 0.15 && t < 0.7 ? 2 : 1;
      ctx.fillStyle = t < 0.12 || t > 0.82 || i % 3 === 0 ? s.mote[1] : s.mote[0];
      ctx.fillRect(X, Y, size, size);
    }
    this.cost.draw += performance.now() - t0;
  }

  private dust: { k: number; x: number; y: number; least: number; u: number }[] = [];
  private pic(key: string, w: number, h: number, paint: (p: Pix) => void): Canvas {
    let c = this.pics.get(key);
    if (!c) { const p = new Pix(w, h); paint(p); this.pics.set(key, (c = toCanvas([p])!)); }
    return c;
  }
  private nest(ctx: CanvasRenderingContext2D, g: Game, p: Panel, o: Nest, cx: number, cy: number): void {
    const dies = (p.dead >> o.who) & 1;
    let far = Math.hypot(g.p.x + 5 - o.x, g.p.y + 4 - o.y);
    for (const s of g.shots) far = Math.min(far, Math.hypot(s.x - o.x, s.y - o.y));
    const s = strainOf(o.who), late = dies ? this.front(g, p) - o.when : 0;
    // It shuts, shrinks, and drops off the wall with the rest.
    if (late > 90 || (late > 60 && Math.floor(g.time * 15) % 2 === 0)) return;
    const mood = late > 0 ? (o.eye ? 0 : 2) : moodOf(o, far, g.time);
    if (o.eye) {
      const dx = g.p.x + 5 - o.x, dy = g.p.y + 4 - o.y, gx = Math.abs(dx) < 12 || mood === 0 ? 0 : Math.sign(dx), gy = Math.abs(dy) < 12 || mood === 0 ? 0 : Math.sign(dy);
      ctx.drawImage(this.pic(`e${mood}${gx}${gy}${o.big}${o.who}${o.look % 3}`, EYE_W, EYE_H, (q) => paintEye(q, mood, gx, gy, o.big, s, o.look % 3)), Math.round(o.x - 10 - cx), Math.round(o.y - 8 - cy));
    } else ctx.drawImage(this.pic(`p${o.look % 5}${mood}${o.who}`, POD_W, POD_H, (q) => paintPods(q, o.look % 5, mood, s)), Math.round(o.x - 11 - cx), Math.round(o.y - 20 - cy));
  }
  /** Where it has gone something small comes up and opens, as things grow in that place. */
  private buds(ctx: CanvasRenderingContext2D, list: readonly Bud[], since: number, cx: number, cy: number): void {
    for (const b of list) {
      const age = since - b.at;
      if (age < 0) continue;
      const s = strainOf(b.who), kinds = s.blooms, kind = b.look % kinds.length, f = age < 0.16 ? 0 : age < 0.34 ? 1 : 2;
      ctx.drawImage(this.pic(`b${b.who}${kind}${f}`, 7, 9, (q) => paintBloom(q, kinds[kind]!, f, s)), Math.round(b.x - 3 - cx), Math.round(b.y - 8 - cy));
    }
  }
  /** One breath of light over the ground, outward from the door, when the last of it has fallen. */
  private ripple(ctx: CanvasRenderingContext2D, g: Game, p: Panel, cx: number, cy: number): void {
    const t = (g.time - p.from - p.long * 0.86) / 1.1, net = this.nets.get(p.map);
    if (t < 0 || t > 1 || !net) return;
    net.land.hearts.forEach((h) => {
      const mx = h.x * 16 + 8, my = h.y * 16 + 14;
      if (!((p.dead >> h.who) & 1) || mx < p.x || my < p.y || mx > p.x + SW || my > p.y + SH) return;
      const [light, soft] = strainOf(h.who).green, r = 8 + 150 * (1 - (1 - t) ** 1.7), was = ctx.globalAlpha;
      for (let i = 0; i < 2; i++) {
        const R = r - i * 5;
        if (R < 6) continue;
        ctx.fillStyle = i === 0 ? light : soft;
        ctx.globalAlpha = Math.min(1, (1 - t) * 1.7) * (i === 0 ? 0.85 : 0.5) * (g.save.settings.reduceFlash ? 0.6 : 1);
        // (short strokes with gaps, only on open ground: a light on the grass, not a ring in the air)
        const n = Math.round(R * 2.2);
        for (let q = 0; q < n; q++) {
          if (hash(q >> 2, i, 96) < 0.3) continue;
          const a = (q / n) * Math.PI * 2, X = Math.round(mx + Math.cos(a) * R), Y = Math.round(my + Math.sin(a) * R * 0.72);
          if (X < p.x || Y < p.y || X >= p.x + SW || Y >= p.y + SH || net.land.lie[(Y >> 4) * p.map.width + (X >> 4)] !== LIE.open) continue;
          ctx.fillRect(Math.round(X - cx), Math.round(Y - cy), 2, i === 0 ? 2 : 1);
        }
      }
      ctx.globalAlpha = was;
    });
  }
  /** Is the tree or bush on this cell sick to see? */
  ails(g: Game, tx: number, ty: number): boolean {
    const net = this.on && this.map === g.map ? this.nets.get(g.map) : undefined, c = ty * g.map.width + tx, p = net && this.panels.get(keyOf(g.map, Math.floor(tx / 10) * SW, Math.floor(ty / 9) * SH));
    return !!net && !!p && p.dead === 0 && ((this.open >> net.whose[c]!) & 1) === 1 && levelAt(net.ill[c]!, tx, ty) > 0;
  }
  /** What lies over a piece of the map (x, y, W, H), once more and moved aside by `dx`: for a tree that shivers. `top`: over its crown. */
  shiver(ctx: CanvasRenderingContext2D, cx: number, cy: number, x: number, y: number, W: number, H: number, dx: number, top: boolean): void {
    if (!this.game?.map) return;
    for (const { p, X, Y, a: up } of this.shown(this.game, cx, cy)) {
      const l = top ? p.crown : p.high, a = Math.max(0, x - p.x), b = Math.max(0, y - p.y), w = Math.min(SW, x - p.x + W) - a, h = Math.min(SH, y - p.y + H) - b;
      if (!l || w <= 0 || h <= 0) continue;
      ctx.globalAlpha = up;
      ctx.drawImage(l.cv, a, b, w, h, X + a + dx, Y + b, w, h);
      ctx.globalAlpha = 1;
    }
  }
}
/** A small plant that opens in three steps. The rows are the open one; its last row stands on the ground. */
function paintBloom(q: Pix, rows: readonly string[], f: number, s: Strain): void {
  const key: Record<string, string> = { G: s.green[0], g: s.green[1], d: s.stem, o: s.heart }, n = rows.length, keep = f === 0 ? 2 : f === 1 ? Math.ceil(n * 0.66) : n;
  rows.slice(n - keep).forEach((row, v) => { for (let u = 0; u < row.length; u++) { const c = key[row[u]!]; if (c && (f === 2 || v > 0 || Math.abs(u - (row.length >> 1)) < 1)) q.px(3 - (row.length >> 1) + u, 9 - keep + v, c); } });
}
/** A bank of low haze that repeats: long flat tongues in two strengths, hard edges. */
function hazeBank(): Canvas {
  const t = noise(), cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(128, 128), px = new Uint32Array(img.data.buffer), a = ink('#9a62b0', 92), b = ink('#7c4c9a', 56);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = grain(t.n16, x, y * 2) * 0.7 + grain(t.n8, x, y * 2 + 37) * 0.3; px[y * 128 + x] = v > 0.68 ? a : v > 0.56 ? b : 0; }
  ctx.putImageData(img, 0, 0);
  return cv;
}
export const rot = new Rot();
onLost(() => rot.lost());
