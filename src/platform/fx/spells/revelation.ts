// Revelation: an eye opens, and what it sees spreads as a ring over the whole
// picture. Whatever is hidden answers when the ring reaches it, each thing at
// its own moment, so one can see where to look. When the sight fades, the ring
// comes home.

import { spellFrame } from '../../art/spellanim';
import { WARN } from '../../../game/looks';
import { drawSprite, spriteSize } from '../../art';
import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { always, on, paint, type Fx } from '../core';
import { inkOf, RAMPS, ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { COME, partOf, sweep } from './tools';

const W = '#ffffff';
const L = '#ffe3f0';
const M = '#ffb8d8';
const D = '#c2648f';
const LIGHT = '#ffd0e6';

/** The eye over the hero's head: a slit, wide open, a gleam in it, a slit. */
defineFx('eye', 33, 21, 8, (p, f) => {
  const open = [0.12, 0.6, 1, 1, 1, 0.9, 0.45, 0.1][f]!;
  const cx = 16;
  const cy = 10;
  for (const [c, o] of [[D, 1], [W, 0]] as const) {
    for (let x = -13; x <= 13; x++) {
      const h = Math.max(o ? 0 : 0.4, open * 7.2 * Math.pow(1 - (x / 13.6) ** 2, 0.8));
      const y = Math.round(h);
      if (o) p.rect(cx + x, cy - y - 1, 1, y * 2 + 3, D);
      else {
        // White lids, a pale ball between them.
        p.rect(cx + x, cy - y, 1, y * 2 + 1, '#fff6fa');
        p.px(cx + x, cy - y, M);
        p.px(cx + x, cy + y, c === W ? M : c);
      }
    }
  }
  if (open > 0.5) {
    const r = open * 4.6;
    p.ell(cx + 0.5, cy + 0.5, r, r, D);
    p.ell(cx + 0.5, cy + 0.5, r - 1, r - 1, M);
    p.ell(cx + 0.5, cy + 0.5, 1.8, 1.8, '#5a2440');
    p.rect(cx - 2, cy - 2, 2, 2, W);
  }
  // Lashes of light when it is widest.
  if (f === 2 || f === 3) for (const [x, y, dx, dy] of [[16, 1, 0, -1], [7, 3, -1, -1], [25, 3, 1, -1], [16, 19, 0, 1], [7, 17, -1, 1], [25, 17, 1, 1]] as const) for (let i = 0; i < 2 + (f === 2 ? 1 : 0); i++) p.px(x + dx * i, y + dy * i, W);
});
/** Four long points of light that open and close: something is here. */
defineFx('glint', 21, 21, 7, (p, f) => {
  const r = [3, 9, 10, 8, 6, 4, 2][f]!;
  for (const [c, o] of [[D, 1], [f < 3 ? W : L, 0]] as const) {
    for (let i = 0; i <= r; i++) {
      const w = i < r * 0.35 ? 1 : 0;
      for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) {
        const s = w + o;
        p.rect(10 + x - (x === 0 ? s : o), 10 + y - (y === 0 ? s : o), 1 + (x === 0 ? s : o) * 2, 1 + (y === 0 ? s : o) * 2, c);
      }
    }
  }
  if (f < 3) p.ell(10.5, 10.5, 2.5, 2.5, W);
  if (f > 2) for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) p.px(10 + x * (f + 1), 10 + y * (f + 1), M);
});
/** A small one of the same. */
defineFx('gleam', 7, 7, 5, (p, f) => {
  const r = [1, 3, 3, 2, 1][f]!;
  for (let i = 0; i <= r; i++) for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) p.px(3 + x, 3 + y, f < 3 && i < 2 ? W : M);
});
/** The outline of a tile walked round by dashes. */
defineFx('outline', 20, 20, 8, (p, f) => {
  const s = f < 2 ? 0 : 1;
  for (let i = 0; i < 72; i++) {
    const [x, y] = i < 18 ? [i, 0] : i < 36 ? [18, i - 18] : i < 54 ? [54 - i, 18] : [0, 72 - i];
    if ((i + f * 2) % 6 < (f > 5 ? 1 : f > 3 ? 2 : 4)) p.px(1 + x - (x === 18 ? s : 0), 1 + y - (y === 18 ? s : 0), f < 3 ? W : (i >> 2) % 2 ? M : L);
  }
});

const RISE: Spray = { ramp: RAMPS.revelation, shape: 'cross', speed: [2, 12], up: [10, 26], grav: -6, drag: 0.3, life: [18, 36], size: [3, 1], jitter: 8, layer: 'over' };

/** Everything in the picture that only Revelation shows: its places, whether it covers a tile, and whose it is. */
interface Hidden { x: number; y: number; tile: boolean; a: Actor }
function hidden(g: Game): Hidden[] {
  const out: Hidden[] = [];
  const add = (x: number, y: number, tile: boolean, a: Actor): void => {
    if (out.length < 24 && x > g.cam.x - 4 && x < g.cam.x + VIEW_W + 4 && y > g.cam.y - 4 && y < g.cam.y + VIEW_H + 4) out.push({ x, y, tile, a });
  };
  const waits = (a: Actor): boolean => String(a.props.cond ?? '').includes('revealed');
  for (const a of g.actors) {
    if (a.remove || a.dead) continue;
    if (a.type === 'patch') {
      if (waits(a)) for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) add(x + 8, y + 8, true, a);
    } else if (a.d.veiled === true || a.def?.ghost === true || (a.type === 'obstacle' && a.props.weak === 'revelation') || waits(a)) add(a.x + a.w / 2, a.y + a.h / 2, a.w === TILE && a.h === TILE, a);
  }
  return out;
}

/** An eye that finds nothing: it looks to one side, to the other, and closes slowly. */
defineFx('eye:seeks', 33, 21, 16, (p, f) => {
  const open = [0.12, 0.6, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.75, 0.6, 0.4, 0.2, 0.1][f]!;
  const look = [0, 0, 0, -5, -6, -6, -3, 3, 6, 6, 5, 2, 0, 0, 0, 0][f]!;
  for (let x = -13; x <= 13; x++) {
    const h = Math.round(Math.max(0.4, open * 7.2 * Math.pow(1 - (x / 13.6) ** 2, 0.8)));
    p.rect(16 + x, 10 - h - 1, 1, h * 2 + 3, D);
    p.rect(16 + x, 10 - h, 1, h * 2 + 1, '#fff6fa');
    p.px(16 + x, 10 - h, M);
    p.px(16 + x, 10 + h, M);
  }
  if (open < 0.5) return;
  const r = open * 4.2;
  p.ell(16.5 + look, 10.5, r, r, D);
  p.ell(16.5 + look, 10.5, r - 1, r - 1, M);
  p.ell(16.5 + look, 10.5, 1.8, 1.8, '#5a2440');
  p.rect(14 + look, 8, 2, 2, W);
});

const PINK = ramp('#ffb8d8', '#ffa6cd', '#e88fba', '#c2648f');
const LIFE = 44;
const FAR = 150;
/** The same curve as the rings of the core, so that things answer exactly as it passes. */
const reached = (d: number): number => Math.round((1 - Math.sqrt(1 - Math.min(0.999, d / FAR))) * LIFE);

/** Something has just given way to the sight (its event comes in the same frame). */
let cleared: { g: Game | null; tick: number } = { g: null, tick: -99 };
on('reveal', (e, fx, g) => {
  const x = fx.heroX;
  const y = fx.heroY - 4;
  const over = (): { x: number; y: number } => ({ x: fx.heroX, y: Math.max(g.cam.y + 12, fx.heroY - 26) });
  const wait = 5;
  const all = hidden(g);
  fx.light(x, y, 40, 60, LIGHT, 22);
  if (all.length === 0 && (cleared.g !== g || e.tick - cleared.tick > 3)) {
    // Nothing is hidden here: the ring gives up half way and comes down as dots, and the eye has looked for nothing.
    fx.play('eye:seeks', x, y - 22, { every: 4, layer: 'over', at: over });
    const far = 52;
    fx.later(wait, () => fx.ring(x, y, 6, far, 20, PINK, { thick: 5, flat: 0.92 }));
    fx.later(wait + 13, () => {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        fx.spray(CRUMB, 1, x + Math.cos(a) * far * 0.93, y + Math.sin(a) * far * 0.86);
      }
    });
    return;
  }
  fx.play('eye', x, y - 22, { every: 3, layer: 'over', at: over });
  // (Under the shots, which are always seen; it is thin over whoever it passes.)
  fx.later(wait, () => {
    fx.ring(x, y, 6, FAR, LIFE, PINK, { thick: 5, flat: 0.92 });
    fx.ring(x, y, 6, FAR, LIFE, RAMPS.revelation, { thick: 2, flat: 0.92 });
  });
  const when = (h: Hidden): number => wait + reached(Math.hypot(h.x - x, (h.y - y) / 0.92));
  for (const h of all) fx.later(when(h), () => answer(fx, h));
  // Nothing is seen of a thing before the ring is there; then it comes in out of the air.
  for (const a of new Set(all.map((h) => h.a))) {
    if (a.team === 'enemy' || a.d.veiled === true || a.type === 'obstacle' || (a.type !== 'patch' && a.sprite === '')) continue;
    const own = all.filter((h) => h.a === a);
    const end = Math.max(...own.map(when)) + COME * 2;
    const patch = a.type === 'patch';
    const id = patch ? (a.props.tile === 'bridge_v' ? 'hidden:bridge_v' : 'hidden:bridge') : a.sprite;
    // (Only bridges have a picture of their own; other ground is there at once.)
    if (patch && Number(a.props.terrain ?? 0) !== 0) continue;
    const size = spriteSize(id);
    fx.hide(a, end);
    fx.act(end, null, (ctx, cx, cy, t) => {
      for (const h of own) {
        const k = t - when(h);
        const px = Math.round((patch ? h.x - 8 : a.x) - cx);
        const py = Math.round((patch ? h.y - 8 : a.y) - cy);
        if (k < 0) {
          if (patch) drawSprite(ctx, id, 0, px, py);
        } else if (k < COME * 2) ctx.drawImage(partOf(id, patch ? 4 : a.frame, k >> 1), 0, 0, size.w, size.h, px, py, size.w, size.h);
        else drawSprite(ctx, id, patch ? spellFrame(id, g.time, 'on') : a.frame, px, py);
      }
    }, 'floor');
  }
});
const CRUMB: Spray = { ramp: PINK, shape: 'dot', speed: [2, 14], z: [3, 6], up: [0, 16], grav: 120, life: [18, 36], size: [2, 1], bounce: 0.3, solid: true };
function answer(fx: Fx, h: { x: number; y: number; tile: boolean }): void {
  if (h.tile) fx.play('outline', h.x, h.y, { every: 4 });
  // (The star stands over the thing, not on it.)
  fx.play('glint', h.x + 5, h.y - 7, { every: 2, layer: 'over' });
  fx.spray(RISE, 2, h.x, h.y);
  fx.light(h.x, h.y, 22, 8, LIGHT, 20);
}

// Its last seconds: a thin frame round the picture that runs out from the corners to the middle of each side. (Nothing
// flashes; what is about to go blinks by itself.)
paint('over', (ctx, _cx, _cy, _fx, g) => {
  if (g.revealT <= 0 || g.revealT >= WARN) return;
  const k = g.revealT / WARN;
  const w = Math.round((VIEW_W * k) / 2);
  const h = Math.round((VIEW_H * k) / 2);
  for (const [c, o, t] of [[PINK[1]!, 0, 2], [PINK[3]!, 2, 1]] as const) {
    ctx.fillStyle = inkOf(c);
    ctx.fillRect(VIEW_W / 2 - w, o, w * 2, t);
    ctx.fillRect(VIEW_W / 2 - w, VIEW_H - o - t, w * 2, t);
    ctx.fillRect(o, VIEW_H / 2 - h, t, h * 2);
    ctx.fillRect(VIEW_W - o - t, VIEW_H / 2 - h, t, h * 2);
  }
});

// For as long as it lasts: now and then an edge of one of them catches the light.
let spots: { x: number; y: number }[] = [];
always((fx, g) => {
  if (g.revealT <= 0) return;
  if (fx.now % 45 === 0) spots = hidden(g);
  const beat = g.revealT < 2 ? 7 : 13;
  if (fx.now % beat !== 0 || spots.length === 0) return;
  const s = spots[Math.floor(fx.r() * spots.length)]!;
  const [x, y] = fx.r() < 0.5 ? [s.x + (fx.r() < 0.5 ? -7 : 7), s.y + fx.rr(-7, 7)] : [s.x + fx.rr(-7, 7), s.y + (fx.r() < 0.5 ? -7 : 7)];
  fx.play('gleam', x, y, { every: 3, layer: 'over' });
});
on('revealend', (_e, fx, g) => {
  fx.ring(fx.heroX, fx.heroY - 4, 90, 5, 22, PINK, { thick: 3, flat: 0.92, layer: 'over' });
  for (const h of hidden(g)) fx.spray(RISE, 2, h.x, h.y);
});

on('clear', (e, fx, g) => {
  if (e.kind !== 'revelation' || !e.actor) return;
  cleared = { g, tick: e.tick };
  sweep(fx, e.actor, 'revelation', (x, y) => {
    fx.play('outline', x, y - 4, { every: 3 });
    fx.play('glint', x, y - 5, { every: 2, layer: 'over' });
    fx.spray(RISE, 5, x, y - 2);
    fx.light(x, y - 4, 30, 10, LIGHT, 24);
  });
});
