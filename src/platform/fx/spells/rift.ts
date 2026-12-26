// Rift: two worlds lie on top of each other, and the picture tears along a
// seam through the hero. The halves slip past one another, magenta on one
// side, teal on the other, dark between them; then they snap together, and it
// is the other world that has closed.

import { VIEW_H, VIEW_W } from '../../../core/config';
import type { FxEvent } from '../../../game/fx/events';
import type { Actor } from '../../../game/types';
import { on, type Fx } from '../core';
import { bodyAt, chips, spellOf, lasting, OWN_HITS, OWN_KILLS } from '../effects/strike';
import { buffer } from '../light';
import { RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { dye, shatter, shrug, sweep } from './tools';

OWN_HITS.add('rift');
OWN_KILLS.add('rift');

const W = '#ffffff';
const A = ['#ffe0f4', '#f07ac8', '#d0389a', '#7c2468', '#3c1440'] as const;
const B = ['#d8fff6', '#6fe0cf', '#1fb0a0', '#1a6670', '#0f2f3c'] as const;
const VOID = '#140c20';

/** A cut that opens and shuts, painted lying to the right: magenta over it, teal under it. */
defineFx('cut', 34, 14, 6, (p, f) => {
  const [from, to, h] = ([[0.3, 0.7, 1], [0, 1, 4], [0, 1, 5], [0.05, 0.95, 3], [0.2, 0.8, 1.6], [0.35, 0.65, 0.6]] as const)[f]!;
  for (let x = 0; x < 34; x++) {
    const u = x / 33;
    if (u < from || u > to) continue;
    const k = Math.sin(((u - from) / (to - from)) * Math.PI);
    const y = 7 + [0, 1, 0, -1, -1, 0, 1, 1][(x >> 1) & 7]! * 0.8;
    const t = k * h;
    p.rect(x, Math.round(y - t - 1), 1, 2, A[f < 2 ? 1 : 2]);
    p.rect(x, Math.round(y + t), 1, 2, B[f < 2 ? 1 : 2]);
    for (let j = Math.round(y - t + 1); j < Math.round(y + t); j++) p.px(x, j, f < 2 ? W : VOID);
  }
});

/** The cut through a body: no taller than it needs, and soon over. */
defineFx('snip', 20, 10, 4, (p, f) => {
  const [from, to, h] = ([[0, 1, 1.4], [0, 1, 2.6], [0.1, 0.9, 1.6], [0.3, 0.7, 0.4]] as const)[f]!;
  for (let x = Math.round(19 * from); x <= 19 * to; x++) {
    const t = Math.sin(((x / 19 - from) / (to - from)) * Math.PI) * h;
    const y = 5 + [0, 1, 0, -1][(x >> 1) & 3]! * 0.8;
    p.rect(x, Math.round(y - t - 1), 1, 1, A[1]);
    p.rect(x, Math.round(y + t + 1), 1, 1, B[1]);
    p.rect(x, Math.round(y - t), 1, Math.max(1, Math.round(t * 2)), f < 2 ? W : VOID);
  }
});

const DUST_A: Spray = { ramp: RAMPS.riftA, shape: 'cross', speed: [20, 90], spread: 0.6, up: [0, 20], grav: 0, drag: 0.06, life: [18, 40], size: [3, 1], layer: 'over' };
const DUST_B: Spray = { ...DUST_A, ramp: RAMPS.riftB };

/** Offsets of the seam, in steps of 6 pixels: the same crack every time, moved about by where it starts. */
const CRACK = [0, 2, 5, 3, -1, -4, -2, 1, 4, 2, -3, -5, -1, 3, 1, -2] as const;
const seamAt = (y: number, from: number): number => {
  const s = (y + from * 7) / 6;
  const i = Math.floor(s);
  const at = (n: number): number => CRACK[((n % 16) + 16) % 16]!;
  return Math.round(at(i) + (at(i + 1) - at(i)) * (s - i));
};
/** Slip of the halves (up and down) and width of the dark between them, frame by frame. */
const SLIP = [0, 0, 4, 6, 7, 7, 6, 5, 4, 3, 2, 0, -2, 1, 0] as const;
const OPEN = [0, 1, 4, 8, 9, 9, 7, 4, 3, 2, 1, 0, 0, 0, 0] as const;

let half: CanvasRenderingContext2D | null = null;
/** The whole picture tears along an upright seam through (x, y). */
function tear(fx: Fx, x: number, y: number): void {
  const calm = fx.calm;
  const from = Math.floor(fx.rr(0, 40));
  fx.act(SLIP.length * 2, null, (ctx, cx, cy, t) => {
    const f = t >> 1;
    const sx = Math.round(x - cx);
    const sy = Math.round(y - cy);
    // Two frames of a white crack that runs out from him, up and down.
    const far = t < 4 ? 30 + t * 40 : 999;
    const slip = calm ? 0 : SLIP[f]!;
    const open = calm ? Math.min(2, OPEN[f]!) : OPEN[f]!;
    if (slip !== 0 || open > 1) {
      const s = (half ??= buffer());
      s.globalCompositeOperation = 'copy';
      s.drawImage(ctx.canvas, 0, 0);
      const step = 3;
      for (let j = 0; j < VIEW_H; j += step) {
        const m = sx + seamAt(j - sy, from);
        const o = Math.round((open * (1 - Math.abs(j - sy) / (VIEW_H * 1.5))) / 2);
        // Left half down, right half up. (Whatever that uncovers at the edge repeats the last row.)
        const l = Math.max(0, Math.min(VIEW_H - step, j - slip));
        const r = Math.max(0, Math.min(VIEW_H - step, j + slip));
        const lw = Math.max(0, m - o);
        const rx = Math.min(VIEW_W, m + o);
        if (lw > 0) ctx.drawImage(s.canvas, 0, l, lw, step, 0, j, lw, step);
        if (rx < VIEW_W) ctx.drawImage(s.canvas, rx, r, VIEW_W - rx, step, rx, j, VIEW_W - rx, step);
        if (o < 1) continue;
        ctx.fillStyle = VOID;
        ctx.fillRect(lw, j, rx - lw, step);
        ctx.fillStyle = A[1];
        ctx.fillRect(lw - 2, j, 1, step);
        ctx.fillStyle = A[2];
        ctx.fillRect(lw - 1, j, 2, step);
        ctx.fillStyle = B[2];
        ctx.fillRect(rx - 1, j, 2, step);
        ctx.fillStyle = B[1];
        ctx.fillRect(rx + 1, j, 1, step);
      }
      // Stars in the dark between.
      ctx.fillStyle = W;
      for (let i = 0; i < 9; i++) {
        const j = (i * 37 + from * 5) % VIEW_H;
        const o = Math.floor((open * (1 - Math.abs(j - sy) / (VIEW_H * 1.5))) / 2) - 1;
        if (o > 0) ctx.fillRect(sx + seamAt(j - sy, from) + ((i * 5) % (o * 2)) - o, j, 1, 1);
      }
    }
    if (t < 4 || (f > 9 && f < 13)) {
      // The crack as it starts, and the weld as it shuts.
      for (let j = Math.max(0, sy - far); j < Math.min(VIEW_H, sy + far); j += 2) {
        const m = sx + seamAt(j - sy, from);
        if (f > 11 && (j >> 1) % 3 === 0) continue;
        ctx.fillStyle = A[1];
        ctx.fillRect(m - 2, j, 2, 2);
        ctx.fillStyle = B[1];
        ctx.fillRect(m + 1, j, 2, 2);
        ctx.fillStyle = W;
        ctx.fillRect(m, j, f === 12 ? 1 : 2, 2);
      }
    }
  }, 'over');
}

/** From the middle of the hero to the seam: half of him, half its width, and the most it strays. */
const BESIDE = 19;
on('rift', (e, fx, g) => {
  const { x, y } = e;
  // Beside him, never through him; on the side where fewer stand.
  const crowd = (s: number): number => g.actors.reduce((n, a) => n + (a.team === 'enemy' && !a.off && !a.remove && Math.abs(a.x + a.w / 2 - x - s * BESIDE) < 16 ? 1 : 0), 0);
  const ahead = g.p.facing === 'left' ? -1 : 1;
  const side = crowd(-ahead) < crowd(ahead) ? -ahead : ahead;
  tear(fx, x + side * BESIDE, y - 4);
  fx.light(x, y, 30, 60, '#e8b0ff', 24);
  fx.later(20, () => {
    // It snaps shut: a jolt of the two colours, dust thrown out to both sides.
    fx.split(3, 12);
    fx.ring(x, y + 2, 4, 44, 16, RAMPS.riftA, { thick: 3, flat: 0.75 });
    fx.ring(x, y + 2, 2, 38, 18, RAMPS.riftB, { thick: 3, flat: 0.75 });
    fx.spray(DUST_A, 9, x, y, -1, 0);
    fx.spray(DUST_B, 9, x, y, 1, 0);
  });
});

// Ground and things that belong to one world only: their two halves slide apart, or together.
on(['appear', 'vanish'], (e, fx) => {
  const a = e.actor;
  if (!a || !/phase:/.test(String(a.props.cond ?? '')) || !fx.seen(e.x, e.y)) return;
  const come = e.name === 'appear';
  const tiles: [number, number][] = [];
  for (let y = a.y; y < a.y + a.h && tiles.length < 12; y += 16) for (let x = a.x; x < a.x + a.w && tiles.length < 12; x += 16) tiles.push([x, y]);
  fx.act(40, null, (ctx, cx, cy, t0) => {
    const t = t0 - 20;
    if (t < 0) return;
    const d = Math.round((come ? 1 - t / 20 : t / 20) * 8);
    for (const [x, y] of tiles) {
      const px = Math.round(x - cx);
      const py = Math.round(y - cy);
      for (const [c, o] of [[A[1], -d], [B[1], d]] as const) {
        ctx.fillStyle = c;
        for (let i = t % 2; i < 16; i += 2) {
          ctx.fillRect(px + i + o, py, 1, 1);
          ctx.fillRect(px + i + o, py + 15, 1, 1);
          ctx.fillRect(px + o, py + i, 1, 1);
          ctx.fillRect(px + 15 + o, py + i, 1, 1);
        }
      }
    }
  });
});

// ------------------------------------------------------------- creatures
/** The body as it is in both worlds: two of it, that slide out of each other and back. */
function doubled(fx: Fx, a: Actor, life: number): void {
  fx.act(life, null, (ctx, cx, cy, _t, k) => {
    if (a.dead || a.remove || a.off || a.type === 'boss') return;
    const b = bodyAt(a);
    const d = Math.round(Math.sin(Math.min(1, k * 1.1) * Math.PI) * 8);
    if (d < 1) return;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(dye(a.sprite, a.frame, b.flip, A), Math.round(b.x - d - cx), Math.round(b.y - cy));
    ctx.drawImage(dye(a.sprite, a.frame, b.flip, B), Math.round(b.x + d - cx), Math.round(b.y - cy));
    ctx.globalAlpha = 1;
  }, 'floor');
}
on('hit', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'rift' || !a) return;
  fx.recoil(a, e.dx, e.dy, e.power);
  fx.play('snip', a.x + a.w / 2, a.y + a.h / 2 - 2, { every: 2, turn: 1, layer: 'over' });
  fx.spray(DUST_A, 4, e.x, e.y, -1, 0);
  fx.spray(DUST_B, 4, e.x, e.y, 1, 0);
  if (!a.dead) doubled(fx, a, 26);
});
on('kill', (e: FxEvent, fx, g) => {
  const a = e.actor!;
  if (spellOf(g) !== 'rift') return;
  const b = bodyAt(a);
  const x = b.x + b.size / 2;
  const foot = b.y + b.size;
  const wait = 8;
  const life = 34;
  lasting(e, wait + 24);
  const two = [dye(a.sprite, a.frame, b.flip, A), dye(a.sprite, a.frame, b.flip, B)] as const;
  // Cut down the middle; each world keeps its half.
  const h = b.size >> 1;
  fx.act(wait + life * 0.5, null, (ctx, cx, cy, t0) => {
    const t = Math.max(0, t0 - wait);
    const d = Math.round(Math.sqrt(t) * 3.2);
    ctx.drawImage(two[0], 0, 0, h, b.size, Math.round(b.x - d - cx), Math.round(b.y + (d >> 1) - cy), h, b.size);
    ctx.drawImage(two[1], h, 0, h, b.size, Math.round(b.x + h + d - cx), Math.round(b.y - (d >> 1) - cy), h, b.size);
    if (t0 < wait) {
      ctx.fillStyle = W;
      ctx.fillRect(Math.round(x - 1 - cx), Math.round(b.y - 4 - cy), 2, b.size + 6);
    }
  });
  fx.later(wait + life * 0.5, () => {
    const d = Math.round(Math.sqrt(life * 0.5) * 3.2);
    const cutOut = (img: HTMLCanvasElement, sx: number): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = h;
      c.height = b.size;
      c.getContext('2d')!.drawImage(img, -sx, 0);
      return c;
    };
    shatter(fx, cutOut(two[0], 0), b.x - d, b.y + (d >> 1), -1, 0, { cut: [2, 4], along: 30, around: 26, up: [10, 40], grav: 0, life: 24 });
    shatter(fx, cutOut(two[1], h), b.x + h + d, b.y - (d >> 1), 1, 0, { cut: [2, 4], along: 30, around: 26, up: [10, 40], grav: 0, life: 24 });
    chips(fx, e.mat, a, x, foot, 0, 0, 0.7);
  });
  fx.light(x, foot - 8, 30, 10, '#e8b0ff', 20);
});

// ------------------------------------------------------------- what it works on
on('clear', (e, fx) => {
  if (e.kind !== 'rift' || !e.actor) return;
  sweep(fx, e.actor, 'rift', (x, y) => {
    fx.play('cut', x, y - 4, { every: 3, turn: 1, layer: 'over' });
    fx.spray(DUST_A, 5, x, y - 3, -1, 0);
    fx.spray(DUST_B, 5, x, y - 3, 1, 0);
    fx.light(x, y - 4, 28, 10, '#e8b0ff', 20);
  });
});
// The other world is full just here: the seam opens a hand's breadth, bites, and is shut again.
on('fizzle', (e, fx) => {
  if (e.kind !== 'rift') return;
  const x = fx.heroX;
  const y = fx.heroY - 6;
  // (In front of him, so that he is seen.)
  fx.play('cut', x + e.dx * 13, y + e.dy * 13, { every: 2, turn: 1, layer: 'over' });
  fx.later(8, () => {
    fx.spray(DUST_A, 4, x, y, -1, 0);
    fx.spray(DUST_B, 4, x, y, 1, 0);
    fx.jolt(0, 1, 0.8);
  });
});
on('resist', (e, fx) => {
  if (e.kind !== 'rift') return;
  shrug(fx, e.actor, 2);
  fx.play('snip', e.x, e.y, { every: 2, turn: turnOf(e.dy, e.dx) });
  fx.spray(DUST_A, 3, e.x, e.y, -1, 0);
  fx.spray(DUST_B, 3, e.x, e.y, 1, 0);
});
