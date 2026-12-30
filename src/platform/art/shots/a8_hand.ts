// A8, the hand: seen half over the water and half under it. He has taken the glove off. Over the surface everything is
// violet; from his fingers out, below it, the lake is still the lake. The hand goes in at 1 s by the picture's clock
// (setting `at`), the fingers open, the fish come.

import { clean, pen, piece } from './d_tools';
import { along, hash, lighten, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { between, box, oval, stage, type Brush, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
/** Where the glass cuts the water. */
const CUT = 60;
const TIP = { x: 84, y: 92 };
const start = (e: Env): number => Number(e.look.at ?? 1);
const under = (e: Env): number => e.t - start(e);

const DARK: Ramp = ['#0f091c', '#180f2c', '#22153e', '#301d56', '#452a74', '#5d3b94'];
export const GOLD: Ramp = ['#17453f', '#266050', '#438158', '#7da860', '#bccd7c', '#f0eab0'];

/** Water under the surface, with shafts of light, and the stones of the bed. */
export function deep(p: Sheet, r: Ramp, f: number, gold: boolean): void {
  for (let y = CUT + Y; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (y - CUT - Y) / (H - CUT - Y);
    const shaft = noise((x + (y - CUT) * 0.55) * 1.1 + Math.sin((f / 3) * Math.PI * 2) * 1.5, 3, 13, 21);
    const near = gold ? Math.max(0, 1 - Math.hypot((x - TIP.x - X) / 95, (y - TIP.y - Y + 14) / 60)) * 0.42 : 0;
    p.px(x, y, along(r, (gold ? 0.6 : 0.56) - v * 0.5 + near + Math.max(0, shaft - 0.52) * (1 - v) * 1.1, x, y, 0.4));
  }
  // The bed: round stones, larger towards us, their tops lit.
  const bed = (x: number): number => 122 + Y + Math.sin(x * 0.05 + 1) * 3;
  for (let x = 0; x < W; x++) p.rect(x, Math.round(bed(x)), 1, H, r[0]!);
  for (let i = 0; i < 46; i++) {
    const row = Math.floor(i / 16), x = hash(i, 1, 31) * W, y = bed(x) + 1 + row * 7 + hash(i, 2, 31) * 4, rx = 4 + row * 2 + hash(i, 3, 31) * 4, ry = rx * 0.55;
    p.ell(x, y + 1, rx + 1, ry + 1, r[0]!);
    p.ell(x, y, rx, ry, mix(r[1]!, r[0]!, hash(i, 4, 31) * 0.6));
    p.ell(x - rx * 0.2, y - ry * 0.35, rx * 0.55, ry * 0.4, mix(r[2]!, r[1]!, row * 0.35));
  }
  // Weed, leaning in what little current there is.
  for (let i = 0; i < 15; i++) {
    const x = i < 8 ? 4 + hash(i, 1, 37) * 30 : 140 + hash(i, 1, 37) * 34, h = 18 + hash(i, 2, 37) * 26, b = (f - 1) * 1.6 + 3;
    p.stroke([x, 132 + Y, x + b * 0.3, 132 + Y - h * 0.5, x + b * 1.6, 132 + Y - h], [2.4, 2.6, 0.6], i % 3 ? r[1]! : r[2]!);
  }
}

/** Far shore and the top of the water, all violet: a flat band that comes towards us. */
function over(p: Sheet, f: number): void {
  const r = DARK, low = 34 + Y;
  for (let y = 0; y < low; y++) for (let x = 0; x < W; x++) p.px(x, y, along(r, 0.98 - Math.hypot((x - 24) / 150, (y - 30) / 62) * 0.9, x, y, 0.4));
  // Black hills, reeds on the left.
  for (let x = 0; x < W; x++) { const h = Math.round(6 + Math.sin(x * 0.05) * 3 + noise(x, 2, 6, 3) * 4); p.rect(x, low - h, 1, h, '#140c26'); }
  for (let y = low; y < CUT + Y; y++) for (let x = 0; x < W; x++) p.px(x, y, along(r, 0.78 - (y - low) / 60 - Math.abs(x - 30) / 260, x, y, 0.4));
  for (let y = low + 1; y < CUT + Y - 1; y += 1 + Math.floor((y - low) / 9)) for (let i = 0; i < 7; i++) {
    const v = (y - low) / 26, cx = hash(i, y, 41) * W, len = (3 + v * 18 * hash(i, y, 42)) * (0.7 + 0.4 * Math.sin((f / 3 + hash(i, y, 43)) * Math.PI * 2));
    p.rect(Math.round(cx - len / 2), y, Math.round(len), 1, Math.abs(cx - 34) < 30 && i % 2 ? '#8b4fc9' : hash(i, y, 44) < 0.5 ? r[4]! : r[1]!);
  }
}

// ---------------------------------------------------------------- hand
type Pose = Record<'idx' | 'mid' | 'ring' | 'small' | 'thumb', number[]>;
/** Each finger: knuckle, middle joint, last joint, tip. Hanging close together; and open, when it has forgotten why it came. */
const SHUT: Pose = {
  idx: [84.6, 76.4, 80, 87.6, 79.4, 95, 81.6, 101.6], mid: [90.8, 79.6, 88.4, 91, 88, 97.4, 89.4, 103], ring: [97, 80, 97, 90.4, 96.4, 95.6, 97, 100], small: [102.6, 77, 105.6, 85.6, 105.4, 90.4, 104, 94.4],
  thumb: [91, 60.6, 78.4, 68, 73, 75.6, 72.6, 83.6],
};
const OPEN: Pose = {
  idx: [84.4, 76.4, 76, 86.6, 71, 92.6, 65.6, 97], mid: [90.6, 80, 85.4, 91.4, 82.8, 98.4, 80.6, 104.6], ring: [97, 80, 95.6, 91.6, 93.6, 98.6, 91.6, 104.4], small: [102.6, 77, 106, 86, 106.8, 92, 105.6, 97.6],
  thumb: [90, 61, 79, 66.6, 71.6, 72, 64.6, 79],
};
const WIDE = { idx: [7.6, 6.2, 5.4, 3.8], mid: [7.8, 6.4, 5.6, 4], ring: [7.4, 6, 5.2, 3.8], small: [6.4, 5.2, 4.4, 3.4], thumb: [11, 8, 6.4, 4.4] } as const;
const DRAWN = [0, 0.3, 0.7, 1, 1] as const;
const INK = '#1f1630';

/** Skin in broad planes: one lit, one turned away. No line of light anywhere: lines on a hand are bones. */
function hand(p: Sheet, f: number): void {
  const k = DRAWN[f]!, sk: Ramp = RAMPS.violetSkin, mid = mix(sk[1]!, sk[0]!, 0.35), pale = mix(sk[2]!, sk[3]!, 0.55);
  const s = new Sheet(p.w, p.h);
  const one = (n: keyof Pose): void => {
    const pts = SHUT[n].map((v, i) => v + (OPEN[n][i]! - v) * k + (i % 2 ? Y : X)), w = WIDE[n], t = new Sheet(p.w, p.h);
    // The one finger that answers when the fish has touched it.
    if (f === 4 && n === 'idx') { pts[6]! += 1.4; pts[7]! += 1; pts[4]! += 0.6; }
    const e = pts.length;
    t.stroke(pts, w, sk[2]!); t.ell(pts[e - 2]!, pts[e - 1]!, w[3] / 2 + 0.2, w[3] / 2 + 0.4, sk[2]!);
    t.inside((q) => q.stroke(pts.map((v, i) => v + (i % 2 ? (n === 'thumb' ? w[i >> 1]! * 0.42 : 0.6) : w[i >> 1]! * (n === 'thumb' ? 0.1 : 0.4))), w.map((v) => v * 0.62), mid));
    // The nail, and nothing else that shines.
    const [a, b, c, d] = pts.slice(e - 4) as [number, number, number, number], l = Math.hypot(c - a, d - b);
    t.inside((q) => q.rect(Math.round(c - (c - a) / l * 0.6 - 1.4), Math.round(d - (d - b) / l * 0.6 - 1), 2, 2, sk[3]!));
    // Where one finger lies over another there is a dark seam, no outline.
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!t.get(x, y) && s.get(x, y) && (t.get(x - 1, y) || t.get(x + 1, y))) s.px(x, y, sk[0]!);
    s.lay(t);
  };
  for (const n of ['small', 'ring', 'idx', 'mid'] as const) one(n);
  const palm = new Sheet(p.w, p.h), a = pen(palm, X, Y, 1);
  a.blob([119, -14, 108.6, 12, 100.4, 34, 95.6, 48, 88.6, 58, 82.4, 67, 80.8, 76, 83.6, 80, 90, 82.6, 98, 82.6, 104, 80, 106.8, 74, 107.6, 64, 108, 54, 112.6, 42, 120.6, 26, 132.6, 4, 142.6, -14], sk[2]!);
  palm.inside((t) => {
    const b = pen(t, X, Y, 1);
    b.blob([134, -14, 122, 10, 112, 32, 105, 48, 102.6, 58, 103, 70, 100, 84, 112, 84, 116, 50, 150, -14], mid);
    b.blob([142, -14, 128, 14, 117, 36, 110, 50, 108, 60, 120, 56, 156, -14], sk[0]!);
    // The back of the hand takes the light in one soft plane; a shallow dip runs in from each knuckle.
    b.blob([95, 55, 89.6, 61, 85.6, 69, 86, 75, 91, 77.6, 96, 74, 98, 65, 98, 57], pale);
  });
  clean(palm);
  for (const [x, y] of [[87.6, 79.4], [94, 81.4], [100, 80]] as const) palm.rect(Math.round(x + X), Math.round(y + Y), 3, 1, mid);
  s.lay(palm);
  one('thumb');
  // The thumb grows out of the hand: no seam at its root.
  s.inside((t) => pen(t, X, Y, 1).blob([95, 54, 89, 58, 85, 63, 86, 69, 91, 70, 95, 64], pale));
  for (let i = p.w; i < s.d.length - p.w; i++) if (!s.d[i] && s.d[i - 1] && s.d[i + 1] && s.d[i - p.w] && s.d[i + p.w]) s.d[i] = s.d[i - 1]!;
  s.outline(INK);
  p.lay(s);
}

function sleeve(p: Sheet): void {
  const r = RAMPS.armour, cp = RAMPS.cape;
  // The cape falls beside the arm; its hem is worn to threads.
  piece(p, (s) => {
    s.blob([112 + X, -10, 180, -10, 186, 46, 170, 58, 158 + X, 44, 140 + X, 30, 126 + X, 14].map((v) => v), cp[1]);
    s.map((x, y) => { const v = noise(x * 1.1 + y * 0.6, y * 0.12, 6, 13); return v > 0.64 ? cp[2] : v < 0.32 ? cp[0] : undefined; });
    for (let i = 0; i < 12; i++) s.stroke([134 + i * 3.4 + X, 20 + i * 2.2 + Y, 133 + i * 3.4 + X, 26 + i * 2.2 + Y, 131.5 + i * 3.4 + X, 29 + i * 2.2 + hash(i, 1, 3) * 6 + Y], [2, 1.2, 0.3], cp[i % 2]!);
  }, '#0d0914');
  // The cuff of the armour, pushed back.
  piece(p, (s) => {
    const a = pen(s, X, Y, 1);
    a.blob([146, -14, 112, -14, 103, 8, 106, 17, 118, 24, 131, 25, 138, 14], r[1]);
    s.inside((t) => { const b = pen(t, X, Y, 1); b.stroke([110, -10, 104, 8, 108, 17], [7, 7, 4], r[3]); b.stroke([117, -10, 112, 8, 113, 20], [6, 6, 4], r[2]); b.stroke([140, -10, 132, 14, 128, 25], [8, 8, 5], r[0]); });
    a.stroke([104, 11, 112, 18, 122, 22, 134, 20], [1.6, 2, 2, 1.4], '#ac94af'); a.curve([103.5, 13, 112, 20, 122, 24, 133, 22], '#2b1e38');
    a.dot(113, 4, '#2b1e38', 2, 2); a.dot(113, 3, '#ac94af');
  }, '#0d0914');
}

/** The empty glove, pinched at the cuff between two fingers of his other hand: flat leather with nothing in it. */
function glove(p: Sheet): void {
  const g: Ramp = ['#171022', '#241a34', '#342745', '#4a395e'];
  piece(p, (s) => {
    const a = pen(s, X, Y, 1);
    // It hangs from one corner; the fingers have no bones in them: each folds where it likes, one points up again.
    for (const [q, w, c] of [
      [[37, 26, 42, 32, 46, 31, 49, 27], [5, 5, 4.6, 3.4], g[0]], [[33, 27, 36, 36, 39, 40, 36, 46], [5.4, 5.4, 5, 3.6], g[1]], [[24, 24, 20, 30, 15, 31, 12, 35], [5, 5, 4.6, 3.2], g[0]], [[28, 27, 28, 38, 26, 44, 28, 50], [6, 5.6, 5.4, 3.8], g[2]],
    ] as const) piece(s, (t) => pen(t, X, Y, 1).stroke(q, w, c), '#0b0712');
    a.poly([25, 9, 37, 11, 38, 18, 41, 26, 36, 30, 28, 31, 22, 27, 22, 20], g[1]!);
    s.inside((t) => { const b = pen(t, X, Y, 1); b.poly([34, 9, 40, 9, 42, 26, 37, 31, 33, 20], g[0]!); b.poly([26, 12, 30, 12, 28, 26, 23, 26, 23, 20], g[2]!); });
    // The cuff has fallen flat and hangs open.
    a.poly([22, 6, 38, 4, 43, 13, 39, 15, 24, 12], g[3]!); a.poly([32, 5, 38, 4, 43, 13, 39, 15, 33, 13.4], g[2]!);
    // The mended place: three straight stitches.
    for (const y of [36, 39, 42]) a.dot(26, y, '#a89ac4', 4, 1);
    s.rim('#6a4096', -1, 0, 1);
  }, '#0b0712');
  // Finger and thumb of the other hand, closed on the corner of the cuff.
  const sk = RAMPS.violetSkin;
  for (const [q, c, l] of [[[22, -12, 25, -2, 29, 8.4], sk[1], sk[2]], [[40, -12, 38, -3, 33, 6.4], sk[0], sk[1]]] as const) piece(p, (s) => { const a = pen(s, X, Y, 1); a.stroke(q, [9, 7.6, 5.4], c); a.ell(q[4], q[5], 2.7, 2.7, c); s.inside((t) => pen(t, X, Y, 1).stroke([q[0] - 1, q[1], q[2] - 1, q[3], q[4] - 1, q[5] - 1], [4, 3.6, 2.4], l)); a.dot(q[4], q[5] + 0.4, sk[3], 2, 2); }, INK);
}

const FISH_AT: readonly { from: [number, number]; to: [number, number]; when: number; flip?: boolean; len: number }[] = [
  { from: [-30, 100], to: [34, 91], when: 1.6, len: 20 }, { from: [-28, 120], to: [52, 109], when: 2.1, len: 16 }, { from: [182, 106], to: [111, 92], when: 1.9, flip: true, len: 18 },
];
const fishPlace = (i: number) => (e: Env): readonly [number, number] => {
  const q = FISH_AT[i]!, t = under(e), k = between(t, q.when, q.when + 1.9);
  // A little dart, a rest, a look closer.
  const near = i === 0 ? 5 * between(t, MEET - 0.35, MEET) - 3 * between(t, MEET + 0.3, MEET + 1) : between(t, q.when + 2.3, q.when + 2.7) * (q.flip ? -3 : 4);
  return [q.from[0] + (q.to[0] - q.from[0]) * k + near, q.from[1] + (q.to[1] - q.from[1]) * k + Math.sin(e.loop * 1.7 + i * 2) * 1.4];
};
function fish(p: Sheet, f: number, i: number): void {
  const q = FISH_AT[i]!, s = new Sheet(p.w, p.h), l = q.len, bend = [0, 1.4, 0, -1.4][f]!;
  const c = i === 1 ? ['#7a4a2a', '#c98a48', '#f1b45e', '#fff2c8'] : ['#2f5a58', '#5d9a86', '#a9cf9a', '#f2fbf6'];
  s.blob([2, 6 + bend, 5, 6, 9, 3.4, 9 + l * 0.35, 2.6, 7 + l * 0.8, 5, 5 + l, 7, 7 + l * 0.8, 9, 9 + l * 0.35, 10.4, 9, 9.4, 5, 7.4], c[1]!);
  s.poly([5, 6.6, 0, 2.6 + bend, 1.4, 6.6 + bend, 0, 10.6 + bend], c[0]!);
  s.inside((t) => { t.stroke([8, 8.6, 9 + l * 0.4, 9.2, 5 + l, 7.6], [1.6, 2.6, 1], c[3]!); t.stroke([8, 4.6, 9 + l * 0.35, 3.8, 6 + l * 0.85, 5.6], [1, 1.6, 0.6], c[2]!); });
  s.stroke([9 + l * 0.25, 2.4, 7 + l * 0.2, 0.6, 5 + l * 0.2, 1.4], [2, 1.4, 0.4], c[0]!);
  s.stroke([6 + l * 0.55, 8, 4 + l * 0.5, 10 + (f % 2)], [1.6, 0.4], c[0]!);
  s.rect(Math.round(3.4 + l * 0.86), 5, 2, 2, '#1f1a24'); s.px(Math.round(3.4 + l * 0.86), 5, '#f2fbf6');
  s.outline('#1c3c3a');
  p.lay(s, 0, 0, q.flip === true);
}

/** How far the hand still is above its place: it waits over the water, just touches it, waits again, goes in. */
const fall = (e: Env): number => {
  const u = under(e), wait = u < -1.1 && !e.calm ? Math.floor(e.loop * 5) % 2 * (Math.sin(e.loop * 2.1) > -0.2 ? 1 : 0) : 0;
  return Math.round(-60 + 18 * between(u, -1.1, 0) + 42 * between(u, 0.4, 1.5)) + wait;
};
const MEET = 4.2;
const pose = (e: Env): number => { const u = under(e); return u > MEET && u < MEET + 0.5 ? 4 : stage(u, 1.05, 1.35, 1.7); };
/** How far daylight has come back, from the ends of his fingers outward. */
const gold = (e: Env): number => between(under(e), 0.5, 3.1);
const dawnAt = (e: Env): { x: number; y: number; r: number } => ({ x: 90 - 6 * gold(e), y: Math.max(CUT + 1, 100 + fall(e)), r: 10 * between(under(e), 0.45, 0.8) });
/** Whole flat rings round the place where he goes in: the far half behind him, the near half before. */
const rings = (near: boolean) => (b: Brush, e: Env): void => {
  const t = under(e), cx = Math.round(90 + 10 * between(t, 0.4, 1.5));
  for (const born of [0, 0.7, 1.25, 2.6, 4]) {
    const k = (t - born) / 2.2;
    if (k <= 0 || k >= 1) continue;
    const rx = 7 + k * 46, ry = 1.2 + k * 2.6, c = k < 0.3 ? '#f4e8ff' : k < 0.65 ? '#c77dff' : '#8b4fc9';
    for (let dx = -Math.floor(rx); dx <= rx; dx++) { const y = ry * Math.sqrt(1 - (dx / rx) ** 2); b.rect(cx + dx, Math.round(56 + (near ? y : -y)), 1, 1, c); }
  }
};

export const SHOTS: readonly Shot[] = [{
  id: 'a8_hand', size: [W, H], ground: '#0f091c',
  layers: [
    { name: 'over', paint: over, frames: 3, fps: 2.4, push: [2, 0] },
    { name: 'dark_water', paint: (p, f) => deep(p, DARK, f, false), frames: 3, fps: 2, order: [0, 1, 2, 1], push: [1, 0], show: (e) => gold(e) < 1 },
    {
      name: 'clear_water', paint: (p, f) => deep(p, GOLD, f, true), frames: 3, fps: 2, order: [0, 1, 2, 1], push: [1, 0], soft: 3,
      show: (e) => under(e) > 0.45,
      mask: (e) => { const g = gold(e), d = dawnAt(e), o = oval(d.x, d.y, d.r * 1.25 + g * 150, d.r + g * 100); return (y) => (y < CUT ? null : o(y)); },
    },
    ...[0, 1, 2].map((i) => ({ name: `fish${i}`, size: [30, 13] as const, at: [0, 0] as const, frames: 4, fps: 5, by: [], paint: (p: Sheet, f: number) => fish(p, f, i), move: fishPlace(i), show: (e: Env) => under(e) > FISH_AT[i]!.when - 0.1 })),
    { name: 'glove', paint: glove, move: (e) => [0, stage((e.loop / 4) % 1, 0.5)] },
    { name: 'far_rings', live: rings(false) },
    { name: 'hand', paint: hand, frames: 5, frame: pose, by: [], move: (e) => [0, fall(e)], mask: () => box(0, 0, 160, CUT) },
    { name: 'sleeve', paint: sleeve, move: (e) => [0, fall(e)] },
    {
      // Below the surface: a little nearer, a little to the side, washed with the colour of the water.
      name: 'hand_wet', frames: 5, frame: pose, by: [], move: (e) => [-1, fall(e)], mask: () => box(0, CUT, 160, 90),
      paint: (p, f) => { hand(p, f); const m = new Map<string, string>(); p.map((_x, _y, c) => { let v = m.get(c); if (!v) m.set(c, (v = c === INK ? '#33406a' : mix(c, '#f6dcee', 0.36))); return v; }); },
    },
    { name: 'near_rings', live: rings(true) },
    {
      name: 'surface',
      live: (b, e) => {
        const t = under(e), g = gold(e);
        const line = (x: number): number => CUT + Math.round(Math.sin(x * 0.07 + e.loop * 1.6) * 0.8 + Math.sin(x * 0.19 - e.loop * 2.3) * 0.5 + (t > 0.4 && t < 2 ? Math.sin((Math.abs(x - 98) - t * 50) * 0.22) * 1.6 * Math.exp(-Math.abs(x - 98) / 40) * Math.min(1, 2 - t) : 0));
        for (let x = 0; x < 160; x += 2) {
          const near = Math.abs(x - 88) < 7 * Math.min(1, t * 4) + g * 130 && t > 0;
          b.rect(x, line(x), 2, 1, near ? '#fff2c8' : '#c77dff');
          b.rect(x, line(x) + 1, 2, 2, near ? lighten('#a5c46e', 0.15) : '#5d3b94');
        }
        // One drop leaves his finger while he waits, and the water answers it.
        const d = t + 1.7;
        if (d > 0 && d < 0.34) b.rect(81, 42 + 160 * d * d, 1, 3, '#f4e8ff');
        if (d > 0.34 && d < 1.3) { const r = 2 + (d - 0.34) * 17, c = d < 0.8 ? '#f4e8ff' : '#8b4fc9'; b.rect(81 - r, 57, r * 0.7, 1, c); b.rect(82 + r * 0.3, 57, r * 0.7, 1, c); }
        if (t < 0) return;
        // The first daylight: three thin rays, one from under each finger that touches.
        if (t < 0.9) [[82, -0.5, 13], [90, 0.1, 20], [98, 0.55, 11]].forEach(([x, lean, long], i) => {
          const n = long! * between(t, 0.04 + i * 0.08, 0.6);
          for (let j = 0; j < n; j++) b.rect(x! + lean! * j, CUT + 3 + j, j < n * 0.55 ? 2 : 1, 1, j < n * 0.4 ? '#f0eab0' : j < n * 0.75 ? '#bccd7c' : '#7da860');
        });
        // What the fingers brought down with them goes up again.
        if (t > 0.5 && t < 3) for (let i = 0; i < 9; i++) {
          const u = t - 0.7 - hash(i, 1, 9) * 0.9;
          if (u < 0 || u > 1.2) continue;
          const y = 104 - hash(i, 2, 9) * 22 - u * 34;
          if (y > CUT + 3) b.rect(72 + hash(i, 3, 9) * 34 + Math.sin(u * 7 + i) * 1.5, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2, '#f2fbf6');
        }
      },
    },
    { name: 'motes', show: (e) => gold(e) > 0.5, live: (b) => b.motes(12, 23, 7, (k, d) => ({ x: d(1) * 160 + k * 8, y: 66 + d(2) * 60 - k * 6, color: d(3) < 0.5 ? '#f0eab0' : '#bccd7c' })) },
  ],
  states: { over: { at: 9 }, touch: { at: 0 }, open: { at: -4.2 } },
}];
