// Tile-layer drawing shared by the game and the editor.

import { TILE } from '../core/config';
import { TERRAIN, type GameMap, type LayerName } from '../core/mapFormat';
import { tileImage } from './art';

export interface View {
  /** Map-space pixel at the left/top edge of the canvas. */
  originX: number;
  originY: number;
  /** Screen pixels per map pixel (1 in game; integer or 0.5 in the editor). */
  scale: number;
  width: number;
  height: number;
}

function range(map: GameMap, view: View): [number, number, number, number] {
  return [
    Math.max(0, Math.floor(view.originX / TILE)),
    Math.max(0, Math.floor(view.originY / TILE)),
    Math.min(map.width - 1, Math.floor((view.originX + view.width / view.scale) / TILE)),
    Math.min(map.height - 1, Math.floor((view.originY + view.height / view.scale) / TILE)),
  ];
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, frame: number, dx: number, dy: number, size: number): void {
  const t = tileImage(id);
  if (t) ctx.drawImage(t.image, (frame % t.frames) * TILE, 0, TILE, TILE, dx, dy, size, size);
  else {
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(dx, dy, size, size);
  }
}

/** Draw one tile layer, only the cells that are on screen. */
export function drawLayer(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, view: View, time: number): void {
  const size = TILE * view.scale;
  const cells = map.layers[layer];
  const [x0, y0, x1, y1] = range(map, view);
  const frame = Math.floor(time * 2);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ref = cells[ty * map.width + tx];
      if (!ref) continue;
      drawTile(ctx, map.palette[ref - 1] ?? '', frame, Math.round((tx * TILE - view.originX) * view.scale), Math.round((ty * TILE - view.originY) * view.scale), size);
    }
  }
}

const TERRAIN_COLORS = ['', 'rgba(255,40,60,0.45)', 'rgba(40,90,255,0.45)', 'rgba(90,200,255,0.35)', 'rgba(0,0,0,0.6)', 'rgba(255,140,0,0.55)', 'rgba(150,60,200,0.5)', 'rgba(0,220,220,0.5)', 'rgba(255,255,255,0.45)'];

/** Editor / debug overlay: one colour per terrain kind. */
export function drawCollisionOverlay(ctx: CanvasRenderingContext2D, map: GameMap, view: View): void {
  const size = TILE * view.scale;
  const [x0, y0, x1, y1] = range(map, view);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const k = map.collision[ty * map.width + tx]!;
      if (k === TERRAIN.floor) continue;
      ctx.fillStyle = TERRAIN_COLORS[k] ?? 'rgba(255,0,255,0.5)';
      ctx.fillRect(Math.round((tx * TILE - view.originX) * view.scale), Math.round((ty * TILE - view.originY) * view.scale), size, size);
    }
  }
}
