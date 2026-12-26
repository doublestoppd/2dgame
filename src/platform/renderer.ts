// Tile-layer drawing shared by the game and the editor.

import { TILE } from '../core/config';
import { TERRAIN, type GameMap, type LayerName } from '../core/mapFormat';
import { tileImage } from './art';
import { CLIFF_E, CLIFF_N, CLIFF_S, CLIFF_TOP, CLIFF_W, E, JOINED, N, NE, NW, S, SE, SW, W, blobShade, blockShade, cliffLip, creeps, edgeImage, tidyMask, tileInfo, variantAt, variantImage, type Family } from './art/autotile';
import { hash } from './art/draw';
import { dungeonVariant } from './art/tiles_dungeon';
import { buildingVariantAt } from './art/tiles_buildings';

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

// Scratch space for the edge blender: border mask per family index, and the families touched for one cell.
const edgeMask = new Uint8Array(256);
const edgeList: Family[] = [];
// Reused for every cell so the variant lookup allocates nothing per frame.
const cellAt = { map: null as unknown as GameMap, layer: 'ground' as LayerName, x: 0, y: 0 };
const NEIGHBOURS = [[0, -1, N], [1, 0, E], [0, 1, S], [-1, 0, W], [1, -1, NE], [1, 1, SE], [-1, 1, SW], [-1, -1, NW]] as const;

function blit(ctx: CanvasRenderingContext2D, image: CanvasImageSource, frame: number, dx: number, dy: number, size: number): void {
  ctx.drawImage(image, frame * TILE, 0, TILE, TILE, dx, dy, size, size);
}

const LEDGE = /^ledge_[swe]$/;
/** Ground a low step is cut from, where it is not turf. */
const STEP_OF: Record<string, string> = { snow: '_snow', snow_path: '_snow', ice: '_snow', highland: '_rock', cobble: '_rock', ash: '_ash', obsidian: '_ash', d08_floor: '_marble' };
/** Draw one tile layer, only the cells that are on screen. */
export function drawLayer(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, view: View, time: number): void {
  const size = TILE * view.scale;
  const cells = map.layers[layer];
  const pal = map.palette;
  const mw = map.width, mh = map.height;
  const [x0, y0, x1, y1] = range(map, view);
  const frame = Math.floor(time * 2);
  // four-frame tiles (water, lava, shore foam) run a little faster so their loop stays about 1.3 s
  const frame4 = Math.floor(time * 3);
  const sx = (tx: number): number => Math.round((tx * TILE - view.originX) * view.scale);
  const sy = (ty: number): number => Math.round((ty * TILE - view.originY) * view.scale);
  const objects = map.layers.objects, fore = map.layers.foreground;
  // zoomed far out (editor overview) the edge pieces and shade are sub-pixel: skip them
  const fine = view.scale >= 1;
  const idAt = (arr: number[], tx: number, ty: number): string | null => {
    if (tx < 0 || ty < 0 || tx >= mw || ty >= mh) return null;
    const r = arr[ty * mw + tx];
    return r ? (pal[r - 1] ?? null) : null;
  };
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ref = cells[ty * mw + tx];
      if (!ref) continue;
      let id = pal[ref - 1] ?? '';
      // a low step looks like the ground it is cut from
      if (layer === 'objects' && LEDGE.test(id)) id += STEP_OF[idAt(map.layers.ground, tx, ty) ?? ''] ?? '';
      const dx = sx(tx), dy = sy(ty);
      // neighbour-aware sets (dungeon walls and floors, buildings) pick their own sprite
      cellAt.map = map; cellAt.layer = layer; cellAt.x = tx; cellAt.y = ty;
      const sprite = buildingVariantAt(dungeonVariant(id, cellAt), map, layer, tx, ty);
      const info = tileInfo(id);
      if (sprite !== id) drawTile(ctx, sprite, frame, dx, dy, size);
      else {
        // terrain and nature: a position hash picks one of the tile's looks; trees and cliffs also join up with their neighbours
        let v = info.canopy ? variantAt(info, tx, ty + 1) : variantAt(info, tx, ty);
        if (layer === 'objects') {
          if (info.top && ty > 0) {
            const above = idAt(fore, tx, ty - 1);
            if (above === info.top || (above === null && info.auto && autoTopFits(idAt(objects, tx, ty - 1)))) v |= JOINED;
          } else if (info.cliff) {
            // The lowest cell of a cliff is its face; whatever lies behind that is the flat top.
            const cliffAt = (x: number, y: number): boolean => y >= mh || x < 0 || x >= mw || isCliff(idAt(objects, x, y));
            const flat = (x: number, y: number): boolean => cliffAt(x, y) && cliffAt(x, y + 1);
            const joins = flat(tx, ty) ? flat : cliffAt;
            if (joins === flat) v |= CLIFF_TOP;
            if (cliffAt(tx, ty - 1)) v |= CLIFF_N;
            if (joins(tx - 1, ty)) v |= CLIFF_W;
            if (joins(tx + 1, ty)) v |= CLIFF_E;
            if (joins(tx, ty + 1)) v |= CLIFF_S;
          }
        }
        const img = v ? variantImage(id, v) : null;
        if (img) blit(ctx, img.image, (img.frames > 2 ? frame4 : frame) % img.frames, dx, dy, size);
        else {
          const t = tileImage(id);
          if (t) blit(ctx, t.image, (t.frames > 2 ? frame4 : frame) % t.frames, dx, dy, size);
          else drawTile(ctx, id, frame, dx, dy, size);
        }
        if (info.cliff && !(v & CLIFF_N)) {
          // the ground on top of the cliff hangs over its upper edge
          const up = idAt(map.layers.ground, tx, ty - 1);
          const lip = up ? tileInfo(up).family : null;
          const piece = lip ? cliffLip(lip, (hash(tx, ty, 77) * 3) | 0) : null;
          if (piece) blit(ctx, piece, 0, dx, dy, size);
        }
      }
      if (layer !== 'ground' || !fine) continue;
      // edge blending: every higher-priority family among the 8 neighbours creeps over this cell's border
      const fam = info.family;
      if (!fam) continue;
      edgeList.length = 0;
      for (const [ox, oy, bit] of NEIGHBOURS) {
        const nx = tx + ox, ny = ty + oy;
        if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
        const r = cells[ny * mw + nx];
        if (r === ref || !r) continue;
        const nf = tileInfo(pal[r - 1] ?? '').family;
        if (!nf || nf === fam || !creeps(nf, fam)) continue;
        if (edgeMask[nf.idx] === 0) edgeList.push(nf);
        edgeMask[nf.idx] = edgeMask[nf.idx]! | bit;
      }
      if (edgeList.length === 0) continue;
      if (edgeList.length > 1) edgeList.sort((a, b) => a.pri - b.pri);
      const look = (hash(tx, ty, 78) * 3) | 0;
      for (const nf of edgeList) {
        const piece = edgeImage(nf, fam, tidyMask(edgeMask[nf.idx]!), look);
        edgeMask[nf.idx] = 0;
        if (piece) blit(ctx, piece.image, frame4 % piece.frames, dx, dy, size);
      }
    }
  }
  if (layer === 'ground' && fine) {
    // contact shade, after all the ground is down: blobs under trees and rocks, strips beside solid blocks
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * mw + tx;
        const gref = cells[i];
        if (!gref) continue;
        const oref = objects[i];
        const own = oref ? tileInfo(pal[oref - 1] ?? '') : null;
        if (own?.shade === 2) continue;
        if (own?.shade === 1) {
          const blob = blobShade(pal[oref! - 1]!, own);
          if (blob) blit(ctx, blob, 0, sx(tx), sy(ty), size);
        }
        const gid = pal[gref - 1] ?? '';
        // dungeon floors paint their own wall shadows
        cellAt.map = map; cellAt.layer = layer; cellAt.x = tx; cellAt.y = ty;
        if (dungeonVariant(gid, cellAt) !== gid) continue;
        const m = (isBlock(idAt(objects, tx - 1, ty)) ? 1 : 0) | (isBlock(idAt(objects, tx, ty - 1)) ? 2 : 0) | (isBlock(idAt(objects, tx - 1, ty - 1)) ? 4 : 0);
        const strip = m ? blockShade(m) : null;
        if (strip) blit(ctx, strip, 0, sx(tx), sy(ty), size);
      }
    }
  }
  if (layer === 'foreground') {
    // swamp trees, palms and dead trees grow their upper half into the cell above when the map left it empty
    for (let ty = Math.max(1, y0); ty <= Math.min(mh - 1, y1 + 1); ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const oref = objects[ty * mw + tx];
        if (!oref) continue;
        const id = pal[oref - 1] ?? '';
        const info = tileInfo(id);
        if (!info.auto || !info.top || cells[(ty - 1) * mw + tx] || !autoTopFits(idAt(objects, tx, ty - 1))) continue;
        const img = variantImage(info.top, variantAt(info, tx, ty)) ?? tileImage(info.top);
        if (img) blit(ctx, img.image, 0, sx(tx), sy(ty - 1), size);
      }
    }
  }
}
function isBlock(id: string | null): boolean {
  return id !== null && tileInfo(id).shade === 2;
}
function isCliff(id: string | null): boolean {
  return id !== null && tileInfo(id).cliff;
}
/** A tree may grow over the cell above it when that cell is empty or holds more scenery (never over signs, doors, walls). */
function autoTopFits(above: string | null): boolean {
  return above === null || tileInfo(above).nature;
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
