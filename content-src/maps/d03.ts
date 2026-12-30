// D03 - Forgotten Mines (tier 2, spell: Telekinesis). Two floors, 17 rooms.
//
// FLOOR 1 "Upper Workings" (d03_f1, grid 3 x 4)      FLOOR 2 "Deep Lode" (d03_f2, grid 3 x 4)
//
//   [ Burrow  (miniboss) ]                              .       [ Gateway Lode   ]
//   [Hoist ] [Lamp   ] [Ore   ]                         [Vault] [ (boss, 2 x 2)  ]
//   [Shed  ] [Sorting] [Powder]                         [Stope] [Rest ] [Landing]
//      .     [Adit   ] [Cut   ]                         [Twin ] [Drift] [Span   ]
//
// KEY GRAPH (strictly linear: at any moment exactly one locked door is
// reachable, and the key for it is always found before it, so no door order
// can softlock):
//   K1 Cart Shed (free: push a block onto a plate; the plate latches, so a
//      returning player cannot pull the block away from the far bank with
//      Telekinesis and strand themselves beyond the pit)
//     -> D1 Sorting Floor north -> Lamp Gallery (dark; light 3 torches with
//        Flame to open the way east)
//   K2 Ore Chute (behind the torch door; a shutter fight)
//     -> D2 Lamp Gallery north -> The Burrow: miniboss; its tablet gives Telekinesis
//        -> Hoist Room (safe teaching room, stairs down to floor 2)
//   K3 Span Works (floor 2; pull a heavy block across a pit onto a plate)
//     -> D3 Span Works west -> Crystal Drift (fight) -> Twin Bridges
//   K4 Twin Bridges (one heavy block on an unreachable shelf, two plates,
//        two bridges: one to the key, one to the way on)
//     -> D4 Dark Stope north -> Assay Vault: the gateway key (big chest)
//   Boss door: Miners' Rest north -> Gateway Lode (Crystal Colossus, relic).
// The fourth key can be fetched before or after first visiting the Stope:
// both orders work because D4 is the only door left by then.
//
// SHORTCUTS (permanent flags): `d03.hoist` (bridge in the Hoist Room),
// `d03.gate` (Stope <-> Rest door, switch in the Stope), `d03.shortcut`
// (Adit <-> Flooded Cut door, switch beside the stairs up from the Rest; the
// Cut itself is a strong current that must be frozen with Frost each time).
// Everything else is `t.` state that resets on entry. Both floor-2 arrival
// points (Landing, Rest) and both floor-1 arrival points can reach the exit
// with nothing but the spells the player is guaranteed to hold.
//
// Optional: heart fragment (Landing, yank it over a pit with Telekinesis),
// Ring of Stability (Powder Store on floor 1, needs Telekinesis: come back).

import type { GameMap } from '../../src/core/mapFormat';
import { buildFloor } from '../lib/dungeon';
import { bossEnd } from '../lib/bossend';
import { tablet } from '../lib/tablet';
import { putThing, thing } from '../lib/things';
import { dressDungeon } from '../lib/decor';
import type { MapBuilder } from '../lib/builder';

const CW = 10;
const CH = 9;
/** Interior (col,row) of the room at grid cell (cx,cy) -> map tile. */
const at = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * CW + 1 + c, cy * CH + 1 + r];

function doorText(b: MapBuilder, id: string, text: string): void {
  const e = b.map.entities.find((o) => o.id === id);
  if (!e) throw new Error(`d03: no door ${id}`);
  e.props.text = text;
}

function floor1(): GameMap {
  const b = buildFloor({
    id: 'd03_f1',
    name: 'Forgotten Mines',
    dungeon: 'd03',
    theme: 'd03',
    grid: [3, 4],
    music: 'd03',
    rooms: [
      {
        at: [1, 3],
        name: 'The Adit',
        entry: { side: 's', map: 'overworld', spawn: 'from_d03' },
        doors: { n: 'open', e: 'cond:d03.shortcut' },
        rows: [
          '.S......',
          '........',
          '..,,,,..',
          '..,..,..',
          '..,,,,..',
          '........',
          '........',
        ],
        legend: {
          S: ['thing', thing('thing_d03_notice', 'shiftboard', 'Night shift: double pay.')],
        },
      },
      {
        at: [1, 2],
        name: 'Sorting Floor',
        doors: { w: 'open', e: 'open', n: 'key' },
        rows: [
          '#......#',
          '..oo....',
          '.moo..s.',
          '........',
          '..##....',
          '.f...m..',
          '#......#',
        ],
        legend: {
          m: ['enemy', { kind: 'd03_tunnel_mite' }],
          s: ['enemy', { kind: 'd03_shardling' }],
          f: ['keepsake', { id: 'keep_27', kind: 'lunch_tin' }],
        },
      },
      {
        // The block stands clear of the way in, between two posts, and a puddle lies where he has to stand (a block
        // never goes into one): the only push there is to make sends it up toward the plate.
        at: [0, 2],
        name: 'Cart Shed',
        rows: [
          '..o.....',
          '..o,,P..',
          '..o,....',
          'K.o,....',
          '..o.....',
          '..o.#B#.',
          '..o.._..',
        ],
        legend: {
          P: ['plate', { id: 'shed_plate', flag: 't.shed', latch: true, blockOnly: true }],
          K: ['chest', { id: 'key1', item: 'key' }],
        },
      },
      {
        at: [1, 1],
        name: 'Lamp Gallery',
        dark: true,
        doors: { n: 'key', e: 'cond:t.torch_r1_1' },
        rows: [
          'T......T',
          '..##....',
          '......b.',
          '.M......',
          '..b.##..',
          '........',
          'T......l',
        ],
        legend: {
          // They sleep under the floor until the last flame is lit; the way in and the lamps are his alone.
          b: ['enemy', { kind: 'd03_gloom_bat', cond: 't.torch_r1_1' }],
          M: ['chest', { id: 'map_chest', item: 'map' }],
          // The fourth corner still burns, and lights the sockets of the other three.
          l: ['torch', { id: 'gallery_lit', lit: true, flag: '' }],
        },
      },
      {
        at: [2, 1],
        name: 'Ore Chute',
        doors: { w: 'shutter' },
        rows: [
          '...s....',
          '.oo..oo.',
          '.oo..oo.',
          '....e..K',
          '.oo..oo.',
          '.oo..oo.',
          '....m...',
        ],
        legend: {
          s: ['enemy', { kind: 'd03_shardling' }],
          // A cart in the way, or so it looks, and a keg to blow it open with.
          e: ['enemy', { kind: 'd03_ore_beetle' }],
          m: ['enemy', { kind: 'd03_tunnel_mite' }],
          K: ['chest', { id: 'key2', item: 'key' }],
        },
      },
      {
        at: [0, 0],
        span: [2, 1],
        name: 'The Burrow',
        doors: { s0: 'cond:d03.burrower' },
        rows: [
          '..................',
          '..#...............',
          '..................',
          '........X.........',
          '..................',
          '..#............#..',
          '..................',
        ],
        legend: {
          X: ['boss', { id: 'burrower', boss: 'd03_burrower', flag: 'd03.burrower' }],
        },
      },
      {
        at: [0, 1],
        name: 'Hoist Room',
        rows: [
          '........',
          '........',
          '........',
          '######H#',
          '.Hoo,P.#',
          '..oo....',
          'v.oo....',
        ],
        legend: {
          P: ['plate', { id: 'hoist_plate', flag: 'd03.hoist', latch: true, blockOnly: true }],
          v: ['link', { id: 'down_a', map: 'd03_f2', spawn: 'up_a', tile: 'stairs_down', out: 'e' }],
        },
      },
      {
        at: [2, 2],
        name: 'Powder Store',
        rows: [
          '..m#....',
          '...#..R.',
          '...#....',
          '...H....',
          '...#....',
          '.m.#....',
          '...#....',
        ],
        legend: {
          m: ['enemy', { kind: 'd03_tunnel_mite' }],
          R: ['chest', { id: 'ring_chest', item: 'ring:stability' }],
        },
      },
      {
        at: [2, 3],
        name: 'Flooded Cut',
        rows: [
          '...==...',
          '...==..v',
          '...==...',
          ',,,==,,.',
          '...==.,.',
          '...==.X.',
          '...==...',
        ],
        legend: {
          X: ['switch', { id: 'cut_switch', flag: 'd03.shortcut', once: true }],
          v: ['link', { id: 'down_b', map: 'd03_f2', spawn: 'up_b', tile: 'stairs_down', out: 'w' }],
        },
      },
    ],
  });
  // Cart Shed: the plate lowers a plank over the pit to the key.
  b.ent('patch', ...at(0, 2, 2, 3), { cond: 't.shed', terrain: 0, tile: 'bridge' }, 'shed_bridge');
  // Hoist Room: once the weight is set, the lift bridge stays for good.
  b.ent('patch', ...at(0, 1, 2, 5), { cond: 'd03.hoist', terrain: 0, tile: 'bridge' }, 'hoist_bridge', 2, 1);
  doorText(b, 'r1_3_door_e', "It won't open from this side.");
  doorText(b, 'r1_1_door_e', "It won't open.");
  doorText(b, 'r0_0_door_s0', "It won't open.");
  // (In the place of the fourth stalagmite: straight ahead of the way in, the eastern door. The room is two pictures wide;
  // whoever comes back by the western one is told that it waits.)
  tablet(b, { spell: 'telekinesis', boss: 'burrower', flag: 'd03.burrower', room: [0, 0], at: [14, 1] });
  return dressDungeon(b.done(), 'd03');
}

function floor2(): GameMap {
  const b = buildFloor({
    id: 'd03_f2',
    name: 'Forgotten Mines - Deep Lode',
    dungeon: 'd03',
    theme: 'd03',
    grid: [3, 4],
    music: 'd03',
    rooms: [
      {
        at: [2, 2],
        name: 'Crystal Landing',
        doors: { w: 'open', s: 'open' },
        rows: [
          '.....ooo',
          '.....oFo',
          '.....ooo',
          '........',
          '..,,....',
          '^.,,..C.',
          '........',
        ],
        legend: {
          F: ['pickup', { id: 'fragment', item: 'fragment' }],
          C: ['chest', { id: 'compass_chest', item: 'compass' }],
          '^': ['link', { id: 'up_a', map: 'd03_f1', spawn: 'down_a', tile: 'stairs', out: 'e' }],
        },
      },
      {
        at: [1, 2],
        name: "Miners' Rest",
        doors: { n: 'boss', w: 'cond:d03.gate' },
        rows: [
          'B.......',
          '..S...^.',
          '........',
          '...R....',
          '........',
          '.P,,,,,.',
          '........',
        ],
        legend: {
          B: ['tile', 'bed'],
          // Nine of them, all open. He has eaten everybody's.
          P: ['thing', thing('thing_d03_pails', 'lunch_pails')],
          // Shut in down here since the first night. He goes when the hero goes (scene slate_tag, in Stonehaven).
          S: ['npc', { id: 'mine_slate', name: 'Slate', look: 'cairn_smith', script: 'slate_rest', cond: '!dungeon:d03' }],
          R: ['rest', { id: 'rest' }],
          '^': ['link', { id: 'up_b', map: 'd03_f1', spawn: 'down_b', tile: 'stairs', out: 's' }],
        },
      },
      {
        at: [2, 3],
        name: 'Span Works',
        doors: { w: 'key' },
        rows: [
          '........',
          '...,,,P.',
          '...,....',
          '.#oooooo',
          '##oooooo',
          'K.....H.',
          '........',
        ],
        legend: {
          P: ['plate', { id: 'span_plate', flag: 't.span', latch: true, blockOnly: true }],
          K: ['chest', { id: 'key3', item: 'key' }],
          H: ['block', { id: 'span_block', heavy: true }],
        },
      },
      {
        at: [1, 3],
        name: 'Crystal Drift',
        doors: { w: 'shutter' },
        rows: [
          '........',
          '.c....d.',
          '...oo...',
          '...oo.s.',
          '...oo...',
          '.c..G...',
          '........',
        ],
        legend: {
          // Overfilled, and rusted to the rails.
          G: ['thing', thing('thing_d03_carts', 'crystalcarts')],
          c: ['enemy', { kind: 'd03_plateback' }],
          d: ['enemy', { kind: 'd03_drift_eye' }],
          s: ['enemy', { kind: 'd03_shardling' }],
        },
      },
      {
        at: [0, 3],
        name: 'Twin Bridges',
        doors: { n: 'open' },
        rows: [
          '.Ko.....',
          'oooooooo',
          '.oooooo.',
          '.oPH.Qo.',
          '.oooooo.',
          '........',
          '........',
        ],
        legend: {
          K: ['chest', { id: 'key4', item: 'key' }],
          P: ['plate', { id: 'twin_plate_a', flag: 't.twin_a' }],
          Q: ['plate', { id: 'twin_plate_b', flag: 't.twin_b' }],
          H: ['block', { id: 'twin_block', heavy: true }],
        },
      },
      {
        at: [0, 2],
        name: 'Dark Stope',
        dark: true,
        doors: { n: 'key' },
        rows: [
          '........',
          'oooooooo',
          'T,,,,,,T',
          '..b..,..',
          'H.r..P.#',
          '.....b..',
          '......X.',
        ],
        legend: {
          b: ['enemy', { kind: 'd03_gloom_bat' }],
          H: ['block', { id: 'stope_block', heavy: true }],
          r: ['obstacle', { id: 'stope_roots', kind: 'roots', weak: 'flame' }],
          P: ['plate', { id: 'stope_plate', flag: 't.stope', latch: true, blockOnly: true }],
          X: ['switch', { id: 'gate_switch', flag: 'd03.gate', once: true }],
        },
      },
      {
        at: [0, 1],
        name: 'Assay Vault',
        rows: [
          'c......c',
          '...G....',
          '........',
          '.p....p.',
          '..c..c..',
          '........',
          '........',
        ],
        legend: {
          c: ['tile', 'crystal'],
          p: ['enemy', { kind: 'd03_plateback' }],
          G: ['chest', { id: 'bosskey_chest', item: 'bosskey', big: true }],
        },
      },
      {
        at: [1, 0],
        span: [2, 2],
        name: 'Gateway Lode',
        rows: [
          'c................c',
          '..................',
          '..................',
          '..................',
          '....c........c....',
          '..................',
          '.........X........',
          '..................',
          '..................',
          '..................',
          '....c........c....',
          '..................',
          '..................',
          '..................',
          '..................',
          'c................c',
        ],
        legend: {
          c: ['tile', 'crystal'],
          X: ['boss', { id: 'colossus', boss: 'd03_crystal_colossus', dungeon: 'd03', flag: 'd03.boss' }],
        },
      },
    ],
  });
  // Span Works: the weight raises a plank bridge to the far ledge.
  b.ent('patch', ...at(2, 3, 3, 3), { cond: 't.span', terrain: 0, tile: 'bridge_v' }, 'span_bridge', 1, 2);
  // Twin Bridges: one weight, two plates, two bridges.
  b.ent('patch', ...at(0, 3, 0, 1), { cond: 't.twin_a', terrain: 0, tile: 'bridge_v' }, 'twin_bridge_a');
  b.ent('patch', ...at(0, 3, 7, 1), { cond: 't.twin_b', terrain: 0, tile: 'bridge_v' }, 'twin_bridge_b');
  // Dark Stope: the span needs both lamps lit AND the weight set.
  b.ent('patch', ...at(0, 2, 4, 1), { cond: 't.stope,t.torch_r0_2', terrain: 0, tile: 'bridge_v' }, 'stope_bridge');
  doorText(b, 'r1_2_door_w', "It won't open from this side.");
  // Miners' Rest: the big timber over the bunk, a line in it for every cart, and five times the sky. He says whose it is; once he
  // is gone there is only her name on it.
  const [bx, by] = at(1, 2, 1, -1);
  putThing(b, bx, by, thing('thing_d03_beam', 'tally_beam'));
  b.ent('sign', bx, by, { text: 'Hessa cut her name in down here, too.', bare: true, cond: 'dungeon:d03' }, 'beam_name', 3, 1);
  // The last thing she wrote is low down, on a board in the floor by his foot.
  putThing(b, ...at(1, 2, 2, 2), thing('thing_d03_board', 'cut_board'));
  // (He is in the picture before he says a word: not from the first step through the door, but wherever he comes in.)
  b.ent('trigger', ...at(1, 2, 1, 0), { script: 'slate_rest', once: 'seen.slate_rest', cond: '!dungeon:d03' }, 'rest_words', 6, 7);
  // The stone hangs at the west wall, in the picture from the boss door.
  bossEnd(b, { dungeon: 'd03', room: [1, 0], stone: [1, 12], wall: 'w', ring: [7, 11] });
  return dressDungeon(b.done(), 'd03');
}

export default (): GameMap[] => [floor1(), floor2()];
