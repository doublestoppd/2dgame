// The scars a gateway leaves in the ground: stains and cracks that join up over
// any number of tiles. Every piece knows its eight neighbours and its place in a
// 4 x 4 pattern, so lines run on from tile to tile and nothing starts anew at a border.

import { type Pix, hash } from './draw';
import { TILE_PAINTERS as T } from './tiles';

/** Neighbours as bits, clockwise from the north. */
export const ROUND: readonly (readonly [number, number])[] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
export function maskOf(has: (dx: number, dy: number) => boolean): number {
  let m = 0;
  ROUND.forEach(([dx, dy], i) => { if (has(dx, dy)) m |= 1 << i; });
  return m;
}
/** The neighbours a line runs to: the four sides, and a corner only where no side leads there. */
const ways = (m: number): number[] => [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => m & (1 << i) && (i % 2 === 0 || !(m & (1 << ((i + 1) % 8) | 1 << (i - 1)))));
/** Where a line crosses the border on side `i`: the same point from both of its tiles. */
function gate(i: number, px: number, py: number): [number, number] {
  const [dx, dy] = ROUND[i]!;
  const off = (x: number, y: number, s: number): number => Math.round((hash(((x % 4) + 4) % 4, ((y % 4) + 4) % 4, s) - 0.5) * 6);
  if (dx !== 0 && dy !== 0) return [dx < 0 ? 0 : 16, dy < 0 ? 0 : 16];
  if (dy !== 0) return [8 + off(px, dy < 0 ? py : py + 1, 811), dy < 0 ? 0 : 16];
  return [dx < 0 ? 0 : 16, 8 + off(dx < 0 ? px : px + 1, py, 812)];
}

type Point = readonly [number, number];
const near = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number => {
  const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - ax - vx * t, y - ay - vy * t);
};
/** Smooth noise that repeats every 64 pixels, 0 to 1. */
function soft(x: number, y: number, cell: number, seed: number): number {
  const n = 64 / cell, gx = Math.floor(x / cell), gy = Math.floor(y / cell), fx = x / cell - gx, fy = y / cell - gy;
  const h = (i: number, j: number): number => hash((i + n) % n, (j + n) % n, seed);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const a = h(gx, gy) + (h(gx + 1, gy) - h(gx, gy)) * s(fx), b = h(gx, gy + 1) + (h(gx + 1, gy + 1) - h(gx, gy + 1)) * s(fx);
  return a + (b - a) * s(fy);
}

/** The stain: a flat growth that creeps from tile to tile and puts out runners on every side, veins in it. Alone it is a small nest of them. */
function stain(p: Pix, m: number, px: number, py: number, own: number): void {
  const run = ways(m), to = run.map((i) => gate(i, px, py));
  const mid: Point = [7.5 + (hash(px, py, 821) - 0.5) * 8, 7.5 + (hash(px, py, 822) - 0.5) * 5];
  const big = (to.length > 0 ? 3.7 + Math.min(1.2, to.length * 0.4) : 4) + hash(px, py, 823) * 0.8;
  // the runners: bent, thinner to the tip, each of them forked once, none where a neighbour already carries on
  interface Runner { a: Point; b: Point; r0: number; r1: number }
  const runners: Runner[] = [], first = hash(px, py, 829) * 6.28;
  for (let i = 0; i < 6; i++) {
    const u = first + i * 1.05 + (hash(px * 7 + i, py, 830) - 0.5) * 0.5, long = 5.4 + hash(px * 7 + i, py, 834) * 3.4;
    if (to.some((g) => Math.cos(u) * (g[0] - mid[0]) + Math.sin(u) * (g[1] - mid[1]) > 0.8 * Math.hypot(g[0] - mid[0], g[1] - mid[1]))) continue;
    const s = i % 2 ? 0.55 : -0.55, k: Point = [mid[0] + Math.cos(u) * long * 0.62, mid[1] + Math.sin(u) * long * 0.62];
    runners.push({ a: mid, b: k, r0: 2.3, r1: 1.5 }, { a: k, b: [k[0] + Math.cos(u + s) * long * 0.5, k[1] + Math.sin(u + s) * long * 0.5], r0: 1.5, r1: 0.6 }, { a: k, b: [k[0] + Math.cos(u - s * 1.5) * long * 0.3, k[1] + Math.sin(u - s * 1.5) * long * 0.3], r0: 1.3, r1: 0.5 });
  }
  const depth = (x: number, y: number): number => {
    let d = near(x, y, mid, mid) - big;
    for (const g of to) d = Math.min(d, near(x, y, mid, g) - 2.3);
    // it keeps clear of a border it does not cross, but for the point where a crack takes over
    for (const [bit, far] of [[1, y], [4, 15 - x], [16, 15 - y], [64, x]] as const) if (!(own & bit) && far < 3 && !to.some((g, i) => Math.hypot(x - g[0], y - g[1]) < (run[i]! % 2 ? 6 : 1.5 + far))) d += (3 - far) * 1.3;
    for (const q of runners) { const v = near(x, y, q.a, q.b), t = Math.min(1, Math.hypot(x - q.a[0], y - q.a[1]) / (Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1)); d = Math.min(d, v - (q.r0 + (q.r1 - q.r0) * t) * (Math.min(x, y, 15 - x, 15 - y) < 1 ? 0.3 : 1)); }
    return -d + (soft(px * 16 + x, py * 16 + y, 4, 824) - 0.55) * 3.4 + (hash(px * 16 + x, py * 16 + y, 828) - 0.5) * 0.9;
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = depth(x, y);
    if (d < -1.4) continue;
    if (d < 0) { if (hash(px * 16 + x, py * 16 + y, 825) < 0.1) p.px(x, y, '#443052'); continue; }
    p.px(x, y, d < 1 ? '#2f2039' : d < 2.6 ? '#443052' : soft(px * 16 + x, py * 16 + y, 8, 826) > 0.56 ? '#6b4a86' : '#553c69');
  }
  // veins, out of the middle and on into the next tile
  const vein = (a: Point, b: Point, fade: boolean): void => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let i = 0; i <= n; i++) {
      const t = i / n, bend = Math.sin(t * Math.PI) * 1.8;
      const x = Math.round(a[0] + (b[0] - a[0]) * t + (b[1] > a[1] ? bend : -bend) * 0.6), y = Math.round(a[1] + (b[1] - a[1]) * t + bend * 0.6);
      if (p.get(x, y) != null && (!fade || t < 0.8)) p.px(x, y, i % 5 === 2 ? '#c79be4' : '#8f62b0');
    }
  };
  for (const g of to) vein(mid, g, false);
  for (const q of runners) if (q.r0 > 1.4) vein(q.a, q.b, q.r1 < 1);
  const [mx, my] = [Math.round(mid[0]), Math.round(mid[1])];
  p.rect(mx - 1, my - 1, 2, 2, '#c79be4'); p.px(mx - 1, my - 1, '#ecd8fa'); p.px(mx + 3, my + 2, '#65b7bc');
}

/** The crack: a dark gap with torn lips, magenta on one side and teal on the other, that runs on through its neighbours and thins out where it ends. */
function crack(p: Pix, m: number, px: number, py: number): void {
  const to = ways(m).map((i) => gate(i, px, py));
  const mid: Point = [8 + (hash(px, py, 831) - 0.5) * 4, 8 + (hash(px, py, 832) - 0.5) * 4];
  interface Arm { b: Point; thin: boolean }
  const arms: Arm[] = to.map((b) => ({ b, thin: false }));
  const lean = hash(px, py, 833) < 0.5 ? -1 : 1;
  if (arms.length === 0) arms.push({ b: [8 - 5 * lean, 1], thin: true }, { b: [8 + 5 * lean, 15], thin: true });
  else if (arms.length === 1) { const g = to[0]!; arms.push({ b: [Math.max(2, Math.min(14, 16 - g[0] + lean * 2)), Math.max(2, Math.min(14, 16 - g[1] + lean * 2))], thin: true }); }
  const gap: [number, number][] = [];
  for (const { b, thin } of arms) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - mid[0]), Math.abs(b[1] - mid[1])));
    for (let i = 0; i <= n; i++) {
      const t = i / Math.max(1, n), jag = t < 0.98 && t > 0.05 ? [0, 1, 2, 1, 0, -1, -1][(i + px) % 7]! * (1 - t * 0.5) : 0;
      const steep = Math.abs(b[1] - mid[1]) >= Math.abs(b[0] - mid[0]);
      const x = Math.round(mid[0] + (b[0] - mid[0]) * t + (steep ? jag : 0)), y = Math.round(mid[1] + (b[1] - mid[1]) * t + (steep ? 0 : jag));
      gap.push([x, y]);
      if (!thin || t < 0.5) { gap.push(steep ? [x + 1, y] : [x, y + 1]); if (t < 0.35 && !thin) gap.push(steep ? [x - 1, y] : [x, y - 1]); }
    }
  }
  const open = new Set(gap.map(([x, y]) => y * 32 + x));
  const has = (x: number, y: number): boolean => open.has(y * 32 + x);
  for (const [x, y] of gap) {
    if (!has(x - 1, y)) p.px(x - 1, y, '#e04fb0');
    if (!has(x + 1, y)) p.px(x + 1, y, '#4fc4cc');
    if (!has(x, y - 1) && p.get(x, y - 1) == null) p.px(x, y - 1, '#8d3d80');
    if (!has(x, y + 1) && p.get(x, y + 1) == null) p.px(x, y + 1, '#2f7f88');
  }
  for (const [x, y] of gap) p.px(x, y, '#150c20');
  // light down in it, and splinters beside it
  const g = gap[Math.floor(gap.length / 3)]!;
  p.px(g[0], g[1], '#ffd0f0');
  p.px(Math.round(mid[0]) + 4 * lean, Math.round(mid[1]) - 3, '#e04fb0'); p.px(Math.round(mid[0]) - 4 * lean, Math.round(mid[1]) + 3, '#4fc4cc');
}

export const isScar = (id: string): boolean => id === 'corruption' || id === 'rift_crack';
/** The tile id of a scar at map cell (x, y); `scar` names what lies in the cell beside it. Painted on first use. */
export function scarTile(id: string, x: number, y: number, scar: (dx: number, dy: number) => string): string {
  const m = maskOf((dx, dy) => isScar(scar(dx, dy))), own = id === 'corruption' ? maskOf((dx, dy) => scar(dx, dy) === id) & 85 : 0;
  // (a crack by itself runs down to the left or to the right, so that two on one line are not twins)
  const px = x % 4, py = y % 4, turn = m === 0 && id !== 'corruption' && (x >> 2) & 1 ? 1 : 0, key = `${id}~${m}.${own}.${px}${py}${turn ? 'm' : ''}`;
  T[key] ??= (p) => { (id === 'corruption' ? stain : crack)(p, m, px, py, own); if (turn) p.mirror(); };
  return key;
}
