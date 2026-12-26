// Lays what moves by itself over the tiles of a map: washing, ribbons, flags,
// fires, gears (src/platform/art/stirring.ts paints them and says how each one
// goes). Every picture is painted once, when it is first due, and kept.

import { TILE } from '../core/config';
import type { GameMap, LayerName } from '../core/mapFormat';
import { toCanvas } from './art/autotile';
import { Pix } from './art/draw';
import { STIRS, type Put, type Stir, type Sway } from './art/stirring';

const kept = new Map<Stir, (HTMLCanvasElement | null | undefined)[]>();
function pictureOf(stir: Stir, f: number): HTMLCanvasElement | null {
  let all = kept.get(stir);
  if (!all) kept.set(stir, (all = new Array(stir.n)));
  let image = all[f];
  if (image === undefined) {
    const p = new Pix(stir.w, stir.h);
    stir.paint(p, f);
    all[f] = image = toCanvas([p]);
  }
  return image;
}

/** One of them in its place (map pixels), and how it moves just now. */
export interface Stirring extends Omit<Put, 'wind'> { wx: number; wy: number; sway: Sway }
const LAYERS: LayerName[] = ['objects', 'foreground'];
/** All that moves in these cells of a map. */
export function stirringIn(map: GameMap, x0 = 0, y0 = 0, x1 = map.width - 1, y1 = map.height - 1): Stirring[] {
  const out: Stirring[] = [], makers = map.palette.map((id) => STIRS[id]);
  if (!makers.some(Boolean)) return out;
  for (const layer of LAYERS) for (let ty = Math.max(0, y0); ty <= Math.min(map.height - 1, y1); ty++) for (let tx = Math.max(0, x0); tx <= Math.min(map.width - 1, x1); tx++) {
    const make = makers[map.layers[layer][ty * map.width + tx]! - 1];
    if (!make) continue;
    const at = (l: LayerName, dx: number, dy: number): string => {
      const x = tx + dx, y = ty + dy;
      return x < 0 || y < 0 || x >= map.width || y >= map.height ? '#' : (map.palette[map.layers[l][y * map.width + x]! - 1] ?? '');
    };
    for (const { stir, x, y, seed, wind } of make(at, tx, ty)) out.push({ stir, seed, x: tx * TILE + x, y: ty * TILE + y, wx: tx * TILE + wind[0], wy: ty * TILE + wind[1], sway: { a: 0, v: 0, run: 0, t: -1 } });
  }
  return out;
}

/** What drives them: how hard the wind blows at a place, and what has come to pass. */
export interface Drive { wind(x: number, y: number): number; done(flag: string): boolean }
/** A gust pushes it out like a weight on a spring; it swings back past its place and comes to rest within two or three seconds. */
export function swing(s: Sway, stir: Stir, seed: number, wind: number, time: number): void {
  const dt = time - s.t;
  s.t = time;
  if (dt === 0) return;
  // It was out of sight for a while, or the clock was set: it hangs still.
  if (dt < 0 || dt > 0.3) { s.a = s.v = 0; return; }
  const k = 46 * (0.8 + seed * 0.45), n = Math.ceil(dt * 60 - 0.01), h = dt / n;
  for (let i = 0; i < n; i++) {
    s.v += (wind * 70 - k * s.a - 3 * s.v) * h;
    s.a = Math.max(-0.7, Math.min(1.5, s.a + s.v * h));
  }
  s.run += dt * (1 + (stir.hurry ?? 0) * Math.max(0, s.a));
}

// (A map in play keeps its tiles.)
const found = new WeakMap<GameMap, Stirring[]>();
/** In the game: those of the lower or the upper half that are in the picture. */
export function drawStirring(ctx: CanvasRenderingContext2D, map: GameMap, over: boolean, cx: number, cy: number, w: number, h: number, time: number, drive: Drive): void {
  let all = found.get(map);
  if (!all) found.set(map, (all = stirringIn(map)));
  for (const o of all) {
    const { stir, sway } = o, x = Math.round(o.x - cx), y = Math.round(o.y - cy);
    if ((stir.over === true) !== over || x >= w || y >= h || x + stir.w <= 0 || y + stir.h <= 0) continue;
    if (stir.once === undefined || drive.done(stir.once)) swing(sway, stir, o.seed, drive.wind(o.wx, o.wy), time);
    const image = pictureOf(stir, stir.pick(sway, o.seed));
    if (image) ctx.drawImage(image, x, y);
  }
}
/** In the editor and on sheets: the same without wind, for a part of a map that may change at any time. */
export function drawStirringPlain(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, view: { originX: number; originY: number; scale: number }, x0: number, y0: number, x1: number, y1: number, time: number): void {
  for (const o of stirringIn(map, x0 - 1, y0 - 1, x1 + 1, y1 + 1)) {
    if ((o.stir.over === true) !== (layer === 'foreground')) continue;
    o.sway.run = o.stir.once === undefined ? time : 0;
    const image = pictureOf(o.stir, o.stir.pick(o.sway, o.seed));
    if (image) ctx.drawImage(image, Math.round((o.x - view.originX) * view.scale), Math.round((o.y - view.originY) * view.scale), o.stir.w * view.scale, o.stir.h * view.scale);
  }
}
