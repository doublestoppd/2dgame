// Registers the pictures of src/core/placepics.ts: each is painted whole, once for a frame, and cut into its cells.

import { PLACE_PICS, placePic } from '../../core/placepics';
import type { GameMap } from '../../core/mapFormat';
import { Pix } from './draw';
import { DUNGEON_PLACES } from './placesdungeon';
import { TOWN_PLACES } from './placestown';
import { TILE_PAINTERS as T } from './tiles';
import { addHouseWall, buildingVariantAt } from './tiles_buildings';
import { wallPicture } from './tiles_dungeon';

/** The wall of a house behind a cell, or null where the walls beside it are none of a house. */
const house = (map: GameMap, x: number, y: number): string | null => {
  for (let d = 1; d < 8; d++) for (const i of [x - d, x + d]) {
    const ref = i < 0 || i >= map.width ? 0 : map.layers.objects[y * map.width + i]!, id = ref ? map.palette[ref - 1]! : '';
    if (/^(house_wall|window_\w+)$/.test(id)) return buildingVariantAt('house_wall', map, 'objects', x, y);
    if (/^(d\d\d|veil|cave|icecave)_wall$/.test(id)) return null;
  }
  return null;
};
const PAINT = { ...DUNGEON_PLACES, ...TOWN_PLACES };
for (const [id] of PLACE_PICS) {
  const paint = PAINT[id], { w, h, frames, cells } = placePic(id);
  if (!paint) throw new Error(`no painter for the picture of a place "${id}"`);
  const made: Pix[] = [];
  for (const { tile, x, y, wall } of cells) {
    const cell = (p: Pix, f: number): void => {
      let whole = made[f];
      if (!whole) { whole = made[f] = new Pix(w * 16, h * 16); paint(whole, f); }
      for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = whole.get(x * 16 + i, y * 16 + j); if (c != null) p.px(i, j, c); }
    };
    if (wall) { addHouseWall(tile); wallPicture(tile, frames, cell, house); }
    else T[tile] = cell;
  }
}
