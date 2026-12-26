// A creature that keeps a shield toward whomever it goes for (`faceShield` in
// the enemy lists): a blow lands only from behind. It turns slowly, so he can
// let it lunge past and strike before it has turned; or it follows an echo.

import type { Facing } from '../core/movement';
import { angerAt } from './echo';
import { FACE, type Game } from './game';
import type { Actor, Hit } from './types';

/** Seconds it takes to turn its shield to another side. */
export const SHIELD_TURN = 0.7;
/** A blow lands when it comes from behind, more or less (cosine of the angle between the blow and the way it looks). */
const FROM_BEHIND = 0.5;

/** Turn toward (x, y), the way to the one it goes for. */
export function turnShield(a: Actor, to: { x: number; y: number }, dt: number): void {
  const want: Facing = Math.abs(to.x) > Math.abs(to.y) ? (to.x < 0 ? 'left' : 'right') : to.y < 0 ? 'up' : 'down';
  if (want === a.facing) {
    a.d.turn = 0;
    return;
  }
  a.d.turn = Number(a.d.turn ?? 0) + dt;
  if (Number(a.d.turn) < SHIELD_TURN) return;
  a.facing = want;
  a.d.turn = 0;
}

/** Does this blow meet the shield? */
export function shielded(a: Actor, g: Game, hit: Hit | null): boolean {
  if (a.def?.faceShield !== true || !hit) return false;
  // (Telekinesis pulls: it still comes from where he stands.)
  const d = hit.spell === 'telekinesis' ? FACE[g.p.facing] : { x: hit.kx, y: hit.ky };
  const l = Math.hypot(d.x, d.y);
  const f = FACE[a.facing];
  return l === 0 || (d.x * f.x + d.y * f.y) / l <= FROM_BEHIND;
}

/** It rings off. Lightning runs through the metal and stuns it all the same. */
export function shieldHit(a: Actor, g: Game, hit: Hit): void {
  if (hit.spell === 'lightning') a.stun = Math.max(a.stun, 1.2);
  if (hit.by !== 'echo' && hit.dmg > 0) angerAt(a, g);
  g.sfx.push('shield_clang');
}
