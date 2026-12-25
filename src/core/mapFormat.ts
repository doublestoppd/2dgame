// Versioned, portable map schema plus the ONE loader/validator/serializer
// shared by the game runtime and the editor. No browser APIs in here.
//
// Map file layout (schemaVersion 1):
//   palette   : list of stable tile ids used by this map
//   layers    : ground / objects / foreground, row-major arrays of
//               palette references (0 = empty, n = palette[n - 1])
//   collision : row-major array of terrain kinds (0 floor, 1 solid, 2 deep
//               water ... see TERRAIN)
//   entities  : placed things (spawns, transitions, signs ...) in TILE coords

import { ENTITY_TYPE_BY_ID } from './entityTypes';
import { TERRAIN, TERRAIN_MAX } from './terrain';
import { TILE_IDS } from './tileset';

export const MAP_SCHEMA_VERSION = 2;
export const SUPPORTED_TILE_SIZE = 16;
export const MAX_MAP_DIMENSION = 1024;

export const LAYER_NAMES = ['ground', 'objects', 'foreground'] as const;
export type LayerName = (typeof LAYER_NAMES)[number];

export const MAP_KINDS = ['overworld', 'interior', 'dungeon', 'test'] as const;
export type MapKind = (typeof MAP_KINDS)[number];

export { TERRAIN, TERRAIN_MAX, TERRAIN_NAMES } from './terrain';
export const COLLISION_NONE = 0;
export const COLLISION_SOLID = 1;

export type PropValue = string | number | boolean;

export interface MapEntity {
  /** Stable id, unique within the map. Transitions refer to spawn ids. */
  id: string;
  type: string;
  /** Tile coordinates of the top-left cell. */
  x: number;
  y: number;
  /** Size in tiles (default 1 x 1). */
  w: number;
  h: number;
  props: Record<string, PropValue>;
}

export interface GameMap {
  schemaVersion: number;
  /** Stable id; also the file name (maps/<id>.json). */
  id: string;
  name: string;
  kind: MapKind;
  width: number;
  height: number;
  tileSize: number;
  tileset: string;
  properties: Record<string, PropValue>;
  palette: string[];
  layers: Record<LayerName, number[]>;
  collision: number[];
  entities: MapEntity[];
}

export interface WorldManifest {
  schemaVersion: number;
  startMap: string;
  startSpawn: string;
  maps: string[];
}

export type IssueSeverity = 'error' | 'warning';

export interface MapIssue {
  severity: IssueSeverity;
  code: string;
  message: string;
  entityId?: string;
}

const ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length <= 64 && ID_PATTERN.test(id);
}

// ---------------------------------------------------------------- helpers

export function createEmptyMap(id: string, name: string, width: number, height: number, tileset: string): GameMap {
  const size = width * height;
  return {
    schemaVersion: MAP_SCHEMA_VERSION,
    id,
    name,
    kind: 'test',
    width,
    height,
    tileSize: SUPPORTED_TILE_SIZE,
    tileset,
    properties: {},
    palette: [],
    layers: {
      ground: new Array<number>(size).fill(0),
      objects: new Array<number>(size).fill(0),
      foreground: new Array<number>(size).fill(0),
    },
    collision: new Array<number>(size).fill(COLLISION_NONE),
    entities: [],
  };
}

export function inBounds(map: GameMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function cellIndex(map: GameMap, x: number, y: number): number {
  return y * map.width + x;
}

/** Tile id at a cell, or null when empty / out of bounds. */
export function getTileId(map: GameMap, layer: LayerName, x: number, y: number): string | null {
  if (!inBounds(map, x, y)) return null;
  const ref = map.layers[layer][cellIndex(map, x, y)];
  return ref ? (map.palette[ref - 1] ?? null) : null;
}

/** Palette reference for a tile id, adding it to the palette when missing. */
export function paletteRef(map: GameMap, tileId: string): number {
  let i = map.palette.indexOf(tileId);
  if (i < 0) {
    map.palette.push(tileId);
    i = map.palette.length - 1;
  }
  return i + 1;
}

export function setTile(map: GameMap, layer: LayerName, x: number, y: number, tileId: string | null): void {
  if (!inBounds(map, x, y)) return;
  map.layers[layer][cellIndex(map, x, y)] = tileId === null ? 0 : paletteRef(map, tileId);
}

/** Terrain kind at a cell; everything outside the map is solid. */
export function terrainAt(map: GameMap, x: number, y: number): number {
  if (!inBounds(map, x, y)) return COLLISION_SOLID;
  return map.collision[cellIndex(map, x, y)]!;
}

/** True for wall-like cells (terrain kind "solid" or outside the map). */
export function isSolidAt(map: GameMap, x: number, y: number): boolean {
  return terrainAt(map, x, y) === COLLISION_SOLID;
}

export function setSolid(map: GameMap, x: number, y: number, solid: boolean): void {
  if (!inBounds(map, x, y)) return;
  map.collision[cellIndex(map, x, y)] = solid ? COLLISION_SOLID : COLLISION_NONE;
}

/**
 * Default collision for a cell from its tiles: the objects tile decides when
 * there is one (so a bridge over water is walkable and a tree on grass is
 * solid); otherwise the ground tile decides. Foreground never collides.
 */
export function autoCollisionAt(map: GameMap, x: number, y: number, tileTerrain: (id: string | null) => number): number {
  const obj = getTileId(map, 'objects', x, y);
  return tileTerrain(obj ?? getTileId(map, 'ground', x, y));
}

export function cloneMap(map: GameMap): GameMap {
  return {
    ...map,
    properties: { ...map.properties },
    palette: [...map.palette],
    layers: {
      ground: [...map.layers.ground],
      objects: [...map.layers.objects],
      foreground: [...map.layers.foreground],
    },
    collision: [...map.collision],
    entities: map.entities.map(cloneEntity),
  };
}

export function cloneEntity(e: MapEntity): MapEntity {
  return { ...e, props: { ...e.props } };
}

// ---------------------------------------------------------------- parsing

export interface ParseResult {
  map: GameMap | null;
  issues: MapIssue[];
}

function err(code: string, message: string, entityId?: string): MapIssue {
  return entityId === undefined ? { severity: 'error', code, message } : { severity: 'error', code, message, entityId };
}

function warn(code: string, message: string, entityId?: string): MapIssue {
  return entityId === undefined
    ? { severity: 'warning', code, message }
    : { severity: 'warning', code, message, entityId };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v);
}

function readProps(raw: unknown, where: string, issues: MapIssue[]): Record<string, PropValue> {
  const out: Record<string, PropValue> = {};
  if (raw === undefined) return out;
  if (!isRecord(raw)) {
    issues.push(err('bad_props', `${where}: properties must be an object.`));
    return out;
  }
  for (const key of Object.keys(raw).sort()) {
    const v = raw[key];
    if (typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[key] = v;
    else issues.push(err('bad_prop_value', `${where}: property "${key}" must be a string, number or boolean.`));
  }
  return out;
}

function readIntArray(raw: unknown, expected: number, where: string, issues: MapIssue[]): number[] | null {
  if (!Array.isArray(raw)) {
    issues.push(err('bad_layer', `${where} must be an array.`));
    return null;
  }
  if (raw.length !== expected) {
    issues.push(err('bad_layer_size', `${where} has ${raw.length} cells, expected ${expected} (width x height).`));
    return null;
  }
  for (let i = 0; i < raw.length; i++) {
    const v: unknown = raw[i];
    if (!isInt(v) || v < 0) {
      issues.push(err('bad_cell', `${where}[${i}] must be a non-negative integer.`));
      return null;
    }
  }
  return raw as number[];
}

/**
 * Upgrade older schema versions to the current one. There is only version 1
 * today; future versions add a step here so old exported maps keep loading.
 */
function migrate(raw: Record<string, unknown>, issues: MapIssue[]): Record<string, unknown> | null {
  const v = raw.schemaVersion;
  if (!isInt(v)) {
    issues.push(err('bad_version', 'schemaVersion is missing or not an integer.'));
    return null;
  }
  if (v > MAP_SCHEMA_VERSION) {
    issues.push(err('future_version', `Map uses schemaVersion ${v}; this build understands up to ${MAP_SCHEMA_VERSION}.`));
    return null;
  }
  if (v < 1) {
    issues.push(err('bad_version', `Unknown schemaVersion ${v}.`));
    return null;
  }
  // v1 -> v2: the collision layer became a terrain-kind layer. 0 and 1 keep
  // their meaning, so only the version number changes.
  return v === 1 ? { ...raw, schemaVersion: 2 } : raw;
}

/**
 * Structural parse of untrusted data (object or JSON text) into a GameMap.
 * Returns map: null when the data cannot be used at all. A returned map is
 * structurally sound; run validateMap for content-level checks.
 */
export function parseMap(input: unknown): ParseResult {
  const issues: MapIssue[] = [];
  let data: unknown = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch (e) {
      return { map: null, issues: [err('bad_json', `Not valid JSON: ${(e as Error).message}`)] };
    }
  }
  if (!isRecord(data)) return { map: null, issues: [err('bad_root', 'Map file must be a JSON object.')] };
  const raw = migrate(data, issues);
  if (!raw) return { map: null, issues };

  if (!isValidId(raw.id)) issues.push(err('bad_id', 'Map id must be lowercase letters, digits, "_" or "-".'));
  if (typeof raw.name !== 'string') issues.push(err('bad_name', 'Map name must be a string.'));
  const kind = raw.kind === undefined ? 'test' : raw.kind;
  if (!MAP_KINDS.includes(kind as MapKind)) issues.push(err('bad_kind', `Map kind must be one of ${MAP_KINDS.join(', ')}.`));
  const { width, height } = raw;
  const dimsOk =
    isInt(width) && isInt(height) && width >= 1 && height >= 1 && width <= MAX_MAP_DIMENSION && height <= MAX_MAP_DIMENSION;
  if (!dimsOk) issues.push(err('bad_size', `width and height must be integers from 1 to ${MAX_MAP_DIMENSION}.`));
  if (raw.tileSize !== SUPPORTED_TILE_SIZE) issues.push(err('bad_tile_size', `tileSize must be ${SUPPORTED_TILE_SIZE}.`));
  if (typeof raw.tileset !== 'string') issues.push(err('bad_tileset', 'tileset must be a string.'));
  if (!Array.isArray(raw.palette) || !raw.palette.every((p) => typeof p === 'string')) {
    issues.push(err('bad_palette', 'palette must be an array of tile id strings.'));
  }
  if (issues.length > 0 || !dimsOk) return { map: null, issues };

  const size = (width as number) * (height as number);
  const palette = raw.palette as string[];
  const rawLayers = isRecord(raw.layers) ? raw.layers : {};
  if (!isRecord(raw.layers)) issues.push(err('bad_layers', 'layers must be an object.'));
  const layers = {} as Record<LayerName, number[]>;
  for (const name of LAYER_NAMES) {
    const arr = readIntArray(rawLayers[name], size, `layers.${name}`, issues);
    if (arr) {
      const bad = arr.findIndex((v) => v > palette.length);
      if (bad >= 0) issues.push(err('bad_palette_ref', `layers.${name}[${bad}] refers to palette entry ${arr[bad]}, which does not exist.`));
      layers[name] = [...arr];
    }
  }
  const collision = readIntArray(raw.collision, size, 'collision', issues);
  if (collision) {
    const bad = collision.findIndex((v) => v > TERRAIN_MAX);
    if (bad >= 0) issues.push(err('bad_collision', `collision[${bad}] must be a terrain kind from 0 to ${TERRAIN_MAX}.`));
  }

  const entities: MapEntity[] = [];
  if (!Array.isArray(raw.entities)) {
    issues.push(err('bad_entities', 'entities must be an array.'));
  } else {
    raw.entities.forEach((e: unknown, i: number) => {
      const where = `entities[${i}]`;
      if (!isRecord(e)) {
        issues.push(err('bad_entity', `${where} must be an object.`));
        return;
      }
      const w = e.w === undefined ? 1 : e.w;
      const h = e.h === undefined ? 1 : e.h;
      if (!isValidId(e.id)) issues.push(err('bad_entity_id', `${where}: id must be lowercase letters, digits, "_" or "-".`));
      else if (typeof e.type !== 'string' || e.type === '') issues.push(err('bad_entity_type', `${where}: type must be a string.`, e.id));
      else if (!isInt(e.x) || !isInt(e.y)) issues.push(err('bad_entity_pos', `${where}: x and y must be integers (tile coordinates).`, e.id));
      else if (!isInt(w) || !isInt(h) || w < 1 || h < 1) issues.push(err('bad_entity_size', `${where}: w and h must be integers >= 1.`, e.id));
      else entities.push({ id: e.id, type: e.type, x: e.x, y: e.y, w, h, props: readProps(e.props, where, issues) });
    });
  }
  const properties = readProps(raw.properties, 'map', issues);

  if (issues.some((i) => i.severity === 'error') || !collision) return { map: null, issues };
  return {
    map: {
      schemaVersion: MAP_SCHEMA_VERSION,
      id: raw.id as string,
      name: raw.name as string,
      kind: kind as MapKind,
      width: width as number,
      height: height as number,
      tileSize: SUPPORTED_TILE_SIZE,
      tileset: raw.tileset as string,
      properties,
      palette: [...palette],
      layers,
      collision: [...collision],
      entities,
    },
    issues,
  };
}

// ------------------------------------------------------------- validation

export interface ValidateOptions {
  /** Known tile ids; defaults to the built-in tileset. */
  tileIds?: ReadonlySet<string>;
  /**
   * All maps of the world, keyed by id, to verify transition targets.
   * Without it, transition targets on other maps cannot be checked.
   */
  world?: ReadonlyMap<string, GameMap>;
}

export function entityContains(e: MapEntity, tx: number, ty: number): boolean {
  return tx >= e.x && ty >= e.y && tx < e.x + e.w && ty < e.y + e.h;
}

/** Content-level validation of a structurally sound map. */
export function validateMap(map: GameMap, options: ValidateOptions = {}): MapIssue[] {
  const issues: MapIssue[] = [];
  const tileIds = options.tileIds ?? TILE_IDS;

  // Unknown tiles (only those actually used on a layer are errors).
  const used = new Set<number>();
  for (const name of LAYER_NAMES) for (const ref of map.layers[name]) if (ref) used.add(ref);
  map.palette.forEach((id, i) => {
    if (used.has(i + 1) && !tileIds.has(id)) issues.push(err('unknown_tile', `Tile "${id}" is used but is not in tileset "${map.tileset}".`));
  });
  if (new Set(map.palette).size !== map.palette.length) issues.push(warn('duplicate_palette', 'palette contains duplicate tile ids.'));

  // Entities.
  const seen = new Set<string>();
  const spawns = map.entities.filter((e) => e.type === 'spawn');
  const transitions = map.entities.filter((e) => e.type === 'transition');
  for (const e of map.entities) {
    if (seen.has(e.id)) issues.push(err('duplicate_id', `Duplicate entity id "${e.id}".`, e.id));
    seen.add(e.id);
    if (e.x < 0 || e.y < 0 || e.x + e.w > map.width || e.y + e.h > map.height) {
      issues.push(err('out_of_bounds', `Entity "${e.id}" is outside the map.`, e.id));
      continue;
    }
    const def = ENTITY_TYPE_BY_ID.get(e.type);
    if (!def) {
      issues.push(warn('unknown_entity_type', `Entity "${e.id}" has unknown type "${e.type}" and will be ignored by the game.`, e.id));
      continue;
    }
    for (const f of def.fields) {
      const v = e.props[f.key];
      if (f.required && (typeof v !== 'string' || v === '')) {
        issues.push(err('missing_prop', `${def.label} "${e.id}" needs a value for "${f.label}".`, e.id));
      }
      if (f.kind === 'facing' && v !== undefined && !['up', 'down', 'left', 'right'].includes(String(v))) {
        issues.push(err('bad_facing', `Entity "${e.id}": facing must be up, down, left or right.`, e.id));
      }
    }
    if (e.type === 'spawn') {
      if (terrainAt(map, e.x, e.y) !== TERRAIN.floor && terrainAt(map, e.x, e.y) !== TERRAIN.shallow && terrainAt(map, e.x, e.y) !== TERRAIN.ice) {
        issues.push(err('spawn_in_solid', `Spawn "${e.id}" is not on walkable ground.`, e.id));
      }
      if (transitions.some((t) => entityContains(t, e.x, e.y))) {
        issues.push(warn('spawn_in_transition', `Spawn "${e.id}" sits inside a transition; the player must step out and back in to use it.`, e.id));
      }
    }
    if (e.type === 'transition') {
      let walkable = false;
      for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) if (!isSolidAt(map, x, y)) walkable = true;
      if (!walkable) issues.push(warn('transition_unreachable', `Transition "${e.id}" only covers solid cells, so the player can never enter it.`, e.id));
      const targetMap = e.props.targetMap;
      const targetSpawn = e.props.targetSpawn;
      if (typeof targetMap === 'string' && targetMap !== '' && typeof targetSpawn === 'string' && targetSpawn !== '') {
        const target = targetMap === map.id ? map : options.world?.get(targetMap);
        if (!target) {
          if (options.world) issues.push(err('missing_target_map', `Transition "${e.id}" targets map "${targetMap}", which does not exist.`, e.id));
          else issues.push(warn('unchecked_target', `Transition "${e.id}" targets map "${targetMap}", which could not be checked here.`, e.id));
        } else if (!target.entities.some((s) => s.type === 'spawn' && s.id === targetSpawn)) {
          issues.push(err('missing_target_spawn', `Transition "${e.id}" targets spawn "${targetSpawn}", which does not exist on map "${targetMap}".`, e.id));
        }
      }
    }
  }
  if (spawns.length === 0) issues.push(warn('no_spawn', 'Map has no player spawn, so nothing can lead here.'));
  return issues;
}

/** Validate a whole world: every map, plus the manifest's start location. */
export function validateWorld(manifest: WorldManifest, maps: ReadonlyMap<string, GameMap>): MapIssue[] {
  const issues: MapIssue[] = [];
  const start = maps.get(manifest.startMap);
  if (!start) issues.push(err('missing_start_map', `Start map "${manifest.startMap}" does not exist.`));
  else if (!start.entities.some((e) => e.type === 'spawn' && e.id === manifest.startSpawn)) {
    issues.push(err('missing_start_spawn', `Start spawn "${manifest.startSpawn}" does not exist on map "${manifest.startMap}".`));
  }
  for (const [id, map] of maps) {
    if (id !== map.id) issues.push(err('id_mismatch', `Map stored as "${id}" has id "${map.id}".`));
    for (const issue of validateMap(map, { world: maps })) issues.push({ ...issue, message: `[${map.id}] ${issue.message}` });
  }
  return issues;
}

// ---------------------------------------------------------- serialization

function rows(cells: number[], width: number, indent: string): string {
  const lines: string[] = [];
  for (let i = 0; i < cells.length; i += width) lines.push(indent + cells.slice(i, i + width).join(','));
  return `[\n${lines.join(',\n')}\n${indent.slice(2)}]`;
}

function sortedProps(props: Record<string, PropValue>): Record<string, PropValue> {
  const out: Record<string, PropValue> = {};
  for (const k of Object.keys(props).sort()) out[k] = props[k]!;
  return out;
}

/**
 * Deterministic JSON text for a map: fixed key order and one map row per
 * line, so exported files diff cleanly in version control.
 */
export function serializeMap(map: GameMap): string {
  const s = JSON.stringify;
  const entities = map.entities.map(
    (e) => `    ${s({ id: e.id, type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, props: sortedProps(e.props) })}`,
  );
  return [
    '{',
    `  "schemaVersion": ${MAP_SCHEMA_VERSION},`,
    `  "id": ${s(map.id)},`,
    `  "name": ${s(map.name)},`,
    `  "kind": ${s(map.kind)},`,
    `  "width": ${map.width},`,
    `  "height": ${map.height},`,
    `  "tileSize": ${map.tileSize},`,
    `  "tileset": ${s(map.tileset)},`,
    `  "properties": ${s(sortedProps(map.properties))},`,
    `  "palette": ${s(map.palette)},`,
    '  "layers": {',
    `    "ground": ${rows(map.layers.ground, map.width, '      ')},`,
    `    "objects": ${rows(map.layers.objects, map.width, '      ')},`,
    `    "foreground": ${rows(map.layers.foreground, map.width, '      ')}`,
    '  },',
    `  "collision": ${rows(map.collision, map.width, '    ')},`,
    `  "entities": [${entities.length ? `\n${entities.join(',\n')}\n  ` : ''}]`,
    '}',
    '',
  ].join('\n');
}

export function parseManifest(input: unknown): WorldManifest | null {
  if (!isRecord(input)) return null;
  const { startMap, startSpawn, maps } = input;
  if (!isValidId(startMap) || !isValidId(startSpawn) || !Array.isArray(maps) || !maps.every(isValidId)) return null;
  return { schemaVersion: 1, startMap, startSpawn, maps: [...(maps as string[])] };
}
