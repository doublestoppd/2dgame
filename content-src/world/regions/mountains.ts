// Region 5: the mountains and Stonehaven. Grey rock in shelves, snow above, sand in the south.
//
// High ground nobody reaches is drawn as ground with a cliff face under it
// (1 rock, 2 snow, 3 sand): that is what makes these walls look like a mountain.

import { defineRegion } from '../compose';
import { cave, fill, gateway, houses, spread, type Stamp, landmark } from '../stamps';

const house = houses('stonehaven');
/** One thing lying on another. */
const on = (under: string, over: string, x: number, y: number): Stamp => (p) => {
  p.object(x, y, under);
  p.over(x, y, over);
};

export default defineRegion({
  region: 5,
  base: 'highland',
  legend: {
    '1': { g: 'highland', t: 1 },
    '2': { g: 'snow', t: 1 },
    '3': { g: 'sand', t: 1 },
    '%': 'cliff_snow',
    $: 'cliff_sand',
    '@': 'cliff_dark',
    Y: { g: 'snow', o: 'snow_pine' },
    J: 'minecart_track_h',
    I: 'minecart_track_v',
  },
  screens: {
    // Somebody walked in here and did not walk out.
    K1: {
      base: 'snow',
      plain: true,
      map: [
        '2Y2222222Y',
        '%%%%%%%%%%',
        '%%%%%...%%',
        '2%%......%',
        'Y%.......%',
        '%%......%%',
        '%%%....%%2',
        '2%%%...%Y2',
        'Y2%%...%22',
      ],
      // One print to a stride, left and right, and at the end both feet together.
      stamps: [spread('puddle', [5, 8], [4, 7], [5, 6], [4, 5], [5, 4], [5, 3], [6, 3])],
      put: [['chest_20', 6, 2]],
      foes: [['dusk_bat', 7, 2]],
    },

    // Three shelves, a stair at either end, and somebody heavy at the top of the first.
    J2: {
      plain: true,
      map: [
        '2Y2%%%***%',
        '%%%%%****%',
        '#P1###^#.*',
        '######^#.*',
        '..#....#.*',
        '..<....###',
        '..#^######',
        '#....r####',
        '##1#####1#',
      ],
      stamps: [spread('pebbles', [3, 7], [2, 7], [4, 5]), spread('floor_rubble', [1, 7]), spread('floor_crack', [5, 4])],
      foes: [['stone_golem', 3, 5]],
    },

    // The top: four ways meet at the stone, and beyond the rail there are only the tips of trees.
    K2: {
      plain: true,
      legend: { f: { g: 'snow', o: 'fence' }, S: 'snow_rock' },
      map: [
        '2Y2%*+*%2Y',
        '%%%%*+*%%%',
        '***S*+*S##',
        '***R*+*R.#',
        '++++++::::',
        'fffff.::..',
        '%%%%%.::..',
        '%%%%%.::.#',
        'Y2Y2%#.::#',
      ],
      stamps: [spread('snow_drift', [1, 2]), spread('pebbles', [8, 6], [5, 7])],
      put: [['ws:summit_pass', 5, 3]],
    },

    // The summit stands on its head in the pool. Something glints under the ledge; the stair is behind the pine.
    L2: {
      plain: true,
      map: [
        '2Y%%%%%%22',
        '%%%*****%%',
        '%%%Y###^#2',
        '##~wwww^#1',
        '..~~ww~..#',
        '..~~~w~P..',
        '..........',
        '#r....##..',
        '##1#######',
      ],
      stamps: [spread('floor_frost', [3, 3]), spread('tall_reeds', [1, 4]), spread('cattail', [2, 5]), spread('stool', [3, 6]), spread('snow_drift', [6, 1]), spread('grass_tuft', [4, 7])],
      put: [['keep_12', 3, 1], ['fishing_9', 4, 5]],
    },

    // The props of this mine were not broken from outside. Three round stones lie in the yard.
    M2: {
      plain: true,
      map: [
        '11P1@@@@11',
        '####@@@@##',
        '1###@@@@#P',
        '####n.n###',
        '#........#',
        '...R...R##',
        '.......###',
        '......##1#',
        '...###11P#',
      ],
      stamps: [
        cave('cave_06', 5, 2), spread('driftwood', [3, 4], [7, 4]), spread('laundry_line', [6, 3]),
        spread('floor_crack', [4, 5], [5, 4]), spread('floor_crack2', [6, 5], [5, 5]), spread('bones', [8, 4]), spread('pebbles', [2, 6], [1, 8]),
      ],
      foes: [['stone_golem', 5, 6]],
    },

    // The rails run on, the ground does not.
    J3: {
      plain: true,
      map: [
        '1P@@@@@111',
        '##@@@@@###',
        '1#@@@@@###',
        '#.........',
        // (With the last column of I3 the gap is two tiles, as far as a Blink reaches.)
        'x..xxxxJJJ',
        'x..xxxx...',
        'R#.xxx..##',
        '1#......#1',
        '11#####111',
      ],
      stamps: [
        cave('cave_05', 4, 2), spread('cart', [7, 4]), spread('ore_pile', [7, 7]),
        spread('floor_rubble', [7, 5], [6, 6]), spread('pebbles', [7, 6], [8, 3], [5, 7]), spread('floor_crack', [2, 6], [6, 3]),
      ],
      add: [['mark', 'rim', 1, 4, { far: true }]],
      foes: [['dusk_bat', 5, 5]],
    },

    // A hairpin between two walls, with half the wall lying on it.
    K3: {
      map: [
        '1#P1##.::#',
        '#..r..:::.',
        '#.::::::..',
        '..::r.....',
        '..::######',
        '..::...r#P',
        '#r.:::::.#',
        '##r..r::.#',
        '#1##P##::.',
      ],
      put: [['dig_28', 1, 2]],
      foes: [['field_beetle', 5, 2], ['field_beetle', 3, 3], ['stone_golem', 5, 6]],
    },

    // The only green up here, and a goat's idea of a lift.
    L3: {
      base: 'grass',
      plain: true,
      legend: {
        '#': { g: 'highland', o: 'cliff' }, W: { g: 'highland', o: 'stone_wall' },
        // A cleft in the cliff: one sees in, not what lies at its end.
        C: { g: 'cave_floor', f: 'cliff' }, c: 'cave_floor',
      },
      map: [
        '1##1##1###',
        'hh#",,#C##',
        'hh#####c##',
        'h,......,#',
        'W......,::',
        'W,......hh',
        'W,,.....hh',
        'WW,...,,WW',
        'WWWWWWWWWW',
      ],
      stamps: [
        spread('fallen_log', [3, 4]), on('rock', 'fallen_log', 4, 4),
        spread('trough', [8, 3]), spread('dock_post', [2, 6]), spread('lantern_hang', [2, 6]), spread('hay_bale', [2, 7]),
        spread('floor_rubble', [7, 2], [7, 3]), spread('flower_white', [7, 4], [6, 5], [7, 6]), spread('flower_blue', [7, 5], [8, 4], [6, 4]),
      ],
      put: [['pickup_crack_l3', 7, 1], ['toy_seesaw', 4, 5]],
    },

    // Fog stands in the bowl and does not leave. What shines behind it does not leave either.
    M3: {
      plain: true,
      map: [
        '...##11###',
        '#..##..###',
        '#..#...###',
        '#..#...#..',
        '::::::::::',
        '..........',
        '...#######',
        '##########',
        '1#11##1P11',
      ],
      stamps: [spread('dock_post', [2, 5]), spread('banner_town', [2, 5]), spread('pebbles', [1, 2], [8, 5]), spread('grass_tuft', [6, 5])],
      put: [['frag_06', 5, 1], ['nook_06', 4, 2, { w: 3 }]],
      add: [
        ['obstacle', 'fog_a', 6, 3, { kind: 'fog', weak: 'gale' }],
        ['obstacle', 'fog_b', 6, 1, { kind: 'fog', weak: 'gale' }],
        ['patch', 'wisp_a', 4, 3, { cond: 'gone.overworld.nook_06', tile: '', offTile: 'snow_drift' }, 2, 1],
        ['patch', 'wisp_b', 5, 4, { cond: 'gone.overworld.nook_06', tile: '', offTile: 'snow_drift' }],
      ],
      foes: [['dusk_bat', 4, 3], ['dusk_bat', 5, 3]],
    },

    // The road ends in broken planks. A tile beside them hangs the ghost of another bridge.
    N3: {
      plain: true,
      legend: { x: 'void', b: 'bridge', g: 'grass' },
      map: [
        '1111xxx11V',
        '####xxx###',
        'P##.xxxv##',
        '...pxxxpvg',
        ':::bxxxbgg',
        '....xxxvvg',
        '##..xxxxv#',
        '11##rxxx##',
        '11###xxx11',
      ],
      stamps: [spread('driftwood', [2, 3]), spread('rift_crack', [3, 5], [7, 5]), spread('veil_bloom', [8, 3], [7, 2]), spread('pebbles', [1, 5], [2, 6])],
      add: [['patch', 'ghost_span', 4, 5, { cond: 'phase:b', terrain: 0, tile: 'bridge', offTile: 'floor_frost' }, 3, 1]],
      foes: [['veil_shade', 8, 6]],
    },

    // Ice cut in January, straw from August, and something small in the last block.
    I4: {
      base: 'snow',
      map: [
        '2Y22222Y22',
        '%%WWWWWWW%',
        '2%W.....W%',
        '%.W.....W%',
        '........W%',
        '...W....W%',
        '...WWWWWW%',
        '%B.....Y%%',
        '%%%Y%%%%22',
      ],
      stamps: [
        fill('stone_floor', 3, 2, 5, 3), fill('stone_floor', 4, 5, 4, 1), fill('stone_floor', 2, 4, 1, 1),
        spread('shelf', [3, 2]), spread('hay_bale', [4, 2], [4, 5]), spread('ice_pillar', [6, 2], [6, 5], [7, 5]), spread('puddle', [6, 3]), spread('floor_frost', [5, 5]),
        spread('snow_drift', [1, 5], [4, 7]),
      ],
      put: [['keep_11', 7, 2]],
      add: [['obstacle', 'ice', 7, 3, { kind: 'ice', weak: 'flame' }]],
      foes: [['dusk_bat', 6, 4]],
    },

    // The ore used to roll straight down to the plains. One block stopped everything behind it.
    J4: {
      plain: true,
      map: [
        '......#11#',
        '......####',
        '......##P#',
        '......####',
        '#=========',
        '#..=....==',
        '#1.=.###..',
        '##xxx#####',
        '##...##11#',
      ],
      stamps: [
        house(0, 0, 6, 4, 'forge', { sign: 'smith' }),
        spread('minecart_track_v', [3, 4], [3, 5], [3, 6], [3, 7], [3, 8]), spread('ore_pile', [1, 4]), spread('anvil', [1, 5]), spread('cart', [3, 5]),
        spread('pebbles', [4, 5], [2, 6]), spread('floor_rubble', [4, 6], [2, 8]),
      ],
      put: [['gate_tele_j4', 3, 6], ['npc_15', 5, 5]],
      add: [['patch', 'ramp', 3, 7, { cond: 'gone.overworld.gate_tele_j4', terrain: 0, tile: 'cliff_stairs' }]],
    },

    // The hall, and the two who look down from above its door.
    K4: {
      plain: true,
      legend: { e: { o: 'stone_wall', f: 'wall_niche' }, u: { o: 'stone_wall', f: 'broken_pillar' }, U: { o: 'stone_wall', f: 'pillar_base' }, m: 'wall_grate' },
      map: [
        'eWeWeWe::.',
        'WuWWWUW::#',
        'WmWWWmW::#',
        '#pp#pp#::=',
        '==========',
        '==========',
        '==========',
        'WG===GWWWW',
        '##^^^#####',
      ],
      stamps: [
        fill('stone_floor', 3, 4, 1, 4), spread('door_tile', [3, 3]), spread('wall_plaque', [3, 2]),
        spread('bench', [7, 6]), spread('cart', [9, 3]),
      ],
      put: [['to_sh_hall', 3, 3], ['out_sh_hall', 3, 4], ['sign_stonehaven', 6, 4], ['poi_stonehaven', 3, 3], ['npc_14', 4, 4]],
    },

    // Slate in one stack, carts on their rails, and a load nobody has moved since morning.
    L4: {
      plain: true,
      map: [
        '1#.....###',
        '##.....###',
        '##.....###',
        '##.....==#',
        '=========#',
        '==========',
        '=JJJJJJJJJ',
        'W.=====...',
        '1#Wp===pW#',
      ],
      stamps: [
        house(2, 0, 5, 4, 'shop', { sign: 'shop' }),
        spread('awning_blue', [3, 3], [5, 3]), spread('market_crate_fruit', [6, 4]), spread('stone_wall', [1, 3]), spread('cart', [2, 6]),
        spread('sack', [1, 7]), spread('trough', [7, 7]),
      ],
      put: [['ws:stonehaven', 8, 3], ['npc_16', 3, 5], ['npc_17', 5, 6]],
    },

    // The pit head. The wheel has stopped.
    M4: {
      legend: { '1': { g: 'highland', t: 1 }, O: { g: 'cave_floor', t: 1 } },
      map: [
        '@.......@@',
        '@.......@@',
        '@.......@@',
        '@........@',
        '#r.......#',
        '..........',
        'JJJJ......',
        '..........',
        '##P#####P#',
      ],
      stamps: [
        gateway('d03', 1, 0),
        fill('cave_floor', 8, 0, 2, 2),
        spread('minecart_track_se', [8, 0]), spread('minecart_track_sw', [9, 0]), spread('minecart_track_ne', [8, 1]), spread('minecart_track_nw', [9, 1]),
        spread('cart', [2, 5]), spread('ore_pile', [1, 3]),
      ],
      terrain: [[8, 0, 1], [9, 0, 1], [8, 1, 1], [9, 1, 1]],
      put: [
        ['d03_rift_1', 8, 4], ['d03_rift_2', 7, 6], ['d03_rift_3', 8, 6],
        ['d03_scar_1', 5, 4], ['d03_scar_2', 6, 4], ['d03_scar_3', 7, 5], ['d03_scar_4', 6, 6],
      ],
    },

    // The old bridge stands folded at the edge; its copper runs to a coil that something has grown over.
    N4: {
      plain: true,
      legend: { x: 'void', q: { o: 'bridge_v', t: 1 }, o: 'wall_gear', c: 'wall_pipe', n: 'wall_conduit_node', p: 'pillar_base' },
      map: [
        '1P###xxx#1',
        '#####xxx##',
        '#ncoxxxr#V',
        '#..#xxxv##',
        '#..oxxxpvv',
        '...qxxxvvv',
        '...qxxxvvv',
        '...oxxxp##',
        '##1xxxx###',
      ],
      stamps: [spread('veil_bloom', [8, 4], [7, 3], [8, 6]), spread('pebbles', [0, 7])],
      put: [
        ['gate_barrier_d03', 1, 3, { props: { run: '0,-1 2,-1 2,2' } }],
        ['d03_rift_4', 1, 5], ['d03_rift_5', 2, 7], ['d03_scar_5', 2, 3], ['d03_scar_6', 1, 4], ['d03_scar_7', 2, 4],
      ],
      add: [['patch', 'span', 3, 5, { cond: 'gone.overworld.gate_barrier_d03', terrain: 0, tile: 'bridge', falls: true, hinge: 'left' }, 4, 2]],
    },

    // Ore wagons on one side, an empty road on the other, thorns between.
    K5: {
      map: [
        '##.::#P1##',
        '##.::.....',
        '###.:::::=',
        'P#r.::....',
        '###....###',
        '###....###',
        '##r.::..P#',
        '##..::.r##',
        '#P##.::###',
      ],
      stamps: [spread('cart', [6, 1], [7, 1], [7, 5]), spread('ore_pile', [6, 3])],
      put: [['gate_roots_ws_ancient_crossroads', 3, 4, { w: 4, h: 2 }]],
      foes: [['field_beetle', 7, 6]],
    },

    // Grey on one side of the stone, red on the other.
    L5: {
      plain: true,
      map: [
        '#1##===$33',
        '....==s$$$',
        '=====sss$$',
        '....=sss$$',
        '#r..=sssss',
        '####.sssss',
        '1P##.sssss',
        '11###ssss$',
        '#1###$$$$$',
      ],
      stamps: [spread('floor_sand_drift', [4, 5], [4, 1], [5, 7], [7, 7], [6, 6]), spread('cactus', [8, 7]), spread('sand_ripple', [8, 5], [6, 1])],
      put: [['ws:sandstone_pass', 5, 3], ['post_gate_23', 7, 3], ['dig_27', 6, 7]],
    },

    // One block, one gap.
    M5: {
      base: 'sand',
      map: [
        '$33$$$33$$',
        '$$$$$$$$33',
        '3A$$$$$$$$',
        '$....$..r$',
        '....$$....',
        '..........',
        '...$$$....',
        '$..$$$...$',
        '$$$$$$...$',
      ],
      stamps: [landmark('sleeper', 3, 6, ['###', '###', '###']), spread('sand_ripple', [7, 6]), spread('crate', [1, 3]), spread('sack', [3, 3]), spread('bench', [3, 4]), spread('bones_big', [8, 3]), spread('floor_sand_drift', [6, 5], [4, 5])],
      put: [['rest_5', 2, 3], ['gate_rubble_ws_sandstone_pass', 5, 5]],
      foes: [['sand_skitter', 7, 4]],
    },
  },
});
