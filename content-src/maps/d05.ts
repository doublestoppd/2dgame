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
          S: ['sign', { id: 'lore_gate', text: 'Citadel of the Deep Current. Here we drew power from the seam between worlds and sent it to all eight gateways.' }],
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
          S: ['sign', { text: 'Relay hall. West: counterweights. East: guard post. North: turbine gallery (keyed).' }],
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
          S: ['sign', { text: 'The store room gate stays open only while a weight rests on the plate.' }],
        },
        rows: [
          '...S....',
          '.#....#.',
          '...B....',
          '.....s..',
          '.#......',
          '.x..B...',
          '........',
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
          S: ['sign', { id: 'lore_map', text: 'The other world was fair once. We drank its sky to light our halls. When it cracked, we sealed the gates and looked away.' }],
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
          S: ['sign', { text: 'Wind bridge. Spin a turbine and cross before it slows.' }],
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
          S: ['sign', { text: 'Press works. The crusher never rests. Bitter cold will hold it still a while.' }],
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
          S: ['sign', { text: 'Coolant race. Do not wade: the flow drags. Ice will bear your weight for a moment.' }],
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
          S: ['sign', { text: 'Relays wake when struck by lightning. Face one, even across a gap, and loose a bolt.' }],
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
          S: ['sign', { id: 'lore_lift', text: 'Lift to the deep works. Engine crews only. If the lift is dead, wake its relay.' }],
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
      e.props.lockedText = 'The lift is dead. Its relay hums, waiting for power.';
    }
    if (e.id === 'r2_0_door_s') e.props.text = 'A service hatch. It opens when the lift has power.';
    if (e.id === 'r2_0_door_e') e.props.text = 'Sealed. The relay beside it is dark.';
    if (e.id === 'r1_2_door_w') e.props.text = 'The gate needs a weight on the plate.';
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
          S: ['sign', { text: 'Copper shells shrug off the wand. Overload them with lightning, then strike.' }],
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
          S: ['sign', { text: 'Bridge relay. Power fades in six breaths. Cross quickly.' }],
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
          g: ['door', { lock: 'cond', cond: 't.d05_reg,t.d05_regp|t.d05_regin', text: 'The regulator must be held still AND the relay powered.', id: 'gate_reg' }],
          x: ['plate', { flag: 't.d05_regin', latch: true }],
          k: ['chest', { item: 'key', id: 'key_reg' }],
          m: mite,
          S: ['sign', { text: 'Regulator. Cool it before powering the gate, or the gate will not answer.' }],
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
          S: ['sign', { text: 'Main bus. The engine gate opens when both feeders are live: west and south.' }],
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
          g: ['door', { lock: 'cond', cond: 't.d05_cplate', text: 'The shutter lifts when the circuit is closed by a conductor.', id: 'gate_cond' }],
          Z: ['conduit', { flag: 'd05.bus_w', timer: 0, id: 'feeder_w' }],
          x: ['plate', { flag: 't.d05_cplate' }],
          m: mite,
          S: ['sign', { text: 'A copper slug closes the circuit. Too heavy for hands: hurl it over the gap with the mind.' }],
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
          g: ['door', { lock: 'cond', cond: 't.d05_ta,t.d05_tb|t.d05_tin', text: 'Both relays must be live at the same moment.', id: 'gate_twin' }],
          x: ['plate', { flag: 't.d05_tin', latch: true }],
          R: ['chest', { item: 'ring:vigor', id: 'chest_ring' }],
          S: ['sign', { text: 'Twin relays. Each holds a charge for a few breaths only.' }],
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
          S: ['sign', { text: 'The span holds while the turbine spins. Wake the south feeder to lock it for good.' }],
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
          S: ['sign', { id: 'lore_rest', text: 'Engine log, last entry: The one called Vaelkor was a child there when the sky failed. His people starve in the dark we left them.' }],
          V: ['sign', { id: 'lore_rest2', text: 'He does not come to burn Aldermere. He comes to take it, as a home for those we abandoned. We gave him the reason.' }],
          W: ['sign', { id: 'hint_engine', text: 'Warning: the engine drinks any lightning thrown at it. Only its four relays can choke it. Wake two at once. It will learn, and need more.' }],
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
    if (e.id === 'r1_1_door_n') e.props.text = 'The engine gate. Both feeders must be live: west and south.';
  }
  return dressDungeon(b.done(), 'd05');
}

export default (): GameMap[] => [floor1(), floor2()];
