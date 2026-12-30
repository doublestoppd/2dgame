// Region 6: the snow and Frostwick.
//
// White and empty, then one strong shape. Fire, windows and wood are the only
// warm colors up here; everything that is hurt or old is bare stone or bone.
// The wind comes from the north-west: trees and ribbons all lean to the south-east.
//
// The bones, the sledges, the falls, the far land and the like have pictures of
// their own (src/platform/art/snow.ts). `art` names a stand-in from the common
// tiles for a build that does not hold them; it stands in the way just the same.

import { TILE_BY_ID } from '../../../src/core/tileset';
import { thing } from '../../lib/things';
import { defineRegion } from '../compose';
import { notThatNight, person } from '../people';
import { cave, gateway, houses, spread, type Stamp } from '../stamps';

const house = houses('frostwick');
/** From the day the tower lets him in until it is quiet. (Then he is not at the inn.) */
const NETS = 'quest:q_fw_ice=done';
const TOWER_OPEN = 'tier:2,is:wand,!dungeon:d04';
type At = readonly [number, number];
const has = (tile: string): boolean => TILE_BY_ID.has(tile);
const art = (tile: string, standIn: string): string => (has(tile) ? tile : standIn);

/** Any tile in the layer above the hero, whatever layer it was drawn for. */
const over = (tile: string, ...at: readonly At[]): Stamp => (p) => {
  if (has(tile)) for (const [x, y] of at) p.over(x, y, tile);
};
/** Marks that lie flat on the ground; without a picture there is nothing. */
const flat = (tile: string, ...at: readonly At[]): Stamp => (p) => {
  if (has(tile)) for (const [x, y] of at) p.object(x, y, tile);
};
const each = (w: number, h: number, f: (i: number, j: number) => void): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) f(i, j);
};
/** A flat picture cut into `w` x `h` tiles; `besides` names cells it leaves alone. */
const lies = (name: string, x: number, y: number, w: number, h: number, besides: readonly string[] = []): Stamp => (p) => {
  if (has(`${name}_00`)) each(w, h, (i, j) => besides.includes(`${i}${j}`) || p.object(x + i, y + j, `${name}_${i}${j}`));
};
/** A standing picture: its last row is solid, he walks behind the rest. */
const stands = (name: string, standIn: string, x: number, y: number, w: number, h: number): Stamp => (p) => {
  each(w, h, (i, j) => {
    const tile = `${name}_${i}${j}`;
    if (j === h - 1) p.object(x + i, y + j, art(tile, standIn));
    else if (has(tile)) p.over(x + i, y + j, tile);
  });
};
/**
 * A picture of src/platform/art/northern.ts, its upper left corner at (x, y). One character per cell:
 * '#' solid, 'o' floor, 'i' ice, '^' in front of him, '.' left out.
 */
const pic = (name: string, x: number, y: number, mask: readonly string[]): Stamp => (p) => {
  mask.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '^') p.over(x + i, y + j, `${name}_${i}${j}`);
    else if (c !== '.') { p.object(x + i, y + j, `${name}_${i}${j}`); p.terrain(x + i, y + j, c === '#' ? 1 : c === 'i' ? 8 : 0); }
  }));
};
/** The open air beside the cornice, one picture for the whole screen. */
const air = (map: readonly string[]): Stamp => (p) => map.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'S' || c === 'R') p.ground(i, j, `abyss_${i}${j}`); }));
/** A dead tree the wind has bent, its foot at (x, y), its crown blown one tile over: to the east, or `west`. */
const bent = (x: number, y: number, west = false): Stamp => (p) => {
  const name = `bentdead${west ? 'w' : ''}`;
  const left = west ? x - 1 : x;
  p.object(x, y, art(`${name}_${west ? 1 : 0}1`, 'dead_tree'));
  if (!has(`${name}_00`)) return;
  each(2, 2, (i, j) => { if (j === 0 || left + i !== x) p.over(left + i, y - 1 + j, `${name}_${i}${j}`); });
};
/** The track of one sledge, from tile to tile. */
const track = (...way: readonly (readonly [number, number, string])[]): Stamp => (p) => {
  for (const [x, y, turn] of way) if (has(`rut_${turn}`)) p.object(x, y, `rut_${turn}`);
};

/** Where the ribs of the whale cross the lane, and where they stand against the rock. */
const RIBS = ['..........', '...^^^^^^^', '...^^^^^^^', '..^.^^^..^', '..^.^.^..^', '.^^^^^^.^^', '.^^^^^^.^^'];
/** The ground of J1; S is air, R the face of the rock in the air. */
const CORNICE = [
  'SSSSSSSSSS',
  'SSSSSSS**S',
  'S**SSS***S',
  'S********S',
  'S***RR***S',
  'SRRRSS***S',
  'SRRRSS***S',
  'SSSSSS***S',
  'SSSSSS***S',
];

export default defineRegion({
  region: 6,
  base: 'snow',
  legend: {
    '#': 'cliff_snow',
    E: 'icecave_wall', //         blue ice, standing
    K: 'ice_shard',
    J: 'ice_pillar',
    z: 'snow_rock',
    o: 'snow_drift',
    // Out over the cornice: a long way down.
    S: { g: 'sky', o: null, t: 4 },
    // The rock under the cornice: it stands in the way, and one sees it from above.
    R: { g: 'sky', o: null, t: 1 },
  },
  screens: {
    // A hull in the ice, a drift for a gangway, a chest nobody came back for.
    D1: {
      map: [
        '##########',
        '******iiY#',
        '******iF##',
        '*****iiiK#',
        '******ii**',
        'Ko*oKiii**',
        '#**iiii***',
        '#YY*o****#',
        '##Y##***B#',
      ],
      legend: { F: 'ice' },
      stamps: [pic('hull', 0, 0, ['...^^^.', '######i', '##oo#o#', '#oooo#i', '##o###.'])],
      put: [['chest_19', 2, 2]],
      foes: [['floe_tusker', 3, 3], ['frost_wisp', 7, 3]],
    },

    // In at the jaw, out at the tail, and the ribs close over him on the way.
    E1: {
      map: [
        '##########',
        '##########',
        '##########',
        '#*****o*o*',
        '******iiii',
        '*******iii',
        '******iiii',
        '#*o**o**o#',
        '##########',
      ],
      stamps: [
        (p) => each(3, 2, (i, j) => p.object(i, 2 + j, art(`skull_${i}${j}`, 'bones_big'))),
        pic('whale', 0, 1, ['..........', '..........', '...####o##', '...oooiiii', '..oooooiii', '.oooooiiii', '.#o#o#o##.']),
        pic('ribs', 0, 1, RIBS),
      ],
      put: [['dig_16', 7, 3], ['ws:whales_ribs', 3, 4]],
    },

    // Four islands of snow in a ring of ice, and a crack that leaves two ways through.
    F1: {
      map: [
        '##EEEEEE##',
        '#EiiiiiiE#',
        '#i**iii*E#',
        '#iiiiii*EY',
        'iiiiiiii##',
        'ii**ii****',
        'iiiiiiii**',
        '#iiiiii***',
        '##iii#Y#Y#',
      ],
      plain: true,
      stamps: [
        over('icicle_row', [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]),
        lies('crackn', 4, 1, 3, 4), lies('cracks', 4, 5, 3, 3, ['20']),
        flat('rod_00', [2, 2], [7, 2], [7, 5], [2, 5]),
      ],
      put: [['toy_slide', 3, 5]],
    },

    // The roof is a hill; the way in is where the light comes out.
    G1: {
      map: [
        '####YY####',
        '#Y*****Y##',
        '#********#',
        '#****_***#',
        '#**tbtnv*#',
        'o**tuttt*#',
        '*****_***#',
        '**o*****BY',
        '#YzB___Y##',
      ],
      legend: {
        t: 'wood_floor',
        b: { g: 'wood_floor', o: 'bed', t: 1 },
        n: { g: 'wood_floor', o: 'bookshelf' },
        v: { g: 'wood_floor', o: 'fireplace' },
        u: { g: 'wood_floor', o: 'rug_round' },
      },
      stamps: [
        // The roof has only fallen in over the middle: what lies beside the bed is seen from inside.
        pic('digcabin', 2, 3, ['###^###', '#^....#', '#^....#', 'o##^###']), over('wisp_00', [7, 2]),
      ],
      put: [['keep_13', 3, 4]],
      foes: [['post_owl', 8, 2], ['post_owl', 3, 5]],
    },

    // It does not end at the top of the picture.
    H1: {
      map: [
        '####...###',
        '#**.....*#',
        '#**.....*#',
        '#**.....*#',
        '#**.....*#',
        '#********#',
        '#********#',
        '##******##',
        '####***###',
      ],
      stamps: [
        gateway('d04', 3, 1), over('squall_00', [3, 0]), over('squall_10', [4, 0]), over('squall_20', [5, 0]), over('squall_30', [6, 0]), over('squall_40', [7, 0]), lies('towerh', 3, 5, 6, 4, ['52', '03', '43', '53']),
        bent(2, 1, true), bent(8, 1), bent(8, 6), bent(2, 8, true),
      ],
      put: [
        ['d04_rift_1', 1, 6], ['d04_rift_2', 1, 3],
      ],
    },

    // Something heavy was put here to keep something in.
    I1: {
      map: [
        '###EEE####',
        '##EE@EE###',
        '##EEiEE#Y#',
        '#YJE.EJ*##',
        '#**.o**z*#',
        'Y***.*b**#',
        '#*b*****KY',
        '#Y*****Y##',
        '#Y#***##Y#',
      ],
      legend: { b: { g: 'snow', o: 'bones' }, '@': {} },
      stamps: [cave('cave_08', 4, 1), (p) => ['##.##', '##.##', '.#.#.'].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') p.over(2 + i, 1 + j, `icefront_${i}${j}`); })), spread('floor_crack2', [4, 4]), spread('floor_crack', [5, 5])],
      put: [['nook_36', 4, 3]],
      foes: [['floe_tusker', 7, 5]],
    },

    // The end of the land, seen from on top.
    J1: {
      map: CORNICE,
      stamps: [air(CORNICE)],
      put: [['frag_14', 1, 2]],
      foes: [['stone_dropper', 4, 3], ['frost_wisp', 6, 3]],
    },

    // Sheep are out, a heart is in, and a block sits in the only gap.
    D2: {
      map: [
        '###YY***##',
        '#Y#YY***Y#',
        '#*******z#',
        '#**yoy****',
        '#**o******',
        '#**yoy****',
        '#*******Y#',
        '#Y*****Y##',
        '###YY#####',
      ],
      legend: { y: 'hay_bale' },
      stamps: [pic('fold', 2, 2, ['o###o', '#...#', '#...#', '#...#', 'o#.#o'])],
      put: [['frag_05', 4, 4], ['nook_05', 4, 6]],
      foes: [['post_owl', 7, 5], ['post_owl', 7, 2]],
    },

    // A sledge run: round the bend, over the step, and nobody walks back up.
    E2: {
      map: [
        '###Y######',
        '##YY######',
        '#Y########',
        '*******oo#',
        '********o#',
        '***Y##___#',
        'YY#Y#Y***#',
        '##Y##****#',
        '#YY#YY___#',
      ],
      stamps: [
        track([1, 4, 'h'], [2, 4, 'h'], [3, 4, 'h'], [4, 4, 'h'], [5, 4, 'h'], [6, 4, 'h'], [7, 4, 'sw'], [7, 6, 'v'], [7, 7, 'v']),
        over('scrape_00', [7, 5], [7, 8]),
        // Two more lie stacked by the rock for whoever comes next.
        pic('sledges', 7, 1, ['^^', '##']),
      ],
      foes: [['frost_wisp', 4, 3], ['frost_wisp', 7, 4], ['post_owl', 7, 6]],
    },

    // The long dark thing under the ice is not a shadow of anything above it.
    F2: {
      map: [
        '##iii##Y##',
        '##iiii#YY#',
        '#}}}}}}###',
        '#}}}}}}K##',
        '#iiiiii**#',
        '#i~i~ii***',
        '#iiiiii***',
        '#iiiiii***',
        '##***EEYY#',
      ],
      stamps: [
        lies('floebank', 1, 2, 6, 2), lies('sawn', 2, 5, 4, 1), lies('under', 1, 6, 5, 2), lies('shore', 6, 5, 1, 3),
        pic('icesledge', 7, 3, ['^^', '##']),
        spread(art('ice_saw', 'ice_shard'), [6, 4]),
      ],
      put: [['fishing_8', 2, 5], ['legend_north', 4, 6]],
      // One pike was in there, so now they have all got their nets out. The rack stays empty.
      things: [[3, 3, thing('f2_nets', 'netpoles', '', { cond: NETS })], [5, 6, thing('f2_rack', 'fishrack_empty', '', { cond: NETS })]],
      add: [
        ['npc', 'torsten', 3, 6, person('npc_21', { cond: notThatNight(NETS), facing: 'up' })],
        ['trigger', 'home', 0, 0, { script: 'lanterns_out', once: 'seen.lanterns_out', cond: 'seen.lantern_night' }, 10, 9],
        ['npc', 'sunniva', 3, 5, person('fw_house1.sunniva', { cond: NETS, facing: 'left' })],
        ['mark', 'soup', 6, 5, { tile: 'pot', cond: `${NETS},ending_seen` }],
      ],
    },

    // Two lanes through the trunks, a wide one and a narrow one, round one tree that is dead.
    G2: {
      map: [
        '#YY#***##Y',
        '##YY***Y##',
        'YY##___#YY',
        'Y#******YY',
        '#**YY*****',
        '**YY******',
        '**********',
        '***#YY*##Y',
        '##YY######',
      ],
      stamps: [bent(6, 5)],
      put: [['dig_15', 3, 6]],
      foes: [['post_owl', 6, 6], ['post_owl', 7, 3], ['frost_wisp', 2, 3]],
    },

    // The tower lies across the whole screen, down to its teeth and its spire.
    H2: {
      map: [
        '#Y##***###',
        '##******##',
        '#********#',
        '#******o##',
        '********##',
        '**********',
        '**********',
        '#o*****o**',
        '###Y####Y#',
      ],
      plain: true,
      stamps: [
        lies('towerl', 3, 0, 6, 7, ['00', '40', '50', '51', '53']),
        spread('fallen_log', [7, 4], [8, 4]),
        bent(1, 2), bent(7, 2), bent(5, 8),
      ],
      // The old man has come up to have a look at the tower, with a chair. Nobody gets past without a word.
      add: [
        ['mark', 'chair', 2, 3, { tile: 'folding_chair', cond: TOWER_OPEN }],
        // (And with another one, which is Oswin's.)
        ['mark', 'free_chair', 1, 3, { tile: 'folding_chair', cond: TOWER_OPEN }],
        ['npc', 'brannoch', 2, 3, person('fw_inn.brannoch', { pose: 'sit', cond: TOWER_OPEN })],
        ['trigger', 'brannoch_wand', 4, 1, { script: 'brannoch_wand', once: 'seen.brannoch_wand', cond: TOWER_OPEN }, 3, 1],
      ],
    },

    // Four ways meet where three stones keep the wind off a fire.
    I2: {
      map: [
        '###***Y###',
        '#Y****#YY#',
        '#*******##',
        '#***:::*z#',
        '#***::::*h',
        '****:::*hh',
        '********hh',
        '**o*****##',
        '##YY#***##',
      ],
      legend: { ':': art('thaw', 'farm') },
      stamps: [
        stands('stonea', 'cliff_snow', 2, 4, 1, 2), stands('stoneb', 'cliff_snow', 3, 2, 1, 2), stands('stonec', 'cliff_snow', 5, 1, 1, 2),
        // Two of them wear a strip of red cloth; the end of one is out in the wind.
        flat('clothends_00', [4, 2]),
        track([6, 7, 'v'], [6, 8, 'v']),
        spread('fallen_log', [4, 6]), spread('cauldron', [6, 4]),
      ],
      put: [['rest_4', 5, 4]],
    },

    // The caps grow brighter toward the mouth. One of the lights is not a cap.
    E3: {
      map: [
        '##EEEE***#',
        '**EEEE***#',
        '**EEEEE__#',
        '**KE.EK**#',
        '#***.*****',
        '##*****+++',
        '#Y********',
        '#YB****YB#',
        '###YY#####',
      ],
      stamps: [
        cave('cave_07', 4, 3), lies('caps', 1, 4, 7, 4, ['01', '02', '03', '13', '63']),
        track([7, 0, 'v'], [7, 1, 'v'], [7, 3, 'v']), over('scrape_00', [7, 2]),
      ],
      foes: [['frost_wisp', 3, 6]],
    },

    // On the planks only one of them can reach you at a time.
    F3: {
      map: [
        '##***KK###',
        '#****~~#Y#',
        '#Y**~~~s*#',
        '##**~~***#',
        '***G~~z***',
        '+++PHLR+++',
        '***B~~z***',
        '#B*o~~~oB#',
        '####KKK###',
      ],
      legend: {
        K: { g: 'water', t: 1 },
        P: { g: 'snow_path', o: 'bridge' }, R: { g: 'snow_path', o: 'bridge' },
        L: { g: 'water', o: art('bridge_worn', 'bridge'), t: 0 },
        s: {},
      },
      // It comes from under the ice of F2 and goes back under the ice before the edge.
      stamps: [pic('icemouth', 5, 0, ['##']), pic('icelid', 4, 8, ['###']), over('lidends_00', [3, 8]), over('lidends_10', [7, 8]), pic('icesledge', 7, 1, ['^^', '##'])],
      add: [['pickup', 'purse', 8, 3, { item: 'crowns:10' }]],
      foes: [['floe_tusker', 2, 3], ['frost_wisp', 7, 6]],
    },

    // Windows on one side of the street, the harvest of the tarn on the other.
    G3: {
      map: [
        '.....Y....',
        '.....Y....',
        '.....W....',
        '.....W....',
        '++++++++++',
        '++++++++++',
        '+++++++c++',
        '#+++r++++#',
        'Y+++r****B',
      ],
      legend: { c: { g: 'snow_path', o: 'cart' }, W: 'woodpile', r: { g: 'water', t: 1 } },
      stamps: [
        house(0, 0, 5, 4, 'shop', { sign: 'shop' }), house(6, 0, 4, 4, 'house1'),
        // The spring that falls over the edge on G4, and beside it the store of the ice cutters.
        pic('icespring', 4, 7, ['#']), pic('icestore', 5, 7, ['####', '####']),
      ],
      put: [['sign_frostwick', 4, 6], ['poi_frostwick', 5, 5], ['npc_19', 5, 5], ['npc_21', 6, 6, { props: { cond: '!quest:q_fw_ice=done' } }]],
    },

    // The only bare earth in the north is round this fire.
    H3: {
      map: [
        '#Y......Y#',
        '#Y......Y#',
        '#B......W#',
        '#*......*#',
        '++++::++++',
        '+++::::+++',
        '+++::::+++',
        '#Y*+::+*##',
        '####+++#Y#',
      ],
      legend: { ':': art('thaw', 'farm'), W: 'woodpile' },
      stamps: [
        house(2, 0, 6, 4, 'inn', { sign: 'inn' }),
        spread('woodpile', [8, 3]), spread('lantern_post', [1, 3]), spread('bench', [3, 5], [7, 5]),
        spread(art('snow_dog', 'snowman'), [3, 6]),
        pic('bigfire', 4, 5, ['##', 'oo']), over('firesmoke_00', [4, 4]), over('firesmoke_10', [5, 4]),
        track([5, 8, 'v']),
      ],
      put: [['ws:frostwick', 7, 6], ['rest_1', 4, 6, { props: { bare: true } }], ['npc_18', 2, 5], ['npc_20', 2, 7]],
      add: [['rest', 'fire_b', 5, 6, { bare: true }]],
    },

    // It came down the hill faster than its driver liked.
    I3: {
      map: [
        '#YY##***##',
        '#Y##****Y#',
        'Y*******XX',
        '#*******xx',
        '++++*****x',
        '+++++****x',
        '+++***z*xx',
        '#Y*z***#xx',
        '####Y#####',
      ],
      // The chasm comes out from under the rock.
      legend: { X: { g: 'pit', o: 'cliff_snow', t: 1 } },
      stamps: [
        // The load went first, then the sledge.
        track([6, 0, 'v'], [6, 1, 'v'], [6, 2, 'nw'], [5, 3, 'nw'], [4, 3, 'h']),
        pic('spilled', 5, 2, ['#']), pic('iceblocka', 4, 1, ['#']), pic('iceblockb', 6, 3, ['#']), pic('wreckedsledge', 2, 2, ['^^', '##']),
      ],
      // (The far mark is on the next screen: once, the picture looks across at it.)
      add: [['mark', 'blink', 8, 4], ['trigger', 'look', 6, 3, { script: 'look_across_i3', once: 'seen.look_across_i3' }, 3, 3]],
      put: [['dig_14', 3, 2]],
      foes: [['frost_wisp', 6, 5], ['post_owl', 3, 4]],
    },

    // Behind the water there is a way; beyond it the fog begins.
    G4: {
      map: [
        '#***lIE###',
        '#***biEE##',
        '###*biE###',
        '#***hhE###',
        '#***hh***#',
        '#o**bi***#',
        '#***fk***#',
        '#Y*~~E***#',
        '####KE___#',
      ],
      legend: {
        l: art('falls_lip', 'waterfall_top'), b: art('falls_body', 'waterfall_top'), f: art('falls_foot', 'waterfall_bottom'),
        I: art('falls_ice_lip', 'icecave_wall'), i: art('falls_ice', 'icecave_wall'), k: art('falls_ice_foot', 'icecave_wall'),
        h: art('hollow', 'cave_floor'), K: { g: 'water', t: 1 },
      },
      stamps: [
        over(art('falls_veil', 'waterfall_top'), [4, 3]), over('falls_veil', [4, 4]),
        lies('grotto', 5, 3, 1, 2), flat('stake_00', [3, 4]), flat('poolrim_00', [3, 7]), pic('icelet', 4, 8, ['#']),
      ],
      put: [['dig_13', 5, 3], ['gate_gale_g4', 6, 4, { w: 3, h: 2 }]],
      foes: [['floe_tusker', 2, 5]],
    },

    // One track between two walls, and what crosses from wall to wall.
    H4: {
      map: [
        '####+++###',
        '###G+++G##',
        '###*+++*##',
        '####+++*##',
        '#k*+++++++',
        '#***+r++++',
        '####+++*++',
        '###G+++G##',
        '####+++###',
      ],
      plain: true,
      legend: { r: { g: 'snow_path', o: 'snow_rock' } },
      stamps: [track([5, 0, 'v'], [5, 1, 'v'], [5, 2, 'v'], [5, 3, 'nw'], [4, 3, 'se'], [4, 4, 'v'], [4, 5, 'v'], [4, 6, 'ne'], [5, 6, 'sw'], [5, 7, 'v'], [5, 8, 'v'])],
      foes: [['frost_wisp', 3, 5], ['frost_wisp', 7, 3], ['stone_dropper', 4, 6]],
    },
  },
});
