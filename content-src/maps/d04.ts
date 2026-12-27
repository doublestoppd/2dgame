// D04 - Whispering Tower (tier 2, spell: Gale). Three small floors climbed
// upward: 6 + 6 + 6 = 18 rooms, 4 small keys.
//
// KEY GRAPH (strictly linear: at every moment only ONE locked door can be
// reached, so keys cannot be spent in a wrong order)
//   key 1  f1 Gauge Room (combat)          -> door 1: f1 Vane Gallery -> Stairwell
//   key 2  f2 Bellows Hall (switch puzzle) -> door 2: f2 Landing -> Sentinel's Round
//   key 3  f1 Windlass Dock (needs Gale)   -> door 3: f2 Bellows Hall -> Crystal Gallery
//   key 4  f2 Crystal Gallery (past door 3)   -> door 4: f3 Beacon Loft -> Rime Works
// Door 3 stands in the same room as key 2, so it is sealed behind a fog bank
// (Gale only): while the player holds key 2 the only door they can reach is
// door 2. Gale is won right behind door 2. Key 4 lies beyond door 3 and
// door 4 is on the floor above, so the chain never branches.
//
// SPELL USE: Gale everywhere after the Vault; Flame (beacon torches) and
// Frost (the rime blades) from tier 1. Telekinesis is never needed.
//
// PERMANENT STATE (d04.*): sentinel (miniboss), vault_fan (Vault exit),
// windlock (f2 engine: opens the f1 dock door + the f2 shortcut and holds the
// engine bridge), dock_bridge, echo_bridge, beacons, rime_gate, boss.
// A wrongly pushed block in the Vane Gallery is reset by stepping outside
// (the entrance is the next room).
// Everything else is `t.` and resets on entry. Rafts reset when the floor is
// re-entered; every far bank a raft serves either has a permanent bridge
// turbine (dock) or is an "island" made of patch cells, which never counts
// as safe ground, so a fall returns the player to the bank they came from.

import { buildFloor, CELL_H, CELL_W, type Legend } from '../lib/dungeon';
import { bossEnd } from '../lib/bossend';
import { dressDungeon } from '../lib/decor';
import type { MapBuilder } from '../lib/builder';
import type { GameMap } from '../../src/core/mapFormat';

const ALWAYS = '!t.d04_never';

/** Absolute tile of an interior cell (rx, ry) of the room at grid cell (cx, cy). */
function at(cell: [number, number], rx: number, ry: number): [number, number] {
  return [cell[0] * CELL_W + 1 + rx, cell[1] * CELL_H + 1 + ry];
}

function patch(b: MapBuilder, cell: [number, number], rx: number, ry: number, w: number, h: number, cond: string, tile: string, id: string, terrain = 0): void {
  const [x, y] = at(cell, rx, ry);
  b.ent('patch', x, y, { cond, terrain, tile }, id, w, h);
}

/** What a shut door says when it is tried. */
function doorText(b: MapBuilder, id: string, text: string): void {
  const e = b.map.entities.find((o) => o.id === id && o.type === 'door');
  if (!e) throw new Error(`d04: no door ${id}`);
  e.props.text = text;
}

/** A sign entity is an invisible body: give each one its post to be read from. */
function signPosts(b: MapBuilder): void {
  for (const e of b.map.entities) if (e.type === 'sign') b.set('objects', e.x, e.y, 'sign_post');
}

const foe = (kind: string): [string, { kind: string }] => ['enemy', { kind }];
const FOES: Legend = {
  m: foe('d04_gust_mite'),
  c: foe('d04_rime_crawler'),
  v: foe('d04_squall_bat'),
  h: foe('d04_hailer'),
  k: foe('d04_storm_husk'),
};
const FOG: [string, { kind: string; weak: string }] = ['obstacle', { kind: 'fog', weak: 'gale' }];

// ------------------------------------------------------------------ floor 1
const F1 = { chart: [0, 0], vane: [1, 0], stair: [2, 0], gauge: [0, 1], storm: [1, 1], dock: [2, 1] } as const satisfies Record<string, [number, number]>;

function floor1(): GameMap {
  const b = buildFloor({
    id: 'd04_f1',
    name: 'Whispering Tower',
    dungeon: 'd04',
    theme: 'd04',
    grid: [3, 2],
    music: 'd04',
    rooms: [
      {
        at: F1.storm,
        name: 'Storm Door',
        entry: { side: 's', map: 'overworld', spawn: 'from_d04' },
        doors: { n: 'open', e: 'cond:d04.windlock' },
        rows: [
          '........',
          '.S....#.',
          '........',
          '........',
          '.#....#.',
          '........',
          '........',
        ],
        legend: {
          S: ['sign', { id: 'd04_sign_door', text: "Day 12. We've piped the wind from the other world all the way down through the tower. It smells of rain and cut grass!" }],
        },
      },
      {
        at: F1.gauge,
        name: 'Gauge Room',
        doors: { e: 'shutter' },
        rows: [
          'K.......',
          '..##....',
          '.m......',
          '....o...',
          '..o..c..',
          '.m..##..',
          '........',
        ],
        legend: { ...FOES, K: ['chest', { id: 'd04_key1', item: 'key' }] },
      },
      {
        at: F1.vane,
        name: 'Vane Gallery',
        doors: { w: 'cond:t.vane_a,t.vane_b', e: 'key' },
        rows: [
          '........',
          '.a,,,,b.',
          '.,#..#..',
          ',,.BB...',
          '..#..#..',
          '........',
          '........',
        ],
        legend: {
          a: ['plate', { id: 'd04_plate_a', flag: 't.vane_a' }],
          b: ['plate', { id: 'd04_plate_b', flag: 't.vane_b' }],
        },
      },
      {
        at: F1.chart,
        name: 'Chart Room',
        rows: [
          '........',
          '.##..##.',
          '.#.M..#.',
          '........',
          '.#....#.',
          '.##..##.',
          '........',
        ],
        legend: {
          M: ['chest', { id: 'd04_map', item: 'map' }],
        },
      },
      {
        at: F1.stair,
        name: 'Stairwell',
        rows: [
          '......U.',
          '........',
          '..##....',
          '....c...',
          '....##..',
          '.v......',
          '........',
        ],
        legend: { ...FOES, U: ['link', { id: 'f1_up', map: 'd04_f2', spawn: 'f2_down', tile: 'stairs', out: 's' }] },
      },
      {
        at: F1.dock,
        name: 'Windlass Dock',
        rows: [
          '.#oooo,T',
          '.#oooo,.',
          '..oooo,K',
          '..oo#o,.',
          '..oooo,.',
          '..####,.',
          '..oooo,.',
        ],
        legend: {
          T: ['turbine', { id: 'd04_dock_fan', flag: 'd04.dock_bridge', timer: 0 }],
          K: ['chest', { id: 'd04_key3', item: 'key' }],
        },
      },
    ],
  });
  // Windlass Dock: raft, treasure islet (patch cells), permanent bridge.
  const [rx, ry] = at(F1.dock, 2, 3);
  b.ent('raft', rx, ry, {}, 'd04_dock_raft');
  patch(b, F1.dock, 2, 0, 2, 1, ALWAYS, 'd04_floor2', 'd04_dock_islet');
  const [cx, cy] = at(F1.dock, 3, 0);
  b.ent('chest', cx, cy, { item: 'fragment' }, 'd04_fragment');
  patch(b, F1.dock, 2, 6, 4, 1, 'd04.dock_bridge', 'bridge', 'd04_dock_bridge');
  doorText(b, 'r1_1_door_e', "It won't open.");
  signPosts(b);
  return dressDungeon(b.done(), 'd04');
}

// ------------------------------------------------------------------ floor 2
const F2 = { echo: [0, 0], sentinel: [1, 1], vault: [2, 1], bellows: [0, 2], landing: [1, 2], engine: [2, 2] } as const satisfies Record<string, [number, number]>;

function floor2(): GameMap {
  const b = buildFloor({
    id: 'd04_f2',
    name: 'Whispering Tower - Engine Floor',
    dungeon: 'd04',
    theme: 'd04',
    grid: [3, 3],
    music: 'd04',
    rooms: [
      {
        at: F2.landing,
        name: 'Engine Landing',
        doors: { w: 'open', n: 'key', e: 'cond:d04.windlock' },
        rows: [
          '........',
          '.D....S.',
          '........',
          '........',
          '..#..#..',
          '.m.m..m.',
          '.b..C.b.',
        ],
        legend: {
          ...FOES,
          // (Two bells for whoever comes back with an echo. Nobody mentions them.)
          b: ['bell', { set: 'd04.bells' }],
          C: ['chest', { id: 'd04_bell_chest', item: 'crowns:200', cond: 'd04.bells' }],
          D: ['link', { id: 'f2_down', map: 'd04_f1', spawn: 'f1_up', tile: 'stairs_down', out: 'e' }],
          S: ['sign', { id: 'd04_sign_log2', text: "Day 90. The wind doesn't smell of anything now. We have to run the engines all night just to get a breeze." }],
        },
      },
      {
        at: F2.bellows,
        name: 'Bellows Hall',
        doors: { n: 'key' },
        rows: [
          'C.oof...',
          's,oo....',
          '##oo..b.',
          '##oo....',
          '##oo..#.',
          '..oo.b..',
          'K.oo....',
        ],
        legend: {
          ...FOES,
          f: FOG,
          C: ['chest', { id: 'd04_compass', item: 'compass' }],
          K: ['chest', { id: 'd04_key2', item: 'key' }],
          s: ['switch', { id: 'd04_bellows_switch', flag: 't.bellows' }],
          // (Not before he has seen what the crystal does.)
          // They fly up and down over this bank only, never over the bridge.
          b: ['enemy', { kind: 'd04_squall_bat', cond: 't.bellows', pen: '5,1,8,7' }],
        },
      },
      {
        at: F2.sentinel,
        name: "Sentinel's Round",
        doors: { e: 'cond:d04.sentinel' },
        rows: [
          '........',
          '.#....#.',
          '....X...',
          '........',
          '........',
          '.#....#.',
          '........',
        ],
        legend: { X: ['boss', { id: 'd04_miniboss', boss: 'd04_storm_sentinel', flag: 'd04.sentinel' }] },
      },
      {
        at: F2.vault,
        name: 'Anemometer Vault',
        doors: { s: 'cond:d04.vault_fan' },
        rows: [
          '........',
          '...G....',
          '...s.e..',
          '........',
          'ffffffff',
          '....,,t.',
          '....,...',
        ],
        legend: {
          f: FOG,
          G: ['chest', { id: 'd04_spell', item: 'spell:gale', big: true }],
          // The new spell clears this one bank of fog by itself; the wall of it below is the hero's.
          e: ['obstacle', { kind: 'fog', weak: 'gale', id: 'd04_lesson_fog' }],
          s: ['lesson', { spell: 'gale', facing: 'right' }],
          t: ['turbine', { id: 'd04_vault_fan', flag: 'd04.vault_fan', timer: 0 }],
        },
      },
      {
        at: F2.engine,
        name: 'Squall Engine',
        doors: { w: 'cond:d04.windlock' },
        rows: [
          'C.oo.f..',
          '..oo.f.t',
          '..oo.f.,',
          ',.oo,f,,',
          ',.oo.fff',
          ',#oob...',
          'W#oo...h',
        ],
        legend: {
          ...FOES,
          f: FOG,
          C: ['chest', { id: 'd04_crowns', item: 'crowns:40' }],
          t: ['turbine', { id: 'd04_engine_fan', flag: 't.engine_fan', timer: 4 }],
          W: ['turbine', { id: 'd04_windlock_fan', flag: 'd04.windlock', timer: 0 }],
          // The first bridge that does not wait is crossed in peace. The great wheel brings them.
          b: ['enemy', { kind: 'd04_squall_bat', cond: 'd04.windlock', pen: '5,1,8,7' }],
          h: ['enemy', { kind: 'd04_hailer', cond: 'd04.windlock', pen: '5,1,8,7' }],
        },
      },
      {
        at: F2.echo,
        span: [1, 2],
        name: 'Crystal Gallery',
        rows: [
          'U.......',
          '........',
          'K.......',
          '........',
          '.#....#.',
          '........',
          '........',
          '........',
          '....eXz.',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          '.....o..',
          '.....,..',
        ],
        legend: {
          U: ['link', { id: 'f2_up', map: 'd04_f3', spawn: 'f3_down', tile: 'stairs', out: 'e' }],
          // One eye alone, until its shot has been thrown back. Then the other one opens.
          e: foe('d04_echo_eye'),
          z: ['enemy', { kind: 'd04_echo_eye', cond: 'd04.echo_bridge' }],
          X: ['switch', { id: 'd04_echo_switch', flag: 'd04.echo_bridge', once: true }],
          K: ['chest', { id: 'd04_key4', item: 'key' }],
        },
      },
    ],
  });
  doorText(b, 'r1_1_door_e', "It won't open.");
  // Both leaves of the way between the Landing and the engine: the fan stands on the engine's side.
  doorText(b, 'r1_2_door_e', "It won't open from this side.");
  doorText(b, 'r2_2_door_w', "It won't open.");
  patch(b, F2.bellows, 2, 1, 2, 1, '!t.bellows', 'bridge', 'd04_bellows_a');
  patch(b, F2.bellows, 2, 5, 2, 1, 't.bellows', 'bridge', 'd04_bellows_b');
  patch(b, F2.engine, 2, 3, 2, 1, 't.engine_fan|d04.windlock', 'bridge', 'd04_engine_bridge');
  // The crystal (row 8) and the only cell in line with it (5, 15) are seven
  // rows apart, the most the picture holds: both are in it once the camera
  // rests on the south wall, with the eye beside it, and a plain wand shot
  // (about 5.5 tiles) falls short. (One row less and it does not.)
  patch(b, F2.echo, 2, 9, 1, 5, 'd04.echo_bridge', 'bridge_v', 'd04_echo_bridge');
  signPosts(b);
  return dressDungeon(b.done(), 'd04');
}

// ------------------------------------------------------------------ floor 3
const F3 = { crown: [0, 0], eye: [2, 0], rime: [2, 1], nook: [0, 2], landing: [1, 2], loft: [2, 2] } as const satisfies Record<string, [number, number]>;

function floor3(): GameMap {
  const b = buildFloor({
    id: 'd04_f3',
    name: 'Whispering Tower - Storm Crown',
    dungeon: 'd04',
    theme: 'd04',
    grid: [3, 3],
    music: 'd04',
    rooms: [
      {
        at: F3.landing,
        name: 'High Landing',
        doors: { e: 'open', w: 'open' },
        rows: [
          '......m.',
          '.D....S.',
          '........',
          '........',
          '..#..#..',
          '.k....m.',
          '........',
        ],
        legend: {
          ...FOES,
          D: ['link', { id: 'f3_down', map: 'd04_f2', spawn: 'f2_up', tile: 'stairs_down', out: 'e' }],
          S: ['sign', { id: 'd04_sign_log4', text: 'Day 201. I looked through the gateway today. The grass has gone. A woman was sweeping dust out of her house, and it kept blowing back in.' }],
        },
      },
      {
        at: F3.loft,
        name: 'Beacon Loft',
        doors: { n: 'key' },
        rows: [
          '........',
          '.T....T.',
          '........',
          '........',
          'oooooooo',
          'o.###o.o',
          't..T#o.G',
        ],
        legend: {
          T: ['torch', { flag: 'd04.beacons', timer: 8 }],
          t: ['turbine', { id: 'd04_loft_fan', flag: 't.loft_fan', timer: 6 }],
          G: ['chest', { id: 'd04_bosskey', item: 'bosskey', big: true }],
        },
      },
      {
        at: F3.rime,
        name: 'Rime Works',
        doors: { n: 'cond:d04.rime_gate' },
        rows: [
          '....,,,,',
          '..k....t',
          '.....h..',
          '#..#####',
          '........',
          '..j..j..',
          '........',
        ],
        legend: {
          ...FOES,
          t: ['turbine', { id: 'd04_rime_fan', flag: 'd04.rime_gate', timer: 0 }],
          j: ['mechanism', { kind: 'jet', damage: 1 }],
        },
      },
      {
        at: F3.eye,
        name: 'Eye of the Storm',
        doors: { w: 'boss' },
        rows: [
          '........',
          '.S....R.',
          '........',
          '........',
          '.#....#.',
          '........',
          '........',
        ],
        legend: {
          R: ['rest', { id: 'd04_rest' }],
          S: ['sign', { id: 'd04_sign_log5', text: "Last day. Their weather has gone bad, and a storm came and took the roof off. We've closed the gateway, but the storm's still in here." }],
        },
      },
      {
        at: F3.crown,
        span: [2, 2],
        name: 'Storm Crown',
        rows: [
          'ooo............ooo',
          'oo..............oo',
          'o................o',
          '..................',
          '.........X........',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          'o................o',
          'oo..............oo',
          'ooo............ooo',
        ],
        legend: {
          X: ['boss', { id: 'd04_boss', boss: 'd04_tempest_wyrm', dungeon: 'd04', flag: 'd04.boss' }],
        },
      },
      {
        at: F3.nook,
        name: 'Weathercock Nook',
        rows: [
          'ooooo#..',
          'ooo#oo..',
          'oooooof.',
          '#ooooof.',
          'oooooof.',
          'oo#ooo..',
          'oooooo..',
        ],
        legend: { f: FOG },
      },
    ],
  });
  // Beacon Loft: timed fan bridge to the far beacon, beacon bridge to the big chest.
  patch(b, F3.loft, 1, 4, 1, 1, 't.loft_fan', 'bridge_v', 'd04_loft_bridge');
  patch(b, F3.loft, 6, 4, 1, 1, 'd04.beacons', 'bridge_v', 'd04_beacon_bridge');
  // Rime Works: the blade gate. Frost stops the blades for 6 s, and only
  // while they are still does the shutter behind them (a solid patch) lift,
  // so the gate cannot be forced by simply taking the hit.
  // The shutter stops Frost bolts fired from the north, so it must not come
  // back once the player is beyond it for good: the gate fan on the north
  // side (d04.rime_gate) also retires the shutter. The blades keep turning
  // and can then be frozen from either side.
  const [mx, my] = at(F3.rime, 1, 3);
  b.ent('mechanism', mx, my, { kind: 'blade', damage: 1, flag: 't.rime_still' }, 'd04_rime_blades', 2, 1);
  patch(b, F3.rime, 1, 2, 2, 1, '!t.rime_still,!d04.rime_gate', '', 'd04_rime_shutter', 1);
  // (Bars that the saw keeps up, not a wall: the floor behind them is seen, and they jump with every turn of it.)
  b.map.entities[b.map.entities.length - 1]!.props.look = 'grate';
  // Weathercock Nook: raft and the ring islet (patch cells).
  const [rx, ry] = at(F3.nook, 5, 3);
  b.ent('raft', rx, ry, {}, 'd04_nook_raft');
  patch(b, F3.nook, 0, 0, 2, 1, ALWAYS, 'd04_floor2', 'd04_nook_islet');
  const [cx, cy] = at(F3.nook, 0, 0);
  b.ent('chest', cx, cy, { item: 'ring:haste' }, 'd04_ring');
  signPosts(b);
  // The stone hangs at the east wall, two steps from the boss door and far from the wyrm; clear of the broken corner:
  // its seal must not throw anybody into the pit.
  bossEnd(b, { dungeon: 'd04', room: F3.crown, stone: [18, 6], wall: 'e', ring: [13, 5], id: 'd04_relic' });
  return dressDungeon(b.done(), 'd04');
}

export default (): GameMap[] => [floor1(), floor2(), floor3()];
