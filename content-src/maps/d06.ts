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
        legend: { ...COMMON, S: sign('Hollow Crypt. The Aetherians laid their dead in the halls above, and studied the living mind in the halls below.') },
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
        at: [2, 2], name: 'Ossuary',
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
          S: sign('Here lie the keepers of the eight gates. They sealed what they had opened, and never spoke of what lay beyond. Two stones must rest before the scribe will see you.'),
        },
      },
      {
        at: [3, 2], name: "Cartographer's Niche", doors: { w: 'cond:t.oss1,t.oss2' },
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
          S: sign('The dead rest above. The work lies below. We drew both, so that no one would ever need to search.'),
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
        legend: { ...COMMON, S: sign('Hall of Names. Every name was cut by hand. The last row was left blank, for those lost beyond the gate.') },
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
        legend: { ...COMMON, S: sign('Three flames for the three who carry the dead. Light them and the vault will open.') },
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
          S: sign('Report of the wardens. The people beyond the gate are no beasts. They farmed, sang and buried their dead as we do. Our work broke their sky.'),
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
          S: sign('Grave mist gathers where the air stands still. A strong wind scatters it for a while.'),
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
          S: sign('The wand can see what the eye cannot. Cast, and the hidden way appears. It fades in a few breaths, so do not linger on it.'),
        },
      },
      {
        at: [3, 1], name: 'Whispering Descent', doors: { w: 'cond:d06.mill_gate' },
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
        at: [2, 1], name: 'Bone Mill',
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
          S: sign('The people of the Veil will not forget us. A dying people needs a living home. When they come for ours, who among us could blame them?'),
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
          S: sign('Mind the gap. The makers walked here on glass that no eye could see. Rest on the middle stone.'),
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
          S: sign('Study of the mind, last entry. We sent minds across the Veil without bodies. To stay, a mind must enter a body that is already lived in.'),
          T: sign('Subject nine shared a body with a hound for forty days. At first the scholar spoke alone. Later we could not tell who answered us.'),
          h: sign('Kept from the council: two souls in one body do not take turns. They flow together like two rivers. In time there is one soul, and it is neither.', { hidden: true }),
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
          S: sign('Not every wall in this hall is stone. Not every face in it is false.'),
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
          S: sign('Wind for the mist, sight for the gap, and light for the dead. Then the vault gives up its key.'),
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
          S: sign('Beyond this door the gate stands open again. Something sits in it that does not wish to be seen. Trust the wand, not your eyes.'),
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
