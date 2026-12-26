// Small things that were made for rooms, in the form they have in the open:
// lamps on a pole, on a bracket or adrift over the bog, the builders' copper
// cable lying on bare ground, arches between the piers of a causeway, and a few
// more pieces the screens of the overworld ask for.

import { hash, mix, Pix } from './draw';
import { OAK, piece } from './south';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const INK = '#1f1a24';

// ---------------------------------------------------------------- lamps
/** A lantern whose ring is at (x, y), with a glow that breathes. */
function lamp(p: Pix, x: number, y: number, f: number): void {
  for (let j = -2; j < 12; j++) for (let i = -7; i < 8; i++) { const r = Math.hypot(i, j - 5); if (r < (f ? 6.8 : 6) && !p.get(x + i, y + j)) p.px(x + i, y + j, r < 4 ? '#ffd27a50' : '#ffd27a26'); }
  piece(p, (q) => {
    q.px(x, y, '#a7a1b2'); q.rect(x - 1, y + 1, 3, 1, '#726c80'); q.rect(x - 2, y + 2, 5, 1, '#a7a1b2');
    q.rect(x - 2, y + 3, 5, 4, '#2c2835'); q.rect(x - 1, y + 3, 3, 4, f ? '#ffd27a' : '#f1a64e'); q.rect(x - 1, y + 4, 2, 2, '#fff3c0');
    q.rect(x - 2, y + 7, 5, 1, '#4a4556');
  }, INK);
}
T.lantern_pole = (p, f) => {
  piece(p, (q) => { q.rect(3, 1, 2, 14, OAK.base); q.rect(3, 1, 1, 14, OAK.hi); q.rect(2, 14, 4, 2, '#8b8890'); q.px(2, 14, '#d6d3d6'); q.rect(5, 1, 7, 1, OAK.base); q.px(5, 1, OAK.hi); q.px(6, 3, OAK.dark); q.px(5, 4, OAK.dark); q.px(7, 2, OAK.dark); }, INK);
  lamp(p, 11, 3, f);
};
/** An iron arm out of a wall, or under an eave; the lamp hangs free of it. */
T.lantern_wall = (p, f) => {
  piece(p, (q) => { q.rect(3, 1, 2, 6, '#4a4556'); q.px(3, 1, '#a7a1b2'); q.rect(5, 2, 6, 1, '#726c80'); q.px(6, 4, '#4a4556'); q.px(5, 5, '#4a4556'); q.px(7, 3, '#4a4556'); }, INK);
  lamp(p, 10, 4, f);
};
/** A light that nobody carries. */
T.wisp_lamp = (p, f) => {
  const y0 = f ? 5 : 6;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const r = Math.hypot(x - 7.5, (y - y0 - 0.5) * 1.1); if (r < 6.6) p.px(x, y, r < 3.8 ? '#bff3d066' : '#bff3d02a'); }
  p.ell(8, y0 + 1, 2.4, 2.6, '#9fe6bd'); p.ell(7.6, y0 + 0.8, 1.6, 1.8, '#f3fff0');
  p.px(7, y0 - 3, '#9fe6bd'); p.px(8, y0 - 2, '#d8fbe0'); p.px(f ? 9 : 6, y0 - 4, '#9fe6bd90');
  p.rect(5, 14, 6, 1, '#bff3d058'); p.rect(6, 15, 3, 1, '#bff3d034');
};

// ---------------------------------------------------------------- the copper cable
const CU = ['#6b2f1d', '#cc6c36', '#ffd79a', '#9a4a28'] as const;
/** `cable_<mask>`: 1 up, 2 right, 4 down, 8 left. A plate only where it ends or branches; `torn`: pulled apart. */
function cable(p: Pix, mask: number, torn = false): void {
  const on = (x: number, y: number): void => { if (x < 0 || y < 0 || x > 15 || y > 15) return; p.px(x, y, CU[1]); };
  const run: [number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const sag = i > 2 && i < 7 ? 1 : 0;
    if (mask & 1 && !(torn && i > 6)) run.push([7 + (torn && i > 3 ? 1 : 0), i]);
    if (mask & 4) run.push([7, 7 + i]);
    if (mask & 2) run.push([7 + i, 7 + sag]);
    if (mask & 8) run.push([i, 7 + (i > 1 && i < 6 ? 1 : 0)]);
  }
  for (const [x, y] of run) { on(x, y); on(x + 1, y); on(x, y + 1); on(x + 1, y + 1); }
  // lit above and to the left, a dark line and a shade on the ground below
  const at = (x: number, y: number): boolean => p.get(x, y) === CU[1] || p.get(x, y) === CU[2] || p.get(x, y) === CU[3];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) === CU[1]) { if (y > 0 && !at(x, y - 1) || x > 0 && !at(x - 1, y)) p.px(x, y, (x + y) % 4 === 3 ? CU[1] : CU[2]); else if (y < 15 && !at(x, y + 1) || x < 15 && !at(x + 1, y)) p.px(x, y, CU[3]); }
  for (let y = 15; y >= 0; y--) for (let x = 15; x >= 0; x--) if (!at(x, y) && p.get(x, y) === null && ((y > 0 && at(x, y - 1)) || (x > 0 && at(x - 1, y)))) p.px(x, y, '#2a161480');
  const ways = [1, 2, 4, 8].filter((b) => mask & b).length;
  if (!torn && ways !== 2) piece(p, (q) => { q.rect(4, 5, 8, 7, '#9a4a28'); q.rect(4, 5, 8, 5, '#cc6c36'); q.rect(4, 5, 8, 1, '#ffd79a'); q.rect(6, 7, 3, 2, '#ffe9b8'); q.px(8, 8, '#eb9a52'); }, '#3a1a14');
  if (torn) for (const [x, y] of [[6, 7], [5, 9], [8, 8], [9, 10], [11, 9]] as const) { p.px(x, y, CU[1]); p.px(x, y - 1, CU[2]); }
}
for (let m = 1; m < 16; m++) T[`cable_${m}`] = (p) => cable(p, m);
/** The cable comes from above and goes under a drift of sand. */
T.cable_buried = (p) => {
  cable(p, 1, true);
  for (let y = 3; y < 14; y++) for (let x = 0; x < 16; x++) {
    const u = (x + 0.5 - 8.5) / 7.5, k = Math.sqrt(Math.max(0, 1 - u * u)), top = Math.round(10 - 6 * k * (0.86 + Math.sin(x * 0.7) * 0.14)), low = Math.round(10 + 3 * k);
    if (y >= top && y < low && k > 0) p.px(x, y, y === top ? '#f7dfab' : y < top + 3 && x < 10 ? '#e9c68a' : y >= low - 1 || x > 13 ? '#b98a54' : x > 10 ? '#cc9c58' : '#dbad68');
    else if (p.get(x, y) !== null && y > 8) p.px(x, y, null);
  }
};

// ---------------------------------------------------------------- arches over water
/** One arch between two piers: a coping, wedge stones round the opening, the water going through beneath. */
function arch(p: Pix): void {
  const cx = 8, foot = 15.4, r = 6.2, R = 9.4;
  for (let y = 1; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x + 0.5 - cx, dy = foot - y - 0.5, d = Math.hypot(dx, dy);
    if (d < r) { p.px(x, y, d > r - 1.4 ? (dx < 0 ? '#1c2a3c' : '#2d4256') : dy > 3 ? '#16263a99' : '#16263a55'); continue; }
    if (d < R) {
      const a = Math.floor((Math.atan2(dy, dx) / Math.PI) * 7), b = Math.floor((Math.atan2(dy, dx + 1) / Math.PI) * 7), c = Math.floor((Math.atan2(dy - 1, dx) / Math.PI) * 7);
      p.px(x, y, a !== b || a !== c ? '#5e5c5a' : a === 3 ? '#d9d2c0' : dx < 0 ? '#bdb6a6' : '#a09a8d');
    } else p.px(x, y, y % 5 === 4 || (x + Math.floor(y / 5) * 4) % 8 === 7 ? '#6f6b66' : '#8f8a80');
  }
  const w = 16;
  p.rect(0, 1, w, 4, '#c9c1b0'); p.rect(0, 1, w, 1, '#ece4d0'); p.rect(0, 4, w, 1, '#75706a'); p.rect(0, 0, w, 1, '#38343a'); p.px(5, 2, '#a09a8d'); p.px(5, 3, '#a09a8d');
  p.px(12, 2, '#a09a8d'); p.px(12, 3, '#a09a8d');
}
T.arch_top = arch;

// ---------------------------------------------------------------- singles
/** Lily leaves grown into one mat: too thick to swim through, too soft to stand on. */
const mat = (flowers: boolean) => (p: Pix, _f: number, v = 0): void => {
  // (The leaves keep inside the tile: a mat has a scalloped edge wherever it stops.)
  const pads = v === 1 ? [[4, 3.6, 3.4], [11.4, 3.4, 3.2], [8, 8, 3.6], [2.8, 10.6, 2.6], [13, 11, 2.8], [8, 13.2, 2.8]] : v === 2 ? [[8, 3.6, 3.6], [2.8, 6.4, 2.6], [13, 7.6, 2.8], [6.4, 11, 3.8], [12.4, 13, 2.6]] : [[4.2, 4, 3.8], [12, 4.4, 3.4], [3, 11.4, 2.8], [9.4, 11, 3.8], [14, 9.6, 1.8]];
  for (const [x, y, r] of pads as [number, number, number][]) {
    const notch = hash(Math.round(x * 3), Math.round(y * 5), 77) * 6.28;
    piece(p, (q) => {
      for (let j = Math.floor(y - r); j < y + r; j++) for (let i = Math.floor(x - r); i < x + r; i++) {
        const dx = i + 0.5 - x, dy = (j + 0.5 - y) * 1.35, d = Math.hypot(dx, dy); if (d > r) continue;
        const a = Math.atan2(dy, dx) - notch, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        if (off < 0.28 && d > 0.8) continue;
        q.px(i, j, d > r - 1.1 ? (dx + dy < 0 ? '#b5d989' : '#4a8a55') : dx * 0.7 + dy < -0.6 ? '#7fb868' : '#639f5b');
      }
    }, '#1f4a48');
  }
  if (flowers) for (const [x, y] of v === 1 ? [[7, 7], [12, 13]] as const : [[9, 9], [4, 3]] as const) { p.rect(x - 2, y - 1, 5, 3, '#e8b8c8'); p.rect(x - 1, y - 2, 3, 4, '#ffffff'); p.px(x - 2, y - 1, '#ffffff'); p.px(x + 2, y - 1, '#fbe3ea'); p.px(x, y, '#f9d77a'); p.px(x, y + 2, '#b06a86'); p.px(x - 1, y + 2, '#b06a86'); p.px(x + 1, y + 2, '#b06a86'); }
};
T.lily_mat = mat(false); T.lily_mat_flower = mat(true);
TILE_VARIANTS.lily_mat = 3; TILE_VARIANTS.lily_mat_flower = 2;

/** Paving with snow lying on it; the higher the number, the less of it shows. */
for (const n of [0, 1, 2]) T[`snow_flags_${n}`] = (p) => {
  const slabs: readonly (readonly [number, number, number, number])[] = [[1, 1, 7, 6], [9, 0, 6, 7], [0, 8, 6, 7], [7, 8, 8, 6]];
  slabs.forEach(([x, y, w, h], i) => {
    if ((n === 1 && i === 1) || (n === 2 && i !== 0 && i !== 3)) return;
    p.rect(x, y, w, h, '#8291a8'); p.rect(x, y, w, 1, '#b4c2d2'); p.rect(x, y, 1, h, '#b4c2d2'); p.rect(x, y + h - 1, w, 1, '#5c6a83'); p.rect(x + w - 1, y, 1, h, '#5c6a83');
    p.px(x, y + h - 1, '#e6f1f2'); p.px(x + w - 1, y, '#e6f1f2');
    for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) if (Math.hypot(k - (i % 2 ? w : 0), (j - (i < 2 ? 0 : h)) * 1.2) < 2.4 + n * 1.3 + Math.sin(k * 1.7 + i)) p.px(x + k, y + j, '#f1f7f7');
  });
};
/** The lid of a grave, pushed off and lying askew on the grass. */
T.grave_slab = (p) => {
  for (let y = 5; y < 16; y++) for (let x = 3; x < 16; x++) if (x - 3 + (15 - y) < 20 && y > 15 - (x + 6)) p.px(x, y, '#1f1a2440');
  piece(p, (q) => { q.poly([1, 5, 11, 2, 15, 11, 5, 14], '#aeabb2'); q.poly([1, 5, 5, 14, 5, 16, 1, 7], '#605d68'); q.poly([5, 14, 15, 11, 15, 13, 5, 16], '#77747f'); q.line(1, 5, 11, 2, '#dedbdd'); q.line(1, 5, 5, 13, '#cfccd2'); q.line(6, 6, 10, 11, '#77747f'); q.line(5, 9, 10, 7, '#77747f'); }, '#2b2833');
};
/** Stumps of the old bridge in the lava: black stone, hot where it stands in the melt. */
T.bridge_stubs = (p, _f, v = 0) => {
  for (const [x, y, h, w] of v === 1 ? [[9, 6, 6, 5], [2, 11, 4, 4], [11, 14, 3, 3]] as const : v === 2 ? [[4, 9, 3, 6], [12, 13, 5, 3]] as const : [[2, 6, 5, 4], [6, 13, 6, 5], [12, 5, 2, 3]] as const) {
    p.rect(x - 1, y, w + 2, 2, '#fff3c0'); p.rect(x - 1, y + 1, w + 2, 1, '#fbe08a');
    piece(p, (q) => { q.rect(x, y - h + 1, w, h, '#40384a'); q.rect(x, y - h + 1, w, 2, '#8a8096'); q.rect(x + w - 1, y - h + 2, 1, h - 1, '#2a2530'); q.px(x + 1, y - h + 2, '#5d5466'); q.rect(x, y, w, 1, '#a8432a'); }, '#16131b');
  }
};
TILE_VARIANTS.bridge_stubs = 3;
/** What is left of the hearth's chimney breast: a cold grate among fallen bricks. */
T.hearth_cold = (p) => {
  piece(p, (q) => {
    q.poly([1, 15, 1, 5, 3, 2, 6, 4, 9, 1, 13, 3, 15, 7, 15, 15], '#8f8a80');
    q.map((x, y) => (y % 4 === 3 || (x + (Math.floor(y / 4) % 2) * 3) % 6 === 5 ? '#5e5c5a' : y % 4 === 0 ? '#bdb6a6' : x > 12 ? '#75706a' : undefined));
    q.rect(4, 7, 8, 8, '#17131a'); q.rect(4, 6, 8, 1, '#bdb6a6'); q.rect(4, 14, 8, 1, '#5e5c5a');
  }, INK);
  p.rect(5, 12, 6, 2, '#4d4850'); p.px(6, 11, '#6e6872'); p.px(9, 11, '#6e6872'); p.line(5, 11, 9, 9, '#3a2a22'); p.line(6, 9, 10, 11, '#4a3527');
};
/** The winch the bridge of the Undermines hung from: a post, a gear, and the cable that has run off its drum. */
T.winch_post = (p) => {
  piece(p, (q) => { q.rect(3, 2, 3, 13, OAK.base); q.rect(3, 2, 1, 13, OAK.hi); q.rect(5, 3, 1, 12, OAK.dark); q.rect(11, 2, 3, 13, OAK.base); q.rect(11, 2, 1, 13, OAK.hi); q.rect(13, 3, 1, 12, OAK.dark); q.rect(1, 1, 14, 2, OAK.light); q.rect(1, 1, 14, 1, OAK.hi); q.rect(1, 14, 14, 2, OAK.base); q.rect(1, 14, 14, 1, OAK.light); }, INK);
  piece(p, (q) => { for (let a = 0; a < 8; a++) q.rect(8 + Math.cos(a * 0.785) * 4.6 - 0.5, 8 + Math.sin(a * 0.785) * 4.6 - 0.5, 2, 2, a > 3 && a < 7 ? '#efc561' : '#99672b'); q.ball(8.5, 8.5, 4, 4, '#cf9a3c', '#99672b', '#fdeba6'); q.ell(8.5, 8.5, 1.4, 1.4, '#2c2030'); }, INK);
  p.line(13, 9, 15, 11, '#c9ae7e'); p.line(13, 10, 15, 12, mix('#c9ae7e', INK, 0.5));
};
