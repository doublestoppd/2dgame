// The two guardians of the temple of two choirs: how the copies of the
// Choirmaster come and go.

import { drawSprite, spriteSize } from '../../art';
import { on } from '../core';
import { RAMPS } from '../palette';

// A copy has done its part: it closes from the feet up, like an echo.
on('echo_gone', (e, fx) => {
  if (e.kind !== 'copy' || !e.actor) return;
  const id = `${e.actor.sprite}:copy`;
  const s = spriteSize(id);
  const x = Math.round(e.x) - s.w / 2;
  const y = Math.round(e.y + e.actor.h / 2) - 21;
  const flip = e.dx < 0 || e.dy < 0;
  fx.act(16, null, (ctx, cx, cy, t) => {
    const h = Math.round(20 * (1 - t / 16));
    if (h < 1) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - Math.round(cx), y - Math.round(cy), s.w, h);
    ctx.clip();
    drawSprite(ctx, id, 2, x - Math.round(cx), y - Math.round(cy), { flip });
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(e.x - cx) - 6, y + h - Math.round(cy), 12, 1);
  });
  fx.spray({ ramp: RAMPS.echo, shape: 'cross', speed: [2, 10], up: [14, 26], grav: -8, life: [20, 34], size: [3, 1], jitter: 6 }, 3, e.x, e.y);
});

// He and his echo in one strike: the light runs from both of them into the thing between, and out over the floor.
on('echo_pair', (e, fx, g) => {
  const c = g.echo;
  const from = [{ x: fx.heroX, y: fx.heroY - 4 }, ...(c ? [{ x: c.x + 5, y: c.y }] : [])];
  if (!fx.calm) fx.act(10, null, (ctx, cx, cy, t) => {
    for (const p of from) for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      if (k > (t + 1) / 4 || k < (t - 4) / 6) continue;
      const w = i % 3 === t % 3 ? 3 : 2;
      ctx.fillStyle = i % 3 === t % 3 ? '#ffffff' : '#ffe9b0';
      ctx.fillRect(Math.round(p.x + (e.x - p.x) * k - cx), Math.round(p.y + (e.y - p.y) * k - cy), w, w);
    }
  }, 'over');
  fx.ring(e.x, e.y + 8, 8, 60, 22, RAMPS.echo, { thick: 4, flat: 0.6, layer: 'floor' });
  fx.ring(e.x, e.y, 4, 26, 14, RAMPS.echo, { thick: 2 });
  fx.play('chime', e.x, e.y - 4, { every: 4, layer: 'over' });
  fx.light(e.x, e.y, 56, 20, '#ffe9b0', 30);
  fx.spray({ ramp: RAMPS.echo, shape: 'cross', speed: [30, 80], up: [10, 50], grav: 60, life: [18, 34], size: [4, 1] }, 10, e.x, e.y);
});
