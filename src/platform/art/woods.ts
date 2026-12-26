// Pictures of region 2, Leafhollow and the woods: the great trees, houses that
// were grown, roots, fallen trunks. Each is painted once as a whole and cut into
// tiles named <picture>_<column><row>; sizes are listed in src/core/tileset.ts
// (WOODS_PICTURES), the region's stamps say which cells are solid.

import { WOODS_PICTURES } from '../../core/tileset';
import { darken, hash, Pix } from './draw';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const OUT = '#1f1a24';
interface Leaf { deep: string; dark: string; base: string; light: string; hi: string }
interface Bark { deep: string; dark: string; base: string; light: string; hi: string }
const GREEN: Leaf = { deep: '#1f4034', dark: '#2c5a41', base: '#3f7a4e', light: '#5f9a4e', hi: '#8cc070' };
const ELDER: Leaf = { deep: '#1a3a35', dark: '#255045', base: '#356f55', light: '#5a9a5c', hi: '#a3cf78' };
const PALE: Leaf = { deep: '#47664e', dark: '#648a5c', base: '#8aae68', light: '#b5cd7e', hi: '#e2e8a4' };
const RUSSET: Leaf = { deep: '#5e2f26', dark: '#86452d', base: '#b36a36', light: '#d39a4a', hi: '#f0cd78' };
const BLOSSOM: Leaf = { deep: '#7d4664', dark: '#a86180', base: '#d38aa2', light: '#eeb4be', hi: '#fde3dc' };
const OAK: Bark = { deep: '#38271d', dark: '#553c28', base: '#7a5a3c', light: '#9c7650', hi: '#bb9566' };
const ASHY: Bark = { deep: '#6b5d4a', dark: '#9c8c70', base: '#cbbd9c', light: '#e9dfc4', hi: '#f8f2de' };
const GLOW = '#ffd97a', GLOWD = '#e79a42';

// ---------------------------------------------------------------- brushes
/** One leafy puff, lit from the top left. */
function puff(p: Pix, cx: number, cy: number, r: number, l: Leaf, seed: number): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r, d = nx * nx + ny * ny;
      if (d > 1 || (d > 0.8 && hash(x, y, seed + 5) < 0.3)) continue;
      const lit = -(nx * 0.55 + ny * 0.85) + (hash(x >> 1, y, seed) - 0.5) * 0.55;
      p.px(x, y, lit > 0.66 ? (hash(x, y, seed + 1) < 0.4 ? l.hi : l.light) : lit > 0.24 ? l.light : lit > -0.3 ? l.base : lit > -0.68 ? l.dark : l.deep);
    }
}
/** A great crown: rows of puffs filling an ellipse, the front ones last. */
function crown(p: Pix, cx: number, cy: number, rx: number, ry: number, r: number, l: Leaf, seed: number): void {
  const all: [number, number, number][] = [];
  for (let y = cy - ry; y <= cy + ry; y += r * 0.72)
    for (let x = cx - rx; x <= cx + rx; x += r * 1.05) {
      const jx = (hash(x, y, seed) - 0.5) * r * 0.8, jy = (hash(y, x, seed + 1) - 0.5) * r * 0.5;
      const ex = (x + jx - cx) / rx, ey = (y + jy - cy) / ry;
      if (ex * ex + ey * ey <= 1) all.push([x + jx, y + jy, r * (0.8 + hash(x, y, seed + 2) * 0.35)]);
    }
  all.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of all) puff(p, x, y, s, l, seed + Math.round(x * 3 + y));
}
/** Furrowed bark between two edges, row by row. */
function trunk(p: Pix, y0: number, y1: number, left: (y: number) => number, right: (y: number) => number, b: Bark, seed: number): void {
  for (let y = y0; y <= y1; y++) {
    const l = Math.round(left(y)), r = Math.round(right(y)), w = Math.max(1, r - l);
    for (let x = l; x <= r; x++) {
      const u = (x - l) / w;
      const f = Math.sin(u * w * 0.95 + Math.sin(y * 0.13 + seed) * 1.4) + (hash(x, y >> 2, seed) - 0.5) * 0.9;
      let c = u < 0.1 ? b.light : u > 0.88 ? b.deep : u > 0.7 ? b.dark : b.base;
      if (f > 0.95) c = u < 0.45 ? b.hi : u < 0.7 ? b.light : b.base;
      else if (f < -0.85) c = u < 0.6 ? b.dark : b.deep;
      p.px(x, y, c);
    }
  }
}
/** A root or bough: a bent tube, `r0` thick at its start and `r1` at its end. */
function limb(p: Pix, pts: readonly number[], r0: number, r1: number, b: Bark, seed = 1): void {
  const n = pts.length / 2;
  const seg: number[] = [0];
  for (let i = 1; i < n; i++) seg.push(seg[i - 1]! + Math.hypot(pts[i * 2]! - pts[i * 2 - 2]!, pts[i * 2 + 1]! - pts[i * 2 - 1]!));
  const total = seg[n - 1]!;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      let best = 9, bx = 0, by = 0, at = 0, side = 0;
      for (let i = 1; i < n; i++) {
        const ax = pts[i * 2 - 2]!, ay = pts[i * 2 - 1]!, dx = pts[i * 2]! - ax, dy = pts[i * 2 + 1]! - ay;
        const len = seg[i]! - seg[i - 1]!;
        const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / (len * len)));
        const ox = x + 0.5 - ax - dx * t, oy = y + 0.5 - ay - dy * t;
        const s = (seg[i - 1]! + len * t) / total;
        const rr = r0 + (r1 - r0) * s;
        const d = Math.hypot(ox, oy) / rr;
        if (d < best) { best = d; bx = ox / rr; by = oy / rr; at = s * total; side = (ox * dy - oy * dx) / len; }
      }
      if (best > 1) continue;
      const lit = -(bx * 0.4 + by * 0.9);
      const groove = Math.sin(side * 1.25 + Math.sin(at * 0.22 + seed) * 1.2) + (hash(Math.floor(at / 3), Math.round(side), seed) - 0.5) * 0.8;
      let c = lit > 0.6 ? b.hi : lit > 0.2 ? b.light : lit > -0.35 ? b.base : lit > -0.72 ? b.dark : b.deep;
      if (groove < -0.95) c = lit > 0.2 ? b.base : lit > -0.35 ? b.dark : b.deep;
      p.px(x, y, c);
    }
}
/** Moss on the sunny side of whatever is painted. */
function moss(p: Pix, x0: number, y0: number, w: number, h: number, seed: number, density = 0.5): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!p.get(x, y)) continue;
    const e = hash(x >> 2, y >> 1, seed);
    if (e < density) p.px(x, y, hash(x, y, seed + 1) < 0.3 ? '#8fb45a' : e < density * 0.6 ? '#5f8f4b' : '#4a7845');
  }
}
/** A round window with light behind it. */
function glass(p: Pix, x: number, y: number, r: number, b: Bark): void {
  p.ell(x, y, r + 1.6, r + 1.6, b.deep); p.ell(x - 0.4, y - 0.4, r + 1, r + 1, b.light); p.ell(x, y, r, r, GLOWD); p.ell(x - 0.5, y - 0.5, r - 0.8, r - 0.8, GLOW);
  p.rect(Math.round(x) - 1, y - r, 1, r * 2, b.dark); p.rect(x - r, Math.round(y) - 1, r * 2, 1, b.dark);
}
/** A dark opening with a rounded head. */
function hole(p: Pix, x: number, y: number, w: number, h: number, b: Bark, dark = '#1b1420'): void {
  for (let j = 0; j < h; j++) {
    const c = j < w / 2 ? Math.sqrt(Math.max(0, 1 - ((w / 2 - j - 0.5) / (w / 2)) ** 2)) : 1;
    const hw = Math.round((w / 2) * c);
    if (hw < 1) continue;
    p.rect(x + w / 2 - hw - 2, y + j, 2, 1, b.light); p.rect(x + w / 2 + hw, y + j, 2, 1, b.deep);
    p.rect(x + w / 2 - hw, y + j, hw * 2, 1, dark);
  }
  p.rect(x + w / 2 - 3, y - 2, 6, 2, b.light);
}
const clear = (p: Pix, x: number, y: number, w = 16, h = 16): void => p.rect(x, y, w, h, null);

// ---------------------------------------------------------------- pictures
const PAINT: Record<string, (p: Pix, f: number) => void> = {
  /** 6 x 5. The oldest tree. Its crown runs out of the picture; the hollow is in the middle of its foot (column 3). */
  elder(p) {
    limb(p, [32, 58, 25, 68, 23, 79], 7, 5, OAK, 3);
    limb(p, [78, 60, 90, 70, 96, 76], 8, 5, OAK, 4);
    trunk(p, 26, 79, (y) => 20 - Math.min(3, Math.max(0, y - 60) * 0.3), (y) => 84 + Math.max(0, y - 54) ** 1.5 * 0.09, OAK, 5);
    // deep furrows and two knots
    for (const [x, y] of [[33, 50], [75, 46]] as const) { p.ell(x, y, 4, 5, OAK.light); p.ell(x + 0.5, y + 0.5, 2.6, 3.6, OAK.deep); }
    moss(p, 14, 60, 26, 12, 9, 0.42); moss(p, 70, 56, 20, 10, 10, 0.35);
    hole(p, 49, 46, 14, 34, OAK);
    p.rect(51, 60, 10, 20, '#2a2030');
    crown(p, 40, 12, 58, 30, 9.5, ELDER, 21);
    for (const [x, y] of [[12, 30], [46, 38], [70, 34], [86, 20], [28, 38]] as const) puff(p, x, y, 6.5, ELDER, x);
    p.outline(OUT);
    clear(p, 48, 48, 16, 32);
    hole(p, 49, 46, 14, 34, OAK);
    p.rect(47, 44, 1, 2, null);
    clear(p, 49, 66, 14, 14);
  },
  /** 3 x 4 and 4 x 2: roots that walk off the screen on the right and at the foot. */
  rootse(p) {
    limb(p, [52, 0, 40, 14, 34, 30, 22, 46, 4, 60], 9, 6, OAK, 11);
    limb(p, [34, 30, 44, 44, 42, 66], 7, 5, OAK, 12);
    moss(p, 26, 0, 22, 34, 13, 0.4);
    p.outline(OUT);
  },
  rootsw(p) {
    limb(p, [0, 6, 16, 10, 30, 20, 50, 24, 60, 34], 9, 5, OAK, 14);
    limb(p, [16, 10, 20, 22, 12, 34], 6, 5, OAK, 15);
    moss(p, 2, 0, 34, 12, 16, 0.45);
    p.outline(OUT);
  },
  /** 6 x 5. The nest tree: pale bark, a light crown, and a nest as wide as a cart. Column 0 of row 3 is a gap between two roots. */
  nest(p) {
    trunk(p, 40, 79, (y) => 34 - Math.max(0, y - 66) * 0.7, (y) => 66 + Math.max(0, y - 58) ** 1.4 * 0.14, ASHY, 31);
    for (const [x, y, w] of [[40, 56, 6], [52, 62, 8], [44, 70, 5], [58, 52, 5], [36, 64, 4]] as const) { p.rect(x, y, w, 1, '#4a3f38'); p.rect(x + 1, y + 1, w - 3, 1, '#6b5d4a'); }
    limb(p, [42, 58, 34, 66, 22, 72, 4, 78], 7, 3, ASHY, 32); limb(p, [44, 66, 36, 76, 34, 80], 6, 4, ASHY, 34);
    limb(p, [60, 58, 68, 68, 80, 72, 94, 79], 7, 3, ASHY, 33); limb(p, [56, 66, 64, 76, 65, 80], 6, 4, ASHY, 35);
    crown(p, 48, 26, 46, 24, 8.5, PALE, 41);
    // the nest, woven of twigs, with three eggs
    p.ell(50, 17, 18, 9, '#4e3827'); p.ell(50, 15, 18, 8, '#8a6a42'); p.ell(50, 14, 13, 5, '#3c2b20');
    for (let i = 0; i < 26; i++) { const a = i * 0.7, x = 50 + Math.cos(a) * 16, y = 16 + Math.sin(a) * 6.5; p.line(x - 4, y + (i % 3) - 1, x + 4, y - (i % 3) + 1, i % 3 ? '#b58f58' : '#d9b878'); }
    for (const [x, y] of [[45, 13], [51, 14], [56, 12]] as const) { p.ell(x, y, 3, 3.6, '#e8f0ea'); p.ell(x + 0.8, y + 1, 2, 2.4, '#b7cfd0'); p.px(x - 1, y - 1, '#ffffff'); }
    for (let x = 36; x < 65; x += 3) p.line(x, 19 + (x % 2), x + 3, 21, '#b58f58');
    p.outline(OUT);
  },
  /** 4 x 4 each. One oak in two halves, black where the lightning went through. */
  oakl(p) {
    trunk(p, 30, 63, (y) => 34 - Math.max(0, y - 50) * 0.8, (y) => 58 + Math.max(0, y - 40) * 0.15 + (hash(y >> 1, 1, 7) - 0.5) * 4, OAK, 51);
    limb(p, [44, 40, 30, 32, 22, 22], 6, 4, OAK, 52);
    crown(p, 27, 18, 27, 18, 8, RUSSET, 53);
    for (let y = 8; y < 62; y++) { const x = 58 + Math.round((hash(y >> 1, 1, 7) - 0.5) * 4 + Math.max(0, y - 40) * 0.15); p.rect(x - 2, y > 30 ? y : 0, 3, y > 30 ? 1 : 0, '#1b1420'); if (y > 34 && y % 7 < 2) p.px(x - 3, y, '#d9782f'); }
    p.outline(OUT);
  },
  oakr(p) {
    trunk(p, 30, 63, (y) => 5 - Math.max(0, y - 44) * 0.1 + (hash(y >> 1, 1, 8) - 0.5) * 4, (y) => 48 + Math.max(0, y - 52) * 0.8, OAK, 54);
    limb(p, [26, 40, 38, 30, 46, 22], 6, 4, OAK, 55);
    hole(p, 17, 44, 14, 20, OAK);
    crown(p, 37, 18, 27, 18, 8, RUSSET, 56);
    for (let y = 31; y < 62; y++) { const x = 5 + Math.round((hash(y >> 1, 1, 8) - 0.5) * 4); p.rect(x, y, 3, 1, '#1b1420'); if (y % 6 < 2) p.px(x + 3, y, '#d9782f'); }
    p.outline(OUT);
    clear(p, 17, 50, 14, 14);
  },
  /** 5 x 4 each, the door left out at (2, 3): a tree people live in, and one with autumn in it. */
  bower(p) {
    trunk(p, 24, 63, (y) => 7 - Math.max(0, y - 48) * 0.4, (y) => 71 + Math.max(0, y - 48) * 0.45, OAK, 61);
    limb(p, [10, 34, 2, 28, 0, 20], 5, 4, OAK, 62);
    crown(p, 40, 14, 40, 22, 8.5, GREEN, 63);
    glass(p, 18, 47, 5, OAK); glass(p, 62, 47, 5, OAK); glass(p, 40, 31, 4, OAK);
    p.rect(12, 54, 12, 2, OAK.light); p.rect(56, 54, 12, 2, OAK.light);
    for (const x of [13, 16, 20, 22, 57, 60, 64, 66]) { p.px(x, 53, x % 2 ? '#e0668a' : '#f6d06a'); p.px(x, 55, '#5f8f4b'); }
    moss(p, 0, 58, 80, 6, 64, 0.35);
    // two steps of bracket fungus beside the door
    p.ell(30, 58, 4, 1.6, '#e8c890'); p.ell(29, 53, 3, 1.4, '#d3a86c');
    p.outline(OUT);
    clear(p, 32, 48);
  },
  oakhouse(p) {
    trunk(p, 24, 63, (y) => 9 - Math.max(0, y - 50) * 0.6, (y) => 70 + Math.max(0, y - 46) * 0.4, OAK, 65);
    limb(p, [66, 36, 76, 28, 79, 18], 6, 4, OAK, 66);
    crown(p, 38, 15, 39, 21, 9, BLOSSOM, 67);
    glass(p, 20, 45, 6, OAK); glass(p, 62, 48, 4, OAK);
    // a small round balcony of ironwood
    p.rect(50, 34, 20, 2, OAK.hi); p.rect(50, 36, 20, 1, OAK.deep); for (let x = 51; x < 70; x += 4) p.rect(x, 28, 1, 6, OAK.light); p.rect(50, 28, 20, 1, OAK.hi);
    moss(p, 0, 58, 80, 6, 68, 0.35);
    p.outline(OUT);
    clear(p, 32, 48);
  },
  /** 5 x 4. The shop: a stump wider than a barn, still sprouting. */
  stumpshop(p) {
    trunk(p, 18, 63, (y) => 5 - Math.max(0, y - 46) * 0.3, (y) => 73 + Math.max(0, y - 46) * 0.35, OAK, 71);
    // the cut, with its rings
    p.ell(39.5, 17, 35, 13, OAK.deep); p.ell(39, 15.5, 34, 12.5, '#c39a62'); 
    for (const [r, c] of [[31, '#e2c48c'], [26, '#cda66c'], [21, '#e2c48c'], [15, '#cda66c'], [9, '#e2c48c'], [4, '#b98a52']] as const) p.ell(38 + (31 - r) * 0.12, 15.5, r, r * 0.37, c);
    p.line(40, 15, 62, 21, '#9c7650'); p.line(38, 15, 20, 9, '#b08856');
    moss(p, 4, 3, 26, 12, 73, 0.3);
    for (const [x, y] of [[6, 16], [12, 11], [68, 12], [74, 17]] as const) puff(p, x, y, 6, GREEN, x);
    limb(p, [70, 14, 74, 6, 72, 0], 2, 1.4, OAK, 74); puff(p, 71, 3, 5, GREEN, 9);
    glass(p, 16, 45, 5, OAK); glass(p, 64, 45, 5, OAK);
    moss(p, 0, 58, 80, 6, 75, 0.35);
    p.outline(OUT);
    // awning over the door
    for (let x = 28; x < 52; x++) { const c = ((x - 28) >> 2) % 2 ? '#f1e6c8' : '#4a8a55'; p.rect(x, 40, 1, 5, c); p.px(x, 45, darken(c, 0.35)); p.px(x, 39, OUT); }
    clear(p, 32, 48);
  },
  /** 4 x 3. A hut under its own turf. */
  turfhut(p) {
    p.ell(32, 27, 31, 26, '#5f8a48');
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) {
      if (!p.get(x, y)) continue;
      const nx = (x - 32) / 31, ny = (y - 27) / 26, lit = -(nx * 0.5 + ny * 0.8) + (hash(x >> 1, y, 81) - 0.5) * 0.5;
      p.px(x, y, lit > 0.6 ? '#b5cd72' : lit > 0.2 ? '#8cb058' : lit > -0.3 ? '#6a9549' : '#4d7440');
    }
    for (const [x, y, c] of [[18, 8, '#f6e08a'], [40, 6, '#ffffff'], [50, 16, '#f6e08a'], [10, 18, '#ffffff'], [28, 14, '#e0668a']] as const) { p.px(x, y, c); p.px(x + 1, y, c); p.px(x, y + 1, '#4d7440'); }
    // log front
    for (let y = 26; y < 48; y++) for (let x = 7; x < 57; x++) { const r = (y - 26) % 5; p.px(x, y, r === 0 ? '#c39a62' : r === 4 ? '#4a3322' : x % 13 === 5 ? '#6b4a32' : '#8f6a42'); }
    for (let x = 4; x < 60; x++) { const h = 2 + (hash(x >> 1, 3, 82) * 3); p.rect(x, 24, 1, h, '#6a9549'); p.px(x, 24 + h, '#3d5c37'); }
    // a plank door and one small window
    p.rect(27, 31, 11, 17, '#3a281c'); p.rect(28, 32, 9, 16, '#6b4a32'); for (const x of [30, 33]) p.rect(x, 32, 1, 16, '#4a3322'); p.px(35, 40, '#d9b878');
    p.rect(44, 33, 8, 7, '#3a281c'); p.rect(45, 34, 6, 5, GLOWD); p.rect(45, 34, 3, 2, GLOW); p.rect(47, 34, 1, 5, '#3a281c');
    // chimney
    p.rect(12, 4, 6, 9, '#8a857b'); p.rect(12, 4, 2, 9, '#b3ab9a'); p.rect(11, 3, 8, 2, '#6a6763');
    p.outline(OUT);
  },
  /** 2 x 2. The charcoal stack, breathing. */
  kiln(p, f) {
    p.ell(16, 25, 15, 13, '#3f3638'); 
    for (let y = 8; y < 32; y++) for (let x = 0; x < 32; x++) if (p.get(x, y)) {
      const lit = -((x - 16) / 15 * 0.5 + (y - 24) / 13 * 0.8) + (hash(x >> 1, y >> 1, 83) - 0.5) * 0.6;
      p.px(x, y, y > 30 ? null : lit > 0.55 ? '#857566' : lit > 0.1 ? '#5f534c' : lit > -0.4 ? '#463c3c' : '#2f282c');
    }
    for (const [x, y] of [[8, 22], [15, 26], [23, 21], [12, 17]] as const) { p.rect(x, y, 2, 2, f ? '#ff9a3c' : '#d9582f'); p.px(x, y, '#ffd97a'); }
    p.outline(OUT);
    const s = '#d8d4cc', d = '#aaa49c';
    for (const [x, y, r] of f ? [[16, 7, 3], [19, 3, 2.4]] as const : [[15, 8, 2.6], [17, 4, 3], [21, 1, 1.6]] as const) { p.ell(x, y, r, r, d); p.ell(x - 0.6, y - 0.6, r * 0.7, r * 0.7, s); }
  },
  /** 10 x 3. Rootmaw: every root on the screen points at the hole (column 7, row 2). */
  maw(p) {
    p.ell(134, 30, 36, 24, '#4a3428'); for (let y = 6; y < 48; y++) for (let x = 88; x < 160; x++) if (p.get(x, y)) p.px(x, y, hash(x >> 1, y >> 1, 91) < 0.3 ? '#5f4534' : '#4a3428');
    limb(p, [160, 2, 140, 8, 128, 24], 10, 6, OAK, 92);
    limb(p, [104, 0, 109, 10, 112, 20, 116, 34], 7, 5, OAK, 93);
    limb(p, [160, 30, 146, 26, 132, 36], 9, 5, OAK, 94);
    limb(p, [0, 20, 14, 26, 26, 38, 42, 42], 6, 3, OAK, 96);
    limb(p, [124, 0, 122, 12, 120, 30], 8, 6, OAK, 97);
    limb(p, [160, 46, 148, 42, 134, 44], 5, 4, OAK, 98);
    // teeth over the mouth
    for (const [x, h] of [[112, 8], [116, 5], [123, 6], [127, 9]] as const) limb(p, [x, 28, x + 1, 32 + h], 2.6, 0.8, OAK, x);
    moss(p, 80, 0, 80, 12, 99, 0.35);
    p.outline(OUT);
    hole(p, 112, 32, 16, 16, OAK);
    p.rect(114, 40, 12, 8, '#120d16');
  },
  /** 6 x 3. Thin roots and a drag mark on the open ground, all pointing the same way. */
  drag(p) {
    for (let i = 0; i < 80; i++) { const x = 4 + i * 1.08, y = 40 - i * 0.02 * i * 0.22 - i * 0.18 + Math.sin(i * 0.3); p.rect(x, y, 2, 4, i % 9 < 7 ? '#a98a5c' : '#8a6d48'); p.px(x, y - 1, '#cbb27e'); }
    limb(p, [0, 16, 24, 14, 50, 10, 72, 2], 1.2, 2.6, OAK, 101);
    limb(p, [40, 46, 60, 36, 82, 22, 90, 8], 1.2, 2.6, OAK, 102);
  },
  /** 7 x 3. One root across the roof of the sanctuary, as thick as a house. */
  roofroot(p) {
    crown(p, 12, 2, 18, 12, 8, ELDER, 111);
    limb(p, [0, 4, 24, 8, 44, 18, 66, 14, 88, 22, 112, 40], 11, 7, OAK, 112);
    limb(p, [44, 18, 36, 32, 38, 47], 6, 3.4, OAK, 113);
    limb(p, [84, 20, 92, 34, 88, 47], 5, 3, OAK, 114);
    moss(p, 0, 0, 112, 18, 115, 0.45);
    p.outline(OUT);
  },
  /** 3 x 3. A tree the wind has pushed inland, with a fork in it; the bench stands under its arm (columns 1, 2). */
  bent(p) {
    limb(p, [7, 47, 9, 36, 16, 26, 28, 18], 5, 3, OAK, 121);
    limb(p, [14, 28, 26, 26, 38, 27], 2.6, 1.4, OAK, 122);
    crown(p, 32, 11, 17, 10, 6, PALE, 123);
    puff(p, 41, 25, 4, PALE, 3);
    p.outline(OUT);
  },
  /** 2 x 3: the same wind, a smaller tree. */
  bent2(p) {
    limb(p, [6, 47, 8, 34, 16, 24], 3.6, 2.4, OAK, 125);
    crown(p, 19, 16, 13, 12, 6, GREEN, 126);
    p.outline(OUT);
  },
  /** 5 x 3. The first arch of the old causeway; its feet are columns 0 and 4. */
  oldarch(p) {
    const S = '#a19c8e', L = '#cbc5b2', D = '#6f6b63', DD = '#474549';
    const stone = (x: number, y: number, w: number, h: number): void => { p.rect(x, y, w, h, S); p.rect(x, y, w, 1, L); p.rect(x, y, 1, h, L); p.rect(x, y + h - 1, w, 1, D); p.rect(x + w - 1, y, 1, h, DD); };
    for (const x of [1, 65]) for (let j = 0; j < 4; j++) { stone(x + (j % 2), 18 + j * 7, 13 - (j % 2), 7); }
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), x = 40 + Math.cos(a) * 33, y = 21 - Math.sin(a) * 16; if (i !== 9) stone(x - 5, y - 4, 10, 9); }
    stone(35, 0, 11, 12);
    moss(p, 0, 0, 80, 24, 131, 0.4);
    p.outline(OUT);
  },
};
for (const [id, w, h] of WOODS_PICTURES) {
  const memo: Pix[] = [];
  const whole = (f: number): Pix => {
    if (!memo[f]) { memo[f] = new Pix(w * 16, h * 16); PAINT[id]!(memo[f]!, f); }
    return memo[f]!;
  };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    T[`${id}_${i}${j}`] = (p, f) => { const all = whole(f); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, all.get(i * 16 + x, j * 16 + y)); };
  }
}

// ---------------------------------------------------------------- single tiles
/** Forest floor. */
T.moss = (p, _f, v = 0) => {
  p.fill('#739a58');
  for (let i = 0; i < 7; i++) { const x = Math.floor(hash(i, v, 141) * 16), y = Math.floor(hash(i, v, 142) * 16); for (let k = 0; k < 4; k++) p.px((x + k) % 16, (y + (k % 2)) % 16, '#66904f'); }
  for (let i = 0; i < 4; i++) { const x = Math.floor(hash(i, v, 143) * 16), y = Math.floor(hash(i, v, 144) * 16); p.px(x, y, '#8fb468'); p.px((x + 1) % 16, y, '#8fb468'); }
  if (v === 2) { p.px(5, 9, '#c39a4a'); p.px(6, 9, '#a5683a'); p.px(11, 4, '#a5683a'); }
  if (v === 3) for (const [x, y] of [[4, 5], [10, 11]] as const) { p.px(x, y, '#5b8447'); p.px(x + 1, y - 1, '#a3c472'); p.px(x + 2, y, '#5b8447'); }
};
TILE_VARIANTS.moss = 4;
// a felled giant, lying east-west: butt, trunk, broken end, root plate; and with a hollow in it
const log = (paint: (p: Pix) => void, l = 0, r = 16) => (p: Pix, _f: number, v = 0): void => {
  for (let y = 0; y < 16; y++) for (let x = l; x < r; x++) {
    const c = y < 1 ? OUT : y < 4 ? OAK.hi : y < 7 ? OAK.light : y < 11 ? OAK.base : y < 14 ? OAK.dark : y < 15 ? OAK.deep : OUT;
    const g = Math.sin(y * 1.7 + Math.sin((x + v * 16) * 0.35) * 0.8);
    p.px(x, y, y > 0 && y < 14 && g < -0.8 ? darken(c, 0.25) : c);
  }
  if (v === 1) { p.ell(8, 8, 3, 2.6, OAK.deep); p.ell(8, 7.6, 1.6, 1.4, OUT); }
  if (v !== 1) for (let x = l; x < r; x++) { const h = hash(x >> 1, v, 151); if (h < 0.55) { p.px(x, 1, '#8fb45a'); p.px(x, 2, '#5f8f4b'); if (h < 0.25) p.px(x, 3, '#4a7845'); } }
  paint(p);
};
T.log_mid = log(() => {});
TILE_VARIANTS.log_mid = 3;
const butt = (dark: boolean, flip: boolean) => (p: Pix): void => {
  p.ell(5, 8, 5, 8, OUT); p.ell(5.4, 8, 4, 7, '#d3ac72'); 
  if (dark) { p.ell(5.6, 8.4, 3.2, 5.8, '#1b1420'); } else { p.ell(5.6, 8, 2.8, 5, '#b98a52'); p.ell(5.8, 8, 1.7, 3, '#e2c48c'); p.px(5, 8, '#7a5a3c'); }
  if (flip) p.mirror();
};
T.log_w = log(butt(false, false), 5);
T.log_hole_w = log(butt(true, false), 5);
T.log_hole_e = log(butt(true, true), 5);
T.log_e = log((p) => { for (let y = 0; y < 16; y++) { const n = 10 + Math.floor(hash(y >> 1, 1, 152) * 6); for (let x = n; x < 16; x++) p.px(x, y, null); p.px(n, y, OUT); if (y > 1 && y < 13) p.px(n - 1, y, '#d3ac72'); } });
T.rootplate = (p) => {
  p.ell(7, 8, 6.4, 7.6, '#5f4534'); p.ell(6, 7, 4, 5, '#7a5a42');
  for (const [x, y] of [[13, 1], [15, 5], [15, 10], [13, 15], [8, 0], [8, 15]] as const) p.line(8, 8, x, y, OAK.light);
  for (const [x, y] of [[4, 5], [6, 11], [9, 4]] as const) p.px(x, y, '#a19c8e');
  p.outline(OUT);
};
/** Fruit lamps: one that burns, one that has gone out. */
const fruit = (lit: boolean) => (p: Pix, f: number): void => {
  p.line(8, 0, 8, 4, '#4a7845'); p.px(9, 3, '#8fb45a'); p.px(10, 2, '#8fb45a');
  p.ell(8, 9, 4, 4.6, lit ? '#f0a83c' : '#5c4a4a'); 
  if (lit) { p.ell(7.6, 9, 2.6, 3.2, f ? '#ffe9a0' : '#ffd97a'); p.px(7, 8, '#fffbe0'); } else p.px(6, 7, '#8a7670');
  p.rect(6, 4, 5, 1, '#4a7845');
  p.outline(OUT);
};
T.fruit_lamp = fruit(true);
T.fruit_dark = fruit(false);
/** A ribbon tied round a trunk, its ends in the wind. */
T.ribbon = (p, f) => {
  const c = '#d9f2c8', d = '#8fcf9c', e = '#4f8a68';
  p.rect(5, 10, 6, 2, c); p.rect(5, 12, 6, 1, e);
  for (let i = 0; i < 6; i++) {
    const w = Math.round(Math.sin((i + f * 2) * 0.9));
    p.rect(10 + i, 10 + w, 1, 2, i % 3 === 2 ? d : c); p.px(10 + i, 12 + w, e);
    if (i < 4) { p.rect(10 + i, 12 + i - w, 1, 1, c); p.px(10 + i, 13 + i - w, e); }
  }
};
/** A seat to stand on. */
T.low_bench = (p) => {
  p.rect(1, 6, 14, 5, '#a8743f'); p.rect(1, 6, 14, 1, '#d9ab6e'); p.rect(1, 8, 14, 1, '#7a5230'); p.rect(1, 10, 14, 1, '#7a5230');
  p.rect(2, 11, 2, 3, '#5a3a26'); p.rect(12, 11, 2, 3, '#5a3a26'); p.outline(OUT);
};
T.dog_bowl = (p) => { p.ell(8, 11, 5, 3, '#8a4a3a'); p.ell(8, 10, 4, 1.8, '#5b9ab8'); p.rect(4, 12, 8, 1, '#b86a50'); p.outline(OUT); };
/** What a slime leaves behind. */
T.slime_trail = (p, _f, v = 0) => {
  const c = '#9fd66a', l = '#dcf5a8';
  p.ell(7 + v, 8, 5, 2.6, c); p.ell(11 - v * 2, 10, 3, 1.8, c); p.px(5 + v, 7, l); p.px(6 + v, 7, l); p.px(12 - v * 2, 10, l); p.px(3, 12, c); p.px(13, 5, c);
};
TILE_VARIANTS.slime_trail = 2;
/** A pool of light on the ground, broken at its rim. */
const pool = (c: string, hi: string) => (p: Pix, f: number): void => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 8, (y - 7.5) / 6.5) + (f ? 0.04 : 0);
    if (d < 0.62) p.px(x, y, hi); else if (d < 1) p.px(x, y, c);
  }
};
T.light_warm = pool('#ffd97a33', '#ffe08a5c');
T.light_green = pool('#a9ff8a38', '#c4ffa066');
/** Fern as high as a man: fronds arching out from the middle. */
T.fern_high = (p, _f, v = 0) => {
  const L = '#9ccc62', B = '#5f9f48', D = '#2f6b3f';
  for (const [dx, h, len] of [[-1, 5, 7], [1, 5, 7], [-1, 9, 7], [1, 9, 7], [-1, 12, 4], [1, 12, 4], [0, 13, 1]] as const) {
    for (let i = 0; i <= len; i++) {
      const x = 8 + dx * i, y = 14 - h * Math.sin((i / len) * 2.1 + 0.25) * (v ? 0.95 : 1.05);
      for (let k = 1; k <= 3 - (i > len - 2 ? 1 : 0); k++) p.px(x, y + k, k === 3 ? D : i % 2 ? B : L);
      p.px(x, y, i % 2 ? L : '#d3ee90');
    }
  }
  p.rect(7, 2, 2, 12, B); p.rect(7, 2, 1, 11, L);
  p.outline('#1c3a2c');
};
TILE_VARIANTS.fern_high = 2;
