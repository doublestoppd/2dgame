// The end of a dungeon, the light of it (what happens: src/game/bossend.ts): the seal that throws him back and breaks,
// the stone that calls, the wand that takes it in, the gateway shut, the ring in the floor, and the way up and out.

import { VIEW_H } from '../../../core/config';
import { gateAt, gateShut, sealed, stoneAt } from '../../../game/bossend';
import { SEAL_INK } from '../../art/seal';
import { drawSprite } from '../../art';
import { always, on } from '../core';
import { RAMPS, ramp, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { RAYS, raysOf, STONE } from './art';
import { dim } from './finds';
import { lighten, darken } from '../../art/draw';

const bands: Record<string, Ramp> = Object.fromEntries(Object.entries(SEAL_INK).map(([d, c]) => [d, ramp('#ffffff', lighten(c, 0.5), c, darken(c, 0.35), '#4b2a78')]));
const bandOf = (d: string): Ramp => bands[d] ?? RAMPS.breach;
const GLOW: Spray = { ramp: STONE, shape: 'dot', speed: [0, 4], up: [10, 20], grav: -2, life: [36, 60], size: [2, 1], sway: 2, jitter: 6, layer: 'over' };
const RISE: Spray = { ramp: STONE, shape: 'dot', speed: [0, 3], up: [16, 34], grav: -4, life: [34, 60], size: [2, 1], sway: 1, jitter: 2, layer: 'over' };
const HOPE: Spray = { ramp: STONE, shape: 'dot', speed: [0, 5], up: [8, 18], grav: -2, life: [50, 90], size: [2, 1], sway: 3, jitter: 4, layer: 'over' };
const SHARDS = (r: Ramp): Spray => ({ ramp: r, shape: 'streak', speed: [60, 150], up: [20, 90], z: [6, 14], grav: 300, drag: 0.1, life: [16, 34], size: [4, 1], layer: 'over' });

// ------------------------------------------------------------- the seal
on('sealed', (e, fx) => {
  const r = bandOf(e.kind);
  fx.ring(e.x, e.y - 6, 8, e.power < 1 ? 18 : 30, e.power < 1 ? 8 : 14, r, { thick: 2, flat: 1, layer: 'over' });
  fx.light(e.x, e.y, 34, 18, '#c77dff', 14);
  if (e.power < 1) return;
  fx.spray({ ...SHARDS(r), speed: [30, 80] }, 6, e.x + e.dx * 10, e.y + e.dy * 10, e.dx, e.dy);
  fx.jolt(e.dx, e.dy, 1);
});
on('unseal', (e, fx) => {
  const r = bandOf(e.kind);
  fx.flash('#e8fff6', 0.35, 8);
  fx.ring(e.x, e.y, 6, 74, 30, r, { thick: 4, flat: 0.8, layer: 'over' });
  fx.later(5, () => fx.ring(e.x, e.y + 14, 6, 56, 26, STONE, { thick: 3, flat: 0.55, layer: 'floor' }));
  fx.spray(SHARDS(r), 12, e.x, e.y);
  // The light comes back into the room.
  fx.light(e.x, e.y, 30, 96, '#d8fff0', 70, { hold: 0.35 });
  for (let i = 0; i < 14; i++) fx.later(10 + i * 4, () => fx.spray(GLOW, 1, e.x + fx.rr(-40, 40), e.y + fx.rr(-4, 40)));
});
always((fx, g) => {
  if (g.dungeonId === '') return;
  for (const a of g.actors) {
    if (a.remove || a.off) continue;
    if (a.type === 'relic' && !gateShut(g, String(a.props.dungeon))) {
      // The open gateway in the wall: its light on the stones round it, and now and then a mote that falls out of it.
      const w = gateAt(a);
      if (fx.seen(w.x, w.y, 16) && a.room === g.room?.id) {
        if (fx.now % 24 === 0) fx.light(w.x, w.y, 24, 27, '#9a5ae0', 26);
        if (fx.now % 22 === 0) fx.spray({ ...GLOW, ramp: RAMPS.breach, up: [4, 12], jitter: 8 }, 1, w.x, w.y);
      }
    }
    if (a.type === 'relic' && a.d.gone !== true) {
      const { x, y } = stoneAt(a);
      if (!fx.seen(x, y, 10)) continue;
      if (sealed(a)) {
        // The chains draw on it: sparks run from the floor into the bands. Its own light is faint, and green.
        if (fx.now % 20 === 0) fx.light(x, y, 11, 13, '#a8f4dc', 22);
        if (fx.now % 14 === 0) fx.spray({ ...GLOW, ramp: RAMPS.breach, up: [6, 14], jitter: 12 }, 1, x, y + 12);
        continue;
      }
      // It calls: a slow pulse, and motes that rise from it.
      if (fx.now % 96 === 0) fx.ring(x, a.y + 12, 3, 24, 40, STONE, { thick: 1, flat: 0.5, layer: 'floor' });
      if (fx.now % 48 === 0) fx.light(x, y, 34, 46, '#8ff0d0', 50, { hold: 0.4 });
      if (fx.now % 16 === 0) fx.spray(GLOW, 1, x, y + 8);
    } else if (a.type === 'wayring' && a.d.lit === true) {
      const x = a.x + a.w / 2;
      const y = a.y + a.h / 2;
      if (!fx.seen(x, y, -20)) continue;
      const t = g.time - Number(a.d.at);
      if (t < 1.15) {
        // Each piece throws up its own light as it comes on.
        const part = Math.floor((t / 1.15) * 8);
        if (fx.now % 3 === 0) { const q = ((part + 0.5) / 8) * Math.PI * 2; fx.spray({ ...RISE, up: [30, 60], life: [16, 30] }, 2, x + Math.sin(q) * 13, y - Math.cos(q) * 13); }
        continue;
      }
      if (fx.now % 48 === 0) fx.light(x, y, 38, 44, '#8ff0d0', 50, { hold: 0.5 });
      if (fx.now % 5 === 0) { const q = fx.rr(0, Math.PI * 2); fx.spray(RISE, 1, x + Math.cos(q) * 14, y + Math.sin(q) * 14); }
    }
  }
});

// ------------------------------------------------------------- the wand takes it in
/** Frames: it comes to him, it is drawn out into the wand, the lights of the others follow, and it is there. */
const COME = 24, DRAWN = 78, FALL_IN = 99, OVER = 150;
on('relic', (e, fx, g) => {
  const have = Math.max(1, g.relics);
  // The tip of the lifted wand.
  const tx = fx.heroX;
  const ty = Math.max(g.cam.y + 20, fx.heroY - 19);
  const from = { x: e.tx, y: e.ty };
  const hang = { x: tx, y: Math.max(g.cam.y + 26, Math.min(g.cam.y + VIEW_H - 60, ty - 25)) };
  const rays = raysOf(STONE, 72);
  const dark = dim(fx, fx.heroX, fx.heroY - 10, FALL_IN + 8);
  fx.light(tx, ty, 40, 84, '#8ff0d0', OVER, { hold: 0.8 });
  fx.ring(from.x, from.y + 14, 4, 34, 20, STONE, { thick: 3, flat: 0.55, layer: 'floor' });
  /** Where the stone is at `t`. */
  const at = (t: number): { x: number; y: number } => {
    const k = Math.min(1, t / COME);
    const s = k * k * (3 - 2 * k);
    return { x: from.x + (hang.x - from.x) * s, y: from.y + (hang.y - from.y) * s - Math.sin(k * Math.PI) * 10 };
  };
  fx.act(OVER, (t) => {
    const s = at(t);
    if (t < COME) { if (t % 2 === 0) fx.spray(GLOW, 1, s.x, s.y); return undefined; }
    if (t < DRAWN && t % 2 === 0) {
      // Threads of its light wind down into the tip, tighter and quicker.
      const a0 = t * 0.55;
      const born = t;
      const wide = 15 - ((t - COME) / (DRAWN - COME)) * 8;
      let n = 0;
      fx.trail(() => {
        const k = n++ / 15;
        if (k > 1 || born > DRAWN) return null;
        const r = wide * Math.sin(Math.min(1, k * 1.15) * Math.PI);
        return { x: s.x + (tx - s.x) * k + Math.cos(a0 + k * 5) * r, y: s.y + (ty - s.y) * k * k + Math.sin(a0 + k * 5) * r * 0.4 };
      }, t % 4 === 0 ? STONE : RAMPS.wand, 7, { width: 2, layer: 'over' });
    }
    if (t >= COME && t < FALL_IN && t % 9 === 0) fx.ring(tx, ty, 26, 4, 14, STONE, { thick: 1, flat: 1, layer: 'over' });
    if (t === FALL_IN) {
      dark.over = true;
      fx.flash('#d8fff0', 0.45, 9);
      fx.play('find:glint', tx, ty, { every: 4, layer: 'over' });
      fx.jolt(0, -1, 2);
      fx.light(tx, ty, 90, 40, '#e8fff6', 40, { hold: 0.4 });
      // The more there are in it, the further it carries.
      for (let i = 0; i < 1 + Math.ceil(have / 2); i++) fx.later(i * 5, () => fx.ring(fx.heroX, fx.heroY + 2, 6, 44 + have * 6 + i * 10, 26, i % 2 ? RAMPS.wand : STONE, { thick: 4, flat: 0.65, layer: 'floor' }));
      for (let i = 0; i < 6 + have * 2; i++) { const q = (i / (6 + have * 2)) * Math.PI * 2; fx.spray({ ...SHARDS(STONE), speed: [70, 130], up: [0, 30], grav: 90, life: [20, 36] }, 1, tx, ty, Math.cos(q), Math.sin(q)); }
      // He stands in it.
      fx.heroMove(24, (h) => ({ white: h < 5 && !fx.calm, y: h < 8 ? -1 : 0 }));
    }
    if (t > FALL_IN && t % 3 === 0) fx.spray(RISE, 1, fx.heroX + fx.rr(-9, 9), fx.heroY + 5);
    return undefined;
  }, (ctx, cx, cy, t) => {
    const s = at(t);
    if (t >= FALL_IN) {
      // The light of the full wand: turning rays, wider with every stone, and a star at the tip.
      const left = OVER - t;
      if (left > 10 || t % 2 === 0) fx.cell(ctx, rays, (t >> 2) % RAYS, tx, ty, 0, left < 14 ? 1 : 0, cx, cy);
      const n = Math.min(4 + have, left >> 1) + ((t >> 2) & 1);
      const X = Math.round(tx - cx);
      const Y = Math.round(ty - cy);
      ctx.fillStyle = have >= 8 ? '#ffe9a8' : '#8ff0d0';
      ctx.fillRect(X - n - 1, Y - 1, n * 2 + 3, 3);
      ctx.fillRect(X - 1, Y - n - 1, 3, n * 2 + 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(X - n, Y, n * 2 + 1, 1);
      ctx.fillRect(X, Y - n, 1, n * 2 + 1);
      ctx.fillRect(X - 1, Y - 1, 3, 3);
      return;
    }
    // The stones that are in it already come out to meet the new one, and go back in with it.
    for (let i = 1; i < have; i++) {
      const out = Math.min(1, Math.max(0, (t - 6 - i * 3) / 14));
      if (out <= 0) continue;
      const back = Math.max(0, (t - DRAWN) / (FALL_IN - DRAWN));
      const r = 27 * out * (1 - back * back);
      const q = (i / have) * Math.PI * 2 + t * 0.045 + back * 2.5;
      const X = Math.round(tx + Math.cos(q) * r - cx);
      const Y = Math.round(ty + Math.sin(q) * r * 0.72 - cy);
      ctx.fillStyle = '#1f1a24';
      ctx.fillRect(X - 2, Y - 3, 5, 7);
      ctx.fillRect(X - 3, Y - 2, 7, 5);
      ctx.fillStyle = '#4fd8b0';
      ctx.fillRect(X - 1, Y - 2, 3, 5);
      ctx.fillRect(X - 2, Y - 1, 5, 3);
      ctx.fillStyle = '#e8fff6';
      ctx.fillRect(X - 1, Y - 1, 1, 2);
    }
    if (t < DRAWN) {
      // The stone itself, smaller and whiter the more of it has gone over.
      const less = Math.max(0, (t - COME) / (DRAWN - COME));
      if (t >= COME) fx.cell(ctx, rays, (t >> 2) % RAYS, s.x, s.y, 0, 0, cx, cy);
      drawSprite(ctx, 'aetherstone', less > 0.5 && !fx.calm && t % 6 < 3 ? 3 : 1 + ((t >> 3) & 1), Math.round(s.x - 8 - cx), Math.round(s.y - 10 - cy), { grow: [-Math.round(less * 12), -Math.round(less * 15)] });
    }
    const X = Math.round(tx - cx);
    const Y = Math.round(ty - cy);
    const n = 1 + Math.floor((t / FALL_IN) * 4) + ((t >> 2) & 1);
    ctx.fillStyle = '#8ff0d0';
    ctx.fillRect(X - n, Y, n * 2 + 1, 1);
    ctx.fillRect(X, Y - n, 1, n * 2 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(X - 1, Y - 1, 3, 3);
  }, 'over');
});

// ------------------------------------------------------------- the gateway is shut
/** The last of its light runs out of the ring in the wall (drawn there: bossend.ts), closes to a thread, and is out. All of it is over before the ring in the floor wakes. */
on('gateway', (e, fx) => {
  const a = e.actor;
  const { x, y } = a ? gateAt(a) : { x: e.x, y: e.y };
  fx.sound('slam');
  fx.later(20, () => {
    // One small star where the thread ends, and a breath of dust and green light from the empty stones.
    fx.play('find:glint', x, y + 8, { every: 3, layer: 'over' });
    fx.ring(x, y + 8, 3, 22, 14, RAMPS.breach, { thick: 2, flat: 1, layer: 'over' });
    fx.light(x, y, 22, 34, '#8ff0d0', 20);
  });
  for (let i = 0; i < 8; i++) fx.later(24 + i * 4, () => fx.spray(HOPE, 1, x + fx.rr(-12, 12), y + fx.rr(-10, 22)));
});

// ------------------------------------------------------------- the ring, and out
on('wayring', (e, fx) => {
  fx.later(69, () => {
    fx.ring(e.x, e.y, 14, 62, 26, STONE, { thick: 3, flat: 0.7, layer: 'floor' });
    fx.light(e.x, e.y, 80, 44, '#8ff0d0', 40, { hold: 0.3 });
    fx.act(40, null, (ctx, cx, cy, t) => column(ctx, Math.round(e.x - cx), Math.round(e.y + 6 - cy), 15, t < 6 ? t / 6 : 1 - (t - 6) / 34), 'over');
  });
});
/** A pillar of light on the ring, `k` of its full strength: dithered, so that whoever stands in it can be seen. */
function column(ctx: CanvasRenderingContext2D, x: number, foot: number, half: number, k: number): void {
  if (k <= 0) return;
  const w = Math.max(1, Math.round(half * Math.min(1, k * 1.4)));
  for (let y = 0; y < foot; y++) {
    const up = (foot - y) / 110;
    for (let i = -w; i < w; i++) {
      const edge = Math.abs(i + 0.5) / w;
      const X = x + i;
      if (!(edge > 0.86 && up < k) && ((X + y) % 2 !== 0 || (up > k * 0.6 && ((y >> 1) + X) % 2 === 0) || up > k * 1.3)) continue;
      ctx.fillStyle = edge > 0.86 ? '#8ff0d0' : edge < 0.4 ? '#ffffff' : '#c8f8e4';
      ctx.fillRect(X, y, 1, 1);
    }
  }
}
const LIFT = 75;
on('wayout', (e, fx) => {
  fx.light(e.x, e.y, 50, 96, '#d8fff0', LIFT + 20, { hold: 0.9 });
  // He hangs a moment, and is gone upwards.
  fx.heroMove(LIFT + 30, (t) => { const k = Math.max(0, t - 18) / (LIFT - 18); return { y: -Math.round(k * k * 92) - (t > 6 ? 1 : 0), white: t > 40 && !fx.calm }; });
  fx.act(LIFT + 30, (t) => {
    if (t % 12 === 0) fx.ring(e.x, e.y, 20, 5, 16, STONE, { thick: 2, flat: 0.6, layer: 'floor' });
    if (t % 2 === 0) fx.spray({ ...RISE, up: [60, 120], life: [20, 40] }, 1, e.x + fx.rr(-13, 13), e.y + 6);
    return undefined;
  }, (ctx, cx, cy, t) => column(ctx, Math.round(e.x - cx), Math.round(e.y + 8 - cy), 15, Math.min(1, t / 14)), 'over');
});
on('wayin', (e, fx) => {
  fx.light(e.x, e.y, 70, 24, '#d8fff0', 50, { hold: 0.3 });
  fx.heroMove(20, (t) => ({ y: -Math.round(((20 - t) / 20) ** 2 * 40), white: t < 9 && !fx.calm }));
  fx.act(34, (t) => { if (t === 18) fx.ring(e.x, e.y + 4, 4, 36, 20, STONE, { thick: 3, flat: 0.55, layer: 'floor' }); return undefined; },
    (ctx, cx, cy, t) => column(ctx, Math.round(e.x - cx), Math.round(e.y + 6 - cy), 11, t < 14 ? 1 : 1 - (t - 14) / 20), 'over');
});
