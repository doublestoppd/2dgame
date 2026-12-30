// Region 5: the mountains and Stonehaven. Gray rock in shelves, snow above, sand in the south.
//
// High ground nobody reaches is rock too, seen from above (1 rock, 2 snow, 3 sand):
// that is what makes these walls look like a mountain, and nobody takes it for a way.

import { thing } from '../../lib/things';
import { defineRegion } from '../compose';
import { butNotThen, notThatNight, person, speaks } from '../people';
import { cave, fill, front, gateway, houses, spread, landmark } from '../stamps';

const house = houses('stonehaven');

const ARN = {
  hurt: "We were hitting that gate with the big hammer, and the roof came down. I can't close this hand anymore. See?",
  tries: "I can swing it. It's the tongs. I need the other hand for the tongs.",
  leads: "She needed somebody who can lead a mule with one hand. It's fine. It pays about the same.",
  last: "The mule walks when I walk, and then I stand around while he eats. That's the job.",
};

export default defineRegion({
  region: 5,
  base: 'highland',
  legend: {
    '1': 'cliff',
    '2': { g: 'snow', o: 'cliff_snow' },
    '3': { g: 'sand', o: 'cliff_sand' },
    '%': { g: 'snow', o: 'cliff_snow' },
    $: { g: 'sand', o: 'cliff_sand' },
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
        '2Y222222Y2',
        '%%%%%%%%%%',
        '%%%%%...%%',
        '2%%......%',
        'Y%.......%',
        '%%......%%',
        '%%%....%%2',
        '2%%%...%Y2',
        'Y2%%...%22',
      ],
      // He came up from the pass (K2). At the end both feet stand together.
      stamps: [spread('strides', [5, 8], [5, 7], [4, 6], [4, 5], [5, 4]), spread('strides_end', [6, 3])],
      put: [['chest_20', 6, 2]],
      foes: [['post_owl', 7, 2], ['post_owl', 5, 5]],
    },

    // Three shelves, a stair at either end, and somebody heavy at the top of the first.
    J2: {
      plain: true,
      map: [
        '222%%%***%',
        '%%%%%****%',
        '#P1###^#**',
        '######^#**',
        '..#....#**',
        '..<....###',
        '..#^######',
        '#....#####',
        '##1#####1#',
      ],
      stamps: [spread('pebbles', [3, 7], [2, 7], [4, 5]), spread('floor_rubble', [1, 7]), spread('floor_crack', [5, 4])],
      foes: [['ledge_ram', 3, 5]],
    },

    // The top: four ways meet, and beyond the rail there are only the tips of trees. Somebody went between the boulders and on north.
    K2: {
      plain: true,
      legend: { f: { g: 'snow', o: 'fence' }, S: { g: 'snow', o: 'snow_rock' }, R: { g: 'snow', o: 'boulder' } },
      map: [
        '2Y2%***%2Y',
        '%%%%***%%%',
        '***S***S##',
        '***R*+*R.#',
        '++++++::::',
        'fffff.::..',
        '%%%%%.::..',
        '%%%%%.::.#',
        'Y2Y2%#.::#',
      ],
      stamps: [spread('strides', [5, 3], [5, 2], [5, 1], [5, 0]), spread('ribbon_pole', [4, 3]), spread('snow_drift', [1, 2]), spread('snow_melt', [5, 5], [8, 3]), spread('fray_snow_in', [5, 4]), spread('fray_snow', [6, 4]), spread('pebbles', [8, 6], [5, 7])],
    },

    // The summit stands on its head in the pool. Something glints under the ledge; the stair is behind the pine.
    L2: {
      plain: true,
      // the reeds stand in a small bay, not on the rock
      legend: { u: { g: 'shallows', o: 'cattail', t: 0 }, T: { g: 'snow', o: 'ledge_pine' } },
      map: [
        '2Y%%%%%%22',
        '%%%*****%%',
        '%%%T%%%^#2',
        '##~wwww^#1',
        ':u~~ww~..#',
        '::~~~w~P..',
        '.:::......',
        '#r....##..',
        '##1#######',
      ],
      // (the crown of the pine half hides what glints on the ledge)
      stamps: [(p) => p.over(3, 1, 'ledge_pine_top'), spread('pine_mirror', [3, 3]), ...[0, 1, 2].flatMap((i) => [0, 1].map((j) => spread(`summit_${i}${j}`, [4 + i, 3 + j]))), spread('cattail', [2, 5]), spread('stool', [3, 6]), spread('snow_drift', [6, 1]), (p) => p.over(3, 6, 'fray_sand_in'), spread('fray_sand', [4, 6]), spread('fray_sand_s', [3, 7]), spread('grass_tuft', [5, 7])],
      put: [['keep_12', 3, 1], ['fishing_9', 4, 5]],
    },

    // The props of this mine were not broken from outside. Three round stones lie in the yard.
    M2: {
      plain: true,
      legend: { n: 'prop_stub', q: 'rag_stub' },
      map: [
        '11P1@@@@11',
        '####@@@@##',
        '1###@@@##P',
        '####n.q###',
        '#........#',
        '...R...r##',
        '.......###',
        '......##1#',
        '...###11P#',
      ],
      stamps: [
        cave('cave_06', 5, 2), spread('mine_beam', [3, 4], [6, 5], [1, 5]), spread('floor_rubble', [7, 4]),
        spread('floor_crack', [5, 4]), spread('floor_crack2', [4, 5]), spread('bones', [8, 4]), spread('pebbles', [2, 6], [4, 4], [1, 8]),
      ],
      foes: [['stone_golem', 5, 6]],
      // Not up here, it says, and one walks round it. When the ram is gone somebody takes it down.
      things: [[1, 5, thing('m2_rope', 'ragrope2', '', { cond: '!quest:q_sh_warden=done' })]],
    },

    // The rails run on, the ground does not.
    J3: {
      plain: true,
      legend: { t: { g: 'pit', f: 'rails_over', t: 4 } },
      map: [
        '1P@@@@@111',
        '##@@@@@###',
        '1#@@@@@###',
        '#.........',
        // (With the last column of I3 the gap is two tiles, as far as a Blink reaches.)
        'x..xxxtJJJ',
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
      foes: [['stone_dropper', 5, 5]],
    },

    // A hairpin between two walls, with half the wall lying on it.
    K3: {
      map: [
        '1##1##.::#',
        '#..R..:::.',
        '#.::::::..',
        '..::r.....',
        '..::######',
        '..::...RrP',
        '#r.:::::.#',
        '##R..r::.#',
        '#1#####::.',
      ],
      // Each stone lies among the chips of its own fall, under the wall it came from.
      stamps: [spread('floor_rubble', [4, 1], [6, 5], [3, 7]), spread('pebbles', [2, 1], [5, 3], [5, 5], [2, 6], [8, 6])],
      put: [['dig_28', 1, 2]],
      foes: [['stone_golem', 5, 2], ['ledge_ram', 3, 3], ['ledge_ram', 5, 6]],
    },

    // The only green up here, and a goat's idea of a lift.
    L3: {
      base: 'grass',
      plain: true,
      legend: {
        '#': { g: 'highland', o: 'cliff' }, 1: { g: 'highland', o: 'cliff' }, W: { g: 'highland', o: 'stone_wall' },
        // A cleft in the cliff: one sees in, not what lies at its end.
        C: { g: 'cave_floor', f: 'cleft_top' }, c: { g: 'cave_floor', f: 'cleft_low' },
      },
      map: [
        '1##1##1###',
        'hh#",,#C##',
        'hh#####c##',
        'h,......,#',
        '1".....,::',
        '1,.....,hh',
        '1,,..."hhh',
        '11,...,,11',
        '11WWWWWW11',
      ],
      stamps: [
        spread('seesaw_w', [3, 4]), spread('seesaw_e', [4, 4]),
        spread('path_end', [7, 4]), spread('path_in', [8, 4]), spread('trough', [8, 3]), spread('lantern_pole', [2, 6]), spread('hay_bale', [2, 7]),
        spread('floor_rubble', [7, 3]), spread('flower_white', [6, 4], [4, 1]), spread('flower_blue', [7, 5]), spread('clover', [2, 3], [4, 6]),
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
        '1#11##1#11',
      ],
      stamps: [spread('ribbon_pole', [2, 5]), spread('pebbles', [1, 2], [8, 5]), spread('grass_tuft', [6, 5])],
      put: [['frag_06', 5, 1], ['nook_06', 4, 2, { w: 3 }]],
      add: [
        ['obstacle', 'fog_a', 6, 3, { kind: 'fog', weak: 'gale' }],
        ['obstacle', 'fog_b', 6, 1, { kind: 'fog', weak: 'gale' }],
        ['patch', 'wisp_a', 4, 3, { cond: 'gone.overworld.nook_06', tile: '', offTile: '' }, 2, 1],
        ['patch', 'wisp_b', 5, 4, { cond: 'gone.overworld.nook_06', tile: '', offTile: '' }],
      ],
      foes: [['stone_dropper', 4, 3], ['ledge_ram', 5, 3]],
    },

    // The road ends in broken planks. The bridge is there while somebody stands on a plate.
    N3: {
      plain: true,
      legend: { x: 'void', b: { g: 'veil_grass', o: 'bridge' }, c: { g: 'dirt_path', o: 'bridge' }, g: 'grass', '[': { g: 'void', o: 'bridge_tip_w', t: 4 }, ']': { g: 'void', o: 'bridge_tip_e', t: 4 } },
      map: [
        '1111xxx11V',
        '####xxx###',
        'P##.xxxv##',
        '...pxxxpvg',
        ':::c[x]bgg',
        '....xxxvvg',
        '##..xxxxv#',
        '11##rxxx##',
        '11###xxx11',
      ],
      stamps: [spread('mine_beam', [2, 3]), spread('veil_bloom', [8, 3], [7, 2]), spread('pebbles', [1, 5], [2, 6])],
      put: [['gate_echo_n3', 4, 4, { w: 3 }]],
      add: [['plate', 'plate_w', 2, 5, { flag: 't.n3_w' }], ['plate', 'plate_e', 8, 5, { flag: 't.n3_e' }]],
      foes: [['veil_shade', 8, 6]],
    },

    // Ice cut in January, straw from August, and something small in the last block.
    I4: {
      base: 'snow',
      legend: { W: { g: 'stone_floor', o: 'stone_wall' } },
      map: [
        '2Y22222222',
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
        spread('shelf', [3, 2]), spread('hay_bale', [4, 2], [4, 5]), spread('ice_stack', [6, 2], [6, 5], [7, 5]), spread('puddle', [6, 3]), spread('floor_frost', [5, 5]),
        spread('snow_drift', [1, 5], [4, 7]),
      ],
      put: [['keep_11', 7, 2]],
      add: [['obstacle', 'ice', 7, 3, { kind: 'ice', weak: 'flame' }]],
      foes: [['frost_wisp', 6, 4]],
    },

    // The ore used to roll straight down to the plains. One block stopped everything behind it.
    J4: {
      plain: true,
      // (The brook of the forge comes out from under the yard, and falls on J5.)
      legend: { i: { o: 'cliff', f: 'spring_00' }, j: { o: 'cliff', f: 'spring_10' }, k: { g: 'current', f: 'spring_01', t: 1 }, l: { g: 'current', f: 'spring_11', t: 1 } },
      map: [
        '......#11#',
        '......####',
        '......##P#',
        '......####',
        '#=========',
        '#..=...===',
        '#1.=.###==',
        '##xxx#ij##',
        '##...#kl1#',
      ],
      stamps: [
        house(0, 0, 6, 4, 'forge', { sign: 'smith' }),
        spread('minecart_track_v', [3, 4], [3, 5], [3, 6], [3, 7], [3, 8]), spread('ore_pile', [1, 4]), spread('anvil', [1, 5]), spread('cart', [3, 5]),
        spread('pebbles', [4, 5], [2, 6]), spread('floor_rubble', [4, 6], [2, 8]),
      ],
      put: [['gate_tele_j4', 3, 6], ['npc_15', 5, 5, { props: { cond: butNotThen('seen.slate_tag') } }]],
      add: [
        // Dorrum's helper, one of the three the roof came down on. When the new hammer is made he tries it, and then it is somebody else's.
        ['npc', 'arn', 7, 5, speaks('Arn', 'arn', ARN.hurt, '!quest:q_sh_ore=done')],
        ['npc', 'arn_anvil', 2, 5, speaks('Arn', 'arn', ARN.tries, 'quest:q_sh_ore=done,!relics>=5', { facing: 'left' })],
        ['patch', 'ramp', 3, 7, { cond: 'gone.overworld.gate_tele_j4', terrain: 0, tile: 'cliff_stairs' }],
      ],
    },

    // The hall, and the two who look down from above its door.
    K4: {
      plain: true,
      legend: { G: { g: 'cobble', o: 'lantern_post' }, '^': { g: 'cobble', o: 'cliff_stairs' } },
      map: [
        '#######::.',
        '#######::#',
        '#######::#',
        '#######::=',
        '==========',
        '==========',
        '==========',
        'WG===GWWWW',
        '##^^^#####',
      ],
      stamps: [
        front('hall', 0, 0), fill('stone_floor', 3, 4, 1, 4),
        spread('setts', [8, 3]), spread('bench', [7, 6]), spread('cart', [9, 3]),
      ],
      put: [['to_sh_hall', 3, 3], ['out_sh_hall', 3, 4], ['sign_stonehaven', 6, 4], ['poi_stonehaven', 3, 3], ['npc_14', 4, 4, { props: { cond: `!quest:q_sh_warden=done|${notThatNight()}` } }]],
      add: [['trigger', 'home', 0, 0, { script: 'lanterns_out', once: 'seen.lanterns_out', cond: 'seen.lantern_night' }, 10, 9]],
      terrain: [[3, 3, 0]],
    },

    // Slate in one stack, carts on their rails, and a load nobody has moved since morning.
    L4: {
      plain: true,
      legend: { J: { g: 'cobble', o: 'minecart_track_h' }, p: { g: 'cobble', o: 'pillar' } },
      map: [
        '1#.....###',
        '##.....###',
        '##.....###',
        '##.....==#',
        '=========#',
        '==========',
        '=JJJJJJJJJ',
        'W=========',
        '1#Wp===pW#',
      ],
      stamps: [
        house(2, 0, 5, 4, 'shop', { sign: 'shop' }),
        spread('awning_blue', [3, 3]), spread('stone_wall', [1, 3]), spread('cart', [2, 6]),
        spread('sack', [1, 7]), spread('slate_stack', [7, 7]),
      ],
      put: [['ws:stonehaven', 8, 3], ['npc_16', 3, 5], ['npc_17', 7, 6]],
      // The board where whoever goes down the mine takes a tag. One hook is empty, and she sits beside it until it is not.
      // (Both scenes hang on it; the second one sets its flag itself, at its end: until then she is there.)
      things: [
        [5, 2, thing('l4_tags', 'tag_board', 'Thirty-two hooks. One of them is empty.', { cond: '!seen.slate_tag' })],
        [5, 2, thing('l4_tags_full', 'tag_board_full', "There's a tag on every hook.", { cond: 'seen.slate_tag' })],
      ],
      add: [
        ['mark', 'crate', 5, 5, { tile: 'ore_crate' }], ['patch', 'crate_body', 5, 5, { cond: 'relics>=0', terrain: 1, tile: '' }],
        ['npc', 'brakka', 5, 5, person('sh_hall.brakka', { pose: 'sit', cond: '!seen.slate_tag' })],
        ['trigger', 'brakka_board', 3, 4, { script: 'brakka_board', once: 'seen.brakka_board', cond: 'is:wand,!dungeon:d03' }, 5, 4],
        ['trigger', 'slate_tag', 2, 4, { script: 'slate_tag', cond: 'dungeon:d03,!seen.slate_tag' }, 7, 4],
        // Later on he leads Tessa's mule.
        ['npc', 'arn', 3, 7, speaks('Arn', 'arn', ARN.leads, 'quest:q_sh_ore=done,relics>=5,!ending_seen')],
        ['npc', 'arn_last', 3, 7, speaks('Arn', 'arn', ARN.last, 'quest:q_sh_ore=done,ending_seen')],
      ],
    },

    // The pit head. The wheel has stopped.
    M4: {
      map: [
        '#.......##',
        '#.......##',
        '#.......##',
        '#........#',
        '#r.......#',
        '=::::.....',
        'JJJJ......',
        '..........',
        '##P#####P#',
      ],
      stamps: [
        gateway('d03', 1, 0),
        spread('cart', [2, 5]), spread('ore_pile', [1, 3]), spread('setts', [1, 5]),
      ],
      put: [
        ['d03_rift_1', 8, 4], ['d03_rift_2', 7, 6], ['d03_rift_3', 8, 6],
      ],
      // Somebody down there knocks, so that they know.
      add: [['trigger', 'knocks', 1, 3, { script: 'pit_knocks', cond: 'is:wand,!dungeon:d03' }, 7, 4]],
    },

    // The old bridge stands folded at the edge; its copper runs to a coil that something has grown over.
    N4: {
      plain: true,
      legend: { x: 'void', q: { t: 1 }, o: 'winch_post', c: 'wall_pipe', n: 'wall_conduit_node', p: { g: 'veil_grass', o: 'pillar_base' } },
      map: [
        '1P###xxx#1',
        '#####xxx##',
        '#ncoxxxr#V',
        '#..Rxxxv##',
        '#..oxxxpvv',
        '...qxxxvvv',
        '...qxxxvvv',
        '...oxxxp##',
        '##1xxxx###',
      ],
      stamps: [spread('veil_bloom', [8, 4], [7, 3], [8, 6]), spread('pebbles', [0, 7])],
      put: [
        ['gate_barrier_d03', 1, 3, { props: { run: '0,-1 2,-1 2,2' } }],
        ['d03_rift_4', 1, 5], ['d03_rift_5', 2, 7],
      ],
      add: [['patch', 'span', 3, 5, { cond: 'gone.overworld.gate_barrier_d03', terrain: 0, tile: 'bridge', offTile: 'bridge_folded', falls: true, hinge: 'left' }, 4, 2]],
    },

    // Ore wagons on one side, an empty road on the other, thorns between.
    K5: {
      map: [
        '##===##1##',
        '##.::.....',
        '###.:::::=',
        'P##.::....',
        '###.::.###',
        '###.::.###',
        '##r.::..P#',
        '#P..::.r##',
        '####.::###',
      ],
      stamps: [spread('cart', [6, 1], [7, 1]), spread('ore_pile', [6, 3]), spread('setts', [8, 2], [3, 1]), spread('floor_rubble', [2, 7], [6, 7]), spread('pebbles', [3, 6], [7, 6])],
      put: [['gate_roots_ws_ancient_crossroads', 3, 4, { w: 4, h: 2 }]],
      foes: [['ledge_ram', 7, 6]],
    },

    // Gray on one side, red on the other, and where the paving stops a load came off its cart.
    L5: {
      plain: true,
      legend: { q: { g: 'highland', o: 'cliff_sand' } },
      map: [
        '#1##===qq3',
        '....==s$$$',
        '=====sss$$',
        '...==sss$$',
        '#r.sssssss',
        '####ssssss',
        '1P##ssssss',
        '11###ssss$',
        '#1###$$$$$',
      ],
      stamps: [spread('floor_sand_drift', [4, 5], [4, 1], [5, 7], [7, 7], [6, 6]), spread('cactus', [8, 7]), spread('sand_ripple', [8, 5]), spread('setts', [5, 2], [6, 1]), spread('spillcrate_00', [5, 3]), spread('sackdown_00', [6, 2])],
      add: [['pickup', 'spilt', 4, 4, { item: 'crowns:5' }]],
      put: [['post_gate_23', 7, 3], ['dig_27', 6, 7]],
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
