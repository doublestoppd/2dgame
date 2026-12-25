// Canvas 2D drawing shared by the game and the editor.

import { TILE } from '../core/config';
import { LAYER_NAMES, type GameMap, type LayerName } from '../core/mapFormat';
import type { Atlas } from './placeholderArt';

export interface View {
  /** Map-space pixel at the left/top edge of the canvas. */
  originX: number;
  originY: number;
  /** Screen pixels per map pixel (1 in game; integer or 0.5 in the editor). */
  scale: number;
  width: number;
  height: number;
}

/** Draw one tile layer, only the cells that are on screen. */
export function drawLayer(ctx: CanvasRenderingContext2D, atlas: Atlas, map: GameMap, layer: LayerName, view: View, time: number): void {
  const size = TILE * view.scale;
  const cells = map.layers[layer];
  const x0 = Math.max(0, Math.floor(view.originX / TILE));
  const y0 = Math.max(0, Math.floor(view.originY / TILE));
  const x1 = Math.min(map.width - 1, Math.floor((view.originX + view.width / view.scale) / TILE));
  const y1 = Math.min(map.height - 1, Math.floor((view.originY + view.height / view.scale) / TILE));
  const frame = Math.floor(time * 2);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ref = cells[ty * map.width + tx];
      if (!ref) continue;
      const dx = Math.round((tx * TILE - view.originX) * view.scale);
      const dy = Math.round((ty * TILE - view.originY) * view.scale);
      const src = atlas.tile(map.palette[ref - 1] ?? '', frame);
      if (src) ctx.drawImage(atlas.image, src.sx, src.sy, TILE, TILE, dx, dy, size, size);
      else {
        ctx.fillStyle = '#ff00ff';
        ctx.fillRect(dx, dy, size, size);
      }
    }
  }
}

export function drawCollisionOverlay(ctx: CanvasRenderingContext2D, map: GameMap, view: View): void {
  const size = TILE * view.scale;
  ctx.fillStyle = 'rgba(255, 40, 60, 0.4)';
  const x0 = Math.max(0, Math.floor(view.originX / TILE));
  const y0 = Math.max(0, Math.floor(view.originY / TILE));
  const x1 = Math.min(map.width - 1, Math.floor((view.originX + view.width / view.scale) / TILE));
  const y1 = Math.min(map.height - 1, Math.floor((view.originY + view.height / view.scale) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!map.collision[ty * map.width + tx]) continue;
      ctx.fillRect(Math.round((tx * TILE - view.originX) * view.scale), Math.round((ty * TILE - view.originY) * view.scale), size, size);
    }
  }
}

export { LAYER_NAMES };
