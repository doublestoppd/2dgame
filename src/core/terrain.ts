// The collision layer stores a TERRAIN KIND per cell (schema v2). Version 1
// maps only used 0 and 1, which mean the same thing, so they load unchanged.
export const TERRAIN = {
  floor: 0,
  solid: 1,
  deep: 2, // deep water: the player swims
  shallow: 3, // shallow water: walk with splashes
  pit: 4, // fall, take damage, return to safe ground
  lava: 5,
  poison: 6, // poison water: wade with periodic damage
  current: 7, // strong current: impassable until frozen
  ice: 8,
} as const;
export const TERRAIN_NAMES = ['floor', 'solid', 'deep water', 'shallow water', 'pit', 'lava', 'poison water', 'current', 'ice'] as const;
export const TERRAIN_MAX = 8;
