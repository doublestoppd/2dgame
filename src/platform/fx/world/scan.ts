// What is in view: every cell sorted once into short lists (plants, water,
// chimneys, crystals ...), looked up again only when the camera crosses a tile
// or the map changes. The rest of world/ never walks the map itself.

import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import { cellIndex, getTileId, inBounds, TERRAIN } from '../../../core/mapFormat';
import { regionOf, type RegionId } from '../../../game/fx/regions';
import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { hash } from '../../art/draw';
import { isFallTile } from '../../art/water';
import { LIFE, type Life } from './tables';

export interface Cell {
  tx: number;
  ty: number;
  /** Top left, in map pixels. */
  x: number;
  y: number;
  /** Object tile here, else the ground tile. */
  id: string;
  /** 0 to 1, always the same for this cell. */
  h: number;
}
const LISTS = {
  /** Ground that is one deep meadow. */
  meadow: [], /** Short turf the wind runs over. */ turf: [], /** Single plants that bend. */ plants: [], flowers: [],
  /** Floor with nothing on it. */ open: [], sand: [],
  /** Holes in the world, and lava. */ voids: [],
  /** Bare ground where rain can stand. */ hard: [],
  deep: [], /** Puddles drawn on the floor. */ pools: [], wet: [], /** Water right below something that is not. */ shore: [], bubbling: [], lava: [], falls: [],
  trees: [], smoke: [], fires: [], steam: [], windows: [], glints: [], /** Grates and slits that air comes through. */ vents: [],
} satisfies Record<string, Cell[]>;
type ListName = keyof typeof LISTS;
export type Sight = Record<ListName, Cell[]> & { region: RegionId; life: Life; /** Seen from above: under the open sky. */ out: boolean; /** Goes up when the lists are made anew. */ stamp: number; /** What kind of ground a cell is, by `spot`. */ kinds: Map<number, number> };

/** Bits of `kinds`. */
export const IS = { meadow: 1, sand: 2, floor: 4, reeds: 8, murk: 16 } as const;
const spot = (tx: number, ty: number): number => ty * 4096 + tx;
/** What kind of ground lies at this point of the map (only near the view). */
export const kindAt = (s: Sight, x: number, y: number): number => s.kinds.get(spot(Math.floor(x / TILE), Math.floor(y / TILE))) ?? 0;

const PLANT = /^(tall_reeds|reeds|cattail|grass_tuft|fern|flower_red|flower_blue|flower_white|crop_young|crop_ripe|crop_sprout|oasis_grass|veil_bloom)$/;
const FLOWER = /^(flower_|grass_flowers|flower_bed|flower_box|veil_bloom|sunflower)/;
const TREE = /^(tree|pine|snow_pine|swamp_tree|dead_tree|palm|birch|veil_tree|bush|snow_bush|berry_bush|oak[lr]_|elder_|willowtree_|willowlet_)/;
const FIRE = /^(fireplace|forge_fire|bigfire_00|bigfire_10|firepath_11|magma_vent|lava_vent|kiln_11|ember_bloom)$/;
const GLINT = /^(crystal|wall_crystal|ore_pile|wall_ore_vein|ice_shard|ice_pillar|ice_cube|rift_shard|wall_icicles|starfish)$/;
const BUBBLES = new Set(['quagmire', 'blackwater', 'poison', 'mud_puddle']);
const TURF = new Set(['grass', 'plains', 'grass_flowers', 'highland']);
const FALLS = /^(waterfall_bottom|falls_foot|wall_waterfall)$/;

const now = { ...LISTS, region: 'willow', life: LIFE.willow, out: true, stamp: 0, kinds: new Map() } as unknown as Sight;
for (const k of Object.keys(LISTS) as ListName[]) now[k] = [];
let seen: { map: unknown; tx: number; ty: number; ver: number; ice: number; region: RegionId | ''; room: string } = { map: null, tx: 0, ty: 0, ver: -1, ice: 0, region: '', room: '' };

const INSIDE = new Set<RegionId>(['house', 'cave', 'icecave', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08']);
const HARD = /^(dirt_path|cobble|farm|marsh|stone_floor|ruin_floor|dock_floor|moss|highland)$/;
const FLAT = /^(|sand_ripple|footprints|floor_\w+|pebbles|dead_bush|bones\w*)$/;
const VENT = /^(floor_grate|wall_grate|wall_window_slit)$/;
export const isWet = (k: number): boolean => k === TERRAIN.deep || k === TERRAIN.shallow || k === TERRAIN.current || k === TERRAIN.poison;

const asked = { tick: -1, x: NaN, y: NaN };
export function sight(g: Game): Sight {
  // (Twenty ask in every frame: the first answer serves them all.)
  if (asked.tick === g.feel.tick && asked.x === g.cam.x && asked.y === g.cam.y && seen.map === g.map) return now;
  asked.tick = g.feel.tick;
  asked.x = g.cam.x;
  asked.y = g.cam.y;
  const tx = Math.floor(g.cam.x / TILE);
  const ty = Math.floor(g.cam.y / TILE);
  const region = regionOf(g);
  if (seen.map === g.map && seen.tx === tx && seen.ty === ty && seen.ver === g.flagVer && seen.ice === g.ice.size && seen.region === region && seen.room === (g.room?.id ?? '')) return now;
  seen = { map: g.map, tx, ty, ver: g.flagVer, ice: g.ice.size, region, room: g.room?.id ?? '' };
  now.stamp++;
  now.region = region;
  now.life = LIFE[region];
  now.out = !INSIDE.has(region);
  for (const k of Object.keys(LISTS) as ListName[]) now[k].length = 0;
  now.kinds.clear();
  const m = g.map;
  const r = g.dungeonId !== '' ? g.room : null;
  const id = (layer: 'ground' | 'objects' | 'foreground', i: number): string => m.palette[m.layers[layer][i]! - 1] ?? '';
  for (let y = ty - 1; y <= ty + 10; y++) {
    for (let x = tx - 1; x <= tx + 11; x++) {
      // (In a dungeon: this room, not the next one behind the wall.)
      if (!inBounds(m, x, y) || (r && (x * TILE < r.x || y * TILE < r.y || x * TILE >= r.x + r.w || y * TILE >= r.y + r.h))) continue;
      const i = cellIndex(m, x, y);
      const p = g.patch.get(i);
      const ground = p && p.tile !== '' ? p.tile : id('ground', i);
      const object = id('objects', i);
      const top = id('foreground', i);
      const k = g.terrain(x, y);
      const c: Cell = { tx: x, ty: y, x: x * TILE, y: y * TILE, id: object || ground, h: hash(x, y, 311) };
      if (k !== TERRAIN.solid) {
        if (ground === 'tallgrass' && object === '') now.meadow.push(c);
        else if (TURF.has(ground) && object === '') now.turf.push(c);
        if (PLANT.test(object)) now.plants.push(c);
      }
      if (FLOWER.test(object) || FLOWER.test(top) || (object === '' && ground === 'grass_flowers')) now.flowers.push(c);
      if (k === TERRAIN.floor && object === '') {
        now.open.push(c);
        if (ground === 'sand' || ground === 'dune') now.sand.push(c);
        if (HARD.test(ground) && top === '') now.hard.push(c);
      }
      if (ground === 'void' || (k === TERRAIN.pit && ground !== 'rail_groove')) now.voids.push(c);
      const kind = (ground === 'tallgrass' && k !== TERRAIN.solid && object === '' ? IS.meadow : 0) | ((ground === 'sand' || ground === 'dune') && k === TERRAIN.floor && FLAT.test(object) ? IS.sand : 0) | (k === TERRAIN.floor ? IS.floor : 0) | (/^(tall_reeds|reeds|cattail)$/.test(object) && k !== TERRAIN.solid ? IS.reeds : 0) | (/corruption|quagmire|dirt_path|d03_floor|cobble/.test(ground + object) ? IS.murk : 0);
      if (kind !== 0) now.kinds.set(spot(x, y), kind);
      if (object === 'puddle') now.pools.push(c);
      if (VENT.test(object)) now.vents.push(c);
      const wet = isWet(k) && !ground.endsWith('_pond');
      if (wet && object === '') {
        now.wet.push(c);
        if (k === TERRAIN.deep && ground === 'water') now.deep.push(c);
      }
      if (wet && k !== TERRAIN.current && inBounds(m, x, y - 1) && !isWet(g.terrain(x, y - 1)) && g.terrain(x, y - 1) !== TERRAIN.pit) now.shore.push(c);
      if (BUBBLES.has(object) || (BUBBLES.has(ground) && object === '')) now.bubbling.push({ ...c, id: BUBBLES.has(object) ? object : ground });
      if (k === TERRAIN.lava && object === '') now.lava.push(c);
      // (Only the foot of it: the water may drop on through the cell below.)
      if ((FALLS.test(object) || FALLS.test(top)) && !(inBounds(m, x, y + 1) && isFallTile(getTileId(m, 'objects', x, y + 1) ?? ''))) now.falls.push({ ...c, id: FALLS.test(top) ? top : object });
      if (TREE.test(object)) now.trees.push(c);
      if (object === 'chimney' || top === 'chimney' || top === 'chimney_bent') now.smoke.push(c);
      // The cottage's chimney is part of its picture and stands at the very top of the screen; the charcoal stack smokes from its crown.
      if (object === 'cottage_40') now.smoke.push({ ...c, x: c.x - 4, y: c.y + 1 });
      if (top === 'kiln_00') now.smoke.push({ ...c, id: top, x: c.x + 8, y: c.y + 10 });
      if (FIRE.test(object)) now.fires.push(c);
      if (object === 'cauldron') now.steam.push(c);
      if (/^window_(wood|stone)$|^wall_window_slit$/.test(object)) now.windows.push(c);
      if (GLINT.test(object) || (k === TERRAIN.ice && object === '')) now.glints.push(c);
    }
  }
  return now;
}

/** One of a list, or null. */
export const pick = <T>(list: readonly T[], r: number): T | null => list[Math.floor(r * list.length)] ?? null;

export const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** Is this cell in the picture (with a margin)? */
export const inView = (c: Cell, cx: number, cy: number, m = 0): boolean => c.x > cx - TILE - m && c.x < cx + VIEW_W + m && c.y > cy - TILE - m && c.y < cy + VIEW_H + m;

/** The actors in the picture or a little outside it: the map holds hundreds, and everybody asks. Looked up again every eighth frame. */
const near: Actor[] = [];
let nearFor = { g: null as Game | null, map: null as unknown, tick: -99, n: -1, x: 0, y: 0 };
export function nearby(g: Game): readonly Actor[] {
  const f = nearFor;
  const { x, y } = g.cam;
  if (f.g === g && f.map === g.map && f.n === g.actors.length && g.feel.tick >= f.tick && g.feel.tick - f.tick < 8 && Math.abs(x - f.x) < 24 && Math.abs(y - f.y) < 24) return near;
  nearFor = { g, map: g.map, tick: g.feel.tick, n: g.actors.length, x, y };
  near.length = 0;
  for (const a of g.actors) if (a.x < x + VIEW_W + 80 && a.x + a.w > x - 80 && a.y < y + VIEW_H + 80 && a.y + a.h > y - 80) near.push(a);
  return near;
}

/** Nothing of use lies here: no plate, chest, wire or creature that a mark on the floor could be mistaken for or hide. */
export function clearCell(g: Game, c: Cell): boolean {
  for (const a of nearby(g)) if (!a.off && !a.remove && a.type !== 'trigger' && a.x < c.x + TILE + 6 && a.x + a.w > c.x - 6 && a.y < c.y + TILE + 6 && a.y + a.h > c.y - 6) return false;
  for (const w of g.lines) for (const o of w.cells) if (o.x === c.tx && o.y === c.ty) return false;
  for (const w of g.wires) for (const o of w.cells) if (Math.abs(o.x - c.tx) < 2 && Math.abs(o.y - c.ty) < 2) return false;
  for (const w of g.chains) for (const o of w.cells) if (Math.abs(o.x - c.tx) < 2 && Math.abs(o.y - c.ty) < 2) return false;
  return true;
}

/** While a guardian fights, the place holds its breath: nothing small moves. */
export function quiet(g: Game): boolean {
  if (g.script.active) return false;
  for (const a of g.actors) if (a.type === 'boss' && !a.dead && !a.off && !a.remove && (a.room ?? null) === (g.room?.id ?? null)) return Math.hypot(a.x - g.p.x, a.y - g.p.y) < 200;
  return false;
}
