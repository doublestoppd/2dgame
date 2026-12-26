// Pictures of region 2, Leafhollow and the woods: the great trees, houses that
// were grown, roots, fallen trunks. Each is painted once as a whole and cut into
// tiles named <picture>_<column><row>; sizes are listed in src/core/tileset.ts
// (WOODS_PICTURES), the region's stamps say which cells are solid.

import { WOODS_PICTURES } from '../../core/tileset';
import { darken, hash, mix, Pix } from './draw';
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
/** A great crown: rows of puffs filling an ellipse, the front ones last. It is drawn in until its outline closes inside the picture. */
function crown(p: Pix, cx: number, cy: number, rx: number, ry: number, r: number, l: Leaf, seed: number, y0 = 0): void {
  const fit = (c: number, h: number, lo: number, hi: number): [number, number] => { const m = r * 1.15 + 1.5, a = Math.max(c - h, lo + m), b = Math.min(c + h, hi - m); return [(a + b) / 2, (b - a) / 2]; };
  [cx, rx] = fit(cx, rx, 0, p.w); [cy, ry] = fit(cy, ry, y0, p.h);
  const all: [number, number, number][] = [];
  for (let y = cy - ry; y <= cy + ry; y += r * 0.72)
    for (let x = cx - rx; x <= cx + rx; x += r * 1.05) {
      const jx = (hash(x, y, seed) - 0.5) * r * 0.8, jy = (hash(y, x, seed + 1) - 0.5) * r * 0.5;
      const ex = (x + jx - cx) / rx, ey = (y + jy - cy) / ry;
      if (ex * ex + ey * ey <= 1) all.push([x + jx, y + jy, r * (0.8 + hash(x, y, seed + 2) * 0.35)]);
    }
  // a ring of puffs carries the outline all the way round
  const ring = Math.max(6, Math.round((Math.PI * (rx + ry)) / (r * 1.15)));
  for (let i = 0; i < ring; i++) { const a = ((i + hash(i, seed, 3) * 0.5) / ring) * Math.PI * 2, k = 0.9 + hash(i, seed, 4) * 0.12; all.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, r * (0.82 + hash(i, seed, 5) * 0.3)]); }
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
/** The foot of a great trunk: it ends in uneven toes just above the last row, with shade on the ground and grass over the edge. Draws the outline too. */
function settle(p: Pix, seed: number): void {
  const h = p.h, bare: boolean[] = [];
  for (let x = 0; x < p.w; x++) {
    bare[x] = p.get(x, h - 1) == null && p.get(x, h - 2) == null;
    const k = 2 + Math.round(Math.abs(Math.sin(x * 0.34 + seed)) * 2.6 - 0.4);
    for (let y = h - k; y < h; y++) p.px(x, y, null);
  }
  p.outline(OUT);
  const body = p.d.slice(), was = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < h && body[y * p.w + x] != null;
  for (let x = 0; x < p.w; x++) for (let y = h - 7; y < h; y++) {
    if (was(x, y)) continue;
    let d = 9;
    for (let i = 0; i < 6; i++) { if (was(x, y - i)) d = Math.min(d, i); if (was(x - i, y)) d = Math.min(d, i); if (was(x - i, y - 1)) d = Math.min(d, i); }
    if (d < 5) p.px(x, y, d < 3 ? 'rgba(21,15,31,0.32)' : 'rgba(21,15,31,0.17)');
  }
  for (let x = 2; x < p.w - 3; x += 4 + Math.floor(hash(x, 1, seed) * 7)) {
    if (bare[x] || !was(x, h - 6)) continue;
    const y = h - 1 - Math.floor(hash(x, 2, seed) * 2);
    p.rect(x - 1, y, 4, 1, '#4a7845'); p.px(x - 1, y - 1, '#5f8f4b'); p.px(x, y - 1, '#5f8f4b'); p.px(x, y - 2, '#8fb45a'); p.px(x + 1, y - 1, '#4a7845'); p.px(x + 2, y - 1, '#5f8f4b'); p.px(x + 2, y - 2, '#6a9549');
    if (hash(x, 3, seed) < 0.5) p.px(x + 2, y - 3, '#8fb45a');
  }
}
/** Loose earth and grass where a root goes into the ground. */
function earth(p: Pix, x: number, y: number, rx: number, seed: number): void {
  for (let i = -rx; i <= rx; i++) { const k = Math.round(Math.sqrt(Math.max(0, 1 - (i / rx) ** 2)) * rx * 0.42); for (let j = -k; j <= k; j++) p.px(x + i, y + j, j < -k + 1 ? '#8a6d48' : hash(x + i, y + j, seed) < 0.25 ? '#6f5438' : '#5c4530'); }
  for (const i of [-rx, -Math.round(rx / 2), rx - 1]) { p.px(x + i, y + 1, '#4a7845'); p.px(x + i, y, '#6a9549'); p.px(x + i + 1, y - 1, '#8fb45a'); }
}
/** The line the lightning took: the same on both halves. One step for two rows. */
const JAG = Array.from({ length: 34 }, (_, i) => [0, 1, 3, 2, 0, -1, 0, 2, 1, -1, -2, 0, 1, 2, 0, -1, 1][i % 17]!);
/** Where the trunk was torn: pale heartwood, scorched towards the edge and the top. `side` 1 = the wound looks west. */
function split(p: Pix, edge: (y: number) => number, side: 1 | -1): void {
  for (let y = 30; y < 64; y++) for (let d = 0; d < 9; d++) {
    const x = edge(y) + d * side;
    if (!p.get(x, y)) continue;
    const top = Math.max(0, 46 - y) / 16, wide = 5 + Math.round(Math.sin(y * 0.5) * 1.4), grain = hash(d, y >> 3, 401);
    let c: string | null = d === 0 ? '#2a1d1c' : d < 1.4 + top * 4 ? (grain < 0.4 ? '#2a1d1c' : '#4a3230') : d < wide ? (side > 0 ? (grain < 0.35 ? '#c39a62' : '#ead0a2') : grain < 0.35 ? '#8f6a42' : '#c39a62') : d === wide ? '#5a3a26' : null;
    if (c === '#ead0a2' && y > 58) c = '#c39a62';
    if (c) p.px(x, y, c);
  }
}
/** The stump of a great old tree: weathered rings on the cut, the bark flaring into the toes. (`cx`, `y`) is the middle of the cut. Roots, moss and outline come from who calls. */
function oldStump(p: Pix, cx: number, y: number, rx: number, ry: number, foot: number, seed: number): void {
  trunk(p, y, foot, (j) => cx - rx - Math.max(0, j - foot + 9) ** 1.4 * 0.16, (j) => cx + rx + Math.max(0, j - foot + 9) ** 1.4 * 0.16, OAK, seed);
  p.ell(cx + 0.5, y + 0.8, rx + 0.4, ry + 0.4, OAK.deep); p.ell(cx, y, rx, ry, '#b08a5a');
  for (const [k, c] of [[0.9, '#cba673'], [0.74, '#a9824f'], [0.6, '#cba673'], [0.42, '#a9824f'], [0.27, '#cba673'], [0.12, '#7a5a3c']] as const) p.ell(cx - rx * 0.04, y, rx * k, ry * k, c);
  p.line(cx, y, Math.round(cx + rx * 0.7), Math.round(y + ry * 0.45), '#6b4a32'); p.line(cx - 1, y, Math.round(cx - rx * 0.35), Math.round(y - ry * 0.7), '#8a6440');
}
/** A thin shoot out of the old wood, with leaves on it. */
function shoot(p: Pix, x: number, y: number, h: number, lean: number, l: Leaf): void {
  p.line(x, y, x + lean, y - h + 3, OAK.dark); p.line(x + 1, y, x + 1 + lean, y - h + 3, OAK.light);
  puff(p, x + 1 - lean * 2.4, y - h * 0.5, 2.6, l, x + 2); puff(p, x + 1 + lean * 2.6, y - h * 0.62, 2.8, l, x + 1); puff(p, x + 0.5 + lean * 0.4, y - h + 2.6, 2.7, l, x);
}
const clear = (p: Pix, x: number, y: number, w = 16, h = 16): void => p.rect(x, y, w, h, null);

// ---------------------------------------------------------------- pictures
const PAINT: Record<string, (p: Pix, f: number) => void> = {
  /** 6 x 5. The oldest tree. The first row stays empty, the crown closes under it; the hollow is in the middle of its foot (column 3). */
  elder(p) {
    limb(p, [32, 58, 26, 68, 19, 78], 7, 3, OAK, 3);
    limb(p, [78, 60, 87, 70, 92, 78], 8, 2.4, OAK, 4);
    trunk(p, 32, 79, (y) => 23 - Math.min(4, Math.max(0, y - 62) * 0.3), (y) => 80 + Math.max(0, y - 58) ** 1.5 * 0.07, OAK, 5);
    limb(p, [40, 62, 36, 72, 31, 80], 4, 2.6, OAK, 6); limb(p, [70, 62, 74, 72, 80, 80], 4, 2.6, OAK, 7);
    for (const [x, y] of [[33, 56], [75, 54]] as const) { p.ell(x, y, 4, 5, OAK.light); p.ell(x + 0.5, y + 0.5, 2.6, 3.6, OAK.deep); }
    moss(p, 14, 64, 22, 8, 9, 0.42); moss(p, 72, 62, 18, 8, 10, 0.35);
    crown(p, 48, 30, 58, 22, 8.6, ELDER, 21, 16);
    for (const [x, y] of [[14, 40], [46, 45], [70, 43], [82, 38], [30, 44]] as const) puff(p, x, y, 6.5, ELDER, x);
    settle(p, 3);
    clear(p, 48, 52, 16, 28);
    hole(p, 49, 50, 14, 26, OAK);
    // the path runs on into the hollow: trodden earth, in shade under the arch, light where the stone stands
    for (let y = 63; y < 80; y++) for (let x = 49; x < 63; x++) {
      const e = Math.min(x - 48, 63 - x), t = y < 65 ? 0.62 : e < 2 && y < 75 ? 0.5 : y < 67 || (e < 3.4 && y < 75) ? 0.26 : y > 76 ? 0.12 : 0;
      if (y > 74 && e < (hash(x, y, 33) < 0.5 ? 2 : 1) && x !== 62) { p.px(x, y, '#5f8f4b'); continue; }
      p.px(x, y, mix((x * 5 + y * 3) % 23 === 0 ? '#d7c18b' : '#e3cf9c', '#4a3428', t));
    }
    // the sides of the arch end in toes, like the trunk
    for (const [x, d] of [[46, 1], [64, -1]] as const) { p.rect(x, 74, 2, 2, null); p.px(x + (d > 0 ? 1 : 0), 74, OAK.dark); p.rect(x - 1, 76, 4, 1, '#4a7845'); p.px(x, 75, '#8fb45a'); p.px(x + 1, 75, '#5f8f4b'); p.px(x + 2, 74, '#8fb45a'); p.rect(x - 1, 77, 4, 3, null); }
  },
  /** 3 x 4: a neighbour of the oldest tree, broken off by some storm long ago; its roots still hold the ground. */
  rootse(p) {
    limb(p, [28, 45, 18, 53, 4, 61], 5.4, 2, OAK, 11);
    trunk(p, 2, 62, (y) => 23 - Math.max(0, y - 40) ** 1.4 * 0.1 - (y < 30 ? 0 : 0), (y) => 41.5 + Math.sin(y * 0.33) * 1.2 + Math.max(0, y - 38) ** 1.35 * 0.1, OAK, 13);
    limb(p, [31, 48, 27, 56, 24, 63], 4, 2.4, OAK, 12);
    // where it broke: long splinters, falling off to the left, pale wood behind them
    const top = (x: number): number => (x < 37 ? 20 - (x - 23) * 1.05 : 5.3 + (x - 37) * 2.1) + [0, -3, 2, -1, 3, -4, 0, 2, -2, 1][(x >> 1) % 10]!;
    for (let x = 20; x < 48; x++) for (let y = 0; y < 34; y++) { const d = y - top(x); if (d < 0) p.px(x, y, null); else if (p.get(x, y) && d < 4 + (x % 3)) p.px(x, y, d < 1.5 ? '#ead0a2' : x % 3 === 0 ? '#8f6a42' : '#c39a62'); }
    // an owl's hole, shelves of fungus beside it
    p.ell(34, 31, 4.2, 5, OAK.light); p.ell(34.4, 31.6, 3.2, 4, '#1b1420');
    for (const [x, y, r] of [[25, 40, 4], [27, 46, 3.2]] as const) { p.ell(x, y + 1, r, 1.7, '#8a6440'); p.ell(x, y, r, 1.6, '#e8c890'); p.ell(x - 0.6, y - 0.5, r * 0.6, 0.8, '#f8e6bc'); }
    moss(p, 4, 44, 26, 16, 13, 0.32); moss(p, 36, 24, 7, 7, 14, 0.3); moss(p, 38, 42, 9, 10, 15, 0.3);
    settle(p, 14);
  },
  /** 4 x 2: the stump of another, felled. */
  rootsw(p) {
    limb(p, [34, 17, 46, 22, 60, 29], 5, 1.8, OAK, 14); limb(p, [10, 18, 5, 24, 2, 29], 4.4, 2, OAK, 15);
    oldStump(p, 22, 8, 15, 5.4, 30, 16);
    limb(p, [28, 21, 33, 26, 36, 31], 3.6, 1.8, OAK, 17); limb(p, [16, 22, 14, 27, 12, 31], 3.4, 1.8, OAK, 18);
    moss(p, 6, 12, 26, 9, 16, 0.42); moss(p, 38, 18, 14, 6, 17, 0.4);
    for (const [x, y] of [[9, 7], [12, 10], [15, 11]] as const) { p.px(x, y, '#8fb45a'); p.px(x + 1, y, '#5f8f4b'); }
    settle(p, 15);
  },
  /** 3 x 2 each: two stumps at the way into the village, one of them in flower again, one gone hollow. */
  rootloop(p) {
    limb(p, [36, 19, 42, 24, 46, 29], 4.4, 1.8, OAK, 19); limb(p, [12, 19, 6, 24, 2, 29], 4.4, 1.8, OAK, 20);
    oldStump(p, 24, 13, 13.5, 4.8, 30, 21);
    limb(p, [28, 22, 30, 27, 31, 31], 3.2, 1.8, OAK, 22);
    moss(p, 9, 16, 22, 8, 19, 0.38);
    shoot(p, 12, 15, 12, -1, BLOSSOM); shoot(p, 35, 16, 9, 1, BLOSSOM);
    settle(p, 17);
  },
  rootloop2(p) {
    limb(p, [34, 19, 41, 24, 46, 29], 4.4, 1.8, OAK, 24); limb(p, [9, 19, 4, 24, 1, 29], 4, 1.8, OAK, 25);
    oldStump(p, 21, 11, 14, 5.2, 30, 26);
    // the heart has rotted out; fern has moved in
    p.ell(21.5, 11, 9, 3.2, '#2a1d1c'); p.ell(22, 11.8, 7.6, 2.2, '#1b1420');
    for (const [x, y, d] of [[18, 11, -4], [20, 10, -2], [22, 10, 2], [24, 11, 4]] as const) { p.line(x, y, x + d, y - 6, '#5f9f48'); p.line(x, y - 1, x + d, y - 7, '#a6cf68'); p.px(x + d + Math.sign(d), y - 6, '#8fc25c'); p.px(x + d + Math.sign(d) * 2, y - 5, '#5f9f48'); }
    for (const [x, y, r] of [[13, 22, 3.6], [17, 26, 3]] as const) { p.ell(x, y + 1, r, 1.6, '#8a6440'); p.ell(x, y, r, 1.5, '#e8c890'); p.ell(x - 0.6, y - 0.5, r * 0.6, 0.7, '#f8e6bc'); }
    moss(p, 9, 16, 24, 5, 28, 0.3); moss(p, 24, 22, 12, 6, 26, 0.36); moss(p, 36, 19, 9, 6, 27, 0.36);
    settle(p, 18);
  },
  /** 6 x 5. The nest tree: pale bark, a light crown, and a nest as wide as a cart. Column 0 of row 3 is a gap between two roots. */
  nesttree(p) {
    trunk(p, 40, 79, (y) => 34 - Math.max(0, y - 66) * 0.7, (y) => 66 + Math.max(0, y - 58) ** 1.4 * 0.14, ASHY, 31);
    for (const [x, y, w] of [[40, 56, 6], [52, 62, 8], [44, 70, 5], [58, 52, 5], [36, 64, 4]] as const) { p.rect(x, y, w, 1, '#4a3f38'); p.rect(x + 1, y + 1, w - 3, 1, '#6b5d4a'); }
    limb(p, [44, 60, 37, 68, 24, 73, 7, 76], 6.4, 2, ASHY, 32); limb(p, [44, 66, 36, 73, 33, 80], 6, 3, ASHY, 34);
    limb(p, [60, 58, 68, 67, 78, 71, 89, 75], 7, 2, ASHY, 33); limb(p, [56, 66, 63, 73, 65, 80], 6, 3, ASHY, 35);
    crown(p, 48, 24, 46, 17, 8, PALE, 41);
    // it hangs lowest over the trunk; at both sides the boughs lift, and one can walk there
    for (const [x, y, r] of [[37, 43, 7], [61, 43, 7], [44, 46, 8], [55, 46, 8], [49, 47, 7.4]] as const) puff(p, x, y, r, PALE, x);
    p.rect(0, 47, 32, 17, null); p.rect(80, 47, 16, 17, null);
    // the nest, woven of twigs, with three eggs
    p.ell(50, 17, 18, 9, '#4e3827'); p.ell(50, 15, 18, 8, '#8a6a42'); p.ell(50, 14, 13, 5, '#3c2b20');
    for (let i = 0; i < 26; i++) { const a = i * 0.7, x = 50 + Math.cos(a) * 16, y = 16 + Math.sin(a) * 6.5; p.line(x - 4, y + (i % 3) - 1, x + 4, y - (i % 3) + 1, i % 3 ? '#b58f58' : '#d9b878'); }
    for (const [x, y] of [[45, 13], [51, 14], [56, 12]] as const) { p.ell(x, y, 3, 3.6, '#e8f0ea'); p.ell(x + 0.8, y + 1, 2, 2.4, '#b7cfd0'); p.px(x - 1, y - 1, '#ffffff'); }
    for (let x = 36; x < 65; x += 3) p.line(x, 19 + (x % 2), x + 3, 21, '#b58f58');
    settle(p, 5);
  },
  /** 4 x 4 each. One oak in two halves, black where the lightning went through. */
  oakl(p) {
    limb(p, [38, 50, 30, 58, 22, 62], 5, 2, OAK, 57);
    trunk(p, 30, 63, (y) => 35 - Math.max(0, y - 52) * 0.5, (y) => 57 + JAG[y >> 1]!, OAK, 51);
    limb(p, [44, 40, 30, 32, 22, 22], 6, 4, OAK, 52);
    split(p, (y) => 57 + JAG[y >> 1]!, -1);
    limb(p, [48, 50, 56, 45, 66, 42], 3, 2.6, OAK, 59);
    crown(p, 28, 18, 30, 20, 7.4, RUSSET, 53);
    settle(p, 6);
  },
  oakr(p) {
    trunk(p, 30, 63, (y) => 6 + JAG[y >> 1]!, (y) => 47 + Math.max(0, y - 52) * 0.5, OAK, 54);
    limb(p, [44, 50, 51, 57, 58, 62], 5, 2, OAK, 58);
    limb(p, [26, 40, 38, 30, 46, 22], 6, 4, OAK, 55);
    split(p, (y) => 6 + JAG[y >> 1]!, 1);
    hole(p, 17, 44, 14, 20, OAK);
    crown(p, 36, 18, 30, 20, 7.4, RUSSET, 56);
    settle(p, 7);
    // the floor of the hollow
    for (let y = 56; y < 63; y++) for (let x = 17; x < 31; x++) p.px(x, y, y < 58 ? '#241a1f' : y < 61 ? '#3f2d25' : '#5f4632');
  },
  /** 2 x 1. The bough of the left half that still reaches over the ravine, broken off. */
  oakbough(p) {
    limb(p, [-6, 11, 6, 9, 15, 8, 24, 4], 2.7, 1.3, OAK, 60); limb(p, [13, 8, 19, 11, 22, 13], 1.4, 0.7, OAK, 61);
    p.outline(OUT);
    // pale splinters where it tore
    for (const [x, y, n] of [[24, 2, 3], [24, 3, 5], [23, 4, 4], [24, 5, 2]] as const) p.rect(x, y, n, 1, y < 4 ? '#ead0a2' : '#b98a52');
  },
  /** 5 x 4 each, the door left out at (2, 3): a tree people live in, and one with autumn in it. */
  bower(p) {
    trunk(p, 24, 63, (y) => 10 - Math.max(0, y - 50) * 0.25, (y) => 69 + Math.max(0, y - 50) * 0.25, OAK, 61);
    limb(p, [13, 50, 8, 58, 3, 62], 5, 2, OAK, 69); limb(p, [67, 50, 72, 58, 77, 62], 5, 2, OAK, 70);
    crown(p, 40, 14, 40, 22, 8.5, GREEN, 63);
    glass(p, 18, 47, 5, OAK); glass(p, 62, 47, 5, OAK); glass(p, 40, 31, 4, OAK);
    p.rect(12, 54, 12, 2, OAK.light); p.rect(56, 54, 12, 2, OAK.light);
    for (const x of [13, 16, 20, 22, 57, 60, 64, 66]) { p.px(x, 53, x % 2 ? '#e0668a' : '#f6d06a'); p.px(x, 55, '#5f8f4b'); }
    moss(p, 0, 58, 80, 6, 64, 0.35);
    // two steps of bracket fungus beside the door
    p.ell(30, 58, 4, 1.6, '#e8c890'); p.ell(29, 53, 3, 1.4, '#d3a86c');
    settle(p, 8);
    clear(p, 32, 48);
  },
  oakhouse(p) {
    trunk(p, 24, 63, (y) => 11 - Math.max(0, y - 50) * 0.3, (y) => 68 + Math.max(0, y - 48) * 0.25, OAK, 65);
    limb(p, [14, 50, 9, 58, 3, 62], 5, 2, OAK, 69); limb(p, [66, 50, 71, 57, 77, 62], 5, 2, OAK, 70);
    crown(p, 38, 15, 39, 21, 9, BLOSSOM, 67);
    glass(p, 20, 45, 6, OAK); glass(p, 62, 48, 4, OAK);
    // a small round balcony of ironwood:
    // a door in the leaves, a deck on two struts, a rail; the leaves close over both ends
    p.ell(60, 24, 6, 7, BLOSSOM.deep); hole(p, 56, 19, 8, 14, OAK, '#3a2230'); p.rect(57, 23, 6, 10, '#6b4a32'); p.rect(57, 23, 1, 10, '#8f6a42'); p.rect(59, 24, 1, 9, '#4a3322'); p.px(61, 28, '#f6d06a');
    p.line(53, 37, 57, 43, OAK.dark); p.line(54, 37, 58, 43, OAK.light); p.line(67, 37, 63, 43, OAK.dark); p.line(66, 37, 62, 43, OAK.light);
    p.ell(60, 34, 11, 3, OUT); p.ell(60, 33.4, 10, 2.6, '#b98a52'); p.ell(60, 32.8, 9, 1.8, '#d9b878');
    for (let i = -4; i <= 4; i++) { const x = 60 + i * 2.4, d = Math.round(Math.sqrt(1 - (i / 4.4) ** 2) * 2); p.rect(x, 29 + d, 1, 5, OAK.light); }
    for (let x = 50; x < 71; x++) { const d = Math.round(Math.sqrt(Math.max(0, 1 - ((x - 60) / 11) ** 2)) * 2); p.px(x, 28 + d, OAK.hi); p.px(x, 29 + d, OAK.dark); }
    puff(p, 49, 31, 4.4, BLOSSOM, 41); puff(p, 72, 30, 4.6, BLOSSOM, 42);
    moss(p, 0, 58, 80, 6, 68, 0.35);
    settle(p, 9);
    clear(p, 32, 48);
  },
  /** 5 x 4. The shop: a stump wider than a barn, still sprouting. */
  stumpshop(p) {
    trunk(p, 18, 63, (y) => 7 - Math.max(0, y - 48) * 0.25, (y) => 72 + Math.max(0, y - 48) * 0.25, OAK, 71);
    limb(p, [10, 50, 7, 58, 3, 62], 5, 2, OAK, 69); limb(p, [69, 50, 73, 57, 77, 62], 5, 2, OAK, 70);
    // the cut, with its rings
    p.ell(39.5, 17, 35, 13, OAK.deep); p.ell(39, 15.5, 34, 12.5, '#c39a62'); 
    for (const [r, c] of [[31, '#e2c48c'], [26, '#cda66c'], [21, '#e2c48c'], [15, '#cda66c'], [9, '#e2c48c'], [4, '#b98a52']] as const) p.ell(38 + (31 - r) * 0.12, 15.5, r, r * 0.37, c);
    p.line(40, 15, 62, 21, '#9c7650'); p.line(38, 15, 20, 9, '#b08856');
    moss(p, 4, 3, 26, 12, 73, 0.3);
    // young shoots stand up from the rim
    for (const [x, y, h, lean] of [[7, 20, 12, -1], [13, 13, 8, 1], [66, 12, 8, 1], [73, 19, 13, 1]] as const) {
      p.line(x, y, x + lean, y - h + 3, OAK.dark); p.line(x + 1, y, x + 1 + lean, y - h + 3, OAK.light);
      puff(p, x + 0.5, y - h * 0.45, 2.8, GREEN, x); puff(p, x + 1 + lean, y - h + 3, 3.2, GREEN, x + 1);
    }
    glass(p, 16, 45, 5, OAK); glass(p, 64, 45, 5, OAK);
    moss(p, 0, 58, 80, 6, 75, 0.35);
    settle(p, 10);
    // awning over the door
    for (let x = 28; x < 52; x++) { const c = ((x - 28) >> 2) % 2 ? '#f1e6c8' : '#4a8a55'; p.rect(x, 40, 1, 5, c); p.px(x, 45, darken(c, 0.35)); p.px(x, 39, OUT); }
    clear(p, 32, 48);
  },
  /** 4 x 3. A hut under its own turf. */
  turfhut(p) {
    const L = ['#4a3322', '#6b4a32', '#8f6a42', '#b98a52'];
    // the log front
    for (let y = 27; y < 47; y++) for (let x = 8; x < 56; x++) { const r = (y - 27) % 5; p.px(x, y, r === 0 ? L[3]! : r === 4 ? L[0]! : r === 3 || hash(x >> 3, y, 82) < 0.16 ? L[1]! : L[2]!); }
    // log ends where the side walls come through
    for (const x of [9, 51]) for (let y = 29; y < 47; y += 5) { p.ell(x + 1.5, y, 2.4, 2.2, L[0]!); p.ell(x + 1.2, y - 0.3, 1.6, 1.5, '#d3ac72'); p.px(x + 1, y - 1, '#ead0a2'); }
    // a plank door on iron straps, a small window
    p.rect(26, 29, 12, 18, '#2b1d15'); p.rect(27, 30, 10, 17, L[1]!); p.rect(27, 30, 1, 17, L[2]!); for (const x of [30, 33]) p.rect(x, 30, 1, 17, L[0]!); p.rect(27, 33, 7, 1, '#37353f'); p.rect(27, 42, 7, 1, '#37353f'); p.px(35, 38, '#d9b878');
    p.rect(41, 32, 9, 8, '#2b1d15'); p.rect(42, 33, 7, 6, GLOWD); p.rect(42, 33, 4, 3, GLOW); p.rect(45, 33, 1, 6, '#2b1d15'); p.rect(42, 36, 7, 1, '#2b1d15'); p.rect(41, 40, 9, 1, L[3]!);
    // the roof: one thick slope of turf from the ridge to the eaves
    const ridge = (x: number): number => 5 + Math.round(Math.sin(x * 0.19) * 0.9 + ((x - 32) / 26) ** 4 * 3), eave = (x: number): number => 26 + Math.round(Math.sin(x * 0.5) * 0.6);
    for (let y = 2; y < 30; y++) { const w = 23 + (y - 4) * 0.36 + (y < 8 ? -(8 - y) * 0.7 : 0); for (let x = Math.round(32 - w); x < 32 + w; x++) {
      if (y < ridge(x) || y > eave(x)) continue;
      const t = (y - 5) / 21, n = hash(x >> 1, y, 81), tuft = hash((x + (y >> 2) * 3) >> 2, y >> 2, 83);
      p.px(x, y, y === ridge(x) ? '#c9dc84' : y > eave(x) - 2 ? '#4d7440' : tuft < 0.16 && (y & 3) < 2 ? '#a3c472' : t < 0.3 ? (n < 0.3 ? '#a3c472' : '#8cb058') : t < 0.72 ? (n < 0.22 ? '#6a9549' : '#7ba350') : n < 0.3 ? '#5b8447' : '#6a9549');
    } }
    // bark under the turf, grass hanging over it, its shade on the logs
    for (let x = 2; x < 62; x++) if (p.get(x, eave(x))) { p.px(x, eave(x) + 1, '#d9cdb4'); p.px(x, eave(x) + 2, '#7a6248'); if (x > 7 && x < 56) { p.px(x, eave(x) + 3, L[0]!); } if (hash(x, 5, 84) < 0.45) { p.px(x, eave(x) + 1, '#5b8447'); if (hash(x, 6, 84) < 0.5) p.px(x, eave(x) + 2, '#6a9549'); } }
    // banks of earth against both walls
    for (const s of [-1, 1]) for (let y = 30; y < 48; y++) { const w = 2 + ((y - 30) / 17) ** 1.6 * 8; for (let i = 0; i < w; i++) { const x = s < 0 ? 9 - i : 54 + i; p.px(x, y, i > w - 2 || y > 45 ? '#5b8447' : hash(x >> 1, y >> 1, 85) < 0.3 ? '#8cb058' : s < 0 ? '#7ba350' : '#6a9549'); } }
    // flowers have seeded themselves up there
    for (const [x, y, c] of [[17, 12, '#f6e08a'], [25, 18, '#ffffff'], [47, 15, '#f6e08a'], [12, 21, '#e0668a'], [36, 10, '#ffffff'], [54, 22, '#e0668a']] as const) { p.px(x, y, c); p.px(x + 1, y, c); p.px(x, y + 1, '#4d7440'); }
    // the chimney sits on the ridge: field stone under a wider cap, black inside
    for (let y = 4; y < 11; y++) for (let x = 41; x < 49; x++) p.px(x, y, (y + ((x >> 2) & 1) * 2) % 4 === 1 ? '#747067' : x < 43 ? '#b8b2a2' : x > 46 ? '#747067' : '#99958b');
    p.rect(40, 1, 10, 3, '#99958b'); p.rect(40, 1, 10, 1, '#d9d2bd'); p.rect(40, 3, 10, 1, '#5f5c55'); p.rect(48, 2, 2, 1, '#747067'); p.rect(42, 1, 6, 1, '#2f282c'); p.rect(40, 11, 10, 1, '#5b8447'); p.px(41, 10, '#8cb058'); p.px(47, 10, '#6a9549');
    p.outline(OUT);
    for (let x = 0; x < 64; x += 3) if (hash(x, 1, 86) < 0.7 && (x < 26 || x > 38) && p.get(x, 46)) { p.px(x, 47, '#4a7845'); p.px(x, 46, '#6a9549'); p.px(x + 1, 47, '#5f8f4b'); }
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
  /** 10 x 3. Rootmaw: every root on the screen points at the hole (column 7, row 2); each comes out of the ground by itself. */
  maw(p) {
    // the mound: thrown-up earth, lit from the left and above, in lumps; turf still on its back
    p.ell(128, 31, 30.4, 23, '#4a3428');
    for (let y = 6; y < 47; y++) for (let x = 96; x < 160; x++) if (p.get(x, y)) {
      const nx = (x - 128) / 30, ny = (y - 31) / 23, row = y >> 2, lump = hash((x + (row % 2) * 3) >> 2, row, 91), l = -(nx * 0.7 + ny * 0.75) + (lump - 0.5) * 0.7;
      p.px(x, y, l > 0.62 ? '#9c7650' : l > 0.3 ? '#7f5f43' : l > -0.1 ? '#644834' : l > -0.5 ? '#4a3428' : '#38271f');
      if (y & 3 || lump > 0.5) continue; p.px(x, y, l > 0.2 ? '#b08a5e' : '#7a5a42');
    }
    for (let x = 104; x < 153; x++) { const y0 = Math.ceil(31 - 23 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 128) / 30.4) ** 2))), n = 2 + Math.round((Math.sin(x * 0.7) + Math.sin(x * 0.31)) * 1.3); for (let j = 0; j < n; j++) p.px(x, y0 + j, j === 0 ? '#a5c46e' : j === n - 1 ? '#5b8447' : '#7ba350'); }
    limb(p, [155, 9, 147, 10, 137, 16, 128, 27], 2, 6, OAK, 92);
    limb(p, [103, 5, 107, 11, 111, 20, 115, 33], 1.6, 5, OAK, 93);
    limb(p, [156, 26, 147, 24, 138, 29, 131, 37], 2, 5.4, OAK, 94);
    // a stump by itself in the west, and even its longest root runs that way
    limb(p, [15, 25, 26, 31, 34, 40, 44, 45], 4.4, 1.2, OAK, 96); limb(p, [5, 25, 3, 28, 2, 30], 2.6, 1.4, OAK, 90);
    oldStump(p, 11, 19, 8.4, 3.1, 30, 89); limb(p, [11, 25, 12, 28, 13, 31], 2.8, 1.6, OAK, 88);
    limb(p, [126, 4, 123, 12, 120, 28], 1.8, 6, OAK, 97);
    limb(p, [155, 42, 146, 39, 135, 43], 1.6, 4.4, OAK, 98); limb(p, [100, 41, 105, 38, 113, 42], 1.8, 4, OAK, 95);
    for (const [x, h] of [[112, 8], [116, 5], [123, 6], [127, 9]] as const) limb(p, [x, 28, x + 1, 32 + h], 2.6, 0.8, OAK, x);
    moss(p, 100, 0, 52, 14, 99, 0.24);
    settle(p, 11);
    hole(p, 112, 32, 16, 16, OAK);
    p.rect(114, 40, 12, 8, '#120d16');
    earth(p, 44, 45, 3, 14);
    for (const [x, y] of [[4, 32], [9, 32], [16, 32], [20, 31]] as const) { p.rect(x - 1, y, 4, 1, '#4a7845'); p.px(x, y - 1, '#8fb45a'); p.px(x + 2, y - 1, '#5f8f4b'); }
    for (const [x, y] of [[155, 10], [103, 5], [126, 4], [156, 27], [155, 43], [100, 42]] as const) earth(p, x, y, 3, x);
  },
  /** 6 x 3. Thin roots and a drag mark on the open ground, all pointing the same way. */
  drag(p) {
    // the furrow comes out of the hole, wide and shallow, and runs out in the grass
    const way = [91, -6, 84, 10, 66, 24, 42, 35, 12, 41], n = 260;
    const at = (t: number): [number, number] => { const k = Math.min(3.999, t * 4), i = Math.floor(k), u = k - i, q = (j: number, o: number): number => way[Math.max(0, Math.min(4, j)) * 2 + o]!; const c = (o: number): number => { const a = q(i - 1, o), b = q(i, o), d = q(i + 1, o), e = q(i + 2, o); return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); }; return [c(0), c(1)]; };
    const lay: { d: number; t: number }[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, [cx, cy] = at(t), r = 5.4 - t * 1.6 + Math.sin(t * 23) * 0.5; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { if (x < 0 || y < 0 || x >= 96 || y >= 48) continue; const e = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15) / r; if (e > 1) continue; const s = (x + 0.5 - cx) * 0.45 + (y + 0.5 - cy) * 0.9, o = lay[y * 96 + x], v = e > 0.72 ? (s < 0 ? 1 : 3) : 2; if (!o || Math.abs(o.d) > e) lay[y * 96 + x] = { d: e, t: v * 10 + t }; } }
    lay.forEach((o, i) => { const x = i % 96, y = Math.floor(i / 96), v = Math.floor(o.t / 10), t = o.t % 10; if (t > 0.7 && hash(x >> 1, y, 104) < (t - 0.7) / 0.3) return; p.px(x, y, v === 1 ? '#6b4a2c8c' : v === 3 ? '#fff0c878' : (x + y * 2) % 11 < 2 ? '#6b4a2c66' : '#7a56344a'); });
    for (const [x, y] of [[74, 25], [58, 34], [49, 24], [30, 44], [68, 14], [36, 31]] as const) { p.px(x, y, '#8a6d48'); p.px(x + 1, y, '#8a6d48'); p.px(x, y - 1, '#c9a874'); p.px(x + 1, y + 1, '#1f1a2440'); }
    // two roots run the same way, half sunk: they dip under and come up again
    const root = (pts: readonly number[], r0: number, r1: number, seed: number): void => { const q = new Pix(p.w, p.h); limb(q, pts, r0, r1, OAK, seed); q.outline(OUT); for (let y = p.h - 1; y >= 0; y--) for (let x = p.w - 1; x >= 0; x--) if (q.get(x, y) && !q.get(x - 1, y - 2)) p.px(x + 1, y + 2, '#1f1a2438'); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); } };
    root([80, -5, 68, 4, 54, 9, 38, 12, 24, 17, 10, 19], 3.2, 0.7, 101); root([50, 9, 42, 16, 34, 19], 1.6, 0.6, 103);
    root([94, -5, 93, 8, 86, 21, 74, 30, 62, 37, 50, 44], 3.2, 0.7, 102); root([84, 23, 86, 32, 82, 40], 1.6, 0.6, 105);
    for (const [x, y] of [[10, 19], [34, 20], [50, 44], [82, 40]] as const) earth(p, x, y, 2, x);
    // grass has crept over them here and there
    for (const [x, y] of [[62, 5], [44, 10], [27, 15], [90, 13], [79, 26], [66, 34]] as const) { p.rect(x, y, 4, 1, '#6a9549'); p.px(x + 1, y - 1, '#8fb45a'); p.px(x + 3, y - 1, '#8fb45a'); p.px(x + 1, y + 1, '#4a7845'); }
  },
  /** 3 x 3. A tree the wind has pushed inland, with a fork in it; the bench stands under its arm (columns 1, 2). */
  bent(p) {
    limb(p, [8, 47, 9, 36, 16, 26, 28, 18], 4.6, 3, OAK, 121); limb(p, [8, 38, 5, 44, 2, 47], 3.4, 1.4, OAK, 127); limb(p, [9, 38, 14, 46], 3.4, 1.6, OAK, 128);
    limb(p, [14, 28, 26, 26, 38, 27], 2.6, 1.4, OAK, 122);
    crown(p, 28, 11, 19, 11, 5, PALE, 123);
    puff(p, 38, 25, 4, PALE, 3); puff(p, 42, 21, 3, PALE, 4);
    settle(p, 12);
  },
  /** 2 x 3: the same wind, a smaller tree. */
  bent2(p) {
    limb(p, [7, 42, 8, 34, 16, 24], 4, 2.4, OAK, 125);
    limb(p, [8, 38, 5, 43, 2, 45], 3.2, 1.4, OAK, 129); limb(p, [8, 38, 11, 43, 14, 45], 3.2, 1.4, OAK, 130); limb(p, [7, 40, 7, 46], 2.6, 1.8, OAK, 131);
    crown(p, 17, 15, 14, 13, 4.6, GREEN, 126);
    puff(p, 26, 24, 3, GREEN, 7);
    settle(p, 13);
    for (const x of [1, 6, 11]) { p.rect(x, 46, 4, 1, '#4a7845'); p.px(x + 1, 45, '#8fb45a'); p.px(x + 3, 45, '#5f8f4b'); p.px(x + 2, 44, '#8fb45a'); }
  },
  /** 5 x 3. The first arch of the old causeway; its feet are columns 0 and 4. */
  oldarch(p) {
    const S = ['#6f6b63', '#8b8679', '#a19c8e', '#b8b2a0', '#cbc5b2'];
    // two equal piers of three courses on a wider foot
    for (const x0 of [1, 65]) for (let y = 17; y < 32; y++) for (let x = x0 - (y > 27 ? 1 : 0); x < x0 + 14 + (y > 27 ? 1 : 0); x++) {
      const c = y > 27 ? 3 : Math.floor((y - 17) / 4), j = (y - 17) % 4 === 3 || (y < 28 && x === x0 + (c % 2 ? 5 : 9)) || y === 31;
      p.px(x, y, j ? '#5c5954' : (y - 17) % 4 === 0 ? S[4]! : x < x0 + 3 ? S[3]! : x > x0 + 11 ? S[1]! : hash(x >> 2, c, x0 + 3) < 0.4 ? S[3]! : S[2]!);
    }
    // the bow: wedge stones round one centre, the keystone larger; joints run to the middle
    for (let y = 0; y < 20; y++) for (let x = 0; x < 80; x++) {
      const u = x + 0.5 - 40, w = 19 - y - 0.5, o = Math.hypot(u / 39, w / 18), i = Math.hypot(u / 25.5, w / 9.5);
      if (w < 0 || i < 1) continue;
      const a = Math.atan2(w / 14, u / 32) / Math.PI * 13, k = Math.floor(a), f = a - k, key = k === 6;
      if (o > (key ? 1.06 : 0.98) || (k === 9 && o > 0.86)) continue;
      const lit = (k > 6 ? 1 : 0) + (o > 0.84 ? 1 : 0) - (i < 1.14 ? 2 : 0);
      p.px(x, y, f < 0.09 || f > 0.95 ? '#5c5954' : S[Math.max(0, Math.min(4, 2 + lit + (hash(k, 1, 133) < 0.3 ? 1 : 0)))]!);
    }
    moss(p, 0, 0, 80, 9, 131, 0.34); moss(p, 0, 17, 16, 6, 132, 0.3); moss(p, 65, 26, 15, 5, 134, 0.3);
    p.outline(OUT);
    for (const [x, n] of [[4, 5], [12, 3], [66, 4], [75, 6]] as const) for (let i = 0; i < n; i++) p.px(x, 17 + i, i === n - 1 ? '#8fb45a' : '#5f8f4b');
  },
  /** 2 x 8. The sea cliff: turf that breaks off, a face of grey rock, surf. The meadow is the plateau. */
  seacliff(p, f) {
    const lip = (y: number): number => { const jut = (a: number, b: number): number => Math.max(0, Math.min(1, (y - a) / 5, (b - y) / 5)); return 20 + Math.sin(y * 0.21) * 1.6 + Math.sin(y * 0.47 + 1) * 1.2 - jut(60, 82) * 13 - jut(86, 101) * 9; };
    // at its south end the cliff comes down to the beach: lower and lower, a last few stones, then sand
    const end = (x: number): number => 100 + Math.sin(x * 0.45) * 1.6 + Math.max(0, x - 14) * 0.25;
    const land = (x: number, y: number): boolean => (y < 0 ? x >= lip(0) : x >= lip(y) && y < end(x));
    const R = ['#4a484c', '#5f5c58', '#747067', '#99958b', '#b8b2a2', '#d9d2bd'];
    for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
      if (land(x, y)) {
        // bare rock on the spurs, turf behind them
        const back = x - Math.max(13, lip(y) + 2) + Math.sin(y * 0.6) * 1.5;
        const rim = !land(x - 1, y) || !land(x, y + 1);
        if (back < 0) p.px(x, y, rim ? R[5]! : hash((x + y) >> 2, y >> 3, 141) < 0.3 ? R[3]! : R[4]!);
        else if (back < 2.4) p.px(x, y, hash(x, y >> 1, 142) < 0.5 ? '#7fae58' : '#5a964c');
        else if (x < 17) p.px(x, y, '#a5c46e');
        continue;
      }
      let dv = 99, dh = 99;
      for (let k = 1; k <= 13; k++) { if (dv > 50 && land(x, y - k)) dv = k; if (dh > 50 && land(x + k, y)) dh = k; }
      const deep = y >= 99 && x >= 13 ? Math.max(0, 10 - (x - 13) * 0.55) : y > 99 ? 5 : 8;
      if (y > 113 || (y > 101 && x > 17 && dv > deep)) continue;
      if (dv <= deep || dh <= 7) {
        const d = Math.min(dv / deep, dh / 7), crack = hash((x + (y >> 3)) >> 1, y >> 2, 143);
        p.px(x, y, d > 0.86 ? R[0]! : crack < 0.16 ? R[1]! : dv <= deep && dv < dh ? (d < 0.3 ? R[3]! : R[2]!) : d < 0.35 ? R[4]! : d < 0.6 ? R[3]! : R[2]!);
      } else if (Math.min(dv - deep, dh - 7) < 2.2 + Math.sin(y * 0.7 + x * 0.6 + f * 1.6) * 1.3) p.px(x, y, hash(x >> 1, y, 144 + f) < 0.62 ? '#ffffff' : '#bfe0ea');
    }
    // (no specks where its foot runs out in the turf, no surf on the sand)
    for (let y = 98; y < 128; y++) for (let x = 0; x < 32; x++) { const c = p.get(x, y); if (c && ((c === '#ffffff' || c === '#bfe0ea') ? x > 11 && y > 103 : x > 24)) p.px(x, y, null); }
    // stones and sea pinks along the brink
    const stone = (x: number, y: number, r: number): void => { p.ell(x + 1.4, y + 1.2, r + 1, r * 0.75, '#1f1a2440'); const q = new Pix(p.w, p.h); q.ell(x, y, r, r * 0.8, R[3]!); q.ell(x - r * 0.25, y - r * 0.25, r * 0.65, r * 0.45, R[4]!); q.ell(x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.2, R[5]!); q.map((_a, b) => (b > y + r * 0.35 ? R[1]! : undefined)); q.outline('#231d26'); for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = q.get(a, b); if (c) p.px(a, b, c); } };
    const pink = (x: number, y: number): void => { p.ell(x, y, 3.4, 2, '#4a7845'); p.ell(x - 0.4, y - 0.5, 2.6, 1.4, '#6a9549'); for (const [a, b] of [[-2, -1], [0, -2], [2, -1], [1, 0]] as const) { p.px(x + a, y + b, '#f0a4bf'); p.px(x + a, y + b + 1, '#d0628c'); } };
    stone(27, 8, 3.4); pink(26, 20); stone(26, 33, 4.2); stone(30, 38, 1.8); pink(28, 50); stone(26, 68, 3.6); stone(12, 71, 2.6); pink(27, 82); stone(27, 90, 3.2); pink(25, 98);
    stone(17, 113, 3.6); stone(25, 112, 2.4); stone(21, 118, 2.6); stone(29, 115, 1.6);
  },
  /** 5 x 3. The mushroom ring on the green of Leafhollow, round a disc of darker grass. */
  fairyring(p, f) {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 80; x++) {
      const d = Math.hypot((x + 0.5 - 40) / 33, (y + 0.5 - 25) / 19.5) + (hash(x >> 1, y >> 1, 161) - 0.5) * 0.05;
      if (d < 0.8) p.px(x, y, hash(x >> 1, y, 162) < 0.1 ? '#6f9a55' : '#638b4c');
      else if (d < 1) p.px(x, y, hash(x >> 1, y, 163) < 0.3 ? '#4f7c42' : '#567f45');
    }
    const caps = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * Math.PI * 2 + 0.2 + (hash(i, 1, 164) - 0.5) * 0.12; return [Math.round(40 + Math.cos(a) * 31), Math.round(26 + Math.sin(a) * 17.6), [3, 4, 2.6, 5, 3.4][i % 5]!] as const; }).sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of caps) for (let j = -4; j <= 4; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i / (r * 2 + 1), j / (r + 0.6)); if (d < 1) p.px(x + i, y + j, d < 0.6 ? (f ? '#6fae7a' : '#6aa674') : f ? '#659d62' : '#62975c'); }
    for (const [x, y, r] of caps) {
      const q = new Pix(p.w, p.h), h = Math.round(r * 1.5);
      q.rect(x - 1, y - h, r > 3 ? 3 : 2, h, '#d9e6dc'); q.rect(x + (r > 3 ? 1 : 0), y - h, 1, h, '#9fb9b8');
      q.ell(x, y - h, r, r * 0.72, '#3b9aa3'); q.ell(x - 0.3, y - h - 0.5, r * 0.85, r * 0.5, '#6fcfcf'); q.ell(x - r * 0.25, y - h - r * 0.25, r * 0.5, r * 0.28, f ? '#d8fbf4' : '#a5ebe4');
      q.outline('#1b3540');
      for (let b = Math.max(0, y - 14); b < Math.min(48, y + 3); b++) for (let a = 0; a < 80; a++) { const c = q.get(a, b); if (c) p.px(a, b, c); }
    }
  },
  /** 3 x 3. The round place of Leafhollow with its well (solid in the middle), and the well's roof for the layer above. */
  wellround(p) {
    const S = ['#747067', '#8b877c', '#99958b', '#aca695', '#c2bba6'];
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const u = x + 0.5 - 24, w = y + 0.5 - 25, d = Math.hypot(u, w * 1.06), r = Math.floor(d / 5.6);
      if (r > 3 || d < 4) continue;
      const n = Math.max(6, r * 7), a = (Math.atan2(w, u) / Math.PI / 2 + 0.5) * n + r * 0.37, k = Math.floor(a), t = d - r * 5.6, s = (a - k) * (d * Math.PI * 2 / n);
      if (r === 3 && hash(k, r, 171) < 0.2) continue;
      const joint = t < 1 || s < 1;
      p.px(x, y, joint ? '#5f5c55' : t > 4.7 && w < 0 ? S[4]! : t < 1.9 && w > 0 ? S[4]! : S[1 + Math.floor(hash(k, r, 172) * 3)]!);
      if (joint && hash(x, y, 173) < 0.18) p.px(x, y, '#6a9549');
    }
    wellBody(p, 24, 30);
  },
  wellroof(p) { wellBody(p, 24, 30, true); },
  /** 2 x 2 each. A sunk bed of the temple garden: a stone kerb round water, one with its steps on the other side, one gone dry. */
  gardenbed(p) { kerb(p, 181); bedSteps(p, 20); lily(p, 9, 12); lily(p, 14, 17, true); },
  gardenbedb(p) { kerb(p, 187); bedSteps(p, 6); lily(p, 22, 19, true); },
  gardendry(p) {
    for (let y = 4; y < 29; y++) for (let x = 4; x < 28; x++) p.px(x, y, hash(x >> 1, y >> 1, 191) < 0.2 ? '#7a6248' : y < 8 ? '#5f4c3a' : '#8a7052');
    // the mud has dried into plates
    for (const l of [[4, 14, 11, 12, 16, 15, 22, 12, 28, 15], [11, 12, 13, 6, 12, 4], [16, 15, 15, 21, 18, 28], [15, 21, 8, 23, 4, 22], [22, 12, 24, 5], [15, 21, 23, 22, 28, 20], [8, 23, 9, 28]]) for (let i = 2; i < l.length; i += 2) { p.line(l[i - 2]!, l[i - 1]! + 1, l[i]!, l[i + 1]! + 1, '#a98d68'); p.line(l[i - 2]!, l[i - 1]!, l[i]!, l[i + 1]!, '#463528'); }
    kerb(p, 193);
    for (const [x, y] of [[9, 18], [21, 11], [24, 26]] as const) { p.line(x, y, x - 2, y - 5, '#8a7a4a'); p.line(x + 1, y, x + 2, y - 6, '#b5a062'); p.line(x, y, x, y - 4, '#6b5d38'); p.rect(x - 1, y + 1, 4, 1, '#1f1a2440'); }
  },
  /** 2 x 2. The old road breaks off into the pool: single slabs still dry at its edge, tilted ones farther out under water. */
  sunkroad(p) {
    for (const [pts, a, b] of [[[3, 3, 13, 1, 15, 7, 6, 9], '#5b83a0', '#7196ad'], [[14, 10, 23, 8, 25, 13, 16, 16], '#6f929f', '#93acb0'], [[1, 19, 8, 17, 10, 23, 3, 26], '#6489a0', '#86a4b0'], [[17, 1, 24, 3, 22, 7, 16, 6], '#6f929f', '#93acb0'], [[4, 28, 11, 27, 12, 32, 4, 32], '#5b83a0', '#7196ad']] as const) {
      const q = new Pix(32, 32); q.poly([...pts], a);
      q.map((x, y) => (!q.get(x, y - 1) ? b : !q.get(x, y + 1) || !q.get(x + 1, y) ? '#3f6680' : undefined));
      q.d.forEach((c, i) => { if (c) p.d[i] = c; });
    }
    for (const [x, y, w, h, k] of [[25, 0, 7, 7, 0], [28, 8, 4, 7, 3], [17, 10, 8, 6, 0], [27, 14, 5, 2, 0], [9, 17, 7, 7, 2], [12, 25, 4, 7, 0]] as const) {
      p.rect(x - 1, y + h - 1, w + 1, 2, '#24445e'); p.rect(x - 1, y + 1, 1, h, '#24445e');
      const q = new Pix(32, 32); flag(q, x, y, w, h, k); q.d.forEach((c, i) => { if (c) p.d[i] = c; });
      for (let i = x - 2; i < x + w; i++) if (hash(i, y, 247) < 0.6) p.px(i, y + h + 1, '#dff0f2');
    }
  },
  /** 3 x 3. Ash and coal dust round the kiln, thick at its foot, thin towards the hut. */
  soot(p) {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const d = Math.hypot((x - 15) / 32, (y - 26) / 21) + (hash(x >> 1, y >> 1, 201) - 0.5) * 0.12 + Math.sin(x * 0.4 + y * 0.3) * 0.04;
      if (d < 1) p.px(x, y, d < 0.6 ? '#2f282cb0' : d < 0.8 ? '#2f282c78' : d < 0.92 ? '#2f282c48' : '#2f282c22');
    }
    for (const [x, y] of [[6, 37], [20, 40], [36, 21], [27, 42], [39, 30], [12, 43], [35, 8]] as const) { p.rect(x, y, 3, 2, '#241f23'); p.px(x, y, '#6f6466'); p.px(x + 1, y, '#4a4146'); }
    for (const [x, y] of [[9, 40], [38, 12], [24, 38], [37, 26]] as const) { p.rect(x, y, 3, 1, '#a39a94'); p.px(x + 1, y + 1, '#857b78'); }
  },
  /** 4 x 3. What comes out of the green cave: its light, and one long smear of slime from the threshold to the bushes. */
  slimeway(p, f) {
    // (a round pool of light before the mouth, thinning out to its rim)
    for (let y = 0; y < 26; y++) for (let x = 40; x < 64; x++) { const d = Math.hypot((x + 0.5 - 55.6) / 8.2, (y + 0.5 - 4) / (f ? 17.5 : 16.5)); if (d < 1) p.px(x, y, d < 0.4 ? '#c4ffa060' : d < 0.62 ? '#bcff9844' : d < 0.82 ? '#b0ff8c28' : '#a9ff8a14'); }
    const pts = [[57, 0], [56, 8], [50, 17], [38, 23], [26, 25], [17, 32], [8, 40], [3, 42]] as const, q = new Pix(p.w, p.h);
    for (let i = 1; i < pts.length; i++) for (let k = 0; k <= 12; k++) { const t = k / 12, a = pts[i - 1]!, b = pts[i]!, s = (i - 1 + t) / 7; q.ell(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2.9 - s * 1.3 + Math.sin(s * 33) * 0.8, 2.1 - s * 0.7 + Math.sin(s * 27) * 0.6, '#8ecb5c'); }
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) if (q.get(x, y)) p.px(x, y, !q.get(x, y - 1) || !q.get(x - 1, y) ? '#c9ec94d0' : !q.get(x, y + 1) || !q.get(x + 1, y) ? '#5a9345b0' : (x * 3 + y * 5) % 29 < 2 ? '#e6fbc0' : '#8fc95ea0');
    for (const [x, y, r] of [[45, 27, 1.6], [31, 18, 1.4], [20, 40, 1.8], [11, 34, 1.2]] as const) { p.ell(x, y, r, r * 0.8, '#7fbf55'); p.px(x - 1, y - 1, '#d8f5a0'); }
  },
};
/** A well with a round curb, a crank and a shingled roof on two posts; its foot at (x, y). `roof`: only what is above a head. */
function wellBody(p: Pix, x: number, y: number, roof = false): void {
  const q = new Pix(p.w, p.h), S = ['#55534f', '#747067', '#99958b', '#b8b2a2', '#d9d2bd'];
  if (!roof) {
    p.ell(x + 2, y + 1, 11, 4, '#1f1a2440');
    q.rect(x - 9, y - 7, 18, 7, S[2]!); q.ell(x, y, 9, 3.6, S[2]!);
    for (let j = y - 7; j < y + 4; j++) for (let i = x - 9; i < x + 9; i++) if (q.get(i, j)) { const c = Math.floor((j - y + 8) / 3), e = (j - y + 8) % 3 === 0 || (i + c * 3) % 6 === 0; q.px(i, j, e ? S[0]! : i < x - 4 ? S[3]! : i > x + 4 ? S[1]! : S[2]!); }
    q.ell(x, y - 7, 9, 3.8, S[3]!); q.ell(x - 1, y - 7.6, 8, 2.8, S[4]!); q.ell(x, y - 7, 6.6, 2.5, '#17141b'); q.ell(x + 0.5, y - 5.9, 4.6, 1.1, '#3f6f96'); q.px(x - 2, y - 6, '#9fd2e4');
  }
  for (const i of [x - 9, x + 7]) { q.rect(i, y - 20, 2, 14, OAK.light); q.rect(i + 1, y - 20, 1, 14, OAK.dark); }
  // the roof: leaves cut like shingles, for this is Leafhollow
  for (let j = 0; j < 10; j++) { const w = 6 + j * 0.75; for (let i = Math.round(-w); i < w; i++) { const s = (i + (j >> 1) % 2 * 2 + 40) % 4; q.px(x + i, y - 29 + j, j === 0 ? '#c9dc84' : j === 9 ? '#2c5a41' : j % 2 && s === 0 ? '#2c5a41' : i < -w * 0.3 ? '#7fb552' : j % 2 ? '#4f8f4a' : '#5f9a4e'); } }
  q.outline(OUT);
  // one beam from post to post, the rope wound round its middle, a bucket on the rope over the dark water; the crank outside
  q.rect(x - 7, y - 18, 14, 3, '#b98a52'); q.rect(x - 7, y - 18, 14, 1, '#d9b878'); q.rect(x - 7, y - 16, 14, 1, '#6b4a32');
  q.rect(x - 2, y - 19, 4, 5, '#d9c697'); for (const j of [y - 18, y - 16]) q.rect(x - 2, j, 4, 1, '#9c8558');
  q.rect(x, y - 14, 1, 2, '#d9c697');
  q.rect(x - 3, y - 12, 6, 5, '#8f6a42'); q.rect(x - 3, y - 12, 6, 1, '#d9b878'); q.rect(x - 3, y - 11, 1, 4, '#b58a5a'); q.rect(x + 2, y - 11, 1, 4, '#5a3a26'); q.rect(x - 3, y - 9, 6, 1, '#55525f'); q.rect(x - 2, y - 7, 4, 1, '#3a271b');
  q.rect(x + 9, y - 17, 2, 1, '#7d7a88'); q.rect(x + 10, y - 17, 1, 4, '#7d7a88'); q.rect(x + 10, y - 14, 2, 1, '#b98a52'); q.px(x + 11, y - 16, OUT); q.px(x + 9, y - 16, OUT);
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const c = q.get(i, j); if (c && (!roof || j < 16)) p.px(i, j, c); }
}
/** The stone rim of a garden bed, 32 x 32, open in the middle: long slabs, seen from above, with their inner side in the north and west. */
function kerb(p: Pix, seed: number): void {
  const S = ['#5c5954', '#8b877c', '#a19c8e', '#b8b2a0', '#d3ccb8'];
  for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
    const e = Math.min(x - 1, y - 1, 30 - x, 30 - y), corner = (x < 7 || x > 24) && (y < 7 || y > 24);
    if (e > (corner ? 4 + (hash(x, y, seed) < 0.4 ? 1 : 0) : y < 8 ? 6 : 4)) continue;
    const flat = x > 6 && x < 25, k = flat ? Math.floor((x + seed) / 8) : 9 + Math.floor((y + seed) / 8), cut = flat ? (x + seed) % 8 === 0 : (y + seed) % 8 === 0;
    let c = cut || (corner && (Math.abs(x - 15.5) < 9.6 || Math.abs(y - 15.5) < 9.6) && e < 5) ? S[0]! : S[2 + (hash(k, y < 16 ? 1 : 2, seed) < 0.4 ? 1 : 0)]!;
    if (c !== S[0]) { if (e === 0 && (x === 1 || y === 1)) c = S[4]!; else if (e === 0) c = S[1]!; else if (e >= 4) c = corner ? S[1]! : y < 8 ? '#6f6b63' : S[1]!; }
    p.px(x, y, c);
  }
  // one slab has sunk, grass grows in the joints
  for (const [x, y] of [[3, 24], [25, 4], [28, 14], [9, 28]] as const) { p.px(x, y, '#5f8f4b'); p.px(x + 1, y, '#8fb45a'); p.px(x, y - 1, '#8fb45a'); p.px(x + 1, y + 1, '#4a7845'); }
  const b = p.d.slice(), was = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 32 && y < 32 && b[y * 32 + x] != null;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (!was(x, y) && (x < 1 || y < 1 || x > 30 || y > 30) && (was(x + 1, y) || was(x - 1, y) || was(x, y + 1) || was(x, y - 1))) p.px(x, y, '#3d4a35');
}
/** Two steps down into the bed from the south. */
function bedSteps(p: Pix, x: number): void {
  p.rect(x, 24, 7, 2, '#b8b2a0'); p.rect(x, 26, 7, 1, '#8b877c'); p.rect(x, 22, 7, 2, '#8fb0b4'); p.rect(x, 23, 7, 1, '#6f98a4'); p.px(x, 21, '#dff0f2'); p.px(x + 4, 21, '#dff0f2'); p.px(x + 5, 21, '#dff0f2');
}
function lily(p: Pix, x: number, y: number, bloom = false): void {
  p.ell(x + 0.5, y + 1, 3.4, 2, '#2c5a6e80'); p.ell(x, y, 3.2, 1.9, '#4f8f4a'); p.ell(x - 0.5, y - 0.4, 2.2, 1.1, '#8cc070'); p.px(x + 2, y, '#7fb8d0'); p.px(x + 1, y, '#3f7a42');
  if (bloom) { p.rect(x - 1, y - 2, 3, 2, '#f6d6e4'); p.px(x, y - 3, '#ffffff'); p.px(x, y - 1, '#f6d06a'); }
}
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
T.log_butt_e = log(butt(false, true), 5);
T.log_hole_w = log(butt(true, false), 5);
T.log_hole_e = log(butt(true, true), 5);
/** The far end of a hollow trunk: seen a little from the side, but one can see that there is a way out. */
T.log_hole_r = log((p) => {
  for (let y = 0; y < 16; y++) { const n = 9.6 + Math.sqrt(Math.max(0, 1 - ((y - 7.5) / 8) ** 2)) * 5.6; for (let x = 8; x < 16; x++) if (x > n) p.px(x, y, null); }
  p.ell(10.6, 8, 4.4, 8, OUT); p.ell(10.7, 8, 3.7, 7, '#d3ac72'); p.ell(10.3, 7.6, 3.2, 6.2, '#b98a52'); p.ell(10.9, 8.2, 2.9, 5.9, '#1b1420');
  p.rect(13, 4, 1, 3, '#ead0a2');
});
const torn = (flip: boolean) => log((p) => {
  // long splinters, pale inside
  for (let y = 0; y < 16; y++) {
    const n = [9, 10, 13, 14, 11, 8, 9, 12, 15, 13, 10, 9, 12, 11, 9, 8][y]!;
    for (let x = n; x < 16; x++) p.px(x, y, null);
    p.px(n, y, OUT); if (y > 0 && y < 15) { p.px(n - 1, y, '#ead0a2'); p.px(n - 2, y, '#d3ac72'); if (y % 3) p.px(n - 3, y, '#b98a52'); }
  }
  if (flip) p.mirror();
});
T.log_e = torn(false);
T.log_jag_w = torn(true);
/** The root end of a thrown tree: the trunk flares, then the plate of roots and earth stands up on its edge. */
const plate = (flip: boolean) => (p: Pix): void => {
  for (let x = 0; x < 9; x++) for (let y = 0; y < 16; y++) p.px(x, y, y < 1 ? OUT : y < 4 ? OAK.hi : y < 7 ? OAK.light : y < 11 ? OAK.base : y < 14 ? OAK.dark : y < 15 ? OAK.deep : OUT);
  for (const [y, n] of [[2, 6], [5, 8], [9, 7], [12, 8]] as const) p.rect(8 - n, y, n, 1, y < 7 ? OAK.base : OAK.deep);
  const q = new Pix(16, 16);
  // roots of every length: some torn off short, some still long and bent
  for (const [x0, y0, x1, y1, x2, y2] of [[10, 3, 11, 1, 10, 0], [11, 4, 13, 2, 14, 2], [12, 6, 13, 6, 13, 5], [12, 8, 14, 9, 15, 8], [12, 11, 13, 12, 13, 13], [11, 13, 13, 15, 14, 15], [9, 13, 8, 15, 8, 15]] as const) { q.line(x0, y0, x1, y1, OAK.base); q.line(x1, y1, x2, y2, OAK.light); q.px(x0, y0 - 1, OAK.light); }
  q.ell(10, 8, 2.9, 6.4, '#4a3428'); q.ell(11.4, 10, 2, 2.6, '#4a3428'); q.ell(9.6, 7.4, 2.2, 5.4, '#6f5438'); q.ell(9, 5.5, 1.4, 3, '#8a6d48');
  for (const [x, y] of [[10, 5], [11, 10], [9, 12]] as const) { q.px(x, y, '#a19c8e'); q.px(x, y + 1, '#55534f'); }
  q.outline(OUT);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
  if (flip) p.mirror();
};
T.rootplate = plate(false);
T.rootplate_w = plate(true);
/** Broken boughs in a heap, the way a storm leaves them. */
T.brash = (p, _f, v = 0) => {
  const q = new Pix(16, 16);
  p.ell(8.6, 13.4, 7.2, 2.2, '#1f1a2440');
  const set = ([
    [[1, 13, 8, 9, 15, 5], [3, 5, 8, 10, 14, 13], [6, 14, 9, 8, 8, 2]],
    [[0, 9, 7, 11, 15, 12], [3, 14, 8, 8, 13, 5], [11, 14, 7, 8, 3, 3]],
    [[1, 12, 9, 13, 15, 10], [2, 9, 8, 9, 14, 4], [12, 14, 11, 8, 7, 3]],
    [[1, 7, 6, 11, 14, 13], [2, 14, 7, 9, 9, 2], [15, 8, 9, 12, 3, 13]],
    [[2, 14, 9, 12, 15, 8], [1, 10, 7, 12, 14, 14], [13, 13, 10, 7, 10, 1]],
  ] as const)[v % 5]!;
  const dry: Bark = { deep: '#3f3530', dark: '#5c4d42', base: '#7d6a58', light: '#a08a70', hi: '#bda686' };
  set.forEach((l, i) => { const r = new Pix(16, 16); limb(r, l, 1.5, 0.7, i === 1 ? dry : OAK, i + v); r.outline(OUT); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = r.get(x, y); if (c) q.px(x, y, c); } });
  // what leaves are left have turned
  for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(hash(i, v, 211) * 11), y = 4 + Math.floor(hash(i, v, 212) * 8); q.px(x, y, '#6a9549'); q.px(x + 1, y, i % 2 ? '#a9b45a' : '#8cb058'); q.px(x + 1, y + 1, '#3f7a42'); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
};
TILE_VARIANTS.brash = 5;
/** The washtub, pushed back a little from the post of the line. */
T.tub_back = (p) => { const q = new Pix(16, 16); T.washtub!(q, 0, 0); for (let y = 0; y < 13; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y + 3); if (c) p.px(x, y, c); } };
/** Berry bushes in a bed of turned earth, one to a cell; the bed runs through and shows in front of them. */
const berries = (l: boolean, r: boolean) => (p: Pix, _f: number, v = 0): void => {
  for (let x = l ? 1 : 0; x < (r ? 15 : 16); x++) {
    const e = (l && x < 3) || (r && x > 12) ? 1 : 0, y0 = 7 + e, y1 = 15 - e;
    for (let y = y0; y <= y1; y++) p.px(x, y, y === y1 ? '#5a3f2a' : y === y1 - 1 ? '#7a573a' : (x + y * 3) % 7 === 0 ? '#6b4a32' : '#8a6444');
    if (hash(x, v, 221) < 0.2) p.px(x, y1 - 2, '#b08a5e');
  }
  const q = new Pix(16, 16), o = v % 4, dx = [0, 1, -1, 0][o]!, tall = [0, -1, 0, 1][o]!;
  p.ell(8.5 + dx, 12.2, 6.4, 1.6, '#3a281c80');
  const leaf: Leaf = { deep: '#1f4a36', dark: '#2c6442', base: '#3f8249', light: '#5fa04e', hi: '#93c765' };
  for (const [x, y, s] of [[5, 8.6, 3.4], [11, 8.6, 3.4], [8, 5.8 + tall * 0.6, 3.7], [6, 10.4, 2.8], [10.5, 10.4, 2.8]] as const) puff(q, x + dx, y, s, leaf, x + o * 7);
  // clusters hang where the light falls in
  const at = ([[[5, 7], [10, 5], [9, 10]], [[7, 4], [11, 8], [5, 10]], [[4, 8], [8, 6], [12, 9]], [[6, 5], [10, 9], [12, 6]]] as const)[o]!;
  for (const [x, y] of at) { q.rect(x + dx, y, 2, 2, '#c8344a'); q.px(x + dx, y, '#ff9aa4'); q.px(x + dx + 1, y + 2, '#c8344a'); q.px(x + dx + 2, y + 1, '#8a2338'); }
  q.outline('#1c3a2c');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
};
T.berry_w = berries(true, false); T.berry_m = berries(false, false); T.berry_e = berries(false, true);
TILE_VARIANTS.berry_w = TILE_VARIANTS.berry_m = TILE_VARIANTS.berry_e = 4;
/** Fruit lamps hang out of the lower leaves of a crown, well above the ground: one that burns, one that has gone out. */
const fruit = (lit: boolean) => (p: Pix, f: number): void => {
  if (lit) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x + 0.5 - 11, y + 0.5 - 6) / (f ? 5.9 : 5.5); if (d < 1) p.px(x, y, d < 0.8 ? '#ffd97a4c' : '#ffd97a26'); }
    // and its light on the ground below
    for (let y = 12; y < 16; y++) for (let x = 5; x < 16; x++) { const d = Math.hypot((x + 0.5 - 11) / 5.4, (y + 0.5 - 14.2) / 1.7); if (d < 1) p.px(x, y, d < 0.6 ? '#ffd97a55' : '#ffd97a2c'); }
  }
  const q = new Pix(16, 16), [a, b, c, d, e] = lit ? ['#e8923a', '#f7b84e', f ? '#ffe9a0' : '#ffd97a', '#fffbe0', '#c96a2c'] : ['#6f6660', '#8a8078', '#a39a8e', '#cfc7b8', '#544b48'];
  q.ell(11, 6.4, 3.4, 4, a); q.ell(10.6, 6.2, 2.5, 3.1, b); q.ell(10.2, 5.8, 1.6, 2.1, c); q.px(10, 4, d!); q.px(9, 5, d!); q.px(12, 9, e!); q.px(13, 8, e!);
  if (!lit) { q.line(12, 4, 11, 6, '#544b48'); q.line(11, 6, 12, 8, '#544b48'); }
  q.rect(9, 2, 4, 1, lit ? '#6a9549' : '#5b6b3a'); q.rect(10, 1, 2, 1, '#4a7845');
  q.outline(OUT);
  // the leaves it hangs from
  for (const [x, y, k] of [[7, 0, 0], [8, 0, 1], [9, 0, 1], [10, 0, 0], [11, 0, 1], [12, 0, 1], [13, 0, 2], [14, 0, 2], [8, 1, 2], [9, 1, 0], [12, 1, 1], [13, 1, 2]] as const) q.px(x, y, ['#8fb45a', '#5f9a4e', '#3f7a4e'][k]!);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const g = q.get(x, y); if (g) p.px(x, y, g); }
};
T.fruit_lamp = fruit(true);
T.fruit_dark = fruit(false);
/** A ribbon tied round a trunk (the renderer hangs it on the trunk of its cell): two turns, a knot, two ends that stir. */
T.ribbon = (p, f, v = 0) => {
  const [c, d, e] = ([['#a9e08c', '#6db56a', '#2f5f48'], ['#ee9a7c', '#cf5a50', '#6e2f3a'], ['#9cd6ea', '#5b9cc4', '#2f4f74']] as const)[v % 3]!, y = [8, 10, 9][v % 3]!;
  p.rect(6, y, 4, 1, c); p.rect(6, y + 1, 4, 1, d); p.rect(6, y + 2, 4, 1, e);
  // the knot is at the side; two short ends hang from it, clear of the bark
  p.rect(10, y, 1, 2, c); p.px(11, y + 1, d); p.px(10, y + 2, e);
  const s = f ? 1 : 0;
  p.px(11, y + 2, d); p.px(12, y + 2, c); p.px(11, y + 3, d); p.px(13, y + 3, c); p.px(11 - s, y + 4, d); p.px(13 + s, y + 4 - s, d); p.px(12, y + 3, e);
};
TILE_VARIANTS.ribbon = 3;
/** A seat to stand on. */
T.low_bench = (p) => {
  p.rect(1, 6, 14, 5, '#a8743f'); p.rect(1, 6, 14, 1, '#d9ab6e'); p.rect(1, 8, 14, 1, '#7a5230'); p.rect(1, 10, 14, 1, '#7a5230');
  p.rect(2, 11, 2, 3, '#5a3a26'); p.rect(12, 11, 2, 3, '#5a3a26'); p.outline(OUT);
};
T.dog_bowl = (p) => { p.ell(8, 11, 5, 3, '#8a4a3a'); p.ell(8, 10, 4, 1.8, '#5b9ab8'); p.rect(4, 12, 8, 1, '#b86a50'); p.outline(OUT); };
/** A pool of light on the ground, thinning out to its rim. */
const pool = (c: string) => (p: Pix, f: number): void => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x + 0.5 - 8) / 8, (y + 0.5 - 8) / 5.6) * (f ? 0.95 : 1);
    if (d < 1) p.px(x, y, c + (d < 0.42 ? '66' : d < 0.68 ? '44' : d < 0.86 ? '2a' : (x + y) % 2 ? '1c' : '0a'));
  }
};
T.light_warm = pool('#ffe08a');
/** The last snow on the summer side: thin, eaten away at the rim, wet earth round it. */
T.thaw_patch = (p, _f, v = 0) => {
  const spots = ([[[6, 7, 5, 2.6], [11, 10, 3.4, 1.9]], [[9, 9, 5.6, 2.4], [4, 6, 2, 1.1]], [[8, 6, 4, 2], [5, 11, 3.6, 1.8], [12, 12, 1.8, 1]]] as const)[v % 3]!;
  const lie = (x: number, y: number, grow: number): boolean => spots.some(([a, b, r, h]) => Math.hypot((x + 0.5 - a) / (r + grow), (y + 0.5 - b) / (h + grow * 0.7)) + (hash(x >> 1, y, 231 + v) - 0.5) * 0.36 < 1);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (lie(x, y, 0)) p.px(x, y, !lie(x, y + 1, 0) ? '#a9c8d6' : !lie(x, y - 1, 0) ? '#ffffff' : hash(x, y, 233) < 0.16 ? '#c6dde6' : '#e2eef2');
    else if (lie(x, y, 1.4)) p.px(x, y, '#4d6b4080');
  }
};
TILE_VARIANTS.thaw_patch = 3;
/** One slab like those of the old road; under water it is only a paler shape. */
function flag(p: Pix, x: number, y: number, w: number, h: number, chip: number): void {
  p.rect(x, y, w, h, '#8f9486'); p.rect(x, y, w, 1, '#a7ab9a'); p.rect(x, y, 1, h, '#979c8d'); p.rect(x, y + h - 1, w, 1, '#666b62'); p.rect(x + w - 1, y + 1, 1, h - 1, '#70756b');
  p.px(x + 2 + (chip % 3), y + 2, '#818679'); p.px(x + 3 + (chip % 3), y + 3, '#818679');
  // one corner is gone
  const [cx, cy] = [[x, y], [x + w - 1, y + h - 1], [x + w - 1, y], [x, y + h - 1]][chip & 3]!, [i, j] = [cx === x ? 1 : -1, cy === y ? 1 : -1];
  p.px(cx!, cy!, null); p.px(cx! + i!, cy!, null); p.px(cx!, cy! + j!, null);
}
/** The last slabs of the E5 paving, sunk into the grass: the size and the stone of those that still lie in their rows. */
T.slab_loose = (p, _f, v = 0) => {
  for (const [x, y, w, h, k] of ([[[1, 1, 11, 7, 1], [8, 10, 7, 5, 0]], [[3, 6, 12, 7, 3]], [[0, 2, 7, 6, 2], [6, 9, 9, 6, 1]]] as const)[v % 3]!) {
    const q = new Pix(16, 16); flag(q, x, y, w, h, k);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = q.get(i, j); if (c) p.px(i, j, c); }
    // grass closes over its edges
    for (let i = x - 1; i <= x + w; i++) { const n = hash(i, y, 241 + v); if (n < 0.62) p.px(i, y + h - 1, n < 0.3 ? '#8cb058' : '#6a9549'); if (n < 0.36) p.px(i, y + h - 2, '#8cb058'); if (n > 0.8) p.px(i, y, '#7fae58'); p.px(i, y + h, '#5f8f4b80'); }
    for (let j = y + 1; j < y + h; j++) if (hash(x, j, 244 + v) < 0.4) { p.px(x, j, '#7fae58'); if (j & 1) p.px(x + w - 1, j, '#6a9549'); }
  }
};
TILE_VARIANTS.slab_loose = 3;
/** Stones that have come down between the cliff and the first pier of the arch (over the last column of the rock). */
T.arch_rubble = (p) => {
  const q = new Pix(16, 16);
  for (const [x, y, r, c] of [[12, 2, 3.4, 0], [14, 6, 3.2, 1], [11.6, 9.6, 4.4, 0], [15, 11.6, 3.4, 1], [9.6, 14, 3.4, 1], [14, 15.6, 3.8, 0]] as const) {
    const [l, b, d] = c ? ['#b8b2a0', '#8b8679', '#6f6b63'] : ['#cbc5b2', '#a19c8e', '#6f6b63'], k = new Pix(16, 16);
    k.ell(x, y, r, r * 0.8, b!); k.map((i, j) => (j < y - r * 0.2 && i < x + r * 0.4 ? l! : i > x + r * 0.45 || j > y + r * 0.4 ? d! : undefined)); k.outline('#38343a');
    for (let i = 0; i < 256; i++) if (k.d[i]) q.d[i] = k.d[i]!;
  }
  q.px(12, 1, '#8fb45a'); q.px(13, 1, '#5f8f4b'); q.px(11, 7, '#8fb45a'); q.px(12, 7, '#5f8f4b'); q.px(9, 12, '#8fb45a');
  for (let i = 0; i < 256; i++) if (q.d[i]) p.d[i] = q.d[i]!;
};
/** Where a path stops being one: patches of bare earth between the leaves, fewer and fewer. */
const worn = (n: number, seed: number) => (p: Pix): void => {
  const on = new Pix(16, 16);
  for (let i = 0; i < n; i++) on.ell(2 + hash(i, 1, seed) * 12, 2 + hash(i, 2, seed) * 12, 1.4 + hash(i, 3, seed) * 2.6, 0.9 + hash(i, 4, seed) * 1.3, '#d7c18b');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (on.get(x, y)) p.px(x, y, !on.get(x, y - 1) || !on.get(x - 1, y) ? '#b9a06e' : hash(x >> 1, y, seed + 1) < 0.2 ? '#cdb682' : '#dcc792');
};
T.path_worn = worn(9, 251); T.path_faint = worn(4, 257);
/** The mouth of the passage behind the fall: its floor runs out under the leaves, its dark after it. */
T.passage_end = (p) => {
  for (let y = 0; y < 16; y++) {
    const n = 3.4 + Math.sin(y * 0.8 + 1) * 1.7 + Math.sin(y * 0.37) * 1.4, dark = y < 5 ? '#1f1b24' : y < 9 ? '#2d292e' : '#3f3b3d';
    for (let x = 0; x < 14; x++) if (x < n) p.px(x, y, x > n - 1 ? '#57514f' : dark); else if (x < n + 6 && y > 0) p.px(x, y, `#1f1a24${x < n + 2 ? '66' : x < n + 4 ? '3a' : '1c'}`);
  }
  for (const [x, y, r] of [[3, 2, 2.6], [6, 13, 2.4], [2.4, 14.4, 1.6]] as const) { p.ell(x + 0.8, y + 0.9, r + 0.4, r * 0.8, '#1f1a2466'); p.ell(x, y, r, r * 0.8, '#5a544e'); p.ell(x - 0.3, y - 0.4, r * 0.75, r * 0.5, '#99958b'); p.px(x - 1, y - 1, '#d6cebb'); }
  for (const [x, y] of [[8, 6], [5, 9], [9, 11]] as const) { p.px(x, y, '#8fb45a'); p.px(x + 1, y + 1, '#5b8447'); p.px(x - 1, y + 1, '#5b8447'); }
};
