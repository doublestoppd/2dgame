// Animals that go about on their own patch of ground and eat off it: the
// living sheep, and whoever joins them. What the game, the pictures and the
// editor have to agree on; how each of them behaves is in src/game/grazers.ts,
// what it looks like in src/platform/art/flock.ts.

/** Kinds of the entity "critter" that live like this. */
export const GRAZER_KINDS = ['ewe', 'hen', 'hen_white', 'mallard', 'mallard_hen'] as const;
export type GrazerKind = (typeof GRAZER_KINDS)[number];

/**
 * Pictures of one facing, in this order. `eat` is head down (two of them: down, and tearing or pecking), `chew` and `stand`
 * take turns (a hen scratches the ground, a duck rides the ripples), `start` is a fright, in the air.
 */
export const GRAZER_POSES = { stand: 0, walk: 1, eat: 5, chew: 7, look: 8, start: 9 } as const;
export const GRAZER_FRAMES = 10;
/** Facings in the order of their pictures. Left is right, turned over. */
export const GRAZER_DIRS = ['down', 'up', 'right'] as const;
