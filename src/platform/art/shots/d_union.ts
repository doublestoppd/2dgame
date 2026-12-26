// D7, the end of the other story, seen from the water at sunrise: the one time we meet the hero's face. He looks at
// the dog; the dog, one eye blue and one brown, watches the float; behind them a lit window, and somebody in it.
// Settings: `bite` true pulls the float under, and he turns to it at last.

import { hash, noise, Sheet, type Ramp } from './kit';
import { pen, piece, type Pen } from './d_tools';
import { dogHead, type DogRamps } from './d_dog';
import { stage, type Brush, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
/** Where the water begins, on the screen. */
const SHORE = 101;
const INK = '#33202c';
const SKIN: Ramp = ['#a86a54', '#cf9670', '#f0c294', '#ffdcae'];
const STRAW: Ramp = ['#8a6f50', '#bf9f6a', '#ead39a', '#fff0c4'];
const SHIRT: Ramp = ['#284a58', '#36697a', '#4a8a96', '#86b4b0'];
const HAIR: Ramp = ['#4a2c22', '#6e4428', '#966540'];
const TROUSERS: Ramp = ['#33262a', '#50402f', '#6e5a42', '#937a5a'];
const DOG: DogRamps = { tan: ['#8a5f42', '#b98656', '#e2aa6c', '#f6cd94'], cream: ['#a88f78', '#d8bf9c', '#fbe8c2', '#fff6de'], ear: ['#4f3029', '#6e4634', '#935f3e', '#bb8a60'] };
/** A pen in screen pixels. */
const scr = (s: Sheet): Pen => pen(s, X, Y, 1);

// ------------------------------------------------------------ behind them
function land(p: Sheet): void {
  const c = scr(p);
  // Sky: four broad bands of a quiet morning, one row of dots between each.
  const SKY = ['#b8a4c4', '#d8b0c0', '#f0c0b0', '#fcd8ac'], end = [9, 23, 38, 99];
  for (let y = 0; y < 60; y++) for (let x = 0; x < W; x++) { const i = end.findIndex((e) => y - Y < e); const near = end[i]! - (y - Y); p.px(x, y, near < 3 && i < 3 && (x + y * 2) % (near + 1) === 0 ? SKY[i + 1]! : SKY[i]!); }
  for (const [x, y, w] of [[20, 13, 34], [30, 16, 20], [128, 9, 40], [142, 12, 26], [120, 25, 22]] as const) { c.stroke([x - w / 2, y, x, y - 1, x + w / 2, y], [1, 4, 1], '#fce4c8'); c.stroke([x - w / 2 + 3, y + 1.6, x + 3, y + 1, x + w / 2 - 1, y + 1.4], [0.6, 1.6, 0.6], '#e8b8b4'); }
  // A far wood and the green slope.
  for (let x = 0; x < W; x++) { const t = Math.round(45 + Y - noise(x, 1, 10, 11) * 8 - noise(x, 5, 4, 12) * 3); p.rect(x, t, 1, 40, '#93a49a'); p.px(x, t, '#b8bca4'); }
  for (let x = 0; x < W; x++) { const t = Math.round(53 + Y + Math.sin((x - X) * 0.035) * 3); p.rect(x, t, 1, 60, '#a4b878'); p.rect(x, t, 1, 2, '#c4cc8c'); p.rect(x, t + 13 + Math.round(noise(x, 3, 16, 7) * 5), 1, 50, '#8ca86c'); }
  // One neighbour, asleep, pale with distance.
  for (const [x, y, w] of [[2, 45, 15]] as const) { p.rect(x + X, y + Y, w, 12, '#dcc0a4'); p.rect(x + X + w - 4, y + Y, 4, 12, '#c0a498'); c.poly([x - 3, y + 1, x + 3, y - 7, x + w - 3, y - 7, x + w + 3, y + 1], '#b08488'); c.poly([x - 3, y + 1, x - 2, y - 1, x + w + 2, y - 1, x + w + 3, y + 1], '#8c6c7c'); }
  // Her cottage, clear of both their heads: one plain wall, a roof, and the window with its shutters open.
  p.rect(101 + X, 2 + Y, 50, 54, '#d8b498'); p.rect(142 + X, 2 + Y, 9, 54, '#bc9488'); p.rect(101 + X, 2 + Y, 50, 3, '#a87c78');
  c.poly([94, 3, 98, -10, 154, -10, 158, 3], '#a8685c'); c.poly([94, 3, 95, 0, 157, 0, 158, 3], '#7c4a50');
  for (const x of [WIN.x - 7, WIN.x + 17]) { p.rect(x + X, WIN.y + Y, 6, 16, '#4f7a74'); p.rect(x + X, WIN.y + Y, 1, 16, '#7ba79a'); for (let y = 2; y < 15; y += 3) p.rect(x + 1 + X, WIN.y + y + Y, 4, 1, '#3b5c5c'); }
  p.rect(WIN.x - 1 + X, WIN.y - 1 + Y, 18, 17, '#6c4440'); p.rect(WIN.x + X, WIN.y + Y, 16, 16, '#f6b45c'); p.rect(WIN.x + X, WIN.y + Y, 16, 3, '#cc8248'); p.rect(WIN.x + 9 + X, WIN.y + 3 + Y, 7, 9, '#ffd684');
  // Its light lies on the sill and a little way down the wall.
  p.rect(WIN.x - 2 + X, WIN.y + 16 + Y, 20, 2, '#ffe2a0'); p.rect(WIN.x - 2 + X, WIN.y + 18 + Y, 20, 1, '#8c5c50'); p.rect(WIN.x + 1 + X, WIN.y + 19 + Y, 14, 2, '#ecc49c');
  // Bushes at the foot of it.
  for (const [x, y, r] of [[96, 57, 5], [134, 56, 8], [148, 58, 7], [124, 58, 6], [24, 58, 6], [16, 57, 4]] as const) { c.ell(x, y, r * 1.3, r, '#7c9a68'); c.ell(x - 1, y - 2, r, r * 0.55, '#a4b878'); }
}
/** Nell in her window, dim against the lamp behind her. f 1, 2: a hand up. */
const WIN = { x: 119, y: 4 };
function nell(p: Sheet, f: number): void {
  const c = scr(p), x = WIN.x, y = WIN.y;
  c.blob([x + 1.4, y + 16, x + 2, y + 12.4, x + 4.4, y + 10.8, x + 8.4, y + 10.8, x + 10.8, y + 12.4, x + 11.4, y + 16], '#8a4250');
  c.ell(x + 6.4, y + 2.9, 1.9, 1.7, '#9c8c8c'); c.ell(x + 6.4, y + 7, 3.7, 4.2, '#9c8c8c');
  c.blob([x + 4, y + 7, x + 5, y + 5.4, x + 8, y + 5.4, x + 9, y + 7, x + 8.4, y + 10.6, x + 6.4, y + 11.4, x + 4.4, y + 10.6], '#c98a68');
  if (f) { const hx = x + (f > 1 ? 12 : 14); c.stroke([x + 9.8, y + 13.6, x + 12.4, y + 11.4, hx, y + 8], [2.6, 2.2, 1.8], '#8a4250'); c.dot(hx - 1, y + 5, '#c98a68', 3, 3); }
  p.rect(x - 2 + X, y + 16 + Y, 20, 1, '#ffe2a0');
}

/** The bank: grass above, a low earth edge in its own shadow, where legs can hang. */
function bank(p: Sheet): void {
  const top = (x: number): number => 86 + Math.sin(x * 0.05 + 1) * 1.5;
  for (let x = 0; x < W; x++) { const t = Math.round(top(x - X)) + Y; p.rect(x, t, 1, 12, '#6f9a54'); }
  for (let i = 0; i < 130; i++) { const x = hash(i, 1, 23) * W, y = top(x - X) + Y + 1 + hash(i, 2, 23) * 4, h = 4 + hash(i, 3, 23) * 6, b = (hash(i, 4, 23) - 0.4) * 5; p.stroke([x, y + 2, x + b * 0.3, y - h * 0.5, x + b, y - h], [2, 1.4, 0.3], ['#6f9a54', '#97b85e', '#c4cc78'][i % 3]!); }
  for (let x = 0; x < W; x++) {
    const t = Math.round(SHORE - 9 + noise(x, 2, 6, 25) * 3) + Y;
    p.rect(x, t, 1, SHORE + Y - t, '#6e4a40'); p.rect(x, SHORE + Y - 3, 1, 3, '#533638'); p.px(x, t, '#4c6c44');
    if (hash(x, 5, 25) > 0.6) p.rect(x, t, 1, 2 + Math.floor(hash(x, 6, 25) * 4), '#6f9a54');
  }
  for (let i = 0; i < 15; i++) p.rect(hash(i, 1, 26) * W, SHORE - 5 + Y - hash(i, 2, 26) * 2, 3 + hash(i, 3, 26) * 5, 1, '#94685a');
}

// --------------------------------------------------------------- the hero
/** `to` 1 looks right, at the dog; -1 left and down, at the float; 0 on the way. */
function face(p: Sheet, up: number, to: number): void {
  const hx = 45, hy = 42 + up + (to < 0 ? 1 : 0);
  const at = (s: Sheet): Pen => pen(s, hx + X, hy + Y, 1, to * 0.075);
  const q = to * 4.2;
  // Hair behind, then the face, then the ear on the side turned to us.
  piece(p, (s) => at(s).blob([-15, -12, 15, -12, 15.4, -2, 13.6 + q * 0.2, 5, 8, 8, -8, 8, -13.6 + q * 0.2, 5, -15.4, -2], HAIR[0]!), INK);
  piece(p, (s) => {
    const c = at(s);
    c.blob([-13, -10, 13, -10, 13.2 + q * 0.06, -1, 12.6 + q * 0.12, 5, 8.8 + q * 0.4, 11.4, 3.4 + q * 0.7, 14.6, -3.4 + q * 0.7, 14.6, -8.8 + q * 0.4, 11.4, -12.6 + q * 0.12, 5, -13.2 + q * 0.06, -1], SKIN[2]!);
    // One shadow, under the hat, and a narrow one down the side away from the sun.
    s.map((x, y) => { const [u, v] = c.back(x + 0.5, y + 0.5); return v < -4.6 + Math.abs(u) * 0.06 ? SKIN[1]! : u > 10.4 + q * 0.2 && v < 7 ? SKIN[1]! : undefined; });
  }, INK);
  const c = at(p);
  if (to) { const e = -to * 13; c.ell(e, 2.6, 2.6, 3.6, INK); c.ell(e + to * 0.4, 2.6, 1.8, 2.8, to > 0 ? SKIN[3]! : SKIN[1]!); c.dot(e - 0.5, 2, SKIN[0]!, 1, 2); }
  // Hair on the brow: three tufts, and a lock in front of the ear.
  const lock = (x: number, w: number, l: number, k: number): void => c.poly([x - w / 2, -11, x + w / 2, -11, x + w * 0.1, -11 + l], HAIR[k]!);
  lock(-9 + q * 0.6, 9, 9.4, 1); lock(9 + q * 0.6, 8, 8, 1); lock(q * 0.7 - 1, 10, 8, 1); lock(-4 + q * 0.7, 6, 7, 2);
  if (to) c.blob([-to * 14.6, -10, -to * 9, -10, -to * 10.2, -3, -to * 11.4, 1.6, -to * 13.6, -1], HAIR[to > 0 ? 1 : 0]!);
  // Eyes: two upright ovals on one line, one glint each. Wide apart, low: he is young.
  const ey = to < 0 ? 3 : 2.2;
  for (const m of [-1, 1]) {
    const ex = m * 5.4 + q * 1.05, wide = Math.sign(m) === Math.sign(to) ? 1.55 : 1.95;
    c.ell(ex, ey, wide, 3.2, '#2a1820');
    c.dot(ex - 0.9 + (to < 0 ? -0.6 : to > 0 ? 0.5 : 0), ey - (to < 0 ? 0.4 : 2.4), '#fffaf0', 1, 2);
    // Brows: soft, and up in surprise once there is a bite.
    const b = to < 0 ? -4.6 : -3.4;
    c.stroke([ex - 2.4, b + 0.7, ex, b - 0.2, ex + 2.4, b + 0.5], [0.7, 1.2, 0.7], HAIR[0]!);
  }
  c.stroke([q * 1.35 + to * 0.4, 5.2, q * 1.35 + to * 1.2, 6.8, q * 1.35 - to * 0.4, 7.2], [0.6, 1.2, 0.8], SKIN[1]!);
  c.ell(-9 + q * 0.9 + (to < 0 ? 2 : 0), 7.6, 2.3, 1.4, '#f4a98a'); c.ell(9 + q * 0.8 - (to > 0 ? 1.4 : 0), 7.6, 1.9, 1.4, '#e89c7e');
  const mx = q * 1.12;
  if (to < 0) { c.blob([mx - 2.6, 9.8, mx, 9.2, mx + 2.6, 9.8, mx + 1.6, 12, mx - 1.6, 12], '#7a3438'); c.dot(mx - 1, 11, '#e07a72', 2, 1); }
  else { c.dot(mx - 1.6, 10.6, '#8c463c', 4, 1); c.dot(mx - 2.6, 9.5, '#8c463c'); c.dot(mx + 2.4, 9.9, '#8c463c'); }
  // The hat: brim, then crown and band.
  piece(p, (s) => {
    const h = at(s);
    h.blob([-29, -13, -21, -16.6, 0, -18, 21, -16.6, 29, -13, 24, -10, 12, -8.6, 0, -8.2, -12, -8.6, -24, -10], STRAW[2]!);
    s.map((x, y) => { const [u, v] = h.back(x + 0.5, y + 0.5); return v > -11.6 + (u / 29) ** 2 * -1.6 ? STRAW[u > 4 ? 0 : 1]! : u < -5 && v < -13.4 ? STRAW[3]! : undefined; });
  }, INK);
  piece(p, (s) => {
    const h = at(s);
    h.blob([-14, -15, -13.8, -21, -11, -27.6, -5, -31, 3, -31.4, 9.6, -29, 13.2, -23, 14, -15, 7, -13.2, -7, -13.2], STRAW[2]!);
    s.inside((k) => { const d = at(k); d.blob([-14, -17, -12.6, -26, -5, -31, 1, -31, -4, -27, -7, -21, -7, -15], STRAW[3]!); d.blob([7, -31, 15, -26, 15, -13, 8, -13, 9.6, -20, 9, -26], STRAW[1]!); d.blob([-15, -18.4, -7, -16.6, 7, -16.6, 15, -18.4, 15, -12, -15, -12], '#7a5a4a'); d.blob([-15, -18.4, -9, -17, -9, -12, -15, -12], '#a07c60'); });
  }, INK);
}

const at = (pts: readonly number[]): number[] => pts.map((v, i) => v + (i % 2 ? Y : X));
/** Everything of him below the chin. Slight: the hat is wider than he is. */
function trunk(p: Sheet, up: number): void {
  piece(p, (s) => {
    s.blob(at([38, 58 + up, 52, 58 + up, 59, 61 + up, 61.6, 68, 58, 78, 58, 88, 32, 88, 32, 78, 28.4, 68, 31, 61 + up]), SHIRT[2]!);
    s.inside((k) => { const c = scr(k); c.blob([53, 56, 64, 60, 64, 90, 50, 90, 53, 80, 55, 70], SHIRT[1]!); c.blob([28, 66, 31, 60, 38, 57, 36, 64, 35, 72, 31, 74], SHIRT[3]!); c.stroke([38, 86, 42, 81, 48, 79], [0.8, 2, 0.6], SHIRT[1]!); c.stroke([56, 84, 52, 80, 49, 74], [0.8, 1.8, 0.6], SHIRT[0]!); });
    const c = scr(s);
    c.blob([39.6, 55 + up, 50.4, 55 + up, 50, 60 + up, 45.4, 65 + up, 40.4, 60 + up], SKIN[1]!);
    c.stroke([38, 57.6 + up, 40.4, 61 + up, 45, 66 + up], [2.4, 3, 1.6], SHIRT[3]!); c.stroke([52, 57.6 + up, 50, 61 + up, 45.6, 66 + up], [2.4, 3, 1.6], SHIRT[0]!);
  }, INK);
}
/** He sits on the edge: knees towards us, shins hanging, boots over the water, one lower than the other. */
function legs(p: Sheet): void {
  piece(p, (s) => scr(s).blob([33, 77, 45, 79, 57, 77, 61, 84, 45, 88, 29, 84], TROUSERS[0]!), INK);
  for (const [k, m, d] of [[32, -1, 1.6], [58, 1, -2]] as const) {
    piece(p, (s) => { const c = scr(s); c.stroke([k, 86, k + m * 0.4, 93, k + m, 100 + d], [9.6, 8.6, 8], TROUSERS[1]!); c.stroke([k - 5, 90.6, k, 92, k + 5, 90.6], [2, 2.6, 2], TROUSERS[0]!); s.rim(TROUSERS[2]!, -1, 0, 2, (_x, y) => y < 93 + Y); }, INK);
    piece(p, (s) => {
      const c = scr(s), x = k + m;
      c.blob([x - 4.4, 97 + d, x + 4.4, 97 + d, x + 4.6, 101 + d, x + 6 + m * 0.6, 105 + d, x + 3.6 + m, 108.6 + d, x - 3.6 + m, 108.6 + d, x - 6 + m * 0.6, 105 + d, x - 4.6, 101 + d], '#74503c');
      s.inside((q) => { const b = scr(q); b.blob([x - 5, 102 + d, x + m, 101 + d, x + 3, 102.4 + d, x + 1, 105 + d, x - 4, 105.6 + d], '#a8785a'); b.poly([x - 9, 107 + d, x + 9, 107 + d, x + 9, 111 + d, x - 9, 111 + d], '#432c2c'); });
      c.dot(x - 4.4, 97 + d, '#a8785a', 9, 2); c.dot(x - 2, 100.4 + d, '#e8d0a0', 4, 1);
    }, INK);
    // The thigh comes at us and ends in a round knee.
    piece(p, (s) => {
      const c = scr(s);
      c.blob([45 + m, 79, 45 + m * 9, 76.6, k + m * 5.6, 79, k + m * 7.6, 84, k + m * 5.4, 90, k, 91.6, k - m * 5.6, 90, k - m * 7.4, 85], TROUSERS[2]!);
      s.inside((q) => { const b = scr(q); b.blob([k + 3, 76, k + 12, 78, k + 10, 94, k - 7, 94, k - 6, 89, k + 1, 88, k + 4.6, 84], TROUSERS[1]!); b.blob([k - 6, 83, k - 3.6, 80, k + 0.6, 79.6, k + 1.6, 81.6, k - 1.6, 83, k - 4.4, 85.6], TROUSERS[3]!); });
    }, INK);
  }
}
/** Rod, arms and hands. `pull` bends the rod down. */
const TIP = [[9, 47], [9, 62]] as const;
/** Everybody has moved a little apart: him to the left, the dog to the right. */
const HX = -5, GX = 3;
function arms(p: Sheet, up: number, pull: number): void {
  const t = TIP[pull]!, l = pull * -4, rod = pull ? [54, 87, 46, 79, 37, 73, 24, 58, 14, 53, t[0], t[1]] : [54, 87, 46, 82, 37, 77.6, 22, 63, t[0], t[1]];
  const sleeve = (pts: number[], base: string, lit: string, dim: string): void => piece(p, (s) => { scr(s).stroke(pts, [7.4, 7, 6, 5], base); s.rim(dim, 1, 1, 2); s.rim(lit, -1, -1, 1); }, INK);
  sleeve([57.6, 64 + up, 61, 72, 57, 78 + l * 0.6, 50, 82 + l], SHIRT[1]!, SHIRT[2]!, SHIRT[0]!);
  p.stroke(at(rod), [3.6, 3.4, 3, 2.6, 2.2], INK); p.stroke(at(rod), [1.8, 1.6, 1.4, 1, 0.6], '#b87a48'); p.curve(at(rod.map((v, i) => (i % 2 ? v - 0.6 : v))), '#dca468');
  sleeve([32.4, 64 + up, 28.4, 72, 30, 78 + l * 0.6, 36, 79.6 + l], SHIRT[2]!, SHIRT[3]!, SHIRT[1]!);
  const hand = (x: number, y: number, a: number): void => piece(p, (s) => { const h = pen(s, x + X, y + Y, 1, a); h.blob([-3.6, -2.4, 0, -3.4, 3.6, -2.2, 3.8, 1.4, 1.6, 3.2, -3, 2.8], SKIN[2]!); h.curve([-0.8, 0.4, -0.6, 2.8], SKIN[0]!); h.curve([1.6, 0.2, 1.6, 2.6], SKIN[0]!); h.curve([-2.6, -2, 0, -2.6, 2.6, -1.6], SKIN[3]!); }, INK);
  hand(49.6, 83.4 + l, 0.4); hand(38, 78.6 + l, 0.3);
}

// ---------------------------------------------------------------- the dog
const DX = 102, DY = 46;
function body(p: Sheet, up: number, tail: number): void {
  const { tan, cream } = DOG;
  piece(p, (s) => { const c = scr(s), e = [[128, 72], [131, 76], [124, 69]][tail]!; c.stroke([112, 88, 121, 87, 127, 81, e[0]!, e[1]!], [5, 6.4, 6, 1.6], tan[2]!); s.rim(tan[1]!, 1, 1, 2); s.inside((k) => scr(k).stroke([127, 80, (127 + e[0]!) / 2 + 0.4, (80 + e[1]!) / 2, e[0]!, e[1]! - 1], [5, 7, 4], cream[2]!), (_x, y) => y < 80 + Y); }, INK);
  piece(p, (s) => {
    s.blob(at([90, 64 + up, 111, 64 + up, 114, 72, 119, 82, 118, 90, 112, 93.6, 90, 93.6, 85, 90, 85, 82, 89, 72]), tan[2]!);
    s.inside((k) => { const c = scr(k); c.blob([110, 62, 124, 80, 122, 96, 105, 96, 111, 88, 111, 76], tan[1]!); c.blob([93, 66, 107, 66, 109, 74, 106, 84, 101, 88, 95, 84, 91.6, 75], cream[2]!); c.blob([103, 66, 109, 66, 110, 76, 106, 85, 101, 89, 104, 78], cream[1]!); c.stroke([110, 80, 114.6, 84, 113, 91], [0.6, 1.2, 0.6], tan[0]!); });
  }, INK);
  // Hind paws and the leg he stands on.
  for (const x of [89, 113]) piece(p, (s) => { scr(s).blob([x - 5, 91, x, 89, x + 5, 91, x + 5, 95, x - 5, 95], cream[x > 100 ? 1 : 2]!); }, INK);
  piece(p, (s) => { const c = scr(s); c.stroke([106, 73 + up, 106.6, 82, 106, 91], [7.4, 6.4, 6.4], tan[2]!); s.rim(tan[1]!, 1, 0, 2); c.blob([101, 91, 106, 88.4, 111, 91, 111.4, 95.4, 101, 95.4], cream[2]!); c.dot(104, 93, cream[0]!, 1, 2); c.dot(107, 93, cream[0]!, 1, 2); }, INK);
}
/** The other paw is on his friend's knee: down from the shoulder, a bend, and along to the top of it. */
function paw(p: Sheet, up: number): void {
  const { tan, cream } = DOG;
  piece(p, (s) => {
    const c = scr(s);
    c.stroke([94, 69 + up, 89, 77 + up * 0.5, 83.6, 83], [10, 9.4, 8.4], tan[2]!); s.rim(tan[1]!, 1, 1, 2);
    c.stroke([84.6, 83.4, 76, 80.4, 66, 76.4], [8.4, 7.4, 7], tan[2]!); s.rim(tan[1]!, 0, 1, 2, (x) => x > 88 + X);
    s.rim(tan[3]!, -1, -1, 1, (x) => x > 90 + X);
    c.blob([70, 72.6, 62, 71.6, 54, 73.6, 49.6, 77.6, 49.8, 82, 53.4, 83.6, 59, 82.4, 65, 81.4, 69, 80.4], cream[2]!);
    s.rim(cream[1]!, 0, 1, 2, (x) => x > 70 + X); c.dot(52, 79, cream[0]!, 1, 4); c.dot(56, 79, cream[0]!, 1, 4);
  }, INK);
  piece(p, (s) => { const c = scr(s); c.stroke([91.6, 66 + up, 102.6, 69.4 + up, 113.6, 66 + up], [4.6, 5, 4.6], '#c4493e'); s.rim('#e88870', 0, -1, 1, (x) => x > 105 + X); s.rim('#903835', 0, 1, 1); }, INK);
  piece(p, (s) => { const c = scr(s); c.ell(102.6, 73.6 + up, 3.2, 3.2, '#f6d76a'); c.dot(101, 71.8 + up, '#fff8e0', 2, 1); }, INK);
}

// -------------------------------------------------------------- the water
/**
 * What the water makes of them: the two of them as they sit there, turned over and pressed flat, in four plain values
 * with level cuts, more of them towards us. Blue stays blue. f 0 still; 1, 2 broken up by the rings.
 */
function image(p: Sheet, f: number): void {
  const WATER = ['#d4a8a4', '#a894a8', '#7e86aa', '#5e74a0'], k = 0.5;
  for (let y = 0; y < p.h; y++) { const i = y < 7 ? 0 : y < 16 ? 1 : y < 29 ? 2 : 3; p.rect(0, y, W, 1, WATER[i]!); if (i < 3 && [6, 15, 28].includes(y)) for (let x = 0; x < W; x += 2) p.px(x, y, WATER[i + 1]!); }
  p.rect(0, 0, W, 3, '#6c5c70');
  const him = new Sheet(W, H), dog = new Sheet(W, H), s = new Sheet(W, H);
  trunk(him, 0); legs(him); face(him, 0, f ? 0 : 1); arms(him, 0, 0); body(dog, 0, 0);
  s.lay(dog, GX, 0); s.lay(him, HX, 0); paw(s, 0);
  dogHead(s, DX + X, DY + Y, 0.95, -0.05, DOG, { left: 'brown', right: 'brown', gaze: [-1, 0.9] }, INK);
  const TONES = ['#4a4c74', '#6c6484', '#9c8490', '#cca896', '#ecc8a4'];
  const tone = (c: string): string => { const n = parseInt(c.slice(1), 16), l = ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; return TONES[l < 0.24 ? 0 : l < 0.42 ? 1 : l < 0.62 ? 2 : l < 0.8 ? 3 : 4]!; };
  for (let y = 0; y < p.h; y++) {
    const v = y / p.h, gap = Math.max(f ? 3 : 4, Math.round(9 - v * 7));
    if (y > 5 && (y + f) % gap === 0) continue;
    const sway = Math.round(Math.sin(y * 0.9 + f * 2.1) * (f ? 1 + v * 4 : v * 1.4));
    for (let x = 0; x < W; x++) {
      const from = Math.round(SHORE + Y - y / k);
      // (Water keeps no outlines: a line takes the colour beside it.)
      let o = s.get(x + sway, from);
      for (let n = 1; o === INK && n < 4; n++) o = s.get(x + sway - n, from);
      if (!o || (hash(Math.floor((x + y * 7) / 9), y, 41 + f) < (f ? 0.14 + v * 0.34 : v * 0.16))) continue;
      p.px(x, y, tone(o));
    }
  }
  // The one blue eye, plain to see.
  const ex = 93 + X, ey = Math.round((SHORE - 46) * k); p.rect(ex - 1, ey, 5, 2, '#8ab4ff'); p.rect(ex + (f ? 3 : 0), ey + 2, 3, 1, '#dcecff');
  // Level strokes of morning, few and long.
  for (let i = 0; i < 18; i++) { const y = 2 + Math.floor(hash(i, 1, 43) * (p.h - 3)), l = 4 + (y / p.h) * 18 * hash(i, 3, 43); p.rect(Math.round(hash(i, 2, 43) * W), y, Math.round(l), 1, i % 3 ? '#fcd8ac' : '#fff0c4'); }
}

const FLOAT = { x: 13, y: 121 };
const bitten = (e: Env): number => (e.look.bite === true ? Math.min(99, e.since('bite')) : -1);
/** The rod is bent, now and then a little less. */
const pulled = (e: Env): number => { const t = bitten(e); return t < 0.42 ? 0 : t < 99 && !e.calm && t % 2.4 > 2.1 ? 0 : 1; };
function float(b: Brush, e: Env): void {
  const t = bitten(e), bob = t < 0 ? stage((e.loop / 2.4) % 1, 0.5) : 0;
  const dip = t < 0 ? 0 : t < 0.18 ? 3 : t < 0.42 ? 0 : t < 0.6 ? 5 : 20;
  // Whatever it is swims to and fro with the line.
  const swim = t > 0.42 ? Math.round(6 + Math.sin(Math.max(0, t - 0.6) * 1.5) * 4) : 0;
  const x = FLOAT.x + swim, y = FLOAT.y + bob;
  const ring = (cx: number, r: number, a: number, c: string): void => { if (a <= 0) return; for (let q = 0; q < 32; q++) { const g = (q / 32) * Math.PI * 2; b.rect(cx + Math.cos(g) * r, y + 1 + Math.sin(g) * r * 0.3, Math.max(1, r * 0.16), 1, c, a); } };
  if (t < 0) { const r = (e.loop / 4.8) % 1; ring(x, 6 + r * 11, 0.75 - r * 0.75, '#fff0c4'); }
  else {
    for (const at of [0, 0.42, 0.66]) { const r = (t - at) / 1.7; if (r > 0 && r < 1) ring(FLOAT.x + 3, 3 + r * 36, 1 - r, '#fff6de'); }
    // Then one every 1.2 s, where the line goes in.
    if (t > 1.2) for (const d of [0, 1.2]) { const u = ((t === 99 ? e.loop : t) + d) % 2.4 / 2.4; ring(x, 3 + u * 26, 1 - u, u < 0.5 ? '#fff6de' : '#fcd8ac'); }
  }
  if (t > 0.42 && t < 0.95) for (let i = 0; i < 9; i++) { const u = (t - 0.42) / 0.53, g = (i / 8 - 0.5) * 2; b.rect(x + g * 12 * u, y - Math.sin(u * Math.PI) * (13 - Math.abs(g) * 7), i % 3 ? 1 : 2, 2, '#fffaf0'); }
  // The line, slack in a slow curve, or tight and slanting.
  const [t0, ty] = TIP[pulled(e)]!, tx = t0 + HX, end = y - 6 + Math.min(dip, 7);
  for (let j = 1; j <= end - ty; j++) { const v = j / (end - ty); b.px(t > 0.42 ? tx + (x - tx) * v : tx + (x - tx) * v + Math.sin(v * Math.PI) * 4, ty + j, t > 0.42 ? '#fffaf0' : '#fff0c4'); }
  if (dip >= 14) return;
  const cut = (dy: number, h: number, w: number, c: string, dx = 0): void => { const top = y + dy + dip, v = Math.min(h, y + 2 - top); if (v > 0) b.rect(x - Math.floor(w / 2) + dx, top, dx ? 1 : w, v, c); };
  cut(-7, 2, 1, INK); cut(-5, 3, 5, '#d04a34'); cut(-5, 3, 5, '#f49a7a', 1); cut(-2, 3, 5, '#fff6de'); cut(1, 1, 3, '#d8bf9c');
}

const breath = (e: Env): number => stage((e.loop / 3.8) % 1, 0.5);
const pant = (e: Env): number => stage((e.loop / 2.7) % 1, 0.45);
const blinks = (e: Env): boolean => (e.loop % 6.1) > 5.95;
/** 0 at the dog, 1 between, 2 at the float; at the very end he looks round at the dog again. */
const turn = (e: Env): number => { const t = bitten(e); return t < 0.62 ? 0 : t < 0.72 ? 1 : t > 8.4 && t < 99 ? (t < 8.5 ? 1 : 0) : 2; };
const EXCITED: readonly [number, number] = [1, 0.6];
export const SHOTS: readonly Shot[] = [{
  id: 'd7_union', size: [W, H], ground: '#5e74a0',
  layers: [
    { name: 'land', paint: (p) => land(p), by: [], push: [2, 0] },
    { name: 'nell', paint: nell, by: [], push: [2, 0], frames: 3, frame: (e) => { const t = bitten(e); return t < 5 || t === 99 ? 0 : 1 + stage((t / 0.7) % 1, 0.5); } },
    { name: 'bank', paint: (p) => bank(p), by: [] },
    { name: 'image', size: [W, 48], at: [-X, SHORE], by: [], paint: image, frames: 3, frame: (e) => { const t = bitten(e); return t > 0.6 && t < 5.4 ? 1 + stage((e.loop / 0.9) % 1, 0.5) : 0; }, wave: (e) => { const t = bitten(e); return { amp: t >= 0 && t < 5 ? 2 : 1, length: 11, speed: t >= 0 && t < 5 ? 4 : 1.6, from: 6 }; } },
    { name: 'edge', live: (b, e) => { for (let i = 0; i < 8; i++) { const l = 9 + 10 * hash(i, 1, 3) + Math.sin(e.loop * 1.2 + i) * 3; b.rect(i * 21 + hash(i, 2, 3) * 8, SHORE, l, 1, '#fff0c4'); } } },
    { name: 'body', at: [GX - X, -Y], by: [], frames: 6, frame: (e) => { const t = bitten(e), w = t >= 0.5 ? [0, 1, 0, 2][Math.floor(e.loop * (e.calm ? 3 : 6)) % 4]! : 0; return pant(e) + w * 2; }, paint: (p, f) => body(p, -(f & 1), f >> 1) },
    { name: 'trunk', at: [HX - X, -Y], by: [], frames: 2, frame: breath, paint: (p, f) => trunk(p, -f) },
    { name: 'legs', at: [HX - X, -Y], by: [], paint: (p) => legs(p) },
    { name: 'face', at: [HX - X, -Y], by: [], frames: 6, frame: (e) => breath(e) + turn(e) * 2, paint: (p, f) => face(p, -(f & 1), [1, 0, -1][f >> 1]!) },
    { name: 'arms', at: [HX - X, -Y], by: [], frames: 4, frame: (e) => breath(e) + pulled(e) * 2, paint: (p, f) => arms(p, -(f & 1), f >> 1) },
    { name: 'paw', by: [], frames: 2, frame: pant, paint: (p, f) => paw(p, -f) },
    {
      name: 'head', by: [], frames: 6, frame: (e) => pant(e) + (blinks(e) ? 4 : bitten(e) >= 0 || (e.loop % 5.3) < 0.16 ? 2 : 0),
      paint: (p, f) => { dogHead(p, DX + X, DY + Y - (f & 1), 0.95, -0.05, DOG, { left: 'blue', right: 'brown', gaze: [-1, 0.9], shut: f >= 4, ears: f >> 1 === 1 ? EXCITED : [0, 0], panting: f >> 1 === 1 }, INK); },
    },
    { name: 'float', live: float },
  ],
  states: { sunrise: {}, bite: { bite: true } },
}];
