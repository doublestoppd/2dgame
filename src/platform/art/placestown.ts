// What the towns show of their trouble, and what stands there when it is over. A thing that changes has one picture
// for each of its states, painted by one routine. (The cells: src/core/placepics.ts.)

import { coat } from './placesdungeon';
import { box, COPPER, hash, INK, IRON, lines, mix, PAPER, piece, Pix, post, shade, type Paint, type Tone } from './placeskit';
import { FRESH, LEAF, limb, OAK, planks, TIMBER } from './south';

const STRAW: Tone = { deep: '#7a5a28', dark: '#a87f3a', base: '#d4ac54', light: '#ecce7c', hi: '#fbeab0' };
const TEAL: Tone = { deep: '#1d4a52', dark: '#2f6a70', base: '#4a9490', light: '#7cc0ac', hi: '#c0ecd0' };
const BLUE: Tone = { deep: '#22304e', dark: '#354f7c', base: '#4f78ae', light: '#80aad4', hi: '#c4e0f2' };
const MAROON: Tone = { deep: '#4a1c2c', dark: '#74303c', base: '#a84a4c', light: '#d07a68', hi: '#f0b494' };
const SAND = ['#8a5a34', '#b98350', '#d9a96c', '#f3d49c'] as const;

// ---------------------------------------------------------------- Leafhollow
/** Boards nailed over the round windows of a grown house; laid over the whole picture of the house. `eye`: a slat is missing there, and somebody looks out. */
function boards(p: Pix, at: readonly (readonly [number, number, number])[], eye = -1, f = 0): void {
  at.forEach(([x, y, r], i) => {
    if (i === eye) {
      p.ell(x, y, r, r, '#17121c');
      const ex = x + (f === 2 ? 1 : 0);
      if (f === 3) p.rect(ex - 3, y, 5, 1, '#4f7a3c');
      else { p.rect(ex - 3, y - 1, 5, 3, '#fff4c4'); p.px(ex - 3, y - 1, '#4f7a3c'); p.px(ex + 1, y - 1, '#4f7a3c'); p.rect(ex - 1, y - 1, 2, 3, INK); p.px(ex - 1, y - 1, '#ffffff'); }
    }
    const rows = i === eye ? [-r - 1, r - 3] : [-r - 1, -2, r - 3];
    rows.forEach((dy, k) => piece(p, (q) => {
      const tilt = [1, -1, 1][(k + i) % 3]!, w = r + 4;
      for (let j = -w; j <= w; j++) { const yy = Math.round(y + dy + 1 + (tilt * j) / 9), b = (k + i) % 2 ? OAK : TIMBER; q.rect(x + j, yy, 1, 4, b.base); q.px(x + j, yy, b.hi); q.px(x + j, yy + 3, b.dark); }
      for (const j of [-w + 1, w - 1]) q.px(x + j, Math.round(y + dy + 2 + (tilt * j) / 9), '#e8e4ee');
    }));
  });
}
/** The heartseed, four times: in its heap of earth, to his knee, over his head, in leaf. */
function sapling(p: Pix, n: number): void {
  const cx = [8, 8, 8, 24][n]!, foot = p.h - 3, stem: Tone = { deep: '#4a3020', dark: '#6a4830', base: '#94683f', light: '#be925c', hi: '#e2c08a' };
  shade(p, cx - 6, foot - 1, 13, 3);
  piece(p, (q) => { q.ell(cx, foot, n === 3 ? 8 : 6, 2.6, '#5a3d2a'); q.rect(cx - 3, foot - 2, 5, 1, '#8a6242'); q.px(cx + 2, foot, '#8a6242'); }, '#2f2018');
  const lf = (x: number, y: number, side: number, r = 1): void => piece(p, (q) => { q.rect(x, y, 2 + r, 1 + r, LEAF.light); q.px(x, y, LEAF.hi); q.px(x + 1 + r, y + r, LEAF.dark); q.px(x + (side < 0 ? -1 : 2 + r), y - 1, LEAF.base); }, '#2c4a34');
  const heart = (x: number, y: number): void => { p.px(x, y, '#e85a6a'); p.px(x + 1, y, '#a83048'); };
  if (n === 0) { p.rect(8, foot - 7, 1, 6, '#8fc45a'); lf(5, foot - 8, -1, 0); lf(9, foot - 9, 1, 0); heart(8, foot - 1); return; }
  if (n === 1) { piece(p, (q) => limb(q, [8, foot - 1, 8, foot - 6, 9, foot - 10], 1, 0.6, stem)); lf(3, foot - 7, -1); lf(10, foot - 8, 1); lf(5, foot - 12, -1); lf(10, foot - 12, 1, 0); return; }
  if (n === 2) {
    // (tied to a stick)
    piece(p, (q) => post(q, 11, 9, 2, 19, FRESH)); piece(p, (q) => { limb(q, [8, foot - 1, 7, 18, 8, 8, 7, 3], 1.4, 0.7, stem); limb(q, [7, 16, 3, 11], 0.8, 0.6, stem); limb(q, [8, 12, 12, 6], 0.8, 0.6, stem); });
    p.rect(7, 15, 5, 1, '#e8d8b0');
    for (const [x, y] of [[1, 9], [2, 13], [5, 6], [11, 4], [10, 8], [5, 1], [8, 2], [3, 5]] as const) lf(x, y, x < 7 ? -1 : 1);
    return;
  }
  piece(p, (q) => { limb(q, [24, foot, 23, 34, 25, 22], 2.8, 2, stem); limb(q, [24, 32, 15, 22], 1.5, 1, stem); limb(q, [24, 30, 33, 21], 1.5, 1, stem); limb(q, [24, foot - 1, 18, foot + 1], 1.4, 0.8, stem); limb(q, [24, foot - 1, 31, foot + 1], 1.4, 0.8, stem); });
  piece(p, (q) => {
    for (const [x, y, r] of [[14, 20, 8], [34, 19, 8.5], [24, 11, 10], [22, 21, 8]] as const) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const nx = i / r, ny = j / r, d = nx * nx + ny * ny * 1.15; if (d > 1) continue; const l = -(nx * 0.55 + ny * 0.85) + (hash((x + i) >> 1, (y + j) >> 1, 5) - 0.5) * 0.7; q.px(x + i, y + j, l > 0.72 ? LEAF.hi : l > 0.25 ? LEAF.light : l > -0.35 ? LEAF.base : LEAF.dark); }
  }, '#24402e');
  for (const [x, y] of [[13, 18], [21, 9], [31, 13], [36, 21], [24, 20], [17, 25], [28, 5]] as const) { p.rect(x, y, 2, 2, '#e85a6a'); p.px(x, y, '#ffb0a8'); p.px(x + 1, y + 2, '#a83048'); }
}
/** Two shelves of winter jars. `gaps`: nine of the forty have gone. */
function jars(p: Pix, gaps: boolean): void {
  p.rect(0, 2, 32, 29, INK); p.rect(1, 3, 30, 27, '#33242a');
  const C = ['#c8443c', '#e0a03c', '#7a9a4a', '#8a4a7a', '#d8783c'];
  for (let r = 0; r < 3; r++) {
    const y = 4 + r * 9;
    for (let i = 0; i < 6; i++) {
      const x = 2 + i * 5;
      if (gaps && [[1, 4], [0, 2, 3], [2, 5]][r]!.includes(i)) { p.rect(x, y + 5, 4, 1, '#5a4438'); continue; }
      const c = C[(i * 2 + r) % 5]!;
      p.rect(x, y + 1, 4, 5, c); p.rect(x, y + 1, 1, 5, mix(c, '#ffffff', 0.55)); p.rect(x + 3, y + 1, 1, 5, mix(c, '#1f1a24', 0.35)); p.rect(x, y, 4, 1, PAPER.hi); p.px(x + 3, y, PAPER.dark); p.px(x + 1, y + 3, PAPER.light); p.px(x + 2, y + 3, PAPER.light);
    }
    p.rect(1, y + 6, 30, 2, OAK.base); p.rect(1, y + 6, 30, 1, OAK.hi); p.rect(1, y + 8, 30, 1, '#1c1418');
  }
  for (const x of [0, 30]) { p.rect(x, 2, 2, 29, OAK.base); p.rect(x, 2, 1, 29, OAK.light); } p.rect(0, 1, 32, 2, OAK.light); p.rect(0, 1, 32, 1, OAK.hi); p.rect(0, 31, 32, 1, INK);
  if (gaps) { p.line(24, 23, 22, 27, '#ffffff'); }
}
// ---------------------------------------------------------------- Willowbrook
/** The boat for his brother on its two stands; the ribs alone are `boatframe`, in south.ts. */
function brotherBoat(p: Pix, painted: boolean): void {
  shade(p, 3, 29, 42, 3);
  for (const x of [9, 34]) piece(p, (q) => { limb(q, [x, 22, x - 4, 31], 1.3, 1.3, OAK); limb(q, [x + 3, 22, x + 7, 31], 1.3, 1.3, OAK); q.rect(x - 4, 21, 12, 3, OAK.light); q.rect(x - 4, 23, 12, 1, OAK.dark); });
  hull(p, 0, painted);
  if (painted) piece(p, (q) => { q.rect(24, 24, 7, 6, IRON.light); q.rect(24, 24, 7, 1, IRON.hi); q.rect(25, 24, 5, 1, '#d0483c'); q.line(29, 24, 32, 19, OAK.light); });
}
function hull(p: Pix, y: number, painted: boolean): void {
  piece(p, (q) => {
    planks(q, [1, 5 + y, 6, 11 + y, 24, 14 + y, 41, 11 + y, 47, 3 + y, 44, 13 + y, 38, 21 + y, 10, 21 + y, 4, 14 + y], painted ? { deep: '#7a2428', dark: '#a8342f', base: '#d0483c', light: '#ec7a58', hi: '#ffb088' } : FRESH, 0, 3, 5);
    if (painted) { q.map((x, yy) => { const e = yy - y - (x < 6 ? 5 + (x - 1) * 1.2 : x < 24 ? 11 + (x - 6) / 6 : x < 41 ? 14 - (x - 24) / 5.7 : 11 - (x - 41) * 1.3); return e < 3 ? (e < 1 ? '#ffffff' : '#e8ecdc') : undefined; }); }
    q.poly([1, 5 + y, 6, 11 + y, 24, 14 + y, 41, 11 + y, 47, 3 + y, 38, 7 + y, 24, 9 + y, 9, 7 + y], '#4a3024'); q.rect(14, 8 + y, 3, 4, FRESH.dark); q.rect(30, 8 + y, 3, 4, FRESH.dark);
  });
  p.line(1, 5 + y, 6, 11 + y, FRESH.hi); p.line(6, 11 + y, 24, 14 + y, FRESH.hi); p.line(24, 14 + y, 41, 11 + y, FRESH.hi); p.line(41, 11 + y, 46, 4 + y, FRESH.hi);
}
/** His brother in it, out on the water; the arm goes up and down. */
function brotherOut(p: Pix, f: number): void {
  const bob = f === 1 || f === 2 ? 1 : 0;
  const q = new Pix(48, 32); hull(q, 8, true);
  // he sits in the middle, his hat the color of the boat
  piece(q, (r) => {
    r.rect(19, 9, 9, 9, '#4a6a4c'); r.rect(19, 9, 2, 8, '#7a9a6a'); r.rect(26, 10, 2, 8, '#2f4838'); r.rect(20, 3, 7, 6, '#c99670'); r.rect(25, 4, 2, 5, '#a87450'); r.rect(21, 5, 1, 2, INK); r.rect(24, 5, 1, 2, INK); r.rect(20, 7, 6, 2, '#3b2a20'); r.rect(19, 2, 9, 2, STRAW.base); r.rect(21, 0, 5, 2, STRAW.light); r.rect(21, 1, 5, 1, MAROON.base);
    r.rect(16, 11, 3, 2, '#4a6a4c'); r.rect(15, 12, 2, 3, '#c99670');
    const up = f % 2 === 0; if (up) { r.poly([27, 9, 30, 11, 33, 4, 31, 2], '#4a6a4c'); r.rect(31, 0, 3, 3, '#e8b890'); } else { r.poly([27, 9, 30, 11, 35, 7, 34, 5], '#4a6a4c'); r.rect(34, 3, 3, 3, '#e8b890'); }
  });
  q.map((_x, y) => (y > 26 ? null : undefined));
  for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) { const c = q.get(x, y - bob - 3); if (c != null && y < 29) p.px(x, y, c); }
  for (let x = 6; x < 43; x++) { const w = Math.sin(x * 0.7 + f * 1.6); p.px(x, 28, w > -0.2 ? '#e8fbfa' : '#a9d6e8'); p.px(x, 29, w > 0.4 ? '#a9d6e8' : 'rgba(26,52,92,0.45)'); if (x > 9 && x < 39) p.px(x, 30, 'rgba(26,52,92,0.40)'); }
}
const WATERS = [[6, 9, '#ff5a4a'], [13, 5, '#ffd24a'], [18, 11, '#7ae08a'], [24, 6, '#ff9ad0'], [27, 11, '#ffffff']] as const;
/** The map of every water on her wall, and a pin for each he has fished in. */
function pinMap(p: Pix, n: number): void {
  piece(p, (q) => { q.rect(1, 3, 30, 12, PAPER.base); q.rect(1, 3, 30, 1, PAPER.hi); q.rect(1, 14, 30, 1, PAPER.deep); q.rect(30, 4, 1, 10, PAPER.dark); });
  const w = '#4a86b0', l = '#8fc4dc';
  p.ell(18, 10.5, 5, 2.6, w); p.rect(15, 9, 4, 1, l); p.line(13, 4, 14, 9, w); p.line(23, 11, 29, 12, w); p.line(5, 13, 6, 8, w); p.line(6, 8, 3, 5, w); p.ell(6, 9.5, 2, 1.3, w); p.ell(24.5, 6.5, 2.2, 1.4, w); p.line(24, 8, 21, 9, w);
  for (const [x, y] of [[9, 5], [10, 6], [11, 12], [28, 8], [21, 5]] as const) p.px(x, y, '#7a9a5a'); p.rect(9, 9, 2, 1, PAPER.deep);
  for (let i = 0; i < n; i++) { const [x, y, c] = WATERS[i]!; p.rect(x - 1, y - 2, 3, 3, INK); p.px(x, y + 1, INK); p.rect(x, y - 2, 2, 2, c); p.rect(x - 1, y - 2, 1, 2, c); p.px(x - 1, y - 2, '#ffffff'); }
}
// ---------------------------------------------------------------- Frostwick
/** The iron stove of the inn. `new`: a bright new plate in place of the cracked one. */
function stove(p: Pix, mended: boolean, f: number): void {
  piece(p, (q) => { q.rect(6, 1, 4, 14, IRON.dark); q.rect(6, 1, 1, 14, IRON.light); q.rect(5, 7, 6, 2, IRON.base); q.rect(5, 7, 6, 1, IRON.hi); });
  shade(p, 0, 30, 16);
  piece(p, (q) => {
    q.rect(2, 28, 2, 3, IRON.dark); q.rect(12, 28, 2, 3, IRON.dark); box(q, 1, 15, 14, 14, IRON); q.rect(0, 13, 16, 3, mended ? '#b9c2cc' : IRON.base); q.rect(0, 13, 16, 1, mended ? '#ffffff' : IRON.light); q.rect(0, 15, 16, 1, mended ? '#7a8492' : IRON.deep);
    q.rect(4, 20, 8, 6, INK); q.rect(5, 21, 6, 4, '#e0702c'); q.rect(6, 22 + (f & 1), 4, 3 - (f & 1), '#ffd060'); for (const x of [6, 8, 10]) q.rect(x, 21, 1, 4, IRON.deep);
  });
  if (mended) { for (const [x, y] of [[1, 14], [14, 14]] as const) p.px(x, y, INK); p.rect(5, 10, 6, 3, COPPER.base); p.rect(5, 10, 6, 1, COPPER.hi); p.px(11, 11, COPPER.dark); }
  else {
    // the crack runs from the top down the front, red behind it; smoke where there should be none
    const c: [number, number][] = [[10, 13], [9, 14], [10, 15], [11, 16], [10, 17], [11, 18], [12, 19], [12, 20], [13, 21]];
    for (const [x, y] of c) { p.px(x, y, '#ff8a3c'); p.px(x + 1, y, INK); } p.px(8, 13, INK); p.px(9, 13, INK); p.px(12, 17, '#ff8a3c'); p.px(13, 17, INK);
    for (const [x, y] of [[10, 11], [11, 10], [12, 8], [11, 6], [12, 4]] as const) { p.rect(x + ((f + y) & 1), y, 2, 2, '#b8b4be'); p.px(x + ((f + y) & 1), y, '#e4e0e6'); }
  }
}
/** Straw on the boards with a blanket over it, for people who cannot sleep at home. `flip`: the pillow at the other end. */
function strawBed(p: Pix, c: Tone, flip: boolean): void {
  shade(p, 1, 14, 30, 2);
  piece(p, (q) => { for (let y = 3; y < 15; y++) for (let x = 1 + (hash(y, 1, 5) < 0.5 ? 1 : 0); x < 31 - (hash(y, 2, 5) < 0.5 ? 1 : 0); x++) q.px(x, y, [STRAW.base, STRAW.light, STRAW.dark, STRAW.base, STRAW.hi][Math.floor(hash(x >> 1, y, 6) * 5)]!); }, STRAW.deep);
  for (const [x, y] of [[0, 6], [31, 5], [0, 12], [31, 11]] as const) p.px(x, y, STRAW.light);
  piece(p, (q) => { q.rect(3, 4, 7, 9, PAPER.light); q.rect(3, 4, 7, 1, PAPER.hi); q.rect(3, 12, 7, 1, PAPER.dark); q.rect(9, 5, 1, 8, PAPER.dark); });
  piece(p, (q) => { q.poly([12, 3, 29, 4, 28, 14, 12, 14], c.base); q.rect(12, 3, 3, 11, c.light); q.rect(12, 3, 1, 11, c.hi); q.rect(19, 5, 1, 9, c.dark); q.rect(24, 5, 1, 9, c.dark); q.rect(15, 13, 13, 1, c.deep); });
  if (flip) p.mirror();
}
/** The poles at the hole in the ice, a net with its floats between them. */
function netPoles(p: Pix): void {
  shade(p, 2, 29, 44);
  for (const x of [4, 43]) piece(p, (q) => { limb(q, [x - 3, 30, x + 1, 3], 1.4, 1.1, TIMBER); limb(q, [x + 3, 30, x - 1, 3], 1.4, 1.1, TIMBER); q.rect(x - 2, 7, 4, 2, '#e8d8b0'); });
  for (let x = 5; x < 43; x++) {
    const u = (x - 24) / 19, top = Math.round(8 + (1 - u * u) * 4), low = Math.round(24 + Math.sin(x * 0.5));
    for (let y = top; y < low; y++) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) p.px(x, y, y < top + 7 ? '#2f4a5a' : '#3f5f70');
    p.px(x, top, '#f4e6c0'); p.px(x, top + 1, '#6a4a34');
  }
  for (const x of [10, 17, 24, 31, 38]) { const u = (x - 24) / 19, y = Math.round(8 + (1 - u * u) * 4); piece(p, (q) => { q.rect(x - 1, y - 1, 4, 4, '#d0483c'); q.rect(x - 1, y - 1, 2, 2, '#ff9a78'); q.rect(x - 1, y + 1, 4, 1, '#ffffff'); }); }
}
function fishRack(p: Pix): void {
  shade(p, 2, 30, 28);
  piece(p, (q) => { for (const x of [4, 26]) { limb(q, [x - 3, 31, x, 4], 1.3, 1.1, TIMBER); limb(q, [x + 3, 31, x, 4], 1.3, 1.1, TIMBER); } for (const y of [5, 15]) { q.rect(2, y, 28, 2, OAK.light); q.rect(2, y, 28, 1, OAK.hi); q.rect(2, y + 1, 28, 1, OAK.dark); } });
  // hooks and strings, and one tail that stayed on
  for (const y of [7, 17]) for (let x = 7; x < 25; x += 4) { p.rect(x, y, 1, 3, '#8a6a4a'); p.px(x, y + 3, IRON.deep); p.px(x + 1, y + 4, IRON.deep); p.px(x + 2, y + 3, IRON.deep); p.px(x + 2, y + 2, IRON.deep); }
}
// ---------------------------------------------------------------- Sunwell
/** The well of the town. 0 the copper pump on it; 1 dry, the pump gone; 2 dug out: a ladder and timbers; 3 lined with reeds, full. */
function townWell(p: Pix, n: number, f = 0): void {
  shade(p, 1, 29, 31, 3);
  piece(p, (q) => {
    for (let y = 8; y < 31; y++) for (let x = 1; x < 31; x++) {
      const nx = (x + 0.5 - 16) / 14.6, up = (y + 0.5 - 15) / 7.4, dn = (y + 0.5 - 23) / 7.4;
      if (nx * nx + (y < 15 ? up * up : y > 23 ? dn * dn : 0) > 1) continue;
      const rim = nx * nx + up * up < 1, joint = (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0 || y % 4 === 3;
      q.px(x, y, rim ? (y < 11 || x < 6 ? '#f6e6c0' : '#dcc498') : joint ? '#8a6a48' : x < 8 ? '#e8cfa0' : x > 24 ? '#9a7850' : '#c4a274');
    }
  }, '#3a2820');
  p.ell(16, 15.2, 10.4, 4.8, '#2a1c1e'); p.ell(16, 16.2, 9.4, 3.6, n === 3 ? '#3f86b4' : n === 0 ? '#5a3a30' : '#7a5236');
  if (n === 0) {
    const s = 2 + (f & 1), odd = f & 1;
    piece(p, (q) => { q.rect(11, 2 + s, 10, 15 - s, COPPER.base); q.rect(11, 2 + s, 3, 15 - s, COPPER.light); q.rect(12, 2 + s, 1, 15 - s, COPPER.hi); q.rect(18, 2 + s, 3, 15 - s, COPPER.dark); q.rect(9, 1 + s, 14, 3, COPPER.light); q.rect(9, 1 + s, 14, 1, COPPER.hi); q.rect(9, 11, 14, 2, COPPER.dark); q.rect(22, 6 + s, 9, 4, COPPER.base); q.rect(22, 6 + s, 9, 1, COPPER.hi); q.rect(28, 5 + s, 2, 6, COPPER.dark); q.ell(16, 7.5 + s, 2.4, 2.4, PAPER.light); q.line(16, 7 + s, odd ? 17 : 15, 6 + s, '#c4303a'); });
    for (const [x, y] of [[7, 0], [5, 2], [25, 0]] as const) p.rect(x + odd, y + odd, 2, 1, '#f0f4f0');
  } else if (n === 1) {
    for (const [a, b, c, d] of [[10, 17, 14, 15], [14, 15, 17, 18], [17, 18, 22, 16], [14, 15, 15, 13]] as const) p.line(a, b, c, d, '#3a2420');
    piece(p, (q) => { q.rect(21, 25, 8, 4, COPPER.dark); q.rect(21, 25, 8, 1, COPPER.light); q.rect(27, 24, 2, 6, COPPER.base); q.rect(20, 26, 1, 2, INK); });
  } else if (n === 2) {
    p.ell(16, 16, 9.4, 3.8, '#150f18');
    piece(p, (q) => { for (const x of [7, 23]) post(q, x, 4, 3, 13, FRESH); q.rect(5, 4, 23, 3, FRESH.light); q.rect(5, 4, 23, 1, FRESH.hi); q.rect(5, 6, 23, 1, FRESH.dark); });
    piece(p, (q) => { limb(q, [12, 19, 13, 2], 0.9, 0.9, OAK); limb(q, [19, 19, 20, 2], 0.9, 0.9, OAK); for (let y = 4; y < 18; y += 4) { q.rect(13, y, 7, 1, OAK.hi); q.rect(13, y + 1, 7, 1, OAK.dark); } });
    piece(p, (q) => { q.poly([22, 31, 25, 25, 30, 25, 32, 31], SAND[1]); q.rect(25, 25, 4, 1, SAND[3]); q.rect(24, 27, 3, 2, SAND[2]); }, SAND[0]);
  } else {
    for (const [x, y, w] of [[9, 16, 5], [16, 18, 6], [18, 15, 4]] as const) p.rect(x, y, w, 1, '#b8e4ec'); p.px(12, 15, '#ffffff');
    // reeds stand round the inside of the rim and are bound twice
    piece(p, (q) => { for (let i = 0; i < 11; i++) { const x = 5 + i * 2, h = 6 + Math.floor(hash(i, 1, 9) * 4), y = 13 - Math.round(Math.sin((i / 10) * Math.PI) * 3); q.rect(x, y - h, 2, h, i % 2 ? '#8fae5a' : '#b4cc74'); q.px(x, y - h, '#e0eca0'); if (i % 3 === 1) { q.rect(x, y - h - 2, 2, 3, '#8a5434'); q.px(x, y - h - 2, '#c08458'); } } }, '#2f4a30');
    for (let i = 0; i < 22; i++) p.px(5 + i, 10 - Math.round(Math.sin((i / 21) * Math.PI) * 3), '#f4e0a8');
    piece(p, (q) => { q.rect(23, 21, 7, 6, OAK.base); q.rect(23, 21, 7, 1, OAK.hi); q.rect(24, 21, 5, 2, '#6fb4d4'); q.rect(23, 24, 7, 1, IRON.light); });
  }
}
function wellPipe(p: Pix, f: number, end: boolean): void {
  const s = f & 1, w = end ? 9 : 16;
  p.rect(0, 12, w + 2, 2, 'rgba(21,15,31,0.30)');
  p.rect(0, 5 + s, w, 7, INK); p.rect(0, 6 + s, w, 5, COPPER.base); p.rect(0, 6 + s, w, 1, COPPER.hi); p.rect(0, 7 + s, w, 1, COPPER.light); p.rect(0, 10 + s, w, 1, COPPER.dark);
  p.rect(3, 4 + s, 4, 9, INK); p.rect(4, 5 + s, 2, 7, COPPER.dark); p.rect(4, 5 + s, 1, 7, COPPER.light); p.px(9, 8 + s, '#7fae8a');
  if (s) { p.px(2, 2, '#f4f8f4'); p.px(7, 1, '#f4f8f4'); }
  if (!end) return;
  for (let x = 4; x < 16; x++) { const h = Math.round(6 - Math.abs(x - 10) * 0.8 + hash(x, 1, 3)); for (let y = 0; y < h; y++) p.px(x, 13 - y, y === h - 1 ? SAND[3] : y > h - 4 ? SAND[2] : SAND[1]); }
}
function cart(p: Pix, over: boolean): void {
  const wheel = (q: Pix, x: number, y: number, r: number, sq = 1): void => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i / sq, j) / r, a = Math.atan2(j, i / sq); if (d <= 1 && (d > 0.72 || d < 0.24 || Math.abs(((a / 6.283) * 6 + 6.5) % 1 - 0.5) < 0.12)) q.px(x + i, y + j, d > 0.72 ? (i + j < 0 ? OAK.light : OAK.dark) : OAK.base); } };
  shade(p, 2, 29, 44, 3);
  if (!over) {
    piece(p, (q) => { limb(q, [34, 20, 47, 16], 1.2, 1, OAK); q.rect(2, 10, 34, 11, OAK.base); for (const y of [10, 14, 18]) { q.rect(2, y, 34, 1, OAK.hi); q.rect(2, y + 3, 34, 1, OAK.dark); } for (const x of [2, 13, 24, 34]) { q.rect(x, 7, 2, 15, TIMBER.base); q.rect(x, 7, 1, 15, TIMBER.hi); } q.rect(14, 15, 10, 3, FRESH.light); q.rect(14, 15, 10, 1, FRESH.hi); q.px(15, 16, INK); q.px(22, 16, INK); });
    for (const x of [9, 29]) piece(p, (q) => wheel(q, x, 24, 6)); return;
  }
  // upside down in the sand: its wheels are up in the air, the planks of its floor toward us, one shaft broken off
  piece(p, (q) => { q.poly([3, 15, 39, 12, 41, 25, 5, 29], OAK.dark); for (let k = 0; k < 3; k++) { q.line(4 + k, 18 + k * 4, 40, 15 + k * 4, OAK.deep); q.line(4 + k, 16 + k * 4, 40, 13 + k * 4, OAK.base); } q.line(3, 15, 39, 12, OAK.hi); limb(q, [40, 23, 45, 29], 1.2, 1, OAK); });
  piece(p, (q) => { q.line(8, 13, 34, 11, IRON.dark); q.line(8, 12, 34, 10, IRON.light); });
  for (const [x, y] of [[9, 8], [32, 6]] as const) piece(p, (q) => wheel(q, x, y, 6));
  // what was on it
  piece(p, (q) => { q.poly([12, 25, 20, 24, 27, 27, 25, 31, 10, 31], TEAL.base); q.line(12, 26, 20, 25, TEAL.hi); q.line(14, 29, 23, 28, TEAL.dark); });
}
/** Four bolts of silk on a trestle, and a board with the price on it. */
function silk(p: Pix): void {
  shade(p, 1, 30, 31);
  piece(p, (q) => { post(q, 2, 22, 2, 9, OAK); post(q, 19, 22, 2, 9, OAK); q.rect(0, 19, 23, 4, OAK.light); q.rect(0, 19, 23, 1, OAK.hi); q.rect(0, 22, 23, 1, OAK.dark); });
  const bolt = (x: number, y: number, c: Tone): void => piece(p, (q) => { q.rect(x, y, 19, 5, c.base); q.rect(x, y, 19, 1, c.hi); q.rect(x, y + 1, 19, 1, c.light); q.rect(x, y + 4, 19, 1, c.dark); q.ell(x + 1, y + 2.5, 2.2, 2.6, c.light); q.px(x + 1, y + 2, c.deep); q.px(x, y + 1, c.hi); });
  bolt(3, 14, MAROON); bolt(2, 9, BLUE); bolt(4, 4, { deep: '#7a5418', dark: '#b8862c', base: '#ecc04c', light: '#fce08a', hi: '#fff8d0' });
  piece(p, (q) => { q.poly([5, 16, 13, 16, 14, 27, 11, 28, 6, 27], TEAL.base); q.rect(6, 17, 2, 10, TEAL.hi); q.rect(11, 17, 1, 10, TEAL.dark); });
  piece(p, (q) => { limb(q, [24, 31, 26, 14], 1, 1, OAK); limb(q, [31, 31, 29, 14], 1, 1, OAK); q.rect(22, 11, 10, 13, OAK.base); q.rect(23, 12, 8, 11, '#2c3a3a'); });
  p.ell(25.5, 15.5, 1.8, 1.8, '#ffe08a'); p.px(25, 15, '#8a6420'); p.stamp(['kkk', 'k.k', 'k.k', 'k.k', 'kkk'], { k: '#f4f0e0' }, 28, 13); p.rect(24, 20, 6, 1, '#f4f0e0');
}
// ---------------------------------------------------------------- Reedbank
/** The bed of a sick boy: he lies in it, he sits up in it, it is made and empty. */
function sickBed(p: Pix, n: number): void {
  shade(p, 1, 30, 15);
  piece(p, (q) => { q.rect(1, 2, 14, 8, OAK.base); q.rect(1, 2, 14, 1, OAK.hi); q.rect(1, 9, 14, 21, PAPER.base); q.rect(1, 9, 1, 21, OAK.light); q.rect(14, 9, 1, 21, OAK.dark); q.rect(1, 28, 14, 3, OAK.base); q.rect(1, 28, 14, 1, OAK.hi); });
  p.rect(3, 6, 10, 7, PAPER.light); p.rect(3, 6, 10, 1, PAPER.hi); p.rect(3, 12, 10, 1, PAPER.dark);
  const top = n === 1 ? 18 : n === 2 ? 13 : 15; p.rect(2, top, 12, 28 - top, TEAL.base); p.rect(2, top, 12, 2, TEAL.hi); p.rect(12, top + 2, 2, 26 - top, TEAL.dark); for (let y = top + 4; y < 28; y += 4) p.rect(2, y, 12, 1, TEAL.light); for (const x of [5, 9]) p.rect(x, top + 2, 1, 26 - top, TEAL.light);
  if (n === 2) return;
  const y = n === 1 ? 5 : 7;
  piece(p, (q) => {
    if (n === 1) { q.rect(4, 12, 8, 7, '#c8a050'); q.rect(4, 12, 2, 6, '#ecca80'); q.rect(3, 15, 2, 4, '#8a5a3a'); q.rect(11, 15, 2, 4, '#8a5a3a'); }
    q.rect(4, y, 8, 7, '#b07a52'); q.rect(4, y, 8, 3, '#2a1f24'); q.rect(5, y - 1, 6, 1, '#2a1f24'); q.px(6, y, '#5a4650'); q.rect(11, y + 3, 1, 4, '#8a5a3a');
    if (n === 1) { q.rect(5, y + 3, 1, 2, INK); q.rect(9, y + 3, 1, 2, INK); q.rect(6, y + 6, 3, 1, '#7a3a34'); }
    else { q.rect(5, y + 4, 2, 1, INK); q.rect(9, y + 4, 2, 1, INK); q.px(5, y + 5, '#e87a60'); q.px(10, y + 5, '#e87a60'); q.px(7, y + 6, INK); q.rect(4, y + 1, 8, 2, PAPER.hi); q.rect(4, y + 2, 8, 1, '#8fc4dc'); }
  });
}
function frogJar(p: Pix, full: boolean, f: number): void {
  shade(p, 2, 14, 12, 2);
  piece(p, (q) => { q.rect(3, 12, 10, 2, OAK.light); q.rect(4, 14, 2, 1, OAK.dark); q.rect(10, 14, 2, 1, OAK.dark); });
  piece(p, (q) => { q.rect(3, 3, 10, 9, full ? '#7ab0b8' : '#9cc0c8'); q.rect(4, 1, 8, 2, full ? PAPER.base : '#b8d4d8'); q.rect(4, 1, 8, 1, full ? PAPER.hi : '#ffffff'); q.rect(3, 4, 1, 7, '#ecfaf8'); q.rect(12, 4, 1, 8, '#4a7884'); });
  if (!full) { p.rect(5, 4, 6, 7, '#b8d8dc'); p.px(5, 4, '#ffffff'); p.px(5, 5, '#ffffff'); p.rect(4, 11, 8, 1, '#6fa06a'); return; }
  p.rect(4, 9, 8, 3, '#3f7a8a'); p.px(6, 1, INK); p.px(9, 1, INK);
  for (const [x, y] of [[4, 7 - (f === 2 ? 1 : 0)], [8, 8 - (f === 1 ? 1 : 0)]] as const) { p.rect(x, y, 4, 3, '#7ac04a'); p.rect(x, y, 4, 1, '#b8e878'); p.px(x, y - 1, '#b8e878'); p.px(x + 3, y - 1, '#b8e878'); p.px(x, y, INK); p.px(x + 3, y, INK); p.rect(x, y + 2, 4, 1, '#3f7a34'); }
}
/** A rope across the way between two posts, three cells wide or two; with a rag when it is a warning. */
function ropeAcross(p: Pix, rag: boolean): void {
  const w = p.w;
  for (const x of [2, w - 5]) { shade(p, x - 1, 14, 6, 2); piece(p, (q) => { post(q, x, 2, 3, 13, TIMBER); q.rect(x, 5, 3, 2, '#e8d8b0'); }); }
  for (const lo of rag ? [6] : [5, 10]) for (let x = 5; x < w - 5; x++) { const u = (x - w / 2) / (w / 2 - 5), y = Math.round(lo + (1 - u * u) * 2.4); p.px(x, y - 1, INK); p.px(x, y, x % 3 ? '#f0dcae' : '#b8945c'); p.px(x, y + 1, x % 3 === 1 ? '#a88450' : '#7a5a38'); p.px(x, y + 2, INK); }
  if (rag) piece(p, (q) => { const x = w >> 1; q.poly([x - 3, 7, x + 4, 7, x + 5, 15, x + 1, 12, x - 2, 16], '#d0403c'); q.rect(x - 2, 8, 2, 5, '#f08068'); q.rect(x + 2, 9, 1, 4, '#8a2430'); q.rect(x - 2, 7, 5, 2, '#f08068'); });
}
/** Shadows in lamplight. 0: an old man, and a dog asleep against him; 1: they have run together, one body with four ears; 2: one. */
function shadows(p: Pix, n: number): void {
  for (let y = 3; y < 16; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot((x - 24) / 24, (y - 10) / 9); if (d < 1) p.px(x, y, d < 0.62 ? '#ffe9a8' : d < 0.84 ? '#f6cf80' : (x + y) % 2 ? '#e0ac60' : null); }
  const s = '#3a2a3e';
  const man = (x: number): void => { p.poly([x + 4, 3, x + 8, 7, x + 1, 7], s); p.rect(x - 1, 7, 11, 1, s); p.rect(x + 2, 8, 5, 3, s); p.rect(x + 1, 9, 1, 1, s); p.poly([x + 1, 11, x + 8, 11, x + 11, 16, x - 2, 16], s); };
  const dog = (x: number): void => { p.ell(x + 6, 13.5, 7, 3.4, s); p.ell(x, 12.5, 3.2, 2.8, s); p.rect(x - 4, 13, 3, 2, s); p.poly([x - 1, 7, x + 1, 11, x - 2, 11], s); p.poly([x + 3, 8, x + 3, 12, x, 11], s); p.line(x + 12, 12, x + 15, 10, s); p.line(x + 12, 13, x + 15, 11, s); };
  if (n === 0) { man(9); dog(25); }
  else if (n === 1) {
    // the man sits up out of the dog: his coat and shoulders, the dog's back and tail, and on one head four ears
    p.poly([18, 11, 27, 11, 31, 16, 15, 16], s); p.ell(31, 14, 7, 3, s); p.line(37, 12, 40, 7, s); p.line(38, 12, 41, 7, s);
    p.ell(22.5, 9, 5, 3.4, s);
    for (const [x, tip, y] of [[18, 16, 3], [21, 20, 2], [24, 26, 2], [27, 30, 3]] as const) { p.line(x, 8, tip, y, s); p.line(x + 1, 8, tip, y, s); p.line(x, 9, tip, y + 1, s); }
  } else { p.rect(20, 7, 9, 4, s); p.rect(21, 6, 7, 6, s); p.poly([20, 4, 23, 7, 20, 9], s); p.poly([28, 4, 25, 7, 28, 9], s); p.rect(17, 9, 4, 2, s); p.rect(23, 11, 5, 1, s); p.poly([22, 12, 28, 12, 32, 16, 19, 16], s); p.line(31, 15, 35, 10, s); p.line(32, 15, 36, 10, s); }
}
// ---------------------------------------------------------------- Emberstead
function rack(p: Pix, peace: boolean): void {
  shade(p, 1, 30, 31);
  piece(p, (q) => { for (const x of [1, 28]) post(q, x, 6, 3, 25, TIMBER); for (const y of [8, 25]) { q.rect(1, y, 30, 3, OAK.base); q.rect(1, y, 30, 1, OAK.hi); q.rect(1, y + 2, 30, 1, OAK.dark); } });
  if (!peace) {
    // four swords, hung by the guard; not one of them is straight
    for (const [x, b, k] of [[5, 2, 0], [11, -2, 1], [18, 3, 2], [24, -3, 3]] as const) piece(p, (q) => {
      for (let i = 0; i < 17; i++) { const bx = x + Math.round(Math.sin((i / 16) * (k === 2 ? 3.1 : 1.6)) * b); q.px(bx, 10 + i, '#e8ecf4'); q.px(bx + 1, 10 + i, i > 13 ? '#c0c6d2' : '#8a90a0'); }
      q.rect(x - 2, 8, 6, 2, '#d8a840'); q.rect(x - 2, 8, 6, 1, '#fce08a'); q.rect(x, 3, 2, 5, '#6a3a34'); q.px(x, 3, '#a8645a'); q.rect(x, 2, 2, 1, '#d8a840');
    });
    return;
  }
  // hinges and horseshoes above, a tray of nails, a plow leaning
  for (const x of [5, 12]) piece(p, (q) => { q.rect(x, 11, 5, 8, IRON.base); q.rect(x, 11, 5, 1, IRON.hi); q.rect(x + 2, 11, 1, 8, IRON.deep); q.px(x, 13, INK); q.px(x + 4, 13, INK); q.px(x, 16, INK); q.px(x + 4, 16, INK); });
  piece(p, (q) => { q.rect(3, 22, 13, 5, OAK.light); q.rect(3, 22, 13, 1, OAK.hi); q.rect(3, 26, 13, 1, OAK.dark); for (let i = 0; i < 6; i++) { q.rect(4 + i * 2, 19 + (i % 2), 1, 3, '#c8ccd6'); q.px(4 + i * 2, 19 + (i % 2), '#ffffff'); } });
  piece(p, (q) => { limb(q, [30, 6, 24, 16, 22, 24], 1.3, 1.5, FRESH); limb(q, [24, 6, 25, 14], 1.1, 1.1, FRESH); q.poly([17, 21, 26, 22, 29, 30, 23, 31], '#aab2c0'); q.line(17, 21, 26, 22, '#ffffff'); q.line(18, 22, 24, 30, '#e8ecf4'); q.line(27, 24, 28, 30, '#5e6474'); });
}
/** One square of heavy gray cloth, made into a coat for somebody very small. Its size fits the hole. */
function smallCoat(p: Pix, x: number, y: number): void {
  // (11 x 10: sleeves a little away from it, a row of buttons, a collar)
  const P: Record<string, string> = { h: '#d8dae2', l: '#a8aab8', b: '#80828f', d: '#585a6a', k: '#2a2936', y: '#ffd060' };
  piece(p, (q) => q.stamp(['....hhh....', '..hlkkbdd..', '.hllbkybddd', 'hlllbkbbddd', 'hlklbkybkdd', 'hhkllkbbkdd', '..kllkybk..', '...llkbb...', '..lllkybb..', '..ddddddd..'], P, x, y));
}

export const TOWN_PLACES: Record<string, Paint> = {
  bowerboards: (p) => boards(p, [[18, 47, 5], [62, 47, 5], [40, 31, 4]]),
  oakboards: (p, f) => boards(p, [[20, 45, 6], [62, 48, 4]], 0, f),
  stumpboards: (p) => boards(p, [[16, 45, 5], [64, 45, 5]]),
  /** The same boards afterward, piled behind the shop. */
  boardstack(p) { shade(p, 1, 13, 31, 3); for (let k = 0; k < 4; k++) piece(p, (q) => { const x = [1, 3, 0, 4][k]!, y = 12 - k * 3, b = k % 2 ? OAK : TIMBER; q.rect(x, y, 27, 3, b.base); q.rect(x, y, 27, 1, b.hi); q.rect(x, y + 2, 27, 1, b.dark); q.rect(x + 25, y, 2, 3, b.light); q.px(x + 2, y + 1, '#e8e4ee'); q.px(x + 22, y + 1, '#e8e4ee'); }); },
  sapling_a: (p) => sapling(p, 0), sapling_b: (p) => sapling(p, 1), sapling_c: (p) => sapling(p, 2), sapling_d: (p) => sapling(p, 3),
  winterjars: (p) => jars(p, true), winterjars_full: (p) => jars(p, false),
  boatplanked: (p) => brotherBoat(p, false), boatpainted: (p) => brotherBoat(p, true), boatout: brotherOut,
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [`pinmap${n}`, ((p) => pinMap(p, n)) satisfies Paint])),
  /** Over a table: the pie with a slice out of it. */
  pie_cut(p) { p.ell(8, 9, 7, 4.6, INK); p.ell(8, 9, 6.2, 3.8, '#c0c8d0'); p.ell(8, 8, 5.6, 3.6, '#a8642c'); p.ell(8, 7.4, 5.4, 3.3, '#e8b060'); p.ell(8, 7.4, 3.8, 2, '#f8d890'); for (const [x, y] of [[4, 6], [6, 8], [7, 5], [9, 9]] as const) p.px(x, y, '#b8702c'); p.poly([8, 7, 14, 4, 15, 10, 11, 12], '#e8eef0'); p.line(8, 7, 11, 11, '#8a2c44'); p.line(8, 8, 10, 11, '#c04a5c'); p.line(9, 7, 13, 5, '#8a2c44'); p.px(12, 9, '#e8b060'); },
  hoopbarrel(p) { barrel(p, true); }, loosebarrel(p) { barrel(p, false); },
  netpoles: netPoles, fishrack_empty: fishRack,
  stove_cracked: (p, f) => stove(p, false, f), stove_mended: (p, f) => stove(p, true, f),
  strawbed_a: (p) => strawBed(p, BLUE, false), strawbed_b: (p) => strawBed(p, MAROON, true),
  townwell_pump: (p, f) => townWell(p, 0, f), townwell_dry: (p) => townWell(p, 1), townwell_dug: (p) => townWell(p, 2), townwell_reeds: (p) => townWell(p, 3),
  wellpipe: (p, f) => wellPipe(p, f, false), wellpipe_end: (p, f) => wellPipe(p, f, true),
  cart_over: (p) => cart(p, true), cart_mended: (p) => cart(p, false), silkstall: silk,
  sickbed_ill: (p) => sickBed(p, 0), sickbed_up: (p) => sickBed(p, 1), sickbed_made: (p) => sickBed(p, 2),
  frogjar: (p, f) => frogJar(p, true, f), frogjar_empty: (p) => frogJar(p, false, 0),
  walkrope2: (p) => ropeAcross(p, false), walkrope3: (p) => ropeAcross(p, false), ragrope2: (p) => ropeAcross(p, true), ragrope3: (p) => ropeAcross(p, true),
  twoshadows_a: (p) => shadows(p, 0), twoshadows_b: (p) => shadows(p, 1), twoshadows_c: (p) => shadows(p, 2),
  swordrack: (p) => rack(p, false), nailrack: (p) => rack(p, true),
  /** On its hook; nobody may touch it. */
  smallcoat(p) { p.rect(15, 2, 2, 3, IRON.hi); p.px(16, 4, INK); smallCoat(p, 11, 5); },
  /** Both on the one hook: the small one hangs in the hole it was cut from. */
  bothcoats(p) { coat(p, 2, 0); smallCoat(p, 11, 6); },
  /** Baskets set down in a row, cloths over the bread. */
  basketrow(p) {
    shade(p, 1, 14, 46, 2);
    for (let i = 0; i < 4; i++) piece(p, (q) => {
      const x = 1 + i * 12, c = ['#d0483c', '#4f78ae', '#e8dcc0', '#7a9a4a'][i]!;
      for (let a = 0; a < 12; a++) q.px(x + 5 + Math.round(Math.cos((a / 11) * Math.PI) * 4), 6 - Math.round(Math.sin((a / 11) * Math.PI) * 5), OAK.base);
      q.poly([x, 7, x + 10, 7, x + 9, 15, x + 1, 15], STRAW.dark); for (let y = 8; y < 15; y++) for (let k = 1; k < 9; k++) q.px(x + k, y, (k + (y >> 1) * 2) % 4 < 2 ? STRAW.light : STRAW.base); q.rect(x + 1, 14, 8, 1, STRAW.deep);
      if (i % 2 === 0) { q.ell(x + 5, 6, 4, 2, '#c8843c'); q.rect(x + 3, 5, 3, 1, '#f0c070'); }
      q.rect(x, 7, 11, 2, c); q.rect(x, 7, 11, 1, mix(c, '#ffffff', 0.5)); q.poly([x + 6, 8, x + 11, 8, x + 9, 12], c);
    });
  },
  soupjars1: (p) => soupShelf(p, 1), soupjars2: (p) => soupShelf(p, 2),
  /** On the wall of the forge: made for a left hand, used once. */
  lefthammer(p) { p.rect(6, 3, 1, 2, IRON.hi); p.rect(9, 3, 1, 2, IRON.hi); piece(p, (q) => { q.rect(7, 5, 2, 10, FRESH.base); q.rect(7, 5, 1, 10, FRESH.hi); q.rect(7, 11, 2, 3, '#a84a4c'); q.rect(3, 4, 10, 4, '#8fb4c8'); q.rect(3, 4, 10, 1, '#f0ffff'); q.rect(3, 7, 10, 1, '#4a6a80'); q.rect(12, 5, 1, 3, '#4a6a80'); q.px(5, 5, '#ffffff'); }); },
  /** His own chair, out on the dock, a cushion worn flat. */
  garrowchair(p) { shade(p, 2, 14, 12, 2); piece(p, (q) => { q.rect(3, 0, 10, 8, OAK.dark); post(q, 2, 0, 2, 15, OAK); post(q, 12, 0, 2, 15, OAK); q.rect(4, 1, 8, 1, OAK.hi); q.rect(4, 4, 8, 1, OAK.light); q.rect(3, 9, 10, 3, OAK.light); q.rect(3, 11, 10, 1, OAK.dark); q.rect(3, 8, 10, 2, '#3d5a8c'); q.rect(3, 8, 10, 1, '#7ba0d0'); }); },
  namelantern: (p) => nameLantern(p, false, 0), namelantern_lit: (p, f) => nameLantern(p, true, f),
  /** Over the sill of a broken window: a stub of blue candle, burning. */
  sillcandle(p, f) { p.ell(8, 12.4, 3.6, 1.4, '#3a4f8a'); piece(p, (q) => { q.rect(6, 6, 4, 6, '#4f78d0'); q.rect(6, 6, 1, 6, '#a8c8ff'); q.rect(9, 6, 1, 6, '#2c4488'); q.px(6, 12, '#7ba0e8'); q.px(9, 12, '#7ba0e8'); }, '#141a38'); p.rect(7, 2 + f, 2, 4 - f, '#ffd060'); p.px(7 + f, 2, '#fff4c0'); p.px(7, 4, '#ffffff'); for (const [x, y] of [[4, 3], [11, 4], [5, 6], [10, 1]] as const) p.px(x, y, 'rgba(255,220,130,0.5)'); },
  billsheet: (p) => bill(p, false), billsheet_paid: (p) => bill(p, true),
};
function barrel(p: Pix, sound: boolean): void {
  shade(p, 1, 14, 15, 2);
  piece(p, (q) => {
    for (let y = 1; y < 15; y++) { const r = 5 + Math.round(Math.sin(((y - 1) / 13) * Math.PI) * 1.4); for (let x = 8 - r; x < 8 + r; x++) { const k = (x - 8 + r) / (2 * r); q.px(x, y, x % 3 === 0 ? OAK.dark : k < 0.3 ? OAK.light : k > 0.75 ? OAK.dark : OAK.base); } }
    q.ell(8, 2.5, 5, 1.8, OAK.dark); q.ell(8, 2.5, 4, 1.1, OAK.light);
    if (sound) for (const y of [5, 11]) { q.rect(2, y, 12, 2, '#a8b4c4'); q.rect(2, y, 12, 1, '#ffffff'); q.rect(11, y + 1, 3, 1, '#5e6878'); }
  });
  if (sound) return;
  // the hoops are rust; one has dropped to the floor, the staves gape
  p.rect(3, 5, 10, 1, '#8a4a34'); for (const [x, y, h] of [[5, 4, 5], [10, 6, 6]] as const) p.rect(x, y, 1, h, INK);
  for (let a = 0; a < 26; a++) { const t = (a / 26) * 6.283; p.px(8 + Math.cos(t) * 7.4, 13 + Math.sin(t) * 2, Math.sin(t) > 0 ? '#c4683c' : '#6a3428'); }
}
/** The jars the soup came in, empty and washed. */
function soupShelf(p: Pix, n: number): void {
  p.rect(1, 13, 14, 2, OAK.base); p.rect(1, 13, 14, 1, OAK.hi); p.rect(1, 15, 14, 1, INK);
  for (let i = 0; i < n; i++) piece(p, (q) => { const x = n === 1 ? 5 : 2 + i * 7; q.rect(x, 7, 5, 6, '#c4d8d8'); q.rect(x, 7, 1, 6, '#ffffff'); q.rect(x + 4, 7, 1, 6, '#7a98a0'); q.rect(x, 12, 5, 1, '#8aa8ae'); q.rect(x + 1, 8, 3, 3, '#e4f0ee'); q.px(x + 3, 11, '#d8904a'); q.rect(x, 5, 5, 2, '#d0483c'); q.rect(x, 5, 5, 1, '#ff9a80'); });
}
/** A lantern of oiled cloth with a name on it: gray with nine years of dust, then washed and lit. */
function nameLantern(p: Pix, lit: boolean, f: number): void {
  shade(p, 3, 14, 11, 2);
  if (lit) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 8.5) < 7.6) p.px(x, y, f ? 'rgba(255,200,90,0.30)' : 'rgba(255,200,90,0.20)');
  const c = lit ? ['#fff0b0', '#ffcc60', '#e89a3c', '#b8642c'] : ['#cfc6b0', '#a89e8a', '#8a806e', '#625a50'];
  piece(p, (q) => { q.ell(8, 8.4, 5.4, 5.4, c[1]!); q.map((x, y) => (x < 6 && y < 9 ? c[0]! : x > 10 || y > 12 ? c[2]! : undefined)); for (const x of [5, 8, 11]) for (let y = 4; y < 13; y++) if (q.get(x, y)) q.px(x, y, c[2]!); q.rect(5, 13, 6, 2, TIMBER.base); q.rect(5, 13, 6, 1, TIMBER.hi); q.rect(5, 2, 6, 2, TIMBER.base); q.rect(5, 2, 6, 1, TIMBER.hi); q.px(7, 0, IRON.light); q.px(8, 0, IRON.light); q.px(6, 1, IRON.light); q.px(9, 1, IRON.light); });
  if (lit) p.rect(7, 9, 2, 3, '#ffffff');
  p.stamp(['k.k.kk.kk', 'kkk.kk.k.', 'k.k.k..kk'], { k: lit ? '#7a3420' : '#3a3038' }, 4, 6);
  if (!lit) { for (const x of [4, 5, 7, 8, 10]) p.px(x, 3, '#e8e2d4'); p.line(12, 3, 15, 0, '#d8d4dc'); p.line(12, 5, 15, 3, 'rgba(230,226,236,0.6)'); p.px(14, 1, '#ffffff'); }
}
/** A bill pinned up where everybody can see it; then with a stroke of iron ink through it. */
function bill(p: Pix, paid: boolean): void {
  piece(p, (q) => { q.rect(3, 3, 10, 12, PAPER.light); q.rect(3, 3, 10, 1, PAPER.hi); q.rect(12, 4, 1, 11, PAPER.dark); q.rect(3, 14, 10, 1, PAPER.dark); });
  lines(p, 5, 6, 5, 3, '#6a5a58', 5); for (const y of [6, 8, 10]) p.px(10, y, '#6a5a58'); p.rect(5, 12, 6, 1, '#c4303a'); p.px(8, 3, '#d0483c'); p.px(7, 3, '#ff9a80');
  if (paid) { p.line(3, 13, 12, 5, '#23304a'); p.line(4, 13, 13, 5, '#23304a'); p.line(3, 5, 12, 13, '#23304a'); p.line(4, 5, 13, 13, '#23304a'); }
}
