// The fronts of the dungeons as they stand in the open: nine buildings, each
// painted whole and cut into tiles `front_<dungeon>_<column><row>` (sizes in
// src/core/tileset.ts, FRONTS). They are seen a little from above, like every
// house of the game: a roof or a top, a wall with its joints, whatever stands
// before the wall, and a foot on the ground. The light comes from the top left.

import { FRONTS } from '../../core/tileset';
import { darken, hash, mix, Pix } from './draw';
import { giant, HALL } from './peaks';
import { limb, OAK, piece, TIMBER, type Tone } from './south';
import { TILE_PAINTERS as T } from './tiles';

const INK = '#1f1a24', NIGHT = '#0f0c14';
const MOSSY: Tone = { deep: '#2b3d38', dark: '#466050', base: '#69856c', light: '#93ac87', hi: '#c6d4a8' };
const LAKE: Tone = { deep: '#24456b', dark: '#3a6a92', base: '#649bbb', light: '#9ccad6', hi: '#e2f5ef' };
const SCALE: Tone = { deep: '#1c3154', dark: '#28487a', base: '#3b689c', light: '#5f95bf', hi: '#a5d3dd' };
const ROCK: Tone = { deep: '#38343a', dark: '#5a544e', base: '#7f786d', light: '#a89f8e', hi: '#d6cebb' };
const FROST: Tone = { deep: '#26395d', dark: '#3d5984', base: '#5f82aa', light: '#96b9d3', hi: '#e6f3f8' };
const SAND: Tone = { deep: '#6c4233', dark: '#8d5c3c', base: '#bd8a55', light: '#dfb67c', hi: '#f7dfab' };
const CRYPT: Tone = { deep: '#231f33', dark: '#3a3450', base: '#58506f', light: '#837b9b', hi: '#b8b0c8' };
export const IRON: Tone = { deep: '#17141b', dark: '#2c2835', base: '#4a4556', light: '#726c80', hi: '#a7a1b2' };
export const PALE: Tone = { deep: '#55467c', dark: '#8371ab', base: '#ae9bcd', light: '#d8cce9', hi: '#fbf7ff' };
const COPPER: Tone = { deep: '#6b2f1d', dark: '#9a4a28', base: '#cc6c36', light: '#eb9a52', hi: '#ffd79a' };
const GOLD: Tone = { deep: '#6b4420', dark: '#99672b', base: '#cf9a3c', light: '#efc561', hi: '#fdeba6' };
const EMBER = ['#a8432a', '#e4762e', '#ffd27a'] as const;

// ---------------------------------------------------------------- brushes
/** Dressed stone: courses `h` high, blocks about `w` wide, each with a lit upper edge and its own tone. */
export function ashlar(p: Pix, x0: number, y0: number, w0: number, h0: number, t: Tone, w = 10, h = 6, seed = 1): void {
  for (let y = y0; y < y0 + h0; y++) for (let x = x0; x < x0 + w0; x++) {
    const row = Math.floor((y - y0) / h), k = (y - y0) % h, off = Math.floor(hash(row, 1, seed) * w), n = Math.floor((x + off) / w), i = (x + off) % w, tone = hash(n, row, seed + 1);
    p.px(x, y, k === h - 1 || i === w - 1 ? t.dark : k === 0 && tone > 0.25 ? mix(t.base, t.light, 0.75) : tone < 0.22 ? mix(t.base, t.dark, 0.45) : tone > 0.82 ? mix(t.base, t.light, 0.4) : t.base);
  }
}
/** A slab that juts out: lit on top, flat in front, a line of shade on the wall under it. */
function ledge(p: Pix, x: number, y: number, w: number, h: number, t: Tone, shade = 2): void {
  p.rect(x, y, w, h, t.light); p.rect(x, y, w, 1, t.hi); p.rect(x, y + h - 1, w, 1, t.dark); p.rect(x + w - 1, y, 1, h, t.dark); p.px(x, y + h - 1, t.base);
  for (let j = 0; j < shade; j++) for (let i = 0; i < w; i++) { const c = p.get(x + i, y + h + j); if (c) p.px(x + i, y + h + j, mix(c, t.deep, j ? 0.35 : 0.65)); }
}
/** The top of a wall or a flat roof seen from above: big slabs, light. */
function slabs(p: Pix, x: number, y: number, w: number, h: number, t: Tone, sw = 14, sh = 7, seed = 1): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const row = Math.floor(j / sh), off = Math.floor(hash(row, 2, seed) * sw), n = Math.floor((i + off) / sw), tone = hash(n, row, seed + 3), joint = j % sh === sh - 1 || (i + off) % sw === sw - 1;
    p.px(x + i, y + j, joint ? mix(t.light, t.base, 0.8) : tone < 0.3 ? mix(t.light, t.base, 0.4) : tone > 0.85 ? mix(t.light, t.hi, 0.45) : t.light);
  }
}
/** A round column on a foot, with its shade on the wall to the right of it. */
export function column(p: Pix, x: number, y0: number, y1: number, w: number, t: Tone): void {
  for (let y = y0 + 3; y < y1; y++) for (let i = 1; i < 4; i++) { const c = p.get(x + w - 1 + i, y); if (c) p.px(x + w - 1 + i, y, mix(c, t.deep, i < 3 ? 0.5 : 0.25)); }
  piece(p, (q) => {
    for (let y = y0 + 3; y < y1 - 2; y++) for (let i = 1; i < w - 1; i++) { const u = (i - 1) / Math.max(1, w - 3); q.px(x + i, y, u < 0.2 ? t.hi : u < 0.45 ? t.light : u < 0.75 ? t.base : t.dark); }
    for (let y = y0 + 9; y < y1 - 4; y += 9) q.rect(x + 1, y, w - 2, 1, mix(t.base, t.dark, 0.5));
    q.rect(x, y0, w, 3, t.light); q.rect(x, y0, w, 1, t.hi); q.rect(x + w - 2, y0 + 1, 2, 2, t.dark);
    q.rect(x, y1 - 2, w, 2, t.light); q.rect(x, y1 - 2, w, 1, t.hi); q.rect(x + w - 2, y1 - 1, 2, 1, t.dark);
  }, t.deep);
}
/** An opening with a round head: wedge stones and a keystone, dark inside, steps going down into it. */
export function gate(p: Pix, cx: number, y0: number, y1: number, r: number, t: Tone, o: { point?: number; steps?: boolean; dark?: string; frame?: number } = {}): void {
  const f = o.frame ?? 3, spring = y0 + r + (o.point ?? 0);
  const inside = (x: number, y: number, k: number): boolean => {
    if (y >= spring) return Math.abs(x + 0.5 - cx) <= r + k;
    const dy = (spring - y) / (r + k + (o.point ?? 0)), dx = Math.abs(x + 0.5 - cx) / (r + k);
    return o.point ? dx <= Math.sqrt(Math.max(0, 1 - dy)) * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - dy))) + (dy <= 1 ? 0.02 : -1) : dx * dx + dy * dy <= 1;
  };
  for (let y = y0 - f - 1; y < y1; y++) for (let x = Math.floor(cx - r - f - 1); x <= cx + r + f + 1; x++) {
    if (!inside(x, y, f + 1)) continue;
    if (inside(x, y, 0)) {
      const d = x + 0.5 - (cx - r), low = y1 - y;
      p.px(x, y, d < 1.6 ? darken(t.deep, 0.25) : low < 3 ? darken(t.deep, 0.1) : o.dark ?? NIGHT);
      continue;
    }
    if (!inside(x, y, f)) { p.px(x, y, t.deep); continue; }
    const a = y >= spring ? Math.floor((y - spring) / 5) + 20 : Math.floor((Math.atan2(spring - y, x + 0.5 - cx) / Math.PI) * 7), next = y >= spring ? Math.floor((y + 1 - spring) / 5) + 20 : Math.floor((Math.atan2(spring - y, x + 1.5 - cx) / Math.PI) * 7);
    const left = x + 0.5 < cx;
    p.px(x, y, a !== next ? t.dark : !inside(x, y, f - 1) && (left || y < spring - r * 0.5) ? t.hi : left ? t.light : mix(t.light, t.base, 0.6));
  }
  // the keystone
  if (!o.point) { p.rect(cx - 2, y0 - f - 1, 4, f + 2, t.light); p.rect(cx - 2, y0 - f - 1, 4, 1, t.hi); p.rect(cx + 1, y0 - f, 1, f + 1, t.dark); p.px(cx - 3, y0 - f, t.deep); p.px(cx + 2, y0 - f, t.deep); }
  if (o.steps !== false) for (let i = 0; i < 3; i++) { const y = y1 - 2 - i * 3, c = mix(t.light, NIGHT, 0.12 + i * 0.3); p.rect(cx - r + i, y, r * 2 - i * 2, 2, mix(c, NIGHT, 0.35)); p.rect(cx - r + i, y, r * 2 - i * 2, 1, c); }
}
/** Battlements along the edge of a wall. */
function teeth(p: Pix, x: number, y: number, w: number, t: Tone, tw = 6, gap = 4, h = 5): void {
  for (let i = x; i + tw <= x + w; i += tw + gap) piece(p, (q) => { q.rect(i, y, tw, h, t.base); q.rect(i, y, tw, 2, t.light); q.rect(i, y, tw, 1, t.hi); q.rect(i + tw - 1, y + 1, 1, h - 1, t.dark); q.rect(i, y + 2, 1, h - 2, t.light); }, t.deep);
}
/** Moss or snow or sand lying along the upper edge of whatever is there: uneven, thicker in places. */
function lies(p: Pix, x0: number, x1: number, y: number, depth: number, c: readonly [string, string, string], seed: number, share = 0.7): void {
  for (let x = x0; x < x1; x++) {
    const n = Math.sin(x * 0.33 + seed) + Math.sin(x * 0.13 + seed * 2.3), on = n > (1 - share) * 4 - 2;
    if (!on) continue;
    const d = Math.max(1, Math.round(depth * (0.5 + 0.3 * n) + hash(x >> 1, seed, 61) * 1.4));
    for (let j = 0; j < d; j++) if (p.get(x, y + j) !== null) p.px(x, y + j, j === 0 ? c[0] : j === d - 1 ? c[2] : c[1]);
  }
}
const GREEN = ['#a9c86c', '#7da352', '#527a45'] as const, SNOW = ['#ffffff', '#e8f3f6', '#b7cddb'] as const;
export function crack(p: Pix, pts: readonly number[], c: string, lit?: string): void {
  for (let i = 2; i < pts.length; i += 2) { if (lit) p.line(pts[i - 2]! + 1, pts[i - 1]!, pts[i]! + 1, pts[i + 1]!, lit); p.line(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!, c); }
}
/** Rubble at a foot. */
export function rubble(p: Pix, list: readonly (readonly [number, number, number])[], t: Tone): void {
  for (const [x, y, r] of list) piece(p, (q) => { q.poly([x - r, y, x - r * 0.6, y - r * 0.9, x + r * 0.3, y - r * 1.1, x + r, y - r * 0.2, x + r * 0.8, y + r * 0.5, x - r * 0.7, y + r * 0.5], t.base); q.map((i, j) => (j < y - r * 0.3 && i < x + r * 0.4 ? t.light : i > x + r * 0.3 ? t.dark : undefined)); }, t.deep);
}
/** Sand blown against a foot; `f` is its height at a column. */
function heap(p: Pix, x0: number, x1: number, f: (x: number) => number): void {
  for (let x = x0; x < x1; x++) { const y = Math.round(f(x)); for (let j = y; j < p.h; j++) p.px(x, j, j === y ? '#f3d49c' : j < y + 3 ? '#e6be80' : '#dbad68'); }
}
/** A standing stone. */
function stele(p: Pix, x: number, y: number, h: number, t: Tone, tilt = 0): void {
  piece(p, (q) => { for (let j = 0; j < h; j++) { const s = Math.round(((h - j) / h) * tilt), cut = j < 1 ? 2 : j < 2 ? 1 : 0; q.rect(x + s + cut, y - h + j, 8 - cut * 2, 1, t.base); q.px(x + s + cut, y - h + j, t.hi); q.rect(x + s + 6 - cut, y - h + j, 2, 1, t.dark); } q.rect(x + tilt + 2, y - h, 4, 1, t.hi); q.rect(x + 3 + Math.round(tilt * 0.6), y - h + 4, 1, 5, t.dark); q.rect(x + 2 + Math.round(tilt * 0.6), y - h + 5, 3, 1, t.dark); }, t.deep);
}

// ---------------------------------------------------------------- the nine, and four smaller ones
const PAINT: Record<string, (p: Pix) => void> = {
  /** 7 x 4. The garden temple: low, mossy, a root as thick as a house laid over its roof. */
  d01(p) {
    const t = MOSSY;
    piece(p, (q) => {
      // the roof, two slopes with a ridge along the front, and the wall under it
      ashlar(q, 6, 20, 100, 36, t, 11, 6, 3);
      for (let y = 3; y < 19; y++) { const s = Math.round((19 - y) * 0.45); for (let x = 2 + s; x < 110 - s; x++) { const row = Math.floor((y - 3) / 4), k = (y - 3) % 4, i = (x + (row % 2) * 5) % 10; q.px(x, y, k === 3 ? t.dark : i === 0 ? mix(t.base, t.dark, 0.6) : k === 0 ? t.light : hash(Math.floor((x + (row % 2) * 5) / 10), row, 7) < 0.25 ? mix(t.base, t.dark, 0.3) : t.base); } }
      q.rect(9, 1, 94, 3, t.light); q.rect(9, 1, 94, 1, t.hi); q.rect(9, 3, 94, 1, t.dark);
    }, INK);
    ledge(p, 1, 18, 110, 4, t, 3);
    for (const x of [10, 28, 76, 94]) column(p, x, 23, 55, 8, t);
    gate(p, 56, 30, 64, 6, t);
    // the plinth, two steps, cut by the way in
    for (const [x, w] of [[2, 45], [65, 45]] as const) { ashlar(p, x, 55, w, 9, t, 12, 5, 9); p.rect(x, 54, w, 2, t.hi); p.rect(x, 56, w, 1, t.light); p.rect(x, 63, w, 1, INK); p.rect(x === 2 ? 1 : x + w - 1, 54, 1, 10, INK); }
    lies(p, 6, 106, 1, 5, GREEN, 2, 0.55); lies(p, 1, 111, 18, 4, GREEN, 5, 0.6); lies(p, 2, 47, 54, 3, GREEN, 3, 0.5); lies(p, 65, 110, 54, 3, GREEN, 8, 0.5);
    for (const [x, y, n] of [[22, 22, 11], [24, 22, 7], [40, 22, 8], [87, 22, 12], [89, 22, 8], [68, 22, 6], [105, 22, 9]] as const) for (let i = 0; i < n; i++) { p.px(x + (i % 4 === 2 ? 1 : 0), y + i, i % 3 ? '#527a45' : '#7da352'); if (i % 3 === 1) p.px(x + (i % 2 ? 1 : -1), y + i, '#a9c86c'); }
    // the root: as thick as a man at its foot, up the left corner, across the roof and down over the front, where it forks and thins out
    piece(p, (q) => { limb(q, [86, 13, 95, 20, 97, 31, 93, 40, 95, 48], 2.6, 0.9, OAK); limb(q, [66, 9, 72, 17, 70, 26], 2.2, 0.8, OAK); limb(q, [20, 8, 24, 20, 21, 31, 24, 38], 2.6, 0.9, OAK); }, '#2b1d16');
    piece(p, (q) => { limb(q, [7, 48, 2, 56, 1, 61], 4, 1.8, OAK); limb(q, [6, 50, 7, 57, 9, 62], 3.6, 1.8, OAK); limb(q, [6, 53, 5, 48, 3, 36, 8, 20, 20, 8, 40, 10, 58, 5, 76, 10, 92, 6, 108, 13], 5.6, 1.2, OAK); limb(q, [6, 46, 12, 55, 19, 61], 3.4, 1.3, OAK); limb(q, [84, 8, 96, 14, 104, 25], 1.8, 0.8, OAK); }, '#2b1d16');
    // its toes go into the ground between tufts
    for (const x of [0, 4, 10, 14, 19]) { p.rect(x, 63, 4, 1, '#527a45'); p.px(x + 1, 62, '#7da352'); p.px(x + 3, 62, '#527a45'); p.px(x + 2, 61, '#a9c86c'); }
    for (const [x, w, y] of [[18, 16, 3], [40, 12, 4], [54, 14, 1]] as const) lies(p, x, x + w, y + 1, 3, GREEN, x, 0.95);
  },
  /** 7 x 5. The flooded palace: three domes of blue scales, a colonnade standing in the lake, water from the spouts. */
  d02(p) {
    const t = LAKE;
    const dome = (cx: number, base: number, rx: number, ry: number): void => {
      piece(p, (q) => {
        for (let y = base - ry; y < base; y++) for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
          const nx = (x + 0.5 - cx) / rx, ny = (base - y - 0.5) / ry;
          if (nx * nx + ny * ny > 1) continue;
          const lon = Math.asin(Math.max(-1, Math.min(1, nx / Math.sqrt(Math.max(0.01, 1 - ny * ny))))) / Math.PI, row = Math.floor((base - y) / 3), i = (lon * (rx * 0.62) + (row & 1 ? 0.5 : 0) + 50) % 1, k = (base - y) % 3, l = -nx * 0.75 + ny * 0.55;
          const c = l > 0.62 ? SCALE.hi : l > 0.28 ? SCALE.light : l > -0.12 ? SCALE.base : l > -0.45 ? SCALE.dark : SCALE.deep;
          q.px(x, y, k === 0 && i > 0.2 && i < 0.8 ? mix(c, SCALE.deep, 0.42) : k === 1 && (i < 0.2 || i > 0.8) ? mix(c, SCALE.deep, 0.42) : c);
        }
      }, '#16233c');
      piece(p, (q) => { q.rect(cx - 1, base - ry - 4, 2, 5, GOLD.base); q.rect(cx - 2, base - ry - 4, 3, 2, GOLD.light); q.px(cx - 2, base - ry - 4, GOLD.hi); }, GOLD.deep);
    };
    piece(p, (q) => { ashlar(q, 3, 30, 106, 42, t, 11, 6, 13); }, '#16233c');
    dome(18, 31, 15, 15); dome(94, 31, 15, 15); 
    piece(p, (q) => { ashlar(q, 30, 24, 52, 14, t, 9, 5, 15); }, '#16233c');
    dome(56, 25, 25, 20);
    ledge(p, 29, 23, 54, 4, t, 2); ledge(p, 1, 31, 30, 4, t, 2); ledge(p, 82, 31, 29, 4, t, 2);
    // a band of teal tiles under the cornice
    for (let x = 31; x < 81; x += 5) { p.rect(x, 30, 4, 4, '#2f9c96'); p.rect(x, 30, 4, 1, '#8fe0d0'); p.px(x + 1, 32, '#dff6ea'); }
    // the porch: a paved floor behind the columns, the wall in shade
    for (let y = 38; y < 62; y++) for (let x = 5; x < 107; x++) p.px(x, y, mix(p.get(x, y) ?? t.dark, t.deep, y < 42 ? 0.7 : 0.42));
    ledge(p, 1, 36, 110, 4, t, 0);
    p.rect(4, 60, 104, 5, t.light); for (let x = 4; x < 108; x += 9) p.rect(x, 60, 1, 5, t.base); p.rect(4, 60, 104, 1, mix(t.dark, t.deep, 0.4));
    // spouts and what falls from them, a jar beside each
    for (const x of [30, 80]) { p.rect(x - 3, 42, 6, 3, t.light); p.rect(x - 3, 42, 6, 1, t.hi); p.rect(x - 2, 44, 4, 2, '#16233c'); for (let y = 45; y < 63; y++) { p.rect(x - 2, y, 4, 1, y % 5 === 0 ? '#bfe6e4' : '#6fb4c4'); p.px(x - 2, y, '#e6faf4'); if (y % 4 === 1) p.px(x + 1, y, '#4a8aa8'); } p.rect(x - 4, 62, 8, 2, '#e6faf4'); p.px(x - 5, 63, '#e6faf4'); p.px(x + 4, 62, '#bfe6e4'); }
    for (const x of [21, 88]) piece(p, (q) => { q.ball(x + 0.5, 58, 3.6, 4.4, '#c07848', '#8a4f30', '#e8a878'); q.rect(x - 1, 52, 4, 2, '#c07848'); q.rect(x - 2, 51, 6, 1, '#e8a878'); q.rect(x - 3, 58, 7, 1, '#2f9c96'); }, '#4a2a22');
    for (const x of [4, 36, 68, 100]) column(p, x, 39, 66, 8, t);
    gate(p, 56, 47, 80, 6, t, { frame: 3 });
    // the sea wall it stands on, wet at the foot
    for (const [x, w] of [[1, 46], [65, 46]] as const) { ashlar(p, x, 66, w, 14, t, 13, 6, 21); p.rect(x, 65, w, 2, t.hi); p.rect(x, 67, w, 1, t.light); for (let i = 0; i < w; i++) for (let y = 75; y < 80; y++) p.px(x + i, y, mix(p.get(x + i, y)!, '#2a5f86', 0.55)); for (let i = 0; i < w; i++) if (hash(i >> 1, x, 33) < 0.75) p.px(x + i, 79 - (hash(i >> 2, x, 34) < 0.35 ? 1 : 0), '#e6faf4'); p.rect(x, 69, w, 2, '#2f9c96'); p.rect(x, 69, w, 1, '#6fd0c0'); }
    crack(p, [78, 45, 75, 50, 77, 55], t.deep); crack(p, [15, 70, 18, 74, 16, 78], t.deep);
    // the wall runs on into the west wing on the next screen: no strip of lake between them
    for (let y = 36; y < 80; y++) { const c = p.get(1, y); if (c) p.px(0, y, c); }
  },
  /** 9 x 3. The pit head: a timbered mouth in the living rock, a winch on the platform over it, the winding wheel beside it. */
  d03(p) {
    const t = ROCK;
    // broken rock of the hill, blocks that lean
    piece(p, (q) => {
      q.poly([2, 14, 8, 6, 20, 9, 30, 3, 84, 3, 96, 8, 106, 5, 116, 13, 116, 47, 2, 47], t.base);
      q.map((x, y) => {
        let a = 99, b = 99, bx = 0, by = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = Math.floor(x / 11) + i, gy = Math.floor(y / 9) + j, cx = (gx + 0.5 + (hash(gx, gy, 41) - 0.5) * 0.8 + (gy & 1) * 0.4) * 11, cy = (gy + 0.5 + (hash(gx, gy, 42) - 0.5) * 0.7) * 9, d = Math.abs(x - cx) + Math.abs(y - cy) * 1.2; if (d < a) { b = a; a = d; bx = x - cx; by = y - cy; } else if (d < b) b = d; }
        return b - a < 1.2 ? t.deep : by + bx * 0.4 < -2.8 ? t.hi : bx > 2.5 && by > -1 ? t.dark : by < -1 ? t.light : t.base;
      });
      // ore in it
      for (const [x, y] of [[14, 20], [17, 22], [98, 16], [101, 18], [104, 32], [22, 38], [94, 40], [12, 34]] as const) { q.rect(x, y, 2, 2, '#d99a3e'); q.px(x, y, '#ffe39a'); }
    }, INK);
    // platform: planks seen from above and their front edge, resting on props
    for (const x of [28, 84]) piece(p, (q) => { q.rect(x, 18, 4, 30, OAK.base); q.rect(x, 18, 1, 30, OAK.hi); q.rect(x + 3, 18, 1, 30, OAK.dark); }, '#2b1d16');
    piece(p, (q) => { for (let y = 10; y < 19; y++) for (let x = 24; x < 92; x++) { const s = (x + 1) % 6 === 0; q.px(x, y, s ? OAK.dark : y === 10 ? OAK.hi : hash(Math.floor((x + 1) / 6), 1, 44) < 0.3 ? mix(OAK.base, OAK.light, 0.4) : OAK.light); } q.rect(23, 19, 70, 4, OAK.base); q.rect(23, 19, 70, 1, OAK.hi); q.rect(23, 22, 70, 1, OAK.dark); for (let x = 26; x < 92; x += 12) q.px(x, 20, '#3a3542'); }, '#2b1d16');
    // the winch: a drum with rope between two gears
    piece(p, (q) => { q.rect(44, 6, 28, 7, TIMBER.base); q.rect(44, 6, 28, 2, TIMBER.hi); for (let x = 46; x < 70; x += 3) { q.rect(x, 6, 2, 7, '#c9ae7e'); q.px(x, 6, '#f0dfb4'); q.rect(x + 1, 11, 1, 2, '#8f7449'); } }, INK);
    for (const cx of [42, 74]) piece(p, (q) => { for (let a = 0; a < 8; a++) { const x = cx + Math.cos(a * 0.785) * 6.5, y = 9 + Math.sin(a * 0.785) * 6.5; q.rect(x - 1, y - 1, 3, 3, a > 4 || a === 4 ? GOLD.light : GOLD.dark); } q.ball(cx + 0.5, 9.5, 5.6, 5.6, GOLD.base, GOLD.dark, GOLD.hi); q.ell(cx + 0.5, 9.5, 2.2, 2.2, '#3a2a22'); }, INK);
    // the mouth, its frame, a lamp
    piece(p, (q) => { q.rect(45, 24, 22, 24, NIGHT); }, INK);
    for (let i = 0; i < 3; i++) { p.rect(47 + i, 45 - i * 3, 18 - i * 2, 2, mix(OAK.base, NIGHT, 0.2 + i * 0.27)); p.rect(47 + i, 45 - i * 3, 18 - i * 2, 1, mix(OAK.hi, NIGHT, 0.2 + i * 0.27)); }
    piece(p, (q) => { for (const x of [41, 66]) { q.poly([x + (x < 50 ? 2 : -1), 22, x + (x < 50 ? 6 : 3), 22, x + 5, 48, x, 48], OAK.base); q.line(x + (x < 50 ? 2 : -1), 22, x, 47, OAK.hi); q.line(x + (x < 50 ? 5 : 2), 24, x + 4, 47, OAK.dark); } q.rect(38, 23, 36, 5, OAK.base); q.rect(38, 23, 36, 1, OAK.hi); q.rect(38, 27, 36, 1, OAK.dark); q.px(41, 25, INK); q.px(70, 25, INK); }, '#2b1d16');
    piece(p, (q) => { q.rect(54, 29, 4, 5, '#ffd27a'); q.rect(55, 28, 2, 1, '#5a5361'); q.px(54, 29, '#fff3c0'); q.rect(54, 34, 4, 1, '#5a5361'); }, INK);
    // what is heaped at the foot
    piece(p, (q) => { q.rect(8, 35, 13, 11, OAK.light); q.rect(8, 35, 13, 1, OAK.hi); q.rect(8, 39, 13, 1, OAK.dark); q.rect(8, 43, 13, 1, OAK.dark); q.rect(20, 35, 1, 11, OAK.dark); q.line(9, 45, 19, 36, OAK.base); }, '#2b1d16');
    rubble(p, [[27, 45, 4], [92, 45, 4], [99, 43, 5], [107, 45, 4], [102, 38, 3.6]], { deep: '#231f2b', dark: '#3a3542', base: '#5a5361', light: '#837a86', hi: '#b3aab0' });
    for (const [x, y] of [[98, 41], [101, 37], [107, 43], [26, 43], [92, 43]] as const) { p.px(x, y, '#ffd27a'); p.px(x + 1, y, '#d99a3e'); }
    // the headframe: two leaning legs, a wheel hung between them, the rope down into its shaft
    piece(p, (q) => { q.poly([119, 40, 141, 40, 143, 46, 117, 46], OAK.base); q.rect(119, 40, 22, 1, OAK.hi); q.rect(122, 41, 16, 4, NIGHT); }, '#2b1d16');
    piece(p, (q) => { limb(q, [118, 45, 126, 6], 1.8, 1.4, OAK); limb(q, [142, 45, 134, 6], 1.8, 1.4, OAK); limb(q, [120, 32, 140, 32], 1.2, 1.2, OAK); }, '#2b1d16');
    piece(p, (q) => { for (let k = 0; k < 120; k++) { const a = (k / 120) * 6.283; for (const r of [9.4, 8.6]) q.px(130 + Math.cos(a) * r, 14 + Math.sin(a) * r, r < 9 ? '#5a5361' : Math.sin(a) + Math.cos(a) < 0 ? '#b3aab0' : '#837a86'); } for (let i = 0; i < 4; i++) q.line(130 - Math.cos(i * 0.785 + 0.2) * 8, 14 - Math.sin(i * 0.785 + 0.2) * 8, 130 + Math.cos(i * 0.785 + 0.2) * 8, 14 + Math.sin(i * 0.785 + 0.2) * 8, i % 2 ? '#837a86' : '#5a5361'); q.ell(130.5, 14.5, 2, 2, GOLD.light); }, INK);
    for (let y = 23; y < 44; y++) p.px(130, y, y % 2 ? '#d9c79a' : '#a58a5a'); 
  },
  /** 5 x 5. The frozen tower: its foot with a pointed door, the shaft going up out of the picture. */
  d04(p) {
    const t = FROST;
    // the shaft: round, lit from the left, slits with a cold light
    piece(p, (q) => {
      for (let y = 0; y < 44; y++) for (let x = 15; x < 65; x++) {
        const u = (x - 40) / 25, row = Math.floor(y / 6), a = Math.asin(u * 0.98) * 9 + (row & 1 ? 0.5 : 0) + 40, joint = y % 6 === 5 || a % 1 < 0.1, tone = hash(Math.floor(a), row, 51);
        const c = u < -0.88 ? t.light : u < -0.5 ? mix(t.light, t.base, 0.35) : u < 0.15 ? t.base : u < 0.6 ? mix(t.base, t.dark, 0.6) : u < 0.9 ? t.dark : t.deep;
        q.px(x, y, joint ? mix(c, t.deep, 0.42) : y % 6 === 0 ? mix(c, t.hi, u < 0.3 ? 0.3 : 0.1) : tone < 0.2 ? mix(c, t.deep, 0.16) : c);
      }
    }, INK);
    for (let x = 16; x < 64; x++) { p.px(x, 0, p.get(x, 1)); }
    const slit = (x: number, y: number, h = 10): void => { piece(p, (q) => { q.rect(x, y, 4, h, '#b58ff0'); q.rect(x + 1, y - 1, 2, 1, '#b58ff0'); q.rect(x + 1, y, 1, h, '#f0e2ff'); q.rect(x + 3, y, 1, h, '#7c58c0'); }, '#1c2140'); p.rect(x - 1, y + h + 1, 6, 1, t.hi); };
    slit(27, 4); slit(49, 4); slit(38, 14);
    // the foot: a broader storey with battlements
    piece(p, (q) => { ashlar(q, 2, 38, 76, 38, t, 11, 6, 55); }, INK);
    for (let y = 38; y < 76; y++) for (let x = 66; x < 78; x++) p.px(x, y, mix(p.get(x, y) ?? t.base, t.deep, x > 73 ? 0.5 : 0.25));
    piece(p, (q) => slabs(q, 2, 32, 76, 7, t, 13, 7, 57), INK);
    ledge(p, 0, 38, 80, 4, t, 3);
    teeth(p, 1, 28, 79, t, 8, 6, 9);
    lies(p, 1, 79, 28, 3, SNOW, 4, 0.75); lies(p, 0, 80, 38, 2, SNOW, 9, 0.5);
    for (const x of [5, 67]) column(p, x, 44, 75, 8, t);
    slit(21, 50, 9); slit(55, 50, 9);
    // gold over the door, icicles from the ledge
    for (const x of [31, 46]) { p.rect(x, 44, 3, 3, GOLD.base); p.px(x, 44, GOLD.hi); }
    for (const [x, n] of [[4, 6], [8, 3], [16, 5], [19, 8], [26, 4], [52, 6], [59, 4], [62, 9], [65, 5], [74, 7], [77, 4]] as const) for (let i = 0; i < n; i++) { p.px(x, 42 + i, i < 2 ? '#ffffff' : '#cfe6f2'); if (i < n - 2) p.px(x + 1, 42 + i, '#96b9d3'); }
    gate(p, 40, 49, 80, 6, t, { point: 4, frame: 3 });
    p.rect(39, 43, 3, 4, GOLD.light); p.px(39, 43, GOLD.hi); p.px(41, 46, GOLD.dark); p.px(40, 47, GOLD.dark);
    // two steps, snow blown against them
    for (const [x, w] of [[0, 31], [49, 31]] as const) { p.rect(x, 75, w, 5, t.base); p.rect(x, 74, w, 2, t.hi); p.rect(x, 76, w, 1, t.light); p.rect(x, 79, w, 1, INK); }
    for (const [x0, x1, s] of [[0, 16, 1], [62, 80, -1]] as const) for (let x = x0; x < x1; x++) { const h = Math.round((s > 0 ? x1 - x : x - x0 + 1) * 0.5 + Math.sin(x * 0.8)); for (let j = 0; j < h; j++) p.px(x, 79 - j, j === h - 1 ? '#ffffff' : j < 2 ? '#c4d8e4' : '#e8f3f6'); }
  },
  /** 9 x 3, the first two columns left to the cliff. The power house: a hall cut out of the red rock, half under sand, copper running along its beam. */
  d05(p) {
    const t = SAND;
    // the hall in the rock
    piece(p, (q) => { ashlar(q, 32, 12, 111, 36, t, 12, 6, 73); }, t.deep);
    for (let y = 18; y < 44; y++) for (let x = 33; x < 140; x++) p.px(x, y, mix(p.get(x, y)!, t.deep, y < 24 ? 0.55 : 0.34));
    // coils of the generator in the dark between the columns
    for (const cx of [54, 122]) piece(p, (q) => { q.rect(cx - 6, 24, 12, 18, COPPER.dark); for (let y = 24; y < 42; y += 3) { q.rect(cx - 7, y, 14, 2, COPPER.base); q.rect(cx - 7, y, 8, 1, COPPER.hi); q.rect(cx + 4, y, 3, 2, COPPER.dark); } q.rect(cx - 4, 21, 8, 3, '#837a86'); q.rect(cx - 4, 21, 8, 1, '#b3aab0'); }, INK);
    // the rock hangs over it: its flat top, the lit brink, a broken lip
    piece(p, (q) => {
      for (let y = 0; y < 12; y++) for (let x = 32; x < 144; x++) {
        const brink = 5 + Math.round(Math.sin(x * 0.16) * 1.2 + Math.sin(x * 0.43) * 0.8), lip = brink + 4 + Math.floor(hash(Math.floor(x / 6), 1, 77) * 3);
        if (y >= lip) continue;
        q.px(x, y, y < brink ? (Math.floor(x / 9 + y * 0.15) % 4 === 0 && (x + y) % 9 === 0 ? '#b98148' : '#cf9558') : y === brink ? t.hi : y === brink + 1 ? t.light : (x + Math.floor(hash(Math.floor(x / 6), 1, 77) * 5)) % 11 === 0 ? t.deep : t.dark);
      }
    }, t.deep);
    for (let x = 32; x < 144; x++) p.px(x, 0, '#cf9558');
    ledge(p, 32, 10, 112, 6, t, 3);
    for (let x = 34; x < 142; x += 1) { p.px(x, 12, COPPER.light); p.px(x, 13, COPPER.dark); }
    for (const x of [38, 72, 100, 134]) piece(p, (q) => { q.rect(x - 2, 10, 5, 5, COPPER.base); q.rect(x - 2, 10, 5, 1, COPPER.hi); q.rect(x, 12, 1, 1, '#ffe9b8'); }, COPPER.deep);
    for (const x of [36, 104, 132]) column(p, x, 16, 47, 9, t);
    // one of them has broken, its drum lies in the sand
    piece(p, (q) => { q.poly([87, 47, 87, 31, 89, 28, 91, 31, 94, 27, 96, 33, 96, 47], t.base); q.rect(87, 32, 2, 15, t.hi); q.rect(89, 32, 2, 15, t.light); q.rect(94, 33, 2, 14, t.dark); }, t.deep);
    column(p, 60, 16, 47, 8, t);
    gate(p, 72, 24, 48, 6, t, { frame: 3 });
    ashlar(p, 30, 42, 36, 6, t, 12, 5, 75); ashlar(p, 78, 42, 64, 6, t, 12, 5, 76); for (const [x, w] of [[30, 35], [79, 64]] as const) { p.rect(x, 41, w, 1, t.hi); p.rect(x, 47, w, 1, t.deep); }
    // the sand that is taking it all back
    heap(p, 32, 60, (x) => 35 + Math.abs(x - 34) * 0.5 + Math.sin(x * 0.5) * 0.7);
    heap(p, 96, 144, (x) => 45 - Math.max(0, x - 112) * 0.28 + Math.sin(x * 0.4) * 0.8);
    piece(p, (q) => { q.ell(101, 43, 5, 3.6, t.base); q.ell(99, 42, 3, 2.4, t.light); q.px(98, 42, t.dark); }, t.deep);
  },
  /** 5 x 3 and the hill round it, 7 x 4 in all: the crypt in the only hill of the marsh. */
  d06(p) {
    const t = CRYPT, turf: Tone = { deep: '#2a3a33', dark: '#3f5647', base: '#5a7457', light: '#7f9668', hi: '#aebd80' };
    // the hill
    piece(p, (q) => {
      for (let y = 0; y < 64; y++) for (let x = 0; x < 112; x++) {
        const u = (x - 55.5) / 54; // (round to both sides, down to the ground inside its seven cells)
        if (Math.abs(u) >= 1) continue;
        const top = 3 + 58 * (1 - (1 - Math.abs(u) ** 2.6) ** 0.46) + Math.sin(x * 0.35) * 0.8;
        if (y < top || (y > 60 + Math.sin(x * 0.4) && (x < 14 || x > 98))) continue;
        const d = y - top, n = Math.sin(x * 0.3 + y * 0.5) + Math.sin(x * 0.11 - y * 0.3);
        q.px(x, y, d < 1.5 ? turf.hi : d < 4 + n ? turf.light : u > 0.55 + n * 0.05 ? turf.dark : y > 50 && Math.abs(u) > 0.7 ? turf.dark : turf.base);
      }
      for (let i = 0; i < 34; i++) { const x = 4 + Math.floor(hash(i, 1, 81) * 104), y = 12 + Math.floor(hash(i, 2, 81) * 46); if (q.get(x, y) && q.get(x + 1, y - 2)) { q.px(x, y, turf.deep); q.px(x + 1, y - 1, turf.light); q.px(x - 1, y - 1, turf.light); q.px(x, y - 1, turf.dark); } }
    }, INK);
    // the front: a gable over a plain wall
    piece(p, (q) => { ashlar(q, 18, 26, 76, 34, t, 11, 6, 83); }, INK);
    piece(p, (q) => { q.poly([12, 27, 56, 6, 100, 27], t.dark); q.poly([22, 26, 56, 11, 90, 26], t.base); }, INK);
    for (let i = 0; i < 44; i++) { const y = 26 - Math.round(i * 0.477); p.rect(12 + i, y, 1, 3, t.light); p.px(12 + i, y, t.hi); p.rect(99 - i, y, 1, 3, i % 9 === 8 ? t.dark : t.base); p.px(99 - i, y, t.light); }
    // a skull in the gable
    piece(p, (q) => { q.ell(56, 18, 5, 4.4, '#cfc7b4'); q.rect(53, 21, 6, 3, '#cfc7b4'); q.rect(51, 15, 3, 3, '#f0ead8'); q.rect(52, 18, 3, 2, NIGHT); q.rect(57, 18, 3, 2, NIGHT); q.px(56, 21, NIGHT); q.px(54, 23, '#8a8272'); q.px(56, 23, '#8a8272'); q.px(58, 23, '#8a8272'); }, t.deep);
    ledge(p, 11, 27, 90, 4, t, 3);
    for (const x of [22, 36, 68, 82]) column(p, x, 32, 59, 8, t);
    for (const x of [31, 77]) { p.rect(x, 39, 4, 7, NIGHT); p.rect(x + 1, 38, 2, 1, NIGHT); p.rect(x, 46, 4, 1, t.light); p.rect(x + 1, 43, 2, 2, '#ffd27a'); p.px(x + 1, 42, '#fff3c0'); }
    gate(p, 56, 38, 64, 6, t);
    for (const [x, w] of [[14, 33], [65, 33]] as const) { p.rect(x, 58, w, 6, t.base); p.rect(x, 58, w, 1, t.hi); p.rect(x, 59, w, 1, t.light); p.rect(x, 63, w, 1, INK); for (let i = x + 9; i < x + w; i += 11) p.rect(i, 59, 1, 4, t.dark); }
    lies(p, 12, 46, 14, 9, ['#aebd80', '#7f9668', '#3f5647'], 6, 0); 
    for (const [x, y, n] of [[14, 30, 8], [16, 30, 5], [96, 30, 9], [94, 30, 5]] as const) for (let i = 0; i < n; i++) p.px(x + (i % 4 === 2 ? 1 : 0), y + i, i % 2 ? turf.base : turf.light);
    // the graves beside it
    stele(p, 3, 60, 14, { ...ROCK, base: '#8b8890', light: '#aeabb2', hi: '#d6d3d6', dark: '#605d68' }, -1); stele(p, 101, 60, 13, { ...ROCK, base: '#8b8890', light: '#aeabb2', hi: '#d6d3d6', dark: '#605d68' }, 1);
  },
  /** 9 x 4. The fortress over the forges: a tower that still stands, the great gate, and a wing that does not. (The cliff keeps the cells above the wing.). */
  d07(p) {
    const t = IRON;
    const plates = (q: Pix, x0: number, y0: number, w: number, h: number, seed: number): void => { ashlar(q, x0, y0, w, h, t, 12, 8, seed); for (let y = y0 + 1; y < y0 + h; y += 8) for (let x = x0 + 2; x < x0 + w; x += 6) q.px(x, y, t.light); };
    // the broken wing on the left, falling away in steps
    piece(p, (q) => { plates(q, 1, 30, 46, 34, 91); q.map((x, y) => (y < 40 - Math.floor(x / 8) * 2 + Math.floor(hash(Math.floor(x / 5), 1, 92) * 7) ? null : undefined)); }, INK);
    for (let x = 1; x < 47; x++) for (let y = 26; y < 64; y++) if (p.get(x, y) === INK && p.get(x, y + 1) && p.get(x, y + 1) !== INK) { p.px(x, y + 1, t.hi); p.px(x, y + 2, t.light); break; }
    // a cold hearth in it
    piece(p, (q) => { q.rect(20, 52, 12, 11, t.dark); q.rect(20, 51, 12, 2, t.light); q.rect(22, 55, 8, 8, NIGHT); q.rect(23, 61, 6, 2, '#5a4a48'); q.px(25, 60, EMBER[0]); q.px(27, 61, EMBER[0]); }, INK);
    rubble(p, [[8, 61, 4], [15, 62, 3], [38, 61, 4]], t);
    // the plateau it is built against, and the curtain with its battlements
    p.rect(48, 0, 56, 16, '#665c6c'); crack(p, [58, 0, 61, 4, 59, 8], '#554c5c'); crack(p, [84, 0, 82, 5, 88, 8], '#554c5c');
    piece(p, (q) => plates(q, 44, 20, 56, 44, 93), INK);
    piece(p, (q) => slabs(q, 44, 14, 56, 7, t, 12, 7, 95), INK);
    ledge(p, 42, 20, 60, 4, t, 3);
    teeth(p, 49, 9, 48, t, 8, 5, 10);
    // the gate: a deep porch, two leaves of black iron with bands
    gate(p, 72, 30, 64, 13, t, { frame: 4, steps: false });
    piece(p, (q) => { for (let y = 32; y < 58; y++) for (let x = 60; x < 84; x++) { const dy = (43 - y) / 13, dx = Math.abs(x + 0.5 - 72) / 12; if (y < 43 && dx * dx + dy * dy > 0.9) continue; if (Math.abs(x + 0.5 - 72) < 6.5 && y > 41) continue; const b = (x - 60) % 4 === 0; q.px(x, y, b ? '#231f2b' : x < 72 ? '#453f50' : '#363140'); } for (const y of [38, 50]) for (let x = 61; x < 83; x++) if (q.get(x, y)) { q.px(x, y, t.light); q.px(x, y + 1, t.dark); } }, '#0f0c14');
    p.rect(66, 42, 12, 22, NIGHT); p.rect(66, 41, 12, 1, t.deep); for (let i = 0; i < 3; i++) { p.rect(66 + i, 61 - i * 4, 12 - i * 2, 2, mix(t.light, NIGHT, 0.2 + i * 0.27)); }
    p.rect(64, 44, 1, 20, t.base); p.rect(79, 44, 1, 20, t.dark);
    // two slits with the heat behind them, an iron ring with a chain from a bracket
    for (const x of [50, 92]) { piece(p, (q) => { q.rect(x, 36, 3, 10, EMBER[1]); q.rect(x, 36, 1, 10, EMBER[2]); q.rect(x + 2, 36, 1, 10, EMBER[0]); }, NIGHT); }
    // the tower
    piece(p, (q) => { plates(q, 104, 16, 38, 48, 97); q.map((x) => (x < 108 ? t.light : undefined)); }, INK);
    for (let y = 16; y < 64; y++) for (let x = 130; x < 142; x++) p.px(x, y, mix(p.get(x, y) ?? t.base, t.deep, x > 137 ? 0.55 : 0.3));
    piece(p, (q) => { slabs(q, 103, 6, 40, 11, t, 13, 6, 99); }, INK);
    // its top from above: a low wall at the back and at the sides, the floor of the walk sunk behind the battlements in front
    piece(p, (q) => { slabs(q, 103, 1, 40, 6, t, 13, 6, 98); q.rect(103, 1, 40, 1, t.hi); }, INK);
    p.rect(107, 4, 32, 9, t.base); p.rect(107, 4, 32, 1, t.deep); p.rect(107, 5, 32, 1, t.dark); p.rect(107, 4, 1, 9, t.deep); p.rect(108, 6, 1, 7, t.dark); for (const x of [117, 128]) p.rect(x, 6, 1, 7, t.dark); p.rect(109, 9, 30, 1, t.dark);
    ledge(p, 101, 16, 43, 5, t, 3);
    teeth(p, 102, 10, 42, t, 8, 9, 8);
    for (const x of [113, 127]) piece(p, (q) => { q.rect(x, 28, 5, 11, EMBER[1]); q.rect(x + 1, 27, 3, 1, EMBER[1]); q.rect(x, 29, 2, 10, EMBER[2]); q.rect(x + 4, 29, 1, 10, EMBER[0]); q.rect(x + 2, 28, 1, 11, t.deep); }, NIGHT);
    piece(p, (q) => { q.rect(103, 34, 3, 2, t.light); q.rect(100, 34, 4, 2, t.light); q.px(100, 36, t.light); }, INK);
    for (let y = 37; y < 55; y++) { const k = y % 3; p.px(100, y, k ? t.hi : t.dark); p.px(k === 1 ? 99 : 101, y, t.base); }
    piece(p, (q) => { q.rect(98, 55, 5, 4, t.light); q.rect(98, 55, 5, 1, t.hi); }, INK);
    crack(p, [136, 24, 133, 31, 136, 38, 134, 45], NIGHT); crack(p, [57, 27, 60, 33, 57, 40], NIGHT, EMBER[0]);
    for (const [x, w] of [[44, 14], [86, 58]] as const) { p.rect(x, 60, w, 4, t.base); p.rect(x, 60, w, 1, t.light); p.rect(x, 63, w, 1, INK); }
  },
  /** 7 x 4. The temple the rift broke: columns before the wall, a beam on them, and the roof gone. */
  d08(p) {
    const t = PALE;
    piece(p, (q) => { ashlar(q, 6, 10, 100, 44, t, 12, 7, 101); q.map((x, y) => (y < 17 - Math.floor(hash(Math.floor(x / 7), 1, 102) * 8) && !(x > 44 && x < 68) ? null : undefined)); }, INK);
    // the edge where the roof was torn away
    for (let x = 6; x < 106; x++) for (let y = 6; y < 24; y++) { const c = p.get(x, y), b = p.get(x, y + 1); if (c === INK && b && b !== INK) { p.px(x, y + 1, t.hi); p.px(x, y + 2, t.hi); p.px(x, y + 3, t.light); break; } }
    for (let y = 26; y < 54; y++) for (let x = 7; x < 105; x++) p.px(x, y, mix(p.get(x, y) ?? t.base, t.deep, y < 31 ? 0.55 : 0.3));
    // the beam, broken on the right where the rift runs through
    piece(p, (q) => { q.rect(1, 20, 82, 7, t.light); q.rect(1, 20, 82, 2, t.hi); q.rect(1, 25, 82, 2, t.dark); for (let x = 12; x < 82; x += 14) q.rect(x, 22, 1, 3, t.base); q.rect(94, 22, 17, 7, t.light); q.rect(94, 22, 17, 2, t.hi); q.rect(94, 27, 17, 2, t.dark); q.map((x, y) => ((x > 79 + (y % 3) && x < 90) || (x >= 90 && x < 95 + (y % 4) * 0.7) ? null : undefined)); }, INK);
    piece(p, (q) => { q.poly([40, 20, 56, 9, 72, 20], t.light); q.line(40, 19, 55, 9, t.hi); q.line(57, 9, 71, 19, t.dark); q.poly([48, 19, 56, 13, 64, 19], t.base); q.rect(55, 14, 3, 4, '#8fe0e0'); q.px(55, 14, '#e6fbf4'); }, INK);
    for (const x of [6, 26, 78]) column(p, x, 27, 54, 9, t);
    // the last one stands as a stump
    piece(p, (q) => { q.poly([97, 54, 97, 43, 99, 39, 101, 42, 104, 38, 106, 44, 106, 54], t.base); q.rect(97, 43, 2, 11, t.hi); q.rect(104, 43, 2, 11, t.dark); }, t.deep);
    gate(p, 56, 32, 64, 6, t);
    for (const [x, w] of [[1, 46], [65, 46]] as const) { p.rect(x, 54, w, 10, t.light); p.rect(x, 54, w, 2, t.hi); p.rect(x, 58, w, 1, t.dark); p.rect(x, 59, w, 1, t.hi); p.rect(x, 62, w, 1, t.base); p.rect(x, 63, w, 1, t.deep); for (let i = x + 9; i < x + w; i += 13) { p.rect(i, 56, 1, 2, t.base); p.rect(i + 5, 60, 1, 2, t.base); } }
    // the rift: a seam that runs from the torn edge to the steps
    const seam = [88, 10, 84, 18, 90, 26, 86, 34, 92, 42, 87, 50, 90, 60];
    for (let i = 2; i < seam.length; i += 2) { p.line(seam[i - 2]! - 1, seam[i - 1]!, seam[i]! - 1, seam[i + 1]!, '#241a3e'); p.line(seam[i - 2]! + 1, seam[i - 1]!, seam[i]! + 1, seam[i + 1]!, '#241a3e'); p.line(seam[i - 2]!, seam[i - 1]!, seam[i]!, seam[i + 1]!, i % 4 ? '#e060be' : '#6fe0dc'); }
    // crystals that grew on the corners
    for (const [x, y] of [[8, 21], [104, 23]] as const) piece(p, (q) => { for (const [dx, h, w] of [[-5, 9, 2], [5, 11, 2.4], [0, 17, 3.2]] as const) { q.poly([x + dx - w, y, x + dx - w, y - h + 3, x + dx, y - h, x + dx + w, y - h + 3, x + dx + w, y], '#3f9fb0'); q.poly([x + dx - w, y, x + dx - w, y - h + 3, x + dx, y - h, x + dx, y], '#8fe0e0'); q.line(x + dx - w + 1, y - 1, x + dx - w + 1, y - h + 4, '#e6fbf4'); } }, '#1f3a5c');
    rubble(p, [[72, 61, 3], [95, 60, 3.4]], t);
  },
  /** 6 x 5. The oldest forge: a squat furnace of black stone, two chimneys, a hot grate over the door. */
  c12(p) {
    const t = IRON;
    piece(p, (q) => { ashlar(q, 19, 20, 58, 60, t, 12, 7, 111); }, INK);
    piece(p, (q) => { q.poly([18, 22, 26, 7, 70, 7, 78, 22], t.light); q.map((x, y) => ((y - 7) % 5 === 4 || (x + Math.floor((y - 7) / 5) * 6) % 12 === 0 ? t.base : y < 9 ? t.hi : x > 64 ? t.base : undefined)); }, INK);
    for (const x of [26, 58]) { piece(p, (q) => { ashlar(q, x, 3, 12, 22, t, 6, 5, 113); q.rect(x + 9, 3, 3, 22, t.dark); q.rect(x, 3, 2, 22, t.light); }, INK); piece(p, (q) => { q.rect(x - 2, 1, 16, 5, t.light); q.rect(x - 2, 1, 16, 1, t.hi); q.rect(x + 12, 2, 2, 4, t.dark); q.rect(x + 2, 2, 8, 2, EMBER[0]); q.rect(x + 3, 2, 5, 1, EMBER[1]); }, INK); }
    ledge(p, 16, 22, 64, 6, t, 4);
    // the grate the heat shows through
    piece(p, (q) => { q.rect(30, 34, 36, 10, EMBER[1]); q.map((_x, y) => (y < 37 ? EMBER[0] : y > 41 ? EMBER[2] : undefined)); for (let x = 33; x < 66; x += 5) q.rect(x, 34, 2, 10, t.deep); }, NIGHT); p.rect(28, 45, 40, 2, t.light); p.rect(28, 45, 40, 1, t.hi); p.rect(28, 47, 40, 1, t.deep);
    // lower wings with flat tops
    for (const x of [1, 65]) { piece(p, (q) => { ashlar(q, x, 54, 30, 26, t, 11, 7, 115); }, INK); piece(p, (q) => slabs(q, x, 46, 30, 9, t, 11, 5, 117), INK); ledge(p, x - 1, 54, 32, 4, t, 3); }
    for (let y = 56; y < 80; y++) for (let x = 88; x < 95; x++) p.px(x, y, mix(p.get(x, y) ?? t.base, t.deep, 0.4));
    crack(p, [12, 61, 15, 67, 12, 74], NIGHT, EMBER[0]); crack(p, [80, 60, 77, 67, 81, 73, 79, 78], NIGHT, EMBER[1]);
    gate(p, 40, 58, 80, 6, t);
    for (const [x, w] of [[1, 30], [49, 46]] as const) { p.rect(x, 76, w, 4, t.base); p.rect(x, 76, w, 1, t.light); p.rect(x, 79, w, 1, INK); }
  },
  /** 2 x 7. The wing of the palace that reaches to the screens north and west of it: a dome that runs down into a roof of scales, a wall in the water. It stands as deep as the front beside it, and its wall runs on into that. */
  wing(p) {
    const t = LAKE;
    piece(p, (q) => {
      for (let y = 8; y < 66; y++) {
        const ny = Math.max(0, (33 - y) / 25), a = y < 33 ? 19 - 14 * Math.sqrt(Math.max(0, 1 - ny * ny)) : 5 - ((y - 33) / 33) * 3;
        for (let x = Math.round(a); x < (y < 33 ? 38 - a : 34); x++) {
          const l = -((x + 0.5 - 19) / (19 - a)) * 0.75 + ny * 0.55, c = l > 0.62 ? SCALE.hi : l > 0.28 ? SCALE.light : l > -0.12 ? SCALE.base : mix(SCALE.dark, SCALE.base, y < 33 ? 0 : Math.min(0.55, (y - 33) / 24));
          const row = Math.floor(y / 4), i = (x + (row & 1) * 3) % 6, k = y % 4;
          q.px(x, y, (k === 3 && i > 0 && i < 5) || (k === 2 && (i === 0 || i === 5)) ? mix(c, SCALE.deep, 0.42) : c);
        }
      }
    }, '#16233c');
    // a hole in the dome, ribs across it
    piece(p, (q) => { q.poly([20, 16, 27, 18, 28, 25, 23, 28, 19, 23], '#121c33'); }, SCALE.deep); p.line(23, 16, 24, 28, SCALE.dark); p.line(19, 22, 28, 22, SCALE.dark);
    piece(p, (q) => { q.rect(18, 4, 2, 5, GOLD.base); q.rect(17, 4, 3, 2, GOLD.light); }, GOLD.deep);
    piece(p, (q) => { ashlar(q, 3, 68, 32, 44, t, 11, 6, 121); }, '#16233c');
    ledge(p, 1, 65, 34, 5, t, 4);
    for (let y = 74; y < 94; y++) for (let x = 5; x < 32; x++) p.px(x, y, mix(p.get(x, y) ?? t.dark, t.deep, y < 77 ? 0.6 : 0.35));
    for (const x of [4, 23]) column(p, x, 71, 97, 7, t);
    piece(p, (q) => { q.rect(14, 78, 5, 12, NIGHT); q.rect(15, 77, 3, 1, NIGHT); q.rect(15, 79, 3, 10, '#e0a24a'); q.rect(15, 79, 1, 10, '#ffe39a'); q.rect(14, 84, 5, 1, t.deep); }, t.dark);
    p.rect(2, 97, 30, 3, t.light); p.rect(2, 97, 30, 1, t.hi); p.rect(2, 100, 30, 1, t.dark);
    p.rect(3, 102, 29, 2, '#2f9c96'); p.rect(3, 102, 29, 1, '#6cd0c0');
    for (let y = 107; y < 112; y++) for (let x = 2; x < 32; x++) p.px(x, y, mix(p.get(x, y) ?? t.dark, '#2a5f86', 0.55));
    for (let x = 1; x < 32; x++) if (hash(x >> 1, 3, 122) < 0.78) p.px(x, 111 - (hash(x >> 2, 4, 122) < 0.35 ? 1 : 0), '#e6faf4');
  },
  /** 7 x 4. The tomb of steps, seen from the front: three stages, each with a lit top, its own face, and shade on the right. The way in is cut out of the middle. */
  step(p) {
    const t = SAND;
    piece(p, (q) => {
      for (const [x0, y0, w, top, h, s] of [[32, 0, 48, 7, 11, 1], [16, 16, 80, 7, 12, 2], [0, 33, 112, 8, 23, 3]] as const) {
        slabs(q, x0, y0, w, top, t, 13, 6, 130 + s);
        ashlar(q, x0, y0 + top, w, h + (s < 3 ? 6 : 0), t, 12, 6, 133 + s);
        q.rect(x0, y0 + top, w, 1, t.hi); q.rect(x0, y0 + top + 1, w, 1, t.light);
        for (let y = y0 + top + 2; y < y0 + top + h; y++) for (let x = x0; x < x0 + w; x++) { const c = q.get(x, y)!; q.px(x, y, mix(c, t.deep, x > x0 + w - 9 ? 0.5 : 0.18)); }
        q.rect(x0, y0, w, 1, t.hi); q.rect(x0, y0, 1, top + h, t.hi);
      }
      // a copper band along the lowest stage
      q.rect(0, 47, 112, 3, COPPER.dark); q.rect(0, 47, 112, 1, COPPER.light); for (let x = 6; x < 112; x += 16) { q.rect(x, 46, 5, 5, COPPER.base); q.rect(x, 46, 5, 1, COPPER.hi); q.px(x + 2, 48, '#ffe9b8'); }
      q.rect(0, 56, 112, 8, t.dark); ashlar(q, 0, 56, 112, 8, t, 14, 8, 139); q.rect(0, 56, 112, 1, t.hi);
      // the shade that each stage throws on the one below runs along its whole length
      q.rect(0, 32, 112, 1, t.deep); q.rect(16, 15, 80, 1, t.deep);
    }, t.deep);
    // the cut: dark jambs on both sides of the middle, a lintel with the sign of the builders
    p.rect(44, 30, 24, 3, t.deep); ledge(p, 43, 15, 26, 5, t, 2);
    piece(p, (q) => { q.rect(50, 20, 12, 9, t.light); q.rect(50, 20, 12, 1, t.hi); q.ell(56, 24.5, 2.6, 2.6, COPPER.base); q.px(55, 23, COPPER.hi); q.rect(52, 27, 8, 1, t.dark); }, t.deep);
    for (let y = 32; y < 64; y++) { p.rect(44, y, 4, 1, y % 7 === 6 ? t.dark : t.light); p.px(44, y, t.hi); p.rect(64, y, 4, 1, y % 7 === 6 ? t.deep : t.base); p.px(67, y, t.deep); }
    heap(p, 0, 30, (x) => 56 + x * 0.28 + Math.sin(x * 0.5)); heap(p, 86, 112, (x) => 64 - (x - 86) * 0.24 + Math.sin(x * 0.5) * 0.7);
  },
  /** 1 x 3. A watchtower of the ash road: a flat top with a cold bowl of coals, a tall front below it. */
  tower(p) {
    const t = IRON;
    piece(p, (q) => { ashlar(q, 1, 14, 14, 33, t, 8, 6, 141); q.rect(1, 14, 2, 33, t.light); q.rect(12, 14, 3, 33, t.dark); }, INK);
    piece(p, (q) => slabs(q, 1, 5, 14, 9, t, 7, 5, 143), INK);
    piece(p, (q) => { q.rect(0, 13, 16, 4, t.light); q.rect(0, 13, 16, 1, t.hi); q.rect(0, 16, 16, 1, t.dark); for (const x of [0, 6, 12]) { q.rect(x, 10, 4, 4, t.light); q.rect(x, 10, 4, 1, t.hi); q.rect(x + 3, 11, 1, 3, t.dark); } }, INK);
    piece(p, (q) => { q.poly([3, 3, 13, 3, 11, 8, 5, 8], t.base); q.rect(3, 3, 10, 1, t.hi); q.rect(4, 1, 8, 2, '#5a4a48'); q.px(5, 1, '#8a7a72'); q.px(8, 0, '#8a7a72'); q.px(10, 1, '#6e5e58'); q.line(4, 4, 6, 7, t.light); }, INK);
    piece(p, (q) => { q.rect(6, 24, 4, 9, NIGHT); q.rect(7, 23, 2, 1, NIGHT); }, t.deep); p.rect(5, 34, 6, 1, t.hi);
    rubble(p, [[3, 45, 2.4]], t);
  },
  /** 7 x 4. The great hall of Stonehaven: cut into the foot of the cliff, two old faces over its door, a porch below them. */
  hall(p) {
    const t = HALL;
    // the wall, and the living rock it runs into on both sides
    piece(p, (q) => {
      ashlar(q, 1, 6, 110, 57, t, 13, 6, 161);
      for (let y = 6; y < 42; y++) { const l = 7 + Math.round(Math.sin(y * 0.5) * 1.4 + hash(y >> 2, 1, 163) * 2.4), r = 7 + Math.round(Math.sin(y * 0.6 + 1) * 1.4 + hash(y >> 2, 2, 163) * 2.4); for (let x = 1; x < 1 + l; x++) q.px(x, y, x === l ? t.deep : (y + x * 2) % 11 < 2 ? t.dark : (y + (x >> 1)) % 11 < 5 ? t.light : t.base); for (let x = 111 - r; x < 111; x++) q.px(x, y, x === 111 - r ? t.deep : (y * 2 + x) % 13 < 2 ? t.deep : (y + x) % 9 < 3 ? t.base : t.dark); }
      // the top, seen from above, and a cornice that throws a shadow
      slabs(q, 0, 0, 112, 6, t, 17, 6, 165);
    }, INK);
    ledge(p, 0, 5, 112, 5, t, 3);
    for (let x = 5; x < 108; x += 7) { p.rect(x, 10, 3, 2, t.light); p.px(x + 2, 11, t.dark); p.rect(x, 12, 3, 1, t.deep); }
    // niches for the two, and the tablet between them
    for (const cx of [28, 84]) { for (let y = 12; y < 42; y++) for (let x = cx - 16; x < cx + 16; x++) p.px(x, y, mix(p.get(x, y) ?? t.dark, t.deep, x < cx - 13 || y < 14 ? 0.72 : 0.5)); }
    giant(p, 28, 13, true); giant(p, 84, 13, false);
    piece(p, (q) => { q.rect(47, 16, 18, 15, t.light); q.rect(47, 16, 18, 1, t.hi); q.rect(47, 16, 1, 15, t.hi); q.rect(64, 17, 1, 14, t.dark); q.rect(47, 30, 18, 1, t.dark); for (const [y, a, b] of [[20, 50, 62], [23, 50, 60], [26, 50, 62]] as const) for (let x = a; x < b; x++) if (x % 5 !== 4) q.px(x, y, t.dark); }, t.deep);
    // the lintel that the columns carry; behind them the wall lies in shade
    for (let y = 46; y < 63; y++) for (let x = 2; x < 110; x++) p.px(x, y, mix(p.get(x, y) ?? t.dark, t.deep, y < 50 ? 0.75 : 0.45));
    ledge(p, 0, 41, 112, 6, t, 0); for (let x = 3; x < 110; x += 12) p.rect(x, 44, 7, 1, t.base);
    // corner piers, columns, the gate
    for (const x of [0, 101]) piece(p, (q) => { ashlar(q, x, 47, 11, 16, t, 7, 5, 167 + x); q.rect(x, 47, 2, 16, t.light); q.rect(x + 9, 47, 2, 16, t.dark); }, INK);
    for (const x of [16, 33, 71, 88]) column(p, x, 46, 63, 8, t);
    gate(p, 56, 49, 64, 7, t, { frame: 3 });
    for (const x of [45, 65]) { p.rect(x, 52, 2, 4, '#3a3542'); p.rect(x, 49, 2, 3, '#f1a64e'); p.px(x, 48, '#ffe39a'); p.px(x + 1, 49, '#ffe39a'); }
  },
};

for (const [id, w, h] of FRONTS) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for the front "${id}"`);
  let whole: Pix | null = null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    T[`front_${id}_${x}${y}`] = (p) => {
      if (!whole) { whole = new Pix(w * 16, h * 16); paint(whole); }
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
    };
  }
}
/** A whole front, for sheets. */
export function frontPix(id: string): Pix { const [, w, h] = FRONTS.find((f) => f[0] === id)!, p = new Pix(w * 16, h * 16); PAINT[id]!(p); return p; }
