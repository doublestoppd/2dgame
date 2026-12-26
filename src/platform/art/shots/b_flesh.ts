// Fingers, hands and the dog's head from the side, large: shared by the pictures of Oswin and the dog.

import { dots, hash, INK, mix, smooth, Sheet, type Ramp } from './kit';
import type { Brush } from './shot';

/** Points moved by (dx, dy), so that a drawing can be thought out in screen pixels and painted on a larger sheet. */
export const off = (pts: readonly number[], dx: number, dy: number): number[] => pts.map((v, i) => v + (i % 2 ? dy : dx));

/** A separate piece: painted on its own sheet, given an outline, then laid on the picture. */
export function piece(p: Sheet, draw: (s: Sheet) => void, ink: string | null = INK): void {
  const t = new Sheet(p.w, p.h);
  draw(t);
  if (ink) t.outline(ink);
  p.lay(t);
}
/** Only the pixels inside a smooth shape, painted by `c`. */
export function area(p: Sheet, pts: readonly number[], c: (x: number, y: number, o: string) => string | null | undefined): void {
  const t = new Sheet(p.w, p.h);
  t.blob(pts, '#000000');
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const o = p.get(x, y); if (o && t.get(x, y)) { const v = c(x, y, o); if (v) p.px(x, y, v); } }
}

export interface Finger {
  /** Knuckle to tip. */
  pts: readonly number[];
  w: readonly number[];
  /** Which end pieces show a nail: 1 above the tip, -1 below, 0 none. */
  nail?: 0 | 1 | -1;
  /** Ink on the last joint. */
  stain?: string;
  /** Places along it (0..1) where the skin folds. */
  joints?: readonly number[];
}
/** One finger with its own outline: light along the side `up`, shade along the other, folds at the joints. */
export function finger(p: Sheet, f: Finger, r: Ramp, ink: string = INK, up: 1 | -1 = 1): void {
  piece(p, (s) => {
    s.stroke(f.pts, f.w, r[2]!);
    const line = smooth(f.pts);
    const n = line.length / 2;
    const w = (u: number): number => { const q = u * (f.w.length - 1), i = Math.min(f.w.length - 2, Math.floor(q)); return f.w[i]! + (f.w[i + 1]! - f.w[i]!) * (q - i); };
    const at = (u: number): [number, number, number, number] => {
      const i = Math.max(1, Math.min(n - 2, Math.round(u * (n - 1))));
      const dx = line[i * 2 + 2]! - line[i * 2 - 2]!, dy = line[i * 2 + 3]! - line[i * 2 - 1]!, l = Math.hypot(dx, dy) || 1;
      return [line[i * 2]!, line[i * 2 + 1]!, (dy / l) * up, (-dx / l) * up];
    };
    // A rounded tip.
    s.ell(line[n * 2 - 2]!, line[n * 2 - 1]!, w(1) / 2 + 0.3, w(1) / 2 + 0.3, r[2]!);
    const mask = s.d.slice();
    const side = (from: number, to: number, a: number, wd: number, c: string): void => {
      const q: number[] = [];
      for (let u = from; u <= to; u += 0.1) { const [x, y, nx, ny] = at(u); q.push(x + nx * w(u) * a, y + ny * w(u) * a); }
      s.stroke(q, [wd * 0.7, wd, wd * 0.6], c);
    };
    side(0, 1, -0.36, w(0.5) * 0.4, r[1]!);
    side(0.05, 0.92, 0.3, w(0.5) * 0.26, r[3]!);
    if (f.stain) for (let i = 0; i < s.d.length; i++) {
      // A smear on the pad and up the side of the last joint, as from a pen: not paint on the nail.
      const [x, y] = [i % s.w, Math.floor(i / s.w)], [tx, ty, nx, ny] = at(0.8);
      const d = Math.hypot(x - tx + nx * w(1) * 0.42, y - ty + ny * w(1) * 0.42);
      if (s.d[i] && d < w(1) * 0.72 + (hash(x, y, 3) - 0.5) * 1.6) s.d[i] = mix(s.d[i]!, f.stain, d < w(1) * 0.4 ? 0.8 : 0.5);
    }
    for (const j of f.joints ?? []) { const [x, y, nx, ny] = at(j), k = w(j); s.line(x + nx * k * 0.45, y + ny * k * 0.45, x + nx * k * 0.05, y + ny * k * 0.05, r[1]!); }
    if (f.nail) { const [x, y, nx, ny] = at(0.94), k = w(1) * 0.32 * f.nail; s.ell(x + nx * k, y + ny * k, 1.7, 1.3, mix(r[3]!, '#fff4e6', 0.45)); }
    for (let i = 0; i < s.d.length; i++) if (!mask[i]) s.d[i] = null;
  }, ink);
}

/**
 * A flat round of colour in a layer that is drawn every frame. `soft`: that many pixels of its edge are broken into
 * dots, thinner outwards, so that light ends in the air and not on a rim.
 */
export function disc(b: Brush, x: number, y: number, r: number, c: string, alpha?: number, soft = 0): void {
  const inner = r - soft;
  for (let j = -r; j <= r; j++) {
    const h = Math.round(Math.sqrt((r + 0.4) ** 2 - j * j)), n = Math.abs(j) > inner ? -1 : Math.round(Math.sqrt((inner + 0.4) ** 2 - j * j));
    if (n >= 0) b.rect(x - n, y + j, n * 2 + 1, 1, c, alpha);
    for (let i = n + 1; i <= h; i++) for (const s of i ? [-1, 1] : [1]) if (dots(x + i * s, y + j, 0.92 - ((Math.hypot(i, j) - inner) / (soft + 0.5)) * 0.8)) b.px(x + i * s, y + j, c, alpha);
  }
}
/**
 * Light from a point: three flat steps towards `c` with clean borders (dots on a face look like dirt); and a clean
 * line of `edge` where a shape ends towards it.
 */
export function lightFrom(t: Sheet, cx: number, cy: number, reach: number, edge: string, c: string, most = 0.42): void {
  const src = t.d.slice(), memo = new Map<string, string>();
  const solid = (x: number, y: number): boolean => x < 0 || y < 0 || x >= t.w || y >= t.h || src[y * t.w + x] != null;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    const v = src[y * t.w + x];
    if (!v) continue;
    const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - d / reach);
    const st = Math.min(3, Math.floor(near * 3.6));
    if (st > 0) { const key = `${v}${st}`; let m = memo.get(key); if (!m) memo.set(key, (m = mix(v, c, (Math.min(3, st) / 3) * most))); t.d[y * t.w + x] = m; }
    const open = (Math.abs(dx) > d * 0.36 && !solid(x + Math.sign(dx), y)) || (Math.abs(dy) > d * 0.36 && !solid(x, y + Math.sign(dy)));
    if (near > 0.08 && open) t.d[y * t.w + x] = near > 0.36 ? edge : mix(v, edge, 0.3 + near);
  }
}
