// A fight with a guardian, from the moment it wakes to just before its end.
// It draws light in before every attack and glints once when it is about to
// strike; the floor answers its slams; when it turns angry it roars, the room
// cracks, and something new hangs in the air until the fight is over.

import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { VIEW_H, VIEW_W } from '../../../core/config';
import { always, on, paint, type Fx } from '../core';
import { inkOf, RAMPS, ramp, stuff, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { puffs } from '../effects/strike';
import { gathering, GUARDS, idOf, secret, type Guard, type How } from './guards';
import { dim, drawInward, floorCracks, floorLight, inward, wallCracks } from './parts';
import { roar } from './pen';
import { changeRoom } from './room';
import { enter } from './entrances';
import { EIGHT, stone } from './figures';
import './choir';
import './kills';

const midX = (a: Actor): number => a.x + a.w / 2;
const midY = (a: Actor): number => a.y + a.h / 2;
const FALLING: Spray = { ramp: RAMPS.dust, shape: 'chip', speed: [0, 8], z: [70, 110], up: [-60, 0], grav: 420, life: [30, 55], size: [3, 1.4], bounce: 0.3 };
const POWDER: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [0, 4], z: [40, 70], up: [-30, -10], grav: 20, life: [30, 50], size: [4, 1.4] };

/** Dust and small stones come down all over the picture. */
export function ceiling(fx: Fx, g: Game, n: number): void {
  const SPAN = 26;
  let done = 0;
  fx.act(SPAN + 1, (_t, k) => {
    for (; done < Math.min(n, Math.ceil(k * n)); done++) {
      const x = g.cam.x + fx.rr(10, VIEW_W - 10);
      const y = g.cam.y + fx.rr(24, VIEW_H - 8);
      if (fx.ground(x, y) !== 1) fx.spray(done % 2 ? POWDER : FALLING, 2, x, y);
    }
  });
}

// ------------------------------------------------------- how angry it is by now
interface Mood { a: Actor | null; stage: number; raged: boolean; glint: boolean; state: string; how?: How }
const moods = new WeakMap<Fx, Mood>();
function moodOf(fx: Fx, a: Actor | null): Mood {
  let m = moods.get(fx);
  if (!m || m.a !== a) moods.set(fx, (m = { a, stage: 0, raged: false, glint: false, state: '' }));
  return m;
}

/** It turns: a roar, one wave over the floor, dust from above, cracks running in from the walls; and the room is another one from now on. */
export function turn(fx: Fx, g: Game, a: Actor, great: boolean): void {
  const gd = GUARDS[idOf(a)];
  const r = gd?.ramp ?? RAMPS.breach;
  const x = midX(a);
  const y = midY(a);
  roar(a, g, great ? 34 : 24);
  dim(fx, great ? 46 : 30, 0.5, '#120c1c', 16);
  fx.flash(inkOf(r[1]!), great ? 0.3 : 0.18, 7);
  fx.warp(x, y, 6, great ? 90 : 60, 22, great ? 3 : 2);
  floorLight(fx, x, y, great ? 72 : 48, 16, inkOf(r[2] ?? r[1]!), 36);
  fx.ring(x, a.y + a.h - 3, 8, great ? 84 : 56, 24, r, { thick: 5, flat: 0.6, layer: 'floor' });
  ceiling(fx, g, great ? 14 : 7);
  wallCracks(fx, x, y, Math.max(a.w, a.h) / 2 + 24, great ? 9 : 6, 1500);
  if (gd) changeRoom(fx, g, a, gd.anger, r, moodOf(fx, a).stage);
}

on('wake', (e, fx, g) => {
  const a = e.actor!;
  if (!GUARDS[e.kind]) return;
  moodOf(fx, a);
  awaited = { a, g };
});
/** Woken, but perhaps not seen yet: its entrance waits until the hero can see it. */
let awaited: { a: Actor; g: Game } | null = null;
on('phase', (e, fx, g) => {
  const a = e.actor!;
  if (a.dead || GUARDS[idOf(a)]?.half || idOf(a) === 'vaelkor') return;
  const m = moodOf(fx, a);
  m.stage = Number(e.kind) - 1;
  turn(fx, g, a, true);
});
on('act', (e, fx, g) => {
  const a = e.actor;
  if (a?.type !== 'boss' || idOf(a) !== 'vaelkor' || e.kind !== 'shift') return;
  moodOf(fx, a).stage = Math.max(1, Number(a.d.ph ?? 2) - 1);
  turn(fx, g, a, true);
  costs(fx, a, Number(a.d.ph ?? 2));
});
let slabs: HTMLCanvasElement | null = null;
/** What a phase costs Vaelkor: two of the eight stones he took flare up in their colours, and go dark; the floor jumps under him. */
function costs(fx: Fx, a: Actor, ph: number): void {
  const x = midX(a);
  const foot = a.y + a.h;
  for (const i of [ph * 2 - 4, ph * 2 - 3]) {
    const r = EIGHT[i];
    if (!r) continue;
    const s = i % 2 ? 1 : -1;
    fx.act(56, (t) => {
      if (t === 10 || t === 16) fx.spray({ ramp: r, shape: 'chip', speed: [20, 60], up: [30, 80], grav: 300, life: [20, 40], size: [2.6, 1], bounce: 0.3 }, 5, x + s * 21, foot - 12);
    }, (ctx, cx, cy, t) => stone(ctx, x + s * Math.min(21, t * 2.6) - cx, foot - 14 - Math.min(8, t) + (t > 36 ? (t - 36) ** 2 * 0.06 : 0) - cy, r, t < 6 ? 1 : t < 22 ? 2 : t < 30 ? 1 : 0));
    fx.later(6, () => floorLight(fx, x + s * 22, foot, 30, 8, inkOf(r[2]!), 26));
  }
  fx.act(26, null, (ctx, cx, cy, t) => {
    // The slabs round him: up two pixels, and down with a knock, those further out a little later.
    const tx = Math.floor(x / 16) * 16;
    const ty = Math.floor((foot - 2) / 16) * 16;
    if (t >= 24) return;
    // (The floor as it is, taken once: a picture that copies from itself is slow.)
    slabs ??= document.createElement('canvas');
    slabs.width = 80;
    slabs.height = 48;
    const x0 = Math.round(tx - 32 - cx);
    const y0 = Math.round(ty - 16 - cy);
    slabs.getContext('2d')!.drawImage(ctx.canvas, x0, y0, 80, 48, 0, 0, 80, 48);
    for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) {
      const own = t - Math.hypot(i, j) * 3;
      const up = own < 0 || own > 14 ? 0 : own < 4 ? 1 : own < 11 ? 2 : 1;
      if (up === 0 || fx.ground(tx + i * 16 + 8, ty + j * 16 + 8) !== 0) continue;
      const px = Math.round(tx + i * 16 - cx);
      const py = Math.round(ty + j * 16 - cy);
      if (px < 0 || py < 2 || px > VIEW_W - 16 || py > VIEW_H - 16) continue;
      ctx.drawImage(slabs, px - x0, py - y0, 16, 15, px, py - up, 16, 15);
      ctx.fillStyle = '#1f1a24';
      ctx.fillRect(px, py + 15 - up, 16, up);
    }
  }, 'floor');
}

// ------------------------------------------------- before it strikes: every frame
const FALLEN: Spray = { ramp: stuff('rock'), shape: 'chip', speed: [2, 10], z: [8, 12], up: [0, 10], grav: 420, life: [26, 40], size: [3.4, 2.4], jitter: 4, bounce: 0.3 };
const DRIFT: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [22, 52], spread: 0.35, up: [6, 18], grav: 8, drag: 0.1, life: [18, 30], size: [6, 2], layer: 'floor' };
const SPARK: Spray = { ramp: RAMPS.lightning, shape: 'cross', speed: [20, 60], up: [0, 30], z: [2, 16], grav: 0, drag: 0.1, life: [8, 14], size: [5, 1] };
/** What is thrown off while it gathers itself. */
function gather(fx: Fx, a: Actor, how: How, k: number): void {
  const x = midX(a);
  const foot = a.y + a.h;
  if (how === 'dust' && fx.now % 3 === 0) {
    // It paws the ground: dust flies out behind it on both sides, more and more.
    for (const s of [-1, 1]) fx.spray(DRIFT, k > 0.4 ? 3 : 2, x + s * a.w * 0.35, foot - 1, s, 0);
  } else if (how === 'arcs' && fx.now % 3 === 0) {
    const an = fx.rr(0, 6.28);
    const r = a.w * 0.5 + 9;
    fx.arc(x + Math.cos(an) * r, midY(a) + Math.sin(an) * r * 0.8, x + Math.cos(an + 1) * a.w * 0.3, midY(a) + Math.sin(an + 1) * a.h * 0.3, 6, RAMPS.lightning, { jag: 3 });
    fx.spray(SPARK, 1, x + Math.cos(an) * r, midY(a) + Math.sin(an) * r * 0.8);
  }
}
/** The four manners that are a picture round its body: stones that rise in a ring, a skirt of water, tongues that climb, wind that winds itself up. */
function manner(ctx: CanvasRenderingContext2D, a: Actor, how: How, k: number, t: number, cx: number, cy: number, front: boolean): void {
  const x = Math.round(midX(a) - cx);
  const foot = Math.round(a.y + a.h - cy);
  const w = a.w * 0.5 + 9;
  if (how === 'pebbles') {
    for (let i = 0; i < 9; i++) {
      const an = (i / 9) * Math.PI * 2 + t * 0.02;
      if (Math.sin(an) > 0 !== front) continue;
      const own = Math.max(0, Math.min(1, (k - i * 0.04) / 0.5));
      if (own <= 0) continue;
      const px = Math.round(x + Math.cos(an) * w);
      const py = Math.round(foot - 2 + Math.sin(an) * w * 0.45);
      const z = Math.round((1 - (1 - own) ** 2) * (10 + (i * 5) % 9) + Math.sin(t * 0.3 + i) * own);
      const n = 3 + (i % 3 === 0 ? 1 : 0);
      ctx.fillStyle = '#1f1a24';
      ctx.fillRect(px - 1, py, n, 1);
      ctx.fillRect(px - 1, py - z - 1, n + 2, n + 2);
      ctx.fillStyle = '#8a8078';
      ctx.fillRect(px, py - z, n, n);
      ctx.fillStyle = '#d8ccc0';
      ctx.fillRect(px, py - z, n - 1, 1);
    }
  } else if (how === 'drops') {
    // A wall of water that stands up round its feet.
    for (let i = 0; i < 26; i++) {
      const an = (i / 26) * Math.PI * 2;
      if (Math.sin(an) > 0 !== front) continue;
      const h = Math.round(k * (9 + Math.sin(i * 2.3 + t * 0.35) * 4));
      if (h < 1) continue;
      const px = Math.round(x + Math.cos(an) * w);
      const py = Math.round(foot - 1 + Math.sin(an) * w * 0.4);
      ctx.fillStyle = '#4a82ad';
      ctx.fillRect(px - 1, py - h, 3, h);
      ctx.fillStyle = i % 2 ? '#75b8cd' : '#b8e0dc';
      ctx.fillRect(px, py - h, 1, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - (i % 2), py - h - 1, 2, 1);
    }
  } else if (how === 'fire') {
    for (let i = 0; i < 8; i++) {
      const own = (k - i * 0.07) / 0.35;
      if (own <= 0 || (((i >> 1) + i) % 2 === 0) !== front) continue;
      const s = i % 2 ? 1 : -1;
      // From its feet up both flanks to the shoulders.
      const up = (i >> 1) / 4;
      const h = Math.round(Math.min(1, own) * (7 + ((t >> 2) + i * 3) % 4));
      const px = Math.round(x + s * a.w * (0.55 - up * 0.22));
      const py = Math.round(foot - 1 - up * a.h * 1.05);
      for (let j = 0; j < h; j++) {
        const q = j / h;
        const n = q < 0.3 ? 5 : q < 0.6 ? 3 : 1;
        const lean = Math.round(Math.sin(t * 0.3 + j * 0.5 + i) * q * 1.6);
        ctx.fillStyle = '#c9562a';
        ctx.fillRect(px + lean - (n >> 1) - 1, py - j, n + 2, 1);
        ctx.fillStyle = q < 0.4 ? '#fff2c8' : '#f1a64e';
        ctx.fillRect(px + lean - (n >> 1), py - j, n, 1);
      }
    }
  } else if (how === 'wind') {
    // Two long bands that wind round it, tighter and faster.
    const far = w + 14 * (1 - k);
    for (let b = 0; b < 2; b++) for (let i = 0; i < 30; i++) {
      const u = i / 30;
      const an = b * Math.PI + t * (0.12 + k * 0.16) - u * 2.6;
      if (Math.sin(an) > 0 !== front) continue;
      const px = Math.round(x + Math.cos(an) * far);
      const py = Math.round(foot - a.h * (0.25 + b * 0.35) + Math.sin(an) * far * 0.42);
      const n = u < 0.35 ? 3 : u < 0.75 ? 2 : 1;
      ctx.fillStyle = '#3f7a62';
      ctx.fillRect(px, py + n, 2, 1);
      ctx.fillStyle = u < 0.3 ? '#f4fff6' : '#a9e6bc';
      ctx.fillRect(px, py, 2, n);
    }
  }
}

always((fx, g) => {
  const a = g.boss;
  if (!a || a.dead) return;
  const gd = GUARDS[idOf(a)];
  if (!gd) return;
  if (awaited?.a === a && awaited.g === g) {
    if (a.state !== 'sleep') awaited = null;
    else if (fx.seen(midX(a), midY(a), -6)) {
      awaited = null;
      enter(fx, g, a, gd);
    }
  }
  const m = moodOf(fx, a);
  if (gd.half && !m.raged && a.hp <= a.maxHp / 2) {
    m.raged = true;
    m.stage = 1;
    if (a.state !== 'sleep') turn(fx, g, a, false);
  }
  if (a.state !== m.state) {
    m.state = a.state;
    // (The stones it held in the air come down with the blow.)
    if (m.glint && m.how === 'pebbles') for (let i = 0; i < 6; i++) fx.spray(FALLEN, 1, midX(a) + Math.cos(i * 1.05) * (a.w * 0.5 + 9), a.y + a.h - 2 + Math.sin(i * 1.05) * (a.w * 0.22 + 4));
    m.glint = false;
  }
  const k = gathering(a, g);
  if (k >= 0) {
    m.how = gd.winds[a.state]![1];
    gather(fx, a, gd.winds[a.state]![1], k);
    if (k > 0.82 && !m.glint) {
      // Now.
      m.glint = true;
      fx.play('glintstar', midX(a), a.y + Math.min(8, a.h * 0.3), { every: 2, at: () => ({ x: midX(a), y: a.y + Math.min(8, a.h * 0.3) }) });
      floorLight(fx, midX(a), midY(a), 40, 16, inkOf(gd.ramp[1]!), 12);
    }
  }
});

/** The light it draws in, and its own manner, half of it behind the body. */
for (const layer of ['floor', 'mid'] as const) paint(layer, (ctx, cx, cy, fx, g) => {
  const a = g.boss;
  if (!a || a.dead) return;
  const k = gathering(a, g);
  if (k < 0) return;
  const gd = GUARDS[idOf(a)]!;
  if (layer === 'mid') drawInward(ctx, midX(a) - cx, midY(a) - cy, Math.min(a.w, a.h) * 0.45 + 3, 34, k, gd.ramp, fx.level > 0 ? 7 : 5, { x: fx.heroX - cx, y: fx.heroY - 6 - cy });
  manner(ctx, a, gd.winds[a.state]![1], k, fx.now, cx, cy, layer === 'mid');
});

// ----------------------------------------------------------- what its blows do
const BLOWN: Ramp = ramp('#ffffff', '#efe6cc', '#cfc0a0', '#8f8068');
const CUES: Record<string, (fx: Fx, a: Actor, gd: Guard, g: Game) => void> = {
  slam(fx, a, gd, g) {
    const x = midX(a);
    const foot = a.y + a.h;
    ceiling(fx, g, 4);
    if (gd.far) return;
    fx.ring(x, foot - 3, 6, 34, 16, BLOWN, { thick: 5, flat: 0.55, layer: 'floor' });
    for (const s of [-1, 1]) {
      puffs(fx, 5, x + s * a.w * 0.4, foot - 1, s, 0);
      fx.spray(FALLING_UP, 4, x + s * a.w * 0.3, foot - 2, s, 0);
    }
    floorCracks(fx, x, foot - 2, 7, a.w * 0.5 + 9, 12, 110);
    fx.warp(x, foot - 4, 6, 44, 14, 2);
  },
  burst(fx, a, gd) {
    // (On the floor: the shots it has just let go must be seen from their first frame.)
    fx.ring(midX(a), midY(a), 6, 28, 12, gd.ramp, { thick: 4, flat: 0.7, layer: 'floor' });
    floorLight(fx, midX(a), midY(a), 44, 16, inkOf(gd.ramp[1]!), 14);
  },
  emerge(fx, a, gd) {
    puffs(fx, 6, midX(a), a.y + a.h - 1);
    void gd;
  },
  power(fx, a, gd) {
    inward(fx, midX(a), midY(a), 0, 16, gd.ramp, a.w * 0.5, 34, 7);
  },
  enemy_shot(fx, a, gd) {
    floorLight(fx, midX(a), midY(a), 26, 10, inkOf(gd.ramp[1]!), 8);
  },
  thunder(fx, a) {
    fx.light(midX(a), midY(a), 60, 20, '#fff2c0', 10);
  },
};
const FALLING_UP: Spray = { ramp: RAMPS.dust, shape: 'chip', speed: [30, 80], spread: 0.6, up: [50, 110], grav: 420, drag: 0.4, life: [24, 40], size: [3, 1.4], bounce: 0.35, solid: true };
on('cue', (e, fx, g) => {
  const a = e.actor;
  if (a?.type !== 'boss' || a.dead || secret(a, g)) return;
  const gd = GUARDS[idOf(a)];
  if (gd) CUES[e.kind]?.(fx, a, gd, g);
});
