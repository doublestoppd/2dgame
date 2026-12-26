// D05 - Buried Citadel (tier 3, spell: Lightning). Two floors, 22 rooms.
// An Aetherian power works buried under the dunes. Its relays, lifts and
// gates are dead until Lightning wakes them.
//
// FLOOR 1 (d05_f1, upper works)            FLOOR 2 (d05_f2, deep works)
//   y0  .    SEN  DEAD LIFT  .               y0  VAULT REST  [ENGINE CORE]
//   y1  SUMP FROZ TURB .     .               y1  COND  BUS   BRDG  LAND
//   y2  STOR CNTR HALL GUARD MAP             y2  TWIN  STORM REG   .
//   y3  .    .    GATE .     .
//
// KEY GRAPH (5 small keys, 5 key doors, safe in any door order)
//   K1 Store Room      - behind the block-and-plate gate (no key door)
//   K2 Map Room        - behind the Guard Post shutter   (no key door)
//   D1 Relay Hall north -> Turbine Gallery
//   D2 Frozen Works north -> Arc Sentinel            (D2 lies BEHIND D1)
//     Both K1 and K2 are reachable before either door, and with one key
//     the only door in reach is D1, so no order can strand a key.
//   The lift to floor 2 needs Lightning (won past D2), so floor 2 is only
//   reached after D1 and D2 are both open: no floor 2 key can be spent here.
//   K3 Bridge Circuit, K4 Regulator Room - both free on floor 2 (no key door)
//   D3 Main Bus west -> Conductor Room  (west feeder, flag d05.bus_w)
//   D4 Main Bus south -> Storm Turbine  (south feeder d05.bus_s, and K5)
//     With K3/K4 the only doors in reach are D3 and D4 (either order).
//   D5 Rest Junction west -> Vault (gateway key). The junction opens only
//     when BOTH feeders are live, i.e. after D3 and D4 are open, so K5 is
//     the only key left and D5 the only door left.
//
// PERSISTENCE: timed relays, plates, turbines and puzzle gates use `t.`
// flags (reset on entering the map; blocks reset too). Permanent: d05.lift
// (lift + shortcut door from the Dead Relay down to the Turbine Gallery),
// d05.bus_w / d05.bus_s (bus gate), d05.mini, d05.boss.
// Spells required: Gale (Turbine Gallery, Storm Turbine), Frost (Frozen
// Works, Regulator), Telekinesis (Conductor Room), Lightning (everything
// after the sentinel). Flame and Revelation are never required.

import type { GameMap } from '../../src/core/mapFormat';
import { buildFloor, type Legend } from '../lib/dungeon';
import { dressDungeon } from '../lib/decor';

const P: Legend[string] = ['tile', 'pillar'];
const M: Legend[string] = ['tile', 'machine'];
const mite: Legend[string] = ['enemy', { kind: 'd05_sand_mite' }];
const skitter: Legend[string] = ['enemy', { kind: 'd05_dune_skitter' }];
const wisp: Legend[string] = ['enemy', { kind: 'd05_spark_wisp' }];
const shell: Legend[string] = ['enemy', { kind: 'd05_shellback' }];
const turret: Legend[string] = ['enemy', { kind: 'd05_relay_turret' }];
const golem: Legend[string] = ['enemy', { kind: 'd05_citadel_golem' }];

function floor1(): GameMap {
  const b = buildFloor({
    id: 'd05_f1',
    name: 'Buried Citadel',
    dungeon: 'd05',
    theme: 'd05',
    grid: [5, 4],
    music: 'd05',
    rooms: [
      {
        at: [2, 3],
        name: 'Sand Gate',
        entry: { side: 's', map: 'overworld', spawn: 'from_d05' },
        doors: { n: 'open' },
        legend: {
          P,
          S: ['sign', { id: 'lore_gate', text: 'We built this citadel to take power from the other world. The power ran all eight gateways.' }],
        },
        rows: [
          '#......#',
          '.S......',
          '..P..P..',
          '........',
          '..P..P..',
          '........',
          '#......#',
        ],
      },
      {
        at: [2, 2],
        name: 'Relay Hall',
        doors: { w: 'open', e: 'open', n: 'key' },
        legend: {
          P,
          M,
          m: mite,
          S: ['sign', { text: 'Relay Hall. West: Counterweight Room. East: Guard Post. North: Turbine Gallery (small key).' }],
        },
        rows: [
          '.M.S..M.',
          '.P....P.',
          '..m.....',
          '........',
          '.....m..',
          '.P....P.',
          '........',
        ],
      },
      {
        at: [1, 2],
        name: 'Counterweight Room',
        doors: { w: 'cond:t.d05_cw' },
        legend: {
          x: ['plate', { flag: 't.d05_cw' }],
          s: skitter,
          S: ['sign', { text: 'Push the block onto the plate. The west gate stays open while the block is on it.' }],
        },
        // The block sits in a slot that is open only to the east, with the plate at its
        // closed end: the one push there is lands it on the plate and it can go no further.
        rows: [
          '...S....',
          '.#....#.',
          '........',
          '.....s..',
          '.###....',
          '.#xB....',
          '.###....',
        ],
      },
      {
        at: [0, 2],
        name: 'Store Room',
        legend: {
          P,
          k: ['chest', { item: 'key', id: 'key_store' }],
          c: ['chest', { item: 'crowns:30' }],
        },
        rows: [
          '........',
          '.PP.....',
          '.c......',
          '..k.....',
          '........',
          '.PP.....',
          '........',
        ],
      },
      {
        at: [3, 2],
        name: 'Guard Post',
        doors: { e: 'shutter' },
        legend: { s: skitter, m: mite },
        rows: [
          '........',
          '.o....o.',
          '....s...',
          '........',
          '..m.....',
          '.o...so.',
          '........',
        ],
      },
      {
        at: [4, 2],
        name: 'Map Room',
        legend: {
          k: ['chest', { item: 'key', id: 'key_map' }],
          c: ['chest', { item: 'map', id: 'chest_map' }],
          S: ['sign', { id: 'lore_map', text: 'The power came from the sky of the other world. When that sky cracked, we closed the gateways and told no one.' }],
        },
        rows: [
          '........',
          '...c..S.',
          '.##..##.',
          '......k.',
          '.##..##.',
          '........',
          '........',
        ],
      },
      {
        at: [2, 1],
        name: 'Turbine Gallery',
        doors: { w: 'open' },
        legend: {
          W: ['turbine', { flag: 't.d05_tg', timer: 8 }],
          V: ['turbine', { flag: 't.d05_tg2', timer: 8 }],
          w: wisp,
          S: ['sign', { text: 'Cast Gale at a turbine. A bridge appears over the pit for 8 seconds.' }],
        },
        rows: [
          '..oo...S',
          'V.oo..W.',
          '..oo....',
          '..oo....',
          '..oo.w..',
          '..oo....',
          '..oo....',
        ],
      },
      {
        at: [1, 1],
        name: 'Frozen Works',
        doors: { n: 'key', w: 'open' },
        legend: {
          g: golem,
          m: mite,
          S: ['sign', { text: 'Cast Frost at the crusher or the steam jet. It stops for 6 seconds, so you can walk past.' }],
        },
        rows: [
          '###..###',
          '###..###',
          '.#....S.',
          '........',
          '.#..m...',
          '.#...g..',
          '.#......',
        ],
      },
      {
        at: [0, 1],
        name: 'Coolant Sump',
        legend: {
          c: ['chest', { item: 'compass', id: 'chest_compass' }],
          d: ['chest', { item: 'crowns:40' }],
          S: ['sign', { text: 'This water flows too fast to cross. Cast Frost at it and walk over the ice before it melts.' }],
        },
        rows: [
          '...==...',
          '.d.==.S.',
          '...==...',
          '.c.==...',
          '...==...',
          '...==...',
          '...==...',
        ],
      },
      {
        at: [1, 0],
        name: 'Sentinel Chamber',
        doors: { e: 'shutter' },
        legend: {
          P,
          X: ['boss', { boss: 'd05_arc_sentinel', flag: 'd05.mini', id: 'arc_sentinel' }],
        },
        rows: [
          '........',
          '.P....P.',
          '....X...',
          '........',
          '........',
          '.P....P.',
          '........',
        ],
      },
      {
        at: [2, 0],
        name: 'Dead Relay',
        doors: { e: 'cond:t.d05_teach|d05.lift', s: 'cond:d05.lift' },
        legend: {
          G: ['chest', { item: 'spell:lightning', big: true, id: 'chest_spell' }],
          Z: ['conduit', { flag: 't.d05_teach', timer: 0, id: 'relay_teach' }],
          S: ['sign', { text: 'Cast Lightning at a relay to give it power. It works across a gap too. This relay opens the east door.' }],
        },
        rows: [
          '..S.....',
          '.G...oZ.',
          '.....oo.',
          '........',
          '........',
          '........',
          '........',
        ],
      },
      {
        at: [3, 0],
        name: 'Lift Shaft',
        legend: {
          Z: ['conduit', { flag: 'd05.lift', timer: 0, id: 'relay_lift' }],
          D: ['link', { id: 'f1_lift', map: 'd05_f2', spawn: 'f2_lift', tile: 'stairs_down', out: 'w' }],
          b: ['obstacle', { kind: 'barrier', weak: 'lightning', id: 'barrier_battery' }],
          F: ['chest', { item: 'fragment', id: 'chest_fragment' }],
          S: ['sign', { id: 'lore_lift', text: 'This lift goes down to the Deep Works. It only runs when the relay next to it has power.' }],
        },
        rows: [
          '........',
          '.S....Z.',
          '........',
          '......D.',
          '####b###',
          '........',
          '.F......',
        ],
      },
    ],
  });
  // Wind bridge over the gallery pit. Each bank has its own turbine (own flag:
  // timed devices must not share one, each runs its own clock).
  const tg = { x: 2 * 10 + 1, y: 1 * 9 + 1 };
  b.ent('patch', tg.x + 2, tg.y + 3, { cond: 't.d05_tg|t.d05_tg2', terrain: 0, tile: 'bridge' }, 'bridge_gallery', 2, 1);
  // The crusher guarding the keyed door of the Frozen Works, and a steam jet
  // in the only gap towards the sump (passable by timing, or frozen).
  const fw = { x: 1 * 10 + 1, y: 1 * 9 + 1 };
  b.ent('mechanism', fw.x + 3, fw.y + 1, { kind: 'crusher', damage: 2 }, 'crusher_works', 2, 1);
  b.ent('mechanism', fw.x + 1, fw.y + 3, { kind: 'jet', damage: 1 }, 'jet_works', 1, 1);
  // The lift only runs once its relay has power.
  for (const e of b.map.entities) {
    if (e.id === 'to_f1_lift') {
      e.props.cond = 'd05.lift';
      e.props.lockedText = 'The lift is dead. Cast Lightning at its relay.';
    }
    if (e.id === 'r2_0_door_s') e.props.text = 'This door opens when the lift has power.';
    if (e.id === 'r2_0_door_e') e.props.text = 'This door opens when the relay in this room has power.';
    if (e.id === 'r1_2_door_w') e.props.text = 'This gate opens while the block is on the plate.';
  }
  return dressDungeon(b.done(), 'd05');
}

function floor2(): GameMap {
  const b = buildFloor({
    id: 'd05_f2',
    name: 'Citadel Deep Works',
    dungeon: 'd05',
    theme: 'd05',
    grid: [4, 3],
    music: 'd05',
    rooms: [
      {
        at: [3, 1],
        name: 'Lift Landing',
        doors: { w: 'open' },
        legend: {
          P,
          U: ['link', { id: 'f2_lift', map: 'd05_f1', spawn: 'f1_lift', tile: 'stairs', out: 'e' }],
          h: shell,
          S: ['sign', { text: 'Copper Shellbacks are armoured. Cast Lightning at one. Its armour is gone for 5 seconds, so strike it then.' }],
        },
        rows: [
          '........',
          '.S..h...',
          '..P.....',
          '.....U..',
          '..P.....',
          '.h......',
          '........',
        ],
      },
      {
        at: [2, 1],
        name: 'Bridge Circuit',
        doors: { w: 'open', s: 'open' },
        legend: {
          Z: ['conduit', { flag: 't.d05_br', timer: 6 }],
          Y: ['conduit', { flag: 't.d05_br2', timer: 6 }],
          k: ['chest', { item: 'key', id: 'key_bridge' }],
          w: wisp,
          S: ['sign', { text: 'Cast Lightning at a relay. A bridge appears over the pit for 6 seconds.' }],
        },
        rows: [
          '....Yoo.',
          '.k...ooZ',
          '.....oo.',
          '.....oo.',
          '..w..oo.',
          '.....ooS',
          '.....oo.',
        ],
      },
      {
        at: [2, 2],
        name: 'Regulator Room',
        legend: {
          Z: ['conduit', { flag: 't.d05_regp', timer: 7 }],
          g: ['door', { lock: 'cond', cond: 't.d05_reg,t.d05_regp|t.d05_regin', text: 'This gate opens when the regulator is frozen and the relay has power.', id: 'gate_reg' }],
          x: ['plate', { flag: 't.d05_regin', latch: true }],
          k: ['chest', { item: 'key', id: 'key_reg' }],
          m: mite,
          S: ['sign', { text: 'Cast Frost at the spinning regulator. While it is frozen, cast Lightning at the relay. Then the gate opens.' }],
        },
        rows: [
          '..S.....',
          '......Z.',
          '........',
          '####g###',
          '....x...',
          '.k....m.',
          '........',
        ],
      },
      {
        at: [1, 1],
        name: 'Main Bus',
        doors: { w: 'key', s: 'key', n: 'cond:d05.bus_w,d05.bus_s' },
        legend: {
          P,
          M,
          g: golem,
          h: shell,
          S: ['sign', { text: 'Main Bus. The north gate opens when two relays have power. One is in the west room and one is in the south room.' }],
        },
        rows: [
          '.M.S..M.',
          '.P....P.',
          '..g.....',
          '........',
          '.....h..',
          '.P....P.',
          '........',
        ],
      },
      {
        at: [0, 1],
        name: 'Conductor Room',
        doors: { s: 'open' },
        legend: {
          g: ['door', { lock: 'cond', cond: 't.d05_cplate', text: 'This gate opens while the heavy block is on the plate.', id: 'gate_cond' }],
          Z: ['conduit', { flag: 'd05.bus_w', timer: 0, id: 'feeder_w' }],
          x: ['plate', { flag: 't.d05_cplate' }],
          m: mite,
          S: ['sign', { text: 'This block is too heavy to push. Stand next to it and cast Telekinesis. It slides over the pit onto the plate.' }],
        },
        rows: [
          '..S...gZ',
          '......##',
          '...m....',
          '........',
          '......##',
          '.H..oox#',
          '......##',
        ],
      },
      {
        at: [0, 2],
        name: 'Twin Relay Cache',
        legend: {
          A: ['conduit', { flag: 't.d05_ta', timer: 3.5 }],
          Z: ['conduit', { flag: 't.d05_tb', timer: 3.5 }],
          g: ['door', { lock: 'cond', cond: 't.d05_ta,t.d05_tb|t.d05_tin', text: 'This gate opens while both relays have power.', id: 'gate_twin' }],
          x: ['plate', { flag: 't.d05_tin', latch: true }],
          R: ['chest', { item: 'ring:vigor', id: 'chest_ring' }],
          S: ['sign', { text: 'Cast Lightning at both relays. Each one keeps its power for only 3.5 seconds.' }],
        },
        rows: [
          '.S......',
          'A......Z',
          '........',
          '####g###',
          '....x...',
          '..R.....',
          '........',
        ],
      },
      {
        at: [1, 2],
        name: 'Storm Turbine',
        legend: {
          W: ['turbine', { flag: 't.d05_st', timer: 5 }],
          Z: ['conduit', { flag: 'd05.bus_s', timer: 0, id: 'feeder_s' }],
          k: ['chest', { item: 'key', id: 'key_storm' }],
          t: turret,
          S: ['sign', { text: 'Cast Gale at the turbine. A bridge appears for 5 seconds. Cast Lightning at the relay on the south side to keep the bridge.' }],
        },
        rows: [
          '.......S',
          '.W......',
          '........',
          'oooooooo',
          'oooooooo',
          '...t....',
          '.k....Z.',
        ],
      },
      {
        at: [1, 0],
        name: 'Rest Junction',
        doors: { e: 'boss', w: 'key' },
        legend: {
          R: ['rest', { id: 'rest_d05' }],
          S: ['sign', { id: 'lore_rest', text: 'Last log. The people of the other world are ordinary people, like us. Their land is breaking apart and they have less of it every year.' }],
          V: ['sign', { id: 'lore_rest2', text: 'One day they may come here to find a new home. We broke their world and did nothing to help them.' }],
          W: ['sign', { id: 'hint_engine', text: 'Lightning does not hurt the engine. Give power to two of the four corner relays at once and it opens. Later it needs three, then four.' }],
          P,
        },
        rows: [
          '........',
          '.S.V..R.',
          '........',
          '........',
          '..P.....',
          '......W.',
          '........',
        ],
      },
      {
        at: [0, 0],
        name: 'Vault',
        legend: {
          P,
          K: ['chest', { item: 'bosskey', big: true, id: 'chest_bosskey' }],
          g: golem,
          h: shell,
        },
        rows: [
          '........',
          '.PP..h..',
          '........',
          '..K.....',
          '........',
          '.PP..g..',
          '........',
        ],
      },
      {
        at: [2, 0],
        span: [2, 1],
        name: 'Engine Core',
        legend: {
          P,
          A: ['conduit', { flag: 't.d05_core1', timer: 10, id: 'core1' }],
          B: ['conduit', { flag: 't.d05_core2', timer: 10, id: 'core2' }],
          C: ['conduit', { flag: 't.d05_core3', timer: 10, id: 'core3' }],
          D: ['conduit', { flag: 't.d05_core4', timer: 10, id: 'core4' }],
          X: ['boss', { boss: 'd05_living_engine', dungeon: 'd05', flag: 'd05.boss', id: 'living_engine' }],
          Q: ['relic', { dungeon: 'd05', id: 'relic_d05' }],
        },
        rows: [
          '...A..........C...',
          '........X.........',
          '..................',
          '................Q.',
          '......P....P......',
          '..................',
          '...B..........D...',
        ],
      },
    ],
  });
  // Timed bridge over the pit of the Bridge Circuit.
  const br = { x: 2 * 10 + 1, y: 1 * 9 + 1 };
  b.ent('patch', br.x + 5, br.y + 3, { cond: 't.d05_br|t.d05_br2', terrain: 0, tile: 'bridge' }, 'bridge_circuit', 2, 1);
  // The regulator: a spinning blade that only Frost can hold still.
  const rg = { x: 2 * 10 + 1, y: 2 * 9 + 1 };
  b.ent('mechanism', rg.x + 1, rg.y + 1, { kind: 'blade', flag: 't.d05_reg', damage: 2 }, 'regulator', 1, 1);
  // Storm Turbine span: held by the turbine, locked for good by the feeder.
  const st = { x: 1 * 10 + 1, y: 2 * 9 + 1 };
  b.ent('patch', st.x + 4, st.y + 3, { cond: 't.d05_st|d05.bus_s', terrain: 0, tile: 'bridge_v' }, 'bridge_storm', 1, 2);
  for (const e of b.map.entities) {
    if (e.id === 'r1_1_door_n') e.props.text = 'This gate opens when the west relay and the south relay both have power.';
  }
  return dressDungeon(b.done(), 'd05');
}

export default (): GameMap[] => [floor1(), floor2()];
