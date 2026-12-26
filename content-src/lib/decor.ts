// Level decoration for the dungeon floors, applied to a FINISHED map (after
// MapBuilder.done()). It only adds tiles; it never touches the collision
// layer or the entity list, so decoration cannot change how a room plays:
//
//   * floor dressing (cracks, moss, runes, tracks ...) goes on the objects
//     layer of plain, empty floor cells - never next to an entity, never on
//     a doorway lane, never on water, pits or accent floor;
//   * wall dressing (torch brackets, banners, pipes ...) REPLACES a theme
//     wall tile that shows its front face (open cell to the south). The cell
//     was solid before and stays solid;
//   * standing props (pillars, urns, sarcophagi ...) only replace lone wall
//     stubs inside a room: solid before, solid after;
//   * ceremonial floors swap plain floor for the theme's accent floor (both
//     walkable).
//
// Everything is deterministic (position hash), so a rebuild gives the same
// rooms. Each theme has a STYLE; single rooms are tuned by name.

import { cellIndex, setTile, type GameMap, type MapEntity } from '../../src/core/mapFormat';
import { TERRAIN } from '../../src/core/terrain';
import { TILE_IDS } from '../../src/core/tileset';
import { hash } from './builder';

/** A choice list: tile ids, repeated for weight. '' means "nothing". */
type Pool = readonly string[];

export interface RoomStyle {
  /** Pair of lights on the north wall. */
  light: string;
  /** Middle of a north wall without a door. */
  crest: Pool;
  /** Other things on front-facing walls. */
  wall: Pool;
  /** How many extra wall pieces a one-screen room gets at most. */
  wallCount: number;
  /** Foreground piece hung in front of a wall face ('' for none). */
  hang: Pool;
  /** Corner clusters: [corner tile, tile beside it]. */
  corner: readonly (readonly [string, string])[];
  /** Chance of a cobweb in each upper corner. */
  cobweb: number;
  /** Loose floor details. */
  scatter: Pool;
  scatterCount: number;
  /** What lone wall stubs inside a room become ('' keeps the wall). */
  stub: Pool;
  /** Small floor piece set beside stubs / props. */
  beside: Pool;
  /** Centre piece of an ordinary room. */
  centre: Pool;
  /** Lay mine tracks along free runs. */
  tracks: boolean;
  /** Tile for the points of ceremonial and spell-room patterns. */
  sigil: string;
}

export interface DungeonStyle extends RoomStyle {
  /** Per-room tuning: the first pattern that matches the room name wins. */
  rooms?: readonly (readonly [RegExp, Partial<RoomStyle>])[];
}

const BASE: RoomStyle = {
  light: 'wall_torch_bracket',
  crest: ['wall_banner', 'wall_plaque', ''],
  wall: ['wall_crack'],
  wallCount: 2,
  hang: [''],
  corner: [['floor_rubble', 'floor_crack']],
  cobweb: 0.15,
  scatter: ['floor_crack', 'floor_crack2'],
  scatterCount: 2,
  stub: [''],
  beside: [''],
  centre: ['', '', 'mosaic'],
  tracks: false,
  sigil: 'floor_rune',
};

const FROZEN: Partial<RoomStyle> = {
  wall: ['wall_icicles', 'wall_icicles', 'wall_crack'],
  crest: ['wall_icicles'],
  corner: [['floor_frost', 'floor_frost'], ['floor_frost', '']],
  scatter: ['floor_frost', 'floor_frost', 'floor_crack'],
  scatterCount: 3,
  cobweb: 0,
  stub: ['ice_pillar'],
  beside: ['floor_frost'],
};

/** Rooms with water-driven machines or boiling pans: wet and never icy, or what wants freezing looks frozen already. */
const WET: Partial<RoomStyle> = {
  wall: ['wall_pipe', 'wall_waterfall', 'wall_pipe', 'wall_crack'],
  crest: ['wall_waterfall', 'wall_pipe'],
  corner: [['puddle', 'floor_crack'], ['puddle', '']],
  scatter: ['puddle', 'floor_drain', 'floor_crack'],
  cobweb: 0,
  beside: ['puddle'],
};

export const STYLES: Record<string, DungeonStyle> = {
  // Overgrown Sanctuary: the garden is winning.
  d01: {
    ...BASE,
    crest: ['wall_banner', 'wall_plaque', 'wall_niche'],
    wall: ['wall_roots', 'wall_moss', 'wall_moss', 'wall_roots', 'wall_crack'],
    wallCount: 3,
    corner: [['floor_moss', 'floor_leaves'], ['root_floor', 'floor_moss'], ['mushroom_glow', 'floor_moss'], ['floor_leaves', 'vine_floor'], ['floor_rubble', 'floor_moss']],
    cobweb: 0.1,
    scatter: ['floor_leaves', 'floor_moss', 'vine_floor', 'floor_crack', 'root_floor'],
    scatterCount: 3,
    stub: ['pillar', 'broken_pillar', 'statue', ''],
    beside: ['floor_moss', 'floor_leaves', ''],
    rooms: [
      [/Spore|Canopy/, { corner: [['mushroom_glow', 'floor_moss'], ['mushroom_glow', 'mushroom_glow']], scatter: ['mushroom_glow', 'floor_moss', 'floor_leaves'] }],
      [/Root|Thorn|Drowned/, { wall: ['wall_roots', 'wall_roots', 'wall_moss'], scatter: ['root_floor', 'vine_floor', 'floor_leaves'], corner: [['root_floor', 'vine_floor'], ['root_floor', 'floor_leaves']] }],
      [/Cellar/, { wall: ['wall_crack', 'wall_moss', 'wall_niche'], scatter: ['floor_crack', 'floor_rubble'], cobweb: 0.9 }],
      [/Ember|Kindling|Brazier/, { scatter: ['floor_scorch', 'floor_leaves', 'floor_crack'] }],
    ],
  },
  // Sunken Palace: wet marble.
  d02: {
    ...BASE,
    crest: ['wall_banner', 'wall_waterfall', 'wall_plaque'],
    wall: ['wall_moss', 'wall_crack', 'wall_grate', 'wall_pipe'],
    corner: [['puddle', 'floor_moss'], ['floor_moss', ''], ['floor_rubble', 'puddle'], ['puddle', '']],
    cobweb: 0,
    scatter: ['puddle', 'puddle', 'floor_crack', 'floor_moss', 'puddle', 'floor_crack2'],
    stub: ['pillar', 'broken_pillar', 'urn', ''],
    beside: ['puddle', ''],
    rooms: [
      [/Frozen/, FROZEN],
      [/Sluice|Pump|Cistern/, { wall: ['wall_pipe', 'wall_grate', 'wall_pipe', 'wall_gear'], crest: ['wall_gear', 'wall_pipe'], scatter: ['floor_grate', 'floor_drain', 'puddle'] }],
      [/Shrine|Vault/, { crest: ['wall_banner'], wall: ['wall_niche', 'wall_crystal'], centre: ['mosaic'] }],
    ],
  },
  // Forgotten Mines: tracks, ore, lamps.
  d03: {
    ...BASE,
    light: 'wall_torch_bracket',
    crest: ['wall_ore_vein', 'wall_plaque', ''],
    wall: ['wall_ore_vein', 'wall_ore_vein', 'wall_crack', 'wall_roots'],
    hang: ['lantern_hang', 'lantern_hang', ''],
    corner: [['floor_rubble', 'floor_crack'], ['floor_rubble', 'floor_rubble'], ['floor_rubble', '']],
    cobweb: 0.3,
    scatter: ['floor_rubble', 'floor_crack', 'floor_crack2'],
    stub: ['stalagmite', 'ore_pile', 'crate_mine', ''],
    beside: ['floor_rubble', ''],
    centre: [''],
    tracks: true,
    rooms: [
      [/Crystal|Lode|Assay/, { wall: ['wall_crystal', 'wall_ore_vein', 'wall_crystal'], crest: ['wall_crystal'], stub: ['crystal', 'stalagmite', 'ore_pile'] }],
      [/Lamp|Dark/, { corner: [['mushroom_glow', 'floor_rubble'], ['mushroom_glow', '']], scatter: ['mushroom_glow', 'floor_rubble'] }],
      [/Flooded/, { scatter: ['puddle', 'floor_rubble'], wall: ['wall_waterfall', 'wall_moss', 'wall_ore_vein'] }],
      [/Powder|Store|Shed/, { stub: ['crate_mine'] }],
      [/Rest/, { tracks: false, crest: ['wall_plaque'] }],
    ],
  },
  // Whispering Tower: wind-worn stone and brass.
  d04: {
    ...BASE,
    crest: ['wall_banner', 'wall_window_slit', 'wall_window_slit'],
    wall: ['wall_window_slit', 'wall_crack', 'wall_grate', 'wall_pipe'],
    hang: ['chain_hang', '', ''],
    corner: [['floor_leaves', ''], ['floor_rubble', 'floor_crack'], ['floor_rubble', '']],
    cobweb: 0.2,
    scatter: ['floor_crack', 'floor_crack2', 'floor_leaves', 'floor_crack'],
    stub: ['pillar', 'broken_pillar', ''],
    rooms: [
      [/Rime/, WET],
      [/Engine|Bellows|Gauge|Windlass|Anemometer|Vane/, { wall: ['wall_gear', 'wall_pipe', 'wall_gear', 'wall_grate'], crest: ['wall_gear', 'wall_pipe'], scatter: ['floor_grate', 'floor_crack', 'floor_crack2'] }],
      [/Chart|Beacon|Nook/, { crest: ['wall_plaque', 'wall_banner'], wall: ['wall_window_slit', 'wall_niche'] }],
    ],
  },
  // Buried Citadel: sand over old machines.
  d05: {
    ...BASE,
    crest: ['wall_conduit_node', 'wall_gear', 'wall_plaque'],
    wall: ['wall_pipe', 'wall_gear', 'wall_conduit_node', 'wall_grate', 'wall_crack'],
    wallCount: 3,
    corner: [['floor_sand_drift', 'floor_sand_drift'], ['floor_sand_drift', ''], ['floor_sand_drift', 'floor_crack']],
    cobweb: 0.1,
    scatter: ['floor_sand_drift', 'floor_sand_drift', 'floor_crack', 'floor_crack2', 'floor_grate'],
    stub: ['urn', 'broken_pillar', '', ''],
    beside: ['floor_sand_drift', ''],
    rooms: [
      [/Frozen|Coolant/, WET],
      [/Store|Guard|Map|Vault|Rest/, { wall: ['wall_niche', 'wall_crack', 'wall_plaque'], crest: ['wall_banner', 'wall_plaque'] }],
    ],
  },
  // Hollow Crypt: the dead and their candles.
  d06: {
    ...BASE,
    light: 'wall_torch_bracket',
    crest: ['wall_skull_shelf', 'wall_niche', 'wall_plaque'],
    wall: ['wall_niche', 'wall_skull_shelf', 'wall_crack', 'wall_shackles', 'wall_niche'],
    wallCount: 3,
    hang: ['chain_hang', '', ''],
    corner: [['bone_pile_small', 'floor_crack'], ['candle_cluster', ''], ['floor_rubble', 'bone_pile_small'], ['floor_rubble', 'floor_crack'], ['bone_pile_small', '']],
    cobweb: 0.7,
    scatter: ['bone_pile_small', 'floor_crack', 'floor_crack2', 'floor_crack'],
    stub: ['sarcophagus', 'sarcophagus', 'sarcophagus', 'urn'],
    beside: ['candle_cluster', 'candle_cluster', ''],
    rooms: [
      [/Fog|Mist|Veiled|Whisper/, { scatter: ['floor_crack', 'puddle', 'floor_moss'], wall: ['wall_moss', 'wall_crack', 'wall_niche'] }],
      [/Laboratory|Embalm|Mill/, { wall: ['wall_pipe', 'wall_shackles', 'wall_skull_shelf'], scatter: ['floor_drain', 'bone_pile_small', 'floor_grate'] }],
      [/Shrine|Vigil|Names/, { crest: ['wall_plaque'], corner: [['candle_cluster', ''], ['candle_cluster', 'candle_cluster']], scatter: ['candle_cluster', 'floor_crack'] }],
    ],
  },
  // Shattered Fortress: scorched, cracked, glowing.
  d07: {
    ...BASE,
    crest: ['wall_banner', 'wall_banner', 'wall_magma_crack'],
    wall: ['wall_magma_crack', 'wall_crack', 'wall_shackles', 'wall_crack', 'wall_grate'],
    wallCount: 3,
    hang: ['chain_hang', '', ''],
    corner: [['floor_rubble', 'floor_scorch'], ['magma_vent', 'floor_scorch'], ['bone_pile_small', 'floor_scorch'], ['floor_rubble', 'floor_crack'], ['magma_vent', '']],
    cobweb: 0.1,
    scatter: ['floor_scorch', 'floor_crack', 'floor_crack2', 'floor_rubble'],
    scatterCount: 2,
    stub: ['broken_pillar', 'brazier_cold', '', ''],
    beside: ['floor_rubble', 'floor_scorch', ''],
    rooms: [
      [/Forge|Cinder|Magma|Ember/, { wall: ['wall_magma_crack', 'wall_magma_crack', 'wall_pipe'], corner: [['magma_vent', 'floor_scorch'], ['floor_scorch', 'floor_scorch']], scatter: ['floor_scorch', 'floor_crack', 'floor_scorch'] }],
      [/Barracks|Armoury|Muster|Drill|Signal/, { crest: ['wall_banner'], wall: ['wall_banner', 'wall_crack', 'wall_window_slit'] }],
      [/Cell|Vault/, { wall: ['wall_shackles', 'wall_shackles', 'wall_crack'], cobweb: 0.6 }],
    ],
  },
  // Fractured Temple: pale stone, cracked by the machines; the singers of the two choirs stand in it still.
  d08: {
    ...BASE,
    crest: ['wall_seam', 'wall_banner'],
    wall: ['wall_seam', 'wall_niche', 'wall_crack', 'wall_niche'],
    corner: [['floor_rubble', ''], ['candle_cluster', ''], ['floor_rubble', 'floor_crack2']],
    cobweb: 0,
    scatter: ['floor_crack2', 'floor_rubble'],
    scatterCount: 1,
    stub: ['statue', 'pillar', 'statue', 'broken_pillar'],
    beside: ['floor_crack', ''],
    // (No rings on the floor: beside echoes, which are the same blue, they look like places that mean something.)
    centre: ['mosaic', '', ''],
    sigil: '',
    rooms: [
      [/Drowned/, { scatter: ['puddle', 'floor_crack'], wall: ['wall_waterfall', 'wall_moss', 'wall_crack'] }],
      [/Storm/, { wall: ['wall_conduit_node', 'wall_seam', 'wall_crack'] }],
      [/Choir|Voices|Answers/, { stub: ['statue'], crest: ['wall_banner'], centre: [''] }],
    ],
  },
  // Vaelkor's citadel.
  veil: {
    ...BASE,
    crest: ['wall_rift_seam'],
    wall: ['wall_rift_seam', 'wall_rift_seam', 'wall_crystal', 'wall_rift_seam', 'wall_crack'],
    corner: [['floor_crack', 'floor_crack2'], ['floor_rubble', 'floor_crack']],
    cobweb: 0,
    scatter: ['floor_crack', 'floor_crack2'],
    stub: ['rift_shard'],
    centre: ['rune4', '', ''],
  },
};

/** Entities that take no room on the floor. */
const INVISIBLE = new Set(['room', 'trigger']);

interface Ctx {
  map: GameMap;
  theme: string;
  wall: string;
  floor: string;
  floor2: string;
  /** Cell is at or next to an entity. */
  near: Uint8Array;
  /** Cell holds an entity. */
  on: Uint8Array;
  /** Cell is on the walking line of a doorway. */
  lane: Uint8Array;
  /** Cell got decoration in this pass. */
  used: Uint8Array;
  seed: number;
}

function tileOf(map: GameMap, layer: 'ground' | 'objects' | 'foreground', x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  const ref = map.layers[layer][y * map.width + x];
  return ref ? (map.palette[ref - 1] ?? null) : null;
}

function put(c: Ctx, layer: 'ground' | 'objects' | 'foreground', x: number, y: number, tile: string): void {
  if (!TILE_IDS.has(tile)) throw new Error(`[${c.map.id}] decor: unknown tile "${tile}"`);
  setTile(c.map, layer, x, y, tile);
  c.used[cellIndex(c.map, x, y)] = 1;
}

/** Plain, empty theme floor that decoration may sit on. */
function freeFloor(c: Ctx, x: number, y: number): boolean {
  const m = c.map;
  if (x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
  const i = y * m.width + x;
  return m.collision[i] === TERRAIN.floor && !c.near[i] && !c.lane[i] && !c.used[i] && tileOf(m, 'ground', x, y) === c.floor && m.layers.objects[i] === 0 && m.layers.foreground[i] === 0;
}

/** A theme wall cell that shows its front face, with nothing standing before it. */
function freeFace(c: Ctx, x: number, y: number): boolean {
  const m = c.map;
  if (x < 0 || y < 0 || x >= m.width || y + 1 >= m.height) return false;
  const i = y * m.width + x;
  const s = i + m.width;
  return m.collision[i] === TERRAIN.solid && tileOf(m, 'objects', x, y) === c.wall && !c.on[i] && !c.used[i] && m.layers.foreground[i] === 0
    && m.layers.objects[s] === 0 && m.collision[s] !== TERRAIN.solid && !c.on[s];
}

function choose<T>(pool: readonly T[], x: number, y: number, seed: number): T {
  return pool[Math.floor(hash(x, y, seed) * pool.length) % pool.length]!;
}

function floorDecor(c: Ctx, x: number, y: number, tile: string): boolean {
  if (!tile || !freeFloor(c, x, y)) return false;
  put(c, 'objects', x, y, tile);
  return true;
}
function wallDecor(c: Ctx, x: number, y: number, tile: string): boolean {
  if (!tile || !freeFace(c, x, y)) return false;
  // keep a gap between wall pieces so the masonry still reads
  if (c.used[cellIndex(c.map, x, y) - 1] || c.used[cellIndex(c.map, x, y) + 1]) return false;
  put(c, 'objects', x, y, tile);
  return true;
}

function mosaic(c: Ctx, x: number, y: number): boolean {
  for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) {
    const inner = i >= 0 && i <= 1 && j >= 0 && j <= 1;
    if (inner ? !freeFloor(c, x + i, y + j) : c.map.collision[cellIndex(c.map, x + i, y + j)] !== TERRAIN.floor) return false;
  }
  put(c, 'objects', x, y, 'floor_mosaic_nw');
  put(c, 'objects', x + 1, y, 'floor_mosaic_ne');
  put(c, 'objects', x, y + 1, 'floor_mosaic_sw');
  put(c, 'objects', x + 1, y + 1, 'floor_mosaic_se');
  return true;
}

/** The same tile on the four corners of a rectangle - all four or none, trying each rectangle in turn. */
function quad(c: Ctx, tile: string, rects: readonly (readonly [number, number, number, number])[]): boolean {
  for (const [ax, ay, bx, by] of rects) {
    const pts = [[ax, ay], [bx, ay], [ax, by], [bx, by]] as const;
    if (!pts.every(([x, y]) => freeFloor(c, x, y))) continue;
    for (const [x, y] of pts) put(c, 'objects', x, y, tile);
    return true;
  }
  return false;
}

function styleFor(style: DungeonStyle, name: string): RoomStyle {
  for (const [re, patch] of style.rooms ?? []) if (re.test(name)) return { ...style, ...patch };
  return style;
}

function dressRoom(c: Ctx, room: MapEntity, base: DungeonStyle, index: number): void {
  const m = c.map;
  const name = String(room.props.name ?? '');
  const st = styleFor(base, name);
  const x0 = room.x, y0 = room.y, w = room.w, h = room.h;
  const x1 = x0 + w - 1, y1 = y0 + h - 1;
  const seed = c.seed + index * 31;
  const inside = (e: MapEntity): boolean => e.x >= x0 && e.x <= x1 && e.y >= y0 && e.y <= y1;
  const ents = m.entities.filter((e) => !INVISIBLE.has(e.type) && inside(e));
  const boss = ents.find((e) => e.type === 'boss');
  const hasRelic = ents.some((e) => e.type === 'relic');
  const spell = ents.some((e) => String(e.props.drop ?? e.props.item ?? '').startsWith('spell:'));
  const grand = boss !== undefined && (hasRelic || w > 10 || h > 9) && !spell;
  const puzzle = ents.some((e) => e.type === 'block');
  const cx = x0 + Math.floor(w / 2) - 1, cy = y0 + Math.floor(h / 2) - 1;

  // ---- lone wall stubs become the room's own kind of prop
  const stub = choose(st.stub, x0, y0, seed + 1);
  const stubs: [number, number][] = [];
  for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) {
    const i = y * m.width + x;
    if (tileOf(m, 'objects', x, y) !== c.wall || m.collision[i] !== TERRAIN.solid || c.on[i]) continue;
    const alone = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => tileOf(m, 'objects', x + dx!, y + dy!) !== c.wall);
    // a stub rising out of a pit or a pool stays masonry
    const footing = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => m.collision[i + dx! + dy! * m.width] === TERRAIN.floor).length;
    if (alone && footing >= 3) stubs.push([x, y]);
  }
  if (stub && !puzzle) for (const [x, y] of stubs) put(c, 'objects', x, y, stub);
  if (!puzzle) for (const [x, y] of stubs) {
    const t = choose(st.beside, x, y, seed + 2);
    if (t && hash(x, y, seed + 3) < 0.5) floorDecor(c, x + (hash(x, y, seed + 4) < 0.5 ? -1 : 1), y, t);
  }

  // ---- north wall: lights, a crest between them
  const grandWall = grand || (boss !== undefined);
  for (let bx = x0; bx < x1; bx += 10) {
    const door = m.layers.objects[y0 * m.width + bx + 5] === 0 || tileOf(m, 'objects', bx + 5, y0) !== c.wall;
    const [la, lb] = door ? [bx + 3, bx + 7] : [bx + 2, bx + 7];
    wallDecor(c, la, y0, st.light);
    wallDecor(c, lb, y0, st.light);
    if (!door) {
      const crest = grandWall ? 'wall_banner' : choose(st.crest, bx, y0, seed + 5);
      wallDecor(c, bx + 4 + (hash(bx, y0, seed + 6) < 0.5 ? 0 : 1), y0, crest);
    } else if (grandWall) {
      wallDecor(c, bx + 1, y0, 'wall_banner');
      wallDecor(c, bx + 8, y0, 'wall_banner');
    }
  }
  // ---- more wall pieces on any front face of the room
  const faces: [number, number][] = [];
  for (let y = y0; y < y1; y++) for (let x = x0 + 1; x < x1; x++) if (freeFace(c, x, y)) faces.push([x, y]);
  faces.sort((a, b) => hash(a[0], a[1], seed + 7) - hash(b[0], b[1], seed + 7));
  let left = Math.round((st.wallCount * (w * h)) / 90 * (0.5 + hash(x0, y0, seed + 8)));
  for (const [x, y] of faces) {
    if (left <= 0) break;
    if (wallDecor(c, x, y, choose(st.wall, x, y, seed + 9))) left--;
  }
  // one thing hanging before a wall face (foreground over a solid cell hides nothing)
  const hang = choose(st.hang, x0, y0, seed + 10);
  if (hang) {
    const spot = faces.find(([x, y]) => y === y0 && freeFace(c, x, y));
    if (spot) put(c, 'foreground', spot[0], spot[1], hang);
  }

  // ---- floor: ceremonial pattern, spell motif or a centre piece
  if (grand) {
    // an inset frame of accent floor with sigils at its corners and a mosaic in the middle
    const inset = w > 10 && h > 9 ? 3 : 2;
    const fx0 = x0 + inset, fx1 = x1 - inset, fy0 = y0 + inset, fy1 = y1 - inset;
    // a room whose author already drew an accent-floor figure keeps it as it is
    let drawn = 0;
    for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) if (tileOf(m, 'ground', x, y) === c.floor2) drawn++;
    for (let y = fy0; y <= fy1 && drawn < 8; y++) for (let x = fx0; x <= fx1; x++) {
      if (x !== fx0 && x !== fx1 && y !== fy0 && y !== fy1) continue;
      const i = y * m.width + x;
      if (m.collision[i] === TERRAIN.floor && tileOf(m, 'ground', x, y) === c.floor && m.layers.objects[i] === 0) setTile(m, 'ground', x, y, c.floor2);
    }
    // sigils stand just inside the frame corners; floor2 cells are not "free floor", so test by hand
    const mx = Math.floor((fx0 + fx1) / 2), my = Math.floor((fy0 + fy1) / 2);
    if (st.sigil !== '') quad(c, st.sigil, [[fx0 + 1, fy0 + 1, fx1 - 1, fy1 - 1], [fx0 + 2, fy0 + 1, fx1 - 2, fy1 - 1], [fx0 - 1, fy0 - 1, fx1 + 1, fy1 + 1]]);
    if (w > 10 && h > 9) {
      // candles in matched pairs: before and behind, left and right
      quad(c, 'candle_cluster', [[mx, fy0 + 1, mx + 1, fy1 - 1]]);
      quad(c, 'candle_cluster', [[fx0 + 1, my, fx1 - 1, my + 1]]);
    }
    // (The ring that leads out is the medallion of its room.)
    if (!ents.some((e) => e.type === 'wayring')) mosaic(c, cx, cy) || mosaic(c, cx, cy + 2) || mosaic(c, cx, cy - 2);
  } else if (spell || boss) {
    // four quiet sigils around the middle of the room
    if (st.sigil !== '') quad(c, st.sigil, [[cx - 2, cy - 1, cx + 3, cy + 2], [cx - 1, cy - 1, cx + 2, cy + 2], [cx - 2, cy - 2, cx + 3, cy + 3], [cx - 3, cy - 1, cx + 4, cy + 2], [cx - 1, cy - 2, cx + 2, cy + 3]]);
  } else {
    const centre = choose(st.centre, x0, y0, seed + 11);
    if (centre === 'mosaic') mosaic(c, cx, cy) || mosaic(c, cx - 1, cy) || mosaic(c, cx, cy - 1);
    else if (centre === 'rune4') quad(c, 'floor_rune', [[cx - 1, cy - 1, cx + 2, cy + 2], [cx - 1, cy, cx + 2, cy + 1]]);
  }

  // ---- mine tracks: the longest free run, ideally starting at a wall
  if (st.tracks && !boss && !spell) layTrack(c, x0, y0, x1, y1, seed, ents.filter((e) => e.type === 'block' || e.type === 'plate'));

  // ---- corners
  const corners: [number, number, number, number][] = [[x0 + 1, y0 + 1, 1, 1], [x1 - 1, y0 + 1, -1, 1], [x0 + 1, y1 - 1, 1, -1], [x1 - 1, y1 - 1, -1, -1]];
  for (const [x, y, dx, dy] of corners) {
    const r = hash(x, y, seed + 12);
    if (dy > 0 && r < st.cobweb) {
      floorDecor(c, x, y, dx > 0 ? 'cobweb_corner' : 'cobweb_corner_r');
      continue;
    }
    if (hash(x, y, seed + 13) > 0.5) continue;
    const [a, b] = choose(st.corner, x, y, seed + 14);
    if (!floorDecor(c, x, y, a)) continue;
    if (b) hash(x, y, seed + 15) < 0.5 ? floorDecor(c, x + dx, y, b) : floorDecor(c, x, y + dy, b);
  }

  // ---- a few loose details, kept apart from everything else
  const spots: [number, number][] = [];
  for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) if (freeFloor(c, x, y)) spots.push([x, y]);
  spots.sort((a, b) => hash(a[0], a[1], seed + 16) - hash(b[0], b[1], seed + 16));
  let n = Math.round((st.scatterCount * (w * h)) / (grand ? 220 : 90) * (0.4 + 0.9 * hash(x0, y0, seed + 17)));
  for (const [x, y] of spots) {
    if (n <= 0) break;
    let crowded = false;
    for (let j = -1; j <= 1 && !crowded; j++) for (let i = -1; i <= 1; i++) if (c.used[(y + j) * m.width + x + i]) crowded = true;
    if (crowded) continue;
    if (floorDecor(c, x, y, choose(st.scatter, x, y, seed + 18))) n--;
  }
}

function layTrack(c: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, movers: readonly MapEntity[]): void {
  // never along the row or column a block starts in: rails must not look like a push hint
  const rowTaken = (y: number): boolean => movers.some((e) => e.y === y);
  const colTaken = (x: number): boolean => movers.some((e) => e.x === x);
  // horizontal runs touching the west or east wall
  let best: { y: number; a: number; b: number } | null = null;
  for (let y = y0 + 2; y < y1 - 1; y++) {
    if (rowTaken(y)) continue;
    for (const fromWest of [true, false]) {
      let x = fromWest ? x0 + 1 : x1 - 1;
      const start = x;
      while (x > x0 && x < x1 && freeFloor(c, x, y)) x += fromWest ? 1 : -1;
      const len = Math.abs(x - start);
      const a = Math.min(start, x + (fromWest ? -1 : 1)), b = Math.max(start, x + (fromWest ? -1 : 1));
      if (len >= 4 && (!best || len > best.b - best.a + 1 || (len === best.b - best.a + 1 && hash(start, y, seed + 20) < 0.5))) best = { y, a, b };
    }
  }
  if (!best) return;
  const { y, a, b } = best;
  const westEnd = a === x0 + 1;
  // the open end turns towards a wall when there is room, so the line looks laid on purpose
  const tip = westEnd ? b : a;
  let turn = 0;
  for (const dy of colTaken(tip) ? [] : hash(tip, y, seed + 21) < 0.5 ? [-1, 1] : [1, -1]) {
    let ok = true, yy = y + dy;
    let steps = 0;
    while (yy > y0 && yy < y1) { if (!freeFloor(c, tip, yy)) { ok = false; break; } yy += dy; steps++; }
    if (ok && steps >= 1) { turn = dy; break; }
  }
  for (let x = a; x <= b; x++) {
    if (x === tip && turn) continue;
    put(c, 'objects', x, y, 'minecart_track_h');
  }
  if (turn) {
    // corner names say which two sides the rails leave by
    const horiz = westEnd ? 'w' : 'e';
    put(c, 'objects', tip, y, `minecart_track_${turn < 0 ? 'n' : 's'}${horiz}`);
    for (let yy = y + turn; yy > y0 && yy < y1; yy += turn) put(c, 'objects', tip, yy, 'minecart_track_v');
  }
}

function context(map: GameMap, theme: string): Ctx {
  const size = map.width * map.height;
  const c: Ctx = { map, theme, wall: `${theme}_wall`, floor: `${theme}_floor`, floor2: `${theme}_floor2`, near: new Uint8Array(size), on: new Uint8Array(size), lane: new Uint8Array(size), used: new Uint8Array(size), seed: 0 };
  for (const ch of map.id) c.seed = (c.seed * 33 + ch.charCodeAt(0)) % 100000;
  for (const e of map.entities) {
    if (INVISIBLE.has(e.type)) continue;
    for (let y = e.y - 1; y <= e.y + e.h; y++) for (let x = e.x - 1; x <= e.x + e.w; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      c.near[y * map.width + x] = 1;
      if (x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h) c.on[y * map.width + x] = 1;
    }
  }
  return c;
}

/** Doorways are gaps in a room's wall ring: keep the walking line into the room clear. */
function markLanes(c: Ctx, room: MapEntity): void {
  const m = c.map;
  const x0 = room.x, y0 = room.y, x1 = room.x + room.w - 1, y1 = room.y + room.h - 1;
  const open = (x: number, y: number): boolean => m.collision[y * m.width + x] !== TERRAIN.solid || c.on[y * m.width + x] === 1;
  const lane = (x: number, y: number, dx: number, dy: number): void => {
    for (let k = 0; k <= 3; k++) {
      const xx = x + dx * k, yy = y + dy * k;
      if (xx < x0 || yy < y0 || xx > x1 || yy > y1) break;
      for (const [sx, sy] of k === 1 ? [[0, 0], [dy, dx], [-dy, -dx]] : [[0, 0]]) c.lane[(yy + sy!) * m.width + xx + sx!] = 1;
    }
  };
  for (let x = x0 + 1; x < x1; x++) {
    if (open(x, y0)) lane(x, y0, 0, 1);
    if (open(x, y1)) lane(x, y1, 0, -1);
  }
  for (let y = y0 + 1; y < y1; y++) {
    if (open(x0, y)) lane(x0, y, 1, 0);
    if (open(x1, y)) lane(x1, y, -1, 0);
  }
}

/** Dress every room of a finished dungeon floor in its theme. Returns the same map. */
export function dressDungeon(map: GameMap, theme: string): GameMap {
  const style = STYLES[theme];
  if (!style) throw new Error(`[${map.id}] no decoration style for theme "${theme}"`);
  const before = JSON.stringify([map.collision, map.entities]);
  const c = context(map, theme);
  const rooms = map.entities.filter((e) => e.type === 'room');
  for (const room of rooms) markLanes(c, room);
  rooms.forEach((room, i) => dressRoom(c, room, style, i));
  if (JSON.stringify([map.collision, map.entities]) !== before) throw new Error(`[${map.id}] decoration changed gameplay data`);
  return map;
}

/**
 * Hand-placed decoration for open maps: floor pieces only land on walkable,
 * empty cells away from entities (others are skipped silently, so a layout
 * change can never turn decoration into an obstacle).
 */
export function dressCells(map: GameMap, cells: readonly (readonly [string, number, number])[], grounds: readonly string[]): GameMap {
  const before = JSON.stringify([map.collision, map.entities]);
  const c = context(map, '');
  for (const [tile, x, y] of cells) {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    const i = y * map.width + x;
    const g = tileOf(map, 'ground', x, y);
    if (map.collision[i] !== TERRAIN.floor || c.near[i] || c.used[i] || map.layers.objects[i] !== 0 || map.layers.foreground[i] !== 0 || g === null || !grounds.includes(g)) continue;
    put(c, 'objects', x, y, tile);
  }
  if (JSON.stringify([map.collision, map.entities]) !== before) throw new Error(`[${map.id}] decoration changed gameplay data`);
  return map;
}

/** Wall pieces for hand-built facades: each replaces a `wall` tile that shows its front face. */
export function dressFaces(map: GameMap, wall: string, cells: readonly (readonly [string, number, number])[]): GameMap {
  const before = JSON.stringify([map.collision, map.entities]);
  const c = context(map, '');
  c.wall = wall;
  for (const [tile, x, y] of cells) if (freeFace(c, x, y)) put(c, 'objects', x, y, tile);
  if (JSON.stringify([map.collision, map.entities]) !== before) throw new Error(`[${map.id}] decoration changed gameplay data`);
  return map;
}
