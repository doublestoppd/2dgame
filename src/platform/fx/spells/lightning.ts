import type { Game } from '../../../game/game';
// Lightning: there is no flight, only a line that is suddenly there. The first
// frame is the strongest; it strikes again twice, thinner, and leaves the air
// spitting. Metal it likes: along a wire it runs as a ball of sparks to
// whatever the wire feeds.

import type { FxEvent } from '../../../game/fx/events';
import type { Actor } from '../../../game/types';
import { on, line, type Fx, type Point } from '../core';
import { blow, bodyAt, chips, spellOf, lasting, OWN_HITS, OWN_KILLS } from '../effects/strike';
import { RAMPS } from '../palette';
import { drawSprite } from '../../art';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { arm, dye, gap, shrug, sweep, tipOf } from './tools';

OWN_HITS.add('lightning');
OWN_KILLS.add('lightning');

const W = '#ffffff';
const Y = '#ffe066';
const G = '#c98a2a';
const B = '#5a3a1e';
const LIGHT = '#fff0a0';
const CHAR = ['#ffe066', '#6a5038', '#3a2c30', '#2a2028', '#1f1a24'] as const;

/** Where it strikes: six crooked spikes, no two alike, that break up from the middle. */
defineFx('impact:bolt', 32, 32, 4, (p, f) => {
  const SPIKES: readonly [number, number, number][] = [[-8, 15, 4], [48, 10, -4], [100, 13, 4], [165, 9, -4], [-130, 12, 4], [-62, 13, -4]];
  const from = [0, 0, 5, 10][f]!;
  for (const [c, w] of f < 2 ? ([[G, 5], [Y, 3.4], [W, 1.8]] as const) : f === 2 ? ([[G, 3], [W, 1]] as const) : ([[Y, 1]] as const)) {
    for (const [a, len, kink] of SPIKES) arm(p, a + f * 9, from, len * (f === 0 ? 0.8 : 1.05), w, c, 0, kink);
  }
});
/** Where it went to earth: a singed fork, painted along the way of the bolt. */
defineFx('fork', 18, 11, 3, (p, f) => {
  const twig = (x: number, y: number, a: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      if ((Math.round(x) + Math.round(y)) % 2 === 0 || i < 3) p.px(Math.round(x), Math.round(y), i < n / 2 ? '#5a4638' : '#7a6450');
      x += Math.cos(a) + (i % 3 === 0 ? 0.4 : 0);
      y += Math.sin(a) * 0.7;
    }
  };
  twig(1, 5, 0.1 * (f - 1), 13);
  twig(5, 5, 0.75 + f * 0.1, 7);
  twig(7, 5, -0.8 + f * 0.1, 7);
});

const SPARK: Spray = { ramp: RAMPS.lightning, shape: 'streak', speed: [60, 150], up: [10, 70], z: [3, 8], grav: 320, drag: 0.12, life: [10, 22], size: [4, 1], bounce: 0.5, layer: 'over' };
const SOOT: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [2, 10], up: [16, 30], grav: -8, drag: 0.3, life: [26, 46], size: [3.6, 1], sway: 2, jitter: 4, z: [4, 10] };

// ------------------------------------------------------------------ the bolt
type Path = number[];
/** A crooked way from one point to another: long straights and sharp corners. */
function crooked(fx: Fx, x0: number, y0: number, x1: number, y1: number, jag: number): Path {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const n = Math.max(len < 14 ? 2 : 3, Math.round(len / 8));
  const out: Path = [x0, y0];
  let side = fx.r() < 0.5 ? 1 : -1;
  for (let i = 1; i < n; i++) {
    const k = (i + fx.rr(-0.3, 0.3)) / n;
    const o = side * jag * fx.rr(0.4, 1);
    side = -side;
    out.push(x0 + (x1 - x0) * k - ((y1 - y0) / len) * o, y0 + (y1 - y0) * k + ((x1 - x0) / len) * o);
  }
  out.push(x1, y1);
  return out;
}
function stroke(ctx: CanvasRenderingContext2D, p: Path, cx: number, cy: number, w: number, color: string, gaps = 0): void {
  ctx.fillStyle = color;
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (gaps && (i / 2 + gaps) % 3 === 0) continue;
    line(ctx, p[i]! - cx, p[i + 1]! - cy, p[i + 2]! - cx, p[i + 3]! - cy, w);
  }
}
/** The same over a short gap: two sharp corners and two forks that stick out, thin enough that the corners are seen. */
function spit(fx: Fx, x0: number, y0: number, x1: number, y1: number, size: number, delay: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const make = (s: number): Path[] => {
    const at = (k: number, o: number): [number, number] => [x0 + (x1 - x0) * k - uy * o * s, y0 + (y1 - y0) * k + ux * o * s];
    const a = at(0.42, 7);
    const b = at(0.52, -6);
    const out = (p: [number, number], side: number, l: number): Path => [...p, p[0] + ux * l - uy * side * s * l * 0.6, p[1] + uy * l + ux * side * s * l * 0.6];
    return [[x0, y0, ...a, ...b, x1, y1], out(a, 1, 6), out(b, -1, 6)];
  };
  let ways = make(1);
  const again = fx.calm ? [] : [5, 10];
  fx.act(16 + delay, (t0) => {
    if (again.includes(t0 - delay)) ways = make(t0 - delay === 5 ? -1 : 1);
  }, (ctx, cx, cy, t0) => {
    const t = t0 - delay;
    if (t < 0) return;
    const bold = t < 3 || (t >= 5 && t < 7);
    ways.forEach((w, i) => {
      if (i > 0 && (t > 9 || size < 1)) return;
      if (bold) stroke(ctx, w, cx, cy, i === 0 ? 5 : 3, G);
      if (bold && i === 0) stroke(ctx, w, cx, cy, 3, t < 3 ? W : Y);
      stroke(ctx, w, cx, cy, 1, t < 10 ? W : t < 13 ? Y : G, t < 10 ? 0 : 1 + (t >> 1));
    });
  }, 'over');
}
/** A bolt between two points. `size` 1: with branches and full weight; less: a side jump. */
export function strike(fx: Fx, x0: number, y0: number, x1: number, y1: number, size: number, delay = 0): void {
  if (Math.hypot(x1 - x0, y1 - y0) < 30) return spit(fx, x0, y0, x1, y1, size, delay);
  let main: Path = [];
  let twigs: Path[] = [];
  const fresh = (jag: number, n: number): void => {
    main = crooked(fx, x0, y0, x1, y1, jag);
    twigs = [];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a0 = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 0; i < n && main.length > 6; i++) {
      const at = 2 * (1 + Math.floor(fx.r() * (main.length / 2 - 2)));
      const a = a0 + (i % 2 ? 1 : -1) * fx.rr(0.5, 1);
      const l = Math.min(26, len * fx.rr(0.22, 0.45));
      twigs.push(crooked(fx, main[at]!, main[at + 1]!, main[at]! + Math.cos(a) * l, main[at + 1]! + Math.sin(a) * l * 0.85, 4));
    }
  };
  const big = size >= 1;
  // (Over a short gap it bends less, or it would be a blot.)
  const near = Math.min(1, Math.hypot(x1 - x0, y1 - y0) / 40);
  fresh((big ? 7 : 5) * near, big ? 4 : 1);
  // (With "Reduce flashing" it strikes once and fades.)
  const again = fx.calm ? [] : [5, 10];
  fx.act(18 + delay, (t0) => {
    const t = t0 - delay;
    if (again.includes(t)) fresh((t === 5 ? 6 : 8) * near, t === 5 ? 3 : 1);
  }, (ctx, cx, cy, t0) => {
    const t = t0 - delay;
    if (t < 0) return;
    // Weight of each frame: struck, struck, thin / struck, thin / thin, broken.
    const w = t < 3 ? 3 : t < 5 ? 1 : t < 7 ? 2 : t < 10 ? 1 : 0;
    if (w === 3 && big) stroke(ctx, main, cx, cy, 7, G);
    if (w >= 2) {
      for (const k of twigs) stroke(ctx, k, cx, cy, 3, w === 3 ? G : B);
      stroke(ctx, main, cx, cy, 5, w === 3 ? Y : G);
      for (const k of twigs) stroke(ctx, k, cx, cy, 1, W);
      stroke(ctx, main, cx, cy, big ? 3 : 2, W);
    } else if (w === 1) {
      stroke(ctx, main, cx, cy, 3, G);
      stroke(ctx, main, cx, cy, 1, W);
      for (const k of twigs) stroke(ctx, k, cx, cy, 1, Y);
    } else {
      stroke(ctx, main, cx, cy, 1, t < 13 ? Y : G, 1 + (t >> 1));
      if (t < 13) for (const k of twigs) stroke(ctx, k, cx, cy, 1, G, 1);
    }
  }, 'over');
}

/** A hair of lightning: thin, crooked, three shapes in seven frames. */
function hair(fx: Fx, x0: number, y0: number, x1: number, y1: number, layer: 'floor' | 'mid' | 'over' = 'over', life = 7): void {
  let way = crooked(fx, x0, y0, x1, y1, 3);
  fx.act(life, (t) => {
    if (t % 3 === 2 && !fx.calm) way = crooked(fx, x0, y0, x1, y1, 3.5);
  }, (ctx, cx, cy, _t, k) => {
    // (A dark edge below it, or it would be lost on sand and snow.)
    if (k < 0.7) stroke(ctx, way, cx, cy - 1, 1, G);
    stroke(ctx, way, cx, cy, 1, k < 0.45 ? W : k < 0.75 ? Y : G);
  }, layer);
}
/** Small arcs that keep jumping over a body. */
function crackle(fx: Fx, at: () => Point | null, rx: number, ry: number, life: number, every = 5): void {
  fx.act(life, (t, k) => {
    const c = at();
    if (!c) return false;
    // Fewer and fewer.
    if (t % every !== 0 || (k > 0.5 && fx.r() < k - 0.2)) return;
    const a = fx.rr(0, Math.PI * 2);
    const b = a + fx.rr(1, 2.4);
    hair(fx, c.x + Math.cos(a) * rx, c.y + Math.sin(a) * ry, c.x + Math.cos(b) * rx, c.y + Math.sin(b) * ry);
    return undefined;
  });
}

/** A pool of light on the walls and floor of a dark place: hard-edged, wide, for a few frames. */
const DARK = 5;
on('cast', (e, fx, g) => {
  if (e.kind !== 'lightning') return;
  const tip = tipOf(e);
  // Nothing that carries it was there: it goes to earth.
  const taken = (a: Actor): boolean => a.team === 'enemy' || a.type === 'conduit' || a.type === 'door' || a.type === 'doorback' || a.props.weak === 'lightning';
  const at = (a: Actor): boolean => e.tx > a.x - 6 && e.tx < a.x + a.w + 6 && e.ty > a.y - 6 && e.ty < a.y + a.h + 6;
  const lost = !g.actors.some((a) => taken(a) && at(a));
  const thing = lost && g.actors.some((a) => a.solid && !a.off && !a.remove && at(a));
  const dark = g.room?.dark === true && g.revealT <= 0;
  // In the dark it opens the dark, instead of laying white over it; on the wrong thing it is only a spark.
  // (Out in the day the bolt is bright enough by itself: he casts it every second or two.)
  if (dark || thing || !fx.g.dungeonId) fx.dull = fx.now;
  strike(fx, tip.x, tip.y, e.tx, e.ty - 2, thing ? 0.5 : 1);
  fx.play('tick', tip.x, tip.y, { every: 2, layer: 'over' });
  // Light along the whole of it.
  const n = Math.max(1, Math.round(gap(e) / 34));
  for (let i = 0; i <= n; i++) {
    const lx = tip.x + ((e.tx - tip.x) * i) / n;
    const ly = tip.y + ((e.ty - tip.y) * i) / n;
    fx.light(lx, ly, 30, 10, LIGHT, 11);
    if (dark && !fx.calm) fx.light(lx, ly, 84, 76, LIGHT, DARK);
  }
  let x = e.tx;
  let y = e.ty - 2;
  if (e.path) {
    // The first jump starts at the body that was struck, each at the next.
    for (let i = 0; i + 1 < e.path.length; i += 2) {
      strike(fx, x, y, e.path[i]!, e.path[i + 1]!, 0.5, JUMP + i);
      fx.light(e.path[i]!, e.path[i + 1]!, 26, 8, LIGHT, 12);
      if (i === 0) continue;
      x = e.path[i]!;
      y = e.path[i + 1]!;
    }
  }
  if (lost) {
    if (!thing) fx.play('impact:bolt', e.tx, e.ty, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
    fx.spray(SPARK, thing ? 4 : 8, e.tx, e.ty + 4, -e.dx, -e.dy);
    if (!thing) fx.decal('fork', e.tx - e.dx * 5, e.ty + 6, 70, { turn: turnOf(e.dx, e.dy) });
    toEarth(fx, e.tx - e.dx * 3, e.ty, thing ? 42 : 16, thing ? 8 : 5);
  }
  // The air it went through spits twice more, all along the way, and is quiet.
  if (!thing) for (const [wait, c] of [[19, 0], [25, 1]] as const) fx.later(wait, () => {
    const m = Math.min(3, Math.max(1, Math.round(gap(e) / 26)));
    for (let i = 0; i < m; i++) {
      const k = (i + 0.3 + c * 0.35) / m;
      const ax = tip.x + (e.tx - tip.x) * k;
      const ay = tip.y + (e.ty - tip.y) * k;
      hair(fx, ax - e.dx * 7 - e.dy * 4, ay - e.dy * 7 - e.dx * 4, ax + e.dx * 7 + e.dy * 4, ay + e.dy * 7 + e.dx * 4, 'over', 5);
    }
  });
});
/** Frames until the first jump, two more for the second. */
const JUMP = 3;

// ------------------------------------------------------------- it goes through a body
/** The body turns to a black shape and back, like a thing seen by lightning. */
function xray(fx: Fx, a: Actor, dead: boolean): void {
  if (fx.calm || a.type === 'boss' || dead) return;
  fx.act(16, null, (ctx, cx, cy, t) => {
    if (t < 4 || t % 6 > 2 || a.remove || a.off) return;
    const b = bodyAt(a);
    ctx.drawImage(dye(a.sprite, a.frame, b.flip, CHAR), Math.round(b.x - cx), Math.round(b.y - cy));
  });
}
/** Who was struck in this frame, in turn: the first by the bolt itself, the others when it has jumped to them. */
let struck: { g: Game | null; tick: number; who: Actor[] } = { g: null, tick: -1, who: [] };
const turnAt = (e: FxEvent, g: Game): number => {
  if (struck.tick !== e.tick || struck.g !== g) struck = { g, tick: e.tick, who: [] };
  let i = struck.who.indexOf(e.actor!);
  if (i < 0) i = struck.who.push(e.actor!) - 1;
  return i === 0 ? 0 : JUMP + (i - 1) * 2;
};
on('hit', (e, fx, g) => {
  const a = e.actor;
  if (e.kind !== 'lightning' || !a) return;
  const wait = turnAt(e, g);
  const land = (): void => {
    blow(fx, e, 'bolt');
    fx.spray(SPARK, 8, e.x, e.y + 5, e.dx, e.dy);
    xray(fx, a, a.dead);
    if (!a.dead) crackle(fx, () => (a.dead || a.remove ? null : { x: a.x + a.w / 2, y: a.y + a.h / 2 - 2 }), a.w / 2 + 3, a.h / 2 + 4, 26);
  };
  if (wait === 0) return land();
  fx.pose(a, 30, () => ({}));
  fx.later(wait, land);
});

on('kill', (e: FxEvent, fx, g) => {
  const a = e.actor!;
  if (spellOf(g) !== 'lightning') return;
  const wait = turnAt(e, g);
  const b = bodyAt(a);
  const img = dye(a.sprite, a.frame, b.flip, CHAR);
  const x = b.x + b.size / 2;
  const foot = b.y + b.size;
  const stand = 16;
  const fall = 16;
  lasting(e, wait + stand + 14);
  // Black through and through; it stands there smoking, then drops into itself.
  fx.act(wait + stand + fall, (t0) => {
    const t = t0 - wait;
    if (t > stand && t % 3 === 0) fx.spray(SOOT, 2, x, foot - 3);
  }, (ctx, cx, cy, t0) => {
    const t = t0 - wait;
    const px = Math.round(b.x - cx);
    if (t < 0) return void drawSprite(ctx, a.sprite, a.frame, px, Math.round(b.y - cy), { flip: b.flip });
    if (t < stand) {
      ctx.drawImage(img, px + (t < 8 && t % 4 < 2 ? 1 : 0), Math.round(b.y - cy));
      return;
    }
    const gone = Math.min(b.size - 1, Math.round(((t - stand) / fall) ** 1.6 * b.size));
    const h = b.size - gone;
    // Its upper edge breaks up as it sinks.
    for (let i = 0; i < b.size; i += 2) {
      const j = (i * 7) % 5 < 2 ? 1 : 0;
      if (h - j > 0) ctx.drawImage(img, i, j * 2, 2, h - j, px + i, Math.round(b.y - cy) + gone + j, 2, h - j);
    }
  });
  fx.later(wait, () => {
    crackle(fx, () => ({ x, y: b.y + b.size / 2 + 1 }), b.size / 2, b.size / 2, stand, 3);
    chips(fx, e.mat, a, e.x, foot, e.dx, e.dy, 0.6);
    fx.decal('scorch', x, foot - 3, 380);
  });
  fx.later(wait + stand + 8, () => {
    fx.decal('ash', x, foot - 4, 340);
    fx.spray(SOOT, 4, x, foot - 4);
  });
});

// ------------------------------------------------------------- wires
/** Tiles (or half tiles) a frame that the power runs: the same as WIRE_SPEED in game/wires.ts. */
const RUN = (20 * 16) / 60;
export interface Leg { x0: number; y0: number; x1: number; y1: number; at: number; end: number; last: boolean }
/** The way along a wire, in legs: when each begins and ends, in frames. */
export function legsOf(e: FxEvent): Leg[] {
  // Every point hangs on the nearest one before it, so a wire that forks runs both ways.
  const p = e.path!;
  const legs: Leg[] = [];
  const when = [0];
  if (e.kind === 'wire') legs.push({ x0: e.x, y0: e.y, x1: p[0]!, y1: p[1]!, at: 0, end: (when[0] = Math.hypot(p[0]! - e.x, p[1]! - e.y) / RUN), last: p.length === 2 });
  for (let i = 1; i < p.length / 2; i++) {
    let best = i - 1;
    let d = Infinity;
    for (let j = i - 1; j >= 0 && j > i - 6; j--) {
      const q = Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!);
      if (q < d - 0.5) {
        d = q;
        best = j;
      }
    }
    when[i] = when[best]! + d / RUN;
    for (const l of legs) if (l.x1 === p[best * 2] && l.y1 === p[best * 2 + 1]) l.last = false;
    legs.push({ x0: p[best * 2]!, y0: p[best * 2 + 1]!, x1: p[i * 2]!, y1: p[i * 2 + 1]!, at: when[best]!, end: when[i]!, last: true });
  }
  return legs;
}
/** Where on its way it is. */
export function onLeg(l: Leg, t: number): Point {
  const k = Math.min(1, (t - l.at) / (l.end - l.at || 1));
  return { x: l.x0 + (l.x1 - l.x0) * k, y: l.y0 + (l.y1 - l.y0) * k };
}

on('wire', (e, fx) => {
  // (A line between bells is no wire: echo.ts.)
  if (!e.path || e.kind === 'chain' || e.kind === 'line') return;
  const legs = legsOf(e);
  const total = Math.ceil(Math.max(0, ...legs.map((l) => l.end)));
  const heads = (t: number): typeof legs => legs.filter((l) => t >= l.at && t < l.end);
  fx.act(total + 2, (t) => {
    for (const l of legs) {
      const h = onLeg(l, t);
      if (l.last && t >= l.end && t < l.end + 1) {
        // It arrives.
        fx.play('impact:bolt', l.x1, l.y1 - 2, { every: 2, layer: 'over' });
        fx.spray(SPARK, 9, l.x1, l.y1);
        fx.light(l.x1, l.y1, 40, 14, LIGHT, 20);
        crackle(fx, () => ({ x: l.x1, y: l.y1 - 2 }), 9, 8, 30, 4);
      }
      if (t < l.at || t >= l.end || !fx.seen(h.x, h.y)) continue;
      if (t % 2 === 0) fx.spray(SPARK, 1, h.x, h.y - 2);
      if (t % 3 === 0) hair(fx, h.x, h.y, h.x + fx.rr(-9, 9), h.y - fx.rr(3, 9));
      if (t % 4 === 0) fx.light(h.x, h.y, 24, 10, LIGHT, 9);
    }
  }, (ctx, cx, cy, t) => {
    for (const l of heads(t)) {
      const h = onLeg(l, t);
      const x = Math.round(h.x - cx);
      const y = Math.round(h.y - cy);
      const dx = Math.sign(l.x1 - l.x0);
      const dy = Math.sign(l.y1 - l.y0);
      const s = t % 2;
      ctx.fillStyle = G;
      ctx.fillRect(x - 4, y - 3, 8, 6);
      ctx.fillRect(x - 3, y - 4, 6, 8);
      ctx.fillStyle = Y;
      ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.fillRect(x - 3 - dx * 6, y - 1 - dy * 6, 5, 3);
      ctx.fillRect(x - 6 - s, y - 1, 12 + s * 2, 1);
      ctx.fillRect(x - 1, y - 6 - s, 1, 12 + s * 2);
      ctx.fillStyle = W;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }, 'over');
});

// ------------------------------------------------------------- what it works on
on('took', (e, fx) => {
  if (e.kind !== 'lightning' || !e.actor || e.who === 'foe') return;
  const a = e.actor;
  fx.play('impact:bolt', e.x, e.y - 2, { every: 2, layer: 'over' });
  fx.spray(SPARK, 9, e.x, e.y + 4);
  fx.light(e.x, e.y, 40, 14, LIGHT, 22);
  if (!a.remove) crackle(fx, () => (a.remove ? null : { x: a.x + a.w / 2, y: a.y + a.h / 2 - 2 }), 10, 11, 70);
});
on('clear', (e, fx) => {
  if (e.kind !== 'lightning' || !e.actor) return;
  let px = e.tx;
  let py = e.ty;
  sweep(fx, e.actor, 'lightning', (x, y, n) => {
    if (n > 0) strike(fx, px, py, x, y - 4, 0.5);
    px = x;
    py = y - 4;
    fx.spray(SPARK, 7, x, y - 2);
    fx.light(x, y - 4, 34, 12, LIGHT, 14);
  });
});
/** It slides off, down and away along the floor to both sides, and is gone. */
function toEarth(fx: Fx, x: number, y: number, far: number, life = 5): void {
  for (const s of [-1, 1]) {
    hair(fx, x, y - 2, x + s * 6, y + 8);
    // A spark that runs, with its tail behind it.
    let px = x + s * 6;
    let py = y + 8;
    const run = far / 6;
    fx.act(3 + 6 * 2 + life, (t) => {
      if (t < 3 || t > 14 || t % 2 === 0) return;
      const nx = px + s * run;
      const ny = y + 8 + (t % 4 === 1 ? 2 : -2);
      if (fx.ground(nx, ny) === 1) return false;
      hair(fx, px, py, nx, ny, 'mid', 9);
      fx.light(nx, ny, 12, 5, LIGHT, 6);
      px = nx;
      py = ny;
      return undefined;
    });
    fx.later(15, () => fx.spray(SPARK, 2, px, py, s, 0));
  }
}
on('resist', (e, fx) => {
  if (e.kind !== 'lightning') return;
  shrug(fx, e.actor, 2);
  toEarth(fx, e.x, e.y, 30, 8);
});
