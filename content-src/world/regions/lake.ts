// Region 4: the Great Lake and Stillwater. Stone, blue roofs and bollards on
// the land; on the water every screen has its own reef, raft, tower or island.

import { thing } from '../../lib/things';
import { defineRegion, type Screen } from '../compose';
import { butNotThen, person } from '../people';
import type { Props } from '../../lib/builder';
import type { Legend } from '../legend';
import { boat, cave, fill, gateway, houses, landmark, spread, waterfall, type Stamp } from '../stamps';

const house = houses('stillwater');

/** Banks beside open water: on these screens the base is the lake, and the land names itself. */
const SHORE: Legend = {
  '.': { g: 'grass' },
  T: { g: 'grass', o: 'tree' },
  P: { g: 'grass', o: 'pine' },
  S: { g: 'grass', o: 'swamp_tree' },
  b: { g: 'grass', o: 'bush' },
};

/** A cable house: two tiles wide, with a doorway at `doorAt`. */
const hut = (x: number, y: number, doorAt: number): Stamp => (p) => {
  house(x, y, 2, 2, '', { wall: 'wall_stone', roof: 'roof_stone', window: null, chimney: false })(p);
  p.object(x + doorAt, y + 1, 'door_tile');
  p.terrain(x + doorAt, y + 1, 1);
  p.over(x + doorAt, y + 1, 'fence'); // (drawn as a door nailed shut)
};
/** Tiles of the upper layer: things that hang over what is there, or are nailed to it. */
const over = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  for (const [x, y] of at) p.over(x, y, tile);
};

/** The west wing of the palace, columns 8 and 9: the rows of its picture from `from` on, as many as the screen holds. */
const wing = (y: number, from: number): Stamp => (p) => {
  for (let j = from; j < 7 && y + j - from < 9; j++) for (let i = 0; i < 2; i++) p.object(8 + i, y + j - from, `front_wing_${i}${j}`);
};

const CARP = 'quest:q_sw_catch=done';
const LANTERNS = 'ending_seen,quest:q_sw_festival=done';
/** The first night of it: from the time he walks onto the quay until he leaves the town. */
const NIGHT = `${LANTERNS},!seen.lanterns_out`;
/** On the dock west of the quay the others come only once it has begun: until then they are at home, and nobody is in two places. */
const BEGUN = `${NIGHT},seen.lantern_night`;
/** They all come who have him to thank for something, each for his own thing. */
const guest = (name: string, x: number, y: number, who: string, quest: string, night = NIGHT, more: Props = {}): NonNullable<Screen['add']>[number] => ['npc', name, x, y, person(who, { cond: `${night},quest:${quest}=done`, ...more })];

/** The lantern festival: lights on the water round the harbor, once the story is over. */
const lanterns = (...at: readonly (readonly [number, number])[]): NonNullable<Screen['add']> =>
  at.map(([x, y], i) => ['patch', `festival_light_${i + 1}`, x, y, { cond: LANTERNS, terrain: 2, tile: 'candle_cluster' }] as const);

export default defineRegion({
  region: 4,
  base: 'grass',
  legend: {
    // Reefs: whatever stands side by side is drawn as one heap of stones. Gray, black teeth, stone of the drowned palace.
    '%': 'reef', r: 'reef', R: 'reef', '4': 'reef_dark', '2': 'reef_palace', '3': 'reef_palace',
    '#': 'cliff_dark',
    n: 'dock_post',
    // Reed beds nobody gets through, on water or on a wet bank.
    I: { o: 'tall_reeds', t: 1 },
    J: { o: 'cattail', t: 1 },
    Q: 'd02_wall',
    '1': 'd02_floor',
    '5': 'shallows',
  },
  screens: {
    // Three roads meet in a yard. The pole is up; what sleeps by the door keeps the toll now.
    K6: {
      legend: { y: { o: 'toll_post' }, Y: { o: 'toll_fork' }, R: 'boulder', '#': 'cliff', '^': { g: 'highland', o: 'cliff_stairs' } },
      map: [
        '....:::###',
        '....:::###',
        '....::.b##',
        '....y::Y##',
        ':::..::,.^',
        ':::::::::^',
        '::.k.::::^',
        'Wkkk,,:::R',
        'WWWWWWW:::',
      ],
      stamps: [
        house(0, 0, 4, 4, '', { chimney: false }),
        // Nobody has opened up for years: the door is boarded over.
        (p) => { p.object(1, 3, 'door_tile'); p.terrain(1, 3, 1); p.over(1, 3, 'fence'); },
        // The pole across the north road, up for good.
        over('toll_pole_0', [4, 1]), over('toll_pole_1', [4, 2]),
        // Nobody lives here: the shutters are closed. The table with the till was left standing.
        over('shutters', [1, 2]), over('shutters_w', [3, 2]),
        spread('toll_table', [2, 4]),
        spread('puddle', [4, 6]),
      ],
      put: [['dig_11', 2, 6]],
      add: [['trigger', 'home', 0, 0, { script: 'lanterns_out', once: 'seen.lanterns_out', cond: 'seen.lantern_night' }, 10, 9]],
      foes: [['stone_golem', 4, 4]],
    },

    // A cleft in the top of the ridge. A slack rope still crosses it, with the last basket hanging dead on the far side.
    L6: {
      base: 'highland',
      legend: { '#': 'cliff', '^': 'cliff_stairs', s: { g: 'sand' } },
      map: [
        '####x#####',
        '#...xx...#',
        '#...xxx..#',
        '#..pxxp.ss',
        '^...xx.sss',
        '^...xx..ss',
        '^...xxx###',
        '#####x####',
        '##########',
      ],
      stamps: [
        // The two houses of the lift, built alike, nailed shut alike.
        hut(1, 1, 0),
        hut(7, 1, 1),
        // The slack cable from the coil over both posts, and what is left of the lift.
        ...[0, 1, 2, 3, 4].map((i) => over(`liftcable_${i}0`, [3 + i, 3])),
        spread('machine', [2, 3]),
        spread('bones', [3, 6]),
      ],
      put: [['gate_light_l6', 7, 3, { props: { run: '-4,0 -4,1' } }]],
      add: [
        ['patch', 'lift', 4, 4, { cond: 'gate_light_l6', terrain: 0, tile: 'bridge', falls: true }],
        ['patch', 'lift_far', 5, 4, { cond: 'gate_light_l6', terrain: 0, tile: 'bridge', offTile: 'lift_basket', falls: true }],
      ],
      foes: [['stone_dropper', 3, 5]],
    },

    // The bay, and on the far side of it the first roofs of a drowned palace.
    I7: {
      base: 'water',
      legend: SHORE,
      map: [
        'TPTTPTTr%r',
        'bTT.,Tb~~r',
        'P..,s~~s~%',
        'b.sss~~~~~',
        'T..sssw~~~',
        '..ssssw~~~',
        '.,Jssw~~2%',
        '..,ssw~3QQ',
        'bTTbJI%rQQ',
      ],
      stamps: [
        boat(2, 3),
        spread('flower_white', [3, 1]),
        // Something has taken root in the hole in her side.
        (p) => p.over(3, 3, 'clover'),
        spread('driftwood', [3, 7]),
        spread('shells', [3, 5]),
        // The palace's west wing begins here, its dome above the water.
        wing(7, 0),
      ],
      put: [['keep_09', 7, 2]],
      foes: [['snapper', 6, 6], ['net_skimmer', 6, 2]],
    },

    // The pier runs out to nothing; past its end a black rock with a hole in it.
    J7: {
      base: 'water',
      plain: true,
      map: [
        '4%4Ir4J%I%',
        '4###~~r%~r',
        '%###~~~~~%',
        '~aaa~~~~~r',
        '~~w~~~~~%r',
        '~~~~------',
        'r~~~------',
        '%~~~n~~---',
        'rIJ%4JI~~~',
      ],
      stamps: [
        cave('cave_04', 2, 2),
        boat(5, 7),
        spread('stool', [4, 5]),
        spread('lantern_post', [7, 5]),
        spread('barrel', [6, 5]),
        spread('bones', [1, 3]),
      ],
      put: [['fishing_3', 3, 6], ['legend_lake', 4, 6]],
      add: [...lanterns([4, 1], [7, 2], [5, 3], [8, 3], [6, 4])],
      foes: [['snapper', 5, 2], ['bucket_crab', 5, 5]],
    },

    // Every boat is in, and every net is dry.
    K7: {
      base: 'cobble',
      plain: true,
      legend: { O: { g: 'water', o: 'dock_post' } },
      map: [
        '..........',
        '.........W',
        '.........W',
        '.........W',
        'k.........',
        '---.......',
        '---n......',
        '-~~~...~~O',
        'O~~O...~~O',
      ],
      stamps: [
        house(0, 0, 7, 4, 'inn', { doorAt: 3, sign: 'inn' }),
        boat(2, 7),
        boat(1, 8),
        boat(7, 8),
        // Nets, hung up on the harbor wall in the middle of the season.
        over('net_rack', [9, 1], [9, 2], [9, 3]),
        spread('barrel', [1, 4]),
      ],
      put: [['ws:stillwater', 6, 4], ['sign_stillwater', 7, 6], ['npc_11', 4, 6], ['poi_stillwater', 5, 4]],
      // Old Garrow has his chair out here, once he has seen his carp.
      things: [
        [5, 7, thing('k7_first_lantern', 'namelantern_lit', '', { cond: NIGHT })],
      ],
      add: [
        ...lanterns([1, 7], [7, 7]),
        ['mark', 'chair', 2, 6, { tile: 'garrowchair_00', cond: CARP }], ['npc', 'garrow', 2, 6, person('sw_house1.garrow', { pose: 'sit', cond: CARP })],
        ['npc', 'jo', 5, 6, person('npc_10', { cond: NIGHT })],
        ['trigger', 'lanterns', 0, 0, { script: 'lantern_night', once: 'seen.lantern_night', cond: NIGHT }, 10, 9],
        guest('lisbet', 2, 4, 'sw_house1.lisbet', 'q_sw_festival'), guest('corwin', 5, 4, 'wb_boatshop.corwin', 'q_wb_boat'), guest('torsten', 4, 4, 'npc_21', 'q_fw_ice'),
      ],
    },

    // Market day, by the look of the stalls. Nothing to sell but one small fish.
    L7: {
      base: 'cobble',
      plain: true,
      legend: { G: 'yard_gate' },
      map: [
        '.....k....',
        '.....G....',
        '..........',
        '..........',
        '..........',
        '..........',
        '..........',
        'W........W',
        'WWWWWWWWWW',
      ],
      stamps: [
        house(0, 0, 5, 4, 'shop', { sign: 'shop' }),
        house(6, 0, 4, 4, 'house1', { doorAt: 1, roof: 'roof_stone', chimney: false, flowers: true }),
        // Two stalls: one still kept, one given up.
        // (the cells with the trays are patches, see below: what is on them changes)
        landmark('stallkept', 2, 5, ['##', '#.']),
        landmark('stallold', 5, 5, ['##', '.#']),
        // The wet of the stalls runs off along a gutter and out through the wall.
        spread('gutter', [3, 7]), spread('gutter_e', [4, 7]),
        spread('wall_grate', [4, 8]),
        spread('sack', [7, 6]),
        spread('salt_spill', [8, 6]),
      ],
      put: [['npc_12', 4, 6, { props: { cond: '!quest:q_su_scarab=done' } }], ['dig_12', 6, 7]],
      add: [
        ['trigger', 'home', 0, 0, { script: 'lanterns_out', once: 'seen.lanterns_out', cond: 'seen.lantern_night' }, 10, 9],
        ['patch', 'tray_1', 3, 6, { cond: 'restored.d02', terrain: 1, tile: 'stallkept_tray_full', offTile: 'stallkept_tray' }],
        ['patch', 'tray_2', 5, 6, { cond: 'restored.d02', terrain: 1, tile: 'stallold_tray_full', offTile: 'stallold_tray' }],
      ],
      terrain: [[3, 6, 1], [5, 6, 1]],
    },

    // Grass on one side, sand on the other, and the wind stuck in between.
    M7: {
      legend: {
        '#': { g: 'highland', o: 'cliff' }, '@': { g: 'sand', o: 'cliff_sand' }, A: { g: 'sand', o: 'palm' }, N: { g: 'sand', o: 'rag_pole_b' },
        '%': 'moss_rock', r: 'rock', R: { g: 'sand', o: 'boulder' }, b: { o: 'berry_bush' }, n: 'rag_pole',
      },
      map: [
        '#######@@@',
        '######@@@@',
        '#####@@sA@',
        '%b.nrR@Ns@',
        '=:::sssss=',
        '=::::sss==',
        '=,,,:sssss',
        '####@@@@@@',
        '####@@@@@@',
      ],
      stamps: [
        spread('cart', [3, 4]),
        spread('sack', [2, 4]),
        // Strips of cloth on two poles, blown out of the fog for years.
        over('rag_top', [3, 2]), over('rag_top_b', [7, 2]),
        spread('sand_ripple', [8, 3]),
        // the road gives out in the sand
        spread('road_stones', [7, 5], [8, 4]),
      ],
      put: [['gate_fog_stillwater_e', 4, 4, { w: 3, h: 3 }]],
      foes: [['sand_skitter', 2, 6], ['jar_cobra', 7, 5]],
    },

    // The nearest shore to the palace, and the worst.
    I8: {
      base: 'water',
      legend: SHORE,
      map: [
        'TTTbr%rrQQ',
        'TSTb%}}%QQ',
        'b.,sw}}~QQ',
        'T..sr}}~QQ',
        's.sss}}~QQ',
        'sssss}}~~~',
        's.ssr}}~~~',
        'b,.sw}}J~~',
        'TbJI%rJIr%',
      ],
      stamps: [
        // Ice from the north, stuck in the race above and below the narrows.
        spread('ice_spike', [5, 3], [6, 6]),
        spread('driftwood', [3, 7]),
        spread('pebbles', [3, 4], [4, 5]),
        wing(0, 2),
      ],
      put: [['d02_rift_4', 3, 3], ['d02_rift_5', 3, 6]],
    },

    // A palace to its knees.
    J8: {
      base: 'water',
      plain: true,
      map: [
        'QQQQQQQ~~~',
        '.......~~~',
        '.......3~~',
        '.......11~',
        '.......~~~',
        '~11111~~~~',
        '~~111~~1~~',
        '~~~1~~~~~~',
        'r3%~~~~~~~',
      ],
      stamps: [gateway('d02', 0, 1)],
      put: [
        ['d02_rift_1', 7, 3], ['d02_rift_2', 8, 3], ['d02_rift_3', 7, 6],
      ],
    },

    // The breakwater. The beacon is cold; posts march out into deep water.
    K8: {
      base: 'water',
      plain: true,
      map: [
        '%Rr4===r%r',
        '~~~~====~r',
        '~~~~====~~',
        '~~nn====~~',
        '~~~~====~~',
        '~~~~=====%',
        '~~~~=====R',
        '~~~~~~~~4%',
        '~~~~~~~~%4',
      ],
      stamps: [
        // The stump of the tower; the bowl stands on it.
        fill('stone_floor', 4, 3, 3, 2),
        landmark('beacontower', 4, 2, ['###', '#o#']),
        spread('ash_pile', [5, 4]),
        spread('crate', [8, 5]),
        spread('fishing_net', [8, 6]),
        spread('bench', [7, 6]),
      ],
      // Where the boat is tied up: with a landsman's knot first, and then with one that holds.
      things: [[5, 5, thing('k8_post', 'mooring_post', '', { cond: '!rook_home' })], [5, 5, thing('k8_rope', 'mooring_tied', '', { cond: 'rook_home' })]],
      add: [
        ...lanterns([1, 3], [2, 4], [3, 6], [1, 7]),
        guest('thistlewane', 4, 4, 'lh_elder.thistlewane', 'q_lh_seed', BEGUN), guest('granit', 6, 5, 'npc_14', 'q_sh_warden', BEGUN),
        guest('hilde', 6, 6, 'fw_inn.hilde', 'q_sh_stove', BEGUN), guest('nadim', 4, 5, 'su_house1.nadim', 'q_su_well', BEGUN),
      ],
      put: [
        ['beacon_stillwater', 5, 3],
        ['npc_10', 7, 5, { props: { cond: butNotThen(`!ending_seen`) + `|ending_seen,!quest:q_sw_festival=done|${LANTERNS},seen.lanterns_out` } }], ['npc_13', 5, 6],
        ['rook_boat', 1, 1, { to: [5, 7] }],
        ['trig_vest', 4, 1, { w: 5, h: 6 }],
      ],
    },

    // Two combs of black teeth, one from the north and one from the south: the way through is an S.
    L8: {
      base: 'water',
      plain: true,
      map: [
        '##########',
        '####4~~~##',
        '~~~~4~~~~#',
        '~~w~%~4~~#',
        '~~4~4~4~~#',
        '4~~~~~%~~#',
        '##~~~~4~~#',
        '#~~~~~#aa#',
        '#~~~~#####',
      ],
      stamps: [
        // Somebody came through here once in a boat, and took the first turn too late.
        boat(3, 5),
        // Five floats of an old net, bobbing along the only way through.
        (p) => { for (const [x, y] of [[3, 2], [4, 7], [5, 4], [6, 2], [8, 4]] as const) { p.object(x, y, x === 8 ? 'net_float_w' : 'net_float'); p.terrain(x, y, 2); } },
        spread('driftwood', [7, 7]),
        // What the market lets out through its wall.
        over('trickle', [4, 0]), over('trickle_foot', [4, 1]),
      ],
      put: [['toy_floats', 2, 3], ['keep_10', 8, 7]],
      foes: [['snapper', 7, 3]],
    },

    // The lake spills over flat stones and goes on as a river.
    I9: {
      base: 'water',
      legend: { ...SHORE, ':': { g: 'dirt_path' }, n: 'weir' },
      map: [
        'P%InnnJI%T',
        'b~~~~~~~~r',
        'T..~~~~~sb',
        'b..sw~ws.T',
        '::::555.sb',
        '::::555sss',
        '::::555sss',
        'S..swwws.s',
        'TSbSwwwTbS',
      ],
      stamps: [
        landmark('ford', 4, 4, ['ooo', 'ooo', 'ooo']),
        waterfall(4, 8, 1, 3),
        spread('stool', [3, 3]),
        spread('flatstones', [1, 2]),
        spread('cattail', [2, 7]),
        spread('flower_blue', [1, 7]),
      ],
      put: [['fishing_4', 5, 3]],
      // A heap of flat stones on the bank, and the lake beside it: he throws from anywhere round the heap.
      add: [['critter', 'stones', 1, 1, { kind: 'skip' }, 3, 3]],
    },

    // A bird on one leg, looking down.
    J9: {
      base: 'water',
      legend: { ...SHORE, ',': { g: 'grass', o: 'clover' }, g: { g: 'grass', o: 'cattail' }, p: { g: 'grass', t: 1 } },
      map: [
        'b%r~~~~~~~',
        'T.J~~~~~~~',
        'T.,~~..~~~',
        'b..~..pS~~',
        'P.s~w..g~~',
        'ssss~ww~~~',
        'sss~~~~~%%',
        'ss,~~~~~qJ',
        '..r~~~~~q~',
      ],
      // The tuft that the heron looks at.
      stamps: [fill('tallgrass', 5, 4), spread('tuft_edge', [6, 4])],
      put: [['keep_02', 5, 4]],
      add: [['spawn', 'heron', 6, 4, { facing: 'left' }], ['critter', 'bird', 6, 3, { kind: 'heron' }]],
      foes: [['snapper', 7, 5]],
    },

    // Crooked lanes through the lilies.
    K9: {
      base: 'water',
      plain: true,
      // Rafts of lilies grown together: too thick to swim through, too soft to stand on.
      legend: {
        o: { o: 'lily_mat' }, F: { o: 'lily_mat_flower' }, d: { o: 'raft', t: 0 },
        I: { o: 'tall_reeds', t: 1 }, J: { o: 'cattail', t: 1 },
      },
      map: [
        '~~~~~~~~IJ',
        '~~~~~~~~oI',
        '~~~oFo~oFI',
        '~~~~oo~~~~',
        '~~~~~d~~~~',
        '~~~~~~oo~~',
        'JIoF~~Fo~~',
        'IooFo~oFII',
        '%JIo%IJo%I',
      ],
      // the logs of the raft reach out over the water on both sides
      stamps: [(p) => { for (const [x, t] of [[4, 'raft_w'], [6, 'raft_e']] as const) { p.object(x, 4, t); p.terrain(x, 4, 2); } }],
      put: [['pickup_raft_k9', 5, 4]],
      foes: [['snapper', 7, 4], ['snapper', 4, 5], ['net_skimmer', 3, 3]],
    },

    // From below: far too high. From above: the whole lake.
    L9: {
      base: 'water',
      plain: true,
      legend: { b: { g: 'grass', o: 'bush' }, T: { g: 'grass', o: 'tree' }, '#': { g: 'obsidian', o: 'cliff_dark' }, '<': { g: 'obsidian', o: 'ledge_w' }, n: { g: 'obsidian', o: 'cairn' }, $: { g: 'obsidian', o: 'lava_rock' }, R: { g: 'obsidian', o: 'boulder' }, F: { g: 'lava', o: 'waterfall_top', t: 5 }, c: { g: 'lava', o: 'cliff_dark', t: 5 } },
      map: [
        '#~~~~%####',
        '4~~~~r#c##',
        '4~~~~##F##',
        '~~wwRnOOOO',
        '~~ww<OOOOO',
        '~~wwRnO$OO',
        '~~~~######',
        '4~~~~4~~##',
        '##bT######',
      ],
      stamps: [spread('warm_vent', [2, 3]), over('lava_well', [7, 1])],
      foes: [['snapper', 2, 6], ['net_skimmer', 2, 2]],
    },
  },
});
