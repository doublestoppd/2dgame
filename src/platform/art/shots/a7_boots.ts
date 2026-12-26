// A7, the boots, from the height of the grass. One comes down at 0.6 s, seen from the side; the other at 1.8 s, nearer
// and turned towards us; the cape after them. Heel, toe, and the weight settles. The light is behind him, and stays
// open between the hem and the grass. The grass bends and stays bent.

import { pen, piece } from './d_tools';
import { dots, hash, noise, type Ramp, type Sheet } from './kit';
import { between, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const GROUND = 104;
const ONE = 0.6, TWO = 1.8;
/** Middle of each sole on the ground, half its length, and when it lands. */
const FEET = [{ x: 54, y: GROUND, half: 24, at: ONE }, { x: 108, y: GROUND + 7, half: 21, at: TWO }] as const;
const R: Ramp = ['#0d0914', '#1a1326', '#2c2040', '#46345f', '#6d5090'];
const EDGE = '#08050e';

/** Light from behind: one pixel along the right side, a dimmer one along the left. */
function lit(s: Sheet, foot: number): void {
  const src = s.d.slice();
  for (let y = 0; y < s.h; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < W; x++) if (src[y * W + x]) { if (l < 0) l = x; r = x; }
    if (l >= 0 && y < foot) { s.px(r, y, '#dcb4ff'); s.px(r - 1, y, '#8b4fc9'); s.px(l, y, '#8b4fc9'); }
  }
}
/** Frame 0: on its heel, toe up. 1: flat. */
function side(p: Sheet, f: number): void {
  piece(p, (s) => {
    const a = pen(s, 72 + X, GROUND + Y, 1, f === 0 ? 0.13 : 0, 72, GROUND);
    a.poly([53, -30, 78, -30, 76, 40, 75, 84, 77, 96, 77, 103, 62, 103, 60, 104, 34, 104, 30, 101, 31, 97, 37, 93, 47, 89, 53, 82, 54, 60], R[1]!);
    s.inside((t) => {
      const b = pen(t, 72 + X, GROUND + Y, 1, f === 0 ? 0.13 : 0, 72, GROUND);
      // The front of the shaft and the top of the foot are one plane, the side another.
      b.poly([53, -30, 63, -30, 62, 50, 61, 80, 55, 89, 45, 94, 35, 97, 30, 98, 40, 90, 50, 86], R[2]!);
      b.poly([71, -30, 80, -30, 78, 100, 70, 100, 70, 60], R[0]!);
      b.poly([28, 101, 78, 101, 78, 106, 28, 106], R[0]!);
      // One crease where it bends, one worn place on the toe.
      b.stroke([53, 86, 58, 90, 66, 91], [0.6, 1.8, 0.6], R[0]!);
      b.blob([34, 98, 37, 95.4, 43, 93.4, 44, 95, 39, 97.6], R[4]!);
      b.poly([51, 58, 78, 56, 78, 61, 51, 63], R[0]!); b.poly([53, 58.4, 62, 57.8, 62, 59, 53, 59.6], R[3]!);
      b.poly([57, 58, 62, 57.6, 62, 63, 57, 63.4], '#a8842f'); b.poly([58.4, 59.6, 60.6, 59.4, 60.6, 61.4, 58.4, 61.6], R[0]!);
    });
    lit(s, GROUND + Y - 2);
  }, EDGE);
}
function front(p: Sheet, f: number): void {
  const up = f === 0 ? 4 : 0;
  piece(p, (s) => {
    const a = pen(s, X, Y, 1);
    a.poly([102, -30, 130, -30, 127, 40, 124.4, 74, 126, 88, 129, 98, 129, 107, 125, 110.6, 112, 112, 91, 112, 84.6, 108 - up, 83.6, 101 - up, 88, 94.6 - up, 97, 88.6 - up * 0.5, 101, 78, 101, 50], R[1]!);
    s.inside((t) => {
      const b = pen(t, X, Y, 1);
      b.poly([99, -30, 113, -30, 112, 60, 111, 86, 107, 94 - up, 98, 99 - up, 88, 101 - up, 92, 93 - up, 100, 86, 100, 50], R[2]!);
      b.poly([120, -30, 130, -30, 130, 112, 122, 112, 119, 98, 119, 60], R[0]!);
      b.poly([84, 107.6 - up, 104, 108 - up, 130, 107, 130, 114, 84, 114], R[0]!);
      b.stroke([98, 88 - up * 0.5, 107, 92 - up * 0.5, 118, 90], [0.6, 2, 0.6], R[0]!); b.stroke([101, 80, 108, 83, 117, 81], [0.4, 1.4, 0.4], R[0]!);
      b.blob([90, 101 - up, 93, 96.6 - up, 100, 95.4 - up, 104, 97 - up, 98, 99.6 - up], R[4]!);
      b.poly([98, 56, 130, 54, 130, 60, 98, 62], R[0]!); b.poly([100, 56.6, 112, 56, 112, 57.4, 100, 58], R[3]!);
      b.poly([104, 55.6, 110.4, 55.2, 110.4, 62, 104, 62.4], '#a8842f'); b.poly([106, 57.6, 108.6, 57.4, 108.6, 60, 106, 60.2], R[0]!);
    });
    lit(s, GROUND + Y + 4);
  }, EDGE);
}

/** 0 still falling, 1 swung forward, 2 hanging. */
function cape(p: Sheet, f: number): void {
  const swing = [-7, 6, 0][f]!, r: Ramp = ['#140c20', '#1f1430', '#2e1f44'];
  piece(p, (s) => {
    const a = pen(s, X, Y, 1), top = -14;
    a.poly([36, top, 140, top, 144 + swing * 0.6, 50, 148 + swing, 86, 24 + swing, 86, 29 + swing * 0.6, 50], r[1]!);
    // Four heavy folds that open towards the hem.
    s.inside((t) => { const b = pen(t, X, Y, 1); for (const [u0, u1, w, c] of [[52, 47, 9, 0], [76, 80, 12, 2], [96, 96, 12, 0], [126, 134, 12, 2], [138, 143, 8, 0]] as const) b.poly([u0 - w * 0.25, top, u0 + w * 0.25, top, u1 + swing * 0.6 + w * 0.4, 50, u1 + swing + w * 0.75, 90, u1 + swing - w * 0.6, 90, u1 + swing * 0.6 - w * 0.3, 50], r[c]!); });
    // The patch lies in the slope of its fold; the stitches are no two alike.
    const q = (x: number, y: number): [number, number] => [x + swing * (0.6 + (y - 50) / 100), y];
    a.poly([...q(31.6, 52), ...q(43, 50.4), ...q(42, 65), ...q(29.6, 66.4)], '#573d6b'); a.poly([...q(39.4, 51), ...q(43, 50.4), ...q(42, 65), ...q(38, 65.4)], '#453058');
    for (const [x, y, w, h] of [[34, 50.6, 2, 2], [39, 49.8, 1, 3], [41.6, 56, 3, 1], [40, 63.6, 1, 3], [33.4, 65, 2, 2], [29.6, 58.6, 3, 1]] as const) { const [u, v] = q(x, y); a.dot(u, v, '#9a86c0', w, h); }
  }, null);
  // A hem worn to rags.
  for (let x = 0; x < W; x++) for (let y = 70 + Y; y < H; y++) if (p.get(x, y) && y > 78 + Y + noise(x, 4, 5, 9) * 9 - (hash(x >> 1, 3, 9) < 0.16 ? 5 : 0)) p.d[y * W + x] = null;
  p.rim('#8b4fc9', 1, 0, 1); p.rim('#6a4096', -1, 0, 1); p.rim('#6a4096', 0, 1, 1);
}

function back(p: Sheet): void {
  // The foot of the breach, out of focus: hard corners, the lean of the almond, brightest low, between hem and grass.
  p.rect(0, 0, W, H, '#2c1a4e');
  const heart = 78 + X;
  for (const [w, c] of [[68, '#3d2466'], [44, '#7a44b8'], [25, '#d0a0fa']] as const) {
    const q = (u: number, y: number): number[] => [heart + 16 - (y / 104) * 20 + u * w, y + Y];
    p.poly([...q(0.7, -10), ...q(1.02, 34), ...q(0.74, 62), ...q(0.86, 110), ...q(-0.8, 110), ...q(-0.98, 70), ...q(-0.66, 40), ...q(-0.74, -10)], c);
  }
  // One row of dots along each step, and no more.
  const src = p.d.slice();
  for (let y = 0; y < H; y++) for (let x = 2; x < W - 2; x++) { const c = src[y * W + x]!; for (const m of [-1, 1]) { const o = src[y * W + x + m]!; if (o !== c && dots(x, y, 0.5)) p.px(x, y, o); } }
  p.rect(0, 99 + Y, W, 60, '#231338');
}

/** Fans of grass: `z` 0 behind the feet, 1 before them. Blades of one root, wide at the foot and thin at the tip; their feet
 * are lost in the dark ground. `f` feet have landed; round those the grass lies flat, bent outward. */
const FANS = [
  [[4, 20], [21, 25], [36, 15], [57, 12], [83, 14], [104, 12], [126, 18], [142, 26], [160, 21]],
  [[-2, 26], [12, 30], [29, 20], [47, 15], [70, 17], [92, 14], [116, 17], [134, 22], [151, 32], [166, 27]],
] as const;
const near = (x: number, f: number): number => FEET.findIndex((q, k) => f > k && Math.abs(x - q.x) < q.half + 7);
function blades(p: Sheet, f: number, z: number): void {
  const line = GROUND + Y + (z ? 12 : 1), dark = z ? '#120a20' : '#2a1846';
  for (let x = 0; x < W; x++) p.rect(x, line - 2 - Math.round(noise(x, 1, 21, 5 + z) * 4), 1, 60, dark);
  FANS[z]!.forEach(([fx, tall], i) => {
    const n = 5 + (i % 3), foot = near(fx, f), flat = foot >= 0;
    for (let j = 0; j < n; j++) {
      const u = n > 1 ? (j / (n - 1)) * 2 - 1 : 0, side = flat ? Math.sign(fx - FEET[foot]!.x || 1) : 0;
      const h = flat ? 3 + (j % 3) * 2 : tall * (1 - Math.abs(u) * 0.42) * (0.82 + 0.3 * hash(i, j, 7 + z));
      const b = flat ? side * (10 + j * 2.4) : u * tall * 0.5 + 3 + (hash(i, j, 8) - 0.5) * 3, x = fx + X + u * 3;
      p.stroke([x, line + 4, x + b * 0.22, line - h * 0.5, x + b * 0.55, line - h * 0.86, x + b, line - h], [3, 2.6, 1.6, 0.2], dark);
      // Lit from behind, a blade shows light on its upper half only, on the side it leans to.
      if (!flat && j % 2 === i % 2) p.curve([x + b * 0.42, line - h * 0.72, x + b * 0.7, line - h * 0.93, x + b, line - h], z ? '#5d3591' : '#6a3ea8');
    }
  });
  if (!z) return;
  // Trodden: long blades pressed out on both sides of each sole.
  FEET.forEach((q, k) => {
    if (f <= k) return;
    const y = q.y + Y + 1;
    for (const m of [-1, 1]) for (let i = 0; i < 4; i++) { const x = q.x + X + m * (q.half - 7 + i * 3), l = 13 + hash(i, k, 6) * 7; p.stroke([x, y + 4 - i * 0.6, x + m * l * 0.55, y + 0.6 - i * 0.7, x + m * l, y + 2.6 - i * 1.4], [2.4, 2, 0.4], i % 2 ? '#5d3591' : '#4b2a78'); }
    p.stroke([q.x + X - q.half - 3, y + 1.6, q.x + X, y + 3, q.x + X + q.half + 3, y + 1.6], [1, 3, 1], '#120a20');
  });
}

const landed = (e: Env): number => FEET.filter((q) => e.t >= q.at + 0.1).length;
const down = (i: number) => (e: Env): readonly [number, number] => {
  const t = e.t - FEET[i]!.at, k = between(t, -0.4, 0);
  return [Math.round((1 - k) * (i ? 9 : 16)), t > 0.1 && t < 0.24 ? 1 : Math.round(-122 * (1 - k) ** 1.3)];
};
const heel = (i: number) => (e: Env): number => (e.t < FEET[i]!.at + 0.1 ? 0 : 1);
/** Few drops, each on the tip of a tuft. */
const DEW = [[15, 86], [27, 91], [1, 95], [43, 100], [78, 98], [127, 96], [140, 90], [157, 85], [152, 97]] as const;
export const SHOTS: readonly Shot[] = [{
  id: 'a7_boots', size: [W, H], ground: '#120a20',
  layers: [
    { name: 'light', paint: back, push: [1, 0] },
    { name: 'cape', paint: cape, frames: 3, push: [1, 0], frame: (e) => (e.t < TWO + 0.14 ? 0 : e.t < TWO + 0.46 ? 1 : 2), move: (e) => [0, Math.round(-100 * (1 - between(e.t, TWO - 0.5, TWO + 0.16)))] },
    { name: 'behind', paint: (p, f) => blades(p, f, 0), frames: 3, frame: landed },
    { name: 'far_boot', paint: side, frames: 2, frame: heel(0), move: down(0) },
    { name: 'near_boot', paint: front, frames: 2, frame: heel(1), move: down(1) },
    { name: 'front', paint: (p, f) => blades(p, f, 1), frames: 3, frame: landed, push: [-2, 0] },
    {
      name: 'dew',
      live: (b, e) => {
        DEW.forEach(([x, y], i) => {
          if (FEET.some((q) => e.t >= q.at && Math.abs(x - q.x) < q.half + 8)) return;
          const glint = Math.sin(e.loop * 1.4 + i * 2.1) > 0.4;
          b.rect(x, y, 2, 2, glint ? '#f4e8ff' : '#c77dff');
          if (glint && i % 3 === 0) { b.px(x - 1, y, '#8b4fc9'); b.px(x + 2, y + 1, '#8b4fc9'); b.px(x + 1, y - 1, '#8b4fc9'); b.px(x, y + 2, '#8b4fc9'); }
        });
        // Six drops shaken off by each step.
        for (const q of FEET) {
          const t = e.t - q.at;
          if (t < 0 || t > 0.8) continue;
          for (let i = 0; i < 6; i++) {
            const m = i < 3 ? -1 : 1, x = q.x + m * (q.half + 2 + ((i % 3) * 7 + 5) * t * 2), y = q.y - 4 - (56 + (i % 3) * 24) * t + 170 * t * t;
            if (y < q.y + 10) b.rect(x, y, i % 3 === 0 ? 2 : 1, 2, i % 2 ? '#f4e8ff' : '#c77dff');
          }
        }
      },
    },
  ],
  states: { boots: {} },
}];
