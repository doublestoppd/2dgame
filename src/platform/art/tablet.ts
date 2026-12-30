// The ancient tablets, one in the room of every miniboss (what they do: src/game/tablet.ts). One family: a broad slab
// that leans in a little towards the top, its crown broken off, on a stepped foot; a frame of small marks round one
// large sign cut into the middle. The stone, and what has grown, frozen or burnt onto it, belong to the dungeon.
//
//   tablet:<spell>       48 x 44: 0 asleep (dark, under its dust), 1 awake (the dust is gone), 2 spent (pale and cracked)
//   tabletlight:<spell>  48 x 44: the light in the channels. 0 to FILL: running in from the bottom; then BREATH pictures
//                        of the full sign breathing; last the faint rest that stays for good

import { rim } from './creatures';
import { darken, hash, lighten, mix, Pix } from './draw';
import { OBJECTS } from './objects';
import { SPELL_INK } from './spellart';
import { FILL, REST, SIGN, signOfSpell, TABLET_H, TABLET_W, type SpellId } from './tabletsign';

interface Stone { d: string; m: string; l: string; h: string }
const stone = (m: string): Stone => ({ d: darken(m, 0.42), m, l: lighten(m, 0.24), h: lighten(m, 0.5) });
/** The stone of each, as it is when it is awake. */
const STONE: Record<SpellId, string> = { flame: '#7f8770', frost: '#6f93a6', telekinesis: '#8b7568', gale: '#8f9fb4', lightning: '#b08a58', revelation: '#8d8799', blink: '#6f5a60', echo: '#b9adc6' };

/** Where the crown has broken off: how far down the stone begins in each column. */
const top = (x: number): number => {
  if (x < 9) return 8 - (x >> 1);
  if (x < 13) return 3;
  if (x < 22) return 1;
  if (x < 25) return 2;
  if (x < 34) return 1;
  if (x < 38) return 3 + ((x - 34) >> 1);
  return 6 + (x - 38);
};
const slab = (x: number, y: number): boolean => { const in_ = Math.round(((36 - y) / 36) * 2.4); return y < 36 && y >= top(x) && x >= 3 + in_ && x <= 44 - in_; };
/** The smooth field in the middle, a step deeper than the frame. */
const field = (x: number, y: number): boolean => x >= 9 && x <= 38 && y >= 5 && y <= 31 && slab(x + 4, y - 3) && slab(x - 4, y);

/** (Round the sign more than through it: it is still to be read.) */
const CRACKS: readonly (readonly number[])[] = [[38, 8, 36, 13, 38, 18, 36, 24, 38, 28, 33, 32, 31, 35], [36, 24, 31, 27, 28, 26], [5, 17, 9, 20, 8, 25, 11, 30, 15, 32, 16, 35]];

function paintStone(p: Pix, id: SpellId, f: number): void {
  const base = f === 0 ? mix(STONE[id], '#26242e', 0.42) : f === 2 ? mix(mix(STONE[id], '#8a8890', 0.4), '#26242e', 0.2) : STONE[id];
  const s = stone(base), seed = id.length * 7 + 11;
  for (const [x0, x1, y, h] of [[1, 46, 39, 4], [3, 44, 35, 4]] as const) for (let j = 0; j < h; j++) for (let x = x0; x <= x1; x++) {
    const joint = (x + y * 3) % 14 === 0;
    p.px(x, y + j, joint ? s.d : j === 0 ? s.l : j === h - 1 ? s.d : hash(x >> 1, y + j, seed) < 0.16 ? s.d : s.m);
  }
  for (let y = 0; y < 36; y++) for (let x = 0; x < 48; x++) {
    if (!slab(x, y)) continue;
    let c = s.m;
    if (!slab(x - 1, y) || !slab(x, y - 1)) c = s.h;
    else if (!slab(x + 1, y)) c = darken(s.d, 0.25);
    else if (!slab(x + 2, y)) c = s.d;
    else if (!slab(x - 2, y) || !slab(x, y - 2)) c = s.l;
    else if (y === 34) c = s.d;
    else if (field(x, y)) {
      c = mix(s.m, s.d, 0.34);
      if (!field(x - 1, y) || !field(x, y - 1)) c = s.d;
      else if (!field(x + 1, y) || !field(x, y + 1)) c = s.l;
      else if (hash(x >> 1, y >> 1, seed) < 0.12) c = mix(s.m, s.d, 0.55);
    } else if (hash(x >> 1, y >> 1, seed) < 0.12) c = mix(s.m, s.d, 0.4);
    else if (hash(x, y, seed + 3) < 0.04) c = s.l;
    p.px(x, y, c);
  }
  // The marks in the frame: writing nobody can read any more. (Down the sides and along the bottom, three pixels each.)
  const mark = (x: number, y: number, n: number): void => { for (const [dx, dy] of [[[0, 0], [0, 1], [1, 0]], [[0, 0], [1, 1], [0, 2]], [[1, 0], [0, 1], [1, 2]], [[0, 0], [1, 0], [1, 1]]][n % 4]!) if (slab(x + dx!, y + dy!)) p.px(x + dx!, y + dy!, s.d); };
  for (let y = 11, n = seed; y < 32; y += 4, n += 3) { mark(6, y, n); mark(40, y, n + 1); }
  // The sign, cut in: dark, with the light caught by the far edge of the cut.
  const sign = signOfSpell(id);
  const deep = darken(s.d, f === 0 ? 0.55 : 0.62);
  for (const { x, y } of sign.cells) p.px(SIGN.x + x, SIGN.y + y, deep);
  for (const { x, y } of sign.cells) {
    if (!sign.has(x + 1, y)) p.px(SIGN.x + x + 1, SIGN.y + y, s.l);
    if (!sign.has(x, y + 1) && !sign.has(x - 1, y + 1)) p.px(SIGN.x + x, SIGN.y + y + 1, s.l);
  }
  if (f === 2) {
    for (const c of CRACKS) for (let i = 0; i + 3 < c.length; i += 2) { p.line(c[i]!, c[i + 1]!, c[i + 2]!, c[i + 3]!, darken(s.d, 0.6)); p.line(c[i]! + 1, c[i + 1]! + 1, c[i + 2]! + 1, c[i + 3]! + 1, s.h); }
    // A corner has come down and lies on the step.
    for (let y = 0; y < 12; y++) for (let x = 36; x < 48; x++) if (p.get(x, y) && x + y * -0.8 > 33) p.px(x, y, null);
    p.rect(38, 33, 5, 3, s.m); p.rect(38, 33, 4, 1, s.h); p.rect(36, 36, 2, 2, s.l); p.px(43, 36, s.l); p.rect(41, 35, 2, 1, s.d);
  }
  DRESS[id](p, f, s);
  // Whoever cut the signs has left his own mark on the step: a small cap. (The one on the walls of the Temple.)
  for (const [y, row] of ['...oo...', '...ok...', '..kkkk..', '.klkkkk.', '.kkkkkk.', 'oooooooo', 'okokokok'].entries()) for (let x = 0; x < 8; x++) { const c = row[x]; if (c !== '.') p.px(20 + x, 35 + y, c === 'k' ? deep : c === 'l' ? s.d : s.h); }
  if (f === 0) {
    // Dust on everything that lies flat.
    const dust = mix(s.l, '#a8a090', 0.45);
    for (let x = 1; x < 47; x++) for (let y = 1; y < 43; y++) if (p.get(x, y) && !p.get(x, y - 1) && y < 9 && hash(x, 1, seed) < 0.8) p.px(x, y, dust);
    for (const y of [35, 39]) for (let x = 1; x < 47; x++) if (p.get(x, y) && hash(x >> 1, y, seed) < 0.66 && !slab(x, y)) p.px(x, y, dust);
  }
  rim(p);
}

/** What the dungeon has done to it. Asleep it is the same stuff, only darker. */
const dim = (c: string, f: number): string => (f === 0 ? mix(c, '#1c1a26', 0.32) : c);
const DRESS: Record<SpellId, (p: Pix, f: number, s: Stone) => void> = {
  // The Sanctuary: moss on the crown and the steps, a vine down one side.
  flame: (p, f) => {
    const g = dim('#4f8a3c', f), gl = dim('#86b858', f), gd = dim('#2c5530', f);
    for (let x = 3; x < 45; x++) { const n = Math.floor(hash(x >> 1, 3, 5) * 5) - (x > 12 && x < 32 ? 3 : 1); let y = 0; while (y < 12 && !p.get(x, y)) y++; for (let i = 0; i < n; i++) p.px(x, y + i, i === 0 ? gl : i === n - 1 ? gd : g); }
    for (let y = 5; y < 36; y++) { const x = 5 + Math.round(Math.sin(y * 0.5) * 1.6); p.px(x, y, gd); if (y % 4 === 1) { p.rect(x - 2, y, 2, 2, g); p.px(x - 2, y, gl); } if (y % 4 === 3) { p.rect(x + 1, y, 2, 2, g); p.px(x + 1, y, gl); } }
    for (let x = 1; x < 47; x++) if (hash(x >> 1, 9, 5) < 0.42) { p.px(x, 39, gl); p.px(x, 40, g); if (hash(x, 9, 6) < 0.5) p.px(x, 41, gd); }
    for (const x of [30, 33, 41]) { p.px(x, 34, gl); p.px(x - 1, 35, g); p.px(x + 1, 35, g); }
  },
  // The Palace: the water stood up to here once. Shells, and weed that hangs from the shoulder.
  frost: (p, f) => {
    p.map((_x, y, c) => (y > 27 && y < 43 && c.length === 7 ? mix(c, '#1f4a5e', y === 28 ? 0.55 : 0.28) : undefined));
    const shell = (x: number, y: number, c: string): void => { const l = dim(lighten(c, 0.45), f), m = dim(c, f), d = dim(darken(c, 0.4), f); p.rect(x, y + 1, 6, 2, m); p.rect(x + 1, y, 4, 4, m); p.rect(x + 1, y, 3, 1, l); for (let i = 0; i < 3; i++) p.px(x + 1 + i * 2, y + 2, d); p.px(x + 2, y + 1, l); };
    shell(3, 32, '#d8a08c'); shell(9, 35, '#e0d0b4'); shell(39, 33, '#c08ca0');
    for (const [x, y] of [[5, 26], [7, 24], [41, 27], [42, 23], [4, 21]] as const) { p.rect(x, y, 2, 2, dim('#c9d0c4', f)); p.px(x + 1, y + 1, dim('#52606a', f)); }
    for (const [x, n] of [[37, 9], [39, 14], [41, 11]] as const) for (let i = 0; i < n; i++) p.px(x + Math.round(Math.sin(i * 0.8 + x)), 6 + i, dim(i % 3 ? '#2f7a62' : '#58ab86', f));
  },
  // The Mines: still half in the rock it was dug from, with ore in it.
  telekinesis: (p, f) => {
    const r = dim('#4a3a38', f), rl = dim('#7a625a', f), rd = dim('#2c2226', f);
    const lump = (x: number, y: number, w: number, h: number): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if ((i < 2 && j === 0) || (i > w - 3 && j === 0) || ((i === 0 || i === w - 1) && j === 1)) continue; p.px(x + i, y + j, j < 2 ? rl : i > w - 3 || j > h - 2 ? rd : hash(x + i, y + j, 4) < 0.2 ? rd : r); } };
    lump(0, 26, 8, 13); lump(41, 29, 7, 11); lump(1, 34, 12, 8); lump(35, 36, 11, 6); lump(2, 13, 5, 8);
    const ore = (x: number, y: number, m: string): void => { p.rect(x, y, 2, 3, dim(m, f)); p.px(x, y, dim(lighten(m, 0.6), f)); p.px(x + 1, y + 2, dim(darken(m, 0.4), f)); };
    for (const [x, y] of [[3, 29], [8, 37], [43, 32], [38, 38], [41, 14], [28, 2]] as const) ore(x, y, '#e8a83c');
    for (const [x, y] of [[5, 34], [44, 36], [3, 16], [16, 3]] as const) ore(x, y, '#c86a3a');
    p.line(41, 17, 38, 24, dim('#c8883a', f)); p.line(38, 24, 41, 28, dim('#c8883a', f));
  },
  // The Tower: frost on every edge, and icicles from the first step.
  gale: (p, f) => {
    const w = dim('#eef8ff', f), b = dim('#a8cbe4', f), d = dim('#6d93b8', f);
    for (let x = 1; x < 47; x++) { let y = 0; while (y < 14 && !p.get(x, y)) y++; if (y < 14) { const n = 1 + Math.floor(hash(x >> 1, 2, 8) * 3); for (let i = 0; i < n; i++) p.px(x, y + i, i === 0 ? w : i === n - 1 && n > 1 ? b : w); } }
    for (let x = 2; x < 46; x++) { if (hash(x >> 1, 5, 8) < 0.7) { p.px(x, 35, w); p.px(x, 39, w); } if (hash(x, 6, 8) < 0.24) { const n = 1 + Math.floor(hash(x, 7, 8) * 3); for (let i = 0; i < n; i++) p.px(x, 36 + i, i === n - 1 ? d : b); } }
    for (let y = 10; y < 34; y++) { if (hash(1, y, 8) < 0.55) p.px(5, y, b); if (hash(2, y, 8) < 0.35) p.px(6, y, b); if (hash(3, y, 8) < 0.45) p.px(43, y, b); }
    for (const [x, y] of [[40, 30], [6, 31]] as const) { p.line(x - 2, y, x + 2, y, b); p.line(x, y - 2, x, y + 2, b); p.px(x, y, w); }
  },
  // The Desert: the wind has drifted sand against it and worn the edges round.
  lightning: (p, f) => {
    const m = dim('#d9b470', f), l = dim('#f2d79a', f), d = dim('#a87e48', f);
    for (let x = 0; x < 48; x++) { const h = Math.max(0, 13 - x * 0.62) + Math.max(0, (x - 35) * 0.45) + 1.6 + Math.sin(x * 0.7) * 0.7, y0 = Math.round(43 - h); for (let y = y0; y < 44; y++) p.px(x, y, y === y0 ? l : (x + y * 2) % 9 === 0 ? d : m); }
    for (let y = 9; y < 32; y += 3) for (let x = 4; x < 9; x++) if (hash(x, y, 9) < 0.5 && p.get(x, y)) p.px(x, y, d);
    // A band of copper let into the foot: they led it away from here.
    for (let x = 14; x < 44; x++) if (p.get(x, 37)) p.px(x, 37, dim(x % 5 ? '#c4743a' : '#f0b078', f));
  },
  // The Archive below the snow: bones have been stood round it, and something with horns looks over the top.
  revelation: (p, f) => {
    const m = dim('#d8cfb4', f), l = dim('#f4eeda', f), d = dim('#8f8570', f), k = dim('#2c2430', f);
    const skull = (x: number, y: number): void => { p.rect(x, y, 8, 5, m); p.rect(x + 1, y - 1, 6, 1, l); p.rect(x, y, 7, 1, l); p.rect(x + 1, y + 5, 6, 2, m); p.rect(x + 1, y + 2, 2, 2, k); p.rect(x + 5, y + 2, 2, 2, k); p.px(x + 4, y + 4, k); for (let i = 2; i < 7; i += 2) p.px(x + i, y + 6, d); p.px(x + 7, y + 4, d); };
    skull(1, 34); skull(39, 34);
    for (const [x, side] of [[4, 1], [43, -1]] as const) for (let i = 0; i < 26; i++) { const X = x + side * Math.round(Math.sin((i / 26) * Math.PI) * -2); p.px(X, 33 - i, i % 6 === 5 ? d : l); p.px(X + 1, 33 - i, i % 6 === 5 ? d : m); }
    for (const x of [13, 20, 28]) { p.rect(x, 40, 6, 1, l); p.rect(x, 41, 6, 1, d); p.rect(x - 1, 39, 1, 3, m); p.rect(x + 6, 39, 1, 3, m); }
  },
  // The Forge under the volcano: slag has run over it and cooled, black, with a thin red still in the cracks.
  blink: (p, f) => {
    const m = dim('#3a3038', f), l = dim('#6a5a62', f), d = dim('#221a22', f), hot = f === 0 ? '#5a2420' : '#c8502c';
    for (let x = 4; x < 45; x++) { let y = 0; while (y < 14 && !p.get(x, y)) y++; const n = Math.round(3 + 3 * Math.sin(x * 0.55) + (x < 9 || x > 38 ? 7 * hash(x >> 2, 1, 3) + 3 : 0) - (x > 11 && x < 36 ? 2.4 : 0)); for (let i = 0; i < n; i++) p.px(x, y + i, i === 0 ? l : i > n - 2 ? d : m); if (n > 7 && x % 3 === 0) p.px(x, y + n - 3, hot); }
    for (let x = 1; x < 47; x++) { const n = Math.round(2 + 2 * Math.sin(x * 0.4 + 2)); for (let i = 0; i < n; i++) p.px(x, 42 - i, i === n - 1 ? l : m); }
    p.line(4, 40, 10, 41, hot); p.line(33, 41, 38, 40, hot); p.line(40, 40, 43, 41, hot);
  },
  // The Temple: marble, veined, with a thread of gold laid round the field.
  echo: (p, f, s) => {
    const v = mix(s.m, dim('#7a6a98', f), 0.5);
    for (const c of [[4, 30, 8, 22, 7, 14, 12, 8], [44, 12, 40, 18, 42, 26, 38, 33], [18, 2, 22, 4, 30, 3], [6, 41, 16, 40, 24, 42]] as const) for (let i = 0; i + 3 < c.length; i += 2) p.line(c[i]!, c[i + 1]!, c[i + 2]!, c[i + 3]!, v);
    const g = dim('#d8b04c', f), gl = dim('#ffe9a0', f);
    for (let y = 4; y < 33; y++) for (let x = 8; x < 40; x++) if (!field(x, y) && slab(x, y) && (field(x + 1, y) || field(x - 1, y) || field(x, y + 1) || field(x, y - 1))) p.px(x, y, (x + y) % 7 === 0 ? gl : g);
    for (const x of [2, 40]) { p.rect(x + 1, 33, 5, 2, s.l); p.rect(x, 35, 7, 1, g); p.px(x + 2, 35, gl); }
  },
};

function paintLight(p: Pix, id: SpellId, f: number): void {
  const [d, m, l] = SPELL_INK[id], { cells } = signOfSpell(id);
  const col = (x: number): readonly [string, string, string] => (id === 'echo' && x > 13 ? ['#2f4a9a', '#6f8fe8', '#dbe6ff'] : [d, m, l]);
  if (f === REST) {
    // What stays, for good: its colour at the bottom of the cut, dull, with a paler grain here and there. It shines no more.
    for (const { x, y } of cells) { const [cd, cm] = col(x); p.px(SIGN.x + x, SIGN.y + y, mix(mix(cd, cm, hash(x, y, 7) < 0.14 ? 0.75 : 0.35), '#2a2834', 0.3)); }
    return;
  }
  const full = f > FILL, up = f / FILL, b = full ? [0, 1, 2, 1][f - FILL - 1]! : 0;
  const glow = new Pix(p.w, p.h), sign = signOfSpell(id);
  for (const { x, y, at } of cells) {
    if (at > up) continue;
    const X = SIGN.x + x, Y = SIGN.y + y, edge = !sign.has(x, y - 1) || !sign.has(x - 1, y), [cd, cm, cl] = col(x);
    p.px(X, Y, !full && up - at < 0.09 ? '#ffffff' : full && b === 2 ? (edge ? cm : cl) : edge ? mix(cd, cm, b * 0.4 + 0.3) : b ? mix(cm, cl, 0.55) : mix(cm, cl, 0.3));
    // Light on the stone beside it.
    for (const [dx, dy, a] of [[1, 0, '66'], [-1, 0, '66'], [0, 1, '66'], [0, -1, '66'], [2, 0, '30'], [-2, 0, '30'], [0, 2, '30'], [0, -2, '30']] as const) {
      if (a === '30' && b === 0 && full) continue;
      const have = glow.get(X + dx, Y + dy);
      if (!have || have.slice(7) < a) glow.px(X + dx, Y + dy, cm + a);
    }
  }
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!p.get(x, y) && glow.get(x, y)) p.px(x, y, glow.get(x, y));
}

for (const id of Object.keys(STONE) as SpellId[]) {
  OBJECTS[`tablet:${id}`] = { w: TABLET_W, h: TABLET_H, frames: 3, paint: (p, f) => paintStone(p, id, f) };
  OBJECTS[`tabletlight:${id}`] = { w: TABLET_W, h: TABLET_H, frames: REST + 1, paint: (p, f) => paintLight(p, id, f) };
}
