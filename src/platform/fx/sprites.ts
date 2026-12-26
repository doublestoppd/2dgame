// Small pictures of the effects themselves: impact stars, tongues of flame,
// decals. Painted in code with the same Pix as all other art, turned by
// quarter turns and thinned out by dithering on request, and kept.

import { drawSprite, spriteSize } from '../art';
import { Pix } from '../art/draw';

interface Def { w: number; h: number; frames: number; paint: (p: Pix, frame: number) => void }
const defs = new Map<string, Def>();
const cells = new Map<string, HTMLCanvasElement>();

/** Register a picture. `paint` draws one frame at (0, 0). Frames are steps of an animation, or variants of a decal. */
export function defineFx(id: string, w: number, h: number, frames: number, paint: (p: Pix, frame: number) => void): void {
  defs.set(id, { w, h, frames, paint });
}
export const fxFrames = (id: string): number => defs.get(id)?.frames ?? 1;
export const fxIds = (): string[] => [...defs.keys()];
export function fxSize(id: string, turn = 0): { w: number; h: number } {
  const d = defs.get(id);
  if (!d) return { w: 1, h: 1 };
  return turn % 2 ? { w: d.h, h: d.w } : { w: d.w, h: d.h };
}

/** 4 x 4 ordered dither, 0..15. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
/** How many steps a decal thins out in. */
export const THIN = 5;

function put(p: { w: number; h: number; d: (string | null | undefined)[] }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(p.w, p.h);
  p.d.forEach((col, i) => {
    if (!col) return;
    const n = parseInt(col.slice(1), 16);
    img.data[i * 4] = (n >> 16) & 255;
    img.data[i * 4 + 1] = (n >> 8) & 255;
    img.data[i * 4 + 2] = n & 255;
    img.data[i * 4 + 3] = 255;
  });
  ctx.putImageData(img, 0, 0);
  return c;
}

/** One frame, turned clockwise by `turn` quarter turns and thinned by `thin` (0 whole .. THIN gone). */
export function fxImage(id: string, frame: number, turn = 0, thin = 0): HTMLCanvasElement | null {
  const d = defs.get(id);
  if (!d || thin >= THIN) return null;
  const f = Math.max(0, Math.min(d.frames - 1, frame));
  const key = `${id}|${f}|${turn}|${thin}`;
  let c = cells.get(key);
  if (c) return c;
  const p = new Pix(d.w, d.h);
  d.paint(p, f);
  const size = fxSize(id, turn);
  const out: (string | null | undefined)[] = new Array(size.w * size.h).fill(null);
  for (let y = 0; y < d.h; y++) {
    for (let x = 0; x < d.w; x++) {
      const col = p.d[y * d.w + x];
      if (!col) continue;
      const [nx, ny] = turn === 1 ? [d.h - 1 - y, x] : turn === 2 ? [d.w - 1 - x, d.h - 1 - y] : turn === 3 ? [y, d.w - 1 - x] : [x, y];
      if (thin > 0 && BAYER[(ny % 4) * 4 + (nx % 4)]! < (thin * 16) / THIN) continue;
      out[ny * size.w + nx] = col;
    }
  }
  c = put({ w: size.w, h: size.h, d: out });
  cells.set(key, c);
  return c;
}

/** Quarter turns for a direction: art is painted facing right. */
export const turnOf = (dx: number, dy: number): number => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 2 : 0) : dy < 0 ? 3 : 1);

// ---------------------------------------------------------------- eating a sprite away
export const EATEN = 10;
const eaten = new Map<string, HTMLCanvasElement[]>();
/**
 * A sprite being consumed from one side: EATEN frames, the first whole, the last empty. A ragged front crosses it
 * along (dx, dy); right behind the front the pixels take the colours of `edge` (light first), then they are gone.
 */
export function eat(sprite: string, frame: number, flip: boolean, dx: number, dy: number, edge: readonly string[]): HTMLCanvasElement[] {
  const key = `${sprite}|${frame}|${flip}|${dx}|${dy}|${edge[0]}`;
  let list = eaten.get(key);
  if (list) return list;
  const { w, h } = spriteSize(sprite);
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const c = src.getContext('2d', { willReadFrequently: true })!;
  drawSprite(c, sprite, frame, 0, 0, { flip });
  const from = c.getImageData(0, 0, w, h).data;
  const rgb = edge.map((e) => parseInt(e.slice(1), 16));
  list = [];
  for (let n = 0; n < EATEN; n++) {
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const o = out.getContext('2d')!;
    const img = o.createImageData(w, h);
    // The front runs from before the first pixel to well past the last, so the edge leaves the sprite too.
    const front = (n / (EATEN - 1)) * 1.75 - 0.2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (from[i + 3] === 0) continue;
        const along = dx !== 0 ? (dx > 0 ? x / w : 1 - x / w) : dy !== 0 ? (dy > 0 ? y / h : 1 - y / h) : Math.hypot(x - w / 2, y - h / 2) / (w * 0.7);
        const rag = (BAYER[((y >> 1) % 4) * 4 + ((x >> 1) % 4)]! / 15 - 0.5) * 0.3 + (BAYER[(y % 4) * 4 + (x % 4)]! / 15 - 0.5) * 0.12;
        const past = front - along - rag;
        if (past > 0.5) continue;
        img.data[i + 3] = 255;
        if (past <= 0) {
          for (let k = 0; k < 3; k++) img.data[i + k] = from[i + k]!;
          continue;
        }
        const col = rgb[Math.min(rgb.length - 1, Math.floor((past / 0.5) * rgb.length))]!;
        img.data[i] = (col >> 16) & 255;
        img.data[i + 1] = (col >> 8) & 255;
        img.data[i + 2] = col & 255;
      }
    }
    o.putImageData(img, 0, 0);
    list.push(out);
  }
  if (eaten.size > 40) eaten.delete(eaten.keys().next().value!);
  eaten.set(key, list);
  return list;
}
