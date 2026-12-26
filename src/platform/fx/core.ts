// The core of the special effects: one `Fx` per game, stepped once per frame
// of play, drawing into the 160 x 144 world picture. It only ever READS the
// game. See README.md for how to make an effect.

import { VIEW_H, VIEW_W } from '../../core/config';
import { TERRAIN } from '../../core/mapFormat';
import type { FxEvent, FxName } from '../../game/fx/events';
import type { Game } from '../../game/game';
import type { Actor } from '../../game/types';
import { drawSprite, type SpriteOpts } from '../art';
import { LightMap } from './light';
import { inkOf, RAMPS, type Ramp } from './palette';
import { Particles, type Layer, type Spray } from './particles';
import { EATEN, eat, fxFrames, fxImage, fxSize, THIN } from './sprites';

/** What each step of quality allows. The game steps down by itself when a phone cannot keep up. */
export const QUALITY = [
  { particles: 110, decals: 16, lights: 14, rings: 3, share: 0.35 },
  { particles: 200, decals: 28, lights: 22, rings: 5, share: 0.6 },
  { particles: 320, decals: 40, lights: 32, rings: 8, share: 0.85 },
  { particles: 480, decals: 56, lights: 44, rings: 10, share: 1 },
] as const;

export type Point = { x: number; y: number };

interface Ring { x: number; y: number; r0: number; r1: number; life: number; t: number; ramp: Ramp; thick: number; flat: number; layer: Layer }
interface Arc { pts: Float32Array; n: number; life: number; t: number; ramp: Ramp; layer: Layer; jag: number; x0: number; y0: number; x1: number; y1: number }
interface Anim { id: string; x: number; y: number; every: number; t: number; turn: number; layer: Layer; at: (() => Point | null) | null; delay: number; held: boolean }
interface Decal { id: string; frame: number; turn: number; x: number; y: number; life: number; t: number }
interface Ghost { sprite: string; frame: number; flip: boolean; x: number; y: number; vx: number; vy: number; ramp: Ramp; life: number; t: number; layer: Layer }
interface Meal { frames: HTMLCanvasElement[]; x: number; y: number; life: number; t: number }
interface Glow { x: number; y: number; r0: number; r1: number; color: string; life: number; t: number; at: (() => Point | null) | null; hold: number }
interface Trail { at: () => Point | null; ramp: Ramp; pts: Float32Array; n: number; head: number; width: number; layer: Layer; done: boolean }
interface Act { life: number; t: number; step: ((t: number, k: number) => boolean | void) | null; draw: ((ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, k: number) => void) | null; layer: Layer }
/** How a creature's body answers a blow. */
interface Pose { t: number; dx: number; dy: number; power: number }
interface Flash { t: number; life: number; color: string; amount: number }

type Handler = (e: FxEvent, fx: Fx, g: Game) => void;
const handlers = new Map<FxName, Handler[]>();
const everyFrame: ((fx: Fx, g: Game) => void)[] = [];
/** Listen to an event. Call it at the top level of a file in effects/. */
export function on(name: FxName | readonly FxName[], fn: Handler): void {
  for (const n of typeof name === 'string' ? [name] : name) handlers.set(n, [...(handlers.get(n) ?? []), fn]);
}
/** Run every frame of play (ambience: rain, birds, fireflies). Keep it cheap and read only. */
export function always(fn: (fx: Fx, g: Game) => void): void {
  everyFrame.push(fn);
}
export const listens = (name: FxName): boolean => handlers.has(name);

/** At most two full-screen flashes a second, whoever asks. */
export const FLASH_GAP = 30;

export class Fx {
  g!: Game;
  /** Frames this Fx has run. */
  now = 0;
  level = 3;
  private seed = 0x2f6e2b1;
  readonly bits = new Particles(QUALITY[3].particles, () => this.r());
  readonly lights = new LightMap();
  private rings: Ring[] = [];
  private arcs: Arc[] = [];
  private anims: Anim[] = [];
  private decals: Decal[] = [];
  private ghosts: Ghost[] = [];
  private meals: Meal[] = [];
  private glows: Glow[] = [];
  private trails: Trail[] = [];
  private acts: Act[] = [];
  private poses = new Map<Actor, Pose>();
  private heroPose: Pose | null = null;
  private flashes: Flash = { t: 1, life: 0, color: '#ffffff', amount: 0 };
  private flashAt = -999;
  private map: unknown = null;

  constructor() {
    this.bits.onWet = (x, y) => this.ring(x, y, 1, 4, 12, WET_RING, { flat: 0.5, layer: 'floor' });
  }

  /** Our own dice, 0 to 1. NEVER g.rand(): that one belongs to the game. */
  r(): number {
    let s = this.seed;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.seed = s;
    return (s >>> 0) / 4294967296;
  }
  /** From a to b. */
  rr(a: number, b: number): number {
    return a + (b - a) * this.r();
  }
  /** How many of `n` the present quality allows (never less than 1). */
  many(n: number): number {
    return Math.max(1, Math.round(n * QUALITY[this.level]!.share));
  }
  get calm(): boolean {
    return this.g.save.settings.reduceFlash;
  }

  setLevel(n: number): void {
    this.level = Math.max(0, Math.min(3, n));
    this.bits.limit = QUALITY[this.level]!.particles;
    this.lights.limit = QUALITY[this.level]!.lights;
  }

  clear(): void {
    this.bits.clear();
    this.rings.length = this.arcs.length = this.anims.length = this.decals.length = this.ghosts.length = this.meals.length = this.glows.length = this.trails.length = this.acts.length = 0;
    this.poses.clear();
    this.heroPose = null;
  }

  // ------------------------------------------------------------- making things
  /** Throw `n` particles from a point, fanned around a direction (none: all round). */
  spray(s: Spray, n: number, x: number, y: number, dx = 0, dy = 0): void {
    this.bits.spray(s, this.many(n), x, y, dx, dy);
  }

  /** A ring growing from r0 to r1. `flat` 0.6 lies on the floor, 1 stands in the air. */
  ring(x: number, y: number, r0: number, r1: number, life: number, ramp: Ramp, o: { thick?: number; flat?: number; layer?: Layer } = {}): void {
    if (this.rings.length >= QUALITY[this.level]!.rings) return;
    this.rings.push({ x, y, r0, r1, life, t: 0, ramp, thick: o.thick ?? 1, flat: o.flat ?? 0.7, layer: o.layer ?? 'mid' });
  }

  /** A crackling line between two points: jumps to a new shape every third frame. `jag` = how far it strays. */
  arc(x0: number, y0: number, x1: number, y1: number, life: number, ramp: Ramp, o: { jag?: number; layer?: Layer } = {}): void {
    if (this.arcs.length >= 10) return;
    const n = Math.max(2, Math.min(16, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 7)));
    const a: Arc = { pts: new Float32Array((n + 1) * 2), n, life, t: 0, ramp, layer: o.layer ?? 'over', jag: o.jag ?? 4, x0, y0, x1, y1 };
    this.jag(a);
    this.arcs.push(a);
  }

  /** Play a picture of sprites.ts, centred. `every` = frames each cell stays; `at` = follow something; `turn` = quarter turns (see turnOf); `held` = waits out a hit-stop with the world. */
  play(id: string, x: number, y: number, o: { every?: number; turn?: number; layer?: Layer; at?: () => Point | null; delay?: number; held?: boolean } = {}): void {
    if (this.anims.length >= 80) return;
    this.anims.push({ id, x, y, every: o.every ?? 2, t: 0, turn: o.turn ?? 0, layer: o.layer ?? 'mid', at: o.at ?? null, delay: o.delay ?? 0, held: o.held ?? false });
  }

  /** A mark on the floor that stays `life` frames and then thins out. Not on walls, water or pits. */
  decal(id: string, x: number, y: number, life: number, o: { frame?: number; turn?: number } = {}): void {
    if (this.ground(x, y) !== 0) return;
    if (this.decals.length >= QUALITY[this.level]!.decals) this.decals.shift();
    this.decals.push({ id, frame: o.frame ?? Math.floor(this.r() * fxFrames(id)), turn: o.turn ?? 0, x: Math.round(x), y: Math.round(y), life, t: 0 });
  }

  /** The outline of a sprite in one colour after another, left behind where it stood (top-left x, y). */
  ghost(sprite: string, frame: number, x: number, y: number, ramp: Ramp, life: number, o: { flip?: boolean; vx?: number; vy?: number; layer?: Layer } = {}): void {
    if (this.ghosts.length >= 16) return;
    this.ghosts.push({ sprite, frame, flip: o.flip ?? false, x, y, vx: (o.vx ?? 0) / 60, vy: (o.vy ?? 0) / 60, ramp, life, t: 0, layer: o.layer ?? 'mid' });
  }

  /** A sprite eaten away from the side (dx, dy) points away from: burnt, frozen to nothing, dissolved. Whole for `delay` frames first. */
  consume(sprite: string, frame: number, x: number, y: number, dx: number, dy: number, edge: readonly string[], life: number, flip = false, delay = 0): void {
    if (this.meals.length >= 8) return;
    this.meals.push({ frames: eat(sprite, frame, flip, Math.sign(dx), dx !== 0 ? 0 : Math.sign(dy), edge), x, y, life, t: -delay });
  }

  /** Light that comes and goes: full for the first `hold` share of its life, then shrinking from r0 to r1. */
  light(x: number, y: number, r0: number, r1: number, color: string, life: number, o: { at?: () => Point | null; hold?: number } = {}): void {
    if (this.glows.length >= 24) return;
    this.glows.push({ x, y, r0, r1, color, life, t: 0, at: o.at ?? null, hold: o.hold ?? 0 });
  }

  /** A ribbon behind something that moves; ends by itself when `at` returns null. */
  trail(at: () => Point | null, ramp: Ramp, length = 8, o: { width?: number; layer?: Layer } = {}): void {
    if (this.trails.length >= 14) return;
    this.trails.push({ at, ramp, pts: new Float32Array(length * 2), n: 0, head: 0, width: o.width ?? 2, layer: o.layer ?? 'mid', done: false });
  }

  /** Anything of your own that lasts: `step` gets the frame and the share of life gone; return false to end it early. */
  act(life: number, step: Act['step'], draw: Act['draw'] = null, layer: Layer = 'mid'): void {
    if (this.acts.length < 40) this.acts.push({ life, t: -1, step, draw, layer });
  }

  /** Do something `n` frames from now. */
  later(n: number, fn: () => void): void {
    if (n <= 0) fn();
    else this.act(n + 1, (t) => (t >= n ? (fn(), false) : undefined));
  }

  /** The body of a creature takes a blow: white for a moment, squashed, shaken, then springs back. */
  recoil(a: Actor, dx: number, dy: number, power: number, delay = 0): void {
    this.poses.set(a, { t: -delay, dx, dy, power });
  }

  /** The same squash and spring for the hero (no white). */
  jolt(dx: number, dy: number, power: number): void {
    this.heroPose = { t: 0, dx, dy, power };
  }

  /**
   * A flash of the whole picture. Never with "Reduce flashing", never more than two a second, never white-hot:
   * for the greatest moments only.
   */
  flash(color: string, amount: number, life: number): void {
    if (this.calm || this.now - this.flashAt < FLASH_GAP) return;
    this.flashAt = this.now;
    this.flashes = { t: 0, life, color, amount: Math.min(0.6, amount) };
  }

  // -------------------------------------------------------------- asking the game
  /** 0 floor, 1 wall, 2 wet, 3 nothing there. */
  readonly ground = (x: number, y: number): number => {
    const k = this.g.terrainAtPx(x, y);
    return k === TERRAIN.solid ? 1 : k === TERRAIN.deep || k === TERRAIN.shallow || k === TERRAIN.current || k === TERRAIN.poison ? 2 : k === TERRAIN.pit || k === TERRAIN.lava ? 3 : 0;
  };
  /** Is this point on (or within `m` pixels of) the picture? */
  seen(x: number, y: number, m = 24): boolean {
    const c = this.g.cam;
    return x > c.x - m && x < c.x + VIEW_W + m && y > c.y - m && y < c.y + VIEW_H + m;
  }
  get heroX(): number {
    return this.g.p.x + 5;
  }
  /** The hero's feet. */
  get heroY(): number {
    return this.g.p.y + 8;
  }

  // ---------------------------------------------------------------- one frame
  /** One frame of play. `events`: what happened in it. */
  step(g: Game, events: readonly FxEvent[]): void {
    this.g = g;
    this.now++;
    if (this.map !== g.map) {
      this.map = g.map;
      this.clear();
    }
    for (const e of events) {
      const hs = handlers.get(e.name);
      if (hs) for (const h of hs) h(e, this, g);
    }
    for (const fn of everyFrame) fn(this, g);
    for (let i = 0; i < this.acts.length; i++) {
      const a = this.acts[i]!;
      a.t++;
      if (a.t >= a.life || a.step?.(a.t, a.t / a.life) === false) this.acts.splice(i--, 1);
    }
    this.bits.step(this.ground);
    age(this.rings);
    age(this.ghosts);
    age(this.meals);
    age(this.decals);
    for (const h of this.ghosts) {
      h.x += h.vx;
      h.y += h.vy;
    }
    for (const a of this.arcs) if (a.t % 3 === 2) this.jag(a);
    age(this.arcs);
    for (let i = 0; i < this.glows.length; i++) {
      const l = this.glows[i]!;
      const p = l.at?.();
      if (p) {
        l.x = p.x;
        l.y = p.y;
      }
      if (++l.t >= l.life || p === null) this.glows.splice(i--, 1);
    }
    for (let i = 0; i < this.anims.length; i++) {
      const a = this.anims[i]!;
      if (a.held && g.feel.stopped) continue;
      if (a.delay > 0) {
        a.delay--;
        continue;
      }
      const p = a.at?.();
      if (p) {
        a.x = p.x;
        a.y = p.y;
      }
      if (++a.t >= a.every * fxFrames(a.id) || p === null) this.anims.splice(i--, 1);
    }
    for (let i = 0; i < this.trails.length; i++) {
      const t = this.trails[i]!;
      const p = t.done ? null : t.at();
      const cap = t.pts.length / 2;
      if (p) {
        t.head = (t.head + 1) % cap;
        t.pts[t.head * 2] = p.x;
        t.pts[t.head * 2 + 1] = p.y;
        t.n = Math.min(cap, t.n + 1);
      } else {
        t.done = true;
        if (--t.n <= 0) this.trails.splice(i--, 1);
      }
    }
    for (const [a, p] of this.poses) if (++p.t > 18 || a.remove) this.poses.delete(a);
    if (this.heroPose && ++this.heroPose.t > 18) this.heroPose = null;
    this.flashes.t++;
  }

  private jag(a: Arc): void {
    const nx = -(a.y1 - a.y0);
    const ny = a.x1 - a.x0;
    const l = Math.hypot(nx, ny) || 1;
    for (let i = 0; i <= a.n; i++) {
      const k = i / a.n;
      const off = i === 0 || i === a.n ? 0 : (this.r() * 2 - 1) * a.jag;
      a.pts[i * 2] = a.x0 + (a.x1 - a.x0) * k + (nx / l) * off;
      a.pts[i * 2 + 1] = a.y0 + (a.y1 - a.y0) * k + (ny / l) * off;
    }
  }

  // ------------------------------------------------------------------- drawing
  draw(ctx: CanvasRenderingContext2D, layer: Layer, cx: number, cy: number): void {
    if (layer === 'floor') {
      for (const d of this.decals) {
        const left = d.life - d.t;
        const thin = left > 60 ? 0 : Math.min(THIN - 1, Math.floor(((60 - left) / 60) * THIN));
        this.cell(ctx, d.id, d.frame, d.x, d.y, d.turn, thin, cx, cy);
      }
    }
    if (layer === 'mid') {
      for (const m of this.meals) {
        const f = m.frames[Math.max(0, Math.min(EATEN - 1, Math.floor((m.t / m.life) * EATEN)))]!;
        ctx.drawImage(f, Math.round(m.x - cx), Math.round(m.y - cy));
      }
    }
    for (const h of this.ghosts) {
      if (h.layer !== layer) continue;
      const k = h.t / h.life;
      const c = h.ramp[Math.min(h.ramp.length - 1, Math.floor(k * h.ramp.length))]!;
      drawSprite(ctx, h.sprite, h.frame, Math.round(h.x - cx), Math.round(h.y - cy), { tint: inkOf(c), alpha: k < 0.34 ? 0.8 : k < 0.67 ? 0.5 : 0.25, flip: h.flip });
    }
    for (const r of this.rings) if (r.layer === layer) this.drawRing(ctx, r, cx, cy);
    for (const t of this.trails) if (t.layer === layer) this.drawTrail(ctx, t, cx, cy);
    for (const a of this.anims) if (a.layer === layer && a.delay <= 0) this.cell(ctx, a.id, Math.floor(a.t / a.every), a.x, a.y, a.turn, 0, cx, cy);
    this.bits.draw(ctx, layer, cx, cy, VIEW_W, VIEW_H);
    for (const a of this.arcs) if (a.layer === layer) this.drawArc(ctx, a, cx, cy);
    for (const a of this.acts) if (a.draw && a.layer === layer && a.t >= 0) a.draw(ctx, cx, cy, a.t, a.t / a.life);
  }

  /** One cell of a picture, centred on a map point (for `draw` of an act). */
  cell(ctx: CanvasRenderingContext2D, id: string, frame: number, x: number, y: number, turn: number, thin: number, cx: number, cy: number): void {
    const s = fxSize(id, turn);
    const px = Math.round(x - s.w / 2 - cx);
    const py = Math.round(y - s.h / 2 - cy);
    if (px > VIEW_W || py > VIEW_H || px + s.w < 0 || py + s.h < 0) return;
    const img = fxImage(id, frame, turn, thin);
    if (img) ctx.drawImage(img, px, py);
  }

  private drawRing(ctx: CanvasRenderingContext2D, r: Ring, cx: number, cy: number): void {
    const k = r.t / r.life;
    const out = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k));
    const inn = Math.max(0, out - Math.max(1, r.thick * (1 - k)));
    ctx.fillStyle = inkOf(r.ramp[Math.min(r.ramp.length - 1, Math.floor(k * r.ramp.length))]!);
    const x = Math.round(r.x - cx);
    const y = Math.round(r.y - cy);
    // Past its middle it breaks into dashes.
    const gaps = k > 0.55;
    const hh = Math.floor(out * r.flat);
    for (let j = -hh; j <= hh; j++) {
      const v = (j / (r.flat || 1)) ** 2;
      const a = Math.round(Math.sqrt(Math.max(0, out * out - v)));
      const next = Math.abs(j) === hh ? 0 : Math.sqrt(Math.max(0, inn * inn - v));
      const w = Math.max(1, a - Math.round(next));
      if (gaps && ((j + 64 + r.t) >> 1) % 3 === 0) continue;
      ctx.fillRect(x - a, y + j, w, 1);
      ctx.fillRect(x + a - w + 1, y + j, w, 1);
    }
  }

  private drawArc(ctx: CanvasRenderingContext2D, a: Arc, cx: number, cy: number): void {
    const k = a.t / a.life;
    const c = Math.min(a.ramp.length - 1, Math.floor(k * a.ramp.length));
    for (const [w, ci] of k < 0.5 ? ([[3, c + 1], [1, c]] as const) : ([[1, c]] as const)) {
      ctx.fillStyle = inkOf(a.ramp[Math.min(a.ramp.length - 1, ci)]!);
      for (let i = 0; i < a.n; i++) line(ctx, a.pts[i * 2]! - cx, a.pts[i * 2 + 1]! - cy, a.pts[i * 2 + 2]! - cx, a.pts[i * 2 + 3]! - cy, w);
    }
  }

  private drawTrail(ctx: CanvasRenderingContext2D, t: Trail, cx: number, cy: number): void {
    const cap = t.pts.length / 2;
    for (let i = t.n - 1; i > 0; i--) {
      const a = (t.head - i + cap) % cap;
      const b = (a + 1) % cap;
      const k = i / cap;
      ctx.fillStyle = inkOf(t.ramp[Math.min(t.ramp.length - 1, Math.floor(k * t.ramp.length))]!);
      line(ctx, t.pts[a * 2]! - cx, t.pts[a * 2 + 1]! - cy, t.pts[b * 2]! - cx, t.pts[b * 2 + 1]! - cy, Math.max(1, Math.round(t.width * (1 - k))));
    }
  }

  /** Hand this frame's passing lights to the light map (called first, so they win over lamps). */
  shine(): void {
    for (const l of this.glows) {
      const k = Math.max(0, l.t / l.life - l.hold) / (1 - l.hold || 1);
      this.lights.add(l.x, l.y, l.r0 + (l.r1 - l.r0) * k, l.color, 1);
    }
  }

  private opts: SpriteOpts = {};
  /** How a creature is drawn this frame: the options the renderer meant, bent by the blow it has just taken. */
  body(a: Actor, o: SpriteOpts): SpriteOpts {
    const p = this.poses.get(a);
    if (!p) {
      // (The long white blink of the old look gives way to the recoil.)
      return o;
    }
    const t = p.t;
    const q = Object.assign(this.opts, o);
    q.push = undefined;
    q.grow = undefined;
    q.flash = o.flash ?? false;
    if (t < 0) {
      q.flash = false;
      return q;
    }
    // White for four frames, then itself again while it still rocks.
    if (a.d.tele !== true || a.frozen > 0) q.flash = t < 4;
    // (A frozen body is as hard as stone.)
    if (a.frozen <= 0) bend(q, p);
    return q;
  }
  private heroOpts: SpriteOpts = {};
  hero(): SpriteOpts | undefined {
    if (!this.heroPose) return undefined;
    this.heroOpts.push = this.heroOpts.grow = undefined;
    bend(this.heroOpts, this.heroPose);
    return this.heroOpts;
  }

  /** The flash of the whole picture right now: colour and opacity, or null. */
  get flashNow(): { color: string; amount: number } | null {
    const f = this.flashes;
    if (f.t >= f.life) return null;
    // In flat steps, not a fade.
    return { color: f.color, amount: f.amount * (Math.ceil((1 - f.t / f.life) * 3) / 3) };
  }

  /** For tests and the stress page. */
  get load(): { bits: number; decals: number; rings: number; anims: number; lights: number; acts: number } {
    return { bits: this.bits.count, decals: this.decals.length, rings: this.rings.length, anims: this.anims.length, lights: this.lights.count, acts: this.acts.length };
  }
}

/** Squash against the blow while the world stands still, spring back after it. */
function bend(q: SpriteOpts, p: Pose): void {
  const t = p.t;
  const heavy = p.power >= 1.5 ? 1 : 0;
  const flat = Math.abs(p.dx) >= Math.abs(p.dy);
  let give = 0;
  let slip = 0;
  if (t < 4) {
    give = -(3 + heavy);
    slip = t % 2 === 0 ? 2 : 1;
  } else if (t < 8) {
    give = 2 + heavy;
    slip = 1;
  } else if (t < 11) give = -1;
  else if (t < 14) give = 1;
  if (give !== 0) q.grow = flat ? [give, -Math.sign(give) * (Math.abs(give) - 1)] : [-Math.sign(give) * (Math.abs(give) - 1), give];
  if (slip !== 0) q.push = [Math.round(p.dx * slip), Math.round(p.dy * slip)];
}

/** A line of whole pixels. */
export function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w = 1): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const o = (w - 1) >> 1;
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, w, w);
}

function age(list: { t: number; life: number }[]): void {
  for (let i = 0; i < list.length; i++) if (++list[i]!.t >= list[i]!.life) list.splice(i--, 1);
}

const WET_RING = RAMPS.water;
