// What a blow says beside its star (../effects/strike.ts): the plate that
// turned it away, or the ice it chipped.

import { on } from '../core';
import { defineFx, turnOf } from '../sprites';
import { chips, OWN_HITS } from '../effects/strike';
import { crackLine, strokeCrack } from './parts';

/** A curved plate seen edge on, facing the blow that comes from the left: whole and white, golden, then only its two ends. */
defineFx('plate', 17, 23, 5, (p, f) => {
  const bow = (r: number, from: number, to: number, w: number, c: string): void => {
    for (let y = -10; y <= 10; y++) {
      if (Math.abs(y) < from || Math.abs(y) > to) continue;
      const x = 12 - Math.round(Math.sqrt(r * r - y * y) - r + 4) + (f > 2 ? 1 : 0);
      p.rect(x, 11 + y, w, 1, c);
    }
  };
  if (f === 0) bow(15, 0, 8, 3, '#ffffff');
  else if (f === 1) {
    bow(15, 0, 10, 3, '#b06a2a');
    bow(15, 0, 10, 2, '#ffe066');
    bow(15, 0, 6, 1, '#ffffff');
  } else if (f === 2) {
    bow(15, 0, 10, 1, '#ffe066');
    bow(15, 5, 10, 2, '#fff2a8');
  } else if (f === 3) bow(15, 4, 10, 1, '#d9983a');
  else bow(15, 8, 10, 1, '#b06a2a');
});
on('resist', (e, fx) => {
  if (OWN_HITS.has(e.kind)) return;
  // (A shot against armour is a small thing.)
  if (e.kind === 'ranged') return;
  fx.play('plate', e.x - e.dx * 2, e.y - e.dy * 2, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
  if (e.kind !== 'melee') return;
  // The stroke stops at the plate and springs back over his shoulder, its bright end last.
  const to = Math.atan2(e.dy, e.dx);
  fx.act(9, null, (ctx, cx, cy, t) => {
    const back = [0, -0.35, -0.8, -1.2, -1.5, -1.7, -1.85, -1.95, -2][t] ?? -2;
    const long = 0.9 - t * 0.09;
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const a = to + back + u * long;
      const r = 13 - t * 0.4;
      const w = t > 5 ? 1 : u < 0.5 ? 2 : 3;
      ctx.fillStyle = u < 0.45 ? '#ffffff' : t < 5 ? '#8fe0ea' : '#4aa0bc';
      ctx.fillRect(Math.round(fx.heroX + Math.cos(a) * r - cx) - (w >> 1), Math.round(fx.heroY - 6 + Math.sin(a) * r - cy) - (w >> 1), w, w);
    }
  });
});
on('hit', (e, fx) => {
  if (e.actor && e.actor.frozen > 0 && !OWN_HITS.has(e.kind)) chips(fx, 'ice', null, e.x + e.dx * 4, e.y + 5, e.dx, e.dy, 1.6);
  // Three bright cracks run through the ice from where it was struck.
  const a = e.actor;
  if (!a || a.frozen <= 0 || OWN_HITS.has(e.kind)) return;
  const lines = [-0.8, 0.1, 0.9].map((q) => crackLine(fx, 0, 0, Math.atan2(e.dy, e.dx) + q, 11, 3));
  const ox = e.x - a.x;
  const oy = e.y - a.y;
  fx.act(16, () => (a.dead ? false : undefined), (ctx, cx, cy, t) => {
    if (t < 4) return;
    ctx.fillStyle = t < 11 ? '#ffffff' : '#75b8dc';
    for (const p of lines) strokeCrack(ctx, p, cx - a.x - ox, cy - a.y - oy, Math.min(1, (t - 2) / 4), 1);
  }, 'over');
});
