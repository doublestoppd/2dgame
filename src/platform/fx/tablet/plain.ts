// The plain gift: what plays for a spell that has no picture of its own yet. The light steps out of the stone as the sign
// itself, stands round the hero, and folds into the wand. A spell gets its own file by calling `cinematic(id, ...)` there
// and leaving this list (see README.md).

import type { GiftId } from '../../../game/tabletgift';
import { inkOf } from '../palette';
import type { Spray } from '../particles';
import { cinematic, type Stage } from './stage';
import { foldIn, given } from './tools';

const PLAIN: readonly GiftId[] = ['frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];

/** Where the sign hangs: from the stone to a ring above the hero's head, where it turns slowly. */
const spotOf = (s: Stage, x: number, y: number, n: number): { x: number; y: number } => {
  const k = s.part('out', 'show'), q = k * k * (3 - 2 * k), f = s.part('fold', 'into');
  const turn = (n / s.signs.cells.length) * Math.PI * 2 + s.t * 0.035;
  const from = s.cut({ x, y });
  const wide = 30 * (1 - f * f);
  const to = { x: s.hero.x + Math.cos(turn) * wide, y: s.hero.y - 6 + Math.sin(turn) * wide * 0.6 - f * f * 14 };
  return { x: from.x + (to.x - from.x) * q, y: from.y + (to.y - from.y) * q - Math.sin(q * Math.PI) * 6 };
};

for (const id of PLAIN) cinematic(id, {
  step(s, fx) {
    const mote: Spray = { ramp: s.ramp, shape: 'dot', speed: [0, 8], up: [10, 26], grav: -3, life: [20, 40], size: [2, 1], sway: 2, jitter: 6, layer: 'over' };
    if (s.hit('out')) {
      fx.ring(s.sign.x, s.sign.y, 8, 40, 20, s.ramp, { thick: 3, flat: 0.95, layer: 'over' });
      fx.light(s.sign.x, s.sign.y, 70, 50, inkOf(s.ramp[2]!), 60, { hold: 0.4 });
    }
    if (s.hit('show')) fx.ring(s.hero.x, s.hero.y, 6, 44, 26, s.ramp, { thick: 3, flat: 0.6, layer: 'floor' });
    if (s.during('show', 'fold') && s.every(4)) fx.spray(mote, 1, s.hero.x + fx.rr(-28, 28), s.hero.y + fx.rr(-12, 14));
    if (s.during('fold', 'into')) foldIn(s, fx);
    if (s.hit('into')) given(s, fx);
  },
  over(ctx, s, cx, cy) {
    if (s.t < s.at('out') || s.t >= s.at('into')) return;
    const cells = s.signs.cells;
    for (let i = 0; i < cells.length; i += 2) {
      const p = spotOf(s, cells[i]!.x, cells[i]!.y, i);
      ctx.fillStyle = inkOf(s.ramp[(i >> 1) % 3]!);
      ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), 2, 2);
    }
  },
});
