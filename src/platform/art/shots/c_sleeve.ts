// C6b, the sleeve: the edge has gone, a child is falling, and a dark glove shuts on the cloth of his arm. One line
// runs through the picture, from the face at the upper left down his arm and the child's to the child's face.

import { INK, noise, RAMPS, type Ramp, type Sheet } from './kit';
import { between, type Env, type Shot } from './shot';
import { cut } from './c_props';
import { V_LIT } from './c_people';

/** Seconds: his fingers miss; his hand shuts; he begins to pull. */
export const MISS = 0.28, GRIP = 0.5, PULL = 1.7;
const COAT: Ramp = ['#5f4030', '#8f6236', '#c98f48', '#efc67c'];
const GLOVE: Ramp = ['#120c1a', '#2a1f36', '#42324f', '#ac94af'];
const HAIR = '#2b2030';
const S = RAMPS.violetSkin;
/** Once he has him, both hang from one arm: down with the weight, back a little, still; then up. */
const weight = (e: Env): number => {
  const t = e.t - GRIP;
  if (t < 0) return 0;
  return Math.round(6 * between(t, 0, 0.09) - 2 * between(t, 0.14, 0.34) - 9 * between(e.t, PULL, PULL + 0.8));
};

/** Points turned by `a` and set down at (x, y). */
const turned = (pts: readonly number[], a: number, x: number, y: number, k = 1): number[] => {
  const c = Math.cos(a) * k, s = Math.sin(a) * k;
  return pts.map((_v, i) => { const u = pts[i - (i % 2)]!, v = pts[i - (i % 2) + 1]!; return i % 2 ? y + u * s + v * c : x + u * c - v * s; });
};
/** Where the glove shuts, and the child's arm through it: `a` up along the arm, `b` across it to the right. */
const FIST = [101, 73] as const, U = [-0.447, -0.894] as const;
const L = (...q: number[]): number[] => q.map((_n, i) => { const a = q[i - (i % 2)]!, b = q[i - (i % 2) + 1]!; return i % 2 ? FIST[1] + U[1] * a + U[0] * b : FIST[0] + U[0] * a - U[1] * b; });

/** One slope of light from the depths at the lower right, up along the two arms. */
function abyss(p: Sheet): void {
  const tones = ['#5a4577', '#41315a', '#2b2040', '#1a122b'];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const n = (y - 46 - x * 0.56) * 0.87, half = 0.35 + (x / p.w) * 0.75, v = Math.abs(n + (noise(x, y, 22, 7) - 0.5) * 8) / (28 * half);
    const i = Math.floor(v), seam = v - i > 0.9 && (x + y) % 2 === 0 ? 1 : 0;
    p.px(x, y, tones[Math.min(3, i + seam)]!);
  }
}

/** He looks down along his own arm. A profile drawn upright, then turned. */
function face(p: Sheet): void {
  const a = 0.42, cx = 51, cy = 38, r = (pts: number[]): number[] => turned(pts, a, cx, cy, 1.06);
  const G = RAMPS.gold;
  // One dark mass: cape and shoulder. Its only light is along the edge that faces the deep.
  cut(p, (s) => { s.blob([-12, 26, 10, 30, 30, 36, 40, 52, 34, 74, 10, 96, -12, 106], '#1b1326'); s.poly([-4, 40, 14, 38, 30, 46, 33, 58, 24, 60, 10, 50, -4, 50], '#2c2038'); });
  p.stroke([-4, 101, 10, 93, 24, 82], [1.2, 1.4, 1], '#74538e');
  // The far horn, the hood, the near horn after the crown.
  cut(p, (s) => { s.stroke(r([4, -22, 13, -27, 23, -27, 33, -36]), [6, 5, 3.4, 1], '#15101b'); }, null);
  cut(p, (s) => {
    s.poly(r([-14, 14, -18, -4, -15, -20, -6, -27, 6, -27, 12, -19, 9, -13, 0, 4, 1, 14, -5, 18]), '#33253f');
    s.poly(r([-4, 16, -5, 4, -6, -10, -2, -15, 0, 4, 1, 13]), '#4c365f');
    // The face: long, straight in the nose; the light comes up from below.
    s.poly(r([-4, -17, 10, -18, 11, -13, 16.5, -5.5, 15.6, -3.6, 12, -3, 13, -0.6, 11.4, 0.8, 12.4, 3, 11.4, 5, 12, 9, 8.4, 12, 2, 10.8, -4.6, 5]), S[2]!);
    s.poly(r([-4, -17, 1, -17, -1, -8, 0.6, 1, 4, 8, 2, 10.8, -4.6, 5]), S[1]!); s.poly(r([-4, -17, -1.6, -17, -3, -6, -1.6, 4, -4.6, 5]), S[0]!);
    s.poly(r([11, -13, 16.5, -5.5, 15.6, -3.6, 12, -3, 11.6, -6]), S[3]!); s.poly(r([2, 9, 8, 9.6, 11.4, 7, 12, 9, 8.4, 12, 2, 10.8]), S[3]!);
    s.poly(r([-17, -16, 12.6, -21, 13, -16.6, -16.6, -11]), G[1]); s.poly(r([-17, -13.4, 13, -18.6, 13, -16.6, -16.6, -11]), G[0]); s.poly(r([6, -19.6, 11, -28, 13, -19]), G[1]); s.poly(r([6, -19.6, 11, -28, 9, -20]), G[2]);
  });
  cut(p, (s) => { s.stroke(r([-9, -20, -19, -25, -29, -24, -40, -31]), [9, 8, 5.4, 1.2], '#2a2430'); s.stroke(r([-12, -23, -19, -27, -28, -26, -36, -29.6]), [1.2, 1.8, 1.6, 0.8], '#8a8488'); });
  // One eye, wide, and the brow climbing towards the middle; lips parted, the corner drawn down.
  const q = (u: number, v: number): [number, number] => { const z = r([u, v]); return [Math.round(z[0]!), Math.round(z[1]!)]; };
  p.stroke(r([1, -10.8, 5, -14, 10.4, -15]), [1.4, 2.4, 1.8], INK);
  p.poly(r([1.6, -8, 4, -11, 8.4, -11.4, 10, -8.6, 7, -5.8, 3.4, -6]), INK);
  p.poly(r([3, -8, 4.6, -9.8, 8.2, -10, 9, -8.4, 6.8, -6.8, 4, -7]), '#dfeef2');
  const [ix, iy] = q(6.9, -8.2); p.rect(ix - 1, iy - 1, 3, 3, '#2f8a98'); p.rect(ix, iy, 2, 2, '#12303c'); p.px(ix - 1, iy - 1, '#ffffff');
  p.poly(r([7.2, 4.6, 9, 2.4, 13, 1.2, 12.6, 3.4, 9.4, 4.4]), '#33203c'); p.stroke(r([3.6, 2, 4.6, 6]), [1, 1], S[1]!); p.stroke(r([12.2, -3.4, 13.6, -4]), [1, 1], S[1]!);
}

/** His arm: a dark sleeve with a bright under-edge, and a glove. `shut` round the child's sleeve, or stretched out. */
function hisArm(p: Sheet, shut: boolean): void {
  const wrist = (s: Sheet): void => {
    s.poly([-6, 54, 26, 53, 56, 58, 78, 63, 76, 82, 54, 80, 26, 80, -6, 84], '#33253f'); s.poly([-6, 54, 26, 53, 56, 58, 78, 63, 77, 68, 54, 64, 26, 60, -6, 62], '#4c365f');
    s.stroke([-6, 82, 26, 79, 54, 79, 75, 81], [1.6, 1.8, 1.8, 1.4], '#ac94af');
    s.poly([40, 54, 45, 55, 44, 81, 39, 81], '#1b1326'); s.poly([41.4, 55, 43.4, 55.4, 42.6, 80, 40.6, 80], '#74538e');
    s.poly([70, 59, 79, 61, 77, 85, 68, 83], RAMPS.gold[0]); s.poly([70, 59, 74, 60, 72, 84, 68, 83], '#e0c070'); s.poly([70, 78, 78, 80, 77, 85, 68, 83], '#f8e6a0');
  };
  const finger = (pts: number[], w: number, tone: string, light: string): void => cut(p, (s) => { s.stroke(pts, [w, w + 0.4, w - 1.2], tone); s.stroke(pts.map((v, i) => v + (i % 2 ? w * 0.3 : 0)), [1, 1.2, 0.8], light); }, GLOVE[0]!);
  if (!shut) {
    // Two fingers straight out, two half shut, the thumb apart.
    finger([80, 80, 87, 88, 92, 86], 5, GLOVE[1]!, '#74538e'); finger([82, 78, 92, 84, 98, 81], 5.2, GLOVE[1]!, '#74538e');
    cut(p, wrist);
    finger([82, 66, 87, 58, 94, 53], 5.6, GLOVE[2]!, '#74538e');
    cut(p, (s) => { s.blob([74, 62, 82, 62, 90, 67, 91, 76, 84, 82, 75, 82], GLOVE[2]!); s.stroke([76, 81.4, 84, 81, 89, 77], [1, 1.6, 1], GLOVE[3]!); }, GLOVE[0]!);
    finger([87, 75, 98, 77, 107, 76], 5.4, GLOVE[2]!, GLOVE[3]!); finger([87, 69, 99, 69, 109, 67], 5.6, GLOVE[2]!, GLOVE[3]!);
    return;
  }
  // The tip of the thumb, come round behind the arm.
  cut(p, (s) => { s.poly(L(4, 4, 14, 5, 15, 12, 11, 15, 5, 14), GLOVE[2]!); s.poly(L(5, 11, 11, 12, 11, 15, 5, 14), '#74538e'); }, GLOVE[0]!);
  cut(p, wrist);
  // The back of the hand, then four fingers over the cloth, each one block: knuckle, middle, tip turned under.
  cut(p, (s) => { s.blob([74, 60, ...L(14, -12), ...L(13, -4), ...L(-12, -4), ...L(-13, -11), 75, 85], GLOVE[2]!); s.poly([74, 80, ...L(-10, -14), ...L(-13, -8), ...L(-13, -12), 80, 87, 74, 85], '#74538e'); }, GLOVE[0]!);
  for (let i = 3; i >= 0; i--) {
    const a = [7, 0.4, -6.2, -12.2][i]!, h = [6.8, 6.6, 6.4, 5.6][i]!, e = [12, 13, 12.4, 10][i]!, b = a + h;
    cut(p, (s) => {
      s.poly(L(a, -10, a + 1.4, -12.4, b - 1.4, -12.4, b, -10, b, e - 2.4, b - 2, e, a + 2, e, a, e - 2.4), GLOVE[2]!);
      s.poly(L(a + 1, -9, a + 1.8, -11.4, b - 1.6, -11.4, b - 0.8, -9, b - 1.6, -6.6, a + 1.8, -6.6), '#74538e');
      s.poly(L(a, 5, b, 5, b, e - 2.4, b - 2, e, a + 2, e, a, e - 2.4), GLOVE[1]!);
      s.stroke(L(a + 0.9, -5, a + 0.9, 4), [1, 1], GLOVE[3]!);
      // One finger of it has been darned.
      if (i === 1) s.poly(L(a + 1.6, -1, b - 0.8, -1, b - 0.8, 3, a + 1.6, 3), '#74538e');
    }, GLOVE[0]!);
  }
}

/** The child's bare hand, open, held up out of the cuff. */
function hand(p: Sheet): void {
  cut(p, (s) => {
    s.poly(L(20, -4, 28, -4, 28, 4, 20, 4), S[1]!);
    s.blob(L(26, -5, 33, -6, 36, -2, 36, 3, 32, 6, 26, 4), S[2]!); s.poly(L(26, 1, 35, 1, 36, 3, 32, 6, 26, 4), S[3]!);
    for (const [v, w] of [[[29, 5, 33, 9, 37, 10], 3], [[35, 3.4, 40, 5, 45, 5.6], 2.8], [[36, 0.6, 42, 0.8, 48, 0], 3], [[35.6, -2.4, 41, -4, 46, -6], 2.8], [[34, -5, 38, -8, 42, -11], 2.4]] as const) { s.stroke(L(...v), [w + 0.4, w, w - 0.6], S[2]!); s.stroke(L(...v.map((n, i) => (i % 2 ? n + 0.7 : n))), [1, 1, 0.8], S[3]!); }
  });
}

/** `f` 0: falling, hair and hem thrown up. 1: held. */
function child(p: Sheet, f: number): void {
  const [k0, k1, k2, k3] = COAT as [string, string, string, string];
  cut(p, (s) => {
    s.stroke([128, 138, 124, 150, 113, 158], [12, 10, 8], '#4b3d63'); s.stroke([145, 136, 155, 146, 157, 162], [12, 10, 8], '#5f4f7c'); s.stroke([143, 138, 151, 146, 153, 160], [3, 3, 2], '#7b68a0');
  });
  // The free arm is flung out.
  cut(p, (s) => {
    s.stroke([139, 111, 154, 114, 164, 104], [13, 11, 9], k1); s.stroke([139, 108, 154, 110.6, 162, 102.6], [5, 4, 3], k2);
    s.stroke([164, 103, 167, 96], [6, 5], S[1]!); for (const v of [[165, 97, 161, 93, 158, 90], [166, 95, 165, 90, 165, 85], [168, 95, 170, 90, 172, 86]]) { s.stroke(v, [3.4, 3, 2], S[1]!); s.stroke(v, [2, 2, 1.2], S[2]!); }
    s.poly([159, 107, 167, 112, 171, 105, 163, 99], k3);
  });
  const hem = f ? [152, 126, 159, 139, 143, 146, 119, 147, 113, 142, 115, 122] : [156, 122, 167, 130, 158, 138, 140, 137, 119, 143, 112, 136, 113, 120];
  cut(p, (s) => {
    s.blob([109, 104, 121, 101, 139, 104, 148, 112, ...hem], k2);
    s.poly(f ? [109, 106, 118, 104, 122, 122, 123, 147, 113, 144, 114, 122] : [109, 106, 118, 104, 121, 120, 122, 141, 113, 137, 113, 120], k1);
    s.poly(f ? [139, 105, 147, 112, 151, 126, 158, 139, 150, 143, 143, 124] : [139, 105, 147, 112, 155, 122, 166, 130, 158, 136, 145, 122], k1);
    s.stroke(f ? [118, 108, 129, 122, 133, 146] : [118, 108, 128, 120, 133, 137], [1, 2.4, 3], k1); s.stroke(f ? [121, 109, 131, 122, 136, 144] : [121, 109, 131, 120, 137, 135], [1, 1.8, 2], k3);
    s.poly(f ? [136, 122, 145, 120, 148, 129, 138, 132] : [136, 118, 145, 116, 149, 124, 139, 127], '#7c4a50'); s.poly(f ? [137, 122.6, 144, 121, 145, 124, 138, 126] : [137, 118.6, 144, 117, 146, 120, 138, 122], '#a87068');
    // The arm he hangs by. The cloth is squeezed in the fist, stands out in a cuff above it, and folds below it.
    s.poly([...L(23, -7, 23, 7, 14, 6, 8, 5, -8, 5, -16, 9), 131, 104, 122, 116, ...L(-36, -10, -16, -9, -8, -5, 8, -5, 14, -6.4)], k2);
    s.poly([...L(23, -7, 23, -2, 12, -2, 0, -2, -18, -4), 116, 114, ...L(-36, -10, -16, -9, -8, -5, 8, -5, 14, -6.4)], k1);
    s.poly(L(23, 7, 23, 4, 12, 2, 0, 2, -16, 6, -30, 9, -30, 11, -16, 9, -8, 5, 8, 5, 14, 6), k3);
    s.poly(L(23, -7.4, 23, 7.4, 19, 7, 19, -7), k3); s.poly(L(23, -7.4, 23, -2, 19, -2, 19, -7), k2);
    if (f) for (const [b0, b1, len] of [[-3, -7, 26], [0, -1, 30], [3, 5, 24]] as const) s.stroke(L(-13, b0, -13 - len * 0.5, (b0 + b1) / 2, -13 - len, b1), [2, 1.6, 0.6], k0);
    if (f) for (const b of [-3, 1.6]) s.stroke(L(13, b * 0.7, 18, b * 1.3), [1.6, 0.8], k0);
  });
  // The chin is tucked in against the lifted arm; he looks up along it.
  const cx = 139, cy = 85, a = -0.3, r = (pts: number[]): number[] => turned(pts, a, cx, cy, 0.96);
  cut(p, (s) => { s.stroke([131, 108, 136, 97], [13, 12], S[0]!); });
  cut(p, (s) => {
    s.blob(r([-14, -9, -11, -20, 0, -25, 13, -22, 20, -11, 19, 3, 14, 11, 4, 10]), HAIR);
    if (!f) for (const v of [[-6, -20, -5, -29, 1, -36], [2, -22, 6, -31, 14, -37], [10, -20, 17, -27, 26, -30], [16, -12, 24, -17, 31, -17]]) s.stroke(r(v), [8, 6, 0.8], HAIR);
    else for (const v of [[4, -22, 9, -27, 15, -27], [13, -18, 20, -21, 25, -18]]) s.stroke(r(v), [7, 4, 0.8], HAIR);
    s.blob(r([16, -4, 20, -6, 21, 1, 17, 6, 14, 3]), S[1]!); s.stroke(r([18, -2.4, 18, 2.6]), [1, 1], S[0]!);
    s.blob(r([-14.6, -9, -9, -16, 2, -17, 12, -14, 15.6, -4, 14.6, 6, 9, 13, 0, 17, -7, 15, -12.4, 9, -15.4, 0]), S[2]!);
    s.poly(r([9, -14, 15.6, -4, 14.6, 6, 9, 13, 0, 17, -1, 14.6, 7, 9.6, 10.4, 1]), S[1]!);
    s.poly(r([-14.4, -5, -12, -8, -10, -6, -11, 1, -14.8, 1]), S[3]!);
    // Hair low over the brow, in a few thick locks.
    s.blob(r([-14, -8, -12, -19, 1, -24, 12, -20, 17.4, -9, 15, -1, 12, -6, 9, -9.6, 5, -8.4, 2, -11, -2, -12, -6, -10, -9, -11, -12, -6.6]), HAIR);
    s.stroke(r([-7, -18, 1, -20.6, 9, -17]), [1, 2.6, 1], '#5a4a70');
  });
  const E = (x: number, y: number, rx: number, ry: number, col: string): void => { const q = r([x, y]); p.ell(q[0]!, q[1]!, rx, ry, col); };
  for (const x of [-7.6, 4.2]) {
    // The lit eyes of his people: a rim of pale, the iris nearly all of it, light pooled at the bottom.
    E(x, 0, 3.7, 4.1, INK); E(x + 0.2, 0.4, 2.9, 3.3, '#c3d6ea'); E(x - 0.5, 0, 2.5, 2.9, '#1f6a78'); E(x - 0.6, 1.2, 1.9, 1.5, V_LIT);
    const g = r([x - 1.2, -1.8]); p.rect(Math.round(g[0]!), Math.round(g[1]!), 2, 1, '#ffffff');
    p.stroke(r([x - 4, -1.8, x - 0.6, -4.4, x + 4, -2.4]), [1, 1.8, 1.2], INK);
  }
  p.stroke(r([-12, -5.4, -8.6, -7.4, -5, -8.4]), [1, 1.8, 1.4], HAIR); p.stroke(r([0.6, -8.4, 4.6, -7.6, 9, -5]), [1.4, 1.8, 1], HAIR);
  E(-2.4, -8.2, 1.3, 1.9, V_LIT); { const g = r([-2.6, -8.6]); p.px(g[0]!, g[1]!, '#e3ffff'); }
  p.stroke(r([-3, 1.4, -4, 5.4, -1.6, 5.8]), [1, 1.2, 1], S[1]!);
  E(-2.6, 10, 2.5, 2.3, S[0]!); E(-2.6, 10.3, 1.7, 1.6, '#33203c');
}

function cage(p: Sheet): void {
  const g = '#e0c070', d = '#a8842f';
  cut(p, (s) => {
    // Turned over a little as it goes. The dark inside is empty; the door has swung out.
    s.blob([5, 22, 5, 11, 12, 4, 19, 11, 20, 21, 12, 23], '#241a38');
    s.curve([5, 22, 5, 11, 12, 4], g); s.curve([20, 21, 19, 11, 12, 4], g); s.curve([10, 23, 9, 12, 12, 4], g); s.curve([15, 23, 15, 12, 12, 4], d);
    s.stroke([4, 14, 12, 15.4, 20, 13], [1.4, 1.4, 1.4], d); s.poly([3, 21, 21, 20, 22, 24, 4, 25.4], '#8f6a42'); s.poly([3, 21, 21, 20, 21.4, 21.6, 3.4, 22.6], '#bd9a68'); s.stroke([12, 4, 11, 1.6, 13.4, 1.4], [1.4, 1.4, 1.2], g);
    s.poly([21, 12, 28, 9, 29, 17, 21, 20], g); s.poly([22, 13.4, 27, 11, 27.6, 16, 22, 18.4], '#241a38'); s.line(24, 12, 25, 18, g);
  });
}

/** Rock goes by; in the held moment even that stands still. */
const clock = (e: Env): number => Math.min(e.t, GRIP) + Math.max(0, e.t - PULL) * 0.7;

/** Three pieces of the edge, each with a lit side. */
const CHUNKS: readonly (readonly [number, number, number, readonly number[], readonly number[]])[] = [
  [70, 92, 90, [2, 6, 9, 0, 17, 3, 19, 11, 12, 18, 4, 14], [2, 6, 9, 0, 11, 8, 4, 14]],
  [22, 104, 120, [0, 4, 7, 1, 13, 6, 9, 13, 3, 11], [0, 4, 7, 1, 6, 7, 3, 11]],
  [44, 60, 140, [1, 5, 6, 0, 11, 3, 9, 9, 3, 10], [1, 5, 6, 0, 6, 5, 3, 10]],
];

export const SLEEVE: Shot = {
  id: 'c6_sleeve', size: [176, 152], ground: '#130d24',
  layers: [
    { name: 'abyss', paint: abyss, by: [], push: [-3, 0] },
    ...CHUNKS.map(([x, y, v, all, lit], i) => ({ name: `chunk${i}`, size: [22, 22] as const, at: [x, y] as const, by: [], paint: (p: Sheet) => { cut(p, (s) => { s.poly(all.map((n) => n + 1), '#2c2140'); s.poly(lit.map((n) => n + 1), '#7a659c'); }, '#130d24'); }, move: (e: Env): readonly [number, number] => [0, Math.round(clock(e) * v)] })),
    // It fell away on his far side, and goes down behind him.
    { name: 'cage', size: [32, 28], at: [148, 14], by: [], paint: cage, move: (e) => { const t = Math.min(e.t, 1.4); return [Math.round(-t * 6), Math.round(t * 30 + t * t * 110)]; } },
    { name: 'arm', paint: (p) => hisArm(p, false), by: [], show: (e) => e.t < GRIP, move: (e) => (e.t < MISS ? [-15, -8] : [-11, -4]) },
    { name: 'child', paint: (p, f) => { hand(p); child(p, f); }, by: [], frames: 2, frame: (e) => (e.t < GRIP ? 0 : 1), move: (e) => (e.t < GRIP ? [10, 6 + Math.round((e.t / GRIP) * 9)] : [0, weight(e)]) },
    { name: 'face', paint: face, by: [], move: (e) => [0, Math.round(weight(e) * 0.34)] },
    { name: 'grip', paint: (p) => hisArm(p, true), by: [], show: (e) => e.t >= GRIP, move: (e) => [0, weight(e)] },
  ],
};
export const SHOTS: readonly Shot[] = [SLEEVE];
