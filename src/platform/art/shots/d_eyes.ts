// D5, a dog's two eyes, so close that little else is there: his nose, his cream muzzle, one ear that stands (on the left)
// and one that hangs. He looks at us and waits. The shapes are those of d_dog.ts at more than four times the size.
// Settings: `left`, `right` 'blue' or 'brown' (as the picture has them); `settle` true: they flicker, change places
// once, slow down and stay; `wait` false stops him from following the choice on the screen;
// `lean` 'brown' or 'both' shows one answer, whatever is highlighted (for "are you sure?").

import type { Look } from '../../../game/cinema/types';
import { DOG_PAL } from '../dog';
import { hash, mix, Sheet, type Ramp } from './kit';
import { clean, hill, pen, piece, type Pen } from './d_tools';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const K = 4.25;
const EYE = [{ x: 46, y: 60 }, { x: 114, y: 60 }] as const;
/** A pen in the box of the cast (64 x 64, his eyes at y 26.4). */
const box = (s: Sheet): Pen => pen(s, 80 + X, 60 + Y, K, 0, 32, 26.4);
const INK = '#24121c';
// His own coat (DOG_PAL) in a warm evening: four values each and one glint.
const warm = (r: readonly string[]): string[] => r.map((c) => mix(c, '#e08a3c', 0.1));
export const TAN: Ramp = warm([DOG_PAL.D, DOG_PAL.d, DOG_PAL.t, DOG_PAL.T]);
const CREAM: Ramp = ['#a5735a', '#d2a47e', '#f4d5a6', '#fff0cc'];
const EAR: Ramp = warm([mix(DOG_PAL.E, INK, 0.4), DOG_PAL.E, DOG_PAL.e, DOG_PAL.h]);

/** His left ear hangs down the right side of the picture, out of a fold high on his head. */
const ear = (x: number, y: number): boolean => { const m = x - 80, v = (y - 60) / K + 26.4; return m > (v < 23 ? 45 + (23 - v) * 0.2 + (v - 10) * 1.15 : 64.5 - Math.max(0, v - 36) * 0.9); };
/** The muzzle: it begins in a point between the eyes and opens into his whole mouth. */
const muzzle = (x: number, y: number): boolean => { const m = Math.abs(x - 80), half = y < 61 ? -1 : y < 70 ? 5 + ((y - 61) / 9) ** 0.7 * 19 : 24 + Math.sin(Math.min(1, (y - 70) / 40) * Math.PI / 2) * 35; return m < half; };
/** How light it is, 0 to 1: the sun is low on the right. `sun` lets it reach round further. */
function light(x: number, y: number, sun: number): number {
  const u = (x - 80) / 80;
  if (ear(x, y)) return 0.62 - (y - 40) * 0.003 - (x - 144) * 0.012;
  let v = 0.61 + (u < 0 ? 0.17 : 0.14) * u + 0.1 * hill(x, y, 92, 14, 46, 34); // one soft light on his forehead
  for (const e of EYE) { const s = e.x < 80 ? -1 : 1; v += -0.4 * hill(x, y, e.x - s * 7, e.y + 1, 25, 22) + 0.2 * hill(x, y, e.x + s * 14, e.y + 26, 26, 18); }
  if (muzzle(x, y)) v += 0.03 + 0.2 * hill(x, y, 104, 96, 34, 26) - (y > 104 ? (y - 104) * 0.012 : 0) - 0.2 * hill(x, y, 80, 96, 34, 26);
  // Under the ears it is dark.
  v -= 0.35 * Math.max(0, 1 - Math.abs(x - 146) / 9) * (y > 20 ? 1 : 0);
  return v + sun * 0.3 * Math.max(0, 1 - Math.hypot((x - 118) / 66, (y - 56) / 70));
}
/** Which way the hair lies: up the forehead, round the eyes, out and down over the cheeks. */
function lie(x: number, y: number): number {
  const s = x < 80 ? -1 : 1, m = Math.abs(x - 80), e = EYE[1];
  let vx = 0.2 + m / 80, vy = y < e.y ? -1 + m / 90 : 0.2 + (y - e.y) / 60;
  if (ear(x, y)) { vx = 0.25; vy = 1; }
  const dx = (80 + m - e.x) / 22, dy = (y - e.y) / 19, r2 = Math.max(0.5, dx * dx + dy * dy), near = Math.min(1, 1.2 / (r2 * r2));
  vx = vx * (1 - near) + (dx / Math.sqrt(r2)) * near; vy = vy * (1 - near) + (dy / Math.sqrt(r2)) * near;
  return Math.atan2(vy, vx * s);
}
function tone(x: number, y: number, sun: number): string {
  const r = ear(x, y) ? EAR : muzzle(x, y) ? CREAM : TAN;
  return r[Math.max(0, Math.min(3, Math.floor(light(x, y, sun) * 4)))]!;
}
function fur(p: Sheet, sun: number): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, tone(x - X, y - Y, sun));
  // Hair only where one value meets another: clumps that carry the colour of one over the edge of the next.
  const seen = new Set<number>();
  for (let i = 0; i < 5200; i++) {
    const x = -4 + hash(i, 1, 301) * 168, y = -4 + hash(i, 2, 301) * 152, c = tone(x, y, sun);
    const near = Math.min(...EYE.map((q) => Math.hypot((x - q.x) / 19, (y - q.y) / 18)));
    if (near < 1.12) continue;
    const a = lie(x, y) + (hash(i, 3, 301) - 0.5) * 0.3, l = (6 + 7 * hash(i, 4, 301)) * (near < 1.7 ? 0.6 : 1);
    if (tone(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, sun) === c) continue;
    const cell = Math.floor(x / 4.5) * 100 + Math.floor(y / 4.5);
    if (seen.has(cell)) continue;
    seen.add(cell);
    const b = (hash(i, 5, 301) - 0.5) * 0.5, mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.5;
    p.stroke([x + X - Math.cos(a) * 3, y + Y - Math.sin(a) * 3, mx + X, my + Y, mx + Math.cos(a + b) * l * 0.5 + X, my + Math.sin(a + b) * l * 0.5 + Y], [4, 3.2, 0.3], c);
  }
  clean(p, 2);
  root(p);
}
/** His right ear stands up out of the upper left corner: all there is of it is the hollow, behind the line of his skull, and the hair that grows in it. */
function root(p: Sheet): void {
  const o = (...v: number[]): number[] => v.map((q, i) => q + (i % 2 ? Y : X));
  piece(p, (s) => {
    s.blob(o(-30, -30, 44, -30, 40, -8, 33, 6, 23, 19, 12, 30, 2, 39, -12, 48, -30, 50), TAN[2]!);
    // A tan rim, and the hollow in it: shade, with pale hair growing over its edge.
    s.inside((q) => { q.blob(o(-30, -30, 32, -30, 29, -8, 22, 5, 12, 16, 2, 25, -10, 33, -30, 38), TAN[1]!); q.blob(o(-30, -30, 27, -30, 24, -9, 16, 3, 5, 14, -6, 22, -30, 30), mix(TAN[0]!, INK, 0.3)); for (const [x, y, l] of [[31, 4, 13], [22, 15, 15], [11, 26, 13]] as const) q.stroke(o(x, y, x - l * 0.45, y - l * 0.75, x - l * 0.6, y - l * 1.5), [3.4, 2.4, 0.4], TAN[2]!); });
  }, INK);
  // The crest of the skull in front of it, in the light.
  p.stroke(o(41, 4, 32, 14, 21, 26, 9, 36), [0.6, 2.6, 2.6, 0.6], TAN[3]!);
}
/** The nose, large and wet. f 1: it twitches. */
function nose(p: Sheet, f: number): void {
  const c = box(p), w = f ? 0.4 : 0;
  // What is under it: the line down to his mouth, and where the whiskers grow.
  c.stroke([32, 36, 32, 42], [0.6, 0.4], '#7a4438'); c.stroke([22, 41.4, 27, 43.6, 32, 42, 37, 43.6, 42, 41.4], [0.3, 0.7, 0.5, 0.7, 0.3], '#7a4438');
  for (const [u, v] of [[23, 36], [21.4, 38.6], [24.4, 39.4], [41, 36], [42.6, 38.6], [39.6, 39.4]] as const) c.dot(u, v, u < 32 ? CREAM[0]! : CREAM[1]!, 2, 2);
  piece(p, (s) => {
    const d = box(s);
    d.blob([26.6 - w, 33, 28, 30.8, 32, 30.2, 36, 30.8, 37.4 + w, 33, 36.4 + w, 35.6, 33.4, 37.6, 32, 38, 30.6, 37.6, 27.6 - w, 35.6], '#2c1a24');
    s.inside((q) => { const g = box(q); g.blob([26, 32.6, 28, 30, 36, 30, 38, 32.6, 35, 32.8, 32, 32.2, 29, 32.8], '#4a303a'); g.blob([33, 31, 35, 31, 36.4, 32, 35, 32.3, 33.2, 32], '#e0b8a4'); g.blob([28.4, 31.4, 30.4, 31, 30.8, 31.8, 28.8, 32.2], '#7e5a60'); g.stroke([32, 34, 32, 38], [0.4, 0.5], '#150a12'); });
    for (const m of [-1, 1]) d.blob([32 + m * 1.4, 34.4, 32 + m * 3, 33.4 - w * 0.5, 32 + m * (4.6 + w), 34.2, 32 + m * (4.2 + w), 35.4, 32 + m * 2.4, 35.4], '#120810');
  }, INK);
}
/** The fold of skin over an eye, one step lighter than what is round it. It is what he asks with. */
function brow(p: Sheet, i: 0 | 1): void {
  const q = EYE[i], s = i ? 1 : -1;
  p.stroke([q.x + s * 12 + X, q.y - 17.6 + Y, q.x + s * 4 + X, q.y - 20.6 + Y, q.x - s * 6 + X, q.y - 21 + Y], [0.6, 2.6, 0.6], TAN[3]!);
}

const BLUE: Ramp = ['#1d3470', '#3f6cc4', '#6fa0f0', '#b4d4ff'];
const BROWN: Ramp = ['#3a1c14', '#6e3c20', '#a8662e', '#e6a452'];
/** One eye on a sheet of its own (52 x 48, its middle at 26, 24), large and round. f: 0 open, 1 lower, 2 half, 3 shut; `side` -1 left. */
function eye(p: Sheet, f: number, side: number, blue: boolean): void {
  const cx = 26, cy = 24, iris = blue ? BLUE : BROWN;
  const lid = side > 0 ? [TAN[1]!, TAN[2]!, TAN[3]!] : [TAN[0]!, TAN[1]!, TAN[1]!];
  // The skin round it, thickest above, with a small corner towards the nose.
  p.blob([cx - 15, cy, cx - 12.4, cy - 9.6, cx, cy - 13.6, cx + 12.4, cy - 9.6, cx + 15, cy, cx + 12, cy + 9.4, cx, cy + 13.4, cx - 12, cy + 9.4], INK);
  p.poly([cx - side * 11, cy + 1, cx - side * 18, cy + 7.4, cx - side * 10, cy + 10], INK);
  const top = [-9.4, -6.4, 1, 6.6][f]!;
  /** The lower edge of the lid at x, bowed upward while it is open and downward when it is shut. */
  const edge = (x: number): number => { const v = (x + 0.5 - cx) / 13, u = Math.min(1, Math.abs(v)); return f === 3 ? cy + 7.4 - u * u * 7 : cy + top + u * u * (f === 2 ? 1.6 : 4) + v * side * 2.2; };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    if ((dx / 13) ** 2 + (dy / 12) ** 2 >= 1) continue;
    const l = edge(x);
    if (y < l) { p.px(x, y, y > l - 2.2 ? INK : f === 2 && dx > 2 && dy < -4 && dy > -9 ? lid[2]! : lid[1]!); continue; }
    if (f === 3) { p.px(x, y, y < l + 2.2 ? INK : lid[1]!); continue; }
    // A sliver of white towards the nose; all the rest is iris, dark under the lid and brightest below.
    const ix = dx - side * 0.4, d = Math.hypot(ix, dy) / 12;
    if (d > 1) { p.px(x, y, side > 0 ? '#ecd8c4' : '#a8988c'); continue; }
    const v = dy < -5.5 + ix * 0.1 ? 0 : (ix / 9.4) ** 2 + ((dy - 5.4) / 5.4) ** 2 < 1 && dy > 1.6 ? ((ix - 1) / 6.4) ** 2 + ((dy - 7.8) / 2.6) ** 2 < 1 ? 3 : 2 : 1;
    p.px(x, y, d > 0.9 ? iris[0]! : iris[v]!);
    if (Math.hypot(ix, dy - 0.4) < 6.1) p.px(x, y, '#10080e');
  }
  // Shut, there is no ring: a crease above, and the line of the lashes.
  if (f > 1) p.map((x, y, c) => { if (c !== INK) return undefined; const l = edge(Math.max(cx - 13, Math.min(cx + 12, x))), u = Math.abs(x + 0.5 - cx); return y < l - 2.4 ? (y < cy - 6 && u < 12 ? lid[0]! : null) : f === 3 && y > l + 2.2 && u < 14 ? lid[1]! : undefined; });
  if (f < 2) {
    // The sun, and a small answer to it below.
    const g = f ? 2 : 0;
    p.rect(cx + side * 0.4 + 3, cy - 8 + g, 4, 5, '#fffaf0'); p.rect(cx + side * 0.4 + 4, cy - 9 + g, 2, 7, '#fffaf0');
    p.rect(cx + side * 0.4 - 6, cy + 5, 2, 2, iris[3]!);
  }
}

const isBlue = (look: Look, side: -1 | 1): boolean => (side < 0 ? look.left !== 'brown' : look.right === 'blue');
/** While they settle: at which moments the two colours stand the other way round. */
const SWAPS = [0.35, 0.6, 0.8, 1.05, 1.3, 1.7, 2.1, 2.7, 3.1] as const;
const swapped = (e: Env): boolean => {
  if (e.look.settle !== true) return false;
  const t = e.since('settle') > 1e5 ? 99 : e.since('settle');
  if (e.calm) return t > 1 && t < 2.2;
  return SWAPS.filter((x) => t >= x).length % 2 === 1 && t < 3.1;
};
const lids = (e: Env): number => {
  const t = e.look.settle === true && e.since('settle') < 1e5 ? e.since('settle') - 3.6 : (e.loop % 5.7) - 4.6;
  return t < 0 || t > 0.5 ? 0 : t < 0.07 ? 1 : t < 0.14 ? 2 : t < 0.3 ? 3 : t < 0.38 ? 2 : 1;
};
const at = (i: 0 | 1): readonly [number, number] => [EYE[i].x - 26, EYE[i].y - 24];
const breath = (e: Env): readonly [number, number] => [0, (e.loop / 3.4) % 1 > 0.45 ? 1 : 0];
/** 0: let Oswin go; 1: let them stay. `lean` answers for a question whose options are others ("Yes", "Let me think"). */
const picked = (e: Env, n: number): boolean => (e.look.lean !== undefined ? e.look.lean === (n ? 'both' : 'brown') : e.look.wait !== false && e.choice === n);
/** His brows go up slowly, a little one after the other, stay, and come down. */
const asks = (e: Env, i: number): number => { const t = (e.loop + 5.1 - i * 0.14) % 5.7; return Math.round(3 * (between(t, 0.2, 1) - between(t, 3.4, 4.2))); };
const twitch = (e: Env): number => { const t = e.loop % 5.7; return stage(t, 1.7, 1.84, 1.98, 2.12) % 2; };

export const SHOTS: readonly Shot[] = [{
  id: 'd5_eyes', size: [W, H], ground: TAN[1],
  layers: [
    { name: 'fur', paint: (p) => fur(p, 0), by: [], move: breath },
    // Letting him go: the side of the dog he has always been takes the sun.
    { name: 'sun', by: [], move: breath, show: (e) => (picked(e, 0) ? 1 : 0), paint: (p) => fur(p, 1) },
    ...([0, 1] as const).map((i) => ({ name: `brow${i}`, by: [], paint: (p: Sheet) => brow(p, i), move: (e: Env): readonly [number, number] => [0, breath(e)[1] - asks(e, i)] })),
    { name: 'nose', by: [], paint: nose, frames: 2, frame: twitch, move: (e) => [0, breath(e)[1] - twitch(e)] },
    ...([0, 1] as const).flatMap((i) => [false, true].map((blue) => ({
      name: `eye${i}${blue ? 'b' : 'n'}`, size: [52, 48] as const, at: at(i), by: [], frames: 4, frame: lids, move: breath,
      paint: (p: Sheet, f: number) => eye(p, f, i ? 1 : -1, blue), show: (e: Env) => (isBlue(e.look, i ? 1 : -1) !== swapped(e)) === blue,
    }))),
    {
      name: 'glint', move: breath, live: (b, e) => {
        if (lids(e) > 1) return;
        const v = 0.5 + 0.5 * Math.sin(e.loop * 1.3);
        for (const i of [0, 1] as const) {
          const on = picked(e, 1) || (picked(e, 0) && i === 1);
          if (!on) continue;
          const x = EYE[i].x + (i ? 6 : 3), y = EYE[i].y - 6, l = 5 + Math.round(v * 2);
          b.rect(x - l, y, l * 2 + 1, 1, '#fffaf0'); b.rect(x, y - l, 1, l * 2 + 1, '#fffaf0'); b.rect(x - 2, y - 2, 5, 5, '#fffaf0');
        }
      },
    },
    { name: 'dust', live: (b) => b.motes(5, 13, 6, (k, d) => ({ x: 150 - k * 60 * d(1) - d(4) * 60, y: 14 + d(2) * 90 + Math.sin(k * 7 + d(3) * 6) * 5, color: '#ffe2a8', alpha: Math.sin(k * Math.PI) * 0.8 })) },
  ],
  states: { two: {}, brown: { left: 'brown' }, blue: { right: 'blue' } },
}];
