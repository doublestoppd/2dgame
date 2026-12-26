// Guardians draw themselves. This stands between their hand and the paper:
// a blow squashes them, a gathering blow makes them crouch and tremble, a roar
// makes them swell, and while an entrance shows them in another shape they are
// not drawn at all. Only the picture bends; where they are does not change.

import type { Game } from '../../../game/game';
import type { Actor, Draw } from '../../../game/types';
import type { SpriteOpts } from '../../art';
import { effects } from '../hooks';
import { rim } from '../danger';
import { gathering } from './guards';

const roars = new WeakMap<Actor, number>();
/** It swells and shakes from now for `n` frames (a new phase, waking up). */
export const roar = (a: Actor, g: Game, n: number): void => void roars.set(a, g.feel.tick + n);
const stands = new WeakMap<Actor, number>();
/** An effect stands in for a sleeping guardian for `n` frames from now (0: no longer). */
export const standIn = (a: Actor, g: Game, n: number): void => void stands.set(a, g.feel.tick + n);
const NOTHING = (): void => {};

const bent: SpriteOpts = {};
function pose(a: Actor, g: Game, o: SpriteOpts): SpriteOpts {
  const q = effects.body(g, a, o);
  if (q.grow || a.frozen > 0) return q;
  const t = g.feel.tick;
  const k = gathering(a, g);
  const left = (roars.get(a) ?? 0) - t;
  if (k < 0 && left <= 0) return q;
  const r = Object.assign(bent, o, q);
  r.push = undefined;
  const beat = t % 4 < 2 ? 1 : -1;
  if (left > 0) {
    r.grow = left > 6 ? [2 + beat, 3] : [1, -1];
    r.push = [beat, 0];
  } else {
    // Down, down, trembling ... and up, just before it strikes.
    r.grow = k < 0.25 ? [1, -1] : k < 0.82 ? [2, -2] : [-1, 2];
    if (k > 0.45 && k < 0.82) r.push = [beat, 0];
    // (White only in the last third: before that the light it draws in is the sign.)
    if (k < 0.66 && a.flash <= 0) r.flash = false;
  }
  return r;
}

/** The pen a guardian draws itself with. */
export function penFor<T extends Draw>(g: Game, a: Actor, d: T): T {
  if (!effects.on || a.dead) return d;
  if (a.state === 'sleep' && (stands.get(a) ?? 0) > g.feel.tick) return { ...d, sprite: NOTHING, rect: NOTHING };
  const winds = gathering(a, g) >= 0;
  return { ...d, sprite: (id: string, frame: number, x: number, y: number, o?: SpriteOpts) => {
    if (id !== a.sprite) return d.sprite(id, frame, x, y, o as never);
    const q = pose(a, g, o ?? {});
    if (winds && (o?.alpha ?? 1) > 0.5) rim(d.sprite as never, id, frame, x, y, q);
    d.sprite(id, frame, x, y, q as never);
  } };
}
