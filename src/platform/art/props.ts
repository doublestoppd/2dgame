// Small things that stand or lie on the ground: stones, logs, bales, bushes,
// heaps, prints, nets. Each has several looks. The renderer asks `propLook`
// which one belongs at a cell: the look itself never repeats on the next cell,
// long things (logs, hedges, wood piles, washing lines) join up with their
// neighbours, and some follow the ground (cinders on ash, snow on a rock).
//
// A look is one number: bits 0-3 the drawing, bits 6-9 which neighbours are
// the same thing, bits 10-12 the kind of ground, bit 13 "lies over something".

import type { GameMap, LayerName } from '../../core/mapFormat';
import { Pix, darken, hash, mix } from './draw';
import { TILE_PAINTERS as T, TILE_VARIANTS, type TilePainter } from './tiles';

const INK = '#231d26';
export const JL = 64, JR = 128, JU = 256, JD = 512, OVER = 8192;
/** Kinds of ground a small thing may answer to. */
export const ON = { green: 0, snow: 1, ash: 2, sand: 3, water: 4, deep: 5, marsh: 6, rock: 7 } as const;
export const G = (v: number): number => (v >> 10) & 7;
const GROUND: Record<string, number> = {
  snow: 1, snow_path: 1, ice: 1, thaw: 1, ash: 2, obsidian: 2, sand: 3, dune: 3, water: 4, shallows: 4, current: 4, blackwater: 4,
  pit: 5, void: 5, lava: 5, marsh: 6, marsh_grass: 6, quagmire: 6, highland: 7, cobble: 7, stone_floor: 7, dock_floor: 7,
};
export interface Rule { looks: number; near?: RegExp; wild?: boolean; joins?: string; axes?: 'h' | 'v' | 'hv'; pick?: (at: (dx: number, dy: number) => string | null, tx: number, ty: number) => number }
const RULES = new Map<string, Rule & { set: ReadonlySet<string> }>();
export function prop(id: string, looks: number, paint: TilePainter, o: Omit<Rule, 'looks'> = {}): void {
  T[id] = paint;
  delete TILE_VARIANTS[id];
  RULES.set(id, { looks, ...o, set: new Set((o.joins ?? id).split(' ')) });
}
/** The look of a small thing at this cell, or -1 when the id is none of ours. */
export function propLook(id: string, map: GameMap, layer: LayerName, tx: number, ty: number): number {
  const r = RULES.get(id);
  if (!r || (r.wild && map.kind !== 'overworld')) return -1;
  const w = map.width, cells = map.layers[layer], ground = map.layers.ground, pal = map.palette;
  const at = (dx: number, dy: number): string | null => {
    const x = tx + dx, y = ty + dy;
    if (x < 0 || y < 0 || x >= w || y >= map.height) return null;
    const n = cells[y * w + x];
    return n ? (pal[n - 1] ?? null) : null;
  };
  // the board of black and white: neighbours draw from different halves
  const half = Math.ceil(r.looks / 2), black = (tx + ty) & 1, h = hash(tx, ty, 917);
  let v = r.looks < 2 ? 0 : black ? half + Math.floor(h * (r.looks - half)) : Math.floor(h * half);
  if (r.pick) v = r.pick(at, tx, ty) & 15;
  if (r.axes) {
    const same = (dx: number, dy: number): boolean => { const n = at(dx, dy); return n !== null && r.set.has(n); };
    if (r.axes !== 'v') v |= (same(-1, 0) ? JL : 0) | (same(1, 0) ? JR : 0);
    if (r.axes !== 'h') v |= (same(0, -1) ? JU : 0) | (same(0, 1) ? JD : 0);
  }
  // bit 3: ground of this kind lies within three steps
  if (r.near) for (let y = Math.max(0, ty - 3); y <= Math.min(map.height - 1, ty + 3) && !(v & 8); y++) for (let x = Math.max(0, tx - 3); x <= Math.min(w - 1, tx + 3); x++) {
    const n = ground[y * w + x];
    if (n && r.near.test(pal[n - 1] ?? '')) { v |= 8; break; }
  }
  const g = ground[ty * w + tx];
  const on = g ? (pal[g - 1] ?? '') : '';
  v |= (GROUND[on] ?? (/_floor2?$/.test(on) ? ON.rock : 0)) << 10;
  return layer === 'foreground' ? v | OVER : v;
}

// ---------------------------------------------------------------- brushes
export interface Tone { deep: string; dark: string; base: string; light: string; hi: string }
export const GREY: Tone = { deep: '#55534f', dark: '#747067', base: '#99958b', light: '#b8b2a2', hi: '#d9d2bd' };
export const COLD: Tone = { deep: '#4d566b', dark: '#687186', base: '#8b93a3', light: '#aab4c4', hi: '#d0dae4' };
export const CINDER: Tone = { deep: '#221f29', dark: '#332d39', base: '#463f4c', light: '#5e5666', hi: '#7a7184' };
export const MOSSY: Tone = { deep: '#4a4f48', dark: '#676a5e', base: '#8a8a7c', light: '#a9aa98', hi: '#c9c8b0' };
export const BARK: Tone = { deep: '#3f2c20', dark: '#553c28', base: '#7a5a3c', light: '#9c7650', hi: '#bd9868' };
export const WOOD: Tone = { deep: '#4f3622', dark: '#6b4a2f', base: '#8f6a42', light: '#b58a5a', hi: '#d9b684' };
export const DRIFT: Tone = { deep: '#6d6353', dark: '#8a7f6c', base: '#a89c86', light: '#c6bba4', hi: '#e2dac6' };
const STRAW: Tone = { deep: '#7a5f30', dark: '#a08243', base: '#c4a35c', light: '#d9bd78', hi: '#ead79c' };
const BONE: Tone = { deep: '#8a7f6a', dark: '#b3a689', base: '#d6cbb0', light: '#ebe2ca', hi: '#f8f2e0' };
const SNOW = { deep: '#a6c8db', dark: '#c0dae6', base: '#dbeaf0', light: '#eef6f7', hi: '#ffffff' } satisfies Tone;
const SHADE = 'rgba(21,15,31,0.30)', SHADE2 = 'rgba(21,15,31,0.16)';

/** Paints on a sheet of its own, gives it a dark rim and lays it down. A thing that stands on the ground (`foot`) has shade there instead of a line. */
export function piece(p: Pix, rim: string | null, paint: (q: Pix) => void, foot = true): void {
  const q = new Pix(p.w, p.h);
  paint(q);
  const body = q.d.slice(), was = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < q.w && y < q.h && body[y * q.w + x] != null;
  if (rim) q.outline(rim);
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) {
    const c = q.get(x, y);
    if (c == null) continue;
    if (foot && !was(x, y) && was(x, y - 1) && !was(x - 1, y) && !was(x + 1, y)) { p.px(x, y, SHADE); continue; }
    p.px(x, y, c);
  }
}
/** A closed, uneven spot of ground: `tone(d, x, y)` gets 0 in the middle and 1 on the rim. */
export function spot(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number, tone: (d: number, x: number, y: number) => string | null, rough = 0.16): void {
  const a = hash(seed, 1, 5) * 6.28, b = hash(seed, 2, 5) * 6.28, c = hash(seed, 3, 5) * 6.28;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, t = Math.atan2(ny, nx);
    const d = Math.hypot(nx, ny) / (1 + rough * (Math.sin(2 * t + a) * 0.6 + Math.sin(3 * t + b) * 0.7 + Math.sin(5 * t + c) * 0.4));
    if (d <= 1) { const k = tone(d, x, y); if (k) p.px(x, y, k); }
  }
}
/** A stone with a broken outline and three clear planes: lit top, front, shaded right side. */
export function crag(p: Pix, s: Tone, cx: number, cy: number, rx: number, ry: number, seed: number, crack = false): void {
  const pts: number[] = [], n = rx < 3 ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.25 + (hash(i, seed, 81) - 0.5) * 0.45) / n) * Math.PI * 2, k = 0.9 + hash(i, seed, 82) * 0.18;
    pts.push(cx + Math.cos(a) * k * rx * 1.08, Math.min(cy + ry * 0.92, cy + Math.sin(a) * k * ry * 1.08));
  }
  const q = new Pix(p.w, p.h);
  q.poly(pts, s.base);
  // three planes meet in one corner of the stone: the top dips towards it
  const kx = cx + rx * (0.05 + hash(seed, 3, 83) * 0.35), ky = cy - ry * (hash(seed, 1, 83) * 0.25 - 0.08), l = 0.16 + hash(seed, 2, 83) * 0.3, r = 0.45 + hash(seed, 4, 83) * 0.35;
  const edgeAt = (x: number): number => (x < kx ? ky - (kx - x) * l : ky - (x - kx) * r);
  q.map((x, y) => {
    const edge = edgeAt(x + 0.5), bottom = q.get(x, y + 1) == null;
    if (y < edge - 0.5) return (q.get(x, y - 1) == null || q.get(x - 1, y) == null) && x < cx + rx * 0.35 ? s.hi : s.light;
    if (x > kx + (y - ky) * 0.18) return bottom ? s.deep : s.dark;
    return bottom ? s.dark : s.base;
  });
  const ridge = edgeAt(cx - rx * 0.25);
  if (crack) {
    const x0 = Math.round(cx - rx * 0.25), y0 = Math.round(ridge + 1);
    q.px(x0, y0, s.dark); q.px(x0, y0 + 1, s.deep); q.px(x0 + 1, y0 + 2, s.dark);
  }
  for (let i = 0; i < q.d.length; i++) if (q.d[i] != null) p.d[i] = q.d[i]!;
}
/** A round stick through points [x, y, ...], lit from the top left. */
export function stick(p: Pix, pts: readonly number[], r0: number, r1: number, s: Tone): void {
  const n = pts.length / 2 - 1;
  for (let i = 0; i < n; i++) {
    const x0 = pts[i * 2]!, y0 = pts[i * 2 + 1]!, x1 = pts[i * 2 + 2]!, y1 = pts[i * 2 + 3]!;
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1, flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, w = Math.max(1, Math.round((r0 + (r1 - r0) * ((i + t) / n)) * 2)), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (let j = 0; j < w; j++) {
        const c = w === 1 ? s.base : j === 0 ? s.light : j === w - 1 ? s.dark : s.base;
        if (flat) p.px(Math.round(x), Math.round(y - w / 2) + j, c); else p.px(Math.round(x - w / 2) + j, Math.round(y), c);
      }
    }
  }
}
/** Snow that lies on whatever is painted: everything seen from above, a soft lower edge. */
function snowed(q: Pix, line: (x: number) => number): void {
  const top = Array.from({ length: q.w }, (_, x) => { let y = 0; while (y < q.h && q.get(x, y) == null) y++; return y; });
  for (let x = 0; x < q.w; x++) {
    const d = Math.round(line(x)), y0 = top[x]!;
    if (y0 >= q.h) continue;
    for (let y = y0; y < y0 + d; y++) if (q.get(x, y) != null) q.px(x, y, y === y0 ? SNOW.hi : y === y0 + d - 1 && d > 1 ? SNOW.dark : SNOW.light);
  }
}
/** A low drift against the foot of a thing standing in snow or sand. */
function banked(p: Pix, x0: number, x1: number, h: number, s: Tone, seed: number): void {
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0 + 0.5) / (x1 - x0 + 1), d = Math.round(Math.sin(t * Math.PI) ** 0.6 * h + (hash(x >> 1, seed, 87) - 0.5) * 1.2);
    for (let k = 0; k < d; k++) p.px(x, 15 - k, k === d - 1 ? s.hi : t > 0.7 ? s.base : s.light);
  }
}

// ---------------------------------------------------------------- stones
/** Boulders on black ground: lighter than what they lie on. */
const SLAG: Tone = { deep: '#2a2631', dark: '#443e4d', base: '#645c6d', light: '#8b8293', hi: '#b8aebd' };
const BROWN: Tone = { deep: '#7a4f30', dark: '#96653c', base: '#b47c48', light: '#cc985c', hi: '#e6bc80' };
type Lay = readonly (readonly [number, number, number, number, number])[];
const SMALL: readonly Lay[] = [
  [[8, 10.5, 5.6, 4.6, 3]],
  [[9.6, 10, 4.8, 5, 11], [3.8, 13, 2.8, 2.4, 6]],
  [[8, 12, 6.8, 3, 21]],
  [[6.4, 9.4, 4.4, 5.6, 14], [12, 12.8, 2.8, 2.6, 8]],
];
const BIG: readonly Lay[] = [
  [[8, 8.6, 6.8, 6.8, 5]],
  [[9.2, 8, 5.8, 7, 12], [3.4, 12.4, 2.8, 2.8, 4]],
  [[7, 9, 6, 6.4, 19], [13, 13, 2.4, 2.2, 23]],
  [[8, 9.6, 7, 5.6, 33]],
];
const stones = (lay: Lay, s: Tone, over?: (q: Pix) => void) => (p: Pix): void => {
  for (const [x, y, rx, ry, k] of [...lay].reverse()) piece(p, darken(s.deep, 0.45), (q) => { crag(q, s, x, y, rx, ry, k, rx > 4); over?.(q); });
};
const byGround = (v: number): Tone => [GREY, COLD, CINDER, GREY, GREY, CINDER, MOSSY, GREY][G(v)]!;
prop('rock', 4, (p, _f, v = 0) => stones(SMALL[v & 3]!, byGround(v))(p));
prop('boulder', 4, (p, _f, v = 0) => {
  stones(BIG[v & 3]!, G(v) === ON.sand ? BROWN : G(v) === ON.ash ? SLAG : byGround(v))(p);
  if (G(v) === ON.sand) banked(p, 1, 14, 2, { ...STRAW, hi: '#f1d69b', light: '#e6c283', base: '#d9ac66' }, v & 3);
  else if (G(v) === ON.green || G(v) === ON.marsh) for (const x of [[1, 13], [0, 14], [2, 15], [1, 14]][v & 3]!) { p.px(x, 14, '#6fa857'); p.px(x, 13, '#9ccf7a'); p.px(x + 1, 15, '#4f8f4a'); }
});
prop('moss_rock', 4, (p, _f, v = 0) => stones(SMALL[v & 3]!, MOSSY, (q) => q.map((x, y, c) => {
  if (c !== MOSSY.light && c !== MOSSY.hi && !(c === MOSSY.base && q.get(x, y - 1) === MOSSY.light && x % 5 < 3)) return undefined;
  return hash(x >> 1, y, 222 + (v & 3)) < 0.62 ? (q.get(x, y - 1) == null || q.get(x - 1, y) == null ? '#9ccf7a' : c === MOSSY.base ? '#4a7845' : '#6fa857') : undefined;
}))(p));
prop('snow_rock', 4, (p, _f, v = 0) => {
  stones(SMALL[v & 3]!, COLD, (q) => snowed(q, (x) => 2.6 + Math.sin(x * 0.8 + v) * 1.1))(p);
  const [a, b, h] = [[1, 14, 2.6], [0, 14, 2.4], [0, 15, 2], [1, 15, 2.6]][v & 3]!;
  banked(p, a!, b!, h!, SNOW, v & 3);
});
prop('lava_rock', 4, (p, _f, v = 0) => {
  stones(SMALL[v & 3]!, CINDER)(p);
  const path = [[4, 11, 6, 12, 7, 11, 9, 13], [8, 6, 8, 8, 9, 10, 8, 12], [3, 12, 5, 13, 7, 12, 8, 13], [6, 5, 5, 8, 7, 10, 6, 12]][v & 3]!;
  for (let i = 0; i + 3 < path.length; i += 2) p.line(path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!, i === 2 ? '#f1a64e' : '#c4693e');
  p.px(path[2]!, path[3]!, '#fbe08a');
});

/** Little loose stones, sunk a little; `s` is the kind of stone. */
function grit(p: Pix, list: readonly (readonly [number, number, number])[], s: Tone): void {
  for (const [x, y, w] of list) {
    p.rect(x, y, w, w > 2 ? 3 : 2, s.base); p.rect(x, y, w - 1, 1, s.hi); p.px(x, y + 1, s.light);
    if (w > 2) { p.px(x, y + 2, s.dark); p.px(x + w - 1, y, s.light); p.px(x + 3, y, null); }
    p.px(x + w - 1, y + 1, s.dark); if (w > 2) p.rect(x + 1, y + 2, w - 1, 1, s.dark);
    for (let i = 1; i <= w; i++) if (p.get(x + i, y + (w > 2 ? 3 : 2)) == null) p.px(x + i, y + (w > 2 ? 3 : 2), SHADE);
    if (p.get(x + w, y + 1) == null) p.px(x + w, y + 1, SHADE);
  }
}
const GRIT = [
  [[4, 8, 4], [10, 5, 2], [9, 11, 3]], [[9, 6, 3], [3, 11, 2], [6, 4, 2]], [[5, 7, 4], [10, 6, 2], [10, 10, 3]], [[8, 10, 3], [12, 8, 2]],
] as const;
const SANDY: Tone = { deep: '#8a5c38', dark: '#a87546', base: '#c4925c', light: '#dcb27c', hi: '#f0d3a0' };
prop('pebbles', 4, (p, _f, v = 0) => {
  if (G(v) === ON.deep) {
    // steps over nothing: dust that hangs where somebody trod, still warm
    for (const [x, y] of (v & 1 ? [[3, 9], [9, 3]] : [[9, 10], [4, 3]]) as [number, number][]) { p.rect(x - 1, y - 1, 5, 7, '#ffc86a26'); p.rect(x, y, 3, 3, '#ffe9b0c0'); p.px(x + (x > 6 ? 0 : 2), y, null); p.rect(x, y + 4, 2, 1, '#ffe9b0c0'); p.px(x + 1, y + 1, '#ffffff'); }
    return;
  }
  const g = G(v), s = g === ON.sand ? SANDY : g === ON.ash ? { ...CINDER, base: '#2f2934', dark: '#211d27', light: '#4a4250', hi: '#8f8294' } : g === ON.snow ? COLD : GREY;
  grit(p, GRIT[v & 3]!, s);
  if (g === ON.ash) p.px([5, 9, 11, 8][v & 3]!, [9, 7, 11, 10][v & 3]!, '#a8553a');
});
/** Rubble out of a wall: pieces of every size. */
prop('floor_rubble', 3, (p, _f, v = 0) => {
  const s = byGround(v), big = ([[[5, 10, 3.6, 3, 7], [11.4, 6.6, 2.8, 2.4, 9]], [[10, 10, 4, 3.4, 13], [4, 6, 2.4, 2, 15]], [[6, 6, 3.2, 2.6, 17], [11, 11.6, 3, 2.4, 19]]] as const)[v % 4 % 3]!;
  for (const [x, y, rx, ry, k] of big) piece(p, darken(s.deep, 0.35), (q) => crag(q, s, x, y, rx, ry, k));
  grit(p, ([[[11, 11, 2], [2, 4, 2]], [[3, 11, 3], [11, 3, 2]], [[2, 11, 2], [12, 5, 2]]] as const)[v % 4 % 3]!, s);
});

// ---------------------------------------------------------------- heaps and stains
prop('ash_pile', 4, (p, _f, v = 0) => {
  const k = v & 3, green = G(v) === ON.green;
  const c = green ? ['#6d6a6c', '#8f8c8c', '#b5b1ab'] : ['#565060', '#756e7e', '#a29bab'];
  // dust that thins out round the heap, then the heap, lit from the left
  spot(p, 8, 11, 7.4, 3.8, 31 + k, (d, x, y) => (d > 0.72 ? (hash(x >> 1, y, 41 + k) < 0.5 ? null : green ? '#6d6a6c66' : '#7a738466') : c[0]!), 0.3);
  const [cx, w, h] = [[7.5, 5, 5], [8.5, 4, 3.6], [6.5, 4.4, 4.4], [9, 5, 4]][k]!;
  for (let x = 2; x < 15; x++) {
    const t = (x + 0.5 - cx!) / w!; if (Math.abs(t) >= 1) continue;
    const top = 12.5 - h! * (1 - Math.abs(t) ** 1.9) - hash(x >> 1, k, 43) * 0.8;
    for (let y = Math.round(top); y <= 12; y++) p.px(x, y, t < 0.1 - (y - top) * 0.02 ? (y < top + 1.6 ? c[2]! : c[1]!) : y < top + 1 ? c[1]! : c[0]!);
  }
  const ink = green ? '#3d3a3e' : '#2f2a35';
  for (const [x, y] of [[[4, 13], [11, 12], [13, 10]], [[5, 11], [12, 13], [3, 13]], [[9, 13], [2, 12], [12, 11]], [[5, 13], [13, 13], [9, 10]]][k]!) p.px(x!, y!, ink);
  if (!green) p.px([8, 9, 6, 10][k]!, [11, 11, 12, 11][k]!, '#d07a48');
});
prop('floor_scorch', 3, (p, _f, v = 0) => {
  // burnt ground: separate marks run together where they touch
  const k = v & 15, arms = [(v & JL) ? [-8, 0] : null, (v & JR) ? [8, 0] : null, (v & JU) ? [0, -8] : null, (v & JD) ? [0, 8] : null];
  const ph = [0.4, 2.1, 4.2][k % 3]!;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const px = x + 0.5 - 8, py = y + 0.5 - 8, t = Math.atan2(py, px);
    let d = Math.hypot(px / 6.6, py / 5.4) / (1 + 0.13 * Math.sin(3 * t + ph) + 0.09 * Math.sin(5 * t + ph * 2));
    for (const a of arms) if (a) {
      const u = Math.max(0, Math.min(8, px * a[0]! / 8 + py * a[1]! / 8)), w = a[0] ? 5.2 : 6;
      d = Math.min(d, Math.hypot(px - a[0]! * u / 8, py - a[1]! * u / 8) / w);
    }
    if (d > 1) continue;
    p.px(x, y, (d + (hash(x, y, 237) - 0.5) * 0.16) < 0.45 ? '#241c20b8' : d < 0.75 ? '#2a212490' : '#35292a48');
  }
  for (const [x, y, c] of [[[6, 7, '#6a6470'], [9, 9, '#4a4450'], [7, 10, '#b0603c']], [[9, 6, '#6a6470'], [6, 9, '#4a4450'], [10, 9, '#6a6470']], [[7, 6, '#4a4450'], [5, 8, '#6a6470'], [10, 8, '#8a4a34']]][k % 3]! as [number, number, string][]) { p.px(x, y, c); p.px(x + 1, y, darken(c, 0.35)); }
}, { axes: 'hv' });
/** Water that stands in a hollow: a dark near edge at the top, flat water, a level gleam. */
export function pool(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number, rim: string, wet: string, sky: string, dark: string): void {
  spot(p, cx, cy, rx + 1.3, ry + 1.1, seed, () => rim);
  spot(p, cx, cy, rx, ry, seed, (_d, x, y) => (p.get(x, y - 1) === rim ? dark : wet));
  for (const [dx, dy, w] of [[-0.45, -0.1, 0.62], [0.05, 0.42, 0.42]] as const) {
    const y = Math.round(cy + ry * dy), n = Math.round(rx * w * 1.3);
    for (let i = 0; i < n; i++) { const x = Math.round(cx + rx * dx + i); if (p.get(x, y) === wet) p.px(x, y, i === 0 || i === n - 1 ? mix(wet, sky, 0.5) : sky); }
  }
}
/** One boot in snow: sole and heel pressed in, the far edge lit. */
function bootprint(p: Pix, x: number, y: number, left: boolean): void {
  const d = '#9dbcd2', dd = '#7fa3c0', l = '#ffffff';
  p.rect(x, y, 4, 5, d); p.rect(x, y, 4, 1, dd); p.rect(x, y, 1, 4, dd); p.px(left ? x + 3 : x, y, null); p.rect(x + 1, y + 5, 2, 1, '#c9dce6'); p.rect(x, y + 6, 3, 3, d); p.rect(x, y + 6, 3, 1, dd); p.rect(x + 4, y + 1, 1, 4, l); p.rect(x, y + 9, 3, 1, l); p.px(x + 3, y + 7, l); p.px(x + 3, y + 5, l);
}
prop('puddle', 4, (p, _f, v = 0) => {
  // on the snow of the last climb nothing is wet: these are the prints of somebody who went before
  if (G(v) === ON.snow) { bootprint(p, 6, 3, (v & 1) === 0); return; }
  const k = v & 3, q = new Pix(16, 16);
  const rim = [ '#6d7a4c', '#9fc0d2', '#2f2a35', '#b98a50', '#3f7ea8', '#2a2630', '#4a5f4a', '#6e6a63'][G(v)]!;
  const lay = [[[8, 8.6, 6, 3.4]], [[6.6, 8, 4.6, 3], [11.6, 11.4, 2.4, 1.5]], [[8.6, 9.4, 5.4, 4]], [[7, 6.4, 3.4, 2], [9.4, 10.4, 4.8, 2.5]]][k]!;
  for (const [x, y, rx, ry] of lay) pool(q, x!, y!, rx!, ry!, 51 + k + Math.round(x!), rim, '#5e9fc4', '#cbe9f0', '#3f7ba3');
  q.d.forEach((c, i) => { if (c) p.d[i] = c; });
});
prop('mud_puddle', 3, (p, _f, v = 0) => {
  const k = v % 4 % 3;
  if (G(v) === ON.water) {
    // a bank of mud that the stream has left: it lies along the current and barely clears the water
    spot(p, 8, 8.6, 7.6, 3.6, 61 + k, (d, _x, y) => (d > 0.86 ? '#a9dcda' : d > 0.7 ? '#5f5340' : y < 7 ? '#a08a64' : '#7f6b4c'), 0.12);
    p.rect(5, 7, 4, 1, '#b8a278'); p.px(10, 9, '#5f5340'); p.px(11, 9, '#5f5340');
    return;
  }
  const lay = [[[8, 8.6, 6, 3.4]], [[6.4, 7.6, 4.4, 2.6], [11, 11.6, 3, 1.7]], [[8.4, 9, 5, 4]]][k]!;
  for (const [x, y, rx, ry] of lay) pool(p, x!, y!, rx!, ry!, 71 + k, '#7a6244', '#5a4836', '#a9b5a8', '#3f3126');
  // trodden rim
  for (const [x, y] of [[[2, 5], [13, 12]], [[11, 6], [4, 12]], [[13, 5], [2, 12]]][k]!) { p.px(x!, y!, '#7a6244'); p.px(x! + 1, y!, '#8f7752'); }
});
prop('floor_sand_drift', 4, (p, _f, v = 0) => {
  const k = v & 3, s = { deep: '#c0965a', dark: '#d2a968', base: '#dfba7a', light: '#ecce94', hi: '#f8e6bc' };
  if (v & OVER) {
    // it has buried the foot of whatever stands here: widest at the ground
    for (let x = 0; x < 16; x++) {
      const t = (x + 0.5) / 16, top = 15 - Math.round(Math.sin(t * Math.PI) ** 0.7 * [8, 6, 7, 5.4][k]! * (1 + 0.22 * Math.sin(x * 0.8 + k * 2)));
      for (let y = Math.max(5, top); y < 16; y++) p.px(x, y, y === top ? s.hi : y < top + 3 && x < 10 ? s.light : x > 11 && y > top + 1 ? s.dark : s.base);
    }
    for (let i = 0; i < 4; i++) p.px(4 + i + k, 12 + (i >> 1), s.dark);
    return;
  }
  // blown in from the left: a blunt shoulder, a crest, a tail that thins out down the wind
  const [y0, len, h] = [[11, 15, 4.4], [9, 12, 3.4], [12, 14, 3.6], [10, 15, 5]][k]!;
  for (let x = 0; x < len!; x++) {
    const t = (x + 0.5) / len!, up = h! * (t < 0.3 ? Math.sin((t / 0.3) * Math.PI / 2) : Math.cos(((t - 0.3) / 0.7) * Math.PI / 2)), low = up * 0.55;
    const a = Math.round(y0! - up), b = Math.round(y0! + low);
    for (let y = a; y <= b; y++) p.px(x + (16 - len! >> 1), y, y === a ? (t < 0.75 ? s.hi : s.light) : y >= b ? (t < 0.8 ? '#a8703a55' : '#a8703a2e') : t < 0.45 && y < y0! ? s.light : t > 0.75 ? '#dfba7ab0' : s.base);
  }
});
prop('snow_drift', 4, (p, _f, v = 0) => {
  const k = v & 3, g = G(v);
  if (v & OVER) {
    // it lies along the top of a wall and hangs over the edge in places
    for (let x = 0; x < 16; x++) { const d = 4 + Math.round(1.6 * Math.sin((x + k * 4) * Math.PI / 8) + 0.8 * Math.sin((x + k * 3) * Math.PI / 4)); p.rect(x, 0, 1, d, SNOW.light); p.px(x, 0, SNOW.hi); p.px(x, d - 1, SNOW.dark); p.px(x, d, '#5c7a9a66'); }
    return;
  }
  if (g !== ON.snow) {
    // what is left of it: thin patches with a wet dark edge
    const wet = g === ON.rock ? '#4f4b48' : '#4c6b45';
    for (const [x, y, rx, ry] of [[[6, 6.4, 4.6, 2.6], [11.6, 11.6, 3, 1.8]], [[9, 9, 5.8, 3.4]], [[5, 10, 3.6, 2.4], [11, 5.4, 3.4, 1.8]], [[7.6, 7.6, 5, 3.8], [13, 13, 1.8, 1.2]]][k]!) {
      const seed = 91 + k + x!;
      spot(p, x!, y! + 0.7, rx! + 1, ry! + 0.9, seed, () => wet, 0.24);
      spot(p, x!, y!, rx!, ry!, seed, (d, _x, yy) => (d > 0.72 && yy > y! ? SNOW.dark : yy < y! - ry! * 0.3 ? SNOW.hi : SNOW.light), 0.24);
    }
    return;
  }
  // a soft mound: no outline, it runs out into the ground on every side
  for (const [cx, w, y0, h] of [[[7, 7, 12, 5.4]], [[5.6, 5.4, 9, 4], [11, 4.8, 13, 3.4]], [[9, 6.6, 11, 4]], [[4.6, 4.4, 12.6, 3], [10.4, 5.4, 10, 5]]][k]!)
    for (let x = Math.floor(cx! - w!); x <= cx! + w!; x++) {
      const t = (x + 0.5 - cx!) / w!; if (Math.abs(t) >= 1) continue;
      const up = Math.round(h! * (1 - t * t) ** 0.8), low = Math.round(h! * 0.34 * Math.cos(t * Math.PI / 2));
      for (let y = Math.round(y0!) - up; y <= Math.round(y0!) + low; y++) {
        const u = (y - y0! + up) / (up + low + 1);
        p.px(x, y, u < 0.32 && t < 0.4 ? SNOW.hi : t < 0.15 - u * 0.2 ? SNOW.light : t < 0.55 && u < 0.75 ? '#d6e7ef' : '#c2dae7');
      }
    }
});

// ---------------------------------------------------------------- wood
const SCAR = '#ead0a2';
prop('fallen_log', 3, (p, _f, v = 0) => {
  const l = !(v & JL), r = !(v & JR), k = v % 4 % 3, snow = G(v) === ON.snow;
  piece(p, '#2b1d15', (q) => {
    // the trunk: thicker at the butt, lit along its back
    for (let x = l ? 2 : 0; x < (r ? 14 : 16); x++) {
      const y0 = 6 + (r && x > 10 ? 1 : 0) + (hash(x >> 2, k, 301) < 0.25 ? 1 : 0), y1 = 12;
      for (let y = y0; y <= y1; y++) {
        const u = (y - y0) / (y1 - y0), groove = hash((x + k * 5) >> 2, y, 302) < 0.24;
        q.px(x, y, u < 0.12 ? BARK.hi : u < 0.38 ? (groove ? BARK.base : BARK.light) : u < 0.72 ? (groove ? BARK.dark : BARK.base) : groove ? BARK.deep : BARK.dark);
      }
    }
    if (l) { q.ell(2.6, 9.5, 2.3, 3.6, BARK.deep); q.ell(2.5, 9.4, 1.7, 2.9, SCAR); q.ell(2.6, 9.6, 1, 1.8, '#c99f68'); q.px(2, 9, BARK.base); }
    if (r) { q.px(14, 8, BARK.light); q.px(14, 10, BARK.base); q.px(14, 11, BARK.dark); q.px(13, 7, BARK.hi); q.px(13, 12, null); }
    // one broken bough or a knot, never on every piece
    if (k === 1 && !snow) { q.line(9, 6, 11, 3, BARK.base); q.line(10, 6, 12, 4, BARK.dark); q.px(12, 3, BARK.light); }
    if (k === 2) { q.ell(8.5, 9, 1.8, 1.4, BARK.deep); q.px(8, 9, BARK.light); }
    if (!snow && k !== 1) for (const x of [6, 7, 8, 10]) { q.px(x + k, 6, '#6fa857'); if (x < 9) q.px(x + k, 7, '#4a7845'); }
    if (snow) snowed(q, (x) => (l && x < 4 ? 1 : 2.6 + Math.sin((x + k * 5) * 0.8)));
  });
  if (snow) banked(p, l ? 1 : 0, r ? 14 : 15, l || r ? 2.6 : 2, SNOW, k);
  else if (k === 0) { p.px(11, 13, '#6fa857'); p.px(12, 12, '#9ccf7a'); }
}, { axes: 'h' });
prop('woodpile', 2, (p, _f, v = 0) => {
  // split wood between two stakes, ends towards us; longer piles run on
  const l = !(v & JL), r = !(v & JR), k = v & 1, snow = G(v) === ON.snow;
  piece(p, '#2b1d15', (q) => {
    q.rect(l ? 2 : 0, 4, (r ? 14 : 16) - (l ? 2 : 0), 11, '#33231a');
    for (let row = 0; row < 3; row++) for (let i = -1; i < 4; i++) {
      const cx = 2.67 + i * 5.333 + (row === 1 ? 2.667 : 0), cy = 3.6 + row * 4.5;
      // (in a pile of one the outer ends are half hidden by the stakes)
      if (cx < 0 || cx > 16 || (l !== r && ((l && cx < 3.6) || (r && cx > 12.4)))) continue;
      const tone = hash((i + 3) % 3, row + k * 5, 305);
      q.ell(cx, cy, 2.75, 2.5, BARK.base); q.ell(cx - 0.3, cy - 0.3, 2.3, 2.1, BARK.light); q.ell(cx + 0.1, cy + 0.1, 1.9, 1.7, tone < 0.3 ? '#d8b680' : SCAR);
      q.px(cx, cy, '#a87b4a'); q.px(cx - 1, cy, tone < 0.6 ? '#c99f68' : SCAR); q.px(cx, cy + 1, '#c99f68');
    }
    if (l && r) { q.rect(0, 0, 1, 16, null); q.rect(15, 0, 1, 16, null); }
    for (const [on, x] of [[l, 1], [r, 13]] as const) if (on) { q.rect(x, 1, 2, 14, WOOD.base); q.rect(x, 1, 1, 14, WOOD.light); q.px(x, 1, WOOD.hi); q.px(x + 1, 13, WOOD.dark); q.px(x + 1, 14, WOOD.dark); }
    if (snow) snowed(q, (x) => (x < 3 && l || x > 12 && r ? 1 : 2.4 + Math.sin(x * 0.9 + k)));
  });
  if (snow) banked(p, 0, 15, 1.6, SNOW, k);
}, { axes: 'h' });
prop('driftwood', 4, (p, _f, v = 0) => {
  const s = DRIFT, k = v & 3;
  piece(p, '#4f463a', (q) => {
    if (k === 0) { stick(q, [1, 12, 5, 10, 10, 9, 15, 6], 1.2, 0.5, s); stick(q, [8, 9, 10, 5, 13, 3], 0.6, 0.4, s); q.px(1, 11, s.hi); q.px(1, 13, s.deep); q.px(0, 11, s.base); }
    if (k === 1) { stick(q, [15, 12, 11, 11, 6, 8, 1, 7], 1.2, 0.5, s); stick(q, [8, 9, 5, 12, 2, 12], 0.6, 0.4, s); q.px(14, 10, s.light); q.px(15, 13, s.dark); }
    if (k === 2) { stick(q, [1, 9, 7, 11, 15, 10], 1, 0.4, s); stick(q, [4, 10, 7, 6, 8, 4], 0.6, 0.4, s); stick(q, [10, 11, 13, 13], 0.5, 0.4, s); }
    if (k === 3) { stick(q, [2, 8, 8, 8, 14, 11], 1.4, 0.8, s); q.ell(2.4, 8, 1.6, 1.8, s.hi); q.px(2, 8, s.dark); stick(q, [9, 8, 12, 5], 0.5, 0.4, s); }
  });
});
prop('stool', 2, (p, _f, v = 0) => {
  piece(p, '#2b1d15', (q) => {
    const y = 6 + (v & 1);
    q.line(5, y + 3, 3, 14, WOOD.base); q.line(6, y + 3, 4, 14, WOOD.dark); q.line(11, y + 3, 13, 14, WOOD.dark); q.line(10, y + 3, 12, 14, WOOD.dark);
    q.rect(8, y + 3, 1, 10 - y, WOOD.deep);
    q.ell(8, y + 1.4, 5.4, 2.9, WOOD.dark); q.ell(8, y + 0.6, 5.4, 2.7, WOOD.light); q.ell(7.6, y + 0.4, 3.8, 1.6, WOOD.hi); q.rect(6, y, 4, 1, WOOD.light);
  }, false);
  for (const x of [5, 9, 14]) if (p.get(x, 15) == null) p.px(x, 15, SHADE);
});
prop('washtub', 1, (p) => {
  piece(p, '#2b1d15', (q) => {
    // staves, then the open rim as a flat ring, water and a heap of suds
    for (let x = 2; x < 14; x++) { const u = (x - 2) / 11, b = Math.round(13.4 + 1.2 * Math.sin(u * Math.PI)); for (let y = 7; y <= b; y++) q.px(x, y, y === 11 ? (u < 0.4 ? '#9a98a6' : '#5e5c6a') : x % 3 === 1 ? WOOD.dark : u < 0.25 ? WOOD.light : u > 0.72 ? WOOD.dark : WOOD.base); }
    q.ell(8, 6.4, 7, 3.5, WOOD.light); q.ell(8, 6.7, 5.8, 2.6, WOOD.deep); q.ell(8, 7, 5.2, 2.1, '#5e9fc4');
    for (const [x, y, r] of [[6, 5.6, 2], [9, 5, 2.4], [7.6, 6.6, 1.9]] as const) q.ell(x, y, r, r * 0.85, '#dcebf0');
    q.rect(5, 4, 2, 1, '#ffffff'); q.rect(8, 3, 2, 1, '#ffffff'); q.px(10, 6, '#b7d3e0'); q.px(8, 7, '#b7d3e0');
    q.rect(1, 6, 1, 3, WOOD.base); q.rect(14, 6, 1, 3, WOOD.dark); q.px(1, 6, WOOD.hi);
    // a shirt hangs over the edge
    q.poly([10, 7, 14, 6, 14, 12, 11, 12], '#c9564a'); q.rect(11, 7, 1, 4, '#e08274'); q.px(13, 11, '#93393a'); q.px(13, 10, '#93393a');
  });
});

// ---------------------------------------------------------------- straw, sacks, beds
/** A square bale, corner to us: top, long side, short side, two strings. */
function bale(q: Pix, x: number, y: number, w: number, h: number, s: Tone, seed: number): void {
  const t = h > 7 ? 4 : 3;
  q.rect(x, y + t, w, h - t, s.base); q.rect(x, y, w, t, s.light); q.rect(x, y, w, 1, s.hi); q.rect(x + w - 3, y + t, 3, h - t, s.dark); q.rect(x, y + h - 1, w - 3, 1, s.dark); q.px(x, y, null); q.px(x + w - 1, y, null);
  // straw: short level strokes, lighter on top
  for (let i = 0; i < 15; i++) {
    const a = x + 1 + Math.floor(hash(i, seed, 311) * (w - 3)), b = y + 1 + Math.floor(hash(i, seed, 312) * (h - 1));
    const c = b < y + t ? (i % 2 ? s.hi : s.base) : a > x + w - 4 ? s.deep : i % 3 ? s.dark : s.light;
    q.px(a, b, c); q.px(a + 1, b, c);
  }
  for (const c of [x + 2, x + w - 5]) { q.rect(c, y, 1, t, s.dark); q.rect(c, y + t, 1, h - t, s.deep); }
  q.px(x - 1, y + t + 2, s.light); q.px(x + w, y + t + 1, s.base); q.px(x + 5, y - 1, s.light); q.px(x + 4, y + h, s.base); q.px(x + w - 2, y + h, s.dark);
}
prop('hay_bale', 4, (p, _f, v = 0) => {
  const k = v & 3, snow = G(v) === ON.snow, s = STRAW;
  piece(p, '#4d3b1e', (q) => {
    if (k === 0) bale(q, 2, 4, 12, 10, s, 1);
    else if (k === 2) { bale(q, 1, 6, 11, 8, s, 2); q.poly([12, 14, 12, 9, 14, 11, 15, 14], s.base); q.px(13, 11, s.light); q.px(12, 10, s.hi); q.px(14, 13, s.dark); }
    else if (k === 1) {
      // rolled up: its end is a spiral
      q.rect(2, 4, 12, 10, s.base); q.rect(5, 3, 8, 1, s.light); q.rect(6, 4, 7, 2, s.light); q.rect(12, 6, 2, 7, s.dark); q.rect(6, 13, 7, 1, s.dark); q.px(13, 4, null); q.px(13, 13, null); q.px(2, 4, null); q.px(2, 13, null);
      for (const x of [9, 12]) q.rect(x, 3, 1, 11, s.deep);
      q.ell(5.4, 8.8, 4.2, 5, s.dark); q.ell(5.2, 8.6, 3.5, 4.3, s.light); q.ell(5.3, 8.8, 2.4, 3, s.dark); q.ell(5.2, 8.7, 1.8, 2.3, s.light); q.ell(5.2, 8.8, 0.8, 1.1, s.deep);
      q.px(1, 12, s.base); q.px(8, 2, s.light);
    } else { bale(q, 4, 8, 10, 7, s, 4); q.rect(3, 7, 10, 1, '#4d3b1e'); bale(q, 2, 1, 10, 6, s, 5); }
    if (snow) snowed(q, (x) => 3 + Math.sin(x * 0.7 + k * 2) * 1.2);
  });
  if (snow) banked(p, 0, 15, 2, SNOW, k);
  else for (const [x, y, d] of [[1, 15, 1], [12, 15, 1], [7, 15, 0]] as const) { p.px(x + (k & 1), y, s.light); p.px(x + 1 + (k & 1), y - d, s.base); }
});
prop('sack', 3, (p, _f, v = 0) => {
  const k = v % 4 % 3, s: Tone = { deep: '#6f5c3e', dark: '#97815a', base: '#bfa878', light: '#d9c79c', hi: '#efe3c2' };
  const body = (q: Pix, cx: number, top: number, rx: number): void => {
    for (let y = top; y < 15; y++) {
      const u = (y - top) / (15 - top), w = rx * (0.72 + 0.32 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.62));
      for (let x = Math.round(cx - w); x < Math.round(cx + w); x++) { const t = (x + 0.5 - cx) / w; q.px(x, y, t < -0.62 ? s.light : t < 0.2 ? (u < 0.3 ? s.light : s.base) : t < 0.7 ? s.base : s.dark); }
    }
    // folds that run down from the neck and up from a corner
    q.line(cx - 1, top + 1, cx - 2, top + 4, s.dark); q.line(cx + 1, top + 1, cx + 2, top + 5, s.dark); q.px(cx - 2, top + 2, s.hi); q.line(cx + rx - 3, 13, cx + rx - 1, 11, s.deep); q.px(cx - rx + 1, 13, s.dark);
  };
  piece(p, '#3b2f20', (q) => {
    if (k === 1) {
      // open, its rim rolled down
      body(q, 8, 6, 5); q.ell(8, 6, 4.8, 2, s.hi); q.ell(8, 6.3, 3.8, 1.4, s.deep);
      const c = G(v) === ON.green ? ['#c4493e', '#e58074', '#8f2f33'] : G(v) === ON.sand ? ['#d9ad58', '#f0d083', '#a87b36'] : ['#cfc7b0', '#eee8d6', '#a39a82'];
      for (const [x, y] of [[5, 5], [7, 4], [9, 5], [10, 4], [7, 6]] as const) { q.rect(x, y, 2, 2, c[0]!); q.px(x, y, c[1]!); q.px(x + 1, y + 1, c[2]!); }
    } else {
      const cx = k ? 6 : 8, top = k ? 6 : 6;
      if (k) { body(q, 11.6, 9, 3.2); q.rect(11, 7, 2, 2, s.light); q.px(10, 8, '#8f4a32'); q.px(12, 8, '#8f4a32'); }
      body(q, cx, top, 5); q.poly([cx - 3, 1, cx + 3, 2, cx + 1, 5, cx - 1, 5], s.light); q.px(cx - 2, 2, s.hi); q.px(cx + 1, 3, s.dark); q.px(cx, 2, s.dark); q.rect(cx - 2, 5, 4, 1, '#8f4a32'); q.px(cx + 2, 6, '#8f4a32');
    }
  });
});
const PETALS = [['#c4493e', '#e9877a'], ['#e8b93e', '#f8e08a'], ['#d0628c', '#f0a4bf'], ['#e9e2cc', '#ffffff'], ['#7a62b0', '#b3a0dc']] as const;
prop('flower_bed', 3, (p, _f, v = 0) => {
  const l = !(v & JL), r = !(v & JR), u = !(v & JU), d = !(v & JD), k = v % 4 % 3;
  const x0 = l ? 1 : 0, x1 = r ? 14 : 15, y0 = u ? 3 : 0, y1 = d ? 13 : 15;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.px(x, y, hash(x >> 1, y, 321 + k) < 0.22 ? '#4a3324' : '#5f4430');
  // an edging of set stones
  const st = (x: number, y: number, w: number, h: number, n: number): void => { p.rect(x, y, w, h, n % 3 === 0 ? '#aaa496' : '#99938a'); p.rect(x, y, w, 1, '#c6c0b0'); p.rect(x, y + h - 1, w, 1, '#6a665f'); p.px(x + w - 1, y, '#6a665f'); };
  if (l) for (let y = y0; y < y1; y += 4) st(0, y, 2, Math.min(4, y1 - y + 1), y >> 2); if (r) for (let y = y0; y < y1; y += 4) st(14, y, 2, Math.min(4, y1 - y + 1), y >> 2);
  if (u) for (let x = 0; x < 16; x += 4) st(x, 2, 4, 2, x >> 2);
  const at: [number, number, number][] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) at.push([2 + i * 4 + (row % 2 ? 1 : 0) - (i > 2 ? 1 : 0), 5 + row * 4 + (u ? 0 : -1), (row + i * (k + 1) + k) % 5]);
  for (const [x, y, c] of at) {
    if (y > y1 - (d ? 2 : 0)) continue;
    p.px(x, y + 1, '#37694a'); p.px(x - 1, y + 1, '#5f9a4e'); p.px(x + 1, y + 1, '#4a8a55'); p.px(x + 1, y + 2, '#2c5a41'); p.px(x, y + 2, '#37694a');
    const [a, b] = PETALS[c]!; p.px(x, y - 1, b); p.px(x - 1, y, a); p.px(x + 1, y, a); p.px(x, y, c === 1 ? '#b8692a' : '#f6d76a'); if (c % 2 === 0) p.px(x, y + 1, a);
  }
  if (d) { for (let x = 0; x < 16; x += 4) st(x, 13, 4, 2, (x >> 2) + 1); p.rect(0, 15, 16, 1, SHADE); }
}, { axes: 'hv' });
prop('scarecrow', 1, (p) => {
  // the lower half; hat, head and arms stand in the cell above
  piece(p, '#2b1d15', (q) => {
    q.rect(7, 4, 2, 11, WOOD.dark); q.rect(7, 4, 1, 11, WOOD.light);
    q.poly([4, 0, 12, 0, 13, 7, 11, 9, 10, 7, 8, 10, 6, 8, 5, 9, 3, 7], '#8a5c4a'); q.rect(4, 0, 2, 6, '#a87660'); q.rect(10, 0, 2, 7, '#694437'); q.rect(8, 0, 1, 8, '#694437'); q.px(7, 2, '#e0c070'); q.px(7, 5, '#e0c070');
    q.rect(5, 4, 2, 2, '#5f7f9a'); q.px(5, 4, '#8fb0c8');
    for (const [x, y] of [[4, 9], [6, 10], [9, 10], [11, 9]] as const) { q.px(x, y, STRAW.light); q.px(x, y + 1, STRAW.dark); }
  });
});
T.scarecrow_top = (p) => piece(p, '#2b1d15', (q) => {
  q.rect(0, 10, 16, 1, WOOD.light); q.rect(0, 11, 16, 1, WOOD.dark);
  q.poly([1, 9, 15, 9, 14, 14, 11, 13, 12, 16, 4, 16, 5, 13, 2, 14], '#8a5c4a'); q.rect(2, 9, 12, 1, '#a87660'); q.rect(4, 10, 2, 6, '#a87660'); q.rect(10, 11, 2, 5, '#694437'); q.rect(8, 11, 1, 5, '#694437');
  for (const [x, y, c] of [[0, 9, 1], [0, 12, 0], [1, 13, 1], [15, 9, 1], [15, 12, 0], [14, 14, 0]] as const) { q.px(x, y, c ? STRAW.hi : STRAW.base); }
  q.rect(5, 4, 6, 6, '#dcc79a'); q.rect(5, 4, 1, 5, '#f0e2bf'); q.rect(10, 4, 1, 6, '#ad9468'); q.px(5, 9, null); q.px(10, 9, null);
  q.px(6, 6, INK); q.px(9, 6, INK); q.px(7, 8, '#8f4a32'); q.px(8, 8, '#8f4a32'); q.px(6, 7, '#8f4a32');
  q.rect(3, 3, 10, 1, '#9a7a3e'); q.rect(3, 2, 9, 1, '#d2b25e'); q.poly([5, 2, 6, 0, 10, 0, 11, 2], '#c4a35c'); q.rect(5, 2, 6, 1, '#7a4a3a'); q.px(6, 0, '#ead79c'); q.px(12, 4, '#d2b25e');
}, false);

// ---------------------------------------------------------------- bushes and hedges
interface Leaf { base: string; dark: string; deep: string; light: string; hi: string }
const LEAF: Leaf = { base: '#4a8a55', dark: '#356b48', deep: '#234a3a', light: '#6fa857', hi: '#9ccf7a' };
const LEAF_COLD: Leaf = { base: '#3d6a5c', dark: '#2a4f48', deep: '#1d3a38', light: '#5a8a70', hi: '#7fae8a' };
type Puff = readonly [number, number, number];
/** Leafy puffs, back to front, each a small dome of its own. */
function leafy(q: Pix, puffs: readonly Puff[], l: Leaf, seed: number): void {
  for (const [cx, cy, r] of puffs)
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r;
      if (nx * nx + ny * ny > 1) continue;
      const lit = -(nx * 0.55 + ny * 0.85) + (hash(x & 15, y & 15, seed) - 0.5) * 0.5;
      q.px(x, y, lit > 0.62 ? (hash(x & 15, y & 15, seed + 1) < 0.35 ? l.hi : l.light) : lit > 0.2 ? l.light : lit > -0.35 ? l.base : lit > -0.72 ? l.dark : l.deep);
    }
}
const ALONE: readonly (readonly Puff[])[] = [
  [[6, 8.8, 3.8], [10.6, 9.4, 3.8], [4.6, 11.2, 3.2], [11.6, 11.4, 3.2], [8, 11.6, 4.2]],
  [[8, 6.6, 4.6], [4.6, 9.6, 3.7], [11.6, 9.8, 3.6], [6, 11.8, 3.4], [10.4, 11.8, 3.4]],
  [[7, 11, 3.6], [10.6, 11.8, 3], [5, 12.4, 2.4]],
  [[10, 8.4, 4.4], [5, 11, 3.6], [12, 11.4, 3], [8.6, 12, 3.2]],
];
/** One bush, or a stretch of hedge that runs on into the next cell. */
function hedge(p: Pix, v: number, l: Leaf, ink: string, more?: (q: Pix, k: number) => void): void {
  const k = v & 3, L = v & JL, R = v & JR, U = v & JU, D = v & JD;
  piece(p, ink, (q) => {
    if (!(L || R || U || D)) leafy(q, ALONE[k]!, l, 120 + k);
    else {
      const puffs: Puff[] = [];
      // where cells meet the same puff stands half in each: the hedge has no joints
      if (U) puffs.push([5, 0, 4.6], [11, 1, 4.6], [8, 4, 5]);
      if (L) puffs.push([0, 8.6, 4.8]); if (R) puffs.push([16, 8.6, 4.8]);
      puffs.push([5.4, 7.4 + (k & 1), 4.4 + (k >> 1) * 0.4], [10.8, 7 + (k >> 1), 4.4]);
      if (L) puffs.push([0, 11.6, 3.8]); if (R) puffs.push([16, 11.6, 3.8]);
      puffs.push([4.8, 11.4, 3.6], [11.4, 11.6, 3.5], [8, 11.6 + (k & 1) * 0.4, 3.8]);
      if (D) puffs.push([4, 14, 4], [12, 14.4, 4], [8, 15.6, 4.6], [5, 16, 4.6], [11, 17, 4.6]);
      leafy(q, puffs, l, 120 + (k & 1));
    }
    more?.(q, k);
  });
}
const HEDGE = 'bush snow_bush berry_bush';
const dots = (list: readonly (readonly [number, number])[], c: string, h: string) => (q: Pix): void => { for (const [x, y] of list) if (q.get(x, y)) { q.px(x, y, c); if (q.get(x, y - 1)) q.px(x, y - 1, h); } };
const BLOOMS = [[], [[4, 11], [9, 7], [12, 10], [7, 13]], [], [[6, 12], [11, 7], [12, 12]]] as const;
prop('bush', 4, (p, _f, v = 0) => hedge(p, v, LEAF, darken(LEAF.deep, 0.45), (q, k) => dots(BLOOMS[k]!, '#d9608a', '#f6b6c8')(q)), { joins: HEDGE, axes: 'hv' });
prop('snow_bush', 4, (p, _f, v = 0) => { hedge(p, v, LEAF_COLD, darken(LEAF_COLD.deep, 0.45), (q, k) => snowed(q, (x) => (v & JU ? 0 : 3.4 + Math.sin(x * 0.9 + k) * 1.3))); banked(p, v & JL ? 0 : 2, v & JR ? 15 : 13, 1.6, SNOW, v & 3); }, { joins: HEDGE, axes: 'hv' });
prop('berry_bush', 4, (p, _f, v = 0) => hedge(p, v, LEAF, darken(LEAF.deep, 0.45), (q, k) => {
  // berries in twos and threes, under the leaves rather than on a grid
  for (const [x, y] of [[[4, 9], [5, 10], [10, 11], [11, 10], [8, 7]], [[6, 8], [11, 9], [12, 10], [5, 12]], [[7, 11], [8, 12], [11, 12], [4, 11], [9, 9]], [[9, 8], [10, 9], [5, 11], [12, 12], [13, 11]]][k]!) if (q.get(x!, y!)) { q.px(x!, y!, '#b8403e'); if (q.get(x! + 1, y!)) q.px(x! + 1, y!, '#7f2a33'); q.px(x!, y! - 1, '#f09a90'); }
}), { joins: HEDGE, axes: 'hv' });
prop('thorn_bush', 3, (p, _f, v = 0) => {
  const k = v % 4 % 3;
  // canes in arcs over a dark hollow, the thorns standing out of the outline
  piece(p, '#1b1a20', (q) => {
    const arc = (x0: number, x1: number, top: number, s: Tone): void => {
      const n = 30;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(14 - (14 - top) * Math.sin(t * Math.PI) ** 0.7);
        q.px(x, y + 1, s.dark); q.px(x, y, t < 0.55 ? s.light : s.base);
      }
      for (const t of [0.2, 0.45, 0.72]) { const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(14 - (14 - top) * Math.sin(t * Math.PI) ** 0.7); q.px(x + (t < 0.5 ? -1 : 1), y - 1, s.hi); }
    };
    q.ell(8, 11, 6, 4.2, '#2c2930');
    const cane: Tone = { deep: '#2f2a2a', dark: '#4a3b39', base: '#75605a', light: '#977f72', hi: '#efe2c6' };
    for (const [a, b, t] of [[[1, 11, 4], [6, 15, 7], [1, 7, 10]], [[4, 15, 4], [1, 9, 7], [8, 14, 11]], [[2, 14, 5], [1, 7, 9], [9, 15, 9]]][k]!) arc(a!, b!, t!, cane);
    for (const [x, y] of [[5, 12], [11, 12], [8, 9]] as const) { q.px(x, y, '#7f9a52'); q.px(x + 1, y, '#566f3c'); }
    if (k !== 1) { q.px(9, 12, '#9a559a'); q.px(4, 10, '#9a559a'); }
  });
});

// ---------------------------------------------------------------- fields
function crops(id: string, stage: number): void {
  prop(id, 2, (p, _f, v = 0) => {
    const l = !(v & JL), r = !(v & JR), u = !(v & JU), d = !(v & JD), k = v & 1;
    // the strip of earth the row stands in, with a soft edge of its own
    for (let y = u ? 4 : 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const e = Math.min(l ? x : 9, r ? 15 - x : 9, u ? y - 4 : 9, d ? 15 - y : 9), n = hash(x, y, 341);
      if (e < 1 && (n < 0.55 || stage === 2)) continue;
      p.px(x, y, (y & 7) === 7 ? '#5a3f2a' : (y & 7) === 3 ? '#8a6340' : n < 0.12 ? '#5f442e' : '#74533a');
    }
    piece(p, stage === 2 ? '#4a3818' : '#1f3a2c', (q) => {
      if (stage === 2) {
        // a stand of corn: rows of full heads, one behind the other, on stalks that only show in front
        const xa = l ? 2 : 0, xb = r ? 13 : 15;
        for (let row = 0; row < 4; row++) {
          const y = 1 + row * 4 + (u ? 1 : 0);
          if (d && row === 3) { for (let x = xa; x <= xb; x++) for (let j = y; j < 12 + Math.floor(hash(x >> 1, k, 344) * 3); j++) q.px(x, j, (x + (j >> 2)) % 3 === 0 ? '#8d6b2e' : x % 3 === 1 ? '#c09a48' : '#a9833a'); break; }
          for (let x = xa; x <= xb; x++) q.rect(x, y + 2, 1, 5, x % 3 === 1 ? '#a9833a' : '#8d6b2e');
          for (let i = 0; i < 6; i++) {
            const x = Math.round(i * 3.2 + (row % 2 ? 1.6 : 0)), h = Math.floor(hash(i, row + k * 4, 343) * 2);
            if (x < xa || x + 1 > xb) continue;
            q.rect(x, y + h, 2, 4, '#d6aa49'); q.px(x, y + h, '#f7e09a'); q.px(x, y + h + 1, '#efcb6d'); q.px(x + 1, y + h + 1, '#e2b858'); q.px(x, y + h + 2, '#e2b858'); q.px(x + 1, y + h + 3, '#b0843a'); q.px(x + 1, y + h, i % 2 ? null : '#efcb6d');
          }
        }
        // no two stalks stand on one line
        if (d) q.map((x, y) => (y > 10 + Math.floor(hash(x >> 1, k, 344) * 4) ? null : undefined));
        return;
      }
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
        const x = Math.round(1 + i * 4 + ((row + k) % 2) * 1.2 + (hash(i, row + k * 2, 342) - 0.5) * 1.2), y = 7 + row * 8, h = Math.floor(hash(i, row * 3 + k, 343) * 3);
        if (x < (l ? 1 : 0) || x > (r ? 14 : 15)) continue;
        if (stage === 0) { q.px(x, y, '#4a8a55'); q.px(x, y - 1, '#6fa857'); q.px(x + 1, y - 2, '#9ccf7a'); q.px(x - 1, y - 2, '#8cc070'); }
        if (stage === 1) { q.line(x, y, x, y - 3 - (h >> 1), '#4a8a55'); q.line(x, y - 1, x - 2, y - 3, '#8cc070'); q.line(x, y - 1, x + 2, y - 3 - (h & 1), '#6fa857'); q.px(x, y - 4 - (h >> 1), '#9ccf7a'); q.px(x + 1, y, '#37694a'); }
      }
    });
  }, { axes: 'hv' });
}
crops('crop_sprout', 0); crops('crop_young', 1); crops('crop_ripe', 2);
prop('oasis_grass', 3, (p, _f, v = 0) => {
  // bleached and dry in the open desert, green only where there is water (bit 3)
  const k = v % 4 % 3, g = v & 8, [d, b, l, h] = g ? ['#3f8a5a', '#5fae6a', '#9cdc8a', '#c2f0a0'] : ['#8a6a35', '#b08d48', '#d9bc70', '#f0dea0'];
  for (const [x, y, s] of [[[5, 12, 1], [11, 8, 0]], [[8, 12, 1]], [[4, 7, 0], [11, 13, 1]]][k]!) {
    // blades fan out of one foot; the tips bend over
    p.rect(x! - 1, y! + 1, 5, 1, '#6a3f1e3a');
    for (const [dx, h0, c] of [[-5, 2, b], [5, 2, b], [-3, 4, l], [3, 4, b], [0, 6, l]] as const) {
      const n = h0 + s!;
      for (let i = 0; i <= n; i++) p.px(Math.round(x! + dx * (i / n) ** 1.2), y! - i, i === 0 ? d! : i === n ? h! : c!);
    }
    p.px(x! + 1, y!, d!); p.px(x! - 1, y!, d!);
  }
}, { near: /^(water|shallows|grass|tallgrass)$/ });
/** One stand of tall fern: long fronds that rise from the middle, bend and hang over on all sides. */
export function fern(q: Pix, x: number, y: number, r: number, turn: number): void {
  const n = 9, order = Array.from({ length: n }, (_, i) => turn + (i / n) * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of order) {
    const c = Math.cos(a), d = Math.sin(a), lit = -(c * 0.5 + d * 0.8), L = lit > 0.2 ? '#cfe88c' : lit > -0.45 ? '#a6cf68' : '#7fb552', B = lit > 0.2 ? '#8fc25c' : lit > -0.45 ? '#6aa84e' : '#4c8a45', D = '#2a5a3a';
    const at = (t: number): [number, number] => [x + c * r * t, y - Math.sin(t * Math.PI * 0.8) * r * 0.42 + d * r * 0.72 * t + t * t * 1.4];
    for (let t = 0.12; t <= 1; t += 0.04) { const [u, v] = at(t), w = 1.7 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + 0.7; q.ell(u + 0.5, v + 1.3, w, w * 0.8, D); }
    for (let t = 0.12; t <= 1; t += 0.04) { const [u, v] = at(t), w = 1.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + 0.4; q.ell(u + 0.5, v + 0.5, w, w * 0.75, B); }
    for (let t = 0.1; t <= 0.96; t += 0.05) { const [u, v] = at(t); q.px(u, v, L); }
  }
}

// ---------------------------------------------------------------- leaves, shells, prints
prop('floor_leaves', 6, (p, _f, v = 0) => {
  const C = [['#e0a850', '#b9762f'], ['#d8894a', '#9c5429'], ['#a9b45a', '#6f8040'], ['#e6c668', '#b08a3a']] as const;
  // single leaves, each lying its own way: a blade of three or four pixels and a stalk
  const leaf = (x: number, y: number, n: number): void => {
    const [a, b] = C[(n * 7 + (v & 7)) % 4]!;
    if (n % 4 === 0) { p.px(x, y, a); p.px(x + 1, y, a); p.px(x + 1, y + 1, b); p.px(x + 2, y + 1, b); p.px(x - 1, y, b); }
    else if (n % 4 === 1) { p.px(x, y, a); p.px(x, y + 1, a); p.px(x + 1, y, b); p.px(x - 1, y + 2, b); }
    else if (n % 4 === 2) { p.px(x, y, a); p.px(x - 1, y + 1, a); p.px(x, y + 1, b); p.px(x + 1, y - 1, b); }
    else { p.px(x, y, a); p.px(x + 1, y + 1, b); p.px(x + 1, y, a); }
    if (n % 4 !== 1) p.px(x + 1, y + 2, '#1f1a2430');
  };
  ([[[4, 5], [11, 9], [6, 12]], [[9, 4], [3, 10]], [[12, 5], [7, 8], [12, 13], [3, 3]], [[5, 7], [10, 12]], [[8, 9], [13, 7], [4, 13], [6, 3]], [[3, 6], [10, 5], [8, 13]]] as const)[(v & 7) % 6]!.forEach(([x, y], i) => leaf(x, y, i * 3 + (v & 7)));
});
prop('shells', 4, (p, _f, v = 0) => {
  const fan = (x: number, y: number, c: string, l: string, d: string): void => {
    // a scallop: ribs that spread from the hinge
    p.rect(x + 1, y, 3, 1, l); p.rect(x, y + 1, 5, 2, c); p.px(x, y + 1, l); p.px(x + 2, y + 1, l); p.px(x + 1, y + 2, d); p.px(x + 3, y + 1, d); p.px(x + 3, y + 2, d); p.rect(x + 1, y + 3, 3, 1, c); p.px(x + 2, y + 4, d); p.px(x + 3, y + 4, SHADE); p.px(x + 4, y + 3, SHADE);
  };
  const cone = (x: number, y: number, c: string, l: string, d: string): void => { p.px(x, y, l); p.rect(x, y + 1, 2, 1, c); p.rect(x, y + 2, 3, 1, l); p.px(x + 2, y + 2, d); p.rect(x + 1, y + 3, 3, 1, c); p.px(x + 3, y + 3, d); p.px(x + 2, y + 4, d); p.px(x + 3, y + 4, SHADE); };
  const k = v & 3;
  if (k === 0) { fan(3, 5, '#f0c0a8', '#fbe2d2', '#c98672'); cone(10, 9, '#e6d8b8', '#fbf4e0', '#ab9468'); }
  else if (k === 1) { fan(8, 8, '#e9e0cc', '#ffffff', '#b8a98a'); p.px(4, 6, '#fbe2d2'); p.px(5, 6, '#d99a8a'); }
  else if (k === 2) { cone(4, 4, '#dca58c', '#f6d2bf', '#a86a55'); fan(9, 9, '#e9d2b0', '#fdf1d8', '#b3915f'); }
  else { fan(5, 9, '#d9a0b0', '#f6cfd8', '#a5667a'); }
});
/** A line of prints that walks to the right, left foot (above) and right foot in turn. Bare: heel, instep, ball and three toes; a boot: heel and sole. */
const BARE = ['.oxxxo.t', 'xxxxxx..', 'xx..xx.t', '..rrrr..'], BOOT = ['xx.xxxx.', 'xx.xxxxx', 'rr.xxxx.', '...rrr..'];
function tracks(p: Pix, list: readonly (readonly [number, number])[], dark: string, rim: string, boot: boolean): void {
  const half = dark.slice(0, 7) + Math.round(parseInt(dark.slice(7) || 'ff', 16) * 0.5).toString(16).padStart(2, '0');
  list.forEach(([x, y], n) => (boot ? BOOT : BARE).forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    // the right foot is the left one turned over; the far edge that catches the light stays below
    const k = n % 2 === 0 || c === 'r' ? j : 2 - j;
    p.px(x + i, y + k, c === 'r' ? rim : c === 'o' || c === 't' ? half : dark);
  })));
}
prop('footprints', 1, (p, _f, v = 0) => {
  const last = !(v & JR);
  tracks(p, [[0, 4], [8, 10]], last ? '#8f5f3466' : '#8f5f34a0', last ? '#f6dca83a' : '#f6dca870', false);
}, { axes: 'h' });
prop('mud_prints', 1, (p, _f, v = 0) => {
  const last = !(v & JR);
  tracks(p, [[0, 4], [8, 10]], last ? '#33281e70' : '#33281ec0', last ? '#a08a6440' : '#a08a6488', true);
}, { axes: 'h' });

// ---------------------------------------------------------------- crystals and bones
interface Gem { base: string; light: string; hi: string; dark: string; ink: string }
const TEAL: Gem = { base: '#4fa9b0', light: '#8fd6d6', hi: '#e3fbf6', dark: '#2a6f86', ink: '#1d3f55' }, ICE: Gem = { base: '#b4d6e6', light: '#e0f1f6', hi: '#ffffff', dark: '#7fa9c7', ink: '#395a78' };
/** One shard: foot at (x, y), `h` high, leaning `lean` pixels, `w` wide: a lit face, a dark face, a cut tip. */
function shard(p: Pix, g: Gem, x: number, y: number, w: number, h: number, lean: number): void {
  piece(p, g.ink, (q) => {
    for (let i = 0; i <= h; i++) {
      const t = i / h, half = t > 0.72 ? (w / 2) * (1 - (t - 0.72) / 0.28) : w / 2 * (0.86 + 0.14 * t), cx = x + lean * t;
      const a = Math.round(cx - half), b = Math.round(cx + half), m = Math.round(cx - half * 0.1);
      for (let k = a; k <= Math.max(a, b - 1); k++) q.px(k, y - i, k < m ? g.light : k < b - 1 || w < 4 ? g.base : g.dark);
      if (i > 1 && t < 0.8 && w > 3) q.px(m, y - i, i % 7 === 3 ? g.hi : g.light);
    }
    q.px(Math.round(x + lean) - (lean < 0 ? 0 : 1), y - h + 1, g.hi);
  });
}
const CLUSTER: readonly (readonly (readonly [number, number, number, number, number])[])[] = [
  [[11.5, 13, 3, 7, 2], [7, 14, 5, 12, -1], [3.6, 15, 3, 5, -1.6]],
  [[5, 12, 3, 6, -2], [10, 14, 5, 9, 2], [6.4, 15, 3, 4, -1]],
  [[8, 14, 6, 10, 1], [13, 15, 3, 5, 1]],
  [[4, 13, 4, 8, -1.6], [8.4, 14, 3, 6, 0], [12, 15, 4, 10, 1.6]],
  [[6, 14, 4, 6, -1], [10.6, 15, 3, 4, 1]],
];
for (const [id, g] of [['crystal', TEAL], ['ice_shard', ICE]] as const) prop(id, 5, (p, _f, v = 0) => {
  const k = (v & 7) % 5;
  spot(p, 9, 14, 6.6, 1.9, 5, () => SHADE2, 0);
  for (const [x, y, w, h, l] of CLUSTER[k]!) shard(p, g, x, y, w, h, l);
  if (G(v) === ON.snow) banked(p, 1, 14, 2, SNOW, k);
});
prop('bones_big', 2, (p, _f, v = 0) => {
  const k = v & 1, sandy = G(v) !== ON.rock;
  piece(p, '#54483a', (q) => {
    // the spine lies along the ground; ribs curve up from it, smaller towards the tail
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 3.6, h = [9, 10.4, 8, 5][k ? 3 - i : i]!, m = k ? -1 : 1, x0 = k ? x + 1.6 : x;
      for (let j = 0; j <= h; j++) {
        const t = j / h, xx = Math.round(x0 + m * (Math.sin(t * 2.7) * 1.7 - 0.6)), yy = Math.round(12 - j);
        q.px(xx, yy, t > 0.8 ? BONE.hi : t > 0.35 ? BONE.light : BONE.base); if (t < 0.55) q.px(xx + 1, yy, BONE.dark);
      }
    }
    for (let x = 1; x < 15; x++) { const s = x % 3; q.px(x, 12, s === 2 ? BONE.dark : BONE.light); q.px(x, 13, s === 2 ? BONE.deep : BONE.base); }
  });
  if (sandy) banked(p, 0, 15, 3, { deep: '#c0965a', dark: '#cc9c58', base: '#d9ac66', light: '#e2b872', hi: '#f1d69b' }, k + 3);
});

// ---------------------------------------------------------------- nets, lines, boats
const TWINE = '#d9c697', TWINED = '#9c8558';
/** Meshes of a net inside a shape: diagonal threads four pixels apart that bend with the folds. */
function mesh(q: Pix, inside: (x: number, y: number) => boolean, sag: (x: number, y: number) => number, hollow: string | null): void {
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) {
    if (!inside(x, y)) continue;
    const u = Math.round(y + sag(x, y)), a = (((x + u) % 4) + 4) % 4, b = (((x - u) % 4) + 4) % 4;
    if (a === 0 || b === 0) q.px(x, y, a === 0 && b === 0 ? TWINED : TWINE); else if (hollow) q.px(x, y, hollow);
  }
}
const FLOAT = (q: Pix, x: number, y: number): void => { q.rect(x, y, 2, 2, '#c4693e'); q.px(x, y, '#ec9c6c'); q.px(x + 1, y + 1, '#8a4329'); };
prop('fishing_net', 3, (p, _f, v = 0) => {
  const k = v % 4 % 3;
  // a net thrown down in a heap: folds, a rope round its edge, floats along one side
  spot(p, 9, 12.6, 6.8, 2.6, 9, () => SHADE2, 0);
  piece(p, '#4a3a28', (q) => {
    const [cx, cy, rx, ry] = [[7.6, 9, 6.6, 4.8], [8.4, 9.4, 6.4, 4.2], [7.6, 8.6, 5.6, 5]][k]!;
    spot(q, cx!, cy!, rx!, ry!, 401 + k, (_d, x, y) => (y > cy! + 1.5 ? '#54452f' : x > cx! + 2 ? '#5f4f36' : '#6d5b3e'), 0.14);
    const was = q.d.slice();
    mesh(q, (x, y) => was[y * 16 + x] != null, (x) => Math.sin(x * 0.7 + k) * 1.5, null);
    // two folds, dark below and light on top
    for (const o of [-1.6, 1.8]) for (let x = 2; x < 14; x++) { const y = Math.round(cy! + o + Math.sin(x * 0.55 + k + o) * 1.2); if (was[y * 16 + x] != null && was[(y + 1) * 16 + x] != null) { q.px(x, y, '#efe0b4'); q.px(x, y + 1, '#43361f'); } }
  });
  for (const [x, y] of [[[3, 12], [7, 13], [11, 12]], [[2, 9], [4, 12], [9, 13]], [[5, 13], [10, 12], [12, 9]]][k]!) FLOAT(p, x!, y!);
});
/** A net hung up to dry on a wall: a bar along the top of the run, the open meshes falling in folds, floats on the one rope along its lower edge. */
T.net_rack = (p, _f, v = 0) => {
  const top = !(v & JU), end = !(v & JD), k = v & 3;
  const hem = (x: number): number => (end ? 11 - Math.abs(Math.sin((x + 0.5) * Math.PI / 5.4)) * 3.4 + 1.6 : 16), fold = (x: number): number => Math.sin(x * 1.05 + 0.6);
  for (let y = top ? 3 : 0; y < 16; y++) for (let x = 1; x < 15; x++) {
    if (y > hem(x)) { if (y < hem(x) + 2) p.px(x, y, SHADE2); continue; }
    // meshes of six, pulled down where the net sags between its folds
    const u = y + Math.round(Math.sin(x * 0.45) * 1.6), a = (((x + u) % 6) + 6) % 6, b = (((x - u) % 6) + 6) % 6, f = fold(x);
    p.px(x, y, a === 0 && b === 0 ? '#8a7442' : a === 0 || b === 0 ? (f > 0.35 ? '#f1e4bc' : f > -0.5 ? '#d9c697' : '#a48d5c') : f > 0.35 ? '#4a3d3240' : f > -0.5 ? '#3a2f2c78' : '#2b2226a8');
  }
  if (end) {
    for (let x = 1; x < 15; x++) { const y = Math.round(hem(x)); p.px(x, y, '#efe0b4'); p.px(x, y + 1, '#7d6840'); }
    for (const [i, x] of [2, 7, 12].entries()) { const y = Math.round(hem(x)); piece(p, '#4a221c', (q) => { q.rect(x, y, 3, 3, (i + k) % 2 ? '#c4493e' : '#e0924a'); q.rect(x, y, 2, 1, (i + k) % 2 ? '#ec8c74' : '#f6c88a'); }, false); }
  }
  if (top) {
    piece(p, '#3a2c1e', (q) => { q.rect(0, 1, 16, 2, WOOD.base); q.rect(0, 1, 16, 1, WOOD.hi); q.rect(3, 0, 2, 4, WOOD.dark); q.rect(11, 0, 2, 4, WOOD.dark); q.px(3, 0, WOOD.light); q.px(11, 0, WOOD.light); }, false);
    for (const x of [1, 6, 9, 14]) p.rect(x, 3, 1, 2, '#efe0b4');
  }
};
RULES.set('net_rack', { looks: 4, axes: 'v', set: new Set(['net_rack']) });
/** A net flung over a crate, hanging down one corner. */
T.net_over = (p) => piece(p, '#4a3a28', (q) => {
  const lip = (x: number): number => 7 + Math.round(5 * Math.max(0, Math.sin((x - 1) * 0.42))) - (x > 11 ? x - 11 : 0);
  mesh(q, (x, y) => x < 14 && y > 0 && y < lip(x), (x) => Math.sin(x * 0.5) * 1.6, '#80694699');
  for (let x = 0; x < 14; x++) q.px(x, lip(x), '#efe0b4');
  FLOAT(q, 2, 10); FLOAT(q, 5, 12); FLOAT(q, 10, 6);
});
type Hull = 'oars' | 'tarp' | 'wreck';
/** A rowing boat from the side and a little above, bow to the left; `land` lies in a hollow of sand. */
function boat(kind: Hull, land: boolean): Pix {
  const p = new Pix(32, 16);
  const top = (x: number): number => 5 - Math.round(2.4 * ((x - 16) / 15) ** 4 * (x < 16 ? 1.3 : 0.8)), low = (x: number): number => Math.round(13.4 - 6 * Math.abs((x - 16.5) / 16) ** 3.2);
  const s: Tone = kind === 'wreck' ? { deep: '#40362f', dark: '#5c4f43', base: '#7d6e5d', light: '#9c8c77', hi: '#bcae96' } : WOOD;
  if (land) { for (let x = 1; x < 32; x++) { const d = 12 + Math.round(2.6 * Math.sin((x - 1) / 31 * Math.PI)); for (let y = 11; y <= d; y++) p.px(x, y, '#8a5c3850'); } }
  piece(p, '#2b1d15', (q) => {
    for (let x = 1; x < 31; x++) {
      const a = top(x), b = low(x), rim = a + 4 - Math.round(1.6 * Math.abs((x - 16) / 15) ** 2);
      for (let y = a; y <= b; y++) {
        // far gunwale, the inside in shade, near gunwale, three strakes
        const c = y === a ? s.light : y < rim ? (y === a + 1 ? '#3a2a20' : '#5a4230') : y === rim ? s.hi : y === rim + 1 ? s.light : y === b ? s.deep : (y - rim) % 3 === 0 ? s.dark : x > 24 ? s.dark : s.base;
        q.px(x, y, c);
      }
    }
    if (kind !== 'tarp') for (const x of [9, 20]) { q.rect(x, 6, 3, 2, WOOD.light); q.rect(x, 6, 3, 1, WOOD.hi); }
    if (kind === 'oars') { q.line(5, 3, 17, 7, '#d9ccb0'); q.line(5, 4, 17, 8, '#8f7f66'); q.rect(16, 7, 4, 2, '#d9ccb0'); q.px(19, 8, '#8f7f66'); q.rect(23, 5, 4, 2, '#b06a4a'); q.rect(23, 5, 4, 1, '#d99470'); }
    if (kind === 'tarp') {
      // a sheet of canvas over the middle, bow and stern bare wood; it hangs over the near side in folds and is lashed down
      q.rect(4, 4, 2, 2, s.light); q.rect(26, 5, 2, 1, s.light);
      for (let x = 8; x < 25; x++) {
        const u = (x - 8) / 16, y0 = Math.round(4 - 2.6 * Math.sin(u * Math.PI)), rim = top(x) + 4 - Math.round(1.6 * Math.abs((x - 16) / 15) ** 2), y1 = rim + [0, 1, 1, 0, 0, 1, 2, 1][(x - 8) % 8]!;
        for (let y = y0; y <= y1; y++) q.px(x, y, y === y0 ? '#f0e7cd' : y === y1 ? '#8f8266' : y >= rim ? ((x - 8) % 8 > 5 ? '#a3957a' : '#c2b595') : u > 0.72 ? '#c2b595' : (x - y + 40) % 7 === 0 ? '#c9bd9d' : '#dfd5b8');
      }
      for (const x of [12, 20]) { for (let y = Math.round(4 - 2.6 * Math.sin(((x - 8) / 16) * Math.PI)); y < 12; y++) q.px(x + (y > 7 ? 1 : 0), y, y > 9 ? '#6b5434' : '#7d6844'); q.px(x + 2, 11, '#c9a96a'); q.px(x, 11, '#c9a96a'); }
    }
    if (kind === 'wreck') {
      // sprung planks, a hole with ragged ends, the stern gone
      q.poly([15, 9, 21, 8, 22, 12, 17, 13], '#231a18'); q.px(15, 9, s.light); q.px(18, 9, s.light); q.px(21, 12, s.base); q.px(17, 12, s.base); q.px(20, 9, s.hi);
      for (const [x, y] of [[30, 3], [30, 4], [29, 3], [30, 5], [29, 4], [28, 3], [30, 7], [30, 6]] as const) q.px(x, y, null);
      q.line(24, 8, 29, 9, s.deep); q.px(6, 9, s.deep); q.px(7, 9, s.deep); q.px(9, 11, '#6f8a55'); q.px(10, 11, '#6f8a55'); q.px(12, 12, '#6f8a55');
    }
  }, false);
  if (land) { for (let x = 2; x < 30; x++) { const h = Math.round(1.2 + 1.2 * Math.sin(x * 0.6) ** 2); if (low(x) > 11) for (let j = 0; j < h; j++) p.px(x, 14 - j, j === h - 1 ? '#efcf96' : '#dfb676'); } }
  else {
    // it sits in the water: the lowest strake is under, a broken line of light round it
    for (let x = 0; x < 32; x++) { const b = low(Math.max(1, Math.min(30, x))); if (b >= 12) { p.px(x, 13, '#24445e'); p.px(x, 14, '#24445e70'); } if (x % 7 < 4) p.px(x, b >= 12 ? 14 : b + 2, '#a9dcda'); }
    p.rect(9, 15, 14, 1, '#1f3b5a50');
  }
  return p;
}
const boats = new Map<string, Pix>();
for (const [id, ox] of [['boat_l', 0], ['boat_r', 16]] as const) prop(id, 3, (p, _f, v = 0) => {
  const kind = (['oars', 'tarp', 'wreck'] as const)[(v & 15) % 3]!, g = G(v), key = `${kind}${g === ON.water}`;
  let b = boats.get(key);
  if (!b) boats.set(key, (b = boat(kind, g !== ON.water)));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = b.get(x + ox, y); if (c) p.px(x, y, c); }
}, { pick: (_at, tx, ty) => { const x = tx - (ox ? 1 : 0); return (x * 2 + ty) % 3; } });

// ---------------------------------------------------------------- figures of stone
const small = T.statue!;
/** The watcher: `upper` what stands in the cell above; `gone` what has broken off (1 the head, 2 all from the hips up). */
function watcher(p: Pix, upper: boolean, gone: 0 | 1 | 2, sand: boolean): void {
  const s: Tone = sand ? { deep: '#6e4f38', dark: '#94704f', base: '#b99368', light: '#d6b384', hi: '#ecd3a8' } : GREY;
  const w = new Pix(16, 32), ink = darken(s.deep, 0.5);
  piece(w, ink, (q) => {
    q.rect(2, 28, 12, 3, s.base); q.rect(2, 28, 12, 1, s.hi); q.rect(11, 29, 3, 2, s.dark); q.rect(2, 30, 12, 1, s.dark);
    // the cloak: narrow at the shoulders, wide at the hem, folds running down
    const top = gone === 2 ? 20 : 11, half = (y: number): number => (y < 13 ? 2.6 + (y - 11) * 0.8 : y < 19 ? 3.9 - (y - 13) * 0.12 : 3.2 + (y - 19) * 0.16);
    for (let y = top; y < 28; y++) {
      const h = half(y);
      for (let x = Math.round(7 - h); x < Math.round(7 + h); x++) { if (gone === 2 && y < 20 + ((x * 5) % 3)) continue; const t = (x + 0.5 - 7) / h; q.px(x, y, t < -0.66 ? s.hi : t < -0.15 ? s.light : t < 0.4 ? s.base : s.dark); }
    }
    for (const [x, y0, x1] of [[5, 19, 4], [8, 18, 8], [6, 22, 6]] as const) q.line(x, Math.max(y0, top + 2), x1, 27, s.deep);
    if (gone === 2) return;
    q.line(4, 13, 7, 16, s.dark); q.rect(7, 16, 5, 2, s.light); q.rect(7, 18, 5, 1, s.deep); q.rect(7, 16, 5, 1, s.hi);
  });
  if (gone !== 2) piece(w, ink, (q) => { q.rect(12, gone ? 9 : 3, 1, gone ? 19 : 25, s.light); if (!gone) { q.ell(12.5, 3, 2, 2, s.base); q.px(11, 2, s.hi); q.px(12, 1, s.hi); q.px(12, 3, s.deep); } });
  if (gone !== 2) { w.rect(10, 16, 3, 2, s.light); w.rect(10, 16, 3, 1, s.hi); w.rect(10, 18, 2, 1, s.deep); }
  if (!gone) piece(w, ink, (q) => {
    // a hood drawn to a point, the face in its shade
    q.ell(7, 7.4, 3, 3.6, s.base); q.px(7, 3, s.light); q.px(6, 4, s.hi); q.rect(4, 6, 1, 4, s.hi); q.rect(5, 4, 1, 2, s.hi); q.rect(9, 6, 1, 4, s.dark);
    q.rect(5, 6, 4, 4, s.deep); q.rect(6, 7, 2, 3, s.light); q.px(6, 7, ink); q.px(8, 7, ink); q.px(7, 9, s.dark);
  }, false);
  const oy = upper ? 0 : 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x, y + oy); if (c) p.px(x, y, c); }
  if (upper || !gone) return;
  // the missing part lies at the foot, half in the ground
  if (gone === 1) piece(p, ink, (q) => { q.ell(12, 12.6, 3, 2.8, s.base); q.rect(10, 10, 3, 1, s.hi); q.px(9, 12, s.hi); q.rect(11, 12, 3, 2, s.deep); q.px(12, 13, s.light); });
  else piece(p, ink, (q) => { q.poly([8, 15, 9, 10, 12, 9, 15, 11, 15, 15], s.base); q.rect(9, 10, 4, 1, s.hi); q.rect(13, 12, 2, 3, s.dark); q.line(10, 11, 10, 15, s.light); });
  if (sand) banked(p, 0, 15, 2, { deep: '#c0965a', dark: '#cc9c58', base: '#d9ac66', light: '#e2b872', hi: '#f1d69b' }, gone);
}
prop('statue', 3, (p, f, v = 0) => { const k = v & 3; if (!k) small(p, f, 0); else watcher(p, false, k === 1 ? 0 : k === 2 ? 1 : 2, G(v) === ON.sand); }, { wild: true, pick: (_at, tx, ty) => ((tx + ty) & 1 ? 1 : hash(tx, ty, 917) < 0.6 ? 2 : 3) });
T.statue_top = (p, _f, v = 0) => watcher(p, true, (v & 3) === 1 ? 0 : 1, G(v) === ON.sand);
// the giant of the turnip field: a root as wide as its cell, a sheaf of leaves above it
const giantTurnip = (p: Pix, oy: number): void => {
  const w = new Pix(16, 32);
  piece(w, '#3c2436', (q) => {
    q.ell(8, 25, 7, 6, '#ead9cc'); q.map((x, y) => { const d = Math.hypot(x - 5.5, y - 22); return y < 24 + Math.sin(x * 0.9) * 0.9 ? (d < 3.4 ? '#e3a6c4' : x > 11 ? '#8a4a72' : '#b0628e') : x > 11 || y > 29 ? '#c9b0a4' : d < 5 ? '#fbf1e6' : undefined; });
    q.rect(5, 27, 3, 1, '#c9b0a4'); q.rect(9, 29, 2, 1, '#a88f86');
  });
  for (const [x1, y1, c, l] of [[2, 11, '#4f8f4a', '#7fb85f'], [14, 11, '#3f7a42', '#5f9a4e'], [5, 6, '#5f9a4e', '#8cc070'], [11, 6, '#4f8f4a', '#6fa857'], [8, 4, '#6fa857', '#a5d07c']] as const) piece(w, '#24452c', (q) => {
    // a stalk and a long leaf with a pale rib
    for (let t = 0; t <= 1; t += 0.04) { const x = 8 + (x1 - 8) * t * (1.35 - 0.35 * t), y = 20 + (y1 - 20) * t; q.px(x, y, '#cfd9a0'); if (t > 0.3) { const r = 2.1 * Math.sin(((t - 0.3) / 0.7) * 2.7); q.ell(x + 0.5, y + 0.5, Math.max(0.6, r), 1, c); } }
    for (let t = 0.4; t <= 0.9; t += 0.05) q.px(8 + (x1 - 8) * t * (1.35 - 0.35 * t), 20 + (y1 - 20) * t, l);
  }, false);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x, y + oy); if (c) p.px(x, y, c); }
};
prop('turnip_giant', 1, (p) => giantTurnip(p, 16));
T.turnip_giant_top = (p) => giantTurnip(p, 0);
/** What reaches into the cell above a thing, drawn over whoever walks behind; null when it is low enough. */
export function propTop(id: string, v: number): string | null {
  if (id === 'scarecrow' || id === 'turnip_giant') return `${id}_top`;
  return id === 'statue' && ((v & 3) === 1 || (v & 3) === 2) ? 'statue_top' : null;
}

// ---------------------------------------------------------------- chairs, fires
prop('chair', 3, (p, _f, v = 0) => {
  const k = v & 3;
  piece(p, '#2b1d15', (q) => {
    if (k === 0) {
      // from the front: slatted back, a seat of rushes
      for (const x of [4, 11]) { q.rect(x, 2, 1, 12, x === 4 ? WOOD.light : WOOD.dark); q.px(x, 1, WOOD.hi); }
      for (const y of [2, 4, 6]) { q.rect(5, y, 6, 1, WOOD.light); }
      q.rect(4, 8, 8, 3, '#c4a35c'); q.rect(4, 8, 8, 1, '#ddc381'); q.rect(6, 9, 1, 2, '#a08243'); q.rect(9, 9, 1, 2, '#a08243'); q.rect(4, 11, 8, 1, WOOD.dark); q.rect(4, 12, 1, 3, WOOD.base); q.rect(11, 12, 1, 3, WOOD.dark);
      return;
    }
    // from the side, its back away from the fire
    q.rect(4, 1, 2, 14, WOOD.base); q.rect(4, 1, 1, 14, WOOD.light); q.px(4, 1, WOOD.hi); q.rect(6, 3, 1, 4, WOOD.dark);
    q.rect(5, 8, 7, 2, '#c4a35c'); q.rect(5, 8, 7, 1, '#ddc381'); q.rect(5, 10, 7, 1, WOOD.dark); q.rect(11, 10, 1, 5, WOOD.dark); q.rect(8, 11, 1, 3, WOOD.deep); q.rect(6, 12, 5, 1, WOOD.dark);
    if (k === 2) q.mirror();
  });
}, { pick: (at) => (at(2, 0) === 'chair' ? 1 : at(-2, 0) === 'chair' ? 2 : 0) });
prop('brazier_cold', 2, (p, _f, v = 0) => {
  const k = v & 1;
  // the bowl has slid off its three legs; its ash lies in front of it
  spot(p, k ? 4.6 : 11, 12.6, 4.6, 2.4, 61, (d) => (d > 0.7 ? '#8a849090' : '#a39da8'), 0.24);
  piece(p, '#17141b', (q) => {
    const I: Tone = { deep: '#24222c', dark: '#37353f', base: '#55525f', light: '#7d7a88', hi: '#aaa7b4' };
    q.line(5, 3, 3, 14, I.base); q.line(8, 3, 8, 11, I.dark); q.line(6, 3, 12, 14, I.dark); q.rect(4, 2, 6, 1, I.light); q.line(4, 10, 10, 10, I.dark);
    // seen into from the side
    q.ell(9.6, 9.4, 4.4, 3.8, I.base); q.ell(8.4, 8.4, 2.6, 2.2, I.light); q.ell(11.2, 10.4, 2.4, 3.1, I.hi); q.ell(11.5, 10.5, 1.8, 2.5, I.deep); q.px(11, 12, '#8a8490');
    if (k) q.mirror();
  });
  for (const [x, y] of [[13, 13], [10, 14], [14, 11]] as const) p.px(k ? 15 - x : x, y, '#5a5462');
});
prop('mushroom_glow', 3, (p, f, v = 0) => {
  const k = v % 4 % 3, on = G(v) === ON.snow ? '#4fb6c2' : '#7fe0d8';
  // the light lies on the ground round them, wider when they breathe
  const [gx, gy] = [[8, 11], [7, 12], [9, 11]][k]!;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot((x + 0.5 - gx!) / 7.4, (y + 0.5 - gy!) / 4); if (d < 1) p.px(x, y, `${on}${d < 0.55 ? (f ? '58' : '44') : f ? '30' : '1e'}`); }
  const one = (q: Pix, x: number, y: number, w: number, h: number): void => {
    q.rect(x - 1, y, 2, h, '#d9e6dc'); q.rect(x, y, 1, h, '#9fb9b8');
    q.ell(x, y - w * 0.12, w / 2, w * 0.36, '#3b9aa3'); q.map((a, b, c) => (c !== '#3b9aa3' ? undefined : b < y - w * 0.22 && a < x + w * 0.1 ? (f ? '#d8fbf4' : '#a5ebe4') : b < y ? '#6fcfcf' : undefined)); q.px(x + (w > 5 ? 1 : 0), Math.round(y - w * 0.2), '#e8fffb');
  };
  piece(p, '#1b3540', (q) => { for (const [x, y, w, h] of [[[6, 8, 7, 6], [12, 11, 5, 3]], [[3, 12, 4, 3], [13, 11, 4, 4], [8, 7, 7, 7]], [[9, 6, 8, 8], [4, 11, 4, 3], [13, 12, 3, 2]]][k]!) one(q, x!, y!, w!, h!); });
});
prop('lava_vent', 1, (p, f) => {
  // a cone of slag with a glowing mouth; steam or smoke drifts off it to the right
  piece(p, '#17141b', (q) => {
    q.poly([1, 15, 3, 11, 5, 7, 11, 7, 13, 10, 15, 15], CINDER.base); q.poly([1, 15, 3, 11, 5, 7, 7, 8, 5, 15], CINDER.light); q.poly([10, 9, 11, 7, 13, 10, 15, 15, 11, 15], CINDER.dark);
    q.ell(8, 7.4, 3.4, 1.8, CINDER.hi); q.ell(8, 7.6, 2.5, 1.2, f % 2 ? '#e58a3c' : '#c4693e'); q.px(7, 7, f % 2 ? '#fbe08a' : '#f1a64e'); q.px(8, 7, '#f1a64e');
    q.line(9, 9, 10, 12, '#c4693e'); q.px(10, 13, '#f1a64e'); q.px(4, 11, CINDER.hi); q.px(6, 12, CINDER.dark);
  });
  for (let i = 0; i < 2; i++) { const t = ((f + i * 1.7) % 4) / 4, y = 5 - t * 5, x = 8 + Math.sin(t * 5) * 1.4 + t * 2, r = 1.2 + t; p.ell(x, y, r, r * 0.8, t > 0.6 ? '#d8dce044' : '#e6eaee80'); }
});
// ---------------------------------------------------------------- the north
{
  // trees the wind has killed: three of them, all bowed towards the south-east
  const D: Tone = { deep: '#4b4038', dark: '#6b5d50', base: '#978777', light: '#bfb09b', hi: '#ddd1bd' };
  const trees: readonly (readonly (readonly [number[], number, number])[])[] = [
    [[[6, 31, 7, 22, 12, 14, 20, 10, 30, 8], 2.4, 0.6], [[8, 21, 14, 20, 20, 17, 27, 18], 1, 0.4], [[11, 15, 14, 8, 20, 4], 1, 0.4], [[19, 10, 24, 14, 29, 14], 0.7, 0.4], [[14, 8, 12, 4], 0.6, 0.4]],
    [[[7, 31, 7, 20, 10, 11, 14, 5], 2.2, 0.7], [[7, 21, 13, 17, 21, 16, 25, 13], 1.2, 0.4], [[9, 13, 16, 10, 24, 6], 1, 0.4], [[14, 5, 20, 2], 0.5, 0.4], [[17, 16, 22, 20], 0.5, 0.4]],
    [[[6, 31, 8, 24, 9, 17], 2.8, 2], [[9, 18, 15, 13, 23, 11, 29, 12], 1.4, 0.4], [[14, 14, 18, 8, 23, 6], 0.8, 0.4], [[8, 24, 14, 24, 18, 22], 0.8, 0.4]],
  ];
  const upright: typeof trees = [
    [[[25, 31, 24, 20, 26, 9, 30, 3], 2.4, 0.6], [[24, 20, 20, 15, 19, 10], 1, 0.4], [[25, 14, 29, 12, 31, 9], 0.8, 0.4], [[21, 16, 16, 15], 0.5, 0.4]],
    [[[25, 31, 25, 22, 23, 14], 2.8, 1.8], [[24, 21, 28, 16, 31, 15], 1, 0.4], [[23, 15, 26, 8, 30, 5], 1, 0.4], [[23, 17, 19, 12], 0.6, 0.4]],
    [[[25, 31, 24, 21, 27, 12, 31, 7], 2.2, 0.8], [[24, 22, 19, 19, 17, 14], 0.9, 0.4], [[25, 17, 23, 9, 25, 4], 0.9, 0.4]],
  ];
  const memo = new Map<string, Pix>();
  const whole = (west: boolean, k: number): Pix => {
    const key = `${west}${k}`, had = memo.get(key);
    if (had) return had;
    const p = new Pix(32, 32), x0 = west ? 25 : 7;
    // blue shade thrown down and to the right, like the pines'
    for (let x = x0 - 3; x < Math.min(32, x0 + 9); x++) for (let y = 28; y < 32; y++) { const d = Math.hypot((x - x0 - 2) / 6.4, (y - 29.6) / 2); if (d < 1) p.px(x, y, '#4d74a44c'); }
    piece(p, '#2f2a2c', (q) => {
      for (const [pts, a, b] of (west ? upright : trees)[k]!) stick(q, pts, a, b, D);
      // roots that grip, bark torn off in strips
      q.line(x0 - 2, 29, x0 - 4, 31, D.base); q.line(x0 + 2, 29, x0 + 4, 31, D.dark); q.px(x0, 26, D.deep); q.px(x0, 25, D.deep); q.px(x0 - 1, 23, D.hi);
    });
    // snow along the upper side of the boughs and against the trunk
    for (let x = 0; x < 32; x++) for (let y = 1; y < 26; y++) { const c = p.get(x, y); if (c && c[0] === '#' && c.length === 7 && c !== '#2f2a2c' && p.get(x, y - 1) === '#2f2a2c' && hash(x >> 2, k, 371) < 0.6) p.px(x, y - 1, SNOW.hi); }
    for (let x = x0 - 6; x < x0 + 5; x++) { if (x < 0 || x > 31) continue; const h = Math.round(2.6 * Math.cos((x - x0 + 1) / 7 * Math.PI / 2 * 1.1)); for (let j = 0; j < h; j++) p.px(x, 31 - j, j === h - 1 ? SNOW.hi : SNOW.light); }
    memo.set(key, p);
    return p;
  };
  for (const west of [false, true]) for (const ox of [0, 1]) for (const oy of [0, 1]) prop(`bentdead${west ? 'w' : ''}_${ox}${oy}`, 3, (p, _f, v = 0) => {
    const q = whole(west, (v & 3) % 3);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(ox * 16 + x, oy * 16 + y); if (c) p.px(x, y, c); }
  }, { pick: (_at, tx, ty) => { const a = tx - ox, b = ty - oy; return (a * 2 + b + (hash(a, b, 373) < 0.5 ? 0 : 1)) % 3; } });
}
T.thaw = (p, _f, v = 0) => {
  p.fill('#7a5f4b');
  for (let i = 0; i < 5; i++) { const x = Math.floor(hash(i, v, 411) * 15), y = Math.floor(hash(i, v, 412) * 16); p.px(x, y, '#6c5342'); p.px(x + 1, y, '#6c5342'); if (i < 2) p.px((x + 7) % 16, (y + 5) % 16, '#8d705a'); }
  if (v === 1) { p.ell(9, 9, 3.6, 1.8, '#6a5140'); p.px(4, 4, '#7f9450'); p.px(5, 3, '#a7bd72'); }
  if (v === 2) { p.rect(4, 6, 2, 1, '#b0a090'); p.rect(4, 7, 2, 1, '#54433a'); p.rect(10, 12, 2, 1, '#b0a090'); }
};
/** Sawn blocks of lake ice in store, straw between them. */
T.ice_stack = (p, _f, v = 0) => {
  const k = v & 3, S = STRAW;
  const block = (q: Pix, x: number, y: number, w: number, h: number): void => { q.rect(x, y, w, 2, '#eef9fb'); q.rect(x, y + 2, w, h - 2, '#b7dcea'); q.rect(x + w - 2, y + 2, 2, h - 2, '#83b4d0'); q.rect(x, y + h - 1, w, 1, '#83b4d0'); q.line(x + 1, y + h - 2, x + 3, y + 3, '#e4f6fa'); };
  piece(p, '#2c4a66', (q) => {
    if (k === 0) { block(q, 1, 9, 7, 6); block(q, 8, 9, 7, 6); block(q, 4, 2, 7, 6); }
    else if (k === 1) { block(q, 1, 8, 9, 7); block(q, 10, 10, 5, 5); block(q, 2, 2, 7, 5); }
    else if (k === 2) { block(q, 2, 9, 12, 6); block(q, 1, 3, 6, 5); block(q, 8, 3, 7, 5); }
    else { block(q, 1, 9, 7, 6); block(q, 8, 8, 7, 7); }
  });
  const y = [8, 7, 8, 8][k]!;
  for (let x = 1; x < 15; x++) if (hash(x, k, 421) < 0.8) { p.px(x, y, hash(x, k, 422) < 0.5 ? S.light : S.base); if (hash(x, k, 423) < 0.3) p.px(x, y + 1, S.dark); }
  for (const x of [2, 9, 13]) { p.px(x, 15, S.light); p.px(x + 1, 15, S.base); }
};
RULES.set('ice_stack', { looks: 4, set: new Set() });

// ---------------------------------------------------------------- lines on the ground, thin air
prop('sand_ripple', 4, (p, _f, v = 0) => {
  // the wind's lines run on from tile to tile and die away at the ends of the field
  const l = !(v & JL), r = !(v & JR), u = !(v & JU), d = !(v & JD), k = v & 3;
  for (let i = 0; i < 3; i++) for (let x = 0; x < 16; x++) {
    const y = 3 + i * 5 + Math.round(Math.sin((x * Math.PI) / 8 + i * 0.9) * 1.1);
    const in0 = l ? 2 + ((i * 5 + k * 3) % 7) + (u && i === 0 ? 3 : 0) : -1, in1 = r ? 13 - ((i * 3 + k * 5) % 6) - (d && i === 2 ? 3 : 0) : 17;
    if (x < in0 || x > in1) continue;
    // a line breaks here and there, never in the same place on the next tile
    const gap = (k * 5 + i * 6 + 2) % 16; if (x >= gap && x < gap + (k === 3 ? 0 : 2)) continue;
    const thin = x < in0 + 2 || x > in1 - 2;
    p.px(x, y, thin ? '#efce9266' : '#f0d296'); p.px(x, y + 1, thin ? '#b98a4f55' : '#c4965a');
  }
}, { axes: 'hv' });
const hoar = T.floor_frost!;
prop('floor_frost', 2, (p, f, v = 0) => {
  if (G(v) !== ON.water) { hoar(p, f, 0); return; }
  // under a fall there is no frost: rings of foam that open away from it
  for (const [cx, cy, rx, ry, a, b] of (v & 1 ? [[6, 1, 7, 4, 0.3, 2.7], [10, 5, 5, 5, 0.5, 2.3], [4, 9, 4, 3, 0.4, 2.8]] : [[9, 1, 7, 5, 0.4, 2.8], [5, 6, 5, 4, 0.6, 2.7], [12, 9, 3, 3, 0.3, 2.4]]) as number[][])
    for (let t = a!; t <= b!; t += 0.06) { if (Math.sin(t * 9 + cx!) < -0.55) continue; const x = cx! + Math.cos(t) * rx!, y = cy! + Math.sin(t) * ry!; p.px(x, y, '#eefaf8'); if (t > a! + 0.4 && t < b! - 0.4) p.px(x, y + 1, '#a9d8e0'); }
}, { wild: true });
prop('mist', 3, (p, _f, v = 0) => {
  // tongues of fog with a closed edge: lit above, thin below, running on where the next cell is fog too
  const l = !(v & JL), r = !(v & JR), k = v % 4 % 3;
  const tongues = ([[[9, 5.5, 8, 2.6], [5, 11, 7, 2.2]], [[6, 4.5, 7, 2.2], [10, 10, 8, 2.9]], [[8, 7.5, 9, 3.4], [11, 13, 5, 1.5]]] as const)[k]!;
  const inside = (x: number, y: number): boolean => tongues.some(([cx, cy, rx, ry]) => {
    const nx = (x + 0.5 - cx) / (((x < cx ? l : r)) ? rx * 0.86 : rx * 2), ny = (y + 0.5 - cy - Math.sin(x * 0.8 + k) * 0.5) / ry;
    return nx * nx + ny * ny <= 1;
  });
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (inside(x, y)) p.px(x, y, !inside(x, y - 1) ? '#ffffff90' : !inside(x, y + 1) ? '#c3d3df60' : inside(x, y - 2) && inside(x, y + 2) ? '#e6eff480' : '#eef5f878');
}, { axes: 'h' });
/** The bale that has gone grey: slumped to one side, its cord burst. */
T.sheaf_grey = (p) => {
  const s: Tone = { deep: '#6a6048', dark: '#877b5c', base: '#a89b74', light: '#c4b88e', hi: '#ddd2a8' };
  spot(p, 9.5, 13.6, 6.4, 2, 91, () => SHADE2);
  piece(p, '#4a4230', (q) => {
    bale(q, 2, 5, 12, 9, s, 6);
    q.rect(2, 5, 4, 1, null); q.rect(2, 6, 2, 1, null); q.rect(12, 5, 2, 2, null);
    q.poly([12, 14, 12, 8, 15, 12, 15, 14], s.base); q.px(13, 10, s.light); q.px(14, 13, s.dark);
  });
  for (const [x, y, a, b] of [[4, 6, 2, 3], [7, 5, 7, 2], [10, 5, 12, 3], [13, 9, 15, 7], [2, 12, 0, 10]] as const) { p.line(x, y, a, b, s.hi); }
  p.line(5, 9, 3, 14, s.deep); p.px(2, 15, s.deep); p.px(10, 11, '#6fa857'); p.px(11, 10, '#8cc070');
};
/** Salt that ran out of the sack to the west and into the joints of the paving. */
T.salt_spill = (p) => {
  spot(p, 5, 10, 5.4, 3, 93, (d, x, y) => (d > 0.8 ? '#c9ccce' : hash(x, y, 94) < 0.18 ? '#d5d8da' : '#eef0ee'), 0.3);
  for (const [x, y] of [[0, 9], [0, 10], [1, 9], [10, 9], [11, 9], [12, 10], [9, 12], [13, 12], [11, 6], [7, 5], [3, 14], [6, 14]] as const) p.px(x, y, '#e3e6e6');
  for (let x = 9; x < 15; x++) if (x % 3) p.px(x, 11, '#d5d8da');
  p.px(4, 8, '#ffffff'); p.px(5, 8, '#ffffff');
};
/** The goat's seesaw: one long plank over a stone, its west end on the ground. Two tiles. */
const seesaw = (x0: number): TilePainter => (p) => {
  const w = new Pix(32, 16);
  for (let x = 3; x < 30; x++) w.px(x, 14, x > 15 ? SHADE2 : SHADE);
  piece(w, darken(GREY.deep, 0.45), (q) => crag(q, GREY, 16, 11.4, 4.6, 3.8, 5));
  piece(w, '#2b1d15', (q) => { for (let x = 1; x < 31; x++) { const y = Math.round(12 - x * 0.27); q.px(x, y, WOOD.hi); q.px(x, y + 1, x % 7 === 3 ? WOOD.base : WOOD.light); q.px(x, y + 2, WOOD.dark); } for (const x of [4, 27]) q.px(x, Math.round(12 - x * 0.27) + 1, WOOD.deep); }, false);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x + x0, y); if (c) p.px(x, y, c); }
};
T.seesaw_w = seesaw(0); T.seesaw_e = seesaw(16);
/** A pit prop blown out of the mountain: squared timber, split at one end, sooty. */
T.mine_beam = (p, _f, v = 0) => {
  const S: Tone = { deep: '#3a2a22', dark: '#57402f', base: '#7a5c42', light: '#9c7a58', hi: '#bd9a72' }, pts = ([[2, 4, 13, 12], [14, 5, 2, 11], [3, 12, 13, 5]] as const)[v % 3]!;
  spot(p, 9, 12, 6, 2.4, 95 + v, () => SHADE2);
  piece(p, '#231813', (q) => {
    const [x0, y0, x1, y1] = pts, n = 26;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; q.rect(x, y - 1, 1, 1, S.hi); q.rect(x, y, 1, 2, i % 9 === 4 ? S.dark : S.base); q.rect(x, y + 2, 1, 1, S.dark); }
    q.px(x1 + Math.sign(x1 - x0), y1 - 1, S.light); q.px(x1 + 2 * Math.sign(x1 - x0), y1, S.light); q.px(x1 + Math.sign(x1 - x0), y1 + 2, S.dark);
    q.rect(x0, y0 - 1, 2, 4, S.light); q.px(x0, y0 + 1, S.dark);
  });
};
RULES.set('mine_beam', { looks: 3, set: new Set(), pick: (_at, tx, ty) => (tx + ty) % 3 });
