// Tiles of region 8: the marsh (black water, peat, milestones, bells, graves) and the far north-east (leaning crystals, the ghosts
// of broken things). Listed in src/core/tileset.ts, groups 'marsh' and 'far'.

import { hash, type Pix } from './draw';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const OUT = '#231f22';
const WOODL = '#d6bd92', WOODD = '#7c6345';
const PEAT = '#5b4636', PEATL = '#7d6349', PEATD = '#38291f';
const STONE = '#a19c8e', STONEL = '#cbc5b2', STONED = '#6f6b63';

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

// ---------------------------------------------------------------- old stone (the milestones are in marshpics.ts)
/** A grave in the marsh keeps its own small lamp. */
T.grave_lamp = (p, f) => {
  p.poly([2, 15, 2, 6, 4, 4, 7, 4, 9, 6, 9, 15], STONE); p.rect(2, 6, 1, 9, STONEL); p.rect(8, 7, 1, 8, STONED); p.rect(4, 8, 3, 1, STONED); p.rect(5, 7, 1, 4, STONED);
  p.rect(11, 9, 4, 5, '#3a3440'); p.rect(12, 10, 2, 3, f ? '#ffe9a0' : '#f1b85a'); p.px(12, 8, '#3a3440'); p.px(13, 8, '#3a3440');
  p.outline(OUT); p.px(10, 11, 'rgba(255,220,140,0.5)'); p.px(12 + f, 12, '#fff6d0');
};

// ---------------------------------------------------------------- the sunk church
// ---------------------------------------------------------------- animals that only stand there
/** On one leg, the other drawn up; the neck bent, the bill pointing down at something before its feet. */
T.heron = (p) => {
  p.ell(10.4, 8.4, 4, 2.2, '#8f9db0'); p.ell(9.8, 7.6, 3, 1.3, '#b4c0cf'); p.poly([11, 7.4, 16, 9.4, 15, 11, 11, 10], '#5e6b82'); p.px(12, 8, '#8f9db0');
  // the neck: a long S up out of the breast, over, and down to the bill
  for (const [x, y] of [[7, 8], [6, 7], [6, 6], [7, 5], [7, 4], [7, 3], [6, 2]] as const) { p.px(x, y, '#e8edf0'); p.px(x + 1, y, '#b9c4d0'); }
  p.rect(4, 1, 3, 2, '#e8edf0'); p.px(6, 1, '#26232c'); p.px(7, 1, '#26232c'); p.px(8, 2, '#26232c'); p.px(4, 2, '#26232c');
  p.px(3, 3, '#f1c46a'); p.px(4, 3, '#e0a040'); p.px(2, 4, '#f1c46a'); p.px(3, 4, '#c98f4a'); p.px(2, 5, '#e0a040'); p.px(1, 6, '#c98f4a');
  p.outline(OUT);
  p.rect(9, 11, 1, 5, '#b07a3c'); p.px(10, 11, '#b07a3c'); p.px(11, 12, '#8a5c2e'); p.px(10, 13, '#8a5c2e'); p.px(8, 15, '#b07a3c'); p.px(10, 15, '#8a5c2e');
};
// ---------------------------------------------------------------- far north-east
const CR = '#a78fe0', CRL = '#efe8ff', CRD = '#6a4fa8', CRDD = '#3f2d6e';
T.lean_small = (p, _f, v = 0) => {
  p.ell(8, 14, 5, 1.6, 'rgba(12,8,20,0.45)');
  p.poly([5, 15, 9 + v, 5, 13 + v, 3, 11, 15], CR); p.poly([5, 15, 9 + v, 5, 10 + v, 6, 7, 15], CRL); p.poly([3, 15, 4, 11, 6, 13, 6, 15], CRD);
  p.outline(CRDD);
};
TILE_VARIANTS.lean_small = 2;
/** A trunk cut through above its roots, hanging in the void with a clod of earth still round them. */
T.cut_trunk = (p) => {
  p.ell(8, 11, 6, 2, '#53437f'); p.rect(3, 11, 10, 2, '#3f2d6e'); p.rect(4, 13, 7, 1, '#33245c'); p.rect(5, 14, 2, 1, '#33245c'); p.rect(9, 14, 1, 1, '#33245c'); p.rect(3, 10, 4, 1, '#7a63ad');
  p.rect(5, 1, 5, 9, '#5f6f9c'); p.rect(5, 1, 1, 9, '#a9bad6'); p.rect(6, 1, 1, 9, '#7f90b6'); p.rect(9, 1, 1, 9, '#46527c'); p.rect(4, 9, 7, 1, '#5f6f9c'); p.px(4, 10, '#7f90b6'); p.px(7, 10, '#5f6f9c'); p.px(11, 10, '#46527c'); p.rect(7, 5, 2, 1, '#46527c'); p.px(8, 7, '#46527c');
  p.outline('#1d1736');
  p.rect(5, 1, 5, 2, '#e8dcc0'); p.px(6, 1, '#c4a878'); p.px(8, 2, '#c4a878'); p.px(9, 1, '#c4a878');
};
const CROWNS = [
  ['.....#####......', '...#########....', '..############..', '.#############..', '.##############.', '.##############.', '.##############.', '..#############.', '..############..', '...####.#####...', '......###.......'],
  ['................', '.......####.....', '....#########...', '..############..', '.##############.', '.##############.', '.##############.', '.#############..', '..############..', '....###.####....', '......###.......'],
];
/** Its crown, cut off level a hand above the trunk. */
T.cut_crown = (p, _f, v = 0) => {
  CROWNS[v % 2]!.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    p.px(x, y + 2, x + y < 8 ? '#7fd8de' : x + y < 16 ? '#4bacbb' : '#2f7f95');
  }));
  for (const [x, y] of v % 2 ? [[7, 4], [3, 7], [9, 7], [5, 10]] as const : [[5, 4], [9, 6], [3, 8], [8, 10]] as const) { p.rect(x, y, 3, 1, '#b4f0ec'); p.px(x - 1, y + 1, '#7fd8de'); p.rect(x + 1, y + 2, 3, 1, '#2f7f95'); }
  p.rect(6, 12, 3, 1, '#46527c');
  p.outline('#1b3350');
  p.rect(6, 13, 3, 1, '#c4a878');
};
TILE_VARIANTS.cut_crown = 2;
/** Steps of white stone that stand in the air. */
T.sky_stair = (p) => {
  p.fill('#d5cfe0');
  for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 1, '#ffffff'); p.rect(0, y + 1, 16, 1, '#ece7f4'); p.rect(0, y + 3, 16, 1, '#8f84aa'); }
  p.rect(0, 0, 1, 16, '#f7f3ff'); p.rect(15, 0, 1, 16, '#8f84aa'); p.px(5, 6, '#a79dc0'); p.px(6, 6, '#a79dc0'); p.px(10, 13, '#a79dc0');
};
