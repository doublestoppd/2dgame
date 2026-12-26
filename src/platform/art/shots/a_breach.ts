// The breach: a tall torn almond that leans a little, all hard corners, its edge white-hot, nearly nothing inside.
// Shared by every picture in which it stands. (The eight built gateways are its opposite: round, thick, of stone.)

import { RAMPS, type Sheet } from './kit';
import type { Brush, Env } from './shot';

/** Corners of the opening, 0..1 across and down: a leaning almond, seven unequal hard corners between its two points. */
const LEFT_EDGE = [0.72, 0, 0.34, 0.15, 0.36, 0.26, -0.02, 0.46, 0.22, 0.57, 0.08, 0.74, 0.28, 1] as const;
const RIGHT_EDGE = [0.28, 1, 0.62, 0.86, 0.6, 0.77, 0.98, 0.58, 0.76, 0.46, 1.04, 0.26, 0.72, 0] as const;
/** The crack before it opens, broken at the heights where the corners will be. */
const CRACK = [0.72, 0, 0.42, 0.15, 0.7, 0.28, 0.36, 0.46, 0.6, 0.6, 0.24, 0.74, 0.46, 0.86, 0.28, 1] as const;
/** It runs on above the opening, up into the open sky. */
const TAIL = [0.62, -0.24, 0.98, -0.12, 0.72, 0] as const;

export interface Place { x: number; y: number; w: number; h: number }

/** Corner points; `open` 0..1 is how far the two sides have drawn apart from the crack. */
export function breachPoints(at: Place, open = 1): number[] {
  const mid = (v: number): number => {
    for (let i = 2; i < CRACK.length; i += 2) if (v <= CRACK[i + 1]!) { const a = CRACK[i - 1]!, b = CRACK[i + 1]!; return CRACK[i - 2]! + ((CRACK[i]! - CRACK[i - 2]!) * (v - a)) / (b - a); }
    return 0.28;
  };
  const out: number[] = [];
  const list = [...LEFT_EDGE, ...RIGHT_EDGE.slice(2, -2)];
  for (let i = 0; i < list.length; i += 2) {
    const v = list[i + 1]!, u = mid(v) + (list[i]! - mid(v)) * open;
    out.push(at.x + u * at.w, at.y + v * at.h);
  }
  return out;
}

/** The standing breach. `edge` pixels of `#c77dff` lie inside the white line. */
export function paintBreach(p: Sheet, at: Place, open = 1, edge = 1): void {
  const pts = breachPoints(at, open);
  const c = RAMPS.breach;
  const cx = at.x + at.w * 0.48, cy = at.y + at.h * 0.5;
  const grown = (by: number): number[] => pts.map((v, i) => (i % 2 ? cy + (v - cy) * (1 + (by * 2) / at.h) : cx + (v - cx) * (1 + (by * 2) / Math.max(4, at.w * open))));
  p.poly(grown(1), c[5]);
  p.poly(pts, c[4]);
  p.poly(grown(-edge), c[3]);
  p.poly(grown(-edge - Math.max(1, at.w * 0.06)), c[2]);
  p.poly(grown(-edge - Math.max(2, at.w * 0.14)), c[1]);
  p.poly(grown(-edge - Math.max(3, at.w * 0.24)), c[0]);
}

/** The crack in the sky, `done` 0..1 of the way down from the top of its tail; one point for every row or column it crosses. */
export function crackPoints(at: Place, done: number): [number, number][] {
  const line = [...TAIL.slice(0, -2), ...CRACK], out: [number, number][] = [];
  const top = TAIL[1], end = at.y + at.h * (top + (1 - top) * done);
  for (let i = 2; i < line.length; i += 2) {
    const [x0, y0, x1, y1] = [at.x + line[i - 2]! * at.w, at.y + line[i - 1]! * at.h, at.x + line[i]! * at.w, at.y + line[i + 1]! * at.h];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k < n; k++) { const y = y0 + ((y1 - y0) * k) / n; if (y > end) return out; out.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y)]); }
  }
  return out;
}

/** Slow specks falling DOWN inside it. */
export function breachSpecks(b: Brush, e: Env, at: Place, n: number): void {
  b.motes(n, 17, 4.5, (k, die) => {
    const v = 0.14 + k * 0.72, half = 0.24 * Math.sin(v * Math.PI);
    return { x: at.x + at.w * (0.48 + (die(1) - 0.5) * 2 * half), y: at.y + at.h * v, color: die(2) < 0.4 ? RAMPS.breach[4] : RAMPS.breach[3] };
  });
  void e;
}
