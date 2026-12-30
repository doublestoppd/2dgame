// The dog, small: every picture of him in the game comes from here.
//
// A small scruffy mongrel, 24 x 20 a frame, paws on row 18, outline and shadow on row 19.
// His one mark is the odd pair of ears: his RIGHT ear is tan and stands up, his LEFT ear is dark and hangs. It is never
// mirrored: walking left he shows the dark ear, walking right the pricked one.
// One skull a view; every pose stamps the same skull, and moods change ears, eyes and mouth only.
//
// Facings in the usual order: down, up, left, right.
//   dog                       as people: two a facing, and frame 8 sitting
//   dog:trot dog:run          8 frames a facing: one full round of his legs; how far each carries him: DOG_STEP
//   dog:stand and the poses   2 frames a facing: the tail beats, he breathes, he trembles ...
//   dog:sitting lying bow     1 frame a facing: half way between standing and sitting, lying, nosing the ground
//   dog:leap                  1 frame a facing: in the air

import { groundShadow, rim } from './creatures';
import { K, Pix, type SpriteDef } from './draw';

/** One frame of him, and where its corner lies from the corner of the body he walks with (see platform/dogview.ts). */
export const DOG_FRAME = { w: 24, h: 20, x: -7, y: -12 } as const;
const W = DOG_FRAME.w, H = DOG_FRAME.h;
const tan = '#d6995f', ear = '#754530';
export const DOG_PAL = {
  t: tan, T: '#e9bf90', d: '#aa7550', D: '#7d5440',
  c: '#f6e3bc', C: '#cfae84', e: ear, E: '#522f26', h: '#96644a',
  k: K, n: K, r: '#c4493e', R: '#8f3835', g: '#f6d76a', p: '#f1909c', m: '#7a2a30', w: '#ffffff',
};
const { t, d, D, c, C, E, k, r, R, g } = DOG_PAL;
type View = 'down' | 'up' | 'left' | 'right';
type Mood = 'calm' | 'back' | 'fly' | 'growl' | 'bark' | 'shut' | 'sad';
const st = (p: Pix, rows: string[], x: number, y: number): void => p.stamp(rows, DOG_PAL, x, y);

// ------------------------------------------------------------ heads
// Side heads face left; the right-facing dog is mirrored at the very end, so `right` is his right side drawn facing left.
const SKULL: Record<View, string[]> = {
  down: [
    '..tTTttt..',
    '.tTTttttt.',
    'tTtttttttd',
    'ttkttttktd',
    'ttkttttktd',
    '.tccnnccd.',
    '.ccccccCd.',
    '..ccDDcC..',
  ],
  up: [
    '..tTTttt..',
    '.tTTttttt.',
    'tTtttttttd',
    'ttttttttdd',
    'ttttttttdd',
    'ttttttttdd',
    '.tttttddd.',
    '..ttddDD..',
  ],
  left: [
    '...tTttt....',
    '..tTTttttt..',
    '..tttttttt..',
    '..tkttttttd.',
    'nnckttttttd.',
    'cccccttttdd.',
    'cccccttttd..',
    '.cccCttd....',
  ],
  right: [
    '...tTTttt...',
    '..tTTttttt..',
    '..ttttttttd.',
    '..tkttttttd.',
    'nnckttttttd.',
    'cccccttttdd.',
    'cccccttttd..',
    '.cccCttd....',
  ],
};
/** Nose to the ground: the same skull tipped forward. */
const NOSE_DOWN: Record<'left' | 'right', string[]> = {
  left: ['...tTTttt..', '..tTTttttt.', '..tttttttt.', '..tktttttd.', '.tckttttd..', '.ccctttd...', '.cccct.....', '.nncc......'],
  right: ['...tTTttt..', '..tTTttttt.', '..tttttttd.', '..tktttttd.', '.tckttttd..', '.ccctttd...', '.cccct.....', '.nncc......'],
};
/** Every ear: rows, and where they start against the skull. [pricked, hanging] */
type Ear = [string[], number, number];
const EARS: Record<View, Record<'calm' | 'back' | 'fly', [Ear, Ear]> & { side?: [Ear, Ear]; low?: [Ear, Ear] }> = {
  down: {
    calm: [[['.t..', '.Tt.', 'tdt.', 'tddt', 'tt..'], 0, -2], [['.eh..', 'eeee.', 'EeeeE', '.EeeE', '..eeE', '..eeE', '..EE.'], 7, 0]],
    back: [[['tt..', '.tdt', '..tt'], -1, 1], [['.eh..', 'EeeE.', '.EeeE', '..EeE', '...EE'], 7, 1]],
    fly: [[['tt..', 'tdt.', '.tdt', '..tt'], -1, -1], [['..hee.', 'heeeeE', 'EeEEE.'], 8, 0]],
    side: [[['Ttt..', 'tddtt', '.tttd'], -3, 0], [['.heee', 'eeeeeE', '.EEEE.'], 8, 0]],
    low: [[['..tt', '.ttt', 'tddt', 'tdt.', '.t..'], -3, 1], [['.ee.', '.eee', '.eeeE', '.EeeE', '..EE.'], 8, 1]],
  },
  up: {
    calm: [[['..t.', '.tt.', '.tTt', 'ttdt', '..dd'], 6, -2], [['..he.', '.eeee', 'EeeeE', 'EeeE.', 'Eee..', 'Eee..', '.EE..'], -2, 0]],
    back: [[['..tt', 'ttd.', 'dd..'], 7, 1], [['..he.', '.EeeE', 'EeeE.', 'EeE..', 'EE...'], -2, 1]],
    fly: [[['..tt', '.ttd', 'ttd.', 'dd..'], 7, -1], [['.eeh..', 'EeeeeE', '.EEEeE'], -4, 0]],
    side: [[['..tt', '.ttt', 'ttdd', '.dd.'], 7, -1], [['.heee.', 'EeeeeE', '.EEEE.'], -4, 0]],
  },
  left: {
    calm: [[['.t.', 'tTt'], 4, -2], [['.ehe.', 'eeeee', 'EeeeE', 'EeeeE', '.EeeE', '.EeE.', '..E..'], 6, 0]],
    back: [[['.tt'], 6, -1], [['Ehee...', '.EeeeeE', '...EEE.'], 6, 1]],
    fly: [[['.tt', 'tTt'], 4, -2], [['...eee', 'ehheeE', 'EeeeE.', '.EE...'], 7, -1]],
  },
  right: {
    calm: [[['..t.', '.tT.', '.tdt', 'tddt', '.dd.'], 6, -2], [['.eeE', 'eeE.'], 2, -1]],
    back: [[['..TTt.', '.tdddt', '..ddd.'], 6, 0], [['.eeE'], 4, -1]],
    fly: [[['..ttt', '.Tddt', 'tddt.', '.d...'], 7, -2], [['.ee', 'eE.'], 4, -2]],
  },
};
function head(to: Pix, v: View, x: number, y: number, mood: Mood = 'calm', nose = false, lag = 0): void {
  const p = new Pix(to.w, to.h);
  paintHead(p, v, x, y, mood, nose, lag);
  lay(to, p);
}
/** Puts one layer over another with a dark seam where they meet, so that head and trunk never run into one lump. */
function lay(to: Pix, p: Pix, seam = D): void {
  const under = to.d.slice();
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const v = p.get(x, y);
    if (v != null) { to.px(x, y, v); continue; }
    const u = under[y * p.w + x];
    if (u == null || u === r || u === R || u === g) continue;
    if (p.get(x - 1, y) != null || p.get(x + 1, y) != null || p.get(x, y - 1) != null || p.get(x, y + 1) != null) to.px(x, y, seam);
  }
}
function paintHead(p: Pix, v: View, x: number, y: number, mood: Mood, nose: boolean, lag: number): void {
  const own = EARS[v];
  const set = mood === 'growl' && own.side ? own.side : mood === 'sad' && own.low ? own.low : own[mood === 'growl' || mood === 'sad' ? 'back' : mood === 'fly' ? 'fly' : mood === 'back' ? 'back' : 'calm'];
  const put = (q: Ear): void => st(p, q[0], x + q[1], y + q[2] + (q === set[1] ? lag : 0)); // the hanging ear follows late
  if (v === 'right') put(set[1]); // the hanging ear is the far one
  if (v === 'left') put(set[0]);
  st(p, nose && (v === 'left' || v === 'right') ? NOSE_DOWN[v] : SKULL[v], x, y);
  if (v !== 'left') put(set[0]);
  if (v !== 'right') put(set[1]);
  const px = (i: number, j: number, col: string): void => p.px(x + i, y + j, col);
  if (v === 'up') return;
  if (v === 'down') {
    if (mood === 'shut') for (const i of [2, 7]) { px(i, 3, t); px(i, 4, E); px(i + (i < 5 ? -1 : 1), 4, E); }
    if (mood === 'growl') {
      // Brows down to the middle, the lip up off two teeth.
      for (const [i, j] of [[1, 2], [2, 2], [3, 3], [8, 2], [7, 2], [6, 3]] as const) px(i, j, E);
      px(2, 3, k); px(7, 3, k); st(p, ['wmmmmw'], x + 2, y + 6);
    }
    if (mood === 'bark') { st(p, ['mmmm', 'mppm', 'cccC'], x + 3, y + 6); }
    if (mood === 'sad') { px(1, 3, D); px(2, 2, D); px(7, 2, D); px(8, 3, D); }
    return;
  }
  if (mood === 'shut') { px(3, 3, t); px(3, 4, E); px(4, 4, E); }
  if (mood === 'growl') { st(p, ['ttEE', '.EkEt', '.ckwt'], x + 2, y + 2); st(p, ['nncDct', 'ccccCC', 'mwmmwm', '.CCCC'], x, y + 4); }
  if (mood === 'bark') { p.rect(x, y + 2, 5, 6, null); st(p, ['nntt.', 'ccckt', 'ccckt', '.mmmc', '..ppm', '.cccc'], x, y + 2); }
}

// ------------------------------------------------------------ limbs
/** A leg two wide from (x, y) down to a paw at (fx, fy). */
const leg = (p: Pix, x: number, y: number, fx = x, fy = 18, far = false): void => {
  for (let j = y; j < fy; j++) p.rect(Math.round(x + ((fx - x) * (j - y)) / (fy - y)), j, 2, 1, far ? D : t);
  p.rect(fx, fy, 2, 1, far ? C : c);
};
const TRUNK = ['..TTTttttt...', '.tTttttttttt.', 'crtttttttttt.', 'cctttttttttdd', '..tttttt.tddd'];
type Tail = 'up' | 'wag' | 'level' | 'low';
const PLUME: Record<Tail, [string[], number, number]> = {
  up: [['..cc', '..tc', '..tt', '.tt.', 'tt..'], 18, -4],
  wag: [['.cc.', 'cct.', '.tt.', '.tt.', 'tt..'], 17, -4],
  level: [['..tcc', 'tttc.', 'tt...'], 18, -1],
  low: [['tt..', '.tt.', '.dt.', '..cc'], 18, 1],
};
interface Side { oy?: number; hx?: number; hy?: number; mood?: Mood; tail?: Tail; nose?: boolean; lag?: number }
function side(p: Pix, v: View, o: Side = {}): void {
  const oy = o.oy ?? 0, [rows, tx, ty] = PLUME[o.tail ?? 'up'], hx = o.hx ?? 1, hy = (o.hy ?? 7) + oy;
  st(p, rows, tx, 11 + oy + ty);
  st(p, TRUNK, 7, 11 + oy);
  head(p, v, hx, hy, o.mood, o.nose, o.lag);
  collar(p, hx + 6, hy + 7);
}
/** The band from throat to nape, and its tag. */
function collar(p: Pix, x: number, y: number): void {
  p.rect(x, y, 3, 1, r); p.rect(x + 2, y - 1, 2, 1, r); p.rect(x + 3, y - 2, 2, 1, r); p.px(x + 5, y - 3, R); p.px(x + 4, y - 3, R); p.px(x + 4, y - 1, R); p.px(x, y + 1, g);
}

// ------------------------------------------------------------ poses
type Paint = (p: Pix, v: View, f: number) => void;
const isSide = (v: View): boolean => v === 'left' || v === 'right';
const TAIL_FRONT: [string[], number, number][] = [[['c...', 'cc..', '.tt.', '..tt'], 4, 14], [['.c..', '.cc.', '..tt', '..tt'], 4, 13], [['..cc', '.tcc', 'tt..'], 16, 14]];
/** Chest and forelegs from the front; each paw's row, the tail's beat, and his weight on the shoulders. */
function front(p: Pix, oy: number, a = 18, b = 18, s = 0): void {
  const q = TAIL_FRONT[s]!; st(p, q[0], q[1], q[2] + oy);
  if (a < 17) { st(p, ['.rrrggrrR.', '.ttccccdd.', 'cttcCCCddC', 'cct....dCC'], 7, 15 + oy); return; } // in the air, forepaws reaching
  const paw = (x: number, y: number, col: string, foot: string): void => { p.rect(x, 16, 2, y - 16, col); p.rect(x, y - (y < 18 ? 1 : 0), 2, y < 18 ? 2 : 1, foot); };
  paw(8, a, t, c); paw(14, b, d, c);
  st(p, ['rrrggrrR', 'ttccccdd'], 8, 15 + oy); if (oy) st(p, ['ttccCCdd'], 8, 16);
}
/** Seen from behind the tail stands out beside his hip. (Over his back it looked like a trunk.) */
const TAIL_BACK: [string[], number, number][] = [[['..cc', '.tcc', '.tt.', 'tt..'], 16, 12], [['.cc.', 'tcc.', 'tt..', 'tt..'], 16, 12], [['cc..', 'cct.', '.tt.', '..tt'], 4, 12]];
function rear(p: Pix, oy: number, a = 18, b = 18, s = 0, hy = 7, mood: Mood = 'calm', lag = 0): void {
  const foot = (x: number, y: number, col: string): void => { p.rect(x, 16, 2, y - 15, col); p.rect(x, y, 2, 1, y < 18 ? D : C); };
  if (a > 16) { foot(8, a, t); foot(14, b, d); }
  st(p, ['.tTttdd.', 'tTtttddd', 'tttttddd'], 8, 14 + oy); if (oy) st(p, ['tttttddd'], 8, 16); if (a > 16) st(p, ['tt.DD.dd'], 8, 17); else st(p, ['ttttdddd', 'tt....dd', 'CC....CC'], 8, 14); // in the air: both pads
  head(p, 'up', 7, hy + oy, mood, false, lag);
  st(p, ['rrrrrR'], 9, hy + 8 + oy);
  const q = new Pix(W, H); st(q, TAIL_BACK[s]![0], TAIL_BACK[s]![1], TAIL_BACK[s]![2] + oy); lay(p, q, E);
}
const stand: Paint = (p, v, f) => {
  if (v === 'down') { front(p, 0, 18, 18, f); head(p, v, 7, 7); }
  else if (v === 'up') rear(p, 0, 18, 18, f);
  else { leg(p, 10, 15, 10, 18, true); leg(p, 16, 15, 16, 18, true); side(p, v, { tail: f ? 'wag' : 'up' }); leg(p, 8, 15); leg(p, 18, 15); }
};
/** Pixels he covers in one frame of a gait. A paw on the ground goes back by as much, so that it stays where it is. */
export const DOG_STEP = { trot: 3, run: 4.5 } as const;
type Paw = readonly [number, number];
// One foreleg and one hind leg through the round of a trot, x and y of the paw: four frames on the ground, four in the air.
const FORE: readonly Paw[] = [[5, 18], [8, 18], [10, 18], [13, 18], [12, 16], [10, 16], [7, 16], [5, 17]];
const HIND: readonly Paw[] = [[13, 18], [16, 18], [18, 18], [21, 18], [20, 16], [18, 16], [15, 16], [13, 17]];
const step = (p: Pix, far: boolean, fore: Paw, hind: Paw): void => { leg(p, far ? 9 : 8, 14, ...fore, far); leg(p, far ? 17 : 18, 14, ...hind, far); };
const trot: Paint = (p, v, f) => {
  // Diagonal pairs. He sinks as a pair comes down and rises over it; ear and tail follow a frame late.
  const oy = f % 4 < 2 ? 0 : -1, lag = f % 4 === 2 ? 1 : 0, s = f > 2 && f < 7 ? 1 : 0, o = (f + 4) % 8;
  if (isSide(v)) { step(p, true, FORE[o]!, HIND[f]!); side(p, v, { oy, tail: s ? 'wag' : 'up', lag }); step(p, false, FORE[f]!, HIND[o]!); return; }
  const a = f === 5 || f === 6 ? 17 : 18, b = f === 1 || f === 2 ? 17 : 18;
  if (v === 'down') { front(p, oy, a, b, s); head(p, v, 7, 7 + oy, 'calm', false, lag); } else rear(p, oy, a, b, s, 7, 'calm', lag);
};
// The run: hind legs come down under him, push, he flies, the forelegs catch him and are gone again.
const RUN: readonly { oy: number; hy: number; fore: Paw; hind: Paw; mood?: Mood }[] = [
  { oy: 0, hy: 8, fore: [12, 16], hind: [13, 18] },
  { oy: 0, hy: 7, fore: [8, 16], hind: [17, 18] },
  { oy: -1, hy: 7, fore: [3, 16], hind: [21, 18], mood: 'fly' },
  { oy: -2, hy: 7, fore: [2, 15], hind: [21, 16], mood: 'fly' },
  { oy: -2, hy: 7, fore: [2, 16], hind: [21, 15], mood: 'fly' },
  { oy: -1, hy: 8, fore: [4, 18], hind: [20, 16] },
  { oy: 0, hy: 8, fore: [8, 18], hind: [17, 16] },
  { oy: 0, hy: 8, fore: [12, 18], hind: [14, 16] },
];
const run: Paint = (p, v, f) => {
  const { oy, hy, fore, hind, mood = 'calm' } = RUN[f]!, air = f === 3 || f === 4;
  if (isSide(v)) {
    const off = ([x, y]: Paw, by: number): Paw => [Math.max(1, Math.min(21, x + by)), y];
    step(p, true, off(fore, 2), off(hind, -2)); side(p, v, { oy, hy, tail: 'level', mood }); step(p, false, fore, hind);
    return;
  }
  const y = air ? 16 : 18, s = f > 1 && f < 6 ? 1 : 0;
  if (v === 'down') { front(p, oy, y, y, s); head(p, v, 7, 7 + oy, mood, false, f === 5 ? 1 : 0); } else rear(p, oy, y, y, s, 7, mood, f === 5 ? 1 : 0);
};
const leap: Paint = (p, v) => run(p, v, 3);
/** Haunches on the ground, forelegs straight. */
function sitBody(p: Pix, v: View, s: number): void {
  if (v === 'down') {
    if (s === 2) st(p, ['..cc', '.tcc', 'ttt.'], 17, 16); // (out of the way of a paw held up)
    else st(p, s ? ['c...', 'cc..', '.tt.', '..tt'] : ['cc..', '.ttt'], 3, s ? 14 : 17);
    st(p, ['.rrrggrrR.', '.ttccccdd.', 'ttTccccddd', 'tttccCCddd', 'ccccKKcccC'], 7, 14);
  } else if (v === 'up') {
    st(p, ['..rrrrrR..', '..tTtttd..', '.tTttttdd.', 'tTttttttdd', 'tttttttddd', 'CCttttddCC'], 7, 13);
    st(p, s ? ['..cc', '.tcc', 'tt..'] : ['..cc', 'tttc'], 17, s ? 15 : 17);
  } else {
    st(p, s ? ['..cc', '..tc', 'ttt.'] : ['....', '..cc', 'tttc'], 18, 16);
    leg(p, 10, 14, 11, 18, true);
    st(p, ['.TTttt....', 'cTTttttt..', 'cttttttttt', 'cttdTTTttt', 'tt.DTTtttd', 'tt.Dttttdd', 'cc.ccccddd'], 8, 12);
  }
}
const sit: Paint = (p, v, s) => {
  sitBody(p, v, s);
  if (isSide(v)) { head(p, v, 2, 6); collar(p, 8, 13); } else { head(p, v, 7, 6); if (v === 'up') st(p, ['rrrrrR'], 9, 13); }
};
const lieBody = (p: Pix, flat = 0): void => {
  // His back behind him, the elbows out, both forepaws towards us.
  st(p, ['.....tttttt.....', '...tTTttttttd...', '..tTttttttttdd..', '.tTttttttttttdd.', 'tTttttttttttttdd', 'tttttttttttttddd', 'cctttt....dddddC', 'cccccc....cccccC'].slice(flat), 4, 11 + flat);
  p.rect(10, 17, 4, 1, r); p.rect(11, 17, 2, 1, g); p.rect(10, 18, 4, 1, D);
};
const lieBack = (p: Pix, hy: number, mood: Mood): void => {
  head(p, 'up', 7, hy, mood);
  const q = new Pix(W, H); st(q, ['...rrrrrR...', '..tTtttttd..', '.tTTttttttd.', 'tTTttttttddd', 'tTtttttttddd', 'ttttttttdddd'], 6, 13);
  lay(p, q); st(p, ['CCC'], 5, 18); st(p, ['CCC'], 16, 18); p.rect(8, 18, 8, 1, d);
};
const lie: Paint = (p, v, s) => {
  const mood: Mood = s ? 'shut' : 'calm';
  if (v === 'down') {
    lieBody(p);
    head(p, v, 7, 9, mood); p.rect(9, 17, 6, 1, r); p.rect(11, 17, 2, 1, g);
  } else if (v === 'up') {
    // Stretched out away from us: head low and far, the rump wide and near, both soles showing.
    lieBack(p, 7, s ? 'back' : 'calm');
    st(p, s ? ['..cc', '.tcc', 'tt..'] : ['..cc', 'tttc'], 18, s ? 15 : 17);
  } else {
    st(p, ['.cc', 'ttc', 'tt.'], 20, s ? 15 : 16);
    st(p, ['....TTtttt...', '.tTTTtttttt..', 'ttttttTTttttd', 'tttttTTtttttd', 'cccctTttttddd'], 9, 14);
    p.rect(14, 18, 5, 1, c); p.rect(13, 16, 1, 2, d);
    p.rect(2, 18, 8, 1, c); p.px(9, 18, C);
    head(p, v, 1, 10, mood); p.rect(10, 16, 2, 2, r); p.px(12, 15, r); p.px(12, 14, R); p.px(11, 15, r);
  }
};
const TAIL_UP = [['cc..', 'cct.', '.tt.', '.tt.', '.tt.'], ['..cc', '.tcc', '.tt.', '.tt.', '.tt.']];
const sniff: Paint = (p, v, s) => {
  if (v === 'down') {
    // Towards us: his head at the ground in front, both ears out, the hips small, high and in the shade behind it.
    st(p, ['.tTttdd.', 'tTtttddD', 'ttttdddD', 'tttdddDD', 'ddddddDD', 'ddddddDD', 'ddddddDD'], 9, 5);
    const u = new Pix(W, H); st(u, s ? ['..cc', '..ct', '.tt.', '.tt.', '.tt.'] : ['cc..', 'tc..', '.tt.', '.tt.', '.tt.'], 11, 1); lay(p, u);
    leg(p, 7, 14, 6, 18); leg(p, 15, 14, 16, 18, true);
    const q = new Pix(W, H), y = 9 + s;
    st(q, ['Tt...', 'tdt..', 'tddt.', '.tddt', '..ttt'], 5, y - 2);
    // (Tipped forward: more of the crown, eyes and nose lower.)
    st(q, ['..tTTttt..', '.tTTttttt.', 'tTttttttdd', 'tttttttttd', 'ttkttttktd', 'ttkttttkdd', '.tccccccd.', '..ccnncC..', '...cnnC...'].slice(0, 10 - s), 7, y);
    st(q, ['.eehe..', '.eeeee.', '..EeeeE', '...EeeE', '...EeE.', '....E..'], 14, y);
    lay(p, q); st(p, ['rrrrR'], 10, y - 1);
  } else if (v === 'up') {
    // Away from us: the rump near and high with the tail up; beyond it, low, his head, of which only the ears look out.
    const q = new Pix(W, H); paintHead(q, v, 7, 8 + s, 'calm', false, 0); lay(p, q);
    leg(p, 7, 14, 7, 18); leg(p, 15, 14, 15, 18); p.rect(7, 18, 2, 1, C); p.rect(15, 18, 2, 1, C);
    const b = new Pix(W, H);
    st(b, ['...TTttt..', '..TTttttt.', '.tTttttttd', '.tttttttdd', 'ttttttttdd', 'ttttttdddd', 'tttDDDDddd', 'tt......dd'], 7, 7); lay(p, b);
    p.rect(9, 14, 6, 1, D); p.rect(9, 15, 6, 1, d); 
    const u = new Pix(W, H); st(u, TAIL_UP[s]!, 10, 3); lay(p, u, d);
  } else {
    leg(p, 10, 14, 11, 18, true); leg(p, 16, 14, 15, 18, true);
    st(p, PLUME[s ? 'wag' : 'up'][0], 18, 5);
    st(p, ['......TTttt..', '...TTTttttttt', '.tTttttttttt.', 'tttttttttttdd', 'ccttttttttddd', '.cc.....dddd.'], 7, 9);
    leg(p, 9, 15, 9, 18); head(p, v, 1, 11, 'calm', true); p.rect(10, 10, 1, 2, r); p.rect(11, 12, 1, 3, r); p.px(11, 15, R); leg(p, 18, 14);
    if (s) p.px(1, 17, c);
  }
};
/** The hair along his spine stands up: a dark saddle with an uneven edge. Beat 1 is one pixel off, so that he trembles. */
const growl: Paint = (p, v, s) => {
  if (v === 'down') {
    // Forelegs wide, the head before the chest, both ears flat to the sides.
    leg(p, 7, 14, 6, 18); leg(p, 15, 14, 16, 18);
    st(p, ['rrrggrrR', '.ccccCC.'], 8, 16);
    head(p, v, 7, 7 + s, 'growl'); st(p, ['rrrggrrR'], 8, 16);
  } else if (v === 'up') {
    // The same from behind: the hair stands up from his collar down over his back.
    const z = s ? 1 : 0;
    head(p, v, 7, 6 + z, 'growl');
    const b = new Pix(W, H);
    leg(b, 7, 14, 6, 18); leg(b, 15, 14, 16, 18, true); b.rect(6, 18, 2, 1, C); b.rect(16, 18, 2, 1, C);
    st(b, ['..rrrrrR..', '.teeeeEdd.', s ? 'tTeeeeEddd' : 'tTeeeEeEdd', s ? 'tTteeeEddd' : 'tTeeeeEddd', 'ttttEEdddd'], 7, 12);
    lay(p, b); if (z) st(p, ['..rrrrrR..'], 7, 12);
    const q = new Pix(W, H); st(q, ['..cc', '.tcc', 'tt..'], 17, 12 + z); lay(p, q, E);
  } else {
    leg(p, 10, 14, 10, 18, true); leg(p, 16, 14, 15, 18, true);
    side(p, v, { hx: 1, hy: 9, mood: 'growl', tail: 'level' });
    st(p, s ? ['....eeee.', '.eeeEeeEe'] : ['..eeee...', 'eeeEeeEee'], 10, 10);
    leg(p, 7, 15, 6, 18); leg(p, 18, 14, 19, 18);
  }
};
const bark: Paint = (p, v, s) => {
  const m: Mood = s ? 'bark' : 'calm';
  if (v === 'down') { front(p, 0, 18, 18, s); head(p, v, 7, 7 - s, m); }
  else if (v === 'up') rear(p, 0, 18, 18, s, 7 - s, s ? 'fly' : 'calm');
  else { leg(p, 10, 15, 10, 18, true); leg(p, 16, 15, 16, 18, true); side(p, v, { hx: s ? 1 : 1, hy: 7 - s, mood: m, tail: s ? 'wag' : 'up' }); leg(p, 8, 15, 8 - s, 18); leg(p, 18, 15); }
};

/** Glad: standing, the tail going the whole way from side to side. */
const wag: Paint = (p, v, s) => {
  if (v === 'down') { front(p, 0, 18, 18, s ? 2 : 1); head(p, v, 7, 7); }
  else if (v === 'up') rear(p, 0, 18, 18, s ? 2 : 1);
  else { leg(p, 10, 15, 10, 18, true); leg(p, 16, 15, 16, 18, true); side(p, v, { tail: s ? 'level' : 'up' }); leg(p, 8, 15); leg(p, 18, 15); }
};
/** Feet planted, head and ears thrown from side to side. */
const shake: Paint = (p, v, s) => {
  const k = s ? 1 : -1;
  if (v === 'down') { front(p, 0, 18, 18, s ? 2 : 1); head(p, v, 7 + k, 7, 'fly'); }
  else if (v === 'up') { rear(p, 0, 18, 18, s ? 2 : 1, 7, 'fly'); }
  else { leg(p, 10, 15, 10, 18, true); leg(p, 16, 15, 16, 18, true); side(p, v, { hx: 2 + k, tail: s ? 'wag' : 'level', mood: s ? 'fly' : 'back' }); leg(p, 8, 15, 7, 18); leg(p, 18, 15, 19, 18); }
};
/** Afraid: pressed to the ground, ears flat, the tail gone. */
const low: Paint = (p, v, s) => {
  if (v === 'down') { lieBody(p, 5); head(p, v, 7, 10 + s, 'sad'); p.rect(0, 19, W, 1, null); }
  else if (v === 'up') { lieBack(p, 7 + s, 'sad'); p.rect(12, 16, 1, 3, D); p.rect(11, 16, 1, 3, d); }
  else {
    leg(p, 10, 16, 9, 18, true); leg(p, 16, 16, 15, 18, true);
    st(p, ['...tTTttttt..', '.tTTttttttttt', 'tttttttttttdd', 'cctttttttdddd'], 7, 13); st(p, ['dd', 'cd'], 16, 17);
    head(p, v, 1, 10 + s, 'sad'); collar(p, 7, 17); leg(p, 8, 16, 6, 18); leg(p, 18, 16, 18, 18);
  }
};
/** Flat on his side, legs out, eyes shut. */
const still: Paint = (p, v) => {
  st(p, ['tt..', '.ttc', '..cc'], 19, 15);
  st(p, ['...TTttttt...', '.tTTttttttt..', 'tTTttttttttd.', 'tttttttttttdd', 'ttttttttttddd', 'cccccccctttdd', 'CCCCCCCCddddd'], 8, 12);
  // The near legs lie before his belly, one from the shoulder and one from the hip.
  const l = new Pix(W, H); st(l, ['tt...', 'ttt..', '.tttc', '...cc'], 12, 15); st(l, ['tt..', 'ttt.', '.ttc', '..cc'], 18, 15); lay(p, l);
  const near = v === 'right' ? 'right' : 'left', x = near === 'left' ? 12 : 11;
  head(p, near, 1, 11, 'shut'); p.px(x, 13, R); p.rect(x, 14, 1, 2, r); p.rect(x - 1, 16, 2, 1, r); p.rect(x - 2, 17, 2, 1, r); p.rect(0, 19, W, 1, null);
};
/** Sitting up, one paw held out. */
const paw: Paint = (p, v, s) => {
  sit(p, v, v === 'down' ? 2 : s);
  if (v === 'down') { p.rect(7, 17, 4, 2, null); st(p, ['.ttt', 'ttcc'], 7, 17); st(p, ['cc..', 'pct.', 'cctt', '..tt'], 3, 12 - s); }
  else if (v === 'up') { st(p, ['cc.', 'cct', '.tt'], 4, 13 - s); }
  else { p.rect(7, 16, 3, 3, null); st(p, ['..tt', 'cttt', 'cct.', 'p...'], 4, 14 - s); }
};
/** Sitting, the head bent over a paw he has never seen before: first the one, then the other. */
const paws: Paint = (p, v, s) => {
  sitBody(p, v, 0);
  if (isSide(v)) {
    head(p, v, 2, 8, 'shut'); collar(p, 8, 15);
    if (s) { p.rect(8, 16, 2, 2, null); st(p, ['cctt', 'cct.'], 5, 16); } else { p.rect(7, 18, 3, 1, null); st(p, ['ccct'], 5, 18); }
  } else if (v === 'down') {
    head(p, v, 7, 8, 'shut'); st(p, ['rrggrR'], 9, 16);
    st(p, s ? ['ttcc', 'ttpc'] : ['cctt', 'cptt'], s ? 13 : 7, 17); p.rect(s ? 7 : 13, 17, 4, 1, s ? t : d); p.rect(s ? 7 : 13, 18, 4, 1, c);
  } else {
    head(p, v, 7, 8, 'back'); st(p, ['rrrrrR'], 9, 15); st(p, s ? ['.dd', '.dC'] : ['tt.', 'Ct.'], s ? 16 : 5, 15);
  }
};
/** A head of the other side than the body has: he looks round. */
const lookRound = (p: Pix, v: View, x: number, y: number, mood: Mood): void => {
  const q = new Pix(W, H); paintHead(q, v, W - x - 11, y, mood, false, 0); q.mirror(); lay(p, q);
};
/** Sitting, the face turned from whoever he is talking to, ears down. Beat 1: he glances at the ground. */
const away: Paint = (p, v, s) => {
  sitBody(p, v, 0);
  if (isSide(v)) { lookRound(p, v === 'left' ? 'right' : 'left', 7, 6 + s, 'back'); st(p, ['rrrrR'], 9, 14 + s); }
  else { head(p, 'left', 5, 6 + s, 'back'); st(p, ['rrrrrR'], 9, 14 + s); }
};
/** Nose in the hole and rump up; the forepaws take turns. */
const dig: Paint = (p, v, s) => {
  if (isSide(v)) {
    leg(p, 16, 14, 15, 18, true); if (s) leg(p, 9, 14, 2, 18, true); else leg(p, 10, 14, 11, 17, true);
    st(p, PLUME[s ? 'wag' : 'up'][0], 18, 5);
    st(p, ['......TTttt..', '...TTTttttttt', '.tTttttttttt.', 'tttttttttttdd', 'ccttttttttddd', '.cc.....dddd.'], 7, 9);
    head(p, v, 1, 10 + s, 'calm', true); p.rect(10, 10, 1, 2, r); p.rect(11, 12, 1, 3, r); p.px(11, 15, R); leg(p, 18, 14);
    if (s) leg(p, 9, 15, 11, 17); else leg(p, 9, 15, 3, 18);
    return;
  }
  sniff(p, v, v === 'up' ? s : 0); // (from behind his body hides the paws)
  if (v === 'down') st(p, ['tt', 'cc'], s ? 2 : 11, 17);
};
/** Falling over his own legs: chin on the ground and rump in the air; then on his back, four paws up. */
const tumble: Paint = (p, view, s) => {
  const v = view === 'right' ? 'right' : 'left';
  if (s === 0) {
    leg(p, 16, 12, 15, 18, true); p.rect(2, 18, 4, 1, C);
    st(p, PLUME.up[0], 18, 3);
    st(p, ['......TTttt..', '....TTttttttt', '...Tttttttttt', '..Tttttttttdd', '.ttttttttdddd', 'tttttttt.dddd', 'ttttttt..ddd.', 'tttttt...dd..', 'ccc..........'], 7, 7);
    leg(p, 18, 13); head(p, v, 1, 11, 'back'); p.rect(11, 15, 1, 3, r); p.rect(5, 18, 6, 1, c); return;
  }
  // On his back: the head turned over with the rest, chin up, the ear spread on the ground; forelegs folded, hind legs out.
  p.rect(14, 10, 2, 3, D); p.rect(20, 10, 2, 3, D);
  st(p, ['...cccccccc..', '.cccccccccCt.', 'tccccccccCCtt', 'ttttttttttttd', 'ttttttttttttd', '.tttttttttdd.', '..ddddddddd..'], 9, 12);
  st(p, ['cct.', 'cctt', '..tt', '..tt'], 11, 8); st(p, ['.tcc', '.tcc', 'ttt.', 'tt..'], 17, 8);
  st(p, ['tt.', '.tt', '.cc'], 20, 16);
  const q = new Pix(W, H);
  st(q, v === 'left' ? ['.eeehe.', 'EeeeeeE', '.EEEEE.'] : ['.tttt.', 'tddddt', '.tttt.'], v === 'left' ? 5 : 6, 16);
  st(q, ['.cccCttd...', 'cccccttttd.', 'cccccttttdd', 'nncktttttdd', '..tkttttttd', '..tttttttd.', '..dtttttdd.', '...ddddd...'], 1, 9);
  lay(p, q); p.rect(12, 13, 1, 4, r); p.px(12, 16, R); p.rect(0, 19, W, 1, null);
};
/** Water up to his chest. */
const WATER_ROW = 15;
const swim: Paint = (p, v) => {
  if (isSide(v)) side(p, v, { tail: 'level' }); else if (v === 'down') { st(p, ['.ttttttt.'], 8, 14); head(p, v, 7, 7); } else rear(p, 0);
};
export const DOG_FOAM = ['#f2fbf6', '#abdcd8'] as const;
const foam = (p: Pix, v: View, f: number): void => {
  p.rect(0, WATER_ROW, W, H - WATER_ROW, null);
  const [x0, x1] = isSide(v) ? [4, 20] : [6, 18];
  for (let x = x0 - 2; x < x1 + 2; x++) if ((x + f) % 4 !== 0) p.px(x, WATER_ROW, x < x0 || x >= x1 ? DOG_FOAM[1] : DOG_FOAM[0]);
  for (let x = x0 - 3; x < x1 + 3; x++) if ((x + f * 2) % 5 < 3) p.px(x, WATER_ROW + (x < x0 || x >= x1 ? 0 : 1), DOG_FOAM[1]);
  // The bow wave goes before him.
  if (v === 'left') p.px(f, WATER_ROW - 1, DOG_FOAM[0]); if (v === 'right') p.px(W - 1 - f, WATER_ROW - 1, DOG_FOAM[0]);
};

// ------------------------------------------------------------ with something of the story
/** What he can have in his mouth or under his paw, and its colors. (Finn's blanket: `obj:blanket`; the ball and the rope: mainthings.ts) */
export const DOG_HOLDS = {
  fold: ['#5a7fb5', '#8fb0dc', '#46658f', '#e6d5a1', '#1f2a44'],
  rope: ['#3f9c7c', '#9ce6c4', '#256350', '#16302c'], // (green, like the nets: no color of his fur)
  ball: ['#3f78dc', '#9cc4ff', '#24489c', '#f4efd0'],
} as const;
const [wool, woolHi, woolLo, woolLine] = DOG_HOLDS.fold, [cord, cordHi, cordLo] = DOG_HOLDS.rope, [blue, blueHi, blueLo, band] = DOG_HOLDS.ball;
const HELD = { ...DOG_PAL, b: wool, B: woolHi, l: woolLo, y: woolLine, o: cord, O: cordHi, q: cordLo, u: blue, U: blueHi, v: blueLo, f: band };
const held = (p: Pix, rows: string[], x: number, y: number): void => p.stamp(rows, HELD, x, y);
/** His legs shake and will not carry him: knees together, then apart; tail between them, ears down. The head stays where it is. */
const tremble: Paint = (p, v, s) => {
  if (v === 'down') { leg(p, 8, 15, s ? 9 : 7, 18); leg(p, 14, 15, s ? 13 : 15, 18, true); st(p, ['rrrggrrR', 'ttccccdd'], 8, 15); head(p, v, 7, 8, 'sad'); }
  else if (v === 'up') {
    leg(p, 8, 15, s ? 9 : 7, 18); leg(p, 14, 15, s ? 13 : 15, 18, true);
    st(p, ['.tTttdd.', 'tTtttddd', 'ttttdddd'], 8, 14); head(p, v, 7, 8, 'sad'); st(p, ['rrrrrR'], 9, 15); st(p, ['EE', 'ED', 'cC'], 11, 16);
  } else {
    leg(p, 10, 15, s ? 9 : 11, 18, true); leg(p, 16, 15, s ? 15 : 17, 18, true);
    st(p, ['.ttTTTttt...', 'tTTttttttttt', 'crttttttttttd', 'ccttttttttddd', '..ttttt..tddd'], 7, 11); st(p, ['dd', 'Dd', 'cD', '.c'], 15, 14); // (tail between his legs)
    head(p, v, 1, 8, 'sad'); collar(p, 7, 15);
    leg(p, 8, 15, s ? 9 : 7, 18); leg(p, 18, 15, s ? 19 : 17, 18);
  }
};
/** Sitting close to somebody, his chin laid on a knee. Beat 1: he shuts his eyes. */
const chin: Paint = (p, v, s) => {
  sitBody(p, v, 0);
  if (isSide(v)) { st(p, ['.tTTt', 'tttTt', 'ccttt', '.cttt'], 6, 10); head(p, v, 1, 7, s ? 'shut' : 'back'); collar(p, 7, 14); }
  else if (v === 'down') { head(p, v, 7, 8, s ? 'shut' : 'back'); st(p, ['rrggrR'], 9, 16); }
  else { head(p, v, 7, 5, 'back'); st(p, ['tttddd', 'rrrrrR'], 9, 12); }
};
/** A corner of the blanket in his teeth, the other paw holding the rest down. Beat 1: the corner comes up and across. */
const fold: Paint = (p, v, s) => {
  if (isSide(v)) {
    leg(p, 16, 14, 15, 18, true); leg(p, 10, 14, 10, 18, true);
    st(p, PLUME[s ? 'wag' : 'up'][0], 18, 5);
    st(p, ['......TTttt..', '...TTTttttttt', '.tTttttttttt.', 'tttttttttttdd', 'ccttttttttddd', '.cc.....dddd.'], 7, 9);
    held(p, ['BBBBBBByB.', 'bbbbbbbybl', 'yyyyyyyyyy'], 0, 16);
    if (s) held(p, ['...y', '..bB', '.bBb', 'bBbl', 'Bbbl'], 0, 13);
    head(p, v, 2, s ? 7 : 9, 'calm', true); p.rect(11, s ? 7 : 9, 1, 3, r); p.rect(12, s ? 10 : 12, 1, 2, r); leg(p, 18, 14);
    leg(p, 9, 15, 7, 17); if (s) held(p, ['yB'], 3, 14); else held(p, ['yBB'], 2, 16);
  } else if (v === 'down') {
    sniff(p, v, 0); held(p, s ? ['....yBy....', '..bbBBBbl..', 'BBBbbbbbBBl', 'yyyyyyyyyyy'] : ['BBBBByBBBBB', 'bbbbbybbbbl', 'yyyyyyyyyyy'], 6, s ? 15 : 16); st(p, ['tt', 'cc'], s ? 6 : 15, 16); st(p, ['cc'], 7, 18);
  } else { sniff(p, v, s); held(p, ['B', 'b', 'y'], 4, 13); held(p, ['Bb', 'by'], 18, 12 + s); }
};
/** The rope across his mouth: a hank of it hangs before his chest, the long end runs between his legs and away behind him. */
const trail = (p: Pix, v: View, s: number): void => { if (isSide(v)) for (let x = 8; x < 24; x++) { p.px(x, 18 - ((x + s * 2) % 8 < 3 ? 1 : 0), x % 4 ? cord : cordHi); } };
const withRope = (p: Pix, v: View, dy: number): void => {
  const q = new Pix(W, H);
  if (isSide(v)) held(q, ['.OOo', 'OoOq', 'OqOq', 'OqOq', 'oqoq', '.oq.'], 0, 12 + dy);
  else if (v === 'down') held(q, ['OOoooo', 'O....q', 'o....q', '.oooq.'], 9, 14 + dy);
  else { held(q, ['Oo', 'oq', 'oq'], 6, 14 + dy); held(q, ['Oo', '.o', 'oq'], 16, 14 + dy); }
  lay(p, q, cordLo);
};
const rope: Paint = (p, v, s) => { trail(p, v, 0); stand(p, v, s); withRope(p, v, 0); };
const ropetrot: Paint = (p, v, f) => { trail(p, v, f >> 1); trot(p, v, f); withRope(p, v, f % 4 < 2 ? 0 : -1); };
/** Leaning back with all he has, the rope tight. It leaves the picture at the left edge (right, when he faces right) on row 12. */
const tug: Paint = (p, v, s) => {
  if (isSide(v)) {
    leg(p, 12, 15, 7, 18, true); leg(p, 18, 15, 20, 18, true);
    st(p, PLUME.level[0], 18, 13);
    st(p, ['..TTttt......', '.tTTttttt....', 'crttttttttt..', 'cctttttttttt.', '..tttttttttdd', '.....tttttddd', '.......cccddd'], 8 + s, 11); if (s) p.rect(21, 11, 3, 8, null);
    head(p, v, 3 + s, 6, 'growl'); collar(p, 9 + s, 13);
    leg(p, 10, 15, 4, 18);
    p.rect(0, 11, 3 + s, 1, cordLo); p.rect(0, 14, 3 + s, 1, cordLo); for (let x = 0; x < 6 + s; x++) { p.px(x, 12, x % 3 ? cordHi : cord); p.px(x, 13, x % 3 === 1 ? cordLo : cord); }
  } else if (v === 'down') { growl(p, v, s); const q = new Pix(W, H); held(q, ['OoOoOo', '..Oq..', '..Oq..', '..Oq..', '..Oq..'], 9, 14 + s); lay(p, q, cordLo); }
  else { for (let y = 0; y < 8; y++) p.rect(11, y, 2, 1, y % 3 ? cord : cordHi); growl(p, v, s); }
};
/** The ball in his mouth: too big for him, so he holds his head high. */
const withBall = (p: Pix, v: View, dy: number): void => {
  const B = ['.UUu.', 'UUuuv', 'fffff', 'uuuvv', '.uvv.'];
  if (isSide(v)) { const q = new Pix(W, H); q.stamp(B, HELD, 0, 11 + dy); lay(p, q, k); }
  else if (v === 'down') { const q = new Pix(W, H); q.stamp(B, HELD, 10, 13 + dy); lay(p, q, k); }
};
const ball: Paint = (p, v, s) => { wag(p, v, s); withBall(p, v, 0); };
const balltrot: Paint = (p, v, f) => { trot(p, v, f); withBall(p, v, f % 4 < 2 ? 0 : -1); };
/** Asleep, rolled up small, his back against what lies behind him: the hat (facing left the hat lies 15 px to the right of him, facing right 15 px to the left). */
const nap: Paint = (p, v, s) => {
  const side2 = v === 'right' ? 'right' : 'left';
  if (v === 'up') { lieBack(p, 8, 'back'); st(p, ['cctt.', '.cttt'], 14, 16 + (s ? 0 : 1)); return; }
  const b = s ? 0 : 1;
  const q = new Pix(W, H);
  st(q, ['......tttttt....', '...tTTTTttttt...', '..tTTtttttttttd.', '.tTtttttttttttdd', 'tTttttttttTTttdd', 'ttttttttttTttddd', 'tttttttttttttddd', '.ttttttttttttdd.', '..dddddddddddd..'].slice(0, 9 - b), 6, 10 + b);
  lay(p, q);
  // thigh, and the tail that comes round to his nose
  st(p, ['dTTTt.', 'dTtttd', 'dttttd', '.ddddd'], 15, 14);
  st(p, ['...........tt', 'cccctttttttt.', '.ccccctttt...'], 9, 16);
  head(p, side2, 1, 11, 'shut'); p.rect(12, 15, 1, 2, r); p.px(12, 14, R);
};
/** By the door: flat out, chin on the floor between his paws, eyes open. Beat 1: he looks up. */
const wait: Paint = (p, v, s) => {
  if (v === 'down') {
    lieBody(p); p.rect(10, 17, 4, 2, null); head(p, v, 7, 11, 'back'); st(p, ['cc', 'cc'], 5, 17); st(p, ['cC', 'cC'], 17, 17);
    if (s) for (const x of [9, 14]) { p.px(x, 14, k); p.px(x, 15, k); p.px(x, 13, D); }
  } else if (v === 'up') { lieBack(p, 8, 'back'); st(p, ['.....', 'tttcc'], 18, 17); }
  else {
    st(p, ['ttcc', '.ttc'], 19, 17);
    st(p, ['....TTtttt...', '.tTTTtttttt..', 'ttttttTTttttd', 'tttttTTtttttd', 'cccctTttttddd'], 9, 14);
    p.rect(14, 18, 5, 1, c); p.rect(13, 16, 1, 2, d); p.rect(6, 18, 5, 1, c); p.px(10, 18, C);
    head(p, v, 1, 11, 'back'); collar(p, 8, 17); if (s) p.px(4, 13, D);
  }
};

// ------------------------------------------------------------ half way, so that no pose jumps into another
const sitting: Paint = (p, v) => {
  if (isSide(v)) {
    leg(p, 10, 14, 10, 18, true); leg(p, 16, 15, 14, 18, true);
    st(p, ['..cc', '.ttc', 'tt..'], 18, 13);
    st(p, ['.TTtt......', 'cTTttttt...', 'ctttttttttt', 'ctttttTTttt', 'tttttTTtttd', '.....Tttdd.', '.....ccc...'], 8, 12);
    leg(p, 8, 15); head(p, v, 2, 7); collar(p, 8, 14); return;
  }
  sitBody(p, v, 0); head(p, v, 7, 7); if (v === 'up') st(p, ['rrrrrR'], 9, 14);
};
const lying: Paint = (p, v) => {
  if (isSide(v)) {
    leg(p, 10, 16, 8, 18, true); leg(p, 16, 16, 14, 18, true);
    st(p, ['..cc', '.ttc', 'tt..'], 19, 12);
    st(p, TRUNK, 7, 13); head(p, v, 1, 9); collar(p, 7, 16); leg(p, 8, 16, 5, 18); leg(p, 18, 16, 17, 18);
  } else if (v === 'down') { lieBody(p); head(p, v, 7, 8); st(p, ['rrggrR'], 9, 16); }
  else { lieBack(p, 7, 'calm'); st(p, ['..cc', '.tcc', 'tt..'], 18, 15); }
};
const bow: Paint = (p, v) => {
  if (isSide(v)) { leg(p, 10, 15, 11, 18, true); leg(p, 16, 15, 15, 18, true); side(p, v, { hy: 9 }); leg(p, 8, 15); leg(p, 18, 15); }
  else if (v === 'down') { front(p, 0); head(p, v, 7, 9); st(p, ['rrggrR'], 9, 17); }
  else rear(p, 0, 18, 18, 0, 8);
};

// ------------------------------------------------------------ the sheets
const VIEWS: View[] = ['down', 'up', 'left', 'right'];
const sheet = (per: number, paint: Paint, half = 8, after?: Paint): SpriteDef => ({ w: W, h: H, frames: per * 4, paint: (p, fr) => {
  const v = VIEWS[Math.floor(fr / per) % 4]!;
  paint(p, v, fr % per);
  if (v === 'right') p.mirror();
  rim(p);
  if (after) after(p, v, fr % per); else groundShadow(p, 12, isSide(v) ? half : 6);
} });
const SHEETS: Record<string, SpriteDef> = {
  stand: sheet(2, stand), trot: sheet(8, trot), run: sheet(8, run), leap: sheet(1, leap, 0, () => undefined), sit: sheet(2, sit), lie: sheet(2, lie, 9), wag: sheet(2, wag), shake: sheet(2, shake),
  sniff: sheet(2, sniff), dig: sheet(2, dig), growl: sheet(2, growl), bark: sheet(2, bark), low: sheet(2, low), still: sheet(2, still, 9), tumble: sheet(2, tumble, 9),
  paw: sheet(2, paw), paws: sheet(2, paws), away: sheet(2, away), swim: sheet(2, swim, 0, foam),
  tremble: sheet(2, tremble), chin: sheet(2, chin), fold: sheet(2, fold), rope: sheet(2, rope), ropetrot: sheet(8, ropetrot), tug: sheet(2, tug), nap: sheet(2, nap, 9), wait: sheet(2, wait, 9), ball: sheet(2, ball), balltrot: sheet(8, balltrot),
  sitting: sheet(1, sitting), lying: sheet(1, lying), bow: sheet(1, bow),
};
export function registerDog(reg: Record<string, SpriteDef>): void {
  for (const [id, s] of Object.entries(SHEETS)) reg[`dog:${id}`] = s;
  reg.dog = { w: W, h: H, frames: 9, paint: (p, f) => (f === 8 ? SHEETS.sit!.paint(p, 0) : f % 2 ? SHEETS.trot!.paint(p, (f >> 1) * 8 + 2) : SHEETS.stand!.paint(p, f)) };
}
