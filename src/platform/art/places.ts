// Registers the pictures of src/core/placepics.ts: each is painted whole, once for a frame, and cut into its cells.

import { PLACE_PICS, placePic } from '../../core/placepics';
import { Pix } from './draw';
import { DUNGEON_PLACES } from './placesdungeon';
import { TOWN_PLACES } from './placestown';
import { TILE_PAINTERS as T } from './tiles';
import { wallPicture } from './tiles_dungeon';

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
    if (wall) wallPicture(tile, frames, cell);
    else T[tile] = cell;
  }
}
