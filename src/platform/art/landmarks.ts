// One big thing to a screen, so that no two screens of a country can be taken
// for each other. Each picture is painted whole and cut into tiles
// `<name>_<column><row>` (sizes in src/core/tileset.ts, LANDMARKS).

import { LANDMARKS } from '../../core/tileset';
import { hash, mix, Pix } from './draw';
import { LEAF, limb, lump, OAK, piece, planks, TIMBER, type Tone } from './south';
import { TILE_PAINTERS as T } from './tiles';

const SAND: Tone = { deep: '#6c4233', dark: '#8d5c3c', base: '#b98350', light: '#d9a96c', hi: '#f3d49c' };
const BONE: Tone = { deep: '#8d7860', dark: '#b9a486', base: '#e2d3b4', light: '#f5ebd2', hi: '#ffffff' };
const COAL: Tone = { deep: '#17141b', dark: '#29242f', base: '#3f3846', light: '#5d5466', hi: '#857a8c' };
const IRON: Tone = { deep: '#231f2b', dark: '#3a3542', base: '#5a5361', light: '#837a86', hi: '#b3aab0' };
const MARBLE: Tone = { deep: '#6f6590', dark: '#a298bd', base: '#d5cfe0', light: '#ece7f4', hi: '#ffffff' };
const HOT = ['#a8432a', '#e4762e', '#ffd27a'] as const;
const ring = (p: Pix, cx: number, cy: number, rx: number, ry: number, c: string, from = 0, to = 1): void => {
  for (let k = Math.floor(from * 160); k < to * 160; k++) p.px(cx + Math.cos((k / 160) * 6.283) * rx, cy + Math.sin((k / 160) * 6.283) * ry, c);
};
/** Drifted sand over the foot of something: a soft uneven line, lit on top. */
const drift = (p: Pix, y0: number, amp: number, seed: number, x0 = 0, x1 = p.w): void => {
  for (let x = x0; x < x1; x++) {
    const y = Math.round(y0 + Math.sin(x * 0.17 + seed) * amp + Math.sin(x * 0.41 + seed * 2) * amp * 0.4);
    for (let j = y; j < p.h; j++) p.px(x, j, j === y ? '#f3d49c' : j < y + 3 ? '#e6be80' : '#dcae6a');
  }
};

/** Whatever stands in lava: cut off along the surface, with a hot line where it goes under. */
const sink = (p: Pix, y0: number, f: number): void => {
  for (let x = 0; x < p.w; x++) {
    const y = Math.round(y0 + Math.sin(x * 0.35 + f * 0.8) * 1.4);
    const wet = p.get(x, y) !== null;
    for (let j = y; j < p.h; j++) p.d[j * p.w + x] = null;
    if (wet) { p.px(x, y, HOT[2]); p.px(x, y - 1, HOT[1]); if (p.get(x, y - 2) !== null) p.px(x, y - 2, HOT[0]); }
  }
};

const PAINT: Record<string, (p: Pix, f: number) => void> = {
  /** 3 x 3. A giant's face cut into the red rock, asleep, sand on its lips. */
  sleeper(p) {
    piece(p, (q) => {
      q.poly([4, 14, 10, 4, 24, 1, 38, 4, 44, 14, 43, 34, 36, 45, 12, 45, 5, 34], SAND.base);
      q.map((x, y) => (hash(x >> 2, y >> 1, 201) < 0.12 ? mix(SAND.base, SAND.dark, 0.35) : x < 12 && y < 34 ? mix(SAND.base, SAND.light, 0.7) : x > 36 ? SAND.dark : undefined));
      // a band round the brow
      for (let x = 6; x < 43; x++) { q.rect(x, 9, 1, 5, x % 6 < 3 ? SAND.dark : '#4f8f8a'); q.px(x, 8, SAND.hi); q.px(x, 14, SAND.deep); }
      q.ball(24, 11, 3.4, 3.4, '#5fb0a8', '#33655f', '#a9dcd2');
    });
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
    drift(p, 43, 1.6, 2);
  },
  /** 3 x 4. The skull of something as long as the gully, still held by the rock it died in. */
  wyrm(p) {
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const y = 3 + i * 6;
      piece(p, (q) => limb(q, [24 + s * 3, y, 24 + s * (12 + i * 1.6), y + 2, 24 + s * (17 + i), y + 10], 2.4, 1, BONE), BONE.deep);
    }
    for (let i = 0; i < 5; i++) piece(p, (q) => lump(q, 24, 3 + i * 5.4, 4.4, 3.4, BONE, i), BONE.deep);
    piece(p, (q) => {
      q.poly([10, 30, 16, 24, 32, 24, 38, 30, 36, 42, 31, 47, 29, 59, 19, 59, 17, 47, 12, 42], BONE.base);
      q.map((x, y) => (x < 17 ? BONE.light : x > 32 ? BONE.dark : y < 28 ? BONE.hi : hash(x >> 1, y >> 1, 211) < 0.1 ? BONE.dark : undefined));
      q.rect(22, 30, 4, 26, BONE.light); q.rect(23, 30, 1, 26, BONE.hi);
    });
    for (const s of [-1, 1]) {
      const X = 24 + s * 8;
      p.ell(X - 0.5, 36, 3.6, 4.4, '#1f1a24'); p.ell(X - 0.5, 37.5, 2, 2, '#3a2a30');
      p.rect(24 + s * 3 - (s < 0 ? 1 : 0), 53, 2, 3, '#3a2a30');
      piece(p, (q) => limb(q, [24 + s * 13, 28, 24 + s * 20, 22, 24 + s * 21, 14], 2.6, 0.7, BONE));
      for (let i = 0; i < 4; i++) p.poly([24 + s * (7 + (i < 2 ? 1 : 0) - i) - 1, 48 + i * 3, 24 + s * (7 + (i < 2 ? 1 : 0) - i) + 1, 48 + i * 3, 24 + s * (9 - i), 53 + i * 3], BONE.hi);
    }
    p.line(19, 26, 21, 31, BONE.deep); p.line(21, 31, 19, 34, BONE.deep);
    drift(p, 58, 1.2, 5, 6, 42);
  },
  /** 3 x 2. An ore wagon the dune has half swallowed: one great wheel, a torn cover on bent hoops. */
  wagon(p) {
    piece(p, (q) => planks(q, [3, 13, 38, 7, 42, 22, 6, 28], OAK, -0.17, 5, 7));
    for (const x of [8, 19, 30]) piece(p, (q) => { for (let k = 0; k <= 26; k++) { const t = Math.PI * (k / 26); q.rect(x + 4 - Math.cos(t) * 5, 12 - x * 0.17 - Math.sin(t) * 10, 2, 2, IRON.light); } });
    piece(p, (q) => { q.poly([10, 3, 24, 0, 25, 9, 20, 7, 18, 12, 13, 8, 11, 13], '#cdbb98'); q.map((x, y) => ((x + y) % 7 === 0 ? '#a8957a' : y < 3 ? '#efe2c4' : undefined)); });
    piece(p, (q) => {
      for (const r of [10.5, 9.6, 8.8]) ring(q, 34, 20, r, r, r > 10 ? IRON.light : OAK.base);
      for (let i = 0; i < 4; i++) { const a = i * 0.785 + 0.3; q.line(34 - Math.cos(a) * 9, 20 - Math.sin(a) * 9, 34 + Math.cos(a) * 9, 20 + Math.sin(a) * 9, OAK.light); }
      q.ball(34, 20, 2.6, 2.6, IRON.base, IRON.deep, IRON.hi);
    });
    piece(p, (q) => limb(q, [3, 24, -2, 27], 1.4, 1, OAK));
    for (const [x, y] of [[21, 25], [26, 27], [15, 28]] as const) piece(p, (q) => lump(q, x, y, 2.6, 2.2, { ...IRON, light: '#c98f4e', hi: '#ffd27a' }, x));
    drift(p, 27, 1.8, 1);
  },
  /** 3 x 3. Lava that came over the cliff and stopped: ropes of black stone, still red in the cracks. */
  lavafall(p, f) {
    const wide = (y: number): number => (y < 8 ? 12 : y < 30 ? 12 + Math.sin(y * 0.3) * 1.5 : 13 + (y - 30) * 0.55);
    for (let y = 0; y < 47; y++) for (let x = 0; x < 48; x++) {
      const w = wide(y) + Math.sin(y * 0.9) * 0.7, u = (x - 23.5) / w;
      if (Math.abs(u) > 1) continue;
      const strand = Math.sin(u * 9 + Math.sin(y * 0.16) * 1.1), roll = Math.sin(y * 0.55 + Math.abs(u) * 4 + Math.floor(u * 3));
      const seam = strand < -0.86 && Math.sin(y * 0.33 + u * 5) > -0.35;
      p.px(x, y, seam ? HOT[Math.min(2, Math.floor((1 + Math.sin(y * 0.5 + f * 1.6)) * 1.5))]! : Math.abs(u) > 0.93 ? COAL.deep : strand > 0.75 ? (roll > 0.5 ? COAL.hi : COAL.light) : strand > 0 ? COAL.base : COAL.dark);
    }
    for (const [x, y, rx, ry, k] of [[10, 41, 7, 5, 1], [37, 41, 8, 5, 2], [23, 43, 8, 4.4, 3]] as const) piece(p, (q) => { lump(q, x, y, rx, ry, COAL, k); ring(q, x, y + 1, rx * 0.6, ry * 0.5, COAL.hi, 0.5, 1); ring(q, x, y + 1, rx * 0.8, ry * 0.75, HOT[f % 2 ? 1 : 0], 0.05, 0.4); }, COAL.deep);
  },
  /** 4 x 2. Three carts of the ore line that ran out of rail, burnt black and going down in the crust. */
  burnttrain(p, f) {
    [[1, 5, 0.12], [22, 8, -0.1], [43, 13, 0.3]].forEach(([x, y, s], i) => {
      const X = x!, Y = y!, S = s!;
      piece(p, (q) => {
        q.poly([X, Y, X + 18, Y + 18 * S, X + 16, Y + 13 + 16 * S, X + 2, Y + 13 + 2 * S], COAL.base);
        for (let k = 0; k < 18; k++) { q.rect(X + k, Y + k * S - 1, 1, 2, IRON.light); q.px(X + k, Y + k * S + 1, COAL.deep); }
        q.map((a, b) => (hash(a >> 1, b >> 1, 221 + i) < 0.12 ? '#7a4a38' : a < X + 4 ? COAL.light : undefined));
        for (const k of [4, 9, 14]) q.line(X + k, Y + 2 + k * S, X + k, Y + 11 + k * S, COAL.deep);
      });
      if (i < 2) p.line(X + 18, Y + 9 + 18 * S, X + 23, Y + 11, IRON.hi);
      for (const k of [4, 13]) piece(p, (q) => { q.ell(X + k + 0.5, Y + 14 + k * S, 3, 3, IRON.dark); q.px(X + k, Y + 14 + k * S, IRON.hi); });
      // coals that never went out
      for (let k = 0; k < 6; k++) p.px(X + 3 + k * 2, Y + 1 + k * 2 * S - (k % 2), HOT[(k + f + i) % 3]!);
    });
    sink(p, 25, f);
  },
  /** 4 x 2. A hand of cooled stone, as long as three men, that got hold of the step and no further. */
  gianthand(p, f) {
    const G = COAL, L: Tone = { deep: '#231f2b', dark: '#3b3441', base: '#5b5262', light: '#80758a', hi: '#aaa0b0' };
    piece(p, (q) => { limb(q, [30, 34, 31, 22], 11, 12, L); });
    for (const [x, x1, r, y] of [[17, 12, 4, 4], [26, 24, 4.4, 1.5], [35, 36, 4.3, 2.5], [43, 47, 3.7, 6]] as const) piece(p, (q) => limb(q, [x, 20, (x + x1) / 2, y + 7, x1, y + 5, x1, y + 11], r, r * 0.75, L));
    piece(p, (q) => limb(q, [21, 27, 11, 24, 7, 17], 4.4, 3, L));
    // broken nails, cracked knuckles, heat in the cracks
    for (const [x, y] of [[12, 12], [24, 9], [36, 10], [47, 14], [7, 17]] as const) { p.rect(x - 2, y, 4, 3, G.hi); p.rect(x - 2, y + 2, 4, 1, G.dark); }
    for (const pts of [[22, 18, 26, 22, 24, 27], [35, 17, 33, 22, 38, 26], [29, 21, 30, 28, 28, 31]]) for (let i = 2; i < pts.length; i += 2) p.line(pts[i - 2]!, pts[i - 1]!, pts[i]!, pts[i + 1]!, HOT[(i / 2 + f) % 3]!);
    sink(p, 28, f);
  },
  /** 6 x 1. A rope over the brook with a basket on it: whoever lived here sent his bread across. */
  ropeferry(p, f) {
    for (const x of [8, 88]) piece(p, (q) => { limb(q, [x, 15, x, 2], 2.2, 2, TIMBER); q.rect(x - 3, 3, 7, 2, TIMBER.light); });
    const y = (x: number): number => 4 + 5 * Math.sin(((x - 8) / 80) * Math.PI);
    for (let x = 9; x < 88; x++) { p.px(x, y(x), '#e8d6ae'); p.px(x, y(x) + 1, '#7c6345'); }
    const bx = 44 + (f ? 1 : 0);
    piece(p, (q) => { q.poly([bx - 6, 11, bx + 6, 11, bx + 4, 16, bx - 4, 16], '#b58a5a'); for (let i = -5; i < 6; i += 2) q.px(bx + i, 13, '#6b4a2f'); q.rect(bx - 6, 10, 13, 1, '#d9b484'); q.ell(bx - 2, 9, 2, 1.6, '#e6b45e'); q.ell(bx + 2, 9, 2.2, 1.8, '#c4493e'); });
    p.line(bx - 6, 10, bx, 8, '#7c6345'); p.line(bx + 6, 10, bx, 8, '#7c6345');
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
    p.poly([18, 13, 26, 16, 24, 26, 19, 23], '#fff1b0'); p.poly([20, 15, 25, 17, 23, 24, 20, 22], f ? '#ffffff' : '#fffbe0'); p.line(18, 13, 19, 23, '#a8432a'); p.line(26, 16, 24, 26, '#a8432a');
    piece(p, (q) => { limb(q, [15, 8, 13, 3, 6, 1], 2, 1, OAK); q.poly([15, 7, 24, 2, 27, 5, 21, 8], LEAF.base); q.line(16, 7, 25, 4, LEAF.light); });
    // moths
    for (const [x, y] of f ? [[28, 9], [3, 12], [29, 21]] as const : [[27, 11], [4, 9], [30, 19]] as const) { p.px(x, y, '#fffbe6'); p.px(x - 1, y - 1, '#d9cdb4'); p.px(x + 1, y - 1, '#d9cdb4'); }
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
    for (const [x, y] of [[4, 24], [43, 23], [15, 27]] as const) { p.rect(x - 2, y, 5, 3, '#6f9f52'); p.px(x, y - 1, '#98c264'); }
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
