// Brushes shared by the pictures of placesdungeon.ts and placestown.ts. Light from the upper left.

import { hash, mix, Pix } from './draw';
import { piece, type Tone } from './south';

export type Paint = (p: Pix, f: number) => void;
export const INK = '#1f1a24';
export const IRON: Tone = { deep: '#26222e', dark: '#403b49', base: '#625c6b', light: '#8d8793', hi: '#c3bcc4' };
export const COPPER: Tone = { deep: '#55281f', dark: '#87432c', base: '#b9683e', light: '#dc955c', hi: '#f7cb93' };
export const PAPER: Tone = { deep: '#8f8064', dark: '#b8a785', base: '#e2d5b4', light: '#f3ead0', hi: '#fffbea' };
export const GRAYCLOTH: Tone = { deep: '#33323f', dark: '#4b4b5b', base: '#6b6c7c', light: '#8c8e9c', hi: '#b2b4bd' };
export const LEATHER: Tone = { deep: '#4a2c1e', dark: '#6f452c', base: '#9a6640', light: '#c18d5c', hi: '#e2b984' };
export const SHADE = 'rgba(21,15,31,0.34)';

/** A box seen from the front: lit along the top and the left, dark on the right and at the foot. */
export function box(p: Pix, x: number, y: number, w: number, h: number, t: Tone): void {
  p.rect(x, y, w, h, t.base);
  p.rect(x, y, 1, h, t.light); p.rect(x + w - 1, y, 1, h, t.dark);
  p.rect(x, y + h - 1, w, 1, t.dark); p.rect(x, y, w, 1, t.hi); p.px(x + w - 1, y + h - 1, t.deep);
}
/** A post or a leg, three pixels at the most. */
export function post(p: Pix, x: number, y: number, w: number, h: number, t: Tone): void {
  p.rect(x, y, w, h, t.base); p.rect(x, y, 1, h, t.light); if (w > 1) p.rect(x + w - 1, y, 1, h, t.dark); p.rect(x, y, w, 1, t.hi);
}
/** The shade a thing throws on the floor at its foot. Laid before the thing. */
export function shade(p: Pix, x: number, y: number, w: number, h = 2): void {
  for (let j = 0; j < h; j++) for (let i = j; i < w - j; i++) if (p.get(x + i, y + j) == null) p.px(x + i, y + j, SHADE);
}
/** Lines of writing too small to read. */
export function lines(p: Pix, x: number, y: number, w: number, n: number, c: string, seed = 1, step = 2): void {
  for (let k = 0; k < n; k++) for (let i = 0; i < w - Math.floor(hash(k, seed, 31) * (w / 2.5)); i++) if (hash(i, k, seed + 7) > 0.2) p.px(x + i, y + k * step, c);
}
/** A drift of dust: soft, highest in its middle, with a few grains round it. */
export function dust(p: Pix, cx: number, cy: number, rx: number, ry: number, t: Tone, seed = 1): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny + (hash(x >> 1, y, seed) - 0.5) * 0.3;
    if (d > 1) { if (d < 1.5 && hash(x, y, seed + 2) < 0.16) p.px(x, y, t.dark); continue; }
    p.px(x, y, ny < -0.35 - nx * 0.3 ? t.hi : ny > 0.45 ? t.dark : hash(x, y, seed + 1) < 0.14 ? t.dark : ny < 0.05 ? t.light : t.base);
  }
}
/** A leaf of two halves, its tip at (x + dx * n, y + dy * n). */
export function leaf(p: Pix, x: number, y: number, dx: number, dy: number, n: number, w: number, t: Tone): void {
  for (let k = 0; k <= n; k++) {
    const r = Math.sin(((k + 0.6) / (n + 1.2)) * Math.PI) * w;
    for (let s = -Math.round(r); s <= Math.round(r); s++) p.px(Math.round(x + dx * k - dy * s), Math.round(y + dy * k + dx * s), s === 0 ? t.dark : (s < 0) === (dx - dy > 0) ? t.light : t.base);
  }
}
export { hash, mix, piece, Pix, type Tone };
