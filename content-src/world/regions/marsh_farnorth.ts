// Region 8: two countries that share nothing but a chapter.
//
// The marsh (A8 to D11): water, reeds, black roots, peat, boards on posts.
// Brown mud, boards and old stone carry, and the way never breaks off. Reeds
// standing in water are a wall; pale dry stalks on the ground part.
// The far north-east (O1 to P5): violet grass and white paving over the void.
// What is broken there shows where its other half would be in teal and pink.

import { defineRegion, type Screen } from '../compose';
import type { Legend } from '../legend';
import { boat, cave, gateway, houses, spread, type Stamp, landmark } from '../stamps';

const house = houses('reedbank');

const MARSH: Legend = {
  m: 'd03_floor', //             trodden mud: always safe
  '-': 'dock_floor',
  '=': 'cobble',
  g: 'grass',
  h: 'highland',
  E: { g: 'water', o: 'tall_reeds', f: 'cattail', t: 1 }, // a reed bed: a wall
  v: { o: 'crop_ripe' }, //      dry stalks: push through
  j: { g: 'water', o: 'cattail' },
  n: { g: 'water', o: 'dock_post' },
  R: { g: 'water', o: 'dead_tree' }, // black roots in dark water
  F: { g: 'water', o: 'fence' },
  // The causeway from the south: a band with arches in it, and below it the piers they stand on.
  a: { g: 'water', o: 'stone_wall' },
  A: { g: 'water', f: 'arch_top', t: 1 },
  p: { g: 'd03_floor', o: 'peat_stack' }, // peat stacked to dry
  y: 'root_floor',
  '^': { g: 'cobble', o: 'cliff_stairs' },
};
const FAR: Legend = {
  '.': 'veil_grass',
  c: 'd08_floor',
  x: 'void',
  L: { g: 'veil_grass', o: 'rift_shard' },
  V: { g: 'veil_grass', o: 'veil_tree' },
  W: { g: 'd08_floor', o: 'd08_wall' },
  P: { g: 'd08_floor', o: 'pillar' },
  Q: { g: 'd08_floor', o: 'broken_pillar' },
  r: { g: 'void', o: 'roof_stone' }, // the Temple's roof, adrift between P3 and P4
  '^': { g: 'void', o: 'sky_stair', t: 0 },
  G: { g: 'void', o: 'rift_crack' }, // where something is missing
};
const marsh = (s: Screen): Screen => ({ base: 'marsh', ...s, legend: { ...MARSH, ...s.legend } });
const far = (s: Screen): Screen => ({ base: 'veil_grass', plain: true, ...s, legend: { ...FAR, ...s.legend } });

/** Overhead things (lamps in the air, tree crowns), whatever layer the tile usually lies on. */
const over = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  for (const [x, y] of at) p.over(x, y, tile);
};

export default defineRegion({
  region: 8,
  base: 'marsh',
  screens: {
    // ------------------------------------------------------------ the marsh
    // A field went under. Its fence walks out into the water, and its scarecrow still minds it.
    A8: marsh({
      legend: { f: { g: 'd03_floor', o: 'fence' } },
      map: [
        'SESEEDEESE',
        'E~~j.~~~qS',
        'EfffmfFFnE',
        'D.mmmmo~~n',
        'Eommoooomm',
        'Eommoooomm',
        'E~ommmmmmm',
        'SEoommm.oE',
        'EESEmmmESE',
      ],
      stamps: [spread('scarecrow', [7, 1]), spread('pumpkin', [4, 1])],
      put: [['dig_23', 5, 3]],
      foes: [['bog_slime', 2, 3], ['bog_slime', 5, 6]],
    }),

    // One column, less of it at every mile. Where the last should be stands something else.
    B8: marsh({
      legend: { 0: 'milestone_0', 1: 'milestone_1', 2: 'milestone_2', 3: 'milestone_3' },
      map: [
        'SEEDEEESEE',
        'E~aAaAaA~E',
        'Ej~~a~a~qS',
        'S..0.1.2.3',
        'm=========',
        'mm========',
        'm=========',
        'aAaAaAa--n',
        'aEaEaEa---',
      ],
      stamps: [spread('floor_moss', [2, 4], [6, 6]), spread('floor_crack', [5, 5], [8, 4]), spread('clover', [4, 3])],
      put: [['ws:forgotten_causeway', 1, 3]],
    }),

    // The road was one piece once. Down the steps, through the wet, up again.
    C8: marsh({
      legend: { k: { g: 'water', o: 'rock' } },
      map: [
        'DEESE===EE',
        'E~~~~===~S',
        'E~aAa===~E',
        'S~a~~===~E',
        '===~~===~m',
        '===k~===~m',
        '==^w.a^amm',
        'aAwwwwwwmE',
        'SEEnEEDESE',
      ],
      stamps: [spread('floor_rubble', [2, 4], [5, 5], [3, 7]), spread('floor_crack', [2, 5], [5, 4], [7, 3]), spread('floor_moss', [0, 5], [6, 2])],
      put: [['dig_07', 4, 6]],
      foes: [['dusk_bat', 4, 4], ['dusk_bat', 8, 3]],
    }),

    // Deep water, and the peat cut from beside it stacked to dry.
    D8: marsh({
      legend: { K: 'peat_wall', e: 'd03_floor', '~': 'blackwater', w: { g: 'blackwater', t: 3 } },
      map: [
        'SKKKKKKKKK',
        'E.~~~~~KKK',
        'E.~~~~~K.K',
        'D.~~~~w..g',
        'mm.~~~..gg',
        'mmm.....gg',
        'mmppeppe.E',
        'E.ppeppe.D',
        'EESEEEDESE',
      ],
      stamps: [spread('grass_tuft', [7, 4], [8, 3]), spread('clover', [7, 5]), spread('spade', [1, 2])],
      put: [['fishing_7', 4, 4], ['keep_17', 8, 2], ['legend_marsh', 6, 3]],
      foes: [['bog_slime', 4, 6]],
    }),

    // Somebody watches birds from here, and keeps a stove going.
    A9: marsh({
      legend: { t: { g: 'water', o: 'roof_thatch' }, u: { g: 'water', o: 'wall_reed' }, i: { g: 'water', o: 'window_wood' } },
      map: [
        'ESEEmmmESE',
        'E~~j.mm~~E',
        'ttt..m~q~S',
        'ttt..m~~~E',
        'uiu.m.~~~E',
        'n~nmmm----',
        'E~.mmm----',
        'D~mmm~n---',
        'ESmmmEEEnE',
      ],
      stamps: [boat(6, 4), spread('heron', [7, 1])],
      put: [['rest_7', 3, 4]],
    }),

    B9: marsh({
      legend: { B: { g: 'dock_floor', o: 'barrel' } },
      map: [
        '......E---',
        '......~--n',
        '......q--n',
        '......~--E',
        'B-----~--S',
        '----------',
        '-----q~---',
        '--~~~~~---',
        'EnEEEEnEES',
      ],
      stamps: [house(0, 0, 6, 4, 'shop', { sign: 'shop' }), spread('market_crate_fish', [2, 4]), spread('fishing_net', [4, 5])],
      put: [['ws:reedbank', 5, 4], ['sign_reedbank', 1, 4], ['poi_reedbank', 6, 5], ['npc_26', 3, 6], ['fishing_6', 2, 7]],
    }),

    // Seven graves, a light for each, and nobody in a hurry.
    C9: marsh({
      plain: true,
      legend: { T: { g: 'marsh', o: 'grave_lamp' }, c: 'marsh' },
      map: [
        'S....SETES',
        'E....T.c.E',
        'D....c..TT',
        'S....TT.cE',
        'n----cc..T',
        '----------',
        '-------~--',
        '--n---~~--',
        'ESE---EnES',
      ],
      stamps: [house(1, 0, 4, 4, 'elder', { roof: 'roof_stone', doorAt: 1 }), over('lantern_hang', [4, 3]), spread('flower_white', [6, 1]), spread('bench', [4, 4])],
      put: [['npc_27', 1, 4], ['npc_28', 8, 4]],
    }),

    // Whole boards lead across. The dark ones lead to the purse, all but the last step. Orla gets round to them in the end.
    D9: marsh({
      legend: { '%': 'boards_old' },
      map: [
        'EDEE....ES',
        'S~j~....~E',
        'E~~~....jD',
        'En~j....~E',
        'E.pm-----n',
        '----------',
        '---o%ooo--',
        '---o%o-o--',
        'E--ESEEEDE',
      ],
      stamps: [house(4, 0, 4, 4, 'house1', { roof: 'wall_wood' }), spread('roof_thatch', [4, 0], [5, 0], [4, 1], [5, 1]), spread('crate', [8, 4])],
      put: [['npc_29', 3, 4]],
      foes: [['bog_slime', 5, 6]],
      add: [
        ['pickup', 'purse', 6, 7, { item: 'crowns:15' }],
        ['patch', 'mended_1', 5, 7, { cond: 'restored.d03', terrain: 0, tile: 'dock_floor' }],
        ['patch', 'mended_2', 7, 7, { cond: 'restored.d05', terrain: 0, tile: 'dock_floor' }],
      ],
    }),

    // Three lamps with nobody under them, and one spot they never leave.
    A10: marsh({
      map: [
        'SEmmmESEEE',
        'E.mmm~~~jE',
        'D.mm~~~~~S',
        'Ejmm~~~~~E',
        'E~.mmmmmmm',
        'E~~m~mmmmm',
        'EE~m~~~~mm',
        'SEj~~~~q~E',
        'EEESEESEDS',
      ],
      stamps: [boat(6, 2), over('lantern_hang', [2, 5], [4, 6], [2, 7])],
      put: [['frag_08', 3, 6], ['dig_22', 1, 2]],
      foes: [['bog_slime', 2, 4]],
    }),

    // Only the ridge and the belfry stand above the reeds. The beam in front has hooks for four small bells.
    B10: marsh({
      legend: { r: { g: 'water', o: 'roof_stone' }, W: { g: 'water', o: 'wall_stone' }, i: { g: 'water', o: 'window_stone' }, b: { g: 'd03_floor', o: 'bell_small' }, B: { g: 'water', o: 'bell_great' } },
      map: [
        'EDErrEWAWS',
        'E~rrrrWBWE',
        'Dj~rrrWiWS',
        'E~~~jr~jqE',
        'mm.bbbb.mm',
        'mmmmmmmmmm',
        'mmmmmmm.mm',
        'E~mmm.~~jE',
        'SEmmmEEnEE',
      ],
      put: [['toy_bells', 5, 5]],
      foes: [['dusk_bat', 1, 2], ['dusk_bat', 6, 3]],
    }),

    // You see where something moves, never what. At the end of the longest lane somebody sat on a nest.
    C10: marsh({
      plain: true,
      map: [
        'ESE---ESEE',
        'EEE---EEEE',
        'E...vE...S',
        'E.EE.E.E.E',
        'm..v.v.E.E',
        'mm.EEE.E.E',
        'm..E...v.E',
        'EE.v..mmmE',
        'EESEEEmmmS',
      ],
      put: [],
      foes: [['bog_slime', 4, 4], ['bog_slime', 8, 4], ['dusk_bat', 7, 2]],
      add: [['pickup', 'nest', 1, 2, { item: 'crowns:10' }]],
    }),

    // The only hill for miles, and somebody is buried in it. The lamps have gone out by the door, one after another.
    D10: marsh({
      legend: { '#': 'cliff_dark', d: 'd06_floor2' },
      map: [
        'E--EE###ES',
        'SmmD#####D',
        'Emm######S',
        'E~m#######',
        'E~mmhhhh.D',
        'S~..mmhh~E',
        'Ej..hhhh~E',
        'E.....==~D',
        'EESE===ESE',
      ],
      stamps: [gateway('d06', 4, 1), spread('cobble', [4, 7], [5, 7], [6, 7]), over('lantern_hang', [5, 4], [3, 5], [1, 4])],
      put: [['d06_rift_1', 2, 5], ['d06_rift_2', 1, 7], ['d06_rift_3', 3, 7], ['d06_scar_1', 2, 6], ['d06_scar_2', 3, 6], ['d06_scar_3', 2, 7], ['d06_scar_4', 3, 7]],
    }),

    // Black roots in black water. Two ways go through; the third ends where the tide left something.
    B11: marsh({
      map: [
        'SDmmmSSDSS',
        'SRmmmR~RRD',
        'D~mRmmm.RS',
        'SR.~~RR..S',
        'D~..R~~Rmm',
        'SRR.R~R~mm',
        'S.......mm',
        'DRRE~EE~ES',
        'SSDSSSSDSS',
      ],
      put: [['keep_16', 1, 6]],
      foes: [['dusk_bat', 7, 3], ['dusk_bat', 3, 5], ['bog_slime', 5, 6]],
    }),

    // The candles have been carried down the steps, one by one.
    C11: marsh({
      map: [
        'ESEDEEmmmS',
        'E..gggmmmE',
        'S.g####gmD',
        'ES######mE',
        'mm.....mmS',
        'mmmm=mmmmm',
        'mm.....mmm',
        'E~~j~~q.mm',
        'EESEDEEESE',
      ],
      stamps: [cave('cave_10', 4, 3), spread('sarcophagus', [5, 4]), spread('candle_cluster', [3, 4], [4, 5], [3, 6])],
      put: [['dig_21', 1, 2]],
      foes: [['bog_slime', 5, 6]],
    }),

    // Somebody walked here with mud on his boots. He did not turn round.
    D11: marsh({
      // the same mud as on E11: it swallows whoever steps in
      legend: { X: { g: 'quagmire', t: 4 }, I: { g: 'quagmire', o: 'lamp_sunk' } },
      map: [
        'SEDE===ESE',
        'E~.====XXX',
        'Dj.==X=IXI',
        'E.mmmmmXXX',
        'E.m====XXX',
        'mmm==X=IXI',
        'mm..=XXXXX',
        'mm...XXXXX',
        'ESEEDXXXXX',
      ],
      stamps: [spread('mud_prints', [5, 3], [6, 3]), spread('floor_rubble', [4, 6], [6, 1]), spread('floor_crack', [5, 4], [4, 2])],
      put: [['d06_rift_4', 3, 6], ['d06_rift_5', 3, 7], ['d06_scar_5', 2, 6], ['d06_scar_6', 2, 7], ['d06_scar_7', 3, 7]],
      add: [['patch', 'walk_e', 7, 3, { cond: 'is:revealed', terrain: 0, tile: 'bridge' }, 3, 2]],
    }),

    // ------------------------------------------------------------ the far north-east
    // Somebody climbed as far as the steps go, and set something down.
    O1: far({
      // A flight of steps, a door at the top, and no wall for it to be in.
      stamps: [landmark('skydoor', 3, 1, ['###', 'ooo', 'ooo', 'ooo', 'ooo'])],
      legend: { s: { g: 'void', t: 0 } },
      map: [
        'xxxxxxxxxx',
        'xxxxxxxVLx',
        'xLxsssx..x',
        'xxxsssxx.x',
        'xxxsssxxxx',
        'xxxsssxxxx',
        'x.......xx',
        'xx......xx',
        'xxx...xxxx',
      ],
      put: [['keep_18', 4, 2]],
      foes: [['veil_shade', 6, 6]],
    }),

    // One rank from the south-west up to the north-east, great ones first. The ground split where they pulled.
    O2: far({
      legend: { C: { g: 'veil_grass', o: 'lean' }, L: { g: 'veil_grass', o: 'lean_small' } },
      map: [
        'xxx...xxxx',
        'xxx...Lxxx',
        'xxx..L.xxx',
        'xx..L..xxx',
        'xx........',
        'x.CGxxG...',
        'xC.G..G...',
        'xxL......x',
        'xxxxxx...x',
      ],
      stamps: [over('lean_top', [2, 4], [1, 5])],
      put: [['dig_24', 3, 7]],
      foes: [['rift_mite', 4, 6], ['rift_mite', 5, 6], ['rift_mite', 7, 5]],
    }),

    // An orchard in rows. Here the trunks, there the crowns.
    P2: far({
      legend: { G: { g: 'void', o: 'ghost_trunk' }, U: { g: 'veil_grass', o: 'stump' }, q: { g: 'veil_grass', o: 'rift_crack' } },
      map: [
        'xxxxxxxxxx',
        'x....xxxqx',
        'x.U.Uxxxxx',
        'x.....xxxx',
        '..U.U.GxGx',
        '......xxxx',
        '..U.V.GxGx',
        'xx.....xxx',
        'xxxx...xxx',
      ],
      stamps: [over('veil_canopy', [6, 3], [8, 3], [6, 5], [8, 5])],
      put: [['gate_rift_p2', 5, 1, { w: 3, props: { tile: 'veil_grass', offTile: 'rift_crack' } }], ['frag_10', 8, 1]],
      foes: [['veil_shade', 3, 3]],
    }),

    O3: far({
      legend: { g: 'grass', T: { g: 'grass', o: 'tree' }, P: { g: 'grass', o: 'pine' } },
      map: [
        'TPTTTV...V',
        'TTggg....V',
        'Pgggg...LV',
        'gggg.....x',
        'ggg...L.xx',
        'gg.......x',
        'Tg......Vx',
        'TT.....xxx',
        'PT...xxxxx',
      ],
      stamps: [spread('flower_white', [2, 2], [1, 5]), spread('flower_red', [3, 1]), spread('veil_bloom', [5, 2], [3, 6], [6, 6])],
      put: [['ws:veils_edge', 3, 3]],
    }),

    // Two chairs, one fire. The Temple's roof goes by below.
    P3: far({
      legend: { l: { g: 'house_floor', o: 'ruin_wall' }, i: { g: 'house_floor', o: 'window_stone' }, f: 'house_floor', C: { g: 'house_floor', o: 'chair' } },
      map: [
        'xxVx...xxx',
        'xx......Lx',
        'x.lif.flxx',
        'x.lffffl.x',
        'x.lCfCff.x',
        'x..fffff.x',
        'xx....l.xx',
        'xxxx..xxxx',
        'xxxrrrxxxx',
      ],
      stamps: [spread('pot', [6, 3])],
      put: [['rest_9', 4, 4], ['dig_25', 5, 5]],
    }),

    // Four slabs, and a fifth that somebody sat on.
    O4: far({
      legend: { C: { g: 'd08_floor', o: 'chair' } },
      map: [
        'xx...xxxxx',
        'xxccccxccx',
        'xxcccccccx',
        'xxxcxxxccx',
        '.cccxCxxcx',
        '.cccxxxxcx',
        '.cccxxcccc',
        'xxxccccccc',
        'xxxxxxcccc',
      ],
      stamps: [spread('floor_crack', [2, 5], [8, 7], [3, 2])],
      put: [['d08_rift_4', 8, 3], ['d08_rift_5', 2, 5], ['d08_scar_5', 7, 1], ['d08_scar_6', 8, 1], ['d08_scar_7', 8, 2]],
    }),

    // The front, the roof that let go of it, and the third piece in the east.
    P4: far({
      map: [
        'xrrrrrrrxx',
        'xxxxxxxxxW',
        'xcccccccxW',
        'xcccccccxQ',
        'xccccccccx',
        'xccccccccx',
        'cccccccccx',
        'cccccccccx',
        'cxxxcccxxx',
      ],
      stamps: [gateway('d08', 1, 2)],
      put: [['d08_rift_1', 8, 4], ['d08_rift_2', 8, 5], ['d08_rift_3', 8, 7], ['d08_scar_1', 2, 6], ['d08_scar_2', 2, 7], ['d08_scar_3', 3, 7], ['d08_scar_4', 1, 7]],
    }),

    // A colonnade in two halves. The wire still runs from the dead coil to the bars.
    O5: far({
      legend: { '<': { g: 'd08_floor', o: 'ledge_w' }, q: { g: 'd08_floor', o: 'wall_pipe' }, o: { g: 'd08_floor', o: 'wall_conduit_node' } },
      map: [
        'WWGxWWcccx',
        'WcxGcccccx',
        'PcGxPcPccx',
        'xxxWWqoccc',
        'xxxPcPcccc',
        '<cxPcPcQcc',
        '<cxxccccxx',
        '<cxxxcccxx',
        'xxxxxxxxxx',
      ],
      stamps: [cave('cave_11', 4, 3)],
      put: [['nook_35', 4, 5]],
      // The coil under the end of the wire, or the bars themselves.
      add: [['conduit', 'coil', 6, 4, { flag: 'gone.overworld.nook_35', run: '0,-1 -2,-1 -2,1' }], ['mark', 'blink', 4, 6], ['mark', 'blink_far', 1, 6, { far: true }]],
      foes: [['rift_mite', 7, 6], ['rift_mite', 7, 3]],
    }),

    // One wall stands in each world. Violet: here. Teal, across it: there.
    P5: far({
      legend: { w: { g: 'veil_grass', t: 1 }, f: { g: 'veil_grass', o: 'flower_bed' }, u: { g: 'veil_grass', o: 'stump' }, q: { g: 'd08_floor', o: 'rift_crack' }, b: { g: 'veil_grass', o: 'trough' } },
      map: [
        'xxxxcccxxx',
        'xccccccccx',
        'xcwwwwwwcx',
        'ccwf.fuwcx',
        'ccw..q.wcx',
        'ccwb.f.wcx',
        'xcwwwwwwWx',
        'xccccccxxx',
        'xxxxxxxxxx',
      ],
      put: [['chest_24', 5, 4]],
      foes: [['veil_shade', 6, 5], ['veil_shade', 8, 5]],
      add: [
        ['patch', 'here_nw', 2, 2, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 2, 1],
        ['patch', 'here_ne', 5, 2, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 3, 1],
        ['patch', 'here_sw', 2, 6, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 2, 1],
        ['patch', 'here_se', 5, 6, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 3, 1],
        ['patch', 'here_w', 2, 3, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 1, 3],
        ['patch', 'here_e', 7, 3, { cond: 'phase:b', terrain: 0, tile: 'veil_grass', offTile: 'd08_wall' }, 1, 3],
        ['patch', 'both_n', 4, 2, { cond: 'phase:b', terrain: 1, tile: 'wall_teal', offTile: 'd08_wall' }],
        ['patch', 'both_s', 4, 6, { cond: 'phase:b', terrain: 1, tile: 'wall_teal', offTile: 'd08_wall' }],
        ['patch', 'there', 4, 3, { cond: 'phase:b', terrain: 1, tile: 'wall_teal', offTile: 'wall_teal_off' }, 1, 3],
        ['patch', 'there_s', 4, 7, { cond: 'phase:b', terrain: 1, tile: 'wall_teal', offTile: 'wall_teal_off' }],
      ],
    }),
  },
});
