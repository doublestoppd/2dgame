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
  // A puddle on that floor: he can stand in it, a block cannot rest in it.
  add('themes', 'ground', TERRAIN.shallow, `${t}_pond`);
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
// low ledges: a wall from below and beside, but the hero hops down over them (see tryHop in src/game/player.ts)
add('decor', 'objects', S, 'ledge_s ledge_w ledge_e');
// region 2: the woods (art in src/platform/art/woods.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('ground', 'ground', F, 'moss');
add('woods', 'objects', S, 'log_mid log_w log_e log_hole_w log_hole_e rootplate fern_high');
add('woods', 'objects', F, 'low_bench dog_bowl slime_trail');
add('woods', 'objects', F, 'light_warm light_green', 2);
add('woods', 'foreground', F, 'fruit_lamp ribbon', 2);
add('woods', 'foreground', F, 'fruit_dark');
export const WOODS_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['elder', 6, 5], ['rootse', 3, 4], ['rootsw', 4, 2], ['nest', 6, 5], ['oakl', 4, 4], ['oakr', 4, 4], ['bower', 5, 4], ['oakhouse', 5, 4], ['stumpshop', 5, 4],
  ['turfhut', 4, 3], ['kiln', 2, 2, 2], ['maw', 10, 3], ['drag', 6, 3], ['roofroot', 7, 3], ['bent', 3, 3], ['bent2', 2, 3], ['oldarch', 5, 3],
];
for (const [id, w, h, frames] of WOODS_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('woods', 'objects', S, `${id}_${x}${y}`, frames);
// region 3: the crossroads and the plains (art in src/platform/art/plains.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('plains', 'objects', S, 'menhir menhir_lit birch trunk trunk_low trunk_nw trunk_ne trunk_sw trunk_se parapet arch sheep hare turnip turnip_giant');
add('plains', 'objects', F, 'trunk_in trunk_hole_w trunk_hole_e fish_loose ruts roots_hang');
add('plains', 'objects', F, 'foam', 4);
add('plains', 'foreground', F, 'menhir_top birch_canopy trunk_top kite_string');
export const PLAINS_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [['mill', 4, 4, 2], ['sail', 2, 1], ['wheel', 2, 2], ['cart_down', 2, 1], ['cart_turnips', 2, 1], ['washing', 3, 1, 2]];
for (const [id, w, h, frames] of PLAINS_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('plains', 'objects', S, `${id}_${x}${y}`, frames);
// region 1: Willowbrook and the south coast (art in src/platform/art/south.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('ground', 'ground', TERRAIN.poison, 'quagmire', 4);
add('south', 'objects', S, 'cliff_bluff flatstones beans gatepost coop kennel fence_loose ringpost');
add('south', 'objects', S, 'hatpost lamp_sunk', 2);
add('south', 'objects', S, 'post_sunk');
add('south', 'objects', F, 'footprints jetty_end');
add('south', 'objects', F, 'hen hen_white mallard gull hermit fireglow fireglow_far', 2);
add('south', 'foreground', F, 'pie', 2);
add('south', 'foreground', F, 'chimney_bent');
export const SOUTH_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['wreck', 6, 8], ['wreckfront', 6, 2], ['sealrock1', 2, 2, 2], ['sealrock2', 2, 2, 2], ['sealrock3', 2, 1, 2], ['keelboats', 4, 3], ['boatframe', 3, 2], ['holedboat', 3, 2], ['bigfish', 3, 2],
  ['willowtree', 3, 3], ['willowlet', 2, 2], ['sparkcable', 4, 1], ['liftcable', 5, 1], ['upbridge', 1, 5], ['lighthouse', 4, 6], ['watermill', 4, 3], ['cottage', 5, 4], ['mooredcrate', 2, 2, 2], ['grottomouth', 2, 2, 2], ['landslide', 6, 9],
];
for (const [id, w, h, frames] of SOUTH_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('south', 'objects', S, `${id}_${x}${y}`, frames);
add('landmarks', 'objects', F, 'bridge_iron', 2);
// One big thing each for screens that would otherwise look like their neighbours (art in src/platform/art/landmarks.ts).
export const LANDMARKS: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['sleeper', 3, 3], ['wyrm', 3, 4], ['wagon', 3, 2], ['lavafall', 3, 3, 4], ['burnttrain', 4, 2, 4], ['gianthand', 4, 2, 4],
  ['ropeferry', 6, 1, 2], ['acorn', 2, 2, 2], ['greatfruit', 2, 2, 2], ['greatstump', 3, 2], ['skydoor', 3, 5, 2],
];
for (const [id, w, h, frames] of LANDMARKS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('landmarks', 'objects', S, `${id}_${x}${y}`, frames);
// region 8: the marsh and the far north-east (art in src/platform/art/marsh.ts)
add('marsh', 'ground', TERRAIN.deep, 'blackwater', 4);
add('marsh', 'ground', F, 'boards_old');
add('marsh', 'objects', S, 'peat_wall peat_stack spade milestone_0 milestone_1 milestone_2 milestone_3 bell_great bell_small heron');
add('marsh', 'objects', S, 'grave_lamp', 2);
add('marsh', 'objects', F, 'mud_prints');
add('far', 'objects', S, 'lean lean_small wall_teal');
add('far', 'objects', F, 'sky_stair wall_teal_off');
add('far', 'objects', F, 'ghost_stair ghost_trunk', 2);
add('far', 'foreground', F, 'lean_top');
// the north (art in src/platform/art/snow.ts); big things are cut into <name>_<column><row>
const cut = (name: string, w: number, h: number, row0 = 0): string => Array.from({ length: w * (h - row0) }, (_, i) => `${name}_${i % w}${row0 + Math.floor(i / w)}`).join(' ');
add('north', 'ground', TERRAIN.pit, `sky ${cut('vista', 10, 4)}`);
add('north', 'ground', F, 'thaw hollow');
add('north', 'objects', S, `rib_02 riblet_01 rib_stump ${cut('skull', 3, 2)} ice_cube ice_bits ice_saw ${cut('sledge', 2, 1)} ${cut('sledge_over', 2, 2, 1)}`);
add('north', 'objects', S, 'falls_ice falls_ice_lip falls_ice_foot bentpine_01 bentpinew_11 bentdead_01 bentdeadw_11 menhira_01 menhirb_01 menhirc_01 snow_dog');
add('north', 'objects', S, `falls_lip falls_body falls_foot ${cut('bonfire', 2, 2)}`, 4);
add('north', 'objects', F, `rib_fallen sky_cloud shade ${cut('towershade', 5, 8)} ${cut('undership', 5, 2)} ice_hole saw_h saw_v rope_cut rope_line mist bridge_worn snow_mark`);
add('north', 'objects', F, 'rut_v rut_h rut_ne rut_nw rut_se rut_sw crack_v crack_v2 crack_ne crack_sw crack_tip crack_foot');
add('north', 'foreground', F, `rib_00 rib_01 riblet_00 ${cut('sledge_over', 2, 1)} bentpine_00 bentpine_10 bentpine_11 bentpinew_00 bentpinew_10 bentpinew_01 bentdead_00 bentdead_10 bentdead_11 bentdeadw_00 bentdeadw_10 bentdeadw_01`);
add('north', 'foreground', F, 'menhira_00 menhirb_00 menhirc_00 icicle_row skylight dug_door drift_bank');
add('north', 'foreground', F, `falls_veil ${cut('ribbon', 2, 1)} ${cut('smoke', 2, 1)} smoke_thin`, 4);
add('north', 'foreground', F, 'lit_slit', 2);
// the same steps cut from other ground: the renderer puts them in place of ledge_*
add('decor', 'objects', S, ['snow', 'rock', 'ash', 'marble'].flatMap((g) => ['s', 'w', 'e'].map((d) => `ledge_${d}_${g}`)).join(' '));
// upper halves of the tall trees (the renderer adds them by itself where a map has none)
add('foreground', 'foreground', F, 'swamp_canopy palm_canopy dead_canopy');

export const TILES: readonly TileDef[] = defs;
export const TILE_BY_ID: ReadonlyMap<string, TileDef> = new Map(TILES.map((t) => [t.id, t]));
export const TILE_IDS: ReadonlySet<string> = new Set(TILES.map((t) => t.id));

/** Default terrain for a tile id (floor when unknown or empty). */
export function tileTerrain(id: string | null): number {
  return id === null ? F : (TILE_BY_ID.get(id)?.terrain ?? F);
}
