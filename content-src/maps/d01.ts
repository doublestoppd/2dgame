// D01 - Overgrown Sanctuary (tier 1, spell: Flame). One floor, 17 rooms.
//
// Grid (5 x 6 cells, north is up):
//
//        0            1            2            3            4
//   0               [ Heart of the Garden  ]
//   1  Canopy       [ (boss, 2 x 2)        ]  Warden's    Ember
//      Vault                                  Court       Walk
//   2  Twin      -  Root Maze  ~ Lantern   -  (miniboss, - Kindling
//      Braziers                  Walk         1 x 2)      Cell
//   3  Drowned   -  Thorn      K Great     -  Stone     c  Spore
//      Roots        Gallery      Hall         Cellar       Garden
//   4                            Mossy     c  Rain
//                                Vestibule    Court
//   5                            Root Gate -  Fallen
//                                (entrance)   Stone
//
// KEY GRAPH (3 small keys, 3 key doors) - safe in every door order:
//   Key A: Great Hall chest             (needs no key door)
//   Key C: Spore Garden chest           (needs no key door: Hall -> Cellar -> Garden)
//   Key B: Thorn Gallery chest          (behind door 1, appears when its 3 thorncrawlers fall)
//   Door 1: Great Hall west  -> Thorn Gallery (key B, compass, Drowned Roots)
//   Door 2: Great Hall north -> Lantern Walk  (miniboss, tablet: Flame, boss door)
//   Door 3: Thorn Gallery north -> Root Maze  (boss key wing, needs Flame inside)
//   Before door 1 is open only doors 1 and 2 can be reached and two keys (A, C)
//   are free, so both can always be opened. Door 3 lies behind door 1, in the
//   very room that holds key B, so its key can never have been spent elsewhere.
//
// HOW BLOCKS AND PLATES ARE TAUGHT, one step to a room, nothing hostile in any of them:
//   Fallen Stone    one block in a passage one tile wide: pushing it is the only thing to do,
//                   and it can only go where it is out of the way.
//   Rain Court      one plate on the way to the door it works, all in one picture. He walks over
//                   it: the door opens, and shuts when he steps off. One block, whose only way
//                   leads onto the plate. (The puddle holds the hero but not the block, so it can
//                   never be shoved out of reach, and on the plate nothing can move it again.)
//   Stone Cellar    the same, in the open, round a corner. A block pushed astray comes back.
//   Twin Braziers   roots in front of the block, then the block, which has to stay behind while he goes on. What waits on the far side is one new thing: two
//                   lamps that burn out, near each other and alone there (Ember Walk sets them far apart).
//
// CRITICAL PATH: Root Gate -> Fallen Stone (block) -> Rain Court (block, plate) -> Vestibule (switch) -> Great Hall (key A) ->
//   door 2 -> Lantern Walk (wand shot at the far crystal: bridge) -> Warden's
//   Court (miniboss; its tablet gives Flame) -> Kindling Cell (safe lesson: roots + lamp)
//   -> roots shortcut down to the Spore Garden (key C) -> door 1 -> Thorn
//   Gallery (key B) -> door 3 -> Root Maze (burn a way, optional switch opens
//   a shortcut to the Lantern Walk) -> Twin Braziers (roots + block + plate +
//   two timed lamps) -> Canopy Vault (armoured husks: Flame, then strike;
//   gateway key) -> Lantern Walk (rest) -> boss door -> Hollow Bloom -> relic.
// OPTIONAL: Drowned Roots (heart fragment, wand-shot bridge), Ember Walk
//   (Ember ring, two timed lamps far apart), Root Maze side pocket (crowns).
//
// PERSISTENCE: every gate that could strand a player uses a permanent
//   `d01.` flag (vestibule door, lantern bridge, lamp doors, maze shortcut).
//   The doors of the Rain Court and the Stone Cellar need the block on the plate (`t.`), but
//   latch open for good (`d01.rain`, `d01.cellar`) the first time the hero walks through.
//   The Twin Braziers plank is held by a block the hero cannot dislodge from
//   the far side, and the Drowned Roots switch can be struck from both sides.

import type { GameMap } from '../../src/core/mapFormat';
import { buildFloor, CELL_H, CELL_W } from '../lib/dungeon';
import { bossEnd } from '../lib/bossend';
import { tablet } from '../lib/tablet';
import { dressDungeon } from '../lib/decor';

const ROOTS = { kind: 'roots', weak: 'flame' };

export default function d01(): GameMap {
  const b = buildFloor({
    id: 'd01_f1',
    name: 'Overgrown Sanctuary',
    dungeon: 'd01',
    theme: 'd01',
    grid: [5, 6],
    music: 'd01',
    rooms: [
      // ------------------------------------------------ 1. combat lesson
      {
        at: [2, 5],
        name: 'Root Gate',
        entry: { side: 's', map: 'overworld', spawn: 'from_d01' },
        doors: { e: 'open' },
        rows: [
          ',......,',
          '..m.....',
          '........',
          '...,,.m.',
          '........',
          '........',
          '........',
        ],
        legend: {
          m: ['enemy', { kind: 'd01_mossling' }],
        },
      },
      // ------------------------------------------------ 2. switch lesson
      {
        at: [2, 4],
        name: 'Mossy Vestibule',
        doors: { n: 'cond:d01.vestibule' },
        rows: [
          '....,...',
          '.X,,,.#.',
          '.....,#.',
          '..,.....',
          '........',
          '.#......',
          '.#..,..S',
        ],
        legend: {
          X: ['switch', { flag: 'd01.vestibule', once: true, id: 'vest_switch' }],
          S: ['sign', { text: "They've built a doorway in the middle of my garden, and it opens onto another world. Nobody asked the gardener." }],
        },
      },
      // ------------------------------------------------ 3. key lesson, hub
      {
        at: [2, 3],
        name: 'Great Hall',
        doors: { w: 'key', n: 'key', e: 'open' },
        rows: [
          '........',
          '.#...S#.',
          '...K....',
          '........',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          K: ['chest', { item: 'key', id: 'chest_key_a' }],
          S: ['sign', { text: 'I went through the doorway today. The trees over there are made of glass! A boy gave me a seed to take home.' }],
        },
      },
      // ------------------------------------------------ east wing
      {
        at: [3, 3],
        name: 'Stone Cellar',
        doors: { e: 'cond:t.cellar_plate|d01.cellar' },
        rows: [
          '.......M',
          '......#.',
          '......#.',
          '.......,',
          '.....B.,',
          '.......,',
          '.......P',
        ],
        legend: {
          M: ['chest', { item: 'map', id: 'chest_map' }],
          P: ['plate', { flag: 't.cellar_plate', id: 'cellar_plate' }],
        },
      },
      {
        at: [4, 3],
        name: 'Spore Garden',
        doors: { n: 'open' },
        rows: [
          '.,...~~.',
          '.....~~.',
          '..v.....',
          '........',
          '...s..v.',
          '.##.....',
          '.#K.....',
        ],
        legend: {
          v: ['enemy', { kind: 'd01_vine_stalker' }],
          s: ['enemy', { kind: 'd01_sporeling' }],
          K: ['chest', { item: 'key', id: 'chest_key_c' }],
        },
      },
      // ------------------------------------------------ west wing
      {
        at: [1, 3],
        name: 'Thorn Gallery',
        doors: { w: 'open', n: 'key' },
        rows: [
          'C.....S.',
          '..#..#..',
          '.1......',
          '........',
          '.2.3m...',
          '..#..#..',
          '.......Q',
        ],
        legend: {
          C: ['chest', { item: 'compass', id: 'chest_compass' }],
          1: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn1', id: 'thorn1' }],
          2: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn2', id: 'thorn2' }],
          3: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn3', id: 'thorn3' }],
          // It rides on the third one, and nothing waits for it.
          m: ['enemy', { kind: 'd01_mossling' }],
          Q: ['chest', { item: 'key', cond: 'd01.thorn1,d01.thorn2,d01.thorn3', id: 'chest_key_b' }],
          S: ['sign', { text: "The boy's seed has come up. It's over the west wall already, and it turns its flowers to look at me when I walk past." }],
        },
      },
      {
        at: [0, 3],
        name: 'Drowned Roots',
        rows: [
          '~~......',
          '~~.oooo.',
          '...o.Fo.',
          '...o.Xo.',
          '...oooo.',
          '.i......',
          '....i...',
        ],
        legend: {
          F: ['chest', { item: 'fragment', id: 'chest_fragment' }],
          X: ['switch', { flag: 't.drowned_bridge', id: 'drowned_switch' }],
          i: ['enemy', { kind: 'd01_rift_mite', dimensional: 'd01' }],
        },
      },
      // ------------------------------------------------ north: antechamber
      {
        at: [2, 2],
        name: 'Lantern Walk',
        rows: [
          '.....o..',
          '..R..o..',
          '.....o..',
          '.....o,,',
          '.....o.,',
          '.....o.,',
          '.....o.X',
        ],
        legend: {
          R: ['rest', { id: 'rest_fire' }],
          X: ['switch', { flag: 'd01.lantern_bridge', once: true, id: 'lantern_switch' }],
        },
      },
      // ------------------------------------------------ miniboss
      {
        at: [3, 1],
        span: [1, 2],
        name: "Warden's Court",
        doors: { w1: 'shutter', e1: 'shutter' },
        rows: [
          '........',
          '.#....#.',
          '........',
          '........',
          '........',
          '........',
          '........',
          '........',
          '.....###',
          '........',
          '........',
          '........',
          '.....W..',
          '........',
          '.T......',
          '.......t',
        ],
        legend: {
          // In the lower half, in plain view of the hero coming in by the west door, and before the tablet it has drunk dry.
          W: ['boss', { boss: 'd01_warden', flag: 'd01.warden', id: 'warden' }],
          // Two cold lamps. They catch from the tablet, and burn from then on. (The eastern one stands in the corner: with the
          // tablet above it, one cell further in would make a pocket in which the Warden pins him.)
          T: ['torch', { flag: 'd01.court', id: 'court_lamp_w' }],
          t: ['torch', { flag: 'd01.court', id: 'court_lamp_e' }],
        },
      },
      // ------------------------------------------------ Flame lesson (safe)
      {
        at: [4, 2],
        name: 'Kindling Cell',
        doors: { n: 'cond:d01.kindle' },
        rows: [
          '..r.....',
          '..rl.T..',
          '..r.....',
          '..r.....',
          '..r.....',
          '..r.....',
          '..r.....',
        ],
        legend: {
          T: ['torch', { flag: 'd01.kindle', id: 'kindle_torch' }],
          // One lamp by the door already burns: that is what the other one is missing.
          l: ['torch', { lit: true, flag: '', id: 'kindle_lit' }],
        },
      },
      // ------------------------------------------------ optional: Ember ring
      {
        at: [4, 1],
        name: 'Ember Walk',
        rows: [
          '...R....',
          '.i...s..',
          'oooooooo',
          'oooooooo',
          'T.#..#.T',
          '..#..#..',
          '........',
        ],
        legend: {
          R: ['chest', { item: 'ring:ember', id: 'chest_ring' }],
          T: ['torch', { flag: 'd01.ember', timer: 5 }],
          s: ['enemy', { kind: 'd01_sporeling' }],
          i: ['enemy', { kind: 'd01_rift_mite', dimensional: 'd01' }],
        },
      },
      // ------------------------------------------------ boss key wing
      {
        at: [1, 2],
        name: 'Root Maze',
        doors: { w: 'open', e: 'cond:d01.maze_gate' },
        rows: [
          '#...rs.m',
          '#.m.r.X,',
          '....r..,',
          '..#rr#.,',
          'rr#..#rr',
          'c.r..r..',
          '..r..r..',
        ],
        legend: {
          // The drum and the two who run to its beat.
          s: ['enemy', { kind: 'd01_sporeling' }],
          m: ['enemy', { kind: 'd01_mossling' }],
          X: ['switch', { flag: 'd01.maze_gate', once: true, id: 'maze_switch' }],
          c: ['chest', { item: 'crowns:30', id: 'chest_crowns' }],
        },
      },
      {
        at: [0, 2],
        name: 'Twin Braziers',
        doors: { n: 'cond:d01.braziers' },
        rows: [
          '..o#....',
          'T.o#....',
          '..o.....',
          '..o.....',
          '..o###..',
          'T.oPBr..',
          '..o###..',
        ],
        legend: {
          T: ['torch', { flag: 'd01.braziers', timer: 5 }],
          P: ['plate', { flag: 't.brazier_plate', id: 'brazier_plate' }],
          B: ['block', { id: 'brazier_block' }],
        },
      },
      {
        at: [0, 1],
        name: 'Canopy Vault',
        rows: [
          '........',
          '.#....#.',
          '..1..2..',
          '...Q....',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          1: ['enemy', { kind: 'd01_husk', flag: 'd01.husk1', id: 'husk1' }],
          // (The first of its kind is met alone. When it falls, a chain breaks, and the second one stirs.)
          2: ['enemy', { kind: 'd01_husk', flag: 'd01.husk2', id: 'husk2', cond: 'd01.husk1' }],
          Q: ['chest', { item: 'bosskey', big: true, cond: 'd01.husk1,d01.husk2', id: 'chest_bosskey' }],
        },
      },
      // ------------------------------------------------ boss
      {
        at: [1, 0],
        span: [2, 2],
        name: 'Heart of the Garden',
        doors: { s1: 'boss' },
        rows: [
          '##..............##',
          '#................#',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '.............Y....',
          '..................',
          '..................',
          '..................',
          '..................',
          '#................#',
          '##..............##',
        ],
        legend: {
          // Rooted where the hero sees it at once from the boss door (the room is four screens).
          Y: ['boss', { boss: 'd01_hollow_bloom', dungeon: 'd01', flag: 'd01.boss', id: 'hollow_bloom' }],
        },
      },
      // ------------------------------------------------ the first block, and nothing else
      {
        at: [3, 5],
        name: 'Fallen Stone',
        doors: { n: 'open' },
        rows: [
          '####.###',
          '####.###',
          '...#.###',
          '...B....',
          '...#####',
          '########',
          '########',
        ],
        legend: {
          // (The entry is three tiles deep: coming home from the north he pushes it out of the
          // passage and walks round it.)
          B: ['block', { id: 'first_block' }],
        },
      },
      // ------------------------------------------------ the first plate, with its door in the picture
      {
        at: [3, 4],
        name: 'Rain Court',
        doors: { w: 'cond:t.rain_plate|d01.rain' },
        rows: [
          '########',
          '########',
          '...#####',
          ',..#P.B_',
          ',,,,,##.',
          '........',
          '........',
        ],
        legend: {
          B: ['block', { id: 'rain_block' }],
          P: ['plate', { flag: 't.rain_plate', id: 'rain_plate' }],
        },
      },
    ],
  });

  /** World tile of an interior cell of the room at grid cell (cx, cy). */
  const at = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * CELL_W + 1 + rx, cy * CELL_H + 1 + ry];

  // Drowned Roots: the wand-shot crystal lays a plank onto the chest island.
  b.ent('patch', ...at(0, 3, 3, 2), { cond: 't.drowned_bridge', terrain: 0, tile: 'bridge' }, 'drowned_bridge');
  // Lantern Walk: a bridge over the trench, for good once the crystal is hit.
  b.ent('patch', ...at(2, 2, 5, 3), { cond: 'd01.lantern_bridge', terrain: 0, tile: 'bridge' }, 'lantern_bridge');
  // Ember Walk: both lamps burning at once grow a root bridge, for good.
  b.ent('patch', ...at(4, 1, 4, 2), { cond: 'd01.ember', terrain: 0, tile: 'bridge_v' }, 'ember_bridge', 1, 2);
  // Twin Braziers: the plate (held by the block) keeps the plank out.
  b.ent('patch', ...at(0, 2, 2, 3), { cond: 't.brazier_plate', terrain: 0, tile: 'bridge' }, 'brazier_bridge');
  // Thorn Gallery and Canopy Vault: the chest stands there from the start, held shut by chains, one for each keeper.
  b.ent('bound', ...at(1, 3, 7, 6), { for: 'chest_key_b' }, 'chains_key_b');
  b.ent('bound', ...at(0, 1, 3, 3), { for: 'chest_bosskey' }, 'chains_bosskey');
  // Stone Cellar: the east door needs the block on the plate, but once the
  // hero has walked through it stays open for good.
  b.ent('trigger', 4 * CELL_W, 3 * CELL_H + 4, { script: 'd01_cellar_open', once: 'd01.cellar' }, 'cellar_latch');
  // Rain Court: the same, latched on the first step into the Vestibule.
  b.ent('trigger', 3 * CELL_W - 1, 4 * CELL_H + 4, { script: 'd01_cellar_open', once: 'd01.rain' }, 'rain_latch');
  // Roots choke the doorway between the Kindling Cell and the Spore Garden:
  // burning them (from either side) opens a loop back to the hub.
  b.ent('obstacle', 4 * CELL_W + 5, 3 * CELL_H - 1, ROOTS, 'shortcut_roots');

  // Canopy Vault: the gateway-key chest appears on a plinth, a solid cell, so
  // it can never appear on top of the hero.
  b.set('objects', ...at(0, 1, 3, 3), 'pillar_base');

  // A sign entity is an invisible body: give each one its post.
  for (const e of b.map.entities) if (e.type === 'sign' && e.props.bare !== true) b.set('objects', e.x, e.y, 'sign_post');

  // The stone hangs at the east wall behind the flower: in the picture from the boss door.
  // The tablet leans on a spur of the east wall, in the lower half, where he comes in.
  tablet(b, { spell: 'flame', boss: 'warden', flag: 'd01.warden', room: [3, 1], at: [6, 10] });
  bossEnd(b, { dungeon: 'd01', room: [1, 0], stone: [18, 12], wall: 'e', ring: [12, 12] });
  return dressDungeon(b.done(), 'd01');
}
