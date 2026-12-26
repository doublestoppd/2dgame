// Trees, painted whole.
//
// A tree is one picture of 28 x 32 px that stands on its cell and reaches into
// the cell above. It may lean a few pixels over its neighbours, so crowns in a
// wood close into one roof and no two rows line up; trunks show only along
// the lower edge. The renderer lays the lower half down with the objects and
// the upper half with the foreground, over whoever walks behind it.
//
// Where the cell above is taken, or belongs to the next screen, the tree is a
// short one that fits its own cell. Each look is painted once and cached.

import type { GameMap } from '../../core/mapFormat';
import { tileInfo, toCanvas, type Img } from './autotile';
import { darken, hash, mix, Pix } from './draw';
import { fern } from './props';
import { inMass } from './terrain';
import { TILE_PAINTERS, TILE_TOPS, TILE_VARIANTS } from './tiles';

/** Size of a picture, and where the upper left corner of the upper cell lies in it. */
export const TREE_W = 28, TREE_H = 32, TREE_X = 6;

export interface Leaf { deep: string; dark: string; base: string; light: string; hi: string }
interface Bark { dark: string; base: string; light: string }
const BROAD: Leaf = { deep: '#1f4034', dark: '#2c5a41', base: '#3f7a4e', light: '#5f9a4e', hi: '#8cc070' };
const BROAD2: Leaf = { deep: '#234531', dark: '#33623f', base: '#4a8549', light: '#6da350', hi: '#9ccb70' };
const PINE: Leaf = { deep: '#18352f', dark: '#26503f', base: '#37694a', light: '#4f8a52', hi: '#7db169' };
const SNOWY: Leaf = { deep: '#1d3a38', dark: '#2a4f48', base: '#3d6a5c', light: '#5a8a70', hi: '#7fae8a' };
const VEIL: Leaf = { deep: '#234a6a', dark: '#2a6f86', base: '#3b9aa3', light: '#65c7c9', hi: '#b8f0ec' };
const SWAMP: Leaf = { deep: '#293e39', dark: '#3f5a45', base: '#5a7350', light: '#7a9466', hi: '#a7bd72' };
const FROND: Leaf = { deep: '#1f4a35', dark: '#2f6a48', base: '#4a8a55', light: '#7fb86a', hi: '#b0d98a' };
const WOOD: Bark = { dark: '#553c28', base: '#7a5a3c', light: '#9c7650' };
const PINEWOOD: Bark = { dark: '#46352a', base: '#6b4f3a', light: '#8d6b4c' };
const VEILWOOD: Bark = { dark: '#33233f', base: '#5a4070', light: '#7a5a96' };
const SWAMPWOOD: Bark = { dark: '#35302a', base: '#5a5242', light: '#7a705a' };
const PALMWOOD: Bark = { dark: '#7a5638', base: '#a57a52', light: '#c99a68' };
const DEADWOOD: Bark = { dark: '#4a3b35', base: '#7a6658', light: '#a8937d' };

// ---------------------------------------------------------------- brushes
/** Pixels that stand alone take the colour of what is round them: leaves are patches, never dust. */
function settle(p: Pix, inside: Uint8Array): void {
  const src = p.d.slice();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const i = y * p.w + x, c = src[i];
    if (!inside[i] || c == null) continue;
    const near: string[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const n = x + dx < 0 || x + dx >= p.w || y + dy < 0 || y + dy >= p.h ? null : src[(y + dy) * p.w + x + dx]; if (n != null) near.push(n); }
    if (near.length > 2 && !near.includes(c)) p.d[i] = near.sort((a, b) => near.filter((n) => n === b).length - near.filter((n) => n === a).length)[0]!;
  }
}
/** Which clump of leaves a pixel is in: -1 lower right .. 1 upper left of it. */
function clump(x: number, y: number, seed: number): number {
  let best = 99, bx = 0, by = 0;
  const gx = Math.floor(x / 4), gy = Math.floor(y / 3);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = (gx + i + 0.5 + (hash(gx + i, gy + j, seed) - 0.5) * 0.7 + (gy + j & 1 ? 0.25 : -0.25)) * 4, cy = (gy + j + 0.5 + (hash(gx + i, gy + j, seed + 1) - 0.5) * 0.6) * 3;
    const ex = x + 0.5 - cx, ey = y + 0.5 - cy, d = ex * ex + ey * ey * 1.7;
    if (d < best) { best = d; bx = ex; by = ey; }
  }
  return Math.max(-1, Math.min(1, -(bx * 0.4 + by * 0.75)));
}
type Lobe = readonly [cx: number, cy: number, rx: number, ry: number];
/** A crown: lobes from back to front, each a dome in the light of the whole. */
export function crown(p: Pix, lobes: readonly Lobe[], l: Leaf, seed: number): Uint8Array {
  let x0 = 99, x1 = 0, y0 = 99, y1 = 0;
  for (const [cx, cy, rx, ry] of lobes) { x0 = Math.min(x0, cx - rx); x1 = Math.max(x1, cx + rx); y0 = Math.min(y0, cy - ry); y1 = Math.max(y1, cy + ry); }
  const inside = new Uint8Array(p.w * p.h), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
  for (const [cx, cy, rx, ry] of lobes)
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(p.h - 1, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(p.w - 1, cx + rx); x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
      const c = clump(x, y, seed);
      if (d > 1 + (c > 0 ? 0.06 : -0.12)) continue;
      const big = -(((x + 0.5 - mx) / hx) * 0.5 + ((y + 0.5 - my) / hy) * 0.8), own = -(nx * 0.55 + ny * 0.85);
      const v = big * 0.5 + own * 0.5 + c * 0.24;
      inside[y * p.w + x] = 1;
      p.px(x, y, v > 0.68 ? l.hi : v > 0.26 ? l.light : v > -0.2 ? l.base : v > -0.56 ? l.dark : l.deep);
    }
  settle(p, inside);
  return inside;
}
/** A trunk with a flare at its foot and the shade of the crown on it. */
function trunk(p: Pix, x: number, y0: number, y1: number, w: number, b: Bark, shade = 3): void {
  for (let y = y0; y <= y1; y++) for (let i = 0; i < w; i++) p.px(x + i, y, y < y0 + shade ? (i ? darken(b.dark, 0.25) : b.dark) : i === 0 ? b.light : i === w - 1 || (w > 3 && i === w - 2 && y % 3 === 0) ? b.dark : b.base);
  p.px(x - 1, y1, b.base); p.px(x + w, y1, b.dark); p.px(x - 1, y1 - 1, b.light);
  if (w > 2) { p.px(x - 2, y1, b.dark); p.px(x + w, y1 - 1, b.dark); p.px(x + w + 1, y1, b.dark); }
}
/** The rim: dark against the open, leaf green where another tree stands behind or beside. */
function rim(p: Pix, l: Leaf, open: number): void {
  const src = p.d.slice(), at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && src[y * p.w + x] != null;
  const ink = darken(l.deep, 0.45), soft = darken(l.deep, 0.12);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (at(x, y) || !(at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) continue;
    const w = x < 8 && open & WEST, e = x > 19 && open & EAST, n = y < 13 && open & NORTH;
    p.px(x, y, w || e || n ? soft : ink);
  }
}
/** Neighbours that are trees too. */
export const WEST = 1, EAST = 2, NORTH = 4;

// ---------------------------------------------------------------- the kinds
type Paint = (p: Pix, v: number, open: number) => void;
interface Kind { looks: number; tall: Paint; low: Paint; leaf: Leaf }
const M = 14; // the middle of the picture

const BROAD_TALL: readonly (readonly Lobe[])[] = [
  // a round oak
  [[14, 8, 6.6, 6.4], [7.9, 12, 4.6, 4.8], [20, 11.6, 4.6, 5], [14, 13.4, 7, 6], [8.6, 18, 5, 4.8], [19.4, 18, 5, 4.6], [14, 19.4, 6, 5]],
  // a tall one, a little to the left at the top
  [[13, 6.4, 5.2, 5.4], [17.4, 10, 4.6, 4.8], [9.4, 11, 4.4, 4.6], [14, 13, 6, 5.6], [9.2, 17.4, 4.6, 4.6], [18.8, 17, 4.6, 5], [13.6, 19.8, 5.8, 4.8]],
  // a broad one with two heads
  [[9.6, 10.6, 5.6, 5.4], [18.4, 9, 5.8, 5.8], [5.6, 15.4, 4, 4.2], [22.4, 14.6, 4, 4.6], [14, 14.2, 7.4, 5.2], [9, 18.8, 5.4, 4.4], [19, 18.8, 5.4, 4.6], [14, 20, 5, 4.4]],
  // a young one, more trunk to be seen
  [[14.6, 10.6, 5, 4.8], [10, 14, 4, 4], [18.6, 14.4, 4, 4], [14, 17, 6, 4.8]],
];
const BROAD_LOW: readonly (readonly Lobe[])[] = [
  [[14, 21.6, 5.8, 4.6], [9.4, 23, 4, 4], [18.8, 23, 4, 4], [14, 24, 5.8, 3.8]],
  [[11.6, 21.4, 4.8, 4.4], [17.2, 22.2, 4.6, 4.4], [9, 24, 3.8, 3.4], [19.4, 24.2, 3.6, 3.4], [14, 24.4, 5.4, 3.4]],
  [[15.2, 21.4, 5, 4.4], [10.6, 22.8, 4.4, 4.2], [18.6, 23.8, 3.8, 3.6], [13.6, 24.2, 5.2, 3.4]],
];
function broad(l: Leaf, l2: Leaf, b: Bark, extra?: (p: Pix, v: number, tall: boolean) => void): Pick<Kind, 'tall' | 'low'> {
  return {
    tall(p, v, open) {
      const x = [12, 12, 12, 12][v]!, w = v === 3 ? 3 : 4;
      trunk(p, x, v === 3 ? 20 : 22, 30, w, b, v === 3 ? 3 : 4);
      crown(p, BROAD_TALL[v]!, v === 1 || v === 3 ? l2 : l, 90 + v);
      extra?.(p, v, true);
      rim(p, l, open);
    },
    low(p, v, open) {
      trunk(p, 12, 26, 30, 4, b, 3);
      crown(p, BROAD_LOW[v % 3]!, v % 3 === 1 ? l2 : l, 80 + v);
      extra?.(p, v, false);
      rim(p, l, open);
    },
  };
}

/** Boughs of a conifer: tiers [top, hem, half width, lean], the upper ones over the lower. */
function boughs(p: Pix, tiers: readonly (readonly [number, number, number, number])[], l: Leaf, snow: boolean, seed: number): void {
  for (let t = tiers.length - 1; t >= 0; t--) {
    const [y0, y1, hw, lean] = tiers[t]!, cx = M + lean;
    for (let x = Math.floor(cx - hw - 1); x <= cx + hw + 1; x++) {
      const u = (x + 0.5 - cx) / hw;
      if (Math.abs(u) > 1) continue;
      // fingers of the hem hang lower towards the tips
      const k = Math.floor((x + seed * 3 + 60) / 3), finger = [0, 2, 1][(x + seed * 3 + 60) % 3]! * (0.7 + hash(k, t, seed) * 0.5);
      const hem = y1 - 1.2 + Math.abs(u) * 1.6 - (Math.abs(u) > 0.86 ? 1.4 : 0) + finger, top = y0 + Math.abs(u) ** 0.85 * (y1 - y0) * 0.9;
      for (let y = Math.max(0, Math.floor(top)); y <= Math.min(p.h - 1, hem); y++) {
        const d = y - top, h = hem - y;
        let c = u < -0.45 ? l.light : u < 0.25 ? l.base : u < 0.65 ? l.dark : l.deep;
        if (h < 1.3) c = u < -0.55 ? l.base : u < 0.1 ? l.dark : l.deep;
        else if (u < 0 && (x + seed) % 3 === 0 && d > 1.4 && h > 1.6) c = l.hi;
        else if (u >= 0 && u < 0.6 && (x + y + seed) % 4 === 0 && h > 2) c = l.dark;
        if (snow && t !== tiers.length && d < (y1 - y0) * (u < -0.2 ? 0.5 : u < 0.3 ? 0.42 : 0.2)) c = u < 0.1 ? '#f4fbfb' : '#cfe2ea';
        p.px(x, y, c);
      }
      // shade under the hem falls on the tier below
      for (let s = 1; s < 3; s++) { const y = Math.floor(hem) + s; if (p.get(x, y) !== null) p.px(x, y, s === 1 ? l.deep : u < -0.3 ? l.dark : l.deep); }
    }
  }
}
function conifer(l: Leaf, snow: boolean): Pick<Kind, 'tall' | 'low'> {
  const T3: readonly (readonly (readonly [number, number, number, number])[])[] = [
    [[1, 8, 3.6, 0], [5, 13, 5.4, 0.3], [10, 19, 7.2, 0], [16, 26, 9, 0]],
    [[3, 9, 3.4, 0.4], [6, 14, 5, 0], [11, 19.5, 6.2, 0.2], [16, 25.6, 7.6, 0]],
    [[5, 12, 4.4, 0], [9, 18, 6.8, -0.3], [15, 26, 9.4, 0]],
  ];
  const L3: readonly (readonly (readonly [number, number, number, number])[])[] = [
    [[16, 20.5, 3.6, 0], [18.5, 24, 5.6, 0], [21.5, 27.6, 7.6, 0]],
    [[17, 21.5, 3.6, 0.3], [19.5, 24.6, 5.2, 0], [22.4, 27.6, 6.6, 0]],
    [[16.4, 22, 4.4, 0], [20, 27.6, 7.8, 0]],
  ];
  return {
    tall(p, v, open) { trunk(p, 13, 25, 30, v === 1 ? 2 : 3, PINEWOOD, 3); boughs(p, T3[v]!, l, snow, v + 1); rim(p, l, open); },
    low(p, v, open) { trunk(p, 13, 27, 30, 2, PINEWOOD, 2); boughs(p, L3[v]!, l, snow, v + 1); rim(p, l, open); },
  };
}

function willow(): Pick<Kind, 'tall' | 'low'> {
  const beard = (p: Pix, list: readonly (readonly [number, number, number])[]): void => { for (const [x, y, n] of list) for (let i = 0; i < n; i++) if (i > 0 || p.get(x, y) !== null) p.px(x, y + i, i === n - 1 ? SWAMP.hi : i % 2 ? '#6b8468' : SWAMP.light); };
  const roots = (p: Pix, x: number, y: number): void => { const b = SWAMPWOOD; for (const [i, c] of [[-4, b.dark], [-3, b.base], [-2, b.light], [-1, b.base], [4, b.base], [5, b.dark], [6, b.dark]] as const) p.px(x + i, y, c); p.px(x - 2, y - 1, b.light); p.px(x + 4, y - 1, b.dark); p.px(x + 5, y - 1, b.dark); };
  const TALL: readonly (readonly Lobe[])[] = [
    [[14, 9.6, 6.4, 5.4], [8, 12.6, 5, 4.6], [20.2, 13, 5, 4.6], [14, 15, 7.4, 5], [7, 17.6, 4.2, 3.8], [21, 17.8, 4.2, 3.8], [14, 19, 6, 4]],
    [[11.6, 9, 6, 5.4], [18.4, 11.4, 5.4, 5], [7, 14.6, 4.6, 4.4], [14, 15.6, 7.2, 4.8], [20.8, 16.6, 4.4, 4.2], [8.6, 18.6, 4.4, 3.4], [16, 19.4, 5.6, 3.6]],
    [[16, 11, 6, 5], [9.4, 13, 5.4, 4.6], [21, 15.6, 4.2, 4], [14, 16.6, 7, 4.4], [7.2, 17.8, 3.8, 3.4], [16, 19.6, 5.2, 3.4]],
  ];
  const LOW: readonly (readonly Lobe[])[] = [
    [[14, 21, 5.4, 4], [8.8, 23.4, 4.2, 3.4], [19.2, 23.4, 4.2, 3.4], [14, 24.4, 5.8, 3.2]],
    [[12, 20.8, 5.2, 4], [18, 22.4, 4.8, 3.6], [8.4, 24, 3.8, 3], [14.4, 24.8, 5.6, 3]],
    [[15.6, 21, 5, 4], [10, 22.6, 4.8, 3.6], [19.6, 24.2, 3.8, 3], [13.6, 24.8, 5.4, 3]],
  ];
  return {
    tall(p, v, open) {
      const s = v === 1 ? -1 : 1;
      for (let y = 20; y <= 30; y++) { const x = 12 + Math.round(s * Math.sin((y - 20) * 0.3) * 1.2); for (let i = 0; i < 4; i++) p.px(x + i, y, y < 24 ? darken(SWAMPWOOD.dark, i ? 0.25 : 0) : i === 0 ? SWAMPWOOD.light : i === 3 ? SWAMPWOOD.dark : SWAMPWOOD.base); }
      roots(p, 12, 30); if (v === 2) { p.px(13, 26, '#1f1a24'); p.px(14, 26, '#1f1a24'); p.px(13, 27, SWAMPWOOD.dark); }
      crown(p, TALL[v]!, SWAMP, 110 + v);
      beard(p, v === 0 ? [[4, 19, 5], [7, 20, 4], [10, 22, 3], [19, 21, 5], [22, 20, 3], [24, 19, 4]] : v === 1 ? [[4, 16, 5], [7, 20, 5], [10, 21, 3], [18, 22, 4], [21, 19, 4], [23, 18, 5]] : [[5, 19, 5], [8, 20, 3], [12, 21, 3], [18, 21, 4], [22, 18, 5]]);
      rim(p, SWAMP, open);
    },
    low(p, v, open) {
      trunk(p, 12, 25, 30, 4, SWAMPWOOD, 3); roots(p, 12, 30);
      crown(p, LOW[v]!, SWAMP, 100 + v);
      beard(p, v ? [[7, 25, 3], [10, 26, 2], [19, 25, 4], [21, 24, 2]] : [[6, 24, 3], [9, 26, 3], [18, 26, 3], [21, 24, 3]]);
      rim(p, SWAMP, open);
    },
  };
}

/** A palm leaf: a bent rib from (x, y), `to` px sideways, rising `up` and falling `down`, leaflets hanging from it. */
function frond(p: Pix, x: number, y: number, to: number, up: number, down: number, back = false): void {
  const n = Math.abs(to), s = Math.sign(to) || 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = x + s * i, py = Math.round(y - up * Math.sin(t * Math.PI * 0.62) * 1.02 + down * t * t * t);
    const len = t > 0.92 ? 0 : t < 0.2 ? 1 : Math.round((1 - Math.abs(t - 0.5) * 0.9) * 2.6);
    for (let k = 1; k <= len; k++) p.px(px - (k > 1 ? s : 0), py + k, i % 2 === 0 ? (back ? FROND.deep : FROND.dark) : k === 1 ? (back ? FROND.dark : FROND.base) : back ? FROND.deep : FROND.dark);
    p.px(px, py, back ? FROND.base : t > 0.8 || i % 3 === 0 ? FROND.light : s < 0 ? FROND.hi : FROND.light);
  }
}
function palm(): Pick<Kind, 'tall' | 'low'> {
  const stem = (p: Pix, y0: number, y1: number, x: (y: number) => number): void => {
    for (let y = y0; y <= y1; y++) { const X = Math.round(x(y)), ringed = (y1 - y) % 3 === 2; for (let i = 0; i < 3; i++) p.px(X + i, y, ringed ? (i ? PALMWOOD.dark : PALMWOOD.base) : i === 0 ? PALMWOOD.light : i === 2 ? PALMWOOD.dark : PALMWOOD.base); }
    const X = Math.round(x(y1)); p.px(X - 1, y1, PALMWOOD.base); p.px(X + 3, y1, PALMWOOD.dark); p.px(X + 4, y1, PALMWOOD.dark);
  };
  return {
    tall(p, v, open) {
      const s = v === 1 ? 1 : -1, x = (y: number): number => 12.6 + s * (((30 - y) / 20) ** 1.6) * 3.4 - s * 1.4, cx = Math.round(x(10)) + 1;
      frond(p, cx, 10, -8, 5, 4, true); frond(p, cx + 1, 10, 8, 5, 4, true);
      stem(p, 10, 30, x);
      frond(p, cx, 11, -9, 2.6, 7); frond(p, cx + 1, 11, 9, 2.6, 7);
      frond(p, cx, 11, -5, 0, 7); frond(p, cx + 1, 11, 5, 0, 7);
      frond(p, cx, 10, -9, 4.6, 1.5); frond(p, cx + 1, 10, 9, 4.6, 1.5);
      if (v === 2) { p.px(cx, 7, FROND.hi); p.px(cx + 1, 5, FROND.hi); p.px(cx, 6, FROND.light); }
      for (const [i, j] of [[-1, 12], [1, 13], [2, 11]] as const) { p.rect(cx + i, j, 2, 2, '#7a4a2a'); p.px(cx + i, j, '#a8713f'); }
      rim(p, FROND, open);
    },
    low(p, v, open) {
      const s = v === 1 ? 1 : -1, x = (y: number): number => 12.6 + s * ((30 - y) / 10) * 1.2 - s * 0.6, cx = Math.round(x(22)) + 1;
      frond(p, cx, 21, -7, 3.2, 3, true); frond(p, cx + 1, 21, 7, 3.2, 3, true);
      stem(p, 21, 30, x);
      frond(p, cx, 21, -8, 1.6, 5); frond(p, cx + 1, 21, 8, 1.6, 5); frond(p, cx, 20, -7, 2.8, 1); frond(p, cx + 1, 20, 7, 2.8, 1);
      p.rect(cx, 22, 2, 2, '#7a4a2a'); p.px(cx, 22, '#a8713f');
      rim(p, FROND, open);
    },
  };
}

/** A bare bough from thick to thin, lit from the left and above. */
function bough(p: Pix, pts: readonly number[], r0: number, r1: number): void {
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) total += Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!);
  let gone = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2]!, ay = pts[i - 1]!, dx = pts[i]! - ax, dy = pts[i + 1]! - ay, len = Math.hypot(dx, dy);
    for (let s = 0; s <= len * 2; s++) {
      const t = s / (len * 2), r = r0 + (r1 - r0) * ((gone + len * t) / total), w = Math.max(1, Math.round(r));
      const x = Math.round(ax + dx * t - (w - 1) / 2), y = Math.round(ay + dy * t);
      if (Math.abs(dy) >= Math.abs(dx)) for (let k = 0; k < w; k++) p.px(x + k, y, w === 1 ? DEADWOOD.base : k === 0 ? DEADWOOD.light : k === w - 1 ? DEADWOOD.dark : DEADWOOD.base);
      else for (let k = 0; k < w; k++) p.px(Math.round(ax + dx * t), Math.round(ay + dy * t - (w - 1) / 2) + k, k === 0 ? DEADWOOD.light : k === w - 1 ? DEADWOOD.dark : DEADWOOD.base);
    }
    gone += len;
  }
}
function bare(): Pick<Kind, 'tall' | 'low'> {
  return {
    tall(p, v, open) {
      const X = v === 1 ? (x: number): number => 27.5 - x : (x: number): number => x;
      const go = (pts: number[], a: number, b: number): void => bough(p, pts.map((c, i) => (i % 2 ? c : X(c))), a, b);
      if (v === 2) { // snapped off half way up, one bough left
        go([13.5, 30, 13.2, 22, 13.8, 13], 4.6, 3.4); go([14, 20, 19, 15, 21, 10], 2.2, 1); go([19, 15, 23, 14], 1, 1); go([13, 23, 8, 19, 7, 15], 2, 1); go([8, 19, 5, 19], 1, 1);
        for (const [x, y] of [[12, 12], [14, 11], [14, 12], [15, 10], [15, 11], [15, 12]] as const) p.px(x, y, '#c9b59a');
      } else {
        go([13.5, 30, 13.4, 23, 14, 16, 13, 10, 14, 4], 4.4, 1); go([13.4, 21, 8.4, 16, 7, 11, 4.4, 7], 2.6, 1); go([8, 14, 3.6, 13], 1.2, 1); go([7, 11, 8.6, 6], 1, 1);
        go([14, 18, 19, 13.6, 20.4, 9, 23.6, 5], 2.4, 1); go([19.6, 12.6, 24.4, 12], 1.2, 1); go([13.2, 11, 10.4, 6], 1, 1); go([20.4, 9, 19, 4], 1, 1);
      }
      const x0 = 12;
      p.px(x0 - 1, 30, DEADWOOD.base); p.px(x0 - 2, 30, DEADWOOD.dark); p.px(x0 + 4, 30, DEADWOOD.dark); p.px(x0 + 5, 30, DEADWOOD.dark); p.px(x0 - 1, 29, DEADWOOD.light);
      p.rect(X(13), 22, 1, 3, '#2a2023');
      rim(p, { ...SWAMP, deep: '#4a3b35' }, open);
    },
    low(p, v, open) {
      const X = v === 1 ? (x: number): number => 27.5 - x : (x: number): number => x;
      const go = (pts: number[], a: number, b: number): void => bough(p, pts.map((c, i) => (i % 2 ? c : X(c))), a, b);
      go([13.5, 30, 13.4, 25, 14, 21, 13, 17], 3.6, 1); go([13.4, 25, 9.4, 21.6, 8, 18], 2, 1); go([9, 21, 5.6, 21], 1, 1);
      go([14, 23, 18, 20.4, 19.6, 17], 1.8, 1); go([18, 20.6, 21.6, 20.6], 1, 1);
      p.px(11, 30, DEADWOOD.base); p.px(16, 30, DEADWOOD.dark); p.px(17, 30, DEADWOOD.dark);
      rim(p, { ...SWAMP, deep: '#4a3b35' }, open);
    },
  };
}

/** A trunk that stands on its own arched roots, black with wet; roots of neighbours reach into each other. */
function stilts(): Pick<Kind, 'tall' | 'low'> {
  const B = { dark: '#211b20', base: '#3a3034', light: '#5b4c4a', hi: '#7d6a60' };
  const feet: readonly (readonly (readonly [x: number, up: number])[])[] = [
    [[1, 10], [6, 6.5], [10, 4], [18, 4], [22, 7], [27, 10.5]],
    [[0.6, 9], [4.6, 6], [11, 4], [16.6, 3.4], [21, 6.4], [25.6, 9]],
    [[2.6, 9.4], [8, 6], [14, 3], [19.6, 5.6], [24, 8], [27.4, 11]],
  ];
  const roots = (p: Pix, v: number, hub: number): void => {
    // far roots first, then the near ones over them
    for (const near of [false, true]) feet[v]!.forEach(([x, up], i) => {
      if ((i % 2 === 1) !== near) return;
      // (no two of them reach equally far down)
      const y1 = (near ? 31 : 28.4) - [0, 1.6, 0.6, 2.2, 1, 0.2][(i + v * 2) % 6]!, n = 40, q = new Pix(TREE_W, TREE_H);
      for (let k = 0; k <= n; k++) {
        const t = k / n, X = 14 + (x - 14) * (1 - (1 - t) ** 1.9), Y = hub + (y1 - hub) * t ** 1.8 - Math.sin(t * Math.PI) * up * 0.16, w = t < 0.35 ? 3 : 2;
        const steep = t > 0.45;
        for (let j = 0; j < w; j++) q.px(steep ? X - w / 2 + j : X, steep ? Y : Y - w / 2 + j, j === 0 ? (near ? B.hi : B.light) : j === w - 1 ? B.dark : near ? B.light : B.base);
      }
      if (near) q.outline('#141015');
      q.d.forEach((c, j) => { if (c !== null) p.d[j] = c; });
    });
    // between them it is dark under the hub, and open at the foot
    for (let x = 1; x < TREE_W - 1; x++) {
      let a = -1, b = -1;
      for (let y = 16; y < TREE_H; y++) if (p.get(x, y) !== null) { if (a < 0) a = y; b = y; }
      if (a >= 0) for (let y = a; y < Math.max(b, 27); y++) if (p.get(x, y) === null) p.px(x, y, y < 26 ? '#171318d0' : '#17131870');
    }
  };
  return {
    tall(p, v, open) {
      roots(p, v, 20);
      const lean = [0, 1.6, -1.4][v]!;
      for (let y = 10; y < 23; y++) { const x = Math.round(12.4 + lean * ((22 - y) / 12) ** 1.4), w = y > 19 ? 4 : 3; for (let i = 0; i < w; i++) p.px(x + i, y, i === 0 ? B.hi : i === w - 1 ? B.dark : i === 1 ? B.light : B.base); }
      const L: Leaf = { deep: '#22332f', dark: '#304a3c', base: '#456349', light: '#62824f', hi: '#8fa862' };
      crown(p, ([[[14, 6.4, 6, 4.4], [8, 8.6, 4.4, 3.6], [20, 9, 4.8, 3.6], [14, 10, 6, 3.4]], [[16.4, 6, 6, 4.2], [10, 8.4, 4.8, 3.6], [21.6, 9, 4, 3.4], [15.6, 10, 5.4, 3.2]], [[12, 6.2, 5.6, 4.2], [6.8, 9, 4, 3.4], [18, 8.4, 5, 3.8], [12.4, 10.2, 5.4, 3]]] as const)[v]!, L, 94 + v);
      rim(p, L, open);
    },
    low(p, v, open) {
      roots(p, v, 22);
      for (let y = 17; y < 24; y++) for (let i = 0; i < 4; i++) p.px(12 + i, y, y === 17 && i % 3 === 0 ? null : i === 0 ? B.hi : i === 3 ? B.dark : i === 1 ? B.light : B.base);
      for (const [x, y] of [[12, 16], [14, 16], [15, 17]] as const) p.px(x, y, B.light);
      p.px(11, 20, '#6f8a50'); p.px(12, 19, '#8fa862'); p.px(10, 21, '#4f6b45');
      rim(p, { ...SWAMP, deep: '#241d22' }, open);
    },
  };
}

/** Fern as high as a man: not one plant to a cell but a bed of them, fronds hanging over at the sides. `tall`: there is more of it behind. */
const FERN: Leaf = { deep: '#24503a', dark: '#2f6b3f', base: '#5f9f48', light: '#8fc25c', hi: '#cfe88c' };
function ferns(): Pick<Kind, 'tall' | 'low'> {
  const near: readonly (readonly (readonly [x: number, y: number, r: number, turn: number])[])[] = [
    [[8.6, 22.6, 7.4, 0.2], [18.6, 21.6, 8, 0.5], [13.4, 25, 8.4, 0.34]], [[18.4, 23.4, 7.2, 0.1], [9.4, 21.4, 8, 0.4], [14.6, 25.4, 7.8, 0]], [[13.8, 20.6, 8.4, 0.3], [8.2, 24.2, 7, 0], [19.6, 24.8, 6.8, 0.45]],
  ];
  const paint = (p: Pix, v: number, tall: boolean): void => {
    const q = new Pix(TREE_W, TREE_H);
    if (tall) {
      // the dark between this one and the one behind it
      crown(q, [[14, 16, 6.6, 6]], { deep: FERN.deep, dark: FERN.deep, base: FERN.deep, light: FERN.dark, hi: FERN.dark }, 71 + v);
      fern(q, v === 1 ? 10 : 18, 14.6, 7, 0.1 + v * 0.2);
    }
    for (const [x, y, r, t] of near[v]!) fern(q, x, y, r, t);
    q.outline('#1c3a2c');
    q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
  };
  return { tall: (p, v) => paint(p, v, true), low: (p, v) => paint(p, v, false) };
}

const KINDS: Record<string, Kind> = {
  fern_high: { looks: 3, leaf: FERN, ...ferns() },
  mangrove: { looks: 3, leaf: SWAMP, ...stilts() },
  tree: { looks: 4, leaf: BROAD, ...broad(BROAD, BROAD2, WOOD) },
  veil_tree: {
    looks: 4, leaf: VEIL, ...broad(VEIL, VEIL, VEILWOOD, (p, v, tall) => {
      if (tall) for (const [x, y, n] of [[9, 21, 4], [12, 23, 2], [16, 23, 4], [19, 21, 3]] as const) for (let i = 0; i < n; i++) p.px(x, y + i, i === n - 1 ? '#e3f6f0' : '#3b9aa3');
      for (const [x, y] of tall ? [[10, 11], [17, 8], [8, 17], [18, 16]] as const : [[11, 22], [17, 25]] as const) p.px(x + (v & 1), y, '#e9c4ff');
    }),
  },
  pine: { looks: 3, leaf: PINE, ...conifer(PINE, false) },
  snow_pine: { looks: 3, leaf: SNOWY, ...conifer(SNOWY, true) },
  swamp_tree: { looks: 3, leaf: SWAMP, ...willow() },
  palm: { looks: 3, leaf: FROND, ...palm() },
  dead_tree: { looks: 3, leaf: { ...SWAMP, deep: '#4a3b35' }, ...bare() },
};
export const isTree = (id: string | null | undefined): id is string => id != null && id in KINDS;
export const looksOf = (id: string): number => KINDS[id]?.looks ?? 1;

const painted = new Map<string, Pix>();
/** The picture of a tree: look `v`, tall or short, with trees beside or behind it (WEST | EAST | NORTH). */
export function treePix(id: string, v: number, tall: boolean, open = 0): Pix {
  const key = `${id}/${v}/${tall ? 1 : 0}/${open}`;
  let p = painted.get(key);
  if (!p) {
    p = new Pix(TREE_W, TREE_H);
    const k = KINDS[id]!;
    (tall ? k.tall : k.low)(p, v % k.looks, open);
    painted.set(key, p);
  }
  return p;
}

// ---------------------------------------------------------------- where it stands
/** What the renderer draws for the tree on a cell. */
export interface Tree { ty: number; tx: number; dx: number; dy: number; tall: boolean; image: Img; /** The same before it became a picture. */ pix: Pix; wet: Img | null; leaf: Leaf; roof: number }
const at = (map: GameMap, layer: 'objects' | 'foreground' | 'ground', x: number, y: number): string | null => {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  const r = map.layers[layer][y * map.width + x];
  return r ? (map.palette[r - 1] ?? null) : null;
};
/** Does the tree on this cell reach into the cell above? On the overworld the map says so; elsewhere it does where there is room. */
function tallAt(map: GameMap, x: number, y: number, id: string): boolean {
  if (y === 0) return false;
  if (id === 'fern_high') return at(map, 'objects', x, y - 1) === id;
  const top = TILE_TOPS[id]!, above = at(map, 'foreground', x, y - 1);
  if (above === top) return true;
  if (above !== null || map.kind === 'overworld' || !tileInfo(id).auto) return false;
  const o = at(map, 'objects', x, y - 1);
  return o === null || tileInfo(o).nature;
}
const images = new Map<string, Img | null>();
const edges = new Map<string, readonly [number, number]>();
function imageOf(id: string, v: number, tall: boolean, open: number): Img | null {
  const key = `${id}/${v}/${tall ? 1 : 0}/${open}`;
  let r = images.get(key);
  if (r === undefined) images.set(key, (r = toCanvas([treePix(id, v, tall, open)])));
  return r;
}
/** First and last painted column of a look. */
function edgesOf(id: string, v: number, tall: boolean): readonly [number, number] {
  const key = `${id}/${v}/${tall ? 1 : 0}`;
  let r = edges.get(key);
  if (!r) {
    const p = treePix(id, v, tall);
    let a = TREE_W, b = 0;
    p.d.forEach((c, i) => { if (c !== null) { a = Math.min(a, i % TREE_W); b = Math.max(b, i % TREE_W); } });
    edges.set(key, (r = [a, b]));
  }
  return r;
}
/** The dark between crowns that close over one's head, 28 x 24, ragged on all sides. */
export function underLeaves(t: Tree): Img | null {
  const l = t.leaf, v = (t.tx * 3 + t.ty) & 3, key = `under/${l.deep}/${v}`;
  let r = images.get(key);
  if (r === undefined) {
    const p = new Pix(28, 24), wet = mix(l.deep, l.dark, 0.45);
    crown(p, ([[[14, 12, 10, 8], [7, 9, 5, 5], [20, 14, 5.4, 5], [10, 16, 5, 5]], [[14, 11, 9, 8.6], [20, 8, 5, 5], [7, 14, 5, 5.4], [18, 16, 5, 5]], [[14, 12, 10.6, 7.4], [10, 7, 5, 5], [18, 7, 4.6, 4.6], [16, 17, 5, 4.6]], [[13, 12, 9.6, 8.4], [21, 11, 5, 5.4], [6.6, 11, 4.6, 5]]] as const)[v]!, { deep: l.deep, dark: l.deep, base: l.deep, light: wet, hi: l.dark }, 140 + v);
    images.set(key, (r = toCanvas([p])));
  }
  return r;
}
/** Small finds, marks and people that no crown may lean over: the cells where something is to be seen. */
const TO_SEE = new Set(['chest', 'pickup', 'keepsake', 'dig', 'sign', 'waystone', 'rest', 'patch', 'mark', 'fishing']);
const THINGS = /^(toadstools|mushroom|berry_|scarecrow|market_|sack|sign_|cattail|bench|low_bench|statue|well|gardenbed|gardendry)/;
const finds = new WeakMap<GameMap, Set<number>>();
function toSee(map: GameMap, x: number, y: number): boolean {
  let s = finds.get(map);
  if (!s) {
    finds.set(map, (s = new Set()));
    for (const e of map.entities) if ((TO_SEE.has(e.type) || e.props.dimensional) && e.w * e.h < 3) for (let j = 0; j < e.h; j++) for (let i = 0; i < e.w; i++) s.add((e.y + j) * map.width + e.x + i);
  }
  return s.has(y * map.width + x) || THINGS.test(at(map, 'objects', x, y) ?? '');
}
const kept = new WeakMap<GameMap, Map<number, { sig: string; tree: Tree | null }>>();
/** The tree on a cell, or null when there is none. */
export function treeAt(map: GameMap, x: number, y: number): Tree | null {
  const id = at(map, 'objects', x, y);
  if (!isTree(id)) return null;
  let m = kept.get(map);
  if (!m) kept.set(map, (m = new Map()));
  let sig = `${at(map, 'foreground', x, y - 1)}|${at(map, 'ground', x, y)}`;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sig += `|${at(map, 'objects', x + i, y + j) ?? ''}`;
  const k = m.get(y * map.width + x);
  if (k && k.sig === sig) return k.tree;
  const tree = place(map, x, y, id);
  m.set(y * map.width + x, { sig, tree });
  return tree;
}
function place(map: GameMap, x: number, y: number, id: string): Tree | null {
  const wild = map.kind === 'overworld';
  let tall = tallAt(map, x, y, id);
  const t = (i: number, j: number): boolean => isTree(at(map, 'objects', x + i, y + j));
  const w = t(-1, 0), e = t(1, 0), n = t(0, -1), under = t(0, 1) && !(wild && y % 9 === 8), col = x % 10, looks = looksOf(id);
  const first = wild && col === 0, last = wild && col === 9;
  // trees that stand one behind the other in a single file: here and there a short one, so the trunk behind it shows
  const file = wild && id !== 'fern_high' && (n || under) && (!w || first) && (!e || last);
  if (file && n && tall && hash(x, y >> 1, 915) < 0.62 && (y & 1) === (x & 1)) tall = false;
  let v = Math.floor(hash(x, y, 911) * looks);
  // two alike never stand side by side
  if (w && Math.floor(hash(x - 1, y, 911) * looks) === v) v = (v + 1) % looks;
  // the broad look needs room on both sides
  if (looks === 4 && v === 2 && ((first && !e) || (last && !w) || (!w && !e && (blocked(map, x - 1, y) || blocked(map, x + 1, y))))) v = y % 2 ? 1 : 0;
  let dx = w && e ? (y & 1 ? 3 : -3) + Math.floor(hash(x, y, 913) * 3) - 1 : w ? -Math.floor(hash(x, y, 913) * 3) : e ? Math.floor(hash(x, y, 913) * 3) : Math.floor(hash(x, y, 913) * 5) - 2;
  if (file) dx += y & 1 ? 3 : -3;
  // no crown over a find beside it: a narrower look, and a step away
  if (wild) {
    const see = (i: number): boolean => toSee(map, x + i, y) || (tall && y % 9 > 0 && toSee(map, x + i, y - 1)), sw = !first && !w && see(-1), se = !last && !e && see(1);
    if (sw || se) {
      const wide = (q: number): number => { const [l, r] = edgesOf(id, q, tall); return r - l; };
      for (let q = 0; q < looks; q++) if (wide(v) > 19 && wide(q) < wide(v)) v = q;
      const [l, r] = edgesOf(id, v, tall);
      if (sw) dx = Math.max(dx, TREE_X - 1 - l);
      if (se) dx = Math.min(dx, TREE_X + 16 - r);
      if (sw && se) dx = Math.round(TREE_X + 7.5 - (l + r) / 2);
    }
  }
  const [a, b] = edgesOf(id, v, tall);
  // nothing leans over the border of a screen
  if (first) dx = Math.max(dx, TREE_X - a);
  if (last) dx = Math.min(dx, TREE_X + 15 - b);
  const f = tileInfo(at(map, 'ground', x, y) ?? '').family, into = !f || inMass(map, x, y) ? null : f.kind === 'lava' ? 'lava' : f.kind === 'water' ? (f.base === '#2c2b31' ? 'bog' : 'water') : f.kind === 'poison' ? 'bog' : null;
  const dy = !into && tall && (!wild || y % 9 > 1) && y > 1 ? -Math.floor(hash(x, y, 914) * 3) : 0;
  // (what stands on the next screen closes no roof here: no crown leans over the border)
  const W = w && !first, E = e && !last, N = n && !(wild && y % 9 === 0);
  const open = (W ? WEST : 0) | (E ? EAST : 0) | (N ? NORTH : 0);
  const image = imageOf(id, v, tall, open);
  if (!image) return null;
  // under a closed roof of leaves it is dark: which lower and upper quarters of the cell lie under one
  const roof = into ? 0 : (W && under && t(-1, 1) ? 1 : 0) | (E && under && t(1, 1) ? 2 : 0) | (W && N && t(-1, -1) ? 4 : 0) | (E && N && t(1, -1) ? 8 : 0);
  // a dead one among living trees stands in the dark of their leaves
  const alive = id === 'dead_tree' ? [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([i, j]) => at(map, 'objects', x + i!, y + j!)).find((q) => isTree(q) && q !== 'dead_tree') : undefined;
  return { tx: x, ty: y, dx, dy, tall, image, pix: treePix(id, v, tall, open), wet: into && !(id === 'mangrove' && into === 'bog') ? wetImage(id, v, tall, open, into) : null, leaf: KINDS[alive ?? id]!.leaf, roof };
}
const blocked = (map: GameMap, x: number, y: number): boolean => at(map, 'objects', x, y) !== null;

/** The lower half of a tree that stands in water: cut off along the surface, with a broken ring round the trunk. Two frames side by side. */
function wetImage(id: string, v: number, tall: boolean, open: number, into: 'water' | 'lava' | 'bog'): Img | null {
  const key = `${id}/${v}/${tall ? 1 : 0}/${open}/${into}`;
  let r = images.get(key);
  if (r !== undefined) return r;
  const line = 28, frames: Pix[] = [];
  for (let f = 0; f < 2; f++) {
    const src = treePix(id, v, tall, open), p = new Pix(TREE_W, 16);
    const [deep, foam, dark] = into === 'lava' ? ['#8a2e1c', '#fbe08a', '#5e201870'] : into === 'bog' ? ['#29241f', '#7d8a80', '#15110f70'] : ['#24445e', '#f0fbf6', '#1d3a5470'];
    let lo = TREE_W, hi = 0;
    for (let y = 16; y <= line; y++) for (let x = 0; x < TREE_W; x++) {
      const c = src.get(x, y);
      if (c === null) continue;
      p.px(x, y - 16, y > line - 2 ? mix(c, deep, y === line ? 0.55 : 0.32) : c);
      if (y >= line - 1 && x > 8 && x < 20) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    }
    const mid = (lo + hi + 1) / 2, rx = (hi - lo + 1) / 2 + 2 + f * 0.6, ry = 2.2 + f * 0.3;
    for (let y = line - 2; y < 32; y++) for (let x = 0; x < TREE_W; x++) {
      if (y <= line && p.get(x, y - 16) !== null) continue;
      const ex = (x + 0.5 - mid) / rx, ey = (y - line - 0.1) / ry, d = Math.hypot(ex, ey);
      if (d <= 1 && d > 0.7 && ey > -0.75) { if (hash(x + f * 3, y, 231) < 0.78) p.px(x, y - 16, foam); } else if (d <= 0.7 && ey > 0) p.px(x, y - 16, dark);
    }
    frames.push(p);
  }
  images.set(key, (r = toCanvas(frames)));
  return r;
}

// ---------------------------------------------------------------- a tree without a map
// What the palette of the editor or a patch shows who asks for the tile alone.
for (const [id, k] of Object.entries(KINDS)) {
  const top = TILE_TOPS[id]!;
  const cut = (p: Pix, q: Pix, y0: number): void => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x + TREE_X, y + y0)); };
  TILE_PAINTERS[id] = (p, _f, v = 0) => cut(p, treePix(id, (v & 15) % k.looks, false), 16);
  TILE_VARIANTS[id] = k.looks;
  if (!top) continue;
  TILE_PAINTERS[top] = (p, _f, v = 0) => cut(p, treePix(id, (v & 15) % k.looks, true), 0);
  TILE_VARIANTS[top] = k.looks;
}
