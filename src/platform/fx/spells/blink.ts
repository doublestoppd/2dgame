// Blink: here, then there. The hero folds up into a line and the line into a
// point; the point skips across as a row of lozenges; there it opens into a
// line again and the line into him. An after-image stays behind for a moment.

import { PLAYER } from '../../../core/config';
import type { Facing } from '../../../core/movement';
import { drawSprite } from '../../art';
import type { Pix } from '../../art/draw';
import { on, type Fx } from '../core';
import { inkOf, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { sweep } from './tools';

const W = '#ffffff';
const L = '#c4fbff';
const M = '#4fe0f0';
const D = '#1f7f9c';
const LIGHT = '#8ff0ff';
const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };

function lozenge(p: Pix, cx: number, cy: number, r: number, fill: string | null, rim: string, edge: string): void {
  for (let y = -r - 1; y <= r + 1; y++) {
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.abs(x) + Math.abs(y);
      if (d === r + 1) p.px(cx + x, cy + y, edge);
      else if (d >= r - 1 && d <= r) p.px(cx + x, cy + y, rim);
      else if (d < r - 1 && fill) p.px(cx + x, cy + y, fill);
    }
  }
}
/** A lozenge that is there at once and closes to nothing. */
defineFx('loz', 17, 17, 6, (p, f) => lozenge(p, 8, 8, [5, 5, 4, 3, 2, 1][f]!, f < 1 ? W : f < 3 ? M : null, f < 3 ? W : M, D));
/** The same, lying on the floor and opening: the mark of a landing. */
defineFx('lozmark', 31, 17, 6, (p, f) => {
  const r = [4, 8, 11, 13, 14, 14][f]!;
  for (let x = -r; x <= r; x++) {
    const h = Math.round((r - Math.abs(x)) * 0.5);
    if (f > 3 && (x + r) % 3 === 0) continue;
    for (const s of [-1, 1]) {
      p.px(15 + x, 8 + s * h, f < 2 ? W : f < 4 ? L : M);
      if (f < 3) p.px(15 + x, 8 + s * Math.max(0, h - 1), M);
    }
  }
});

const SPLIT: Spray = { ramp: RAMPS.blink, shape: 'cross', speed: [20, 70], up: [0, 20], z: [4, 10], grav: 0, drag: 0.04, life: [12, 24], size: [3, 1], layer: 'over' };

/** Widths of a body of 16 pixels that folds up, a frame each two ticks. */
const FOLD = [16, 11, 6, 3, 1] as const;
const FOLDED = FOLD.length * 2;

/** The hero as a flat shape, `w` pixels wide and drawn out upwards by as much as he is squeezed. */
function shape(ctx: CanvasRenderingContext2D, face: number, x: number, y: number, w: number, tint: string, more = 0): void {
  drawSprite(ctx, 'hum:hero', face, x, y, { tint, grow: [w - 16, Math.round((16 - w) * 0.7) + more] });
}

on('blink', (e, fx, g) => {
  const face = DIR[g.p.facing] * 2;
  const x0 = Math.round(e.x - PLAYER.hitboxW / 2) - PLAYER.hitboxOffsetX;
  const y0 = Math.round(e.y - PLAYER.hitboxH / 2) - PLAYER.hitboxOffsetY;
  const ox = Math.round(e.tx - e.x);
  const oy = Math.round(e.ty - e.y);
  const len = Math.hypot(ox, oy);
  const open = FOLDED - 5;
  fx.gone = fx.now + open + 4;
  // (He is safe for a moment, but he is not to vanish again just as he has come.)
  fx.steady = fx.gone + 14;
  // Folding away here, unfolding there.
  fx.act(open + 9, null, (ctx, cx, cy, t) => {
    if (t < FOLDED) {
      const w = FOLD[t >> 1]!;
      shape(ctx, face, x0 - cx, y0 - cy, w, t < 2 ? W : t < 6 ? L : M);
      if (t < 4) drawSprite(ctx, 'hum:hero', face, x0 - cx, y0 - cy, { grow: [w - 16, Math.round((16 - w) * 0.7)], alpha: 0.5 });
    }
    const u = t - open;
    if (u < 0) return;
    if (u < 6) shape(ctx, face, Math.round(g.p.x) - PLAYER.hitboxOffsetX - cx, Math.round(g.p.y) - PLAYER.hitboxOffsetY - cy, [1, 4, 9, 14, 18, 16][u]!, W, u < 3 ? 5 : 0);
  });
  // The point that crosses: lozenges, near to far, the last the largest.
  const n = Math.max(2, Math.round(len / 11));
  for (let i = 1; i < n; i++) fx.play('loz', e.x + (ox * i) / n, e.y + (oy * i) / n - 3, { every: 2, delay: 3 + Math.round((i / n) * 6), layer: 'over' });
  // The twin marks: near, then far.
  fx.play('lozmark', e.x, e.y + 4, { every: 3, layer: 'floor' });
  fx.play('lozmark', e.tx, e.ty + 4, { every: 3, delay: open, layer: 'floor' });
  fx.light(e.x, e.y, 26, 8, LIGHT, 14);
  fx.later(open, () => {
    fx.spray(SPLIT, 9, e.tx, e.ty + 3);
    fx.light(e.tx, e.ty, 32, 10, LIGHT, 16);
  });
  // Who he was a moment ago, a hollow shape that thins out from the feet.
  fx.act(46, null, (ctx, cx, cy, t) => {
    if (t < FOLDED + 2 || (t > 36 && t % 4 < 2)) return;
    outline(ctx, fx, face, x0 - cx, y0 - cy, t < 24 ? RAMPS.blink[2]! : RAMPS.blink[3]!);
  }, 'floor');
});
/** Only the rim of the hero's shape. */
let rim: CanvasRenderingContext2D | null = null;
function outline(ctx: CanvasRenderingContext2D, _fx: Fx, face: number, x: number, y: number, color: number): void {
  if (!rim) {
    const c = document.createElement('canvas');
    c.width = c.height = 18;
    rim = c.getContext('2d')!;
  }
  rim.globalCompositeOperation = 'source-over';
  rim.clearRect(0, 0, 18, 18);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]] as const) drawSprite(rim, 'hum:hero', face, dx, dy, { tint: inkOf(color) });
  rim.globalCompositeOperation = 'destination-out';
  drawSprite(rim, 'hum:hero', face, 1, 1);
  ctx.drawImage(rim.canvas, x - 1, y - 1);
}

// It strikes a lattice he stands against: lozenges close over it and it is gone.
on('clear', (e, fx) => {
  if (e.kind !== 'blink' || !e.actor) return;
  sweep(fx, e.actor, 'blink', (x, y) => {
    fx.play('loz', x, y - 4, { every: 3, layer: 'over' });
    fx.play('lozmark', x, y, { every: 3, layer: 'floor' });
    fx.spray(SPLIT, 6, x, y - 2);
    fx.light(x, y - 4, 28, 8, LIGHT, 16);
  });
});
/** The same lozenge as it breaks: four corners that drift apart. */
defineFx('lozcrack', 17, 17, 4, (p, f) => {
  const d = f + 1;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) for (let i = 0; i <= 4 - f; i++) {
    p.px(8 + sx * (i + d), 8 + sy * (4 - i + d), f < 2 ? W : M);
    if (f < 3) p.px(8 + sx * (i + d - 1), 8 + sy * (4 - i + d), f < 1 ? M : D);
  }
});
// Nowhere to go: the point runs out, breaks on the near side of what is there, and he is thrown back a little.
on('fizzle', (e, fx) => {
  if (e.kind !== 'blink') return;
  const x = e.x + e.dx * 2;
  const y = e.y + e.dy * 2 - 3;
  fx.play('loz', x - e.dx * 3, y - e.dy * 3, { every: 1, layer: 'over' });
  fx.play('loz', x, y, { every: 1, delay: 2, layer: 'over' });
  fx.later(5, () => {
    fx.play('lozcrack', x, y, { every: 3, layer: 'over' });
    fx.spray(SPLIT, 5, x, y + 3, -e.dx, -e.dy);
    fx.jolt(-e.dx, -e.dy, 0.8);
  });
});
