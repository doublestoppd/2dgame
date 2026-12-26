// The order the standing things of a scene are drawn in: by the bottom edge
// of the hitbox (the feet), so whoever stands lower on the screen is drawn in
// front. Pure: no canvas.

import { PLAYER } from '../core/config';
import type { Game } from '../game/game';
import type { Actor } from '../game/types';

export type Standing = Actor | 'hero' | 'dog';

/** Where the dog's feet are, below its position. */
export const DOG_FEET = 8;

/**
 * Sort `main` (the actors of the main layer that are on screen) in place by
 * their feet and weave the hero and the dog in. On a tie the hero is in front
 * of an actor and the dog is behind the hero. `out` is reused by the caller.
 */
export function sceneOrder(g: Game, main: Actor[], out: Standing[] = []): Standing[] {
  out.length = 0;
  main.sort((p, q) => p.y + p.h - (q.y + q.h));
  const heroY = g.p.y + PLAYER.hitboxH;
  const dogY = g.dog ? g.dog.y + DOG_FEET : Infinity;
  let heroDone = false;
  let dogDone = g.dog === null;
  for (const a of main) {
    const y = a.y + a.h;
    if (!dogDone && dogY < y && (heroDone || dogY < heroY)) {
      out.push('dog');
      dogDone = true;
    }
    if (!heroDone && heroY < y) {
      out.push('hero');
      heroDone = true;
    }
    if (!dogDone && dogY < y) {
      out.push('dog');
      dogDone = true;
    }
    out.push(a);
  }
  if (!dogDone && dogY < heroY) out.push('dog');
  if (!heroDone) out.push('hero');
  if (!dogDone && dogY >= heroY) out.push('dog');
  return out;
}
