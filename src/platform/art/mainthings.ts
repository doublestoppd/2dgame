// The things that tell the main story where they stand: a bell on its post, the tag board of the mine, a chair with a
// basket pushed up against it, a washing line on the other side.
//
// Each is painted once as a whole (`prop:<id>`, for scenes) and cut into tiles for the maps; sizes and how each stands
// are in src/core/tileset.ts (MAIN_THINGS). What moves or changes has more pictures as `prop:` only, see MORE below.

import { MAIN_THINGS } from '../../core/tileset';
import { LOOKS } from '../../game/data';
import { body, groundShadow, rim } from './creatures';
import { DOG_HOLDS, DOG_PAL } from './dog';
import { K, Pix, darken, hash, lighten } from './draw';
import { OBJECTS } from './objects';
import { limb, piece, planks, OAK, TIMBER, STONE } from './south';
import { TILE_PAINTERS as T } from './tiles';

type Paint = (p: Pix, f: number) => void;
const SHADE = 'rgba(21,15,31,0.30)', INK = '#2b1d15';
const IRON = { k: K, g: '#565463', G: '#a5a5b6', i: '#383642' };
const shade = (p: Pix, cx: number, hw: number, y = p.h - 1): void => groundShadow(p, cx, hw, y);

// ------------------------------------------------------------ small things on the ground
const ball: Paint = (p, f) => {
  p.stamp([
    '..kkkk..',
    '.kLLbbk.',
    'kLsLbbbk',
    'kLLbbbck',
    'kwwwwwwk',
    'kbbbbcck',
    '.kbbcck.',
    '..kkkk..',
  ], f === 1 ? { k: K, L: '#9cc4ff', s: '#ffffff', b: '#3f78dc', c: '#24489c', w: '#3f78dc' } : { k: K, L: '#9cc4ff', s: '#ffffff', b: '#3f78dc', c: '#24489c', w: '#f4efd0' }, 4, 7);
  if (f === 1) for (const [x, y] of [[8, 8], [8, 9], [9, 10], [9, 11], [9, 12], [8, 13]] as const) p.px(x, y, '#f4efd0');
  shade(p, 8, 3);
};
const hat: Paint = (p) => {
  const c = LOOKS.oswin?.hatColor ?? '#3d4a8c';
  p.stamp([
    '.kkkk.......',
    'kHHhhkk.....',
    'kHkkhhhk....',
    '.k.kHhhhk...',
    '...kHhhhdk..',
    '..kHhhhhhdk.',
    '..kGgggGggk.',
    '.kkHhhrhddkk',
    'kHHHhhhhhddk',
    'kdddddddddk.',
    '.kkkkkkkkk..',
  ].map((r) => r.padEnd(12, '.')), { k: K, H: lighten(c, 0.4), h: c, d: darken(c, 0.35), g: '#e0c070', G: '#f8e6a0', r: '#c4493e' }, 2, 4);
  shade(p, 8, 6);
};
const WETD = 'rgba(32,34,58,0.8)', GLINT = 'rgba(226,246,255,0.85)';
/** Bare feet, half as wide and twice as long as Finn's: three toes, the ball, a thin sole, the heel. */
const foot = (p: Pix, x: number, y: number, side = false, flip = false): void => {
  const rows = ['w..', '.w.', 'w.w', 'www', 'www', '.ww', '.w.', '.w.', '.ww', '.ww'];
  rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== 'w') return; const a = flip ? 2 - i : i; p.px(x + (side ? 9 - j : a), y + (side ? a : j), WETD); }));
  p.px(side ? x + 5 : x + 1, side ? y + 1 : y + 4, GLINT);
};
const printsV: Paint = (p) => { foot(p, 3, 6); foot(p, 10, 0, false, true); };
const printsH: Paint = (p) => { foot(p, 0, 10, true, true); foot(p, 6, 3, true); };
const rings: Paint = (p) => {
  // where a wet bucket has stood: two rings that cross, nothing inside them
  for (const [cx, cy] of [[5.5, 5], [10, 11]] as const) for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 4.6), y = Math.round(cy + Math.sin(a) * 3.4);
    p.px(x, y, Math.sin(a) > -0.5 ? 'rgba(38,40,66,0.70)' : 'rgba(38,40,66,0.48)');
    if (Math.sin(a) > 0.4 && p.get(x, y + 1) == null) p.px(x, y + 1, 'rgba(255,248,224,0.55)');
  }
  p.px(5, 5, GLINT); p.px(6, 5, 'rgba(38,40,66,0.45)'); p.px(11, 11, 'rgba(38,40,66,0.45)');
};

// ------------------------------------------------------------ bells
const BRONZE = { k: K, b: '#c98a3c', B: '#f3cf7e', H: '#fff0be', c: '#8a5526', o: '#4a2c1c' };
const GREEN = { k: K, b: '#5aa08c', B: '#a4dcc4', H: '#dcf6e6', c: '#35705f', o: '#1d3a36', g: '#565463', G: '#a5a5b6', i: '#383642', r: '#8a5526' };
const BELL = ['...kk...', '..kBck..', '.kHbbck.', '.kBbbck.', '.kBbbck.', 'kHBbbcck', 'kBbbbbck', 'kkkkkkkk', '...oo...'];
/** It hangs from its crown at (x + 4, y) and swings round it. */
const swung = (p: Pix, rows: string[], pal: Record<string, string>, x: number, y: number, lean: number): void => rows.forEach((r, j) => p.stamp([r], pal, x + Math.round((lean * j) / (rows.length - 1)) + (j === rows.length - 1 ? -Math.sign(lean) : 0), y + j));
const LEAN = [0, -3, 3];
const postBell: Paint = (p, f) => {
  // a post of old oak, a beam with a strut, the bell under its end, and a rope so worn that it is only a few threads
  piece(p, (q) => { limb(q, [4, 31, 4, 2], 2.4, 2.1, TIMBER); q.rect(1, 1, 14, 3, TIMBER.base); q.rect(1, 1, 14, 1, TIMBER.hi); q.rect(1, 3, 14, 1, TIMBER.dark); q.line(6, 9, 10, 4, TIMBER.light); q.line(6, 10, 11, 4, TIMBER.dark); }, INK);
  swung(p, BELL, BRONZE, 7, 4, LEAN[f]!);
  const x = 11 + (f ? -LEAN[f]! / 3 : 0);
  p.rect(x, 13, 1, 8, '#fff0cc'); p.rect(x + 1, 13, 1, 8, '#a07c4c'); p.px(x + 1, 16, null); p.px(x + 1, 18, null); p.px(x, 21, '#a07c4c'); p.px(x + 1, 22, '#fff0cc'); p.px(x - 1, 22, '#a07c4c');
  shade(p, 5, 4);
};
const GATE = ['....kk....', '...kBck...', '..kHBbck..', '..kBbbck..', '..kHbbck..', '.kHBbrbck.', 'kHBbbbbcck', 'kBbbbbbbck', 'kkkkkkkkkk', '....oo....'];
const gateBell: Paint = (p, f) => {
  // On a bracket, green all over. (The top four rows of a wall tile are the dark above the wall: the bell stays below them.)
  swung(p, GATE, GREEN, 3, 6, LEAN[f]!);
  p.stamp(['kkkkkkkkkkkk', 'kGGGGggggiik', 'kkkkkkkkkkkk'], GREEN, 2, 4);
};
const cowbell: Paint = (p, f) => {
  // a crooked branch stuck in the ground, and the bell of a cow on a strap
  piece(p, (q) => { limb(q, [5, 31, 6, 18, 5, 8, 6, 2], 1.8, 1.3, OAK); limb(q, [6, 9, 10, 5, 13, 5], 1.3, 1, OAK); }, INK);
  p.rect(11, 6, 1, 3, '#a8453c'); p.rect(12, 6, 1, 3, '#7a2f2c');
  swung(p, ['..krk..', '.kkkkk.', '.kHBck.', '.kHbck.', '.kBbck.', 'kHBbbck', 'kBbbbck', 'kBbbbck', 'kkkkkkk', '..kGk..', '..kkk..'], { ...BRONZE, r: '#a8453c', b: '#9a7a52', B: '#d8bc8c', H: '#fff0cc', c: '#5f4a34', G: '#dde5ee' }, 9, 8, LEAN[f]!);
  p.rect(1, 29, 9, 2, null); piece(p, (q) => { q.ell(5, 29.5, 3.6, 1.8, STONE.base); q.rect(3, 28, 3, 1, STONE.hi); }, STONE.deep);
  shade(p, 6, 4);
};

// ------------------------------------------------------------ the barred door of the palace and its chain
const LINK = '#c9d6dc', LINKD = '#5c7078', LINKK = '#22343e';
/** Links along a line; `run` moves them on by half a link. */
const chain = (p: Pix, x0: number, y0: number, x1: number, y1: number, run = 0): void => {
  const flat = y0 === y1, n = flat ? x1 - x0 : y1 - y0;
  for (let i = 0; i <= n; i++) {
    const x = flat ? x0 + i : x0, y = flat ? y0 : y0 + i, k = (i + run * 2) % 4;
    const at = (o: number, c: string): void => p.px(flat ? x : x + o, flat ? y + o : y, c);
    if (k === 3) { at(-1, LINKK); at(0, LINKD); at(1, LINKK); } else if (k === 1) { at(-2, LINKK); at(-1, LINK); at(0, LINKK); at(1, LINKD); at(2, LINKK); } else { at(-2, LINKK); at(-1, k ? LINKD : LINK); at(0, LINK); at(1, LINKD); at(2, LINKK); }
  }
};
const wheel = (p: Pix, cx: number, cy: number, run: number): void => { p.ell(cx + 0.5, cy + 0.5, 5, 5, K); p.ell(cx + 0.5, cy + 0.5, 4, 4, '#8a7a4e'); p.ell(cx, cy, 3, 3, '#d8bf7c'); p.ell(cx + 0.5, cy + 0.5, 1.5, 1.5, K); for (const [x, y] of run ? [[2, 0], [-2, 0], [0, 2], [0, -2]] : [[2, 2], [-2, -2], [2, -2], [-2, 2]]) p.px(cx + x!, cy + y!, '#6d5c36'); };
const barDoor: Paint = (p, f) => {
  // two leaves of green bronze; across them a bar as thick as an arm that hangs from the chain
  const up = [0, 3, 6, 9, 9][f]!, open = f === 4;
  p.rect(0, 0, 16, 16, '#1d3a4a');
  if (open) { p.rect(2, 1, 12, 15, '#0f1d2a'); p.rect(2, 12, 12, 4, '#1a3040'); p.rect(0, 0, 2, 16, '#4c8d94'); p.rect(14, 0, 2, 16, '#2c5c66'); }
  else {
    p.rect(1, 1, 14, 15, '#3f7f86'); p.rect(1, 1, 6, 1, '#8ed0c8'); p.rect(9, 1, 6, 1, '#8ed0c8'); p.rect(1, 1, 1, 14, '#8ed0c8'); p.rect(9, 2, 1, 13, '#6cb0ae'); p.rect(7, 1, 2, 15, '#173240');
    for (const x of [3, 11]) for (const y of [4, 9]) { p.rect(x, y, 3, 4, '#2c5c66'); p.rect(x, y, 3, 1, '#1d3a4a'); }
    p.rect(1, 15, 14, 1, '#24505a');
  }
  const y = 9 - up;
  if (y > 1) chain(p, 8, 0, 8, y - 1, f % 2);
  p.rect(0, y, 16, 5, K); p.rect(0, y + 1, 16, 3, '#c98a3c'); p.rect(0, y + 1, 16, 1, '#f3cf7e'); p.rect(0, y + 3, 16, 1, '#8a5526');
  for (const x of [2, 7, 12]) { p.rect(x, y + 1, 2, 3, '#565463'); p.px(x, y + 1, '#a5a5b6'); }
};

// ------------------------------------------------------------ the mine
const TAG = { b: '#e2a93e', B: '#ffe9a0', c: '#93621f' };
/** Thirty-two hooks, eight to a row. One tag is missing: its hook is bare on a clean patch of wood. */
const GAP = [5, 1] as const;
const board = (full: boolean): Paint => (p) => {
  piece(p, (q) => { q.rect(1, 6, 30, 24, OAK.base); planks(q, [1, 6, 31, 6, 31, 30, 1, 30], { ...OAK, base: '#6d5038', light: '#8a6a48', dark: '#573e2b', deep: '#443022' }, 0, 6, 3); q.rect(1, 6, 1, 24, '#b58a5a'); q.rect(30, 6, 1, 24, '#443022'); }, INK);
  // a little roof over it
  piece(p, (q) => { q.poly([0, 7, 3, 2, 29, 2, 32, 7], '#5e6a78'); q.rect(3, 2, 26, 1, '#a9b6c2'); q.rect(1, 6, 30, 1, '#434c58'); for (let x = 5; x < 30; x += 5) q.line(x, 3, x - 1, 5, '#434c58'); }, '#1f1f28');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
    const x = 3 + i * 3 + (i > 3 ? 2 : 0), y = 10 + j * 5, bare = i === GAP[0] && j === GAP[1];
    if (bare) p.rect(x - 1, y - 1, 4, 5, full ? '#8a6a48' : '#e0c094');
    p.px(x, y - 1, '#2a1c18');
    if (bare && !full) { p.px(x, y, '#2a1c18'); p.px(x, y + 1, '#2a1c18'); p.px(x + 1, y + 2, '#2a1c18'); p.px(x + 2, y + 1, '#2a1c18'); continue; }
    p.rect(x, y, 2, 3, TAG.b); p.px(x, y + 1, TAG.B); p.px(x, y, '#5c3a18'); p.px(x + 1, y + 2, TAG.c);
  }
};
/** A timber across the wall, on two props; the bark is off and somebody has cut days and pictures into it. */
const beam: Paint = (p) => {
  piece(p, (q) => { q.rect(1, 3, 4, 13, OAK.dark); q.rect(1, 3, 1, 13, OAK.light); q.rect(43, 3, 4, 13, OAK.dark); q.rect(43, 3, 1, 13, OAK.base); }, INK);
  piece(p, (q) => {
    q.rect(0, 1, 48, 12, '#c79a63'); q.rect(0, 1, 48, 1, '#f0cf98'); q.rect(0, 12, 48, 1, '#8a5f38'); q.rect(47, 1, 1, 12, '#8a5f38');
    for (let i = 0; i < 9; i++) q.rect(Math.floor(hash(i, 1, 77) * 44), 2 + Math.floor(hash(i, 2, 77) * 9), 4, 1, '#b98a55');
  }, INK);
  const cut = (x: number, y: number, h = 2): void => { p.rect(x, y, 1, h, '#4a2c1c'); p.px(x + 1, y, '#f0cf98'); };
  // each row is longer than the one before; every fifth cut lies across the four before it
  [6, 9, 13].forEach((n, r) => { for (let i = 0; i < n; i++) cut(2 + i * 2, 3 + r * 3); });
  // the sky, five times: an arch, and the crack in it that grows
  for (let k = 0; k < 5; k++) { const x = 29 + k * 4, y = 3; p.rect(x, y, 2, 1, '#4a2c1c'); p.px(x - 1, y + 1, '#4a2c1c'); p.px(x + 2, y + 1, '#4a2c1c'); for (let j = 0; j <= k + (k > 1 ? 1 : 0); j++) p.px(x + (j % 2), y + 1 + j, '#c02c1c'); }
};
/** A board in the floor of the same place, with two lines cut into it. */
const cutBoard: Paint = (p) => {
  piece(p, (q) => { q.rect(1, 3, 14, 9, '#a87b4c'); q.rect(1, 3, 14, 1, '#d2a870'); q.rect(1, 11, 14, 1, '#6e4a2c'); q.rect(1, 7, 14, 1, '#8f6640'); }, INK);
  for (const [x, y, w] of [[2, 5, 3], [6, 5, 2], [9, 5, 4], [2, 9, 4], [7, 9, 3], [11, 9, 2]] as const) { p.rect(x, y, w, 1, '#3e2418'); p.px(x, y - 1, '#3e2418'); if (w > 2) p.px(x + 2, y + 1, '#3e2418'); }
};
const pails: Paint = (p) => {
  // nine in a row, every lid up, every one empty
  for (let i = 0; i < 9; i++) {
    const x = 1 + Math.round(i * 10.5), y = 1 + (i * 5) % 2, tin = [{ a: '#8d97a6', A: '#e6edf4', c: '#59636f' }, { a: '#6fa39a', A: '#c8ece2', c: '#3f6c66' }, { a: '#a08c78', A: '#e6d6c0', c: '#6b5a4c' }][(i * 2) % 3]!;
p.stamp(['..kkkkkk..', '.kaaaaack.', '.kaiiiick.', '.kaiiiick.', '.kaiiiick.', 'kkkkkkkkkk', 'kAooooooAk', 'kAAAAAAAAk', 'kaagkkgack', 'kaaagGaack', 'kaaaaaacck', 'kcccccccck', '.kkkkkkkk.'], { k: K, o: '#2e2024', i: '#4a4652', g: '#4a4652', G: '#e0b04c', ...tin }, x, y);
  }
  shade(p, 48, 46);
};

// ------------------------------------------------------------ rooms where two lived
const WICK = { k: K, w: '#b07c48', h: '#e2b67c', d: '#7d5230', o: '#3a2618' };
const labChair: Paint = (p) => {
  // the chair, a notebook open on the seat
  piece(p, (q) => {
    q.rect(4, 6, 2, 25, OAK.base); q.rect(13, 6, 2, 25, OAK.dark); q.rect(4, 6, 1, 25, OAK.hi); q.rect(3, 5, 13, 3, OAK.light); q.rect(3, 5, 13, 1, OAK.hi); q.rect(6, 11, 7, 2, OAK.base); q.rect(6, 11, 7, 1, OAK.light);
    q.rect(3, 18, 13, 5, OAK.light); q.rect(3, 18, 13, 1, OAK.hi); q.rect(3, 22, 13, 2, OAK.dark);
  }, INK);
  p.rect(6, 25, 7, 6, null); p.rect(7, 25, 5, 1, OAK.dark);
  p.stamp(['.kkkkkkkkk.', 'kpppppcppqk', 'kpttpdcptqk', 'kpptpdcttqk', '.kkkkkkkkk.'], { k: K, p: '#fbf5e2', q: '#d6ccb0', c: '#b4a684', t: '#6a5c88', d: '#8a4a3a' }, 4, 16);
  // the basket: pushed up so close that the two touch, a blanket in it with a hollow
  p.stamp([
    '...kkkkkkkkkk...',
    '.kkhhhwhhwhhwkk.',
    'khhooooooooooddk',
    'kwoorrRRRRrrooDk',
    'kwhrrRssssRrrwdk',
    'kwwhrrrrrrrrwwdk',
    'khdwhdwhdwhdwhdk',
    'kwhdwhdwhdwhdwdk',
    'khdwhdwhdwhdwddk',
    '.kkkkkkkkkkkkkk.',
  ], { ...WICK, D: WICK.d, r: '#a8453c', R: '#d2705c', s: '#7a2f2c' }, 16, 21);
  shade(p, 10, 6); shade(p, 24, 8);
};
const tin: Paint = (p) => { p.stamp(['..kkkkkkkk..', '.kGGGggggik.', 'kGaaaAaaaaik', 'kgaaaaaaaaik', 'kGgaaaaaagik', '.kGgggggiik.', '..kkkkkkkk..'], { ...IRON, g: '#8d97a6', G: '#eef4fa', i: '#5a6472', a: '#4a9ac4', A: '#cfeef8' }, 2, 7); shade(p, 8, 5, 14); };
const CLAY = { k: K, w: '#b8603e', h: '#ee9f72', d: '#7e3c28', o: '#4a2418' };
const spoon: Paint = (p) => { p.stamp(['...........kk', '..........kWk', '..kkkkkkkkWk.', '.khhhhhhkWkk.', 'khooooookWoDk', 'khoooookWoodk', 'kwwoossssowdk', 'kwhwwwwwwwddk', '.kwwwwwwwddk.', '..kkkkkkkkk..'], { ...CLAY, W: '#f0cd94', D: CLAY.d, s: '#f0cd94' }, 1, 5); shade(p, 8, 5); };
const tea: Paint = (p, f) => {
  // his tin one with water, and beside it one from the shelf with tea in it, still steaming
  p.stamp(['.kkkkkk.', 'kGGgggik', 'kGaAaaik', 'kgaaaaik', '.kgggik.', '..kkkk..'], { ...IRON, g: '#8d97a6', G: '#eef4fa', i: '#5a6472', a: '#4a9ac4', A: '#cfeef8' }, 0, 9);
  p.stamp(['.kkkkkk.', 'kssssssk', 'ksttTtdk', 'kbttttek', '.kbbbek.', '..kkkk..'], { k: K, s: '#f4efd0', d: '#c9bfa4', t: '#a8602c', T: '#e0a05c', b: '#5a7fb5', e: '#3d5788' }, 8, 9);
  for (const [x, y] of f ? [[11, 7], [10, 6], [10, 5], [11, 4], [13, 6], [13, 5]] : [[10, 7], [11, 6], [11, 5], [10, 4], [13, 7], [12, 6]]) p.px(x!, y!, '#ffffffc8');
  shade(p, 4, 3); shade(p, 12, 3);
};
const chair: Paint = (p) => {
  // folds flat: crossed legs, a seat and a back of striped canvas
  piece(p, (q) => { q.line(3, 14, 12, 7, OAK.base); q.line(3, 15, 12, 8, OAK.dark); q.line(13, 14, 4, 7, OAK.light); q.line(13, 15, 4, 8, OAK.base); q.rect(2, 1, 2, 8, OAK.light); q.rect(12, 1, 2, 8, OAK.base); }, INK);
  piece(p, (q) => { for (let x = 3; x < 13; x++) { const s = x % 4 < 2; q.rect(x, 2, 1, 4, s ? '#c4493e' : '#f4efd0'); q.px(x, 5, s ? '#8f2f33' : '#c9bfa4'); q.rect(x, 8, 1, 3, s ? '#d2705c' : '#fffbe6'); q.px(x, 10, s ? '#8f2f33' : '#c9bfa4'); } }, INK);
  shade(p, 8, 6);
};
const WOOL = { base: '#5a7fb5', light: '#8fb0dc', dark: '#46658f', line: '#e6d5a1' };
const flat: Paint = (p) => {
  piece(p, (q) => { q.poly([2, 3, 30, 3, 31, 15, 1, 15], WOOL.base); q.map((x, y) => (y < 4 ? WOOL.light : x % 7 === 0 ? WOOL.dark : undefined)); q.rect(2, 6, 29, 1, WOOL.line); q.rect(1, 12, 30, 1, WOOL.line); q.rect(5, 4, 1, 11, WOOL.line); q.rect(26, 4, 1, 11, WOOL.line); }, '#1f2a44');
};
const half: Paint = (p) => {
  // one corner is already across
  piece(p, (q) => { q.poly([1, 4, 15, 4, 15, 14, 1, 14], WOOL.base); q.line(1, 11, 15, 11, WOOL.line); q.rect(12, 4, 1, 11, WOOL.line); }, '#1f2a44');
  piece(p, (q) => { q.poly([1, 4, 12, 4, 1, 13], WOOL.light); q.line(2, 10, 8, 4, WOOL.line); q.rect(1, 4, 10, 1, '#c2d6f0'); }, '#1f2a44');
};
const folded: Paint = (p) => { p.stamp(['.kkkkkkkkkkk.', 'kLLLLyLLLLLbk', 'kLbbbybbbbbbk', 'kbbbbybbbbbdk', 'kkkkkkkkkkkkk', 'kLbbbybbbbbdk', 'kkkkkkkkkkkkk', 'kLbbbybbbbbdk', 'kddddyddddddk', '.kkkkkkkkkkk.'], { k: '#1f2a44', L: WOOL.light, b: WOOL.base, d: WOOL.dark, y: WOOL.line }, 1, 5); shade(p, 8, 6); };

// ------------------------------------------------------------ those who waited outside
const WAX = { k: '#1a2350', b: '#4a7be0', B: '#a9c8ff', c: '#2b4aa0', w: K };
const camp: Paint = (p) => {
  // five stubs of blue candle, burned down in a lake of their own wax; behind them a tin cup
  p.stamp(['.kkkkkk..', 'kGaaagkk.', 'kGgggkkgk', 'kGgggi.kk'.replace('.', 'k'), 'kGggikkk.', '.kkkkk...'], { ...IRON, g: '#8d97a6', G: '#eef4fa', i: '#5a6472', a: '#5a3a28' }, 7, 1);
  p.stamp(['...kkkkkkkk...', '.kkbbbbbbbbkk.', 'kcbbBBBBBbbbck', '.kccccccccckk.', '..kkkkkkkkk...'], WAX, 1, 11);
  for (const [x, y, h] of [[2, 7, 6], [5, 10, 4], [8, 8, 6], [11, 10, 3]] as const) { p.rect(x - 1, y - 1, 5, h + 2, WAX.k); p.rect(x, y, 3, h, WAX.b); p.rect(x, y, 1, h, WAX.B); p.rect(x, y, 3, 1, '#d6e6ff'); p.px(x + 2, y + h - 1, WAX.c); p.px(x + 1, y - 1, '#2a1c18'); p.px(x + 1, y - 2, '#2a1c18'); }
  // the cushion, sat flat in the middle
  p.stamp(['..kkkkkkkkkkkk..', '.kRRRRRrrrrrrrk.', 'kRRrrrrrrrrrrrdk', 'kRrrrdsssssdrrdk', 'krrrrrddsddrrrdk', 'krrrrrrrrrrrrddk', 'kydrdrdrdrdrdryk', '.kkkkkkkkkkkkkk.'], { k: K, r: '#b04f88', R: '#e6a0c6', d: '#7a3560', s: '#5f2749', y: '#f0cf78' }, 0, 21);
  shade(p, 8, 7);
};
const PAPER = '#f1ead2', PAPERD = '#cfc4a2', RUB = '#3a3644';
/** A sheet that has been laid on carved stone and rubbed with black: the picture is what stayed white. */
const rubbing = (p: Pix, x: number, y: number, w: number, h: number, k: number): void => {
  p.rect(x - 1, y - 1, w + 2, h + 2, K); p.rect(x, y, w, h, PAPER); p.rect(x, y, w, 1, '#ffffff'); p.rect(x + w - 1, y + 1, 1, h - 1, PAPERD); p.rect(x + 1, y + 1, w - 2, h - 2, RUB);
  const m = [['.w.', 'www', '.w.', 'w.w'], ['w.w', '.w.', 'w.w', '.w.'], ['www', 'w.w', 'www', '.w.']][k % 3]!;
  p.stamp(m.slice(0, h - 2), { w: PAPER }, x + ((w - 3) >> 1), y + 1 + ((h - 2 - Math.min(m.length, h - 2)) >> 1));
};
const sunshade: Paint = (p) => {
  // the table under it, covered in sheets
  piece(p, (q) => { q.rect(8, 38, 2, 9, OAK.dark); q.rect(38, 38, 2, 9, OAK.deep); q.rect(5, 29, 38, 7, OAK.light); q.rect(5, 29, 38, 1, OAK.hi); q.rect(5, 36, 38, 3, OAK.dark); q.rect(5, 36, 38, 1, OAK.base); }, INK);
  rubbing(p, 7, 28, 7, 7, 0); rubbing(p, 29, 29, 8, 6, 1); rubbing(p, 14, 31, 6, 5, 2);
  p.rect(38, 30, 3, 4, K); p.rect(39, 30, 1, 3, '#8d97a6'); p.px(39, 29, RUB); // a stub of black chalk in its holder
  piece(p, (q) => { q.rect(23, 12, 2, 35, '#e6d5a1'); q.rect(24, 12, 1, 35, '#a88a54'); }, INK);
  p.rect(24, 33, 1, 1, '#a88a54');
  // the shade: eight stripes, the edge cut in tongues
  piece(p, (q) => {
    q.poly([24, 1, 34, 4, 43, 10, 47, 18, 1, 18, 5, 10, 14, 4], '#f4efd0');
    q.map((x, y) => { const u = (x - 23.5) / Math.max(1, (y + 3) * 1.18), s = Math.floor((u + 1.2) * 3.2) % 2 === 0; return s ? (x < 20 ? '#e0735a' : x > 34 ? '#9c3a36' : '#c4493e') : x < 20 ? '#fffbe6' : x > 34 ? '#cfc4a2' : '#f1ead2'; });
    for (let x = 1; x < 47; x++) if ((x + 1) % 6 < 4) { const c = q.get(x, 17); if (c) { q.px(x, 18, darken(c, 0.18)); q.px(x, 19, darken(c, 0.18)); if ((x + 1) % 6 === 1 || (x + 1) % 6 === 2) q.px(x, 20, darken(c, 0.25)); } }
  }, INK);
  p.rect(22, 0, 4, 2, K); p.rect(23, 0, 2, 1, '#e0c070');
  for (let x = 8; x < 40; x++) if (x !== 23 && x !== 24 && p.get(x, 47) == null) p.px(x, 47, SHADE);
};
const rubString: Paint = (p) => {
  for (const x of [1, 29]) { p.rect(x - 1, 2, 4, 14, INK); p.rect(x, 3, 2, 12, OAK.light); p.rect(x + 1, 3, 1, 12, OAK.dark); }
  for (let x = 3; x < 29; x++) p.px(x, 4 + Math.round(Math.sin(((x - 3) / 26) * Math.PI) * 1.4), '#fff6e0');
  [[5, 6, 6, 8], [13, 7, 6, 8], [21, 6, 6, 8]].forEach(([x, y, w, h], i) => { rubbing(p, x!, y!, w!, h!, i); p.rect(x! + 2, y! - 2, 1, 2, '#e0c070'); });
};
const stool: Paint = (p) => {
  // tall, three legs and a rung, a folded sack on it: somebody sits here a long time
  piece(p, (q) => { q.line(4, 5, 2, 15, OAK.light); q.line(5, 5, 3, 15, OAK.base); q.line(11, 5, 13, 15, OAK.dark); q.line(10, 5, 12, 15, OAK.base); q.rect(7, 6, 2, 9, OAK.dark); q.rect(4, 10, 8, 1, OAK.light); q.ell(8, 4.6, 6, 2.6, OAK.base); }, INK);
  piece(p, (q) => { q.ell(8, 3.4, 5.6, 2.2, '#c4a35c'); q.rect(4, 2, 5, 1, '#ead79c'); q.rect(5, 5, 7, 1, '#8a6c38'); }, INK);
  shade(p, 8, 6);
};
const ROPE = { k: DOG_HOLDS.rope[3], r: DOG_HOLDS.rope[0], R: DOG_HOLDS.rope[1], d: DOG_HOLDS.rope[2] };
/** A short thick post on the quay. 0 bare, 1 the rope laid round it once, 2 slid off, 3 twice round, 4 drawn tight. */
const mooring: Paint = (p, f) => {
  piece(p, (q) => { q.rect(5, 3, 6, 12, TIMBER.base); q.rect(5, 3, 2, 12, TIMBER.light); q.rect(10, 3, 1, 12, TIMBER.dark); q.ell(8, 3, 4, 1.9, TIMBER.light); q.ell(7.6, 2.7, 2.6, 1, TIMBER.hi); }, INK);
  const coil = (y: number): void => p.stamp(['kkkkkkkkk', 'kRRrrrddk', 'kkkkkkkkk'], ROPE, 3, y);
  const end = (pts: number[]): void => { const q = new Pix(16, 16); for (let i = 2; i < pts.length; i += 2) q.line(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!, ROPE.r); q.outline(ROPE.k); q.d.forEach((c, i) => { if (c && (c !== ROPE.k || p.d[i] == null)) p.d[i] = c; }); };
  if (f === 1) { coil(7); end([4, 9, 2, 12, 0, 13]); end([11, 9, 14, 12]); }
  if (f === 2) end([0, 13, 4, 14, 8, 14, 12, 13, 14, 14]);
  if (f >= 3) { coil(6); coil(f === 3 ? 9 : 8); if (f === 3) { end([4, 11, 1, 13]); end([11, 11, 14, 14]); } else { p.stamp(['kkkk', 'kRdk', 'krRk', 'kkkk'], ROPE, 7, 6); end([3, 9, 0, 9]); end([9, 11, 10, 13]); } }
  shade(p, 8, 5);
};

// ------------------------------------------------------------ the other side
const chalkMap: Paint = (p) => {
  // drawn by one hand over many nights: old lines are worn, the last ones are fresh
  const OLD = '#8f82b4', NEW = '#d6cdea', isle = (cx: number, cy: number, rx: number, ry: number, s: number, crossed: number, c: string): void => {
    let lx = -1, ly = -1;
    for (let i = 0; i <= 22; i++) { const a = (i / 22) * Math.PI * 2, k = 0.76 + 0.44 * hash((i % 22) >> 1, s, 61), x = Math.round(cx + Math.cos(a) * rx * k), y = Math.round(cy + Math.sin(a) * ry * k); if (lx >= 0 && (c === NEW || hash(i, s, 62) > 0.12)) p.line(lx, ly, x, y, c); lx = x; ly = y; }
    // (land: chalk rubbed on inside the shore, and a hut on it)
    if (c === NEW) { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 < 0.55 && p.get(Math.round(cx + x), Math.round(cy + y)) == null) p.px(Math.round(cx + x), Math.round(cy + y), 'rgba(196,184,224,0.5)'); if (!crossed) { p.rect(cx - 1, cy - 1, 3, 2, NEW); p.px(cx, cy - 2, NEW); } }
    // one stroke through each that went
    if (crossed) { p.line(cx - rx, cy + ry, cx + rx, cy - ry, '#c4687a'); p.line(cx - rx, cy + ry + 1, cx + rx, cy - ry + 1, '#8c4058'); }
  };
  // round the big light the eight that went last, crossed out fresh; further out what was lost before; one is left
  p.ell(24, 23, 2.4, 2.4, NEW); for (const [x, y] of [[23, 18], [23, 27], [18, 22], [28, 22], [20, 19], [27, 19], [20, 26], [27, 26]] as const) p.px(x, y, NEW);
  [[23, 10], [35, 13], [39, 24], [34, 35], [23, 38], [11, 34], [7, 23], [12, 12]].forEach(([x, y], i) => isle(x!, y!, 5.4, 3.8, i + 1, 2, NEW));
  for (const [x, y, k] of [[5, 5, 21], [42, 4, 22], [44, 33, 23], [3, 33, 24], [31, 3, 26]] as const) { isle(x, y, 3.6, 2.8, k, 0, OLD); p.line(x - 4, y - 3, x + 4, y + 3, OLD); }
  isle(8, 42, 5.4, 4, 27, 0, NEW);
  // the stub of chalk where he put it down
  p.rect(37, 43, 6, 3, K); p.rect(38, 44, 4, 1, NEW); p.speckle('#a79bc460', 0.02, 5);
};
const wash = (still: boolean): Paint => (p, f) => {
  const CL = { k: '#231730' };
  for (const x of [2, 60]) piece(p, (q) => { limb(q, [x, 31, x + (x < 9 ? 1 : -1), 3], 1.7, 1.3, { deep: '#3a2848', dark: '#574068', base: '#7d6496', light: '#a48cbc', hi: '#d0bce0' }); }, CL.k);
  const y = (x: number): number => 5 + Math.round(Math.sin(((x - 3) / 57) * Math.PI) * 2.4);
  for (let x = 3; x < 60; x++) { p.px(x, y(x), '#f1e8fa'); p.px(x, y(x) + 1, '#231730'); }
  // each on its own pegs; in the wind the hems go to the right, further the lower they are
  const hang = (x0: number, w: number, rows: string[], pal: Record<string, string>, give: number): void => {
    const q = new Pix(64, 32), top = y(x0 + w / 2) + 1;
    rows.forEach((r, j) => { const o = still ? 0 : Math.round((give * j * (f ? 1 : 0.7)) / rows.length + (Math.sin(j * 0.7 + f * 2) > 0.3 ? 0.6 : 0)); [...r].forEach((c, i) => { const v = pal[c]; if (v) q.px(x0 + i + o, top + j, v); }); });
    q.outline(CL.k); q.d.forEach((c, i) => { if (c) p.d[i] = c; });
    p.rect(x0 + 1, top - 2, 1, 3, '#e0c070'); p.rect(x0 + w - 2, top - 2, 1, 3, '#e0c070');
  };
  // two robes, as long and narrow as those who wear them; a sheet with a mend; a small red hat
  const robe = ['...AAb...', '.AAaaabb.', 'AAaaaabbb', 'Aa.Aaab.b', 'Aa.Aaab.b', 'gg.Aaab.g', '...Aaab..', '...Aaab..', '...Aaab..', '..AAaabb.', '..AaaabB.', '..AaaabB.', '..AaaabB.', '.AAaaabbB', '.ggggggg.'];
  hang(5, 9, robe, { a: '#4f9fae', A: '#a4e0e2', b: '#33707f', B: '#255463', g: '#e3ffff' }, 4);
  hang(18, 10, Array.from({ length: 12 }, (_, j) => (j > 4 && j < 8 ? 'WwwppPwwwd' : j === 0 ? 'WWWWWWWWWW' : 'WwwwwwwwWd')), { w: '#d9d0ea', W: '#ffffff', d: '#a89cc4', p: '#e0a05c', P: '#b8763c' }, 4);
  hang(32, 9, robe, { a: '#a868b8', A: '#e0b0ea', b: '#74448a', B: '#552f68', g: '#ffe6ff' }, 4);
  hang(46, 9, ['...www...', '...www...', '...Rrd...', '..RRrrd..', '.RRrrrrd.', '.RrrrrrdD', 'RRrrrrrdD', 'wWwWwWwWw', 'WwWwWwWwW'], { r: '#e03a30', R: '#ff8a68', d: '#a82422', D: '#801a1c', w: '#ffffff', W: '#e4d6cc' }, 2);
  shade(p, 3, 3); shade(p, 59, 3);
};
const spears: Paint = (p) => {
  // five leaned together at the tips, a cord round them
  for (const [x, t] of [[3, 13], [14, 2], [5, 10], [11, 5], [8, 7]] as const) piece(p, (q) => {
    q.line(x, 30, t, 7, x < 8 ? '#d9b684' : '#a07c50');
    const lean = (t - x) / 23; for (let j = 0; j < 6; j++) { const h = Math.round(t + lean * j * 1.1), w = j < 1 || j > 4 ? 1 : 2; q.rect(h, 6 - j, w, 1, '#f2f8ff'); if (w > 1) q.px(h + 1, 6 - j, '#8fa6bd'); }
  }, '#231730');
  p.rect(5, 16, 7, 4, '#231730'); p.rect(6, 17, 5, 2, '#65b7bc'); p.rect(6, 17, 2, 1, '#c9f1f7');
  shade(p, 8, 7);
};
const cake: Paint = (p, f) => {
  const pal = { k: K, g: '#a3a0a4', G: '#d8d6d2', d: '#6f6b74', c: '#8a868c', i: '#c9c2b8' };
  if (f === 0) p.stamp(['...kkkkkk...', '.kkGGcgggkk.', 'kGGGgcggggik', 'kGgggcggggdk', 'kccccccccccd'.slice(0, 11) + 'k', 'kgggicgggidk', '.kgggcgggdk.', 'kdkkkkkkkkdk', 'kdidddiddddk', '.kkddddddkk.', '...kkkkkk...'], pal, 2, 4);
  else { p.stamp(['...kkk.', '.kkGGik', 'kGGGcWk', 'kGggcWk', 'kccccWk', 'kgggcik', '.kggcWk', 'kdkkkik', 'kdiddik', '.kkddk.', '...kk..'], { ...pal, W: '#f4eee0', i: '#ddd2c0' }, f === 2 ? 0 : 4, 4); if (f === 2) p.stamp(['.kkk..', 'kiGGk.', 'kWgggk', 'kicgdk', 'kWkkdk', 'kiddk.', '.kkk..'], { ...pal, W: '#f4eee0', i: '#ddd2c0' }, 9, 7); }
  shade(p, f === 2 ? 4 : 8, f === 2 ? 3 : 4, 14);
};

// ------------------------------------------------------------ at home
const hooks: Paint = (p) => {
  piece(p, (q) => { q.rect(0, 1, 16, 3, OAK.light); q.rect(0, 1, 16, 1, OAK.hi); q.rect(0, 3, 16, 1, OAK.dark); }, INK);
  // the empty one, brass
  p.stamp(['kkkk..', 'kBbk..', 'kkBk..', '.kBkkk', '.kBkBk', '.kbBbk', '..kkk.'], { k: INK, B: '#ffe9a0', b: '#e0b04c' }, 10, 2);
  // the coat on the other: Finn's
  const c = LOOKS.hero?.coat ?? '#3d7a8c';
  p.stamp(['...kbk...', '..kCkck..', '.kCCcddk.', 'kCCcccddk', 'kCkccckdk', 'kCkccckdk', 'kckCcckdk', '.kkCccdk.', '..kCccdk.', '..kCccdk.', '..kCccdk.', '..kdddDk.', '...kkkk..'], { k: K, b: '#e0b04c', C: lighten(c, 0.35), c, d: darken(c, 0.3), D: darken(c, 0.45) }, 0, 2);
};

const RUG = { base: '#b04a40', light: '#e08a70', dark: '#7f302f', line: '#f0dca8' };
/** Two seen from behind on a step, close together under one blanket: a man in a hood, and a dog with one ear up and one down. */
const backs: Paint = (p, f) => {
  const s = new Pix(16, 16); body(s, LOOKS.fw_inn_brannoch ?? {}, 'up', 0);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(x + 2, y + 3 + (f ? 1 : 0), c); }
  const E = DOG_PAL, o = f ? 0 : 1;
  p.stamp(['........t.', '.......tt.', '..tTTtttTt', '.tTTttttdt', 'tTtttttttd', 'EttttttttD', 'eEttttttdd', 'eEettttddd', 'eEE.tttdd.', '.E.rrrrrR.'], E, 17, 3 + o);
  // the blanket goes round both and lies in folds on the step
  const q = new Pix(32, 24);
  q.poly([3, 13, 8, 11, 16, 12, 20, 14, 26, 14, 29, 17, 31, 23, 0, 23, 1, 17], RUG.base);
  q.map((x, y) => (q.get(x, y - 1) == null ? RUG.light : (y - 12 - Math.round(Math.sin(x * 0.2) * 0.8)) % 5 === 3 ? RUG.line : x % 9 === 8 ? RUG.dark : x > 24 && (x + y) % 2 ? RUG.dark : undefined));
  q.line(16, 13, 17, 22, RUG.dark); q.rect(2, 22, 28, 1, RUG.dark);
  q.d.forEach((c, i) => { if (c) p.d[i] = c; });
  p.stamp(['.cc', 'tcc', 'tt.'], E, 28, f ? 18 : 19); // the end of his tail
  rim(p);
};

// (Taken now: `prop:jo_lantern` and the like keep their own pictures.)
const like = (id: string, f = 0): Paint => { const s = OBJECTS[id]!; return (p, g) => s.paint(p, f + g); };
const PAINT: Record<string, Paint> = {
  bucket: like('prop:bucket'), bucket_water: like('prop:bucket', 1), bucket_fish: like('prop:bucket', 2), bread_basket: like('prop:bread_basket'), jo_lantern: like('prop:jo_lantern'), ore_crate: like('prop:ore_crate'), ladder: like('prop:ladder'),
  blue_ball: ball, oswin_hat: hat, wet_prints_v: printsV, wet_prints_h: printsH, bucket_rings: rings,
  post_bell: postBell, gate_bell: gateBell,
  pull_h: (p, f) => chain(p, 0, 8, 15, 8, f), pull_v: (p, f) => chain(p, 8, 0, 8, 15, f),
  pull_se: (p, f) => { chain(p, 8, 8, 8, 15, f); chain(p, 8, 8, 15, 8, f); wheel(p, 9, 9, f); }, pull_sw: (p, f) => { chain(p, 8, 8, 8, 15, f); chain(p, 0, 8, 8, 8, f); wheel(p, 7, 9, f); },
  pull_end: (p, f) => { chain(p, 0, 8, 8, 8, f); p.rect(7, 4, 7, 9, K); p.rect(8, 5, 5, 7, '#8a7a4e'); p.rect(8, 5, 5, 1, '#d8bf7c'); p.rect(9, 7, 3, 3, K); },
  tag_board: board(false), tag_board_full: board(true), tally_beam: beam, lunch_pails: pails, cut_board: cutBoard,
  lab_chair: labChair, bowl_spoon: spoon, tin_bowl: tin, bowls_tea: tea,
  folding_chair: chair, blanket_flat: flat, blanket_half: half, blanket_folded: folded, candle_camp: camp,
  sunshade, rubbing_string: rubString, watch_stool: stool, cowbell_post: cowbell, mooring_post: (p) => mooring(p, 0), mooring_tied: (p) => mooring(p, 4),
  chalk_map: chalkMap, veil_wash: wash(false), veil_wash_still: wash(true), spear_stack: spears, gray_cake: cake, coat_hooks: hooks,
};
/** Whole pictures with more frames than their tile has, or without a tile: id, size in pixels, frames. */
const MORE: readonly (readonly [id: string, w: number, h: number, frames: number, paint: Paint])[] = [
  ['blue_ball', 16, 16, 2, ball], ['post_bell', 16, 32, 3, postBell], ['gate_bell', 16, 16, 3, gateBell], ['cowbell_post', 16, 32, 3, cowbell], ['gray_cake', 16, 16, 3, cake],
  ['pull_h', 16, 16, 2, PAINT.pull_h!], ['pull_v', 16, 16, 2, PAINT.pull_v!], ['pull_se', 16, 16, 2, PAINT.pull_se!], ['pull_sw', 16, 16, 2, PAINT.pull_sw!], ['pull_end', 16, 16, 2, PAINT.pull_end!],
  ['bar_door', 16, 16, 5, barDoor], ['mooring', 16, 16, 5, mooring], ['two_backs', 32, 24, 2, backs],
];

for (const [id, w, h, , frames = 1] of MAIN_THINGS) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for "${id}"`);
  const made: Pix[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T[w * h === 1 ? id : `${id}_${x}${y}`] = (p, f) => {
    let whole = made[f];
    if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
  };
  OBJECTS[`prop:${id}`] ??= { w: w * 16, h: h * 16, frames, paint };
}
for (const [id, w, h, frames, paint] of MORE) OBJECTS[`prop:${id}`] = { w, h, frames, paint };
// The bells as things of the game (game/bells.ts): 0 at rest, 1 and 2 swinging, 5 under a hood, 6 a glint on it. (3 and 4, humming along, are for bells of a set.)
for (const [id, h, at, paint] of [['post_bell', 32, [8, 6], postBell], ['gate_bell', 16, [5, 8], gateBell]] as const) OBJECTS[id] = { w: 16, h, frames: 7, paint: (p, f) => {
  paint(p, f < 3 ? f : 0);
  const [x, y] = at;
  if (f === 5) { p.rect(x - 2, y - 2, 10, 10, K); p.rect(x - 1, y - 1, 8, 8, '#565463'); p.rect(x - 1, y - 1, 8, 1, '#a5a5b6'); p.rect(x - 1, y, 1, 7, '#a5a5b6'); p.rect(x + 2, y + 1, 2, 5, '#383642'); }
  if (f === 6) { p.rect(x, y + 1, 3, 1, '#ffffff'); p.rect(x + 1, y, 1, 3, '#ffffff'); }
} };
// The door the chain goes to: 0 barred, 1 the open doorway, 2 to 4 the bar going up.
OBJECTS['door:cond:bar'] = { w: 16, h: 16, frames: 5, paint: (p, f) => barDoor(p, [0, 4, 1, 2, 3][f]!) };
// A thing a scene puts on the stage shows its first picture. So every state has an id of its own as well, `prop:<id>:<n>` ...
for (const id of [...MORE.map((m) => m[0]), 'bucket', 'jo_lantern']) {
  const s = OBJECTS[`prop:${id}`]!;
  for (let n = 0; n < s.frames; n++) OBJECTS[`prop:${id}:${n}`] = { ...s, frames: 1, paint: (p) => s.paint(p, n) };
}
// ... and what moves by itself has one in which it does.
const RUNS: readonly (readonly [id: string, of: string, order: readonly number[], rate: number])[] = [
  ['post_bell:ring', 'post_bell', [1, 0, 2, 0], 8], ['gate_bell:ring', 'gate_bell', [1, 0, 2, 0], 6], ['cowbell_post:ring', 'cowbell_post', [1, 0, 2, 0], 10],
  ['blue_ball:roll', 'blue_ball', [0, 1], 10], ['jo_lantern:lit', 'jo_lantern', [0, 1], 4],
  ...(['h', 'v', 'se', 'sw', 'end'] as const).map((k) => [`pull_${k}:run`, `pull_${k}`, [0, 1], 10] as const),
];
/** Pictures a second of a thing on the stage that moves by itself. (The renderer turns the pages.) */
export const LIVE: Record<string, number> = { 'prop:bucket_fish': 2, 'prop:bowls_tea': 2, 'prop:veil_wash': 1.6, 'prop:two_backs': 0.7 };
for (const [id, of, order, rate] of RUNS) {
  const s = OBJECTS[`prop:${of}`]!;
  OBJECTS[`prop:${id}`] = { ...s, frames: order.length, paint: (p, f) => s.paint(p, order[f]!) };
  LIVE[`prop:${id}`] = rate;
}
