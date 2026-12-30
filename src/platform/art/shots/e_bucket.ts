// The rest of the bucket's way, and the eight stones: `e2_taken`, two hands lift the stones out of the light, long ago;
// `e3_night`, Finn's own spot by night, and somebody at the water there; `e4_let_go`, the lake half over and half under
// the water (the picture of the first morning, a8_hand), a small hand in it now, and a fish that has room again.

import { BUCKET as B } from '../carried';
import { pailBody } from './e_things';
import { deep, GOLD } from './a8_hand';
import { cut, isle, type Land } from './c_props';
import { lord, type Lord } from './c_people';
import { HEART, veilSky } from './c_veil';
import { pen, piece } from './d_tools';
import { along, hash, INK, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { between, box, stage, type Env, type Layer, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;

// ---------------------------------------------------------------- taken
const SUN = { x: 80, y: 54 };
/** The eight places round the light, and when each is emptied: left hand, right hand, left hand. */
const SPOTS = Array.from({ length: 8 }, (_, i): [number, number] => { const a = (i / 8) * Math.PI * 2 - Math.PI / 2 + 0.2; return [Math.round(SUN.x + Math.cos(a) * 31), Math.round(SUN.y + Math.sin(a) * 27)]; });
const ORDER = [4, 3, 5, 2, 6, 1, 7, 0] as const;
const FIRST = 0.9, EACH = 0.5;
const grabbed = (n: number): number => FIRST + n * EACH;
const LAND: Land = { ground: ['#4a3458', '#6a4e7c', '#a07aa0', '#e4bca4'], rock: ['#150f22', '#241a36', '#34264a', '#4c3a66'], under: '#4f8f9a', rim: '#ffe9c0' };

function gem(p: Sheet, x: number, y: number, k = 1): void {
  p.poly([x - 4.4 * k, y, x, y - 6 * k, x + 4.4 * k, y, x, y + 6 * k], '#1d5a4c'); p.poly([x - 3.2 * k, y, x, y - 4.8 * k, x + 3.2 * k, y, x, y + 4.8 * k], '#4fd8b0'); p.poly([x - 3.2 * k, y, x, y - 4.8 * k, x + 0.4, y], '#e8fff6'); p.poly([x, y + 4.8 * k, x + 3.2 * k, y, x + 0.6, y], '#2a8a70');
}
/** A builder's arm from below: a pale cuff with a copper hem, a broad hand. f 0 reaching, 1 shut round a stone. */
function arm(p: Sheet, f: number, flip: boolean): void {
  const c: Ramp = ['#9a7f64', '#d3c0a0', '#f0e6cc'], sk = RAMPS.skin, t = new Sheet(p.w, p.h);
  piece(t, (s) => { s.poly([16, 52, 38, 50, 50, 170, 8, 170], c[1]!); s.inside((q) => { q.poly([30, 50, 42, 50, 54, 170, 32, 170], c[0]!); q.stroke([20, 54, 19, 84, 18, 170], [3, 4, 5], c[2]!); }); s.poly([13, 48, 40, 46, 41, 54, 14, 56], '#c08a5a'); s.poly([13, 48, 28, 47, 28, 50, 13, 51], '#e8b880'); }, INK);
  piece(t, (s) => {
    s.poly([20, 50, 34, 49, 36, 34, 32, 27, 20, 28, 17, 36], sk[2]!); s.inside((q) => q.poly([29, 49, 36, 49, 38, 30, 31, 27], sk[1]!));
    if (f === 0) for (const [a, b, u, v] of [[20, 29, 17, 15], [24, 28, 23, 11], [28, 28, 29, 12], [32, 30, 34, 16]] as const) piece(s, (q) => { q.stroke([a, b, u, v], [4.6, 3.6], sk[2]!); q.px(u, v, sk[3]!); }, sk[0]!);
    if (f === 0) piece(s, (q) => q.stroke([19, 40, 11, 33, 11, 25], [5, 4.4, 3.4], sk[2]!), sk[0]!);
  }, INK);
  if (f === 1) {
    gem(t, 25, 21, 1.1);
    piece(t, (s) => { for (const [a, b, u, v] of [[20, 32, 19, 23], [25, 32, 25, 24], [30, 33, 31, 24]] as const) piece(s, (q) => { q.stroke([a, b, u, v], [4.8, 4], sk[2]!); q.px(u, v, sk[3]!); }, sk[0]!); s.stroke([18, 38, 14, 30, 18, 25], [4.6, 4.2, 3.4], sk[2]!); }, INK);
  }
  // The light is before them: warm on every edge that looks up.
  t.rim('#ffe2a8', 0, -1, 1, (_x, _y, k) => k === INK);
  p.lay(t, 0, 0, flip);
}
/** Where the hand of stone `n` is: up to it, then down with it out of the picture. */
const armAt = (left: boolean) => (e: Env): readonly [number, number] => {
  let n = -1;
  for (let i = 0; i < 8; i++) if ((SPOTS[ORDER[i]!]![0] < SUN.x) === left && e.t > grabbed(i) - 0.45) n = i;
  if (n < 0) return [0, 200];
  const [x, y] = SPOTS[ORDER[n]!]!, t = e.t - grabbed(n), up = between(t, -0.45, -0.05), down = between(t, 0.1, 0.5);
  return [x - 25 + (left ? -6 : 6) * down, y - 20 + Math.round((1 - up) * 90 + down * 130)];
};
const shut = (left: boolean) => (e: Env): number => { for (let i = 0; i < 8; i++) { const t = e.t - grabbed(i); if ((SPOTS[ORDER[i]!]![0] < SUN.x) === left && t >= 0 && t < 0.52) return 1; } return 0; };

const TAKEN: Shot = {
  id: 'e2_taken', size: [W, H], ground: '#171029', layers: [
    { name: 'sky', by: [], paint: (p) => { veilSky(p, X + SUN.x - HEART.x, Y + SUN.y - HEART.y); const r: Ramp = ['#5a4070', '#8a5f86', '#c08a86', '#ecc08c']; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - X - SUN.x) / 128, (y - Y - SUN.y) / 104); if (d < 1) p.px(x, y, along(r, (1 - d) * 1.15 - 0.1 + (noise(x, y * 2.6, 26, 9) - 0.5) * 0.3, x, y, 0.14)); } } },
    // The land hangs level and stays where it is, from the first stone to the last.
    { name: 'land', by: [], paint: (p) => {
      for (const [x, y, w, d, s] of [[22, 30, 40, 18, 3], [154, 26, 38, 16, 12], [10, 76, 30, 15, 6], [166, 74, 32, 17, 9]] as const) { isle(p, x, y, w, d, LAND, s, 0); for (const [a, h] of [[-6, 5], [5, 4]] as const) { p.rect(x + a - 2, y - h - 1, 5, h + 1, '#2c2140'); p.poly([x + a - 3, y - h, x + a + 0.5, y - h - 4, x + a + 4, y - h], '#5c4470'); p.px(x + a, y - h + 1, '#ffd68a'); } }
    } },
    { name: 'light', by: [], paint: (p) => { const x = SUN.x + X, y = SUN.y + Y; p.glow(x, y, 56, 50, '#ffd68a', 0.7); p.ell(x, y, 43, 38, '#ffd68a'); p.ell(x, y, 40, 35, '#ffe6ac'); p.ell(x, y, 22, 19, '#fff6da'); for (const [a, b] of SPOTS) { p.ell(a + X, b + Y, 7, 8, '#c08a5a'); p.ell(a + X, b + Y, 5.6, 6.6, '#3b2436'); } } },
    { name: 'gems', live: (b, e) => { for (let i = 0; i < 8; i++) { if (e.t >= grabbed(i)) continue; const [x, y] = SPOTS[ORDER[i]!]!; for (let v = -5; v <= 5; v++) { const h = Math.round((5 - Math.abs(v)) * 0.75); b.rect(x - h, y + v, h * 2 + 1, 1, v < 0 ? '#a8f4dc' : '#4fd8b0'); } b.rect(x - 1, y - 3, 2, 3, '#ffffff'); if (Math.floor(e.loop * 3) % 8 === i) { b.rect(x - 7, y, 15, 1, '#e8fff6'); b.rect(x, y - 8, 1, 17, '#e8fff6'); } } } },
    ...[true, false].map((left): Layer => ({ name: left ? 'left' : 'right', size: [50, 164], at: [0, 0], by: [], frames: 2, frame: shut(left), paint: (p, f) => arm(p, f, !left), move: armAt(left) })),
  ], states: { taken: { state: 'taken' } },
};

// ---------------------------------------------------------------- the night
const SHORE = 98;
/** Black water, black hills, a strip of grass; what light there is comes out of the tear in the air. */
function night(p: Sheet): void {
  const sky: Ramp = ['#0a0f22', '#101a34', '#182544', '#22345a'];
  for (let y = 0; y < 64; y++) for (let x = 0; x < W; x++) p.px(x, y, along(sky, y / 74 + Math.max(0, 0.5 - Math.hypot((x - 136) / 60, (y - 50) / 50)) * 0.7, x, y, 0.2));
  for (let i = 0; i < 46; i++) p.px(hash(i, 1, 3) * W, hash(i, 2, 3) * 48, i % 5 ? '#4f6488' : '#dfe8f4');
  for (let x = 0; x < W; x++) { const h = 10 + Math.sin(x * 0.035 + 2) * 7 + noise(x, 1, 13, 4) * 5; p.rect(x, 64 - h, 1, h, '#0c1428'); }
  for (let y = 64; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#0a1020', '#101a32', '#1a2a4a', '#28406a'], 0.7 - (y - 64) / 60, x, y, 0.3));
  for (let i = 0; i < 44; i++) { const y = 66 + hash(i, 1, 6) ** 1.4 * 38; p.rect(hash(i, 2, 6) * W, y, 3 + hash(i, 3, 6) * 11, 1, '#28406a'); }
}
function bank(p: Sheet): void {
  // It comes in from the right and ends in shingle under his knees.
  for (let x = 0; x < W; x++) { const t = Math.round(SHORE + Y + (x < 62 ? (62 - x) * 0.4 + (62 - x) ** 2 * 0.06 : 0) + noise(x, 1, 7, 8) * 3 - (x > 90 ? (x - 90) * 0.05 : 0)); if (t < H) { p.rect(x, t, 1, H, '#122420'); p.rect(x, t, 1, 2, x < 74 ? '#3f4c5c' : '#2c5044'); p.rect(x, t + 2, 1, 5, x < 74 ? '#26313f' : '#1b3a32'); } }
  for (let i = 0; i < 60; i++) { const x = 70 + hash(i, 1, 9) * 110, y = SHORE + Y + 4 + hash(i, 2, 9) * 40, h = 3 + (y - SHORE) * 0.14; p.stroke([x, y, x - 1, y - h, x - 2.4, y - h * 1.5], [1.6, 1.2, 0.4], i % 3 ? '#1b3a32' : '#2c5044'); }
  // Finn's: a stump to sit on, a forked stick for the rod.
  piece(p, (s) => { s.poly([92, 104, 106, 104, 108, 118, 90, 118], '#33261f'); s.ell(99, 104, 7, 2.6, '#6d5a48'); s.ell(99, 104, 4, 1.4, '#4a3a30'); }, '#0a0f14');
  p.stroke([82, 122, 80, 104, 76, 98], [2, 1.8, 1.2], '#5b4a3a'); p.stroke([80, 105, 84, 98], [1.6, 1.2], '#5b4a3a');
}
/** The tear: tall, thin at both ends, violet round a white middle. */
const TEAR = (y: number): number => { const v = (y - 60) / 40; return Math.abs(v) >= 1 ? 0 : 11 * (1 - v * v) * (0.86 + 0.14 * Math.sin(y * 0.9)); };
const N = { up: 1.3, stand: 1.7, go: 2, in: 3.05 };
const HE: readonly Lord[] = [
  { kneel: true, lean: 14, arm: [15, -24, 20, -12], nod: 5, eye: 'down', back: true }, { kneel: true, lean: 6, arm: [12, -30, 17, -22], nod: 3, eye: 'down', back: true },
  { arm: [4, -34, 7, -24], nod: 1 }, { step: 0, arm: [4, -34, 7, -24] }, { step: 1, arm: [4, -34, 7, -24] }, { step: 2, arm: [4, -34, 7, -24] }, { step: 3, arm: [4, -34, 7, -24] },
];
const heX = (e: Env): number => 70 + Math.round(56 * Math.max(0, Math.min(1, (e.t - N.go) / (N.in - N.go))));
const NIGHT: Shot = {
  id: 'e3_night', size: [W, H], ground: '#0a1020', layers: [
    { name: 'night', by: [], paint: night },
    { name: 'path', live: (b, e) => { for (let i = 0; i < 16; i++) { const y = 66 + i * 2.2, w = 3 + ((i * 7 + Math.floor(e.loop * 2.4)) % 5) * 1.8; b.rect(132 - w + Math.sin(i * 2 + e.loop) * 2, y, w * 2, 1, i % 3 ? '#6a4096' : '#c77dff'); } } },
    { name: 'bank', by: [], paint: bank },
    { name: 'tear', live: (b, e) => { const f = e.calm ? 0 : Math.sin(e.loop * 6) * 0.6; b.pool(132, 62, 32, '#6a4096', 0.5); for (let y = 21; y < 100; y++) { const w = TEAR(y) + (TEAR(y) > 2 ? f : 0), c = 132 + Math.sin(y * 0.3) * 1.2; if (w <= 0) continue; b.rect(c - w - 2, y, w * 2 + 4, 1, '#6a4096'); b.rect(c - w, y, w * 2, 1, '#c77dff'); if (w > 3) b.rect(c - w + 2, y, w * 2 - 4, 1, '#f0dcff'); } b.motes(9, 5, 2.4, (k, d) => ({ x: 132 + (d(1) - 0.5) * (14 + k * 34), y: 90 - k * 60 * d(2), color: d(3) < 0.5 ? '#c77dff' : '#8b4fc9' })); } },
    {
      name: 'he', size: [96, 96], at: [-48, 12], by: [], frames: HE.length, frame: (e) => (e.t < N.up ? 0 : e.t < N.stand ? 1 : e.t < N.go ? 2 : 3 + (Math.floor((e.t - N.go) * 7) % 4)), show: (e) => (e.t < N.in ? true : Math.max(0, 1 - (e.t - N.in) * 4)),
      paint: (p, f) => cut(p, (s) => lord(s, 48, 92, 1, HE[f]!), INK, f < 2, 48), move: (e) => [heX(e), 0],
    },
    {
      // In the water, up with drops running off it, then in his hand on the way back.
      name: 'pail', size: [30, 34], at: [-15, 0], by: [], show: (e) => e.t < N.in + 0.1, paint: (p) => pailBody(p, (s) => pen(s, 15, 14, 0.46), B.water),
      move: (e) => (e.t < N.up ? [49, 88 + Math.round(Math.sin(e.t * 5))] : e.t < N.stand ? [52, 80 - Math.round(10 * between(e.t, N.up, N.stand))] : [heX(e) + 9, 75]), mask: (e) => (e.t < N.up ? box(0, 0, 160, 107) : null) ,
    },
    { name: 'drops', live: (b, e) => { if (e.t < N.up) for (const r of [5 + (e.loop * 9) % 14, 5 + (e.loop * 9 + 7) % 14]) { b.rect(49 - r - 4, 106, r * 0.7, 1, '#6a8ab0'); b.rect(49 + r * 0.6, 106, r * 0.5, 1, '#6a8ab0'); } else if (e.t < N.go + 0.4) b.motes(6, 7, 0.6, (k, d) => ({ x: 45 + d(1) * 14, y: 94 + k * k * 14, color: '#9fc8e8' })); } },
  ], states: { night: {} },
};
/** (A mask of null hides a layer, so the pail that has left the water needs all of the screen.) */
for (const l of NIGHT.layers) if (l.name === 'pail') { const m = l.mask!; l.mask = (e) => m(e) ?? box(0, 0, 160, 144); }

// ---------------------------------------------------------------- let go
const CUT = 60;
/** The lake on a clear morning, as low as the eyes of a child who stands in it. */
function over(p: Sheet, f: number): void {
  const r: Ramp = ['#8dbfd0', '#a4ccd4', '#bedbd6', '#e6eed8'];
  p.blend(0, 0, W, 40, r, 0.4); p.cloud(38, 16, 40, 9, ['#cfe3dc', '#f4f3e2', '#fff8e0'], 5); p.cloud(150, 22, 46, 10, ['#cfe3dc', '#f4f3e2', '#fff8e0'], 8);
  for (let x = 0; x < W; x++) { const h = Math.round(7 + Math.sin(x * 0.05) * 3 + noise(x, 2, 6, 3) * 4); p.rect(x, 38 - h, 1, h, '#5f8c7a'); p.px(x, 38 - h, '#86a3a0'); }
  for (let y = 38; y < CUT + Y; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#4a82ad', '#5d9fc0', '#75b8cd', '#9fd0d4'], 0.95 - (y - 38) / 36, x, y, 0.3));
  for (let y = 39; y < CUT + Y; y += 2) for (let i = 0; i < 6; i++) { const cx = hash(i, y, 41) * W, len = 3 + ((y - 38) / 26) * 16 * hash(i, y, 42) * (0.7 + 0.4 * Math.sin((f / 3 + hash(i, y, 43)) * Math.PI * 2)); p.rect(cx - len / 2, y, len, 1, i % 2 ? '#c4e2da' : '#4a82ad'); }
}
const L = { tip: 1.1, out: 1.9, far: 3 };
/** A child's hand: short fingers, a round palm, a rolled-up sleeve. It holds itself quite still under him. */
function small(p: Sheet, f: number): void {
  const sk = RAMPS.violetSkin, c: Ramp = ['#7a5a3a', '#c08a4a', '#ecc47c'], a = f ? 1.4 : 0;
  piece(p, (s) => {
    for (const [q, w] of [[[23, 50, 15 - a, 56, 11 - a, 61], [6, 5, 4]], [[27, 54, 23 - a, 62, 21 - a, 69], [6, 5.2, 4.2]], [[31, 55, 31, 64, 30, 71], [6, 5.2, 4.2]], [[35, 53, 38 + a, 61, 38 + a, 66], [5.4, 4.6, 3.8]]] as const) piece(s, (t) => { t.stroke(q, w, sk[2]!); t.px(q[4], q[5] - 1, sk[3]!); }, sk[0]!);
    s.blob([26, 26, 35, 26, 37, 40, 40, 48, 38, 55, 31, 58, 24, 55, 21, 47, 24, 38], sk[2]!); s.inside((q) => { q.blob([34, 24, 44, 24, 44, 58, 34, 58, 36, 46], sk[1]!); q.ell(28, 48, 4.4, 5, mix(sk[2]!, sk[3]!, 0.5)); }, (_x, y) => y < 56);
    piece(s, (t) => t.stroke([24, 44, 15 - a, 44, 9 - a, 48], [6.4, 5, 4], sk[2]!), sk[0]!); s.blob([25, 40, 31, 40, 31, 50, 25, 49], sk[2]!);
  }, '#33406a');
  piece(p, (s) => { s.poly([20, -20, 44, -20, 41, 22, 22, 22], c[1]!); s.inside((q) => { q.poly([34, -20, 46, -20, 44, 24, 35, 24], c[0]!); q.poly([20, -20, 25, -20, 26, 22, 22, 22], c[2]!); }); s.blob([20, 18, 42, 18, 43, 24, 40, 28, 23, 28, 19, 24], c[2]!); s.stroke([22, 26, 40, 26], [1.4, 1.4], c[0]!); }, INK);
}
function goldfish(p: Sheet, f: number): void {
  const b = [0, 1.8, 0, -1.8][f]!, s = new Sheet(p.w, p.h);
  s.poly([10, 9, 1, 3 + b, 3, 9 + b, 1, 15 + b], B.fishLo); s.stroke([17, 5, 14, 1.6, 10, 2.6], [3, 2, 0.6], B.fishLo);
  s.blob([8, 8.4, 13, 5, 20, 3.6, 27, 6, 31, 9.6, 27, 13, 19, 14.6, 12, 12], B.fish); s.inside((q) => { q.stroke([13, 7, 19, 5.2, 26, 7], [1.4, 2.4, 1], B.fishHi); q.stroke([12, 12.4, 20, 13.8, 28, 11.6], [1.6, 2.6, 1.2], '#fff2c8'); });
  s.stroke([19, 12, 16, 15 + (f % 2)], [2.4, 0.8], B.fishLo); s.rect(26, 8, 2, 2, INK); s.px(26, 8, '#fff8e0'); s.outline('#6a2a18'); p.lay(s);
}
function green(p: Sheet, f: number): void {
  const b = [0, 1.4, 0, -1.4][f]!, s = new Sheet(p.w, p.h);
  s.poly([7, 7, 1, 3 + b, 2, 7 + b, 1, 11 + b], '#2f5a58'); s.blob([5, 7, 10, 4, 17, 3, 23, 6, 25, 7.6, 22, 10, 15, 11, 9, 9.6], '#5d9a86'); s.inside((q) => { q.stroke([10, 9.4, 16, 10, 23, 8], [1.6, 2.4, 1], '#f2fbf6'); q.stroke([10, 5, 16, 4.4, 21, 6], [1, 1.4, 0.6], '#a9cf9a'); }); s.rect(21, 6, 1, 2, INK); s.outline('#1c3c3a'); p.lay(s);
}
const fishAt = (e: Env): readonly [number, number] => {
  // Out with the water, down, a turn as if there were still a wall; then there is none, and he is gone.
  const a = between(e.t, L.tip + 0.35, L.out), b = between(e.t, L.out + 0.15, L.far), c = between(e.t, L.far, L.far + 1.9);
  return [70 - 14 * a - 30 * b + 140 * c, CUT - 6 + 26 * a + 18 * b - 14 * c + Math.sin(e.loop * 2) * 1.2];
};
const LET_GO: Shot = {
  id: 'e4_let_go', size: [W, H], ground: GOLD[0]!, layers: [
    { name: 'over', by: [], paint: over, frames: 3, fps: 2.4 },
    { name: 'water', by: [], paint: (p, f) => deep(p, GOLD, f, true), frames: 3, fps: 2, order: [0, 1, 2, 1], mask: () => box(0, CUT, 160, 90) },
    ...([[-34, 30, 104, 3.5], [186, 104, 118, 3.9]] as const).map(([from, to, y, when], i): Layer => ({ name: `green${i}`, size: [28, 14], at: [0, 0], by: [], frames: 4, fps: 5, paint: (p, f) => { const s = new Sheet(p.w, p.h); green(s, f); p.lay(s, 0, 0, i === 1); }, move: (e) => [from + (to - from) * between(e.t, when, when + 1.5) + (i ? -7 : 7) * Math.max(0, e.t - when - 1.1), y + Math.sin(e.loop * 1.7 + i * 2) * 1.4], show: (e) => e.t > when })),
    { name: 'hand', size: [60, 112], at: [70, -20], by: [], frames: 2, frame: (e) => (e.t > L.out && e.t < L.out + 0.6 ? 1 : 0), paint: (p, f) => { const s = new Sheet(60, 82); small(s, f); p.lay(s, 0, 30); for (let y = 0; y < 31; y++) for (let x = 0; x < 60; x++) p.px(x, y, s.get(x, 2) ?? null); }, move: (e) => [Math.round(10 * between(e.t, L.out, L.far)), Math.round(-22 + 22 * between(e.t, 0.1, 0.9))] },
    { name: 'pour', live: (b, e) => { const t = e.t - L.tip - 0.2; if (t < 0 || t > 1.5) return; const w = 9 * Math.min(1, t * 4) * Math.min(1, (1.5 - t) * 3); for (let y = 45; y < CUT + 10; y++) b.rect(66 - (y - 45) * 0.24 - w / 2, y, w, 1, (y + Math.floor(e.loop * 14)) % 5 < 2 ? B.waterHi : B.water); b.motes(12, 3, 0.8, (k, d) => ({ x: 58 + d(1) * 14, y: CUT + 4 + d(2) * 14 + k * 8 - k * k * 14, color: '#f2fbf6', size: d(3) < 0.4 ? 2 : 1 })); } },
    {
      name: 'fish', size: [34, 18], at: [0, 0], by: [], frames: 8, frame: (e) => (Math.floor(e.loop * (e.t > L.far ? 9 : 5)) % 4) + (e.t < L.far ? 4 : 0),
      paint: (p, f) => { const s = new Sheet(p.w, p.h); goldfish(s, f % 4); p.lay(s, 0, 0, f > 3); }, move: fishAt, show: (e) => e.t > L.tip + 0.35, mask: () => box(0, 50, 160, 100),
    },
    { name: 'pail', size: [96, 96], at: [46, -26], by: [], frames: 4, frame: (e) => (e.t > L.out + 0.9 ? 0 : stage(e.t, L.tip - 0.2, L.tip, L.tip + 0.2)), paint: (p, f) => pailBody(p, (s) => pen(s, 48, 48, 0.94, -[0, 0.5, 1.1, 1.65][f]!, 0, 14), B.water), move: (e) => [Math.round(10 - 14 * between(e.t, 0, 0.9)), Math.round(-26 + 26 * between(e.t, 0.1, 0.9) - 50 * between(e.t, L.out + 0.6, L.out + 1.3))] },
    { name: 'surface', live: (b, e) => { const stir = e.t > L.tip && e.t < L.far + 1 ? 1 : 0; for (let x = 0; x < 160; x += 2) { const y = CUT + Math.round(Math.sin(x * 0.07 + e.loop * 1.6) * 0.8 + Math.sin(x * 0.19 - e.loop * 2.3) * 0.5 + stir * Math.sin((Math.abs(x - 62) - e.loop * 40) * 0.24) * 1.5 * Math.exp(-Math.abs(x - 62) / 40)); b.rect(x, y, 2, 1, '#fff8e0'); b.rect(x, y + 1, 2, 2, '#bccd7c'); } } },
    { name: 'motes', live: (b) => b.motes(12, 23, 7, (k, d) => ({ x: d(1) * 160 + k * 8, y: 66 + d(2) * 60 - k * 6, color: d(3) < 0.5 ? '#f0eab0' : '#bccd7c' })) },
  ], states: { go: {} },
};

export const SHOTS: readonly Shot[] = [TAKEN, NIGHT, LET_GO];
