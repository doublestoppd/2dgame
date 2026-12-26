// Region 7: the desert and the ash. What stands or lies on one screen only:
// the glass that lightning made, the gate of Sunwell, the shrine in the dune,
// the crane, the burnt carts, what is left of the walls of the Citadel.
//
// Every picture is painted whole and cut into tiles `<name>_<column><row>`
// (sizes in src/core/tileset.ts, DESERT_PICTURES). Light from the top left.

import { DESERT_PICTURES } from '../../core/tileset';
import { hash, mix, Pix } from './draw';
import { IRON } from './fronts';
import { limb, lump, OAK, piece, type Tone } from './south';
import { QUADS, TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const INK = '#1f1a24', NIGHT = '#0f0c14';
const SAND: Tone = { deep: '#6c4233', dark: '#8d5c3c', base: '#bd8a55', light: '#dfb67c', hi: '#f7dfab' };
const PLASTER: Tone = { deep: '#8d5c3c', dark: '#b98a54', base: '#e2c084', light: '#f0d59c', hi: '#fdf0c8' };
const COPPER: Tone = { deep: '#6b2f1d', dark: '#9a4a28', base: '#cc6c36', light: '#eb9a52', hi: '#ffd79a' };
const BONE: Tone = { deep: '#8d7860', dark: '#b9a486', base: '#e2d3b4', light: '#f5ebd2', hi: '#fffaea' };
const COAL: Tone = { deep: '#17141b', dark: '#29242f', base: '#3f3846', light: '#5d5466', hi: '#857a8c' };
const BASALT: Tone = { deep: '#231f2b', dark: '#3b3441', base: '#5b5262', light: '#80758a', hi: '#aaa0b0' };
const HIDE: Tone = { deep: '#5a3422', dark: '#834e2c', base: '#ae7040', light: '#cf9358', hi: '#ecc088' };
const SACK: Tone = { deep: '#7c6345', dark: '#a68a62', base: '#c9ae7e', light: '#e2cb9c', hi: '#f6e8c2' };
/** Fused sand: dark in the heart, green where the light goes through, straw on the edge that catches it. */
const GLASS: Tone = { deep: '#27463f', dark: '#3f7059', base: '#72a578', light: '#b2cf95', hi: '#f6fbd6' };
const HOT = ['#a8432a', '#e4762e', '#ffd27a'] as const;
const DUNE = '#dbad68', CREST = '#f1d69b', LEE = '#cc9c58';

// ---------------------------------------------------------------- brushes
/** Sand blown against a thing: a low heap with a crest in the light, running out to nothing at both ends and in front. */
function bank(p: Pix, cx: number, foot: number, half: number, high: number, seed = 1): void {
  for (let x = Math.floor(cx - half); x < cx + half; x++) {
    const u = Math.abs(x + 0.5 - cx) / half, k = (1 - u * u) ** 0.7;
    const top = foot - high * k * (0.8 + hash(x >> 2, seed, 3) * 0.12 + Math.sin(x * 0.45 + seed) * 0.12), low = foot + 1.6 * k + Math.sin(x * 0.6 + seed) * 0.6;
    for (let y = Math.round(top); y < low; y++) p.px(x, y, y === Math.round(top) ? CREST : y < top + 2 ? '#e6be80' : y > low - 1.2 && x > cx - half * 0.3 ? LEE : DUNE);
  }
}
/** Courses of dressed stone. */
function courses(p: Pix, x0: number, y0: number, w0: number, h0: number, t: Tone, w: number, h: number, seed: number): void {
  for (let y = y0; y < y0 + h0; y++) for (let x = x0; x < x0 + w0; x++) {
    const row = Math.floor((y - y0) / h), k = (y - y0) % h, off = Math.floor(hash(row, 1, seed) * w), n = Math.floor((x + off) / w), tone = hash(n, row, seed + 1);
    p.px(x, y, k === h - 1 || (x + off) % w === w - 1 ? t.dark : k === 0 && tone > 0.25 ? mix(t.base, t.light, 0.75) : tone < 0.22 ? mix(t.base, t.dark, 0.4) : tone > 0.82 ? mix(t.base, t.light, 0.4) : t.base);
  }
}
/** A round column of the builders, whole or broken off at `y0`. */
function column(p: Pix, x: number, y0: number, y1: number, w: number, t: Tone, broken = false): void {
  piece(p, (q) => {
    for (let y = y0; y < y1 - 2; y++) for (let i = 1; i < w - 1; i++) {
      if (broken && y < y0 + [2, 1, 0, 1, 1, 3, 4, 3, 5, 4][i % 10]!) continue;
      const u = (i - 1) / Math.max(1, w - 3);
      q.px(x + i, y, u < 0.2 ? t.hi : u < 0.45 ? t.light : u < 0.75 ? t.base : t.dark);
    }
    if (!broken) { q.rect(x, y0, w, 3, t.light); q.rect(x, y0, w, 1, t.hi); q.rect(x + w - 2, y0 + 1, 2, 2, t.dark); }
    q.rect(x, y1 - 3, w, 3, t.light); q.rect(x, y1 - 3, w, 1, t.hi); q.rect(x + w - 2, y1 - 2, 2, 2, t.dark); q.rect(x, y1 - 1, w, 1, t.dark);
  }, t.deep);
}
/** A shard of glass from (bx, by) to its tip: lit left face, dark right face, a bright edge between them. */
function shard(p: Pix, bx: number, by: number, tx: number, ty: number, w: number, t: Tone = GLASS): void {
  piece(p, (q) => {
    const L = Math.hypot(tx - bx, ty - by) || 1, nx = -(ty - by) / L, ny = (tx - bx) / L, sx = bx + (tx - bx) * 0.36, sy = by + (ty - by) * 0.36;
    const k = w / 2, s = nx < 0 || (nx === 0 && ny < 0) ? 1 : -1;
    q.poly([bx + nx * k * 0.6 * s, by + ny * k * 0.6 * s, sx + nx * k * s, sy + ny * k * s, tx, ty, bx, by], t.light);
    q.poly([bx, by, tx, ty, sx - nx * k * s, sy - ny * k * s, bx - nx * k * 0.6 * s, by - ny * k * 0.6 * s], t.dark);
    for (let i = 2; i < L; i++) q.px(bx + ((tx - bx) * i) / L, by + ((ty - by) * i) / L, i > L * 0.4 ? t.hi : t.base);
    q.map((x, y, c) => { const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / L; return d < 0.22 ? mix(c, t.deep, 0.4) : undefined; });
    q.px(sx + nx * (k - 1) * s, sy + ny * (k - 1) * s, t.hi);
  }, t.deep);
}
/** A broken block with a lit top, a front and a dark side. */
function chunk(p: Pix, x: number, y: number, w: number, h: number, t: Tone, top = 3): void {
  piece(p, (q) => {
    q.poly([x, y + top, x + 2, y, x + w, y + 1, x + w, y + h - 1, x + w - 1, y + h, x + 1, y + h, x, y + h - 1], t.base);
    q.map((i, j) => (j < y + top ? (j === y || q.get(i, j - 1) === null ? t.hi : t.light) : i >= x + w - 2 ? t.dark : j === y + h - 1 ? t.dark : j === y + top ? mix(t.base, t.light, 0.5) : undefined));
  }, t.deep);
}
/** Links hanging from (x, y0) to (x1, y1). */
function chain(p: Pix, x: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x, y1 - y0)));
  for (let i = 0; i <= n; i++) {
    const a = Math.round(x + ((x1 - x) * i) / n), b = Math.round(y0 + ((y1 - y0) * i) / n), k = i % 4;
    if (k < 2) { p.px(a - 1, b, '#a7a1b2'); p.px(a + 1, b, '#4a4556'); p.px(a, b, k ? '#2c2835' : '#d3cedb'); } else { p.px(a, b, '#c2bccb'); p.px(a + 1, b, '#2c2835'); }
  }
}
/** What stands in the melt: cut off along the surface between two columns of pixels, with a hot line where it goes under. */
function sink(p: Pix, x0: number, x1: number, line: (x: number) => number, f: number): void {
  for (let x = x0; x < x1; x++) {
    const y = Math.round(line(x) + Math.sin(x * 0.5 + f * 1.57) * 0.7), wet = p.get(x, y) !== null;
    for (let j = y + 1; j < p.h; j++) p.px(x, j, null);
    if (wet) { p.px(x, y, '#fff3c0'); p.px(x, y - 1, HOT[1]); if (p.get(x, y - 2) !== null) p.px(x, y - 2, HOT[0]); }
  }
}

// ---------------------------------------------------------------- fused sand
QUADS.add('glass'); TILE_VARIANTS.glass = 4;
/** One 32-pixel pattern over four looks: smoky green, a slow change of depth, a few gleams of unequal length. */
let sheet: Pix | null = null;
T.glass = (p, _f, v = 0) => {
  if (!sheet) {
    sheet = new Pix(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const k = Math.sin((x / 32) * 6.283 + Math.sin((y / 32) * 6.283) * 1.3) + Math.sin(((x + y * 2) / 32) * 6.283 + 1.7) * 0.8;
      sheet.px(x, y, k > 0.95 ? '#95ba90' : k > -0.85 ? '#88b088' : '#7ca683');
    }
    const gleam = (x: number, y: number, n: number, wide = 1): void => { for (let i = 0; i < n; i++) for (let j = 0; j < wide; j++) { const X = (x + i + j) & 31, Y = (y - i + 32) & 31; sheet!.px(X, Y, i === 0 || i === n - 1 || j ? '#b9d6a6' : '#eef7d2'); } };
    gleam(5, 14, 8, 2); gleam(10, 15, 4); gleam(22, 27, 6, 2); gleam(27, 9, 3); gleam(15, 29, 3);
    for (const [x, y] of [[3, 24], [18, 6], [29, 19], [12, 21]] as const) { sheet.px(x, y, '#5f8c70'); sheet.px(x + 1, y, '#5f8c70'); sheet.px(x, y - 1, '#cfe6b4'); }
  }
  const ox = v & 1 ? 16 : 0, oy = v & 2 ? 16 : 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, sheet.get(ox + x, oy + y));
};

type Paint = (p: Pix, f: number) => void;
const wob = (y: number): number => hash(y >> 2, 5, 89);
/** A small thing that has a painter already, as part of a larger picture. */
function lend(p: Pix, id: string, x: number, y: number, dx = (_y: number): number => 0): void {
  const q = new Pix(16, 16);
  T[id]!(q, 0, 0);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = q.get(i, j); if (c != null) p.px(x + i + dx(j), y + j, c); }
}
const PAINT: Record<string, Paint> = {
  /** 3 x 3, flat. Where the bolt went in: a burnt eye, cracks running out of it through the glass. */
  strike(p) {
    const ray = (pts: readonly number[]): void => {
      for (let i = 2; i < pts.length; i += 2) { p.line(pts[i - 2]! + 1, pts[i - 1]! + 1, pts[i]! + 1, pts[i + 1]! + 1, '#cfe6b4'); }
      for (let i = 2; i < pts.length; i += 2) p.line(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!, i < 5 ? '#3a5c4c' : '#557f68');
    };
    ray([24, 22, 14, 18, 9, 10, 2, 7]); ray([14, 18, 5, 21]); ray([25, 21, 27, 12, 35, 4]); ray([27, 12, 23, 5]); ray([26, 24, 37, 25, 45, 20]); ray([37, 25, 42, 32]);
    ray([25, 25, 29, 35, 27, 45]); ray([23, 25, 14, 32, 11, 41]); ray([14, 32, 5, 33]);
    p.ell(24.5, 23.5, 6.4, 4.6, '#5b7a58'); p.ell(24.5, 23.5, 5, 3.4, '#3d4a38'); p.ell(24, 23.2, 3.2, 2.1, '#241f22');
    p.rect(21, 25, 7, 1, '#b2cf95'); p.px(28, 24, '#f6fbd6'); p.px(23, 23, '#4a3a34'); p.px(20, 21, '#241f22'); p.px(29, 21, '#5b7a58');
  },
  /** 3 x 2, its upper corners left out. Glass that shot up out of the ground where the bolt struck twice. */
  fulgur(p) {
    for (let x = 1; x < 46; x++) for (let y = 27; y < 31; y++) if (((x - 23.5) / 22.5) ** 2 + ((y - 28.5) / 2.6) ** 2 < 1) p.px(x, y, '#27463f70');
    shard(p, 26, 28, 31, 2, 9); shard(p, 17, 28, 20, 7, 7); shard(p, 33, 28, 42, 14, 7); shard(p, 12, 28, 6, 14, 6); shard(p, 22, 29, 25, 13, 6);
    shard(p, 38, 29, 46, 22, 5); shard(p, 7, 29, 1, 22, 4); shard(p, 30, 29, 35, 18, 5); shard(p, 15, 29, 13, 20, 5);
    // splinters round its foot, and a little sand that has blown in from the left and runs out to nothing
    for (const [x, y] of [[10, 30], [20, 31], [31, 30], [41, 31]] as const) { p.px(x, y, GLASS.light); p.px(x + 1, y, GLASS.dark); }
    bank(p, 7, 30, 7, 2.6, 4); shard(p, 28, 31, 32, 24, 4);
  },
  /** 5 x 5. A tree the eruption turned to glass, root and twig. */
  glasstree(p) {
    const g: Tone = { deep: '#16302f', dark: '#33665a', base: '#5e9c80', light: '#a9d6a8', hi: '#f4ffe2' };
    for (let y = 72; y < 80; y++) for (let x = 24; x < 62; x++) if (((x - 44) / 15) ** 2 + ((y - 76.5) / 3) ** 2 < 1) p.px(x, y, '#150f1f66');
    /** A straight run of glass with two faces: branches break at angles, they do not bend. */
    const bar = (x0: number, y0: number, x1: number, y1: number, a: number, b: number): void => piece(p, (q) => {
      const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, s = nx + ny * 1.2 < 0 ? 1 : -1;
      q.poly([x0 + nx * a * s, y0 + ny * a * s, x1 + nx * b * s, y1 + ny * b * s, x1, y1, x0, y0], g.light);
      q.poly([x0, y0, x1, y1, x1 - nx * b * s, y1 - ny * b * s, x0 - nx * a * s, y0 - ny * a * s], g.dark);
      q.line(x0, y0, x1, y1, g.base); q.line(x0 + nx * (a - 0.6) * s, y0 + ny * (a - 0.6) * s, x1 + nx * (b - 0.4) * s, y1 + ny * (b - 0.4) * s, g.hi);
    }, g.deep);
    const leaf = (x: number, y: number, a: number, n: number, w = 4): void => shard(p, x, y, x + Math.cos(a) * n, y + Math.sin(a) * n, w, g);
    const spray = (x: number, y: number, dir: number, k: number): void => { for (const [d, n] of [[-1.05, 0.72], [1.0, 0.68], [-0.5, 1], [0.48, 0.9], [0, 1.25]] as const) leaf(x, y, dir + d, k * n, k > 10 ? 5 : 4); };
    // behind the trunk first, then outwards
    bar(40, 34, 37, 20, 2.2, 1.4); spray(37, 19, 4.45, 13);
    bar(40, 46, 26, 36, 3, 2); bar(26, 36, 14, 37, 2, 1.2); spray(14, 37, 2.95, 10); bar(26, 37, 18, 24, 2, 1.2); spray(18, 24, 3.95, 12);
    bar(42, 44, 55, 35, 3, 2); bar(55, 35, 66, 37, 2, 1.2); spray(66, 37, 0.15, 10); bar(55, 36, 62, 23, 2, 1.2); spray(62, 23, -0.8, 12);
    bar(41, 38, 50, 22, 2.2, 1.2); spray(50, 21, -1.25, 11); leaf(31, 38, 4.4, 12, 5); leaf(48, 38, 4.9, 11, 5); leaf(24, 38, 1.9, 9); leaf(57, 37, 1.3, 9);
    // the trunk: three long faces, splayed at the foot
    piece(p, (q) => {
      q.poly([33, 79, 35, 68, 36, 44, 39, 36, 43, 36, 45, 46, 46, 68, 48, 79], g.base);
      q.poly([33, 79, 35, 68, 36, 44, 39, 37, 40, 46, 39, 70, 37, 79], g.light);
      q.poly([43, 79, 43, 70, 43, 46, 43, 37, 45, 46, 46, 68, 48, 79], g.dark);
      q.line(40, 45, 39, 70, g.hi); q.line(36, 46, 35, 66, g.hi); q.line(43, 50, 43, 66, g.deep);
      q.line(35, 60, 39, 56, g.base); q.line(39, 64, 43, 60, g.light); q.line(43, 58, 46, 54, g.base);
    }, g.deep);
    for (const [bx, tx, ty] of [[34, 29, 73], [37, 34, 70], [46, 51, 72], [43, 46, 69]] as const) shard(p, bx, 79, tx, ty, 4, g);
    // blades that have come down
    shard(p, 8, 62, 3, 49, 5, g); shard(p, 10, 62, 14, 51, 4, g); shard(p, 71, 63, 64, 58, 4, g); shard(p, 73, 63, 75, 45, 6, g); shard(p, 76, 63, 79, 57, 3, g);
  },
  /** 3 x 4. Something as long as the gully lies here with its neck under the dune: three pairs of ribs and the skull are out. */
  wyrm(p) {
    // the dune over its back
    bank(p, 24, 15, 24, 13, 2);
    for (let x = 6; x < 42; x += 1) if (hash(x >> 2, 3, 9) < 0.5) p.px(x, 7 + Math.round(Math.sin(x * 0.4) * 1.2), LEE);
    const rib = (s: number, y: number, k: number): void => piece(p, (q) => limb(q, [24 + s * 2, y + 3, 24 + s * 9 * k, y, 24 + s * 16 * k, y + 3, 24 + s * 19 * k, y + 10], 1.7, 0.9, BONE), BONE.deep);
    for (const [y, k] of [[4, 0.7], [11, 0.88], [18, 1.02]] as const) for (const s of [-1, 1]) rib(s, y, k);
    for (const [y, r] of [[7, 2.2], [11, 2.4], [14.5, 2.6], [18, 2.8], [21.5, 3]] as const) piece(p, (q) => { q.rect(24 - r, y - 1.4, r * 2, 3, BONE.base); q.rect(24 - r, y - 1.4, r * 2 - 1, 1, BONE.hi); q.px(24 + r - 1, y + 0.6, BONE.dark); }, BONE.deep);
    bank(p, 24, 8, 9, 5, 9);
    for (const [x, y] of [[10, 15], [38, 15], [7, 22], [41, 22], [5, 29], [43, 29]] as const) bank(p, x, y, 4.4, 2.4, x);
    // horns, swept back
    for (const s of [-1, 1]) piece(p, (q) => limb(q, [24 + s * 9, 31, 24 + s * 16, 30, 24 + s * 20.5, 36, 24 + s * 19, 45, 24 + s * 15, 49], 3, 0.8, { ...BONE, base: '#cdb994', light: '#e6d6b2', dark: '#9a8363' }), BONE.deep);
    // the skull lies on its jaw, its muzzle towards us
    piece(p, (q) => {
      q.poly([13, 33, 16, 27, 22, 24, 27, 24, 33, 28, 35, 34, 34, 41, 31, 45, 31, 54, 28, 59, 20, 59, 17, 54, 17, 45, 14, 41], BONE.base);
      q.map((x, y) => {
        const top = 27 + Math.abs(x - 22) * 0.35;
        if (y < top) return BONE.light;
        if (x > 30 - (y > 44 ? 2 : 0)) return BONE.dark;
        if (y > 54) return mix(BONE.base, BONE.dark, 0.55);
        return x < 19 ? BONE.light : undefined;
      });
      // the ridge of the nose
      for (let y = 32; y < 54; y++) { q.rect(21, y, 3, 1, BONE.light); q.px(21, y, y % 7 === 3 ? BONE.light : BONE.hi); q.px(25, y, mix(BONE.base, BONE.dark, 0.5)); }
    }, BONE.deep);
    for (const [x, r] of [[17.4, 3], [30.2, 2.8]] as const) { p.ell(x, 37, r, 3.8, '#2a2028'); p.ell(x + 0.4, 38, r - 1.2, 2.2, '#120e16'); p.rect(x - 2, 33, 4, 1, BONE.hi); p.px(x + 1, 40, '#5a4640'); }
    p.rect(20, 53, 2, 3, '#3a2a30'); p.rect(26, 53, 2, 3, '#3a2a30');
    for (const [x, h] of [[18, 3], [21, 2], [24, 3], [27, 2]] as const) { p.rect(x, 59, 2, h, BONE.hi); p.px(x + 1, 59 + h, BONE.dark); }
    for (const pts of [[27, 25, 29, 30, 27, 33], [15, 43, 18, 47]]) for (let i = 2; i < pts.length; i += 2) p.line(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!, BONE.deep);
    bank(p, 14, 61, 13, 7, 7); bank(p, 33, 61.6, 12, 4, 8);
  },
  /** One tile. A crate that fell off the wagon and burst; the dune has the rest. */
  spillcrate(p) {
    lend(p, 'crate', 0, -2);
    p.rect(9, 2, 4, 3, '#2a1f1c'); p.line(9, 2, 12, 4, OAK.light); // a board stove in
    for (const [x, y, c] of [[12.4, 11, 2], [9.4, 12, 1.6], [14.2, 12.4, 1.3]] as const) piece(p, (q) => lump(q, x, y, c, c * 0.85, { ...IRON, light: '#c98f4e', hi: '#ffd27a' }, x), INK);
    bank(p, 3.5, 12.4, 4.6, 4, 1);
  },
  /** One tile. A pot lying on its side, what was in it long dry. */
  potdown(p) {
    const c: Tone = { deep: '#5e2c22', dark: '#8c4630', base: '#b9653f', light: '#d98a58', hi: '#f3b987' };
    for (let x = 2; x < 15; x++) p.px(x, 14, '#1f1a2438');
    piece(p, (q) => { lump(q, 6.5, 9.5, 5.6, 4.8, c, 3); q.rect(11, 6, 2, 7, c.base); q.rect(12, 5, 2, 9, c.light); q.rect(13, 6, 1, 8, c.dark); }, INK);
    p.rect(13, 7, 1, 5, '#2a1614'); p.rect(4, 6, 1, 8, '#f0d59c'); p.px(7, 5, c.hi); p.px(8, 6, '#f0d59c'); p.px(8, 8, '#f0d59c'); p.px(8, 10, '#f0d59c'); p.px(8, 12, '#f0d59c');
  },
  /** One tile. A sack that has slumped over, corn running out of its mouth. */
  sackdown(p) {
    for (let x = 1; x < 15; x++) p.px(x, 14, '#1f1a2438');
    piece(p, (q) => {
      q.poly([1, 12, 1, 8, 3, 5, 8, 4, 11, 6, 11, 12, 9, 14, 3, 14], SACK.base);
      q.map((x, y) => (y < 7 && x < 9 ? SACK.light : x > 8 || y > 12 ? SACK.dark : x < 3 ? SACK.light : undefined));
      q.px(4, 5, SACK.hi); q.px(5, 5, SACK.hi); q.px(3, 6, SACK.hi);
      q.poly([11, 7, 15, 5, 14, 9, 15, 12, 11, 11], SACK.light); q.rect(11, 7, 1, 5, HIDE.dark); // the open neck and its string
    }, INK);
    p.line(9, 7, 6, 8, SACK.dark); p.line(9, 10, 5, 11, SACK.dark); p.rect(14, 7, 1, 4, '#5a4330');
    for (const [x, y] of [[13, 13], [14, 14], [12, 14], [15, 13], [15, 15], [13, 15], [10, 15], [15, 12]] as const) p.px(x, y, (x + y) % 2 ? '#f2cf6e' : '#d99b3c');
  },
  /** One tile each: a column of the builders in their sandstone, whole, broken, and a drum that rolled off one. */
  sandpillar(p) {
    p.rect(12, 13, 3, 2, '#1f1a2440');
    piece(p, (q) => {
      for (let y = 2; y < 13; y++) for (let x = 4; x < 12; x++) q.px(x, y, [SAND.hi, SAND.light, SAND.light, SAND.dark, SAND.light, SAND.base, SAND.base, SAND.dark][x - 4]!);
      q.rect(2, 0, 12, 3, SAND.light); q.rect(2, 0, 12, 1, SAND.hi); q.rect(2, 2, 12, 1, SAND.dark); q.rect(12, 1, 2, 2, SAND.dark);
      q.rect(3, 12, 10, 3, SAND.light); q.rect(3, 12, 10, 1, SAND.hi); q.rect(11, 13, 2, 2, SAND.dark); q.rect(3, 14, 10, 1, SAND.dark);
    }, SAND.deep);
    bank(p, 4, 14.8, 4.5, 2, 3);
  },
  sandstump(p) {
    p.rect(13, 13, 2, 2, '#1f1a2440');
    piece(p, (q) => {
      const top = [6, 5, 6, 8, 7, 9, 10, 9];
      for (let x = 4; x < 12; x++) for (let y = top[x - 4]!; y < 13; y++) q.px(x, y, y === top[x - 4]! ? SAND.hi : [SAND.hi, SAND.light, SAND.light, SAND.dark, SAND.light, SAND.base, SAND.base, SAND.dark][x - 4]!);
      q.rect(3, 12, 10, 3, SAND.light); q.rect(3, 12, 10, 1, SAND.hi); q.rect(11, 13, 2, 2, SAND.dark); q.rect(3, 14, 10, 1, SAND.dark);
    }, SAND.deep);
    bank(p, 11, 15, 5, 2.4, 5);
  },
  sanddrum(p) {
    piece(p, (q) => {
      for (let y = 5; y < 14; y++) for (let x = 3; x < 13; x++) q.px(x, y, y < 6 ? SAND.hi : y < 9 ? SAND.light : y < 12 ? SAND.base : SAND.dark);
      q.ell(12.5, 9.5, 2.6, 4.8, SAND.light); q.ell(12.6, 9.6, 1.4, 3, SAND.base); q.rect(6, 5, 1, 9, SAND.dark);
    }, SAND.deep);
    p.px(12, 9, SAND.deep); bank(p, 6, 14.8, 6, 3.4, 9);
  },
  /** One tile. A block that came off the brow of the hall, sand up to its shoulders. */
  sandblock(p) {
    piece(p, (q) => { q.poly([2, 6, 5, 2, 14, 3, 14, 13, 12, 15, 2, 15], SAND.base); q.map((x, y) => (y < 6 + (x - 2) * 0.12 && y < 7 ? (q.get(x, y - 1) === null ? SAND.hi : SAND.light) : x > 11 ? SAND.dark : y > 12 ? SAND.dark : undefined)); q.rect(2, 9, 12, 2, COPPER.base); q.rect(2, 9, 12, 1, COPPER.light); q.rect(12, 9, 2, 2, COPPER.dark); }, SAND.deep);
    p.line(8, 3, 9, 7, SAND.dark); bank(p, 5, 15, 6, 4, 2); bank(p, 12, 15.4, 4, 2, 4);
  },
  /** 1 x 4. The lane between two houses of Sunwell: a cloth across it, jars in the shade, a gate that is kept shut. */
  alley(p) {
    // trodden sand between two walls, in their shade; the light gets in at the far end and along the right
    for (let y = 0; y < 64; y++) for (let x = 0; x < 16; x++) {
      const shade = x < 7 - Math.floor(y / 24) + (wob(y) > 0.55 ? 1 : 0);
      p.px(x, y, shade ? (x < 3 ? '#8f673e' : '#a87b48') : hash(x >> 1, y, 88) < 0.04 ? '#b98a54' : y < 12 ? '#dbad68' : '#cfa062');
    }
    // one jar, standing on the ground against the left wall
    for (let y = 40; y < 45; y++) for (let x = 3; x < 15; x++) if (((x - 9) / 5.4) ** 2 + ((y - 42) / 2) ** 2 < 1) p.px(x, y, '#5a3a2690');
    lend(p, 'pot', -1, 28);
    // a cord across the lane, sagging, two cloths on it and their shade on the sand
    const cord = (x: number): number => 11 + Math.round(2 * Math.sin((x / 15) * Math.PI));
    for (const [x0, h] of [[3, 9], [9, 7]] as const) for (let x = x0; x < x0 + 4; x++) for (let j = 0; j < h; j++) p.px(x + 1, cord(x) + j + 6, '#5a3a2660');
    for (let x = 1; x < 15; x++) p.px(x, cord(x), '#5a4330');
    for (const [x0, c, h] of [[3, '#fbf0d6', 9], [9, '#3f7f86', 7]] as const) for (let x = x0; x < x0 + 4; x++) {
      const y = cord(x);
      for (let j = 0; j < h; j++) p.px(x, y + j, j === 0 ? mix(c, '#ffffff', 0.4) : j === h - 1 || x === x0 + 3 ? mix(c, INK, 0.3) : c);
      p.px(x, y + h, INK); if (x === x0 || x === x0 + 2) p.px(x, y - 1, OAK.light);
    }
    p.rect(0, 0, 1, 64, INK); p.rect(15, 0, 1, 64, INK); p.rect(0, 0, 16, 1, INK);
    // the gate: boards, two battens, a latch
    piece(p, (q) => { for (let x = 1; x < 15; x++) q.rect(x, 48 + (x % 4 === 1 ? 1 : 0), 1, 15, x % 4 === 0 ? OAK.deep : x % 4 === 1 ? OAK.light : OAK.base); q.rect(1, 51, 14, 2, OAK.light); q.rect(1, 53, 14, 1, OAK.dark); q.rect(1, 58, 14, 2, OAK.light); q.rect(1, 60, 14, 1, OAK.dark); q.rect(11, 55, 2, 2, IRON.light); }, INK);
  },
  /** 1 x 3. One of the two towers of Sunwell's north gate: a walk on top behind battlements, a white front under it. */
  gatetower(p) {
    piece(p, (q) => {
      q.rect(1, 14, 14, 33, PLASTER.base); q.rect(1, 14, 2, 33, PLASTER.light); q.rect(12, 14, 3, 33, PLASTER.dark);
      for (const [x, y] of [[5, 20], [9, 39], [4, 34], [8, 42]] as const) { q.rect(x, y, 3, 1, PLASTER.dark); q.px(x, y - 1, PLASTER.hi); }
      q.rect(1, 42, 14, 5, SAND.base); q.rect(1, 42, 14, 1, SAND.hi); q.rect(1, 46, 14, 1, SAND.dark); q.rect(6, 43, 1, 4, SAND.dark); q.rect(11, 43, 1, 4, SAND.dark);
    }, INK);
    // the walk on top, seen from above: a low far wall, a sunken floor, one row of battlements in front
    piece(p, (q) => { q.rect(0, 1, 16, 12, PLASTER.light); q.rect(0, 1, 16, 1, PLASTER.hi); q.rect(2, 3, 12, 7, '#d3a767'); q.rect(2, 3, 12, 1, PLASTER.deep); q.rect(2, 4, 12, 1, '#b98a54'); q.rect(2, 4, 1, 6, '#b98a54'); q.rect(15, 2, 1, 11, PLASTER.base); }, INK);
    piece(p, (q) => { q.rect(0, 12, 16, 4, PLASTER.base); q.rect(0, 12, 16, 1, PLASTER.light); q.rect(0, 15, 16, 1, PLASTER.dark); for (const x of [0, 6, 12]) { q.rect(x, 8, 4, 5, PLASTER.light); q.rect(x, 8, 4, 1, PLASTER.hi); q.rect(x + 3, 9, 1, 4, PLASTER.dark); } }, INK);
    p.rect(1, 17, 14, 1, mix(PLASTER.base, PLASTER.deep, 0.55)); p.rect(1, 18, 14, 1, mix(PLASTER.base, PLASTER.deep, 0.25));
  },
  /** 5 x 4, only the middle walked. The builders' shrine: an open cell let into a block of sandstone, a shard's place at its back, two steps up. */
  shrine(p) {
    const t = SAND, edge = (y: number): number => (y < 34 ? [5, 2, 6, 3][Math.floor(y / 9)]! + (hash(y >> 1, 6, 63) < 0.3 ? 1 : 0) : y < 41 ? 3 : 1);
    // the block: its flat top, the front of it
    piece(p, (q) => {
      q.rect(0, 0, 80, 34, t.light);
      q.map((x, y) => { const row = Math.floor(y / 9), off = Math.floor(hash(row, 1, 61) * 14), n = Math.floor((x + off) / 14), k = hash(n, row, 62); return y % 9 === 8 || (x + off) % 14 === 13 ? mix(t.light, t.base, 0.8) : k < 0.3 ? mix(t.light, t.base, 0.4) : k > 0.8 ? mix(t.light, t.hi, 0.4) : undefined; });
      courses(q, 0, 34, 80, 14, t, 12, 7, 64); q.rect(0, 33, 80, 1, t.hi);
      for (let y = 34; y < 48; y++) for (let x = 0; x < 80; x++) if (y < 36 || x > 74) q.px(x, y, mix(q.get(x, y)!, t.deep, 0.4));
      // its free corner has weathered: course by course the stones have gone, the rest catch the light
      q.map((x, y) => { const e = edge(y); return x < e ? null : x === e ? t.hi : x === e + 1 && y < 34 ? mix(t.light, t.hi, 0.5) : undefined; });
    }, t.deep);
    p.rect(edge(0), 0, 80 - edge(0), 1, t.hi);
    // the cell: back wall, side walls in shade, floor
    piece(p, (q) => {
      q.rect(17, 6, 46, 27, '#a87a4c'); courses(q, 17, 6, 46, 11, { ...t, base: '#a87848', light: '#c0925c', dark: '#7c5136' }, 11, 5, 66);
      q.rect(17, 6, 46, 2, t.deep); q.rect(17, 6, 3, 27, t.dark); q.rect(17, 6, 1, 27, t.deep); q.rect(61, 9, 2, 24, t.base);
      for (let y = 17; y < 33; y++) for (let x = 20; x < 61; x++) q.px(x, y, y === 17 ? t.deep : (y - 17) % 8 === 7 || (x + (y > 24 ? 6 : 0)) % 12 === 0 ? '#9c6f45' : x < 26 - (y - 17) * 0.2 || y < 20 ? '#a87a4c' : '#c4935c');
    }, INK);
    // a sun in copper on the back wall
    piece(p, (q) => { q.ell(40, 11.5, 4, 3.6, COPPER.base); q.ell(39.4, 11, 2.4, 2, COPPER.light); q.px(38, 10, COPPER.hi); }, COPPER.deep);
    for (const [a, b] of [[33, 11], [46, 11], [34, 8], [45, 8], [34, 14], [45, 14]] as const) p.rect(a, b, 2, 1, COPPER.light);
    for (const x of [21, 50]) column(p, x, 12, 31, 9, t);
    // the copper vein along the front, joined to the cable in the sand
    p.rect(4, 38, 28, 2, COPPER.base); p.rect(4, 38, 28, 1, COPPER.hi); p.rect(48, 38, 32, 2, COPPER.base); p.rect(48, 38, 32, 1, COPPER.hi); p.rect(4, 40, 28, 1, COPPER.deep); p.rect(48, 40, 32, 1, COPPER.deep);
    for (const x of [7, 24, 52, 69]) piece(p, (q) => { q.rect(x, 36, 4, 5, COPPER.base); q.rect(x, 36, 4, 1, COPPER.hi); q.px(x + 1, 38, '#ffe9b8'); }, COPPER.deep);
    // the way in: jambs, two steps, a paved apron
    p.rect(32, 32, 16, 32, t.base);
    for (const [x, c] of [[29, t.deep], [30, t.hi], [31, t.light], [48, t.light], [49, t.dark], [50, t.deep]] as const) p.rect(x, 33, 1, 15, c);
    for (let j = 0; j < 3; j++) { p.rect(33, 32 + j * 5, 14, 4, j === 0 ? '#c4935c' : t.light); p.rect(33, 32 + j * 5, 14, 1, t.hi); p.rect(33, 36 + j * 5, 14, 1, t.dark); }
    for (let y = 48; y < 63; y++) { const wob = Math.round(Math.sin(y * 0.8) * 1.2); for (let x = 31 + (y > 58 ? 2 : 0) + wob; x < 50 - (y > 56 ? 3 : 0) + wob; x++) p.px(x, y, y === 48 ? t.dark : (y - 48) % 7 === 6 || (x + (y > 54 ? 5 : 0)) % 9 === 0 ? '#b98350' : '#d3a066'); }
    p.rect(30, 48, 1, 14, null); p.rect(29, 48, 1, 14, null);
    for (let x = 0; x < 80; x++) if (p.get(x, 48) === t.deep && (x < 30 || x > 50)) p.px(x, 48, null);
    chunk(p, 1, 46, 6, 6, t, 2); // a stone out of that corner
    // a free column on each side of it
    for (const x of [19, 51]) column(p, x, 44, 63, 10, t);
    bank(p, 9, 47.6, 10, 5, 3); bank(p, 72, 47.6, 9, 4, 4); bank(p, 21, 62.6, 7, 3, 6);
  },
  /** 4 x 2, flat over the water. The kerb of Sunwell's well: a step all round, the deep part an oval. */
  basin(p) {
    const s: Tone = { deep: '#6c5a4c', dark: '#a48d6e', base: '#cdb68e', light: '#e8d6ae', hi: '#fbf0d0' };
    const inR = (x: number, y: number, m: number): boolean => { const ax = Math.min(x, 63 - x) - m, ay = Math.min(y, 31 - y) - m, r = Math.max(1, 7 - m); return ax >= 0 && ay >= 0 && !(ax < r && ay < r && Math.hypot(r - ax - 0.5, r - ay - 0.5) > r); };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
      if (!inR(x, y, 0)) { p.px(x, y, (y >> 2) % 2 ? '#8b877e' : '#99958b'); continue; }
      if (!inR(x, y, 1)) { p.px(x, y, s.deep); continue; }
      if (!inR(x, y, 4)) { // the rim, seen from above
        const along = Math.abs(x - 32) > 27 ? y : x;
        p.px(x, y, along % 9 === 4 ? s.dark : !inR(x - 1, y - 1, 1) ? s.hi : inR(x, y, 3) && (x > 32 ? !inR(x + 1, y, 4) : false) ? s.base : y > 27 || x > 58 ? s.base : s.light);
        continue;
      }
      // the inner face drops to the water on the far side and on the left
      if (!inR(x, y - 4, 4) && y < 16) { p.px(x, y, y > 0 && inR(x, y - 1, 4) && !inR(x, y - 1, 4) ? s.dark : !inR(x, y - 3, 4) ? (x % 9 === 4 ? '#7c6a58' : s.dark) : '#4f6f82'); continue; }
      if (!inR(x - 1, y, 4)) { p.px(x, y, '#5a7f92'); continue; }
      if (!inR(x, y + 1, 4) || !inR(x + 1, y, 4)) { p.px(x, y, '#cfeef0'); continue; }
      const d = Math.hypot((x + 0.5 - 32) / 19, (y + 0.5 - 17) / 8.2);
      if (d < 0.8) p.px(x, y, '#2f6596b0'); else if (d < 1) p.px(x, y, '#3f7ba488');
    }
    // steps into it in the south, where the street comes up
    for (const [y, a, w] of [[25, 25, 14], [22, 27, 10]] as const) { p.rect(a, y, w, 2, s.light); p.rect(a, y, w, 1, s.hi); p.rect(a, y + 2, w, 1, '#7fa3a6'); }
  },
  /** 1 x 3. A team that did not get up again: the ribs still between the shafts, the load off the back. */
  deadteam(p) {
    lend(p, 'sack', -1, -1); for (const [x, y] of [[12, 13], [13, 14], [11, 15], [14, 12]] as const) p.px(x, y, '#d99b3c');
    // the cart from behind, one wheel gone from under it
    piece(p, (q) => {
      q.poly([2, 16, 14, 14, 14, 23, 2, 25], OAK.base); for (const k of [0, 3, 6]) q.line(2, 16 + k, 13, 14 + k, k ? OAK.dark : OAK.hi); q.line(2, 24, 13, 22, OAK.deep); q.line(7, 16, 7, 23, OAK.dark); q.line(8, 16, 8, 23, OAK.light);
    }, INK);
    piece(p, (q) => { q.rect(13, 20, 2, 9, OAK.dark); q.rect(13, 21, 1, 7, OAK.light); q.px(14, 24, IRON.hi); }, INK);
    piece(p, (q) => { q.ell(4, 27.4, 4, 1.8, OAK.dark); q.ell(4, 27.2, 2.6, 0.9, '#c99a58'); q.rect(3, 26, 2, 2, OAK.light); }, INK);
    for (const x of [1, 14]) { p.rect(x, 28, 1, 15, OAK.light); p.rect(x + (x > 5 ? 1 : -1), 28, 1, 15, INK); }
    // what pulled it, seen from above
    for (let y = 30; y < 41; y++) { p.rect(7, y, 2, 1, y % 2 ? BONE.light : BONE.deep); p.px(9, y, '#1f1a2440'); }
    [[31, 4], [33, 5], [35, 5], [37, 4], [39, 3]].forEach(([y, n]) => { for (const s of [-1, 1]) for (let i = 1; i <= n!; i++) { const x = s < 0 ? 7 - i : 8 + i, Y = y! + (i > 2 ? 1 : 0); p.px(x, Y, s < 0 ? BONE.hi : BONE.base); p.px(x, Y + 1, '#8d5c3c90'); } });
    piece(p, (q) => { q.poly([5, 41, 11, 41, 10, 46, 9, 48, 7, 48, 6, 46], BONE.base); q.rect(6, 41, 2, 5, BONE.light); }, BONE.deep); p.px(6, 43, INK); p.px(9, 43, INK);
    bank(p, 12, 47, 4, 2, 4);
  },
  /** One tile. A short stake for the hoop game; the first has a ring lying round it. */
  hoopstake(p) { for (let x = 6; x < 12; x++) p.px(x, 14, '#1f1a2440'); piece(p, (q) => { limb(q, [8, 13.4, 8, 4], 1.4, 1.2, OAK); q.rect(6, 3, 4, 2, '#c4493e'); q.rect(6, 3, 4, 1, '#e58a6a'); }, INK); },
  hoopwon(p) {
    const ring = (from: boolean): void => { for (let k = 0; k < 60; k++) { const a = (k / 60) * 6.283, x = 8 + Math.cos(a) * 6, y = 11.4 + Math.sin(a) * 2.8; if ((Math.sin(a) > 0) === from) { p.px(x, y, '#e2cb9c'); p.px(x, y + 1, '#7c6345'); } } };
    ring(false); PAINT.hoopstake!(p, 0); ring(true);
  },
  /** One tile. A charred stump: the trunk snapped, its heart still warm. */
  charstump(p, f) {
    for (let x = 2; x < 15; x++) p.px(x, 15, '#150f1f55');
    piece(p, (q) => {
      limb(q, [4, 15, 6, 11], 1.6, 2, COAL); limb(q, [13, 15, 10, 11], 1.4, 2, COAL);
      q.poly([4, 15, 5, 5, 6, 6, 7, 2, 8, 5, 10, 3, 11, 7, 12, 15], COAL.base);
      q.map((x, y) => (y > 13 ? undefined : x < 6 ? COAL.hi : x < 8 ? COAL.light : x > 9 ? COAL.dark : undefined));
    }, NIGHT);
    p.line(8, 6, 7, 9, HOT[f ? 1 : 0]); p.line(7, 9, 9, 12, HOT[f ? 0 : 1]);
  },
};
export { PAINT as DESERT_PAINT };

// ---------------------------------------------------------------- the ash
Object.assign(PAINT, {
  /** 4 x 1, the middle walked. The head of a plank bridge: posts at its corners, the boards torn off over the gap in the south, or in the north. */
  bridgehead(p) { const w = span(true); for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) p.px(x, y, w.get(x, y)); },
  bridgefoot(p) { const w = span(false); for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) p.px(x, y, w.get(x, y + 16)); },
  /** 2 x 1, flat, over the gap: the ends of its planks, and the prints of light on nothing. */
  bridgehang(p, f) { overGap(p, true, f); },
  bridgerest(p, f) { overGap(p, false, f); },
  /** 3 x 1, the middle walked. Copper wire drying on a line between two posts. */
  wirerack(p) {
    for (const x of [6, 41]) { for (let i = 0; i < 6; i++) p.px(x - 1 + i, 14, '#150f1f66'); piece(p, (q) => { limb(q, [x, 14, x, 2], 1.6, 1.4, OAK); q.rect(x - 2, 1, 5, 2, OAK.light); }, INK); }
    const y = (x: number): number => 3 + 2.6 * Math.sin(((x - 7) / 34) * Math.PI);
    for (let x = 8; x < 41; x++) { p.px(x, y(x), '#d9b480'); p.px(x, y(x) + 1, '#5c4433'); }
    for (const [x, r] of [[14, 3], [22, 3.8], [31, 3.2]] as const) {
      const cy = y(x) + r + 1;
      for (let k = 0; k < 48; k++) { const a = (k / 48) * 6.283, c = Math.sin(a + 0.8) < -0.1 ? COPPER.hi : COPPER.base; p.px(x + Math.cos(a) * r, cy + Math.sin(a) * r, c); p.px(x + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), Math.sin(a) > 0.2 ? COPPER.dark : COPPER.light); }
      p.rect(x, y(x), 1, 2, COPPER.deep);
    }
  },
  /** One tile. A forked iron rest with a long rod in it, the line going down into the fire. */
  rodrest(p) {
    for (let x = 2; x < 9; x++) p.px(x, 13, '#150f1f66');
    piece(p, (q) => { q.line(3, 12, 5, 6, IRON.light); q.line(8, 12, 6, 6, IRON.base); q.line(4, 5, 5, 7, IRON.hi); q.line(7, 5, 6, 7, IRON.light); }, INK);
    piece(p, (q) => { q.line(0, 2, 13, 9, OAK.light); q.line(0, 3, 13, 10, OAK.dark); q.rect(0, 1, 3, 3, HIDE.base); q.px(0, 1, HIDE.hi); }, INK);
    p.line(14, 10, 14, 15, '#c2bccb'); p.px(14, 15, HOT[2]);
  },
  /** One tile. An iron pail with the catch in it, still glowing, and the tongs across it. */
  firepail(p, f) {
    for (let x = 2; x < 15; x++) p.px(x, 15, '#150f1f66');
    piece(p, (q) => { q.poly([2, 7, 14, 7, 12, 15, 4, 15], IRON.base); q.map((x, y) => (x < 5 ? IRON.light : x > 10 ? IRON.dark : y === 10 ? IRON.light : undefined)); q.rect(2, 6, 12, 2, IRON.hi); }, INK);
    p.rect(3, 6, 10, 2, HOT[0]); p.rect(4, 6, 8, 1, HOT[1]); p.rect(f ? 6 : 5, 6, 4, 1, HOT[2]);
    piece(p, (q) => { q.poly([5, 6, 8, 3, 11, 5, 10, 7], HOT[1]); q.poly([11, 5, 14, 2, 13, 6], HOT[0]); q.px(7, 5, '#fff3c0'); q.px(9, 4, HOT[2]); }, '#5e2018');
  },
  /** One tile. A rack with the leather gloves on it. */
  gloverack(p) {
    for (let x = 1; x < 15; x++) p.px(x, 15, '#150f1f66');
    piece(p, (q) => { q.rect(1, 3, 2, 12, OAK.base); q.rect(1, 3, 1, 12, OAK.hi); q.rect(13, 3, 2, 12, OAK.base); q.rect(14, 3, 1, 12, OAK.dark); q.rect(0, 3, 16, 2, OAK.light); q.rect(0, 4, 16, 1, OAK.dark); }, INK);
    for (const x of [4, 9]) piece(p, (q) => { q.rect(x, 5, 3, 3, HIDE.dark); q.rect(x, 5, 3, 1, '#d9b480'); q.rect(x, 8, 3, 5, HIDE.base); q.px(x, 8, HIDE.hi); q.px(x, 9, HIDE.light); q.px(x + 3, 9, HIDE.base); q.px(x + 1, 12, HIDE.dark); }, INK);
  },
  /** Walls of the Citadel, one tile each: what stands is stone in courses, broken off slantwise. */
  wallleft(p) { ruin(p, (x) => 1 + Math.floor(x / 3) * 1.6 + hash(x >> 1, 1, 71) * 2, 1); },
  wallright(p) { ruin(p, (x) => 9 - Math.floor(x / 3) * 1.5 + hash(x >> 1, 2, 71) * 2, 2); },
  walllow(p) { ruin(p, (x) => 7 + hash(x >> 2, 3, 71) * 4, 3); },
  wallend(p) { ruin(p, (x) => (x > 11 ? 12 : 4) + hash(x >> 1, 4, 71) * 2, 4); },
  /** The same wall where it fell: big slabs on edge or propped on their own rubble, the courses still showing. */
  slaba(p) { fallen(p, [1, 9, 10, 2, 15, 7, 6, 14], 3); chunk(p, 11, 11, 4, 4, IRON, 2); },
  slabb(p) { fallen(p, [2, 4, 9, 1, 15, 10, 8, 14], 4); chunk(p, 1, 11, 5, 4, IRON, 2); },
  slabc(p) { fallen(p, [1, 6, 13, 3, 15, 11, 3, 14], 3); p.rect(5, 2, 2, 3, IRON.hi); p.rect(9, 1, 1, 3, '#7a4a38'); },
  slabd(p) { fallen(p, [3, 3, 14, 4, 13, 12, 1, 11], 4); chunk(p, 12, 11, 3, 4, IRON, 2); },
  /** 5 x 4, its top row over the rock behind. The crane of the old line: a cab on a turntable, a mast stayed back, a jib over the pit. */
  crane(p) {
    const t = IRON, X = 48;
    for (let x = 48; x < 80; x++) for (let y = 60; y < 64; y++) p.px(x, y, '#150f1f66');
    // turntable and cab
    piece(p, (q) => { q.rect(X + 1, 54, 30, 9, t.dark); q.rect(X + 1, 54, 30, 2, t.light); q.rect(X + 1, 54, 30, 1, t.hi); for (let x = X + 3; x < 78; x += 5) { q.rect(x, 58, 3, 3, t.base); q.px(x, 58, t.light); } }, INK);
    piece(p, (q) => {
      q.rect(X + 14, 26, 17, 28, t.base); q.map((x, y) => (x < X + 16 ? t.light : x > X + 28 ? t.dark : (y - 26) % 9 === 8 ? t.dark : (y - 26) % 9 === 0 ? mix(t.base, t.light, 0.6) : (y % 9 === 3 && x % 6 === 1) ? t.light : undefined));
      q.poly([X + 12, 27, X + 14, 19, X + 30, 19, X + 32, 27], '#7a4a38'); q.map((x, y) => (y < 27 && y >= 19 ? (y === 19 ? '#c98a5a' : (x - y) % 7 === 0 ? '#5a3428' : y > 24 ? '#8f5a42' : undefined) : undefined));
    }, INK);
    piece(p, (q) => { q.rect(X + 18, 31, 8, 8, '#2c2835'); q.rect(X + 19, 32, 6, 6, '#3f5566'); q.line(X + 19, 36, X + 23, 32, '#8fa9b4'); q.rect(X + 22, 32, 1, 6, '#2c2835'); }, INK);
    // the big wheel that turned it
    piece(p, (q) => { for (let a = 0; a < 10; a++) q.rect(X + 23 + Math.cos(a * 0.628) * 6.6 - 1, 48 + Math.sin(a * 0.628) * 6.6 - 1, 2, 2, a > 4 && a < 9 ? '#efc561' : '#99672b'); q.ball(X + 23, 48, 6, 6, '#cf9a3c', '#99672b', '#fdeba6'); q.ell(X + 23, 48, 3, 3, '#5a3a22'); q.ell(X + 23, 48, 1.4, 1.4, '#efc561'); }, INK);
    const lattice = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, n: number): void => {
      const L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      piece(p, (q) => {
        const pt = (k: number, s: number): [number, number] => { const w = (w0 + (w1 - w0) * k) * s; return [x0 + (x1 - x0) * k + nx * w, y0 + (y1 - y0) * k + ny * w]; };
        for (let i = 0; i < n; i++) { const [a, b] = pt(i / n, i % 2 ? 1 : -1), [c, d] = pt((i + 1) / n, i % 2 ? -1 : 1); q.line(a, b, c, d, t.base); }
        for (const s of [-1, 1]) { const [a, b] = pt(0, s), [c, d] = pt(1, s); const up = ny * s < 0 || (ny === 0 && nx * s < 0) || nx * s < -0.8; for (const o of [0, 1]) q.line(a, b + o, c, d + o, o ? t.dark : up ? t.hi : t.light); }
      }, INK);
    };
    // mast, stays, jib with its wheel at the tip
    lattice(X + 8, 54, X + 9, 5, 4.4, 2, 7);
    p.line(X + 10, 5, X + 27, 19, '#a7a1b2'); p.line(X + 10, 6, X + 27, 20, INK);
    p.line(X + 7, 5, 9, 27, '#a7a1b2'); p.line(X + 7, 6, 9, 28, INK);
    lattice(X + 6, 46, 8, 31, 4, 1.8, 8);
    piece(p, (q) => { q.ball(X + 9, 5, 2.6, 2.6, t.light, t.dark, t.hi); }, INK);
    piece(p, (q) => { q.ball(8.5, 31, 4, 4, '#cf9a3c', '#99672b', '#fdeba6'); q.ell(8.5, 31, 1.5, 1.5, '#5a3a22'); }, INK);
    chain(p, 8, 35, 8, 47); chain(p, 13, 33, 48, 44);
  },
  /** One tile, hanging free: a plate of the old machine on four chains, tilted a little. */
  craneplate(p) {
    piece(p, (q) => { q.poly([0, 4, 15, 2, 16, 11, 1, 13], IRON.light); q.map((x, y) => ((x + y * 2) % 9 === 0 ? IRON.base : y < 4 + (15 - x) * 0.13 ? IRON.hi : undefined)); q.poly([1, 13, 16, 11, 16, 14, 1, 16], IRON.dark); q.line(1, 13, 15, 11, IRON.hi); }, INK);
    for (const [x, y] of [[2, 5], [13, 4], [3, 11], [14, 10]] as const) { p.px(x, y, INK); p.px(x, y - 1, '#d3cedb'); }
  },
  /** One tile, over the hero: the hook and the four chains that spread from it to the corners of the plate. */
  cranehook(p) {
    chain(p, 8, 0, 8, 4); piece(p, (q) => { q.rect(7, 4, 3, 3, IRON.light); q.px(7, 4, IRON.hi); }, INK);
    for (const [x, y] of [[2, 15], [13, 15], [4, 15], [11, 15]] as const) { p.line(8, 7, x, y, '#a7a1b2'); for (let k = 0; k < 8; k += 3) p.px(8 + ((x - 8) * k) / 8, 7 + k, '#2c2835'); }
  },
  /** 4 x 1, flat. The end of the ore line: it comes up out of the slag, runs on over the crust and breaks off at the melt. */
  slagrail(p) {
    for (let x = 4; x < 60; x += 6) { if (x === 40) continue; const up = x < 16 ? 4 : 0; piece(p, (q) => { q.rect(x, 2 + up, 3, 12 - up, '#3a2c2a'); q.rect(x, 2 + up, 3, 1, '#6b4f44'); q.rect(x + 2, 3 + up, 1, 11 - up, '#241a1c'); }, NIGHT); }
    for (const [y, a, b] of [[3, 12, 58], [10, 3, 53]] as const) for (let x = a; x < b; x++) { const d = y === 3 ? Math.max(0, Math.floor((x - 53) / 2)) * -1 : Math.max(0, Math.floor((x - 48) / 2)); p.px(x, y + d, x % 11 === 4 ? '#8a5a44' : '#b3aab8'); p.px(x, y + 1 + d, '#726c80'); p.px(x, y + 2 + d, NIGHT); }
    // slag that has run over the first yards of it
    for (const [x, y, r] of [[5, 5, 5], [12, 8, 3], [2, 11, 4]] as const) for (let j = 0; j < 16; j++) for (let i = 0; i < 20; i++) { const d = Math.hypot(i + 0.5 - x, (j + 0.5 - y) * 1.4); if (d < r) p.px(i, j, d > r - 1.2 ? (i + j < x + y ? '#5d5466' : '#1f1b26') : '#302c35'); }
  },
  /** 1 x 3. What stands of a hut: its west wall seen along the top, broken off at both ends, and the hearth built against it. */
  hutwall(p) {
    const t = IRON, wide = (y: number): number => (y < 4 ? 4 + y : y > 36 ? 8 : 9);
    for (let y = 2; y < 48; y++) p.px(11, y, '#150f1f66');
    for (let x = 3; x < 16; x++) p.px(x, 34, '#150f1f66');
    // the wall: its top in the light, block by block, and the end of it towards us
    piece(p, (q) => {
      for (let y = 1; y < 38; y++) for (let x = 1; x < 1 + wide(y); x++) { const n = Math.floor(y / 6), off = n % 2 ? 3 : 6, joint = y % 6 === 5 || x === off; q.px(x, y, joint ? t.base : hash(n, x > off ? 1 : 0, 73) < 0.35 ? mix(t.light, t.base, 0.45) : x === 1 || y === 1 ? t.hi : t.light); }
      courses(q, 1, 38, 9, 9, t, 5, 4, 214); q.rect(1, 38, 9, 1, t.hi); q.rect(8, 39, 2, 8, t.dark);
      q.map((x, y) => (y < 3 && x > 5 - y ? null : undefined));
    }, INK);
    // the breast of the chimney, broken off, and the fireplace in it
    piece(p, (q) => {
      q.poly([2, 14, 3, 8, 6, 9, 9, 6, 12, 8, 15, 9, 15, 17, 2, 17], t.light); q.map((x, y) => (q.get(x, y - 1) === null ? t.hi : undefined));
      for (const [x, y, w] of [[3, 13, 6], [10, 12, 5]] as const) q.rect(x, y, w, 1, t.base);
      q.rect(9, 13, 1, 4, t.base); q.rect(6, 10, 1, 3, t.base); q.rect(14, 10, 1, 7, t.dark);
      courses(q, 1, 17, 15, 16, t, 6, 5, 207); q.rect(1, 17, 15, 1, t.hi); q.rect(14, 18, 2, 15, t.dark);
    }, INK);
    p.rect(3, 20, 11, 2, t.light); p.rect(3, 20, 11, 1, t.hi); p.rect(3, 22, 11, 1, t.deep);
    p.rect(4, 23, 9, 10, NIGHT); p.rect(5, 31, 7, 2, '#5a4a48'); p.px(6, 30, '#8a7a72'); p.px(9, 31, '#8a7a72'); p.px(8, 23, t.light); p.px(8, 24, t.base);
    piece(p, (q) => { q.rect(6, 25, 5, 4, t.base); q.rect(6, 25, 4, 1, t.hi); q.rect(10, 26, 1, 3, t.dark); }, '#050408');
    // bricks that came down beside it
    chunk(p, 11, 39, 4, 4, t, 2); chunk(p, 12, 44, 3, 3, t, 1);
  },
  /** One tile. A tooth of black rock the melt runs round. */
  fang(p) {
    piece(p, (q) => {
      q.poly([2, 14, 3, 8, 6, 5, 7, 1, 10, 2, 12, 7, 14, 10, 14, 14], COAL.base);
      q.map((x, y) => (x < 7 - (y - 2) * 0.3 ? COAL.hi : x < 9 - (y - 2) * 0.15 ? COAL.light : x > 9 + (y - 2) * 0.22 ? COAL.dark : undefined));
      q.line(9, 3, 8, 13, COAL.hi); q.line(5, 9, 6, 13, COAL.deep);
    }, NIGHT);
    // the melt closes over its foot in a curve, bright along the near side
    meltline(p, 8, 7, 8, 5);
  },
  /** One tile. A flat stone the melt has not covered yet. */
  lavastone(p) {
    piece(p, (q) => {
      q.poly([2, 9, 4, 5, 8, 3, 12, 4, 14, 8, 13, 12, 3, 12], COAL.base);
      q.map((x, y) => (y < 7 - (x - 8) * 0.12 ? (q.get(x, y - 1) === null ? COAL.hi : COAL.light) : x > 11 ? COAL.dark : undefined));
      q.line(6, 7, 7, 10, COAL.deep);
    }, NIGHT);
    meltline(p, 8, 7, 7.6, 4);
  },
  /** One tile, flat. What a fall of lava leaves on the ground: a small closed puddle, held in by slag on the side of the wall. */
  meltfoot(p) {
    for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) {
      const top = y === 0 ? 0 : y, k = ((x - 6.4) / 7.8) ** 2 + (top / 7.4) ** 2 + Math.sin(x * 0.9) * 0.05;
      if (k < 1.32) p.px(x, y, k > 1 ? '#2a1c20' : k > 0.78 ? '#fbe08a' : k > 0.6 ? '#f1a64e' : (x + y * 2) % 7 < 2 ? '#a8432a' : '#e88a3c');
    }
    piece(p, (q) => { lump(q, 14, 4, 2.6, 4, COAL, 3); lump(q, 11.6, 7.4, 2.4, 2, COAL, 5); }, NIGHT);
  },
  /** One tile, flat. Slag that has cooled in the corner between the rock and the melt. */
  slaglump(p) { piece(p, (q) => { lump(q, 12, 13, 5, 4, COAL, 2); lump(q, 7.4, 14, 3, 2.4, COAL, 7); }, NIGHT); },
  /** One tile, flat, over the masonry. A ring let into the wall and the rope the thieves came down by. */
  ropering(p) {
    piece(p, (q) => { q.rect(6, 1, 4, 3, IRON.base); q.rect(6, 1, 4, 1, IRON.hi); q.px(9, 3, IRON.dark); }, INK);
    piece(p, (q) => { q.rect(6, 5, 4, 3, '#c9ae7e'); q.rect(6, 5, 4, 1, '#f0dfb4'); q.rect(6, 7, 4, 1, '#8f7449'); for (let y = 8; y < 15; y++) { const x = 7 + (y > 11 ? 1 : 0); q.px(x, y, y % 3 ? '#c9ae7e' : '#8f7449'); q.px(x + 1, y, y % 3 === 1 ? '#f0dfb4' : '#a88d5e'); } q.rect(5, 8, 1, 3, '#c9ae7e'); q.rect(6, 13, 5, 2, '#c9ae7e'); q.rect(6, 13, 4, 1, '#f0dfb4'); }, '#4a3527');
  },
  /** 4 x 2 in four frames. Three carts of the ore line that ran out of rail, each gone down as far as it would. */
  burnttrain(p, f) {
    const cart = (x: number, y: number, tilt: number, line: (x: number) => number, k: number): void => {
      const q0 = new Pix(p.w, p.h);
      piece(q0, (q) => {
        for (let i = 0; i < 17; i++) { const s = Math.round(i * tilt); for (let j = 0; j < 12; j++) { if (i < j * 0.18 || i > 16 - j * 0.18) continue; q.px(x + i, y + s + j, j < 2 ? (j ? COAL.light : IRON.hi) : i < 3 ? COAL.light : i > 13 ? COAL.dark : i % 5 === 0 ? COAL.dark : COAL.base); } }
        for (const [a, b] of [[5, 5], [10, 8], [7, 9]] as const) q.px(x + a, y + Math.round(a * tilt) + b, '#7a4a38');
      }, NIGHT);
      // what it carried, burnt to coke and still warm inside
      piece(q0, (q) => { for (const [a, r] of [[4, 2.4], [8.5, 3], [13, 2.2]] as const) lump(q, x + a, y + a * tilt - 0.5, r, r * 0.8, COAL, a); }, NIGHT);
      for (const a of [4, 8, 12]) q0.px(x + a, y + Math.round(a * tilt) - (a === 8 ? 1 : 0), HOT[(a / 4 + f + k) % 3]!);
      for (const a of [4, 12]) piece(q0, (q) => { q.ell(x + a + 0.5, y + a * tilt + 13, 3, 3, IRON.dark); q.ell(x + a + 0.5, y + a * tilt + 13, 1.2, 1.2, IRON.light); }, NIGHT);
      sink(q0, 0, p.w, line, f + k);
      q0.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
    };
    // the coupling chains, then the carts: to the axle, to the rim, nearly gone
    cart(1, 6, 0.04, () => 19.5, 0); cart(23, 10, 0.16, (x) => 20 + (x - 23) * 0.06, 1); cart(44, 12, 0.42, () => 22, 2);
    p.line(18, 14, 23, 16, IRON.light); p.line(18, 15, 23, 17, NIGHT); p.line(40, 18, 43, 19, IRON.light);
  },
  /** 4 x 2 in four frames, the upper row laid over the cliff behind. A hand of cooled stone that came up out of the melt and got hold of the edge. */
  gianthand(p, f) {
    const L = BASALT;
    // the wrist and the back of the hand
    piece(p, (q) => { limb(q, [31, 40, 31, 26], 12.5, 13, L); limb(q, [18, 24, 44, 24], 4, 4, L); }, COAL.deep);
    // four fingers bent over the brink, knuckles in the light
    for (const [x, x1, r, top] of [[17.5, 13, 4.2, 5], [26.5, 24, 4.7, 2], [36, 36, 4.6, 3], [44.5, 47, 4, 7]] as const) {
      piece(p, (q) => limb(q, [x, 24, (x + x1) / 2, 13, x1, top + r], r, r * 0.86, L), COAL.deep);
      piece(p, (q) => { q.rect(Math.round(x1 - 2), top, 5, 3, '#aaa0b0'); q.rect(Math.round(x1 - 2), top, 5, 1, '#d3cbd6'); q.px(Math.round(x1 + 2), top + 2, L.light); }, COAL.deep);
      p.line(x1 - 2, top + 8, x1 + 2, top + 8, L.dark);
    }
    piece(p, (q) => limb(q, [21, 32, 10, 27, 6, 20], 4.8, 3.6, L), COAL.deep);
    piece(p, (q) => { q.rect(3, 16, 5, 3, '#aaa0b0'); q.rect(3, 16, 5, 1, '#d3cbd6'); }, COAL.deep);
    p.line(27, 22, 26, 27, L.dark); p.line(36, 22, 36, 27, L.dark);
    const pts = [[30, 23, 28, 27, 31, 30], [40, 25, 38, 28], [22, 26, 24, 29]];
    for (const c of pts) for (let i = 2; i < c.length; i += 2) p.line(c[i - 2]!, c[i - 1]!, c[i]!, c[i + 1]!, HOT[(i / 2 + f) % 3]!);
    sink(p, 0, 64, (x) => 29.4 - Math.abs(x - 31) * 0.05, f);
  },
} satisfies Record<string, Paint>);

/** The melt closes round the foot of a thing in a curve that is bright towards us and runs out on both sides. */
function meltline(p: Pix, cx: number, rx: number, y0: number, ry: number): void {
  for (let x = 0; x < 16; x++) {
    const u = Math.abs(x + 0.5 - cx) / rx, y = y0 + Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * ry);
    for (let j = y; j < 16; j++) p.px(x, j, null);
    if (u < 1) { p.px(x, y, '#5e2018'); if (u < 0.86) p.px(x, y + 1, u < 0.5 ? '#fbe08a' : '#f1a64e'); }
  }
}
/**
 * Half of the lost bridge, seen from above: planks laid across two beams, the last of them split and hanging out over
 * the gap. Painted 64 x 32 with the ground in one half and the gap in the other; `south`: the gap is below.
 */
function span(south: boolean): Pix {
  const p = new Pix(64, 32), Y = (y: number): number => (south ? y : 31 - y), B = { b: '#b08a5c', d: '#7d5a38', l: '#d0aa7a' };
  // shade of the part that hangs free
  for (let y = 16; y < 28; y++) for (let x = 19; x < 48; x++) if (y < 24 || x < 30) p.px(x + 1, south ? y + 3 : 31 - y + 3, '#150f1f70');
  // the beams, one broken off shorter than the other
  piece(p, (q) => { for (const [x, end] of [[19, 28], [42, 24]] as const) for (let y = 2; y < end; y++) { q.rect(x, Y(y), 3, 1, OAK.dark); q.px(x, Y(y), OAK.light); if (y > end - 3) q.px(x + 2 - (end - y), Y(y), null); } }, INK);
  // planks: from edge to edge on firm ground, then split, short or gone
  const ends: readonly (readonly [number, number] | null)[] = [[17, 47], [16, 48], [17, 47], [16, 47], [17, 48], [16, 46], [17, 36], null, [18, 31]];
  ends.forEach((e, i) => {
    if (!e) return;
    piece(p, (q) => {
      const c = hash(i, south ? 1 : 2, 97), tone = c < 0.35 ? mix(B.b, B.d, 0.22) : c > 0.7 ? mix(B.b, B.l, 0.3) : B.b, y0 = 1 + i * 3 + (i > 5 ? 1 : 0), tilt = i > 5 ? 0.09 : 0;
      for (let x = e[0]; x < e[1]; x++) for (let k = 0; k < 3; k++) {
        if (i > 3 && x > e[1] - 4 && (x + k * 2) % 3 === 0) continue;
        const y = Y(y0 + k + Math.round((x - e[0]) * tilt)), up = south ? k === 0 : k === 2;
        q.px(x, y, up ? mix(tone, B.l, 0.6) : (south ? k === 2 : k === 0) ? B.d : tone);
      }
      for (const x of [20, 43]) if (x < e[1] - 3) q.px(x, Y(y0 + 1 + Math.round((x - e[0]) * tilt)), '#3a2c26');
    }, '#3a2a1f');
  });
  // stout posts at the corners, the hand rope torn off them
  const g = south ? 0 : 16;
  for (const x of [11, 52]) {
    for (let i = 0; i < 7; i++) p.px(x - 1 + i, g + 14, '#150f1f66');
    piece(p, (q) => { limb(q, [x, g + 14, x, g + 4], 2.4, 2.2, OAK); q.rect(x - 2, g + 3, 5, 2, OAK.hi); }, INK);
    const s = x < 30 ? 1 : -1;
    p.rect(x - 2, g + 7, 5, 2, SACK.base); p.rect(x - 2, g + 7, 5, 1, SACK.hi);
    for (const [dx, dy] of [[3, 8], [3, 9], [4, 10], [4, 11], [4, 12]] as const) { p.px(x + s * dx, g + dy, SACK.light); p.px(x + s * dx, g + dy + 1, SACK.dark); }
  }
  return p;
}
/** Two cells of that picture beside the posts, over the gap, with what lies there already. */
function overGap(p: Pix, south: boolean, f: number): void {
  const w = span(south), y0 = south ? 16 : 0;
  const under = (id: string, x: number, v: number): void => { const q = new Pix(16, 16); T[id]!(q, f, v); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = q.get(i, j); if (c !== null) p.px(x + i, j, c); } };
  if (!south) under('bridge_stubs', 16, 1);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const c = w.get(x + 16, y0 + y); if (c !== null) p.px(x, y, c); }
  under('steps_lit', 0, 0);
}
/** A stretch of the Citadel's wall, standing: its broken top slopes along `top`. */
function ruin(p: Pix, top: (x: number) => number, seed: number): void {
  const t = IRON;
  for (let x = 2; x < 16; x++) p.px(x, 15, '#150f1f66');
  piece(p, (q) => {
    courses(q, 0, 0, 15, 15, t, 7, 5, 200 + seed);
    q.map((x, y) => { const h = Math.round(top(x)); return y < h ? null : y === h ? t.hi : y === h + 1 ? t.light : x > 12 ? mix(q.get(x, y)!, t.deep, 0.45) : undefined; });
  }, INK);
  if (seed % 2) { p.px(5, 11, '#7a4a38'); p.px(5, 12, '#7a4a38'); }
}
/** A slab of wall lying askew: its face with the joints still in it, and `thick` pixels of broken edge towards us. */
function fallen(p: Pix, c: readonly [number, number, number, number, number, number, number, number], thick: number): void {
  const t = IRON, [ax, ay, bx, by, cx, cy, dx, dy] = c;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (((x - 8.5) / 7.5) ** 2 + ((y - 13.4) / 2.4) ** 2 < 1) p.px(x, y, '#150f1f66');
  piece(p, (q) => {
    q.poly([ax, ay, dx, dy, cx, cy, cx, cy + thick - 1, dx, dy + thick - 1, ax, ay + thick - 1], t.dark);
    q.poly([ax, ay, bx, by, cx, cy, dx, dy], t.light);
    // joints run with the slab
    for (const k of [0.36, 0.7]) q.line(ax + (dx - ax) * k, ay + (dy - ay) * k, bx + (cx - bx) * k, by + (cy - by) * k, t.base);
    for (const [k, a, b] of [[0.45, 0, 0.36], [0.25, 0.36, 0.7], [0.7, 0.36, 0.7], [0.5, 0.7, 1]] as const) q.line(ax + (bx - ax) * k + (dx - ax) * a, ay + (by - ay) * k + (dy - ay) * a, ax + (bx - ax) * k + (dx - ax) * b, ay + (by - ay) * k + (dy - ay) * b, t.base);
    q.line(ax, ay, bx, by, t.hi); q.line(ax, ay, dx, dy, t.hi);
    q.line(dx, dy + 1, cx, cy + 1, t.base);
  }, INK);
}

for (const [id, w, h] of DESERT_PICTURES) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for the desert picture "${id}"`);
  const made: Pix[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T[`${id}_${x}${y}`] = (p, f) => {
    let whole = made[f];
    if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
  };
}

// ---------------------------------------------------------------- things one walks over, and cloths
/** Loose flagstones where a paved street runs out into the ash or the sand: broad, sunk, no two alike. */
T.flags_loose = (p, _f, v = 0) => {
  const t = v & 8 ? { l: '#8d7a7e', b: '#6d5b61', d: '#2c2530', e: '#7a676d' } : v & 4 ? { l: '#cbbd9a', b: '#a59a80', d: '#7d6a4c', e: '#b5a98c' } : { l: '#9a968a', b: '#7d796f', d: '#33303a', e: '#8b877c' };
  const at = ([[[1, 3, 8, 2, 9, 9, 3, 10], [10, 10, 15, 9, 15, 14, 11, 14]], [[6, 5, 13, 4, 14, 10, 8, 12]], [[2, 8, 7, 6, 10, 11, 4, 14], [10, 1, 15, 2, 14, 6, 11, 5]], [[4, 2, 11, 3, 10, 8, 3, 8]]] as const)[v & 3]!;
  for (const pts of at) {
    const q = new Pix(16, 16);
    q.poly([...pts], t.b);
    const on = (x: number, y: number): boolean => q.get(x, y) !== null;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (!on(x, y)) { if (on(x, y - 1) || (on(x - 1, y) && on(x - 1, y - 1))) p.px(x, y, v & 4 ? '#8f744966' : '#150f1f80'); continue; }
      p.px(x, y, !on(x, y - 1) || !on(x - 1, y) ? t.l : !on(x, y + 1) || !on(x + 1, y) ? t.d : hash(x >> 1, y >> 1, 91) < 0.25 ? t.e : t.b);
    }
  }
};
TILE_VARIANTS.flags_loose = 4;
T.flags_sand = (p, f, v = 0) => T.flags_loose!(p, f, (v & 3) | 4);
TILE_VARIANTS.flags_sand = 4;
T.flags_dark = (p, f, v = 0) => T.flags_loose!(p, f, (v & 3) | 8);
TILE_VARIANTS.flags_dark = 4;
/** Torn plating trodden into the ground: bent, never square. */
T.plate_bent = (p, _f, v = 0) => {
  const pts = [[2, 8, 9, 3, 14, 7, 10, 10, 11, 13, 5, 12], [3, 3, 12, 5, 13, 11, 8, 9, 5, 13, 2, 9], [4, 5, 10, 3, 13, 9, 9, 13, 8, 10, 3, 11]][v % 3]!;
  p.poly(pts.map((c, i) => c + (i % 2 ? 1.4 : 1)), '#150f1f66');
  piece(p, (q) => { q.poly([...pts], '#726c80'); q.map((x, y) => (q.get(x, y - 1) === null || q.get(x - 1, y) === null ? '#b9b3c4' : (x + y) % 6 === 0 ? '#5a5466' : undefined)); }, '#2c2835');
  p.px(pts[0]! + 3, pts[1]!, '#a8643c'); p.px(pts[4]! - 3, pts[5]!, '#a8643c');
};
TILE_VARIANTS.plate_bent = 3;
/** The rope hoop somebody left lying in the sand. */
T.hoop_ring = (p) => {
  for (const [r, c, dy] of [[6, '#1f1a2438', 1], [6, '#9c7a50', 0], [5, '#e2cb9c', 0]] as const) for (let k = 0; k < 80; k++) { const a = (k / 80) * 6.283; p.px(8 + Math.cos(a) * r, 8 + dy + Math.sin(a) * r * 0.62, c); }
  p.rect(12, 9, 2, 2, '#c4493e'); p.px(12, 9, '#e58a6a');
};
/** A woven mat with a cushion: a fourth place at the fire. */
T.seat_mat = (p) => {
  p.rect(1, 4, 15, 11, '#1f1a2438');
  p.rect(0, 3, 15, 11, '#a8453c'); for (let x = 0; x < 15; x += 2) { p.px(x, 2, '#e2cb9c'); p.px(x, 14, '#e2cb9c'); }
  p.rect(0, 3, 15, 1, '#cf6a55'); p.rect(0, 5, 15, 1, '#e2b85c'); p.rect(0, 11, 15, 1, '#e2b85c'); for (let x = 1; x < 15; x += 3) p.px(x, 8, '#7a2e30');
  piece(p, (q) => { q.ell(8, 8, 4, 2.8, '#3f7f86'); q.ell(7.4, 7.4, 2.6, 1.5, '#6fb0ae'); }, '#26444e');
};
/** A crust round the mouth of a vent, black and torn, hot in the middle: three of them, no two alike. */
const VENTS = [
  { c: [8, 8.4], r: [6.6, 5], m: [2.6, 1.7], s: 1 }, { c: [7, 7.6], r: [5, 4.2], m: [1.8, 1.4], s: 2 }, { c: [8.6, 8.8], r: [7, 5.6], m: [3.6, 2], s: 3 },
] as const;
VENTS.forEach(({ c, r, m, s }, n) => {
  T[`vent_${n}`] = (p, f) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const nx = (x + 0.5 - c[0]) / r[0], ny = (y + 0.5 - c[1]) / r[1], a = Math.atan2(ny, nx), d = Math.hypot(nx, ny) / (0.9 + 0.14 * Math.sin(3 * a + s) + 0.09 * Math.sin(5 * a + s * 2));
      if (d > 1) { if (d < 1.22 && nx + ny > 0.4) p.px(x, y, '#150f1f70'); continue; }
      const inner = Math.hypot((x + 0.5 - c[0]) / m[0], (y + 0.5 - c[1]) / m[1]);
      if (inner < 1) { p.px(x, y, inner < 0.45 ? (f ? '#fff3c0' : HOT[2]) : inner < 0.8 ? HOT[2] : HOT[1]); continue; }
      if (inner < 1.4) { p.px(x, y, ny > 0 ? HOT[0] : '#5e2018'); continue; }
      const up = -(nx * 0.55 + ny * 0.85);
      p.px(x, y, d > 0.82 && up < -0.2 ? '#17141b' : up > 0.5 ? '#857a8c' : up > 0.12 ? '#5d5466' : up > -0.35 ? '#463f4e' : '#2a2530');
    }
    // cracks through the crust
    for (const a of [0.4 + s, 2.6 + s, 4.4 + s]) for (let k = m[0] + 1; k < m[0] + 3 + (s === 3 ? 1 : 0); k++) p.px(c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k * 0.72, k < m[0] + 2 ? HOT[f ? 1 : 0] : '#5e2018');
  };
});
/** The cloth over Sunwell's gate: hung from a beam that rests in both towers. */
for (const s of [0, 1]) T[`awning_gate_${s}`] = (p) => {
  const X = (x: number): number => s * 16 + x;
  for (let x = 0; x < 16; x++) {
    const u = (X(x) + 0.5) / 32, sag = Math.round(3 * Math.sin(u * Math.PI)), stripe = Math.floor(X(x) / 4) % 2, end = 9 + sag + (X(x) % 4 === 0 || X(x) % 4 === 3 ? 0 : 1);
    for (let y = 3; y <= end; y++) p.px(x, y, y === end ? (stripe ? '#7a2e30' : '#a8957a') : y < 5 ? (stripe ? '#8c3836' : '#cfc0a0') : y > end - 3 ? (stripe ? '#c4574a' : '#fbf0d6') : stripe ? '#b04a42' : '#ecdfc0');
    for (let y = end + 1; y < end + 3; y++) if (y < 16) p.px(x, y, '#1f1a2440');
  }
  p.rect(0, 1, 16, 3, OAK.base); p.rect(0, 1, 16, 1, OAK.hi); p.rect(0, 3, 16, 1, OAK.deep); p.rect(0, 0, 16, 1, INK);
  for (let x = 2; x < 16; x += 6) { p.rect(x, 1, 1, 4, SACK.light); p.px(x + 1, 3, SACK.dark); }
};
/** Prints of light on nothing: somebody walked on here, and the bridge that bore him cannot be seen. */
T.steps_lit = (p, f) => {
  for (const [x, y] of [[4, 2], [9, 10]] as const) {
    p.ell(x + 1.5, y + 2, 3.4, 3.4, f ? '#d9f3e23c' : '#d9f3e226');
    p.ell(x + 1.2, y + 1.2, 1.5, 1.9, '#bfeedd'); p.px(x + 1, y, '#ffffff'); p.rect(x + 1, y + 4, 2, 1, '#8fd0c4');
  }
};
