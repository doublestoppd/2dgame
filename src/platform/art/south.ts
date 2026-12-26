// Pictures of region 1, Willowbrook and the south coast: the wreck, the
// lighthouse, the mill, the hero's cottage, boats in every state, willows and
// a few animals. A large one is painted once as a whole and cut into tiles
// named <picture>_<column><row>; sizes are listed in src/core/tileset.ts
// (SOUTH_PICTURES), the region's stamps say which cells are solid.

import { SOUTH_PICTURES } from '../../core/tileset';
import { darken, hash, lighten, mix, Pix } from './draw';
import { CLIFF_E, CLIFF_N, CLIFF_S, CLIFF_W, TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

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
    if (Math.sin(t * 5 + f * 1.6) > -0.45) p.px(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, Math.sin(t) > -0.3 ? FOAM : '#abdcd8');
  }
}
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

// ---------------------------------------------------------------- pictures
const PAINT: Record<string, Paint> = {
  /** 6 x 8. The ship, bow up and to the left: far side, stern, keel in the sand, mast and rag. The near side is `wreckfront`. */
  wreck(p) {
    // keel and cross timbers half under the sand
    for (const [x, y, w] of [[18, 88, 13], [36, 90, 16], [56, 92, 12]] as const) { p.rect(x, y, w, 4, TIMBER.dark); p.rect(x, y, w, 1, TIMBER.light); p.rect(x, y + 4, w, 1, '#a87f4c'); }
    for (const [x, y] of [[27, 82], [48, 84], [66, 86]] as const) { p.rect(x, y, 3, 15, TIMBER.dark); p.rect(x, y, 1, 15, TIMBER.base); }
    // far side: planking with holes in it
    piece(p, (q) => {
      planks(q, [3, 40, 28, 45, 54, 49, 68, 56, 80, 70, 95, 88, 95, 128, 83, 128, 82, 96, 70, 81, 58, 69, 30, 66, 6, 78, 2, 60], TIMBER, 0.22, 5, 4);
      for (const pts of [[17, 46, 29, 48, 27, 57, 21, 55], [41, 57, 53, 60, 50, 66, 43, 65], [72, 66, 80, 76, 77, 81, 70, 73]]) q.poly(pts, null as unknown as string);
      for (const [x, y] of [[36, 52], [60, 58], [88, 100], [10, 62], [90, 112]] as const) { q.rect(x, y, 2, 1, TIMBER.deep); q.px(x, y + 1, TIMBER.deep); }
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
      for (const pts of [[28, 15, 39, 17, 36, 23, 30, 22], [61, 24, 73, 24, 70, 32, 60, 32]]) q.poly(pts, null as unknown as string);
      q.rect(12, 20, 2, 1, TIMBER.deep); q.rect(82, 22, 2, 1, TIMBER.deep); q.rect(50, 28, 2, 1, TIMBER.deep);
    });
    for (const [x, top] of [[24, 5], [44, 7], [57, 6], [76, 3]] as const) piece(p, (q) => limb(q, [x, 31, x - 1, 18, x + 3, top], 2.7, 1.5, TAR));
    p.map((x, y, c) => (y > 27 + Math.sin(x * 0.5) * 1.5 ? ((x + y) % 2 ? '#c99650' : '#dbad68') : c === undefined ? null : undefined));
  },
  /** 2 x 2. A round wet rock with a seal on it. */
  sealrock1(p, f) {
    surf(p, 16, 24, 15, 7, f);
    stoneAt(p, 16, 22, 13.5, 8, WET, 3); p.rect(5, 25, 8, 1, '#5d7a52'); p.rect(20, 27, 6, 1, '#5d7a52'); p.px(8, 24, '#7fa060');
    piece(p, (q) => {
      const c: Tone = { deep: '#3c3a46', dark: '#5a5866', base: '#7d7c88', light: '#a5a6ac', hi: '#d5d8d4' };
      limb(q, [28, 13, 23, 17, 16, 17, 11, 13, 10, 8], 3, 3.6, c); limb(q, [28, 13, 30, 9], 1.6, 1.3, c);
      q.ell(9.5, 7, 4, 3.6, c.base); q.rect(7, 4, 4, 1, c.hi); q.rect(5, 8, 4, 2, c.light); q.px(5, 8, OUT); q.px(8, 6 , OUT); q.px(11, 6, OUT);
      if (f) q.px(4, 6, c.light);
      for (const [x, y] of [[17, 15], [21, 16], [14, 18]] as const) q.px(x, y, c.dark);
      q.rect(13, 20, 5, 2, c.dark);
    });
  },
  /** 2 x 2. A lower rock, a smaller seal lying on its back. */
  sealrock2(p, f) {
    surf(p, 15, 25, 13, 5.5, f);
    stoneAt(p, 15, 24, 11.5, 6, WET, 5); p.rect(8, 27, 6, 1, '#5d7a52');
    piece(p, (q) => {
      const c: Tone = { deep: '#6b5a50', dark: '#94806c', base: '#c0ab90', light: '#dccbae', hi: '#f8eed4' };
      limb(q, [5, 14, 10, 18, 17, 18, 23, 16], 1.6, 3.6, c); q.ell(23.5, 15, 3.6, 3.4, c.light); q.px(23, 14, OUT); q.px(26, 14, OUT); q.px(25, 16, OUT);
      limb(q, f ? [16, 17, 15, 12] : [16, 17, 18, 12], 1.6, 1.2, c); q.px(4, 13, c.base); q.px(4, 16, c.base);
    });
  },
  /** 2 x 1. The last rock: flat and empty. */
  sealrock3(p, f) { surf(p, 13, 9, 12, 6, f); stoneAt(p, 13, 9, 10, 5, WET, 8); p.rect(5, 11, 6, 1, '#5d7a52'); },
  /** 4 x 3. Three boats keel up, leaning on one another; a dark gap behind the last. */
  keelboats(p) {
    const boat = (x: number, y: number, b: Tone, band: string, seed: number): void => piece(p, (q) => {
      // seen from the side: the round of the hull, clinker planks, the keel along its ridge
      q.poly([x, y + 26, x + 3, y + 14, x + 11, y + 5, x + 22, y + 2, x + 31, y + 8, x + 35, y + 19, x + 35, y + 26], b.base);
      q.map((px, py) => {
        const u = Math.hypot((px - x - 19) / 19, (py - y - 27) / 25), k = (u * 25) % 5;
        const lit = px - x < 14 ? 1 : px - x > 27 ? -1 : 0;
        return k < 1 ? b.dark : k > 4 ? (lit < 0 ? b.base : b.hi) : lit > 0 ? b.light : lit < 0 ? mix(b.base, b.dark, 0.5) : hash(px >> 2, py, seed) < 0.1 ? b.dark : b.base;
      });
      q.poly([x, y + 26, x + 1, y + 21, x + 35, y + 21, x + 35, y + 26], band); q.rect(x + 1, y + 21, 34, 1, lighten(band, 0.35));
      limb(q, [x + 1, y + 23, x + 5, y + 11, x + 12, y + 4, x + 22, y + 1, x + 31, y + 7, x + 34, y + 18], 1.4, 1.4, b);
    });
    shadow(p, 32, 45, 31, 3);
    boat(25, 13, OAK, '#4f7f9c', 3);
    boat(12, 16, FRESH, '#b8574a', 2);
    boat(0, 19, TIMBER, '#d8d2bc', 1);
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
  /** 3 x 2. A carved fish as long as a man, on two chains. */
  bigfish(p) {
    for (const x of [15, 34]) for (let y = 0; y < 14; y += 3) { p.rect(x, y, 2, 2, '#c9c4bc'); p.px(x, y + 2, '#5e5c6a'); }
    piece(p, (q) => {
      q.poly([1, 19, 6, 12, 16, 8, 28, 9, 38, 16, 46, 8, 47, 18, 44, 20, 47, 30, 38, 23, 27, 29, 13, 29, 4, 25], '#d99a4a');
      q.map((x, y, c) => (y > 24 && x < 38 ? '#b06f34' : y < 13 && x < 36 ? '#f4c878' : c));
      q.poly([15, 8, 27, 9, 24, 4, 19, 4], '#c4584a'); q.poly([17, 29, 25, 29, 22, 32], '#c4584a');
      for (let y = 13; y < 25; y += 4) for (let x = 13 + (y % 8 ? 0 : 3); x < 35; x += 6) { q.px(x, y, '#8a5228'); q.px(x + 1, y + 1, '#8a5228'); q.px(x, y + 2, '#8a5228'); q.px(x + 2, y, '#f4c878'); }
      for (const [a, b, c, d] of [[41, 15, 45, 11], [41, 19, 45, 18], [41, 22, 45, 26]] as const) q.line(a, b, c, d, '#8a5228');
      q.line(11, 11, 10, 26, '#8a5228'); q.ell(6.5, 17, 2.2, 2.2, '#fff6e0'); q.px(6, 17, OUT); q.px(7, 17, OUT); q.px(6, 16, OUT); q.line(2, 21, 7, 22, '#6b3a24');
    });
  },
  /** 3 x 3. A willow: a domed crown on a trunk, and a curtain of thin boughs down to the grass. */
  willowtree(p) {
    limb(p, [24, 20, 23, 28, 24, 35], 4, 4.6, OAK); limb(p, [24, 34, 17, 38], 2.4, 1.6, OAK); limb(p, [24, 34, 32, 38], 2.6, 1.6, OAK);
    curtain(p, 48, 47, 17, 1);
    dome(p, 24, 15, 22, 13, 5);
  },
  /** 2 x 2. A young one. */
  willowlet(p) {
    limb(p, [16, 12, 16, 22], 2.6, 3, OAK);
    curtain(p, 32, 31, 10, 4);
    dome(p, 16, 10, 14.5, 9, 8);
  },
  /** 6 x 1 without its ends: the cable that carries the spark from the coil across the gorge. First tile: the post. */
  sparkcable(p) {
    for (let x = 0; x < 64; x++) { const y = x < 9 ? 11 : 5 + Math.sin(((x - 9) / 55) * Math.PI) * 5; p.px(x, y, '#e0a060'); p.px(x, y + 1, '#8a4a30'); }
    piece(p, (q) => { q.rect(7, 2, 4, 13, OAK.base); q.rect(7, 2, 1, 13, OAK.light); q.rect(10, 2, 1, 13, OAK.dark); q.rect(6, 1, 6, 2, '#c9803e'); q.px(6, 1, '#f8d49a'); });
  },
  /** 5 x 1. The copper cable of the lift at L6: from the coil (last tile) over both posts, slack across the gap, with the chain the basket hangs on. */
  liftcable(p) {
    const at = (x: number): number => (x < 8 ? 2 : x < 56 ? 2 + Math.sin(((x - 8) / 48) * Math.PI) * 6 : 2 + ((x - 56) / 15) * 4);
    for (let x = 6; x < 72; x++) { const y = Math.round(at(x)); p.px(x, y, '#e0a060'); p.px(x, y + 1, '#8a4a30'); }
    for (const x of [5, 53]) { p.rect(x, 0, 6, 3, '#c9803e'); p.rect(x, 0, 6, 1, '#f8d49a'); }
    for (let y = 8; y < 16; y += 3) { p.rect(39, y, 2, 2, '#a8a6b4'); p.px(39, y + 2, '#5e5c6a'); }
  },
  /** 1 x 5. The bridge on end: planks up into the sky, chains at both sides, wedged at its foot by a crystal (which is an entity). */
  upbridge(p) {
    for (let y = 0; y < 32; y++) p.rect(0, y, 16, 1, '#3b3541'); // the cliff behind its top
    p.rect(0, 32, 16, 48, '#4a4550');
    piece(p, (q) => {
      // planks seen from below, three beams behind them
      for (let y = 1; y < 78; y += 4) { const l = hash(y, 1, 5) < 0.3 ? 2 : 1, r = hash(y, 2, 5) < 0.3 ? 14 : 15; const c = hash(y, 3, 5) < 0.3 ? mix(OAK.base, OAK.dark, 0.5) : OAK.base; q.rect(l, y, r - l, 4, c); q.rect(l, y, r - l, 1, OAK.light); q.rect(l, y + 3, r - l, 1, OAK.deep); }
      for (const x of [3, 11]) { q.rect(x, 1, 2, 77, OAK.dark); q.rect(x, 1, 1, 77, OAK.base); }
      for (const y of [6, 38, 70]) { q.rect(1, y, 14, 3, '#5e5c6a'); q.rect(1, y, 14, 1, '#a8a6b4'); for (const x of [3, 8, 12]) q.px(x, y + 1, OUT); }
    });
    for (let y = 4; y < 78; y += 3) { p.rect(0, y, 1, 2, '#c9c4bc'); p.px(0, y + 2, '#5e5c6a'); }
  },
  /** 4 x 6. The lighthouse: a tapering shaft with one faded band, a dark lamp room under a small dome, a sanded-up door. */
  lighthouse(p) {
    // the rock it stands on
    piece(p, (q) => { lump(q, 32, 84, 31, 11.5, STONE, 6); q.poly([24, 95, 27, 84, 38, 84, 41, 95], STONE.light); for (let y = 86; y < 95; y += 3) { q.rect(25, y, 16, 1, STONE.hi); q.rect(24, y + 1, 18, 1, STONE.dark); } }, STONE.deep);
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
    p.poly([14, 92, 21, 85, 27, 80, 34, 82, 41, 86, 50, 93], '#dbad68'); p.line(21, 85, 27, 80, '#f0cf92'); p.line(27, 80, 34, 82, '#f0cf92'); p.dither(20, 89, 26, 3, '#c99650');
  },
  /** 4 x 3. The mill: stone below, boards above, its wheel dry in the race on the west side, weed on the paddles. */
  watermill(p) {
    piece(p, (q) => {
      for (let y = 27; y < 46; y++) for (let x = 20; x < 64; x++) {
        const r = Math.floor(y / 5), k = (x + (r % 2) * 5) % 10;
        q.px(x, y, y % 5 === 4 || k === 0 ? STONE.dark : y % 5 === 0 ? STONE.light : hash(Math.floor((x + (r % 2) * 5) / 10), r, 6) < 0.3 ? '#a8a294' : STONE.base);
      }
      q.rect(20, 43, 44, 3, STONE.dark);
      planks(q, [20, 18, 64, 18, 64, 28, 20, 28], OAK, 0, 4, 2);
    });
    piece(p, (q) => shingles(q, 17, 0, 50, 20, '#8a6f58', '#4f3d34', '#b0927a', (y) => Math.max(0, 5 - y)));
    glass(p, 42, 30, 9, 8, '#6b4a2f'); glass(p, 27, 21, 5, 5, '#d2a877');
    piece(p, (q) => { q.rect(54, 30, 8, 15, '#6b4a2f'); q.rect(54, 30, 8, 1, '#b58a5a'); q.rect(58, 31, 1, 14, '#4f3622'); });
    // the wheel
    piece(p, (q) => {
      const cx = 16, cy = 31;
      for (let y = 14; y < 48; y++) for (let x = 0; x < 33; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
        const spoke = Math.abs(Math.sin(a * 3 + 0.4)) * d < 3.2;
        if (d < 3) q.px(x, y, '#5e5c6a');
        else if (d > 10.5 && d < 13) q.px(x, y, a < -0.6 && a > -2.9 ? OAK.light : OAK.base);
        else if (d >= 13 && d < 16 && Math.sin(a * 10 + 0.6) > 0.1) q.px(x, y, a < -0.6 && a > -2.9 ? OAK.hi : OAK.dark);
        else if (d < 11 && spoke) q.px(x, y, OAK.dark);
      }
    });
    for (const [x, y, n] of [[5, 24, 7], [9, 41, 5], [16, 43, 4], [26, 38, 6], [3, 32, 5], [22, 20, 3]] as const) for (let i = 0; i < n; i++) { p.px(x + (i % 3 === 2 ? 1 : 0), y + i, i % 2 ? '#5f8f4b' : '#8fb45a'); p.px(x + 1, y + i, '#4a7845'); }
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
    // roof, sagging in the middle, with patches of other people's shingles
    piece(p, (q) => {
      shingles(q, 16, 3, 64, 32, '#c4553f', '#7a2f33', '#e08a62', (y) => Math.max(0, Math.round(7 - y * 0.9)));
      const cut = q.d.slice();
      for (let x = 0; x < p.w; x++) { const s = Math.round(Math.sin(((x - 16) / 64) * Math.PI) * 2); for (let y = 0; y < p.h; y++) q.d[y * p.w + x] = y - s >= 0 ? cut[(y - s) * p.w + x]! : null; }
      q.rect(29, 14, 12, 8, '#5b86a8'); q.rect(29, 14, 12, 1, '#8fb4cc'); q.rect(29, 18, 12, 1, '#3b5c7c'); q.rect(35, 15, 1, 3, '#3b5c7c');
      q.rect(59, 21, 9, 7, '#d8b25c'); q.rect(59, 21, 9, 1, '#f0d68a'); q.rect(59, 24, 9, 1, '#a07c34'); q.px(60, 22, OUT); q.px(66, 22, OUT);
      q.rect(16, 34, 64, 1, '#7a2f33');
    });
    piece(p, (q) => { q.rect(64, 1, 8, 10, STONE.base); q.rect(63, 0, 10, 3, STONE.light); q.rect(70, 3, 2, 8, STONE.dark); q.rect(65, 6, 3, 1, STONE.dark); });
    glass(p, 28, 40, 11, 11, '#5f8f8a', true); p.rect(27, 52, 13, 3, OAK.dark); for (let x = 27; x < 40; x += 2) p.px(x, 51, x % 4 === 3 ? '#e0668a' : '#5f9a4e'); for (let x = 28; x < 39; x += 3) p.px(x, 50, '#f6d76a');
    // the fishing rod against the wall, the net on its hook
    p.line(68, 62, 74, 34, '#6b4a2f'); p.line(69, 62, 75, 34, '#d2a877'); p.line(75, 34, 76, 56, '#c9c4bc'); p.px(76, 57, '#c4493e'); p.px(76, 58, '#ffffff');
    for (let y = 40; y < 55; y++) for (let x = 69; x < 77; x++) if ((x + y) % 3 === 0 || (x - y + 60) % 3 === 0) if (x + (y - 40) * 0.1 < 76 && y < 54 - Math.abs(x - 72)) p.px(x, y, '#e2d3a4');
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
  /** 2 x 2. The mouth the stream runs into: water on the left, one dry stone lip on the right. */
  grottomouth(p, f) {
    const hole = (q: Pix, c: string, g: number): void => { q.ell(17, 14, 13 + g, 10 + g, c); q.rect(4 - g, 14, 26 + g * 2, 18, c); };
    piece(p, (q) => { hole(q, STONE.dark, 2); q.map((x, y) => (hash(x >> 2, y >> 1, 4) < 0.35 ? STONE.light : x < 8 && y < 12 ? STONE.light : x > 26 ? STONE.deep : undefined)); }, STONE.deep);
    hole(p, '#1a1622', 0);
    for (let y = 18; y < 32; y++) for (let x = 4; x < 17 + (y - 18) * 0.15; x++) {
      const t = (y - 16) / 16;
      p.px(x, y, (x * 3 + y * 2 + f * 3) % 11 === 0 && y > 21 ? '#abdcd8' : mix('#1a2434', '#5fa5c2', Math.min(1, t * t * 1.1)));
    }
    for (let y = 24; y < 32; y++) p.rect(18, y, 12, 1, mix('#2a2630', STONE.dark, (y - 23) / 9));
    for (const [x, n, c] of [[3, 9, '#5f8f4b'], [6, 5, '#8fb45a'], [27, 8, '#4a7845'], [30, 12, '#5f8f4b'], [22, 4, '#8fb45a']] as const) for (let i = 0; i < n; i++) { p.px(x + (i % 3 === 1 ? 1 : 0), 4 + i, c); p.px(x + 1, 4 + i, '#3d6a45'); }
  },
  /** 6 x 9. The hill on the road: one fan of rubble from the top of the cliff to the hedge. The road (row 6) runs into it from both sides; column 2 is where the key block stands. */
  landslide(p) {
    const left = (y: number): number => (y < 32 ? 34 - y * 0.12 : 30 - (y - 32) * 0.3), right = (y: number): number => (y < 32 ? 54 + y * 0.12 : 58 + (y - 32) * 0.2);
    // grit and earth under it, so that no floor shows between the stones
    for (let y = 0; y < 144; y++)
      for (let x = Math.ceil(left(y) + Math.sin(y * 0.3) * 2.5); x < right(y) + Math.sin(y * 0.23 + 1) * 3; x++) p.px(x, y, hash(x >> 1, y >> 1, 3) < 0.3 ? '#5e5148' : hash(x, y, 4) < 0.12 ? '#8f8272' : '#75685a');
    // what is left of the road under it
    for (let y = 95; y < 113; y++) for (let x = 8; x < 80; x++) {
      const near = Math.abs(x - 40) / 34 + (hash(x >> 1, y >> 1, 12) - 0.5) * 0.5;
      if (near < 0.95) p.px(x, y, near > 0.6 ? '#b8a27c' : near > 0.35 ? '#8f7e66' : '#5e5148');
    }
    // a few great blocks of the cliff's own stone, the highest ones furthest back
    for (const [x, y, r, k] of [
      [47, 9, 14, 1], [39, 26, 11, 2], [57, 29, 12, 3], [33, 44, 13, 4], [55, 48, 13, 5], [27, 66, 13, 6], [49, 70, 15, 7], [70, 70, 11, 8],
      [13, 87, 11, 9], [34, 86, 13, 10], [57, 87, 13, 11], [79, 88, 10, 12], [15, 121, 12, 13], [37, 121, 12, 14], [59, 122, 12, 15],
      [10, 137, 10, 16], [28, 138, 11, 17], [50, 139, 11, 18], [70, 137, 12, 19], [86, 139, 9, 20],
    ] as const) crag(p, x, y, r, k);
    for (const [x, y] of [[14, 101], [22, 107], [66, 99], [73, 106], [27, 99], [57, 108], [83, 104]] as const) crag(p, x, y, 3, x);
    p.rect(33, 108, 15, 3, '#1f1a2470');
    // the cart: tilted, buried up to its shafts
    piece(p, (q) => { planks(q, [62, 72, 80, 64, 84, 74, 66, 83], OAK, -0.4, 4, 5); limb(q, [80, 66, 94, 56], 1.3, 1, OAK); limb(q, [83, 72, 95, 65], 1.3, 1, OAK); });
    piece(p, (q) => { for (let a = 0; a < 64; a++) { const t = (a / 64) * 6.283; q.px(80 + Math.cos(t) * 6, 79 + Math.sin(t) * 6, OAK.dark); q.px(80 + Math.cos(t) * 5, 79 + Math.sin(t) * 5, OAK.light); } q.line(75, 75, 85, 83, OAK.base); q.line(85, 75, 75, 83, OAK.base); q.rect(79, 78, 2, 2, '#5e5c6a'); });
    for (const [x, y, r, k] of [[64, 82, 8, 40], [84, 88, 6, 43]] as const) crag(p, x, y, r, k);
  },
};
/** Thin hanging boughs with gaps between them: whoever stands behind them can be made out. */
function curtain(p: Pix, w: number, foot: number, top: number, seed: number): void {
  for (let x = 1; x < w - 1; x++) {
    const u = Math.abs(x - w / 2 + 0.5) / (w / 2);
    if (x % 3 === 2 || hash(x, 1, seed) < 0.12) continue;
    const y1 = foot - Math.round(u * u * 5) - Math.floor(hash(x, 2, seed) * 6), y0 = Math.round(top + u * u * 4);
    for (let y = y0; y <= y1; y++) {
      const s = x + (Math.sin(y * 0.22 + x) > 0.75 ? 1 : 0), t = (y + Math.floor(hash(x, 3, seed) * 5)) % 5;
      if (y === y1 && t > 2) continue;
      p.px(s, y, t === 0 ? LEAF.hi : t === 2 ? LEAF.base : x % 3 === 0 ? LEAF.light : t === 4 ? LEAF.dark : LEAF.base);
    }
  }
}
function dome(p: Pix, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  const all: [number, number, number][] = [];
  for (let y = cy - ry; y <= cy + ry; y += 4) for (let x = cx - rx; x <= cx + rx; x += 5.5) {
    const jx = x + (hash(x, y, seed) - 0.5) * 4;
    if (((jx - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 0.86) all.push([jx, y, 4.6 + hash(y, x, seed) * 1.8]);
  }
  all.sort((a, b) => a[1] - b[1]);
  piece(p, (q) => { for (const [x, y, r] of all) puff(q, Math.min(cx + rx - r + 2, Math.max(cx - rx + r - 2, x)), Math.max(r, y), r, LEAF, seed + Math.round(x + y * 3)); }, '#2a4636');
}

for (const [id, w, h] of SOUTH_PICTURES) {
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
/** The bluffs of the south: level beds of grey-brown stone that break off in steps. */
T.cliff_bluff = (p, _f, v = 0) => {
  const base = '#948a7a', dark = '#5f5850', light = '#c4b8a0', deep = '#3f3a38', k = v & 15;
  const beds = k ? [4, 3, 5, 4] : [3, 5, 3, 5];
  let y0 = 0;
  beds.forEach((h, i) => {
    const tone = [mix(base, light, 0.22), base, mix(base, dark, 0.16), mix(base, light, 0.08)][(i + k) % 4]!;
    for (let x = 0; x < 16; x++) {
      const n = hash((x + i * 5) >> 2, i + k * 4, 41), d = n < 0.25 ? 1 : 0;
      for (let y = y0; y < y0 + h; y++) p.px(x, y, tone);
      p.px(x, y0 + d, mix(tone, light, 0.7)); if (d) p.px(x, y0, mix(tone, dark, 0.55));
      p.px(x, y0 + h - 1, n > 0.82 ? mix(tone, dark, 0.3) : dark);
      if (h > 4 && hash(x >> 1, i, 43 + k) < 0.16) p.px(x, y0 + 3, mix(tone, dark, 0.45));
    }
    const cx = 1 + Math.floor(hash(i, k, 47) * 13);
    p.rect(cx, y0 + 1, 1, h - 1, dark); p.px(cx + 1, y0 + 1, mix(tone, light, 0.8));
    y0 += h;
  });
  if (!(v & CLIFF_W)) for (let y = 0; y < 16; y++) { const n = hash(y >> 2, 1, 51 + k) < 0.5 ? 1 : 0; p.px(0, y, deep); if (n) p.px(1, y, deep); p.px(1 + n, y, light); }
  if (!(v & CLIFF_E)) for (let y = 0; y < 16; y++) { const n = hash(y >> 2, 2, 52 + k) < 0.5 ? 1 : 0; p.px(15, y, deep); if (n) p.px(14, y, deep); p.px(14 - n, y, dark); }
  if (!(v & CLIFF_S)) for (let x = 0; x < 16; x++) { const n = hash(x >> 2, 3, 53 + k) < 0.5 ? 1 : 0; p.px(x, 15, deep); p.px(x, 14 - n, dark); if (n) p.px(x, 14, deep); }
  if (!(v & CLIFF_N)) { p.rect(0, 0, 16, 2, '#a5c46e'); p.rect(0, 0, 16, 1, '#c2d98a'); for (let x = 0; x < 16; x++) { const h = hash(x, 0, 65 + k) < 0.4; if (h) p.px(x, 2, '#7fae58'); p.px(x, h ? 3 : 2, deep); } }
};
TILE_VARIANTS.cliff_bluff = 2;
/** Black mud that would swallow a man: slow bubbles, a wet shine. */
/** Bog: black, wet and slow. The sky lies on it in long flat gleams, scum drifts on it, and it breathes. */
T.quagmire = (p, f, v = 0) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const a = Math.PI / 8, s = Math.sin((x + y * 2) * a + v * 2) + Math.sin((y * 3 - x) * a + v);
    p.px(x, y, s > 1.45 ? '#4a4336' : s < -1.2 ? '#231f22' : '#322c2a');
  }
  // gleams, sliding a pixel to and fro
  const d = f === 1 ? 1 : f === 3 ? -1 : 0;
  for (const [x, y, w] of v ? [[2, 3, 6], [10, 8, 4], [4, 13, 5]] as const : [[8, 2, 5], [1, 7, 7], [10, 12, 5]] as const) {
    p.rect(x + d, y, w, 1, '#7f9296'); p.rect(x + 1 + d, y, Math.max(1, w - 3), 1, '#c3d3cf'); p.rect(x + 1 + d, y + 1, w - 1, 1, '#4d5757');
  }
  if (v) { p.ell(12, 13, 2.6, 1.4, '#5f7440'); p.px(11, 12, '#8aa058'); p.px(13, 13, '#8aa058'); }
  // one slow bubble: it swells, bursts, and leaves a ring
  const [bx, by] = v ? [6, 8] : [4, 12], ph = (f + v * 2) % 4;
  if (ph === 0) p.px(bx, by, '#6f6552');
  if (ph === 1) { p.ell(bx + 0.5, by, 2, 1.8, '#5b5243'); p.px(bx, by - 1, '#dfe6da'); }
  if (ph === 2) { p.ell(bx + 0.5, by - 0.5, 3, 2.6, '#6b604d'); p.px(bx - 1, by - 2, '#f2f6ea'); p.px(bx, by - 2, '#dfe6da'); p.rect(bx - 1, by + 2, 4, 1, '#1d1a1d'); }
  if (ph === 3) for (let k = 0; k < 14; k++) { const t = (k / 14) * 6.283; p.px(bx + 0.5 + Math.cos(t) * 4, by + Math.sin(t) * 2.2, k % 3 ? '#77715f' : '#aab4a8'); }
};
TILE_VARIANTS.quagmire = 2;
/** A lamp that has gone down into the bog and leans, still lit; its light lies on the wet mud. */
T.lamp_sunk = (p, f) => {
  piece(p, (q) => { q.line(9, 14, 6, 5, '#4a4450'); q.line(10, 14, 7, 5, '#6d6673'); q.rect(3, 1, 5, 5, '#3a3440'); q.rect(4, 2, 3, 3, f ? '#ffe9a8' : '#ffd27a'); q.px(5, 3, '#fffbe6'); q.px(5, 0, '#3a3440'); });
  p.ell(9.5, 14, 4, 1.4, '#1d1a1d'); p.rect(3 + f, 15, 6, 1, '#c98f4e'); p.rect(4, 13, 3 - f, 1, '#e4b45e');
};
/** What is left of a post: a slanting stump with a ring round it. */
T.post_sunk = (p) => {
  piece(p, (q) => { limb(q, [9, 13, 6, 5], 2, 1.8, TIMBER); });
  for (let k = 0; k < 16; k++) { const t = (k / 16) * 6.283; p.px(9 + Math.cos(t) * 5, 13 + Math.sin(t) * 2, k % 2 ? '#7f9296' : '#4d5757'); }
};
/** The last board of a jetty, broken off; the jetty lies to the right. */
T.jetty_end = (p) => {
  for (let r = 0; r < 4; r++) { const x0 = [6, 2, 9, 4][r]!; for (let x = x0; x < 16; x++) { p.px(x, r * 4, OAK.light); p.px(x, r * 4 + 1, OAK.base); p.px(x, r * 4 + 2, OAK.base); p.px(x, r * 4 + 3, OAK.deep); } p.px(x0, r * 4, OAK.hi); p.px(x0 - 1, r * 4 + 1, OAK.dark); }
  p.px(12, 2, OUT); p.px(12, 10, OUT);
};
const HEN = { b: '#d98a4a', l: '#f0b070', d: '#a35a30' }, HENW = { b: '#efe6d2', l: '#ffffff', d: '#c2b49a' };
const hen = (c: typeof HEN, flip: boolean) => obj((p, f) => {
  p.poly([3, 7, 5, 5, 6, 8, 11, 8, 12, 11, 10, 14, 5, 14, 3, 11], c.b); p.rect(6, 9, 4, 1, c.l); p.rect(6, 11, 4, 1, c.d); p.px(5, 13, c.d); p.rect(7, 14, 1, 2, '#e0a040'); p.rect(9, 14, 1, 2, '#e0a040');
  if (f % 2) { p.rect(11, 10, 3, 4, c.b); p.rect(12, 9, 2, 1, '#c4493e'); p.px(12, 12, OUT); p.px(14, 13, '#e0a040'); } else { p.rect(10, 5, 3, 4, c.b); p.px(10, 5, c.l); p.rect(10, 3, 3, 2, '#c4493e'); p.px(12, 6, OUT); p.px(13, 7, '#e0a040'); p.px(12, 8, '#c4493e'); }
  if (flip) p.mirror();
});
T.hen = hen(HEN, false); T.hen_white = hen(HENW, true);
T.mallard = (p, f) => {
  const q = new Pix(16, 16), y = f % 2;
  q.poly([2, 8 + y, 5, 10 + y, 10, 9 + y, 13, 11 + y, 11, 14, 5, 14, 2, 11 + y], '#a08a6c'); q.rect(5, 11 + y, 5, 1, '#cbb48e'); q.rect(6, 12 + y, 3, 1, '#4a8db5');
  q.rect(10, 5 + y, 4, 5, '#3f7a4e'); q.rect(10, 5 + y, 3, 1, '#6fae6a'); q.rect(10, 9 + y, 4, 1, '#ffffff'); q.px(12, 6 + y, OUT); q.rect(14, 7 + y, 2, 1, '#f1a64e'); q.outline(OUT);
  q.d.forEach((c, i) => { if (c) p.d[i] = c; });
  p.rect(2, 14, 11, 2, null); p.rect(1, 14, 13, 1, '#abdcd8'); p.px(0, 13, FOAM); p.px(15, 13, FOAM); p.rect(4 + y, 15, 6, 1, '#6fa9c9');
};
T.gull = obj((p, f) => { p.poly([2, 10, 6, 7, 11, 8, 11, 12, 6, 13], '#f4f4ee'); p.poly([1, 10, 5, 8, 9, 10, 5, 12], '#a3adb8'); p.px(1, 11, '#33313b'); p.rect(10, 4 + (f % 2), 3, 4, '#ffffff'); p.px(12, 5 + (f % 2), OUT); p.rect(13, 6 + (f % 2), 2, 1, '#f1a64e'); p.rect(8, 13, 1, 2, '#e0a040'); });
/** A post in the water with a tin hat hung on it. */
T.hatpost = (p, f) => {
  piece(p, (q) => { q.rect(6, 8, 4, 7, OAK.base); q.rect(6, 8, 1, 7, OAK.light); });
  piece(p, (q) => { q.ell(8, 5, 4.4, 4.4, '#aab4c4'); q.rect(1, 6, 14, 2, '#7d8798'); q.rect(1, 6, 14, 1, '#d5dde4'); q.rect(5, 2, 2, 3, '#ffffff'); q.rect(10, 3, 2, 3, '#7d8798'); q.rect(3, 8, 10, 2, null); q.rect(6, 8, 4, 2, OAK.dark); });
  p.rect(4, 15, 9, 1, FOAM); if (f % 2) { p.px(5, 1, '#ffffff'); p.px(3, 3, '#ffffff'); p.px(4, 2, '#ffffff'); }
};
T.ringpost = (p) => { piece(p, (q) => { q.rect(5, 6, 6, 9, OAK.base); q.rect(5, 6, 2, 9, OAK.light); q.ell(8, 6, 3.4, 2, OAK.hi); q.rect(5, 9, 6, 3, '#c4493e'); q.rect(5, 9, 2, 3, '#e8806a'); }); p.rect(3, 15, 10, 1, FOAM); };
/** Flat stones, piled up by somebody who comes here often. */
T.flatstones = (p) => { shadow(p, 8, 14, 7, 1.6); for (const [x, y, r, c] of [[5, 13, 4, STONE], [11, 13, 4, WET], [8, 11, 4.5, STONE], [6, 9, 3.4, WET], [10, 8, 3, STONE], [8, 6, 2.8, WET]] as const) piece(p, (q) => { q.ell(x, y, r, 1.8, c.base); q.rect(x - r + 2, y - 1, r + 1, 1, c.hi); }, c.deep); };
/** Bean plants tied to three crossed poles. */
T.beans = (p, _f, v = 0) => {
  piece(p, (q) => {
    q.line(4, 15, 9, 1, '#c9a26a'); q.line(12, 15, 7, 1, '#8f6a42');
    for (const [x, y, r] of [[8, 4, 2.6], [6, 8, 3], [10, 8, 3], [5, 12, 3], [11, 12, 3], [8, 11, 2.8]] as const) puff(q, x, y, r, LEAF, 60 + v * 7 + x);
  }, '#2a4636');
  for (const [x, y] of v ? [[7, 5], [11, 9], [5, 11]] : [[9, 4], [5, 8], [10, 12]]) { p.rect(x!, y!, 2, 1, '#e4572e'); p.px(x!, y! - 1, '#f6a08a'); }
  for (const [x, y] of v ? [[9, 7], [12, 12]] : [[7, 9], [3, 12]]) p.rect(x!, y!, 1, 3, '#dff09a');
};
TILE_VARIANTS.beans = 2;
/** The pie on Greta's sill, one slice gone. */
T.pie = (p, f) => {
  piece(p, (q) => { q.ell(8, 10.5, 6, 3, '#d99a4a'); q.rect(3, 10, 11, 3, '#a8a6b4'); q.rect(4, 13, 9, 1, '#7d7c88'); q.ell(8, 9.6, 5.4, 2.6, '#f0c070'); q.poly([8, 9.5, 14, 8, 14, 13, 10, 13], '#8c2f3a'); q.rect(10, 11, 4, 1, '#d85a5a'); q.px(5, 9, '#a5662e'); q.px(7, 8, '#a5662e'); q.px(6, 11, '#a5662e'); });
  for (const x of [5, 9]) for (let y = 0; y < 5; y++) if ((y + f + x) % 5 < 4) p.px(x + Math.round(Math.sin((y + f * 2) * 1.1)), y, y < 2 ? '#ffffff88' : '#ffffffd0');
};
/** A chimney that somebody built after supper. */
T.chimney_bent = (p) => {
  piece(p, (q) => { for (let y = 4; y < 16; y++) { const x = Math.round(3 + Math.sin(y * 0.42) * 2.6 + (y < 8 ? 3 : 0)); q.rect(x, y, 7, 1, y % 3 === 0 ? '#6e3a33' : '#a35a48'); q.px(x, y, '#c4785e'); q.px(x + 6, y, '#6e3a33'); if (y % 3) q.px(x + (y % 2 ? 2 : 4), y, '#6e3a33'); } q.rect(5, 3, 10, 2, '#99958b'); q.rect(5, 3, 10, 1, '#d2c8b4'); });
  p.px(11, 1, '#e0eef0'); p.px(12, 0, '#c5d5dc'); p.px(9, 0, '#e0eef0');
};
T.gatepost = obj((p) => { p.rect(4, 4, 8, 11, STONE.base); p.rect(4, 4, 2, 11, STONE.light); p.rect(10, 4, 2, 11, STONE.dark); p.rect(4, 8, 8, 1, STONE.dark); p.rect(4, 12, 8, 1, STONE.dark); p.rect(3, 3, 10, 2, STONE.hi); p.ell(8, 1.8, 2.6, 2, STONE.light); });
T.coop = obj((p) => { p.rect(2, 7, 12, 7, OAK.light); for (let x = 2; x < 14; x += 3) p.rect(x, 7, 1, 7, OAK.dark); p.rect(6, 9, 4, 5, '#2a2230'); p.poly([0, 8, 4, 1, 12, 1, 16, 8], '#c4553f'); p.rect(4, 1, 8, 1, '#e08a62'); p.rect(2, 5, 12, 1, '#7a2f33'); p.rect(1, 7, 14, 1, '#7a2f33'); p.rect(6, 14, 4, 1, OAK.hi); });
T.kennel = obj((p) => { p.rect(2, 7, 12, 8, '#7fa5b8'); for (let y = 9; y < 15; y += 3) p.rect(2, y, 12, 1, '#54788c'); p.ell(8, 11.5, 3.2, 3.4, '#221c28'); p.rect(5, 12, 6, 3, '#221c28'); p.poly([0, 8, 8, 0, 16, 8], '#b8684e'); p.line(1, 7, 8, 1, '#e09a78'); p.rect(1, 7, 14, 1, '#6e3a33'); p.rect(6, 4, 4, 2, '#f4efd0'); p.px(7, 5, '#c4493e'); });
/** One rail has come down: there is a way in for somebody small. */
T.fence_loose = obj((p) => { for (const x of [1, 12]) { p.rect(x, 2, 3, 13, OAK.light); p.rect(x + 2, 2, 1, 13, OAK.dark); p.rect(x, 2, 3, 1, OAK.hi); } p.rect(4, 4, 8, 2, OAK.light); p.rect(4, 5, 8, 1, OAK.dark); p.line(4, 9, 12, 14, OAK.light); p.line(4, 10, 12, 15, OAK.dark); });
/** Two wet prints of a bare foot, going east. */
T.footprints = (p) => { const c = '#8f6a42', d = '#a87f4c'; for (const [x, y] of [[2, 4], [9, 10]] as const) { p.ell(x + 1.2, y + 1.5, 1.6, 1.4, c); p.rect(x + 2, y + 1, 2, 1, d); p.ell(x + 4.4, y + 1.5, 1.6, 1.7, c); p.px(x + 6, y, c); p.px(x + 6, y + 2, c); p.px(x + 6, y + 1, c); } };
/** A crab that has moved into something much too big. */
T.hermit = (p, f) => {
  shadow(p, 8, 14, 7, 1.6);
  piece(p, (q) => { q.ell(9, 7, 6, 5.6, '#e8c8a0'); q.ell(8.4, 6.2, 4, 3.6, '#f8e6cc'); q.ell(9.5, 7.2, 2.6, 2.4, '#d99a78'); q.px(9, 7, '#8f5a48'); q.px(10, 7, '#8f5a48'); q.poly([13, 3, 16, 0, 15, 6], '#d99a78'); q.line(4, 9, 14, 10, '#c98a6a'); });
  piece(p, (q) => { q.rect(3, 11, 8, 3, '#d8553f'); q.rect(3, 11, 8, 1, '#f08a68'); q.rect(1, 10 - (f % 2), 2, 3, '#d8553f'); q.rect(12, 12, 2, 2, '#d8553f'); q.px(4, 9, '#d8553f'); q.px(7, 9, '#d8553f'); q.px(4, 8, OUT); q.px(7, 8, OUT); for (const x of [3, 6, 9]) q.px(x + (f % 2), 14, '#a03a30'); });
};
/** The mountain's fire on the water. */
T.fireglow = (p, f, v = 0) => { for (let i = 0; i < 6; i++) { const x = Math.floor(hash(i, v, 81) * 9), y = 1 + i * 2.6, w = 3 + Math.floor(hash(i, v, 82) * 6) - ((i + f) % 2); p.rect(x + ((i + f) % 2), y, w, 1, i % 3 === 1 ? '#ffd890' : '#ee9a50'); p.rect(x + 1, y + 1, w - 1, 1, '#c06a4ab0'); } };
TILE_VARIANTS.fireglow = 2;
T.fireglow_far = (p, f, v = 0) => { for (let i = 0; i < 3; i++) p.rect(Math.floor(hash(i, v, 85) * 9) + ((i + f) % 2), 3 + i * 4, 3 + (i % 2), 1, i % 2 ? '#eeb070' : '#c98a78'); };
TILE_VARIANTS.fireglow_far = 2;
