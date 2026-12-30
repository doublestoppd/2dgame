// The order the standing things of a scene are drawn in: by the bottom edge
// of the hitbox (the feet), so whoever stands lower on the screen is drawn in
// front. Pure: no canvas.

import { PLAYER } from '../core/config';
import type { Game } from '../game/game';
import type { Actor } from '../game/types';

export type Standing = Actor | 'hero' | 'dog' | 'echo';

/** Where the dog's feet are, below its position. */
export const DOG_FEET = 8;

/** What lies flat on the floor (the wall a guard has let fall) lies under everybody who stands about there. */
const foot = (a: Actor): number => a.y + a.h - (a.d?.lies === true ? 40 : 0);

/**
 * Sort `main` (the actors of the main layer that are on screen) in place by
 * their feet and weave the hero and the dog in. On a tie the hero is in front
 * of an actor and the dog is behind the hero. `out` is reused by the caller.
 */
export function sceneOrder(g: Game, main: Actor[], out: Standing[] = []): Standing[] {
  out.length = 0;
  main.sort((p, q) => foot(p) - foot(q));
  const heroY = g.p.y + PLAYER.hitboxH;
  // In a boss fight the dog never covers the hero, whose place the player must be able to read.
  // Nor does he when the two pictures lie over each other: the player looks at the hero.
  const fight = (g.boss !== null && !g.boss.dead) || (g.dog !== null && Math.abs(g.dog.x + 2 - g.p.x) < 12 && Math.abs(g.dog.y - 2 - g.p.y) < 14);
  const dogY = g.dog ? Math.min(g.dog.y + DOG_FEET, fight ? heroY - 0.01 : Infinity) : Infinity;
  let heroDone = false;
  let dogDone = g.dog === null;
  for (const a of main) {
    const y = foot(a);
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
  if (g.echo) {
    // His echo takes its place by its feet; where the two stand in each other he is in front.
    const echoY = g.echo.y + PLAYER.hitboxH;
    const under = Math.abs(g.echo.x - g.p.x) < 12 && Math.abs(echoY - heroY) < 14;
    const y = under ? Math.min(echoY, heroY) : echoY;
    const at = out.findIndex((it) => (it === 'hero' ? heroY >= y : it === 'dog' ? dogY > y : it !== 'echo' && it.y + it.h > y));
    out.splice(at < 0 ? out.length : at, 0, 'echo');
  }
  return out;
}
