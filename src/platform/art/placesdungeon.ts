// What is left in the dungeons and beyond the gateway of the people who lived there. (Where each stands and what it
// has to say without a word: docs/ASSETS.md; the cells: src/core/placepics.ts.)

import { box, COPPER, dust, hash, INK, IRON, leaf, LEATHER, lines, mix, PAPER, piece, Pix, post, shade, type Paint, type Tone } from './placeskit';
import { FRESH, LEAF, limb, lump, OAK, STONE, TIMBER } from './south';

const MOSSY: Tone = { deep: '#3f463f', dark: '#5d6655', base: '#838b74', light: '#a9b094', hi: '#d0d4b4' };
const GLASS: Tone = { deep: '#1f6a62', dark: '#3f9a86', base: '#6fcaa8', light: '#a8ecc8', hi: '#e6fff0' };
const RED: Tone = { deep: '#7a1f2a', dark: '#a8303a', base: '#d6484a', light: '#f07a66', hi: '#ffb498' };
const ASH: Tone = { deep: '#5c5a64', dark: '#7c7a84', base: '#a09ea6', light: '#c0bec4', hi: '#dedce0' };
const PALE: Tone = { deep: '#5a5274', dark: '#7d7499', base: '#a8a0c2', light: '#cfc8e2', hi: '#f1edfb' };

/** A bed of earth in a rim of stone, seen from above and in front. */
function bed(q: Pix, x: number, y: number, w: number, h: number, front: number): void {
  q.rect(x, y, w, h, MOSSY.base); q.rect(x, y, w, 1, MOSSY.hi); q.rect(x, y + 1, w, 1, MOSSY.light);
  q.rect(x + 2, y + 2, w - 4, h - front - 3, '#4a3428'); q.rect(x + 2, y + 2, w - 4, 1, '#2f2120');
  for (let j = y + 4; j < y + h - front - 1; j += 2) for (let i = x + 2; i < x + w - 2; i++) if (hash(i, j, 3) < 0.45) q.px(i, j, '#654a36');
  q.rect(x, y + h - front, w, front, MOSSY.base); q.rect(x, y + h - front - 1, w, 1, MOSSY.hi); q.rect(x, y + h - 1, w, 1, MOSSY.deep);
  for (let i = x + 5; i < x + w; i += 9) q.rect(i, y + h - front, 1, front, MOSSY.dark);
}
/** A cabbage or what has become of it. */
function plant(q: Pix, x: number, y: number, k: number): void {
  if (k === 0) { q.ball(x, y, 3.4, 2.8, LEAF.base, LEAF.dark, LEAF.light); q.px(x - 1, y - 1, LEAF.hi); q.px(x, y, LEAF.dark); q.px(x + 1, y - 1, LEAF.dark); }
  else { for (const [dx, h] of [[-2, 3], [0, 5], [2, 4]] as const) { q.line(x, y + 2, x + dx, y + 2 - h, k === 1 ? LEAF.base : '#a8884a'); q.px(x + dx, y + 1 - h, k === 1 ? LEAF.hi : '#d8bc74'); } }
}

export const DUNGEON_PLACES: Record<string, Paint> = {
  // ---------------------------------------------------------------- the Sanctuary
  /** Beds in rows, and the ring of a doorway stood right through the middle of them: whoever set it cut the beds in two. */
  stonebeds(p) {
    shade(p, 2, 46, 60);
    piece(p, (q) => { bed(q, 1, 7, 62, 14, 4); for (let i = 0; i < 5; i++) plant(q, [6, 13, 32, 51, 58][i]!, 12, [0, 1, 2, 0, 1][i]!); });
    piece(p, (q) => { bed(q, 1, 29, 62, 17, 5); for (let i = 0; i < 4; i++) { plant(q, [6, 13, 51, 58][i]!, 34, [1, 0, 0, 2][i]!); } });
    // the hole it was set into: earth and broken rim
    p.poly([12, 28, 52, 28, 55, 47, 10, 47], '#3a2a26');
    for (let y = 28; y < 47; y++) for (let x = 10; x < 55; x++) if (p.get(x, y) === '#3a2a26' && hash(x, y, 8) < 0.2) p.px(x, y, '#5a4234');
    piece(p, (q) => {
      for (let y = 0; y < 48; y++) for (let x = 12; x < 52; x++) {
        const nx = (x + 0.5 - 32) / 18.5, ny = (y + 0.5 - 24) / 22, d = Math.hypot(nx, ny), a = Math.atan2(ny, nx);
        if (d > 1 || d < 0.72) continue;
        const joint = Math.abs(((a / 6.283) * 14 + 14) % 1) < 0.09, lit = -(nx * 0.6 + ny * 0.8) * (d > 0.86 ? 1 : -0.5);
        q.px(x, y, joint ? STONE.deep : lit > 0.62 ? STONE.hi : lit > 0.15 ? STONE.light : lit > -0.4 ? STONE.base : STONE.dark);
        if (d > 0.82 && d < 0.88 && !joint) q.px(x, y, STONE.dark);
      }
      // the stone in its crown, and moss
      q.poly([28, 0, 36, 0, 35, 8, 29, 8], STONE.light); q.rect(28, 0, 8, 1, STONE.hi); q.rect(30, 3, 4, 3, '#4a5a6a'); q.px(31, 3, '#8fb4c4');
      for (const [x, y] of [[15, 16], [16, 13], [14, 20], [46, 9], [48, 12]] as const) { q.rect(x, y, 3, 2, '#6f9f52'); q.px(x, y, '#98c264'); }
    });
    for (const [x, y, r] of [[13, 44, 3], [52, 43, 3.4], [20, 46, 2]] as const) piece(p, (q) => lump(q, x, y - 1, r, r * 0.7, MOSSY, x));
  },
  /** Two pairs of garden gloves on the edge of a bed: one like ours, one long and very narrow. */
  glovebed(p) {
    shade(p, 2, 30, 28);
    piece(p, (q) => {
      bed(q, 1, 1, 30, 30, 17); plant(q, 6, 8, 1); plant(q, 13, 8, 0); plant(q, 19, 8, 2); plant(q, 26, 8, 0);
      q.rect(1, 14, 30, 12, MOSSY.light); q.rect(1, 14, 30, 1, MOSSY.hi); q.rect(1, 26, 30, 1, MOSSY.deep); for (const x of [9, 23]) q.rect(x, 15, 1, 11, MOSSY.base);
    });
    // Cuffs up, fingers down: ours four short ones and a thumb, theirs three as long as the hand.
    const O: Record<string, string> = { a: LEATHER.hi, b: LEATHER.light, c: LEATHER.base, d: LEATHER.dark, k: '#3a2018' };
    const ours = ['.kkkkk..', 'kaabbdk.', 'kddddddk', 'kabbbcdk', 'kabbbcdkk', 'kabbbcdcdk', 'kabkbkckdk', 'kabkbkckkk', 'kabkbkck..', '.kk.kk.k..'];
    const theirs = ['.kkk..', 'kabdk.', 'kdddk.', 'kabck.', 'kabck.', 'kabckk', 'kabcbk', 'kabckk', 'kakck.', 'kakck.', 'kakck.', 'kakck.', 'kakck.', '.k.k..'];
    const N: Record<string, string> = { a: '#ffffff', b: '#d8d0ee', c: '#a89cc8', d: '#7466a0', k: '#2c2444' };
    p.stamp(ours, O, 1, 15); p.stamp(ours, O, 10, 17); p.stamp(theirs, N, 20, 14); p.stamp(theirs, N, 25, 16);
  },
  /** A small pot burst by its roots; out of it a vine with leaves of green glass goes up the whole wall. */
  potvine(p) {
    const stem = (pts: number[]): void => { limb(p, pts, 1.1, 0.7, { deep: '#1a4a44', dark: '#23605a', base: '#2f7d70', light: '#4fa48c', hi: '#7fccac' }); };
    stem([24, 24, 23, 16, 27, 10, 24, 4]); stem([26, 12, 36, 11, 46, 7, 60, 9]); stem([24, 14, 14, 12, 4, 6]); stem([40, 10, 44, 13, 54, 13]);
    for (const [x, y, dx, dy, n] of [[22, 19, -1, -0.5, 5], [25, 17, 1, -0.4, 5], [27, 9, 1, -0.8, 5], [22, 8, -1, -0.6, 5], [33, 11, 0.5, 1, 4], [38, 10, 0.4, -1, 4], [46, 7, 0.8, -0.8, 4], [50, 13, 0.4, 1, 3], [56, 9, 0.6, 1, 4], [59, 9, 1, -0.6, 4], [15, 12, -0.4, 1, 4], [12, 11, 0.3, -1, 4], [6, 7, -0.6, 1, 4], [5, 6, -1, -0.6, 3]] as const) {
      const l = new Pix(p.w, p.h); leaf(l, x, y, dx, dy, n, 1.7, GLASS); l.outline('#17413c'); l.d.forEach((c, i) => { if (c != null && !(c === '#17413c' && Math.floor(i / p.w) < 1)) p.d[i] = c; });
    }
    for (const [x, y] of [[30, 6], [43, 5], [9, 9], [53, 11], [18, 15]] as const) piece(p, (q) => {
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) { q.rect(x + dx - 1, y + dy - 1, 2, 2, dy < 0 || dx < 0 ? '#f08cc8' : '#c8509c'); }
      q.rect(x - 1, y - 1, 2, 2, '#fff2a8');
    }, '#5a2048');
    // the pot: one shard has come away, the roots stand out
    shade(p, 17, 30, 16);
    piece(p, (q) => {
      q.poly([18, 21, 32, 21, 30, 31, 20, 31], '#c26a44'); q.rect(17, 20, 16, 3, '#e08a5c'); q.rect(17, 20, 16, 1, '#ffc090'); q.rect(28, 23, 2, 7, '#8a4028'); q.rect(20, 23, 1, 7, '#e59a6c');
      q.poly([22, 22, 27, 20, 28, 30, 24, 28], '#3a2622');
    });
    for (const pts of [[25, 23, 27, 27, 31, 29, 37, 30], [24, 24, 24, 28, 20, 31, 13, 30], [26, 24, 25, 31]]) limb(p, pts, 1, 0.6, { deep: '#7a6a48', dark: '#9a8a5c', base: '#c8b884', light: '#e4d8ac', hi: '#fff4d0' });
    piece(p, (q) => { q.poly([35, 26, 40, 25, 41, 29, 37, 30], '#c26a44'); q.rect(36, 26, 3, 1, '#ffc090'); });
  },
  // ---------------------------------------------------------------- the Palace
  /** A long table in a hand of water: every second chair is tall and narrow, every second plate is wood. */
  feasttable(p) {
    // chairs behind it
    for (let i = 0; i < 6; i++) {
      const x = i * 16;
      piece(p, (q) => {
        if (i % 2 === 0) { box(q, x + 3, 7, 10, 12, OAK); q.rect(x + 5, 10, 6, 6, OAK.deep); q.rect(x + 5, 10, 2, 6, OAK.dark); q.rect(x + 9, 10, 2, 6, OAK.dark); post(q, x + 2, 5, 2, 14, OAK); post(q, x + 12, 5, 2, 14, OAK); }
        else { post(q, x + 5, 0, 2, 19, PALE); post(q, x + 9, 0, 2, 19, PALE); q.rect(x + 7, 2, 2, 17, PALE.dark); q.rect(x + 7, 1, 2, 1, PALE.hi); q.rect(x + 6, 6, 4, 1, PALE.light); q.rect(x + 6, 11, 4, 1, PALE.light); }
      });
    }
    // the table
    piece(p, (q) => {
      q.rect(1, 16, 94, 9, TIMBER.light); q.rect(1, 16, 94, 1, TIMBER.hi); q.rect(1, 20, 94, 1, TIMBER.base); q.rect(1, 25, 94, 3, TIMBER.dark); q.rect(1, 25, 94, 1, TIMBER.base); q.rect(1, 27, 94, 1, TIMBER.deep);
      for (let i = 0; i < 94; i++) if (hash(i >> 2, 2, 7) < 0.3) q.px(1 + i, 18 + (i % 5), TIMBER.base);
      for (const x of [3, 33, 61, 90]) post(q, x, 28, 3, 4, TIMBER);
    });
    for (let i = 0; i < 6; i++) {
      const x = i * 16 + 8;
      if (i % 2 === 0) { p.ell(x, 20.5, 5, 3.4, '#6f8494'); p.ell(x, 20, 5, 3.2, '#f2f4ee'); p.ell(x, 20, 3, 1.7, '#c4d2d8'); p.px(x - 3, 18, '#ffffff'); }
      else { p.ell(x, 20.5, 5, 3.4, '#4a2c1c'); p.ell(x, 20, 5, 3.2, '#b8783e'); p.ell(x, 20, 3, 1.7, '#8a5228'); p.px(x - 3, 18, '#e8b070'); p.px(x, 20, '#a5683a'); }
    }
    for (const x of [16, 48, 80]) { p.rect(x - 1, 17, 2, 5, '#c8a04a'); p.px(x - 1, 17, '#fff0b0'); p.rect(x - 2, 22, 4, 1, '#8a6428'); }
    // the water round its legs
    for (let x = 0; x < 96; x++) { const w = Math.sin(x * 0.6) + Math.sin(x * 0.23 + 2); p.px(x, 31, w > 0.3 ? '#bfe6ea' : '#5a9cb0'); if (w > 1) p.px(x, 30, '#e8fbfa'); }
  },
  /** Trunks packed to leave, and the line of the water on the wall far above their lids. */
  trunks(p) {
    for (let x = 0; x < 32; x++) { for (let y = 5; y < 16; y++) if ((x + y) % 2 === 0 || y > 7) p.px(x, y, y === 5 ? '#dfe8d8' : 'rgba(16,52,74,0.42)'); p.px(x, 5 + (hash(x >> 2, 1, 4) < 0.35 ? 1 : 0), '#e8efdc'); p.px(x, 6, '#20485a'); }
    for (const [x, n] of [[4, 4], [15, 6], [27, 3]] as const) for (let i = 0; i < n; i++) p.px(x + (i % 3 === 1 ? 1 : 0), 7 + i, i % 2 ? '#3f8a6a' : '#6fb48a');
    shade(p, 1, 30, 31);
    const trunk = (x: number, y: number, w: number, h: number, t: Tone): void => piece(p, (q) => {
      q.rect(x + 1, y, w - 2, 1, t.hi); box(q, x, y + 1, w, h - 1, t); q.rect(x, y + 5, w, 1, t.deep); q.rect(x + 1, y + 6, w - 2, 1, t.light);
      for (const k of [2, w - 4]) { q.rect(x + k, y, 2, h, '#c8a04a'); q.rect(x + k, y, 1, h, '#f0d080'); q.px(x + k, y + 5, '#6a4a20'); }
      q.rect(x + (w >> 1) - 1, y + 4, 3, 3, '#e0b850'); q.px(x + (w >> 1), y + 5, INK);
    });
    trunk(12, 10, 16, 11, LEATHER); trunk(1, 17, 15, 13, OAK); trunk(17, 19, 14, 11, { deep: '#263c40', dark: '#38585a', base: '#547c78', light: '#7ba69c', hi: '#b0d2c0' });
  },
  /** The lamp of the first memory in a niche, a little knitted cap over it. */
  lampcap(p) {
    p.rect(2, 4, 12, 11, INK); p.rect(3, 4, 10, 10, '#141019'); p.rect(2, 14, 12, 1, STONE.light); p.rect(2, 15, 12, 1, STONE.dark);
    p.rect(5, 12, 6, 2, '#b98a3c'); p.rect(5, 12, 6, 1, '#f0cc78'); p.rect(6, 9, 4, 3, '#8fc4cc'); p.px(6, 9, '#e8fbfa'); p.px(6, 10, '#c8eef0');
    p.rect(4, 7, 8, 2, RED.light); p.rect(4, 8, 8, 1, RED.dark); p.rect(5, 5, 6, 2, RED.base); p.rect(5, 5, 2, 2, RED.light); p.rect(7, 3, 2, 2, PAPER.light); p.px(8, 4, PAPER.dark);
    for (const x of [5, 7, 9, 11]) p.px(x, 7, RED.hi);
  },
  // ---------------------------------------------------------------- the Mines
  /** A board with one printed sheet: the night shift gets two coins where the day gets one. */
  shiftboard(p) {
    shade(p, 3, 30, 27);
    piece(p, (q) => {
      post(q, 3, 6, 3, 25, TIMBER); post(q, 26, 6, 3, 25, TIMBER); box(q, 1, 6, 30, 17, OAK);
      for (const y of [11, 17]) { q.rect(2, y, 28, 1, OAK.dark); q.rect(2, y + 1, 28, 1, OAK.light); }
      q.poly([0, 6, 16, 1, 32, 6, 32, 8, 0, 8], TIMBER.base); q.line(0, 6, 15, 1, TIMBER.hi); q.line(16, 1, 31, 6, TIMBER.light); q.rect(0, 8, 32, 1, TIMBER.deep);
    });
    p.rect(8, 10, 18, 12, OAK.deep); p.rect(7, 9, 18, 12, PAPER.light); p.rect(7, 9, 18, 1, PAPER.hi); p.rect(24, 10, 1, 11, PAPER.dark); p.rect(7, 20, 18, 1, PAPER.dark); p.poly([22, 21, 25, 18, 25, 21], PAPER.deep);
    p.px(16, 9, '#c4493e'); p.px(15, 9, '#f08a70');
    // a moon, two coins
    p.ell(11.5, 14.5, 3.4, 3.4, '#2c3f6a'); p.ell(13, 13.6, 2.6, 2.8, PAPER.light);
    for (const x of [17, 22]) { p.ell(x + 0.5, 13.5, 2.4, 2.4, '#8a6420'); p.ell(x + 0.2, 13.2, 1.7, 1.7, '#ecc04c'); p.px(x - 1, 12, '#fff4b0'); }
    p.rect(9, 18, 13, 1, '#4a4350'); p.rect(9, 11, 0, 0, INK);
  },
  /** Three carts heaped over the rim, rusted to their rails. */
  crystalcarts(p) {
    for (const y of [27, 30]) { p.rect(0, y, 48, 1, '#8a5a40'); p.rect(0, y + 1, 48, 1, '#3a2a2c'); }
    for (let x = 2; x < 48; x += 6) p.rect(x, 26, 2, 6, '#5a4034');
    for (let i = 0; i < 3; i++) {
      const x = i * 16;
      piece(p, (q) => {
        const cr = (cx: number, y: number, h: number, l: number, c: readonly string[]): void => { for (let k = 0; k < h; k++) { const w = k < 2 ? k + 1 : 4, sx = cx + Math.round((k * l) / h); q.rect(sx - (w >> 1), y + k, w, 1, c[1]!); q.px(sx - (w >> 1), y + k, c[0]!); if (w > 2) q.px(sx + (w >> 1) - 1, y + k, c[2]!); } };
        const T1 = ['#d8fbf6', '#6fd0c8', '#2f8a90'], T2 = ['#f4e0ff', '#b98ae0', '#74538e'];
        cr(x + 4, 5 + i, 13, 0, i % 2 ? T2 : T1); cr(x + 12, 4 + (i % 2) * 3, 14, -1, i % 2 ? T1 : T2); cr(x + 8, i === 1 ? 0 : 1, 16, 0, i === 1 ? T1 : T2); cr(x + 2, 11, 7, 1, T2); cr(x + 14, 11, 7, -1, T1);
      });
      piece(p, (q) => {
        const R: Tone = { deep: '#3a2224', dark: '#5e3830', base: '#8a5440', light: '#b0785a', hi: '#d8a47e' };
        q.poly([x + 1, 16, x + 15, 16, x + 13, 27, x + 3, 27], R.base); q.rect(x + 1, 16, 14, 1, R.hi); q.rect(x + 1, 17, 14, 1, R.dark); q.rect(x + 3, 18, 1, 8, R.light); q.rect(x + 12, 18, 1, 8, R.dark); q.rect(x + 7, 18, 2, 9, IRON.dark);
        for (const [a, b] of [[4, 20], [6, 24], [10, 21], [11, 25]] as const) q.px(x + a, b, '#c4743a');
        q.ell(x + 5, 28, 2.4, 2.4, IRON.dark); q.ell(x + 11, 28, 2.4, 2.4, IRON.dark); q.px(x + 4, 27, IRON.hi); q.px(x + 10, 27, IRON.hi);
      });
    }
    // broken pieces between them
    for (const [x, y] of [[16, 26], [32, 25], [45, 28]] as const) { p.rect(x, y, 2, 3, '#6fd0c8'); p.px(x, y, '#e8fffa'); p.px(x + 1, y + 2, '#2f8a90'); }
  },
  // ---------------------------------------------------------------- the Tower
  /** The mouth of a wide pipe; a dried flower hangs from it on a thread. */
  dustpipe(p) {
    shade(p, 4, 29, 25, 3);
    dust(p, 17, 28, 11, 3.4, ASH, 4);
    piece(p, (q) => {
      // it comes along the wall from both sides and opens into the room in one wide flange
      q.rect(0, 4, 32, 7, COPPER.base); q.rect(0, 4, 32, 1, COPPER.hi); q.rect(0, 5, 32, 1, COPPER.light); q.rect(0, 9, 32, 2, COPPER.dark); for (const x of [1, 29]) { q.rect(x, 3, 2, 9, COPPER.dark); q.rect(x, 3, 1, 9, COPPER.light); }
    });
    piece(p, (q) => {
      q.ell(16, 16, 14, 13, COPPER.base);
      q.map((x, y) => { const l = (x - 16) * 0.6 + (y - 16) * 0.8, d = Math.hypot((x + 0.5 - 16) / 14, (y + 0.5 - 16) / 13); return d > 0.93 ? (l < 0 ? COPPER.hi : COPPER.deep) : l < -6 ? COPPER.light : l > 6 ? COPPER.dark : undefined; });
      for (let n = 0; n < 8; n++) { const a = ((n + 0.5) / 8) * 6.2832, x = Math.round(16 + Math.cos(a) * 11.6 - 0.5), y = Math.round(16 + Math.sin(a) * 10.8 - 0.5); q.rect(x, y, 2, 2, COPPER.deep); q.px(x, y, COPPER.hi); }
      q.ell(16, 16, 9.6, 8.8, COPPER.deep); q.ell(16, 16.6, 8.6, 7.6, '#3a2028'); q.ell(16.5, 17.2, 7.2, 6.2, '#120e17'); q.ell(17, 21, 4.5, 1.8, '#4a4652');
    });
    // the thread is tied to the rim, the flower hangs head down in front of the dark
    p.rect(19, 3, 3, 4, '#fff4d8'); p.rect(18, 5, 5, 1, '#fff4d8'); p.line(20, 6, 20, 11, '#fff4d8');
    piece(p, (q) => {
      q.line(20, 11, 20, 17, '#8f9a50'); q.rect(18, 12, 2, 1, '#aab468'); q.rect(21, 14, 2, 1, '#aab468');
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -2], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]] as const) { q.rect(20 + dx - (dx > 0 ? 0 : 1), 20 + dy, 2, 2, dy < 0 || dx < 0 ? '#fbe6b0' : '#d8ac70'); }
      q.rect(19, 19, 3, 3, '#8a4a2c'); q.px(19, 19, '#c07a48');
    }, '#0c0910');
  },
  /** The keeper's desk; pinned over it everything that has come out of the pipe. The last three are twists of dust. */
  pindesk(p) {
    p.rect(1, 3, 46, 12, OAK.deep); p.rect(2, 3, 44, 11, '#b08a5c'); for (let i = 0; i < 60; i++) p.px(2 + Math.floor(hash(i, 1, 5) * 44), 3 + Math.floor(hash(i, 2, 5) * 11), i % 2 ? '#9a7448' : '#c8a478');
    const pin = (x: number, y: number): void => { p.px(x, y, '#d6484a'); };
    // the tail of a kite
    p.line(4, 4, 9, 12, '#f0e6c8'); for (const [x, y, c] of [[4, 5, '#4a8db5'], [6, 8, '#e0b04a'], [8, 11, '#d6484a']] as const) { p.rect(x - 1, y - 1, 2, 2, c); p.rect(x + 1, y, 2, 2, mix(c, '#1f1a24', 0.25)); } pin(3, 3);
    // half a sheet of song
    p.poly([14, 4, 23, 4, 21, 7, 23, 10, 21, 14, 14, 14], PAPER.light); for (const y of [7, 11]) { p.rect(14, y - 1, 7, 1, '#a89a88'); p.rect(14, y + 1, 7, 1, '#a89a88'); }
    for (const [x, y] of [[15, 7], [18, 6], [16, 11], [19, 12]] as const) { p.px(x, y, INK); p.px(x + 1, y, INK); p.rect(x + 1, y - 2, 1, 2, INK); } pin(18, 4);
    // a leaf
    leaf(p, 25, 13, 0.3, -1, 8, 2, LEAF); pin(26, 8);
    // three twists of paper, gray dust in them
    for (const x of [30, 36, 42]) { p.poly([x - 2, 5, x + 3, 5, x + 1, 13, x, 13], PAPER.base); p.rect(x - 2, 5, 5, 1, ASH.base); p.rect(x - 1, 4, 3, 1, ASH.light); p.px(x + 1, 7, PAPER.dark); p.px(x + 1, 9, PAPER.dark); p.px(x - 1, 7, PAPER.hi); pin(x, 6); }
    shade(p, 2, 30, 44);
    piece(p, (q) => {
      q.rect(1, 17, 46, 5, OAK.light); q.rect(1, 17, 46, 1, OAK.hi); q.rect(1, 22, 46, 2, OAK.dark); box(q, 2, 24, 13, 7, OAK); box(q, 33, 24, 13, 7, OAK); for (const x of [8, 39]) { q.px(x, 27, '#e0b850'); q.px(x + 1, 27, '#8a6428'); }
    });
    p.rect(15, 24, 18, 6, 'rgba(21,15,31,0.55)');
    piece(p, (q) => { q.rect(6, 16, 4, 3, '#3d5a7a'); q.rect(6, 16, 1, 3, '#7ba0c0'); q.rect(6, 16, 4, 1, '#a8c4d8'); });
    p.rect(17, 18, 11, 3, PAPER.light); p.rect(17, 18, 11, 1, PAPER.hi); lines(p, 18, 19, 8, 1, '#6a6070'); p.ell(37, 19, 3.4, 1.4, ASH.base); p.px(36, 18, ASH.hi);
  },
  /** A small knitted hat, red and clean, in a drift of dust. */
  dusthat(p) {
    dust(p, 16, 11, 14.5, 4.4, ASH, 9);
    piece(p, (q) => { q.ell(16, 8, 5, 5, RED.base); q.rect(10, 9, 13, 5, null); q.rect(10, 9, 12, 3, RED.light); q.rect(10, 11, 12, 1, RED.dark); q.rect(12, 5, 2, 3, RED.light); q.rect(18, 5, 2, 4, RED.dark); for (const x of [11, 13, 15, 17, 19]) q.px(x, 9, RED.hi); q.ell(16, 3, 1.8, 1.8, PAPER.light); q.px(15, 2, PAPER.hi); });
    for (let x = 8; x < 25; x++) if (hash(x, 3, 7) < 0.7) p.px(x, 13, x % 3 ? ASH.base : ASH.light);
  },
  /** A spyglass bolted to the floor. It has been pointed at one thing. */
  bigglass(p) {
    shade(p, 6, 29, 20);
    piece(p, (q) => {
      q.rect(9, 27, 14, 4, IRON.base); q.rect(9, 27, 14, 1, IRON.hi); q.rect(9, 30, 14, 1, IRON.deep); for (const x of [10, 15, 21]) { q.px(x, 28, '#e0b850'); }
      limb(q, [12, 27, 15, 17], 1.3, 1.3, IRON); limb(q, [20, 27, 16, 17], 1.3, 1.3, IRON); q.ell(16, 17, 2.4, 2.4, IRON.light);
    });
    piece(p, (q) => {
      const B: Tone = { deep: '#6a4418', dark: '#96682a', base: '#c89440', light: '#e8c06a', hi: '#fff0b8' };
      limb(q, [4, 24, 12, 19], 2, 2.2, B); limb(q, [11, 20, 20, 13], 3, 3.2, LEATHER); limb(q, [19, 14, 27, 7], 3.8, 4.4, B);
      limb(q, [25, 4, 30, 10], 1.5, 1.5, B); q.px(3, 24, '#8fc4dc'); q.px(3, 25, '#d8f4fa'); q.line(27, 4, 30, 8, '#8fd0e8');
    });
  },
  // ---------------------------------------------------------------- the Citadel
  /** A star with eight rays let into the floor, sawn into eight, a number cut in each part. (Four cells square; the star of the crossroads.) */
  sawnstar(p) {
    const C = 32, gold = ['#f0c878', '#c8944a', '#8f6230'], gray = ['#a8a4a0', '#87827f', '#625d60'];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / 6.2832) * 8 + 8.5, k = a - Math.floor(a) - 0.5;
      if (r > 31) continue;
      if (r > 29) { p.px(x, y, dx + dy < 0 ? '#d8d0bc' : '#4f4a50'); continue; }
      // a ray: as wide as its eighth in the middle, a point at the rim
      const on = Math.abs(k) < 0.44 * (1 - r / 29) + 0.02, side = k < 0;
      const c = on ? (side ? gold[0]! : gold[1]!) : hash(x >> 1, y >> 1, 4) < 0.12 ? '#6f6a6c' : gray[1]!;
      p.px(x, y, c);
      if (on && Math.abs(k) > 0.44 * (1 - r / 29) - 0.07) p.px(x, y, gold[2]!);
    }
    // the cuts of the saw, from rim to rim between the rays
    for (let n = 0; n < 8; n++) { const t = ((n + 0.5) / 8) * 6.2832; for (let r = 1; r < 31; r += 0.4) { const x = C + Math.cos(t) * r, y = C + Math.sin(t) * r; p.px(x, y, '#1c1820'); p.px(x + 1, y, '#1c1820'); p.px(x + 2, y, '#d8d0bc'); } }
    p.ell(C, C, 3, 3, '#1c1820'); p.ell(C, C, 1.6, 1.6, '#4f4a50');
    const NUM = ['.k.kk..k..k.kkk', 'kk...k.k.k..kkk', 'kk...k.k...kkk.', 'k.kk.kkkk..k..k', 'kkkk..kk...kkk.', '.kkk..kkkk.kkkk', 'kkk..k.k..k..k.', 'kkkk.kkkkk.kkkk'];
    for (let n = 0; n < 8; n++) { const t = (n / 8) * 6.2832 - 1.5708, x = Math.round(C + Math.cos(t) * 11 - 1.5), y = Math.round(C + Math.sin(t) * 11 - 2.5); for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (NUM[n]![j * 3 + i] === 'k') p.px(x + i, y + j, '#4a2a18'); }
  },
  /** A guard's barrier, shut. Three packed bags stand before it in a line, each with its label. */
  labelbags(p) {
    piece(p, (q) => {
      for (const x of [1, 58]) { post(q, x, 3, 5, 21, IRON); q.rect(x - 1, 22, 7, 3, IRON.dark); q.rect(x, 2, 5, 2, '#e0b850'); }
      for (let x = 5; x < 59; x++) { const r = ((x + 40) % 12) < 6; for (let y = 0; y < 5; y++) { const rr = ((x + y + 40) % 12) < 6; q.px(x, 7 + y, rr ? (y === 0 ? '#f08a70' : y === 4 ? '#8a2830' : '#d04a44') : y === 0 ? '#ffffff' : y === 4 ? '#a8a090' : '#ece4d0'); } void r; }
    });
    shade(p, 4, 30, 54);
    const tag = (x: number, y: number): void => { p.line(x + 2, y - 3, x + 3, y, '#fff6d8'); piece(p, (q) => { q.rect(x, y, 7, 5, '#fffbea'); q.rect(x, y + 4, 7, 1, PAPER.dark); q.rect(x + 1, y + 1, 4, 1, '#4a4350'); q.rect(x + 1, y + 3, 3, 1, '#4a4350'); }); };
    const bag = (x: number, w: number, h: number, t: Tone): void => piece(p, (q) => {
      const y = 31 - h; box(q, x, y, w, h, t); q.px(x, y, null); q.px(x + w - 1, y, null); q.rect(x, y + 4, w, 1, t.deep); q.rect(x + 1, y + 5, w - 2, 1, t.light);
      q.rect(x + (w >> 1) - 3, y - 3, 1, 3, t.deep); q.rect(x + (w >> 1) + 2, y - 3, 1, 3, t.deep); q.rect(x + (w >> 1) - 2, y - 3, 4, 1, t.deep);
    });
    bag(4, 16, 13, LEATHER); bag(24, 15, 15, { deep: '#263448', dark: '#38506a', base: '#53749a', light: '#7c9ec0', hi: '#b8d2e6' }); bag(44, 15, 11, { deep: '#3a4030', dark: '#57603f', base: '#7c8856', light: '#a5b078', hi: '#d2d8a4' });
    tag(8, 23); tag(28, 22); tag(48, 25);
  },
  /** A switch as tall as he is, dust on its handle, and a chair that faces it, sat through. */
  bigswitch(p) {
    shade(p, 2, 30, 44);
    piece(p, (q) => {
      box(q, 2, 6, 23, 25, IRON); q.rect(3, 24, 21, 6, IRON.dark); q.rect(3, 24, 21, 1, IRON.light); for (const [x, y] of [[4, 8], [22, 8], [4, 28], [22, 28]] as const) q.px(x, y, IRON.hi);
      q.rect(11, 9, 5, 14, INK); q.rect(12, 10, 3, 12, '#0d0a11');
      // on: a red lamp burning, off: a dark one
      q.ell(6.5, 12, 2.2, 2.2, '#c8442e'); q.px(5, 11, '#ffd0a0'); q.ell(20.5, 12, 2.2, 2.2, '#2a4a3a'); q.px(19, 11, '#4f7a62');
    });
    piece(p, (q) => { limb(q, [13.5, 19, 13.5, 4], 1.6, 1.6, COPPER); q.rect(7, 0, 13, 5, '#b04038'); q.rect(7, 0, 13, 1, '#e87a60'); q.rect(7, 4, 13, 1, '#6a2028'); q.rect(8, 18, 11, 3, COPPER.base); q.rect(8, 18, 11, 1, COPPER.hi); });
    // thick dust along the top of the handle and of the box
    for (let x = 6; x < 21; x++) { const h = hash(x, 1, 3); p.px(x, 0, ASH.hi); if (h < 0.8) p.px(x, 1, ASH.light); if (h < 0.3) p.px(x, 2, ASH.base); }
    for (let x = 2; x < 25; x++) if (x < 7 || x > 19) { p.px(x, 5, ASH.hi); if (hash(x, 2, 3) < 0.5) p.px(x, 6, ASH.light); }
    piece(p, (q) => {
      // the chair, from the side
      post(q, 43, 9, 2, 22, OAK); post(q, 32, 20, 2, 11, OAK); q.rect(31, 19, 14, 2, OAK.light); q.rect(31, 19, 14, 1, OAK.hi); q.rect(33, 26, 10, 1, OAK.dark); q.rect(42, 8, 3, 2, OAK.hi); 
    });
    p.rect(35, 19, 6, 2, null); for (const [x, y] of [[34, 21], [35, 22], [36, 24], [38, 23], [40, 22], [41, 21], [35, 21], [36, 22], [36, 23]] as const) p.px(x, y, '#e6cf8a'); p.px(34, 19, '#e6cf8a'); p.px(41, 19, '#e6cf8a');
  },
  /** Shelf over shelf of little lamps, and none of them burns. */
  darklamps(p) {
    p.rect(0, 1, 64, 30, INK); p.rect(1, 2, 62, 28, '#2c2430');
    for (let r = 0; r < 3; r++) {
      const y = 2 + r * 9;
      for (let i = 0; i < 10; i++) {
        const x = 3 + i * 6;
        if (hash(i, r, 12) < 0.07) continue;
        // a ring to carry it by, a round glass with nothing in it, a brass foot
        p.rect(x + 1, y, 3, 1, '#c89a50'); p.rect(x, y + 1, 5, 4, '#6f8a98'); p.px(x, y + 1, '#d0e4e8'); p.px(x + 1, y + 1, '#a8c4cc'); p.px(x, y + 2, '#a8c4cc'); p.rect(x + 2, y + 2, 2, 3, '#1c1820'); p.rect(x + 4, y + 1, 1, 4, '#3f5462'); p.rect(x, y + 5, 5, 2, '#a87c3c'); p.rect(x, y + 5, 5, 1, '#e8c074');
      }
      p.rect(0, y + 7, 64, 2, OAK.base); p.rect(0, y + 7, 64, 1, OAK.hi); p.rect(0, y + 8, 64, 1, OAK.dark);
    }
    for (const x of [0, 62]) { p.rect(x, 1, 2, 30, OAK.base); p.rect(x, 1, 1, 30, OAK.light); } p.rect(0, 0, 64, 2, OAK.light); p.rect(0, 0, 64, 1, OAK.hi); p.rect(0, 30, 64, 1, OAK.deep); p.rect(0, 31, 64, 1, INK);
  },
  // ---------------------------------------------------------------- the Crypt
  /** One of ours: broad, round, block letters. */
  grave_a(p) {
    shade(p, 2, 30, 12);
    piece(p, (q) => {
      q.rect(2, 14, 12, 14, STONE.base); q.ell(8, 14, 6, 6, STONE.base); q.map((x, y) => (q.get(x - 1, y) == null || (y < 14 && q.get(x, y - 1) == null) ? STONE.hi : x > 11 ? STONE.dark : hash(x, y, 6) < 0.1 ? STONE.dark : undefined));
      q.rect(1, 27, 14, 4, STONE.dark); q.rect(1, 27, 14, 1, STONE.light);
    });
    const w = (x: number, y: number, r: string[]): void => p.stamp(r, { k: '#3a3436' }, x, y);
    w(4, 13, ['kk.k.k.kk', 'k.kkkk.k.', 'kk.k.k.kk']); w(4, 18, ['k.kkk.kk', 'kkk.k.kk', 'k.k.k.k.']); p.rect(6, 23, 5, 1, '#3a3436');
  },
  /** One of theirs: tall, narrow, pointed, letters of hooks and rings in one column. */
  grave_b(p) {
    shade(p, 3, 30, 10);
    piece(p, (q) => {
      q.poly([4, 7, 8, 1, 12, 7, 12, 28, 4, 28], PALE.base); q.map((x, y) => (q.get(x - 1, y) == null ? PALE.hi : x > 10 ? PALE.dark : hash(x, y, 6) < 0.08 ? PALE.dark : undefined));
      q.rect(3, 27, 10, 4, PALE.dark); q.rect(3, 27, 10, 1, PALE.light);
    });
    p.stamp(['.kk..', 'k..k.', 'k.kk.', '.k...', '..kk.', '.....', 'k.k..', 'k..k.', '.kkk.', '...k.', '.kk..', '.....', '.kkk.', 'k....', 'k.kk.', '.k..k', '..kk.'], { k: '#3a2c5a' }, 6, 8);
  },
  /** One bowl on the floor with two names scratched into it. */
  namebowl(p) {
    shade(p, 1, 13, 14);
    piece(p, (q) => { q.poly([1, 6, 15, 6, 13, 14, 3, 14], '#a8683c'); q.rect(2, 6, 2, 6, '#d89860'); q.rect(12, 7, 2, 6, '#74422a'); q.ell(8, 6, 7, 2.6, '#e0a870'); q.ell(8, 6.2, 5.4, 1.7, '#5a3426'); q.rect(5, 7, 6, 1, '#7a4a32'); });
    lines(p, 4, 10, 8, 1, '#ffe6b8', 3); p.stamp(['k.kk.k.k', '........', 'kk.k.kk.'], { k: '#ffe6b8' }, 4, 9);
  },
  /** A lantern that held somebody; dark, then the one that burns. */
  soullamp: (p, f) => soulLamp(p, f, false),
  soullamp_lit: (p, f) => soulLamp(p, f, true),
  // ---------------------------------------------------------------- the Fortress
  /** A guard's bunk, and his coat on a nail with its back to the room: a big square has been cut out of it. */
  guardcoat(p) { bunk(p); coat(p, 34, 0); },
  /** The same after he has taken it. */
  guardcoat_gone(p) { bunk(p); p.rect(47, 4, 2, 3, IRON.hi); p.px(48, 6, INK); p.px(47, 7, INK); },
  /** A stack of letters nobody opened: the seals are whole, a black stamp is struck across each. */
  sealedletters(p) {
    shade(p, 1, 30, 30);
    piece(p, (q) => { post(q, 3, 24, 3, 7, TIMBER); post(q, 26, 24, 3, 7, TIMBER); q.rect(1, 18, 30, 5, TIMBER.light); q.rect(1, 18, 30, 1, TIMBER.hi); q.rect(1, 22, 30, 2, TIMBER.dark); });
    // (six of them one on the other: each shows its edge, the uppermost its face)
    piece(p, (q) => {
      for (let k = 0; k < 5; k++) { const x = 4 + [1, 0, 2, 0, 1][k]!, y = 18 - k * 2; q.rect(x, y - 1, 20, 1, PAPER.light); q.rect(x, y, 20, 1, PAPER.deep); q.px(x + 19, y - 1, PAPER.dark); q.rect(x + 9, y - 1, 3, 1, '#c4303a'); }
      q.rect(4, 0, 21, 9, PAPER.light); q.rect(4, 0, 21, 1, PAPER.hi); q.rect(24, 1, 1, 8, PAPER.dark); q.rect(4, 8, 21, 1, PAPER.dark); q.line(4, 0, 14, 5, PAPER.deep); q.line(24, 0, 14, 5, PAPER.deep);
      for (let x = 5; x < 24; x++) { const y = 7 - Math.floor((x - 5) / 3.6); q.px(x, y, '#2a3a60'); q.px(x, y + 1, '#2a3a60'); }
      q.ell(14.5, 4.6, 3.2, 3, '#7a1826'); q.ell(14.2, 4.4, 2.6, 2.5, '#d0343c'); q.px(13, 3, '#ffb09a'); q.px(14, 4, '#7a1826'); q.px(15, 5, '#7a1826');
    });
    piece(p, (q) => { q.rect(24, 13, 7, 6, PAPER.base); q.rect(24, 13, 7, 1, PAPER.hi); q.rect(26, 15, 3, 2, '#c4303a'); }, '#6a5a48');
  },
  /** Eight names cut into the wall under a star with eight rays, and one stroke through them all. */
  crossednames(p) {
    slab(p, 0, 0, 64, 32, { deep: '#3a3640', dark: '#5a5560', base: '#827c86', light: '#a49ea6', hi: '#cfc8cc' });
    const cut = (x: number, y: number): void => { p.px(x, y, '#2a2530'); };
    for (let n = 0; n < 8; n++) { const t = (n / 8) * 6.2832; for (let r = 1; r < 6; r++) cut(Math.round(31.5 + Math.cos(t) * r), Math.round(7.5 + Math.sin(t) * r)); }
    const A: Record<string, string> = { O: '.k.k.kk.kk.k.k.', R: 'kk.k.kkk.k.kk.k', N: 'k.kkkkkkkk.kk.k', H: 'k.kk.kkkkk.kk.k', A: '.k.k.kkkkk.kk.k', L: 'k..k..k..k..kkk', T: 'kkk.k..k..k..k.', V: 'k.kk.kk.kk.k.k.', I: 'kkk.k..k..k.kkk', S: '.kkk...k...kkk.', E: 'kkkk..kk.k..kkk', F: 'kkkk..kk.k..k..' };
    [['ORN', 'HAL', 'TOV', 'LIS'], ['ENA', 'ROF', 'ALI', 'TES']].forEach((row, j) => row.forEach((name, i) => [...name].forEach((c, k) => { for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) if (A[c]![y * 3 + x] === 'k') cut(5 + i * 14 + k * 4 + x, 15 + j * 8 + y); })));
    // one stroke through them all: along the first row, round, and back along the second
    // (scratched later and by somebody in a rage: the stone is still pale in it)
    for (let x = 2; x < 60; x++) { const w = Math.round(Math.sin(x * 0.11) * 1.2); p.px(x, 17 + w, '#fffaf4'); p.px(x, 26 - w, '#fffaf4'); if (x % 9 < 4) { p.px(x, 18 + w, '#e4d8d8'); p.px(x, 27 - w, '#e4d8d8'); } }
    for (let y = 17; y < 27; y++) p.px(59 + (y > 18 && y < 25 ? 1 : 0), y, '#fffaf4');
  },
  // ---------------------------------------------------------------- the Temple
  /** A picture on the wall: two choirs, one of them tall and narrow, both singing under one light with eight points. */
  choirmural(p) {
    plaster(p); bigLight(p, 32, 10, false);
    for (let i = 0; i < 5; i++) singer(p, 5 + i * 4, 28 + (i % 2) * 1, 8 + (i % 2), ['#c8583e', '#3f7a96', '#d8a03c', '#5f8f4a', '#8a4a6a'][i]!, '#e8b890', false);
    for (let i = 0; i < 5; i++) singer(p, 42 + i * 4, 28 + (i % 2) * 1, 14 + (i % 2), ['#5a4a8a', '#7a5aa0', '#4a6a9a', '#6a4a80', '#5a4a8a'][i]!, '#b8a8dc', true);
  },
  /** Farther on: there are eight holes in the light, and somebody with a wand and a small cap walks toward it. The face has been scraped off. */
  walkermural(p) {
    plaster(p); bigLight(p, 46, 12, true);
    // the way, and one who walks it
    for (let x = 4; x < 38; x++) { const y = 29 - Math.round(x * 0.07); p.rect(x, y, 1, 2, '#b8905c'); if (x % 3) p.px(x, y, '#d8b47c'); }
    p.poly([12, 13, 20, 13, 22, 28, 10, 28], '#3f7a96'); p.rect(11, 20, 2, 8, '#6aa4ba'); p.rect(19, 15, 2, 12, '#2a566e'); p.rect(12, 28, 3, 2, '#5a3a2a'); p.rect(18, 27, 3, 2, '#5a3a2a');
    p.line(19, 16, 25, 15, '#3f7a96'); p.line(19, 17, 25, 16, '#2a566e'); p.rect(25, 15, 2, 2, '#e8b890'); p.line(26, 18, 29, 8, '#7a4a2c'); p.rect(28, 6, 3, 3, '#9fe0d0'); p.px(28, 6, '#ffffff');
    p.rect(13, 7, 7, 6, '#e8b890'); p.rect(12, 5, 9, 2, '#a83a34'); p.rect(14, 3, 5, 2, '#a83a34'); p.rect(14, 3, 2, 1, '#e07a5c'); p.rect(16, 2, 2, 1, '#e8dcc0');
    // gone down to the bare stone
    p.rect(12, 7, 9, 6, '#8f8892'); for (const [x, y] of [[13, 8], [16, 7], [19, 9], [15, 10], [18, 11], [13, 11], [12, 9]] as const) { p.px(x, y, '#5f5866'); p.px(x + 1, y, '#b8b2bc'); }
    p.line(11, 11, 15, 7, '#4a4452'); p.line(14, 12, 20, 7, '#4a4452'); p.line(18, 12, 21, 9, '#4a4452'); p.px(21, 7, '#8f8892'); p.px(11, 9, '#8f8892');
  },
  /** A bench with a packed bag, a coat, a mallet and a chisel; the floor is white with the dust of stone. */
  chiselbench(p) {
    const W: Tone = { deep: '#a8a4b4', dark: '#c4c0cc', base: '#e0dde4', light: '#f2f0f4', hi: '#ffffff' };
    dust(p, 24, 27, 23, 4.6, W, 6); for (let i = 0; i < 26; i++) p.px(hash(i, 1, 9) * 48, 18 + hash(i, 2, 9) * 14, W.hi);
    piece(p, (q) => { for (const x of [3, 41]) { q.rect(x, 20, 4, 8, STONE.base); q.rect(x, 20, 1, 8, STONE.hi); q.rect(x + 3, 20, 1, 8, STONE.dark); } q.rect(1, 16, 46, 4, STONE.light); q.rect(1, 16, 46, 1, STONE.hi); q.rect(1, 19, 46, 1, STONE.dark); });
    piece(p, (q) => { box(q, 3, 6, 13, 11, LEATHER); q.px(3, 6, null); q.px(15, 6, null); q.rect(3, 10, 13, 1, LEATHER.deep); q.rect(7, 3, 1, 3, LEATHER.deep); q.rect(11, 3, 1, 3, LEATHER.deep); q.rect(7, 3, 5, 1, LEATHER.deep); q.rect(8, 9, 3, 3, '#e0b850'); });
    piece(p, (q) => { // the coat over the edge
      q.poly([18, 13, 29, 13, 30, 24, 18, 23], '#3f7a96'); q.rect(18, 13, 11, 2, '#6aa4ba'); for (const x of [20, 24, 27]) q.rect(x, 15, 1, 9, '#2a566e'); q.rect(22, 15, 1, 8, '#6aa4ba'); });
    // the mallet stands on its head, the chisel lies in the dust
    piece(p, (q) => { q.rect(36, 1, 3, 9, FRESH.base); q.rect(36, 1, 1, 9, FRESH.hi); q.rect(38, 1, 1, 9, FRESH.dark); q.rect(32, 9, 11, 7, OAK.base); q.rect(32, 9, 11, 1, OAK.hi); q.rect(32, 9, 1, 7, OAK.light); q.rect(42, 9, 1, 7, OAK.deep); q.rect(33, 12, 9, 1, OAK.dark); q.rect(32, 15, 11, 1, OAK.dark); });
    piece(p, (q) => { q.rect(26, 26, 5, 3, '#c04a3a'); q.rect(26, 26, 5, 1, '#f08a6a'); q.rect(31, 26, 9, 2, IRON.light); q.rect(31, 26, 10, 1, IRON.hi); q.rect(31, 28, 6, 1, IRON.dark); });
    for (let x = 2; x < 46; x++) { const y = [6, 13, 9][x < 17 ? 0 : x < 31 ? 1 : 2]!; if (hash(x, 5, 9) < 0.55 && p.get(x, y) != null && p.get(x, y) !== INK) p.px(x, y, W.hi); if (hash(x, 6, 9) < 0.4) p.px(x, 16, W.hi); }
    for (const [x, y] of [[6, 27], [19, 28], [31, 26], [38, 29]] as const) { p.rect(x, y, 3, 2, W.hi); p.rect(x, y + 1, 3, 1, W.deep); }
  },
  // ---------------------------------------------------------------- the other side
  /** A lamp that somebody still lights at the head of a bridge that has gone. (The post; put a stub of the bridge beside it.) */
  bridgelamp(p, f) {
    shade(p, 3, 30, 11);
    piece(p, (q) => { post(q, 7, 11, 2, 19, PALE); q.rect(5, 28, 6, 3, PALE.dark); q.rect(5, 28, 6, 1, PALE.light); q.rect(4, 3, 8, 9, '#3a2f56'); q.rect(5, 1, 6, 2, PALE.dark); q.rect(6, 0, 4, 1, PALE.light); q.rect(5, 4, 6, 7, '#f0b84e'); q.rect(4, 12, 8, 1, PALE.dark); });
    p.rect(6, 5, 4, 5, '#ffe08a'); p.rect(7, 5 + f, 2, 4 - f, '#ffffff'); p.px(6, 9, '#f08a3c'); p.px(9, 9, '#f08a3c');
    for (const [x, y] of [[2, 5], [13, 5], [2, 9], [13, 9], [1, 7], [14, 7]] as const) p.px(x, y, f ? 'rgba(255,214,120,0.5)' : 'rgba(255,214,120,0.28)');
  },
  /** Two planks out over nothing, from the west; the other from the east. */
  bridgestub_e: (p) => stub(p, false),
  bridgestub_w: (p) => stub(p, true),
  /** Chalk along the edge: one line a step from it, and an older one half gone over. (Side by side; the drop is to the east.) */
  chalkedge(p) {
    for (let y = 0; y < 16; y++) { if (hash(1, y, 3) < 0.9) { const x = 4 + (y % 7 < 3 ? 1 : 0); p.px(x, y, '#f4f0ff'); p.px(x + 1, y, hash(2, y, 3) < 0.6 ? '#c8c0e0' : '#f4f0ff'); } if (y < 6 || (y > 9 && hash(3, y, 4) < 0.4)) { p.px(14 - (y % 5 === 0 ? 1 : 0), y, '#b8aed4'); if (y < 4) p.px(15, y, '#d8d0ec'); } }
    p.line(1, 7, 2, 9, '#e0d8f4'); 
  },
  /** The evening bell: on a frame, its rope with a loop as high as a child can reach. */
  ropebell(p, f) {
    shade(p, 2, 30, 29);
    piece(p, (q) => {
      limb(q, [5, 30, 7, 4], 1.6, 1.4, PALE); limb(q, [27, 30, 25, 4], 1.6, 1.4, PALE); q.rect(3, 2, 26, 4, PALE.base); q.rect(3, 2, 26, 1, PALE.hi); q.rect(3, 5, 26, 1, PALE.dark); q.rect(2, 28, 7, 3, PALE.dark); q.rect(23, 28, 7, 3, PALE.dark);
    });
    const s = f === 1 ? -1 : f === 3 ? 1 : 0;
    piece(p, (q) => {
      const G: Tone = { deep: '#204a44', dark: '#33706274'.slice(0, 7), base: '#4f9a82', light: '#86c8a6', hi: '#d0f4d8' };
      for (let y = 0; y < 12; y++) { const r = y < 2 ? 2 + y : y < 8 ? 4 + (y >> 2) : 6 + (y - 8) * 0.6, x = 16 + Math.round((s * y) / 6); for (let i = -Math.round(r); i <= Math.round(r); i++) q.px(x + i, 7 + y, i < -r * 0.5 ? G.hi : i < -r * 0.1 ? G.light : i < r * 0.5 ? G.base : G.dark); }
      q.rect(10 + s * 2, 17, 13, 1, G.deep); q.rect(15, 5, 2, 2, IRON.base); q.rect(15 + s * 3, 19, 3, 2, '#e0b850');
    });
    p.line(16 + s * 3, 21, 16 + s, 25, '#fff0c8'); p.line(17 + s * 3, 21, 17 + s, 25, '#a88a5c');
    for (const [x, y] of [[15, 25], [18, 25], [14, 26], [19, 26], [14, 27], [19, 27], [15, 28], [18, 28], [16, 29], [17, 29]] as const) p.px(x + s, y, y < 27 ? '#fff0c8' : '#d8b87c');
  },
  /** Gray furrows in a field that has been dead for a long time; then the same with one of them watered. */
  deadrows: (p) => furrows(p, false),
  deadrows_wet: (p) => furrows(p, true),
};

function soulLamp(p: Pix, f: number, lit: boolean): void {
  shade(p, 2, 14, 12, 1);
  if (lit) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 8) < 7.5 + f * 0.5) p.px(x, y, 'rgba(120,240,205,0.20)');
  piece(p, (q) => {
    q.rect(4, 4, 8, 9, IRON.base); q.rect(3, 12, 10, 2, IRON.dark); q.rect(3, 12, 10, 1, IRON.light); q.rect(4, 3, 8, 2, IRON.dark); q.rect(4, 3, 8, 1, IRON.hi); q.rect(6, 1, 4, 2, IRON.base); q.px(7, 1, null); q.px(8, 1, null);
    q.rect(5, 5, 6, 7, lit ? '#2f9a80' : '#1c2430');
  });
  if (lit) { p.rect(6, 6, 4, 5, '#7be8c4'); p.rect(7, 6 + f, 2, 4, '#f0fff8'); p.px(f ? 9 : 6, 5, '#d8fff0'); } else { p.px(5, 5, '#6a8090'); p.px(6, 6, '#4a5c6c'); p.px(5, 6, '#4a5c6c'); }
  p.rect(5, 8, 1, 4, IRON.dark); p.rect(10, 5, 1, 7, IRON.dark);
}
function bunk(p: Pix): void {
  shade(p, 1, 30, 30);
  piece(p, (q) => {
    post(q, 1, 11, 3, 20, TIMBER); post(q, 28, 14, 3, 17, TIMBER); q.rect(3, 24, 26, 4, TIMBER.base); q.rect(3, 24, 26, 1, TIMBER.light); q.rect(3, 27, 26, 1, TIMBER.deep);
    q.rect(4, 17, 24, 7, '#8a5f58'); q.rect(4, 17, 24, 1, '#b8867a'); q.rect(4, 23, 24, 1, '#5c3c40'); for (const x of [14, 20, 25]) q.rect(x, 18, 1, 5, '#744c4a'); q.rect(4, 15, 9, 6, PAPER.light); q.rect(4, 15, 9, 1, PAPER.hi); q.rect(4, 20, 9, 1, PAPER.dark);
  });
}
/** Heavy gray cloth seen from behind: a collar, two sleeves that hang, a seam down the back. What shows through the hole is the wall. */
export function coat(p: Pix, x: number, y: number, hole = true): void {
  const C: Tone = { deep: '#2c2b38', dark: '#484959', base: '#6a6c7c', light: '#8e909e', hi: '#bcbec8' };
  const q = new Pix(p.w, p.h);
  // the back, straight from the shoulders, wider at the hem
  q.poly([x + 7, y + 4, x + 21, y + 4, x + 23, y + 28, x + 5, y + 28], C.base); q.rect(x + 8, y + 4, 12, 1, C.light);
  for (const [k, h] of [[8, 7], [13, 8], [14, 8], [19, 7]] as const) q.rect(x + k, y + 28 - h, 1, h, k === 13 ? C.light : C.dark);
  q.rect(x + 5, y + 27, 18, 1, C.deep);
  // the sleeves hang free of it, with cuffs turned back
  for (const [sx, l, m, d] of [[x + 1, C.hi, C.light, C.dark], [x + 22, C.light, C.base, C.deep]] as const) { q.poly(sx < x + 9 ? [sx + 2, y + 5, sx + 7, y + 4, sx + 5, y + 21, sx, y + 21] : [sx - 2, y + 4, sx + 3, y + 5, sx + 5, y + 21, sx, y + 21], m); q.rect(sx, y + 20, 5, 3, d); q.rect(sx, y + 20, 5, 1, l); for (let j = 6; j < 20; j++) { q.px(sx < x + 9 ? sx + Math.round((20 - j) / 7) : sx, y + j, sx < x + 9 ? l : C.dark); } }
  for (let j = 7; j < 23; j++) { q.px(x + 6 + (j < 13 ? 1 : 0), y + j, INK); q.px(x + 21 - (j < 13 ? 0 : 0), y + j, INK); }
  // a collar that stands up, and the loop it hangs by
  q.rect(x + 9, y + 2, 10, 3, C.dark); q.rect(x + 9, y + 2, 10, 1, C.hi); q.rect(x + 9, y + 4, 10, 1, C.deep); q.rect(x + 13, y, 2, 2, C.deep);
  q.outline(INK);
  if (hole) {
    // cut with a knife, corner to corner: what shows through is the wall
    q.rect(x + 8, y + 6, 12, 10, null);
    for (let i = 0; i < 12; i++) { q.px(x + 8 + i, y + 6, INK); q.px(x + 8 + i, y + 16, C.hi); } for (let j = 0; j < 10; j++) { q.px(x + 8, y + 6 + j, INK); q.px(x + 19, y + 6 + j, C.hi); }
    q.px(x + 11, y + 7, C.hi); q.px(x + 15, y + 7, C.hi); q.px(x + 15, y + 8, C.light); q.px(x + 10, y + 15, C.light);
  }
  q.d.forEach((c, i) => { if (c != null) p.d[i] = c; });
}
/** A piece of wall that stands out into the room and is as high as two. */
function slab(p: Pix, x: number, y: number, w: number, h: number, t: Tone): void {
  p.rect(x, y, w, h, t.base); p.rect(x, y, w, 1, INK); p.rect(x, y + h - 1, w, 1, INK); p.rect(x, y, 1, h, INK); p.rect(x + w - 1, y, 1, h, INK);
  p.rect(x + 1, y + 1, w - 2, 1, t.hi); p.rect(x + 1, y + 1, 1, h - 2, t.light); p.rect(x + w - 2, y + 1, 1, h - 2, t.dark); p.rect(x + 1, y + h - 2, w - 2, 1, t.deep);
  for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) { const n = hash(i >> 1, j >> 1, 17); if (n < 0.07) p.px(x + i, y + j, t.dark); else if (n > 0.95) p.px(x + i, y + j, t.light); }
}
/** Painted plaster in a frame of marble, a piece of it fallen. */
function plaster(p: Pix): void {
  slab(p, 0, 0, 64, 32, { deep: '#7d7499', dark: '#a298bd', base: '#d5cfe0', light: '#ece7f4', hi: '#ffffff' });
  for (let y = 2; y < 31; y++) for (let x = 2; x < 62; x++) p.px(x, y, y > 28 ? '#9a7a50' : y > 26 ? '#b8986a' : (x * 3 + y * 5) % 23 === 0 ? '#2f3f6e' : y < 11 ? '#2a3560' : y < 19 ? '#34477a' : '#456090');
  p.rect(2, 2, 60, 1, '#d8b04c'); p.rect(2, 30, 60, 1, '#a07a2c'); p.rect(2, 2, 1, 29, '#d8b04c'); p.rect(61, 2, 1, 29, '#a07a2c');
}
/** The light that holds a land up: eight points. When it has been cut there is a hole for each. */
function bigLight(p: Pix, cx: number, cy: number, cut: boolean): void {
  for (let y = 3; y < 30; y++) for (let x = 3; x < 61; x++) {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / 6.2832) * 8 + 8.5, k = Math.abs(a - Math.floor(a) - 0.5), n = Math.round((Math.atan2(dy, dx) / 6.2832) * 8), long = n % 2 === 0 ? 9.6 : 7.6;
    if (r < 3.6 || k < 0.42 * (1 - r / long)) p.px(x, y, r < 2 ? '#ffffff' : r < 4 ? '#fff4b8' : '#f8cc5a');
    else if (r < 5.4) p.px(x, y, '#e8a83c');
  }
  if (cut) for (let n = 0; n < 8; n++) { const t = (n / 8) * 6.2832, x = Math.round(cx + Math.cos(t) * 5.2), y = Math.round(cy + Math.sin(t) * 5.2); p.rect(x - 1, y - 1, 3, 3, '#10142c'); p.px(x + 1, y + 1, '#5a4a4a'); }
}
/** Somebody with an open mouth, in the flat manner of an old wall. */
function singer(p: Pix, x: number, y: number, h: number, robe: string, skin: string, thin: boolean): void {
  const w = thin ? 3 : 4, top = y - h;
  p.rect(x, top + 3, w, h - 3, robe); p.rect(x, top + 3, 1, h - 3, mix(robe, '#ffffff', 0.35)); p.rect(x + w - 1, top + 4, 1, h - 4, mix(robe, '#1f1a24', 0.35));
  p.rect(x, top, thin ? 2 : 3, 3, skin); p.px(x + (thin ? 1 : 2), top + 1, '#3a2030'); p.rect(x, top - 1, thin ? 2 : 3, 1, thin ? '#3f9aa8' : '#6a3a24');
  p.rect(x + 1, top + 5, thin ? 1 : 2, 1, '#fff4d8');
}
function stub(p: Pix, west: boolean): void {
  piece(p, (q) => { for (const [y, n] of [[2, 14], [8, 9]] as const) { q.rect(0, y, n, 5, PALE.base); q.rect(0, y, n, 1, PALE.hi); q.rect(0, y + 4, n, 1, PALE.dark); q.rect(4, y + 2, 5, 1, PALE.dark); q.px(n, y + 1, PALE.light); q.px(n, y + 3, PALE.dark); q.px(2, y + 2, INK); } q.rect(0, 13, 3, 1, PALE.dark); });
  p.line(9, 14, 12, 15, '#e8e0f8'); p.px(10, 13, '#e8e0f8');
  if (west) p.mirror();
}
function furrows(p: Pix, wet: boolean): void {
  for (let r = 0; r < 4; r++) {
    const y = r * 8, w = wet && r === 2, g = w ? ['#8a7290', '#5a4668', '#38284a', '#241a34'] : ['#b8b2be', '#918b99', '#6d6777', '#4c4757'];
    for (let x = 1 + (r % 2); x < 47 - (r % 3); x++) { const k = Math.round(Math.sin(x * 0.35 + r) * 0.8); p.px(x, y + 1 + k, g[0]!); p.px(x, y + 2 + k, g[1]!); p.px(x, y + 3 + k, hash(x, y, 5) < 0.3 ? g[2]! : g[1]!); p.px(x, y + 4 + k, g[2]!); p.px(x, y + 5 + k, g[3]!); }
    for (let x = 5; x < 44; x += 8) if (w) { p.rect(x, y - 1, 1, 3, '#4fb8a0'); p.px(x - 1, y - 2, '#a8f0d8'); p.px(x + 1, y - 1, '#7be0c0'); p.px(x, y - 2, '#e0fff4'); } else if (hash(x, r, 8) < 0.5) { p.line(x, y + 1, x + 1, y - 2, '#c8b890'); p.px(x + 2, y - 2, '#a89870'); }
    if (w) for (let x = 3; x < 44; x += 5) p.px(x, y + 5, '#8fb4e0');
  }
}
