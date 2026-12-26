// Telekinesis: the heavy becomes light. An unseen hand reaches out as two
// strands that wind round each other, closes round the thing, and everything
// small near it comes off the floor and circles it slowly. When the hand lets
// go, all of it falls.

import type { Game } from '../../../game/game';
import type { FxEvent } from '../../../game/fx/events';
import { floorAt, type Material } from '../../../game/fx/materials';
import type { Actor } from '../../../game/types';
import { on, type Fx, type Point } from '../core';
import { bodyAt, chips, spellOf, lasting, OWN_HITS, OWN_KILLS, puffs } from '../effects/strike';
import { inkOf, RAMPS, stuff } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { drawSprite, spriteSize } from '../../art';
import { dye, gap, shatter, shrug, tilesOf, tipOf } from './tools';

OWN_HITS.add('telekinesis');
OWN_KILLS.add('telekinesis');

const V = ['#f0e0ff', '#c9a2f5', '#a06be8', '#6a429e', '#443052'] as const;
const GLOW = '#b58af0';

/** The hand closing: two crescents, thick in the palm and pointed at the fingertips, that shut round the thing. */
defineFx('grip', 40, 32, 6, (p, f) => {
  const r = [18, 14, 12, 11.5, 12, 13][f]!;
  const thick = [5, 4.5, 4, 3, 2, 1][f]!;
  const reach = [0.95, 1.1, 1.25, 1.25, 1, 0.7][f]!;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 40; x++) {
      const dx = x - 19.5;
      const dy = (y - 15.5) * 1.12;
      const d = Math.hypot(dx, dy);
      const a = Math.abs(Math.atan2(dy, Math.abs(dx)));
      if (a > reach) continue;
      const w = thick * (1 - (a / reach) ** 2);
      if (d > r + 0.8 || d < r - w - 0.6) continue;
      const deep = (r - d) / (w + 0.01);
      p.px(x, y, deep < 0 || deep > 1 ? V[3] : f < 2 && deep < 0.6 ? '#ffffff' : deep < 0.45 ? V[0] : f > 3 ? V[2] : V[1]);
    }
  }
});
defineFx('dent', 20, 11, 2, (p, f) => {
  // Where something heavy came down: the floor pressed in, with short cracks.
  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 20; x++) {
      const d = Math.hypot((x - 9.5) / 8, (y - 5) / 4);
      if (d < 0.6 && (x + y) % 2 === 0) p.px(x, y, '#6b5f5c');
      else if (d < 1 && y > 5 && (x + f) % 3 !== 0 && d > 0.75) p.px(x, y, '#4a424c');
    }
  }
  for (const [x0, y0, x1, y1] of [[4, 7, 1, 9], [15, 7, 18, 9], [16, 4, 19, 3]] as const) p.line(x0, y0, x1, y1, '#4a424c');
});

const DROP: Spray = { ramp: RAMPS.telekinesis, shape: 'dot', speed: [2, 12], up: [0, 14], z: [6, 12], grav: 260, life: [22, 36], size: [2, 1], bounce: 0.45, solid: true };
const RISE: Spray = { ramp: RAMPS.telekinesis, shape: 'dot', speed: [2, 8], up: [16, 40], grav: 0, drag: 0.4, life: [18, 34], size: [2, 1], jitter: 8 };

/** Floors that are themselves made of pebbles; from grass and planks come plain stones. */
const HARD = new Set<Material>(['rock', 'sand', 'snow', 'ice', 'ash', 'dirt', 'mud']);
/**
 * Pebbles of the floor that circle a thing at half its height, for `life` frames or until `at` says null;
 * then they fall. The far half passes behind it.
 */
export function orbit(fx: Fx, at: () => Point | null, rx: number, n: number, life: number, high = 1): void {
  const c = at();
  if (!c) return;
  const colours = stuff(HARD.has(floorAt(fx.g, c.x, c.y + 6)) ? floorAt(fx.g, c.x, c.y + 6) : 'stone');
  const count = Math.max(3, fx.many(n));
  const spots = Array.from({ length: count }, (_, i) => ({ a: (i / count) * Math.PI * 2 + fx.rr(-0.25, 0.25), r: fx.rr(0.85, 1.15), h: (9 + fx.rr(-2, 5)) * high - 9, big: i % 3 === 0 }));
  let where: Point = c;
  let up = 0;
  let turn = 0;
  const half = (front: boolean) => (ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void => {
    for (const s of spots) {
      const a = s.a + turn;
      const sin = Math.sin(a);
      if (sin >= 0 !== front) continue;
      const x = Math.round(where.x + Math.cos(a) * rx * s.r - cx);
      const floor = Math.round(where.y + sin * rx * 0.42 - cy);
      const y = Math.round(floor - up * (9 + s.h) + Math.sin(t * 0.12 + s.a * 3) * up);
      if (front) {
        ctx.fillStyle = '#1f1a24';
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x, floor + 1, s.big ? 3 : 2, 1);
        ctx.globalAlpha = 1;
      }
      // The streak of the hand that carries it, then the stone itself, lit from below.
      ctx.fillStyle = V[front ? 1 : 3];
      for (let i = 1; i < 4; i++) {
        const b = a - i * 0.13;
        ctx.fillRect(Math.round(where.x + Math.cos(b) * rx * s.r - cx) + 1, Math.round(where.y + Math.sin(b) * rx * 0.42 - cy - up * (9 + s.h)) + 1, 1, 1);
      }
      const w = s.big ? 3 : 2;
      ctx.fillStyle = '#3a2c4a';
      ctx.fillRect(x, y + w, w, 1);
      ctx.fillRect(x + w, y, 1, w);
      ctx.fillStyle = inkOf(colours[front ? 0 : 1]!);
      ctx.fillRect(x, y, w, w);
      ctx.fillStyle = V[2];
      ctx.fillRect(x, y + w - 1, w, 1);
    }
  };
  let over = false;
  fx.act(life, (t) => {
    const p = at();
    if (!p || t >= life - 1) {
      over = true;
      const FALL: Spray = { ramp: colours, shape: 'chip', speed: [4, 22], z: [6, 11], grav: 420, life: [26, 44], size: [2.6, 2], bounce: 0.4, solid: true };
      fx.spray(FALL, spots.length, where.x, where.y);
      return false;
    }
    where = p;
    up = Math.min(1, up + (1 - up) * 0.2 + 0.01);
    turn += 0.075;
    return undefined;
  }, half(true), 'mid');
  fx.act(life, () => (over ? false : undefined), half(false), 'floor');
}

/** Two strands that wind round each other from one point to the other. `pull`: the light runs back to the hand. */
function strands(fx: Fx, from: { x: number; y: number }, at: () => Point, life: number, pull: boolean, limp = false): void {
  let end = at();
  fx.act(life, () => {
    end = at();
  }, (ctx, cx, cy, t, k) => {
    const dx = end.x - from.x;
    const dy = end.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const n = Math.max(4, Math.round(len / 1.5));
    const head = Math.min(1, (t + 2) / 5);
    // It lets go from the near end on (limp: from the far end).
    const tail = Math.max(0, (k - 0.55) / 0.45);
    const wide = 4.5 * (1 - tail * 0.5);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        if (u > head || (limp ? 1 - u : u) < tail) continue;
        const ph = u * (len / 11) * Math.PI + (pull ? 1 : -1) * t * 0.35;
        const w = Math.sin(ph) * wide * Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * s;
        const front = Math.cos(ph) * s > 0;
        const x = Math.round(from.x + dx * u - (dy / len) * w - cx);
        const y = Math.round(from.y + dy * u + (dx / len) * w - cy);
        const beat = Math.sin(u * 9 + (pull ? 1 : -1) * t * 0.8) > 0.55;
        ctx.fillStyle = beat ? '#ffffff' : front ? V[1] : V[3];
        ctx.fillRect(x, y, front ? 2 : 1, front ? 2 : 1);
      }
    }
  }, 'mid');
}

const middle = (a: Actor) => (): Point => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 - 2 });
const feet = (a: Actor): Point => ({ x: a.x + a.w / 2, y: a.y + a.h - 3 });

/** A find on its way to the hero (the game has given it to him already; it is shown when it gets there). */
const RIDE = 10;
let fetching: { tick: number; find: Actor | null } = { tick: -99, find: null };
/** The last tick in which a heavy thing gave way. */
let lifted: { g: Game | null; tick: number } = { g: null, tick: -99 };
/** Frames until what was picked up in this event has reached him: 0 when he took it himself. (For ../rewards/finds.ts.) */
export function rideOf(e: FxEvent): number {
  if (e.tick < fetching.tick || e.tick - fetching.tick > 3 || (fetching.find && fetching.find !== e.actor)) return 0;
  fetching.find = e.actor;
  return RIDE;
}

on('cast', (e, fx, g) => {
  if (e.kind !== 'telekinesis') return;
  const tip = tipOf(e);
  const at = (o: Actor): boolean => Math.abs(o.x + o.w / 2 - e.tx) < 14 && Math.abs(o.y + o.h / 2 - e.ty) < 14;
  const a = g.actors.find((o) => !o.remove && at(o) && (o.type === 'block' || o.team === 'enemy'));
  // Neither a block nor a creature nor rubble: then it is a find. (The game has it with him at once, and often taken already.)
  if (!a && (lifted.g !== g || lifted.tick !== e.tick)) {
    fetching = { tick: e.tick, find: g.actors.find((o) => (o.type === 'pickup' || o.type === 'drop') && Math.abs(o.x - g.p.x) < 2 && Math.abs(o.y - g.p.y) < 2) ?? null };
    return fetch(fx, e, tip);
  }
  const to = a ? middle(a) : (): Point => ({ x: e.tx, y: e.ty - 2 });
  strands(fx, tip, to, 24, gap(e) > 30);
  fx.play('grip', to().x, to().y, { every: 3, delay: 2, layer: 'over', at: to });
  fx.ring(to().x, to().y + 6, 22, 7, 9, RAMPS.telekinesis, { thick: 2, flat: 0.5 });
  fx.light(tip.x, tip.y, 16, 8, GLOW, 16);
  fx.light(e.tx, e.ty, 30, 14, GLOW, 34, { hold: 0.5, at: to });
  if (a?.team !== 'enemy') fx.spray(RISE, 5, e.tx, e.ty + 6);
});
/** A small hand for a small thing: it closes round the find, and the cord draws it in. */
defineFx('grab', 24, 22, 3, (p, f) => {
  const r = [11, 9, 8.5][f]!;
  for (let y = 0; y < 22; y++) for (let x = 0; x < 24; x++) {
    const dx = x - 11.5;
    const dy = y - 10.5;
    const d = Math.hypot(dx, dy);
    if (Math.abs(Math.atan2(dy, Math.abs(dx))) > 1.05 || d > r || d < r - 2.6) continue;
    p.px(x, y, d < r - 1.6 ? (f ? V[1] : '#ffffff') : V[3]);
  }
});
function fetch(fx: Fx, e: FxEvent, tip: Point): void {
  const mine = fetching;
  let p: Point = { x: e.tx, y: e.ty };
  strands(fx, tip, () => p, RIDE + 3, true);
  fx.ring(e.tx, e.ty + 5, 12, 4, 8, RAMPS.telekinesis, { thick: 2, flat: 0.5, layer: 'floor' });
  fx.act(RIDE, (t) => {
    // It gives a start, then comes, faster and faster.
    const k = Math.max(0, (t - 2) / (RIDE - 3)) ** 1.6;
    p = { x: e.tx + (tip.x - e.tx) * k, y: e.ty + (fx.heroY - 6 - e.ty) * k - Math.sin(k * Math.PI) * 5 - Math.min(2, t) };
    if (mine.find && !mine.find.remove) fx.hide(mine.find, 2);
    if (t % 3 === 0) fx.spray(DROP, 1, p.x, p.y + 4);
  }, (ctx, cx, cy, t) => {
    if (mine.find) {
      const s = spriteSize(mine.find.sprite);
      drawSprite(ctx, mine.find.sprite, mine.find.frame, Math.round(p.x - s.w / 2 - cx), Math.round(p.y - s.h / 2 - cy));
    }
    fx.cell(ctx, 'grab', Math.min(2, t >> 1), p.x, p.y, 0, 0, cx, cy);
  }, 'over');
  fx.light(e.tx, e.ty, 22, 14, GLOW, RIDE + 4, { hold: 0.7, at: () => p });
  fx.later(RIDE, () => fx.play('tick', tip.x, tip.y, { every: 2, layer: 'over' }));
}
on('fizzle', (e, fx) => {
  if (e.kind !== 'telekinesis') return;
  // It closes on nothing: the strands go limp and drop as beads.
  const len = Math.min(34, Math.max(12, gap(e) - 8));
  const tip = { x: e.x + e.dx, y: e.y + e.dy - 3 };
  // (On something it cannot lift it takes hold for a moment and pulls: once, twice.)
  const held = gap(e) < 60;
  const pull = fx.now;
  strands(fx, tip, () => {
    const back = held && (fx.now - pull) % 5 > 2 ? 3 : 0;
    return { x: tip.x + e.dx * (len - back), y: tip.y + e.dy * (len - back) };
  }, held ? 17 : 12, false, true);
  if (held) fx.play('grab', tip.x + e.dx * (len + 3), tip.y + e.dy * (len + 3), { every: 4, delay: 3 });
  fx.later(8, () => {
    for (let i = 1; i <= 4; i++) fx.spray(DROP, 2, tip.x + (e.dx * len * i) / 4, tip.y + (e.dy * len * i) / 4 + 6);
  });
});

// ------------------------------------------------------------- heavy things on the move
on('lift', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'block' || !a) return;
  const heavy = a.props.heavy === true;
  puffs(fx, 3, a.x + 8, a.y + 14);
  if (!heavy) return;
  orbit(fx, () => (a.d.moving === true && !a.remove ? { x: a.x + 8, y: a.y + 12 } : null), 14, 7, 240);
  fx.light(a.x + 8, a.y + 8, 28, 22, GLOW, 200, { at: () => (a.d.moving === true ? { x: a.x + 8, y: a.y + 8 } : null) });
});
on('thump', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'block' || !a || a.props.heavy !== true) return;
  const x = a.x + 8;
  const y = a.y + 14;
  fx.decal('dent', x, y, 200);
  fx.ring(x, y, 7, 22, 14, RAMPS.dust, { thick: 3, flat: 0.5, layer: 'floor' });
  puffs(fx, 5, x - 7, y, -1, 0.2);
  puffs(fx, 5, x + 7, y, 1, 0.2);
});

// ------------------------------------------------------------- creatures
on('hit', (e, fx) => {
  const a = e.actor;
  if (e.kind !== 'telekinesis' || !a) return;
  fx.recoil(a, e.dx, e.dy, e.power);
  chips(fx, e.mat, a, e.x, e.y + 5, e.dx, e.dy, 0.5);
  if (a.dead) return;
  if (a.type === 'boss') return;
  // Off the floor it comes, hangs there while it is dragged, and is dropped.
  const UP = 17;
  fx.pose(a, UP + 9, (t) => {
    if (t < UP) return { y: -Math.min(5, t), white: t < 3, w: t < 4 ? -2 : 0, h: t < 4 ? 3 : 0, x: t > 5 && t % 6 < 3 ? 1 : 0 };
    if (t < UP + 2) return { y: -2 };
    return t < UP + 6 ? { w: 4, h: -4 } : { h: 1 };
  });
  const alive = (): boolean => !a.dead && !a.remove && !a.off;
  // (Its shadow stays on the floor.)
  fx.act(UP, null, (ctx, cx, cy) => {
    if (!alive()) return;
    ctx.fillStyle = 'rgba(31,26,36,0.4)';
    const w = a.w - 2;
    ctx.fillRect(Math.round(a.x + 1 - cx), Math.round(a.y + a.h - 1 - cy), w, 2);
    ctx.fillRect(Math.round(a.x + 3 - cx), Math.round(a.y + a.h - 2 - cy), w - 4, 4);
  }, 'floor');
  orbit(fx, () => (alive() ? feet(a) : null), Math.min(18, a.w / 2 + 6), 4, UP + 2, 0.35);
  fx.later(UP + 2, () => {
    if (!alive()) return;
    const f = feet(a);
    puffs(fx, 3, f.x - 4, f.y + 2, -1, 0.2);
    puffs(fx, 3, f.x + 4, f.y + 2, 1, 0.2);
    fx.ring(f.x, f.y + 2, 5, 14, 9, RAMPS.dust, { thick: 2, flat: 0.5, layer: 'floor' });
  });
});
on('kill', (e: FxEvent, fx, g) => {
  const a = e.actor!;
  if (spellOf(g) !== 'telekinesis') return;
  const b = bodyAt(a);
  const img = dye(a.sprite, a.frame, b.flip, V);
  const x = b.x + b.size / 2;
  const up = 24;
  lasting(e, up + 15);
  puffs(fx, 4, x, b.y + b.size);
  // Up it goes, wrung thinner and thinner, and is gone with a clap.
  fx.act(up, null, (ctx, cx, cy, t, k) => {
    const s = 1 - (1 - k) * (1 - k);
    const w = Math.max(2, Math.round(b.size * (t < 5 ? 1 : 1 - (k - 0.2) * (k - 0.2) * 1.35)));
    const h = Math.round(b.size * (1 + k * 0.35));
    ctx.fillStyle = '#1f1a24';
    ctx.globalAlpha = 0.3;
    ctx.fillRect(Math.round(x - w / 3 - cx), Math.round(b.y + b.size - 2 - cy), Math.round((w * 2) / 3), 2);
    ctx.globalAlpha = 1;
    ctx.drawImage(img, 0, 0, b.size, b.size, Math.round(x - w / 2 - cx) + (t % 4 < 2 ? 0 : 1), Math.round(b.y + b.size - h - s * 13 - cy), w, h);
  });
  fx.ring(x, b.y + b.size / 2 - 8, 26, 4, up, RAMPS.telekinesis, { thick: 2, flat: 0.8 });
  fx.later(up, () => {
    const y = b.y + b.size / 2 - 13;
    fx.play('tick', x, y, { every: 2, layer: 'over' });
    fx.ring(x, y, 2, 20, 12, RAMPS.telekinesis, { thick: 4, flat: 0.9 });
    fx.light(x, y, 34, 10, GLOW, 12);
    chips(fx, e.mat, a, x, b.y + b.size - 2, 0, 0, 1.4);
    fx.spray(RISE, 6, x, y);
  });
});

// ------------------------------------------------------------- rubble
/** Frames a boulder takes to rise, hangs, and the height of its lower edge in the picture (below that lies its bed). */
const RISES = 14;
const HANGS = 24;
const STONE = 12;
on('clear', (e, fx, g) => {
  const a = e.actor;
  if (e.kind !== 'telekinesis' || !a) return;
  lifted = { g, tick: e.tick };
  // The whole of it goes up, hangs there, breaks in four, and the pieces thump down. (The game's own picture of it rests meanwhile.)
  const list = tilesOf(fx, a, 'telekinesis');
  const last = Math.max(...list.map((t) => t.at));
  const spent = g.actors.find((o) => o.type === 'spent' && o.x === a.x && o.y === a.y);
  const whole = dyedRock(a.sprite);
  fx.act(last + 60, (t) => {
    if (spent && !spent.remove) fx.hide(spent, 3);
    list.forEach((s, n) => {
      const k = t - s.at;
      if (k === 0) {
        fx.light(s.x, s.y - 4, 26, 12, GLOW, 34);
        puffs(fx, 4, s.x, s.y);
        if (n % 2 === 0) fx.spray(RISE, 4, s.x, s.y);
        orbit(fx, () => ({ x: s.x, y: s.y }), 11, 3, HANGS, 0.5);
      }
      if (k === HANGS) {
        fx.play('tick', s.x, s.y - 14, { every: 2, layer: 'over' });
        shatter(fx, whole, s.x - 8, s.y - 12 - 8, 0, 0, { cut: [2, 2], along: 0, around: 34, up: [16, 34], grav: 520, life: 44, over: 11 });
      }
      if (k === HANGS + 16) {
        fx.decal('dent', s.x, s.y - 2, 240);
        puffs(fx, 4, s.x - 6, s.y + 1, -1, 0.2);
        puffs(fx, 4, s.x + 6, s.y + 1, 1, 0.2);
        fx.ring(s.x, s.y, 5, 18, 12, RAMPS.dust, { thick: 3, flat: 0.5, layer: 'floor' });
      }
    });
  }, (ctx, cx, cy, t) => {
    for (const s of list) {
      const k = t - s.at;
      const x = Math.round(s.x - 8 - cx);
      const y = Math.round(s.y - 12 - cy);
      if (k < 0) drawSprite(ctx, a.sprite, 0, x, y);
      if (k < 0 || k >= HANGS) continue;
      const u = Math.min(1, k / RISES);
      const up = Math.round((1 - (1 - u) * (1 - u)) * 8);
      ctx.fillStyle = 'rgba(31,26,36,0.4)';
      ctx.fillRect(x + 3, y + 13, 10, 2);
      ctx.fillRect(x + 5, y + 12, 6, 4);
      ctx.drawImage(whole, x + (k > RISES && k % 4 < 2 ? 1 : 0), y - up);
    }
  });
});
const rocks = new Map<string, HTMLCanvasElement>();
/** The boulder without its bed. */
function dyedRock(sprite: string): HTMLCanvasElement {
  let c = rocks.get(sprite);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 16;
  c.height = STONE;
  drawSprite(c.getContext('2d')!, sprite, 0, 0, 0);
  rocks.set(sprite, c);
  return c;
}
// Too well rooted: a creature is plucked at, comes up a finger's breadth, and drops back.
on(['wrong', 'resist'], (e, fx) => {
  if (e.kind !== 'telekinesis') return;
  const a = e.actor;
  const foe = e.name === 'resist' && a;
  if (foe) {
    shrug(fx, a, 0, 3);
    fx.play('grip', a.x + a.w / 2, a.y + a.h / 2 - 2, { every: 1, layer: 'over' });
  }
  fx.spray(DROP, 6, e.x, e.y + 5);
  fx.later(foe ? 4 : 0, () => fx.ring(foe ? a.x + a.w / 2 : e.x, foe ? a.y + a.h - 2 : e.y - 2, 10, 5, 10, RAMPS.telekinesis, { thick: 1, flat: 0.5 }));
});
