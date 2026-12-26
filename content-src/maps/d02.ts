// D02 - Sunken Palace (tier 1, spell: Frost). One floor, 14 rooms on a 5 x 4 grid.
//
//          col0            col1            col2            col3            col4
//  row0  [ Maw's Basin (boss, 2x1)      ]  Frozen Font --- Rapids -------- Gateway Vault
//              |boss                         |shutter        (key C)        (gateway key)
//  row1    Still Pool =keyC= Blade Gallery -shutter- Drowned Court   [ Flooded Gallery (2x1)  ]
//          (rest)                              (miniboss)   |keyB        |        ^cond   |
//  row2    Tidecaller's --- Barnacle Hall -shutter- Great Cistern =keyA= Sluice Works   Pump Room
//          Shrine (ring)    (key A)              |                       (map)          (key B)
//  row3                                       Tide Gate (entrance)
//
// KEY GRAPH (3 keys, 3 doors; safe in every door order):
//   key A  Barnacle Hall: reached from the entrance through no locked door.
//   key B  Pump Room: behind door A (Cistern east), OR through the Vault's permanent shortcut.
//   key C  Rapids: behind door B (Cistern north) and the miniboss; needs Frost, which is won there.
//   door A Great Cistern east  -> Sluice Works, Flooded Gallery, Pump Room (map, compass, key B).
//   door B Great Cistern north -> Drowned Court (miniboss, Frost) -> Font, Rapids, Vault.
//   door C Blade Gallery west  -> Still Pool (rest) -> boss door (gateway key from the Vault).
//   Orders: A,B,C in sequence (the intended route). Or key A on door B first: Frost and key C
//   follow with no further lock; key C then opens door A (key B inside opens door C), or opens
//   door C at once - and then key B is still reachable, because the Vault (no lock past door B)
//   has a crystal that opens a stair down into the Flooded Gallery, from where door A can be
//   unlocked from its far side. Whatever is opened first, an unopened door always has a
//   reachable key, and the boss route (door B, door C, Vault) never depends on door A.
//
// Flags: `t.d02_sluice`, `t.d02_pump`, `t.d02_valve`, `t.d02_gate_w` are puzzle state (reset on
// entry). `d02.vault_gate` is the permanent shortcut from the Vault down into the Flooded
// Gallery. `d02.sentinel` = miniboss beaten, `d02.boss` = Abyssal Maw beaten.
//
// Frost is never needed before it is won; Flame is never needed at all. Every ice crossing has a
// plain bank on both sides: when ice melts under the hero they are put back on the last bank and
// can simply cast again from either side.

import { buildFloor, CELL_H, CELL_W, type Legend } from '../lib/dungeon';
import { dressDungeon } from '../lib/decor';

const enemy = (kind: string): [string, { kind: string }] => ['enemy', { kind }];

const COMMON: Legend = {
  e: enemy('d02_puddle'),
  c: enemy('d02_tidecrawler'),
  b: enemy('d02_shellback'),
  t: enemy('d02_spitter'),
  j: enemy('d02_jelly'),
};

export default () => {
  const b = buildFloor({
    id: 'd02_f1',
    name: 'Sunken Palace',
    dungeon: 'd02',
    theme: 'd02',
    grid: [5, 4],
    music: 'd02',
    rooms: [
      // ------------------------------------------------------------ before Frost
      {
        at: [2, 3],
        name: 'Tide Gate',
        entry: { side: 's', map: 'overworld', spawn: 'from_d02' },
        doors: { n: 'open' },
        rows: [
          '~~_.._~~',
          '~__..__~',
          '_.....e_',
          '.s......',
          '_......_',
          '~__..__~',
          '~~_.._~~',
        ],
        legend: {
          ...COMMON,
          s: ['sign', { text: 'Sunken Palace. The Aetherians built their second gateway here. After they closed it, the lake rose over the palace.', id: 'lore_gate' }],
        },
      },
      {
        at: [2, 2],
        name: 'Great Cistern',
        doors: { e: 'key', n: 'key' },
        rows: [
          's......e',
          '.~~..~~.',
          '.~~..~~.',
          '........',
          '.~~..~~.',
          '.~~..~~.',
          'e.......',
        ],
        legend: {
          ...COMMON,
          s: ['sign', { text: 'Great Cistern. West: Barnacle Hall. East: Sluice Works. North: Drowned Court. The east and north doors each need a small key.', id: 'sign_cistern' }],
        },
      },
      {
        at: [1, 2],
        name: 'Barnacle Hall',
        doors: { e: 'shutter', w: 'open' },
        rows: [
          '.=s...e.',
          '.=.#....',
          '.=....#.',
          '.=......',
          '.=.#....',
          '.=.c....',
          '.=k...e.',
        ],
        legend: {
          ...COMMON,
          k: ['chest', { item: 'key', id: 'chest_key_a' }],
          s: ['sign', { text: "Fast water blocks the way west to the Tidecaller's Shrine. The Frost spell can freeze it.", id: 'sign_shrine_way' }],
        },
      },
      {
        at: [3, 2],
        name: 'Sluice Works',
        doors: { n: 'open' },
        rows: [
          '...=....',
          '...=..m.',
          '...=....',
          '...=...X',
          '...=.c..',
          '.s.=....',
          '...=....',
        ],
        legend: {
          ...COMMON,
          m: ['chest', { item: 'map', id: 'chest_map' }],
          X: ['switch', { flag: 't.d02_sluice', id: 'sw_sluice' }],
          s: ['sign', { text: 'Use a wand shot on the crystal across the water. The channel will drain so you can walk across.', id: 'sign_sluice' }],
        },
      },
      {
        at: [3, 1],
        span: [2, 1],
        name: 'Flooded Gallery',
        doors: { s1: 'open' },
        rows: [
          '==~~~~~~~#~~~...~~',
          'g=..~~~~~#~~~...~~',
          '==..~~~~~~~~~~~~~~',
          '~~~~~~C..~~~~~~~~~',
          '~~~~~~,.s~~~~~~~~~',
          '~~~...~~~#~~...~~~',
          '~~~...~~~#~~...~~~',
        ],
        legend: {
          g: ['pickup', { item: 'fragment', id: 'frag_gallery' }],
          C: ['chest', { item: 'compass', id: 'chest_compass' }],
          s: ['sign', { text: 'Survey log. The gateway opened onto a beach under a purple sky. We sent scholars through, and they came back with maps and songs.', id: 'lore_gallery' }],
        },
      },
      {
        at: [4, 2],
        name: 'Pump Room',
        rows: [
          '..X.....',
          '........',
          '========',
          '....c..Y',
          '~~~~~~~~',
          '........',
          '.s....k.',
        ],
        legend: {
          ...COMMON,
          X: ['switch', { flag: 't.d02_pump', id: 'sw_pump_n' }],
          Y: ['switch', { flag: 't.d02_pump', id: 'sw_pump_s' }],
          k: ['chest', { item: 'key', id: 'chest_key_b' }],
          s: ['sign', { text: 'The crystals move the fast water from one channel to the other. Strike one, then cross the channel that has no fast water.', id: 'sign_pump' }],
        },
      },
      // ------------------------------------------------------------ miniboss + Frost
      {
        at: [2, 1],
        name: 'Drowned Court',
        doors: { n: 'shutter', w: 'shutter' },
        rows: [
          '_......_',
          '....M...',
          '..,..,..',
          '........',
          '..,..,..',
          '........',
          '_......_',
        ],
        legend: { M: ['boss', { boss: 'd02_sentinel', flag: 'd02.sentinel', drop: 'spell:frost', id: 'sentinel' }] },
      },
      {
        at: [2, 0],
        name: 'Frozen Font',
        doors: { e: 'open' },
        rows: [
          'l....=..',
          '.....=..',
          '.~~..=..',
          '.~~..=..',
          '.....=..',
          '...s.=..',
          '.....=..',
        ],
        legend: {
          l: ['sign', { text: 'The guards of this gateway used the Frost spell. They froze the fast water so that visitors could cross.', id: 'lore_font' }],
          s: ['sign', { text: 'Cast Frost at fast water to freeze it, then walk across the ice. The ice melts after 8 seconds.', id: 'sign_font' }],
        },
      },
      {
        at: [3, 0],
        // The Reef Spitter sits in the north-west corner behind a wall stub: its
        // shots cannot reach the west door or the landing below the stub.
        name: 'Rapids',
        doors: { e: 'open' },
        rows: [
          't.==#.=#',
          '#.==..=#',
          '..==#.=.',
          '..==#.=.',
          '..==#.=.',
          '..==#.=.',
          's.==#b=k',
        ],
        legend: {
          ...COMMON,
          k: ['chest', { item: 'key', id: 'chest_key_c' }],
          s: ['sign', { text: 'Shellbacks have hard shells. Cast Frost at one first, then strike it.', id: 'sign_rapids' }],
        },
      },
      {
        at: [4, 0],
        name: 'Gateway Vault',
        doors: { s: 'cond:d02.vault_gate' },
        rows: [
          '========',
          '=====,C=',
          '========',
          '..======',
          '..###===',
          '..#....t',
          '..#s...X',
        ],
        legend: {
          ...COMMON,
          C: ['chest', { item: 'bosskey', big: true, id: 'chest_bosskey' }],
          X: ['switch', { flag: 'd02.vault_gate', once: true, id: 'sw_vault' }],
          s: ['sign', { text: 'Strike the crystal to open the south door. It leads down to the Flooded Gallery and stays open.', id: 'sign_vault' }],
        },
      },
      {
        at: [1, 1],
        name: 'Blade Gallery',
        doors: { w: 'key' },
        rows: [
          '##l##b..',
          '##.##...',
          '.#.##...',
          'p.......',
          '.#.##...',
          '##.##...',
          '##$##b.P',
        ],
        legend: {
          ...COMMON,
          l: ['sign', { text: 'Cast Frost at the pump in the south-east corner. The inner gate stays open while the pump is frozen. Frost also stops the blades.', id: 'sign_blades' }],
          $: ['chest', { item: 'crowns:30', id: 'chest_crowns' }],
          p: ['plate', { flag: 't.d02_gate_w', latch: true, id: 'plate_gate' }],
          P: ['mechanism', { kind: 'crusher', flag: 't.d02_valve', damage: 1, id: 'pump' }],
        },
      },
      {
        at: [0, 2],
        name: "Tidecaller's Shrine",
        rows: [
          '~~~~~~..',
          '~~,,~~..',
          '~~,R~~.s',
          '~~~~~~..',
          '~~~~~~..',
          '~~~~~~..',
          '~~~~~~..',
        ],
        legend: {
          R: ['chest', { item: 'ring:tides', id: 'chest_ring' }],
          s: ['sign', { text: 'Every morning the tidecallers rowed out to meet visitors from the other world. In those days only friends came through the gateway.', id: 'lore_shrine' }],
        },
      },
      // ------------------------------------------------------------ rest + boss
      {
        at: [0, 1],
        name: 'Still Pool',
        doors: { n: 'boss' },
        rows: [
          '~~.....~',
          '~......~',
          '...R..s.',
          '........',
          '........',
          '~......~',
          '~~....~~',
        ],
        legend: {
          R: ['rest', { id: 'rest' }],
          s: ['sign', { text: 'The guardian stays under the water and attacks with its arms. Cast Frost at the arms. When enough are frozen it comes up and you can strike it.', id: 'lore_pool' }],
        },
      },
      {
        at: [0, 0],
        span: [2, 1],
        name: "Maw's Basin",
        rows: [
          '~~..............~~',
          '~................~',
          '.....~~~~~~~~.....',
          '.....~~~~~~~~...R.',
          '.....~~~~~~~~.....',
          '~................~',
          '~~..............~~',
        ],
        legend: { R: ['relic', { dungeon: 'd02', id: 'relic' }] },
      },
    ],
  });

  /** Tile coordinates of an interior cell of the room whose top-left grid cell is (cx, cy). */
  const at = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * CELL_W + 1 + rx, cy * CELL_H + 1 + ry];
  const dry = 'd02_floor2';

  // Sluice Works: the crystal drains the channel that splits the room.
  b.ent('patch', ...at(3, 2, 3, 0), { cond: 't.d02_sluice', terrain: 0, tile: dry }, 'patch_sluice', 1, 7);

  // Pump Room: one flag moves the flood from the upper channel to the lower one.
  b.ent('patch', ...at(4, 2, 0, 2), { cond: 't.d02_pump', terrain: 0, tile: dry }, 'patch_pump_dry', 8, 1);
  b.ent('patch', ...at(4, 2, 0, 4), { cond: 't.d02_pump', terrain: 7, tile: 'current' }, 'patch_pump_flood', 8, 1);

  // Flooded Gallery: steam jets across the strait, and fish in the deep water.
  b.ent('mechanism', ...at(3, 1, 9, 2), { kind: 'jet', damage: 1 }, 'gallery_jets', 1, 3);
  b.ent('enemy', ...at(3, 1, 3, 4), { kind: 'd02_snapjaw' }, 'gallery_fish_1');
  b.ent('enemy', ...at(3, 1, 14, 3), { kind: 'd02_snapjaw' }, 'gallery_fish_2');
  b.ent('enemy', ...at(3, 1, 11, 1), { kind: 'd02_jelly' }, 'gallery_jelly');

  // Tidecaller's Shrine: fish guard the islet.
  b.ent('enemy', ...at(0, 2, 1, 5), { kind: 'd02_snapjaw' }, 'shrine_fish_1');
  b.ent('enemy', ...at(0, 2, 4, 0), { kind: 'd02_snapjaw' }, 'shrine_fish_2');

  // Blade Gallery: a two-tile wall of blades, and the inner gate held by the frozen pump (or,
  // from the far side, by the latching plate the hero cannot avoid stepping on).
  b.ent('mechanism', ...at(1, 1, 3, 3), { kind: 'blade', damage: 1 }, 'blades', 2, 1);
  b.ent('door', ...at(1, 1, 1, 3), { lock: 'cond', cond: 't.d02_valve|t.d02_gate_w', text: 'The inner gate is shut. Cast Frost at the pump in this room to open it.' }, 'gate_inner');

  // Friendlier texts on the special doors.
  for (const e of b.map.entities) {
    if (e.id === 'r4_0_door_s') e.props.text = 'This door is shut. A crystal in the Gateway Vault opens it.';
  }

  // Inscriptions need something to be seen: a sign entity alone draws nothing.
  for (const e of b.map.entities) if (e.type === 'sign') b.set('objects', e.x, e.y, 'sign_post');

  // The Abyssal Maw waits under the middle of its pool.
  b.ent('boss', ...at(0, 0, 8, 3), { boss: 'd02_abyssal_maw', dungeon: 'd02', flag: 'd02.boss' }, 'maw');

  return dressDungeon(b.done(), 'd02');
};
