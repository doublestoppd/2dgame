// Region 3: the crossroads and the plains. Straw-coloured ground, field walls,
// hedges and sheaves; the widest roads, a fence always in reach.

import { TILE_BY_ID } from '../../../src/core/tileset';
import { defineRegion, type Screen } from '../compose';
import { fill, spread, windmill, type Stamp, landmark } from '../stamps';

/** A picture that is still to be painted, and what stands there until it is. */
const pic = (tile: string, until: string): string => (TILE_BY_ID.has(tile) ? tile : until);
const painted = (tile: string): boolean => TILE_BY_ID.has(tile);
/** The same for something that has no stand-in: nothing is laid until the picture exists. */
const later = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (painted(tile) ? spread(tile, ...at) : () => {});
/** A picture of w x h tiles, cut into tiles `<name>_<column><row>`. */
const large = (name: string, x: number, y: number, w: number, h: number): Stamp => (p) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.object(x + i, y + j, `${name}_${i}${j}`);
};
/** Any tile in the layer above the hero. */
const above = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => p.over(x, y, tile));

/** Tracks of the old ore line. */
const rails = (dir: 'h' | 'v', ...at: readonly (readonly [number, number])[]): Stamp => spread(`minecart_track_${dir}`, ...at);

/** One of the eight stones of the crossroads: grey, and lit for good once its gateway is closed. */
const STONES = [[7, 2], [8, 3], [8, 7], [7, 8], [3, 8], [2, 7], [2, 3], [3, 2]] as const;

/** Something the wand knocks apart: a loose sheaf, a heap the flood left. `look` names its picture. */
const loose = (name: string, look: string, x: number, y: number, w = 1, h = 1, text = ''): NonNullable<Screen['add']>[number] => ['obstacle', name, x, y, { kind: 'brush', weak: 'strike', look, ...(text ? { text } : {}) }, w, h];

/** The great mill: four wide and four high when it is painted, the small one until then. */
const greatMill: Stamp = painted('mill_00') ? (p) => {
  large('mill', 4, 0, 4, 4)(p);
  // Below the sails there is room to walk round the foot.
  for (const y of [2, 3]) for (const x of [4, 7]) p.object(x, y, null);
} : (p) => {
  windmill(5, 1)(p);
  for (const x of [4, 5, 6, 7]) p.object(x, 0, 'bush');
  p.object(4, 1, 'sack');
};

export default defineRegion({
  region: 3,
  base: 'plains',
  legend: {
    Q: 'hay_bale',
    K: 'woodpile',
    '&': 'berry_bush',
    '%': 'cliff_snow',
    // Fast water, white where it breaks.
    '@': { g: 'current', o: 'boulder' },
    '!': { g: 'current', o: pic('foam', 'snow_drift') },
    2: { g: 'water', o: 'rock' },
    3: { g: 'water', o: 'moss_rock' },
    J: { g: 'shallows', o: 'cattail', t: 1 },
    4: { g: 'farm', o: pic('turnip', 'crop_young'), t: 1 },
    5: { g: 'farm', o: 'crop_young' },
    6: { o: 'crop_ripe' },
    7: { g: 'ruin_floor' },
    8: 'ruin_wall',
    9: { g: 'wood_floor' },
  },
  screens: {
    // Sheaves in neat pairs, and a ring of them that nobody would stack like that.
    G5: {
      map: [
        '######...#',
        '######___#',
        'W.......,T',
        'WQ.Q.QQ..T',
        'WQ.Q...QQT',
        'WQQQ.QQ..b',
        'T........b',
        'T,....666b',
        'TTb...bbbb',
      ],
      stamps: [spread('flower_red', [2, 2])],
      put: [['chest_16', 2, 4]],
      // The loose one: old straw with weeds in it.
      add: [loose('sheaf', 'sheaf', 2, 3, 1, 1, "This one's only leaning there."), ['patch', 'straw', 2, 3, { cond: '!gone.overworld.g5_sheaf', terrain: 0, tile: 'hay_bale' }]],
      foes: [['meadow_slime', 6, 4], ['meadow_slime', 3, 6]],
    },

    // The road goes on, over there.
    H5: {
      legend: { B: { g: 'snow', o: 'snow_bush' }, Y: { g: 'snow', o: 'snow_pine' }, N: { g: 'snow', o: 'dock_post' }, n: 'dock_post', '=': { g: 'current', o: 'bridge_v' } },
      map: [
        'YYYB+++BYY',
        'YB*N++++NB',
        '##}@!}}}}#',
        '##}}}}}@!#',
        '##!}=}=}}#',
        'T..n:::n.T',
        'T,..:::..b',
        'TT,.:::.bb',
        'TTTT:::WWW',
      ],
      stamps: [spread('cart', [7, 1])],
      put: [['dig_09', 7, 6]],
      foes: [['field_beetle', 3, 6]],
    },

    // Whatever the river dropped when it moved away: one old bed, and what lies in its bends.
    I5: {
      base: 'highland',
      map: [
        '##########',
        '##########',
        '#######ww#',
        '#......ww#',
        '#...wwwwz#',
        '#..wwwzz..',
        '#..ww.....',
        '#..ww.....',
        '#####...##',
      ],
      stamps: [
        spread('boat_l', [5, 4]), spread('boat_r', [6, 4]),
        spread('cart', [3, 6]),
        spread('driftwood', [1, 3], [4, 3], [5, 7]),
        rails('h', [8, 6], [9, 6]),
      ],
      put: [['pickup_wash_i5', 2, 3]],
      add: [loose('heap_1', 'drift', 2, 3, 2), loose('heap_2', 'drift', 5, 6, 2), loose('heap_3', 'drift', 1, 5, 1, 2)],
      foes: [['field_beetle', 7, 6]],
    },

    // A heart in the middle of all that noise.
    J5: {
      base: 'highland',
      legend: { V: { g: 'current', o: 'waterfall_top' }, v: { g: 'current', o: 'waterfall_bottom' }, X: { g: 'highland' } },
      map: [
        '##^^^#VVR#',
        '##...#vv##',
        '##..##!!##',
        '##..@!X!}#',
        '#...!}!}@#',
        '......}}}#',
        '.....}}}##',
        '....}}@###',
        '###RVVR###',
      ],
      stamps: [rails('v', [3, 1], [3, 2], [3, 3], [3, 4], [3, 5]), spread('minecart_track_nw', [3, 6]), rails('h', [0, 6], [1, 6], [2, 6])],
      put: [['frag_04', 6, 3]],
      foes: [['dusk_bat', 2, 4]],
    },

    // Timber waiting for carts. One trunk is wide enough to walk through.
    F6: {
      base: 'grass',
      legend: {
        9: painted('trunk_in') ? { g: 'cave_floor', o: 'trunk_in' } : 'obsidian',
        // Dark inside, whatever is painted over it.
        '(': painted('trunk_hole_w') ? { g: 'cave_floor', o: 'trunk_hole_w' } : 'obsidian', ')': painted('trunk_hole_e') ? { g: 'cave_floor', o: 'trunk_hole_e' } : 'obsidian',
        L: pic('trunk', 'wall_leaf'), M: pic('trunk_low', 'wall_leaf'),
        // Its round ends.
        1: pic('trunk_nw', 'wall_leaf'), 2: pic('trunk_ne', 'wall_leaf'), 3: pic('trunk_sw', 'wall_leaf'), 4: pic('trunk_se', 'wall_leaf'),
      },
      map: [
        'TTTTTT...T',
        'T.1LL2...T',
        'T.(99)...b',
        'K.3MM4.KKb',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'KKKK.,...b',
        'TTTTTbbbTT',
      ],
      stamps: [spread('cart', [7, 7]), spread('stump', [5, 7]), above(pic('trunk_top', 'wall_leaf'), [3, 2])],
      put: [['pickup_log_f6', 4, 2]],
      foes: [['meadow_slime', 6, 6]],
    },

    // The last row of trees, one gap, and sky.
    G6: {
      map: [
        'TPT...bbbW',
        'PTT......W',
        'TPT......W',
        'PTT......W',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'TTP.u.u..W',
        'PTTTTbbWWW',
      ],
      stamps: [landmark('greatstump', 5, 2, ['###', '###']), fill('grass', 0, 0, 3, 4), fill('grass', 3, 1, 1, 2), fill('grass', 0, 7, 3, 2), fill('grass', 3, 8)],
      add: [['pickup', 'crowns', 7, 1, { item: 'crowns:5' }]],
      foes: [['field_beetle', 4, 3], ['field_beetle', 5, 7]],
    },

    // Four roads, eight stones.
    H6: {
      plain: true,
      legend: { o: 'stone_floor', '+': 'stone_floor' },
      map: [
        'TTTb:-:bTT',
        'TTb.---.bT',
        'Tb..---..b',
        'W..=ooo=.b',
        ':::o===o::',
        ':::o=o=o::',
        ':::o===o::',
        'W..=ooo=.b',
        'WWW.:::.bT',
      ],
      stamps: [
        spread('snow_drift', [5, 0]), spread('floor_leaves', [0, 5], [1, 4], [1, 6]), spread('shells', [8, 4], [9, 5], [8, 6]),
        ...(painted('menhir_top') ? [above('menhir_top', ...STONES.map(([x, y]) => [x, y - 1] as const))] : []),
      ],
      put: [['ws:ancient_crossroads', 5, 5], ['poi_crossroads', 5, 5], ['post_gate_2', 1, 7]],
      add: STONES.map(([x, y], i) => ['patch', `stone_${i + 1}`, x, y, { cond: `restored.d0${i + 1}`, terrain: 1, tile: pic('menhir_lit', 'monument'), offTile: pic('menhir', 'stalagmite') }] as const),
      terrain: STONES.map(([x, y]) => [x, y, 1] as const),
    },

    // Supper on the road.
    I6: {
      map: [
        'TTTTT...TT',
        'bbbbb....b',
        'bbWWW...,b',
        'W,......,b',
        '::::::::::',
        '::::::::::',
        '::::ww::::',
        'b.jwwwwj.W',
        'bbbJJJJWWW',
      ],
      stamps: [
        fill('highland', 5, 0, 3, 1), fill('highland', 6, 1),
        ...(painted('cart_down_00') ? [large('cart_down', 4, 4, 2, 1)] : [spread('cart', [4, 4]), spread('crate', [5, 4])]),
        spread('market_crate_fish', [3, 5]),
        spread(pic('fish_loose', 'shells'), [5, 5], [6, 4], [7, 5], [6, 5], [7, 4], [8, 6], [4, 3]),
      ],
      put: [['dig_08', 1, 7]],
      foes: [['meadow_slime', 6, 4], ['meadow_slime', 7, 5], ['meadow_slime', 5, 5]],
    },

    // The river lets go of its banks.
    J6: {
      base: 'grass',
      legend: {
        v: { g: 'current', o: 'waterfall_bottom' }, F: { g: 'water', o: pic('parapet', 'fence') },
        O: { g: 'water', o: pic('arch', 'cave_entrance'), t: 1 }, n: { g: 'water', o: 'dock_post' }, W: { g: 'water', o: 'stone_wall' }, B: { g: 'water', o: 'mud_puddle' },
      },
      map: [
        'TTTRvvRTTT',
        'Tb.!}}!.bT',
        'T..~~~~..b',
        'b.WFFFFW.b',
        ':::====:::',
        ':::====:::',
        ':::WOOW:::',
        'b~~~BB~~~b',
        'JJnn3nn2JJ',
      ],
      stamps: [fill('plains', 0, 2, 1, 2), fill('plains', 1, 3)],
      put: [['fishing_5', 2, 7]],
      foes: [['meadow_slime', 5, 4], ['meadow_slime', 5, 5]],
    },

    // Every tree here is an oak but one.
    F7: {
      base: 'grass',
      legend: { D: pic('birch', 'dead_tree') },
      map: [
        'TTTTTTTTTT',
        'TTTTTTTTTT',
        'TTTT..D.TT',
        'TTT.......',
        '..........',
        '..........',
        '.......TTT',
        'TTTT..TTTT',
        'TTTTTTTTTT',
      ],
      plain: true,
      stamps: [
        spread('toadstools', [5, 2], [7, 2], [5, 3], [7, 3]), spread('grass_tuft', [1, 5], [3, 5], [8, 4]),
        above(pic('birch_canopy', 'snow_canopy'), [6, 1]),
      ],
      // What was in the hollow falls out in front of it.
      put: [['keep_04', 6, 3, { props: { cond: 'gone.overworld.f7_hollow' } }], ['gate_brush_f7e', 9, 3, { h: 3 }]],
      add: [loose('hollow', 'hollow', 6, 2, 1, 1, 'The trunk is hollow. Something rattles inside.')],
      foes: [['dusk_bat', 3, 3], ['dusk_bat', 2, 5]],
    },

    // Half a house. The table is laid.
    G7: {
      map: [
        'TbTTbTTTbT',
        'b.888888rT',
        'b.8F98x98b',
        '...999xx8W',
        '..8t9988..',
        '..88988r..',
        'W.........',
        'W.55,.,..b',
        'TWWbTb...T',
      ],
      legend: { F: { g: 'wood_floor', t: 1 }, t: { g: 'wood_floor', o: 'table' } },
      stamps: [fill('grass', 0, 3, 1, 3), fill('grass', 1, 4)],
      put: [['chest_27', 7, 2], ['gate_rift_g7', 6, 2, { h: 2, props: { tile: 'wood_floor' } }]],
      // The other half of the house, where it still stands.
      add: [
        // The hearth is cold here, and lit there.
        ['patch', 'hearth', 2, 2, { cond: 'phase:b', terrain: 1, tile: 'fireplace', offTile: 'wall_niche' }],
        ['patch', 'floor', 7, 3, { cond: 'phase:b', terrain: 0, tile: 'wood_floor' }],
        ['patch', 'wall_west', 2, 3, { cond: 'phase:b', terrain: 1, tile: 'wall_wood' }],
        ['patch', 'wall_east', 8, 1, { cond: 'phase:b', terrain: 1, tile: 'wall_wood' }],
        ['patch', 'wall_south', 7, 5, { cond: 'phase:b', terrain: 1, tile: 'window_wood' }],
      ],
      foes: [['field_beetle', 4, 3], ['field_beetle', 5, 4]],
    },

    // The road climbs in three steps; what lives up there comes down in one.
    H7: {
      map: [
        'TTWW:::WWT',
        'W...:::..W',
        'W____^___W',
        'b.<..:...W',
        '..<..::::W',
        '...____^_.',
        '......::..',
        'W....:::..',
        'TTTTT:::WW',
      ],
      stamps: [spread('dock_post', [3, 1]), above(pic('kite_string', 'cobweb_corner_r'), ...(painted('kite_string') ? ([[4, 1], [5, 1], [6, 1]] as const) : []))],
      put: [['keep_08', 8, 1]],
      // Bindweed has grown over the gap in the wall.
      add: [loose('gap', 'weeds', 7, 1)],
      foes: [['meadow_slime', 6, 3], ['meadow_slime', 7, 4], ['field_beetle', 3, 6]],
    },

    // The marsh would drain, if anybody still turned the wheel.
    E8: {
      base: 'grass',
      legend: { C: 'stone_floor', O: 'wall_waterfall', G: 'wall_gear', n: { g: 'current', o: 'dock_post' } },
      map: [
        'SWWOWWGGWb',
        'SW!}CCC!!W',
        'bW}}CCC}!W',
        '..}!}}}!}b',
        '..n}n}n}nb',
        ':...::::.b',
        'S::::.:::S',
        'SSSj..:::S',
        'SSSSSb:::S',
      ],
      stamps: painted('wheel_00') ? [large('wheel', 7, 0, 2, 2)] : [],
      put: [['chest_22', 5, 2]],
      foes: [['bog_slime', 4, 6]],
    },

    // High grass, and lanes that never go straight.
    F8: {
      legend: { ';': { g: 'tallgrass', f: 'fern' } },
      map: [
        'WWWWWWWWWW',
        'W::::,,,WW',
        'W:,,:,,::W',
        'W:Q;::::,W',
        'W:,,:,,:,,',
        'R::::Q;:::',
        'W,:,:,,:,,',
        'W,:,::::,b',
        'W.:.bbbTTT',
      ],
      stamps: [above('fern', [6, 1])],
      put: [['toy_hare', 8, 2]],
      add: [['critter', 'hare', 8, 1, { kind: 'hare' }]],
      foes: [['field_beetle', 3, 3], ['field_beetle', 6, 5], ['field_beetle', 6, 1]],
    },

    // Fog that has found a place to sit.
    G8: {
      legend: { o: { g: 'marsh' } },
      map: [
        'TTTTTb...T',
        'T.:::::::b',
        'b::____::b',
        'b:>RoR<::b',
        '::>ooo<::b',
        '::>ooo<:.T',
        ':.rooo..:T',
        'T.:::::::T',
        'TTbbbbbbTT',
      ],
      stamps: painted('sail_00') ? [large('sail', 6, 6, 2, 1)] : [spread('windmill_tl', [6, 6]), spread('windmill_tr', [7, 6])],
      put: [['chest_25', 4, 3], ['nook_25', 3, 4, { w: 3, h: 3 }]],
      foes: [['dusk_bat', 3, 1], ['dusk_bat', 8, 4]],
    },

    // Somebody always leaves wood for the next one.
    H8: {
      legend: { l: { g: 'dirt_path', o: 'fallen_log' }, o: { g: 'dirt_path' }, i: { g: 'dirt_path', o: pic('ruts', 'grass_tuft') }, F: { g: 'shallows', o: 'cattail', t: 1 } },
      map: [
        'TTTTb:::TT',
        'TT...:i:.b',
        'W....:i:.b',
        'f.lll.:i:F',
        'fuooo.:i:s',
        'f.ooou:i:s',
        'W.lll.:i:s',
        'W.....:i:F',
        'TTTbbb:i:T',
      ],
      stamps: [spread('cart', [1, 6]), spread('woodpile', [1, 7])],
      put: [['rest_3', 3, 4]],
    },

    // The hillside came down with its trees still on.
    E9: {
      base: 'grass',
      map: [
        '#####b:::T',
        '#####.:::b',
        '#####::.,b',
        'S....:TbTS',
        'S.TbT:___b',
        '-.___:mmmS',
        '--...:mmmS',
        '-:::::.m,S',
        ':::TTbSSSS',
      ],
      stamps: [later('roots_hang', [3, 6])],
      put: [['dig_10', 2, 6]],
      foes: [['bog_slime', 7, 6], ['bog_slime', 6, 5], ['dusk_bat', 3, 3]],
    },

    // You have seen it from three screens away.
    F9: {
      map: [
        'W.......bT',
        'W.<.....bT',
        'W.<.....bT',
        'W.<.......',
        'W.__^___..',
        'W...:.....',
        'b...:.fffb',
        'b.:::::.fb',
        ':::bbbfffb',
      ],
      stamps: [greatMill, spread('trough', [7, 7]), spread(pic('sheep', 'sack'), [2, 5], [5, 6], [1, 3]), fill('grass', 0, 0, 1, 7)],
      put: [['landmark_mill', 5, 2], ['toy_sheep', 3, 6]],
      add: [['npc', 'wat', 2, 6, { name: 'Shepherd Wat', look: 'wat', script: 'town_willowbrook_wat', cond: 'is:wand' }]],
    },

    // Two long beds from hedge to hedge, and one old coat.
    G9: {
      map: [
        'bbbbbbTTTT',
        'b..4:::::b',
        'b.:4::4::b',
        ':::4.:4:.W',
        ':::4::4:::',
        ':::4::4:::',
        'b::4:.4:::',
        'b:::::4..b',
        'WWWWbbbbbb',
      ],
      stamps: [spread('scarecrow', [5, 4]), spread(pic('turnip_giant', 'pumpkin'), [6, 2])],
      add: [['pickup', 'crowns', 8, 7, { item: 'crowns:5' }]],
      foes: [['meadow_slime', 1, 2], ['meadow_slime', 4, 2], ['meadow_slime', 7, 2]],
    },
  },
});
