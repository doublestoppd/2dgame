// Region 6: the snow and Frostwick.
//
// White and empty, then one strong shape. Fire, windows and wood are the only
// warm colours up here; everything that is hurt or old is bare stone or bone.
// The wind comes from the north-west: trees and ribbons all lean to the south-east.
//
// The bones, the sledges, the falls, the far land and the like have pictures of
// their own (src/platform/art/snow.ts). `art` names a stand-in from the common
// tiles for a build that does not hold them; it stands in the way just the same.

import { TILE_BY_ID } from '../../../src/core/tileset';
import { defineRegion } from '../compose';
import { cave, gateway, houses, spread, type Stamp } from '../stamps';

const house = houses('frostwick');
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
/** A tree the wind has bent, its foot at (x, y), its crown blown one tile over: to the east, or `west`. */
const bent = (kind: 'pine' | 'dead', x: number, y: number, west = false): Stamp => (p) => {
  const name = `bent${kind}${west ? 'w' : ''}`;
  const left = west ? x - 1 : x;
  p.object(x, y, art(`${name}_${west ? 1 : 0}1`, kind === 'pine' ? 'snow_pine' : 'dead_tree'));
  if (!has(`${name}_00`)) return;
  each(2, 2, (i, j) => { if (j === 0 || left + i !== x) p.over(left + i, y - 1 + j, `${name}_${i}${j}`); });
};
/** The track of one sledge, from tile to tile. */
const track = (...way: readonly (readonly [number, number, string])[]): Stamp => (p) => {
  for (const [x, y, turn] of way) if (has(`rut_${turn}`)) p.object(x, y, `rut_${turn}`);
};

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
    F: { g: 'dock_floor', o: 'fence' },
    d: 'dock_floor',
    Q: 'roof_snow',
    // Out over the cornice: a long way down.
    S: { g: art('sky', 'icecave_floor'), o: null, t: 4 },
    I: { o: art('ice_cube', 'ice_shard') },
    j: { o: art('ice_bits', 'ice_shard') },
  },
  screens: {
    // A hull in the ice, a drift for a gangway, a chest nobody came back for.
    D1: {
      map: [
        '##########',
        'QQFFFFiiY#',
        'hhddMdFi##',
        'hddddhiiK#',
        'hh:hhhii**',
        'Ko:oKiii**',
        '#**iiii***',
        '#YY*o****#',
        '##Y##***B#',
      ],
      legend: {
        h: { g: 'ice', o: 'wall_log' },
        M: { g: 'dock_floor', o: 'dock_post' },
        ':': { g: 'snow', o: 'snow_drift' },
      },
      stamps: [
        spread('window_stone', [0, 2]),
        over('dock_post', [4, 0], [4, 1]), over('banner_town', [5, 0]),
      ],
      put: [['chest_19', 2, 2]],
      foes: [['frost_wisp', 3, 3], ['frost_wisp', 7, 3]],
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
        stands('rib', 'bones_big', 3, 1, 1, 3), stands('rib', 'bones_big', 4, 1, 1, 3), stands('rib', 'bones_big', 5, 1, 1, 3),
        stands('riblet', 'bones_big', 6, 2, 1, 2), stands('riblet', 'bones_big', 8, 2, 1, 2), stands('riblet', 'bones_big', 9, 2, 1, 2),
        stands('rib', 'bones_big', 1, 5, 1, 3), stands('rib', 'bones_big', 3, 5, 1, 3), stands('rib', 'bones_big', 5, 5, 1, 3),
        spread(art('rib_stump', 'bones_big'), [7, 7]), stands('riblet', 'bones_big', 8, 6, 1, 2), flat('rib_fallen', [6, 7]),
      ],
      put: [['dig_16', 7, 3]],
      foes: [['frost_wisp', 5, 5]],
    },

    // Four islands of snow in a ring of ice, and a crack that leaves two ways through.
    F1: {
      map: [
        '##KEEEEK##',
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
        spread(art('crack_tip', 'floor_crack2'), [5, 1], [5, 4]), spread(art('crack_foot', 'floor_crack'), [5, 3], [4, 6]),
        spread(art('crack_ne', 'floor_crack2'), [4, 7]), spread(art('crack_sw', 'floor_crack'), [5, 7]),
        spread(art('snow_mark', 'pebbles'), [2, 2], [7, 2], [7, 5], [2, 5]),
      ],
      put: [['toy_slide', 3, 5]],
    },

    // The roof is a hill; the way in is where the light comes out.
    G1: {
      map: [
        '####YY####',
        '#Y*****Y##',
        '#********#',
        '#*QQQ_QQQ#',
        '#*QtbtnvQ#',
        'o*QtutttQ#',
        '***WG_GWW#',
        '**o*****BY',
        '#YzB___Y##',
      ],
      legend: {
        t: 'wood_floor',
        b: { g: 'wood_floor', o: 'bed', t: 1 },
        n: { g: 'wood_floor', o: 'bookshelf' },
        v: { g: 'wood_floor', o: 'fireplace' },
        u: { g: 'wood_floor', o: 'rug_round' },
        W: 'wall_log', G: 'window_wood',
      },
      stamps: [
        spread('chimney', [7, 3]),
        // The roof has only fallen in over the middle: what lies beside the bed is seen from inside.
        over('roof_snow', [3, 4], [3, 5]),
        over(art('skylight', 'window_wood'), [5, 3]), over(art('dug_door', 'door_tile'), [5, 6]),
        over(art('drift_bank', 'snow_drift'), [3, 6], [4, 6], [6, 6], [7, 6], [8, 6]),
        over('smoke_thin', [7, 2]),
      ],
      put: [['keep_13', 3, 4]],
      foes: [['frost_wisp', 6, 2], ['frost_wisp', 8, 2]],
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
        gateway('d04', 3, 1),
        (p) => { if (has('shade')) each(3, 4, (i, j) => p.object(4 + i, 5 + j, 'shade')); },
        // The upper storey is narrower, and the picture cuts it off.
        (p) => {
          each(3, 2, (i, j) => p.object(4 + i, j, 'd04_wall'));
          p.object(3, 1, 'ice_pillar');
          p.object(7, 1, 'ice_pillar');
        },
        over('lit_slit', [4, 0], [6, 0], [5, 1], [3, 2], [7, 2]),
        bent('dead', 2, 1, true), bent('dead', 8, 1), bent('dead', 8, 6), bent('dead', 2, 8, true),
      ],
      put: [
        ['d04_rift_1', 1, 6], ['d04_rift_2', 1, 3],
        ['d04_scar_1', 6, 6], ['d04_scar_2', 3, 7], ['d04_scar_3', 2, 5],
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
      stamps: [cave('cave_08', 4, 1), spread('floor_crack2', [4, 4]), spread('floor_crack', [5, 5])],
      put: [['nook_36', 4, 3]],
      foes: [['frost_wisp', 7, 5]],
    },

    // The end of the land, seen from on top.
    J1: {
      legend: { V: { g: art('sky', 'icecave_floor'), o: null, t: 4 } },
      map: [
        'SSSSSSSSSS',
        'SSSSSSS**S',
        'S**SSS***S',
        'S********S',
        'S***##***S',
        'V###VV***V',
        'V###VV***V',
        'VVVVVV***V',
        'VVVVVV***V',
      ],
      stamps: [
        (p) => { if (has('vista_00')) each(10, 4, (i, j) => { if (i < 6 || i > 8) p.ground(i, 5 + j, `vista_${i}${j}`); }); },
        spread(art('sky_cloud', 'snow_drift'), [1, 0], [4, 1], [9, 2], [5, 2], [0, 4]),
      ],
      put: [['frag_14', 1, 2]],
      foes: [['frost_wisp', 4, 3], ['frost_wisp', 6, 3]],
    },

    // Sheep are out, a heart is in, and a block sits in the only gap.
    D2: {
      map: [
        '###YY***##',
        '#Y#YY***Y#',
        '#**XXX**z#',
        '#*XyoyX***',
        '#*Xo**u***',
        '#*XyoyX***',
        '#**X:X**Y#',
        '#Y*****Y##',
        '###YY#####',
      ],
      legend: { X: 'stone_wall', y: 'hay_bale', u: { g: 'snow', o: 'stone_wall' }, ':': {} },
      stamps: [over('snow_drift', [4, 2], [6, 3], [2, 5])],
      put: [['frag_05', 4, 4], ['nook_05', 4, 6]],
      foes: [['frost_wisp', 7, 5], ['frost_wisp', 7, 2]],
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
        'YY#Y#****#',
        '##Y##****E',
        '#YY#YY___E',
      ],
      stamps: [
        track([2, 4, 'h'], [3, 4, 'h'], [4, 4, 'h'], [5, 4, 'h'], [6, 4, 'h'], [7, 4, 'sw'], [7, 6, 'v'], [7, 7, 'v']),
        stands('sledge_over', 'cart', 7, 1, 2, 2),
        bent('pine', 5, 6),
      ],
      foes: [['frost_wisp', 4, 3], ['frost_wisp', 7, 4], ['frost_wisp', 7, 6]],
    },

    // The long dark thing under the ice is not a shadow of anything above it.
    F2: {
      map: [
        '##iiiE#Y##',
        '#EiiiiEYY#',
        'E}}}}}}E##',
        'E}}}}}}KE#',
        '#iiiiii**#',
        '#i~i~ii***',
        '#iiiiii***',
        '#iiiiii***',
        '##***z#YY#',
      ],
      stamps: [
        flat('ice_hole', [2, 5], [4, 5]), flat('saw_h', [3, 5], [5, 5], [6, 5]), flat('saw_v', [4, 4]),
        lies('undership', 2, 6, 5, 2),
        (p) => { p.object(7, 4, art('sledge_00', 'cart')); p.object(8, 4, art('sledge_10', 'ice_shard')); },
        spread(art('ice_saw', 'ice_shard'), [6, 4]),
      ],
      put: [['fishing_8', 2, 5], ['legend_north', 4, 6]],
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
      stamps: [bent('dead', 6, 5)],
      put: [['dig_15', 3, 6]],
      foes: [['dusk_bat', 6, 6], ['dusk_bat', 7, 3], ['frost_wisp', 2, 3]],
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
        (p) => { if (!has('towershade_00')) each(3, 7, (i, j) => p.ground(4 + i - (j > 1 ? 1 : 0), j, 'icecave_floor')); },
        lies('towershade', 2, 0, 5, 8, ['00', '10']),
        spread('fallen_log', [7, 4], [8, 4]),
        bent('dead', 1, 2), bent('dead', 7, 2), bent('dead', 5, 8),
      ],
      put: [
        ['d04_rift_3', 3, 3], ['d04_rift_4', 3, 5], ['d04_rift_5', 3, 6],
        ['d04_scar_4', 5, 1], ['d04_scar_5', 4, 3], ['d04_scar_6', 5, 4], ['d04_scar_7', 4, 5],
      ],
    },

    // Four ways meet where three stones keep the wind off a fire.
    I2: {
      map: [
        '###***Y###',
        '#Y****#YY#',
        '#*******##',
        '#*******z#',
        '#***::***h',
        '****:::ghh',
        '******g*hh',
        '**o*****##',
        '##YY#***##',
      ],
      legend: { ':': art('thaw', 'farm'), g: { g: 'snow', o: 'pebbles' } },
      stamps: [
        stands('menhira', 'cliff_snow', 2, 4, 1, 2), stands('menhirb', 'cliff_snow', 3, 2, 1, 2), stands('menhirc', 'cliff_snow', 5, 1, 1, 2),
        over('ribbon_00', [3, 4], [6, 1]), over('ribbon_10', [4, 4], [7, 1]),
        spread('fallen_log', [4, 6]), spread('cauldron', [6, 4]),
      ],
      put: [['rest_4', 5, 4]],
    },

    // The caps grow brighter towards the mouth. One of the lights is not a cap.
    E3: {
      map: [
        '##EEEE***#',
        '**EEEE***#',
        '**EEEE#__#',
        '**KE.EK**#',
        '#*m*.*m***',
        '##*m**m***',
        '#Y*****m**',
        '#YB*m**YB#',
        '###YY#####',
      ],
      legend: { m: { g: 'snow', o: 'mushroom_glow' } },
      stamps: [cave('cave_07', 4, 3)],
      foes: [['frost_wisp', 3, 6]],
    },

    // On the planks only one of them can reach you at a time.
    F3: {
      map: [
        '##***KK###',
        '#****~~#Y#',
        '#Y**~~~s*#',
        '##**~~***#',
        '***z~~z***',
        '+++PHLR+++',
        '***z~~z***',
        '#B*o~~~oB#',
        '####KKK###',
      ],
      legend: {
        K: { g: 'water', o: 'ice_shard' },
        P: { g: 'snow_path', o: 'bridge' }, R: { g: 'snow_path', o: 'bridge' },
        L: { g: 'water', o: art('bridge_worn', 'bridge'), t: 0 },
        s: {},
      },
      stamps: [(p) => { p.object(7, 2, art('sledge_00', 'cart')); p.object(8, 2, art('sledge_10', 'crate')); }],
      add: [['pickup', 'purse', 8, 3, { item: 'crowns:10' }]],
      foes: [['frost_wisp', 2, 3], ['frost_wisp', 7, 6]],
    },

    // Windows on one side of the street, the harvest of the tarn on the other.
    G3: {
      map: [
        '.....Y....',
        '.....Y....',
        '.....#....',
        '.....W....',
        '++++++++++',
        '++++++++++',
        '++++*++c++',
        '#+++EyEEy#',
        'Y+++yEEyEB',
      ],
      legend: { c: 'cart', y: 'hay_bale', W: 'woodpile' },
      stamps: [house(0, 0, 5, 4, 'shop', { sign: 'shop' }), house(6, 0, 4, 4, 'house1')],
      put: [['sign_frostwick', 4, 6], ['poi_frostwick', 5, 5], ['npc_19', 5, 5], ['npc_21', 6, 6]],
    },

    // The only bare earth in the north is round this fire.
    H3: {
      map: [
        '#Y......Y#',
        '#Y......Y#',
        '##......##',
        '#*......*#',
        '++++::++++',
        '+++::::+++',
        '+++::::+++',
        'QQ*+::+*QQ',
        'QQ##+++#QQ',
      ],
      legend: { ':': art('thaw', 'farm') },
      stamps: [
        house(2, 0, 6, 4, 'inn', { sign: 'inn' }),
        spread('woodpile', [8, 3]), spread('lantern_post', [1, 3]), spread('bench', [3, 5], [7, 5]),
        spread(art('snow_dog', 'snowman'), [3, 6]), spread('chimney', [1, 7], [8, 7]),
        (p) => each(2, 1, (i) => p.object(4 + i, 5, art(`bonfire_${i}0`, 'woodpile'))),
        over('smoke_00', [4, 4]), over('smoke_10', [5, 4]),
      ],
      put: [['ws:frostwick', 7, 6], ['rest_1', 4, 6], ['npc_18', 2, 5], ['npc_20', 2, 7]],
      add: [['rest', 'fire_b', 5, 6]],
    },

    // It came down the hill faster than its driver liked.
    I3: {
      map: [
        '#YY##***##',
        '#Y##I***Y#',
        'Y****j**##',
        '#*****I*xx',
        '++++*****x',
        '+++++****x',
        '+++***z*xx',
        '#Y*z***#xx',
        '####YY####',
      ],
      stamps: [
        track([6, 0, 'v'], [6, 1, 'v'], [6, 2, 'nw'], [5, 3, 'h'], [4, 3, 'h']),
        stands('sledge_over', 'cart', 2, 2, 2, 2), flat('rope_cut', [4, 4]),
      ],
      // (The far mark is on the next screen: once, the picture looks across at it.)
      add: [['mark', 'blink', 8, 4], ['trigger', 'look', 6, 3, { script: 'look_across_i3', once: 'seen.look_across_i3' }, 3, 3]],
      put: [['dig_14', 3, 2]],
      foes: [['frost_wisp', 6, 5]],
    },

    // Behind the water there is a way; beyond it the fog begins.
    G4: {
      map: [
        '#***lIE###',
        '#***biEE##',
        '###*biE###',
        '#***h*E###',
        '#***hh***#',
        '#o**bi***#',
        '#***fk***#',
        '#Y*~~E***#',
        '####KE___#',
      ],
      legend: {
        l: art('falls_lip', 'waterfall_top'), b: art('falls_body', 'waterfall_top'), f: art('falls_foot', 'waterfall_bottom'),
        I: art('falls_ice_lip', 'icecave_wall'), i: art('falls_ice', 'icecave_wall'), k: art('falls_ice_foot', 'icecave_wall'),
        h: art('hollow', 'cave_floor'), K: { g: 'water', o: 'ice_shard' },
      },
      stamps: [
        over(art('falls_veil', 'waterfall_top'), [4, 3]), over('falls_veil', [4, 4]),
        flat('rope_line', [3, 4]), flat('mist', [6, 6], [8, 6]),
      ],
      put: [['dig_13', 5, 3], ['gate_gale_g4', 6, 4, { w: 3, h: 2 }]],
      foes: [['frost_wisp', 2, 5]],
    },

    // One track between two walls, and what crosses from wall to wall.
    H4: {
      map: [
        '####+++###',
        '###G+++G##',
        '###*+++*##',
        '####+++*##',
        '#k*+++++++',
        '#***+z++++',
        '####+++*++',
        '###G+++G##',
        '####+++###',
      ],
      plain: true,
      stamps: [track([5, 0, 'v'], [5, 1, 'v'], [5, 2, 'v'], [5, 3, 'nw'], [4, 3, 'se'], [4, 4, 'v'], [4, 5, 'v'], [4, 6, 'ne'], [5, 6, 'sw'], [5, 7, 'v'], [5, 8, 'v'])],
      foes: [['frost_wisp', 3, 5], ['frost_wisp', 7, 3], ['field_beetle', 4, 6]],
    },
  },
});
