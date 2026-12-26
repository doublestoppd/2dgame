// The base legend: what each character of a screen's ASCII rows means. A
// region file may change or add characters (its `legend`); a screen may too.
//
// A value is a tile id (its layer follows from the tileset), or an object:
//   g ground tile, o object tile, f foreground tile, t terrain kind to force.
// Whatever a character does not say comes from the screen's `base` ground.

export interface Look { g?: string; o?: string | null; f?: string; t?: number }
export type Legend = Record<string, string | Look>;

export const BASE_LEGEND: Legend = {
  // ---- ground
  '.': {}, //                    the base ground of the screen
  ',': 'tallgrass',
  '"': 'grass_flowers',
  ':': 'dirt_path',
  '=': 'cobble',
  '-': 'dock_floor',
  s: 'sand',
  d: 'dune',
  '*': 'snow',
  '+': 'snow_path',
  h: 'highland',
  m: 'marsh',
  M: 'marsh_grass',
  a: 'ash',
  O: 'obsidian',
  e: 'farm',
  t: 'plains',
  v: 'veil_grass',
  // ---- water and other things nobody walks on
  '~': 'water', //               deep: swim with the vest, splash without
  w: 'shallows', //              wade
  '}': 'current', //             fast water: Frost
  o: 'poison',
  L: 'lava',
  x: 'pit',
  i: 'ice',
  // ---- solid nature (tall ones grow their upper half by themselves)
  T: 'tree',
  P: 'pine',
  Y: 'snow_pine',
  D: 'dead_tree',
  A: 'palm',
  S: 'swamp_tree',
  V: 'veil_tree',
  b: 'bush',
  B: 'snow_bush',
  r: 'rock',
  R: 'boulder',
  '#': 'cliff', //               regions change this to their own rock
  u: 'stump',
  l: 'fallen_log',
  c: 'cactus',
  C: 'crystal',
  '!': 'thorn_bush',
  // ---- solid, made by hand
  f: 'fence',
  W: 'stone_wall',
  p: 'pillar',
  k: 'crate',
  n: 'dock_post',
  G: 'lantern_post',
  // ---- one-way steps: press over one from the high side and hop down
  _: 'ledge_s',
  '<': 'ledge_w',
  '>': 'ledge_e',
  // ---- ways over and up
  H: { g: 'water', o: 'bridge' }, //   planks of a bridge walked east-west
  N: { g: 'water', o: 'bridge_v' }, // planks of a bridge walked north-south
  '^': 'cliff_stairs',
  // ---- walkable things on the ground
  j: 'reeds',
  q: { g: 'water', o: 'lilypad' },
  y: 'fern',
  g: 'grass_tuft',
  z: 'pebbles',
};
