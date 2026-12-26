// A6, the doorway: from grass height, the tear from the top of the picture to the ground, and somebody in it. No face,
// only size. He is there from the start, far in, and comes nearer in three strides (0.8, 1.35 and 1.9 s).

import { breachPoints } from './a_breach';
import { along, hash, noise, Sheet } from './kit';
import { stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const AT = { x: 62 + X, y: -34 + Y, w: 76, h: 150 };
const BLACK = '#0a0612';

function sky(p: Sheet): void {
  const r = ['#0f091c', '#1a1032', '#2c1a4e', '#452a74', '#6a4096'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(r, 1.05 - Math.hypot((x - X - 100) / 112, (y - Y - 50) / 110) + (noise(x + y, y * 3, 30, 3) - 0.5) * 0.16, x, y, 0.45));
  // Clouds torn towards it.
  for (let i = 0; i < 11; i++) { const y = 8 + i * 8, x = hash(i, 1, 5) * 50, l = 26 + hash(i, 2, 5) * 40; p.stroke([x, y + 6, x + l * 0.5, y + 2, x + l, y - 3], [0.4, 2.6, 0.4], i % 2 ? '#1a1032' : '#3a2263'); }
}

/** The same torn almond as over the lake, seen from its foot: nearly black inside, with a burning edge, and one pale
 * light far in, behind his shoulders. Drawing 1 is a little brighter: a flicker while he takes a step. */
function tear(p: Sheet, f: number): void {
  const pts = breachPoints(AT), cx = AT.x + AT.w * 0.5;
  const grown = (by: number): number[] => pts.map((v, i) => (i % 2 ? v + (v < AT.y + 9 ? -by * 2 : v > AT.y + AT.h - 8 ? by * 2 : 0) : v + (i < 2 || i === 12 ? 0 : v > cx ? by : -by)));
  p.poly(grown(4), '#4b2a78'); p.poly(grown(2.6), '#8b4fc9'); p.poly(grown(1.4), '#f4e8ff'); p.poly(grown(-0.8), '#c77dff'); p.poly(grown(-2.6), '#8b4fc9'); p.poly(grown(-4.4), '#231338');
  p.inside((t) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = 1.12 + f * 0.1 - Math.hypot((x - X - 100) / 40, (y - Y - 54) / 74);
      t.px(x, y, along(['#231338', '#4b2a78', '#7a44b8', '#ab6cea', '#d9b0fb'], v, x, y, 0.3));
    }
  }, (_x, _y, c) => c === '#231338');
}

const SIZE = [0.44, 0.55, 0.68, 0.83] as const;
/** A tall man in horns and a cape the wind has hold of, walking at us. Measured from the ground up: 100 is the top of the helm. */
function figure(p: Sheet, f: number): void {
  const k = SIZE[f]!, m = f % 2 ? 1 : -1;
  // `m` is the side of the leg in front: that hip and the shoulder across from it come forward and down.
  const fx = [99, 101, 98.6, 100][f]! + X, fy = [99, 103, 109, 117][f]! + Y, tip = m * 1.6, sway = [0, 5, -3, 4][f]!;
  const at = (pts: number[]): number[] => pts.map((v, i) => (i % 2 ? fy - v * k * 1.1 : fx + v * k));
  const s = new Sheet(W, H);
  // The cape hangs from both shoulders: close behind him on the left, and all blown out to the right.
  s.poly(at([-6, 76, -18, 66, -15, 54, -12, 44, -14, 30, -18, 14, -21, 5, -17, 9, -15, 3, -11, 12, -9, 32, 10, 30, 13, 12, 17, 6, 20, 10, 25 + sway, 4, 29 + sway, 9, 38 + sway, 7, 40 + sway, 13, 49 + sway, 15 + sway, 41 + sway, 21, 46 + sway, 27 + sway, 32, 36, 24, 50, 21, 66, 6, 76]), BLACK);
  // One leg carries him; the other is in the air behind, its knee bent, so it is shorter.
  const leg = (q: number, lift: number): void => { s.poly(at([q * 1, 46, q * 12, 46, q * 11.4, 28, q * 9.6, 16 + lift, q * 10.6, 3 + lift, q * 13, lift, q * 3.4, lift, q * 4.4, 4 + lift, q * 3.6, 18 + lift, q * 1, 32]), BLACK); };
  leg(m, -2); leg(-m, 8);
  // A narrow waist, and a chest that is not.
  s.poly(at([-10.4, 34, -9, 46, -15, 62, -12, 74, 12, 74, 15, 62, 9, 46, 10.4, 34]), BLACK);
  // Two sloping plates over each shoulder; the one that comes forward sits lower.
  for (const q of [-1, 1]) {
    const d = q * tip;
    s.poly(at([3 * q, 80, 11 * q, 77 - d, 19 * q, 73 - d, 25.6 * q, 64 - d, 24.6 * q, 59 - d, 20 * q, 62 - d, 10 * q, 64, 3 * q, 66]), BLACK);
    s.poly(at([12 * q, 70, 22 * q, 63 - d, 23.6 * q, 53 - d, 19 * q, 55 - d, 14 * q, 56]), BLACK);
  }
  // His right arm stands clear of him, the bare light between.
  s.stroke(at([-19, 62, -24, 49, -22.6, 36]), [8 * k, 6.6 * k, 4.6 * k], BLACK);
  s.blob(at([-25, 37, -26, 32, -23.6, 27.6, -20.6, 28, -19.6, 33, -20.6, 37]), BLACK);
  // The head, a little bowed: a long helm that narrows to a neck.
  s.poly(at([-10, 72, -5.4, 77, -5.2, 80, -7.6, 82, -8.4, 92, -6.4, 98, 0, 101, 6.4, 98, 8.4, 92, 7.6, 82, 5.2, 80, 5.4, 77, 10, 72]), BLACK);
  // Horns, thick where they grow, straight out, then up to a point; the left one is chipped shorter.
  for (const q of [-1, 1]) {
    const h = q < 0 ? 0.86 : 1;
    s.poly(at([6 * q, 91, 12 * q, 90.4, 18 * q, 93, 22 * q, 99, 22.6 * q, 102 + 13 * h, 18.6 * q, 104, 15 * q, 99, 11 * q, 97.4, 5 * q, 98.4]), BLACK);
  }
  s.poly(at([-1.8, 98, 0, 107, 1.8, 98]), BLACK);
  // Where the light lies on the blown side of the cape.
  s.rim('#8b4fc9', 1, -1, 1, (x, y, c) => c !== BLACK || x < fx + 15 * k || y < fy - 44 * k);
  if (f > 1) s.poly(at([22, 25, 29, 23, 30, 16, 23, 17]), '#2c1d3e');
  p.lay(s);
  const g = at([0, 104]);
  p.rect(Math.round(g[0]! - 0.5), Math.round(g[1]!), 1, f < 2 ? 2 : 4, '#f0dba8');
  if (f > 1) p.rect(Math.round(g[0]! - 0.5) - 1, Math.round(g[1]!) + 3, 3, 1, '#a8842f');
}

/** One clean blade, bent over by the wind and thinning to its tip. */
function blade(p: Sheet, x: number, y: number, h: number, b: number, w: number, c: string): void {
  p.stroke([x, y, x + b * 0.12, y - h * 0.5, x + b * 0.45, y - h * 0.88, x + b, y - h], [w, w * 0.9, w * 0.6, 0.2], c);
}
/** The grass he walks through: whole ground, lit from behind along its top, and up to his shins. */
function bank(p: Sheet, f: number): void {
  for (const [row, c, n, h] of [[0, '#4b2a78', 60, 9], [5, '#2f1a50', 60, 11], [11, '#1a0f2e', 54, 13]] as const) {
    const top = (x: number): number => 101 + Y + row + Math.round(noise(x, row, 22, 2) * 4);
    for (let x = 0; x < W; x++) p.rect(x, top(x), 1, 60, c);
    for (let i = 0; i < n; i++) {
      const x = ((i + hash(i, row, 9) * 0.9) / n) * W, side = Math.max(-1, Math.min(1, (x - 100 - X) / 30));
      blade(p, x, top(Math.min(W - 1, Math.floor(x))) + 3, h * (0.6 + 0.6 * hash(i, row + 1, 9)), side * 9 + Math.sin(f * 2.1 + i) * 1.2, 2.6, c);
    }
  }
}
/** Nine tall blades on each side, solid black, all bent away from the light. */
function reeds(p: Sheet, f: number): void {
  for (let x = 0; x < W; x++) p.rect(x, 131 + Y - Math.round((Math.abs(x - 100) / 76) ** 2 * 12 + noise(x, 3, 19, 6) * 4), 1, 60, BLACK);
  for (let i = 0; i < 40; i++) { const x = (i / 40) * W + hash(i, 7, 13) * 4, u = Math.abs(x - 108) / 76; blade(p, x, 138 + Y - u * u * 12, 9 + hash(i, 8, 13) * 9, Math.sign(x - 108) * (3 + u * 9) + Math.sin(f * 2.1 + i), 3.4, BLACK); }
  for (const m of [-1, 1]) for (let i = 0; i < 9; i++) {
    const u = i / 8, x = m < 0 ? 62 - u * 58 + hash(i, 1, 13) * 5 : 134 + u * 36 + hash(i, 2, 13) * 4;
    const h = 26 + u * (m < 0 ? 52 : 36) + (hash(i, 3, 13) - 0.5) * 22, b = m * (15 + hash(i, 4, 13) * 15) + Math.sin(f * 2.1 + i * 1.7) * 2.2;
    blade(p, x, 136 + Y, h, b, 4.6, BLACK);
  }
}

const STEPS = [0.8, 1.35, 1.9] as const;
/** The dip of the weight coming down, and the rise after it. */
const stepping = (e: Env): boolean => STEPS.some((s) => e.t > s - 0.07 && e.t < s + 0.03);
export const SHOTS: readonly Shot[] = [{
  id: 'a6_tear', size: [W, H], ground: '#0f091c',
  layers: [
    { name: 'sky', paint: sky, push: [-2, 0] },
    { name: 'tear', paint: tear, frames: 2, frame: (e) => (!e.calm && stepping(e) ? 1 : 0) },
    { name: 'specks', live: (b) => b.motes(16, 31, 3.4, (k, d) => ({ x: 106 + (d(1) - 0.5) * 46 * Math.sin(Math.min(1, 0.3 + k) * Math.PI), y: k * 104, color: d(2) < 0.4 ? '#f4e8ff' : '#c77dff', size: d(3) < 0.2 ? 2 : 1 })) },
    { name: 'figure', paint: figure, frames: 4, frame: (e: Env) => stage(e.t, ...STEPS), move: (e) => [0, stepping(e) ? 2 : 0] },
    { name: 'bank', paint: bank, frames: 3, fps: 5, push: [-3, 1] },
    {
      name: 'wind',
      live: (b, e) => b.motes(e.calm ? 6 : 16, 37, 1.3, (k, d) => { const a = Math.PI * (0.62 + d(1) * 0.62), r = 30 + k * 150; return { x: 108 + Math.cos(a) * r, y: 74 + Math.sin(a) * r * 0.5 + Math.sin(k * 9) * 3, color: d(2) < 0.5 ? '#c77dff' : '#6a4096', size: d(3) < 0.35 ? 2 : 1 }; }),
    },
    { name: 'reeds', paint: reeds, frames: 3, fps: 6, push: [-8, 3] },
  ],
  states: { tear: {} },
}];
