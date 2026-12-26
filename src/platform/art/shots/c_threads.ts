// C5, the threads: two worlds and the ring between them, seen edge-on. Every lamp that comes on in the city on the
// left puts out a field on the right, one for one, until that sky breaks. Nobody in the city has looked across.

import { along, hash, INK, mix, noise, type Ramp, type Sheet } from './kit';
import { between, stage, type Env, type Layer, type LiveLayer, type Shape, type Shot } from './shot';
import { cut } from './c_props';

const W = 176, H = 152, X = 8, Y = 4;
/** Seconds: each lamp (and the field it costs), each crack, the sky breaking, the ring closing, the city gone from sight. */
export const LAMPS = [2.3, 3.6, 4.8, 5.8];
export const CRACKS = [4, 5.2, 6.3];
export const BREAKS = 7, CLOSES = 8.5, ALONE = 8.8;
/** One lamp burns from the start, and one field has gone for it. */
const FIRST = 1, COUNT = LAMPS.length + FIRST;
const RUNS = 1;
const gone = (e: Env): number => stage(e.t, ...LAMPS);
const MID = 80, EYE = { x: MID, y: 54 };
const GROUND = 112;

// ------------------------------------------------------------- the city
/** The lamps, in the order they come on: middle of the light on the screen, half the width of its dish, near or far. */
const DISHES: readonly (readonly [number, number, number, boolean])[] = [[15, 52, 7, true], [51, 45, 7, true], [30, 23, 5, false], [57, 76, 4, true], [22, 81, 4, true]];
const NIGHT: Ramp = ['#0e1630', '#16223f', '#21324f', '#31475f', '#56666f'];
function dish(p: Sheet, i: number, lit: boolean, stone: readonly [string, string, string]): void {
  const [sx, sy, r, near] = DISHES[i]!, x = sx + X, y = sy + Y;
  if (lit) {
    // Two clean steps of light on the air, then the light itself, standing in its bowl.
    p.ell(x + 0.5, y, r + 7, r + 6.4, near ? '#4a4450' : '#3a4256'); p.ell(x + 0.5, y, r + 3.6, r + 3.2, near ? '#8a6648' : '#6d5a50');
  }
  p.poly([x - r, y + 1, x + r + 1, y + 1, x + r - 1, y + 5, x + 2, y + 7, x - 1, y + 7, x - r + 2, y + 5], near ? INK : stone[0]);
  p.poly([x - r + 1, y + 2, x + r, y + 2, x + r - 2, y + 4.6, x + 1, y + 6, x, y + 6, x - r + 3, y + 4.6], lit ? '#e0a060' : stone[1]); p.rect(x - r, y + 1, r * 2 + 1, 1, lit ? '#ffd68a' : stone[2]);
  if (lit) { p.ell(x + 0.5, y - 0.6, r * 0.7, r * 0.86, '#ffd68a'); p.ell(x + 0.5, y - 0.2, r * 0.45, r * 0.6, '#fffbe8'); p.rect(x - r + 1, y + 1, r * 2 - 1, 1, '#fff2c8'); }
}
function towers(p: Sheet, lit: number): void {
  const F = ['#22314c', '#2c3f5a', '#3d536b'] as const, N = ['#5b4c50', '#8d7b6c', '#cdbb98'] as const;
  const win = (x: number, y: number, on: boolean, w = 2, h = 3): void => { p.rect(x, y, w, h, on ? '#ffc56e' : '#1a2338'); if (on) p.rect(x, y, w, 1, '#ffe9b0'); };
  const body = (x: number, y: number, w: number): void => { p.rect(x + X, y + Y, w, 160, F[1]); p.rect(x + X, y + Y, 1, 160, F[2]); p.rect(x + X + w - 2, y + Y, 2, 160, F[0]); };
  // Far: four, flat, each with a head of its own under the lamp.
  body(3, 46, 7); p.poly([2 + X, 48 + Y, 5 + X, 42 + Y, 8 + X, 42 + Y, 11 + X, 48 + Y], F[1]);
  body(27, 33, 7); p.rect(25 + X, 40 + Y, 11, 2, F[2]); p.rect(26 + X, 33 + Y, 9, 2, F[2]); dish(p, 2, lit > 2, F);
  body(38, 71, 7); p.ell(41.5 + X, 71 + Y, 4, 4, F[1]);
  body(62, 42, 7); p.rect(61 + X, 50 + Y, 9, 2, F[2]); p.rect(63 + X, 40 + Y, 5, 3, F[1]);
  for (const [i, x, y] of [[9, 5, 56], [9, 5, 68], [2, 30, 47], [2, 30, 58], [9, 41, 80], [9, 65, 58]] as const) win(x + X, y + Y, lit > i, 2, 3);
  // Low roofs behind the quay.
  for (const [x, w, h] of [[0, 9, 14], [24, 14, 20], [35, 10, 13], [64, 9, 17]] as const) { p.rect(x + X, GROUND + Y - h, w, h, '#1d2a44'); p.poly([x + X - 1, GROUND + Y - h, x + X + w / 2, GROUND + Y - h - 5, x + X + w + 1, GROUND + Y - h], '#1d2a44'); }
  // Near, two: broad, with cornices, a loggia, a balcony that carries a second lamp, and on one a stair.
  cut(p, (s) => {
    const col = (x: number, y: number, w: number): void => { s.rect(x + X, y + Y, w, GROUND - y, N[1]); s.rect(x + X, y + Y, 3, GROUND - y, N[2]); s.rect(x + X + w - 4, y + Y, 4, GROUND - y, N[0]); };
    col(8, 60, 15); s.rect(6 + X, 59 + Y, 19, 3, N[2]); s.rect(6 + X, 61 + Y, 19, 1, N[0]); s.rect(7 + X, 88 + Y, 17, 2, N[2]); s.rect(6 + X, 90 + Y, 19, 1, N[0]);
    col(43, 53, 17); s.rect(41 + X, 52 + Y, 21, 3, N[2]); s.rect(41 + X, 54 + Y, 21, 1, N[0]); s.rect(42 + X, 82 + Y, 19, 2, N[2]);
    // The stair climbs across the front.
    for (let i = 0; i < 9; i++) { s.rect(43 + X + i * 2, GROUND + Y - 3 - i * 3, 17 - i * 2 > 3 ? 4 : 3, 2, N[2]); s.rect(43 + X + i * 2, GROUND + Y - 1 - i * 3, 4, 1, N[0]); }
  });
  for (const x of [12, 17]) { win(x + X, 66 + Y, lit > 0, 2, 5); win(x + X, 75 + Y, lit > 0, 2, 5); } p.rect(13 + X, 100 + Y, 5, 12, INK); p.rect(14 + X, 101 + Y, 3, 11, lit > 0 ? '#d98a3a' : '#33262a');
  for (const x of [48, 53]) { win(x + X, 59 + Y, lit > 1, 2, 5); win(x + X, 68 + Y, lit > 1, 2, 5); }
  dish(p, 0, lit > 0, N); dish(p, 1, lit > 1, N);
  p.rect(19 + X, 87 + Y, 7, 2, INK); dish(p, 4, lit > 4, N); p.rect(54 + X, 82 + Y, 7, 2, INK); dish(p, 3, lit > 3, N);
}
function city(p: Sheet, f: number): void {
  const lit = f + FIRST;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(NIGHT, y / 122, x, y, 0.06));
  for (let i = 0; i < 9; i++) p.px(X + 2 + Math.floor(hash(i, 1, 5) * 76), 6 + Math.floor(hash(i, 2, 5) * 26), i % 3 ? '#56666f' : '#c9dbe6');
  towers(p, lit);
  // The quay, its edge, and the lamps again in the still water below.
  p.rect(0, GROUND + Y, W, 4, '#6d5f5a'); p.rect(0, GROUND + Y, W, 1, lit > 3 ? '#ffe0a0' : '#bba88a'); p.rect(0, GROUND + Y + 4, W, 40, '#111a30'); p.rect(0, GROUND + Y + 4, W, 1, INK);
  for (let i = 0; i < lit; i++) {
    // Each lamp stands on its head in the water: one thin broken column that wavers.
    const [sx, , r, near] = DISHES[i]!;
    let y = GROUND + Y + 7;
    for (let j = 0; j < (near ? 6 : 4); j++) { const w = 2 + ((j * 7 + i * 3) % 3) - (r < 5 ? 1 : 0), h = 1 + ((j + i) % 3); p.rect(sx + X - (w >> 1) + [0, 1, -1, 0, -1, 1][(j + i) % 6]!, y, w, h, j < 2 ? '#a87850' : j < 4 ? '#6f5248' : '#40384a'); y += h + 2; }
  }
  if (lit > 2) stroller(p, 27, 1); else stroller(p, 27, 0); stroller(p, 35, 2); stroller(p, 3, 3);
}
/** People out for a walk under all that light. 1: she points up at the new lamp. */
function stroller(p: Sheet, sx: number, k: number): void {
  const x = sx + X, y = GROUND + Y + 1, robe = ['#e8dcc0', '#e8dcc0', '#c08a5a', '#a04a5a'][k]!, dark = mix(robe, INK, 0.35);
  cut(p, (s) => {
    s.poly([x - 2, y - 9, x + 2, y - 9, x + 3, y, x - 3, y], robe); s.rect(x - 3, y - 4, 2, 4, dark); s.rect(x - 2, y - 13, 4, 4, '#e0b090'); s.rect(x - 2, y - 14, 4, 2, k === 3 ? '#8a8a8a' : '#6b4226'); s.rect(k === 2 ? x + 1 : x - 2, y - 13, 1, 2, '#6b4226');
    if (k === 1) { s.stroke([x + 1, y - 8, x + 4, y - 12, x + 6, y - 16], [2, 2, 1.6], robe); s.rect(x + 5, y - 18, 2, 2, '#e0b090'); } else s.rect(x + (k === 2 ? -3 : 2), y - 8, 1, 4, dark);
  });
}

// ----------------------------------------------------------- the fields
/** Far edge, near edge and their two ends, on the screen: what each lamp costs, in order. */
const FIELDS: readonly (readonly [number, number, number, number, number, number])[] = [[100, 115, 85, 95, 113, 91], [120, 137, 85, 118, 138, 91], [143, 161, 86, 145, 167, 92], [98, 126, 95, 92, 127, 105], [133, 165, 96, 134, 173, 106]];
const fieldMid = (i: number): [number, number] => { const f = FIELDS[i]!; return [(f[0] + f[1] + f[3] + f[4]) / 4, (f[2] + f[5]) / 2]; };
const HILL = (x: number): number => 80 + Math.sin(x * 0.06 + 1) * 2.6;
function field(p: Sheet, i: number, state: number): void {
  const [a0, a1, ay, b0, b1, by] = FIELDS[i]!, c = ([['#2a8a92', '#56c0c4', '#a5f2e2'], ['#2f5f78', '#3f7f94', '#5a9aa6'], ['#2f3a5c', '#3a4a6c', '#4a5a7a'], ['#271d3a', '#33264a', '#33264a']] as const)[state]!;
  p.poly([a0 + X, ay + Y, a1 + X, ay + Y, b1 + X, by + Y, b0 + X, by + Y], c[1]);
  // Furrows run away from us; the crop catches light on its crests.
  const n = 4 + Math.floor(i / 3);
  for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; p.line(Math.round(a0 + (a1 - a0) * u + X), ay + Y, Math.round(b0 + (b1 - b0) * u + X), by + Y - 1, c[0]); if (state === 0) p.line(Math.round(a0 + (a1 - a0) * u + X) + 1, ay + Y, Math.round(b0 + (b1 - b0) * u + X) + 1, by + Y - 1, c[2]); }
  p.line(b0 + X, by + Y, b1 + X, by + Y, '#271d3a');
}
const LAST = { x: 124, y: 122 };
function cottage(p: Sheet, sx: number, sy: number, k: number, light: boolean, dead: boolean): void {
  const x = sx + X, y = sy + Y, w = 5 * k, h = 6 * k, wall = dead ? '#3a2c50' : '#7566a0', lit = dead ? '#54456e' : '#a99ac8', top = dead ? '#1d1430' : '#453868';
  cut(p, (s) => { s.rect(x, y - h, w, h, wall); s.rect(x, y - h, Math.max(1, k), h, lit); s.poly([x - k, y - h + 1, x + w / 2, y - h - 4.6 * k, x + w + k, y - h + 1], top); s.poly([x - k, y - h + 1, x + w / 2, y - h - 4.6 * k, x + w / 2 + 0.6, y - h - 3 * k, x + 0.6, y - h + 1], mix(top, lit, 0.5)); });
  if (light) { p.rect(x + Math.floor(w / 2), y - h + k + 1, k + 1, k + 2, '#ffd68a'); p.rect(x + Math.floor(w / 2), y - h + k + 1, k, k + 1, '#fff6d8'); }
}
function watchers(p: Sheet, dead: boolean): void {
  // Two of them by the last house. They have looked up.
  for (const [sx, h] of [[142, 13], [148, 9]] as const) { const x = sx + X - (dead ? 5 : 0), y = (dead ? 109 : LAST.y + 1) + Y; cut(p, (s) => { s.poly([x - 1, y - h + 5, x + 2, y - h + 5, x + 3, y, x - 2.4, y], dead ? '#2f6470' : '#4a9198'); s.rect(x - 1, y - h, 4, 5, '#4a3a5c'); s.rect(x - 2, y - h + 2, 2, 3, '#c0b1cc'); s.rect(x - 1, y - h + 4, 3, 1, '#9a86c0'); }); }
}
/** `f` steps have been taken: every field goes dark in three, one field after another. */
function land(p: Sheet, f: number): void {
  const g = ['#5f4f86', '#4a3c6c', '#3a2e58', '#2c2246'];
  for (let x = 80; x < W; x++) {
    const far = Math.round(HILL(x - X) - 5 - Math.sin(x * 0.09) * 4) + Y; p.rect(x, far, 1, H, '#6d5f9a');
    const t = Math.round(HILL(x - X)) + Y; for (let y = t; y < H; y++) p.px(x, y, g[y < t + 2 ? 0 : y - Y < 101 + Math.sin(x * 0.05) * 3 ? 1 : y - Y < 119 - Math.sin(x * 0.045) * 3 ? 2 : 3]!); p.px(x, t, '#8b7ab4');
  }
  for (let i = 0; i < COUNT; i++) field(p, i, i < FIRST ? 3 : Math.max(0, Math.min(3, f - (i - FIRST) * 3)));
  cottage(p, 138, 84, 1, f < 6, false);
  cottage(p, LAST.x, LAST.y, 2, true, false); watchers(p, false);
}

// ------------------------------------------------------------- that sky
const FAR = [['#54509c', '#7268b2', '#9486c6', '#bda8d8', '#e6cfe4'], ['#4a478e', '#665ca4', '#8678b8', '#ab96ca', '#d2b9d6'], ['#3a3672', '#514888', '#6c5e9a', '#8b78ac', '#ae97bc'], ['#2b2656', '#3d3468', '#53467c', '#6e5d90', '#8f7aa4']] as const;
/** The great fracture comes in from the upper right; one long branch leaves it. Sheet pixels. */
const MAIN = [184, 2, 160, 14, 151, 11, 137, 33, 122, 37, 113, 55, 100, 58, 80, 72], BRANCH = [137, 33, 147, 48, 162, 51, 184, 68];
const TWIGS = [[151, 11, 144, -2], [122, 37, 112, 28, 104, 30], [162, 51, 166, 62], [113, 55, 119, 68]];
const lineAt = (q: readonly number[], x: number): number => { for (let i = 0; i + 3 < q.length; i += 2) { const [a, b, c, d] = [q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!]; if (x >= Math.min(a, c) && x <= Math.max(a, c)) return b + ((d - b) * (x - a)) / (c - a); } return -99; };
function farSky(p: Sheet, f: number): void {
  for (let y = 0; y < 100; y++) for (let x = 78; x < W; x++) p.px(x, y, along(FAR[f]!, y / 86 + (noise(x, 1, 40, 25) - 0.5) * 0.1, x, y, 0.07));
  for (const [x, y, w] of [[100, 26, 20], [128, 60, 26], [160, 34, 18]] as const) { p.ell(x + 8, y + 4, w * 0.5, 2.4, FAR[f]![4]); p.ell(x + 2, y + 3, w * 0.28, 3.4, FAR[f]![4]); p.rect(x + 8 - w / 2, y + 5, w, 2, FAR[f]![3]); }
}
function crack(p: Sheet, f: number): void {
  const draw = (q: readonly number[], w: number): void => { for (let i = 0; i + 3 < q.length; i += 2) { for (let d = 0; d <= w; d++) p.line(q[i]! + d, q[i + 1]! + 1, q[i + 2]! + d, q[i + 3]! + 1, '#1a1030'); p.line(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!, '#fbf2ff'); } };
  draw(MAIN.slice(0, [8, 12, 16][f]), f); if (f) draw(BRANCH.slice(0, f === 1 ? 6 : 8), f - 1); if (f) draw(TWIGS[0]!, 0); if (f > 1) TWIGS.slice(1).forEach((q) => draw(q, 0));
}
/** When it breaks the sky moves apart in three plates, with nothing behind them. */
const plate = (n: 0 | 1 | 2, dx: number, dy: number): Layer => ({
  name: `plate${n}`, by: [], show: (e) => e.t >= BREAKS, move: (e) => { const k = between(e.t, BREAKS, BREAKS + 0.35), s = Math.max(0, e.t - BREAKS) * 0.35; return [Math.round(dx * (k + s)), Math.round(dy * (k + s))]; },
  paint: (p) => {
    farSky(p, 3); p.tint('#1a1030', 0.3);
    p.map((x, y) => { const above = y < lineAt(MAIN, x), high = x > 137 && y < lineAt(BRANCH, x); return (n === 0) === above && (n === 0 || (n === 2) === high) ? undefined : null; });
    if (n === 1) p.map((x, y) => (y > 80 + noise(x, 3, 9, 41) * 14 + Math.sin(x * 0.11) * 4 ? null : undefined));
    const src = p.d.slice(); p.map((x, y) => (x > 80 && y > 0 && y < 97 && x < W - 1 && (src[(y - 1) * W + x] == null || src[(y + 1) * W + x] == null) ? '#a48fc4' : undefined));
  },
});
/** The land in four pieces after the break, hanging apart: a lit edge, a strip of dead field, torn rock. */
const SHARDS = [[98, 119], [115, 155], [156, 184]] as const;
const shard = (n: number, fall: number, side: number): Layer => ({
  name: `shard${n}`, by: [], show: (e) => e.t >= BREAKS,
  paint: (p) => {
    const [a, b] = SHARDS[n]!, w = b - a, base = [86, 107, 93][n]!;
    const top = (x: number): number => Math.round(base + Y + Math.sin((x - a) * 0.12 + n) * 1.6);
    for (let x = a; x < b; x++) {
      const u = (x - a) / w, jag = noise(x, n, 5, 29) * 9, deep = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)), field = 3 + deep * (n === 1 ? 13 : 7), low = top(x) + field + jag * 0.5 + (n === 1 ? 34 : 18) * Math.max(0, 1 - Math.abs(u - 0.42) * 2.1);
      for (let y = top(x); y < low; y++) p.px(x, y, y < top(x) + 1 ? '#b7a4d6' : y < top(x) + 3 ? '#7a6699' : y < top(x) + field ? '#3a2c50' : y < top(x) + field + 1 ? '#0f0a1d' : (x + (y >> 1)) % 13 < 5 ? '#33264a' : '#1f1630');
    }
    // Stubble where the crop was.
    for (let k = 0; k < (n === 1 ? 3 : 1); k++) p.rect(a + 7 + k * 3, top(a) + 5 + k * 3, w - 15 - k * 6, 1, '#544372');
    if (n === 1) { cottage(p, 121, 108, 2, true, true); watchers(p, true); }
    if (n === 2) cottage(p, 160, 95, 1, false, true);
  },
  move: (e) => { const t = Math.max(0, e.t - BREAKS); return [Math.round(side * between(t, 0, 0.7)), Math.round(fall * between(t, 0, 0.5) + fall * 0.3 * t)]; },
});

// ---------------------------------------------------- ring and threads
function threadAt(i: number, k: number): [number, number] {
  // From the field up through the middle of the ring, and on to the lamp. No two threads go through at one height.
  const [fx, fy] = fieldMid(i), l = DISHES[i]!, pass = [46, 42, 30, 62, 68][i]!;
  const [x0, y0, x1, y1, cx, cy] = k < 0.5 ? [fx, fy, MID, pass, (fx + MID) / 2 + 8, pass - 2] : [MID, pass, l[0], l[1], (MID + l[0]) / 2, Math.min(pass, l[1]) - 5];
  const t = k < 0.5 ? k * 2 : k * 2 - 1, u = 1 - t;
  return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
}
function thread(p: Sheet, i: number, c: string): void {
  const pts = Array.from({ length: 13 }, (_, k) => { const [x, y] = threadAt(i, k / 12); return [x + X, y + Y]; }).flat();
  p.curve(pts.map((v, k) => v + (k % 2)), '#ffd68a'); p.curve(pts, c);
}
function edgeOn(p: Sheet, f: number): void {
  // A thin upright wheel of stone on two steps, the steps on a pier that parts the picture down to its lower edge.
  const cx = MID + X, cy = EYE.y + Y, s = ['#33313a', '#5e5c5a', '#99958b', '#e0d8c4'] as const;
  p.rect(cx - 11, 120, 22, H, INK); for (let j = 0; j < 5; j++) { p.rect(cx - 10, 121 + j * 7, 20, 6, s[1]); p.rect(cx - 10, 121 + j * 7, 20, 1, s[2]); p.rect(cx - 10, 121 + j * 7, 4, 6, s[2]); p.rect(cx + (j % 2 ? 2 : -3), 121 + j * 7, 1, 6, s[0]); }
  p.rect(cx - 16, 114, 32, 7, INK); p.rect(cx - 15, 115, 30, 5, s[1]); p.rect(cx - 15, 115, 30, 2, s[3]);
  p.rect(cx - 12, 108, 24, 7, INK); p.rect(cx - 11, 109, 22, 5, s[1]); p.rect(cx - 11, 109, 22, 2, s[3]);
  // Seen a little from the side: the thickness of the wheel at the right, then its face, eight blocks with a notch in each.
  p.ell(cx + 5, cy, 15, 51, INK); p.ell(cx + 5, cy, 14, 50, '#45424a');
  for (const a of [-1.18, -0.39, 0.39, 1.18]) { const x = Math.cos(a) * 14, y = Math.round(cy + Math.sin(a) * 50); p.rect(cx - 2 + x, y, 7, 1, s[0]); }
  for (let y = -51; y <= 51; y++) for (let x = -17; x <= 13; x++) {
    const dx = x + 2, o = (dx / 14) ** 2 + (y / 50) ** 2, q = ((x + 0.5) / 5.6) ** 2 + (y / 38) ** 2;
    if (o > 1.17 || q < 0.8) continue;
    if (o > 1 || q < 1.06) { p.px(cx + x, cy + y, INK); continue; }
    const a = Math.atan2(y / 50, dx / 14) / (Math.PI / 4) + 8.5, v = a - Math.floor(a), joint = Math.min(v, 1 - v) < 0.045;
    p.px(cx + x, cy + y, joint ? s[0] : dx < -1 && o > 0.84 ? s[3] : (o > 0.6 && dx < 3) || y < -44 ? s[2] : dx < 0 ? '#7d7972' : s[1]);
  }
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, x = cx - 1.6 + Math.cos(a) * 9.6, y = cy + Math.sin(a) * 44; p.stroke(i % 4 === 2 ? [x - 2, y, x + 2, y] : [x, y - 4, x, y + 4], [1, 1.8, 1], s[0]); }
  // f: the stone leaf that closes it.
  if (f) { p.ell(cx + 0.3, cy, 5, 37, s[1]); for (let y = -36; y < 36; y++) { const h = 5 * Math.sqrt(1 - (y / 37) ** 2); p.rect(cx - h, cy + y, Math.max(1, h * 0.7), 1, s[2]); } p.rect(cx, cy - 36, 1, 73, INK); p.rect(cx - 4, cy, 2, 5, INK); p.rect(cx + 2, cy, 2, 5, INK); } else p.ell(cx + 0.6, cy, 5, 37, '#14101f');
}
const beads: LiveLayer = {
  name: 'beads', show: (e) => e.t < BREAKS,
  live: (b, e) => {
    for (let i = FIRST; i < COUNT; i++) {
      const start = LAMPS[i - FIRST]! - RUNS;
      if (e.t < start || e.t >= start + RUNS) continue;
      // The colour of the field lifts off it in one strip, draws together, goes up as a thread, turns to gold in the ring,
      // and the lamp comes on as it gets there.
      const k = (e.t - start) / RUNS, f = FIELDS[i]!, up = Math.min(1, k / 0.26), run = Math.max(0, (k - 0.16) / 0.84);
      if (up < 1) { const w = (f[1] - f[0]) * (1 - up) + 6, [mx, my] = fieldMid(i); b.rect(mx - w / 2, my - 2 - up * 7, w, 3, '#7be8e8'); b.rect(mx - w / 2 + 1, my - 2 - up * 7, w - 2, 1, '#e3ffff'); }
      const n = Math.ceil(run * 70);
      for (let q = 0; q < n; q++) { const u = (q / 70), [x, y] = threadAt(i, u); b.rect(x, y, 2, 2, u < 0.46 ? '#a5f2e2' : '#ffd68a'); }
      if (run > 0) { const [x, y] = threadAt(i, run); b.rect(x - 3, y - 1, 7, 3, '#fff2c8'); b.rect(x - 1, y - 2, 4, 5, '#fff2c8'); b.rect(x - 1, y - 1, 3, 3, '#ffffff'); }
    }
  },
};
/** The left side stays lit until the dark that comes out of the shut ring has gone all over it. */
const lights = (e: Env): Shape | null => { const k = between(e.t, ALONE, ALONE + 0.6); return k >= 1 ? null : () => [-20, Math.round((1 - k) * MID)]; };

export const THREADS: Shot = {
  id: 'c5_threads', size: [W, H], ground: '#0f0a1d',
  layers: [
    { name: 'nothing', by: [], paint: (p) => { p.rect(0, 0, W, H, '#0f0a1d'); p.ell(132 + X, 70, 46, 34, '#171029'); for (let i = 0; i < 10; i++) p.px(94 + ((i * 29) % 76), 8 + ((i * 17) % 80), '#54456e'); } },
    { name: 'far_sky', by: [], frames: 4, frame: (e) => stage(e.t, ...CRACKS), paint: farSky, show: (e) => e.t < BREAKS },
    { name: 'cracks', by: [], frames: 3, frame: (e) => stage(e.t, ...CRACKS) - 1, show: (e) => e.t >= CRACKS[0]! && e.t < BREAKS, paint: crack },
    plate(0, -3, -4), plate(2, 5, -1), plate(1, 0, 4),
    { name: 'land', by: [], frames: LAMPS.length * 3 + 1, frame: (e) => stage(e.t, ...LAMPS.flatMap((t) => [t - RUNS + 0.12, t - RUNS + 0.42, t - RUNS + 0.72])), show: (e) => e.t < BREAKS, paint: land },
    shard(0, 9, -1), shard(2, 13, 3), shard(1, 3, 0),
    { name: 'crumbs', live: (b, e) => { const t = e.t - BREAKS; if (t < 0) return; for (let i = 0; i < 12; i++) { const v = 14 + hash(i, 1, 31) * 34, y = 100 + hash(i, 2, 31) * 26 + t * v, s = 2 + (i % 3); b.rect(94 + hash(i, 3, 31) * 62, y, s + 1, s, '#33264a'); b.rect(94 + hash(i, 3, 31) * 62, y, s + 1, 1, '#7a6699'); } } },
    { name: 'dark', by: [], paint: (p) => { towers(p, 0); p.silhouette('#151125'); p.rect(0, GROUND + Y, MID + X, 40, '#151125'); const t = p.d.slice(); p.rect(0, 0, MID + X, H, '#0b0814'); t.forEach((c, i) => { if (c && i % W < MID + X) p.d[i] = c; }); p.map((x) => (x >= MID + X ? null : undefined)); }, show: (e) => e.t >= ALONE },
    { name: 'city', by: [], frames: LAMPS.length + 1, frame: gone, paint: (p, f) => { city(p, f); p.map((x) => (x >= MID + X ? null : undefined)); }, mask: lights, soft: 12, show: (e) => lights(e) !== null },
    { name: 'newest', by: [], frames: LAMPS.length, frame: (e) => Math.max(0, gone(e) - 1), paint: (p, f) => thread(p, f + FIRST, '#fff2c8'), show: (e) => { const n = gone(e); return n > 0 && e.t < BREAKS ? 1 - between(e.t, LAMPS[n - 1]! + 0.15, LAMPS[n - 1]! + 0.75) : 0; } },
    beads,
    { name: 'ring', by: [], frames: 2, frame: (e) => stage(e.t, CLOSES), paint: edgeOn },
    { name: 'slot', show: (e) => e.t < CLOSES, live: (b, e) => { const n = 4.4 * (1 - between(e.t, CLOSES - 0.6, CLOSES)); for (let y = -36; y < 36; y++) { const w = Math.round(n * Math.sqrt(1 - (y / 37) ** 2)); if (w < 1) continue; b.rect(MID - w, EYE.y + y, w * 2 + 1, 1, '#ffd68a'); if (w > 1) b.rect(MID - w + 1, EYE.y + y, w * 2 - 1, 1, '#fff2c8'); } } },
  ],
  states: { taking: {} },
};
export const SHOTS: readonly Shot[] = [THREADS];
