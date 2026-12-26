// Where the fronts of the eight dungeons stand and what their seals say.

/**
 * The front of a dungeon is one picture (src/platform/art/fronts.ts). `at`: its upper left corner, seen from the corner
 * a screen gives to `gateway`; `size`: columns and rows of the solid block below that corner, the door in the middle of
 * the last row; `leave`: cells of the picture ("column,row") that stay with the rock of the screen; `walk`: the ground
 * of the three tiles before the door.
 */
export const FACADES: Record<string, { at: readonly [number, number]; size: readonly [number, number]; leave?: string; walk: readonly [string, string, string]; /** Things lying on that walk. */ on?: readonly [string, string, string] }> = {
  d01: { at: [0, 0], size: [7, 4], walk: ['d01_floor2', 'd01_floor2', 'd01_floor2'] },
  d02: { at: [0, -1], size: [7, 4], walk: ['d02_floor2', 'd02_floor2', 'd02_floor2'] },
  d03: { at: [0, 0], size: [7, 3], walk: ['dirt_path', 'dirt_path', 'dirt_path'] },
  d04: { at: [0, -1], size: [5, 4], leave: '0,0 4,0', walk: ['snow', 'snow', 'snow'], on: ['snow_flags_0', 'snow_flags_1', 'snow_flags_2'] },
  d05: { at: [0, 0], size: [9, 3], leave: '0,0 1,0 0,1 1,1 0,2 1,2', walk: ['d05_floor', 'sand', 'sand'], on: ['cable_5', 'cable_5', 'cable_buried'] },
  d06: { at: [-1, -1], size: [5, 3], walk: ['d06_floor2', 'd06_floor2', 'd06_floor2'] },
  d07: { at: [0, 0], size: [9, 4], leave: '0,0 1,0 2,0 0,1 1,1 2,1', walk: ['d07_floor', 'd07_floor', 'd07_floor'] },
  d08: { at: [0, 0], size: [7, 4], walk: ['d08_floor2', 'd08_floor2', 'd08_floor2'] },
};

/** What a sealed gateway says, by tier. What to do about it is in the quest log. */
export const SEAL_TEXT: Record<number, string> = {
  1: "It won't open. There isn't even a keyhole.",
  2: "It won't open. The wand's too weak.",
  3: "It won't open. The wand's too weak.",
  4: "It won't open. The wand's too weak.",
};
