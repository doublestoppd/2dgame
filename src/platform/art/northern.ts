// The big pictures of the north: the hull in the ice, the whale, the cabin in
// the drift, the land under the cornice, the sheepfold, sledges, the fire of
// Frostwick. Each is painted once as a whole and cut into tiles
// <name>_<column><row>; names and sizes stand in src/core/tileset.ts (NORTH).
// Light comes from the top left; shade on snow is blue.

import { NORTH } from '../../core/tileset';
import { Pix, hash, mix } from './draw';
import { TILE_PAINTERS as T } from './tiles';

// ---------------------------------------------------------------- brushes
interface Tone { ink: string; deep: string; dark: string; base: string; light: string; hi: string }
const SNOW: Tone = { ink: '#6f93ad', deep: '#a6c8db', dark: '#c0dae6', base: '#dbeaf0', light: '#eef6f7', hi: '#ffffff' };
const ICE: Tone = { ink: '#2c5478', deep: '#5f93ba', dark: '#83b4d0', base: '#b0d6e8', light: '#d6ecf5', hi: '#ffffff' };
/** Timber of a ship that has stood in the frost for a lifetime. */
const HULK: Tone = { ink: '#251c22', deep: '#3f3034', dark: '#5b4640', base: '#7d6351', light: '#a1836a', hi: '#c9ac8a' };
const WOOD: Tone = { ink: '#2f241f', deep: '#4f3622', dark: '#6b4a2f', base: '#8f6a42', light: '#b58a5a', hi: '#d9b684' };
const BONE: Tone = { ink: '#55503f', deep: '#8a7f6a', dark: '#b3a689', base: '#dcd1b6', light: '#efe7cf', hi: '#fffdf2' };
const ROCK: Tone = { ink: '#2c3246', deep: '#5c6a83', dark: '#7a88a0', base: '#99a5b8', light: '#b9c5d2', hi: '#dbe5ec' };
const FIELD: Tone = { ink: '#2b2a35', deep: '#55525c', dark: '#74717a', base: '#938f94', light: '#b0acac', hi: '#cfcac5' };
const SHADE = '#4d74a458', SHADE2 = '#4d74a42e';

type Pt = readonly [number, number];
/** Height of a smooth line through points [x, y], x rising. */
const curve = (pts: readonly Pt[]) => (x: number): number => {
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1]![0]) i++;
  const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!, t = Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));
  const s = (a: number): number => { const p = pts[Math.max(0, a - 1)]!, q = pts[Math.min(pts.length - 1, a + 1)]!; return (q[1] - p[1]) / (q[0] - p[0]); };
  const h = x1 - x0, m0 = s(i) * h, m1 = s(i + 1) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * m1;
};
/** Many points along a smooth line that may turn any way. */
function spline(pts: readonly (readonly [number, number, number])[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2) || 1;
    for (let k = 0; k <= n; k++) {
      const t = k / n, f = (q: 0 | 1 | 2): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([f(0), f(1), f(2)]);
    }
  }
  return out;
}
/** A round thing (bone, bough, pole, rope) along a smooth line [x, y, radius], lit from the top left. */
function tube(p: Pix, pts: readonly (readonly [number, number, number])[], s: Tone): void {
  const line = spline(pts), best = new Map<number, [number, number, number]>();
  for (const [x, y, r0] of line) {
    const r = Math.max(0.5, r0);
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
      const dx = (i + 0.5 - x) / r, dy = (j + 0.5 - y) / r, d = dx * dx + dy * dy;
      if (d > 1.05 || i < 0 || j < 0 || i >= p.w || j >= p.h) continue;
      const k = j * p.w + i, b = best.get(k);
      if (!b || d < b[2]) best.set(k, [dx, dy, d]);
    }
  }
  for (const [k, [dx, dy]] of best) { const v = -(dx * 0.7 + dy * 0.7); p.d[k] = v > 0.34 ? s.hi : v > -0.1 ? s.light : v > -0.5 ? s.base : s.dark; }
}
/** Something on a sheet of its own with a dark rim, laid over the picture. */
function piece(p: Pix, ink: string | null, paint: (q: Pix) => void): Pix {
  const q = new Pix(p.w, p.h);
  paint(q);
  if (ink) q.outline(ink);
  q.d.forEach((c, i) => { if (c != null) p.d[i] = c; });
  return q;
}
/** Snow that has settled on what is painted: `deep(x)` pixels from its upper edge. */
function settled(q: Pix, x0: number, x1: number, y0: number, deep: (x: number) => number): void {
  for (let x = x0; x <= x1; x++) {
    let y = y0;
    while (y < q.h && q.get(x, y) == null) y++;
    const d = Math.round(deep(x));
    for (let k = 0; k < d; k++) if (q.get(x, y + k) != null) q.px(x, y + k, k === 0 ? SNOW.hi : k === d - 1 && d > 2 ? SNOW.dark : SNOW.light);
  }
}
/** A drift: a low rounded heap from x0 to x1 whose foot lies on `y`, `h` high, its crest at `at` (0..1). */
function drift(p: Pix, x0: number, x1: number, y: number, h: number, at = 0.4): void {
  for (let x = Math.ceil(x0); x < x1; x++) {
    const t = (x + 0.5 - x0) / (x1 - x0), u = t < at ? t / at : (1 - t) / (1 - at), d = Math.round(h * Math.sin((u * Math.PI) / 2));
    for (let k = 0; k < d; k++) { const v = k / Math.max(1, d); p.px(x, y - 1 - k, k === d - 1 ? SNOW.hi : k === 0 && d > 2 ? SNOW.dark : t > at + 0.3 ? (v < 0.45 ? SNOW.dark : SNOW.base) : v < 0.25 ? SNOW.base : SNOW.light); }
  }
}
/** A block of ice: lit top, front, dark right side. */
function block(q: Pix, x: number, y: number, w: number, h: number, top = 3): void {
  q.rect(x, y, w, top, ICE.light); q.rect(x, y, w, 1, ICE.hi); q.rect(x, y + top, w, h - top, ICE.base); q.rect(x, y + top, 1, h - top, ICE.light);
  q.rect(x + w - 2, y + top, 2, h - top, ICE.dark); q.rect(x, y + h - 1, w, 1, ICE.dark); q.px(x + w - 1, y + h - 1, ICE.deep);
  if (h - top > 3 && w > 5) { q.px(x + 2, y + h - 3, ICE.hi); q.px(x + 3, y + h - 4, ICE.hi); }
}
const PICTURES: Record<string, (p: Pix, f: number) => void> = {};

// ---------------------------------------------------------------- D1: the hull in the ice
// Seen from the south and above: the cabin at the stern, a mast that has snapped, the bow lifted by the ice.
PICTURES.hull = (p) => {
  const far = curve([[0, 25], [22, 20], [50, 19], [76, 21], [94, 27], [111, 36]]);
  const near = curve([[0, 60], [20, 63], [48, 64], [72, 61], [88, 53], [100, 43], [111, 36]]);
  const keel = curve([[0, 76], [20, 79], [50, 79], [72, 76], [86, 67], [98, 53], [111, 38]]);
  const inside = (x: number, y: number): boolean => x >= 2 && x < 111 && y >= far(x) && y < keel(x);
  piece(p, HULK.ink, (q) => {
    for (let y = 16; y < 80; y++) for (let x = 0; x < 112; x++) {
      if (!inside(x, y)) continue;
      const a = y - far(x), b = y - near(x), c = keel(x) - y;
      let col: string;
      if (b >= 0) {
        // the side: strakes that rise towards the bow
        const n = (b / Math.max(4, keel(x) - near(x))) * 4, k = Math.floor(n), o = n - k;
        const joint = Math.floor(x + k * 9) % 23 === 0;
        col = b < 2 ? (b < 1 ? HULK.hi : HULK.light) : o < 0.24 ? HULK.light : o > 0.78 || joint ? HULK.deep : HULK.base;
        if (b >= 2 && (x > 84 || k === 3)) col = col === HULK.light ? HULK.base : col === HULK.base ? HULK.dark : col;
        if (c < 1.4) col = HULK.deep;
      } else if (a < 9 - Math.max(0, x - 78) * 0.17) {
        // the far bulwark, seen from inside: a rail, boards, ribs
        const rib = x > 33 && (x - 33) % 11 < 2;
        col = a < 1 ? HULK.hi : a < 2 ? HULK.light : rib ? (a < 3 ? HULK.light : HULK.base) : a < 3 ? HULK.deep : Math.floor(a) % 3 === 2 ? HULK.deep : HULK.dark;
      } else {
        // the deck: long planks that close in on the bow
        const t = (y - far(x) - 8) / Math.max(1, near(x) - far(x) - 8), k = Math.floor(t * 7.99), top = Math.floor(((y - 1 - far(x) - 8) / Math.max(1, near(x) - far(x) - 8)) * 7.99) !== k;
        const w = Math.floor((x + k * 17) / 29), butt = (x + k * 17) % 29 === 0, h = hash(w, k, 501);
        col = top ? HULK.dark : butt ? HULK.dark : h < 0.3 ? mix(HULK.base, HULK.light, 0.2) : h > 0.75 ? mix(HULK.base, HULK.light, 0.75) : mix(HULK.base, HULK.light, 0.48);
        if (a < 11) col = mix(col, HULK.ink, 0.35);
        if (b > -1.2) col = HULK.dark;
      }
      q.px(x, y, col);
    }
    // the beam at the stem
    tube(q, [[111, 33, 1], [106, 39, 1.6], [98, 51, 1.4], [94, 58, 1]], HULK);
  });
  // where the side is stove in: broken strakes, and the drift that makes a gangway
  piece(p, null, (q) => {
    q.poly([31, 60, 34, 64, 32, 71, 35, 80, 49, 80, 47, 73, 50, 67, 47, 60], HULK.ink);
    for (const [x, y, w] of [[31, 66, 4], [31, 72, 2], [46, 65, 4], [47, 71, 3]] as const) { q.rect(x, y, w, 2, HULK.base); q.rect(x, y, w, 1, HULK.light); }
    q.poly([34, 63, 40, 59, 46, 62, 47, 70, 50, 80, 31, 80, 34, 70], SNOW.light);
    q.poly([42, 60, 46, 62, 47, 70, 50, 80, 43, 80, 44, 70], SNOW.base);
    q.line(34, 63, 40, 59, SNOW.hi); q.line(34, 64, 33, 72, SNOW.hi); q.rect(36, 70, 5, 1, SNOW.dark); q.rect(38, 75, 6, 1, SNOW.dark); q.rect(37, 66, 4, 1, SNOW.hi);
  });
  // the cabin at the stern: a snowed-over roof, a door frozen shut, two round lights
  p.rect(33, 34, 3, 15, mix(HULK.dark, HULK.ink, 0.4)); p.rect(4, 48, 31, 2, mix(HULK.dark, HULK.ink, 0.4));
  piece(p, HULK.ink, (q) => {
    q.rect(2, 32, 30, 16, HULK.base);
    for (let y = 35; y < 48; y += 4) { q.rect(2, y, 30, 1, HULK.deep); q.rect(2, y + 1, 30, 1, HULK.light); }
    q.rect(2, 32, 2, 16, HULK.light); q.rect(30, 32, 2, 16, HULK.dark); q.rect(2, 32, 30, 2, HULK.deep);
    q.rect(13, 35, 8, 13, HULK.ink); q.rect(14, 36, 6, 12, HULK.dark); q.rect(14, 36, 2, 12, HULK.base); q.rect(18, 36, 1, 12, HULK.deep); q.px(18, 42, '#d9b44e');
    for (const x of [8, 26]) { q.ell(x, 40.5, 3, 3, '#b0843e'); q.ell(x, 40.5, 2, 2, '#2f4a66'); q.px(x - 1, 39, '#9cc6dc'); q.px(x - 2, 38, '#e8c67a'); }
  });
  piece(p, '#4d6a88', (q) => {
    // the roof is a little arched
    for (let x = 0; x < 34; x++) { const y0 = Math.round(19 + ((x - 16) / 17) ** 2 * 3), y1 = Math.round(33 + ((x - 16) / 17) ** 2 * 1.4 + Math.sin(x * 0.9) * 0.8); for (let y = y0; y <= y1; y++) q.px(x, y, y === y0 ? SNOW.hi : y >= y1 - 1 ? SNOW.dark : x > 26 ? SNOW.base : (x + y * 3) % 23 < 5 && y > y0 + 3 ? SNOW.base : SNOW.light); }
  });
  for (const [x, l] of [[4, 4], [7, 2], [11, 3], [22, 2], [24, 5], [29, 3]] as const) { p.rect(x, 35, 1, l, ICE.light); p.px(x, 35 + l, ICE.base); }
  // a cask by the tiller
  piece(p, HULK.ink, (q) => { q.rect(4, 53, 9, 9, HULK.base); q.rect(4, 53, 2, 9, HULK.light); q.rect(11, 53, 2, 9, HULK.dark); q.rect(4, 55, 9, 1, '#4a4a58'); q.rect(4, 60, 9, 1, '#4a4a58'); q.ell(8.5, 52.5, 4.5, 2, SNOW.light); q.rect(6, 51, 4, 1, SNOW.hi); });
  // the mast: a foot in its ring, a splintered top, what is left of the shrouds, and the flag still tied to it
  for (const [x0, y0, x1, y1] of [[70, 9, 47, 21], [70, 9, 57, 20], [73, 9, 90, 25]] as const) { p.line(x0, y0, x1, y1, '#57483f'); }
  p.line(52, 18, 58, 20, '#57483f');
  for (let x = 74; x < 90; x++) { const y = 49 + (x - 74) * 0.32; p.px(x, y, mix(HULK.dark, HULK.ink, 0.3)); p.px(x, y + 1, mix(HULK.dark, HULK.ink, 0.3)); if (x < 86) p.px(x, y + 2, mix(HULK.dark, HULK.ink, 0.3)); }
  piece(p, HULK.ink, (q) => {
    for (let y = 5; y < 48; y++) { const x = Math.round(70 + (47 - y) * 0.03), w = y < 20 ? 4 : 5; for (let i = 0; i < w; i++) q.px(x + i, y, i === 0 ? HULK.hi : i === 1 ? HULK.light : i === w - 1 ? HULK.dark : HULK.base); }
    q.px(72, 4, HULK.hi); q.px(72, 3, HULK.hi); q.px(74, 4, HULK.base); q.px(71, 5, null); q.px(73, 5, HULK.ink); q.px(73, 6, HULK.dark); q.px(73, 8, HULK.dark); q.px(73, 9, HULK.dark);
    for (const y of [10, 26, 39]) { q.rect(69, y, 7, 2, '#c9a878'); q.rect(69, y, 3, 1, '#ecd9b0'); q.rect(69, y + 2, 7, 1, '#7a5f44'); }
    q.ell(72, 47.4, 6, 2.6, HULK.dark); q.ell(71.6, 46.8, 4.6, 1.6, HULK.light); q.rect(70, 44, 5, 3, HULK.base); q.rect(70, 44, 1, 3, HULK.hi); q.rect(74, 44, 1, 3, HULK.dark);
  });
  piece(p, '#1d2f45', (q) => {
    // blown out to the east, the end in rags
    for (let x = 77; x < 95; x++) {
      const y0 = Math.round(5 + (x - 77) * 0.14 + Math.sin((x - 77) * 0.45) * 1.1), h = x > 91 ? 4 : x > 87 ? 8 : 9;
      for (let y = y0; y < y0 + h; y++) { const fold = Math.cos((x - 77) * 0.45); q.px(x, y, y === y0 ? '#7fb6cc' : fold > 0.3 ? '#3f86a8' : fold > -0.4 ? '#2f6f92' : '#24587a'); }
    }
    q.px(94, 12, null); q.px(90, 15, null);
    q.px(83, 8, '#f3d27a'); q.rect(82, 9, 3, 1, '#f3d27a'); q.px(83, 10, '#d9a94e');
  });
  // snow on the rail, on the lee side of things, and the ice that has crept up the planks
  for (let x = 36; x < 110; x++) { const d = Math.round(1.4 + Math.sin(x * 0.55) + Math.sin(x * 0.21) * 0.8), y = Math.floor(far(x)); if (x > 67 && x < 77) continue; for (let k = 0; k < d; k++) p.px(x, y + k - 1, k === 0 ? SNOW.hi : SNOW.dark); }
  for (let x = 1; x < 96; x++) { if (x > 30 && x < 50) continue; const d = Math.round(1 + Math.sin(x * 0.4 + 1) * 1.2), y = Math.floor(near(x)); for (let k = 0; k < d; k++) p.px(x, y + k - 1, k === 0 ? SNOW.hi : SNOW.dark); }
  drift(p, 77, 93, 37, 4, 0.3); drift(p, 44, 62, 33, 3.4, 0.6); drift(p, 55, 66, 60, 2.6, 0.4); drift(p, 36, 43, 33, 2.4, 0.4);
  for (const [x, l] of [[9, 4], [12, 2], [21, 5], [25, 3], [54, 4], [57, 6], [62, 3], [69, 5], [73, 3]] as const) { const y = Math.round(near(x)) + 2; p.rect(x, y, 1, l, ICE.light); p.px(x, y + l, ICE.dark); }
  // plates of ice pushed up along the side
  piece(p, ICE.ink, (q) => {
    for (const [x, y, w, h, l] of [[1, 80, 13, 8, -2], [15, 80, 12, 5, 2], [52, 80, 11, 6, 2], [62, 80, 14, 10, 4], [77, 80, 11, 13, 5], [88, 72, 7, 14, 4]] as const) {
      q.poly([x, y, x + l + 1, y - h, x + w * 0.62 + l, y - h + 2, x + w, y], ICE.base);
      q.poly([x + w * 0.42, y, x + l + w * 0.36, y - h, x + w * 0.62 + l, y - h + 2, x + w, y], ICE.dark);
      q.line(x + 1, y - 1, x + l + 1, y - h + 1, ICE.hi); q.line(x + l + 1, y - h, x + Math.round(w * 0.5) + l, y - h + 1, ICE.hi);
    }
  });
  drift(p, 0, 31, 80, 4, 0.5); drift(p, 50, 96, 80, 3.4, 0.4);
};

// ---------------------------------------------------------------- E1: the whale
// It lies on its side: the spine along the cliff, and from it the ribs arch over the lane to the south.
interface Rib { x: number; to?: number; foot?: number; bulge: number; r: number; high: number; from?: number; end?: number }
/** The ribs: root on the spine at x, foot in the snow at `to`; `end`/`from` (0..1 of the way) where one has broken off. */
const RIBS: readonly Rib[] = [
  { x: 14, to: 25, foot: 105, bulge: 21, r: 2.5, high: 12, from: 0.5 },
  { x: 53, to: 57, foot: 108, bulge: 20, r: 2.8, high: 14 }, { x: 70, bulge: 19, r: 2.6, high: 13, end: 0.4 }, { x: 86, to: 89, foot: 103, bulge: 18, r: 2.5, high: 13 },
  { x: 102, bulge: 15, r: 2.2, high: 10, end: 0.24 }, { x: 132, to: 135, foot: 107, bulge: 16, r: 2.1, high: 11 }, { x: 147, bulge: 11, r: 1.8, high: 8, end: 0.2 },
];
const SPINE = 42, FOOT = 109;
const ribLine = (k: Rib): [number, number, number][] => {
  const x = k.x, t = k.to ?? k.x + 2, b = k.bulge, r = k.r, w = x + b, foot = k.foot ?? FOOT;
  const all = spline([[x, SPINE - 1, r * 1.1], [x + b * 0.3, SPINE - k.high * 0.92, r * 1.05], [x + b * 0.72, SPINE - k.high * 0.8, r], [w, SPINE + 5, r * 0.95], [w + 2, SPINE + 24, r * 0.9], [t + (w - t) * 0.72 + 1, SPINE + 48, r * 0.82], [t, foot, r * 0.8]]);
  return all.slice(Math.floor((k.from ?? 0) * all.length), Math.ceil((k.end ?? 1) * all.length));
};
PICTURES.ribs = (p) => {
  // (over the snow the root lies behind the spine: that end belongs to the picture below)
  for (const below of [false, true]) for (const k of [...RIBS].reverse()) {
    const q = new Pix(p.w, p.h), line = ribLine(k);
    tube(q, below && !k.from ? line.slice(16) : line, BONE);
    // a break is jagged and dark inside
    for (const [on, e] of [[k.end, line[line.length - 1]!], [k.from, line[0]!]] as const) if (on) { const x = Math.round(e[0]), y = Math.round(e[1]); q.px(x, y, BONE.deep); q.px(x - 1, y, BONE.dark); q.px(x + 1, y + (k.from ? -1 : 1), BONE.deep); }
    q.outline(BONE.ink);
    q.d.forEach((c, i) => { if (c != null && Math.floor(i / p.w) >= 32 === below) p.d[i] = c; });
  }
  for (const k of RIBS) if (k.to !== undefined) sunk(p, k);
};
/** Where a rib goes into the ground: a little snow has blown up round it. */
const sunk = (p: Pix, k: Rib): void => { const y = (k.foot ?? FOOT) + 3; drift(p, k.to! - 6, k.to! + 7, y, 6, 0.42); for (let x = k.to! + 1; x < k.to! + 8; x++) p.px(x, y, SHADE2); };
PICTURES.whale = (p) => {
  // the shade of a rib begins at its foot and draws away from it, the higher the farther; at the spine it is under the bone again
  for (const k of RIBS) {
    const foot = k.foot ?? FOOT, all = foot - SPINE;
    for (const [x, y, r] of ribLine(k)) {
      const up = foot - y;
      if (y < SPINE + 6 || (k.to === undefined && up < 0)) continue;
      const far = k.from ? up : up * (1 - (up / all) ** 2) * 1.15;
      for (let i = 0; i < Math.round(r * 1.6); i++) p.px(Math.round(x - r * 0.4 + far * 0.24) + i, Math.round(y + far * 0.1), SHADE);
    }
  }
  for (const k of RIBS) if (!k.from) piece(p, BONE.ink, (q) => tube(q, ribLine(k).slice(0, 34), BONE));
  // the spine, one drum after the other, smaller towards the tail; one is missing
  let x = 45;
  for (let n = 0; x < 158; n++) {
    const s = 1 - (x - 45) / 260, w = Math.round(11 * s), h = Math.round(9 * s);
    if (x < 110 || x > 129) {
      for (let i = 0; i < w + 3; i++) { p.px(x + i + 1, SPINE + 5, SHADE); p.px(x + i + 2, SPINE + 6, SHADE2); }
      piece(p, BONE.ink, (q) => {
        // a drum with a waist, and the stub of a spur on it
        q.rect(Math.round(x + w * 0.35), Math.round(SPINE - h * 0.8), Math.max(2, Math.round(w * 0.28)), 3, BONE.base);
        for (let i = 0; i < w; i++) { const e = h * (0.5 + 0.1 * Math.cos((i / (w - 1)) * Math.PI * 2)) - (i === 0 || i === w - 1 ? 1 : 0); q.rect(x + i, Math.round(SPINE - e), 1, Math.round(e * 2), BONE.base); }
        q.map((a, b, c) => (c !== BONE.base || b < SPINE - h * 0.6 ? undefined : a - x < w * 0.3 && b < SPINE + 1 ? BONE.hi : b < SPINE - 1 ? BONE.light : a - x > w * 0.75 || b > SPINE + h * 0.28 ? BONE.dark : undefined));
      });
      p.px(Math.round(x + w * 0.62), SPINE - 1, BONE.deep);
    }
    x += w + 1;
  }
  // the feet, and snow that has drifted against the bones
  for (const k of RIBS) {
    if (k.to !== undefined) { piece(p, BONE.ink, (q) => tube(q, ribLine(k).slice(-34), BONE)); sunk(p, k); }
  }
  for (const [a, b, h] of [[46, 62, 4], [66, 80, 3], [82, 96, 4], [97, 109, 3], [129, 145, 4], [146, 159, 3]] as const) drift(p, a, b, SPINE + 6, h, 0.45);
  // a stump that broke short, and the piece that lies beside it
  piece(p, BONE.ink, (q) => tube(q, [[121, 109, 2.2], [120, 101, 2]], BONE)); p.px(119, 99, BONE.light); p.px(121, 99, BONE.deep); p.px(120, 100, BONE.deep); drift(p, 114, 127, 112, 4, 0.4);
  piece(p, BONE.ink, (q) => tube(q, [[98, 107, 1.4], [103, 103, 2], [109, 103.4, 1.9]], BONE)); drift(p, 96, 107, 111, 2.6, 0.5);
};

// ---------------------------------------------------------------- F1: the glacier's cracks
/** A crack in ice: wide and dark where it starts, a hair at its end, one lit edge. [x, y, half width] */
function crack(p: Pix, pts: readonly (readonly [number, number, number])[]): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0, a] = pts[i]!, [x1, y1, b] = pts[i + 1]!, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t), w = Math.max(1, Math.round((a + (b - a) * t) * 2)), flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
      for (let j = -1; j <= w; j++) { const c = j < 0 ? '#8dbdd6' : j === w ? ICE.hi : j === 0 ? '#2f628c' : '#4a86ad'; const X = flat ? x : x + j, Y = flat ? y + j : y; if (j >= 0 && j < w) p.px(X, Y, c); else if (w > 1 && p.get(X, Y) == null) p.px(X, Y, c); else if (j === w && p.get(X, Y) == null) p.px(X, Y, c); }
    }
  }
}
PICTURES.crackn = (p) => {
  // from under the ice front down into the lake
  crack(p, [[21, 6, 1.6], [18, 13, 1.4], [23, 21, 1.3], [20, 29, 1], [25, 37, 0.8], [23, 46, 0.5], [27, 55, 0.4]]);
  crack(p, [[23, 21, 0.9], [31, 24, 0.7], [37, 31, 0.5], [44, 33, 0.4]]);
  crack(p, [[20, 29, 0.7], [12, 34, 0.6], [8, 41, 0.4]]);
  crack(p, [[25, 37, 0.5], [32, 42, 0.4], [34, 48, 0.4]]);
};
PICTURES.cracks = (p) => {
  // widest in the open; both ends run out to a hair before they reach a shore
  crack(p, [[39, 42, 0.4], [36, 37, 0.7], [37, 33, 1.1], [30, 28, 1.2], [27, 20, 0.8], [18, 15, 0.5], [15, 7, 0.4]]);
  crack(p, [[30, 28, 0.8], [24, 34, 0.6], [16, 35, 0.5], [10, 39, 0.4]]);
  crack(p, [[30, 28, 0.6], [36, 22, 0.5], [36, 14, 0.4]]);
};
/** What marks a place to stop on: a hazel rod with a red rag, stuck in the snow. */
PICTURES.rod = (p) => {
  for (const [x, y] of [[4, 12], [7, 13], [3, 9], [12, 13]] as const) { p.rect(x, y, 2, 1, SNOW.deep); p.px(x, y + 1, SNOW.hi); }
  p.line(10, 12, 14, 14, SHADE);
  piece(p, '#4a2f2a', (q) => { q.rect(9, 1, 1, 11, WOOD.light); q.px(9, 1, WOOD.hi); q.rect(10, 2, 4, 3, '#c4493e'); q.rect(10, 2, 3, 1, '#ea8375'); q.px(13, 5, '#c4493e'); q.px(12, 4, '#9c3536'); });
  drift(p, 6, 13, 14, 2, 0.4);
};

// ---------------------------------------------------------------- G1: the cabin in the drift
// One roof under one load of snow. Its middle has fallen in; the ridge is broken through where he climbs in.
PICTURES.digcabin = (p) => {
  const L = 14, R = 108, EDGE = '#4d6a88'; // the two gables
  // the hole: its edge in broken boards; left and right of it the roof still lies
  const west = [29, 28, 30, 27, 29, 31, 28, 27, 30, 29, 27], east = [97, 99, 98, 101, 98, 97, 100, 99, 97, 100, 98];
  const top = (x: number): number => (x > 47 && x < 65 ? -9 : 10 + [0, 1, 2, 0, -1, 1, 2, 1, 0, -1][Math.floor(x / 4) % 10]!);
  const hole = (x: number, y: number): boolean => x >= west[Math.floor(y / 4.5)]! && x < east[Math.floor(y / 4.5)]! && y > top(x) && y < 49;
  piece(p, null, (q) => {
    for (let y = 0; y < 50; y++) for (let x = L; x < R; x++) {
      if (hole(x, y)) continue;
      // the far slope lies in shade behind the ridge; the near one carries its snow in long low folds down to a rounded eave
      const ridge = 6 + Math.round(Math.sin(x * 0.13) * 0.6), fold = Math.sin(x * 0.075 + y * 0.21) + Math.sin(x * 0.19 - y * 0.13) * 0.45, low = 45 + Math.round(Math.sin(x * 0.21) * 1.1);
      let c = y < ridge ? (y < 2 ? SNOW.dark : SNOW.deep) : y === ridge ? SNOW.hi : y < ridge + 2 ? SNOW.light : fold > 0.75 ? SNOW.light : fold > 0.62 ? SNOW.hi : SNOW.base;
      if (y >= low) c = y === low ? SNOW.hi : y < low + 2 ? SNOW.light : y > 47 ? SNOW.deep : SNOW.dark;
      if (x > R - 5 && y >= ridge) c = x > R - 3 ? SNOW.deep : SNOW.dark; else if (x < L + 3 && y >= ridge) c = x < L + 2 ? SNOW.hi : SNOW.light;
      if (y < 2 && (x < L + 2 - y || x > R - 3 + y)) continue;
      q.px(x, y, c);
    }
    // the broken edge: thickness of the snow, then boards, then the dark under the roof
    const src = q.d.slice(), was = (x: number, y: number): boolean => src[y * q.w + x] != null;
    for (let y = 0; y < 49; y++) for (let x = L; x < R; x++) {
      if (was(x, y)) continue;
      if (was(x, y - 1) || was(x, y - 2)) q.px(x, y, SNOW.deep);
      else if (was(x, y - 3) || was(x, y - 4)) q.px(x, y, x % 7 === 0 ? WOOD.deep : was(x, y - 3) ? WOOD.light : WOOD.dark);
      else if (was(x - 1, y)) q.px(x, y, SNOW.deep); else if (was(x - 2, y) || was(x - 3, y)) q.px(x, y, y % 5 === 0 ? WOOD.deep : was(x - 2, y) ? WOOD.light : WOOD.dark);
      else if (was(x + 1, y)) q.px(x, y, WOOD.dark);
      else if (y < 16 && (x < 48 || x > 64)) q.px(x, y, y > 14 ? '#2a1f22' : (y & 3) === 2 ? '#3b2a28' : '#4c362f'); // the back wall, in the dark
    }
    // two rafters that still reach over the edge
    for (const [x, l] of [[36, 6], [73, 5], [90, 4]] as const) { q.rect(x, 11, 3, l, WOOD.base); q.rect(x, 11, 1, l, WOOD.hi); q.rect(x + 2, 11, 1, l, WOOD.deep); q.px(x, 11 + l, WOOD.light); }
  });
  // the way in: snow has slid through the gap and lies as a ramp
  for (let y = 0; y < 16; y++) for (let x = 47; x < 65; x++) {
    const side = Math.min(x - 47, 64 - x);
    p.px(x, y, side < 2 ? (x < 56 ? WOOD.light : WOOD.dark) : side < 3 ? '#3a2a28' : y > 13 ? SNOW.deep : y > 9 ? SNOW.dark : y > 5 ? SNOW.base : SNOW.light);
  }
  for (const [x, y, w] of [[51, 4, 5], [55, 8, 6], [52, 11, 5]] as const) p.rect(x, y, w, 1, SNOW.hi);
  piece(p, WOOD.ink, (q) => { q.poly([47, 3, 49, 2, 51, 4, 50, 8, 47, 11], WOOD.base); q.rect(47, 3, 1, 7, WOOD.hi); q.poly([61, 4, 63, 2, 65, 3, 65, 13, 63, 9], WOOD.dark); });
  for (const x of [47, 61]) { p.rect(x, 2, 4, 1, SNOW.hi); p.rect(x, 3, 3, 1, SNOW.base); }
  // chimney
  p.poly([91, 13, 96, 10, 97, 15, 92, 16], SNOW.dark);
  piece(p, '#3a1f22', (q) => {
    q.rect(81, 3, 10, 11, '#9a5242'); for (let y = 5; y < 14; y += 3) { q.rect(81, y, 10, 1, '#6e3632'); q.rect(81 + (y % 2) * 3 + 2, y - 2, 1, 2, '#6e3632'); q.rect(87 - (y % 2) * 2, y - 2, 1, 2, '#6e3632'); }
    q.rect(81, 3, 2, 11, '#bd705a'); q.rect(89, 3, 2, 11, '#7a3f3a'); q.rect(80, 1, 12, 3, SNOW.light); q.rect(80, 1, 12, 1, SNOW.hi); q.rect(80, 3, 12, 1, SNOW.dark); q.rect(83, 1, 6, 2, '#2a1c20');
  });
  // the outline of the roof
  for (let y = 2; y < 49; y++) { p.px(L - 1, y, EDGE); p.px(R, y, EDGE); }
  for (let x = L + 2; x < R - 2; x++) if (x < 47 || x > 64) p.px(x, 0, EDGE);
  p.px(L, 1, EDGE); p.px(R - 1, 1, EDGE); p.px(L + 1, 1, EDGE); p.px(R - 2, 1, EDGE);
  for (let y = 5; y < 64; y++) { p.px(R + (y < 49 ? 1 : -1), y, y < 49 ? SHADE : EDGE); for (let x = R + (y < 49 ? 2 : 0); x < R + 4; x++) p.px(x, y, SHADE); }
  // the front: logs, two lit windows, the door dug free
  for (let y = 49; y < 64; y++) for (let x = L + 2; x < R - 2; x++) { const k = (y - 49) % 5; p.px(x, y, y === 49 ? WOOD.ink : k === 1 ? WOOD.light : k === 0 ? WOOD.deep : k === 4 ? WOOD.dark : WOOD.base); }
  p.rect(L + 1, 49, 1, 15, WOOD.ink); p.rect(R - 1, 49, 1, 15, null); p.rect(R - 2, 49, 1, 15, WOOD.ink); for (let x = R - 1; x < R + 3; x++) p.rect(x, 49, 1, 15, SHADE);
  for (const x of [L + 2, R - 6]) for (let y = 50; y < 64; y += 5) { p.rect(x, y, 3, 4, WOOD.light); p.px(x + 1, y + 1, WOOD.dark); p.rect(x, y + 3, 3, 1, WOOD.dark); }
  for (const x of [34, 74]) { p.rect(x, 51, 11, 9, WOOD.ink); p.rect(x + 1, 52, 9, 7, WOOD.dark); p.rect(x + 2, 52, 7, 6, '#f0b25a'); p.rect(x + 2, 52, 4, 3, '#fbe08a'); p.rect(x + 5, 52, 1, 6, WOOD.deep); p.rect(x + 2, 55, 7, 1, WOOD.deep); p.rect(x, 59, 11, 1, SNOW.hi); p.rect(x, 60, 11, 1, SNOW.dark); }
  p.rect(49, 49, 14, 15, WOOD.ink); p.rect(50, 50, 12, 14, '#1c161f'); p.rect(50, 50, 1, 14, WOOD.base); p.rect(61, 50, 1, 14, WOOD.dark); p.rect(50, 50, 12, 1, WOOD.dark);
  // icicles along the eave
  for (const [x, l] of [[20, 3], [23, 5], [28, 2], [46, 3], [66, 5], [69, 3], [71, 2], [87, 3], [91, 6], [95, 3], [103, 4]] as const) { p.rect(x, 50, 1, l, ICE.light); p.px(x, 50 + l, ICE.dark); }
  // snow at its foot, cut away in front of the door
  for (let x = L; x < R - 1; x++) {
    const a = Math.abs(x - 55.5), h = a < 7 ? 1 : Math.round(3 + Math.min(3, (a - 7) * 0.5) * (0.75 + 0.35 * Math.sin(x * 0.31)) - (Math.abs(x - 39) < 5 || Math.abs(x - 79) < 5 ? 2 : 0));
    for (let k = 0; k < h; k++) p.px(x, 63 - k, a < 7 ? SNOW.dark : k === h - 1 ? SNOW.hi : k === 0 ? SNOW.dark : a < 9 && x > 55 ? SNOW.hi : a < 9 ? SNOW.deep : SNOW.light);
  }
  // the drift that leans on the west gable: a low round heap, lit from the upper left, its shaded side towards the wall
  {
    const crest = curve([[0, 52], [3, 46], [8, 40], [14, 36], [19, 35], [25, 38], [30, 45], [33, 54]]), foot = curve([[0, 53], [8, 57], [18, 58], [27, 57], [33, 54]]);
    for (let x = 0; x < 33; x++) for (let y = Math.round(crest(x)); y <= foot(x); y++) {
      const a = y - Math.round(crest(x)), low = foot(x) - y, turn = x - 21 + (y - 36) * 0.25 + Math.sin(y * 0.5) * 0.8;
      let c = turn > 5 ? SNOW.dark : turn > 0 || low < 5 + Math.sin(x * 0.4) * 1.2 ? SNOW.base : SNOW.light;
      if (low < 2) c = SNOW.dark;
      if (a === 0) c = turn < 4 ? SNOW.hi : EDGE_SOFT; else if (a === 1 && turn < -2) c = SNOW.hi;
      if (low < 1) c = SNOW.deep;
      p.px(x, y, c);
    }
    for (const [x, y, n] of [[6, 46, 5], [12, 42, 4]] as const) p.rect(x, y, n, 1, SNOW.hi);
  }
};
const EDGE_SOFT = '#8fb4cb';

// ---------------------------------------------------------------- J1: what lies under the cornice
// Straight down, a long way: woods and a river in the haze, a village no bigger than crumbs, and between
// him and them the backs of the clouds. Along the borders of the screen the clouds close.
PICTURES.abyss = (p) => {
  const w = (x: number, y: number, s: number, q: number): number => { const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (m: number, n: number): number => hash(i + m, j + n, q); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; };
  const river = curve([[-10, 34], [20, 46], [44, 74], [60, 96], [72, 110], [96, 118], [140, 124], [170, 112]]);
  const HAZE = '#b4d3e0';
  // far below: meadows and fields, woods, a river, a village; all of it pale with distance
  for (let y = 0; y < 144; y++) for (let x = 0; x < 160; x++) {
    const wood = (a: number, b: number): boolean => w(a, b, 19, 521) * 0.6 + w(a, b, 5, 522) * 0.4 > 0.58;
    const u = x + y * 0.4, v = y - x * 0.25, fx = Math.floor(u / 13), fy = Math.floor(v / 9), n = hash(fx, fy, 525), r = y - river(x);
    let c = w(x + 40, y, 34, 523) > 0.52 && n > 0.3 ? (n > 0.8 ? '#c9c78e' : n > 0.55 ? '#a3bf86' : '#b3c990') : '#92b588';
    if (wood(x, y)) c = !wood(x, y - 1) ? '#7da482' : !wood(x, y + 2) ? '#577f70' : (x + y * 2) % 5 === 0 ? '#7da482' : '#688f78';
    if (Math.abs(r) < 2.2) c = r < -1 ? '#6d9fbc' : '#a5d2e6'; else if (r >= 2.2 && r < 3.2) c = '#b8cf9c';
    p.px(x, y, mix(c, HAZE, 0.38));
  }
  for (const [x, y] of [[27, 72], [32, 74], [24, 76], [30, 79], [36, 78], [84, 98], [89, 100], [82, 103]] as const) { p.rect(x, y, 3, 1, '#cf9f8f'); p.rect(x, y + 1, 3, 1, '#e6ddd0'); p.px(x + 3, y + 1, '#7f9f98'); }
  // banks of cloud between him and the land, each heaped up from round billows
  const banks: readonly (readonly [number, number, number])[] = [[18, 10, 24], [70, 7, 20], [122, 9, 27], [152, 34, 14], [44, 33, 15], [84, 40, 17], [4, 62, 12], [10, 128, 24], [62, 138, 20], [152, 84, 13], [153, 128, 13], [92, 128, 11]];
  const puffs = banks.flatMap(([cx, cy, r], k) => Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * 2 - 1, q = 1 - t * t; return [cx + t * r, cy - q * r * 0.12 + (hash(i, k, 531) - 0.5) * 3, r * (0.13 + q * 0.17 + hash(i, k, 532) * 0.07)] as const; }));
  const cloud = (x: number, y: number): number => { let d = -9; for (const [cx, cy, r] of puffs) d = Math.max(d, r - Math.hypot(x - cx, (y - cy) * 1.35)); return d; };
  for (let y = 0; y < 144; y++) for (let x = 0; x < 160; x++) {
    const k = cloud(x, y);
    if (k <= 0) { if (cloud(x - 5, y - 7) > 0) p.px(x, y, mix(p.get(x, y)!, '#6f9ab4', 0.3)); continue; }
    const lit = cloud(x - 2, y - 3), under = cloud(x + 1, y + 3);
    p.px(x, y, lit <= 0 ? '#f6fbfc' : under <= 0 ? '#bcd3e1' : lit < 2 ? '#e8f2f6' : under < 2 ? '#cbdeea' : '#dbe9f1');
  }
};

// ---------------------------------------------------------------- D2: the sheepfold
/** Field stones laid dry: rows of uneven stones, each with its own light. */
function laid(q: Pix, x0: number, y0: number, w: number, h: number, seed: number, s: Tone = FIELD): void {
  for (let r = 0, y = y0; y < y0 + h; r++) {
    const rh = Math.min(y0 + h - y, 3 + Math.round(hash(r, seed, 541)));
    for (let k = 0, x = x0; x < x0 + w; k++) {
      let sw = 4 + Math.floor(hash(k, r + seed * 7, 542) * 4);
      if (x + sw > x0 + w - 3) sw = x0 + w - x;
      const t = hash(k, r + seed * 5, 543), body = t < 0.3 ? s.dark : t > 0.72 ? s.light : s.base;
      q.rect(x, y, sw, rh, body); q.rect(x, y, sw - 1, 1, t < 0.3 ? s.base : s.hi); q.rect(x + sw - 1, y, 1, rh, s.deep); q.rect(x, y + rh - 1, sw, 1, s.deep);
      x += sw;
    }
    y += rh;
  }
}
/** Stones that have come down: small, low, half in the snow. */
function rubble(p: Pix, list: readonly Pt[], seed: number): void {
  list.forEach(([x, y], i) => {
    const w = 4 + Math.floor(hash(i, seed, 545) * 3), h = 3 + Math.floor(hash(i, seed, 546) * 2);
    p.rect(x + 1, y + h, w, 1, SHADE);
    piece(p, FIELD.ink, (q) => { q.rect(x, y, w, h, FIELD.base); q.rect(x, y, w - 1, 1, FIELD.hi); q.rect(x + w - 1, y + 1, 1, h - 1, FIELD.deep); q.rect(x, y + h - 1, w, 1, FIELD.dark); if (i % 2) { q.rect(x, y - 1, w - 2, 1, SNOW.hi); q.rect(x, y, w - 1, 1, SNOW.light); } });
    p.rect(x - 1, y + h, w - 1, 1, SNOW.hi);
  });
}
PICTURES.fold = (p) => {
  const cap = (q: Pix, x0: number, x1: number, y: number, d: number, seed: number): void => { for (let x = x0; x < x1; x++) { const h = Math.round(d + Math.sin(x * 0.7 + seed) * 0.9 + Math.sin(x * 0.29 + seed) * 0.9); for (let k = 0; k < h; k++) q.px(x, y + k, k === 0 ? SNOW.hi : k >= h - 1 ? SNOW.dark : SNOW.light); } };
  // north wall
  piece(p, FIELD.ink, (q) => { laid(q, 14, 5, 52, 10, 1); q.rect(14, 5, 1, 3, null); q.rect(65, 5, 1, 4, null); cap(q, 14, 66, 3, 4, 1); });
  // west and east wall, seen from above: the crown of the wall in snow, stones along both edges, a front at the south end
  for (const [x, seed] of [[2, 2], [67, 3]] as const) piece(p, FIELD.ink, (q) => {
    laid(q, x, 18, 11, 45, seed);
    for (let y = 17; y < 55; y++) { const a = Math.round(1.6 + Math.sin(y * 0.5 + seed) * 1.1), b = Math.round(9 + Math.sin(y * 0.43 + seed * 2) * 1.1); for (let i = a; i < b; i++) q.px(x + i, y, i === a || y === 17 ? SNOW.hi : i > b - 2 ? SNOW.dark : y % 13 === seed * 3 && i > 3 ? SNOW.base : SNOW.light); }
    q.rect(x, 18, 1, 1, null); q.rect(x + 10, 18, 1, 1, null); q.rect(x + 1, 55, 9, 1, SNOW.deep);
  });
  // south wall, with the gap for the gate
  for (const [x, w, seed] of [[15, 16, 4], [49, 16, 5]] as const) piece(p, FIELD.ink, (q) => { laid(q, x, 68, w, 11, seed); cap(q, x, x + w, 66, 4, seed); });
  // the corners have fallen out
  rubble(p, [[8, 10], [3, 13], [9, 3]], 1); rubble(p, [[67, 11], [73, 7]], 2); rubble(p, [[4, 67], [10, 71], [2, 73]], 3); rubble(p, [[66, 73], [72, 68]], 4);
  drift(p, 18, 40, 16, 2.6, 0.3); drift(p, 14, 31, 80, 2.4, 0.6); drift(p, 50, 66, 80, 2.4, 0.3); drift(p, 1, 13, 64, 2.6, 0.5); drift(p, 66, 78, 64, 2.4, 0.3);
};

// ---------------------------------------------------------------- sledges
/** Two of them, stood on end against the rock where the run begins. */
PICTURES.sledges = (p) => {
  p.poly([4, 24, 30, 24, 32, 31, 6, 31], SHADE);
  const sledge = (q: Pix, x: number, y: number): void => {
    // the bed from above with its slats, the edge, the posts, the runner with its nose turned up
    q.poly([x + 4, y, x + 26, y, x + 28, y + 6, x + 3, y + 6], WOOD.deep);
    for (let i = 0; i < 6; i++) { q.rect(x + 4 + i * 4, y, 3, 6, WOOD.base); q.rect(x + 4 + i * 4, y, 1, 6, WOOD.light); }
    q.rect(x + 3, y + 5, 25, 2, WOOD.light); q.rect(x + 3, y + 6, 25, 1, WOOD.dark);
    for (const i of [6, 15, 24]) { q.rect(x + i, y + 7, 2, 2, WOOD.dark); q.px(x + i, y + 7, WOOD.base); }
    q.rect(x + 3, y + 9, 25, 1, WOOD.base); q.rect(x + 3, y + 10, 25, 1, '#cfd6de'); q.rect(x + 1, y + 7, 2, 3, WOOD.base); q.rect(x, y + 3, 2, 5, WOOD.light); q.rect(x, y + 3, 3, 1, WOOD.hi);
  };
  piece(p, WOOD.ink, (q) => sledge(q, 2, 19));
  piece(p, WOOD.ink, (q) => sledge(q, 1, 8));
  // the drawing rope laid together on top, and what has snowed on it since
  piece(p, '#4a2a22', (q) => { q.ell(12, 10.5, 4, 2, '#c4493e'); q.ell(12, 10.5, 2, 0.8, '#5a1f2a'); q.line(9, 9, 13, 8, '#ea8375'); q.line(16, 11, 19, 13, '#c4493e'); });
  p.rect(20, 8, 7, 1, SNOW.hi); p.rect(21, 9, 7, 1, SNOW.light); p.rect(22, 10, 5, 1, SNOW.dark); p.rect(1, 10, 3, 1, SNOW.hi);
};
/** Bottom up at the end of its track: two runners in the air, the slats under them, the load gone. */
PICTURES.wreckedsledge = (p) => {
  p.poly([5, 26, 28, 22, 32, 26, 30, 31, 8, 31], SHADE);
  piece(p, WOOD.ink, (q) => {
    // the bed, a little askew; between the slats one sees the dark
    for (let x = 6; x < 30; x++) { const y = Math.round(12 + (x - 6) * -0.12); q.rect(x, y, 1, 13, (x - 6) % 5 < 3 ? WOOD.dark : WOOD.ink); if ((x - 6) % 5 === 0) q.rect(x, y, 1, 13, WOOD.base); }
    // posts and runners, iron on their soles, both noses curled down to the west
    for (const [y0, tone] of [[9, WOOD], [20, WOOD]] as const) {
      for (const x of [11, 19, 27]) { const y = Math.round(y0 - (x - 6) * 0.12); q.rect(x, y + 2, 2, 4, tone.base); q.px(x, y + 2, tone.light); }
      tube(q, [[30, y0 - 3, 1.5], [18, y0 - 1.4, 1.5], [8, y0, 1.5], [3, y0 + 2, 1.4], [2, y0 + 5, 1.1], [4, y0 + 7, 0.8]], tone);
      for (let x = 7; x < 30; x++) q.px(x, Math.round(y0 - 1.4 - (x - 6) * 0.12), x % 6 === 2 ? '#ffffff' : '#cfd6de');
    }
  });
  // it has ploughed up the snow in front of it
  drift(p, 0, 13, 31, 6, 0.6); drift(p, 9, 31, 32, 3, 0.3);
  for (const [x, y] of [[2, 16], [0, 21], [6, 7]] as const) { p.rect(x, y, 2, 2, SNOW.hi); p.px(x + 1, y + 1, SNOW.deep); }
};
/** Two blocks of lake ice lashed on, runners in the snow; it is pulled to the west. Its upper row hangs above the ground. */
PICTURES.icesledge = (p) => {
  p.poly([8, 29, 31, 27, 32, 32, 6, 32], SHADE);
  piece(p, WOOD.ink, (q) => {
    // the bed from above, slats across
    q.poly([4, 21, 28, 21, 30, 27, 3, 27], WOOD.dark); for (let x = 5; x < 29; x += 4) { q.poly([x, 21, x + 3, 21, x + 3, 27, x, 27], WOOD.base); q.rect(x, 21, 1, 6, WOOD.light); }
    q.rect(3, 26, 27, 2, WOOD.light); q.rect(3, 27, 27, 1, WOOD.dark);
    for (const x of [7, 16, 26]) { q.rect(x, 28, 2, 2, WOOD.dark); q.px(x, 28, WOOD.base); }
    q.rect(4, 30, 26, 1, WOOD.base); q.rect(4, 31, 26, 1, '#cfd6de'); q.rect(2, 28, 2, 3, WOOD.base); q.rect(1, 25, 2, 4, WOOD.light); q.rect(1, 24, 3, 1, WOOD.hi);
  });
  piece(p, ICE.ink, (q) => { block(q, 7, 12, 10, 12, 4); });
  piece(p, ICE.ink, (q) => { block(q, 18, 13, 9, 11, 4); });
  for (const x of [11, 22]) { p.rect(x, x < 15 ? 12 : 13, 1, 12, '#c9a878'); p.px(x, 26, '#c9a878'); p.px(x + 1, x < 15 ? 13 : 14, '#8f6a42'); }
  // the rope it is drawn by
  p.line(1, 26, 0, 29, '#8f6a42');
};

// ---------------------------------------------------------------- F2: the ice cutters' lake
/** The edge of the ice round the fast water: tongues and broken plates reach over it, no side is straight. */
PICTURES.floebank = (p) => {
  const north = curve([[0, 13], [8, 9], [15, 3], [27, 5], [34, 2], [46, 7], [55, 3], [66, 5], [74, 2], [83, 8], [91, 13], [96, 16]]);
  const south = curve([[0, 21], [6, 26], [14, 29], [25, 27], [33, 30], [44, 25], [53, 29], [62, 28], [71, 24], [79, 26], [87, 20], [96, 14]]);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 96; x++) {
    const a = north(x) + Math.sin(x * 1.1) * 0.5 - y, b = y - south(x) + Math.sin(x * 0.9 + 2) * 0.5;
    if (a > 0) p.px(x, y, a < 1 ? ICE.dark : a < 2 ? ICE.light : a > 5 ? '#c9e6ef' : '#d8eef3');
    else if (a > -2) p.px(x, y, '#3b6f97'); else if (a > -3.4) p.px(x, y, '#2f5f8a');
    if (b > 0) p.px(x, y, b < 1 ? ICE.hi : b > 4 ? '#c9e6ef' : '#d8eef3');
  }
  // cracks that run back into the plate, and two pieces that have come away
  p.line(20, 0, 23, 5, ICE.dark); p.line(60, 0, 57, 4, ICE.dark); p.line(48, 27, 51, 31, ICE.dark); p.line(75, 25, 73, 31, ICE.dark);
};
/** Two holes sawn in the ice and the kerf round the next block; the saw stands ready beside it. */
PICTURES.sawn = (p) => {
  const hole = (x: number, y: number, w: number, h: number): void => {
    p.rect(x, y, w, h, '#2f628c'); p.rect(x, y, w, 3, ICE.dark); p.rect(x, y, w, 1, ICE.light); p.rect(x, y + 3, w, 1, '#24507a'); p.rect(x, y + 1, 1, h - 1, ICE.deep);
    p.rect(x + 2, y + h - 3, w - 5, 1, '#5c9cc0'); p.rect(x + w - 5, y + 6, 3, 1, '#5c9cc0');
    p.rect(x - 1, y + h, w + 2, 1, ICE.hi); p.rect(x + w, y - 1, 1, h + 1, ICE.hi); p.rect(x - 1, y - 1, w + 1, 1, '#a3cfe0'); p.rect(x - 1, y, 1, h, '#a3cfe0');
  };
  hole(3, 3, 11, 10); hole(34, 2, 13, 12);
  const kerf = (x0: number, y0: number, x1: number, y1: number): void => { p.line(x0, y0, x1, y1, '#4a86ad'); const v = x0 === x1; p.line(x0 + (v ? 1 : 0), y0 + (v ? 0 : 1), x1 + (v ? 1 : 0), y1 + (v ? 0 : 1), ICE.hi); };
  kerf(48, 2, 60, 2); kerf(48, 13, 60, 13); kerf(60, 2, 60, 13); p.px(61, 2, ICE.hi); p.px(61, 14, ICE.hi);
  // chips and scrapings
  for (const [x, y] of [[31, 5], [30, 10], [50, 15], [62, 5], [16, 11], [55, 0]] as const) { p.rect(x, y, 2, 1, ICE.hi); p.px(x + 1, y + 1, '#a3cfe0'); }
};
/** Something very long that stands still under the ice. No edge is sharp; the lines of the ice run over it. */
PICTURES.under = (p) => {
  const MID = 14, mid = (x: number): number => MID + Math.sin(x / 17) * 1.2;
  // flukes and flippers: strokes that run out to a point
  const limbs: [number, number, number][] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 20; i++) { const t = i / 20; limbs.push([60 + t * 14 + t * t * 2, mid(60) + s * (t * 7.5 + t * t * 2.5), 3 * (1 - t) ** 0.8]); }
    for (let i = 0; i <= 20; i++) { const t = i / 20; limbs.push([21 + t * 15, mid(21) + s * (5 + t * 6), 3.4 * (1 - t) ** 0.75]); }
  }
  const body = (x: number, y: number): number => {
    // the half width of the back along its length: a blunt head to the west, a thin stalk before the flukes
    const t = (x - 4) / 60, h = t < 0 || t > 1 ? 0 : 7.8 * Math.sin((Math.min(1, t * 2.6 + 0.1) * Math.PI) / 2) * (1 - Math.max(0, t - 0.3) ** 1.25 * 1.2);
    let d = h > 0 ? h - Math.abs(y - mid(x)) : -9;
    for (const [a, b, r] of limbs) d = Math.max(d, r - Math.hypot(x - a, y - b));
    return d;
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 80; x++) {
    const d = body(x + 0.5, y + 0.5) + Math.sin(x * 0.5 + y * 0.3) * 0.25;
    if (d > -1.3) p.px(x, y, d > 4.2 ? '#1d47739e' : d > 1.5 ? '#25558380' : d > 0 ? '#30669460' : '#30669430');
  }
  for (const [x, y, n] of [[13, 18, 6], [19, 19, 4], [36, 12, 7], [44, 20, 4], [51, 15, 5]] as const) for (let i = 0; i < n; i++) p.px(x + i, y - i, '#ffffffb0');
};
/** The east shore of the tarn: snow that has been blown out over the ice in tongues. */
PICTURES.shore = (p) => {
  const own = new Pix(16, 16);
  T.snow?.(own, 0, 0);
  const edge = curve([[0, 15], [6, 12], [12, 10.4], [18, 13], [23, 14.4], [29, 11], [34, 8.4], [40, 10.4], [44, 14], [48, 15.4]]);
  for (let y = 0; y < 48; y++) {
    const e = Math.round(edge(y) + Math.sin(y * 1.3) * 0.5);
    p.px(e - 2, y, '#a9d2e070'); p.px(e - 1, y, '#a9d2e0');
    for (let x = e; x < 16; x++) p.px(x, y, x === e ? SNOW.hi : own.get(x, y & 15));
  }
};
/** A shelf of ice with the stream coming out from under it. */
const iceMouth = (p: Pix, w: number, seed: number): void => {
  for (let x = 0; x < w; x++) {
    const t = (x + 0.5) / w, arch = Math.round(4.5 * Math.sin(t * Math.PI) ** 0.7), lip = 9 - Math.round(arch * 0.5) + Math.round(Math.sin(x * 0.8 + seed) * 0.7);
    const side = Math.min(x, w - 1 - x);
    for (let y = 0; y < 16; y++) {
      const wall = side < 2.4 - Math.max(0, y - 10) * 0.35;
      if (y < lip) p.px(x, y, y === lip - 1 ? ICE.deep : y > lip - 4 ? (y === lip - 4 + 1 ? ICE.hi : (x * 3 + seed) % 7 < 2 ? ICE.dark : ICE.base) : (x + y * 2 + seed) % 17 < 3 ? ICE.base : ICE.light);
      else if (wall) p.px(x, y, x < w / 2 ? ICE.base : ICE.deep);
      else if (y < lip + 4) p.px(x, y, '#12243a'); else if (y < lip + 6) p.px(x, y, '#1d3f60'); else if (y < lip + 7 && (x + seed) % 3) p.px(x, y, '#2f6289');
    }
    const drop = [0, 3, 1, 0, 2, 5, 0, 1, 4, 0, 2][(x + seed) % 11]!;
    if (side > 2) for (let k = 0; k < drop; k++) p.px(x, lip + k, k === drop - 1 ? ICE.dark : ICE.light);
  }
};
PICTURES.icemouth = (p) => iceMouth(p, 32, 3);
/** The spring in the village street: a small basin ringed with snowed-over stones; the water wells up in it and runs out to the south. */
PICTURES.icespring = (p) => {
  T.snow_path?.(p, 0, 0);
  const water = (x: number, y: number): number => (y < 8 ? 1 - Math.hypot((x - 8) / 5.6, (y - 8) / 4.6) : (5.6 + (y - 8) * 0.12 - Math.abs(x - 8)) / 5);
  for (let y = 2; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = water(x + 0.5, y + 0.5);
    if (d > 0) p.px(x, y, d < 0.16 ? (x < 8 || y < 7 ? '#24557d' : '#3b6f97') : d < 0.34 && y < 7 ? '#2f6289' : '#4a82ad');
    else if (d > -0.28 && y > 10) p.px(x, y, d > -0.14 ? SNOW.hi : SNOW.base);
  }
  // where it wells up: a ring and a glint; below it the first threads of the stream
  for (const [x, y, w] of [[6, 7, 4], [6, 10, 4]] as const) p.rect(x, y, w, 1, '#a9d6e8');
  for (const [x, y] of [[5, 8], [5, 9], [10, 8], [10, 9]] as const) p.px(x, y, '#75b8cd');
  p.px(7, 8, '#f0fbf6'); p.px(8, 8, '#f0fbf6');
  for (const [x, y, l] of [[5, 12, 3], [9, 13, 3], [7, 14, 2]] as const) p.rect(x, y, 1, l, '#75b8cd');
  for (const [x, y, rx, ry] of [[2.6, 5, 2.3, 1.9], [6, 2.6, 2.6, 1.9], [10.6, 2.8, 2.4, 1.9], [13.6, 5.4, 2, 2], [1.8, 9, 1.8, 1.9], [14.2, 9.4, 1.7, 1.9]] as const) piece(p, ROCK.ink, (q) => {
    q.ell(x, y, rx, ry, ROCK.base);
    q.map((a, b) => (b + 0.5 < y - 0.3 ? (b + 0.5 < y - 1 || a + 0.5 < x ? SNOW.hi : SNOW.light) : a + 0.5 > x + rx * 0.4 ? ROCK.deep : a + 0.5 < x - rx * 0.3 ? ROCK.light : undefined));
  });
};
/** Where a stream goes under the ice again: a closed plate with a worn edge, a few plates broken off it. */
const iceLid = (p: Pix, w: number, seed: number, bay = false): void => {
  for (let x = 0; x < w; x++) {
    const edge = bay ? Math.round(3 + 5 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - w / 2) / (w / 2)) ** 2))) : Math.round(5 + Math.sin(x * 0.42 + seed) * 1.5 + Math.sin(x * 0.17 + seed * 2) * 1.6 + (x < 3 ? x - 3 : x > w - 4 ? w - 4 - x : 0));
    for (let y = Math.max(0, edge); y < 16; y++) { const d = y - edge; p.px(x, y, d < 1 ? ICE.hi : d < 2 ? ICE.light : (x + d * 2 + seed) % 19 < 2 && d > 4 ? ICE.hi : d > 7 ? '#c9e6ef' : '#d8eef3'); }
    if (edge > 1) { p.px(x, edge - 1, '#24507a'); p.px(x, edge - 2, '#3b6f97'); }
  }
  for (let k = 0; k < w / 16; k++) { const x = k * 16 + 6 + Math.floor(hash(k, seed, 551) * 5); p.line(x, 8, x + 3, 11, ICE.dark); p.line(x + 3, 11, x + 1, 15, ICE.dark); p.line(x + 3, 11, x + 7, 12, ICE.dark); p.line(x + 1, 8, x + 4, 11, ICE.hi); }
};
PICTURES.icelid = (p) => iceLid(p, 48, 2);
PICTURES.icelet = (p) => iceLid(p, 16, 7, true);
/** The lid reaches the rock on both banks: its last pixels left and right, in the shade of the stone. */
PICTURES.lidends = (p) => {
  for (let y = 1; y < 16; y++) {
    if (y > 1) { p.px(14, y, y < 3 ? SNOW.hi : '#a9cbdd'); p.px(15, y, y < 4 ? SNOW.hi : '#c8e4ee'); }
    if (y > 1) { p.px(16, y, y < 4 ? SNOW.hi : '#c8e4ee'); if (y > 2) p.px(17, y, y < 4 ? SNOW.hi : '#c8e4ee'); if (y > 9) p.px(18, y, '#a9cbdd'); }
  }
};

// ---------------------------------------------------------------- G3: the ice store above the falls
PICTURES.icestore = (p) => {
  p.poly([60, 14, 64, 18, 64, 32, 8, 32], SHADE);
  // the dark at the back
  p.rect(5, 10, 54, 11, '#2f3f57'); for (let x = 5; x < 59; x += 6) p.rect(x, 10, 1, 11, '#23304a');
  // cut blocks in courses, straw between and over them
  const rows: readonly (readonly [number, number, number, number])[] = [[7, 12, 12, 7], [20, 12, 11, 7], [32, 12, 12, 7], [6, 19, 14, 10], [21, 19, 12, 10], [34, 19, 13, 10]];
  for (const [x, y, w, h] of rows) piece(p, ICE.ink, (q) => block(q, x, y, w, h, h < 8 ? 3 : 4));
  const S = ['#a08243', '#d9bd78', '#ead79c', '#c4a35c'];
  const straw = (x0: number, x1: number, y: number, n: number): void => { for (let i = 0; i < n; i++) { const x = x0 + Math.floor(hash(i, y, 561) * (x1 - x0)), l = 2 + Math.floor(hash(i, y, 562) * 3), d = hash(i, y, 563); p.line(x, y + Math.floor(d * 3), x + l, y + Math.floor(d * 3) + (d > 0.6 ? 1 : d < 0.3 ? -1 : 0), S[i % 4]!); } };
  straw(7, 44, 18, 30); straw(5, 48, 28, 20);
  // bales and the tongs at the open end
  piece(p, '#4a3820', (q) => { for (const [x, y, w, h] of [[48, 20, 11, 9], [49, 13, 9, 7]] as const) { q.rect(x, y, w, h, '#c4a35c'); q.rect(x, y, w, 2, '#ead79c'); q.rect(x, y + h - 2, w, 2, '#a08243'); q.rect(x + 3, y, 1, h, '#7a5f30'); q.rect(x + w - 4, y, 1, h, '#7a5f30'); for (let i = 0; i < 5; i++) q.px(x + 1 + ((i * 5) % (w - 2)), y + 3 + (i % 3) * 2, '#d9bd78'); } });
  // posts and a roof of boards under snow; before it the street goes on for a hand's breadth
  for (const x of [2, 59]) piece(p, WOOD.ink, (q) => { q.rect(x, 10, 3, 20, WOOD.base); q.rect(x, 10, 1, 20, WOOD.hi); q.rect(x + 2, 10, 1, 20, WOOD.dark); });
  piece(p, WOOD.ink, (q) => { q.rect(1, 10, 62, 3, WOOD.base); q.rect(1, 10, 62, 1, WOOD.light); q.rect(1, 12, 62, 1, WOOD.dark); });
  piece(p, '#4d6a88', (q) => { for (let x = 1; x < 63; x++) { const y0 = x < 3 || x > 60 ? 6 : 5, y1 = Math.round(10 + Math.sin(x * 0.45) * 0.8); for (let y = y0; y <= y1; y++) q.px(x, y, y === y0 ? SNOW.hi : y >= y1 - 1 ? SNOW.dark : (x + y * 2) % 21 < 4 ? SNOW.base : SNOW.light); } });
  for (const [x, l] of [[8, 3], [12, 2], [25, 4], [40, 2], [43, 4], [54, 3]] as const) { p.rect(x, 13, 1, l, ICE.light); p.px(x, 13 + l, ICE.dark); }
  drift(p, 0, 9, 32, 3, 0.5); drift(p, 55, 64, 32, 3, 0.5); drift(p, 18, 44, 32, 1.8, 0.4);
};

// ---------------------------------------------------------------- H3: the fire of Frostwick
PICTURES.bigfire = (p, f) => {
  // light on the bare earth, embers, a ring of stones, logs laid crosswise
  for (let y = 14; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot((x - 15.5) / 16, (y - 24) / 8); if (d < 1) p.px(x, y, d < 0.72 ? '#f1953e52' : '#f1953e28'); }
  const ring: readonly (readonly [number, number, number])[] = [[3, 21, 4], [2, 25, 4], [6, 28, 5], [12, 29, 5], [18, 29, 5], [24, 27, 4], [27, 23, 4], [25, 19, 4], [6, 18, 4]];
  for (const [x, y, w] of ring) piece(p, '#2b2028', (q) => { q.rect(x, y, w, 3, ROCK.deep); q.rect(x, y, w - 1, 1, y > 24 ? ROCK.light : ROCK.base); q.px(x + w - 1, y + 2, '#3a3642'); if (y > 24) q.rect(x + 1, y, w - 2, 1, '#f0b98a'); });
  p.ell(15.5, 24, 9, 3.6, '#7a2f22'); p.ell(15.5, 23.6, 6.5, 2.4, f % 2 ? '#f1953e' : '#e07a30');
  const log = (x0: number, y0: number, x1: number, y1: number): void => void piece(p, '#2a1712', (q) => {
    for (let i = 0; i <= 26; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / 26), y = Math.round(y0 + ((y1 - y0) * i) / 26), hot = i > 7 && i < 20; q.rect(x, y, 1, 4, hot ? '#4a2a20' : '#6b4630'); q.px(x, y, hot ? (i % 3 ? '#f1953e' : '#f9d77a') : '#a8703f'); q.px(x, y + 3, '#33201a'); }
    const x = x0 < x1 ? x0 : x0, e = x0 < 16 ? 0 : -1; q.rect(x + e, y0, 2, 4, '#d3a068'); q.px(x + e, y0 + 2, '#8a5a34');
  });
  log(8, 18, 26, 25); log(24, 18, 6, 25);
  // the flame: three tongues that lean and lick in turn
  const tongues = [[10.4, 14, 4.6, 0.3], [16, 23, 6.6, 1.7], [21.4, 15.5, 4.8, 3.4]] as const, a = (f & 3) * (Math.PI / 2);
  const heat = (x: number, y: number): number => {
    let m = -1;
    for (const [cx, hi, w, ph] of tongues) {
      const h = hi + Math.sin(a + ph) * 1.8, t = (27 - y) / h;
      if (t < 0 || t > 1) continue;
      const mid = cx + Math.sin(t * 3.4 - a + ph) * 1.7 * t, half = w * (t < 0.28 ? 0.8 + t * 0.71 : (1 - (t - 0.28) / 0.72) ** 0.8);
      m = Math.max(m, 1 - Math.abs(x - mid) / Math.max(0.6, half) - t * 0.18);
    }
    return m;
  };
  piece(p, '#8e2f22', (q) => { for (let y = 2; y < 27; y++) for (let x = 2; x < 30; x++) { if (y > 26.5 - ((x - 15.5) / 11) ** 2 * 5) continue; const h = heat(x + 0.5, y + 0.5); if (h > 0) q.px(x, y, h > 0.66 && y > 15 ? '#fff6d0' : h > 0.44 && y > 9 ? '#f9d77a' : h > 0.2 ? '#f1953e' : '#dd5a30'); } });
  // the log in front
  log(4, 26, 25, 23);
  // two sparks
  for (const [k, x] of [[0, 9], [2, 23]] as const) { const y = 8 - ((f + k) & 3) * 2; if (y > 0) p.px(x + ((f + k) & 1), y, '#f9d77a'); }
};
/** Smoke that goes up from the tip of the flame and leans away with the wind: pale, in rounded puffs. */
PICTURES.firesmoke = (p, f) => {
  for (let i = 3; i >= 0; i--) {
    const t = (i + (f & 3) / 4) / 4, y = 15 - t * 15, x = 16 + t * 9 + Math.sin(t * 7) * 1.4, r = 1.8 + t * 2.6, al = t > 0.72 ? '40' : t > 0.45 ? '70' : '98';
    p.ell(x, y, r, r * 0.8, `#b9c3cd${al}`); p.ell(x - 0.7, y - 0.6, r * 0.62, r * 0.48, `#e4e9ec${al}`);
  }
};
PICTURES.wisp = (p, f) => {
  for (let i = 3; i >= 0; i--) {
    const t = (i + (f & 3) / 4) / 4, y = 15.5 - t * 15, x = 5 + t * 7 + Math.sin(t * 7) * 1, r = 1.3 + t * 1.7, al = t > 0.72 ? '48' : t > 0.45 ? '80' : 'b0';
    p.ell(x, y, r, r * 0.85, `#a9bccb${al}`); p.ell(x - 0.5, y - 0.5, r * 0.6, r * 0.5, `#f7fbfb${al}`);
  }
};

// ---------------------------------------------------------------- I2: standing stones
/** A stone `w` wide and `h` high with its foot at (cx, 30), leaning to the top by `lean`; three planes, snow on its shoulder. */
const stone = (cx: number, w: number, h: number, lean: number, carved: boolean, cloth?: 'blown' | 'hanging') => (p: Pix): void => {
  const top = 30 - h, l = cx - w / 2, r = cx + w / 2;
  piece(p, ROCK.ink, (q) => {
    q.poly([l, 31, l + lean * 0.7, top + 6, l + lean + 1.5, top + 1.5, cx + lean + 0.5, top, r + lean - 1, top + 3, r + lean, top + 8, r, 31], ROCK.base);
    q.map((x, y) => {
      const t = (30 - y) / h, x0 = l + lean * t, x1 = r + lean * t, u = (x + 0.5 - x0) / (x1 - x0), fold = 0.6 + Math.sin(y * 0.33) * 0.05;
      if (u > fold) return u > 0.9 ? ROCK.deep : (y + x) % 9 === 0 ? ROCK.deep : ROCK.dark;
      if (u < 0.16) return ROCK.hi;
      return u < 0.3 ? ROCK.light : (y * 2 + x) % 13 === 0 ? ROCK.dark : undefined;
    });
    if (carved) { const x = Math.round(cx + lean * 0.5) - 3; for (const [a, b] of [[1, 12], [2, 11], [3, 11], [4, 12], [4, 13], [3, 14], [2, 14], [1, 16], [2, 17], [3, 17], [4, 16]] as const) { q.px(x + a, b + 5, ROCK.ink); q.px(x + a + 1, b + 6, ROCK.hi); } }
    q.line(Math.round(cx - 1), 22, Math.round(cx + 1), 27, ROCK.dark);
    settled(q, 0, 15, 0, (x) => 2.6 + Math.sin(x * 0.9 + cx) * 0.8 - Math.max(0, x - (r + lean - 3)) * 0.8);
    // blown against the side the weather comes from, and still on the stone
    for (let y = top + 6; y < 28; y++) { const n = Math.round(0.6 + Math.sin(y * 0.55 + cx) * 1.1), t = (30 - y) / h, x0 = Math.round(l + lean * t); for (let i = 0; i < n; i++) if (q.get(x0 + i, y) != null) q.px(x0 + i, y, i === n - 1 && n > 1 ? SNOW.dark : SNOW.light); }
  });
  if (cloth) {
    // a strip of red cloth passed twice round it, slack in the middle, and knotted on its lee side
    const y = top + (cloth === 'blown' ? 7 : 10), t = (30 - y) / h, x0 = Math.round(l + lean * t), x1 = Math.round(r + lean * t), kx = x1 - 4;
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0 - 1), b = y + Math.round(Math.sin(u * Math.PI) * 1.6), side = u > 0.85;
      p.px(x, b, side ? '#a83a3c' : u < 0.5 ? '#ea8375' : '#d65a4a'); p.px(x, b + 1, side ? '#8e2f33' : '#c4493e'); p.px(x, b + 2, side ? '#6e2430' : '#a83a3c'); p.px(x, b + 3, '#5a1f2a');
    }
    // two ends that hang from the knot, one longer than the other
    if (cloth === 'hanging') piece(p, '#5a1f2a', (q) => { for (let i = 0; i < 8; i++) { q.rect(kx + 1 + (i >> 2), y + 3 + i, 2, 1, '#c4493e'); q.px(kx + 1 + (i >> 2), y + 3 + i, i < 5 ? '#ea8375' : '#d65a4a'); if (i < 5) { q.rect(kx - 1 - (i >> 1), y + 3 + i, 2, 1, '#a83a3c'); q.px(kx - 1 - (i >> 1), y + 3 + i, '#c4493e'); } } });
    piece(p, '#5a1f2a', (q) => { q.rect(kx, y, 3, 3, '#c4493e'); q.rect(kx, y, 2, 1, '#f0a094'); q.px(kx, y + 1, '#ea8375'); q.px(kx + 2, y + 2, '#8e2f33'); });
    // out to the edge of the cell, where the loose end takes over
    if (cloth === 'blown') for (let x = kx + 3; x < 16; x++) ['#5a1f2a', '#ea8375', '#d65a4a', '#a83a3c', '#5a1f2a'].forEach((c, i) => p.px(x, 9 + i, c));
  }
  drift(p, cx - w / 2 - 3, cx + w / 2 + 3, 32, 4, 0.35);
};
PICTURES.stonea = stone(7.5, 10, 25, 1.5, false);
PICTURES.stoneb = stone(7.5, 9, 27, 1, true, 'blown');
PICTURES.stonec = stone(7, 11, 28, 2, false, 'hanging');
/** The loose end of the cloth, blown out to the east of the stone it is tied to: one strip that rises and falls, cut to two points. */
PICTURES.clothends = (p, f) => {
  piece(p, '#5a1f2a', (q) => {
    for (let x = 0; x < 14; x++) {
      const k = x * 0.62 - f * (Math.PI / 2), amp = Math.min(1, x / 5) * (0.8 + x * 0.09), y = Math.round(10 + x * 0.12 + Math.sin(k) * amp), up = Math.cos(k) > 0.1 || x < 2, w = x > 11 ? 4 : 3;
      for (let j = 0; j < w; j++) if (!(x > 10 && j === 1 + (x > 12 ? 1 : 0)) && !(x === 13 && j === 1)) q.px(x, y + j, up ? (j === 0 ? '#ea8375' : j === w - 1 ? '#a83a3c' : '#d65a4a') : j === 0 ? '#c4493e' : '#8e2f33');
    }
  });
};

// ---------------------------------------------------------------- G4: the hollow behind the falls
/** Inside looking out: rock overhead with ice hanging from it, and the light of the snow lying in from the east. */
PICTURES.grotto = (p) => {
  const roof = (x: number): number => 3.4 + Math.sin(x * 0.8) * 0.9 + Math.max(0, x - 11) * 0.8;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const top = roof(x), east = y < 13 ? 13.4 - Math.max(0, y - 8) * 0.25 + Math.sin(y * 0.8) * 0.7 : 99, south = 29.6 + Math.sin(x * 0.9) * 0.7 - Math.max(0, x - 11) * 0.4;
    if (y < top) { p.px(x, y, y >= top - 1 ? '#151a2a' : y < 1 ? '#414e66' : '#2c3650'); continue; }
    if (x > east) { p.px(x, y, x - east < 1.2 ? '#8fa3bd' : '#5c6a83'); continue; }
    if (y > south) { p.px(x, y, y - south < 1 ? '#a9bdd0' : '#5c6a83'); continue; }
    // the floor: bare worn rock, dark under the wall, bright where he steps out into the snow
    const lit = 1 - Math.hypot((16 - x) / 15, (y - 22) / 10) + Math.sin(x * 0.9 + y * 0.7) * 0.05, under = y - top;
    p.px(x, y, under < 2 ? '#1d2438' : under < 4 ? '#2c3650' : lit > 0.66 ? '#93a6c0' : lit > 0.42 ? '#7488a6' : lit > 0.18 ? '#5a6c8c' : '#46567a');
  }
  // a few low steps in the rock, each with a lit edge
  for (const [x, y, w] of [[1, 18, 4], [7, 16, 5], [4, 22, 5], [11, 24, 4], [2, 27, 5]] as const) { const k = x > 6 ? 1 : 0; p.rect(x, y, w, 1, k ? '#b9cbdc' : '#7488a6'); p.rect(x + 1, y + 1, w, 1, k ? '#5a6c8c' : '#34425f'); }
  // blown snow on the sill
  for (let y = 14; y < 30; y++) { const n = Math.round(2.4 + Math.sin(y * 0.8) * 1.4); for (let i = 0; i < n; i++) p.px(15 - i, y, i === n - 1 ? SNOW.dark : SNOW.light); }
};
/** A stake at the edge of the fog with a rag tied to it. */
PICTURES.stake = (p) => {
  p.poly([8, 13, 14, 15, 13, 16, 7, 15], SHADE);
  piece(p, WOOD.ink, (q) => { q.rect(6, 2, 3, 12, WOOD.base); q.rect(6, 2, 1, 12, WOOD.hi); q.rect(8, 2, 1, 12, WOOD.dark); });
  piece(p, '#5a1f2a', (q) => { q.rect(5, 5, 5, 2, '#c4493e'); q.rect(5, 5, 3, 1, '#ea8375'); q.poly([9, 5, 14, 7, 13, 9, 9, 7], '#c4493e'); q.poly([8, 7, 11, 11, 9, 12, 7, 7], '#a83a3c'); });
  p.rect(6, 1, 3, 2, SNOW.hi); drift(p, 2, 12, 16, 3, 0.45);
};

// ---------------------------------------------------------------- H1, H2: the shade of the tower
// It lies across both screens: the front, then the shaft, at the far end the battlements, softer the farther it falls.
const tower = (p: Pix, x0: number, y0: number): void => {
  const edge = (x: number, y: number): number => {
    const lean = (y - 80) * 0.05, X = x - lean, n = Math.sin(y * 0.31) * 0.5 + Math.sin(y * 0.13 + 1) * 0.6;
    const box = (a: number, b: number, c: number, d: number): number => Math.min(X - a - n, b + n - X, y - c, d - y);
    let e = Math.max(box(48, 126, 76, 98), box(65, 108, 76, 236), box(60, 113, 224, 238));
    for (let i = 0; i < 6; i++) e = Math.max(e, box(48 + i * 14, 56 + i * 14, 90, 104));
    for (let i = 0; i < 4; i++) e = Math.max(e, box(60 + i * 15, 68 + i * 15, 230, 246));
    return e;
  };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const wy = y + y0, e = edge(x + x0 + 0.5, wy + 0.5), soft = 0.6 + Math.max(0, wy - 110) * 0.016;
    if (e <= -soft * 0.4) continue;
    const c = p.get(x, y), k = e > soft ? 0.36 : 0.18;
    p.px(x, y, c && c.length === 7 ? mix(c, '#4d74a4', k) : k > 0.3 ? '#4d74a45c' : SHADE2);
  }
};
PICTURES.towerh = (p) => {
  // the paving before the door: whole slabs near the step, farther out only what the snow leaves free of them
  for (const [x, y, w, h, k] of [[31, 1, 8, 6, 0], [40, 1, 9, 5, 0], [33, 8, 9, 6, 0], [43, 7, 6, 7, 0], [31, 15, 7, 6, 0.2], [39, 15, 9, 6, 0.12], [34, 22, 8, 5, 0.35], [43, 23, 5, 5, 0.4], [36, 29, 7, 4, 0.55], [42, 35, 5, 3, 0.68], [36, 41, 4, 2, 0.78]] as const)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cx = Math.min(i, w - 1 - i), cy = Math.min(j, h - 1 - j), round = k > 0.3 ? 2 : 1;
      if (cx + cy < round) continue;
      const c = j === 0 || i === 0 || cx + cy === round && i + j < 4 ? '#c3d0dd' : j === h - 1 || i === w - 1 ? '#66758f' : j === 1 && i < w - 2 ? '#a3b1c4' : '#93a3b8';
      p.px(x + i, y + j, mix(c, '#e6f1f2', k));
    }
  tower(p, 48, 80);
};
PICTURES.towerl = (p) => tower(p, 48, 144);
/** Snow driving past the shaft at the upper edge of the picture: the tower goes on behind it. */
PICTURES.squall = (p) => {
  const puffs = [[2, 0, 7], [12, -1, 9], [24, 1, 9], [35, -1, 11], [47, 1, 10], [58, -1, 10], [68, 0, 8], [78, -1, 6]] as const;
  const deep = (x: number, y: number): number => { let d = -9; for (const [a, b, r] of puffs) d = Math.max(d, r - Math.hypot(x + 0.5 - a, (y + 0.5 - b) * 1.25)); return d; };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 80; x++) {
    const d = deep(x, y);
    if (d > 0) p.px(x, y, d < 1.6 ? '#c3d6e2c0' : deep(x + 1, y + 3) < 0.6 ? '#cfdfe9' : deep(x + 1, y + 5) < 0.6 ? '#dfebf1' : '#eef6f8');
  }
  // streaks that the wind tears from it
  for (const [x, y, n] of [[8, 9, 6], [22, 12, 7], [30, 10, 4], [44, 12, 8], [60, 10, 6], [54, 14, 4], [71, 9, 5]] as const) { p.rect(x, y, n, 1, '#e6f1f6d0'); p.rect(x + n, y + 1, 2, 1, '#e6f1f690'); }
};

// ---------------------------------------------------------------- E3: light under the caps
PICTURES.caps = (p, f) => {
  const beaten = new Pix(16, 16);
  T.trodden?.(beaten, 0, 0);
  beaten.d.forEach((c, i) => { if (c) p.px(48 + (i % 16), i >> 4, c); });
  // [x, foot, width of the cap, height]; the farther from the mouth, the fewer and the smaller
  const groups: readonly (readonly [light: number, caps: readonly (readonly [number, number, number, number])[]])[] = [
    [1, [[40, 14, 8, 8], [34, 17, 9, 6], [44, 18, 5, 3], [29, 14, 5, 4]]],
    [1, [[75, 15, 9, 9], [83, 17, 8, 6], [70, 18, 5, 3], [79, 20, 5, 3]]],
    [0.75, [[82, 29, 7, 6], [89, 31, 5, 4], [77, 31, 4, 2]]],
    [0.7, [[36, 29, 7, 6], [42, 31, 4, 3]]], [0.4, [[102, 44, 6, 5], [97, 46, 4, 2]]], [0.35, [[53, 60, 5, 4], [58, 61, 3, 2]]],
  ];
  const breath = f ? 1.06 : 1;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    let v = 0;
    for (const [light, caps] of groups) { const [cx, cy] = caps[0]!; v = Math.max(v, light * breath - Math.hypot((x - cx) / 21, (y - cy + 1) / 14)); }
    v = Math.max(v, 0.95 * breath - Math.hypot((x - 55.5) / 30, (y + 2) / 24));
    if (v > 0.06) p.px(x, y, p.get(x, y) ? '#a9e4e2a0' : v > 0.62 ? '#6fd6d470' : v > 0.34 ? '#6fd6d448' : '#6fd6d424');
  }
  // the road from the bridge begins as single steps out of the cave, then as a narrow beaten path
  for (let y = 11; y < 37; y++) for (let x = 95; x < 112; x++) {
    const half = (x - 97) * 0.5 + Math.sin(x * 0.7 + (y > 23 ? 2 : 0)) * 0.9, d = Math.abs(y - 23.5) - half;
    if (d > 0) p.px(x, y, d < 1 && half > 1 ? SNOW.hi : '#e6f1f2');
  }
  for (const [x, y] of [[56, 5], [59, 9], [58, 14], [62, 18], [63, 23], [69, 22], [73, 25], [80, 22], [85, 25], [91, 22], [95, 25], [100, 23]] as const) { p.rect(x, y, 3, 1, SNOW.deep); p.rect(x, y + 1, 2, 1, SNOW.dark); p.px(x + 2, y + 1, SNOW.hi); p.px(x - 1, y, SNOW.hi); }
  for (const [light, caps] of groups) for (const [x, foot, w, h] of [...caps].sort((a, b) => a[1] - b[1])) {
    for (let i = 0; i < w; i++) p.px(x + 1 - w / 2 + i + 1, foot + 1, SHADE);
    piece(p, '#1b4350', (q) => {
      const stem = w > 6 ? 3 : w > 4 ? 2 : 1, sx = Math.round(x - stem / 2), top = foot - h;
      q.rect(sx, top, stem, h + 1, '#e4efe6'); q.rect(sx + stem - 1, top, 1, h + 1, stem > 1 ? '#a3c4c2' : '#cfe0da');
      const rx = w / 2, ry = Math.max(2, w * 0.42);
      for (let b = Math.floor(top - ry); b <= top + 1; b++) for (let a = Math.floor(x - rx); a < x + rx; a++) { const dx = (a + 0.5 - x) / rx, dy = (b + 0.5 - top - 1) / (ry + 1); if (dx * dx + dy * dy <= 1.02 && b <= top + (Math.abs(dx) > 0.55 ? 1 : 0)) q.px(a, b, dx + dy < -0.85 ? '#eafffb' : dx + dy < -0.3 ? (light > 0.6 ? '#a5f0e6' : '#86d8d4') : dx > 0.45 ? '#2f8f9b' : '#54bfc4'); }
    });
  }
};

// ---------------------------------------------------------------- where the sledge went
/** Runners over the lip of a step: the snow is worn through and the rock scraped. */
PICTURES.scrape = (p) => {
  for (const x of [4, 11]) { p.rect(x - 1, 0, 1, 8, '#86aac4'); p.rect(x, 0, 1, 9, '#5f8bb0'); p.rect(x + 1, 0, 1, 8, '#9fd0e6'); p.rect(x, 9, 1, 4, '#dbe5ec'); p.px(x + 1, 10, '#b9c5d2'); p.rect(x - 1, 13, 3, 1, SNOW.hi); p.rect(x - 1, 14, 3, 2, SNOW.base); }
};
/** The bend of the track, with what fell off the sledge lying across it. */
PICTURES.spilled = (p) => {
  T.rut_se?.(p, 0, 0);
  piece(p, ICE.ink, (q) => { block(q, 5, 3, 8, 7, 3); });
  piece(p, ICE.ink, (q) => { q.poly([1, 12, 3, 8, 6, 12, 5, 14], ICE.base); q.line(2, 11, 3, 9, ICE.hi); });
  piece(p, ICE.ink, (q) => { q.poly([10, 14, 12, 11, 15, 13, 14, 15], ICE.light); q.px(14, 14, ICE.dark); });
};

// ---------------------------------------------------------------- I3: blocks the sledge has lost
/** One that has landed on its edge and stuck, askew. */
PICTURES.iceblocka = (p) => {
  p.poly([12, 7, 16, 10, 16, 14, 6, 16, 4, 14], SHADE);
  piece(p, ICE.ink, (q) => {
    q.poly([2, 7, 5, 2, 13, 1, 10, 5], ICE.light); q.poly([2, 7, 10, 5, 12, 13, 4, 16], ICE.base); q.poly([10, 5, 13, 1, 15, 9, 12, 13], ICE.deep);
    q.line(2, 7, 5, 2, ICE.hi); q.line(5, 2, 12, 1, ICE.hi); q.line(3, 7, 9, 5, ICE.hi); q.line(10, 6, 11, 12, ICE.dark); q.line(5, 11, 7, 8, ICE.hi);
  });
  // the snow it has thrown up
  drift(p, 0, 13, 16, 4, 0.35); p.rect(0, 10, 2, 1, SNOW.hi); p.px(1, 11, SNOW.deep);
};
/** One that has sunk in flat, a corner broken off. */
PICTURES.iceblockb = (p) => {
  p.poly([13, 7, 16, 9, 16, 15, 4, 16], SHADE);
  piece(p, ICE.ink, (q) => {
    q.poly([1, 6, 4, 3, 14, 4, 13, 8, 9, 8, 7, 10, 1, 9], ICE.light); q.poly([1, 9, 7, 10, 9, 8, 13, 8, 13, 15, 1, 15], ICE.base); q.poly([12, 8, 14, 4, 15, 14, 13, 15], ICE.deep);
    q.line(1, 6, 4, 3, ICE.hi); q.line(4, 3, 12, 4, ICE.hi); q.line(1, 9, 7, 10, ICE.hi); q.line(7, 10, 9, 8, ICE.dark); q.px(4, 6, ICE.base); q.px(5, 6, ICE.base);
  });
  drift(p, 0, 16, 16, 4, 0.7);
};

// ---------------------------------------------------------------- I1: the front of the ice
/** The glacier ends in a wall two cells high; the passage to the mouth is cut into it, with a buttress to either side. */
PICTURES.icefront = (p) => {
  const brink = curve([[0, 19], [7, 12], [17, 6], [29, 3], [40, 1], [51, 3], [63, 6], [73, 12], [80, 19]]);
  const cuts = [-4, 7, 18, 31, 48, 57, 68, 73, 88];
  piece(p, null, (q) => {
    for (let x = 0; x < 80; x++) {
      if (x >= 32 && x < 48) continue;
      const inner = x >= 16 && x < 64, foot = inner ? 47 - (x === 16 || x === 63 ? 1 : 0) : 31, y0 = Math.round(brink(x) + Math.sin(x * 0.9) * 0.7);
      for (let y = y0; y <= foot; y++) {
        // facets that lean a little, each with a lit edge and a shaded one
        const u = x + (y - 20) * 0.12, n = cuts.findIndex((c) => c > u) - 1, a = cuts[n]!, b = cuts[n + 1]!, t = (u - a) / (b - a), tone = hash(n, 3, 571), v = y - y0, down = foot - y;
        let c = tone > 0.62 ? ICE.light : tone > 0.3 ? '#c3e3f1' : ICE.base;
        if (u - a < 1) c = ICE.hi; else if (t > 0.72) c = tone > 0.5 ? ICE.base : ICE.dark;
        else {
          // a facet breaks along two slants: above the first it takes the light, below the second it is in the shade
          const one = 7 + tone * 9 - (u - a) * 0.9, two = one + 12 + tone * 5;
          if (Math.abs(v - one) < 0.55) c = ICE.hi; else if (v < one) c = mix(c, '#ffffff', 0.35); else if (v > two) c = mix(c, ICE.dark, 0.45);
        }
        c = mix(c, '#5f93ba', Math.min(0.42, v / 90) + (down < 5 ? 0.14 : 0));
        if (v < 4) c = v < 1 ? '#6f93ad' : v < 3 ? SNOW.hi : '#bfd4e2';
        if (down < 1) c = ICE.ink;
        // the buttress stands forward: its flank to the east lies in the shade, the one to the west in the light
        if (inner && y > 31 && (x === 16 || x === 63)) c = ICE.ink;
        q.px(x, y, c);
      }
    }
    // the walls of the passage
    for (let y = 15; y < 48; y++) {
      const a = Math.round(Math.sin(y * 0.4) * 0.7);
      for (let x = 27 + a; x < 32; x++) q.px(x, y, x === 27 + a ? ICE.hi : x > 30 ? ICE.ink : (y + x) % 9 === 0 ? '#5f93ba' : '#4a78ab');
      for (let x = 48; x < 53 + a; x++) q.px(x, y, x === 48 ? ICE.dark : x === 52 + a ? ICE.dark : (y - x + 60) % 11 === 0 ? ICE.base : ICE.hi);
    }
  });
  for (let y = 16; y < 48; y++) for (let x = 32; x < 36 - (y < 18 ? 0 : (y >> 2) % 2); x++) p.px(x, y, SHADE);
  // icicles at the brink of the passage
  for (const [x, l] of [[20, 5], [23, 3], [55, 4], [60, 6], [10, 3], [70, 4]] as const) { const y = Math.round(brink(x)) + 3; p.rect(x, y, 1, l, ICE.hi); p.px(x, y + l, ICE.dark); }
};
/** G4: the shore of the pool under the falls, snow that hangs over the water round its western end. */
PICTURES.poolrim = (p) => {
  const own = new Pix(16, 16);
  T.snow?.(own, 0, 0);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const X = x + 0.5 - 18, Y = y + 0.5 - 5, d = (Math.hypot(X / 14.4, Y / (Y > 0 ? 11 : 9)) - 1) * 11 + Math.sin(x * 0.9 + y * 0.4) * 0.5;
    if (d < -1) continue;
    if (Y < 0 && x > 6) continue; // (the upper shore is drawn already)
    p.px(x, y, d < 0 ? '#2b567a' : d < 1 ? SNOW.hi : d < 2 ? '#b9d5e3' : own.get(x, y));
  }
};

// ---------------------------------------------------------------- cut into tiles
for (const [name, w, h] of NORTH) {
  const paint = PICTURES[name];
  if (!paint) throw new Error(`no painter for the picture "${name}"`);
  const made = new Map<number, Pix>();
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) T[`${name}_${tx}${ty}`] = (p, f) => {
    let big = made.get(f);
    if (!big) { big = new Pix(w * 16, h * 16); paint(big, f); made.set(f, big); }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, big.get(tx * 16 + x, ty * 16 + y));
  };
}
