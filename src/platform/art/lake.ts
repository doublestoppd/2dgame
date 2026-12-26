// The Great Lake: what lies in its water and stands on its shores.
//
// Reefs and rafts of lilies are no rows of single tiles. Every cell throws a few
// stones (or leaves) and some of them lie on the border to the next cell, so a
// reef is one heap with stones of every size, set forward and back. They are
// worked out in map pixels and kept, like the shapes of the land (terrain.ts).

import type { GameMap } from '../../core/mapFormat';
import { Pix, darken, hash, mix } from './draw';
import { BARK, CINDER, DRIFT, GREY, MOSSY, WOOD, type Tone, JL, JR, crag, piece, prop, spot } from './props';
import { type Piece, Sheet, at, keep } from './terrain';
import { TILE_PAINTERS as T } from './tiles';

const INK = '#1f1a24', FOAM = '#e8f7f2', RING = '#a9dcda', UNDER = '#24445e';
const hex = (s: string): number => parseInt(s.slice(1, 7), 16);

/** Lays the middle 16 x 16 of two 48 x 48 pictures down as a piece with two frames. Half clear colours are written #rrggbbaa. */
function cutOut(frames: readonly Pix[]): Piece | null {
  const s = new Sheet(frames.length);
  frames.forEach((p, f) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = p.get(x + 16, y + 16); if (c) s.set(f, x, y, hex(c), c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255); } });
  return s.done();
}

// ---------------------------------------------------------------- reefs
const REEF = /^reef(_\w+)?$/;
const isReef = (map: GameMap, x: number, y: number): boolean => { const id = at(map, 'objects', x, y); return id !== null && REEF.test(id); };
type Shape = 'stone' | 'fang' | 'drum' | 'block';
/** One stone: the middle of its foot at the waterline, half its width, its height. */
interface Stone { x: number; y: number; r: number; h: number; k: number; shape: Shape; tone: Tone; moss: boolean }
/** Grey-brown of the black teeth, lighter than the cliff behind them. */
const TOOTH: Tone = { deep: '#38343d', dark: '#4c4750', base: '#69636a', light: '#8a8382', hi: '#b3aa9f' };
/** The stone of the drowned palace. */
const PALACE: Tone = { deep: '#2c4a68', dark: '#416a88', base: '#6390a8', light: '#86b2c2', hi: '#b6d8de' };

/** Groups: [x, y of the foot, half width, height]. The first is the big one. */
const GROUPS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[7, 12, 5.6, 10], [12.6, 14.4, 2.4, 3.6]],
  [[10.4, 13.6, 4.4, 8], [4.2, 10, 3.4, 5.4], [3.4, 14.2, 1.8, 2.6]],
  [[7.6, 13, 6, 4.8], [10.6, 8.8, 3.2, 5]],
  [[5, 14, 3.8, 6.8], [11.4, 11, 3.8, 7.4]],
  [[8.6, 12.6, 4.8, 11.4], [3.2, 13.8, 2.2, 3.4]],
  [[8, 9.6, 5.2, 7], [12.4, 13.8, 2.8, 4.6], [4.4, 14, 2, 3]],
];
const DRUMS: typeof GROUPS = [[[6.4, 13.4, 4.6, 12], [13, 13.8, 2.4, 4]], [[8, 12.8, 5.4, 7], [3.4, 14, 1.8, 3]]];
function stonesOf(map: GameMap, x: number, y: number): Stone[] {
  const id = at(map, 'objects', x, y) ?? '', out: Stone[] = [], h = (s: number): number => hash(x, y, s);
  // (no stone lies across the border of a screen: only a chip of it would show on the other one)
  const w = x % 10 !== 0 && isReef(map, x - 1, y), e = x % 10 !== 9 && isReef(map, x + 1, y), n = isReef(map, x, y - 1), s = y % 9 !== 8 && isReef(map, x, y + 1);
  const g = id === 'reef_palace' ? (h(701) < 0.6 ? DRUMS[0]! : DRUMS[1]!) : GROUPS[((x + y) & 1) * 3 + Math.floor(h(701) * 3)]!, flip = h(702) < 0.5;
  const add = (cx: number, cy: number, r: number, t: number, i: number, over = false): void => {
    let shape: Shape = 'stone', tone = h(710 + i) < 0.42 ? MOSSY : GREY, moss = tone === MOSSY;
    // a reef one cell wide zigzags instead of piling up like a post
    if (!over && (n || s) && !w && !e) { cx = i === 0 ? ((y & 1) === 0 ? 5.6 : 10.4) : (y & 1) === 0 ? 12.6 - i : 2.4 + i; if (i === 0) r = Math.min(r, 5); else cy = Math.max(cy, 12.4); }
    if (id === 'reef_dark') { moss = false; tone = h(710 + i) < 0.75 ? TOOTH : CINDER; if (i === 0 || (r > 2.8 && h(720 + i) < 0.6)) { shape = 'fang'; if (i === 0) { r = Math.max(r, 4.8); t = 12 + h(725) * 3; tone = TOOTH; } else t = r * 2.1; } }
    if (id === 'reef_palace') { moss = false; tone = PALACE; shape = i === 0 && t > 9 ? 'drum' : 'block'; }
    if (!over) {
      // it keeps inside its cell on every side where the reef stops
      if (!w) cx = Math.max(cx, r + 1.6);
      if (!e) cx = Math.min(cx, 14.4 - r);
      if (!s) cy = Math.min(cy, 13.6);
      if (!n || (!w && !e)) { t = Math.min(t, 12.6); cy = Math.max(cy, t + 1); }
    }
    out.push({ x: cx, y: cy, r, h: t, k: Math.floor(h(730 + i) * 997) + i, shape, tone, moss });
  };
  g.forEach(([cx, cy, r, t], i) => add((flip ? 16 - cx : cx) + (h(740 + i) - 0.5) * 1.6, cy + (h(750 + i) - 0.5) * 1.6, r, t, i));
  // stones that lie across the border
  if (id !== 'reef_palace' && e && h(703) < 0.7) add(16 + (h(704) - 0.5) * 3, 9 + h(705) * 5.5, 2.6 + h(706) * 2.6, 4 + h(707) * 4, 5, true);
  if (id !== 'reef_palace' && s && (w || e) && h(713) < 0.75) add(5 + h(714) * 6, 16.4 + h(715) * 3, 3 + h(716) * 2.2, 5 + h(717) * 3.4, 6, true);
  return out;
}
const looks = new Map<string, Pix>();
/** The picture of one stone, its foot in the middle of row 20 of a 24 x 26 sheet. */
function stone(s: Stone): Pix {
  const r = Math.round(s.r * 2) / 2, t = Math.round(s.h), key = `${s.shape}${s.tone.base}${r}|${t}|${s.k % 23}|${s.moss ? 1 : 0}`;
  let p = looks.get(key);
  if (p) return p;
  p = new Pix(24, 26);
  const c = s.tone, k = s.k % 23;
  piece(p, darken(c.deep, 0.5), (q) => {
    if (s.shape === 'fang') {
      const lean = (hash(k, 1, 761) - 0.5) * 4, tip = 12 + lean, top = 20 - t;
      for (let y = top; y <= 20; y++) {
        const u = (y - top) / t, half = 0.6 + (r - 0.4) * u ** 1.15 + (hash(y >> 1, k, 762) - 0.5) * 0.9 * u, mid = tip + (12 - tip) * u, ridge = mid - half * 0.1 + Math.sin(y * 0.7 + k) * 0.5;
        for (let x = Math.round(mid - half); x < Math.round(mid + half); x++) q.px(x, y, x < mid - half * 0.45 ? (y < 14 ? c.hi : c.light) : x < ridge ? c.light : x < ridge + half * 0.45 ? c.base : c.dark);
      }
      // a joint in the rock, a step in its left side
      const y = 20 - Math.round(t * 0.45); q.px(12, y, c.deep); q.px(13, y + 1, c.deep); q.px(11, y - 1, c.dark);
    } else if (s.shape === 'drum') {
      // the stump of a fluted column on its foot, broken off at a slant
      const top = 20 - Math.min(t, 12), slope = hash(k, 5, 763) < 0.5 ? 0.45 : -0.45;
      for (let x = -4; x < 4; x++) {
        const y0 = Math.round(top + 2 + (x + 0.5) * slope + (hash(x + 9, k, 763) - 0.5) * 1.4), flute = x === -2 || x === 1;
        for (let y = y0; y <= 17; y++) q.px(12 + x, y, y <= y0 + 1 ? (y === y0 ? c.hi : c.light) : flute ? (x < 0 ? c.base : c.deep) : x < -2 ? c.hi : x < 1 ? c.light : x < 3 ? c.base : c.dark);
      }
      q.rect(7, 17, 10, 4, c.base); q.rect(7, 17, 10, 1, c.hi); q.rect(7, 17, 3, 3, c.light); q.rect(14, 18, 3, 3, c.dark); q.rect(7, 16, 10, 1, c.light); q.rect(14, 16, 3, 1, c.base);
    } else if (s.shape === 'block') {
      const w = Math.max(2, Math.round(r)), b = Math.max(3, Math.min(6, Math.round(t * 0.7))), tilt = hash(k, 2, 764) < 0.5 ? 1 : -1;
      for (let x = -w; x < w; x++) { const d = Math.round((x / w) * tilt), a = 20 - b + d; for (let y = a - 2; y <= 20; y++) q.px(12 + x, y, y < a ? (x < w * 0.3 ? c.hi : c.light) : x > w * 0.45 ? c.dark : y === a ? c.light : c.base); }
      if (w > 3) { q.px(11, 20 - b + 1, c.dark); q.px(11, 20 - b + 2, c.dark); q.px(12, 20 - b + 3, c.dark); }
    } else {
      crag(q, c, 12, 20 - t / 2, r, t / 2 / 0.95, k + 3, r > 4);
      if (s.moss) q.map((x, y, o) => ((o === c.light || o === c.hi) && hash(x >> 1, y, 765 + k) < 0.66 ? (q.get(x, y - 1) == null || q.get(x - 1, y) == null ? '#9ccf7a' : '#6fa857') : undefined));
    }
  }, false);
  // the foot is round, and what is under water is dark
  for (let x = 0; x < 24; x++) {
    const u = (x + 0.5 - 12) / (r + 1), low = 20 - Math.round(1.8 * u * u);
    for (let y = low; y < 26; y++) p.px(x, y, null);
    for (let y = low - 2; y < low; y++) { const o = p.get(x, y); if (o) p.px(x, y, mix(o, UNDER, y === low - 1 ? 0.62 : 0.34)); }
  }
  looks.set(key, p);
  return p;
}
function paintReef(map: GameMap, tx: number, ty: number): Piece | null {
  const all: Stone[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (isReef(map, tx + i, ty + j)) for (const s of stonesOf(map, tx + i, ty + j)) all.push({ ...s, x: s.x + i * 16 + 16, y: s.y + j * 16 + 16 });
  all.sort((a, b) => a.y - b.y);
  return cutOut([0, 1].map((f) => {
    const p = new Pix(48, 48), wet = new Pix(48, 48);
    for (const s of all) {
      const q = stone(s), ox = Math.round(s.x) - 12, oy = Math.round(s.y) - 19;
      // the ring where the water meets the stone: broken, a little wider in the second frame
      const rx = s.r + 2 + f * 0.6, ry = 1.7 + s.r * 0.17 + f * 0.3;
      for (let y = -4; y <= 4; y++) for (let x = -10; x <= 10; x++) {
        const d = Math.hypot((x + 0.5) / rx, (y + 0.5) / ry), X = ox + 12 + x, Y = oy + 18 + y;
        if (d > 1 || (y < -1 && Math.abs(x) < s.r)) continue;
        if (d < 0.7) { if (y >= 0) wet.px(X, Y, '#1d3a5470'); } else if (hash(X >> 1, Y * 3 + f, 771) < (y >= 0 ? 0.8 : 0.35)) wet.px(X, Y, d > 0.84 && y >= 0 ? FOAM : `${RING}c0`);
      }
      for (let y = 0; y < 26; y++) for (let x = 0; x < 24; x++) { const c = q.get(x, y); if (c) { p.px(ox + x, oy + y, c); wet.px(ox + x, oy + y, null); } }
    }
    for (let i = 0; i < p.d.length; i++) p.d[i] ??= wet.d[i]!;
    return p;
  }));
}
/** In the palette of the editor and wherever nobody asks for the whole heap. */
const alone = (tone: Tone, shape: Shape, moss = false) => (p: Pix): void => { const q = stone({ x: 8, y: 13, r: 5.4, h: 10, k: 4, shape, tone, moss }); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x + 4, y + 6); if (c) p.px(x, y, c); } };
T.reef = alone(GREY, 'stone'); T.reef_dark = alone(TOOTH, 'fang'); T.reef_palace = alone(PALACE, 'drum');

// ---------------------------------------------------------------- rafts of lilies
const isMat = (map: GameMap, x: number, y: number): boolean => { const id = at(map, 'objects', x, y); return id === 'lily_mat' || id === 'lily_mat_flower'; };
interface Pad { x: number; y: number; r: number; k: number; bloom: boolean }
/** Leaves on a loose lattice of seven pixels that runs through the whole raft; small ones where it ends. */
function padsOf(map: GameMap, tx: number, ty: number): Pad[] {
  const out: Pad[] = [], S = 6.7, ox = tx * 16 - 16, oy = ty * 16 - 16;
  for (let j = Math.floor(oy / S) - 1; j * S < oy + 49; j++) for (let i = Math.floor(ox / S) - 1; i * S < ox + 49; i++) {
    const x = (i + 0.5 + (j & 1) * 0.5 + (hash(i, j, 781) - 0.5) * 0.5) * S, y = (j + 0.5 + (hash(i, j, 782) - 0.5) * 0.5) * S;
    const cx = Math.floor(x / 16), cy = Math.floor(y / 16);
    if (!isMat(map, cx, cy)) continue;
    // how far the raft reaches from here
    const fx = x - cx * 16, fy = y - cy * 16;
    // how far each leaf keeps from the edge is its own affair, or the raft would be cut along a ruler
    const shy = 0.4 + hash(i, j, 787) ** 1.5 * 6, shyV = 0.6 + hash(i, j, 788) ** 1.5 * 4;
    let room = 9;
    if (!isMat(map, cx - 1, cy)) room = Math.min(room, fx - shy);
    if (!isMat(map, cx + 1, cy)) room = Math.min(room, 16 - shy - fx);
    if (!isMat(map, cx, cy - 1)) room = Math.min(room, (fy - shyV) * 1.3);
    if (!isMat(map, cx, cy + 1)) room = Math.min(room, (15.4 - shyV - fy) * 1.3);
    // no corners: the raft is round where it ends
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) if (!isMat(map, cx + a, cy) && !isMat(map, cx, cy + b)) room = Math.min(room, 10.5 - Math.hypot(a < 0 ? 9 - fx : fx - 7, b < 0 ? 9 - fy : fy - 7));
    const r = Math.min(room, 2.7 + hash(i, j, 783) * 2.1);
    if (r < 1.8 || hash(i, j, 786) < 0.03) continue;
    out.push({ x: x - ox, y: y - oy, r, k: hash(i, j, 784), bloom: r > 2.4 && at(map, 'objects', cx, cy) === 'lily_mat_flower' && hash(i, j, 785) < 0.36 });
  }
  return out.sort((a, b) => a.k - b.k);
}
function leaf(p: Pix, x: number, y: number, r: number, k: number): void {
  const notch = k * 61, old = k > 0.86;
  piece(p, '#1f4a48', (q) => {
    for (let j = Math.floor(y - r); j < y + r; j++) for (let i = Math.floor(x - r); i < x + r; i++) {
      const dx = i + 0.5 - x, dy = (j + 0.5 - y) * 1.3, d = Math.hypot(dx, dy); if (d > r) continue;
      const a = Math.atan2(dy, dx) - notch, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (r > 2.2 && off < 0.3 && d > 0.9) continue;
      const lit = dx + dy < 0;
      q.px(i, j, d > r - 1 ? (lit ? '#b5d989' : '#4a8a55') : old ? (lit ? '#a3a95c' : '#86904d') : dx * 0.7 + dy < -0.6 ? '#7fb868' : '#639f5b');
    }
  }, false);
}
function blossom(p: Pix, x: number, y: number, open: boolean): void {
  if (!open) { p.rect(x, y - 1, 2, 3, '#f4d3de'); p.px(x, y - 2, '#ffffff'); p.px(x + 1, y + 1, '#b06a86'); return; }
  p.rect(x - 2, y - 1, 5, 3, '#e8b8c8'); p.rect(x - 1, y - 2, 3, 4, '#ffffff'); p.px(x - 2, y - 1, '#ffffff'); p.px(x + 2, y - 1, '#fbe3ea'); p.px(x, y, '#f9d77a');
  for (let i = -1; i < 2; i++) p.px(x + i, y + 2, '#b06a86');
}
function paintMat(map: GameMap, tx: number, ty: number): Piece | null {
  const p = new Pix(48, 48), pads = padsOf(map, tx, ty);
  // under the raft the water is dark
  for (const a of pads) for (let j = Math.floor(a.y - a.r); j <= a.y + a.r + 1; j++) for (let i = Math.floor(a.x - a.r - 1); i <= a.x + a.r; i++) if (Math.hypot(i + 0.5 - a.x, (j - 0.6 - a.y) * 1.2) < a.r + 1.2) p.px(i, j, '#1f4a5ab0');
  for (const a of pads) leaf(p, a.x, a.y, a.r, a.k);
  for (const a of pads) if (a.bloom) blossom(p, Math.round(a.x), Math.round(a.y), a.k * 7 % 1 < 0.75);
  return cutOut([p]);
}
const kept = new WeakMap<GameMap, Map<number, { sig: number; piece: Piece | null }>>();
/** The picture of a cell that belongs to a reef or a raft of lilies. */
export const isHeap = (id: string): boolean => REEF.test(id) || id.startsWith('lily_mat');
export const heapPiece = (map: GameMap, tx: number, ty: number): Piece | null => keep(kept, map, tx, ty, (m, x, y) => (isReef(m, x, y) ? paintReef(m, x, y) : paintMat(m, x, y)));

// ---------------------------------------------------------------- bad water
export const isSlick = (id: string): boolean => id.startsWith('slick');
/** The film that the palace lets out: one dull, oily skin over any number of cells; `slick_sheen` is the light that plays on it. */
export function slickTile(id: string, x: number, y: number, has: (dx: number, dy: number) => string, wet: (dx: number, dy: number) => boolean): string {
  let m = 0, dry = 0;
  for (let i = 0; i < 9; i++) if (!wet(i % 3 - 1, Math.floor(i / 3) - 1)) dry |= 1 << i;
  for (let i = 0; i < 9; i++) if (i === 4 || isSlick(has(i % 3 - 1, Math.floor(i / 3) - 1))) m |= 1 << i;
  const px = ((x % 4) + 4) % 4, py = ((y % 4) + 4) % 4, key = `${id}~${m}.${px}${py}${dry ? `d${dry}` : ''}`;
  T[key] ??= (p) => film(p, m, px, py, id === 'slick_sheen', dry);
  return key;
}
/** Smooth noise that comes back every 64 pixels. */
function soft(x: number, y: number, cell: number, seed: number): number {
  const n = 64 / cell, gx = Math.floor(x / cell), gy = Math.floor(y / cell), s = (t: number): number => t * t * (3 - 2 * t), u = s(x / cell - gx), v = s(y / cell - gy);
  const h = (i: number, j: number): number => hash((i + n) % n, (j + n) % n, seed);
  const a = h(gx, gy) + (h(gx + 1, gy) - h(gx, gy)) * u, b = h(gx, gy + 1) + (h(gx + 1, gy + 1) - h(gx, gy + 1)) * u;
  return a + (b - a) * v;
}
function film(p: Pix, m: number, px: number, py: number, sheen: boolean, dry = 0): void {
  const has = (i: number, j: number): boolean => i > -2 && i < 2 && j > -2 && j < 2 && (m & (1 << ((j + 1) * 3 + i + 1))) !== 0;
  // bands from the middle of a cell to the middle of the next, corners included
  const runs: [number, number, number, number][] = [];
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (has(i, j)) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]] as const) if (has(i + a, j + b)) runs.push([i, j, a, b]);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const X = x + 0.5 - 8, Y = y + 0.5 - 8, wx = px * 16 + x, wy = py * 16 + y;
    let d = Math.hypot(X, Y) + 1.4;
    for (const [i, j, a, b] of runs) {
      const vx = a * 16, vy = b * 16, ux = X - i * 16, uy = Y - j * 16, t = Math.max(0, Math.min(1, (ux * vx + uy * vy) / (vx * vx + vy * vy)));
      d = Math.min(d, Math.hypot(ux - vx * t, uy - vy * t) + (a && b ? 1 : 0));
    }
    // never over the border of a cell that has none
    let edge = 9;
    const shy = (at: number, seed: number): number => soft(at, seed * 7, 8, 796) ** 1.4 * 7 - 0.3;
    if (!has(-1, 0)) edge = Math.min(edge, x - shy(wy, 1)); if (!has(1, 0)) edge = Math.min(edge, 15 - x - shy(wy, 3)); if (!has(0, -1)) edge = Math.min(edge, y - shy(wx, 5)); if (!has(0, 1)) edge = Math.min(edge, 15 - y - shy(wx, 7));
    // round corners
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) if (!has(a, 0) && !has(0, b)) edge = Math.min(edge, 11 - Math.hypot(a < 0 ? Math.max(0, 11 - x) : Math.max(0, x - 4), b < 0 ? Math.max(0, 11 - y) : Math.max(0, y - 4)));
    // and round inner ones, where it turns
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) if (has(a, 0) && has(0, b) && !has(a, b)) edge = Math.min(edge, Math.hypot(a < 0 ? x + 1 : 16 - x, b < 0 ? y + 1 : 16 - y) - 4);
    // it lies on the water only: it ends before the bank, and well before the front of a slab that hangs down into this cell
    for (let i = 0; i < 9; i++) if (dry & (1 << i)) {
      const cx = (i % 3) * 16 - 16, cy = Math.floor(i / 3) * 16 - 16;
      edge = Math.min(edge, Math.hypot(Math.max(0, cx - x, x - cx - 15), Math.max(0, cy - y, y - cy - 21)) - 3.4 - soft(wx, wy, 7, 797) * 4);
    }
    const e = Math.min(edge, 7.4 - d * (1 + 0.16 * Math.abs(Y) / 8) + (soft(wx, wy, 8, 791) - 0.5) * 8 + (soft(wx, wy, 4, 792) - 0.5) * 2.4);
    if (e < 0) { if (!sheen && e > -2.4 && edge > 1 && hash(wx, wy, 793) < 0.13) p.px(x, y, '#2b424ea0'); continue; }
    // it lies in long, slow bands
    const band = soft(wx, (wy * 2) % 64, 16, 794) * 4 + soft(wx, wy, 8, 795) * 0.9, t = band - Math.floor(band), k = Math.floor(band) % 2;
    if (sheen) { if (e > 1.6) { if (t > 0.3 && t < 0.42) p.px(x, y, k ? '#7d6aa0a8' : '#4f9a92a0'); else if (t >= 0.42 && t < 0.5) p.px(x, y, k ? '#b89a5c90' : '#7d6aa088'); } continue; }
    p.px(x, y, e < 0.9 ? ((x + y * 2 + px) % 7 < 3 ? '#a9c0a878' : '#2f4a5450') : e < 2.2 ? '#26404c90' : t < 0.3 ? '#1d2f38c8' : '#233a44a8');
  }
}
T.slick = (p) => film(p, 16, 0, 0, false);
T.slick_sheen = (p) => film(p, 16, 0, 0, true);

// ---------------------------------------------------------------- large pictures
/** Cuts a picture of w x h tiles into <id>_<column><row>. */
function cut(id: string, w: number, h: number, paint: (p: Pix) => void): void {
  let whole: Pix | null = null;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) T[`${id}_${i}${j}`] = (p) => {
    if (!whole) paint((whole = new Pix(w * 16, h * 16)));
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = whole.get(i * 16 + x, j * 16 + y); if (c) p.px(x, y, c); }
  };
}
/** The flat stones of the ford: two crooked ways from road to road, the largest where the fishers stand. */
cut('ford', 3, 3, (p) => {
  const lay: readonly (readonly [number, number, number, number])[] = [
    [4, 12, 4.4, 3], [12.6, 8.4, 3.4, 2.4], [22.6, 7, 6.4, 4.2], [32.6, 11.4, 3.8, 2.6], [40.4, 15.4, 4.2, 2.8], [46, 21, 2.6, 1.8],
    [2.8, 31, 3.4, 2.4], [10.4, 35, 4.4, 3], [19.6, 31.6, 3.6, 2.4], [27.4, 35.4, 4.8, 3.2], [36, 39, 3.4, 2.4], [44, 36.4, 4, 2.8], [17, 20.4, 2, 1.4], [30, 24.4, 2.4, 1.6],
  ];
  lay.forEach(([cx, cy, rx, ry], k) => {
    const s = k % 5 === 3 ? MOSSY : GREY;
    spot(p, cx + 0.8, cy + 1.8, rx + 1, ry + 0.8, 40 + k, () => '#3f7ea888');
    spot(p, cx, cy + 0.9, rx + 0.9, ry + 0.7, 40 + k, () => '#4d6f82');
    spot(p, cx, cy, rx, ry, 40 + k, (d, x, y) => (d > 0.74 ? (x + y < cx + cy ? s.hi : s.dark) : hash(x >> 1, y, 60 + k) < 0.1 ? s.base : s.light));
    if (rx > 4) { const x = Math.round(cx), y = Math.round(cy); p.px(x + 1, y - 1, s.dark); p.px(x + 2, y, s.dark); if (k % 2) p.px(x - 2, y + 1, '#6fa857'); }
  });
});
/** 3 x 2. The stump of the beacon tower: round, of the stone of the town, with steps up to the bowl (which is an entity and stands on top). */
cut('beacontower', 3, 2, (p) => {
  const S: Tone = { deep: '#55534f', dark: '#7a766e', base: '#9a958a', light: '#b9b2a2', hi: '#dcd3be' }, X = 24, TOP = 10;
  spot(p, 26, 29, 22.6, 3.4, 5, () => '#1f1a2448', 0);
  piece(p, INK, (q) => {
    for (let x = 3; x < 45; x++) {
      const u = (x + 0.5 - X) / 21, arc = Math.sqrt(1 - u * u), y0 = Math.round(TOP - 6.6 * arc), y1 = Math.round(TOP + 6.6 * arc), y2 = Math.round(23 + 6.6 * arc);
      for (let y = y0; y <= y2; y++) {
        if (y <= y1) { const v = Math.hypot(u, (y + 0.5 - TOP) / 6.6); q.px(x, y, v > 0.8 ? (y < TOP - 2 ? S.light : S.hi) : v > 0.72 ? S.dark : (x + (y >> 1) * 5) % 7 === 0 || y % 4 === 0 ? '#827d74' : '#928d82'); continue; }
        // courses run round the drum; the light comes from the left
        const c = Math.floor((y - y1 - 1) / 4), row = (y - y1 - 1) % 4, a = Math.round(Math.asin(u) * 13 + 40 + (c % 2) * 3);
        const base = u < -0.62 ? S.light : u < 0.15 ? S.base : u < 0.62 ? S.dark : S.deep;
        q.px(x, y, y === y1 + 1 ? S.dark : row === 3 || a % 6 === 0 ? darken(base, 0.24) : row === 0 ? mix(base, S.hi, 0.25) : base);
      }
    }
    // a bite out of the rim, where a block has fallen
    for (const [x, y, w] of [[37, 11, 5], [38, 12, 5], [39, 13, 3]] as const) q.rect(x, y, w, 1, S.deep);
  }, false);
  // soot that has run down from the bowl
  for (let i = 0; i < 9; i++) { const x = 17 + Math.floor(hash(i, 3, 801) * 15), n = 3 + Math.floor(hash(i, 4, 801) * 7); for (let y = 0; y < n; y++) p.px(x, 16 + y, y < n - 2 ? '#2a24309c' : '#2a243058'); }
  spot(p, 24, 10.6, 9, 3.6, 7, (d) => (d > 0.7 ? '#2a243060' : '#2a2430a0'));
  // the steps
  piece(p, INK, (q) => { for (let i = 0; i < 4; i++) { const y = 17 + i * 3 + (i > 2 ? 1 : 0), w = 5 + i; q.rect(X - w, y, w * 2, 1, S.hi); q.rect(X - w, y + 1, w * 2, 3, i % 2 ? S.base : S.dark); q.rect(X + w - 2, y + 1, 2, 3, S.deep); } }, false);
});

// ---------------------------------------------------------------- things in the water
/** Net floats: corks on a line, half under; the line goes on below. `_w` lies clear of the rock to the east of it. */
const floats = (list: readonly (readonly [number, number])[]) => (p: Pix, f: number, v = 0): void => {
  const up = f % 2;
  spot(p, 8, 11.6, 7.6, 3, 4, (d) => (d > 0.8 ? `${RING}b0` : '#1d3a5478'), 0.08);
  for (const [x, y] of [[0, 13], [1, 12], [5, 10], [10, 10], [15, 11]] as const) p.px(x, y, '#d9c697');
  list.forEach(([x, y0], i) => {
    const y = y0 + ((i + up) & 1), red = (i + v) % 3 === 1, c = red ? ['#8a4329', '#c4693e', '#ec9c6c'] : ['#8a6a40', '#c49a5c', '#ecd09a'];
    piece(p, '#33201a', (q) => { q.rect(x, y, 4, 4, c[1]!); q.rect(x, y, 4, 1, c[2]!); q.rect(x, y, 1, 3, c[2]!); q.rect(x + 3, y + 1, 1, 3, c[0]!); }, false);
    p.rect(x, y + 3, 4, 1, mix(c[0]!, UNDER, 0.6)); p.rect(x - 1, y + 4, 6, 1, i === 1 ? FOAM : RING);
  });
};
prop('net_float', 3, floats([[2, 9], [6, 7], [11, 8]]));
T.net_float_w = (p, f) => { const q = new Pix(16, 16); floats([[2, 8], [6, 9], [11, 7]])(q, f, 1); for (let y = 0; y < 16; y++) for (let x = 0; x < 13; x++) { const c = q.get(x + 3, y); if (c) p.px(x, y, c); } if (f % 2) p.px(0, 12, '#d9c697'); };
/** A fish weir: posts with withies woven between them, a gap of one hand over the water. Joins from west to east. */
prop('weir', 2, (p, _f, v = 0) => {
  const l = !!(v & JL), r = !!(v & JR), a = l ? 0 : 4, b = r ? 16 : 12;
  p.rect(a, 13, b - a, 2, '#1d3a5490');
  piece(p, '#2b1d15', (q) => {
    for (let y = 5; y < 13; y++) for (let x = a; x < b; x++) { const over = ((x >> 2) + (y >> 1)) & 1; q.px(x, y, y % 2 === 1 ? (over ? WOOD.light : WOOD.base) : over ? WOOD.base : WOOD.deep); }
    for (const x of [2, 7, 12]) if (x > a - 2 && x < b - 1) { const t = x === 7 ? 1 : 3 + ((x + v) & 1); q.rect(x, t, 2, 13 - t, BARK.base); q.rect(x, t, 1, 13 - t, BARK.light); q.px(x, t, BARK.hi); }
  }, false);
  for (let x = a; x < b; x++) { const c = p.get(x, 12); if (c) p.px(x, 12, mix(c, UNDER, 0.55)); p.px(x, 13, x % 7 < 4 ? FOAM : `${RING}a0`); if (x % 5 === 2) p.px(x, 14, `${RING}90`); }
}, { axes: 'h' });
/** Warm water comes up here: a ring of black stones, bubbles, steam. */
T.warm_vent = (p, f) => {
  spot(p, 8, 9, 7, 5.6, 12, (d) => (d > 0.8 ? '#e8f7f290' : '#cfeeea70'));
  for (const [x, y, r] of [[4, 6.4, 2.4], [8.4, 4.8, 2.2], [12.4, 6.8, 2.6]] as const) piece(p, '#1c1820', (q) => crag(q, CINDER, x, y, r, r * 0.9, Math.round(x)), false);
  spot(p, 8, 9.4, 4.2, 2.8, 14, (d) => (d > 0.7 ? '#2a5a72' : '#163244'));
  for (const [x, y, r] of [[3, 11, 2.4], [7.4, 12.8, 2.6], [12.6, 11.6, 2.4]] as const) piece(p, '#1c1820', (q) => crag(q, CINDER, x, y, r, r * 0.8, Math.round(x + 7)), false);
  p.px(6, 9, '#c4693e'); p.px(10, 9, '#8a4329');
  for (let i = 0; i < 3; i++) { const t = (f + i * 1.4) % 4, x = 6 + i * 2, y = 10 - Math.round(t); if (t < 3) { p.px(x, y, '#f0fbf6'); if (t > 1.5) { p.px(x + 1, y, RING); p.px(x, y - 1, RING); } } }
  for (let i = 0; i < 2; i++) { const t = ((f + i * 2) % 4) / 4, r = 1.3 + t * 1.6; p.ell(8 + Math.sin(t * 5 + i) * 2, 6 - t * 5, r, r * 0.7, t > 0.6 ? '#f0f6f440' : '#f0f6f488'); }
};
/** Four logs and two poles roped across them: a raft for one. The ends of the logs reach out over the water on both sides (`raft_w`, `raft_e`). */
const raft = (ox: number) => (p: Pix): void => {
  const w = new Pix(48, 16);
  spot(w, 24.4, 9, 16, 6.8, 9, () => '#1d3a5478', 0.04);
  piece(w, '#2b1d15', (q) => {
    [[13, 34], [11, 35], [12, 36], [14, 34]].forEach(([x0, x1], i) => {
      const y = 1 + i * 3, n = x1! - x0!;
      q.rect(x0!, y, n, 3, WOOD.base); q.rect(x0!, y, n, 1, WOOD.light); q.rect(x0!, y + 2, n, 1, WOOD.deep);
      q.rect(x0!, y, 2, 3, WOOD.hi); q.px(x0! + 1, y + 1, WOOD.dark); q.rect(x0! + 5 + i * 3, y + 1, 4, 1, WOOD.dark);
    });
    for (const x of [16, 29]) { q.rect(x, 0, 2, 13, BARK.base); q.rect(x, 0, 1, 13, BARK.light); for (let i = 0; i < 4; i++) q.rect(x - 1, 2 + i * 3, 4, 1, '#e6d5a6'); }
  }, false);
  for (let x = 10; x < 38; x++) if (hash(x >> 1, 7, 806) < 0.72) w.px(x, 14 - (x < 13 || x > 34 ? 1 : 0), x % 5 === 0 ? RING : FOAM);
  for (const [x, y] of [[9, 4], [8, 5], [9, 9], [8, 10], [38, 5], [39, 6], [38, 10], [37, 11]] as const) w.px(x, y, RING);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x + ox, y); if (c) p.px(x, y, c); }
};
T.raft_w = raft(0); T.raft = raft(16); T.raft_e = raft(32);
/** A splinter of ice that has run aground in fast water: it stands up, white on its left side, blue on its right. */
prop('ice_spike', 2, (p, f, v = 0) => {
  const k = v & 1;
  spot(p, 8, 12.6, 7, 2.6, 8, (d) => (d > 0.74 ? '#a9dcda' : '#1d3f5e'), 0.12);
  piece(p, '#1f4668', (q) => {
    const shard = (x: number, w: number, top: number, foot: number, lean: number): void => { for (let y = top; y <= foot; y++) { const t = (y - top) / (foot - top), half = 0.8 + (w / 2 - 0.8) * t ** 0.8, c = x + lean * (1 - t); for (let i = Math.round(c - half); i < Math.round(c + half); i++) q.px(i, y, i < c - half * 0.4 ? '#ffffff' : i < c + half * 0.25 ? '#d6ecf5' : i < c + half * 0.7 ? '#94c2df' : '#6796c4'); } };
    if (k) { shard(11, 5, 5, 12, 2); shard(6.4, 7, 0, 13, -1.6); } else { shard(4.4, 4.6, 6, 12, -1.6); shard(9.4, 7.4, 1, 13, 1.8); }
  }, false);
  for (let x = 2; x < 15; x++) if (hash(x, k, 807) < 0.75) p.px(x, 13 + (x > 4 && x < 12 ? 1 : 0), FOAM);
  if (f) p.px(1, 12, FOAM);
});

// ---------------------------------------------------------------- things in the towns and on the roads
/** The table of the toll keeper: a till with a slot, a book lying open, dust. */
T.toll_table = (p) => {
  p.rect(1, 14, 15, 2, '#1f1a2448');
  piece(p, INK, (q) => {
    q.rect(1, 6, 14, 4, WOOD.light); q.rect(1, 6, 14, 1, WOOD.hi); q.rect(1, 10, 14, 2, WOOD.dark); q.rect(2, 12, 2, 3, WOOD.deep); q.rect(12, 12, 2, 3, WOOD.deep); q.rect(4, 12, 8, 1, '#3a281c');
    q.rect(2, 3, 5, 4, '#6b6675'); q.rect(2, 2, 5, 2, '#a8a6b4'); q.rect(3, 2, 3, 1, INK); q.rect(6, 4, 1, 3, '#4a4556'); q.px(4, 5, '#e0b040');
  });
  p.poly([8, 7, 10.5, 6, 11, 9, 8.4, 9.6], '#e9e2cc'); p.poly([10.6, 6, 14, 6.6, 13.6, 9.4, 11, 9], '#d3c8a8'); p.rect(11, 6, 1, 3, '#8f7f66');
  for (const [x, y] of [[9, 7], [9, 8], [12, 7], [12, 8]] as const) p.px(x, y, '#7a6a58');
  p.px(8, 5, '#f1c95a'); p.px(8, 6, '#a8842f');
};
/** 2 x 2. A stall from the ground to its awning: posts at the corners, the dark under the cloth, a counter in front. One is still kept; the other was left, and its cloth has torn off one post. The trays on the counters are patches of the map. */
const stall = (old: boolean) => (p: Pix): void => {
  const cloth = old ? ['#a8574c', '#74383a', '#c98474'] : ['#4a6fa5', '#2f456e', '#7fa3cc'], cream = old ? ['#d3c6a4', '#a3957a', '#e6dcc0'] : ['#f4efd0', '#cdbf9c', '#ffffff'];
  p.rect(2, 30, 30, 2, '#1f1a2448');
  p.rect(2, 9, 28, 13, '#241d28');
  if (old) { p.rect(3, 15, 11, 1, '#4f3622'); p.rect(8, 19, 5, 2, '#3a2c33'); } else { p.rect(3, 15, 26, 1, WOOD.dark); for (const [x, c] of [[5, '#c98a3a'], [9, '#7f9450'], [19, '#8a5a48'], [24, '#a8926a']] as const) { p.rect(x, 12, 3, 3, c); p.rect(x, 12, 2, 1, mix(c, '#ffffff', 0.35)); } p.rect(14, 16, 1, 3, '#a8a6b4'); p.rect(12, 18, 5, 1, '#c9c4bc'); }
  piece(p, INK, (q) => {
    for (const x of [1, 29]) { const y = old && x > 9 ? 7 : 3; q.rect(x, y, 2, 28 - y, WOOD.base); q.rect(x, y, 1, 28 - y, WOOD.light); if (y > 3) q.px(x, y, WOOD.hi); }
    // the counter: a top that catches the light, boards below
    q.rect(1, 20, 30, 4, old ? WOOD.base : WOOD.light); q.rect(1, 20, 30, 1, old ? WOOD.light : WOOD.hi); q.rect(1, 23, 30, 1, WOOD.dark);
    for (let x = 1; x < 31; x++) { const b = (x - 1) % 6; q.rect(x, 24, 1, 6, b === 5 ? WOOD.deep : b === 0 ? WOOD.base : mix(WOOD.base, WOOD.dark, hash(Math.floor((x - 1) / 6), old ? 3 : 1, 811) * 0.9)); }
    q.rect(1, 29, 30, 1, WOOD.deep);
  }, false);
  if (old) { p.rect(19, 24, 5, 5, '#241d28'); p.line(19, 28, 23, 26, WOOD.dark); for (const [x, y] of [[5, 21], [9, 22], [26, 21]] as const) p.rect(x, y, 3, 1, WOOD.dark); }
  // the cloth
  piece(p, INK, (q) => {
    for (let x = 0; x < 32; x++) {
      const s = Math.floor(x / 4) % 2 ? cream : cloth, sag = old ? Math.round(x > 17 ? (x - 17) ** 1.35 * 0.17 : Math.sin(x * 0.18) * 0.7) : 0, scallop = x % 4 === 1 || x % 4 === 2 ? 1 : 0;
      const low = 10 + scallop + sag + (old && x > 20 ? [0, 2, 3, 1, 0, 3, 4, 2][x % 8]! : 0);
      for (let y = sag; y <= low; y++) q.px(x, y, y === sag ? s[2]! : y > 7 + sag ? s[1]! : y === 7 + sag ? mix(s[0]!, s[1]!, 0.5) : s[0]!);
    }
    if (old) { q.poly([10, 3, 14, 2, 13, 7, 11, 8], null as unknown as string); q.rect(23, 9, 2, 5, null); }
  }, false);
  if (old) { p.rect(11, 3, 2, 4, '#241d28'); p.px(13, 4, '#241d28'); }
};
cut('stallkept', 2, 2, stall(false)); cut('stallold', 2, 2, stall(true));
/** The part of each counter that holds a tray, one picture for the empty tray and one (`_full`) for the days after the catch comes back: a patch of the map puts them there. */
for (const [id, part, x0] of [['stallkept', 'stallkept_11', 1], ['stallold', 'stallold_01', 4]] as const) for (const full of [false, true]) T[`${id}_tray${full ? '_full' : ''}`] = (p) => {
  T[part]!(p, 0);
  const old = id === 'stallold' && !full;
  piece(p, '#2b1d15', (q) => {
    q.rect(x0, 2, 11, 5, WOOD.dark); q.rect(x0, 2, 11, 1, WOOD.light); q.rect(x0, 2, 1, 5, WOOD.base); q.rect(x0, 6, 11, 2, WOOD.base); q.rect(x0, 6, 11, 1, WOOD.hi);
    if (!full) for (const x of [2, 5, 8]) q.rect(x0 + x, 3, 2, 3, old && x === 5 ? '#1c1518' : '#6b5a48');
  }, false);
  if (full) for (const [k, x] of [1, 4, 7].entries()) { const y = k % 2 ? 3 : 2; p.rect(x0 + x, y, 3, 3, '#75a0cd'); p.rect(x0 + x, y, 2, 1, '#c5e2ec'); p.rect(x0 + x + 1, y + 2, 2, 1, '#4a6fa5'); p.px(x0 + x, y + 1, '#1a2136'); p.px(x0 + x + 2, y, '#e6f4f4'); }
  else p.px(x0 + (old ? 9 : 3), 4, '#a9bcc4');
};
/** A yard gate of planks between two houses, an iron ring in it. */
T.yard_gate = (p) => {
  p.fill(INK);
  for (let x = 1; x < 15; x++) for (let y = 2; y < 15; y++) p.px(x, y, x === 7 || x === 8 ? '#2b1d15' : (x - 1) % 3 === 2 ? WOOD.deep : (x - 1) % 3 === 0 ? WOOD.light : WOOD.base);
  for (const y of [4, 11]) { p.rect(1, y, 14, 2, WOOD.dark); p.rect(1, y, 14, 1, WOOD.base); p.px(2, y, '#a8a6b4'); p.px(13, y, '#a8a6b4'); }
  p.rect(0, 0, 16, 2, '#a89f8e'); p.rect(0, 0, 16, 1, '#d6cebb'); p.rect(1, 2, 14, 1, '#2b1d15');
  p.px(6, 8, '#a8a6b4'); p.px(6, 9, '#726c80'); p.px(9, 8, '#a8a6b4'); p.px(9, 9, '#726c80'); p.rect(0, 15, 16, 1, '#1f1a2490');
};
/** The gutter of the market: a groove in the paving; the wet runs along it to the grating. `gutter_e` is where it turns south. */
const gutter = (end: boolean) => (p: Pix): void => {
  const water = (x: number, y: number): string => ((x * 5 + y * 3) % 13 < 2 ? '#a9cfdc' : '#52798f');
  // the paving round it is damp
  if (end) { spot(p, 5, 9, 7, 3.6, 3, () => '#26344438', 0.2); p.rect(0, 6, 5, 6, '#26344438'); } else { spot(p, 9, 9, 8, 4.6, 8, () => '#26344438', 0.2); for (let y = 0; y < 9; y++) p.rect(6 - (y > 5 ? 1 : 0) + (hash(y >> 1, 2, 812) < 0.4 ? 1 : 0), y, 4, 1, '#26344460'); // (what drips from the counter)
    for (const y of [0, 1, 2, 4, 5, 6]) p.px(7 + (y > 3 ? 1 : 0), y, y % 3 ? '#52798f' : '#a9cfdc'); }
  for (let x = end ? 0 : 6; x < (end ? 10 : 16); x++) { if (end || x > 9 || x < 7) p.px(x, 7, '#4a4645'); p.px(x, 8, '#3b4c5a'); p.px(x, 9, water(x, 9)); if (!end || x < 8) p.px(x, 10, '#aaa496'); }
  if (end) for (let y = 7; y < 16; y++) { if (y > 9) p.px(7, y, '#4a4645'); p.px(8, y, y < 9 ? '#4a4645' : '#3b4c5a'); p.px(9, y, y < 8 ? '#4a4645' : water(9, y)); p.px(10, y, '#aaa496'); }
};
T.gutter = gutter(false); T.gutter_e = gutter(true);
/** Water from the grating, down the face of the rock. */
T.trickle = (p, f) => {
  const pts = [7, 7, 8, 8, 8, 7, 7, 6, 6, 7, 7, 7, 8, 8, 8, 8];
  pts.forEach((x, y) => { p.px(x - 1, y, '#1d2f4490'); p.px(x + 2, y, '#1d2f4490'); p.px(x, y, (y - f + 16) % 4 === 0 ? FOAM : '#8fc4d8'); p.px(x + 1, y, (y - f + 18) % 4 === 0 ? RING : '#5e9fc4'); });
  if (f % 2) p.px(5, 9, RING); else p.px(10, 13, RING);
};
/** Where it runs into the lake: a splash, and a ring that spreads. */
T.trickle_foot = (p, f) => {
  spot(p, 8, 2, 5 + f, 2.4, 4, (d) => (d > 0.72 ? '#c9ebe8c8' : d > 0.45 ? null : '#8fc4d8b0'), 0.06);
  for (const [x, y] of f ? [[6, 0], [7, 1], [8, 0], [9, 1], [10, 0], [5, 2]] as const : [[7, 0], [8, 1], [9, 0], [6, 1], [10, 1], [11, 0]] as const) p.px(x, y, FOAM);
};
/** The spring of the lava on the ledge above its fall: a crack that has filled, a channel to the brink. */
T.lava_well = (p, f) => {
  const half = (y: number): number => (y < 11 ? Math.sqrt(Math.max(0, 1 - ((y - 5.8) / 4.2) ** 2)) * 7 : 0), run = (y: number): number => (y > 6 ? 4.2 + Math.max(0, y - 9) * 0.22 : 0);
  const inside = (x: number, y: number, g: number): boolean => { const w = Math.max(half(y), run(y)) + g; return w > g && Math.abs(x + 0.5 - 8 - Math.sin(y * 0.9) * 0.8) < w; };
  // burnt rock round it, higher on the far side
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (!inside(x, y, 0) && (inside(x, y, 1.6) || inside(x, y + 1, 0) || inside(x, y - 1, 0))) p.px(x, y, inside(x, y + 1, 0) && y < 6 ? '#8a7f92' : x < 7 ? '#2f2833' : '#1c161f');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inside(x, y, 0)) {
    const e = !inside(x - 1, y, 0) || !inside(x + 1, y, 0) || !inside(x, y - 1, 0), n = !inside(x - 2, y, 0) || !inside(x + 2, y, 0) || !inside(x, y - 2, 0);
    p.px(x, y, e ? '#8f3a26' : n ? '#d9823f' : (x + y + f) % 6 === 0 ? '#fbe08a' : y > 9 ? '#fbd070' : '#f1a64e');
  }
  // plates of crust adrift
  for (const [x, y, w] of f ? [[5, 5, 3], [9, 8, 2]] as const : [[5, 4, 3], [9, 7, 2]] as const) { p.rect(x, y, w, 2, '#5e2018'); p.rect(x, y, w, 1, '#8a3a28'); p.rect(x, y + 2, w, 1, '#fbe08a'); }
};
/** What is left of the old road where the sand has taken it: single stones, half sunk in. */
T.road_stones = (p) => {
  for (const [x, y, w, h] of [[10, 2, 5, 3], [4, 6, 4, 3], [11, 9, 4, 3], [6, 12, 3, 2]] as const) {
    p.rect(x, y, w, h, '#8b867c'); p.rect(x, y, w, 1, '#b9b2a1'); p.px(x + w - 1, y, '#a29b8c'); p.rect(x + w - 1, y + 1, 1, h - 1, '#6b665f');
    // sand drifted against the west side
    p.rect(x, y + h - 1, w - 1, 1, '#e6be80'); p.px(x - 1, y + h - 1, '#e6be80'); p.px(x + 1, y + h - 2, '#dbad68'); p.rect(x + 1, y + h, w, 1, '#b98d50');
  }
};
/** The last blades on the east side of a tuft of tall grass. */
T.tuft_edge = (p) => { for (const [x, y, h] of [[0, 5, 3], [1, 8, 2], [2, 6, 2], [0, 11, 3], [3, 10, 2], [1, 13, 2], [4, 13, 1]] as const) for (let i = 0; i < h; i++) p.px(x + (i === h - 1 ? 1 : 0), y - i, i === h - 1 ? '#8db45c' : '#5a964c'); };
/** A pole at the mouth of the pass, and the strips of cloth that the wind has left on it. The upper half stands in the cell above. */
const rags = (p: Pix, f: number, up: number): void => {
  const w = new Pix(16, 32);
  piece(w, '#2b1d15', (q) => { q.rect(3, 3, 2, 28, DRIFT.base); q.rect(3, 3, 1, 28, DRIFT.light); q.rect(4, 12, 1, 6, DRIFT.dark); q.rect(3, 2, 2, 1, DRIFT.hi); });
  const strip = (y0: number, n: number, h: number, c: string, d: string, l: string, ph: number): void => piece(w, '#231d26', (q) => {
    for (let i = 0; i < n; i++) { const t = i / n, y = y0 + Math.round(Math.sin(i * 0.75 + ph + f * 1.7) * (0.4 + t * 1.5) + t * 2), k = Math.max(1, Math.round(h * (1 - t * 0.55))); for (let j = 0; j < k; j++) q.px(5 + i, y + j, j === 0 ? l : (i + f) % 5 > 2 ? d : c); }
    q.rect(2, y0, 4, 2, d);
  }, false);
  strip(15, 8, 2, '#c4693e', '#8a4329', '#ec9c6c', 2); strip(9, 11, 3, '#4f8fb0', '#2f5f7c', '#9fd0de', 1); strip(4, 9, 3, '#e6d9b4', '#b3a27c', '#fbf4dc', 0);
  if (!up) { w.rect(5, 30, 6, 1, '#1f1a2448'); w.px(2, 31, '#1f1a2448'); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x, y + (up ? 0 : 16)); if (c) p.px(x, y, c); }
};
/** The second pole: it leans, one long red rag and the stump of a pale one are left on it. */
const ragsB = (p: Pix, f: number, up: number): void => {
  const w = new Pix(16, 32), px = (y: number): number => 7 - Math.round((31 - y) * 0.13);
  piece(w, '#2b1d15', (q) => { for (let y = 5; y < 31; y++) { const x = px(y); q.px(x, y, DRIFT.light); q.px(x + 1, y, DRIFT.base); } q.px(px(5) + 1, 4, DRIFT.hi); });
  piece(w, '#231d26', (q) => {
    for (let i = 0; i < 9; i++) { const y = 8 + Math.round(i * 0.7 + Math.sin(i * 0.8 + f * 1.8) * 0.9), k = i > 6 ? 1 : i > 3 ? 2 : 3; for (let j = 0; j < k; j++) q.px(px(8) + 2 + i, y + j, j === 0 ? '#ec9c6c' : (i + f) % 4 > 2 ? '#8a4329' : '#c4693e'); }
    q.rect(px(8) - 1, 8, 4, 2, '#8a4329');
    for (let i = 0; i < 3; i++) q.rect(px(15) + 2 + i, 15 + i, 1, 3 - i, i ? '#b3a27c' : '#e6d9b4');
    q.rect(px(15) - 1, 15, 4, 2, '#b3a27c');
  }, false);
  if (!up) { w.rect(8, 30, 6, 1, '#1f1a2448'); w.px(5, 31, '#1f1a2448'); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x, y + (up ? 0 : 16)); if (c) p.px(x, y, c); }
};
T.rag_pole_b = (p, f) => ragsB(p, f, 0); T.rag_top_b = (p, f) => ragsB(p, f, 1);
T.rag_pole = (p, f) => rags(p, f, 0); T.rag_top = (p, f) => rags(p, f, 1);
/** Flat stones piled up by those who jumped here: one pile to either side of the place. */
prop('cairn', 2, (p, _f, v = 0) => {
  const k = v & 1;
  p.rect(3, 14, 12, 1, '#00000058'); p.rect(5, 15, 9, 1, '#00000030');
  const lay = k ? [[8, 12.4, 5.6, 2.6], [7.4, 9, 4.4, 2.2], [8.4, 6, 3, 1.9], [7.6, 3.4, 1.9, 1.4]] : [[7.6, 12.4, 5.8, 2.6], [8.4, 9, 4, 2.2], [7.4, 6.2, 3.2, 1.8]];
  lay.forEach(([x, y, rx, ry], i) => piece(p, '#120d14', (q) => crag(q, i % 2 ? GREY : { ...GREY, base: '#8b8380', light: '#aea59b', dark: '#69626a' }, x!, y!, rx!, ry!, i * 5 + k), false));
}, { pick: (_at, _x, y) => (y % 9 < 4 ? 0 : 1) });
/** The basket of the ridge lift, on its hook. */
T.lift_basket = (p) => {
  p.rect(7, 0, 2, 2, '#c9c4bc'); p.px(8, 1, '#5e5c6a'); p.rect(7, 2, 3, 2, '#726c80'); p.px(7, 2, '#c9c4bc');
  p.line(7, 4, 2, 8, '#d9c697'); p.line(9, 4, 14, 8, '#9c8558');
  piece(p, '#150f1f', (q) => {
    q.rect(2, 7, 13, 2, '#e0bf86'); q.rect(2, 8, 13, 1, '#8a6a40');
    for (let y = 9; y < 14; y++) for (let x = 2 + (y > 12 ? 1 : 0); x < 15 - (y > 12 ? 1 : 0); x++) q.px(x, y, ((x >> 1) + y) & 1 ? (x < 8 ? '#cf9f63' : '#b58a5a') : x < 11 ? '#8f6a42' : '#6b4a2f');
    q.rect(4, 6, 3, 1, '#8b8890'); q.rect(9, 5, 3, 2, '#a7a1b2'); q.px(10, 5, '#d6d3d6');
  }, false);
};
/** Shutters closed over a window of the town: nobody is at home. `_w` for a window that has moved in from the corner of the house. */
const shutters = (dx: number) => (p: Pix): void => {
  p.rect(3 + dx, 3, 10, 10, '#3a3642'); p.rect(3 + dx, 3, 10, 1, '#d6cbb2');
  for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) p.px(x + dx, y, x === 7 ? '#2b2530' : y % 2 ? '#4a5f74' : x === 4 || x === 8 ? '#9fb4c0' : '#728b9c');
  p.px(6 + dx, 8, '#c9c4bc');
  // a slat has gone
  p.rect(9 + dx, 8, 2, 1, '#1d2430'); p.px(10 + dx, 9, '#1d2430');
};
T.shutters = shutters(0); T.shutters_w = shutters(-2);
