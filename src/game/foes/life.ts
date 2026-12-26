// What creatures do before they know that he is there, how they notice him,
// and what wakes them.

import type { Game } from '../game';
import type { Actor } from '../types';
import { D, target } from './parts';
import { special } from './answers';
import { heroX, heroY, midX, midY, mustRise, type FoeWorld } from './turns';

/** A blow, a spell, a bang, the bark of the dog: sleepers within `r` wake, the timid duck. */
export function noise(g: Game, x: number, y: number, r: number): void {
  for (const a of g.actors) {
    if (a.type !== 'enemy' || !a.def?.moves || a.dead || a.off || Math.hypot(midX(a) - x, midY(a) - y) > r) continue;
    if (a.d.asleep === true) wake(a, g);
    else if (a.def.timid && a.state === 'idle' && g.time > D(a, 'no_duck')) {
      a.d.no_duck = g.time + 3;
      special(a, 'duck', 0.5, 'duck');
    }
  }
}
export function wake(a: Actor, g: Game): void {
  a.d.asleep = false;
  a.d.saw = true;
  g.pop(midX(a), a.y - 4, '~spark', '#ffffff');
}
/** Out of its hiding: from now on it is there. */
export function rise(a: Actor, g: Game): void {
  a.d.hid = a.d.under = a.d.mask = false;
  a.d.show = false;
  a.d.saw = true;
  a.d.risen = true;
  g.sfx.push('emerge');
  for (let i = 0; i < 5; i++) g.pop(midX(a), a.y + a.h - 2, '~puff', '#c9bca1');
}

/** Has it noticed him by now? Called every frame until it has. */
export function notices(a: Actor, g: Game, w: FoeWorld, dt: number): boolean {
  const def = a.def!;
  const to = target(a, g);
  const life = def.life;
  // (A blow or a spell has unmasked it: from then on it is like one that has risen.)
  const start = a.d.risen === true || (life?.start === 'mask' && a.d.mask !== true) ? 'awake' : (life?.start ?? 'awake');
  if (a.d.saw === true && (start === 'awake' || start === 'asleep')) return true;
  const hides = a.d.hid === true || a.d.mask === true;
  if (hides || a.d.asleep === true) {
    // By itself after 4 s with him near, and as soon as nobody else is left.
    // (For him alone: his echo wakes nobody who lies in wait.)
    const far = Math.hypot(heroX(g) - midX(a), heroY(g) - midY(a));
    a.d.nearT = far < 90 && !g.p.hidden ? D(a, 'nearT') + dt : 0;
    const come = a.d.saw === true || D(a, 'nearT') > 4 || mustRise(g, w) || (far < (life?.wake ?? 28) && !g.p.hidden && g.time - w.enter > 0.6);
    if (!come) return false;
    if (hides) rise(a, g);
    else wake(a, g);
    return true;
  }
  const sight = (def.sight ?? 80) * (1 - g.ring('shadows'));
  if (to.dist >= sight || g.p.hidden) {
    a.d.nearT = 0;
    return false;
  }
  a.d.nearT = D(a, 'nearT') + dt;
  return D(a, 'nearT') > (to.dist < 48 ? 0.2 : D(a, 'slow'));
}
