// The gift of Flame. Without a word it has to say: this burns, it runs along the floor, it lights what is cold, and now it
// is yours.
//
//   0     burn    the stone gets hot from behind: the channels go red, yellow, white, and a fire is seen through the sign
//   out   burst   it burns through and pours down the slab and over the floor, to him
//   ring          two heads of fire run round him, one each way, and leave it standing behind them
//   closed        they meet in front of his feet: the ring stands, turns, and leaps up
//   lamps         a spark flies from it to every lamp in the room, and they catch
//   fold  fold    the ring draws in, winds up round him and goes into the tip of the wand
//   into          it is in; the sign is dead and smokes

import { hash, type Pix } from '../../art/draw';
import { SIGN } from '../../art/tabletsign';
import type { Point } from '../core';
import { inkOf, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { fire, paintFire } from '../effects/flame';
import { cinematic, type Stage, type Thing } from './stage';
import { foldIn, given, glow } from './tools';

// --------------------------------------------------------------- pictures
/** A fire that stays: four pictures that go round, its foot on the lowest row. Three sizes, and what is left before it is gone. */
const STANDS = [[7, 9], [9, 13], [12, 19]] as const;
STANDS.forEach(([w, h], n) => defineFx(`gift:fire${n}`, w, h, 4, (p, f) => stand(p, w, h, f)));
function stand(p: Pix, w: number, h: number, f: number): void {
  const a = (f / 4) * Math.PI * 2, tall = h * (0.86 + 0.12 * Math.sin(a));
  for (let y = 0; y < tall; y++) {
    const u = y / tall;
    const mid = w / 2 + Math.sin(a - u * 4.2) * u * w * 0.2;
    const half = (w / 2 - 0.4) * (u < 0.2 ? 0.66 + u * 1.5 : Math.pow(1 - (u - 0.2) / 0.8, 0.75));
    for (let x = Math.ceil(mid - half - 0.5); x <= mid + half - 0.5; x++) {
      const heat = (1 - Math.abs(x + 0.5 - mid) / (half + 0.01)) * 2.5 + (1 - u) * 1.6;
      p.px(x, h - 1 - y, inkOf(RAMPS.flame[heat > 3 ? 0 : heat > 2.2 ? 1 : heat > 1.25 ? 2 : heat > 0.4 ? 3 : 4]!));
    }
  }
}
/** The fire behind the sign: what is seen through the stone where the outline of the great tongue closes. Eight pictures. */
defineFx('gift:behind', SIGN.w, SIGN.h, 8, (p, f) => {
  const tall = new (p.constructor as typeof Pix)(17, 22);
  paintFire(tall, 17, 22, 1 + (f % 4), 7);
  for (let y = 0; y < SIGN.h; y++) for (let x = 0; x < SIGN.w; x++) {
    // Inside the outline: broad below, a point above.
    const u = (22 - y) / 20, half = u < 0 || u > 1 ? -1 : u < 0.3 ? 5.4 + u * 9 : 8.1 * Math.pow(1 - (u - 0.3) / 0.7, 0.8);
    if (Math.abs(x - 12.8 + Math.max(0, u - 0.5) * 1.5) > half - 0.7) continue;
    const c = tall.get(x - 4, y - 1);
    p.px(x, y, c ?? inkOf(RAMPS.flame[hash(x, y + f * 3, 2) < 0.5 ? 4 : 5]!));
  }
});
/** The head of the running fire: a low flame with three tongues that lean back from where it goes (to the right; the left one is turned over). */
defineFx('gift:head', 19, 14, 3, (p, f) => {
  for (const [x, h, w, n] of [[4, 6, 2.6, 2], [8.5, 9, 3.4, 1], [13.5, 12, 4.4, 0]] as const) {
    const tall = h + ((f + n) % 3) - 1;
    for (let y = 0; y < tall; y++) {
      const u = y / tall, mid = x - u * u * tall * 0.62, half = (w - 0.3) * (u < 0.24 ? 0.55 + u * 1.9 : Math.pow(1 - (u - 0.24) / 0.76, 0.8));
      for (let k = Math.ceil(mid - half - 0.5); k <= mid + half - 0.5; k++) {
        const heat = (1 - Math.abs(k + 0.5 - mid) / (half + 0.01)) * 2.4 + (1 - u) * 1.5 - n * 0.35;
        p.px(k, 13 - y, inkOf(RAMPS.flame[heat > 2.9 ? 0 : heat > 2 ? 1 : heat > 1.1 ? 2 : heat > 0.4 ? 3 : 4]!));
      }
    }
  }
});
/** The front of what pours out of the stone: a tongue that points where it runs. */
defineFx('gift:tip', 9, 13, 3, (p, f) => {
  for (let y = 0; y < 13; y++) {
    const u = y / 12, half = 3.6 * (u < 0.55 ? 0.35 + u * 1.18 : Math.pow(1 - (u - 0.55) / 0.46, 0.7)), mid = 4.5 + Math.sin(f * 2.1 + y * 0.6) * (1 - u) * 1.4;
    for (let k = Math.ceil(mid - half - 0.5); k <= mid + half - 0.5; k++) {
      const heat = (1 - Math.abs(k + 0.5 - mid) / (half + 0.01)) * 2.2 + u * 1.6;
      p.px(k, y, inkOf(RAMPS.flame[heat > 3 ? 0 : heat > 2.1 ? 1 : heat > 1.2 ? 2 : 3]!));
    }
  }
});

// ----------------------------------------------------------------- motes
const EMBER: Spray = { ramp: RAMPS.ember, shape: 'dot', speed: [4, 26], up: [26, 70], grav: -12, drag: 0.3, life: [26, 56], size: [2, 1], sway: 3, jitter: 3, layer: 'over' };
const SPIT: Spray = { ramp: RAMPS.flame, shape: 'streak', speed: [40, 110], up: [10, 60], z: [2, 6], grav: 170, drag: 0.14, life: [12, 24], size: [4, 1], layer: 'over' };
const DROP: Spray = { ramp: RAMPS.flame, shape: 'tongue', speed: [2, 14], up: [2, 14], z: [0, 3], grav: -20, life: [10, 20], size: [4, 1], jitter: 2, layer: 'over' };
const SMOKE: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [1, 6], up: [12, 24], grav: -5, drag: 0.4, life: [36, 64], size: [4, 1], sway: 2.5, jitter: 5 };

// ------------------------------------------------------------- the ring
/** How many fires stand in it, and its two half widths. */
const MANY = 16, WIDE = 26, DEEP = 18;
const smooth = (k: number): number => k * k * (3 - 2 * k);
/** The spot of a fire: 0 behind him, under the stone; half way round, in front of his feet. */
function onRing(s: Stage, k: number, r = 1): Point {
  const a = k * Math.PI * 2 - Math.PI / 2;
  return { x: s.hero.x + Math.cos(a) * WIDE * r, y: s.hero.y - 1 + Math.sin(a) * DEEP * r };
}
/** Where fire number `i` is right now, how large (0 to 2) and how high over the floor; null while it does not burn. */
function burning(s: Stage, i: number): { p: Point; size: number; z: number } | null {
  if (s.t >= s.at('into')) return null;
  const k = i / MANY, from = Math.min(k, 1 - k) * 2, run = s.part('ring', 'closed');
  if (from > run || s.t < s.at('ring')) return null;
  const closed = s.t - s.at('closed'), f = smooth(s.part('fold', 'into'));
  // Once it is closed it turns, slowly, and then with the pull of the wand.
  const turn = closed > 0 ? (closed * 0.0014) + f * f * 0.9 : 0;
  // It leaps up as it closes, and stands lower afterwards; drawn in it climbs round him.
  const fresh = (run - from) * (s.at('closed') - s.at('ring'));
  const leap = closed >= 0 && closed < 16 ? 1 : 0;
  const p = onRing(s, k + turn, 1 - f * 0.94);
  const z = f * f * 22 * (0.6 + 0.4 * ((i % 3) / 2));
  const size = f > 0.55 ? 0 : fresh < 5 && closed < 0 ? 0 : (i % 3 === 0 ? 2 : 1) + leap - (f > 0.25 ? 1 : 0);
  return { p, size: Math.max(0, Math.min(2, size)), z };
}
function drawRing(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number, front: boolean): void {
  for (let i = 0; i < MANY; i++) {
    const b = burning(s, i);
    if (!b || (b.p.y >= s.hero.y) !== front) continue;
    // (Not up a wall, and not over water.)
    if (b.z < 1 && s.ground(b.p.x, b.p.y) !== 0) continue;
    const h = STANDS[b.size]![1];
    s.fx.cell(ctx, `gift:fire${b.size}`, ((s.t >> 2) + i * 3) & 3, b.p.x, b.p.y - b.z - h / 2 + 1, 0, 0, cx, cy);
  }
  if (!s.during('ring', 'closed')) return;
  // The two heads, one each way. (The picture leans away from where it is going.)
  const run = s.part('ring', 'closed') / 2;
  for (const side of [1, -1]) {
    const p = onRing(s, side > 0 ? run : 1 - run);
    if ((p.y >= s.hero.y) !== front) continue;
    // Over the top of the ring it runs outwards; in front of him it comes back.
    const right = (side > 0) === (run < 0.25);
    ctx.save();
    ctx.translate(Math.round(p.x - cx), Math.round(p.y - 5 - cy));
    if (!right) ctx.scale(-1, 1);
    s.fx.cell(ctx, 'gift:head', (s.t >> 2) % 3, 0, 0, 0, 0, 0, 0);
    ctx.restore();
  }
}

/** The way of the pour: down the slab from the sign, over the step, across to the ring behind him. `side` -1, 0, 1: three streams. */
function pour(s: Stage, k: number, side: number): Point {
  const top = { x: s.sign.x + side * 7, y: s.sign.y + 7 }, step = { x: s.foot.x + side * 13, y: s.foot.y - 2 }, end = onRing(s, 0);
  if (k < 0.45) { const q = k / 0.45; return { x: top.x + (step.x - top.x) * q * q, y: top.y + (step.y - top.y) * q }; }
  const q = (k - 0.45) / 0.55;
  return { x: step.x + (end.x - step.x) * smooth(q), y: step.y + (end.y - step.y) * q };
}

let lamps: Thing[] = [];
const FLY = 22;
/** From the ring to a lamp, in a bow. */
function toLamp(s: Stage, o: Thing, k: number): Point {
  const a = Math.atan2((o.y - s.hero.y) / DEEP, (o.x - s.hero.x) / WIDE);
  const from = { x: s.hero.x + Math.cos(a) * WIDE, y: s.hero.y + Math.sin(a) * DEEP - 6 };
  return { x: from.x + (o.x - from.x) * k, y: from.y + (o.y - 5 - from.y) * k - Math.sin(k * Math.PI) * 24 };
}

cinematic('flame', {
  dusk: '#807894',
  begin(s) {
    lamps = s.lamps.slice(0, 6);
  },
  step(s, fx) {
    const { sign, hero } = s;
    // ---- burn: heat in the stone
    if (s.t < s.at('out')) {
      const k = s.part('', 'out');
      fx.haze(sign.x - 18, sign.y - 24, 36, 40, 1);
      if (s.every(6)) fx.spray({ ...EMBER, jitter: 9 }, k > 0.5 ? 2 : 1, sign.x, sign.y + 4);
      if (s.every(12)) glow(s, fx, sign.x, sign.y + 6, 30 + Math.floor(k * 4) * 8, 30 + Math.floor(k * 4) * 8, '#ff8a3a', 14);
      if (!s.calm && k > 0.6 && s.every(9)) fx.spray(SPIT, 1, sign.x + fx.rr(-9, 9), sign.y + 8, 0, 1);
    }
    // ---- burst
    if (s.hit('out')) {
      fx.flash('#ffb060', 0.3, 8);
      fx.jolt(0, 1, 1.4);
      glow(s, fx, sign.x, sign.y + 10, 100, 64, '#ff9a4a', s.at('ring') - s.at('out') + 30, { hold: 0.5 });
      fx.ring(sign.x, sign.y, 8, 46, 18, RAMPS.flame, { thick: 4, flat: 0.95, layer: 'over' });
      fx.spray(SPIT, 14, sign.x, sign.y + 8, 0, 1);
      fx.spray({ ...EMBER, jitter: 12 }, 12, sign.x, sign.y);
    }
    if (s.during('out', 'ring')) {
      const k = s.part('out', 'ring') * 1.25;
      for (const side of [-1, 0, 1]) if (k <= 1) { const p = pour(s, k, side); fx.spray({ ...DROP, size: [3, 1] }, 1, p.x, p.y - 3); }
      if (s.every(5)) fire(fx, s.foot.x + fx.rr(-13, 13), s.foot.y + 1, 0, { every: 3 });
    }
    // ---- round him
    if (s.during('ring', 'closed')) {
      const run = s.part('ring', 'closed') / 2;
      for (const k of [run, 1 - run]) {
        const p = onRing(s, k);
        if (s.every(2)) fx.spray(EMBER, 1, p.x, p.y - 4);
        if (s.every(4)) fx.spray(SPIT, 1, p.x, p.y);
      }
    }
    if (s.hit('ring')) glow(s, fx, hero.x, hero.y, 56, 72, '#ff9a4a', s.at('fold') - s.at('ring') + 8, { hold: 1 });
    if (s.hit('closed')) {
      const p = onRing(s, 0.5);
      fx.ring(hero.x, hero.y, WIDE - 6, WIDE + 34, 22, RAMPS.flame, { thick: 4, flat: DEEP / WIDE, layer: 'floor' });
      fx.spray(SPIT, 10, p.x, p.y);
      fx.jolt(0, -1, 1);
      fx.heroMove(14, (t) => ({ y: t < 6 ? -1 : 0 }));
    }
    if (s.during('closed', 'fold')) {
      if (s.every(3)) { const p = onRing(s, fx.rr(0, 1)); fx.spray(EMBER, 1, p.x, p.y - 6); }
      fx.haze(hero.x - WIDE, hero.y - DEEP - 20, WIDE * 2, 26, 1);
    }
    // ---- the lamps
    lamps.forEach((o, i) => {
      const from = i * 5 - FLY;
      if (s.hit('lamps', from)) {
        let n = 0;
        fx.trail(() => (n > FLY ? null : toLamp(s, o, n++ / FLY)), RAMPS.flame, 9, { width: 3, layer: 'over' });
      }
      if (!s.hit('lamps', i * 5)) return;
      fx.spray(SPIT, 6, o.x, o.y - 4);
      fx.spray(EMBER, 4, o.x, o.y - 6);
      fx.ring(o.x, o.y - 4, 3, 18, 14, RAMPS.flame, { thick: 2, flat: 1, layer: 'over' });
      glow(s, fx, o.x, o.y - 4, 44, 32, '#ffab5a', o.actor ? 40 : s.at('end') - s.t + 10, { hold: 0.7 });
    });
    // ---- into the wand
    if (s.hit('fold')) glow(s, fx, hero.x, hero.y - 8, 64, 30, '#ffab5a', s.at('into') - s.at('fold'), { hold: 0.3 });
    if (s.during('fold', 'into')) {
      foldIn(s, fx);
      if (s.every(2)) { const b = burning(s, Math.floor(fx.rr(0, MANY))); if (b) fx.spray({ ...DROP, up: [30, 60] }, 1, b.p.x, b.p.y - b.z); }
    }
    if (s.hit('into')) {
      given(s, fx);
      for (let i = 0; i < 6; i++) { const p = onRing(s, i / 6 + 0.08); fx.decal('scorch', p.x, p.y, 420); }
      for (let i = 0; i < 9; i++) fx.later(i * 6, () => fx.spray(SMOKE, 1, sign.x, sign.y + 6));
      for (let i = 0; i < 5; i++) fx.later(4 + i * 5, () => fx.spray(EMBER, 1, hero.x + fx.rr(-24, 24), hero.y + fx.rr(-12, 12)));
    }
  },
  // (Fire shines by itself, so it is drawn above the dusk. Only at the last, close about him, does the far half go behind him.)
  floor(ctx, s, cx, cy) {
    if (s.part('fold', 'into') > 0.5) drawRing(ctx, s, cx, cy, false);
  },
  over(ctx, s, cx, cy) {
    // (What runs over the floor has a point.)
    const run = s.part('out', 'ring') * 1.25;
    if (s.during('out', 'ring') && run <= 1) for (const side of [-1, 0, 1]) { const p = pour(s, run, side); s.fx.cell(ctx, 'gift:tip', ((s.t >> 1) + side + 3) % 3, p.x, p.y - 2, 0, 0, cx, cy); }
    if (s.part('fold', 'into') <= 0.5) drawRing(ctx, s, cx, cy, false);
    drawRing(ctx, s, cx, cy, true);
    // The brackets on the walls burn as long as he does. (A brazier burns on by itself.)
    lamps.forEach((o, i) => { if (!o.actor && s.t >= s.at('lamps') + i * 5 && s.t < s.at('end') - i * 2) s.fx.cell(ctx, 'gift:fire0', ((s.t >> 2) + i) & 3, o.x, o.y - 8, 0, 0, cx, cy); });
    // The channels of the sign: red, orange, white, from the middle outwards; and the fire behind it.
    const out = s.at('out');
    if (s.t >= s.at('into')) return;
    const x0 = Math.round(s.corner.x + SIGN.x - cx), y0 = Math.round(s.corner.y + SIGN.y - cy);
    const f = s.part('fold', 'into');
    if (s.t > out * 0.55 && f < 0.7) s.fx.cell(ctx, 'gift:behind', (s.t >> 2) & 7, s.corner.x + SIGN.x + SIGN.w / 2, s.corner.y + SIGN.y + SIGN.h / 2, 0, s.t < out * 0.75 ? 3 : s.t < out || f > 0.35 ? 1 : 0, cx, cy);
    for (const c of s.signs.cells) {
      const far = Math.hypot(c.x - 13, c.y - 14) / 15;
      const hot = s.t < out ? (s.t / out) * 2.6 - far : 1.9 - f * 3 + (((s.t >> 2) + c.x + c.y) % 5 === 0 && !s.calm ? 0.5 : 0);
      if (hot < 0) continue;
      ctx.fillStyle = inkOf(RAMPS.flame[hot > 1.5 ? 0 : hot > 0.95 ? 1 : hot > 0.45 ? 2 : 3]!);
      ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1);
    }
  },
});
