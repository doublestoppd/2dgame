// Bells that open something when they are rung together. One strike rings one
// bell, and he cannot strike twice within a tenth of a second: the other blow
// has to come from his echo.

import type { Game } from './game';
import type { Actor, Behavior } from './types';

/** All bells of a set struck within this many seconds sound the chord. */
export const TOGETHER = 0.1;
/** How long the others of a set hum along with one that is struck alone. */
export const HUM = 1;
/** How long a bell swings. */
export const RING = 0.9;

const setOf = (a: Actor): string => String(a.props.set ?? '');
export const isHand = (a: Actor): boolean => a.props.look === 'hand';
/** The bells of a set, hidden ones too, in the order of the map. */
export const bellsOf = (g: Game, set: string): Actor[] => g.actors.filter((o) => o.type === 'bell' && !o.remove && setOf(o) === set);
/** Is there a hood over it right now? */
export function hooded(a: Actor, g: Game): boolean {
  const cover = String(a.props.cover ?? '');
  return cover !== '' && !g.cond(cover);
}

export const BELL: Behavior = {
  init(a) {
    // (The hands of Vaelkor hang in the air: he walks under them.)
    a.solid = !isHand(a);
    a.sprite = isHand(a) ? 'hand' : 'bell';
  },
  hit(a, g, hit) {
    // (What only washes over a room is not aimed at it.)
    if (hit.spell === 'revelation' || hit.spell === 'blink') return;
    const x = a.x + a.w / 2;
    const y = a.y + a.h / 2;
    const say = (kind: string, sound: string, power = 1): void => {
      g.sfx.push(sound);
      g.emit('bell', x, y, { kind, who: 'thing', mat: 'metal', actor: a, power });
    };
    // Anything but the wand itself only makes it tick.
    if (hit.by === undefined) {
      if (g.time - Number(a.d.ticked ?? -9) < 0.15) return true;
      a.d.ticked = g.time;
      say('tick', 'bell_tick', 0.5);
      return true;
    }
    if (hooded(a, g)) {
      a.d.thud = g.time;
      say('hood', 'bell_hood', 0.5);
      return true;
    }
    if (a.d.rung === g.time) return true;
    a.d.rung = g.time;
    a.d.by = hit.by;
    const all = bellsOf(g, setOf(a));
    // (Bells that hang side by side would fit into one strike: it still takes two who strike.)
    if (all.length > 1 && all.some((o) => o.d.by !== hit.by) && all.every((o) => g.time - Number(o.d.rung ?? -9) <= TOGETHER)) {
      for (const o of all) o.d.chord = g.time;
      g.setFlag(setOf(a));
      say('chord', 'bell_chord', 2);
      return true;
    }
    say('one', all.indexOf(a) % 2 === 0 ? 'bell_a' : 'bell_b');
    if (!g.flag(setOf(a))) for (const o of all) if (o !== a) o.d.hum = g.time;
    return true;
  },
};

/** Which picture: struck, humming along, under its hood, at rest. */
export function bellState(a: Actor, g: Game): 'ring' | 'hum' | 'hood' | 'rest' {
  if (hooded(a, g)) return 'hood';
  if (g.time - Number(a.d.rung ?? -9) < RING) return 'ring';
  return g.time - Number(a.d.hum ?? -9) < HUM ? 'hum' : 'rest';
}

