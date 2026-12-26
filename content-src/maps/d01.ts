// D01 - Overgrown Sanctuary (tier 1, spell: Flame). One floor, 15 rooms.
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
//   4                            Mossy Vestibule
//   5                            Root Gate (entrance)
//
// KEY GRAPH (3 small keys, 3 key doors) - safe in every door order:
//   Key A: Great Hall chest             (needs no key door)
//   Key C: Spore Garden chest           (needs no key door: Hall -> Cellar -> Garden)
//   Key B: Thorn Gallery chest          (behind door 1, appears when its 3 thorncrawlers fall)
//   Door 1: Great Hall west  -> Thorn Gallery (key B, compass, Drowned Roots)
//   Door 2: Great Hall north -> Lantern Walk  (miniboss, Flame, boss door)
//   Door 3: Thorn Gallery north -> Root Maze  (boss key wing, needs Flame inside)
//   Before door 1 is open only doors 1 and 2 can be reached and two keys (A, C)
//   are free, so both can always be opened. Door 3 lies behind door 1, in the
//   very room that holds key B, so its key can never have been spent elsewhere.
//
// CRITICAL PATH: Root Gate -> Vestibule (switch) -> Great Hall (key A) ->
//   door 2 -> Lantern Walk (wand shot at the far crystal: bridge) -> Warden's
//   Court (miniboss, drops Flame) -> Kindling Cell (safe lesson: roots + lamp)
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
//   The Stone Cellar door needs its block on the plate (`t.`), but latches
//   open for good (`d01.cellar`) the first time the hero walks through it.
//   The Twin Braziers plank is held by a block the hero cannot dislodge from
//   the far side, and the Drowned Roots switch can be struck from both sides.

import type { GameMap } from '../../src/core/mapFormat';
import { buildFloor, CELL_H, CELL_W } from '../lib/dungeon';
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
        doors: { n: 'open' },
        rows: [
          ',......,',
          '..m.....',
          '........',
          '...,,.m.',
          '........',
          'S.......',
          '........',
        ],
        legend: {
          m: ['enemy', { kind: 'd01_mossling' }],
          S: ['sign', { text: 'Strike enemies with the wand. Dodge to get away from their attacks.' }],
        },
      },
      // ------------------------------------------------ 2. switch lesson
      {
        at: [2, 4],
        name: 'Mossy Vestibule',
        doors: { n: 'cond:d01.vestibule' },
        rows: [
          '........',
          '.X....#.',
          '.....,#.',
          '..,.....',
          '........',
          '.#......',
          '.#..,..S',
        ],
        legend: {
          X: ['switch', { flag: 'd01.vestibule', once: true, id: 'vest_switch' }],
          S: ['sign', { text: 'Overgrown Sanctuary. The Aetherians built the first of their gateways here. Strike the crystal to open the door.' }],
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
          S: ['sign', { text: 'We built eight gateways. All of them lead to the same world. It has forests of glass and two moons, and we went there to explore.' }],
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
          '...#....',
          '.....B..',
          '.B.#....',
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
          'C.......',
          '..#..#..',
          '.1......',
          '........',
          '.2.3....',
          '..#..#..',
          '.......Q',
        ],
        legend: {
          C: ['chest', { item: 'compass', id: 'chest_compass' }],
          1: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn1', id: 'thorn1' }],
          2: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn2', id: 'thorn2' }],
          3: ['enemy', { kind: 'd01_thorncrawler', flag: 'd01.thorn3', id: 'thorn3' }],
          Q: ['chest', { item: 'key', cond: 'd01.thorn1,d01.thorn2,d01.thorn3', id: 'chest_key_b' }],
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
          '.....o..',
          '.....o..',
          '.S...o..',
          '.....o.X',
        ],
        legend: {
          R: ['rest', { id: 'rest_fire' }],
          X: ['switch', { flag: 'd01.lantern_bridge', once: true, id: 'lantern_switch' }],
          S: ['sign', { text: 'The crystal across the gap is too far away to strike. Use a wand shot on it to make a bridge.' }],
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
          '........',
          '........',
          '.....W..',
          '........',
          '........',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          // In the lower half, in plain view of the hero coming in by the west door.
          W: ['boss', { boss: 'd01_warden', flag: 'd01.warden', drop: 'spell:flame', id: 'warden' }],
        },
      },
      // ------------------------------------------------ Flame lesson (safe)
      {
        at: [4, 2],
        name: 'Kindling Cell',
        doors: { n: 'cond:d01.kindle' },
        rows: [
          '..r.....',
          '..r..T..',
          '..r.....',
          '..r.....',
          '..r.....',
          'S.r.....',
          '..r.....',
        ],
        legend: {
          T: ['torch', { flag: 'd01.kindle', id: 'kindle_torch' }],
          S: ['sign', { text: 'Cast Flame at roots to burn them. Cast Flame at the torch to light it and open the north door.' }],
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
          '#...r...',
          '#.s.r.X.',
          '....r.s.',
          '..#rr#..',
          'rr#..#rr',
          'c.r..r..',
          '..r..r..',
        ],
        legend: {
          s: ['enemy', { kind: 'd01_sporeling' }],
          X: ['switch', { flag: 'd01.maze_gate', once: true, id: 'maze_switch' }],
          c: ['chest', { item: 'crowns:30', id: 'chest_crowns' }],
        },
      },
      {
        at: [0, 2],
        name: 'Twin Braziers',
        doors: { n: 'cond:d01.braziers' },
        rows: [
          'T.o#....',
          '..o#T...',
          '..o.....',
          '..o.s...',
          '..o###..',
          '..oPrB..',
          '..o###..',
        ],
        legend: {
          T: ['torch', { flag: 'd01.braziers', timer: 5 }],
          P: ['plate', { flag: 't.brazier_plate', id: 'brazier_plate' }],
          B: ['block', { id: 'brazier_block' }],
          s: ['enemy', { kind: 'd01_sporeling' }],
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
          'S#....#.',
          '........',
        ],
        legend: {
          1: ['enemy', { kind: 'd01_husk', flag: 'd01.husk1', id: 'husk1' }],
          2: ['enemy', { kind: 'd01_husk', flag: 'd01.husk2', id: 'husk2' }],
          Q: ['chest', { item: 'bosskey', big: true, cond: 'd01.husk1,d01.husk2', id: 'chest_bosskey' }],
          S: ['sign', { text: 'Husk Sentinels are covered in thick bark. Cast Flame at one to burn the bark off, then strike it.' }],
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
          '#........G.......#',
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
          G: ['relic', { dungeon: 'd01', id: 'relic' }],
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
  // Stone Cellar: the east door needs the block on the plate, but once the
  // hero has walked through it stays open for good.
  b.ent('trigger', 4 * CELL_W, 3 * CELL_H + 4, { script: 'd01_cellar_open', once: 'd01.cellar' }, 'cellar_latch');
  // Roots choke the doorway between the Kindling Cell and the Spore Garden:
  // burning them (from either side) opens a loop back to the hub.
  b.ent('obstacle', 4 * CELL_W + 5, 3 * CELL_H - 1, ROOTS, 'shortcut_roots');

  // Canopy Vault: the gateway-key chest appears on a plinth, a solid cell, so
  // it can never appear on top of the hero.
  b.set('objects', ...at(0, 1, 3, 3), 'pillar_base');

  // A sign entity is an invisible body: give each one its post.
  for (const e of b.map.entities) if (e.type === 'sign') b.set('objects', e.x, e.y, 'sign_post');

  return dressDungeon(b.done(), 'd01');
}
