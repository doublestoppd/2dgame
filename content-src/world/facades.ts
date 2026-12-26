// The fronts of the eight dungeons and what their seals say.

export const FACADE_KEY: Record<string, string> = {
  '#': 'stone_wall', P: 'pillar', Q: 'broken_pillar', S: 'statue', U: 'urn', B: 'brazier_cold', I: 'ice_pillar', C: 'crystal', R: 'rift_shard', T: 'tomb', X: 'sarcophagus', K: 'crate_mine', O: 'ore_pile',
  V: 'vine_wall', b: 'bush', M: 'moss_rock', G: 'stalagmite', F: 'forge_fire', c: 'cliff', d: 'cliff_sand',
  r: 'wall_roots', o: 'wall_moss', w: 'wall_waterfall', g: 'wall_gear', e: 'wall_ore_vein', l: 'wall_window_slit', i: 'wall_icicles', q: 'wall_plaque', k: 'wall_crack',
  h: 'wall_skull_shelf', n: 'wall_niche', a: 'wall_magma_crack', t: 'wall_grate', z: 'wall_rift_seam', y: 'wall_crystal', u: 'wall_conduit_node', f: 'wall_banner', j: 'wall_torch_bracket',
};
/**
 * The upper part of each gateway front, from the back row down to the row above the door
 * (`ht` rows of `2 * hw + 1` tiles; the middle of the last row carries the arch), and the
 * pair that stands guard beside the walk.
 */
export const FACADES: Record<string, { rows: readonly string[]; guard: string }> = {
  // a temple garden the forest has taken back
  d01: { guard: 'statue', rows: ['V . . . . . V', 'r o r n r o r', 'b P M # M P b'] },
  // a flooded palace: water runs from the upper windows into the colonnade
  d02: { guard: 'urn', rows: ['. . . . . . .', 'P w f w f w P', 'P U P # P U P'] },
  // a pit head cut into the cliff
  d03: { guard: 'crate_mine', rows: ['c e g e g e c', 'O K G # G K O'] },
  // a tall tower, three storeys of lit windows hung with ice
  d04: { guard: 'ice_pillar', rows: ['. . . . .', 'i l i l i', 'P I P I P', 'l i f i l', 'I P # P I'] },
  // a buried power house with a colonnade
  d05: { guard: 'statue', rows: ['d u q u k u q u d', 'P S P U # U P S P'] },
  // a mausoleum
  d06: { guard: 'urn', rows: ['. n h n .', 'T X # X T'] },
  // a fortress over the forges
  d07: { guard: 'brazier_cold', rows: ['. . . . . . . . .', 't f a t j t a f t', 'P F B P # P B F P'] },
  // a temple broken by the rift
  d08: { guard: 'rift_shard', rows: ['C . . . . . C', 'z y z q z y z', 'Q R P # P R Q'] },
};

/** What a sealed gateway says, by tier: it names the gateways that still hold it shut. */
export const SEAL_TEXT: Record<number, string> = {
  1: 'This door is sealed. Only someone with a wand can open it.',
  2: 'You cannot go in yet. Close the gateways in the Overgrown Sanctuary and the Sunken Palace first.',
  3: 'You cannot go in yet. Close the gateways in the Forgotten Mines and the Whispering Tower first.',
  4: 'You cannot go in yet. Close the gateways in the Buried Citadel and the Hollow Crypt first.',
};

export const DUNGEON_DOOR: Record<string, string> = { d01: 'stairs_down', d02: 'stairs_down', d03: 'stairs_down', d04: 'door_tile', d05: 'stairs_down', d06: 'stairs_down', d07: 'gate_open', d08: 'gate_open' };
