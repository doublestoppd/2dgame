// The big and the odd things of region 8: the causeway and what is left of
// it, the bird hide, the drowned church, the barrow, the peat bank; in the far
// north-east the torn roof, the last corner of the temple, the coil's frame.
// Large ones are painted whole and cut into tiles <name>_<column><row>
// (sizes in src/core/tileset.ts, MARSH_PICTURES). Those that stand in water
// bring their own waterline.

import { MARSH_PICTURES } from '../../core/tileset';
import { darken, hash, mix, Pix } from './draw';
import { ashlar, column, crack, PALE, rubble } from './fronts';
import { limb, OAK, piece, TIMBER, type Tone } from './south';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';
import { joinBy } from './tiles_buildings';
import { at } from './terrain';

const INK = '#1f1a24';
const ROAD: Tone = { deep: '#413f43', dark: '#6b6864', base: '#8d897f', light: '#aaa598', hi: '#cdc7b6' };
const CHURCH: Tone = { deep: '#4a4a4c', dark: '#77786f', base: '#a09f8e', light: '#c0bda6', hi: '#dfdac0' };
const SLATE: Tone = { deep: '#2c2a38', dark: '#454358', base: '#5d5b70', light: '#7b7a8e', hi: '#a1a0af' };
const STRAW: Tone = { deep: '#6b5530', dark: '#8a6d33', base: '#b2934b', light: '#d2b25e', hi: '#ecd68a' };
const REEDW: Tone = { deep: '#4a4630', dark: '#6e6a3a', base: '#94894c', light: '#b5a861', hi: '#d5c884' };
const PEAT: Tone = { deep: '#29221d', dark: '#3d3229', base: '#55463a', light: '#6e5c4a', hi: '#8f7b62' };
const TURF: Tone = { deep: '#4c6449', dark: '#5d7658', base: '#78916c', light: '#8fa67c', hi: '#adbf90' };
const BRONZE: Tone = { deep: '#5a3c1f', dark: '#80592a', base: '#b98a3c', light: '#d9ad58', hi: '#f5dc96' };
const FOAM = '#d8f0ee', WET = '#24445e';

/** Whatever stands in water at the row `line(x)`: cut off there, dark and damp above it, a broken bright thread along it and its dark image below. */
function wade(p: Pix, f: number, line: (x: number) => number, x0 = 0, x1 = p.w, fade: '' | 'w' | 'e' = ''): void {
  const wet: number[] = [];
  for (let x = x0; x < x1; x++) {
    const y = Math.round(line(x));
    const here = p.get(x, y) !== null;
    for (let j = y + 1; j < p.h; j++) p.px(x, j, null);
    if (!here) continue;
    wet.push(x);
    p.px(x, y, mix(p.get(x, y)!, WET, 0.6));
    for (const j of [1, 2]) { const c = p.get(x, y - j); if (c) p.px(x, y - j, mix(c, WET, j === 1 ? 0.38 : 0.2)); }
  }
  for (const x of wet) {
    const y = Math.round(line(x)), n = Math.sin(x * 0.7 + f * 1.5) + Math.sin(x * 0.27 + 1);
    p.px(x, y + 1, n > -0.5 ? FOAM : 'rgba(95,157,191,1)');
    // (`fade`: the end where the water turns shallow; the dark image runs out there)
    const deep = fade === 'e' ? (x1 - x) / 3.4 : fade === 'w' ? (x - x0) / 3.4 : 9;
    for (const j of [2, 3, 4]) if (j - 1 <= deep && p.get(x, y + j) === null) p.px(x, y + j, j === 4 ? 'rgba(29,58,84,0.25)' : 'rgba(29,58,84,0.47)');
  }
  // the thread runs a little past both ends
  for (const x of wet) for (const d of [-1, 1]) if (!wet.includes(x + d)) { const y = Math.round(line(x)); p.px(x + d, y + 1, FOAM); if (f % 2) p.px(x + d * 2, y + 1, 'rgba(169,220,218,1)'); p.px(x + d, y, 'rgba(169,220,218,0.56)'); }
}
/** Moss and grass on an upper edge. */
function green(p: Pix, list: readonly (readonly [x: number, y: number, w: number])[]): void {
  for (const [x, y, w] of list) for (let i = 0; i < w; i++) {
    const h = hash(x + i, y, 71), e = i === 0 || i === w - 1;
    p.px(x + i, y, e ? '#7f9450' : '#a7bd72');
    if (!e) p.px(x + i, y + 1, h < 0.5 ? '#7f9450' : '#5d7658');
    if (!e && h < 0.35) p.px(x + i, y - 1, '#a7bd72');
    if (!e && h > 0.7) p.px(x + i, y + 2, '#5d7658');
  }
}
/** Blades of reed at a foot in the water. */
function blades(p: Pix, x: number, y: number, list: readonly (readonly [dx: number, h: number, lean: number])[]): void {
  for (const [dx, h, lean] of list) {
    for (let i = 0; i < h; i++) { const X = Math.round(x + dx + lean * (i / h) ** 2); p.px(X, y - i, i > h * 0.7 ? '#a9c070' : i > h * 0.35 ? '#6f9550' : '#3f6246'); p.px(X + 1, y - i, i > h * 0.5 ? null : '#2c4a3c'); }
  }
}
/** The opening of an arch: a ring of wedge stones, the underside in the dark, water at the bottom. */
function archway(p: Pix, cx: number, top: number, foot: number, r: number, t: Tone): void {
  const spring = top + r;
  for (let y = top - 4; y <= foot; y++) for (let x = Math.floor(cx - r - 4); x <= cx + r + 4; x++) {
    const dx = x + 0.5 - cx, dy = Math.min(0, y + 0.5 - spring), d = Math.hypot(dx, dy);
    if (y >= spring && Math.abs(dx) > r) continue;
    if (d > r + 3.6) continue;
    if (d > r) {
      const a = Math.floor((Math.atan2(-dy, dx) / Math.PI) * 9), b = Math.floor((Math.atan2(-dy, dx + 1) / Math.PI) * 9);
      p.px(x, y, d > r + 2.8 ? mix(t.dark, t.deep, 0.5) : a !== b ? t.dark : d > r + 1.8 ? t.hi : dx < 0 ? t.light : mix(t.light, t.base, 0.6));
    } else {
      // from the left we see a little of the right inner wall
      const inner = r - dx, low = foot - y;
      p.px(x, y, inner < 1.6 ? mix(t.dark, INK, 0.25) : low < 3 ? '#355f80' : low < 5 ? '#2a4c68' : y < spring - r * 0.4 ? '#15202e' : '#1b2c3e');
    }
  }
}
/** The paving on top of a wall seen from above, with its lit kerb. */
function coping(p: Pix, x0: number, x1: number, y: (x: number) => number, h: number, t: Tone, seed: number): void {
  for (let x = x0; x < x1; x++) {
    const Y = Math.round(y(x)), n = Math.floor((x + hash(1, seed, 5) * 9) / 11), j = Math.floor((x + hash(1, seed, 5) * 9) % 11) === 10;
    for (let k = 0; k < h; k++) p.px(x, Y + k, k === 0 ? t.hi : j ? t.dark : hash(n, seed, 6) < 0.35 ? mix(t.light, t.base, 0.5) : t.light);
    p.px(x, Y + h, t.deep); const c = p.get(x, Y + h + 1); if (c) p.px(x, Y + h + 1, mix(c, t.deep, 0.45));
  }
}
/** Slates in rows along a slope: `at(x, y)` gives [along, down] in pixels from the ridge, or null outside. */
function slates(p: Pix, at: (x: number, y: number) => readonly [number, number] | null, t: Tone, seed: number, holes = 0, round = false): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const q = at(x, y);
    if (!q) continue;
    const row = Math.floor(q[1] / 4), k = Math.floor(q[1]) - row * 4, off = (row % 2) * 3 + Math.floor(hash(row, 3, seed) * 2), n = Math.floor((q[0] + off) / 6), i = Math.floor(q[0] + off) - n * 6, tone = hash(n, row, seed);
    if (tone < holes) { p.px(x, y, k === 0 ? INK : i === 2 ? OAK.dark : '#1b1a26'); continue; }
    if (round) { p.px(x, y, (k === 3 && (i < 2 || i > 4)) || (k === 2 && (i === 0 || i === 5)) ? t.dark : k === 0 ? mix(t.base, t.dark, 0.35) : i === 0 ? t.base : i < 3 && k < 3 ? (tone > 0.6 ? t.hi : t.light) : k === 3 ? t.base : tone < 0.25 ? t.base : t.light); continue; }
    p.px(x, y, k === 3 ? t.deep : i === 5 ? t.dark : k === 0 ? (tone > 0.5 ? t.hi : t.light) : tone < 0.3 ? mix(t.base, t.dark, 0.5) : tone > 0.8 ? t.light : t.base);
  }
}
/** Leaves an uneven bite where a wall has come down: everything above `y(x)` goes, the broken edge catches the light. */
function broken(p: Pix, x0: number, x1: number, y: (x: number) => number, t: Tone): void {
  for (let x = x0; x < x1; x++) {
    const s = Math.floor(x / 4), Y = Math.round(y(s * 4 + 2) + (hash(s, x0, 9) - 0.5) * 4);
    for (let j = 0; j < Y; j++) p.px(x, j, null);
    if (p.get(x, Y) !== null) { p.px(x, Y, t.hi); if (p.get(x, Y + 1) !== null) p.px(x, Y + 1, t.light); }
  }
}
/** One of four steps going down from the road into the wash, each darker than the one above. */
function flight(p: Pix, x: number, i: number): void {
  const y = i * 4;
  p.rect(x, y, 16, 2, mix(ROAD.hi, ROAD.base, i * 0.2)); p.rect(x, y, 16, 1, mix('#e2dccb', ROAD.light, i * 0.3)); p.rect(x, y + 2, 16, 2, mix(ROAD.dark, ROAD.deep, i * 0.2));
  p.px(x + 4 + i * 3, y + 1, ROAD.dark);
}
const post = (p: Pix, x: number, y0: number, y1: number, t: Tone, w = 3): void => piece(p, (q) => { q.rect(x, y0, w, y1 - y0, t.base); q.rect(x, y0, 1, y1 - y0, t.light); q.rect(x + w - 1, y0, 1, y1 - y0, t.dark); q.rect(x, y0, w, 1, t.hi); }, INK);

const PAINT: Record<string, (p: Pix, f: number) => void> = {
  /** 5 x 2. The far end of a field's fence: each post stands deeper and more askew than the last, the rails go under. */
  sunkfence(p, f) {
    const F: Tone = { deep: '#4f3622', dark: '#6b4a2f', base: '#8f6a42', light: '#b58a5a', hi: '#d9b684' };
    const rail = (x0: number, y0: number, x1: number, y1: number): void => piece(p, (q) => { for (let x = x0; x <= x1; x++) { const y = Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)); q.px(x, y, F.light); q.px(x, y + 1, F.base); } });
    const pole = (x: number, y0: number, y1: number, lean: number): void => piece(p, (q) => { for (let y = y0; y <= y1; y++) { const X = Math.round(x + lean * (1 - (y - y0) / (y1 - y0))); q.px(X, y, F.light); q.px(X + 1, y, F.base); q.px(X + 2, y, F.base); q.px(X + 3, y, F.dark); } q.rect(Math.round(x + lean), y0, 4, 1, F.hi); });
    // under water the wood shows as a darker shape for a hand's breadth
    rail(8, 4, 24, 5); rail(8, 9, 24, 10); rail(24, 5, 40, 8); rail(24, 10, 38, 13); rail(41, 8, 53, 15);
    pole(6, 1, 14, 0); pole(22, 2, 14, 1); pole(38, 4, 15, 2); pole(55, 7, 15, -1); pole(71, 22, 29, 2);
    for (const [x, y] of [[26, 13], [42, 14], [58, 14], [74, 28]] as const) {
      for (let i = -8; i <= 8; i++) for (let j = 0; j < 4; j++) if (i > -5 || j < 1) p.px(x + i, y + j + (Math.abs(i) > 5 ? -1 : 0), null);
      for (let i = -3; i < 3; i++) p.px(x + i, y + 1, 'rgba(29,58,84,0.47)');
      const r = 5 + (f % 2);
      for (let i = -r; i <= r; i++) if (hash(i + 9, x + f, 5) < 0.8) p.px(x + i - 1, y + (Math.abs(i) > 3 ? -1 : 0), Math.abs(i) > r - 2 ? '#a9dcda' : FOAM);
    }
    p.px(5, 15, '#5a4230'); p.px(10, 15, '#5a4230'); p.px(11, 14, '#5a4230');
    // a wisp of weed that caught on the last rail
    p.px(47, 13, '#5d7658'); p.px(47, 14, '#6f9550'); p.px(48, 14, '#5d7658');
  },
  /** 1 x 2. The scarecrow that stayed with the field when it went under. */
  sunkcrow(p, f) {
    piece(p, (q) => { limb(q, [8, 30, 8.6, 18, 9.4, 4], 1.4, 1.2, OAK); limb(q, [1.5, 17, 15, 14.4], 1.2, 1, OAK); });
    piece(p, (q) => {
      q.poly([4, 15, 13, 13, 14, 19, 13, 23, 11, 21, 10, 25, 8, 22, 6, 25, 4, 21], '#7a4a3a');
      q.map((x, y) => (x < 6 ? '#9a6148' : x > 11 ? '#5a352c' : (x + y) % 7 === 0 ? '#6a4033' : undefined));
      q.rect(6, 18, 2, 2, '#a5895a'); q.px(10, 17, '#5a352c');
      q.poly([1, 16, 4, 15, 4, 19, 2, 18], '#8a5642'); q.poly([13, 13, 15.6, 13, 15, 17, 13, 17], '#5a352c');
    });
    piece(p, (q) => {
      q.ell(9.5, 9.4, 3.6, 3.6, '#d6c08c'); q.map((x, y) => (x + y > 21 ? '#a88f5f' : x < 8 && y < 9 ? '#ecdcae' : undefined)); q.px(8, 9, INK); q.px(11, 9, INK); q.px(9, 11, '#7a5f3c'); q.px(10, 11, '#7a5f3c');
      q.poly([3.6, 7.6, 15.4, 5, 15.6, 6.6, 4, 9], '#6b4a2f'); q.poly([6.4, 7, 7, 2.6, 11, 1.6, 12.6, 5.6], '#80583a'); q.line(7, 6, 12, 5, '#4a3322'); q.px(7, 3, '#b58a5a'); q.px(8, 2, '#b58a5a');
    });
    for (const [x, y, n] of [[2, 19, 5], [14, 17, 4], [5, 24, 2]] as const) for (let i = 0; i < n; i++) p.px(x + (i & 1), y + i, i % 2 ? '#5d7658' : '#7f9450');
    wade(p, f, () => 27);
  },
  /** 7 x 2. The side of the road: kerb, wall, three low arches with the marsh going through. */
  causeway(p, f) {
    ashlar(p, 0, 4, 112, 23, ROAD, 11, 5, 301);
    for (const cx of [24, 56, 88]) archway(p, cx, 11, 26, 8, ROAD);
    // piers: a foot of bigger stone that splits the water
    for (const x of [0, 35, 67, 99]) { const w = x === 0 ? 13 : 10; ashlar(p, x, 18, w, 8, ROAD, 9, 4, 307 + x); p.rect(x, 17, w, 1, ROAD.hi); p.rect(x, 18, 1, 8, ROAD.light); p.rect(x + w - 1, 18, 1, 8, ROAD.dark); }
    coping(p, 0, 112, () => 0, 4, ROAD, 11);
    // a stone or two gone from the kerb, damp and green low down
    for (const [x, w] of [[43, 6], [76, 4]] as const) { p.rect(x, 0, w, 3, ROAD.dark); p.rect(x, 0, w, 1, ROAD.deep); p.px(x + w - 1, 3, ROAD.deep); }
    green(p, [[8, 4, 7], [47, 4, 5], [70, 5, 9], [101, 4, 6]]);
    for (let x = 0; x < 112; x++) for (let y = 21; y < 27; y++) { const c = p.get(x, y); if (c && c !== '#355f80' && c !== '#2a4c68' && c !== '#1b2c3e' && hash(x >> 1, y >> 1, 313) < (y - 19) * 0.09) p.px(x, y, mix(c, '#4d6a45', 0.45)); }
    wade(p, f, () => 26);
    for (const cx of [24, 56, 88]) for (let x = cx - 7; x < cx + 7; x++) { p.px(x, 26, '#3f7199'); p.px(x, 27, (x + f) % 5 < 2 ? '#a9dcda' : '#4a82ad'); }
    blades(p, 38, 31, [[0, 9, -2], [2, 12, 1], [5, 8, 3]]); blades(p, 12, 31, [[0, 8, -3], [3, 10, 1]]); blades(p, 103, 31, [[0, 11, -1], [3, 7, 3]]); blades(p, 70, 31, [[0, 7, -2], [3, 9, 2]]);
  },
  /** 6 x 2 (cells below the first row only under the piers). One arch of the older road still stands; the rest lies round it. */
  causeruin(p, f) {
    // what still stands
    ashlar(p, 32, 4, 48, 24, ROAD, 11, 5, 321);
    archway(p, 56, 9, 27, 8, ROAD);
    p.rect(48, 16, 16, 16, null);
    for (const x of [32, 64]) { ashlar(p, x, 19, 16, 9, ROAD, 8, 4, 325 + x); p.rect(x, 18, 16, 1, ROAD.hi); p.rect(x + 15, 19, 1, 9, ROAD.dark); p.rect(x, 19, 1, 9, ROAD.light); }
    coping(p, 32, 80, () => 0, 4, ROAD, 12);
    // the springing of the next arch, hanging out over nothing
    piece(p, (q) => { ashlar(q, 80, 4, 12, 9, ROAD, 7, 4, 331); for (let x = 80; x < 92; x++) for (let y = 0; y < 16; y++) if (y > 13 - (x - 80) * 0.75 || y < 4 + (x > 87 ? 2 : 0)) q.px(x, y, null); });
    coping(p, 80, 87, () => 0, 4, ROAD, 13);
    for (let x = 80; x < 92; x++) for (let y = 0; y < 16; y++) if (p.get(x, y) && (p.get(x + 1, y) === null || x === 91)) p.px(x, y, ROAD.dark);
    // the broken west end steps down into a heap
    piece(p, (q) => { ashlar(q, 16, 6, 16, 10, ROAD, 9, 5, 341); for (let x = 16; x < 32; x++) for (let y = 0; y < 16; y++) if (y < 13 - Math.floor((x - 16) / 4) * 2.6) q.px(x, y, null); for (let x = 16; x < 32; x++) for (let y = 0; y < 15; y++) if (q.get(x, y) !== null) { q.px(x, y, ROAD.hi); q.px(x, y + 1, ROAD.light); break; } });
    rubble(p, [[5, 12, 4.4], [13, 13, 3.4]], ROAD);
    green(p, [[35, 4, 8], [68, 4, 6], [24, 9, 4], [82, 4, 4]]);
    wade(p, f, () => 27, 32, 48); wade(p, f, () => 27, 64, 80); wade(p, f, (x) => (x < 16 ? 13 : 14), 0, 32);
    blades(p, 36, 31, [[0, 9, -2], [3, 6, 2]]);
  },
  /** 3 x 2 (below the first row only at the left). A side arm of the road, broken off after one arch. */
  roadstub(p, f) {
    ashlar(p, 0, 5, 48, 23, ROAD, 11, 5, 351);
    archway(p, 24, 9, 15, 5.5, ROAD);
    p.rect(16, 16, 32, 16, null);
    ashlar(p, 32, 7, 16, 9, ROAD, 9, 4, 353);
    ashlar(p, 0, 19, 16, 9, ROAD, 8, 4, 355); p.rect(0, 18, 16, 1, ROAD.hi); p.rect(15, 19, 1, 9, ROAD.dark); p.rect(0, 19, 1, 9, ROAD.light);
    coping(p, 0, 48, () => 0, 5, ROAD, 14);
    // the open end: paving gone, the core of the wall in the light
    for (let x = 0; x < 13; x++) { const Y = [9, 8, 8, 7, 7, 5, 5, 5, 4, 2, 2, 2, 1][x]!; for (let j = 0; j < Y; j++) p.px(x, j, null); p.px(x, Y, ROAD.hi); p.px(x, Y + 1, ROAD.light); }
    for (let y = 9; y < 26; y++) p.px(0, y, ROAD.light);
    crack(p, [[6, 8], [8, 13], [6, 18], [9, 24]].flat(), ROAD.deep, ROAD.light);
    green(p, [[17, 5, 7], [36, 5, 9], [4, 8, 4]]);
    wade(p, f, () => 27, 0, 16); wade(p, f, () => 14, 32, 48);
  },
  /** 3 x 1. The end of the road at the wash: a wall to both sides of a flight that goes down into the water. */
  roadsteps(p, f) {
    ashlar(p, 0, 3, 48, 12, ROAD, 11, 4, 361);
    coping(p, 0, 48, () => 0, 3, ROAD, 15);
    for (let i = 0; i < 4; i++) { flight(p, 16, i); }
    p.rect(16, 13, 16, 3, '#75b8cd'); p.rect(16, 12, 16, 1, mix(ROAD.dark, '#75b8cd', 0.5)); for (let x = 16; x < 32; x++) if ((x * 3 + f * 4) % 11 < 7) p.px(x, 13, FOAM);
    for (const x of [13, 32]) { p.rect(x, 0, 3, 14, ROAD.light); p.rect(x, 0, 3, 1, ROAD.hi); p.rect(x, 0, 1, 14, ROAD.hi); p.rect(x + 2, 1, 1, 13, ROAD.dark); p.rect(x - 1, 1, 1, 13, ROAD.deep); if (x > 20) p.rect(x + 3, 3, 1, 11, ROAD.deep); }
    p.rect(16, 0, 1, 12, mix(ROAD.dark, ROAD.deep, 0.4));
    green(p, [[3, 3, 6], [39, 3, 7]]);
    wade(p, f, () => 12, 0, 16, 'e'); wade(p, f, () => 12, 32, 48, 'w');
    // the islet comes up to the foot of the wall: a few blades and a stone where it runs out
    for (const [x, h] of [[0, 4], [2, 6], [4, 3], [5, 2]] as const) for (let i = 0; i < h; i++) p.px(x + (i > 3 ? 1 : 0), 14 - i, i === h - 1 ? TURF.hi : TURF.dark);
    p.rect(0, 13, 6, 2, TURF.base); p.rect(0, 15, 4, 1, TURF.dark); p.px(6, 14, TURF.dark); p.rect(7, 13, 3, 2, ROAD.base); p.rect(7, 13, 2, 1, ROAD.hi); p.rect(7, 15, 3, 1, FOAM);
  },
  /** 1 x 1. The road's side wall behind the last post of the jetty. */
  roadpost(p, f) {
    ashlar(p, 0, 2, 16, 11, ROAD, 11, 4, 375);
    coping(p, 0, 16, () => 0, 3, ROAD, 17);
    green(p, [[11, 3, 4]]);
    wade(p, f, () => 11);
    post(p, 5, 1, 13, TIMBER, 5);
    p.rect(5, 5, 5, 2, '#d9c697'); p.rect(5, 6, 5, 1, '#9c8558'); p.rect(4, 13, 7, 1, FOAM); p.rect(5, 14, 5, 2, 'rgba(29,58,84,0.6)');
  },
  /** 3 x 1 (in front of the reeds at the left). A nest of bent stalks that somebody sat on, wider than what lies in it. */
  nest(p) {
    p.ell(24.5, 9.6, 11.4, 6, '#2f3a2c50');
    piece(p, (q) => {
      q.ell(23.5, 7.6, 11, 6.8, '#8a7548'); q.ell(23.2, 7.2, 10.2, 6.2, '#b59c66'); q.ell(23.4, 7.6, 7.2, 4.4, '#4f4030'); q.ell(23.4, 8.6, 6.4, 3.2, '#6b563c');
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * 6.283 + hash(i, 1, 521) * 0.12, r = 0.78 + (i % 3) * 0.1, x = 23.4 + Math.cos(a) * 10.6 * r, y = 7.6 + Math.sin(a) * 6.6 * r, dx = -Math.sin(a) * 2.8, dy = Math.cos(a) * 1.9;
        q.line(x - dx, y - dy, x + dx, y + dy, Math.sin(a) + Math.cos(a) * 0.7 > 0.7 ? (i % 2 ? '#8a7548' : '#a58d5a') : i % 3 === 0 ? '#eadcae' : i % 3 === 1 ? '#a58d5a' : '#d3bf8a');
      }
    }, '#4a3d28');
    for (const [x, y, u, v] of [[14, 4, 12, 2], [33, 4, 36, 2], [33, 11, 36, 13], [16, 13, 14, 15]] as const) p.line(x, y, u, v, '#d3bf8a');
  },
  /** 3 x 2 (steps at the upper right, wall below the road at the left). The other end of the wash. */
  roadend(p, f) {
    for (let i = 0; i < 4; i++) { flight(p, 32, i); }
    p.rect(32, 13, 16, 3, '#75b8cd'); p.rect(32, 12, 16, 1, mix(ROAD.dark, '#75b8cd', 0.5)); for (let x = 32; x < 48; x++) if ((x * 3 + f * 4) % 11 < 7) p.px(x, 13, FOAM);
    for (const x of [32, 45]) { p.rect(x, 0, 3, 14, ROAD.light); p.rect(x, 0, 3, 1, ROAD.hi); p.rect(x, 0, 1, 14, ROAD.hi); p.rect(x + 2, 1, 1, 13, ROAD.dark); } p.rect(35, 0, 1, 12, mix(ROAD.dark, ROAD.deep, 0.4));
    ashlar(p, 0, 19, 32, 10, ROAD, 11, 4, 371);
    coping(p, 0, 32, () => 16, 3, ROAD, 16);
    // the far corner has slid into the wash
    for (let x = 27; x < 32; x++) { const Y = 17 + Math.floor((x - 26) / 2) * 2; for (let j = 16; j < Y; j++) p.px(x, j, null); p.px(x, Y, ROAD.hi); p.px(x, Y + 1, ROAD.light); }
    crack(p, [13, 20, 15, 24, 13, 28], ROAD.deep, ROAD.light);
    green(p, [[4, 19, 7], [17, 19, 5]]);
    wade(p, f, () => 27, 0, 32, 'e');
  },
  /** 9 x 3. Where the peat was cut: a bank under its turf, layer on layer, that comes forward at the right with a niche in it. */
  peatcut(p) {
    const edge = (x: number, seed: number): number => 4 + Math.round(Math.sin(x * 0.21 + seed) * 0.9 + Math.sin(x * 0.53 + seed) * 0.7);
    const cut = (x0: number, x1: number, y0: number, y1: number, seed: number): void => {
      for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
        // layers as they were laid down, each with its own slow bend
        const v = y - y0 + Math.sin(x * 0.11 + seed) * 1.1 + Math.sin(x * 0.29 + seed * 2) * 0.6, n = Math.floor(v / 3.4), k = v - n * 3.4, low = y1 - y;
        let c = [PEAT.base, PEAT.dark, PEAT.light, PEAT.base, mix(PEAT.dark, PEAT.base, 0.5)][(n + 10) % 5]!;
        if (k < 1) c = mix(c, PEAT.hi, 0.28); else if (k > 2.5) c = mix(c, PEAT.deep, 0.4);
        if (low < 3) c = mix(c, PEAT.deep, low < 2 ? 0.65 : 0.35);
        p.px(x, y, c);
      }
      // where one spit ended and the next began: a short upright edge, through a layer or two
      for (let x = x0 + 5; x < x1 - 3; x += 7 + Math.floor(hash(x, seed, 383) * 9)) { const y = y0 + 3 + Math.floor(hash(x, seed, 384) * Math.max(1, y1 - y0 - 8)), h = 3 + Math.floor(hash(x, seed, 385) * 3); for (let j = 0; j < h; j++) { p.px(x + (j >> 1), y + j, PEAT.deep); p.px(x + 1 + (j >> 1), y + j, PEAT.light); } }
    };
    const turf = (x0: number, x1: number, y0: number, y1: (x: number) => number, seed: number): void => {
      // (the meadow itself is the ground of the map: only its edge is painted)
      for (let x = x0; x < x1; x++) { const Y = y1(x); for (let y = Math.max(y0, 0); y <= Y; y++) p.px(x, y, y === Y ? TURF.dark : y === Y - 1 ? TURF.light : y === Y - 2 && hash(x, seed, 6) < 0.5 ? TURF.light : null); if (hash(x, seed, 7) < 0.4) p.px(x, Y + 1, TURF.dark); if (hash(x, seed, 8) < 0.12) { p.px(x, Y + 2, '#8a6a4c'); p.px(x, Y + 3, '#8a6a4c'); } }
    };
    // the long bank, running into the ground at the left
    cut(0, 100, 4, 15, 382); turf(0, 100, 0, (x) => edge(x, 1), 384);
    for (let x = 0; x < 16; x++) { const y0 = Math.round(14 - x * 0.72); for (let y = 0; y < 16; y++) if (y < y0) p.px(x, y, null); else if (y < y0 + 2 && y < 15) p.px(x, y, TURF.light); else if (y === y0 + 2 && y < 15) p.px(x, y, TURF.dark); if (x < 2) p.rect(x, 0, 1, 16, null); }
    for (let x = 3; x < 96; x++) p.px(x, 15, '#4c6449');
    // the part that stands forward, with its side in the light
    cut(96, 144, 32, 46, 386); cut(112, 128, 22, 33, 388); turf(96, 144, 0, (x) => (x >= 111 && x < 129 ? 21 : 31) + Math.round(Math.sin(x * 0.45) * 0.8), 390);
    // it runs out into the ground before the next screen: the turf comes down over the face
    const slope = (x: number): number => 31 + Math.round(Math.max(0, (x - 130) / 11) ** 2 * 13);
    for (let x = 131; x < 144; x++) for (let y = 30; y < 47; y++) { const s = slope(x); if (y <= s || x > 140) p.px(x, y, x > 140 || y < s - 1 ? null : y === s ? TURF.dark : TURF.light); }
    for (let y = 0; y < 44; y++) { const x = 140 + Math.round(Math.sin(y * 0.33) * 1.1 - Math.max(0, 6 - y) * 0.3); if (y < 41) { p.px(x, y, TURF.light); p.px(x + 1, y, TURF.dark); p.px(x + 2, y, y % 7 < 5 ? PEAT.dark : PEAT.base); p.px(x + 3, y, '#1f1a2440'); } }
    for (let y = 5; y < 46; y++) { const x = 99 + Math.round(Math.sin(y * 0.4) * 0.8 + 0.8); if (y < 33) { p.px(x, y, TURF.dark); p.px(x + 1, y, TURF.light); for (let k = 96; k < x; k++) p.px(k, y, k === 96 ? PEAT.deep : (y + k) % 9 === 0 ? PEAT.dark : k === x - 1 ? PEAT.light : PEAT.hi); } else p.px(96, y, PEAT.hi); }
    for (let x = 96; x < 144; x++) p.px(x, 46, hash(x >> 1, 1, 392) < 0.6 ? '#4c6449' : null);
    // nobody walks up there: bog myrtle in thick low clumps, with a few dry stalks
    for (const [cx, cy, r, s] of [[133, 6, 7, 1], [106, 7, 6.4, 0], [120, 9, 7.6, 2], [106, 23, 5.2, 3], [134, 22, 5.6, 4]] as const) {
      p.ell(cx + 1.5, cy + r * 0.62, r, r * 0.34, '#1f1a2440');
      piece(p, (q) => {
        for (const [dx, dy, k] of [[-0.5, 0.18, 0.56], [0.5, 0.16, 0.58], [0, -0.16, 0.66]] as const) q.ell(cx + dx * r, cy + dy * r, r * k, r * k * 0.78, '#4a6548');
        q.map((x, y) => { const u = (x - cx) / r, v = (y - cy) / r, n = hash(x >> 1, y + s, 395); return v + u * 0.55 > 0.42 ? (n < 0.25 ? '#3b5442' : '#304539') : v + u * 0.7 < -0.3 ? (n < 0.55 ? '#8fa862' : '#6f8a55') : v + u * 0.6 < -0.02 ? (n < 0.4 ? '#6f8a55' : '#5b7650') : n < 0.2 ? '#5b7650' : undefined; });
      }, '#22332f');
      p.px(cx - 2, cy + 1, '#c98a4c'); p.px(cx + 2, cy - 1, '#c98a4c');
    }
    for (const [x, y, h] of [[113, 17, 6], [115, 18, 8], [127, 17, 7], [125, 5, 5], [111, 6, 5]] as const) for (let i = 0; i < h; i++) p.px(x + (i > h - 3 ? 1 : 0), y - i, i > h - 3 ? '#d3bf8a' : '#8a7548');
    // the niche: sides, a floor of crumbs, shade from the left wall
    p.rect(112, 32, 16, 16, null);
    for (let y = 22; y < 46; y++) { p.px(111, y, PEAT.deep); p.px(110, y, y > 32 ? PEAT.light : p.get(110, y)); p.px(128, y, PEAT.hi); }
    p.rect(112, 33, 16, 15, '#6f5540'); for (let y = 33; y < 48; y++) for (let x = 112; x < 128; x++) { const h = hash(x >> 1, y >> 1, 393); if (y > 43 + h * 5) p.px(x, y, null); else if (h < 0.18) p.px(x, y, '#5d4534'); else if (h > 0.9) p.px(x, y, '#8a6d52'); } p.rect(112, 32, 16, 2, PEAT.deep); p.rect(112, 34, 3, 9, '#4f3a2b'); p.rect(115, 34, 13, 1, '#543e2e');
    // roots and a stone that came to light
    for (const [x, y, n] of [[41, 7, 5], [70, 6, 4], [101, 34, 6], [135, 35, 4]] as const) for (let i = 0; i < n; i++) p.px(x + ((i >> 1) % 2), y + i, i < 2 ? '#a08a68' : '#7d6349');
    p.rect(57, 9, 3, 2, '#99958b'); p.px(57, 9, '#cbc5b2'); p.px(59, 10, '#6f6b63');
  },
  /** 3 x 4. A hide on stilts: one long slit to look out of, a door, a ladder down to the bank. */
  birdhide(p, f) {
    // under the floor it is dark
    for (let y = 46; y < 54; y++) for (let x = 3; x < 45; x++) if (y < 51 || hash(x >> 2, y, 401) < 0.5) p.px(x, y, y < 49 ? '#16283ad0' : '#1d3a5490');
    for (const x of [3, 21, 40]) post(p, x, 44, 59, TIMBER, 4);
    piece(p, (q) => { q.line(7, 47, 20, 55, TIMBER.dark); q.line(7, 48, 20, 56, TIMBER.deep); q.line(25, 55, 39, 47, TIMBER.dark); q.line(25, 56, 39, 48, TIMBER.deep); });
    wade(p, f, () => 58, 0, 46);
    // the wall of reed bundles between corner posts, on a floor beam
    piece(p, (q) => {
      for (let y = 24; y < 43; y++) for (let x = 3; x < 45; x++) { const i = x % 4; q.px(x, y, i === 3 ? REEDW.dark : i === 0 ? REEDW.light : REEDW.base); }
      for (const y of [27, 40]) { q.rect(3, y, 42, 1, OAK.dark); for (let x = 5; x < 44; x += 4) q.px(x, y, OAK.hi); }
      q.rect(3, 24, 42, 3, REEDW.deep);
      for (const x of [2, 43]) { q.rect(x, 24, 3, 19, OAK.base); q.rect(x, 24, 1, 19, OAK.light); q.rect(x + 2, 24, 1, 19, OAK.dark); }
      q.rect(1, 43, 46, 3, OAK.base); q.rect(1, 43, 46, 1, OAK.light); q.rect(1, 45, 46, 1, OAK.dark);
    });
    piece(p, (q) => { q.rect(8, 31, 20, 5, '#171219'); q.rect(7, 30, 22, 1, OAK.light); q.rect(7, 36, 22, 1, OAK.hi); q.rect(7, 37, 22, 1, OAK.dark); q.rect(15, 31, 1, 5, OAK.dark); q.rect(22, 31, 1, 5, OAK.dark); }, REEDW.deep);
    // the glint of a spyglass on the sill
    p.rect(18, 34, 5, 2, '#a3772f'); p.rect(18, 34, 5, 1, '#e0b45e'); p.px(17, 34, '#dff1f8');
    piece(p, (q) => { q.rect(32, 28, 9, 15, OAK.base); q.rect(32, 28, 9, 1, OAK.hi); q.rect(32, 28, 1, 15, OAK.light); q.rect(33, 29, 7, 14, '#120e14'); q.rect(33, 41, 7, 2, '#2a2023'); }, OAK.deep);
    // the ladder
    piece(p, (q) => { for (const d of [0, 7]) q.line(32 + d, 44, 36 + d, 61, OAK.light); for (let i = 0; i < 5; i++) { const y = 46 + i * 3.4, x = 32 + (y - 44) * 0.235; q.rect(x + 1, y, 6, 1, OAK.hi); } });
    // thatch: a ridge roll, straw in long strokes, an uneven hem
    piece(p, (q) => {
      for (let y = 3; y < 27; y++) { const l = y < 7 ? 4 - Math.floor(y / 3) : 1, r = 48 - l; for (let x = l; x < r; x++) { const hem = 24 + hash(x >> 1, 3, 411) * 3; if (y > hem) continue; const row = Math.floor((y - 7) / 6), s = hash(x, row, 412), edge = y - 7 - row * 6; q.px(x, y, y > hem - 1.4 ? STRAW.dark : y >= 7 && edge === 5 && s < 0.6 ? STRAW.dark : s < 0.16 ? STRAW.dark : s < 0.46 ? STRAW.base : s > 0.84 ? STRAW.hi : STRAW.light); } }
      for (let x = 3; x < 45; x++) { const k = x % 6; q.rect(x, 1, 1, 6, k < 3 ? STRAW.light : STRAW.base); q.px(x, 1, STRAW.hi); q.px(x, 6, STRAW.deep); if (k === 0) q.line(x, 2, x + 2, 5, STRAW.dark); }
      for (let y = 7; y < 25; y++) q.px(y < 12 ? 45 : 46, y, STRAW.dark);
    });
    green(p, [[29, 11, 5], [35, 12, 3], [10, 19, 4]]);
    // a nest somebody lets the storks have
    p.rect(9, 0, 10, 2, '#6b4a2f'); for (let x = 8; x < 20; x += 2) p.px(x, x % 4 ? 0 : 1, '#a5866a'); p.rect(10, 2, 8, 1, '#4a3322');
  },
  /** 2 x 2, over a thatched roof: the part that has been taken off, laths bare, the first new boards and a ladder. */
  mending(p) {
    piece(p, (q) => { q.poly([4, 4, 29, 3, 30, 27, 3, 28], '#2a2023'); }, STRAW.deep);
    for (const y of [8, 14, 20, 26]) for (let x = 4; x < 29; x++) { if (p.get(x, y) === null) continue; p.px(x, y, OAK.light); p.px(x, y + 1, OAK.dark); }
    for (const x of [8, 25]) for (let y = 4; y < 28; y++) { p.px(x, y, OAK.base); p.px(x + 1, y, OAK.deep); }
    // straw hanging frayed over the edge of the hole
    for (let x = 3; x < 30; x++) { const a = 1 + Math.floor(hash(x, 1, 421) * 4), b = 1 + Math.floor(hash(x, 2, 421) * 2); p.rect(x, 2, 1, a, hash(x, 3, 421) < 0.4 ? STRAW.dark : STRAW.light); p.rect(x, 28 - b, 1, b + 1, STRAW.hi); }
    // boards already nailed on, one after the other
    for (const [x, y, w] of [[4, 5, 17], [4, 10, 19], [4, 15, 14]] as const) piece(p, (q) => { q.rect(x, y, w, 5, '#c49a62'); q.rect(x, y, w, 1, '#e6c48c'); q.rect(x, y + 4, w, 1, '#94693f'); q.px(x + 2, y + 2, INK); q.px(x + w - 3, y + 2, INK); q.rect(x + 6, y + 2, 5, 1, '#a87b4a'); }, '#4f3622');
    piece(p, (q) => { for (const d of [0, 6]) { q.line(21 + d, 31, 19 + d, 9, OAK.hi); q.line(22 + d, 31, 20 + d, 9, OAK.dark); } for (let i = 0; i < 5; i++) q.rect(21 - i * 0.4, 28 - i * 4, 6, 1, OAK.light); });
  },
  /** 7 x 4. A church that went down to its eaves: the long roof tilts out of the water, the belfry stands to its windows. */
  belfry(p, f) {
    // (the roof runs into the tower: its ridge meets the wall below the top, its eave where the tower goes under)
    const ridge = (x: number): number => 15 - (x - 18) * 0.15, eave = (x: number): number => (x < 18 ? 32 : 33 + (x - 18) * 0.25);
    // the far slope, a strip behind the ridge
    for (let x = 22; x < 70; x++) for (let y = Math.round(ridge(x)) - 4; y < ridge(x); y++) p.px(x, y, y === Math.round(ridge(x)) - 4 ? SLATE.light : (x + y * 2) % 6 === 0 ? SLATE.deep : SLATE.dark);
    // the gable at the west end, stone, in the light
    piece(p, (q) => { q.poly([20, 11, 17, 33, 5, 31], CHURCH.light); q.map((x, y) => ((y + (x >> 3)) % 5 === 0 ? CHURCH.base : (x + Math.floor(y / 5) * 4) % 8 === 0 ? CHURCH.base : undefined)); q.ell(14.5, 23.5, 2.4, 3, '#1b1a26'); q.px(14, 23, CHURCH.dark); q.px(14, 24, CHURCH.dark); q.px(14, 22, CHURCH.dark); });
    piece(p, (q) => {
      slates(q, (x, y) => (x >= 18 && x < 70 && y >= ridge(x) && y < eave(x) + 6 && x > 19 - (y - 14) * 0.13 ? [x - 18 + (y - ridge(x)) * 0.12, (y - ridge(x)) * (1.02)] : null), SLATE, 431, 0.07);
      for (let x = 19; x < 70; x++) { const y = Math.round(ridge(x)); q.rect(x, y - 1, 1, 3, x % 7 === 0 ? SLATE.dark : SLATE.light); q.px(x, y - 1, SLATE.hi); }
      for (let y = 13; y < 40; y++) { const x = Math.round(19 - (y - 14) * 0.13); if (q.get(x, y)) { q.px(x, y, SLATE.hi); q.px(x + 1, y, SLATE.light); } }
    });
    // a hole through to the rafters
    piece(p, (q) => { q.poly([38, 19, 47, 16, 53, 21, 50, 29, 42, 31, 36, 26], '#14131d'); }, SLATE.deep);
    for (const x of [41, 46]) for (let y = 17; y < 31; y++) if (p.get(x, y) === '#14131d') { p.px(x, y, OAK.dark); if (p.get(x + 1, y) === '#14131d') p.px(x + 1, y, OAK.deep); }
    for (let x = 36; x < 53; x++) if (p.get(x, 25) === '#14131d') p.px(x, 25, OAK.base);
    // the end of the cross on the gable
    piece(p, (q) => { q.rect(19, 4, 2, 8, CHURCH.light); q.rect(17, 6, 6, 2, CHURCH.light); q.px(19, 4, CHURCH.hi); q.px(20, 9, CHURCH.dark); });
    green(p, [[24, 14, 6], [55, 9, 5], [30, 26, 5], [22, 31, 5]]);
    // where the roof leans against the tower: a strip of lead, and its shade on the slates
    const wallAt = 65;
    // the tower
    piece(p, (q) => {
      ashlar(q, 67, 4, 42, 44, CHURCH, 10, 5, 441);
      for (let y = 4; y < 48; y++) { q.px(67, y, CHURCH.hi); q.px(68, y, CHURCH.light); for (let k = 0; k < 6; k++) { const c = q.get(103 + k, y); if (c) q.px(103 + k, y, mix(c, CHURCH.deep, k < 2 ? 0.2 : 0.42)); } }
      // corner stones
      for (let y = 5; y < 46; y += 10) { q.rect(68, y, 7, 4, CHURCH.light); q.rect(68, y, 7, 1, CHURCH.hi); q.rect(68, y + 4, 7, 1, CHURCH.dark); q.rect(102, y + 5, 7, 4, CHURCH.base); q.rect(102, y + 9, 7, 1, CHURCH.deep); }
      // no roof any more: the top is broken, highest at the left corner
      broken(q, 67, 109, (x) => (x < 76 ? 2 : x < 84 ? 6 : x < 93 ? 7 : x < 101 ? 4 : 8), CHURCH);
    });
    // the bell chamber: dark behind, a round arch, the great bell on its beam
    piece(p, (q) => { for (let y = 10; y < 36; y++) for (let x = 76; x < 100; x++) { const d = y < 20 ? Math.hypot(x + 0.5 - 88, (y + 0.5 - 20) * 1.05) : Math.abs(x + 0.5 - 88); if (d < 11.6) q.px(x, y, d > 9.4 ? (x < 88 ? CHURCH.hi : CHURCH.light) : d > 8 && x > 88 ? CHURCH.dark : '#17141f'); } }, CHURCH.deep);
    p.rect(80, 17, 16, 2, OAK.base); p.rect(80, 17, 16, 1, OAK.light);
    piece(p, (q) => { q.poly([86, 19, 90, 19, 92, 23, 92, 27, 95, 31, 95, 32, 81, 32, 81, 31, 84, 27, 84, 23], BRONZE.base); q.map((x) => (x < 84 ? BRONZE.light : x < 86 ? BRONZE.hi : x > 90 ? BRONZE.dark : undefined)); q.rect(81, 31, 14, 1, BRONZE.light); q.rect(83, 28, 10, 1, BRONZE.dark); q.rect(87, 33, 2, 2, BRONZE.deep); }, '#0f0c14');
    p.rect(75, 35, 26, 2, CHURCH.light); p.rect(75, 35, 26, 1, CHURCH.hi); p.rect(75, 37, 26, 1, CHURCH.dark);
    // the head of a window just above the water, empty
    for (const x of [79, 91]) { piece(p, (q) => { q.rect(x, 41, 6, 7, '#1b1a26'); q.rect(x + 1, 40, 4, 1, '#1b1a26'); }, CHURCH.hi); p.rect(x + 5, 41, 1, 5, CHURCH.dark); }
    crack(p, [104, 9, 101, 16, 104, 22, 101, 28], CHURCH.deep, CHURCH.light);
    green(p, [[69, 6, 5], [94, 7, 6], [77, 37, 7], [97, 36, 3]]);
    for (let x = 67; x < 109; x++) for (let y = 38; y < 47; y++) { const c = p.get(x, y); if (c && c !== '#1b1a26' && hash(x >> 1, y >> 1, 447) < (y - 36) * 0.07) p.px(x, y, mix(c, '#4d6a45', 0.45)); }
    for (let y = 8; y < 47; y++) { if (p.get(wallAt - 1, y) !== null) p.px(wallAt - 1, y, y % 5 === 0 ? SLATE.deep : '#8b8ea3'); for (const k of [2, 3]) { const c = p.get(wallAt - k, y); if (c) p.px(wallAt - k, y, mix(c, SLATE.deep, k === 2 ? 0.6 : 0.3)); } }
    wade(p, f, (x) => (x < 66 ? eave(x) : 45));
    // the eave's corner is the last thing out of the water
    blades(p, 26, 45, [[0, 8, -2], [3, 10, 1]]);
  },
  /** 4 x 1. A frame with four bells to answer the great one: two posts, a beam, each bell a size smaller. */
  bellframe(p) {
    for (const x of [1, 60]) { p.rect(x - 1, 15, 5, 1, '#4a3a2c66'); p.rect(x + 3, 14, 3, 2, '#4a3a2c4d'); }
    piece(p, (q) => {
      for (const x of [1, 60]) { q.rect(x, 1, 3, 14, OAK.base); q.rect(x, 1, 1, 14, OAK.light); q.rect(x + 2, 1, 1, 14, OAK.dark); }
      q.rect(0, 1, 64, 3, OAK.base); q.rect(0, 1, 64, 1, OAK.hi); q.rect(0, 3, 64, 1, OAK.dark);
      q.line(4, 7, 7, 4, OAK.light); q.line(59, 7, 56, 4, OAK.dark);
    });
    [[14, 9, 5], [26, 8, 4.4], [38, 7, 3.8], [50, 6, 3.2]].forEach(([x, h, r]) => {
      const X = x!, H = h!, R = r!;
      p.rect(X, 4, 1, 2, INK);
      piece(p, (q) => {
        q.poly([X - R * 0.5, 5, X + 1 + R * 0.5, 5, X + 1 + R * 0.7, 5 + H * 0.6, X + 1 + R, 4 + H, X + 1 + R, 5 + H, X - R, 5 + H, X - R, 4 + H, X - R * 0.7, 5 + H * 0.6], BRONZE.base);
        q.map((x, y) => (x < X - R * 0.35 ? (y > 6 ? BRONZE.hi : BRONZE.light) : x > X + R * 0.45 ? BRONZE.dark : undefined)); q.rect(X - R, 4 + H, R * 2 + 1, 1, BRONZE.light); q.px(X, 5 + H, BRONZE.deep); q.px(X, 6 + H, BRONZE.deep);
      }, '#3a2a1c');
      p.rect(X - 2, 15, 6, 1, '#4a3a2c4d');
    });
  },
  /** 6 x 2. A barrow: a dome of turf on a ring of stones, a doorway of three slabs with a stair in it. */
  barrow(p) {
    const cx = 48, half = (y: number): number => (y < 16 ? 9 + 22 * Math.sqrt(Math.max(0, 1 - ((15.5 - y) / 15.5) ** 2)) : 33 + 13 * Math.sqrt(Math.max(0, 1 - ((27 - Math.min(27, y)) / 11) ** 2)));
    const top = (x: number): number => { for (let y = 1; y < 32; y++) if (Math.abs(x + 0.5 - cx) <= half(y)) return y; return 32; };
    const foot = (x: number): number => 30 - Math.round(((x - cx) / 46) ** 2 * 3);
    piece(p, (q) => {
      for (let x = 2; x < 94; x++) for (let y = top(x); y <= foot(x); y++) {
        const nx = (x - cx) / 46, ny = (y - 8) / 24, v = -nx * 0.62 - ny * 0.7 + 0.42 + (hash(x >> 2, y >> 1, 451) - 0.5) * 0.22;
        const stone = foot(x) - y;
        if (stone < 6) {
          // the kerb: upright stones, each its own height
          const n = Math.floor((x + 2) / 7), i = (x + 2) % 7, h = 4.4 + hash(n, 1, 452) * 1.8;
          if (stone < h) { q.px(x, y, i === 6 ? ROAD.deep : stone > h - 1.3 ? ROAD.hi : i === 0 ? ROAD.light : i > 4 || nx > 0.55 ? ROAD.dark : stone < 1 ? ROAD.dark : ROAD.base); continue; }
          if (stone < h + 1) { q.px(x, y, TURF.deep); continue; }
        }
        q.px(x, y, v > 0.74 ? TURF.hi : v > 0.4 ? TURF.light : v > 0 ? TURF.base : v > -0.34 ? TURF.dark : TURF.deep);
      }
    }, '#33453a');
    // tufts, and where the turf has slipped
    for (const [x, y] of [[30, 9], [58, 7], [68, 17], [20, 20], [47, 5], [77, 21]] as const) { p.px(x, y, TURF.hi); p.px(x + 1, y - 1, TURF.hi); p.px(x + 2, y, TURF.light); p.px(x + 1, y + 1, TURF.dark); }
    piece(p, (q) => { q.poly([62, 11, 70, 13, 69, 17, 63, 16], PEAT.base); q.rect(63, 11, 5, 1, PEAT.hi); q.rect(65, 14, 2, 2, ROAD.light); }, TURF.deep);
    // the doorway
    p.rect(34, 14, 13, 18, '#0e0b13');
    for (let i = 0; i < 4; i++) { const y = 29 - i * 3, c = mix(ROAD.light, '#0e0b13', 0.1 + i * 0.26); p.rect(35, y, 11, 1, c); p.rect(35, y + 1, 11, 2, mix(c, '#0e0b13', 0.45)); }
    piece(p, (q) => { for (const [x, l] of [[31, 1], [46, 0]] as const) { q.poly([x, 32, x + (l ? 1 : 0), 13, x + 4 - (l ? 0 : 1), 13, x + 4, 32], ROAD.base); q.map((a) => (a >= x && a < x + 5 ? (a === x || a === x + 1 && l ? ROAD.hi : a > x + 2 ? ROAD.dark : undefined) : undefined)); } });
    piece(p, (q) => { q.poly([28, 11, 31, 8, 50, 9, 53, 12, 52, 15, 29, 15], ROAD.light); q.map((x, y) => (y < 10 ? ROAD.hi : y > 13 ? ROAD.dark : x > 49 ? ROAD.base : undefined)); q.line(40, 11, 43, 13, ROAD.dark); });
    green(p, [[33, 9, 5], [47, 10, 4]]);
  },
  /** 7 x 2. The temple's roof, torn off in one piece: ridge, slates, a row of teeth along the eave, and stars where it broke. */
  tornroof(p) {
    const t = PALE, tilt = (x: number): number => (x - 56) * 0.045;
    const left = (y: number): number => 5 + [0, 0, 2, 3, 3, 1, 0, 2, 5, 5, 4, 6, 8, 7, 6, 8, 10, 9, 8, 7, 9, 10, 10, 9, 9][Math.min(24, Math.max(0, y))]!;
    const right = (y: number): number => 107 - [6, 5, 5, 3, 0, 0, 1, 4, 4, 2, 1, 3, 6, 6, 5, 3, 2, 4, 5, 7, 6, 6, 7, 8, 8][Math.min(24, Math.max(0, y))]!;
    piece(p, (q) => {
      // the broken underside shows a finger's breadth below
      for (let x = 13; x < 100; x++) { const y = Math.round(21 + tilt(x)); q.rect(x, y, 1, 3 + Math.floor(hash(x >> 2, 1, 461) * 3), t.deep); }
      // the far slope behind the ridge, then the near one
      for (let x = 8; x < 104; x++) for (let k = 0; k < 4; k++) q.px(x, Math.round(2 + tilt(x)) + k, k === 0 ? t.base : t.dark);
      slates(q, (x, y) => { const v = y - 6 - tilt(x); return v >= 0 && v < 14 && x >= left(Math.round(v)) + 0 && x < right(Math.round(v)) ? [x, v] : null; }, t, 463, 0, true);
      for (let x = 5; x < 107; x++) { const y = Math.round(5 + tilt(x)); if (x >= left(0) && x < right(0)) { q.rect(x, y, 1, 2, x % 9 === 0 ? t.dark : t.light); q.px(x, y, t.hi); } }
      for (let x = 14; x < 99; x++) { const y = Math.round(20 + tilt(x)); q.rect(x, y, 1, 2, t.light); q.px(x, y, t.hi); if (x % 6 < 3) { q.rect(x, y + 2, 1, 2, t.base); q.px(x, y + 3, t.dark); } }
    }, '#2a2140');
    // the crack that nearly made two of it, and a hole with a rafter
    for (let y = 0; y < 32; y++) { const x = Math.round(78 + [0, 1, 1, 2, 3, 2, 1, 0, 0, -1, -2, -1, 0, 1, 2, 2, 1, 0, -1, -1, 0, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3][y]!); p.rect(x, y, 2, 1, null); if (p.get(x - 1, y)) p.px(x - 1, y, t.deep); if (p.get(x + 2, y)) p.px(x + 2, y, t.hi); }
    piece(p, (q) => q.poly([33, 9, 42, 8, 46, 12, 42, 17, 35, 16, 31, 13], '#0b0812'), t.deep);
    for (let x = 31; x < 46; x++) if (p.get(x, 12) === '#0b0812') { p.px(x, 12, t.dark); p.px(x, 13, '#3a2f58'); }
    p.px(38, 10, '#ffffff'); p.px(41, 15, '#65c7c9');
    // bits that came off with it
    for (const [x, y] of [[3, 20], [108, 14], [104, 25], [22, 28], [70, 30]] as const) piece(p, (q) => { q.rect(x, y, 3, 2, t.base); q.px(x, y, t.hi); q.px(x + 2, y + 1, t.dark); }, '#2a2140');
  },
  /** 3 x 1. Pieces of the same roof, far below. */
  roofbits(p) {
    const far = (c: string): string => mix(c, '#1a1330', 0.42);
    const t: Tone = { deep: far(PALE.deep), dark: far(PALE.dark), base: far(PALE.base), light: far(PALE.light), hi: far(PALE.hi) };
    for (const [x, y, w, h, s] of [[2, 4, 15, 8, 0.12], [22, 2, 9, 6, -0.18], [35, 7, 7, 5, 0.2]] as const) piece(p, (q) => {
      slates(q, (a, b) => { const v = b - y - (a - x) * s, bite = hash(b >> 1, x, 471) * 3; return v >= 0 && v < h && a >= x + bite && a < x + w - hash(b >> 1, x, 472) * 3 ? [a - x, v] : null; }, t, 473 + x, 0, true);
      for (let a = x + 1; a < x + w - 1; a++) q.px(a, Math.round(y + (a - x) * s), t.hi);
    }, '#0f0b1c');
    for (const [x, y] of [[19, 12], [32, 12], [45, 4]] as const) { p.rect(x, y, 2, 1, t.base); p.px(x, y, t.light); }
  },
  /** 1 x 3. The last corner of the temple, on its own scrap of ground. */
  corner(p) {
    piece(p, (q) => {
      // the rock it took along, narrowing to a point
      for (let y = 27; y < 46; y++) { const k = (y - 27) / 19, a = 1 + k * 6 + hash(y >> 1, 1, 481) * 2, b = 15 - k * 6 - hash(y >> 1, 2, 481) * 2; for (let x = Math.round(a); x < b; x++) q.px(x, y, y < 29 ? '#857a9f' : hash(x >> 1, y >> 1, 482) < 0.25 ? '#4d4366' : x < 6 ? '#b5abca' : x > 10 ? '#4d4366' : '#857a9f'); }
      q.rect(1, 22, 14, 5, '#ddd6ea'); q.rect(1, 22, 14, 1, '#ffffff'); q.rect(1, 26, 14, 1, '#a99cc4'); q.rect(8, 23, 1, 3, '#c3b9d6');
    }, '#2a2140');
    piece(p, (q) => { ashlar(q, 8, 9, 7, 13, PALE, 7, 4, 485); for (let x = 8; x < 15; x++) for (let y = 0; y < [15, 14, 12, 12, 9, 8, 10][x - 8]!; y++) q.px(x, y, null); for (let x = 8; x < 15; x++) for (let y = 7; y < 20; y++) if (q.get(x, y) !== null) { q.px(x, y, PALE.hi); break; } });
    column(p, 1, 5, 24, 8, PALE);
    // the head of the column has gone
    for (let x = 0; x < 9; x++) for (let y = 0; y < [9, 9, 7, 6, 6, 8, 9, 10, 9][x]!; y++) p.px(x, y, null);
    for (let x = 1; x < 8; x++) for (let y = 4; y < 14; y++) if (p.get(x, y) !== null) { p.px(x, y, PALE.hi); break; }
  },
  /** 3 x 2 (the middle left free). Two pillars that carry the frame of the bars, copper bands where it is let in. */
  coilgate(p) {
    const t: Tone = { deep: '#4a4636', dark: '#7a745f', base: '#a39c84', light: '#c9c1a4', hi: '#ece4c6' };
    for (const x of [2, 34]) {
      p.rect(x + 1, 30, 14, 2, '#3a314f55');
      column(p, x, 1, 31, 12, t);
      piece(p, (q) => { q.rect(x - 1, 27, 14, 4, t.light); q.rect(x - 1, 27, 14, 1, t.hi); q.rect(x - 1, 30, 14, 1, t.dark); q.rect(x + 11, 28, 2, 3, t.dark); }, t.deep);
      for (const y of [17, 25]) { p.rect(x + 1, y, 10, 2, '#c4693e'); p.rect(x + 1, y, 10, 1, '#eb9a52'); p.rect(x + 9, y, 2, 2, '#7a3a2a'); }
    }
    crack(p, [38, 5, 41, 9, 39, 13], t.deep, t.hi);
    // stubs of a beam that once lay over the door
    piece(p, (q) => { q.rect(12, 1, 4, 5, t.base); q.rect(12, 1, 4, 1, t.hi); q.px(15, 1, null); q.px(15, 5, null); q.rect(32, 1, 2, 5, t.base); q.px(32, 1, null); q.rect(33, 1, 1, 1, t.hi); }, t.deep);
  },
};
for (const [id, w, h] of MARSH_PICTURES) {
  const paint = PAINT[id];
  if (!paint) throw new Error(`no painter for the picture "${id}"`);
  const made: Pix[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T[`${id}_${x}${y}`] = (p, f) => {
    let whole = made[f];
    if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) p.px(i, j, whole.get(x * 16 + i, y * 16 + j));
  };
}

// ================================================================ small things, a tile each
/** Reeds that died standing: pale, bent, with gaps to push through. */
T.reeds_dry = (p, _f, v = 0) => {
  p.ell(8, 14, 7, 1.8, '#3a3f3040');
  const S = ['#8a7548', '#b59c66', '#d3bf8a', '#eadcae'];
  for (let i = 0; i < 10; i++) {
    const x = 1 + i * 1.5 + hash(i, v, 501) * 1.2, h = 8 + hash(i, v, 502) * 6, lean = (hash(i, v, 503) - 0.45) * 5, snap = hash(i, v, 504) < 0.3 ? 0.55 + hash(i, v, 505) * 0.2 : 1, c = Math.floor(hash(i, v, 506) * 3);
    if (Math.abs(i - 4 - v) < 1) continue; // the gap
    for (let k = 0; k < h * snap; k++) p.px(x + lean * (k / h) ** 2, 14 - k, k < 2 ? S[0]! : S[k > h * 0.6 ? Math.min(3, c + 1) : c]!);
    const X = x + lean * snap * snap, Y = 14 - h * snap;
    if (snap < 1) { const d = lean > 0 ? 1 : -1; for (let k = 1; k < 5; k++) p.px(X + d * k, Y + k * 0.7, S[Math.min(3, c + 1)]!); }
    else if (hash(i, v, 507) < 0.4) { p.px(X, Y, '#94603a'); p.px(X, Y + 1, '#7a4a2e'); p.px(X, Y + 2, '#7a4a2e'); }
  }
  for (let i = 0; i < 4; i++) { const x = 2 + Math.floor(hash(i, v, 508) * 10); p.rect(x, 14 + (i & 1), 3, 1, S[i % 2]!); }
};
TILE_VARIANTS.reeds_dry = 3;
/** A nest of bent stalks somebody sat on: the back of it, and the front rim that closes over what lies in it. */
/** A purse somebody dropped, burst open: the flap behind, the pouch in front. */
T.purse_lost = (p) => { p.ell(8, 13.6, 7.6, 2, '#1f1a2450'); piece(p, (q) => { q.poly([2, 9, 4, 4, 8, 2.6, 13, 4, 15, 9, 12, 12, 4, 12], '#5f3826'); q.rect(5, 4, 6, 1, '#8f5a3c'); }, INK); };
T.purse_front = (p) => piece(p, (q) => { q.poly([1, 9, 5, 11, 11, 11, 15, 9, 15, 13, 12, 15.4, 4, 15.4, 1, 13], '#8a5538'); q.map((x, y) => (y < 11 || (x < 4 && y < 13) ? '#b0764f' : x > 12 ? '#5f3826' : undefined)); q.px(3, 13, '#d9b684'); q.px(2, 12, '#d9b684'); }, INK);
/** Pale slabs of the crypt's walk that give out among the cobbles. */
T.walk_end = (p) => { for (const [x, y, w, h] of [[0, 0, 7, 5], [8, 0, 7, 3], [1, 7, 4, 4], [9, 5, 5, 4], [5, 12, 4, 2]] as const) { p.rect(x + 1, y + 1, w, h, '#55514c'); p.rect(x, y, w, h, '#cbc6ba'); p.rect(x, y, w, 1, '#e8e3d4'); p.rect(x + w - 1, y + 1, 1, h - 1, '#a7a196'); } };
/** A pumpkin that lay in the wet too long. */
T.pumpkin_rot = (p) => {
  p.ell(9, 14, 7, 1.8, '#2f241c70');
  for (const [x0, y0, x1, y1] of [[1, 14, 4, 12], [13, 13, 15, 15]] as const) p.line(x0, y0, x1, y1, '#6b6a3c');
  piece(p, (q) => {
    q.ell(8, 10.6, 6.4, 4.2, '#a5663a'); q.map((x, y) => (x < 5 && y < 11 ? '#c98a4c' : x > 11 || y > 13 ? '#6f4230' : x === 6 || x === 10 ? '#84503a' : undefined));
    q.ell(10, 9, 2.8, 2, '#2c1d1a'); q.px(8, 8, '#d9a66a'); q.rect(3, 13, 9, 1, '#5a3a2e');
  }, '#2b1d15');
  p.px(6, 6, '#6b6a3c'); p.px(5, 5, '#8a8a50'); p.px(6, 5, '#6b6a3c'); p.px(4, 9, '#8f9a78'); p.px(5, 12, '#8f9a78'); p.px(4, 12, '#a9b28c');
};
/** A dressed block that came down with the road, lying askew. */
T.fallen_block = (p) => piece(p, (q) => {
  q.poly([1, 7, 10, 3, 15, 6, 15, 12, 6, 16, 1, 13], ROAD.base); q.poly([1, 7, 10, 3, 15, 6, 6, 10], ROAD.light); q.poly([6, 10, 15, 6, 15, 12, 6, 16], ROAD.dark);
  q.line(1, 7, 10, 3, ROAD.hi); q.line(6, 10, 6, 15, ROAD.deep); q.rect(3, 9, 2, 1, ROAD.dark); q.px(8, 5, '#7f9450'); q.px(9, 5, '#a7bd72'); q.px(9, 6, '#7f9450');
}, INK);
/** Stones just under and just out of the shallows. */
T.wet_rubble = (p, _f, v = 0) => {
  for (const [x, y, r] of v ? [[4, 6, 2.6], [11, 10, 2]] as const : [[5, 10, 2.4], [11, 5, 1.8], [13, 12, 1.4]] as const) {
    p.ell(x + 0.5, y + 1.6, r + 1.8, r * 0.7 + 0.8, '#5f9db880'); p.ell(x + 0.5, y, r, r * 0.8, ROAD.base); p.rect(x - 1, y - Math.round(r * 0.8), Math.max(2, r), 1, ROAD.hi); p.px(x + r - 1, y, ROAD.dark);
    p.rect(x - r, y + 1, r * 2 + 1, 1, mix(ROAD.dark, WET, 0.5)); p.rect(x - r - 1, y + 2, 2, 1, FOAM); p.rect(x + r - 1, y + 2, 2, 1, FOAM); p.px(x, y + 2, FOAM);
  }
};
TILE_VARIANTS.wet_rubble = 2;
/** Paving stones that lie by themselves in the mud where a road gives out; `_w`: the road is on the east side. */
T.paving_loose = (p, _f, v = 0) => {
  for (const [x, y, w, h] of [[[11, 1, 5, 4], [12, 7, 4, 3], [6, 9, 4, 3], [10, 12, 5, 3], [3, 3, 3, 2]], [[12, 0, 4, 3], [9, 5, 5, 4], [12, 11, 4, 4], [3, 11, 4, 3]], [[11, 2, 5, 3], [5, 4, 4, 3], [11, 8, 5, 4], [7, 13, 4, 2]]][v % 3]!) {
    p.rect(x!, y! + 1, w! + 1, h!, '#5a4230'); p.rect(x!, y!, w!, h!, ROAD.base); p.rect(x!, y!, w!, 1, ROAD.light); p.px(x!, y!, ROAD.hi); p.rect(x! + w! - 1, y! + 1, 1, h! - 1, ROAD.dark);
  }
};
TILE_VARIANTS.paving_loose = 3;
/** A flat stone with stubs of candles on it, all burning toward the same side. */
T.candle_stubs = (p, f, v = 0) => {
  p.ell(8, 13, 7.4, 2.6, '#1f1a2440');
  piece(p, (q) => { q.poly([1, 11, 4, 9, 13, 9, 15, 11, 14, 14, 3, 14], ROAD.base); q.poly([1, 11, 4, 9, 13, 9, 15, 11, 12, 12, 4, 12], ROAD.light); q.line(4, 9, 12, 9, ROAD.hi); }, ROAD.deep);
  for (const [x, y, h] of [[[4, 11, 5], [8, 10, 2], [11, 11, 3]], [[5, 11, 2], [9, 11, 6]], [[4, 10, 3], [7, 11, 1], [11, 10, 4]]][v % 3]! as [number, number, number][]) {
    p.rect(x - 1, y, 4, 1, '#d8cba8'); p.rect(x, y - h, 2, h + 1, '#efe6c8'); p.rect(x + 1, y - h, 1, h + 1, '#c4b48c'); p.px(x, y - h, '#fffbe6');
    p.px(x, y - h - 1, '#3a2a20'); p.px(x + 1, y - h - 2, '#ffd27a'); p.px(x + 1, y - h - 1, '#f1a64e'); p.px(x + 2, y - h - 3 + (f % 2), '#fff1b0');
  }
};
TILE_VARIANTS.candle_stubs = 3;
/** The floor of a house that is no longer there: clay tiles, bleached, some gone. */
T.hearth_floor = (p, _f, v = 0) => {
  p.fill('#a88570');
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const x = i * 8, y = j * 8, h = hash(i + v * 2, j, 531);
    p.rect(x, y, 7, 7, h < 0.3 ? '#a17c67' : h > 0.7 ? '#b8957d' : '#ae8a74'); p.rect(x, y, 7, 1, '#c4a48b'); p.px(x, y + 1, '#c4a48b'); p.rect(x + 7, y, 1, 8, '#7b5d56'); p.rect(x, y + 7, 8, 1, '#7b5d56');
  }
  if (v === 1) { p.rect(3, 3, 2, 1, '#8f6e5e'); p.px(12, 11, '#8f6e5e'); p.px(13, 12, '#8f6e5e'); }
  if (v === 2) { p.line(1, 2, 5, 5, '#7b5d56'); p.line(5, 5, 4, 7, '#7b5d56'); }
  if (v === 3) { p.line(15, 9, 11, 12, '#7b5d56'); p.px(10, 14, '#7b5d56'); p.px(11, 13, '#c4a48b'); }
};
TILE_VARIANTS.hearth_floor = 4;
/** Where the floor meets the violet grass, tiles are missing or split, each edge in its own way; growth has come up in the gaps. */
{
  const floor = T.hearth_floor!, mine = new Set<string>();
  joinBy('hearth_floor', (map, x, y) => {
    const out = (i: number, j: number): boolean => at(map, 'ground', x + i, y + j) !== 'hearth_floor';
    let key = '';
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const h = hash(x * 2 + i, y * 2 + j, 533), side = out(i ? 1 : -1, 0), end = out(0, j ? 1 : -1);
      key += (side && end ? h < 0.75 : side || end ? h < 0.36 : false) ? '1' : (side || end) && h < 0.62 ? (h < 0.5 ? '2' : '3') : '0';
    }
    const v = Math.floor(hash(x, y, 534) * 4);
    if (key === '0000') return 'hearth_floor';
    const id = `hearth~${key}${v}`;
    if (!mine.has(id)) {
      mine.add(id);
      T[id] = (p, f) => {
        const grass = new Pix(16, 16);
        T.veil_grass!(grass, 0, 0);
        floor(p, f, v);
        [...key].forEach((k, n) => {
          if (k === '0') return;
          const x0 = (n % 2) * 8, y0 = (n >> 1) * 8;
          // gone: all of it; split: a corner, along a crooked line
          const off = (a: number, b: number): boolean => k === '1' || (k === '2' ? a * 0.8 + (7 - b) < 6 + (b & 1) : (7 - a) + (7 - b) * 0.7 < 6.4 - (a & 1));
          for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) if (off(a, b)) p.px(x0 + a, y0 + b, b > 0 && off(a, b - 1) ? (a > 0 && off(a - 1, b) ? grass.get(x0 + a, y0 + b) : '#4a3360') : '#3a2850');
        });
      };
    }
    return id;
  });
}
/** What is left of a window: a hole in the wall with its sill, the dark behind it. */
T.ruin_window = (p) => {
  T.ruin_wall!(p, 0, 0);
  // (one looks out on the violet grass behind the wall)
  piece(p, (q) => { q.rect(4, 3, 8, 8, '#5c4170'); q.rect(4, 3, 8, 2, '#4a3360'); q.rect(4, 3, 2, 8, '#46304f'); }, '#5f6458'); p.rect(3, 11, 10, 2, '#b9beac'); p.rect(3, 11, 10, 1, '#d8dcc8'); p.rect(3, 13, 10, 1, '#4a5048');
  for (const [x, y, c] of [[7, 8, '#3b9aa3'], [6, 7, '#65c7c9'], [8, 7, '#65c7c9'], [7, 7, '#3b9aa3'], [7, 6, '#65c7c9'], [10, 9, '#8f6aa8'], [9, 10, '#7a5a92'], [11, 10, '#7a5a92'], [10, 10, '#8f6aa8']] as const) p.px(x, y, c);
};
/** The wire on a wall: a run that is torn at its left end, and the box where it turns down to the coil. */
T.wire_torn = (p) => {
  p.rect(5, 8, 11, 3, '#c4693e'); p.rect(5, 8, 11, 1, '#eb9a52'); p.rect(5, 10, 11, 1, '#7a3a2a'); p.rect(5, 11, 11, 1, '#2a2140');
  p.rect(11, 7, 2, 5, '#7a3a2a'); p.px(11, 7, '#eb9a52'); p.px(4, 8, '#eb9a52'); p.px(3, 7, '#eb9a52'); p.px(4, 10, '#c4693e'); p.px(3, 11, '#c4693e'); p.px(3, 12, '#7a3a2a'); p.px(4, 9, INK); p.px(8, 9, '#7fae8a');
};
T.wire_box = (p, f) => {
  p.rect(0, 8, 5, 3, '#c4693e'); p.rect(0, 8, 5, 1, '#eb9a52'); p.rect(0, 10, 5, 1, '#7a3a2a'); p.rect(7, 12, 3, 4, '#c4693e'); p.rect(7, 12, 1, 4, '#eb9a52'); p.rect(9, 12, 1, 4, '#7a3a2a');
  piece(p, (q) => { q.rect(4, 5, 9, 8, '#c4693e'); q.rect(4, 5, 9, 1, '#ffd79a'); q.rect(4, 5, 1, 8, '#eb9a52'); q.rect(12, 6, 1, 7, '#7a3a2a'); q.rect(4, 12, 9, 1, '#7a3a2a'); q.rect(6, 7, 5, 3, f ? '#4a3a44' : '#3a2f3a'); q.px(6, 7, '#8fa3b0'); }, INK);
};
/** The older boards of the walk: grey, uneven, one plank gone. */
T.boards_old = (p, _f, v = 0) => {
  p.fill('#2f3a2c');
  p.rect(2, 0, 2, 16, '#4a3d30'); p.rect(12, 0, 2, 16, '#4a3d30');
  for (let i = 0; i < 4; i++) {
    const y = i * 4, a = Math.floor(hash(i, v, 541) * 2), b = Math.floor(hash(i, v, 542) * 2), c = ['#7d6a54', '#73614d', '#87745c'][Math.floor(hash(i, v, 543) * 3)]!;
    if (i === (v ? 1 : 2)) { p.rect(a, y, 6 - v, 3, c); p.rect(a, y, 6 - v, 1, '#a08c70'); p.px(a + 6 - v, y + 1, c); p.px(1, y + 3, '#241f1c'); continue; }
    p.rect(a, y, 16 - a - b, 3, c); p.rect(a, y, 16 - a - b, 1, '#a08c70'); p.rect(a, y + 3, 16 - a - b, 1, '#2a2420'); p.px(3, y + 1, '#3a2f28'); p.px(12, y + 1, '#3a2f28'); p.rect(6 + i, y + 2, 4, 1, darken(c, 0.2));
  }
  p.px(5, 1, '#7f9450'); p.px(6, 1, '#7f9450'); p.px(9, v ? 13 : 5, '#7f9450');
};
TILE_VARIANTS.boards_old = 2;

// ================================================================ the crystals that lean
/** One great splinter over two cells: three planes from tip to foot, clods of the ground it broke through. */
const splinter = new Pix(16, 32);
{
  const C = { base: '#a78fe0', lit: '#efe8ff', dark: '#6a4fa8', ink: '#3f2d6e' }, p = splinter;
  piece(p, (q) => {
    q.poly([1.5, 30, 10, 6, 14.6, 1, 13.6, 14, 11.4, 30], C.base); q.poly([1.5, 30, 10, 6, 14.6, 1, 10.4, 12, 5.4, 30], C.lit); q.poly([11.4, 30, 13.6, 14, 14.6, 1, 12.2, 13, 8.8, 30], C.dark);
    q.line(8, 14, 6, 21, '#ffffff');
  }, C.ink);
  piece(p, (q) => { q.poly([9, 31, 13, 21, 15.4, 24, 14.6, 31], C.dark); q.poly([9, 31, 13, 21, 13, 31], C.base); q.poly([0.6, 31, 2.4, 25, 4.6, 27.6, 4.6, 31], C.base); q.line(2, 26, 1, 30, C.lit); }, C.ink);
  for (let x = 0; x < 16; x++) { const h = 30 + Math.floor(hash(x >> 1, 1, 551) * 2); for (let y = h; y < 32; y++) p.px(x, y, y === h ? '#7a5f98' : '#46305c'); }
}
for (const [id, y0] of [['lean', 16], ['lean_top', 0]] as const) { T[id] = (p) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, splinter.get(x, y + y0)); }; delete TILE_VARIANTS[id]; }
/** Where the milestone after the last stood: its foot, broad and pale, with the square hole it was let into. */
T.milestone_slab = (p) => {
  p.rect(2, 15, 13, 1, '#2f3a2c55');
  piece(p, (q) => {
    q.rect(1, 5, 14, 7, ROAD.light); q.rect(1, 5, 14, 1, ROAD.hi); q.rect(1, 5, 1, 7, ROAD.hi); q.rect(14, 6, 1, 6, ROAD.base);
    q.rect(1, 12, 14, 2, ROAD.dark); q.rect(1, 12, 13, 1, ROAD.base);
  }, INK);
  p.rect(5, 7, 6, 4, INK); p.rect(6, 8, 5, 3, ROAD.deep); p.rect(5, 11, 6, 1, ROAD.hi);
  p.px(3, 9, ROAD.base); p.px(12, 7, ROAD.base); p.px(13, 9, ROAD.base); p.px(0, 14, '#a7bd72'); p.px(1, 15, '#7f9450'); p.px(15, 14, '#7f9450');
};
/** Milestones: low blocks of the road's own stone, as many notches as miles are left. The last one has none, and has tipped. */
for (const n of [0, 1, 2, 3]) T[`milestone_${n}`] = (p) => {
  const y0 = n === 3 ? 4 : n === 2 ? 5 : 6, x0 = n === 2 ? 3 : 2;
  p.rect(x0 + 2, 15, 12, 1, '#2f3a2c55');
  if (n === 0) {
    piece(p, (q) => { q.poly([1, 12, 4, 6, 13, 5, 15, 8, 13, 14, 3, 15], ROAD.base); q.poly([1, 12, 4, 6, 13, 5, 11, 9, 3, 11], ROAD.light); q.poly([11, 9, 13, 5, 15, 8, 13, 14, 11, 14], ROAD.dark); q.line(4, 6, 12, 5, ROAD.hi); }, INK);
    green(p, [[4, 6, 4]]); p.px(9, 11, ROAD.dark); p.px(8, 12, ROAD.dark);
  } else {
    piece(p, (q) => { q.rect(x0, y0 + 2, 12, 13 - y0, ROAD.base); q.rect(x0 + 1, y0, 10, 2, ROAD.light); q.rect(x0, y0 + 2, 12, 1, ROAD.light); q.rect(x0 + 1, y0, 10, 1, ROAD.hi); q.rect(x0, y0 + 2, 1, 12 - y0, ROAD.hi); q.rect(x0 + 10, y0 + 3, 2, 12 - y0, ROAD.dark); q.rect(x0, 14, 12, 1, ROAD.dark); }, INK);
    for (let i = 0; i < n; i++) { const x = x0 + 6 - n * 1.5 + i * 3; p.rect(x, y0 + 4, 1, 5, ROAD.deep); p.rect(x + 1, y0 + 4, 1, 5, ROAD.hi); }
    p.px(x0 - 1, 15, '#7f9450'); p.px(x0, 14, '#a7bd72'); p.px(x0 + 12, 15, '#7f9450');
  }
};
