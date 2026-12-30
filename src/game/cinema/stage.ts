// Direction of the field: camera, close view, bars, light, poses, small signs over heads, particles, slow
// motion and freeze. Used by the scenes' field beats and, as ordinary steps, by any script.

import { cameraFor } from '../../core/camera';
import { propLayer } from '../../core/tileset';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../../core/config';
import type { Facing } from '../../core/movement';
import { dogGlide, dogStands, putDog, type DogState } from '../dog';
import type { Game } from '../game';
import type { PlayerState } from '../player';
import type { Actor } from '../types';
import { WHITE_GAP } from './safety';
import { BEDS } from './sound';
import type { Arg } from './types';

/** The field's light: every colour moves `amount` of the way to the tint. Close to the grades of the shots; violet and evening are
 *  lighter, because the figures are small here and must still be read. */
export const LIGHTS: Record<string, { tint: string; amount: number; dark?: true; warm?: true }> = {
  day: { tint: '#1d2b4a', amount: 0 },
  dawn: { tint: '#1d2b4a', amount: 0.5 },
  predawn: { tint: '#1d2b4a', amount: 0.5 },
  violet: { tint: '#1d1048', amount: 0.44 },
  soul: { tint: '#101a3a', amount: 0.55 },
  veil: { tint: '#443052', amount: 0.3 },
  /** The sun lies low: the colours are laid over the picture as they are over the shore on the last evening (render.ts), so nothing goes flat or gray. */
  evening: { tint: '#f6c3a6', amount: 1, warm: true },
  /** And it has just come up. */
  morning: { tint: '#ffe2cc', amount: 1, warm: true },
  night: { tint: '#0d1430', amount: 0.62 },
  /** Dark except round the lamps set with ["lamp", ...]. */
  dark: { tint: '#0a0812', amount: 0.86, dark: true },
};

export const EMOTES = ['!', '?', '...', 'heart', 'anger', 'sweat', 'note', 'sleep', 'sad'] as const;

export interface Pose { name: string; rate: number; at: number }
/** Poses to try, in turn, when one has not been drawn for somebody. After these comes the plain figure. */
export const POSE_FALLBACK: Record<string, string[]> = {
  kneel: ['look'], look: ['kneel'], strike: ['raise', 'cast'], raise: ['lift', 'cast'], run: ['raise'], reach: ['fallen'], fallen: ['still'], still: ['fallen'],
  back: ['raise'], lift: ['raise'], growl: ['bark', 'sniff'], bark: ['growl'], tumble: ['paws'], paws: ['paw'], paw: ['paws'], away: ['paws'], wag: ['paw'], fetch: ['sniff'],
};

export interface Mote { kind: string; x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; color: string; seed: number }
const MAX_MOTES = 90;

interface Walk { id: string; x: number; y: number; speed: number; air: boolean; from?: { x: number; y: number; t: number; rolling: boolean } }
/** How far along (0 to 1) after `t` of `time` seconds, with a soft start (unless he is `rolling` already) and a soft stop. */
function softly(t: number, time: number, rolling: boolean): number {
  const out = Math.min(0.12, time / 3);
  const into = rolling ? 0 : out;
  const v = 1 / (time - (into + out) / 2);
  if (t < into) return (v * t * t) / (2 * into);
  if (t < time - out) return v * (t - into / 2);
  return 1 - (v * (time - t) ** 2) / (2 * out);
}
interface Move { fx: number; fy: number; to: () => { x: number; y: number }; t: number; dur: number; home: boolean }
interface Fade { from: number; to: number; t: number; dur: number }

const ease = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
const step = (f: Fade, dt: number): void => void (f.t = Math.min(f.dur, f.t + dt));
const value = (f: Fade): number => (f.dur <= 0 ? f.to : f.from + (f.to - f.from) * (f.t / f.dur));
const still = (v: number): Fade => ({ from: v, to: v, t: 0, dur: 0 });
/** Which argument is the place, for the words that take one. */
const PLACE_AT: Record<string, number> = { spawn: 2, prop: 2, place: 1, go: 1, fly: 1, camera: 1 };
/**
 * A place is two numbers, or one "@mark:dx:dy". Scripts write an unused 0 after a mark, scenes need not: either way
 * what follows (speed, facing, seconds) ends up in the same position.
 */
function evenOut(op: string, args: readonly Arg[]): readonly Arg[] {
  const i = PLACE_AT[op];
  if (i === undefined || (op === 'camera' && args[0] !== 'to') || !String(args[i] ?? '').startsWith('@')) return args;
  return args[i + 1] === 0 && args.length > i + 2 ? args : [...args.slice(0, i + 1), 0, ...args.slice(i + 1)];
}
const isDir = (v: unknown): v is Facing => v === 'up' || v === 'down' || v === 'left' || v === 'right';

type Somebody = { x: number; y: number; facing: Facing; moving?: boolean; anim?: number };

interface Mark { p: Pick<PlayerState, 'x' | 'y' | 'facing' | 'hidden'>; dog: Pick<DogState, 'x' | 'y' | 'facing' | 'sit'> | null; actors: Actor[]; at: { x: number; y: number; facing: Facing; off: boolean; sprite: string }[]; poses: [string, Pose][] }

export class Stage {
  /** Does this sprite exist? Set by the renderer; without it every pose is taken on trust. */
  static known: (id: string) => boolean = () => true;

  private barsF: Fade = still(0);
  /** Poses held, where the script runner does not keep them itself. */
  private ownPoses = new Map<string, Pose>();
  cam: { x: number; y: number } | null = null;
  private move: Move | null = null;
  private follow: string | null = null;
  /** Who the 2x view looks at (ids), or null for the whole field. */
  near: string[] | null = null;
  private lightF: { name: string; from: { tint: string; amount: number; warm?: boolean }; f: Fade } = { name: 'day', from: { tint: '#1d2b4a', amount: 0 }, f: still(1) };
  lamps: { at: string; r: number }[] = [];
  emotes: { id: string; kind: string; t: number; life: number }[] = [];
  motes: Mote[] = [];
  private airs: { kind: string; rate: number; owed: number; color: string }[] = [];
  private walks: Walk[] = [];
  private iced = 0;
  private slowed = { k: 1, t: 0 };
  /** A white-out under way: seconds since it began, or -1. */
  whiteT = -1;
  private sinceWhite = 99;
  /** The circle of the iris: 1 open, 0 shut. */
  irisF: Fade = still(1);
  irisAt = 'player';
  bed: { id: string; off: Set<string>; next: Map<string, number>; t: number } | null = null;
  private seed = 7919;

  /** Own dice, so that a scene never changes what the game's dice throw afterwards. */
  private rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    return (this.seed >>> 0) / 4294967296;
  }

  get bars(): number { return ease(value(this.barsF)); }
  get iris(): number { return value(this.irisF); }
  get busy(): boolean { return this.walks.length > 0 || this.move !== null; }
  get dressed(): boolean { return this.barsF.to > 0 || this.near !== null; }

  /** Tint and strength of the field's light right now. */
  get light(): { tint: string; amount: number; dark: boolean; warm: boolean } {
    const to = LIGHTS[this.lightF.name] ?? LIGHTS.day!, k = value(this.lightF.f), from = this.lightF.from, old = from.warm === true, warm = to.warm === true;
    // (The two kinds of light do not mix: the one goes, then the other comes.)
    if (from.amount > 0 && to.amount > 0 && old !== warm) return k < 0.5 ? { tint: from.tint, amount: from.amount * (1 - k * 2), dark: false, warm: old } : { tint: to.tint, amount: to.amount * (k * 2 - 1), dark: to.dark === true, warm };
    const first = to.amount > 0 && !(k < 0.5 && from.amount > 0 && to.tint !== from.tint);
    return { tint: first ? to.tint : from.tint, amount: from.amount + (to.amount - from.amount) * k, dark: to.dark === true, warm: first ? warm : old };
  }

  poses(g: Game): Map<string, Pose> {
    return (g.script as unknown as { poses?: Map<string, Pose> }).poses ?? this.ownPoses;
  }

  private who(g: Game, id: string): Somebody | null {
    return id === 'player' ? g.p : id === 'dog' ? g.dog : (g.actor(id) ?? null);
  }

  /** Middle of somebody (or of a tile written "@id:dx:dy" or "x:y"), in map pixels. */
  spot(g: Game, ref: string): { x: number; y: number } {
    if (ref.startsWith('@')) { const t = this.tile(g, ref, 0); return { x: t.x * TILE + 8, y: t.y * TILE + 8 }; }
    const m = /^(-?[\d.]+):(-?[\d.]+)$/.exec(ref);
    if (m) return { x: Number(m[1]) * TILE + 8, y: Number(m[2]) * TILE + 8 };
    if (ref === 'player') return { x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y };
    if (ref === 'dog') return g.dog ? { x: g.dog.x + 6, y: g.dog.y } : this.spot(g, 'player');
    const a = g.actor(ref);
    return a ? { x: a.x + a.w / 2, y: a.y + a.h - 8 } : this.spot(g, 'player');
  }

  /** Two numbers, or "@id" / "@id:dx:dy" and an unused second one, exactly as in scripts. */
  private tile(g: Game, x: unknown, y: unknown): { x: number; y: number } {
    if (typeof x === 'string' && x.startsWith('@')) {
      const [id = '', dx = '0', dy = '0'] = x.slice(1).split(':');
      const live = id === 'player' ? { x: g.p.x, y: g.p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH } : id === 'dog' ? (g.dog ? { x: g.dog.x, y: g.dog.y, w: 12, h: 8 } : null) : g.actor(id);
      if (live) return { x: Math.floor((live.x + live.w / 2) / TILE) + Number(dx), y: Math.floor((live.y + live.h / 2) / TILE) + Number(dy) };
      const e = g.map.entities.find((m) => m.id === id);
      return { x: (e?.x ?? 0) + Number(dx), y: (e?.y ?? 0) + Number(dy) };
    }
    return { x: Number(x) || 0, y: Number(y) || 0 };
  }

  /** Where somebody stands on a tile (the hero is 10 wide, the dog 12, a villager a full tile). */
  private stand(g: Game, id: string, x: unknown, y: unknown): { x: number; y: number } {
    const at = this.tile(g, x, y);
    const a = id === 'player' || id === 'dog' ? null : g.actor(id);
    return { x: at.x * TILE + (id === 'player' ? 3 : a ? (TILE - a.w) / 2 : 2), y: at.y * TILE + (id === 'player' ? 8 : a?.type === 'prop' ? 0 : 4) };
  }

  /** Is there a camera of ours? Called by the game after its own camera has moved. */
  frame(g: Game): boolean {
    if (!this.cam) return false;
    g.cam.x = Math.round(this.cam.x);
    g.cam.y = Math.round(this.cam.y);
    return true;
  }

  private clampCam(g: Game, x: number, y: number): { x: number; y: number } {
    return cameraFor(x, y, VIEW_W, VIEW_H, g.map.width * TILE, g.map.height * TILE);
  }

  /** Where the game itself would put the camera. */
  private home(g: Game): { x: number; y: number } {
    const px = Math.round(g.p.x) + PLAYER.hitboxW / 2;
    const py = Math.round(g.p.y) + PLAYER.hitboxH / 2 - 4;
    const r = g.room;
    if (!r) return this.clampCam(g, px, py);
    const c = cameraFor(px - r.x, py - r.y, VIEW_W, VIEW_H, r.w, r.h);
    return { x: c.x + r.x, y: c.y + r.y };
  }

  /** Remember how everybody stands. */
  mark(g: Game): Mark {
    const { x, y, facing, hidden } = g.p;
    return {
      p: { x, y, facing, hidden },
      dog: g.dog ? { x: g.dog.x, y: g.dog.y, facing: g.dog.facing, sit: g.dog.sit } : null,
      actors: [...g.actors],
      at: g.actors.map((a) => ({ x: a.x, y: a.y, facing: a.facing, off: a.off, sprite: a.sprite })),
      poses: [...this.poses(g)],
    };
  }

  /** Put everybody back as they were at the mark. */
  restore(g: Game, m: Mark): void {
    Object.assign(g.p, m.p);
    if (g.dog && m.dog) { putDog(g.dog, m.dog.x, m.dog.y, m.dog.facing); g.dog.sit = m.dog.sit; }
    g.p.moving = false;
    g.actors = [...m.actors];
    g.actors.forEach((a, i) => { Object.assign(a, m.at[i]!); a.remove = false; a.d.step = 0; });
    const poses = this.poses(g);
    poses.clear();
    for (const [id, p] of m.poses) poses.set(id, p);
    this.walks = [];
  }

  /** Take everything off the stage that is only for show. `soft` lets bars, light and camera ease away. */
  clear(soft = false): void {
    const barsNow = value(this.barsF);
    this.barsF = soft ? { from: barsNow, to: 0, t: 0, dur: 0.3 * barsNow } : still(0);
    const l = this.light;
    this.lightF = { name: 'day', from: l, f: soft && !l.dark ? { from: 0, to: 1, t: 0, dur: 0.4 } : still(1) };
    this.cam = null;
    this.move = null;
    this.follow = null;
    this.near = null;
    this.lamps = [];
    this.emotes = [];
    this.airs = [];
    if (!soft) this.motes = [];
    this.walks = [];
    this.iced = 0;
    this.slowed = { k: 1, t: 0 };
    this.irisF = still(1);
    this.bed = null;
  }

  /** Everybody lets go of the pose they were holding (the end of a script). */
  relax(): void { this.ownPoses.clear(); }

  /**
   * One instruction. `now` puts people and things at the end of it at once and leaves out everything that is only
   * for show: that is how a skipped scene arrives where a played one does. Returns false for a word it does not know.
   */
  perform(g: Game, op: string, given: readonly Arg[], now = false): boolean {
    const args = evenOut(op, given);
    const [a, b, c, d, e] = args;
    const id = String(a ?? '');
    switch (op) {
      // ---- people and things
      case 'spawn': {
        const at = this.tile(g, c, d);
        g.spawn('npc', at.x * TILE, at.y * TILE, { look: String(b), facing: isDir(e) ? e : 'down' }, id).d.scripted = true;
        return true;
      }
      case 'prop': {
        const at = this.tile(g, c, d);
        const act = g.newActor('prop', id, at.x * TILE, at.y * TILE, TILE, TILE);
        Object.assign(act, { sprite: String(b), layer: propLayer(String(b), e) });
        act.d.scripted = true;
        g.actors.push(act);
        return true;
      }
      case 'remove': g.actors = g.actors.filter((x) => x.id !== id); return true;
      case 'hide': case 'show': {
        const off = op === 'hide';
        const act = g.actor(id);
        if (id === 'player') g.p.hidden = off;
        else if (act) act.off = off;
        return true;
      }
      case 'face': { const t = this.who(g, id); if (t && isDir(b)) t.facing = b; return true; }
      case 'place': case 'go': case 'fly': {
        const t = this.who(g, id);
        if (!t) return true;
        const to = this.stand(g, id, b, c);
        this.walks = this.walks.filter((w) => w.id !== id);
        if (op === 'place' || now) {
          if (op === 'go') this.turn(t, to.x - t.x, to.y - t.y, id, g);
          if (id === 'dog' && g.dog) putDog(g.dog, to.x, to.y);
          else Object.assign(t, to);
          if (op === 'place' && isDir(d)) t.facing = d;
          this.halt(g, id, t);
        } else this.walks.push({ id, ...to, speed: Number(d) || 48, air: op === 'fly' });
        return true;
      }
      case 'pose': {
        const poses = this.poses(g);
        const name = this.poseFor(g, id, String(b ?? ''));
        if (name === '') poses.delete(id);
        else poses.set(id, { name, rate: typeof c === 'number' ? c : 1, at: g.time });
        return true;
      }
      default: break;
    }
    if (now) return KNOWN.has(op);
    // ---- only for show
    switch (op) {
      case 'emote': {
        this.emotes = this.emotes.filter((x) => x.id !== id);
        if (b !== undefined) this.emotes.push({ id, kind: String(b), t: 0, life: Number(c) || 1.2 });
        return true;
      }
      case 'bars': { const v = value(this.barsF); const to = a === 'off' || a === false ? 0 : 1; this.barsF = { from: v, to, t: 0, dur: 0.4 * Math.abs(to - v) }; return true; }
      case 'camera': this.camera(g, id, b, c, d); return true;
      case 'close': this.near = args.map(String); return true;
      case 'wide': this.near = null; return true;
      case 'light': {
        const l = this.light;
        this.lightF = { name: LIGHTS[id] ? id : 'day', from: { tint: l.tint, amount: l.amount, warm: l.warm }, f: { from: 0, to: 1, t: 0, dur: Number(b) || 0 } };
        return true;
      }
      case 'lamp': this.lamps = this.lamps.filter((l) => l.at !== id); if (b !== false && Number(b ?? 28) > 0) this.lamps.push({ at: id, r: Number(b ?? 28) }); return true;
      case 'puff': this.puff(g, id, String(b ?? 'player'), Number(c) || 8, typeof d === 'string' ? d : ''); return true;
      case 'air': {
        if (id === 'off') this.airs = [];
        else { this.airs = this.airs.filter((x) => x.kind !== id); if (Number(b ?? 4) > 0) this.airs.push({ kind: id, rate: Number(b ?? 4), owed: 0, color: String(c ?? '') }); }
        return true;
      }
      case 'freeze': this.iced = Math.max(this.iced, Number(a) || 0.5); return true;
      case 'slow': this.slowed = { k: Math.max(0.1, Math.min(1, Number(a) || 0.5)), t: Number(b) || 1 }; return true;
      case 'shake': if (!g.save.settings.reduceFlash) g.shake = Number(a) || 0.4; return true;
      case 'white': if (this.sinceWhite >= WHITE_GAP && !g.save.settings.reduceFlash) { this.whiteT = 0; this.sinceWhite = 0; } return true;
      case 'iris': {
        const to = a === 'out' || a === 'shut' ? 0 : 1;
        this.irisF = { from: 1 - to, to, t: 0, dur: Number(b) || 0.6 };
        if (typeof c === 'string') this.irisAt = c;
        return true;
      }
      case 'bed': this.bed = BEDS[id] ? { id, off: new Set(), next: new Map(Object.entries(BEDS[id]!).map(([k, v]) => [k, v.first])), t: 0 } : null; return true;
      case 'voice': if (this.bed) { if (b === false) this.bed.off.add(id); else if (this.bed.off.delete(id)) this.bed.next.set(id, this.bed.t); } return true;
      default: return false;
    }
  }

  /** The pose to hold: the one asked for, the nearest that has been drawn, or '' for the plain figure. */
  poseFor(g: Game, id: string, name: string): string {
    if (name === '') return '';
    const base = id === 'player' ? 'hero' : id === 'dog' ? 'dog' : (g.actor(id)?.sprite ?? '');
    return [name, ...(POSE_FALLBACK[name] ?? [])].find((p) => Stage.known(`${base}:${p}`)) ?? '';
  }

  private camera(g: Game, how: string, b?: Arg, c?: Arg, d?: Arg): void {
    const from = this.cam ?? { x: g.cam.x, y: g.cam.y };
    // (No time, or hardly any: there at once, so that a cut never shows a frame of the old place.)
    const go = (to: Move['to'], dur: number, home = false): void => { this.cam = dur <= 0.02 ? { ...to() } : { ...from }; this.follow = null; this.move = { fx: from.x, fy: from.y, to, t: 0, dur: Math.max(0.01, dur), home }; };
    const secs = (v: Arg | undefined, or: number): number => (typeof v === 'number' ? v : or);
    if (how === 'hold') { this.cam = { ...from }; this.move = null; this.follow = null; }
    else if (how === 'free') { this.cam = null; this.move = null; this.follow = null; }
    else if (how === 'home') go(() => this.home(g), secs(b, 0.8), true);
    else if (how === 'follow') {
      const id = String(b ?? 'player');
      go(() => { const s = this.spot(g, id); return this.clampCam(g, s.x, s.y); }, secs(c, 0.6));
      this.follow = id;
    } else if (how === 'nudge') { const to = { x: from.x + (Number(b) || 0), y: from.y + (Number(c) || 0) }; go(() => to, secs(d, 1)); }
    else if (how === 'to') { const t = this.tile(g, b, c); const to = this.clampCam(g, t.x * TILE + 8, t.y * TILE + 8); go(() => to, secs(d, 1)); }
  }

  private turn(t: Somebody, dx: number, dy: number, id: string, g: Game): void {
    if (this.poses(g).get(id)?.name === 'back' || Math.abs(dx) + Math.abs(dy) < 0.5) return;
    t.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  }

  private halt(g: Game, id: string, t: Somebody): void {
    if ('moving' in t) t.moving = false;
    if (id === 'dog' && g.dog) dogStands(g.dog);
    const act = g.actor(id);
    if (act) act.d.step = 0;
  }

  private stepWalk(g: Game, w: Walk, dt: number): boolean {
    const t = this.who(g, w.id);
    if (!t) return true;
    const dx = w.x - t.x;
    const dy = w.y - t.y;
    // He gets there when plain walking would have got him there, but sets off and comes to a stand softly.
    // (Already on his way when he was sent somewhere else, he keeps his pace.)
    const from = (w.from ??= { x: t.x, y: t.y, t: 0, rolling: 'moving' in t && t.moving === true });
    from.t += dt;
    const all = Math.hypot(w.x - from.x, w.y - from.y);
    const time = all / w.speed;
    if (from.t >= time) {
      if (w.id === 'dog' && g.dog && !w.air) dogGlide(g.dog, w.x, w.y, dt);
      t.x = w.x;
      t.y = w.y;
      this.halt(g, w.id, t);
      return true;
    }
    const k = w.air ? from.t / time : softly(from.t, time, from.rolling);
    const x = from.x + (w.x - from.x) * k;
    const y = from.y + (w.y - from.y) * k;
    if (w.id === 'dog' && g.dog && !w.air) dogGlide(g.dog, x, y, dt);
    t.x = x;
    t.y = y;
    if (w.air) return false;
    this.turn(t, dx, dy, w.id, g);
    if ('anim' in t) { t.moving = true; t.anim = (t.anim ?? 0) + dt; }
    const act = g.actor(w.id);
    if (act) act.d.step = 1;
    return false;
  }

  /** A burst of something at a spot. */
  private puff(g: Game, kind: string, at: string, n: number, color: string): void {
    const s = this.spot(g, at);
    for (let i = 0; i < n; i++) this.mote(kind, s.x + (this.rand() - 0.5) * 8, s.y + (kind === 'dust' ? 7 : 2), true, color);
  }

  private mote(kind: string, x: number, y: number, burst: boolean, color: string): void {
    if (this.motes.length >= MAX_MOTES) return;
    const r = (lo: number, hi: number): number => lo + this.rand() * (hi - lo);
    const m = MOTES[kind] ?? MOTES.dust!;
    const [vx0, vx1, vy0, vy1, grav, l0, l1] = burst ? m.burst : m.air;
    this.motes.push({ kind: MOTES[kind] ? kind : 'dust', x, y, vx: r(vx0, vx1), vy: r(vy0, vy1), g: grav, t: 0, life: r(l0, l1), color: color || m.colors[Math.floor(this.rand() * m.colors.length)]!, seed: this.rand() });
  }

  /**
   * One frame. `real` is true time; the return value is how much time the field gets (0 while it is frozen).
   */
  step(g: Game, real: number, sound: boolean): number {
    this.sinceWhite += real;
    if (this.whiteT >= 0 && (this.whiteT += real) > 0.75) this.whiteT = -1;
    step(this.barsF, real);
    step(this.irisF, real);
    let dt = real;
    if (this.slowed.t > 0) { this.slowed.t -= real; dt = real * this.slowed.k; }
    if (this.iced > 0) { this.iced -= real; dt = 0; }
    step(this.lightF.f, dt);
    for (const e of this.emotes) e.t += dt;
    this.emotes = this.emotes.filter((e) => e.t < e.life);
    if (this.walks.length > 0 && dt > 0) this.walks = this.walks.filter((w) => !this.stepWalk(g, w, dt));
    for (const s of this.airs) {
      s.owed += s.rate * dt;
      for (; s.owed >= 1; s.owed--) {
        const up = s.kind === 'embers' || s.kind === 'motes';
        const side = s.kind === 'leaves' || s.kind === 'petals';
        this.mote(s.kind, g.cam.x + (side ? this.rand() * 200 - 40 : this.rand() * VIEW_W), g.cam.y + (up ? 60 + this.rand() * 90 : -6 + (side ? this.rand() * 70 : 0)), false, s.color);
      }
    }
    if (dt > 0 && this.motes.length > 0) {
      for (const m of this.motes) {
        m.t += dt;
        m.vy += m.g * dt;
        m.x += (m.vx + (m.kind === 'leaves' || m.kind === 'petals' || m.kind === 'snow' ? Math.sin(m.t * 3 + m.seed * 6.3) * 10 : 0)) * dt;
        m.y += m.vy * dt;
      }
      this.motes = this.motes.filter((m) => m.t < m.life);
    }
    if (this.move && this.cam) {
      this.move.t += dt;
      const to = this.move.to();
      const k = ease(this.move.t / this.move.dur);
      this.cam.x = this.move.fx + (to.x - this.move.fx) * k;
      this.cam.y = this.move.fy + (to.y - this.move.fy) * k;
      if (this.move.t >= this.move.dur && !this.follow) { if (this.move.home) this.cam = null; this.move = null; }
    }
    const bed = this.bed;
    if (bed && sound) {
      bed.t += real;
      for (const [name, v] of Object.entries(BEDS[bed.id]!)) {
        if (bed.off.has(name) || bed.t < bed.next.get(name)!) continue;
        g.sfx.push(v.sfx);
        bed.next.set(name, bed.t + v.every + (this.rand() - 0.5) * 2 * v.spread);
      }
    }
    return dt;
  }
}

const KNOWN = new Set(['emote', 'bars', 'camera', 'close', 'wide', 'light', 'lamp', 'puff', 'air', 'freeze', 'slow', 'shake', 'white', 'iris', 'bed', 'voice']);

/** [vx from, to, vy from, to, gravity, life from, to] when thrown up in a burst, and when drifting in the air. */
type Throw = [number, number, number, number, number, number, number];
export const MOTES: Record<string, { burst: Throw; air: Throw; colors: string[] }> = {
  dust: { burst: [-16, 16, -14, -3, 14, 0.4, 0.8], air: [-4, 4, -2, 2, 0, 2, 4], colors: ['#cfc0a0', '#b5a688'] },
  leaves: { burst: [-26, 26, -34, -8, 26, 1, 2], air: [-34, -18, 12, 22, 0, 4, 6], colors: ['#8db45c', '#a5c46e', '#d2a877', '#5f9a4a'] },
  petals: { burst: [-20, 20, -26, -6, 18, 1, 2], air: [-26, -12, 10, 18, 0, 5, 7], colors: ['#f4d3dc', '#f6e3bc'] },
  splash: { burst: [-26, 26, -58, -24, 150, 0.4, 0.7], air: [-2, 2, -6, 0, 0, 0.5, 1], colors: ['#b8e0dc', '#f2fbf6', '#75b8cd'] },
  sparks: { burst: [-60, 60, -60, 40, 60, 0.2, 0.5], air: [-6, 6, -20, -6, 0, 0.4, 0.9], colors: ['#fff2c8', '#ffd68a', '#e3ffff'] },
  motes: { burst: [-12, 12, -26, -8, -6, 0.8, 1.6], air: [-3, 3, -9, -4, 0, 2, 4], colors: ['#8ab4ff', '#dcecff'] },
  embers: { burst: [-18, 18, -46, -16, -4, 0.6, 1.4], air: [-4, 6, -20, -10, 0, 2, 4], colors: ['#f1783a', '#ffd68a'] },
  snow: { burst: [-20, 20, -20, -4, 30, 0.6, 1.2], air: [-10, -2, 16, 28, 0, 6, 8], colors: ['#f2fbf6', '#dcecff'] },
  rain: { burst: [-10, 10, -30, -10, 200, 0.2, 0.4], air: [-20, -16, 180, 210, 0, 0.8, 0.9], colors: ['#75b8cd', '#b8e0dc'] },
  drops: { burst: [-22, 22, -40, -14, 130, 0.4, 0.7], air: [0, 0, 60, 80, 60, 1, 2], colors: ['#e3ffff', '#b8e0dc'] },
};
