// C9, the washing: somebody's line between a house and a dead tree on the next island, over nothing at all. `taut`:
// the islands part, the line pulls straight, a sock is lost and a child saves a red shirt. `slack`: after the light
// is mended the islands have come together, nothing moves, and the child tries the ground.

import type { Look } from '../../../game/cinema/types';
import { along, hash, INK, mix, RAMPS, type Ramp, type Sheet } from './kit';
import { between, stage, type Env, type Layer, type Shot } from './shot';
import { crag, cut, type Rock } from './c_props';
import { child, type Dress, type Pose } from './c_people';

const slack = (k: Look): boolean => k.state === 'slack';
/** When things happen in `taut`, seconds: the ground parts in two jerks, the peg goes, he has the shirt, it is back on the line. */
export const WASH = { part: 2, again: 2.4, peg: 3, grab: 3.75, up: 4.9, done: 5.9 };
/** And in `slack`: a toe on the new ground, the other foot, looking up, going, there. */
const STEP = { toe: 0.7, both: 1.7, up: 2.4, go: 2.8, there: 3.8 };

/** The line hangs from A, on the house, to B, on the tree. */
const A = { x: 15, y: 32 }, B = { x: 141, y: 31 };
/** Where the shirt goes back on, clear of the sheets; and how high his hands come. */
const PIN = { x: 90, y: 51 };
const jerk = (e: Env, at: number): number => between(e.t, at, at + 0.08);
const apart = (e: Env): number => (slack(e.look) ? -28 : Math.round(2 * jerk(e, WASH.part) + 2 * jerk(e, WASH.again)));
const hop = (e: Env): number => (!slack(e.look) && [WASH.part, WASH.again].some((t) => e.t > t && e.t < t + 0.13) ? -1 : 0);
function lineY(x: number, e: Env): number {
  const u = (x - A.x) / (B.x + apart(e) - A.x);
  let sag = slack(e.look) ? 15 : 13 - 6 * jerk(e, WASH.part) - 6.6 * jerk(e, WASH.again);
  // It hums: a small quick tremble that dies away.
  const since = e.t - WASH.again - 0.08;
  if (!slack(e.look) && since > 0 && since < 1 && !e.calm) sag += Math.sin(since * 46) * 1.1 * (1 - since);
  // The child pulls it down to pin the shirt, and it springs back.
  const pull = 19 * (between(e.t, WASH.up, WASH.up + 0.22) - between(e.t, WASH.done - 0.4, WASH.done - 0.22)), at = PIN.x;
  return A.y + (B.y - A.y) * u + sag * 4 * u * (1 - u) + (slack(e.look) ? 0 : pull * (x < at ? (x - A.x) / (at - A.x) : Math.max(0, (B.x + apart(e) - x) / (B.x + apart(e) - at))));
}

function sky(p: Sheet, _f: number, look: Look): void {
  const calm = slack(look), r: Ramp = calm ? ['#1f1631', '#33253f', '#513a55', '#7d5a6c', '#a87a7a'] : ['#120c22', '#1d152f', '#312447', '#4a3661', '#6a5086'];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.px(x, y, along(r, 1 - Math.min(1, Math.hypot((x - 118) / 130, (y - (calm ? 100 : 92)) / 92)), x, y, 0.08));
  if (calm) {
    // One low band of morning, quite flat.
    p.poly([40, 95, 110, 90, 176, 93, 176, 104, 40, 104], '#e0a880'); p.poly([70, 98, 120, 94, 176, 96, 176, 102, 70, 102], '#ffd8a0');
    return;
  }
  const crack = (q: number[]): void => { for (let i = 0; i + 3 < q.length; i += 2) { p.line(q[i]!, q[i + 1]! + 1, q[i + 2]!, q[i + 3]! + 1, '#120c22'); p.line(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!, '#8f7bb8'); } };
  crack([176, 12, 148, 17, 139, 8, 118, 14, 108, -1]); crack([139, 8, 143, -2]);
}

const NEAR: Rock = { top: ['#4a3860', '#6b5286', '#8069a0'], rock: ['#150e22', '#261b39', '#43315a'], rim: '#c0b1dc', under: '#65b7bc' };
const HAZY: Rock = { top: ['#3f2f56', '#51406c', '#64517f'], rock: ['#2a1f3e', '#33274a', '#403058'], rim: '#8b76b0' };
const blades = (p: Sheet, x: number, y: number, n: number, lean: number): void => { for (let i = 0; i < n; i++) p.stroke([x + i * 2.4, y + (i % 2), x + i * 2.4 + lean * 0.4, y - 4 - (i % 3), x + i * 2.4 + lean, y - 7 - ((i * 2) % 3)], [2, 1.6, 0.8], i % 2 ? '#7be8e8' : '#3f8f98'); };

function yard(p: Sheet, _f: number, look: Look): void {
  // Our side: its torn end stands at x 96 of the screen (sheet = screen + 8, + 4). Trodden bare under the line.
  crag(p, -76, 104, 102, 10, 56, NEAR, 62);
  p.blob([18, 101, 40, 98, 70, 99, 88, 102, 66, 106, 34, 106], '#8d76ad');
  // Lamplight from the door lies on the ground.
  p.poly([17, 99, 34, 101, 40, 107, 17, 109], '#a87a86');
  if (!slack(look)) { blades(p, 54, 111, 5, 3); blades(p, 80, 108, 4, 3); blades(p, 22, 113, 4, 3); } else { blades(p, 54, 111, 5, 0.6); blades(p, 78, 109, 4, 0.6); blades(p, 22, 113, 4, 0.6); }
  for (const [x, y, w] of [[46, 110, 5], [70, 105, 3], [91, 105, 4]] as const) { p.rect(x, y, w, 2, '#b7a4d6'); p.rect(x, y + 2, w, 1, '#3a2c50'); }
  // The house: only its corner, thick mended boards, a lamp behind a shutter. It frames the picture on the left.
  p.rect(0, 14, 17, 90, '#1b1328');
  for (let x = 0; x < 17; x++) for (let y = 14; y < 103; y++) { const b = Math.floor(x / 5); p.px(x, y, x % 5 === 4 ? '#1b1328' : x % 5 === 0 ? '#5a4070' : (hash(b, Math.floor(y / 17), 7) < 0.35 ? '#443052' : '#3a2848')); }
  p.rect(0, 38, 17, 2, '#1b1328'); p.rect(0, 40, 17, 1, '#5a4070'); p.rect(16, 14, 2, 89, '#1b1328'); p.rect(17, 40, 1, 60, slack(look) ? '#ffd8a0' : '#74538e');
  p.poly([-4, 1, 20, 9, 26, 17, 24, 19, -4, 13], '#1b1328'); p.poly([-4, 3, 19, 10.5, 24, 17, 18, 15.5, -4, 9], '#5a4070'); p.poly([-4, 3, 19, 10.5, 20, 12, -4, 5], '#8b76b0');
  p.rect(2, 54, 10, 15, '#1b1328'); p.rect(3, 55, 8, 13, '#d98a3a'); p.rect(4, 56, 6, 9, '#ffd68a'); p.rect(4, 56, 3, 4, '#fff2c8'); p.rect(7, 55, 1, 13, '#7a3d24'); p.rect(3, 61, 8, 1, '#7a3d24'); p.rect(1, 69, 12, 2, '#74538e');
  p.rect(18, 34, 5, 3, INK); p.rect(18, 34, 4, 2, '#c8ccd0');
  // A basket for the washing.
  p.poly([31, 91, 47, 91, 45, 101, 33, 101], INK); p.poly([32.5, 92, 45.5, 92, 44, 100, 34, 100], '#8f6a42'); for (const y of [95, 98]) p.rect(33, y, 12, 1, '#5b4030'); for (const x of [36, 40, 43]) p.rect(x, 93, 1, 7, '#5b4030');
  p.rect(32, 91, 15, 2, '#bd9a68'); p.ell(39, 90, 6, 2.6, '#f6e3bc'); p.ell(37, 89.4, 3.5, 1.4, '#fff4dc');
}
/** The other side: a dead tree, on ground that is not ours. */
function tree(p: Sheet): void {
  crag(p, 26, 130, 101, 8, 48, NEAR, 68);
  const k = '#150e22';
  const limb = (pts: number[], w: number[]): void => { p.stroke(pts, w.map((v) => v + 1.8), k); p.stroke(pts, w, '#2b1f3d'); };
  limb([52, 101, 50, 80, 53, 58, 49, 38, 45, 24, 47, 12], [10, 7, 6, 5, 3, 1]); limb([52, 64, 62, 50, 75, 42], [5, 3, 1]); limb([63, 49, 66, 36, 64, 26], [3, 2, 0.8]); limb([49, 36, 56, 26, 66, 16], [3, 2, 0.8]);
  limb([49, 88, 42, 97, 32, 100], [5, 3, 1]); limb([54, 90, 62, 98, 71, 100], [5, 3, 1]);
  p.stroke([48, 94, 47.6, 80, 50.6, 58, 47, 38], [1.4, 1.6, 1.4, 1], '#6b5286'); p.stroke([55, 60, 63, 49, 73, 42], [1, 1, 0.8], '#6b5286');
  // The line goes round it twice.
  p.rect(45, 34, 7, 4, k); p.rect(45, 34, 7, 1, '#e9dcf2'); p.rect(46, 36, 6, 1, '#e9dcf2');
  blades(p, 74, 107, 4, 2);
}
/** Where the two have met: one line of light on the ground, and the first blades already leaning over it. */
function seam(p: Sheet): void {
  p.poly([2, 11, 16, 6, 30, 5, 44, 8, 56, 12, 44, 18, 30, 20, 14, 18], '#6b5286'); p.poly([16, 6, 30, 5, 44, 8, 40, 10, 28, 8, 18, 9], '#8069a0'); p.poly([10, 17, 28, 20, 48, 17, 40, 24, 32, 38, 24, 24], '#261b39'); p.poly([10, 17, 28, 20, 30, 34, 24, 24], '#43315a');
  p.curve([30, 12, 29, 15, 31, 18, 29, 21], '#65b7bc');
  // One stem, three leaves.
  p.rect(30, 3, 1, 11, '#3f8f98'); p.poly([30, 10, 26, 9, 23, 5, 28, 6], '#7be8e8'); p.poly([31, 8, 34, 7, 37, 3, 32, 4], '#7be8e8'); p.poly([30, 4, 28.6, 1, 30.6, -3, 32, 1, 31, 4], '#d4fbf4');
}

// ---------------------------------------------------------------- cloths
const CREAM: Ramp = ['#a58d97', '#cdb9ae', '#f6e3bc', '#fff4dc'];
const RED: Ramp = ['#7a2a36', '#a63a38', '#d0503f', '#ee8a70'];
/** A sheet on a level line, blowing to the right. f of 4 is where the wave is. */
function blown(p: Sheet, x0: number, w: number, h: number, r: Ramp, f: number): void {
  const ph = -(f / 4) * Math.PI * 2, N = h * 3, M = w * 3;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) {
    const u = i / M, v = j / N; if ((1 - v) * h + Math.min(u, 1 - u) * w < 2.6) continue;
    const a = u * 5.2 + v * 4.6 + ph;
    const x = x0 + u * w + v ** 1.4 * h * 0.42 + v * Math.sin(a) * 1.7, y = 3 + v * h * 0.88 + v * Math.sin(u * 6.3 + ph) * 2.2 - v * u * 3, fold = Math.cos(a);
    p.px(Math.floor(x), Math.floor(y), r[v < 0.05 ? 1 : fold > 0.42 ? 3 : fold > -0.35 ? 2 : fold > -0.82 ? 1 : 0]!);
  }
  p.outline('#3a2848');
}
/** The same in still air: two soft folds that widen as they fall, and a hem that is not ruled. */
function limp(p: Sheet, x0: number, w: number, h: number, r: Ramp): void {
  const t: (string | null)[] = [];
  for (let x = 0; x < w; x++) {
    const u = x / (w - 1), hem = h + Math.round(Math.sin(u * Math.PI) * 2 + Math.sin(u * 9) * 0.8) - (x === 0 || x === w - 1 ? 2 : x === 1 || x === w - 2 ? 1 : 0);
    for (let y = 0; y < hem; y++) { const v = y / h, a = Math.abs(u - 0.3 - v * 0.03) - v * 0.07, b = Math.abs(u - 0.72 + v * 0.04) - v * 0.06, k = (3 + y) * p.w + x0 + x; p.d[k] = t[k] = y === 0 ? r[1]! : v > 0.12 && (a < 0 || b < 0) ? r[1]! : v > 0.2 && (Math.abs(a) < 0.045 || Math.abs(b) < 0.045) ? mix(r[1]!, r[2]!, 0.55) : x > w - 3 ? mix(r[1]!, r[2]!, 0.4) : u < 0.16 || (u > 0.42 && u < 0.52) ? r[3]! : r[2]!; }
    p.px(x0 + x, 3 + hem, '#6b5068');
  }
  for (let y = 3; y < h + 3; y++) p.px(x0 + w, y, '#6b5068');
}
type Pts = readonly number[];
/** A small shirt from its parts: far sleeve, body, near sleeve, folds. `a` turns it, `lag` lets the tail trail behind. */
function shirt(p: Sheet, cx: number, cy: number, a: number, lag = 0, arms = 0): void {
  const r = (q: Pts): number[] => q.map((_v, i) => { const x0 = q[i - (i % 2)]!, y = q[i - (i % 2) + 1]!, x = x0 + lag * Math.max(0, (y + 9) / 18) ** 1.5; return i % 2 ? cy + x * Math.sin(a) + y * Math.cos(a) : cx + x * Math.cos(a) - y * Math.sin(a); });
  cut(p, (s) => {
    s.poly(r([-5, -9, -12, -6 + arms, -13.6 + lag * 0.3, 0 + arms, -8.6 + lag * 0.3, 2 + arms * 0.6, -5, -3]), RED[1]!); s.poly(r([5, -9, 12, -6 - arms, 13.6 + lag * 0.3, 0 - arms, 8.6 + lag * 0.3, 2 - arms * 0.6, 5, -3]), RED[2]!);
    s.poly(r([-7, -9, -3, -9.4, 0, -6.8, 3, -9.4, 7, -9, 7, 9, 0, 10.4, -7, 9]), RED[2]!); s.poly(r([-7, -9, -4.4, -9, -4, 0, -3, 9.6, -7, 9]), RED[1]!); s.poly(r([2, -7, 5, -8, 5.4, 2, 4, 9, 2, 9.4, 3, 1]), RED[3]!);
    s.poly(r([-3.4, -9.6, 0, -9, 3.4, -9.6, 0, -6]), '#4a1f30');
  }, '#3a2030');
}
function sock(p: Sheet, cx: number, cy: number, a: number): void {
  const r = (q: Pts): number[] => q.map((_v, i) => { const x = q[i - (i % 2)]!, y = q[i - (i % 2) + 1]!; return i % 2 ? cy + x * Math.sin(a) + y * Math.cos(a) : cx + x * Math.cos(a) - y * Math.sin(a); });
  cut(p, (s) => {
    s.poly(r([-3.4, -6.4, 1.6, -6.4, 1.8, 0, 5.6, 2, 6.4, 5, 4, 6.4, -1, 6.4, -3.6, 4]), CREAM[2]!); s.poly(r([-3.4, 1.6, -1, 2, 0.6, 6.4, -1, 6.4, -3.6, 4]), '#d9a066'); s.poly(r([4, 1.4, 5.6, 2, 6.4, 5, 4, 6.4, 3, 5]), '#d9a066');
    s.poly(r([-3.4, -4.6, 1.6, -4.6, 1.6, -2.8, -3.4, -2.8]), '#c4493e'); s.poly(r([-3.4, -2, -2, -2, -2, 2, -3.4, 2]), CREAM[3]!);
  }, '#3a2848');
}
const peg = (p: Sheet, x: number): void => { p.rect(x - 1, 0, 3, 6, INK); p.rect(x, 1, 1, 4, '#e0b878'); };
const beat = (e: Env, by: number): number => (slack(e.look) ? 0 : (Math.floor(e.loop * (e.calm ? 2.5 : 5)) + by) % 4);
/** Something on the line, its left end at `x`, `w` wide: it rides on the line with its pegs. `still` is its place in `slack`. */
function onLine(name: string, x: number, w: number, still: number, size: readonly [number, number], by: number, show: (e: Env) => boolean, paint: (p: Sheet, f: number, calm: boolean) => void): Layer {
  return {
    name, size, at: [-4, -4], frames: 4, frame: (e) => beat(e, by), show,
    move: (e) => { const at = slack(e.look) ? still : x + Math.round((apart(e) * (x + w / 2)) / 150); return [at, Math.round(lineY(at + w / 2, e)) + hop(e)]; },
    paint: (p, f, look) => paint(p, f, slack(look)),
  };
}
const sheetOn = (name: string, x: number, w: number, h: number, still: number, by: number, mend: boolean): Layer => onLine(name, x, w, still, [w + 26, h + 12], by, () => true, (p, f, calm) => {
  if (calm) limp(p, 4, w, h, ['#a58d97', '#d6b8a8', '#fbe2b6', '#fff6dc']); else blown(p, 4, w, h, CREAM, f);
  if (mend) { const o = calm ? 0 : 6; p.rect(13 + o, 20, 7, 7, '#c98f58'); p.rect(14 + o, 21, 5, 5, '#e6b884'); }
  peg(p, 6); peg(p, w + 1);
});
const shirtOn = (name: string, x: number, still: number, show: (e: Env) => boolean): Layer => onLine(name, x, 14, still, [44, 34], 2, show, (p, f, calm) => {
  shirt(p, 11, 13, calm ? 0 : -0.16, calm ? 0 : [7, 9, 8, 6][f]!, calm ? 3 : -2 - (f % 2) * 2); peg(p, 5); peg(p, 17);
});
const sockOn = (name: string, x: number, still: number, show: (e: Env) => boolean): Layer => onLine(name, x, 6, still, [26, 24], 1, show, (p, f, calm) => { sock(p, calm ? 9 : 11, 11, calm ? 0 : [-0.5, -0.7, -0.6, -0.4][f]!); peg(p, 8); });

// ----------------------------------------------------------------- child
const DRESS: Dress = { cloth: ['#28505e', '#3f7f88', '#7cc6c8'], patch: '#e0c070', belt: '#5b4030', hair: '#2b2040' };
const run = (k: number): Pose => ([
  { hip: [0, -15], neck: [3, -26], legs: [[-3, -8, -10, -6], [6, -9, 9, -1]], arms: [[9, -21, 13, -25], [-3, -19, -7, -17]], sway: 4, nod: -2, eye: 'wide', mouth: 'o' },
  { hip: [0, -13], neck: [3, -24], legs: [[1, -7, -5, -3], [4, -7, 3, 0]], arms: [[6, -17, 11, -19], [-1, -16, -4, -13]], sway: 3, nod: -2, eye: 'wide', mouth: 'o' },
  { hip: [0, -16], neck: [3, -27], legs: [[6, -11, 8, -5], [-3, -9, -8, -3]], arms: [[-1, -19, -5, -18], [9, -22, 14, -25]], sway: 5, nod: -2, eye: 'wide', mouth: 'o' },
  { hip: [0, -13], neck: [3, -24], legs: [[4, -8, 4, 0], [0, -7, -6, -4]], arms: [[-1, -17, -4, -15], [7, -19, 11, -20]], sway: 3, nod: -2, eye: 'wide', mouth: 'o' },
] as const)[k]!;
const UP: Pose['legs'] = [[-2, -7, -2, 0], [2, -7, 2, 0]];
const POSES: readonly (Pose | null)[] = [
  run(0), run(1), run(2), run(3),
  // 4: toes over the rim, both hands on it.
  { hip: [-3, -14], neck: [2, -25], legs: [[-6, -8, -10, -1], [2, -8, 4, 1]], arms: [[9, -26, 15, -31], [8, -22, 14, -27]], sway: 3, nod: -3, eye: 'wide', mouth: 'o' },
  // 5: hugging it.
  { hip: [0, -14], neck: [0, -25], legs: UP, arms: [[4, -18, 7, -20], [3, -16, 6, -19]], sway: 2, nod: 4, eye: 'shut', mouth: 'smile' },
  // 6: from behind, on tiptoe, pegging it back.
  null,
  // 7: looking up at it.
  { hip: [0, -14], neck: [0, -25], legs: UP, arms: [[1, -18, 2, -13], [-1, -18, -1, -12]], sway: 2, nod: -5, eye: 'open', mouth: 'smile' },
  // 8: at the join, a hand on the sheet behind. 9: one toe goes out, the weight stays back. 10: both feet there. 11: and up.
  { hip: [0, -14], neck: [0, -25], legs: UP, arms: [[-5, -20, -9, -23], [2, -18, 3, -13]], nod: 5, eye: 'down', mouth: 'flat' },
  { hip: [-2, -13], neck: [-4, -24], legs: [[-4, -7, -4, 0], [4, -9, 9, -2]], arms: [[-8, -20, -12, -23], [0, -19, 4, -17]], nod: 5, eye: 'down', mouth: 'flat' },
  { hip: [0, -13], neck: [0, -24], legs: [[-2, -7, -1, 0], [3, -7, 4, 0]], arms: [[4, -18, 7, -15], [-3, -18, -6, -15]], nod: 6, eye: 'down', mouth: 'flat' },
  { hip: [0, -14], neck: [0, -25], legs: [[-2, -7, -1, 0], [3, -7, 4, 0]], arms: [[2, -18, 3, -13], [-1, -18, -1, -12]], nod: -3, eye: 'wide', mouth: 'smile' },
  // 12, 13: walking on it. 14: there, looking back.
  { hip: [0, -13], neck: [1, -24], legs: [[-3, -7, -6, -1], [4, -7, 6, 0]], arms: [[4, -18, 6, -14], [-2, -18, -4, -13]], nod: 0, eye: 'open', mouth: 'smile' },
  { hip: [0, -14], neck: [1, -25], legs: [[2, -7, 2, 0], [1, -8, -2, -3]], arms: [[2, -18, 2, -13], [0, -18, 0, -12]], nod: 0, eye: 'open', mouth: 'smile' },
  { hip: [0, -14], neck: [0, -25], legs: UP, arms: [[1, -18, 2, -13], [-1, -18, -1, -12]], nod: -1, eye: 'glad', mouth: 'smile' },
];
/** The child from behind, stretched up to the line, heels off the ground. */
function backView(p: Sheet, x: number, y: number): void {
  const [d, m, l] = DRESS.cloth as [string, string, string], S = RAMPS.violetSkin;
  cut(p, (s) => {
    for (const o of [-4, 1]) { s.rect(x + o, y - 12, 3, 9, o < 0 ? S[1]! : S[0]!); s.poly([x + o, y - 5, x + o + 3, y - 5, x + o + 3.4, y - 2, x + o + 2.4, y, x + o + 0.6, y, x + o - 0.4, y - 2], '#33262a'); }
    s.poly([x - 6, y - 28, x + 6, y - 28, x + 7, y - 16, x + 8, y - 9, x - 8, y - 9, x - 7, y - 16], m); s.poly([x - 6, y - 28, x - 3, y - 28, x - 4, y - 9, x - 8, y - 9, x - 7, y - 16], l); s.poly([x + 3, y - 28, x + 6, y - 28, x + 7, y - 16, x + 8, y - 9, x + 4, y - 9], d);
    s.rect(x - 7, y - 17, 14, 2, '#5b4030'); s.rect(x, y - 14, 4, 4, '#e0c070');
  });
  // Two arms, well apart, one each side of the head.
  for (const o of [-1, 1]) cut(p, (s) => { s.stroke([x + o * 5, y - 26, x + o * 8.4, y - 34, x + o * 7.4, y - 42], [5, 4.6, 4], o < 0 ? l : m); s.stroke([x + o * 7.4, y - 42, x + o * 6, y - 47], [3.2, 2.8], S[2]!); s.ell(x + o * 5.6, y - 48, 2, 2, S[3]!); });
  cut(p, (s) => { s.rect(x - 2, y - 30, 4, 3, S[1]!); s.ell(x - 5.6, y - 34, 1.6, 2, S[2]!); s.ell(x + 5.6, y - 34, 1.6, 2, S[1]!); s.poly([x - 6, y - 36, x - 5, y - 40, x - 1, y - 42.4, x + 1, y - 44, x + 1.6, y - 42, x + 5, y - 40, x + 6, y - 36, x + 5, y - 31.6, x + 3, y - 33, x + 1.6, y - 30, x, y - 32, x - 2, y - 30, x - 3, y - 32.6, x - 5, y - 31.6], DRESS.hair!); s.stroke([x - 4, y - 36, x - 3, y - 39.6, x + 1, y - 40.6], [1.4, 2, 1], '#5a4a70'); s.stroke([x + 0.6, y - 41, x + 1.4, y - 37, x + 0.6, y - 33], [0.8, 0.8, 0.8], '#1a1328'); });
}
function childAt(e: Env): { pose: number; x: number } {
  if (slack(e.look)) {
    const s = STEP;
    if (e.t < s.go) return { pose: 8 + stage(e.t, s.toe, s.both, s.up), x: e.t < s.both ? 84 : 99 };
    if (e.t < s.there) return { pose: 12 + (Math.floor((e.t - s.go) * 5) % 2), x: 99 + Math.round(44 * ((e.t - s.go) / (s.there - s.go))) };
    return { pose: 14, x: 143 };
  }
  const { peg: P, grab, up, done } = WASH, start = P - 0.55;
  if (e.t < start) return { pose: 0, x: -40 };
  if (e.t < grab) { const k = (e.t - start) / (grab - start); return { pose: Math.floor((e.t - start) * 9) % 4, x: 12 + 77 * k }; }
  if (e.t < grab + 0.45) return { pose: 4, x: 90 };
  if (e.t < up) return { pose: 5, x: 88 };
  if (e.t < done) return { pose: 6, x: PIN.x };
  return { pose: 7, x: 78 };
}
const shirtAway = (e: Env): number => (slack(e.look) ? 2 : stage(e.t, WASH.peg, WASH.done - 0.45));

export const WASHING: Shot = {
  id: 'c9_washing', size: [176, 152], ground: '#171029',
  layers: [
    { name: 'sky', paint: sky, push: [1, 0] },
    { name: 'far', size: [80, 50], at: [84, 66], paint: (p) => { crag(p, 8, 60, 18, 3.4, 22, HAZY, 71, 0.05); p.rect(28, 9, 5, 8, '#33274a'); p.poly([26, 10, 30.5, 4, 35, 10], '#33274a'); p.rect(30, 13, 1, 2, '#ffc56e'); }, by: [], push: [2, 0], move: (e) => [0, slack(e.look) ? 6 : Math.floor(e.t / 1.6)] },
    { name: 'wisps', show: (e) => !slack(e.look), live: (b) => b.motes(3, 5, 1.8, (k, d) => ({ x: -10 + k * 190, y: d(1) * 104 + Math.sin(k * 5) * 3, color: '#74538e', size: 2 })) },
    { name: 'tree', size: [140, 156], at: [96, 4], paint: tree, by: [], move: (e) => [apart(e), 0] },
    { name: 'yard', paint: yard },
    { name: 'seam', size: [58, 40], at: [67, 87], by: [], paint: seam, show: (e) => slack(e.look) },
    { name: 'line', live: (b, e) => { const x1 = B.x + apart(e) + 1; for (let x = A.x; x < x1; x++) { const y = Math.round(lineY(x, e)), n = Math.round(lineY(x + 1, e)); b.rect(x, Math.min(y, n), 1, Math.max(1, Math.abs(n - y)), '#f1e8fa'); } } },
    sheetOn('sheet1', 24, 25, 37, 22, 0, true), sheetOn('sheet2', 51, 17, 29, 50, 1, false),
    shirtOn('shirt', 87, 74, (e) => shirtAway(e) === 0), shirtOn('shirt_back', PIN.x - 7, 74, (e) => shirtAway(e) === 2),
    sockOn('sock2', 107, 200, (e) => !slack(e.look) && e.t < WASH.peg + 0.3), sockOn('sock1', 121, 95, () => true),
    {
      name: 'falling_sock', size: [22, 22], at: [99, 30], by: [], frames: 3, show: (e) => !slack(e.look) && e.t >= WASH.peg + 0.3,
      frame: (e) => [0, 1, 2, 1][Math.floor((e.t - WASH.peg - 0.3) * 2.6) % 4]!,
      move: (e) => { const t = e.t - WASH.peg - 0.3; return [Math.round(t * 6 + Math.sin(t * 2.2) * 3), Math.round(12 * t + 5.4 * t * t)]; },
      paint: (p, f) => sock(p, 11, 11, [-0.7, 0.5, 1.7][f]!),
    },
    {
      name: 'loose', size: [44, 44], at: [80, 22], by: [], frames: 3, show: (e) => !slack(e.look) && e.t >= WASH.peg && e.t < WASH.grab,
      // By one corner, and then by none.
      frame: (e) => stage(e.t, WASH.peg + 0.2, WASH.peg + 0.48),
      move: (e) => { const t = Math.max(0, e.t - WASH.peg - 0.45); return [Math.round(t * 16), Math.round(lineY(100, e) - 34 + t * 24)]; },
      paint: (p, f) => shirt(p, [24, 22, 22][f]!, [24, 22, 22][f]!, [-0.8, -1.3, -0.5][f]!, [5, 3, 4][f]!, [-3, 5, -4][f]!),
    },
    { name: 'peg', show: (e) => !slack(e.look) && e.t >= WASH.peg && e.t < WASH.peg + 1.1, live: (b, e) => { const t = e.t - WASH.peg, h = Math.floor(t * 12) % 2 === 1; b.rect(108 + t * 20, 32 - 46 * t + 74 * t * t, h ? 5 : 2, h ? 2 : 5, '#e0b878'); } },
    // While he pegs it the shirt hangs between his hands.
    { name: 'pegging', size: [44, 34], at: [PIN.x - 11, PIN.y - 4], by: [], show: (e) => !slack(e.look) && e.t >= WASH.up && e.t < WASH.done - 0.45, paint: (p) => shirt(p, 11, 13, -0.1, 3, 0) },
    {
      name: 'child', size: [60, 64], at: [-28, 38], frames: POSES.length, frame: (e) => childAt(e).pose, move: (e) => [Math.round(childAt(e).x), 0],
      paint: (p, f, look) => {
        const q = POSES[f];
        if (!q) { backView(p, 28, 62); return; }
        cut(p, (s) => child(s, 28, 62, 1.04, q, DRESS), INK, f === 14, 28);
        if (f === 4) { shirt(p, 48, 36, 0.25, 5, 2); for (const [x, y] of [[43, 30], [42, 35]] as const) cut(p, (s) => s.ell(x, y, 2.2, 2, '#c0b1cc')); }
        if (f === 5) { // The shirt is a bundle against his chest, one sleeve out of it; his tunic shows above and below.
          cut(p, (s) => { s.stroke([36, 47, 38, 52, 36.6, 57], [4, 4.4, 4.6], RED[1]!); s.blob([26, 43, 28, 39, 34, 38, 40, 40, 41, 45, 38, 49, 31, 50, 27, 48], RED[2]!); s.stroke([30, 41, 34, 42, 38, 41], [1, 1.8, 1], RED[3]!); s.stroke([29, 47, 33, 46, 38, 47.6], [1, 1.6, 1], RED[0]!); });
          cut(p, (s) => { s.stroke([25, 41, 28, 46.6, 35, 45], [4.4, 4.4, 3.8], '#7cc6c8'); s.ell(37, 44.4, 2.2, 2, '#c0b1cc'); }); }
        // The morning is behind him and to the right.
        if (slack(look)) p.map((x, y, c) => (c !== INK && p.get(x + 1, y) === INK && p.get(x + 2, y) == null ? mix(c, '#ffd8a0', 0.7) : undefined));
      },
    },
    { name: 'pebbles', show: (e) => !slack(e.look) && e.t > WASH.grab, live: (b, e) => { for (let i = 0; i < 4; i++) { const t = e.t - WASH.grab - i * 0.13; if (t > 0) b.rect(95 + i * 2 + t * 5, 101 + t * t * 80, 3 - (i % 2), 2, '#b7a4d6'); } } },
    { name: 'front', live: (b, e) => { if (slack(e.look)) return; b.motes(2, 9, 1.2, (k, d) => ({ x: -6 + k * 180, y: 90 + d(1) * 44 + Math.sin(k * 7 + d(2) * 6) * 4, color: '#9a86c0', size: 2 })); } },
  ],
  states: { taut: { state: 'taut' }, slack: { state: 'slack' } },
};
export const SHOTS: readonly Shot[] = [WASHING];
