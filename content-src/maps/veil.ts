// The final region: the Shattered Veil (an open map of drifting islands) and
// Vaelkor's citadel (a short gauntlet of rooms, two spells per hall, ending
// in the throne room). Neither is one of the eight dungeons: no keys, no
// map or compass, and the dog comes along.

import { getTileId, setTile, type GameMap } from '../../src/core/mapFormat';
import { hash, MapBuilder } from '../lib/builder';
import { buildFloor } from '../lib/dungeon';
import { dressCells, dressDungeon, dressFaces } from '../lib/decor';
import { VEIL } from '../lib/places';
import { putThing, thing } from '../lib/things';

const PEACE = '!veil.stabilised';
/** The light holds everything again, and the people of the settlement have gone home. */
const MENDED = 'veil.stabilised';

function veil(): GameMap {
  const W = 40;
  const H = 36;
  const b = new MapBuilder(VEIL.map, 'The Shattered Veil', W, H, 'overworld');
  b.prop('music', 'veil');
  b.fill('ground', 0, 0, W - 1, H - 1, 'void');

  /** A drifting island: a rectangle of ground with its corners worn away. */
  const island = (x0: number, y0: number, x1: number, y1: number, seed: number): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const corner = (x === x0 || x === x1) && (y === y0 || y === y1);
        const nick = (x === x0 || x === x1 || y === y0 || y === y1) && hash(x, y, seed) < 0.12;
        if (corner || nick) continue;
        b.set('ground', x, y, hash(x, y, seed + 7) < 0.3 ? 'veil_grass' : 'veil_ground');
      }
    }
  };
  const path = (x0: number, y0: number, x1: number, y1: number): void => {
    b.fill('ground', x0, y0, x1, y1, 'veil_ground');
  };
  const tree = (x: number, y: number): void => {
    b.set('objects', x, y, 'veil_tree');
    b.set('foreground', x, y - 1, 'veil_canopy');
  };
  const put = (tile: string, cells: [number, number][]): void => {
    for (const [x, y] of cells) b.set('objects', x, y, tile);
  };

  // ---- The landing (south): where the hole lets him out. Somebody has hung up the wash here.
  island(15, 28, 25, 34, 1);
  path(18, 29, 22, 34);
  b.set('objects', 20, 34, 'rift_crack');
  b.ent('transition', 20, 34, { targetMap: 'overworld', targetSpawn: 'from_veil' }, 'to_overworld');
  b.ent('spawn', 20, 32, { facing: 'up' }, VEIL.spawn);
  b.ent('trigger', 18, 30, { script: 'veil_arrival', once: 'veil.arrived' }, 'arrival', 5, 3);
  put('rift_crack', [[17, 33], [23, 33], [24, 31]]);
  put('crystal', [[16, 29], [24, 29]]);
  tree(15, 33);
  tree(24, 33);
  // One small red hat on the line, and no other small clothes. (Its twin lies under the pipe in the Whispering Tower.)
  b.fill('ground', 15, 30, 18, 31, 'veil_ground');
  putThing(b, 15, 30, thing('thing_v_wash', 'veil_wash', '', { cond: PEACE }));
  putThing(b, 15, 30, thing('thing_v_wash_still', 'veil_wash_still', '', { cond: MENDED }));
  // They heard somebody ring back, and came to see who it was. Later on they are at home (below).
  b.fill('ground', 17, 28, 23, 28, 'veil_ground');
  b.ent('npc', 18, 28, { name: 'Elder Ysmere', look: 'veil_elder', script: 'veil_elder', cond: PEACE }, 'elder');
  b.ent('npc', 22, 28, { name: 'Nim', look: 'veil_child_bucket', script: 'veil_child', facing: 'down', cond: PEACE }, 'child');
  b.ent('trigger', 16, 28, { script: 'veil_landing', once: 'seen.veil_landing', cond: `veil.arrived,${PEACE}` }, 'landing', 9, 2);
  b.ent('sign', 22, 30, { text: 'South: Aldermere.' }, 'sign_crossing');

  // ---- The Hub: bridges west, east and (fallen) north.
  path(19, 24, 21, 27);
  island(14, 18, 26, 23, 2);
  path(15, 20, 25, 21);
  path(19, 18, 21, 23);
  put('crystal', [[15, 18], [25, 18], [15, 23]]);
  tree(17, 19);
  tree(24, 23);
  b.ent('sign', 22, 19, { text: 'North: the citadel. West: the settlement. East: the old fields.' }, 'sign_hub');
  b.ent('npc', 17, 22, { name: 'Keeper Arlen', look: 'veil_keeper', script: 'veil_keeper' }, 'keeper');
  // Three bridges that go nowhere any more: a lamp, two planks, nothing. He still lights the lamps.
  putThing(b, 12, 17, thing('thing_v_bridge_nw', 'bridgelamp'));
  putThing(b, 12, 22, thing('thing_v_bridge_sw', 'bridgelamp'));
  putThing(b, 29, 17, thing('thing_v_bridge_e', 'bridgelamp'));
  // The fallen bridge: two tiles of nothing. Blink crosses it.
  path(19, 17, 21, 17);
  path(19, 13, 21, 14);
  b.gaps([[20, 17, 20, 14]]);

  // ---- The settlement (west): people who did not march.
  path(12, 20, 14, 21);
  island(2, 14, 12, 26, 3);
  b.fill('ground', 4, 17, 10, 23, 'ruin_floor');
  put('ruin_wall', [[4, 16], [5, 16], [6, 16], [9, 16], [10, 16], [4, 24], [5, 24], [9, 24], [10, 24], [3, 17], [3, 18], [3, 22]]);
  put('pillar', [[6, 19], [8, 19], [6, 22], [8, 22]]);
  put('crystal', [[3, 15], [11, 25]]);
  tree(3, 25);
  tree(11, 15);
  tree(2, 20);
  b.fill('ground', 5, 25, 8, 25, 'farm');
  b.fill('ground', 6, 14, 9, 15, 'farm');
  put('mushroom', [[6, 14], [8, 14], [7, 15], [9, 15], [5, 25], [7, 25]]);
  b.ent('rest', 7, 20, {}, 'settlement_fire');
  b.ent('npc', 5, 18, { name: 'Elder Ysmere', look: 'veil_elder', script: 'veil_elder', cond: MENDED }, 'elder_home');
  b.ent('npc', 9, 21, { name: 'Nim', look: 'veil_child_bucket', script: 'veil_child', wander: true, cond: MENDED }, 'child_home');
  b.ent('npc', 8, 24, { name: 'Senna', look: 'veil_farmer', script: 'veil_farmer', facing: 'down' }, 'farmer');
  b.ent('npc', 9, 18, { name: 'Vaelkor', look: 'vaelkor_bare', script: 'veil_vaelkor_after', cond: 'ending_seen' }, 'vaelkor_builder');
  b.ent('chest', 4, 23, { item: 'crowns:60', hidden: true }, 'settlement_cache');
  // The bell she rings every night, with a loop in the rope for somebody her size. And her chalk line along the edge.
  putThing(b, 6, 17, thing('thing_v_bell', 'ropebell', '', { script: 'ring_rope_bell' }));
  putThing(b, 11, 24, thing('thing_v_line', 'chalkedge', "There's a chalk line here, and half of it's gone."));
  for (const y of [21, 22, 23]) putThing(b, 11, y, thing(`thing_v_line_${y}`, 'chalkedge'));
  b.ent('keepsake', 6, 25, { kind: 'door_bell' }, 'keep_28');

  // ---- The old fields (east): furrows, and what lives in the cracks.
  path(26, 20, 28, 21);
  island(28, 8, 37, 27, 4);
  put('ruin_wall', [[30, 24], [31, 24], [35, 22], [35, 21], [30, 16], [31, 16], [34, 13], [35, 13]]);
  put('bones', [[32, 23], [36, 18], [29, 14], [33, 11]]);
  put('rift_crack', [[30, 19], [35, 15], [31, 11], [36, 25]]);
  put('corruption', [[34, 24], [29, 17], [36, 12]]);
  put('crystal', [[37, 10], [29, 26], [37, 20]]);
  tree(36, 26);
  tree(36, 9);
  tree(33, 17);
  const foes: [string, number, number][] = [
    ['veil_mote', 31, 22], ['veil_mote', 34, 19], ['veil_stalker', 33, 25], ['veil_shade', 30, 18], ['veil_wisp', 35, 17],
    ['veil_shardling', 32, 14], ['veil_stalker', 34, 11], ['veil_husk', 31, 12], ['veil_mote', 34, 22], ['veil_wisp', 30, 10],
  ];
  for (const [kind, x, y] of foes) b.ent('enemy', x, y, { kind, cond: PEACE });
  b.ent('enemy', 23, 19, { kind: 'veil_mote', cond: PEACE });
  // A cache on a splinter of rock: Blink across from the field's edge.
  b.fill('ground', 36, 22, 37, 22, 'veil_ground');
  b.fill('ground', 39, 21, 39, 23, 'veil_ground');
  b.ent('chest', 39, 21, { item: 'crowns:100' }, 'splinter_cache');
  b.gaps([[37, 22, 39, 22]]);
  // Gray furrows. Somebody waters one of them; when the ground holds, all of it comes up.
  putThing(b, 32, 20, thing('thing_v_rows', 'deadrows'));
  putThing(b, 32, 20, thing('thing_v_rows_wet', 'deadrows_wet', '', { cond: MENDED }));
  b.ent('keepsake', 31, 18, { kind: 'height_stick' }, 'keep_30');

  // ---- The big light (north) and the citadel gate.
  path(26, 9, 28, 10);
  island(12, 4, 26, 12, 6);
  path(19, 4, 21, 12);
  path(14, 8, 26, 9);
  put('crystal', [[18, 6], [22, 6], [17, 8], [23, 8], [18, 10], [22, 10]]);
  b.set('objects', 20, 8, 'rift_crack');
  put('pillar', [[14, 6], [26, 6], [14, 11], [25, 11]]);
  tree(13, 9);
  tree(25, 5);
  b.ent('trigger', 18, 9, { script: 'veil_nexus', once: 'veil.nexus_seen' }, 'nexus_seen', 5, 3);
  // The citadel facade along the north edge.
  b.fill('ground', 15, 1, 25, 3, 'veil_floor');
  b.fill('objects', 15, 1, 25, 2, 'veil_wall');
  b.set('objects', 20, 2, 'stairs');
  b.ent('transition', 20, 2, { targetMap: VEIL.citadel, targetSpawn: 'entrance' }, 'to_citadel');
  b.ent('spawn', 20, 4, { facing: 'down' }, 'from_citadel');
  b.ent('trigger', 19, 3, { script: 'veil_gate_hint', once: 'veil.gate_seen', cond: '!veil.vaelkor' }, 'gate_hint', 3, 1);
  put('statue', [[18, 3], [22, 3]]);

  // The planks reach out over nothing: the land ends one step before them.
  for (const [x, y, side] of [[13, 18, 'e'], [13, 23, 'e'], [28, 18, 'w']] as const) {
    b.set('ground', x, y, 'void');
    putThing(b, x, y, thing(`thing_v_stub_${x}_${y}`, `bridgestub_${side}`));
  }
  return dressVeil(b.done());
}

/** Decoration for the open islands: blooms by crystals and trees, rubble by the ruins, a ring of sigils at the big light. */
function dressVeil(m: GameMap): GameMap {
  const cells: [string, number, number][] = [];
  const obj = (x: number, y: number): string | null => getTileId(m, 'objects', x, y);
  // the big light: four sigils around the knot of light
  cells.push(['floor_rune', 20, 6], ['floor_rune', 20, 10], ['floor_rune', 19, 8], ['floor_rune', 21, 8]);
  // the landing: a sigil either side of the seam home
  cells.push(['floor_rune', 18, 32], ['floor_rune', 22, 32]);
  // the settlement: candles by the fire, a swept floor that is cracking
  cells.push(['candle_cluster', 5, 20], ['candle_cluster', 9, 20], ['floor_crack', 5, 22], ['floor_crack2', 9, 17], ['floor_rubble', 10, 23], ['floor_rubble', 4, 17]);
  for (let y = 1; y < m.height - 1; y++) {
    for (let x = 1; x < m.width - 1; x++) {
      const o = obj(x, y);
      if (o === 'crystal' || o === 'veil_tree') {
        // one or two blooms in the glow of each crystal and under each tree
        const side = hash(x, y, 901) < 0.5 ? -1 : 1;
        cells.push(['veil_bloom', x + side, y + (o === 'veil_tree' ? 1 : 0)]);
        if (hash(x, y, 902) < 0.5) cells.push(['veil_bloom', x - side, y + 1]);
      } else if (o === 'ruin_wall') {
        if (hash(x, y, 903) < 0.45) cells.push([hash(x, y, 904) < 0.5 ? 'floor_rubble' : 'pebbles', x, y + 1]);
      } else if (o === 'rift_crack' || o === 'corruption') {
        if (hash(x, y, 905) < 0.6) cells.push(['cracked_earth', x + (hash(x, y, 906) < 0.5 ? -1 : 1), y]);
      } else if (o === null && x >= 28 && hash(x, y, 907) < 0.035) {
        // the old fields: what lies about there
        cells.push([['bone_pile_small', 'floor_scorch', 'floor_rubble', 'cracked_earth'][Math.floor(hash(x, y, 908) * 4)]!, x, y]);
      }
    }
  }
  // the crystals of the old fields have split into rift shards (solid before, solid after)
  for (let y = 0; y < m.height; y++) for (let x = 28; x < m.width; x++) if (obj(x, y) === 'crystal') setTile(m, 'objects', x, y, 'rift_shard');
  dressCells(m, cells, ['veil_ground', 'veil_grass', 'ruin_floor']);
  // the citadel facade: lights at the door, banners at the ends
  return dressFaces(m, 'veil_wall', [['wall_torch_bracket', 19, 2], ['wall_torch_bracket', 21, 2], ['wall_banner', 16, 2], ['wall_banner', 24, 2], ['wall_rift_seam', 17, 2], ['wall_rift_seam', 23, 2]]);
}

function citadel(): GameMap {
  const b = buildFloor({
    id: VEIL.citadel,
    name: "Vaelkor's Citadel",
    dungeon: '',
    theme: 'veil',
    grid: [3, 5],
    music: 'veil',
    rooms: [
      {
        // Flame + Frost.
        at: [1, 4], name: 'Hall of Thorn and Tide', entry: { side: 's', map: VEIL.map, spawn: 'from_citadel' }, doors: { n: 'open' },
        rows: [
          '####r###',
          '........',
          '========',
          '========',
          '........',
          '..,..,..',
          '........',
        ],
      },
      {
        // Telekinesis + Gale.
        at: [1, 3], name: 'Hall of Weight and Wind', doors: { w: 'cond:veil.c2_plate,veil.c2_wind' },
        rows: [
          '..######',
          '.HooooP#',
          '..######',
          ',.......',
          ',.....##',
          ',,,,,,fW',
          '......##',
        ],
        legend: {
          P: ['plate', { flag: 'veil.c2_plate', latch: true }],
          W: ['turbine', { flag: 'veil.c2_wind', timer: 0 }],
          f: ['obstacle', { kind: 'fog', weak: 'gale' }],
        },
      },
      {
        // Lightning + Revelation.
        at: [0, 3], name: 'Hall of Storm and Sight', doors: { n: 'cond:veil.c3_power,veil.c3_seen' },
        rows: [
          '.X......',
          '........',
          '..g.....',
          '........',
          'oooo....',
          'oCoo....',
          'oooo....',
        ],
        legend: {
          C: ['conduit', { flag: 'veil.c3_power', timer: 0 }],
          X: ['switch', { flag: 'veil.c3_seen', once: true, hidden: true }],
          g: ['enemy', { kind: 'veil_lurker', flag: 'veil.c3_lurker' }],
        },
      },
      {
        // Blink + Echo: a bell on either side of the pit.
        at: [0, 2], name: 'Hall of Two Sides', doors: { e: 'cond:veil.c4_bells' },
        rows: [
          '........',
          '.b......',
          '...,,...',
          '.,......',
          'oooooooo',
          'oooooooo',
          '.,....b.',
        ],
        legend: { b: ['bell', { set: 'veil.c4_bells' }] },
      },
      {
        // The guard: a foe that hides from sight, a foe that hides behind its shield.
        at: [1, 2], name: 'Hall of Watchers', doors: { n: 'shutter' },
        rows: [
          '........',
          '...a..b.',
          '........',
          '...,,...',
          '........',
          '...c..R.',
          '........',
        ],
        legend: {
          a: ['enemy', { kind: 'veil_lurker', flag: 'veil.c5_a' }],
          b: ['enemy', { kind: 'veil_warden', flag: 'veil.c5_b' }],
          c: ['enemy', { kind: 'veil_stalker', flag: 'veil.c5_c' }],
          R: ['rest', {}],
        },
      },
      {
        at: [1, 0], span: [2, 2], name: 'Throne of the Veil',
        rows: [
          '..................',
          '.,..............,.',
          '....,,,,,,,,,,....',
          '....,...V....,....',
          '....,........,....',
          '....,,,,,,,,,,....',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '..................',
          '.,..............,.',
          '..................',
          '..................',
        ],
        legend: { V: ['boss', { boss: 'vaelkor', flag: 'veil.vaelkor', id: 'vaelkor' }] },
      },
    ],
  });
  // The islands, drawn on the floor with chalk. Most are crossed out, eight of them today.
  putThing(b, 15, 7, thing('thing_v_map', 'chalk_map'));
  // Words before the fight, and the finale if it was ever interrupted.
  b.ent('trigger', 11, 13, { script: 'veil_throne', once: 'veil.throne_seen', cond: '!veil.vaelkor' }, 'throne_words', 18, 4);
  b.ent('trigger', 11, 1, { script: 'veil_finale', cond: 'veil.vaelkor,!ending_seen' }, 'throne_finale', 18, 16);
  // (The crossing is at the far side from the door, so that each is seen for itself.)
  b.gaps([[2, 25, 2, 22]]);
  return dressDungeon(b.done(), 'veil');
}

export default (): GameMap[] => [veil(), citadel()];
