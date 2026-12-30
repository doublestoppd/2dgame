// One gift of a tablet, second by second. The game keeps to these times (sounds, poses, what the room does for good); the
// picture (src/platform/fx/tablet/<spell>.ts) reads the same table, so the two can never drift apart.
// How to change one: README.md in src/platform/fx/tablet.

import type { SfxLayer } from '../../platform/audio/songs';
import type { Game } from '../game';
import type { Actor } from '../types';

export interface Gift {
  /** Seconds from the touch (the hero is in his place). Always out < show < fold < into < end, and end from 3 to 5. */
  out: number;
  show: number;
  fold: number;
  into: number;
  end: number;
  /** Further moments of its own, by name. */
  marks?: Readonly<Record<string, number>>;
  /** What is heard when: ids of the sound table: its own below, or those all share (cinema/sound_tablet.ts). */
  sounds: readonly (readonly [number, string])[];
  /** What the room itself does, for good. Played even when the scene is skipped, so it may only set things, never wait. */
  room?: readonly (readonly [number, (g: Game, tablet: Actor) => void])[];
  /** Sounds of its own, by id: `gift_<spell>...`. */
  voices: Readonly<Record<string, SfxLayer[]>>;
}
