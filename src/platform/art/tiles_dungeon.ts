// Dungeon, cave and Veil tile sets: floors, walls with depth, pits, void, ice
// and the dungeon decoration tiles. Everything is ORIGINAL procedural art.
//
// Two layers of painters live here:
//   * base painters for the plain tile ids (what the editor palette and any
//     direct drawTile() call shows), registered over the older ones in tiles.ts;
//   * neighbour-aware VARIANTS, chosen per cell by dungeonVariant() from the
//     tile-drawing path. A variant is just another painter registered under a
//     derived id ("d01_wall~37"), created the first time a cell asks for it and
//     then cached like any other tile image, so drawing stays one drawImage.
//
// Wall convention (light from the top-left, shadows fall down-right):
//   wall cell with open floor to the SOUTH  -> lit FRONT FACE (cap strip on top)
//   wall cell with wall to the south        -> dark TOP surface with a bevel
//   rims trace the outline of the wall mass, so rooms read as sunken chambers.

import type { GameMap, LayerName } from '../../core/mapFormat';
import { K, Pix, darken, hash, lighten, mix } from './draw';
import { handcart, paintRail } from './echoart';
import { GEAR } from './stirring';

type TP = (p: Pix, frame: number) => void;

let REG: Record<string, TP> = {};
const FRAMES: Record<string, number> = {};
/** Frame count of a variant id made here (undefined for anything else). */
export function dungeonFrames(id: string): number | undefined {
  return FRAMES[id];
}

// translucent inks for overlays that must sit on any floor colour
const DK = 'rgba(21,15,31,0.62)';
const DK2 = 'rgba(21,15,31,0.34)';
const DK3 = 'rgba(21,15,31,0.18)';
const LT = 'rgba(255,246,224,0.30)';
const BLACK = '#0e0b13';

// ---------------------------------------------------------------- helpers
/** Darken (amt > 0) or lighten (amt < 0) what is already painted. */
function sh(p: Pix, x: number, y: number, w: number, h: number, amt: number, dith = -1): void {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (dith >= 0 && (x + i + y + j + dith) % 2) continue;
      const c = p.get(x + i, y + j);
      if (c && c.length === 7) p.px(x + i, y + j, amt > 0 ? darken(c, amt) : lighten(c, -amt));
    }
}
const wrap = (v: number): number => ((v % 16) + 16) % 16;
/** Slabs that wrap around the tile: dark joint on the right/bottom, soft light on the top/left. */
function slabs(p: Pix, rects: readonly (readonly number[])[], joint: string, hi: string | null): void {
  for (const [x, y, w, h] of rects as readonly [number, number, number, number][]) {
    if (hi) {
      for (let i = 0; i < w - 1; i++) p.px(wrap(x + i), wrap(y), hi);
      for (let j = 0; j < h - 1; j++) p.px(wrap(x), wrap(y + j), hi);
    }
    for (let i = 0; i < w; i++) p.px(wrap(x + i), wrap(y + h - 1), joint);
    for (let j = 0; j < h; j++) p.px(wrap(x + w - 1), wrap(y + j), joint);
  }
}
const LAY_A = [[0, 0, 8, 8], [8, 0, 8, 8], [4, 8, 8, 8], [12, 8, 8, 8]] as const;
const LAY_B = [[0, 0, 16, 8], [0, 8, 8, 8], [8, 8, 8, 8]] as const;
const LAY_C = [[0, 0, 16, 16]] as const;
const LAY_D = [[0, 0, 8, 16], [8, 0, 8, 8], [8, 8, 8, 8]] as const;
function grain(p: Pix, base: string, dark: string, light: string, seed: number, d = 0.06): void {
  p.fill(base);
  p.speckle(mix(base, dark, 0.35), d, seed);
  p.speckle(mix(base, light, 0.4), d * 0.5, seed + 9);
}
function crack(p: Pix, pts: readonly (readonly number[])[], c: string, edge?: string): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    if (edge) p.line(a[0]! + 1, a[1]!, b[0]! + 1, b[1]!, edge);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    p.line(a[0]!, a[1]!, b[0]!, b[1]!, c);
  }
}
function diamond(p: Pix, cx: number, cy: number, r: number, c: string): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) p.px(cx + x, cy + y, c);
}

// ---------------------------------------------------------------- theme table
interface DT {
  id: string;
  f: string; fd: string; fl: string; a: string;
  w: string; wd: string; wl: string; t: string;
  floor: (p: Pix, v: number, t: DT) => void;
  floor2: (p: Pix, v: number, t: DT) => void;
  /** Paints rows 4..15 of a front face. */
  face: (p: Pix, v: number, t: DT, frame: number) => void;
  top?: (p: Pix, v: number, t: DT) => void;
  frames?: number;
  /** Floor variant for a cell (default: weighted hash, variant 0 most common). */
  pickFloor?: (x: number, y: number) => number;
}

/** Stone floor shared by the built dungeons: quiet slabs, 4 layouts. */
function paved(p: Pix, v: number, t: DT, seed: number, jointK = 0.55, hiK = 0.3): string {
  grain(p, t.f, t.fd, t.fl, seed, 0.05);
  const joint = mix(t.f, t.fd, jointK + 0.25);
  slabs(p, v === 2 ? LAY_B : v === 3 ? LAY_D : LAY_A, joint, mix(t.f, t.fl, hiK));
  return joint;
}
/** Accent tile: one framed slab with a centre motif (v0), plainer for the other variants. */
function framed(p: Pix, v: number, t: DT, base: string, seed: number): void {
  const dark = mix(base, t.fd, 0.7), light = mix(base, '#ffffff', 0.35);
  grain(p, base, t.fd, t.fl, seed, 0.04);
  slabs(p, LAY_C, dark, light);
  const fr = mix(base, t.fd, 0.32);
  // Laid stone and nothing more: a square inside a square is what a pressure plate looks like, so there is none here.
  // It is worn hollow by feet, and most of them are broken across.
  p.px(1, 1, dark); p.px(13, 1, dark); p.px(1, 13, dark); p.px(13, 13, dark);
  if (v === 0) crack(p, [[0, 5], [4, 7], [6, 6], [10, 9], [14, 8]], fr);
  else if (v === 1) { p.rect(7, 1, 1, 13, fr); p.px(8, 1, light); p.rect(8, 7, 6, 1, fr); }
  else if (v === 2) { crack(p, [[5, 0], [6, 4], [4, 8], [6, 14]], fr); p.px(10, 10, fr); p.px(11, 4, fr); }
  else { p.rect(1, 7, 13, 1, fr); p.rect(1, 8, 13, 1, light); crack(p, [[9, 1], [11, 3], [11, 6]], fr); }
}

// --- wall face building blocks
function brickFace(p: Pix, t: DT, seed: number, big = false, bw = 8, tintK = 0.2): void {
  const rows: [number, number][] = big ? [[4, 9], [10, 15]] : [[4, 7], [8, 11], [12, 15]];
  const mortar = mix(t.wd, t.w, 0.22);
  rows.forEach(([y0, ym], c) => {
    const off = (c % 2 ? bw >> 1 : 0) + (seed % 3);
    for (let x = 0; x < 16; x++) {
      const xx = wrap(x - off);
      const bi = Math.floor(xx / bw);
      const tint = (hash(bi, c + 3, seed) - 0.5) * tintK * 2;
      const base = tint > 0 ? mix(t.w, t.wl, tint) : mix(t.w, t.wd, -tint);
      const joint = xx % bw === bw - 1;
      for (let y = y0; y < ym; y++) p.px(x, y, joint ? mortar : y === y0 ? mix(base, t.wl, 0.35) : y === ym - 1 ? mix(base, t.wd, 0.25) : xx % bw === 0 ? mix(base, t.wl, 0.15) : base);
      p.px(x, ym, mortar);
    }
  });
  foot(p, t);
}
/** Darkened skirting + contact line at the bottom of a face. */
function foot(p: Pix, t: DT): void {
  sh(p, 0, 13, 16, 2, 0.16);
  p.rect(0, 15, 16, 1, darken(t.wd, 0.15));
}
function rockFace(p: Pix, t: DT, seed: number, lumps: readonly (readonly number[])[]): void {
  p.rect(0, 4, 16, 12, t.wd);
  const q = new Pix(16, 16);
  for (const [x, y, rx, ry] of lumps as readonly [number, number, number, number][])
    for (const dx of [-16, 0, 16]) q.ball(x + dx, y, rx, ry, t.w, mix(t.w, t.wd, 0.55), mix(t.w, t.wl, 0.7));
  for (let y = 4; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
  for (let y = 4; y < 15; y++) for (let x = 0; x < 16; x++) if (hash(x, y, seed) < 0.05 && p.get(x, y) === t.w) p.px(x, y, mix(t.w, t.wd, 0.3));
  foot(p, t);
}
const LUMPS_A = [[3.5, 7, 4.2, 3.4], [11.5, 6.5, 4.4, 3], [7.5, 12, 5, 3.2], [15.5, 12.5, 3.4, 2.8]] as const;
const LUMPS_B = [[2, 6.5, 3.2, 2.8], [8, 7.5, 3.8, 3.8], [14, 6.8, 3, 3], [4, 12.4, 4.2, 2.8], [12, 12.6, 4, 2.6]] as const;
function plainTop(p: Pix, _v: number, t: DT): void {
  p.fill(t.t);
  p.speckle(mix(t.t, t.w, 0.35), 0.05, 61);
  p.speckle(darken(t.t, 0.25), 0.04, 62);
}
function builtTop(p: Pix, v: number, t: DT): void {
  plainTop(p, v, t);
  const j = darken(t.t, 0.28);
  if (v % 2 === 0) { p.rect(0, 7, 16, 1, j); p.rect(5, 0, 1, 7, j); p.rect(11, 8, 1, 8, j); }
  else { p.rect(0, 11, 16, 1, j); p.rect(9, 0, 1, 11, j); p.rect(3, 12, 1, 4, j); }
}

// --- per-theme painters -------------------------------------------------
const MOSS = '#5f8f4c', MOSSL = '#8fb866', MOSSD = '#3d6a45';
const VEIN = '#74538e', VEINL = '#b08fd0';
const ROOT = '#6b4a2f', ROOTL = '#9a7350';
const COPPER = '#c4693e', COPPERD = '#7a3a2a', COPPERL = '#f1a64e';
const BRONZE = '#b07a2a', BRONZEL = '#e8c070', BRONZED = '#6e4a1c';
const IRON = '#5e5a6c', IROND = '#2e2b38', IRONL = '#9a96a8';
const MAG = '#f1a64e', MAGD = '#c4693e', MAGL = '#f9e08a';
const TEAL = '#65b7bc', TEALL = '#c8f0f0', TEALD = '#3b8a96';

const THEMES: Record<string, DT> = {
  // d01 - overgrown sanctuary
  d01: {
    id: 'd01', f: '#76896b', fd: '#56694f', fl: '#93a784', a: VEIN, w: '#6d8a72', wd: '#1d3830', wl: '#a9c097', t: '#28443c',
    floor(p, v, t) {
      const joint = paved(p, v, t, 101);
      p.map((x, y, c) => (c === joint && hash(x, y, 102 + v) < 0.3 ? MOSSD : undefined));
      if (v === 1) { p.px(5, 12, MOSS); p.px(6, 12, MOSS); p.px(6, 11, MOSSL); p.px(12, 4, MOSS); }
      if (v === 2) crack(p, [[3, 10], [5, 12], [8, 11]], mix(t.fd, K, 0.12));
      if (v === 3) { p.px(11, 3, VEIN); p.px(12, 4, VEIN); p.px(12, 5, VEINL); p.px(13, 6, VEIN); p.px(3, 13, MOSS); }
    },
    floor2(p, v, t) {
      framed(p, v, t, mix(t.f, '#c9c7a4', 0.32), 103);
      if (v === 2) { p.px(1, 14, MOSS); p.px(2, 14, MOSSL); p.px(1, 13, MOSS); }
    },
    face(p, v, t) {
      brickFace(p, t, 3 + v, false, 8, 0.22);
      // moss creeping down from the lip
      for (let x = 0; x < 16; x++) { const n = Math.floor(hash(x >> 1, 7, 104 + v) * 3.2) - 1; for (let i = 0; i < n; i++) p.px(x, 4 + i, i === n - 1 ? MOSSL : MOSS); }
      if (v === 1) { crack(p, [[5, 4], [4, 7], [6, 10], [5, 13]], ROOT); p.px(5, 6, ROOTL); p.px(7, 10, ROOT); p.px(8, 11, ROOT); crack(p, [[11, 4], [12, 8]], ROOT); p.px(12, 9, ROOTL); }
      if (v === 2) { crack(p, [[9, 5], [11, 8], [10, 11], [12, 14]], VEIN); p.px(11, 8, VEINL); p.px(10, 11, VEINL); p.px(8, 5, VEIN); }
      if (v === 3) { p.rect(3, 8, 4, 3, darken(t.wd, 0.3)); p.rect(3, 8, 4, 1, K); p.px(6, 10, mix(t.w, t.wd, 0.6)); }
    },
    top(p, v, t) {
      builtTop(p, v, t);
      p.speckle(MOSSD, 0.025, 105 + v);
      if (v === 1) { p.rect(9, 3, 3, 2, MOSSD); p.px(10, 3, MOSS); }
    },
  },
  // d02 - sunken palace
  d02: {
    id: 'd02', f: '#bfd4d6', fd: '#8cafba', fl: '#eaf5f5', a: '#2fa39f', w: '#7ba7c2', wd: '#254a72', wl: '#d2eef0', t: '#27426a',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 111, 0.03);
      slabs(p, LAY_A, mix(t.f, t.fd, 0.75), '#eef8f8');
      // wet sheen
      p.px(7, 7, mix(t.a, t.f, 0.35)); p.px(15, 15, mix(t.a, t.f, 0.35));
      if (v === 1) { p.px(2, 5, '#ffffff'); p.px(3, 4, '#ffffff'); p.px(12, 12, '#f4fbfb'); }
      if (v === 2) { p.px(11, 3, '#ffffff'); p.px(4, 12, '#f4fbfb'); p.px(5, 11, '#ffffff'); }
      if (v === 3) { p.ell(8, 10, 4.4, 2.4, mix(t.f, '#6fa3c8', 0.35)); p.rect(6, 9, 3, 1, '#ffffff'); p.px(10, 11, '#eef8f8'); }
    },
    floor2(p, v, t) {
      // turquoise mosaic
      const g = '#e4f2ee', a = t.a, a2 = mix(a, '#254a72', 0.35), a3 = mix(a, '#ffffff', 0.4);
      p.fill(g);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const h = hash(i, j, 112 + v);
        const c = (i + j) % 2 ? (h < 0.3 ? a3 : a) : h < 0.25 ? a : a2;
        p.rect(i * 4, j * 4, 3, 3, c); p.px(i * 4, j * 4, mix(c, '#ffffff', 0.4)); p.px(i * 4 + 2, j * 4 + 2, darken(c, 0.2));
      }
      if (v === 0) { p.rect(4, 4, 7, 7, g); p.rect(5, 5, 5, 5, '#f4e3a8'); p.rect(6, 6, 3, 3, a2); p.px(7, 7, '#f4e3a8'); p.px(5, 5, '#fff6d8'); }
    },
    face(p, v, t, f) {
      brickFace(p, t, 1, true, 8, 0.12);
      // inlay band
      p.rect(0, 6, 16, 1, t.a); p.rect(0, 7, 16, 1, mix(t.a, t.wd, 0.5));
      for (const x of [3, 11]) { p.px(x, 6, '#bff0e4'); p.px(x, 5, t.a); p.px(x, 7, t.a); }
      // waterline at the foot
      p.rect(0, 13, 16, 1, mix(t.w, '#1c3a60', 0.45)); sh(p, 0, 14, 16, 1, 0.2);
      if (v === 1 || v === 3) { const x = v === 1 ? 6 : 12; p.rect(x, 8, 1, 6, mix(t.w, '#e8f8fa', 0.6)); p.px(x, 8 + ((f * 3) % 5), '#ffffff'); p.px(x - 1, 14, '#bfe6ee'); p.px(x + 1, 14, '#bfe6ee'); }
      if (v === 2) { p.dither(1, 10, 5, 3, mix(t.w, t.wd, 0.35)); p.px(13, 11, t.wl); }
    },
    top(p, v, t) { builtTop(p, v, t); if (v === 1) { p.px(6, 4, t.a); p.px(12, 13, t.a); } },
    frames: 2,
  },
  // d03 - mines
  d03: {
    id: 'd03', f: '#8d6d52', fd: '#6b4f3b', fl: '#a98a6c', a: '#f1a64e', w: '#7d5c45', wd: '#2a1d18', wl: '#b08b6a', t: '#3b2a22',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 121 + v, 0.09);
      const peb = (x: number, y: number): void => { p.rect(x, y, 2, 1, mix(t.f, t.fl, 0.75)); p.rect(x, y + 1, 2, 1, mix(t.f, t.fd, 0.85)); };
      if (v === 0) { peb(3, 4); peb(11, 10); }
      if (v === 1) { peb(9, 3); p.px(4, 11, mix(t.f, t.fd, 0.8)); p.px(5, 11, mix(t.f, t.fd, 0.8)); }
      if (v === 2) { peb(2, 12); peb(12, 5); p.rect(6, 8, 3, 1, mix(t.f, t.fd, 0.6)); }
      if (v === 3) { peb(6, 6); p.px(12, 12, t.a); p.px(13, 12, '#f9d77a'); p.px(12, 13, mix(t.f, t.fd, 0.9)); }
    },
    floor2(p, v) {
      // timber boardwalk
      const b = '#b08a5c', d = '#7a5a3a', l = '#cda878', dd = '#4f3826';
      p.fill(b); p.speckle(mix(b, d, 0.4), 0.07, 122 + v);
      for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 1, l); p.rect(0, y + 3, 16, 1, dd); p.rect(0, y + 2, 16, 1, mix(b, d, 0.5)); }
      const ends = [[5, 0], [12, 4], [3, 8], [10, 12]] as const;
      for (const [x, y] of ends) { p.rect(wrap(x + v * 3), y, 1, 3, dd); p.px(wrap(x + v * 3 - 1), y + 1, K); p.px(wrap(x + v * 3 + 1), y + 1, K); }
      if (v === 2) { p.px(8, 5, d); p.px(9, 5, dd); p.px(9, 6, d); }
    },
    face(p, v, t) {
      rockFace(p, t, 123 + v, v % 2 ? LUMPS_B : LUMPS_A);
      for (const [x, y] of (v % 2 ? [[4, 9], [13, 10]] : [[9, 9], [1, 10]]) as [number, number][]) { p.px(x, y, mix(t.w, t.wd, 0.6)); p.px(x + 1, y, mix(t.w, t.wd, 0.6)); }
      if (v === 1) {
        // timber prop with a header beam
        const b = '#a67c52', d = '#6b4a2f', l = '#cfa474';
        p.rect(0, 4, 16, 3, b); p.rect(0, 4, 16, 1, l); p.rect(0, 6, 16, 1, d); p.rect(0, 7, 16, 1, K);
        p.rect(6, 7, 4, 9, b); p.rect(6, 7, 1, 9, l); p.rect(9, 7, 1, 9, d); p.rect(5, 7, 1, 9, K); p.rect(10, 7, 1, 9, K);
        p.px(7, 5, K); p.px(8, 10, d); p.px(7, 13, d);
      }
      if (v === 2) { p.px(4, 8, MAGL); p.px(5, 8, t.a); p.px(4, 9, t.a); p.px(5, 9, '#b9772c'); p.px(11, 11, MAGL); p.px(12, 11, t.a); p.px(12, 6, t.a); }
      if (v === 3) { p.px(10, 7, '#cfd6e0'); p.px(11, 7, '#8f98a8'); p.px(10, 8, '#8f98a8'); p.px(3, 12, '#cfd6e0'); }
    },
    pickFloor: (x, y) => (hash(x, y, 507) * 4) | 0,
    top(p, v, t) {
      plainTop(p, v, t);
      p.ell(4 + v * 2, 5, 3, 2, mix(t.t, t.w, 0.25)); p.ell(11 - v, 11, 3.4, 2.2, mix(t.t, t.w, 0.2));
      if (v === 2) p.px(12, 4, t.a);
    },
  },
  // d04 - tower
  d04: {
    id: 'd04', f: '#93a7bb', fd: '#6a8099', fl: '#bfd1de', a: BRONZE, w: '#687ea2', wd: '#263654', wl: '#b5cee2', t: '#2f4263',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 131, 0.04);
      slabs(p, v === 3 ? LAY_B : LAY_C, mix(t.f, t.fd, 0.8), mix(t.f, t.fl, 0.45));
      // wind grooves: shallow arcs
      const g = mix(t.f, t.fd, 0.4), gl = mix(t.f, t.fl, 0.5);
      if (v === 1) { p.line(3, 11, 6, 9, g); p.line(6, 9, 10, 9, g); p.line(4, 12, 7, 10, gl); }
      if (v === 2) { p.line(8, 4, 11, 3, g); p.line(11, 3, 13, 4, g); p.px(12, 5, gl); p.line(2, 6, 5, 5, g); }
    },
    floor2(p, v, t) {
      framed(p, v, t, mix(t.f, '#e8eef2', 0.3), 132);
      if (v === 1) { p.px(2, 2, BRONZE); p.px(12, 12, BRONZE); }
    },
    face(p, v, t) {
      brickFace(p, t, 2, true, 16, 0.1);
      // bronze trim under the lip, grooves across the blocks
      p.rect(0, 4, 16, 1, BRONZE); p.rect(0, 5, 16, 1, BRONZED);
      for (const x of [2, 10]) p.px(x + (v % 2) * 3, 4, BRONZEL);
      const g = mix(t.w, t.wd, 0.4), gl = mix(t.w, t.wl, 0.4);
      if (v === 0 || v === 2) { p.line(2, 8, 6, 7, g); p.line(6, 7, 10, 7, g); p.line(10, 7, 12, 8, g); p.line(3, 9, 6, 8, gl); }
      if (v === 1 || v === 2) { p.line(5, 13, 9, 12, g); p.line(9, 12, 13, 12, g); p.px(10, 13, gl); }
      if (v === 3) { p.rect(6, 11, 4, 1, g); p.px(7, 12, gl); p.px(4, 7, g); p.px(12, 7, g); }
      p.px(7, 4, K); p.px(15, 10, mix(t.wd, t.w, 0.22));
    },
    top(p, v, t) { builtTop(p, v, t); },
  },
  // d05 - citadel
  d05: {
    id: 'd05', f: '#dcae6a', fd: '#b5874c', fl: '#f3d99f', a: COPPER, w: '#c08a4e', wd: '#56331f', wl: '#f0cd8c', t: '#70482d',
    floor(p, v, t) {
      paved(p, v === 1 ? 0 : v, t, 141, 0.4, 0.4);
      if (v === 0) { p.px(7, 7, COPPER); p.px(15, 15, COPPER); }
      if (v === 1) { p.px(3, 15, COPPER); p.px(11, 7, COPPER); p.px(2, 3, mix(t.f, t.fl, 0.7)); }
      if (v === 3) crack(p, [[10, 2], [12, 5], [11, 8]], mix(t.fd, COPPERD, 0.5));
    },
    floor2(p, v, t) {
      // conduit plate: sandstone slab with copper channels
      const base = mix(t.f, t.fl, 0.5);
      grain(p, base, t.fd, t.fl, 142, 0.03);
      slabs(p, LAY_C, mix(t.f, t.fd, 0.9), '#fbe9bd');
      p.rect(7, 0, 2, 16, COPPERD); p.rect(0, 7, 16, 2, COPPERD);
      p.rect(7, 0, 1, 16, COPPER); p.rect(0, 7, 16, 1, COPPER);
      p.rect(5, 5, 6, 6, COPPERD); p.rect(5, 5, 5, 5, COPPER); p.rect(6, 6, 3, 3, v === 0 ? '#f9e7a0' : COPPERL); p.px(5, 5, COPPERL); p.px(7, 7, v === 0 ? '#ffffff' : '#f9e7a0');
    },
    face(p, v, t, f) {
      brickFace(p, t, 4, false, 8, 0.16);
      // copper conduit along the middle course, pulses of light run through it
      p.rect(0, 8, 16, 3, COPPER); p.rect(0, 8, 16, 1, COPPERL); p.rect(0, 10, 16, 1, COPPERD); p.rect(0, 11, 16, 1, mix(t.wd, t.w, 0.1));
      for (const x of [3, 11]) { p.rect(x, 7, 2, 5, COPPERD); p.px(x, 8, COPPER); p.px(x, 7, COPPERL); }
      const gx = (v * 5 + f * 8 + 6) % 16;
      p.px(gx, 9, '#fff2b8'); p.px(wrap(gx + 1), 9, '#f9d77a'); p.px(wrap(gx - 1), 9, '#f9d77a');
      if (v === 2) { p.rect(7, 12, 2, 3, COPPERD); p.px(7, 12, COPPER); p.px(7, 11, COPPERD); }
      if (v === 3) { p.px(13, 5, mix(t.w, t.wd, 0.5)); p.px(12, 6, mix(t.w, t.wd, 0.5)); p.px(2, 13, mix(t.w, t.wd, 0.5)); }
    },
    top(p, v, t) { builtTop(p, v, t); if (v === 3) { p.px(7, 3, COPPER); p.px(8, 3, COPPERD); } },
    frames: 2,
  },
  // d06 - crypt
  d06: {
    id: 'd06', f: '#787189', fd: '#59536a', fl: '#9891a8', a: '#e6dfc8', w: '#5a5472', wd: '#1d1a2a', wl: '#9690b0', t: '#28243a',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 151, 0.05);
      // irregular slate
      const j = mix(t.f, t.fd, 0.9), h = mix(t.f, t.fl, 0.3);
      const lay = v === 0 ? [[0, 0, 10, 7], [10, 0, 6, 10], [0, 7, 6, 9], [6, 10, 10, 6], [6, 7, 4, 3]] : v === 1 ? [[0, 0, 6, 9], [6, 0, 10, 6], [6, 6, 5, 10], [11, 6, 5, 10], [0, 9, 6, 7]] : v === 2 ? LAY_B : LAY_D;
      slabs(p, lay, j, h);
      if (v === 3) crack(p, [[2, 3], [4, 6], [3, 9]], darken(t.fd, 0.15));
    },
    floor2(p, v, t) {
      // worn ivory tiles
      const base = '#cfc8b4';
      grain(p, base, '#8a8298', '#f4efdc', 152, 0.05);
      slabs(p, v === 1 ? LAY_A : LAY_C, '#7a7288', '#eee8d4');
      if (v === 2) { p.rect(7, 4, 2, 8, '#a39bae'); p.rect(5, 6, 6, 2, '#a39bae'); p.px(8, 11, '#8a8298'); p.px(10, 7, '#8a8298'); }
      if (v === 3) crack(p, [[3, 3], [6, 6], [5, 10], [8, 13]], '#8a8298');
      if (v === 3) { p.px(4, 11, t.f); p.px(5, 12, t.f); p.px(11, 4, '#a39bae'); }
    },
    face(p, v, t) {
      brickFace(p, t, 5 + (v & 1), false, 4, 0.2);
      if (v === 2) {
        // burial niche
        p.rect(4, 7, 8, 7, K); p.rect(5, 6, 6, 1, K); p.rect(5, 7, 6, 6, '#120f1c');
        p.rect(4, 14, 8, 1, mix(t.w, t.wl, 0.5));
        p.rect(7, 10, 3, 3, '#e6dfc8'); p.px(7, 11, K); p.px(9, 11, K); p.px(8, 13, '#a89f8a'); p.px(7, 10, '#fffbe8');
      }
      if (v === 3) { p.px(6, 9, t.a); p.px(6, 10, '#a89f8a'); p.px(11, 6, mix(t.w, t.wd, 0.6)); }
      // fog pooling at the foot
      for (let x = 0; x < 16; x++) { const hh = hash(x >> 2, v, 153); if (hh < 0.55) { p.px(x, 15, mix(t.w, '#cfd6e6', 0.4)); if (hh < 0.25 && x % 2) p.px(x, 14, mix(t.w, '#cfd6e6', 0.28)); } }
    },
    top(p, v, t) { builtTop(p, v, t); },
  },
  // d07 - fortress
  d07: {
    id: 'd07', f: '#6b5d66', fd: '#4a3f4a', fl: '#877984', a: MAG, w: '#57506e', wd: '#120f16', wl: '#9a90ae', t: '#211d28',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 161, 0.05);
      // basalt setts
      const j = mix(t.f, t.fd, 0.6), h = mix(t.f, t.fl, 0.12);
      const lay = v % 2 ? [[0, 0, 6, 8], [6, 0, 5, 8], [11, 0, 5, 8], [3, 8, 6, 8], [9, 8, 5, 8], [14, 8, 5, 8]] : [[0, 0, 5, 8], [5, 0, 6, 8], [11, 0, 5, 8], [2, 8, 6, 8], [8, 8, 5, 8], [13, 8, 5, 8]];
      slabs(p, lay, j, h);
      if (v === 3) { crack(p, [[3, 12], [5, 10], [6, 7], [9, 5]], MAGD); p.px(5, 10, MAG); p.px(6, 7, MAGL); }
      if (v === 2) { p.px(12, 12, mix(t.f, MAGD, 0.5)); }
    },
    floor2(p, v) {
      // riveted iron plate
      p.fill(IRON); p.speckle(mix(IRON, IROND, 0.3), 0.06, 162 + v);
      slabs(p, LAY_C, IROND, IRONL);
      for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]] as const) { p.px(x, y, IRONL); p.px(x + 1, y + 1, IROND); }
      for (let i = 0; i < 3; i++) { const o = 4 + i * 3; p.line(o, 10, o + 3, 5, mix(IRON, IROND, 0.55)); p.line(o + 1, 10, o + 4, 5, mix(IRON, IRONL, 0.35)); }
      if (v === 1) p.px(8, 13, '#a8623c');
      if (v === 2) { p.px(5, 3, '#a8623c'); p.px(6, 3, '#7a4630'); }
    },
    face(p, v, t, f) {
      // basalt columns
      p.rect(0, 4, 16, 12, t.w);
      const cols = v % 2 ? [0, 4, 9, 13] : [0, 5, 8, 12];
      cols.forEach((x, i) => {
        const w = (cols[i + 1] ?? 16) - x;
        const tint = mix(t.w, i % 2 ? t.wl : t.wd, 0.14);
        p.rect(x, 4, w, 12, tint); p.rect(x, 4, 1, 12, mix(tint, t.wl, 0.3)); p.rect(x + w - 1, 4, 1, 12, mix(t.wd, t.w, 0.2));
        if ((i + v) % 3 === 0) p.rect(x + 1, 6 + ((i * 3 + v * 2) % 3), w - 2, 1, mix(tint, t.wd, 0.3));
      });
      // iron bands
      for (const y of [10]) { p.rect(0, y, 16, 2, IRON); p.rect(0, y, 16, 1, IRONL); sh(p, 0, y + 2, 16, 1, 0.3); for (const x of [2, 10]) { p.px(x, y, '#d8d4e4'); p.px(x, y + 1, IROND); } }
      if (v === 1 || v === 2) {
        const pts = v === 1 ? [[4, 4], [5, 6], [4, 8], [5, 9]] : [[12, 4], [11, 6], [12, 8], [11, 9]];
        crack(p, pts, f ? MAG : MAGD); p.px(pts[1]![0]!, pts[1]![1]!, f ? MAGL : MAG); p.px(pts[2]![0]!, pts[2]![1]!, f ? MAG : MAGL);
      }
      foot(p, t);
    },
    top(p, v, t) {
      plainTop(p, v, t);
      const j = darken(t.t, 0.35);
      p.rect(v % 2 ? 6 : 9, 0, 1, 16, j); p.rect(0, v % 2 ? 9 : 5, 16, 1, j);
      if (v === 2) { p.px(4, 12, MAGD); p.px(5, 13, MAGD); }
    },
    frames: 2,
  },
  // d08 - temple
  d08: {
    id: 'd08', f: '#d8d2e2', fd: '#aea6c4', fl: '#f4f0f8', a: TEAL, w: '#9a7fb6', wd: '#3a2848', wl: '#dccbee', t: '#4a3460',
    floor(p, v, t) {
      // marble: big slab, soft veins; v picks the tone so neighbours chequer gently
      const base = v % 2 ? mix(t.f, t.fd, 0.3) : mix(t.f, t.fl, 0.45);
      grain(p, base, t.fd, t.fl, 171, 0.02);
      slabs(p, LAY_C, mix(t.f, t.fd, 0.85), '#fbf9fd');
      const vein = mix(base, t.fd, 0.45);
      if (v === 0) { p.line(3, 11, 6, 9, vein); p.px(7, 9, vein); }
      if (v === 1) { p.line(9, 4, 12, 6, vein); p.px(12, 7, vein); }
      if (v === 2) { p.line(2, 11, 6, 8, vein); p.line(6, 8, 8, 9, vein); p.line(8, 9, 12, 5, vein); }
      if (v === 3) { crack(p, [[9, 3], [11, 6], [10, 9], [12, 12]], '#8a66a8'); p.px(11, 6, TEAL); p.px(10, 9, '#c08fe0'); }
    },
    pickFloor: (x, y) => ((x + y) & 1) | (hash(x, y, 173) < 0.1 ? 2 : 0),
    floor2(p, v) {
      const base = '#b9a2d4';
      grain(p, base, '#74538e', '#e6daf2', 172, 0.03);
      // laid flush, with no rim round it: whatever has a rim and stands out of the floor is a plate
      // (never a diamond, which means Blink)
      for (let i = 0; i < 16; i += 4) { p.px(i + 1, 0, '#9a80ba'); p.px(0, i + 2, '#9a80ba'); }
      const at = v === 1 ? 9 : 5;
      p.line(at - 2, at + 3, at + 3, at - 2, '#a78cc6');
    },
    face(p, v, t, f) {
      brickFace(p, t, 6, true, 8, 0.1);
      // fluting
      for (const x of [1, 5, 9, 13]) { p.rect(x, 5, 1, 4, mix(t.w, t.wl, 0.45)); p.rect(x + 1, 5, 1, 4, mix(t.w, t.wd, 0.25)); }
      // fractures that shift between violet and cyan
      const c1 = f ? TEAL : '#c08fe0', c2 = f ? '#c08fe0' : TEAL, g = f ? TEALL : '#f0dcff';
      if (v === 1) { crack(p, [[3, 4], [5, 7], [4, 10], [7, 13]], c1); p.px(5, 7, g); p.px(8, 14, c2); }
      if (v === 2) { crack(p, [[13, 5], [11, 8], [12, 11]], c1); crack(p, [[11, 8], [8, 9]], c2); p.px(11, 8, g); }
      if (v === 3) { p.px(7, 11, c2); p.px(8, 12, c1); p.px(8, 11, g); }
    },
    top(p, v, t) { builtTop(p, v, t); if (v === 2) { p.px(5, 4, '#8a66a8'); p.px(6, 5, TEALD); } },
    frames: 2,
  },
  // veil - alien crystal-stone
  veil: {
    id: 'veil', f: '#5d4374', fd: '#432f54', fl: '#7b5a96', a: TEAL, w: '#523a68', wd: '#150d1f', wl: '#9a76b8', t: '#24172f',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 181 + v, 0.04);
      // faceted plates
      const j = mix(t.f, t.fd, 0.85), h = mix(t.f, t.fl, 0.3);
      if (v % 2 === 0) { p.line(0, 5, 6, 0, j); p.line(6, 0, 15, 9, j); p.line(0, 5, 9, 15, j); p.line(9, 15, 15, 9, j); p.line(1, 5, 6, 1, h); p.line(2, 8, 9, 14, mix(t.f, t.fd, 0.5)); }
      else { p.line(0, 9, 9, 0, j); p.line(9, 0, 15, 5, j); p.line(0, 9, 6, 15, j); p.line(6, 15, 15, 5, j); p.line(1, 9, 9, 1, h); }
      if (v === 1) { p.px(8, 8, TEALD); p.px(9, 7, TEAL); }
      if (v === 3) { crack(p, [[4, 11], [7, 9], [10, 10]], TEALD); p.px(7, 9, TEALL); }
    },
    floor2(p, v, t) {
      grain(p, mix(t.f, t.fd, 0.5), t.fd, t.fl, 182, 0.03);
      slabs(p, LAY_C, mix(t.fd, K, 0.4), mix(t.f, t.fl, 0.5));
      // a hexagon cut into the slab, unlit: a glowing blue mark on the floor means Blink
      crack(p, [[7, 2], [12, 5], [12, 10], [7, 13], [3, 10], [3, 5], [7, 2]], mix(t.fd, K, 0.3));
      crack(p, [[7, 3], [12, 6]], mix(t.f, t.fl, 0.5)); if (v === 0) p.rect(7, 7, 2, 1, mix(t.fd, K, 0.3));
    },
    face(p, v, t, f) {
      // crystal-stone facets
      p.rect(0, 4, 16, 12, t.w);
      const lite = mix(t.w, t.wl, 0.4), dark = mix(t.w, t.wd, 0.45);
      p.poly([0, 4, 5, 4, 2, 10, 0, 12], lite); p.poly([5, 4, 11, 4, 8, 11, 2, 10], t.w); p.poly([11, 4, 16, 4, 16, 9, 13, 13, 8, 11], dark);
      p.poly([0, 12, 2, 10, 8, 11, 6, 16, 0, 16], dark); p.poly([8, 11, 13, 13, 12, 16, 6, 16], mix(t.w, t.wd, 0.25)); p.poly([13, 13, 16, 9, 16, 16, 12, 16], mix(t.w, t.wd, 0.6));
      p.line(5, 4, 2, 10, t.wl); p.line(11, 4, 8, 11, mix(t.w, t.wl, 0.6));
      const g = f ? TEALL : TEAL, gd = f ? TEAL : TEALD;
      if (v !== 3) { p.line(2, 10, 8, 11, gd); p.px(8, 11, g); }
      if (v === 1) { p.line(8, 11, 13, 13, gd); p.px(13, 13, g); }
      if (v === 2) { p.line(8, 11, 6, 15, gd); p.px(11, 6, g); }
      foot(p, t);
    },
    top(p, v, t) {
      plainTop(p, v, t);
      const j = mix(t.t, t.w, 0.5);
      if (v % 2) { p.line(2, 12, 7, 4, j); p.line(7, 4, 13, 9, j); } else { p.line(3, 4, 9, 11, j); p.line(9, 11, 14, 6, j); }
      if (v === 1) p.px(7, 4, TEALD);
    },
    frames: 2,
  },
  // cave - natural rock
  cave: {
    id: 'cave', f: '#6f6862', fd: '#55504b', fl: '#8a827a', a: '#a39f95', w: '#655b54', wd: '#1e1a19', wl: '#9a8f84', t: '#2f2927',
    floor(p, v, t) {
      grain(p, t.f, t.fd, t.fl, 191 + v, 0.1);
      const peb = (x: number, y: number): void => { p.rect(x, y, 2, 1, mix(t.f, t.fl, 0.7)); p.rect(x, y + 1, 2, 1, mix(t.f, t.fd, 0.9)); };
      if (v === 0) { peb(4, 5); peb(11, 11); }
      if (v === 1) { peb(10, 3); p.rect(3, 10, 3, 1, mix(t.f, t.fd, 0.5)); }
      if (v === 2) { peb(2, 13); p.ell(10, 7, 3, 2, mix(t.f, t.fd, 0.3)); }
      if (v === 3) { peb(7, 8); peb(13, 3); p.px(3, 4, mix(t.f, t.fd, 0.7)); }
    },
    floor2(p, v, t) {
      // laid flagstones
      p.fill(mix(t.fd, K, 0.25));
      const lay = v % 2 ? [[1, 1, 6, 7], [8, 1, 7, 5], [1, 9, 8, 6], [10, 7, 5, 8]] : [[1, 1, 7, 6], [9, 1, 6, 5], [1, 8, 5, 7], [7, 7, 8, 8]];
      for (const [x, y, w, h] of lay as [number, number, number, number][]) {
        const b = mix(t.f, t.fl, 0.55);
        p.rect(x, y, w, h, b); p.rect(x, y, w, 1, mix(b, '#ffffff', 0.25)); p.rect(x, y + h - 1, w, 1, t.f);
        p.px(x, y, t.fd); p.px(x + w - 1, y, t.fd); p.px(x, y + h - 1, t.fd); p.px(x + w - 1, y + h - 1, t.fd);
      }
      p.speckle(mix(t.f, t.fl, 0.3), 0.04, 192 + v, true);
    },
    face(p, v, t) {
      rockFace(p, t, 193 + v, v % 2 ? LUMPS_B : LUMPS_A);
      if (v === 2) { p.px(5, 9, mix(t.w, t.wd, 0.7)); p.px(6, 10, mix(t.w, t.wd, 0.7)); p.px(6, 11, mix(t.w, t.wd, 0.7)); }
      if (v === 3) { p.px(12, 8, '#7fae58'); p.px(13, 8, '#5f8f4c'); p.px(12, 9, '#5f8f4c'); }
    },
    pickFloor: (x, y) => (hash(x, y, 507) * 4) | 0,
    top(p, v, t) {
      plainTop(p, v, t);
      p.ell(5 + v, 5, 3.2, 2, mix(t.t, t.w, 0.22)); p.ell(11 - v, 11, 3.6, 2.4, mix(t.t, t.w, 0.18));
    },
  },
  // icecave
  icecave: {
    id: 'icecave', f: '#93b5cf', fd: '#6d93b8', fl: '#cfe4ee', a: '#ffffff', w: '#7da6cc', wd: '#2b4468', wl: '#e4f4fa', t: '#3a5a88',
    floor(p, v, t) {
      // frosted rock: matte, clearly NOT the glossy slippery ice
      grain(p, t.f, t.fd, t.fl, 201 + v, 0.07);
      const sn = '#e6f2f6';
      if (v === 0) { p.px(11, 11, sn); }
      if (v === 1) { p.rect(9, 3, 3, 1, sn); p.px(10, 4, mix(t.f, t.fd, 0.6)); p.px(4, 12, sn); }
      if (v === 2) { p.rect(2, 12, 2, 1, mix(t.f, t.fd, 0.7)); p.rect(12, 6, 2, 1, sn); p.px(7, 8, sn); }
      if (v === 3) { p.rect(6, 6, 2, 1, mix(t.f, t.fd, 0.7)); p.rect(6, 5, 2, 1, sn); p.px(13, 13, sn); }
    },
    floor2(p, v) {
      // packed snow path
      const s = '#eef6f8';
      p.fill(s); p.speckle('#ffffff', 0.1, 202 + v); p.speckle('#cfe4ee', 0.06, 203 + v);
      for (let x = 0; x < 16; x++) { if (hash(x, 0, 204 + v) < 0.55) p.px(x, 0, '#b5d2e2'); if (hash(x, 1, 204 + v) < 0.55) p.px(x, 15, '#b5d2e2'); }
      if (v % 2 === 0) { p.rect(4, 6, 3, 2, '#cfe4ee'); p.rect(4, 6, 3, 1, '#b5d2e2'); p.rect(10, 10, 3, 2, '#cfe4ee'); p.rect(10, 10, 3, 1, '#b5d2e2'); }
      else { p.px(5, 10, '#b5d2e2'); p.px(11, 5, '#b5d2e2'); }
    },
    face(p, v, t) {
      p.rect(0, 4, 16, 12, t.w);
      const lite = mix(t.w, t.wl, 0.55), dark = mix(t.w, t.wd, 0.35);
      if (v % 2 === 0) { p.poly([0, 4, 7, 4, 3, 12, 0, 14], lite); p.poly([7, 4, 16, 4, 16, 10, 11, 16, 5, 16, 3, 12], t.w); p.poly([11, 16, 16, 10, 16, 16], dark); p.line(7, 4, 3, 12, t.wl); p.line(3, 12, 5, 15, t.wl); p.line(11, 15, 15, 10, dark); }
      else { p.poly([0, 4, 4, 4, 6, 11, 0, 16], t.w); p.poly([4, 4, 13, 4, 10, 12, 6, 11], lite); p.poly([13, 4, 16, 4, 16, 16, 9, 16, 10, 12], dark); p.line(4, 4, 6, 11, t.wl); p.line(13, 4, 10, 12, t.wl); }
      p.px(5, 6, '#ffffff'); p.px(4, 7, '#ffffff'); p.px(12, 7, '#ffffff');
      // icicles under the lip
      for (const [x, n] of (v % 2 ? [[2, 3], [8, 2], [13, 4]] : [[5, 2], [10, 4], [14, 2]]) as [number, number][]) { p.rect(x, 4, 1, n, '#f4fbfd'); p.px(x + 1, 4, '#f4fbfd'); p.px(x, 4 + n, '#b9d9ea'); }
      foot(p, t);
    },
    top(p, v, t) {
      plainTop(p, v, t);
      if (v % 2) { p.rect(4, 5, 4, 1, '#cfe4ee'); p.rect(5, 6, 4, 1, '#9cc0d8'); } else { p.rect(9, 10, 3, 1, '#cfe4ee'); p.rect(10, 11, 3, 1, '#9cc0d8'); }
    },
  },
};
const THEME_IDS = Object.keys(THEMES);
const NEUTRAL: DT = { ...THEMES.cave!, id: 'none', f: '#a39f95', fd: '#7f7b72', fl: '#c4bfb2', w: '#8a867c', wd: '#2c2a30', wl: '#c9c2b0', t: '#45424a', face: (p, v, t) => brickFace(p, t, 7 + v), top: builtTop };

// generic floors that belong to no themed set
const GENERIC: Record<string, (p: Pix, v: number) => void> = {
  stone_floor(p, v) {
    const t = { f: '#a39f95', fd: '#7f7b72', fl: '#c0bbae' } as DT;
    paved(p, v, t, 211, 0.5, 0.35);
    if (v === 1) { p.px(3, 3, '#8f8b81'); p.px(4, 4, '#8f8b81'); }
    if (v === 3) crack(p, [[10, 10], [12, 12], [11, 14]], '#6d6961');
  },
  // v = slabs (0-3) + 4 x damage (0: whole)
  ruin_floor(p, look) {
    const v = look & 3, hurt = look >> 2, t = { f: '#8f9486', fd: '#666b62', fl: '#aaae9d' } as DT;
    const joint = paved(p, v, t, 221, 0.5, 0.3);
    p.map((x, y, c) => (c === joint && hash(x, y, 222 + look) < 0.3 ? '#5f8a4e' : undefined));
    if (hurt === 1) crack(p, [[1, 3], [5, 5], [6, 9], [10, 12]], '#565a51');
    if (hurt === 2) crack(p, [[14, 6], [10, 7], [8, 11]], '#565a51');
    if (hurt === 3) { p.rect(9, 9, 4, 3, '#777c70'); p.rect(9, 9, 4, 1, '#565a51'); p.rect(9, 9, 1, 3, '#565a51'); p.px(11, 11, '#6f9f52'); p.px(12, 10, '#6f9f52'); }
    if (hurt === 4) for (const [x, y] of [[3, 11], [4, 11], [5, 12], [4, 12], [6, 11]] as const) p.px(x, y, (x + y) % 3 ? '#6f9f52' : '#8fb866');
    if (hurt === 5) { p.rect(4, 4, 3, 2, '#7d8276'); p.px(4, 4, '#aaae9d'); p.px(5, 4, '#aaae9d'); p.px(7, 6, '#666b62'); }
  },
};

// ---------------------------------------------------------------- floors with wall shadows
/** s: 0 none, 1 wall north, 2 wall west, 3 both, 4 only the north-west corner. */
function floorShadow(p: Pix, s: number): void {
  if (s === 1 || s === 3) { sh(p, 0, 0, 16, 2, 0.34); sh(p, 0, 2, 16, 1, 0.3, 0); }
  if (s === 2 || s === 3) { sh(p, 0, s === 3 ? 2 : 0, 2, s === 3 ? 14 : 16, 0.26); sh(p, 2, s === 3 ? 3 : 0, 1, 16, 0.22, 1); }
  if (s === 4) { sh(p, 0, 0, 2, 1, 0.3); sh(p, 0, 1, 1, 1, 0.3); }
}
/** Standing water in a hollow of the floor: a few fingers deep, dull, the colour of what is under it. */
function pond(p: Pix, v: number, t: DT): void {
  const deep = mix(mix(t.f, t.fd, 0.6), '#3f6f86', 0.45), shine = mix(deep, '#cfe8ee', 0.3), wet = mix(t.f, t.fd, 0.65);
  const r = (a: number): number => 6.1 + Math.sin(a * 2 + v) * 0.7 + Math.sin(a * 3 + v * 2.1) * 0.6;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x - 7.5, dy = (y - 8) * 1.12, d = Math.hypot(dx, dy) - r(Math.atan2(dy, dx));
    if (d < 0) p.px(x, y, d > -1.2 && dy < 0 ? mix(deep, K, 0.25) : deep);
    else if (d < 1.2) p.px(x, y, wet);
  }
  p.rect(4, 9, 4, 1, shine); p.rect(9, 7, 2, 1, shine); p.px(6, 11, shine); p.px(10, 10, mix(shine, '#ffffff', 0.4));
}
function floorPainter(id: string): ((p: Pix, v: number) => void) | null {
  if (GENERIC[id]) return GENERIC[id]!;
  const m = /^(.+)_(floor2?|pond)$/.exec(id);
  const t = m ? THEMES[m[1]!] : undefined;
  if (!t || !m) return null;
  if (m[2] === 'pond') return (p, v) => { t.floor(p, 0, t); pond(p, v, t); };
  return m[2] === 'floor' ? (p, v) => t.floor(p, v, t) : (p, v) => t.floor2(p, v, t);
}

// ---------------------------------------------------------------- walls
/** key = nOpen + 2*face + 4*e + 12*w + 36*ne + 72*nw (e/w: 0 open, 1 face wall, 2 top wall). */
function paintWall(p: Pix, t: DT, key: number, v: number, frame: number): void {
  const nOpen = key & 1, face = (key >> 1) & 1, e = (key >> 2) % 3, w = Math.floor(key / 12) % 3, ne = Math.floor(key / 36) % 2, nw = Math.floor(key / 72) % 2;
  (t.top ?? plainTop)(p, v, t);
  const rimL = mix(t.w, t.wl, 0.75), rimM = mix(t.w, t.wl, 0.2), inL = mix(t.t, rimL, 0.4), inM = mix(t.t, rimM, 0.45);
  if (nOpen) { p.rect(0, 0, 16, 1, rimL); p.rect(0, 1, 16, 1, inL); }
  const y0 = face ? 0 : 0;
  if (w === 0) { p.rect(0, y0, 1, 16, rimL); p.rect(1, nOpen ? 1 : 0, 1, 16, inL); }
  if (e === 0) { p.rect(15, y0, 1, 16, rimM); p.rect(14, nOpen ? 1 : 0, 1, 16, inM); if (nOpen) p.px(15, 0, rimL); }
  if (!face) {
    if (w === 1) { p.rect(0, 3, 1, 13, rimL); p.rect(1, 4, 1, 12, inL); }
    if (e === 1) { p.rect(15, 3, 1, 13, rimM); p.rect(14, 4, 1, 12, inM); }
  }
  if (ne) { p.px(15, 0, rimM); p.px(14, 0, inM); p.px(14, 1, inM); p.px(15, 1, inM); }
  if (nw) { p.px(0, 0, rimL); p.px(1, 0, inL); p.px(1, 1, inL); p.px(0, 1, inL); }
  if (!face) return;
  t.face(p, v, t, frame);
  p.rect(0, 3, 16, 1, mix(t.wl, '#ffffff', 0.15));
  if (w === 0) { sh(p, 0, 4, 1, 11, -0.22); p.px(0, 3, '#ffffff'); }
  if (e === 0) sh(p, 15, 3, 1, 13, 0.35);
  if (w === 2) { sh(p, 0, 3, 2, 13, 0.34); sh(p, 2, 4, 1, 12, 0.3, 0); }
  if (e === 2) sh(p, 15, 4, 1, 12, 0.18);
}
const WALL_ALONE = 1 + 2; // open all round: what the palette shows

// ---------------------------------------------------------------- pit / void / ice
/** m: 1 north open, 2 west open, 4 east open, 8 south open. */
function paintPit(p: Pix, t: DT, m: number): void {
  p.fill(BLACK);
  p.speckle('#17121f', 0.07, 43);
  const B = '#07050a';
  if (m & 1) {
    // the far wall of the hole, lit at the lip and falling into the dark
    const mortar = mix(t.wd, B, 0.3);
    for (let x = 0; x < 16; x++) {
      p.px(x, 0, mix(t.wl, t.w, 0.35));
      for (let y = 1; y <= 3; y++) p.px(x, y, x % 8 === 5 ? mortar : mix(t.w, B, 0.22 + y * 0.06));
      p.px(x, 4, mortar);
      for (let y = 5; y <= 7; y++) p.px(x, y, x % 8 === 1 ? mix(mortar, B, 0.4) : mix(t.w, B, 0.5 + (y - 5) * 0.1));
      p.px(x, 8, mix(t.wd, B, 0.6));
      if ((x + 1) % 2) p.px(x, 9, mix(t.w, B, 0.82));
      if (x % 4 === 2) p.px(x, 10, mix(t.w, B, 0.88));
    }
  }
  if (m & 2) for (let y = 0; y < 16; y++) { const k = 0.45 + y * 0.03; p.px(0, y, mix(t.w, B, Math.min(0.9, k))); if (y % 2 === 0 && y < 12) p.px(1, y, mix(t.w, B, Math.min(0.92, k + 0.3))); }
  if (m & 4) for (let y = 0; y < 16; y++) p.px(15, y, mix(t.w, B, Math.min(0.92, 0.62 + y * 0.025)));
  if (m & 1) { if (m & 2) p.px(0, 0, mix(t.wl, t.w, 0.35)); }
  if (m & 8) { p.rect(0, 15, 16, 1, mix(t.fd, B, 0.35)); p.rect(0, 14, 16, 1, B); }
}
function paintVoid(p: Pix, v: number, nOpen: number, f: number): void {
  p.fill('#0a0711');
  // slow nebula drift
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const n = Math.sin((x + v * 5) * 0.39 + Math.sin((y + v * 3) * 0.39) * 1.6) + Math.cos((y - v * 4) * 0.39 * 2 + f * 0.5);
    if (n > 1.45 && (x + y) % 2 === 0) p.px(x, y, '#150e26'); else if (n < -1.7 && (x + y) % 2) p.px(x, y, '#0d111b');
  }
  for (let i = 0; i < 2 + (v & 1); i++) {
    const x = Math.floor(hash(i, v, 301) * 16), y = Math.floor(hash(i, v, 302) * 16), k = hash(i, v, 303);
    const lit = i % 2 === f;
    if (k < 0.3) { p.px(x, y, lit ? '#eef4f6' : '#8f98b8'); if (lit) { p.px(x - 1, y, '#443a66'); p.px(x + 1, y, '#443a66'); p.px(x, y - 1, '#443a66'); p.px(x, y + 1, '#443a66'); } }
    else if (k < 0.65) p.px(x, y, lit ? '#9a7ac0' : '#4f3a70');
    else p.px(x, y, lit ? '#65b7bc' : '#2f5a66');
  }
  if (nOpen) {
    // crumbling underside of the land above
    for (let x = 0; x < 16; x++) {
      const d = 3 + Math.floor(hash(x >> 1, v, 304) * 4) + (hash(x, v, 305) < 0.3 ? 1 : 0);
      for (let y = 0; y < d; y++) p.px(x, y, y === 0 ? '#5a4272' : y < d - 2 ? mix('#3d2a52', '#241733', y / 6) : y === d - 1 ? '#150d1f' : '#241733');
      if (hash(x, v, 306) < 0.12) p.px(x, d, '#150d1f');
    }
    p.px(3 + v * 3, 2, TEALD); p.px(4 + v * 3, 3, f ? TEAL : TEALD);
  }
}
/** Smooth ice on a pattern of 32 x 32 px (v = odd column + 2 x odd row): mostly plain, two long reflections. */
function paintIce(p: Pix, v: number): void {
  p.fill('#c9e6ef');
  const ox = (v & 1) * 16, oy = (v >> 1) * 16;
  const px = (x: number, y: number, c: string): void => { const X = (((x - ox) % 32) + 32) % 32, Y = (((y - oy) % 32) + 32) % 32; if (X < 16 && Y < 16) p.px(X, Y, c); };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = Math.sin((x + y) * (Math.PI / 16) + Math.sin(y * (Math.PI / 16)) * 1.2);
    if (s > 0.93) px(x, y, '#d2ebf3');
  }
  for (const [x, y, n] of [[3, 19, 12], [6, 20, 6], [21, 29, 6]] as const) for (let i = 0; i < n; i++) { px(x + i, y - i, i === 0 || i === n - 1 ? '#e6f6fa' : '#ffffff'); if (n > 7 && i > 1 && i < n - 2) px(x + i + 1, y - i, '#e6f6fa'); }
}

// ---------------------------------------------------------------- decoration: floor overlays and props
const DECOR: Record<string, TP> = {};
const ST = '#99958b', STD = '#6f6b64', STL = '#c9c2ae', STDD = '#41434a';
const WOOD = '#a67c52', WOODD = '#6b4a2f', WOODL = '#cfa474';
const BONE = '#e6dfc8', BONED = '#a89f8a';
/** Soft contact shadow under a prop (down-right). */
function drop(p: Pix, x: number, y: number, w: number): void {
  p.rect(x, y, w, 1, DK2);
  p.rect(x + 1, y + 1, w - 1, 1, DK3);
}
const prop = (fn: TP, shadow?: [number, number, number]): TP => (p, f) => {
  fn(p, f);
  p.outline();
  if (shadow) { const q = new Pix(16, 16); drop(q, shadow[0], shadow[1], shadow[2]); for (let i = 0; i < 256; i++) if (q.d[i] && !p.d[i]) p.d[i] = q.d[i]!; }
};

DECOR.floor_crack = (p) => { crack(p, [[2, 3], [5, 5], [6, 8], [10, 9], [11, 12], [14, 13]], DK, LT); p.line(6, 8, 4, 11, DK); p.px(3, 12, DK2); p.px(10, 8, DK2); };
DECOR.floor_crack2 = (p) => { crack(p, [[13, 2], [11, 5], [12, 7], [8, 9]], DK, LT); crack(p, [[8, 9], [6, 13]], DK); crack(p, [[8, 9], [4, 8]], DK2); p.px(7, 9, DK); p.px(8, 10, DK); };
DECOR.floor_rubble = (p) => {
  for (const [x, y, w, h] of [[2, 9, 4, 3], [7, 11, 3, 2], [10, 7, 4, 3], [6, 5, 2, 2], [12, 12, 2, 2]] as const) {
    p.rect(x, y, w, h, ST); p.rect(x, y, w, 1, STL); p.rect(x, y + h - 1, w, 1, STD); p.px(x + w - 1, y, STD);
    p.rect(x + 1, y + h, w, 1, DK2);
  }
  p.px(4, 14, STD); p.px(9, 4, ST); p.px(14, 5, STD); p.px(1, 7, ST);
};
DECOR.floor_moss = (p) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 6.5, (y - 8) / 5) + (hash(x, y, 401) - 0.5) * 0.7;
    if (d < 0.75) p.px(x, y, hash(x, y, 402) < 0.25 ? MOSSL : hash(x, y, 403) < 0.3 ? MOSSD : MOSS);
    else if (d < 1 && (x + y) % 2 === 0) p.px(x, y, MOSSD);
  }
  p.px(5, 6, '#c2d98a'); p.px(10, 9, '#c2d98a');
};
DECOR.floor_grate = (p) => {
  p.rect(2, 2, 12, 12, IROND); p.rect(2, 2, 12, 1, IRONL); p.rect(2, 2, 1, 12, IRON); p.rect(13, 2, 1, 12, '#1a1822'); p.rect(2, 13, 12, 1, '#1a1822');
  p.rect(3, 3, 10, 10, '#0c0a11');
  for (let x = 4; x < 13; x += 3) { p.rect(x, 3, 1, 10, IRON); p.px(x, 3, IRONL); }
  for (let y = 5; y < 13; y += 4) { p.rect(3, y, 10, 1, IRON); p.rect(3, y + 1, 10, 1, IROND); }
  p.px(2, 2, '#d8d4e4'); p.px(13, 13, K);
};
DECOR.floor_rune = (p, f) => {
  // An old carving worn into the floor, not a device: cut lines with a chamfer, a little teal inlay left in the
  // grooves, and only a slow faint glint. (It must never read as a pad, switch or warp: no arrow, no glow.)
  const cut = 'rgba(22,17,32,0.50)', lip = 'rgba(255,255,255,0.20)', inlay = f ? 'rgba(143,224,224,0.62)' : 'rgba(101,183,188,0.46)';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const r = Math.hypot(x - 7.5, y - 7.5);
    if (r >= 5.6 && r < 6.6) p.px(x, y, cut);
    else if (r >= 6.6 && r < 7.4 && x + y > 15) p.px(x, y, lip);
  }
  // a four-pointed knot inside the ring
  p.line(7, 3, 4, 7, cut); p.line(8, 3, 11, 7, cut); p.line(4, 8, 7, 12, cut); p.line(11, 8, 8, 12, cut);
  p.rect(7, 6, 2, 4, cut); p.rect(6, 7, 4, 2, cut);
  p.px(8, 4, lip); p.px(12, 8, lip); p.px(8, 13, lip); p.px(5, 9, lip);
  for (const [x, y] of [[7, 7], [8, 8], [7, 3], [4, 8], [11, 7], [8, 12]] as const) p.px(x, y, inlay);
  // the ring is broken where the stone has worn away
  p.px(2, 6, null); p.px(2, 7, null); p.px(12, 12, null); p.px(11, 13, null);
};
DECOR.floor_drain = (p) => {
  p.ell(8, 8, 4.5, 4.5, IROND); p.ell(8, 8, 3.5, 3.5, '#0c0a11');
  p.rect(5, 6, 6, 1, IRON); p.rect(5, 9, 6, 1, IRON); p.rect(7, 4, 1, 8, IRON); p.px(5, 6, IRONL); p.px(7, 4, IRONL);
  p.px(4, 5, IRONL); p.px(5, 4, IRONL); p.px(12, 11, K); p.px(11, 12, K);
  p.rect(6, 13, 5, 1, DK3);
};
DECOR.puddle = (p) => {
  const w = 'rgba(58,124,176,0.74)', wl = 'rgba(214,240,250,0.9)', wd = 'rgba(30,60,110,0.6)';
  p.ell(7.5, 9, 6, 3.6, w); p.ell(11, 6.5, 2.6, 1.6, w);
  for (let x = 2; x < 14; x++) if (p.get(x, 12) === w) p.px(x, 12, wd);
  p.px(12, 8, wd); p.rect(4, 8, 4, 1, wl); p.px(5, 7, wl); p.px(10, 6, wl); p.px(9, 10, wl);
};
DECOR.root_floor = (p) => {
  crack(p, [[0, 4], [4, 5], [7, 8], [12, 9], [15, 12]], ROOT); crack(p, [[0, 5], [4, 6], [7, 9], [12, 10], [15, 13]], '#4a3220');
  crack(p, [[7, 8], [8, 4], [11, 2]], ROOT); crack(p, [[4, 6], [3, 10], [5, 14]], ROOT);
  p.px(4, 5, ROOTL); p.px(8, 5, ROOTL); p.px(12, 9, ROOTL); p.px(3, 10, ROOTL); p.px(12, 2, ROOT); p.px(6, 15, '#4a3220');
  p.px(8, 10, DK2); p.px(13, 11, DK2);
};
DECOR.vine_floor = (p) => {
  crack(p, [[1, 14], [4, 11], [7, 11], [9, 7], [13, 5], [15, 2]], MOSSD);
  for (const [x, y] of [[3, 12], [6, 10], [8, 8], [11, 6], [14, 3], [5, 12], [10, 5]] as const) { p.px(x, y - 1, MOSS); p.px(x + 1, y - 1, MOSSL); p.px(x, y - 2, MOSSL); }
  p.px(9, 9, MOSS); p.px(12, 7, MOSS); p.px(2, 15, MOSSD);
};
DECOR.bone_pile_small = prop((p) => {
  p.line(3, 12, 9, 9, BONE); p.px(2, 12, BONE); p.px(3, 13, BONE); p.px(10, 8, BONE); p.px(10, 10, BONE);
  p.line(6, 13, 12, 12, BONED); p.px(13, 11, BONE); p.px(13, 13, BONE);
  p.rect(9, 5, 4, 3, BONE); p.rect(10, 8, 2, 1, BONED); p.px(10, 6, K); p.px(12, 6, K); p.px(9, 5, '#fffbe8');
}, [4, 14, 9]);
// 2x2 mosaic medallion
function mosaic(qx: number, qy: number): TP {
  return (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const gx = x + qx * 16, gy = y + qy * 16;
      const dx = gx - 15.5, dy = gy - 15.5, r = Math.hypot(dx, dy);
      if (r > 14.6) continue;
      const a = Math.atan2(dy, dx);
      const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16);
      let c: string;
      if (r > 13.4) c = '#4a4658';
      else if (r > 11.2) c = seg % 2 ? '#c4693e' : '#f4e3a8';
      else if (r > 10.2) c = '#4a4658';
      else if (r > 6.4) c = (seg + (r > 8.3 ? 1 : 0)) % 2 ? '#2fa39f' : '#e4f2ee';
      else if (r > 5.4) c = '#4a4658';
      else if (r > 2.2) c = Math.abs(dx) < 1.2 || Math.abs(dy) < 1.2 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.9 ? '#f4e3a8' : '#74538e';
      else c = '#f9d77a';
      if (c !== '#4a4658' && hash(gx, gy, 411) < 0.1) c = darken(c, 0.15);
      p.px(x, y, c);
    }
  };
}
DECOR.floor_mosaic_nw = mosaic(0, 0);
DECOR.floor_mosaic_ne = mosaic(1, 0);
DECOR.floor_mosaic_sw = mosaic(0, 1);
DECOR.floor_mosaic_se = mosaic(1, 1);
// minecart tracks: two rails over timber ties
const RAIL = '#9a96a8', RAILL = '#d8d4e4', RAILD = '#3d3a48', TIE = '#7a5a3a', TIED = '#4a3424';
function trackStraight(p: Pix): void {
  for (const x of [1, 6, 11]) { p.rect(x, 2, 3, 12, TIE); p.rect(x, 2, 3, 1, '#9a7650'); p.rect(x + 2, 3, 1, 11, TIED); p.rect(x + 1, 14, 3, 1, DK2); }
  for (const y of [3, 10]) { p.rect(0, y, 16, 1, RAILL); p.rect(0, y + 1, 16, 1, RAIL); p.rect(0, y + 2, 16, 1, RAILD); }
}
DECOR.minecart_track_h = trackStraight;
DECOR.minecart_track_v = (p) => { const q = new Pix(16, 16); trackStraight(q); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(y, x)); };
function trackCurve(cx: number, cy: number): TP {
  return (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = Math.abs(x + 0.5 - cx), dy = Math.abs(y + 0.5 - cy), r = Math.hypot(dx, dy);
      if (r < 2.6 || r > 14.4) continue;
      const a = Math.atan2(dy, dx);
      for (let i = 0; i < 3; i++) {
        const d = (a - ((i + 0.5) / 3) * (Math.PI / 2)) * r;
        if (Math.abs(d) < 1.5) p.px(x, y, d > 0.5 ? TIED : d < -0.5 ? '#9a7650' : TIE);
      }
    }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      for (const r0 of [3, 10]) { const d = r - r0; if (d >= 0 && d < 3) p.px(x, y, d < 1 ? (cy ? RAILD : RAILL) : d < 2 ? RAIL : cy ? RAILL : RAILD); }
    }
  };
}
DECOR.minecart_track_ne = trackCurve(16, 0);
DECOR.minecart_track_nw = trackCurve(0, 0);
DECOR.minecart_track_se = trackCurve(16, 16);
DECOR.minecart_track_sw = trackCurve(0, 16);
DECOR.candle_cluster = prop((p, f) => {
  const wax = '#efe6cc', waxd = '#b8ad90';
  for (const [x, y, h, i] of [[4, 8, 6, 0], [8, 5, 9, 1], [11, 9, 5, 2]] as const) {
    p.rect(x, y, 2, h, wax); p.rect(x + 1, y, 1, h, waxd); p.px(x, y, '#fffbe8');
    const up = (f + i) % 2;
    p.px(x, y - 2, '#f1a64e'); p.px(x, y - 3 - up, '#f9d77a'); if (up) p.px(x, y - 3, '#fff2b8'); p.px(x + 1, y - 2, up ? '#f9d77a' : '#c4693e');
  }
  p.rect(3, 14, 11, 1, waxd); p.px(6, 13, wax); p.px(10, 13, wax);
}, [5, 15, 10]);
// a stand of pale wood with a wide book lying open on it
DECOR.choir_book = prop((p) => {
  p.rect(6, 9, 4, 5, '#7a5a86'); p.rect(6, 9, 1, 5, '#a583bd'); p.rect(9, 9, 1, 5, '#4a3360'); p.rect(4, 14, 8, 1, '#4a3360'); p.rect(4, 13, 8, 1, '#7a5a86');
  p.rect(1, 3, 14, 7, '#5a3c26'); p.rect(2, 3, 6, 6, '#fbf4dc'); p.rect(8, 3, 6, 6, '#efe2c0'); p.rect(7, 3, 1, 6, '#c9b78e'); p.rect(8, 3, 1, 6, '#d8c8a0');
  for (const y of [4, 6]) { p.rect(3, y, 3, 1, '#7d6a9a'); p.rect(10, y, 3, 1, '#7d6a9a'); }
  for (const [x, y] of [[3, 5], [5, 7], [10, 7], [12, 5]] as const) p.px(x, y, K);
}, [4, 14, 9]);
// a low stone bench, its seat scratched
DECOR.choir_bench = prop((p) => {
  p.rect(1, 6, 14, 4, STL); p.rect(1, 6, 14, 1, '#f4f0f8'); p.rect(1, 9, 14, 1, STD); p.rect(1, 10, 14, 1, STDD);
  for (const x of [2, 11]) { p.rect(x, 11, 3, 4, ST); p.rect(x + 2, 11, 1, 4, STDD); }
  for (const x of [4, 6, 9, 11]) p.rect(x, 7, 1, 2, STDD);
  p.px(5, 8, STDD); p.px(8, 7, STDD); p.px(10, 8, STDD);
}, [2, 14, 13]);
DECOR.magma_vent = (p, f) => {
  p.ell(8, 8.5, 6, 4.6, '#2b2630'); p.ell(8, 8.5, 4.6, 3.3, '#17141b');
  p.ell(8, 8.6, 3.4, 2.2, f ? MAG : MAGD); p.ell(8, 8.6, 1.8, 1.1, f ? MAGL : MAG);
  for (const [x, y] of [[2, 6], [13, 6], [3, 12], [12, 12], [8, 3]] as const) { p.px(x, y, '#4d4553'); p.px(x, y + 1, '#17141b'); }
  p.px(7, 5, '#685f70'); p.px(5, 6, '#685f70'); p.px(11, 12, K);
  if (f) { p.px(8, 5, 'rgba(249,215,122,0.5)'); p.px(6, 3, 'rgba(241,166,78,0.35)'); } else p.px(10, 4, 'rgba(241,166,78,0.35)');
};
DECOR.rift_shard = (p, f) => {
  const q = new Pix(16, 16);
  const y = f ? 1 : 0;
  q.poly([8, 1 + y, 11, 6 + y, 9, 12 + y, 6, 12 + y, 5, 6 + y], '#8a66a8');
  q.poly([8, 1 + y, 8, 12 + y, 6, 12 + y, 5, 6 + y], '#c08fe0');
  q.line(8, 2 + y, 8, 11 + y, f ? TEALL : TEAL); q.px(6, 6 + y, '#f0dcff'); q.px(7, 4 + y, '#f0dcff'); q.px(10, 7 + y, '#5a3f78');
  q.outline('#2a1838');
  for (let i = 0; i < 256; i++) if (q.d[i]) p.d[i] = q.d[i]!;
  p.rect(5, 14, 6, 1, DK2); p.rect(6, 15, 4, 1, DK3);
  p.px(f ? 12 : 3, f ? 4 : 9, TEAL); p.px(f ? 3 : 12, f ? 3 : 11, '#c08fe0');
};
DECOR.urn = prop((p) => {
  p.ball(8, 9.5, 4.2, 4.4, '#b0714a', '#74432f', '#dda076'); p.rect(6, 3, 5, 2, '#b0714a'); p.rect(6, 3, 5, 1, '#dda076'); p.rect(7, 4, 3, 1, K); p.rect(6, 5, 4, 1, '#74432f');
  p.rect(4, 8, 8, 1, '#3f6a8a'); p.px(5, 9, '#f1d69b'); p.px(7, 9, '#f1d69b'); p.px(9, 9, '#f1d69b'); p.px(11, 9, '#f1d69b');
  p.rect(6, 14, 5, 1, '#74432f');
}, [6, 15, 8]);
DECOR.brazier_cold = prop((p) => {
  // Knocked over and long dead, so it is never taken for a torch that could be lit: the bowl lies on its side,
  // one leg in the air, cold ash spilled across the floor.
  p.rect(8, 12, 6, 2, '#3d3944'); p.rect(9, 11, 4, 1, '#5a5560'); p.px(13, 13, '#2a2630'); p.px(10, 12, '#7a7684'); p.px(12, 11, '#2a2630'); p.px(14, 13, '#5a5560');
  p.rect(2, 6, 5, 8, IRON); p.rect(2, 6, 5, 1, IRONL); p.rect(2, 6, 1, 8, IRONL); p.rect(6, 7, 1, 7, IROND); p.rect(3, 13, 4, 1, IROND);
  p.rect(7, 7, 1, 6, '#17141c'); p.rect(4, 8, 2, 4, IROND);
  p.rect(1, 9, 1, 2, IRON); p.line(1, 9, 0, 5, IRON); p.px(0, 5, IRONL);
  p.line(3, 5, 5, 2, IRON); p.px(5, 2, IRONL); p.px(6, 3, IROND);
}, [1, 15, 14]);
DECOR.crate_mine = prop((p) => {
  p.rect(2, 6, 12, 8, WOOD); p.rect(2, 6, 12, 1, WOODL); p.rect(2, 13, 12, 1, WOODD); p.rect(2, 6, 1, 8, WOODL); p.rect(13, 6, 1, 8, WOODD);
  p.rect(2, 9, 12, 1, WOODD); p.rect(7, 7, 1, 7, WOODD); p.rect(3, 10, 4, 1, mix(WOOD, WOODL, 0.4));
  // ore heaped on top
  for (const [x, y, w] of [[3, 4, 3], [6, 3, 4], [10, 4, 3]] as const) { p.rect(x, y, w, 2, '#6b6672'); p.rect(x, y, w, 1, '#9a94a2'); }
  p.px(7, 3, '#f9d77a'); p.px(8, 4, '#f1a64e'); p.px(4, 4, '#f1a64e'); p.px(11, 5, '#f9d77a');
}, [3, 15, 12]);
DECOR.stalagmite = prop((p) => {
  const b = '#7a7068', d = '#4a423d', l = '#a89e92';
  p.poly([8, 1, 11, 9, 12, 14, 4, 14, 6, 8], b); p.poly([8, 1, 11, 9, 12, 14, 9, 14], d); p.line(7, 3, 5, 12, l);
  p.poly([3, 8, 5, 12, 5, 15, 1, 15], b); p.px(3, 9, l); p.px(4, 14, d);
  p.poly([13, 10, 15, 15, 11, 15], d); p.px(13, 11, b);
  p.px(8, 1, l); p.px(8, 6, d); p.px(9, 10, mix(b, d, 0.5));
}, [3, 15, 12]);
DECOR.ice_pillar = prop((p) => {
  const b = '#9cc6e0', d = '#5d8ab8', l = '#e8f6fb';
  p.poly([6, 1, 11, 2, 12, 13, 4, 13], b); p.poly([9, 2, 11, 2, 12, 13, 9, 13], d); p.poly([6, 1, 8, 1, 6, 13, 4, 13], l);
  p.line(8, 3, 7, 11, '#ffffff'); p.px(10, 5, b); p.px(10, 9, b);
  p.rect(3, 13, 10, 2, b); p.rect(3, 13, 10, 1, l); p.rect(9, 14, 4, 1, d);
  p.px(6, 0, '#ffffff'); p.px(5, 6, '#ffffff');
}, [4, 15, 10]);
DECOR.sarcophagus = prop((p) => {
  p.rect(3, 1, 10, 13, ST); p.rect(3, 1, 10, 1, STL); p.rect(3, 1, 1, 13, STL); p.rect(12, 2, 1, 12, STD); p.rect(3, 14, 10, 1, STDD);
  p.rect(5, 3, 6, 9, mix(ST, STL, 0.4)); p.rect(5, 11, 6, 1, STD); p.rect(10, 3, 1, 9, STD);
  p.rect(7, 4, 2, 7, STD); p.rect(6, 6, 4, 2, STD); p.px(7, 4, STDD); p.px(6, 6, STDD);
  p.px(4, 13, STD); p.px(11, 13, STDD);
}, [4, 15, 10]);
DECOR.broken_pillar = prop((p) => {
  p.rect(3, 12, 10, 2, ST); p.rect(3, 12, 10, 1, STL); p.rect(3, 14, 10, 1, STDD);
  p.poly([5, 6, 7, 8, 9, 5, 11, 7, 11, 12, 5, 12], ST); p.rect(5, 7, 1, 5, STL); p.rect(9, 7, 2, 5, STD); p.px(7, 9, '#a8a499'); p.rect(7, 10, 1, 2, '#a8a499');
  p.px(9, 5, STL); p.px(5, 6, STL);
  p.rect(13, 13, 2, 2, ST); p.px(13, 13, STL); p.rect(0, 14, 2, 1, STD);
}, [4, 15, 11]);
DECOR.pillar_base = prop((p) => {
  p.rect(5, 0, 6, 12, ST); p.rect(5, 0, 1, 12, STL); p.rect(9, 0, 2, 12, STD); p.rect(7, 0, 1, 12, '#a8a499');
  p.rect(3, 11, 10, 1, STL); p.rect(3, 12, 10, 2, ST); p.rect(11, 12, 2, 2, STD); p.rect(2, 14, 12, 1, STD); p.rect(2, 13, 1, 1, ST); p.rect(13, 13, 1, 1, STD);
}, [3, 15, 12]);
DECOR.pillar_top = prop((p) => {
  p.rect(2, 3, 12, 2, STL); p.rect(2, 5, 12, 1, ST); p.rect(12, 3, 2, 3, STD); p.rect(3, 6, 10, 2, ST); p.rect(3, 7, 10, 1, STD); p.px(3, 6, STL);
  p.rect(5, 8, 6, 8, ST); p.rect(5, 8, 1, 8, STL); p.rect(9, 8, 2, 8, STD); p.rect(7, 8, 1, 8, '#a8a499'); p.rect(5, 8, 6, 1, STDD);
  p.rect(2, 2, 12, 1, '#e6dcc4');
});
function web(flip: boolean): TP {
  return (p) => {
    const c = 'rgba(244,242,232,0.9)', c2 = 'rgba(244,242,232,0.5)';
    // four threads fanning out of the corner, sagging strands strung between them
    const ang = [0.1, 0.52, 1.05, 1.47], len = [14, 15, 15, 14];
    const at = (k: number, r: number): [number, number] => [Math.round(Math.cos(ang[k]!) * r), Math.round(Math.sin(ang[k]!) * r)];
    for (const r of [5, 9, 13]) for (let k = 0; k < 3; k++) {
      const a = at(k, Math.min(r, len[k]!)), b = at(k + 1, Math.min(r, len[k + 1]!));
      const mx = Math.round((a[0] + b[0]) / 2 - Math.cos((ang[k]! + ang[k + 1]!) / 2) * 1.3), my = Math.round((a[1] + b[1]) / 2 - Math.sin((ang[k]! + ang[k + 1]!) / 2) * 1.3);
      p.line(a[0], a[1], mx, my, c2); p.line(mx, my, b[0], b[1], c2);
    }
    for (let k = 0; k < 4; k++) { const e = at(k, len[k]!); p.line(0, 0, e[0], e[1], c); }
    p.px(0, 0, c); p.px(1, 0, c); p.px(0, 1, c);
    p.px(6, 6, '#2a2531'); p.px(7, 6, '#2a2531'); p.px(6, 7, '#2a2531'); p.px(5, 5, '#4a4452');
    if (flip) p.mirror();
  };
}
DECOR.cobweb_corner = web(false);
DECOR.cobweb_corner_r = web(true);
DECOR.chain_hang = (p) => {
  for (let y = 0; y < 11; y += 3) { p.rect(7, y, 2, 2, IRON); p.px(7, y, IRONL); p.px(8, y + 1, IROND); p.px(7 + ((y / 3) % 2), y + 2, IROND); }
  p.rect(6, 11, 4, 1, IRON); p.px(6, 11, IRONL); p.rect(9, 12, 1, 3, IRON); p.rect(6, 14, 3, 1, IROND); p.px(6, 13, IRON);
  p.outline();
};

DECOR.floor_frost = (p) => {
  const c = 'rgba(255,255,255,0.9)', c2 = 'rgba(225,242,250,0.6)', c3 = 'rgba(225,242,250,0.3)';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 7, (y - 8) / 5.5) + (hash(x, y, 431) - 0.5) * 0.5;
    if (d < 0.6 && (x + y) % 2 === 0) p.px(x, y, c3); else if (d < 0.95 && hash(x, y, 432) < 0.18) p.px(x, y, c3);
  }
  const star = (x: number, y: number, r: number): void => { p.line(x - r, y, x + r, y, c2); p.line(x, y - r, x, y + r, c2); if (r > 1) { p.px(x - 1, y - 1, c2); p.px(x + 1, y + 1, c2); p.px(x + 1, y - 1, c2); p.px(x - 1, y + 1, c2); } p.px(x, y, c); };
  star(5, 6, 2); star(11, 10, 2); star(10, 4, 1); star(4, 12, 1); p.px(13, 6, c); p.px(7, 9, c);
};
DECOR.floor_scorch = (p) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 6.5, (y - 8) / 5) + (hash(x, y, 441) - 0.5) * 0.45;
    if (d < 0.45) p.px(x, y, DK); else if (d < 0.75) p.px(x, y, (x + y) % 2 ? DK : DK2); else if (d < 1 && (x + y) % 2 === 0) p.px(x, y, DK3);
  }
  for (const [x, y] of [[6, 7], [9, 9], [8, 6], [5, 10]] as const) p.px(x, y, '#5a5560');
  p.px(7, 8, MAGD); p.px(10, 7, '#7a3a2a'); p.px(2, 4, DK2); p.px(13, 12, DK2); p.px(13, 4, DK3);
};
DECOR.floor_sand_drift = (p) => {
  const s = '#e6c688', sl = '#f6e3b0', sd = '#c0965a';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 7, (y - 10) / 4) + (hash(x >> 1, 0, 451) - 0.5) * 0.3;
    if (d < 1 && y >= 6) p.px(x, y, d > 0.8 && y > 10 ? sd : y < 9 && d > 0.55 ? sl : s);
  }
  p.line(3, 10, 7, 9, sl); p.line(8, 11, 12, 10, sl); p.line(5, 12, 9, 12, sd); p.px(11, 8, sd);
  p.px(1, 13, s); p.px(14, 12, s); p.px(13, 14, sd); p.px(2, 7, s); p.rect(3, 14, 10, 1, DK3);
};
DECOR.floor_leaves = (p) => {
  const leaf = (x: number, y: number, c: string, l: string, d: string, k: number): void => {
    const sx = k ? -1 : 1, ox = k ? x + 3 : x;
    p.px(ox + 2 * sx, y + 3, DK2); p.px(ox + 3 * sx, y + 2, DK3);
    p.px(ox, y, l); p.px(ox + sx, y, c); p.px(ox, y + 1, c); p.px(ox + sx, y + 1, c); p.px(ox + 2 * sx, y + 1, c); p.px(ox + sx, y + 2, d); p.px(ox + 2 * sx, y + 2, d); p.px(ox + 3 * sx, y + 3, d);
  };
  leaf(1, 2, MOSS, MOSSL, MOSSD, 0); leaf(9, 1, '#c4893e', '#e0aa5a', '#8a5a2a', 1); leaf(11, 7, MOSSL, '#c2d98a', MOSS, 0); leaf(4, 8, '#d9b45a', '#f1d58a', '#a67c32', 1); leaf(8, 12, MOSS, MOSSL, MOSSD, 1); leaf(0, 12, '#c4893e', '#e0aa5a', '#8a5a2a', 0);
};
DECOR.mushroom_glow = (p, f) => {
  const q = new Pix(16, 16);
  // Toadstools, seen to grow: a stem as tall as the cap is wide, a round dull cap with pale spots, gills that glow a little.
  const cap = mix(TEALD, '#5a5a4e', 0.35), capl = mix(TEAL, '#8a8468', 0.4), gill = f ? mix(TEALL, TEAL, 0.5) : TEAL;
  for (const [x, y, w, s] of [[1, 5, 7, 6], [9, 8, 5, 4]] as const) {
    const m = x + (w >> 1);
    q.rect(m - 1, y + 3, 2, s, '#cfc6a6'); q.rect(m, y + 3, 1, s, '#9c927a'); q.px(m - 2, y + 2 + s, '#9c927a');
    q.rect(x + 1, y - 1, w - 2, 1, capl); q.rect(x, y, w, 2, cap); q.rect(x + 1, y, w - 3, 1, capl); q.rect(x + 1, y + 2, w - 2, 1, gill);
    q.px(x + 2, y, '#d8d2b4'); q.px(x + w - 2, y + 1, '#d8d2b4');
  }
  q.outline('#1b2a33');
  for (let i = 0; i < 256; i++) if (q.d[i]) p.d[i] = q.d[i]!;
  p.rect(4, 14, 9, 1, DK3);
};
DECOR.ore_pile = prop((p) => {
  const b = '#6b6672', d = '#3d3944', l = '#a39cab';
  p.ball(5, 11.5, 4, 3, b, d, l); p.ball(11, 11.5, 4, 3, b, d, l); p.ball(8, 7.5, 4.2, 3.4, b, d, l); p.ball(8, 12.5, 3, 2, mix(b, l, 0.3), d, l);
  for (const [x, y] of [[6, 6], [10, 8], [4, 11], [12, 11], [8, 12]] as const) { p.px(x, y, '#f9d77a'); p.px(x + 1, y, '#f1a64e'); p.px(x, y + 1, '#b9772c'); }
  p.px(6, 5, '#fff2b8');
}, [2, 15, 13]);
DECOR.lantern_hang = (p, f) => {
  const q = new Pix(16, 16);
  for (let y = 0; y < 5; y += 2) { q.px(7, y, IRONL); q.px(8, y + 1, IRON); }
  q.rect(6, 5, 4, 1, IRON); q.rect(5, 6, 6, 1, IRONL); q.rect(5, 7, 6, 5, f ? '#f9d77a' : '#f1a64e'); q.rect(7, 8, 2, 3, f ? '#fff2b8' : '#f9d77a'); q.px(7, 8, '#ffffff');
  q.rect(5, 7, 1, 5, IROND); q.rect(10, 7, 1, 5, IROND); q.rect(5, 12, 6, 1, IRON); q.rect(7, 13, 2, 1, IROND);
  q.outline();
  const g = f ? 'rgba(249,215,122,0.30)' : 'rgba(249,215,122,0.18)';
  for (let y = 3; y < 16; y++) for (let x = 1; x < 15; x++) { const r = Math.hypot(x - 7.5, y - 9.5); if (r < (f ? 6.6 : 5.8) && (x + y) % 2 === 0 && !q.get(x, y)) p.px(x, y, g); }
  for (let i = 0; i < 256; i++) if (q.d[i]) p.d[i] = q.d[i]!;
};

// ---------------------------------------------------------------- decoration: things mounted on walls
/** Painted over a theme wall; `face` says whether the cell shows a front face (rows 4..14) or only a top. */
type WallDecor = (p: Pix, f: number, face: boolean, t: DT) => void;
const WALL_DECOR: Record<string, WallDecor> = {
  wall_torch_bracket(p, _f, face) {
    if (!face) return;
    p.rect(6, 9, 4, 1, IRONL); p.rect(6, 10, 4, 2, IRON); p.rect(9, 10, 1, 2, IROND); p.rect(7, 12, 2, 2, IROND); p.px(7, 12, IRON);
    p.rect(5, 9, 1, 3, K); p.rect(10, 9, 1, 3, K); p.rect(6, 14, 4, 1, DK2);
    p.rect(7, 5, 2, 4, WOODD); p.px(7, 5, '#2a2531'); p.px(8, 5, '#3d3944'); p.px(7, 6, WOOD); p.px(8, 4, '#5a5560');
  },
  wall_banner(p, _f, face, t) {
    if (!face) return;
    const c = t.a.toLowerCase() === '#ffffff' ? '#3f6a8a' : t.a, d = darken(c, 0.35), l = lighten(c, 0.35);
    p.rect(3, 4, 10, 1, BRONZEL); p.px(2, 4, BRONZE); p.px(13, 4, BRONZE); p.rect(3, 5, 10, 1, BRONZED);
    p.rect(4, 5, 8, 8, c); p.rect(4, 5, 1, 8, l); p.rect(11, 5, 1, 8, d); p.rect(4, 5, 8, 1, d);
    p.poly([4, 13, 8, 13, 6, 15], c); p.poly([8, 13, 12, 13, 10, 15], c); p.px(11, 13, d); p.px(10, 14, d);
    diamond(p, 7, 8, 2, '#f4e3a8'); p.px(7, 8, d); p.px(8, 8, '#f4e3a8'); p.px(8, 9, '#c9b877');
    p.rect(3, 5, 1, 9, K); p.rect(12, 5, 1, 9, K);
  },
  wall_crack(p, _f, face, t) {
    const c = darken(t.wd, 0.25);
    if (face) { crack(p, [[6, 4], [8, 7], [6, 9], [9, 12], [8, 15]], c, mix(t.w, t.wl, 0.5)); p.line(8, 7, 11, 6, c); p.line(6, 9, 3, 11, c); p.px(12, 5, c); }
    else { crack(p, [[4, 2], [7, 6], [6, 10], [10, 13]], darken(t.t, 0.5)); p.line(7, 6, 11, 5, darken(t.t, 0.5)); }
  },
  wall_roots(p, _f, face) {
    if (face) {
      for (const [x, n, k] of [[3, 8, 0], [7, 11, 1], [11, 6, 0], [13, 9, 1]] as const) for (let i = 0; i < n; i++) { const xx = x + ((i + k) % 4 === 1 ? 1 : (i + k) % 4 === 3 ? -1 : 0); p.px(xx, 3 + i, i % 3 === 0 ? ROOTL : ROOT); if (i === n - 1) p.px(xx + 1, 3 + i, '#4a3220'); }
      p.px(8, 9, ROOT); p.px(9, 10, ROOT); p.px(4, 7, MOSS); p.px(12, 5, MOSSL);
    } else { crack(p, [[2, 3], [6, 6], [9, 5], [13, 9], [15, 13]], ROOT); crack(p, [[6, 6], [5, 11], [8, 15]], ROOT); p.px(6, 6, ROOTL); p.px(13, 9, ROOTL); p.px(10, 4, MOSS); }
  },
  wall_pipe(p, f, face) {
    if (!face) { p.rect(0, 6, 16, 3, COPPERD); p.rect(0, 6, 16, 1, COPPER); for (const x of [4, 11]) p.rect(x, 5, 2, 5, COPPERD); return; }
    p.rect(0, 8, 16, 3, COPPER); p.rect(0, 8, 16, 1, COPPERL); p.rect(0, 10, 16, 1, COPPERD); p.rect(0, 11, 16, 1, DK2);
    for (const x of [2, 12]) { p.rect(x, 7, 2, 5, COPPERD); p.px(x, 7, COPPERL); p.px(x, 8, COPPER); p.px(x, 9, COPPER); }
    p.rect(7, 10, 2, 2, COPPERD); p.px(7, 12 + f, '#bfe6ee'); if (f) p.px(7, 14, 'rgba(190,230,245,0.6)');
    p.px(6, 9, '#7fae8a'); p.px(9, 9, '#7fae8a');
  },
  wall_niche(p, _f, face, t) {
    if (!face) return;
    p.rect(4, 6, 8, 8, K); p.rect(5, 5, 6, 1, K); p.rect(5, 6, 6, 8, '#15111c'); p.rect(6, 6, 4, 1, '#0c0a11');
    p.rect(4, 14, 8, 1, mix(t.w, t.wl, 0.6)); p.rect(5, 13, 6, 1, mix(t.w, t.wd, 0.3));
    // a small offering urn, of the same stone as the wall: nothing glows in here and nothing opens
    p.rect(7, 9, 3, 4, '#8a8578'); p.rect(7, 9, 1, 4, '#b5ae9c'); p.px(9, 12, '#55524a'); p.rect(7, 8, 3, 1, '#55524a');
  },
  wall_window_slit(p, f, face, t) {
    if (!face) return;
    p.rect(6, 5, 4, 9, K); p.rect(7, 4, 2, 1, K); p.rect(7, 5, 2, 8, '#2a4d74'); p.rect(7, 5, 2, 3, f ? '#9fd0e6' : '#8fc4dc'); p.px(7, 5, '#e8f8fa'); p.rect(7, 8, 2, 2, '#5a8fb8');
    p.rect(6, 14, 4, 1, mix(t.w, t.wl, 0.6));
    p.px(8, 10, '#3d6a94');
  },
  // (On its own; on a map it turns, see stirring.ts, and the wall behind it is bare.)
  wall_gear(p, f, face) { if (face) GEAR.paint(p, f); },
  wall_crystal(p, f, face) {
    const shard = (x: number, y: number, h: number, c: string, l: string, d: string): void => { for (let i = 0; i < h; i++) { const w = i < 2 ? 1 : 2; p.rect(x, y - i, w + (i > 1 && i < h - 2 ? 1 : 0), 1, c); p.px(x, y - i, l); if (i > 1 && i < h - 2) p.px(x + 2, y - i, d); } p.px(x, y - h, l); };
    if (face) {
      shard(3, 14, 6, TEAL, TEALL, TEALD); shard(7, 14, 9, '#c08fe0', '#f0dcff', '#8a66a8'); shard(11, 14, 5, TEAL, TEALL, TEALD);
      p.px(8, 7, f ? '#ffffff' : '#f0dcff'); p.px(4, 10, f ? TEALL : '#ffffff'); p.rect(3, 15, 11, 1, DK2);
    } else { shard(4, 9, 5, TEAL, TEALL, TEALD); shard(9, 12, 6, '#c08fe0', '#f0dcff', '#8a66a8'); p.px(10, 8, f ? '#ffffff' : '#f0dcff'); }
  },
  wall_moss(p, _f, face) {
    const y0 = face ? 3 : 1;
    for (let x = 0; x < 16; x++) { const n = 2 + Math.floor(hash(x >> 1, 3, 421) * (face ? 7 : 4)) + (hash(x, 4, 421) < 0.4 ? 1 : 0); for (let i = 0; i < n; i++) p.px(x, y0 + i, i === n - 1 ? MOSSD : hash(x, i, 422) < 0.3 ? MOSSL : MOSS); }
    if (face) { p.px(4, 12, MOSS); p.px(11, 13, MOSSD); p.px(6, 4, '#c2d98a'); p.px(12, 5, '#c2d98a'); }
  },
  wall_grate(p, f, face, t) {
    if (!face) return;
    p.rect(4, 7, 8, 6, K); p.rect(5, 6, 6, 1, K); p.rect(5, 7, 6, 6, '#0c0a11');
    for (const x of [6, 8, 10]) { p.rect(x, 7, 1, 6, IRON); p.px(x, 7, IRONL); }
    p.rect(4, 13, 8, 1, mix(t.w, t.wl, 0.5));
    p.rect(7, 13, 1, 2, '#8fc4dc'); p.px(7, 13 + f, '#e8f8fa'); p.px(9, 14, f ? '#8fc4dc' : '#bfe6ee');
  },
  wall_plaque(p, _f, face) {
    if (!face) return;
    p.rect(3, 6, 10, 7, STD); p.rect(3, 6, 10, 1, STL); p.rect(3, 6, 1, 7, STL); p.rect(4, 7, 8, 5, ST); p.rect(3, 13, 10, 1, K); p.rect(13, 7, 1, 6, DK2);
    for (const [x, y, w] of [[5, 8, 6], [5, 10, 4], [10, 10, 1]] as const) p.rect(x, y, w, 1, STDD);
    p.px(4, 7, '#e6dcc4');
  },
  wall_shackles(p, _f, face) {
    if (!face) return;
    for (const x of [4, 10]) {
      p.rect(x, 5, 2, 2, IRON); p.px(x, 5, IRONL); p.px(x + 1, 6, IROND); p.rect(x - 1, 5, 1, 2, K); p.rect(x + 2, 5, 1, 2, K);
      for (let y = 7; y < 11; y++) { p.px(x + (y % 2), y, y % 2 ? IRON : IRONL); p.px(x + 1 - (y % 2), y, DK2); }
      p.rect(x - 1, 11, 4, 3, IRON); p.rect(x - 1, 11, 4, 1, IRONL); p.rect(x, 12, 2, 1, K); p.px(x + 2, 13, IROND); p.rect(x - 1, 14, 4, 1, DK2);
    }
  },
  wall_ore_vein(p, _f, face, t) {
    const pts = face ? [[1, 13], [4, 10], [7, 11], [10, 8], [14, 6]] : [[2, 12], [6, 8], [9, 9], [13, 4]];
    crack(p, pts, darken(face ? t.wd : t.t, 0.3));
    for (const [x, y] of pts) { p.px(x!, y!, '#f9d77a'); p.px(x! + 1, y!, '#f1a64e'); p.px(x!, y! + 1, '#b9772c'); }
    p.px(pts[1]![0]!, pts[1]![1]! - 1, '#fff2b8'); p.px(pts[3]![0]! + 1, pts[3]![1]! - 1, '#fff2b8');
  },
  wall_skull_shelf(p, _f, face, t) {
    if (!face) return;
    p.rect(1, 6, 14, 7, K); p.rect(2, 7, 12, 5, '#15111c');
    for (const x of [2, 6, 10]) { p.rect(x + 1, 8, 3, 3, BONE); p.px(x + 1, 8, '#fffbe8'); p.px(x + 1, 9, K); p.px(x + 3, 9, K); p.px(x + 2, 11, BONED); p.px(x + 1, 11, BONED); p.px(x + 3, 10, BONED); }
    p.rect(1, 12, 14, 1, mix(t.w, t.wl, 0.6)); p.rect(1, 13, 14, 1, mix(t.w, t.wd, 0.45));
  },
  wall_icicles(p, _f, face) {
    if (!face) { for (const [x, y, w] of [[2, 3, 5], [8, 7, 6], [4, 11, 4]] as const) { p.rect(x, y, w, 1, '#e6f2f6'); p.rect(x + 1, y + 1, w, 1, '#b5d2e2'); } return; }
    p.rect(0, 3, 16, 1, '#ffffff'); p.rect(0, 4, 16, 1, '#e8f6fb');
    for (const [x, n] of [[0, 5], [2, 9], [5, 4], [7, 11], [10, 6], [12, 9], [14, 4]] as const) {
      for (let i = 0; i < n; i++) { p.px(x, 4 + i, i > n - 3 ? '#b9d9ea' : '#f4fbfd'); if (i < n >> 1) p.px(x + 1, 4 + i, '#9cc6e0'); }
      p.px(x + 2, 5, DK3);
    }
  },
  wall_magma_crack(p, f, face) {
    const c = f ? MAG : MAGD, g = f ? MAGL : MAG;
    if (face) {
      crack(p, [[8, 3], [9, 6], [6, 9], [8, 12], [7, 15]], '#1a0f12'); crack(p, [[8, 4], [9, 6], [6, 9], [8, 12], [7, 14]], c);
      p.line(9, 6, 12, 7, c); p.line(6, 9, 3, 10, MAGD); p.px(9, 6, g); p.px(6, 9, g); p.px(8, 12, g); p.px(13, 7, MAGD);
      p.px(f ? 11 : 4, f ? 4 : 6, 'rgba(241,166,78,0.5)');
    } else { crack(p, [[4, 1], [7, 5], [6, 9], [8, 12], [8, 15]], c); p.line(7, 5, 12, 4, MAGD); p.px(7, 5, g); p.px(8, 12, g); }
  },
  wall_waterfall(p, f, face, t) {
    const w1 = '#6fa3c8', w2 = '#bfe6ee', w3 = '#3d6a94';
    if (!face) { p.rect(6, 0, 4, 16, w3); p.rect(7, 0, 2, 16, w1); for (let y = f; y < 16; y += 4) p.px(7 + ((y >> 2) & 1), y, w2); p.rect(5, 0, 1, 16, darken(t.t, 0.4)); p.rect(10, 0, 1, 16, darken(t.t, 0.4)); return; }
    p.rect(4, 3, 8, 3, STD); p.rect(4, 3, 8, 1, STL); p.rect(6, 4, 4, 2, K); p.px(4, 4, ST); p.px(11, 5, STDD);
    for (let y = 5; y < 15; y++) for (let x = 6; x < 10; x++) p.px(x, y, x === 6 ? w2 : x === 9 ? w3 : (y + x * 2 + f * 2) % 4 === 0 ? w2 : w1);
    p.rect(5, 15, 6, 1, f ? '#ffffff' : w2); p.px(4, 15, f ? w2 : '#ffffff'); p.px(11, 15, f ? '#ffffff' : w2); p.px(f ? 5 : 10, 14, '#e8f8fa'); p.px(f ? 11 : 4, 13, 'rgba(232,248,250,0.7)');
  },
  wall_conduit_node(p, f, face) {
    if (!face) { p.rect(7, 0, 2, 16, COPPERD); p.rect(7, 0, 1, 16, COPPER); p.px(7, f ? 4 : 11, '#f9d77a'); return; }
    p.rect(7, 3, 2, 4, COPPERD); p.rect(7, 3, 1, 4, COPPER);
    p.rect(0, 9, 4, 2, COPPER); p.rect(0, 9, 4, 1, COPPERL); p.rect(12, 9, 4, 2, COPPER); p.rect(12, 9, 4, 1, COPPERL); p.rect(0, 11, 16, 1, DK2);
    p.rect(4, 7, 8, 6, COPPERD); p.rect(4, 7, 8, 1, COPPERL); p.rect(4, 7, 1, 6, COPPER); p.rect(5, 8, 6, 4, COPPER);
    p.rect(6, 9, 4, 2, f ? '#fff2b8' : '#f9d77a'); p.px(6, 9, f ? '#ffffff' : '#fff2b8'); p.rect(6, 11, 4, 1, COPPERD);
    p.px(4, 7, '#fff2b8'); p.px(11, 12, K); p.rect(3, 7, 1, 6, K); p.rect(12, 7, 1, 6, K); p.rect(4, 13, 8, 1, K);
    if (f) { p.px(5, 6, 'rgba(249,215,122,0.5)'); p.px(10, 6, 'rgba(249,215,122,0.5)'); }
  },
  wall_rift_seam(p, f, face) {
    const c1 = f ? TEAL : '#c08fe0', c2 = f ? '#c08fe0' : TEAL, g = f ? TEALL : '#f0dcff';
    const pts = face ? [[8, 3], [6, 6], [9, 9], [7, 12], [8, 15]] : [[8, 0], [6, 4], [9, 8], [7, 12], [8, 15]];
    crack(p, pts, '#2a1838'); crack(p, pts.map(([x, y]) => [x! + 1, y!]), c1);
    p.px(pts[1]![0]! + 1, pts[1]![1]!, g); p.px(pts[2]![0]! + 1, pts[2]![1]!, g); p.px(pts[3]![0]! + 1, pts[3]![1]!, c2);
    p.px(4, 7 + f, c2); p.px(12, 11 - f, c1); p.px(11, 5 + f * 2, 'rgba(192,143,224,0.6)');
  },
  // A break in the stone of the temple, with the dark behind it: what the machines have done.
  wall_seam(p, _f, face) {
    const pts = face ? [[8, 3], [6, 6], [9, 9], [7, 12], [8, 15]] : [[8, 0], [6, 4], [9, 8], [7, 12], [8, 15]];
    crack(p, pts.map(([x, y]) => [x! + 1, y!]), '#dccbee'); crack(p, pts, '#17141b');
    p.px(pts[1]![0]! + 1, pts[1]![1]!, '#17141b'); p.px(pts[2]![0]! - 1, pts[2]![1]!, '#17141b');
    p.px(pts[2]![0]! + 1, pts[2]![1]! + 1, '#3a2848'); p.px(4, 9, '#5d4a72'); p.px(12, 13, '#5d4a72');
  },
};
const WALL_DECOR_IDS = Object.keys(WALL_DECOR);

// ---------------------------------------------------------------- registry + variants
function themeOf(id: string | null | undefined): DT | undefined {
  if (!id) return undefined;
  const i = id.indexOf('_');
  return i > 0 ? THEMES[id.slice(0, i)] : undefined;
}

const cacheV: Record<string, (string | undefined)[]> = {};
function variant(base: string, key: number, frames: number, make: () => TP): string {
  const arr = (cacheV[base] ??= []);
  let id = arr[key];
  if (id === undefined) {
    id = `${base}~${key}`;
    REG[id] = make();
    if (frames > 1) FRAMES[id] = frames;
    arr[key] = id;
  }
  return id;
}

type Handler = (id: string, map: GameMap, x: number, y: number) => string;
const HANDLERS = new Map<string, Handler>();
const WALLISH = new Set<string>();
/** Does this object count as wall (so that one above it shows no face)? */
export const isWallish = (id: string): boolean => WALLISH.has(id);

function tileAt(map: GameMap, layer: LayerName, x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  const ref = map.layers[layer][y * map.width + x];
  return ref ? (map.palette[ref - 1] ?? null) : null;
}
function isWall(map: GameMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  const ref = map.layers.objects[y * map.width + x];
  return ref ? WALLISH.has(map.palette[ref - 1] ?? '') : false;
}
/** 0 open, 1 wall showing a front face, 2 wall showing only its top. */
function wallState(map: GameMap, x: number, y: number): number {
  return !isWall(map, x, y) ? 0 : isWall(map, x, y + 1) ? 2 : 1;
}
function wallKey(map: GameMap, x: number, y: number): number {
  const nOpen = isWall(map, x, y - 1) ? 0 : 1;
  const face = isWall(map, x, y + 1) ? 0 : 1;
  const e = wallState(map, x + 1, y), w = wallState(map, x - 1, y);
  const ne = !nOpen && e && !isWall(map, x + 1, y - 1) ? 1 : 0;
  const nw = !nOpen && w && !isWall(map, x - 1, y - 1) ? 1 : 0;
  return nOpen + 2 * face + 4 * e + 12 * w + 36 * ne + 72 * nw;
}
function pick(x: number, y: number, seed: number): number {
  const h = hash(x, y, seed);
  return h < 0.6 ? 0 : h < 0.82 ? 1 : h < 0.94 ? 2 : 3;
}

const wallHandler = (t: DT): Handler => (id, map, x, y) => {
  const key = wallKey(map, x, y), v = pick(x, y, 501);
  return variant(id, key * 4 + v, t.frames ?? 1, () => (p, f) => paintWall(p, t, key, v, f));
};
const floorHandler = (paint: (p: Pix, v: number) => void, seed: number, pickV?: (x: number, y: number) => number): Handler => (id, map, x, y) => {
  const n = isWall(map, x, y - 1), w = isWall(map, x - 1, y);
  const s = n ? (w ? 3 : 1) : w ? 2 : isWall(map, x - 1, y - 1) ? 4 : 0;
  const v = pickV ? pickV(x, y) : pick(x, y, seed);
  return variant(id, s * 24 + v, 1, () => (p) => { paint(p, v); floorShadow(p, s); });
};
const PITLIKE = new Set(['pit']);
const pitHandler: Handler = (id, map, x, y) => {
  let m = 0, t: DT | undefined;
  const open = (dx: number, dy: number): boolean => {
    const g = tileAt(map, 'ground', x + dx, y + dy);
    if (g === null || PITLIKE.has(g)) return false;
    t ??= themeOf(g);
    return true;
  };
  if (open(0, -1)) m |= 1;
  if (open(-1, 0)) m |= 2;
  if (open(1, 0)) m |= 4;
  if (open(0, 1)) m |= 8;
  const th = t ?? NEUTRAL;
  const ti = t ? THEME_IDS.indexOf(th.id) + 1 : 0;
  return variant(id, ti * 16 + m, 1, () => (p) => paintPit(p, th, m));
};
/** The slot of a stone guard, in the stone of the floor beside it. */
const railHandler: Handler = (id, map, x, y) => {
  let m = 0, t: DT | undefined;
  for (const [b, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const) {
    const n = tileAt(map, 'ground', x + dx, y + dy);
    if (n === id) m |= b;
    else t ??= themeOf(n);
  }
  const th = t ?? NEUTRAL;
  return variant(id, (t ? THEME_IDS.indexOf(th.id) + 1 : 0) * 16 + m, 1, () => (p) => paintRail(p, th.f, th.fd, th.fl, m));
};
const voidHandler: Handler = (id, map, x, y) => {
  const g = tileAt(map, 'ground', x, y - 1);
  const nOpen = g !== null && g !== 'void' ? 1 : 0;
  const v = (hash(x, y, 503) * 4) | 0;
  return variant(id, nOpen * 4 + v, 2, () => (p, f) => paintVoid(p, v, nOpen, f));
};
const iceHandler: Handler = (id, _map, x, y) => {
  const v = (x & 1) + (y & 1) * 2;
  return variant(id, v, 1, () => (p) => paintIce(p, v));
};
const wallDecorHandler = (paint: WallDecor, frames: number): Handler => (id, map, x, y) => {
  const t = themeOf(tileAt(map, 'ground', x, y)) ?? themeOf(tileAt(map, 'objects', x - 1, y)) ?? themeOf(tileAt(map, 'objects', x + 1, y)) ?? themeOf(tileAt(map, 'objects', x, y - 1)) ?? NEUTRAL;
  const key = wallKey(map, x, y);
  const ti = t === NEUTRAL ? 0 : THEME_IDS.indexOf(t.id) + 1;
  return variant(id, ti * 144 + key, Math.max(frames, t.frames ?? 1), () => (p, f) => { paintWall(p, t, key, 0, f); paint(p, f, ((key >> 1) & 1) === 1, t); });
};

/** New decoration tiles: [id, frames]. Listed in src/core/tileset.ts as well. */
const DECOR_FRAMES: Record<string, number> = { floor_rune: 2, candle_cluster: 2, magma_vent: 2, rift_shard: 2, wall_pipe: 2, wall_window_slit: 2, wall_gear: 2, wall_crystal: 2, wall_grate: 2, wall_magma_crack: 2, wall_waterfall: 2, wall_conduit_node: 2, wall_rift_seam: 2 };

/** Called once by tiles.ts: lays these painters over the older ones and keeps the registry for lazy variants. */
export function registerDungeonTiles(T: Record<string, TP>): void {
  REG = T;
  let seed = 600;
  for (const id of THEME_IDS) {
    const t = THEMES[id]!;
    const wall = `${id}_wall`;
    T[`${id}_floor`] = (p) => t.floor(p, 0, t);
    T[`${id}_floor2`] = (p) => t.floor2(p, 0, t);
    T[`${id}_pond`] = (p) => floorPainter(`${id}_pond`)!(p, 0);
    T[wall] = (p) => paintWall(p, t, WALL_ALONE, 0, 0);
    HANDLERS.set(`${id}_floor`, floorHandler(floorPainter(`${id}_floor`)!, seed++, t.pickFloor));
    HANDLERS.set(`${id}_floor2`, floorHandler(floorPainter(`${id}_floor2`)!, seed++));
    HANDLERS.set(`${id}_pond`, floorHandler(floorPainter(`${id}_pond`)!, seed++));
    HANDLERS.set(wall, wallHandler(t));
    WALLISH.add(wall);
  }
  for (const id of Object.keys(GENERIC)) {
    const paint = GENERIC[id]!;
    T[id] = (p) => paint(p, 0);
    HANDLERS.set(id, floorHandler(paint, seed++, id === 'ruin_floor' ? (x, y) => ((hash(x, y, 508) * 4) | 0) + (hash(x, y, 509) < 0.7 ? 0 : 4 * (1 + ((hash(x, y, 510) * 5) | 0))) : undefined));
  }
  T.pit = (p) => paintPit(p, NEUTRAL, 1);
  T.void = (p, f) => paintVoid(p, 0, 0, f);
  T.ice = (p) => paintIce(p, 0);
  HANDLERS.set('pit', pitHandler);
  T.rail_groove = (p) => paintRail(p, NEUTRAL.f, NEUTRAL.fd, NEUTRAL.fl, 10);
  HANDLERS.set('rail_groove', railHandler);
  T.handcart = (p) => handcart(p, false);
  T.handcart_down = (p) => handcart(p, true);
  HANDLERS.set('void', voidHandler);
  HANDLERS.set('ice', iceHandler);
  for (const id of Object.keys(DECOR)) T[id] = DECOR[id]!;
  for (const id of WALL_DECOR_IDS) {
    const paint = WALL_DECOR[id]!;
    T[id] = (p, f) => { paintWall(p, NEUTRAL, WALL_ALONE, 0, f); paint(p, f, true, NEUTRAL); };
    HANDLERS.set(id, id === 'wall_gear' ? wallDecorHandler(() => {}, 1) : wallDecorHandler(paint, DECOR_FRAMES[id] ?? 1));
    WALLISH.add(id);
  }
}

const PICTURES = new Set<string>();
/** Is this one cell of a picture that belongs into a wall? */
export const isWallPicture = (id: string): boolean => PICTURES.has(id);
/**
 * A picture that belongs into a wall (src/core/placepics.ts): the wall of the room is drawn behind it, whatever
 * dungeon that is. `house` names the sprite of the wall when the room is one of a house, and null when it is not.
 */
export function wallPicture(id: string, frames: number, paint: TP, house: (map: GameMap, x: number, y: number) => string | null): void {
  REG[id] = (p, f) => { paintWall(p, NEUTRAL, WALL_ALONE, 0, f); paint(p, f); };
  if (frames > 1) FRAMES[id] = frames;
  HANDLERS.set(id, (_id, map, x, y) => {
    const wall = house(map, x, y);
    if (wall !== null) return variant(id, 1e4 + parseInt(wall.split('~')[1] ?? '0', 36), frames, () => (p, f) => { REG[wall]!(p, 0); paint(p, f); });
    let t = themeOf(tileAt(map, 'ground', x, y));
    for (let d = 1; d < 8 && !t; d++) t = themeOf(tileAt(map, 'objects', x - d, y)) ?? themeOf(tileAt(map, 'objects', x + d, y));
    const th = t ?? NEUTRAL, key = wallKey(map, x, y);
    return variant(id, (t ? THEME_IDS.indexOf(th.id) + 1 : 0) * 144 + key, Math.max(frames, th.frames ?? 1), () => (p, f) => { paintWall(p, th, key, 0, f); paint(p, f % frames); });
  });
  WALLISH.add(id);
  PICTURES.add(id);
}

/** Which cell is being drawn; the hook reads the neighbouring cells of the same map. */
export interface Neighbours {
  map: GameMap;
  layer: LayerName;
  x: number;
  y: number;
}

/**
 * Neighbour-aware art: returns the id to draw for tile `id` at a map cell
 * (a wall with a front face, a floor under a wall's shadow, a pit rim ...).
 * Cheap enough to call for every visible cell every frame; ids it does not
 * know are returned unchanged.
 */
export function dungeonVariant(id: string, n: Neighbours): string {
  const h = HANDLERS.get(id);
  return h ? h(id, n.map, n.x, n.y) : id;
}
