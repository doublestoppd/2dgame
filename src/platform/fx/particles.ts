// Pooled particles: whole pixels, whole colours, a fake height. Everything is
// in typed arrays, so a burst makes no garbage, and drawing goes colour by
// colour, so a hundred sparks cost a handful of fillStyle changes.
//
// Lengths are pixels, speeds pixels per second, times frames (60 a second).

import { inkOf, type Ramp } from './palette';

/** Where it is drawn: under everybody, over everybody, or over the darkness too (things that shine by themselves). */
export type Layer = 'floor' | 'mid' | 'over';
const LAYERS: Record<Layer, number> = { floor: 0, mid: 1, over: 2 };

export type Shape = 'dot' | 'cross' | 'chip' | 'streak' | 'tongue' | 'leaf' | 'bubble' | 'puff';
const SHAPES: Record<Shape, number> = { dot: 0, cross: 1, chip: 2, streak: 3, tongue: 4, leaf: 5, bubble: 6, puff: 7 };

type Range = readonly [number, number];
export interface Spray {
  ramp: Ramp;
  shape?: Shape;
  /** Speed along the floor, and the half-angle of the fan around the direction (Math.PI: all round). */
  speed: Range;
  spread?: number;
  /** Speed upwards at birth, and the height it starts at. */
  up?: Range;
  z?: Range;
  /** Pull downwards (px/s2); negative rises. */
  grav?: number;
  /** Share of speed kept each second (1 none lost, 0.02 stops soon). */
  drag?: number;
  life: Range;
  /** Pixels across, at birth and at the end. */
  size?: Range;
  /** Share of the fall that comes back up (0 lies still where it lands). */
  bounce?: number;
  /** What happens on the floor: lies there, or is gone. */
  land?: 'stay' | 'die';
  /** Stops at walls and disappears in water and pits. */
  solid?: boolean;
  /** Swings from side to side as it goes, in pixels. */
  sway?: number;
  /** Born anywhere within this many pixels. */
  jitter?: number;
  layer?: Layer;
}

/** What particles may ask of the ground: 0 floor, 1 wall, 2 wet, 3 nothing there. */
export type Ground = (x: number, y: number) => number;

export class Particles {
  readonly cap: number;
  /** How many may live at the present quality. */
  limit: number;
  count = 0;
  private x: Float32Array; private y: Float32Array; private z: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private grav: Float32Array; private drag: Float32Array; private bounce: Float32Array; private sway: Float32Array;
  private t: Uint16Array; private life: Uint16Array; private s0: Float32Array; private s1: Float32Array;
  private shape: Uint8Array; private layer: Uint8Array; private flags: Uint8Array; private seed: Uint8Array;
  private ramps: Ramp[];
  private all: (Float32Array | Uint16Array | Uint8Array)[];
  private next: Int32Array;
  private heads = new Int32Array(512).fill(-1);
  /** Something fell into water: the core makes a ring of it. */
  onWet: ((x: number, y: number) => void) | null = null;

  constructor(cap: number, private rnd: () => number) {
    this.cap = this.limit = cap;
    const f = (): Float32Array => new Float32Array(cap);
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.grav = f(); this.drag = f(); this.bounce = f(); this.sway = f(); this.s0 = f(); this.s1 = f();
    this.t = new Uint16Array(cap); this.life = new Uint16Array(cap);
    this.shape = new Uint8Array(cap); this.layer = new Uint8Array(cap); this.flags = new Uint8Array(cap); this.seed = new Uint8Array(cap);
    this.all = [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.grav, this.drag, this.bounce, this.sway, this.t, this.life, this.s0, this.s1, this.shape, this.layer, this.flags, this.seed];
    this.ramps = new Array<Ramp>(cap).fill([0]);
    this.next = new Int32Array(cap);
  }

  clear(): void {
    this.count = 0;
  }

  /** `n` of them from (x, y), fanned around (dx, dy). */
  spray(s: Spray, n: number, x: number, y: number, dx = 0, dy = 0): void {
    const r = this.rnd;
    const base = dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx);
    const spread = dx === 0 && dy === 0 ? Math.PI : (s.spread ?? Math.PI);
    for (let k = 0; k < n; k++) {
      if (this.count >= this.limit) return;
      const i = this.count++;
      const a = base + (r() * 2 - 1) * spread;
      const v = s.speed[0] + r() * (s.speed[1] - s.speed[0]);
      const j = s.jitter ?? 0;
      this.x[i] = x + (r() * 2 - 1) * j;
      this.y[i] = y + (r() * 2 - 1) * j * 0.7;
      this.z[i] = s.z ? s.z[0] + r() * (s.z[1] - s.z[0]) : 0;
      this.vx[i] = (Math.cos(a) * v) / 60;
      // The floor is seen at a slant: speed away from the eye is shorter.
      this.vy[i] = (Math.sin(a) * v * 0.8) / 60;
      this.vz[i] = s.up ? (s.up[0] + r() * (s.up[1] - s.up[0])) / 60 : 0;
      this.grav[i] = (s.grav ?? 0) / 3600;
      this.drag[i] = Math.pow(s.drag ?? 1, 1 / 60);
      this.bounce[i] = s.bounce ?? 0;
      this.sway[i] = s.sway ?? 0;
      this.t[i] = 0;
      this.life[i] = Math.max(1, s.life[0] + r() * (s.life[1] - s.life[0]));
      this.s0[i] = s.size?.[0] ?? 1;
      this.s1[i] = s.size?.[1] ?? 1;
      this.shape[i] = SHAPES[s.shape ?? 'dot'];
      this.layer[i] = LAYERS[s.layer ?? 'mid'];
      this.flags[i] = (s.land === 'die' ? 1 : 0) | (s.solid ? 2 : 0);
      this.seed[i] = r() * 256;
      this.ramps[i] = s.ramp;
    }
  }

  step(ground: Ground): void {
    for (let i = 0; i < this.count; i++) {
      if (++this.t[i]! >= this.life[i]!) {
        this.kill(i--);
        continue;
      }
      let vx = this.vx[i]!;
      let vy = this.vy[i]!;
      const resting = this.z[i]! <= 0 && this.vz[i]! === 0 && this.grav[i]! > 0;
      if (this.flags[i]! & 2 && (vx !== 0 || vy !== 0) && ground(this.x[i]! + vx, this.y[i]! + vy) === 1) {
        // Against a wall it drops where it is.
        vx = this.vx[i] = -vx * 0.25;
        vy = this.vy[i] = -vy * 0.25;
      }
      this.x[i]! += vx;
      this.y[i]! += vy;
      const d = resting ? 0.8 : this.drag[i]!;
      this.vx[i] = vx * d;
      this.vy[i] = vy * d;
      if (resting) continue;
      this.vz[i]! -= this.grav[i]!;
      this.z[i]! += this.vz[i]!;
      if (this.z[i]! > 0 || this.grav[i]! <= 0) continue;
      this.z[i] = 0;
      const g = this.flags[i]! & 2 ? ground(this.x[i]!, this.y[i]!) : 0;
      if (g >= 2) {
        if (g === 2) this.onWet?.(this.x[i]!, this.y[i]!);
        this.kill(i--);
        continue;
      }
      if (this.flags[i]! & 1) {
        this.kill(i--);
        continue;
      }
      const up = -this.vz[i]! * this.bounce[i]!;
      this.vz[i] = up > 0.35 ? up : 0;
    }
  }

  private kill(i: number): void {
    const j = --this.count;
    if (i === j) return;
    for (const a of this.all) a[i] = a[j]!;
    this.ramps[i] = this.ramps[j]!;
  }

  private used: number[] = [];
  draw(ctx: CanvasRenderingContext2D, layer: Layer, cx: number, cy: number, w: number, h: number): void {
    const want = LAYERS[layer];
    const heads = this.heads;
    const used = this.used;
    used.length = 0;
    let shadows = false;
    for (let i = 0; i < this.count; i++) {
      if (this.layer[i] !== want) continue;
      const sx = this.x[i]! - cx;
      const sy = this.y[i]! - cy;
      if (sx < -8 || sx > w + 8 || sy < -8 || sy - this.z[i]! > h + 8) continue;
      const r = this.ramps[i]!;
      const c = r[Math.min(r.length - 1, Math.floor((this.t[i]! / this.life[i]!) * r.length))]!;
      if (heads[c]! < 0) used.push(c);
      this.next[i] = heads[c]!;
      heads[c] = i;
      if (want === 1 && this.z[i]! > 2 && this.grav[i]! > 0) shadows = true;
    }
    if (shadows) {
      // A speck of shade under whatever is in the air: it is what makes the height read.
      ctx.fillStyle = '#1f1a24';
      ctx.globalAlpha = 0.3;
      for (let i = 0; i < this.count; i++) {
        if (this.layer[i] !== want || this.z[i]! <= 2 || this.grav[i]! <= 0) continue;
        ctx.fillRect(Math.round(this.x[i]! - cx), Math.round(this.y[i]! - cy), this.s0[i]! >= 2 ? 2 : 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    for (const c of used) {
      let i = heads[c]!;
      heads[c] = -1;
      ctx.fillStyle = inkOf(c);
      for (; i >= 0; i = this.next[i]!) this.one(ctx, i, cx, cy);
    }
  }

  private one(ctx: CanvasRenderingContext2D, i: number, cx: number, cy: number): void {
    const t = this.t[i]!;
    const k = t / this.life[i]!;
    const s = Math.max(1, Math.round(this.s0[i]! + (this.s1[i]! - this.s0[i]!) * k));
    const sway = this.sway[i]! === 0 ? 0 : Math.sin(t * 0.13 + this.seed[i]!) * this.sway[i]!;
    const x = Math.round(this.x[i]! + sway - cx - (s - 1) / 2);
    const y = Math.round(this.y[i]! - this.z[i]! - cy - (s - 1) / 2);
    switch (this.shape[i]) {
      case 1: { // cross
        const m = s >> 1;
        ctx.fillRect(x, y + m, s, s > 4 ? 2 : 1);
        ctx.fillRect(x + m, y, s > 4 ? 2 : 1, s);
        return;
      }
      case 2: { // a chip, tumbling until it lies
        const flat = this.z[i]! <= 0 && this.vz[i] === 0;
        const turn = flat ? this.seed[i]! & 1 : ((t + this.seed[i]!) >> 2) % 3;
        if (s < 2) ctx.fillRect(x, y, 1, 1);
        else if (turn === 0) ctx.fillRect(x, y, s, Math.max(1, s - 1));
        else if (turn === 1) ctx.fillRect(x, y, Math.max(1, s - 1), s);
        else ctx.fillRect(x, y, s, s);
        return;
      }
      case 3: { // a streak behind its own path
        const l = Math.hypot(this.vx[i]!, this.vy[i]! - this.vz[i]!) || 1;
        const ux = this.vx[i]! / l;
        const uy = (this.vy[i]! - this.vz[i]!) / l;
        const len = Math.max(1, Math.round((this.s0[i]! + (this.s1[i]! - this.s0[i]!) * k)));
        for (let n = 0; n < len; n++) ctx.fillRect(Math.round(this.x[i]! - cx - ux * n), Math.round(this.y[i]! - this.z[i]! - cy - uy * n), 1, 1);
        return;
      }
      case 4: // a lick of flame
        ctx.fillRect(x, y, s, s);
        if (s > 1) ctx.fillRect(x + (((t >> 2) + this.seed[i]!) & 1 ? 0 : s - 1), y - 1, 1, 1);
        if (s > 2) ctx.fillRect(x + 1, y - 2, 1, 1);
        return;
      case 5: // a leaf turning over
        if (s > 2) {
          // (A great one: a small slanted blade, then seen flat.)
          if (((t + this.seed[i]!) >> 3) & 1) {
            ctx.fillRect(x, y, 3, 2);
            ctx.fillRect(x + 3, y + 1, 1, 1);
          } else {
            ctx.fillRect(x + 1, y, 2, 2);
            ctx.fillRect(x, y + 1, 2, 2);
          }
          return;
        }
        if (((t + this.seed[i]!) >> 3) & 1) ctx.fillRect(x, y, 2, 1);
        else {
          ctx.fillRect(x, y, 1, 1);
          ctx.fillRect(x + 1, y + 1, 1, 1);
        }
        return;
      case 6: // a bubble
        if (s < 3) ctx.fillRect(x, y, 1, 1);
        else {
          ctx.fillRect(x + 1, y, s - 2, 1);
          ctx.fillRect(x + 1, y + s - 1, s - 2, 1);
          ctx.fillRect(x, y + 1, 1, s - 2);
          ctx.fillRect(x + s - 1, y + 1, 1, s - 2);
        }
        return;
      case 7: // a round puff, corners off
        if (s < 3) ctx.fillRect(x, y, s, s);
        else {
          ctx.fillRect(x + 1, y, s - 2, s);
          ctx.fillRect(x, y + 1, s, s - 2);
        }
        return;
      default:
        ctx.fillRect(x, y, s, s);
    }
  }
}
