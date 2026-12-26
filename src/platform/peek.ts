// Nobody gets lost behind a crown. Where the hero, his dog, somebody or a foe
// stands behind something of the foreground layer (tree tops, an arch, a wreck),
// that thing turns thin in a small round patch about him. The picture under the
// foreground is kept aside before the layer is laid, and put back through a
// mask afterwards: a few small copies a frame, and none when nobody is covered.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import { getTileId, type GameMap } from '../core/mapFormat';
import type { Game } from '../game/game';
import type { Actor } from '../game/types';
import { LOW } from './renderer';

/** The patch: whole to IN, a rim of loose pixels to R. */
const R = 13, IN = 10, SIZE = R * 2 + 1, MOST = 8;
interface Patch { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; x: number; y: number; a: number }
const patches: Patch[] = [];
let mask: HTMLCanvasElement | null = null;
let used = 0;
/** What is in the air passes above the leaves: drawn once more on top of them. */
const aloft: Actor[] = [];

function sheet(): Patch {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  return { canvas, ctx: canvas.getContext('2d')!, x: 0, y: 0, a: 0 };
}
function round(): HTMLCanvasElement {
  if (mask) return mask;
  const { canvas, ctx } = sheet();
  ctx.fillStyle = '#000';
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const d = Math.hypot(x - R, (y - R) * 1.06);
    if (d <= IN || (d <= IN + 1.6 && (x + y) % 2 === 0) || (d <= R && x % 2 === 0 && y % 2 === 0)) ctx.fillRect(x, y, 1, 1);
  }
  return (mask = canvas);
}

const cell = (map: GameMap, x: number, y: number): boolean => {
  const id = getTileId(map, 'foreground', x, y);
  return id !== null && id !== '' && !LOW.test(id);
};
/** How much of the body box at (x, y), 10 x 13, lies under foreground cells: 0 to 1. */
function cover(map: GameMap, x: number, y: number): number {
  let n = 0;
  for (let ty = Math.floor(y / TILE); ty * TILE < y + 13; ty++) for (let tx = Math.floor(x / TILE); tx * TILE < x + 10; tx++) {
    if (cell(map, tx, ty)) n += (Math.min(x + 10, tx * TILE + TILE) - Math.max(x, tx * TILE)) * (Math.min(y + 13, ty * TILE + TILE) - Math.max(y, ty * TILE));
  }
  return n / 130;
}

function keep(from: HTMLCanvasElement, map: GameMap, x: number, y: number, cx: number, cy: number): void {
  if (used >= MOST) return;
  const sx = Math.round(x + 5 - cx) - R, sy = Math.round(y + 6 - cy) - R;
  if (sx <= -SIZE || sy <= -SIZE || sx >= VIEW_W || sy >= VIEW_H) return;
  const c = cover(map, x, y);
  if (c <= 0.12) return;
  const p = (patches[used] ??= sheet());
  used++;
  p.x = sx;
  p.y = sy;
  p.a = Math.min(1, (c - 0.12) * 2.4);
  p.ctx.globalCompositeOperation = 'copy';
  p.ctx.drawImage(from, sx, sy, SIZE, SIZE, 0, 0, SIZE, SIZE);
  p.ctx.globalCompositeOperation = 'destination-in';
  p.ctx.drawImage(round(), 0, 0);
}

/** Before the foreground is laid: put aside what stands behind it. */
export function keepBehind(from: HTMLCanvasElement, g: Game, near: readonly Actor[], cx: number, cy: number): void {
  used = 0;
  aloft.length = 0;
  if (!g.screens) return;
  if (!g.p.hidden && !g.p.dead) keep(from, g.map, g.p.x, g.p.y - 6, cx, cy);
  if (g.dog) keep(from, g.map, g.dog.x, g.dog.y - 5, cx, cy);
  for (const a of near) if ((a.type === 'enemy' || a.type === 'npc' || a.type === 'drop') && !a.d.hid) if (a.def?.flying) { if (cover(g.map, a.x + a.w / 2 - 5, a.y + a.h - 13) > 0.12) aloft.push(a); } else keep(from, g.map, a.x + a.w / 2 - 5, a.y + a.h - 13, cx, cy);
}
/** After it: the same through the leaves. */
export function showBehind(ctx: CanvasRenderingContext2D, draw: (a: Actor) => void): void {
  for (let i = 0; i < used; i++) {
    const p = patches[i]!;
    ctx.globalAlpha = 0.68 * p.a;
    ctx.drawImage(p.canvas, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  for (const a of aloft) draw(a);
}
