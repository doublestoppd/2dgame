// Gale: everything loose goes the way the hero looks. Three fronts of air race
// out, bowed like sails, with long curls beside them; they pick up whatever
// lies on the floor. What is light tumbles away, what is heavy is only stroked.

import { floorAt, type Material } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import { drawSprite } from '../../art';
import { on, type Fx } from '../core';
import { bodyAt, chips, spellOf, lasting, OWN_HITS, OWN_KILLS, puffs } from '../effects/strike';
import { RAMPS, ramp, stuff } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { aimOf, gap, shrug, stopAt, sweep, tipOf } from './tools';

OWN_HITS.add('gale');
OWN_KILLS.add('gale');

const W = '#ffffff';
const L = '#d2f5dc';
const M = '#8fd8a8';
const D = '#4f9a72';

// ------------------------------------------------------------------ pictures
/** A front of air bowed forward, painted moving right: whole, then torn open, then two ends. */
const BOWS: readonly (readonly [number, number, number])[] = [[0, 0.5, 3], [0, 0.85, 4.4], [0, 1, 4], [0.12, 1, 2.8], [0.42, 1, 1.8], [0.7, 1, 1.1]];
defineFx('bow', 20, 36, BOWS.length, (p, f) => {
  const [from, to, thick] = BOWS[f]!;
  for (let y = 0; y < 36; y++) {
    const v = Math.abs(y - 17.5) / 17.5;
    if (v < from || v > to) continue;
    // Broad in the middle, drawn out to points that hang back.
    const front = 18 - v * v * 14;
    const w = thick * (1 - (v / to) ** 2 * 0.75);
    if (f > 2 && v > 0.5 && y % 4 === 0) continue;
    for (let x = Math.ceil(front - w - 1); x <= front; x++) {
      const deep = (front - x) / (w + 0.01);
      p.px(x, y, deep < 0.25 ? L : deep < 0.62 ? W : deep < 0.9 ? M : D);
    }
  }
});
/** A long stroke of wind that ends in a curl, painted moving right: it is drawn, curls, and lets go from its tail. */
defineFx('curl', 34, 13, 7, (p, f) => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 20; i++) pts.push([1 + i, 9 + Math.sin(i * 0.3) * 1.2]);
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI / 2 - i * 0.24;
    const r = 4.6 - i * 0.13;
    pts.push([22 + Math.cos(a) * r * 1.15, 5.4 + Math.sin(a) * r]);
  }
  const n = pts.length;
  const a = Math.round([0, 0, 0, 0.18, 0.42, 0.66, 0.84][f]! * n);
  const b = Math.round([0.3, 0.62, 1, 1, 1, 1, 1][f]! * n);
  const dot = (x: number, y: number, c: string, h = 1): void => p.rect(Math.round(x) + f, Math.round(y), 1, h, c);
  for (let i = a; i < b; i++) dot(pts[i]![0], pts[i]![1] + 1, D, 1);
  for (let i = a; i < b; i++) dot(pts[i]![0], pts[i]![1], f > 4 ? M : i > b - 9 ? W : L);
});
/** Two arms of wind turning round a thing. */
defineFx('whirl', 34, 24, 4, (p, f) => {
  for (const s of [0, 1]) {
    for (let i = 0; i < 30; i++) {
      const a = s * Math.PI + f * (Math.PI / 4) + i * 0.075;
      const r = 1 - (29 - i) * 0.006;
      const x = Math.round(16.5 + Math.cos(a) * 15.5 * r);
      const y = Math.round(11.5 + Math.sin(a) * 10 * r);
      p.px(x, y + 1, D);
      if (i > 5 || i % 2) p.px(x, y, i > 20 ? W : L);
      if (i > 14) p.px(x, y - 1, i > 22 ? W : M);
    }
  }
});
/** A tuft that the wind presses down and lets go: bent, bent low, bent, up, a little too far, still. Drawn for a wind to the right (1), left (-1), and straight up or down (0). */
for (const way of [1, -1, 0]) defineFx(`tuft:${way}`, 13, 9, 6, (p, f) => {
  const lie = [0.5, 1, 0.75, 0.3, -0.3, 0][f]!;
  for (const [x0, h, c, o] of [[4, 6, '#4f8a42', 0], [8, 6, '#4f8a42', 1], [6, 7, '#dcecaa', 0]] as const) {
    for (let i = 0; i < h; i++) {
      const u = i / h;
      const side = way === 0 ? (x0 < 6 ? -1 : x0 > 6 ? 1 : 0) : way;
      const x = Math.round(x0 + side * lie * u * u * 7);
      const y = Math.round(8 - o - i * (1 - Math.abs(lie) * 0.55));
      p.px(x, y, i > h - 3 && c === '#4f8a42' ? '#8db45c' : c);
      if (c === '#dcecaa') p.px(x, y + 1, '#5f9a4a');
    }
  }
});

// --------------------------------------------------------------------- motes
const LOOSE = new Set<Material>(['grass', 'tallgrass', 'leaves', 'dirt', 'sand', 'snow', 'ash', 'mud', 'cloth', 'veil']);
const lift = (m: Material, fine: boolean): Spray => ({ ramp: stuff(m), shape: fine ? 'puff' : 'leaf', speed: [70, 170], spread: 0.35, up: [14, 50], z: [1, 7], grav: 60, drag: 0.12, life: [30, 56], size: fine ? [3, 1] : [2, 1], sway: fine ? 0 : 3, jitter: 7 });
const flights = new Map<Material, Spray>();
/** Whatever lies there comes along. */
function carry(fx: Fx, g: Game, x: number, y: number, dx: number, dy: number, n: number): void {
  const m = floorAt(g, x, y);
  if (!LOOSE.has(m)) return;
  let s = flights.get(m);
  if (!s) flights.set(m, (s = lift(m, m !== 'grass' && m !== 'tallgrass' && m !== 'leaves' && m !== 'cloth')));
  fx.spray(s, n, x, y, dx, dy);
}
const WISP: Spray = { ramp: RAMPS.gale, shape: 'streak', speed: [130, 220], spread: 0.14, z: [2, 9], drag: 0.1, life: [10, 20], size: [9, 3], jitter: 8 };
/** Real leaves, large enough to be followed with the eye. */
const LEAVES: Spray = { ramp: ramp('#eef7b0', '#d8ea8a', '#c2d98a'), shape: 'chip', speed: [80, 150], spread: 0.3, up: [16, 44], z: [3, 9], grav: 50, drag: 0.14, life: [36, 58], size: [3, 2.6], sway: 3, jitter: 5 };
const LEAF: Spray = { ramp: stuff('leaves'), shape: 'leaf', speed: [70, 150], spread: 0.4, up: [20, 50], z: [2, 8], grav: 60, drag: 0.12, life: [34, 60], sway: 4, jitter: 6 };

/** A curl of wind along (dx, dy), `side` pixels off the line. */
function curl(fx: Fx, x: number, y: number, dx: number, dy: number, side: number, delay = 0): void {
  fx.play('curl', x - dy * side, y + dx * side, { every: 2, turn: turnOf(dx, dy), delay, yields: true });
}

// ------------------------------------------------------------------ the gust
/** Where the first front stands when it is let go, and how far it gets in a frame. */
const FROM = 13;
const SPEED = 6.4;
/** Frames until the wind is at that point. */
const reach = (g: Game, x: number, y: number): number => Math.max(0, Math.min(7, Math.round((Math.hypot(x - g.p.x - 5, y - g.p.y - 4) - FROM) / SPEED)));
on('cast', (e, fx, g) => {
  if (e.kind !== 'gale') return;
  const { x, y, dx, dy } = e;
  const full = Math.max(12, gap(e) + 8);
  // (What does not give way stops it: beyond that there is only what goes round.)
  const wall = stopAt(g, e, full);
  const len = Math.min(full, wall - 2);
  const tip = tipOf(e);
  const turn = turnOf(dx, dy);
  fx.light(tip.x, tip.y, 18, 8, '#c8f5d8', 10);
  fx.spray(WISP, wall < full ? 3 : 9, tip.x, tip.y + 4, dx, dy);
  // Three fronts, the first the greatest.
  const waves = [0, 5, 10];
  let done = 6;
  fx.act(30, (t) => {
    const front = Math.min(len, FROM + t * SPEED);
    for (; done < front; done += 8) carry(fx, g, x + dx * done, y + dy * done + 3, dx, dy, 2);
  }, (ctx, cx, cy, t) => {
    waves.forEach((w0, i) => {
      const age = t - w0;
      if (age < 0) return;
      const d = FROM + age * SPEED;
      const k = d / full;
      // Against a wall a front stands for a moment and breaks into its two ends.
      const late = (d - len) / SPEED;
      if (wall < full ? late > 5 : k > 1.25) return;
      const f = late > 0 && wall < full ? 3 + Math.floor(late / 2) : Math.min(5, Math.floor(k < 0.25 ? 0 : k < 0.5 ? 1 : k < 0.85 ? 2 + (i > 0 ? 1 : 0) : 3 + (k - 0.85) * 7));
      fx.cell(ctx, 'bow', f, x + dx * (Math.min(d, len) - 9), y + dy * (Math.min(d, len) - 9) - 1, turn, 0, cx, cy);
    });
  });
  // The grass lies down before it, here and there, and gets up again from near to far.
  for (let i = 0; i < 8; i++) {
    const d = 12 + ((i + fx.rr(0.1, 0.9)) / 8) * (len - 14);
    const side = fx.rr(-13, 13);
    const px = x + dx * d - dy * side;
    const py = y + dy * d + dx * side * 0.9 + 5;
    const m = floorAt(g, px, py);
    if ((m === 'grass' || m === 'tallgrass') && fx.ground(px, py) === 0) fx.play(`tuft:${dx}`, px, py - 3, { every: 3, delay: Math.max(0, Math.round((d - FROM) / SPEED)) + Math.floor(fx.r() * 3), layer: 'floor' });
  }
  if (wall === Infinity) {
    fx.spray(LEAVES, 3, tip.x + dx * 6, tip.y + 6, dx, dy);
    curl(fx, x + dx * len * 0.45, y + dy * len * 0.45, dx, dy, -13, 3);
    if (len > 24) curl(fx, x + dx * len * 0.75, y + dy * len * 0.75, dx, dy, 13, 7);
  }
  puffs(fx, 3, x, y + 5, -dx, -dy);
});

// ------------------------------------------------------------- it takes hold
on('hit', (e, fx, g) => {
  const a = e.actor;
  if (e.kind !== 'gale' || !a) return;
  const wait = reach(g, e.x, e.y);
  const flat = Math.abs(e.dx) >= Math.abs(e.dy);
  if (!a.dead) {
    // White when the wind gets there; then it leans, drawn out long, for as long as it slides.
    fx.pose(a, 20, (t) => {
      if (t < 2) return { white: true, w: flat ? -3 : 2, h: flat ? 2 : -3 };
      const k = t < 14 ? 1 : (20 - t) / 6;
      return { x: Math.sign(e.dx) * 3 * k + (t % 4 < 2 ? 0 : flat ? 1 : 0), y: flat ? 0 : Math.sign(e.dy) * 2 * k, w: (flat ? 4 : -2) * k, h: (flat ? -2 : 3) * k, white: false };
    }, wait);
  }
  fx.later(wait, () => {
    fx.play('tick', e.x, e.y, { every: 2, layer: 'over' });
    chips(fx, e.mat, a, e.x, e.y + 5, e.dx, e.dy, 0.7);
  });
  if (a.dead) return;
  // It leaves pictures of itself behind as it is blown along, and its feet plough up dust.
  fx.act(wait + 18, (t0) => {
    const t = t0 - wait;
    if (a.dead || a.remove) return false;
    if (t < 0) return;
    if (t % 5 === 1) {
      const b = bodyAt(a);
      if (a.type !== 'boss') fx.ghost(a.sprite, a.frame, b.x, b.y, RAMPS.gale, 11, { flip: b.flip, layer: 'floor' });
    }
    if (t % 5 === 0 && t < 16 && !a.def?.flying) fx.spray(PLOUGH, 3, a.x + a.w / 2 - e.dx * a.w * 0.4, a.y + a.h, -e.dx, -e.dy);
    return undefined;
  });
});
const PLOUGH: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [10, 30], spread: 0.5, up: [6, 18], grav: -4, drag: 0.1, life: [16, 26], size: [5, 1.6], jitter: 2 };

on('kill', (e, fx, g) => {
  const a = e.actor!;
  if (spellOf(g) !== 'gale') return;
  const b = bodyAt(a);
  const life = 34;
  lasting(e, 12);
  // Head over heels, up and away.
  let x = b.x + b.size / 2;
  let y = b.y + b.size / 2;
  let v = 4.6;
  fx.act(life, (t) => {
    x += e.dx * v;
    y += e.dy * v * 0.85;
    v *= 0.94;
    if (t % 4 === 0) fx.spray(WISP, 1, x, y, e.dx, e.dy);
  }, (ctx, cx, cy, t, k) => {
    // (Its last frames blink out: gone over the hills.)
    if (k > 0.7 && t % 4 < 2) return;
    const up = Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.8) * 26;
    const s = Math.max(4, Math.round(b.size * (1 - k * 0.55)));
    ctx.save();
    ctx.translate(Math.round(x - cx), Math.round(y - up - cy));
    ctx.rotate((Math.floor(t / 3) % 4) * (Math.PI / 2) * (e.dx < 0 ? -1 : 1));
    drawSprite(ctx, a.sprite, a.frame, -(b.size >> 1), -(s >> 1) + s - b.size, { flip: b.flip, grow: [s - b.size, s - b.size] });
    ctx.restore();
  });
  chips(fx, e.mat, a, e.x, a.y + a.h, e.dx, e.dy, 1);
  fx.play('whirl', b.x + b.size / 2, b.y + b.size / 2, { every: 3 });
  fx.spray(LEAF, 4, e.x, e.y, e.dx, e.dy);
});

// ------------------------------------------------------------- what it works on
on('took', (e, fx) => {
  if (e.kind !== 'gale' || !e.actor || e.who === 'foe' || e.actor.type === 'obstacle') return;
  const a = e.actor;
  // A vane takes the wind and swings round.
  for (let i = 0; i < 3; i++) fx.play('whirl', a.x + a.w / 2, a.y + 6, { every: 2, delay: i * 8 });
  fx.spray(LEAF, 4, e.x, e.y + 4);
  fx.light(e.x, e.y, 26, 12, '#c8f5d8', 18);
});
defineFx('wake', 10, 3, 4, (p, f) => {
  p.rect(f, 1, [8, 7, 5, 2][f]!, 1, '#ffffff');
  if (f < 3) p.rect(f + 1, 2, [6, 4, 2][f]!, 1, '#b8e0dc');
});
on('lift', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'raft' || !a) return;
  // The sail fills; from then on it drags two long strokes of wind, and water curls off its bow.
  const dx = Math.sign(Number(a.d.vx ?? 0));
  const dy = Math.sign(Number(a.d.vy ?? 0));
  const mid = (): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
  curl(fx, mid().x - dx * 14, mid().y - dy * 14 - 8, dx, dy, 6);
  curl(fx, mid().x - dx * 18, mid().y - dy * 18 - 8, dx, dy, -7, 4);
  const FOAM: Spray = { ramp: RAMPS.water, shape: 'dot', speed: [14, 36], spread: 0.5, up: [10, 26], grav: 160, drag: 0.3, life: [14, 24], size: [2, 1], land: 'die' };
  fx.act(900, (t) => {
    if (a.remove || a.off || (Number(a.d.vx ?? 0) === 0 && Number(a.d.vy ?? 0) === 0)) return false;
    const c = mid();
    if (t % 4 === 0) {
      const s = t % 8 === 0 ? 1 : -1;
      fx.spray(FOAM, 2, c.x + dx * 9 - dy * s * 7, c.y + dy * 8 + dx * s * 6 + 4, -dx * 0.6 - dy * s, -dy * 0.6 + dx * s);
    }
    // Its wake: short white dashes that fall behind.
    if (t % 7 === 3) fx.play('wake', c.x - dx * 14 - dy * (t % 2 ? 5 : -5), c.y - dy * 13 + dx * (t % 2 ? 6 : -4) + 3, { every: 4, turn: turnOf(dx, dy), layer: 'floor' });
    if (t % 30 === 15) curl(fx, c.x - dx * 12, c.y - dy * 12 - 10, dx, dy, t % 60 < 30 ? 8 : -6);
    return undefined;
  });
});
on('clear', (e, fx) => {
  if (e.kind !== 'gale' || !e.actor) return;
  // The bank itself is drawn on its way by the game; the wind that takes it is ours.
  sweep(fx, e.actor, 'gale', (x, y, n) => {
    if (n % 3 === 0) curl(fx, x - e.dx * 6, y - e.dy * 6 - 6, e.dx, e.dy, n % 2 ? 5 : -5);
    fx.spray(WISP, 2, x, y - 6, e.dx, e.dy);
    fx.spray(PUFF, 3, x, y - 2, e.dx, e.dy);
  });
});
const PUFF: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [50, 130], spread: 0.5, up: [4, 16], grav: -8, drag: 0.15, life: [20, 40], size: [6, 1], jitter: 7, z: [1, 8] };

const PART: Spray = { ...WISP, spread: 0.2, speed: [60, 120] };
// It will not budge: the wind parts at it and goes round both sides, and that is all the wind there is beyond.
on(['wrong', 'resist'], (e, fx, g) => {
  if (e.kind !== 'gale') return;
  const { x: dx, y: dy } = aimOf(e, g);
  const flat = Math.abs(dx) >= Math.abs(dy);
  const foe = e.name === 'resist';
  const wait = reach(g, e.x - (foe ? 0 : dx * 8), e.y - (foe ? 0 : dy * 8));
  if (foe) shrug(fx, e.actor, wait);
  fx.later(wait, () => {
    if (!foe) fx.play('tick', e.x - dx * 8, e.y - dy * 8 - 2, { every: 2 });
    for (const s of [-1, 1]) {
      fx.spray(PART, 3, e.x - dx * 6, e.y - dy * 6 + 4, flat ? dx * 0.35 : s, flat ? s : dy * 0.35);
      curl(fx, e.x + dx * 5, e.y + dy * 5 - 2, dx, dy, s * 13, 2);
      curl(fx, e.x + dx * 17, e.y + dy * 17 - 2, dx, dy, s * 10, 7);
    }
  });
});
