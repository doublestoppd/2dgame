// Composes the overworld from its screens. Authors write
// content-src/world/regions/<region>.ts; this file knows the format, lays the
// screens on the sheet, adds what nobody wants to draw by hand (tree tops,
// tufts, pebbles), checks everything against content-src/world/atlas.json and
// says clearly what is wrong. A screen nobody has written yet gets a plain
// stand-in, so the world always builds. See content-src/world/README.md.

import { LIFE } from './life';
import { TERRAIN, type GameMap } from '../../src/core/mapFormat';
import { SCREEN_H, SCREEN_W, screenOrigin } from '../../src/core/world';
import { TILE_BY_ID, tileTerrain } from '../../src/core/tileset';
import { hash, MapBuilder, type Props } from '../lib/builder';
import { layThing, type Thing } from '../lib/things';
import { REGION_GRID, SETTLEMENTS, WAYSTONES } from '../lib/places';
import atlasFile from './atlas.json';
import { CATALOG, SIGHTS } from './catalog';
import { BASE_LEGEND, type Legend, type Look } from './legend';
import { standIn } from './standin';
import type { Pen, Stamp } from './stamps';

export type Side = 'n' | 'e' | 's' | 'w';
export type Span = readonly [from: number, to: number, material: string];
export interface AtlasScreen {
  region: number;
  name: string;
  exits: Partial<Record<Side, Span | null>>;
  exitsAlso?: Partial<Record<Side, Span[]>>;
  exitInfo: Partial<Record<Side, { to: string; tool: string | null; way: string; part: string }[]>>;
  gates: { tool: string | null; id?: string | null; edge?: string; guards?: string[]; splits?: string[]; oneway?: boolean }[];
  ents: string[];
  enemies: Record<string, number>;
  safe: boolean;
}
export const ATLAS = atlasFile.screens as unknown as Record<string, AtlasScreen>;

/** [id, x, y] or [id, x, y, { w, h, to, props }]. */
export type Put = readonly [id: string, x: number, y: number, more?: { w?: number; h?: number; /** Far twin of a Blink mark; mooring of a boat. */ to?: readonly [number, number]; props?: Props }];

export interface Screen {
  /** Ground of every cell whose character does not name one (default: the region's). */
  base?: string;
  /** Nine rows of ten characters. */
  map: readonly string[];
  /** A second layer over it: nine rows of ten, '.' or space = nothing here. */
  top?: readonly string[];
  /** Characters of this screen only. */
  legend?: Legend;
  stamps?: readonly Stamp[];
  /** Entities from the catalogue. */
  put?: readonly Put[];
  /** Wild creatures: [kind, x, y]. */
  foes?: readonly (readonly [kind: string, x: number, y: number])[];
  /** Anything else, with its own name: [type, name, x, y, props, w, h]. The id becomes `<screen>_<name>`, e.g. `j4_ramp`. */
  add?: readonly (readonly [type: string, name: string, x: number, y: number, props?: Props, w?: number, h?: number])[];
  /** Things to look at (content-src/lib/things.ts), upper left cell first. Their ids are their own. */
  things?: readonly (readonly [x: number, y: number, t: Thing])[];
  /** Force a terrain kind: [x, y, kind]. */
  terrain?: readonly (readonly [number, number, number])[];
  /** No tufts and pebbles strewn by the builder. */
  plain?: boolean;
}

export interface Region {
  /** Digit in the atlas. */
  region: number;
  base: string;
  legend?: Legend;
  screens: Record<string, Screen>;
}
export const defineRegion = (r: Region): Region => r;

export interface Problem { screen: string; text: string; warning: boolean }
export interface World { map: GameMap; problems: Problem[]; standIns: string[] }

interface Placed { id: string; type: string; x: number; y: number; w: number; h: number; props: Props; screen: string }

const COLS = REGION_GRID[0].length;
const ROWS = REGION_GRID.length;
const W = COLS * SCREEN_W;
const H = ROWS * SCREEN_H;

/** Entity types that stand in the way. */
const SOLID = new Set(['sign', 'npc', 'chest', 'waystone', 'rest', 'block', 'door', 'torch', 'turbine', 'conduit', 'switch', 'bell', 'obstacle']);
const CANOPY: Record<string, string> = { tree: 'tree_canopy', pine: 'pine_canopy', snow_pine: 'snow_canopy', veil_tree: 'veil_canopy', swamp_tree: 'swamp_canopy', palm: 'palm_canopy', dead_tree: 'dead_canopy', mangrove: 'mangrove_canopy' };
/** Rock a crown may stand out against. */
const ROCK = /^(cliff|cliff_(snow|sand|dark|bluff)|icecave_wall)$/;
/** Bodies and marks that must not vanish under a crown. */
const PLAIN_TO_SEE = new Set([...SOLID, 'keepsake', 'pickup', 'dig', 'spawn', 'mark', 'fishing']);
/** Object tiles that carry the hero over whatever is under them. */
const CARRIES = /^(bridge|bridge_v|dock|stairs|stairs_down|cliff_stairs|stepping_stone|door_tile|gate_open|cave_entrance)$/;
/** Growth that counts as a wall wherever the legend says so. */
const SHUTS = /^(tall_reeds|cattail)$/;
/** What the builder strews on bare ground, by ground tile: [share of cells, tiles]. */
const STREWN: Record<string, readonly [number, readonly string[]]> = {
  grass: [0.13, ['grass_tuft', 'grass_tuft', 'clover', 'flower_white', 'flower_red', 'pebbles']],
  moss: [0.12, ['clover', 'grass_tuft', 'pebbles', 'floor_leaves']],
  grass_flowers: [0.12, ['flower_blue', 'flower_red', 'clover']],
  plains: [0.12, ['grass_tuft', 'grass_tuft', 'pebbles', 'flower_white']],
  highland: [0.1, ['pebbles', 'grass_tuft']],
  sand: [0.09, ['pebbles', 'sand_ripple', 'sand_ripple', 'oasis_grass']],
  dune: [0.08, ['sand_ripple']],
  snow: [0.08, ['snow_drift', 'snow_drift', 'pebbles']],
  marsh: [0.12, ['grass_tuft', 'mud_puddle', 'toadstools']],
  marsh_grass: [0.12, ['grass_tuft', 'fern']],
  ash: [0.1, ['ash_pile', 'cracked_earth', 'pebbles']],
  veil_grass: [0.08, ['veil_bloom']],
};

const MINI_COLORS = ['#547e9f', '#a5c46e', '#37694a', '#e0eef0', '#99958b', '#dbad68', '#78916c', '#302c35', '#74538e', '#e6d5a1', '#75b8cd', '#b6c57e', '#c4693e', '#41434a', '#15131f', '#8a6a5a'];
const MINI: Record<string, number> = {
  water: 0, current: 10, shallows: 10, grass: 1, grass_flowers: 1, tallgrass: 1, farm: 1, plains: 11, snow: 3, snow_path: 9, ice: 3, highland: 4, sand: 5, dune: 5, glass: 5,
  marsh: 6, marsh_grass: 6, moss: 1, poison: 6, ash: 7, obsidian: 7, lava: 12, veil_ground: 8, veil_grass: 8, void: 13, pit: 13, dirt_path: 9, cobble: 9, dock_floor: 9, ruin_floor: 9,
};

export const isScreen = (id: string): boolean => Object.hasOwn(ATLAS, id);
const neighbour = (id: string, side: Side): string => {
  const c = id.charCodeAt(0);
  const r = Number(id.slice(1));
  return side === 'n' ? `${id[0]}${r - 1}` : side === 's' ? `${id[0]}${r + 1}` : `${String.fromCharCode(c + (side === 'e' ? 1 : -1))}${r}`;
};
/** The openings of one side. */
export function spans(id: string, side: Side): Span[] {
  const a = ATLAS[id]!;
  const one = a.exits[side];
  return [...(one ? [one] : []), ...(a.exitsAlso?.[side] ?? [])];
}
/** Cell number `i` along a side, `depth` steps in from it. */
export function along(side: Side, i: number, depth = 0): readonly [number, number] {
  return side === 'n' ? [i, depth] : side === 's' ? [i, SCREEN_H - 1 - depth] : side === 'w' ? [depth, i] : [SCREEN_W - 1 - depth, i];
}
const lengthOf = (side: Side): number => (side === 'n' || side === 's' ? SCREEN_W : SCREEN_H);
const SIDES: readonly Side[] = ['n', 'e', 's', 'w'];
const SIDE_NAME: Record<Side, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };

export function composeWorld(regions: readonly Region[]): World {
  const problems: Problem[] = [];
  const say = (screen: string, text: string, warning = false): void => void problems.push({ screen, text, warning });
  const G = new Array<string>(W * H).fill('void');
  const O = new Array<string | null>(W * H).fill(null);
  const F = new Array<string | null>(W * H).fill(null);
  const TR = new Int8Array(W * H).fill(-1);
  const quiet = new Uint8Array(W * H);
  const placed: Placed[] = [];
  const at = (x: number, y: number): number => y * W + x;

  // Whose screen is it, and has anybody written it?
  const written = new Map<string, { region: Region; screen: Screen }>();
  for (const region of regions) {
    for (const [id, screen] of Object.entries(region.screens)) {
      if (!isScreen(id)) say(id, 'the atlas has no such screen');
      else if (ATLAS[id]!.region !== region.region) say(id, `belongs to region ${ATLAS[id]!.region}, not ${region.region}`);
      else if (written.has(id)) say(id, 'is written twice');
      else written.set(id, { region, screen });
    }
  }

  const standIns: string[] = [];
  for (const id of Object.keys(ATLAS)) {
    const own = written.get(id);
    if (!own) standIns.push(id);
    const region: Region = own?.region ?? { region: ATLAS[id]!.region, base: 'grass', screens: {} };
    const screen = own?.screen ?? standIn(id);
    const before = problems.length;
    lay(id, region, screen);
    if (problems.slice(before).every((p) => p.warning)) check(id, own !== undefined);
  }

  function lay(id: string, region: Region, s: Screen): void {
    const o = screenOrigin(id);
    const base = s.base ?? region.base;
    if (!TILE_BY_ID.has(base)) return say(id, `unknown base ground "${base}"`);
    const legend: Legend = { ...BASE_LEGEND, ...region.legend, ...s.legend };
    const inside = (x: number, y: number): boolean => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < SCREEN_W && y < SCREEN_H;
    const known = (tile: string, where: string): boolean => {
      if (TILE_BY_ID.has(tile)) return true;
      say(id, `${where}: there is no tile "${tile}"`);
      return false;
    };
    for (let y = 0; y < SCREEN_H; y++) for (let x = 0; x < SCREEN_W; x++) G[at(o.x + x, o.y + y)] = base;

    const rows = (list: readonly string[], name: string): boolean => {
      if (list.length !== SCREEN_H) {
        say(id, `\`${name}\` has ${list.length} rows, it needs ${SCREEN_H}`);
        return false;
      }
      const bad = list.findIndex((r) => [...r].length !== SCREEN_W);
      if (bad < 0) return true;
      say(id, `\`${name}\` row ${bad} ("${list[bad]}") is ${[...list[bad]!].length} wide, it needs ${SCREEN_W}`);
      return false;
    };
    const paintRows = (list: readonly string[], name: string, second: boolean): void => {
      if (!rows(list, name)) return;
      list.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === ' ' || (second && ch === '.')) return;
        const v = legend[ch];
        if (v === undefined) return say(id, `\`${name}\` row ${y}, column ${x}: the legend has no "${ch}"`);
        const look: Look = typeof v === 'string' ? byLayer(v) : v;
        const i = at(o.x + x, o.y + y);
        for (const t of [look.g, look.o, look.f]) if (typeof t === 'string' && !known(t, `legend "${ch}"`)) return;
        if (look.g !== undefined) G[i] = look.g;
        if (look.o !== undefined) O[i] = look.o;
        if (look.f !== undefined) F[i] = look.f;
        if (look.t !== undefined) TR[i] = look.t;
      }));
    };
    paintRows(s.map, 'map', false);
    if (s.top) paintRows(s.top, 'top', true);

    const drop = (type: string, eid: string, x: number, y: number, props: Props, w = 1, h = 1): void => {
      if (!inside(x, y) || !inside(x + w - 1, y + h - 1)) return say(id, `${eid} at (${x}, ${y})${w * h > 1 ? `, ${w} x ${h},` : ''} is outside the screen`);
      placed.push({ id: eid, type, x: o.x + x, y: o.y + y, w, h, props, screen: id });
    };
    const put = (eid: string, x: number, y: number, more: Put[3] = {}): void => {
      if (eid.startsWith('ws:')) {
        put(eid.slice(3), x, y);
        put(`at_${eid.slice(3)}`, x, y + 1);
        return;
      }
      const thing = CATALOG.get(eid);
      if (!thing) return say(id, `"${eid}" is not in the catalogue (content-src/world/catalog.ts)`);
      if (!ATLAS[id]!.ents.includes(eid)) {
        const home = Object.keys(ATLAS).find((k) => ATLAS[k]!.ents.includes(eid));
        return say(id, `"${eid}" belongs on ${home ?? 'no screen'}`);
      }
      const props: Props = { ...thing.props, ...more.props };
      if (thing.type === 'boat') {
        if (more.to) props.home = `${o.x + more.to[0]},${o.y + more.to[1]}`;
        else say(id, `${eid} needs its mooring: ['${eid}', ${x}, ${y}, { to: [x, y] }]`);
      }
      drop(thing.type, eid, x, y, props, more.w, more.h);
      if (thing.type === 'mark') {
        if (more.to) drop('mark', `${eid}_far`, more.to[0], more.to[1], { far: true });
        else say(id, `${eid} needs its far twin: ['${eid}', ${x}, ${y}, { to: [x, y] }]`);
      }
    };
    const pen: Pen = {
      ground: (x, y, tile) => { if (guard(x, y, tile)) G[at(o.x + x, o.y + y)] = tile; },
      object: (x, y, tile) => { if (guard(x, y, tile)) O[at(o.x + x, o.y + y)] = tile; },
      over: (x, y, tile) => { if (guard(x, y, tile)) F[at(o.x + x, o.y + y)] = tile; },
      terrain: (x, y, kind) => { if (guard(x, y, null)) TR[at(o.x + x, o.y + y)] = kind; },
      put,
    };
    function guard(x: number, y: number, tile: string | null): boolean {
      if (!inside(x, y)) say(id, `a stamp sticks out of the screen at (${x}, ${y})`);
      return inside(x, y) && (tile === null || known(tile, 'a stamp'));
    }
    for (const stamp of s.stamps ?? []) {
      try {
        stamp(pen);
      } catch (e) {
        say(id, (e as Error).message);
      }
    }
    for (const [eid, x, y, more] of s.put ?? []) put(eid, x, y, more);
    const count: Record<string, number> = {};
    for (const [kind, x, y] of s.foes ?? []) {
      count[kind] = (count[kind] ?? 0) + 1;
      drop('enemy', `${id.toLowerCase()}_${kind}_${count[kind]}`, x, y, { kind });
    }
    for (const [type, name, x, y, props, w, h] of s.add ?? []) drop(type, `${id.toLowerCase()}_${name}`, x, y, props ?? {}, w, h);
    for (const [x, y, t] of s.things ?? []) layThing({ tile: (layer, cx, cy, tile) => (layer === 'foreground' ? pen.over : pen.object)(cx, cy, tile), ent: (type, cx, cy, props, eid, w, h) => drop(type, eid, cx, cy, props, w, h) }, x, y, t);
    (LIFE[id] ?? []).forEach(([kind, x, y], i) => drop('critter', `${id.toLowerCase()}_life_${i + 1}`, x, y, { kind }));
    for (const [x, y, kind] of s.terrain ?? []) pen.terrain(x, y, kind);
    if (s.plain) for (let y = 0; y < SCREEN_H; y++) for (let x = 0; x < SCREEN_W; x++) quiet[at(o.x + x, o.y + y)] = 1;
  }

  /** Terrain of a cell from its tiles. */
  function terr(i: number): number {
    if (TR[i]! >= 0) return TR[i]!;
    const g = tileTerrain(G[i]!);
    const o = O[i];
    if (!o) return g;
    const t = tileTerrain(o);
    // Reeds, lily pads and the like float on what is under them; only planks and steps carry.
    return t === TERRAIN.floor && !CARRIES.test(o) ? g : t;
  }

  function check(id: string, own: boolean): void {
    const o = screenOrigin(id);
    const a = ATLAS[id]!;
    const mine = placed.filter((e) => e.screen === id);
    const here = (x: number, y: number): Placed[] => mine.filter((e) => o.x + x >= e.x && o.x + x < e.x + e.w && o.y + y >= e.y && o.y + y < e.y + e.h);
    const kind = (x: number, y: number): number => terr(at(o.x + x, o.y + y));
    const isLedge = (x: number, y: number): boolean => /^ledge_/.test(O[at(o.x + x, o.y + y)] ?? '');

    // What has to be here, is it?
    const have = new Set(mine.map((e) => e.id));
    for (const need of a.ents) if (!have.has(need)) say(id, `"${need}" is missing: the atlas places it on this screen`);
    const foes: Record<string, number> = {};
    for (const e of mine) if (e.type === 'enemy' && !e.props.dimensional) foes[String(e.props.kind)] = (foes[String(e.props.kind)] ?? 0) + 1;
    if (own) for (const k of new Set([...Object.keys(foes), ...Object.keys(a.enemies)])) if ((foes[k] ?? 0) !== (a.enemies[k] ?? 0)) say(id, `${foes[k] ?? 0} x ${k}, the atlas plans ${a.enemies[k] ?? 0}`, true);

    // The borders: open exactly where the atlas opens them.
    // (A corner cell belongs to two sides: it is open when either of them opens it.)
    const edge = new Set(SIDES.flatMap((side) => spans(id, side).flatMap(([f, t]) => Array.from({ length: t - f + 1 }, (_, i) => along(side, f + i).join()))));
    for (const side of SIDES) {
      const open = new Map<number, string>();
      for (const [from, to, material] of spans(id, side)) for (let i = from; i <= to; i++) open.set(i, material);
      const other = neighbour(id, side);
      for (let i = 0; i < lengthOf(side); i++) {
        const [x, y] = along(side, i);
        const k = kind(x, y);
        const shut = k === TERRAIN.solid && !isLedge(x, y);
        const where = `${SIDE_NAME[side]} border, cell (${x}, ${y})`;
        if (!open.has(i)) {
          if (!shut && k !== TERRAIN.pit && k !== TERRAIN.lava && !edge.has(`${x},${y}`)) {
            const list = spans(id, side).map(([f, t]) => `${f} to ${t}`).join(' and ');
            say(id, `${where} is open, but ${isScreen(other) ? `${other} is closed there` : 'there is nothing beyond it'}${list ? ` (the opening is ${list})` : ''}`);
          }
          continue;
        }
        if (shut) say(id, `${where} is blocked, but the way to ${other} is open there (${open.get(i)})`);
        // The tile of arrival and the one behind it stay clear.
        for (const depth of [0, 1]) {
          const [cx, cy] = along(side, i, depth);
          const rim = cx === 0 || cy === 0 || cx === SCREEN_W - 1 || cy === SCREEN_H - 1;
          if (depth === 1 && !rim && kind(cx, cy) === TERRAIN.solid && !isLedge(cx, cy)) say(id, `(${cx}, ${cy}) is blocked: the tile behind an opening (to ${other}) stays clear`);
          for (const e of here(cx, cy)) {
            const gate = e.id.startsWith('gate_') || a.gates.some((g) => g.id === e.id);
            if (e.type === 'enemy' && !e.props.dimensional) say(id, `${e.id} stands at (${cx}, ${cy}), where the hero arrives from ${other}`);
            else if (SOLID.has(e.type) && e.props.flat !== true && !gate) say(id, `${e.id} blocks (${cx}, ${cy}), where the hero arrives from ${other}`);
          }
        }
      }
    }

    // Everything stands on something, and only one body to a cell.
    const bodies = new Map<number, string>();
    for (const e of mine) {
      const k = terr(at(e.x, e.y));
      const local = `(${e.x - o.x}, ${e.y - o.y})`;
      const tile = O[at(e.x, e.y)] ?? null;
      if ((e.type === 'spawn' || e.type === 'npc' || e.type === 'pickup' || e.type === 'keepsake' || e.type === 'dig' || e.type === 'chest' || e.type === 'waystone' || e.type === 'rest') && !/^(toy|legend)_|^trig_/.test(e.id) && ![TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].some((q) => q === k)) {
        say(id, `${e.id} at ${local} is on ground nobody can stand on (${tile ?? G[at(e.x, e.y)]})`);
      }
      if (e.type === 'enemy' && k === TERRAIN.solid) say(id, `${e.id} at ${local} is inside ${tile ?? G[at(e.x, e.y)]}`);
      if (e.type === 'fishing' && ![TERRAIN.deep, TERRAIN.shallow, TERRAIN.current, TERRAIN.lava].some((q) => q === k)) say(id, `${e.id} at ${local} is not on water`);
      if (e.type === 'patch' && !/_scar_|_ray_/.test(e.id) && Number(e.props.terrain) === 0 && k === TERRAIN.floor) say(id, `${e.id} at ${local} covers floor that is there anyway`, true);
      if (!SOLID.has(e.type) || e.props.flat === true) continue;
      for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
        const was = bodies.get(at(x, y));
        // (Two people may share a place when their conditions never hold together.)
        if (was && !e.props.cond) say(id, `${e.id} and ${was} stand on the same tile ${local}`);
        bodies.set(at(x, y), e.id);
      }
    }
    for (const e of mine) if (e.type === 'spawn' && bodies.has(at(e.x, e.y)) && !/^(toy|legend)_/.test(e.id)) say(id, `${e.id} is under ${bodies.get(at(e.x, e.y))}`);
    if (own) walkThrough(id, mine, bodies);
  }

  /** Hints about the inside of a screen: do its ways join as the atlas says, and does a gate guard what it should? */
  function walkThrough(id: string, mine: readonly Placed[], bodies: ReadonlyMap<number, string>): void {
    const o = screenOrigin(id);
    const a = ATLAS[id]!;
    const flood = (from: readonly (readonly [number, number])[], swim: boolean): Uint8Array => {
      const seen = new Uint8Array(SCREEN_W * SCREEN_H);
      const free = (x: number, y: number): boolean => {
        const k = terr(at(o.x + x, o.y + y));
        return !bodies.has(at(o.x + x, o.y + y)) && (k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice || k === TERRAIN.poison || (swim && k === TERRAIN.deep));
      };
      const todo = from.filter(([x, y]) => free(x, y)).map(([x, y]) => [x, y] as const);
      for (const [x, y] of todo) seen[y * SCREEN_W + x] = 1;
      while (todo.length > 0) {
        const [x, y] = todo.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= SCREEN_W || ny >= SCREEN_H || seen[ny * SCREEN_W + nx] || !free(nx, ny)) continue;
          seen[ny * SCREEN_W + nx] = 1;
          todo.push([nx, ny]);
        }
      }
      return seen;
    };
    // One starting patch per opening: the cells behind it (a gate may stand on the edge itself).
    const doors = SIDES.flatMap((side) => spans(id, side).map((sp, n) => {
      const info = a.exitInfo[side]?.[n];
      const cells = Array.from({ length: sp[1] - sp[0] + 1 }, (_, i) => along(side, sp[0] + i, 1));
      return { side, info, cells, wet: sp[2] === 'water' };
    }));
    const touches = (seen: Uint8Array, cells: readonly (readonly [number, number])[]): boolean => cells.some(([x, y]) => seen[y * SCREEN_W + x] === 1);
    for (let i = 0; i < doors.length; i++) {
      for (let j = i + 1; j < doors.length; j++) {
        const [p, q] = [doors[i]!, doors[j]!];
        if (!p.info || !q.info || p.info.way !== 'both' || q.info.way !== 'both') continue;
        const swim = p.wet || q.wet;
        const joined = touches(flood(p.cells, swim), q.cells);
        if (p.info.part === q.info.part && !joined) say(id, `the ${SIDE_NAME[p.side]} and ${SIDE_NAME[q.side]} ways should be joined${swim ? ' (swimming)' : ''}, and are not`, true);
        else if (p.info.part !== q.info.part && !p.wet && !q.wet && joined) say(id, `the ${SIDE_NAME[p.side]} and ${SIDE_NAME[q.side]} ways should be kept apart by a gate, and are not`, true);
      }
    }
    // What a gate guards is out of reach on foot.
    const everywhere = flood(doors.filter((d) => !d.wet).flatMap((d) => d.cells), false);
    for (const gate of a.gates) {
      for (const what of gate.guards ?? []) {
        const e = mine.find((q) => q.id === what || q.id === `to_${what}`);
        if (!e || e.props.hidden === true) continue;
        const [x, y] = [e.x - o.x, e.y - o.y];
        const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx! >= 0 && x + dx! < SCREEN_W && y + dy! >= 0 && y + dy! < SCREEN_H && everywhere[(y + dy!) * SCREEN_W + x + dx!] === 1);
        if (near) say(id, `${what} can be reached on foot, but ${gate.tool ?? 'something'} should guard it`, true);
      }
    }
  }

  // Nobody waits at the foot of a dungeon's steps, or straight below them on the next screen.
  for (const land of placed.filter((e) => /^from_d0/.test(e.id))) {
    for (const e of placed) {
      if (e.type !== 'enemy' || (e.screen !== land.screen && e.props.dimensional !== land.id.slice(5))) continue;
      if (Math.hypot(e.x - land.x, e.y - land.y) > 4 && Math.abs(e.x - land.x) >= 2) continue;
      const o = screenOrigin(e.screen);
      say(e.screen, `${e.id} at (${e.x - o.x}, ${e.y - o.y}) is too close to the steps of ${land.id.slice(5)}: keep it more than 4 tiles away and 2 columns off the lane (column ${land.x - o.x})`);
    }
  }

  // ---- what nobody draws by hand
  for (const e of placed) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) quiet[at(x, y)] = 1;
  for (const e of placed) if (e.type === 'sign' && e.props.bare !== true && O[at(e.x, e.y)] === null) O[at(e.x, e.y)] = 'sign_post';
  // A tree grows into the cell above it only where that is empty, rock or another tree, never over a flower, a
  // stone or a person, and never over the border of its screen. Where there is no room it is a short one.
  const seen = new Uint8Array(W * H);
  for (const e of placed) if (PLAIN_TO_SEE.has(e.type) || e.props.dimensional || /_scar_/.test(e.id)) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) seen[at(x, y)] = 1;
  for (let y = 1; y < H; y++) {
    if (y % SCREEN_H === 0) continue;
    for (let x = 0; x < W; x++) {
      const i = at(x, y), top = CANOPY[O[i] ?? ''], above = O[i - W] ?? null;
      if (top && F[i - W] === null && !seen[i - W] && (above === null || CANOPY[above] || ROCK.test(above))) F[i - W] = top;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = at(x, y);
      const strewn = STREWN[G[i]!];
      if (!strewn || O[i] !== null || quiet[i] || TR[i]! >= 0 || F[i]?.endsWith('_canopy')) continue;
      const r = hash(x, y, 501);
      if (r >= strewn[0]) continue;
      const what = strewn[1][Math.floor((r / strewn[0]) * strewn[1].length)]!;
      // (nothing upright half under a crown: what lies flat may)
      const crowned = [-1, 0, 1].some((d) => x + d >= 0 && x + d < W && (CANOPY[O[i + d] ?? ''] || CANOPY[O[i + W + d] ?? '']));
      if (!crowned || /^(floor_leaves|snow_drift|sand_ripple|cracked_earth)$/.test(what)) O[i] = what;
    }
  }

  // ---- what looks open must be open: hints for what a player would take for a mistake
  const covered = new Set<number>();
  for (const e of placed) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) covered.add(at(x, y));
  for (const id of Object.keys(ATLAS)) {
    const o = screenOrigin(id);
    for (let y = 0; y < SCREEN_H; y++) for (let x = 0; x < SCREEN_W; x++) {
      const i = at(o.x + x, o.y + y), g = G[i]!, ob = O[i] ?? null, solid = terr(i) === TERRAIN.solid;
      const shown = ob ?? g;
      if (solid && !covered.has(i) && F[i] === null && tileTerrain(g) === TERRAIN.floor && (ob === null || (tileTerrain(ob) !== TERRAIN.solid && !SHUTS.test(ob)))) say(id, `(${x}, ${y}) is solid, but shows only "${shown}"`, true);
      if (ob && /^(cave_entrance|door_tile|stairs_down)$/.test(ob) && !covered.has(i) && !(F[i] && solid)) say(id, `(${x}, ${y}) shows "${ob}", and it leads nowhere: use cave_shut or door_shut`, true);
      if (ob && !covered.has(i) && (ob.startsWith('lilypad') ? g !== 'water' && g !== 'shallows' && g !== 'poison' && g !== 'current' : /^(pebbles|puddle|mud_puddle|floor_frost)$/.test(ob) && /^(water|current|lava|pit|void|poison)$/.test(g))) say(id, `"${ob}" at (${x}, ${y}) lies on ${g}`, true);
      if (seen[i] && F[i]?.endsWith('_canopy')) say(id, `something that must be seen stands under a crown at (${x}, ${y})`, true);
    }
  }

  // ---- the finished map
  const b = new MapBuilder('overworld', 'Aldermere', W, H, 'overworld');
  b.prop('world', true).prop('music', 'field').prop('screens', REGION_GRID.join(''));
  const townOf = townScreens();
  b.prop('towns', SETTLEMENTS.map((s) => s.name).join('|')).prop('townScreens', townOf);
  let mini = '';
  for (let cy = 0; cy < ROWS * 3; cy++) {
    for (let cx = 0; cx < COLS * 3; cx++) {
      if (REGION_GRID[Math.floor(cy / 3)]![Math.floor(cx / 3)] === '.') {
        mini += (14).toString(36);
        continue;
      }
      const votes = new Array<number>(MINI_COLORS.length).fill(0);
      const x0 = Math.floor(cx / 3) * SCREEN_W + [0, 3, 7][cx % 3]!;
      const x1 = Math.floor(cx / 3) * SCREEN_W + [3, 7, 10][cx % 3]!;
      for (let y = cy * 3; y < cy * 3 + 3; y++) {
        for (let x = x0; x < x1; x++) {
          const obj = O[at(x, y)];
          let c = MINI[G[at(x, y)]!] ?? 9;
          if (obj && /^(tree|swamp_tree|pine|snow_pine)$/.test(obj)) c = 2;
          else if (obj && obj.startsWith('cliff') && obj !== 'cliff_stairs') c = 13;
          else if (obj && obj.startsWith('roof')) c = 15;
          else if (obj && (/^wall_/.test(obj) || obj.startsWith('bridge') || /^(d0\d_wall$|front_)/.test(obj))) c = 9;
          votes[c] = votes[c]! + (c === 15 ? 1.6 : c === 9 ? 1.4 : 1);
        }
      }
      mini += votes.indexOf(Math.max(...votes)).toString(36);
    }
  }
  b.prop('minimap', mini).prop('minimapColors', MINI_COLORS.join(','));
  const ids = new Set<string>();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = at(x, y);
      const blank = REGION_GRID[Math.floor(y / SCREEN_H)]![Math.floor(x / SCREEN_W)] === '.';
      b.set('ground', x, y, G[i]!);
      if (O[i]) b.set('objects', x, y, O[i]!);
      if (F[i]) b.set('foreground', x, y, F[i]!);
      b.terrain(x, y, blank ? TERRAIN.solid : terr(i));
    }
  }
  // The waystones first and in the order of the story: the travel menu lists them as it finds them.
  const rank = (e: Placed): number => (e.type === 'waystone' ? WAYSTONES.findIndex((w) => w.id === e.id) : WAYSTONES.length);
  for (const e of [...placed].sort((p, q) => rank(p) - rank(q))) {
    if (ids.has(e.id)) {
      say(e.screen, `"${e.id}" is placed twice`);
      continue;
    }
    ids.add(e.id);
    b.ent(e.type, e.x, e.y, e.props, e.id, e.w, e.h);
  }
  for (const [id, x, y, name, mark] of SIGHTS) {
    const o = screenOrigin(id);
    b.ent('poi', o.x + x, o.y + y, { name, icon: 'landmark', mark }, `sight_${id.toLowerCase()}`);
  }
  const map = b.done((message) => {
    const e = placed.find((q) => message.includes(`"${q.id}"`));
    say(e?.screen ?? 'map', message);
  });
  return { map, problems, standIns };
}

const byLayer = (tile: string): Look => {
  const layer = TILE_BY_ID.get(tile)?.category;
  return layer === 'objects' ? { o: tile } : layer === 'foreground' ? { f: tile } : { g: tile };
};

/** Which screens are town (a letter into SETTLEMENTS): those with its doors, its sign, its marker or its waystone. */
function townScreens(): string {
  return REGION_GRID.map((row, r) => [...row].map((_, c) => {
    const ents = ATLAS[`${String.fromCharCode(65 + c)}${r + 1}`]?.ents ?? [];
    const n = SETTLEMENTS.findIndex((s) => ents.some((e) => e.startsWith(`to_${s.prefix}_`) || e === `sign_${s.id}` || e === `poi_${s.id}` || e === s.id));
    return n < 0 ? '.' : String.fromCharCode(97 + n);
  }).join('')).join('');
}

/** One line per problem, screens in order. */
export function report(problems: readonly Problem[]): string {
  return problems.map((p) => `${p.warning ? 'hint ' : 'ERROR'} ${p.screen.padEnd(3)} ${p.text}`).join('\n');
}
