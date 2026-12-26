// The wand's own small bolt, a spell that is not ready, a coat that comes off
// a creature, and a door that answers to its spell.

import { on, type Fx } from '../core';
import { drawSprite, spriteSize } from '../../art';
import { shatter } from '../combat/parts';
import { bodyAt, chips } from '../effects/strike';
import { inkOf, RAMPS, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';

export const SPELL_RAMP: Record<string, Ramp> = { flame: RAMPS.flame, frost: RAMPS.frost, telekinesis: RAMPS.telekinesis, gale: RAMPS.gale, lightning: RAMPS.lightning, revelation: RAMPS.revelation, blink: RAMPS.blink, rift: RAMPS.riftA };

/** A spit of light at the wand's tip, painted to the right. */
defineFx('muzzle', 20, 17, 4, (p, f) => {
  const [len, w] = ([[7, 3], [13, 2.4], [15, 1.4], [16, 0.6]] as const)[f]!;
  for (const [c, o] of [['#1f6f86', 1], [f < 2 ? '#ffffff' : '#8fe0ea', 0]] as const) {
    for (let i = f > 1 ? f * 4 : 0; i < len + o; i++) {
      const h = Math.floor(w * (1 - i / (len + 1)) + o);
      p.rect(2 + i, 8 - h, 1, h * 2 + 1, c);
    }
    if (f < 2) for (const s of [-1, 1]) for (let i = 0; i < 4 + o; i++) p.rect(2 + i, 8 + s * (2 + i + f), 1, 1 + o, c);
  }
});
/** Where the bolt bursts: a small ring that breaks into four. */
defineFx('burst', 19, 19, 5, (p, f) => {
  const r = [3, 5, 6.5, 7.5, 8.5][f]!;
  for (let y = 0; y < 19; y++) {
    for (let x = 0; x < 19; x++) {
      const d = Math.hypot(x - 9, y - 9);
      const a = Math.abs(((Math.atan2(y - 9, x - 9) / Math.PI) * 4) % 2);
      if (f === 0 ? d <= r : d <= r && d > r - [0, 2.6, 2, 1.4, 1][f]!) if (f < 2 || Math.abs(a - 1) > 0.25 * f - 0.2) p.px(x, y, f === 0 ? (d > r - 1 ? '#4aa0bc' : '#ffffff') : f === 1 ? (d > r - 1 ? '#4aa0bc' : '#8fe0ea') : d > r - 0.9 ? '#4aa0bc' : '#c8f6ff');
    }
  }
});

const SPARK: Spray = { ramp: RAMPS.wand, shape: 'streak', speed: [50, 120], spread: 0.9, up: [10, 50], z: [3, 7], grav: 260, drag: 0.12, life: [9, 18], size: [4, 1] };

on('shoot', (e, fx, g) => {
  if (e.kind !== 'bolt' || e.who !== 'hero') return;
  const s = g.shots.find((o) => o.kind === 'bolt' && o.team === 'player' && Math.hypot(o.x - e.x, o.y - e.y) < 8);
  fx.play('muzzle', e.x + e.dx * 4, e.y + e.dy * 4, { every: 2, turn: turnOf(e.dx, e.dy) });
  if (s) fx.trail(() => (s.dead ? null : { x: s.x, y: s.y }), RAMPS.wand, 7, { width: 4 });
});
on('shotend', (e, fx) => {
  if (e.kind !== 'bolt' || e.who !== 'hero') return;
  fx.play('burst', e.x, e.y, { every: 2 });
  fx.spray(SPARK, 5, e.x, e.y + 4, -e.dx, -e.dy);
  fx.light(e.x, e.y, 18, 6, '#c8f6ff', 8);
});

// Not yet: the wand coughs. A round grey puff that rolls up from its tip, two sparks of the spell in it, and it kicks.
defineFx('cough', 13, 22, 9, (p, f) => {
  const r = [2, 3, 3.6, 3.8, 3.8, 3.4, 2.8, 2, 1][f]!;
  const y = 17 - f * 1.6;
  const x = 6 + [0, 0, 1, 1, 0, -1, -1, 0, 0][f]!;
  p.ell(x + 0.5, y + 0.5, r, r, '#4a424c');
  if (r > 2) {
    p.ell(x + 0.2, y, r - 1, r - 1, '#8f8790');
    p.ell(x - 0.5, y - 0.8, r - 2, r - 2, '#c8c0c4');
  }
  // (It curls: a bite out of one side, that goes round.)
  if (f > 2 && f < 7) p.rect(x + (f % 2 ? 1 : -2), Math.round(y), 2, 1, '#4a424c');
});
const sparks = new Map<Ramp, Spray>();
on('deny', (e, fx) => {
  const x = e.x + e.dx * 2;
  const y = e.y + e.dy * 2;
  fx.play('cough', x, y - 9, { every: 3, layer: 'over' });
  fx.heroMove(6, (t) => ({ x: t < 4 ? -e.dx : 0, y: t < 4 ? -e.dy : 0 }));
  const r = SPELL_RAMP[e.kind];
  if (!r) return;
  let s = sparks.get(r);
  if (!s) sparks.set(r, (s = { ramp: r.slice(1), shape: 'cross', speed: [14, 34], spread: 0.9, up: [40, 66], z: [5, 7], grav: 190, life: [22, 30], size: [3, 1], bounce: 0.3, layer: 'over' }));
  fx.spray(s, 2, x, y + 5, e.dx, e.dy);
});

/** The spell's own colour runs over a thing once, from below. */
export function wash(fx: Fx, x: number, y: number, r: Ramp): void {
  fx.ring(x, y, 4, 18, 14, r, { thick: 3, flat: 0.8 });
}
// Its coat is off: the plates of it fly, large as they are, and lie there; a pale ring of the spell's colour says which did it.
on('bare', (e, fx) => {
  const a = e.actor;
  if (!a) return;
  const r = SPELL_RAMP[e.kind] ?? RAMPS.wand;
  const s = spriteSize(a.sprite);
  const b = bodyAt(a);
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  drawSprite(c.getContext('2d')!, a.sprite, a.frame, 0, 0, { flip: b.flip });
  shatter(fx, { img: c, x: Math.round(b.x), y: Math.round(b.y), w: s.w, h: s.h, foot: Math.round(a.y + a.h), key: `coat|${a.sprite}|${a.frame}|${b.flip}` }, { n: 5, edge: inkOf(r[0]!), out: [44, 72], up: [70, 115], grav: 380, bounce: 0.35, spin: 5, life: 78 });
  chips(fx, e.mat, a, e.x, e.y + 6, 0, 0, 0.8);
  fx.ring(e.x, e.y, 5, 20, 8, r.slice(0, 2), { thick: 3, flat: 0.8 });
  fx.light(e.x, e.y, 30, 10, inkOf(r[1]!), 10);
});
// The right spell on the door itself: its sign lights up, and a mote of it slips away towards what does the work.
on('lure', (e, fx) => wash(fx, e.x, e.y, SPELL_RAMP[e.kind] ?? RAMPS.wand));
