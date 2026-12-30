// The ancient tablets themselves (what they do: src/game/tablet.ts): the light that leaves the fallen miniboss, crosses the
// floor and climbs into the sign; the stone that hums and waits; a knock on a cold one; and the end, when it gives way.

import { filled, footAt, signAt, since, spellOf, TABLET, wayAt } from '../../../game/tablet';
import { VIEW_H, VIEW_W } from '../../../core/config';
import { SIGN_LIGHT } from '../ambience';
import { always, on, line } from '../core';
import { inkOf, RAMPS, stuff } from '../palette';
import { CARD_X, CARD_Y, onScreen, rewards } from '../rewards/state';
import type { Spray } from '../particles';
import { signOfSpell, SIGN } from '../../art/tabletsign';
import { cornerOf } from '../../../game/tablet';

const MOTE = { shape: 'dot', speed: [0, 5], up: [8, 18], grav: -2, life: [44, 80], size: [2, 1], sway: 3, jitter: 5, layer: 'over' } as const satisfies Omit<Spray, 'ramp'>;
const SPARK = { shape: 'dot', speed: [8, 26], up: [10, 34], grav: 60, life: [14, 26], size: [2, 1], jitter: 2, layer: 'over' } as const satisfies Omit<Spray, 'ramp'>;
const DUST: Spray = { ramp: stuff('stone'), shape: 'puff', speed: [2, 12], up: [0, 6], z: [2, 26], grav: 40, drag: 0.3, life: [22, 44], size: [3, 1], jitter: 4 };
const CHIP: Spray = { ramp: stuff('stone'), shape: 'chip', speed: [10, 42], up: [10, 50], z: [8, 24], grav: 260, drag: 0.4, bounce: 0.3, life: [40, 80], size: [3, 2] };
const GRIT: Spray = { ramp: stuff('stone'), shape: 'chip', speed: [4, 16], up: [4, 16], z: [4, 14], grav: 220, life: [18, 34], size: [2, 1] };

/** The light draws itself together over what is left of the miniboss, and is off. */
on('tabletcharge', (e, fx, g) => {
  const a = e.actor!, r = RAMPS[spellOf(a)], run = Math.round(Number(a.d.run) * 60), gather = Math.round(TABLET.gather * 60);
  const whole = run + Math.round(TABLET.climb * 60);
  const colour = SIGN_LIGHT[spellOf(a)];
  const now = (): number => since(a, g) * 60;
  /** How far it is along the way. (It sets out slowly.) */
  const along = (t: number): number => { const k = Math.max(0, Math.min(1, (t - gather) / (run - gather))); return k * k * (3 - 2 * k) * 0.5 + k * 0.5; };
  fx.ring(e.x, e.y, 26, 3, gather, r, { thick: 2, flat: 0.6, layer: 'floor' });
  fx.light(e.x, e.y - 4, 16, 34, colour, gather);
  // The light of its head, all the way to the stone.
  fx.light(e.x, e.y, 30, 30, colour, whole, { at: () => (now() < run ? wayAt(a, along(now())) : null) });
  fx.act(whole + 8, () => {
    const t = now();
    if (a.state !== 'charging' && t < whole - 4) return false;
    if (t < gather) {
      // Out of the body from all sides, up into one spot.
      if (fx.now % 2 === 0) { const q = fx.rr(0, Math.PI * 2); fx.spray({ ...MOTE, ramp: r, speed: [0, 0], up: [14, 26], life: [14, 24], jitter: 0 }, 1, e.x + Math.cos(q) * 13, e.y + Math.sin(q) * 7); }
      return undefined;
    }
    if (t < run) {
      const p = wayAt(a, along(t));
      if (fx.now % 2 === 0) fx.spray({ ...SPARK, ramp: r }, 1, p.x, p.y);
      return undefined;
    }
    // Into the foot, and up with the front of the light.
    const k = filled(a, g), c = cornerOf(a), cells = signOfSpell(spellOf(a)).cells;
    if (k > 0 && k < 1 && fx.now % 3 === 0) {
      const n = cells.findIndex((o) => o.at >= k);
      const o = cells[Math.max(0, n < 0 ? cells.length - 1 : n - Math.floor(fx.rr(0, 6)))]!;
      fx.spray({ ...SPARK, ramp: r }, 1, c.x + SIGN.x + o.x, c.y + SIGN.y + o.y);
    }
    // The dust of all those years comes off.
    if (k > 0.3 && k < 0.8 && fx.now % 5 === 0) fx.spray(DUST, 1, a.x + fx.rr(4, a.w - 4), a.y + a.h - 6);
    return undefined;
  });
  fx.act(whole + 40, () => (a.state === 'spent' || a.state === 'asleep' ? false : undefined), (ctx, cx, cy) => {
    const t = now();
    if (t < gather) return;
    // The thread it draws over the floor: bright behind its head, sinking into the stones from its beginning.
    const head = along(t), tail = Math.max(0, (t - gather - 22) / (run - gather) * 0.8);
    const f = footAt(a);
    let p = wayAt(a, tail);
    for (let i = 1; i <= 36; i++) {
      const k = tail + ((head - tail) * i) / 36;
      if (k <= tail) break;
      const q = wayAt(a, k), hot = i / 36;
      ctx.fillStyle = inkOf(r[hot > 0.8 ? 1 : hot > 0.45 ? 2 : Math.min(3, r.length - 1)]!);
      line(ctx, p.x - cx, p.y - cy, q.x - cx, q.y - cy, hot > 0.3 ? 2 : 1);
      p = q;
    }
    if (t >= run) {
      // It spreads along the lowest step before it climbs.
      const w = Math.min(1, (t - run) / 12) * 20 * Math.max(0, 1 - (t - run - 30) / 50);
      ctx.fillStyle = inkOf(r[2]!);
      if (w > 0) ctx.fillRect(Math.round(f.x - w - cx), Math.round(f.y - cy), Math.round(w * 2), 1);
      return;
    }
    const x = Math.round(p.x - cx), y = Math.round(p.y - 1 - cy);
    ctx.fillStyle = inkOf(r[2]!);
    ctx.fillRect(x - 3, y - 2, 7, 5);
    ctx.fillRect(x - 2, y - 3, 5, 7);
    ctx.fillStyle = inkOf(r[0]!);
    ctx.fillRect(x - 1, y - 2, 3, 5);
    ctx.fillRect(x - 2, y - 1, 5, 3);
  }, 'over');
  // While it gathers: a knot of light that swells over the body.
  fx.act(gather, null, (ctx, cx, cy, t) => {
    const n = 1 + Math.floor((t / gather) * 3), x = Math.round(e.x - cx), y = Math.round(e.y - 1 - cy);
    ctx.fillStyle = inkOf(r[2]!);
    ctx.fillRect(x - n - 1, y - n, n * 2 + 3, n * 2 + 1);
    ctx.fillRect(x - n, y - n - 1, n * 2 + 1, n * 2 + 3);
    ctx.fillStyle = inkOf(r[0]!);
    ctx.fillRect(x - n + 1, y - n + 1, n * 2 - 1, n * 2 - 1);
  }, 'over');
});

/** The last line is full: the stone wakes. */
on('tabletwake', (e, fx) => {
  const a = e.actor!, r = RAMPS[spellOf(a)], f = footAt(a);
  fx.ring(e.x, e.y, 10, 44, 24, r, { thick: 3, flat: 0.95, layer: 'over' });
  fx.ring(f.x, f.y, 14, 60, 30, r, { thick: 3, flat: 0.5, layer: 'floor' });
  fx.light(e.x, e.y + 6, 88, 48, SIGN_LIGHT[spellOf(a)], 46, { hold: 0.3 });
  fx.spray(DUST, 8, f.x, f.y - 6);
  for (let i = 0; i < 10; i++) fx.later(i * 3, () => fx.spray({ ...MOTE, ramp: r, up: [16, 34], jitter: 16 }, 1, e.x, e.y + 8));
});

/** It waits: motes rise from the sign, and a slow breath goes out over the floor in front of it. */
always((fx, g) => {
  if (g.dungeonId === '') return;
  if (fx.now % 11 !== 0 && fx.now % 118 !== 0) return;
  for (const a of g.actors) {
    if (a.type !== 'tablet' || a.off || a.state !== 'charged' || a.room !== (g.room?.id ?? null)) continue;
    const s = signAt(a), r = RAMPS[spellOf(a)];
    if (s.x < g.cam.x - 30 || s.x > g.cam.x + VIEW_W + 30 || s.y < g.cam.y - 30 || s.y > g.cam.y + VIEW_H + 30) continue;
    if (fx.now % 11 === 0) fx.spray({ ...MOTE, ramp: r, jitter: 13 }, 1, s.x, s.y + 9);
    if (fx.now % 118 === 0) fx.ring(footAt(a).x, footAt(a).y - 2, 16, 40, 44, r, { thick: 1, flat: 0.45, layer: 'floor' });
  }
});

/** Cold stone: a little grit where the hand was. */
on('tabletdull', (e, fx) => {
  fx.spray(GRIT, 4, e.x, e.y);
  fx.spray({ ...DUST, z: [2, 10] }, 2, e.x, e.y);
});

/** The scene is over, he still holds the wand up: out of its tip comes the picture of the spell, and goes into its card. */
on('tabletgive', (e, fx, g) => {
  const x = fx.heroX, y = fx.heroY - 20, p = onScreen(g, x, y), r = RAMPS[e.kind as keyof typeof RAMPS];
  fx.play('find:glint', x, y, { every: 3, layer: 'over' });
  fx.ring(x, y, 3, 14, 10, r, { thick: 2, flat: 1, layer: 'over' });
  rewards(g).fly({ sprite: `icon:spell_${e.kind}`, x0: p.x, y0: p.y, x1: CARD_X, y1: CARD_Y, scale0: 0.4, scale1: 2, life: Math.round(TABLET.hand * 60) - 1, to: 'card', bow: 16 });
});

/** Empty. It cracks, a corner comes down, and what was behind the light is only stone. */
on('tabletspent', (e, fx) => {
  const a = e.actor!, c = cornerOf(a);
  fx.later(6, () => {
    fx.spray(CHIP, 7, c.x + 38, c.y + 12);
    fx.spray(DUST, 7, c.x + 26, c.y + 34);
  });
  fx.later(15, () => fx.spray(CHIP, 4, c.x + 16, c.y + 24));
  fx.later(18, () => fx.spray({ ...DUST, z: [0, 4] }, 5, c.x + 40, c.y + 40));
});
