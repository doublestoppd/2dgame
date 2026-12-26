// More pictures of the crossroads and the plains: the hollow log, the eight
// stones and the round floor between them, the old bridge, the tipped fish
// cart, the sluice, beds of turnips. Things longer than a tile are painted
// whole and cut (sizes and layers in src/core/tileset.ts, "fields").

import { K, Pix, hash, mix } from './draw';
import { GROUND_BASE, TILE_PAINTERS as T, TILE_TOPS, TILE_VARIANTS } from './tiles';
import { joinBy, paintMasonry } from './tiles_buildings';
import { crown, type Leaf } from './trees';

const WOOD = '#a5784c', WOODL = '#d2a877', WOODD = '#6b4a2f';
const ROCK = '#99958b', ROCKL = '#bdb7a8', ROCKH = '#d9d3c0', ROCKD = '#77736c', ROCKK = '#54514f';
const FOAM = '#f0fbf6', SH = 'rgba(21,15,31,0.3)', SH2 = 'rgba(21,15,31,0.16)';

const cell = (src: Pix, ox: number, oy: number) => (p: Pix): void => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = src.get(x + ox, y + oy); if (c !== null) p.px(x, y, c); } };
const whole = (w: number, h: number, paint: (p: Pix) => void): Pix => { const p = new Pix(w, h); paint(p); return p; };
/** Paint apart, give it an outline, lay it on top of `p`. */
function part(p: Pix, ink: string | null, paint: (q: Pix) => void): void {
  const q = new Pix(p.w, p.h);
  paint(q);
  if (ink) q.outline(ink);
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
}
/** Shade on the ground where nothing is painted yet. */
const under = (p: Pix, cx: number, cy: number, rx: number, ry: number): void => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y) === null) { const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry); if (d < 1) p.px(x, y, d < 0.8 ? SH : SH2); } };

// ---------------------------------------------------------------- the hollow log, 4 x 3: he walks in on the left and comes out behind the far end
const LOG = { cy: 24, r: 19, x0: 11, x1: 55 };
const logEnd = (y: number): number => { const v = (y + 0.5 - LOG.cy) / LOG.r; return LOG.x1 + 6 * Math.sqrt(Math.max(0, 1 - v * v)); };
const inLog = (x: number, y: number): boolean => { const v = (y + 0.5 - LOG.cy) / LOG.r; return Math.abs(v) <= 1 && x + 0.5 >= LOG.x0 - 8 * Math.sqrt(1 - v * v) && x + 0.5 <= logEnd(y); };
const HOLE = [33, 21, 35, 18, 38, 18.6, 41, 16.6, 44, 18, 46.6, 21, 46, 25, 47, 28, 43, 30, 40, 29, 37, 31, 34, 28.4];
const log = whole(64, 48, (p) => {
  const TONE = ['#c49867', '#a87b4e', '#87613f', '#664730', '#4a3324'] as const;
  part(p, K, (q) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) if (inLog(x, y)) {
      const v = (y + 0.5 - LOG.cy) / LOG.r + Math.sin(x * 0.23) * 0.035 + (x > 50 ? (x - 50) * 0.03 : 0);
      q.px(x, y, v < -0.8 ? TONE[1] : v < -0.5 ? TONE[0] : v < 0 ? TONE[1] : v < 0.45 ? TONE[2] : v < 0.8 ? TONE[3] : TONE[4]);
    }
    // the bark: long plates with clefts between them, closer together towards the rims
    for (let k = 0; k < 10; k++) {
      const y0 = LOG.cy + LOG.r * Math.sin(-1.28 + k * 0.285);
      for (let x = 12 + Math.floor(hash(k, 1, 7) * 6); x < 60;) {
        const n = 5 + Math.floor(hash(k, x, 8) * 9), y = Math.round(y0 + Math.sin(x * 0.2 + k) * 0.7);
        for (let i = 0; i < n; i++) if (inLog(x + i, y)) { q.px(x + i, y, k < 4 ? TONE[2] : k < 7 ? TONE[3] : '#38261c'); if (i > 0 && i < n - 1 && k < 8) q.px(x + i, y + 1, k < 3 ? '#dcb684' : k < 6 ? TONE[1] : TONE[2]); }
        // a cleft turns down into the next one here and there
        if (hash(k, x, 9) < 0.4) for (let j = 1; j < 4; j++) if (inLog(x, y + j)) q.px(x, y + j, k < 4 ? TONE[2] : TONE[3]);
        x += n + 3 + Math.floor(hash(k, x, 10) * 5);
      }
    }
  });
  // the far end is turned away: only the torn edge of the pale wood shows
  for (let y = 9; y < 40; y++) if (hash(y >> 1, 3, 11) < 0.7) p.px(Math.floor(logEnd(y)) - 1, y, y < 22 ? '#e6cfa0' : '#a88457');
  // a stub of a bough
  part(p, K, (q) => { q.poly([47, 9, 49, 3, 54, 3, 54, 10], '#87613f'); q.rect(48, 5, 1, 4, '#a87b4e'); q.ell(51.5, 3.5, 2.8, 1.5, '#e6cfa0'); q.px(51, 3, '#b9905c'); });
  // the near end: bark, a ring of pale wood, and the dark
  part(p, K, (q) => { q.ell(11, 24, 8, 19, '#87613f'); });
  p.ell(11, 24, 7, 17.8, '#d9b684'); p.ell(11.4, 24.6, 6.4, 16.6, '#ecd6a8'); p.ell(11.6, 24.4, 5.6, 15.4, '#c49a66');
  p.ell(11.8, 24.6, 4.9, 14.4, '#2c1f18'); p.ell(12.3, 25, 4.2, 13.4, '#17100e');
  for (const [x, y] of [[5, 16], [6, 17], [5, 33], [6, 32], [9, 8], [10, 9], [16, 12]] as const) p.px(x, y, '#a87b4e');
  // moss where the rain stays, light on its upper rim
  for (const [cx, n, s] of [[24, 9, 1], [38, 6, 2]] as const) for (let x = cx - n; x <= cx + n; x++) {
    let y0 = 0; while (y0 < 40 && p.get(x, y0) === null) y0++;
    if (y0 > 30) continue;
    const d = Math.round((1 - Math.abs(x - cx) / (n + 1)) * 3 + hash(x >> 1, s, 12) * 2.6);
    for (let j = 1; j <= d; j++) p.px(x, y0 + j, j === 1 ? '#a5c46e' : j === d ? '#4f8048' : '#6fa857');
  }
  // shelf fungus under the hole
  for (const [x, y, w] of [[23, 30, 6], [27, 34, 5]] as const) { p.rect(x + 1, y - 1, w - 2, 1, '#d9b684'); p.rect(x, y, w, 1, '#b98a5a'); p.rect(x, y + 1, w, 1, '#f3e2bd'); p.rect(x + 1, y + 2, w - 2, 1, '#4a3324'); }
  // the hole that rot has eaten into the side: splintered wood round it, thick on the lower edge
  const q = whole(64, 48, (r) => r.poly(HOLE, '#000000'));
  const h = (x: number, y: number): boolean => q.get(x, y) !== null;
  for (let y = 14; y < 34; y++) for (let x = 30; x < 50; x++) if (!h(x, y)) {
    if (h(x, y - 1) || h(x - 1, y)) p.px(x, y, '#ecd6a8'); else if (h(x, y - 2) || h(x - 1, y - 1)) p.px(x, y, '#c49a66'); else if (h(x, y + 1) || h(x + 1, y)) p.px(x, y, '#3a281d');
  }
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = null; });
  under(p, 33, 41, 29, 4.6);
});
for (let i = 0; i < 4; i++) {
  T[`glog_${i}0`] = cell(log, i * 16, 0); T[`glog_${i}2`] = cell(log, i * 16, 32);
  if (i) T[`glog_${i}1`] = cell(log, i * 16, 16);
}
T.glog_mouth = cell(log, 0, 16);
/** What is seen through the hole: the far wall of the log, crumbled wood on its floor. */
for (const i of [1, 2, 3]) T[`glog_in${i}`] = (p) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inLog(i * 16 + x, 16 + y)) p.px(x, y, y < 5 ? '#17100e' : y < 11 ? '#241811' : '#35251a');
  for (const [x, y, c] of [[3, 12, '#6b4a2f'], [6, 14, '#87613f'], [10, 12, '#5a3f2a'], [12, 14, '#6b4a2f'], [8, 8, '#38281e'], [9, 8, '#38281e'], [4, 7, '#38281e']] as const) if (inLog(i * 16 + x, 16 + y)) p.px(x, y, c);
};

// ---------------------------------------------------------------- the stones of the crossroads: eight, each its own
const STONES: readonly { pts: number[]; crease: number; cracks: number[][]; more?: (p: Pix) => void }[] = [
  { pts: [2, 30, 2, 15, 4, 7, 7, 2, 10, 4, 13, 11, 14, 30], crease: 0.7, cracks: [[8, 4, 7, 8, 9, 11]] },
  { pts: [1, 30, 1, 10, 4, 6, 13, 9, 15, 13, 15, 30], crease: 0.78, cracks: [[13, 24, 10, 26, 11, 29], [4, 9, 6, 11]] },
  { pts: [1, 30, 3, 14, 7, 4, 11, 3, 15, 9, 15, 20, 13, 30], crease: 0.66, cracks: [[11, 4, 10, 9]] },
  { pts: [2, 30, 1, 9, 3, 4, 6, 9, 8, 10, 10, 6, 12, 4, 14, 10, 14, 30], crease: 0.72, cracks: [[7, 10, 7, 13]] },
  { pts: [1, 30, 1, 17, 3, 11, 7, 8, 12, 10, 15, 16, 15, 30], crease: 0.74, cracks: [[3, 27, 6, 25, 7, 28]] },
  { pts: [3, 30, 3, 13, 5, 4, 8, 1, 11, 5, 13, 14, 13, 30], crease: 0.64, cracks: [[8, 2, 7, 7, 8, 10], [5, 26, 4, 28]] },
  { pts: [2, 30, 1, 13, 4, 11, 6, 14, 9, 9, 13, 11, 14, 30], crease: 0.7, cracks: [[6, 14, 7, 16]], more: (p) => part(p, K, (q) => { q.poly([0, 30, 1, 26, 4, 25, 6, 30], ROCK); q.px(1, 27, ROCKH); q.px(2, 26, ROCKH); q.px(4, 28, ROCKD); q.px(5, 29, ROCKD); }) },
  { pts: [3, 30, 1, 12, 3, 5, 8, 2, 13, 5, 15, 13, 14, 30], crease: 0.8, cracks: [[5, 26, 7, 28]], more: (p) => { p.ell(8, 8.6, 2.6, 2.8, K); p.ell(8, 8.6, 1.7, 1.9, '#8f9d56'); p.px(9, 10, ROCKL); p.px(10, 9, ROCKL); } },
];
// one sign for each gateway: a tree, waves, a pick, a gust, a sun, a sickle moon, battlements, a cleft
const SIGNS = [
  ['..###..', '.#.#.#.', '...#...', '.#.#.#.', '..###..', '...#...', '..#.#..'], ['.##...#', '#..###.', '.......', '.##...#', '#..###.', '.......', '..###..'],
  ['..###..', '.#.#.#.', '#..#..#', '...#...', '...#...', '...#...', '...#...'], ['..###..', '.#...#.', '#..#..#', '#.#.#.#', '#.##..#', '.#...#.', '..###..'],
  ['...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'], ['..###..', '.##....', '##.....', '##....#', '###..##', '.#####.', '..###..'],
  ['#.#.#.#', '#######', '.#...#.', '.#.#.#.', '.#.#.#.', '.#.#.#.', '#######'], ['...#...', '..#.#..', '.#...#.', '#..#..#', '.#...#.', '..#.#..', '...#...'],
];
function menhir(n: number, lit: boolean): Pix {
  const s = STONES[n]!, p = new Pix(16, 32), sign = SIGNS[n]!, oy = n === 6 ? 18 : n === 4 ? 16 : 15, ox = 4;
  p.poly(s.pts, ROCK);
  const row = Array.from({ length: 32 }, (_, y) => { let a = 16, b = -1; for (let x = 0; x < 16; x++) if (p.get(x, y) !== null) { a = Math.min(a, x); b = x; } return [a, b] as const; });
  const top = Array.from({ length: 16 }, (_, x) => { let y = 0; while (y < 32 && p.get(x, y) === null) y++; return y; });
  p.map((x, y) => {
    const [a, b] = row[y]!, c = a + (b - a + 1) * s.crease + Math.sin(y * 0.5 + n) * 0.7;
    // three planes: the broad face, the lit shoulder, the side turned away
    if (x >= c) return x >= b ? ROCKK : hash(x, y >> 2, 71 + n) < 0.25 ? ROCKK : ROCKD;
    if (y - top[x]! < 2) return ROCKH;
    if (x === a) return ROCKH;
    if (x === a + 1 || y - top[x]! < 4) return ROCKL;
    return hash(x >> 1, y >> 1, 81 + n) < 0.1 ? '#8b877e' : y > 25 ? '#8f8b82' : ROCK;
  });
  for (const c of s.cracks) for (let i = 2; i < c.length; i += 2) p.line(c[i - 2]!, c[i - 1]!, c[i]!, c[i + 1]!, ROCKK);
  // lichen
  for (const [x, y] of [[3 + (n % 3), 13 + (n % 4)], [4 + (n % 3), 13 + (n % 4)], [4 + (n % 3), 12 + (n % 4)], [10 - (n % 3), 27], [11 - (n % 3), 27]] as const) if (p.get(x, y) !== null) p.px(x, y, n & 1 ? '#b3a868' : '#9aa776');
  p.outline();
  s.more?.(p);
  sign.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '#') { return; } p.px(ox + i, oy + j, lit ? (j === 3 ? '#e6fffb' : '#8ff0ea') : '#403d3f'); if (r[i + 1] !== '#' && sign[j + 1]?.[i + 1] !== '#' && i < 6) p.px(ox + i + 1, oy + j + 1, lit ? '#3f9aa3' : ROCKL); }));
  // grass grown up round the foot
  for (const [x, h] of [[1, 2], [2, 3], [4, 1], [5, 2], [10, 1], [12, 3], [13, 2], [15, 1]] as const) for (let j = 0; j < h; j++) p.px(x, 31 - j, j === h - 1 ? '#a5c46e' : '#6f9f50');
  for (let x = 14; x < 16; x++) for (let y = 27; y < 32; y++) if (p.get(x, y) === null) p.px(x, y, SH);
  return p;
}
for (let n = 0; n < 8; n++) {
  const grey = menhir(n, false), glow = menhir(n, true);
  T[`menhir_${n}`] = cell(grey, 0, 16); T[`menhir_lit_${n}`] = cell(glow, 0, 16); T[`menhir_top_${n}`] = cell(grey, 0, 0);
}

// ---------------------------------------------------------------- the round floor of the crossroads, 5 x 5
const RAY_CELL = ['1,0', '1,1', '0,1', '-1,1', '-1,0', '-1,-1', '0,-1', '1,-1'];
const roundFloor = (glow: boolean): Pix => whole(80, 80, (p) => {
  // courses of slabs round a star of eight rays; a few slabs are gone
  const RINGS = [[0, 7.6, 1], [7.6, 25, 8], [25, 34, 28], [34, 39.4, 40]] as const, SLAB = ['#aaa699', '#a29e92', '#b2ada0', '#9b978c'] as const, JOINT = '#77736b';
  const id = new Int32Array(6400).fill(-1);
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
    const dx = x + 0.5 - 40, dy = y + 0.5 - 40, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1, k = RINGS.findIndex(([, b]) => r < b);
    if (k < 0) continue;
    if (k === 1) {
      // a ray, or the field between two rays
      const u = ((a * 8 + 0.5) % 1) - 0.5, half = 0.42 * (1 - (r - 7.6) / 19);
      id[y * 80 + x] = Math.abs(u) < half ? 100 + Math.floor((a * 8 + 0.5) % 8) * 2 + (u < 0 ? 0 : 1) : 200 + Math.floor(a * 8) * 2 + (r > 17 ? 1 : 0);
    } else id[y * 80 + x] = k * 1000 + (k === 0 ? 0 : Math.floor((a * RINGS[k]![2] + (k === 3 ? 0.5 : 0)) % RINGS[k]![2]));
  }
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x > 79 || y > 79 ? -1 : id[y * 80 + x]!);
  const GONE = new Set([2005, 3013, 3014]);
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
    const n = at(x, y);
    if (n < 0) continue;
    if (GONE.has(n)) { if (at(x - 1, y) !== n || at(x, y - 1) !== n) p.px(x, y, '#8d7b56'); continue; }
    const edge = at(x + 1, y) !== n || at(x, y + 1) !== n, lit = at(x - 1, y) !== n || at(x, y - 1) !== n;
    // (Its root may reach into the cell beside its own, which can be lit when it is not: there it glows only faintly.)
    const astray = (x >> 4 !== 2 || y >> 4 !== 2) && `${(x >> 4) - 2},${(y >> 4) - 2}` !== RAY_CELL[(n - 100) >> 1];
    if (glow && (n === 0 || (n >= 100 && n < 200))) { p.px(x, y, n === 0 ? (Math.hypot(x - 39.5, y - 39.5) < 4 ? '#e6fffb' : '#8ff0ea') : edge ? '#3f9aa3' : astray ? '#6fa0a5' : n & 1 ? '#5fc6c9' : '#8ff0ea'); continue; }
    const base = n >= 100 && n < 200 ? (n & 1 ? '#7d868c' : '#939ca0') : n >= 200 && n < 1000 ? '#bdb6a2' : n >= 3000 ? '#8e8a80' : n === 0 ? '#c9c2ae' : SLAB[Math.floor(hash(n, 1, 61) * 4)]!;
    const worn = hash(x >> 1, y >> 1, 62) < 0.05;
    p.px(x, y, edge ? JOINT : lit ? mix(base, '#fff6e0', 0.32) : worn ? mix(base, JOINT, 0.4) : base);
  }
  // cracks, and grass in the joints
  for (const c of [[20, 52, 24, 55, 23, 60], [57, 17, 60, 21, 59, 25], [52, 61, 56, 62]]) for (let i = 2; i < c.length; i += 2) p.line(c[i - 2]!, c[i - 1]!, c[i]!, c[i + 1]!, '#6a665f');
  for (const [x, y] of [[8, 30], [9, 29], [12, 58], [13, 59], [66, 22], [67, 23], [63, 64], [64, 63], [30, 72], [31, 72], [49, 8], [70, 47]] as const) { p.px(x, y, '#8fa35a'); p.px(x, y - 1, '#b8c27a'); }
  // the kerb throws a thin shade to the lower right
  const src = p.d.slice();
  for (let y = 1; y < 80; y++) for (let x = 1; x < 80; x++) if (src[y * 80 + x] === null && src[(y - 1) * 80 + x - 1] !== null && at(x, y) < 0) p.px(x, y, SH2);
});
const floor = roundFloor(false), floorLit = roundFloor(true);
for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) T[`round_${i}${j}`] = cell(floor, i * 16, j * 16);
// the inner nine again with the rays alight: each ray lies in a cell of its own
for (let j = 1; j < 4; j++) for (let i = 1; i < 4; i++) T[`round_lit_${i}${j}`] = cell(floorLit, i * 16, j * 16);

// ---------------------------------------------------------------- the fish cart: nose down, one wheel off, its load on the road
const FISH = ['...aaaa...', 't.aAAAAAa.', 'ttAABBBBka', 't.bBBBBBe.', '...bbbb...'];
const FISHY = { a: '#4f7f9f', A: '#8fbdd4', B: '#e4f2f2', b: '#a3c4d2', t: '#4f7f9f', k: '#1f2a38', e: '#c3dbe2' };
const fish = (p: Pix, x: number, y: number, flip: boolean): void => part(p, '#2f4a60', (q) => q.stamp(FISH, FISHY, x, y, flip));
T.fish_loose = (p, _f, v = 0) => {
  if (v === 1) { fish(p, 1, 2, true); fish(p, 5, 9, false); } else if (v === 2) fish(p, 3, 6, true); else { fish(p, 5, 3, false); fish(p, 1, 10, true); }
  if (v !== 2) { p.px(3, 1, '#d5e6ea'); p.px(13, 14, '#d5e6ea'); }
};
TILE_VARIANTS.fish_loose = 3;
const cart = whole(32, 32, (p) => {
  // shafts, down on the road
  part(p, K, (q) => { for (const d of [0, 4]) { q.line(24 - d, 18 + d / 2, 31, 25 + d / 2, WOODD); q.line(24 - d, 17 + d / 2, 31, 24 + d / 2, WOODL); } });
  // the load that has not slid out yet
  part(p, '#2f4a60', (q) => { for (const [x, y, w] of [[8, 9, 3.4], [13, 9, 3.6], [18, 11, 3.6], [22, 13, 2.6]] as const) { q.ell(x, y, w, 2.6, '#8fbdd4'); q.rect(x - 2, y - 1, 4, 1, '#e4f2f2'); q.px(x + 1, y, '#1f2a38'); } });
  // the side of the bed: three boards between two posts
  part(p, K, (q) => {
    q.poly([1, 9, 28, 15, 27, 25, 2, 19], WOOD);
    q.map((x, y) => { const t = y - (9 + (x - 1) * 0.225); return t < 1.3 ? '#e0bd8c' : (t > 3.4 && t < 4.4) || (t > 6.6 && t < 7.6) ? WOODD : t > 8.8 ? '#87603c' : hash(x >> 2, Math.floor(t / 3.2), 21) < 0.3 ? '#b98a5a' : undefined; });
    for (const x of [4, 23]) { const y = Math.round(8 + (x - 1) * 0.225); q.rect(x, y, 2, 11, WOODL); q.rect(x + 2, y + 1, 1, 10, WOODD); }
  });
  // the wheel that is left
  part(p, K, (q) => {
    for (let y = 12; y < 32; y++) for (let x = 0; x < 24; x++) { const dx = x + 0.5 - 12.5, dy = y + 0.5 - 23, d = Math.hypot(dx, dy); if (d < 7 && d > 4.8) q.px(x, y, d > 6.1 ? (dx + dy < 0 ? '#a8a5b4' : '#6b6876') : dx + dy < 0 ? WOODL : WOOD); else if (d <= 4.8) q.px(x, y, '#3a281d'); }
    for (const [x, y] of [[12, 18], [12, 19], [12, 20], [12, 25], [12, 26], [12, 27], [8, 22], [9, 22], [10, 22], [15, 22], [16, 22], [17, 22], [9, 19], [10, 20], [15, 20], [16, 19], [9, 26], [10, 25], [15, 25], [16, 26]] as const) q.px(x, y, y < 22 || x < 12 ? WOODL : WOOD);
    q.rect(11, 21, 4, 4, WOODD); q.rect(12, 22, 2, 2, '#c9c5d2');
  });
  // and the one that is not
  part(p, K, (q) => { q.ell(25.5, 28.4, 5, 2.2, WOODL); q.map((_x, y) => (y > 28 ? WOODD : undefined)); q.ell(25.5, 28, 3.4, 1.2, '#8d7b56'); q.rect(22, 27, 7, 1, WOOD); q.rect(25, 27, 1, 2, WOODD); });
  under(p, 15, 29.6, 14, 2.4);
});
for (const i of [0, 1]) { T[`cart_down_${i}0`] = cell(cart, i * 16, 16); T[`cart_down_top${i}`] = cell(cart, i * 16, 0); }

// ---------------------------------------------------------------- a flat rock in white water
T.islet = (p, f) => {
  // foam that breaks on the upstream side and trails off below
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = hash(i, f, 31); if (r < (Math.sin(a) < 0 ? 0.85 : 0.6)) p.px(8 + Math.cos(a) * (7.7 + (f ? 0.3 : 0)), 8.6 + Math.sin(a) * (7 + r * 0.6), FOAM); }
  p.ell(8, 9, 7, 6.2, '#2c4a5e');
  p.ell(8, 8.6, 6.8, 5.8, '#4f5558');
  for (let x = 2; x < 14; x++) for (let y = 9; y < 14; y++) if (p.get(x, y) === '#4f5558') p.px(x, y, [4, 7, 11].includes(x) ? '#3d4448' : x < 6 ? '#6f716e' : y === 13 ? '#3d4a50' : '#5c5f60');
  p.ell(8, 6.6, 6.6, 4.6, ROCKL); p.ell(8.4, 7, 5.8, 4, '#aaa598'); p.line(4, 4, 8, 2, ROCKH); p.line(3, 6, 4, 4, ROCKH); p.line(9, 2, 11, 3, ROCKH);
  p.line(10, 5, 12, 8, ROCKD); p.px(5, 9, ROCKD); p.px(6, 9, ROCKD); p.px(4, 8, '#8fa35a'); p.px(5, 8, '#8fa35a');
};

// ---------------------------------------------------------------- the ore line comes down a timber ramp between the steps
T.minecart_track_ramp = (p) => {
  p.rect(0, 0, 16, 16, '#3a2a22');
  for (let y = 0; y < 16; y += 4) { const c = mix('#9a7650', '#6b4a2f', (y / 16) * 0.55); p.rect(2, y, 12, 3, c); p.rect(2, y, 12, 1, mix(c, '#fff6e0', 0.28)); p.px(7 + (y >> 2) % 3, y + 1, '#4a3424'); }
  for (const x of [0, 14]) { p.rect(x, 0, 2, 16, '#7a5a3a'); p.rect(x, 0, 1, 16, '#a5835a'); }
  p.rect(15, 0, 1, 16, K); p.rect(0, 0, 1, 16, K);
  for (const x of [3, 10]) { p.rect(x, 0, 1, 16, '#dcd8e6'); p.rect(x + 1, 0, 1, 16, '#9a96a8'); p.rect(x + 2, 0, 1, 16, '#3d3a48'); }
};

// ---------------------------------------------------------------- the old bridge: a parapet on either side, two arches to the south
const masonry = (q: Pix, x0: number, y0: number, w: number, h: number, seed: number): void => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const r = Math.floor((y - y0) / 4), xx = x + (r % 2) * 4 + r, j = (y - y0) % 4 === 3 || xx % 8 === 7, b = hash(xx >> 3, r, seed);
    q.px(x, y, j ? '#6a665f' : (y - y0) % 4 === 0 || xx % 8 === 0 ? '#aea999' : b < 0.3 ? '#8f8b80' : b > 0.8 ? '#a39e90' : ROCK);
  }
};
const post = (q: Pix, x: number, y: number, h: number): void => { masonry(q, x + 1, y + 5, 8, h - 5, 5); q.rect(x + 7, y + 5, 2, h - 5, ROCKD); q.rect(x, y, 10, 5, '#b8b2a2'); q.rect(x, y, 10, 1, ROCKH); q.rect(x, y, 1, 4, ROCKH); q.rect(x, y + 4, 10, 1, '#6a665f'); q.rect(x + 9, y + 1, 1, 4, '#8a867c'); };
const northwall = whole(64, 16, (p) => part(p, K, (q) => {
  masonry(q, 8, 7, 48, 9, 3); q.rect(8, 3, 48, 4, '#b8b2a2'); q.rect(8, 3, 48, 1, ROCKH); q.rect(8, 7, 48, 1, '#6a665f'); for (const x of [17, 27, 36, 46]) { q.rect(x, 4, 1, 3, '#8a867c'); q.px(x + 1, 4, ROCKH); }
  post(q, 1, 1, 15); post(q, 53, 1, 15);
}));
const southwall = whole(64, 32, (p) => {
  part(p, K, (q) => {
    masonry(q, 6, 5, 52, 22, 7);
    q.rect(6, 1, 52, 4, '#b8b2a2'); q.rect(6, 1, 52, 1, ROCKH); q.rect(6, 5, 52, 1, '#5e5b56'); for (const x of [15, 24, 34, 43, 50]) { q.rect(x, 2, 1, 3, '#8a867c'); q.px(x + 1, 2, ROCKH); }
    // the arches: a ring of cut stones round the dark, the river going under
    for (const cx of [20, 44]) for (let y = 6; y < 28; y++) for (let x = cx - 12; x < cx + 12; x++) {
      const d = Math.hypot((x + 0.5 - cx) / 9, Math.min(0, (y + 0.5 - 18) / 9)), a = Math.floor(Math.atan2(y + 0.5 - 18, x + 0.5 - cx) * 4.2);
      if (d < 1) q.px(x, y, y > 22 ? ((x + y * 3) % 7 < 2 ? '#2f5878' : '#24465f') : d > 0.86 ? (x < cx ? '#2a2731' : '#5e5b56') : y > 19 ? '#1c3044' : '#17141d');
      else if (d < 1.24 && y < 22) q.px(x, y, (a & 1) === 0 ? '#bdb7a8' : '#9f9a8d');
    }
    // the pier between them splits the stream
    q.poly([28, 14, 36, 14, 37, 26, 32, 29, 27, 26], ROCK); q.poly([32, 14, 36, 14, 37, 26, 32, 29], ROCKD); q.rect(28, 14, 8, 1, ROCKH); q.line(28, 15, 27, 25, ROCKL);
    post(q, 1, 0, 28); post(q, 53, 0, 28);
  });
  // the waterline: dark on the stone, a broken rim of foam before it
  for (let x = 0; x < 64; x++) { let y = 31; while (y > 0 && p.get(x, y) === null) y--; if (y < 24) continue; for (let j = 0; j < 3; j++) { const c = p.get(x, y - j); if (c && c.startsWith('#')) p.px(x, y - j, mix(c, '#24445e', 0.55 - j * 0.13)); } if (hash(x >> 1, 2, 41) < 0.62) p.px(x, y + 1, FOAM); else p.px(x, y + 1, '#8fc0d8'); }
});
for (let i = 0; i < 4; i++) { T[`bridge_north_${i}0`] = cell(northwall, i * 16, 0); T[`bridge_south_${i}0`] = cell(southwall, i * 16, 0); T[`bridge_south_${i}1`] = cell(southwall, i * 16, 16); }

// ---------------------------------------------------------------- turnips in one long ridge
const plant = (p: Pix, x: number, y: number, k: number): void => {
  part(p, '#5a3048', (q) => { q.rect(x - 2, y - 4, 5, 4, '#b0628e'); q.rect(x - 2, y - 4, 2, 2, '#e3a6c4'); q.rect(x + 2, y - 3, 1, 2, '#8a4a72'); q.rect(x - 1, y - 1, 3, 1, '#e6cfd0'); });
  p.rect(x - 3, y, 7, 1, '#6d4c31'); p.rect(x - 2, y - 1, 1, 1, '#7d5838'); p.rect(x + 2, y - 1, 1, 1, '#5a3f2a');
  part(p, '#23412f', (q) => {
    for (const [dx, h, c, l] of [[-4, 1, '#4f8f4a', '#7fb85f'], [4, 1, '#3f7a42', '#5f9a4e'], [-2, 3, '#5f9a4e', '#a5d07c'], [2, 2 + (k & 1), '#4f8f4a', '#8cc070'], [0, 4 - (k & 1), '#6fa857', '#b3d98a']] as const) {
      q.line(x, y - 5, x + dx, y - 5 - h, c); q.rect(x + dx - (dx < 0 ? 1 : 0), y - 5 - h, 2, 2, c); q.px(x + dx - (dx < 0 ? 1 : 0), y - 5 - h, l);
    }
  });
};
joinBy('turnip', (map, x, y, layer) => {
  const is = (d: number): boolean => { const r = map.layers[layer][(y + d) * map.width + x]; return !!r && /^turnip/.test(map.palette[r - 1] ?? ''); };
  const n = is(-1), s = is(1), a = (y * 3 + x) % 4, key = `turnip~${n ? 1 : 0}${s ? 1 : 0}${a}`;
  T[key] ??= (p) => {
    // the ridge, heaped up with the hoe: lit on its left flank
    for (let j = n ? 0 : 2; j < 16; j++) for (let i = 1; i < 15; i++) {
      const e = Math.min(i - 1, 14 - i) + Math.sin((j + a * 16) * 0.8) * 0.7, end = n ? 9 : j - 2;
      if (e < 0 || end + e < 2 || (!s && 15 - j + e < 1.5)) continue;
      p.px(i, j, i < 4 ? (hash(i, j, 51 + a) < 0.4 ? '#b98a5a' : '#a17650') : i > 11 ? '#5a3f2a' : hash(i >> 1, j, 52 + a) < 0.2 ? '#74502f' : '#86603f');
    }
    // its shade follows the bank and stops where the bank stops
    for (let j = n ? 0 : 4; j < 16; j++) { let i = 15; while (i > 8 && p.get(i, j) === null) i--; if (i < 9 || i > 14) continue; if (p.get(i, j)) p.px(i + 1, j, SH2); }
    const X = (k: number): number => (k & 1 ? 9 : 6);
    if (n) plant(p, X(a + 1), 4, a + 1);
    plant(p, X(a), 12, a);
    if (s) plant(p, X(a + 4), 20, a + 4);
  };
  return key;
});

// ---------------------------------------------------------------- the sluice: a culvert, a gear on its shaft, the wheel that should turn
const wall16 = (p: Pix, look: number): void => paintMasonry(p, { m: 3, ruin: false, west: 'on', east: 'on', cornerW: false, cornerE: false, look });
T.sluice_spout = (p, f) => {
  wall16(p, 0);
  // cut stones round the mouth, the water comes out as wide as the mouth is
  p.ell(8, 11, 7, 7, '#c4bfae'); p.ell(8, 11.4, 6, 6.2, ROCKD); for (const [x, y] of [[3, 7], [8, 4], [12, 7]] as const) p.px(x, y, '#5e5c5a');
  p.rect(0, 14, 1, 1, '#41434a'); p.ell(8, 11.4, 5, 5.2, K);
  for (let y = 9; y < 16; y++) for (let x = 4; x < 12; x++) { const k = (x * 3 + (y >> 1) + f * 2) % 5; p.px(x, y, y === 9 ? '#5c9cc0' : x === 4 ? '#bfe0ee' : k === 0 ? FOAM : k < 3 ? '#8fc4de' : '#5c9cc0'); }
};
T.sluice_gear = (p) => {
  wall16(p, 1);
  // the shaft goes on to the wheel
  p.rect(9, 8, 7, 3, '#5a5361'); p.rect(9, 8, 7, 1, '#a19aa8'); p.rect(9, 11, 7, 1, K);
  part(p, K, (q) => {
    for (let y = 1; y < 16; y++) for (let x = 0; x < 14; x++) {
      const dx = x + 0.5 - 7, dy = y + 0.5 - 8.5, r = Math.hypot(dx, dy), tooth = Math.cos(Math.atan2(dy, dx) * 8) > 0;
      if (r < (tooth ? 6.2 : 4.8)) q.px(x, y, r < 1.5 ? '#2a2531' : r < 3 ? '#8a5a2c' : dx + dy < -2.6 ? '#f0c070' : dx + dy > 3 ? '#9a6430' : '#cf9444');
    }
  });
  p.px(5, 13, '#6fa857'); p.px(6, 14, '#6fa857'); // rust and moss: it has not turned for long
};
const wheel = whole(32, 32, (p) => {
  const a = new Pix(16, 16), b = new Pix(16, 16); wall16(a, 2); wall16(b, 0);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { p.px(x, y, a.get(x, y)); p.px(x + 16, y, b.get(x, y)); }
  const [cx, cy] = [16, 15], WATER = 27;
  // shade of the wheel on the wall and the water
  for (let y = 2; y < 29; y++) for (let x = 3; x < 32; x++) { const d = Math.hypot(x - cx - 2, y - cy - 2); if (d < 14.4 && d > 9) p.px(x, y, y < 16 ? mix(p.get(x, y) ?? '#41434a', '#150f1f', 0.42) : 'rgba(21,40,60,0.35)'); }
  part(p, K, (q) => {
    for (let i = 0; i < 12; i++) {
      if (i === 1 || i === 2) continue; // two paddles are gone
      const t = (Math.PI / 6) * i + 0.12, c = Math.cos(t), s = Math.sin(t);
      for (let r = 10; r < 14.6; r += 0.4) for (let k = -1.4; k <= 1.4; k += 0.4) q.px(cx + c * r - s * k, cy + s * r + c * k, k * (c + s) < 0 ? WOODL : k > 0.8 || k < -0.8 ? WOODD : WOOD);
    }
  });
  part(p, K, (q) => {
    for (let i = 0; i < 8; i++) { const t = (Math.PI / 4) * i + 0.35; for (let r = 2; r < 10.6; r += 0.4) { q.px(cx + Math.cos(t) * r, cy + Math.sin(t) * r, WOOD); q.px(cx + Math.cos(t) * r - Math.sin(t) * 0.9, cy + Math.sin(t) * r + Math.cos(t) * 0.9, Math.sin(t) > 0 || Math.cos(t) > 0.5 ? WOODD : WOODL); } }
  });
  part(p, K, (q) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy); if (d < 12.4 && d > 9.6) q.px(x, y, d > 11.6 ? WOODD : dx + dy < -4 ? WOODL : dx + dy > 6 ? '#87603c' : WOOD); } });
  for (const t of [0.3, 1.1, 1.9, 2.7, 3.5, 4.3, 5.1, 5.9]) p.px(cx + Math.cos(t) * 10.8, cy + Math.sin(t) * 10.8, K);
  // a trestle carries the outer end of the shaft
  for (const s of [-1, 1]) part(p, K, (q) => { for (let i = 0; i <= 34; i++) { const t = i / 34; q.rect(cx + s * (1 + t * 10) - 1, cy + t * 15, 3, 1, WOOD); q.px(cx + s * (1 + t * 10) - 1, cy + t * 15, WOODL); q.px(cx + s * (1 + t * 10) + 1, cy + t * 15, WOODD); } });
  part(p, K, (q) => { q.rect(cx - 7, cy + 8, 14, 2, WOOD); q.rect(cx - 7, cy + 8, 14, 1, WOODL); });
  part(p, K, (q) => { q.ell(cx, cy, 3, 3, '#8a8794'); q.ell(cx - 0.4, cy - 0.4, 2, 2, '#c9c5d2'); q.rect(cx - 1, cy - 1, 2, 2, '#4a4650'); });
  // what stands in the race is wet: cooler, and cut by the surface
  for (let y = WATER; y < 32; y++) for (let x = 0; x < 32; x++) { const c = p.get(x, y); if (c?.startsWith('#')) p.px(x, y, y > 30 ? null : mix(c, '#2f6a92', 0.35 + (y - WATER) * 0.12)); }
  for (let x = 1; x < 31; x++) { const c = p.get(x, WATER); if (c?.startsWith('#') && hash(x >> 1, 4, 43) < 0.75) p.px(x, WATER, FOAM); }
  for (const [x, y] of [[8, 20], [9, 21], [10, 22], [21, 23], [22, 22], [6, 11], [7, 10], [18, 26]] as const) { p.px(x, y, '#6fa857'); p.px(x, y + 1, '#4f8048'); }
});
for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) T[`wheel_${i}${j}`] = cell(wheel, i * 16, j * 16);
/** A rope between two posts in the water: it sags to the surface, or it has parted. */
const strand = (p: Pix, pts: readonly (readonly [number, number])[]): void => { for (const [x, y] of pts) { p.px(x, y, '#e6d5a1'); p.px(x, y + 1, '#8f7a56'); } };
T.rope_slack = (p) => {
  strand(p, Array.from({ length: 16 }, (_, x) => [x, Math.round(7 + 4.4 * Math.sin(((x + 0.5) / 16) * Math.PI))] as const));
  for (const x of [5, 6, 9, 10]) p.px(x, 14, FOAM);
};
T.rope_torn = (p) => {
  strand(p, [[0, 7], [1, 8], [2, 9], [3, 11], [3, 12]]); strand(p, [[15, 7], [14, 7], [13, 8], [12, 9], [11, 11]]);
  for (const [x, y] of [[2, 14], [4, 14], [5, 13], [10, 13], [12, 13], [13, 13]] as const) p.px(x, y, FOAM);
};

// ---------------------------------------------------------------- ruts that follow the bend of the road, 2 x 2
const bend = whole(32, 32, (p) => {
  for (let y = 0; y < 32; y++) {
    const t = Math.min(1, Math.max(0, (y - 1) / 29)), s = Math.round(16 * t * t * (3 - 2 * t));
    for (const x of [0, 13]) { const w = hash(y >> 2, x, 93) < 0.3 ? 1 : 0; p.rect(s + x + w, y, 2, 1, '#c4aa74'); p.px(s + x + w + 2, y, '#efe0b4'); }
  }
  for (const [x, y] of [[8, 5], [13, 15], [20, 25]] as const) { p.px(x, y, '#7fae58'); p.px(x + 1, y - 1, '#a5c46e'); p.px(x + 2, y, '#7fae58'); }
});
for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) T[`rut_bend_${i}${j}`] = cell(bend, i * 16, j * 16);

// ---------------------------------------------------------------- roots out of the broken edge of a slab of turf: the upper end lies over the step, the rest below it
for (const [k, list] of [[0, [[4, 12, 1], [11, 8, -1]]], [1, [[3, 7, 1], [9, 13, -1], [13, 6, 1]]]] as const) {
  const r = whole(16, 32, (p) => {
    for (const [x0, n, d] of list) for (let i = 0; i < n; i++) {
      const x = x0 + Math.round(Math.sin(i * 0.6 + x0) * 0.8 + d * (i / n) ** 2 * 3), y = 9 + i, thick = i < n * 0.4;
      p.px(x, y, i < 2 ? '#c4a274' : '#8a6240'); p.px(x + 1, y, thick ? '#4a3324' : SH);
      if (i === Math.floor(n * 0.55)) { p.px(x - d, y + 1, '#8a6240'); p.px(x - d * 2, y + 2, '#8a6240'); p.px(x - d * 2, y + 3, '#a57a50'); }
    }
  });
  T[`roots_lip${k}`] = cell(r, 0, 0); T[`roots_hang${k}`] = cell(r, 0, 16);
}

// ---------------------------------------------------------------- the four great posts the bridge hung from
const head = (p: Pix, side: number): void => {
  p.rect(5, 2, 6, 13, '#8f6a42'); p.rect(5, 2, 2, 13, '#b58a5a'); p.rect(9, 2, 2, 13, '#6b4a2f'); p.rect(5, 1, 6, 2, '#e0bd8c'); p.rect(6, 1, 4, 1, '#f0d8ac'); p.px(8, 2, '#b58a5a');
  p.rect(7, 9, 1, 4, '#6b4a2f'); p.outline();
  for (const y of [5, 7]) { p.rect(4, y, 8, 1, '#e6d5a1'); p.rect(4, y + 1, 8, 1, '#a08a5e'); }
  // the rope has parted: its end hangs down and lies on the ground
  const X = (x: number): number => (side > 0 ? x : 15 - x);
  for (const [x, y] of [[12, 8], [12, 9], [13, 10], [13, 11], [13, 12], [14, 13], [15, 14]] as const) { p.px(X(x), y, '#e6d5a1'); p.px(X(x) + 1, y, '#8f7a56'); }
  p.px(X(15), 15, '#8f7a56');
  for (let y = 11; y < 16; y++) if (p.get(12, y) === null) p.px(12, y, SH);
};
T.bridgehead_w = (p) => head(p, 1); T.bridgehead_e = (p) => head(p, -1);

// ---------------------------------------------------------------- where the mower stopped: the high grass stands up along the near edge
joinBy('mow_edge', (map, x, y) => {
  const at = (layer: 'ground' | 'objects', d: number): string => { const r = map.layers[layer][y * map.width + x + d]; return r ? (map.palette[r - 1] ?? '') : ''; };
  // the edge goes on, the bed goes on without one (its grass closes in), or the bed ends and the blades run out round its corner
  const side = (d: number): number => (at('objects', d) === 'mow_edge' ? 0 : at('ground', d) === 'tallgrass' ? 1 : 2);
  const l = side(-1), r = side(1), v = Math.floor(hash(x, y, 99) * 3), key = `mow~${l}${r}${v}`;
  T[key] ??= (p) => {
    for (let i = 0; i < 16; i++) {
      const wave = Math.round(1.1 + 1.1 * Math.sin(i * 0.55 + v * 1.7)), dl = i, dr = 15 - i, e = Math.min(l ? dl : 99, r ? dr : 99), kind = dl < dr ? l : r;
      const near = e < 7 ? 1 - e / 7 : 0, foot = Math.round(14 - wave - (kind === 2 ? near * near * 6 : 0));
      let h = 4 + Math.round(2.2 * Math.sin(i * 0.7 + v * 2) + hash(i, v, 95) * 3);
      if (near) h = Math.round(h * (1 - near * 0.75));
      if (h < 2 || (kind === 2 && e < 1)) continue;
      const lean = hash(i, v, 96) < 0.5 ? 0 : 1;
      for (let j = 0; j < h; j++) p.px(i + (j > 3 ? lean : 0), foot - j, j === 0 ? '#3f7a42' : j === h - 1 ? (hash(i, v, 97) < 0.5 ? '#dcea9c' : '#b6d27c') : (i + v) % 3 === 0 ? '#5a964c' : j > 2 ? '#9cc067' : '#74a853');
      if (hash(i, v, 98) < 0.7) p.px(i, foot + 1, '#4a7a4590');
    }
  };
  return key;
});
T.mow_edge = (p) => T['mow~222']?.(p, 0);

// ---------------------------------------------------------------- one birch among the oaks: slim, white, hollow, its crown three tiles wide
const GOLDEN: Leaf = { deep: '#5f7a3c', dark: '#7f9c48', base: '#a8c25a', light: '#cfdc78', hi: '#f2eda4' };
/** The lowest part of the tree, in its own cell: the foot of the trunk under the sprays that hang down. `loose`: bark hangs over the hollow. */
export function birchFoot(p: Pix, loose: boolean): void {
  part(p, '#35313a', (q) => {
    for (let y = 2; y < 15; y++) { q.rect(6, y, 5, 1, '#f1ede0'); q.px(6, y, '#fffdf4'); q.px(9, y, '#cdc7ba'); q.px(10, y, '#a8a294'); }
    // roots, each its own way into the grass
    q.px(5, 13, '#f1ede0'); q.rect(4, 14, 3, 1, '#f1ede0'); q.px(3, 15, '#dcd6c8'); q.px(4, 15, '#cdc7ba'); q.rect(7, 15, 2, 1, '#cdc7ba'); q.rect(10, 14, 2, 1, '#a8a294'); q.rect(11, 15, 2, 1, '#a8a294');
  });
  for (const [x, y, w] of [[6, 5, 2], [9, 7, 2], [6, 13, 1], [8, 14, 2]] as const) p.rect(x, y, w, 1, '#3b3640');
  p.ell(8.4, 10, 2, 3, '#8a7f74'); p.ell(8.6, 10.2, 1.4, 2.4, '#1c161c'); p.px(7, 8, '#fffdf4');
  if (loose) { p.line(7, 6, 8, 12, '#e4dfd0'); p.line(9, 7, 9, 10, '#c9c4b8'); p.px(8, 13, '#c9bca1'); p.px(7, 9, '#3b3640'); }
  const c = birch();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = c.get(x + 16, y + 16); if (k !== null) p.px(x, y, k); }
}
let birchCrown: Pix | null = null;
const birch = (): Pix => (birchCrown ??= whole(48, 32, (p) => {
  part(p, '#3d4f2c', (q) => {
    crown(q, [[24, 6, 6, 5.2], [18, 8, 5, 5], [30, 7.8, 5, 5], [14.6, 10.6, 3.6, 3.8], [33.6, 10.4, 3.6, 3.8], [24, 11.4, 7.4, 6], [20.4, 15.4, 3.6, 3.8], [28, 15.4, 3.6, 3.8], [24, 16.6, 4, 3.2]], GOLDEN, 77);
    // sprays that hang down past the rim
    for (const [x, y, n] of [[12, 13, 2], [15, 13, 1], [19, 18, 2], [27, 18, 2], [34, 13, 2], [23, 19, 1]] as const) for (let i = 0; i < n; i++) { q.px(x, y + i, i ? GOLDEN.dark : GOLDEN.base); q.px(x + 1, y + i, GOLDEN.dark); }
    // white boughs that show between the leaves
    for (const [x, y] of [[23, 13], [23, 14], [22, 12], [27, 10], [26, 11]] as const) q.px(x, y, '#f1ede0');
  });
}));
T.birch = (p) => birchFoot(p, false);
['l', '', 'r'].forEach((k, i) => { T[`birch_canopy${k}`] = (p) => cell(birch(), i * 16, 0)(p); });
TILE_TOPS.birch = 'birch_canopy';

// ---------------------------------------------------------------- the north road: planks from the ice harbour, laid across the sand one by one, 3 x 2
const planks = whole(48, 32, (p) => {
  // y, left end, right end, how much it tilts, where it has broken (0: whole)
  for (const [y, a, b, tilt, gone] of [[0, 3, 45, 0, 0], [6, 1, 44, 1, 0], [13, 4, 47, 0, 29], [19, 1, 45, -1, 0], [25, 3, 46, 0, 0]] as [number, number, number, number, number][]) {
    const base = mix('#a89a88', '#93836f', hash(y, 1, 401)), low = mix(base, '#5e5348', 0.55), light = mix(base, '#f4efe2', 0.5);
    for (let x = a; x <= b; x++) {
      const yy = y + Math.round(((x - a) / (b - a)) * tilt), end = x === a || x === b;
      for (let j = end ? 1 : 0; j < (end ? 4 : 5); j++) {
        if (gone && x >= gone + (j & 1) && x < gone + 4 + ((j * 2) % 3)) continue;
        // long grain, two streaks to a board
        const grain = (j === 2 && hash(x >> 3, y, 403) < 0.55) || (j === 3 && hash((x + 4) >> 3, y, 404) < 0.35);
        p.px(x, yy + j, j === 0 || x === a ? light : j === 4 || x === b ? low : grain ? mix(base, '#5e5348', 0.3) : base);
      }
      if (p.get(x, yy + 5) === null) p.px(x, yy + 5, 'rgba(70,50,40,0.5)');
    }
    for (const x of [a + 3, b - 3]) { p.px(x, y + 2 + (x > 24 ? tilt : 0), '#4a3f38'); p.px(x + 1, y + 2 + (x > 24 ? tilt : 0), light); }
  }
  // rime that does not melt in the joints
  for (const [x, y, w] of [[8, 0, 5], [31, 7, 4], [38, 13, 5], [12, 6, 3], [18, 19, 4], [35, 25, 5], [7, 25, 2]] as const) { p.rect(x, y, w, 1, '#eef8f8'); p.rect(x + 1, y + 1, w - 2, 1, '#c9dfe6'); }
});
for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) T[`planks_${i}${j}`] = cell(planks, i * 16, j * 16);

// ---------------------------------------------------------------- the old bed: where its water comes out of the rock, and where it seeps away
T.rock_spring = (p) => {
  const C = [[7, 3], [7, 4], [8, 5], [7, 6], [7, 7], [8, 8], [8, 9], [7, 10], [7, 11], [8, 12], [8, 13], [8, 14], [8, 15]] as const;
  C.forEach(([x, y], i) => { const w = 1 + (i > 3 ? 1 : 0) + (i > 7 ? 1 : 0); p.rect(x - w, y, w * 2 + 1, 1, i < 2 ? '#38343a' : '#2b2830'); if (i % 4 !== 1) p.px(x - w - 1, y, '#a89f8e'); if (i > 2) p.px(x + w + 1, y, '#5a544e'); });
  // the water fills the crack from half way down
  C.forEach(([x, y], i) => { if (i > 5) { p.rect(x - 1, y, i > 8 ? 3 : 2, 1, '#75b8cd'); p.px(x - 1 + ((i >> 1) % 2), y, i % 3 ? '#a9dcda' : '#e4f6f6'); } });
  p.px(4, 13, '#8fa35a'); p.px(4, 14, '#6f8a48'); p.px(12, 12, '#8fa35a'); p.px(12, 13, '#6f8a48');
  p.rect(5, 15, 7, 1, '#f0fbf6');
};
/** Two stones of the gravel that have rolled onto the brink. */
T.gravel_lip = (p) => { for (const [x, y, w] of [[8, 0, 5], [3, 1, 3]] as const) { p.rect(x, y, w, 2, '#aaa598'); p.rect(x, y, w - 1, 1, '#d2ccbb'); p.rect(x, y + 2, w, 1, '#55514c'); } };
/** Trodden earth between the mill's door and the brink, 2 x 1: it lies over the turf of the step. */
for (const i of [0, 1]) T[`doorway_${i}0`] = (p) => {
  const sand = GROUND_BASE.dirt_path!;
  for (let x = 0; x < 16; x++) {
    const X = i * 16 + x, end = X > 25 ? 31 - X : 6, h = Math.min(5, end + (hash(X >> 1, 1, 421) < 0.4 ? 0 : 1));
    for (let y = 0; y < h; y++) p.px(x, y, y === h - 1 ? '#cdb682' : hash(X >> 1, y, 422) < 0.1 ? '#d6bf8a' : sand);
  }
};
T.gravel_end = (p) => {
  const base = GROUND_BASE.highland!, dark = mix(base, '#38343a', 0.45);
  for (let x = 0; x < 16; x++) {
    const top = 5.5 + 5 * Math.sqrt(Math.max(0, 1 - ((x - 7) / 6) ** 2)) + (hash(x >> 1, 1, 411) - 0.5) * 1.6;
    for (let y = Math.floor(top); y < 16; y++) p.px(x, y, y < top + 1.6 ? dark : base);
  }
  // rounded stones, the first ones still wet
  for (const [x, y, w, c] of [[2, 10, 3, 0], [6, 12, 4, 1], [11, 11, 3, 0], [4, 14, 3, 0], [9, 14, 4, 0], [13, 14, 2, 1], [0, 13, 2, 1]] as const) {
    p.rect(x, y, w, 2, c ? '#8f897d' : '#aaa598'); p.rect(x, y, w - 1, 1, c ? '#b9b2a1' : '#d2ccbb'); p.rect(x, y + 1, w, 1, c ? '#6f6b66' : '#8a867c'); p.rect(x + 1, y + 2, w - 1, 1, '#55514c');
  }
};
/** A wheel off a wagon, half sunk where the flood left it. */
T.wheel_lost = (p) => part(p, K, (q) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dy = (y + 0.5 - 8) / 1.05, dx = x + 0.5 - 7.8 - dy * 0.22, d = Math.hypot(dx * 1.12, dy);
    if (d < 7 && d > 4.9) q.px(x, y, d > 6.2 ? (dx + dy < 0 ? '#a8a5b4' : '#6b6876') : dx + dy < 0 ? WOODL : WOOD);
    else if (d < 1.7) q.px(x, y, d < 0.9 ? '#c9c5d2' : WOODD);
    else if (d <= 4.9 && (Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.55)) q.px(x, y, dy < 0 ? WOODL : WOODD);
  }
  q.px(12, 4, null); q.px(13, 5, null); q.px(12, 3, null);
});
