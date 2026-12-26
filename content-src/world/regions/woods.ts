// Region 2: Leafhollow and the woods.
//
// Dark lanes of moss that open into round glades. Trees stand in solid blocks of
// three kinds (leaf, pine, grey alder); the great ones are single pictures,
// painted in src/platform/art/woods.ts. The brook runs C3, C4, C5, C6, C7 as one
// line and drops a step at every border.

import { defineRegion } from '../compose';
import { cave, gateway, spread, well, type Stamp, landmark } from '../stamps';

/**
 * A large picture, laid down by a mask of one character per tile:
 * '#' solid, 'o' drawn on the ground and walked over, '^' in front of the hero,
 * '.' left out (nothing painted there, or something else stands there).
 */
const pic = (id: string, x: number, y: number, mask: readonly string[]): Stamp => (p) => {
  mask.forEach((row, j) => [...row].forEach((c, i) => {
    const tile = `${id}_${i}${j}`;
    if (c === '^') p.over(x + i, y + j, tile);
    else if (c !== '.') {
      p.object(x + i, y + j, tile);
      if (c === 'o') p.terrain(x + i, y + j, 0);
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
    p.over(x + i, y, i === 0 ? 'log_hole_w' : i === w - 1 ? 'log_hole_e' : 'log_mid');
  }
};
export default defineRegion({
  region: 2,
  base: 'moss',
  legend: {
    '%': 'cliff_snow',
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
        'P##$W#.##S',
        'SP$KW#.##P',
        'P.kwww..yT',
        'S.w~~w...P',
        'TQyw~qJ..S',
        'TS..~k...T',
        'PTSk~T...P',
        'PPTTFT...P',
      ],
      stamps: [spread('cattail', [2, 5]), spread('mushroom_glow', [2, 6])],
      put: [['chest_17', 6, 1], ['nook_17', 6, 2]],
    },

    // Leaves below, winter above, and a wall of dry thorns exactly between.
    D3: {
      legend: { t: { g: 'snow' }, Y: { g: 'snow', o: 'snow_pine' }, B: { g: 'snow', o: 'snow_bush' } },
      map: [
        '%%%%%%%%%%',
        '%%Y*B**Y**',
        '%%*****+++',
        '%%***t++++',
        '##......##',
        '##.J.J.yT#',
        '#S.y....T#',
        '#TTQ.J..y#',
        '##TTTP...#',
      ],
      stamps: [spread('snow_drift', [3, 5], [6, 5], [3, 2]), spread('snow_rock', [2, 2])],
      put: [['gate_roots_ws_elderwood', 2, 3, { w: 6, h: 2 }], ['dig_26', 2, 5]],
      foes: [['dusk_bat', 5, 2], ['dusk_bat', 4, 6]],
    },

    // One pale tree with a nest as wide as a cart, and a ring path round it.
    B4: {
      map: [
        'PPSPbPPSPP',
        'P........P',
        'P........P',
        'P.........',
        'S.........',
        'P.........',
        'PyQ.J...yP',
        'PPS.y...PP',
        'PPPPP...PP',
      ],
      stamps: [
        pic('nest', 2, 1, ['^^^^^^', '######', '######', '..###.', '######']),
        spread('floor_leaves', [7, 6], [1, 2]),
      ],
      put: [['frag_03', 3, 4], ['nook_03', 2, 4]],
      foes: [['dusk_bat', 7, 4]],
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
      stamps: [spread('stepping_stone', [6, 4], [5, 4], [4, 4]), spread('log_mid', [0, 6], [1, 6]), spread('log_hole_e', [2, 6]), spread('mushroom_glow', [2, 5]), spread('cattail', [6, 2], [6, 6])],
      foes: [['meadow_slime', 5, 4], ['meadow_slime', 7, 2], ['meadow_slime', 7, 6]],
    },

    // The oldest tree of all. The waystone hums inside it.
    D4: {
      map: [
        '.........T',
        '.........P',
        'S......:.S',
        'T......:yT',
        '...:...:.P',
        '...:::::..',
        'J...::....',
        '...J::...T',
        'T...:::TPS',
      ],
      stamps: [
        pic('elder', 0, -1, ['......', '######', '######', '.##o##', '.##o##']),
        pic('rootse', 7, 5, ['..#', '.##', '###', '###']), pic('rootsw', 0, 7, ['###.', '####']),
        (p) => { p.ground(3, 2, 'cave_floor'); p.ground(3, 3, 'cave_floor'); },
        spread('mushroom_glow', [2, 4], [4, 4]),
      ],
      put: [['ws:elderwood', 3, 2]],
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
        'P..I...I.S',
        'T........P',
        'SK,.==..,T',
        'TPTT===TTP',
      ],
      stamps: [gateway('d01', 2, 0), pic('roofroot', 2, 0, ['^^^^^^.', '^^^^^^^', '..^..^^']), spread('fern', [1, 5], [8, 4])],
      put: [['door_scene_d01', 4, 5, { w: 3 }], ['d01_rift_1', 1, 6], ['d01_rift_2', 8, 7], ['d01_scar_1', 2, 6], ['d01_scar_2', 1, 5], ['d01_scar_3', 8, 6]],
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
        'T..J#KTTT#',
        'P...TTTPT#',
      ],
      stamps: [
        pic('oakl', 0, 0, ['####', '####', '####', '.###']),
        pic('oakr', 6, 0, ['####', '####', '####', '#o##']),
        spread('driftwood', [4, 2]), // one limb still reaches over
        spread('floor_leaves', [1, 4], [2, 5], [8, 4]),
      ],
      put: [['chest_26', 7, 3], ['gate_blink_f4', 3, 4, { to: [6, 4] }]],
      foes: [['field_beetle', 1, 5], ['field_beetle', 2, 6]],
    },

    // Wood ends, sea begins. Everything leans inland.
    A5: {
      base: 'grass',
      legend: { X: { g: 'water', o: 'rock' }, Z: 'water', E: { g: 'shallows', o: 'rock' }, c: { g: 'shallows', o: 'moss_rock' } },
      map: [
        'ZZZ#K...PT',
        'ZZZ##...PT',
        'ZXZ#....TP',
        'ZZZ#.....T',
        'ZZ##,,...T',
        'ZXZ#..,..T',
        'ZZ##,,.TTP',
        'XZ#...TPTT',
        'EcE...TTPT',
      ],
      // What hangs in the fork is reached from the bench.
      stamps: [pic('bent', 5, 0, ['###', '#o#', '#..']), spread('low_bench', [6, 2]), pic('bent2', 7, 3, ['^^', '^^', '#.'])],
      put: [['keep_05', 6, 1]],
      foes: [['dusk_bat', 5, 4]],
      terrain: [[1, 0, 1], [2, 0, 1], ...[0, 1, 2, 3, 4, 5, 6].map((y) => [0, y, 1] as const)],
    },

    // Three lanes of high fern between trunks.
    B5: {
      legend: { H: 'fern_high' },
      map: [
        'PTSTT...TP',
        'T........S',
        'P.HT.HT..T',
        'T.HT.HT..S',
        'S.HT.HT...',
        'T.HT.HT...',
        'P.HT.HT...',
        'TH.....PTT',
        'PT...TTTPT',
      ],
      stamps: [landmark('acorn', 8, 1, ['##', '##']), spread('fern', [4, 1], [2, 7], [6, 7])],
      put: [['dig_06', 1, 6]],
      foes: [['field_beetle', 1, 3], ['field_beetle', 4, 4], ['field_beetle', 7, 5]],
    },

    // A path that goes on across the water. No bridge ever stood here.
    C5: {
      map: [
        'TSTTWWTTPT',
        'PTg~~~~STT',
        'Tg.g~~~y.S',
        'T.g~~q~...',
        ':::~~~~:::',
        '::.~~~w...',
        '..y~~~wJ.S',
        'TSQ~~~kSTT',
        'TTTFFTTTPT',
      ],
      stamps: [
        // Whoever lived over there had his bread sent across.
        landmark('ropeferry', 2, 3, ['#^^^^#']),
        spread('cattail', [6, 6]), spread('mushroom_glow', [1, 3]),
      ],
      put: [['sign_hollow_bank', 2, 5]],
      foes: [['meadow_slime', 7, 5], ['meadow_slime', 6, 5]],
    },

    // Fruit lamps in two rows of trees. Some have gone out.
    D5: {
      map: [
        'TPTT:::TPT',
        'PTST.::SPT',
        'TTT..::T.P',
        '...T.::..T',
        ':::::::.PT',
        '...y.:::DT',
        'TSTPTT::.P',
        'PTTTTS:::T',
        'TPTSTP:::P',
      ],
      stamps: [
        landmark('greatfruit', 3, 2, ['##', '##']),
        spread('light_warm', [5, 3], [3, 4], [4, 4], [7, 3]), // on the ground under each lamp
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
        'Pqw,==,wqS',
        '$,,I==I,,K',
        'T=========',
        'P=========',
        'Tww,==.cc.',
        'Swq,==.ccT',
        'TbKbTT:::T',
      ],
      legend: { q: { g: 'shallows', o: 'lilypad' }, c: { g: 'cave_floor', o: 'cracked_earth' } },
      put: [
        ['gate_flame_e5s', 6, 8, { w: 3 }], ['d01_rift_3', 2, 5], ['d01_rift_4', 8, 3],
        ['d01_scar_4', 1, 4], ['d01_scar_5', 2, 4], ['d01_scar_6', 3, 5], ['d01_scar_7', 1, 5],
      ],
      foes: [['field_beetle', 7, 4]],
    },

    // The picking rows.
    F5: {
      base: 'grass',
      legend: { B: { g: 'farm', o: 'berry_bush' } },
      map: [
        'T...TTPTST',
        'P........b',
        'TBBBB.BBBT',
        'S........b',
        '...BBBBB.T',
        '.........b',
        '...BB.BBBT',
        'T,.......P',
        'TTPTTT...T',
      ],
      stamps: [spread('market_crate_fruit', [8, 1]), spread('sack', [7, 1]), spread('scarecrow', [8, 3])],
      put: [['toy_berries', 5, 5]],
      // Every bush can be shaken: the dog catches what flies.
      add: ([[1, 2, 4], [6, 2, 3], [3, 4, 5], [3, 6, 2], [6, 6, 3]] as const).map(([x, y, w], i) => ['critter', `bushes_${i + 1}`, x, y, { kind: 'berries' }, w, 1] as const),
      foes: [['meadow_slime', 5, 3], ['meadow_slime', 7, 5], ['meadow_slime', 4, 5]],
    },

    // Three great trunks thrown by one storm. The middle one is hollow.
    A6: {
      legend: { e: 'farm', X: 'dead_bush' },
      map: [
        'TPT...TTPT',
        'P.......yP',
        'S......e.T',
        'P.yXbKXb.T',
        'T.........',
        'P..XbXbJ..',
        'S.........',
        'Tb.....uJT',
        'PTbKbbbTPT',
      ],
      stamps: [trunk(2, 2, 5, 'rootplate'), hollowTrunk(2, 4, 6), trunk(2, 7, 2), spread('dead_bush', [4, 7]), trunk(5, 7, 2), spread('bush', [8, 7])],
      put: [['dig_30', 7, 2]],
      foes: [['dusk_bat', 2, 5], ['dusk_bat', 7, 1], ['field_beetle', 4, 6]],
    },

    // A green mouth, and slime trails in and out.
    B6: {
      map: [
        'TP:::T####',
        'PT::.b#$##',
        'TS::.K$$$$',
        'TK::.#$.$T',
        '..::.....T',
        '..::::::..',
        '..::...y..',
        'TT::..J...',
        'PS:::TTPTT',
      ],
      stamps: [
        cave('cave_01', 7, 3), spread('mushroom_glow', [6, 4], [8, 4]),
        spread('light_green', [7, 4], [7, 5]), spread('slime_trail', [6, 5], [5, 5], [5, 6], [4, 6]),
      ],
      foes: [['meadow_slime', 4, 6]],
    },

    // The brook squeezed to white, behind a shop in a stump.
    C6: {
      base: 'grass',
      map: [
        'TSKWW.....',
        'PT}}}.....',
        'TP}}}.....',
        'S#}}}.....',
        'TK}}}:::::',
        '..}}}:::::',
        '.y}}}..:::',
        '..}}}.n..n',
        'TPFFFbbKbT',
      ],
      stamps: [
        grown('stumpshop', 'shop', 5, 0),
        spread('rock', [2, 3], [4, 2]), spread('driftwood', [2, 2], [4, 1]),
        hang('laundry_line', [7, 7], [8, 7]), spread('washtub', [6, 6]),
        (p) => { for (let y = 0; y < 9; y++) for (let x = 0; x < 2; x++) p.ground(x, y, 'moss'); },
      ],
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
        'TP......KT',
        'TSbKbbTPTT',
      ],
      stamps: [
        grown('bower', 'elder', 1, 0), hang('fruit_lamp', [0, 1], [9, 1]), spread('low_bench', [8, 7]),
        spread('floor_moss', [4, 5], [3, 6], [4, 6], [5, 6], [4, 7]), spread('mushroom_glow', [3, 5], [5, 5], [2, 6], [6, 6], [3, 7], [5, 7]),
      ],
      put: [['sign_leafhollow', 7, 6], ['poi_leafhollow', 5, 4], ['npc_6', 7, 7], ['npc_8', 2, 7], ['npc_9', 2, 4]],
    },

    // Glowing fruit over a well.
    E6: {
      base: 'grass',
      map: [
        '.....T:::D',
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
        grown('oakhouse', 'house1', 0, 0), well(4, 6), spread('cobble', [3, 6], [4, 6], [5, 6], [3, 5], [4, 5], [5, 5], [3, 7], [4, 7], [5, 7]),
        pic('rootsw', 0, 7, ['###.', '###.']), pic('rootse', 7, 5, ['...', '...', '###', '###']),
        spread('stump', [6, 8]), hang('fruit_lamp', [5, 0], [9, 2]), spread('low_bench', [2, 6]), spread('woodpile', [5, 1]),
      ],
      put: [['ws:leafhollow', 6, 6], ['npc_7', 5, 3]],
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
        '####b...##',
        '#######b##',
      ],
      stamps: [
        pic('turfhut', 5, 1, ['####', '####', '####']), pic('kiln', 1, 3, ['^^', '##']),
        spread('floor_scorch', [3, 3], [1, 5], [2, 5], [3, 4]),
        spread('woodpile', [6, 5], [7, 5], [7, 6], [8, 6]), spread('trough', [5, 6]), spread('dog_bowl', [4, 3]),
        spread('cattail', [5, 7], [6, 7], [7, 7]),
      ],
      put: [['rest_2', 3, 5], ['frag_12', 8, 5], ['npc_burner', 4, 4]],
    },

    // The brook drops to the marsh. Somebody could walk behind it.
    C7: {
      map: [
        '##FFF#TTPT',
        '#$RRR$b.ST',
        '##RRR##.yT',
        '$#RRR#..SP',
        '#.......TT',
        '#~www~....',
        '#~~q~~====',
        '##~~~w==..',
        '$#K#.===.T',
      ],
      legend: { R: { g: 'current', t: 1 } },
      stamps: [
        (p) => { for (let x = 1; x < 6; x++) p.ground(x, 4, 'cave_floor'); for (let x = 2; x < 5; x++) p.over(x, 4, 'waterfall_bottom'); },
        spread('floor_frost', [2, 5], [3, 5], [4, 5]),
        pic('oldarch', 4, 7, ['^^^^^', '#...#']),
      ],
      put: [['keep_06', 3, 4]],
      foes: [['dusk_bat', 5, 4], ['dusk_bat', 6, 4]],
    },

    // The path runs into fog that waits.
    D7: {
      map: [
        'PTTPTSTPTT',
        'TPSTPTSTTP',
        'TTSTDTP.yT',
        'PT.DTSTT.S',
        'T==.......',
        '==..=.::::',
        '===.==.J..',
        '==DbKb.TTT',
        'TTSTTDPTTP',
      ],
      stamps: [hang('ribbon', [3, 3], [4, 3], [5, 3], [6, 3])],
      put: [['gate_fog_ws_forgotten_causeway', 3, 4, { w: 3, h: 3 }]],
      foes: [['dusk_bat', 6, 4], ['dusk_bat', 6, 6]],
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
        'Sl......DT',
        'TTTTPTTTPT',
      ],
      stamps: [
        (p) => { for (let y = 0; y < 3; y++) for (let x = 6; x < 10; x++) p.ground(x, y, 'dirt_path'); },
        pic('drag', 2, 3, ['oooooo', 'oooooo', 'oooooo']), // roots, and the mark of something heavy between them
        pic('maw', 0, 0, ['......####', '##....####', '.##...####']), cave('cave_02', 7, 2),
        spread('dead_tree', [7, 7], [8, 7]),
      ],
      foes: [['field_beetle', 5, 4]],
    },
  },
});
