// The gift of Lightning. Without a word it has to say: it does not fly, it is suddenly there; it leaps from one thing to
// the next; and it comes to whoever holds up the wand.
//
//   0       dread   the light of the room drains into the stone; hairs of it creep over the slab, dust stands up from the floor
//   out     first   a stroke from the sign to the far pillar: for a blink the whole room is seen, with hard black shadows
//   second          from that pillar to the other one
//   third           and from there up to the wall; what has been struck stays joined by a humming thread
//   hush            everything goes out. Black. Only small stars on what was struck, and one on the wand. No sound
//   fold    strike  all of them at once into the raised wand, and he a black shape under it
//   into            the last threads run down into it; it is his

import { hash } from '../../art/draw';
import { setHush } from '../ambience';
import { line, type Point } from '../core';
import { inkOf, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { dye } from '../spells/tools';
import { cinematic, type Stage } from './stage';
import { foldIn, given, glow } from './tools';

const [WHITE, PALE, GOLD, AMBER, BROWN] = RAMPS.lightning.map(inkOf) as [string, string, string, string, string];
const LIGHT = '#fff0a0';
/** The room without light, and as it is seen by a stroke: the full blaze, and how it dies down. */
const NIGHT = '#1b1730';
const BLAZE = ['#fff6dc', '#b9a4b4', '#6a5878', '#3a3050'] as const;

const SPARK: Spray = { ramp: RAMPS.lightning, shape: 'streak', speed: [60, 150], up: [10, 80], z: [3, 8], grav: 320, drag: 0.12, life: [12, 26], size: [4, 1], bounce: 0.5, layer: 'over' };
/** Dust that stands up from the floor and hangs there, because the air pulls at it. */
const STAND: Spray = { ramp: RAMPS.dust, shape: 'dot', speed: [0, 1], up: [3, 12], grav: -4, life: [30, 60], size: [1, 1], layer: 'over' };
const SMOKE: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [1, 6], up: [12, 24], grav: -5, drag: 0.4, life: [36, 64], size: [4, 1], sway: 2.5, jitter: 3 };

// ------------------------------------------------------------ the strokes
interface Bolt { main: number[]; twigs: number[][] }
const bolts = new Map<string, Bolt>();
/** Long straights and sharp corners, `n` twigs. The same numbers always give the same stroke. */
function bolt(a: Point, b: Point, jag: number, twigs: number, seed: number): Bolt {
  const key = `${a.x},${a.y},${b.x},${b.y},${jag},${twigs},${seed}`;
  const known = bolts.get(key);
  if (known) return known;
  if (bolts.size > 90) bolts.clear();
  let k = 0;
  const r = (): number => hash(seed * 7 + k++, Math.round(a.x + b.y), 5);
  // Broken in two at some place near its middle, and each half again, by less every time: large bends with small ones in them.
  const way = (x0: number, y0: number, x1: number, y1: number, j: number): number[] => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 9) return [x0, y0, x1, y1];
    const q = 0.34 + r() * 0.32, o = (r() < 0.5 ? -1 : 1) * Math.min(j, len * 0.3) * (0.45 + r() * 0.55);
    const x = x0 + (x1 - x0) * q - ((y1 - y0) / len) * o, y = y0 + (y1 - y0) * q + ((x1 - x0) / len) * o;
    return [...way(x0, y0, x, y, j * 0.62), ...way(x, y, x1, y1, j * 0.62).slice(2)];
  };
  const main = way(a.x, a.y, b.x, b.y, jag), list: number[][] = [], dir = Math.atan2(b.y - a.y, b.x - a.x);
  for (let i = 0; i < twigs; i++) {
    const at = 2 * (1 + Math.floor(r() * Math.max(1, main.length / 2 - 2))), an = dir + (i % 2 ? 1 : -1) * (0.5 + r() * 0.6), l = 14 + r() * 16;
    const x = main[at]!, y = main[at + 1]!;
    list.push(way(x, y, x + Math.cos(an) * l, y + Math.sin(an) * l, 4));
  }
  const made = { main, twigs: list };
  bolts.set(key, made);
  return made;
}
/** One line through the points; `from` and `to`: only this share of it. */
function trace(ctx: CanvasRenderingContext2D, p: readonly number[], cx: number, cy: number, w: number, color: string, from = 0, to = 1): void {
  ctx.fillStyle = color;
  const n = p.length / 2 - 1, a = from * n, b = to * n;
  for (let i = Math.floor(a); i < b; i++) {
    const x0 = p[i * 2]!, y0 = p[i * 2 + 1]!, dx = p[i * 2 + 2]! - x0, dy = p[i * 2 + 3]! - y0, k0 = Math.max(0, a - i), k1 = Math.min(1, b - i);
    line(ctx, x0 + dx * k0 - cx, y0 + dy * k0 - cy, x0 + dx * k1 - cx, y0 + dy * k1 - cy, w);
  }
}
/** The full stroke, `t` frames after it has struck; at last only a thread is left. */
function drawStroke(ctx: CanvasRenderingContext2D, s: Stage, a: Point, b: Point, t: number, seed: number, cx: number, cy: number): void {
  // Struck; dim; struck again another way; thin.
  const again = !s.calm && t >= 6 ? 1 : 0;
  const { main, twigs } = bolt(a, b, 17, again ? 3 : 5, seed + again * 3);
  const w = s.calm ? (t < 10 ? 3 : t < 18 ? 2 : 1) : t < 4 ? 3 : t < 6 ? 1 : t < 9 ? 2 : 1;
  if (w === 3) trace(ctx, main, cx, cy, 7, AMBER);
  if (w > 1) {
    for (const k of twigs) trace(ctx, k, cx, cy, 3, w === 3 ? AMBER : BROWN);
    trace(ctx, main, cx, cy, 5, w === 3 ? GOLD : AMBER);
    for (const k of twigs) trace(ctx, k, cx, cy, 1, WHITE);
  } else trace(ctx, main, cx, cy, 3, BROWN);
  trace(ctx, main, cx, cy, w, w === 1 ? PALE : WHITE);
}
/** What stays between two things that were struck: a thread that hums, and beads of light that run along it. */
function drawThread(ctx: CanvasRenderingContext2D, s: Stage, a: Point, b: Point, seed: number, cx: number, cy: number): void {
  const { main } = bolt(a, b, 9, 0, seed + (s.calm ? 0 : (s.t >> 2) % 5));
  trace(ctx, main, cx, cy, 1, AMBER);
  const k = ((s.t * 0.045 + seed * 0.31) % 1.2) - 0.1;
  trace(ctx, main, cx, cy, 1, WHITE, Math.max(0, k), Math.min(1, k + 0.22));
}
/** Four points of light that breathe. */
function star(ctx: CanvasRenderingContext2D, p: Point, r: number, cx: number, cy: number): void {
  const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
  ctx.fillStyle = AMBER;
  ctx.fillRect(x - r, y, r * 2 + 1, 1);
  ctx.fillRect(x, y - r, 1, r * 2 + 1);
  ctx.fillStyle = WHITE;
  ctx.fillRect(x - (r >> 1), y, (r >> 1) * 2 + 1, 1);
  ctx.fillRect(x, y - (r >> 1), 1, (r >> 1) * 2 + 1);
}

// ----------------------------------------------------- what it leaps between
interface Post { p: Point; foot: Point; tall: boolean }
let posts: Post[] = [];
/** The way it goes, stroke by stroke: moment, from, to. (The last ones all end in the wand.) */
const LEAPS = ['out', 'second', 'third'] as const;
const start = (s: Stage, i: number): Point => (i === 0 ? { x: s.sign.x - 3, y: s.sign.y + 6 } : posts[i - 1]!.p);
/** The two farthest things that stand on the floor, one on each side, and one on the wall; whatever is not there is a bare spot. */
function choose(s: Stage): Post[] {
  const { hero } = s;
  const stand = s.all(/^(pillar|conduit|torch|sarcophagus|statue)/).filter((o) => Math.hypot(o.x - hero.x, o.y - hero.y) > 18).reverse();
  const post = (o: Point | undefined, x: number, y: number, up: number, tall: boolean): Post => { const q = o ?? { x, y }; return { p: { x: q.x, y: q.y - up }, foot: { x: q.x, y: q.y + 7 }, tall: tall && !!o }; };
  const far = stand.find((o) => Math.abs(o.x - hero.x) > 30) ?? stand[0];
  const near = stand.find((o) => o !== far && far && Math.abs(o.x - far.x) > 30);
  const left = far ? far.x < hero.x : true;
  const wall = s.all(/^(wall_torch_bracket|wall_banner|torch)/).filter((o) => o.y < hero.y - 24 && Math.abs(o.x - s.sign.x) > 30).reverse()[0];
  return [
    post(far, hero.x + (left ? -64 : 64), hero.y + 26, 8, true),
    post(near, hero.x + (left ? 14 : -14), hero.y + 34, 8, true),
    post(wall, hero.x + (left ? -60 : 60), hero.y - 50, 1, false),
  ];
}
/** The frame of the last stroke that has fallen, and which it was (3: the great one). Null before the first. */
function last(s: Stage): { t: number; i: number } | null {
  const f = [...LEAPS, 'fold'].map((n) => s.at(n));
  for (let i = 3; i >= 0; i--) if (s.t >= f[i]!) return { t: s.t - f[i]!, i };
  return null;
}

/** How bright the room is seen: the first stroke and the last show all of it, those between less. */
function sky(s: Stage): string {
  const l = last(s);
  if (!l) return NIGHT;
  const big = l.i === 0 || l.i === 3;
  // (With "Reduce flashing" the light comes up only half, and goes down slowly.)
  if (s.calm) return l.t < 12 ? BLAZE[big ? 1 : 2] : l.t < 26 ? BLAZE[big ? 2 : 3] : l.t < 40 && big ? BLAZE[3] : NIGHT;
  const from = big ? 0 : l.i === 1 ? 1 : 2;
  const n = from + (l.t < (big ? 5 : 4) ? 0 : l.t < 9 ? 1 : l.t < 15 ? 2 : 3);
  return l.t < 22 && n < 4 ? BLAZE[n]! : NIGHT;
}
/** A long hard shadow on the floor, away from the stroke. `cut`: half widths from the foot to the head. */
function shadow(ctx: CanvasRenderingContext2D, s: Stage, foot: Point, from: Point, long: number, cut: readonly number[], cx: number, cy: number): void {
  const dx = foot.x - from.x, dy = Math.max(4, foot.y - from.y), l = Math.hypot(dx, dy) || 1, flat = Math.abs(dx) / l, up = dy / l;
  ctx.fillStyle = '#140f1e';
  for (let i = 0; i < long; i++) {
    const x = foot.x + (dx / l) * i, y = foot.y + (dy / l) * i, w = cut[Math.min(cut.length - 1, Math.floor((i / long) * cut.length))]! * (1 + (i / long) * 0.5);
    if (s.ground(x, y) === 1) break;
    const wide = Math.max(1, Math.round(w * up)), tall = Math.round(w * flat * 0.6);
    ctx.fillRect(Math.round(x - cx) - wide, Math.round(y - cy) - tall, wide * 2, tall * 2 + 1);
  }
}
const HAT = [3, 3, 4, 5, 5, 4, 4, 8, 8, 4, 3];
const POST = [5, 3, 3, 3, 3, 3, 5];

cinematic('lightning', {
  dusk: NIGHT,
  begin(s) {
    posts = choose(s);
  },
  step(s, fx) {
    const { sign, hero, tip } = s;
    // ---- dread: the room goes dark by itself; the stone draws the light in
    if (s.t < s.at('out')) {
      const k = s.part('', 'out');
      if (s.hit('', 1)) glow(s, fx, sign.x, sign.y + 4, 44, 12, '#ffd25a', s.at('out') - 1);
      setHush(NIGHT, k < 0.5 ? 1 : k < 0.8 ? 0.6 : 0.3);
      if (s.every(5)) fx.spray(STAND, 1, hero.x + fx.rr(-46, 40), hero.y + fx.rr(-24, 28));
      if (k > 0.35 && s.every(4)) fx.heroMove(4, (t) => ({ h: !s.calm && t < 2 ? 1 : 0 }));
      return;
    }
    // (The room comes back by itself while the last of it runs down, so that it does not end in the dark.)
    const back = s.t >= s.at('into') - 26;
    setHush(s.t >= s.at('into') ? null : back ? '#8c7c96' : sky(s), s.t < s.at('second') ? 0.4 : 0, !back);
    LEAPS.forEach((name, i) => {
      if (!s.hit(name)) return;
      const to = posts[i]!, size = i === 0 ? 14 : 9;
      fx.play('impact:bolt', to.p.x, to.p.y, { every: 2, layer: 'over' });
      fx.spray(SPARK, size, to.p.x, to.p.y);
      glow(s, fx, to.p.x, to.p.y + 6, 40, 40, LIGHT, 22);
      glow(s, fx, to.p.x, to.p.y + 6, 24, 24, '#ffd25a', s.at('hush') - s.at(name), { at: () => (s.tablet.state === 'gift' ? { x: to.p.x, y: to.p.y + 6 } : null) });
      if (to.tall) fx.decal('scorch', to.foot.x + 2, to.foot.y + 3, 420);
      if (i === 0) {
        glow(s, fx, sign.x, sign.y + 8, 56, 56, LIGHT, 14);
        fx.jolt(0, 1, 2);
        fx.spray(SPARK, 8, sign.x, sign.y + 6, -1, 1);
      } else fx.jolt(i === 1 ? 1 : -1, 0, 1);
    });
    // What was struck spits.
    if (s.t < s.at('hush')) posts.forEach((o, i) => { if (s.t > s.at(LEAPS[i]!) + 12 && (s.t + i * 5) % 11 === 0) fx.spray(SPARK, 1, o.p.x, o.p.y); });
    // ---- all of them, into the wand
    if (s.hit('fold')) {
      fx.flash('#fff6d0', 0.35, 6);
      fx.warp(tip.x, tip.y, 6, 80, 20, 2);
      fx.play('impact:bolt', tip.x, tip.y, { every: 3, layer: 'over' });
      fx.spray(SPARK, 22, tip.x, tip.y);
      fx.ring(hero.x, hero.y, 6, 74, 22, RAMPS.lightning, { thick: 5, flat: 0.6, layer: 'floor' });
      glow(s, fx, hero.x, hero.y - 8, 56, 56, LIGHT, s.at('into') - s.at('fold') + 12);
      fx.heroMove(12, (t) => ({ y: t < 3 ? 1 : t < 8 ? -1 : 0, w: t < 3 ? 1 : 0, h: t < 3 ? -1 : 0 }));
      fx.decal('fork', hero.x - 9, hero.y + 2, 420, { turn: 2 });
      fx.decal('fork', hero.x + 10, hero.y + 2, 420);
    }
    if (s.during('fold', 'into')) {
      if (s.t > s.at('fold') + 10) foldIn(s, fx, 26);
      if (s.every(5)) fx.spray(SPARK, 1, tip.x, tip.y);
    }
    if (s.hit('into')) {
      given(s, fx);
      posts.forEach((o, i) => { for (let n = 0; n < 5; n++) fx.later(i * 4 + n * 9, () => fx.spray(SMOKE, 1, o.p.x, o.p.y)); });
      for (let i = 0; i < 4; i++) fx.later(5 + i * 9, () => fx.spray(SPARK, 1, tip.x, tip.y));
    }
  },
  // The shadows, for as long as the room is seen.
  floor(ctx, s, cx, cy) {
    const l = last(s);
    if (!l || l.i === 2 || l.t > (s.calm ? 16 : 9)) return;
    // (From the brightest spot of it: where it comes from, or the wand over his head.)
    const a = start(s, l.i), b = posts[Math.min(2, l.i)]!.p;
    const from = l.i === 3 ? { x: s.tip.x, y: s.tip.y - 8 } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    posts.forEach((o, i) => { if (o.tall && !(l.i === 1 && i === 0)) shadow(ctx, s, o.foot, from, 26, POST, cx, cy); });
    if (l.i !== 3) shadow(ctx, s, { x: s.hero.x, y: s.hero.y + 1 }, from, 24, HAT, cx, cy);
  },
  over(ctx, s, cx, cy) {
    const out = s.at('out'), fold = s.at('fold'), into = s.at('into'), hush = s.at('hush');
    if (s.t >= into) return;
    const x0 = Math.round(s.corner.x + 11 - cx), y0 = Math.round(s.corner.y + 6 - cy);
    // The sign: it swells while the room goes dark, and is weaker with every stroke that leaves it.
    const left = s.t < out ? 2 : s.t < s.at('second') ? 1 : s.t < hush ? 0 : -1;
    if (left >= 0) for (const c of s.signs.cells) {
      const run = s.t < out && !s.calm && (c.y + s.t) % 9 < 2;
      ctx.fillStyle = left === 2 ? (run || s.t > out - 10 ? WHITE : PALE) : left === 1 ? GOLD : AMBER;
      ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1);
    }
    // ---- before the first: hairs that creep out of the stone and feel about for a way
    if (s.t < out) {
      const k = s.part('', 'out');
      for (let i = 0; i < 1 + Math.floor(k * 4); i++) {
        const seed = i * 13 + Math.floor((s.t + i * 5) / (s.calm ? 24 : 9)), a = hash(seed, 1, 3) * Math.PI * 2, l = 14 + k * 16;
        const p = { x: s.sign.x + Math.cos(a) * 9, y: s.sign.y + Math.sin(a) * 9 };
        trace(ctx, bolt(p, { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l }, 4, 0, seed).main, cx, cy, 1, i % 2 ? GOLD : PALE);
      }
    }
    // ---- a feeler goes ahead of every stroke, dim, with a bright head; where it arrives, the stroke falls
    LEAPS.forEach((name, i) => {
      const at = s.at(name), ahead = 12, k = 1 - (at - s.t) / ahead;
      if (k > 0 && k < 1) {
        const { main } = bolt(start(s, i), posts[i]!.p, 17, 5, i * 11 + 2);
        trace(ctx, main, cx, cy, 1, BROWN, 0, k * k);
        trace(ctx, main, cx, cy, 1, WHITE, Math.max(0, k * k - 0.12), k * k);
      }
      if (s.t < at || s.t >= hush + (2 - i) * 3) return;
      if (s.t < at + (s.calm ? 26 : 14)) drawStroke(ctx, s, start(s, i), posts[i]!.p, s.t - at, i * 11 + 2, cx, cy);
      else drawThread(ctx, s, start(s, i), posts[i]!.p, i * 11 + 2, cx, cy);
    });
    // ---- black: the stars that wait
    if (s.t >= hush && s.t < fold) {
      const k = s.part('hush', 'fold');
      posts.forEach((o) => star(ctx, o.p, 2 + Math.round(k * 2), cx, cy));
      if (k > 0.35) star(ctx, s.tip, 1 + Math.round(k * 4), cx, cy);
    }
    // ---- and down it comes
    if (s.t >= fold) {
      const t = s.t - fold, k = s.part('fold', 'into');
      const all = [...posts.map((o) => o.p), { x: s.sign.x - 3, y: s.sign.y + 6 }];
      all.forEach((p, i) => {
        if (t < 16) drawStroke(ctx, s, p, s.tip, t, i * 7 + 40, cx, cy);
        // One after the other lets go, and its end runs home into the wand.
        else {
          const q = Math.max(0, k * 1.9 - 0.45 - i * 0.18);
          if (q >= 1) return;
          const { main } = bolt(p, s.tip, 11, 0, i * 7 + 40 + (s.calm ? 0 : (s.t >> 2) % 6));
          trace(ctx, main, cx, cy, i % 2 ? 1 : 2, AMBER, q, 1);
          trace(ctx, main, cx, cy, 1, WHITE, q, 1);
        }
      });
      // He is a black shape with a burning edge, as long as it is at its strongest.
      if (t < (s.calm ? 14 : 6)) {
        const x = Math.round(s.hero.x - 8 - cx), y = Math.round(s.hero.y - 16 - cy), edge = dye('hero:hold', 2, false, [WHITE]);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) ctx.drawImage(edge, x + dx, y + dy);
        ctx.drawImage(dye('hero:hold', 2, false, ['#3a2c30', '#1f1a24', '#120e18']), x, y);
      }
      // Later it runs over him and down into the floor, less and less.
      else if (s.t < into - 8) for (let i = 0; i < 3; i++) {
        const seed = i * 17 + Math.floor((s.t + i * 2) / (s.calm ? 20 : 5)), side = hash(seed, 3, 9) < 0.5 ? -1 : 1;
        if (i > 2 - k * 2.4) continue;
        const p = { x: s.tip.x + side * 2, y: s.tip.y + 2 }, q = { x: s.hero.x + side * (9 + hash(seed, 5, 2) * 13), y: s.hero.y + hash(seed, 8, 2) * 5 };
        trace(ctx, bolt(p, q, 10, 0, seed).main, cx, cy, 1, i % 2 ? GOLD : PALE);
      }
      // The light on the wand: round and small, with long points.
      const x = Math.round(s.tip.x - cx), y = Math.round(s.tip.y - cy), r = 5 + (s.calm ? 0 : (s.t >> 1) % 3) + Math.round(k * 2);
      ctx.fillStyle = GOLD;
      ctx.fillRect(x - r, y, r * 2 + 1, 1);
      ctx.fillRect(x, y - r, 1, r * 2 + 1);
      ctx.fillRect(x - 3, y - 1, 7, 3);
      ctx.fillRect(x - 1, y - 3, 3, 7);
      ctx.fillRect(x - 2, y - 2, 5, 5);
      ctx.fillStyle = WHITE;
      ctx.fillRect(x - 2, y - 1, 5, 3);
      ctx.fillRect(x - 1, y - 2, 3, 5);
    }
  },
});

