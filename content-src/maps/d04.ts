// D04 - Whispering Tower (tier 2, spell: Gale). Three small floors climbed
// upward: 6 + 6 + 6 = 18 rooms, 4 small keys.
//
// KEY GRAPH (strictly linear: at every moment only ONE locked door can be
// reached, so keys cannot be spent in a wrong order)
//   key 1  f1 Gauge Room (combat)          -> door 1: f1 Vane Gallery -> Stairwell
//   key 2  f2 Bellows Hall (switch puzzle) -> door 2: f2 Landing -> Sentinel's Round
//   key 3  f1 Windlass Dock (needs Gale)   -> door 3: f2 Bellows Hall -> Echo Gallery
//   key 4  f2 Echo Gallery (past door 3)   -> door 4: f3 Beacon Loft -> Rime Works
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
          S: ['sign', { id: 'd04_sign_door', text: 'Whispering Tower. The Aetherians studied the weather of both worlds here. The east door opens when the Squall Engine upstairs is running.' }],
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
          '.a....b.',
          '..#..#..',
          '...BB...',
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
          '.#.MS.#.',
          '........',
          '.#....#.',
          '.##..##.',
          '........',
        ],
        legend: {
          M: ['chest', { id: 'd04_map', item: 'map' }],
          S: ['sign', { id: 'd04_sign_log1', text: 'Log 1. The gateway at the top of this tower opened onto the sky of the other world. We pulled its air down the tower to study its weather.' }],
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
          '.#oooo.T',
          '.#oooo..',
          '..oooo.K',
          '..oo#o..',
          '..oooo..',
          'S.####..',
          '..oooo..',
        ],
        legend: {
          T: ['turbine', { id: 'd04_dock_fan', flag: 'd04.dock_bridge', timer: 0 }],
          K: ['chest', { id: 'd04_key3', item: 'key' }],
          S: ['sign', { id: 'd04_sign_dock', text: 'Stand on the raft and cast Gale. The raft moves the way you face and carries you over the pit. You cannot cross without riding it.' }],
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
  doorText(b, 'r1_1_door_e', 'This door is shut. A turbine in the Squall Engine room, one floor up, opens it. Cast Gale at the turbine.');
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
          '.m....m.',
          '........',
        ],
        legend: {
          ...FOES,
          D: ['link', { id: 'f2_down', map: 'd04_f1', spawn: 'f1_up', tile: 'stairs_down', out: 'e' }],
          S: ['sign', { id: 'd04_sign_log2', text: "Log 2. The more air we took, the thinner the other world's sky became. Its storms started in the year we arrived." }],
        },
      },
      {
        at: F2.bellows,
        name: 'Bellows Hall',
        doors: { n: 'key' },
        rows: [
          'C.oof...',
          's.oo....',
          '##oo..v.',
          '##oo....',
          '##oo..#.',
          '..oo.v..',
          'K.oo....',
        ],
        legend: {
          ...FOES,
          f: FOG,
          C: ['chest', { id: 'd04_compass', item: 'compass' }],
          K: ['chest', { id: 'd04_key2', item: 'key' }],
          s: ['switch', { id: 'd04_bellows_switch', flag: 't.bellows' }],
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
          '...G..S.',
          '........',
          '........',
          'ffffffff',
          '......t.',
          '........',
        ],
        legend: {
          f: FOG,
          G: ['chest', { id: 'd04_spell', item: 'spell:gale', big: true }],
          t: ['turbine', { id: 'd04_vault_fan', flag: 'd04.vault_fan', timer: 0 }],
          S: ['sign', { id: 'd04_sign_vault', text: 'Cast Gale at fog to blow it away. Cast Gale at a turbine to make it spin. The turbine in this room opens the south door.' }],
        },
      },
      {
        at: F2.engine,
        name: 'Squall Engine',
        doors: { w: 'cond:d04.windlock' },
        rows: [
          'C.oo.f..',
          '..oo.f.t',
          '..oo.f..',
          '..oo.f..',
          '..oo.fff',
          '.#oov...',
          'W#oo..Sv',
        ],
        legend: {
          ...FOES,
          f: FOG,
          C: ['chest', { id: 'd04_crowns', item: 'crowns:40' }],
          t: ['turbine', { id: 'd04_engine_fan', flag: 't.engine_fan', timer: 4 }],
          W: ['turbine', { id: 'd04_windlock_fan', flag: 'd04.windlock', timer: 0 }],
          S: ['sign', { id: 'd04_sign_log3', text: 'Log 3. The engines ran day and night. We told each other that the other world was too big to miss a little wind.' }],
        },
      },
      {
        at: F2.echo,
        span: [1, 2],
        name: 'Echo Gallery',
        rows: [
          'U.......',
          '........',
          'K.......',
          '........',
          '.#....#.',
          '........',
          '........',
          '........',
          '....eXe.',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          'oooooooo',
          '.....o..',
          'S.......',
        ],
        legend: {
          U: ['link', { id: 'f2_up', map: 'd04_f3', spawn: 'f3_down', tile: 'stairs', out: 'e' }],
          e: foe('d04_echo_eye'),
          X: ['switch', { id: 'd04_echo_switch', flag: 'd04.echo_bridge', once: true }],
          K: ['chest', { id: 'd04_key4', item: 'key' }],
          S: ['sign', { id: 'd04_sign_echo', text: 'You cannot walk to the crystal across the gap. The Echo Eyes beside it shoot at you. Cast Gale at a shot to send it back at the crystal.' }],
        },
      },
    ],
  });
  doorText(b, 'r1_1_door_e', 'This door will not open until the Storm Sentinel in this room is beaten.');
  // Both leaves of the way between the Landing and the engine: the fan stands on the engine's side.
  doorText(b, 'r1_2_door_e', 'This door is shut. A turbine in the Squall Engine room, on the other side, opens it. Cast Gale at the turbine.');
  doorText(b, 'r2_2_door_w', 'This door is shut. Cast Gale at the turbine in the south-west corner of this room to open it.');
  patch(b, F2.bellows, 2, 1, 2, 1, '!t.bellows', 'bridge', 'd04_bellows_a');
  patch(b, F2.bellows, 2, 5, 2, 1, 't.bellows', 'bridge', 'd04_bellows_b');
  patch(b, F2.engine, 2, 3, 2, 1, 't.engine_fan|d04.windlock', 'bridge', 'd04_engine_bridge');
  // The crystal (row 8) and the only cell in line with it (5, 15) are seven
  // rows apart: both fit on the screen once the camera rests on the south
  // wall, and a plain wand shot (about 5.5 tiles) still falls short.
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
          '........',
          '.D....S.',
          '........',
          '........',
          '..#..#..',
          '.k....h.',
          '........',
        ],
        legend: {
          ...FOES,
          D: ['link', { id: 'f3_down', map: 'd04_f2', spawn: 'f2_up', tile: 'stairs_down', out: 'e' }],
          S: ['sign', { id: 'd04_sign_log4', text: 'Log 4. Their fields turned to dust and their rivers dried up. Then their storms came through the gateway and blew around this tower.' }],
        },
      },
      {
        at: F3.loft,
        name: 'Beacon Loft',
        doors: { n: 'key' },
        rows: [
          'S.......',
          '.T....T.',
          '........',
          '........',
          'oooooooo',
          'o.###o.o',
          't..T#o.G',
        ],
        legend: {
          S: ['sign', { id: 'd04_sign_loft', text: 'Cast Flame at all three torches. Each torch goes out after 8 seconds. Cast Gale at the turbine to reach the third torch.' }],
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
          '........',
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
          S: ['sign', { id: 'd04_sign_log5', text: 'Last log. We closed the gateway with an Aetherstone. The people on the other side were left alone in the world we broke.' }],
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
          '..Z...............',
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
          Z: ['relic', { id: 'd04_relic', dungeon: 'd04' }],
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
  patch(b, F3.rime, 1, 2, 2, 1, '!t.rime_still,!d04.rime_gate', 'd04_wall', 'd04_rime_shutter', 1);
  // Weathercock Nook: raft and the ring islet (patch cells).
  const [rx, ry] = at(F3.nook, 5, 3);
  b.ent('raft', rx, ry, {}, 'd04_nook_raft');
  patch(b, F3.nook, 0, 0, 2, 1, ALWAYS, 'd04_floor2', 'd04_nook_islet');
  const [cx, cy] = at(F3.nook, 0, 0);
  b.ent('chest', cx, cy, { item: 'ring:haste' }, 'd04_ring');
  signPosts(b);
  return dressDungeon(b.done(), 'd04');
}

export default (): GameMap[] => [floor1(), floor2(), floor3()];
