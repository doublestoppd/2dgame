// Region 3: the crossroads and the plains. Straw-coloured ground, field walls,
// hedges and sheaves; the widest roads, a fence always in reach.

import { TILE_BY_ID } from '../../../src/core/tileset';
import { defineRegion, type Screen } from '../compose';
import { fill, spread, windmill, type Stamp, landmark } from '../stamps';

/** A picture that is still to be painted, and what stands there until it is. */
const pic = (tile: string, until: string): string => (TILE_BY_ID.has(tile) ? tile : until);
const painted = (tile: string): boolean => TILE_BY_ID.has(tile);
/** A picture of w x h tiles, cut into tiles `<name>_<column><row>`. */
const large = (name: string, x: number, y: number, w: number, h: number): Stamp => (p) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.object(x + i, y + j, `${name}_${i}${j}`);
};
/** Any tile in the layer above the hero. */
const above = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => p.over(x, y, tile));

/** The hollow log, four wide and three high: he walks in at its west end and comes out behind the east one. */
const hollowLog = (x: number, y: number): Stamp => (p) => {
  for (let i = 0; i < 4; i++) {
    p.object(x + i, y, `glog_${i}0`); p.object(x + i, y + 2, `glog_${i}2`);
    p.object(x + i, y + 1, i ? `glog_in${i}` : 'glog_mouth');
    if (i) p.over(x + i, y + 1, `glog_${i}1`);
  }
};
/** The round floor of the crossroads, five by five: its rim. The nine cells inside are patches, because the rays light up one by one. */
const roundFloor = (x: number, y: number): Stamp => (p) => { for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (i % 4 === 0 || j % 4 === 0) p.object(x + i, y + j, `round_${i}${j}`); };
/** Both sides of the stone bridge, four wide; its road lies in the two rows between them, its feet in the row below. */
const oldBridge = (x: number, y: number): Stamp => (p) => { for (let i = 0; i < 4; i++) { p.object(x + i, y, `bridge_north_${i}0`); p.object(x + i, y + 3, `bridge_south_${i}0`); p.object(x + i, y + 4, `bridge_south_${i}1`); } };
/** Ruts that swing over to the next column on their way south. */
const rutBend = (x: number, y: number): Stamp => (p) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) p.object(x + i, y + j, `rut_bend_${i}${j}`); };
/** Roots that hang out of a step: [column, row of the step, look]. */
const hanging = (...at: readonly (readonly [number, number, number])[]): Stamp => (p) => { for (const [x, y, k] of at) { p.over(x, y, `roots_lip${k}`); p.object(x, y + 1, `roots_hang${k}`); } };

/** Tracks of the old ore line. */
const rails = (dir: 'h' | 'v', ...at: readonly (readonly [number, number])[]): Stamp => spread(`minecart_track_${dir}`, ...at);

/** The rays of the round floor (cells of its picture), clockwise from the north. */
const RAYS = [[2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1]] as const;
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

/** High grass (`,`) and mown lanes. */
const HARE_FIELD = [
  'WWWWWWWWWW',
  'W::::,,,WW',
  'W:,,:,,,,W',
  'W,Q;:::,,W',
  'W:,,::,:,,',
  'W:::,Q;:::',
  'W,:,,:,,:,',
  'W,::,:,::b',
  'W::.bbbTTT',
];
/** The grass stands up along the near edge of every bed. */
const mown: Stamp = (p) => HARE_FIELD.forEach((row, y) => [...row].forEach((c, x) => {
  if (/[,;]/.test(c) && y < 8 && !/[,;bQ]/.test(HARE_FIELD[y + 1]![x]!)) p.object(x, y, 'mow_edge');
}));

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
        'W........T',
        'WQ.Q.QQ..b',
        'WQ.Q...QQT',
        'WQQQ.QQ..b',
        'T........b',
        'T.....666W',
        'TTb...bbbW',
      ],
      stamps: [spread('flower_red', [2, 2]), fill('highland', 5, 0, 5, 2), fill('snow', 6, 0, 2), spread('pebbles', [8, 0], [7, 2])],
      put: [['chest_16', 2, 4]],
      // The loose one: old straw with weeds in it.
      add: [loose('sheaf', 'sheaf', 2, 3, 1, 1, "This one's only leaning there."), ['patch', 'straw', 2, 3, { cond: '!gone.overworld.g5_sheaf', terrain: 0, tile: 'hay_bale' }]],
      foes: [['meadow_slime', 6, 4], ['meadow_slime', 3, 6]],
    },

    // The road goes on, over there.
    H5: {
      legend: { B: { g: 'snow', o: 'snow_bush' }, Y: { g: 'snow', o: 'snow_pine' }, N: { g: 'snow', o: 'bridgehead_w' }, M: { g: 'snow', o: 'bridgehead_e' }, n: 'bridgehead_w', m: 'bridgehead_e', '=': { g: 'current', o: 'bridge_v' }, '[': { g: 'current', o: 'bridge_tip_n', t: 7 }, ']': { g: 'current', o: 'bridge_tip_s', t: 7 } },
      map: [
        'YYYB+++BYY',
        'YB*N+++M+B',
        '##}@[[[}}#',
        '##}}]}]@!#',
        '##!}=]=}}#',
        'T..n:::m.T',
        'T...:::..b',
        'TT..:::.bb',
        'TTTT:::WWW',
      ],
      stamps: [spread('cart', [8, 1])],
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
        '#...w.....',
        '#####^^^##',
      ],
      stamps: [
        spread('boat_l', [5, 4]), spread('boat_r', [6, 4]),
        spread('wheel_lost', [3, 6]),
        spread('driftwood', [1, 7], [8, 7]),
        spread('pebbles', [3, 7]), rails('h', [8, 6], [9, 6]),
        above('rock_spring', [7, 1]), above('gravel_lip', [4, 8]), spread('gravel_end', [4, 7]),
      ],
      put: [['pickup_wash_i5', 2, 3]],
      add: [loose('heap_1', 'drift', 2, 3, 2), loose('heap_2', 'drift', 5, 6, 2), loose('heap_3', 'drift', 1, 5, 1, 2)],
      foes: [['field_beetle', 7, 6]],
    },

    // A heart in the middle of all that noise.
    J5: {
      base: 'highland',
      legend: { V: { g: 'current', o: 'waterfall_top' }, v: { g: 'current', o: 'waterfall_bottom' }, X: { g: 'current', o: 'islet', t: 0 }, M: 'minecart_track_ramp' },
      map: [
        '##^M^#VV##',
        '##...#vv##',
        '##..R#!!##',
        '##..R!X!}#',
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
      map: [
        'TPTTbT...T',
        'P........T',
        'T........b',
        'K......KKb',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'KKKK.....b',
        'TTPTTbbbPT',
      ],
      stamps: [spread('cart', [7, 7]), spread('stump', [5, 7]), hollowLog(2, 1)],
      put: [['pickup_log_f6', 4, 2]],
      foes: [['meadow_slime', 6, 6]],
    },

    // The last row of trees, one gap, and sky.
    G6: {
      map: [
        'TPT...bbbW',
        'PTb......W',
        'TPT......W',
        'PTP......W',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'TTP.u.u..W',
        'PTTTb&bWWW',
      ],
      stamps: [landmark('greatstump', 5, 2, ['###', '###']), fill('grass', 0, 0, 3, 4), fill('grass', 3, 1, 1, 2), fill('grass', 0, 7, 3, 2), fill('grass', 3, 8)],
      add: [['pickup', 'crowns', 7, 1, { item: 'crowns:5' }]],
      foes: [['field_beetle', 4, 3], ['field_beetle', 5, 7]],
    },

    // Four roads, eight stones.
    H6: {
      plain: true,
      map: [
        'TTPb:::bTT',
        'TTb.:::.bT',
        'Tb..:::..b',
        'W...:::..b',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'W...:::..b',
        'WWW.:::.bT',
      ],
      stamps: [
        spread('floor_leaves', [0, 4], [1, 5], [0, 6]), spread('shells', [9, 4], [8, 5], [9, 6]), spread('pebbles', [6, 0]),
        (p) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) p.object(4 + i, 1 + j, `planks_${i}${j}`); },
        roundFloor(3, 3),
        ...STONES.map(([x, y], i) => above(`menhir_top_${i}`, [x, y - 1])),
      ],
      put: [['poi_crossroads', 5, 5], ['post_gate_2', 1, 7]],
      add: [
        ...STONES.map(([x, y], i) => ['patch', `stone_${i + 1}`, x, y, { cond: `restored.d0${i + 1}`, terrain: 1, tile: `menhir_lit_${i}`, offTile: `menhir_${i}` }] as const),
        // Each stone that wakes lights one ray of the floor between them, from the north round; all eight light the middle.
        ...RAYS.map(([x, y], i) => ['patch', `ray_${i + 1}`, 3 + x, 3 + y, { cond: `restored.d0${i + 1}`, terrain: 0, tile: `round_lit_${x}${y}`, offTile: `round_${x}${y}` }] as const),
        ['patch', 'ray_all', 5, 5, { cond: RAYS.map((_, i) => `restored.d0${i + 1}`).join(','), terrain: 0, tile: 'round_lit_22', offTile: 'round_22' }],
      ],
      terrain: STONES.map(([x, y]) => [x, y, 1] as const),
    },

    // Supper on the road.
    I6: {
      legend: { c: { o: 'cattail', t: 1 }, j: { g: 'shallows', o: 'reeds' } },
      map: [
        'TTTTT...TT',
        'bbbbb:::.b',
        'bbWWW.::.b',
        'b....:::.b',
        '::::::::::',
        '::::::::::',
        '::::::::::',
        'b..jwwj..W',
        'bbbccccWWW',
      ],
      stamps: [
        fill('dirt_path', 5, 0, 3), spread('pebbles', [5, 0], [7, 1]),
        large('cart_down', 4, 4, 2, 1), above('cart_down_top0', [4, 3]), above('cart_down_top1', [5, 3]),
        spread('market_crate_fish', [3, 5]),
        spread('fish_loose', [6, 3], [6, 4], [7, 4], [4, 5], [6, 5], [5, 6], [8, 6]),
      ],
      put: [['dig_08', 1, 7]],
      foes: [['meadow_slime', 6, 4], ['meadow_slime', 7, 5], ['meadow_slime', 5, 5]],
    },

    // The river lets go of its banks.
    J6: {
      base: 'grass',
      legend: { v: { g: 'current', o: 'waterfall_bottom' }, N: { g: 'water', t: 1 }, S: { g: 'water', t: 1 }, B: 'water', c: { g: 'water', o: 'cattail', t: 1 } },
      map: [
        'TTTRvvRTTT',
        'Tb.!}}!.bT',
        'T..~~~~..b',
        'b.RNNNN&.b',
        ':::====:::',
        ':::====:::',
        ':::SSSS:::',
        'b~~BBBB~~b',
        'JJ2J32c3JJ',
      ],
      stamps: [oldBridge(3, 3), fill('plains', 0, 2, 1, 2), fill('plains', 1, 3)],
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
        above('birch_canopyl', [5, 1]), above('birch_canopy', [6, 1]), above('birch_canopyr', [7, 1]),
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
        'b.888888RT',
        'b.8F98x98b',
        '...999xx88',
        '..8t9988..',
        '..88988R..',
        'b.........',
        'b.555....b',
        'TbbbTb...T',
      ],
      legend: { F: { g: 'wood_floor', o: 'hearth_cold' }, t: { g: 'wood_floor', o: 'table' }, R: { t: 1 } },
      stamps: [fill('grass', 0, 3, 1, 3), fill('grass', 1, 4), spread('wood_floor', [5, 2], [5, 5], [6, 4], [8, 2])],
      put: [['chest_27', 7, 2], ['gate_rift_g7', 6, 2, { h: 2, props: { tile: 'wood_floor' } }]],
      // The other half of the house, where it still stands.
      add: [
        // The hearth is cold here, and lit there.
        ['patch', 'hearth', 2, 2, { cond: 'phase:b', terrain: 1, tile: 'fireplace', offTile: 'wall_niche' }],
        ['patch', 'floor', 7, 3, { cond: 'phase:b', terrain: 0, tile: 'wood_floor' }],
        ['patch', 'wall_west', 2, 3, { cond: 'phase:b', terrain: 1, tile: 'stone_wall' }],
        ['patch', 'wall_east', 8, 1, { cond: 'phase:b', terrain: 1, tile: 'stone_wall', offTile: 'floor_rubble' }],
        ['patch', 'wall_south', 7, 5, { cond: 'phase:b', terrain: 1, tile: 'stone_wall', offTile: 'floor_rubble' }],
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
        '..<..:::.W',
        '...____^_.',
        '.....:::..',
        'b....:::..',
        'TTTTT:::WW',
      ],
      stamps: [fill('dirt_path', 5, 2), fill('dirt_path', 7, 5), fill('grass', 9, 5, 1, 4), fill('grass', 8, 7, 1, 2), spread('dock_post', [3, 1]), spread('turf_turn', [2, 5]), above(pic('kite_string', 'cobweb_corner_r'), ...(painted('kite_string') ? ([[4, 1], [5, 1], [6, 1]] as const) : []))],
      put: [['keep_08', 8, 1]],
      // Bindweed has grown over the gap in the wall.
      add: [loose('gap', 'weeds', 7, 1)],
      foes: [['meadow_slime', 6, 3], ['meadow_slime', 7, 4], ['field_beetle', 3, 6]],
    },

    // The marsh would drain, if anybody still turned the wheel.
    E8: {
      base: 'grass',
      legend: { C: 'stone_floor', O: 'sluice_spout', G: 'sluice_gear', '=': { g: 'current', o: 'rope_slack' }, _: { g: 'current', o: 'rope_torn' }, n: { g: 'current', o: 'dock_post' } },
      map: [
        'SWWOWWGGWW',
        'SW!}CCC!!W',
        'bW}}CCC}!W',
        '..}!}}}!}b',
        '..n=n_n=nb',
        '....:::..b',
        'S....:::.S',
        'SSS...:::S',
        'SSSSSb:::S',
      ],
      stamps: [(p) => { for (const [x, y] of [[2, 0], [3, 0], [7, 0], [8, 0], [1, 1], [1, 2], [9, 1], [9, 2]] as const) p.ground(x, y, 'current'); }, (p) => { for (const [x, y] of [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [0, 4], [1, 4], [0, 5], [0, 6], [1, 6], [0, 7], [1, 7], [2, 7], [0, 8], [1, 8]] as const) p.ground(x, y, 'marsh'); }, fill('stone_floor', 4, 0, 3), large('wheel', 7, 0, 2, 2)],
      put: [['chest_22', 5, 2]],
      foes: [['bog_slime', 4, 6]],
    },

    // High grass, and lanes that never go straight.
    F8: {
      legend: { ';': { g: 'tallgrass', f: 'fern' }, Q: { g: 'tallgrass', o: 'hay_bale' } },
      map: HARE_FIELD,
      stamps: [above('fern', [6, 1]), mown],
      put: [['toy_hare', 8, 2]],
      add: [['critter', 'hare', 8, 1, { kind: 'hare' }]],
      foes: [['field_beetle', 3, 3], ['field_beetle', 6, 5], ['field_beetle', 6, 1]],
    },

    // Fog that has found a place to sit.
    G8: {
      legend: { o: { g: 'marsh' } },
      map: [
        'TPTTTb...T',
        'T.:::::::b',
        'b::____::b',
        'b:>RoR<::b',
        '::>ooo<::b',
        '::>ooo<::T',
        '::rooo..:T',
        'T::::::::T',
        'TTb&bb&bTT',
      ],
      stamps: painted('sail_00') ? [fill('dirt_path', 1, 1), fill('plains', 2, 2), spread('turf_turn', [2, 2]), (p) => { for (const i of [0, 1]) { p.over(6 + i, 5, `sail_${i}0`); p.object(6 + i, 6, `sail_${i}1`); } }] : [spread('windmill_tl', [6, 6]), spread('windmill_tr', [7, 6])],
      put: [['chest_25', 4, 3], ['nook_25', 3, 4, { w: 3, h: 3 }]],
      foes: [['dusk_bat', 3, 1], ['dusk_bat', 8, 4]],
    },

    // Somebody always leaves wood for the next one.
    H8: {
      legend: { l: { g: 'dirt_path', o: 'fallen_log' }, o: { g: 'dirt_path' }, i: { g: 'dirt_path', o: pic('ruts', 'grass_tuft') }, c: { g: 'grass', o: 'cattail', t: 1 } },
      map: [
        'TTPTb:::TT',
        'TT...:i:.b',
        'b....:i::b',
        'b.lll::::b',
        '&uooo.:i:s',
        'b.ooou:iss',
        'b.lll.:i:s',
        'b.....:i:c',
        'TTbbPb:i:T',
      ],
      stamps: [spread('woodpile', [1, 6]), spread('cart', [1, 7]), rutBend(6, 2), fill('grass', 9, 0, 1, 4), fill('grass', 8, 0), fill('grass', 9, 7, 1, 2)],
      put: [['rest_3', 3, 4]],
    },

    // The hillside came down with its trees still on.
    E9: {
      base: 'grass',
      map: [
        '####Tb:::T',
        '####b.:::b',
        '###RR::.,b',
        'S....:TbTS',
        'S.TbT:___b',
        '--___:mmmS',
        '--...:mmmS',
        '--::::.m,S',
        ':::QQQQQQQ',
      ],
      legend: { Q: 'cliff_bluff' }, // the hill that has slid onto the road of the next screen
      stamps: [(p) => { for (const [x, y] of [[0, 3], [1, 3], [0, 4]] as const) p.ground(x, y, 'marsh'); }, hanging([2, 5, 0], [4, 5, 1], [7, 4, 0])],
      put: [['dig_10', 2, 6]],
      foes: [['bog_slime', 7, 6], ['bog_slime', 6, 5], ['dusk_bat', 3, 3]],
    },

    // You have seen it from three screens away.
    F9: {
      // The mill stream comes up from under this stone, on the next screen.
      legend: { S: { g: 'grass', o: 'moss_rock' } },
      map: [
        'W::.....bT',
        'W:<.....bT',
        'W:<.....bT',
        'W:<.......',
        'W:__^___..',
        'W:..:.....',
        'b:..:.fffb',
        'b:::::..fb',
        ':::bbSfffb',
      ],
      stamps: [greatMill, spread('trough', [7, 7]), fill('grass', 0, 0, 1, 9), fill('grass', 3, 8, 2), fill('grass', 5, 8, 5), fill('grass', 9, 6, 1, 2), fill('grass', 8, 7), fill('dirt_path', 4, 3, 1, 2), above('doorway_00', [5, 4]), above('doorway_10', [6, 4])],
      put: [['landmark_mill', 5, 2], ['toy_sheep', 3, 6]],
      add: [
        ['npc', 'wat', 2, 6, { name: 'Shepherd Wat', look: 'wat', script: 'town_willowbrook_wat', cond: 'is:wand' }],
        ...([[3, 2], [5, 6], [7, 3]] as const).map(([x, y], i) => ['critter', `ewe_${i + 1}`, x, y, { kind: 'ewe' }] as const),
      ],
    },

    // Two long beds from hedge to hedge, and one old coat.
    G9: {
      map: [
        'bbbbbbTPTT',
        'b.e4eeee:b',
        'b:e4eeee:b',
        '::e4ee4e:b',
        '::e4ee4e::',
        '::e4ee4e::',
        'b:e4ee4e::',
        'b::::e4..b',
        'WWWWbbbbbb',
      ],
      stamps: [spread('scarecrow', [5, 4]), spread(pic('turnip_giant', 'pumpkin'), [6, 2])],
      add: [['pickup', 'crowns', 8, 7, { item: 'crowns:5' }]],
      foes: [['meadow_slime', 1, 2], ['meadow_slime', 4, 2], ['meadow_slime', 7, 2]],
    },
  },
});
