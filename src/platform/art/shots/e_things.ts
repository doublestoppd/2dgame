// Small things held close: a page with a dog in its margin, what the spyglass shows, a beam full of cut marks, the fish
// in the bucket, two bowls on a kitchen floor. No words on any of them; whoever stands there says what there is to say.

import { BUCKET as B } from '../carried';
import { clean, pen, piece, type Pen } from './d_tools';
import { GEM, socketAt, wand } from './c_props';
import { along, hash, INK, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { between, circle, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;

/** The bucket, large: its point (0, 0) is the middle of the mouth, the staves go down to y 32. `tip` turns it. */
export function pailBody(p: Sheet, at: (s: Sheet) => Pen, inside: string, handle: 'up' | 'down' = 'up'): void {
  piece(p, (s) => {
    const a = at(s);
    a.poly([-20, 0, 20, 0, 15.6, 32, 9, 34.6, -9, 34.6, -15.6, 32], B.wood);
    s.inside((q) => {
      const d = at(q);
      d.poly([8, 0, 24, 0, 18, 38, 6, 38], B.woodLo); d.poly([-16, 0, -9, 0, -7.6, 36, -12.4, 36], B.woodHi);
      for (const u of [-11, -4, 3, 9.6, 15]) d.stroke([u, 0, u * 0.8, 36], [0.7, 0.7], mix(B.woodLo, B.dark, 0.5));
      for (const [y, w] of [[8.4, 20], [24, 18]] as const) {
        d.poly([-w - 2, y, -w * 0.5, y + 3, w * 0.5, y + 3, w + 2, y, w + 2, y + 4.6, w * 0.5, y + 7.6, -w * 0.5, y + 7.6, -w - 2, y + 4.6], B.iron);
        d.poly([-w - 2, y, -w * 0.5, y + 3, -1, y + 3.4, -1, y + 5, -w * 0.5, y + 4.6, -w - 2, y + 1.6], B.ironHi);
      }
    });
    a.ell(0, 0, 20.4, 7.4, B.woodHi); a.ell(0, 0.4, 17.6, 5.8, B.dark); s.inside((q) => at(q).ell(0, 2.6, 17, 5, inside), (_x, _y, c) => c === B.dark);
  }, INK);
  const bow = handle === 'up' ? [-19, 1, -20, -12, -12, -24, 0, -28, 12, -24, 20, -12, 19, 1] : [-19, 1, -21, 9, -13, 16, 0, 18.6, 13, 16, 21, 9, 19, 1];
  piece(p, (s) => { const a = at(s); a.stroke(bow, [4.4, 4.4, 4.4, 4.4, 4.4, 4.4, 4.4], B.rope); s.inside((q) => { const d = at(q); d.stroke(bow.map((v, i) => v - (i % 2 ? 1.2 : 0.8)), bow.map(() => 1.5), B.ropeHi); for (let i = 0; i < 12; i++) { const j = Math.min(5, Math.floor(i / 2)) * 2, u = (i % 2) * 0.5 + 0.2, x = bow[j]! + (bow[j + 2]! - bow[j]!) * u, y = bow[j + 1]! + (bow[j + 3]! - bow[j + 1]!) * u; d.stroke([x - 1.6, y + 2, x + 1.6, y - 2], [0.8, 0.8], B.ropeLo); } }); }, INK);
}

// ---------------------------------------------------------------- the page
const PAPER: Ramp = ['#a88a5c', '#cdb180', '#e6d1a0', '#f2e4bd'];
function page(p: Sheet): void {
  // A table in lamplight, and an open book on it, a little askew.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 0.9 - Math.hypot((x - 60) / 130, (y - 50) / 110); p.px(x, y, along(['#1c1418', '#33231f', '#513526', '#6d4830'], v + (noise(x, y * 7, 24, 3) - 0.5) * 0.3, x, y, 0.4)); }
  const a = pen(p, W / 2, H / 2, 1, -0.04, 88, 76);
  a.poly([20, 16, 160, 16, 164, 146, 17, 146], '#2a1a18'); a.poly([22, 14, 158, 14, 160, 142, 20, 142], PAPER[0]!);
  a.poly([24, 12, 88, 15, 88, 140, 22, 138], PAPER[2]!); a.poly([88, 15, 156, 12, 158, 138, 88, 140], PAPER[3]!);
  a.poly([80, 14, 88, 15, 88, 140, 78, 139], PAPER[1]!); a.poly([88, 15, 94, 14.6, 94, 140, 88, 140], PAPER[1]!);
  // Handwriting: three entries, a line or two short at the end of each. Nobody can read it from here.
  const ink = '#5a4238', row = (x: number, y: number, w: number, seed: number): void => { let u = x; let i = 0; while (u < x + w) { const n = 3 + hash(i, seed, 7) * 8; for (let q = 0; q < n && u + q < x + w; q += 1) a.dot(u + q, y + Math.round(Math.sin((u + q) * 1.9 + seed) * 0.8), ink); if (hash(i, seed, 8) < 0.4) a.dot(u + 1, y - 3, ink, 1, 3); if (hash(i, seed, 9) < 0.25) a.dot(u + n - 2, y + 1, ink, 1, 3); u += n + 2.4; i++; } };
  let r = 0;
  for (const [y, n, last] of [[26, 4, 30], [62, 5, 18], [106, 4, 40]] as const) { a.stroke([96, y - 1, 116, y - 1.4], [1.6, 1.6], ink); for (let i = 1; i <= n; i++) { const v = y + i * 6.4; row(96, v, v > 71 && v < 131 ? 10 + hash(i, y, 5) * 4 : i === n ? last : 40 + hash(i, y, 5) * 14, r++); } }
  for (let i = 0; i < 17; i++) row(30, 24 + i * 6.6, i % 6 === 5 ? 22 : 42 + hash(i, 1, 6) * 8, 40 + i);
  // His dog, in the margin, drawn while thinking of something else: one ear up, one down, a tail that didn't come out right.
  const d = '#3f2c2a', g = (pts: number[], w = 1.5): void => a.stroke(pts, pts.filter((_, i) => i % 2).map(() => w), d);
  g([114, 88, 112, 79, 116, 76, 121, 82]); g([121, 82, 128, 80, 134, 83]); g([134, 83, 141, 80, 143, 88, 139, 94, 136, 88]);
  g([114, 88, 113, 96, 118, 103, 126, 105, 134, 102, 137, 94]); a.ell(121, 91, 1.4, 1.8, d); a.ell(130, 91, 1.4, 1.8, d); a.ell(125, 97, 2.4, 1.6, d); g([125, 98, 122, 101], 1); g([125, 98, 129, 101], 1);
  g([118, 104, 115, 116, 114, 127, 120, 128]); g([133, 103, 138, 114, 140, 127, 132, 128]); g([122, 128, 123, 117], 1.2); g([130, 128, 129, 117], 1.2);
  g([140, 124, 148, 122, 150, 114, 146, 111, 145, 116]); g([146, 109, 149, 107], 1); g([150, 118, 153, 116], 1);
  // A ring where a cup stood.
  for (let i = 0; i < 90; i++) { const t = (i / 90) * Math.PI * 2; if (hash(i, 3, 3) < 0.8) a.dot(48 + Math.cos(t) * 12, 118 + Math.sin(t) * 10, PAPER[1]!); }
}

// ---------------------------------------------------------------- the spyglass
function doorstep(p: Sheet): void {
  // Somebody's step on a bright day, far away: a door, a broom that leans beside it.
  const ws: Ramp = ['#a8886a', '#cdb08a', '#e6cfa4', '#f4e6c2'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(ws, 0.66 + (noise(x, y, 11, 5) - 0.5) * 0.4 - (x > 128 ? 0.2 : 0), x, y, 0.3));
  for (let i = 0; i < 12; i++) { const x = 20 + hash(i, 1, 4) * 130, y = 14 + hash(i, 2, 4) * 90; p.rect(x, y, 6, 1, ws[0]!); p.rect(x + 6, y, 1, 3, ws[1]!); }
  p.rect(52, 14, 54, 104, INK); p.rect(54, 16, 50, 102, '#8f6a42'); for (const x of [54, 67, 80, 92]) { p.rect(x, 16, 1, 102, '#5b4030'); p.rect(x + 1, 16, 3, 102, '#a67c4e'); }
  p.rect(54, 34, 50, 5, '#6d4830'); p.rect(54, 88, 50, 5, '#6d4830'); p.rect(95, 66, 5, 7, INK); p.rect(96, 67, 3, 5, '#e0c070'); p.rect(48, 10, 62, 6, '#6d4830'); p.rect(48, 10, 62, 2, '#a67c4e');
  p.rect(34, 116, 96, 14, INK); p.rect(35, 117, 94, 5, '#cfc8b8'); p.rect(35, 122, 94, 7, '#99958b'); p.rect(70, 117, 14, 3, '#b8b0a0');
  p.blend(0, 130, W, 30, ['#a5c46e', '#7ba552', '#4f7f4a'], 0.5); for (let i = 0; i < 40; i++) { const x = hash(i, 5, 4) * W, y = 131 + hash(i, 6, 4) * 18; p.rect(x, y, 1, 3, i % 2 ? '#4f7f4a' : '#c4d98a'); }
  // The broom: it leans, its straw is worn to one side.
  p.stroke([128, 22, 121, 70, 117, 98], [3.4, 3.4, 3.4], INK); p.stroke([128, 22, 121, 70, 117, 98], [1.8, 1.8, 1.8], '#bd9a68');
  piece(p, (s) => { s.poly([113, 95, 122, 96, 125, 117, 118, 118, 106, 116], '#e0b860'); s.inside((q) => { for (let i = 0; i < 7; i++) q.line(116 + i * 0.8, 96, 107 + i * 3, 118, i % 2 ? '#a8842f' : '#f4dc98'); q.rect(108, 99, 18, 3, '#c4493e'); }); }, INK);
  piece(p, (s) => { s.poly([18, 108, 31, 108, 29, 122, 20, 122], '#b5644a'); s.rect(17, 106, 15, 4, '#d08a68'); }, INK);
  for (const [x, y, c] of [[20, 98, '#e0776a'], [26, 94, '#fff2c8'], [31, 99, '#e0776a']] as const) { p.line(25, 106, x, y, '#4f7f4a'); p.ell(x, y, 2.4, 2.2, c); }
}

// ---------------------------------------------------------------- the beam
function beam(p: Sheet): void {
  // Old pine by a miner's lamp, from the left.
  const r: Ramp = ['#24170f', '#4a3020', '#7a5232', '#a87a4a', '#d2a468'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const grain = noise(x * 0.35, y + Math.sin(x * 0.04) * 4, 3.2, 11), v = 0.78 - Math.hypot((x - 36) / 190, (y - 58) / 120) + (grain - 0.5) * 0.26;
    p.px(x, y, y < 9 || y > 142 ? '#120c0a' : along(r, y < 12 || y > 139 ? v - 0.4 : v, x, y, 0.3));
  }
  const cut = (x: number, y: number, h: number, lean = 0): void => { p.line(x, y, x + lean, y + h, '#1d120c'); p.line(x + 1, y + 1, x + 1 + lean, y + h, '#e6bd80'); };
  // A stroke for each cart. Every row is longer than the one above, and the last runs off the beam.
  // Between them, five times, the same small sky; its crack has always got further.
  const rows = [16, 25, 36, 46, 60];
  rows.forEach((n, i) => {
    const y = 18 + i * 25, x0 = 14;
    p.rect(x0, y, 26, 18, '#1d120c'); p.rect(x0 + 1, y + 1, 24, 16, '#5d3d26'); p.line(x0 + 1, y + 17, x0 + 25, y + 17, '#e6bd80');
    for (const [a, b] of [[4, 14], [9, 12], [15, 13], [20, 15]] as const) { p.line(x0 + a, y + b, x0 + a + 2, y + b - 2, '#d2a468'); p.line(x0 + a + 2, y + b - 2, x0 + a + 5, y + b, '#d2a468'); }
    p.ell(x0 + 5, y + 5, 2, 2, '#d2a468');
    const pts = [13, 1, 11, 4, 14, 6, 12, 9, 15, 11, 13, 15], len = [1, 2, 3, 4, 5][i]!;
    for (let q = 0; q < len; q++) p.line(x0 + pts[q * 2]!, y + pts[q * 2 + 1]!, x0 + pts[q * 2 + 2]!, y + pts[q * 2 + 3]!, '#fff0c0');
    if (i > 2) p.line(x0 + 14, y + 6, x0 + 19, y + 4, '#fff0c0'); if (i > 3) { p.line(x0 + 12, y + 9, x0 + 6, y + 11, '#fff0c0'); p.line(x0 + 19, y + 4, x0 + 23, y + 6, '#fff0c0'); }
    for (let k = 0; k < n; k++) { const c = k % 30, d = k >= 30 ? 9 : 0, x = x0 + 32 + c * 4 + Math.floor(c / 5) * 2.4; if (x > W) continue; cut(Math.round(x), y + d + 1 + Math.round(hash(k, i, 4) * 1.4), 6, Math.round(hash(k, i, 5) * 1.3)); }
  });
}

/** Finn's hand, in from the lower right: one finger on the crack of the fourth sky. */
function pointing(p: Sheet): void {
  const S = RAMPS.skin, T = RAMPS.shirt;
  piece(p, (s) => { s.poly([92, 122, 116, 106, 186, 150, 186, 170, 122, 170], T[1]!); s.inside((q) => { q.poly([92, 122, 116, 106, 186, 150, 186, 156, 116, 114, 97, 127], T[2]!); q.stroke([104, 134, 120, 126, 132, 117], [1.6, 2, 1.4], T[0]!); q.stroke([136, 152, 150, 140], [1.6, 1.2], T[0]!); }); }, INK);
  piece(p, (s) => {
    s.poly([54, 104, 64, 95, 84, 94, 104, 106, 114, 116, 104, 130, 86, 132, 68, 126, 56, 116], S[2]!);
    s.stroke([62, 105, 46, 103, 30, 102], [11, 9.4, 7], S[2]!);
    s.inside((q) => {
      q.stroke([66, 99, 46, 99.6, 30, 99.4], [4, 3, 2], S[3]!); q.poly([64, 95, 84, 94, 104, 106, 112, 114, 86, 101, 66, 100], S[3]!);
      // The other three are bent in under it.
      for (const [x, y] of [[60, 113], [65, 120], [74, 125]] as const) { q.ell(x, y, 7, 4.4, S[2]!); q.stroke([x - 6, y + 3.6, x + 5, y + 4.4], [1.4, 1.2], S[0]!); q.stroke([x - 5, y - 2.4, x + 3, y - 2.6], [1.4, 1], S[3]!); }
      q.stroke([48, 107.4, 60, 109.6], [1.6, 1.6], S[1]!); q.poly([86, 132, 104, 130, 114, 116, 106, 118, 94, 126, 78, 127], S[1]!);
      q.rect(27, 99, 4, 3, S[3]!);
    });
  }, INK);
}

// ---------------------------------------------------------------- the fish
const FX = 88, FY = 78;
function pailFromAbove(p: Sheet): void {
  // Straight down into it: two small arms round the staves, blue rope lying over the rim, water nearly to the top.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#171029', '#231936', '#332548'], 0.6 - Math.hypot((x - FX) / 120, (y - FY) / 100) * 0.6 + (noise(x, y, 12, 5) - 0.5) * 0.3, x, y, 0.4));
  const sk = RAMPS.violetSkin;
  p.blob([28, 96, 16, 120, 10, 160, 166, 160, 160, 120, 148, 96, 88, 130], '#4e3a78'); p.blob([34, 104, 24, 124, 20, 160, 60, 160, 60, 128], '#6d559c');
  p.ell(FX, FY, 59, 55, INK); p.ell(FX, FY, 57.4, 53.4, B.wood); p.ell(FX + 2, FY + 2, 55, 51, B.woodLo); p.ell(FX - 1, FY - 1, 54.6, 50.6, B.woodHi); p.ell(FX, FY, 53, 49, B.wood);
  for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2 + 0.1; p.line(FX + Math.cos(t) * 48, FY + Math.sin(t) * 44, FX + Math.cos(t) * 57, FY + Math.sin(t) * 53, B.woodLo); }
  p.ell(FX, FY, 48.6, 44.6, INK); p.ell(FX, FY, 47, 43, '#2c6f98');
  piece(p, (s) => { s.stroke([32, 60, 20, 84, 34, 118, 66, 136, 92, 139], [6, 6, 6, 6, 6], B.rope); s.inside((q) => { q.stroke([31, 59, 18, 84, 32, 117, 65, 134, 92, 137], [2, 2, 2, 2, 2], B.ropeHi); for (let i = 0; i < 18; i++) { const t = 2.5 - i * 0.075, x = FX + Math.cos(t + 0.4) * 66, y = FY + Math.sin(t + 0.4) * 60; q.line(x - 3, y + 3, x + 3, y - 3, B.ropeLo); } }); }, INK);
  // Fingers over the rim, four on each side.
  for (const m of [-1, 1]) for (let i = 0; i < 4; i++) { const t = m < 0 ? Math.PI - 0.1 - i * 0.16 : 0.1 + i * 0.16, x = FX + Math.cos(t) * 55, y = FY + Math.sin(t) * 51, u = Math.cos(t), v = Math.sin(t); piece(p, (s) => { s.stroke([x + u * 6, y + v * 6, x - u * 7, y - v * 7], [6, 5], sk[m < 0 ? 2 : 1]!); s.px(x - u * 6, y - v * 6, sk[3]!); s.px(x - u * 6 + 1, y - v * 6, sk[3]!); }, INK); }
}
/** Seen from above, bent round on itself: he has just room to turn. Eight drawings of one turn. */
function turning(p: Sheet, f: number): void {
  const n = 8, a0 = (f / n) * Math.PI * 2, R = 22, spine: [number, number][] = [];
  for (let i = 0; i <= 14; i++) { const t = a0 - i * 0.115 - (i > 9 ? (i - 9) * 0.05 * (f % 2 ? 1 : -0.6) : 0), r = R + Math.sin(i * 0.5 + f) * 1.4; spine.push([36 + Math.cos(t) * r * 1.05, 34 + Math.sin(t) * r * 0.92]); }
  const wd = [3, 7.4, 10, 11.4, 11.8, 11.2, 10, 8.4, 6.8, 5.4, 4.2, 3.2, 4.4, 7.4, 9];
  piece(p, (s) => {
    const fl = spine.flat(); s.stroke(fl, wd, B.fish);
    const side = (i: number, v: number): [number, number] => { const [x, y] = spine[i]!, [a, b] = spine[Math.max(0, i - 1)]!, l = Math.hypot(x - a, y - b) || 1; return [x + (-(y - b) / l) * v, y + ((x - a) / l) * v]; };
    if (true) for (const m of [-1, 1]) { const [x, y] = side(4, m * 5), [u, v] = side(6, m * (11 + (f % 2) * 1.6)); s.stroke([x, y, u, v], [4, 1.4], B.fishHi); }
    s.inside((q) => { q.stroke(spine.slice(1, 12).flat(), wd.slice(1, 12).map((v) => v * 0.34), B.fishLo); q.stroke(spine.slice(2, 9).map((_, i) => side(i + 2, -3.4)).flat(), [1, 1.6, 2, 2, 1.8, 1.4, 1], B.fishHi); q.stroke([...spine[12]!, ...spine[14]!], [3, 9], B.fishHi); });
    for (const m of [-1, 1]) { const [x, y] = side(2, m * 3.8); s.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, INK); s.px(Math.round(x) - 1, Math.round(y) - 1, '#ffffff'); }
  }, '#7a2f16');
}

// ---------------------------------------------------------------- two bowls
/** Kitchen boards in the morning; the light of a window lies across them. */
function boards(p: Sheet): void {
  const r: Ramp = ['#5a3a26', '#7d5434', '#a07042', '#c08e56', '#dcb070'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.floor((y + 8) / 24), seam = (y + 8) % 24, beamed = Math.abs(x - 60 - (y - 70) * 0.5) < 44 && Math.abs(((x - (y - 70) * 0.5 - 16) % 45) - 22) > 2;
    const v = 0.36 + (noise(x + k * 90, y * 5, 30, 7) - 0.5) * 0.4 + (beamed ? 0.34 : 0);
    p.px(x, y, seam < 1 ? r[0]! : along(r, v, x, y, 0.25));
  }
  for (let k = 0; k < 7; k++) { const x = 30 + hash(k, 1, 7) * 110; p.rect(x, k * 24 - 7, 1, 23, r[0]!); p.rect(x - 4, k * 24 - 2, 2, 2, r[0]!); p.rect(x + 3, k * 24 - 2, 2, 2, r[0]!); }
}
function bowl(p: Sheet, x: number, y: number, r: number, clay: Ramp, what: string, hi: string): void {
  p.ell(x + 6, y + r * 0.42, r * 1.06, r * 0.55, '#4a2f22');
  piece(p, (s) => {
    s.blob([x - r, y - 1, x - r * 0.86, y + r * 0.42, x - r * 0.5, y + r * 0.66, x + r * 0.5, y + r * 0.66, x + r * 0.86, y + r * 0.42, x + r, y - 1], clay[1]!);
    s.inside((q) => { q.blob([x + r * 0.3, y, x + r * 0.2, y + r, x + r * 1.2, y + r, x + r * 1.2, y], clay[0]!); q.stroke([x - r * 0.8, y + r * 0.16, x - r * 0.5, y + r * 0.46], [2.4, 2], clay[2]!); });
    s.ell(x, y, r, r * 0.42, clay[2]!); s.ell(x, y + 0.6, r * 0.86, r * 0.33, clay[0]!); s.inside((q) => { q.ell(x, y + 2.4, r * 0.84, r * 0.3, what); q.stroke([x - r * 0.6, y + 2, x - r * 0.2, y + 0.4], [1.4, 1], hi); }, (_x, _y, c) => c === clay[0] && _y < y + r * 0.34);
  }, INK);
}
/** His head from above and behind, down at the bowl: both ears, and a tongue. */
function drinker(sheet: Sheet, f: number): void {
  const p = new Sheet(98, 86), U = 24, y = (a: number[]): number[] => a.map((v, i) => (i % 2 ? v + U : v));
  const tan = RAMPS.tan, cream = RAMPS.cream, d = f ? 1 : 0;
  piece(p, (s) => { s.blob(y([60, -8, 34, 0, 24, 12, 21, 28, 26, 44, 40, 48, 54, 42, 74, 30, 96, 22, 96, -8]), tan[2]!); s.inside((q) => { q.blob(y([60, 30, 96, 16, 96, 60, 40, 60, 50, 42]), tan[1]!); q.stroke(y([34, 6, 60, -2, 90, -4]), [6, 6, 6], tan[3]!); }); }, '#3a2420');
  piece(p, (s) => { s.stroke(y([70, -4, 62, 12, 56, 34]), [7, 8, 7], RAMPS.collar[1]); s.inside((q) => q.stroke(y([67, -4, 59, 12, 54, 32]), [2, 2, 2], RAMPS.collar[2])); }, '#3a1a20');
  // The ear that stands, behind; the brown one hangs beside the bowl.
  piece(p, (s) => { s.poly(y([32, 6, 30, -9, 38, -16, 45, 2]), tan[2]!); s.inside((q) => q.poly(y([36, 4, 35, -8, 39, -12, 42, 2]), tan[0]!)); }, '#3a2420');
  piece(p, (s) => { s.blob(y([19, 24 + d, 9, 28 + d, 3, 37 + d, 4, 44 + d, 12, 46 + d, 23, 42 + d, 30, 36]), tan[2]!); s.inside((q) => { q.blob(y([18, 30 + d, 8, 32 + d, 2, 40 + d, 6, 48, 18, 47, 26, 40]), cream[2]!); }); s.rect(3, 59 + d, 5, 4, INK); s.px(4, 59 + d, '#8a8488'); }, '#3a2420');
  piece(p, (s) => { s.blob(y([40, 14, 50, 18, 52, 34, 46, 50 + d, 38, 54 + d, 34, 44, 34, 26]), RAMPS.ear[1]!); s.inside((q) => q.stroke(y([42, 18, 46, 32, 42, 46]), [3, 3, 2], RAMPS.ear[2] ?? RAMPS.ear[1]!)); }, '#2a1818');
  // An eye half shut over the drinking.
  p.stroke(y([20, 27 + d, 25, 28 + d]), [1.6, 1.2], INK); p.rect(19, 47 + d, 5, 1, tan[0]!);
  if (f) { p.stroke(y([8, 45, 8, 51]), [3.4, 3], '#e0776a'); p.rect(7, 74, 3, 2, '#f0a090'); } else p.stroke(y([9, 46, 6, 48]), [2.6, 2], '#e0776a');
  sheet.lay(p);
}

// ---------------------------------------------------------------- the wand, spent
const BUTT = [18, 134] as const, TIP = [150, 22] as const, LAST = 7;
/** Held up against the sky: gray from end to end, eight empty places but one. `state` dusk is the lake in the evening. */
function spent(p: Sheet): void {
  wand(p, BUTT[0], BUTT[1], TIP[0], TIP[1], 11, 0);
  p.map((x, y, c) => { const n = parseInt(c.slice(1), 16), l = ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; return mix(mix('#201e28', '#c9c6cc', Math.min(1, l / 190)), c, 0.08 + (x + y) * 0); });
  const u = socketAt(LAST), x = BUTT[0] + (TIP[0] - BUTT[0]) * u, y = BUTT[1] + (TIP[1] - BUTT[1]) * u;
  p.ell(x, y, 3, 3, GEM[0]); p.ell(x - 0.5, y - 0.5, 2, 2, GEM[1]); p.px(x - 1, y - 1, GEM[2]);
}
/** The hand round the lower end, with a sleeve. */
function fist(p: Sheet): void {
  const sk: Ramp = ['#b07a58', '#e0b088', '#f5d2ac'];
  piece(p, (s) => { s.poly([-4, 112, 26, 98, 46, 130, 30, 156, -4, 156], '#2f6f8f'); s.poly([-4, 118, 20, 104, 28, 112, 2, 134], '#5a9cb8'); s.poly([22, 97, 34, 94, 52, 124, 42, 132], '#1f4d66'); }, INK);
  piece(p, (s) => { s.blob([32, 98, 42, 90, 56, 92, 64, 104, 60, 118, 48, 124, 38, 116], sk[1]!); }, INK);
  for (const [x, y, r] of [[43, 90, -0.6], [50, 95, -0.6], [56, 101, -0.6], [61, 108, -0.6]] as const) piece(p, (s) => { s.stroke([x - 9, y + 8, x, y, x + 7, y + 5 + r], [7.4, 8, 6.6], sk[1]!); s.stroke([x - 7, y + 5, x, y - 1.6], [1.6, 2], sk[2]!); }, INK);
}

// ---------------------------------------------------------------- the big light, with eight pieces cut out of it
const CORE = { x: X + 80, y: Y + 70, r: 50 } as const;
/** The eight places round its rim: no two are cut alike. The fourth has a corner that came out crooked. */
const CUTS: readonly (readonly number[])[] = [
  [-6, -9, 6, -9, 9, 0, 5, 9, -6, 9, -9, 0], [0, -10, 8, -3, 6, 8, -5, 9, -9, -2], [-8, -8, 7, -9, 9, 6, -2, 10, -9, 5], [-7, -9, 5, -8, 12, -4, 7, 1, 7, 9, -8, 8],
  [0, -10, 8, 0, 1, 10, -8, 1], [-8, -7, 1, -10, 9, -4, 7, 8, -7, 7], [-5, -10, 7, -7, 9, 3, 1, 10, -9, 6, -8, -3], [-9, -6, 2, -9, 9, -1, 4, 9, -7, 6],
];
const cutAt = (i: number): [number, number] => { const a = -Math.PI / 2 + (i + 0.5) * (Math.PI / 4); return [CORE.x + Math.cos(a) * 34, CORE.y + Math.sin(a) * 34]; };
function bigLight(p: Sheet, lit: number): void {
  const r: Ramp = lit > 7 ? ['#e0a060', '#ffd68a', '#fff2c8', '#fffdf0'] : ['#9a6a86', '#d8a08c', '#f6d49a', '#fff2c8'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - CORE.x, y - CORE.y) / CORE.r; if (d <= 1) p.px(x, y, along(r, 1.15 - d * 0.95 + (noise(x, y, 13, 9) - 0.5) * 0.3, x, y, 0.5)); }
  CUTS.forEach((c, i) => {
    const [cx, cy] = cutAt(i), at = (k: number, dx = 0, dy = 0): number[] => c.map((v, j) => (j % 2 ? cy + v * k + dy : cx + v * k + dx));
    p.poly(at(1.16), i < lit ? '#fffdf0' : '#7a4a68'); p.poly(at(1), i < lit ? GEM[0] : '#171029');
    if (i < lit) { p.poly(at(0.82), GEM[1]); p.poly(at(0.42, -2, -2), GEM[2]); }
    else { p.poly(at(0.8, 1, 1.4), '#2b2146'); }
  });
}

export const SHOTS: readonly Shot[] = [
  { id: 'big_light', size: [W, H], ground: '#171029', layers: [
    { name: 'sky', by: [], paint: (p) => { p.blend(0, 0, W, H, ['#120c22', '#221838', '#3a2a58', '#4a366c'], 0.7); for (let i = 0; i < 46; i++) p.px(hash(i, 1, 21) * W, hash(i, 2, 21) * H, i % 3 ? '#74538e' : '#cbb8e0'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = 1.25 - Math.hypot(x - CORE.x, y - CORE.y) / 92; if (v > 0 && noise(x, y, 5, 4) * 0.5 + ((x + y) % 2) * 0.4 < v * 0.8) p.px(x, y, v > 0.5 ? '#6d4a78' : '#4a3264'); } } },
    { name: 'rays', live: (b, e) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + (e.calm ? 0 : e.loop * 0.03), l = 4 + (i % 3) * 3 + (e.calm ? 0 : Math.sin(e.loop * 1.7 + i * 2) * 2); for (let j = 0; j < l; j += 2) b.px(CORE.x - X + Math.cos(a) * (CORE.r + 4 + j), CORE.y - Y + Math.sin(a) * (CORE.r + 4 + j), j < 4 ? '#ffd68a' : '#c08a86'); } } },
    { name: 'light', by: ['lit'], paint: (p, _f, l) => bigLight(p, Number(l.lit ?? 0)) },
    // It flickers while it is short of anything.
    { name: 'weak', live: (b, e) => { if (e.calm || Number(e.look.lit ?? 0) > 7) return; const k = Math.sin(e.loop * 5) * Math.sin(e.loop * 2.3); if (k > 0.35) b.pool(CORE.x - X, CORE.y - Y, CORE.r + 2, '#5a3a68', 0.16); } },
    { name: 'spark', live: (b, e) => { const n = Number(e.look.lit ?? 0), t = e.since('lit'); if (n < 1 || t > 0.4) return; const [x, y] = cutAt(n - 1), r = 5 + t * 34; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.rect(x - X + Math.cos(a) * r, y - Y + Math.sin(a) * r, 2, 2, t < 0.2 ? '#fffdf0' : '#a9ecd4'); } } },
    // The rock it stands over.
    { name: 'rock', by: [], push: [0, 2], paint: (p) => { for (let x = 0; x < W; x++) { const h = 136 + Math.round(((x - 88) / 60) ** 2 * 7 + noise(x, 3, 9, 2) * 5); for (let y = h; y < H; y++) p.px(x, y, y === h ? '#ecc08c' : y < h + 2 ? '#8a5f86' : '#2b2146'); } } },
  ], states: { short: { lit: 0 }, half: { lit: 4 }, whole: { lit: 8 } } },
  { id: 'last_speck', size: [W, H], ground: '#2c2440', layers: [
    { name: 'sky', paint: (p, _f, l) => { const dusk = l.state === 'dusk'; p.blend(0, 0, W, H, dusk ? ['#4a4a7c', '#8a6488', '#d08a72', '#f0b878'] : ['#2b2146', '#443468', '#6d5590', '#a88ab8'], 0.7); for (let i = 0; i < 7; i++) { const y = 20 + hash(i, 3, 5) * 100, x = hash(i, 4, 5) * W, w = 26 + hash(i, 5, 5) * 40; p.ell(x, y, w, 2 + hash(i, 6, 5) * 3, dusk ? '#e8a07c' : '#7d66a0'); } }, push: [4, 0] },
    { name: 'wand', by: [], paint: (p) => { spent(p); fist(p); }, move: (e) => [0, Math.round((1 - between(e.t, 0, 0.9)) * 26 + (e.calm ? 0 : Math.sin(e.loop * 1.4)))] },
    { name: 'speck', live: (b, e) => { const u = socketAt(LAST), x = BUTT[0] + (TIP[0] - BUTT[0]) * u - X, y = BUTT[1] + (TIP[1] - BUTT[1]) * u - Y + Math.round((1 - between(e.t, 0, 0.9)) * 26 + (e.calm ? 0 : Math.sin(e.loop * 1.4))), n = e.calm ? 5 : 4 + Math.round(Math.sin(e.loop * 2.6) * 2); b.rect(x - n, y, n * 2 + 1, 1, '#bff5e2', 0.8); b.rect(x, y - n, 1, n * 2 + 1, '#bff5e2', 0.8); } },
  ], states: { dusk: { state: 'dusk' }, veil: { state: 'veil' } } },
  { id: 'notebook', size: [W, H], ground: '#1c1418', layers: [
    { name: 'page', by: [], paint: page, push: [-3, -2] },
    { name: 'lamp', live: (b, e) => { if (!e.calm) b.rect(0, 0, 160, 144, '#1a0c04', 0.05 + 0.04 * Math.sin(e.loop * 7) * Math.sin(e.loop * 2.3)); } },
  ], states: { page: {} } },
  { id: 'spyglass', size: [W, H], ground: '#0a0808', layers: [
    { name: 'far', by: [], paint: doorstep, mask: () => circle(80, 72, 62), soft: 3, move: (e) => (e.calm ? [0, 0] : [Math.round(Math.sin(e.loop * 0.9) * 2), Math.round(Math.sin(e.loop * 1.3 + 1) * 1.6)]) },
    { name: 'glass', by: [], paint: (p) => { p.map((x, y) => (Math.hypot(x - X - 80, y - Y - 72) < 63 ? undefined : '#0a0808')); for (let a = 0; a < 900; a++) { const t = (a / 900) * Math.PI * 2; for (let r = 63; r < 68; r++) p.px(X + 80 + Math.cos(t) * r, Y + 72 + Math.sin(t) * r, r < 64 ? '#e0c070' : r < 66 ? (Math.sin(t + 0.8) < 0 ? '#c49a48' : '#8a6a2c') : '#3a2a18'); } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - X - 80, y - Y - 72) >= 63 && p.get(x, y) == null) p.px(x, y, '#0a0808'); p.stroke([42, 40, 52, 27, 64, 20], [1.4, 2.4, 1], '#fff8e0'); } },
  ], states: { step: {} } },
  { id: 'beam', size: [W, H], ground: '#120c0a', layers: [
    { name: 'wood', by: [], paint: (p) => { beam(p); clean(p, 0); }, push: [-6, 0] },
    { name: 'hand', by: ['finger'], paint: (p, _f, look) => { if (look.finger === 'sky') pointing(p); }, push: [-6, 0], move: (e) => { const k = 1 - between(e.t, 0.1, 0.8); return [Math.round(k * 70), Math.round(k * 40)]; } },
    { name: 'lamp', live: (b, e) => { if (!e.calm) b.rect(0, 0, 160, 144, '#140a04', 0.06 + 0.05 * Math.sin(e.loop * 6) * Math.sin(e.loop * 2.1)); } },
  ], states: { cuts: {}, sky: { finger: 'sky' } } },
  { id: 'fish_in_bucket', size: [W, H], ground: '#171029', layers: [
    { name: 'pail', by: [], paint: pailFromAbove },
    { name: 'light', live: (b, e) => { for (let i = 0; i < 9; i++) { const t = e.loop * 0.5 + i * 0.7, r = 14 + hash(i, 1, 3) * 24, x = 80 + Math.cos(t * 0.6 + i * 2.2) * r, y = 74 + Math.sin(t * 0.6 + i * 2.2) * r * 0.86; b.rect(x - 3, y, 6 + (i % 3) * 2, 1, i % 2 ? '#58b4dc' : '#4a9cc6'); } b.rect(58, 48, 14, 1, '#d6f4fb'); b.rect(55, 50, 6, 1, '#a9dcec'); b.rect(76, 46, 4, 1, '#d6f4fb'); } },
    { name: 'shade', size: [74, 70], at: [47, 46], by: [], frames: 8, fps: 5, paint: (p, f) => { turning(p, f); p.map(() => '#1f5478'); } },
    { name: 'fish', size: [74, 70], at: [44, 40], by: [], frames: 8, fps: 5, paint: turning },
  ], states: { fish: {} } },
  { id: 'two_bowls', size: [W, H], ground: '#5a3a26', layers: [
    { name: 'boards', by: [], paint: boards },
    { name: 'bowls', by: [], paint: (p) => { bowl(p, 48, 62, 25, ['#6a7078', '#9aa2a8', '#dfe6e6'], '#5a9fc4', '#d6f4fb'); bowl(p, 104, 92, 29, ['#5f7a9a', '#8fb0cc', '#e4eef2'], '#9a5a26', '#e6a860'); } },
    { name: 'steam', live: (b) => { b.motes(7, 4, 2.6, (k, d) => ({ x: 84 + d(1) * 22 + Math.sin(k * 6 + d(2) * 6) * 3, y: 84 - k * 26, color: '#fff2dc', size: k < 0.4 ? 2 : 1, alpha: 0.65 * (1 - k) })); } },
    // He comes in after a moment, over the tea, not over the water.
    { name: 'dog', size: [98, 86], at: [92, 10], by: [], frames: 2, frame: (e) => (e.t < 2 ? 0 : Math.floor((e.t - 2) * 5) % 2), paint: (p, f) => { const s = new Sheet(p.w, p.h); drinker(s, f); p.lay(s); }, move: (e) => [Math.round(70 - 70 * between(e.t, 0.7, 1.7)), Math.round(-12 + 12 * between(e.t, 1.1, 1.9))] },
    { name: 'ripples', live: (b, e) => { if (e.t < 2.1) return; const k = (e.t * 2.5) % 1, r = 3 + k * 11; for (const s of [-1, 1]) b.rect(97 + s * r - 1, 91 + (s > 0 ? 0 : 1), 3, 1, '#e6a860'); } },
  ], states: { tea: {} } },
];
