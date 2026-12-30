// B8, the eye: the dog on his side, so close that his face fills the picture. His muzzle, his nose, the root of the ear that
// stands (his right one, the tan one): ours, before the lid moves. Settings: `stage` 1 (shut) to 5 (wide open), `brown` true for the morning he is only a
// dog again, `grade` for the light.

import type { Look } from '../../../game/cinema/types';
import { area, off, piece } from './b_flesh';
import { graded, gradedRamp, hash, mix, RAMPS, Sheet, smooth, type GradeId, type Ramp } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);
/** The eye on the screen: corners, middle. */
const LEFT = 51, RIGHT = 109, CX = 80, CY = 66, R = 24;
const S = RAMPS.soul;

const stageOf = (k: Look): number => Math.max(1, Math.min(5, Number(k.stage ?? 1)));
const gradeOf = (k: Look): GradeId => (typeof k.grade === 'string' ? (k.grade as GradeId) : k.brown ? 'evening' : 'soul');
/** Night must not eat the shapes: the soul grade is laid on more thinly here than elsewhere. */
const light = (r: Ramp, k: Look): string[] => (gradeOf(k) === 'soul' ? r.map((c) => mix(c, '#101a3a', 0.5)) : gradeOf(k) === 'evening' ? r.map((c) => mix(c, '#c4693e', 0.1)) : gradedRamp(r, gradeOf(k)));
const inkOf = (k: Look): string => (gradeOf(k) === 'soul' ? '#0b0f1f' : gradeOf(k) === 'evening' ? '#21131a' : graded('#1f1418', gradeOf(k)));

/** How far the edge of each lid stands from the line between the corners: up, down. */
const LIDS: readonly (readonly [number, number])[] = [[-9, 9], [-3, 9], [9, 14], [17, 18], [23, 21]];
/** A dog's eye is round and has blunt corners. */
const bow = (u: number, p: number): number => Math.max(0, Math.sin(Math.max(0, Math.min(1, u)) * Math.PI)) ** p;
/** He lies on his side: the line of the eye falls towards the nose, and dips where the inner corner turns down. */
const line = (x: number): number => CY + 2 + (x - CX) * 0.26 + Math.max(0, x - 100) * 0.3;
const upper = (x: number, s: number): number => line(x) - LIDS[s]![0] * bow((x - LEFT) / (RIGHT - LEFT), 0.5);
const lower = (x: number, s: number): number => line(x) + LIDS[s]![1] * bow((x - LEFT) / (RIGHT - LEFT), 0.55);

/** A border of the coat: a row of flat pointed locks along a line, all lying the same way, a long one and a short one by turns. */
function locks(p: Sheet, c: string, n: number, len: number, wide: number, lie: readonly [number, number], breath: number, ...along: number[]): void {
  const q = smooth(o(...along)), m = q.length / 2 - 1;
  for (let i = 0; i < n; i++) {
    const k = Math.round(((i + 0.5) / n) * m), x = q[k * 2]!, y = q[k * 2 + 1]!, l = len * (i % 2 ? 0.72 : 1) + breath;
    p.stroke([x - lie[0] * 4, y - lie[1] * 4, x + lie[0] * l * 0.4 - lie[1] * 1.4, y + lie[1] * l * 0.4 + lie[0] * 1.4, x + lie[0] * l, y + lie[1] * l], [wide, wide * 0.8, 0.5], c);
  }
}

/** Short hair: strokes that lie back from the nose, one step lighter or darker than what they lie on. */
function hairs(p: Sheet, n: number, seed: number, r: Ramp, where: readonly [number, number, number, number], breath: number): void {
  const src = p.d.slice();
  for (let i = 0; i < n; i++) {
    const x = where[0] + hash(i, 1, seed) * where[2], y = where[1] + hash(i, 2, seed) * where[3], c = src[Math.round(y + Y) * W + Math.round(x + X)], j = r.indexOf(c ?? '');
    if (j < 0 || y < 40 || Math.hypot((x - CX) / 40, (y - CY) / 34) < 1) continue;
    // Away from the nose, and round the eye.
    const a = Math.atan2(y - 118, x - 176) + (y < CY ? 0.25 : -0.2) + (hash(i, 3, seed) - 0.5) * 0.3, l = 6 + hash(i, 4, seed) * 7 + breath;
    p.stroke(o(x, y, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l), [1.4, 2.2, 0.5], r[Math.max(0, Math.min(r.length - 1, j + (hash(i, 5, seed) > 0.5 ? 1 : -1)))]!);
  }
}
/** The head, in big quiet shapes. `f` 1 is the breath: the whole of it lifts by a pixel (see `move`), and the ends of the coat with it. */
function head(p: Sheet, f: number, k: Look): void {
  const tn = light(RAMPS.tan, k), cr = coolCream(k), ink = inkOf(k), n = f;
  p.rect(0, 0, W, H, tn[2]!);
  // Light on the brow; the cheek turns away from it below.
  p.blob(o(20, -20, 62, -14, 140, -20, 138, 2, 116, 14, 84, 14, 58, 22, 42, 36, 26, 52), tn[3]!); locks(p, tn[3]!, 6, 11, 8, [-0.92, 0.36], n, 118, 13, 84, 15, 58, 23, 42, 38, 30, 52);
  p.blob(o(-20, 100, 12, 100, 40, 108, 66, 118, 92, 130, 88, 170, -20, 170), tn[1]!); locks(p, tn[1]!, 7, 12, 9, [-0.94, -0.3], n, 88, 126, 62, 115, 36, 106, 6, 101);
  hairs(p, 70, 41, tn, [-4, -2, 150, 146], n);
  // Between his eyes the forehead takes the light too.
  p.blob(o(200, -20, 156, -20, 148, 4, 150, 26, 160, 44, 200, 52), tn[3]!); locks(p, tn[3]!, 4, 10, 8, [-0.6, 0.8], n, 150, 10, 151, 27, 161, 45, 178, 50);
  // The cream muzzle, cool and much lighter, begins below the eye: the one big change of colour in the coat.
  p.blob(o(200, 82, 176, 76, 156, 75, 140, 80, 124, 90, 106, 100, 93, 114, 86, 134, 84, 170, 200, 170), cr[2]!);
  locks(p, cr[2]!, 8, 9, 8, [-0.72, -0.62], n, 176, 77, 156, 76, 140, 81, 124, 91, 106, 101, 94, 114, 87, 134);
  p.blob(o(200, 90, 178, 80, 158, 80, 142, 87, 132, 95, 150, 93, 176, 98, 200, 112), cr[3]!);
  p.blob(o(80, 170, 92, 136, 110, 128, 132, 130, 152, 142, 190, 146, 190, 170), cr[1]!); locks(p, cr[1]!, 4, 9, 8, [-0.9, -0.4], n, 128, 130, 108, 128, 92, 136, 84, 152);
  for (const [a, b] of [[104, 112], [111, 121], [119, 110]] as const) p.rect(X + a, Y + b, 2, 2, cr[0]!);
  // The nose comes into the picture at the lower right, black and wet, turned the way his whole head is turned.
  piece(p, (q) => {
    q.blob(o(128, 106, 137, 96, 152, 93, 170, 97, 190, 108, 190, 156, 160, 150, 142, 138, 131, 122), gradeOf(k) === 'soul' ? '#141a33' : graded('#2a1f26', gradeOf(k)));
    area(q, o(133, 104, 143, 96, 160, 97, 184, 108, 176, 114, 156, 107, 140, 110), () => (gradeOf(k) === 'soul' ? '#33436f' : '#6d545c')); area(q, o(141, 102, 149, 98, 158, 100, 151, 104), () => (gradeOf(k) === 'soul' ? '#7a93c8' : '#e8c8b0'));
    area(q, o(142, 120, 152, 118, 162, 127, 157, 138, 145, 132), () => ink);
  }, ink);
  p.tidy();
  // The root of his ear in the corner, and the hollow of it.
  p.blob(o(-20, -20, 40, -20, 36, 4, 27, 28 + n, 14, 48 + n, 0, 64 + n, -20, 70), tn[1]!);
  piece(p, (q) => {
    q.blob(o(-20, -20, 34, -20, 30, 2, 20, 24 + n, 8, 42 + n, -4, 56 + n, -20, 64), tn[2]!);
    area(q, o(-24, -24, 22, -24, 19, 0, 10, 19 + n, -2, 34 + n, -24, 46), () => tn[1]); area(q, o(-24, -24, 12, -24, 9, -2, 2, 14 + n, -8, 25 + n, -24, 32), () => tn[0]);
    q.stroke(o(28, -8, 23, 8, 14, 24 + n, 2, 39 + n), [1, 3, 3, 1], tn[3]!);
  }, ink);
  // The tuft a dog has over his eye, which does his frowning for him: a few pale points, no edge to it.
  for (const [x, y, dx, dy, c] of [[104, 27, -17, -5, 1], [98, 24, -18, -6, 2], [90, 21, -17, -3, 2], [82, 21, -16, 2, 2], [96, 28, -18, -2, 2], [86, 26, -16, 3, 1]] as const) p.stroke(o(x, y - n, x + dx * 0.5, y + dy * 0.6 - n, x + dx, y + dy + 1 - n), [2.4, 4.4, 0.6], mix(tn[3]!, cr[3]!, 0.2 + c * 0.2));
}
/** The muzzle is a clearer, colder light than the tan. */
const coolCream = (k: Look): string[] => { const r = light(RAMPS.cream, k); return gradeOf(k) === 'soul' ? r.map((c) => mix(c, '#a9b8d8', 0.24)) : r; };

/** Drawings 0-3 are stages 1-4; 4, 5 and 6 are the open eye with its pupil closing down to a clear look. */
function eye(p: Sheet, f: number, k: Look): void {
  const s = Math.min(4, f), brown = k.brown === true, soul = gradeOf(k) === 'soul';
  const tn = light(RAMPS.tan, k), ink = inkOf(k);
  const lit = brown ? 0 : [0, 0.12, 0.26, 0.38, 0.5][s]!;
  const iris: Ramp = brown ? ['#1c100e', '#3a2018', '#5e3722', '#8a5630', '#d9a066'] : ['#0c1430', S[1], S[2], S[3], S[4]];
  const u0 = LIDS[s]![0], up = (x: number): number => line(x) - u0 * bow((x - LEFT) / (RIGHT - LEFT), 0.5), at = (x: number, d: number): [number, number] => [x, line(x) + d];
  // The lid: smooth skin over a round ball, lighter where it bulges; it runs out into the coat on both sides, without a ring.
  p.blob(o(...at(40, 0), ...at(48, -16), ...at(64, -27), ...at(84, -29), ...at(102, -21), ...at(116, -4), ...at(108, 6), ...at(80, 12), ...at(52, 8)), mix(tn[3]!, S[3], lit * 0.6));
  p.stroke(o(...at(46, -13), ...at(60, -25), ...at(82, -30), ...at(102, -22), ...at(113, -8)), [0.6, 3, 3.6, 3, 0.6], tn[1]!);
  if (s < 3) p.stroke(o(...at(58, -u0 * 0.6 - 9), ...at(74, -u0 - 11), ...at(92, -u0 - 9), ...at(104, -u0 * 0.5 - 5)), [0.6, 1.6, 1.6, 0.6], mix(tn[2]!, S[2], lit));
  // The lower lid is only a soft shadow, thinning out to the corners.
  p.stroke(o(...at(48, 6), ...at(60, LIDS[s]![1] + 5), ...at(80, LIDS[s]![1] + 8), ...at(98, LIDS[s]![1] + 5), ...at(110, 5)), [0.6, 5, 7, 5, 0.6], mix(tn[1]!, S[1], lit));
  // Blue falls on the wet edge of the lower lid and on the nearest hairs.
  if (!brown && s >= 1) {
    const c = [S[1], S[1], S[2], S[2], S[2]][s]!, m = LIDS[s]![1];
    p.stroke(o(...at(56, m * 0.6 + 3), ...at(68, m + 3.4), ...at(82, m + 4.6), ...at(96, m + 3), ...at(105, m * 0.5 + 3)), [0.8, 2.6, 3, 2.6, 0.8], c);
  }
  // The dark rim, thick as a brush line, blunt at the outer corner.
  const rim: number[] = [], back: number[] = [];
  for (let x = LEFT - 3; x <= RIGHT + 3; x += 1) {
    const q = Math.max(LEFT, Math.min(RIGHT, x)), u = (x - LEFT + 3) / (RIGHT - LEFT + 6), t = 4.4 * bow(u, 0.4) + 0.5, drop = Math.max(0, x - RIGHT) * 0.4;
    rim.push(x + X, up(q) - (s === 0 ? t * 0.5 : t) + Y + drop); back.unshift(x + X, lower(q, s) + (s === 0 ? t * 0.55 : t * 0.7) + Y + drop);
  }
  p.poly([...rim, ...back], ink);
  // Shut, he shows one long line that sags like a hammock, and no more.
  if (s === 0) return;
  const small = [11, 11, 14, 16.5, 16, 13.6, 11.5][f]!;
  const from = s === 1 ? LEFT + 5 : LEFT, to = s === 1 ? RIGHT - 5 : RIGHT;
  for (let x = from; x <= to; x++) {
    const a = Math.round(upper(x, s)), b = Math.max(a + (s === 1 ? 2 : 0), Math.round(lower(x, s)));
    for (let y = a; y < b; y++) {
      const dx = x + 0.5 - CX - 0.5, dy = y + 0.5 - CY - 2, d = Math.hypot(dx, dy);
      let c: string;
      if (s === 1) c = y === a ? iris[2]! : iris[3]!;
      else if (d > R) c = dx < 0 && d > R + 1 && d < R + 4.6 && Math.abs(dy) < 9 ? (soul ? '#8fa0c8' : '#efe2cc') : ink;
      else if (d > R - 1.6) c = iris[0]!;
      else if (d < small) c = ink;
      else {
        // Four flat bands: deep under the lid, bright at the bottom, where light gathers.
        const v = dy / R + (R - d) * 0.012 - dx * 0.006;
        c = v < -0.42 ? iris[1]! : v < 0.16 ? iris[2]! : iris[3]!;
        if (d < small + 1.6) c = iris[1]!;
        else if (dy > 0 && d > R - 6.5 && d < R - 3 && Math.abs(dx) < 13) c = iris[4]!;
      }
      // The lid's shadow lies across the top.
      if (s > 1 && y - a < (s === 4 ? 3 : 2)) c = ink;
      p.px(x + X, y + Y, c);
    }
  }
}
/** Grass he lies in, close to us: dark whole blades across the lower corner. */
function blades(p: Sheet, _f: number, k: Look): void {
  const c = gradeOf(k) === 'soul' ? ['#0b1226', '#14203c'] : ['#2a2430', '#3f4632'];
  for (const [x, h, l, w, t] of [[-6, 46, 16, 9, 1], [8, 34, -8, 8, 0], [18, 40, 18, 8, 0], [34, 26, 8, 8, 1], [47, 18, -8, 8, 0]] as const) p.stroke(o(x, 156, x + l * 0.2, 148 - h * 0.5, x + l, 146 - h), [w, w * 0.8, 0.5], c[t]!);
}

/** What he sees: somebody in a straw hat, bending over him against the sky. */
function mirrored(e: Env): { x: number; y: number } | null {
  if (stageOf(e.look) < 5) return null;
  const t = e.since('stage') > 1e5 ? 9 : e.since('stage');
  const k = between(t, 0.75, 0.95), j = between(t, 1.5, 1.65);
  return { x: Math.round(CX - 4 + k * 5 - j), y: Math.round(CY - 1 + k * 2) };
}
const breath = (e: Env): number => stage((e.loop / 2.8) % 1, 0.5);

export const EYE: Shot = {
  id: 'b8_eye', size: [W, H], ground: '#1a2036',
  layers: [
    { name: 'head', paint: head, frames: 2, frame: breath, by: ['grade', 'brown'], push: [-2, -1], move: (e) => [0, -breath(e)] },
    {
      name: 'eye', paint: eye, frames: 7, by: ['grade', 'brown'], push: [-2, -1],
      frame: (e) => { const s = stageOf(e.look); return s < 5 ? s - 1 : 4 + (e.since('stage') > 1e5 ? 2 : stage(e.since('stage'), 0.35, 0.8)); },
      // While it is shut something stirs under the lid.
      move: (e) => [stageOf(e.look) === 1 && !e.calm && e.t > 0.85 && e.t < 1.25 && Math.floor(e.t * 10) % 2 ? 1 : 0, -breath(e)],
    },
    { name: 'blades', paint: blades, by: ['grade', 'brown'], push: [-5, -2] },
    {
      name: 'mirror', push: [-2, -1],
      live: (b, e) => {
        const n = stageOf(e.look), brown = e.look.brown === true, w = brown ? '#fff2c8' : '#f4f9ff';
        // The window of light every wet eye has: one, and large.
        if (n >= 4) { b.rect(CX - 16, CY - 10, 7, 4, w); b.rect(CX - 15, CY - 11, 5, 6, w); b.rect(CX + 10, CY + 11, 3, 2, brown ? '#f0c890' : S[4]); }
        const m = mirrored(e);
        if (!m) return;
        const [hat, under, band, face, back] = brown ? ['#e6d5a1', '#a79a7a', '#7a4a2c', '#d09a70', '#a07048'] : ['#dcecff', '#8ab4ff', '#2c4c94', '#b4c8ee', '#7d9fdc'];
        // Round shoulders, a round head, the brim wider than both, a round crown.
        b.rect(m.x - 4, m.y + 7, 9, 1, back); b.rect(m.x - 5, m.y + 8, 11, 1, back);
        b.rect(m.x - 3, m.y + 2, 7, 3, face); b.rect(m.x - 2, m.y + 5, 5, 1, face); b.rect(m.x - 1, m.y + 6, 3, 1, under);
        b.rect(m.x - 6, m.y + 1, 13, 1, hat); b.rect(m.x - 4, m.y + 2, 9, 1, under);
        b.rect(m.x - 3, m.y, 7, 1, band); b.rect(m.x - 3, m.y - 1, 7, 1, hat); b.rect(m.x - 2, m.y - 2, 5, 1, hat);
      },
    },
  ],
  states: {
    shut: { stage: 1 }, slit: { stage: 2 }, half: { stage: 3 }, nearly: { stage: 4 }, open: { stage: 5 }, brown: { stage: 5, brown: true },
  },
};

export const SHOTS: readonly Shot[] = [EYE];
