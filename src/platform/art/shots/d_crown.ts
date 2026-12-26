// D2, the crown: it falls into the picture, runs round in a slow half circle, rocks and lies still. Behind it, out of
// the light, a thin man sits on the lowest step. Settings: `still` true when it already lies there.

import { along, hash, noise, type Ramp, type Sheet } from './kit';
import { clean, dome, model, pen, piece, ridge } from './d_tools';
import { stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
type V = readonly [number, number, number];

// ------------------------------------------------------------ the crown, as a solid thing that can be turned
const GOLD: Ramp = ['#4a3418', '#7a5a22', '#a8842f', '#e0c070', '#f8e6a0', '#fff8dc'];
const HORN: Ramp = ['#0f0c14', '#1f1a24', '#38323f', '#6d6769', '#a39c9c'];
const INSIDE: Ramp = ['#24180f', '#3f2c16', '#5f461f', '#7a5a22'];
interface Turn { yaw: number; pitch: number; roll: number }

function crown(p: Sheet, ox: number, oy: number, r: number, t: Turn): void {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(t.yaw), Math.sin(t.yaw), Math.cos(t.pitch), Math.sin(t.pitch), Math.cos(t.roll), Math.sin(t.roll)];
  const spin = ([x, y, z]: V): V => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const x3 = x1 * cr - y2 * sr, y3 = x1 * sr + y2 * cr;
    // The eye looks down on the floor a little.
    const c = Math.cos(0.42), s = Math.sin(0.42);
    return [x3, y3 * c - z2 * s, y3 * s + z2 * c];
  };
  const depth = new Float32Array(p.w * p.h).fill(-1e9);
  const tri = (a: V, b: V, c: V, front: Ramp, back: Ramp, flat = 0): void => {
    const q = [a, b, c].map((v) => { const s = spin(v); return [ox + s[0] * r, oy - s[1] * r, s[2]] as const; });
    const [A, B, C] = q as [V, V, V];
    const e1 = [B[0] - A[0], B[1] - A[1], (B[2] - A[2]) * r], e2 = [C[0] - A[0], C[1] - A[1], (C[2] - A[2]) * r];
    let n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    const len = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    const facing = n[2]! < 0;
    n = n.map((v) => (v / len) * (facing ? -1 : 1));
    const lit = Math.max(0, n[0]! * -0.55 + n[1]! * -0.62 + n[2]! * 0.56);
    const ramp = facing ? front : back;
    const tone = ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((0.08 + lit * 0.95 + flat) * ramp.length)))]!;
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(area) < 1e-6) return;
    for (let y = Math.floor(Math.min(A[1], B[1], C[1])); y <= Math.max(A[1], B[1], C[1]); y++) for (let x = Math.floor(Math.min(A[0], B[0], C[0])); x <= Math.max(A[0], B[0], C[0]); x++) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) continue;
      const u = ((x + 0.5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + 0.5 - A[1])) / area, v = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (x + 0.5 - A[0]) * (B[1] - A[1])) / area;
      if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
      const z = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v;
      if (z > depth[y * p.w + x]!) { depth[y * p.w + x] = z; p.px(x, y, tone); }
    }
  };
  const quad = (a: V, b: V, c: V, d: V, f: Ramp, g: Ramp, flat = 0): void => { tri(a, b, c, f, g, flat); tri(a, c, d, f, g, flat); };
  // The band: higher over the brow, a rolled edge above and below.
  const N = 44;
  const top = (a: number): number => 0.17 + 0.2 * Math.max(0, Math.cos(a)) ** 2;
  const at = (a: number, y: number, rad = 1): V => [Math.sin(a) * rad, y, Math.cos(a) * rad * 1.08];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
    quad(at(a, -0.16), at(b, -0.16), at(b, top(b)), at(a, top(a)), GOLD, INSIDE);
    quad(at(a, top(a) - 0.05, 1.05), at(b, top(b) - 0.05, 1.05), at(b, top(b) + 0.05, 1.05), at(a, top(a) + 0.05, 1.05), GOLD, INSIDE, 0.12);
    quad(at(a, -0.22, 1.05), at(b, -0.22, 1.05), at(b, -0.13, 1.05), at(a, -0.13, 1.05), GOLD, INSIDE, 0.05);
  }
  // The point over the brow, folded down its middle.
  const tip: V = [0, 1.25, 1.12], mid: V = [0, 0, 1.24], l: V = [-0.32, 0.04, 1.06], r0: V = [0.32, 0.04, 1.06];
  tri(l, mid, tip, GOLD, INSIDE, 0.12); tri(mid, r0, tip, GOLD, INSIDE, -0.08); tri(r0, l, tip, INSIDE, INSIDE);
  // Horns: out from the temples, then up.
  for (const s of [-1, 1]) {
    const path: [number, number, number][] = [[0.96, 0.04, 0.26], [1.36, 0.02, 0.25], [1.76, 0.22, 0.2], [2.02, 0.62, 0.13], [2.16, 1.12, 0.02]];
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, y0, w0] = path[i]!, [x1, y1, w1] = path[i + 1]!;
      const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny), M = 8;
      for (let j = 0; j < M; j++) {
        const g = (x: number, y: number, w: number, a: number): V => [s * (x + (nx / l) * Math.cos(a) * w), y + (ny / l) * Math.cos(a) * w, Math.sin(a) * w];
        const a = (j / M) * Math.PI * 2, b = ((j + 1) / M) * Math.PI * 2;
        const f = [g(x0, y0, w0, a), g(x1, y1, w1, a), g(x1, y1, w1, b), g(x0, y0, w0, b)] as const;
        quad(f[0], f[1], f[2], f[3], HORN, HORN, 0.06);
      }
    }
  }
}

/** The fall: seconds, place (its foot on the floor), height above it, and how it is turned. */
const KEYS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  // t, x, y, up, yaw, pitch, roll
  [0.45, 113, 92, 120, -1.2, 0.5, 0.9],
  [0.9, 110, 94, 0, -0.9, 0.2, 0.62],
  [1.07, 112, 97, 13, -0.3, -0.35, 0.2],
  [1.24, 115, 100, 0, 0.3, 0.25, -0.42],
  [1.47, 119, 103, 6, 1.0, 0.1, -0.1],
  [1.7, 121, 103, 0, 1.6, 0.22, 0.36],
  [2.0, 118, 101, 1.5, 2.3, 0.1, 0.3],
  [2.34, 113, 98, 0, 3.1, 0.18, -0.4],
  [2.62, 109, 97, 0, 3.7, 0.12, 0.34],
  [2.86, 107, 97, 0, 4.15, 0.08, 0.1],
  [3.1, 107, 97, 0, 4.4, 0.16, -0.36],
];
// (The last turn of the band brings the point over the brow round to our side.)
const yawFix = (yaw: number): number => yaw - (4.4 + 0.12) + Math.PI * 2;
function pose(t: number): number[] {
  const n = KEYS.length - 1;
  if (t <= KEYS[0]![0]) return [...KEYS[0]!];
  if (t >= KEYS[n]![0]) return [...KEYS[n]!];
  const i = KEYS.findIndex((k) => k[0] > t) - 1;
  const a = KEYS[i]!, b = KEYS[i + 1]!, k = (t - a[0]) / (b[0] - a[0]);
  return a.map((v, j) => j === 3 ? (a[3] > b[3] ? a[3] + (b[3] - a[3]) * k * k : a[3] + (b[3] - a[3]) * (1 - (1 - k) * (1 - k))) : v + (b[j]! - v) * k);
}
const N = 24, T0 = 0.5, T1 = 3.1;
const S = 116, FX = 58, FY = 78;
const clock = (e: Env): number => (e.look.still === true ? 9 : e.t);
const which = (e: Env): number => Math.max(0, Math.min(N - 1, Math.round(((clock(e) - T0) / (T1 - T0)) * (N - 1))));

// ----------------------------------------------------------- the hall
const FLOOR: Ramp = ['#120e1e', '#1b1530', '#272043', '#3a2f5c', '#54467c', '#7d6aa6'];
const lightAt = (x: number, y: number): number => 1 - Math.hypot((x - 111) / 70, (y - 100) / 30);
function hall(p: Sheet): void {
  p.blend(0, 0, W, 60, ['#0c0a14', '#110e1c', '#171226'], 0.8);
  // Steps, seen a little from above: a lit tread, a dark riser.
  const lip = [28, 45, 65], foot = [40, 58, 91];
  for (let i = 0; i < 3; i++) {
    const y0 = lip[i]! + Y, y1 = foot[i]! + Y;
    const tread = 5 + i * 2;
    for (let y = y0; y < y1 + 1; y++) for (let x = 0; x < W; x++) {
      const on = y - y0 < tread;
      const v = 0.12 + i * 0.1 + (on ? 0.26 : 0) - Math.abs(x - 112) / 330 + (noise(x, y * 3, 14, 5 + i) - 0.5) * 0.08;
      p.px(x, y, along(FLOOR, v * 0.85, x, y, 0.35));
    }
    p.rect(0, y0 + tread, W, 1, FLOOR[0]!);
    p.rect(0, y0 + tread - 1, W, 1, i === 2 ? FLOOR[4]! : FLOOR[3]!);
    // One old chip in each, no two alike.
    const [cx, cw] = ([[31, 5], [128, 7], [96, 4]] as const)[i]!; p.rect(cx + X, y0 + tread - 1, cw, 1, FLOOR[0]!); p.rect(cx + X + 1, y0 + tread - 2, cw - 3, 1, FLOOR[1]!);
    // Worn joints between the blocks.
    for (let k = 0; k < 6; k++) { const x = Math.floor(k * 34 + hash(k, i, 3) * 14); p.rect(x, y0 + tread + 1, 1, y1 - y0 - tread, FLOOR[0]!); }
  }
  // The floor: flags in perspective, a pool of pale light where the crown will lie.
  for (let y = 92 + Y; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x - X, sy = y - Y;
    const d = (sy - 66) / 26;
    const row = Math.floor(5.4 - 5.2 / d + 20), u = (sx - 84) / d;
    const joint = Math.abs(u / 27 + (row % 2) * 0.5 - Math.round(u / 27 + (row % 2) * 0.5)) * 27 * d < 0.55 || Math.floor(5.4 - 5.2 / ((sy - 67) / 26) + 20) !== row;
    const v = Math.max(0, lightAt(sx, sy)) * 0.86 + (hash(row, Math.round(u / 27 + (row % 2) * 0.5), 4) - 0.5) * 0.07;
    p.px(x, y, along(FLOOR, joint ? v * 0.55 : v, x, y, 0.42));
  }
  p.rect(0, 91 + Y, W, 2, '#0c0a14');
}

/** His head, hanging, put down pixel by pixel: cropped hair, grey temples, two shut lids, and the mark between the brows. */
const FACE: Readonly<Record<string, string>> = { K: '#0d0a14', H: '#17121f', h: '#3f374e', G: '#8f8aa0', g: '#57526c', 4: '#ab9ac6', 3: '#8271a8', 2: '#5f5080', 1: '#40365c', k: '#1a1228', M: '#7be0e0' };
const HEAD = [
  '......KKKKKKK......',
  '....KKhhhHHHHKK....',
  '...KhhhhHHHHHHHK...',
  '..KhhhHHHHHHHHHHK..',
  '.KhhHHHHHHHHHHHHHK.',
  '.KhhHHHHHHHHHHHHHK.',
  '.KhhHHHHHHHHHHHHHK.',
  '.KhHHHHHHHHHHHHHHK.',
  '.KhHHHHHHHHHHHHHHK.',
  '.KHHHHH33333HHHHHK.',
  '.KHGH433333322HgHK.',
  '.KGG44333M33222ggK.',
  'K3G443333M332221g2K',
  'K3G433kk3M3kk221g2K',
  'K244kk3334233kk111K',
  '.K433323342222211K.',
  '.K43k33k342k22k11K.',
  '.K433kk33422kk211K.',
  '.K443223342211211K.',
  '.K344333441222111K.',
  '..K34333k2k22111K..',
  '..K2343321121111K..',
  '...K23333222111K...',
  '...K123kkkkk111K...',
  '....K122332111K....',
  '......KKKKKKK......',
] as const;

const DIM: Ramp = ['#100c18', '#1c1428', '#2b1e38', '#3a2848', '#4f3a60'];
function man(p: Sheet): void {
  const at = (s: Sheet, flip = false) => pen(s, 52 + X, 0 + Y, 1, 0, 52, 0, flip);
  // The cape, spread over the steps behind him and down beside him, frayed, with its one square patch.
  piece(p, (s) => {
    const c = at(s);
    c.blob([34, 38, 46, 33, 60, 33, 74, 40, 84, 58, 96, 74, 100, 92, 88, 96, 70, 93, 50, 90, 26, 95, 6, 94, 4, 84, 18, 72, 26, 54], DIM[2]!);
    s.map((x, y, o) => { const u = (x - X - 52) / Math.max(12, (y - Y - 20)), v = Math.sin(u * 13 + noise(x, y, 16, 2) * 2); return v > 0.62 ? DIM[3]! : v < -0.45 ? DIM[1]! : o; });
    for (let i = 0; i < 30; i++) { const x = 6 + i * 3.3 + X; if (hash(i, 1, 6) > 0.45) for (let y = H - 1; y > 60; y--) if (s.get(Math.floor(x), y)) { for (let k = 0; k < 3; k++) s.px(x, y - k, null); break; } }
    s.poly([84, 77, 92, 80, 91, 89, 82, 87].map((v, i) => v + (i % 2 ? Y : X)), '#573d6b');
    s.curve([84 + X, 77 + Y, 92 + X, 80 + Y, 91 + X, 88 + Y], '#7d5c94');
    for (const [x, y] of [[84, 79], [86, 77], [89, 78], [83, 83], [91, 83], [85, 87], [88, 88]] as const) s.px(x + X, y + Y, '#b9a0c8');
  });
  // Far leg, trunk, near leg, arms hanging from the knees.
  const limb = (pts: number[], w: number[], r: Ramp, lit = true): void => piece(p, (s) => { s.stroke(pts.map((v, i) => v + (i % 2 ? Y : X)), w, r[1]!); if (lit) s.rim(r[2]!, -1, 0, 2); s.rim(r[0]!, 1, 0, 2); }, '#0d0a14');
  piece(p, (s) => {
    const c = at(s);
    c.blob([37, 44, 44, 38, 54, 37, 64, 39, 70, 46, 68, 60, 63, 73, 42, 73, 38, 60], DIM[3]!);
    model(s, c, (x, y) => 11 * dome(x, y, 53, 56, 19, 22) + 1.5 * ridge(x, y, 53, 44, 52, 70, 4), [-0.9, -0.5, 0.6], ['#1a1326', '#271b36', '#3a2848', '#4c365f', '#5c4272'], { base: -0.05, gain: 0.95 });
  }, '#0d0a14');
  limb([61, 70, 68, 67, 71, 71, 69, 80, 70, 90], [9, 10, 8.5, 6, 6.5], ['#15101f', '#2a2040', '#40325a']);
  limb([44, 71, 36, 67, 33, 71, 35, 81, 33, 90], [9, 10, 8.5, 6, 6.5], ['#1c1528', '#352850', '#574770']);
  for (const [x, l] of [[33, 1], [70, 0]] as const) piece(p, (s) => { s.blob([x - 5, 88, x + 4, 87, x + 6, 92, x + 4, 95, x - 7, 95, x - 8, 92].map((v, i) => v + (i % 2 ? Y : X)), '#1a1424'); s.rim(l ? '#574770' : '#2f2448', -1, -1, 1); }, '#0d0a14');
  // Shoulder plates.
  piece(p, (s) => { const c = at(s); c.blob([28, 49, 31, 41, 40, 37, 48, 40, 47, 47, 38, 52, 31, 54], '#5c4272'); model(s, c, (x, y) => 7 * dome(x, y, 40, 50, 13, 13), [-0.8, -0.9, 0.7], ['#2b1e38', '#4c365f', '#5c4272', '#74538e', '#ac94af'], { base: -0.1 }); }, '#0d0a14');
  piece(p, (s) => { const c = at(s); c.blob([58, 40, 67, 38, 74, 43, 78, 52, 74, 55, 66, 52, 59, 47], '#3a2848'); model(s, c, (x, y) => 7 * dome(x, y, 66, 51, 13, 13), [-0.8, -0.9, 0.7], ['#1c1428', '#2b1e38', '#3f2d50', '#54396a'], { base: -0.1 }); }, '#0d0a14');
  // Arms: elbows out, forearms on the knees, hands fallen open between them.
  limb([68, 50, 74, 60, 70, 67, 61, 70], [8, 7, 6, 4.6], ['#1c1428', '#322442', '#44305a']);
  limb([34, 50, 29, 61, 34, 67, 45, 70], [8, 7, 6, 4.6], ['#2b1e38', '#4c365f', '#74538e']);
  const hand = (x: number, y: number, f: number, r: Ramp): void => piece(p, (s) => {
    const q = pen(s, x + X, y + Y, 1, 0, 0, 0, f < 0);
    q.blob([-4, -3, 1, -3.4, 4, -1, 4, 3, 0, 4.4, -3, 2], r[1]!);
    for (let i = 0; i < 4; i++) q.stroke([-1 + i * 1.7, 2, 0 + i * 1.7, 6 + (i === 1 ? 1.4 : i === 3 ? -1.4 : 0.6), -0.6 + i * 1.5, 9 + (i === 1 ? 1.4 : i === 3 ? -1.8 : 0.4)], [1.6, 1.5, 0.9], i % 2 ? r[0]! : r[1]!);
    q.stroke([3, -1, 5.6, 2, 5.4, 5], [1.7, 1.5, 0.8], r[2]!);
    q.curve([-3, -2.6, 1, -3, 3.6, -1], r[2]!);
  }, '#0d0a14');
  hand(60, 71, -1, ['#40325a', '#584b70', '#726290']); hand(46, 71, 1, ['#584b70', '#7a689c', '#c0b1cc']);
  // All of him stands out of the light.
  p.tint('#15102a', 0.3);
  clean(p, 1);
  HEAD.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') p.px(44 + i + X, 26 + j + Y, FACE[k]!); }));
}

/** Shadow and light of the thing on the floor: a soft dark oval that thins out while it is in the air. */
const place = (e: Env): { x: number; y: number; up: number; t: number } => { const q = pose(clock(e)); return { x: q[1]!, y: q[2]!, up: q[3]!, t: clock(e) }; };

export const SHOTS: readonly Shot[] = [{
  id: 'd2_crown', size: [W, H], ground: '#0d0a14',
  layers: [
    { name: 'hall', paint: (p) => hall(p), push: [2, 0] },
    { name: 'man', paint: (p) => man(p), push: [1, 0], move: (e) => [0, stage((e.loop / 4.4) % 1, 0.45)] },
    {
      name: 'shadow', live: (b, e) => {
        const q = place(e);
        if (q.t < 0.55) return;
        const near = Math.max(0, 1 - q.up / 60), w = 14 + 17 * near;
        for (let j = -4; j <= 4; j++) { const h = Math.round(w * Math.sqrt(1 - (j / 5) ** 2)); b.rect(q.x - h - 3 + 5, q.y + 3 + j, h * 2, 1, '#0d0a14', 0.35 + 0.4 * near); }
      },
    },
    {
      // Its image in the polished stone: a few short rows under the place where it touches, and no more.
      name: 'image', live: (b, e) => {
        const q = place(e);
        if (q.t < 0.88 || q.up > 4) return;
        for (let j = 0; j < 4; j++) b.rect(q.x - 11 + j * 2, q.y + 9 + j * 2, 20 - j * 4, 1, j < 2 ? '#7a5f38' : '#574848');
      },
    },
    {
      name: 'crown', size: [S, S], at: [0, 0], frames: N, frame: which, by: [],
      paint: (p, f) => { const q = pose(T0 + (f / (N - 1)) * (T1 - T0)); crown(p, FX, FY, 20, { yaw: yawFix(q[4]!), pitch: q[5]!, roll: q[6]! }); clean(p, 3); p.outline('#0d0a14'); },
      move: (e) => { const q = place(e); return [q.x - FX, q.y - FY - 5 - q.up]; },
      show: (e) => clock(e) > 0.5,
    },
    {
      name: 'glint', live: (b, e) => {
        // Once it lies still, one light runs along the gold.
        const t = clock(e) > 8 ? e.loop % 5 : e.t - 3.5;
        if (t < 0 || t > 0.5) return;
        const x = 91 + t * 50, y = 95 + t * 20;
        b.rect(x, y - 1, 1, 3, '#fff8dc'); b.rect(x - 1, y, 3, 1, '#fff8dc');
      },
    },
    {
      name: 'dust', live: (b) => b.motes(9, 41, 7, (k, d) => ({ x: 66 + d(1) * 88 + Math.sin(k * 5 + d(2) * 6) * 4, y: 30 + d(3) * 50 + k * 26, color: d(4) > 0.5 ? '#54467c' : '#3a2f5c', alpha: Math.sin(k * Math.PI) })),
    },
  ],
  states: { fall: {}, lies: { still: true } },
}];
