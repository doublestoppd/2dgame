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
add('water', 'ground', TERRAIN.deep, 'water', 4);
add('water', 'ground', TERRAIN.shallow, 'shallows', 4);
add('water', 'ground', TERRAIN.current, 'current', 4);
add('water', 'ground', TERRAIN.poison, 'poison', 4);
add('water', 'ground', TERRAIN.lava, 'lava', 4);
add('water', 'ground', TERRAIN.pit, 'pit');
add('water', 'ground', TERRAIN.pit, 'void', 2);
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

// --- dungeon decoration (art in src/platform/art/tiles_dungeon.ts)
// flat floor dressing: objects layer, never changes collision
add('dungeon decor', 'objects', F, 'floor_crack floor_crack2 floor_rubble floor_moss floor_grate floor_drain puddle root_floor vine_floor bone_pile_small');
add('dungeon decor', 'objects', F, 'floor_mosaic_nw floor_mosaic_ne floor_mosaic_sw floor_mosaic_se minecart_track_h minecart_track_v minecart_track_ne minecart_track_nw minecart_track_se minecart_track_sw');
add('dungeon decor', 'objects', F, 'floor_rune candle_cluster magma_vent', 2);
// standing props: solid
add('dungeon props', 'objects', S, 'urn brazier_cold crate_mine stalagmite ice_pillar sarcophagus broken_pillar pillar_base');
add('dungeon props', 'objects', S, 'rift_shard', 2);
// wall dressing: put these IN PLACE of a dungeon wall tile (they draw the wall of the room's theme underneath)
add('dungeon walls', 'objects', S, 'wall_torch_bracket wall_banner wall_crack wall_roots wall_niche wall_moss wall_plaque');
add('dungeon walls', 'objects', S, 'wall_pipe wall_window_slit wall_gear wall_crystal wall_grate', 2);
add('foreground', 'foreground', F, 'pillar_top cobweb_corner cobweb_corner_r chain_hang');
add('dungeon decor', 'objects', F, 'floor_frost floor_scorch floor_sand_drift floor_leaves');
add('dungeon decor', 'objects', F, 'mushroom_glow', 2);
add('dungeon props', 'objects', S, 'ore_pile');
add('dungeon walls', 'objects', S, 'wall_shackles wall_ore_vein wall_skull_shelf wall_icicles');
add('dungeon walls', 'objects', S, 'wall_magma_crack wall_waterfall wall_conduit_node wall_rift_seam', 2);
add('foreground', 'foreground', F, 'lantern_hang', 2);

// --- settlement dressing (art in src/platform/art/tiles_buildings.ts)
add('town props', 'objects', S, 'bench cart woodpile scarecrow market_crate_fruit market_crate_fish hay_bale sack trough beehive dock_post boat_l boat_r windmill_bl windmill_br');
add('town props', 'objects', S, 'lantern_post windmill_tl windmill_tr windmill_ml windmill_mr', 2);
add('town props', 'objects', F, 'fishing_net doormat rug_round flower_bed');
// overlays for the foreground layer: put them over a wall / roof / well tile
add('town overlays', 'foreground', F, 'awning_red awning_blue flower_box well_roof weathervane banner_town laundry_line signboard_shop signboard_inn signboard_smith wall_painting hanging_herbs bar_shelf mounted_fish');
add('town overlays', 'foreground', F, 'clock', 2);
add('furniture', 'objects', S, 'chair stool cupboard wardrobe plant_pot loom bellows weapon_rack washtub bed_double_l bed_double_r');
add('furniture', 'objects', S, 'forge_fire cauldron', 2);

// --- outdoor decoration (art in src/platform/art/tiles.ts, group 'decor')
// walkable dressing for the objects layer
add('decor', 'objects', F, 'grass_tuft clover pebbles flower_red flower_blue flower_white tall_reeds cattail driftwood shells starfish snow_drift mud_puddle crop_sprout crop_young crop_ripe fern toadstools ash_pile cracked_earth oasis_grass sand_ripple stepping_stone cliff_stairs');
add('decor', 'objects', F, 'ember_bloom veil_bloom', 2);
// solid scenery
add('decor', 'objects', S, 'fallen_log ice_shard dead_bush thorn_bush bones_big pumpkin berry_bush sunflower vine_wall moss_rock snowman');
add('decor', 'objects', S, 'lava_vent waterfall_top waterfall_bottom', 4);
// upper halves of the tall trees (the renderer adds them by itself where a map has none)
add('foreground', 'foreground', F, 'swamp_canopy palm_canopy dead_canopy');

export const TILES: readonly TileDef[] = defs;
export const TILE_BY_ID: ReadonlyMap<string, TileDef> = new Map(TILES.map((t) => [t.id, t]));
export const TILE_IDS: ReadonlySet<string> = new Set(TILES.map((t) => t.id));

/** Default terrain for a tile id (floor when unknown or empty). */
export function tileTerrain(id: string | null): number {
  return id === null ? F : (TILE_BY_ID.get(id)?.terrain ?? F);
}
