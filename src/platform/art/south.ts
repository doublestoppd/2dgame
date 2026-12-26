// Pictures of region 1, Willowbrook and the south coast: the wreck, the
// lighthouse, the mill, the hero's cottage, boats in every state, willows and
// a few animals. A large one is painted once as a whole and cut into tiles
// named <picture>_<column><row>; sizes are listed in src/core/tileset.ts
// (SOUTH_PICTURES), the region's stamps say which cells are solid.

import { SOUTH_PICTURES } from '../../core/tileset';
import { darken, hash, lighten, mix, Pix } from './draw';
import { crown } from './trees';
import { TILE_PAINTERS as T, TILE_VARIANTS, quad } from './tiles';

const OUT = '#1f1a24';
type Paint = (p: Pix, f: number) => void;
export interface Tone { deep: string; dark: string; base: string; light: string; hi: string }
export const TIMBER: Tone = { deep: '#3a2a22', dark: '#5c4433', base: '#80624a', light: '#a5866a', hi: '#c9ae8e' };
const TAR: Tone = { deep: '#2e2430', dark: '#463843', base: '#625058', light: '#857078', hi: '#ab9698' };
export const OAK: Tone = { deep: '#4f3622', dark: '#6b4a2f', base: '#8f6a42', light: '#b58a5a', hi: '#d9b480' };
export const FRESH: Tone = { deep: '#7a5636', dark: '#a87b4a', base: '#cfa066', light: '#e6c48c', hi: '#f8e4b8' };
export const STONE: Tone = { deep: '#4f4c4c', dark: '#747067', base: '#99958b', light: '#b8b2a2', hi: '#d9d2bd' };
const WET: Tone = { deep: '#363c4a', dark: '#4d5564', base: '#6b7480', light: '#8f98a0', hi: '#c0cbcc' };
const WHITE: Tone = { deep: '#8b8f9c', dark: '#b4b6b8', base: '#dcd9cc', light: '#f0ecdd', hi: '#ffffff' };
export const LEAF: Tone = { deep: '#33573f', dark: '#4a7846', base: '#6f9f52', light: '#98c264', hi: '#cfe58e' };
const CINDER: Tone = { deep: '#1f1b25', dark: '#332d39', base: '#4a4250', light: '#625969', hi: '#827888' };
const FOAM = '#f0fbf6';

// ---------------------------------------------------------------- brushes
/** A bent tube, `r0` thick at its start and `r1` at its end, lit from the top left. */
export function limb(p: Pix, pts: readonly number[], r0: number, r1: number, b: Tone): void {
  let total = 0;
  const seg: number[] = [0];
  for (let i = 2; i < pts.length; i += 2) seg.push((total += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!)));
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      let best = 9, bx = 0, by = 0, at = 0;
      for (let i = 2; i < pts.length; i += 2) {
        const ax = pts[i - 2]!, ay = pts[i - 1]!, dx = pts[i]! - ax, dy = pts[i + 1]! - ay, k = i / 2;
        const len = seg[k]! - seg[k - 1]!;
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (len * len)));
        const ox = x + 0.5 - ax - dx * t, oy = y + 0.5 - ay - dy * t;
        const s = (seg[k - 1]! + len * t) / total, r = r0 + (r1 - r0) * s, d = Math.hypot(ox, oy) / r;
        if (d < best) { best = d; bx = ox / r; by = oy / r; at = s * total; }
      }
      if (best > 1) continue;
      const lit = -(bx * 0.75 + by * 0.6);
      p.px(x, y, lit > 0.62 ? b.hi : lit > 0.15 ? b.light : lit > -0.4 ? b.base : lit > -0.75 ? b.dark : b.deep);
      if (hash(Math.floor(at / 4), Math.round(bx * 2), 9) < 0.13) p.px(x, y, b.dark);
    }
}
/** Recolours whatever `paint` would leave: draws it on a sheet of its own, gives it a dark rim and lays it down. */
export function piece(p: Pix, paint: (q: Pix) => void, rim = OUT): void {
  const q = new Pix(p.w, p.h);
  paint(q);
  q.outline(rim);
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
}
/** Planks inside a polygon, `slope` pixels down per pixel to the right, `h` high each. */
export function planks(p: Pix, poly: number[], b: Tone, slope: number, h = 4, seed = 1): void {
  const q = new Pix(p.w, p.h);
  q.poly(poly, 'x');
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (q.get(x, y) === null) continue;
    const u = y - x * slope + 400, row = Math.floor(u / h), k = Math.floor(u) - row * h;
    const joint = (x + Math.floor(hash(row, 1, seed) * 30)) % 23 === 0;
    const tone = hash(row, Math.floor((x + Math.floor(hash(row, 1, seed) * 30)) / 23), seed + 3);
    p.px(x, y, joint ? b.deep : k <= 0 ? b.light : k >= h - 1 ? b.dark : tone < 0.3 ? mix(b.base, b.dark, 0.4) : tone > 0.75 ? mix(b.base, b.light, 0.45) : b.base);
  }
}
/** Rounded stone, lit from the top left. */
export function lump(p: Pix, cx: number, cy: number, rx: number, ry: number, b: Tone, seed = 1): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = Math.abs(nx) ** 2.5 + Math.abs(ny) ** 2.3;
    if (d > 1) continue;
    const lit = -(nx * 0.55 + ny * 0.9) + (hash(x >> 1, y >> 1, seed) - 0.5) * 0.22;
    p.px(x, y, lit > 0.78 ? b.hi : lit > 0.3 ? b.light : lit > -0.25 ? b.base : lit > -0.68 ? b.dark : b.deep);
  }
}
export const stoneAt = (p: Pix, x: number, y: number, rx: number, ry: number, b = STONE, seed = 1): void => piece(p, (q) => lump(q, x, y, rx, ry, b, seed), b.deep);
/** A broken block of cliff: few flat faces, a lit top, a dark side, a hard rim. */
function crag(p: Pix, cx: number, cy: number, r: number, seed: number): void {
  piece(p, (q) => {
    const pts: number[] = [];
    const n = r < 5 ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3 + (hash(i, seed, 81) - 0.5) * 0.35, k = r * (0.88 + hash(i, seed, 82) * 0.2);
      pts.push(cx + Math.cos(a) * k * 1.08, cy + Math.sin(a) * k * 0.86);
    }
    q.poly(pts, STONE.base);
    // where the top face breaks into the front, and the front into the shaded side
    const ridge = cy - r * (0.12 + hash(seed, 1, 83) * 0.2), slope = (hash(seed, 2, 83) - 0.5) * 0.5, side = cx + r * (0.25 + hash(seed, 3, 83) * 0.25);
    q.map((x, y) => {
      const edge = ridge + (x - cx) * slope;
      if (y < edge - 1) return y < edge - r * 0.42 && x < cx + r * 0.3 ? STONE.hi : STONE.light;
      if (y < edge) return STONE.hi;
      if (x > side + (y - edge) * 0.35) return y > cy + r * 0.5 ? STONE.deep : STONE.dark;
      return y > cy + r * 0.62 ? STONE.dark : (Math.floor(y) + seed) % 6 === 0 && hash(x >> 2, y, seed) < 0.55 ? STONE.dark : STONE.base;
    });
    if (r > 8) {
      const x0 = Math.round(cx - r * 0.35), y0 = Math.round(ridge);
      q.line(x0, y0, x0 + 2, y0 + r * 0.35, STONE.deep);
      q.line(x0 + 2, y0 + r * 0.35, x0, y0 + r * 0.6, STONE.deep);
      if (seed % 3 === 0) { q.rect(cx - r * 0.2, ridge - r * 0.45, 5, 1, '#7d9a5a'); q.rect(cx - r * 0.2 + 1, ridge - r * 0.45 + 1, 3, 1, '#5d7a46'); }
    }
  });
}
/** One leafy puff. */
function puff(p: Pix, cx: number, cy: number, r: number, l: Tone, seed: number): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r, d = nx * nx + ny * ny;
    if (d > 1 || (d > 0.8 && hash(x, y, seed + 5) < 0.3)) continue;
    const lit = -(nx * 0.55 + ny * 0.85) + (hash(x >> 1, y, seed) - 0.5) * 0.55;
    p.px(x, y, lit > 0.7 ? l.hi : lit > 0.24 ? l.light : lit > -0.3 ? l.base : lit > -0.68 ? l.dark : l.deep);
  }
}
/** A line of foam round the foot of a thing that stands in water. */
function surf(p: Pix, cx: number, cy: number, rx: number, ry: number, f = 0): void {
  for (let a = 0; a < 90; a++) {
    const t = (a / 90) * Math.PI * 2;
    const gap = Math.sin(t * 4 + cx + f * 0.9) + Math.sin(t * 9 + cy) * 0.4;
    if (gap > -0.85) p.px(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, gap > 0 && Math.sin(t) > -0.3 ? FOAM : '#a9d6e8');
  }
}
/** Shade on what is painted already. */
const dusk = (p: Pix, x: number, y: number, w: number, h: number, t: number): void => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const c = p.get(i, j); if (c !== null) p.px(i, j, darken(c, t)); } };
/** A pad of weed at the waterline. */
const weed = (p: Pix, x: number, y: number, w: number): void => { for (let i = 0; i < w; i++) { p.px(x + i, y + (i % 3 === 1 ? 1 : 0), i === 0 || i === w - 1 ? '#4a6648' : '#5d7a52'); if (i > 0 && i < w - 1) p.px(x + i, y + 1, i % 2 ? '#7fa060' : '#4a6648'); } };
const shadow = (p: Pix, cx: number, cy: number, rx: number, ry: number): void => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 && p.get(x, y) === null) p.px(x, y, '#1f1a2440');
  }
};
function shingles(p: Pix, x0: number, y0: number, w: number, h: number, base: string, dark: string, light: string, inset: (y: number) => number): void {
  for (let y = 0; y < h; y++) for (let x = inset(y); x < w - inset(y); x++) {
    const r = Math.floor(y / 4), k = y % 4, tab = (x + (r % 2) * 3 + 60) % 6 === 0;
    const worn = hash(Math.floor((x + (r % 2) * 3) / 6), r, 31);
    const b = worn < 0.15 ? mix(base, dark, 0.35) : worn > 0.85 ? mix(base, light, 0.35) : base;
    p.px(x0 + x, y0 + y, k === 0 ? dark : tab ? mix(b, dark, 0.6) : k === 3 ? light : k === 1 ? mix(b, dark, 0.3) : b);
  }
}
/** A small four-paned window with light curtains. */
function glass(p: Pix, x: number, y: number, w: number, h: number, frame: string, lit = false): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, darken(frame, 0.45)); p.rect(x, y, w, h, frame);
  p.rect(x + 1, y + 1, w - 2, h - 2, lit ? '#f1c46a' : '#355f8a'); p.rect(x + 1, y + 1, w - 2, 1, lit ? '#fbe7a8' : '#75a9c9');
  p.rect(x + Math.floor(w / 2), y, 1, h, frame); p.rect(x, y + Math.floor(h / 2), w, 1, frame); p.rect(x - 1, y + h, w + 2, 1, lighten(frame, 0.3));
}

/** The knoll under the lighthouse: broken ledges of grey rock in two steps, the higher one behind, sand between them. */
function headrock(p: Pix): void {
  const rock = (pts: number[], ridge: (x: number) => number, seed: number): void => piece(p, (q) => {
    q.poly(pts, STONE.base);
    q.map((x, y) => {
      const e = ridge(x), low = q.get(x, y + 1) === null || q.get(x, y + 2) === null;
      if (y < e) return q.get(x, y - 1) === null ? STONE.hi : hash(x >> 2, y, seed) < 0.12 ? STONE.base : STONE.light;
      if (y < e + 1) return STONE.hi;
      // the front breaks into upright blocks
      const k = Math.floor((x + (hash(Math.floor(y / 5), 1, seed) * 5)) / 7), j = (x + Math.floor(hash(Math.floor(y / 5), 1, seed) * 5)) % 7 === 0;
      return j ? STONE.deep : low ? STONE.deep : x > 44 || hash(k, 2, seed) < 0.35 ? STONE.dark : STONE.base;
    });
  }, '#3f3b3e');
  shadow(p, 34, 91, 30, 4.5);
  rock([4, 84, 9, 77, 17, 74, 30, 73, 46, 74, 55, 78, 61, 84, 60, 91, 50, 93, 12, 93, 5, 90], (x) => 82 + Math.sin(x * 0.35) * 1.2 + (x > 44 ? (x - 44) * 0.2 : 0), 6);
  rock([1, 90, 4, 86, 12, 86, 17, 89, 18, 95, 3, 95], () => 90, 7);
  rock([47, 89, 53, 86, 60, 88, 62, 95, 46, 95], () => 90.5, 8);
}
/**
 * A low step of sandstone across the beach. The first tile (and, with `east` above 0, the last one) is only a fold in the
 * sand that one walks over: the step grows out of it. `h` is the height of the face, `cracks` where it has split.
 */
function shelf(p: Pix, east: number, h: number, cracks: readonly (readonly [x: number, lean: number, len: number])[], stones: readonly (readonly [x: number, r: number])[], seed: number): void {
  const w = p.w, C = ['#dcae72', '#c08a56', '#a87447', '#8d5c3c', '#6c4233'];
  const wob = (x: number, n: number, a: number): number => (Math.sin(x * (0.11 + n * 0.05) + seed * 1.3 + n) + Math.sin(x * 0.31 + seed * n) * 0.45) * a;
  for (let x = 2; x < w; x++) {
    const e = Math.min(1, (x - 1) / 26, east ? (w - x) / east : 1), rise = Math.max(0, e) ** 0.8, tall = Math.round(h * rise);
    // the edge comes down from the foot of the cliff in the west and wanders
    const lip = Math.round(4 + (1 - Math.min(1, x / 22)) * -2 + (1 - rise) * (x > w / 2 ? 6 : 1) + wob(x, 1, 1.1)), foot = lip + tall;
    p.px(x, lip, tall > 1 ? '#f6dca4' : hash(x, 1, seed) < 0.7 ? '#ecc98a' : null); if (tall > 3) p.px(x, lip - 1, hash(x >> 1, 2, seed) < 0.6 ? '#ecc98a' : '#e2b872');
    for (let y = lip + 1; y <= foot; y++) {
      // three beds, each thicker here and thinner there; the uppermost juts out over its own shade
      const v = (y - lip) / Math.max(1, tall), a = 0.3 + wob(x, 2, 0.07), b = 0.66 + wob(x, 3, 0.09);
      let c = v < a ? C[1]! : v < b ? C[2]! : C[3]!;
      if (y === lip + 1) c = C[0]!;
      const up = (y - 1 - lip) / Math.max(1, tall);
      if (tall > 5 && ((v >= a && up < a) || (v >= b && up < b)) && hash(x >> 2, Math.round(a * 9), seed) < 0.8) c = v >= b ? C[4]! : C[3]!;
      else if (hash(x >> 1, y, seed + 3) < 0.1) c = v < b ? C[1]! : C[2]!;
      p.px(x, y, c);
    }
    // sand has blown against its foot; below that lies its shade
    if (tall > 2) { const n = hash(x >> 2, 5, seed) < 0.4 ? 1 : 0; for (let k = 0; k < n; k++) p.px(x, foot - k, '#c99b58'); }
    for (let k = 1; k <= 3 && tall > 1; k++) p.px(x, foot + k, k === 1 ? '#1f1a2466' : k === 2 ? '#1f1a243c' : '#1f1a2420');
  }
  for (const [x, lean, len] of cracks) for (let i = 0; i < len; i++) { const X = Math.round(x + lean * i), Y = 5 + i; if (p.get(X, Y) && !p.get(X, Y)!.startsWith('#1f1a24')) { p.px(X, Y, C[4]!); if (i > 0 && i < len - 1) p.px(X + 1, Y, C[0]!); } }
  for (const [x, r] of stones) piece(p, (q) => lump(q, x, 14.6 - r * 0.7, r * 1.3, r, { deep: '#6c4233', dark: '#8d5c3c', base: '#b98350', light: '#d9a96c', hi: '#f3d49c' }, seed), '#6c4233');
}
/** A rock in the sea: a broken hump with a lit crown and a shaded right side, dark and wet where the swell reaches, and water that runs white round its foot. (cx, y) is the middle of its waterline. */
function skerry(p: Pix, cx: number, y: number, r: number, h: number, seed: number, f: number): void {
  const q = new Pix(p.w, p.h), ry = Math.max(1.4, r * 0.24), lean = (hash(seed, 1, 95) - 0.5) * 0.7;
  const top = (x: number): number => { const u = (x + 0.5 - cx) / r - lean * 0.35; return h * Math.max(0, 1 - Math.abs(u) ** (u > 0 ? 2.2 : 3.2)) * (0.84 + hash(Math.floor(x / 3), seed, 96) * 0.26); };
  for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const u = (x + 0.5 - cx) / r;
    if (Math.abs(u) > 1) continue;
    const t = top(x), low = Math.sqrt(1 - u * u) * ry, side = 0.28 + lean * 0.3 + (hash(seed, 2, 95) - 0.5) * 0.3;
    for (let k = Math.ceil(y - t); k <= y + low; k++) {
      const up = y - k, v = t > 0 ? up / t : 0;
      const crest = 0.58 + (x - cx) / r * 0.16, foot = y + low - k;
      let c = u > side + (1 - v) * 0.12 ? (v > 0.8 ? STONE.base : STONE.dark) : v > crest ? (k - 1 < y - t || (h > 6 && v < crest + 0.12) ? STONE.hi : STONE.light) : STONE.base;
      if (foot < 1.2) c = WET.deep; else if (foot < 2.4) c = u > side ? WET.deep : WET.dark; else if (foot < 3.4 && up < h * 0.4) c = u > side ? STONE.deep : WET.base;
      q.px(x, k, c);
    }
  }
  if (r > 5) { const x = Math.round(cx - r * 0.3), t = Math.round(y - top(x) * 0.6); q.px(x, t, STONE.dark); q.px(x, t + 1, STONE.deep); q.px(x + 1, t + 2, STONE.dark); }
  if (hash(seed, 3, 95) < 0.5) { const x = Math.round(cx - r * 0.45); q.rect(x, y - 2, 3, 1, '#5d7a52'); q.px(x + 1, y - 1, '#4a6648'); }
  // dark water under it, then the foam: thick on the weather side, torn off behind
  for (let a = 0; a < 120; a++) {
    const t = (a / 120) * Math.PI * 2, g = 1.5 + (f ? 0.7 : 0), X = cx + Math.cos(t) * (r + g), Y = y + 0.6 + Math.sin(t) * (ry + g * 0.7);
    const gap = Math.sin(t * 3 + seed * 1.7 + f * 0.9) + Math.sin(t * 7 + seed) * 0.5;
    if (Math.sin(t) > -0.55 && gap > -0.75) p.px(X, Y, gap > 0.1 ? FOAM : '#a9d6e8');
  }
  q.outline('#26242e');
  q.d.forEach((c, i) => { if (c !== null) { const X = i % p.w, Y = Math.floor(i / p.w); if (c === '#26242e' && Y > y + 0.5) p.px(X, Y, '#2b567a'); else p.d[i] = c; } });
}

// ---------------------------------------------------------------- pictures
const PAINT: Record<string, Paint> = {
  // Reefs where two screens of the coast meet: the left half stands at the edge of one, the right half at the edge of the next.
  /** 2 x 2. One great rock and what has broken off it. */
  reefa(p, f) { skerry(p, 25, 6, 3, 3, 5, f); skerry(p, 13, 15, 9.5, 12, 1, f); skerry(p, 27, 20, 4, 4.5, 2, f); skerry(p, 6, 28, 3.6, 2.6, 3, f); },
  /** 2 x 2. Low ledges, one behind the other. */
  reefb(p, f) { skerry(p, 8, 8, 6.4, 3.4, 11, f); skerry(p, 22, 14, 8, 5.5, 12, f); skerry(p, 11, 22, 4, 3, 13, f); skerry(p, 25, 27, 4.6, 2.6, 14, f); },
  /** 2 x 2. A stack that a gull has claimed. */
  reefc(p, f) { skerry(p, 9, 10, 3.2, 3, 21, f); skerry(p, 21, 18, 8.6, 14, 22, f); skerry(p, 8, 25, 5.4, 4.6, 23, f); skerry(p, 28, 28, 2.6, 2, 24, f); },
  /** 2 x 2. Four that lean the same way. */
  reefd(p, f) { skerry(p, 22, 8, 7.4, 6.6, 31, f); skerry(p, 7, 13, 5.6, 8, 32, f); skerry(p, 18, 21, 3, 2.4, 33, f); skerry(p, 27, 26, 4, 5, 34, f); },
  /** 2 x 1. The last of a row that begins on the beach. */
  reefe(p, f) { skerry(p, 9, 10, 6.4, 5, 41, f); skerry(p, 24, 12, 5, 7.6, 42, f); },
  /** 2 x 1. Two far out. */
  reeff(p, f) { skerry(p, 11, 10, 8, 7, 51, f); skerry(p, 25, 12.4, 3.4, 2.4, 52, f); },
  /** 1 x 1. One by itself. */
  reefg(p, f) { skerry(p, 8, 11, 5.4, 7.4, 61, f); },
  /** 4 x 1. The swell at the rim of the sea: long backs of water that rise, whiten along the crest and sink. */
  swell(p, f) {
    for (const [x0, y0, n, k] of [[2, 6, 25, 0], [35, 4, 22, 2], [21, 12, 19, 1], [47, 11, 21, 3]] as const) {
      const t = (f + k) % 4, open = [0.5, 1, 1, 0.75][t]!;
      for (let i = 0; i < n; i++) {
        const u = Math.abs((i + 0.5) / n - 0.5) * 2;
        if (u > open) continue;
        const x = (x0 + i) % 64, y = y0 + Math.round(u * u * 2.6) - (t === 2 ? 1 : 0);
        p.px(x, y, t === 0 ? '#6ba6c6' : u < 0.4 && hash(i >> 1, k + t * 7, 97) < 0.8 ? FOAM : u < 0.75 ? '#a9d6e8' : '#8fc4da');
        if (u < 0.8) p.px(x, y + 1, '#6ba6c6');
        if (u < 0.7) p.px(x, y + 2, '#3a6f99');
        if (u < 0.45 && t === 2) p.px(x, y + 3, '#3a6f99');
      }
    }
  },
  /** 7 x 1. A step in the beach: it comes out of the foot of the cliff as a fold in the sand, breaks off over a low face of sandstone and runs out again. */
  sandstep(p) { shelf(p, 26, 9, [[37, 0.3, 6], [58, -0.4, 9], [63, 0.2, 4], [82, 0.5, 5]], [[41, 1.6], [45, 2.4], [86, 1.7]], 5); },
  /** 5 x 1. The next one: it begins as a fold in the sand and runs into the cliff in the east. */
  sandstep2(p) { shelf(p, 0, 9, [[27, -0.3, 5], [34, 0.4, 8], [55, -0.2, 9]], [[62, 2.2], [66, 1.5]], 9); },
  /** 3 x 3. The same bridge lying across the lava: one deck of planks between two iron rails, a plate on either bank, the hinge in the east. */
  ironspan(p) {
    for (let x = 0; x < 48; x++) for (let y = 3; y < 46; y++) {
      const n = Math.floor(x / 4), k = x % 4, c = hash(n, 3, 5) < 0.35 ? mix(OAK.base, OAK.dark, 0.45) : OAK.base, joint = (y + Math.floor(hash(n, 4, 5) * 20)) % 26 === 0;
      p.px(x, y, k === 0 ? OAK.light : k === 3 ? OAK.deep : joint ? OAK.dark : c);
    }
    const iron = (x: number, y: number, w: number, h: number): void => { p.rect(x, y, w, h, '#6f6d7b'); p.rect(x, y, w, 1, '#b8b6c2'); p.rect(x, y + h - 1, w, 1, '#3f3d4a'); };
    for (const x of [1, 22, 43]) { p.rect(x, 5, 4, 39, '#6f6d7b'); p.rect(x, 5, 1, 39, '#b8b6c2'); p.rect(x + 3, 5, 1, 39, '#3f3d4a'); for (const y of [9, 19, 29, 39]) p.px(x + 1, y, OUT); }
    // rails: a low kerb on the far side, a higher one with its shaded front on the near side
    p.rect(0, 1, 48, 1, OUT); iron(0, 2, 48, 3); p.rect(0, 5, 48, 1, '#150f1f66');
    for (let x = 0; x < 48; x++) if (x % 8 < 6) p.px(x, 6, OAK.dark);
    iron(0, 41, 48, 3); p.rect(0, 44, 48, 2, '#4b4957'); p.rect(0, 46, 48, 1, OUT); p.rect(0, 47, 48, 1, '#150f1f66');
    for (const x of [2, 12, 23, 34, 44]) { p.px(x, 3, '#26242e'); p.px(x, 42, '#26242e'); }
    for (const y of [1, 40]) piece(p, (q) => { q.rect(44, y, 4, 7, CINDER.base); q.rect(44, y, 4, 2, CINDER.hi); });
  },
  /** 1 x 2. The gallows the bridge leaned on when it was up: an iron post on a block of stone, a wheel with a chain, and the clamp of the cable. */
  gallows(p) {
    p.poly([10, 28, 15, 24, 16, 30, 12, 31], '#150f1f4c');
    piece(p, (q) => { q.rect(4, 25, 9, 5, CINDER.base); q.rect(4, 25, 9, 2, CINDER.hi); q.rect(11, 27, 2, 3, CINDER.dark); q.rect(7, 4, 3, 21, '#6f6d7b'); q.rect(7, 4, 1, 21, '#b8b6c2'); q.rect(9, 5, 1, 20, '#3f3d4a'); q.rect(2, 3, 11, 3, '#6f6d7b'); q.rect(2, 3, 11, 1, '#b8b6c2'); q.line(4, 6, 7, 10, '#5e5c6a'); });
    piece(p, (q) => { q.ell(3, 7.5, 2.4, 2.4, '#8a8896'); q.px(2, 7, '#3f3d4a'); q.px(3, 7, '#3f3d4a'); });
    for (let y = 10; y < 22; y++) p.px(2 + (y % 2), y, y % 2 ? '#d5d2cc' : '#5e5c6a');
  },
  /** 2 x 1. The crack in the foot of the cliff that the lava wells out of: narrow above, as wide as its bed below. */
  lavacrack(p, f) {
    for (let y = 2; y < 16; y++) for (let x = 0; x < 32; x++) {
      const t = (y - 2) / 13, mid = 15.5 + Math.sin(y * 0.7) * 1.2 * (1 - t), half = 1 + t * t * 12.5 + (hash(1, y >> 1, 101) - 0.5) * 1.6 * (1 - t) + t * 1.6, d = Math.abs(x + 0.5 - mid) / half;
      if (d > 1) { if (d * half < half + 1.3) p.px(x, y, '#2a1518'); else if (d * half < half + 3 && t > 0.15) p.px(x, y, '#d07a3c55'); else if (d * half < half + 5 && t > 0.3) p.px(x, y, '#d07a3c28'); continue; }
      const heat = d + (hash(x >> 1, (y - f + 8) >> 1, 102) - 0.5) * 0.34;
      p.px(x, y, d > 0.94 ? '#8a3a28' : heat < 0.34 ? '#fff3c0' : heat < 0.6 ? '#fbe08a' : heat < 0.86 ? '#f1a64e' : '#d9823f');
    }
    // two plates of crust that have just broken off
    for (const [x, y, w] of [[7, 13, 3], [21, 12, 4]] as const) { const o = f % 2; p.rect(x, y + o, w, 2, '#5e2018'); p.rect(x, y + o, w - 1, 1, '#8a3a28'); }
  },
  /** 1 x 1. Where the brook comes out from under the field: a little arch of stones. */
  culvert(p, f) {
    piece(p, (q) => {
      q.rect(1, 0, 14, 9, STONE.base); for (const [x, y, w] of [[1, 0, 5], [6, 0, 4], [10, 0, 5], [1, 4, 3], [12, 4, 3]] as const) { q.rect(x, y, w, 1, STONE.hi); q.rect(x, y + 3, w, 1, STONE.dark); q.rect(x + w - 1, y, 1, 4, STONE.dark); }
      for (const x of [1, 12]) { q.rect(x, 8, 3, 1, STONE.dark); q.rect(x, 5, 1, 3, STONE.light); }
      q.ell(8, 8, 4, 4, '#17141c'); q.rect(4, 8, 8, 2, '#17141c');
    }, '#3a3638');
    for (let y = 7; y < 12; y++) for (let x = 4; x < 12; x++) p.px(x, y, (x * 3 + y - f * 2 + 40) % 7 < 2 ? '#a9d6e8' : y < 9 ? '#2f6790' : '#4a82ad');
    for (const [x, y] of [[3, 11], [5, 12], [8, 12 + f], [10, 12], [12, 11]] as const) p.rect(x, y, 2, 1, FOAM);
    p.rect(1, 9, 3, 1, '#5d7a52'); p.rect(12, 9, 2, 1, '#5d7a52');
  },
  /** 3 x 1. An old sill across the river: one long beam between stakes, the water held behind it, slipping over its whole edge and white below. */
  weir(p, f) {
    // behind it the water stands high and still
    for (let y = 0; y < 5; y++) for (let x = 0; x < 48; x++) p.px(x, y, y === 4 ? '#c9ebe8' : y === 3 ? '#a9d6e8' : y > 0 && (x * 3 + y * 11) % 23 < 6 ? '#6ba6c6' : '#4a82ad');
    for (let x = 0; x < 48; x++) {
      p.px(x, 5, OAK.hi); p.px(x, 6, x % 17 === 5 ? OAK.dark : OAK.light);
      // it slips over in one sheet, in threads of light and dark that hang from the beam, and strikes white
      const t = hash(x, 3, 98), c = t < 0.3 ? '#a9d6e8' : t < 0.62 ? '#8fc4da' : '#6ba6c6';
      for (let y = 7; y < 12; y++) p.px(x, y, y === 7 ? (t < 0.45 ? '#e9f5f1' : OAK.deep) : t < 0.3 && (y + f * 2 + (x >> 1)) % 5 < 2 ? FOAM : y === 8 ? mix(c, '#24445e', 0.35) : c);
      const top = 11 + (hash(x >> 2, f, 98) < 0.5 ? 0 : 1);
      for (let y = top; y < 14; y++) p.px(x, y, y === 13 && hash(x >> 1, 2 + f, 98) < 0.5 ? '#a9d6e8' : FOAM);
      p.px(x, 14, hash((x + f) >> 2, 7, 98) < 0.55 ? '#a9d6e8' : '#5f9dbf'); if (hash((x + f * 2) >> 2, 9, 98) < 0.3) p.px(x, 15, FOAM);
    }
    for (const [x, t] of [[1, 0], [15, 1], [30, 0], [43, 1]] as const) { piece(p, (q) => { q.rect(x, t + 1, 4, 11 - t, OAK.base); q.rect(x, t + 1, 1, 11 - t, OAK.light); q.rect(x + 3, t + 1, 1, 11 - t, OAK.dark); q.rect(x, t + 1, 4, 1, OAK.hi); }, '#33241d'); p.rect(x - 1, 12, 6, 1, FOAM); }
  },
  /** 6 x 8. The ship, bow up and to the left: far side, stern, keel in the sand, mast and rag. The near side is `wreckfront`. */
  wreck(p) {
    // the keelson runs the length of the hold, frames lie across it, all of it half under the sand
    const bury = (x: number, y: number): boolean => Math.sin(x * 0.21 + 1) + Math.sin(x * 0.47 + y) * 0.5 > 1.02;
    for (const x of [22, 35, 48, 61, 73]) for (let k = -8; k <= 8; k++) {
      const X = x + Math.round(k * 0.18), y = 92 + k; if (Math.abs(k) > 5 + hash(x, k > 0 ? 1 : 2, 44) * 3) continue;
      p.rect(X, y, 3, 1, TIMBER.dark); p.px(X, y, TIMBER.base); p.px(X + 3, y, '#b98a4f');
    }
    for (let x = 12; x < 80; x++) { const y = 90 + Math.round((x - 46) * 0.03); if (bury(x, 0)) continue; p.rect(x, y, 1, 4, TIMBER.base); p.px(x, y, TIMBER.hi); p.px(x, y + 3, TIMBER.deep); p.px(x, y + 4, '#b98a4f'); if (x % 13 === 5) p.px(x, y + 1, TIMBER.deep); }
    // far side: planking with holes in it
    piece(p, (q) => {
      planks(q, [3, 40, 28, 45, 54, 49, 68, 56, 80, 70, 95, 88, 95, 128, 83, 128, 82, 96, 70, 81, 58, 69, 30, 66, 6, 78, 2, 60], TIMBER, 0.22, 5, 4);
      for (const pts of [[17, 46, 29, 48, 27, 57, 21, 55], [41, 57, 53, 60, 50, 66, 43, 65], [72, 66, 80, 76, 77, 81, 70, 73]]) q.poly(pts, null as unknown as string);
      for (const [x, y] of [[36, 52], [60, 58], [86, 100], [10, 62]] as const) { q.rect(x, y, 2, 1, TIMBER.deep); q.px(x, y + 1, TIMBER.deep); }
      // the stern is torn off: every plank ends somewhere else, the lowest reach furthest
      for (let y = 60; y < 128; y++) { const n = Math.floor(y / 4), end = 87 + Math.floor(hash(n, 7, 45) * 4) + (n % 2 ? 3 : 0); for (let x = end + (y % 4 === 1 ? 0 : -1); x < 96; x++) q.px(x, y, null); }
    });
    // ribs, higher than a man, bending inwards
    for (const [x, y, top, r] of [[16, 72, 26, 2.8], [33, 66, 27, 3], [51, 68, 29, 3], [68, 78, 36, 3], [84, 96, 56, 2.8]] as const)
      piece(p, (q) => limb(q, [x, y, x - 3, (y + top) / 2 + 4, x - 1, top + 7, x + 5, top], r, 1.5, TAR));
    // the stem, curling
    piece(p, (q) => limb(q, [9, 78, 5, 62, 4, 44, 8, 34, 3, 30], 3.6, 2, TIMBER));
    // the mast leans out of the hold; what is left of the sail
    piece(p, (q) => limb(q, [46, 76, 38, 40, 29, 1], 3.2, 1.9, OAK));
    piece(p, (q) => limb(q, [12, 19, 34, 13, 57, 6], 1.8, 1.4, OAK));
    piece(p, (q) => {
      q.poly([14, 20, 32, 15, 54, 9, 53, 22, 49, 19, 48, 31, 43, 26, 41, 38, 36, 29, 33, 24, 28, 34, 25, 26, 20, 30, 19, 24, 15, 27], '#e4dcc4');
      q.map((x, y) => ((x * 2 + y) % 11 < 2 ? '#c2b698' : (x + y * 3) % 17 === 0 ? '#cfc4a8' : undefined));
      q.rect(37, 17, 7, 6, '#b8684e'); q.rect(37, 17, 7, 1, '#d08a6c');
    }, '#6b5a48');
    piece(p, (q) => limb(q, [36, 32, 33, 18], 2.3, 2.1, OAK), '#6b4a2f');
    p.line(29, 3, 76, 58, '#6e5a44'); p.line(28, 4, 8, 33, '#6e5a44');
  },
  /** 6 x 2. Near side of the hull, drawn over whoever stands behind it. */
  wreckfront(p) {
    piece(p, (q) => {
      planks(q, [1, 3, 9, 7, 22, 14, 50, 18, 80, 17, 95, 6, 95, 32, 14, 32, 5, 22], TIMBER, 0, 5, 7);
      for (const pts of [[26, 10, 40, 13, 37, 24, 30, 24], [61, 20, 73, 20, 71, 27, 62, 27]]) q.poly(pts, '#2a1c1a');
      q.poly([28, 19, 34, 17, 39, 20, 38, 24, 29, 24], '#a87f4c'); q.rect(30, 18, 6, 1, '#cc9c58');
      q.rect(12, 20, 2, 1, TIMBER.deep); q.rect(80, 22, 2, 1, TIMBER.deep); q.rect(50, 28, 2, 1, TIMBER.deep);
      for (let y = 0; y < 32; y++) { const n = Math.floor(y / 4), end = 87 + Math.floor(hash(n, 9, 46) * 4) + (n % 2 ? 3 : 0); for (let x = end + (y % 4 === 1 ? 0 : -1); x < 96; x++) q.px(x, y, null); }
    });
    for (const [x, top] of [[24, 5], [44, 7], [57, 6], [76, 3]] as const) piece(p, (q) => limb(q, [x, 31, x - 1, 18, x + 3, top], 2.7, 1.5, TAR));
    // it lies in the sea up to its lowest planks: they are black with wet, and the swell breaks white along them
    for (let x = 1; x < 95; x++) {
      const line = Math.round(26.5 + Math.sin(x * 0.23) * 1.1 + Math.sin(x * 0.61 + 1) * 0.6 - Math.max(0, 6 - x) * 0.7), dry = p.get(x, line) === null;
      for (let y = line - 5; y <= line; y++) { const c = p.get(x, y); if (c !== null) p.px(x, y, mix(c, '#241f2c', y > line - 2 ? 0.55 : 0.32)); }
      for (let y = line + 1; y < 32; y++) p.px(x, y, null);
      if (dry && (x < 5 || x > 91)) continue;
      const g = hash(x >> 2, 1, 48);
      p.px(x, line + 1, FOAM); if (g < 0.62) p.px(x, line + 2, g < 0.3 ? FOAM : '#a9d6e8'); p.px(x, line + 3, '#3a6f99'); if (hash(x >> 3, 2, 48) < 0.4 && line + 4 < 32) p.px(x, line + 4, '#a9d6e8');
    }
  },
  /** 2 x 2. A round wet rock with a seal on it. */
  sealrock1(p, f) {
    surf(p, 16, 24, 15, 7, f);
    stoneAt(p, 16, 22, 13.5, 8, WET, 3); weed(p, 4, 24, 6); weed(p, 21, 26, 5);
    piece(p, (q) => {
      const c: Tone = { deep: '#3c3a46', dark: '#5a5866', base: '#7d7c88', light: '#a5a6ac', hi: '#d5d8d4' };
      limb(q, [28, 13, 23, 17, 16, 17, 11, 13, 10, 8], 3, 3.6, c); limb(q, [28, 13, 30, 9], 1.6, 1.3, c);
      q.ell(9.5, 7, 4, 3.6, c.base); q.rect(7, 4, 4, 1, c.hi); q.rect(5, 8, 4, 2, c.light); q.px(5, 8, OUT); q.px(8, 6 , OUT); q.px(11, 6, OUT);
      if (f) q.px(4, 6, c.light);
      for (const [x, y] of [[17, 15], [21, 16], [14, 18]] as const) q.px(x, y, c.dark);
      // the flipper it leans on, the fold of the belly
      q.poly([12, 16, 16, 16, 15, 21, 10, 22], c.dark); q.line(12, 16, 10, 21, c.light); q.line(16, 19, 23, 19, c.deep);
    });
  },
  /** 2 x 2. A lower rock, a smaller seal lying on its back. */
  sealrock2(p, f) {
    surf(p, 15, 25, 13, 5.5, f);
    stoneAt(p, 15, 24, 11.5, 6, WET, 5); weed(p, 7, 26, 5);
    piece(p, (q) => {
      const c: Tone = { deep: '#6b5a50', dark: '#94806c', base: '#c0ab90', light: '#dccbae', hi: '#f8eed4' };
      limb(q, [5, 14, 10, 18, 17, 18, 23, 16], 1.6, 3.6, c); q.ell(23.5, 15, 3.6, 3.4, c.light); q.px(23, 14, OUT); q.px(26, 14, OUT); q.px(25, 16, OUT);
      limb(q, f ? [16, 17, 15, 12] : [16, 17, 18, 12], 1.6, 1.2, c); q.px(4, 13, c.base); q.px(4, 16, c.base);
    });
  },
  /** 2 x 1. The last rock: flat and empty. */
  sealrock3(p, f) { surf(p, 13, 9, 12, 6, f); stoneAt(p, 13, 9, 10, 5, WET, 8); weed(p, 4, 11, 5); },
  /** 4 x 3. Three boats laid up for the winter, keel to the sky, one beside the other in the lee of the cliff: a sharp bow to the left, the keel along the ridge, the square board of the stern to the right. */
  keelboats(p) {
    const boat = (x: number, y: number, w: number, h: number, b: Tone, band: string, seed: number): void => {
      const n = w - 8; // where the stern board begins
      // the ridge climbs out of a point; the rim touches the sand at bow and stern and is hollow between
      const ridge = (i: number): number => { const u = Math.min(1, i / (w * 0.4)); return h * (1 - Math.sin(u * 1.5708) ** 0.74); };
      const rim = (i: number): number => h - Math.round(Math.sin(Math.min(1, Math.max(0, (i - 4) / (n - 6))) * Math.PI) * 1.6);
      shadow(p, x + w / 2 + 2, y + h + 0.6, w / 2, 2.4);
      for (let i = 4; i < n; i++) for (let j = rim(i); j <= h; j++) p.px(x + i, y + j, '#241a1c');
      piece(p, (q) => {
        for (let i = 0; i <= n; i++) {
          const t = ridge(i), low = rim(i), m = low - t;
          for (let j = Math.ceil(t); j < Math.max(low, Math.ceil(t) + 1); j++) {
            // four strakes that all run together in the bow
            const k = ((j - t) / m) * 4, row = Math.floor(k), edge = (k - row) * m < 4;
            let c = row === 0 ? b.light : row === 1 ? b.base : row === 2 ? b.base : b.dark;
            if (edge && row > 0 && m > 6) c = row < 3 ? b.dark : b.deep;
            else if (hash((i + row * 11) >> 3, row, seed) < 0.16) c = mix(c, b.dark, 0.4);
            if (low - j < 3 && low - j > 0) c = low - j === 2 ? lighten(band, 0.3) : band;
            q.px(x + i, y + j, c);
          }
        }
        // the board of the stern, turned towards us
        const X = x + n, d = h - 1;
        q.poly([X, y, X + 3, y + 1, X + 6, y + d * 0.42, X + 7, y + d, X, y + d], b.hi);
        for (let j = 0; j <= d; j++) for (let i = 0; i < 9; i++) { const c = q.get(X + i, y + j); if (c === b.hi) q.px(X + i, y + j, i === 0 ? b.deep : j % 4 === 3 ? b.dark : i > 5 ? b.base : j % 4 === 0 ? b.hi : b.light); }
      });
      // the keel: a bar of its own from the point of the bow to a fin before the stern
      piece(p, (q) => {
        for (let i = 1; i < n + 2; i++) { const a = Math.round(ridge(i)), z = Math.round(ridge(i - 1)); for (let j = a; j <= Math.max(a, z - 1); j++) q.px(x + i, y + j - 1, i > n * 0.5 ? b.hi : b.light); }
        q.poly([x + n - 9, y - 1, x + n, y - 4, x + n + 2, y - 4, x + n + 2, y - 1], b.base); q.line(x + n - 8, y - 2, x + n + 1, y - 4, b.hi);
      }, b.deep);
    };
    boat(24, 13, 37, 13, OAK, '#5f95b4', 3);
    boat(11, 22, 39, 13, FRESH, '#b8574a', 2);
    boat(0, 32, 41, 13, TIMBER, '#d8d2bc', 1);
  },
  /** 3 x 2. A boat that is only bones yet: ribs on a keel, two trestles, three planks on. */
  boatframe(p) {
    shadow(p, 24, 29, 22, 3);
    for (const x of [9, 34]) piece(p, (q) => { limb(q, [x, 22, x - 4, 31], 1.3, 1.3, OAK); limb(q, [x + 3, 22, x + 7, 31], 1.3, 1.3, OAK); q.rect(x - 4, 21, 12, 3, OAK.light); q.rect(x - 4, 23, 12, 1, OAK.dark); });
    piece(p, (q) => limb(q, [2, 7, 5, 15, 11, 19, 37, 19, 43, 14, 46, 5], 1.8, 1.8, FRESH));
    for (const [x, h] of [[11, 12], [17, 14], [23, 14], [29, 14], [35, 12]] as const) piece(p, (q) => limb(q, [x, 19, x - 3, 19 - h * 0.45, x - 2, 19 - h], 1.3, 1.1, FRESH), '#5c4028');
    piece(p, (q) => { q.poly([5, 14, 24, 17, 24, 20, 8, 18], FRESH.light); q.poly([5, 14, 24, 17, 24, 18, 6, 15], FRESH.hi); }, '#5c4028');
    p.px(12, 17, OUT); p.px(18, 18, OUT);
  },
  /** 3 x 2. A boat on its side with a hole in it. */
  holedboat(p) {
    shadow(p, 24, 28, 23, 3.5);
    piece(p, (q) => {
      planks(q, [1, 9, 8, 14, 24, 17, 40, 14, 47, 6, 45, 18, 38, 27, 24, 30, 9, 27, 3, 19], TIMBER, 0, 4, 11);
      q.poly([1, 9, 8, 14, 24, 17, 40, 14, 47, 6, 38, 9, 24, 11, 10, 9], '#33262a');
      q.rect(15, 11, 2, 5, TIMBER.dark); q.rect(31, 10, 2, 5, TIMBER.dark);
    });
    p.line(1, 9, 8, 14, TIMBER.hi); p.line(8, 14, 24, 17, TIMBER.hi); p.line(24, 17, 40, 14, TIMBER.hi); p.line(40, 14, 46, 7, TIMBER.hi);
    p.poly([17, 20, 21, 18, 24, 21, 28, 19, 31, 23, 28, 27, 23, 26, 18, 27], '#17121c');
    for (const [a, b, c, d] of [[17, 20, 21, 18], [24, 21, 28, 19], [31, 23, 28, 27]] as const) p.line(a, b, c, d, TIMBER.hi);
    p.line(20, 24, 27, 22, '#4a3a38');
  },
  /** 3 x 2. A carved fish as long as a man: two short chains hold it to an iron bar on the ridge, its shadow lies on the tiles. */
  bigfish(p) {
    const fish = new Pix(p.w, p.h);
    piece(fish, (q) => {
      q.poly([1, 19, 6, 12, 16, 8, 28, 9, 38, 16, 46, 8, 47, 18, 44, 20, 47, 30, 38, 23, 27, 29, 13, 29, 4, 25], '#d99a4a');
      q.map((x, y, c) => (y > 24 && x < 38 ? '#b06f34' : y < 13 && x < 36 ? '#f4c878' : c));
      q.poly([15, 8, 27, 9, 24, 5, 19, 5], '#c4584a'); q.rect(19, 5, 4, 1, '#e08a6c'); q.poly([17, 29, 25, 29, 22, 31], '#c4584a');
      for (let y = 13; y < 25; y += 4) for (let x = 13 + (y % 8 ? 0 : 3); x < 35; x += 6) { q.px(x, y, '#8a5228'); q.px(x + 1, y + 1, '#8a5228'); q.px(x, y + 2, '#8a5228'); q.px(x + 2, y, '#f4c878'); }
      for (const [a, b, c, d] of [[41, 15, 45, 11], [41, 19, 45, 18], [41, 22, 45, 26]] as const) q.line(a, b, c, d, '#8a5228');
      q.line(11, 11, 10, 26, '#8a5228'); q.ell(6.5, 17, 2.2, 2.2, '#fff6e0'); q.px(6, 17, OUT); q.px(7, 17, OUT); q.px(6, 16, OUT); q.line(2, 21, 7, 22, '#6b3a24');
    });
    const cast = '#150f1f66';
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (fish.get(x - 2, y - 3) !== null) p.px(x, y, cast);
    // the bar on two feet that are nailed to the ridge
    p.rect(8, 5, 33, 1, cast);
    piece(p, (q) => { q.rect(7, 2, 34, 2, '#5e5c6a'); q.rect(7, 2, 34, 1, '#a8a6b4'); for (const x of [7, 38]) { q.rect(x, 1, 3, 5, '#5e5c6a'); q.rect(x, 1, 1, 5, '#a8a6b4'); q.px(x + 1, 4, '#26242e'); } });
    for (const x of [13, 33]) for (let y = 4; y < (x < 20 ? 9 : 13); y++) { p.px(x + (y % 2), y, '#d5d2cc'); p.px(x + 1 - (y % 2), y, '#5e5c6a'); }
    fish.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
  },
  /** 3 x 3. A willow: a forked trunk under a round crown, boughs hanging to the grass in tresses of different length. */
  willowtree(p) { weeping(p, 24, 34, [[24, 9.5, 9.5, 8.5], [13.5, 13, 8.5, 7.6], [34.5, 13, 8.5, 8], [7, 18.5, 5.4, 5.2], [41, 18.6, 5.4, 5.2], [18, 18, 8, 6], [30, 18.4, 8, 6]], [[2.5, 19, 21, 5], [8, 21, 25, 6], [14, 22, 17, 6], [20, 22, 7, 5], [28, 22, 9, 5], [34, 22, 20, 6], [40, 21, 24, 6], [45.5, 19, 19, 5]], 5, 1); },
  /** 2 x 2. A young one. */
  willowlet(p) { weeping(p, 16, 25, [[16, 7, 7, 6], [9, 10, 6, 5.4], [23, 10, 6, 5.4], [5.4, 13, 4, 3.6], [26.6, 13, 4, 3.6], [16, 12.6, 7, 4.6]], [[2.5, 14, 13, 4], [6, 15, 17, 5], [10, 16, 15, 5], [13.5, 16, 12, 4], [20, 16, 6, 4], [24, 15, 15, 5], [29, 14, 12, 4]], 3, 4); },
  /** 5 x 1. The cable that carries the spark: from the head of the coil (first tile) over a post, slack across the gorge to an iron clamp on the far wall. */
  sparkcable(p) {
    const y = (x: number): number => (x < 24 ? 3 + ((x - 8) / 16) * -1 + Math.sin(((x - 8) / 16) * Math.PI) * 2 : 2 + Math.sin(((x - 24) / 47) * Math.PI) * 6);
    piece(p, (q) => { q.rect(23, 3, 4, 12, OAK.base); q.rect(23, 3, 1, 12, OAK.light); q.rect(26, 3, 1, 12, OAK.dark); q.px(24, 9, OAK.deep); q.rect(21, 14, 8, 1, OAK.dark); });
    for (let x = 8; x < 72; x++) { const v = Math.round(y(x)); p.px(x, v, '#eab078'); p.px(x, v + 1, '#8a4a30'); }
    piece(p, (q) => { q.rect(23, 0, 4, 4, '#c9803e'); q.rect(23, 0, 4, 1, '#f8d49a'); q.rect(23, 3, 4, 1, '#8a4a30'); q.rect(71, 0, 5, 6, '#5e5c6a'); q.rect(71, 0, 5, 1, '#a8a6b4'); q.rect(70, 1, 2, 3, '#c9803e'); q.px(74, 2, '#26242e'); q.px(74, 4, '#26242e'); });
  },
  /** 5 x 1. The copper cable of the lift at L6: from the coil (last tile) over both posts, slack across the gap, with the chain the basket hangs on. */
  liftcable(p) {
    // two stretches, each a little slack, that meet where the weight pulls them down
    const part = (x: number, x0: number, y0: number, x1: number, y1: number, sag: number): number => { const t = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag; };
    const at = (x: number): number => (x < 8 ? 2 : x < 40 ? part(x, 8, 2, 40, 9, 1.2) : x < 56 ? part(x, 40, 9, 56, 2, 0.6) : part(x, 56, 2, 71, 5, 1.2));
    for (let x = 6; x < 72; x++) { const y = Math.round(at(x)); p.px(x, y, '#e0a060'); p.px(x, y + 1, '#8a4a30'); }
    for (const x of [5, 53]) { p.rect(x, 0, 6, 3, '#c9803e'); p.rect(x, 0, 6, 1, '#f8d49a'); }
    // the runner on the cable, and the rope down to the basket
    p.rect(38, 7, 5, 3, '#231d26'); p.rect(39, 8, 3, 1, '#c9c4bc'); p.px(40, 9, '#726c80');
    for (let y = 10; y < 16; y++) { p.px(39, y, y % 2 ? '#c9b48a' : '#efe0b8'); p.px(40, y, '#7d6a4a'); }
  },
  /** 1 x 5. The bridge drawn up: we see the under side of its planks, two beams and a cross of iron; it leans against the cliff, its foot in a great hinge at the edge of the lava. */
  upbridge(p) {
    for (let y = 0; y < 32; y++) p.rect(0, y, 16, 1, '#3b3541'); // the cliff behind its top
    p.rect(0, 32, 16, 48, '#4a4550');
    // its shadow falls long over the ash
    for (let y = 5; y < 76; y++) p.rect(13, y, 3, 1, '#1b1820');
    piece(p, (q) => {
      for (let y = 3; y < 71; y++) {
        const r = Math.floor((y - 3) / 4), k = (y - 3) % 4, c = hash(r, 3, 5) < 0.35 ? mix(OAK.base, OAK.dark, 0.45) : OAK.base, far = Math.max(0, (y - 30) / 90);
        for (let x = 2; x < 12; x++) q.px(x, y, mix(k === 0 ? OAK.light : k === 3 ? OAK.deep : c, OAK.deep, far));
        q.px(12, y, OAK.deep); // the thickness of the deck
      }
      for (const [y0, y1] of [[7, 36], [40, 69]] as const) for (let i = 0; i <= y1 - y0; i++) { const x = 3 + Math.round((i / (y1 - y0)) * 7); for (const X of [x, 13 - x]) { q.px(X, y0 + i, '#8a8896'); q.px(X + 1, y0 + i, '#4b4957'); } }
      for (const y of [3, 37, 68]) { q.rect(1, y, 12, 4, '#6f6d7b'); q.rect(1, y, 12, 1, '#b8b6c2'); q.rect(1, y + 3, 12, 1, '#3f3d4a'); for (const x of [2, 10]) q.px(x, y + 2, OUT); }
    });
    // the hinge: a drum between two blocks of stone
    piece(p, (q) => { q.rect(1, 72, 13, 5, '#5e5c6a'); q.rect(1, 72, 13, 1, '#b8b6c2'); q.rect(1, 76, 13, 1, '#3f3d4a'); for (const x of [0, 11]) { q.rect(x, 70, 4, 9, CINDER.base); q.rect(x, 70, 4, 2, CINDER.hi); q.rect(x + 3, 72, 1, 7, CINDER.dark); } });
  },
  /** 4 x 6. The lighthouse: a tapering shaft with one faded band, a dark lamp room under a small dome, a sanded-up door. */
  lighthouse(p) {
    // the rock it stands on
    headrock(p);
    piece(p, (q) => {
      for (let y = 26; y < 86; y++) {
        const hw = 9.5 + ((y - 26) / 60) * 6.5;
        for (let x = Math.ceil(32 - hw); x < 32 + hw; x++) {
          const u = (x + 0.5 - 32) / hw, band = y > 43 && y < 55;
          const t: Tone = band ? { deep: '#7a4a48', dark: '#a0635a', base: '#c08474', light: '#d3a08c', hi: '#e6c4ae' } : WHITE;
          let c = u < -0.72 ? t.light : u < -0.25 ? t.hi : u < 0.3 ? t.light : u < 0.65 ? t.base : u < 0.86 ? t.dark : t.deep;
          if ((y % 7 === 0 && hash(x >> 2, y, 5) < 0.45) || (band && hash(x >> 1, y >> 1, 8) < 0.14)) c = t.base;
          q.px(x, y, c);
        }
      }
    }, '#5e5c6a');
    for (const [x, y] of [[31, 34], [33, 62]] as const) { p.rect(x - 1, y - 1, 5, 8, '#8b8f9c'); p.rect(x, y, 3, 6, '#26242e'); p.px(x, y, '#4a5a72'); }
    // gallery, dark panes, dome
    piece(p, (q) => { q.rect(18, 23, 28, 4, '#5e5c6a'); q.rect(18, 23, 28, 1, '#a8a6b4'); for (let x = 18; x < 46; x += 3) q.rect(x, 19, 1, 4, '#5e5c6a'); q.rect(18, 19, 28, 1, '#8a8896'); });
    piece(p, (q) => { q.rect(23, 9, 18, 14, '#1d2733'); for (const x of [23, 28, 34, 40]) q.rect(x, 9, 1, 14, '#8a8896'); q.line(25, 19, 27, 12, '#41566a'); q.line(30, 20, 33, 11, '#41566a'); q.px(36, 13, '#41566a'); q.rect(30, 17, 4, 4, '#33313b'); });
    piece(p, (q) => { q.ell(32, 9, 11.5, 7, '#8f4a42'); q.rect(20, 9, 24, 8, null); q.rect(21, 7, 22, 2, '#6e3a38'); q.rect(25, 3, 6, 1, '#c88070'); q.rect(23, 5, 4, 1, '#b56a5c'); q.rect(31, 0, 2, 3, '#8a8896'); });
    // the door: boards nailed over it, the dune up to its latch
    piece(p, (q) => { q.rect(26, 69, 12, 16, '#5e4532'); for (let x = 26; x < 38; x += 3) q.rect(x, 69, 1, 16, '#3f2d22'); q.rect(26, 69, 12, 1, '#85684c'); });
    piece(p, (q) => q.poly([22, 72, 41, 77, 41, 80, 22, 75], '#c9a878'), '#5c4028');
    // sand blown against it: a drift with a soft crest, grained like the beach, that spills over the rock and runs out into it
    for (let x = 13; x < 57; x++) {
      const top = x < 28 ? 92 - Math.sin(((x - 13) / 15) * 1.57) * 12 : 80 + (1 - Math.cos(((x - 28) / 29) * 1.57)) * 13, crest = Math.round(top + (hash(x >> 1, 1, 63) - 0.5) * 1.6);
      const low = Math.min(95, Math.round(97.5 - (Math.abs(x - 34) / 21) ** 2.2 * 7 + (hash(x >> 1, 2, 63) - 0.5) * 3));
      for (let y = crest; y <= low; y++) {
        const g = hash(x, y, 64), r = Math.sin(y * 1.5 + Math.sin(x * 0.22) * 2.2 + x * 0.1);
        let c = g < 0.05 ? '#cc9c58' : g > 0.95 ? '#eecb8e' : r > 0.93 && y < 92 ? '#cfa05c' : '#dbad68';
        if (y - crest < 2 && x < 44) c = y === crest ? '#f1d69b' : '#e6be80'; else if (x < 27 - (y - crest) * 0.6 && g > 0.3) c = '#e6be80'; else if (x > 47 && g > 0.4) c = '#cc9c58';
        p.px(x, y, c);
      }
      if (low < 94 && hash(x, 3, 63) < 0.5) p.px(x, low + 1 + Math.floor(hash(x, 4, 63) * 2), '#dbad68');
    }
  },
  /** 4 x 3. The mill: stone below, boards above; its wheel has stopped in the race on the west side, the lowest paddles under water, weed on the rest. The house ends before the edge: next door is another one. */
  watermill(p) {
    piece(p, (q) => {
      for (let y = 27; y < 46; y++) for (let x = 20; x < 58; x++) {
        const r = Math.floor(y / 5), k = (x + (r % 2) * 5) % 10;
        q.px(x, y, y % 5 === 4 || k === 0 ? STONE.dark : y % 5 === 0 ? STONE.light : hash(Math.floor((x + (r % 2) * 5) / 10), r, 6) < 0.3 ? '#a8a294' : STONE.base);
      }
      q.rect(20, 43, 38, 3, STONE.dark); q.rect(56, 27, 2, 19, STONE.dark);
      planks(q, [20, 18, 58, 18, 58, 28, 20, 28], OAK, 0, 4, 2);
      q.rect(56, 18, 2, 10, OAK.dark);
    });
    piece(p, (q) => { shingles(q, 17, 1, 43, 19, '#8a6f58', '#4f3d34', '#b0927a', (y) => Math.max(0, 4 - y)); q.rect(58, 5, 2, 15, '#6a5344'); });
    dusk(p, 20, 21, 38, 1, 0.35);
    glass(p, 36, 31, 8, 7, '#6b4a2f');
    piece(p, (q) => { q.rect(48, 31, 7, 14, '#6b4a2f'); q.rect(48, 31, 7, 1, '#b58a5a'); q.rect(51, 32, 1, 13, '#4f3622'); q.px(53, 38, '#d9b480'); });
    // a sill of stones that shuts the race off from the wall, and the axle in it
    piece(p, (q) => {
      const cx = 14, cy = 27;
      for (let y = 9; y < 45; y++) for (let x = 0; x < 31; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
        const lit = a < -0.6 && a > -2.9, spoke = Math.abs(Math.sin(a * 3 + 0.4)) * d < 1.5;
        if (d < 2.8) q.px(x, y, d < 1.2 ? '#a8a6b4' : '#5e5c6a');
        else if (d > 10 && d < 12) q.px(x, y, lit ? OAK.light : OAK.base);
        else if (d >= 12 && d < 14.6 && Math.sin(a * 10 + 0.6) > -0.1) q.px(x, y, lit ? OAK.hi : OAK.dark);
        else if (d < 10.5 && spoke) q.px(x, y, lit ? OAK.base : OAK.dark);
      }
    });
    for (const [x, y, n] of [[3, 20, 6], [5, 31, 5], [24, 30, 5], [2, 28, 4], [20, 16, 3]] as const) for (let i = 0; i < n; i++) { p.px(x + (i % 3 === 2 ? 1 : 0), y + i, i % 2 ? '#5f8f4b' : '#8fb45a'); p.px(x + 1, y + i, '#4a7845'); }
    // what is under water is only guessed at, and the water lies against it
    for (let y = 36; y < 44; y++) for (let x = 0; x < 31; x++) { const c = p.get(x, y); if (c !== null && (x < 19 || y < 27)) p.px(x, y, y < 41 && Math.hypot(x + 0.5 - 14, y + 0.5 - 27) < 14.2 ? mix(c, '#44799f', 0.66 + (y - 36) * 0.06) : null); }
    for (let x = 0; x < 19; x++) if (Math.hypot(x - 14, 9) < 17 && hash(x >> 1, 1, 77) < 0.75) p.px(x, 36 + (x % 5 === 0 ? 1 : 0), FOAM);
  },
  /** 5 x 4. Home: a crooked little cottage with a lean-to, a patched roof, rod and net beside the door. The door goes into column 3. */
  cottage(p) {
    // lean-to of driftwood boards
    piece(p, (q) => { planks(q, [2, 38, 20, 36, 20, 62, 2, 62], TAR, 0, 5, 9); q.rect(6, 45, 9, 16, '#2a2230'); q.rect(6, 45, 9, 1, TAR.light); });
    piece(p, (q) => { q.poly([0, 40, 3, 34, 21, 27, 22, 34], '#7a8a72'); q.poly([0, 40, 3, 34, 21, 27, 21, 29, 4, 36], '#a8b494'); for (let x = 5; x < 21; x += 4) q.line(x, 34 - x * 0.3 + 1, x, 39 - x * 0.25, '#5c6a5a'); });
    p.rect(7, 53, 3, 8, OAK.light); p.rect(10, 50, 3, 11, OAK.base); // oars in the dark
    // walls: whitewash over a stone foot
    piece(p, (q) => {
      q.rect(20, 32, 58, 24, '#f0e4c6'); for (let i = 0; i < 26; i++) q.rect(21 + hash(i, 1, 3) * 54, 34 + hash(i, 2, 3) * 20, 2, 1, '#dccba4');
      q.rect(20, 56, 58, 7, STONE.base); for (let x = 20; x < 78; x += 7) { q.rect(x, 56, 1, 7, STONE.dark); q.rect(x + 1, 56, 6, 1, STONE.light); } q.rect(20, 60, 58, 1, STONE.dark);
      for (const x of [20, 44, 66, 76]) { q.rect(x, 32, 2, 24, OAK.dark); q.px(x, 34, OAK.light); }
    });
    // roof, sagging in the middle: every course of shingles dips by itself, with patches of other people's tiles
    piece(p, (q) => {
      for (let x = 16; x < 80; x++) {
        const dip = Math.sin(((x - 16) / 64) * Math.PI) * 2.6, end = Math.max(0, 6 - Math.min(x - 16, 79 - x));
        const course = (r: number): number => Math.round(4 + r * 4 + dip + (hash(r, 5, 33) - 0.5) * 0.9);
        for (let r = 0; r < 8; r++) for (let y = course(r); y < course(r + 1); y++) {
          if (y < 4 + end * 0.9) continue;
          const o = x + (r % 2) * 3, tab = o % 6 === 0, worn = hash(Math.floor(o / 6), r, 31), k = y - course(r);
          const c = worn < 0.15 ? '#ae4a3b' : worn > 0.85 ? '#cf6a4b' : '#c4553f';
          q.px(x, y, k === 0 ? '#7a2f33' : k === 1 ? '#a8453a' : tab ? '#96403a' : y === course(r + 1) - 1 ? '#e08a62' : c);
        }
        q.px(x, course(8), '#7a2f33');
        if (!end) { q.px(x, course(0), '#e9a07a'); q.px(x, course(0) + 1, '#c4553f'); }
      }
      q.rect(29, 15, 12, 8, '#5b86a8'); q.rect(29, 15, 12, 1, '#8fb4cc'); q.rect(29, 19, 12, 1, '#3b5c7c'); q.rect(35, 16, 1, 3, '#3b5c7c'); q.rect(32, 20, 1, 3, '#3b5c7c'); q.rect(38, 20, 1, 3, '#3b5c7c');
      q.rect(59, 23, 9, 7, '#d8b25c'); q.rect(59, 23, 9, 1, '#f0d68a'); q.rect(59, 26, 9, 1, '#a07c34'); q.px(60, 24, OUT); q.px(66, 24, OUT);
    });
    dusk(p, 22, 38, 54, 2, 0.2);
    // the chimney grows out of the slope, its cap well inside the picture
    piece(p, (q) => { q.rect(64, 3, 8, 11, STONE.base); q.rect(64, 5, 2, 9, STONE.light); q.rect(70, 5, 2, 9, STONE.dark); q.rect(66, 8, 3, 1, STONE.dark); q.rect(68, 11, 2, 1, STONE.dark); q.rect(63, 2, 10, 3, STONE.light); q.rect(63, 2, 10, 1, STONE.hi); q.rect(63, 4, 10, 1, STONE.dark); q.rect(66, 2, 4, 1, '#2a2230'); });
    dusk(p, 73, 9, 3, 7, 0.3); p.rect(63, 15, 10, 1, '#7a2f33');
    glass(p, 28, 40, 11, 11, '#5f8f8a', true); p.rect(27, 52, 13, 3, OAK.dark); for (let x = 27; x < 40; x += 2) p.px(x, 51, x % 4 === 3 ? '#e0668a' : '#5f9a4e'); for (let x = 28; x < 39; x += 3) p.px(x, 50, '#f6d76a');
    // a net on two pegs, brown with tar, floats along its hem; the rod leans beside it
    piece(p, (q) => {
      for (let y = 40; y < 55; y++) for (let x = 67; x < 74; x++) { const low = 53 - Math.abs(x - 70) * 0.8, top = 40 + (x === 70 ? 2 : Math.abs(x - 70) === 1 ? 1 : 0); if (y >= top && y <= low) q.px(x, y, (x + y) % 3 === 0 || (x - y + 90) % 3 === 0 ? '#5a4030' : '#8d6b4a'); }
      q.px(68, 53, '#c4493e'); q.px(70, 54, '#e4d8b4'); q.px(72, 53, '#c4493e'); q.px(67, 39, '#5e5c6a'); q.px(73, 39, '#5e5c6a');
    }, '#33241d');
    p.line(74, 62, 77, 33, '#4f3622'); p.line(75, 62, 78, 33, '#b58a5a');
    p.rect(44, 55, 22, 1, OAK.dark);
  },
  /** 2 x 2. A lone post and, on a rope, a crate that nobody has fetched. */
  mooredcrate(p, f) {
    piece(p, (q) => { q.rect(6, 3, 5, 12, OAK.base); q.rect(6, 3, 2, 12, OAK.light); q.ell(8.5, 3.5, 2.8, 1.8, OAK.hi); q.rect(5, 8, 7, 2, '#e2d3a4'); }); p.rect(4, 15, 9, 1, FOAM);
    const o = f % 2;
    for (let i = 0; i <= 14; i++) p.px(10 + i * 0.8, 9 + i + Math.sin((i / 14) * Math.PI) * 2, i % 3 ? '#e2d3a4' : '#a08a60');
    surf(p, 24, 27, 8, 3.5, f);
    piece(p, (q) => { q.rect(18, 17 + o, 12, 11, OAK.base); q.rect(18, 17 + o, 12, 3, OAK.hi); q.rect(18, 20 + o, 12, 1, OAK.dark); q.rect(18, 24 + o, 12, 1, OAK.dark); q.rect(18, 17 + o, 2, 11, OAK.light); q.rect(28, 17 + o, 2, 11, OAK.dark); });
    p.rect(17, 28, 14, 1, '#abdcd8'); p.rect(19, 29, 9, 1, FOAM);
  },
  /** 2 x 1. The mouth the stream goes into, broken into the foot of the cliff: a low dark arch, water over its whole floor, a stone at either side. */
  grottomouth(p, f) {
    const head = (x: number): number => 2.2 + ((Math.abs(x + 0.5 - 16) / 12.4) ** 2.6) * 8 + (hash(x >> 1, 2, 92) - 0.5) * 1.4;
    for (let x = 1; x < 31; x++) {
      const d = Math.abs(x + 0.5 - 16), h = head(x), rim = h - 2.6;
      for (let y = Math.max(0, Math.floor(rim)); y < 16; y++) {
        if (d < 12.6 && y >= h) {
          const wet = y - 8 + (d > 10 ? -1 : 0), run = (x * 5 + Math.floor(hash(x >> 1, 4, 93) * 16) + y + f * 4) % 16; // (it draws the water in)
          p.px(x, y, wet < 0 ? (y < h + 1.4 ? '#2c2430' : d > 11 ? '#322a34' : '#140f1a') : run < 3 && wet > 2 ? (run === 1 ? FOAM : '#a9d6e8') : mix('#16202f', '#5c9cc0', Math.min(1, (wet + 1) / 7.5)));
        } else if (d < 14.6 + (hash(3, y >> 1, 94) - 0.5)) {
          // the broken edge: light catches it above and to the left, the right side lies in its own shade
          const o = d >= 12.6 ? d - 12.6 : h - y;
          p.px(x, y, o < 1 ? '#3d3533' : x < 16 ? (o > 1.8 ? '#dccfae' : '#b3a387') : y < 6 && o > 1.8 ? '#cbbd9a' : o > 1.6 ? '#8c7d66' : '#64574a');
        }
      }
    }
    for (const [x, y, w] of [[2, 11, 5], [25, 12, 5]] as const) piece(p, (q) => { lump(q, x + w / 2, y + 1.6, w / 2 + 0.6, 2.9, STONE, x); }, '#3d3533');
    for (const [x, n, c] of [[6, 4, '#5f8f4b'], [10, 3, '#86a657'], [22, 5, '#4a7845'], [25, 3, '#5f8f4b']] as const) for (let i = 0; i < n; i++) p.px(x + (i % 3 === 1 ? 1 : 0), Math.floor(head(x)) - 1 + i, i === 0 ? '#86a657' : c);
  },
  /** 2 x 2. The current in the pool under the fall: it swings round the foot of the bank and makes for the dark. */
  undertow(p, f) {
    for (const [pts, k] of [[[5, 9, 3, 26, 17, 29, 31, 10], 0], [[10, 9, 9, 20, 19, 22, 32, 6], 5], [[16, 9, 16, 14, 22, 15, 32, 3], 9]] as const) for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t, x = u ** 3 * pts[0] + 3 * u * u * t * pts[2] + 3 * u * t * t * pts[4] + t ** 3 * pts[6], y = u ** 3 * pts[1] + 3 * u * u * t * pts[3] + 3 * u * t * t * pts[5] + t ** 3 * pts[7];
      const o = (i + k * 2 - f * 5 + 60) % 20;
      if (t < 0.12 || o > 11) continue;
      p.px(x, y, o > 7 && t > 0.4 ? FOAM : '#a9d6e8'); if (o > 3 && o < 9) p.px(x, y + 1, '#8fc4da');
    }
  },
  /** 6 x 9. The hill on the road: one fan of rubble from the top of the cliff to the hedge. The road (row 6) runs into it from both sides; column 2 is where the key block stands. */
  landslide(p) {
    const left = (y: number): number => (y < 32 ? 34 - y * 0.12 : 30 - (y - 32) * 0.3), right = (y: number): number => (y < 32 ? 54 + y * 0.12 : 58 + (y - 32) * 0.2);
    // grit and earth under it, so that no floor shows between the stones
    for (let y = 6; y < 140; y++)
      for (let x = Math.ceil(left(y) + Math.sin(y * 0.3) * 2.5); x < right(y) + Math.sin(y * 0.23 + 1) * 3; x++) p.px(x, y, hash(x >> 1, y >> 1, 3) < 0.3 ? '#5e5148' : hash(x, y, 4) < 0.12 ? '#8f8272' : '#75685a');
    // it has broken out of the cliff right behind it: bare earth up to the wall
    for (let y = 0; y < 24; y++) for (let x = (y < 15 ? 29 : 32); x < (y < 15 ? 66 : 65) - Math.max(0, y - 17); x++) if (p.get(x, y) === null) p.px(x, y, hash(x >> 1, y >> 1, 3) < 0.3 ? '#5e5148' : hash(x, y, 4) < 0.12 ? '#8f8272' : '#75685a');
    // the road under it stays the road: only grit and dust lie on it
    for (let y = 96; y < 112; y++) for (let x = 0; x < 96; x++) if (y > 97 + Math.sin(x * 0.4) * 1.6 && y < 110 + Math.sin(x * 0.33 + 1) * 1.6) p.px(x, y, x > 12 && x < 76 && hash(x >> 1, y, 12) < 0.2 ? (hash(x, y, 13) < 0.5 ? '#b39b74' : '#8f8272') : null);
    // a few great blocks of the cliff's own stone, the highest ones furthest back
    for (const [x, y, r, k] of [
      [46, 13, 12, 1], [39, 26, 11, 2], [57, 29, 12, 3], [33, 44, 13, 4], [55, 48, 13, 5], [27, 66, 13, 6], [49, 70, 15, 7], [70, 70, 11, 8],
      [13, 87, 11, 9], [34, 86, 13, 10], [57, 87, 13, 11], [79, 88, 10, 12], [15, 121, 12, 13], [37, 121, 12, 14], [59, 122, 12, 15],
      // it runs out in smaller stones before the edge
      [9, 134, 7, 16], [26, 135, 7, 17], [48, 134, 8, 18], [68, 135, 7, 19], [84, 132, 6, 20],
    ] as const) crag(p, x, y, r, k);
    for (const [x, y] of [[14, 101], [22, 107], [66, 99], [73, 106], [27, 99], [57, 108], [83, 104], [17, 139], [38, 140], [58, 140], [77, 139], [91, 138]] as const) crag(p, x, y, 3, x);
    // the cart: tilted, buried up to its shafts
    piece(p, (q) => { planks(q, [62, 72, 80, 64, 84, 74, 66, 83], OAK, -0.4, 4, 5); limb(q, [81, 66, 92, 64], 1.3, 1, OAK); limb(q, [83, 72, 93, 73], 1.3, 1, OAK); });
piece(p, (q) => {
      for (let y = 70; y < 87; y++) for (let x = 71; x < 88; x++) {
        const dx = x + 0.5 - 79.5, dy = y + 0.5 - 78.5, d = Math.hypot(dx, dy), t = Math.atan2(dy, dx);
        if (d > 7.6) continue;
        q.px(x, y, '#4a3d38');
        if (d > 5.6) q.px(x, y, dx + dy < -5 ? OAK.hi : dx + dy < 3 ? OAK.light : OAK.dark);
        else if (d < 1.8) q.px(x, y, d < 0.9 ? '#a8a6b4' : '#5e5c6a');
        else if (Math.abs(Math.sin(t * 2.5 + 0.5)) * d < 0.85) q.px(x, y, OAK.light);
      }
    });
    for (const [x, y, r, k] of [[64, 82, 8, 40], [84, 88, 6, 43]] as const) crag(p, x, y, r, k);
  },
};
/** A weeping tree: forked trunk, crown of lobes, and tresses [x, top, length, width] that taper to a few threads, so that whoever stands behind them can be made out. */
function weeping(p: Pix, cx: number, foot: number, lobes: readonly (readonly [number, number, number, number])[], tresses: readonly (readonly [number, number, number, number])[], thick: number, seed: number): void {
  const big = thick > 4, up = big ? 16 : 9;
  // the trunk parts under the leaves; roots grip the ground
  piece(p, (q) => {
    limb(q, [cx - 1, foot - up * 0.55, cx - thick * 1.4, foot - up], thick * 0.42, thick * 0.3, OAK);
    limb(q, [cx + 1, foot - up * 0.6, cx + thick * 1.5, foot - up - 1], thick * 0.4, thick * 0.28, OAK);
    limb(q, [cx, foot - up * 0.75, cx, foot - 1.5], thick * 0.62, thick * 0.72, OAK);
    for (const [dx, dy, r] of [[-1.9, 0.6, 0.36], [1.9, 0.5, 0.36], [-0.7, 1.5, 0.3], [1, 1.4, 0.3]] as const) limb(q, [cx + dx * 0.3 * thick * 0.6, foot - thick * 0.6, cx + dx * thick * 0.8, foot + dy], thick * r, 0.8, OAK);
    if (big) { q.rect(cx - 1, foot - 7, 2, 3, OAK.deep); q.px(cx + 1, foot - 5, OAK.hi); }
  }, '#2b1d15');
  // tresses: the ones in shadow first
  const strand = (x: number, y0: number, n: number, c: string, d: string, s: number): void => { for (let i = 0; i < n; i++) { const X = Math.round(x + Math.sin(i * 0.16 + s) * 0.8); p.px(X, y0 + i, (i + s) % 4 === 3 ? d : c); } };
  tresses.forEach(([x, y, n, w], k) => {
    const lit = 1 - x / p.w;
    for (let i = 0; i < w; i++) {
      const u = Math.abs(i - (w - 1) / 2) / (w / 2), len = Math.round(n * (1 - u * 0.45) - hash(k, i, seed) * 3);
      if (i % 3 === 2 && w > 4) { strand(x - w / 2 + i, y - 2, Math.round(len * 0.55), LEAF.deep, '#2a4636', k + i); continue; }
      const c = i === 0 || lit > 0.75 ? LEAF.light : lit < 0.3 ? LEAF.dark : LEAF.base;
      strand(x - w / 2 + i, y - 2, len, c, i === 0 ? LEAF.hi : lit < 0.3 ? LEAF.deep : LEAF.dark, k * 3 + i);
    }
  });
  // the crown on top of it all
  const q = new Pix(p.w, p.h);
  crown(q, lobes, LEAF, 140 + seed);
  q.outline('#24402f');
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
}

for (const [id, w, h] of [...SOUTH_PICTURES, ['undertow', 2, 2]] as const) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for the picture "${id}"`);
  const made: Pix[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    T[`${id}_${x}${y}`] = (p, f) => {
      let whole = made[f];
      if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
    };
  }
}

// ---------------------------------------------------------------- single tiles
const obj = (paint: Paint, rim = OUT): Paint => (p, f) => { paint(p, f); p.outline(rim); };
/** Bog: black, wet and still. Two dull gleams and one slow bubble to four tiles; the rest is only darker and lighter mud. */
quad('quagmire', (px, f) => {
  const a = Math.PI / 16;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = Math.sin(x * a + Math.sin(y * a) * 1.7) + Math.sin(y * a * 2 - x * a + 1);
    if (s > 1.25) px(x, y, '#3f382f'); else if (s < -1.25) px(x, y, '#27221f');
  }
  const d = f === 1 ? 1 : f === 3 ? -1 : 0;
  for (const [x, y, w] of [[4, 7, 9], [19, 20, 8]] as const) { for (let i = 0; i < w; i++) { px(x + d + i, y, i > 1 && i < w - 3 ? '#84918f' : '#5d6664'); if (i > 0 && i < w - 1) px(x + d + i, y + 1, '#443f38'); } }
  const [bx, by] = [24, 9];
  if (f === 0) px(bx, by, '#6f6552');
  if (f === 1) { px(bx, by, '#6b604d'); px(bx + 1, by, '#5b5243'); px(bx, by - 1, '#b9bfb0'); px(bx + 1, by - 1, '#6b604d'); }
  if (f === 2) { for (let i = 0; i < 3; i++) { px(bx - 1 + i, by - 2, '#6b604d'); px(bx - 1 + i, by - 1, '#6b604d'); px(bx - 1 + i, by, '#5b5243'); } px(bx - 1, by - 2, '#cfd6c8'); }
  if (f === 3) for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283; px(Math.round(bx + 0.5 + Math.cos(t) * 3.4), Math.round(by + Math.sin(t) * 1.8), '#5f594b'); }
}, '#322c2a');
/** Islets of moss, on a few cells only and never at the same place in them (looks 4 and up, see variantAt). */
const bog = T.quagmire!;
T.quagmire = (p, f, v = 0) => {
  bog(p, f, v);
  const k = (v >> 2) - 1;
  if (k < 0) return;
  const lumps = [[[5, 6, 3.6, 1.9]], [[11, 11, 2.6, 1.5], [7.5, 12.6, 1.6, 1]], [[8, 4, 4.4, 1.6], [11, 5.6, 2.4, 1.4]], [[4, 11, 2, 1.2]], [[10, 7, 3, 2], [6.4, 6, 1.8, 1.2]], [[12, 4, 2.4, 1.4]]][k % 6]!;
  const on = (x: number, y: number): boolean => lumps.some(([cx, cy, rx, ry]) => ((x + 0.5 - cx!) / rx!) ** 2 + ((y + 0.5 - cy!) / ry!) ** 2 < 1);
  for (let y = 0; y < 15; y++) for (let x = 0; x < 16; x++) {
    if (on(x, y)) p.px(x, y, !on(x, y - 1) ? '#73834a' : !on(x, y + 1) ? '#43532f' : hash(x, y, 917) < 0.3 ? '#73834a' : '#566a3c');
    else if (on(x, y - 1)) p.px(x, y, '#1d1a1b');
  }
  if (k % 3 !== 1) { const [cx, cy] = lumps[0]!; for (const [dx, h] of [[-1, 3], [1, 4], [2, 2]] as const) for (let i = 0; i < h; i++) p.px(Math.round(cx!) + dx, Math.round(cy!) - 1 - i, i === h - 1 ? '#a7bd72' : '#6f8a50'); }
};
/** Lamplight on mud: it thins out in steps, without an edge. */
const glow = (p: Pix, cx: number, cy: number, rx: number, ry: number): void => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry); if (d < 1) p.px(x, y, d < 0.45 ? '#e4a85a66' : d < 0.75 ? '#c98f4e44' : '#c98f4e22'); } };
/** A lamp that has gone down into the bog and leans, still lit; its light lies on the wet mud. */
T.lamp_sunk = (p, f) => {
  glow(p, 6, 13, 7, 2.6);
  piece(p, (q) => { q.line(9, 14, 6, 5, '#4a4450'); q.line(10, 14, 7, 5, '#6d6673'); q.rect(3, 1, 5, 5, '#3a3440'); q.rect(4, 2, 3, 3, f ? '#ffe9a8' : '#ffd27a'); q.px(5, 3, '#fffbe6'); q.px(5, 0, '#3a3440'); });
  p.ell(9.5, 14, 4, 1.4, '#1d1a1d'); p.rect(3 + f, 15, 6, 1, '#c98f4e'); p.rect(4, 13, 3 - f, 1, '#e4b45e');
};
/** The next one: nothing but its head is left above the mud, lying almost on its side. */
T.lamp_sunk2 = (p, f) => {
  glow(p, 8, 12, 8, 3.4);
  piece(p, (q) => { q.poly([4, 7, 9, 5, 12, 11, 6, 13], '#3a3440'); q.poly([5.4, 8, 8.6, 6.6, 10.4, 10.4, 7, 11.6], f ? '#f6c46a' : '#e6a850'); q.px(7, 8, '#ffeeb4'); q.px(8, 9, '#ffe09a'); q.line(3, 7, 9, 4, '#6d6673'); q.px(5, 5, '#4a4450'); });
  p.rect(4, 12, 9, 2, '#29241f'); p.rect(3, 13, 10, 1, '#1d1a1d'); p.rect(5, 12, 4, 1, '#c98f4e'); p.rect(4 + f, 14, 7, 1, '#8f6a42'); p.rect(2, 12, 2, 1, '#6d7a72'); p.rect(12, 12, 2, 1, '#6d7a72');
};
/** What is left of a post: a slanting stump with a ring round it. */
T.post_sunk = (p) => {
  piece(p, (q) => { limb(q, [9, 13, 6, 5], 2, 1.8, TIMBER); });
  for (let k = 0; k < 16; k++) { const t = (k / 16) * 6.283; p.px(9 + Math.cos(t) * 5, 13 + Math.sin(t) * 2, k % 2 ? '#7f9296' : '#4d5757'); }
};
const HEN = { b: '#d98a4a', l: '#f0b070', d: '#a35a30' }, HENW = { b: '#efe6d2', l: '#ffffff', d: '#c2b49a' };
const hen = (c: typeof HEN, flip: boolean) => obj((p, f) => {
  p.poly([3, 7, 5, 5, 6, 8, 11, 8, 12, 11, 10, 14, 5, 14, 3, 11], c.b); p.rect(6, 9, 4, 1, c.l); p.rect(6, 11, 4, 1, c.d); p.px(5, 13, c.d); p.rect(7, 14, 1, 2, '#e0a040'); p.rect(9, 14, 1, 2, '#e0a040');
  if (f % 2) { p.rect(11, 10, 3, 4, c.b); p.rect(12, 9, 2, 1, '#c4493e'); p.px(12, 12, OUT); p.px(14, 13, '#e0a040'); } else { p.rect(10, 5, 3, 4, c.b); p.px(10, 5, c.l); p.rect(10, 3, 3, 2, '#c4493e'); p.px(12, 6, OUT); p.px(13, 7, '#e0a040'); p.px(12, 8, '#c4493e'); }
  if (flip) p.mirror();
});
T.hen = hen(HEN, false); T.hen_white = hen(HENW, true);
/** A duck on the water; `flip` looks the other way. Rings run out from it, no line lies under it. */
const duck = (c: { back: string; wing: string; dark: string; head: string; shine: string; ring: string | null }, flip: boolean): Paint => (p, f) => {
  const y = 1 + (f % 2), q = new Pix(16, 16);
  q.poly([1, 7, 4, 9, 9, 8, 12, 9, 12, 12, 10, 14, 4, 14, 2, 12], c.back); q.rect(4, 9, 5, 2, c.wing); q.rect(3, 9, 2, 1, c.wing); q.rect(5, 11, 4, 1, c.dark); q.px(1, 7, c.dark); q.rect(3, 13, 8, 1, c.dark);
  q.rect(9, 4, 4, 4, c.head); q.px(9, 4, null); q.rect(10, 4, 2, 1, c.shine); q.rect(10, 8, 3, 1, c.ring ?? c.head); q.px(11, 5, OUT); q.rect(13, 6, 2, 1, '#f1a64e'); q.px(13, 7, '#b0703a');
  q.outline(OUT);
  const o = new Pix(16, 16);
  // two rings, open towards the front where the breast parts the water
  for (let a = 0; a < 60; a++) { const t = (a / 60) * 6.283; if (Math.sin(t) < -0.35 || Math.abs(Math.cos(t * 2 + f)) < 0.25) continue; o.px(7 + Math.cos(t) * 7.4, 13 + Math.sin(t) * 2.4, '#8fc4da'); }
  q.d.forEach((v, i) => { const Y = Math.floor(i / 16); if (v && Y < 13) { if (Y + y - 1 < 16) o.d[i + (y - 1) * 16] = v; } });
  for (let x = 3; x < 12; x++) if (hash(x, f, 71) < 0.7) o.px(x, 13 + y - 1, x % 4 ? '#a9d6e8' : FOAM);
  if (flip) o.mirror();
  o.d.forEach((v, i) => { if (v) p.d[i] = v; });
};
T.mallard = duck({ back: '#a99b86', wing: '#cfc4ac', dark: '#6f6456', head: '#3f7a4e', shine: '#7fbe78', ring: '#ffffff' }, false);
T.mallard_hen = duck({ back: '#96714a', wing: '#c39a68', dark: '#64472f', head: '#8a6440', shine: '#b98f5c', ring: null }, true);
/** Rails that have come down, and a post that leans: this is how one got out. */
T.rail_down = (p) => {
  shadow(p, 8, 13, 7, 1.8);
  piece(p, (q) => { limb(q, [1, 13, 13, 10], 1.2, 1.2, OAK); limb(q, [4, 9, 15, 14], 1.2, 1.2, OAK); });
  p.px(2, 14, '#5f8f4b'); p.px(8, 13, '#5f8f4b'); p.px(8, 12, '#86b45a'); p.px(13, 12, '#5f8f4b'); p.px(5, 11, '#86b45a');
};
/** A gull at rest, one foot tucked up; the second look turns its head. */
T.gull = obj((p, f) => {
  p.poly([3, 9, 6, 7, 11, 7, 12, 10, 10, 13, 6, 13], '#f4f4ee'); p.rect(7, 12, 4, 1, '#c9cfd2'); p.poly([1, 11, 4, 8, 9, 8, 9, 11, 5, 12], '#a3adb8'); p.rect(4, 8, 4, 1, '#c6ced6'); p.px(1, 11, '#33313b'); p.px(2, 11, '#33313b'); p.px(2, 10, '#5a5966');
  if (f % 2) { p.rect(9, 3, 3, 4, '#ffffff'); p.px(10, 4, OUT); p.rect(7, 5, 2, 1, '#f1a64e'); } else { p.rect(10, 3, 3, 4, '#ffffff'); p.px(12, 4, OUT); p.rect(13, 5, 2, 1, '#f1a64e'); p.px(14, 6, '#c4493e'); }
  p.px(8, 14, '#e0a040'); p.px(8, 13, '#e0a040');
});
/** A post in the water with a tin hat hung on it. */
/** A post with an old tin hat hung on it, askew, with the dents of many stones. */
T.hatpost = (p, f) => {
  piece(p, (q) => { q.rect(6, 6, 4, 9, OAK.base); q.rect(6, 6, 1, 9, OAK.light); q.rect(9, 6, 1, 9, OAK.dark); q.rect(7, 11, 1, 2, OAK.dark); });
  piece(p, (q) => {
    // bowl and brim both tip to the right
    q.poly([4, 6, 4.6, 3, 7, 1, 9.6, 1.4, 11.6, 4, 12, 8], '#97a2b4'); q.poly([4.6, 5, 5.4, 3, 7.4, 1.6, 8.4, 2, 6.8, 4, 6.4, 6], '#d5dde4'); q.poly([9.6, 2, 11.4, 4.4, 11.8, 8, 10, 7.4, 9.8, 4], '#6f7a8c');
    q.line(2, 5, 13, 9, '#c6d0da'); q.line(2, 6, 13, 10, '#6f7a8c'); q.rect(8, 4, 2, 1, '#6f7a8c'); q.px(8, 5, '#d5dde4'); q.px(5, 6, '#a8643c');
  });
  if (f % 2) { p.px(6, 2, '#ffffff'); p.px(5, 3, '#ffffff'); }
};
T.ringpost = (p) => { piece(p, (q) => { q.rect(5, 6, 6, 9, OAK.base); q.rect(5, 6, 2, 9, OAK.light); q.ell(8, 6, 3.4, 2, OAK.hi); q.rect(10, 6, 1, 9, OAK.dark); q.rect(5, 8, 6, 3, '#c4493e'); q.rect(5, 8, 2, 3, '#e8806a'); q.rect(10, 8, 1, 3, '#8f2f33'); q.rect(5, 9, 6, 1, '#d8604e'); q.ell(8, 6, 1.4, 0.8, OAK.base); }); };
/** Flat stones, piled up by somebody who comes here often. */
T.flatstones = (p) => { shadow(p, 8, 14, 7, 1.6); for (const [x, y, r, c] of [[5, 13, 4, STONE], [11, 13, 4, WET], [8, 11, 4.5, STONE], [6, 9, 3.4, WET], [10, 8, 3, STONE], [8, 6, 2.8, WET]] as const) piece(p, (q) => { q.ell(x, y, r, 1.8, c.base); q.rect(x - r + 2, y - 1, r + 1, 1, c.hi); }, c.deep); };
/** Beans on two rods, tied at the top. */
T.beans = (p, _f, v = 0) => {
  piece(p, (q) => {
    q.line(4, 15, 9, 1, '#c9a26a'); q.line(12, 15, 7, 1, '#8f6a42');
    for (const [x, y, r] of [[8, 4, 2.6], [6, 8, 3], [10, 8, 3], [5, 12, 3], [11, 12, 3], [8, 11, 2.8]] as const) puff(q, x, y, r, LEAF, 60 + v * 7 + x);
  }, '#2a4636');
  for (const [x, y] of v ? [[7, 5], [11, 9], [5, 11]] : [[9, 4], [5, 8], [10, 12]]) { p.rect(x!, y!, 2, 1, '#e4572e'); p.px(x!, y! - 1, '#f6a08a'); }
  for (const [x, y] of v ? [[9, 7], [12, 12]] : [[7, 9], [3, 12]]) p.rect(x!, y!, 1, 3, '#dff09a');
};
TILE_VARIANTS.beans = 2;
/** Greta's window beside the corner post, thrown open: both shutters, a deep sill, and on it the pie, one slice gone, still steaming. */
T.pie = (p, f) => {
  p.rect(0, 2, 11, 10, '#5a3a26'); p.rect(2, 2, 7, 1, '#a8743f');
  for (const x of [0, 9]) { p.rect(x, 2, 2, 9, '#3d7a6a'); p.rect(x, 2, 2, 1, '#5fa08a'); p.rect(x, 6, 2, 1, '#2a5a52'); p.rect(x, 10, 2, 1, '#2a5a52'); }
  p.rect(3, 3, 5, 8, '#3a2630'); p.rect(3, 3, 5, 1, '#241820');
  p.rect(0, 12, 12, 2, '#c4955a'); p.rect(0, 12, 12, 1, '#e6c48c'); p.rect(0, 14, 12, 1, '#5a3a26');
  for (const x of [4, 6]) for (let y = 3; y < 8; y++) if ((y + f + x) % 4 < 2) p.px(x + ((y + f) % 4 < 2 ? 0 : 1), y, y < 5 ? '#ffffff70' : '#ffffffb8');
  piece(p, (q) => { q.rect(2, 11, 8, 1, '#a8a6b4'); q.ell(5.8, 9.4, 4, 1.7, '#d99a4a'); q.rect(3, 8, 5, 1, '#f0c070'); q.px(4, 9, '#a5662e'); q.poly([6, 8, 10, 9, 10, 11, 7, 11], '#8c2f3a'); q.px(7, 10, '#d85a5a'); }, '#3a2a24');
};
/** Brambles: a low thicket of leaves with long canes that arch out of it and root again, berries red and black. */
T.bramble = (p, _f, v = 0) => {
  shadow(p, 8, 14.4, 7, 1.5);
  const o = v & 1;
  piece(p, (q) => {
    for (const [x, y, r] of o ? [[4.5, 11.5, 3], [11, 11, 3.6], [7.5, 9.6, 3.2]] : [[11.4, 11.6, 3], [5, 11, 3.6], [8.6, 9.4, 3.2]]) puff(q, x!, y!, r!, { deep: '#2f4a34', dark: '#3a6040', base: '#4a7846', light: '#6f9f52', hi: '#98c264' }, 77 + o);
  }, '#22302a');
  // three canes, each a clean arc one pixel wide, dark along its under side
  for (const [x0, x1, top] of o ? [[6, 0, 5], [6, 15, 2], [10, 15, 8]] as const : [[9, 15, 5], [9, 0, 2], [5, 0, 8]] as const) for (const under of [true, false]) for (let i = 0; i <= 40; i++) {
    const t = i / 40, y = Math.round(top + (t < 0.45 ? ((0.45 - t) / 0.45) ** 2 * (9 - top) : ((t - 0.45) / 0.55) ** 2 * (14 - top)));
    p.px(Math.round(x0 + (x1 - x0) * t), y + (under ? 1 : 0), under ? '#3a2630' : t < 0.55 ? '#c98a72' : '#a0624e');
  }
  for (const [x, y] of o ? [[3, 6], [9, 2], [13, 7]] as const : [[11, 6], [6, 2], [2, 7]] as const) { p.px(x, y - 1, LEAF.hi); p.px(x + 1, y - 1, LEAF.light); p.px(x, y, LEAF.light); p.px(x + 1, y, LEAF.dark); }
  for (const [x, y, c] of o ? [[4, 11, 0], [10, 9, 1], [12, 12, 0]] as const : [[11, 11, 0], [5, 9, 1], [4, 12, 0]] as const) { p.rect(x, y, 2, 2, c ? '#c4493e' : '#3a2450'); p.px(x, y, c ? '#f0a090' : '#8a6a9c'); }
};
TILE_VARIANTS.bramble = 2;
/** A chimney that somebody built after supper. */
/** A chimney that somebody built after supper: it starts straight, thinks better of it, and still has a cap. */
T.chimney_bent = (p) => {
  const at = (y: number): number => Math.round(y > 11 ? 3 : y > 5 ? 3 + ((11 - y) / 6) * 3 : 6);
  for (let y = 5; y < 16; y++) p.rect(at(y) + 6, Math.min(15, y + 2), 3, 1, '#150f1f3c');
  piece(p, (q) => {
    for (let y = 4; y < 15; y++) { const x = at(y); q.rect(x, y, 7, 1, y % 3 === 0 ? '#6e3a33' : '#a35a48'); if (y % 3) { q.px(x + (Math.floor(y / 3) % 2 ? 2 : 4), y, '#6e3a33'); q.px(x, y, '#c4785e'); } q.px(x + 6, y, y % 3 ? '#7f443a' : '#54292a'); }
    q.rect(5, 2, 9, 2, '#99958b'); q.rect(5, 2, 9, 1, '#d2c8b4'); q.rect(8, 2, 3, 1, '#2a2230');
  });
  // straw laid round its foot
  for (let x = 2; x < 12; x++) p.px(x, 15, x % 3 === 0 ? '#f0d68a' : '#a07c34');
};
T.coop = obj((p) => { p.rect(2, 7, 12, 7, OAK.light); for (let x = 2; x < 14; x += 3) p.rect(x, 7, 1, 7, OAK.dark); p.rect(6, 9, 4, 5, '#2a2230'); p.poly([0, 8, 4, 1, 12, 1, 16, 8], '#c4553f'); p.rect(4, 1, 8, 1, '#e08a62'); p.rect(2, 5, 12, 1, '#7a2f33'); p.rect(1, 7, 14, 1, '#7a2f33'); p.rect(6, 14, 4, 1, OAK.hi); });
T.kennel = obj((p) => { p.rect(2, 7, 12, 8, '#7fa5b8'); for (let y = 9; y < 15; y += 3) p.rect(2, y, 12, 1, '#54788c'); p.ell(8, 11.5, 3.2, 3.4, '#221c28'); p.rect(5, 12, 6, 3, '#221c28'); p.poly([0, 8, 8, 0, 16, 8], '#b8684e'); p.line(1, 7, 8, 1, '#e09a78'); p.rect(1, 7, 14, 1, '#6e3a33'); p.rect(6, 4, 4, 2, '#f4efd0'); p.px(7, 5, '#c4493e'); });
/** A crab that has moved into something much too big. */
/** A crab that has moved into something much too big. */
T.hermit = (p, f) => {
  shadow(p, 8, 13.4, 6, 1.4);
  piece(p, (q) => {
    // a whorled shell with its point up to the right
    q.ell(8.6, 8, 4.4, 3.8, '#e2bd94'); q.ell(11.4, 5, 2.3, 2.2, '#e2bd94'); q.px(13, 3, '#c98a6a'); q.px(12, 3, '#f8e6cc');
    q.ell(7.6, 7, 2.6, 2, '#f8e6cc'); q.line(9, 4, 12, 7, '#b9785c'); q.line(6, 11, 12, 9, '#c98a6a'); q.px(10, 4, '#f8e6cc');
  });
  piece(p, (q) => { q.rect(4, 10, 6, 3, '#d8553f'); q.rect(4, 10, 6, 1, '#f08a68'); q.rect(2, 9 - (f % 2), 2, 3, '#d8553f'); q.px(2, 9 - (f % 2), '#f08a68'); q.rect(10, 11, 2, 2, '#b8443a'); q.px(5, 8, '#d8553f'); q.px(7, 8, '#d8553f'); q.px(5, 7, OUT); q.px(7, 7, OUT); for (const x of [4, 6, 9]) q.px(x + (f % 2), 13, '#a03a30'); });
};
/** 3 x 3. The mountain's fire on the water: one broken road of light, wide and hot towards the horizon in the east, down to single glints here. */
const fire: (Pix | undefined)[] = [];
for (let i = 0; i < 9; i++) T[`firepath_${i % 3}${Math.floor(i / 3)}`] = (p, f) => {
  let w = fire[f];
  if (!w) {
    w = fire[f] = new Pix(48, 48);
    for (let y = 3; y < 46; y += 2) {
      const off = Math.abs(y - 24) / 21, reach = 47 * (1 - off ** 1.3) - hash(y, 1, 72) * 10 * (1 - off * 0.5);
      if (reach < 3) continue;
      for (let x = 47 - Math.floor(hash(y, 2, 72) * 5 * (0.4 + off)); x > 47 - reach; ) {
        const t = (47 - x) / 46, len = Math.max(2, Math.round((6 - t * 4) * (0.45 + hash(x, y, 73) * 0.9) * (1 - off * 0.5))), gap = Math.round(2 + t * 6 + hash(y, x, 74) * (3 + t * 5) + off * 4), s = (y >> 1) % 2 === f ? 1 : 0;
        const heat = 1.05 - t * 0.8 - off * 0.85;
        for (let i = 0; i < len; i++) { const end = i === 0 || i === len - 1; w.px(x - i + s, y, heat > 0.6 && !end ? '#ffe3a0' : heat > 0.3 ? (end ? '#d08a68' : '#f0a75c') : '#b98a80'); if (heat > 0.45 && !end) w.px(x - i + s, y + 1, '#c4643c80'); }
        x -= len + gap;
      }
    }
  }
  for (let j = 0; j < 16; j++) for (let k = 0; k < 16; k++) { const c = w.get((i % 3) * 16 + k, Math.floor(i / 3) * 16 + j); if (c) p.px(k, j, c); }
};
