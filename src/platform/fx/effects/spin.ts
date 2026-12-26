// The spin attack (game/spin.ts): motes run to the tip of the wand and a light
// grows there; full, it rings once and two sparks circle him until he lets go;
// then one great turn of light all the way round, gold at its edge.

import { FACE, type Game } from '../../../game/game';
import { SPIN, spinCharge } from '../../../game/spin';
import { always, on, paint, type Fx } from '../core';
import { inkOf, ramp, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';

const LIGHT = ramp('#ffffff', '#fff2a8', '#ffd25a', '#8fe0ea', '#1f6f86');
const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [30, 70], up: [4, 14], grav: -6, drag: 0.1, life: [14, 26], size: [3.6, 1], jitter: 3 };
const SPARKS: Spray = { ramp: LIGHT, shape: 'streak', speed: [90, 170], up: [0, 30], z: [4, 8], grav: 60, drag: 0.08, life: [12, 22], size: [4, 1] };

/** The tip of the wand he holds out. */
function tip(fx: Fx, g: Game): { x: number; y: number } {
  const f = FACE[g.p.facing];
  return { x: fx.heroX + f.x * 9 + (f.y !== 0 ? 3 : 0), y: fx.heroY - 6 + f.y * 9 };
}

// ------------------------------------------------------------ the gathering
/** The light at the tip: four sizes, two beats each. */
defineFx('spinlight', 13, 13, 8, (p, f) => {
  const s = f >> 1;
  const beat = f & 1;
  const c = 6;
  const r = 1 + s * 0.9 + beat * 0.5;
  p.ell(c + 0.5, c + 0.5, r + 1, r + 1, s > 2 ? '#d9983a' : '#2f86a0');
  p.ell(c + 0.5, c + 0.5, r, r, s > 2 ? '#fff2a8' : '#8fe0ea');
  p.ell(c + 0.5, c + 0.5, Math.max(0.6, r - 1), Math.max(0.6, r - 1), '#ffffff');
  const arm = s + 1 + beat;
  for (let i = Math.ceil(r) + 1; i <= Math.min(6, Math.ceil(r) + arm - 1); i++) for (const [x, y] of [[c + i, c], [c - i, c], [c, c + i], [c, c - i]] as const) p.px(x, y, s > 2 ? '#ffd25a' : '#e3ffff');
});

interface Mote { a: number; d: number; from: number; t: number; life: number }
const motes: Mote[] = [];
let full = false;
let rested = true;
always((fx, g) => {
  const k = spinCharge(g.p);
  for (let i = motes.length - 1; i >= 0; i--) if (++motes[i]!.t > motes[i]!.life || k <= 0) motes.splice(i, 1);
  if (k > 0 && k < 1 && fx.now % (fx.level > 1 ? 3 : 5) === 0) motes.push({ a: fx.rr(0, Math.PI * 2), d: 0, from: fx.rr(15, 24), t: 0, life: Math.round(20 - k * 8) });
  if (k >= 1 && !full) {
    const t = tip(fx, g);
    fx.ring(t.x, t.y, 2, 17, 12, LIGHT, { thick: 2, flat: 1, layer: 'over' });
    fx.play('glintstar', t.x, t.y, { every: 3, layer: 'over', at: () => (g.p.charge > 0 ? tip(fx, g) : null) });
    fx.light(t.x, t.y, 44, 20, '#fff2c0', 16);
  }
  full = k >= 1;
  if (k > 0 && fx.now % 6 === 0) {
    const t = tip(fx, g);
    fx.light(t.x, t.y, 12 + k * 16, 12 + k * 16, k >= 1 ? '#fff2c0' : '#bff0f6', 8);
  }
  // Rested: a small glint tells him so.
  const rest = (g.p.cd.spin ?? 0) <= 0;
  if (rest && !rested && !g.p.dead) fx.play('tick', fx.heroX, fx.heroY - 18, { every: 3, layer: 'over', at: () => ({ x: fx.heroX, y: fx.heroY - 18 }) });
  rested = rest;
});

paint('over', (ctx, cx, cy, fx, g) => {
  const k = spinCharge(g.p);
  if (k <= 0) return;
  const t = tip(fx, g);
  for (const m of motes) {
    const u = m.t / m.life;
    const d = m.from * (1 - u * u);
    const w = u > 0.6 ? 1 : 2;
    ctx.fillStyle = inkOf(LIGHT[k > 0.6 ? (u > 0.5 ? 0 : 2) : u > 0.5 ? 0 : 3]!);
    ctx.fillRect(Math.round(t.x + Math.cos(m.a + u) * d - cx), Math.round(t.y + Math.sin(m.a + u) * d - cy), w, w);
  }
  if (k < 1) return;
  // Full: two sparks chase each other round him.
  for (const s of [0, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = fx.now * 0.2 + s * Math.PI - i * 0.28;
      const w = i === 0 ? 2 : 1;
      ctx.fillStyle = inkOf(LIGHT[i]!);
      ctx.fillRect(Math.round(fx.heroX + Math.cos(a) * 12 - cx), Math.round(fx.heroY - 2 + Math.sin(a) * 7 - cy), w, w);
    }
  }
});
paint('over', (ctx, cx, cy, fx, g) => {
  const k = spinCharge(g.p);
  if (k <= 0) return;
  const t = tip(fx, g);
  fx.cell(ctx, 'spinlight', Math.min(3, Math.floor(k * 3.01)) * 2 + ((fx.now >> 2) & 1), t.x, t.y, 0, 0, cx, cy);
});

// ----------------------------------------------------------------- the turn
const SIZE = 64;
/** One turn and a little more: the bright end runs round, the tail thins out behind it. Starts below him. */
defineFx('spinsweep', SIZE, SIZE, 8, (p, f) => {
  const c = SIZE / 2;
  const lead = 90 - (f + 1) * 62;
  const long = Math.min(250, 90 + f * 60) * (f > 5 ? (8 - f) / 3 : 1);
  const thick = [6, 8, 9, 9, 8, 6, 4, 2][f]!;
  const out = Math.min(SPIN.reach + 1.5, 21 + f * 3);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = x + 0.5 - c;
      const dy = (y + 0.5 - c) * 1.12;
      const r = Math.hypot(dx, dy);
      if (r > out || r < out - thick) continue;
      // Degrees behind the bright end.
      const back = ((((Math.atan2(dy, dx) * 180) / Math.PI - lead) % 360) + 360) % 360;
      if (back > long) continue;
      const k = 1 - back / long;
      const w = thick * Math.min(1, k * 1.5) * (back < 8 ? 0.6 : 1);
      if (r < out - w) continue;
      if (k < 0.3 && (x + y) % 2 === 0) continue;
      const deep = (out - r) / Math.max(1, w);
      p.px(x, y, deep < 0.16 ? '#ffd25a' : k > 0.65 && deep < 0.7 ? '#ffffff' : deep < 0.4 ? '#e3ffff' : deep < 0.75 ? '#8fe0ea' : '#2f86a0');
    }
  }
});
on('spin', (e, fx, g) => {
  const at = (): { x: number; y: number } => ({ x: g.p.x + 5, y: g.p.y });
  fx.play('spinsweep', e.x, e.y - 2, { every: 3, layer: 'mid', held: true, at });
  fx.ring(e.x, e.y + 1, 8, e.tx + 8, 16, LIGHT, { thick: 2, flat: 0.8, layer: 'floor' });
  fx.light(e.x, e.y, 58, 24, '#fff2c0', 20, { at });
  fx.spray(DUST, 12, e.x, e.y + 5);
  // Sparks leave the edge as it goes round.
  fx.act(18, (t) => {
    if (t % 2) return;
    const a = Math.PI / 2 - (t / 18) * Math.PI * 2;
    const h = at();
    fx.spray(SPARKS, 2, h.x + Math.cos(a) * 22, h.y - 2 + Math.sin(a) * 19, Math.cos(a), Math.sin(a));
  });
});
// A blow while it gathers: the light bursts and falls to the ground as sparks.
const SPILL: Spray = { ramp: LIGHT, shape: 'dot', speed: [25, 80], up: [30, 80], z: [5, 9], grav: 320, drag: 0.15, life: [20, 36], size: [2.4, 1], bounce: 0.4 };
on('fizzle', (e, fx, g) => {
  if (e.kind !== 'spin') return;
  const t = tip(fx, g);
  fx.spray(SPILL, 12, t.x, t.y + 4);
  fx.play('tick', t.x, t.y, { every: 2, layer: 'over' });
});
