// Region 7: the desert, Sunwell, Emberstead and the ash.
// North half: gold dunes, red gullies, white walls, glass. South half: black
// crust, slag, lava light. N8 is the seam between them.

import { thing } from '../../lib/things';
import { defineRegion, type Screen } from '../compose';
import { person, talks } from '../people';
import { cave, front, gateway, houses, spread, type Stamp, landmark } from '../stamps';

const sunwell = houses('sunwell');
const ember = houses('emberstead');

/** The builders' old copper cable over bare ground, through the cells of `at`; it also joins what stands in the cells of `to`. */
const wire = (at: readonly (readonly [number, number])[], to: readonly (readonly [number, number])[]): Stamp => (p) => {
  const on = new Set([...at, ...to].map(String));
  for (const [x, y] of at) p.object(x, y, `cable_${(on.has(`${x},${y - 1}`) ? 1 : 0) + (on.has(`${x + 1},${y}`) ? 2 : 0) + (on.has(`${x},${y + 1}`) ? 4 : 0) + (on.has(`${x - 1},${y}`) ? 8 : 0)}`);
};

/** A picture of src/platform/art/desert.ts that fills one tile, at several places. */
const one = (id: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => p.object(x, y, `${id}_00`));
/** Part of a picture that lies flat: it is walked over and leaves the ground what it is. */
const flat = (id: string, x: number, y: number, w: number, h: number): Stamp => (p) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.object(x + i, y + j, `${id}_${i}${j}`); };
/** The mouth of a burrow, choked with the glass it was melted through: nobody but a skitter gets in. */
const burrow = (...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => {
  p.object(x, y, 'cave_shut');
});

/** Halvenne is out here, not at home, from the day the Citadel lets him in until it is dark. */
const CAMP = 'tier:3,is:wand,!dungeon:d05';
/** The cart lies in the sand until somebody comes for the silk. (At the very end she has walked.) */
const WRECK = '!quest:q_su_scarab=done,!ending_seen';
const EEL = 'quest:q_em_eel=done';
const UNWRECKED = 'quest:q_su_scarab=done|ending_seen';

/** Everybody is to have a sword: one rack more along the street from `stones` on. After the Fortress there are nails in them. */
const racks = (id: string, x: number, y: number, stones: number): NonNullable<Screen['things']> => [
  [x, y, thing(`${id}_swords`, 'swordrack', '', { cond: `!restored.d07,relics>=${stones}` })], [x, y, thing(`${id}_nails`, 'nailrack', '', { cond: 'restored.d07' })],
];

export default defineRegion({
  region: 7,
  base: 'sand',
  legend: {
    // (Cliffs name their ground too: it shows at their feet and along the seam.)
    '#': { g: 'sand', o: 'cliff_sand' }, '%': { g: 'ash', o: 'cliff_dark' }, $: 'lava_rock', '&': 'lava_vent', '+': 'magma_vent',
    Y: 'd05_wall', Q: { g: 'ash', o: 'd07_wall' }, M: 'wall_sand', E: 'wall_ember',
    K: 'cart', B: 'bones_big', I: 'pillar', V: 'broken_pillar', '*': 'crystal', m: 'dead_bush', '@': 'pot',
    v: 'sand_ripple', y: 'oasis_grass', q: 'floor_rubble', 1: 'd07_floor', 2: 'd07_floor2', 3: 'd05_floor',
  },
  screens: {
    // ------------------------------------------------------------ the desert
    // A cart the dune has nearly eaten. What it carried is behind it.
    N5: {
      legend: { g: { g: 'highland', o: 'cliff' } },
      map: [
        'gggggggggg',
        '#####..###',
        '#####...##',
        '###dd...##',
        '.ddd....##',
        '..........',
        '...v.###..',
        '#A...###..',
        '##...#####',
      ],
      stamps: [
        landmark('wagon', 3, 3, ['###', '###']), one('spillcrate', [5, 2]), spread('barrel', [7, 3]),
        spread('sand_ripple', [2, 4], [1, 4]), spread('floor_sand_drift', [6, 2]),
      ],
      put: [['frag_13', 5, 1]],
      foes: [['sand_skitter', 2, 5], ['jar_cobra', 7, 5]],
    },

    // Shade on both sides, sun in the middle, something in every pocket.
    M6: {
      legend: { c: 'sand', C: { g: 'sand', o: 'cliff_sand' } },
      map: [
        'CCCC##...#',
        'CccC##...#',
        'CccC##...#',
        '...##...r#',
        '..........',
        '..........',
        'CCccCccC..',
        'CcccCccC##',
        'CCCCCCCC##',
      ],
      stamps: [
        landmark('wyrm', 3, 0, ['###', '###', '###', '###']),
        spread('boulder', [8, 3]), spread('bones', [2, 7]), spread('bone_pile_small', [1, 1]), spread('sand_ripple', [2, 4], [4, 5], [6, 4], [7, 2]), spread('bones_big', [6, 7])],
      foes: [['sand_skitter', 2, 2], ['sand_skitter', 3, 6], ['jar_cobra', 5, 6]],
      add: [['pickup', 'shade', 1, 7, { item: 'crowns:20' }]],
    },

    // Ridges like the teeth of a comb; one lane goes nowhere.
    N6: {
      map: [
        '##...#####',
        '##...#####',
        '#v.dddddv#',
        '#dRd#dcd##',
        '.d#d#d#d##',
        '.d#d#d#d.#',
        '.ddd###..#',
        '#Ad.ddv..A',
        '#######...',
      ],
      stamps: [spread('sand_ripple', [3, 3], [3, 5], [7, 4], [1, 3], [4, 7])],
      put: [['dig_17', 5, 5]],
      foes: [['sand_lurker', 3, 6]],
    },

    // Lightning melted the sand here once. Look down.
    O6: {
      legend: { i: 'glass' },
      map: [
        '##########',
        '####ii.###',
        '###iiii.##',
        '#.iiiiii##',
        '#.iiiiiii#',
        '##iiiiii.#',
        '##.iiii...',
        '####......',
        '#########.',
      ],
      stamps: [landmark('fulgur', 3, 1, ['.#.', '###']), flat('strike', 4, 3, 3, 3), spread('floor_sand_drift', [1, 4])],
      put: [['keep_14', 5, 1]],
      foes: [['glass_tick', 3, 5], ['sand_skitter', 5, 4]],
    },

    // Sand pours off the roof of something that has no walls.
    P6: {
      map: [
        '.........#',
        '.........#',
        '.........#',
        '##.....d##',
        '#.d.....d#',
        '#dd......#',
        '..d......#',
        '.........#',
        '....######',
      ],
      stamps: [
        gateway('d05', 0, 0), spread('cliff_sand', [0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]),
        one('sandpillar', [7, 5]), one('sandstump', [5, 6], [1, 4]), one('sanddrum', [7, 7]), one('sandblock', [8, 3]), spread('floor_sand_drift', [2, 3], [7, 3], [6, 3]), spread('sand_ripple', [2, 4], [1, 5], [2, 5]),
      ],
      put: [
        ['d05_rift_1', 8, 4], ['d05_rift_2', 8, 7], ['d05_rift_3', 6, 7],
        ['next_door_d05', 3, 3, { w: 3, h: 2 }],
      ],
    },

    // White walls and striped shade: the market hall and the north gate.
    N7: {
      plain: true,
      map: [
        '..........',
        '......M..M',
        '......M..M',
        '......M==M',
        '==========',
        '==========',
        '.=========',
        '#====...A#',
        '##########',
      ],
      stamps: [
        sunwell(0, 0, 6, 4, 'market', { sign: 'shop' }), landmark('gatetower', 6, 1, ['#', '#', '#']), landmark('gatetower', 9, 1, ['#', '#', '#']), spread('awning_gate_0', [7, 2]), spread('awning_gate_1', [8, 2]), spread('flags_sand', [0, 6], [7, 1]), spread('cliff_sand', [6, 0]),
        spread('awning_red', [0, 3], [2, 3], [4, 3]), spread('awning_blue', [1, 3], [5, 3]),
        spread('banner_town', [6, 2], [9, 2]), spread('stall', [2, 6]), spread('rug', [3, 6], [4, 6]),
        spread('trough', [7, 7]), spread('hay_bale', [8, 7]), spread('pot', [6, 7]),
      ],
      put: [['npc_22', 2, 7], ['sign_sunwell', 1, 7], ['poi_sunwell', 3, 4]],
      // The stall that nobody kept is hers in the end, straight across from the door of the market hall.
      things: [
        [5, 6, thing('n7_stall', 'stall', '', { cond: WRECK })], [6, 6, thing('n7_fruit', 'market_crate_fruit', '', { cond: WRECK })],
        [5, 5, thing('n7_silk', 'silkstall', '', { cond: UNWRECKED })],
      ],
      add: [
        ['npc', 'ilse', 7, 6, talks('Ilse', 'ilse', 'town_sunwell_ilse', UNWRECKED)],
        ['npc', 'nan', 5, 7, person('npc_12', { cond: 'quest:q_su_scarab=done' })],
      ],
    },

    // The only blue in sight, and everybody turned to it.
    O7: {
      plain: true,
      legend: { D: { g: 'shallows', t: 2 } },
      map: [
        '..........',
        '..........',
        '..........',
        '..........',
        '==========',
        '===wDDw===',
        '===wDDw==.',
        'A..====...',
        '####===###',
      ],
      stamps: [
        sunwell(0, 0, 5, 4, 'sage', { chimney: false }), sunwell(6, 0, 4, 4, 'house1', { window: null, doorAt: 1 }), spread('window_stone', [8, 2]), spread('flower_box', [8, 2]),
        spread('banner_town', [4, 2]), landmark('alley', 5, 0, ['#', '#', '#', '#']), flat('basin', 3, 5, 4, 2),
      ],
      put: [['ws:sunwell', 2, 6], ['npc_23', 7, 5], ['npc_24', 1, 7], ['npc_25', 3, 7]],
      // The town's water comes through the sand from somewhere, warm, and the pipe rattles. When the Citadel is dark it does not come.
      things: [
        [7, 6, thing('o7_pump', 'townwell_pump', 'The pump shakes. The water comes up warm.', { cond: '!restored.d05' })],
        [9, 7, thing('o7_pipe', 'wellpipe_end', 'An old copper pipe. It rattles.', { cond: '!restored.d05' })], [9, 7, thing('o7_jar', 'pot', '', { cond: 'restored.d05' })],
        [7, 6, thing('o7_dry', 'townwell_dry', "There's no water in it.", { cond: 'restored.d05,!quest:q_su_well' })],
        [7, 6, thing('o7_dug', 'townwell_dug', "It's a deep hole, and the sand keeps running back in.", { cond: 'restored.d05,quest:q_su_well,!quest:q_su_well=done' })],
        [7, 6, thing('o7_reeds', 'townwell_reeds', '', { cond: 'restored.d05,quest:q_su_well=done' })],
      ],
      terrain: [[9, 7, 1]],
    },

    // Copper comes up out of the dune and goes to a door that is dead.
    P7: {
      map: [
        '#...#.....',
        '#v..#.....',
        '#..d......',
        '##..d....#',
        '=:......d#',
        '=:::...dd#',
        '...::....#',
        '#Add#::..#',
        '######:..#',
      ],
      stamps: [
        landmark('shrine', 5, 0, ['#####', '##o##', '##o##', '.#o#.']), wire([[7, 4], [6, 4], [5, 4], [4, 4], [4, 5], [3, 5], [3, 6], [2, 6]], [[7, 3]]),
        spread('floor_sand_drift', [2, 5], [5, 5]), spread('flags_sand', [1, 5], [0, 6]),
      ],
      add: [
        ['conduit', 'coil', 2, 6, { flag: 'gone.overworld.nook_07', run: '1,0 1,-1 2,-1 2,-2 5,-2 5,-4' }],
        ['npc', 'halvenne', 3, 5, person('su_sage.halvenne', { cond: CAMP })],
        ['trigger', 'letter', 1, 0, { script: 'halvenne_letter', once: 'seen.halvenne_letter', cond: `${CAMP},quest:q_fw_apprentice=deliver` }, 3, 2],
        ['trigger', 'camp', 1, 0, { script: 'halvenne_camp', once: 'seen.halvenne_camp', cond: `${CAMP},seen.halvenne_letter` }, 3, 2],
      ],
      put: [['frag_07', 7, 1], ['nook_07', 7, 2]],
      // One screen before the Citadel, with everything she has rubbed off a stone in eleven years.
      things: [[1, 2, thing('p7_shade', 'sunshade', '', { cond: CAMP })], [7, 5, thing('p7_string', 'rubbing_string', '', { cond: CAMP })]],
    },

    // Thieves left a rope in it, and somebody put the door back wrong.
    M8: {
      map: [
        '##########',
        '###YYY.###',
        '#.YYYYY..#',
        '#YYY.YYY.#',
        '#YYY.YYY.#',
        '#...3.....',
        '#...3.....',
        '#.B..v.K..',
        '##########',
      ],
      stamps: [spread('d05_floor', [4, 3], [4, 4]), spread('urn', [2, 6]), spread('floor_rubble', [3, 5], [5, 6]), front('step', 1, 1, '0,0 1,0 5,0 6,0 0,1 6,1 3,2 3,3'), (p) => p.over(5, 3, 'ropering_00'), one('sandpillar', [1, 5]), one('sandstump', [7, 5]), one('sackdown', [6, 7]), one('potdown', [1, 7])],
      put: [['chest_21', 4, 3], ['nook_21', 4, 4]],
      foes: [['jar_cobra', 6, 6], ['jar_cobra', 8, 3]],
    },

    // One step gold, the next step gray.
    N8: {
      map: [
        '##########',
        '#A....####',
        '#.....c###',
        '#.......##',
        '#.....::::',
        '..aaa::aaa',
        '.aaQOOOQaa',
        'aaaQOOOQ%#',
        '#%%QOOOQ%%',
      ],
      stamps: [
        one('charstump', [2, 7]), front('tower', 3, 6), front('tower', 7, 6), spread('oasis_grass', [1, 2]), spread('ash_pile', [8, 6]),
      ],
      put: [['post_gate_28', 7, 4]],
      // The watch of the two towers had a fire. Whoever lights it again sees what they left beside it.
      add: [['torch', 'watch', 4, 3, { flag: 'watch_ashen' }], ['pickup', 'pay', 3, 2, { item: 'crowns:20', cond: 'watch_ashen' }]],
    },

    // Seven carts, one fire, and a handcart on a hinge.
    O8: {
      map: [
        '####:::###',
        '##.K:::K.#',
        '#.K.::..K#',
        '#..:::....',
        '::::......',
        ':::.......',
        '..K.....K#',
        '##.......#',
        '##########',
      ],
      stamps: [
        spread('stool', [4, 3], [6, 3]), spread('seat_mat', [4, 5]), spread('hay_bale', [2, 1]), spread('barrel', [8, 1]), spread('sack', [1, 2]), spread('trough', [2, 7]),
        spread('hoop_ring', [3, 6]), one('hoopstake', [4, 6], [6, 6]), one('hoopwon', [5, 7]),
      ],
      put: [['rest_6', 5, 4], ['toy_hoops', 3, 6], ['chest_28', 8, 7], ['gate_echo_o8', 7, 7]],
      add: [['plate', 'plate_a', 7, 6, { flag: 't.o8_a' }], ['plate', 'plate_b', 2, 5, { flag: 't.o8_b' }]],
      terrain: [[7, 7, 1]],
    },

    // Something hot went through this dune, again and again.
    P8: {
      legend: { i: 'glass' },
      map: [
        '######::.#',
        '######.:.#',
        '######...#',
        '.i.i.i...#',
        '...i..d..#',
        '..#####..#',
        '#.#.#.#..#',
        '#..i.i...#',
        '##########',
      ],
      stamps: [cave('cave_09', 3, 2), burrow([1, 2], [5, 2], [3, 6], [5, 6]), landmark('deadteam', 8, 5, ['#', '#', '#'])],
      put: [['dig_18', 7, 7]],
      foes: [['jar_cobra', 3, 7]],
      // The third cart. She walked out of it by herself, and she is not leaving the silk. (Later it is mended, and nobody drives it.)
      things: [[4, 3, thing('p8_cart', 'cart_over', '', { cond: WRECK })], [4, 3, thing('p8_mended', 'cart_mended', '', { cond: UNWRECKED })]],
      add: [['npc', 'ilse', 7, 4, talks('Ilse', 'ilse', 'town_sunwell_ilse', `${WRECK},!quest:q_su_scarab=silk`)]],
    },

    // --------------------------------------------------------------- the ash
    // A shelf between the cliff and the lava, and two who like the heat.
    M9: {
      base: 'ash',
      legend: { R: { g: 'lava', o: 'fang_00' }, F: { g: 'lava', o: 'waterfall_top' }, l: { g: 'lava', t: 1 } },
      map: [
        '%%%%FF%%%%',
        '%%%%FF%LLL',
        '%..%lllLLL',
        '.......LLL',
        'OOOO.....R',
        'OOOOOO.LLL',
        '%%%.OOLLLL',
        '%%%%%.OO.L',
        '%%%%%%OO.%',
      ],
      stamps: [spread('dead_tree', [2, 2])],
      put: [['dig_29', 1, 2]],
      foes: [['ember_crawler', 7, 4], ['crucible_snail', 5, 6]],
    },

    // The road ends in air. The footprints do not.
    N9: {
      base: 'ash',
      map: [
        '%%%%OOO%%%',
        '%%%.OOO.%%',
        '%..n..n..%',
        'xxxxxxxxxx',
        'LLLLLLLLLL',
        'LLLLLLLLLL',
        '%..n..n...',
        '%%..OOOOOO',
        '%%%%%%%OOO',
      ],
      stamps: [
        one('charstump', [1, 2]), landmark('bridgehead', 3, 2, ['#oo#']), landmark('bridgefoot', 3, 6, ['#oo#']), flat('bridgehang', 4, 3, 2, 1), flat('bridgerest', 4, 5, 2, 1),
        spread('footprints', [4, 1], [5, 7]), spread('steps_lit', [5, 4]), spread('bridge_stubs', [4, 4]),
      ],
      put: [['patch_1', 4, 3, { h: 3 }], ['patch_2', 5, 3, { h: 3 }]],
      foes: [['ember_crawler', 4, 7]],
    },

    // The ground breathes in rows.
    O9: {
      base: 'ash',
      legend: { r: { g: 'lava', o: 'lavastone_00' }, '+': 'obsidian', R: { g: 'lava', o: 'fang_00' } },
      map: [
        '%%%%%%%%%%',
        '%OLLLLLL%%',
        '%O+L+L+L%%',
        '%LLLLLLL..',
        'RL+L+L+L..',
        'rLLLLLL...',
        '.........%',
        '.........%',
        '.%%%%%...%',
      ],
      stamps: [spread('ember_bloom', [1, 1]), spread('floor_rubble', [0, 8]), spread('vent_0', [2, 2], [6, 4]), spread('vent_1', [4, 2], [2, 4]), spread('vent_2', [6, 2], [4, 4])],
      put: [['toy_vents', 2, 6]],
      foes: [['ember_crawler', 7, 5], ['crucible_snail', 4, 7]],
    },

    // A heart in the middle of the fire.
    P9: {
      base: 'ash',
      map: [
        '%%%%%%%%%%',
        '%%LLLLLL%%',
        '%.$LLLLLL%',
        '..OLLLLLL%',
        '..OLLOOLL%',
        '..OLL$OLL%',
        '%..LLLLLL%',
        '%%$LLLLL%%',
        '%%%%%%%%%%',
      ],
      stamps: [spread('ember_bloom', [1, 2])],
      put: [['gate_blink_p9', 2, 4, { to: [5, 4] }], ['frag_09', 6, 4]],
      foes: [['ember_crawler', 2, 6]],
    },

    // They fish the fire here, in leather gloves.
    M10: {
      base: 'ash',
      plain: true,
      map: [
        '......OO.%',
        '......OO.%',
        '.....k.==%',
        '.....G===%',
        '.=========',
        '==========',
        '.==....===',
        '%.$LLLLL$%',
        '%%%LLLLL%%',
      ],
      stamps: [ember(0, 0, 5, 4, 'shop', { sign: 'shop' }), spread('woodpile', [5, 1]), spread('ore_pile', [5, 0]), one('rodrest', [3, 6]), one('firepail', [6, 6]), one('gloverack', [1, 7]), spread('ember_bloom', [8, 3]), spread('flags_loose', [0, 4], [0, 6], [8, 1], [4, 6])],
      put: [['fishing_10', 4, 7], ['legend_lava', 6, 7], ['sign_emberstead', 6, 3], ['poi_emberstead', 4, 4], ['npc_31', 6, 5]],
      things: [...racks('m10', 3, 3, 4), [5, 6, thing('m10_stool', 'stool', '', { cond: `!${EEL}` })]],
      // Tavin has his eel, and he is out here every day now. She stands a little way off with the water. (Behind him she would close the street: the racks stand across from it.)
      add: [
        ['mark', 'stool_his', 5, 6, { tile: 'stool', cond: EEL }],
        ['npc', 'tavin', 5, 6, person('em_house1.tavin', { cond: EEL, pose: 'sit' })],
        ['npc', 'mira', 7, 6, person('em_house1.mira', { cond: EEL, facing: 'left', pose: 'bucket' })],
      ],
      terrain: [[6, 7, 3]], // the great shadow's mark needs a footing; rock, fire and cliff shut it in
    },

    // The forge lights the street from both of its mouths.
    N10: {
      base: 'ash',
      plain: true,
      map: [
        '.......OOO',
        '.......OO%',
        '.......==%',
        '.......==G',
        '==========',
        '==========',
        '==========',
        '%k.===.=$%',
        '%%%OOO%%%%',
      ],
      stamps: [ember(0, 0, 7, 4, 'forge', { sign: 'smith' }), spread('forge_fire', [1, 3], [5, 3]), spread('anvil', [2, 7]), spread('weapon_rack', [7, 7]), spread('floor_scorch', [1, 4], [5, 4])],
      put: [['ws:emberstead', 6, 6], ['npc_30', 4, 5], ['npc_33', 2, 6]],
      things: racks('n10', 5, 3, 1),
    },

    // A house that leans on the slag, and wire drying in the heat.
    O10: {
      base: 'ash',
      plain: true,
      legend: { R: { g: 'lava', o: 'lavastone_00' } },
      map: [
        '.....%OO.%',
        '.....LOO.%',
        '.....LROO%',
        '.......OO%',
        '======.OO%',
        '==========',
        '==========',
        '%%%%%%%%..',
        '%%%%%%%%%%',
      ],
      stamps: [
        ember(0, 0, 5, 4, 'house1'), spread('cliff_dark', [4, 0], [4, 1]), (p) => p.over(4, 1, 'slaglump_00'),
        landmark('wirerack', 5, 3, ['#o#']), spread('ore_pile', [6, 4]),
      ],
      put: [['npc_32', 5, 5]],
      things: racks('o10', 3, 3, 6),
    },

    // Its walls are gone. The gate is still shut.
    P10: {
      base: 'ash',
      map: [
        '.........%',
        '.........%',
        '.........%',
        '.........%',
        '$q.......%',
        '.........%',
        '.........%',
        '.........%',
        '%%%%111%%%',
      ],
      stamps: [
        gateway('d07', 0, 0), spread('cliff_dark', [0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]), spread('floor_rubble', [2, 6]), one('walllow', [2, 5]), one('wallend', [2, 7]), one('walllow', [7, 4]), one('wallright', [8, 4]), one('slaba', [6, 5]), one('slabc', [7, 6]),
        spread('d07_floor', [4, 4], [4, 5], [4, 6], [4, 7], [3, 7], [5, 7], [5, 6], [3, 4]), spread('flags_dark', [0, 5], [1, 5], [3, 6], [5, 5], [3, 5]),
      ],
      put: [
        ['d07_rift_1', 8, 5], ['d07_rift_2', 8, 7], ['d07_rift_3', 7, 7],
        ['next_door_d07', 3, 4, { w: 3, h: 2 }], ['last_door_d07', 3, 4, { w: 3, h: 2 }],
      ],
    },

    // Down the cooled lava, one hot seam after another.
    M11: {
      base: 'obsidian',
      map: [
        '%%%%%%%%%%',
        '%........%',
        '%%^%%%%%.%',
        '%L.LLLL%^%',
        '%......%..',
        '%%%%%^%%..',
        '%LLLL.L%..',
        '%......%%%',
        '%%...%%%%%',
      ],
      stamps: [(p) => { p.object(8, 6, 'slagrail_00'); p.object(9, 6, 'slagrail_10'); }, landmark('gianthand', 1, 5, ['^^^^', '####']), spread('floor_crack', [4, 1], [3, 7]), spread('floor_crack2', [3, 4])],
      foes: [['ember_crawler', 5, 1], ['ember_crawler', 4, 4], ['cinder_imp', 6, 7]],
    },

    // Two paths over the crust, the one the other turned round.
    N11: {
      base: 'obsidian',
      map: [
        '%%%...%%%%',
        '%LL...L..%',
        '%LLL.LLL.%',
        '%LLL.....%',
        '..LLLL.LL%',
        '.......L..',
        '..LLLL....',
        '%LLLLLLL..',
        '%%%%%%%%%%',
      ],
      stamps: [landmark('burnttrain', 2, 6, ['####', '####']), (p) => { p.object(0, 6, 'slagrail_20'); p.object(1, 6, 'slagrail_30'); }, spread('floor_crack', [4, 2], [6, 3], [4, 5], [8, 3], [6, 5]), spread('floor_crack2', [2, 5], [7, 6], [8, 1]), spread('ash', [9, 7])],
      put: [['keep_15', 7, 1]],
      foes: [['cinder_imp', 6, 4]],
    },

    // The eruption took a tree and left it standing.
    O11: {
      base: 'ash',
      legend: { o: 'obsidian' },
      map: [
        '%%%%...%%%',
        '%.%.....%%',
        '%........%',
        '%........%',
        '%.........',
        'o.........',
        'oo........',
        '..%%...%%%',
        '%%%%%%%%%%',
      ],
      stamps: [landmark('glasstree', 3, 0, ['.###.', '#####', '#####', '#.#.#', '..#..']), landmark('hutwall', 1, 1, ['#', '#', '#']), spread('stool', [1, 4]), spread('vent_1', [5, 5])],
      put: [['rest_8', 2, 3], ['pickup_glass_o11', 7, 4]],
    },

    // The wall fell outward, and now it is the road.
    P11: {
      base: 'd07_floor',
      map: [
        '%%%.....%%',
        '%xxx.....%',
        '%xxx.....%',
        '%xxxxx...%',
        'a..xxxx..%',
        'aa..xx...%',
        'a......xx%',
        '%.....x.x%',
        '%%%%%%%%%%',
      ],
      stamps: [one('wallleft', [3, 0]), one('wallright', [7, 0]), one('slabd', [8, 1], [2, 7]), one('slaba', [4, 2]), one('slabc', [6, 3], [5, 7]), one('slabb', [2, 4], [7, 7]), spread('plate_bent', [6, 1], [7, 3], [3, 6]), spread('broken_pillar', [8, 2]), spread('floor_crack', [5, 1], [7, 5]), spread('floor_rubble', [1, 6], [7, 4]), spread('flags_dark', [0, 5], [1, 5]), spread('pit', [7, 7])],
      put: [['dig_19', 1, 7], ['d07_rift_4', 8, 4], ['d07_rift_5', 6, 6]],
    },

    // It was lifting something out when the light went.
    M12: {
      base: 'ash',
      map: [
        '%%...%%%%%',
        '%........%',
        '%........%',
        '%.xxxxx..%',
        '%.xxxxx...',
        '%.xx......',
        '%.xxx.....',
        '%........%',
        '%%%%%%%%%%',
      ],
      stamps: [
        landmark('crane', 4, 0, ['.^^^^', '^^^##', '#####', '...##']), (p) => { p.over(4, 3, 'chain_hang'); p.over(4, 4, 'cranehook_00'); p.ground(4, 5, 'pit'); p.object(4, 5, 'craneplate_00'); p.terrain(4, 5, 0); },
        spread('ore_pile', [8, 7]), spread('d07_floor2', [5, 5]), wire([[7, 4], [7, 5], [6, 5]], [[7, 3], [5, 5]]),
      ],
      add: [['conduit', 'coil', 7, 3, { flag: 'gone.overworld.nook_23', run: '0,2 -2,2' }]],
      put: [['chest_23', 4, 5], ['nook_23', 5, 5]],
      foes: [['ember_crawler', 1, 4], ['cinder_imp', 6, 7]],
    },

    // Somebody very large used to sit here.
    N12: {
      base: 'ash',
      legend: { F: { g: 'lava', o: 'waterfall_top', t: 5 } },
      map: [
        '%F%Q%%Q%F%',
        '%F%QQQQ%F%',
        '%F%QQQQ%F%',
        '%FQWWWWQF%',
        '..QQQQQQL%',
        '........L%',
        '........$%',
        '%%......%%',
        '%%%%%%%%%%',
      ],
      stamps: [front('c12', 2, 0, '0,0 5,0 0,1 5,1 0,2 5,2'), (p) => { p.terrain(4, 4, 0); p.put('to_cave_12', 4, 4); p.put('out_cave_12', 4, 5); p.put('poi_cave_12', 4, 4); }, spread('cobble', [4, 5]), one('meltfoot', [1, 4]), spread('flags_loose', [4, 6], [3, 7], [5, 7]), spread('brazier_cold', [2, 5], [7, 5])],
      put: [['dig_20', 6, 5]],
      foes: [['crucible_snail', 6, 7], ['cinder_imp', 3, 5]],
    },
  },
});
