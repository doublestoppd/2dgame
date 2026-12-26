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
import { toCanvas } from '../art/autotile';
import { hash, Pix } from '../art/draw';
import { effects } from '../fx/hooks';
import { survey } from './land';
import { growNet, type Net } from './net';
import { EYE_H, EYE_W, moodOf, nestsOf, paintEye, paintPods, POD_H, POD_W, type Nest } from './nests';
import { BEAT, paintBeat, paintSheet, span, wither, type Sheet } from './paint';
import { strainOf } from './strains';
import { grain, ink, noise, SH, SN, SW } from './tone';

type Canvas = HTMLCanvasElement;
interface Layer { cv: Canvas; ctx: CanvasRenderingContext2D; img: ImageData; px: Uint32Array }
/** One screen of it, ready to be laid down. */
interface Panel {
  map: GameMap;
  x: number; y: number; mask: number; used: number;
  sheet: Sheet; nests: Nest[];
  floor: Layer; high: Layer | null; crown: Layer | null;
  lit: [Layer, Layer]; was: number[]; step: number;
  haze: { mask: Canvas; now: Layer; at: number } | null;
  /** When it was first laid down (it comes up softly if he was there already). */
  born: number;
  /** The dying: which gateways, since when, from where to where the front runs, how long, and the last step painted. */
  dead: number; from: number; run: [number, number]; long: number; shown: number; buds: number[];
}

/** Bits of the gateways that are open: bit n = the gateway of d0n. */
export function openGates(flags: { has(f: string): boolean }): number {
  let m = 0;
  for (const d of DUNGEONS) if (!flags.has(`restored.${d.id}`)) m |= 1 << Number(d.id.slice(2));
  return m;
}
export const infected = (map: GameMap): boolean => map.kind === 'overworld' || (map.kind === 'dungeon' && /^d0[1-8]$/.test(String(map.properties.dungeon ?? '')));

/** Seconds the dying takes on a screen out of doors, and in the room of the gateway (it is over before the ring in the floor wakes: src/game/bossend.ts). */
export const DIE = { out: 2.1, room: 1.9 };
/** Seconds a screen takes to come up that was not ready in time. */
const RISE = 0.35;
const keyOf = (m: GameMap, x: number, y: number): string => `${m.id}:${x},${y}`;
/** Milliseconds a frame may spend on work ahead: calm, while the screen in view is still missing, and behind a black picture. */
const SLICE = { ahead: 1.4, now: 5, dark: 11 };
const KEEP = 14;

const layer = (px?: Uint32Array): Layer => {
  const cv = document.createElement('canvas');
  cv.width = SW; cv.height = SH;
  const ctx = cv.getContext('2d')!, img = ctx.createImageData(SW, SH), l = { cv, ctx, img, px: new Uint32Array(img.data.buffer) };
  if (px) { l.px.set(px); ctx.putImageData(img, 0, 0); }
  return l;
};

/** The rift's own small creatures, as dark and as purple as what they stand on. */
const DIM = new Set(['rift_mite', 'd01_rift_mite', 'veil_shade']);

class Rot {
  /** False: not drawn at all (previews, comparisons). */
  on = true;
  private nets = new WeakMap<GameMap, Net>();
  private netJob: { map: GameMap; work: Generator<void, Net> } | null = null;
  private job: { key: string; map: GameMap; x: number; y: number; mask: number; net: Net; work: Generator<void, Sheet> } | null = null;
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
  private healed = new Set<string>();
  /** The gateway of the room he stands in was shut at this time. */
  private shut = -99;
  private gloom = 0;
  private bank: Canvas | null = null;
  private pics = new Map<string, Canvas>();
  /** Milliseconds: the last frame of drawing, the last slice of work, the longest whole screen and net (for measuring). */
  readonly cost = { draw: 0, work: 0, paint: 0, net: 0, mostWork: 0 };
  private busy = 0;

  /** Once per drawn frame, before the world is painted. */
  tend(g: Game): void {
    if (!this.on) return;
    this.cost.draw = 0;
    const t0 = performance.now();
    if (this.game !== g) { this.game = g; this.open = openGates(g.flags); this.owed = 0; this.healed.clear(); this.owe(g); this.map = null; }
    const now = openGates(g.flags), gone = this.open & ~now;
    if (now & ~this.open) { this.panels.clear(); this.job = null; this.healed.clear(); this.owed &= ~now; }
    this.open = now;
    if (gone) {
      // Shut before his eyes, in this very dungeon; anything else is another save being loaded.
      const here = this.map === g.map && g.map?.kind === 'dungeon' && (gone >> Number(String(g.map.properties.dungeon).slice(2))) & 1;
      if (here) { this.owed |= gone; this.shut = g.time; } else { this.panels.clear(); this.job = null; this.healed.clear(); this.owed = 0; this.owe(g); }
    }
    if (!g.map) return;
    if (this.map !== g.map) { this.map = g.map; this.shut = -99; if (g.map.kind !== 'overworld' && !infected(g.map)) this.gloom = 0; }
    this.turn++;
    // A dying picture waits while a painted scene covers it.
    if (g.map && g.cinema.covers(g)) for (const p of this.panels.values()) if (p.dead) p.from += Math.max(0, g.time - this.last);
    this.last = g.time;
    if (!infected(g.map)) { this.next(g); if (this.job) this.work(g, t0 + SLICE.ahead); else this.ahead(g, t0 + SLICE.ahead); return; }
    // A gateway just shut while the game was loaded or the talks were skipped: nothing is owed twice.
    const net = this.nets.get(g.map), black = g.fade !== null && (g.fade.out ? g.fade.t : 1 - g.fade.t) > 0.8;
    if (!net) { this.grow(g, g.map, t0 + (black ? SLICE.dark : SLICE.now)); this.spent(t0); return; }
    let need = false;
    for (const [x, y] of this.inView(g)) if (this.wants(g, g.map, x, y)) { need = true; this.start(g, net, g.map, x, y, true); break; }
    if (!this.job) this.next(g);
    this.work(g, t0 + (g.fade !== null && (black || need) ? SLICE.dark : need ? SLICE.now : SLICE.ahead));
    if (!this.job && !need) this.ahead(g, t0 + SLICE.ahead);
    this.spent(t0);
    // How deep in it he is, for the colour of the air: it comes and goes slowly.
    const p = this.panels.get(keyOf(g.map, Math.floor(g.p.x / SW) * SW, Math.floor(g.p.y / SH) * SH)), want = p && p.dead === 0 ? Math.max(0, p.sheet.mean - 0.34) * 1.5 : 0;
    this.gloom += Math.max(-0.012, Math.min(0.012, want - this.gloom));
  }
  /** Nothing missing in view: the screens round it, and those behind the doors of this room. */
  private next(g: Game): void {
    if (this.job) return;
    const cx = Math.round(g.cam.x / SW) * SW, cy = Math.round(g.cam.y / SH) * SH, net = this.nets.get(g.map);
    if (net) for (const [a, b] of [[0, -1], [0, 1], [1, 0], [-1, 0]] as const) {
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

  /** A save made between the closing and the way home: the land still has to be seen to heal. */
  private owe(g: Game): void {
    for (const d of DUNGEONS) if (g.flags.has(`restored.${d.id}`) && !g.flags.has(`seen.after_${d.id}`) && !g.flags.has(`seen.story_tier_${d.tier}`)) this.owed |= 1 << Number(d.id.slice(2));
  }
  /** Gateways whose growth is on a screen now: the open ones, and those it has yet to be seen to die of. */
  private maskFor(g: Game, map: GameMap, x: number, y: number): number {
    if (map.kind === 'overworld') return this.open | (this.healed.has(`${x},${y}`) ? 0 : this.owed);
    const bit = 1 << Number(String(map.properties.dungeon).slice(2));
    // (Below, all rooms but the one of the gateway are clean at once.)
    return this.open & bit || (g.time - this.shut < DIE.room + 0.6 && map === g.map && this.panels.has(keyOf(map, x, y))) ? bit : 0;
  }
  /** Is there something to paint for this screen, and not painted yet (or painted for other gateways)? */
  private wants(g: Game, map: GameMap, x: number, y: number): boolean {
    const mask = this.maskFor(g, map, x, y), p = this.panels.get(keyOf(map, x, y));
    return mask !== 0 && !p;
  }

  private grow(g: Game, map: GameMap, until: number): boolean {
    if (this.nets.has(map)) return true;
    if (this.netJob?.map !== map) {
      const d = String(map.properties.dungeon ?? ''), kin = d ? [...g.maps.values()].filter((m) => m.properties.dungeon === d) : [map];
      const lines = g.map === map ? [...g.wires, ...g.chains, ...g.lines].flatMap((w) => w.cells) : [];
      this.netJob = { map, work: growNet(survey(map, lines, kin)) };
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
    this.job = { key, map, x, y, mask, net, work: paintSheet(net, mask, x, y) };
    this.busy = 0;
  }
  private work(g: Game, until: number): void {
    const j = this.job;
    if (!j) return;
    const t = performance.now();
    do {
      const r = j.work.next();
      if (r.done) { this.job = null; this.panels.set(j.key, this.panel(j.net, j.map, j.x, j.y, j.mask, r.value, g.time)); this.trim(); break; }
    } while (performance.now() < until);
    this.busy += performance.now() - t;
    this.cost.paint = Math.max(this.cost.paint, this.busy);
  }
  private trim(): void {
    while (this.panels.size > KEEP) { let old = '', at = Infinity; for (const [k, p] of this.panels) if (p.used < at) { at = p.used; old = k; } this.panels.delete(old); }
  }
  private panel(net: Net, map: GameMap, x: number, y: number, mask: number, sheet: Sheet, born: number): Panel {
    const p: Panel = { map, born, x, y, mask, used: this.turn, sheet, nests: nestsOf(net, mask, x, y), floor: layer(sheet.floor), high: sheet.high && layer(sheet.high), crown: sheet.crown && layer(sheet.crown), lit: [layer(), layer()], was: [], step: -1, haze: null, dead: 0, from: 0, run: [0, 0], long: 1, shown: -1, buds: [] };
    if (sheet.air) { const m = new Uint32Array(SN); for (let k = 0; k < SN; k++) if (sheet.air[k]) m[k] = 0xffffffff; p.haze = { mask: layer(m).cv, now: layer(), at: -1 }; }
    return p;
  }

  private *inView(g: Game): Generator<readonly [number, number]> {
    const cx = g.cam.x, cy = g.cam.y;
    for (let y = Math.max(0, Math.floor(cy / SH)) * SH; y < Math.min(cy + VIEW_H, g.map.height * 16); y += SH) for (let x = Math.max(0, Math.floor(cx / SW)) * SW; x < Math.min(cx + VIEW_W, g.map.width * 16); x += SW) yield [x, y];
  }
  private *shown(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): Generator<readonly [Panel, number, number]> {
    if (!this.on || this.map !== g.map || !infected(g.map)) return;
    for (const [x, y] of this.inView(g)) { const p = this.panels.get(keyOf(g.map, x, y)); if (p && (p.sheet.arms > 0 || p.sheet.worst > 0)) { if (p.used < this.turn - 1 && g.time - p.born > RISE) p.born = -99; p.used = this.turn; ctx.globalAlpha = Math.min(1, Math.max(0, (g.time - p.born) / RISE)); yield [p, Math.round(x - cx), Math.round(y - cy)]; ctx.globalAlpha = 1; } }
  }

  // ---------------------------------------------------------------- the dying
  /** Begin or go on with the dying of a panel; false when nothing of it is left. */
  private die(g: Game, p: Panel): boolean {
    const mask = p.mask & ~this.open;
    if (mask === 0) return true;
    const out = g.map.kind === 'overworld';
    if (p.dead !== mask) {
      // Out of doors it waits until he is there to see it: no fade, no moving picture, no scene over it.
      const here = !g.fade && !g.slide && g.p.x >= p.x && g.p.y >= p.y && g.p.x < p.x + SW && g.p.y < p.y + SH && !g.cinema.covers(g);
      if (out && !here) return true;
      p.dead = mask; p.from = out ? g.time + 0.25 : this.shut; p.run = span(p.sheet, mask); p.shown = -1;
      if (!out) { let a = Infinity, b = 0; for (const o of this.panels.values()) if (o.map === g.map) { const [u, v] = span(o.sheet, mask); if (v > 0) { a = Math.min(a, u); b = Math.max(b, v); } } p.run = [a === Infinity ? 0 : a, b]; }
      p.long = out ? DIE.out : DIE.room;
      for (let k = 0; k < SN; k += 7) if (p.sheet.floor[k]! >>> 24 > 100 && (mask >> p.sheet.whose[k]!) & 1 && hash(k % SW, (k / SW) | 0, 97) < 0.011) p.buds.push(k);
    }
    const t = (g.time - p.from) / p.long;
    if (t < 0) return true;
    // (after the last flake the new growth has a moment to itself)
    if (t > 1 && g.time - p.from > p.long + 1.6) {
      if (out) this.healed.add(`${p.x},${p.y}`);
      if ((p.mask & this.open) === 0) { this.panels.delete(keyOf(p.map, p.x, p.y)); return false; }
      // Another gateway's growth is on this screen as well: that stays as it is.
      const left = (l: Layer | null, src: Uint32Array | null): void => { if (l && src) src.set(l.px); };
      left(p.floor, p.sheet.floor); left(p.high, p.sheet.high); left(p.crown, p.sheet.crown);
      p.sheet.beat = p.sheet.beat.map((b) => { const keep: number[] = []; for (let q = 0; q < b.length; q += 4) if (!((mask >> p.sheet.whose[b[q + 1]! * SW + b[q]!]!) & 1)) keep.push(b[q]!, b[q + 1]!, b[q + 2]!, b[q + 3]!); return Int16Array.from(keep); });
      p.nests = p.nests.filter((o) => !((mask >> o.who) & 1));
      p.mask &= this.open; p.dead = 0; p.buds = [];
      return true;
    }
    const step = Math.min(15 * p.long, Math.floor((g.time - p.from) * 15));
    if (step === p.shown) return true;
    p.shown = step;
    const front = p.run[0] + (p.run[1] - p.run[0]) * Math.min(1, step / (15 * p.long));
    for (const [l, src] of [[p.floor, p.sheet.floor], [p.high, p.sheet.high], [p.crown, p.sheet.crown]] as const) if (l && src) { wither(src, p.sheet, mask, front, p.x, p.y, l.px); l.ctx.putImageData(l.img, 0, 0); }
    return true;
  }
  private front(g: Game, p: Panel): number { return p.run[0] + (p.run[1] - p.run[0]) * Math.min(1, Math.max(0, (g.time - p.from) / p.long)); }

  // ---------------------------------------------------------------- the four hooks
  /** Right after the ground. */
  ground(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now(), level = effects.quality.level;
    for (const [p, X, Y] of this.shown(ctx, g, cx, cy)) {
      if (!this.die(g, p)) continue;
      ctx.drawImage(p.floor.cv, X, Y);
      if (p.dead) { this.buds(ctx, g, p, X, Y); continue; }
      if (level === 0) continue;
      // A slow swallow toward the gateway; half steps are not seen, so the light is written anew eleven times a second at most.
      const at = level > 1 ? (Math.floor(g.time * 11) * 2) % BEAT : (Math.floor(g.time * 5.5) * 4) % BEAT;
      if (p.step !== at) { p.step = at; paintBeat(p.sheet, at, [p.lit[0].px, p.lit[1].px], p.was, g.save.settings.reduceFlash); p.lit[0].ctx.putImageData(p.lit[0].img, 0, 0); if (p.high) p.lit[1].ctx.putImageData(p.lit[1].img, 0, 0); }
      ctx.drawImage(p.lit[0].cv, X, Y);
    }
    this.cost.draw += performance.now() - t0;
  }
  /** Right after walls, rock and the lower halves of the trees. */
  walls(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now();
    for (const [p, X, Y] of this.shown(ctx, g, cx, cy)) {
      if (p.high) { ctx.drawImage(p.high.cv, X, Y); if (!p.dead && effects.quality.level > 0) ctx.drawImage(p.lit[1].cv, X, Y); }
      for (const o of p.nests) this.nest(ctx, g, p, o, cx, cy);
    }
    this.cost.draw += performance.now() - t0;
  }
  /** Right after the crowns. */
  crowns(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const t0 = performance.now();
    for (const [p, X, Y] of this.shown(ctx, g, cx, cy)) if (p.crown) ctx.drawImage(p.crown.cv, X, Y);
    this.cost.draw += performance.now() - t0;
  }
  /** Haze at everybody's feet. */
  haze(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    if (!this.on || this.map !== g.map || !infected(g.map)) return;
    this.breath(ctx, g, cx, cy);
    if (effects.quality.level < 2) return;
    const t0 = performance.now();
    for (const [p, X, Y] of this.shown(ctx, g, cx, cy)) {
      const h = p.haze;
      if (!h || p.dead) continue;
      // (it drifts five pixels a second, in whole pixels)
      const at = Math.floor(g.time * 5) % 128;
      if (h.at !== at) {
        h.at = at;
        const c = h.now.ctx, bank = (this.bank ??= hazeBank());
        c.globalCompositeOperation = 'copy';
        c.drawImage(h.mask, 0, 0);
        c.globalCompositeOperation = 'source-in';
        c.fillStyle = c.createPattern(bank, 'repeat')!;
        c.setTransform(1, 0, 0, 1, -((p.x + at) % 128), -(p.y % 128));
        c.fillRect((p.x + at) % 128, p.y % 128, SW, SH);
        c.setTransform(1, 0, 0, 1, 0, 0);
      }
      ctx.drawImage(h.now.cv, X, Y);
    }
    this.cost.draw += performance.now() - t0;
  }
  /** Dark creatures on dark ground: where it lies thick there is a paler breath of haze round each, so that none is overlooked. */
  private breath(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    const net = this.nets.get(g.map);
    if (!net) return;
    for (const a of g.actors) {
      if (a.type !== 'enemy' || a.dead || a.remove || a.off || a.d.veiled === true || !DIM.has(String(a.props.kind))) continue;
      const mx = a.x + a.w / 2, my = a.y + a.h / 2, c = Math.floor(my / 16) * g.map.width + Math.floor(mx / 16), x = Math.round(mx - cx), y = Math.round(my - cy);
      if (x < -16 || y < -16 || x > VIEW_W + 16 || y > VIEW_H + 16 || (net.ill[c] ?? 0) < 0.4 || !((this.open >> net.whose[c]!) & 1)) continue;
      ctx.drawImage(this.pic('breath', 26, 20, (q) => { for (let v = 0; v < 20; v++) for (let u = 0; u < 26; u++) { const d = Math.hypot((u + 0.5 - 13) / 13, (v + 0.5 - 10) / 10) + (hash(u >> 1, v >> 1, 977) - 0.5) * 0.16; if (d < 0.94) q.px(u, v, d < 0.7 ? '#d9c4e494' : '#c3a4d45c'); } }), x - 13, y - 12);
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
      const life = 5 + (i % 4), u = g.time / life + hash(i, 1, 951), k = Math.floor(u), t = u - k, wx = Math.floor(cx / SW + 0.5) * SW + hash(i, k, 952) * SW, wy = Math.floor(cy / SH + 0.5) * SH + 6 + hash(i, k, 953) * (SH - 6);
      const c = Math.floor(wy / 16) * g.map.width + Math.floor(wx / 16), who = net.whose[c] ?? 0;
      if (!((this.open >> who) & 1) || (net.ill[c] ?? 0) < 0.36 + hash(i, k, 954) * 0.4) continue;
      const s = strainOf(who), X = Math.round(wx - cx + Math.sin(t * 7 + i) * 3), Y = Math.round(wy - cy - t * 30 * s.drift), size = i % 4 === 0 && t > 0.15 && t < 0.7 ? 2 : 1;
      ctx.fillStyle = t < 0.12 || t > 0.82 || i % 3 === 0 ? s.mote[1] : s.mote[0];
      ctx.fillRect(X, Y, size, size);
    }
    this.cost.draw += performance.now() - t0;
  }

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
  /** Where it has gone something small comes up. */
  private buds(ctx: CanvasRenderingContext2D, g: Game, p: Panel, X: number, Y: number): void {
    if (g.map.kind !== 'overworld') return;
    const f = this.front(g, p), over = g.time - p.from - p.long;
    for (const k of p.buds) {
      const age = (f - p.sheet.when[k]!) / 60 - 2.6 + Math.max(0, over) * 3, s = strainOf(p.sheet.whose[k]!);
      if (age < 0 || over > 1 + (k % 7) * 0.09) continue;
      const x = X + (k % SW), y = Y + ((k / SW) | 0);
      if (age < 0.8) { ctx.fillStyle = s.green[1]; ctx.fillRect(x, y, 1, 1); continue; }
      s.after.forEach((row, v) => { for (let u = 0; u < row.length; u++) if (row[u] !== '.') { ctx.fillStyle = row[u] === 'G' ? s.green[0] : s.green[1]; ctx.fillRect(x - 1 + u, y - 1 + v, 1, 1); } });
    }
  }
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
