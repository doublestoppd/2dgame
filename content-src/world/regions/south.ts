// Region 1: Willowbrook and the south.
//
// Soft and lived in: hedges, picket fences, willows by the river, then sand
// and surf. The river runs from the cove past the village to the sea; the
// coast is one long beach walked from west to east.
//
// The big things (ship, lighthouse, cottage, landslide ...) are pictures from
// src/platform/art/south.ts. While that file is not part of the game, every
// picture has a plainer stand-in of ordinary tiles on the same cells.

import { thing } from '../../lib/things';
import { TILE_IDS } from '../../../src/core/tileset';
import { defineRegion } from '../compose';
import { EVENING, person } from '../people';
import { boat, dock, houses, spread, waterfall, well, type Pen, type Stamp } from '../stamps';

/** Before the hero has the wand: the village as it is on any morning. */
const MORNING = 'op.on,!has_wand';
const BRAMS_WATCH = 'relics=3|relics=7';

const DRAWN = TILE_IDS.has('wreck_00');
const house = houses('willowbrook');

/**
 * A large picture, laid down by a mask of one character per tile:
 * # solid   o walked on   ^ drawn over whoever is there (the ground below stays as it is)
 * ~ over water, which stays deep   . nothing.
 * `plain` draws the stand-in: a stamp, or one tile for every solid cell.
 */
const pic = (id: string, x: number, y: number, mask: readonly string[], plain?: string | Stamp): Stamp => (p) => {
  if (!DRAWN && typeof plain === 'function') return plain(p);
  mask.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    const [cx, cy, tile] = [x + i, y + j, `${id}_${i}${j}`];
    if (!DRAWN) {
      if (c === '#' && typeof plain === 'string') p.object(cx, cy, plain);
      return;
    }
    if (c === '^') return p.over(cx, cy, tile);
    p.object(cx, cy, tile);
    if (c !== '#') p.terrain(cx, cy, c === 'o' ? 0 : 2);
  }));
};
/** One drawn tile, or an ordinary one in its place (null: nothing). */
const one = (tile: string, plain: string | null, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  const t = DRAWN ? tile : plain;
  if (t !== null) spread(t, ...at)(p);
};
/** A tile on the top layer, whatever it is: a sign on a roof, a gull on a post. */
const over = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => {
  for (const [x, y] of at) p.over(x, y, tile);
};
/** The same, only when it is drawn. */
const overDrawn = (tile: string, ...at: readonly (readonly [number, number])[]): Stamp => (p) => { if (DRAWN) over(tile, ...at)(p); };
const all = (...stamps: readonly Stamp[]): Stamp => (p: Pen) => stamps.forEach((s) => s(p));

/** A willow, three wide: crown and trunk close two rows, the third is a curtain of boughs to walk through. */
const willow = (x: number, y: number): Stamp => pic('willowtree', x, y, ['###', '###', '^^^'], all(
  spread('swamp_tree', [x, y], [x + 1, y], [x + 2, y], [x, y + 1], [x + 1, y + 1], [x + 2, y + 1]), over('tall_reeds', [x, y + 2], [x + 1, y + 2], [x + 2, y + 2]),
));
const willowlet = (x: number, y: number): Stamp => pic('willowlet', x, y, ['##', '^^'], all(spread('swamp_tree', [x, y], [x + 1, y]), over('tall_reeds', [x, y + 1], [x + 1, y + 1])));

/** The lighthouse, dark. Its lamp room stands before the cliff and over it; whoever walks behind the shaft is hidden. */
const lighthouse = (x: number, y: number): Stamp => pic('lighthouse', x, y, ['^^^^', '^^^^', '^^^^', '.##.', '####', '####'], (p) => {
  for (const i of [1, 2]) {
    p.over(x + i, y, 'roof_red');
    p.over(x + i, y + 1, 'window_stone');
    p.over(x + i, y + 2, 'wall_stone');
    p.object(x + i, y + 3, 'wall_stone');
  }
  for (let i = 0; i < 4; i++) for (const j of [4, 5]) p.object(x + i, y + j, 'wall_stone');
});

/** Rocks in the surf where two screens of the beach meet: half of a picture at the right edge of one, half at the left edge of the next. */
const reef = (id: string, side: 'w' | 'e', y = 6, h = 2): Stamp => (p) => {
  for (let j = 0; j < h; j++) p.object(side === 'w' ? 9 : 0, y + j, DRAWN ? `${id}_${side === 'w' ? 0 : 1}${j}` : 'rock');
};
/** The swell at the rim of the sea, on row 8; it runs through from screen to screen (`column`: A is 0). */
const swell = (column: number, ...at: readonly number[]): Stamp => (p) => {
  if (DRAWN) for (const x of at) p.object(x, 8, `swell_${(column * 10 + x) % 4}0`);
};

const MUD = DRAWN ? 'quagmire' : 'poison';

export default defineRegion({
  region: 1,
  base: 'grass',
  legend: {
    '#': DRAWN ? 'cliff_bluff' : 'cliff',
    Q: 'cliff_sand',
    K: 'cliff_dark',
    // Rocks and stakes that stand in the water.
    0: { g: 'water', o: 'rock' },
    8: { g: 'water', o: 'boulder' },
    9: { g: 'water', o: 'moss_rock' },
    '|': { g: 'water', o: 'dock_post' },
    '&': { g: 'water', o: 'tall_reeds' },
    $: { g: 'water', o: 'tall_reeds', t: 1 }, // a bed of reeds too thick to swim through
    '%': { g: 'water', t: 1 }, // the open sea at the rim of the map: nobody swims out
    c: { g: 'shallows', o: 'cattail' },
    q: { g: 'water', o: 'lilypad' },
    B: { g: 'farm', o: DRAWN ? 'beans' : 'crop_ripe', t: DRAWN ? 1 : 0 },
    y: { o: 'fern' },
  },
  screens: {
    // A wooden fish over a door. The lane north is the one plain way out.
    H9: {
      map: [
        '.....b:::T',
        '.....b:::b',
        '......:::b',
        '......:::b',
        '::::::::::',
        ':===::::::',
        ':===:..:::',
        'b===..:::b',
        'TbTbbT:::T',
      ],
      stamps: [
        house(0, 0, 5, 4, 'tackle', { roof: 'roof_blue', sign: 'shop', chimney: false }),
        pic('bigfish', 1, 0, ['^^^', '^^^'], over('mounted_fish', [2, 1])),
        spread('lantern_post', [3, 7]),
        spread('bench', [4, 7]),
      ],
      put: [
        ['ws:willowbrook', 2, 6], ['sign_willowbrook', 5, 3], ['poi_willowbrook', 3, 5],
        ['npc_2', 5, 4], ['npc_4', 5, 7], ['dig_01', 5, 2],
        ['gate_brush_h9e', 9, 4, { h: 3 }], ['gate_brush_h9w', 0, 4, { h: 3 }],
      ],
      // The first morning: the lane is full of sheep, and Wat is counting them (src/game/critters.ts, morning.ts).
      add: [
        ['npc', 'wat', 7, 3, { name: 'Wat', look: 'wat', script: 'opening_wat', facing: 'up', counts: true, cond: MORNING }],
        ...([[7, 0], [6, 1], [7, 1], [8, 1], [6, 2], [7, 2], [8, 2]] as const).map(([x, y], i) => ['critter', `sheep_${i + 1}`, x, y, { kind: 'sheep', cond: MORNING }] as const),
      ],
    },

    // The hill took the road. One dark block holds up all the rest.
    E10: {
      map: [
        '.::#######',
        'T::#######',
        'b::##..###',
        'T::......b',
        'b::......T',
        'T::.....::',
        'b.::::::::',
        'T.,.....::',
        'TTbTbTbTbT',
      ],
      stamps: [
        (p) => { for (const y of [0, 1, 2, 3, 4, 5, 6, 7, 8]) p.ground(0, y, 'marsh'); p.ground(1, 6, 'marsh'); p.ground(1, 7, 'marsh'); p.ground(1, 8, 'marsh'); }, // the last of the marsh
        pic('landslide', 2, 0, ['.^##^.', '.^##^.', '^###^^', '^#####', '^#####', '######', 'ooooo^', '#####^', '######'], all(
          spread('boulder', [4, 2], [5, 2], [4, 3], [5, 3], [4, 4], [5, 4], [3, 5], [4, 5], [5, 5], [3, 7], [4, 7], [5, 7], [4, 8], [5, 8]),
          spread('rock', [3, 3], [3, 4], [6, 3], [2, 5], [6, 5], [2, 7], [6, 7]), spread('cart', [6, 4]), spread('floor_rubble', [3, 6], [5, 6]),
        )),
      ],
      put: [['gate_rubble_willowbrook_w', 4, 6]],
      foes: [['field_beetle', 7, 7], ['sheaf_crow', 2, 4]],
    },

    // Ducks' water, a jetty just long enough for one, and a wheel that has stopped.
    F10: {
      map: [
        '...bS%.b.b',
        '#..~~~%...',
        '#..~~~%..b',
        'b.::~~~..b',
        'b.:c~~~:::',
        ':::::HH:::',
        ':::::HH:::',
        '::::y~~y.b',
        'T:::#%%###',
      ],
      stamps: [
        pic('watermill', 6, 0, ['####', '####', '####'], all(house(7, 0, 3, 3, '', { roof: 'roof_thatch', wall: 'wall_stone', window: 'window_stone', chimney: false }), spread('wall_gear', [6, 1]), spread('boulder', [6, 0], [6, 2]))),
        dock(3, 3, 2, 1),
        one('culvert_00', 'boulder', [5, 0]),
        spread('reeds', [3, 4]),
        spread('bench', [1, 4]),
        spread('flower_white', [8, 3]),
      ],
      put: [['fishing_2', 5, 3]],
      add: [['critter', 'drake', 4, 1, { kind: 'mallard' }], ['critter', 'duck', 3, 2, { kind: 'mallard_hen' }]],
    },

    // The elder's thatch, the shop beside it, and hens: one of them is out.
    G10: {
      map: [
        '....b....T',
        '.........b',
        '.........b',
        '.........b',
        '::::::::::',
        '::::::::::',
        '..fff:::::',
        'bfeef:::.b',
        '#feef:::bT',
      ],
      stamps: [
        house(0, 0, 4, 4, 'elder', { roof: 'roof_thatch', flowers: true }),
        house(5, 0, 4, 4, 'store', { sign: 'shop', wall: 'wall_stone', window: 'window_stone', roof: 'roof_leaf' }),
        spread('awning_red', [6, 2], [8, 2]),
        spread('flower_bed', [4, 1], [4, 2], [4, 3]),
        spread('market_crate_fruit', [5, 4]),
        one('rail_down', null, [1, 6]),
        spread('trough', [2, 8]),
        one('coop', 'hay_bale', [3, 8]),
      ],
      put: [['npc_3', 4, 4], ['gate_brush_g10w', 0, 4, { h: 3 }]],
      // The first morning: Hazel's cart got as far as the hedge.
      add: [
        ['patch', 'cart_1', 1, 5, { cond: MORNING, terrain: 1, tile: 'cart_turnips_00' }], ['patch', 'cart_2', 2, 5, { cond: MORNING, terrain: 1, tile: 'cart_turnips_10' }],
        ['critter', 'cart', 1, 5, { kind: 'spot', script: 'opening_cart', cond: MORNING }, 2, 1],
        // One pecks in the run, one sits on the coop, and one has got as far as the fence.
        ['critter', 'hen', 2, 7, { kind: 'hen' }], ['critter', 'roost', 3, 7, { kind: 'hen_perch' }], ['critter', 'fencehen', 3, 5, { kind: 'hen_perch' }],
      ],
    },

    // Your door, your well. Everything leads from here.
    H10: {
      map: [
        'b.....:::T',
        'T.....:::b',
        'b.....:::T',
        'b.....:::b',
        '.::::===::',
        ':::::===::',
        '.:::.....:',
        'b::eee....',
        ':::ffffffT',
      ],
      stamps: [
        all(house(1, 0, 5, 4, 'home', { doorAt: 3, flowers: !DRAWN }), pic('cottage', 1, 0, ['#####', '#####', '#####', '###.#'], () => {})),
        well(6, 5),
        spread('dock_post', [6, 7], [9, 7]),
        spread('laundry_line', [7, 7], [8, 7]),
        spread('crop_young', [3, 7], [4, 7]),
        spread('pumpkin', [5, 7]),
        one('kennel', 'fence', [9, 2]),
      ],
    },

    // A man on the bridge, and something long under it.
    I10: {
      map: [
        'TSTb980TST',
        'S..c~~~c.b',
        'b.,~~~~~.S',
        'T..w~~~w,b',
        ':::HHHHH::',
        ':::HHHHH::',
        ':::HHHHH::',
        'b,.w~~~c.b',
        'TSb%%%bTbT',
      ],
      legend: { H: { g: 'water', o: 'bridge' } },
      stamps: [
        spread('lantern_post', [2, 3], [8, 7]),
        spread('flower_white', [1, 2], [8, 2]),
        spread('flower_blue', [2, 7]),
        spread('reeds', [3, 2]),
        pic('weir', 3, 8, ['###'], 'dock_post'),
      ],
      put: [['old_man', 6, 5], ['opening_road', 5, 5], ['legend_common', 5, 4], ['ball_bank', 0, 0, { w: 10, h: 9 }]],
    },

    // The fishing cove. The whole opening plays here: keep the shore bare.
    J10: {
      map: [
        '::r~~~~~~~',
        'b:.~~~~~~$',
        'S:...~~..9',
        'b:.sw~~~~$',
        '::.ssw~~ss',
        ':::sssssss',
        '::.......r',
        'b........b',
        'TbrbbrbbrT', // (Low things only, here and in the row above: a crown would hide whoever fights behind it.)
      ],
      stamps: [
        spread('tree', [8, 2]),
        spread('cattail', [4, 3]),
        spread('stool', [2, 1]),
        spread('flower_white', [7, 7], [1, 7]),
        spread('flower_blue', [2, 2]),
        spread('grass_tuft', [3, 7], [8, 6], [2, 6]),
        spread('pebbles', [5, 6]),
        spread('shells', [6, 5]),
      ],
      put: [
        ['fishing_breach', 3, 1], ['intro_fish', 3, 2], ['intro_oswin', 2, 5], ['intro_vaelkor', 5, 5], ['intro_portal', 5, 6],
        ['to_veil', 6, 6], ['from_veil', 6, 7], ['poi_breach', 6, 6],
        ['breach_scar_1', 6, 6],
        ['frag_02', 7, 2],
        ['evening_shore', 0, 0, { w: 10, h: 9 }], ['ball_shore', 0, 0, { w: 10, h: 9 }],
        ['gate_brush_j10n', 0, 0, { w: 2 }], ['gate_brush_j10e', 9, 4, { h: 2 }],
      ],
      // The first fight: thorns out of the breach close every way out of the cove until it is won.
      add: [
        ...([[0, 4], [0, 5], [0, 6], [0, 0], [1, 0], [9, 4], [9, 5]] as const).map(([x, y], i) => ['critter', `thorn_${i + 1}`, x, y, { kind: 'thorn', cond: 'op.on,has_wand,!op.fought' }] as const),
        // From the first stone on the village keeps watch here, and one sees where they walk. Now and then it is Bram's turn.
        ...([[2, 5], [3, 5], [2, 4]] as const).map(([x, y], i) => ['mark', `worn_${i + 1}`, x, y, { tile: 'path_worn', cond: 'restored.d01' }] as const),
        ['npc', 'bram', 2, 6, person('npc_1', { pose: 'sit', facing: 'right', cond: BRAMS_WATCH })],
        // The last evening. (Where they are when the talk is over: Slate has carried his crate up to the light by then, and Jo has moved away from the dog.)
        ['rest', 'fire', 3, 6, { cond: EVENING }],
        ['npc', 'maren', 2, 6, person('wb_elder.maren', { pose: 'sit', facing: 'right', cond: EVENING })],
        ['npc', 'jo', 3, 3, person('npc_10', { facing: 'up', cond: EVENING })],
        ['npc', 'nell', 3, 7, person('wb_home.nell', { facing: 'up', cond: EVENING })],
        ['npc', 'dagny', 4, 7, person('em_forge.valka', { facing: 'left', cond: EVENING })],
        ['mark', 'crate', 5, 7, { tile: 'ore_crate', cond: EVENING }],
        ['npc', 'slate', 5, 7, person('npc_15', { pose: 'sit', facing: 'right', cond: EVENING })],
      ],
      things: [
        // (Not on the very last evening: Finn and the dog stand just there.)
        [2, 6, thing('j10_stool', 'watch_stool', '', { cond: 'restored.d01,!veil.stabilised|ending_seen' })],
        [8, 6, thing('j10_cowbell', 'cowbell_post', '', { cond: 'restored.d01' })],
        // Somebody comes out at night for water.
        [4, 5, thing('j10_rings', 'bucket_rings', 'Rings in the mud. Somebody set a bucket down here, a lot of times.', { cond: 'relics>=2' })],
        [5, 5, thing('j10_prints', 'wet_prints_v', "Bare feet, long and thin. They're still wet.", { cond: 'relics>=2' })],
        [3, 7, thing('j10_baskets', 'basketrow', '', { cond: 'ending_seen' })],
      ],
    },


    // Flat stones, flat water, and a tin hat to throw at.
    K10: {
      map: [
        'bb$ZZ0zZ9$',
        'T~~~~~~~~$',
        'b~~~~~~~~8',
        'Tsww~~~~w0',
        'ssddwwwss:',
        'ssssssss::',
        'b.ss,..:::',
        'T.ss..bb!T',
        'bT.s.bT!TT',
      ],
      plain: true,
      legend: { Z: { g: 'water', o: 'lily_mat' }, z: { g: 'water', o: 'lily_mat_flower' } }, // the last of the lilies of the lake
      stamps: [
        one('bramble', 'thorn_bush', [8, 7], [7, 8]),
        one('ringpost', 'dock_post', [4, 2]),
        one('hatpost', 'dock_post', [7, 2]),
        one('flatstones', 'rock', [2, 4]),
        spread('berry_bush', [6, 7]),
        spread('grass_tuft', [0, 5], [5, 6]),
      ],
      put: [['toy_skip', 3, 4]],
      // Stand on the sand by the flat stones, face the water, and throw.
      add: [['critter', 'stones', 2, 3, { kind: 'skip' }, 6, 2]],
    },

    // The bridge that stands up. Grass on this side, ash on that.
    L10: {
      base: 'ash',
      map: [
        'TbTTKKKKKK',
        'TT.bLLKKKK',
        'bT..LLVaKK',
        'T...LLVaaK',
        '::::LLVaaa',
        '::::LLVaaa',
        '::::LLVaaa',
        'bT..LLraDK',
        'TTbTLLKKKK',
      ],
      plain: true,
      legend: {
        '.': { g: 'grass' }, T: { g: 'grass', o: 'tree' }, b: { g: 'grass', o: 'bush' },
        V: { g: 'ash', t: 1 }, // the foot of the planks standing on end: they are drawn by the patches below
      },
      stamps: [
        pic('lavacrack', 4, 0, ['##'], () => {}),
        pic('sparkcable', 2, 3, ['^#^^^'], 'dock_post'),
        ...(DRAWN ? [] : [spread('cliff_dark', [6, 2], [6, 3]), spread('bridge_v', [6, 4], [6, 6])]),
        spread('ash_pile', [8, 3]), spread('cracked_earth', [8, 5]),
      ],
      put: [['gate_barrier_willowbrook_e', 6, 5, { props: { cond: '!bridge_l10' } }]],
      // The coil whose cable runs across, or the crystal that wedges the foot: a bolt at either lets the bridge down for good.
      add: [
        ['conduit', 'coil', 2, 3, { flag: 'bridge_l10', run: '4,0 4,1' }],
        ['patch', 'span', 4, 4, { cond: 'gone.overworld.gate_barrier_willowbrook_e|bridge_l10', terrain: 0, tile: 'bridge_iron', falls: true }, 2, 3],
        ...[2, 3, 4, 5, 6].map((y) => ['patch', `stand_${y}`, 6, y, {
          cond: 'gone.overworld.gate_barrier_willowbrook_e|bridge_l10', terrain: y < 4 ? 1 : 0, tile: y >= 4 ? 'bridge_iron' : DRAWN ? `gallows_0${y - 2}` : 'cliff_dark', ...(DRAWN ? { offTile: `upbridge_0${y - 2}` } : {}),
        }] as const),
      ],
      foes: [['crucible_snail', 7, 3]],
    },

    // A jetty that ends, and lamps that do not.
    E11: {
      map: [
        'SbrRbTffff',
        'BBBj.,.eef',
        'BBB...,eef',
        'BBBJ-..eef',
        'BBBJ-....:',
        'BBBj.:::::',
        'BBB,:::..:',
        'Tbj:::..,b',
        'TTb:::TbTT',
      ],
      legend: {
        B: { g: MUD, t: 4 }, // a bog that swallows whoever steps in
        j: 'cattail',
        J: DRAWN ? { g: MUD, o: 'jetty_end', t: 0 } : 'dock_floor',
      },
      stamps: [
        (p) => { p.ground(0, 0, 'marsh'); p.ground(1, 0, 'marsh'); },
        spread('crop_young', [7, 2], [8, 2]),
        spread('crop_ripe', [7, 1], [8, 1], [7, 3]),
        spread('lantern_post', [3, 2]),
        spread('mud_puddle', [4, 1], [3, 6]),
        // The lamps go on over the bog, one after the other, each deeper than the last.
        one('lamp_sunk', 'lantern_post', [1, 2]),
        one('lamp_sunk2', 'lantern_post', [1, 5]),
        one('post_sunk', 'dock_post', [2, 1], [0, 3], [2, 6]),
      ],
      put: [['dig_04', 8, 3]],
      add: [['patch', 'unseen', 0, 3, { cond: 'is:revealed', terrain: 0, tile: 'bridge' }, 3, 2]],
      foes: [['bucket_crab', 6, 1], ['bucket_crab', 7, 6]],
    },

    // The mill race comes over the cliff and runs into the dark.
    F11: {
      map: [
        'T:..######',
        'b:..######',
        'T::.######',
        'b.:.9###.9',
        '.::.9ww~.b',
        ':::.yww.::',
        '::::.y::::',
        'T,.:::::::',
        'bTTbSTTbTb',
      ],
      legend: { 9: 'moss_rock' },
      stamps: [
        waterfall(5, 0, 4, 2),
        (p) => {
          for (const y of [4, 5]) for (const x of [7, 8]) if (y === 4) p.ground(x, y, 'shallows');
          p.object(7, 4, 'stepping_stone');
          p.object(8, 4, 'stepping_stone');
          p.object(8, 3, 'cave_entrance');
          p.put('out_cave_03', 7, 4);
          p.put('poi_cave_03', 7, 3);
        },
        pic('grottomouth', 7, 3, ['oo'], () => {}),
        ...([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([i, j]) => one(`undertow_${i}${j}`, null, [5 + i, 4 + j])),
        spread('fern', [7, 5]),
        spread('toadstools', [3, 2]),
      ],
      put: [['to_cave_03', 7, 3, { w: 2 }]],
      foes: [['meadow_slime', 6, 5], ['bramble_hog', 3, 5]],
    },

    // Greta's yard: beans on poles, a crooked chimney, a pie with one slice gone.
    G11: {
      map: [
        '#bTbb:::bT',
        '#....:::Bf',
        '#....:::Bf',
        'b....::.Bf',
        'f....::...',
        '::::::::::',
        ':..BeB....',
        ':,.BeB...b',
        'fffffffbST',
      ],
      stamps: [
        house(1, 1, 4, 4, 'house1', { roof: 'roof_thatch', flowers: false, chimney: !DRAWN }),
        overDrawn('chimney_bent', [2, 1]),
        overDrawn('pie', [4, 3]),
        (p) => { if (DRAWN) p.terrain(4, 3, 0); }, // one can step up to the pie, as ever; the wall behind it is only drawn
        over('flower_box', [2, 3]),
        spread('sunflower', [7, 7]),
        spread('beehive', [8, 7]),
      ],
      put: [['npc_5', 6, 5], ['gate_brush_g11w', 0, 5, { h: 3 }]],
      // The first morning: this goose belongs to nobody.
      add: [['critter', 'goose', 1, 6, { kind: 'goose', cond: MORNING }], ['critter', 'hen_1', 4, 7, { kind: 'hen' }], ['critter', 'hen_2', 4, 6, { kind: 'hen_white' }],
        // Greta's hens get higher up with every week, and then the goose is back. (It is Bram's, and in the end he has it.)
        ['critter', 'hen_roof', 3, 1, { kind: 'hen_perch', cond: 'relics>=3' }], ['critter', 'goose_back', 2, 6, { kind: 'goose', cond: 'relics>=6,!ending_seen' }]],
    },

    // A boat with no keel, and a crate nobody has fetched.
    H11: {
      map: [
        ':::......T',
        'b::......S',
        'b::......b',
        'b::......S',
        '.:::::::s9',
        ':::...--~~',
        '.::...s~~~',
        'b.::::s~~~',
        'Tb:::bbrbb',
      ],
      stamps: [
        house(3, 0, 6, 4, 'boatshop', { roof: 'roof_blue' }),
        spread('woodpile', [7, 4]),
        spread('crate', [8, 4]),
        pic('mooredcrate', 7, 6, ['#~', '~o'], all(spread('dock_post', [7, 6]), dock(8, 7, 1, 1))),
      ],
      put: [['npc_1', 6, 6, { props: { cond: '!relics=3,!relics=7' } }], ['pickup_crate_h11', 8, 7], ['gate_brush_h11s', 2, 8, { w: 3 }]],
      // The boat for Corwin's brother: ribs, planks, paint, and then he is out on the river in it.
      things: [
        [3, 5, thing('h11_ribs', 'boatframe', '', { cond: '!quest:q_wb_boat=done' })],
        [3, 5, thing('h11_planked', 'boatplanked', '', { cond: 'quest:q_wb_boat=done,!relics>=3' })],
        [3, 5, thing('h11_painted', 'boatpainted', '', { cond: 'quest:q_wb_boat=done,relics>=3,!relics>=4' })],
        [7, 5, thing('h11_out', 'boatout', '', { cond: 'quest:q_wb_boat=done,relics>=4' })],
      ],
      // The first morning: Bram's sail, wet, right across the lane.
      add: [
        ...[0, 1, 2].map((i) => ['patch', `sail_${i + 1}`, 2 + i, 7, { cond: MORNING, terrain: 1, tile: `washing_${i}0` }] as const),
        ['critter', 'sail', 2, 7, { kind: 'spot', script: 'opening_washing', cond: MORNING }, 3, 1],
        ['critter', 'goose', 5, 7, { kind: 'goose', cond: 'ending_seen' }],
      ],
    },

    // A chest between two waters.
    I11: {
      map: [
        'TST0$8TSTb',
        'S&~~~~~~0T',
        'r~~~~~~~..',
        'S&~w..~~::',
        '9~~...w~..',
        '~~~&..~~.S',
        '~~~~~~~&bT',
        '~~0~~~~~ST',
        'TS9~~~9bTT',
      ],
      stamps: [
        spread('swamp_tree', [5, 3]),
        over('tall_reeds', [4, 3], [6, 3]),
        spread('flower_white', [5, 5], [8, 2]),
        spread('dead_tree', [2, 3]),
        spread('lilypad', [6, 6], [2, 1]),
      ],
      put: [['chest_18', 4, 4]],
      foes: [['snapper', 6, 5]],
    },


    // One path through two hanging curtains, and something behind a third.
    J11: {
      map: [
        'TbTTbTTSbT',
        'S,...S...b',
        '.,.......T',
        ':::::....b',
        '...S:....:',
        'S..b::::::',
        'b,.b::bb::',
        'T..T:::,bT',
        'TSTbb:::ST',
      ],
      stamps: [willow(2, 1), willow(5, 3), willowlet(6, 1), spread('flower_blue', [2, 6]), spread('flower_white', [1, 7])],
      add: [['pickup', 'behind', 6, 2, { item: 'crowns:20' }]],
      foes: [['meadow_slime', 3, 3], ['meadow_slime', 6, 5], ['clockhead', 4, 6]],
    },

    // Fire on the water, and a boat with a hole in it.
    K11: {
      map: [
        '##.:.#####',
        '##.::#####',
        '#r.::####9',
        'Tss:s..w~%',
        ':sssssw~~%',
        ':sssssw~~%',
        '..sssssw~0',
        'r0www~~~~%',
        '%%%%%%%%%%',
      ],
      plain: true,
      legend: { '.': {} },
      stamps: [
        spread('sand', [5, 3], [6, 3]),
        pic('holedboat', 3, 4, ['###', '###'], boat(3, 4)),
        spread('crate', [5, 3]), spread('barrel', [6, 3]), over('net_over', [5, 3]),
        ...([[1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] as const).map(([i, j]) => one(`firepath_${i}${j}`, null, [7 + i, 3 + j])),
        swell(10, 1, 2, 5, 6, 7, 9), pic('reeff', 3, 8, ['##'], 'rock'), one('reefg_00', 'rock', [8, 8]),
      ],
      put: [['dig_02', 5, 6]],
    },

    // A ship in the sand: one way into the hold.
    E12: {
      base: 'sand',
      plain: true,
      map: [
        'QQb...bQQQ',
        'QQ......QQ',
        'Qd......dQ',
        'Q,........',
        '0w........',
        '%ww.......',
        '%ww......0',
        '0~w......0',
        '%%%%%%%%%%',
      ],
      legend: { ',': 'oasis_grass' },
      stamps: [
        pic('wreck', 3, 1, ['^^^^..', '^^^^..', '^^^^^.', '#####.', '#ooo#^', 'ooooo#', '#oooo#', '......'], all(
          spread('dock_post', [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [3, 5], [7, 5], [8, 6], [3, 7], [8, 7]), over('dock_post', [5, 3], [5, 2]),
        )),
        pic('wreckfront', 3, 7, ['^^^^^^', '######'], 'dock_post'),
        reef('reefa', 'w'), one('reefg_00', 'rock', [0, 4]), one('reefe_10', 'rock', [0, 7]), swell(4, 0, 1, 2, 9),
        spread('driftwood', [8, 2]), spread('shells', [7, 2]),
      ],
      put: [['chest_15', 7, 6]],
      foes: [['bucket_crab', 2, 4], ['bucket_crab', 5, 5], ['meadow_slime', 5, 7]],
    },

    // A tower with no light, on its own headland.
    F12: {
      base: 'sand',
      plain: true,
      map: [
        'QQQQQQQQQQ',
        'QQQQQQQQQQ',
        'Qd......dQ',
        '..........',
        '..........',
        '..........',
        '0ww.....w0',
        '0~~w..w~~0',
        '%%%%%%%%%%',
      ],
      stamps: [
        lighthouse(3, 0), reef('reefa', 'e'), reef('reefb', 'w'), swell(5, 0, 1, 3, 4, 5, 6, 7, 8, 9), one('reefg_00', 'rock', [2, 8]),
        spread('oasis_grass', [1, 3], [9, 3], [8, 2]), spread('sand_ripple', [2, 4], [7, 4]), spread('shells', [8, 5]), spread('driftwood', [1, 5]),
      ],
      put: [['landmark_lighthouse', 2, 5], ['ws:dark_lighthouse', 7, 3]],
      foes: [['sheaf_crow', 2, 2], ['clockhead', 2, 5]],
    },

    // Rocks in the surf, each a little farther out.
    G12: {
      base: 'sand',
      plain: true,
      map: [
        'QQQQQQQQQQ',
        'QQ....QQQQ',
        'Qd.....dQQ',
        '..........',
        '..........',
        '..wwwwww..',
        '0~~~~~~~~0',
        '0~~~~~~~~0',
        '%%%%%%%%%%',
      ],
      stamps: [
        pic('sealrock1', 2, 5, ['##', '##'], 'moss_rock'), pic('sealrock2', 4, 6, ['##', '##'], 'rock'), pic('sealrock3', 7, 7, ['oo'], spread('highland', [7, 7])),
        reef('reefb', 'e'), reef('reefc', 'w'), swell(6, 0, 1, 2, 3, 6, 7, 8, 9), pic('reeff', 4, 8, ['##'], 'rock'),
        spread('driftwood', [3, 4]), spread('shells', [4, 4]), spread('oasis_grass', [5, 1], [4, 1]),
      ],
      put: [['frag_01', 7, 7], ['dig_03', 2, 4]],
      add: [['critter', 'seal', 2, 5, { kind: 'seal' }, 2, 2], ['critter', 'pup', 4, 6, { kind: 'seal_pup' }, 2, 2]],
      foes: [['bucket_crab', 3, 2]],
    },

    // Three boats keel up along the dune. Somebody small could get behind them.
    H12: {
      base: 'sand',
      plain: true,
      map: [
        'QT...QQQQQ',
        'Qb......QQ',
        'Qd......QQ',
        '..........',
        '..........',
        '.....--...',
        '0wwww--ww0',
        '0~~~|-~|~0',
        '%%%%%%%%%%',
      ],
      stamps: [
        (p) => p.object(8, 1, null),
        pic('keelboats', 5, 0, ['^^^^', '^^^^', '####'], all(boat(5, 2), boat(7, 2))),
        spread('market_crate_fish', [4, 5]), spread('fishing_net', [4, 4]),
        reef('reefc', 'e'), reef('reefd', 'w'), swell(7, 0, 2, 3, 4, 5, 6, 7, 8, 9), one('reefg_00', 'rock', [1, 8]),
        spread('oasis_grass', [1, 2]),
        spread('footprints', [3, 3], [4, 3], [5, 3]), // somebody walked here, and the prints stop
      ],
      add: [['pickup', 'unseen', 6, 3, { item: 'crowns:60', hidden: true }], ['critter', 'gull', 2, 4, { kind: 'gull' }], ['critter', 'postgull', 7, 6, { kind: 'gull_post' }]],
      put: [['fishing_1', 6, 7], ['keep_01', 8, 1]],
    },

    // Two beaches, one river.
    I12: {
      base: 'sand',
      map: [
        'QT9~~~9bTQ',
        'Q&~~~~~.dQ',
        'Qd.~~~~w.Q',
        '...~~~~w..',
        '...~~~ww..',
        '..w~..~ww.',
        '0ww~~~~wwr',
        '0w~~~~~~w0',
        '%%%%%%%%%%',
      ],
      stamps: [reef('reefd', 'e'), reef('reefe', 'w', 7, 1), swell(8, 0, 1, 2, 3, 4, 5, 6, 8, 9), one('reefg_00', 'rock', [7, 8]), spread('driftwood', [8, 4]), spread('bush', [8, 2]), spread('shells', [1, 5]), spread('starfish', [7, 6]), spread('oasis_grass', [1, 2], [8, 3])],
      put: [['keep_03', 5, 5]],
      foes: [['bucket_crab', 2, 4], ['field_beetle', 6, 4]],
    },


    // Three shelves, each lower than the last. Something walked here with wet feet.
    J12: {
      base: 'sand',
      plain: true,
      map: [
        'QTbTbdddTQ',
        'QQdwwwdddQ',
        'QQdddddddQ',
        '..RRRRR..Q',
        '........QQ',
        '...RRRRQQQ',
        'r...ww.QQ0',
        '0wwwwww.w0',
        '%%%%%%%%%%',
      ],
      // Wet footprints cross dry sand and stop.
      stamps: [reef('reefe', 'e', 7, 1), one('reefe_00', 'rock', [9, 6]), one('reefg_00', 'rock', [9, 7]),
        pic('sandstep', 1, 3, ['o#####o'], 'boulder'), pic('sandstep2', 2, 5, ['o####'], 'boulder'), swell(9, 0, 1, 4, 5, 6, 7, 8, 9), pic('reeff', 2, 8, ['##'], 'rock'), one('footprints', 'puddle', [2, 4], [3, 4], [4, 4]), one('hermit', 'starfish', [7, 7]), spread('shells', [2, 6]), spread('starfish', [4, 1])],
      put: [['frag_11', 5, 4]],
      foes: [['bucket_crab', 7, 3], ['bucket_crab', 2, 5]],
    },
  },
});
