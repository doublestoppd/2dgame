// B1, the run: an old man's shoes, going as fast as they can. One lace is undone, and he has let go of his notes.
// Setting: `page` true drops the page.

import { area, off, piece } from './b_flesh';
import { along, hash, INK, mix, noise, RAMPS, Sheet } from './kit';
import type { Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152, STRIP = 320;
const o = (...pts: number[]): number[] => off(pts, X, Y);
const V = '#3b2160', v = (c: string, a = 0.3): string => mix(c, V, a);
const ROBE = RAMPS.robe.map((c) => v(c, 0.12)), GOLD = RAMPS.gold.map((c) => v(c, 0.12)), SKIN = RAMPS.oldSkin.map((c) => v(c, 0.12)), BEARD = RAMPS.beard.map((c) => v(c, 0.12));
const SOCK = ['#8a8580', '#b9b2a4', '#e6dcc4'] as const, SHOE = ['#2a1c1c', '#4a2f26', '#6f4a35', '#a3744f'] as const;

/** Noise that comes round again after the length of the strip. */
const round = (x: number, y: number, size: number, seed: number): number => { const k = x / STRIP; return noise(x, y, size, seed) * (1 - k) + noise(x - STRIP, y, size, seed) * k; };

function hedge(p: Sheet): void {
  // Morning on the left behind him, violet ahead: it is nearly all smear.
  for (let y = 0; y < H; y++) for (let x = 0; x < STRIP; x++) {
    const n = round(x, y * 7, 34, 3) * 0.7 + round(x, y * 3, 80, 4) * 0.3, top = 30 + round(x, 1, 26, 5) * 14;
    if (y < top) p.px(x, y, along(['#7a5aa0', '#a78cc0', '#e0c4c8'], y / 46 + (n - 0.5) * 0.4, x, y, 0.4));
    else p.px(x, y, along(['#2c4a4c', '#24403f', '#2f5548', '#1f3438'], (y - top) / 90 * 0.8 + (n - 0.5) * 0.6 + 0.2, x, y, 0.02));
  }
}
function lawn(p: Sheet): void {
  for (let y = 80; y < H; y++) for (let x = 0; x < STRIP; x++) {
    const n = round(x, y * 5, 40, 7);
    p.px(x, y, along(['#5b8a58', '#477a52', '#37694a', '#2c5545', '#22423d'], (y - 80) / 60 + (n - 0.5) * 0.4, x, y, 0.02));
  }
  for (let i = 0; i < 130; i++) { const x = hash(i, 1, 9) * STRIP, y = 84 + hash(i, 2, 9) * 26, l = 10 + hash(i, 3, 9) * 22, c = ['#8db45c', '#5f9a4a', '#2c5545'][i % 3]!; p.rect(x, y, l, 1, c); if (x + l > STRIP) p.rect(0, y, x + l - STRIP, 1, c); }
}

/** One leg at a moment of its stride, u 0..1: on the ground for the first half, in the air for the second. */
function leg(p: Sheet, u: number, far: boolean): void {
  const air = u >= 0.46, k = air ? (u - 0.46) / 0.54 : u / 0.46;
  const e = k * k * (3 - 2 * k);
  const ax = air ? 40 + e * 66 : 106 - k * 66, ay = 97 - (air ? Math.sin(k * Math.PI * 0.94) * 33 + 2 : Math.max(0, k - 0.72) * 18);
  const a = air ? 1.15 - e * 1.55 : k < 0.18 ? -0.4 + k * 2.2 : Math.max(0, k - 0.62) * 2.6;
  const ca = Math.cos(a), sa = Math.sin(a);
  // From the ankle: u forward along the sole, down across it.
  const T = (...q: number[]): number[] => { const r: number[] = []; for (let i = 0; i < q.length; i += 2) r.push(ax + q[i]! * ca - q[i + 1]! * sa + X, ay + q[i]! * sa + q[i + 1]! * ca + Y); return r; };
  const kx = 78 + (ax - 74) * 0.42 + (air ? 14 * Math.sin(k * Math.PI) : 0), ky = 48;
  const dim = (c: string): string => (far ? mix(c, '#1a1230', 0.32) : c);
  piece(p, (q) => {
    // Shin, and a stocking that has come down.
    q.stroke([kx + X, ky + Y, (kx + ax) / 2 + X - 2, (ky + ay) / 2 + Y, ax + X, ay + Y], [12, 9.4, 7], dim(SKIN[2]!));
    q.stroke([kx + X - 4, ky + Y, (kx + ax) / 2 + X - 5, (ky + ay) / 2 + Y, ax + X - 2, ay + Y], [4.6, 3, 2], dim(SKIN[1]!));
    q.curve([kx + X + 3, ky + Y + 4, (kx + ax) / 2 + X + 1.6, (ky + ay) / 2 + Y - 2, ax + X + 1, ay + Y - 12], dim(SKIN[3]!));
  });
  piece(p, (q) => {
    const mx = ax + (kx - ax) * 0.36, my = ay + (ky - ay) * 0.36;
    q.stroke([mx + X, my + Y, ax + X, ay + Y + 2], [11, 9], dim(SOCK[2])); q.stroke([mx + X - 4, my + Y, ax + X - 3, ay + Y + 2], [3.6, 3], dim(SOCK[1]));
    for (const t of [0.12, 0.34, 0.58]) { const x = mx + (ax - mx) * t, y = my + (ay - my) * t; q.curve([x + X - 6, y + Y - 1, x + X, y + Y + 1.6, x + X + 6, y + Y], dim(SOCK[t < 0.2 ? 0 : 1])); }
  });
  piece(p, (q) => {
    q.blob(T(-8, -2, -2, -3, 6, -1, 13, 4, 22, 6, 26, 11, 24, 14, -8, 14, -10, 8), dim(SHOE[2]));
    area(q, T(-12, 6, 4, 8, 28, 10, 28, 18, -12, 18), () => dim(SHOE[1])); area(q, T(0, -2, 8, 0, 16, 5, 10, 6, 2, 3), () => dim(SHOE[3]));
    // Toe cap, sole, heel.
    q.curve(T(14, 4, 13, 9, 14, 13), dim(SHOE[0])); q.ell(...(T(20, 8) as [number, number]), 2, 1.2, dim(SHOE[3]));
    q.stroke(T(-9, 14.4, 8, 14.8, 25, 14.4), [3, 2.6, 3], dim('#c9a06a')); q.stroke(T(-9, 15.8, 8, 16, 25, 15.6), [1.4, 1.2, 1.4], dim('#7a5638')); q.blob(T(-10, 14, -2, 14, -2, 18.6, -10, 18.6), dim('#5a3c28'));
    for (const t of [2, 5.5, 9]) q.curve(T(t, 0.5 + t * 0.35, t + 3.5, 4 + t * 0.4), dim('#e6dcc4'));
  });
  // The lace that has come undone.
  if (!far) { const w = Math.sin(u * Math.PI * 4) * 5; p.stroke([...T(6, 1), ax - 4 + X, ay - 6 + w * 0.4 + Y, ax - 15 + X, ay - 3 + w + Y], [1.6, 1.4, 1], '#f6efdc'); p.stroke([...T(6, 1), ax + 1 + X, ay + 6 + Y, ax - 9 + X, ay + 7 - w * 0.6 + Y], [1.6, 1.4, 1], '#f6efdc'); }
}

function runner(p: Sheet, f: number): void {
  const u = f / 6, w = Math.sin(u * Math.PI * 2), c = Math.cos(u * Math.PI * 2), w2 = Math.sin(u * Math.PI * 4), c2 = Math.cos(u * Math.PI * 4);
  const up = -Math.abs(w) * 4;
  // Two tails of the robe stream out behind him, and there is meadow between them.
  const tail = (y: number, x1: number, y1: number, q0: number): void => {
    piece(p, (q) => {
      const lo = o(70, y + 20 + up, 44, y + 17 + up + c2 * 3, 24 + w2 * 3, y1 + 13 + c2 * 5 + up, x1, y1 + 3 - w2 * 5 + up);
      q.blob([...o(84, y - 22 + up, 56, y - 14 + up, 32, y1 - 12 + up + w2 * 4), ...o(x1, y1 - 4 - w2 * 5 + up), ...lo.reduce<number[]>((r, _v, i) => (i % 2 ? r : [lo[i]!, lo[i + 1]!, ...r]), [])], ROBE[q0]!);
      q.stroke(o(70, y - 6 + up, 44, y - 2 + up + w2 * 2, x1 + 14, y1 + up - w2 * 3), [1, 4, 0.8], ROBE[q0 - 1]!);
      q.stroke(lo, [4.6, 5, 5, 3], GOLD[1]!); q.stroke(lo.map((n, i) => (i % 2 ? n + 1.6 : n)), [1.6, 1.8, 1.8, 1], GOLD[0]!);
    });
  };
  piece(p, (q) => { q.blob(o(50, 10 + up, 104, 10 + up, 104, 44 + up, 84, 56 + up, 60, 56 + up), ROBE[0]!); });
  leg(p, (u + 0.5) % 1, true);
  tail(50, -14, 62, 1);
  leg(p, u, false);
  tail(24, -16, 26, 2);
  piece(p, (q) => {
    // In front it is hauled up to his fist, and the knee pushes a corner into it.
    const kn = 116 + c * 7, ky = 36 - w * 7 + up, hem = [94, 30 + up, 104, 44 + up, kn, ky + 12, kn - 12, 54 + up, 82, 58 + up, 62, 56 + up] as const;
    q.poly(o(42, -30, 106, -30, 110, 6 + up, kn - 3, ky - 6, kn + 2, ky + 4, kn, ky + 12, kn - 12, 54 + up, 82, 58 + up, 62, 56 + up, 50, 40 + up, 44, 10 + up), ROBE[2]!);
    area(q, o(38, -30, 60, -30, 60, 14, 68, 40 + up, 74, 62 + up, 40, 62 + up), () => ROBE[1]);
    area(q, o(100, -30, 112, -30, 114, 8 + up, kn + 6, ky, kn - 6, ky + 2, 104, 14 + up), () => ROBE[3]);
    // Four folds, and all of them run out of the fist.
    q.stroke(o(98, 24 + up, 106, 34 + up, kn - 8, ky + 10), [1.6, 3.4, 1], ROBE[1]!); q.stroke(o(96, 28 + up, 96, 42 + up, 92, 54 + up), [1.6, 5, 4], ROBE[0]!); q.stroke(o(92, 26 + up, 82, 38 + up, 72, 52 + up), [1.6, 5, 4], ROBE[0]!); q.stroke(o(90, 18 + up, 72, 20 + up, 54, 28 + up), [1.4, 4, 1], ROBE[1]!);
    q.stroke(o(94, 28 + up, 87, 40 + up, 82, 50 + up), [1, 2.6, 1], ROBE[3]!);
    const h = o(...hem.slice(4)); q.stroke(h, [4.6, 5, 5, 4.6], GOLD[1]!); q.stroke(h.map((n, i) => (i % 2 ? n + 1.6 : n)), [1.8, 1.8, 1.8, 1.6], GOLD[0]!);
  });
  // The wand is in the same fist, along his arm.
  piece(p, (q) => { q.stroke(o(90, 44 + up, 101, 20 + up, 122, -22 + up), [5, 4.6, 3.6], RAMPS.wood[1]); q.stroke(o(89, 42.6 + up, 99.6, 19 + up, 120.6, -22 + up), [1.4, 1.6, 1.2], RAMPS.wood[2]); q.ell(X + 90, Y + 44 + up, 3, 3, RAMPS.wood[1]); });
  // Frayed at one place.
  p.curve(o(20 + w2 * 3, 76 + up + c2 * 5, 13, 80 + up, 8, 77 + up + w2 * 3), GOLD[1]!); p.curve(o(24 + w2 * 3, 76 + up + c2 * 5, 18, 83 + up, 12, 84 + up + w2 * 3), GOLD[0]!);
  // His fist, holding it up out of the way: a thin wrist, four bony fingers rolled round a bunch of cloth.
  piece(p, (q) => {
    q.stroke(o(118, -14, 112, 2 + up, 105, 11 + up), [9, 7.4, 9], SKIN[2]!); q.stroke(o(114.6, -14, 109, 2 + up, 103, 10 + up), [3, 2.4, 3], SKIN[1]!);
    q.blob(o(97, 9 + up, 103, 7 + up, 110, 10 + up, 113, 17 + up, 111, 25 + up, 104, 29 + up, 96, 28 + up, 92, 21 + up, 93, 13 + up), SKIN[2]!);
    area(q, o(107, 8 + up, 116, 12 + up, 114, 30 + up, 100, 32 + up, 106, 24 + up, 108, 16 + up), () => SKIN[1]);
    // Between the fingers there is shade and no line; on each knuckle a light.
    for (let i = 0; i < 4; i++) {
      const y = 12 + up + i * 4.4, x = 93 + Math.abs(i - 1.4) * 0.9;
      if (i > 0) q.stroke(o(x, y - 1.8, x + 6, y - 2.6, x + 13, y - 3), [1, 1.4, 1], SKIN[0]!);
      q.ell(X + x + 12.6, Y + y - 0.6, 1.8, 1.4, SKIN[3]!); q.stroke(o(x + 1.6, y + 0.2, x + 7, y - 0.6), [1.6, 1.6], SKIN[3]!);
    }
  });
  // The cloth he has hold of: it bulges out over his fingers.
  piece(p, (q) => {
    q.blob(o(88, 10 + up, 94, 8 + up, 97, 13 + up, 96, 20 + up, 98, 27 + up, 93, 33 + up, 86, 30 + up, 84, 20 + up), ROBE[2]!);
    area(q, o(86, 8 + up, 95, 6 + up, 94, 15 + up, 90, 20 + up, 86, 18 + up), () => ROBE[3]); q.stroke(o(95, 14 + up, 90, 20 + up, 88, 30 + up), [1, 2, 1], ROBE[0]!); q.stroke(o(95, 22 + up, 92, 28 + up), [1.4, 1.4], ROBE[1]!);
  }, ROBE[0]!);
  // The end of a long white beard: it comes to a point, and flies back over his arm.
  const l = [0, 4, 6, 4, 0, -2][f]!;
  piece(p, (q) => {
    q.blob(o(96, -14, 92, 2, 82, 13 + l * 0.4, 66, 21 + l, 44, 27 + l * 1.4, 53, 19 + l, 38, 17 + l * 1.6, 54, 11 + l, 60, 2, 62, -14), BEARD[2]!);
    q.stroke(o(72, -12, 70, 4, 60, 16 + l), [1.4, 3, 1], BEARD[1]!); q.stroke(o(82, -12, 80, 4, 66, 17 + l), [1.4, 2.6, 1], BEARD[1]!); q.stroke(o(89, -10, 86, 4, 74, 13 + l), [1.4, 2.4, 1], BEARD[3]!);
  });
}

function streaks(p: Sheet): void {
  for (let i = 0; i < 74; i++) {
    const x = hash(i, 1, 21) * STRIP, h = 12 + hash(i, 2, 21) * (i % 9 === 0 ? 22 : 16), lean = 14 + hash(i, 3, 21) * 16, c = ['#12242c', '#18322f', '#1f4238', '#2b5842'][Math.floor(hash(i, 4, 21) * 4)]!;
    for (const dx of [0, -STRIP]) p.stroke([x + dx, H + 2, x + dx + lean * 0.3, H - h * 0.6, x + dx + lean, H - h], [8, 6, 0.6], c);
  }
}
function page(p: Sheet, f: number): void {
  piece(p, (q) => {
    // Flat to us, edge on, and bent the other way.
    if (f === 1) { q.poly([4, 11, 14, 8, 24, 11, 24, 14, 14, 11.6, 4, 14], '#d8ccb8'); return; }
    const m = (...v: number[]): number[] => (f === 0 ? v : v.map((n, i) => (i % 2 ? 24 - n : n)));
    q.poly(m(5, 7, 15, 4, 24, 8, 22, 19, 13, 15, 3, 18), '#f4ecd8'); q.poly(m(15, 4, 24, 8, 22, 19, 13, 15), '#d8ccb8');
    for (const i of [0, 1]) { const [a, b, c, d] = m(7, 10 + i * 3, 12, 8.6 + i * 3) as [number, number, number, number]; q.line(a, Math.round(b), c, Math.round(d), '#4f5a8a'); }
  }, INK);
}

const run = -120;
export const RUN: Shot = {
  id: 'b1_run', size: [W, H], ground: '#22423d',
  layers: [
    { name: 'hedge', size: [STRIP, H], at: [0, -4], paint: hedge, by: [], wrap: true, drift: [run * 0.7, 0] },
    { name: 'lawn', size: [STRIP, H], at: [0, -4], paint: lawn, by: [], wrap: true, drift: [run, 0] },
    { name: 'shadow', live: (b, e) => { const w = 34 + Math.round(Math.sin(e.t * Math.PI * 4) * 4); for (let j = 0; j < 5; j++) b.rect(76 - w + j * 2, 108 + j, w * 2 - j * 4, 1, '#22423d'); } },
    { name: 'runner', paint: runner, by: [], frames: 6, fps: 12 },
    {
      name: 'page', size: [30, 24], at: [0, 0], paint: page, by: [], frames: 3, fps: 7,
      show: (e) => e.look.page === true && e.since('page') < 2,
      move: (e) => { const t = Math.min(2, e.since('page')); return [44 - t * 74, 50 + Math.sin(Math.min(1, t * 1.7) * 2.6) * -24 + t * 34]; },
    },
    { name: 'clods', live: (b) => b.motes(10, 11, 0.5, (k, d) => ({ x: 48 - k * 56 - d(1) * 14, y: 104 - Math.sin(k * 2.6) * (8 + d(2) * 16), color: '#22423d', size: d(3) > 0.7 ? 2 : 1 })) },
    { name: 'near', size: [STRIP, H], at: [0, -4], paint: streaks, by: [], wrap: true, drift: [run * 1.6, 0] },
  ],
  states: { run: {}, page: { page: true } },
};
export const SHOTS: readonly Shot[] = [RUN];
