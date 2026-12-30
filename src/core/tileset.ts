// Tile catalogue: stable ids, names, suggested layer and default terrain.
// Pure data (the pixels are drawn in src/platform/art/). Ids are stored in
// map files - never rename one that maps already use.

import { PLACE_PICS, placePic } from './placepics';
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
add('water', 'ground', TERRAIN.pit, 'rail_groove');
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
add('dungeon props', 'objects', S, 'ore_pile choir_book choir_bench');
add('dungeon walls', 'objects', S, 'wall_shackles wall_ore_vein wall_skull_shelf wall_icicles');
add('dungeon walls', 'objects', S, 'wall_magma_crack wall_waterfall wall_conduit_node wall_rift_seam wall_seam', 2);
add('foreground', 'foreground', F, 'lantern_hang', 2);

// --- settlement dressing (art in src/platform/art/tiles_buildings.ts)
add('town props', 'objects', F, 'handcart_down');
add('town props', 'objects', S, 'handcart bench cart woodpile scarecrow market_crate_fruit market_crate_fish hay_bale sack trough beehive dock_post boat_l boat_r windmill_tl windmill_tr windmill_ml windmill_mr windmill_bl windmill_br');
add('town props', 'objects', S, 'lantern_post', 2);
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
// redrawn small things (src/platform/art/props.ts)
add('decor', 'objects', S, 'ice_stack seesaw_w seesaw_e');
add('decor', 'objects', F, 'salt_spill mine_beam');
add('town overlays', 'foreground', F, 'net_rack net_over');
add('decor', 'objects', S, 'fallen_log ice_shard dead_bush thorn_bush bones_big pumpkin berry_bush sunflower vine_wall moss_rock snowman');
add('decor', 'objects', S, 'lava_vent waterfall_top waterfall_bottom', 4);
// low ledges: a wall from below and beside, but the hero hops down over them (see tryHop in src/game/player.ts)
add('decor', 'objects', S, 'ledge_s ledge_w ledge_e');
// what is left of a broken bridge, jutting over the drop from that side (keep the terrain of the drop: `t`)
add('structures', 'objects', F, 'bridge_tip_n bridge_tip_s bridge_tip_w bridge_tip_e');
// region 2: the woods (art in src/platform/art/woods.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('ground', 'ground', F, 'moss');
add('woods', 'objects', S, 'log_mid log_w log_e log_hole_w log_hole_e rootplate rootplate_w log_hole_r log_jag_w log_butt_e brash tub_back berry_w berry_m berry_e fern_high');
add('woods', 'objects', F, 'low_bench dog_bowl thaw_patch slab_loose');
add('woods', 'objects', F, 'light_warm', 2);
add('woods', 'foreground', F, 'fruit_lamp ribbon', 2);
add('woods', 'foreground', F, 'fruit_dark arch_rubble');
add('woods', 'objects', F, 'path_worn path_faint passage_end');
export const WOODS_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['elder', 6, 5], ['rootse', 3, 4], ['rootsw', 4, 2], ['rootloop', 3, 2], ['rootloop2', 3, 2], ['nesttree', 6, 5], ['oakl', 4, 4], ['oakr', 4, 4], ['bower', 5, 4], ['oakhouse', 5, 4], ['stumpshop', 5, 4],
  ['turfhut', 4, 3], ['kiln', 2, 2], ['maw', 10, 3], ['drag', 6, 3], ['bent', 3, 3], ['bent2', 2, 3], ['oldarch', 5, 2],
  ['oakbough', 2, 1], ['seacliff', 2, 8, 2], ['fairyring', 5, 3, 2], ['wellround', 3, 3], ['wellroof', 3, 1], ['gardenbed', 2, 2], ['gardenbedb', 2, 2], ['gardendry', 2, 2], ['soot', 3, 3], ['slimeway', 4, 3, 2], ['sunkroad', 2, 2],
];
/** Those that lie flat on the ground and throw no shade. */
const WOODS_FLAT = /^(drag|fairyring|wellround|gardenbedb?|gardendry|soot|slimeway|sunkroad)$/;
for (const [id, w, h, frames] of WOODS_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('woods', 'objects', WOODS_FLAT.test(id) && `${id}${x}${y}` !== 'wellround11' ? F : S, `${id}_${x}${y}`, frames);
// region 3: the crossroads and the plains (art in src/platform/art/plains.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('plains', 'objects', S, 'birch sheep hare turnip turnip_giant');
add('plains', 'objects', F, 'fish_loose ruts');
add('plains', 'objects', F, 'foam', 4);
add('plains', 'foreground', F, 'birch_canopy birch_canopyl birch_canopyr rock_spring gravel_lip doorway_00 doorway_10 kite_string');
// fields: more of the plains (art in src/platform/art/fields.ts)
add('plains', 'objects', S, 'glog_00 glog_10 glog_20 glog_30 glog_02 glog_12 glog_22 glog_32 bridge_north_00 bridge_north_10 bridge_north_20 bridge_north_30 bridge_south_00 bridge_south_10 bridge_south_20 bridge_south_30 bridgehead_w bridgehead_e sluice_gear wheel_lost');
add('plains', 'objects', S, 'sluice_spout', 2);
add('plains', 'objects', F, 'glog_mouth glog_in1 glog_in2 glog_in3 bridge_south_01 bridge_south_11 bridge_south_21 bridge_south_31 rope_slack rope_torn rut_bend_00 rut_bend_10 rut_bend_01 rut_bend_11 roots_hang0 roots_hang1 mow_edge minecart_track_ramp turf_turn gravel_end planks_00 planks_10 planks_20 planks_01 planks_11 planks_21');
add('plains', 'objects', F, 'islet', 2);
add('plains', 'foreground', F, 'glog_11 glog_21 glog_31 cart_down_top0 cart_down_top1 roots_lip0 roots_lip1');
for (let i = 0; i < 8; i++) { add('plains', 'objects', S, `menhir_${i} menhir_lit_${i}`); add('plains', 'foreground', F, `menhir_top_${i}`); }
for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) add('plains', 'objects', F, `round_${x}${y}`);
for (let y = 1; y < 4; y++) for (let x = 1; x < 4; x++) add('plains', 'objects', F, `round_lit_${x}${y}`);
export const PLAINS_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [['mill', 4, 4], ['sail', 2, 2], ['wheel', 2, 2], ['cart_down', 2, 1], ['cart_turnips', 2, 1], ['washing', 3, 1, 2]];
for (const [id, w, h, frames] of PLAINS_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('plains', 'objects', S, `${id}_${x}${y}`, frames);
// region 1: Willowbrook and the south coast (art in src/platform/art/south.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('ground', 'ground', TERRAIN.poison, 'quagmire', 4);
add('south', 'objects', S, 'cliff_bluff flatstones beans coop kennel ringpost');
add('south', 'objects', S, 'lamp_sunk2', 2);
add('south', 'objects', F, 'rail_down');
add('south', 'objects', S, 'hatpost lamp_sunk', 2);
add('south', 'objects', S, 'bramble');
add('south', 'objects', F, 'undertow_00 undertow_10 undertow_01 undertow_11', 4);
add('south', 'objects', S, 'post_sunk');
add('south', 'objects', F, 'footprints jetty_end');
add('south', 'objects', F, 'hen hen_white mallard mallard_hen gull hermit', 2);
add('south', 'objects', F, Array.from({ length: 9 }, (_, i) => `firepath_${i % 3}${Math.floor(i / 3)}`).join(' '), 2);
add('south', 'foreground', F, 'pie', 2);
add('south', 'foreground', F, 'chimney_bent');
export const SOUTH_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['wreck', 6, 8], ['wreckfront', 6, 2], ['sealrock1', 2, 2, 2], ['sealrock2', 2, 2, 2], ['sealrock3', 2, 1, 2], ['keelboats', 4, 3], ['boatframe', 3, 2], ['holedboat', 3, 2], ['bigfish', 3, 2],
  ['willowtree', 3, 3], ['willowlet', 2, 2], ['sparkcable', 5, 1], ['liftcable', 5, 1], ['upbridge', 1, 5], ['lighthouse', 4, 6], ['watermill', 4, 3], ['cottage', 5, 4], ['mooredcrate', 2, 2, 2], ['grottomouth', 2, 1, 2], ['landslide', 6, 9],
  ['reefa', 2, 2, 2], ['reefb', 2, 2, 2], ['reefc', 2, 2, 2], ['reefd', 2, 2, 2], ['reefe', 2, 1, 2], ['reeff', 2, 1, 2], ['reefg', 1, 1, 2], ['swell', 4, 1, 4], ['culvert', 1, 1, 2], ['lavacrack', 2, 1, 4], ['ironspan', 3, 3], ['gallows', 1, 2], ['sandstep', 7, 1], ['sandstep2', 5, 1], ['weir', 3, 1, 2],
];
for (const [id, w, h, frames] of SOUTH_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('south', 'objects', S, `${id}_${x}${y}`, frames);
add('landmarks', 'objects', F, 'bridge_iron', 2);
// One big thing each for screens that would otherwise look like their neighbours (art in src/platform/art/landmarks.ts).
export const LANDMARKS: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['sleeper', 3, 3], ['wagon', 3, 2],
  ['ropeferry', 6, 1, 2], ['acorn', 2, 2, 2], ['greatfruit', 2, 2, 2], ['greatstump', 3, 2], ['skydoor', 3, 5, 2],
];
for (const [id, w, h, frames] of LANDMARKS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('landmarks', 'objects', S, `${id}_${x}${y}`, frames);
// region 5: the mountains (art in src/platform/art/peaks.ts)
add('mountains', 'objects', F, 'strides strides_end setts snow_melt path_end path_in fray_snow_in fray_snow fray_sand fray_sand_s');
add('mountains', 'objects', S, 'ledge_pine');
add('mountains', 'objects', F, 'summit_00 summit_10 summit_20 summit_01 summit_11 summit_21 pine_mirror', 2);
add('mountains', 'objects', S, 'ribbon_pole prop_stub rag_stub slate_stack bridge_folded_n bridge_folded_s');
add('mountains', 'foreground', F, 'ledge_pine_top fray_sand_in rails_over cleft_top cleft_low spring_00 spring_10 spring_01 spring_11');
// The fronts of the dungeons as whole buildings (art in src/platform/art/fronts.ts): front_<id>_<column><row>.
export const FRONTS: readonly (readonly [id: string, w: number, h: number])[] = [['d01', 7, 4], ['d02', 7, 5], ['d03', 9, 3], ['d04', 5, 5], ['d05', 9, 3], ['d06', 7, 4], ['d07', 9, 4], ['d08', 7, 4], ['c12', 6, 5], ['wing', 2, 7], ['step', 7, 4], ['tower', 1, 3], ['hall', 7, 4]];
for (const [id, w, h] of FRONTS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('fronts', 'objects', S, `front_${id}_${x}${y}`);
add('fronts', 'objects', S, 'cave_shut door_shut');
add('decor', 'objects', F, 'trodden cable_buried snow_flags_0 snow_flags_1 snow_flags_2 bridge_stubs');
add('decor', 'objects', S, 'lily_mat lily_mat_flower grave_slab hearth_cold winch_post');
add('decor', 'objects', S, 'lantern_pole', 2);
add('foreground', 'foreground', F, 'lantern_wall wisp_lamp', 2);
for (let m = 1; m < 16; m++) add('decor', 'objects', F, `cable_${m}`);
// region 7: the desert and the ash (art in src/platform/art/desert.ts). Large pictures are cut into tiles <picture>_<column><row>.
add('ground', 'ground', TERRAIN.ice, 'glass');
export const DESERT_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number, flat?: 1])[] = [
  ['strike', 3, 3, 1, 1], ['slagrail', 4, 1, 1, 1], ['basin', 4, 2, 1, 1], ['craneplate', 1, 1, 1, 1], ['bridgehang', 2, 1, 2, 1], ['bridgerest', 2, 1, 2, 1], ['ropering', 1, 1, 1, 1], ['meltfoot', 1, 1, 1, 1], ['slaglump', 1, 1, 1, 1], ['cranehook', 1, 1, 1, 1],
  ['fulgur', 3, 2], ['glasstree', 5, 5], ['wyrm', 3, 4], ['spillcrate', 1, 1], ['potdown', 1, 1], ['sackdown', 1, 1], ['sandpillar', 1, 1], ['sandstump', 1, 1], ['sanddrum', 1, 1], ['sandblock', 1, 1], ['alley', 1, 4], ['hutwall', 1, 3], ['fang', 1, 1], ['lavastone', 1, 1],
  ['gatetower', 1, 3], ['shrine', 5, 4], ['deadteam', 1, 3], ['hoopstake', 1, 1], ['hoopwon', 1, 1], ['charstump', 1, 1, 2],
  ['bridgehead', 4, 1], ['bridgefoot', 4, 1], ['wirerack', 3, 1], ['rodrest', 1, 1], ['firepail', 1, 1, 2], ['gloverack', 1, 1],
  ['wallleft', 1, 1], ['wallright', 1, 1], ['walllow', 1, 1], ['wallend', 1, 1], ['slaba', 1, 1], ['slabb', 1, 1], ['slabc', 1, 1], ['slabd', 1, 1],
  ['crane', 5, 4], ['burnttrain', 4, 2, 4], ['gianthand', 4, 2, 4],
];
for (const [id, w, h, frames, flat] of DESERT_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('desert', 'objects', flat ? F : S, `${id}_${x}${y}`, frames === 1 ? undefined : frames);
add('desert', 'objects', F, 'flags_loose flags_sand flags_dark plate_bent hoop_ring seat_mat');
add('desert', 'objects', F, 'vent_0 vent_1 vent_2 steps_lit', 2);
add('desert', 'foreground', F, 'awning_gate_0 awning_gate_1');
// region 8: the marsh and the far north-east (art in src/platform/art/marsh.ts)
add('marsh', 'ground', TERRAIN.deep, 'blackwater', 4);
add('marsh', 'ground', F, 'boards_old');
add('marsh', 'objects', S, 'peat_stack spade milestone_0 milestone_1 milestone_2 milestone_3 heron');
add('marsh', 'objects', S, 'grave_lamp', 2);
add('marsh', 'objects', F, 'mud_prints milestone_slab');
// (large ones, art in src/platform/art/marshpics.ts, are cut into tiles <picture>_<column><row>)
export const MARSH_PICTURES: readonly (readonly [id: string, w: number, h: number, frames?: number])[] = [
  ['sunkfence', 5, 2, 2], ['sunkcrow', 1, 2, 2], ['causeway', 7, 2, 2], ['causeruin', 6, 2, 2], ['roadstub', 3, 2, 2], ['roadsteps', 3, 1, 2], ['roadend', 3, 2, 2], ['peatcut', 9, 3], ['birdhide', 3, 4, 2], ['mending', 2, 2],
  ['belfry', 7, 4, 2], ['bellframe', 4, 1], ['barrow', 6, 2], ['tornroof', 7, 2], ['roofbits', 3, 1], ['corner', 1, 3], ['coilgate', 3, 2], ['roadpost', 1, 1, 2], ['nest', 3, 1],
];
for (const [id, w, h, frames] of MARSH_PICTURES) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) add('marsh', 'objects', S, `${id}_${x}${y}`, frames);
add('marsh', 'ground', F, 'hearth_floor');
add('marsh', 'objects', S, 'pumpkin_rot fallen_block mangrove ruin_window');
add('marsh', 'objects', F, 'reeds_dry purse_lost wet_rubble paving_loose walk_end');
add('marsh', 'objects', F, 'candle_stubs', 2);
add('far', 'foreground', F, 'wire_torn mangrove_canopy purse_front');
add('far', 'foreground', F, 'wire_box', 2);
add('far', 'objects', S, 'lean lean_small');
add('far', 'objects', F, 'sky_stair cut_trunk');
add('far', 'foreground', F, 'lean_top cut_crown');
add('structures', 'objects', S, 'toll_post toll_fork');
add('structures', 'foreground', F, 'toll_pole_0 toll_pole_1');
// region 4: the Great Lake (art in src/platform/art/lake.ts). Reefs and rafts of lilies are drawn as heaps over all their cells.
add('lake', 'objects', S, 'reef reef_dark reef_palace toll_table yard_gate cairn weir ice_spike stallkept_tray stallkept_tray_full stallold_tray stallold_tray_full');
add('lake', 'objects', S, 'warm_vent', 4);
add('lake', 'objects', S, 'rag_pole rag_pole_b', 2);
add('lake', 'objects', F, 'slick slick_sheen raft raft_w raft_e gutter gutter_e lift_basket road_stones tuft_edge');
add('lake', 'objects', F, 'net_float net_float_w', 2);
add('lake', 'foreground', F, 'shutters shutters_w');
add('lake', 'foreground', F, 'rag_top rag_top_b trickle_foot lava_well', 2);
add('lake', 'foreground', F, 'trickle', 4);
for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) add('lake', 'objects', F, `ford_${x}${y}`);
for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) add('lake', 'objects', S, `beacontower_${x}${y}`);
for (const id of ['stallkept', 'stallold']) for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) add('lake', 'objects', S, `${id}_${x}${y}`);
// the north (art in src/platform/art/snow.ts); big things are cut into <name>_<column><row>
const cut = (name: string, w: number, h: number, row0 = 0): string => Array.from({ length: w * (h - row0) }, (_, i) => `${name}_${i % w}${row0 + Math.floor(i / w)}`).join(' ');
add('north', 'ground', TERRAIN.pit, `sky`);
add('north', 'ground', F, 'thaw hollow');
add('north', 'objects', S, `${cut('skull', 3, 2)} ice_saw`);
add('north', 'objects', S, 'falls_ice falls_ice_lip falls_ice_foot bentdead_01 bentdeadw_11 snow_dog');
add('north', 'objects', S, `falls_lip falls_body falls_foot`, 4);
add('north', 'objects', F, `shade mist bridge_worn`);
add('north', 'objects', F, 'rut_v rut_h rut_ne rut_nw rut_se rut_sw');
add('north', 'foreground', F, `bentdead_00 bentdead_10 bentdead_11 bentdeadw_00 bentdeadw_10 bentdeadw_01`);
add('north', 'foreground', F, 'icicle_row');
add('north', 'foreground', F, `falls_veil`, 4);
// Its big pictures (art in src/platform/art/northern.ts): <name>_<column><row>; 'solid', or 'flat' for what lies on the ground or hangs above it, 'below' for ground far down.
export const NORTH: readonly (readonly [id: string, w: number, h: number, lie: 'solid' | 'flat' | 'below', frames?: number])[] = [
  ['hull', 7, 5, 'solid'], ['whale', 10, 7, 'solid'], ['ribs', 10, 7, 'flat'], ['crackn', 3, 4, 'flat'], ['cracks', 3, 3, 'flat'], ['rod', 1, 1, 'flat'], ['digcabin', 7, 4, 'solid'], ['abyss', 10, 9, 'below'],
  ['fold', 5, 5, 'solid'], ['sledges', 2, 2, 'solid'], ['wreckedsledge', 2, 2, 'solid'], ['icesledge', 2, 2, 'solid'], ['iceblocka', 1, 1, 'solid'], ['iceblockb', 1, 1, 'solid'],
  ['floebank', 6, 2, 'flat'], ['sawn', 4, 1, 'flat'], ['under', 5, 2, 'flat'], ['shore', 1, 3, 'flat'], ['icefront', 5, 3, 'flat'], ['poolrim', 1, 1, 'flat'], ['squall', 5, 1, 'flat'], ['lidends', 2, 1, 'flat'], ['icemouth', 2, 1, 'solid'], ['icespring', 1, 1, 'solid'], ['icelid', 3, 1, 'solid'], ['icelet', 1, 1, 'solid'],
  ['icestore', 4, 2, 'solid'], ['bigfire', 2, 2, 'solid', 4], ['firesmoke', 2, 1, 'flat', 4], ['wisp', 1, 1, 'flat', 4],
  ['stonea', 1, 2, 'solid'], ['stoneb', 1, 2, 'solid'], ['stonec', 1, 2, 'solid'], ['clothends', 1, 1, 'flat', 4], ['grotto', 1, 2, 'flat'], ['stake', 1, 1, 'flat'],
  ['towerh', 6, 4, 'flat'], ['towerl', 6, 7, 'flat'], ['caps', 7, 4, 'flat', 2], ['scrape', 1, 1, 'flat'], ['spilled', 1, 1, 'solid'],
];
for (const [id, w, h, lie, frames] of NORTH) add('north', lie === 'below' ? 'ground' : 'objects', lie === 'solid' ? S : lie === 'below' ? TERRAIN.pit : F, cut(id, w, h), frames);
// upper halves of the tall trees (the renderer adds them by itself where a map has none)
add('foreground', 'foreground', F, 'swamp_canopy palm_canopy dead_canopy');
// The things of the main story (art in src/platform/art/mainthings.ts): <id> when it is one tile, else cut into <id>_<column><row>.
// 'solid' stands on its cells; 'flat' lies on the ground; 'over' hangs before a wall or in the air (foreground); 'tall' has its lowest
// row on the objects layer, solid, and the rest above it on the foreground. Every one is also a whole picture, `prop:<id>`.
export type Stands = 'solid' | 'flat' | 'over' | 'tall';
export const MAIN_THINGS: readonly (readonly [id: string, w: number, h: number, stands: Stands, frames?: number])[] = [
  ['bucket', 1, 1, 'solid'], ['bucket_water', 1, 1, 'solid'], ['bucket_fish', 1, 1, 'solid', 2], ['bread_basket', 1, 1, 'solid'], ['jo_lantern', 1, 1, 'solid', 2], ['ore_crate', 1, 1, 'solid'], ['ladder', 1, 2, 'tall'],
  ['blue_ball', 1, 1, 'flat'], ['oswin_hat', 1, 1, 'flat'], ['wet_prints_v', 1, 1, 'flat'], ['wet_prints_h', 1, 1, 'flat'], ['bucket_rings', 1, 1, 'flat'],
  ['post_bell', 1, 2, 'tall'], ['gate_bell', 1, 1, 'over'], ['pull_h', 1, 1, 'over'], ['pull_v', 1, 1, 'over'], ['pull_se', 1, 1, 'over'], ['pull_sw', 1, 1, 'over'], ['pull_end', 1, 1, 'over'],
  ['tag_board', 2, 2, 'over'], ['tag_board_full', 2, 2, 'over'], ['tally_beam', 3, 1, 'over'], ['lunch_pails', 6, 1, 'solid'], ['cut_board', 1, 1, 'flat'],
  ['lab_chair', 2, 2, 'tall'], ['bowl_spoon', 1, 1, 'flat'], ['tin_bowl', 1, 1, 'flat'], ['bowls_tea', 1, 1, 'flat', 2],
  ['folding_chair', 1, 1, 'solid'], ['blanket_flat', 2, 1, 'flat'], ['blanket_half', 1, 1, 'flat'], ['blanket_folded', 1, 1, 'flat'], ['candle_camp', 1, 2, 'solid'],
  ['sunshade', 3, 3, 'tall'], ['rubbing_string', 2, 1, 'over'], ['watch_stool', 1, 1, 'solid'], ['cowbell_post', 1, 2, 'tall'], ['mooring_post', 1, 1, 'solid'], ['mooring_tied', 1, 1, 'solid'],
  ['chalk_map', 3, 3, 'flat'], ['veil_wash', 4, 2, 'tall', 2], ['veil_wash_still', 4, 2, 'tall'], ['spear_stack', 1, 2, 'tall'], ['gray_cake', 1, 1, 'flat'], ['coat_hooks', 1, 1, 'over'],
];
for (const [id, w, h, stands, frames] of MAIN_THINGS) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const above = stands === 'over' || (stands === 'tall' && y < h - 1);
  add('story', above ? 'foreground' : 'objects', above || stands === 'flat' ? F : S, w * h === 1 ? id : `${id}_${x}${y}`, frames);
}

/** What lies on the ground: a scene lays it under everybody's feet unless it says otherwise. */
export const LIES: ReadonlySet<string> = new Set(MAIN_THINGS.filter(([, , , stands]) => stands === 'flat').map(([id]) => id));
/** The layer of a prop ("prop:<id>" or "prop:<id>:<state>") a scene puts on the stage. */
export const propLayer = (sprite: string, how: unknown): 'floor' | 'over' => (how === 'floor' || (how !== 'over' && LIES.has(sprite.split(':')[1] ?? '')) ? 'floor' : 'over');

// the things a place tells its story by (sizes and cells in src/core/placepics.ts)
for (const [id] of PLACE_PICS) for (const c of placePic(id).cells) add('places', c.layer, c.solid ? S : F, c.tile, placePic(id).frames === 1 ? undefined : placePic(id).frames);

export const TILES: readonly TileDef[] = defs;
export const TILE_BY_ID: ReadonlyMap<string, TileDef> = new Map(TILES.map((t) => [t.id, t]));
export const TILE_IDS: ReadonlySet<string> = new Set(TILES.map((t) => t.id));

/** Default terrain for a tile id (floor when unknown or empty). */
export function tileTerrain(id: string | null): number {
  return id === null ? F : (TILE_BY_ID.get(id)?.terrain ?? F);
}
