// What things are made of, for effects: a blow on stone throws other chips
// than a blow on slime, and a step in snow is not a step on boards.

import { cellIndex, getTileId, inBounds, TERRAIN } from '../../core/mapFormat';
import { TILE } from '../../core/config';
import type { Game } from '../game';
import type { Actor } from '../types';

export type Material =
  // living things
  | 'slime' | 'jelly' | 'shell' | 'fur' | 'plant' | 'bark' | 'scale' | 'hide' | 'ghost' | 'flame' | 'spark' | 'rift'
  // made or grown
  | 'stone' | 'metal' | 'crystal' | 'ice' | 'bone' | 'wood' | 'ember'
  // underfoot
  | 'grass' | 'tallgrass' | 'dirt' | 'sand' | 'snow' | 'mud' | 'ash' | 'rock' | 'cloth' | 'leaves' | 'veil'
  | 'paper' | 'wax' | 'mist'
  | 'shallow' | 'water' | 'current' | 'poison' | 'lava' | 'pit' | 'none';

const BODY: Record<string, Material> = {
  blob: 'slime', slime: 'slime', floater: 'jelly', crawler: 'shell', beetle: 'shell', spider: 'shell', mite: 'shell', bat: 'fur', plant: 'plant', knight: 'metal',
  golem: 'stone', wisp: 'spark', fish: 'scale', serpent: 'scale', eye: 'hide', shade: 'ghost', crystal: 'crystal', turret: 'metal',
};
/** Creatures that are not what their body suggests. */
const KIND: Record<string, Material> = {
  d01_husk: 'bark', cinder_imp: 'flame', frost_wisp: 'ice', d04_hailer: 'ice', ember_crawler: 'ember', d07_slag_crawler: 'ember', d07_magma_golem: 'ember', ice_mite: 'ice', d04_rime_crawler: 'ice',
  breach_mite: 'rift', breach_drifter: 'rift', breach_ram: 'shell',
  rift_mite: 'rift', d01_rift_mite: 'rift', d07_seam_mite: 'rift', d08_hum_mite: 'shell', d08_wisp: 'spark', veil_mote: 'rift', veil_wisp: 'rift', d06_mist_veil: 'ghost',
  d06_grave_mite: 'bone', d06_bone_warden: 'bone', veil_husk: 'metal', d02_spitter: 'jelly', d04_echo_eye: 'stone',
};
const BOSS: Record<string, Material> = {
  d01_hollow_bloom: 'plant', d01_warden: 'bark', d02_abyssal_maw: 'scale', d02_sentinel: 'metal', d03_burrower: 'shell', d03_crystal_colossus: 'crystal', d04_storm_sentinel: 'metal',
  d04_tempest_wyrm: 'scale', d05_arc_sentinel: 'metal', d05_living_engine: 'metal', d06_faceless_keeper: 'bone', d06_the_unseen: 'ghost', d07_rift_knight: 'metal', d07_severed_titan: 'stone',
  d08_choirmaster: 'ghost', d08_veilkeeper: 'rift', opt_cinderlord: 'ember', opt_cragback: 'stone', opt_glass_scarab: 'crystal', opt_gloomwing: 'fur', opt_rimefang: 'ice', opt_rootmaw: 'bark', vaelkor: 'rift',
};
const OBJECT: Record<string, Material> = {
  chest: 'wood', door: 'wood', switch: 'crystal', plate: 'stone', block: 'stone', torch: 'metal', turbine: 'metal', conduit: 'metal', mechanism: 'metal', raft: 'wood', waystone: 'stone', sign: 'wood',
  doorback: 'wood', rest: 'wood', relic: 'crystal', npc: 'none', boat: 'wood', bell: 'metal', stoneguard: 'stone',
};
const OBSTACLE: Record<string, Material> = { roots: 'plant', ice: 'ice', fog: 'none', rubble: 'rock', web: 'cloth', barrier: 'crystal', brush: 'leaves', torrent: 'current' };

/** What an actor is made of. */
export function materialOf(a: Actor): Material {
  if (a.type === 'enemy') return (a.def?.mat as Material | undefined) ?? KIND[String(a.props.kind ?? '')] ?? BODY[a.def?.body ?? ''] ?? 'hide';
  if (a.type === 'chest' && String(a.props.item ?? '').startsWith('spell:')) return 'stone';
  if (a.type === 'boss') return BOSS[String(a.props.boss ?? '')] ?? 'hide';
  if (a.type === 'obstacle') return OBSTACLE[String(a.props.kind ?? 'roots')] ?? 'plant';
  return OBJECT[a.type] ?? 'none';
}

/** The three colours of a creature (body, dark, light) when it has them. */
export function coloursOf(a: Actor): readonly [string, string, string] | null {
  return a.def?.colors ?? null;
}

const BY_TERRAIN: Partial<Record<number, Material>> = {
  [TERRAIN.deep]: 'water', [TERRAIN.shallow]: 'shallow', [TERRAIN.pit]: 'pit', [TERRAIN.lava]: 'lava', [TERRAIN.poison]: 'poison', [TERRAIN.current]: 'current', [TERRAIN.ice]: 'ice',
};
const GROUND: Record<string, Material> = {
  void: 'none',
  grass: 'grass', grass_flowers: 'grass', plains: 'grass', highland: 'grass', tallgrass: 'tallgrass', marsh_grass: 'tallgrass', dirt_path: 'dirt', farm: 'dirt', sand: 'sand', dune: 'sand', snow: 'snow', snow_path: 'snow',
  marsh: 'mud', ash: 'ash', obsidian: 'rock', cobble: 'stone', veil_ground: 'veil', veil_grass: 'veil', ice: 'ice', wood_floor: 'wood', dock_floor: 'wood', stone_floor: 'stone', ruin_floor: 'stone', cave_floor: 'rock', carpet: 'cloth',
  moss: 'grass', glass: 'ice', pit: 'none', hearth_floor: 'stone', boards_old: 'wood', thaw: 'mud', hollow: 'dirt', quagmire: 'mud', blackwater: 'water', water: 'water', shallows: 'shallow', current: 'current', poison: 'poison', lava: 'lava', sky: 'none',
  d01_pond: 'shallow', d02_pond: 'shallow', d03_pond: 'shallow', d04_pond: 'shallow', d05_pond: 'shallow', d06_pond: 'shallow', d07_pond: 'shallow', d08_pond: 'shallow',
  d01_floor: 'stone', d01_floor2: 'stone', d02_floor: 'stone', d02_floor2: 'stone', d04_floor: 'stone', d04_floor2: 'stone', d05_floor: 'stone', d06_floor: 'stone', d06_floor2: 'stone', d07_floor: 'stone', d08_floor: 'stone', d08_floor2: 'stone',
  house_floor: 'wood', house_floor2: 'wood', cave_floor2: 'rock', icecave_floor: 'ice', icecave_floor2: 'snow', d03_floor: 'rock', d03_floor2: 'rock', d05_floor2: 'sand', d07_floor2: 'rock', veil_floor: 'veil', veil_floor2: 'veil',
};
/** Flat dressing that changes the footing. */
const OVER: Record<string, Material> = {
  bridge: 'wood', bridge_v: 'wood', dock: 'wood', stairs: 'stone', stairs_down: 'stone', rug: 'cloth', rug_round: 'cloth', doormat: 'cloth', floor_leaves: 'leaves', floor_frost: 'snow', floor_sand_drift: 'sand', snow_drift: 'snow',
  bridge_worn: 'wood', bridge_iron: 'metal', low_bench: 'wood', craneplate_00: 'metal', planks_00: 'wood', planks_10: 'wood', planks_20: 'wood', planks_01: 'wood', planks_11: 'wood', planks_21: 'wood', bridge_south_01: 'wood', bridge_south_11: 'wood', bridge_south_21: 'wood', bridge_south_31: 'wood', glog_in1: 'wood', glog_in2: 'wood', glog_in3: 'wood', jetty_end: 'wood', sky_stair: 'stone', foam: 'shallow',
  ash_pile: 'ash', mud_puddle: 'mud', puddle: 'shallow', tall_reeds: 'tallgrass', reeds: 'tallgrass', cattail: 'tallgrass', fern: 'tallgrass', oasis_grass: 'tallgrass', stepping_stone: 'stone', cliff_stairs: 'stone',
};

/** What lies underfoot at a point of the map (whatever is solid there reads as 'stone' or 'wood'). */
export function floorAt(g: Game, x: number, y: number): Material {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (!inBounds(g.map, tx, ty)) return 'none';
  const wet = BY_TERRAIN[g.terrain(tx, ty)];
  if (wet) return wet;
  const p = g.patch.get(cellIndex(g.map, tx, ty));
  if (p && p.tile !== '') return OVER[p.tile] ?? GROUND[p.tile] ?? 'stone';
  const over = getTileId(g.map, 'objects', tx, ty);
  if (over && OVER[over]) return OVER[over];
  const id = getTileId(g.map, 'ground', tx, ty);
  return id === null ? 'none' : (GROUND[id] ?? 'stone');
}
/** What a floor tile is made of, by its name. */
export const floorNamed = (id: string): Material => OVER[id] ?? GROUND[id] ?? 'stone';
/** For the test: is this ground tile in the table? */
export const knownGround = (id: string): boolean => GROUND[id] !== undefined;

const WALL_WOOD = /tree|pine|palm|stump|log|fence|elder|oak|nest_|bower|rootse|rootsw|rootplate|acorn|wagon|sledge|coop|kennel|post|birch|trunk|glog|boat|wreck|willow|ferry|dead|lean|wood|crate|barrel|table|shelf|counter|bed|chair|stool|cart|bench|sign|trough|loom|leaf|reed/;
const WALL_LEAF = /bush|hedge|thorn|vine|cactus|hay|berry/;
/** What a wall or solid thing of the map is made of. */
export function wallAt(g: Game, x: number, y: number): Material {
  const id = getTileId(g.map, 'objects', Math.floor(x / TILE), Math.floor(y / TILE));
  if (id === null) return 'stone';
  if (/crystal|ice_/.test(id)) return id.includes('ice') ? 'ice' : 'crystal';
  if (WALL_LEAF.test(id)) return 'plant';
  if (WALL_WOOD.test(id)) return 'wood';
  if (/snow/.test(id)) return 'snow';
  return /cliff|rock|boulder|cave|d03/.test(id) ? 'rock' : 'stone';
}
