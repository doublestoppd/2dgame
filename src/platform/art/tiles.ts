// Procedural 16x16 map tiles. Every id in src/core/tileset.ts has a painter.
// Ground tiles are opaque; object/foreground tiles leave transparency.

import { K, Pix, darken, hash, lighten, mix } from './draw';
import { registerDungeonTiles } from './tiles_dungeon';
import { BUILDING_PAINTERS } from './tiles_buildings';

/** `variant` picks one of the tile's looks (see TILE_VARIANTS); high bits carry neighbour context set by the renderer. */
export type TilePainter = (p: Pix, frame: number, variant?: number) => void;
export const TILE_PAINTERS: Record<string, TilePainter> = {};
const T = TILE_PAINTERS;

const W = '#b58a5a', WD = '#8f6a42', WDD = '#6b4a2f', WL = '#d2a877';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1';
const TAU = Math.PI * 2;
const A = TAU / 16;

// ---------------------------------------------------------------- helpers
function ground(p: Pix, base: string, c1: string, c2: string, seed: number): void {
  p.fill(base);
  p.speckle(c1, 0.1, seed);
  p.speckle(c2, 0.03, seed + 50);
}
function pebbles(p: Pix, light: string, dark: string, seed: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = 1 + Math.floor(hash(i, 3, seed) * 13);
    const y = 1 + Math.floor(hash(i, 4, seed) * 13);
    p.rect(x, y, 2, 1, light);
    p.rect(x, y + 1, 2, 1, dark);
  }
}
function bricks(p: Pix, base: string, mortar: string, light: string, rowH = 4, brickW = 8): void {
  p.fill(base);
  p.speckle(mix(base, mortar, 0.25), 0.08, 31);
  for (let row = 0; row * rowH < 16; row++) {
    const y = row * rowH;
    p.rect(0, y + rowH - 1, 16, 1, mortar);
    p.rect(0, y, 16, 1, light);
    const shift = row % 2 === 0 ? 0 : brickW / 2;
    for (let x = shift + brickW - 1; x < 16 + brickW; x += brickW) p.rect(x % 16, y, 1, rowH - 1, mortar);
  }
}
/** Makes an opaque tile read as a raised block: lit top edge, shadowed foot. */
function raise(p: Pix): void {
  p.map((_x, y, c) => (y === 0 ? lighten(c, 0.3) : y === 15 ? darken(c, 0.6) : y >= 13 ? darken(c, 0.3) : undefined));
}
function rocky(p: Pix, base: string, dark: string, light: string): void {
  p.fill(dark);
  for (const [x, y, rx, ry] of [[4, 3.5, 4.6, 3.6], [12.5, 4.5, 3.6, 4.2], [7.5, 11, 5.2, 3.6], [14.5, 12, 2.6, 3], [0.5, 11.5, 2.4, 3.2]] as const)
    p.ball(x, y, rx, ry, base, mix(base, dark, 0.55), light);
  p.speckle(mix(base, dark, 0.5), 0.05, 77);
}
function planksH(p: Pix, base: string, dark: string, light: string): void {
  p.fill(base);
  p.speckle(mix(base, dark, 0.4), 0.06, 12);
  for (let y = 0; y < 16; y += 4) {
    p.rect(0, y, 16, 1, light);
    p.rect(0, y + 3, 16, 1, dark);
  }
  for (const [x, y] of [[5, 0], [11, 4], [3, 8], [9, 12]] as const) p.rect(x, y, 1, 3, dark);
}
function planksV(p: Pix, base: string, dark: string, light: string): void {
  p.fill(base);
  p.speckle(mix(base, dark, 0.4), 0.06, 13);
  for (let x = 0; x < 16; x += 4) {
    p.rect(x, 0, 1, 16, light);
    p.rect(x + 3, 0, 1, 16, dark);
  }
  for (const [x, y] of [[0, 5], [4, 11], [8, 3], [12, 9]] as const) p.rect(x, y, 3, 1, dark);
}
const obj = (fn: TilePainter): TilePainter => (p, f) => {
  fn(p, f);
  p.outline();
};

// ---------------------------------------------------------------- natural ground
/** Looks 8.. of a scattered ground are look (v & 7) with its tuft or stone moved by a step or two; see `variantAt`. */
export const SHIFTS = [[0, 0], [-2, 1], [2, -2], [1, 2], [-1, -2], [2, 1], [-2, -1], [0, 2]] as const;
/** Paints look `v` of a ground tile. */
export function groundLook(paint: TilePainter, p: Pix, f: number, v: number): void {
  const s = SHIFTS[v >> 3] ?? SHIFTS[0];
  if (v < 8 || (s[0] === 0 && s[1] === 0)) return paint(p, f, v & 7);
  const q = new Pix(16, 16);
  paint(q, f, v & 7);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get((x - s[0] + 16) % 16, (y - s[1] + 16) % 16));
}
/** Four looks that belong together: a pattern of 32 x 32 px laid out by odd and even cells. */
export const QUADS = new Set<string>();
export function quad(id: string, paint: (px: (x: number, y: number, c: string) => void, f: number) => void, base: string | ((v: number) => string)): void {
  QUADS.add(id);
  TILE_VARIANTS[id] = 4;
  T[id] = (p, f, v = 0) => {
    p.fill(typeof base === 'string' ? base : base(v));
    const ox = (v & 1) * 16, oy = ((v >> 1) & 1) * 16;
    paint((x, y, c) => { const X = (((x - ox) % 32) + 32) % 32, Y = (((y - oy) % 32) + 32) % 32; if (X < 16 && Y < 16) p.px(X, Y, c); }, f);
  };
}
// Ground ids come in a few look-alike VARIANTS (TILE_VARIANTS): the renderer
// picks one per map cell from a position hash, so a big field is mostly calm
// with a tuft, pebble or flower here and there instead of one repeated stamp.
// Painters get the variant as their third argument (0 = the plain look).

/** Main colour of each natural ground id (the edge blender in autotile.ts reads these). */
export const GROUND_BASE: Record<string, string> = {
  grass: '#a5c46e', grass_flowers: '#a5c46e', tallgrass: '#8db45c', plains: '#c3c67c', dirt_path: '#e3cf9c', sand: '#dbad68', dune: '#dbad68',
  snow: '#e6f1f2', snow_path: '#c2d9e4', marsh: '#78916c', marsh_grass: '#78916c', moss: '#739a58', highland: '#99958b', ash: '#4a4550', obsidian: '#302c35',
  farm: '#8a6240', d03_floor: '#8d6d52', cave_floor: '#5c5763', veil_ground: '#5a4070', veil_grass: '#5a4070', cobble: '#99958b',
  dock_floor: '#a08460', boards_old: '#6e5c48',
  water: '#4a82ad', shallows: '#75b8cd', current: '#3f7ea8', poison: '#505234', blackwater: '#2c2b31', lava: '#d07a3c', pit: '#120f17', void: '#0b0812', ice: '#c5e2ec', glass: '#88b088',
};
/** How many looks a tile id has (missing = 1). */
export const TILE_VARIANTS: Record<string, number> = {};
/** Tree id -> the foreground id that holds its upper half (drawn in the cell above). */
export const TILE_TOPS: Record<string, string> = {
  tree: 'tree_canopy', pine: 'pine_canopy', snow_pine: 'snow_canopy', veil_tree: 'veil_canopy',
  swamp_tree: 'swamp_canopy', palm: 'palm_canopy', dead_tree: 'dead_canopy', mangrove: 'mangrove_canopy',
};
/** Variant bit set by the renderer when a tile continues into its neighbour (tree under its canopy). */
export const JOINED = 16;

/** Calm seamless ground: flat base, a few soft two-pixel dabs and the odd light fleck. */
function calm(p: Pix, base: string, c1: string, c2: string, seed: number, dabs = 6, flecks = 3): void {
  p.fill(base);
  for (let i = 0; i < dabs; i++) {
    const x = Math.floor(hash(i, 1, seed) * 16), y = Math.floor(hash(i, 2, seed) * 16);
    p.px(x, y, c1); p.px((x + 1) % 16, y, c1);
    if (hash(i, 3, seed) < 0.35) p.px(x, (y + 1) % 16, c1);
  }
  for (let i = 0; i < flecks; i++) p.px(Math.floor(hash(i, 4, seed) * 16), Math.floor(hash(i, 5, seed) * 16), c2);
}
/** Three-blade grass clump with its foot at (x,y). */
function clump(p: Pix, x: number, y: number, dark: string, tip: string): void {
  p.px(x, y, dark); p.px(x, y - 1, dark); p.px(x, y - 2, tip);
  p.px(x - 1, y, dark); p.px(x - 2, y - 1, tip);
  p.px(x + 1, y, dark); p.px(x + 2, y - 1, tip);
}
function stone(p: Pix, x: number, y: number, w: number, light: string, mid: string, dark: string): void {
  p.rect(x, y, w, 2, mid); p.rect(x, y, w - 1, 1, light); p.rect(x + 1, y + 2, w - 1, 1, dark); p.px(x + w - 1, y + 1, dark);
}
function bloom(p: Pix, x: number, y: number, petal: string, eye: string): void {
  p.px(x, y - 1, petal); p.px(x - 1, y, petal); p.px(x + 1, y, petal); p.px(x, y + 1, petal); p.px(x, y, eye);
}
T.grass = (p, _f, v = 0) => {
  calm(p, '#a5c46e', '#9abb64', '#b3cf7b', 1 + v * 31);
  if (v === 1) clump(p, 7, 9, '#6f9f52', '#c2d98a');
  if (v === 2) { clump(p, 4, 6, '#6f9f52', '#c2d98a'); clump(p, 11, 12, '#7aa858', '#c2d98a'); }
  if (v === 3) { p.px(5, 5, '#f4efd0'); p.px(5, 6, '#7fae58'); p.px(11, 10, '#f6d76a'); p.px(11, 11, '#7fae58'); p.px(8, 13, '#7fae58'); p.px(9, 12, '#c2d98a'); }
  if (v === 4) { stone(p, 9, 5, 3, '#d5d0c0', '#aaa699', '#6f8f52'); p.px(4, 11, '#7fae58'); p.px(5, 10, '#c2d98a'); }
};
TILE_VARIANTS.grass = 5;
T.grass_flowers = (p, _f, v = 0) => {
  calm(p, '#a5c46e', '#9abb64', '#b3cf7b', 131 + v * 17);
  const cols = [['#f4efd0', '#e59a3a'], ['#f1a6b4', '#f6d76a'], ['#f6d76a', '#e59a3a'], ['#f4efd0', '#f1a6b4']] as const;
  const spots = [[[3, 4], [11, 6], [6, 12]], [[5, 3], [12, 9], [4, 11]], [[9, 3], [3, 8], [11, 12]]][v % 3]!;
  spots.forEach(([x, y], i) => {
    const c = cols[(i + v) % 4]!;
    p.px(x!, y! + 2, '#6f9f52');
    bloom(p, x!, y!, c[0], c[1]);
  });
  p.px(8, 8, '#7fae58'); p.px(9, 7, '#c2d98a');
};
TILE_VARIANTS.grass_flowers = 3;
T.tallgrass = (p, _f, v = 0) => {
  calm(p, '#8db45c', '#81a853', '#9cc067', 3 + v * 13, 4, 2);
  // staggered clumps that read as one deep meadow when tiled
  const rows = [[2, 4], [10, 4], [6, 8], [14, 8], [2, 12], [10, 12], [6, 16], [14, 16]] as const;
  rows.forEach(([x, y], i) => {
    const dx = Math.floor(hash(i, v, 301) * 3) - 1, tall = hash(i, v, 302) < 0.5 ? 1 : 0;
    const X = (x + dx + 16) % 16, Y = y - 1;
    for (let j = 0; j <= 2 + tall; j++) p.px(X, (Y - j + 16) % 16, j === 2 + tall ? '#cfe090' : '#5a964c');
    p.px((X + 15) % 16, Y % 16, '#4a8348'); p.px((X + 14) % 16, (Y + 15) % 16, '#6fa857'); p.px((X + 14) % 16, (Y + 14) % 16, '#b6d27c');
    p.px((X + 1) % 16, Y % 16, '#4a8348'); p.px((X + 2) % 16, (Y + 15) % 16, '#6fa857'); p.px((X + 2) % 16, (Y + 14) % 16, '#b6d27c');
  });
};
TILE_VARIANTS.tallgrass = 3;
T.plains = (p, _f, v = 0) => {
  calm(p, '#c3c67c', '#b6ba70', '#d6d691', 4 + v * 29);
  if (v === 1) clump(p, 8, 10, '#93a45c', '#e3e2a6');
  if (v === 2) { for (const [x, y] of [[3, 5], [10, 11]] as const) { p.rect(x, y, 3, 1, '#a9ad68'); p.px(x + 3, y - 1, '#dfdd9c'); } }
  if (v === 3) { p.px(5, 9, '#f6d76a'); p.px(5, 10, '#93a45c'); p.px(11, 5, '#f6d76a'); p.px(11, 6, '#93a45c'); clump(p, 12, 13, '#93a45c', '#e3e2a6'); }
};
TILE_VARIANTS.plains = 4;
T.dirt_path = (p, _f, v = 0) => {
  calm(p, '#e3cf9c', '#d7c18b', '#efe0b6', 6 + v * 23, 5, 2);
  if (v === 1) stone(p, 5, 9, 3, '#f4ead0', '#cdb98a', '#a8935f');
  if (v === 2) { stone(p, 10, 4, 2, '#f4ead0', '#cdb98a', '#a8935f'); p.px(4, 12, '#b9a570'); p.px(5, 12, '#b9a570'); }
  if (v === 3) { p.line(4, 6, 7, 8, '#c4ad77'); p.line(7, 8, 7, 10, '#c4ad77'); p.px(11, 12, '#c4ad77'); p.px(12, 11, '#c4ad77'); }
};
TILE_VARIANTS.dirt_path = 4;
T.sand = (p, _f, v = 0) => {
  calm(p, '#dbad68', '#d2a35f', '#ecc98a', 8 + v * 19, 5, 4);
  if (v === 1) for (let x = 3; x < 12; x++) { p.px(x, 8 + Math.round(Math.sin(x * 0.9) * 1.1), '#c99a58'); if (x % 3 === 0) p.px(x, 7 + Math.round(Math.sin(x * 0.9) * 1.1), '#f1d69b'); }
  if (v === 2) { stone(p, 9, 10, 2, '#f8e6b8', '#c9b08a', '#a8804a'); p.px(4, 5, '#c4955a'); }
  if (v === 3) { p.px(6, 6, '#f8e6b8'); p.px(7, 6, '#f4d7c0'); p.px(6, 7, '#c4955a'); p.px(11, 11, '#c4955a'); p.px(12, 11, '#c4955a'); }
};
TILE_VARIANTS.sand = 4;
// Long level ripples that start, thin out and stop, with bare stretches between.
quad('dune', (px) => {
  for (const [x0, y0, len, bow] of [[2, 4, 19, 1.4], [25, 9, 15, 1], [6, 15, 23, 1.6], [20, 21, 17, 1.2], [1, 26, 14, 1], [18, 30, 8, 0.6]] as const)
    for (let i = 0; i < len; i++) {
      const y = y0 + Math.round(Math.sin((i / len) * Math.PI) * -bow + Math.sin(i * 0.5) * 0.4), end = i < 2 || i > len - 3;
      px(x0 + i, y, end ? '#e2b874' : '#efd092');
      if (!end) px(x0 + i, y + 1, '#c3945a');
    }
  for (let i = 0; i < 12; i++) px(Math.floor(hash(i, 1, 9) * 32), Math.floor(hash(i, 2, 9) * 32), i % 3 ? '#d2a35f' : '#ecc98a');
}, '#dbad68');
T.snow = (p, _f, v = 0) => {
  calm(p, '#e6f1f2', '#d6e7ec', '#ffffff', 10 + v * 37, 4, 3);
  if (v === 1) { p.px(5, 5, '#ffffff'); p.px(4, 5, '#ffffff'); p.px(5, 4, '#ffffff'); p.px(5, 6, '#c2dbe6'); p.px(11, 11, '#ffffff'); }
  if (v === 2) for (let x = 4; x < 12; x++) { p.px(x, 9 - Math.round(Math.sin((x - 4) * 0.45) * 1.6), '#ffffff'); p.px(x, 10 - Math.round(Math.sin((x - 4) * 0.45) * 1.6), '#c2dbe6'); }
  if (v === 3) { p.rect(6, 7, 2, 1, '#bcd6e2'); p.px(8, 8, '#bcd6e2'); p.px(11, 4, '#a6c8db'); p.px(4, 12, '#a6c8db'); }
};
TILE_VARIANTS.snow = 4;
T.snow_path = (p, _f, v = 0) => {
  calm(p, '#c2d9e4', '#b2cedc', '#d9e9ef', 12 + v * 11, 6, 3);
  const prints = v === 0 ? [] : v === 1 ? [[4, 4], [10, 10]] : [[10, 3], [5, 9], [11, 13]];
  for (const [x, y] of prints) { p.rect(x!, y!, 2, 2, '#93b7cd'); p.rect(x!, y! + 2, 2, 1, '#e6f1f2'); }
};
TILE_VARIANTS.snow_path = 3;
T.marsh = (p, _f, v = 0) => {
  calm(p, '#78916c', '#6d8664', '#88a179', 13 + v * 41, 6, 3);
  const pools = v === 0 ? [] : v === 1 ? [[3, 5, 6]] : v === 2 ? [[8, 9, 5]] : [[2, 3, 4], [9, 11, 5]];
  for (const [x, y, w] of pools) {
    p.rect(x!, y!, w!, 2, '#5d7d84'); p.rect(x! + 1, y! - 1, w! - 2, 1, '#5d7d84'); p.rect(x! + 1, y! + 2, w! - 2, 1, '#4f6a57');
    p.rect(x! + 1, y!, 2, 1, '#8fb0ae'); p.px(x! - 1, y! + 1, '#566f52'); p.px(x! + w!, y!, '#566f52');
  }
  if (v === 0) { p.px(5, 10, '#566f52'); p.px(6, 9, '#a7bd72'); }
};
TILE_VARIANTS.marsh = 4;
T.marsh_grass = (p, _f, v = 0) => {
  calm(p, '#78916c', '#6d8664', '#88a179', 15 + v * 43, 5, 2);
  const spots = [[[4, 6], [11, 9], [6, 13]], [[7, 5], [3, 11], [12, 13]], [[10, 5], [5, 9], [12, 12]]][v % 3]!;
  for (const [x, y] of spots) clump(p, x!, y!, '#3d5a45', '#a7bd72');
  p.px(8, 2, '#a7bd72'); p.px(8, 3, '#566f52');
};
TILE_VARIANTS.marsh_grass = 3;
T.highland = (p, _f, v = 0) => {
  calm(p, '#99958b', '#8d897f', '#aaa69b', 18 + v * 47, 6, 3);
  if (v === 1) stone(p, 4, 8, 3, '#c9bca1', '#aaa493', '#6a6862');
  if (v === 2) { p.line(5, 4, 8, 6, '#7a776f'); p.line(8, 6, 9, 9, '#7a776f'); p.px(10, 10, '#7a776f'); p.px(6, 5, '#b3aea2'); }
  if (v === 3) { clump(p, 10, 11, '#6f7d58', '#a7b382'); stone(p, 3, 4, 2, '#c9bca1', '#aaa493', '#6a6862'); }
};
TILE_VARIANTS.highland = 4;
T.ash = (p, _f, v = 0) => {
  calm(p, '#4a4550', '#423d48', '#565060', 21 + v * 53, 6, 3);
  if (v === 1) { p.px(5, 6, '#c4693e'); p.px(6, 6, '#7a3a2a'); p.px(11, 11, '#f1a64e'); }
  if (v === 2) { p.line(3, 9, 7, 10, '#302c35'); p.line(7, 10, 9, 13, '#302c35'); p.px(8, 10, '#5e5866'); }
  if (v === 3) { stone(p, 8, 5, 3, '#6b6474', '#57515f', '#2a2630'); p.px(4, 12, '#7a3a2a'); }
};
TILE_VARIANTS.ash = 4;
// Cooled glass: broad dark plates, a lit edge here and there, one long gleam.
quad('obsidian', (px) => {
  const at = [[4, 5], [17, 3], [27, 11], [10, 17], [21, 22], [2, 26], [30, 29]] as const;
  const near = (x: number, y: number): [number, number, number, number] => {
    let a = 99, b = 99, k = 0, dx = 0;
    at.forEach(([u, v], i) => {
      const ex = ((((x - u + 16) % 32) + 32) % 32) - 16, ey = ((((y - v + 16) % 32) + 32) % 32) - 16, d = Math.abs(ex + ey * 0.4) * 0.9 + Math.abs(ey);
      if (d < a) { b = a; a = d; k = i; dx = ex + ey; } else if (d < b) b = d;
    });
    return [k, b - a, dx, a];
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const [k, e, d] = near(x, y);
    if (e < 0.9) px(x, y, '#231f28');
    else if (e < 2 && d < 0) px(x, y, k % 3 ? '#3d3747' : '#4b4458');
    else if (k % 3 === 1) px(x, y, '#35303c');
  }
  for (const [x, y, n] of [[13, 19, 4], [24, 8, 3]] as const) for (let i = 0; i < n; i++) px(x + i, y - i, i === 1 ? '#b9aed6' : '#6a5f80');
}, '#302c35');
T.farm = (p, _f, v = 0) => {
  p.fill('#8a6240');
  for (let y = 0; y < 16; y += 4) {
    p.rect(0, y, 16, 1, '#a17650');
    p.rect(0, y + 2, 16, 1, '#74502f');
    p.rect(0, y + 3, 16, 1, '#63432a');
    for (let x = 0; x < 16; x++) if (hash(x, y, 24 + v) < 0.18) p.px(x, y + 1, '#7d5838');
  }
  const sprouts = [[[3, 1], [11, 5], [6, 9], [13, 13]], [[7, 1], [2, 9], [12, 9]], []][v % 3]!;
  for (const [x, y] of sprouts) { p.px(x!, y!, '#6f9f52'); p.px(x! + 1, y! - 1, '#b3cf7b'); }
};
TILE_VARIANTS.farm = 3;
T.veil_ground = (p, _f, v = 0) => {
  calm(p, '#5a4070', '#513966', '#68497f', 25 + v * 59, 6, 3);
  if (v === 1) { p.px(4, 11, '#65b7bc'); p.px(5, 11, '#3b7f93'); p.px(12, 4, '#8f6fae'); }
  if (v === 2) { p.line(3, 4, 6, 6, '#443052'); p.line(6, 6, 10, 5, '#443052'); p.px(6, 6, '#65b7bc'); }
  if (v === 3) { stone(p, 8, 9, 3, '#8f6fae', '#74538e', '#33233f'); p.px(3, 5, '#8fe0e0'); }
};
TILE_VARIANTS.veil_ground = 4;
T.veil_grass = (p, _f, v = 0) => {
  calm(p, '#5a4070', '#513966', '#68497f', 27 + v * 61, 5, 2);
  const spots = [[[4, 6], [11, 11]], [[9, 5]], [[11, 5], [5, 9], [12, 13]], [], [[5, 12]], [[12, 9], [3, 5]], []][v % 7]!;
  spots.forEach(([x, y], i) => clump(p, x!, y!, (i + v) % 2 ? '#7d5f9c' : '#3b9aa3', (i + v) % 2 ? '#b092d0' : '#8fe0e0'));
};
TILE_VARIANTS.veil_grass = 7;
T.cobble = (p, _f, v = 0) => {
  p.fill('#75726c');
  // two offset courses of rounded setts, each lit top-left and shaded bottom-right
  for (let r = 0; r < 4; r++) {
    let x = (r % 2) * 3 - 1 + (v === 1 ? 2 : 0);
    for (let i = 0; x < 17; i++) {
      const w = 3 + Math.floor(hash(i, r, 30 + v * 7) * 3), y = r * 4;
      const c = ['#99958b', '#a39f94', '#8f8b81', '#aaa497'][Math.floor(hash(i + 9, r, 31 + v) * 4)]!;
      for (let j = 0; j < w; j++) {
        const X = (x + j + 16) % 16;
        p.rect(X, y, 1, 3, c);
        p.px(X, y, j === w - 1 ? c : lighten(c, 0.28));
        p.px(X, y + 2, j === 0 ? c : darken(c, 0.2));
      }
      p.px((x + 16) % 16, y, c); p.px((x + w - 1 + 16) % 16, y + 2, '#7d7a73');
      x += w + 1;
    }
  }
};
TILE_VARIANTS.cobble = 2;

// ---------------------------------------------------------------- liquids & hazards
// Four frames each; every pattern below is periodic over 16px and over the 4 frames.
/** Short wave glints that swell and fade in place, each on its own phase. */
function glints(p: Pix, f: number, n: number, seed: number, lo: string, hi: string): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 1, seed) * 16), y = Math.floor((i + 0.2 + hash(i, 2, seed) * 0.6) * (16 / n));
    const ph = (f + Math.floor(hash(i, 3, seed) * 4)) % 4;
    const len = [2, 4, 3, 0][ph]!, off = [1, 0, 1, 0][ph]!;
    for (let j = 0; j < len; j++) p.px((x + off + j) % 16, y % 16, ph === 1 && j > 0 && j < 3 ? hi : lo);
    if (ph === 1) p.px((x + 1) % 16, (y + 1) % 16, lo);
  }
}
function swell(p: Pix, c: string, seed: number, cut = 1.55): void {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) if (Math.sin((x + y * 2) * A + seed) + Math.sin((y * 3 - x) * A + seed * 2) > cut) p.px(x, y, c);
}
T.water = (p, f, v = 0) => {
  p.fill('#4a82ad');
  swell(p, '#437aa5', 1 + v * 2);
  glints(p, f, v === 0 ? 2 : 3, 33 + v * 5, '#6fa9c9', '#a9d6dc');
};
TILE_VARIANTS.water = 3;
T.shallows = (p, f, v = 0) => {
  p.fill('#75b8cd');
  swell(p, '#80c1d2', 2 + v * 3, 1.3);
  // the bed shows through: a pebble or a pale sand patch
  if (v === 1) { p.rect(4, 9, 2, 1, '#62a3bd'); p.px(11, 4, '#62a3bd'); }
  if (v === 2) { p.rect(9, 10, 3, 1, '#93cdc9'); p.rect(10, 11, 2, 1, '#93cdc9'); p.px(4, 4, '#62a3bd'); }
  glints(p, f, 2, 37 + v * 5, '#a9dcda', '#e8f8f2');
};
TILE_VARIANTS.shallows = 3;
T.current = (p, f, v = 0) => {
  p.fill('#3a769f');
  swell(p, '#326a92', 3, 1.2);
  // foam racing to the right, 4px a frame, in long thin lines that break into a white crest at the head
  for (let i = 0; i < 4; i++) {
    const y = i * 4 + 1 + (v && i % 2 ? 1 : 0);
    const x0 = Math.floor(hash(i, v, 40) * 16) + f * 4, len = 11 + Math.floor(hash(i, v, 41) * 3);
    for (let j = 0; j < len; j++) p.px((x0 + j) % 16, y + (j % 8 < 4 ? 0 : 1), j >= len - 4 ? '#ffffff' : j >= len - 7 ? '#a9d6e8' : '#5c9cc0');
  }
};
TILE_VARIANTS.current = 2;
// Foul water: olive over brown, flat sick gleams, rings of scum, now and then a bubble. Nothing in it looks like leaves.
quad('poison', (px, f) => {
  const a = Math.PI / 16;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = Math.sin(y * a * 2 + Math.sin(x * a) * 1.5) + Math.sin(x * a + y * a + 2) * 0.8;
    if (s > 1.15) px(x, y, '#5d6236'); else if (s < -1.1) px(x, y, '#43402f');
  }
  const d = f === 1 ? 1 : f === 3 ? -1 : 0;
  for (const [x, y, w] of [[3, 5, 8], [20, 13, 9], [8, 29, 6]] as const) for (let i = 0; i < w; i++) px(x + d + i, y, i > 1 && i < w - 2 ? '#a3a95c' : '#7d8446');
  [[24, 5], [14, 23]].forEach(([x, y], i) => {
    const ph = (f + i * 2) % 4, X = x!, Y = y!;
    if (ph === 0) px(X, Y, '#8a9a4c');
    if (ph === 1) { for (const [u, v] of [[0, 0], [1, 0], [0, -1], [1, -1]] as const) px(X + u, Y + v, '#a9b95a'); px(X, Y - 1, '#e4f4b0'); }
    if (ph === 2) for (const [u, v] of [[-1, -1], [2, -1], [0, -2], [1, 1], [-1, 1]] as const) px(X + u, Y + v, '#a9b95a');
  });
}, '#505234');
// Rings of scum, on a few cells only and each at a place of its own (looks 4 and up, see variantAt).
const foul = T.poison!;
T.poison = (p, f, v = 0) => {
  foul(p, f, v);
  const k = (v >> 2) - 1;
  if (k < 0) return;
  const [cx, cy, rx, ry, from] = ([[6, 5, 4, 2], [10, 10, 4.4, 2.2, 3], [7, 11, 2.6, 1.4], [11, 5, 3, 1.6, 9], [5, 8, 3.4, 1.8, 14], [9, 6, 5, 2.4, 6]] as number[][])[k % 6]!;
  for (let i = 0; i < 26; i++) {
    if (from !== undefined && (i - from + 26) % 26 < 8) continue; // this one has come open
    const t = (i / 26) * TAU;
    p.px(Math.round(cx! + Math.cos(t) * rx!), Math.round(cy! + Math.sin(t) * ry!), Math.sin(t) < 0 ? '#8a9a4c' : '#6f7a40');
  }
};
// Slow glowing rock under a broken crust: large dark plates, light in the seams between them, an open pool here and there.
const PLATES = [[4, 4, 1], [16, 2, 0], [26, 7, 1], [9, 14, 1], [20, 14, 1], [31, 18, 1], [3, 24, 1], [14, 25, 1], [25, 26, 0]] as const;
let plateMap: { k: Int8Array; e: Float32Array } | null = null;
function plates(): { k: Int8Array; e: Float32Array } {
  if (plateMap) return plateMap;
  const k = new Int8Array(1024), e = new Float32Array(1024);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    let a = 99, b = 99;
    PLATES.forEach(([u, v], i) => {
      const ex = ((((x - u + 16) % 32) + 32) % 32) - 16, ey = ((((y - v + 16) % 32) + 32) % 32) - 16;
      const d = Math.abs(ex) * 0.75 + Math.abs(ey) * 0.95 + 0.4 * Math.max(Math.abs(ex), Math.abs(ey)) + (hash(i, Math.round(Math.atan2(ey, ex) * 2), 14) - 0.5) * 2.4;
      if (d < a) { b = a; a = d; k[y * 32 + x] = i; } else if (d < b) b = d;
    });
    e[y * 32 + x] = b - a;
  }
  return (plateMap = { k, e });
}
quad('lava', (px, f) => {
  const { k, e } = plates(), I = (x: number, y: number): number => (((y % 32) + 32) % 32) * 32 + (((x % 32) + 32) % 32);
  const crust = (i: number): boolean => PLATES[k[i]!]![2] === 1 && e[i]! > 2.2;
  const swing = [0, 0.5, 1, 0.5][f & 3]!;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = I(x, y);
    if (crust(i)) {
      const lit = !crust(I(x, y - 1)) || !crust(I(x - 1, y)), low = !crust(I(x, y + 1)) || !crust(I(x + 1, y));
      px(x, y, low ? '#7a3728' : lit ? '#b35f36' : k[i]! % 2 ? '#97482e' : '#8c412b');
    } else {
      const s = Math.sin((x + y * 2) * (TAU / 32) + (k[i]! + swing) * 1.4) + e[i]! * 0.06;
      px(x, y, s > 0.55 ? '#f6bd62' : s > -0.5 ? '#eb9743' : '#d97f3e');
    }
  }
}, '#e08a3f');
T.pit = (p, _f, v = 0) => {
  p.fill('#120f17');
  for (let i = 0; i < 5; i++) p.px(Math.floor(hash(i, v, 43) * 16), Math.floor(hash(i, v + 9, 43) * 16), '#1b1722');
};
TILE_VARIANTS.pit = 2;
T.void = (p, _f, v = 0) => {
  p.fill('#0b0812');
  for (let i = 0; i < 4; i++) p.px(Math.floor(hash(i, v, 44) * 16), Math.floor(hash(i, v + 9, 44) * 16), '#17102a');
  const stars = [[[2, 3, '#e0eef0'], [9, 1, '#74538e'], [13, 6, '#65b7bc'], [5, 10, '#443052'], [11, 13, '#e0eef0']], [[6, 12, '#74538e'], [12, 4, '#443052']], [[4, 6, '#65b7bc'], [10, 9, '#e0eef0'], [14, 14, '#443052']], []] as const;
  for (const [x, y, c] of stars[v % 4]!) p.px(x, y, c);
  if (v === 2) { p.px(10, 8, '#8fa3b8'); p.px(9, 9, '#8fa3b8'); p.px(11, 9, '#8fa3b8'); p.px(10, 10, '#8fa3b8'); }
};
TILE_VARIANTS.void = 4;
T.ice = (p, _f, v = 0) => {
  calm(p, '#c5e2ec', '#b8d9e6', '#d8eef3', 45 + v * 67, 4, 2);
  const lines = [[[2, 6, 4], [8, 12, 5], [10, 4, 3]], [[4, 9, 5], [11, 13, 3]], [[3, 13, 3], [9, 6, 4]]][v % 3]!;
  for (const [x, y, n] of lines) for (let i = 0; i < n!; i++) { p.px(x! + i, y! - i, '#ffffff'); if (i > 0 && i < n! - 1) p.px(x! + i + 1, y! - i, '#a3cfe0'); }
  if (v === 2) { p.line(6, 9, 9, 11, '#8fbcd4'); p.line(9, 11, 12, 10, '#8fbcd4'); p.px(9, 12, '#8fbcd4'); }
};
TILE_VARIANTS.ice = 3;

// ---------------------------------------------------------------- built floors
T.wood_floor = (p) => planksH(p, W, WD, mix(W, WL, 0.5));
T.stone_floor = (p) => slab(p, '#a39f95', '#7f7b72', '#b8b3a6');
T.cave_floor = (p) => {
  ground(p, '#5c5763', '#6b6672', '#4c4753', 46);
  pebbles(p, '#7a7482', '#3d3944', 47, 2);
};
T.carpet = (p) => {
  p.fill('#a8453c');
  p.dither(0, 0, 16, 16, '#9a3c36');
  for (let y = 3; y < 16; y += 8) for (let x = 3; x < 16; x += 8) { p.px(x, y, '#e0a060'); p.px(x + 1, y, '#e0a060'); p.px(x, y + 1, '#e0a060'); p.px(x + 1, y + 1, '#c4693e'); }
};
T.ruin_floor = (p) => {
  slab(p, '#8f9486', '#666b62', '#a7ab9a');
  p.line(2, 3, 5, 6, '#4c5049'); p.line(5, 6, 4, 9, '#4c5049'); p.line(11, 10, 14, 13, '#4c5049');
  p.speckle('#6f9f52', 0.04, 48);
};
T.dock_floor = (p) => {
  planksH(p, '#a08460', '#6e5840', '#b89c78');
  p.rect(0, 7, 16, 1, '#3f6a8a'); p.rect(0, 15, 16, 1, '#3f6a8a');
  p.px(2, 2, '#4c3d2c'); p.px(13, 10, '#4c3d2c');
};

function slab(p: Pix, f: string, fd: string, fl: string): void {
  p.fill(f);
  p.speckle(mix(f, fd, 0.4), 0.1, 49);
  p.speckle(mix(f, fl, 0.6), 0.04, 50);
  const m = mix(f, fl, 0.6);
  p.rect(0, 0, 16, 1, m); p.rect(0, 8, 16, 1, m);
  p.rect(0, 7, 16, 1, fd); p.rect(0, 15, 16, 1, fd);
  for (const [x, y] of [[7, 0], [15, 0], [3, 8], [11, 8]] as const) { p.rect(x, y, 1, 7, fd); p.rect((x + 1) % 16, y + 1, 1, 6, m); }
}

// ---------------------------------------------------------------- themed sets
type Kind = 'slab' | 'rock' | 'plank' | 'ice' | 'marble';
interface Theme { f: string; fd: string; fl: string; a: string; w: string; wd: string; wl: string; kind: Kind; wall: 'brick' | 'rock' | 'plaster' | 'ice' }
const THEME: Record<string, Theme> = {
  d01: { f: '#6f8468', fd: '#55694f', fl: '#8ba07c', a: '#74538e', w: '#4f7058', wd: '#203e35', wl: '#84a274', kind: 'slab', wall: 'brick' },
  d02: { f: '#b9cfd0', fd: '#8fb0b8', fl: '#e0eef0', a: '#3fa9a5', w: '#5a86a8', wd: '#284b73', wl: '#abdcd8', kind: 'slab', wall: 'brick' },
  d03: { f: '#8a6a50', fd: '#6b4f3b', fl: '#a5856a', a: '#f1a64e', w: '#6b4f3b', wd: '#35271f', wl: '#9a7a5e', kind: 'rock', wall: 'rock' },
  d04: { f: '#8fa3b8', fd: '#6c8199', fl: '#b8cbd9', a: '#e0eef0', w: '#56698a', wd: '#394f70', wl: '#a6c8db', kind: 'slab', wall: 'brick' },
  d05: { f: '#dbad68', fd: '#b98a4e', fl: '#f1d69b', a: '#b07a2a', w: '#a8743f', wd: '#80533e', wl: '#e0b877', kind: 'slab', wall: 'brick' },
  d06: { f: '#77708a', fd: '#5a546c', fl: '#958fa6', a: '#e6dfc8', w: '#4d4760', wd: '#2e2a3d', wl: '#7f7894', kind: 'slab', wall: 'brick' },
  d07: { f: '#463f4c', fd: '#302c35', fl: '#5e5666', a: '#f1a64e', w: '#352f3b', wd: '#17141b', wl: '#544c5c', kind: 'rock', wall: 'rock' },
  d08: { f: '#d5cfe0', fd: '#b0a8c4', fl: '#f0ecf5', a: '#65b7bc', w: '#74538e', wd: '#443052', wl: '#a587c0', kind: 'marble', wall: 'brick' },
  veil: { f: '#5a4070', fd: '#443052', fl: '#74538e', a: '#65b7bc', w: '#3a2848', wd: '#1f1528', wl: '#74538e', kind: 'rock', wall: 'rock' },
  cave: { f: '#6e6660', fd: '#575049', fl: '#857d75', a: '#99958b', w: '#544b45', wd: '#2a2523', wl: '#7a7068', kind: 'rock', wall: 'rock' },
  house: { f: W, fd: WD, fl: WL, a: '#a8453c', w: '#e0cfa5', wd: WDD, wl: '#f4efd0', kind: 'plank', wall: 'plaster' },
  icecave: { f: '#a6c8db', fd: '#7fa9c7', fl: '#e0eef0', a: '#ffffff', w: '#5d85ad', wd: '#394f70', wl: '#c5e2ec', kind: 'ice', wall: 'ice' },
};

function themeFloor(p: Pix, id: string, t: Theme): void {
  switch (t.kind) {
    case 'slab': slab(p, t.f, t.fd, t.fl); break;
    case 'rock': ground(p, t.f, mix(t.f, t.fd, 0.6), mix(t.f, t.fl, 0.6), 51); pebbles(p, t.fl, t.fd, 52, 3); break;
    case 'plank': planksH(p, t.f, t.fd, mix(t.f, t.fl, 0.5)); break;
    case 'ice': ground(p, t.f, mix(t.f, t.fd, 0.4), t.fl, 53); for (let i = 0; i < 4; i++) { p.px(3 + i, 7 - i, '#ffffff'); p.px(9 + i, 13 - i, t.fl); } break;
    case 'marble':
      p.fill(t.f);
      p.rect(0, 0, 8, 8, t.fl); p.rect(8, 8, 8, 8, t.fl);
      p.line(1, 5, 5, 2, t.fd); p.line(9, 14, 14, 10, t.fd); p.line(10, 2, 13, 5, mix(t.f, t.fd, 0.5)); p.line(2, 10, 5, 13, mix(t.f, t.fd, 0.5));
      p.rect(0, 15, 16, 1, t.fd); p.rect(15, 0, 1, 16, t.fd);
      break;
  }
  if (id === 'd01') { p.speckle('#4a8348', 0.05, 54); p.px(12, 3, '#74538e'); p.px(3, 13, '#8f6fae'); }
  if (id === 'd02') { p.px(0, 0, t.a); p.px(8, 8, t.a); p.px(4, 8, t.a); p.px(12, 0, t.a); }
  if (id === 'd03') { p.px(4, 4, t.a); p.px(12, 11, t.a); p.px(11, 11, '#f9d77a'); }
  if (id === 'd06') { p.px(3, 5, t.a); p.px(4, 5, t.a); p.px(12, 12, t.a); }
  if (id === 'd07') { p.line(2, 12, 5, 10, '#c4693e'); p.line(5, 10, 6, 7, '#c4693e'); p.px(11, 3, '#f1a64e'); p.px(12, 4, '#c4693e'); }
  if (id === 'veil') { p.line(1, 3, 5, 6, '#3b9aa3'); p.line(5, 6, 9, 5, '#3b9aa3'); p.line(10, 12, 14, 10, '#3b9aa3'); p.px(5, 6, '#8fe0e0'); p.px(14, 10, '#8fe0e0'); }
  if (id === 'd05') { p.px(7, 7, t.a); p.px(15, 15, t.a); p.px(3, 15, t.a); p.px(11, 7, t.a); }
}

function themeFloor2(p: Pix, id: string, t: Theme): void {
  const a = t.a, ad = darken(a, 0.3), al = lighten(a, 0.4);
  if (t.kind === 'plank') {
    // woven rug
    p.fill(a);
    p.dither(0, 0, 16, 16, darken(a, 0.12));
    p.rect(0, 0, 16, 1, '#e0c070'); p.rect(0, 15, 16, 1, '#e0c070'); p.rect(0, 0, 1, 16, '#e0c070'); p.rect(15, 0, 1, 16, '#e0c070');
    p.rect(2, 2, 12, 1, ad); p.rect(2, 13, 12, 1, ad); p.rect(2, 2, 1, 12, ad); p.rect(13, 2, 1, 12, ad);
    p.poly([8, 4, 12, 8, 8, 12, 4, 8], '#e0c070');
    p.poly([8, 6, 10, 8, 8, 10, 6, 8], '#2f6f8f');
    return;
  }
  if (t.kind === 'rock') {
    // flagstone path with accent studs
    p.fill(t.fd);
    for (const [x, y, w, h] of [[1, 1, 7, 6], [9, 1, 6, 5], [1, 8, 5, 7], [7, 7, 8, 8]] as const) {
      p.rect(x, y, w, h, mix(t.f, t.fl, 0.6));
      p.rect(x, y, w, 1, t.fl);
      p.rect(x, y + h - 1, w, 1, t.f);
      p.px(x, y, t.fd); p.px(x + w - 1, y, t.fd); p.px(x, y + h - 1, t.fd); p.px(x + w - 1, y + h - 1, t.fd);
    }
    p.px(4, 3, a); p.px(11, 3, a); p.px(3, 11, a); p.px(10, 10, a); p.px(11, 11, ad);
    if (id === 'veil' || id === 'd07') { p.line(5, 7, 10, 6, a); p.line(6, 0, 7, 6, a); p.line(7, 8, 6, 15, a); }
    return;
  }
  if (t.kind === 'ice') {
    ground(p, '#e0eef0', '#ffffff', '#c5e2ec', 55);
    p.dither(0, 0, 16, 2, t.f); p.dither(0, 14, 16, 2, t.f);
    p.rect(4, 5, 2, 2, t.fd); p.rect(10, 9, 2, 2, t.fd); p.px(4, 7, '#ffffff'); p.px(10, 11, '#ffffff');
    return;
  }
  themeFloor(p, id, t);
  p.rect(1, 1, 14, 14, mix(t.f, t.fl, 0.5));
  p.rect(1, 1, 14, 1, a); p.rect(1, 14, 14, 1, ad); p.rect(1, 1, 1, 14, a); p.rect(14, 1, 1, 14, ad);
  p.rect(3, 3, 10, 10, t.f);
  p.poly([8, 3, 13, 8, 8, 13, 3, 8], a);
  p.poly([8, 5, 11, 8, 8, 11, 5, 8], al);
  p.poly([8, 7, 9, 8, 8, 9, 7, 8], ad);
  p.px(7, 7, ad); p.px(8, 8, ad);
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]] as const) p.px(x, y, ad);
}

function themeWall(p: Pix, id: string, t: Theme): void {
  switch (t.wall) {
    case 'brick': bricks(p, t.w, t.wd, mix(t.w, t.wl, 0.6)); break;
    case 'rock': rocky(p, t.w, t.wd, t.wl); break;
    case 'ice':
      p.fill(t.w);
      p.poly([0, 0, 9, 0, 3, 9, 0, 12], mix(t.w, t.wl, 0.55));
      p.poly([9, 0, 16, 0, 16, 7, 11, 14, 6, 8], mix(t.w, t.wd, 0.3));
      p.line(9, 0, 3, 9, t.wl); p.line(3, 9, 7, 15, t.wl); p.line(11, 14, 16, 7, t.wd);
      p.px(4, 3, '#ffffff'); p.px(5, 2, '#ffffff'); p.px(12, 5, '#ffffff');
      break;
    case 'plaster':
      p.fill(t.w);
      p.speckle(mix(t.w, t.wd, 0.15), 0.08, 56);
      p.rect(0, 0, 16, 3, WD); p.rect(0, 0, 16, 1, WL); p.rect(0, 2, 16, 1, t.wd);
      p.rect(0, 11, 16, 5, W); p.rect(0, 11, 16, 1, WL); p.rect(0, 13, 16, 1, WD);
      for (let x = 3; x < 16; x += 6) p.rect(x, 12, 1, 4, WD);
      break;
  }
  if (id === 'd01') { for (const [x, y, n] of [[3, 1, 6], [11, 0, 9], [13, 6, 4]] as const) for (let i = 0; i < n; i++) p.px(x + (i % 3 === 1 ? 1 : 0), y + i, i % 4 === 2 ? '#a7bd72' : '#37694a'); p.px(6, 9, '#74538e'); p.px(7, 10, '#8f6fae'); }
  if (id === 'd02') { p.rect(0, 5, 16, 1, '#3fa9a5'); p.dither(0, 6, 16, 1, '#75b8cd'); }
  if (id === 'd03') { p.poly([10, 8, 12, 5, 14, 9, 12, 11], '#f1a64e'); p.line(12, 5, 12, 10, '#f9d77a'); p.px(4, 11, '#f1a64e'); p.px(4, 10, '#f9d77a'); }
  if (id === 'd04') { p.px(3, 1, '#e0eef0'); p.px(11, 5, '#e0eef0'); p.px(6, 9, '#e0eef0'); p.dither(0, 12, 16, 1, '#a6c8db'); }
  if (id === 'd05') { for (const [x, y] of [[3, 1], [11, 1], [7, 5], [15, 5], [3, 9], [11, 9]] as const) p.px(x, y, '#f1d69b'); p.rect(0, 8, 16, 1, '#b07a2a'); p.dither(0, 8, 16, 1, '#e0c070'); }
  if (id === 'd06') { p.rect(6, 5, 4, 3, '#e6dfc8'); p.rect(7, 8, 2, 1, '#e6dfc8'); p.px(6, 6, K); p.px(9, 6, K); p.px(7, 8, '#2e2a3d'); }
  if (id === 'd07') { p.line(3, 2, 6, 6, '#c4693e'); p.line(6, 6, 5, 10, '#f1a64e'); p.line(5, 10, 9, 13, '#c4693e'); p.line(11, 3, 13, 7, '#c4693e'); }
  if (id === 'd08') { p.rect(7, 4, 2, 4, '#65b7bc'); p.px(6, 5, '#65b7bc'); p.px(9, 6, '#65b7bc'); p.px(7, 4, '#c8f0f0'); }
  if (id === 'veil') { p.line(2, 13, 5, 8, '#3b9aa3'); p.line(5, 8, 4, 3, '#65b7bc'); p.line(10, 12, 13, 6, '#3b9aa3'); p.px(5, 8, '#c8f0f0'); p.px(13, 6, '#8fe0e0'); }
  raise(p);
}

for (const id of Object.keys(THEME)) {
  const t = THEME[id]!;
  T[`${id}_floor`] = (p) => themeFloor(p, id, t);
  T[`${id}_floor2`] = (p) => themeFloor2(p, id, t);
  T[`${id}_wall`] = (p) => themeWall(p, id, t);
}

// ---------------------------------------------------------------- nature objects
// Light comes from the top-left everywhere: crowns and rocks are lit there and
// fall into shade down-right. Trees have a file of their own: trees.ts.

const BARK = { base: '#7a5a3c', dark: '#553c28', light: '#9c7650' };

T.cactus = (p, _f, v = 0) => {
  const c = '#5f9a4e', l = '#8cc070', d = '#37694a';
  p.rect(6, 3, 4, 12, c); p.rect(7, 2, 2, 1, c); p.rect(6, 3, 1, 12, l); p.rect(9, 3, 1, 12, d); p.px(8, 4, d); p.px(8, 8, d); p.px(8, 12, d);
  if (v !== 1) { p.rect(2, 6, 2, 4, c); p.rect(3, 9, 3, 2, c); p.px(2, 6, l); p.px(2, 7, l); p.px(3, 10, d); }
  p.rect(12, v === 1 ? 4 : 5, 2, v === 1 ? 6 : 5, c); p.rect(10, 9, 3, 2, d); p.px(13, 5, d); p.px(13, 7, d); p.px(12, 5, l);
  for (const [x, y] of [[7, 5], [7, 9], [7, 12], [12, 7]] as const) p.px(x, y, '#f4efd0');
  if (v !== 2) { p.px(7, 1, '#f1a6b4'); p.px(8, 1, '#e0668a'); }
  p.outline(darken(d, 0.5));
};
TILE_VARIANTS.cactus = 3;

function shard(p: Pix, x: number, top: number, w: number, foot: number, c: string, l: string, d: string): void {
  p.poly([x + w / 2, top, x + w, top + w, x + w - 0.5, foot, x + 0.5, foot, x, top + w], c);
  p.poly([x + w / 2, top, x + w / 2, foot, x + 0.5, foot, x, top + w], l);
  p.poly([x + w - 1, top + w, x + w, top + w, x + w - 0.5, foot, x + w - 1.5, foot], d);
}
T.crystal = (p, _f, v = 0) => {
  shard(p, 10, 7, 4, 15, '#3b9aa3', '#65b7bc', '#2a6f86');
  shard(p, 1, 6 + v, 4, 15, '#3b9aa3', '#8fd6d6', '#2a6f86');
  shard(p, 5, 1, 6, 15, '#65b7bc', '#b8ecea', '#3b9aa3');
  p.line(7, 3, 7, 12, '#f4fffb'); p.px(12, 9, '#e3f6f0'); p.px(2, 9 + v, '#f4fffb'); p.px(9, 5, '#8fd6d6');
  p.outline('#1d3f55');
};
TILE_VARIANTS.crystal = 2;
T.stump = (p) => {
  p.rect(4, 9, 8, 5, BARK.base); p.rect(4, 9, 1, 5, BARK.light); p.rect(10, 9, 2, 5, BARK.dark); p.px(7, 11, BARK.dark); p.px(7, 12, BARK.dark);
  p.px(3, 14, BARK.base); p.px(12, 14, BARK.dark); p.rect(4, 14, 8, 1, BARK.dark); p.px(2, 15, BARK.dark);
  p.ell(8, 8.5, 4.5, 2.6, '#d9b684'); p.ell(8, 8.5, 2.8, 1.5, '#c09a66'); p.px(8, 8, '#8f6a42'); p.px(6, 7, '#ecd0a4'); p.px(10, 9, '#a8824f');
  p.px(11, 11, '#6f9f52'); p.px(11, 12, '#6f9f52'); p.px(12, 12, '#8cc070');
  p.outline(darken(BARK.dark, 0.5));
};

// (Cliffs are painted as whole shapes: see terrain.ts.)
T.reeds = (p, _f, v = 0) => {
  const xs = v === 1 ? [[2, 6], [5, 3], [8, 5], [11, 2], [13, 7]] : [[3, 5], [6, 2], [9, 4], [12, 6]];
  for (const [x, y] of xs) {
    p.rect(x!, y! + 3, 1, 12 - y!, '#5f8a4e'); p.rect(x!, y!, 1, 3, '#8f6a42'); p.px(x!, y!, '#c99a68');
    p.px(x! + 1, 11, '#a7bd72'); p.px(x! + 2, 10, '#a7bd72'); p.px(x! - 1, y! + 3, '#3d5a45'); p.px(x! - 1, 14, '#3d5a45');
  }
  p.outline('#2b4034');
};
TILE_VARIANTS.reeds = 2;
function bigFlower(p: Pix, petal: string, petalL: string, eye: string, eyeD: string): void {
  p.rect(8, 8, 1, 6, '#4a8a55'); p.rect(5, 11, 3, 1, '#6fa857'); p.rect(9, 12, 3, 1, '#6fa857'); p.px(5, 10, '#8cc070'); p.px(11, 11, '#8cc070'); p.px(7, 14, '#356b48');
  p.rect(6, 3, 5, 5, petal); p.px(6, 3, null); p.px(10, 3, null); p.px(6, 7, null); p.px(10, 7, null);
  p.rect(7, 2, 3, 1, petalL); p.px(6, 4, petalL); p.px(5, 5, petal); p.px(11, 5, petal); p.px(8, 8, petal);
  p.rect(7, 4, 3, 3, eye); p.px(9, 6, eyeD); p.px(7, 4, lighten(eye, 0.4));
  p.outline(darken('#356b48', 0.5));
}
T.flower = (p, _f, v = 0) => {
  if (v === 1) bigFlower(p, '#f6d76a', '#fbeaa0', '#e59a3a', '#b8692a');
  else if (v === 2) bigFlower(p, '#f4efd0', '#ffffff', '#f6d76a', '#e59a3a');
  else bigFlower(p, '#f1a6b4', '#f8cdd6', '#f6d76a', '#e59a3a');
};
TILE_VARIANTS.flower = 3;
function cap(p: Pix, cx: number, cy: number, rx: number, c: string, d: string, l: string): void {
  p.ell(cx, cy, rx, rx * 0.68, c);
  p.map((x, y, k) => (k === c && p.get(x, y + 1) == null && y > cy ? d : k === c && x < cx - rx * 0.3 && y < cy - 0.4 ? l : undefined));
}
T.mushroom = (p, _f, v = 0) => {
  const [c, d, l] = v === 1 ? ['#b07a3a', '#7a5226', '#d9a860'] : ['#c4493e', '#8f2f33', '#e0766a'];
  p.rect(7, 10, 3, 4, '#f4efd0'); p.px(9, 11, '#c9bca1'); p.px(9, 12, '#c9bca1'); p.px(9, 13, '#c9bca1');
  cap(p, 8.5, 8, 5, c!, d!, l!);
  p.rect(6, 6, 2, 2, '#f4efd0'); p.px(10, 6, '#f4efd0'); p.px(11, 8, '#f4efd0'); p.px(5, 8, '#f4efd0');
  p.rect(3, 13, 2, 2, c!); p.px(3, 13, '#f4efd0'); p.px(4, 15, '#f4efd0'); p.px(4, 14, d!);
  p.outline();
};
TILE_VARIANTS.mushroom = 2;
T.bones = obj((p) => {
  const b = '#e6dfc8', d = '#a89f8a';
  p.rect(3, 4, 6, 4, b); p.rect(4, 3, 4, 1, b); p.rect(4, 8, 4, 2, b); p.px(4, 5, K); p.px(5, 5, K); p.px(7, 5, K); p.px(6, 7, d); p.px(5, 9, d); p.px(7, 9, d); p.rect(3, 7, 1, 1, d);
  p.px(4, 3, '#ffffff'); p.px(3, 4, '#ffffff');
  p.line(8, 13, 13, 9, b); p.px(7, 13, b); p.px(8, 14, b); p.px(13, 8, b); p.px(14, 9, b);
  p.line(3, 12, 6, 14, d);
});
T.corruption = (p) => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      const r = Math.sqrt(dx * dx + dy * dy) + Math.sin(Math.atan2(dy, dx) * 4 + 1) * 1.1 + hash(x, y, 65) * 1.6;
      if (r < 4.5) p.px(x, y, '#74538e');
      else if (r < 6.2) p.px(x, y, '#443052');
      else if (r < 7.4 && (x + y) % 2 === 0) p.px(x, y, '#33233f');
    }
  for (const [x, y] of [[6, 6], [10, 9], [8, 4]] as const) { p.rect(x, y, 2, 2, '#b07fd0'); p.px(x, y, '#e3c8f4'); p.px(x + 1, y + 2, '#33233f'); }
  p.px(4, 10, '#65b7bc'); p.px(11, 5, '#65b7bc');
};
T.rift_crack = (p) => {
  const pts: [number, number][] = [[2, 1], [5, 4], [4, 7], [8, 8], [10, 11], [9, 13], [13, 15]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!;
    p.line(x0 - 1, y0, x1 - 1, y1, '#65e0e8'); p.line(x0 + 1, y0, x1 + 1, y1, '#3b9aa3');
  }
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!; p.line(x0, y0, x1, y1, '#e04fb0'); }
  p.px(4, 7, '#ffd0f0'); p.px(8, 8, '#ffd0f0'); p.px(10, 11, '#ffd0f0');
  p.line(8, 8, 12, 6, '#e04fb0'); p.px(13, 5, '#65e0e8'); p.px(2, 9, '#65e0e8'); p.px(12, 10, '#74538e');
};
T.lilypad = (p, _f, v = 0) => {
  const pad = (cx: number, cy: number, rx: number, ry: number): void => {
    p.ell(cx, cy + 0.6, rx, ry, '#3f7a4e'); p.ell(cx, cy, rx - 0.6, ry - 0.6, '#6fa857');
    p.poly([cx, cy, cx + rx + 1, cy - 2.4, cx + rx + 1, cy + 0.6], '#00000000');
    p.map((x, y, c) => (c === '#00000000' ? null : c === '#6fa857' && x < cx && y < cy - 0.5 && (x + y) % 2 === 0 ? '#9ccf7a' : undefined));
    p.px(cx - 1, cy, '#4a8a55');
  };
  if (v === 1) { pad(5.5, 6, 4.4, 3.4); pad(11, 11.5, 3.6, 2.8); }
  else { pad(8, 8.5, 5.4, 4.2); p.rect(5, 6, 2, 2, '#f4efd0'); p.px(5, 6, '#f1a6b4'); p.px(6, 7, '#f6d76a'); p.px(7, 6, '#f8cdd6'); }
};
TILE_VARIANTS.lilypad = 2;

// ---------------------------------------------------------------- structures
T.fence = obj((p) => {
  p.rect(0, 6, 16, 2, W); p.rect(0, 11, 16, 2, W); p.rect(0, 6, 16, 1, WL); p.rect(0, 8, 16, 1, WDD); p.rect(0, 13, 16, 1, WDD);
  for (const x of [2, 11]) { p.rect(x, 3, 3, 12, WD); p.rect(x, 3, 3, 1, WL); p.rect(x, 4, 1, 11, W); }
});
T.stone_wall = (p) => { bricks(p, '#8a867c', SDD, '#a8a499'); raise(p); };
T.cave_wall = (p) => { rocky(p, '#4f4958', '#221f29', '#6b6672'); raise(p); };
T.ruin_wall = (p) => {
  bricks(p, '#7c8275', '#3f4540', '#9aa08f'); raise(p);
  p.line(10, 0, 8, 5, '#2c302d'); p.line(8, 5, 9, 9, '#2c302d');
  p.speckle('#5f8a4e', 0.06, 66); p.rect(0, 0, 4, 1, '#6f9f52'); p.rect(12, 0, 3, 1, '#6f9f52'); p.px(1, 1, '#6f9f52'); p.px(13, 1, '#4a8348');
};
T.pillar = obj((p) => {
  p.rect(3, 1, 10, 3, SL); p.rect(3, 3, 10, 1, SD); p.rect(5, 4, 6, 9, S); p.rect(5, 4, 1, 9, SL); p.rect(9, 4, 2, 9, SD); p.rect(7, 4, 1, 9, '#a8a499');
  p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(3, 15, 10, 1, SDD); p.rect(5, 4, 6, 1, '#5e5c5a');
});
T.monument = obj((p) => {
  p.poly([8, 0, 11, 3, 11, 13, 5, 13, 5, 3], S); p.poly([8, 0, 8, 13, 5, 13, 5, 3], '#a8a499'); p.rect(10, 3, 1, 10, SD);
  p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(3, 15, 10, 1, SDD);
  p.rect(7, 5, 2, 1, '#65b7bc'); p.px(7, 6, '#65b7bc'); p.rect(7, 7, 2, 1, '#65b7bc'); p.px(8, 8, '#65b7bc'); p.rect(7, 9, 2, 1, '#3b9aa3');
});
T.well = obj((p) => {
  p.rect(2, 2, 1, 8, WD); p.rect(13, 2, 1, 8, WD); p.rect(1, 1, 14, 2, '#a8453c'); p.rect(1, 1, 14, 1, '#c4693e'); p.rect(8, 3, 1, 4, '#e6d5a1');
  p.ell(8, 10, 6.5, 4, S); p.ell(8, 9.5, 4.5, 2.4, '#284b73'); p.rect(6, 9, 3, 1, '#75b8cd');
  p.rect(2, 11, 12, 3, S); p.rect(2, 14, 12, 1, SDD);
  for (const x of [4, 8, 12]) p.rect(x, 12, 1, 2, SD);
  p.rect(2, 11, 12, 1, SL);
});
T.tomb = obj((p) => {
  p.rect(4, 3, 8, 11, S); p.rect(5, 2, 6, 1, S); p.rect(6, 1, 4, 1, SL); p.rect(4, 3, 1, 11, SL); p.rect(11, 3, 1, 11, SD);
  p.rect(7, 5, 2, 5, '#5e5c5a'); p.rect(6, 6, 4, 1, '#5e5c5a'); p.rect(6, 11, 4, 1, SD);
  p.rect(3, 14, 10, 1, '#6b5a45'); p.px(2, 14, '#6f9f52'); p.px(13, 14, '#6f9f52'); p.px(3, 13, '#6f9f52');
});
T.sign_post = obj((p) => {
  p.rect(7, 9, 2, 6, WDD); p.rect(2, 2, 12, 8, W); p.rect(2, 9, 12, 1, WDD); p.rect(2, 2, 12, 1, WL); p.rect(2, 2, 1, 8, WL);
  p.rect(4, 4, 8, 1, '#4f3622'); p.rect(4, 6, 6, 1, '#4f3622'); p.px(13, 3, WD);
});
T.stall = obj((p) => {
  for (let x = 0; x < 16; x++) { const c = Math.floor(x / 2) % 2 ? '#f4efd0' : '#c4493e'; p.rect(x, 1, 1, 5, c); p.px(x, 5, darken(c, 0.25)); if (Math.floor(x / 2) % 2 === 0) p.px(x, 6, '#8f2f33'); }
  p.rect(0, 0, 16, 1, WDD); p.rect(1, 6, 1, 5, WD); p.rect(14, 6, 1, 5, WD);
  p.rect(0, 10, 16, 5, W); p.rect(0, 10, 16, 1, WL); p.rect(0, 12, 16, 1, WD); p.rect(0, 15, 16, 1, WDD);
  p.rect(3, 8, 2, 2, '#e59a3a'); p.rect(6, 8, 2, 2, '#6f9f52'); p.rect(10, 7, 3, 3, '#75b8cd'); p.px(10, 7, '#e3f6f0');
});
T.anvil = obj((p) => {
  const a = '#5e5c6a', l = '#8e8c9a', d = '#33313b';
  p.rect(2, 5, 12, 3, a); p.rect(2, 5, 12, 1, l); p.rect(0, 6, 2, 1, a); p.rect(5, 8, 6, 2, d); p.rect(6, 10, 4, 2, a); p.rect(4, 12, 8, 2, a); p.rect(4, 12, 8, 1, l); p.rect(4, 14, 8, 1, d);
  p.px(13, 5, '#c8c6d4');
});
T.bridge = (p) => {
  planksV(p, W, WD, mix(W, WL, 0.6));
  p.rect(0, 0, 16, 2, WDD); p.rect(0, 14, 16, 2, WDD); p.rect(0, 0, 16, 1, WD); p.rect(0, 2, 16, 1, WL); p.rect(0, 15, 16, 1, '#4f3622');
  p.px(3, 1, '#e0c070'); p.px(11, 1, '#e0c070'); p.px(3, 14, '#e0c070'); p.px(11, 14, '#e0c070');
};
/** The builders' bridge: black iron and scorched planks, the lava showing red through the joints. */
T.bridge_iron = (p, f) => {
  p.fill('#4a3a34');
  for (let x = 0; x < 16; x++) { const k = x % 5; if (k === 0) p.rect(x, 0, 1, 16, (x + f) % 2 ? '#8a3a2a' : '#6e3026'); else if (k === 1) p.rect(x, 0, 1, 16, '#7a5e4c'); else if (k === 4) p.rect(x, 0, 1, 16, '#33272a'); }
  p.rect(0, 0, 16, 3, '#5a5361'); p.rect(0, 0, 16, 1, '#837a86'); p.rect(0, 2, 16, 1, '#231f2b'); p.rect(0, 13, 16, 3, '#5a5361'); p.rect(0, 13, 16, 1, '#837a86'); p.rect(0, 15, 16, 1, '#231f2b');
  for (const x of [2, 10]) { p.px(x, 1, '#b3aab0'); p.px(x, 14, '#b3aab0'); }
};
T.bridge_v = (p) => {
  planksH(p, W, WD, mix(W, WL, 0.6));
  p.rect(0, 0, 2, 16, WDD); p.rect(14, 0, 2, 16, WDD); p.rect(0, 0, 1, 16, WD); p.rect(2, 0, 1, 16, WL); p.rect(15, 0, 1, 16, '#4f3622');
  p.px(1, 3, '#e0c070'); p.px(1, 11, '#e0c070'); p.px(14, 3, '#e0c070'); p.px(14, 11, '#e0c070');
};
T.dock = (p) => {
  planksH(p, '#a08460', '#6e5840', '#b89c78');
  p.rect(0, 13, 16, 2, '#6e5840'); p.rect(0, 15, 16, 1, '#2f4f6e');
  for (const x of [1, 12]) { p.rect(x, 11, 3, 5, '#5a4632'); p.rect(x, 11, 3, 1, '#b89c78'); p.rect(x, 12, 1, 4, '#7a6248'); }
};
T.stairs = (p) => {
  for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 3, mix(SL, '#ffffff', 0.15 - y * 0.012)); p.rect(0, y, 16, 1, '#e6dcc4'); p.rect(0, y + 3, 16, 1, SD); }
  p.rect(0, 0, 1, 16, S); p.rect(15, 0, 1, 16, '#5e5c5a');
};
T.stairs_down = (p) => {
  p.fill('#120f17');
  for (let i = 0; i < 4; i++) {
    const y = i * 4, c = mix('#99958b', '#1c1824', i / 3.4);
    p.rect(1 + i, y, 14 - i * 2, 3, c); p.rect(1 + i, y, 14 - i * 2, 1, lighten(c, 0.25)); p.rect(1 + i, y + 3, 14 - i * 2, 1, darken(c, 0.5));
  }
  p.rect(0, 0, 1, 16, SDD); p.rect(15, 0, 1, 16, SDD);
};
T.cave_entrance = (p) => {
  rocky(p, '#6e6660', '#2a2523', '#99958b'); raise(p);
  p.rect(3, 5, 10, 11, '#0f0c14'); p.rect(4, 3, 8, 2, '#0f0c14'); p.rect(5, 2, 6, 1, '#0f0c14');
  p.rect(4, 14, 8, 2, '#231f2b'); p.dither(4, 13, 8, 1, '#231f2b');
  p.px(3, 5, '#2a2523'); p.px(12, 5, '#2a2523');
};
T.door_tile = (p) => {
  p.fill('#0f0c14');
  p.rect(0, 0, 16, 2, WD); p.rect(0, 0, 16, 1, WL); p.rect(0, 2, 2, 14, WD); p.rect(14, 2, 2, 14, WD); p.rect(0, 2, 1, 14, W); p.rect(15, 2, 1, 14, WDD); p.rect(2, 2, 12, 1, WDD);
  p.rect(2, 14, 12, 2, '#2a2531'); p.dither(2, 13, 12, 1, '#2a2531'); p.dither(2, 3, 12, 1, '#000000');
};
T.gate_open = obj((p) => {
  for (const x of [0, 13]) { p.rect(x, 1, 3, 14, S); p.rect(x, 1, 3, 1, SL); p.rect(x, 2, 1, 13, '#a8a499'); p.rect(x + 2, 2, 1, 13, SD); p.rect(x, 15, 3, 1, SDD); }
  p.rect(3, 3, 1, 11, '#5e5c6a'); p.rect(12, 3, 1, 11, '#5e5c6a'); p.px(3, 2, '#e0c070'); p.px(12, 2, '#e0c070');
  p.px(4, 5, '#5e5c6a'); p.px(11, 5, '#5e5c6a'); p.px(4, 11, '#5e5c6a'); p.px(11, 11, '#5e5c6a');
});
T.rug = (p) => {
  p.rect(1, 2, 14, 12, '#2f6f8f'); p.dither(1, 2, 14, 12, '#2a6482');
  p.rect(1, 2, 14, 1, '#e0c070'); p.rect(1, 13, 14, 1, '#e0c070'); p.rect(2, 4, 12, 1, '#f4efd0'); p.rect(2, 11, 12, 1, '#f4efd0');
  p.poly([8, 5, 11, 8, 8, 11, 5, 8], '#c4493e'); p.px(7, 7, '#e0c070'); p.px(8, 8, '#e0c070');
  for (let x = 1; x < 15; x += 2) { p.px(x, 1, '#f4efd0'); p.px(x, 14, '#f4efd0'); }
};

// ---------------------------------------------------------------- buildings
T.wall_wood = (p) => { planksV(p, '#a8743f', '#80533e', '#c4955a'); raise(p); };
T.wall_stone = (p) => { bricks(p, '#a39f95', '#5e5c5a', '#c9bca1'); raise(p); };
T.wall_sand = (p) => { p.fill('#e0b877'); p.speckle('#cfa462', 0.12, 67); p.speckle('#f1d69b', 0.05, 68); p.line(2, 4, 5, 5, '#b98a50'); p.line(10, 9, 13, 9, '#b98a50'); p.rect(0, 12, 16, 1, '#cfa462'); raise(p); };
T.wall_leaf = (p) => {
  p.fill('#37694a');
  for (let r = 0; r < 4; r++) for (let x = r % 2 ? -2 : 0; x < 16; x += 4) { const y = r * 4; p.rect(x, y, 3, 3, '#4a8a55'); p.px(x + 1, y, '#7fb86a'); p.px(x + 1, y + 3, '#203e35'); p.px(x + 1, y + 1, '#37694a'); }
  raise(p);
};
T.wall_reed = (p) => {
  p.fill('#b9a55e');
  for (let x = 0; x < 16; x += 2) { p.rect(x, 0, 1, 16, hash(x, 0, 69) < 0.5 ? '#cdbb72' : '#a7bd72'); p.rect(x + 1, 0, 1, 16, '#8f8046'); }
  p.rect(0, 4, 16, 1, '#6b4a2f'); p.rect(0, 11, 16, 1, '#6b4a2f'); p.dither(0, 5, 16, 1, '#6e6336');
  raise(p);
};
T.wall_ember = (p) => { bricks(p, '#4a4050', '#221f29', '#655c6e'); p.px(7, 3, '#f1a64e'); p.px(3, 7, '#c4693e'); p.px(11, 7, '#f1a64e'); p.px(15, 11, '#c4693e'); p.rect(4, 11, 3, 1, '#c4693e'); raise(p); };
T.wall_log = (p) => {
  p.fill('#8f6a42');
  for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 1, '#b58a5a'); p.rect(0, y + 1, 16, 1, '#a57a52'); p.rect(0, y + 3, 16, 1, '#4f3622'); p.px((y * 3 + 5) % 16, y + 2, '#6b4a2f'); p.px((y * 3 + 6) % 16, y + 2, '#6b4a2f'); }
  raise(p);
};
function windowOn(p: Pix, frame: string, frameL: string): void {
  p.rect(3, 3, 10, 9, frame); p.rect(3, 3, 10, 1, frameL);
  p.rect(4, 4, 8, 7, '#284b73'); p.rect(4, 4, 8, 3, '#3f7ea8'); p.line(5, 8, 8, 5, '#abdcd8'); p.line(9, 9, 10, 8, '#75b8cd');
  p.rect(7, 4, 2, 7, frame); p.rect(4, 7, 8, 1, frame);
  p.rect(2, 12, 12, 1, frameL); p.rect(2, 13, 12, 1, darken(frame, 0.3));
}
T.window_wood = (p) => { T.wall_wood!(p, 0); windowOn(p, '#6b4a2f', '#d2a877'); };
T.window_stone = (p) => { T.wall_stone!(p, 0); windowOn(p, '#5e5c5a', '#c9bca1'); };
function roof(p: Pix, base: string, dark: string, light: string): void {
  // overlapping shingle rows: shadow under the row above, bright lower lip
  for (let r = 0; r < 4; r++) {
    const y = r * 4;
    p.rect(0, y, 16, 1, dark);
    p.rect(0, y + 1, 16, 1, mix(base, dark, 0.45));
    p.rect(0, y + 2, 16, 1, base);
    p.rect(0, y + 3, 16, 1, light);
    for (let x = r % 2 ? 2 : 0; x < 16; x += 4) { p.px(x, y + 2, dark); p.px(x, y + 3, dark); p.px((x + 1) % 16, y + 3, base); p.px((x + 3) % 16, y + 3, base); }
  }
  p.speckle(mix(base, dark, 0.3), 0.04, 70);
}
T.roof_red = (p) => roof(p, '#b8493c', '#7a2f33', '#d9735a');
T.roof_blue = (p) => roof(p, '#4a6fa5', '#2f456e', '#75a0cd');
T.roof_stone = (p) => roof(p, '#8a867c', '#55534f', '#b3ab9a');
T.roof_sand = (p) => roof(p, '#cf9a58', '#80533e', '#f1d69b');
T.roof_ember = (p) => { roof(p, '#4a4050', '#221f29', '#6e6478'); p.px(5, 6, '#f1a64e'); p.px(12, 13, '#c4693e'); p.px(9, 2, '#c4693e'); };
T.roof_snow = (p) => { roof(p, '#e0eef0', '#a6c8db', '#ffffff'); p.speckle('#cfe2e8', 0.08, 71); };
T.roof_thatch = (p) => {
  p.fill('#d2b25e');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const h = hash(x, y >> 1, 72); if (h < 0.3) p.px(x, y, '#b08f44'); else if (h > 0.8) p.px(x, y, '#ecd68a'); }
  for (let y = 4; y < 16; y += 5) { p.rect(0, y, 16, 1, '#8a6d33'); p.dither(0, y + 1, 16, 1, '#b08f44'); }
};
T.roof_leaf = (p) => {
  p.fill('#203e35');
  for (let r = 0; r < 4; r++) for (let x = r % 2 ? -3 : 0; x < 16; x += 6) { const y = r * 4; p.ell(x + 2.5, y + 1.5, 3, 2.2, '#4a8a55'); p.rect(x + 1, y, 3, 1, '#7fb86a'); p.px(x + 2, y + 2, '#37694a'); }
};
T.chimney = obj((p) => {
  p.rect(4, 5, 8, 10, '#a35a48'); p.rect(3, 3, 10, 3, '#8a867c'); p.rect(3, 3, 10, 1, '#c9bca1'); p.rect(5, 4, 6, 1, K);
  for (let y = 7; y < 15; y += 3) { p.rect(4, y, 8, 1, '#6e3a33'); p.px(y % 2 ? 7 : 9, y + 1, '#6e3a33'); p.px(y % 2 ? 7 : 9, y + 2, '#6e3a33'); }
  p.rect(10, 6, 2, 9, '#7d4238'); p.px(7, 1, '#e0eef0'); p.px(8, 0, '#c5d5dc'); p.px(9, 1, '#c5d5dc');
});

// ---------------------------------------------------------------- furniture
T.table = obj((p) => {
  p.rect(1, 4, 14, 6, W); p.rect(1, 4, 14, 1, WL); p.rect(1, 9, 14, 2, WD); p.rect(1, 11, 14, 1, WDD);
  p.rect(2, 12, 2, 3, WDD); p.rect(12, 12, 2, 3, WDD); p.rect(4, 6, 5, 1, WD); p.rect(9, 7, 4, 1, WD);
  p.rect(10, 5, 2, 2, '#f4efd0'); p.px(10, 5, '#ffffff');
});
T.bed = obj((p) => {
  p.rect(2, 1, 12, 14, WD); p.rect(2, 1, 12, 2, W); p.rect(2, 1, 12, 1, WL);
  p.rect(3, 3, 10, 4, '#f4efd0'); p.rect(4, 4, 8, 2, '#ffffff'); p.rect(3, 6, 10, 1, '#c9bca1');
  p.rect(3, 7, 10, 7, '#4a6fa5'); p.rect(3, 7, 10, 1, '#75a0cd'); p.dither(3, 9, 10, 4, '#3f5f93'); p.rect(3, 13, 10, 1, '#2f456e'); p.rect(2, 14, 12, 1, WDD);
});
T.shelf = obj((p) => {
  p.rect(1, 1, 14, 14, WD); p.rect(1, 1, 14, 1, WL); p.rect(2, 2, 12, 5, '#4f3622'); p.rect(2, 8, 12, 5, '#4f3622'); p.rect(1, 7, 14, 1, W); p.rect(1, 13, 14, 1, W); p.rect(1, 15, 14, 1, WDD);
  p.rect(3, 4, 2, 3, '#c4493e'); p.px(3, 4, '#e59a7a'); p.rect(6, 3, 3, 4, '#75b8cd'); p.px(6, 3, '#e3f6f0'); p.rect(10, 5, 3, 2, '#e0c070');
  p.rect(3, 10, 3, 3, '#a7bd72'); p.rect(7, 11, 2, 2, '#f4efd0'); p.rect(10, 9, 2, 4, '#74538e'); p.px(10, 9, '#b07fd0');
});
T.counter = obj((p) => {
  p.rect(0, 3, 16, 5, WL); p.rect(0, 3, 16, 1, '#ecd0a4'); p.rect(0, 7, 16, 1, W);
  p.rect(0, 8, 16, 7, WD); p.rect(0, 8, 16, 1, WDD); for (let x = 3; x < 16; x += 5) p.rect(x, 9, 1, 6, WDD); p.rect(0, 15, 16, 1, '#4f3622');
});
T.barrel = obj((p) => {
  p.rect(3, 4, 10, 10, W); p.rect(4, 14, 8, 1, WD); p.ell(8, 4, 5, 2.2, WD); p.ell(8, 4, 4, 1.4, WL); p.px(8, 4, WD);
  p.rect(3, 4, 1, 10, WL); p.rect(11, 5, 2, 9, WD); for (const x of [6, 9]) p.rect(x, 6, 1, 8, WD);
  p.rect(3, 7, 10, 1, '#5e5c6a'); p.rect(3, 11, 10, 1, '#5e5c6a'); p.px(4, 7, '#a8a6b4'); p.px(4, 11, '#a8a6b4');
});
T.crate = obj((p) => {
  p.rect(2, 2, 12, 5, WL); p.rect(2, 2, 12, 1, '#ecd0a4'); p.rect(2, 7, 12, 7, W); p.rect(2, 7, 12, 1, WDD); p.rect(2, 14, 12, 1, WDD);
  p.rect(2, 7, 1, 7, WD); p.rect(13, 7, 1, 7, WD); p.line(3, 8, 12, 13, WD); p.line(12, 8, 3, 13, WD); p.rect(4, 4, 8, 1, W); p.px(3, 3, WD); p.px(12, 3, WD);
});
T.pot = obj((p) => {
  p.ball(8, 10, 5, 4.6, '#b8694a', '#7a3f33', '#e09a70'); p.rect(5, 4, 6, 2, '#b8694a'); p.rect(5, 4, 6, 1, '#e09a70'); p.rect(6, 5, 4, 1, K);
  p.rect(4, 9, 8, 1, '#f1d69b'); p.dither(4, 10, 8, 1, '#f1d69b');
});
T.fireplace = (p) => {
  bricks(p, '#8a867c', SDD, '#a8a499'); raise(p);
  p.rect(0, 0, 16, 2, '#c9bca1'); p.rect(0, 2, 16, 1, '#5e5c5a');
  p.rect(3, 6, 10, 10, '#17141b'); p.rect(4, 5, 8, 1, '#17141b');
  p.rect(5, 14, 6, 1, '#6b4a2f'); p.poly([5, 14, 6, 10, 8, 12, 9, 8, 11, 14], '#c4693e'); p.poly([6, 14, 8, 11, 10, 14], '#f1a64e'); p.px(8, 13, '#f9d77a'); p.px(7, 13, '#f9d77a');
};
T.bookshelf = obj((p) => {
  p.rect(1, 1, 14, 14, WD); p.rect(1, 1, 14, 1, WL); p.rect(1, 15, 14, 1, WDD);
  for (const y0 of [2, 8]) {
    p.rect(2, y0, 12, 5, '#33261c');
    let x = 2;
    for (let i = 0; x < 14; i++) {
      const w = 1 + Math.floor(hash(i, y0, 73) * 2), h = 3 + Math.floor(hash(i, y0, 74) * 2.9);
      const c = ['#c4493e', '#4a6fa5', '#5f9a4e', '#e0c070', '#74538e', '#f4efd0'][Math.floor(hash(i, y0, 75) * 6)]!;
      p.rect(x, y0 + 5 - h, Math.min(w, 14 - x), h, c); p.px(x, y0 + 5 - h, lighten(c, 0.4));
      x += w;
    }
    p.rect(1, y0 + 5, 14, 1, W);
  }
});
T.machine = obj((p) => {
  const b = '#b8862f', bd = '#7a5522', bl = '#f1d69b';
  p.rect(1, 3, 14, 11, '#5e5c6a'); p.rect(1, 3, 14, 1, '#a8a6b4'); p.rect(1, 13, 14, 2, '#33313b'); p.rect(13, 4, 2, 9, '#45434f');
  p.ell(5.5, 8, 3, 3, b); p.ell(5.5, 8, 1.2, 1.2, bd); p.px(5, 5, bl); p.px(3, 8, bl); p.px(8, 8, bd); p.px(5, 10, bd);
  p.rect(10, 5, 3, 2, '#17141b'); p.px(10, 5, '#65e0e8'); p.px(12, 6, '#f1a64e'); p.rect(10, 9, 3, 3, b); p.rect(10, 9, 3, 1, bl); p.px(11, 10, bd);
  p.rect(3, 0, 2, 3, b); p.rect(3, 0, 2, 1, bl); p.rect(9, 1, 5, 2, bd); p.rect(9, 1, 5, 1, b);
});

// Dungeon / cave / Veil sets and their decoration (art/tiles_dungeon.ts) replace the simple themed painters above.
registerDungeonTiles(TILE_PAINTERS);
// Settlement art (art/tiles_buildings.ts): buildings, structures, furniture and house interiors replace the plain painters above.
Object.assign(TILE_PAINTERS, BUILDING_PAINTERS);

// ---------------------------------------------------------------- decoration (group 'decor')
// Small scenery for dressing maps. Unless noted these sit on the objects layer
// over any ground and are walkable; see src/core/tileset.ts for terrain.
const OUT_LEAF = '#1f3a2c', OUT_WOOD = '#33241a';
T.grass_tuft = (p, _f, v = 0) => {
  const c = v === 1 ? [[5, 9], [10, 12], [8, 6]] : [[7, 11], [11, 8], [4, 7]];
  for (const [x, y] of c) { clump(p, x!, y!, '#4f8f4a', '#c2d98a'); p.px(x!, y! - 3, '#9ccf7a'); p.px(x! - 1, y! - 1, '#6fa857'); p.px(x! + 1, y! - 1, '#6fa857'); }
};
TILE_VARIANTS.grass_tuft = 2;
T.clover = (p, _f, v = 0) => {
  for (const [x, y] of v === 1 ? [[4, 5], [10, 4], [7, 10], [12, 11], [3, 12]] as const : [[5, 4], [11, 6], [4, 10], [9, 12]] as const) {
    p.px(x, y, '#3f7a4e'); p.px(x - 1, y, '#6fa857'); p.px(x + 1, y, '#6fa857'); p.px(x, y - 1, '#8cc070'); p.px(x, y + 1, '#4a8a55');
  }
  if (v === 0) { p.px(8, 8, '#f4efd0'); p.px(8, 7, '#ffffff'); p.px(8, 9, '#4a8a55'); }
};
TILE_VARIANTS.clover = 2;
function stemFlower(p: Pix, x: number, y: number, h: number, c: string, l: string, eye: string): void {
  p.rect(x, y + 1, 1, h, '#4a8a55'); p.px(x - 1, y + h - 1, '#6fa857'); p.px(x + 1, y + h - 2, '#6fa857');
  p.px(x, y - 1, l); p.px(x - 1, y, c); p.px(x + 1, y, c); p.px(x, y + 1, c); p.px(x, y, eye);
}
function flowers(id: string, c: string, l: string, eye: string): void {
  T[id] = (p, _f, v = 0) => {
    for (const [x, y, h] of v === 1 ? [[4, 5, 5], [9, 8, 4], [12, 4, 6]] as const : [[5, 7, 4], [10, 4, 6], [12, 10, 3], [3, 11, 3]] as const) stemFlower(p, x, y, h, c, l, eye);
    p.outline(OUT_LEAF);
  };
  TILE_VARIANTS[id] = 2;
}
flowers('flower_red', '#c4493e', '#e0766a', '#f6d76a');
flowers('flower_blue', '#4a82ad', '#8fbfe0', '#f4efd0');
flowers('flower_white', '#f4efd0', '#ffffff', '#f6d76a');
T.tall_reeds = (p, _f, v = 0) => {
  for (let i = 0; i < 7; i++) {
    const x = 1 + i * 2 + (i % 2 ? v : 0), top = 1 + Math.floor(hash(i, v, 200) * 5);
    p.rect(x, top, 1, 16 - top, i % 2 ? '#5f8a4e' : '#7a9a56'); p.px(x, top, '#c2d98a');
    if (i % 3 === 0) { p.px(x + 1, top + 3, '#a7bd72'); p.px(x + 2, top + 2, '#a7bd72'); }
    if (i % 3 === 1) p.rect(x, top, 1, 3, '#8f6a42');
  }
  p.outline('#2b4034');
};
TILE_VARIANTS.tall_reeds = 2;
T.cattail = (p, _f, v = 0) => {
  for (const [x, y] of v === 1 ? [[4, 3], [9, 1], [12, 5]] as const : [[5, 2], [10, 4]] as const) {
    p.rect(x, y + 4, 1, 12 - y, '#5f8a4e'); p.rect(x, y, 2, 4, '#7a4a2a'); p.px(x, y, '#a8703f'); p.px(x, y - 1, '#c2d98a');
    p.line(x - 1, 15, x - 3, 9, '#7a9a56'); p.line(x + 2, 15, x + 3, 10, '#4a7a48');
  }
  p.outline('#2b4034');
};
TILE_VARIANTS.cattail = 2;
T.starfish = (p) => {
  const c = '#e0766a', l = '#f6b09a';
  p.line(8, 4, 8, 8, c); p.line(4, 7, 8, 8, c); p.line(12, 7, 8, 8, c); p.line(5, 12, 8, 8, c); p.line(11, 12, 8, 8, c);
  p.rect(7, 7, 3, 3, c); p.px(8, 5, l); p.px(6, 8, l); p.px(8, 8, l); p.px(10, 8, l);
  p.outline('#7a3a33');
};
T.ice_shard = (p, _f, v = 0) => {
  shard(p, 10, 8, 4, 15, '#a6c8db', '#d8eef3', '#7fa9c7');
  shard(p, 4 - v, 2 + v, 6, 15, '#c5e2ec', '#f4fffb', '#8fb4cc');
  shard(p, 1, 9, 3, 15, '#a6c8db', '#e6f1f2', '#7fa9c7');
  p.px(6, 5 + v, '#ffffff'); p.px(11, 10, '#ffffff');
  p.outline('#395a78');
};
TILE_VARIANTS.ice_shard = 2;
T.dead_bush = (p, _f, v = 0) => {
  const c = '#8a705a', d = '#5a4638';
  p.line(8, 14, 8, 9, d); p.line(8, 10, 4, 6, c); p.line(8, 9, 12, 5, c); p.line(8, 11, 3, 10, c); p.line(8, 11, 13, 9, c); p.line(6, 8, 6, 4, c); p.line(10, 7, 11, 3, c);
  if (v === 1) { p.line(4, 6, 2, 5, c); p.px(13, 9, d); p.px(12, 12, c); } else { p.line(12, 5, 14, 6, c); p.px(3, 10, d); }
  p.px(8, 14, d); p.px(7, 14, d);
  p.outline('#2f241f');
};
TILE_VARIANTS.dead_bush = 2;
// hay_bale lives in tiles_buildings.ts (town props)
T.pumpkin = (p, _f, v = 0) => {
  const one = (cx: number, cy: number, r: number): void => {
    p.ball(cx, cy, r, r * 0.8, '#e08a36', '#a85a26', '#f6b860');
    p.rect(Math.floor(cx), Math.floor(cy - r * 0.8), 1, Math.ceil(r * 1.5), '#c06e2a'); p.px(Math.floor(cx), Math.floor(cy - r * 0.8) - 1, '#4a8a55'); p.px(Math.floor(cx) + 1, Math.floor(cy - r * 0.8) - 2, '#6fa857');
  };
  if (v === 1) { one(5.5, 9, 3.6); one(11, 11.5, 3); } else one(8, 9.5, 5);
  p.px(3, 13, '#4a8a55'); p.px(2, 12, '#6fa857'); p.px(13, 14, '#4a8a55'); p.px(14, 13, '#6fa857');
  p.outline('#3f2a1c');
};
TILE_VARIANTS.pumpkin = 2;
function crop(id: string, stage: number): void {
  T[id] = (p, _f, v = 0) => {
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 4; i++) {
        const x = 2 + i * 4 + ((r + v) % 2), y = 7 + r * 8;
        if (stage === 0) { p.px(x, y, '#4a8a55'); p.px(x, y - 1, '#6fa857'); p.px(x + 1, y - 2, '#9ccf7a'); p.px(x - 1, y - 2, '#8cc070'); }
        if (stage === 1) { p.rect(x, y - 4, 1, 5, '#4a8a55'); p.px(x - 1, y - 2, '#6fa857'); p.px(x + 1, y - 3, '#6fa857'); p.px(x - 1, y - 4, '#8cc070'); p.px(x + 1, y - 5, '#9ccf7a'); p.px(x, y - 5, '#6fa857'); }
        if (stage === 2) { p.rect(x, y - 3, 1, 4, '#b8963a'); p.rect(x, y - 6, 1, 3, '#e6c45a'); p.px(x - 1, y - 5, '#f0d880'); p.px(x + 1, y - 4, '#d9a83a'); p.px(x, y - 7, '#f8e8a0'); p.px(x + 1, y - 1, '#8a9a4a'); }
      }
    p.outline(stage === 2 ? '#4a3a1c' : OUT_LEAF);
  };
  TILE_VARIANTS[id] = 2;
}
crop('crop_sprout', 0); crop('crop_young', 1); crop('crop_ripe', 2);
T.sunflower = (p, _f, v = 0) => {
  const x = v === 1 ? 7 : 8;
  p.rect(x, 7, 1, 8, '#4a8a55'); p.rect(x - 3, 11, 3, 1, '#6fa857'); p.px(x - 3, 10, '#8cc070'); p.rect(x + 1, 12, 3, 1, '#4a8a55'); p.px(x + 3, 11, '#6fa857');
  p.ell(x + 0.5, 4.5, 4, 4, '#f6d040'); p.map((px, py, c) => (c === '#f6d040' && (px + py) % 2 === 0 && Math.hypot(px + 0.5 - x - 0.5, py - 4) > 2.6 ? '#e0a020' : undefined));
  p.ell(x + 0.5, 4.5, 2, 2, '#7a4a2a'); p.px(x, 4, '#a8703f'); p.px(x - 1, 1, '#fbeaa0'); p.px(x, 1, '#fbeaa0');
  p.outline('#3a2a14');
};
TILE_VARIANTS.sunflower = 2;
T.fern = (p, _f, v = 0) => {
  for (const [dx, len] of v === 1 ? [[-1, 6], [1, 5], [-0.4, 7], [0.5, 6]] as const : [[-1, 5], [1, 6], [-0.3, 6], [0.4, 7]] as const)
    for (let i = 0; i <= len; i++) {
      const x = 8 + Math.round(dx * i), y = 14 - Math.round(i * 1.4 - (i * i) / (len * 1.6));
      p.px(x, y, i > len - 2 ? '#9ccf7a' : '#4a8a55'); if (i > 0 && i < len) { p.px(x + (dx < 0 ? -1 : 1), y, '#6fa857'); if (i % 2) p.px(x, y - 1, '#6fa857'); }
    }
  p.outline(OUT_LEAF);
};
TILE_VARIANTS.fern = 2;
T.toadstools = (p, _f, v = 0) => {
  const one = (x: number, y: number, w: number, c: string, d: string): void => { p.rect(x + (w >> 1), y + 2, 1, 3, '#f4efd0'); p.rect(x, y, w, 2, c); p.rect(x + 1, y - 1, w - 2, 1, c); p.rect(x, y + 1, w, 1, d); p.px(x + 1, y - 1, '#f4efd0'); p.px(x + w - 2, y, '#f4efd0'); };
  if (v === 1) { one(3, 6, 5, '#8a6ab0', '#5a4070'); one(9, 9, 5, '#a587c0', '#74538e'); one(6, 11, 3, '#8a6ab0', '#5a4070'); }
  else { one(2, 8, 5, '#d9a860', '#a8703f'); one(8, 5, 6, '#e0b877', '#b07a3a'); one(11, 11, 3, '#d9a860', '#a8703f'); }
  p.outline(OUT_WOOD);
};
TILE_VARIANTS.toadstools = 2;
/** Look of a vine wall that hangs over rock painted beneath it: only the leaves. */
export const OVER_ROCK = 32;
T.vine_wall = (p, _f, v = 0) => {
  if (v & OVER_ROCK) {
    // creepers come over the lip here and there, each strand of its own length, rock between them
    for (const [x, y, n, side] of ([[[1, 1, 5, 1], [4, 0, 11, -1], [7, 1, 4, 1], [10, 0, 8, 1], [14, 2, 5, -1]], [[2, 0, 9, 1], [6, 2, 4, -1], [9, 0, 5, 1], [12, 0, 12, -1]]] as const)[v & 1]!) {
      for (let j = 0; j < n; j++) {
        const X = x + [0, 0, 1, 1, 0, 0, 0, 1][j % 8]! * side;
        p.px(X, y + j, j % 3 === 0 ? '#2c5a41' : '#3f7a4e');
        if (j < n - 1) { const s = j % 2 ? 1 : -1; p.px(X + s, y + j, j % 4 < 2 ? '#8cc070' : '#5f9f57'); if (j < 3) p.px(X - s, y + j, '#4a8a55'); if (j % 4 === 1) p.px(X + s, y + j + 1, '#2c5a41'); }
      }
      // a small cushion where it grows out of the lip
      p.rect(x - 1, y, 3, 1, '#6fa857'); p.px(x, y, '#a9d07c');
    }
    for (const [x, y] of v & 1 ? [[3, 5], [11, 8]] : [[5, 7], [11, 4]]) p.px(x!, y!, v & 1 ? '#f1a6b4' : '#f4efd0');
    return;
  }
  { bricks(p, '#8a867c', SDD, '#a8a499'); raise(p); }
  v &= 15;
  // leaves pour over the top and trail down in ropes
  for (let x = 0; x < 16; x++) {
    const n = 3 + Math.floor(hash(x >> 1, v, 220) * 9);
    for (let y = 0; y < n; y++) {
      const h = hash(x, y, 221 + v);
      if (y < 3 || (x >> 1) % 2 === 0 || h < 0.3) p.px(x, y, h < 0.25 ? '#8cc070' : h < 0.6 ? '#4a8a55' : h < 0.9 ? '#3f7a4e' : '#2c5a41');
    }
  }
  p.rect(0, 0, 16, 1, '#6fa857'); for (const [x, y] of [[3, 5], [11, 3], [7, 9]] as const) p.px(x, y, v ? '#f1a6b4' : '#f4efd0');
};
TILE_VARIANTS.vine_wall = 2;
T.cracked_earth = (p, _f, v = 0) => {
  const d = '#00000038', l = '#ffffff30';
  const seg = (pts: number[]): void => { for (let i = 0; i + 3 < pts.length; i += 2) { p.line(pts[i]! + 1, pts[i + 1]! + 1, pts[i + 2]! + 1, pts[i + 3]! + 1, l); } for (let i = 0; i + 3 < pts.length; i += 2) p.line(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!, d); };
  if (v === 1) { seg([2, 3, 6, 6, 5, 10, 9, 13]); seg([6, 6, 11, 5, 14, 8]); seg([5, 10, 2, 12]); }
  else { seg([8, 1, 7, 5, 10, 8, 9, 14]); seg([7, 5, 3, 7, 1, 11]); seg([10, 8, 14, 10]); }
};
TILE_VARIANTS.cracked_earth = 2;
T.stepping_stone = (p, _f, v = 0) => {
  const s = (cx: number, cy: number, rx: number, ry: number): void => {
    p.ell(cx + 0.6, cy + 1.2, rx, ry, '#2f5f84'); p.ell(cx, cy, rx, ry, '#8f8b81'); p.ell(cx - 0.4, cy - 0.6, rx - 0.8, ry - 0.9, '#aaa699');
    p.px(cx - rx * 0.4, cy - ry * 0.5, '#d5d0c0'); p.px(cx - rx * 0.4 + 1, cy - ry * 0.5, '#d5d0c0'); p.px(cx + 1, cy + 1, '#747067');
  };
  if (v === 1) { s(5.5, 6, 4, 3); s(11, 11, 3.6, 2.8); } else s(8, 8, 5.6, 4.4);
  p.px(2, 12, '#e3f6f0'); p.px(3, 12, '#a9dcda'); p.px(13, 4, '#a9dcda');
};
TILE_VARIANTS.stepping_stone = 2;
T.cliff_stairs = (p) => {
  for (let i = 0; i < 4; i++) {
    const y = i * 4, c = mix('#a39f94', '#8a8378', i / 3);
    p.rect(0, y, 16, 3, c); p.rect(0, y, 16, 1, lighten(c, 0.3)); p.rect(0, y + 3, 16, 1, '#5a554f');
    p.px(3 + i * 3, y + 1, darken(c, 0.2)); p.px(11 - i * 2, y + 2, darken(c, 0.2));
  }
  p.rect(0, 0, 2, 16, '#8a8378'); p.rect(0, 0, 1, 16, '#b3aa98'); p.rect(14, 0, 2, 16, '#6e695f'); p.rect(15, 0, 1, 16, '#5a554f');
  p.px(1, 3, '#5a554f'); p.px(1, 11, '#5a554f'); p.px(14, 7, '#5a554f');
};
T.ember_bloom = (p, f) => {
  p.rect(8, 9, 1, 5, '#5e5666'); p.px(7, 12, '#7a7184'); p.px(9, 11, '#7a7184'); p.px(6, 13, '#463f4c');
  p.px(8, 6, '#f1a64e'); p.px(7, 7, '#c4693e'); p.px(9, 7, '#c4693e'); p.px(8, 8, '#c4693e'); p.px(8, 7, f % 2 ? '#fff3c0' : '#fbe08a');
  p.px(8, 5, '#fbe08a'); p.px(6, 6, '#e0668a'); p.px(10, 6, '#e0668a');
  if (f % 2) p.px(10, 3, '#f1a64e'); else p.px(6, 4, '#c4693e');
  p.outline('#17141b');
};
T.veil_bloom = (p, f) => {
  p.rect(8, 9, 1, 5, '#3b7f93'); p.px(7, 12, '#65b7bc'); p.px(9, 11, '#65b7bc');
  p.px(8, 5, '#c8a8e8'); p.px(6, 7, '#b07fd0'); p.px(10, 7, '#b07fd0'); p.px(7, 6, '#c8a8e8'); p.px(9, 6, '#c8a8e8'); p.px(7, 8, '#8f6fae'); p.px(9, 8, '#8f6fae'); p.px(8, 8, '#8f6fae');
  p.px(8, 7, f % 2 ? '#f4fffb' : '#b8f0ec'); p.px(8, 6, '#8fe0e0');
  if (f % 2) p.px(11, 4, '#8fe0e0'); else p.px(5, 5, '#8fe0e0');
  p.outline('#1f1528');
};
T.snowman = (p) => {
  p.ball(8, 11, 4.6, 3.8, '#e6f1f2', '#b9d5e2', '#ffffff'); p.ball(8, 5.5, 3.2, 3, '#e6f1f2', '#b9d5e2', '#ffffff');
  p.px(7, 5, K); p.px(9, 5, K); p.px(8, 6, '#e59a3a'); p.px(9, 6, '#e59a3a'); p.rect(6, 8, 5, 1, '#c4493e'); p.px(10, 9, '#8f2f33'); p.px(10, 10, '#c4493e');
  p.px(8, 11, K); p.px(8, 13, K); p.line(3, 9, 1, 7, '#7a5a3c'); p.line(13, 9, 15, 7, '#7a5a3c');
  p.outline('#395a78');
};
