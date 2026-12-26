// Finds. Three sizes, never mixed up:
//   small   a coin, a heart on the grass: a hop, a glint, and it flies to where it is counted
//   middle  a chest, a thing the dog dug up: light out of the lid, the thing rises, its card comes to meet it
//   great   a big chest, a spell, a whole heart: the room steps back, rays turn behind it, it hangs there a moment
// The thing itself is always the brightest spot, and it is never drawn twice.

import { VIEW_H } from '../../../core/config';
import { ITEMS, KEEPSAKES, specIcon } from '../../../game/data';
import type { FxEvent } from '../../../game/fx/events';
import type { Game } from '../../../game/game';
import { itemIcon } from '../../../game/uikit';
import type { Actor } from '../../../game/types';
import { drawSprite, spriteSize } from '../../art';
import { always, line, on, paint, type Fx } from '../core';
import { inkOf, RAMPS, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { fxFrames } from '../sprites';
import { nearby } from '../world/scan';
import { floorAt } from '../../../game/fx/materials';
import { endOf } from '../effects/strike';
import { rideOf } from '../spells/telekinesis';
import { DIM_R, dimPicture, EARTHS, LID_H, lidOf, pileOf, RAYS, rampOf, raysOf, ROSE } from './art';
import { CARD_X, CARD_Y, COUNTER, heartAt, hudUp, onScreen, rewards } from './state';

/** The picture a find is shown with (the same as on its card). */
export function iconOf(spec: string): string {
  const [kind, id = ''] = spec.split(':');
  if (kind === 'spell') return `icon:spell_${id}`;
  if (kind === 'item') return itemIcon(id, !!ITEMS[id]?.heal);
  if (kind === 'keepsake') return `keep:${KEEPSAKES[id]?.kind ?? 'spoon'}`;
  return specIcon(spec);
}

const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [14, 40], up: [4, 16], grav: -6, drag: 0.06, life: [14, 28], size: [3.6, 1], jitter: 3 };
const SPECK = new Map<Ramp, Spray>();
const speck = (r: Ramp): Spray => {
  let s = SPECK.get(r);
  if (!s) SPECK.set(r, (s = { ramp: r, shape: 'chip', speed: [14, 58], up: [70, 135], z: [6, 10], grav: 260, drag: 0.4, life: [26, 46], size: [2.2, 1], bounce: 0.4, layer: 'over' }));
  return s;
};
// (Dark earth with a light edge, in a low arc behind his tail, and behind everybody.)
const clods = new Map<Ramp, Spray>();
const clod = (r: Ramp): Spray => {
  let s = clods.get(r);
  if (!s) clods.set(r, (s = { ramp: r, shape: 'chip', speed: [48, 92], spread: 0.28, up: [58, 100], z: [1, 3], grav: 330, drag: 0.4, life: [22, 34], size: [3.2, 1.8], bounce: 0.2, solid: true, layer: 'floor' }));
  return s;
};

const back = (k: number): number => {
  const u = Math.min(1, k) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
};

/** The room steps back: everything but a circle round (x, y) goes dark, in dither, for `life` frames; `over` ends it early. */
export function dim(fx: Fx, x: number, y: number, life: number): { over: boolean } {
  const it = { over: false };
  let end = life;
  fx.act(life, (t) => {
    if (it.over && t + 4 < end) end = t + 4;
    return t < end ? undefined : false;
  }, (ctx, cx, cy, t) => {
    const f = Math.min(2, t >> 1, (end - 1 - t) >> 1);
    // (Tied to the picture, so the pattern stands still while the camera does.)
    ctx.drawImage(dimPicture(Math.max(0, f)), Math.round(x - cx) - DIM_R, Math.round(y - cy) - DIM_R);
  }, 'mid');
  return it;
}

/** What each spell does around its own picture while it hangs there: its motif and its way of moving (VISUALS.md). */
function motif(fx: Fx, id: string, x: number, y: number, t: number): void {
  const r = rampOf(`spell:${id}`);
  const s = (more: Partial<Spray>): Spray => ({ ramp: r, speed: [0, 6], life: [18, 32], size: [2, 1], layer: 'over', ...more });
  switch (id) {
    case 'flame':
      if (t % 5 === 0) fx.spray(s({ shape: 'tongue', up: [24, 48], grav: -30, size: [3, 1], sway: 1.5, jitter: 7 }), 1, x, y + 8);
      return;
    case 'frost':
      if (t % 5 === 0) fx.spray(s({ shape: 'cross', z: [14, 22], grav: 26, size: [3, 3], life: [34, 50], sway: 3, jitter: 16 }), 1, x, y + 14);
      return;
    case 'telekinesis':
      return;
    case 'gale':
      if (t % 9 === 0) fx.spray(s({ shape: 'leaf', speed: [60, 90], spread: 0.1, sway: 3, life: [26, 36], jitter: 9 }), 1, x - 24, y, 1, 0);
      return;
    case 'lightning':
      if (t % 12 === 4) fx.spray(s({ shape: 'cross', speed: [30, 60], life: [8, 14], size: [3, 1] }), 2, x, y + 6);
      return;
    case 'revelation':
      if (t % 14 === 0) fx.ring(x, y, 9, 28, 16, r, { flat: 1, layer: 'over' });
      if (t % 6 === 0) fx.play('find:wink', x + fx.rr(-24, 24), y + fx.rr(-18, 18), { every: 3, layer: 'over' });
      return;
    case 'blink':
      if (t % 12 === 0) {
        const side = t % 24 === 0 ? -1 : 1;
        fx.ghost(iconOf('spell:blink'), 0, x - 8 + side * 18, y - 8, r, 14, { vx: -side * 40, layer: 'over' });
      }
      return;
    case 'rift':
      if (t % 10 === 0) {
        fx.ghost(iconOf('spell:rift'), 0, x - 8, y - 8, RAMPS.riftA, 12, { vx: -30, layer: 'over' });
        fx.ghost(iconOf('spell:rift'), 0, x - 8, y - 8, RAMPS.riftB, 12, { vx: 30, layer: 'over' });
      }
  }
}

/** Its own light behind it: every spell shines in its own way. False: the plain turning rays will do. */
const dice = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
type Ctx = CanvasRenderingContext2D;
function aura(ctx: Ctx, fx: Fx, id: string, x: number, y: number, floor: number, t: number, cx: number, cy: number): boolean {
  const X = Math.round(x - cx);
  const Y = Math.round(y - cy);
  const grow = Math.min(1, t / 14);
  switch (id) {
    case 'flame':
      // A wreath of nine tongues, each licking up by itself.
      for (const [part, c] of [[1, '#e4572e'], [0.72, '#f1a64e'], [0.42, '#ffd68a']] as const) {
        ctx.fillStyle = c;
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + ((i - 4) / 9) * Math.PI * 2;
          const len = (15 + (i % 2) * 6 + ((t >> 2) + i * 3) % 4 * 2) * grow * part;
          for (let q = 0; q < len; q += 1.5) {
            const w = Math.max(1, Math.round((6 * part + 1) * (1 - q / len)));
            const px = X + Math.cos(a) * (9 + q) + Math.sin(t * 0.22 + i + q * 0.25) * (q * 0.12);
            ctx.fillRect(Math.round(px - w / 2), Math.round(Y + Math.sin(a) * (9 + q) - q * q * 0.022), w, 2);
          }
        }
      }
      return true;
    case 'frost':
      // Six crystals grow out of it, one pair after the other, and stand still.
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        const k = Math.max(0, Math.min(1, (t - 8 - (i % 3) * 4) / 12));
        if (k <= 0) continue;
        const len = Math.round(k * 5) / 5 * 22;
        const at = (r: number, side: number): [number, number] => [X + Math.cos(a) * r - Math.sin(a) * side, Y + Math.sin(a) * r + Math.cos(a) * side];
        for (const [w, c] of [[3, '#4a82ad'], [1, '#e3ffff']] as const) {
          ctx.fillStyle = c;
          line(ctx, ...at(11, 0), ...at(11 + len, 0), w);
          for (const r of [0.45, 0.75]) if (k > r) for (const side of [-1, 1]) line(ctx, ...at(11 + len * r, 0), ...at(11 + len * r + 5, side * 5), w);
        }
      }
      return true;
    case 'gale':
      // It blows straight through, from left to right.
      for (let i = 0; i < 11; i++) {
        const v = 2.2 + dice(i, 1) * 1.6;
        const u = ((t * v + dice(i, 2) * 90) % 90) - 45;
        const oy = Math.round((dice(i, 3) - 0.5) * 34 + Math.sin(u * 0.09 + i) * 3);
        const len = (9 + dice(i, 4) * 10) * grow * (1 - Math.abs(u) / 60);
        ctx.fillStyle = ['#f4fff6', '#d2f5dc', '#a9e6bc'][i % 3]!;
        ctx.fillRect(Math.round(X + u), Y + oy, Math.round(len), i % 3 === 0 ? 2 : 1);
        if (i % 4 === 0) {
          ctx.fillRect(Math.round(X + u + len), Y + oy - 2, 2, 2);
          ctx.fillRect(Math.round(X + u + len - 3), Y + oy - 3, 3, 1);
        }
      }
      return true;
    case 'telekinesis': {
      // Stones leave the floor and join a slow orbit.
      for (let i = 0; i < 7; i++) {
        const k = Math.max(0, Math.min(1, (t - i * 3) / 16));
        if (k <= 0) continue;
        const a = t * 0.05 + (i * Math.PI * 2) / 7;
        const ex = X + Math.cos(a) * 25;
        const ey = Y + Math.sin(a) * 10;
        const px = Math.round(X + (dice(i, 1) - 0.5) * 44 + (ex - X - (dice(i, 1) - 0.5) * 44) * k);
        const py = Math.round(floor - cy + 4 + (ey - floor + cy - 4) * k * (2 - k));
        const w = 3 + (i % 3);
        ctx.fillStyle = '#443052';
        ctx.fillRect(px - 1, py - 1, w + 2, w + 1);
        ctx.fillStyle = Math.sin(a) > 0 ? '#c9a2f5' : '#a06be8';
        ctx.fillRect(px, py, w, w - 1);
        ctx.fillStyle = '#f0e0ff';
        ctx.fillRect(px, py, w - 1, 1);
      }
      return true;
    }
    case 'lightning':
      // Six thin forks, never twice the same.
      for (let i = 0; i < 6; i++) {
        const n = (t >> 2) + i * 5;
        if (dice(n, 9) < 0.25) continue;
        const a = (i / 6) * Math.PI * 2 + dice(n, 1) * 0.7;
        const far = (15 + dice(n, 2) * 11) * grow;
        let px = X + Math.cos(a) * 11;
        let py = Y + Math.sin(a) * 11;
        for (let q = 1; q <= 5; q++) {
          const r = 11 + (far * q) / 5;
          const off = (q % 2 ? 1 : -1) * (2 + dice(n, q + 3) * 3.5);
          const nx = X + Math.cos(a) * r - Math.sin(a) * off;
          const ny = Y + Math.sin(a) * r + Math.cos(a) * off;
          ctx.fillStyle = q < 3 && t % 4 < 2 ? '#ffffff' : q < 5 ? '#fff59d' : '#d9a43a';
          line(ctx, px, py, nx, ny, 1);
          px = nx;
          py = ny;
        }
      }
      return true;
    case 'rift': {
      // One star in two worlds: its halves have slipped apart.
      const slip = Math.round(4 * grow);
      for (const [side, r] of [[0, RAMPS.riftA], [1, RAMPS.riftB]] as const) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(side ? X + 1 : X - 60, Y - 60, 59, 120);
        ctx.clip();
        fx.cell(ctx, raysOf(r, 72), 0, x + (side ? slip : -slip) / 2, y + (side ? slip : -slip), 0, 0, cx, cy);
        ctx.restore();
      }
      return true;
    }
  }
  return false;
}

interface Present { from: 'chest' | 'dig' | 'hero' | 'ground' | 'guardian'; great: boolean; life: number; card: boolean; wait?: number }
/** A find rises out of (x, y), hangs in its light, and flies to its card (or into the hero's hands when there is none). */
function present(fx: Fx, g: Game, spec: string, x: number, y: number, o: Present): void {
  const rw = rewards(g);
  const r = rampOf(spec);
  const icon = iconOf(spec);
  // (A quarter of a heart is what it is, here and on its card.)
  const piece = spec === 'fragment' ? (g.save.fragments + 3) % 4 : -1;
  const size = spriteSize(icon);
  const T = o.life;
  // The whole flight stays in the picture.
  const up = o.great ? 26 : o.from === 'ground' ? 19 : 21;
  let top = 0;
  const cut = T - 9;
  const rays = o.great ? raysOf(r, 72) : raysOf(r, 44);
  const id = spec.startsWith('spell:') ? spec.slice(6) : '';
  const wait = o.wait ?? 0;
  const where = (t: number): number => {
    const k = Math.min(1, t / (o.great ? 16 : 11));
    return y + (top - y) * back(k) + (k >= 1 && ((t >> 3) & 1) ? 1 : 0);
  };
  rw.hold = { spec, until: g.feel.tick + wait + T, seen: false };
  const begin = (): void => {
    top = Math.max(g.cam.y + (o.great ? 24 : 12), Math.min(g.cam.y + VIEW_H - 20, y - up));
    if (o.great) {
      dim(fx, x, top, T + 4);
      fx.light(x, top, 60, 24, inkOf(r[1]!), T + 6, { hold: 0.7 });
    } else fx.light(x, y - 8, 40, 14, inkOf(r[1]!), T, { hold: 0.4 });
  };
  let gone = false;
  fx.act(wait + T + 12, (t0) => {
    const t = t0 - wait;
    if (t < 0) return undefined;
    if (t === 0) begin();
    if (gone) return t < T + 12;
    // (He has pressed on: the card is there already.)
    if (t > 2 && t < cut && rw.hold?.spec !== spec) {
      gone = true;
      return false;
    }
    if (o.great) {
      if (id) motif(fx, id, x, where(t), t);
      if (t === 15) {
        fx.ring(x, top, 6, 40, 18, r, { thick: 3, flat: 1, layer: 'over' });
        fx.play('find:glint', x + 7, top - 7, { every: 3, layer: 'over' });
      }
      if (!id && t % 7 === 3 && t < T - 14) fx.spray(speck(r), 1, x, y);
    } else if (t === 12) fx.play('find:glint', x + 6, top - 6, { every: 3, layer: 'over' });
    if (t < cut) return undefined;
    gone = true;
    const here = onScreen(g, x, where(t));
    const card = o.card || g.script.dialog?.item === spec;
    const small = { sprite: icon, x0: here.x, y0: here.y, life: 9 };
    if (card && piece >= 0) rw.fly({ ...small, sprite: 'find:piece', fx: true, frame: piece, x1: CARD_X, y1: CARD_Y, to: 'card', bow: 6, scale1: 1.2 });
    else if (card) rw.fly({ ...small, x1: CARD_X, y1: CARD_Y, to: 'card', bow: 6, scale1: 2 });
    else if (rw.held.keys && spec === 'key' && hudUp(g)) rw.fly({ ...small, x1: COUNTER.keys.x, y1: COUNTER.keys.y, life: 14, to: 'keys', scale1: 0.6 });
    else {
      // Into his hands.
      const h = onScreen(g, fx.heroX, fx.heroY - 8);
      rw.fly({ ...small, x1: h.x, y1: h.y, to: '', bow: 3, scale1: 0.5 });
      fx.later(9, () => fx.play('find:glint', fx.heroX, fx.heroY - 9, { every: 2, layer: 'over' }));
    }
    return undefined;
  }, (ctx, cx, cy, t0) => {
    const t = t0 - wait;
    if (gone || t < 0) return;
    const py = where(t);
    if (t > (o.great ? 7 : 9)) {
      // (Light from a chest stays above the chest.)
      ctx.save();
      if (o.from === 'chest') {
        ctx.beginPath();
        ctx.rect(0, 0, ctx.canvas.width, Math.max(0, Math.round(y - cy) + 1));
        ctx.clip();
      }
      if (!aura(ctx, fx, id, x, py, y, t, cx, cy)) fx.cell(ctx, rays, (t >> 2) % RAYS, x, py, 0, 0, cx, cy);
      ctx.restore();
    }
    if (piece >= 0) return fx.cell(ctx, 'find:piece', piece, x, py, 0, 0, cx, cy);
    // It comes out white-hot and stretched, then it is itself.
    const w = size.w;
    const h = size.h;
    drawSprite(ctx, icon, 0, Math.round(x - w / 2 - cx), Math.round(py - h / 2 - cy), { flash: t < 4, grow: t < 4 ? [-2, 4] : t < 7 ? [2, -2] : undefined });
  }, 'over');
}

// ------------------------------------------------------------------- coins
interface Coin { x: number; y: number; z: number; vx: number; vy: number; vz: number; go: number; gone: boolean; spin: number }
/**
 * Coins jump out of (x, y), bounce, and stream to the counter one after the other. `lie` = frames the first one stays about.
 * `how`: all round; `front` = out of a chest, the first few land on the floor before it; `fan` = up and away to both sides, clear of the hero.
 * Returns the frame on which the last one leaves.
 */
export function coins(fx: Fx, g: Game, n: number, x: number, y: number, lie: number, wide = 1, how: 'round' | 'front' | 'fan' = 'round'): number {
  const list: Coin[] = [];
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? -Math.PI / 2 : (i / n) * Math.PI * 2 + fx.rr(-0.3, 0.3);
    const v = n === 1 ? 0 : fx.rr(26, 50) * wide;
    let vx = Math.cos(a) * v;
    let vy = Math.sin(a) * v * 0.6 + (wide > 1 ? 14 : 0);
    let vz = fx.rr(1.7, 2.7) * (lie < 12 ? 0.75 : 1);
    let go = lie + i * 2;
    if (how === 'front') {
      const s = i % 2 ? 1 : -1;
      vx = s * (34 + (i >> 1) * 9 + fx.rr(0, 10));
      vy = i < 4 ? 26 + (i >> 1) * 5 : fx.rr(4, 16);
      // (Those on the floor go last: they are seen to land.)
      go = lie + (n - 1 - i) * 2;
    } else if (how === 'fan') {
      const s = i % 2 ? 1 : -1;
      vx = s * (20 + (i >> 1) * 11 + fx.rr(0, 6));
      vy = fx.rr(-14, 2);
      vz = 2.9 - (i >> 1) * 0.25;
    }
    list.push({ x: how === 'fan' ? x + (i % 2 ? 6 : -6) : x, y, z: how === 'fan' ? 8 : 4, vx: vx / 60, vy: vy / 60, vz, go, gone: false, spin: Math.floor(fx.r() * 8) });
  }
  const rw = rewards(g);
  if (hudUp(g)) rw.purseAt = g.feel.tick + lie + 15;
  fx.act(lie + n * 2 + 2, (t) => {
    for (const c of list) {
      if (c.gone) continue;
      if (t >= c.go) {
        c.gone = true;
        const p = onScreen(g, c.x, c.y - c.z);
        if (hudUp(g)) rw.fly({ sprite: 'find:coin', fx: true, x0: p.x, y0: p.y, x1: COUNTER.crowns.x, y1: COUNTER.crowns.y, life: 15, to: 'crowns', bow: 14 });
        continue;
      }
      if (fx.ground(c.x + c.vx, c.y + c.vy) !== 1) {
        c.x += c.vx;
        c.y += c.vy;
      }
      c.vz -= 0.13;
      c.z += c.vz;
      if (c.z <= 0) {
        c.z = 0;
        c.vz = c.vz < -0.8 ? -c.vz * 0.5 : 0;
        c.vx *= 0.6;
        c.vy *= 0.6;
      }
    }
  }, (ctx, cx, cy, t) => {
    for (const c of list) {
      if (c.gone) continue;
      if (c.z > 2) {
        ctx.fillStyle = 'rgba(31,26,36,0.35)';
        ctx.fillRect(Math.round(c.x - cx) - 2, Math.round(c.y - cy) + 2, 4, 1);
      }
      const still = c.z === 0 && c.vz === 0;
      fx.cell(ctx, 'find:coin', still ? 0 : ((t + c.spin) >> 1) % fxFrames('find:coin'), c.x, c.y - c.z, 0, 0, cx, cy);
    }
  }, 'mid');
  return lie + (n - 1) * 2;
}
const purse = (spec: string): number => Number(spec.split(':')[1]) || 0;

// ---------------------------------------------------------- where it comes from
interface Got { spec: string; tick: number }
let got: Got | null = null;
/** The guardian that has just fallen: what it guarded rises from between its halves, when it is no longer in the way. */
let fallen = { tick: -99, x: 0, y: 0 };
on('bossdown', (e) => {
  fallen = { tick: e.tick, x: e.x, y: e.y };
});
let dug = { tick: -99, x: 0, y: 0 };
const taken = (e: FxEvent): Got | null => {
  const f = got && got.tick === e.tick ? got : null;
  if (f) got = null;
  return f;
};
on('grant', (e, fx, g) => {
  got = { spec: e.kind, tick: e.tick };
  // It is counted when it gets there.
  const rw = rewards(g);
  if (e.kind === 'key') rw.held.keys = { n: rw.held.keys?.n ?? rw.was.keys, since: e.tick };
  else if (e.kind === 'fragment' && whole(g)) rw.holdHearts(() => alive(fx, 3));
  else if (e.kind.startsWith('spell:') && g.save.spell === e.kind.slice(6) && rw.was.spell !== g.save.spell) rw.held.spell = { id: g.save.spell, was: rw.was.spell, since: e.tick };
});
/** Was that the fourth piece? */
const whole = (g: Game): boolean => g.save.fragments > 0 && g.save.fragments % 4 === 0;

on('chest', (e, fx, g) => {
  taken(e);
  const a = e.actor;
  const spec = e.kind;
  const four = spec === 'fragment' && whole(g);
  const great = e.power >= 2 || spec.startsWith('spell:') || four;
  const r = rampOf(spec);
  const mouth = a ? a.y + 7 : e.y;
  if (a) fx.recoil(a, 0, -1, 1.6, -4);
  fx.play(lidOf(r), e.x, mouth - LID_H / 2, { every: great ? 4 : 3, layer: 'over' });
  fx.spray(speck(r), great ? 14 : 6, e.x, mouth + 3);
  // (A great find has its own ring, round the find.)
  if (!great) fx.ring(e.x, e.y + 5, 5, 22, 12, r, { thick: 2, flat: 0.6, layer: 'floor' });
  if (spec.startsWith('crowns')) {
    const n = Math.min(11, 3 + Math.floor(purse(spec) / 10));
    fx.light(e.x, mouth, 44, 16, '#ffd25a', 26, { hold: 0.3 });
    const end = coins(fx, g, n, e.x, e.y + 5, 28, 1.3, 'front');
    rewards(g).hold = { spec, until: g.feel.tick + end + 3, seen: false };
    return;
  }
  present(fx, g, spec, e.x, mouth, { from: 'chest', great, life: spec.startsWith('spell:') ? 48 : great ? 46 : 32, card: true });
});

on('pickup', (e, fx, g) => {
  const f = taken(e);
  if (f?.spec.startsWith('heal') && hudUp(g)) rewards(g).holdHearts();
  const spec = f?.spec ?? e.kind;
  // (A drop that has simply faded away: nobody took it.)
  if (!f) return;
  // (Drawn in by Telekinesis: it is his when it has got to him.)
  fx.later(rideOf(e), () => pick(e, fx, g, spec));
});
function pick(e: FxEvent, fx: Fx, g: Game, spec: string): void {
  if (spec.startsWith('crowns')) {
    const amount = purse(spec);
    const purseful = e.actor?.type === 'pickup';
    fx.play('find:wink', e.x, e.y - 3, { every: 2, layer: 'over' });
    fx.light(e.x, e.y, 18, 6, '#ffd25a', 8);
    const end = purseful ? coins(fx, g, Math.min(9, 3 + Math.floor(amount / 10)), e.x, e.y - 3, 20, 1, 'fan') : coins(fx, g, pileOf(amount) + 1, e.x, e.y, 8, 0.4);
    if (purseful) rewards(g).hold = { spec, until: g.feel.tick + end + 3, seen: false };
    return;
  }
  if (spec.startsWith('heal')) {
    // The heart itself flies up to the row it fills.
    const p = onScreen(g, e.x, e.y - 4);
    const to = heartAt(Math.max(0, Math.ceil(g.save.hp / 2) - 1));
    if (hudUp(g)) rewards(g).fly({ sprite: 'heart', x0: p.x, y0: p.y, x1: to.x, y1: to.y, life: 14, to: 'hearts', n: 0, bow: 12 });
    return;
  }
  const small = spec.startsWith('keepsake');
  if (!small) {
    fx.ring(e.x, e.y + 3, 3, 18, 12, rampOf(spec), { thick: 2, flat: 0.6, layer: 'floor' });
    fx.spray(speck(rampOf(spec)), 5, e.x, e.y);
  }
  present(fx, g, spec, e.x, e.y - 2, { from: 'ground', great: false, life: small ? 24 : 28, card: false });
}

// ------------------------------------------------------------- the dog digs
/** He stands off the spot, so that the hole is under his paws and seen; `side` 1: he is right of it and looks left. */
const DIG = { off: 10, life: 54 };
let digger: { g: Game | null; side: number; from: number; x: number; y: number; left: number } = { g: null, side: 1, from: 0, x: 0, y: 0, left: 0 };
const earthOf = (g: Game, x: number, y: number): keyof typeof EARTHS => {
  const m = floorAt(g, x, y);
  return m === 'snow' || m === 'ice' ? 'snow' : m === 'sand' ? 'sand' : 'soil';
};
on('dig', (e, fx, g) => {
  const first = e.tick - dug.tick > 30;
  dug = { tick: e.tick, x: e.x, y: e.y };
  const dog = g.dog;
  const kind = earthOf(g, e.x, e.y);
  if (first) {
    // He digs away from the hero: the earth flies the other way.
    const side = fx.heroX > e.x ? -1 : 1;
    digger = { g, side, from: e.tick, x: dog?.x ?? 0, y: dog?.y ?? 0, left: 10 };
    fx.act(620, (t) => (t > 60 && !fx.seen(e.x, e.y) ? false : undefined), (ctx, cx, cy, t) => {
      const thin = t < 560 ? 0 : Math.min(4, (t - 560) >> 4);
      if (thin >= 4) return;
      fx.cell(ctx, `find:hole:${kind}`, Math.min(3, t >> 4), e.x, e.y + 1, 0, 0, cx, cy);
      if (t > 8) fx.cell(ctx, `find:heap:${kind}`, Math.min(4, Math.floor((t - 8) / 9)), e.x + side * 26, e.y - 1, 0, 0, cx, cy);
    }, 'floor');
  }
  const s = digger.side;
  fx.spray(clod(EARTHS[kind]), 5, e.x + s * 5, e.y + 1, s, -0.08);
  if (first) fx.spray(DUST, 2, e.x, e.y + 2);
});
/** The dog at work, drawn in his place by the renderer. False: he is not digging. */
export function drawDigger(g: Game, sprite: (id: string, frame: number, x: number, y: number, opts?: { flip?: boolean }) => void, rect: (x: number, y: number, w: number, h: number, c: string) => void): boolean {
  const dog = g.dog;
  if (!dog || digger.g !== g || g.events === null) return false;
  if (dog.dig === null || dog.dig === undefined) {
    // Done: he steps back to his own place once he may move again.
    if (digger.left <= 0 || g.feel.tick - digger.from > 3600) return false;
    if (Math.abs(dog.x - digger.x) + Math.abs(dog.y - digger.y) > 0.5) digger.left--;
  } else {
    digger.x = dog.x;
    digger.y = dog.y;
    if (g.feel.tick - digger.from > 70) return false;
  }
  const work = !!dog.dig;
  const beat = (g.feel.tick >> 2) & 1;
  const x = Math.round(dog.x) - 3 + digger.side * Math.round((DIG.off * digger.left) / 10);
  const y = Math.round(dog.y) - 8;
  const right = digger.side < 0;
  if (!work) {
    sprite('dog', (right ? 3 : 2) * 2 + (digger.left < 10 ? beat : 0), x, y);
    return true;
  }
  // Head down, rump up; the front paws take turns.
  sprite('dog:sniff', (right ? 3 : 2) * 2 + beat, x, y + beat);
  const paw = (ox: number, oy: number, c: string): void => rect(right ? x + 15 - ox - 2 : x + ox, y + oy, 3, 2, c);
  paw(beat ? 1 : 5, beat ? 13 : 15, '#f4efd0');
  paw(beat ? 6 : 2, beat ? 15 : 13, '#c9a67a');
  return true;
}

/** Frames after the last blow until the body of a guardian has come apart. */
const SPLIT = 86;
// ------------------------------------------ given by somebody, or won in a fight
always((fx, g) => {
  const f = got;
  if (!f || f.tick > g.feel.tick) return;
  got = null;
  const spec = f.spec;
  const hole = g.feel.tick - dug.tick < 12;
  const won = f.tick === fallen.tick;
  const x = hole ? dug.x : won ? fallen.x : fx.heroX;
  const y = hole ? dug.y : won ? fallen.y : fx.heroY - 12;
  if (hole) {
    fx.spray(clod(EARTHS[earthOf(g, x, y)]), 7, x, y, digger.side, 0);
    fx.spray(DUST, 3, x, y);
    // (The words wait until it is out of the ground.)
    rewards(g).hush = { until: g.feel.tick + 24, dialog: null };
  }
  if (spec.startsWith('crowns')) {
    coins(fx, g, Math.min(9, 2 + Math.floor(purse(spec) / 12)), x, hole ? y : y + 14, hole ? 22 : 14, 1);
    return;
  }
  if (spec.startsWith('heal')) return;
  // (A scene that has him hold it up already shows it.)
  if (g.script.active && g.script.poses.has('player')) return;
  const spell = spec.startsWith('spell:');
  const great = spell || (spec === 'fragment' && whole(g));
  const wait = won ? SPLIT : 0;
  if (great) fx.later(wait, () => fx.spray(speck(rampOf(spec)), 12, x, y));
  present(fx, g, spec, x, y, { from: won ? 'guardian' : hole ? 'dig' : 'hero', great: great || won, life: great || won ? 48 : hole ? 30 : 26, card: great || won, wait });
});

// ------------------------------------------------------ crowns and hearts that drop
/** Heights of the hops of something that has just fallen. */
const HOPS: readonly (readonly [number, number])[] = [[12, 11], [7, 5], [5, 2]];
on('drop', (e, fx) => {
  const a = e.actor;
  if (!a) return;
  // It is seen when the body has gone and the puddle has settled.
  const gone = endOf(e);
  const wait = gone > 0 ? gone + 6 : 0;
  const hops = wait > 18 ? HOPS.slice(1) : HOPS;
  const len = hops.reduce((n, h) => n + h[0], 0);
  fx.hide(a, wait + len);
  fx.act(wait + len + 1, (t0) => {
    if (a.remove) return false;
    const t = t0 - wait;
    let from = 0;
    for (const [n] of hops) {
      if (t === from + n) fx.spray(DUST, from === 0 ? 3 : 1, a.x + a.w / 2, a.y + 12);
      from += n;
    }
    if (t === len) fx.play('find:wink', a.x + 10, a.y + 2, { every: 2 });
    return undefined;
  }, (ctx, cx, cy, t0) => {
    let t = t0 - wait;
    if (t < 0) return;
    let z = 0;
    let land = false;
    for (const [n, h] of hops) {
      if (t < n) {
        const k = t / n;
        z = h * 4 * k * (1 - k);
        land = t < 2 && z < 6 && h !== hops[0]![1];
        break;
      }
      t -= n;
    }
    const x = Math.round(a.x - cx);
    const y = Math.round(a.y - cy);
    ctx.fillStyle = 'rgba(31,26,36,0.35)';
    ctx.fillRect(x + 5, y + 13, 6, 1);
    if (loose(a)) fx.cell(ctx, 'find:pile', pileOf(purse(String(a.props.item))), x + 8, Math.round(y - z) + 9, 0, 0, 0, 0);
    else drawSprite(ctx, a.sprite, a.frame, x, Math.round(y - z), { grow: land ? [2, -3] : undefined });
  }, 'mid');
  if (loose(a)) hopping.set(a, fx.now + wait + len);
});
/** A crown or two is as big as the coins that will fly to the purse, not as a treasure. Drawn here instead of its icon. */
const loose = (a: Actor): boolean => a.type === 'drop' && String(a.props.item ?? '').startsWith('crowns');
const hopping = new WeakMap<Actor, number>();
always((fx, g) => {
  for (const a of nearby(g)) if (loose(a) && !a.off && !a.remove) fx.hide(a, 3);
});
/** Lying there. For the first seconds over the stain its owner left, later on the floor with everything else. */
const lying = (layer: 'floor' | 'mid') => paint(layer, (ctx, cx, cy, fx, g) => {
  for (const a of nearby(g)) {
    if (!loose(a) || a.off || a.remove || (hopping.get(a) ?? 0) >= fx.now || !fx.seen(a.x + 8, a.y + 8)) continue;
    const fresh = fx.now - (hopping.get(a) ?? -999) < 240 && Math.hypot(g.p.x - a.x, g.p.y - a.y) > 9;
    if (fresh === (layer === 'mid')) fx.cell(ctx, 'find:pile', pileOf(purse(String(a.props.item))), Math.round(a.x) + 8, Math.round(a.y) + 9, 0, 0, cx, cy);
  }
});
lying('floor');
lying('mid');

// ----------------------------------------------------- it lies there: a rare glint
const GLINTS = new Set(['pickup', 'keepsake']);
const phase = (a: Actor): number => (a.homeX * 7 + a.homeY * 13) % 200;
always((fx, g) => {
  if (fx.now % 10 !== 0 || g.script.active) return;
  for (const a of g.actors) {
    if (!GLINTS.has(a.type) || a.off || a.remove || a.d.hid || a.d.veiled) continue;
    if ((Math.floor(fx.now / 10) * 10 + Math.floor(phase(a) / 10) * 10) % 200 !== 0 || !fx.seen(a.x + 5, a.y + 5, 0)) continue;
    fx.play('find:wink', a.x + 9, a.y + 2, { every: 4 });
  }
});

// -------------------------------------------------------------- hearts come back
const LIFE: Spray = { ramp: ROSE, shape: 'dot', speed: [4, 14], up: [16, 34], z: [2, 10], grav: -4, drag: 0.3, life: [18, 30], size: [2, 1], sway: 2, jitter: 9 };
on('heal', (e, fx, g) => {
  // (The fourth piece of a heart: that is felt when the heart is whole, see the card.)
  if (rewards(g).held.hearts?.then) return;
  alive(fx, e.power);
});
/** Life comes back to him: small hearts rise on both sides of him, never over his face, and go where he goes. */
function alive(fx: Fx, power: number): void {
  const much = power >= 1.5;
  fx.spray(LIFE, much ? 8 : 4, fx.heroX, fx.heroY);
  fx.light(fx.heroX, fx.heroY - 4, much ? 32 : 22, 10, '#ffc2d0', 16, { at: () => ({ x: fx.heroX, y: fx.heroY - 4 }) });
  for (let i = 0; i < (much ? 6 : 2); i++) {
    const ox = (i % 2 ? 1 : -1) * (11 + (i >> 1) * 3);
    fx.later(i * 4, () => {
      const born = fx.now;
      fx.play('find:life', fx.heroX + ox, fx.heroY - 4, { every: 4, at: () => ({ x: fx.heroX + ox, y: fx.heroY - 2 - (fx.now - born) * 0.6 }) });
    });
  }
}

// ------------------------------------------------------------- another spell in hand
let learnt = -99;
on('choose', (e, fx, g) => {
  if (e.kind === '' || got?.tick === e.tick || e.tick - learnt < 4 || g.script.active) return;
  const r = rampOf(`spell:${e.kind}`);
  fx.ring(e.x, e.y - 3, 4, 15, 10, r, { thick: 2, flat: 1 });
  fx.act(11, null, (ctx, cx, cy, t) => {
    const y = fx.heroY - 30 - Math.round(back(Math.min(1, t / 5)) * 4);
    drawSprite(ctx, iconOf(`spell:${e.kind}`), 0, Math.round(fx.heroX - 8 - cx), Math.round(y - 8 - cy) + 8, { flash: t < 2, grow: t < 3 ? [4, -4] : undefined });
  }, 'over');
});
on('grant', (e) => {
  if (e.kind.startsWith('spell:')) learnt = e.tick;
});

// ---------------------------------------------------------------------- he pays
on('crowns', (e, _fx, g) => {
  const n = Number(e.kind);
  if (!(n < 0) || !hudUp(g)) return;
  // Coins leave the purse for whoever is paid (or for the floor before him).
  const near = g.actors.filter((a) => a.type === 'npc' && !a.off && !a.remove && Math.hypot(a.x - g.p.x, a.y - g.p.y) < 48).sort((a, b) => Math.hypot(a.x - g.p.x, a.y - g.p.y) - Math.hypot(b.x - g.p.x, b.y - g.p.y))[0];
  const to = near ? onScreen(g, near.x + near.w / 2, near.y) : onScreen(g, g.p.x + 5, g.p.y - 4);
  const rw = rewards(g);
  for (let i = 0; i < Math.min(3, 1 + Math.floor(-n / 15)); i++) rw.fly({ sprite: 'find:coin', fx: true, x0: COUNTER.crowns.x, y0: COUNTER.crowns.y, x1: to.x, y1: to.y, life: 20, t: -i * 5, to: '', bow: -10 });
});
