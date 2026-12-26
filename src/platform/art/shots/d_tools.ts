// Tools shared by the pictures of the last act (files d_*.ts): a pen that turns and scales, and modelled form,
// a surface given as heights and lit from one side, laid down in the few flat tones of a ramp.

import { dots, Sheet, type Ramp } from './kit';

export interface Pen {
  k: number;
  /** A point of the drawing on the sheet, and back. */
  to(x: number, y: number): [number, number];
  back(px: number, py: number): [number, number];
  blob(pts: readonly number[], c: string): void;
  poly(pts: readonly number[], c: string): void;
  stroke(pts: readonly number[], widths: readonly number[], c: string): void;
  curve(pts: readonly number[], c: string): void;
  ell(x: number, y: number, rx: number, ry: number, c: string): void;
  dot(x: number, y: number, c: string, w?: number, h?: number): void;
}
/** A pen whose point (cx, cy) falls on (ox, oy), `k` pixels to the unit, turned by `turn` radians, leaning by `lean`. */
export function pen(p: Sheet, ox: number, oy: number, k: number, turn = 0, cx = 0, cy = 0, flip = false): Pen {
  const c = Math.cos(turn), s = Math.sin(turn), f = flip ? -1 : 1;
  const to = (x: number, y: number): [number, number] => { const u = (x - cx) * k * f, v = (y - cy) * k; return [ox + u * c - v * s, oy + u * s + v * c]; };
  const back = (px: number, py: number): [number, number] => { const a = px - ox, b = py - oy; return [((a * c + b * s) / k) * f + cx, (-a * s + b * c) / k + cy]; };
  const all = (pts: readonly number[]): number[] => { const o: number[] = []; for (let i = 0; i < pts.length; i += 2) o.push(...to(pts[i]!, pts[i + 1]!)); return o; };
  return {
    k, to, back,
    blob: (pts, col) => p.blob(all(pts), col),
    poly: (pts, col) => p.poly(all(pts), col),
    stroke: (pts, w, col) => p.stroke(all(pts), w.map((v) => v * k), col),
    curve: (pts, col) => p.curve(all(pts), col),
    ell: (x, y, rx, ry, col) => { const n = 20, o: number[] = []; for (let i = 0; i < n; i++) o.push(x + Math.cos((i / n) * Math.PI * 2) * rx, y + Math.sin((i / n) * Math.PI * 2) * ry); p.poly(all(o), col); },
    dot: (x, y, col, w = 1, h = 1) => { const [a, b] = to(x, y); p.rect(Math.round(a), Math.round(b), w, h, col); },
  };
}

/** A shape as its own stencil: only what `shape` painted takes the light of `h`. */
export type Height = (x: number, y: number) => number;
export interface Lamp { x: number; y: number; z: number; ramp?: Ramp; power?: number; base?: number }

/** A round hill: 1 in its middle, 0 from its rim outward, smooth. */
export const hill = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx): number => {
  const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  return d >= 1 ? 0 : (1 - d) * (1 - d);
};
/** Half an egg: full in the middle, falling off steeply at the rim. */
export const dome = (x: number, y: number, cx: number, cy: number, rx: number, ry = rx): number => Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2));
/** A ridge along a line, `w` wide. */
export const ridge = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, w: number): number => {
  const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  const d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) / w;
  return d >= 1 ? 0 : (1 - d * d) ** 2;
};

/**
 * Light a painted shape. `h` gives heights in the units of `at`, the tone from 0 to 1 picks a colour of the ramp in
 * flat steps; `soft` above 0 breaks the steps with a little dither. `only` limits it to the pixels it names.
 */
export function model(p: Sheet, at: Pen, h: Height, light: readonly [number, number, number], r: Ramp, opt: { base?: number; gain?: number; soft?: number; only?: (x: number, y: number, c: string) => boolean; shade?: (u: number, v: number) => number } = {}): void {
  const { base = 0.12, gain = 0.95, soft = 0, only, shade } = opt;
  const len = Math.hypot(...light), [lx, ly, lz] = light.map((v) => v / len) as [number, number, number];
  const e = 0.5 / at.k;
  p.map((x, y, o) => {
    if (only && !only(x, y, o)) return undefined;
    const [u, v] = at.back(x + 0.5, y + 0.5);
    const nx = -(h(u + e, v) - h(u - e, v)) / (2 * e), ny = -(h(u, v + e) - h(u, v - e)) / (2 * e);
    const lit = Math.max(0, (nx * lx + ny * ly + lz) / Math.sqrt(nx * nx + ny * ny + 1));
    const t = Math.max(0, Math.min(0.999, base + gain * lit + (shade ? shade(u, v) : 0))) * r.length;
    const i = Math.floor(t);
    return soft > 0 && i + 1 < r.length && dots(x, y, Math.max(0, (t - i - (1 - soft)) / soft)) ? r[i + 1]! : r[i]!;
  });
}

/** Take away crumbs: pixels with fewer than two neighbours of their own colour, twice over. */
export function clean(p: Sheet, times = 2): void {
  for (let n = 0; n < times; n++) {
    const src = p.d.slice();
    const at = (x: number, y: number): string | null => (x < 0 || y < 0 || x >= p.w || y >= p.h ? null : src[y * p.w + x]!);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const c = at(x, y);
      if (c == null) continue;
      const near = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      if (near.filter((v) => v === c).length >= 2) continue;
      const other = near.find((v, i) => v != null && v !== c && near.indexOf(v) !== i);
      if (other && near.filter((v) => v === other).length >= 3 - (near.includes(c) ? 0 : 1)) p.d[y * p.w + x] = other;
    }
  }
}
/** Paint a thing on a sheet of its own, then lay it down with an outline (or none). */
export function piece(p: Sheet, draw: (s: Sheet) => void, ink: string | null = null): void {
  const s = new Sheet(p.w, p.h);
  draw(s);
  if (ink) s.outline(ink);
  p.lay(s);
}
