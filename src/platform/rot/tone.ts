// The size of a screen, colours as numbers, and slow noise.

import { hash } from '../art/draw';

export const SW = 160, SH = 144, SN = SW * SH;
/** A colour as the four bytes of a picture hold it (little end first). */
export const ink = (s: string, a = 255): number => { const n = parseInt(s.slice(1, 7), 16); return ((a << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };

// ---------------------------------------------------------------- noise, made once: 128 x 128, it repeats without a seam
const N = 128, M = N - 1;
const table = (cell: number, seed: number): Float32Array => {
  const n = N / cell, out = new Float32Array(N * N), g = new Float32Array(n * n), s = (t: number): number => t * t * (3 - 2 * t);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = hash(i, j, seed);
  for (let y = 0; y < N; y++) { const gy = (y / cell) | 0, v = s(y / cell - gy), r0 = gy * n, r1 = ((gy + 1) % n) * n; for (let x = 0; x < N; x++) { const gx = (x / cell) | 0, u = s(x / cell - gx), i1 = (gx + 1) % n, a = g[r0 + gx]!, b = g[r0 + i1]!, c = g[r1 + gx]!, d = g[r1 + i1]!; out[y * N + x] = a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v; } }
  return out;
};
let T: { n16: Float32Array; n8: Float32Array; n4: Float32Array; one: Float32Array } | null = null;
/** Three grains of slow noise, and one of single pixels. */
export function noise(): NonNullable<typeof T> {
  if (!T) { const one = new Float32Array(N * N); for (let k = 0; k < one.length; k++) one[k] = hash(k & M, k >> 7, 71); T = { n16: table(16, 901), n8: table(8, 902), n4: table(4, 903), one }; }
  return T;
}
export const grain = (t: Float32Array, x: number, y: number): number => t[(y & M) * N + (x & M)]!;
