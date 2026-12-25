// Pure map-editing operations used by the editor UI.

import { autoCollisionAt, cellIndex, cloneMap, createEmptyMap, inBounds, paletteRef, type GameMap, type LayerName, type MapEntity } from '../core/mapFormat';
import { tileIsSolid } from '../core/tileset';
import type { StrokeRecorder } from './history';

/** Paint (or erase with tileId null) one cell, optionally updating collision. */
export function paintCell(map: GameMap, rec: StrokeRecorder, layer: LayerName, x: number, y: number, tileId: string | null, autoCollision: boolean): void {
  if (!inBounds(map, x, y)) return;
  const i = cellIndex(map, x, y);
  rec.set(layer, i, tileId === null ? 0 : paletteRef(map, tileId));
  if (autoCollision && layer !== 'foreground') rec.set('collision', i, autoCollisionAt(map, x, y, tileIsSolid));
}

/** Flood fill the 4-connected area that shares the clicked cell's tile. */
export function floodFill(map: GameMap, rec: StrokeRecorder, layer: LayerName, x: number, y: number, tileId: string | null, autoCollision: boolean): void {
  if (!inBounds(map, x, y)) return;
  const cells = map.layers[layer];
  const from = cells[cellIndex(map, x, y)]!;
  const to = tileId === null ? 0 : paletteRef(map, tileId);
  if (from === to) return;
  const stack: [number, number][] = [[x, y]];
  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!;
    if (!inBounds(map, cx, cy) || cells[cellIndex(map, cx, cy)] !== from) continue;
    paintCell(map, rec, layer, cx, cy, tileId, autoCollision);
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
}

/**
 * A resized copy of the map (anchored at the top-left). Entities that no
 * longer fit are dropped; new cells are empty and walkable.
 */
export function resizeMap(map: GameMap, width: number, height: number): GameMap {
  const out = createEmptyMap(map.id, map.name, width, height, map.tileset);
  out.kind = map.kind;
  out.properties = { ...map.properties };
  out.palette = [...map.palette];
  for (let y = 0; y < Math.min(height, map.height); y++) {
    for (let x = 0; x < Math.min(width, map.width); x++) {
      const src = cellIndex(map, x, y);
      const dst = y * width + x;
      out.layers.ground[dst] = map.layers.ground[src]!;
      out.layers.objects[dst] = map.layers.objects[src]!;
      out.layers.foreground[dst] = map.layers.foreground[src]!;
      out.collision[dst] = map.collision[src]!;
    }
  }
  out.entities = cloneMap(map).entities.filter((e) => e.x + e.w <= width && e.y + e.h <= height);
  return out;
}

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
