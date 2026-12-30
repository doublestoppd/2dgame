// What several gifts share: everything being drawn into the wand, and the moment it is in. Every spell ends the same way,
// so that the end is known for what it is; only the colour and the voice are its own.

import { SIGN_LIGHT } from '../ambience';
import type { Fx, Point } from '../core';
import type { Stage } from './stage';

/** Call it in every frame from `fold` to `into`: threads that wind into the tip of the wand, quicker and quicker. */
export function foldIn(s: Stage, fx: Fx, from = 34): void {
  const k = s.part('fold', 'into');
  if (s.every(k > 0.6 ? 2 : 3)) {
    const a0 = fx.rr(0, Math.PI * 2), life = Math.round(16 - k * 6), wide = from * (1 - k * 0.5);
    let n = 0;
    fx.trail(() => {
      const q = n++ / life;
      if (q > 1) return null;
      const r = wide * (1 - q * q), a = a0 + q * 2.6;
      return { x: s.tip.x + Math.cos(a) * r, y: s.tip.y + (1 - q) * 14 + Math.sin(a) * r * 0.55 };
    }, s.ramp, 7, { width: 2, layer: 'over' });
  }
  if (s.every(9)) fx.ring(s.tip.x, s.tip.y, 24, 4, 13, s.ramp, { thick: 1, flat: 1, layer: 'over' });
}

/** The spell is in the wand. (`flash` false: where the picture is dark just then, and a flash would only be mud. `light`: another light than the stone's own.) */
export function given(s: Stage, fx: Fx, o: { flash?: boolean; light?: string } = {}): void {
  const colour = o.light ?? SIGN_LIGHT[s.spell];
  if (o.flash !== false) fx.flash(colour, 0.3, 8);
  fx.jolt(0, -1, 2);
  fx.play('find:glint', s.tip.x, s.tip.y, { every: 4, layer: 'over' });
  fx.ring(s.tip.x, s.tip.y, 3, 26, 16, s.ramp, { thick: 3, flat: 1, layer: 'over' });
  fx.ring(s.hero.x, s.hero.y + 1, 6, 58, 28, s.ramp, { thick: 4, flat: 0.6, layer: 'floor' });
  fx.light(s.tip.x, s.tip.y, 88, 36, colour, 44, { hold: 0.25 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    fx.spray({ ramp: s.ramp, shape: 'streak', speed: [60, 110], up: [0, 20], grav: 60, drag: 0.12, life: [14, 26], size: [4, 1], layer: 'over' }, 1, s.tip.x, s.tip.y, Math.cos(a), Math.sin(a));
  }
  fx.heroMove(18, (t) => ({ y: t < 7 ? -1 : 0, white: t < 4 && !fx.calm }));
}

/** The stone is empty from this frame on: what a gift paints over the sign ends here, and the cracks show. */
export const spent = (s: Stage): boolean => s.tablet.state === 'spent' || Number(s.tablet.d.empty ?? -1) >= Number(s.tablet.d.gift);
/** Is the scene still played? For a light that follows something to its end (`at`): cut off, `s.t` stands still, and the light has to go too. */
export const alive = (s: Stage): boolean => Math.abs(Math.round((s.g.time - Number(s.tablet.d.gift)) * 60) - s.t) < 3 && (s.tablet.state === 'gift' || s.t >= s.at('into'));

/** A light of the scene: like `fx.light`, but it goes with the scene when that is cut off. */
export function glow(s: Stage, fx: Fx, x: number, y: number, r0: number, r1: number, colour: string, life: number, o: { at?: () => Point | null; hold?: number } = {}): void {
  const still = { x, y };
  fx.light(x, y, r0, r1, colour, life, { hold: o.hold ?? 0, at: () => (s.t > 2 && !alive(s) ? null : o.at ? o.at() : still) });
}
