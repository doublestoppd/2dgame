// Region 7: the desert, Sunwell, Emberstead and the ash.
// North half: gold dunes, red gullies, white walls, glass. South half: black
// crust, slag, lava light. N8 is the seam between them.

import { defineRegion } from '../compose';
import { cave, fill, gateway, houses, spread, type Stamp, landmark } from '../stamps';

const sunwell = houses('sunwell');
const ember = houses('emberstead');

/** Copper let into the ground: the builders' old wire, tile by tile. */
const wire = (...at: readonly (readonly [number, number])[]): Stamp => spread('d05_floor2', ...at);

/** A thing with sand blown over its foot. */
const drifted = (...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => p.over(x, y, 'floor_sand_drift'));
/** The mouth of a burrow, choked with the glass it was melted through: nobody but a skitter gets in. */
const burrow = (...at: readonly (readonly [number, number])[]): Stamp => (p) => at.forEach(([x, y]) => {
  p.object(x, y, 'cave_entrance');
  p.over(x, y, 'ice_shard');
  p.terrain(x, y, 1);
});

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
      legend: { g: { g: 'sand', o: 'cliff' } },
      map: [
        'gggggggggg',
        '#####..###',
        '#####K..##',
        '###dd...##',
        '.ddd....##',
        '..........',
        '...v.###..',
        '#A...###..',
        '##...#####',
      ],
      stamps: [
        landmark('wagon', 3, 3, ['###', '###']), spread('barrel', [7, 3]), drifted([5, 2]),
        spread('sand_ripple', [2, 4], [1, 4]), spread('floor_sand_drift', [6, 2]),
      ],
      put: [['frag_13', 5, 1]],
      foes: [['sand_skitter', 2, 5], ['sand_skitter', 7, 5]],
    },

    // Shade on both sides, sun in the middle, something in every pocket.
    M6: {
      legend: { c: 'd03_floor', C: { g: 'd03_floor', o: 'cliff_sand' } },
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
      foes: [['sand_skitter', 2, 2], ['sand_skitter', 3, 6], ['sand_skitter', 5, 6]],
      add: [['pickup', 'shade', 1, 7, { item: 'crowns:20' }]],
    },

    // Ridges like the teeth of a comb; one lane goes nowhere.
    N6: {
      map: [
        '##...#####',
        '##...#####',
        '#v.dddddv#',
        '#d#d#d#d##',
        '.d#d#d#d##',
        '.d#d#d#d.#',
        '.ddd###..#',
        '#Ad.ddv..A',
        '####m##...',
      ],
      stamps: [spread('sand_ripple', [3, 3], [3, 5], [7, 4], [1, 3], [4, 7])],
      put: [['dig_17', 5, 5]],
      foes: [['sand_skitter', 3, 6]],
    },

    // Lightning melted the sand here once. Look down.
    O6: {
      map: [
        '##########',
        '####*i.###',
        '###***i.##',
        '#.iiiiii##',
        '#.iiiiiii#',
        '##iiiiii.#',
        '##.iiii...',
        '####......',
        '#########.',
      ],
      stamps: [spread('floor_crack', [6, 3], [7, 5]), spread('floor_crack2', [6, 4]), spread('floor_sand_drift', [1, 4])],
      put: [['keep_14', 5, 1]],
      foes: [['sand_skitter', 3, 5], ['sand_skitter', 5, 4]],
    },

    // Sand pours off the roof of something that has no walls.
    P6: {
      map: [
        '.........#',
        '.........#',
        '.........#',
        '##.....d##',
        '#.d.....d#',
        '#dd....I.#',
        '..d..V...#',
        '.......V.#',
        '....######',
      ],
      stamps: [
        gateway('d05', 0, 0), spread('cliff_sand', [0, 0], [1, 0], [2, 0], [6, 0], [7, 0], [8, 0], [0, 1], [1, 1], [0, 2], [1, 2]),
        spread('statue', [1, 4]), drifted([2, 1], [2, 2], [6, 1], [7, 1], [1, 4]), spread('floor_sand_drift', [2, 3], [7, 3], [6, 3]), spread('sand_ripple', [2, 4], [1, 5], [2, 5]),
      ],
      put: [
        ['d05_rift_1', 8, 4], ['d05_rift_2', 8, 7], ['d05_rift_3', 6, 7],
        ['d05_scar_1', 7, 4], ['d05_scar_2', 8, 5], ['d05_scar_3', 7, 6], ['d05_scar_4', 6, 6], ['d05_scar_5', 4, 7],
      ],
    },

    // White walls and striped shade: the market hall and the north gate.
    N7: {
      plain: true,
      map: [
        '......M:::',
        '......M::M',
        '......M::M',
        '......M==M',
        '==========',
        '==========',
        '==========',
        '#.......A#',
        '#A####A###',
      ],
      stamps: [
        sunwell(0, 0, 6, 4, 'market', { sign: 'shop' }), spread('awning_red', [0, 3], [2, 3], [4, 3], [7, 2], [8, 2]), spread('awning_blue', [1, 3], [5, 3]),
        spread('banner_town', [6, 2], [9, 2]), spread('stall', [2, 6], [5, 6]), spread('market_crate_fruit', [6, 6]), spread('rug', [3, 6], [4, 6]),
        spread('trough', [7, 7]), spread('hay_bale', [8, 7]), spread('pot', [6, 7]),
      ],
      put: [['npc_22', 2, 7], ['sign_sunwell', 1, 7], ['poi_sunwell', 3, 4]],
    },

    // The only blue in sight, and everybody turned to it.
    O7: {
      plain: true,
      map: [
        '..........',
        '..........',
        '..........',
        '..........',
        '==========',
        '===w~~w===',
        '===w~~w===',
        'A..====..A',
        '####===##A',
      ],
      stamps: [
        sunwell(0, 0, 5, 4, 'sage', { chimney: false }), sunwell(5, 0, 5, 4, 'house1', { flowers: true, roof: 'roof_blue' }),
        spread('bench', [1, 7]), spread('banner_town', [4, 2]), spread('pot', [5, 3], [9, 3]),
      ],
      put: [['ws:sunwell', 2, 6], ['npc_23', 7, 5], ['npc_24', 7, 7], ['npc_25', 8, 7]],
    },

    // Copper comes up out of the dune and goes to a door that is dead.
    P7: {
      map: [
        '#...#YYYYY',
        '#v..#YI.IY',
        '#..d.YY.YY',
        '##..d3I.I#',
        ':::.....d#',
        '::::...dd#',
        '::.d.....#',
        '#Add#v...#',
        '######...#',
      ],
      stamps: [
        spread('d05_floor', [6, 1], [7, 1], [8, 1], [7, 2], [7, 3]), wire([7, 4], [6, 4], [5, 4], [4, 4], [4, 5], [3, 5], [3, 6]),
        spread('floor_sand_drift', [2, 5], [5, 5]), spread('wall_pipe', [6, 2]),
      ],
      add: [['conduit', 'coil', 2, 6, { flag: 'gone.overworld.nook_07', run: '1,0 1,-1 2,-1 2,-2 5,-2 5,-4' }]],
      put: [['frag_07', 7, 1], ['nook_07', 7, 2], ['d05_rift_4', 6, 5], ['d05_rift_5', 8, 4], ['d05_scar_6', 6, 6], ['d05_scar_7', 8, 5]],
    },

    // Thieves left a rope in it, and somebody put the door back wrong.
    M8: {
      map: [
        '##########',
        '###YYY.###',
        '#.YYYYY..#',
        '#YYY.YYY.#',
        '#YYY.YYY.#',
        '#I..3..I..',
        '#...3.....',
        '#@B..v.K..',
        '##########',
      ],
      stamps: [spread('d05_floor', [4, 3], [4, 4]), spread('urn', [2, 6]), spread('floor_rubble', [3, 5], [5, 6]), spread('chain_hang', [5, 3]), spread('sack', [6, 7]), spread('wall_plaque', [4, 2])],
      put: [['chest_21', 4, 3], ['nook_21', 4, 4]],
      foes: [['sand_skitter', 6, 6], ['sand_skitter', 8, 3]],
    },

    // One step gold, the next step grey.
    N8: {
      map: [
        '###A######',
        '#A....####',
        '#.....c###',
        '#.......##',
        '#.......::',
        '..a.a:::::',
        '.aaQOOOQa:',
        '.aaQOOOQ%#',
        '#%%QOOOQ%%',
      ],
      stamps: [
        spread('dead_tree', [2, 7]), (p) => { p.over(3, 6, 'brazier_cold'); p.over(7, 6, 'brazier_cold'); }, spread('oasis_grass', [1, 2]), spread('ash_pile', [8, 6]),
      ],
      put: [['ws:ashen_crossing', 4, 3], ['post_gate_28', 7, 4]],
    },

    // Seven carts, one fire. One of the carts is not all here.
    O8: {
      map: [
        '#A##:::###',
        '##.K:::K.#',
        '#.K.....K#',
        '#.........',
        '::........',
        ':::.......',
        '::K.n.n.K#',
        '##...n...#',
        '##########',
      ],
      stamps: [
        spread('stool', [4, 3], [6, 3], [6, 5]), spread('rug_round', [4, 5]), spread('hay_bale', [2, 1]), spread('barrel', [8, 1]), spread('sack', [1, 2]), spread('trough', [2, 7]),
        spread('rift_crack', [6, 7]), spread('floor_rune', [3, 6]),
      ],
      put: [['rest_6', 5, 4], ['toy_hoops', 3, 6], ['chest_28', 8, 7], ['gate_rift_o8', 7, 7, { props: { offTile: 'cart', tile: 'rug' } }]],
      terrain: [[7, 7, 1]],
    },

    // Something hot went through this dune, again and again.
    P8: {
      map: [
        '######...#',
        '######...#',
        '######...#',
        '.i.i.i...#',
        '...i..d..#',
        '..#####..#',
        '#.#.#.#..#',
        '#..i.i..B#',
        '##########',
      ],
      stamps: [cave('cave_09', 3, 2), burrow([1, 2], [5, 2], [3, 6], [5, 6]), spread('cart', [8, 6]), spread('sack', [8, 5])],
      put: [['dig_18', 7, 7]],
      foes: [['sand_skitter', 5, 3], ['sand_skitter', 3, 7]],
    },

    // --------------------------------------------------------------- the ash
    // A shelf between the cliff and the lava, and two who like the heat.
    M9: {
      base: 'ash',
      legend: { h: 'highland' },
      map: [
        '%%%%%%%%%%',
        '%%%%%%%LLL',
        '%hh%..LLLL',
        '.h.....LLL',
        'OOOO.....%',
        'OOOOOOOLLL',
        '%%%...LLLL',
        '%%%%%....L',
        '%%%%%%...%',
      ],
      stamps: [landmark('lavafall', 4, 0, ['###', '###', '###']), spread('dead_tree', [2, 2])],
      put: [['dig_29', 1, 2]],
      foes: [['ember_crawler', 7, 4], ['ember_crawler', 5, 6]],
    },

    // The road ends in air. The footprints do not.
    N9: {
      base: 'ash',
      map: [
        '%%%%OOO%%%',
        '%%%.OOO.%%',
        '%D.nOOn..%',
        'xxxxxxxxxx',
        'LLLLLLLLLL',
        'LLLLLLLLLL',
        '%..nOOn...',
        '%%..OOOOOO',
        '%%%%%%%OOO',
      ],
      stamps: [
        spread('dock_floor', [4, 2], [5, 2], [4, 6], [5, 6]),
        spread('pebbles', [4, 1], [5, 1], [4, 3], [5, 3], [4, 4], [5, 4], [4, 5], [5, 5], [5, 7], [6, 7]),
      ],
      put: [['patch_1', 4, 3, { h: 3 }], ['patch_2', 5, 3, { h: 3 }]],
      foes: [['ember_crawler', 4, 7]],
    },

    // The ground breathes in rows.
    O9: {
      base: 'ash',
      legend: { '+': { g: 'obsidian', o: 'magma_vent' } },
      map: [
        '%%%%%%%%%%',
        '%OLLLLLL%%',
        '%O+L+L+L%%',
        '%LLLLLLL..',
        '%L+L+L+L..',
        '%LLLLLL...',
        '.........%',
        '.........%',
        '.%%$%%...%',
      ],
      stamps: [spread('ember_bloom', [1, 1]), spread('floor_rubble', [0, 8])],
      put: [['toy_vents', 2, 6]],
      foes: [['ember_crawler', 7, 5], ['ember_crawler', 4, 7]],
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
        '.....%...%',
        '.....%...%',
        '.....k.==%',
        '.....G===%',
        '==========',
        '==========',
        '==OOOOOO==',
        '%$$LLLLL$%',
        '%%%LLLLL%%',
      ],
      stamps: [ember(0, 0, 5, 4, 'shop', { sign: 'shop' }), spread('stool', [5, 6]), spread('lava_rock', [3, 6], [6, 6]), spread('ember_bloom', [7, 6]), spread('ash_pile', [6, 1])],
      put: [['fishing_10', 4, 7], ['legend_lava', 6, 7], ['sign_emberstead', 6, 3], ['poi_emberstead', 4, 4], ['npc_31', 6, 5]],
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
    },

    // A house that leans on the slag, and wire drying in the heat.
    O10: {
      base: 'ash',
      plain: true,
      map: [
        '.....%OO.%',
        '.....LOO.%',
        '.....L$OO%',
        '.......OO%',
        '======.OO%',
        '==========',
        '==========',
        '%%%%%%%%OO',
        '%%%%%%%%%%',
      ],
      stamps: [
        ember(0, 0, 5, 4, 'house1'), spread('cliff_dark', [4, 0], [4, 1]), spread('lava_rock', [4, 2]),
        spread('dock_post', [5, 3], [7, 3]), spread('fishing_net', [6, 3]), spread('ore_pile', [6, 4]),
      ],
      put: [['npc_32', 5, 5]],
    },

    // Its walls are gone. The gate is still shut.
    P10: {
      base: 'ash',
      map: [
        '.........%',
        '.........%',
        '.........%',
        '.........%',
        '$q.....QQ%',
        '..Q...Q..%',
        '..q....Q.%',
        '..Q......%',
        '%%%%111%%%',
      ],
      stamps: [
        gateway('d07', 0, 0), fill('d07_floor', 2, 1, 7, 3), spread('d07_floor2', [4, 3]),
        spread('cliff_dark', [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [0, 1], [1, 1]),
        (p) => { for (const [x, y] of [[1, 2], [2, 2], [2, 3], [1, 3]] as const) { p.object(x, y, null); p.ground(x, y, 'ash'); } },
        spread('d07_wall', [0, 2], [2, 1], [1, 3], [7, 2], [8, 2]), spread('broken_pillar', [0, 3], [2, 2]), spread('forge_fire', [1, 2]), spread('rock', [2, 3]), spread('floor_rubble', [3, 5]),
        spread('wall_window_slit', [7, 1], [8, 1]), spread('chain_hang', [6, 1], [6, 2]), spread('pillar', [6, 2]), spread('d07_floor2', [4, 7]), spread('d07_floor', [5, 5], [3, 6], [5, 7]),
      ],
      put: [
        ['d07_rift_1', 8, 5], ['d07_rift_2', 8, 7], ['d07_rift_3', 7, 7],
        ['d07_scar_1', 7, 5], ['d07_scar_2', 8, 6], ['d07_scar_3', 6, 6], ['d07_scar_4', 3, 7],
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
      stamps: [landmark('gianthand', 1, 5, ['####', '####']), spread('floor_crack', [4, 1], [3, 7]), spread('floor_crack2', [3, 4])],
      foes: [['ember_crawler', 5, 1], ['ember_crawler', 4, 4], ['ember_crawler', 6, 7]],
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
      stamps: [landmark('burnttrain', 2, 6, ['####', '####']), spread('floor_crack', [4, 2], [6, 3], [4, 5], [8, 3], [6, 5]), spread('floor_crack2', [2, 5], [7, 6], [8, 1])],
      put: [['keep_15', 7, 1]],
      foes: [['ember_crawler', 6, 4]],
    },

    // The eruption took a tree and left it standing.
    O11: {
      base: 'ash',
      map: [
        '%%%%***%%%',
        '%Q%*****%%',
        '%..*****.%',
        '%k.*.D.m.%',
        '%u...D....',
        '.....+....',
        '..........',
        '..%%...%%%',
        '%%%%%%%%%%',
      ],
      stamps: [spread('forge_fire', [1, 2]), spread('ice_shard', [4, 0], [3, 1], [6, 1], [3, 3], [6, 2])],
      put: [['rest_8', 2, 3], ['pickup_glass_o11', 7, 4]],
    },

    // The wall fell outward, and now it is the road.
    P11: {
      base: 'd07_floor',
      map: [
        '%%%Q...Q%%',
        '%xxx....Q%',
        '%xxxQ....%',
        '%xxxxxQ..%',
        'a.Qxxxx..%',
        'a...xx...%',
        'a......xx%',
        '%.Q..QxQx%',
        '%%%%%%%%%%',
      ],
      stamps: [spread('d07_floor2', [6, 1], [7, 3], [3, 6]), spread('broken_pillar', [8, 2]), spread('floor_crack', [5, 1], [7, 5]), spread('floor_rubble', [1, 5], [7, 4])],
      put: [['dig_19', 1, 7], ['d07_rift_4', 8, 4], ['d07_rift_5', 6, 6], ['d07_scar_5', 7, 2], ['d07_scar_6', 8, 5], ['d07_scar_7', 4, 6]],
    },

    // It was lifting something out when the light went.
    M12: {
      base: 'ash',
      map: [
        '%%...%%%%%',
        '%......QQ%',
        '%...QQQQQ%',
        '%.xxxxxQQ%',
        '%.xxxxx...',
        '%.xx......',
        '%.xxx.....',
        '%........%',
        '%%%%%%%%%%',
      ],
      stamps: [
        spread('chain_hang', [4, 3], [4, 4]), spread('machine', [8, 3]), spread('wall_gear', [7, 2]),
        spread('ore_pile', [8, 7]), spread('d07_floor2', [4, 5], [5, 5]), wire([7, 4], [7, 5], [6, 5]),
      ],
      add: [['conduit', 'coil', 7, 3, { flag: 'gone.overworld.nook_23', run: '0,2 -2,2' }]],
      put: [['chest_23', 4, 5], ['nook_23', 5, 5]],
      foes: [['ember_crawler', 1, 4], ['ember_crawler', 6, 7]],
    },

    // Somebody very large used to sit here.
    N12: {
      base: 'ash',
      map: [
        '%L%Q%%Q%L%',
        '%L%QQQQ%L%',
        '%L%QQQQ%L%',
        '%LQWWWWQL%',
        '..QQQQQQL%',
        '........L%',
        '........$%',
        '%%......%%',
        '%%%%%%%%%%',
      ],
      stamps: [cave('cave_12', 4, 4), spread('cliff_stairs', [4, 5], [4, 6], [4, 7]), spread('brazier_cold', [2, 5], [7, 5])],
      put: [['dig_20', 6, 5]],
      foes: [['ember_crawler', 6, 7]],
    },
  },
});
