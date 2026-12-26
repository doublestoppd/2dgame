// Tiles of region 8: the marsh (black water, peat, milestones, bells, graves) and the far north-east (leaning crystals, the ghosts
// of broken things). Listed in src/core/tileset.ts, groups 'marsh' and 'far'.

import { darken, hash, lighten, type Pix } from './draw';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const OUT = '#231f22';
const WOOD = '#b89a70', WOODL = '#d6bd92', WOODD = '#7c6345', WOODDD = '#4a3a2c';
const PEAT = '#5b4636', PEATL = '#7d6349', PEATD = '#38291f';
const STONE = '#a19c8e', STONEL = '#cbc5b2', STONED = '#6f6b63', STONEDD = '#474549';

// ---------------------------------------------------------------- ground
const A = Math.PI / 8;
function still(p: Pix, f: number, base: string, dark: string, lo: string, hi: string, seed: number, n: number): void {
  p.fill(base);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.sin((x + y * 2) * A + seed) + Math.sin((y * 3 - x) * A + seed * 2) > 1.5) p.px(x, y, dark);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 1, seed + 60) * 16), y = Math.floor((i + 0.2 + hash(i, 2, seed + 60) * 0.6) * (16 / n));
    const ph = (f + i * 2 + seed) % 4, len = [2, 5, 3, 0][ph]!;
    for (let j = 0; j < len; j++) p.px((x + j) % 16, y % 16, ph === 1 && j > 0 && j < 4 ? hi : lo);
  }
}
T.blackwater = (p, f, v = 0) => still(p, f, '#2c2b31', '#26252b', '#47464c', '#7c7a72', 5 + v * 2, 2);
TILE_VARIANTS.blackwater = 3;

/** Boards laid across the way: `cross` true for a walk that runs north-south. */
function boards(p: Pix, cross: boolean, base: string, light: string, dark: string, gap: string, v: number): void {
  p.fill(base);
  const put = (a: number, b: number, c: string): void => (cross ? p.px(b, a, c) : p.px(a, b, c));
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    const k = a % 4;
    if (k === 0) put(a, b, light);
    if (k === 3) put(a, b, gap);
    if (k === 2 && hash(a >> 2, b, 71 + v) < 0.16) put(a, b, dark);
  }
  for (let i = 0; i < 4; i++) { put(i * 4 + 1, 2, dark); put(i * 4 + 1, 13, dark); }
  if (v === 1) for (let b = 5; b < 10; b++) put(5, b, dark);
}
T.boards_old = (p, _f, v = 0) => {
  boards(p, false, '#6e5c48', '#85715a', '#4d4034', '#2b2624', v);
  // a bite out of every third plank, moss in the joints
  p.rect(5, 0, 3, 4 + v * 2, '#3a3a2a'); p.rect(12, 11 - v, 3, 5, '#3a3a2a'); p.px(5, 4 + v * 2, '#85715a'); p.px(7, 5 + v * 2, '#85715a'); p.px(13, 10 - v, '#85715a');
  p.px(2, 7, '#7f9450'); p.px(1, 8, '#7f9450'); p.px(9, 12, '#7f9450');
};
TILE_VARIANTS.boards_old = 2;

/** A cut face of peat: courses of the spade, one above the other. */
T.peat_wall = (p, _f, v = 0) => {
  p.fill(PEAT);
  p.rect(0, 0, 16, 3, '#7f8f58'); for (let x = 0; x < 16; x++) if (hash(x, v, 850) < 0.5) p.px(x, 3, '#6b7b4b');
  for (let r = 0; r < 3; r++) {
    const y = 4 + r * 4;
    p.rect(0, y, 16, 1, PEATL); p.rect(0, y + 3, 16, 1, PEATD);
    for (let i = 0; i < 3; i++) p.rect((i * 6 + r * 3 + v * 2) % 16, y, 1, 4, PEATD);
  }
  p.px(4 + v * 3, 9, '#a08a68'); p.px(5 + v * 3, 9, '#a08a68');
};
TILE_VARIANTS.peat_wall = 3;
/** Bricks of peat stacked to dry, with air between them. */
T.peat_stack = (p, _f, v = 0) => {
  const brick = (x: number, y: number, w: number): void => { p.rect(x, y, w, 3, PEAT); p.rect(x, y, w, 1, PEATL); p.rect(x + w - 1, y + 1, 1, 2, PEATD); p.rect(x, y + 3, w, 1, PEATD); };
  brick(1, 11, 6); brick(8, 11, 6); brick(2, 7, 5); brick(8, 7, 5); brick(4, 3, 7);
  if (v === 1) { p.rect(5, 2, 3, 1, '#7f8f58'); p.px(9, 6, '#7f8f58'); }
  p.outline(OUT);
};
TILE_VARIANTS.peat_stack = 2;
T.spade = (p) => {
  p.line(8, 1, 8, 10, WOODL); p.line(9, 1, 9, 10, WOODD); p.rect(6, 1, 6, 1, WOODL); p.rect(6, 2, 6, 1, WOODD);
  p.poly([6, 9, 12, 9, 11, 14, 7, 14], '#8d93a0'); p.rect(6, 9, 1, 4, '#c5ccd4');
  p.outline(OUT); p.rect(5, 14, 8, 1, PEATD); p.rect(4, 15, 9, 1, PEAT);
};

// ---------------------------------------------------------------- old stone
/** Milestones: as many notches as miles are left. The last one has none. */
for (const n of [0, 1, 2, 3]) {
  T[`milestone_${n}`] = (p) => {
    const lean = n === 0 ? 1 : 0;
    p.poly([4, 15, 4 + lean, 3, 6 + lean, 0, 10 + lean, 0, 12 + lean, 3, 12, 15], STONE);
    p.rect(4 + lean, 3, 1, 11, STONEL); p.rect(6 + lean, 0, 4, 1, STONEL); p.rect(11 + lean, 4, 1, 11, STONED); p.rect(4, 14, 9, 1, STONED);
    for (let i = 0; i < n; i++) { p.rect(6, 4 + i * 3, 5, 1, STONEDD); p.rect(6, 5 + i * 3, 5, 1, STONEL); }
    if (n === 0) { p.px(6, 9, '#7f9450'); p.px(7, 10, '#7f9450'); p.px(6, 10, '#a7bd72'); p.line(9, 3, 10, 7, STONED); }
    p.outline(OUT); p.px(3, 15, '#7f9450'); p.px(13, 15, '#7f9450');
  };
}
/** A grave in the marsh keeps its own small lamp. */
T.grave_lamp = (p, f) => {
  p.poly([2, 15, 2, 6, 4, 4, 7, 4, 9, 6, 9, 15], STONE); p.rect(2, 6, 1, 9, STONEL); p.rect(8, 7, 1, 8, STONED); p.rect(4, 8, 3, 1, STONED); p.rect(5, 7, 1, 4, STONED);
  p.rect(11, 9, 4, 5, '#3a3440'); p.rect(12, 10, 2, 3, f ? '#ffe9a0' : '#f1b85a'); p.px(12, 8, '#3a3440'); p.px(13, 8, '#3a3440');
  p.outline(OUT); p.px(10, 11, 'rgba(255,220,140,0.5)'); p.px(12 + f, 12, '#fff6d0');
};
/** Muddy prints that walk east. */
T.mud_prints = (p) => { for (const [x, y] of [[1, 5], [5, 9], [9, 5], [13, 9]] as const) { p.rect(x, y, 3, 2, '#5c4d38'); p.px(x + 3, y, '#5c4d38'); p.px(x + 3, y + 1, '#5c4d38'); } };

// ---------------------------------------------------------------- the sunk church
T.bell_great = (p) => {
  p.rect(0, 0, 16, 3, WOODD); p.rect(0, 0, 16, 1, WOODL); p.rect(0, 2, 16, 1, WOODDD); p.rect(0, 3, 2, 13, WOODD); p.rect(14, 3, 2, 13, WOODD); p.rect(0, 3, 1, 13, WOOD);
  p.poly([6, 3, 10, 3, 12, 6, 12, 11, 14, 14, 2, 14, 4, 11, 4, 6], '#b98a3c'); p.rect(5, 5, 1, 7, '#f0d083'); p.rect(6, 4, 1, 3, '#f0d083'); p.rect(10, 6, 2, 6, '#80592a'); p.rect(3, 12, 11, 1, '#80592a'); p.rect(3, 13, 11, 1, '#d9ad58');
  p.rect(7, 14, 3, 2, '#3a2f2a');
};
T.bell_small = (p, _f, v = 0) => {
  p.rect(0, 1, 16, 2, WOODD); p.rect(0, 1, 16, 1, WOODL); p.rect(7, 3, 2, 2, '#3a3440');
  const h = 7 + v;
  p.poly([6, 5, 10, 5, 11, 7, 11, 3 + h, 13, 5 + h, 3, 5 + h, 5, 3 + h, 5, 7], '#b98a3c'); p.rect(6, 6, 1, h - 3, '#f0d083'); p.rect(10, 7, 1, h - 3, '#80592a'); p.rect(4, 4 + h, 9, 1, '#d9ad58'); p.px(8, 6 + h, '#3a2f2a');
  p.outline(OUT);
};
TILE_VARIANTS.bell_small = 3;
// ---------------------------------------------------------------- animals that only stand there
T.heron = (p) => {
  p.rect(7, 11, 1, 5, '#c98f4a'); p.rect(9, 11, 1, 5, '#c98f4a');
  p.ell(8.5, 8.6, 4.4, 2.6, '#8f9db0'); p.rect(11, 8, 3, 2, '#5e6b82'); p.rect(5, 1, 2, 7, '#d5dbe2'); p.rect(5, 0, 3, 2, '#e8edf0'); p.rect(1, 1, 4, 1, '#e0a040'); p.px(6, 0, '#26232c'); p.px(7, 0, '#26232c'); p.px(8, 1, '#26232c'); p.px(5, 1, '#26232c');
  p.outline(OUT);
};
// ---------------------------------------------------------------- far north-east
const CR = '#a78fe0', CRL = '#efe8ff', CRD = '#6a4fa8', CRDD = '#3f2d6e';
/** A crystal that leans toward the Temple; `lean_top` is its point, one cell up. */
T.lean = (p, _f, v = 0) => {
  p.ell(7, 14, 7, 1.8, 'rgba(12,8,20,0.45)');
  p.poly([2, 15, 7, 0, 15, 0, 11, 15], CR); p.poly([2, 15, 7, 0, 9, 0, 5, 15], CRL); p.poly([9, 15, 13, 0, 15, 0, 12, 15], CRD);
  p.poly([0, 15, 2, 9, 5, 12, 5, 15], CRD); p.poly([11, 15, 14, 8, 15, 11, 14, 15], CR);
  if (v) p.line(7, 3, 6, 10, '#ffffff');
  p.rect(1, 15, 13, 1, CRDD);
};
T.lean_top = (p) => { p.poly([7, 15, 11, 5, 15, 2, 15, 15], CR); p.poly([7, 15, 11, 5, 12, 6, 9, 15], CRL); p.poly([13, 15, 15, 5, 15, 15], CRD); p.rect(7, 15, 2, 1, CRL); };
T.lean_small = (p, _f, v = 0) => {
  p.ell(8, 14, 5, 1.6, 'rgba(12,8,20,0.45)');
  p.poly([5, 15, 9 + v, 5, 13 + v, 3, 11, 15], CR); p.poly([5, 15, 9 + v, 5, 10 + v, 6, 7, 15], CRL); p.poly([3, 15, 4, 11, 6, 13, 6, 15], CRD);
  p.outline(CRDD);
};
TILE_VARIANTS.lean = 2; TILE_VARIANTS.lean_small = 2;
/** The other half of a broken thing: two outlines that do not quite agree. */
const TEAL = 'rgba(101,215,212,0.75)', TEALS = 'rgba(101,215,212,0.16)', PINK = 'rgba(224,96,190,0.6)';
T.ghost_stair = (p, f) => {
  p.fill(TEALS);
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) if ((x + y + f) % 3 < 2) { p.px(x, y, TEAL); if (x > 0 && y < 15) p.px(x - 1, y + 1, 'rgba(224,96,190,0.35)'); }
  p.rect(0, 0, 1, 16, TEAL); p.rect(15, 0, 1, 16, PINK);
};
T.ghost_trunk = (p, f) => {
  for (let y = 0; y < 15; y++) if ((y + f) % 3 < 2) { p.px(6, y, TEAL); p.px(10, y, TEAL); p.px(5 + f, y, PINK); }
  p.rect(5, 15, 7, 1, TEAL);
};
/** Steps of white stone that stand in the air. */
T.sky_stair = (p) => {
  p.fill('#d5cfe0');
  for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 1, '#ffffff'); p.rect(0, y + 1, 16, 1, '#ece7f4'); p.rect(0, y + 3, 16, 1, '#8f84aa'); }
  p.rect(0, 0, 1, 16, '#f7f3ff'); p.rect(15, 0, 1, 16, '#8f84aa'); p.px(5, 6, '#a79dc0'); p.px(6, 6, '#a79dc0'); p.px(10, 13, '#a79dc0');
};
/** The garden wall of the two worlds: solid in one, a drawing in the other. */
const rift = (base: string) => (p: Pix): void => {
  p.fill(base); const d = darken(base, 0.45), l = lighten(base, 0.45);
  for (const [x, y, w] of [[0, 1, 7], [8, 1, 8], [0, 6, 4], [5, 6, 7], [13, 6, 3], [0, 11, 9], [10, 11, 6]] as const) { p.rect(x, y, w, 1, l); p.rect(x, y + 4, w, 1, d); p.rect(x + w - 1, y, 1, 4, d); }
  p.rect(0, 0, 16, 1, '#f3edff');
};
const riftOff = (c: string) => (p: Pix): void => {
  for (let i = 0; i < 16; i++) if (i % 4 < 2) { p.px(i, 0, c); p.px(i, 15, c); p.px(0, i, c); p.px(15, i, c); }
  for (const [x, y] of [[4, 5], [5, 5], [6, 5], [10, 10], [11, 10], [9, 5], [3, 10]] as const) p.px(x, y, c);
};
T.wall_teal = rift('#3f9da3');
T.wall_teal_off = riftOff('#65d7d4');
