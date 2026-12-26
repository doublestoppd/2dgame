// The Veil's people and their children, about forty pixels tall, from a few joints: tall narrow heads, cropped dark
// hair, lit eyes and a lit mark on the brow, mended clothes. Every picture that needs one uses these.

import { INK, mix, RAMPS, type Ramp, type Sheet } from './kit';

export const V_SKIN: Ramp = RAMPS.violetSkin;
export const V_LIT = '#7be8e8';
type P2 = readonly [number, number];

export interface Pose {
  hip: P2; neck: P2;
  /** Knee and foot, elbow and hand: the far one first. */
  legs: readonly [readonly [number, number, number, number], readonly [number, number, number, number]];
  arms: readonly [readonly [number, number, number, number], readonly [number, number, number, number]];
  /** The hem of the tunic: how far it is blown back, and how wide it hangs. */
  sway?: number; wide?: number;
  /** Turns the head: pixels the crown stands forward (+) or back (-) of the neck. Looking down is +. */
  nod?: number;
  eye?: 'open' | 'shut' | 'down' | 'wide' | 'glad';
  mouth?: 'flat' | 'smile' | 'o';
}
export interface Dress { cloth: Ramp; patch?: string; belt?: string; hair?: string; skin?: Ramp; lit?: string; grey?: string; /** One of our own: dark eyes, no mark. */ human?: true; /** Dark to light. */ beard?: Ramp; /** A round cap, and how large it is for the head. */ cap?: Ramp; capK?: number; /** Another nose and jaw: 1 long nose, small chin; 2 short nose, square jaw. */ face?: 1 | 2; /** Heavy lids. */ heavy?: true }

// -------------------------------------------------------------- heads
// Placed by hand, pixel by pixel, in two sizes. h hair, H its light, s S skin and its light, d its shade, e the ear.
const HEAD_L = [
  '....hhhhh.....',
  '..hhHHHhhhh...',
  '.hhHHHhhhhhh..',
  'hhhHhhhhhhhhh.',
  'hhhhhhhhhhsSS.',
  'hhhhhhhhsssSS.',
  'hhhhhhhssssSS.',
  'hhhhhhsssssss.',
  'hhheehsssssss.',
  'hhheesssssssS.',
  'hhheessssssssS',
  '.hhddssssssssS',
  '.hhdsssssssss.',
  '..hddssssssss.',
  '...dddsssssss.',
  '....dddddsss..',
];
const LOW_L: Record<1 | 2, readonly string[]> = {
  1: ['hhheesssssssS.', 'hhheesssssssSSS', '.hhddsssssssssS', '.hhdsssssssss..', '..hddssssssss..', '...dddssssss..', '....dddddss...'],
  2: ['hhheesssssssS.', 'hhheessssssssS', '.hhddsssssss..', '.hhdssssssss..', '..hddssssssss.', '...dddsssssssS', '....ddddsssss.'],
};
const HEAD_M = [
  '...hhhhh...',
  '.hhHHhhhh..',
  'hhHHhhhhhh.',
  'hhhhhhhhSS.',
  'hhhhhhssSS.',
  'hhhhhsssss.',
  'hheehsssss.',
  'hheessssssS',
  '.hddssssss.',
  '.hhdssssss.',
  '..dddsssss.',
  '...ddddss..',
];
const CAP_L = ['....ccccc.....', '..kccccCCcc...', '.kkcccccCCcc..', 'kkkccccccCccc.', 'kkkcccccccccc.', 'bbbbbbbbbbbbbb'];
const CAP_M = ['...cccc....', '.kccccCCc..', 'kkcccccCcc.', 'kkccccccccc', 'bbbbbbbbbbb'];

/**
 * A head from the side, looking right, its neck at (x, y). Fourteen pixels wide from about k = 0.84, eleven below.
 * `nod` leans it forward (+) or back (-): rows and columns slip by whole pixels, the features stay as drawn.
 */
export function headSide(p: Sheet, x: number, y: number, k: number, nod: number, d: Dress, eye: Pose['eye'] = 'open', mouth: Pose['mouth'] = 'flat'): void {
  const sk = d.skin ?? V_SKIN, hr = d.hair ?? INK, big = k >= 0.84;
  const rows = big ? (d.face ? [...HEAD_L.slice(0, 9), ...LOW_L[d.face]] : HEAD_L) : HEAD_M, hgt = rows.length, mid = big ? 6 : 5;
  const x0 = Math.round(x) - mid, y0 = Math.round(y) - hgt;
  const lean = Math.max(-6, Math.min(6, nod)) * 0.045;
  const at = (c: number, r: number): [number, number] => [x0 + c + Math.round((hgt - r) * lean), y0 + r + Math.round((c - mid) * lean)];
  const put = (map: readonly string[], c0: number, r0: number, pal: Record<string, string>): void => {
    // Every place is looked up from where it lands, so that a leaning head has no holes.
    for (let v = -5; v < map.length + 5; v++) for (let u = -5; u < map[0]!.length + 5; u++) {
      const X = x0 + c0 + u, Y = y0 + r0 + v;
      let c = u, r = v;
      for (let n = 0; n < 3; n++) { r = v - Math.round((c0 + c - mid) * lean); c = u - Math.round((hgt - r0 - r) * lean); }
      const o = map[r]?.[c]; if (o && pal[o]) p.px(X, Y, pal[o]!);
    }
  };
  const dot = (c: number, r: number, col: string): void => { const [a, b] = at(c, r); p.px(a, b, col); };
  // The neck, then the head over it.
  p.rect(x0 + mid - 2, y0 + hgt - 2, big ? 6 : 4, 4, sk[1]!); p.rect(x0 + mid - 2, y0 + hgt - 2, 2, 4, sk[0]!);
  put(rows, 0, 0, { h: hr, H: mix(hr, sk[1]!, 0.4), s: sk[2]!, S: sk[3]!, d: sk[1]!, e: sk[2]!, ...(d.grey ? { H: d.grey } : {}) });
  dot(4, big ? 9 : 7, sk[1]!);
  // The features: [column, row] of the front of the eye.
  const [ec, er] = big ? [10, 9] : [7, 6], lash = d.human ? INK : mix(sk[0]!, INK, 0.75);
  const iris = d.human ? INK : '#2f8a98', wet = d.human ? '#fff8e0' : '#c8fbff', low = d.human ? INK : d.lit ?? V_LIT;
  // (The features move together, so that no lean ever pulls an eye apart.)
  const [ex, ey] = at(ec, er), eyeDot = (c: number, r: number, col: string): void => p.px(ex + c - ec, ey + r - er, col);
  const bar = (c: number, r: number, n: number, col: string): void => { for (let i = 0; i < n; i++) eyeDot(c + i, r, col); };
  const brow = eye === 'wide' ? er - 4 : er - 3;
  bar(ec - 2, er + 2 + (big ? 1 : 0), 2, mix(sk[2]!, '#d0607a', 0.24));
  if ((big && d.human) || eye === 'wide') bar(ec - 1, brow, 3, mix(sk[1]!, hr, 0.7));
  if (eye === 'shut' || eye === 'down') { bar(ec - 2, er, 3, sk[1]!); bar(ec - 1, er + 1, 3, lash); eyeDot(ec - 2, er, lash); if (eye === 'down') { eyeDot(ec, er + 2, low); eyeDot(ec - 1, er + 2, iris); } }
  else if (eye === 'glad') { bar(ec - 1, er, 2, lash); eyeDot(ec - 2, er + 1, lash); eyeDot(ec + 1, er + 1, lash); }
  else {
    const up = eye === 'wide' ? 1 : 0;
    if (d.human) { for (let r = -up - 1; r < 2; r++) if (big || r > -1 - up) bar(ec - 1, er + r, 2, INK); eyeDot(ec, er - up - (big ? 1 : 0), wet); }
    else {
    bar(ec - 2, er - 1 - up, 4, lash);
    for (let r = -up; r < 2; r++) { eyeDot(ec - 1, er + r, iris); eyeDot(ec, er + r, r === 1 ? low : iris); }
    eyeDot(ec, er - up, wet);
    if (d.heavy && !up) { bar(ec - 2, er - 1, 4, sk[1]!); bar(ec - 1, er, 3, lash); }
    }
  }
  const [mc, mr] = big ? [10, 13] : [7, 9];
  if (mouth === 'o') { bar(mc, mr - 1, 2, sk[0]!); bar(mc, mr, 2, mix(sk[0]!, INK, 0.5)); }
  else { bar(mc, mr, 2, sk[0]!); if (mouth === 'smile') { eyeDot(mc - 1, mr - 1, sk[0]!); eyeDot(mc - 2, mr - 2, sk[3]!); } }
  if (d.beard) {
    const B = d.beard;
    if (big) { put(['..bb.......', '..bbb...bb.', '..cbbbbbbbb', '..ccbbbbbbb', '...ccbbbbb.', '....cbbbb..', '.....cbb...'], 2, 11, { b: B[2]!, c: B[1]! }); bar(mc, mr + 1, 2, sk[0]!); }
    else put(['.bb...bb', '.cbbbbbb', '.ccbbbbb', '..ccbbb.', '...cbb..'], 2, 8, { b: B[2]!, c: B[1]! });
  }
  if (!d.human && big) { dot(11, 5, '#1f6a78'); dot(11, 4, '#3f8f9c'); }
  if (d.cap) {
    const c = d.cap, small = (d.capK ?? 1) < 1, pal = { c: c[1]!, k: c[0]!, C: c[2]!, b: small ? '#ffe9c4' : mix(c[0]!, INK, 0.25) };
    if (small) put(CAP_M.slice(0, 5).map((r) => r.slice(1, 10)), 2, -4, pal);
    else if (big) put(CAP_L, 0, -1, pal); else put(CAP_M, 0, -1, pal);
  }
}

/** A child from the side, looking right; (x, y) is the ground under it. */
export function child(p: Sheet, x: number, y: number, k: number, s: Pose, d: Dress): void {
  const sk = d.skin ?? V_SKIN, c = d.cloth;
  const X = (v: number): number => x + v * k, Y = (v: number): number => y + v * k;
  const leg = (l: readonly [number, number, number, number], tone: string, shoe: string, off: number): void => {
    p.stroke([X(s.hip[0] + off), Y(s.hip[1]), X(l[0]), Y(l[1]), X(l[2]), Y(l[3] - 2)], [4.2 * k, 3.6 * k, 2.8 * k], tone);
    p.poly([X(l[2] - 1.8), Y(l[3] - 3), X(l[2] + 1.6), Y(l[3] - 3), X(l[2] + 4.2), Y(l[3] - 1.2), X(l[2] + 4.2), Y(l[3]), X(l[2] - 1.8), Y(l[3])], shoe);
  };
  const arm = (a: readonly [number, number, number, number], tone: string, skin: string): void => {
    const sx = s.neck[0] - 0.4, sy = s.neck[1] + 3;
    p.stroke([X(sx), Y(sy), X(a[0]), Y(a[1]), X(a[2]), Y(a[3])], [4.4 * k, 4 * k, 3.4 * k], tone);
    const dx = a[2] - a[0], dy = a[3] - a[1], n = Math.hypot(dx, dy) || 1;
    p.ell(X(a[2] + (dx / n) * 1.4), Y(a[3] + (dy / n) * 1.4), Math.max(1.4, 1.9 * k), Math.max(1.4, 1.9 * k), skin);
  };
  arm(s.arms[0], c[0]!, sk[1]!);
  leg(s.legs[0], sk[0]!, INK, -0.6);
  leg(s.legs[1], sk[1]!, '#33262a', 0.8);
  const [nx, ny] = s.neck, [hx, hy] = s.hip, sw = s.sway ?? 0, w = s.wide ?? 0;
  p.poly([X(nx - 3.6), Y(ny + 0.8), X(nx + 3), Y(ny + 0.8), X(nx + 4.4), Y(ny + 5), X(hx + 4.6), Y(hy - 2), X(hx + 6 + w - sw * 0.5), Y(hy + 5), X(hx - 5.4 - w - sw), Y(hy + 5 - Math.abs(sw) * 0.35), X(hx - 4.8), Y(hy - 3), X(nx - 4.8), Y(ny + 5)], c[1]!);
  p.poly([X(nx - 3.6), Y(ny + 0.8), X(nx - 0.6), Y(ny + 1), X(hx - 1.6), Y(hy - 2), X(hx - 2 - sw), Y(hy + 5), X(hx - 5.4 - w - sw), Y(hy + 5 - Math.abs(sw) * 0.35), X(hx - 4.8), Y(hy - 3), X(nx - 4.8), Y(ny + 5)], c[0]!);
  p.poly([X(nx + 1.4), Y(ny + 1.4), X(nx + 3), Y(ny + 0.8), X(nx + 4.4), Y(ny + 5), X(hx + 4.6), Y(hy - 2), X(hx + 3), Y(hy - 2)], c[2]!);
  if (d.patch) p.poly([X(hx - 0.6 - sw * 0.6), Y(hy + 0.6), X(hx + 3 - sw * 0.6), Y(hy + 0.6), X(hx + 3.2 - sw * 0.7), Y(hy + 4), X(hx - 0.4 - sw * 0.7), Y(hy + 4)], d.patch);
  if (d.belt) p.stroke([X(hx - 4.8), Y(hy - 2.4), X(hx + 4.8), Y(hy - 1.8)], [1.6 * k, 1.6 * k], d.belt);
  headSide(p, X(nx), Y(ny), k, s.nod ?? 0, d, s.eye, s.mouth);
  arm(s.arms[1], c[2]!, sk[2]!);
}

export interface Grown {
  dress: Dress;
  /** Taller or shorter than the usual 46 pixels. */
  k?: number;
  /** Bent forward by age or by a load: pixels the neck stands forward and down. */
  bent?: number;
  nod?: number; eye?: Pose['eye']; mouth?: Pose['mouth'];
  /** Elbow and hand of the near arm and of the far one, from the ground under the feet. */
  arms?: readonly [readonly [number, number, number, number], readonly [number, number, number, number]];
  /** Things painted behind the body and over it. */
  behind?: (s: Sheet, x: number, y: number) => void;
  before?: (s: Sheet, x: number, y: number) => void;
  shawl?: string;
}
/** A grown man or woman of the Veil from the side, looking right: a long narrow robe down to the ground. */
export function grown(p: Sheet, x: number, y: number, g: Grown): void {
  const k = g.k ?? 1, d = g.dress, c = d.cloth, b = g.bent ?? 0, sk = d.skin ?? V_SKIN;
  const f = (pts: number[]): number[] => pts.map((v, i) => (i % 2 ? y : x) + v * k);
  const nx = 1 + b, ny = -33 + b * 0.55;
  const arm = (a: readonly [number, number, number, number], tone: string, skin: string): void => {
    p.stroke(f([nx - 0.6, ny + 4, a[0], a[1], a[2], a[3]]), [5 * k, 5 * k, 4.4 * k], tone);
    const n = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1;
    p.ell(x + (a[2] + ((a[2] - a[0]) / n) * 1.6) * k, y + (a[3] + ((a[3] - a[1]) / n) * 1.6) * k, 1.8, 1.8, skin);
  };
  g.behind?.(p, x, y);
  const arms = g.arms ?? [[5 + b, -24, 8 + b, -18], [1 + b, -24, 4 + b, -17]];
  arm(arms[0], c[0]!, sk[1]!);
  p.rect(x - 3, y - 2, 5, 2, INK); p.rect(x + 2, y - 2, 6, 2, '#33262a');
  p.poly(f([nx - 4, ny + 1, nx + 3.4, ny + 1, nx + 5, ny + 6, 5.6, -16, 7, -1.6, -6.4, -1.6, -5.6, -16, nx - 6, ny + 7]), c[1]!);
  p.poly(f([nx - 4, ny + 1, nx - 1.4, ny + 1.4, -2.6, -15, -3.2, -1.6, -6.4, -1.6, -5.6, -16, nx - 6, ny + 7]), c[0]!);
  p.poly(f([nx + 2.2, ny + 2, nx + 3.4, ny + 1, nx + 5, ny + 6, 5.6, -16, 7, -1.6, 5, -1.6, 4, -16]), c[2]!);
  p.stroke(f([0.6, -14, 1, -8, 0.4, -2]), [1, 1, 1], c[0]!);
  if (d.belt) p.stroke(f([-5.4, -16.4, 5.6, -15.8]), [1.8, 1.8], d.belt);
  if (d.patch) p.poly(f([1.4, -9, 5.4, -9, 5.8, -4.6, 1.6, -4.6]), d.patch);
  headSide(p, x + nx * k, y + ny * k, 0.84 * k, g.nod ?? 0, d, g.eye, g.mouth ?? 'flat');
  if (g.shawl) { p.poly(f([nx - 6, ny + 6, nx - 4, ny - 1, nx + 2.6, ny + 0.4, nx + 5, ny + 5, nx + 1, ny + 8.6]), g.shawl); p.poly(f([nx - 6, ny + 6, nx - 4, ny - 1, nx - 2, ny - 0.4, nx - 2.8, ny + 7]), mix(g.shawl, INK, 0.35)); }
  g.before?.(p, x, y);
  arm(arms[1], c[2]!, sk[2]!);
}

// Vaelkor's head, placed by hand: hood, a long face, brows that rise to the middle, a heavy lid.
const LORD_HEAD = [
  '....HHhhhh......',
  '..HHhhhhhhhh....',
  '.HHhhhhhhhhhh...',
  '.YGGGGGGGGGGGGG.',
  '.gggggggggggggg.',
  'HhhhhddsssskkS..',
  'Hhhhhdsskkksss..',
  'Hhhhhdsskkkkss..',
  'HhhhhdsssttwssS.',
  'HhhhhdsssttsssSS',
  '.hhhhdssssssssSS',
  '.hhhhdssssssS...',
  '.hhhhddssssmm...',
  '.hhhhhdsssssss..',
  '..hhhhddssssss..',
  '..hhhh.ddssss...',
];
const DOWN: Record<number, string> = { 7: 'Hhhhhdsssssssss.', 8: 'HhhhhdsskkkkssS.', 9: 'HhhhhdsssttsssSS' };

/** Vaelkor from the side, looking right, about 66 pixels to the crown at k = 1. `step` -1 stands, 0 to 3 walks. */
export interface Lord { step?: number; nod?: number; arm?: readonly [number, number, number, number]; lean?: number; kneel?: boolean; blow?: number; eye?: 'open' | 'down'; /** The glove of the near hand stretched open. */ open?: boolean; /** The light is behind him, not before him. */ back?: boolean }
/** The darkest, tallest thing in any picture: one mass of cape, and a line of light along the side that has it. (Needs a sheet of its own.) */
export function lord(p: Sheet, x: number, y: number, k: number, o: Lord = {}): void {
  const MASS = '#211729', DEEP = '#150f1c', PLATE = '#3b2a4b', GLOVE = '#1a1221', RIM = '#ac94af';
  const step = o.step ?? -1, lean = o.lean ?? 0, bob = step === 1 || step === 3 ? -1 : 0, low = o.kneel ? 15 : 0, bl = o.blow ?? 0;
  const f = (pts: number[], up = 1): number[] => pts.map((v, i) => (i % 2 ? y + (v + (up ? bob + low * Math.min(1, -v / 26) : 0)) * k : x + (v + (up ? lean * Math.max(0, -pts[i + 1]! - 18) / 44 : 0)) * k));
  const feet = [[-6, 0, 8, -1], [-1, 0, 2, -3], [8, -1, -6, 0], [2, -3, -1, 0]][step] ?? [-3, 0, 4, 0];
  for (const n of [0, 1]) { const fx = feet[n * 2]!, fy = feet[n * 2 + 1]!; p.poly(f([fx - 3, fy - 12, fx + 3, fy - 12, fx + 3.4, fy - 4, fx + 7, fy - 2, fx + 7, fy, fx - 3, fy], 0), n ? PLATE : DEEP); }
  // The cape: a bell to the ground, its hem frayed, its patch low.
  const w = [0, 1.5, 3, 1.5][step] ?? 0;
  p.poly(f([-3, -50, -9, -46, -13, -30, -16 - w - bl, -10, -18 - w - bl * 1.6, -2, -14.6 - w - bl, -3.6, -12 - w - bl, -0.6, -9 - w * 0.6, -3, -6, -0.4, -3, -3, 0, -1, 3, -4, 6, -28, 6, -48]), MASS);
  p.poly(f([-2, -40, 2, -46, 6, -46, 6, -28, 3, -4, 0, -1, -3, -3, -1, -24]), DEEP);
  p.poly(f([-13.4 - w - bl, -15, -7.6 - w - bl * 0.7, -15.6, -7.6 - w - bl * 0.7, -9, -14 - w - bl, -8.4]), '#573d6b');
  // The edge of his chest plate, with the lamp in it.
  p.poly(f([2, -49, 6, -48, 8.8, -40, 7.8, -30, 8.8, -14, 3, -12, 3, -30]), PLATE);
  // A broad shoulder, then the arm and its glove.
  const a = o.arm ?? [3, -35, 6, -26], n = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1, ux = (a[2] - a[0]) / n, uy = (a[3] - a[1]) / n;
  const on = (l: number, v: number): [number, number] => { const g = f([a[2], a[3]]); return [g[0]! + (ux * l - uy * v) * k, g[1]! + (uy * l + ux * v) * k]; };
  p.stroke(f([0, -44, a[0], a[1], a[2], a[3]]), [6.4 * k, 6.4 * k, 5 * k], o.arm ? PLATE : DEEP);
  if (o.arm) {
    // A solid glove; when it reaches, three fingers and a thumb stand out of it.
    if (o.open) for (const [v, l] of [[-2.2, 8], [0.4, 9], [2.8, 7.4]] as const) p.stroke([...on(1, v), ...on(l, v * 1.35)], [2.8, 2.2], GLOVE);
    if (o.open) p.stroke([...on(0, -2), ...on(3.4, -6)], [2.6, 2], GLOVE);
    p.ell(...on(1.4, 0), 3.4 * k, 3.2 * k, GLOVE); if (!o.open) p.stroke([...on(0.4, o.back ? 1.8 : -1.8), ...on(3.6, o.back ? 1.4 : -1.4)], [1.2, 1], '#74538e'); p.stroke([...on(-1.6, -2.8), ...on(-1.6, 2.8)], [1.4, 1.4], RAMPS.gold[1]);
  } else p.ell(...on(2, 0), 2.6, 2.6, GLOVE);
  p.poly(f([-9, -42, -8, -48.6, -1, -51, 6, -49.6, 8.6, -45, 6, -42.4, -2, -41]), MASS);
  p.rim(RIM, o.back ? -1 : 1, 0, 1, (_x, _y, c) => c === GLOVE); p.rim(RIM, o.back ? -1 : 1, -1, 1, (_x, yy, c) => c === GLOVE || yy > y - (40 - low) * k);
  if (o.open) p.stroke([...on(1, -2.2), ...on(6.4, -3)], [1.2, 1], '#74538e');
  const lamp = f([6, -39]); p.rect(lamp[0]!, lamp[1]!, 2, 3, '#65b7bc'); p.px(lamp[0]!, lamp[1]!, '#e3ffff');
  // Two horns of one curve, wide apart; the head over them.
  const c0 = f([-6, -64]), hx = Math.round(c0[0]!), hy = Math.round(c0[1]!) - 1, slope = Math.max(-6, Math.min(6, o.nod ?? 0)) * 0.05;
  const at = (c: number, r: number): [number, number] => [hx + c + Math.round((16 - r) * slope), hy + r + Math.round((c - 7) * slope)];
  p.stroke([...at(10, 2), ...at(17, -1), ...at(20, -7), ...at(20.6, -14)], [4, 3.6, 2.6, 0.8], DEEP);
  p.stroke([...at(4, 2), ...at(-3, -1), ...at(-6, -7), ...at(-6.6, -14)], [4.6, 4, 2.8, 0.8], '#18131d'); p.stroke([...at(-3, -2.4), ...at(-5.8, -7), ...at(-6.4, -12)], [1, 1.4, 0.6], '#8a8488');
  const S = V_SKIN, G = RAMPS.gold, pal: Record<string, string> = { h: MASS, H: o.back ? RIM : '#4c365f', s: S[2]!, S: S[3]!, d: S[1]!, k: INK, t: '#65b7bc', w: '#e3ffff', m: S[0]!, G: G[1], g: G[0], Y: G[2] };
  const map = LORD_HEAD.map((r, i) => (o.eye === 'down' && DOWN[i]) || r);
  for (let v = -5; v < 21; v++) for (let u = -5; u < 22; u++) {
    let c = u, r = v;
    for (let q = 0; q < 3; q++) { r = v - Math.round((c - 7) * slope); c = u - Math.round((16 - r) * slope); }
    const z = map[r]?.[c]; if (z && pal[z]) p.px(hx + u, hy + v, pal[z]!);
  }
  // The point of gold between the horns.
  p.poly([...at(8, 3), ...at(11.6, -3), ...at(13, 3.4)], G[1]); p.px(...at(11, -1), G[2]);
}
