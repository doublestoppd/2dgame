// Pure map-editing operations used by the editor UI. No DOM in here, so
// everything can be unit tested in node (tests/editor.test.ts).

import type { EntityTypeDef, PropField, PropKind } from '../core/entityTypes';
import {
  autoCollisionAt,
  cellIndex,
  cloneEntity,
  cloneMap,
  createEmptyMap,
  getTileId,
  inBounds,
  isValidId,
  paletteRef,
  TERRAIN_MAX,
  type GameMap,
  type LayerName,
  type MapEntity,
  type PropValue,
} from '../core/mapFormat';
import { tileTerrain } from '../core/tileset';
import { specIcon } from '../game/data';
import type { StrokeRecorder } from './history';

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Order the corners and clip to the map. Null when nothing is inside. */
export function clipRect(map: GameMap, ax: number, ay: number, bx: number, by: number): Rect | null {
  const x0 = Math.max(0, Math.min(ax, bx));
  const y0 = Math.max(0, Math.min(ay, by));
  const x1 = Math.min(map.width - 1, Math.max(ax, bx));
  const y1 = Math.min(map.height - 1, Math.max(ay, by));
  return x0 > x1 || y0 > y1 ? null : { x0, y0, x1, y1 };
}

// ------------------------------------------------------------------ tiles

/**
 * Paint (or erase with tileId null) one cell. With autoTerrain on, the
 * cell's terrain follows the tiles: the objects tile decides when there is
 * one, otherwise the ground tile (foreground never changes terrain).
 */
export function paintCell(map: GameMap, rec: StrokeRecorder, layer: LayerName, x: number, y: number, tileId: string | null, autoTerrain: boolean): void {
  if (!inBounds(map, x, y)) return;
  const i = cellIndex(map, x, y);
  rec.set(layer, i, tileId === null ? 0 : paletteRef(map, tileId));
  if (autoTerrain && layer !== 'foreground') rec.set('collision', i, autoCollisionAt(map, x, y, tileTerrain));
}

/** Paint a square brush of `size` cells centred on (x, y). */
export function paintBrush(map: GameMap, rec: StrokeRecorder, layer: LayerName, x: number, y: number, size: number, tileId: string | null, autoTerrain: boolean): void {
  const o = Math.floor((size - 1) / 2);
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) paintCell(map, rec, layer, x - o + dx, y - o + dy, tileId, autoTerrain);
}

/** Fill a rectangle of cells (corners in any order, clipped to the map). */
export function fillRect(map: GameMap, rec: StrokeRecorder, layer: LayerName, ax: number, ay: number, bx: number, by: number, tileId: string | null, autoTerrain: boolean): void {
  const r = clipRect(map, ax, ay, bx, by);
  if (!r) return;
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) paintCell(map, rec, layer, x, y, tileId, autoTerrain);
}

/** Shared 4-connected flood fill over one cell array. */
function flood(map: GameMap, cells: number[], x: number, y: number, to: number, visit: (x: number, y: number) => void): void {
  if (!inBounds(map, x, y)) return;
  const from = cells[cellIndex(map, x, y)]!;
  if (from === to) return;
  const w = map.width;
  const stack: number[] = [cellIndex(map, x, y)];
  while (stack.length > 0) {
    const i = stack.pop()!;
    if (cells[i] !== from) continue;
    const cx = i % w;
    const cy = (i - cx) / w;
    visit(cx, cy);
    if (cells[i] === from) continue; // the visit did not change it: avoid looping forever
    if (cx + 1 < w) stack.push(i + 1);
    if (cx > 0) stack.push(i - 1);
    if (cy + 1 < map.height) stack.push(i + w);
    if (cy > 0) stack.push(i - w);
  }
}

/** Flood fill the 4-connected area that shares the clicked cell's tile. */
export function floodFill(map: GameMap, rec: StrokeRecorder, layer: LayerName, x: number, y: number, tileId: string | null, autoTerrain: boolean): void {
  const to = tileId === null ? 0 : paletteRef(map, tileId);
  flood(map, map.layers[layer], x, y, to, (cx, cy) => paintCell(map, rec, layer, cx, cy, tileId, autoTerrain));
}

/** Tile on a layer at a cell (the eyedropper), or null when empty. */
export function pickTile(map: GameMap, layer: LayerName, x: number, y: number): string | null {
  return getTileId(map, layer, x, y);
}

// ---------------------------------------------------------------- terrain

function terrainKind(kind: number): number {
  return Math.max(0, Math.min(TERRAIN_MAX, Math.round(kind)));
}

/** Set the terrain kind (0 floor, 1 solid, 2 deep water ...) of one cell. */
export function paintTerrain(map: GameMap, rec: StrokeRecorder, x: number, y: number, kind: number): void {
  if (inBounds(map, x, y)) rec.set('collision', cellIndex(map, x, y), terrainKind(kind));
}

export function terrainBrush(map: GameMap, rec: StrokeRecorder, x: number, y: number, size: number, kind: number): void {
  const o = Math.floor((size - 1) / 2);
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) paintTerrain(map, rec, x - o + dx, y - o + dy, kind);
}

export function terrainRect(map: GameMap, rec: StrokeRecorder, ax: number, ay: number, bx: number, by: number, kind: number): void {
  const r = clipRect(map, ax, ay, bx, by);
  if (!r) return;
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) paintTerrain(map, rec, x, y, kind);
}

/** Flood fill the connected area that shares the clicked cell's terrain. */
export function floodTerrain(map: GameMap, rec: StrokeRecorder, x: number, y: number, kind: number): void {
  const k = terrainKind(kind);
  flood(map, map.collision, x, y, k, (cx, cy) => paintTerrain(map, rec, cx, cy, k));
}

/** Recompute the terrain of a whole rectangle from its tiles. */
export function autoTerrainRect(map: GameMap, rec: StrokeRecorder, ax: number, ay: number, bx: number, by: number): void {
  const r = clipRect(map, ax, ay, bx, by);
  if (!r) return;
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) rec.set('collision', cellIndex(map, x, y), autoCollisionAt(map, x, y, tileTerrain));
}

// ----------------------------------------------------------------- resize

/**
 * A resized copy of the map. Existing content is shifted by (dx, dy) tiles
 * (0, 0 keeps the top-left corner fixed; positive values add space on the
 * left / top). Entities move with the content; those that no longer fit are
 * dropped. New cells are empty and walkable.
 */
export function resizeMap(map: GameMap, width: number, height: number, dx = 0, dy = 0): GameMap {
  const out = createEmptyMap(map.id, map.name, width, height, map.tileset);
  out.kind = map.kind;
  out.properties = { ...map.properties };
  out.palette = [...map.palette];
  for (let y = 0; y < map.height; y++) {
    const ny = y + dy;
    if (ny < 0 || ny >= height) continue;
    for (let x = 0; x < map.width; x++) {
      const nx = x + dx;
      if (nx < 0 || nx >= width) continue;
      const src = cellIndex(map, x, y);
      const dst = ny * width + nx;
      out.layers.ground[dst] = map.layers.ground[src]!;
      out.layers.objects[dst] = map.layers.objects[src]!;
      out.layers.foreground[dst] = map.layers.foreground[src]!;
      out.collision[dst] = map.collision[src]!;
    }
  }
  out.entities = cloneMap(map)
    .entities.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy }))
    .filter((e) => e.x >= 0 && e.y >= 0 && e.x + e.w <= width && e.y + e.h <= height);
  return out;
}

// --------------------------------------------------------------- entities

/** A fresh id like "spawn_3" that is not used on the map yet. */
export function uniqueEntityId(map: GameMap, prefix: string): string {
  const used = new Set(map.entities.map((e) => e.id));
  for (let n = 1; ; n++) {
    const id = `${prefix}_${n}`;
    if (!used.has(id)) return id;
  }
}

/** Topmost entity covering a tile (last placed wins). */
export function entityAt(map: GameMap, tx: number, ty: number): MapEntity | null {
  for (let i = map.entities.length - 1; i >= 0; i--) {
    const e = map.entities[i]!;
    if (tx >= e.x && ty >= e.y && tx < e.x + e.w && ty < e.y + e.h) return e;
  }
  return null;
}

/**
 * Why `id` cannot be used as the new id of `entity`, in plain English, or
 * null when it is fine.
 */
export function entityIdProblem(map: GameMap, entity: MapEntity, id: string): string | null {
  if (id === '') return 'The id cannot be empty.';
  if (!isValidId(id)) return 'Ids may only use lowercase letters, digits, "_" and "-" (no spaces), and must start with a letter or digit.';
  if (map.entities.some((o) => o !== entity && o.id === id)) return `The id "${id}" is already used by something else on this map. Every id must be different.`;
  return null;
}

/** Turn what was typed into a form control into a correctly typed value. */
export function coerceProp(kind: PropKind, raw: unknown, fallback: PropValue = ''): PropValue {
  if (kind === 'number') {
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : typeof fallback === 'number' ? fallback : 0;
  }
  if (kind === 'bool') {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'number') return raw !== 0;
    const s = String(raw ?? '').trim().toLowerCase();
    return s === 'true' || s === 'yes' || s === 'on' || s === '1';
  }
  return typeof raw === 'string' ? raw : raw === undefined || raw === null ? '' : String(raw);
}

/** The value of a defined field on an entity, typed, with its default. */
export function fieldValue(e: MapEntity, f: PropField): PropValue {
  const v = e.props[f.key];
  return coerceProp(f.kind, v === undefined ? f.default : v, f.default);
}

/** Default properties for a newly placed entity of a type. */
export function defaultProps(def: EntityTypeDef): Record<string, PropValue> {
  const props: Record<string, PropValue> = {};
  for (const f of def.fields) props[f.key] = coerceProp(f.kind, f.default, f.default);
  return props;
}

/** Property keys on an entity that its type definition does not describe. */
export function extraPropKeys(e: MapEntity, def: EntityTypeDef | undefined): string[] {
  const known = new Set((def?.fields ?? []).map((f) => f.key));
  return Object.keys(e.props)
    .filter((k) => !known.has(k))
    .sort();
}

/** Value types offered for free-form (extra / map) properties. */
export type LooseType = 'text' | 'number' | 'yesno';

export function looseTypeOf(v: PropValue): LooseType {
  return typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'yesno' : 'text';
}

export function coerceLoose(type: LooseType, raw: unknown): PropValue {
  return coerceProp(type === 'number' ? 'number' : type === 'yesno' ? 'bool' : 'string', raw);
}

/** Why a free-form property name cannot be used, or null when fine. */
export function propKeyProblem(existing: readonly string[], key: string): string | null {
  if (key.trim() === '') return 'Type a name for the property first.';
  if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key)) return 'Property names may only use letters, digits, "_", "." and "-", and must start with a letter.';
  if (existing.includes(key)) return `There is already a property called "${key}".`;
  return null;
}

/**
 * A copy of an entity with a fresh id, placed at (x, y) (default: one tile
 * right and down), kept inside the map. Does NOT add it to the map.
 */
export function duplicateEntity(map: GameMap, e: MapEntity, x = e.x + 1, y = e.y + 1): MapEntity {
  const copy = cloneEntity(e);
  copy.w = Math.min(copy.w, map.width);
  copy.h = Math.min(copy.h, map.height);
  copy.x = Math.max(0, Math.min(map.width - copy.w, x));
  copy.y = Math.max(0, Math.min(map.height - copy.h, y));
  const base = e.id.replace(/_\d+$/, '');
  copy.id = uniqueEntityId(map, isValidId(base) ? base : e.type);
  return copy;
}

/** Move an entity, keeping it fully inside the map. True when it moved. */
export function moveEntity(map: GameMap, e: MapEntity, x: number, y: number): boolean {
  const nx = Math.max(0, Math.min(map.width - e.w, Math.round(x)));
  const ny = Math.max(0, Math.min(map.height - e.h, Math.round(y)));
  if (nx === e.x && ny === e.y) return false;
  e.x = nx;
  e.y = ny;
  return true;
}

/** Resize an entity (at least 1 x 1, never past the map edge). True when changed. */
export function resizeEntity(map: GameMap, e: MapEntity, w: number, h: number): boolean {
  const nw = Math.max(1, Math.min(map.width - e.x, Math.round(w)));
  const nh = Math.max(1, Math.min(map.height - e.y, Math.round(h)));
  if (nw === e.w && nh === e.h) return false;
  e.w = nw;
  e.h = nh;
  return true;
}

/** Sprite id the game would draw for an entity (the editor's map markers). */
export function entitySpriteId(e: MapEntity, map?: GameMap): string | null {
  const s = (k: string, d = ''): string => {
    const v = e.props[k];
    return typeof v === 'string' && v !== '' ? v : d;
  };
  switch (e.type) {
    case 'npc': return `hum:${s('look', 'villager')}`;
    case 'chest': return e.props.big === true ? 'bigchest' : 'chest';
    case 'pickup': return specIcon(s('item', 'fragment'));
    case 'relic': return 'aetherstone';
    case 'tablet': return `tablet:${s('spell', 'flame')}`;
    case 'wayring': return 'wayring';
    case 'door': return `door:${s('lock', 'key')}`;
    case 'switch': return 'switch';
    case 'plate': return 'plate';
    case 'block': return e.props.heavy === true ? 'block_heavy' : 'block';
    case 'torch': return 'torch';
    case 'obstacle': return `obstacle:${s('kind', 'roots')}`;
    case 'turbine': return 'turbine';
    case 'conduit': return 'conduit';
    case 'mechanism': return `mech:${s('kind', 'jet')}`;
    case 'raft': return 'raft';
    case 'waystone': return 'waystone';
    case 'fishing': return 'fishing';
    case 'rest': return 'rest';
    // As in the game: a sign on bare floor gets a post, one on an object tile (plaque, statue) uses that.
    case 'sign': return map && e.props.hidden !== true && e.props.bare !== true && getTileId(map, 'objects', e.x, e.y) === null ? 'sign_post' : null;
    case 'enemy': return s('kind') === '' ? null : `en:${s('kind')}`;
    // Bosses draw themselves in the game; the editor shows the plain box.
    default: return null;
  }
}

// --------------------------------------------------------------- playtest

/** Dungeon id a map belongs to (map property "dungeon"), or ''. */
export function mapDungeon(map: GameMap): string {
  const d = map.properties.dungeon;
  return typeof d === 'string' ? d : '';
}

/**
 * A copy of the map with a temporary player start at a cell, for "playtest
 * from here". The real map is not touched.
 */
export function withTempSpawn(map: GameMap, x: number, y: number, facing = 'down'): { map: GameMap; spawnId: string } {
  const copy = cloneMap(map);
  let spawnId = 'editor_test_start';
  if (copy.entities.some((e) => e.id === spawnId)) spawnId = uniqueEntityId(copy, 'editor_test_start');
  copy.entities.push({ id: spawnId, type: 'spawn', x: Math.max(0, Math.min(map.width - 1, x)), y: Math.max(0, Math.min(map.height - 1, y)), w: 1, h: 1, props: { facing } });
  return { map: copy, spawnId };
}

// ----------------------------------------------------------- working copy

/**
 * Of the editor's maps (id -> exported text), only those that are new or
 * differ from the published version. This is all that needs to be kept in
 * browser storage or exported.
 */
export function changedMapTexts(current: ReadonlyMap<string, string>, shipped: ReadonlyMap<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, text] of current) if (shipped.get(id) !== text) out[id] = text;
  return out;
}

/**
 * Maps a playtest bundle must carry: everything that differs from the
 * published version (edited and brand-new maps), with the current map
 * replaced by `overrideText` when it has a temporary start. The game loads
 * all other maps from the published files.
 */
export function playtestMapTexts(current: ReadonlyMap<string, string>, shipped: ReadonlyMap<string, string>, currentId: string, overrideText: string | null): Record<string, string> {
  const out = changedMapTexts(current, shipped);
  if (overrideText !== null) out[currentId] = overrideText;
  return out;
}
