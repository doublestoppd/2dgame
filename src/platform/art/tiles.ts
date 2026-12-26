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
// Ground ids come in a few look-alike VARIANTS (TILE_VARIANTS): the renderer
// picks one per map cell from a position hash, so a big field is mostly calm
// with a tuft, pebble or flower here and there instead of one repeated stamp.
// Painters get the variant as their third argument (0 = the plain look).

/** Main colour of each natural ground id (the edge blender in autotile.ts reads these). */
export const GROUND_BASE: Record<string, string> = {
  grass: '#a5c46e', grass_flowers: '#a5c46e', tallgrass: '#8db45c', plains: '#c3c67c', dirt_path: '#e3cf9c', sand: '#dbad68', dune: '#dbad68',
  snow: '#e6f1f2', snow_path: '#c2d9e4', marsh: '#78916c', marsh_grass: '#78916c', moss: '#739a58', highland: '#99958b', ash: '#4a4550', obsidian: '#302c35',
  farm: '#8a6240', veil_ground: '#5a4070', veil_grass: '#5a4070', cobble: '#99958b',
  water: '#4a82ad', shallows: '#75b8cd', current: '#3f7ea8', poison: '#5b7a3f', blackwater: '#2c2b31', lava: '#d07a3c', pit: '#120f17', void: '#0b0812', ice: '#c5e2ec',
};
/** How many looks a tile id has (missing = 1). */
export const TILE_VARIANTS: Record<string, number> = {};
/** Tree id -> the foreground id that holds its upper half (drawn in the cell above). */
export const TILE_TOPS: Record<string, string> = {
  tree: 'tree_canopy', pine: 'pine_canopy', snow_pine: 'snow_canopy', veil_tree: 'veil_canopy',
  swamp_tree: 'swamp_canopy', palm: 'palm_canopy', dead_tree: 'dead_canopy',
};
/** Variant bit set by the renderer when a tile continues into its neighbour (tree under its canopy; see cliffs). */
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
T.dune = (p, _f, v = 0) => {
  calm(p, '#dbad68', '#d2a35f', '#ecc98a', 9 + v * 7, 3, 2);
  for (let x = 0; x < 16; x++)
    for (const [y0, ph] of [[3, 0], [8.5, 2.5], [13.5, 4.4]] as const) {
      const y = Math.round(y0 + Math.sin(x * A + ph) * 1.5);
      if (v === 1 && y0 === 8.5 && x > 4 && x < 9) continue;
      p.px(x, (y + 16) % 16, '#efd092');
      p.px(x, (y + 17) % 16, '#c3945a');
    }
};
TILE_VARIANTS.dune = 2;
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
T.obsidian = (p, _f, v = 0) => {
  p.fill('#302c35');
  // glassy shards: long diagonal facets with a thin lit edge
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const k = (x + y * 2 + Math.floor(hash((x + y) >> 3, (x - y + 32) >> 3, 23 + v) * 5)) % 16;
      if (k === 0) p.px(x, y, '#3e384b');
      else if (k === 1) p.px(x, y, '#262229');
    }
  const g = [[4, 3], [11, 9], [7, 13]][v % 3]!;
  p.px(g[0]!, g[1]!, '#b9aed6'); p.px(g[0]! + 1, g[1]!, '#74538e'); if (v === 2) p.px(12, 3, '#c4693e');
};
TILE_VARIANTS.obsidian = 3;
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
  const spots = [[[4, 6], [11, 11]], [[8, 5], [4, 12]], [[11, 5], [5, 9], [12, 13]]][v % 3]!;
  spots.forEach(([x, y], i) => clump(p, x!, y!, i === 1 ? '#8f6fae' : '#3b9aa3', i === 1 ? '#c8a8e8' : '#8fe0e0'));
};
TILE_VARIANTS.veil_grass = 3;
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
  if (v !== 2) return;
  // a small floe of blue ice that has caught here: it bobs, and the water breaks white against its upstream side
  const oy = f === 1 || f === 2 ? 1 : 0;
  p.poly([4, 6 + oy, 7, 4 + oy, 12, 4 + oy, 14, 7 + oy, 12, 11 + oy, 6, 11 + oy], '#d6f4fb');
  p.poly([4, 7 + oy, 14, 7 + oy, 12, 11 + oy, 6, 11 + oy], '#93cfe4'); p.rect(6, 11 + oy, 6, 1, '#235578'); p.rect(12, 8 + oy, 2, 2, '#8fc4dc');
  p.line(8, 5 + oy, 10, 8 + oy, '#8fc4dc');
  for (const [x, y] of f % 2 ? [[3, 5], [2, 7], [3, 9], [4, 11]] : [[3, 4], [3, 6], [2, 8], [3, 10]]) p.rect(x!, y!, 1, 2, '#ffffff');
};
TILE_VARIANTS.current = 3;
T.poison = (p, f, v = 0) => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const s = Math.sin((x + y) * A + Math.sin(y * A + v) * 1.3) + Math.cos((x - y) * A + v * 2);
      p.px(x, y, s > 1.5 ? '#6f9048' : s > -1.35 ? '#5b7a3f' : '#4c6540');
    }
  for (const [x, y] of [[2, 12], [13, 3]] as const) p.px((x + v * 5) % 16, y, '#74538e');
  // bubbles: rise, swell, pop
  [[4, 4], [11, 9], [6, 13]].forEach(([x, y], i) => {
    const ph = (f + i + v) % 4, X = (x! + v * 3) % 14;
    if (ph === 0) p.px(X, y!, '#a9c95a');
    if (ph === 1) { p.rect(X, y! - 1, 2, 2, '#c5e078'); p.px(X, y! - 1, '#f4ffd0'); }
    if (ph === 2) { p.px(X - 1, y! - 1, '#d6ec8a'); p.px(X + 2, y! - 1, '#d6ec8a'); p.px(X, y! - 2, '#d6ec8a'); p.px(X + 1, y! + 1, '#a9c95a'); }
  });
};
TILE_VARIANTS.poison = 2;
T.lava = (p, f, v = 0) => {
  const ph = (f * TAU) / 4;
  // broad slow blobs: hot veins between cooling plates
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const s = Math.sin((x + y) * A + Math.sin(y * A + ph) * 0.85 + v * 2.4) + Math.cos((y - x) * A + Math.sin(x * A - ph) * 0.8 + v);
      p.px(x, y, s > 1.72 ? '#fbe08a' : s > 1.15 ? '#f1a64e' : s > -1.05 ? '#d07a3c' : s > -1.6 ? '#a94f30' : '#7a3428');
    }
  const b = [[5, 5], [12, 11]][v % 2]!;
  if (f === 1) p.px(b[0]!, b[1]!, '#fff3c0');
  if (f === 2) { p.rect(b[0]!, b[1]! - 1, 2, 2, '#fbe08a'); p.px(b[0]!, b[1]! - 1, '#fff3c0'); }
  if (f === 3) { p.px(b[0]! - 1, b[1]! - 1, '#f1a64e'); p.px(b[0]! + 2, b[1]!, '#f1a64e'); }
};
TILE_VARIANTS.lava = 2;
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
// fall into shade down-right. Tall trees are painted once on a 16x32 canvas
// and cut in two: the lower half is the object tile (when the renderer finds
// the matching canopy above it sets the JOINED bit), the upper half is the
// foreground canopy tile, so the crown overlaps whatever stands behind it.

interface Leaf { base: string; dark: string; deep: string; light: string; hi: string }
const LEAF: Leaf = { base: '#3f7a4e', dark: '#2c5a41', deep: '#1f4034', light: '#5f9a4e', hi: '#8cc070' };
const LEAF_SNOW: Leaf = { base: '#3d6a5c', dark: '#2a4f48', deep: '#1d3a38', light: '#5a8a70', hi: '#7fae8a' };
const LEAF_VEIL: Leaf = { base: '#3b9aa3', dark: '#2a6f86', deep: '#234a6a', light: '#65c7c9', hi: '#b8f0ec' };
const LEAF_SWAMP: Leaf = { base: '#5a7350', dark: '#3f5a45', deep: '#293e39', light: '#7a9466', hi: '#a7bd72' };
const LEAF_BUSH: Leaf = { base: '#4a8a55', dark: '#356b48', deep: '#234a3a', light: '#6fa857', hi: '#9ccf7a' };
const BARK = { base: '#7a5a3c', dark: '#553c28', light: '#9c7650' };

/** Overlapping leafy puffs [cx, cy, r], painted back to front, each shaded as its own little dome. */
function crown(p: Pix, puffs: readonly (readonly [number, number, number])[], l: Leaf, seed: number): void {
  for (const [cx, cy, r] of puffs)
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r, d = nx * nx + ny * ny;
        if (d > 1) continue;
        const lit = -(nx * 0.55 + ny * 0.85) + (hash(x, y, seed) - 0.5) * 0.5;
        p.px(x, y, lit > 0.62 ? (hash(x, y, seed + 1) < 0.35 ? l.hi : l.light) : lit > 0.2 ? l.light : lit > -0.35 ? l.base : lit > -0.72 ? l.dark : l.deep);
      }
}
function bole(p: Pix, x: number, y0: number, y1: number, w: number, b = BARK): void {
  p.rect(x, y0, w, y1 - y0 + 1, b.base);
  p.rect(x, y0, 1, y1 - y0 + 1, b.light);
  p.rect(x + w - 1, y0, 1, y1 - y0 + 1, b.dark);
  p.rect(x, y0, w, 2, b.dark); // shade under the crown
  p.px(x - 1, y1, b.base); p.px(x + w, y1, b.dark); p.px(x - 1, y1 - 1, b.light);
  if (y1 - y0 > 4) p.px(x + 1, y0 + 3, b.dark);
}
const tallMemo = new Map<string, Pix>();
function tall(key: string, paint: (p: Pix) => void): Pix {
  let t = tallMemo.get(key);
  if (!t) { t = new Pix(16, 32); paint(t); tallMemo.set(key, t); }
  return t;
}
function half(p: Pix, t: Pix, top: boolean): void {
  const oy = top ? 0 : 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, t.get(x, y + oy));
}
/** Registers `id` (short tree, or lower half when JOINED) and its canopy (upper half). */
function tree(id: string, variants: number, small: (p: Pix, v: number) => void, big: (p: Pix, v: number) => void): void {
  const top = TILE_TOPS[id]!;
  T[id] = (p, _f, v = 0) => {
    if (v & JOINED) half(p, tall(`${id}/${v & 15}`, (t) => big(t, v & 15)), false);
    else small(p, v & 15);
  };
  T[top] = (p, _f, v = 0) => half(p, tall(`${id}/${v & 15}`, (t) => big(t, v & 15)), true);
  TILE_VARIANTS[id] = variants;
  TILE_VARIANTS[top] = variants;
}

const broadSmall = (l: Leaf, b = BARK) => (p: Pix, v: number): void => {
  bole(p, 6, 10, 14, 4, b);
  const s = v === 1 ? 1 : 0;
  crown(p, [[8, 5 + s, 4.6], [4.6 + s, 7.6, 3.5], [11.4, 7.6 - s, 3.5], [8, 8.6, 4.4]], l, 80 + v);
  p.outline(darken(l.deep, 0.45));
};
const broadBig = (l: Leaf, b = BARK) => (p: Pix, v: number): void => {
  bole(p, 6, 24, 30, 4, b);
  p.px(5, 30, b.dark); p.px(10, 30, b.dark);
  const m = v === 1 ? -1 : 1, w = v === 2 ? 0.4 : 0;
  crown(p, [
    [8 + m * 0.5, 7.5, 5 + w], [4.8, 11.5, 3.7], [11.2, 11.5, 3.7], [8, 12.5, 5.4],
    [4.9 - (v === 1 ? 0 : 0.2), 17, 3.8], [11.1, 17, 3.8], [8, 16.5, 5.2], [8 - m * 0.5, 20.5, 4.6 + w],
  ], l, 90 + v);
  p.outline(darken(l.deep, 0.45));
};
tree('tree', 3, broadSmall(LEAF), (p, v) => {
  broadBig(LEAF)(p, v);
});
tree('veil_tree', 2, (p, v) => {
  broadSmall(LEAF_VEIL, { base: '#5a4070', dark: '#33233f', light: '#7a5a96' })(p, v);
  p.px(5, 5, '#e3f6f0'); p.px(11, 8, '#c08fe0'); p.px(8, 12, '#65b7bc');
}, (p, v) => {
  broadBig(LEAF_VEIL, { base: '#5a4070', dark: '#33233f', light: '#7a5a96' })(p, v);
  // glowing motes and hanging tendrils
  for (const [x, y] of [[5, 8], [10, 12], [4, 16], [11, 19], [7, 5]] as const) p.px(x, y, (x + v) % 2 ? '#e3f6f0' : '#c08fe0');
  for (const [x, n] of [[3, 3], [6, 2], [10, 3], [12, 2]] as const) for (let i = 0; i < n; i++) p.px(x, 23 + i, i === n - 1 ? '#b8f0ec' : '#3b9aa3');
  p.px(8, 27, '#65b7bc'); p.px(7, 28, '#8fe0e0');
});

function conifer(p: Pix, tiers: readonly (readonly [number, number, number])[], l: Leaf, snow: boolean, seed: number): void {
  for (const [y0, y1, hw] of tiers) {
    for (let y = y0; y <= y1; y++) {
      const k = (y - y0 + 0.6) / (y1 - y0 + 0.6);
      const w = Math.max(0.6, hw * k);
      for (let x = Math.ceil(8 - w - 0.5); x <= Math.floor(8 + w - 0.5); x++) {
        // ragged needle hem on the last row
        if (y === y1 && (x + seed) % 2 === 0 && Math.abs(x - 7.5) > 1) continue;
        const side = (x + 0.5 - 8) / w;
        let c = side < -0.35 ? l.light : side < 0.3 ? l.base : side < 0.7 ? l.dark : l.deep;
        if (y >= y1 - 1 && side > -0.5) c = side > 0.2 ? l.deep : l.dark;
        if (side < -0.55 && hash(x, y, seed) < 0.4) c = l.hi;
        if (snow && ((side < 0.1 && y - y0 < (y1 - y0) * (0.45 - side * 0.45)) || (y === y0 && true))) c = side < -0.2 || y === y0 ? '#f4fbfb' : '#cfe2ea';
        p.px(x, y, c);
      }
    }
  }
}
const pineSmall = (l: Leaf, snow: boolean) => (p: Pix, v: number): void => {
  bole(p, 7, 12, 14, 2);
  conifer(p, [[0, 4, 3.4], [3, 8, 5], [6, 12, 6.6]], l, snow, v);
  p.outline(darken(l.deep, 0.45));
};
const pineBig = (l: Leaf, snow: boolean) => (p: Pix, v: number): void => {
  bole(p, 7, 26, 30, 2);
  p.px(6, 30, BARK.dark); p.px(9, 30, BARK.dark);
  const s = v === 1 ? 1 : 0;
  conifer(p, [[2 + s, 8 + s, 3], [6 + s, 13 + s, 4.4], [11, 19, 5.8], [16, 26, 6.9]], l, snow, v);
  p.outline(darken(l.deep, 0.45));
};
tree('pine', 2, pineSmall({ ...LEAF, base: '#37694a', light: '#4f8a52' }, false), pineBig({ ...LEAF, base: '#37694a', light: '#4f8a52' }, false));
tree('snow_pine', 2, pineSmall(LEAF_SNOW, true), pineBig(LEAF_SNOW, true));

const SWAMP_BARK = { base: '#5a5242', dark: '#35302a', light: '#7a705a' };
function moss(p: Pix, strands: readonly (readonly [number, number, number])[]): void {
  for (const [x, y, n] of strands) for (let i = 0; i < n; i++) p.px(x, y + i, i === n - 1 ? '#a7bd72' : '#6b8468');
}
tree('swamp_tree', 2, (p, v) => {
  bole(p, 6, 9, 13, 4, SWAMP_BARK);
  p.rect(4, 14, 8, 1, SWAMP_BARK.base); p.px(3, 15, SWAMP_BARK.dark); p.px(12, 15, SWAMP_BARK.base); p.rect(5, 15, 2, 1, SWAMP_BARK.dark); p.px(9, 15, SWAMP_BARK.dark);
  crown(p, [[8, 4.6, 4.2], [4.4, 6.4, 3.4], [11.6, 6.4, 3.4], [8, 7, 4.6]], LEAF_SWAMP, 100 + v);
  moss(p, v ? [[3, 9, 2], [12, 9, 3], [10, 10, 2]] : [[2, 8, 3], [5, 10, 2], [11, 10, 2], [13, 8, 2]]);
  p.outline(darken(LEAF_SWAMP.deep, 0.4));
}, (p, v) => {
  // leaning trunk on splayed roots
  for (let y = 22; y <= 29; y++) { const x = 6 + (y < 25 ? 1 : 0); p.rect(x, y, 4, 1, SWAMP_BARK.base); p.px(x, y, SWAMP_BARK.light); p.px(x + 3, y, SWAMP_BARK.dark); }
  p.rect(7, 22, 4, 2, SWAMP_BARK.dark);
  p.rect(4, 30, 9, 1, SWAMP_BARK.base); p.px(3, 31, SWAMP_BARK.dark); p.px(13, 31, SWAMP_BARK.base); p.rect(5, 31, 2, 1, SWAMP_BARK.dark); p.rect(9, 31, 2, 1, SWAMP_BARK.dark); p.px(4, 30, SWAMP_BARK.light);
  p.px(8, 27, SWAMP_BARK.dark); p.px(8, 26, '#1f1a24');
  crown(p, [[8, 12, 4.6], [4.6, 15, 3.6], [11.4, 15, 3.6], [8, 16, 5.6], [4.4, 19, 3.2], [11.6, 19, 3.2], [8, 19.6, 4.4]], LEAF_SWAMP, 110 + v);
  moss(p, v ? [[2, 21, 3], [5, 23, 2], [11, 23, 3], [13, 21, 2]] : [[2, 20, 4], [4, 22, 2], [12, 22, 3], [14, 20, 2]]);
  p.outline(darken(LEAF_SWAMP.deep, 0.4));
});

const FROND = { base: '#4a8a55', dark: '#2f6a48', light: '#7fb86a', hi: '#b0d98a' };
function frond(p: Pix, x0: number, y0: number, dx: number, len: number, droop: number): void {
  for (let i = 0; i <= len; i++) {
    const x = x0 + Math.round(dx * i), y = y0 + Math.round(droop * (i / len) * (i / len) * len - (i < len / 2 ? i * 0.5 : len * 0.25));
    p.px(x, y, i < 2 ? FROND.dark : FROND.base);
    p.px(x, y - 1, i > len - 2 ? FROND.base : FROND.light);
    if (i > 1 && i % 2 === 0) p.px(x, y + 1, FROND.dark);
    if (i === 2 || i === 3) p.px(x, y - 1, FROND.hi);
  }
}
const PALM_BARK = { base: '#a57a52', dark: '#7a5638', light: '#c99a68' };
tree('palm', 2, (p, v) => {
  for (let i = 0; i < 9; i++) { const x = 7 + Math.round(Math.sin(i * 0.35 + v) * 1.2); p.rect(x, 6 + i, 2, 1, i % 2 ? PALM_BARK.base : PALM_BARK.dark); p.px(x, 6 + i, i % 2 ? PALM_BARK.light : PALM_BARK.base); }
  frond(p, 8, 5, -1, 6, 0.9); frond(p, 8, 5, 1, 6, 0.9); frond(p, 8, 4, -0.6, 5, 0.3); frond(p, 8, 4, 0.6, 5, 0.3);
  p.rect(7, 5, 2, 2, '#6b4a2f'); p.px(9, 6, '#4f3622');
  p.outline(darken(FROND.dark, 0.5));
}, (p, v) => {
  // curved ringed trunk, leaning a little
  for (let y = 12; y <= 30; y++) {
    const x = Math.round(7 + Math.sin((y - 12) * 0.16 + (v ? 2.2 : 0)) * (v ? -1.6 : 1.6));
    p.rect(x, y, 3, 1, (y % 3 === 0) ? PALM_BARK.dark : PALM_BARK.base); p.px(x, y, y % 3 === 0 ? PALM_BARK.base : PALM_BARK.light); p.px(x + 2, y, PALM_BARK.dark);
  }
  p.px(6, 30, PALM_BARK.dark); p.px(10, 30, PALM_BARK.dark);
  const cx = Math.round(7 + Math.sin(v ? 2.2 : 0) * (v ? -1.6 : 1.6)) + 1;
  frond(p, cx, 11, -1, 7, 1.1); frond(p, cx, 11, 1, 7, 1.1);
  frond(p, cx, 10, -0.85, 7, 0.45); frond(p, cx, 10, 0.85, 7, 0.45);
  frond(p, cx, 9, -0.35, 6, -0.1); frond(p, cx, 9, 0.4, 6, -0.1);
  p.rect(cx - 1, 11, 3, 2, '#6b4a2f'); p.px(cx - 1, 13, '#8a5a33'); p.px(cx + 1, 13, '#4f3622'); p.px(cx - 1, 11, '#8a6a42');
  p.outline(darken(FROND.dark, 0.5));
});

const DEAD = { base: '#7a6658', dark: '#4a3b35', light: '#9c8874' };
function limb(p: Pix, pts: readonly number[]): void {
  for (let i = 0; i + 3 < pts.length; i += 2) { p.line(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!, DEAD.base); }
}
tree('dead_tree', 2, (p, v) => {
  bole(p, 6, 7, 14, 3, DEAD);
  limb(p, [7, 7, 4, 3, 2, 3]); limb(p, [5, 4, 5, 1]); limb(p, v ? [8, 9, 12, 6, 14, 6] : [8, 8, 12, 4, 13, 1]); p.line(11, 5, 14, 6, DEAD.dark);
  p.px(7, 11, '#2a2023'); p.px(4, 3, DEAD.light); p.px(12, 4, DEAD.light);
  p.outline(darken(DEAD.dark, 0.5));
}, (p, v) => {
  bole(p, 6, 17, 30, 4, DEAD);
  p.rect(6, 17, 4, 2, DEAD.base); p.rect(6, 17, 1, 2, DEAD.light);
  p.px(5, 30, DEAD.dark); p.px(10, 30, DEAD.dark); p.px(4, 30, DEAD.dark);
  limb(p, [7, 17, 4, 12, 2, 11]); limb(p, [4, 12, 4, 8, 3, 6]); limb(p, [8, 18, 9, 12, 8, 8]); limb(p, [9, 13, 12, 10, 13, 6]);
  limb(p, v ? [9, 21, 13, 18, 14, 14] : [9, 20, 12, 17, 14, 17]); limb(p, [6, 22, 3, 20, 2, 17]);
  p.line(7, 16, 4, 11, DEAD.light); p.px(8, 9, DEAD.light); p.px(12, 9, DEAD.light);
  p.px(8, 24, '#2a2023'); p.px(8, 25, '#2a2023'); p.px(7, 27, DEAD.dark);
  p.outline(darken(DEAD.dark, 0.5));
});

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
function shrub(p: Pix, l: Leaf, v: number): void {
  crown(p, v === 1 ? [[8, 9, 4.4], [4.6, 10.8, 3.3], [11.4, 10.8, 3.3], [8, 11.4, 4.2]] : [[6, 8.8, 3.8], [10.6, 9.4, 3.8], [4.6, 11.2, 3.2], [11.6, 11.4, 3.2], [8, 11.6, 4.2]], l, 120 + v);
}
T.bush = (p, _f, v = 0) => {
  shrub(p, LEAF_BUSH, v);
  if (v === 2) for (const [x, y] of [[5, 9], [10, 8], [8, 12], [12, 11]] as const) { p.px(x, y, '#e0668a'); p.px(x, y - 1, '#f6b6c8'); }
  p.outline(darken(LEAF_BUSH.deep, 0.45));
};
TILE_VARIANTS.bush = 3;
T.snow_bush = (p, _f, v = 0) => {
  shrub(p, LEAF_SNOW, v);
  p.map((x, y, c) => (y < 9.5 + Math.sin(x * 0.9 + v) * 1.3 && c !== LEAF_SNOW.deep ? (y > 8 + Math.sin(x * 0.9 + v) ? '#c5dde8' : '#f4fbfb') : undefined));
  p.outline(darken(LEAF_SNOW.deep, 0.45));
};
TILE_VARIANTS.snow_bush = 2;

interface Stone { base: string; dark: string; deep: string; light: string; hi: string }
const ROCK: Stone = { base: '#99958b', dark: '#747067', deep: '#55534f', light: '#b8b2a2', hi: '#d9d2bd' };
const ROCK_SNOW: Stone = { base: '#8b93a3', dark: '#687186', deep: '#4d566b', light: '#aab4c4', hi: '#d0dae4' };
const ROCK_LAVA: Stone = { base: '#463f4c', dark: '#332d39', deep: '#221f29', light: '#5e5666', hi: '#7a7184' };
const ROCK_MOSS: Stone = { base: '#8a8a7c', dark: '#676a5e', deep: '#4a4f48', light: '#a9aa98', hi: '#c9c8b0' };
/** Faceted stone: lit top plane, mid left face, shaded right face. `pts` is the silhouette, `top` the upper plane, `side` the right face. */
function facet(p: Pix, s: Stone, pts: number[], top: number[], side: number[]): void {
  p.poly(pts, s.base);
  p.poly(side, s.dark);
  p.poly(top, s.light);
  // deepest shade along the foot, a glint on the near top edge
  p.map((x, y, c) => (c === s.dark && p.get(x, y + 1) == null ? s.deep : c === s.base && p.get(x, y + 1) == null ? s.dark : undefined));
  p.map((x, y, c) => (c === s.light && p.get(x - 1, y) !== s.light && p.get(x, y - 1) == null ? s.hi : undefined));
}
function rockSmall(p: Pix, s: Stone, v: number): void {
  if (v === 1) facet(p, s, [2, 15, 2, 11, 5, 8, 10, 8, 14, 11, 14, 15], [3, 11, 5, 8, 10, 8, 12, 10, 8, 12], [12, 10, 14, 11, 14, 15, 9, 15, 8, 12]);
  else facet(p, s, [3, 15, 2, 11, 4, 8, 8, 6, 12, 7, 14, 11, 13, 15], [3, 10, 4, 8, 8, 6, 12, 7, 11, 10, 6, 11], [12, 7, 14, 11, 13, 15, 9, 15, 11, 10]);
}
function rockBig(p: Pix, s: Stone, v: number): void {
  if (v === 1) facet(p, s, [1, 15, 1, 8, 4, 4, 9, 3, 13, 5, 15, 10, 15, 15], [2, 8, 4, 4, 9, 3, 13, 5, 12, 8, 7, 10], [13, 5, 15, 10, 15, 15, 9, 15, 7, 10, 12, 8]);
  else facet(p, s, [1, 15, 1, 9, 3, 5, 7, 2, 12, 3, 15, 8, 15, 15], [2, 9, 3, 5, 7, 2, 12, 3, 13, 7, 8, 9], [13, 7, 12, 3, 15, 8, 15, 15, 10, 15, 8, 9]);
}
T.rock = (p, _f, v = 0) => { rockSmall(p, ROCK, v); if (v === 0) p.px(6, 13, ROCK.dark); p.outline(darken(ROCK.deep, 0.5)); };
TILE_VARIANTS.rock = 2;
T.snow_rock = (p, _f, v = 0) => {
  rockSmall(p, ROCK_SNOW, v);
  p.map((x, y, c) => (y < 10 + Math.cos(x * 0.9) && (c === ROCK_SNOW.light || c === ROCK_SNOW.hi || y < 9) ? (c === ROCK_SNOW.dark ? '#c5dde8' : '#f4fbfb') : undefined));
  p.outline(darken(ROCK_SNOW.deep, 0.5));
};
TILE_VARIANTS.snow_rock = 2;
T.boulder = (p, _f, v = 0) => {
  rockBig(p, ROCK, v);
  p.line(6, 10, 7, 13, ROCK.dark); p.px(4, 12, ROCK.light); p.px(11, 11, ROCK.deep); p.px(11, 12, ROCK.deep);
  p.outline(darken(ROCK.deep, 0.5));
};
TILE_VARIANTS.boulder = 2;
T.lava_rock = (p, _f, v = 0) => {
  rockSmall(p, ROCK_LAVA, v);
  p.line(5, 10, 7, 12, '#f1a64e'); p.line(7, 12, 10, 11, '#c4693e'); p.px(11, 13, '#f1a64e'); p.px(7, 12, '#fbe08a');
  p.outline(darken(ROCK_LAVA.deep, 0.4));
};
TILE_VARIANTS.lava_rock = 2;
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

// Cliff faces. Variant bits 16/32/64/128 are set by the renderer when the tile
// above / left / right / below is a cliff too, so a tall or wide face reads as
// one wall: only its outer rim gets the lit lip, side edges and dark foot.
export const CLIFF_N = 16, CLIFF_W = 32, CLIFF_E = 64, CLIFF_S = 128;
function cliff(p: Pix, v: number, base: string, dark: string, light: string, cap: string, capL: string, strata = false): void {
  const k = v & 15, deep = darken(dark, 0.35);
  // uneven rock columns: lit left edge, dark crevice on the right, short ledges at different heights
  const xs = k === 1 ? [0, 4, 7, 12, 16] : [0, 3, 8, 11, 16];
  if (strata) {
    // sandstone: level beds of differing tone, each with a lit upper edge and a broken shadow line under it,
    // and only a few short weathering cracks (so the face never reads as upright planks)
    const beds = [3, 2, 4, 3, 4];
    let y0 = 0;
    beds.forEach((h, i) => {
      const tone = [mix(base, light, 0.14), mix(base, dark, 0.06), mix(base, light, 0.04), mix(base, dark, 0.2), mix(base, light, 0.08)][i]!;
      p.rect(0, y0, 16, h, tone);
      for (let x = 0; x < 16; x++) {
        if (hash(x >> 1, i, 66) < 0.8) p.px(x, y0, mix(tone, light, 0.55));
        const n = hash((x + i * 5) >> 2, i, 67);
        p.px(x, y0 + h - 1, n < 0.72 ? mix(base, dark, 0.62) : mix(tone, dark, 0.25));
        if (h > 3 && hash(x, y0 + 1, 68 + k) < 0.08) p.px(x, y0 + 1 + (x % 2), mix(tone, dark, 0.3));
      }
      // one weathering crack per bed, in a different place in each look
      const cx = Math.floor(hash(i, k, 69) * 14) + 1;
      if (h > 2) { p.rect(cx, y0 + 1, 1, h - 2, mix(base, dark, 0.55)); p.px(cx + 1, y0 + 1, mix(tone, light, 0.5)); }
      y0 += h;
    });
  }
  for (let i = 0; i < 4 && !strata; i++) {
    const x0 = xs[i]!, w = xs[i + 1]! - x0;
    const tone = [base, mix(base, light, 0.28), mix(base, dark, 0.2), mix(base, light, 0.12)][(i + k) % 4]!;
    p.rect(x0, 0, w, 16, tone);
    p.rect(x0, 0, 1, 16, mix(tone, light, 0.6));
    p.rect(x0 + w - 1, 0, 1, 16, dark);
    for (let j = 0; j < 2; j++) {
      const y = (2 + i * 5 + k * 3 + j * 7 + Math.floor(hash(i, j, 62 + k) * 3)) % 16;
      p.rect(x0 + 1, y, w - 2, 1, dark); p.rect(x0, (y + 1) % 16, w - 1, 1, mix(tone, light, 0.75));
      if (w > 3) p.px(x0 + 1 + j, (y + 15) % 16, mix(tone, dark, 0.45));
    }
    p.px(x0 + 1, (7 + i * 3) % 16, mix(tone, dark, 0.35));
  }
  if (!(v & CLIFF_W)) p.map((x, _y, c) => (x === 0 ? lighten(c, 0.2) : undefined));
  if (!(v & CLIFF_E)) p.map((x, _y, c) => (x === 15 ? deep : x === 14 ? darken(c, 0.2) : undefined));
  if (!(v & CLIFF_S)) {
    p.map((x, y, c) => (y === 15 ? deep : y === 14 ? darken(c, 0.3) : y === 13 && (x + k) % 2 === 0 ? darken(c, 0.2) : undefined));
    for (const x of k === 1 ? [3, 9, 13] : [2, 6, 12]) { p.px(x, 15, dark); p.px(x, 14, mix(base, light, 0.4)); }
  }
  if (!(v & CLIFF_N)) {
    p.rect(0, 0, 16, 2, cap); p.rect(0, 0, 16, 1, capL);
    for (let x = 0; x < 16; x++) {
      const h = hash(x, 0, 65 + k);
      if (h < 0.4) p.px(x, 2, cap);
      p.px(x, h < 0.4 ? 3 : 2, deep); // shadow under the lip
    }
  }
}
/** Set by the renderer where a cliff is flat ground seen from above and not a face; the bits above then speak of flat neighbours. */
export const CLIFF_TOP = 256;
/** [stone, its shade, its light, moss or drift lying on it] of the flat top of each cliff. */
const CLIFF_TOPS: Record<string, readonly [string, string, string, string]> = {
  cliff: ['#b7b0a0', '#a29b8c', '#d3ccba', '#9fab7a'],
  cliff_snow: ['#d3e0e8', '#bccddb', '#f4fafa', '#ffffff'],
  cliff_sand: ['#c68b50', '#b17843', '#e8bd82', '#d8a668'],
  cliff_dark: ['#665c6c', '#564d5d', '#857a8c', '#766c74'],
  cliff_bluff: ['#b9ae98', '#a49985', '#d6ccb4', '#93a868'],
};
export function cliffTop(p: Pix, id: string, v: number): void {
  const [base, dark, light, spot] = CLIFF_TOPS[id] ?? CLIFF_TOPS.cliff!, k = v & 15, edge = darken(dark, 0.55);
  p.fill(base);
  // broad worn slabs: a joint here and there, never a pattern
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(hash(i, k, 171) * 13), y = 2 + Math.floor(hash(i, k, 172) * 12), w = 2 + Math.floor(hash(i, k, 173) * 4);
    if (i < 2) { p.rect(x, y, w, 1, dark); p.px(x + w - 1, y + 1, dark); p.rect(x, y - 1, w - 1, 1, mix(base, light, 0.5)); }
    else if (i === 2) { p.rect(x, y, 2, 1, spot); p.px(x + 1, y - 1, spot); p.px(x + 2, y, mix(base, spot, 0.5)); }
    else p.px(x, y, i === 3 ? dark : light);
  }
  if (!(v & CLIFF_W)) for (let y = 0; y < 16; y++) { const n = hash(y >> 1, k, 174) < 0.4 ? 1 : 0; p.rect(0, y, 1 + n, 1, edge); p.px(1 + n, y, light); }
  if (!(v & CLIFF_E)) for (let y = 0; y < 16; y++) { const n = hash(y >> 1, k, 175) < 0.4 ? 1 : 0; p.rect(15 - n, y, 1 + n, 1, edge); p.px(14 - n, y, dark); }
  if (!(v & CLIFF_N)) for (let x = 0; x < 16; x++) { const n = hash(x >> 1, k, 176) < 0.4 ? 1 : 0; p.rect(x, 0, 1, 1 + n, edge); p.rect(x, 1 + n, 1, 2, light); }
  // the brink, just above the face
  if (!(v & CLIFF_S)) for (let x = 0; x < 16; x++) { const n = hash(x >> 1, k, 177) < 0.5 ? 1 : 0; p.rect(x, 13 - n, 1, 2, light); p.rect(x, 15 - n, 1, 1 + n, edge); }
}
const cliffs: [string, string, string, string, string, string][] = [
  ['cliff', '#7d766c', '#4c4743', '#a39a8a', '#a5c46e', '#c2d98a'],
  ['cliff_snow', '#7c8799', '#4d566b', '#a6b6c8', '#e6f1f2', '#ffffff'],
  ['cliff_sand', '#a5743f', '#6c4233', '#c8955a', '#ecc98a', '#f8e6b8'],
  ['cliff_dark', '#3d3643', '#1c1922', '#584f60', '#5e5666', '#7a7184'],
];
for (const [id, b, d, l, c, cl] of cliffs) { T[id] = (p, _f, v = 0) => cliff(p, v, b, d, l, c, cl, id === 'cliff_sand'); TILE_VARIANTS[id] = 2; }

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
T.statue = obj((p) => {
  p.rect(3, 12, 10, 3, S); p.rect(3, 12, 10, 1, SL); p.rect(3, 15, 10, 1, SDD);
  p.rect(6, 1, 4, 4, '#a8a499'); p.rect(5, 5, 6, 7, S); p.rect(4, 6, 1, 4, S); p.rect(11, 6, 1, 4, SD); p.rect(9, 5, 2, 7, SD);
  p.rect(6, 1, 4, 1, SL); p.px(7, 3, '#5e5c5a'); p.px(9, 3, '#5e5c5a'); p.rect(12, 2, 1, 9, SL); p.px(12, 1, '#e0eef0'); p.rect(5, 8, 6, 1, '#5e5c5a');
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

// ---------------------------------------------------------------- foreground
// Tree canopies are registered with their trees (see tree() above).
T.arch_top = (p) => {
  p.rect(0, 6, 16, 10, '#8a867c'); p.rect(0, 6, 16, 1, SL); p.rect(0, 15, 16, 1, SDD); p.rect(0, 14, 16, 1, '#5e5c5a');
  for (const x of [3, 11]) p.rect(x, 7, 1, 7, '#5e5c5a');
  p.rect(6, 5, 4, 10, '#a8a499'); p.rect(6, 5, 4, 1, '#e6dcc4'); p.rect(9, 6, 1, 9, SD); p.rect(5, 6, 1, 9, '#5e5c5a'); p.rect(10, 6, 1, 9, '#5e5c5a');
  p.speckle('#7f7b72', 0.06, 76, true);
};

// Dungeon / cave / Veil sets and their decoration (art/tiles_dungeon.ts) replace the simple themed painters above.
registerDungeonTiles(TILE_PAINTERS);
// Settlement art (art/tiles_buildings.ts): buildings, structures, furniture and house interiors replace the plain painters above.
Object.assign(TILE_PAINTERS, BUILDING_PAINTERS);

// ---------------------------------------------------------------- decoration (group 'decor')
// Small scenery for dressing maps. Unless noted these sit on the objects layer
// over any ground and are walkable; see src/core/tileset.ts for terrain.
const OUT_LEAF = '#1f3a2c', OUT_WOOD = '#33241a', OUT_STONE = '#2f2d2e';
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
T.pebbles = (p, _f, v = 0) => {
  for (const [x, y, w] of v === 1 ? [[3, 5, 3], [10, 9, 2], [6, 12, 2]] as const : [[4, 9, 3], [10, 5, 2], [11, 12, 3], [6, 4, 2]] as const) {
    p.rect(x, y, w, 2, '#aaa699'); p.rect(x, y, w - 1, 1, '#d5d0c0'); p.rect(x, y + 2, w, 1, '#5e5c5a'); p.px(x + w, y + 1, '#5e5c5a');
  }
};
TILE_VARIANTS.pebbles = 2;
T.fallen_log = (p) => {
  p.rect(2, 7, 12, 5, BARK.base); p.rect(2, 7, 12, 1, BARK.light); p.rect(2, 10, 12, 2, BARK.dark); p.rect(4, 9, 3, 1, BARK.dark); p.rect(9, 8, 2, 1, BARK.dark);
  p.ell(2.5, 9.5, 1.6, 2.6, '#d9b684'); p.px(2, 9, '#a8824f'); p.px(2, 10, '#8f6a42');
  p.rect(13, 7, 1, 5, BARK.dark); p.line(10, 6, 12, 4, BARK.base); p.px(12, 3, '#6fa857');
  p.rect(6, 6, 3, 1, '#6fa857'); p.px(7, 5, '#9ccf7a'); p.px(11, 12, '#c4493e'); p.px(11, 11, '#e0766a');
  p.outline(OUT_WOOD);
};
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
T.driftwood = (p) => {
  const c = '#b9a88c', d = '#8a7a62', l = '#d9ccb0';
  p.line(2, 11, 13, 8, c); p.line(2, 12, 13, 9, c); p.line(2, 13, 12, 10, d); p.line(3, 10, 12, 8, l);
  p.line(8, 9, 10, 5, c); p.px(10, 4, l); p.line(5, 11, 4, 8, c); p.px(13, 7, l); p.px(6, 11, d);
  p.outline('#4a4034');
};
T.shells = (p, _f, v = 0) => {
  const sh = (x: number, y: number, c: string, d: string): void => { p.rect(x, y, 3, 2, c); p.px(x + 1, y - 1, c); p.px(x, y + 1, d); p.px(x + 2, y + 1, d); p.px(x + 1, y + 2, d); p.px(x + 1, y, '#ffffff'); };
  sh(4, 6, '#f4d7c0', '#d99a8a'); sh(10, 10, '#f4efd0', '#c9bca1');
  if (v === 1) { p.px(7, 12, '#e0668a'); p.px(6, 12, '#f1a6b4'); p.px(8, 12, '#f1a6b4'); p.px(7, 11, '#f1a6b4'); p.px(7, 13, '#f1a6b4'); } else { p.px(12, 5, '#c9bca1'); p.px(13, 5, '#f4efd0'); }
};
TILE_VARIANTS.shells = 2;
T.starfish = (p) => {
  const c = '#e0766a', l = '#f6b09a';
  p.line(8, 4, 8, 8, c); p.line(4, 7, 8, 8, c); p.line(12, 7, 8, 8, c); p.line(5, 12, 8, 8, c); p.line(11, 12, 8, 8, c);
  p.rect(7, 7, 3, 3, c); p.px(8, 5, l); p.px(6, 8, l); p.px(8, 8, l); p.px(10, 8, l);
  p.outline('#7a3a33');
};
T.snow_drift = (p, _f, v = 0) => {
  const m = (cx: number, cy: number, rx: number, ry: number): void => {
    for (let y = Math.floor(cy - ry); y <= cy; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) p.px(x, y, dx > 0.35 || dy > -0.25 ? (dx > 0.6 ? '#b9d5e2' : '#d6e7ec') : '#ffffff');
    }
  };
  if (v === 1) { m(6, 10, 4.6, 3.6); m(11.5, 13, 3.6, 2.6); } else m(8, 12, 6.4, 5);
  p.map((x, y, c) => (p.get(x, y + 1) == null && c !== '#ffffff' ? '#a6c8db' : undefined));
};
TILE_VARIANTS.snow_drift = 2;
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
T.thorn_bush = (p) => {
  crown(p, [[6, 9, 3.8], [10.6, 9.6, 3.8], [8, 11.6, 4.4]], { base: '#5a6a48', dark: '#3f4f3a', deep: '#2a372e', light: '#7a8a58', hi: '#a0ac70' }, 140);
  for (const [x, y] of [[3, 7], [8, 5], [13, 8], [5, 13], [12, 13], [9, 9]] as const) { p.px(x, y, '#e6dfc8'); p.px(x + 1, y - 1, '#ffffff'); }
  p.px(6, 10, '#74538e'); p.px(11, 11, '#74538e');
  p.outline('#1c241f');
};
T.bones_big = (p) => {
  const b = '#e6dfc8', d = '#a89f8a', l = '#ffffff';
  // a great ribcage half sunk in the ground
  p.rect(1, 12, 14, 2, b); p.rect(1, 12, 14, 1, l); p.rect(1, 14, 14, 1, d);
  for (const x of [2, 5, 8, 11]) { p.rect(x, 5, 2, 7, b); p.px(x, 5, l); p.rect(x + 1, 6, 1, 6, d); p.px(x + 1, 4, b); p.px(x + 2, 3, b); p.px(x + 3, 3, d); }
  p.px(14, 11, b); p.px(15, 10, d);
  p.outline(OUT_STONE);
};
T.mud_puddle = (p, _f, v = 0) => {
  const r = v === 1 ? [7, 8, 5.6, 3.4] : [8, 9, 6.4, 4.2];
  p.ell(r[0]!, r[1]! + 0.6, r[2]! + 0.6, r[3]! + 0.4, '#6b5236'); p.ell(r[0]!, r[1]!, r[2]!, r[3]!, '#7d6142'); p.ell(r[0]! - 0.5, r[1]! - 0.3, r[2]! - 1.8, r[3]! - 1.4, '#8f7350');
  p.rect(5, 7, 3, 1, '#b39a72'); p.px(4, 8, '#b39a72'); p.px(11, 10, '#5a4430'); p.px(10, 11, '#5a4430');
};
TILE_VARIANTS.mud_puddle = 2;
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
T.berry_bush = (p, _f, v = 0) => {
  shrub(p, LEAF_BUSH, v);
  const c = v === 1 ? ['#4a6fc0', '#9cb8f0'] : ['#c4493e', '#f6a6a0'];
  for (const [x, y] of [[4, 10], [7, 8], [10, 10], [12, 12], [6, 12], [9, 13]] as const) { p.px(x, y, c[0]!); p.px(x, y - 1, c[1]!); }
  p.outline(darken(LEAF_BUSH.deep, 0.45));
};
TILE_VARIANTS.berry_bush = 2;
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
T.vine_wall = (p, _f, v = 0) => {
  bricks(p, '#8a867c', SDD, '#a8a499'); raise(p);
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
T.moss_rock = (p, _f, v = 0) => {
  rockSmall(p, ROCK_MOSS, v);
  p.map((x, y, c) => (y < 10 + Math.sin(x * 1.1 + v) * 1.2 && (c === ROCK_MOSS.light || c === ROCK_MOSS.hi) ? (hash(x, y, 222) < 0.3 ? '#9ccf7a' : '#6fa857') : y < 9 && c === ROCK_MOSS.base ? '#4a8a55' : undefined));
  p.px(4, 12, '#4a8a55'); p.px(12, 13, '#6fa857');
  p.outline(darken(ROCK_MOSS.deep, 0.5));
};
TILE_VARIANTS.moss_rock = 2;
T.lava_vent = (p, f) => {
  p.ell(8, 10.5, 6.5, 4.5, '#332d39'); p.ell(8, 10, 5.5, 3.6, '#463f4c'); p.ell(8, 10, 3.6, 2.2, '#221f29');
  p.ell(8, 10.2, 2.6, 1.4, f % 2 ? '#f1a64e' : '#c4693e'); p.px(8, 10, f % 2 ? '#fbe08a' : '#f1a64e'); p.px(3, 9, '#5e5666'); p.px(4, 8, '#5e5666');
  // a puff of embers drifting up
  const y = 6 - f; p.px(7 + (f % 2), y, '#f1a64e'); if (f > 0) p.px(9 - (f % 2), y + 2, '#c4693e'); if (f === 3) p.px(8, 1, '#7a7184');
  p.outline('#17141b');
};
T.ash_pile = (p, _f, v = 0) => {
  p.ell(8, 12, v ? 5 : 6.4, v ? 2.6 : 3.4, '#5e5866'); p.ell(7, 11, v ? 3.4 : 4.4, v ? 1.8 : 2.4, '#7a7384'); p.px(5, 10, '#9a94a4'); p.px(6, 10, '#9a94a4');
  p.px(10, 12, '#3b3742'); p.px(11, 13, '#3b3742'); p.px(9, 11, '#c4693e'); if (v === 0) p.px(4, 12, '#f1a64e');
  p.map((x, y, c) => (p.get(x, y + 1) == null && c !== '#c4693e' ? '#3b3742' : undefined));
};
TILE_VARIANTS.ash_pile = 2;
T.cracked_earth = (p, _f, v = 0) => {
  const d = '#00000038', l = '#ffffff30';
  const seg = (pts: number[]): void => { for (let i = 0; i + 3 < pts.length; i += 2) { p.line(pts[i]! + 1, pts[i + 1]! + 1, pts[i + 2]! + 1, pts[i + 3]! + 1, l); } for (let i = 0; i + 3 < pts.length; i += 2) p.line(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!, d); };
  if (v === 1) { seg([2, 3, 6, 6, 5, 10, 9, 13]); seg([6, 6, 11, 5, 14, 8]); seg([5, 10, 2, 12]); }
  else { seg([8, 1, 7, 5, 10, 8, 9, 14]); seg([7, 5, 3, 7, 1, 11]); seg([10, 8, 14, 10]); }
};
TILE_VARIANTS.cracked_earth = 2;
T.oasis_grass = (p, _f, v = 0) => {
  for (const [x, y] of v === 1 ? [[4, 8], [9, 12], [12, 7]] as const : [[6, 11], [11, 9], [3, 6]] as const) {
    clump(p, x, y, '#3f8a5a', '#9cdc8a'); p.px(x, y - 3, '#c2f0a0'); p.px(x - 1, y - 2, '#5fae6a'); p.px(x + 1, y - 2, '#5fae6a'); p.px(x - 3, y - 2, '#9cdc8a'); p.px(x + 3, y - 2, '#9cdc8a');
  }
  p.px(8, 5, '#f4efd0'); p.px(8, 6, '#3f8a5a');
};
TILE_VARIANTS.oasis_grass = 2;
T.sand_ripple = (p, _f, v = 0) => {
  for (const [y0, x0, x1, ph] of v === 1 ? [[4, 1, 10, 0], [9, 5, 15, 2], [13, 2, 9, 4]] as const : [[5, 4, 14, 1], [10, 1, 11, 3]] as const)
    for (let x = x0; x < x1; x++) { const y = y0 + Math.round(Math.sin(x * 0.8 + ph) * 1.1); p.px(x, y, '#ffffff38'); p.px(x, y + 1, '#5a300028'); }
};
TILE_VARIANTS.sand_ripple = 2;
T.stepping_stone = (p, _f, v = 0) => {
  const s = (cx: number, cy: number, rx: number, ry: number): void => {
    p.ell(cx + 0.6, cy + 1.2, rx, ry, '#2f5f84'); p.ell(cx, cy, rx, ry, '#8f8b81'); p.ell(cx - 0.4, cy - 0.6, rx - 0.8, ry - 0.9, '#aaa699');
    p.px(cx - rx * 0.4, cy - ry * 0.5, '#d5d0c0'); p.px(cx - rx * 0.4 + 1, cy - ry * 0.5, '#d5d0c0'); p.px(cx + 1, cy + 1, '#747067');
  };
  if (v === 1) { s(5.5, 6, 4, 3); s(11, 11, 3.6, 2.8); } else s(8, 8, 5.6, 4.4);
  p.px(2, 12, '#e3f6f0'); p.px(3, 12, '#a9dcda'); p.px(13, 4, '#a9dcda');
};
TILE_VARIANTS.stepping_stone = 2;
function fallStreaks(p: Pix, f: number, y0: number, y1: number): void {
  p.rect(1, y0, 14, y1 - y0, '#5c9cc0');
  for (let x = 1; x < 15; x++) {
    const ph = Math.floor(hash(x, 0, 230) * 4), c = x % 4 === 1 ? '#a9d6dc' : x % 4 === 3 ? '#4a82ad' : '#6fa9c9';
    for (let y = y0; y < y1; y++) p.px(x, y, ((y - f * 2 - ph * 3 + 64) % 8) < 2 ? '#e3f6f0' : c);
  }
  p.rect(0, y0, 1, y1 - y0, '#3a6a90'); p.rect(15, y0, 1, y1 - y0, '#2f5f84');
}
T.waterfall_top = (p, f) => {
  fallStreaks(p, f, 4, 16);
  p.rect(0, 0, 16, 3, '#75b8cd'); p.rect(0, 3, 16, 1, '#e3f6f0');
  for (let x = 0; x < 16; x++) if ((x + f) % 4 < 2) p.px(x, 1, '#a9dcda'); else if ((x + f) % 4 === 3) p.px(x, 4, '#e3f6f0');
};
T.waterfall_bottom = (p, f) => {
  fallStreaks(p, f, 0, 10);
  p.rect(0, 10, 16, 6, '#75b8cd');
  for (let x = 0; x < 16; x++) {
    const h = 1 + ((x * 5 + f * 3) % 4 < 2 ? 1 : 0) + (hash(x, f, 231) < 0.3 ? 1 : 0);
    p.rect(x, 10 - h + 1, 1, h + 1, '#f4fffb'); p.px(x, 12, (x + f) % 3 ? '#a9dcda' : '#e3f6f0');
    if ((x + f * 2) % 5 === 0) p.px(x, 14, '#e3f6f0');
  }
  p.px(2 + f, 7, '#f4fffb'); p.px(12 - f, 6, '#f4fffb');
};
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
