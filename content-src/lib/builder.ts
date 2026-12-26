// Helpers for AUTHORING maps in code. The scripts in content-src/maps/ use
// these to paint deterministic, hand-designed maps, which are then written
// to public/maps/*.json - ordinary map files the editor can open and change.
//
// NOTE: `npm run build:maps` regenerates every map from these sources and
// overwrites public/maps. Maps you have changed in the editor and exported
// into public/maps should be listed in content-src/keep.json so the build
// leaves them alone.

import { autoCollisionAt, cellIndex, createEmptyMap, inBounds, setTile, validateMap, type GameMap, type LayerName, type MapKind, type PropValue } from '../../src/core/mapFormat';
import { TILE_IDS, TILESET_ID, tileTerrain } from '../../src/core/tileset';

export type Props = Record<string, PropValue>;

export function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 362437) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class MapBuilder {
  map: GameMap;
  private counters = new Map<string, number>();
  private manual = new Map<number, number>();

  constructor(id: string, name: string, width: number, height: number, kind: MapKind = 'overworld') {
    this.map = createEmptyMap(id, name, width, height, TILESET_ID);
    this.map.kind = kind;
  }

  prop(key: string, value: PropValue): this {
    this.map.properties[key] = value;
    return this;
  }

  set(layer: LayerName, x: number, y: number, tile: string | null): this {
    if (tile !== null && !TILE_IDS.has(tile)) throw new Error(`[${this.map.id}] unknown tile "${tile}"`);
    setTile(this.map, layer, x, y, tile);
    return this;
  }

  get(layer: LayerName, x: number, y: number): string | null {
    if (!inBounds(this.map, x, y)) return null;
    const ref = this.map.layers[layer][cellIndex(this.map, x, y)];
    return ref ? (this.map.palette[ref - 1] ?? null) : null;
  }

  fill(layer: LayerName, x0: number, y0: number, x1: number, y1: number, tile: string | null): this {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(layer, x, y, tile);
    return this;
  }

  /** Force the terrain kind of a cell, overriding the tile default. */
  terrain(x: number, y: number, kind: number): this {
    if (inBounds(this.map, x, y)) this.manual.set(cellIndex(this.map, x, y), kind);
    return this;
  }

  /** A fresh entity id such as "enemy_4". */
  uid(prefix: string): string {
    const n = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, n);
    return `${prefix}_${n}`;
  }

  ent(type: string, x: number, y: number, props: Props = {}, id = '', w = 1, h = 1): string {
    const eid = id || this.uid(type);
    this.map.entities.push({ id: eid, type, x, y, w, h, props: { ...props } });
    return eid;
  }

  /** Twin marks cut into the floor on the two sides of a gap that Blink crosses: [near x, near y, far x, far y]. */
  gaps(list: readonly (readonly [number, number, number, number])[]): this {
    for (const [x, y, fx, fy] of list) {
      this.ent('mark', x, y, { sprite: 'blink:mark' });
      this.ent('mark', fx, fy, { sprite: 'blink:mark', far: true });
    }
    return this;
  }

  /** Finish: derive terrain from tiles, apply manual overrides, validate. */
  done(onError?: (message: string) => void): GameMap {
    const m = this.map;
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const i = cellIndex(m, x, y);
        m.collision[i] = this.manual.get(i) ?? autoCollisionAt(m, x, y, tileTerrain);
      }
    }
    const errors = validateMap(m).filter((i) => i.severity === 'error' && i.code !== 'unchecked_target');
    if (onError) errors.forEach((e) => onError(e.message));
    else if (errors.length > 0) throw new Error(`[${m.id}] invalid map:\n${errors.map((e) => `  - ${e.message}`).join('\n')}`);
    return m;
  }
}
