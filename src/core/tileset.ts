// Tile catalogue for the PLACEHOLDER tileset. Pure data: ids, names and
// default collision. The pixels are produced in src/platform/placeholderArt.ts
// and are meant to be replaced by real art later without changing these ids.

export type TileCategory = 'ground' | 'objects' | 'foreground';

export interface TileDef {
  /** Stable id stored in map files. Never rename once maps use it. */
  id: string;
  name: string;
  /** Suggested layer (the editor does not enforce it). */
  category: TileCategory;
  /** Default collision used by the editor's auto-collision. */
  solid: boolean;
  /** Animation frames (default 1). */
  frames?: number;
}

export const TILESET_ID = 'placeholder-v1';

export const TILES: readonly TileDef[] = [
  { id: 'grass', name: 'Grass', category: 'ground', solid: false },
  { id: 'grass_flowers', name: 'Grass with flowers', category: 'ground', solid: false },
  { id: 'dirt_path', name: 'Dirt path', category: 'ground', solid: false },
  { id: 'sand', name: 'Sand', category: 'ground', solid: false },
  { id: 'water', name: 'Water (solid until swimming exists)', category: 'ground', solid: true, frames: 2 },
  { id: 'stone_floor', name: 'Stone floor', category: 'ground', solid: false },
  { id: 'wood_floor', name: 'Wood floor', category: 'ground', solid: false },
  { id: 'cave_floor', name: 'Cave floor', category: 'ground', solid: false },
  { id: 'tree', name: 'Tree trunk', category: 'objects', solid: true },
  { id: 'bush', name: 'Bush', category: 'objects', solid: true },
  { id: 'rock', name: 'Rock', category: 'objects', solid: true },
  { id: 'stone_wall', name: 'Stone wall', category: 'objects', solid: true },
  { id: 'cave_wall', name: 'Cave wall', category: 'objects', solid: true },
  { id: 'fence', name: 'Fence', category: 'objects', solid: true },
  { id: 'sign', name: 'Signpost', category: 'objects', solid: true },
  { id: 'cave_entrance', name: 'Cave entrance', category: 'objects', solid: false },
  { id: 'stairs', name: 'Stairs', category: 'objects', solid: false },
  { id: 'bridge', name: 'Bridge', category: 'objects', solid: false },
  { id: 'tree_canopy', name: 'Tree canopy (drawn over player)', category: 'foreground', solid: false },
  { id: 'arch_top', name: 'Arch top (drawn over player)', category: 'foreground', solid: false },
];

export const TILE_BY_ID: ReadonlyMap<string, TileDef> = new Map(TILES.map((t) => [t.id, t]));
export const TILE_IDS: ReadonlySet<string> = new Set(TILES.map((t) => t.id));

export function tileIsSolid(id: string | null): boolean {
  return id !== null && (TILE_BY_ID.get(id)?.solid ?? false);
}
