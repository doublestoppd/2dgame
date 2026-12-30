// C6, the queue: people of the Veil waiting with all they own on a rock that is coming apart, and one tall shape
// walking the wrong way along the line. Ahead of him goes a bucket with a blue handle, from hand to hand, and each child
// gets one cup. `before` ends as the edge goes; C6b is his hand; `after` is what he does then.

import { along, hash, INK, noise, type Ramp, type Sheet } from './kit';
import { between, stage, type Env, type Layer, type Shot } from './shot';
import { cut, isle, type Land } from './c_props';
import { child, grown, lord, type Dress, type Grown, type Lord, type Pose } from './c_people';
import { veilSky } from './c_veil';
import { pen } from './d_tools';
import { pailBody } from './e_things';
import { BUCKET as B } from '../carried';

const LONG = 300;
/** Ground under the line, falling away to the right. Strip pixels. */
const ground = (x: number): number => 78 + x * 0.075;
/** Where the rock breaks, and when. */
const BREAK = 205;
export const FALLS = 8;
const after = (e: Env): boolean => e.look.state === 'after';
const cam = (e: Env): number => (after(e) ? 112 : Math.round(112 * between(e.t, 0.6, 7.4)));
const strip = (e: Env): readonly [number, number] => [-cam(e), 0];

const LIT = '#a492cc';
function rock(p: Sheet, x1: number): void {
  // Hanging below: four or five great masses, each with a lit side, a front and a side in the dark.
  p.rect(0, 84, x1 - 26, 80, '#0e0918');
  for (const [x, w, low, lean] of [[-14, 64, 138, 10], [42, 58, 122, -4], [92, 62, 142, 8], [146, 40, 118, 2], [178, 30, 128, -6]] as const) {
    const y = ground(x) + 4, m = x + w * 0.42 + lean;
    p.poly([x, y, x + w, y + 3, x + w - 6, y + 14, m + 7, low, m, low + 4, x + 7, y + 20], '#1d142c');
    p.poly([x, y, x + w * 0.4, y, x + w * 0.34 + lean * 0.4, y + 20, m, low + 4, x + 7, y + 20], '#33254a');
    p.poly([x, y, x + w * 0.4, y, x + w * 0.36, y + 5, x + 5, y + 8], '#4a3760');
    p.stroke([x + w * 0.66, y + 4, x + w * 0.58, y + 16, x + w * 0.6, y + 24], [2, 1.6, 0.8], '#0e0918');
  }
  for (let x = 0; x < x1; x++) {
    const top = Math.round(ground(x) + 5 + (noise(x, 1, 6, 80) - 0.5) * 2), back = Math.round(ground(x) - 4 + (noise(x, 5, 9, 80) - 0.5) * 2);
    for (let y = back; y < top; y++) p.px(x, y, y === back ? LIT : y > top - 3 ? '#53406b' : noise(x, y * 3, 9, 83) > 0.7 ? '#7d67a0' : '#6b4f84');
    p.px(x, top, '#150e22');
  }
}
/** The end of the rock, torn rather than cut. */
const torn = (p: Sheet, x1: number): void => { for (let y = 0; y < p.h; y++) for (let x = x1 - 1 - Math.floor(noise(y, 7, 4, 82) * 6 + Math.max(0, y - 96) * 0.4); x < x1 + 40; x++) p.px(x, y, null); };
/** Pieces that go when the edge goes: wedges with a lit top, turning over once as they fall. */
const chunk = (n: number, x0: number, w: number, h: number, late: number): Layer => ({
  name: `chunk${n}`, size: [40, 56], at: [x0 - 8, 74], by: [], show: (e) => !after(e), frames: 3, frame: (e) => stage(e.t - FALLS - late, 0.1, 0.34),
  paint: (p, f) => {
    const y = Math.round(ground(x0) - 4 - 74), a = [0, 0.38, 0.95][f]! * (n === 2 ? -1 : 1), cx = 8 + w / 2, cy = y + h * 0.35;
    const r = (pts: number[]): number[] => pts.map((_v, i) => { const u = pts[i - (i % 2)]! - cx, v = pts[i - (i % 2) + 1]! - cy; return i % 2 ? cy + u * Math.sin(a) + v * Math.cos(a) : cx + u * Math.cos(a) - v * Math.sin(a); });
    const x = 8, m = x + w * 0.4;
    p.poly(r([x, y + 7, x + w, y + 8, x + w - 2, y + h * 0.5, m + 3, y + h, m - 2, y + h - 2, x + 1, y + h * 0.6]), '#1d142c');
    p.poly(r([x, y + 7, m, y + 7, m - 1, y + h - 2, x + 1, y + h * 0.6]), '#4a3760');
    p.poly(r([x, y, x + w, y + 1, x + w, y + 9, x, y + 8]), '#6b4f84'); p.poly(r([x, y, x + w, y + 1, x + w, y + 2.4, x, y + 1.4]), LIT);
    if (f) p.outline('#0e0918');
  },
  move: (e) => { const t = Math.max(0, e.t - FALLS - late); return [-cam(e) + Math.round(t * n * 5), Math.round(t * t * 170 + (e.t > FALLS - 0.9 && !e.calm ? Math.floor(e.t * 11) % 2 : 0))]; },
});

const C = (a: string, b: string, c: string): Ramp => [a, b, c];
const DULL = C('#2b3050', '#434a72', '#6a719c'), CLAY = C('#4e2f3e', '#7c4a50', '#a87068'), MOSS = C('#23424a', '#3a666a', '#5f908a'), SAND = C('#5e4f58', '#8d7a76', '#b9a694'), PLUM = C('#3d2448', '#643f6c', '#8d6292');
const dress = (cloth: Ramp, more: Partial<Dress> = {}): Dress => ({ cloth, belt: '#2a2028', ...more });

interface Waiting { x: number; g: Grown; /** How he stands when the tall one is beside him. */ near?: Partial<Grown>; /** Where he has moved to in `after`. */ x2?: number }
const bundle = (r: number, c: Ramp, up = 26, back = 8) => (s: Sheet, x: number, y: number): void => {
  s.ell(x - back, y - up, r, r * 1.05, c[1]!); s.ell(x - back - r * 0.3, y - up + r * 0.35, r * 0.62, r * 0.6, c[0]!); s.ell(x - back + r * 0.2, y - up - r * 0.45, r * 0.55, r * 0.35, c[2]!);
  s.line(x - back - r + 1, y - up - 1, x - back + r - 2, y - up + 2, INK); s.line(x - back, y - up - r + 1, x - back + 1, y - up + r - 2, INK);
};
const babe = (s: Sheet, x: number, y: number): void => { s.ell(x + 7, y - 24, 5, 6.4, '#e9dcc4'); s.ell(x + 6, y - 21, 4, 4, '#c5b499'); s.ell(x + 8, y - 27, 3, 3, '#9a86c0'); s.rect(x + 5, y - 31, 5, 2, '#2b2040'); s.rect(x + 8, y - 27, 2, 1, '#584b70'); };
const LINE: readonly Waiting[] = [
  // A bed on a back: frame, legs in the air, the rolled mattress.
  { x: 26, g: { dress: dress(DULL, { patch: '#8d7a76', face: 1 }), bent: 6, nod: 2, arms: [[8, -22, 5, -29], [6, -22, 2, -28]], behind: (s, x, y) => {
    s.poly([x - 21, y - 34, x + 8, y - 46, x + 9, y - 42, x - 20, y - 30], '#8f6a42'); s.poly([x - 21, y - 34, x + 8, y - 46, x + 8, y - 44.6, x - 21, y - 32.6], '#bd9a68');
    for (const [a, b] of [[-19, -31], [5, -41]] as const) s.poly([x + a, y + b, x + a + 2, y + b - 1, x + a + 5, y + b + 9, x + a + 3, y + b + 10], '#5b4030');
    s.stroke([x - 17, y - 37, x - 6, y - 43, x + 5, y - 47.4], [7, 8, 7], '#cdb9ae'); s.stroke([x - 17, y - 39, x - 6, y - 45, x + 5, y - 49], [2, 3, 2], '#fbedce'); s.line(x - 9, y - 46, x - 6, y - 38, '#8f7d86'); s.line(x - 1, y - 49, x + 2, y - 41, '#8f7d86');
  } } },
  // Asleep on her feet.
  { x: 57, g: { dress: dress(SAND, { patch: '#7c4a50' }), k: 0.96, nod: 5, eye: 'shut', arms: [[6, -22, 9, -17], [2, -21, 6, -15]], behind: bundle(5.5, CLAY, 25, 8) } },
  // Old: a stick, a bundle nearly as large as himself.
  { x: 84, near: { bent: 5, nod: -2, eye: 'open' }, g: { dress: dress(SAND, { hair: '#b8b3c4', gray: '#8f8aa0' }), k: 0.92, bent: 8, nod: 4, eye: 'down', arms: [[14, -21, 17, -20], [10, -19, 16, -18]], behind: (s, x, y) => { bundle(9, PLUM, 27, 6)(s, x, y); s.stroke([x + 17, y - 22, x + 18, y - 10, x + 17, y], [1.6, 1.6, 1.6], '#8f6a42'); } } },
  // Pots, one inside the other, tied to a frame.
  { x: 112, g: { dress: dress(MOSS, { patch: '#e0c070', face: 2, heavy: true }), k: 1.04, bent: 2, arms: [[5, -26, 1, -31], [5, -23, 8, -17]], behind: (s, x, y) => {
    for (const [dy, r, c, l] of [[-18, 6, '#7c4a50', '#a87068'], [-27, 5.4, '#a07852', '#d9a066'], [-35, 4.6, '#5b8f95', '#8fd0c2'], [-41.5, 3.4, '#a07852', '#d9a066']] as const) { s.ell(x - 9, y + dy, r, r * 0.86, c); s.rect(x - 9 - r * 0.6, y + dy - r * 0.86, r * 1.2, 2, INK); s.ell(x - 7.6, y + dy - r * 0.1, r * 0.34, r * 0.5, l); }
  } } },
  // Two holding hands; the second is asleep on her feet.
  { x: 137, x2: 115, near: { bent: -2, nod: -5 }, g: { dress: dress(DULL, { hair: '#4a3650', face: 1, heavy: true }), nod: 0, arms: [[6, -23, 9, -17], [-4, -22, -9, -16]], shawl: '#a87068' } },
  // A mother, looking down at the small one asleep in her shawl.
  { x: 158, x2: 133, near: { bent: -1, nod: -4, eye: 'open' }, g: { dress: dress(CLAY), nod: 4, eye: 'down', arms: [[6, -22, 9, -22], [4, -21, 9, -19]], before: babe, shawl: '#e9dcc4' } },
  // The last but one looks back over what they have left.
  { x: 181, x2: 151, near: { nod: -3 }, g: { dress: dress(PLUM, { hair: '#6a6478', gray: '#8f8aa0', face: 2 }), k: 1.02, bent: 2, nod: 2, eye: 'down', arms: [[7, -22, 4, -28], [6, -23, 3, -29]], behind: bundle(8, MOSS, 28, 7) } },
];
/** The bucket goes down the line from hand to hand: [when, whose hands], the last one sets it down before his feet. In between, a moment of reaching. */
const PASSED: readonly (readonly [number, number])[] = [[0.2, 0], [1, 1], [1.75, 2], [2.6, 3], [3.4, 4], [4.2, 5], [5, 6]];
const DOWN = 5.9, REACH = 0.3, SCALE = 0.34;
/** Where it hangs in front of whoever has it, and where it stands afterwards. */
const HELD = 13, STANDS = 176;
/** 0: it is not his; 1: he reaches for it; 2: he has it. */
const has = (i: number, e: Env): number => {
  if (after(e) || e.t > DOWN) return 0;
  const n = PASSED.findIndex((q) => q[1] === i), t = PASSED[n]?.[0] ?? 99, next = PASSED[n + 1]?.[0] ?? DOWN + REACH;
  return e.t < t - REACH || e.t >= next - REACH ? 0 : e.t < t ? 1 : 2;
};
const bucket = (s: Sheet, x: number, y: number, inside: string): void => pailBody(s, (q) => pen(q, x, y, SCALE), inside);
const waiting = (q: Waiting, i: number): Layer => ({
  name: `waiting${i}`, size: [76, 74], at: [q.x - 38, 0], by: [], frames: 5,
  // They shift their weight in turn, and lean away while he goes by.
  frame: (e) => (has(i, e) ? 2 + has(i, e) : q.near && !after(e) && Math.abs(lordAt(e).x - q.x + 4) < 24 ? 2 : Math.floor(e.loop * 0.9 + i * 0.5) % 2),
  move: (e) => [-cam(e) + (after(e) ? (q.x2 ?? q.x - 18) - q.x : 0), Math.round(ground(q.x)) - 65],
  paint: (p, f) => {
    // (With somebody on her arm she has only the other one free.)
    const free: Grown['arms'] = [q.g.before ? q.g.arms![0] : [8, -23, HELD - 2, -26], [8, -22, HELD - 1, -26]], own = q.g.before, k = q.g.k ?? 1;
    const g: Grown = f > 2 ? { ...q.g, nod: 3, eye: 'down', arms: free, ...(f === 4 ? { before: (s, x, y) => { own?.(s, x, y); bucket(s, x + HELD * k, y - 15 * k, B.water); } } : {}) }
      : f === 2 ? { ...q.g, ...q.near } : f ? { ...q.g, nod: (q.g.nod ?? 0) + 1 } : q.g;
    // They face left, to the bridge.
    p.rect(29, 66, 18, 1, '#3a2848');
    cut(p, (s) => grown(s, 38, 66, g), INK, true, 38);
  },
});

const KID: Dress = { cloth: ['#7a5a3a', '#c08a4a', '#ecc47c'], patch: '#7c4a50', belt: '#5b3a30', hair: '#2b2030' };
function cage(s: Sheet, x: number, y: number, open = false): void {
  // Nothing in it; the little door stands open.
  const g = '#e0c070', d = '#a8842f';
  s.blob([x - 5, y - 1, x - 5, y - 8, x, y - 12, x + 5, y - 8, x + 5, y - 1], '#2a2040');
  s.curve([x - 5.5, y - 1, x - 5, y - 8, x, y - 12, x + 4.6, y - 8, x + 4.6, y - 1], g); s.rect(x - 2, y - 11, 1, 10, g); s.rect(x + 1, y - 11, 1, 10, d);
  s.rect(x - 6, y - 2, 12, 2, '#bd9a68'); s.rect(x - 6, y - 1, 12, 1, '#8f6a42'); s.rect(x - 1, y - 14, 2, 2, g);
  if (open) { s.poly([x + 5, y - 8, x + 10, y - 10, x + 10, y - 5, x + 5, y - 3], g); s.rect(x + 7, y - 8, 1, 3, '#2a2040'); }
}
const KIDS: readonly Pose[] = [
  { hip: [0, -13], neck: [0, -23], legs: [[-2, -6, -2, 0], [2, -6, 2, 0]], arms: [[5, -15, 8, -14], [4, -14, 8, -12]], nod: 2, eye: 'down' },
  { hip: [0, -13], neck: [0, -23], legs: [[-2, -6, -2, 0], [2, -6, 2, 0]], arms: [[5, -15, 8, -14], [4, -14, 8, -12]], nod: -5, eye: 'open' },
  // Falling: everything goes up but he.
  { hip: [-4, -12], neck: [2, -20.6], legs: [[-10, -10, -14.6, -13], [-9, -6, -14, -5]], arms: [[-5, -23, -10, -27], [8, -17, 13.6, -21.6]], nod: -4, eye: 'wide', mouth: 'o', sway: 3 },
  // Set down again: one hand has hold of the big cape and does not let go.
  { hip: [0, -13], neck: [0, -23], legs: [[-3, -6, -3, 0], [2, -6, 2, 0]], arms: [[1, -14, 2, -9], [5, -18, 9, -20]], nod: -5, eye: 'open' },
  // Coming down, a hand still on his sleeve, his toes feeling for the ground.
  { hip: [-1, -13], neck: [0, -23], legs: [[-3, -7, -5, -1], [2, -7, 1, 1]], arms: [[5, -20, 9, -24], [5, -18, 10, -21]], nod: -3, eye: 'wide' },
];

/** Two more small ones, each with a cup; they drink when the bucket has been by. */
const SMALL: readonly (readonly [number, number, Dress])[] = [
  [69, 1.5, { cloth: ['#3d4a72', '#5f719c', '#8fa2c4'], belt: '#2a2028', hair: '#2b2040', patch: '#8d7a76' }], [123, 3.2, { cloth: ['#5a3a54', '#86587a', '#b484a0'], belt: '#2a2028', hair: '#4a3650' }],
];
const sipper = (q: (typeof SMALL)[number], i: number): Layer => ({
  name: `sip${i}`, size: [40, 48], at: [q[0] - 20, 0], by: [], frames: 3, frame: (e) => (e.t < q[1] ? 0 : e.t < q[1] + 1.5 ? 1 : 2), show: (e) => !after(e),
  move: (e) => [-cam(e), Math.round(ground(q[0])) - 42],
  paint: (p, f) => cut(p, (s) => {
    child(s, 20, 45, 0.8, { hip: [0, -13], neck: [0, -23], legs: [[-2, -6, -2, 0], [2, -6, 2, 0]], arms: f === 1 ? [[5, -20, 8, -27], [6, -19, 9, -26]] : [[5, -16, 9, -17], [5, -15, 10, -16]], nod: f === 1 ? -5 : f ? 3 : -3, eye: f === 1 ? 'shut' : f ? 'down' : 'wide' }, q[2]);
    const [x, y] = f === 1 ? [28, 21] : [29, 31]; s.rect(x - 1, y - 1, 6, 6, INK); s.rect(x, y, 4, 4, '#b9a694'); s.rect(x, y, 4, 1, f === 0 ? '#5e4f58' : '#58b4dc');
  }, INK, true, 20),
});
/** Where it is when nobody has hold of it: from the one to the next, and at last on the ground. */
function pailAt(e: Env): readonly [number, number] {
  const end = [STANDS, ground(STANDS) - 8] as const, at = (n: number): readonly [number, number] => { const q = LINE[PASSED[n]?.[1] ?? -1]; return q ? [q.x - HELD * (q.g.k ?? 1), ground(q.x) - 15 * (q.g.k ?? 1)] : end; };
  if (after(e) || e.t >= DOWN) return end;
  const n = PASSED.findIndex((q) => e.t < q[0]), to = n < 0 ? DOWN : PASSED[n]![0], [x0, y0] = at(n < 0 ? PASSED.length - 1 : n - 1), [x1, y1] = at(n < 0 ? 99 : n), k = between(e.t, to - REACH, to);
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
}
const loose = (e: Env): boolean => LINE.every((_q, i) => has(i, e) !== 2);
const PAIL: Layer = {
  name: 'pail', size: [30, 34], at: [-15, -14], by: ['state'], frames: 4, frame: (e) => (after(e) && !e.calm ? Math.floor(e.loop * 2.4) % 4 : 0), move: (e) => { const [x, y] = pailAt(e); return [Math.round(x) - cam(e), Math.round(y)]; },
  paint: (p, f, look) => {
    bucket(p, 15, 14, B.water);
    // The fish has just room to turn: his back, and the red of his tail.
    if (look.state === 'after') { const [x, t] = [[12, 16], [13, 18], [15, 10], [13, 10]][f]!; p.rect(x!, 14, 5, 2, B.fish); p.rect(x! + 1, 14, 2, 1, B.fishHi); p.rect(t!, 15, 2, 1, B.fishLo); }
  },
};

/** Where he is, when. He stops by the old one, by the mother and by the child, and looks at each. */
const WALK: readonly (readonly [number, number])[] = [[3.4, 34], [4.35, 92], [4.95, 92], [5.95, 143], [6.55, 143], [7.35, 184], [8.1, 184], [8.42, 191]];
function lordAt(e: Env): { x: number; f: number } {
  if (after(e)) return { x: 191, f: e.t < 0.9 ? 7 : e.t < 1.7 ? 8 : e.t < 3.2 ? 9 : 10 + (Math.floor(e.loop * 2) % 2) };
  let i = 0;
  while (i < WALK.length - 2 && e.t > WALK[i + 1]![0]) i++;
  const [t0, x0] = WALK[i]!, [t1, x1] = WALK[i + 1]!, k = Math.max(0, Math.min(1, (e.t - t0) / (t1 - t0)));
  const x = x0 + (x1 - x0) * k;
  return { x, f: e.t > FALLS + 0.16 ? 6 : x0 === x1 ? (i > 4 ? 5 : 4) : Math.floor(x / 9) % 4 };
}
const LORDS: readonly Lord[] = [
  { step: 0, nod: 0.5 }, { step: 1, nod: 1 }, { step: 2, nod: 0.5 }, { step: 3 },
  { nod: 3, eye: 'down' }, { nod: 3.4, lean: 2, eye: 'down' },
  { step: 2, lean: 13, arm: [9, -35, 18.6, -22.6], open: true, blow: 5, nod: 3 },
  // Turned back to the line: he sets the child down at arm's length; a hand on his head; then the rock.
  { kneel: true, lean: 6, arm: [13, -38, 18, -34], nod: 3, eye: 'down', back: true },
  { arm: [10, -41, 22, -39], nod: 3, eye: 'down', back: true },
  { nod: 3, eye: 'down' }, { nod: -0.5 }, { nod: -0.5, blow: 2 },
];

/** The great light stands high at the right, and dims when the ground goes; behind the walkers lies a paler bank of sky. */
const TONES = ['#0f0a1d', '#1b132d', '#2e2242', '#49345f', '#6d5088'];
function sky(p: Sheet, f: number): void {
  veilSky(p, 34, -20);
  p.map((x, y, c) => {
    if (!TONES.includes(c)) return f ? ({ '#efe6f8': '#b7a1d2', '#b7a1d2': '#8d72ad', '#8d72ad': '#6d5088' } as Record<string, string>)[c] : undefined;
    const dx = x - 118, dy = y - 50 + dx * 0.16, d = Math.hypot(dx / 200, dy / 74) + (noise(x, y * 3, 50, 19) - 0.5) * 0.12;
    return along(TONES, 0.8 - Math.max(0, d) * 0.86, x, y, 0.08);
  });
}

export const QUEUE: Shot = {
  id: 'c6_queue', size: [176, 152], ground: '#0f0a1d',
  layers: [
    { name: 'sky', paint: sky, by: [], frames: 2, frame: (e) => (after(e) || e.t > 7 ? 1 : 0), move: (e) => [Math.round(-cam(e) * 0.06 + 4), 0] },
    {
      name: 'far', size: [240, 90], at: [0, 12], by: [], move: (e) => [Math.round(-cam(e) * 0.28), Math.floor((after(e) ? 8 : e.t) / 2.2)],
      paint: (p) => {
        const L: Land = { ground: ['#3b2b4d', '#4c3862', '#6a5188'], rock: ['#2c2140', '#35274a', '#403058', '#4c3966'], under: '#4b7482', rim: '#8f7bb0' };
        isle(p, 40, 40, 60, 24, L, 85, 0.02);
        isle(p, 196, 46, 34, 15, L, 87, 0.2);
        for (const [x, h] of [[24, 9], [32, 13], [44, 8], [52, 11]] as const) { p.rect(x, 39 - h, 4, h, '#2c2140'); p.poly([x - 1, 39 - h, x + 2, 34 - h, x + 5, 39 - h], '#2c2140'); }
      },
    },
    { name: 'rock', size: [LONG, 152], at: [0, 0], by: ['state'], paint: (p, _f, look) => { rock(p, BREAK); torn(p, look.state === 'after' ? BREAK - 2 : BREAK); }, move: strip },
    chunk(1, BREAK - 7, 21, 27, 0), chunk(2, BREAK + 13, 14, 20, -0.35), chunk(3, BREAK + 26, 11, 14, -0.7),
    {
      // What they are waiting for: the one bridge there is, with a lamp at its end.
      name: 'bridge', size: [60, 60], at: [-34, 34], by: [], move: strip, paint: (p) => {
        p.ell(43, 11, 13, 12, '#6a4a5c'); p.ell(43, 11, 8, 7.4, '#a8765c');
        for (let i = 0; i < 5; i++) { p.rect(i * 9 - 2, 45 - i * 0.4, 8, 3, '#8f6a42'); p.rect(i * 9 - 2, 45 - i * 0.4, 8, 1, '#bd9a68'); }
        p.stroke([-2, 30, 20, 34, 41, 24], [1.4, 1.4, 1.4], '#8f7bb0'); p.rect(19, 33, 2, 14, INK);
        p.rect(40, 14, 4, 34, INK); p.rect(41, 15, 1, 32, '#74538e'); p.rect(39, 5, 8, 11, INK); p.rect(40, 7, 6, 7, '#ffd68a'); p.rect(41, 8, 3, 4, '#fff2c8'); p.poly([38, 6, 43, 1, 48, 6], INK);
      },
    },
    // (Passed on behind their backs, so to speak: whoever has it holds it before him.)
    { ...PAIL, show: (e) => !after(e) && e.t > 0.2 && e.t < DOWN && loose(e) },
    ...LINE.map(waiting),
    ...SMALL.map(sipper),
    {
      name: 'cage', size: [30, 26], at: [BREAK - 10, 0], by: [], show: (e) => !after(e), frames: 2, frame: (e) => (e.t < FALLS ? 0 : 1),
      paint: (p, f) => cut(p, (s) => cage(s, 13, 21, f === 1)),
      move: (e) => { const t = Math.max(0, e.t - FALLS); return [-cam(e) - 9 + Math.round(t * 100), Math.round(ground(BREAK) - 32 + (t > 0 ? -46 * t + 150 * t * t : 0))]; },
    },
    {
      name: 'kid', size: [40, 48], at: [BREAK - 12, 0], by: [], frames: 5,
      frame: (e) => (after(e) ? (e.t < 0.9 ? 4 : 3) : e.t < FALLS ? (e.t > 6.9 ? 1 : 0) : 2),
      paint: (p, f) => cut(p, (s) => { if (f === 2) for (const v of [[19, 18, 15, 13, 14, 8], [22, 15, 21, 9, 22, 4], [25, 16, 27, 11, 30, 8]]) s.stroke(v, [5, 4, 0.8], KID.hair!); child(s, 20, 45, 0.92, KIDS[f]!, KID); }, INK, f < 3, 20),
      move: (e) => {
        const base = Math.round(ground(BREAK)) - 43;
        // Set down behind him, on the side of the line.
        if (after(e)) return [-112 - 50, base - 3 - (e.t < 0.9 ? Math.round(9 - 9 * between(e.t, 0.35, 0.85)) : 0)];
        const t = Math.max(0, e.t - FALLS); return [-cam(e) + Math.round(t * 36), base + Math.round(t * t * 95)];
      },
    },
    {
      name: 'lord', size: [96, 96], at: [-40, -92], by: [], frames: 12, frame: (e) => lordAt(e).f, show: (e) => after(e) || e.t > WALK[0]![0],
      paint: (p, f) => cut(p, (s) => lord(s, 40, 92, 1, LORDS[f]!), INK, LORDS[f]!.back === true, 40),
      move: (e) => { const q = lordAt(e); return [Math.round(q.x) - cam(e), Math.round(ground(q.x)) + 4]; },
    },
    { ...PAIL, name: 'pail_left', show: (e) => after(e) || e.t >= DOWN },
    { name: 'dust', live: (b, e) => {
      if (!after(e) && e.t > FALLS - 0.9) b.motes(9, 5, 1.1, (k, d) => ({ x: BREAK - 112 - 2 + d(1) * 44, y: 96 + k * k * 60 + d(2) * 8, color: d(3) < 0.5 ? '#53406b' : '#8b76b0', size: d(4) < 0.4 ? 2 : 1 }));
      b.motes(5, 9, 6, (k, d) => ({ x: d(1) * 180 - k * 22, y: d(2) * 26 + k * 8, color: '#74538e' }));
    } },
    { name: 'near', size: [360, 60], at: [0, 100], by: [], move: (e) => [Math.round(-cam(e) * 1.6), 0], paint: (p) => {
      for (let x = 0; x < 360; x++) { const h = 14 + noise(x, 2, 22, 91) * 16 + noise(x, 3, 6, 92) * 5 - Math.max(0, x - 200) * 0.13; p.rect(x, 48 - h, 1, 60, '#0b0716'); p.rect(x, 48 - h, 1, 2, '#1d1530'); }
      for (let i = 0; i < 26; i++) { const x = hash(i, 1, 93) * 220, y = 48 - 14 - noise(x, 2, 22, 91) * 16, h = 6 + hash(i, 2, 93) * 10; p.stroke([x, y + 6, x - 1, y - h * 0.5, x - 5, y - h], [1.8, 1.2, 0.4], '#0b0716'); }
    } },
  ],
  states: { before: { state: 'before' }, after: { state: 'after' } },
};

export const SHOTS: readonly Shot[] = [QUEUE];
