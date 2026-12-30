// Where people stand on the shore by the fishing spot, in tiles from the mark @intro_fish. The scenes of the opening
// share these places. If the shore on the map changes its shape, this is the only thing to change.
//
// LINE is the row at the water's edge east of the fishing spot: the tile above it at STRANGER must be water, because he
// kneels there and puts his hand in; everybody else on it stands on grass. The breach (@to_veil) is just below that row.
const LINE = 3;
const at = (x: number, y: number): string => `@intro_fish:${x}:${y}`;

export const SHORE = {
  /** The stranger at the water, and where he first stands, clear of the breach. */
  stranger: at(4, LINE), arrives: '@to_veil:2:-1',
  /** Oswin on his feet between them, and where he falls. */
  oswin: at(2, LINE), body: at(1, LINE),
  /** The wand in the grass; the hero beside the old man; the dog below them, behind the old man's knees, and where he wakes up. */
  wand: at(4, LINE + 1), carried: at(3.55, LINE + 0.85), brought: at(0.45, LINE + 1.35), held: at(0, LINE - 1), hero: at(0, LINE), dogBy: at(0.9, LINE + 1.5), over: at(1.9, LINE - 0.7), dogFar: at(2, LINE),
  /** Wide views: the breach and the water; everybody; and the place where Oswin lies. */
  wide: at(3, LINE + 1), all: at(2, LINE - 1), near: at(1, LINE),
  /** Out on the lake, out of the picture. */
  off: at(1, -14),
} as const;
/** The hero at his fishing spot, and the dog beside him. */
export const FISH = '@intro_fish';
export const DOG = at(1, 0);
