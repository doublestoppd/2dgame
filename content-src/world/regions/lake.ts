// Region 4: the Great Lake and Stillwater. Stone, blue roofs and bollards on
// the land; on the water every screen has its own reef, raft, tower or island.

import { defineRegion, type Screen } from '../compose';
import type { Legend } from '../legend';
import { boat, cave, fill, gateway, houses, spread, waterfall, type Stamp } from '../stamps';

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
const hut = (x: number, y: number, wall: string, doorAt: number): Stamp => (p) => {
  house(x, y, 2, 2, '', { wall, roof: 'roof_stone', window: null, chimney: false })(p);
  p.object(x + doorAt, y + 1, 'door_tile');
  p.terrain(x + doorAt, y + 1, 1);
};
/** Tiles of the upper layer: things that hang over what is there, or are nailed to it. */
const over = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  for (const [x, y] of at) p.over(x, y, tile);
};

/** Bad water: one dark, slimy stain on the lake for as long as the palace is open. Name cells that touch. */
const murk = (...at: readonly (readonly [number, number])[]): NonNullable<Screen['add']> =>
  at.flatMap(([x, y], i) => [
    ['patch', `murk_${i + 1}`, x, y, { cond: '!dungeon:d02', terrain: 2, tile: 'floor_moss' }],
    ['patch', `soot_${i + 1}`, x, y, { cond: 'dungeon:d02', terrain: 2, tile: '', offTile: 'floor_scorch' }],
  ] as const);
/** The lantern festival: lights on the water round the harbour, once the story is over. */
const lanterns = (...at: readonly (readonly [number, number])[]): NonNullable<Screen['add']> =>
  at.map(([x, y], i) => ['patch', `festival_light_${i + 1}`, x, y, { cond: 'ending_seen,quest:q_sw_festival=done', terrain: 2, tile: 'candle_cluster' }] as const);

export default defineRegion({
  region: 4,
  base: 'grass',
  legend: {
    '%': 'moss_rock',
    '#': 'cliff_dark',
    n: 'dock_post',
    // Reed beds nobody gets through, on water or on a wet bank.
    I: { o: 'tall_reeds', t: 1 },
    J: { o: 'cattail', t: 1 },
    Q: 'd02_wall',
    '1': 'd02_floor',
    '2': 'pillar',
    '3': 'broken_pillar',
    '4': 'stalagmite',
    '5': { g: 'shallows', o: 'stepping_stone' },
  },
  screens: {
    // Three roads meet in a yard. The pole is up; what sleeps by the door keeps the toll now.
    K6: {
      legend: { '#': 'cliff', '^': { g: 'highland', o: 'cliff_stairs' } },
      map: [
        '....:::###',
        '....:::b##',
        '....::.G##',
        '....n::n##',
        ':::..::,.^',
        ':::::::::^',
        '::.k.::::^',
        'Wkkk,,:::#',
        'WWWWWWW:::',
      ],
      stamps: [
        house(0, 0, 4, 4, '', { chimney: false }),
        // Nobody has opened up for years: the door is boarded over.
        (p) => { p.object(1, 3, 'door_tile'); p.terrain(1, 3, 1); p.over(1, 3, 'fence'); },
        // The pole across the north road, up for good.
        over('awning_red', [5, 3], [6, 3]),
        spread('table', [2, 4]),
        spread('puddle', [1, 6], [4, 6]),
      ],
      put: [['dig_11', 2, 6]],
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
        '####xxx###',
        '####xxx###',
      ],
      stamps: [
        hut(1, 1, 'wall_log', 0),
        over('fence', [1, 2]),
        hut(7, 1, 'wall_wood', 1),
        // The slack cable from the coil over both posts, and what is left of the lift.
        ...[0, 1, 2, 3, 4].map((i) => over(`liftcable_${i}0`, [3 + i, 3])),
        spread('machine', [2, 3]),
        spread('bones', [3, 6]),
      ],
      put: [['gate_light_l6', 7, 3, { props: { run: '-4,0 -4,1' } }]],
      add: [
        ['patch', 'lift', 4, 4, { cond: 'gate_light_l6', terrain: 0, tile: 'bridge', falls: true }],
        ['patch', 'lift_far', 5, 4, { cond: 'gate_light_l6', terrain: 0, tile: 'bridge', offTile: 'crate_mine', falls: true }],
      ],
      foes: [['dusk_bat', 3, 5]],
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
        'T.ssssw~~~',
        '..ssssw~~~',
        '.,Jssw~~2%',
        '..,ssw~3QQ',
        'bTTbJI%rQQ',
      ],
      stamps: [
        boat(2, 3),
        spread('flower_white', [4, 2]),
        // Something has taken root in the hole in her side.
        (p) => p.over(3, 3, 'clover'),
        spread('driftwood', [3, 7]),
        spread('shells', [3, 5]),
        over('lantern_hang', [9, 7]),
      ],
      put: [['keep_09', 7, 2]],
      add: murk([7, 6], [8, 5], [7, 5], [7, 4]),
      foes: [['snapper', 6, 6]],
    },

    // The pier runs out to nothing; past its end a black rock with a hole in it.
    J7: {
      base: 'water',
      plain: true,
      map: [
        '4%4Ir4J%I%',
        '4###~~r%~r',
        '%###~~~~~%',
        '~aaa~~~~~n',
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
      add: [...murk([1, 6], [1, 7], [2, 7]), ...lanterns([4, 1], [7, 2], [5, 3], [8, 3], [6, 4])],
      foes: [['snapper', 5, 2]],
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
        // Nets, hung up on the harbour wall in the middle of the season.
        over('fishing_net', [9, 1], [9, 2], [9, 3]),
        spread('barrel', [1, 4]),
      ],
      put: [['ws:stillwater', 6, 4], ['sign_stillwater', 7, 6], ['npc_11', 4, 6], ['poi_stillwater', 5, 4]],
      add: lanterns([1, 7], [7, 7]),
    },

    // Market day, by the look of the stalls. Nothing to sell but one small fish.
    L7: {
      base: 'cobble',
      plain: true,
      map: [
        '.....W....',
        '.....k....',
        '..........',
        '..........',
        '..........',
        '..nn.nn...',
        '..........',
        'W........W',
        'WWWWWWWWWW',
      ],
      stamps: [
        house(0, 0, 5, 4, 'shop', { sign: 'shop' }),
        house(6, 0, 4, 4, 'house1', { doorAt: 1, roof: 'roof_stone', chimney: false, flowers: true }),
        // Two stalls: one still kept, one given up.
        over('awning_blue', [2, 5], [3, 5]),
        over('awning_red', [5, 5], [6, 5]),
        spread('counter', [2, 6]),
        spread('crate', [6, 6]),
        fill('shallows', 3, 7, 2, 1),
        spread('wall_grate', [4, 8]),
        spread('sack', [7, 6]),
        spread('snow_drift', [8, 6]),
      ],
      put: [['npc_12', 4, 6], ['dig_12', 6, 7]],
      add: [
        ['patch', 'tray_1', 3, 6, { cond: 'restored.d02', terrain: 1, tile: 'market_crate_fish', offTile: 'trough' }],
        ['patch', 'tray_2', 5, 6, { cond: 'restored.d02', terrain: 1, tile: 'market_crate_fish', offTile: 'trough' }],
      ],
      terrain: [[3, 6, 1], [5, 6, 1]],
    },

    // Grass on one side, sand on the other, and the wind stuck in between.
    M7: {
      legend: {
        '#': 'cliff', '@': { g: 'sand', o: 'cliff_sand' }, A: { g: 'sand', o: 'palm' }, N: { g: 'sand', o: 'dock_post' },
        '%': { g: 'highland', o: 'moss_rock' }, r: { g: 'highland', o: 'rock' }, R: { g: 'sand', o: 'boulder' }, b: { o: 'berry_bush' },
      },
      map: [
        '#######@@@',
        '######@@@@',
        '##%##@@sA@',
        '%b.nrR@Ns@',
        '=:::ssssss',
        '=::::sssss',
        '=,,,:sssss',
        '%#r##R@@@@',
        '####@@@@@@',
      ],
      stamps: [
        spread('cart', [3, 4]),
        spread('sack', [2, 4]),
        over('banner_town', [3, 3], [7, 3]),
        spread('sand_ripple', [8, 5], [8, 3]),
      ],
      put: [['gate_fog_stillwater_e', 4, 4, { w: 3, h: 3 }]],
      foes: [['field_beetle', 2, 6], ['sand_skitter', 7, 5]],
    },

    // The nearest shore to the palace, and the worst.
    I8: {
      base: 'water',
      legend: SHORE,
      map: [
        'TTTbr%rrQQ',
        'TSTb%}}%QQ',
        'b.,sw}}~QQ',
        'T..sn}}~QQ',
        's.sss}}~32',
        'sssss}}~~~',
        's.ssr}}~~~',
        'b,.sw}}J~~',
        'TbJI%rJIr%',
      ],
      stamps: [
        // Ice from the north, stuck in the race above and below the narrows.
        spread('ice_shard', [5, 3], [6, 6]),
        spread('driftwood', [3, 7]),
        spread('pebbles', [3, 4], [4, 5]),
        spread('wall_window_slit', [8, 3]),
        over('lantern_hang', [9, 3]),
      ],
      add: murk([8, 5], [7, 5], [8, 6], [7, 6], [8, 7]),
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
      add: murk([0, 6], [1, 7], [1, 6], [2, 7], [5, 6], [4, 7], [5, 7], [6, 6], [7, 7]),
      put: [
        ['d02_rift_1', 7, 3], ['d02_rift_2', 8, 3], ['d02_rift_3', 7, 6],
        ['d02_scar_1', 2, 5], ['d02_scar_2', 4, 5], ['d02_scar_3', 5, 5], ['d02_scar_4', 2, 6],
      ],
    },

    // The breakwater. The beacon is cold; posts march out into deep water.
    K8: {
      base: 'water',
      plain: true,
      map: [
        '%Rr4===r%r',
        '~~~~====~r',
        '~~~~WWW=~~',
        '~~nupWp=~~',
        '~~~~====~~',
        '~~~~=====%',
        '~~~~=====R',
        '~~~~~~~~4%',
        '~~~~~~~~%4',
      ],
      stamps: [
        // The tower: a walled plinth, two pillars and the bowl between them.
        fill('stone_floor', 4, 3, 3, 2),
        (p) => p.object(5, 3, null),
        spread('floor_scorch', [5, 4]),
        spread('crate', [8, 5]),
        spread('fishing_net', [8, 6]),
        spread('bench', [7, 6]),
      ],
      add: [...murk([1, 5], [2, 5], [2, 6]), ...lanterns([1, 3], [2, 4], [3, 6], [1, 7])],
      put: [
        ['beacon_stillwater', 5, 3],
        ['npc_10', 7, 5], ['npc_13', 5, 6],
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
        '~~n~4~4~~#',
        '4~~~~~%~~#',
        '##~~~~4~~#',
        '#~~~~~#aa#',
        '#~~~~#####',
      ],
      stamps: [
        // Somebody came through here once in a boat, and took the first turn too late.
        boat(3, 5),
        // Five floats of an old net, bobbing along the only way through.
        (p) => { for (const [x, y] of [[3, 2], [4, 7], [5, 4], [6, 2], [8, 4]] as const) { p.object(x, y, 'barrel'); p.terrain(x, y, 2); } },
        spread('driftwood', [7, 7]),
      ],
      put: [['toy_floats', 2, 3], ['keep_10', 8, 7]],
      foes: [['snapper', 7, 3]],
    },

    // The lake spills over flat stones and goes on as a river.
    I9: {
      base: 'water',
      legend: { ...SHORE, ':': { g: 'dirt_path' } },
      map: [
        'T%InnnJI%T',
        'P~~~~~~~~r',
        'T..~~~~~sb',
        'T..sw~ws.T',
        '::::555.sb',
        '::::555sss',
        '::::555sss',
        'S..swwws.s',
        'TSbS~~~TbS',
      ],
      stamps: [
        waterfall(4, 8, 1, 3),
        spread('stool', [3, 3]),
        spread('cattail', [2, 7]),
        spread('flower_blue', [1, 7]),
      ],
      put: [['ws:fishermans_crossing', 1, 2], ['fishing_4', 5, 3]],
    },

    // A bird on one leg, looking down.
    J9: {
      base: 'water',
      legend: { ...SHORE, ',': { g: 'grass', o: 'clover' }, g: { g: 'grass', o: 'cattail' }, p: { g: 'grass', o: 'heron' } },
      map: [
        'T%r~~~~~~~',
        'P.J~~~~~~~',
        'T.,~~..~~~',
        'b..~..pS~~',
        'P.s~w..g~~',
        'ssss~ww~~~',
        'sss~~~~~n%',
        'ss,~~~q~~J',
        '..r~~~~~~~',
      ],
      put: [['keep_02', 5, 4]],
      // A stone stands in for the bird until there is one; it will stand here and look at the tuft.
      add: [['spawn', 'heron', 6, 4, { facing: 'left' }], ...murk([6, 0], [6, 1], [5, 1])],
      foes: [['snapper', 7, 5]],
    },

    // Crooked lanes through the lilies.
    K9: {
      base: 'water',
      plain: true,
      // Rafts of lilies grown together: too thick to swim through, too soft to stand on.
      legend: {
        o: { g: 'marsh_grass', o: 'lilypad', t: 1 }, F: { g: 'marsh_grass', o: 'flower_white', t: 1 },
        I: { g: 'marsh_grass', o: 'tall_reeds', t: 1 }, J: { g: 'marsh_grass', o: 'cattail', t: 1 },
      },
      map: [
        '~~~~~~~~IJ',
        '~~~~~~~~oI',
        '~~~oFo~oFI',
        '~~~~oo~~~~',
        '~~~~~-~~~~',
        '~~~~~~oo~~',
        'JIoF~~Fo~~',
        'IooFo~oFII',
        '%JIo%IJo%I',
      ],
      put: [['pickup_raft_k9', 5, 4]],
      foes: [['snapper', 7, 4], ['snapper', 4, 5]],
    },

    // From below: far too high. From above: the whole lake.
    L9: {
      base: 'water',
      plain: true,
      legend: { '#': { g: 'obsidian', o: 'cliff_dark' }, '<': { g: 'obsidian', o: 'ledge_w' }, n: { g: 'obsidian', o: 'dock_post' }, $: { g: 'obsidian', o: 'lava_rock' } },
      map: [
        '#~~~~%####',
        '4~~~~r#L##',
        '4~~~~##L##',
        '~~ww#nOOOO',
        '~~ww<OOOOO',
        '~~ww#nO$OO',
        '~~~~######',
        '4~~~~4~~4#',
        '##4r%r4%##',
      ],
      stamps: [spread('lava_vent', [2, 3])],
      foes: [['snapper', 2, 6]],
    },
  },
});
