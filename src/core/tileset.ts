// Tile catalogue: stable ids, names, suggested layer and default terrain.
// Pure data (the pixels are drawn in src/platform/art/). Ids are stored in
// map files - never rename one that maps already use.

import { TERRAIN } from './terrain';

export type TileCategory = 'ground' | 'objects' | 'foreground';

export interface TileDef {
  id: string;
  name: string;
  category: TileCategory;
  /** Default terrain kind used by the editor's auto-collision. */
  terrain: number;
  frames?: number;
  /** Palette group in the editor. */
  group: string;
}

export const TILESET_ID = 'aldermere-v1';

const F = TERRAIN.floor;
const S = TERRAIN.solid;
const defs: TileDef[] = [];
function add(group: string, category: TileCategory, terrain: number, ids: string, frames?: number): void {
  for (const id of ids.split(' ')) {
    const name = id.replace(/_/g, ' ');
    defs.push(frames ? { id, name, category, terrain, frames, group } : { id, name, category, terrain, group });
  }
}

// --- natural ground
add('ground', 'ground', F, 'grass grass_flowers tallgrass plains dirt_path sand dune snow snow_path marsh marsh_grass highland ash obsidian farm veil_ground veil_grass cobble');
add('water', 'ground', TERRAIN.deep, 'water', 2);
add('water', 'ground', TERRAIN.shallow, 'shallows', 2);
add('water', 'ground', TERRAIN.current, 'current', 2);
add('water', 'ground', TERRAIN.poison, 'poison', 2);
add('water', 'ground', TERRAIN.lava, 'lava', 2);
add('water', 'ground', TERRAIN.pit, 'pit void');
add('water', 'ground', TERRAIN.ice, 'ice');
// --- built floors
add('floors', 'ground', F, 'wood_floor stone_floor cave_floor carpet ruin_floor dock_floor');

// --- themed dungeon / interior sets: <theme>_floor, <theme>_floor2, <theme>_wall
export const THEMES = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil', 'cave', 'house', 'icecave'] as const;
for (const t of THEMES) {
  add('themes', 'ground', F, `${t}_floor ${t}_floor2`);
  add('themes', 'objects', S, `${t}_wall`);
}

// --- nature objects
add('nature', 'objects', S, 'tree pine snow_pine dead_tree palm veil_tree swamp_tree cactus bush snow_bush rock snow_rock boulder crystal stump lava_rock cliff cliff_snow cliff_sand cliff_dark');
add('nature', 'objects', F, 'reeds flower mushroom bones corruption rift_crack lilypad');
// --- structures
add('structures', 'objects', S, 'fence stone_wall cave_wall ruin_wall pillar statue monument well tomb sign_post stall anvil');
add('structures', 'objects', F, 'bridge bridge_v dock stairs stairs_down cave_entrance door_tile gate_open rug');
add('buildings', 'objects', S, 'wall_wood wall_stone wall_sand wall_leaf wall_reed wall_ember wall_log window_wood window_stone roof_red roof_blue roof_thatch roof_leaf roof_stone roof_sand roof_ember roof_snow chimney');
add('furniture', 'objects', S, 'table bed shelf counter barrel crate pot fireplace bookshelf machine');
// --- foreground (drawn over the player)
add('foreground', 'foreground', F, 'tree_canopy pine_canopy snow_canopy veil_canopy arch_top');

export const TILES: readonly TileDef[] = defs;
export const TILE_BY_ID: ReadonlyMap<string, TileDef> = new Map(TILES.map((t) => [t.id, t]));
export const TILE_IDS: ReadonlySet<string> = new Set(TILES.map((t) => t.id));

/** Default terrain for a tile id (floor when unknown or empty). */
export function tileTerrain(id: string | null): number {
  return id === null ? F : (TILE_BY_ID.get(id)?.terrain ?? F);
}
