// The shapes of attack: one description for the blow and for its mark on the
// floor, so that what is painted red is exactly what hurts.

import { PLAYER } from '../../core/config';
import { TERRAIN } from '../../core/mapFormat';
import type { Game } from '../game';
import { inBox, type Body, type Meets } from '../harm';
import type { Actor } from '../types';
import { heroX, heroY } from './turns';

export interface Shape {
  /** disc: r. lane: from (x, y) along (ax, ay), r long, w wide. wedge: r, w = half its opening in radians. ring: from r0 to r, with a gap of half width w round (ax, ay). */
  k: 'disc' | 'lane' | 'wedge' | 'ring';
  x: number;
  y: number;
  ax: number;
  ay: number;
  r: number;
  w: number;
  r0: number;
}
export const disc = (x: number, y: number, r: number): Shape => ({ k: 'disc', x, y, ax: 1, ay: 0, r, w: 0, r0: 0 });
export const lane = (x: number, y: number, ax: number, ay: number, r: number, w: number): Shape => ({ k: 'lane', x, y, ax, ay, r, w, r0: 0 });
export const wedge = (x: number, y: number, ax: number, ay: number, r: number, degrees: number): Shape => ({ k: 'wedge', x, y, ax, ay, r, w: (degrees * Math.PI) / 360, r0: 0 });
export const ring = (x: number, y: number, r0: number, r: number, ax = 1, ay = 0, gap = 0): Shape => ({ k: 'ring', x, y, ax, ay, r, w: (gap * Math.PI) / 360, r0 });

/** Is the point (dx, dy) from the middle of the shape inside it, `pad` pixels generously? */
export function within(s: Shape, dx: number, dy: number, pad = 0): boolean {
  if (s.k === 'lane') {
    const along = dx * s.ax + dy * s.ay;
    return along >= -pad && along <= s.r + pad && Math.abs(dy * s.ax - dx * s.ay) <= s.w / 2 + pad;
  }
  const d = Math.hypot(dx, dy);
  if (d > s.r + pad) return false;
  if (s.k === 'disc') return true;
  const off = d < 0.01 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * s.ax + dy * s.ay) / d)));
  if (s.k === 'wedge') return off <= s.w + (d < 1 ? Math.PI : pad / d);
  return d >= s.r0 - pad && (s.w === 0 || off >= s.w - pad / Math.max(1, d));
}

/** Half of what of him counts: his middle and a little round it. Whoever stands beside the red is safe. */
export const HERO_PAD = 3;
/** For `g.harm`: is he, or his echo, in this shape, with nothing solid between? */
export const meets = (g: Game, s: Shape) => (b: Spot): boolean => within(s, b.cx - s.x, b.cy - s.y, HERO_PAD) && clearLine(g, s.x, s.y, b.cx, b.cy);
export type Spot = Pick<Body, 'cx' | 'cy'>;
export const heroIn = (g: Game, s: Shape): boolean => within(s, heroX(g) - s.x, heroY(g) - s.y, HERO_PAD);

/** Nothing solid between two points? */
export function clearLine(g: Game, x0: number, y0: number, x1: number, y1: number): boolean {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
  for (let i = 1; i < n; i++) if (g.terrainAtPx(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n) === TERRAIN.solid) return false;
  const lx = Math.min(x0, x1);
  const hx = Math.max(x0, x1);
  const ly = Math.min(y0, y1);
  const hy = Math.max(y0, y1);
  for (const a of g.actors) {
    if (!a.solid || a.off || a.dead || a.remove || a.team === 'enemy' || a.x > hx || a.x + a.w < lx || a.y > hy || a.y + a.h < ly) continue;
    for (let i = 1; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + ((y1 - y0) * i) / n;
      if (x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h) return false;
    }
  }
  return true;
}
/** How far a body gets along a line before something stops it, at most `max`. */
export function reach(a: Actor, g: Game, ax: number, ay: number, max: number, mover: 'ground' | 'fly' | 'swim'): number {
  const r = g.room;
  for (let d = 4; d <= max; d += 4) {
    const x = a.x + ax * d;
    const y = a.y + ay * d;
    if (g.blocked(x, y, a.w, a.h, mover, a) || (r && (x < r.x || y < r.y || x + a.w > r.x + r.w || y + a.h > r.y + r.h))) return d - 4;
  }
  return max;
}
/** The nearest place to (x, y), on the way back to where it is now, on which this body can stand. */
export function landing(a: Actor, g: Game, x: number, y: number, mover: 'ground' | 'fly' | 'swim'): { x: number; y: number } {
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  const n = Math.max(1, Math.ceil(Math.hypot(x - cx, y - cy) / 4));
  const r = g.room;
  const edge = g.screens ? 1 : 16;
  for (let i = n; i > 0; i--) {
    const px = cx + ((x - cx) * i) / n - a.w / 2;
    const py = cy + ((y - cy) * i) / n - a.h / 2;
    if (r && (px < r.x + edge || py < r.y + edge || px + a.w > r.x + r.w - edge || py + a.h > r.y + r.h - edge)) continue;
    if (!g.blocked(px, py, a.w, a.h, mover, a)) return { x: px + a.w / 2, y: py + a.h / 2 };
  }
  return { x: cx, y: cy };
}
/** For `g.harm`: whoever touches its body. */
export const touch = (a: Actor, pad = 0): Meets => inBox(a.x - pad, a.y - pad, a.w + pad * 2, a.h + pad * 2);
export const touching = (a: Actor, g: Game, pad = 0): boolean => a.x - pad < g.p.x + PLAYER.hitboxW && a.x + a.w + pad > g.p.x && a.y - pad < g.p.y + PLAYER.hitboxH && a.y + a.h + pad > g.p.y;
