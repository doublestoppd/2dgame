// Flame, from the wand's tip to the ash. Fire always does the same four
// things: it gathers, it races out along the floor, it catches at ONE side and
// crawls across, and it leaves something behind (ash, a scorched floor, a
// drying puddle). Danger to the hero never looks like this: it is orange with
// a yellow heart, and it always moves away from him.

import { SPENT } from '../../../game/behaviors';
import type { FxEvent } from '../../../game/fx/events';
import { floorAt } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import type { Pix } from '../../art/draw';
import { drawSprite } from '../../art';
import { spellFrame } from '../../art/spellanim';
import { on, type Fx } from '../core';
import { inkOf, RAMPS, ramp, type Ramp } from '../palette';
import type { Layer, Spray } from '../particles';
import { arm, aimOf, dye, shrug, stopAt, tilesOf } from '../spells/tools';
import { defineFx, turnOf } from '../sprites';
import { bodyAt, chips, lasting, OWN_HITS, OWN_KILLS, spellOf } from './strike';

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

/** Where it strikes: five licks fanned out along the way it came, curling as they go. (No ball, no black rim: that is the wand's.) */
defineFx('impact:fire', 32, 32, 4, (p, f) => {
  const LICKS: readonly [number, number, number][] = [[-78, 9, 3], [-40, 13, 3], [0, 15, 0], [38, 13, -3], [76, 9, -3], [180, 6, 0]];
  const [out, skin, core] = ([['#ffd68a', '#fff6d0', '#fff6d0'], ['#e4572e', '#f1a64e', '#fff6d0'], ['#a83a24', '#e4572e', '#ffd68a'], ['#a83a24', '#a83a24', '#e4572e']] as const)[f]!;
  const from = [0, 0, 6, 11][f]!;
  const long = [0.75, 1, 1.05, 1.05][f]!;
  for (const [c, w] of [[out, 7], [skin, 4.5], [core, 2]] as const) for (const [a, len, bend] of LICKS) if (f < 3 || c !== core) arm(p, a, Math.min(from, len - 3), len * long, w - f, c, bend);
});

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
/** Thick white steam that stands above the fire. */
const CLOUD: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [3, 14], up: [18, 34], grav: -10, drag: 0.2, life: [20, 32], size: [7, 2], sway: 2, jitter: 2, layer: 'over' };
const DRIPS: Spray = { ramp: RAMPS.water, shape: 'dot', speed: [4, 20], up: [10, 30], z: [4, 9], grav: 300, life: [16, 26], size: [2, 1], land: 'die' };
const LURE: Spray = { ramp: RAMPS.ember, shape: 'dot', speed: [0, 0], life: [5, 8], size: [2, 1], jitter: 7, layer: 'over' };
/** The last sparks in the ash: orange, then red. */
const WINK: Spray = { ...EMBER, ramp: ramp('#f1a64e', '#e4572e', '#a83a24'), size: [1, 1], up: [8, 26] };
const FIRELIGHT = '#ffab5a';

/** One tongue of fire at a point of the floor. */
export function fire(fx: Fx, x: number, y: number, size: 0 | 1 | 2, o: { delay?: number; every?: number; at?: () => { x: number; y: number } | null; layer?: Layer } = {}): void {
  const [id, , h] = FIRES[size]!;
  const at = o.at;
  fx.play(id, x, y - h / 2 + 1, { every: o.every ?? 3, delay: o.delay ?? 0, yields: true, layer: o.layer ?? 'mid', ...(at ? { at: () => { const q = at(); return q && { x: q.x, y: q.y - h / 2 + 1 }; } } : {}) });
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
  if (WET.has(m) || (m === 'ice' && g.ice.size > 0)) steam(fx, x, y, 3);
  else if (m === 'snow' || m === 'ice') {
    fx.decal('puddle', x, y, life);
    steam(fx, x, y, 2);
  } else if (m !== 'lava' && m !== 'pit') {
    fx.decal('scorch', x, y, BURNS.has(m) ? life : life * 0.6);
    // The last sparks in it wink out one by one.
    fx.act(70, (t) => {
      if (t > 14 && t % 13 === 0) fx.spray(WINK, 1, x, y);
    });
  }
}

/** Frames until the racing front has come this far. */
const SPEED = 7;
const reach = (g: Game, x: number, y: number): number => Math.min(7, Math.round(Math.max(0, Math.hypot(x - g.p.x - 5, y - g.p.y - 4) - 10) / SPEED) + 1);
/** Has the hero thrown it in this very frame? (Things also catch by themselves.) */
const thrown = (g: Game): boolean => g.p.castT > 0.17 && g.save.spell === 'flame';

/** What must stay to be seen in the fire: `body` (tongues stand behind it), `bowl` (of a torch: none over it), `cold` (ice: it leaves no soot). */
interface Spot { x: number; y: number; r: number; until: number; what: 'body' | 'bowl' | 'cold' }
let spots: Spot[] = [];
const mark = (fx: Fx, what: Spot['what'], x: number, y: number, r: number, life = 40): void => {
  spots = spots.filter((s) => s.until > fx.now && s.until < fx.now + 200);
  spots.push({ x, y, r, until: fx.now + life, what });
};
const near = (fx: Fx, what: Spot['what'], x: number, y: number): boolean => spots.some((s) => s.what === what && s.until > fx.now && Math.abs(s.x - x) < s.r && Math.abs(s.y - y) < s.r * 0.9);
/** A tongue of the cast itself: behind a body that burns up, never over what it has just lit. */
function tongue(fx: Fx, x: number, y: number, size: 0 | 1 | 2, o: { delay?: number; every?: number }): void {
  if (near(fx, 'bowl', x, y)) return;
  if (near(fx, 'body', x, y)) fire(fx, x, y - 3, size, { ...o, layer: 'floor' });
  else fire(fx, x, y, size, o);
}

// ------------------------------------------------------------------- the cast
on('cast', (e, fx, g) => {
  if (e.kind !== 'flame') return;
  const { x, y, dx, dy } = e;
  const full = Math.max(8, Math.hypot(e.tx - e.x, e.ty - e.y) + 5);
  const wall = stopAt(g, e, full);
  const len = Math.min(full, wall - 1);
  // It gathers at the tip: sparks from all round, a point of white heat.
  const tipX = x + dx * 10;
  const tipY = y + dy * 8 - 3;
  fx.spray(LURE, 6, tipX, tipY);
  fx.play('tick', tipX, tipY, { every: 1, layer: 'over' });
  // It races out, wider as it goes.
  let done = 7;
  fx.act(16, (t) => {
    const front = Math.min(len, 9 + t * SPEED);
    for (; done < front; done += 5) {
      const k = done / full;
      const wide = 2 + k * 7;
      const bx = x + dx * done;
      const by = y + dy * done + 4;
      const side = fx.rr(-wide, wide);
      tongue(fx, bx - dy * side, by + dx * side * 0.8, done < 12 ? 2 : k > 0.55 ? 0 : 1, { every: k > 0.5 ? 3 : 2 });
      if (k > 0.3) {
        const s2 = side > 0 ? -wide : wide;
        tongue(fx, bx - dy * s2 + fx.rr(-2, 2), by + dx * s2 * 0.8 + 1, fx.r() < 0.5 ? 1 : 2, { delay: 1 + Math.floor(fx.r() * 3), every: 2 });
      }
    }
    if (t % 2 === 0 && t < 10) {
      const d = front * fx.rr(0.5, 1);
      fx.spray(EMBER, 2, x + dx * d, y + dy * d, dx, dy);
    }
    return front < len || t < 10;
  });
  // Against something that will not have it, it spreads to both sides and curls back.
  if (wall < full) {
    const at = Math.round((len - 9) / SPEED) + 1;
    for (const s of [-1, 1]) for (let i = 1; i < 4; i++) {
      const back = i * i * 1.3;
      tongue(fx, x + dx * (len - back) - dy * s * i * 5, y + dy * (len - back) + dx * s * i * 4 + 4, i === 1 ? 1 : 2, { delay: at + i * 2, every: 2 });
    }
    fx.later(at, () => fx.spray(SPIT, 5, x + dx * len, y + dy * len + 4, -dx, -dy));
  }
  // The light runs with it, and the last of it hangs where it stopped.
  const born = fx.now;
  fx.light(x, y, 26, 34, FIRELIGHT, 24, { hold: 0.6, at: () => { const d = Math.min(len * 0.7, (fx.now - born) * SPEED); return { x: x + dx * d, y: y + dy * d }; } });
  // What it touched on the way.
  fx.later(9, () => {
    for (const k of wall < full ? [0.6] : [0.5, 0.95]) {
      const px = x + dx * len * k;
      const py = y + dy * len * k + 3;
      if (!near(fx, 'cold', px, py) && !near(fx, 'bowl', px, py)) touchFloor(fx, g, px, py, 150 + Math.floor(fx.r() * 60));
    }
    if (!near(fx, 'cold', x + dx * len * 0.8, y + dy * len * 0.8)) fx.spray(SOOT, 3, x + dx * len * 0.8, y + dy * len * 0.8 + 2);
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
    // Whoever is still alive stands in front of the fire, not in it: only the lowest flames lick over him.
    if (!a.dead && a.type !== 'boss') fx.act(20, null, (ctx, cx, cy, t) => {
      if (t < 2 || a.dead || a.remove || a.off || a.sprite === '') return;
      const b = bodyAt(a);
      drawSprite(ctx, a.sprite, a.frame, Math.round(b.x - cx), Math.round(b.y - cy), { flip: b.flip, flash: t < 4 });
    });
    // It catches at the side the fire came from and runs across the body.
    for (let i = 0; i < 3; i++) {
      const k = i / 2 - 0.5;
      const ox = e.dx !== 0 ? k * a.w * 0.8 * Math.sign(e.dx) : fx.rr(-0.3, 0.3) * a.w;
      const oy = i === 1 ? 1 : -2;
      // (Low in front of it, high behind it: whoever is still alive is never out of sight.)
      fire(fx, a.x, a.y, 2, { delay: i * 3, layer: 'over', at: () => ({ x: a.x + a.w / 2 + ox, y: a.y + a.h + oy + 2 }) });
      fire(fx, a.x, a.y, 1, { delay: i * 3, at: () => ({ x: a.x + a.w / 2 + ox * 1.6, y: a.y + a.h - 5 }) });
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
      fire(fx, a.x, a.y, 2, { every: 2, at: () => (a.dead ? null : { x: a.x + a.w / 2 + ox, y: a.y + a.h + oy }) });
    }
    if (t % 11 === 0) fx.spray(EMBER, 1, a.x + a.w / 2, a.y);
    if (t % 23 === 0) fx.spray(SOOT, 1, a.x + a.w / 2, a.y - 2);
    return undefined;
  });
});
on('burnout', (e, fx) => {
  if (e.actor && !e.actor.dead) fx.spray(SOOT, 3, e.x, e.y - 2);
});

const HOT = ['#fff6d0', '#ffd68a', '#f1a64e', '#e4572e'] as const;
const COAL = ['#f1783a', '#a83a24', '#4a2a2a', '#2f262b', '#1f1a24', '#1f1a24'] as const;
/** Frames a body stands in the fire as a black shape, and takes to fall to ash. */
const BLACK = 13;
/** It glows, stands there black with the fire behind it, and is eaten from the top down to a heap of ash. */
function toAsh(fx: Fx, sprite: string, frame: number, x: number, y: number, size: number, wait: number, flip: boolean, fall: number): void {
  const hot = dye(sprite, frame, flip, HOT);
  const coal = dye(sprite, frame, flip, COAL);
  const foot = y + size;
  const mid = x + size / 2;
  const end = wait + BLACK + fall;
  mark(fx, 'body', mid, foot, size / 2 + 12, end);
  fx.act(end, (t0) => {
    const t = t0 - wait;
    if (t < 0) return;
    if (t < BLACK + fall * 0.6 && t % 4 === 0) fire(fx, mid + fx.rr(-0.5, 0.5) * size, foot - 3, t % 8 === 0 ? 0 : 1, { every: 2, layer: 'floor' });
    if (t < BLACK && t % 5 === 0) fire(fx, mid + fx.rr(-0.45, 0.45) * size, foot + 2, 2, { every: 2 });
    if (t % 4 === 2) fx.spray(EMBER, 1, mid + fx.rr(-0.4, 0.4) * size, foot - size * 0.6);
    // What falls off it goes up as flakes.
    if (t > BLACK && t % 4 === 0) fx.spray(FLECK, 1, mid + fx.rr(-0.4, 0.4) * size, y + ((t - BLACK) / fall) * size);
  }, (ctx, cx, cy, t0) => {
    const t = t0 - wait;
    const px = Math.round(x - cx);
    const py = Math.round(y - cy);
    if (t < 0) return void drawSprite(ctx, sprite, frame, px, py, { flip });
    if (t < BLACK) return void ctx.drawImage(t < 3 ? hot : coal, px + (t >= 3 && t < 9 && t % 4 < 2 ? 1 : 0), py);
    const k = (t - BLACK) / fall;
    for (let i = 0; i < size; i += 2) {
      const cut = Math.max(0, Math.round(k * (size + 6) - ((i * 7) % 9) * 0.7));
      if (cut >= size) continue;
      ctx.drawImage(coal, i, cut, 2, size - cut, px + i, py + cut, 2, size - cut);
      // Its edge still glows. (Only where there is something of it.)
      ctx.drawImage(hot, i, cut, 2, 1, px + i, py + cut, 2, 1);
    }
  });
  fx.light(mid, y + size / 2, 36, 10, FIRELIGHT, end + 12, { hold: 0.6 });
  fx.later(wait + BLACK + Math.round(fall * 0.7), () => {
    fx.decal('scorch', mid, foot - 4, 420);
    fx.decal('ash', mid, foot - 5, 400);
    fx.spray(FLECK, 4, mid, foot - 6);
  });
  // A thread of smoke for a while after.
  fx.act(end + 80, (t) => {
    if (t > end && t % 16 === 0) fx.spray(SOOT, 1, mid, foot - 4);
  });
}

on('kill', (e, fx, g) => {
  if (spellOf(g) !== 'flame') return;
  const a = e.actor!;
  const b = bodyAt(a);
  const wait = reach(g, e.x, e.y) + 1;
  const fall = e.power >= 2 ? 22 : 14;
  lasting(e, wait + BLACK + fall);
  chips(fx, e.mat, a, e.x, a.y + a.h, e.dx, e.dy, 0.6);
  toAsh(fx, a.sprite, a.frame, b.x, b.y, b.size, wait, b.flip, fall);
});

// ------------------------------------------------- what stood in the way burns up
// The game itself shows each tile burning, one after the other from where it was struck (src/platform/gates.ts): the
// light, the heat and the sparks go with that front, and a last thread of smoke stands where it has passed.
on('clear', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'flame' || !a) return;
  const front = tilesOf(fx, a, 'flame');
  if (e.mat === 'ice' || a.props.kind === 'ice') return thawed(fx, a.x + a.w / 2, a.y + a.h / 2, front);
  const burn = Math.round(SPENT.tile * 60);
  const end = Math.max(...front.map((t) => t.at)) + burn;
  fx.act(end + 90, (t) => {
    for (const s of front) {
      const k = t - s.at;
      if (k === 4) {
        fx.light(s.x, s.y - 4, front.length > 1 ? 34 : 38, 14, FIRELIGHT, burn, { hold: 0.55 });
        fx.spray(SPIT, 3, s.x, s.y - 2);
      }
      if (k > 4 && k < burn && k % 7 === 0) fx.spray(EMBER, 1, s.x + fx.rr(-6, 6), s.y - 6);
      if (k === burn - 8) fx.spray(FLECK, 4, s.x, s.y - 4);
      if (k > burn - 6 && k < burn + 80 && (k + s.x) % 24 === 0) fx.spray(SOOT, 1, s.x + fx.rr(-3, 3), s.y - 2);
    }
  });
  // (A whole wall of it: the air over it trembles.)
  if (front.length >= 6) fx.act(end, () => fx.haze(a.x, a.y - 18, a.w, a.h + 10));
});

/** Ice does not burn: it hisses from top to toe, drips, and is a puddle. */
function thawed(fx: Fx, x: number, y: number, front: { x: number; y: number; at: number }[]): void {
  mark(fx, 'cold', x, y, 26, 30);
  const end = Math.max(...front.map((t) => t.at)) + 50;
  fx.act(end, (t) => {
    for (const s of front) {
      const k = t - s.at;
      if (k >= 2 && k < 30 && k % 5 === 2) fx.spray(CLOUD, 2, s.x + fx.rr(-6, 6), s.y - 6);
      if (k > 6 && k < 36 && k % 7 === 0) fx.spray(DRIPS, 1, s.x + fx.rr(-6, 6), s.y - 2);
      if (k === 40) fx.decal('puddle', s.x, s.y - 1, 200);
    }
  });
}

on('resist', (e: FxEvent, fx, g) => {
  if (e.kind !== 'flame') return;
  const wait = reach(g, e.x, e.y);
  shrug(fx, e.actor, wait);
  hiss(fx, e.x + e.dx * 3, e.y + 4, wait);
});
/** Steam to the height of a body: it outlives the fire that made it. */
function hiss(fx: Fx, x: number, y: number, wait: number): void {
  fx.act(wait + 14, (t) => {
    if (t >= wait && (t - wait) % 4 === 0) fx.spray(CLOUD, 2, x + fx.rr(-4, 4), y - (t - wait) * 0.5);
  });
}
// It was not fire this wanted: it hisses, and the fire turns away from it.
on('wrong', (e, fx, g) => {
  if (e.kind !== 'flame') return;
  const d = aimOf(e, g);
  mark(fx, 'cold', e.x, e.y, 20, 30);
  const wait = reach(g, e.x - d.x * 8, e.y - d.y * 8) + 2;
  hiss(fx, e.x - d.x * 7, e.y - d.y * 7 + 2, wait);
  fx.later(wait, () => fx.play('tick', e.x - d.x * 8, e.y - d.y * 8 - 2, { every: 2, layer: 'over' }));
});
// Ice on water goes back to being water. When it is the fire that takes it, each tile waits for the fire.
on('melt', (e, fx, g) => {
  const wait = thrown(g) ? reach(g, e.x, e.y) + 1 : 0;
  const gone = (): void => {
    fx.ring(e.x, e.y, 3, 11, 18, RAMPS.water, { flat: 0.6, layer: 'floor' });
    fx.spray(wait > 0 ? CLOUD : STEAM, wait > 0 ? 4 : 1, e.x, e.y);
    if (wait > 0) fx.later(6, () => fx.spray(CLOUD, 2, e.x, e.y));
  };
  if (wait === 0) return gone();
  fx.act(wait, null, (ctx, cx, cy) => drawSprite(ctx, 'ice_sheet', 2, Math.round(e.x - 8 - cx), Math.round(e.y - 8 - cy)), 'floor');
  fx.later(wait, gone);
});

// A torch or brazier takes the flame, when the fire has got there; then there is nothing before it but its own light.
on('ignite', (e, fx, g) => {
  const a = e.actor;
  const wait = thrown(g) ? reach(g, e.x, e.y) : 0;
  mark(fx, 'bowl', e.x, e.y + 5, 13, 24);
  if (a && wait > 0 && a.sprite === 'torch') {
    fx.hide(a, wait);
    fx.act(wait, null, (ctx, cx, cy) => drawSprite(ctx, 'torch', spellFrame('torch', g.time), Math.round(a.x - cx), Math.round(a.y - cy)), 'floor');
  }
  fx.later(wait, () => {
    fire(fx, e.x, e.y - 1, 1, { every: 2 });
    fx.spray(SPIT, 5, e.x, e.y);
    fx.spray(EMBER, 5, e.x, e.y - 4);
    fx.light(e.x, e.y, 52, 38, FIRELIGHT, 22);
  });
  fx.later(wait > 0 ? wait + 8 : 0, () => {
    fx.ring(e.x, e.y + 5, 5, 20, 12, RAMPS.flame.slice(0, 3), { thick: 3, flat: 0.6, layer: 'floor' });
    fx.spray(EMBER, 6, e.x, e.y - 6);
  });
});
on('douse', (e, fx) => fx.spray(SOOT, 4, e.x, e.y - 4));
