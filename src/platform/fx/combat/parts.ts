// The ways a body can end, shared by small creatures and guardians: it bursts
// into pieces of itself, is thrown on its back, unravels upwards, folds into a
// line, swells and pops. And what only the greatest moments use: the room
// going dark, light breaking out of the cracks.

import { line, type Fx, type Point } from '../core';
import { inkOf, type Ramp } from '../palette';
import type { Layer } from '../particles';
import { inkedBody, piecesOf, thinned, THINS, type Body, type Cut, type Pic } from './body';

type Range = readonly [number, number];
type Ctx = CanvasRenderingContext2D;

/** A picture turned by quarter turns, its middle at (x, y). */
export function putTurned(ctx: Ctx, img: Pic, x: number, y: number, turn: number, flip = false): void {
  const t = ((turn % 4) + 4) % 4;
  if (t === 0 && !flip) return void ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
  const w = t % 2 ? img.height : img.width;
  const h = t % 2 ? img.width : img.height;
  ctx.save();
  ctx.translate(Math.round(x - w / 2) + w / 2, Math.round(y - h / 2) + h / 2);
  ctx.rotate((t * Math.PI) / 2);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();
}
function shade(ctx: Ctx, x: number, y: number, w: number): void {
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#1f1a24';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y) - 1, Math.round(w), 2);
  ctx.globalAlpha = 1;
}
const fade = (t: number, life: number, last: number): number => (t < life - last ? 0 : Math.floor(((t - life + last) / last) * THINS));

export interface Break {
  cut?: Cut;
  n?: number;
  /** Colour of the fresh break. */
  edge?: string | null;
  /** Frames it still stands first. */
  delay?: number;
  /** Outwards from the middle, and along (dx, dy). Pixels a second. */
  out?: Range;
  dx?: number;
  dy?: number;
  push?: number;
  up?: Range;
  grav?: number;
  bounce?: number;
  /** Quarter turns a second. */
  spin?: number;
  life?: number;
  /** Each piece lets go this many frames after the one before, from the top. */
  ripple?: number;
  /** A piece touches the floor for the first time. */
  onLand?: (x: number, y: number, i: number) => void;
  /** Colours the fresh break goes through as it cools; the last one stays. */
  cool?: readonly string[];
  /** Change a piece before it flies: `id` says which it is. */
  each?: (q: Bit, id: number) => void;
  /** They melt where they lie instead of crumbling: a wet spot in this picture. */
  melt?: string;
}
export interface Bit { img: Pic; x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; roll?: boolean; wait: number; rest: boolean; hit: boolean; w: number; h: number }

/** Which way is away from the hero, seen from (x, y); null when he stands far off. */
export function awayFrom(fx: Fx, x: number, y: number): Point | null {
  const dx = x - fx.heroX;
  const dy = y - fx.heroY;
  const l = Math.hypot(dx, dy);
  return l > 44 || l < 1 ? null : { x: dx / l, y: dy / l };
}
/** Is this point on the hero? What lands there goes under him. */
const onHero = (fx: Fx, x: number, y: number): boolean => Math.abs(x - fx.heroX) < 11 && y > fx.heroY - 20 && y < fx.heroY + 7;

/** The body falls into pieces of itself; they fly (never at the hero), bounce, lie a while and crumble. */
export function shatter(fx: Fx, b: Body, o: Break = {}): void {
  const { delay = 0, out = [20, 60], dx = 0, dy = 0, push = 30, up = [40, 90], grav = 420, bounce = 0.3, spin = 6, life = 70, ripple = 0 } = o;
  const heat = o.cool?.map((c) => piecesOf(b, o.cut ?? 'lumps', o.n ?? 6, c));
  const list = heat?.[0] ?? piecesOf(b, o.cut ?? 'lumps', o.n ?? 6, o.edge ?? null);
  const away = awayFrom(fx, b.x + b.w / 2, b.foot);
  const order = list.map((_, i) => i).sort((p, q) => list[p]!.oy - list[q]!.oy);
  const bits: Bit[] = list.map((p, i) => {
    let ax = p.ox - b.w / 2;
    const ay = p.oy - b.h / 2;
    const l = Math.hypot(ax, ay) || 1;
    const v = fx.rr(out[0], out[1]);
    let ux = ax / l;
    let uy = (ay / l) * 0.35;
    if (away) {
      // Into the half of the floor that lies away from him; what would have flown at him goes to one side.
      const along = ux * away.x + uy * away.y;
      let across = -ux * away.y + uy * away.x;
      if (Math.abs(across) < 0.4) across = i % 2 ? 0.7 : -0.7;
      ux = Math.abs(along) * away.x - across * away.y * 0.8 + away.x * 0.3;
      uy = Math.abs(along) * away.y + across * away.x * 0.6 + away.y * 0.3;
    }
    ax = ux;
    const q: Bit = {
      img: p.img, w: p.w, h: p.h, x: b.x + p.ox, y: b.foot - Math.min(3, p.h / 2) + (ay / b.h) * 5, z: Math.max(0, b.foot - Math.min(3, p.h / 2) + (ay / b.h) * 5 - (b.y + p.oy)),
      vx: (ax * v + dx * push * fx.rr(0.6, 1.3)) / 60, vy: (uy * v + dy * push * fx.rr(0.6, 1.3) * 0.8) / 60, vz: fx.rr(up[0], up[1]) / 60,
      turn: 0, spin: ((fx.r() < 0.5 ? -1 : 1) * spin * fx.rr(0.6, 1.3)) / 60, wait: delay + order.indexOf(i) * ripple, rest: false, hit: false,
    };
    o.each?.(q, p.id);
    return q;
  });
  const all = delay + life + bits.length * ripple;
  const g = grav / 3600;
  fx.act(all, () => {
    bits.forEach((q, i) => {
      if (q.wait > 0) return void q.wait--;
      if (q.rest) return;
      if (fx.ground(q.x + q.vx, q.y + q.vy) === 1) q.vx = q.vy = 0;
      q.x += q.vx;
      q.y += q.vy;
      q.vz -= g;
      q.z += q.vz;
      q.turn += q.spin;
      if (q.z > 0) return;
      if (q.roll) {
        // (Round things run on over the floor.)
        q.z = 0;
        if (!q.hit) o.onLand?.(q.x, q.y, i);
        q.hit = true;
        q.vz = q.vz < -0.8 ? -q.vz * bounce : 0;
        q.vx *= 0.965;
        q.vy *= 0.965;
        q.spin = q.vx * 0.22;
        if (Math.abs(q.vx) + Math.abs(q.vy) < 0.12) q.rest = true;
        return;
      }
      q.z = 0;
      if (!q.hit) o.onLand?.(q.x, q.y, i);
      q.hit = true;
      q.vx *= 0.5;
      q.vy *= 0.5;
      q.vz = -q.vz * bounce;
      q.spin *= 0.5;
      if (q.vz < 0.35) {
        q.rest = true;
        if (o.melt) fx.decal(o.melt, q.x, q.y, 70);
      }
    });
  }, (ctx, cx, cy, t) => draw(ctx, cx, cy, t, false), 'mid');
  fx.act(all, null, (ctx, cx, cy, t) => draw(ctx, cx, cy, t, true), 'floor');
  const draw = (ctx: Ctx, cx: number, cy: number, t: number, resting: boolean): void => {
    const f = fade(t, all, 24);
    const warm = heat?.[Math.min(heat.length - 1, Math.floor(Math.max(0, t - delay) / 9))];
    bits.forEach((q, i) => {
      if ((q.rest || (q.wait <= 0 && onHero(fx, q.x, q.y - q.z))) !== resting) return;
      if (!q.rest && q.z > 3 && q.wait <= 0) shade(ctx, q.x - cx, q.y - cy + 2, Math.min(8, q.w));
      const img = thinned(warm?.[i]?.img ?? q.img, f);
      if (img) putTurned(ctx, img, q.x - cx, q.y - q.z - cy, Math.round(q.turn));
    });
  };
}

/** The whole body is thrown head over heels and lands on its back. `end` runs where it lies when it is still. */
export function tumble(fx: Fx, b: Body, o: { dx?: number; dy?: number; far?: number; high?: number; air?: number; lie?: number; turns?: number; delay?: number; back?: (ctx: Ctx, x: number, y: number, t: number) => void; end?: (x: number, y: number) => void; bump?: (x: number, y: number) => void } = {}): void {
  const { dx = 0, dy = 0, far = 16, high = 14, air = 18, lie = 14, turns = 2, delay = 0 } = o;
  let x = b.x + b.w / 2;
  let y = b.foot;
  const spin = dx < 0 ? -1 : 1;
  const half = b.h / 2;
  fx.act(delay + air + lie + 1, (t0) => {
    const t = t0 - delay;
    if (t < 0 || t > air + lie) return;
    if (t < air) {
      const sx = (dx * far) / air;
      const sy = (dy * far) / air;
      if (fx.ground(x + sx, y + sy) !== 1) {
        x += sx;
        y += sy;
      }
    }
    if (t === air) o.bump?.(x, y);
    if (t === air + lie) o.end?.(x, y);
  }, (ctx, cx, cy, t0) => {
    const t = Math.max(0, t0 - delay);
    if (t >= air + lie) return;
    const k = Math.min(1, t / air);
    let z = Math.sin(k * Math.PI) * high;
    // One small hop after the fall, then its legs give a last kick.
    if (t > air && t < air + 6) z = 2;
    const kick = t > air + 6 && t % 4 < 2 ? 1 : 0;
    if (z > 2) shade(ctx, x - cx, y - cy, b.w * 0.6);
    if (o.back && t >= air) return o.back(ctx, Math.round(x - cx), Math.round(y - z - cy), t - air);
    putTurned(ctx, b.img, x - cx + kick, y - half - z - cy, spin * Math.round(k * turns));
  });
}

/** The body drawn through a shape of time: `form(k)` gives its width and height (1 = as it was), its feet staying where they are. */
export function morph(fx: Fx, b: Body, life: number, form: (k: number, t: number) => readonly [number, number], o: { delay?: number; ink?: (k: number) => string | null; at?: () => Point; layer?: Layer; dx?: number; dy?: number } = {}): void {
  const delay = o.delay ?? 0;
  fx.act(delay + life, null, (ctx, cx, cy, t0) => {
    const t = t0 - delay;
    if (t < 0) return;
    const [sx, sy] = form(t / life, t);
    const w = Math.max(1, Math.round(b.w * sx));
    const h = Math.max(1, Math.round(b.h * sy));
    const c = o.ink?.(t / life);
    ctx.drawImage(c ? inkedBody(b, c) : b.img, Math.round(b.x + (o.dx ?? 0) + (b.w - w) / 2 - cx), Math.round(b.y + (o.dy ?? 0) + b.h - h - cy), w, h);
  }, o.layer ?? 'mid');
}

/** It stands there for `n` frames, white, shoved 2 pixels along the blow and pressed flat by it: the moment everybody sees. */
export function struck(fx: Fx, b: Body, dx: number, dy: number, n = 6): void {
  morph(fx, b, n, (_k, t) => (t < 4 ? (Math.abs(dx) >= Math.abs(dy) ? [0.82, 1.1] : [1.1, 0.84]) : [1.12, 0.9]), { ink: (k) => (k < 0.7 ? '#ffffff' : null), dx: Math.round(dx * 2), dy: Math.round(dy * 2) });
}

/** It comes undone in strands from the feet up and drifts away. `ramp`: null keeps its own colours. */
export function unravel(fx: Fx, b: Body, life: number, o: { delay?: number; rise?: number; sway?: number; inks?: Ramp; dx?: number; layer?: Layer } = {}): void {
  const { delay = 0, rise = 22, sway = 5, dx = 0 } = o;
  fx.act(delay + life, null, (ctx, cx, cy, t0) => {
    const t = Math.max(0, t0 - delay);
    const k = t / life;
    for (let y = 0; y < b.h; y += 2) {
      // The lowest strands go first.
      const own = Math.max(0, Math.min(1, (k * 1.9 - (y / b.h < 0 ? 0 : 1 - y / b.h) * 0.9)));
      if (own >= 1) continue;
      const src = o.inks && own > 0.12 ? inkedBody(b, inkOf(o.inks[Math.min(o.inks.length - 1, Math.floor(own * o.inks.length))]!)) : b.img;
      const img = thinned(src, Math.floor(own * 3.4));
      if (!img) continue;
      const s = Math.sin(y * 0.55 + t * 0.22) * sway * own + dx * own * 14;
      ctx.drawImage(img, 0, y, b.w, 2, Math.round(b.x + s - cx), Math.round(b.y + y - own * own * rise - cy), b.w, 2);
    }
  }, o.layer ?? 'mid');
}

/** Folded into a standing line, and the line into nothing. `inks`: one side and the other. */
export function fold(fx: Fx, b: Body, life: number, inks: readonly [string, string], o: { delay?: number } = {}): void {
  const delay = o.delay ?? 0;
  const mx = b.x + b.w / 2;
  fx.act(delay + life, null, (ctx, cx, cy, t0) => {
    if (t0 < delay) return;
    const k = (t0 - delay) / life;
    if (k < 0.55) {
      const w = Math.max(2, Math.round(b.w * (1 - k / 0.55)));
      const h = Math.round(b.h * (1 + k * 0.25));
      const y = Math.round(b.y + b.h - h - cy);
      const off = Math.round(1 + k * 5);
      ctx.drawImage(inkedBody(b, inks[0]), Math.round(mx - w / 2 - off - cx), y, w, h);
      ctx.drawImage(inkedBody(b, inks[1]), Math.round(mx - w / 2 + off - cx), y, w, h);
      ctx.drawImage(b.img, Math.round(mx - w / 2 - cx), y, w, h);
    } else {
      const u = (k - 0.55) / 0.45;
      const h = Math.round((b.h * 1.25) * (1 - u));
      const y = Math.round(b.y + b.h / 2 - h / 2 - cy);
      ctx.fillStyle = inks[0];
      ctx.fillRect(Math.round(mx - cx) - 1, y, 1, h);
      ctx.fillStyle = inks[1];
      ctx.fillRect(Math.round(mx - cx) + 1, y, 1, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(mx - cx), y + 1, 1, Math.max(0, h - 2));
    }
  }, 'over');
}

/** The room goes dark while creatures, hero and shots stay lit. `amount` in three flat steps, in and out. */
export function dim(fx: Fx, life: number, amount: number, color = '#120c1c', tail = 18): void {
  fx.act(life, null, (ctx, _x, _y, t) => {
    const k = Math.min(1, (t + 1) / 3, Math.ceil(((life - t) / tail) * 4) / 4);
    ctx.globalAlpha = amount * Math.max(0, k);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalAlpha = 1;
  }, 'floor');
}

/** A ragged crack from (x, y): points in turn. */
export function crackLine(fx: Fx, x: number, y: number, ang: number, len: number, step = 4): number[] {
  const p = [x, y];
  let a = ang;
  for (let d = 0; d < len; d += step) {
    a = ang + fx.rr(-0.75, 0.75);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    p.push(x, y);
  }
  return p;
}
export function strokeCrack(ctx: Ctx, p: readonly number[], cx: number, cy: number, k: number, w: number): void {
  const n = Math.min(p.length / 2 - 1, Math.ceil((p.length / 2 - 1) * k));
  for (let i = 0; i < n; i++) line(ctx, p[i * 2]! - cx, p[i * 2 + 1]! - cy, p[i * 2 + 2]! - cx, p[i * 2 + 3]! - cy, i < n / 2 ? w : Math.max(1, w - 1));
}

/** Short cracks in the floor under a heavy blow, begun well outside the body: thin, and only a shade darker than the floor. */
export function floorCracks(fx: Fx, x: number, y: number, n: number, from: number, len: number, life: number): void {
  const turn = fx.rr(0, 6);
  const list: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + fx.rr(-0.3, 0.3);
    crackAt(fx, list, x + Math.cos(a) * from, y + Math.sin(a) * from * 0.7, a, len * fx.rr(0.6, 1.1));
  }
  showCracks(fx, list, life);
}
function crackAt(fx: Fx, list: number[][], x: number, y: number, a: number, len: number): void {
  if (fx.ground(x, y) !== 0) return;
  const p = crackLine(fx, x, y, a, len);
  // (Not over walls or water.)
  for (let j = 2; j < p.length; j += 2) if (fx.ground(p[j]!, p[j + 1]!) !== 0) p.length = j;
  if (p.length > 3) list.push(p);
}
function showCracks(fx: Fx, list: number[][], life: number): void {
  fx.act(life, null, (ctx, cx, cy, t) => {
    const grow = Math.min(1, (t + 2) / 14);
    // They close from the tips.
    const shut = Math.min(1, (life - t) / 30);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#1a1420';
    for (const p of list) strokeCrack(ctx, p, cx, cy, grow * shut, 1);
    ctx.globalAlpha = 1;
  }, 'floor');
}
/** The room itself cracks: from the foot of its walls inwards, never within `keep` pixels of (x, y). */
export function wallCracks(fx: Fx, x: number, y: number, keep: number, n: number, life: number): void {
  const list: number[][] = [];
  const turn = fx.rr(0, 6);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + fx.rr(-0.25, 0.25);
    const d = wallAlong(fx, x, y, a, 120);
    if (d < keep + 10) continue;
    const px = x + Math.cos(a) * (d - 2);
    const py = y + Math.sin(a) * (d - 2);
    const len = Math.min(30, d - keep);
    crackAt(fx, list, px, py, a + Math.PI + fx.rr(-0.5, 0.5), len);
    crackAt(fx, list, px, py, a + Math.PI + (i % 2 ? 0.9 : -0.9), len * 0.5);
  }
  showCracks(fx, list, life);
}
/** How far it is from (x, y) to the wall along an angle. */
export function wallAlong(fx: Fx, x: number, y: number, a: number, most: number): number {
  for (let d = 12; d < most; d += 4) if (fx.ground(x + Math.cos(a) * d, y + Math.sin(a) * d) === 1) return d;
  return most;
}

/** Light breaks out of a body: few beams, thin at the root and wide at the wall, each with its own beat. They stop short of the hero. */
export function beams(fx: Fx, x: number, y: number, from: number, life: number, inner: string, outer: string, n = 4): void {
  const turn = fx.rr(0, 6);
  const list = Array.from({ length: n }, (_, i) => {
    const a = turn + ((i + fx.rr(-0.32, 0.32)) / n) * Math.PI * 2;
    return { ux: Math.cos(a), uy: Math.sin(a), far: wallAlong(fx, x, y, a, 104), at: (i / n) * 0.6 * life, fat: fx.rr(18, 34), beat: 3 + Math.floor(fx.r() * 4) };
  });
  fx.act(from + life, null, (ctx, cx, cy, t0) => {
    const t = t0 - from;
    if (t < 0) return;
    list.forEach((q, i) => {
      const own = t - q.at;
      if (own < 0) return;
      // It stutters like a bad lamp; at the end it is cut off at the root.
      const weak = (Math.floor(own / q.beat) * 5 + i) % 4 === 0;
      let l = q.far * Math.min(1, own / 5);
      const hx = fx.heroX - x;
      const hy = fx.heroY - 6 - y;
      const along = hx * q.ux + hy * q.uy;
      if (along > 0 && Math.abs(hx * q.uy - hy * q.ux) < 13) l = Math.min(l, along - 14);
      let c = '';
      for (let d = 4 + Math.max(0, t - life + 6) * (l / 6); d < l; d += d > 40 ? 2 : 1) {
        const w = weak ? 1 : 1 + Math.floor(d / q.fat);
        const want = weak || d > l * 0.5 ? outer : inner;
        if (want !== c) ctx.fillStyle = c = want;
        ctx.fillRect(Math.round(x - cx + q.ux * d - w / 2), Math.round(y - cy + q.uy * d - w / 2), w, w);
      }
    });
  });
}

/** What was in it runs out through holes: solid streams on an arc (water, sand, oil), or straight up and out when `grav` is small (steam, wind). */
export function jets(fx: Fx, b: Body, from: number, life: number, r: Ramp, o: { n?: number; speed?: number; up?: number; grav?: number; w?: number; wet?: boolean } = {}): void {
  const { n = 4, speed = 46, up = 50, grav = 420, w = 3, wet = false } = o;
  const x0 = b.x + b.w / 2;
  const [lit, mid, deep] = [inkOf(r[0]!), inkOf(r[Math.min(2, r.length - 1)]!), inkOf(r[r.length - 1]!)];
  const list = Array.from({ length: n }, (_, i) => {
    const s = i % 2 ? 1 : -1;
    return { x: x0 + s * b.w * fx.rr(0.1, 0.3), y: b.y + b.h * (0.25 + 0.5 * ((i * 0.37) % 1)), vx: s * speed * (0.5 + ((i >> 1) % 3) * 0.55), up: up * (1.25 - ((i >> 1) % 3) * 0.35), at: (i / n) * life * 0.6 };
  });
  fx.act(from + life + 14, (t0) => {
    if (!wet || t0 % 5 !== 0) return;
    for (const q of list) {
      const t = t0 - from - q.at;
      const fall = (q.up + Math.sqrt(q.up * q.up + 2 * grav * (b.foot - q.y))) / grav;
      if (t > fall * 60 && t0 < from + life) fx.ring(q.x + q.vx * fall, b.foot, 1, 6, 10, r, { flat: 0.5, layer: 'floor' });
    }
  }, (ctx, cx, cy, t0) => {
    const t = t0 - from;
    for (const [i, q] of list.entries()) {
      // Head and tail of the stream, in frames since its water left the hole.
      const head = Math.min(70, t - q.at);
      const tail = Math.max(0, t - life);
      if (head <= 0) continue;
      for (const [c, o2] of [[deep, 1], [mid, 0], [lit, -1]] as const) {
        ctx.fillStyle = c;
        for (let f = tail; f < head; f += 1) {
          const k = f / 60;
          const y = q.y - q.up * k + (grav * k * k) / 2;
          if (y > b.foot + 2) break;
          if (grav < 60 && f > 44) break;
          // Thick where it leaves the hole; farther out it comes apart into drops.
          const far = f / (grav < 60 ? 44 : 34);
          if (far > 0.22 && (f - t + i * 3 + 400) % 8 > 1 + (1 - far) * 4) continue;
          const u = Math.round(w * (1.15 - far * 0.5)) + o2 * (o2 < 0 ? 2 : 1);
          if (u < 1) continue;
          // (The light in it runs along with it.)
          if (o2 < 0 && (f - t + 400) % 9 > 4) continue;
          ctx.fillRect(Math.round(q.x + q.vx * k - cx - u / 2), Math.round(y - cy - u / 2), u, u);
        }
      }
    }
  });
}

/** Seven strokes that run to one point from all sides, thicker and faster towards the end; k = 0 to 1. Outlined, so that they show on any floor. */
export function drawInward(ctx: Ctx, x: number, y: number, near: number, far: number, k: number, r: Ramp, n = 7, hero?: { x: number; y: number }): void {
  const dark = inkOf(r[r.length - 1]!);
  const run = k * 1.6 + k * k * 2.4;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const all = run + ((i * 3) % n) / n;
      const u = all % 1;
      const a = (i / n) * Math.PI * 2 + Math.floor(all) * 0.8 + (i % 2) * 0.25;
      const d = near + far * (1 - u * u);
      const len = Math.min(3 + u * 8 + k * 5, 2 + k * 60);
      const ux = Math.cos(a);
      const uy = Math.sin(a) * 0.8;
      // (None across the hero.)
      if (hero && Math.hypot(x + ux * (d + len / 2) - hero.x, y + uy * (d + len / 2) - hero.y) < 16) continue;
      const w = k > 0.55 && u > 0.35 ? 2 : 1;
      ctx.fillStyle = pass ? inkOf(r[u > 0.5 ? 0 : 1]!) : dark;
      line(ctx, x + ux * d, y + uy * d, x + ux * (d + len), y + uy * (d + len), pass ? w : w + 2);
    }
  }
}
/** The same as an effect of its own. */
export function inward(fx: Fx, x: number, y: number, from: number, life: number, r: Ramp, near = 10, far = 52, n = 9): void {
  fx.act(from + life, null, (ctx, cx, cy, t) => {
    if (t >= from) drawInward(ctx, x - cx, y - cy, near, far, 0.35 + (0.65 * (t - from)) / life, r, n, { x: fx.heroX - cx, y: fx.heroY - 6 - cy });
  });
}

const pools = new Map<string, Pic>();
/** Light that lies on the floor, under everybody: bodies and pieces stand dark and clear before it. */
export function floorLight(fx: Fx, x: number, y: number, r0: number, r1: number, color: string, life: number, delay = 0): void {
  fx.act(delay + life, null, (ctx, cx, cy, t0) => {
    if (t0 < delay) return;
    const k = (t0 - delay) / life;
    const r = Math.max(8, Math.round((r0 + (r1 - r0) * k) / 8) * 8);
    const key = `${r}|${color}`;
    let img = pools.get(key);
    if (!img) {
      if (pools.size > 40) pools.clear();
      img = document.createElement('canvas');
      img.width = r * 2;
      img.height = Math.round(r * 1.5);
      const c = img.getContext('2d')!;
      c.fillStyle = color;
      for (const [q, a] of [[1, 0.2], [0.72, 0.25], [0.44, 0.3]] as const) {
        c.globalAlpha = a;
        const h = Math.round(r * 0.75 * q);
        for (let j = -h; j < h; j++) {
          const w = Math.round(r * q * Math.sqrt(Math.max(0, 1 - ((j + 0.5) / h) ** 2)));
          // (Its rim is broken up.)
          c.fillRect(r - w + (j & 1), Math.round(r * 0.75) + j, w * 2 - (j & 1) * 2, 1);
        }
      }
      pools.set(key, img);
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.ceil((1 - k) * 3) / 3;
    ctx.drawImage(img, Math.round(x - cx) - r, Math.round(y - cy) - Math.round(r * 0.75));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }, 'floor');
}

/** A ring in `n` separate bows, opening. */
export function bows(fx: Fx, x: number, y: number, r0: number, r1: number, life: number, r: Ramp, n = 6, layer: Layer = 'mid'): void {
  fx.act(life, null, (ctx, cx, cy, t, k) => {
    const d = r0 + (r1 - r0) * (1 - (1 - k) ** 2);
    ctx.fillStyle = inkOf(r[Math.min(r.length - 1, Math.floor(k * r.length))]!);
    const w = k < 0.5 ? 2 : 1;
    const span = 0.62 * (1 - k * 0.6);
    for (let i = 0; i < n; i++) for (let u = -span / 2; u <= span / 2; u += 0.8 / d) {
      const a = (i / n) * Math.PI * 2 + 0.3 + u;
      ctx.fillRect(Math.round(x + Math.cos(a) * d - cx), Math.round(y + Math.sin(a) * d - cy), w, w);
    }
    void t;
  }, layer);
}

/** Bright cracks over a body that is about to burst, spreading in jerks. */
export function splitting(fx: Fx, b: Body, life: number, color: string, glow: string, o: { delay?: number; n?: number } = {}): void {
  const delay = o.delay ?? 0;
  const n = o.n ?? 5;
  // One seam runs jagged from top to bottom; the others branch off it to the sides.
  const list: number[][] = [];
  const main: number[] = [b.w * 0.56, 0];
  for (let y = 0, i = 0; y < b.h; i++) main.push(b.w * (0.5 - (y / b.h) * 0.1) + (i % 2 ? 1 : -1) * fx.rr(1.5, 3.5), (y += fx.rr(3, 5)));
  list.push(main);
  for (let i = 1; i < n; i++) {
    const at = Math.floor(((i - 0.4) / n) * (main.length / 2)) * 2;
    list.push(crackLine(fx, main[at]!, main[at + 1]!, (i % 2 ? 0 : Math.PI) + (i % 2 ? 0.5 : -0.5) * (i % 3 ? 1 : -1), b.w * 0.5, 4));
  }
  let sheet: Pic | null = null;
  let drawn = -1;
  fx.act(delay + life, null, (ctx, cx, cy, t0) => {
    const t = t0 - delay;
    if (t < 0) return;
    const step = Math.min(4, 1 + Math.floor((t / life) * 4));
    if (step !== drawn) {
      // The cracks, kept inside the outline of the body.
      drawn = step;
      sheet ??= document.createElement('canvas');
      sheet.width = b.w;
      sheet.height = b.h;
      const c = sheet.getContext('2d')!;
      c.fillStyle = glow;
      for (const p of list.slice(0, 1 + step)) strokeCrack(c, p, 0, 0, step / 4, 2);
      c.fillStyle = color;
      for (const p of list.slice(0, 1 + step)) strokeCrack(c, p, 0, 0, step / 4, 1);
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(b.img, 0, 0);
    }
    const jolt = t % Math.ceil(life / 4) < 3 ? (t % 2 ? 1 : -1) : 0;
    ctx.drawImage(b.img, b.x - Math.round(cx) + jolt, b.y - Math.round(cy));
    if (sheet) ctx.drawImage(sheet, b.x - Math.round(cx) + jolt, b.y - Math.round(cy));
  });
}
