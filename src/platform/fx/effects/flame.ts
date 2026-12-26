// Flame, from the wand's tip to the ash. Fire always does the same four
// things: it gathers, it races out along the floor, it catches at ONE side and
// crawls across, and it leaves something behind (ash, a scorched floor, a
// drying puddle). Danger to the hero never looks like this: it is orange with
// a yellow heart, and it always moves away from him.

import type { FxEvent } from '../../../game/fx/events';
import { floorAt } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import type { Pix } from '../../art/draw';
import { on, type Fx } from '../core';
import { inkOf, RAMPS, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { bodyAt, chips, defineImpact, OWN_HITS, OWN_KILLS, spellOf } from './strike';

OWN_HITS.add('flame');
OWN_KILLS.add('flame');

// --------------------------------------------------------------- pictures
/** A tongue of fire standing on its base: it leaps up, sways, tears loose and gutters out. */
export function paintFire(p: Pix, w: number, h: number, f: number, n: number, r: Ramp = RAMPS.flame, lean = 0): void {
  const k = f / (n - 1);
  const tall = h * [0.5, 0.85, 1, 0.92, 0.8, 0.62, 0.42][Math.min(6, Math.round(k * 6))]!;
  // In the last third it has let go of the floor.
  const base = h - (k > 0.6 ? (k - 0.6) * h * 0.9 : 0);
  const cold = Math.max(0, k - 0.45) * 5;
  for (let y = 0; y < tall; y++) {
    const u = y / tall;
    const sway = Math.sin(u * 3.4 + f * 1.7 + lean) * u * w * 0.16;
    const bulge = u < 0.22 ? 0.62 + u * 1.7 : Math.pow(1 - (u - 0.22) / 0.78, 0.8);
    const half = (w / 2 - 0.5) * bulge * (k > 0.6 ? 1.2 - k * 0.7 : 1);
    if (half < 0.4) continue;
    const mid = w / 2 + sway;
    for (let x = Math.ceil(mid - half - 0.5); x <= mid + half - 0.5; x++) {
      const in1 = 1 - Math.abs(x + 0.5 - mid) / (half + 0.01);
      // Hot low in the middle, red at the rim and the tip.
      const heat = in1 * 2.6 + (1 - u) * 1.7 - cold;
      const c = heat > 3.1 ? 0 : heat > 2.3 ? 1 : heat > 1.4 ? 2 : heat > 0.45 ? 3 : 4;
      p.px(x, Math.round(base - 1 - y), inkOf(r[Math.min(r.length - 1, c)]!));
    }
  }
  // A torn-off lick above it.
  if (k > 0.25 && k < 0.85) {
    const y = Math.round(base - tall - 2 - k * 3);
    p.rect(Math.round(w / 2 + Math.sin(f * 1.7 + 3) * w * 0.2), y, w > 8 ? 2 : 1, 2, inkOf(r[k < 0.5 ? 2 : 3]!));
  }
}
const FIRES: readonly [string, number, number][] = [['fire:big', 15, 22], ['fire:mid', 11, 16], ['fire:small', 7, 10]];
for (const [id, w, h] of FIRES) defineFx(id, w, h, 7, (p, f) => paintFire(p, w, h, f, 7));

defineImpact('fire', '#fff6d0', '#f1a64e', '#a83a24');

// What fire leaves: a black patch, ragged, thinner at the edge.
defineFx('scorch', 18, 11, 3, (p, f) => {
  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 18; x++) {
      const a = Math.atan2(y - 5, (x - 8.5) * 0.6);
      const d = Math.hypot((x - 8.5) / 8.5, (y - 5) / 5.2) + Math.sin(a * 5 + f * 2) * 0.13;
      if (d < 0.5) p.px(x, y, (x * 3 + y * 5 + f) % 7 === 0 ? '#4a3a3c' : '#2f262b');
      else if (d < 0.78 && ((x + y) % 2 === 0 || d < 0.62)) p.px(x, y, '#4a3a3c');
      else if (d < 1 && x % 2 === 0 && y % 2 === 0) p.px(x, y, '#5a4a48');
    }
  }
});
// A small heap of ash with a few charred twigs in it.
defineFx('ash', 14, 9, 3, (p, f) => {
  p.ell(7, 6, 6.2, 2.6, '#4a424c');
  p.ell(7, 5.2, 5, 2.2, '#8f8790');
  p.ell(6.4 + (f % 2), 4.4, 2.8, 1.4, '#b5adb4');
  p.rect(3 + f, 5, 4, 1, '#2f262b');
  p.rect(8, 3 + (f % 2), 1, 3, '#2f262b');
  p.px(11, 6, '#6b6470');
  p.px(2, 6, '#6b6470');
});
defineFx('puddle', 16, 9, 2, (p, f) => {
  p.ell(8, 4.6, 7 - f, 3.6, '#4a82ad');
  p.ell(8, 4.2, 6 - f, 2.9, '#75b8cd');
  p.rect(4 + f, 3, 4, 1, '#e3ffff');
  p.px(10, 5, '#b8e0dc');
});

// ----------------------------------------------------------------- motes
const EMBER: Spray = { ramp: RAMPS.ember, shape: 'dot', speed: [6, 34], up: [22, 62], grav: -14, drag: 0.25, life: [22, 52], size: [1.6, 1], sway: 2.5, jitter: 3, layer: 'over' };
const SPIT: Spray = { ramp: RAMPS.flame, shape: 'streak', speed: [70, 140], spread: 0.6, up: [10, 60], z: [3, 7], grav: 170, drag: 0.12, life: [10, 20], size: [4, 1], layer: 'over' };
const SOOT: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [2, 10], up: [16, 30], grav: -8, drag: 0.3, life: [26, 48], size: [3.6, 1], sway: 2, jitter: 3, z: [6, 10] };
const FLECK: Spray = { ramp: RAMPS.ash, shape: 'leaf', speed: [6, 26], up: [26, 54], grav: 34, drag: 0.15, life: [50, 90], size: [2, 1], sway: 4, jitter: 5, bounce: 0 };
const STEAM: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [8, 26], up: [18, 40], grav: -16, drag: 0.1, life: [20, 40], size: [5.4, 1.4], sway: 2, jitter: 3 };
const LURE: Spray = { ramp: RAMPS.ember, shape: 'dot', speed: [0, 0], life: [5, 8], size: [2, 1], jitter: 7, layer: 'over' };
const FIRELIGHT = '#ffab5a';

/** One tongue of fire at a point of the floor. */
export function fire(fx: Fx, x: number, y: number, size: 0 | 1 | 2, o: { delay?: number; every?: number; at?: () => { x: number; y: number } | null } = {}): void {
  const [id, , h] = FIRES[size]!;
  const at = o.at;
  fx.play(id, x, y - h / 2 + 1, { every: o.every ?? 3, delay: o.delay ?? 0, ...(at ? { at: () => { const q = at(); return q && { x: q.x, y: q.y - h / 2 + 1 }; } } : {}) });
}
/** The wrong thing to burn: a small, honest puff of steam. */
export function steam(fx: Fx, x: number, y: number, n = 4): void {
  fx.spray(STEAM, n, x, y);
}

const WET = new Set(['water', 'shallow', 'current', 'poison']);
const BURNS = new Set(['grass', 'tallgrass', 'wood', 'leaves', 'cloth', 'dirt', 'sand', 'veil']);
/** What fire leaves on this floor. */
function touchFloor(fx: Fx, g: Game, x: number, y: number, life: number): void {
  const m = floorAt(g, x, y);
  if (WET.has(m)) steam(fx, x, y, 3);
  else if (m === 'snow' || m === 'ice') {
    fx.decal('puddle', x, y, life);
    steam(fx, x, y, 2);
  } else if (m !== 'lava' && m !== 'pit') {
    fx.decal('scorch', x, y, BURNS.has(m) ? life : life * 0.6);
    // The last sparks in it wink out one by one.
    fx.act(70, (t) => {
      if (t > 14 && t % 13 === 0) fx.spray(EMBER, 1, x, y);
    });
  }
}

/** Frames until the racing front has come this far. */
const SPEED = 7;
const reach = (g: Game, x: number, y: number): number => Math.min(7, Math.round(Math.max(0, Math.hypot(x - g.p.x - 5, y - g.p.y - 4) - 10) / SPEED));

// ------------------------------------------------------------------- the cast
on('cast', (e, fx, g) => {
  if (e.kind !== 'flame') return;
  const len = Math.max(8, Math.hypot(e.tx - e.x, e.ty - e.y) + 5);
  const { x, y, dx, dy } = e;
  // It gathers at the tip: sparks from all round, a point of white heat.
  const tipX = x + dx * 10;
  const tipY = y + dy * 8 - 3;
  fx.spray(LURE, 6, tipX, tipY);
  fx.play('tick', tipX, tipY, { every: 1, layer: 'over' });
  // It races out, wider as it goes.
  let done = 0;
  fx.act(16, (t) => {
    const front = Math.min(len, 9 + t * SPEED);
    for (; done < front; done += 5) {
      const k = done / len;
      const wide = 2 + k * 7;
      const bx = x + dx * done;
      const by = y + dy * done + 4;
      const side = fx.rr(-wide, wide);
      fire(fx, bx - dy * side, by + dx * side * 0.8, done < 12 ? 2 : k > 0.55 ? 0 : 1, { every: k > 0.5 ? 3 : 2 });
      if (k > 0.3) {
        const s2 = side > 0 ? -wide : wide;
        fire(fx, bx - dy * s2 + fx.rr(-2, 2), by + dx * s2 * 0.8 + 1, fx.r() < 0.5 ? 1 : 2, { delay: 1 + Math.floor(fx.r() * 3), every: 2 });
      }
    }
    if (t % 2 === 0 && t < 10) {
      const d = front * fx.rr(0.5, 1);
      fx.spray(EMBER, 2, x + dx * d, y + dy * d, dx, dy);
    }
    return front < len || t < 10;
  });
  // The light runs with it, and the last of it hangs where it stopped.
  fx.light(x, y, 26, 34, FIRELIGHT, 24, { hold: 0.6, at: () => { const d = Math.min(len * 0.7, (fx.now - born) * SPEED); return { x: x + dx * d, y: y + dy * d }; } });
  const born = fx.now;
  // What it touched on the way.
  fx.later(9, () => {
    for (const k of [0.5, 0.95]) touchFloor(fx, g, x + dx * len * k, y + dy * len * k + 3, 150 + Math.floor(fx.r() * 60));
    fx.spray(SOOT, 3, x + dx * len * 0.8, y + dy * len * 0.8 + 2);
  });
});

// ------------------------------------------------------------ it hits a creature
on('hit', (e, fx, g) => {
  if (e.kind !== 'flame' || !e.actor) return;
  const a = e.actor;
  const wait = reach(g, e.x, e.y);
  fx.recoil(a, e.dx, e.dy, e.power, wait);
  fx.later(wait, () => {
    fx.play('impact:fire', e.x + e.dx * 2, e.y + e.dy * 2, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
    fx.spray(SPIT, 7, e.x + e.dx * 4, e.y + 5, e.dx, e.dy);
    fx.spray(EMBER, 4, e.x, e.y);
    fx.light(e.x, e.y, 30, 14, FIRELIGHT, 9);
    // It catches at the side the fire came from and runs across the body.
    for (let i = 0; i < 3; i++) {
      const k = i / 2 - 0.5;
      const ox = e.dx !== 0 ? k * a.w * 0.8 * Math.sign(e.dx) : fx.rr(-0.3, 0.3) * a.w;
      const oy = i === 1 ? 1 : -2;
      fire(fx, a.x, a.y, i === 1 ? 1 : 2, { delay: i * 3, at: () => ({ x: a.x + a.w / 2 + ox, y: a.y + a.h + oy }) });
    }
  });
});

// As long as it burns, small flames walk over it.
on('burn', (e, fx) => {
  const a = e.actor;
  if (!a) return;
  fx.act(900, (t) => {
    if (a.burn <= 0 || a.dead || a.remove || a.off) return false;
    if (t % 6 === 0) {
      const ox = fx.rr(-0.42, 0.42) * a.w;
      const oy = fx.rr(-0.55, 0.05) * a.h;
      fire(fx, a.x, a.y, t % 18 === 0 ? 1 : 2, { every: 2, at: () => (a.dead ? null : { x: a.x + a.w / 2 + ox, y: a.y + a.h + oy }) });
    }
    if (t % 11 === 0) fx.spray(EMBER, 1, a.x + a.w / 2, a.y);
    if (t % 23 === 0) fx.spray(SOOT, 1, a.x + a.w / 2, a.y - 2);
    return undefined;
  });
});
on('burnout', (e, fx) => {
  if (e.actor && !e.actor.dead) fx.spray(SOOT, 3, e.x, e.y - 2);
});

const EDGE = ['#fff6d0', '#ffd68a', '#f1a64e', '#e4572e', '#a83a24', '#4a2a2a', '#2f262b'];
/** A body burns from the side the fire came from, crawls over to the other, and falls to ash. */
function toAsh(fx: Fx, sprite: string, frame: number, x: number, y: number, size: number, dx: number, dy: number, wait: number, flip = false, life = 44): void {
  fx.consume(sprite, frame, x, y, dx, dy, EDGE, life, flip, wait);
  const foot = y + size;
  fx.act(wait + life, (t0) => {
    const t = t0 - wait;
    if (t < 0) return;
    const k = Math.min(1, t / (life * 0.72));
    if (t % 3 === 0 && t < life * 0.8) {
      // The front, wherever it is by now.
      const across = fx.rr(-0.42, 0.42) * size;
      const fxX = dx !== 0 ? x + (dx > 0 ? k : 1 - k) * size : x + size / 2 + across;
      const fyY = dx !== 0 ? foot + fx.rr(-size * 0.5, 0) : y + 5 + (dy > 0 ? k : 1 - k) * (size - 4);
      fire(fx, fxX, fyY, t % 9 === 0 ? 0 : t % 2 ? 1 : 2, { every: 3 });
      fx.spray(EMBER, 1, fxX, fyY - 4);
    }
    if (t % 8 === 4) fx.spray(SOOT, 1, x + size / 2, foot - size * 0.6);
  });
  fx.light(x + size / 2, y + size / 2, 36, 10, FIRELIGHT, wait + life + 12, { hold: 0.6 });
  fx.later(wait + Math.round(life * 0.6), () => {
    fx.decal('scorch', x + size / 2, foot - 4, 420);
    fx.decal('ash', x + size / 2, foot - 5, 400);
    fx.spray(FLECK, 6, x + size / 2, foot - 6);
  });
  // A thread of smoke for a while after.
  fx.act(wait + life + 110, (t) => {
    if (t > wait + life && t % 16 === 0) fx.spray(SOOT, 1, x + size / 2, foot - 4);
  });
}

on('kill', (e, fx, g) => {
  if (spellOf(g) !== 'flame' && !(e.actor && e.actor.burn > 0)) return;
  if (spellOf(g) !== 'flame') return;
  const a = e.actor!;
  const b = bodyAt(a);
  const wait = reach(g, e.x, e.y) + 4;
  chips(fx, e.mat, a, e.x, a.y + a.h, e.dx, e.dy, 0.6);
  toAsh(fx, a.sprite, a.frame, b.x, b.y, b.size, e.dx, e.dy, wait, b.flip, e.power >= 2 ? 46 : 32);
});

// ------------------------------------------------- what stood in the way burns up
on('clear', (e, fx, g) => {
  if (e.kind !== 'flame' || !e.actor) return;
  const a = e.actor;
  // (Where the game itself shows the thing burning, only the air round it is ours.)
  if (g.actors.some((o) => (o.type as string) === 'spent' && Math.abs(o.x - a.x) < 4 && Math.abs(o.y - a.y) < 4)) {
    fx.spray(EMBER, 8, e.x, e.y);
    fx.light(e.x, e.y, 36, 10, FIRELIGHT, 50, { hold: 0.6 });
    return;
  }
  toAsh(fx, a.sprite, a.frame, a.x, a.y, 16, e.dx, e.dy, reach(g, e.x, e.y));
});

on('resist', (e: FxEvent, fx, g) => {
  if (e.kind !== 'flame') return;
  fx.later(reach(g, e.x, e.y), () => steam(fx, e.x, e.y + 4, 5));
});
on('melt', (e, fx) => {
  steam(fx, e.x, e.y, 3);
  fx.decal('puddle', e.x, e.y + 2, 160);
});

// A torch or brazier takes the flame.
on('ignite', (e, fx) => {
  fire(fx, e.x, e.y + 2, 1);
  fire(fx, e.x + 3, e.y + 3, 2, { delay: 3 });
  fx.spray(SPIT, 5, e.x, e.y);
  fx.spray(EMBER, 5, e.x, e.y - 4);
  fx.ring(e.x, e.y + 5, 3, 16, 12, RAMPS.flame, { thick: 2, flat: 0.6, layer: 'floor' });
  fx.light(e.x, e.y, 52, 38, FIRELIGHT, 16);
});
on('douse', (e, fx) => fx.spray(SOOT, 4, e.x, e.y - 4));
