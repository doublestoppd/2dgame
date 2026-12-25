// D07 - Shattered Fortress (tier 4, spell: Blink). Three floors, 25 rooms.
//
// An Aetherian military works on the volcano: the wardens who guarded the
// gateways learned here to fold distance. The gateway has torn the place so
// bridges end in mid-air and floors come and go.
//
// FLOW
//   1F Bastion  : Gatehouse -> Muster Hall (hub). West wing = Barracks (fight,
//                 key 1), Armoury (block + plate, key 2), Cinder Cellar (shoot the
//                 switch, map). East wing (key door) = Forge Walk (steam jets),
//                 Vault (compass) and, once Blink is known, the Sundered Cell
//                 (heart fragment). North (key door) = Broken Stair up to 2F.
//   2F Ramparts : Landing (hub). Counterweight Vault (Telekinesis, key 3),
//                 Drill Yard (fight). Key door -> Knight's Hall (miniboss Rift
//                 Knight) -> Thin Place (BLINK chest + safe 1-tile gap) ->
//                 Broken Bridge (2-tile gaps, key 4) -> Magma Span (barrier,
//                 lava gaps, Lightning-powered vanishing platform, key 5) ->
//                 key door -> Upper Landing (stairs to 3F). Second key door ->
//                 Signal Room (hidden Nimble Ring via Revelation + a switch
//                 that opens a permanent shortcut back to the Drill Yard).
//   3F Keep     : Arrival -> Collapsing Gallery (Gale lifts + Blink) -> Ember
//                 Shrine (Blink + Flame beacons) -> Hall of the Severed (rest,
//                 switch = permanent shortcut to Arrival, boss door). West:
//                 Blade Gallery (Frost + Blink, key 6) -> key door -> Warden's
//                 Vault (gateway key) -> boss: Severed Titan + relic.
//
// KEY GRAPH (6 keys, 6 key doors; safe in every order of opening)
//   Rule used: whenever a key door becomes reachable, a key for it is already
//   reachable without opening any further key door, and no key ever sits
//   behind a key door. So keys held + keys still free >= doors still shut,
//   whatever the player opens first.
//     K1 Barracks, K2 Armoury        (free on 1F)   -> D1 east wing, D2 stairs (1F)
//     K3 Counterweight Vault         (free on 2F)   -> D3 Knight's Hall (2F)
//     K4 Broken Bridge, K5 Magma Span (after Blink) -> D4 Signal Room, D5 Upper Landing
//     K6 Blade Gallery               (free on 3F)   -> D6 Warden's Vault (3F)
//   Nothing behind D1 or D4 is required, and neither hides a key, so spending
//   keys there (or skipping them) never strands anyone.
//
// STATE: puzzle flags are `t.` (reset on entry). Permanent: opened doors and
// chests (automatic), dissolved barrier, `d07.knight`, `d07.boss`, the Barracks
// garrison (`d07.bar_a..c`),
// `d07.f2_short` (2F shortcut), `d07.keep_gate` (3F shortcut to the boss hall).
// Every pit / lava gap can be crossed in both directions with Blink alone or
// has its turbine / conduit on both banks; vanishing floors drop you back on
// the last solid ground at no cost.

import type { GameMap } from '../../src/core/mapFormat';
import type { Props } from '../lib/builder';
import { buildFloor, type Legend } from '../lib/dungeon';
import { dressDungeon } from '../lib/decor';

const en = (kind: string): [string, Props] => ['enemy', { kind }];
const sign = (text: string): [string, Props] => ['sign', { text }];
const chest = (item: string, id: string, extra: Props = {}): [string, Props] => ['chest', { item, id, ...extra }];
const BASE: Legend = {
  c: en('d07_slag_crawler'),
  b: en('d07_cinder_bat'),
  t: en('d07_rift_turret'),
  g: en('d07_bastion_guard'),
  m: en('d07_magma_golem'),
  n: en('d07_seam_mite'),
  P: ['tile', 'pillar'],
};
const lg = (extra: Legend = {}): Legend => ({ ...BASE, ...extra });
/** World tile of interior cell (rx, ry) of the room whose top-left grid cell is (cx, cy). */
const at = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

function floor1(): GameMap {
  const b = buildFloor({
    id: 'd07_f1',
    name: 'Shattered Fortress - Bastion',
    dungeon: 'd07',
    theme: 'd07',
    grid: [4, 3],
    music: 'd07',
    rooms: [
      {
        at: [1, 2], name: 'Gatehouse', entry: { side: 's', map: 'overworld', spawn: 'from_d07' }, doors: { n: 'open' },
        rows: [
          '........',
          '.P....P.',
          '..S.....',
          '........',
          '.P....P.',
          '........',
          '........',
        ],
        legend: lg({ S: sign('We trained the wardens of the gateways in this fortress. They learned the Blink spell here.') }),
      },
      {
        at: [1, 1], name: 'Muster Hall', doors: { e: 'key', n: 'key' },
        rows: [
          '........',
          '.P....P.',
          '..c.....',
          '........',
          '.....c..',
          '.P....P.',
          '........',
        ],
        legend: lg(),
      },
      {
        at: [0, 1], name: 'Barracks', doors: { e: 'shutter', n: 'shutter', s: 'shutter' },
        rows: [
          '...,....',
          '.##..##.',
          '.1....2.',
          '........',
          '.3....k.',
          '.##..##.',
          '........',
        ],
        // The Barracks is crossed several times (Armoury north, Cellar south): its garrison stays
        // beaten for good, so the shutters only ever trap the hero once.
        legend: lg({
          k: chest('key', 'f1_key_barracks'),
          1: ['enemy', { kind: 'd07_rift_turret', flag: 'd07.bar_a', id: 'f1_bar_turret' }],
          2: ['enemy', { kind: 'd07_slag_crawler', flag: 'd07.bar_b', id: 'f1_bar_crawler_a' }],
          3: ['enemy', { kind: 'd07_slag_crawler', flag: 'd07.bar_c', id: 'f1_bar_crawler_b' }],
        }),
      },
      {
        // Push the block left, then down twice onto the plate: the vault opens.
        at: [0, 0], name: 'Armoury',
        rows: [
          '#....k.#',
          '###G####',
          '........',
          '..B..o..',
          '.....o..',
          '.x...o..',
          '........',
        ],
        legend: lg({ k: chest('key', 'f1_key_armoury'), G: ['door', { lock: 'cond', cond: 't.f1_arm', text: 'This gate opens while a block is on the plate.', id: 'f1_arm_gate' }], x: ['plate', { flag: 't.f1_arm', id: 'f1_arm_plate' }] }),
      },
      {
        // The crystal sits out in the slag: only a wand bolt reaches it.
        at: [0, 2], name: 'Cinder Cellar',
        rows: [
          '........',
          'LL......',
          'sLL..LLL',
          'LLL..LLL',
          '####G###',
          '..c...q.',
          '........',
        ],
        legend: lg({ s: ['switch', { flag: 't.f1_sw', id: 'f1_cellar_switch' }], G: ['door', { lock: 'cond', cond: 't.f1_sw', text: 'This gate is shut. Use a wand shot on the crystal across the lava.', id: 'f1_cellar_gate' }], q: chest('map', 'f1_map') }),
      },
      {
        // Steam jets on a rhythm; the east ledge needs Blink (2-tile gap).
        at: [2, 1], name: 'Forge Walk', doors: { n: 'open', e: 'open' },
        rows: [
          '#....#o.',
          '#....#o.',
          '#....#o.',
          '.....oo.',
          '.....#o.',
          '.S...#o.',
          '...n.#o.',
        ],
        legend: lg({ S: sign('Forge log. The heat of the volcano powers this gateway. If the gateway ever opens again, the volcano will grow hotter too.') }),
      },
      {
        at: [2, 0], name: 'Forge Vault',
        rows: [
          '........',
          '.P.q..P.',
          '........',
          '...m....',
          '........',
          '.P....P.',
          '........',
        ],
        legend: lg({ q: chest('compass', 'f1_compass') }),
      },
      {
        // Optional: come back with Blink.
        at: [3, 1], name: 'Sundered Cell',
        rows: [
          '........',
          '.oooooo.',
          '.oo..oo.',
          '.oo.qoo.',
          '.oo..oo.',
          '.oooooo.',
          '........',
        ],
        legend: lg({ q: chest('fragment', 'f1_fragment') }),
      },
      {
        at: [1, 0], name: 'Broken Stair',
        rows: [
          '...U....',
          '........',
          '.b....b.',
          '........',
          '.oo..oo.',
          '........',
          '........',
        ],
        legend: lg({ U: ['link', { id: 'up_a', map: 'd07_f2', spawn: 'down_a', tile: 'stairs', out: 's' }] }),
      },
    ],
  });
  b.ent('mechanism', ...at(2, 1, 1, 1), { kind: 'jet', damage: 2 }, 'f1_forge_jets', 4, 1);
  return dressDungeon(b.done(), 'd07');
}

function floor2(): GameMap {
  const b = buildFloor({
    id: 'd07_f2',
    name: 'Shattered Fortress - Ramparts',
    dungeon: 'd07',
    theme: 'd07',
    grid: [4, 3],
    music: 'd07',
    rooms: [
      {
        at: [1, 2], name: 'Rampart Landing', doors: { n: 'key', w: 'open' },
        rows: [
          '........',
          '.P....P.',
          '........',
          '........',
          '...W..S.',
          '.P....P.',
          '........',
        ],
        legend: lg({
          W: ['link', { id: 'down_a', map: 'd07_f1', spawn: 'up_a', tile: 'stairs_down', out: 's' }],
          S: sign("Ramparts. West: Counterweight Vault. East: Drill Yard. North: Knight's Hall (small key)."),
        }),
      },
      {
        // Telekinesis: draw the counterweight over the trench onto the plate.
        at: [0, 2], name: 'Counterweight Vault',
        rows: [
          '..k.#...',
          '....#...',
          '##G##...',
          '........',
          '.....S..',
          '.x.oo.H.',
          '........',
        ],
        legend: lg({
          k: chest('key', 'f2_key_vault'),
          G: ['door', { lock: 'cond', cond: 't.f2_cw', text: 'This gate opens while the heavy block is on the plate.', id: 'f2_cw_gate' }],
          x: ['plate', { flag: 't.f2_cw', id: 'f2_cw_plate' }],
          S: sign('This block is too heavy to push. Stand west of the plate, face the block and cast Telekinesis. It pulls the block onto the plate.'),
        }),
      },
      {
        at: [2, 2], name: 'Drill Yard', doors: { w: 'shutter', n: 'cond:flag:d07.f2_short' },
        rows: [
          '........',
          '.c....t.',
          '........',
          '....m...',
          '........',
          '.S....q.',
          '........',
        ],
        legend: lg({
          q: chest('crowns:40', 'f2_crowns'),
          S: sign("Wardens' orders. We closed the eight gateways with eight Aetherstones. We did not help the people on the other side."),
        }),
      },
      {
        at: [1, 1], name: "Knight's Hall", doors: { w: 'shutter' },
        rows: [
          '........',
          '.P....P.',
          '........',
          '....K...',
          '........',
          '.P....P.',
          '........',
        ],
        legend: lg({ K: ['boss', { boss: 'd07_rift_knight', flag: 'd07.knight', id: 'rift_knight' }] }),
      },
      {
        // Safe teaching room: the spell, then one 1-tile gap, nothing hostile.
        at: [0, 1], name: 'Thin Place', doors: { n: 'open' },
        rows: [
          '........',
          '........',
          'oooooooo',
          '........',
          '.S.q....',
          '........',
          '........',
        ],
        legend: lg({
          q: chest('spell:blink', 'f2_blink', { big: true }),
          S: sign('Face the pit and cast Blink to cross it. Blink cannot take you through walls or doors.'),
        }),
      },
      {
        // Two-tile gaps: north from the entry strip, then west to the key.
        at: [0, 0], name: 'Broken Bridge', doors: { e: 'open' },
        rows: [
          'k..oo...',
          '...oo.b.',
          'ooooo...',
          'ooooo...',
          'oooooooo',
          'oooooooo',
          'ooo.....',
        ],
        legend: lg({ k: chest('key', 'f2_key_bridge') }),
      },
      {
        // Barrier, lava gaps, and a platform that only exists while one of
        // the two conduits (one on each bank) holds a Lightning charge.
        at: [1, 0], span: [2, 1], name: 'Magma Span', doors: { e: 'key', s1: 'key' },
        rows: [
          'LLLLLLLLLLLLLLLLLL',
          'LLLLLL.CLLLLLLLLLL',
          '..#.LL..LLLLLL..E.',
          '..X.LL..LLLLLL....',
          '..#.LL..LLLLLL.g.k',
          'LLLLLLLLLLLLLL.LLL',
          'LLLLLLLLLLLLLL.LLL',
        ],
        legend: lg({
          X: ['obstacle', { kind: 'barrier', weak: 'blink', id: 'f2_barrier' }],
          C: ['conduit', { flag: 't.f2_pa', timer: 6, id: 'f2_conduit_w' }],
          E: ['conduit', { flag: 't.f2_pb', timer: 6, id: 'f2_conduit_e' }],
          k: chest('key', 'f2_key_span'),
        }),
      },
      {
        at: [2, 1], name: 'Signal Room',
        rows: [
          '........',
          '.g....g.',
          '........',
          '.S.s..q.',
          '........',
          '........',
          '........',
        ],
        legend: lg({
          s: ['switch', { flag: 'd07.f2_short', once: true, id: 'f2_short_switch' }],
          q: chest('ring:nimble', 'f2_ring', { hidden: true }),
          S: sign('A closed gateway can open again while another is open. All eight must be closed. A chest is hidden in this room. Cast Revelation to see it.'),
        }),
      },
      {
        at: [3, 0], name: 'Upper Landing',
        rows: [
          '....U...',
          '........',
          '........',
          '........',
          '.S......',
          '..n..n..',
          '........',
        ],
        legend: lg({
          U: ['link', { id: 'up_b', map: 'd07_f3', spawn: 'down_b', tile: 'stairs', out: 's' }],
          S: sign('Closing all eight gateways does not stop the other world from falling apart. That can only be done from inside it, at the Nexus.'),
        }),
      },
    ],
  });
  b.ent('patch', ...at(1, 0, 10, 2), { cond: 't.f2_pa|t.f2_pb', terrain: 0, tile: 'bridge' }, 'f2_span_platform', 2, 3);
  b.ent('enemy', ...at(1, 0, 9, 0), { kind: 'd07_cinder_bat' }, 'f2_span_bat_a');
  b.ent('enemy', ...at(1, 0, 12, 6), { kind: 'd07_cinder_bat' }, 'f2_span_bat_b');
  b.ent('mechanism', ...at(3, 0, 0, 2), { kind: 'jet', damage: 2 }, 'f2_landing_jets', 8, 1);
  return dressDungeon(b.done(), 'd07');
}

function floor3(): GameMap {
  const b = buildFloor({
    id: 'd07_f3',
    name: "Shattered Fortress - Titan's Keep",
    dungeon: 'd07',
    theme: 'd07',
    grid: [3, 4],
    music: 'd07',
    rooms: [
      {
        at: [1, 3], name: 'Keep Stair', doors: { e: 'open', n: 'cond:flag:d07.keep_gate' },
        rows: [
          '........',
          '.P....P.',
          '........',
          '..W.....',
          '........',
          '.P..S.P.',
          '........',
        ],
        legend: lg({
          W: ['link', { id: 'down_b', map: 'd07_f2', spawn: 'up_b', tile: 'stairs_down', out: 's' }],
          S: sign('The eight Aetherstones were made for one wand. A wand that holds all eight can steady the Nexus.'),
        }),
      },
      {
        // Gale wakes a lift for 6 s (a turbine on each side). Blink onto it,
        // then Blink again to the far ledge.
        at: [2, 3], name: 'Collapsing Gallery', doors: { n: 'open' },
        rows: [
          'oooY..oo',
          '..oooooo',
          '..oooooo',
          '..oooooo',
          '..oooooo',
          'SYoooooo',
          '..oooooo',
        ],
        legend: lg({
          Y: ['turbine', { flag: 't.f3_ta', timer: 6 }],
          S: sign('Cast Gale at the turbine. A platform appears over the pit for 6 seconds. Blink onto it, then Blink north to the ledge.'),
        }),
      },
      {
        // Blink over the lava to the beacon ledge, light both with Flame.
        at: [2, 2], name: 'Ember Shrine', doors: { w: 'cond:t.f3_beacons' },
        rows: [
          'F......F',
          '##LLLL##',
          'LLLLLLLL',
          '........',
          '..S..c..',
          '.c......',
          '........',
        ],
        legend: lg({
          F: ['torch', { flag: 't.f3_beacons' }],
          S: sign('Blink north over the lava to the ledge. Cast Flame at both torches there. Then the west door opens.'),
        }),
      },
      {
        at: [1, 2], name: 'Hall of the Severed', doors: { n: 'boss', w: 'open' },
        rows: [
          '........',
          '.P....P.',
          '..R.....',
          '........',
          '.....s..',
          '.PS...P.',
          '........',
        ],
        legend: lg({
          R: ['rest', { id: 'f3_rest' }],
          s: ['switch', { flag: 'd07.keep_gate', once: true, id: 'f3_gate_switch' }],
          S: sign('Last log. We could have helped the other world. We closed the gateways instead. We hope that someone does better than we did.'),
        }),
      },
      {
        // Frost stills the blade on the key ledge; Blink over the lava while
        // it sleeps. Steam jets guard the way to the vault door.
        at: [0, 2], name: 'Blade Gallery', doors: { n: 'key' },
        rows: [
          'k.LL....',
          '..LL....',
          '#####..#',
          '........',
          '..c.....',
          '......S.',
          '........',
        ],
        legend: lg({
          k: chest('key', 'f3_key_blades'),
          S: sign('Cast Frost at the blade across the lava. It stops for 6 seconds. Blink over the lava while it is stopped.'),
        }),
      },
      {
        // A crusher line bars the chest: still it with Frost or Blink over it.
        at: [0, 1], name: "Warden's Vault",
        rows: [
          '...q....',
          '........',
          '........',
          '.g....g.',
          '........',
          '.P.t..P.',
          '........',
        ],
        legend: lg({ q: chest('bosskey', 'f3_bosskey', { big: true }) }),
      },
      {
        at: [1, 0], span: [2, 2], name: 'Severed Gate',
        rows: [
          'oo..............oo',
          'o................o',
          '..................',
          '..................',
          '..................',
          '.........Z........',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..............A...',
          'o................o',
          'oo..............oo',
        ],
        legend: lg({
          Z: ['boss', { boss: 'd07_severed_titan', dungeon: 'd07', flag: 'd07.boss', id: 'severed_titan' }],
          A: ['relic', { dungeon: 'd07', id: 'd07_relic' }],
        }),
      },
    ],
  });
  // The two turbines of the gallery need their own flags (each runs its own timer).
  const tb = b.map.entities.find((e) => e.type === 'turbine' && e.x === at(2, 3, 3, 0)[0] && e.y === at(2, 3, 3, 0)[1]);
  if (tb) tb.props.flag = 't.f3_tb';
  b.ent('patch', ...at(2, 3, 4, 3), { cond: 't.f3_ta|t.f3_tb', terrain: 0, tile: 'bridge' }, 'f3_lift', 2, 1);
  b.ent('enemy', ...at(2, 3, 6, 2), { kind: 'd07_cinder_bat' }, 'f3_gallery_bat');
  b.ent('mechanism', ...at(0, 2, 1, 0), { kind: 'blade', damage: 2 }, 'f3_blade', 1, 2);
  b.ent('mechanism', ...at(0, 2, 5, 2), { kind: 'jet', damage: 2 }, 'f3_blade_jets', 2, 1);
  b.ent('mechanism', ...at(0, 1, 0, 2), { kind: 'crusher', damage: 2 }, 'f3_vault_crusher', 8, 1);
  return dressDungeon(b.done(), 'd07');
}

export default (): GameMap[] => [floor1(), floor2(), floor3()];
