// Region 2: Leafhollow and the woods.
//
// Dark lanes of moss that open into round glades. Trees stand in solid blocks of
// three kinds (leaf, pine, gray alder); the great ones are single pictures,
// painted in src/platform/art/woods.ts. The brook runs C3, C4, C5, C6, C7 as one
// line and drops a step at every border.

import { thing } from '../../lib/things';
import { defineRegion } from '../compose';
import { speaks } from '../people';
import { cave, gateway, spread, type Stamp, landmark } from '../stamps';

/** The Heartseed is found and planted. */
const SEED = 'quest:q_lh_seed=done';
/** Until the first light is gone nobody here opens a window. */
const SHUT = '!restored.d01';

/**
 * A large picture, laid down by a mask of one character per tile:
 * '#' solid, 'o' drawn on the ground and walked over, '^' in front of the hero,
 * a digit laid down over ground of that terrain kind (it stays what it is),
 * '.' left out (nothing painted there, or something else stands there).
 */
const pic = (id: string, x: number, y: number, mask: readonly string[]): Stamp => (p) => {
  mask.forEach((row, j) => [...row].forEach((c, i) => {
    const tile = `${id}_${i}${j}`;
    if (c === '^') p.over(x + i, y + j, tile);
    else if (c !== '.') {
      p.object(x + i, y + j, tile);
      if (c !== '#') p.terrain(x + i, y + j, c === 'o' ? 0 : Number(c));
    }
  }));
};
/** A house that was grown: five wide, four high, its door in the middle of the last row. */
const grown = (id: 'bower' | 'oakhouse' | 'stumpshop', place: string, x: number, y: number): Stamp => (p) => {
  pic(id, x, y, ['#####', '#####', '#####', '##.##'])(p);
  p.object(x + 2, y + 3, 'door_tile');
  p.put(`to_lh_${place}`, x + 2, y + 3);
  p.put(`out_lh_${place}`, x + 2, y + 4);
};
/** Hung in front of whatever is there: lamps, ribbons, washing. */
const hang = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  for (const [x, y] of at) p.over(x, y, tile);
};
/** A felled trunk lying east-west, from its cut end to its broken one (or to a root plate). */
const trunk = (x: number, y: number, w: number, end: 'log_e' | 'rootplate' = 'log_e'): Stamp => (p) => {
  for (let i = 0; i < w; i++) p.object(x + i, y, i === 0 ? 'log_w' : i === w - 1 ? end : 'log_mid');
};
/** The same trunk, hollow: he walks in at one end and out at the other. */
const hollowTrunk = (x: number, y: number, w: number): Stamp => (p) => {
  for (let i = 0; i < w; i++) {
    p.ground(x + i, y, 'cave_floor');
    p.object(x + i, y, null);
    p.over(x + i, y, i === 0 ? 'log_hole_w' : i === w - 1 ? 'log_hole_r' : 'log_mid');
  }
};
/** Berry bushes in one bed of turned earth. */
const berryRow = (x: number, y: number, w: number): Stamp => (p) => {
  for (let i = 0; i < w; i++) p.object(x + i, y, i === 0 ? 'berry_w' : i === w - 1 ? 'berry_e' : 'berry_m');
};
export default defineRegion({
  region: 2,
  base: 'moss',
  legend: {
    '%': { g: 'snow', o: 'cliff_snow' },
    ',': 'tallgrass',
    y: 'fern',
    J: 'floor_leaves',
    Q: 'toadstools',
    g: 'mushroom_glow',
    $: 'vine_wall',
    K: 'moss_rock',
    F: { g: 'water', o: 'waterfall_top' }, // the brook's little steps
    W: { g: 'water', o: 'waterfall_bottom' },
    k: { g: 'water', o: 'moss_rock' },
    q: { g: 'water', o: 'lilypad' },
    '=': 'ruin_floor',
    I: 'statue',
    D: 'dead_tree',
    S: 'swamp_tree',
    G: 'grass',
  },
  screens: {
    // The brook comes out of the rock. A chest in a cleft behind dead thorns.
    C3: {
      map: [
        'P$##F###PP',
        'P##$W#.###',
        'SP#$W#.###',
        'P.kwww..yT',
        'S.w~~w...P',
        'T.ywq~J..S',
        'TS..~k...T',
        'PTSk~T...P',
        'PPTTFT...P',
      ],
      stamps: [spread('cattail', [5, 4]), spread('toadstools', [7, 5])],
      put: [['chest_17', 6, 1], ['nook_17', 6, 2]],
    },

    // Leaves below, winter above, and a wall of dry thorns exactly between.
    D3: {
      legend: { t: { g: 'snow' }, Y: { g: 'snow', o: 'snow_pine' }, B: { g: 'snow', o: 'snow_bush' } },
      map: [
        '%%%%%%%%%%',
        '%%Y*B**Y**',
        '%%********',
        '%%***t****',
        '%%......#%',
        '##.J.:JyT%',
        '#S.y.::.T#',
        '#TTQ.J::y#',
        '##TTTP.:.#',
      ],
      stamps: [(p) => { for (const x of [0, 1, 9]) p.ground(x, 4, 'snow'); }, spread('thaw_patch', [3, 5], [6, 5], [7, 4]), spread('snow_drift', [3, 2]), spread('snow_pine', [2, 2])],
      put: [['gate_roots_ws_elderwood', 2, 3, { w: 6, h: 2 }], ['dig_26', 2, 5]],
      foes: [['stump_toad', 5, 2], ['dusk_bat', 4, 6]],
    },

    // One pale tree with a nest as wide as a cart, and a ring path round it.
    B4: {
      map: [
        'PPSPbPTSPT',
        'P........P',
        'T........S',
        'P.........',
        'S.........',
        'P.........',
        'T...J....P',
        'PPS.....PT',
        'PTPPT...TP',
      ],
      stamps: [
        pic('nesttree', 2, 1, ['^^^^^^', '######', '######', '..###.', '######']),
        spread('floor_leaves', [7, 6], [1, 2]),
      ],
      put: [['frag_03', 3, 4], ['nook_03', 2, 4]],
      foes: [['twig_strider', 7, 4]],
    },

    // Three flat stones reach out from the east bank, and stop.
    C4: {
      map: [
        'SPTTWk...T',
        'TSP~~~...S',
        'P.y~~~w.yT',
        '..J~~~w..P',
        '...~~~~...',
        '...~~~w...',
        '...~q~w...',
        'Kbb~~~k.yS',
        'TSTTFFTTTT',
      ],
      // The west trunk: a dark door that looks at the brook.
      stamps: [spread('stepping_stone', [6, 4], [5, 4], [4, 4]), spread('rootplate_w', [0, 6]), spread('log_mid', [1, 6]), spread('log_hole_e', [2, 6]), spread('mushroom_glow', [2, 5]), spread('cattail', [6, 2], [6, 6])],
      foes: [['meadow_slime', 5, 4], ['meadow_slime', 7, 2], ['meadow_slime', 7, 6]],
    },

    // The oldest tree of all. You can walk into it, and somebody keeps a fire outside.
    D4: {
      map: [
        '.......:.T',
        '.......:.P',
        'S......:.S',
        'T.....::yT',
        '...:..:..P',
        '...::::...',
        'J..:::....',
        '...J::...T',
        'T...:::TPS',
      ],
      stamps: [
        pic('elder', 0, -1, ['......', '######', '######', '.##o##', '.##o##']), spread('dirt_path', [3, 3]),
        pic('rootse', 7, 5, ['..#', '.##', '###', '###']), pic('rootsw', 0, 7, ['###.', '####']),
        spread('mushroom_glow', [2, 4], [4, 4]),
      ],
      add: [['rest', 'fire', 2, 6], ['pickup', 'hollow', 3, 2, { item: 'crowns:10' }]],
    },

    // A temple the wood ate.
    E4: {
      base: 'grass',
      map: [
        'TP.......P',
        'PS.......S',
        'TT.......T',
        'SP.......P',
        'T.y......T',
        'P..I...I.P',
        'P........P',
        'SK..===..P',
        'TPTT===TTP',
      ],
      stamps: [gateway('d01', 2, 0)],
      // Somebody waited here before.
      things: [[4, 4, thing('thing_e4_candles', 'candle_camp', 'Blue candles, a whole lot of them, all burned down.')]],
      put: [['door_scene_d01', 4, 5, { w: 3 }], ['d01_rift_1', 1, 6], ['d01_rift_2', 8, 7]],
    },

    // An oak split by lightning, half on each side of a ravine.
    F4: {
      base: 'grass',
      map: [
        '....xx....',
        '....xx....',
        '....xx....',
        'P...xx...#',
        'P...xx.J.#',
        'T..xx..TT#',
        'P,..xx.TT$',
        'T..JrKTTT#',
        'P...TTTPT#',
      ],
      stamps: [
        pic('oakl', 0, 0, ['####', '####', '####', '.###']),
        pic('oakr', 6, 0, ['####', '####', '####', '#o##']),
        pic('oakbough', 4, 2, ['44']), // one limb still reaches over
        spread('floor_leaves', [1, 4], [2, 5], [8, 4]),
      ],
      put: [['chest_26', 7, 3], ['gate_blink_f4', 3, 4, { to: [6, 4] }]],
      foes: [['stump_toad', 1, 5], ['bramble_hog', 2, 6]],
    },

    // Wood ends, sea begins. Everything leans inland.
    A5: {
      base: 'grass',
      legend: { X: { g: 'water', o: 'rock' }, Z: 'water', E: { g: 'sand', o: 'rock' }, c: { g: 'sand', o: 'moss_rock' } },
      map: [
        'ZZZ.K...PT',
        'ZZZ.R...PT',
        'ZXZ.....TP',
        'ZZZ......T',
        'ZZZ.,,...T',
        'ZXZ...,..T',
        'ZZZ.,,.TTP',
        'XZZs..TPTT',
        'EcEs..TTPT',
      ],
      // What hangs in the fork is reached from the bench.
      stamps: [pic('seacliff', 2, 0, ['11', '21', '21', '21', '11', '21', '11', '1o']), pic('bent', 5, 0, ['###', '#o#', '#..']), spread('low_bench', [6, 2]), pic('bent2', 7, 3, ['^^', '^^', '#.'])],
      put: [['keep_05', 6, 1]],
      foes: [['twig_strider', 5, 4]],
      terrain: [[1, 0, 1], [2, 0, 1], ...[0, 1, 2, 3, 4, 5, 6].map((y) => [0, y, 1] as const)],
    },

    // Three lanes of high fern between trunks.
    B5: {
      legend: { H: 'fern_high' },
      map: [
        'PTSTT...TP',
        'T........S',
        'P.HT.bT..T',
        'T.HH.TT..S',
        'S.TH.HT.::',
        'T.TT.HH...',
        'P.bT:HT...',
        'Tb.::..PTT',
        'PT:::TTTPT',
      ],
      stamps: [landmark('acorn', 8, 1, ['##', '##']), spread('path_worn', [7, 4], [4, 5]), spread('path_faint', [7, 3], [4, 4], [7, 5]), spread('fern', [4, 1], [2, 7], [6, 7])],
      put: [['dig_06', 1, 6]],
      foes: [['bramble_hog', 1, 3], ['bramble_hog', 4, 4], ['field_beetle', 7, 5]],
    },

    // A path that goes on across the water. No bridge ever stood here.
    C5: {
      map: [
        'TSTTWWTTPT',
        'PTg~~~~STT',
        'Tg.g~~~y.S',
        'T.g~~~~...',
        ':::~~~~:::',
        '...~~~w...',
        '..y~q~wJ.S',
        'TSQ~~~TSTT',
        'TTTFFTTTPT',
      ],
      stamps: [
        // Whoever lived over there had his bread sent across.
        landmark('ropeferry', 2, 3, ['#^^^^#']),
        spread('cattail', [6, 6]), spread('mushroom_glow', [1, 3]),
      ],
      put: [['sign_hollow_bank', 2, 5]],
      foes: [['meadow_slime', 7, 5], ['twig_strider', 6, 5]],
    },

    // Fruit lamps in two rows of trees. Some have gone out.
    D5: {
      map: [
        'TPTT:::TPT',
        'PTST.::SPT',
        'TTT..::T.P',
        '...T.::..T',
        ':::::::.PT',
        '.....:::DT',
        'TSTPTT::.P',
        'PTTTTS:::T',
        'TPTSTP:::P',
      ],
      stamps: [
        landmark('greatfruit', 3, 2, ['##', '##']),
        spread('light_warm', [5, 3], [7, 3]), // beside the split fruit, and under the lamp
        hang('fruit_lamp', [2, 1], [7, 2]), hang('fruit_dark', [5, 6], [8, 5]),
      ],
      put: [['dig_05', 8, 6]],
      foes: [['dusk_bat', 5, 2], ['dusk_bat', 7, 3]],
    },

    // Four statues and the sunk beds of a garden under ankle-deep water.
    E5: {
      base: 'grass',
      map: [
        'TPTT===TPT',
        'Sww,==,wwT',
        'Pww,==,wwP',
        'T,,I==I,,K',
        'T=========',
        'P=========',
        'Tww,===..,',
        'Sww,===..T',
        'Tb$$$$===T',
      ],
      stamps: [pic('gardenbed', 1, 1, ['33', '33']), pic('gardenbedb', 7, 1, ['33', '33']), pic('gardenbedb', 1, 6, ['33', '33']), pic('gardendry', 7, 6, ['oo', 'oo'])],
      put: [
        ['gate_flame_e5s', 6, 8, { w: 3 }], ['d01_rift_3', 2, 5], ['d01_rift_4', 8, 3],
      ],
      foes: [['clockhead', 7, 4]],
      // Where the seed is put into the ground it comes up, and is a tree by the time the eighth light is gone.
      things: [
        [2, 3, thing('e5_tree_a', 'sapling_a', '', { cond: `${SEED},!relics>=3` })],
        [2, 3, thing('e5_tree_b', 'sapling_b', '', { cond: `${SEED},relics>=3,!relics>=6` })],
        [2, 2, thing('e5_tree_c', 'sapling_c', '', { cond: `${SEED},relics>=6,!relics>=8` })],
        [1, 1, thing('e5_tree_d', 'sapling_d', '', { cond: `${SEED},relics>=8` })],
        [7, 3, thing('e5_pear', 'stump', "This was a pear tree. There's a shoot coming out of the side.")],
      ],
      add: [['mark', 'pear_shoot', 7, 3, { tile: 'sapling_a_00' }]],
    },

    // The picking rows.
    F5: {
      base: 'grass',
      map: [
        'T...TTPTST',
        'P........P',
        'T........b',
        'P........T',
        '.........P',
        '.........S',
        '.........b',
        'T,.......T',
        'TTPTTT...T',
      ],
      stamps: [berryRow(1, 2, 4), berryRow(6, 2, 3), berryRow(3, 4, 5), berryRow(3, 6, 2), berryRow(6, 6, 3), spread('slab_loose', [0, 4], [1, 5]), spread('market_crate_fruit', [8, 3]), spread('sack', [7, 1]), spread('scarecrow', [8, 1])],
      put: [['toy_berries', 5, 5]],
      // Every bush can be shaken: the dog catches what flies.
      add: ([[1, 2, 4], [6, 2, 3], [3, 4, 5], [3, 6, 2], [6, 6, 3]] as const).map(([x, y, w], i) => ['critter', `bushes_${i + 1}`, x, y, { kind: 'berries' }, w, 1] as const),
      foes: [['meadow_slime', 5, 3], ['meadow_slime', 7, 5], ['field_beetle', 4, 5]],
    },

    // Three great trunks thrown by one storm. The middle one is hollow.
    A6: {
      legend: { X: 'brash' },
      map: [
        'TPT...TTPT',
        'P.......yP',
        'S........T',
        'P.yXXKbX.T',
        'T.........',
        'P..bXXrJ..',
        'S.........',
        'Tb.....uJT',
        'PTbKbbbTPT',
      ],
      stamps: [trunk(2, 2, 5, 'rootplate'), hollowTrunk(2, 4, 6), trunk(2, 7, 2), spread('brash', [4, 7]), spread('log_jag_w', [5, 7]), spread('log_butt_e', [6, 7]), spread('bush', [8, 7])],
      put: [['dig_30', 7, 2]],
      foes: [['dusk_bat', 2, 5], ['dusk_bat', 7, 1], ['bramble_hog', 4, 6]],
    },

    // A green mouth, and slime trails in and out.
    B6: {
      map: [
        'TP:::T####',
        'PT::.b#$##',
        'TS::.#$$$$',
        'TK::.#$.$#',
        '..::.....T',
        '..::::::..',
        '..::......',
        'TT::..J...',
        'PS:::TTPTT',
      ],
      stamps: [
        cave('cave_01', 7, 3), spread('mushroom_glow', [6, 4], [8, 4]),
        pic('slimeway', 4, 4, ['...o', '.ooo', 'oo..']),
      ],
      foes: [['meadow_slime', 4, 6], ['bramble_hog', 3, 3]],
    },

    // The brook squeezed to white, behind a shop in a stump.
    C6: {
      base: 'grass',
      map: [
        'TSKWW.....',
        '##}}}.....',
        '##}}}.....',
        '##}}}.....',
        'TK}}}:::::',
        '..}}}:::::',
        '.y}}}..:::',
        '..}}}.n..n',
        'TPFFFbbKbT',
      ],
      stamps: [
        grown('stumpshop', 'shop', 5, 0),
        spread('rock', [2, 3], [4, 2]), spread('driftwood', [2, 2], [4, 1]),
        hang('laundry_line', [7, 7], [8, 7]), spread('tub_back', [6, 6]),
        (p) => { p.ground(2, 0, 'moss'); for (let y = 0; y < 9; y++) for (let x = 0; x < 2; x++) p.ground(x, y, 'moss'); },
      ],
      // They nailed themselves in. After the first stone the boards come down, and lie about.
      things: [[5, 0, thing('c6_boards', 'stumpboards', '', { cond: SHUT })], [5, 4, thing('c6_stack', 'boardstack', '', { cond: 'restored.d01' })]],
    },

    // Houses grown, not built. A ring of mushrooms closes the green.
    D6: {
      map: [
        'T.....:::T',
        'P.....:::P',
        'S......::S',
        'T......::T',
        '::::::::::',
        ':........:',
        ':........:',
        'TP......Kb',
        'TSbKbbTPTT',
      ],
      stamps: [
        grown('bower', 'elder', 1, 0), hang('fruit_lamp', [0, 1], [9, 1]), spread('low_bench', [8, 7]),
        pic('fairyring', 2, 5, ['ooooo', 'ooooo', 'ooooo']),
      ],
      put: [['sign_leafhollow', 7, 6], ['poi_leafhollow', 5, 4], ['npc_6', 7, 7], ['npc_8', 2, 7], ['npc_9', 2, 4]],
      things: [[1, 0, thing('d6_boards', 'bowerboards', '', { cond: SHUT })]],
    },

    // Glowing fruit over a well.
    E6: {
      base: 'grass',
      map: [
        '.....T:::T',
        '.....,:::P',
        '......::"T',
        '....."::"K',
        '::::::::::',
        ':::"".::::',
        '..."..".::',
        '...:::....',
        'TT.:::.TTT',
      ],
      stamps: [
        grown('oakhouse', 'house1', 0, 0), (p) => { for (let y = 5; y < 8; y++) for (let x = 3; x < 6; x++) p.ground(x, y, 'dirt_path'); },
        pic('wellround', 3, 5, ['ooo', 'o1o', 'ooo']), pic('wellroof', 3, 5, ['^^^']),
        pic('rootloop2', 0, 7, ['###', '###']), pic('rootloop', 7, 7, ['###', '###']),
        spread('stump', [6, 8]), hang('fruit_lamp', [5, 0], [9, 2]), spread('low_bench', [2, 6]), spread('woodpile', [5, 1]),
      ],
      put: [['ws:leafhollow', 6, 6], ['npc_7', 5, 3]],
      things: [[0, 0, thing('e6_boards', 'oakboards', '', { cond: SHUT })]],
    },

    // One hut, one fire.
    B7: {
      base: 'grass',
      map: [
        'TP:::TTTPT',
        'PS:::....T',
        'T..:.....P',
        'T..:.....T',
        'S..:::::.T',
        'P..:.....T',
        '##K.....uT',
        '####b,,y##',
        '##########',
      ],
      stamps: [
        pic('turfhut', 5, 1, ['####', '####', '####']), pic('kiln', 1, 3, ['^^', '##']),
        pic('soot', 1, 3, ['ooo', '..o', 'ooo']),
        spread('woodpile', [6, 5], [7, 5], [7, 6], [8, 6]), spread('trough', [5, 6]), spread('dog_bowl', [4, 3]),
      ],
      put: [['rest_2', 3, 5], ['frag_12', 8, 5], ['npc_burner', 4, 4, { props: { cond: '!relics>=3,!ending_seen' } }]],
      // His dog ran off the night the lights came, and one day it walks in again.
      add: [
        ['npc', 'burner_glad', 4, 4, speaks('Charcoal Burner', 'villager2', 'He walked in last night like nothing happened! His feet are a mess, though. Do you know anything about feet?', 'relics>=3,!ending_seen')],
        ['npc', 'burner_last', 4, 4, speaks('Charcoal Burner', 'villager2', "He won't go in the woods without me now. Watch the smoke, it's coming around to your side.", 'ending_seen')],
      ],
    },

    // The brook drops to the marsh. Somebody could walk behind it.
    C7: {
      map: [
        '##RRR#TTPT',
        '#$RRR$b.ST',
        '##RRR#K.yT',
        '$#FFF#..SP',
        '#.......TT',
        '#~www~....',
        '#~~q~~====',
        '##~~~===..',
        '####.===.T',
      ],
      legend: { R: { g: 'current', t: 1 }, F: { g: 'current', o: 'waterfall_top' } },
      stamps: [
        (p) => { for (let x = 0; x < 6; x++) p.ground(x, 4, 'cave_floor'); for (let x = 2; x < 5; x++) p.over(x, 4, 'waterfall_bottom'); },
        (p) => { p.ground(3, 8, 'ruin_floor'); p.ground(4, 8, 'ruin_floor'); p.ground(8, 8, 'ruin_floor'); }, pic('sunkroad', 4, 6, ['22', '2.']), spread('passage_end', [6, 4]), pic('oldarch', 4, 7, ['^^^^^', '#...#']), hang('arch_rubble', [3, 8]),
      ],
      put: [['keep_06', 3, 4]],
      foes: [['dusk_bat', 5, 4], ['stump_toad', 6, 4]],
    },

    // The path runs into fog that waits.
    D7: {
      map: [
        'PTTPTSTPTT',
        'TPSTPTSTTP',
        'TTSTTTP..T',
        'PT.DTSTT.S',
        'T........G',
        '.====:::::',
        '===....JGG',
        '..TbKb.TTT',
        'TTSTTDPTTP',
      ],
      stamps: [spread('slab_loose', [3, 4], [4, 6], [0, 7]), hang('ribbon', [3, 3], [4, 3], [5, 3], [6, 3])],
      put: [['gate_fog_ws_forgotten_causeway', 3, 4, { w: 3, h: 3 }]],
      foes: [['dusk_bat', 6, 4], ['twig_strider', 6, 6]],
    },

    // Every root points at the hole.
    E7: {
      base: 'grass',
      map: [
        'TPT:::....',
        '...:::....',
        'T..:::....',
        'T..:::::.D',
        '...:::::..',
        '::::::....',
        '..........',
        'ST......TT',
        'TTTTPTTbPT',
      ],
      stamps: [
        (p) => { for (let y = 0; y < 3; y++) for (let x = 6; x < 10; x++) p.ground(x, y, 'dirt_path'); },
        pic('drag', 2, 3, ['oooooo', 'oooooo', 'oooooo']), // roots, and the mark of something heavy between them
        pic('maw', 0, 0, ['......####', '##....####', '.##...####']), cave('cave_02', 7, 2, 'maw_72'),
        spread('dead_tree', [7, 7]),
      ],
      foes: [['bramble_hog', 5, 4], ['dusk_bat', 3, 5]],
    },
  },
});
