// Tile-layer drawing shared by the game and the editor.

import { TILE } from '../core/config';
import { TERRAIN, type GameMap, type LayerName } from '../core/mapFormat';
import { tileImage } from './art';
import { JOINED, blobShade, tileInfo, variantAt, variantImage } from './art/autotile';
import { propLook, propTop } from './art/props';
import { groundPiece, inMass, isSnowy, isWild, rockOf, rockPiece, shadePiece, standsIn, sunkAt } from './art/terrain';
import { heapPiece, isHeap } from './art/lake';
import { mouthImage, wallDoor } from './art/openings';
import { TREE_H, TREE_W, TREE_X, isTree, treeAt, underLeaves } from './art/trees';
import { OVER_ROCK, TILE_TOPS } from './art/tiles';
import { isScar, scarTile } from './art/scars';
import { dungeonVariant } from './art/tiles_dungeon';
import { fallPiece, isFallTile } from './art/water';
import { buildingVariantAt } from './art/tiles_buildings';
import { drawStirringPlain } from './stirring';

/** Light on the wall tops of dungeon stone that stands in the open. */
const DAYLIGHT: Readonly<Record<string, string>> = { d02_wall: 'rgba(150,208,224,0.42)', d05_wall: 'rgba(246,200,130,0.5)', d07_wall: 'rgba(160,150,170,0.34)' };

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

/** What the next picture that is laid down does by itself: how many pictures it has, and which clock turns them (`fast`: three steps a second, else two). plates.ts reads it, and sets it back to a still one. */
export const pace = { n: 1, fast: false };
/** Lay down the picture whose turn it is: with more than two of them the loop runs a little faster. */
function turning(ctx: CanvasRenderingContext2D, image: CanvasImageSource, n: number, frame: number, frame4: number, dx: number, dy: number, size: number): void {
  pace.n = n;
  pace.fast = n > 2;
  blit(ctx, image, (n > 2 ? frame4 : frame) % n, dx, dy, size);
}
function clocked(ctx: CanvasRenderingContext2D, image: CanvasImageSource, n: number, fast: boolean, at: number, dx: number, dy: number, size: number): void {
  pace.n = n;
  pace.fast = fast;
  blit(ctx, image, at % n, dx, dy, size);
}

// Reused for every cell so the variant lookup allocates nothing per frame.
const cellAt = { map: null as unknown as GameMap, layer: 'ground' as LayerName, x: 0, y: 0 };

function blit(ctx: CanvasRenderingContext2D, image: CanvasImageSource, frame: number, dx: number, dy: number, size: number): void {
  ctx.drawImage(image, frame * TILE, 0, TILE, TILE, dx, dy, size, size);
}

/** Cloths and strings that hang no higher than a head: part of the wall or the posts behind the walker, so they are painted with the objects and he passes in front. */
export const LOW = /^(awning_\w+|laundry_line|kite_string|ribbon(_\d\d)?|icefront_\d\d)$/;
/** Draw one tile layer, only the cells that are on screen. (`still`: without what moves over it; the game lays that down itself, in the wind.) */
export function drawLayer(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, view: View, time: number, still = false): void {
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
      const id = pal[ref - 1] ?? '';
      if (layer === 'foreground' && LOW.test(id)) continue;
      if (layer === 'objects' && isScar(id)) {
        drawTile(ctx, scarTile(id, tx, ty, (i, j) => idAt(objects, tx + i, ty + j) ?? ''), 0, sx(tx), sy(ty), size);
        continue;
      }
      const dx = sx(tx), dy = sy(ty);
      // trees are laid down whole after the rest of their layer
      if (layer === 'foreground' && ty + 1 < mh && TILE_TOPS[idAt(objects, tx, ty + 1) ?? ''] === id && isTree(idAt(objects, tx, ty + 1))) continue;
      let overRock = false;
      if (layer === 'ground') {
        // shores, brinks and changes of soil run through the cell as one shape
        const piece = fine ? groundPiece(map, tx, ty) : null;
        if (piece) {
          turning(ctx, piece.image, piece.frames, frame, frame4, dx, dy, size);
          continue;
        }
      } else if (layer === 'objects' && inMass(map, tx, ty)) {
        const rock = rockPiece(map, tx, ty);
        if (rock) blit(ctx, rock.image, 0, dx, dy, size);
        if (rockOf(map, tx, ty)) continue;
        // leaves hang down the face, not over the flat top
        if (id === 'vine_wall' && inMass(map, tx, ty + 1)) continue;
        overRock = true;
      }
      if (layer === 'objects' && isTree(id)) continue;
      if (map.kind === 'overworld' && (id === 'cave_entrance' || id === 'cave_shut')) {
        // a hole in the rock that is painted already, or a door in a dungeon's own wall
        const wall = overRock ? null : (/^(d0\d)_wall$/.exec(idAt(objects, tx - 1, ty) ?? '') ?? /^(d0\d)_wall$/.exec(idAt(objects, tx + 1, ty) ?? ''));
        cellAt.map = map; cellAt.layer = layer; cellAt.x = tx; cellAt.y = ty;
        if (wall) drawTile(ctx, dungeonVariant(wall[0], cellAt), 0, dx, dy, size);
        const hole = wall ? wallDoor(wall[1]!) : overRock ? mouthImage(map, tx, ty, id) : null;
        if (hole) { blit(ctx, hole, 0, dx, dy, size); continue; }
      }
      if (layer === 'objects' && isHeap(id)) {
        const heap = heapPiece(map, tx, ty);
        if (heap) { clocked(ctx, heap.image, heap.frames, false, frame, dx, dy, size); continue; }
      }
      if (layer !== 'ground' && isWild(map)) {
        // falls are painted from brink to foot; white water is part of the stream it lies on
        const fall = isFallTile(id) ? fallPiece(map, tx, ty, layer === 'foreground') : null;
        if (fall) clocked(ctx, fall.image, fall.frames, true, frame4, dx, dy, size);
        if (fall || id === 'foam') continue;
      }
      // neighbour-aware sets (dungeon walls and floors, buildings) pick their own sprite
      cellAt.map = map; cellAt.layer = layer; cellAt.x = tx; cellAt.y = ty;
      const sprite = buildingVariantAt(dungeonVariant(id, cellAt), map, layer, tx, ty);
      const info = tileInfo(id);
      // small things: stones, logs, bushes and the like answer to the ground and to their own kind beside them
      const look = sprite === id && layer !== 'ground' ? propLook(id, map, layer, tx, ty) : -1;
      const into = layer === 'objects' ? standsIn(map, tx, ty, id) : null;
      if (into) {
        const sunk = sunkAt(map, tx, ty, sprite, look >= 0 ? look : sprite === id ? variantAt(info, tx, ty) | (info.top && ty > 0 && (idAt(fore, tx, ty - 1) ?? info.top) === info.top ? JOINED : 0) : 0, into);
        if (sunk) {
          turning(ctx, sunk.image, sunk.frames, frame, frame4, dx, dy, size);
          continue;
        }
      }
      if (sprite !== id) {
        pace.n = tileImage(sprite)?.frames ?? 1;
        drawTile(ctx, sprite, frame, dx, dy, size);
        // the top of a dungeon's wall is dark in a room and lies in the daylight out here
        const day = layer === 'objects' && map.kind === 'overworld' ? DAYLIGHT[id] : undefined;
        if (day && idAt(objects, tx, ty + 1) === id) { ctx.fillStyle = day; ctx.fillRect(dx, dy, size, size); }
      } else {
        // terrain and nature: a position hash picks one of the tile's looks; trees and cliffs also join up with their neighbours
        let v = look >= 0 ? look : info.canopy ? variantAt(info, tx, ty + 1) : variantAt(info, tx, ty);
        if (layer === 'objects') {
          if (info.top && ty > 0) {
            const above = idAt(fore, tx, ty - 1);
            if (above === info.top) v |= JOINED;
          }
        }
        if (overRock && id === 'vine_wall') v |= OVER_ROCK;
        const img = v ? variantImage(id, v) : null;
        if (img) turning(ctx, img.image, img.frames, frame, frame4, dx, dy, size);
        else {
          const t = tileImage(id);
          if (t) turning(ctx, t.image, t.frames, frame, frame4, dx, dy, size);
          else drawTile(ctx, id, frame, dx, dy, size);
        }
      }
    }
  }
  if (layer === 'ground' && fine) {
    // shade, after all the ground is down: a soft blob under trees and stones, the outline of rock and walls thrown down and to the right
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const gref = cells[ty * mw + tx];
        if (!gref) continue;
        const gid = pal[gref - 1] ?? '';
        const oid = idAt(objects, tx, ty);
        const own = oid ? tileInfo(oid) : null;
        if (own?.shade === 2) continue;
        if (own?.shade === 1 && !standsIn(map, tx, ty, oid!) && !inMass(map, tx, ty)) {
          const blob = blobShade(oid!, own, isSnowy(gid));
          if (blob) blit(ctx, blob, 0, sx(tx) + (treeAt(map, tx, ty)?.dx ?? 0) * view.scale, sy(ty), size);
        }
        // dungeon floors paint their own wall shadows
        cellAt.map = map; cellAt.layer = layer; cellAt.x = tx; cellAt.y = ty;
        if (dungeonVariant(gid, cellAt) !== gid) continue;
        const shade = shadePiece(map, tx, ty);
        if (shade) blit(ctx, shade.image, 0, sx(tx), sy(ty), size);
      }
    }
  }
  if (layer === 'objects') for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const id = idAt(fore, tx, ty);
    if (id === null || !LOW.test(id) || (id === 'ribbon' && isTree(idAt(objects, tx, ty)))) continue;
    const sprite = buildingVariantAt(id, map, 'foreground', tx, ty);
    const img = (sprite === id ? variantImage(id, variantAt(tileInfo(id), tx, ty)) : null) ?? tileImage(sprite);
    if (img) clocked(ctx, img.image, img.frames, false, frame, sx(tx), sy(ty), size);
  }
  if (layer === 'foreground') for (let ty = y0; ty <= Math.min(mh - 1, y1 + 1); ty++) for (let tx = x0; tx <= x1; tx++) {
    // heads that reach into the cell above
    const id = idAt(objects, tx, ty);
    if (id === null) continue;
    const v = propLook(id, map, 'objects', tx, ty), head = v >= 0 && !idAt(fore, tx, ty - 1) ? propTop(id, v) : null;
    const img = head ? variantImage(head, v) : null;
    if (img) blit(ctx, img.image, 0, sx(tx), sy(ty - 1), size);
  }
  if (!still && layer !== 'ground') drawStirringPlain(ctx, map, layer, view, x0, y0, x1, y1, time);
  if (layer === 'objects' || layer === 'foreground') drawTrees(ctx, map, layer, view, frame, x0, y0, x1, y1);
}
/** Trees reach over their cell (see art/trees.ts): the lower halves lie with the objects, the upper ones over whoever walks behind. */
function drawTrees(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, view: View, frame: number, x0: number, y0: number, x1: number, y1: number): void {
  const k = view.scale, low = layer === 'objects';
  for (let ty = y0; ty <= Math.min(map.height - 1, y1 + (low ? 1 : 2)); ty++) {
    // first the dark under a closed roof of leaves: a ragged patch where four trees meet
    if (low && k >= 1 && ty + 1 < map.height) for (let tx = x0; tx <= Math.min(map.width - 1, x1 + 1); tx++) {
      const t = treeAt(map, tx, ty + 1), dark = t && t.roof & 4 ? underLeaves(t) : null;
      if (dark) ctx.drawImage(dark, Math.round((tx * TILE - view.originX) * k) - 14 * k, Math.round(((ty + 1) * TILE - view.originY) * k) - 13 * k, 28 * k, 24 * k);
    }
    for (let tx = Math.max(0, x0 - 1); tx <= Math.min(map.width - 1, x1 + 1); tx++) {
      const t = treeAt(map, tx, ty);
      if (!t || (!low && !t.tall)) continue;
      const X = Math.round((tx * TILE - view.originX) * k), Y = Math.round((ty * TILE - view.originY) * k);
      const dx = X + (t.dx - TREE_X) * k, cut = 16 - t.dy;
      if (!low) {
        ctx.drawImage(t.image, 0, 0, TREE_W, cut, dx, Y + (t.dy - 16) * k, TREE_W * k, cut * k);
        continue;
      }
      if (t.wet) pace.n = 2;
      if (t.wet) ctx.drawImage(t.wet, (frame % 2) * TREE_W, 0, TREE_W, 16, dx, Y, TREE_W * k, 16 * k);
      else ctx.drawImage(t.image, 0, cut, TREE_W, TREE_H - cut, dx, Y, TREE_W * k, (TREE_H - cut) * k);
      // a ribbon tied round this trunk
      const tied = map.layers.foreground[ty * map.width + tx], id = tied ? map.palette[tied - 1] : '';
      const band = id === 'ribbon' ? variantImage(id, variantAt(tileInfo(id), tx, ty)) : null;
      if (band) pace.n = band.frames;
      if (band) ctx.drawImage(band.image, (frame % band.frames) * TILE, 0, TILE, TILE, X + t.dx * k, Y, TILE * k, TILE * k);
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
