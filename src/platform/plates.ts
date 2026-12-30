// The tiles of the world, kept as plates: one picture for each screen of a map
// (160 x 144, from the upper left corner of the map) and each layer. A frame
// lays down one of them where the picture stands still and up to four where it
// moves; nothing is looked up on the map again. When water or a flame takes its
// next step only the cells in which something moves are laid anew, from a list
// that was written when the plate was painted.
//
// A plate is painted cell by cell, so that the screens round the hero can be made
// in the time a frame leaves over (see ahead.ts). Where he is quicker than that,
// only the cells that slide into view are painted, and not the whole screen at once.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import type { GameMap, LayerName } from '../core/mapFormat';
import { onLost } from './lost';
import { drawLayer, pace } from './renderer';

export const PLATE_W = VIEW_W, PLATE_H = VIEW_H;
const ACROSS = PLATE_W / TILE, ROWS = PLATE_H / TILE, CELLS = ACROSS * ROWS;
const LAYERS: readonly LayerName[] = ['ground', 'objects', 'foreground'];
/** Screens kept at most, each with its three layers: about 280 KB for one. The ones in view, those round them and a few of the way back. */
export const KEEP_PLATES = 14;

/** One piece of a picture as it was laid down, cut to its cell or row. `n` pictures side by side, `step` pixels apart; `color`: a plain square. */
interface Piece { img: CanvasImageSource | null; color: string; sx: number; sy: number; x: number; y: number; w: number; h: number; n: number; fast: boolean; step: number }
interface Moving { x: number; y: number; list: Piece[] }
interface Plate {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  /** Which cells are painted, how many are not, and whether anything lies on it at all. */
  done: Uint8Array; left: number; bare: boolean;
  /** The clocks it shows: two steps a second, and three. */
  slow: number; fast: number;
  moving: Moving[];
}
interface Screen { map: GameMap; x: number; y: number; plates: Plate[]; used: number }

const screens = new Map<GameMap, Map<number, Screen>>();
let count = 0, turn = 0;
const spare: Plate[] = [];
/** What has been done (for tests and for measuring): cells painted from the map, single cells laid anew for a step of their tiles, and cells looked up ahead. */
export const work = { painted: 0, cells: 0, looks: 0 };
export const platesKept = (): { screens: number; spare: number } => ({ screens: count, spare: spare.length });
/** Away with all of them (their pictures are lost, or somebody measures from the start). */
export function forgetPlates(): void { screens.clear(); spare.length = 0; count = 0; }
onLost(forgetPlates);

function newPlate(): Plate {
  const old = spare.pop();
  if (old) { old.done.fill(0); old.left = CELLS; old.slow = old.fast = 0; old.bare = true; old.moving = []; old.ctx.clearRect(0, 0, PLATE_W, PLATE_H); return old; }
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, done: new Uint8Array(CELLS), left: CELLS, bare: true, slow: 0, fast: 0, moving: [] };
}

/** The screen of `map` whose upper left corner is (x, y), in pixels. It is made when it is not there; not painted yet. */
function screenAt(map: GameMap, x: number, y: number): Screen {
  let of = screens.get(map);
  if (!of) screens.set(map, (of = new Map()));
  const key = (y / PLATE_H) * 4096 + x / PLATE_W;
  let s = of.get(key);
  if (!s) {
    if (count >= KEEP_PLATES) drop();
    of.set(key, (s = { map, x, y, plates: LAYERS.map(newPlate), used: turn }));
    // (`drop` may have thrown out the last screen of this map, and its list with it.)
    screens.set(map, of);
    count++;
  }
  s.used = turn;
  return s;
}
/** Away with the one that has not been used for the longest time. */
function drop(): void {
  let old: Screen | null = null, home: Map<number, Screen> | null = null, key = 0;
  for (const of of screens.values()) for (const [k, s] of of) if (!old || s.used < old.used) { old = s; home = of; key = k; }
  if (!old) return;
  home!.delete(key);
  if (home!.size === 0) screens.delete(old.map);
  count--;
  for (const p of old.plates) if (spare.length < 6) spare.push(p);
}

// What drawLayer paints through: it lays each picture down, cut to the cells that are wanted (from `a` to `b` in the row at `y`, all in pixels; it paints from `x` on), and writes down what it was.
const row = { p: null as unknown as Plate, x: 0, y: 0, a: 0, b: 0, list: [] as Piece[] };
function lay(img: CanvasImageSource | null, color: string, sx: number, sy: number, w: number, h: number, left: number, dy: number, step: number): void {
  const n = pace.n, fast = pace.fast;
  pace.n = 1; pace.fast = false;
  const dx = left + row.x, x0 = Math.max(row.a, dx), y0 = Math.max(0, dy), x1 = Math.min(row.b, dx + w), y1 = Math.min(TILE, dy + h);
  if (x1 <= x0 || y1 <= y0) return;
  const at = n > 1 ? Math.floor(sx / step) * step : 0;
  const o: Piece = { img, color, sx: sx - at + x0 - dx, sy: sy + y0 - dy, x: x0, y: row.y + y0, w: x1 - x0, h: y1 - y0, n, fast, step };
  row.list.push(o);
  put(row.p.ctx, o, row.p.slow, row.p.fast);
}
const pen = {
  set fillStyle(v: string) { ink = v; },
  fillRect: (x: number, y: number, w: number, h: number): void => lay(null, ink, 0, 0, w, h, x, y, 0),
  // (Tiles are never enlarged here, and always asked for by the part they are cut from.)
  drawImage: (img: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, _dh: number): void => { if (dw !== undefined) lay(img, '', sx, sy, sw, sh, dx, dy, sw); },
};
let ink = '';
const frameOf = (o: Piece, slow: number, fast: number): number => (o.n > 1 ? (o.fast ? fast : slow) % o.n : 0);
function put(ctx: CanvasRenderingContext2D, o: Piece, slow: number, fast: number): void {
  if (o.img) ctx.drawImage(o.img, o.sx + frameOf(o, slow, fast) * o.step, o.sy, o.w, o.h, o.x, o.y, o.w, o.h);
  else { ctx.fillStyle = o.color; ctx.fillRect(o.x, o.y, o.w, o.h); }
}

/** Paint cells `from` to `to` in one row of a plate. (The cells on either side are asked for as well: what stands there may reach over.) */
function paintCells(s: Screen, l: number, r: number, from: number, to: number, time: number): void {
  const p = s.plates[l]!, y = r * TILE, lo = Math.max(0, from - 1), hi = Math.min(ACROSS - 1, to + 1);
  if (p.left === CELLS) { p.slow = Math.floor(time * 2); p.fast = Math.floor(time * 3); }
  row.p = p; row.x = lo * TILE; row.y = y; row.a = from * TILE; row.b = (to + 1) * TILE; row.list = [];
  pace.n = 1; pace.fast = false;
  // One pixel short, so the range ends on the last cell inside the row.
  drawLayer(pen as unknown as CanvasRenderingContext2D, s.map, LAYERS[l]!, { originX: s.x + lo * TILE, originY: s.y + y, scale: 1, width: (hi - lo + 1) * TILE - 1, height: TILE - 1 }, time, true);
  for (let i = from; i <= to; i++) p.done[r * ACROSS + i] = 1;
  p.left -= to - from + 1;
  work.painted += to - from + 1;
  if (row.list.length > 0) p.bare = false;
  for (let x = row.a; x < row.b; x += TILE) {
    if (!row.list.some((o) => o.n > 1 && o.x < x + TILE && o.x + o.w > x)) continue;
    const list: Piece[] = [];
    for (const o of row.list) {
      const a = Math.max(x, o.x), b = Math.min(x + TILE, o.x + o.w);
      if (b > a) list.push({ ...o, sx: o.sx + a - o.x, x: a, w: b - a });
    }
    p.moving.push({ x, y, list });
  }
  row.list = [];
}
/** Paint those of the cells `from` to `to` of a row that are not there yet. */
function fill(s: Screen, l: number, r: number, from: number, to: number, time: number): void {
  const done = s.plates[l]!.done;
  for (let i = from; i <= to; i++) {
    if (done[r * ACROSS + i]) continue;
    let e = i;
    while (e < to && !done[r * ACROSS + e + 1]) e++;
    paintCells(s, l, r, i, e, time);
    i = e;
  }
}
/** Bring what moves on it to this moment. */
function stir(p: Plate, time: number): void {
  const slow = Math.floor(time * 2), fast = Math.floor(time * 3);
  if (slow === p.slow && fast === p.fast) return;
  for (const c of p.moving) {
    let same = true;
    for (const o of c.list) if (o.n > 1 && frameOf(o, slow, fast) !== frameOf(o, p.slow, p.fast)) { same = false; break; }
    if (same) continue;
    p.ctx.clearRect(c.x, c.y, TILE, TILE);
    for (const o of c.list) put(p.ctx, o, slow, fast);
    work.cells++;
  }
  p.slow = slow; p.fast = fast;
}

/** Is this screen painted, all of it? (Who asks wants it: it is not thrown out next.) */
export function plateReady(map: GameMap, x: number, y: number): boolean {
  const s = screens.get(map)?.get((y / PLATE_H) * 4096 + x / PLATE_W);
  if (!s) return false;
  s.used = turn;
  for (const p of s.plates) if (p.left > 0) return false;
  return true;
}
/** A pen that leaves no mark. */
const dry = { fillStyle: '', fillRect: (): void => undefined, drawImage: (): void => undefined } as unknown as CanvasRenderingContext2D;
/** Paint the screen at (x, y): the pictures of its cells one after the other (each may take a millisecond and more on a slow phone), then the row they make up, which is quickly laid. */
export function* platesAhead(map: GameMap, x: number, y: number, time: () => number): Generator<void, void> {
  const s = screenAt(map, x, y);
  for (let l = 0; l < LAYERS.length; l++) for (let r = 0; r < ROWS; r++) {
    const { done } = s.plates[l]!;
    for (let i = 0; i < ACROSS; i++) {
      s.used = turn;
      // (Drawn in the meantime, because he is there already?)
      if (done[r * ACROSS + i]) continue;
      drawLayer(dry, map, LAYERS[l]!, { originX: x + i * TILE, originY: y + r * TILE, scale: 1, width: TILE - 1, height: TILE - 1 }, time(), true);
      pace.n = 1; pace.fast = false;
      work.looks++;
      yield;
      // (Thrown out in the meantime: nobody would see it.)
      if (screens.get(map)?.get((y / PLATE_H) * 4096 + x / PLATE_W) !== s) return;
    }
    fill(s, l, r, 0, ACROSS - 1, time());
  }
}

/** Once a frame, before the first layer. */
export function turnPlates(): void { turn++; }
/** Lay one layer down; (cx, cy) is the camera. */
export function drawPlates(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, cx: number, cy: number, time: number): void {
  const l = LAYERS.indexOf(layer), W = map.width * TILE, H = map.height * TILE;
  for (let y = Math.max(0, Math.floor(cy / PLATE_H)) * PLATE_H; y < cy + VIEW_H && y < H; y += PLATE_H) for (let x = Math.max(0, Math.floor(cx / PLATE_W)) * PLATE_W; x < cx + VIEW_W && x < W; x += PLATE_W) {
    const s = screenAt(map, x, y), p = s.plates[l]!;
    const X = Math.round(x - cx), Y = Math.round(y - cy);
    if (p.left > 0) {
      const a = Math.max(0, Math.floor(-X / TILE)), b = Math.min(ACROSS - 1, Math.floor((VIEW_W - 1 - X) / TILE)), end = Math.min(ROWS - 1, Math.floor((VIEW_H - 1 - Y) / TILE));
      for (let r = Math.max(0, Math.floor(-Y / TILE)); r <= end; r++) fill(s, l, r, a, b, time);
    }
    if (p.bare) continue;
    stir(p, time);
    ctx.drawImage(p.canvas, X, Y);
  }
}
/** The ground of a piece of the picture once more: (x, y, w, h) on the screen. */
export function groundAgain(ctx: CanvasRenderingContext2D, map: GameMap, cx: number, cy: number, x: number, y: number, w: number, h: number): void {
  const of = screens.get(map);
  if (of) for (const s of of.values()) {
    const X = Math.round(s.x - cx), Y = Math.round(s.y - cy), a = Math.max(x, X), b = Math.max(y, Y), W = Math.min(x + w, X + PLATE_W) - a, H = Math.min(y + h, Y + PLATE_H) - b;
    if (W > 0 && H > 0) ctx.drawImage(s.plates[0]!.canvas, a - X, b - Y, W, H, a, b, W, H);
  }
}
