// What every creature's painter uses. One painter per creature, one picture per
// named state. Side views look to the LEFT; the light comes from the upper left.

import { darken, K, lighten, type Pix } from '../draw';

export interface FoePainter {
  /** Its row in src/content/enemies (or that row's `sprite`). */
  id: string;
  w: number;
  h: number;
  /** The names of its pictures, in the order of the row's `poses`. The first is `rest`. */
  poses: readonly string[];
  /** Has a coat that comes off: the same pictures once more, painted with bare = true. */
  bare?: boolean;
  /** Half the width of the shadow under its feet. 0: none (it swims, or the shadow is thrown by the engine). */
  shadow?: number;
  /** Pictures without a shadow: in the air, lying flat. */
  noShadow?: readonly string[];
  /** The outline is put round everything painted here; what the returned function paints (eyes, light, sparks) comes after it. */
  paint(p: Pix, pose: string, bare: boolean): void | (() => void);
}
export interface ThingPainter {
  /** Its name in THINGS (src/game/foes/cast). */
  id: string;
  w: number;
  h: number;
  frames: number;
  paint(p: Pix, frame: number): void | (() => void);
  /** false: no outline (puddles, light). */
  rim?: boolean;
}

export interface Tone { b: string; d: string; dd: string; l: string; ll: string }
/** A color with two darker and two lighter steps. */
export const tone = (b: string): Tone => ({ b, d: darken(b, 0.32), dd: darken(b, 0.58), l: lighten(b, 0.3), ll: lighten(b, 0.6) });
export const WHITE = '#fff8e0';
export const GOLD = '#ffd25a';
type Pts = readonly (readonly [number, number])[];
/** A line one pixel wide through all the points; only where nothing is painted yet, unless `over`. */
export function thin(p: Pix, pts: Pts, c: string, over = false): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = pts[i]!;
    const [x, y] = pts[i + 1]!;
    const n = Math.max(Math.abs(x - a), Math.abs(y - b), 1);
    for (let k = 0; k <= n; k++) {
      const u = Math.round(a + ((x - a) * k) / n);
      const v = Math.round(b + ((y - b) * k) / n);
      if (over || !p.get(u, v)) p.px(u, v, c);
    }
  }
}
/** An arm or a leg two pixels thick, dark along its lower side. */
export function limb(p: Pix, pts: Pts, c: string, under: string): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = pts[i]!;
    const [x, y] = pts[i + 1]!;
    p.line(a, b, x, y, c);
    p.line(a, b + 1, x, y + 1, under);
  }
}
/** A dark eye with a glint. */
export function eye(p: Pix, x: number, y: number): void {
  p.px(x, y, K);
  p.px(x, y + 1, K);
  p.px(x + 1, y, WHITE);
  p.px(x + 1, y + 1, K);
}
/** Dizzy: a cross for an eye. */
export function daze(p: Pix, x: number, y: number): void {
  p.px(x, y, K);
  p.px(x + 2, y, K);
  p.px(x + 1, y + 1, K);
  p.px(x, y + 2, K);
  p.px(x + 2, y + 2, K);
}
/** The same picture, looking the other way. */
export function mirror(p: Pix): Pix {
  const q = Object.create(p) as Pix;
  q.px = (x, y, c) => p.px(p.w - 1 - Math.floor(x), y, c);
  q.get = (x, y) => p.get(p.w - 1 - x, y);
  return q;
}
/** Head over heels, for what floats belly up; sunk `down` pixels, and nothing below `line`. */
export function overturned(p: Pix, down: number, line: number): Pix {
  const q = Object.create(p) as Pix;
  q.px = (x, y, c) => { const v = p.h - 1 - Math.floor(y) + down; if (v <= line) p.px(x, v, c); };
  q.get = (x, y) => p.get(x, p.h - 1 - y + down);
  return q;
}
/** The same picture with its origin moved, for a body that needs more room above it. (`poly` still begins at 0.) */
export function moved(p: Pix, dx: number, dy: number): Pix {
  const q = Object.create(p) as Pix;
  q.px = (x, y, c) => p.px(Math.floor(x) + dx, Math.floor(y) + dy, c);
  q.get = (x, y) => p.get(x + dx, y + dy);
  return q;
}
