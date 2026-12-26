// B3 and B4, the blow, in two pictures that hardly move: the hand; and what it does. Two colours and a white.

import { area, off, piece } from './b_flesh';
import { laid } from './b_oswin_head';
import { hash, RAMPS, Sheet } from './kit';
import { stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);
const B = RAMPS.breach, BLACK = B[0], DIM = B[2], MID = B[3], LIT = B[4], CORE = B[5];

/** Sharp rays out of (cx, cy). */
function rays(p: Sheet, cx: number, cy: number, n: number, seed: number, c: string, from: number, to: number, wide: number): void {
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(i, 1, seed) * 0.8) / n) * Math.PI * 2, w = wide * (0.3 + hash(i, 2, seed)), r = from + hash(i, 3, seed) * (to - from) * 0.4;
    p.poly([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a - w) * to, cy + Math.sin(a - w) * to, cx + Math.cos(a + w) * to, cy + Math.sin(a + w) * to], c);
  }
}

/** Where the light stands, in the hollow of his hand. */
const EX = 40, EY = 62;
function dark(p: Sheet, f: number): void {
  // Night, and the light tearing it in hard wedges right to the edges.
  p.fill(B[1]);
  p.ell(X + 128, Y + 48, 58, 74, '#351d56');
  rays(p, X + EX, Y + EY, 13, 5, BLACK, 0, 220, 0.1);
  rays(p, X + EX, Y + EY, 11, 9, DIM, 0, 220, 0.09);
  // The brightest run to a point.
  for (let i = 0; i < 12; i++) {
    const a = ((i + hash(i, 1, 9) * 0.7) / 12) * Math.PI * 2, l = (44 + hash(i, 3, 9) * 50) * (1 + f * 0.2), w = 0.11 + hash(i, 2, 9) * 0.07, cx = X + EX, cy = Y + EY;
    p.poly([cx + Math.cos(a - w) * 22, cy + Math.sin(a - w) * 22, cx + Math.cos(a) * l, cy + Math.sin(a) * l, cx + Math.cos(a + w) * 22, cy + Math.sin(a + w) * 22, cx, cy], i % 3 ? MID : LIT);
  }
}
/** Vaelkor behind his own hand: a horned hood, a shoulder, one eye. All black but for the edge that looks at the light. */
function caster(p: Sheet): void {
  const s = new Sheet(W, H), k = (...q: number[]): void => s.blob(o(...q), BLACK);
  // Cape and shoulders, going off to the right.
  k(112, 72, 124, 64, 142, 62, 162, 66, 190, 76, 190, 170, 106, 170, 112, 140, 108, 112, 106, 88);
  // Horns, then the hood with his face in it, from the side.
  s.stroke(o(133, 34, 122, 27, 116, 16, 119, 5), [9, 7, 4.6, 0.6], BLACK); s.stroke(o(146, 32, 155, 25, 159, 14, 155, 4), [9, 7, 4.6, 0.6], BLACK);
  k(121, 36, 128, 28, 139, 25, 151, 29, 158, 40, 160, 58, 156, 74, 130, 76, 122, 66);
  k(123, 36, 120, 41, 118, 47, 113.6, 53, 118, 56, 117.4, 60, 119, 63, 119, 69, 126, 73, 136, 66, 134, 40);
  s.rim(LIT, -1, 0, 1, (x, y) => y > Y + 100 || x > X + 134);
  // The plane of cheek and brow that the light reaches.
  s.inside((q) => { q.blob(o(121, 40, 128, 38, 129, 48, 126, 58, 127, 68, 121, 70, 119, 62, 118, 56, 115, 53, 119, 47), DIM); q.stroke(o(120, 44.6, 125, 43.4, 131, 45), [1.4, 2.4, 1], BLACK); });
  p.lay(s);
  p.rect(X + 121, Y + 47, 4, 2, CORE); p.rect(X + 122, Y + 47, 2, 2, RAMPS.stone[1]); p.rect(X + 119, Y + 63, 5, 1, BLACK);
}
/** One finger: straight bones between knotted joints, bent round the light, the inner edge burning. */
function claw(p: Sheet, pts: readonly number[], w: readonly number[]): void {
  const t = new Sheet(W, H), q = o(...pts), n = pts.length / 2;
  for (let i = 0; i + 1 < n; i++) {
    const [x0, y0, x1, y1] = [q[i * 2]!, q[i * 2 + 1]!, q[i * 2 + 2]!, q[i * 2 + 3]!], l = Math.hypot(x1 - x0, y1 - y0), ux = -(y1 - y0) / l, uy = (x1 - x0) / l, a = w[i]! * 0.44, b = w[i + 1]! * 0.44;
    t.poly([x0 + ux * a, y0 + uy * a, x1 + ux * b, y1 + uy * b, x1 - ux * b, y1 - uy * b, x0 - ux * a, y0 - uy * a], B[1]);
  }
  for (let i = 0; i < n; i++) t.ell(q[i * 2]!, q[i * 2 + 1]!, w[i]! / 2, w[i]! / 2, B[1]);
  const src = t.d.slice();
  t.map((x, y) => {
    const dx = X + EX - x, dy = Y + EY - y, d = Math.hypot(dx, dy), at = (m: number): boolean => src[Math.round(y + (dy / d) * m) * W + Math.round(x + (dx / d) * m)] != null;
    return !at(1.6) ? CORE : !at(3.2) ? LIT : !at(5) ? MID : undefined;
  });
  t.outline(BLACK);
  p.lay(t);
}
/** The hand, a black claw closing on a light: the same bony hand as in the water. */
function palm(p: Sheet): void {
  // The far fingers first; the thumb below.
  claw(p, [83, 68, 93, 48, 91, 34, 82, 24], [12, 9.4, 8, 4.6]);
  claw(p, [76, 62, 82, 38, 76, 21, 63, 11], [14, 11, 9, 5]);
  claw(p, [68, 60, 69, 37, 59, 22, 44, 16], [15, 12, 10, 5.4]);
  claw(p, [62, 66, 57, 46, 45, 35, 29, 33], [16, 12.6, 10.6, 6]);
  const t = new Sheet(W, H);
  // Forearm, wrist and palm in one shape.
  t.blob(o(57, 62, 64, 54, 78, 54, 89, 62, 94, 74, 95, 84, 104, 90, 126, 98, 170, 112, 170, 146, 120, 132, 94, 116, 80, 108, 66, 104, 57, 95, 54, 78), B[1]);
  // Light on it in three flat planes: the edge, the pads under the fingers, the ball of the thumb.
  area(t, o(50, 50, 66, 52, 76, 58, 78, 72, 72, 82, 78, 94, 80, 110, 50, 110), () => DIM);
  area(t, o(50, 54, 62, 54, 69, 62, 66, 74, 60, 80, 50, 80), () => LIT); area(t, o(50, 84, 60, 82, 68, 88, 70, 98, 64, 106, 48, 104), () => LIT);
  t.rim(CORE, -1, 0, 3, (x) => x > X + 64);
  // Three sinews run down into the wrist.
  t.stroke(o(88, 70, 90, 82, 98, 92), [1.4, 1.8, 0.8], DIM); t.stroke(o(82, 84, 88, 94, 98, 102), [1.4, 1.8, 0.8], DIM);
  t.outline(BLACK);
  p.lay(t);
  // The glove ends in a wide torn cuff.
  piece(p, (q) => {
    q.poly(o(98, 78, 105, 82, 108, 76, 113, 86, 122, 84, 124, 92, 170, 100, 170, 156, 120, 142, 112, 144, 108, 132, 98, 134, 97, 122, 90, 120, 95, 100), DIM);
    q.map((x, y) => (x - X > 104 + Math.sin((y - Y) * 0.2) * 2 ? B[1] : undefined)); q.stroke(o(118, 96, 126, 112, 124, 138), [1, 4, 1], BLACK); q.stroke(o(140, 100, 146, 120, 140, 146), [1, 5, 1], BLACK); q.rim(LIT, -1, 0, 2);
  }, BLACK);
  claw(p, [68, 95, 52, 103, 37, 100, 25, 88], [17, 13, 11, 6]);
  // Somebody has mended the first finger: three stitches.
  for (const [x, y] of [[56, 43], [58.4, 47], [60, 51.6]] as const) p.line(X + x, Y + y + 2, X + x + 5, Y + y - 1, LIT);
}
/** What is in it: no lamp, but a tear, like the one behind him. */
function tear(p: Sheet, f: number): void {
  const at = (g: number, c: string): void => p.poly([1, -20, 6, -9, 4, -4, 9, 3, 1, 19, -4, 8, -3, 3, -8, -4].map((v, i) => v * g * (i % 2 ? 1 : 0.95) + (i % 2 ? Y + EY : X + EX)), c);
  const g = f ? 1.35 : 1;
  at(1.25 * g, LIT); at(g, CORE); at(0.6 * g, '#ffffff');
}

const BLOW = [79, 66] as const;
function blow(p: Sheet, f: number): void {
  // All light but the ground: the flash has taken the world away.
  p.fill(MID);
  rays(p, X + BLOW[0], Y + BLOW[1], 14, 14, '#9a5fd6', 30, 200, 0.07);
  // The bolt: straight and hard, as wide as he is, and it goes on behind him in four rags.
  for (const [h, c] of [[14, LIT], [9, CORE], [4, '#ffffff']] as const) p.rect(X + BLOW[0], Y + BLOW[1] - h - f * 2, W, (h + f * 2) * 2 + 1, c);
  for (const [y0, w0, x1, y1, c] of [[52, 6, -10, 36, LIT], [61, 7, -12, 57, CORE], [71, 7, -12, 77, LIT], [80, 5, 4, 94, LIT]] as const) p.poly([X + 84, Y + y0 - w0 / 2, X + x1, Y + y1, X + 84, Y + y0 + w0 / 2], c);
  // Ground.
  p.rect(0, Y + 112, W, H, BLACK);
  for (const [x, h, l] of [[6, 9, -7], [12, 6, -6], [26, 5, -4], [38, 8, -7], [44, 5, -5], [112, 5, -5], [122, 9, -8], [128, 6, -6], [144, 7, -7], [156, 10, -8]] as const) p.stroke(o(x, 114, x + l * 0.3, 112 - h * 0.6, x + l, 112 - h), [5, 3.4, 0.5], BLACK);
}
/** Oswin, all in one black shape: an old man knocked off his feet, his chest driven in, everything else thrown forward round it. */
function struck(p: Sheet): void {
  const s = new Sheet(W, H), k = (...pts: number[]): void => s.blob(o(...pts), BLACK);
  // Legs: one foot still scrapes the ground, the other has left it.
  s.stroke(o(62, 92, 74, 97, 72, 109), [12, 8, 5], BLACK); s.stroke(o(64, 88, 84, 92, 98, 103), [13, 9, 5], BLACK);
  k(68, 105, 76, 106, 84, 110, 85, 113, 68, 113); k(95, 99, 101, 97, 109, 93, 113, 95, 111, 100, 101, 107, 95, 106);
  // Trunk: bent like a bow round the place where it hits him, hips far back.
  k(62, 48, 72, 48, 79, 55, 80, 62, 76, 70, 73, 78, 76, 88, 80, 96, 68, 101, 54, 100, 46, 92, 46, 80, 52, 68, 56, 58);
  // The robe goes on behind in two tails, with light between them.
  k(52, 78, 40, 80, 26, 78, 8, 70, 18, 84, 34, 91, 52, 94); k(48, 92, 38, 98, 24, 100, 8, 98, 22, 107, 42, 107, 62, 101);
  // Both arms are flung towards the blow: one up, one low, hands open.
  k(66, 51, 78, 48, 90, 43, 98, 40, 102, 45, 98, 52, 88, 57, 76, 61);
  s.stroke(o(97, 45, 106, 41, 114, 38), [6, 4.8, 4.6], BLACK); s.ell(X + 115, Y + 37.4, 3.6, 3.6, BLACK);
  for (const [x, y] of [[111, 29], [117, 27], [123, 31], [125, 38]] as const) s.stroke(o(115, 37, x, y), [3.4, 2.4], BLACK);
  // Neck.
  s.stroke(o(67, 60, 61, 50), [13, 11], BLACK);
  s.rim(LIT, 1, 0, 1, (x, y) => x < X + 74 || (y > Y + 48 && y < Y + 84) || y > Y + 104);
  // The hat, in the air.
  const h = laid(X + 84, Y + 11, 0.3);
  s.blob(h(-20, 7, -8, 4, 8, 4, 20, 6, 21, 8, 8, 10, -8, 10, -20, 9), BLACK); s.blob(h(-11, 7, -8, -3, -3, -10, 5, -14, 13, -12, 20, -4, 12, -6, 7, -5, 9, 2, 11, 7), BLACK);
  // His head: white hair and beard, one flat violet for the face, black for the rest. Thrown back, the mouth open.
  piece(s, (q) => {
    const T = laid(X + 61, Y + 38, -0.55, 0.76);
    // A bald crown; the hair he has round the back of it blows away from the light in short points.
    q.blob(T(-8, -10, 2, -14, 9, -11, 12.4, -4, 13, 4, 12, 13, 4, 17, -6, 15, -11, 6, -11, -4), LIT);
    q.blob(T(11, 0, 14, 1.4, 19.4, 3, 21.6, 7, 19, 11, 13, 11.4, 10, 7), LIT);
    q.poly(T(-6, -8, -14, -11, -22, -17, -20, -8, -31, -10, -23, -1, -32, 2, -20, 8, -24, 14, -8, 18, 0, 16, -2, 6, -3, -2), CORE);
    q.stroke(T(-6, 0, -13, 0, -20, -3), [1, 2, 0.6], LIT);
    // The beard goes over his shoulder in one long flag with three ends.
    q.poly(o(74, 44, 76, 50, 72, 56, 63, 61, 50, 63, 38, 61, 24, 67, 30, 60, 10, 61, 27, 55, 16, 50, 34, 50, 48, 52, 57, 49, 64, 45), CORE);
    q.ell(X + 48, Y + 51, 4, 3, CORE);
    q.stroke(o(68, 55, 55, 58, 42, 56, 32, 57), [1, 2, 2, 0.6], LIT);
    // Brow: one white tuft, raised. Under it a shut eye. Under the moustache a black gap: all his breath.
    q.blob(T(2, -3, 6, -7.4, 13, -7.6, 16, -5, 11, -4, 6, -2), CORE); q.stroke(T(4.6, 1.6, 8, 4, 11.6, 2), [1.2, 1.8, 1.2], BLACK);
    q.blob(T(16, 11.4, 9, 12.4, 1, 15, 5, 18.4, 11, 17.4, 17, 15), CORE); q.blob(T(15, 16.6, 7, 18.4, 8, 24, 14, 23), BLACK);
  }, BLACK);
  // The wand, going end over end.
  s.stroke(o(133, 40, 145, 24), [3, 2.4], BLACK);
  p.lay(s);
  p.poly(o(146, 13, 148, 20, 155, 22, 148, 24, 146, 31, 144, 24, 137, 22, 144, 20), '#ffffff');
}
function star(p: Sheet, f: number): void {
  // Where it meets him.
  const cx = X + BLOW[0] + f * 2, cy = Y + BLOW[1];
  p.poly([cx - 14, cy, cx - 3, cy - 5, cx - 4, cy - 25, cx + 4, cy - 7, cx + 17, cy - 17, cx + 9, cy, cx + 17, cy + 17, cx + 4, cy + 7, cx - 4, cy + 25, cx - 3, cy + 5], CORE);
  p.poly([cx - 7, cy, cx - 1, cy - 4, cx, cy - 13, cx + 4, cy - 4, cx + 12, cy, cx + 4, cy + 4, cx, cy + 13, cx - 1, cy + 4], '#ffffff');
}

/** Half-way through, it opens wider. */
const grown = (e: Env): number => stage(e.t, 0.35);

export const SHOTS: readonly Shot[] = [
  { id: 'b3_palm', size: [W, H], ground: BLACK, layers: [{ name: 'dark', paint: dark, frames: 2, frame: grown }, { name: 'caster', paint: caster, push: [-1, 0] }, { name: 'tear', paint: tear, frames: 2, frame: grown }, { name: 'palm', paint: palm }], states: { plain: {} } },
  { id: 'b4_through', size: [W, H], ground: BLACK, layers: [{ name: 'blow', paint: blow, frames: 2, frame: grown }, { name: 'struck', paint: struck, move: (e) => [-grown(e), 0] }, { name: 'star', paint: star, frames: 2, frame: grown }], states: { plain: {} } },
];
