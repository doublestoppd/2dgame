// Wind: one gust at a time, a front that crosses the picture from left to
// right. Grass, snow, sand, smoke and leaves all ask the same gust, so that
// it is one wind. The wand's Gale makes gusts of its own.

import { VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import { always, on, type Fx } from '../core';
import { ramp, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { pick, sight } from './scan';

const WIDE = 74;
const SPEED = 2.3;
const gust = { x: 0, on: false, force: 1, wait: 240 };

/** 0 to about 1.5: how hard the wind blows here, now. */
export function windAt(x: number, y: number): number {
  if (!gust.on) return 0;
  const k = (gust.x - x - y * 0.35) / WIDE;
  // Hits at once, dies away slowly.
  return k <= 0 || k >= 1 ? 0 : gust.force * (k < 0.25 ? k * 4 : (1 - k) / 0.75);
}
/** Right at the front of the gust. */
export const frontAt = (x: number, y: number): boolean => gust.on && Math.abs(gust.x - x - y * 0.35 - WIDE * 0.22) < 12;
/** A storm: one gust after the other, and harder. */
let gale = 0;
export function setGale(force: number): void {
  gale = force;
}
/** For the preview: the next gust comes in `n` frames. */
export function gustIn(n: number): void {
  gust.on = false;
  gust.wait = n;
}
export const windy = (): boolean => gust.on;

const LEAVES: Record<string, Ramp> = { green: ramp('#dbe8a0', '#8db45c', '#5f9a4a'), dry: ramp('#f0dca0', '#d2a45c', '#a06a3a'), pale: ramp('#f4efd0', '#d8c9a0', '#a8946a') };
export const leafRamp = (region: string): Ramp => (region === 'woods' || region === 'd01' ? LEAVES.green! : region === 'plains' || region === 'd04' ? LEAVES.pale! : region === 'mountain' ? LEAVES.dry! : LEAVES.green!);
const BLOWN = (r: Ramp): Spray => ({ ramp: r, shape: 'leaf', speed: [70, 120], spread: 0.25, z: [6, 26], up: [4, 22], grav: 22, drag: 0.75, life: [60, 110], sway: 3, layer: 'mid' });
const blown = new Map<Ramp, Spray>();
export function blow(fx: Fx, r: Ramp, n: number, x: number, y: number, dx = 1, dy = 0): void {
  let s = blown.get(r);
  if (!s) blown.set(r, (s = BLOWN(r)));
  fx.bits.spray(s, n, x, y, dx, dy);
}

/** The gust drawn in the air: one stroke that thins out behind, curls over once in a round loop, and never crosses a creature. */
function streak(fx: Fx, g: Game, n: number): void {
  let y0 = 0;
  for (let i = 0; ; i++) {
    if (i === 6) return;
    y0 = g.cam.y + 26 + fx.r() * 96;
    const y = y0;
    if (Math.abs(fx.heroY - 8 - y) < 20 || g.actors.some((a) => (a.type === 'enemy' || a.type === 'npc' || a.type === 'boss') && !a.off && !a.dead && a.x > g.cam.x - 16 && a.x < g.cam.x + VIEW_W && Math.abs(a.y + a.h / 2 - y) < 18)) continue;
    break;
  }
  const x0 = g.cam.x - 12;
  const loop = fx.rr(46, 100);
  const R = 4;
  const round = Math.PI * 2 * R;
  const long = n === 0 ? 46 : 34;
  const at = (s: number): [number, number] => {
    const wave = (x: number): number => Math.sin(x * 0.045) * 3;
    if (n > 0 || s < loop) return [s, wave(s)];
    if (s < loop + round) {
      const a = (s - loop) / R;
      return [loop + Math.sin(a) * R + (s - loop) * 0.12, wave(loop) - (1 - Math.cos(a)) * R];
    }
    const x = loop + round * 0.12 + (s - loop - round);
    return [x, wave(loop) + wave(x) - wave(loop + round * 0.12)];
  };
  const v = 3.2;
  fx.act(Math.ceil((VIEW_W + 60 + round) / v), null, (ctx, cx, cy, t) => {
    const head = t * v;
    for (let i = 0; i < long; i++) {
      // Solid at the head, then broken by wider and wider gaps.
      if (i > long * 0.45 && (i % 6) >= (i > long * 0.75 ? 2 : 4)) continue;
      const s = head - i;
      if (s < 0) break;
      const [x, y] = at(s);
      ctx.fillStyle = i < long * 0.3 ? '#ffffff' : '#dbe6f0';
      ctx.fillRect(Math.round(x0 + x - cx), Math.round(y0 + y - cy), 1, 1);
    }
  });
}

always((fx, g) => {
  const s = sight(g);
  const every = gale > 0 ? 24 : (s.life.gust ?? 0);
  if (gust.on) {
    gust.x += SPEED;
    if (gust.x > g.cam.x + VIEW_W + (g.cam.y + 144) * 0.35 + WIDE + 10) {
      gust.on = false;
      gust.wait = every * fx.rr(0.6, 1.4);
    }
    return;
  }
  if (every === 0) return;
  if (gust.wait > every * 1.5) gust.wait = every;
  if (--gust.wait > 0) return;
  gust.on = true;
  gust.force = Math.max(gale, (s.life.force ?? 1) * fx.rr(0.8, 1.1));
  gust.x = g.cam.x + g.cam.y * 0.35 - 6;
  if (s.life.streaks) streak(fx, g, 0);
  if (s.life.streaks && fx.r() < 0.6) fx.later(34, () => streak(fx, g, 1));
  // A few leaves ride on it.
  if (s.region === 'snow' || s.region === 'desert' || !s.out) return;
  for (let i = 0; i < (s.region === 'plains' ? 4 : 3); i++) {
    const c = pick(s.trees, fx.r());
    if (c) fx.later(Math.max(0, Math.round((c.x - g.cam.x) / SPEED)), () => blow(fx, leafRamp(s.region), 1, c.x + 8, c.y + 8));
  }
});

// ------------------------------------------------------- things that push
/** A push that swings out: a step through the grass, a slam, a spell. */
export interface Push { x: number; y: number; r: number; t: number; dx: number; power: number }
export const pushes: Push[] = [];
export function push(x: number, y: number, r: number, dx: number, power: number): void {
  if (pushes.length >= 14) pushes.shift();
  pushes.push({ x, y, r, t: 0, dx, power });
}
always(() => {
  for (let i = 0; i < pushes.length; i++) if (++pushes[i]!.t > 48) pushes.splice(i--, 1);
});
on('step', (e) => push(e.x, e.y - 2, 13, 0, e.who === 'dog' ? 2 : 2.6));
on('slam', (e) => push(e.x, e.y, 90, 0, 4));
on('dodge', (e) => push(e.x, e.y, 18, e.dx, 4));
on('rustle', (e) => push(e.x, e.y, 14, e.dx, 3));
on('kill', (e) => push(e.x, e.y, 26, 0, 3));
on('swing', (e) => push(e.x + e.dx * 12, e.y + e.dy * 12, 16, e.dy < 0 ? 1 : e.dx || -1, 3));
on('cast', (e, fx) => {
  if (e.kind !== 'gale') return;
  // It runs out along the spell.
  for (let i = 0; i < 5; i++) fx.later(i * 3, () => push(e.x + (e.dx * (i + 1) * 80) / 5, e.y + (e.dy * (i + 1) * 80) / 5, 24, e.dx || (i % 2 ? 1 : -1), 4));
});
