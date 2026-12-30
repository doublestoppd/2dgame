// Whatever hurts by where one stands. The hero is not alone: his echo may
// stand there too, and it is hurt by the same things in the same way.
//
// Everything that hurts goes through here (tests/echo_harm.test.ts reads the
// sources and complains about anybody else who calls `Game.hurt`):
//
//   g.harm(dmg, from, inBox(x, y, w, h))     a body, a blade, a wall, a beam
//   g.harm(dmg, from, inCircle(x, y, r))     a slam, a blast, a falling stone
//   g.harm(dmg, from, (b) => ...)            any other shape (b.echo: it is asked about the echo)
//   g.harm(dmg, from, shape, a.d)            an attack that lasts (a ring, a dash) and hurts each of them once
//
// A blow of 0 only asks who stands there: it hurts nobody (a push, a hold).
//
// `from` is where it comes from (he is thrown away from there). Shots are seen
// to by the engine. `Game.hurt` alone is for what only he can do: fall, wade.

import { PLAYER } from '../core/config';
import { hurtEcho } from './echo';
import type { Game } from './game';

/** The hitbox of somebody who can be hurt, and its middle. */
export interface Body { x: number; y: number; w: number; h: number; cx: number; cy: number; echo: boolean }
export type Meets = (b: Body) => boolean;
type Spot = { x: number; y: number };

const body = (o: Spot, echo = false): Body => ({ echo, x: o.x, y: o.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH, cx: o.x + PLAYER.hitboxW / 2, cy: o.y + PLAYER.hitboxH / 2 });

export const inBox = (x: number, y: number, w: number, h: number): Meets => (b) => b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y;
/** By the middle of the body, as slams and blasts are measured. */
export const inCircle = (x: number, y: number, r: number): Meets => (b) => Math.hypot(b.cx - x, b.cy - y) < r;

/** Whom an attack that lasts has struck already. One mark for each: he may be struck long before his echo. */
export type Struck = Record<string, number | string | boolean>;
/** The attack begins anew. */
export function fresh(d: Struck): void {
  d.got = d.gotEcho = false;
}

/**
 * Hurt everybody it meets: him and his echo. True when it met him.
 * With `once` (the attack's own memory) nobody is struck twice before `fresh`. Him it has not struck while he rolls.
 */
export function harm(g: Game, dmg: number, from: Spot | ((b: Body) => Spot), meets: Meets, once?: Struck): boolean {
  const at = (b: Body): Spot => (typeof from === 'function' ? from(b) : from);
  // (Both are asked before anybody is thrown about.)
  const [h, e] = [body(g.p), g.echo ? body(g.echo, true) : null];
  const [his, its] = [once?.got !== true && meets(h), e !== null && once?.gotEcho !== true && meets(e)];
  if (once && his && g.p.dodgeT <= 0) once.got = true;
  if (once && its) once.gotEcho = true;
  if (his) g.hurt(dmg, at(h).x, at(h).y);
  if (its && g.echo) hurtEcho(g, dmg, at(e!).x, at(e!).y);
  return his;
}

/** A shot hurts one of them, whichever it meets, and stops there. True when it met one. */
export function shotMeets(g: Game, s: { x: number; y: number; vx: number; vy: number; r: number; dmg: number }): boolean {
  const meets = inBox(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  if (meets(body(g.p))) g.hurt(s.dmg, s.x - s.vx, s.y - s.vy);
  else if (g.echo && meets(body(g.echo))) hurtEcho(g, s.dmg, s.x - s.vx, s.y - s.vy);
  else return false;
  return true;
}
