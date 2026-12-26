// The overworld of Aldermere: 240 x 216 tiles, generated deterministically
// from the design's 24 x 24 region grid plus hand-placed features (towns,
// dungeon sites, roads, gates, secrets). Nothing here uses Math.random.
//
// How it is put together (in order):
//   1. regions   - the atlas grid, warped with smooth noise, with hand discs
//                  that pin a region (or dry land) around every site.
//   2. zones     - regions map to progression tiers. Every border between a
//                  zone and a lower one becomes a natural wall (cliffs,
//                  mangroves); later zones also wall their coast, because
//                  the sea is swimmable.
//   3. water     - rivers and ponds placed by hand.
//   4. sites     - towns (content-src/overworld/towns.ts), dungeon fronts,
//                  waystone plazas, the breach.
//   5. roads     - A* between sites; a road that must cross a zone wall
//                  carves a one-tile pass closed by a spell gate.
//   6. secrets, landmarks, scatter, trails, wildlife, minimap.
//   7. set dressing (content-src/overworld/dress.ts): decoration only, it
//      never changes where anyone can walk.
// The gating is verified at the end with the same flood fill the test uses.

import type { GameMap } from '../../src/core/mapFormat';
import { tileTerrain } from '../../src/core/tileset';
import { hash, MapBuilder, type Props } from '../lib/builder';
import { CAVE_IDS, cell, DUNGEON_SITES, REGION_GRID, SETTLEMENTS, WAYSTONES } from '../lib/places';
import { dress, type DressFeature } from '../overworld/dress';
import { reach, type ReachEntity } from '../overworld/reach';
import { CAVE_NAMES } from './caves';
import { TOWNS, type TownPlan } from '../overworld/towns';

const W = 240;
const H = 216;
const N = W * H;

// Cell flags.
const RESV = 1; // no scatter here
const LOCK = 2; // never modified again (structures, walls of secrets, hazards)
const ROAD = 4;
const WALL = 8; // zone wall
const GATE = 16; // carved pass through a zone wall
const WET = 32; // hand-placed river / pond water
const TOWN = 64; // town street (already paved)

const T_FLOOR = 0;
const T_DEEP = 2;
const T_SHALLOW = 3;

const ZONE: Record<string, number> = { '~': 0, S: 1, P: 1, L: 1, l: 1, F: 1, N: 2, H: 2, D: 3, M: 3, V: 4, X: 4 };
const GROUND: Record<string, string> = { '~': 'water', S: 'grass', P: 'plains', L: 'water', l: 'grass', F: 'grass', N: 'snow', H: 'highland', D: 'sand', M: 'marsh', V: 'ash', X: 'veil_ground' };
const CLIFF: Record<string, string> = { N: 'cliff_snow', H: 'cliff', D: 'cliff_sand', M: 'swamp_tree', V: 'cliff_dark', X: 'cliff_dark', S: 'cliff', P: 'cliff', F: 'cliff', l: 'cliff', L: 'cliff', '~': 'cliff' };
const ROCK: Record<string, string> = { N: 'snow_rock', H: 'boulder', D: 'cliff_sand', M: 'cliff_dark', V: 'lava_rock', X: 'crystal', S: 'boulder', P: 'boulder', F: 'boulder', l: 'rock', L: 'rock', '~': 'rock' };
const PATH: Record<string, string> = { S: 'dirt_path', P: 'dirt_path', F: 'dirt_path', l: 'dirt_path', L: 'dirt_path', N: 'snow_path', H: 'cobble', D: 'dirt_path', M: 'dock_floor', V: 'cobble', X: 'cobble', '~': 'dirt_path' };
const CANOPY: Record<string, string> = { tree: 'tree_canopy', pine: 'pine_canopy', snow_pine: 'snow_canopy', veil_tree: 'veil_canopy' };

const TOWN_TAGLINE: Record<string, string> = {
  willowbrook: 'Willowbrook. A fishing village.',
  leafhollow: 'Leafhollow. A village in the woods.',
  stillwater: 'Stillwater. A market town on the Great Lake.',
  stonehaven: 'Stonehaven. A mining town.',
  frostwick: 'Frostwick. A village in the snow.',
  sunwell: 'Sunwell. A market town in the desert.',
  reedbank: 'Reedbank. A village in the marsh. Please stay on the boardwalks.',
  emberstead: 'Emberstead. A forge town by the volcano.',
};

interface DungeonSpec { id: string; dx: number; dy: number; hw: number; ht: number; door: string }
const DUNGEON_SPECS: readonly DungeonSpec[] = [
  { id: 'd01', dx: 66, dy: 74, hw: 3, ht: 3, door: 'stairs_down' },
  { id: 'd02', dx: 142, dy: 130, hw: 3, ht: 3, door: 'stairs_down' },
  { id: 'd03', dx: 174, dy: 48, hw: 3, ht: 2, door: 'stairs_down' },
  { id: 'd04', dx: 104, dy: 31, hw: 2, ht: 5, door: 'door_tile' },
  { id: 'd05', dx: 206, dy: 101, hw: 4, ht: 2, door: 'stairs_down' },
  { id: 'd06', dx: 46, dy: 158, hw: 2, ht: 2, door: 'stairs_down' },
  { id: 'd07', dx: 204, dy: 183, hw: 4, ht: 3, door: 'gate_open' },
  { id: 'd08', dx: 214, dy: 58, hw: 3, ht: 3, door: 'gate_open' },
];

/** Letters of the facade plans below; "." is the dungeon's own wall tile. Every tile is solid. */
const FACADE_KEY: Record<string, string> = {
  '#': 'stone_wall', P: 'pillar', Q: 'broken_pillar', S: 'statue', U: 'urn', B: 'brazier_cold', I: 'ice_pillar', C: 'crystal', R: 'rift_shard', T: 'tomb', X: 'sarcophagus', K: 'crate_mine', O: 'ore_pile',
  V: 'vine_wall', b: 'bush', M: 'moss_rock', G: 'stalagmite', F: 'forge_fire', c: 'cliff', d: 'cliff_sand',
  r: 'wall_roots', o: 'wall_moss', w: 'wall_waterfall', g: 'wall_gear', e: 'wall_ore_vein', l: 'wall_window_slit', i: 'wall_icicles', q: 'wall_plaque', k: 'wall_crack',
  h: 'wall_skull_shelf', n: 'wall_niche', a: 'wall_magma_crack', t: 'wall_grate', z: 'wall_rift_seam', y: 'wall_crystal', u: 'wall_conduit_node', f: 'wall_banner', j: 'wall_torch_bracket',
};
/**
 * The upper part of each gateway front, from the back row down to the row above the door
 * (`ht` rows of `2 * hw + 1` tiles; the middle of the last row carries the arch), and the
 * pair that stands guard beside the walk.
 */
const FACADES: Record<string, { rows: readonly string[]; guard: string }> = {
  // a temple garden the forest has taken back
  d01: { guard: 'statue', rows: ['V . . . . . V', 'r o r n r o r', 'b P M # M P b'] },
  // a flooded palace: water runs from the upper windows into the colonnade
  d02: { guard: 'urn', rows: ['. . . . . . .', 'P w f w f w P', 'P U P # P U P'] },
  // a pit head cut into the cliff
  d03: { guard: 'crate_mine', rows: ['c e g e g e c', 'O K G # G K O'] },
  // a tall tower, three storeys of lit windows hung with ice
  d04: { guard: 'ice_pillar', rows: ['. . . . .', 'i l i l i', 'P I P I P', 'l i f i l', 'I P # P I'] },
  // a buried power house with a colonnade
  d05: { guard: 'statue', rows: ['d u q u k u q u d', 'P S P U # U P S P'] },
  // a mausoleum
  d06: { guard: 'urn', rows: ['. n h n .', 'T X # X T'] },
  // a fortress over the forges
  d07: { guard: 'brazier_cold', rows: ['. . . . . . . . .', 't f a t j t a f t', 'P F B P # P B F P'] },
  // a temple broken by the rift
  d08: { guard: 'rift_shard', rows: ['C . . . . . C', 'z y z q z y z', 'Q R P # P R Q'] },
};

/** What a sealed gateway says, by tier. */
const SEAL_TEXT: Record<number, string> = {
  1: "It won't open. There isn't even a keyhole.",
  2: "It won't open. The wand's too weak.",
  3: "It won't open. The wand's too weak.",
  4: "It won't open. The wand's too weak.",
};

/** What the people who live near by have written under the name of a ruin. */
const DUNGEON_SIGN: Record<string, string> = {
  d01: 'Good for blackberries. Mind the stairs.',
  d02: 'Boats keep out. The roof is just under the water.',
  d03: 'Miners only. Hats on, and no singing.',
  d04: 'Older than the village. Hold on to your hat.',
  d05: 'Everything past this post is sand.',
  d06: 'Please be quiet.',
  d07: 'Loose stones. Children, this means you.',
  d08: 'Nobody has lived here for a very long time.',
};

/** Centres of the waystones that stand alone in the wild. */
const LONE_WAYSTONES: Record<string, readonly [number, number]> = {
  fishermans_crossing: [125, 157], elderwood: [45, 58], ancient_crossroads: [115, 94], summit_pass: [165, 31],
  sandstone_pass: [175, 85], forgotten_causeway: [25, 121], ashen_crossing: [195, 148], veils_edge: [206, 49],
};

type GateKind = 'roots' | 'current' | 'rubble' | 'fog' | 'barrier' | 'reveal';
const GATE_OBSTACLE: Record<string, readonly [string, string]> = { roots: ['roots', 'flame'], rubble: ['rubble', 'telekinesis'], fog: ['fog', 'gale'], barrier: ['barrier', 'lightning'] };
const GATE_SIGN: Record<GateKind, string> = {
  roots: "Road closed. The roots grow back faster than we can cut them.",
  current: 'The bridge is gone and the water is too fast to swim.',
  rubble: 'Rocks came down here in the night.',
  fog: "The fog hasn't lifted in weeks.",
  barrier: "Road closed. Don't touch the light.",
  reveal: 'There was a bridge here.',
};

/** [from, to, main road?, gate]. Order matters: later roads merge into earlier ones. */
const ROADS: readonly (readonly [string, string, boolean, GateKind?])[] = [
  ['willowbrook.n', 'ws.ancient_crossroads', true],
  ['willowbrook.e', 'ws.fishermans_crossing', true],
  ['willowbrook.e', 'breach', false],
  ['ws.fishermans_crossing', 'ws.ancient_crossroads', false],
  ['ws.ancient_crossroads', 'leafhollow.e', true],
  ['leafhollow.e', 'd01', true],
  ['leafhollow.w', 'ws.elderwood', false],
  ['ws.ancient_crossroads', 'stillwater.n', true],
  ['stillwater.w', 'd02', true],
  ['willowbrook.w', 'reedbank.e', true, 'rubble'],
  ['reedbank.s', 'd06', true],
  ['reedbank.w', 'ws.forgotten_causeway', false],
  ['ws.forgotten_causeway', 'leafhollow.s', false, 'fog'],
  ['ws.ancient_crossroads', 'frostwick.s', true, 'current'],
  ['frostwick.e', 'd04', true],
  ['frostwick.e', 'ws.summit_pass', true],
  ['ws.summit_pass', 'stonehaven.e', true],
  ['stonehaven.e', 'd03', true],
  ['ws.ancient_crossroads', 'stonehaven.w', true, 'roots'],
  ['ws.elderwood', 'frostwick.w', false, 'roots'],
  ['stonehaven.s', 'ws.sandstone_pass', true],
  ['ws.sandstone_pass', 'sunwell.w', true, 'rubble'],
  ['stillwater.e', 'sunwell.w', true, 'fog'],
  ['sunwell.e', 'd05', true],
  ['sunwell.s', 'ws.ashen_crossing', true],
  ['ws.ashen_crossing', 'emberstead.e', true, 'reveal'],
  ['emberstead.e', 'd07', true],
  ['willowbrook.e', 'emberstead.w', true, 'barrier'],
  ['d03', 'ws.veils_edge', true, 'barrier'],
  ['ws.veils_edge', 'd08', true],
];

/** Rivers of the starting lands: polylines + half width. Only zone-1 land is cut. */
const RIVERS: readonly { pts: readonly (readonly [number, number])[]; hw: number }[] = [
  { pts: [[141, 165], [135, 170], [128, 169], [121, 172], [120, 182], [118, 195], [115, 210]], hw: 1.6 }, // Willow river
  { pts: [[66, 58], [50, 64], [36, 70], [22, 76], [6, 82]], hw: 1.3 }, // woodland brook
  { pts: [[128, 70], [126, 84], [131, 94], [137, 103]], hw: 1.3 }, // plains river into the lake
  { pts: [[84, 127], [80, 145], [86, 160], [82, 180], [88, 196], [86, 210]], hw: 1.4 }, // lowland river
];

/** Hand-placed pools: [x, y, radius, liquid, rim]. */
const PONDS: readonly (readonly [number, number, number, string, string])[] = [
  [72, 30, 3.6, 'water', 'ice'], [190, 40, 3, 'water', 'highland'], [213, 122, 2.6, 'water', 'shallows'], [40, 128, 3.4, 'water', 'shallows'],
  [28, 100, 3, 'water', 'shallows'], [98, 108, 3, 'water', 'shallows'], [192, 192, 3, 'lava', 'obsidian'],
];

/** Dry land inside the Great Lake (and one islet off the south coast): [x, y, rx, ry, region]. */
const LAND: readonly (readonly [number, number, number, number, string])[] = [
  [157, 106, 4.6, 13, 'l'], [136, 112, 4.4, 4, 'l'], [148, 147, 3.2, 3, 'l'], [137, 151, 3, 2.6, 'l'], [96, 210, 2.6, 2.2, 'S'],
];

type Style = 'open' | 'at' | 'hidden' | 'phase' | 'roots' | 'rubble' | 'fog' | 'barrier' | 'moat:current' | 'moat:lava';
/** [x, y, zone, style, reward]. Reward: an item spec or `cave:<id>`. */
const SECRETS: readonly (readonly [number, number, number, Style, string])[] = [
  // Heart fragments.
  [96, 210, 1, 'at', 'fragment'], [148, 147, 1, 'at', 'fragment'], [22, 62, 1, 'roots', 'fragment'], [136, 84, 1, 'moat:current', 'fragment'],
  [60, 36, 2, 'rubble', 'fragment'], [190, 62, 2, 'fog', 'fragment'], [216, 112, 3, 'barrier', 'fragment'], [15, 160, 3, 'hidden', 'fragment'],
  [213, 170, 4, 'moat:lava', 'fragment'], [220, 40, 4, 'phase', 'fragment'], [130, 200, 1, 'hidden', 'fragment'], [15, 110, 1, 'open', 'fragment'],
  [222, 95, 3, 'open', 'fragment'], [125, 22, 2, 'open', 'fragment'],
  // Crown chests.
  [70, 200, 1, 'open', 'crowns:20'], [102, 76, 1, 'open', 'crowns:30'], [35, 47, 1, 'roots', 'crowns:50'], [137, 151, 1, 'at', 'crowns:40'],
  [50, 30, 2, 'open', 'crowns:60'], [152, 26, 2, 'hidden', 'crowns:80'], [180, 130, 3, 'rubble', 'crowns:80'], [55, 135, 3, 'moat:current', 'crowns:70'],
  [175, 200, 4, 'barrier', 'crowns:100'], [218, 70, 4, 'phase', 'crowns:120'], [96, 130, 1, 'fog', 'crowns:60'],
  // Caves. Each stands in the land its name and its quest speak of: the Hollow and the Burrow by
  // Leafhollow, the Pit and the Den above Stonehaven, the ice caves in the snow, the Warren on the
  // caravan road, the Vault in the marsh, the Throne in the ash, the Gallery at the edge of the Veil.
  [84, 188, 1, 'open', 'cave:cave_03'], [56, 104, 1, 'open', 'cave:cave_02'], [30, 92, 1, 'open', 'cave:cave_01'], [136, 112, 1, 'at', 'cave:cave_04'],
  [70, 42, 2, 'open', 'cave:cave_07'], [186, 34, 2, 'open', 'cave:cave_06'], [214, 132, 3, 'open', 'cave:cave_09'], [36, 170, 3, 'open', 'cave:cave_10'],
  [186, 196, 4, 'open', 'cave:cave_12'], [216, 80, 4, 'barrier', 'cave:cave_11'], [118, 28, 2, 'rubble', 'cave:cave_08'], [138, 40, 2, 'open', 'cave:cave_05'],
];

/** What the signpost outside each cave says after its name, if anything. */
const CAVE_SIGN: Record<string, string> = {
  cave_01: 'Slippery.', cave_02: '', cave_03: '',
  cave_04: 'Not after dark, thank you.', cave_05: '', cave_06: 'Danger. Miners must keep out.',
  cave_07: 'Please leave some for next year.', cave_08: '', cave_09: '',
  cave_10: '', cave_11: '', cave_12: '',
};

const REST_SPOTS: readonly (readonly [number, number, number])[] = [[18, 96, 1], [110, 128, 1], [122, 38, 2], [184, 72, 2], [206, 136, 3], [20, 131, 3], [196, 204, 4], [222, 54, 4]];

/** Extra fishing spots: [near x, near y, table]. The eleventh is at the breach. */
const FISHING: readonly (readonly [number, number, string])[] = [
  [104, 205, 'common'], [83, 170, 'common'], [146, 119, 'lake'], [130, 158, 'lake'], [140, 100, 'lake'],
  [26, 151, 'marsh'], [40, 128, 'marsh'], [72, 30, 'north'], [190, 40, 'north'], [168, 176, 'lava'],
];

const WILDLIFE: Record<string, readonly string[]> = {
  S: ['meadow_slime', 'meadow_slime', 'field_beetle'], P: ['meadow_slime', 'field_beetle', 'dusk_bat'], F: ['meadow_slime', 'dusk_bat', 'field_beetle'], l: ['meadow_slime'],
  N: ['frost_wisp', 'dusk_bat', 'frost_wisp'], H: ['stone_golem', 'dusk_bat', 'field_beetle'], D: ['sand_skitter', 'sand_skitter', 'field_beetle'], M: ['bog_slime', 'bog_slime', 'dusk_bat'],
  V: ['ember_crawler', 'ember_crawler', 'dusk_bat'], X: ['rift_mite', 'veil_shade', 'rift_mite'], L: ['snapper'],
};

const FEATURES: Record<string, readonly string[]> = {
  S: ['farm', 'grove', 'pond', 'bigtree', 'farm', 'statues'], P: ['monument', 'circle', 'bigtree', 'pond', 'ruin', 'grove'], F: ['ruin', 'pond', 'circle', 'ruin', 'glade'], l: ['bigtree'],
  N: ['icepond', 'pines', 'crag', 'icepond', 'statues'], H: ['crag', 'boulders', 'circle', 'pines', 'ruin'], D: ['oasis', 'bones', 'dunes', 'ruin', 'boulders'], M: ['poison', 'swamp', 'ruin', 'swamp'],
  V: ['lavapool', 'spires', 'boulders', 'lavapool'], X: ['crystals', 'voidpit', 'veilgrove', 'ruin', 'crystals'],
};

const MINI_COLORS = ['#547e9f', '#a5c46e', '#37694a', '#e0eef0', '#99958b', '#dbad68', '#78916c', '#302c35', '#74538e', '#e6d5a1', '#75b8cd', '#b6c57e', '#c4693e', '#41434a'];
const MINI: Record<string, number> = {
  water: 0, current: 0, shallows: 10, grass: 1, grass_flowers: 1, tallgrass: 1, farm: 1, plains: 11, snow: 3, snow_path: 9, ice: 3, highland: 4, sand: 5, dune: 5,
  marsh: 6, marsh_grass: 6, poison: 6, ash: 7, obsidian: 7, lava: 12, veil_ground: 8, veil_grass: 8, void: 8, pit: 8, dirt_path: 9, cobble: 9, dock_floor: 9, ruin_floor: 9,
};

/** Smooth value noise in 0..1. */
function vn(x: number, y: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

export default function overworld(): GameMap {
  const reg: string[] = new Array<string>(N).fill('~');
  const G: string[] = new Array<string>(N).fill('water');
  const O: (string | null)[] = new Array<string | null>(N).fill(null);
  const FG: (string | null)[] = new Array<string | null>(N).fill(null);
  const TR = new Int8Array(N).fill(-1);
  const flag = new Uint8Array(N);
  /** For the set dresser: where the scatter pass put an object, and which landmarks were built. */
  const scat = new Uint8Array(N);
  const feats: DressFeature[] = [];
  const ents: ReachEntity[] = [];
  const counters = new Map<string, number>();
  const nodes = new Map<string, readonly [number, number]>();
  /** Cells that must be reachable once every spell is owned. */
  const targets: (readonly [number, number])[] = [];
  const noWild: (readonly [number, number, number])[] = []; // x, y, radius without wildlife

  const ix = (x: number, y: number): number => y * W + x;
  const inb = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;
  const terr = (i: number): number => (TR[i]! >= 0 ? TR[i]! : tileTerrain(O[i] ?? G[i]!));
  const zoneAt = (i: number): number => ZONE[reg[i]!]!;
  function ent(type: string, x: number, y: number, props: Props = {}, id = '', w = 1, h = 1): string {
    let eid = id;
    if (eid === '') {
      const n = (counters.get(type) ?? 0) + 1;
      counters.set(type, n);
      eid = `${type}_${n}`;
    }
    ents.push({ id: eid, type, x, y, w, h, props: { ...props } });
    return eid;
  }
  /** Put an object tile; trees get their canopy on the foreground above. */
  function obj(x: number, y: number, tile: string | null, lock = true): void {
    if (!inb(x, y)) return;
    const i = ix(x, y);
    O[i] = tile;
    flag[i] |= RESV;
    if (tile !== null && lock && tileTerrain(tile) !== T_FLOOR) flag[i] |= LOCK;
    const canopy = tile ? CANOPY[tile] : undefined;
    if (canopy && y > 0 && !(flag[ix(x, y - 1)]! & ROAD)) FG[ix(x, y - 1)] = canopy;
  }
  function ground(x: number, y: number, tile: string, f = RESV): void {
    if (!inb(x, y)) return;
    const i = ix(x, y);
    G[i] = tile;
    flag[i] |= f;
  }

  // ------------------------------------------------------------ 1. regions
  interface Disc { x: number; y: number; rx: number; ry: number; r: string; pow: number }
  const discs: Disc[] = [];
  for (const [x, y, rx, ry, r] of LAND) discs.push({ x, y, rx, ry, r, pow: 2 });
  const siteRegion = (cellName: string): string => {
    const c = cell(cellName);
    return REGION_GRID[c.y / 9]![c.x / 10]!;
  };
  for (const t of TOWNS) {
    const s = SETTLEMENTS.find((q) => q.id === t.id)!;
    const r0 = siteRegion(s.cell);
    const r = r0 === 'L' ? 'l' : r0;
    const m = ZONE[r]! >= 2 ? 4.5 : 2;
    discs.push({ x: t.ox + t.w / 2, y: t.oy + t.h / 2, rx: (t.w / 2 + m) * 1.12, ry: (t.h / 2 + m) * 1.12, r, pow: 6 });
  }
  for (const d of DUNGEON_SPECS) {
    const r0 = siteRegion(DUNGEON_SITES.find((q) => q.id === d.id)!.cell);
    discs.push({ x: d.dx, y: d.dy, rx: r0 === 'L' ? 5.6 : 11.5, ry: r0 === 'L' ? 5.6 : 11.5, r: r0 === 'L' ? 'l' : r0, pow: 2 });
  }
  for (const [id, [x, y]] of Object.entries(LONE_WAYSTONES)) {
    discs.push({ x, y, rx: 7, ry: 7, r: siteRegion(WAYSTONES.find((q) => q.id === id)!.cell), pow: 2 });
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ix(x, y);
      if (x < 4 || y < 4 || x >= W - 4 || y >= H - 4) continue;
      let r = '';
      for (const d of discs) {
        const q = Math.abs((x - d.x) / d.rx) ** d.pow + Math.abs((y - d.y) / d.ry) ** d.pow;
        if (q < 0.86 + vn(x, y, 3, 9) * 0.28) {
          r = d.r;
          break;
        }
      }
      if (r === '') {
        const wx = x + (vn(x, y, 13, 11) - 0.5) * 9 + (vn(x, y, 4, 12) - 0.5) * 2.4;
        const wy = y + (vn(x, y, 13, 13) - 0.5) * 8 + (vn(x, y, 4, 14) - 0.5) * 2.2;
        r = REGION_GRID[Math.max(0, Math.min(23, Math.floor(wy / 9)))]![Math.max(0, Math.min(23, Math.floor(wx / 10)))]!;
      }
      reg[i] = r;
    }
  }

  // -------------------------------------------------------------- 2. zones
  const near = (x: number, y: number, r: number, test: (j: number) => boolean): boolean => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy) && test(ix(x + dx, y + dy))) return true;
    return false;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ix(x, y);
      const z = zoneAt(i);
      if (z >= 2 && near(x, y, 2, (j) => zoneAt(j) < z)) flag[i] |= WALL | LOCK | RESV;
    }
  }
  const isWater = (j: number): boolean => reg[j] === '~' || reg[j] === 'L';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ix(x, y);
      const r = reg[i]!;
      G[i] = GROUND[r]!;
      if (flag[i]! & WALL) {
        O[i] = CLIFF[r]!;
        continue;
      }
      if (r === '~') {
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) G[i] = 'current';
        else if (near(x, y, 1, (j) => !isWater(j) && zoneAt(j) === 1)) G[i] = 'shallows';
      } else if (r === 'L') {
        if (near(x, y, 1, (j) => !isWater(j) && zoneAt(j) === 1)) G[i] = 'shallows';
      } else if (ZONE[r] === 1) {
        if (near(x, y, r === 'l' ? 2 : 1, isWater) || (hash(x, y, 3) < 0.5 && near(x, y, 2, isWater))) G[i] = 'sand';
      }
    }
  }

  // -------------------------------------------------------------- 3. water
  for (let y = 4; y < H - 4; y++) {
    for (let x = 4; x < W - 4; x++) {
      const i = ix(x, y);
      if (zoneAt(i) !== 1 || isWater(i) || flag[i]! & WALL) continue;
      for (const rv of RIVERS) {
        let d = 99;
        for (let k = 0; k + 1 < rv.pts.length; k++) d = Math.min(d, distSeg(x, y, rv.pts[k]![0], rv.pts[k]![1], rv.pts[k + 1]![0], rv.pts[k + 1]![1]));
        d += (vn(x, y, 5, 31) - 0.5) * 1.2;
        if (d < rv.hw) {
          G[i] = 'water';
          flag[i] |= WET | RESV;
        } else if (d < rv.hw + 0.9 && hash(x, y, 32) < 0.45 && !(flag[i]! & WET)) {
          G[i] = 'shallows';
          flag[i] |= RESV;
          if (hash(x, y, 33) < 0.4) O[i] = 'reeds';
        }
      }
    }
  }
  for (const [cx, cy, r, liquid, rim] of PONDS) {
    const z = zoneAt(ix(cx, cy));
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const i = ix(x, y);
        if (!inb(x, y) || flag[i]! & WALL || zoneAt(i) !== z || isWater(i)) continue;
        const d = Math.hypot(x - cx, (y - cy) * 1.2) + (vn(x, y, 3, 41) - 0.5) * 1.4;
        if (d < r) {
          G[i] = liquid;
          O[i] = null;
          flag[i] |= WET | RESV | LOCK;
        } else if (d < r + 1.1) {
          G[i] = rim;
          flag[i] |= RESV;
        }
      }
    }
  }

  // -------------------------------------------------------------- 4. sites
  function waystone(id: string, x: number, y: number): void {
    const ws = WAYSTONES.find((q) => q.id === id)!;
    ent('waystone', x, y, { name: ws.name }, id);
    ent('spawn', x, y + 1, { facing: 'down' }, `at_${id}`);
    flag[ix(x, y)] |= LOCK | RESV;
    flag[ix(x, y + 1)] |= RESV;
  }

  function stampTown(t: TownPlan): void {
    const s = SETTLEMENTS.find((q) => q.id === t.id)!;
    const ax = (x: number): number => t.ox + x;
    const ay = (y: number): number => t.oy + y;
    for (let y = 0; y < t.h; y++) {
      for (let x = 0; x < t.w; x++) {
        const i = ix(ax(x), ay(y));
        if (flag[i]! & WALL) throw new Error(`town ${t.id} overlaps a zone wall at ${ax(x)},${ay(y)}`);
        flag[i] |= RESV;
        if (!(flag[i]! & WET)) O[i] = null;
        if (t.base) G[i] = t.base;
        else if (G[i] === 'shallows' && !(flag[i]! & WET)) G[i] = 'sand';
      }
    }
    for (const [tile, x, y, w, h] of t.fills ?? []) {
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
          const i = ix(ax(xx), ay(yy));
          if (flag[i]! & WALL) continue;
          G[i] = tile;
          O[i] = null;
          flag[i] |= RESV | (tileTerrain(tile) === T_FLOOR ? TOWN | ROAD : LOCK);
        }
      }
    }
    for (const [x, y, w, h] of t.streets) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        const i = ix(ax(xx), ay(yy));
        if (G[i] === 'water' || G[i] === 'shallows') {
          if (t.street !== 'dock_floor') O[i] = xx === x || xx === x + w - 1 || w > h ? 'bridge' : 'bridge_v';
          else G[i] = t.street;
        } else if (G[i] !== 'cobble') G[i] = t.street; // a paved square stays paved where streets cross it
        flag[i] |= ROAD | TOWN | RESV;
      }
    }
    for (const [place, x, y, w, h, roofOverride] of t.buildings) {
      const id = `${s.prefix}_${place}`;
      const roof = roofOverride ?? t.roof;
      const wallRows = h >= 4 ? 2 : 1;
      const doorX = x + Math.floor(w / 2);
      for (let yy = 0; yy < h; yy++) {
        for (let xx = 0; xx < w; xx++) {
          const i = ix(ax(x + xx), ay(y + yy));
          let tile = roof;
          if (yy >= h - wallRows) {
            tile = t.wall;
            const upper = yy < h - 1;
            if (t.window && ((upper && wallRows === 2 && xx % 2 === 1) || (!upper && wallRows === 1 && Math.abs(x + xx - doorX) === 2))) tile = t.window;
          }
          if (t.chimney && yy === 0 && xx === w - 2) tile = 'chimney';
          O[i] = tile;
          FG[i] = null;
          G[i] = t.street;
          flag[i] = (flag[i]! | LOCK | RESV) & ~(ROAD | TOWN);
        }
      }
      const dx = ax(doorX);
      const dy = ay(y + h - 1);
      O[ix(dx, dy)] = 'door_tile';
      ent('transition', dx, dy, { targetMap: id, targetSpawn: 'door' }, `to_${id}`);
      ent('spawn', dx, dy + 1, { facing: 'down' }, `out_${id}`);
      if (id === 'wb_home') ent('spawn', dx, dy + 1, { facing: 'down' }, 'start');
      for (let yy = dy + 1; yy < dy + 9; yy++) {
        const i = ix(dx, yy);
        if (flag[i]! & TOWN) break;
        if (flag[i]! & LOCK) throw new Error(`town ${t.id}: door of ${place} is walled in`);
        G[i] = t.street;
        O[i] = null;
        flag[i] |= ROAD | TOWN | RESV;
      }
    }
    for (const [tile, x, y] of t.deco) {
      if (O[ix(ax(x), ay(y))] !== null) throw new Error(`town ${t.id}: decoration ${tile} at ${x},${y} is on a building`);
      obj(ax(x), ay(y), tile);
    }
    waystone(t.id, ax(t.waystone[0]), ay(t.waystone[1]));
    ent('sign', ax(t.sign[0]), ay(t.sign[1]), { text: TOWN_TAGLINE[t.id]! }, `sign_${t.id}`);
    flag[ix(ax(t.sign[0]), ay(t.sign[1]))] |= LOCK;
    ent('poi', ax(Math.floor(t.w / 2)), ay(Math.floor(t.h / 2)), { name: s.name, icon: 'town' }, `poi_${t.id}`);
    for (const [name, look, x, y, text, wander, script] of t.npcs) {
      const i = ix(ax(x), ay(y));
      if (flag[i]! & LOCK || terr(i) !== T_FLOOR) throw new Error(`town ${t.id}: ${name} stands on a blocked cell`);
      ent('npc', ax(x), ay(y), { name, look, text, ...(wander ? { wander: true } : {}), ...(script ? { script } : {}) });
    }
    if (t.rest) {
      ent('rest', ax(t.rest[0]), ay(t.rest[1]));
      flag[ix(ax(t.rest[0]), ay(t.rest[1]))] |= LOCK;
    }
    for (const [dir, [x, y]] of Object.entries(t.exits)) nodes.set(`${t.id}.${dir}`, [ax(x), ay(y)]);
    noWild.push([t.ox + t.w / 2, t.oy + t.h / 2, Math.max(t.w, t.h) / 2 + 6]);
  }
  for (const t of TOWNS) stampTown(t);

  function stampDungeon(d: DungeonSpec): void {
    const site = DUNGEON_SITES.find((q) => q.id === d.id)!;
    const wallTile = `${d.id}_wall`;
    const floorTile = `${d.id}_floor`;
    for (let y = d.dy - d.ht - 1; y <= d.dy + 5; y++) for (let x = d.dx - d.hw - 2; x <= d.dx + d.hw + 2; x++) {
      const i = ix(x, y);
      if (flag[i]! & WALL) throw new Error(`dungeon ${d.id} overlaps a zone wall`);
      flag[i] |= RESV;
      if (!isWater(i)) O[i] = null;
    }
    for (let y = d.dy - d.ht; y <= d.dy; y++) for (let x = d.dx - d.hw; x <= d.dx + d.hw; x++) {
      ground(x, y, floorTile);
      obj(x, y, wallTile);
    }
    for (let y = d.dy + 1; y <= d.dy + 3; y++) for (let x = d.dx - d.hw; x <= d.dx + d.hw; x++) ground(x, y, (x + y) % 5 === 0 ? floorTile : 'ruin_floor');
    const door = ix(d.dx, d.dy);
    O[door] = d.door;
    FG[ix(d.dx, d.dy - 1)] = 'arch_top';
    obj(d.dx - 2, d.dy + 1, 'statue');
    obj(d.dx + 2, d.dy + 1, 'statue');
    obj(d.dx - d.hw, d.dy + 3, 'pillar');
    ent('transition', d.dx, d.dy, { targetMap: `${d.id}_f1`, targetSpawn: 'entrance', cond: `tier:${site.tier},is:wand`, lockedText: SEAL_TEXT[site.tier]! }, `to_${d.id}`);
    ent('spawn', d.dx, d.dy + 1, { facing: 'down' }, `from_${d.id}`);
    ent('poi', d.dx, d.dy, { name: site.name, icon: 'dungeon', dungeon: d.id }, `poi_${d.id}`);
    ent('sign', d.dx + d.hw, d.dy + 3, { text: `${site.name}. ${DUNGEON_SIGN[d.id]!}` }, `sign_${d.id}`);
    // The dog stays outside, and says why at the first door they come to.
    if (site.tier === 1) ent('trigger', d.dx - 1, d.dy + 2, { script: 'first_door', cond: 'is:wand,!dungeon:d01,!dungeon:d02', once: 'seen.first_door' }, `door_scene_${d.id}`, 3, 1);
    flag[ix(d.dx + d.hw, d.dy + 3)] |= LOCK;
    nodes.set(d.id, [d.dx, d.dy + 3]);
    noWild.push([d.dx, d.dy + 2, 7]);
  }
  for (const d of DUNGEON_SPECS) stampDungeon(d);
  // Per-site dressing, so each gateway reads differently from afar.
  {
    const at = (id: string): DungeonSpec => DUNGEON_SPECS.find((d) => d.id === id)!;
    const ring = (d: DungeonSpec, pts: readonly (readonly [number, number, string])[]): void => {
      for (const [x, y, tile] of pts) {
        const i = ix(d.dx + x, d.dy + y);
        if (!(flag[i]! & (LOCK | WALL)) && (terr(i) === T_FLOOR || d.id === 'd02')) obj(d.dx + x, d.dy + y, tile);
      }
    };
    ring(at('d01'), [[-5, -3, 'tree'], [-4, -1, 'bush'], [5, -3, 'tree'], [4, -1, 'bush'], [-5, 2, 'ruin_wall'], [-5, 3, 'ruin_wall'], [5, 2, 'ruin_wall'], [-4, 1, 'flower'], [4, 2, 'flower'], [5, -1, 'tree'], [-5, 0, 'tree'], [0, -5, 'tree'], [-2, -5, 'tree'], [2, -5, 'tree']]);
    ring(at('d02'), [[-4, 2, 'pillar'], [4, 2, 'pillar'], [-4, 0, 'pillar'], [4, 0, 'pillar'], [4, -2, 'ruin_wall'], [-4, -2, 'ruin_wall']]);
    ring(at('d03'), [[-4, -2, 'cliff'], [-4, -1, 'cliff'], [-4, 0, 'cliff'], [4, -2, 'cliff'], [4, -1, 'cliff'], [4, 0, 'cliff'], [-5, -2, 'cliff'], [5, -2, 'cliff'], [-3, -3, 'cliff'], [-1, -3, 'cliff'], [1, -3, 'cliff'], [3, -3, 'cliff'], [-4, 2, 'crate'], [-4, 3, 'barrel'], [4, 2, 'barrel'], [5, 1, 'boulder']]);
    ring(at('d04'), [[-3, 0, 'pillar'], [3, 0, 'pillar'], [-4, 2, 'snow_pine'], [4, 2, 'snow_pine'], [-3, -3, 'snow_rock'], [3, -4, 'snow_rock'], [-4, -1, 'statue'], [4, -1, 'statue']]);
    ring(at('d05'), [[-5, 0, 'cliff_sand'], [-5, -1, 'cliff_sand'], [-6, 0, 'cliff_sand'], [5, 0, 'cliff_sand'], [5, -1, 'cliff_sand'], [6, 0, 'cliff_sand'], [-5, 2, 'pillar'], [5, 2, 'pillar'], [-5, 4, 'bones'], [5, 4, 'cactus'], [0, -4, 'cliff_sand'], [-2, -4, 'cliff_sand'], [2, -4, 'cliff_sand']]);
    ring(at('d06'), [[-3, 1, 'tomb'], [-3, 3, 'tomb'], [3, 1, 'tomb'], [4, 3, 'tomb'], [-4, 2, 'dead_tree'], [4, -1, 'dead_tree'], [-4, -2, 'dead_tree'], [3, -3, 'tomb'], [0, 5, 'bones'], [-4, 5, 'tomb'], [4, 5, 'bones']]);
    ring(at('d07'), [[-5, 0, 'lava_rock'], [5, 0, 'lava_rock'], [-5, -2, 'pillar'], [5, -2, 'pillar'], [-5, 2, 'pillar'], [5, 2, 'pillar'], [-6, 1, 'lava_rock'], [6, 1, 'lava_rock'], [-5, 4, 'dead_tree'], [5, 4, 'bones']]);
    ring(at('d08'), [[-4, 0, 'crystal'], [4, 0, 'crystal'], [-4, 2, 'pillar'], [4, 2, 'pillar'], [-5, -2, 'veil_tree'], [5, -2, 'veil_tree'], [-5, 4, 'crystal'], [5, 4, 'rift_crack'], [0, -5, 'crystal'], [-4, 4, 'rift_crack']]);
    // The fortress stands behind a lava moat; the palace stands in the shallows.
    const d7 = at('d07');
    for (let y = d7.dy - d7.ht; y <= d7.dy; y++) for (const x of [d7.dx - 6, d7.dx + 6, d7.dx - 7, d7.dx + 7]) {
      const i = ix(x, y);
      if (!(flag[i]! & (LOCK | WALL))) {
        G[i] = 'lava';
        O[i] = null;
        flag[i] |= LOCK | RESV;
      }
    }
    // Corruption that heals when the rift closes, and the things that came through.
    const spots: readonly (readonly [number, number])[] = [[-5, 1], [5, 3], [-3, 5], [3, 5], [-1, 4], [6, -1], [-6, 3], [1, 6], [0, 2], [-2, 2], [4, 6]];
    // These first offsets only decide which forecourt cells are kept clear of scenery (changing
    // them would re-roll the dressing of the whole world). The pack itself is moved back from
    // the door in step 13b, once the scenery is final.
    const lurk: readonly (readonly [number, number, string])[] = [[-3, 4, 'rift_mite'], [3, 4, 'rift_mite'], [0, 6, 'veil_shade'], [-5, 5, 'rift_mite'], [5, 6, 'rift_mite'], [-1, 7, 'veil_shade'], [-2, 3, 'rift_mite'], [2, 2, 'rift_mite'], [1, 3, 'veil_shade'], [-1, 2, 'rift_mite']];
    for (const d of DUNGEON_SPECS) {
      let n = 0;
      for (const [x, y] of spots) {
        const i = ix(d.dx + x, d.dy + y);
        if (n >= 7 || flag[i]! & (LOCK | WALL) || terr(i) !== T_FLOOR || O[i] !== null) continue;
        ent('patch', d.dx + x, d.dy + y, { cond: `!restored.${d.id}`, terrain: 0, tile: n % 3 === 2 ? 'rift_crack' : 'corruption' }, `${d.id}_scar_${++n}`);
        flag[i] |= RESV;
      }
      let m = 0;
      for (const [x, y, kind] of lurk) {
        const i = ix(d.dx + x, d.dy + y);
        if (m >= 5 || flag[i]! & (LOCK | WALL) || terr(i) !== T_FLOOR || O[i] !== null) continue;
        // Never inside (or at the very gate of) a settlement, however near the gateway stands.
        if (TOWNS.some((t) => d.dx + x >= t.ox - 3 && d.dx + x < t.ox + t.w + 3 && d.dy + y >= t.oy - 3 && d.dy + y < t.oy + t.h + 3)) continue;
        ent('enemy', d.dx + x, d.dy + y, { kind, dimensional: d.id }, `${d.id}_rift_${++m}`);
        flag[i] |= RESV;
      }
    }
  }

  function plaza(id: string, cx: number, cy: number, r: number): void {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      const i = ix(x, y);
      if (flag[i]! & WALL) throw new Error(`waystone ${id} overlaps a zone wall`);
      O[i] = null;
      ground(x, y, 'cobble');
    }
    for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]] as const) obj(cx + dx, cy + dy, 'pillar');
    waystone(id, cx, cy);
    nodes.set(`ws.${id}`, [cx, cy + r]);
    noWild.push([cx, cy, 5]);
  }
  for (const [id, [x, y]] of Object.entries(LONE_WAYSTONES)) plaza(id, x, y, id === 'ancient_crossroads' ? 4 : 2);
  {
    // The Ancient Crossroads: a monument court where the four roads meet.
    const [cx, cy] = LONE_WAYSTONES.ancient_crossroads!;
    obj(cx, cy - 3, 'monument');
    for (const [dx, dy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) obj(cx + dx, cy + dy, 'statue');
    ent('poi', cx, cy - 3, { name: 'Ancient Crossroads', icon: 'landmark' }, 'poi_crossroads');
  }

  // The secluded fishing spot east of Willowbrook, where the breach opened.
  {
    const fx = 129;
    let fy = 160;
    while (G[ix(fx, fy)] !== 'water') fy++;
    while (G[ix(fx, fy)] === 'water') fy++;
    for (let y = fy; y <= fy + 8; y++) {
      for (let x = 125; x <= 135; x++) {
        const i = ix(x, y);
        if (G[i] === 'water' && flag[i]! & WET) continue;
        const edge = x === 125 || x === 135 || y === fy + 8;
        O[i] = null;
        G[i] = hash(x, y, 51) < 0.25 ? 'grass_flowers' : 'grass';
        flag[i] |= RESV;
        if (edge && !(x === 125 && (y === fy + 5 || y === fy + 6))) obj(x, y, 'tree');
      }
    }
    ent('spawn', fx, fy, { facing: 'up' }, 'intro_fish');
    // The opening (src/game/opening.ts): the stranger on the boardwalk, and where Continue starts after he has gone.
    ent('npc', 120, 173, { name: 'Old man', look: 'oswin', script: 'opening_3', facing: 'right', cond: 'op.on,!op.met' }, 'old_man');
    ent('spawn', 119, 174, { facing: 'right' }, 'opening_road');
    ent('fishing', fx, fy - 1, { table: 'common' }, 'fishing_breach');
    ent('spawn', 131, fy + 4, { facing: 'right' }, 'intro_portal');
    ent('spawn', 128, fy + 2, { facing: 'right' }, 'intro_oswin');
    ent('spawn', 132, fy + 3, { facing: 'left' }, 'intro_vaelkor');
    ent('spawn', 132, fy + 5, { facing: 'down' }, 'from_veil');
    ent('transition', 132, fy + 4, { targetMap: 'veil', targetSpawn: 'entrance', cond: 'is:finale', lockedText: "The light pushes you back. The wand isn't strong enough yet." }, 'to_veil');
    ent('poi', 132, fy + 4, { name: 'The Breach', icon: 'landmark', cond: 'has_wand' }, 'poi_breach');
    // The scar is not there until the opening scene tears it open.
    // (One crack under it, where it stands.)
    ent('patch', 132, fy + 4, { cond: 'breach_open|has_wand', terrain: 0, tile: 'rift_crack' }, 'breach_scar_1');
    nodes.set('breach', [126, fy + 5]);
    noWild.push([130, fy + 4, 9]);
  }
  noWild.push([109, 173, 13]);

  // -------------------------------------------------------------- 5. roads
  const signSpots: (readonly [number, number, string])[] = [];
  function route(from: string, to: string, gated: boolean): number[] {
    const a = nodes.get(from);
    const b = nodes.get(to);
    if (!a || !b) throw new Error(`road ${from} -> ${to}: unknown node`);
    const cost = (i: number): number => {
      const x = i % W;
      const y = (i - x) / W;
      if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) return Infinity;
      const f = flag[i]!;
      if (f & GATE) return gated ? Infinity : 0.5;
      if (f & WALL) return gated ? 40 : Infinity;
      if (f & ROAD) return 0.5;
      if (f & LOCK) return Infinity;
      if (reg[i] === '~') return Infinity;
      const t = terr(i);
      if (t === T_DEEP || t === T_SHALLOW) return 9;
      if (t !== T_FLOOR) return Infinity;
      if (f & RESV) return 3;
      return 1 + 1.5 * vn(x, y, 6, 77);
    };
    const dist = new Float32Array(N * 4).fill(Infinity);
    const prev = new Int32Array(N * 4).fill(-1);
    const heap: number[] = []; // pairs packed as [f, state]
    const push = (f: number, s: number): void => {
      heap.push(f, s);
      let c = heap.length / 2 - 1;
      while (c > 0) {
        const p = (c - 1) >> 1;
        if (heap[p * 2]! <= heap[c * 2]!) break;
        for (const o of [0, 1]) [heap[p * 2 + o], heap[c * 2 + o]] = [heap[c * 2 + o]!, heap[p * 2 + o]!];
        c = p;
      }
    };
    const pop = (): number => {
      const s = heap[1]!;
      const lf = heap[heap.length - 2]!;
      const ls = heap[heap.length - 1]!;
      heap.length -= 2;
      if (heap.length > 0) {
        heap[0] = lf;
        heap[1] = ls;
        let p = 0;
        const n = heap.length / 2;
        for (;;) {
          let m = p;
          for (const c of [p * 2 + 1, p * 2 + 2]) if (c < n && heap[c * 2]! < heap[m * 2]!) m = c;
          if (m === p) break;
          for (const o of [0, 1]) [heap[p * 2 + o], heap[m * 2 + o]] = [heap[m * 2 + o]!, heap[p * 2 + o]!];
          p = m;
        }
      }
      return s;
    };
    const DX = [1, -1, 0, 0];
    const DY = [0, 0, 1, -1];
    const goal = ix(b[0], b[1]);
    const hfn = (i: number): number => (Math.abs((i % W) - b[0]) + Math.abs(Math.floor(i / W) - b[1])) * 0.5;
    for (let d = 0; d < 4; d++) {
      dist[ix(a[0], a[1]) * 4 + d] = 0;
      push(hfn(ix(a[0], a[1])), ix(a[0], a[1]) * 4 + d);
    }
    let end = -1;
    while (heap.length > 0) {
      const s = pop();
      const i = s >> 2;
      if (i === goal) {
        end = s;
        break;
      }
      const x = i % W;
      const y = (i - x) / W;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d]!;
        const ny = y + DY[d]!;
        if (!inb(nx, ny)) continue;
        const j = ix(nx, ny);
        const c = j === goal ? 1 : cost(j);
        if (c === Infinity) continue;
        const nd = dist[s]! + c + (d === (s & 3) ? 0 : 1.5);
        if (nd < dist[j * 4 + d]!) {
          dist[j * 4 + d] = nd;
          prev[j * 4 + d] = s;
          push(nd + hfn(j), j * 4 + d);
        }
      }
    }
    if (end < 0) throw new Error(`road ${from} -> ${to}: no route`);
    const path: number[] = [];
    for (let s = end; s >= 0; s = prev[s]!) if (path[path.length - 1] !== s >> 2) path.push(s >> 2);
    return path.reverse();
  }

  const roadCells: { i: number; main: boolean; horiz: boolean }[] = [];
  /** Every road as laid, and which road first claimed each cell (for the signposts). */
  const laid: { from: string; to: string; path: number[]; shared: boolean[] }[] = [];
  const owner = new Int16Array(N).fill(-1);
  for (const [from, to, main, gate] of ROADS) {
    const path = route(from, to, gate !== undefined);
    laid.push({ from, to, path, shared: path.map((i) => owner[i]! >= 0) });
    for (const i of path) if (owner[i]! < 0) owner[i] = laid.length - 1;
    // The walk of the opening scene stays peaceful.
    if (to === 'breach') path.forEach((i, k) => k % 4 === 0 && noWild.push([i % W, Math.floor(i / W), 7]));
    let run: number[] = [];
    let runs = 0;
    const closeRun = (k: number): void => {
      if (run.length === 0 || !gate) return;
      runs++;
      const horiz = Math.abs(path[k - 1]! - path[Math.max(0, k - 2)]!) === 1;
      for (const i of run) {
        flag[i] = (flag[i]! & ~WALL) | GATE | LOCK | RESV | ROAD;
        O[i] = null;
        FG[i] = null;
        if (gate === 'current') {
          G[i] = 'current';
          // A washed-out crossing is a stretch of river, not a one-tile notch:
          // the fast water also runs through the wall on both sides of the road
          // (up to three cells each way). Only wall cells change, so the one
          // way across still needs Frost.
          for (const side of horiz ? [-W, W] : [-1, 1]) {
            for (let n = 1, j = i + side; n <= 3 && j >= 0 && j < N && flag[j]! & WALL && !(flag[j]! & GATE) && (horiz || Math.floor(j / W) === Math.floor(i / W)); n++, j += side) {
              flag[j] = (flag[j]! & ~WALL) | LOCK | RESV | WET;
              G[j] = 'current';
              O[j] = null;
              FG[j] = null;
            }
          }
        } else if (gate === 'reveal') {
          G[i] = 'void';
          ent('patch', i % W, Math.floor(i / W), { cond: 'is:revealed', terrain: 0, tile: horiz ? 'bridge' : 'bridge_v' });
        } else G[i] = PATH[reg[i]!]!;
      }
      const last = run[run.length - 1]!;
      const ob = GATE_OBSTACLE[gate];
      if (ob) ent('obstacle', last % W, Math.floor(last / W), { kind: ob[0], weak: ob[1] }, `gate_${gate}_${from.replace(/\W/g, '_')}`);
      // A warning sign on each side of the pass.
      for (const q of [path[k - run.length - 3], path[k + 2]]) if (q !== undefined) signSpots.push([q % W, Math.floor(q / W), GATE_SIGN[gate]]);
      run = [];
    };
    path.forEach((i, k) => {
      if (flag[i]! & WALL) run.push(i);
      else closeRun(k);
    });
    if (gate && runs === 0) throw new Error(`road ${from} -> ${to}: expected to cross a zone wall`);
    path.forEach((i, k) => {
      const o = path[k + 1] ?? path[k - 1] ?? i;
      flag[i] |= ROAD | RESV;
      roadCells.push({ i, main, horiz: Math.abs(o - i) === 1 });
    });
  }
  for (const { i, horiz } of roadCells) {
    const f = flag[i]!;
    if (f & (GATE | TOWN)) continue;
    const t = terr(i);
    if (t === T_DEEP || t === T_SHALLOW) {
      if (O[i] !== 'bridge' && O[i] !== 'bridge_v') O[i] = horiz ? 'bridge' : 'bridge_v';
    } else if (G[i] !== 'cobble' && G[i] !== 'ruin_floor' && !G[i]!.endsWith('_floor')) {
      G[i] = PATH[reg[i]!]!;
      O[i] = null;
    }
    FG[i] = null;
  }
  for (const { i, main } of roadCells) {
    if (!main || flag[i]! & (GATE | TOWN) || O[i] !== null) continue;
    for (const j of [i + 1, i + W]) {
      if (flag[j]! & (WALL | LOCK | GATE | TOWN | ROAD | WET) || reg[j] === '~' || terr(j) !== T_FLOOR || O[j] !== null) continue;
      if (flag[j]! & RESV && G[j] !== GROUND[reg[j]!]) continue;
      G[j] = PATH[reg[j]!]!;
      FG[j] = null;
      flag[j] |= ROAD | RESV;
    }
  }
  /** A free, plain cell beside (x, y) for a signpost: off the road, not in anyone's way. */
  function signNear(x: number, y: number, text: string, id = '', r0 = 1): void {
    for (let r = r0; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const i = ix(x + dx, y + dy);
        if (!inb(x + dx, y + dy) || flag[i]! & (ROAD | LOCK | WALL | GATE | WET) || terr(i) !== T_FLOOR || O[i] !== null) continue;
        if (ents.some((e) => e.x === x + dx && e.y === y + dy)) continue;
        // Never beside a gate: the pass must stay one clean tile wide.
        if (near(x + dx, y + dy, 1, (j) => (flag[j]! & GATE) !== 0)) continue;
        ent('sign', x + dx, y + dy, { text }, id);
        flag[i] |= LOCK | RESV;
        return;
      }
    }
  }
  for (const [x, y, text] of signSpots) signNear(x, y, text);

  // Signposts: one outside every settlement gate and at every lone waystone,
  // naming where each road leads, and one wherever a road forks in the wild.
  {
    const placeName = (node: string): string => {
      if (node === 'breach') return 'the fishing spot';
      if (node.startsWith('ws.')) return WAYSTONES.find((q) => q.id === node.slice(3))!.name;
      const d = DUNGEON_SITES.find((q) => q.id === node);
      return d ? d.name : SETTLEMENTS.find((q) => q.id === node.split('.')[0])!.name;
    };
    const DIRS = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];
    /** Compass word for the way `path` runs from index k (step +1 or -1). */
    const heading = (path: readonly number[], k: number, step: number, look = 16): string => {
      const a = path[k]!;
      const b = path[Math.max(0, Math.min(path.length - 1, k + step * look))]!;
      const dx = (b % W) - (a % W);
      const dy = Math.floor(b / W) - Math.floor(a / W);
      return DIRS[(Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8]!;
    };
    /**
     * A road may set off well to one side of the place it leads to (the road
     * from Fisherman's Crossing runs west before it turns north to the
     * crossroads). When the road's heading is a quarter turn or more away from
     * the straight line to the place, the post names the direction between
     * the two, so it is never a quarter turn wrong about where the place is.
     */
    const toward = (dir: string, x: number, y: number, node: string): string => {
      const dest = nodes.get(node);
      if (!dest) return dir;
      const a = DIRS.indexOf(dir);
      const b = (Math.round(Math.atan2(dest[0] - x, -(dest[1] - y)) / (Math.PI / 4)) + 8) % 8;
      const turn = ((b - a + 12) % 8) - 4; // -4..3 eighths from the road to the place
      if (Math.abs(turn) < 2) return dir;
      return DIRS[(a + Math.sign(turn) * Math.floor(Math.abs(turn) / 2) + 8) % 8]!;
    };
    const posts: { x: number; y: number; ways: Map<string, Set<string>>; head: string }[] = [];
    const add = (x: number, y: number, head: string, dir: string, name: string): void => {
      let p = posts.find((q) => q.x === x && q.y === y);
      if (!p) posts.push((p = { x, y, ways: new Map(), head }));
      if (![...p.ways.values()].some((set) => set.has(name))) p.ways.set(dir, (p.ways.get(dir) ?? new Set()).add(name));
    };
    for (const r of laid) {
      for (const [node, k, step, other] of [[r.from, 0, 1, r.to], [r.to, r.path.length - 1, -1, r.from]] as const) {
        if (!node.includes('.')) continue; // dungeon fronts and the breach have their own signs
        const [x, y] = nodes.get(node)!;
        if (placeName(node) !== placeName(other)) add(x, y, node.startsWith('ws.') ? `${placeName(node)}. ` : '', toward(heading(r.path, k, step, 30), x, y, other), placeName(other));
      }
    }
    const nodePosts = posts.length;
    laid.forEach((r, n) => {
      for (let k = 1; k < r.path.length; k++) {
        if (r.shared[k] === r.shared[k - 1]) continue;
        // Leaving an older road at k - 1, or joining one at k.
        const leaving = r.shared[k - 1]!;
        const at = leaving ? k - 1 : k;
        const c = r.path[at]!;
        const x = c % W;
        const y = Math.floor(c / W);
        if (flag[c]! & (TOWN | GATE) || posts.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < 12)) continue;
        const old = laid[owner[c]!]!;
        const m = old.path.indexOf(c);
        if (old === laid[n] || m < 0) continue;
        add(x, y, '', heading(r.path, at, leaving ? 1 : -1), placeName(leaving ? r.to : r.from));
        add(x, y, '', heading(old.path, m, 1), placeName(old.to));
        add(x, y, '', heading(old.path, m, -1), placeName(old.from));
      }
    });
    const start = nodes.get('willowbrook.n')!;
    posts.forEach((p, n) => {
      let text = DIRS.filter((d) => p.ways.has(d)).map((d) => `${d}: ${[...p.ways.get(d)!].join(', ')}.`).join(' ');
      // The first signpost of the game also says which way the first two towns lie.
      if (p.x === start[0] && p.y === start[1]) text += ' Then west for Leafhollow, or east for Stillwater.';
      const before = ents.length;
      signNear(p.x, p.y, p.head + text, `post_${n < nodePosts ? 'gate' : 'fork'}_${n + 1}`);
      if (ents.length === before && n < nodePosts) throw new Error(`no room for the signpost at ${p.x},${p.y}`);
    });
  }

  // ------------------------------------------------------------ 6. secrets
  function snap(cx: number, cy: number, w: number, h: number, zone: number, radius = 14): readonly [number, number] {
    let best: readonly [number, number] | null = null;
    let bestD = Infinity;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= bestD) continue;
        let ok = true;
        for (let yy = y - 1; yy <= y + h && ok; yy++) for (let xx = x - 1; xx <= x + w && ok; xx++) {
          const i = ix(xx, yy);
          ok = xx >= 6 && yy >= 6 && xx < W - 6 && yy < H - 6 && !(flag[i]! & (RESV | LOCK | WALL | WET | ROAD)) && zoneAt(i) === zone && !isWater(i) && terr(i) === T_FLOOR;
        }
        if (ok) {
          best = [x, y];
          bestD = d;
        }
      }
    }
    if (!best) throw new Error(`no room for a ${w}x${h} feature near ${cx},${cy} (zone ${zone})`);
    return best;
  }
  function reward(spec: string, x: number, y: number, extra: Props, tag: string): void {
    if (spec === 'fragment') ent('pickup', x, y, { item: 'fragment', ...extra }, `frag_${tag}`);
    else ent('chest', x, y, { item: spec, ...extra }, `chest_${tag}`);
    flag[ix(x, y)] |= LOCK | RESV;
  }
  const caveSigns: (readonly [number, number, string])[] = [];
  function caveDoor(id: string, x: number, y: number, signY: number): void {
    ent('poi', x, y, { name: CAVE_NAMES[id]!, icon: 'cave' }, `poi_${id}`);
    caveSigns.push([x + 1, signY, id]);
    O[ix(x, y)] = 'cave_entrance';
    flag[ix(x, y)] |= LOCK | RESV;
    ent('transition', x, y, { targetMap: id, targetSpawn: 'door' }, `to_${id}`);
    ent('spawn', x, y + 1, { facing: 'down' }, `out_${id}`);
    flag[ix(x, y + 1)] |= RESV | LOCK;
    O[ix(x, y + 1)] = null;
  }
  SECRETS.forEach(([sx, sy, zone, style, spec], n) => {
    const tag = String(n + 1).padStart(2, '0');
    const cave = spec.startsWith('cave:') ? spec.slice(5) : '';
    if (style === 'roots' || style === 'rubble' || style === 'fog' || style === 'barrier') {
      // A walled nook, 5 x 5, whose only gap (bottom centre) is a spell obstacle.
      const [x, y] = snap(sx - 2, sy - 2, 5, 6, zone);
      const r = reg[ix(x + 2, y + 2)]!;
      for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 5; xx++) {
        const i = ix(x + xx, y + yy);
        const edge = xx === 0 || yy === 0 || xx === 4 || yy === 4;
        O[i] = edge ? (cave ? CLIFF[r]! : ROCK[r]!) : null;
        FG[i] = null;
        flag[i] |= LOCK | RESV;
      }
      O[ix(x + 2, y + 4)] = null;
      const ob = GATE_OBSTACLE[style]!;
      ent('obstacle', x + 2, y + 4, { kind: ob[0], weak: ob[1] }, `nook_${tag}`);
      if (cave) caveDoor(cave, x + 2, y, y + 6);
      else reward(spec, x + 2, y + 2, {}, tag);
      flag[ix(x + 2, y + 5)] |= RESV;
      targets.push([x + 2, y + 5]);
    } else if (style === 'moat:current' || style === 'moat:lava') {
      const [x, y] = snap(sx - 3, sy - 3, 7, 8, zone);
      for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 7; xx++) {
        const i = ix(x + xx, y + yy);
        const d = Math.max(Math.abs(xx - 3), Math.abs(yy - 3));
        O[i] = null;
        FG[i] = null;
        if (d >= 2) G[i] = style === 'moat:lava' ? 'lava' : 'current';
        flag[i] |= LOCK | RESV;
      }
      reward(spec, x + 3, y + 3, {}, tag);
      flag[ix(x + 3, y + 7)] |= RESV;
      targets.push([x + 3, y + 7]);
    } else if (cave) {
      const [x, y] = style === 'at' ? [sx - 1, sy - 1] : snap(sx - 1, sy - 1, 3, 3, zone);
      const r = reg[ix(x + 1, y + 1)]!;
      for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 3; xx++) {
        O[ix(x + xx, y + yy)] = CLIFF[r]!;
        FG[ix(x + xx, y + yy)] = null;
        flag[ix(x + xx, y + yy)] |= LOCK | RESV;
      }
      caveDoor(cave, x + 1, y + 1, y + 2);
      targets.push([x + 1, y + 2]);
    } else {
      const [x, y] = style === 'at' ? [sx, sy] : snap(sx, sy, 1, 2, zone);
      O[ix(x, y)] = null;
      if (terr(ix(x, y)) !== T_FLOOR) G[ix(x, y)] = GROUND[reg[ix(x, y)]!] === 'water' ? 'sand' : GROUND[reg[ix(x, y)]!]!;
      reward(spec, x, y, style === 'hidden' ? { hidden: true } : style === 'phase' ? { phase: 'b' } : {}, tag);
      O[ix(x, y + 1)] = null;
      flag[ix(x, y + 1)] |= RESV;
      targets.push([x, y + 1]);
    }
  });
  if (CAVE_IDS.some((id) => !ents.some((e) => e.id === `out_${id}`))) throw new Error('a cave entrance is missing');
  for (const [x, y, id] of caveSigns) {
    const before = ents.length;
    signNear(x, y, `${CAVE_NAMES[id]!}. ${CAVE_SIGN[id]!}`.trim(), `sign_${id}`, 0);
    if (ents.length === before) throw new Error(`no room for the sign of ${id}`);
  }

  REST_SPOTS.forEach(([sx, sy, zone]) => {
    const [x, y] = snap(sx - 1, sy - 1, 3, 3, zone);
    ent('rest', x + 1, y + 1);
    flag[ix(x + 1, y + 1)] |= LOCK | RESV;
    obj(x, y + 1, zone === 4 ? 'lava_rock' : 'stump');
    obj(x + 2, y, ROCK[reg[ix(x + 2, y)]!]!);
    flag[ix(x + 1, y + 2)] |= RESV;
    targets.push([x + 1, y + 2]);
  });

  FISHING.forEach(([sx, sy, table], n) => {
    let best: readonly [number, number, number, number] | null = null;
    let bestD = Infinity;
    for (let y = sy - 9; y <= sy + 9; y++) for (let x = sx - 9; x <= sx + 9; x++) {
      if (!inb(x, y)) continue;
      const i = ix(x, y);
      const liquid = table === 'lava' ? G[i] === 'lava' : G[i] === 'water' || G[i] === 'shallows';
      if (!liquid || O[i] !== null || ents.some((e) => e.x === x && e.y === y)) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
        const j = ix(x + dx, y + dy);
        const d = Math.hypot(x - sx, y - sy);
        if (d < bestD && (terr(j) === T_FLOOR || terr(j) === 8) && !(flag[j]! & (WALL | GATE)) && O[j] === null && !ents.some((e) => e.x === x + dx && e.y === y + dy)) {
          best = [x, y, x + dx, y + dy];
          bestD = d;
        }
      }
    }
    if (!best) throw new Error(`no bank for fishing spot near ${sx},${sy}`);
    ent('fishing', best[0], best[1], { table }, `fishing_${n + 1}`);
    flag[ix(best[2], best[3])] |= RESV;
    targets.push([best[2], best[3]]);
  });

  // ---------------------------------------------------------- 7. landmarks
  const blob = (cx: number, cy: number, r: number, seed: number, fn: (x: number, y: number, d: number) => void): void => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const d = Math.hypot(x - cx, y - cy) + (vn(x, y, 2.5, seed) - 0.5) * 1.2;
      if (d < r + 1) fn(x, y, d);
    }
  };
  function feature(kind: string, x: number, y: number, r: string, seed: number): void {
    // (x, y) is the top-left of a free 7 x 6 area.
    const cx = x + 3;
    const cy = y + 3;
    const pool = (liquid: string, rim: string, rad: number, lock: boolean): void =>
      blob(cx, cy, rad, seed, (px, py, d) => {
        if (d < rad) ground(px, py, liquid, lock ? RESV | LOCK : RESV);
        else if (G[ix(px, py)] !== liquid) ground(px, py, rim);
      });
    switch (kind) {
      case 'farm':
        for (let yy = 1; yy <= 3; yy++) for (let xx = 1; xx <= 5; xx++) ground(x + xx, y + yy, 'farm');
        for (let xx = 0; xx <= 6; xx++) if (xx !== 3) obj(x + xx, y, 'fence');
        for (let yy = 1; yy <= 4; yy++) obj(x, y + yy, 'fence');
        for (let xx = 1; xx <= 6; xx++) obj(x + xx, y + 4, 'fence');
        break;
      case 'grove':
        for (const [dx, dy] of [[1, 1], [3, 0], [5, 1], [2, 3], [4, 3], [0, 4], [6, 4]] as const) obj(x + dx, y + dy + 1, r === 'l' ? 'palm' : 'tree');
        for (const [dx, dy] of [[3, 2], [1, 3], [5, 3]] as const) obj(x + dx, y + dy + 1, 'flower');
        break;
      case 'pond':
        pool('water', 'shallows', 1.8, true);
        obj(cx - 3, cy, 'reeds');
        obj(cx + 3, cy - 1, 'reeds');
        break;
      case 'bigtree':
        obj(cx, cy, 'tree');
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, 2]] as const) ground(cx + dx, cy + dy, 'grass_flowers');
        obj(cx - 2, cy + 1, 'stump');
        break;
      case 'statues':
        obj(cx - 2, cy, 'statue');
        obj(cx + 2, cy, 'statue');
        for (let xx = -2; xx <= 2; xx++) ground(cx + xx, cy + 1, r === 'N' ? 'snow_path' : 'cobble');
        break;
      case 'monument':
        for (let yy = -1; yy <= 1; yy++) for (let xx = -2; xx <= 2; xx++) ground(cx + xx, cy + yy, 'cobble');
        obj(cx, cy, 'monument');
        obj(cx - 2, cy - 1, 'pillar');
        obj(cx + 2, cy - 1, 'pillar');
        break;
      case 'circle':
        for (const [dx, dy] of [[-2, -1], [0, -2], [2, -1], [-2, 1], [2, 1], [0, 2]] as const) obj(cx + dx, cy + dy, 'pillar');
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) ground(cx + dx, cy + dy, 'ruin_floor');
        break;
      case 'ruin':
        for (let yy = 0; yy <= 4; yy++) for (let xx = 0; xx <= 5; xx++) {
          const edge = xx === 0 || yy === 0 || xx === 5 || yy === 4;
          if (!edge) ground(x + xx, y + yy, 'ruin_floor');
          else if (hash(x + xx, y + yy, seed) < 0.62 && !(yy === 4 && (xx === 2 || xx === 3))) obj(x + xx, y + yy, 'ruin_wall');
        }
        obj(x + 2, y + 2, hash(x, y, seed + 1) < 0.5 ? 'pot' : 'bones');
        break;
      case 'glade':
        blob(cx, cy, 2, seed, (px, py) => ground(px, py, 'grass_flowers'));
        obj(cx, cy, 'stump');
        obj(cx - 1, cy + 1, 'mushroom');
        obj(cx + 2, cy, 'mushroom');
        obj(cx + 1, cy - 1, 'flower');
        break;
      case 'icepond':
        pool('ice', 'snow', 2.2, false);
        obj(cx + 3, cy + 1, 'snow_rock');
        break;
      case 'pines':
        for (const [dx, dy] of [[1, 1], [3, 0], [5, 1], [2, 3], [4, 3], [0, 3], [6, 3]] as const) obj(x + dx, y + dy + 1, r === 'N' ? 'snow_pine' : 'pine');
        break;
      case 'crag':
        for (const [dx, dy] of [[2, 1], [3, 1], [4, 1], [2, 2], [3, 2], [4, 2], [5, 2], [3, 3]] as const) obj(x + dx, y + dy, CLIFF[r]!);
        obj(x + 1, y + 3, ROCK[r]!);
        obj(x + 5, y + 3, ROCK[r]!);
        break;
      case 'boulders':
        for (const [dx, dy] of [[1, 1], [2, 1], [4, 2], [5, 3], [2, 3], [3, 4]] as const) obj(x + dx, y + dy, hash(x + dx, y + dy, seed) < 0.5 ? ROCK[r]! : 'rock');
        break;
      case 'oasis':
        pool('water', 'shallows', 1.4, true);
        obj(cx - 3, cy - 1, 'palm');
        obj(cx + 3, cy, 'palm');
        obj(cx - 2, cy + 2, 'palm');
        break;
      case 'bones':
        for (const [dx, dy] of [[2, 1], [3, 2], [4, 2], [5, 3], [2, 3]] as const) obj(x + dx, y + dy, 'bones');
        obj(x + 4, y + 1, 'rock');
        break;
      case 'dunes':
        blob(cx, cy, 2.4, seed, (px, py) => ground(px, py, 'dune'));
        obj(cx - 1, cy, 'cactus');
        obj(cx + 2, cy + 1, 'cactus');
        break;
      case 'poison':
        pool('poison', 'marsh_grass', 1.8, false);
        obj(cx - 3, cy - 1, 'dead_tree');
        obj(cx + 3, cy + 1, 'dead_tree');
        break;
      case 'swamp':
        pool('shallows', 'marsh_grass', 2.2, false);
        obj(cx, cy, 'lilypad');
        obj(cx - 1, cy + 1, 'lilypad');
        obj(cx + 1, cy - 1, 'reeds');
        obj(cx - 3, cy, 'swamp_tree');
        obj(cx + 3, cy - 1, 'swamp_tree');
        break;
      case 'lavapool':
        pool('lava', 'obsidian', 1.8, true);
        obj(cx + 3, cy + 1, 'lava_rock');
        break;
      case 'spires':
        blob(cx, cy, 2.2, seed, (px, py) => ground(px, py, 'obsidian'));
        for (const [dx, dy] of [[-1, -1], [1, 0], [0, 1], [-2, 1]] as const) obj(cx + dx, cy + dy, 'lava_rock');
        obj(cx + 2, cy - 1, 'dead_tree');
        break;
      case 'crystals':
        blob(cx, cy, 2, seed, (px, py) => ground(px, py, 'veil_grass'));
        for (const [dx, dy] of [[-1, -1], [1, 0], [0, 1], [2, -1], [-2, 1]] as const) obj(cx + dx, cy + dy, 'crystal');
        break;
      case 'voidpit':
        pool('void', 'veil_ground', 1.5, true);
        obj(cx - 3, cy, 'rift_crack');
        obj(cx + 3, cy + 1, 'rift_crack');
        obj(cx, cy + 3, 'crystal');
        break;
      case 'veilgrove':
        for (const [dx, dy] of [[1, 1], [3, 0], [5, 1], [2, 3], [4, 3]] as const) obj(x + dx, y + dy + 1, 'veil_tree');
        blob(cx, cy, 2, seed, (px, py) => ground(px, py, 'veil_grass'));
        break;
      default:
        throw new Error(`unknown feature ${kind}`);
    }
  }
  for (let cr = 1; cr < 23; cr++) {
    for (let cc = 1; cc < 23; cc++) {
      const px = cc * 10 + 1 + Math.floor(hash(cc, cr, 61) * 3);
      const py = cr * 9 + 1 + Math.floor(hash(cc, cr, 62) * 2);
      const r = reg[ix(px + 3, py + 3)]!;
      const list = FEATURES[r];
      if (!list || hash(cc, cr, 63) < 0.12) continue;
      let ok = true;
      for (let y = py - 1; y <= py + 6 && ok; y++) for (let x = px - 1; x <= px + 7 && ok; x++) {
        const i = ix(x, y);
        ok = !(flag[i]! & (RESV | LOCK | WALL | WET | ROAD)) && reg[i] === r;
      }
      if (ok) {
        const kind = list[Math.floor(hash(cc, cr, 64) * list.length)]!;
        feature(kind, px, py, r, cc * 31 + cr);
        feats.push({ kind, x: px, y: py, r, seed: cc * 31 + cr });
      }
    }
  }

  // ------------------------------------------------------------ 8. scatter
  for (let y = 4; y < H - 4; y++) {
    for (let x = 4; x < W - 4; x++) {
      const i = ix(x, y);
      if (flag[i]! & RESV) continue;
      const r = reg[i]!;
      const h = hash(x, y, 5);
      const h2 = hash(x, y, 6);
      const n1 = vn(x, y, 9, 21);
      const n2 = vn(x, y, 4, 22);
      const beach = G[i] === 'sand' && r !== 'D';
      let o: string | null = null;
      if (beach) {
        if (h < 0.02) o = r === 'l' ? 'palm' : 'rock';
      } else if (r === '~' || r === 'L') {
        if (G[i] === 'shallows' && h < 0.05) o = r === 'L' ? 'lilypad' : 'rock';
        else if (r === 'L' && G[i] === 'water' && h < 0.004) o = 'rock';
      } else if (r === 'S') {
        if (n2 > 0.7) G[i] = 'tallgrass';
        else if (h2 < 0.08) G[i] = 'grass_flowers';
        if (n1 > 0.66 && h < 0.42) o = 'tree';
        else if (h < 0.012) o = 'tree';
        else if (h < 0.024) o = 'bush';
        else if (h < 0.04) o = 'flower';
      } else if (r === 'P') {
        if (n2 > 0.66) G[i] = 'grass_flowers';
        else if (n1 > 0.68) G[i] = 'grass';
        else if (n2 < 0.3) G[i] = 'tallgrass';
        if (h < 0.007) o = 'tree';
        else if (h < 0.014) o = 'bush';
        else if (h < 0.019) o = 'rock';
        else if (h < 0.04) o = 'flower';
      } else if (r === 'F') {
        if (n2 > 0.68) G[i] = 'tallgrass';
        else if (h2 < 0.06) G[i] = 'grass_flowers';
        if (n1 > 0.44 && h < 0.5 + (n1 - 0.44) * 1.6) o = 'tree';
        else if (h < 0.03) o = 'tree';
        else if (h < 0.05) o = 'bush';
        else if (h < 0.065) o = 'mushroom';
        else if (h < 0.08) o = 'flower';
        else if (h < 0.088) o = 'stump';
        else if (h < 0.093 && n1 < 0.4) o = 'ruin_wall';
      } else if (r === 'l') {
        if (h2 < 0.1) G[i] = 'grass_flowers';
        if (h < 0.04) o = 'tree';
        else if (h < 0.06) o = 'bush';
      } else if (r === 'N') {
        if (n2 > 0.76) G[i] = 'ice';
        if (n1 > 0.6 && h < 0.45) o = 'snow_pine';
        else if (h < 0.012) o = 'snow_pine';
        else if (h < 0.026) o = 'snow_rock';
        else if (h < 0.045) o = 'snow_bush';
        if (G[i] === 'ice') o = h < 0.03 ? 'snow_rock' : null;
      } else if (r === 'H') {
        if (n1 > 0.77) o = 'cliff';
        else if (n1 > 0.6 && h < 0.4) o = h2 < 0.5 ? 'rock' : 'boulder';
        else if (h < 0.015) o = 'pine';
        else if (h < 0.03) o = 'rock';
        else if (h < 0.036) o = 'boulder';
        else if (h < 0.044) o = 'dead_tree';
      } else if (r === 'X') {
        if (n2 > 0.62) G[i] = 'veil_grass';
        if (n1 > 0.8) G[i] = 'void';
        else if (h < 0.03) o = 'crystal';
        else if (h < 0.05) o = 'rift_crack';
        else if (h < 0.064) o = 'veil_tree';
        else if (h < 0.07) o = 'ruin_wall';
      } else if (r === 'D') {
        if (n2 > 0.62) G[i] = 'dune';
        if (n1 > 0.76) o = 'cliff_sand';
        else if (h < 0.018) o = 'cactus';
        else if (h < 0.027) o = 'rock';
        else if (h < 0.034) o = 'bones';
        else if (h < 0.037) o = 'palm';
      } else if (r === 'M') {
        if (n1 > 0.8 && n2 > 0.5) G[i] = 'poison';
        else if (n1 > 0.6) G[i] = 'shallows';
        else if (n2 > 0.6) G[i] = 'marsh_grass';
        if (h < 0.06) o = 'swamp_tree';
        else if (G[i] === 'shallows') o = h2 < 0.22 ? 'reeds' : h2 < 0.3 ? 'lilypad' : null;
        else if (h < 0.075 && G[i] !== 'poison') o = 'mushroom';
        else if (h < 0.085 && G[i] !== 'poison') o = 'dead_tree';
      } else if (r === 'V') {
        if (n1 > 0.74) G[i] = 'lava';
        else if (n1 > 0.66 || n2 > 0.72) G[i] = 'obsidian';
        if (G[i] !== 'lava') {
          if (h < 0.035) o = 'lava_rock';
          else if (h < 0.045) o = 'dead_tree';
          else if (h < 0.05) o = 'bones';
        }
      }
      if (o !== null) {
        O[i] = o;
        scat[i] = 1;
        const canopy = CANOPY[o];
        if (canopy && !(flag[i - W]! & RESV)) FG[i - W] = canopy;
      }
    }
  }

  // ------------------------------------------------------------- 9. trails
  const ALL = new Set(['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift']);
  const snapshot = (): { width: number; height: number; collision: Uint8Array; entities: ReachEntity[] } => {
    const collision = new Uint8Array(N);
    for (let i = 0; i < N; i++) collision[i] = terr(i);
    return { width: W, height: H, collision, entities: ents };
  };
  const start = ents.find((e) => e.id === 'start')!;
  for (const e of ents) if (e.type === 'spawn') targets.push([e.x, e.y]);
  let seen = reach(snapshot(), start.x, start.y, ALL);
  for (const [tx, ty] of targets) {
    if (seen[ix(tx, ty)]) continue;
    // Dijkstra outwards from the target until any reached cell; clear what is in the way.
    const dist = new Float32Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const open: number[] = [ix(tx, ty)];
    dist[ix(tx, ty)] = 0;
    let hit = -1;
    while (open.length > 0) {
      let b = 0;
      for (let k = 1; k < open.length; k++) if (dist[open[k]!]! < dist[open[b]!]!) b = k;
      const i = open.splice(b, 1)[0]!;
      if (seen[i]) {
        hit = i;
        break;
      }
      for (const j of [i + 1, i - 1, i + W, i - W]) {
        const x = j % W;
        const y = (j - x) / W;
        if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3 || flag[j]! & (WALL | LOCK | GATE)) continue;
        const t = terr(j);
        const c = t === T_FLOOR ? 1 : t === T_DEEP || t === T_SHALLOW ? 2 : O[j] !== null && tileTerrain(G[j]!) === T_FLOOR ? 4 : 9;
        if (dist[i]! + c < dist[j]!) {
          if (dist[j] === Infinity) open.push(j);
          dist[j] = dist[i]! + c;
          prev[j] = i;
        }
      }
    }
    if (hit < 0) throw new Error(`cannot connect ${tx},${ty} to the world`);
    for (let i = hit; i >= 0; i = prev[i]!) {
      const t = terr(i);
      if (t !== T_FLOOR && t !== T_DEEP && t !== T_SHALLOW) {
        O[i] = null;
        if (terr(i) !== T_FLOOR) G[i] = GROUND[reg[i]!] === 'water' ? 'sand' : GROUND[reg[i]!]!;
      }
      FG[i] = null;
      flag[i] |= RESV;
    }
    seen = reach(snapshot(), start.x, start.y, ALL);
    if (!seen[ix(tx, ty)]) throw new Error(`trail to ${tx},${ty} failed`);
  }

  // ---------------------------------------------------------- 10. wildlife
  for (let cr = 1; cr < 23; cr++) {
    for (let cc = 1; cc < 23; cc++) {
      if (hash(cc, cr, 81) > 0.31) continue;
      const count = 2 + Math.floor(hash(cc, cr, 82) * 2);
      let placed = 0;
      for (let k = 0; k < 30 && placed < count; k++) {
        const x = cc * 10 + Math.floor(hash(cc * 7 + k, cr, 83) * 10);
        const y = cr * 9 + Math.floor(hash(cc, cr * 7 + k, 84) * 9);
        const i = ix(x, y);
        const r = reg[i]!;
        const list = WILDLIFE[r];
        if (!list || flag[i]! & (ROAD | LOCK | WALL | GATE) || O[i] !== null || !seen[i]) continue;
        if (r === 'L' ? G[i] !== 'water' : terr(i) !== T_FLOOR) continue;
        if (noWild.some(([nx, ny, nr]) => Math.abs(x - nx) < nr && Math.abs(y - ny) < nr)) continue;
        if (ents.some((e) => Math.abs(e.x - x) < 2 && Math.abs(e.y - y) < 2)) continue;
        ent('enemy', x, y, { kind: list[Math.floor(hash(x, y, 85) * list.length)]! });
        placed++;
        if (r === 'L') break; // the lake is for swimming: one snapper to a cell at most
      }
    }
  }

  // ------------------------------------------------------------ 11. checks
  {
    const snap0 = snapshot();
    const can = (spells: string[], id: string): boolean => {
      const s = reach(snap0, start.x, start.y, new Set(spells));
      const e = ents.find((q) => q.id === id);
      if (!e) throw new Error(`missing entity ${id}`);
      return s[ix(e.x, e.y)] === 1;
    };
    const tiers: string[][] = [[], ['flame', 'frost'], ['flame', 'frost', 'telekinesis', 'gale'], ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation']];
    DUNGEON_SITES.forEach((d) => {
      tiers.forEach((spells, t) => {
        const want = t + 1 >= d.tier;
        if (can(spells, `from_${d.id}`) !== want) throw new Error(`gating broken: ${d.id} with tier-${t + 1} spells should be ${want ? 'reachable' : 'sealed off'}`);
      });
    });
    // Each gate alone must hold: no single later spell opens an earlier zone by accident.
    for (const s of ['telekinesis', 'gale', 'lightning', 'revelation']) if (can([s], 'from_d03') || can([s], 'from_d04')) throw new Error(`gating broken: ${s} alone reaches tier 2`);
    for (const t of TOWNS.slice(0, 3)) for (const [place] of t.buildings) {
      const id = `out_${SETTLEMENTS.find((q) => q.id === t.id)!.prefix}_${place}`;
      if (!can([], id)) throw new Error(`${id} is not reachable from the start without spells`);
    }
  }

  // ----------------------------------------------------------- 12. minimap
  let mini = '';
  for (let cy = 0; cy < 48; cy++) {
    for (let cx = 0; cx < 48; cx++) {
      const votes = new Array<number>(MINI_COLORS.length).fill(0);
      const y0 = Math.floor(cy * 4.5);
      const y1 = Math.floor((cy + 1) * 4.5);
      for (let y = y0; y < y1; y++) for (let x = cx * 5; x < cx * 5 + 5; x++) {
        const i = ix(x, y);
        const o = O[i];
        let c = MINI[G[i]!] ?? 9;
        if (o === 'tree' || o === 'swamp_tree' || o === 'pine') c = 2;
        else if (o && o.startsWith('cliff')) c = 13;
        else if (o && (o.startsWith('roof') || o.startsWith('wall') || o === 'bridge' || o === 'bridge_v' || /^d0\d_wall$/.test(o))) c = 9;
        if (reg[i] === 'L' && c === 0) c = 10;
        votes[c] = votes[c]! + (c === 9 ? 1.5 : 1);
      }
      let best = 0;
      for (let k = 1; k < votes.length; k++) if (votes[k]! > votes[best]!) best = k;
      mini += best.toString(36);
    }
  }

  // -------------------------------------------------------- 13. set dressing
  // After everything that decides gameplay (and after the minimap): looks only.
  dress({
    W, H, G, O, FG, reg, flag, scat, ents, terr,
    F: { RESV, LOCK, ROAD, WALL, GATE, WET, TOWN },
    towns: TOWNS,
    dungeons: DUNGEON_SPECS,
    plazas: Object.entries(LONE_WAYSTONES).map(([id, [x, y]]) => [x, y, id === 'ancient_crossroads' ? 4 : 2] as const),
    features: feats,
  });

  // ------------------------------------------- 13b. late placements (no re-roll)
  // Done after the dressing so that they cannot shift a single tile of it.
  {
    // Rift packs: four mites and a shade flank the approach to each gateway. Nothing starts
    // within 4 tiles of the landing tile below the door (offset 0,1), where leaving the dungeon
    // puts the hero, and the two columns straight south of the door stay clear. Each member
    // takes the first offset that is open floor joined to the landing; the later offsets are
    // fallbacks for cramped sites (the palace island, the sanctuary court).
    const posts: readonly (readonly [number, number])[] = [
      [-3, 4], [3, 4], [-5, 5], [5, 4], [-5, 4], [4, 5], [4, 4], [-2, 5], [-5, 6], [5, 6], [2, 5], [-6, 3], [6, 3], [-4, 7], [4, 7], [-3, 7], [3, 7], [-6, 5], [6, 5],
    ];
    if (posts.some(([x, y]) => Math.hypot(x, y - 1) <= 4 || Math.abs(x) < 2)) throw new Error('a rift pack offset is too near the dungeon landing or in the lane to the door');
    for (const d of DUNGEON_SPECS) {
      const pack = ents.filter((e) => e.type === 'enemy' && e.props.dimensional === d.id && e.id.startsWith(`${d.id}_rift_`));
      // Open ground joined to the landing, without the pack itself.
      const open = (x: number, y: number): boolean => inb(x, y) && terr(ix(x, y)) === T_FLOOR && !ents.some((e) => e.x === x && e.y === y && !pack.includes(e) && e.type !== 'patch' && e.type !== 'poi');
      const seen = new Set<number>([ix(d.dx, d.dy + 1)]);
      const queue: [number, number][] = [[d.dx, d.dy + 1]];
      for (let q = 0; q < queue.length; q++) {
        const [x, y] = queue[q]!;
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + ox;
          const ny = y + oy;
          if (Math.abs(nx - d.dx) > 9 || Math.abs(ny - d.dy) > 9 || seen.has(ix(nx, ny)) || !open(nx, ny)) continue;
          seen.add(ix(nx, ny));
          queue.push([nx, ny]);
        }
      }
      const free = posts.map(([x, y]) => [d.dx + x, d.dy + y] as const).filter(([x, y]) => seen.has(ix(x, y))
        && !TOWNS.some((t) => x >= t.ox - 3 && x < t.ox + t.w + 3 && y >= t.oy - 3 && y < t.oy + t.h + 3));
      if (free.length < pack.length) throw new Error(`${d.id}: no room to move the rift pack back from the door (${free.length} of ${pack.length})`);
      pack.forEach((e, n) => {
        [e.x, e.y] = free[n]!;
      });
    }
    // The gateway fronts: above the dressed face row that dress() makes, each building gets an
    // upper storey, a terrace with its own ornaments and a paved walk to the door.
    for (const d of DUNGEON_SPECS) {
      const f = FACADES[d.id]!;
      if (f.rows.length !== d.ht) throw new Error(`${d.id}: the facade needs ${d.ht} rows above the door row`);
      f.rows.forEach((row, n) => {
        const cells = row.split(' ');
        if (cells.length !== d.hw * 2 + 1) throw new Error(`${d.id}: facade row ${n} is not ${d.hw * 2 + 1} tiles wide`);
        cells.forEach((c, k) => {
          const i = ix(d.dx - d.hw + k, d.dy - d.ht + n);
          const tile = c === '.' ? `${d.id}_wall` : FACADE_KEY[c];
          // Only solid tiles: the building blocks exactly the cells it always did.
          if (!tile || tileTerrain(tile) === T_FLOOR) throw new Error(`${d.id}: facade tile "${c}" is unknown or not solid`);
          O[i] = tile;
        });
      });
      for (let y = d.dy + 1; y <= d.dy + 3; y++) G[ix(d.dx, y)] = `${d.id}_floor2`;
      for (const side of [-2, 2]) if (O[ix(d.dx + side, d.dy + 1)] === 'statue') O[ix(d.dx + side, d.dy + 1)] = f.guard;
    }
    // The Mossy Hollow is reached only by swimming the river north-west of Leafhollow and
    // walking down its far bank: a post where the swimmer lands.
    const before = ents.length;
    signNear(23, 77, 'South along this bank: the Mossy Hollow.', 'sign_hollow_bank', 0);
    if (ents.length === before) throw new Error('no room for the Mossy Hollow bank sign');
  }

  // -------------------------------------------------------------- 14. emit
  const b = new MapBuilder('overworld', 'Aldermere', W, H, 'overworld');
  b.prop('world', true).prop('music', 'field').prop('minimap', mini).prop('minimapColors', MINI_COLORS.join(','));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ix(x, y);
      b.set('ground', x, y, G[i]!);
      if (O[i]) b.set('objects', x, y, O[i]!);
      if (FG[i]) b.set('foreground', x, y, FG[i]!);
      if (TR[i]! >= 0) b.terrain(x, y, TR[i]!);
    }
  }
  // The lantern festival at Stillwater: lights on the water all round the west dock.
  {
    const t = TOWNS.find((q) => q.id === 'stillwater')!;
    let n = 0;
    for (const [x, y] of [[-9, 2], [-10, 4], [-8, 8], [-9, 6], [-4, 2], [-3, 3], [-5, 8], [-3, 9], [-2, 7], [-11, 7], [-7, 11], [-4, 11], [-12, 3], [-6, 1]] as const) {
      const cx = t.ox + x;
      const cy = t.oy + y;
      if (terr(ix(cx, cy)) !== T_DEEP || O[ix(cx, cy)] !== null) continue;
      ent('patch', cx, cy, { cond: 'ending_seen,quest:q_sw_festival=done', terrain: T_DEEP, tile: 'candle_cluster' }, `festival_light_${++n}`);
    }
    if (n < 6) throw new Error('no water for the lanterns');
  }
  for (const e of ents) {
    // A sign is an invisible body: give it its post.
    if (e.type === 'sign' && !O[ix(e.x, e.y)]) b.set('objects', e.x, e.y, 'sign_post');
    b.ent(e.type, e.x, e.y, e.props, e.id, e.w, e.h);
  }
  return b.done();
}
