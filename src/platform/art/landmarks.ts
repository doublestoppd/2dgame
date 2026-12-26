// One big thing to a screen, so that no two screens of a country can be taken
// for each other. Each picture is painted whole and cut into tiles
// `<name>_<column><row>` (sizes in src/core/tileset.ts, LANDMARKS).

import { LANDMARKS } from '../../core/tileset';
import { hash, mix, Pix } from './draw';
import { LEAF, limb, lump, OAK, piece, planks, TIMBER, type Tone } from './south';
import { TILE_PAINTERS as T } from './tiles';

const SAND: Tone = { deep: '#6c4233', dark: '#8d5c3c', base: '#b98350', light: '#d9a96c', hi: '#f3d49c' };
const IRON: Tone = { deep: '#231f2b', dark: '#3a3542', base: '#5a5361', light: '#837a86', hi: '#b3aab0' };
const MARBLE: Tone = { deep: '#6f6590', dark: '#a298bd', base: '#d5cfe0', light: '#ece7f4', hi: '#ffffff' };
const ring = (p: Pix, cx: number, cy: number, rx: number, ry: number, c: string, from = 0, to = 1): void => {
  for (let k = Math.floor(from * 160); k < to * 160; k++) p.px(cx + Math.cos((k / 160) * 6.283) * rx, cy + Math.sin((k / 160) * 6.283) * ry, c);
};
/** Drifted sand over the foot of something: a soft uneven line, lit on top. */
const drift = (p: Pix, y0: number, amp: number, seed: number, x0 = 0, x1 = p.w): void => {
  for (let x = x0; x < x1; x++) {
    // (it runs out to nothing at both ends and has no straight foot)
    const u = Math.abs((x + 0.5 - (x0 + x1) / 2) / ((x1 - x0) / 2)), end = Math.max(0, u - 0.7) / 0.3;
    const y = Math.round(y0 + Math.sin(x * 0.17 + seed) * amp + Math.sin(x * 0.41 + seed * 2) * amp * 0.4 + end * end * 3);
    const low = p.h - 1 - Math.round(end * end * 2.4 + (Math.sin(x * 0.3 + seed) + 1) * 0.7);
    for (let j = y; j <= low; j++) p.px(x, j, j === y ? '#f1d69b' : j < y + 3 ? '#e6be80' : '#dbad68');
    for (let j = low + 1; j < p.h; j++) p.px(x, j, null);
  }
};

const PAINT: Record<string, (p: Pix, f: number) => void> = {
  /** 3 x 3. A giant's face cut into the red rock, asleep, sand on its lips. */
  sleeper(sheet) {
    // (He lies four pixels deep in the sand; the rock has weathered, so his rim is soft.)
    const p = new Pix(48, 48);
    piece(p, (q) => {
      q.poly([4, 14, 10, 4, 24, 1, 38, 4, 44, 14, 43, 34, 36, 45, 12, 45, 5, 34], SAND.base);
      q.map((x, y) => (hash(x >> 2, y >> 1, 201) < 0.12 ? mix(SAND.base, SAND.dark, 0.35) : x < 12 && y < 34 ? mix(SAND.base, SAND.light, 0.7) : x > 36 ? SAND.dark : undefined));
      // a band round the brow
      for (let x = 6; x < 43; x++) { q.rect(x, 9, 1, 5, x % 6 < 3 ? SAND.dark : '#4f8f8a'); q.px(x, 8, SAND.hi); q.px(x, 14, SAND.deep); }
      q.ball(24, 11, 3.4, 3.4, '#5fb0a8', '#33655f', '#a9dcd2');
    }, '#51302a');
    for (const s of [0, 1]) {
      const X = (x: number): number => (s ? 47 - x : x);
      // brow, closed lid, lashes
      for (let i = 0; i < 13; i++) { p.rect(X(8 + i), 18 + Math.round(((i - 7) / 5) ** 2), 1, 2, SAND.deep); p.px(X(8 + i), 17 + Math.round(((i - 7) / 5) ** 2), SAND.hi); }
      for (let i = 0; i < 11; i++) { const y = 23 + Math.round(3 * Math.sin((i / 10) * Math.PI)); p.rect(X(9 + i), 22, 1, y - 21, SAND.light); p.px(X(9 + i), y, SAND.deep); if (i % 3 === 1) p.px(X(9 + i), y + 1, SAND.deep); }
    }
    // nose and mouth
    p.poly([22, 18, 26, 18, 29, 31, 19, 31], SAND.light); p.rect(26, 19, 2, 11, SAND.dark); p.rect(19, 31, 10, 1, SAND.deep); p.rect(20, 32, 2, 1, SAND.deep); p.rect(26, 32, 2, 1, SAND.deep); p.rect(22, 19, 1, 10, SAND.hi);
    p.rect(15, 36, 18, 2, SAND.dark); p.rect(16, 38, 16, 1, SAND.deep); p.rect(17, 39, 14, 2, SAND.light); p.px(14, 35, SAND.deep); p.px(33, 35, SAND.deep);
    p.line(34, 14, 31, 21, SAND.deep); p.line(31, 21, 34, 28, SAND.deep); p.px(35, 29, SAND.deep);
    for (let y = 0; y < 44; y++) for (let x = 0; x < 48; x++) { const c = p.get(x, y); if (c !== null) sheet.px(x, y + 4, c); }
    // sand banked against his cheeks, higher in the west where the wind comes from, lying on his lip, running out on both sides
    for (let x = 0; x < 48; x++) {
      const top = Math.round(48 - 8.5 * Math.exp(-(((x - 11) / 9) ** 2)) - 5.5 * Math.exp(-(((x - 36) / 9) ** 2)) + 0.7 * Math.sin(x * 0.55));
      for (let y = top; y < 48; y++) sheet.px(x, y, y === top && x > 2 && x < 45 ? '#f3d49c' : y < top + 3 && x < 40 ? '#e6be80' : '#dbad68');
    }
  },
  /** 3 x 2. An ore wagon the dune has half swallowed: one great wheel, a torn cover on bent hoops. */
  wagon(p) {
    piece(p, (q) => planks(q, [3, 13, 38, 7, 42, 22, 6, 28], OAK, -0.17, 5, 7));
    for (const x of [8, 19, 30]) piece(p, (q) => { for (let k = 0; k <= 26; k++) { const t = Math.PI * (k / 26); q.rect(x + 4 - Math.cos(t) * 5, 13 - x * 0.17 - Math.sin(t) * (10 - x * 0.17), 2, 2, Math.cos(t) > 0.4 || t < 0.6 ? IRON.light : IRON.hi); } });
    piece(p, (q) => { q.poly([9, 5, 12, 3, 23, 3, 26, 5, 25, 11, 20, 8, 18, 13, 13, 9, 11, 14], '#cdbb98'); q.map((x, y) => ((x + y) % 7 === 0 ? '#a8957a' : y < 5 ? '#efe2c4' : undefined)); });
    piece(p, (q) => {
      for (const r of [10.5, 9.6, 8.8]) ring(q, 34, 20, r, r, r > 10 ? IRON.light : OAK.base);
      for (let i = 0; i < 4; i++) { const a = i * 0.785 + 0.3; q.line(34 - Math.cos(a) * 9, 20 - Math.sin(a) * 9, 34 + Math.cos(a) * 9, 20 + Math.sin(a) * 9, OAK.light); }
      q.ball(34, 20, 2.6, 2.6, IRON.base, IRON.deep, IRON.hi);
    });
    piece(p, (q) => limb(q, [3, 24, -2, 27], 1.4, 1, OAK));
    for (const [x, y] of [[21, 25], [26, 27], [15, 28]] as const) piece(p, (q) => lump(q, x, y, 2.6, 2.2, { ...IRON, light: '#c98f4e', hi: '#ffd27a' }, x));
    drift(p, 27, 1.8, 1);
  },
  /** 6 x 1. A rope over the brook with a basket on it: whoever lived here sent his bread across. */
  ropeferry(p, f) {
    const y = (x: number): number => 2 + 2.4 * Math.sin(((x - 8) / 80) * Math.PI);
    for (let x = 9; x < 88; x++) { p.px(x, y(x), '#e8d6ae'); p.px(x, y(x) + 1, '#7c6345'); }
    for (const x of [8, 88]) piece(p, (q) => { limb(q, [x, 15, x, 1], 2.2, 2, TIMBER); q.rect(x - 3, 1, 7, 2, TIMBER.light); q.rect(x - 2, 4, 5, 1, '#e8d6ae'); });
    // the basket hangs below the rope from a block, on two cords
    const bx = 45 + (f ? 1 : 0);
    p.ell(bx + 1, 15, 6, 1, '#1b34505c');
    p.line(bx, 6, bx - 5, 10, '#d9c697'); p.line(bx, 6, bx + 5, 10, '#7c6345');
    piece(p, (q) => { q.rect(bx - 1, 3, 3, 3, '#8f6a42'); q.px(bx, 4, '#2b1d15'); });
    piece(p, (q) => { q.poly([bx - 5, 10, bx + 6, 10, bx + 4, 15, bx - 3, 15], '#b58a5a'); q.ell(bx - 1.5, 9.4, 2, 1.4, '#e6b45e'); q.ell(bx + 2, 9.4, 2, 1.4, '#c4493e'); q.rect(bx - 5, 10, 11, 1, '#e2c48c'); for (let i = -4; i < 5; i += 2) { q.px(bx + i, 12, '#7c5634'); q.px(bx + i + 1, 13, '#7c5634'); } });
  },
  /** 2 x 2. An acorn as big as a shed, with a window in it and a stove pipe. Nobody is in. */
  acorn(p, f) {
    const NUT: Tone = { deep: '#5c3a22', dark: '#8a5730', base: '#bb7c42', light: '#dda35e', hi: '#ffd89a' };
    p.ell(16, 30, 13, 2, '#1f1a2460');
    piece(p, (q) => { q.rect(22, 0, 4, 8, '#5e5c6a'); q.rect(21, 0, 6, 2, '#8f98a0'); });
    piece(p, (q) => { lump(q, 16, 18, 12.5, 12.5, NUT, 4); q.px(16, 31, NUT.deep); q.map((_x, y) => (y < 13 ? null : undefined)); });
    piece(p, (q) => { for (let y = 3; y < 14; y++) for (let x = 1; x < 31; x++) { const u = (x - 15.5) / 14.5, v = (y - 13) / 10; if (u * u + v * v > 1) continue; const s = (x + (y >> 1) % 2 * 2) % 4; q.px(x, y, y % 2 && s < 2 ? '#a9a06a' : s === 3 ? '#5d5a3c' : u < -0.3 ? '#94905e' : '#7c784c'); } q.rect(14, 1, 3, 3, '#5d5a3c'); });
    piece(p, (q) => { q.rect(7, 17, 7, 7, '#e8d6ae'); q.rect(8, 18, 5, 5, f ? '#ffd27a' : '#f1b95e'); q.rect(10, 18, 1, 5, '#8f6a42'); q.rect(8, 20, 5, 1, '#8f6a42'); });
    piece(p, (q) => { q.rect(18, 19, 6, 11, '#6f9f52'); q.ell(20.5, 19, 2.9, 2.6, '#6f9f52'); q.rect(18, 20, 1, 10, '#98c264'); q.px(22, 24, '#ffe9a8'); });
    p.rect(26, 27, 4, 2, '#8cc070'); p.rect(2, 28, 4, 2, '#8cc070');
  },
  /** 2 x 2. A lamp fruit that grew too big for its branch. It lies there split and goes on shining. */
  greatfruit(p, f) {
    p.ell(16, 29, 14, 3, '#ffd27a40');
    piece(p, (q) => {
      lump(q, 16, 18, 13, 11.5, { deep: '#a8432a', dark: '#d2702f', base: '#f1a64e', light: '#ffd27a', hi: '#fff1b0' }, 3);
      for (const k of [-0.72, -0.36, 0, 0.36, 0.72]) for (let y = 7; y < 30; y++) { const d = Math.sqrt(Math.max(0, 1 - ((y - 18) / 11.5) ** 2)); q.px(16 + k * 13 * d, y, '#d2702f'); }
    }, '#6b3324');
    // the split: thick rind bent outwards, the light inside, a few seeds in it
    piece(p, (q) => { q.poly([18, 13, 23, 12, 27, 17, 26, 24, 21, 26, 17, 21], '#f8c868'); q.map((x, y) => (x + y > 46 ? '#d2702f' : undefined)); }, '#8a3a22');
    p.poly([19, 14, 23, 14, 25, 18, 24, 23, 21, 24, 19, 20], '#f1a64e'); p.poly([20, 15, 23, 15, 24, 18, 23, 22, 21, 22, 20, 19], f ? '#fffbe0' : '#fff1b0');
    for (const [x, y] of [[21, 20], [23, 19], [22, 17]] as const) p.px(x, y, '#c98a3c');
    piece(p, (q) => { limb(q, [15, 8, 14, 5, 11, 3], 2, 1.3, OAK); q.poly([15, 7, 22, 3, 26, 5, 21, 8], LEAF.base); q.line(16, 7, 24, 5, LEAF.light); });
  },
  /** 3 x 2. The stump of the oldest oak of the wood, with an axe left in it: whoever swung it stopped here. */
  greatstump(p) {
    piece(p, (q) => {
      q.poly([4, 12, 44, 12, 46, 25, 47, 31, 38, 28, 30, 31, 21, 28, 12, 31, 8, 28, 1, 31, 3, 22], OAK.dark);
      q.map((x, y) => (x % 7 === (y >> 3) % 2 ? OAK.deep : x < 12 ? OAK.base : x % 7 === 3 ? mix(OAK.dark, OAK.base, 0.6) : undefined));
    });
    piece(p, (q) => {
      q.ell(24, 11, 21, 8.5, '#dcb985');
      for (const [r, c] of [[1, '#8f6a42'], [0.9, '#ecd0a4'], [0.74, '#b98f5c'], [0.6, '#c8a06c'], [0.45, '#b98f5c'], [0.3, '#c8a06c'], [0.15, '#a8824f']] as const) ring(q, 23.5, 10.5, 21 * r, 8.5 * r, c);
      q.line(24, 11, 40, 14, '#8f6a42');
    });
    // moss creeps up the bark from the roots, in tongues, lighter along its upper rim
    for (const [cx, n, base] of [[5, 4, 29], [17, 5, 28], [42, 5, 29]] as const) for (let x = cx - n; x <= cx + n; x++) {
      const h = Math.round((1 - Math.abs(x - cx) / (n + 1)) * 5 + hash(x, cx, 231) * 3);
      for (let j = 0; j < h; j++) if (p.get(x, base - j) !== null && hash(x >> 1, j >> 1, 232) > 0.18) p.px(x, base - j, j > h - 2 ? '#98c264' : x % 3 === 0 ? '#4f8048' : '#6f9f52');
    }
    piece(p, (q) => { limb(q, [18, 9, 32, 0], 1.2, 1.2, OAK); q.poly([13, 5, 20, 7, 18, 13, 13, 12], '#b8b2a2'); q.line(13, 5, 13, 12, '#ffffff'); });
    p.rect(12, 12, 7, 1, '#8f6a42');
  },
  /** 3 x 5. A flight of white steps with a door at the top of it, and nothing behind the door. */
  skydoor(p, f) {
    // the steps: broad at the foot, narrower toward the top, each with a lit tread and a dark riser
    for (let i = 0; i < 12; i++) {
      const y = 76 - i * 4, w = 24 - i * 0.55, x = 24 - w;
      p.rect(x, y, w * 2, 4, MARBLE.base); p.rect(x, y, w * 2, 2, MARBLE.light); p.rect(x, y, w * 2, 1, MARBLE.hi); p.rect(x, y + 3, w * 2, 1, MARBLE.deep);
      p.rect(x + w * 2 - 2, y, 2, 4, MARBLE.dark); p.rect(x, y, 1, 4, MARBLE.deep); p.rect(x + w * 2 - 1, y, 1, 4, MARBLE.deep);
      if (hash(i, 1, 241) < 0.5) { const c = x + 4 + hash(i, 2, 241) * (w * 2 - 10); p.rect(c, y + 1, 3, 1, MARBLE.dark); }
    }
    // the landing
    p.rect(6, 24, 36, 8, MARBLE.base); p.rect(6, 24, 36, 1, MARBLE.hi); p.rect(6, 31, 36, 1, MARBLE.deep); p.rect(6, 24, 1, 8, MARBLE.deep); p.rect(41, 24, 1, 8, MARBLE.deep); p.rect(18, 27, 9, 1, MARBLE.dark);
    // the door: a frame with another night in it, a little ajar
    piece(p, (q) => {
      q.rect(8, 7, 32, 18, MARBLE.base); q.ell(23.5, 9, 16, 9, MARBLE.base);
      q.map((x, y) => (x < 11 || y < 3 ? MARBLE.hi : x > 36 ? MARBLE.dark : undefined));
      q.rect(14, 10, 20, 15, '#241a3e'); q.ell(23.5, 11, 10, 7, '#241a3e');
    }, '#4a4270');
    for (let y = 5; y < 25; y++) for (let x = 14; x < 34; x++) if (p.get(x, y) === '#241a3e') { const h = hash(x, y, 243); if (h < 0.05) p.px(x, y, (x + y + f) % 3 ? '#e060be' : '#ffffff'); else if ((x * 0.6 + y) % 9 < 2.5) p.px(x, y, '#3f2f6a'); }
    piece(p, (q) => { q.poly([14, 7, 20, 10, 20, 28, 14, 25], '#4fb0b4'); q.line(14, 7, 14, 25, '#a6ece6'); q.line(17, 12, 17, 22, '#33757c'); q.px(19, 18, '#ffe9a8'); }, '#1f3a46');
    p.ball(23.5, 1.5, 2, 2, '#e060be', '#8f3a80', '#ffc4ea');
  },
};

for (const [id, w, h] of LANDMARKS) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for the landmark "${id}"`);
  const made: Pix[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    T[`${id}_${x}${y}`] = (p, f) => {
      let whole = made[f];
      if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
    };
  }
}
