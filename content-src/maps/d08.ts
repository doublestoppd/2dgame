// D08 - Fractured Temple (tier 4, spell: Rift). Three floors, 25 rooms.
//
// The temple stands in two worlds at once. Rift flips the whole floor between
// phase A (our world, every floor starts here) and phase B (the far world).
// Safety rules used by every phase puzzle here:
//   * Rift fizzles if the caster would end up in a wall or over a pit, and it
//     can always be cast again on the same spot, so a shift can be undone
//     wherever it was made. Nothing in phase B closes behind the player.
//   * Footing made by a patch is "soft": falling there costs nothing.
//   * Blocks cannot leave their rooms: a doorway of a block room has a puddle
//     in front of it (a block cannot rest in shallows) and, where a block
//     could otherwise be slid along the door's line, a pillar. No plate that
//     holds a bridge can have its block pulled away from the far bank.
//     (tests/d08_solver.test.ts searches every state for traps.)
//   * Puzzle flags are `t.` (reset on entry) except the one shortcut
//     `d08.f3_power` (storm bridge on floor 3) and the three wardens of the
//     Warded Cell (`d08.ward1..3`), which stay defeated.
//
// KEY GRAPH (6 small keys, strictly linear: only ONE locked small-key door is
// ever reachable at a time, and its key is always found in front of it):
//   F1  key 1  Split Gallery (block on plate)    -> door 1  Hall of Echoes, east
//       key 2  Storm Vault (behind door 1)       -> door 2  Lantern Court, north (behind door 1)
//   F2  key 3  Weighing Room (no doors)          -> door 3  Chapel of Echoes, north (to the miniboss)
//       key 4  Twin Hall (behind door 3, Rift)   -> door 4  Warded Cell, west (behind door 3)
//   F3  key 5  Hall of Weights (no doors)        -> door 5  Sundered Nave, north
//       key 6  Frozen Moment (behind door 5)     -> door 6  Gallery of Halves, north (behind door 5)
//   Gateway key: Keeper's Vault (behind door 6) -> boss door in the Last Vigil.
// Stairs to floor 2 are behind door 2 and stairs to floor 3 behind door 4, so
// a key can never be spent on a "later" door.
//
// Spells: Rift is won from the Betweenwalker (floor 2). Earlier spells are
// combined in: Drowned Cell (Frost), Storm Vault (Lightning), Chapel (golem
// armour: Lightning), Weighing Room (Telekinesis), Sealed Reliquary (Rift +
// Flame), Hall of Weights (Rift + Telekinesis), Crossing of Storms (Rift +
// Lightning), Frozen Moment (Rift + Frost), Keeper's Vault ring (Rift +
// Revelation, optional). Blink is never needed.

import type { GameMap } from '../../src/core/mapFormat';
import type { MapBuilder, Props } from '../lib/builder';
import { buildFloor, CELL_H, CELL_W, type FloorSpec, type Legend, type RoomSpec } from '../lib/dungeon';
import { dressDungeon } from '../lib/decor';

/** A cell whose terrain changes while a condition holds. */
interface PatchCell {
  /** Built-in character drawn underneath ('.' floor, 'o' pit, '=' current). */
  base: string;
  /** One or more patches; later ones win when several are active. */
  on: { cond: string; terrain: number; tile: string }[];
  /** Optional extra entity on the same cell. */
  ent?: [string, Props];
}

const WALL = 'd08_wall';
/** Phase characters available in every room of this dungeon. */
const PHASE: Record<string, PatchCell> = {
  b: { base: 'o', on: [{ cond: 'phase:b', terrain: 0, tile: 'bridge' }] }, // bridge whole only in the far world
  A: { base: '.', on: [{ cond: 'phase:a', terrain: 1, tile: WALL }] }, // wall only in our world
  Z: { base: '.', on: [{ cond: 'phase:b', terrain: 1, tile: WALL }] }, // wall only in the far world
  v: { base: '.', on: [{ cond: 'phase:b', terrain: 4, tile: 'void' }] }, // floor missing in the far world
};

type Room = RoomSpec & { px?: Record<string, PatchCell> };

function floor(spec: Omit<FloorSpec, 'rooms' | 'dungeon' | 'theme' | 'music'> & { rooms: Room[] }): GameMap {
  const jobs: ((b: MapBuilder) => void)[] = [];
  const rooms: RoomSpec[] = spec.rooms.map((room) => {
    const { px, ...rest } = room;
    const table = { ...PHASE, ...(px ?? {}) };
    const legend: Legend = rest.legend ?? {};
    const rows = (rest.rows ?? []).map((line, ry) =>
      [...line]
        .map((ch, rx) => {
          const cell = legend[ch] ? undefined : table[ch];
          if (!cell) return ch;
          const x = rest.at[0] * CELL_W + 1 + rx;
          const y = rest.at[1] * CELL_H + 1 + ry;
          const rid = `r${rest.at[0]}_${rest.at[1]}`;
          jobs.push((b) => {
            for (const p of cell.on) b.ent('patch', x, y, { cond: p.cond, terrain: p.terrain, tile: p.tile }, `${rid}_${b.uid('patch')}`);
            if (cell.ent) {
              const { id, ...props } = cell.ent[1];
              b.ent(cell.ent[0], x, y, props, typeof id === 'string' ? id : `${rid}_${b.uid(cell.ent[0])}`);
            }
          });
          return cell.base;
        })
        .join(''),
    );
    return { ...rest, rows };
  });
  const b = buildFloor({ ...spec, dungeon: 'd08', theme: 'd08', music: 'd08', rooms });
  for (const job of jobs) job(b);
  return dressDungeon(b.done(), 'd08');
}

const enemy = (kind: string, extra: Props = {}): [string, Props] => ['enemy', { kind, ...extra }];
const chest = (item: string, id: string, extra: Props = {}): [string, Props] => ['chest', { item, id, ...extra }];
const sign = (text: string, id: string): [string, Props] => ['sign', { text, id }];

// ------------------------------------------------------------------ floor 1
// Grid 4 x 3.   . . S .      S Rising Stair (up)      H Hall of Echoes (hub)
//               G H L V      G Split Gallery           L Lantern Court
//               D T . .      D Drowned Cell            V Storm Vault   T Threshold
function f1(): GameMap {
  return floor({
    id: 'd08_f1',
    name: 'Fractured Temple',
    grid: [4, 3],
    rooms: [
      {
        at: [1, 2], name: 'Threshold', entry: { side: 's', map: 'overworld', spawn: 'from_d08' }, doors: { n: 'open' },
        rows: [
          '#..,,..#',
          '........',
          '.s......',
          '...,,...',
          '........',
          '#......#',
          '...,,...',
        ],
        legend: { s: sign('We built this temple in two worlds at once. Some of its walls and floors are only in the other world.', 'lore_1') },
      },
      {
        // Hub. West is free, east is small-key door 1.
        at: [1, 1], name: 'Hall of Echoes', doors: { w: 'open', e: 'key' },
        rows: [
          '........',
          '.#....#.',
          '...m....',
          '..,..,..',
          '....m...',
          '.#....#.',
          '...e....',
        ],
        legend: { m: enemy('d08_phase_mite'), e: enemy('d08_veil_acolyte') },
      },
      {
        // Push the block two cells down onto the plate: the bridge holds
        // only while the plate is weighed down. Key 1 is across the pit.
        // A pillar and a strip of shallows stand before each doorway so the
        // block can never be pushed (or pulled by Telekinesis) out of the room.
        // The pillar on the far bank blocks the line to the plate, so the
        // block cannot be pulled off it from the side the bridge leads to.
        at: [0, 1], name: 'Split Gallery', doors: { s: 'open' },
        rows: [
          'k..o....',
          '...o....',
          '...o.B..',
          '...x..#_',
          '..#o.P..',
          '...o#...',
          '...o_...',
        ],
        legend: { k: chest('key', 'f1_key_a'), P: ['plate', { flag: 't.f1_plate', id: 'f1_plate' }] },
        px: { x: { base: 'o', on: [{ cond: 't.f1_plate', terrain: 0, tile: 'bridge' }] } },
      },
      {
        // Earlier spell: Frost makes a path over the racing channel.
        at: [0, 2], name: 'Drowned Cell',
        rows: [
          '.#....#.',
          '........',
          '========',
          '========',
          '========',
          '........',
          '.#.M..#.',
        ],
        legend: { M: chest('map', 'f1_map') },
      },
      {
        // Behind door 1. North is small-key door 2 (to the stairs).
        at: [2, 1], name: 'Lantern Court', doors: { e: 'open', n: 'key' },
        rows: [
          'C......#',
          '........',
          '..#..#..',
          '...e....',
          '..#..#..',
          '.m....m.',
          '#......#',
        ],
        legend: { C: chest('compass', 'f1_compass'), e: enemy('d08_veil_acolyte'), m: enemy('d08_phase_mite') },
      },
      {
        // Earlier spell: Lightning wakes the conduit, which holds a bridge.
        at: [3, 1], name: 'Storm Vault',
        rows: [
          '....oo.k',
          '....oo..',
          '....oo..',
          '....yy.c',
          '....oo..',
          '....oo..',
          '....ooe.',
        ],
        legend: { k: chest('key', 'f1_key_b'), c: ['conduit', { flag: 't.f1_storm', timer: 0, id: 'f1_conduit' }], e: enemy('d08_gloom_eye') },
        px: { y: { base: 'o', on: [{ cond: 't.f1_storm', terrain: 0, tile: 'bridge' }] } },
      },
      {
        at: [2, 0], name: 'Rising Stair',
        rows: [
          '........',
          '..#..#..',
          '...U....',
          '........',
          '..#..#..',
          '......s.',
          '........',
        ],
        legend: {
          U: ['link', { id: 'f1_up', map: 'd08_f2', spawn: 'f2_down', tile: 'stairs', out: 's' }],
          s: sign('We built the eight gateways to explore another world. We planned that work in this temple.', 'lore_2'),
        },
      },
    ],
  });
}

// ------------------------------------------------------------------ floor 2
// Grid 4 x 3.   . E W T      E Echo Stair (up)   W Warded Cell   T Twin Hall
//               K B B F      K Weighing Room     B Hall Between (miniboss)   F First Step
//               L C . R      L Upper Landing     C Chapel of Echoes          R Sealed Reliquary
function f2(): GameMap {
  return floor({
    id: 'd08_f2',
    name: 'Fractured Temple - Cloister',
    grid: [4, 3],
    rooms: [
      {
        at: [0, 2], name: 'Upper Landing', doors: { e: 'open', n: 'open' },
        rows: [
          '........',
          '.##..##.',
          '........',
          '..D..,,.',
          '........',
          '.#....#.',
          '...,,...',
        ],
        legend: { D: ['link', { id: 'f2_down', map: 'd08_f1', spawn: 'f1_up', tile: 'stairs_down', out: 'e' }] },
      },
      {
        // Earlier spell: Telekinesis pulls the heavy block over the pit onto
        // the plate. The bridge to key 3 holds while the plate is weighed.
        // The block cannot be moved from the far side, so nobody is stranded.
        // The puddle before the door is no resting place for a block, so the
        // block can never leave the room through the doorway.
        at: [0, 1], name: 'Weighing Room',
        rows: [
          '...ooo..',
          '...ooo.k',
          '...ooo..',
          '#.PoooH#',
          '...ooo..',
          '...xxx..',
          '...._###',
        ],
        legend: { k: chest('key', 'f2_key_a'), P: ['plate', { flag: 't.f2_weigh', id: 'f2_plate' }] },
        px: { x: { base: 'o', on: [{ cond: 't.f2_weigh', terrain: 0, tile: 'bridge' }] } },
      },
      {
        // Combat. The golem's armour only drops to Lightning. North: door 3.
        at: [1, 2], name: 'Chapel of Echoes', doors: { n: 'key' },
        rows: [
          's.......',
          '.##..##.',
          '........',
          '...g....',
          '.e....e.',
          '.##..##.',
          '........',
        ],
        legend: {
          s: sign('Record of the keepers. Each gateway we opened cracked the sky of the other world a little more. The people there called it the Shattering.', 'lore_3'),
          g: enemy('d08_fracture_golem'), e: enemy('d08_veil_acolyte'),
        },
      },
      {
        // Miniboss. The east seal opens for anyone who carries Rift.
        at: [1, 1], span: [2, 1], name: 'Hall Between', doors: { e: 'cond:spell:rift' },
        rows: [
          '..................',
          '..#............#..',
          '..................',
          '........X.........',
          '..................',
          '..#............#..',
          '..................',
        ],
        legend: { X: ['boss', { boss: 'd08_betweenwalker', flag: 'd08.miniboss', drop: 'spell:rift', id: 'miniboss' }] },
      },
      {
        // Safe teaching room: the bridge is whole only in the far world.
        at: [3, 1], name: 'First Step', doors: { n: 'open', s: 'open' },
        rows: [
          '..oo....',
          '.s.o....',
          '..oo....',
          '..bb....',
          '..oo....',
          '...o....',
          '..oo....',
        ],
        legend: { s: sign('Cast Rift to move this room into the other world. The bridge is whole there. If the spell fails, take a step and cast it again.', 'teach_rift') },
      },
      {
        // Practice 1: a wall of our world, then a wall of the far world.
        // Key 4 sits in a chest that exists only in the far world.
        at: [3, 0], name: 'Twin Hall',
        rows: [
          'k.......',
          'ZZZ##ZZZ',
          '........',
          '...,,...',
          'AAA##AAA',
          '........',
          '........',
        ],
        legend: { k: chest('key', 'f2_key_b', { phase: 'b' }) },
      },
      {
        // Practice 2: wardens that can only be hurt in the far world. They
        // stay defeated. East shuts during the fight; west is door 4.
        at: [2, 0], name: 'Warded Cell', doors: { e: 'shutter', w: 'key' },
        rows: [
          '........',
          '.#....#.',
          '..S..T..',
          '........',
          '...w....',
          '.#....#.',
          '.......s',
        ],
        legend: {
          s: sign('The wardens in this room cannot be hurt in this world. Cast Rift, then strike them in the other world.', 'teach_ward'),
          S: enemy('d08_riftbound_sentinel', { flag: 'd08.ward1', id: 'ward1' }),
          T: enemy('d08_riftbound_sentinel', { flag: 'd08.ward2', id: 'ward2' }),
          w: enemy('d08_echo_wisp', { flag: 'd08.ward3', id: 'ward3' }),
        },
      },
      {
        at: [1, 0], name: 'Echo Stair',
        rows: [
          '........',
          '.#....s.',
          '........',
          '..U.....',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          U: ['link', { id: 'f2_up', map: 'd08_f3', spawn: 'f3_down', tile: 'stairs', out: 'e' }],
          s: sign('While even one gateway is open, the other world keeps breaking. All eight must be closed.', 'lore_4'),
        },
      },
      {
        // Optional (Rift + Flame): the alcove wall is gone in the far world,
        // where old roots fill the gap instead. Burn them there.
        at: [3, 2], name: 'Sealed Reliquary',
        rows: [
          '........',
          '.....w..',
          '.######.',
          '.#...F#.',
          '.#....#.',
          '.##G###.',
          '........',
        ],
        legend: { F: chest('fragment', 'f2_fragment'), w: enemy('d08_echo_wisp') },
        px: { G: { base: '.', on: [{ cond: 'phase:a', terrain: 1, tile: WALL }], ent: ['obstacle', { kind: 'roots', weak: 'flame', phase: 'b', id: 'f2_roots' }] } },
      },
    ],
  });
}

// ------------------------------------------------------------------ floor 3
// Grid 4 x 3.   . M K .      M Frozen Moment     K Keeper's Vault
//               W X G V      W Hall of Weights   X Crossing of Storms   G Gallery of Halves
//               L N R V      L Fracture Stair    N Sundered Nave        R Last Vigil   V Veil Nexus (boss)
function f3(): GameMap {
  // Racing water in our world, open void in the far world.
  const channel = { cond: 'phase:b', terrain: 4, tile: 'void' };
  return floor({
    id: 'd08_f3',
    name: 'Fractured Temple - Inner Fracture',
    grid: [4, 3],
    rooms: [
      {
        // Arrival room. The floor is whole here; the far world has holes in it.
        at: [0, 2], name: 'Fracture Stair', doors: { n: 'open', e: 'open' },
        rows: [
          '#......#',
          '..v..v..',
          '........',
          '..D.....',
          '....,,..',
          '..v..v..',
          '#......#',
        ],
        legend: { D: ['link', { id: 'f3_down', map: 'd08_f2', spawn: 'f2_up', tile: 'stairs_down', out: 'e' }] },
      },
      {
        // Rift + Telekinesis: the heavy block exists only in the far world.
        // Pull it over the pit onto the latching plate (bridge appears), then
        // return to our world, where the far-world wall no longer bars the
        // end of the bridge. Key 5. The pillar and puddle before the door
        // keep the block inside this room.
        at: [0, 1], name: 'Hall of Weights',
        rows: [
          'k.#.....',
          '..h..ZZZ',
          'oooooo+o',
          'oooooo+o',
          '..P.....',
          '....#...',
          '..#._...',
        ],
        legend: {
          k: chest('key', 'f3_key_a'),
          h: ['block', { heavy: true, phase: 'b', id: 'f3_block' }],
          P: ['plate', { flag: 't.f3_weigh', latch: true, id: 'f3_plate' }],
        },
        px: { '+': { base: 'o', on: [{ cond: 't.f3_weigh', terrain: 0, tile: 'bridge' }] } },
      },
      {
        // Combat with far-world pits. North: door 5.
        at: [1, 2], name: 'Sundered Nave', doors: { n: 'key' },
        rows: [
          '........',
          '.v....v.',
          '..S.....',
          '....e...',
          '.....S..',
          '.v....v.',
          'w.......',
        ],
        legend: { S: enemy('d08_riftbound_sentinel'), e: enemy('d08_veil_acolyte'), w: enemy('d08_echo_wisp') },
      },
      {
        // Rift + Lightning: the conduit is walled in, but only in our world.
        // Powering it raises the east bridge for good (d08.f3_power).
        at: [1, 1], name: 'Crossing of Storms', doors: { n: 'open', e: 'open' },
        rows: [
          '.....oo.',
          '.AAA.oo.',
          '.AcA.oo.',
          '.AAA.++.',
          '.....oo.',
          '.....oo.',
          '.....oo.',
        ],
        legend: { c: ['conduit', { flag: 'd08.f3_power', timer: 0, id: 'f3_conduit' }] },
        px: { '+': { base: 'o', on: [{ cond: 'd08.f3_power', terrain: 0, tile: 'bridge' }] } },
      },
      {
        // Rift + Frost: the channel can be frozen only in our world, and the
        // far wall has a gap only in the far world (look there first). Freeze
        // the channel below the gap, step onto the ice, shift while standing
        // on it, walk through. The gap opens straight onto a plate that
        // latches a plain bridge for the way back, so the return path cannot
        // be missed.
        at: [1, 0], name: 'Frozen Moment',
        rows: [
          'k.....P.',
          '######A#',
          'QQQQQQRQ',
          'QQQQQQRQ',
          '........',
          '.#....#.',
          '........',
        ],
        legend: { k: chest('key', 'f3_key_b'), P: ['plate', { flag: 't.f3_thaw', latch: true, id: 'f3_plate_b' }] },
        px: {
          Q: { base: '=', on: [channel] },
          R: { base: '=', on: [channel, { cond: 't.f3_thaw', terrain: 0, tile: 'bridge' }] },
        },
      },
      {
        // Combat among half-real pillars. North: door 6. South: the Vigil.
        at: [2, 1], name: 'Gallery of Halves', doors: { n: 'key', s: 'open' },
        rows: [
          '........',
          '.A....Z.',
          '..m.....',
          '...g....',
          '.....m..',
          '.Z....A.',
          '........',
        ],
        legend: { g: enemy('d08_fracture_golem'), m: enemy('d08_phase_mite') },
      },
      {
        // Gateway key in plain sight. Optional (Rift + Revelation): a chest
        // that is both hidden and only in the far world holds the ring.
        at: [2, 0], name: "Keeper's Vault",
        rows: [
          'r......#',
          '........',
          '..S..S..',
          '...K....',
          '....w...',
          '........',
          '#......#',
        ],
        legend: {
          r: chest('ring:protection', 'f3_ring', { hidden: true, phase: 'b' }),
          K: chest('bosskey', 'f3_bosskey', { big: true }),
          S: enemy('d08_riftbound_sentinel'), w: enemy('d08_echo_wisp'),
        },
      },
      {
        at: [2, 2], name: 'Last Vigil', doors: { e: 'boss' },
        rows: [
          '........',
          '.s....R.',
          '........',
          '...,,...',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          s: sign('Last record. We closed the gateways, but the other world kept falling apart. The wand and all eight Aetherstones can steady the Nexus that holds it together. We never took them there.', 'lore_5'),
          R: ['rest', { id: 'f3_rest' }],
        },
      },
      {
        // Boss arena, a dead end. Pillars stand only in our world; holes
        // open only in the far world. The relic waits at the south end.
        at: [3, 1], span: [1, 2], name: 'Veil Nexus',
        rows: [
          '........',
          '........',
          '..v..v..',
          '....X...',
          '.A....A.',
          '........',
          '...vv...',
          '........',
          '........',
          '.A....A.',
          '........',
          '..v..v..',
          '........',
          '........',
          '...*....',
          '........',
        ],
        legend: {
          X: ['boss', { boss: 'd08_veilkeeper', dungeon: 'd08', flag: 'd08.boss', id: 'boss' }],
          '*': ['relic', { dungeon: 'd08', id: 'relic' }],
        },
      },
    ],
  });
}

export default (): GameMap[] => [f1(), f2(), f3()];
