// Echo: he leaves himself standing there. It steps out of him to one side,
// and back to its place; it strikes when he strikes, a breath later for the
// ear; it closes from the feet up and is a thin line, then nothing. Hurt, it splinters; broken, it bursts. Blue
// and ivory, and never a flash. The figure itself: render.ts, drawEcho.
//
// Also what it works on: bells, and ways that stay open.

import { PLAYER } from '../../../core/config';
import { bellsOf } from '../../../game/bells';
import type { FxEvent } from '../../../game/fx/events';
import type { Game } from '../../../game/game';
import { drawSprite } from '../../art';
import { on, type Fx } from '../core';
import { RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { defineImpact } from '../effects/strike';
import { legsOf, onLeg } from './lightning';
import { dye, shatter } from './tools';

defineImpact('echo', '#ffffff', '#ffe9b0', '#27407e');

const [IVORY, BLUE] = ['#ffe9b0', '#27407e'];
const LIGHT = '#ffe9b0';
const DIR = { down: 0, up: 2, left: 4, right: 6 } as Record<string, number>;

const MOTE: Spray = { ramp: RAMPS.echo, shape: 'cross', speed: [2, 10], up: [16, 30], z: [2, 12], grav: -8, drag: 0.04, life: [26, 40], size: [3, 1], jitter: 6 };
const RUN: Spray = { ramp: RAMPS.echo, shape: 'cross', speed: [0, 6], up: [0, 6], z: [6, 14], grav: 0, life: [10, 18], size: [3, 1], jitter: 3 };

on('echo_cast', (e, fx) => {
  // A pale after-image goes the other way than the figure itself (render.ts, drawEcho).
  const f = DIR[e.kind] ?? 0;
  const x = e.x - PLAYER.hitboxW / 2 - PLAYER.hitboxOffsetX - 1;
  const y = e.y - PLAYER.hitboxH / 2 - PLAYER.hitboxOffsetY - 1;
  if (!fx.calm) fx.ghost('echo:hero', f, x, y, RAMPS.echo.slice(1, 3), 16, { vx: e.kind === 'left' ? 40 : -40, layer: 'floor' });
  fx.ring(e.x, e.y + 5, 4, 20, 20, RAMPS.echo.slice(1), { flat: 0.45, layer: 'floor' });
  fx.spray(MOTE, 4, e.x, e.y + 4);
  fx.light(e.x, e.y, 26, 18, LIGHT, 18);
});

on('echo_strike', (e, fx) => {
  fx.play('sweep:echo', e.x, e.y - 3, { every: 2, turn: turnOf(e.dx, e.dy), held: true });
  // (The ear gets it a breath after his own.)
  fx.later(3, () => fx.sound('echo_strike'));
  if (!e.actor || fx.calm) return;
  // Both met the same thing: a thread of light between the two of them, for four frames.
  const { x: x0, y: y0 } = e;
  fx.act(4, null, (ctx, cx, cy, t) => {
    const x1 = fx.heroX;
    const y1 = fx.heroY - 4;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      if ((i + t) % 4 === 3) continue;
      ctx.fillStyle = t < 2 ? '#ffffff' : IVORY!;
      ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - cx), Math.round(y0 - 2 + ((y1 - y0 + 2) * i) / n - cy), 1, 1);
    }
  }, 'over');
});

/** The figure closes from its feet upward; what is left is a thin line at its head. */
function close(fx: Fx, e: FxEvent, life: number): void {
  const f = DIR[e.dy > 0 ? 'down' : e.dy < 0 ? 'up' : e.dx < 0 ? 'left' : 'right']!;
  const x = Math.round(e.x - PLAYER.hitboxW / 2) - PLAYER.hitboxOffsetX;
  const y = Math.round(e.y - PLAYER.hitboxH / 2) - PLAYER.hitboxOffsetY;
  fx.act(life, null, (ctx, cx, cy, _t, k) => {
    const left = Math.max(0, Math.round(17 * (1 - k * 1.25)));
    const px = x - Math.round(cx);
    const py = y - Math.round(cy);
    if (left > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px - 1, py - 1, 18, left);
      ctx.clip();
      drawSprite(ctx, 'echo:hero', f, px - 1, py - 1);
      ctx.restore();
    }
    const w = left > 0 ? 12 : Math.max(2, Math.round((1 - k) * 60));
    ctx.fillStyle = BLUE!;
    ctx.fillRect(px + 8 - (w >> 1) - 1, py + Math.max(1, left), w + 2, 2);
    ctx.fillStyle = left > 0 ? IVORY! : '#ffffff';
    ctx.fillRect(px + 8 - (w >> 1), py + Math.max(1, left), w, 1);
  });
}

/** Splinters of it, light first. */
const SPLINTER: Spray = { ramp: RAMPS.echo, shape: 'chip', speed: [30, 80], spread: 0.9, up: [20, 60], z: [6, 14], grav: 300, drag: 0.1, life: [16, 30], size: [2.4, 1], bounce: 0.3 };
on('echo_hurt', (e, fx) => {
  fx.play('impact:echo', e.x - e.dx * 9, e.y - 2 - e.dy * 9, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
  fx.spray(SPLINTER, 4 + Math.round(e.power * 2), e.x, e.y + 4, e.dx, e.dy);
  fx.light(e.x, e.y, 24, 4, LIGHT, 10);
  fx.sound('echo_hurt');
});

/** It goes to pieces: a held breath in white, then the figure bursts, a cracked ring on the floor, and the last light runs home to him. */
function broken(e: FxEvent, fx: Fx): void {
  const f = DIR[e.dy > 0 ? 'down' : e.dy < 0 ? 'up' : e.dx < 0 ? 'left' : 'right']!;
  const x = Math.round(e.x - PLAYER.hitboxW / 2) - PLAYER.hitboxOffsetX - 1;
  const y = Math.round(e.y - PLAYER.hitboxH / 2) - PLAYER.hitboxOffsetY - 1;
  const hold = fx.calm ? 0 : 4;
  if (hold > 0) fx.act(hold, null, (ctx, cx, cy, t) => ctx.drawImage(dye('echo:hero:1', f, false, t < 2 ? ['#ffffff'] : ['#ffffff', IVORY!]), x - Math.round(cx) + (t % 2 ? 1 : -1), y - Math.round(cy)), 'mid');
  shatter(fx, dye('echo:hero', f, false, ['#ffffff', IVORY!, '#a9c0f2', '#6f8cd8', BLUE!]), x, y, 0, 0, { cut: [4, 5], along: 0, around: 46, up: [40, 120], grav: 380, life: 40, delay: hold });
  fx.later(hold, () => {
    fx.ring(e.x, e.y + 5, 3, 26, 18, RAMPS.echo, { thick: 2, flat: 0.5, layer: 'floor' });
    fx.spray(SPLINTER, 10, e.x, e.y + 4);
    fx.light(e.x, e.y, 34, 4, LIGHT, 20);
  });
  // What is left of its light comes back to him, and he feels it.
  const n = Math.max(8, Math.min(20, Math.round(Math.hypot(fx.heroX - e.x, fx.heroY - e.y) / 7)));
  fx.act(n + 10, (t) => {
    if (t < 10) return;
    const k = (t - 9) / n;
    fx.spray(RUN, 1, e.x + (fx.heroX - e.x) * k, e.y + (fx.heroY - e.y) * k);
    if (t === n + 9) fx.play('chime', fx.heroX, fx.heroY - 12, { every: 3, layer: 'over', at: () => ({ x: fx.heroX, y: fx.heroY - 12 }) });
  });
  fx.sound('echo_broken');
  fx.later(n + 9, () => fx.sound('echo_lost'));
}

on('echo_gone', (e, fx) => {
  // (Copies of the Choirmaster are another figure: combat/choir.ts.)
  if (e.kind === 'copy') return;
  if (e.kind === 'broken') return broken(e, fx);
  if (e.kind === 'recast') {
    // It runs back to him: a streak of motes, six frames.
    close(fx, e, 8);
    const { x, y } = e;
    fx.act(6, (t) => {
      const k = (t + 1) / 6;
      fx.spray(RUN, 3, x + (fx.heroX - x) * k, y + (fx.heroY - y) * k);
    });
    fx.sound('echo_streak');
    return;
  }
  close(fx, e, 18);
  fx.light(e.x, e.y, 22, 4, LIGHT, 18);
  // (Out of his sight, when he has left the room, it goes without a word.)
  if (e.kind !== 'left' && e.kind !== 'spent') fx.sound('echo_gone');
});

// No room for an echo here: two motes and nothing.
on('fizzle', (e, fx) => {
  if (e.kind === 'echo') fx.spray(MOTE, 2, fx.heroX, fx.heroY);
});

// --------------------------------------------------------------- the statue
// It turns to another: its eyes flash, and a short look runs from them to whomever it watches from now on.
on('guard_look', (e, fx, g) => {
  const a = e.actor;
  if (!a) return;
  fx.ring(e.x, e.y, 2, 9, 10, RAMPS.echo, { thick: 1, layer: 'over' });
  fx.light(e.x, e.y, 20, 4, LIGHT, 22);
  fx.act(24, null, (ctx, cx, cy, t) => {
    const x0 = a.x + 8;
    const y0 = a.y + 5;
    const to = e.kind === 'echo' ? (g.echo ? { x: g.echo.x + PLAYER.hitboxW / 2, y: g.echo.y } : null) : { x: fx.heroX, y: fx.heroY - 4 };
    if (!to) return;
    const l = Math.hypot(to.x - x0, to.y - y0) || 1;
    const head = Math.min(l - 8, (t + 1) * 14);
    for (let i = Math.max(9, (t - 12) * 14); i < head; i += 4) {
      const [x, y] = [Math.round(x0 + ((to.x - x0) * i) / l - cx), Math.round(y0 + ((to.y - y0) * i) / l - cy)];
      ctx.fillStyle = BLUE!;
      ctx.fillRect(x - 1, y - 1, 4, 4);
      ctx.fillStyle = i + 8 > head ? '#ffffff' : IVORY!;
      ctx.fillRect(x, y, 2, 2);
    }
  }, 'over');
});

// ------------------------------------------------------------------- bells
/** Air that trembles beside a bell: two small brackets. */
defineFx('chime', 26, 14, 4, (p, f) => {
  const d = [0, 1, 3, 4][f]!;
  for (const s of [-1, 1]) for (let j = -3 - (f >> 1); j <= 3 + (f >> 1); j++) {
    if (f === 3 && j % 2) continue;
    p.px(13 + s * (8 + d - (Math.abs(j) > 2 ? 1 : 0)) - (s < 0 ? 1 : 0), 7 + j, f < 2 ? '#ffffff' : f === 2 ? IVORY! : '#d9b878');
  }
});
on('bell', (e, fx, g: Game) => {
  if (e.kind === 'tick' || e.kind === 'hood') {
    fx.play('tick', e.x, e.y, { every: 2, layer: 'over' });
    return;
  }
  if (e.kind === 'one') {
    fx.play('chime', e.x, e.y, { every: 3 });
    fx.light(e.x, e.y, 20, 8, LIGHT, 14);
    return;
  }
  // The chord: every bell of the set at once.
  for (const b of e.actor ? bellsOf(g, String(e.actor.props.set ?? '')) : []) {
    const x = b.x + b.w / 2;
    const y = b.y + b.h / 2;
    fx.play('chime', x, y, { every: 4 });
    fx.ring(x, y, 5, 24, 20, RAMPS.echo, { thick: 2, flat: 0.8 });
    fx.spray(MOTE, 5, x, y);
    fx.light(x, y, 34, 12, LIGHT, 30);
  }
});

/** The note runs along the painted lines to what the bells open: a bead with a ring round it. */
on('wire', (e, fx) => {
  if (!e.path || e.kind !== 'line' || e.actor?.type !== 'bell') return;
  const legs = legsOf(e);
  fx.act(Math.ceil(Math.max(0, ...legs.map((l) => l.end))) + 2, (t) => {
    for (const l of legs) {
      if (l.last && t >= l.end && t < l.end + 1) {
        fx.play('chime', l.x1, l.y1, { every: 3 });
        fx.light(l.x1, l.y1, 30, 10, LIGHT, 20);
      }
      if (t < l.at || t >= l.end || t % 4) continue;
      const h = onLeg(l, t);
      if (fx.seen(h.x, h.y)) fx.spray(MOTE, 1, h.x, h.y);
    }
  }, (ctx, cx, cy, t) => {
    for (const l of legs) {
      if (t < l.at || t >= l.end) continue;
      const h = onLeg(l, t);
      const x = Math.round(h.x - cx);
      const y = Math.round(h.y - cy);
      ctx.fillStyle = BLUE;
      ctx.fillRect(x - 3, y - 2, 6, 4);
      ctx.fillRect(x - 2, y - 3, 4, 6);
      ctx.fillStyle = IVORY;
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y - 2, 2, 2);
    }
  }, 'over');
});

/** The pegs go in: a knock of dust at both ends. */
const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [8, 26], up: [6, 16], grav: -4, drag: 0.08, life: [16, 26], size: [3, 1], jitter: 5 };
on('way_kept', (e, fx) => {
  const a = e.actor;
  if (!a) return;
  const long = a.w >= a.h;
  for (const [x, y] of long ? [[a.x + 3, e.y], [a.x + a.w - 3, e.y]] : [[e.x, a.y + 3], [e.x, a.y + a.h - 3]]) {
    fx.spray(DUST, 4, x!, y! + 4);
    fx.spray(MOTE, 2, x!, y!);
  }
});
