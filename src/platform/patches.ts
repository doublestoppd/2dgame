// Ground that comes and goes: which picture each cell of it shows (scars and
// walls join up with their neighbours), and the pegs of a way that stays.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import type { GameMap } from '../core/mapFormat';
import { isKept } from '../game/echo';
import type { Game } from '../game/game';
import type { Actor, Draw } from '../game/types';
import { isSlick, slickTile } from './art/lake';
import { isScar, scarTile } from './art/scars';
import { buildingVariantAt } from './art/tiles_buildings';
import { dungeonVariant, isWallPicture } from './art/tiles_dungeon';

/** What the patches near the screen show, by cell. Filled once a frame. */
const shown = new Map<number, string>();
let width = 0;
/** Those patches themselves. */
const near: Actor[] = [];

export function surveyPatches(g: Game, cx: number, cy: number): void {
  shown.clear();
  near.length = 0;
  width = g.map.width;
  const x0 = cx / TILE - 2, y0 = cy / TILE - 2, x1 = x0 + VIEW_W / TILE + 4, y1 = y0 + VIEW_H / TILE + 4;
  for (const a of g.actors) {
    const e = a.ent;
    if (a.type !== 'patch' || !e || e.x > x1 || e.y > y1 || e.x + e.w < x0 || e.y + e.h < y0) continue;
    near.push(a);
    const now = String((a.d.on ? a.props.tile : a.props.offTile) ?? '');
    if (now === '') continue;
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) shown.set(y * width + x, now);
  }
}

/** Tiles that take their shape from the walls beside them. */
const WALLS = /^(d\d\d_wall|stone_wall|ruin_wall)$/;
const joins = (tile: string): boolean => WALLS.test(tile) || isWallPicture(tile);

/** The map with the walls of the patches standing in it, for the painters that look at their neighbours. */
let walled: GameMap | null = null;
let walledFor = '';
function mapWithWalls(map: GameMap): GameMap {
  let key = map.id;
  for (const [i, t] of shown) if (joins(t)) key += isWallPicture(t) ? `|${i}${t}` : `|${i}`;
  if (!walled || key !== walledFor) {
    walledFor = key;
    const objects = map.layers.objects.slice(), palette = map.palette.slice();
    for (const [i, t] of shown) if (joins(t)) {
      let n = palette.indexOf(t);
      if (n < 0) n = palette.push(t) - 1;
      objects[i] = n + 1;
    }
    walled = { ...map, palette, layers: { ...map.layers, objects } };
  }
  return walled;
}

/** The tile to paint for a patch cell that shows `tile`. */
export function patchTile(g: Game, tile: string, x: number, y: number): string {
  if (isScar(tile)) return scarTile(tile, x, y, (dx, dy) => shown.get((y + dy) * width + x + dx) ?? '');
  // (a folded bridge stands on the first column of the span it will be)
  if (tile === 'bridge_folded') return shown.get(y * width + x - 1) === tile ? '' : shown.get((y - 1) * width + x) === tile ? 'bridge_folded_s' : 'bridge_folded_n';
  if (isSlick(tile)) {
    const { layers, palette } = g.map;
    return slickTile(tile, x, y, (dx, dy) => shown.get((y + dy) * width + x + dx) ?? '', (dx, dy) => /^(water|shallows|current)$/.test(palette[(layers.ground[(y + dy) * width + x + dx] ?? 0) - 1] ?? ''));
  }
  if (tile === 'bridge_iron') {
    // one deck, however many cells it covers
    const is = (dx: number, dy: number): boolean => shown.get((y + dy) * width + x + dx) === tile;
    return `ironspan_${is(-1, 0) ? (is(1, 0) ? 1 : 2) : 0}${is(0, -1) ? (is(0, 1) ? 1 : 2) : 0}`;
  }
  if (joins(tile)) { const map = mapWithWalls(g.map); return buildingVariantAt(dungeonVariant(tile, { map, layer: 'objects', x, y }), map, 'objects', x, y); }
  return tile;
}

/** A picture that hangs in the wall of cell (x, y), with the wall of this room behind it. */
export const wallTile = (g: Game, tile: string, x: number, y: number): string => buildingVariantAt(dungeonVariant(tile, { map: g.map, layer: 'objects', x, y }), g.map, 'objects', x, y);

/** Ways that stay for good (`stays`): pegs hold the planks at both ends. After surveyPatches. */
export function drawKept(g: Game, d: Draw): void {
  for (const a of near) {
    const e = a.ent;
    if (!e || a.off) continue;
    if (e.x * TILE > g.cam.x + VIEW_W || e.y * TILE > g.cam.y + VIEW_H || (e.x + e.w) * TILE < g.cam.x || (e.y + e.h) * TILE < g.cam.y || !isKept(g, a)) continue;
    const upright = String(a.props.tile ?? '').includes('_v');
    const id = upright ? 'kept:v' : 'kept:h';
    for (let i = 0; i < (upright ? e.w : e.h); i++) {
      d.sprite(id, 0, (e.x + (upright ? i : 0)) * TILE, (e.y + (upright ? 0 : i)) * TILE);
      d.sprite(id, 1, (upright ? e.x + i : e.x + e.w - 1) * TILE, (upright ? e.y + e.h - 1 : e.y + i) * TILE);
    }
  }
}
