// Region 8: two countries that share nothing but a chapter.
//
// The marsh (A8 to D11): water, reeds, black roots, peat, boards on posts.
// Brown mud, boards and old stone carry, and the way never breaks off. Reeds
// standing in water are a wall; pale dry stalks on the ground part.
// The far north-east (O1 to P5): violet grass and white paving over the void.
// What is broken there is broken clean through, and hangs where it was.

import { thing, type Thing } from '../../lib/things';
import { defineRegion, type Screen } from '../compose';
import { stoneLater } from '../../towns/people/more';
import type { Legend } from '../legend';
import { boat, cave, fill, gateway, houses, landmark, spread, type Stamp } from '../stamps';

const home = houses('reedbank');
/** Houses of the marsh stand on legs: under the wall there is black water, not turf. */
const house: typeof home = (x, y, w, h, place, look) => (p) => {
  for (let i = x; i < x + w; i++) p.ground(i, y + h - 1, 'blackwater');
  home(x, y, w, h, place, look)(p);
};
const KIND: Record<string, number> = { '#': 1, o: 0, '~': 2, w: 3, x: 4 };
/** A large picture of src/platform/art/marshpics.ts: '#' solid, 'o' walked over, '~' deep water, 'x' the void under it, '^' in front, '.' not laid. */
const pic = (id: string, x: number, y: number, mask: readonly string[]): Stamp => (p) => mask.forEach((row, j) => [...row].forEach((c, i) => {
  if (c === '.') return;
  if (c === '^') return p.over(x + i, y + j, `${id}_${i}${j}`);
  p.object(x + i, y + j, `${id}_${i}${j}`);
  p.terrain(x + i, y + j, KIND[c]!);
}));

const MARSH: Legend = {
  m: 'd03_floor', //             trodden mud: always safe
  '-': 'dock_floor',
  '=': 'cobble',
  g: 'grass',
  h: 'highland',
  E: { g: 'water', o: 'tall_reeds', f: 'cattail', t: 1 }, // a reed bed: a wall
  v: { o: 'reeds_dry' }, //      dry stalks: push through
  j: { g: 'water', o: 'cattail' },
  n: { g: 'water', o: 'dock_post' },
  R: { g: 'blackwater', o: 'mangrove' }, // black roots in dark water
  a: { g: 'water', t: 1 }, //     under the pictures of the old road
  p: { g: 'd03_floor', o: 'peat_stack' }, // peat stacked to dry
  y: 'root_floor',
  '^': { g: 'shallows', t: 0 }, // steps into the wash (a picture)
};
/** At night they rope off the ends of the boards, where the lights are. Nobody has to since the crypt is quiet. */
const rope = (id: string, x: number, y: number, w: 2 | 3): readonly [number, number, Thing] => [x, y, thing(id, `walkrope${w}`, '', { cond: '!restored.d06' })];
const FAR: Legend = {
  '.': 'veil_grass',
  c: 'd08_floor',
  x: 'void',
  L: { g: 'veil_grass', o: 'rift_shard' },
  V: { g: 'veil_grass', o: 'veil_tree' },
  W: { g: 'd08_floor', o: 'd08_wall' },
  P: { g: 'd08_floor', o: 'pillar' },
  Q: { g: 'd08_floor', o: 'broken_pillar' },
  r: 'void', //                 where the Temple's roof goes by (pictures)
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
      legend: { f: { g: 'd03_floor', o: 'fence' }, F: { g: 'water', t: 1 }, '1': 'd03_floor' },
      map: [
        'SESEEDEESE',
        'E~~jm~~FqS',
        'Efffm1FFFE',
        'D.mmmmo~~F',
        'Eommoooomm',
        'Eommoooomm',
        'E~ommmmmmm',
        'SEoommm.oE',
        'EESEmmmESE',
      ],
      stamps: [pic('sunkcrow', 7, 0, ['^', '#']), pic('sunkfence', 5, 2, ['####.', '....#']), spread('pumpkin_rot', [4, 1])],
      put: [['dig_23', 5, 3]],
      foes: [['bog_slime', 2, 3], ['stilt_croaker', 5, 6]],
    }),

    // One column, less of it at every mile. Where the last should be there is only its slab, and a frog.
    B8: marsh({
      legend: { 0: 'milestone_0', 1: 'milestone_1', 2: 'milestone_2', 3: 'milestone_3' },
      map: [
        'SEEDEEESEE',
        'E~aaaaaa~E',
        'Ej~~a~a~qS',
        'E..0.1.2.3',
        'm=========',
        'mm========',
        'm=========',
        'aaaaaaa--n',
        'aaaaaaa---',
      ],
      stamps: [
        // the road's own wall with its arches, and one arch of the older road behind the stones
        pic('causeway', 0, 7, ['#######', '#######']), pic('roadpost', 9, 7, ['#']), pic('causeruin', 2, 1, ['######', '..#.#.']),
        spread('milestone_slab', [1, 3]), spread('paving_loose', [0, 4], [1, 5], [0, 6]), spread('floor_moss', [3, 4], [7, 6]), spread('floor_crack', [5, 5]), spread('clover', [4, 3]),
      ],
      add: [['critter', 'frog', 1, 3, { kind: 'frog' }]],
    }),

    // The road was one piece once. Down the steps, through the wet, up again.
    C8: marsh({
      legend: { k: { g: 'water', o: 'fallen_block' } },
      map: [
        'DEESE===EE',
        'E~~~~===~S',
        'E~aaa===~E',
        'S~a~~===~E',
        '===~~===~m',
        '===k~===~m',
        '==^w.a^amm',
        'aawwwwwwmE',
        'SEEEEEDESE',
      ],
      stamps: [pic('roadstub', 2, 2, ['###', '#..']), pic('roadsteps', 5, 6, ['#o#']), pic('roadend', 0, 6, ['..o', '##.']), spread('wet_rubble', [3, 7], [7, 7]), spread('floor_rubble', [2, 4], [5, 5]), spread('floor_crack', [2, 5], [5, 4], [7, 3]), spread('floor_moss', [0, 5], [6, 2])],
      put: [['dig_07', 4, 6]],
      foes: [['stilt_croaker', 6, 5], ['stilt_croaker', 6, 3]],
    }),

    // Deep water, and the peat cut from beside it stacked to dry.
    D8: marsh({
      legend: { K: { g: 'marsh', t: 1 }, e: 'd03_floor', '~': 'blackwater', w: { g: 'blackwater', t: 3 } },
      map: [
        'SKKKKKKKKK',
        'E.~~~~~KKK',
        'E.~~~~~K.K',
        'D.~~~~w...',
        'mm.~~~....',
        'mmm.......',
        'mmppeppe.E',
        'E.ppeppe.D',
        'EESEEEDESE',
      ],
      stamps: [pic('peatcut', 1, 0, ['#########', '......###', '......#o#']), spread('grass_tuft', [7, 4], [8, 3], [9, 5]), spread('clover', [7, 5]), spread('spade', [1, 2])],
      put: [['fishing_7', 4, 4], ['keep_17', 8, 2], ['legend_marsh', 6, 3]],
      foes: [['bog_slime', 4, 6], ['gnat_cloud', 4, 3]],
    }),

    // Somebody watches birds from here, and keeps a stove going.
    A9: marsh({
      legend: { t: { g: 'water', t: 1 } },
      map: [
        'ESEEmmmESE',
        'E~~j.mm~~E',
        'ttt..m~q~S',
        'ttt..m~~~E',
        'ttt.m.~~~E',
        't~tmmm----',
        'E~.mmm----',
        'D~mmm~n---',
        'ESmmmEEEEE',
      ],
      stamps: [pic('birdhide', 0, 2, ['###', '###', '###', '#~#']), boat(6, 4), (p) => p.terrain(7, 1, 1)],
      put: [['rest_7', 3, 4]],
      add: [['critter', 'heron', 7, 1, { kind: 'heron_fisher' }]],
    }),

    B9: marsh({
      legend: { B: { g: 'dock_floor', o: 'barrel' } },
      map: [
        '......E---',
        '......~--E',
        '......q--n',
        '......~--E',
        'B-----~--S',
        '----------',
        '-----q~---',
        '--~~~~~---',
        'EEEEEEEEES',
      ],
      stamps: [house(0, 0, 6, 4, 'shop', { sign: 'shop' }), spread('market_crate_fish', [2, 4]), spread('fishing_net', [4, 5])],
      put: [['ws:reedbank', 5, 4], ['sign_reedbank', 1, 4], ['poi_reedbank', 6, 5], ['npc_26', 3, 6], ['fishing_6', 2, 7]],
      things: [rope('b9_rope', 7, 7, 3)],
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
        '--E---~~--',
        'ESE---EEES',
      ],
      stamps: [house(1, 0, 4, 4, 'elder', { roof: 'roof_stone', doorAt: 1 }), over('lantern_wall', [4, 3]), spread('flower_white', [6, 1]), spread('bench', [4, 4])],
      put: [['npc_27', 1, 4], ['npc_28', 8, 4, { props: { cond: stoneLater('fen') } }]],
      things: [rope('c9_rope', 8, 7, 2)],
    }),

    // Whole boards lead across. The dark ones lead to the purse, all but the last step. Orla gets round to them in the end.
    D9: marsh({
      legend: { '%': 'boards_old' },
      map: [
        'EDEE....ES',
        'S~j~....~E',
        'E~~~....jD',
        'EE~j....~E',
        'E.pm-----n',
        '----------',
        '---o%ooo--',
        '---o%o-o--',
        'E--EEEEEDE',
      ],
      stamps: [house(4, 0, 4, 4, 'house1'), pic('mending', 6, 0, ['^^', '^^']), spread('crate', [8, 4]), spread('purse_lost', [6, 7]), over('purse_front', [6, 7])],
      put: [['npc_29', 3, 4]],
      things: [rope('d9_rope', 8, 7, 2)],
      foes: [['stilt_croaker', 3, 5]],
      add: [
        ['pickup', 'purse', 6, 7, { item: 'crowns:15' }],
        ['patch', 'mended_1', 5, 7, { cond: 'restored.d03', terrain: 0, tile: 'dock_floor' }],
        ['patch', 'mended_2', 7, 7, { cond: 'restored.d05', terrain: 0, tile: 'dock_floor' }],
        ['patch', 'mended_3', 3, 7, { cond: 'restored.d06', terrain: 0, tile: 'dock_floor' }],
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
      stamps: [boat(6, 2), over('wisp_lamp', [2, 5], [4, 6], [2, 7])],
      put: [['frag_08', 3, 6], ['dig_22', 1, 2]],
      foes: [['bog_slime', 2, 4], ['bog_slime', 6, 5]],
    }),

    // Only the ridge and the belfry stand above the reeds. The beam in front has hooks for four small bells.
    B10: marsh({
      legend: { r: { g: 'water', t: 1 }, b: { g: 'd03_floor', t: 1 } },
      map: [
        'EDErrrrrrS',
        'E~rrrrrrrE',
        'Dj~rrrrrrS',
        'E~~~jr~jqE',
        'mmmbbbbmmm',
        'mmmmmmmmmm',
        'mmmmmmm.mm',
        'E~mmm.~~jE',
        'SEmmmEEEEE',
      ],
      stamps: [pic('belfry', 2, 0, ['.######', '#######', '~######', '...#...']), pic('bellframe', 3, 4, ['####'])],
      put: [['toy_bells', 5, 5]],
      foes: [['stilt_croaker', 3, 5], ['gnat_cloud', 1, 2]],
    }),

    // You see where something moves, never what. At the end of the longest lane somebody sat on a nest.
    C10: marsh({
      plain: true,
      legend: { e: { g: 'marsh', o: 'tall_reeds', f: 'cattail', t: 1 } }, // by the jetty they stand on land
      map: [
        'ESE---ESEE',
        'EEE---EEEE',
        'E...ve...S',
        'E.EE.E.E.E',
        'm..v.v.E.E',
        'mm.EEE.E.E',
        'm..E...v.E',
        'EE.v..mmmE',
        'EESEEEmmmS',
      ],
      stamps: [pic('nest', 0, 2, ['^oo'])],
      put: [],
      foes: [['stilt_croaker', 4, 4], ['stilt_croaker', 8, 4], ['stilt_croaker', 7, 2]],
      add: [['pickup', 'nest', 1, 2, { item: 'crowns:10' }]],
    }),

    // The only hill for miles, and somebody is buried in it. The lamps have gone out by the door, one after another.
    D10: marsh({
      legend: { '#': 'cliff_dark' },
      map: [
        'E--EE###ES',
        'SmmD#####D',
        'Emm######S',
        'E~m#######',
        'E~mm====.D',
        'S~..====~E',
        'Ej..====~E',
        'E...====~D',
        'EEEE===EEE',
      ],
      stamps: [gateway('d06', 4, 1), (p) => { for (let y = 0; y < 4; y++) for (let x = 3; x < 10; x++) p.ground(x, y, 'marsh_grass'); }, spread('floor_moss', [4, 6], [7, 5]), spread('floor_crack', [5, 5]), spread('walk_end', [6, 7]), over('wisp_lamp', [5, 4], [3, 5], [1, 4])],
      put: [['d06_rift_1', 2, 5], ['d06_rift_2', 1, 7], ['d06_rift_3', 3, 7], ['next_door_d06', 5, 4, { w: 3, h: 2 }]],
    }),

    // Black roots in black water. Two ways go through; the third ends where the tide left something.
    B11: marsh({
      legend: { '~': 'blackwater', E: { g: 'blackwater', o: 'tall_reeds', f: 'cattail', t: 1 } },
      map: [
        'SSmmmSSDSS',
        'ERmmmR~RRS',
        'S~mRmmm.RS',
        'DR.~~RR..S',
        'E~..R~~Rmm',
        'SRR.R~R~mm',
        'S.......mm',
        'EEEE~EE~ES',
        'SSDSSSSESS',
      ],
      put: [['keep_16', 1, 6]],
      foes: [['dusk_bat', 7, 3], ['dusk_bat', 3, 5], ['bog_slime', 5, 6]],
    }),

    // The candles have been carried down the steps, one by one.
    C11: marsh({
      legend: { '#': { t: 1 } },
      map: [
        'ESEDEEmmmS',
        'E.....mmmE',
        'S..####.mD',
        'ES######mE',
        'mm.....mmS',
        'mmmmmmmmmm',
        'mm.....mmm',
        'E~~j~~q.mm',
        'EESEDEEESE',
      ],
      stamps: [pic('barrow', 2, 2, ['.####.', '##o###']), cave('cave_10', 4, 3, 'barrow_21'), spread('trodden', [4, 4]), spread('grave_slab', [5, 4]), spread('candle_stubs', [3, 4], [4, 5], [3, 6])],
      put: [['dig_21', 1, 2]],
      foes: [['bog_slime', 5, 6], ['dusk_bat', 3, 5]],
    }),

    // Somebody walked here with mud on his boots. He did not turn round.
    D11: marsh({
      // the same mud as on E11: it swallows whoever steps in
      legend: { X: { g: 'quagmire', t: 4 }, I: { g: 'quagmire', o: 'lamp_sunk' }, W: { g: 'quagmire', o: 'tall_reeds', f: 'cattail', t: 1 } },
      map: [
        'SEDE===WSW',
        'E~.====XXX',
        'Dj.==X=IXI',
        'E.mmmmmXXX',
        'E.m====XXX',
        'mmm==X=IXI',
        'mm..=XXXXX',
        'mm...XXXXX',
        'ESEEDXXXXX',
      ],
      stamps: [spread('mud_prints', [5, 3], [6, 3]), spread('paving_loose', [2, 1], [2, 5], [3, 6], [2, 4]), spread('floor_rubble', [6, 1]), spread('floor_crack', [5, 4], [4, 2])],
      put: [['d06_rift_4', 3, 6], ['d06_rift_5', 3, 7]],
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

    // An orchard in rows. Past the edge the trunks and the crowns hang apart. A statue minds the north side.
    P2: far({
      legend: { G: { g: 'void', o: 'cut_trunk' }, U: { g: 'veil_grass', o: 'stump' }, g: 'rail_groove' },
      // (The rail lies one row in: under the hearts nobody would see where the statue stands.)
      map: [
        'xxxxxxxxxx',
        'xggggggggx',
        'x....xxx.x',
        'x.U.Uxxx.x',
        '......xxxx',
        '..U.U.GxGx',
        '....V.xxxx',
        'xxU...GxGx',
        'xxxx...xxx',
      ],
      stamps: [over('cut_crown', [6, 4], [8, 4], [6, 6], [8, 6])],
      put: [['gate_echo_p2', 5, 2, { w: 3 }], ['frag_10', 8, 3]],
      add: [['stoneguard', 'guard', 1, 1, {}, 8, 1], ['plate', 'plate', 1, 1, { flag: 't.p2' }]],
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
      stamps: [spread('flower_white', [2, 2], [1, 5]), spread('flower_red', [3, 1]), spread('veil_bloom', [5, 2], [3, 6], [6, 6]), spread('berry_bush', [3, 3])],
      // The last bush of home, on the last green tile.
      add: [['critter', 'bush', 3, 3, { kind: 'berries' }], ['critter', 'butterfly', 4, 4, { kind: 'butterfly' }]],
    }),

    // Two chairs, one fire. The Temple's roof goes by below.
    P3: far({
      legend: { l: { g: 'hearth_floor', o: 'ruin_wall' }, i: { g: 'hearth_floor', o: 'ruin_window' }, f: 'hearth_floor', C: { g: 'hearth_floor', o: 'chair' } },
      map: [
        'xxVx...xxx',
        'xx......Lx',
        'x.lif.flxx',
        'x.lffffl.x',
        'x.lCfCff.x',
        'x.ffffff.x',
        'xx.fffl.xx',
        'xxxx..xxxx',
        'xxxrrrxxxx',
      ],
      stamps: [spread('pot', [6, 3]), pic('roofbits', 3, 8, ['###'])],
      // Another of his camps. (He is known by his candles.)
      things: [[3, 2, thing('p3_candle', 'sillcandle')]],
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
      put: [['d08_rift_4', 8, 3], ['d08_rift_5', 2, 5]],
    }),

    // The front, the roof that let go of it, and the third piece in the east.
    P4: far({
      map: [
        'xrrrrrrrxx',
        'xxxxxxxxxr',
        'xcccccccxr',
        'xcccccccxr',
        'xccccccccx',
        'xccccccccx',
        'cccccccccx',
        'cccccccccx',
        'cxxxcccxxx',
      ],
      stamps: [gateway('d08', 1, 2), pic('tornroof', 1, 0, ['#######', 'xxxxxxx']), pic('corner', 9, 1, ['#', '#', '#'])],
      put: [['d08_rift_1', 8, 4], ['d08_rift_2', 8, 5], ['d08_rift_3', 8, 7], ['next_door_d08', 3, 6, { w: 3, h: 2 }], ['last_door_d08', 3, 6, { w: 3, h: 2 }]],
    }),

    // A colonnade in two halves. The wire still runs from the dead coil to the bars.
    O5: far({
      legend: { '<': { g: 'd08_floor', o: 'ledge_w' }, q: { g: 'd08_floor', o: 'd08_wall', f: 'wire_torn' }, o: { g: 'd08_floor', o: 'd08_wall', f: 'wire_box' }, p: { g: 'd08_floor', t: 1 } },
      map: [
        'WWGxWWcccx',
        'WcxGcccccx',
        'PcGxPcPccx',
        'xxxWWqoccc',
        'xxxpcpcccc',
        '<cxpcpcQcc',
        '<cxxccccxx',
        '<cxxxcccxx',
        'xxxxxxxxxx',
      ],
      stamps: [cave('cave_11', 4, 3), pic('coilgate', 3, 4, ['#.#', '#.#'])],
      put: [['nook_35', 4, 5]],
      // The coil under the end of the wire, or the bars themselves.
      add: [['conduit', 'coil', 6, 4, { flag: 'gone.overworld.nook_35', run: '0,-1 -2,-1 -2,1' }], ['mark', 'blink', 4, 6], ['mark', 'blink_far', 1, 6, { far: true }]],
      foes: [['rift_mite', 7, 6], ['rift_mite', 7, 3]],
    }),

    // A garden with a court inside it. Each gate has its plate a few steps off.
    P5: far({
      legend: { f: { g: 'veil_grass', o: 'flower_bed' } },
      map: [
        'xxxxcccxxx',
        'xccccccccx',
        'xcWWWWWWcx',
        'ccW..W.Wcx',
        'ccW....Wcx',
        'ccWf.W.Wcx',
        'xcWWcWWWQx',
        'xccccccxxx',
        'xxxxxxxxxx',
      ],
      stamps: [spread('d08_floor2', [4, 0]), spread('floor_crack', [4, 1]), fill('d08_floor', 5, 4), spread('veil_bloom', [3, 4], [6, 4])], // where the walk from the temple gives out
      put: [['chest_24', 6, 3], ['gate_echo_p5', 4, 6], ['gate_echo_p5b', 5, 4]],
      foes: [['veil_shade', 6, 5], ['veil_shade', 8, 5]],
      add: [['plate', 'plate_a', 2, 7, { flag: 't.p5_a' }], ['plate', 'plate_b', 3, 3, { flag: 't.p5_b' }]],
    }),
  },
});
