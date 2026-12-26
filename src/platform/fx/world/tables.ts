// What each place does by itself. One or two things per place, so that it can
// be known by them: tune here, not in the code.

import type { RegionId } from '../../../game/fx/regions';

export type Drift = 'snow' | 'ash' | 'rift' | 'spore' | 'cinder';
export type Bird = 'sparrow' | 'finch' | 'robin' | 'gull';
export type Flyer = 'butterfly' | 'dragonfly' | 'moth';

export interface Life {
  /** Frames between two gusts of wind (0: none), and how hard they blow. */
  gust?: number;
  force?: number;
  /** What hangs or falls in the air, and how many of it at the best quality. */
  drift?: Drift;
  drifts?: number;
  clouds?: true;
  /** Slanting light: between trees, or through a broken roof. */
  shafts?: true;
  /** Light thrown up by water, running over the floor. */
  caustics?: true;
  /** The gust can be seen in the air: long streaks. */
  streaks?: true;
  /** Low banks of mist, in this colour. */
  mist?: string;
  /** Share of the time it rains. */
  rain?: number;
  birds?: Bird;
  flyers?: Flyer;
  /** Fireflies: always, or only after dark. */
  fireflies?: 'always' | 'late';
  /** Frames between two leaves falling by themselves. */
  leaves?: number;
  /** From the ceiling, now and then: a drop of water, a thread of sand or of dust. */
  drip?: 'water' | 'sand' | 'dust';
  /** Crystals, ore and ice catch the light. */
  glints?: true;
  /** The hero's breath shows. */
  cold?: true;
  /** The air trembles over sand. */
  heat?: true;
}

export const LIFE: Record<RegionId, Life> = {
  willow: { gust: 620, clouds: true, birds: 'sparrow', flyers: 'butterfly', fireflies: 'late', rain: 0.1 },
  plains: { gust: 330, force: 1.3, clouds: true, birds: 'sparrow', flyers: 'butterfly', fireflies: 'late', rain: 0.08 },
  woods: { gust: 900, force: 0.8, shafts: true, birds: 'finch', flyers: 'butterfly', fireflies: 'late', leaves: 90, rain: 0.1 },
  lake: { gust: 560, clouds: true, birds: 'gull', flyers: 'dragonfly', rain: 0.12 },
  mountain: { gust: 420, force: 1.2, streaks: true, clouds: true, birds: 'finch' },
  snow: { gust: 520, force: 1.2, streaks: true, drift: 'snow', drifts: 30, birds: 'robin', cold: true, glints: true },
  desert: { gust: 430, force: 1.4, heat: true },
  ash: { drift: 'ash', drifts: 20 },
  marsh: { gust: 1000, force: 0.6, mist: '#a9bcae', fireflies: 'always', rain: 0.4, flyers: 'dragonfly' },
  temple: { drift: 'rift', drifts: 12, flyers: 'moth', glints: true },
  house: {},
  cave: { drip: 'water', glints: true },
  icecave: { glints: true, cold: true, drip: 'water' },
  d01: { shafts: true, drift: 'spore', drifts: 7, leaves: 240 },
  d02: { caustics: true, drip: 'water' },
  d03: { drip: 'dust', glints: true },
  d04: { gust: 300, force: 1.2, streaks: true },
  d05: { drip: 'sand' },
  d06: { mist: '#98a0cc' },
  d07: { drift: 'cinder', drifts: 9 },
  d08: { drift: 'rift', drifts: 9, glints: true },
  veil: { drift: 'rift', drifts: 14, glints: true },
};
