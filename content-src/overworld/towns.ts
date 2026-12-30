// Hand-laid plans for the eight settlements. Coordinates are local to the
// town's origin (top-left tile on the overworld). The generator in
// content-src/maps/overworld.ts stamps them.

export type Rect = readonly [x: number, y: number, w: number, h: number];

export interface TownPlan {
  id: string;
  /** Overworld tile of local (0, 0). */
  ox: number;
  oy: number;
  w: number;
  h: number;
  wall: string;
  roof: string;
  window: string | null;
  chimney: boolean;
  street: string;
  /** Ground laid under the whole plan before anything else (optional). */
  base?: string;
  /** Ground rectangles: [tile, x, y, w, h]. Painted before streets. */
  fills?: readonly (readonly [string, number, number, number, number])[];
  streets: readonly Rect[];
  /** [place, x, y, w, h, roof override]. The door is in the bottom row, centred. */
  buildings: readonly (readonly [string, number, number, number, number, string?])[];
  /** Object tiles: [tile, x, y]. */
  deco: readonly (readonly [string, number, number])[];
  waystone: readonly [number, number];
  sign: readonly [number, number];
  /** Road attachment points (on a street), by compass name. */
  exits: Readonly<Record<string, readonly [number, number]>>;
  /**
   * [name, look, x, y, text, wander, script]. The text is true in every state of
   * the game. The script, written with outside() in content-src/towns/people/<town>.ts, says
   * what the villager says now and takes the place of the text.
   */
  npcs: readonly (readonly [string, string, number, number, string, boolean, string?])[];
  rest?: readonly [number, number];
  /**
   * Set dressing, applied last by content-src/overworld/dress.ts: [how, tile, x, y].
   * 'floor' lays walkable decor on a bare walkable cell, 'over' hangs a foreground
   * overlay on a solid cell, 'swap' trades one solid object for another. None of
   * them can change where anyone walks; the build fails if an entry does not fit.
   */
  extras?: readonly (readonly ['floor' | 'over' | 'swap', string, number, number])[];
  /** Open fields outside the fences: free grass in these rectangles becomes farmland (and grows crops). */
  fields?: readonly Rect[];
}

export const TOWNS: readonly TownPlan[] = [
  {
    // K20. Fishing village on the Willow river: the hero's home.
    id: 'willowbrook', ox: 92, oy: 165, w: 28, h: 20, wall: 'wall_wood', roof: 'roof_red', window: 'window_wood', chimney: true, street: 'dirt_path',
    fills: [
      ['cobble', 10, 8, 6, 4],
      ['farm', 1, 13, 9, 4],
      ['dock_floor', 24, 9, 6, 2], ['dock_floor', 28, 6, 2, 8],
    ],
    streets: [[0, 9, 26, 2], [12, 0, 2, 20], [2, 18, 24, 2], [9, 0, 3, 4]],
    buildings: [
      ['elder', 1, 4, 5, 4], ['store', 7, 4, 5, 4], ['home', 15, 4, 5, 4], ['tackle', 21, 4, 5, 4, 'roof_blue'],
      ['house1', 14, 13, 5, 4], ['boatshop', 20, 13, 6, 4, 'roof_blue'],
    ],
    deco: [
      ['well', 14, 11], ['sunflower', 0, 12], ['fence', 1, 12], ['fence', 2, 12], ['fence', 3, 12], ['lantern_post', 4, 12], ['lantern_post', 6, 12], ['fence', 7, 12], ['fence', 8, 12], ['fence', 9, 12],
      ['fence', 0, 13], ['fence', 0, 14], ['scarecrow', 0, 15], ['fence', 0, 16], ['hay_bale', 0, 17], ['fence', 1, 17], ['fence', 2, 17], ['fence', 3, 17], ['fence', 4, 17], ['fence', 5, 17], ['fence', 6, 17], ['fence', 7, 17], ['pumpkin', 8, 17], ['pumpkin', 9, 17],
      ['boat_l', 26, 8], ['boat_r', 27, 8], ['cart', 19, 17], ['market_crate_fish', 26, 17], ['flower_bed', 14, 8], ['flower', 20, 8], ['bush', 6, 3], ['bush', 20, 3], ['tree', 26, 2], ['tree', 3, 1], ['flower', 16, 12], ['stall', 10, 11],
    ],
    waystone: [10, 1], sign: [1, 8],
    extras: [
      ['floor', 'flower_bed', 11, 8], ['floor', 'fishing_net', 29, 7], ['floor', 'fishing_net', 28, 13],
      // the old mill by the river, south of the village, takes the place of a clump of trees
      ['swap', 'windmill_tl', 22, 31], ['swap', 'windmill_tr', 23, 31], ['swap', 'windmill_ml', 22, 32], ['swap', 'windmill_mr', 23, 32], ['swap', 'windmill_bl', 22, 33], ['swap', 'windmill_br', 23, 33],
    ],
    fields: [[-6, 13, 5, 3], [4, 20, 6, 2], [16, 31, 5, 3]],
    exits: { w: [0, 9], n: [12, 0], s: [12, 19], e: [29, 12] },
    npcs: [
      ['Old Bram', 'fisher', 28, 11, "Morning! River's high, so the trout are biting. There's a good spot west of the village, too.", false, 'town_willowbrook_bram'],
      ['Tilly', 'child', 12, 12, "Your dog's got a wet nose! Can I pet him?", true, 'town_willowbrook_tilly'],
      ['Farmer Hazel', 'villager2', 5, 11, "Have you come to look at my pumpkins? Biggest I've ever grown. Don't let your dog dig there!", true, 'town_willowbrook_hazel'],
      ['Robin', 'villager', 22, 11, "Are you after bait? Corwin's got some at the boatyard, at the south end of the village. And tell Pip he still owes me a marble.", false, 'town_willowbrook_robin'],
      ['Greta', 'villager3', 11, 16, "Shoo! Out of there! Not you. The hens are in my beans again.", true, 'town_willowbrook_greta'],
    ],
  },
  {
    // F10. The Sylvan village under the old trees.
    id: 'leafhollow', ox: 40, oy: 79, w: 24, h: 16, wall: 'wall_leaf', roof: 'roof_leaf', window: 'window_wood', chimney: false, street: 'dirt_path',
    fills: [['grass_flowers', 5, 11, 5, 3], ['grass_flowers', 14, 5, 2, 3]],
    streets: [[0, 9, 24, 2], [11, 5, 2, 11], [15, 11, 3, 4]],
    buildings: [['elder', 9, 1, 5, 4], ['shop', 2, 4, 5, 4], ['house1', 17, 4, 5, 4]],
    deco: [
      ['tree', 0, 1], ['tree', 7, 1], ['tree', 15, 1], ['tree', 23, 1], ['tree', 0, 14], ['tree', 23, 13], ['bench', 8, 12], ['mushroom_glow', 6, 12], ['mushroom', 9, 13], ['flower', 5, 13],
      ['well', 7, 7], ['mushroom_glow', 20, 12], ['berry_bush', 21, 14], ['beehive', 2, 13], ['flower', 14, 8], ['fallen_log', 20, 9 - 1], ['tree', 1, 8 - 1],
    ],
    waystone: [16, 12], sign: [13, 8],
    // lantern fruit glows in the old trees
    extras: [['over', 'lantern_hang', 7, 1], ['over', 'lantern_hang', 15, 1], ['over', 'lantern_hang', 1, 7], ['over', 'lantern_hang', 23, 13], ['over', 'lantern_hang', 0, 14], ['floor', 'stepping_stone', 8, 11], ['floor', 'stepping_stone', 7, 12], ['floor', 'stepping_stone', 7, 13]],
    exits: { w: [0, 9], e: [23, 9], s: [11, 15] },
    npcs: [
      ['Fennel', 'sylvan', 9, 8, "Oh! You made me jump. This is Leafhollow. Elder Thistlewane lives in the house just up there.", true, 'town_leafhollow_fennel'],
      ['Sorrel', 'sylvan', 19, 8 + 3, "I like to pick berries by the old sanctuary. I don't go now.", false, 'town_leafhollow_sorrel'],
      ['Clover', 'sylvan', 6, 11, "It's going to rain. Can you smell it?", true, 'town_leafhollow_moss'],
      ['Old Yarrow', 'sylvan_elder', 14, 6, "The Mossy Hollow? It's across the river. Go out by the north road, then west, and stay on the path.", false, 'town_leafhollow_yarrow'],
    ],
  },
  {
    // Q14. Lakeside trade town on the east shore of the Great Lake.
    id: 'stillwater', ox: 153, oy: 114, w: 20, h: 14, wall: 'wall_stone', roof: 'roof_blue', window: 'window_stone', chimney: true, street: 'cobble',
    fills: [['dock_floor', -7, 5, 7, 2], ['dock_floor', -7, 3, 2, 7]],
    streets: [[0, 5, 20, 2], [9, 0, 2, 14], [3, 12, 17, 2], [3, 7, 3, 5]],
    buildings: [['inn', 2, 1, 6, 4], ['shop', 12, 1, 5, 4], ['house1', 12, 8, 5, 4]],
    deco: [
      ['boat_r', 1, 4], ['boat_l', 0, 4], ['stall', 7, 8], ['stall', 7, 10], ['market_crate_fish', 18, 4], ['well', 18, 9], ['flower', 11, 8], ['flower', 17, 11], ['palm', 1, 9], ['berry_bush', 0, 11], ['market_crate_fruit', 6, 8],
    ],
    waystone: [4, 9], sign: [11, 4],
    extras: [['floor', 'fishing_net', -7, 8], ['floor', 'fishing_net', -6, 3]],
    exits: { n: [9, 0], e: [19, 5], s: [9, 13], w: [3, 13] },
    npcs: [
      ['Harbourmaster Jo', 'fisher', -2, 5, "The Sunken Palace is out in the lake. See those posts in the water? They go all the way there.", false, 'town_stillwater_jo'],
      ['Pell', 'shopkeeper', 8, 9, "If you want a fire and a chair, the inn's right behind me.", false, 'town_stillwater_pell'],
      ['Nan', 'villager3', 14, 7, "My sister's in Sunwell, out in the desert. It's along the east road, but I've been lost in the fog there more than once.", true, 'town_stillwater_nan'],
      ['Rook', 'child', 6, 12, "I saw a fish as big as a boat! Nobody believes me.", true, 'town_stillwater_rook'],
    ],
  },
  {
    // P7. Cairnfolk terraces cut into the highland rock.
    id: 'stonehaven', ox: 144, oy: 50, w: 22, h: 14, wall: 'wall_stone', roof: 'roof_stone', window: 'window_stone', chimney: true, street: 'cobble',
    streets: [[0, 5, 22, 2], [11, 5, 2, 9], [4, 7, 3, 5]],
    buildings: [['forge', 2, 1, 6, 4], ['hall', 9, 0, 7, 5], ['shop', 17, 1, 4, 4]],
    deco: [
      ['anvil', 8, 4], ['ore_pile', 1, 4], ['statue', 15, 9], ['well', 17, 10], ['stone_wall', 14, 8], ['stone_wall', 15, 8], ['stone_wall', 16, 8], ['stone_wall', 17, 8], ['stone_wall', 18, 8], ['stone_wall', 19, 8],
      ['stone_wall', 0, 8], ['stone_wall', 1, 8], ['stone_wall', 2, 8], ['boulder', 20, 11], ['boulder', 1, 11], ['crate_mine', 16, 4], ['bench', 9, 11], ['lantern_post', 10, 12], ['lantern_post', 13, 12],
    ],
    waystone: [5, 10], sign: [13, 7],
    exits: { w: [0, 5], e: [21, 5], s: [11, 13] },
    npcs: [
      ['Granit', 'cairn', 9, 7, "We're miners, most of us. Warden Brakka's in the hall, if you want her. It's right behind me.", false, 'town_stonehaven_granit'],
      ['Slate', 'cairn_smith', 7, 5 + 2, "The mines? Out by the east road. It isn't far.", false, 'town_stonehaven_slate'],
      ['Pebble', 'cairn', 15, 11, "I'm sixty! That's about six, for one of you. I'm going to be taller than the hall.", true, 'town_stonehaven_pebble'],
      ['Tessa', 'villager2', 19, 7, "I come up from Stillwater to buy iron. Three days uphill, every time!", true, 'town_stonehaven_tessa'],
    ],
  },
  {
    // J6. Snowbound cabins around a fire that never goes out.
    id: 'frostwick', ox: 84, oy: 42, w: 22, h: 14, wall: 'wall_log', roof: 'roof_snow', window: 'window_wood', chimney: true, street: 'snow_path',
    streets: [[0, 5, 22, 2], [10, 5, 2, 9], [15, 7, 3, 5], [4, 7, 5, 4]],
    buildings: [['inn', 8, 0, 6, 5], ['shop', 1, 1, 5, 4], ['house1', 15, 1, 5, 4]],
    deco: [
      ['snow_pine', 0, 1], ['snow_pine', 21, 1], ['snow_pine', 0, 12], ['snow_pine', 21, 12], ['lantern_post', 7, 4], ['woodpile', 14, 4], ['woodpile', 6, 4], ['fence', 3, 11], ['fence', 4, 11], ['fence', 5, 11], ['fence', 7, 11], ['woodpile', 8, 11],
      ['bench', 5, 8], ['stump', 7, 8], ['snow_rock', 13, 11], ['snowman', 19, 9],
    ],
    waystone: [16, 10], sign: [12, 7],
    exits: { w: [0, 5], e: [21, 5], s: [10, 13] },
    rest: [6, 9],
    npcs: [
      ['Inga', 'villager3', 12, 8 + 1, "You look frozen. The inn's just north of here, the big cabin. Go and get warm.", false, 'town_frostwick_inga'],
      ['Bjarn', 'villager', 3, 7, "The tower? East road, north to the three standing stones, and west from there. I don't go up there if I can help it.", true, 'town_frostwick_bjarn'],
      ['Little Odda', 'child', 18, 8, "Look, I made a snow dog! It's just like yours. Yours is warmer, though.", true, 'town_frostwick_odda'],
      ['Torsten', 'fisher', 8, 9, "There's a good fishing spot north-west of the village. I've had Snow Smelt and Ice Char there.", false, 'town_frostwick_halvar'],
    ],
  },
  {
    // T13. Sandstone market around the only sweet water for days.
    id: 'sunwell', ox: 180, oy: 105, w: 22, h: 15, wall: 'wall_sand', roof: 'roof_sand', window: 'window_stone', chimney: false, street: 'cobble',
    fills: [['shallows', 8, 8, 6, 3], ['water', 9, 8, 4, 3]],
    streets: [[0, 6, 22, 2], [4, 11, 13, 2], [6, 6, 2, 7], [14, 6, 2, 7], [10, 11, 2, 4], [16, 8, 4, 4]],
    buildings: [['market', 8, 0, 7, 4], ['sage', 1, 2, 5, 4], ['house1', 16, 2, 5, 4]],
    deco: [
      ['palm', 8, 8], ['palm', 13, 10], ['stall', 3, 9], ['stall', 4, 9], ['stall', 12, 5], ['plant_pot', 7, 4], ['pot', 15, 4 + 1], ['cart', 0, 8], ['cactus', 20, 13], ['cactus', 1, 13], ['palm', 21, 9], ['market_crate_fruit', 5, 9], ['well', 2, 11],
    ],
    waystone: [18, 9], sign: [9, 5],
    extras: [['floor', 'rug_round', 6, 10], ['floor', 'rug_round', 13, 5]],
    exits: { w: [0, 6], e: [21, 6], s: [10, 14] },
    npcs: [
      ['Azim', 'shopkeeper', 4, 10, "Dates! Figs! For tonics and bait, see Zafira, in the Market Hall.", false, 'town_sunwell_azim'],
      ['Nerith', 'elder', 3, 8, "There's a whole city under the sand, just north-east of town. We call it the Buried Citadel.", false, 'town_sunwell_nerith'],
      ['Dalia', 'villager3', 12, 13, "Our well's never run dry. Nadim looks after it, with a lot of help from his goats.", true, 'town_sunwell_dalia'],
      ['Kesh', 'villager2', 17, 13, "If you're going to Emberstead, by the volcano, it's a long way down the south road. Take water.", true, 'town_sunwell_kesh'],
    ],
  },
  {
    // D17. Stilt houses and boardwalks over the marsh.
    id: 'reedbank', ox: 22, oy: 139, w: 22, h: 15, wall: 'wall_reed', roof: 'roof_thatch', window: 'window_wood', chimney: false, street: 'dock_floor', base: 'shallows',
    fills: [['dock_floor', 8, 0, 6, 4], ['dock_floor', 1, 2, 5, 4], ['dock_floor', 16, 2, 5, 4], ['dock_floor', 14, 9, 5, 4], ['dock_floor', 12, 5, 1, 1]],
    streets: [[0, 6, 22, 2], [10, 4, 2, 11], [12, 10, 2, 2], [3, 8, 2, 4]],
    buildings: [['elder', 8, 0, 6, 4], ['shop', 1, 2, 5, 4], ['house1', 16, 2, 5, 4]],
    deco: [
      ['reeds', 1, 9], ['reeds', 2, 10], ['reeds', 7, 9], ['reeds', 8, 12], ['lilypad', 6, 10], ['lilypad', 7, 13], ['lilypad', 19, 13], ['reeds', 20, 9], ['reeds', 13, 13], ['dock_post', 0, 13], ['dock_post', 21, 12], ['swamp_tree', 7, 1],
      ['market_crate_fish', 6, 5], ['sack', 15, 5], ['barrel', 18, 12], ['reeds', 15, 1], ['lilypad', 14, 3], ['reeds', 0, 1],
    ],
    waystone: [16, 10], sign: [12, 5],
    extras: [['floor', 'fishing_net', 3, 9], ['floor', 'fishing_net', 18, 9]],
    exits: { w: [0, 6], e: [21, 6], s: [10, 14] },
    npcs: [
      ['Wick', 'fisher', 4, 11, "This is Reedbank. Mind the edge. And stay out of the bad water in the marsh. It stings.", false, 'town_reedbank_wick'],
      ['Old Rill', 'elder', 15, 12, "I fish down at the south-west corner of the village. It's mostly loach. I had a Lantern Gar once, though. I still talk about it.", false],
      ['Fen', 'child', 8, 7 - 1, "I caught three frogs today. I let them all go again. One of them came back.", true, 'town_reedbank_fen'],
      ['Orla', 'villager2', 17, 7, "I mend the boardwalks. This one's new. Would you jump on it for me?", true, 'town_reedbank_orla'],
    ],
  },
  {
    // R20. Smiths who work the mountain's own fire.
    id: 'emberstead', ox: 164, oy: 167, w: 22, h: 14, wall: 'wall_ember', roof: 'roof_ember', window: 'window_stone', chimney: true, street: 'cobble',
    fills: [['obsidian', 1, 8, 8, 4], ['lava', 2, 9, 6, 2]],
    streets: [[0, 5, 22, 2], [10, 5, 2, 9], [15, 7, 3, 5]],
    buildings: [['forge', 8, 0, 7, 5], ['shop', 1, 1, 5, 4], ['house1', 16, 1, 5, 4]],
    deco: [
      ['anvil', 7, 4], ['anvil', 13, 7], ['machine', 14, 7 + 1], ['forge_fire', 6, 4], ['lava_rock', 0, 12], ['lava_rock', 21, 12], ['lava_vent', 20, 9], ['weapon_rack', 15, 4], ['lantern_post', 9, 12], ['lantern_post', 12, 12], ['lava_rock', 0, 1],
      // A rim of rocks round the lava pool. It is open only at the fishing bank (4, 8) and the cell east of it.
      ['lava_rock', 2, 8], ['lava_rock', 3, 8], ['lava_rock', 6, 8], ['lava_rock', 7, 8], ['lava_rock', 1, 9], ['lava_rock', 1, 10], ['lava_rock', 8, 9], ['lava_rock', 8, 10],
      ['lava_rock', 2, 11], ['lava_rock', 3, 11], ['lava_rock', 4, 11], ['lava_rock', 5, 11], ['lava_rock', 6, 11], ['lava_rock', 7, 11],
    ],
    waystone: [16, 10], sign: [12, 7],
    extras: [['floor', 'ember_bloom', 1, 8], ['floor', 'ember_bloom', 8, 8], ['floor', 'ember_bloom', 8, 11], ['floor', 'ember_bloom', 1, 11], ['floor', 'floor_scorch', 8, 5]],
    exits: { w: [0, 5], e: [21, 5], s: [10, 13] },
    npcs: [
      ['Smith Ulla', 'cairn_smith', 9, 7, "We're smiths, all of us. Forgemaster Dagny's in the forge. She'll be the one shouting.", false, 'town_emberstead_ulla'],
      ['Garnet', 'villager', 4, 7, "That west road goes all the way to Willowbrook, by the lake. I walked it once. I took the boots off a week later.", true],
      ['Ashby', 'villager2', 19, 8 - 1, "The Shattered Fortress? You take the east road, as far as it goes.", true, 'town_emberstead_ashby'],
      ['Bryn', 'child', 13, 10, "When I grow up I'm going to make a sword as big as me! Bigger!", true, 'town_emberstead_bryn'],
    ],
  },
];
