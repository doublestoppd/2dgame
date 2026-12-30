// Bells that open something when they are rung together. One strike rings one
// bell, and he cannot strike twice within a tenth of a second: the other blow
// has to come from his echo.
//
// A bell that hangs by itself (no `set`, or the only one of it) opens at one ring, and a hand on it does as well as the
// wand. Some are answered: a while after it has rung another bell is heard, far off and lower, in no place that he can
// see. `flag` is set by the ring, `heard` once the answer has been heard to its end.

import type { Game } from './game';
import type { Actor, Behavior } from './types';

/** All bells of a set struck within this many seconds sound the chord. */
export const TOGETHER = 0.1;
/** How long the others of a set hum along with one that is struck alone. */
export const HUM = 1;
/** How long a bell swings. */
export const RING = 0.9;

/** Seconds from one stroke of an answer to the next, and how long the last one is listened to. */
export const STROKE = { gap: 1.1, last: 0.9 };

const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
const setOf = (a: Actor): string => str(a, 'set');
export const isHand = (a: Actor): boolean => a.props.look === 'hand';
/** The bells of a set, hidden ones too, in the order of the map. */
export const bellsOf = (g: Game, set: string): Actor[] => g.actors.filter((o) => o.type === 'bell' && !o.remove && setOf(o) === set);
/** Does it hang by itself? Then he can ring it by hand, and one ring is enough. */
export const alone = (a: Actor, g: Game): boolean => !isHand(a) && (setOf(a) === '' || bellsOf(g, setOf(a)).length === 1);
/** Is the answer to this bell still to come, or being given? */
export const answering = (a: Actor): boolean => a.d.answerAt !== undefined;
const LOOKS: Readonly<Record<string, string>> = { hand: 'hand', post: 'post_bell', wall: 'gate_bell' };
/** Is there a hood over it right now? */
export function hooded(a: Actor, g: Game): boolean {
  const cover = String(a.props.cover ?? '');
  return cover !== '' && !g.cond(cover);
}

export const BELL: Behavior = {
  init(a) {
    // (The hands of Vaelkor hang in the air: he walks under them.)
    a.solid = !isHand(a);
    a.sprite = LOOKS[str(a, 'look')] ?? 'bell';
  },
  // (The answer comes in its own time, wherever on this map he is by then.)
  update(a, g) {
    if (a.d.answerAt === undefined) return;
    const said = Number(a.d.said ?? 0);
    const all = Math.max(1, Number(a.props.strokes ?? 1) || 1);
    if (said < all) {
      if (g.time < Number(a.d.answerAt) + said * STROKE.gap) return;
      a.d.said = said + 1;
      const far = str(a, 'answer');
      g.sfx.push(far);
      return;
    }
    if (g.time < Number(a.d.answerAt) + (all - 1) * STROKE.gap + STROKE.last) return;
    delete a.d.answerAt;
    if (counts(a, g)) g.setFlag(str(a, 'heard'));
  },
  interact(a, g) {
    if (!alone(a, g)) return false;
    ringOne(a, g);
    return true;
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
    a.d.by = hit.by;
    if (alone(a, g)) {
      ringOne(a, g);
      return true;
    }
    a.d.rung = g.time;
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

/** Does ringing it change anything by now? */
const counts = (a: Actor, g: Game): boolean => g.cond(a.props.when);

/** A bell by itself has been struck, or taken by the rope. */
function ringOne(a: Actor, g: Game): void {
  const thud = hooded(a, g);
  a.d[thud ? 'thud' : 'rung'] = g.time;
  g.sfx.push(thud ? 'bell_hood' : a.props.look === 'wall' ? 'bell_gate' : 'bell_a');
  g.emit('bell', a.x + a.w / 2, a.y + a.h / 2, { kind: thud ? 'hood' : 'one', who: 'thing', mat: 'metal', actor: a, power: thud ? 0.5 : 1 });
  if (thud) return;
  if (counts(a, g)) {
    g.setFlag(setOf(a));
    g.setFlag(str(a, 'flag'));
  }
  if (str(a, 'answer') === '' || answering(a) || !g.cond(a.props.answerIf)) return;
  a.d.answerAt = g.time + (Number(a.props.after ?? 3) || 3);
  a.d.said = 0;
}

/** ["bell", id, how]: it rings as if he had done it, or only moves a little. `skip`: only what stays is done. */
export function ringBell(g: Game, id: string, how: 'ring' | 'swing', skip: boolean): void {
  const a = g.actors.find((o) => o.type === 'bell' && o.id === id && !o.remove);
  if (!a) return;
  if (how === 'swing') a.d.rung = skip ? -9 : g.time;
  else if (!skip) ringOne(a, g);
  else if (counts(a, g)) for (const k of ['set', 'flag', 'heard']) g.setFlag(str(a, k));
}

/** Bells go on by themselves while people talk: called every frame of a scene. */
export function bellsInScene(g: Game): void {
  for (const a of g.actors) if (a.type === 'bell' && !a.off && !a.remove) BELL.update!(a, g, 0);
}

/** Which picture: struck, humming along, under its hood, at rest. */
export function bellState(a: Actor, g: Game): 'ring' | 'hum' | 'hood' | 'rest' {
  if (hooded(a, g)) return 'hood';
  if (g.time - Number(a.d.rung ?? -9) < RING) return 'ring';
  return g.time - Number(a.d.hum ?? -9) < HUM ? 'hum' : 'rest';
}

