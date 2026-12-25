// Procedural 16x16 map tiles. Every id in src/core/tileset.ts has a painter.
// Ground tiles are opaque; object/foreground tiles leave transparency.

import { K, Pix, darken, hash, lighten, mix } from './draw';

export type TilePainter = (p: Pix, frame: number) => void;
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
/** Little "v" grass marks. */
function tufts(p: Pix, c: string, seed: number, n: number, tip?: string): void {
  for (let i = 0; i < n; i++) {
    const x = 1 + Math.floor(hash(i, 1, seed) * 14);
    const y = 2 + Math.floor(hash(i, 2, seed) * 13);
    p.px(x, y, c);
    p.px(x - 1, y - 1, tip ?? c);
    p.px(x + 1, y - 1, tip ?? c);
  }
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
/** Tileable flowing field in -2..2 used by lava / poison / water glints. */
function flow(x: number, y: number, f: number): number {
  return Math.sin((x + f * 4) * A * 2 + Math.sin(y * A) * 2) + Math.cos(y * A * 2 + Math.sin(x * A) * 1.5 + f * 1.5);
}
function dashes(p: Pix, c: string, f: number, seed: number, n: number, len = 3): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 5, seed) * 16) + f * 3;
    const y = Math.floor((i + hash(i, 6, seed)) * (16 / n)) + f;
    for (let j = 0; j < len - (f && i % 2 ? 1 : 0); j++) p.px((x + j) % 16, y % 16, c);
  }
}
const obj = (fn: TilePainter): TilePainter => (p, f) => {
  fn(p, f);
  p.outline();
};

// ---------------------------------------------------------------- natural ground
T.grass = (p) => {
  ground(p, '#a5c46e', '#93b55f', '#7fae58', 1);
  tufts(p, '#6f9f52', 2, 3, '#c2d98a');
};
T.grass_flowers = (p) => {
  T.grass!(p, 0);
  for (const [x, y, c] of [[3, 4, '#f4efd0'], [11, 2, '#f1a6b4'], [12, 11, '#f4efd0'], [5, 12, '#f6d76a']] as const) {
    p.px(x, y - 1, c); p.px(x - 1, y, c); p.px(x + 1, y, c); p.px(x, y + 1, c);
    p.px(x, y, '#e59a3a');
  }
};
T.tallgrass = (p) => {
  ground(p, '#93b55f', '#84a955', '#a5c46e', 3);
  for (let r = 0; r < 4; r++)
    for (let x = r % 2 ? 0 : 2; x < 16; x += 4) {
      const y = r * 4 + 3;
      p.rect(x, y - 2, 1, 3, '#5f9a4e');
      p.px(x + 1, y - 3, '#c2d98a');
      p.px(x + 1, y - 1, '#4a8348');
      p.px(x - 1, y - 1, '#6fa857');
    }
};
T.plains = (p) => {
  ground(p, '#b6c57e', '#a7b96f', '#cfd893', 4);
  tufts(p, '#8fa35c', 5, 3, '#dfe2a0');
};
T.dirt_path = (p) => {
  ground(p, '#e6d5a1', '#d2bf88', '#b9a570', 6);
  pebbles(p, '#f4ead0', '#a8935f', 7, 2);
};
T.sand = (p) => {
  ground(p, '#dbad68', '#f1d69b', '#c4955a', 8);
};
T.dune = (p) => {
  ground(p, '#dbad68', '#e6bf7e', '#c4955a', 9);
  for (let x = 0; x < 16; x++)
    for (const [y0, ph] of [[3, 0], [9, 2.5], [14, 4.4]] as const) {
      const y = Math.round(y0 + Math.sin(x * A + ph) * 1.6);
      p.px(x, (y + 16) % 16, '#f1d69b');
      p.px(x, (y + 17) % 16, '#b98a50');
    }
};
T.snow = (p) => {
  ground(p, '#e0eef0', '#cfe2e8', '#ffffff', 10);
  p.speckle('#a6c8db', 0.015, 11);
};
T.snow_path = (p) => {
  ground(p, '#c2d9e4', '#a6c8db', '#e0eef0', 12);
  for (const [x, y] of [[3, 3], [10, 6], [4, 11], [12, 13]] as const) {
    p.rect(x, y, 2, 2, '#8fb4cc');
    p.rect(x, y + 2, 2, 1, '#e0eef0');
  }
};
T.marsh = (p) => {
  ground(p, '#78916c', '#6b8468', '#8aa27a', 13);
  for (const [x, y, w] of [[2, 3, 5], [9, 10, 6]] as const) {
    p.rect(x, y, w, 2, '#637f85');
    p.rect(x + 1, y - 1, w - 2, 1, '#637f85');
    p.rect(x + 1, y, 2, 1, '#8fb0ae');
    p.rect(x, y + 2, w, 1, '#4f6a57');
  }
  p.speckle('#293e39', 0.02, 14);
};
T.marsh_grass = (p) => {
  ground(p, '#78916c', '#6b8468', '#637f85', 15);
  tufts(p, '#3d5a45', 16, 4, '#a7bd72');
  tufts(p, '#a7bd72', 17, 2);
};
T.highland = (p) => {
  ground(p, '#99958b', '#8a867c', '#c9bca1', 18);
  pebbles(p, '#c9bca1', '#5e5c5a', 19, 2);
  tufts(p, '#7d8a62', 20, 2);
};
T.ash = (p) => {
  ground(p, '#4a4550', '#3b3742', '#5e5866', 21);
  p.speckle('#302c35', 0.04, 22);
  for (const [x, y] of [[4, 5], [12, 10], [7, 13]] as const) p.px(x, y, '#c4693e');
};
T.obsidian = (p) => {
  p.fill('#302c35');
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const v = (x + y * 2 + Math.floor(hash(x >> 2, y >> 2, 23) * 6)) % 12;
      if (v === 0) p.px(x, y, '#4f4860');
      else if (v === 1) p.px(x, y, '#1d1a22');
    }
  p.px(4, 3, '#9a8fb5'); p.px(11, 9, '#9a8fb5'); p.px(12, 9, '#74538e');
};
T.farm = (p) => {
  p.fill('#8a6240');
  p.speckle('#7a5536', 0.12, 24);
  for (let y = 0; y < 16; y += 4) {
    p.rect(0, y, 16, 1, '#a57a52');
    p.rect(0, y + 2, 16, 1, '#6b4a2f');
    p.dither(0, y + 3, 16, 1, '#5a3d27');
  }
  for (const [x, y] of [[3, 1], [11, 5], [6, 9], [13, 13]] as const) { p.px(x, y, '#6f9f52'); p.px(x + 1, y - 1, '#a5c46e'); }
};
T.veil_ground = (p) => {
  ground(p, '#5a4070', '#4c3560', '#6a4c82', 25);
  p.speckle('#443052', 0.04, 26);
  p.px(3, 12, '#65b7bc'); p.px(12, 4, '#65b7bc'); p.px(8, 8, '#8f6fae');
};
T.veil_grass = (p) => {
  ground(p, '#5a4070', '#4c3560', '#74538e', 27);
  tufts(p, '#3b9aa3', 28, 4, '#8fe0e0');
  tufts(p, '#8f6fae', 29, 2);
};
T.cobble = (p) => {
  p.fill('#5e5c5a');
  for (let r = 0; r < 4; r++)
    for (let i = -1; i < 4; i++) {
      const x = i * 4 + (r % 2) * 2, y = r * 4;
      const c = ['#99958b', '#a8a499', '#8a867c', '#b3ab9a'][Math.floor(hash(i + 9, r, 30) * 4)]!;
      p.rect((x + 16) % 16, y, 1, 3, c); p.rect((x + 17) % 16, y, 1, 3, c); p.rect((x + 18) % 16, y, 1, 3, c);
      p.px((x + 16) % 16, y, lighten(c, 0.35));
      p.px((x + 18) % 16, y + 2, darken(c, 0.25));
    }
};

// ---------------------------------------------------------------- liquids & hazards
T.water = (p, f) => {
  ground(p, '#4a82ad', '#42779f', '#547e9f', 32);
  dashes(p, '#75b8cd', f, 33, 4, 4);
  dashes(p, '#abdcd8', f, 34, 2, 2);
};
T.shallows = (p, f) => {
  ground(p, '#75b8cd', '#84c3d2', '#69abc4', 35);
  p.speckle('#9ccdbf', 0.03, 36);
  dashes(p, '#abdcd8', f, 37, 4, 4);
  dashes(p, '#e3f6f0', f, 38, 2, 2);
};
T.current = (p, f) => {
  ground(p, '#3f7ea8', '#376f98', '#4a8db5', 39);
  for (let i = 0; i < 4; i++) {
    const y = i * 4 + 1;
    const x0 = Math.floor(hash(i, 0, 40) * 16) + f * 8;
    for (let j = 0; j < 7; j++) p.px((x0 + j) % 16, y, j > 4 ? '#e3f6f0' : '#abdcd8');
    for (let j = 0; j < 4; j++) p.px((x0 + j + 9) % 16, y + 2, '#75b8cd');
  }
};
T.poison = (p, f) => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const v = flow(x, y, f * 0.5);
      p.px(x, y, v > 1.2 ? '#a9c95a' : v > 0.2 ? '#7c9c4a' : v > -1 ? '#62803f' : '#4c5f44');
    }
  p.speckle('#74538e', 0.03, 41);
  for (const [x, y, k] of [[4, 4, 0], [11, 9, 1], [6, 13, 1]] as const) {
    if (k === f) { p.rect(x, y, 2, 2, '#d6ec8a'); p.px(x, y, '#f4ffd0'); }
    else p.px(x, y + 1, '#d6ec8a');
  }
};
T.lava = (p, f) => {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const v = flow(x, y, f * 0.6);
      p.px(x, y, v > 1.3 ? '#f9d77a' : v > 0.4 ? '#f1a64e' : v > -1.1 ? '#c4693e' : '#7a3a2a');
    }
  p.speckle('#a34f33', 0.05, 42 + f);
};
T.pit = (p) => {
  p.fill('#120f17');
  p.speckle('#1c1824', 0.1, 43);
  p.rect(0, 0, 16, 2, '#2a2531');
  p.dither(0, 2, 16, 1, '#2a2531');
  p.dither(0, 3, 16, 1, '#1c1824', 1);
};
T.void = (p) => {
  p.fill('#0b0812');
  p.speckle('#150f22', 0.12, 44);
  for (const [x, y, c] of [[2, 3, '#e0eef0'], [9, 1, '#74538e'], [13, 6, '#65b7bc'], [5, 10, '#74538e'], [11, 13, '#e0eef0'], [1, 14, '#443052'], [7, 6, '#443052']] as const) p.px(x, y, c);
};
T.ice = (p) => {
  ground(p, '#c5e2ec', '#b5d6e4', '#d6edf2', 45);
  for (const [x, y, n] of [[2, 6, 4], [8, 12, 5], [10, 4, 3]] as const) for (let i = 0; i < n; i++) p.px(x + i, y - i, '#ffffff');
  for (const [x, y, n] of [[5, 13, 3], [12, 9, 3]] as const) for (let i = 0; i < n; i++) p.px(x + i, y - i, '#8fbcd4');
};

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
function trunk(p: Pix, c: string, d: string, x = 6, y = 9, w = 4, h = 6): void {
  p.rect(x, y, w, h, c);
  p.rect(x, y, 1, h, d);
  p.px(x + w - 1, y + 2, d);
  p.px(x - 1, y + h - 1, d); p.px(x + w, y + h - 1, c);
}
function foliage(p: Pix, cy: number, rx: number, ry: number, base: string, dark: string, light: string): void {
  p.ball(8, cy, rx, ry, base, dark, light);
  p.ball(4.5, cy + 1.5, 3.2, 3, base, dark, light);
  p.ball(11.5, cy + 1.5, 3.2, 3, base, dark, light);
  p.ball(8, cy - 1, rx - 2, ry - 1.5, base, base, light);
}
function pineTiers(p: Pix, base: string, dark: string, light: string, snow?: string): void {
  for (const [y0, y1, hw] of [[0, 5, 4], [3, 9, 6], [7, 13, 7.5]] as const) {
    p.poly([8, y0, 8 + hw, y1, 8 - hw, y1], base);
    p.poly([8, y0 + 1, 8 + hw - 1, y1, 8 + 1, y1], dark);
    p.line(7, y0 + 1, 8 - hw + 1, y1 - 1, snow ?? light);
    if (snow) { p.line(7, y0, 8 - hw + 2, y1 - 2, snow); p.px(8, y0, snow); p.px(8, y0 + 1, snow); p.px(9, y0 + 2, snow); }
  }
}
T.tree = obj((p) => { trunk(p, WDD, '#4f3622'); foliage(p, 5.5, 6.5, 5.2, '#37694a', '#203e35', '#5f9a4e'); });
T.pine = obj((p) => { trunk(p, WDD, '#4f3622', 7, 12, 2, 3); pineTiers(p, '#37694a', '#203e35', '#5f9a4e'); });
T.snow_pine = obj((p) => { trunk(p, WDD, '#4f3622', 7, 12, 2, 3); pineTiers(p, '#3d6a5c', '#203e35', '#5f9a4e', '#e0eef0'); });
T.dead_tree = obj((p) => {
  trunk(p, '#6e5a50', '#4a3b35', 6, 7, 3, 8);
  p.line(7, 7, 4, 3, '#6e5a50'); p.line(4, 3, 2, 3, '#6e5a50'); p.line(5, 4, 5, 1, '#6e5a50');
  p.line(8, 8, 12, 4, '#6e5a50'); p.line(12, 4, 13, 1, '#6e5a50'); p.line(11, 5, 14, 6, '#4a3b35');
  p.px(7, 11, '#2a2023');
});
T.palm = obj((p) => {
  for (let i = 0; i < 9; i++) { const x = 7 + Math.round(Math.sin(i * 0.35) * 1.5); p.rect(x, 6 + i, 2, 1, i % 2 ? '#a57a52' : '#8f6a42'); }
  for (const [x, y, x2, y2] of [[8, 5, 1, 3], [8, 5, 14, 3], [8, 5, 2, 8], [8, 5, 14, 8], [8, 5, 8, 0]] as const) {
    p.line(x, y, x2, y2, '#4a8a55'); p.line(x, y - 1, x2, y2 - 1, '#7fb86a');
  }
  p.px(1, 4, '#37694a'); p.px(14, 4, '#37694a'); p.px(2, 9, '#37694a'); p.px(14, 9, '#37694a');
  p.rect(7, 5, 2, 2, '#6b4a2f');
});
T.veil_tree = obj((p) => {
  trunk(p, '#5a4070', '#33233f');
  p.px(8, 11, '#65b7bc');
  foliage(p, 5.5, 6.5, 5.2, '#3b9aa3', '#2a5f78', '#8fe0e0');
  p.px(5, 4, '#e3f6f0'); p.px(11, 6, '#e3f6f0'); p.px(8, 8, '#c08fe0'); p.px(3, 7, '#c08fe0');
});
T.swamp_tree = obj((p) => {
  trunk(p, '#4f4a3c', '#2f2c26', 6, 8, 4, 6);
  p.rect(4, 14, 8, 1, '#4f4a3c'); p.px(3, 15, '#2f2c26'); p.px(12, 15, '#4f4a3c'); p.rect(5, 15, 2, 1, '#2f2c26');
  foliage(p, 5, 6.5, 4.6, '#5a7350', '#293e39', '#8aa27a');
  for (const [x, n] of [[2, 3], [5, 2], [11, 3], [13, 2]] as const) for (let i = 0; i < n; i++) p.px(x, 9 + i, i === n - 1 ? '#a7bd72' : '#78916c');
});
T.cactus = obj((p) => {
  p.rect(6, 3, 4, 12, '#5f9a4e'); p.rect(7, 2, 2, 1, '#5f9a4e');
  p.rect(6, 3, 1, 12, '#7fb86a'); p.rect(9, 3, 1, 12, '#37694a');
  p.rect(2, 6, 2, 4, '#5f9a4e'); p.rect(3, 9, 3, 2, '#5f9a4e'); p.px(2, 6, '#7fb86a');
  p.rect(12, 5, 2, 5, '#5f9a4e'); p.rect(10, 9, 3, 2, '#37694a'); p.px(13, 5, '#37694a');
  for (const [x, y] of [[7, 5], [8, 8], [7, 11], [2, 8], [13, 7]] as const) p.px(x, y, '#f4efd0');
  p.px(7, 1, '#f1a6b4'); p.px(8, 1, '#e0668a');
});
T.bush = obj((p) => { foliage(p, 9.5, 6.5, 4.6, '#4a8a55', '#203e35', '#7fb86a'); p.px(5, 9, '#e0668a'); p.px(11, 11, '#e0668a'); });
T.snow_bush = obj((p) => {
  foliage(p, 9.5, 6.5, 4.6, '#3d6a5c', '#203e35', '#5f9a4e');
  p.map((x, y) => (y < 8 + Math.sin(x) * 1.2 ? (hash(x, y, 60) < 0.15 ? '#c5e2ec' : '#e0eef0') : undefined));
});
function rockShape(p: Pix, base: string, dark: string, light: string, big: boolean): void {
  if (big) { p.ball(8, 9, 7, 6, base, dark, light); p.ball(5, 6.5, 3.5, 3, base, base, light); }
  else { p.ball(8, 10.5, 6, 4.4, base, dark, light); p.ball(6, 8.5, 3, 2.4, base, base, light); }
  p.speckle(mix(base, dark, 0.5), 0.06, 61, true);
}
T.rock = obj((p) => rockShape(p, S, '#5e5c5a', SL, false));
T.snow_rock = obj((p) => { rockShape(p, '#8b93a3', '#4d566b', '#b8c4d4', false); p.map((x, y) => (y < 9 + Math.cos(x * 0.9) ? '#e0eef0' : undefined)); p.px(6, 7, '#ffffff'); });
T.boulder = obj((p) => { rockShape(p, '#8a867c', '#55534f', SL, true); p.line(9, 5, 11, 8, '#55534f'); p.line(11, 8, 10, 11, '#55534f'); });
T.lava_rock = obj((p) => { rockShape(p, '#463f4c', '#221f29', '#6b6272', false); p.line(5, 9, 7, 11, '#f1a64e'); p.line(7, 11, 10, 10, '#c4693e'); p.px(11, 12, '#f1a64e'); });
T.crystal = obj((p) => {
  p.poly([8, 1, 11, 6, 10, 14, 6, 14, 5, 6], '#65b7bc'); p.poly([8, 1, 8, 14, 6, 14, 5, 6], '#abdcd8'); p.line(8, 2, 8, 13, '#e3f6f0');
  p.poly([3, 7, 5, 10, 5, 15, 2, 15, 1, 10], '#3b9aa3'); p.line(3, 8, 3, 14, '#abdcd8');
  p.poly([13, 8, 15, 11, 14, 15, 11, 15, 11, 11], '#2f7f93'); p.line(13, 9, 13, 14, '#65b7bc');
  p.px(9, 4, '#ffffff');
});
T.stump = obj((p) => {
  p.rect(4, 9, 8, 5, WDD); p.rect(4, 9, 1, 5, '#4f3622'); p.px(3, 14, '#4f3622'); p.px(12, 14, WDD); p.rect(4, 14, 8, 1, '#4f3622');
  p.ell(8, 8.5, 4.5, 2.6, WL); p.ell(8, 8.5, 2.8, 1.5, W); p.px(8, 8, WD); p.px(7, 8, WL);
  p.px(11, 11, '#6f9f52'); p.px(11, 12, '#6f9f52');
});
function cliff(p: Pix, base: string, dark: string, light: string, cap: string, capL: string): void {
  p.fill(base);
  // rock columns: lit left edge, shadowed right edge, staggered ledges
  const xs = [0, 3, 7, 10, 14, 16];
  for (let i = 0; i < 5; i++) {
    const x0 = xs[i]!, w = xs[i + 1]! - x0;
    const c = mix(base, i % 2 ? dark : light, 0.12 + hash(i, 0, 62) * 0.14);
    p.rect(x0, 0, w, 16, c);
    p.rect(x0, 0, 1, 16, mix(base, light, 0.7));
    p.rect(x0 + w - 1, 0, 1, 16, dark);
    for (const k of [0, 1]) {
      const y = 4 + Math.floor(hash(i, k + 1, 62) * 5) + k * 6;
      p.rect(x0, y, w - 1, 1, dark); p.rect(x0, y + 1, w - 1, 1, light);
    }
  }
  p.speckle(mix(base, dark, 0.5), 0.05, 63, true);
  p.rect(0, 0, 16, 2, cap); p.rect(0, 0, 16, 1, capL);
  for (let x = 0; x < 16; x++) if (hash(x, 0, 64) < 0.45) p.px(x, 2, cap);
  p.rect(0, 15, 16, 1, darken(dark, 0.3));
}
T.cliff = (p) => cliff(p, '#8a8378', '#5a554f', '#b3aa98', '#a5c46e', '#c2d98a');
T.cliff_snow = (p) => cliff(p, '#7c8799', '#4d566b', '#a6b6c8', '#e0eef0', '#ffffff');
T.cliff_sand = (p) => cliff(p, '#b98a50', '#80533e', '#dbad68', '#f1d69b', '#f8e6b8');
T.cliff_dark = (p) => cliff(p, '#463f4c', '#221f29', '#655c6e', '#5e5666', '#7a7184');

T.reeds = ((p) => {
  for (const [x, y] of [[3, 5], [6, 2], [9, 4], [12, 6]] as const) {
    p.rect(x, y + 3, 1, 12 - y, '#5f8a4e'); p.rect(x, y, 1, 3, '#8f6a42'); p.px(x, y, '#b58a5a');
    p.px(x + 1, 11, '#a7bd72'); p.px(x + 2, 10, '#a7bd72'); p.px(x - 1, y + 3, '#3d5a45'); p.px(x - 1, 14, '#3d5a45');
  }
});
T.flower = obj((p) => {
  p.rect(8, 8, 1, 6, '#4a8a55'); p.rect(5, 11, 3, 1, '#6f9f52'); p.rect(9, 12, 3, 1, '#6f9f52'); p.px(5, 10, '#6f9f52'); p.px(11, 11, '#6f9f52');
  for (const [x, y] of [[8, 3], [6, 5], [10, 5], [7, 7], [9, 7]] as const) p.rect(x - 1, y - 1, 2, 2, '#f1a6b4');
  p.rect(6, 3, 5, 4, '#f1a6b4'); p.px(6, 3, null); p.px(10, 3, null); p.rect(7, 2, 3, 1, '#f8cdd6');
  p.rect(7, 4, 3, 2, '#f6d76a'); p.px(8, 5, '#e59a3a');
});
T.mushroom = obj((p) => {
  p.rect(7, 10, 3, 4, '#f4efd0'); p.px(9, 11, '#c9bca1'); p.px(9, 12, '#c9bca1');
  p.ell(8.5, 8, 5, 3.4, '#c4493e'); p.rect(4, 9, 9, 1, '#8f2f33');
  p.rect(6, 6, 2, 2, '#f4efd0'); p.px(10, 6, '#f4efd0'); p.px(11, 8, '#f4efd0'); p.px(5, 8, '#f4efd0');
  p.rect(3, 13, 2, 2, '#c4493e'); p.px(3, 13, '#f4efd0'); p.px(4, 15, '#f4efd0');
});
T.bones = obj((p) => {
  const b = '#e6dfc8', d = '#a89f8a';
  p.rect(3, 4, 6, 4, b); p.rect(4, 3, 4, 1, b); p.rect(4, 8, 4, 2, b); p.px(4, 5, K); p.px(5, 5, K); p.px(7, 5, K); p.px(6, 7, d); p.px(5, 9, d); p.px(7, 9, d); p.rect(3, 7, 1, 1, d);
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
T.lilypad = (p) => {
  p.ell(8, 8.5, 5.5, 4.5, '#4a8a55'); p.ell(8, 8, 4.5, 3.5, '#6fa857');
  p.poly([8, 8, 14, 5, 14, 9], '#00000000'); p.map((x, y, c) => (c === '#00000000' ? null : (x + y) % 5 === 0 && c === '#6fa857' ? '#8cc070' : undefined));
  p.rect(5, 6, 2, 2, '#f4efd0'); p.px(5, 6, '#f1a6b4'); p.px(6, 7, '#f6d76a');
  p.rect(4, 13, 6, 1, '#3a6f96');
};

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
T.tree_canopy = obj((p) => { foliage(p, 10, 7, 5.4, '#37694a', '#203e35', '#5f9a4e'); p.rect(3, 15, 10, 1, '#203e35'); });
T.veil_canopy = obj((p) => { foliage(p, 10, 7, 5.4, '#3b9aa3', '#2a5f78', '#8fe0e0'); p.rect(3, 15, 10, 1, '#2a5f78'); p.px(6, 8, '#e3f6f0'); p.px(11, 11, '#c08fe0'); });
function canopyTip(p: Pix, base: string, dark: string, light: string, snow?: string): void {
  p.poly([8, 3, 13, 11, 3, 11], base); p.poly([8, 4, 12, 11, 9, 11], dark); p.line(7, 5, 4, 10, snow ?? light);
  p.poly([8, 8, 15, 16, 1, 16], base); p.poly([8, 9, 14, 16, 9, 16], dark); p.line(7, 10, 3, 15, snow ?? light);
  if (snow) { p.rect(7, 3, 2, 2, snow); p.line(6, 5, 4, 9, snow); p.line(6, 10, 3, 14, snow); p.px(9, 5, snow); p.px(9, 10, snow); }
}
T.pine_canopy = obj((p) => canopyTip(p, '#37694a', '#203e35', '#5f9a4e'));
T.snow_canopy = obj((p) => canopyTip(p, '#3d6a5c', '#203e35', '#5f9a4e', '#e0eef0'));
T.arch_top = (p) => {
  p.rect(0, 6, 16, 10, '#8a867c'); p.rect(0, 6, 16, 1, SL); p.rect(0, 15, 16, 1, SDD); p.rect(0, 14, 16, 1, '#5e5c5a');
  for (const x of [3, 11]) p.rect(x, 7, 1, 7, '#5e5c5a');
  p.rect(6, 5, 4, 10, '#a8a499'); p.rect(6, 5, 4, 1, '#e6dcc4'); p.rect(9, 6, 1, 9, SD); p.rect(5, 6, 1, 9, '#5e5c5a'); p.rect(10, 6, 1, 9, '#5e5c5a');
  p.speckle('#7f7b72', 0.06, 76, true);
};
