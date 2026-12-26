// Lays the turning sails over the windmills of a map: the tower is tiles like
// any other house, only the wheel moves. Each step of the turn is painted once,
// when it is first due, and kept.

import { TILE } from '../core/config';
import type { GameMap } from '../core/mapFormat';
import { Pix } from './art/draw';
import { MILL_SHADE, MILL_STEPS, MILLS, millFrame, millSails, millShade, millStep, shadeSize, type Mill } from './art/mill';
import { TILE_PAINTERS } from './art/tiles';

interface Kept { tower: Pix; over: (HTMLCanvasElement | undefined)[]; shade: (HTMLCanvasElement | undefined)[]; sails?: { step: number; pix: Pix } }
const kept = new Map<Mill, Kept>();
/** The tiles of the still tower put together again. */
export function millTower(mill: Mill): Pix {
  const p = new Pix(mill.w, mill.h), small = mill.tile === 'windmill_tl';
  for (let j = 0; j < mill.h / TILE; j++) for (let i = 0; i < mill.w / TILE; i++) {
    const t = new Pix(TILE, TILE);
    TILE_PAINTERS[small ? `windmill_${'tmb'[j]}${'lr'[i]}` : `mill_${i}${j}`]!(t, 0);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) p.px(i * TILE + x, j * TILE + y, t.get(x, y));
  }
  return p;
}
function kit(mill: Mill): Kept {
  let k = kept.get(mill);
  if (!k) kept.set(mill, (k = { tower: millTower(mill), over: new Array(MILL_STEPS), shade: new Array(MILL_STEPS) }));
  return k;
}
/** The sails of this step, painted once for their picture and their shade. */
function sailsAt(k: Kept, mill: Mill, step: number): Pix {
  if (k.sails?.step !== step) k.sails = { step, pix: millSails(mill, step) };
  return k.sails.pix;
}
function canvasOf(p: Pix): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext('2d')!, img = ctx.createImageData(p.w, p.h);
  for (let i = 0; i < p.d.length; i++) {
    const c = p.d[i];
    if (c == null) continue;
    const shade = c === MILL_SHADE, n = shade ? 0x150f1f : parseInt(c.slice(1), 16);
    img.data[i * 4] = n >> 16;
    img.data[i * 4 + 1] = (n >> 8) & 255;
    img.data[i * 4 + 2] = n & 255;
    img.data[i * 4 + 3] = shade ? 66 : 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface MillPlace { mill: Mill; x: number; y: number }
/** Every windmill of this map, in pixels. */
export function millsOf(map: GameMap): MillPlace[] {
  const out: MillPlace[] = [];
  for (const mill of MILLS) {
    const ref = map.palette.indexOf(mill.tile) + 1;
    if (ref === 0) continue;
    const cells = map.layers.objects;
    for (let i = cells.indexOf(ref); i >= 0; i = cells.indexOf(ref, i + 1)) out.push({ mill, x: (i % map.width) * TILE, y: Math.floor(i / map.width) * TILE });
  }
  return out;
}
// (A map in play keeps its tiles; the editor asks afresh.)
const found = new WeakMap<GameMap, MillPlace[]>();
const placesIn = (map: GameMap): MillPlace[] => {
  let at = found.get(map);
  if (!at) found.set(map, (at = millsOf(map)));
  return at;
};

/** The shade on the ground: before anybody who walks through it. */
export function drawMillShades(ctx: CanvasRenderingContext2D, map: GameMap, cx: number, cy: number, w: number, h: number, time: number): void {
  for (const { mill, x, y } of placesIn(map)) {
    const [sw, sh] = shadeSize(mill), dx = Math.round(x - cx), dy = Math.round(y + mill.foot - cy);
    if (dx + sw <= 0 || dy + sh <= 0 || dx >= w || dy >= h) continue;
    const k = kit(mill), s = millStep(mill, time);
    ctx.globalAlpha = 0.18;
    ctx.drawImage((k.shade[s] ??= canvasOf(millShade(mill, k.tower, sailsAt(k, mill, s)))), dx, dy);
    ctx.globalAlpha = 1;
  }
}
/** The sails: in front of the tower and of whoever stands beside it. */
export function drawMillSails(ctx: CanvasRenderingContext2D, places: GameMap | MillPlace[], cx: number, cy: number, w: number, h: number, time: number, scale = 1): void {
  for (const { mill, x, y } of Array.isArray(places) ? places : placesIn(places)) {
    const dx = Math.round((x - cx) * scale), dy = Math.round((y - cy) * scale), W = mill.w * scale, H = mill.h * scale;
    if (dx + W <= 0 || dy + H <= 0 || dx >= w || dy >= h) continue;
    const k = kit(mill), s = millStep(mill, time);
    ctx.drawImage((k.over[s] ??= canvasOf(millFrame(mill, k.tower, sailsAt(k, mill, s)))), dx, dy, W, H);
  }
}
