// A creature that keeps a shield toward whomever it goes for (`faceShield` in
// the enemy lists): a blow lands only from behind. It turns slowly, so he can
// let it lunge past and strike before it has turned; or it follows an echo.

import { TILE } from '../core/config';
import { cellIndex, TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { angerAt } from './echo';
import { openNow } from './foes/answers';
import { codeOf } from './foes/cast';
import { FACE, type Game } from './game';
import type { Actor, Hit } from './types';

/** Seconds it takes to turn its shield to another side. */
export const SHIELD_TURN = 0.7;
/** A blow lands when it comes from behind, more or less (cosine of the angle between the blow and the way it looks). */
const FROM_BEHIND = 0.5;

/** Turn toward (x, y), the way to the one it goes for. */
export function turnShield(a: Actor, to: { x: number; y: number }, dt: number): void {
  // (Made of moves: the side of its picture goes with the shield.)
  if (a.facing === 'left' || a.facing === 'right') a.d.side = a.facing === 'left' ? -1 : 1;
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
  if (a.def?.faceShield !== true || !hit || openNow(a, g) || (hit.spell && codeOf(a).past?.includes(hit.spell))) return false;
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

/** Seconds from the edge to the bottom. */
export const PLUNGE = 0.45;

/** It lunges without looking where it runs (`fallsIn`): has it run out over a pit? Then down it goes. */
export function ranIn(a: Actor, g: Game): boolean {
  if (a.def?.fallsIn !== true || ![a.h / 2, a.h - 2].some((y) => g.terrainAtPx(a.x + a.w / 2, a.y + y) === TERRAIN.pit)) return false;
  a.d.plunge = g.time;
  a.d.tele = false;
  g.sfx.push('fall');
  return true;
}

/** On its way down: it hurts nobody and nothing hurts it any more. True while (and after) it falls. */
export function plunging(a: Actor, g: Game): boolean {
  if (a.d.plunge === undefined) return false;
  if (g.time - Number(a.d.plunge) >= PLUNGE) g.kill(a);
  return true;
}

/** Does it stand in a doorway of its room, or on the tile before it? */
export function inDoorway(a: Actor, g: Game): boolean {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return false;
  const [tx, ty] = [Math.floor((a.x + a.w / 2) / TILE), Math.floor((a.y + a.h / 2) / TILE)];
  const [l, t, w, h] = [r.x / TILE, r.y / TILE, r.x / TILE + r.w / TILE - 1, r.y / TILE + r.h / TILE - 1];
  if (tx <= l || ty <= t || tx >= w || ty >= h) return true;
  const way = (x: number, y: number): boolean => g.actors.some((o) => o.type === 'door' && !o.off && Math.round(o.homeX / TILE) === x && Math.round(o.homeY / TILE) === y) || g.map.collision[cellIndex(g.map, x, y)] !== TERRAIN.solid;
  return (tx === l + 1 && way(l, ty)) || (tx === w - 1 && way(w, ty)) || (ty === t + 1 && way(tx, t)) || (ty === h - 1 && way(tx, h));
}
