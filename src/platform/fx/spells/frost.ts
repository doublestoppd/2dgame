// Frost: cold runs along the floor and everything stops. Crystals shoot up
// under the bolt as it flies, close round what it hits, stand there quite
// still, crack, and fall to bits.

import type { Game } from '../../../game/game';
import type { FxEvent } from '../../../game/fx/events';
import { floorAt } from '../../../game/fx/materials';
import { drawSprite } from '../../art';
import type { Actor } from '../../../game/types';
import type { Pix } from '../../art/draw';
import { on, type Fx } from '../core';
import { bodyAt, lasting, OWN_HITS, OWN_KILLS, spellOf } from '../effects/strike';
import { RAMPS, ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';
import { aimOf, arm, dye, shatter, shrug, sweep, tipOf } from './tools';

OWN_HITS.add('frost');
OWN_KILLS.add('frost');

const W = '#ffffff';
const L = '#d8f6ff';
const M = '#9bd2ec';
const D = '#5f9fd0';
const E = '#2d5f92';
export const ICE = [W, '#e3ffff', '#abdcf0', '#75b8dc', '#4a82ad', '#2d5f92'] as const;

// ------------------------------------------------------------------ pictures
/** The four colours of a crystal: glint, light face, dark face, shade, edge. On snow it is blue glass, or it could not be seen. */
type Glass = readonly [string, string, string, string, string];
const CLEAR: Glass = [W, L, M, D, E];
const BLUE: Glass = ['#e3ffff', '#8fc4e8', '#5f9fd8', '#3f78b4', '#1f3f6e'];
/** A crystal standing on (x, base): a light face, a dark face, a dark edge. `lean` = how far its tip is off. */
export function crystal(p: Pix, x: number, base: number, h: number, w: number, lean: number, flash = false, q: Glass = CLEAR): void {
  for (let i = 0; i < h; i++) {
    const u = i / h;
    const half = u < 0.65 ? w / 2 : (w / 2) * (1 - (u - 0.65) / 0.35);
    const mid = x + lean * u;
    const a = Math.round(mid - half);
    const b = Math.round(mid + half);
    const y = base - 1 - i;
    p.px(a - 1, y, q[4]);
    p.px(b + 1, y, q[4]);
    for (let k = a; k <= b; k++) p.px(k, y, flash ? q[0] : k <= mid - 0.4 ? (k === a && u > 0.2 ? q[0] : q[1]) : k < b ? q[2] : q[3]);
  }
  p.px(Math.round(x + lean), base - h - 1, q[4]);
}
/** Cells of a cluster: up in two, white for one, still for six, cracked, down. */
const STAND = [0, 1, 2, 3, 3, 3, 3, 3, 3, 4, 4, 5] as const;
const SHAPES: readonly (readonly [number, number, number, number])[][] = [
  [[3, 6, 1, -2], [6, 13, 2.2, 1.6], [10, 7, 1, 2.4]],
  [[9.5, 5, 1, 2], [6, 10, 2, -2]],
  [[8.5, 4, 1, 1.6], [6, 6, 1, -0.8]],
];
for (const [end, q] of [['', CLEAR], [':blue', BLUE]] as const) {
  SHAPES.forEach((shape, n) => {
    const cell = (p: Pix, s: number): void => {
      const k = [0.4, 0.9, 1.1, 1, 1, 0.3][s]!;
      for (const [x, h, w, lean] of shape) crystal(p, x + 0.5, 15, Math.max(2, Math.round(h * k)), w, lean * k, end === '' ? s === 1 || s === 2 : s === 2, q);
      if (s === 4) {
        // The crack: a dark step through each of them.
        for (const [x, h] of shape) {
          const y = 15 - Math.round(h * 0.5);
          p.px(Math.round(x), y, q[4]);
          p.px(Math.round(x) + 1, y - 1, q[4]);
          p.px(Math.round(x) - 1, y + 1, q[4]);
        }
      }
      if (s === 5) p.map((x, y) => ((x + y) % 2 ? null : undefined));
    };
    defineFx(`ice:${n}${end}`, 14, 16, STAND.length, (p, f) => cell(p, STAND[f]!));
    // Only its end: cracked, and down.
    defineFx(`icedown:${n}${end}`, 14, 16, 3, (p, f) => cell(p, [4, 4, 5][f]!));
  });
  /** It does not take: two poor crystals that crack as soon as they stand, tip over and are splinters. */
  defineFx(`icefail${end}`, 22, 13, 8, (p, f) => {
    const k = [0.6, 1.1, 1, 1, 1, 0, 0, 0][f]!;
    for (const [x, h, lean] of [[6, 6, -1], [14, 8, 1.4]] as const) {
      const way = lean < 0 ? -1 : 1;
      if (f < 5) crystal(p, x + 0.5, 12, Math.round(h * k), 1.4, f < 4 ? lean : lean * 4, f === 1, q);
      if (f === 2 || f === 3) for (let i = -1; i < 2 + (f === 3 ? 1 : 0); i++) p.px(x + i, 12 - (h >> 1) - i, q[4]);
      // Lying there in pieces, fewer and fewer.
      if (f >= 5) for (let i = 0; i < 7 - f + 1; i++) {
        const px = x + way * (1 + i * 3);
        p.rect(px, 10 + (i % 2), 2, 2, i % 2 ? q[2] : q[1]);
        p.rect(px, 12, 2, 1, q[4]);
      }
    }
  });
  /** Where the bolt strikes: a flake of six arms with a solid heart, that opens and is only its tips. */
  defineFx(`impact:frost${end}`, 32, 32, 4, (p, f) => {
    const heart = [6, 4, 0, 0][f]!;
    const from = [0, 0, 6, 11][f]!;
    const to = [9, 14, 15, 15][f]!;
    for (const [c, w] of [[q[3], 3.4], [f < 2 ? q[0] : q[1], 1.4]] as const) {
      for (let i = 0; i < 6; i++) {
        arm(p, i * 60, from, to, w, c);
        // Its feathers.
        if (f > 0) for (const s of [-1, 1]) for (let k = 0; k < 4 - f; k++) {
          const a = (i * Math.PI) / 3;
          const b = a + s * 1.05;
          p.px(Math.round(16 + Math.cos(a) * 9 + Math.cos(b) * k), Math.round(16 + Math.sin(a) * 9 + Math.sin(b) * k), c);
        }
      }
    }
    for (let y = -heart; y <= heart; y++) for (let x = -heart; x <= heart; x++) {
      const d = Math.max(Math.abs(y), Math.abs(x) * 0.87 + Math.abs(y) * 0.5);
      if (d <= heart) p.px(16 + x, 16 + y, d > heart - 1.2 ? q[2] : d > heart - 2.4 ? q[1] : q[0]);
    }
  });
  /** The sign of the spell: a flake that opens at the tip of the wand and breaks. */
  defineFx(`flake${end}`, 17, 17, 5, (p, f) => {
    const r = [3, 7, 8, 8, 8][f]!;
    const from = [0, 0, 0, 4, 7][f]!;
    for (const [c, o] of [[end ? q[4] : D, 1], [end ? (f < 2 ? q[0] : q[1]) : f < 3 ? W : L, 0]] as const) {
      for (let i = from; i <= r; i++) {
        const u = Math.round(i * 0.75);
        for (const [x, y] of [[0, i], [0, -i], [i, 0], [-i, 0], ...(i % 2 ? [] : [[u, u], [-u, u], [u, -u], [-u, -u]])] as [number, number][]) {
          if (!o) p.px(8 + x, 8 + y, c);
          else {
            p.px(8 + x + (x === 0 ? 1 : 0), 8 + y + (x === 0 ? 0 : 1), c);
            if (end) p.px(8 + x - (x === 0 ? 1 : 0), 8 + y - (x === 0 ? 0 : 1), c);
          }
        }
        if (!o && i === 5 && f > 0) for (const s of [-1, 1]) for (const [x, y] of [[s, 6], [s, -6], [6, s], [-6, s]] as const) p.px(8 + x, 8 + y, c);
      }
    }
  });
}
/** Rime on the floor: feathers of white from the middle, thinner outward. */
defineFx('rime', 22, 13, 3, (p, f) => {
  for (let y = 0; y < 13; y++) {
    for (let x = 0; x < 22; x++) {
      const ax = (x - 10.5) / 10.5;
      const ay = (y - 6) / 6;
      const a = Math.atan2(ay, ax);
      const d = Math.hypot(ax, ay) + 0.22 * Math.abs(Math.sin(a * 4 + f));
      if (d < 0.55) p.px(x, y, (x + y * 2 + f) % 5 === 0 ? W : (x + y) % 2 ? '#cfeefa' : '#b8e2f4');
      else if (d < 0.95 && (x + y) % 2 === 0) p.px(x, y, '#cfeefa');
    }
  }
});

// --------------------------------------------------------------------- motes
const SHARD: Spray = { ramp: RAMPS.frost, shape: 'chip', speed: [45, 120], spread: 0.9, up: [40, 110], z: [3, 8], grav: 420, drag: 0.25, life: [22, 42], size: [2.8, 1], bounce: 0.55, solid: true };
const MIST: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [4, 20], up: [0, 4], grav: 0, drag: 0.1, life: [18, 34], size: [4.4, 1], jitter: 4 };
const GLINT: Spray = { ramp: RAMPS.frost, shape: 'cross', speed: [2, 14], up: [4, 16], grav: 0, drag: 0.2, life: [14, 26], size: [3, 1], jitter: 5, layer: 'over' };
const COLD = '#a9dcff';
const DEEP = ramp('#5f9fd8', '#5f9fd8', '#4a82ad', '#3f78b4');
/** On white floors ice is drawn in blue. */
const pale = (fx: Fx, x: number, y: number): boolean => {
  const m = floorAt(fx.g, x, y);
  return m === 'snow' || m === 'ice';
};
const look = (fx: Fx, x: number, y: number, id: string): string => (pale(fx, x, y) ? `${id}:blue` : id);
const cold = (fx: Fx, x: number, y: number): typeof DEEP => (pale(fx, x, y) ? DEEP : RAMPS.frost);

/** One cluster of crystals growing out of the floor. */
export function ice(fx: Fx, x: number, y: number, n: 0 | 1 | 2, o: { delay?: number; every?: number } = {}): void {
  fx.play(look(fx, x, y, `ice:${n}`), x, y - 7, { every: o.every ?? 3, delay: o.delay ?? 0, yields: true });
}
/** A crown of crystals round a point, the front ones last. */
function crown(fx: Fx, x: number, y: number, r: number, every: number, delay = 0): void {
  const spots: readonly [number, number, 0 | 1 | 2][] = [[-0.75, -0.45, 1], [0.8, -0.4, 1], [-1, 0.25, 0], [1, 0.3, 0], [0.1, 0.65, 2]];
  spots.forEach(([dx, dy, n], i) => ice(fx, x + dx * r, y + dy * r * 0.8, n, { delay: delay + (i >> 1), every }));
}

// ------------------------------------------------------------------ the bolt
on('cast', (e, fx) => {
  if (e.kind !== 'frost') return;
  const t = tipOf(e);
  fx.play(look(fx, t.x, t.y + 6, 'flake'), t.x + e.dx * 2, t.y, { every: 2, layer: 'over' });
  fx.spray(MIST, 1, t.x + e.dx * 5, t.y + 6, e.dx, e.dy);
  fx.light(t.x, t.y, 24, 10, COLD, 12);
});

on('shoot', (e, fx, g) => {
  if (e.kind !== 'frost' || e.who !== 'hero') return;
  const s = g.shots.find((o) => o.kind === 'frost' && o.team === 'player' && !o.dead);
  if (!s) return;
  const step = 9;
  let gone = 4;
  let side = 1;
  let sx = s.x;
  let sy = s.y;
  // (It may be over before the first look: then only the burst is seen.)
  fx.act(80, (t) => {
    if (s.dead || !g.shots.includes(s)) return false;
    gone += Math.hypot(s.x - sx, s.y - sy);
    sx = s.x;
    sy = s.y;
    if (t % 3 === 0) fx.spray(MIST, 1, s.x - e.dx * 4, s.y);
    if (gone < step) return;
    gone -= step;
    side = -side;
    const x = s.x - e.dx * 3 - e.dy * side * 5;
    const y = s.y + 6 + Math.abs(e.dx) * side * 4;
    if (fx.ground(x, y) === 0) ice(fx, x, y, side > 0 ? 0 : 1, { every: 2 });
    if (side > 0) fx.decal('rime', s.x, s.y + 6, 110);
    return undefined;
  });
  fx.light(s.x, s.y, 20, 16, COLD, 50, { hold: 0.9, at: () => (s.dead ? null : { x: s.x, y: s.y }) });
});

/** Where frost has just met something it does nothing to. */
let refused: { g: Game | null; x: number; y: number; tick: number } = { g: null, x: 0, y: 0, tick: -99 };
on('shotend', (e, fx, g) => {
  if (e.kind !== 'frost' || e.who !== 'hero') return;
  const low = e.y + 5;
  fx.play(look(fx, e.x, low, 'impact:frost'), e.x, e.y, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
  fx.light(e.x, e.y, 30, 12, COLD, 14);
  // (What it did to the thing is said in the same frame, before or after this.)
  fx.later(1, () => {
    if (refused.g === g && e.tick - refused.tick < 3 && Math.hypot(refused.x - e.x, refused.y - e.y) < 26) return no(fx, e.x - e.dx * 2, low, e.dx, e.dy);
    fx.spray(SHARD, 7, e.x, low, -e.dx, -e.dy);
    fx.ring(e.x, low, 4, 20, 14, cold(fx, e.x, low), { thick: 3, flat: 0.6, layer: 'floor' });
    // A thing that froze grows its own crystals.
    if (g.actors.some((a) => a.frozen > 0 && Math.abs(a.x + a.w / 2 - e.x) < a.w / 2 + 6 && Math.abs(a.y + a.h / 2 - e.y) < a.h / 2 + 6)) return;
    fx.decal('rime', e.x, low, 200);
    if (fx.ground(e.x, low) === 0) crown(fx, e.x, low, 8, 3);
  });
});
/** Nothing here to freeze: what tries to stand cracks, topples, and tinkles back towards the hero. */
const TINKLE: Spray = { ...SHARD, speed: [30, 74], spread: 0.6, up: [50, 90], bounce: 0.65, life: [30, 46], size: [2.4, 1] };
function no(fx: Fx, x: number, y: number, dx: number, dy: number): void {
  if (fx.ground(x, y) === 0) fx.play(look(fx, x, y, 'icefail'), x, y - 4, { every: 3, yields: true });
  fx.later(11, () => fx.spray(TINKLE, 6, x, y, -dx, -dy));
}

// ------------------------------------------------------------------ it takes hold
on('hit', (e, fx) => {
  if (e.kind !== 'frost' || !e.actor) return;
  fx.recoil(e.actor, e.dx, e.dy, e.power);
  fx.spray(SHARD, 4, e.x, e.y + 5, e.dx, e.dy);
});

on('freeze', (e, fx) => {
  const a = e.actor;
  if (!a) return;
  const cx = a.x + a.w / 2;
  const foot = a.y + a.h;
  const boss = a.type === 'boss';
  const r = Math.min(boss ? 20 : 12, a.w / 2 + 3);
  fx.decal('rime', cx, foot - 1, 220);
  fx.spray(MIST, boss ? 10 : 5, cx, foot - 2);
  fx.light(cx, a.y + a.h / 2, 30, 14, COLD, 20);
  // The body goes pale from the feet up.
  if (!boss) fx.act(13, null, (ctx, cx0, cy0, t) => {
    if (a.frozen <= 0 || a.dead || a.remove) return;
    const b = bodyAt(a);
    const h = Math.min(b.size, Math.ceil(((t + 1) / 9) * b.size));
    ctx.drawImage(dye(a.sprite, a.frame, b.flip, ICE), 0, b.size - h, b.size, h, Math.round(b.x - cx0), Math.round(b.y - cy0) + b.size - h, b.size, h);
    if (h < b.size) {
      ctx.fillStyle = W;
      ctx.fillRect(Math.round(a.x - cx0), Math.round(b.y - cy0) + b.size - h, a.w, 1);
    }
  });
  // Crystals that creep up it: crystals stand round its feet for as long as it lasts.
  const spots: readonly [number, number, number][] = [[-1, 0, 1], [1.15, 1, 1], [-0.45, 3, 2], [0.6, 3, 2]];
  const kind = look(fx, cx, foot - 2, '');
  fx.act(700, (t) => {
    if (a.frozen <= 0 || a.dead || a.remove || a.off) return false;
    if (t % 26 === 13) fx.spray(GLINT, 1, a.x + a.w / 2, a.y + 2);
    // It is about to give: splinters jump off.
    if (a.frozen < 0.8 && t % 9 === 0) fx.spray(SHARD, 1, a.x + a.w / 2, a.y + a.h - 4);
    return undefined;
  }, (ctx, cx0, cy0, t) => {
    const x = a.x + a.w / 2;
    const y = a.y + a.h;
    const weak = a.frozen < 0.8;
    spots.forEach(([dx, dy, n], i) => {
      const f = weak ? 9 : Math.min(3, Math.floor((t - i) / 2));
      if (f >= 0) fx.cell(ctx, `ice:${n}${kind}`, f, x + dx * r, y - 6 + dy, 0, 0, cx0, cy0);
    });
    if (!weak) return;
    // The crack runs further up the body the less is left of it.
    const h = Math.min(16, a.h + 4);
    const far = Math.ceil((1 - a.frozen / 0.8) * h);
    for (let i = 0; i < far; i++) {
      const jx = [0, 1, 2, 1, 0, -1, -2, -1][(i + (a.homeX | 0)) & 7]!;
      ctx.fillStyle = i % 5 === 0 ? W : E;
      ctx.fillRect(Math.round(x + jx - cx0), Math.round(y - 2 - i - cy0), 1, 1);
    }
  });
});

on('thaw', (e, fx) => {
  const a = e.actor;
  if (!a || a.dead) return;
  const x = a.x + a.w / 2;
  const y = a.y + a.h;
  fx.spray(SHARD, 9, x, y - 4);
  // The crystals come down one after the other.
  [-1, 1.1, -0.4, 0.6].forEach((dx, i) => fx.play(look(fx, x, y, `icedown:${i < 2 ? 1 : 2}`), x + dx * (a.w / 2 + 3), y - 6 + (i < 2 ? 0 : 3), { every: 3 + i }));
  fx.ring(x, y - 3, 5, 16, 10, RAMPS.frost, { thick: 2, flat: 0.6 });
  fx.decal('puddle', x, y - 1, 160);
});

/** Frozen through: it stands a moment, white with cracks, and falls to pieces. */
function smash(fx: Fx, a: Actor, e: FxEvent): void {
  const b = bodyAt(a);
  const img = dye(a.sprite, a.frame, b.flip, ICE);
  const x = b.x + b.size / 2;
  const foot = b.y + b.size;
  const hold = 9;
  lasting(e, hold + 12);
  fx.act(hold, null, (ctx, cx, cy, t) => {
    const px = Math.round(b.x - cx) + (t % 4 < 2 ? 1 : 0);
    const py = Math.round(b.y - cy);
    ctx.drawImage(img, px, py);
    ctx.fillStyle = E;
    const far = Math.min(b.size - 3, 4 + t * 2);
    for (let i = 0; i < far; i++) ctx.fillRect(px + (b.size >> 1) + [0, 1, 2, 2, 1, 0, -1, -1][i & 7]!, py + 2 + i, 1, 1);
    if (t > 3) for (let i = 0; i < far / 2; i++) ctx.fillRect(px + (b.size >> 1) + 2 + i, py + 7 - (i >> 1), 1, 1);
  });
  fx.later(hold, () => {
    const n = b.size > 20 ? 5 : 4;
    shatter(fx, img, b.x, b.y, e.dx, e.dy, { cut: [n, n], along: 55, around: 55, up: [40, 120], life: 52 });
    fx.spray(SHARD, 10, x, foot - 4);
    fx.spray(MIST, 6, x, foot - 3);
    fx.ring(x, foot - 5, 5, 26, 14, RAMPS.frost, { thick: 4, flat: 0.75 });
    fx.light(x, foot - 8, 36, 10, COLD, 14);
    fx.decal('rime', x, foot - 2, 300);
  });
}
on('kill', (e, fx, g) => {
  if (spellOf(g) === 'frost') smash(fx, e.actor!, e);
});

// ------------------------------------------------------------- what it works on
on('ice', (e, fx) => {
  // (The sheet itself is drawn by the game.)
  fx.spray(GLINT, 2, e.x, e.y);
  if (fx.r() < 0.6) fx.spray(MIST, 1, e.x, e.y);
  fx.play('ice:2', e.x + fx.rr(-5, 5), e.y - 4, { every: 2, yields: true });
});
on('took', (e, fx) => {
  if (e.kind !== 'frost' || !e.actor || e.who === 'foe') return;
  crown(fx, e.x, e.y + 6, 9, 5);
  fx.ring(e.x, e.y + 5, 4, 20, 14, RAMPS.frost, { thick: 3, flat: 0.6, layer: 'floor' });
});
on('clear', (e, fx) => {
  if (e.kind !== 'frost' || !e.actor) return;
  sweep(fx, e.actor, 'frost', (x, y, n) => {
    ice(fx, x - 4, y, 1, { every: 4 });
    ice(fx, x + 4, y + 2, n % 2 ? 2 : 0, { every: 4, delay: 3 });
    fx.decal('rime', x, y, 260);
    fx.spray(MIST, 3, x, y);
    fx.light(x, y - 4, 26, 10, COLD, 20);
  });
});
on('wrong', (e, fx, g) => {
  if (e.kind !== 'frost') return;
  refused = { g, x: e.x, y: e.y, tick: e.tick };
  // A burning bowl: the flame ducks before the cold, hisses, and stands up again.
  const a = e.actor;
  if (a?.type !== 'torch' || a.d.lit !== true || a.sprite !== 'torch') return;
  const d = aimOf(e, g);
  fx.spray(HISS, 2, a.x + 8 + d.x * 5, a.y - 1);
  const life = 22;
  fx.act(life, (t) => {
    if (t < life - 1) fx.hide(a, 2);
  }, (ctx, cx, cy, _t, k) => {
    const x = Math.round(a.x - cx);
    const y = Math.round(a.y - cy);
    const bow = Math.sin(Math.min(1, k * 1.15) * Math.PI);
    const f = 1 + (Math.floor(g.time * 12) % 2);
    // Its upper half leans away row by row, and is lower.
    for (let j = 0; j < 16; j += 2) {
      const up = Math.max(0, (9 - j) / 9);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 8, y + j, 32, 2);
      ctx.clip();
      drawSprite(ctx, 'torch', f, x + Math.round(up * bow * 5 * (d.x || (d.y ? 1 : 0))), y + Math.round(up * bow * 4));
      ctx.restore();
    }
  }, 'floor');
});
const HISS: Spray = { ...MIST, up: [20, 40], size: [3, 1], layer: 'over' };
on('resist', (e, fx, g) => {
  if (e.kind !== 'frost') return;
  refused = { g, x: e.x, y: e.y, tick: e.tick };
  // It covers the body for a moment, to its full height, and is shaken off.
  const a = e.actor;
  if (a) for (const [dx, n, wait] of [[-0.4, 1, 0], [0.45, 0, 2]] as const) fx.play(look(fx, e.x, e.y, `icedown:${n}`), a.x + a.w * (0.5 + dx), a.y + a.h - 6, { every: 4, delay: wait });
  shrug(fx, a, 4);
  fx.later(8, () => fx.spray(TINKLE, 7, e.x, e.y + 3, -e.dx, -e.dy));
});
