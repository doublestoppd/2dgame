// The gift of a tablet, second by second, one entry for every spell: when the light comes out of the stone, when the spell
// is all there and shows what it is, when it folds into the wand, and when it is in. The game keeps to these times
// (sounds, poses, what the room does for good); the picture (src/platform/fx/tablet/<spell>.ts) reads the same table, so
// the two can never drift apart.
//
// How to change one: README.md in src/platform/fx/tablet.

import type { SPELL_INK } from '../platform/art/spellart';
import type { Game } from './game';
import type { Actor } from './types';

export type GiftId = keyof typeof SPELL_INK;

export interface Gift {
  /** Seconds from the touch (the hero is in his place). Always out < show < fold < into < end, and end from 3 to 5. */
  out: number;
  show: number;
  fold: number;
  into: number;
  end: number;
  /** Further moments of its own, by name. */
  marks?: Readonly<Record<string, number>>;
  /** What is heard when: ids of the sound table (cinema/sound_tablet.ts). */
  sounds: readonly (readonly [number, string])[];
  /** What the room itself does, for good. Played even when the scene is skipped, so it may only set things, never wait. */
  room?: readonly (readonly [number, (g: Game, tablet: Actor) => void])[];
}

/** The cold lamps of the room burn from now on. */
function lamps(g: Game, tablet: Actor): void {
  for (const a of g.actors) {
    if (a.type !== 'torch' || a.room !== tablet.room || a.d.lit === true) continue;
    a.d.lit = true;
    a.frame = 1;
    if (typeof a.props.flag === 'string' && a.props.flag !== '') g.setFlag(a.props.flag);
  }
}

export const GIFTS: Readonly<Record<GiftId, Gift>> = {
  // The sign burns through from behind; fire runs round him; the lamps of the room catch; it all goes into the wand.
  flame: { out: 0.7, show: 1.15, fold: 2.95, into: 3.55, end: 3.95, marks: { ring: 1.15, closed: 1.95, lamps: 2.1 }, sounds: [[0, 'gift_flame_burn'], [0.7, 'gift_flame_out'], [1.15, 'gift_flame_ring'], [2.1, 'gift_flame_lamps'], [2.95, 'gift_fold'], [3.55, 'gift_into_flame']], room: [[2.1, lamps]] },
  frost: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_frost'], [2.9, 'gift_fold'], [3.5, 'gift_into_frost']] },
  telekinesis: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_telekinesis'], [2.9, 'gift_fold'], [3.5, 'gift_into_telekinesis']] },
  gale: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_gale'], [2.9, 'gift_fold'], [3.5, 'gift_into_gale']] },
  lightning: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_lightning'], [2.9, 'gift_fold'], [3.5, 'gift_into_lightning']] },
  revelation: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_revelation'], [2.9, 'gift_fold'], [3.5, 'gift_into_revelation']] },
  blink: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_blink'], [2.9, 'gift_fold'], [3.5, 'gift_into_blink']] },
  echo: { out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9, sounds: [[0, 'gift_wake'], [0.6, 'gift_echo'], [2.9, 'gift_fold'], [3.5, 'gift_into_echo']] },
};
