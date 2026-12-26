// D06 - Hollow Crypt (tier 3, spell: Revelation). Two floors, 20 rooms.
//
// The outer chambers (floor 1) are burial halls; the Aetherian laboratory of
// the mind lies below (floor 2). May require Flame, Frost, Telekinesis, Gale.
// Never requires Lightning or any later spell.
//
// FLOOR 1 (d06_f1), 4 x 3 cells            FLOOR 2 (d06_f2), 4 x 3 cells
//   Vault   - Fog Gal. = Keeper - Shrine     Soul Lab - Veiled Bridge (2 wide) - Lower Stair
//     |          =                  |           |              :
//   Embalm. = Hall of N. - Mill  : Descent   Ward  -  False Faces = Reliquary
//                |                                        =
//   Graves  - Entrance - Ossuary - Niche                Vigil  * Gateway (2 wide, boss)
//   ( = key door, : one-way shortcut gate opened from the far side, * boss door )
//
// KEY GRAPH (5 keys, 5 key doors, safe in any order of opening):
//   K1 Outer Graves, K2 Bone Mill (Frost stops the blades), K3 Cartographer's
//   Niche (block puzzle): all three are reachable WITHOUT passing any key door.
//   D1 Hall -> Embalmers (optional wing: compass, fragment), D2 Hall -> Fog
//   Gallery, D3 Gallery -> Keeper (miniboss). Whatever doors are opened first,
//   the remaining floor-1 keys are still free to fetch.
//   K4 Veiled Bridge island and K5 Phantom Ward are both on floor 2 before any
//   floor-2 key door; D4 False Faces -> Reliquary (gateway key), D5 False Faces
//   -> Vigil (boss door). A player who skipped D1 simply has a spare key and can
//   still collect every other one, so no order of use can strand a key.
//
// Persistence: puzzle state uses t. flags (torches, plates); the two shortcut
// gates (d06.mill_gate, d06.reliq_gate) and d06.keeper / d06.boss are permanent.
// Hidden walkways are patches (free to fall from, back to the last safe floor).

import type { GameMap } from '../../src/core/mapFormat';
import { buildFloor, CELL_H, CELL_W, type Legend } from '../lib/dungeon';
import { dressDungeon } from '../lib/decor';

const en = (kind: string): [string, { kind: string }] => ['enemy', { kind }];
const COMMON: Legend = {
  l: ['torch', { lit: true, flag: '' }],
  t: ['tile', 'tomb'],
  a: ['tile', 'statue'],
  m: en('d06_grave_mite'),
  w: en('d06_bone_warden'),
  e: en('d06_crypt_eye'),
  g: en('d06_wraith'),
  v: en('d06_mist_veil'),
  f: ['obstacle', { kind: 'fog', weak: 'gale' }],
  F: ['obstacle', { kind: 'barrier', weak: 'revelation' }],
  K: ['chest', { item: 'key' }],
};
const sign = (text: string, extra: Record<string, boolean> = {}): [string, Record<string, string | boolean>] => ['sign', { text, ...extra }];
/** Map tile of an interior cell (ix, iy) of the room at grid cell (cx, cy). */
const at = (cx: number, cy: number, ix: number, iy: number): [number, number] => [cx * CELL_W + 1 + ix, cy * CELL_H + 1 + iy];

function floor1(): GameMap {
  const b = buildFloor({
    id: 'd06_f1',
    name: 'Hollow Crypt',
    dungeon: 'd06',
    theme: 'd06',
    music: 'd06',
    grid: [4, 3],
    rooms: [
      {
        at: [1, 2], name: "Mourners' Gate", entry: { side: 's', map: 'overworld', spawn: 'from_d06' },
        doors: { n: 'open', e: 'open', w: 'open' },
        rows: [
          'l......l',
          '.##..##.',
          '..S.....',
          '........',
          '.##..##.',
          '........',
          '........',
        ],
        legend: { ...COMMON, S: sign('We buried our dead in these upper halls. In the halls below, we studied the mind and the soul.') },
      },
      {
        at: [0, 2], name: 'Outer Graves',
        rows: [
          '........',
          '.t.t.t..',
          '...m....',
          '........',
          '..w...m.',
          '.t.t.t..',
          'K.......',
        ],
        legend: { ...COMMON, K: ['chest', { item: 'key', id: 'k1' }] },
      },
      {
        // The gate is declared on this side so it is on screen from the puzzle.
        at: [2, 2], name: 'Ossuary', doors: { e: 'cond:t.oss1,t.oss2' },
        rows: [
          '........',
          '.B....P.',
          '........',
          '........',
          '..o...B.',
          '.Q..oo..',
          '....S...',
        ],
        legend: {
          ...COMMON,
          P: ['plate', { flag: 't.oss1', id: 'oss_plate1' }],
          Q: ['plate', { flag: 't.oss2', id: 'oss_plate2' }],
          S: sign('The keepers of the eight gateways are buried here. Push a block onto each of the two plates to open the east door.'),
        },
      },
      {
        at: [3, 2], name: "Cartographer's Niche",
        rows: [
          'l......l',
          '........',
          '..M..K..',
          '........',
          '........',
          '...S....',
          '........',
        ],
        legend: {
          ...COMMON,
          M: ['chest', { item: 'map', id: 'map_chest' }],
          K: ['chest', { item: 'key', id: 'k3' }],
          S: sign('We drew a map of both floors of the crypt and left it in this room.'),
        },
      },
      {
        at: [1, 1], name: 'Hall of Names', doors: { w: 'key', n: 'key', e: 'open' },
        rows: [
          'e..,,..S',
          '.#.,,.#.',
          '...,,...',
          ',,,,,,,,',
          '...,,...',
          '.#.,,.#.',
          '...,,...',
        ],
        legend: { ...COMMON, S: sign('Hall of Names. The names of our dead are cut into these walls. The blank last row is for those who did not come back through the gateway.') },
      },
      {
        at: [0, 1], name: "Embalmers' Hall", dark: true, doors: { n: 'cond:t.torch_r0_1' },
        rows: [
          'T...,..T',
          '....,...',
          '..oo.oo.',
          '........',
          '.m.oo.m.',
          '........',
          'S..T....',
        ],
        legend: { ...COMMON, S: sign('Cast Flame at all three torches in this room. Then the north door opens.') },
      },
      {
        at: [0, 0], name: 'Sealed Vault',
        rows: [
          '####.Q..',
          '#R.F....',
          '####....',
          '........',
          '..S.....',
          '........',
          '....,...',
        ],
        legend: {
          ...COMMON,
          Q: ['chest', { item: 'compass', id: 'compass_chest' }],
          R: ['chest', { item: 'fragment', id: 'fragment_chest' }],
          F: ['obstacle', { kind: 'barrier', weak: 'revelation', id: 'vault_false' }],
          S: sign('Report. The people of the other world were not monsters. They had farms and buried their dead, as we do. Our work broke their sky.'),
        },
      },
      {
        at: [1, 0], name: 'Fog Gallery', doors: { e: 'key' },
        rows: [
          '........',
          '..w..e..',
          '........',
          '........',
          '###ff###',
          'S.....m.',
          '...,,...',
        ],
        legend: {
          ...COMMON,
          f: ['obstacle', { kind: 'fog', weak: 'gale', respawn: true }],
          S: sign('Fog blocks the way north. Cast Gale at it to clear it for a short time.'),
        },
      },
      {
        at: [2, 0], name: "Keeper's Chamber", doors: { e: 'shutter' },
        rows: [
          '........',
          '.#....#.',
          '........',
          '.....Z..',
          '........',
          '.#....#.',
          '........',
        ],
        legend: { Z: ['boss', { boss: 'd06_faceless_keeper', flag: 'd06.keeper', drop: 'crowns:40', id: 'keeper' }] },
      },
      {
        at: [3, 0], name: 'Seeing Shrine', doors: { s: 'open' },
        rows: [
          'l......l',
          '...Z....',
          '........',
          '....,.S.',
          'oooooooo',
          'oooooooo',
          '....,...',
        ],
        legend: {
          ...COMMON,
          Z: ['chest', { item: 'spell:revelation', big: true, id: 'spell_chest' }],
          S: sign('Cast Revelation to show hidden things for 6 seconds. A hidden bridge crosses this pit at the floor marks. Cross it before the spell ends.'),
        },
      },
      {
        at: [3, 1], name: 'Whispering Descent',
        rows: [
          '....,...',
          '........',
          '.X....l.',
          '........',
          '........',
          'l....D..',
          '........',
        ],
        legend: {
          ...COMMON,
          X: ['switch', { flag: 'd06.mill_gate', once: true, id: 'mill_switch' }],
          D: ['link', { id: 'f1_down', map: 'd06_f2', spawn: 'f2_up', tile: 'stairs_down', out: 'w' }],
        },
      },
      {
        // The shortcut gate is declared here so it is on screen from the mill.
        at: [2, 1], name: 'Bone Mill', doors: { e: 'cond:d06.mill_gate' },
        rows: [
          '........',
          '..w...w.',
          '........',
          '........',
          '######.#',
          'K.......',
          '........',
        ],
        legend: { ...COMMON, K: ['chest', { item: 'key', id: 'k2' }] },
      },
    ],
  });
  // Bone Mill: two grinding blades guard the key alcove. Frost stops each for 6 s.
  b.ent('mechanism', ...at(2, 1, 6, 4), { kind: 'blade', damage: 2 }, 'mill_blade1', 1, 1);
  b.ent('mechanism', ...at(2, 1, 3, 5), { kind: 'blade', damage: 2 }, 'mill_blade2', 1, 2);
  // Whispering Descent: the mill gate itself stands one column outside this
  // room (in the Bone Mill it closes), so the doorway cell on this side is
  // walled up as well and opens with the gate when the crystal is struck.
  // That shows on this screen what the crystal did. (The wall is painted on
  // the ground layer so the opened floor can be drawn over it, and the
  // condition is not negated, so the solver's gating stays monotone.)
  b.set('ground', 3 * CELL_W, CELL_H + 4, 'd06_wall');
  b.ent('patch', 3 * CELL_W, CELL_H + 4, { cond: 'd06.mill_gate', terrain: 0, tile: 'd06_floor2' }, 'mill_bars');
  // Seeing Shrine: the first hidden walkway (straight, two cells, between the floor marks).
  b.ent('patch', ...at(3, 0, 4, 4), { cond: 'is:revealed', terrain: 0, tile: 'bridge_v' }, 'shrine_bridge', 1, 2);
  return dressDungeon(b.done(), 'd06');
}

function floor2(): GameMap {
  const b = buildFloor({
    id: 'd06_f2',
    name: 'Hollow Crypt - Deep Halls',
    dungeon: 'd06',
    theme: 'd06',
    music: 'd06',
    grid: [4, 3],
    rooms: [
      {
        at: [3, 0], name: 'Lower Stair', doors: { w: 'open' },
        rows: [
          'l......l',
          '........',
          '..S...U.',
          '........',
          '........',
          '........',
          '........',
        ],
        legend: {
          ...COMMON,
          U: ['link', { id: 'f2_up', map: 'd06_f1', spawn: 'f1_down', tile: 'stairs', out: 'w' }],
          S: sign('The people of the other world know that we broke their world. If they come to take our land one day, it will be our fault.'),
        },
      },
      {
        at: [1, 0], span: [2, 1], name: 'Veiled Bridge', doors: { w: 'open', s1: 'cond:d06.reliq_gate' },
        rows: [
          'l..ooooooooooo...l',
          '...ooooooooooo....',
          '...oooo...oooo..S.',
          '...oooo.K.oooo....',
          '...oooo...oooo....',
          '.e.ooooooooooo....',
          '...ooooooooooo....',
        ],
        legend: {
          ...COMMON,
          K: ['chest', { item: 'key', id: 'k4' }],
          S: sign('Hidden bridges cross this pit. Cast Revelation and walk to the island in the middle. Wait there until you can cast it again.'),
        },
      },
      {
        at: [0, 0], name: 'Soul Laboratory', doors: { s: 'open' },
        rows: [
          '....####',
          '.S..F.G#',
          '....####',
          '........',
          '.h....v.',
          '........',
          '.T..,...',
        ],
        legend: {
          ...COMMON,
          F: ['obstacle', { kind: 'barrier', weak: 'revelation', id: 'lab_false' }],
          G: ['chest', { item: 'ring:shadows', id: 'ring_chest' }],
          S: sign('Study log. We sent souls into the other world without bodies. A soul cannot stay there unless it enters a body that already has a soul.'),
          T: sign("One of our scholars shared a dog's body for forty days. At first the scholar answered us. Later we could not tell which of them was answering."),
          h: sign('We did not tell the council this. Two souls in one body do not stay apart. In time they join and become one new soul.', { hidden: true }),
        },
      },
      {
        at: [0, 1], name: 'Phantom Ward', doors: { e: 'shutter' },
        rows: [
          '....,...',
          '.t....t.',
          '...g....',
          '........',
          '.g....g.',
          '.t....t.',
          'K.......',
        ],
        legend: { ...COMMON, K: ['chest', { item: 'key', id: 'k5' }] },
      },
      {
        at: [1, 1], name: 'Hall of False Faces', doors: { e: 'key', s: 'key' },
        rows: [
          'S..#....',
          '...F....',
          '...#.aa.',
          '...#....',
          '.v.#.aa.',
          '...#....',
          '...#,.w.',
        ],
        legend: {
          ...COMMON,
          F: ['obstacle', { kind: 'barrier', weak: 'revelation', id: 'hall_false' }],
          S: sign('Part of the wall in this hall is false. Cast Revelation near it and the false part disappears.'),
        },
      },
      {
        at: [2, 1], name: 'Mist Reliquary', dark: true,
        rows: [
          'S.#.,..X',
          '..#...g.',
          '..#.....',
          '..f...,.',
          '..#ooooo',
          '..#...,.',
          'v.#T.ZT.',
        ],
        legend: {
          ...COMMON,
          f: ['obstacle', { kind: 'fog', weak: 'gale', respawn: true, id: 'reliq_fog' }],
          X: ['switch', { flag: 'd06.reliq_gate', once: true, id: 'reliq_switch' }],
          Z: ['chest', { item: 'bosskey', big: true, cond: 't.torch_r2_1', id: 'bosskey_chest' }],
          S: sign('Cast Gale at the fog. Cast Revelation to cross the pit at the floor marks. Then light both torches with Flame and a chest appears.'),
        },
      },
      {
        at: [1, 2], name: 'Vigil', doors: { e: 'boss' },
        rows: [
          '....,...',
          '........',
          '..z..S..',
          '........',
          '........',
          'l......l',
          '........',
        ],
        legend: {
          ...COMMON,
          z: ['rest', { id: 'vigil_rest' }],
          S: sign('You cannot see or hurt the guardian in the next room. Cast Revelation to make it appear, then strike it.'),
        },
      },
      {
        at: [2, 2], span: [2, 1], name: 'Gateway of the Unseen',
        rows: [
          '..................',
          '..,............,..',
          '..................',
          '.........Z......R.',
          '..................',
          '..,............,..',
          '..................',
        ],
        legend: {
          Z: ['boss', { boss: 'd06_the_unseen', dungeon: 'd06', flag: 'd06.boss', id: 'unseen' }],
          R: ['relic', { dungeon: 'd06', id: 'relic' }],
        },
      },
    ],
  });
  // Veiled Bridge: east bank -> middle stone -> west bank, each leg well inside one cast.
  const bridge = { cond: 'is:revealed', terrain: 0 };
  b.ent('patch', ...at(1, 0, 10, 5), { ...bridge, tile: 'bridge' }, 'veil_bridge1', 4, 1);
  b.ent('patch', ...at(1, 0, 10, 3), { ...bridge, tile: 'bridge_v' }, 'veil_bridge2', 1, 2);
  b.ent('patch', ...at(1, 0, 3, 1), { ...bridge, tile: 'bridge' }, 'veil_bridge3', 5, 1);
  // Mist Reliquary: one hidden plank over the pit, past the fog (floor marks show where, the room is dark).
  b.ent('patch', ...at(2, 1, 6, 4), { ...bridge, tile: 'bridge_v' }, 'reliq_bridge', 1, 1);
  // Soul Laboratory: reading the hidden inscription is remembered for the story outside.
  // The zone rings the hidden sign, so it counts from whichever side the words are read.
  b.ent('trigger', ...at(0, 0, 0, 3), { script: 'd06_lore_merge', cond: 'is:revealed', once: 'd06.lore_merge' }, 'lore_merge', 3, 3);
  return dressDungeon(b.done(), 'd06');
}

export default (): GameMap[] => [floor1(), floor2()];
