// The wand's blow: a sweep of light, the moment of contact, chips of what was
// struck, and the end of a creature. The most frequent effect in the game, so
// it is short: contact is over in 8 frames, the last chip lies still in 30.

import { TILE } from '../../../core/config';
import type { FxEvent } from '../../../game/fx/events';
import type { Material } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import { mirrored } from '../../../game/foes/table';
import type { Actor } from '../../../game/types';
import { spriteSize } from '../../art';
import type { Pix } from '../../art/draw';
import { on, type Fx } from '../core';
import { chipsOf, inkOf, RAMPS, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx, turnOf } from '../sprites';

const K = '#1f1a24';

// ---------------------------------------------------------------- the sweep
/** Painted facing right, centred on the hero: a crescent whose bright end runs ahead and whose tail breaks up. */
const SWEEP: readonly [number, number, number][] = [[-95, -25, 4], [-95, 40, 5], [-60, 85, 5], [0, 95, 3], [50, 98, 1.4]];
/** `inks`: the bright end, its edge, the body of light, its inner rim. */
const defineSweep = (id: string, inks: readonly [string, string, string, string]): void => defineFx(id, 40, 40, SWEEP.length, (p, f) => {
  const [from, to, thick] = SWEEP[f]!;
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const dx = x + 0.5 - 20;
      const dy = y + 0.5 - 20;
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (ang < from || ang > to) continue;
      const k = (ang - from) / (to - from);
      // Thickest just behind the leading end, a point at the tail.
      const w = thick * Math.min(1, k * 1.6) * (k > 0.92 ? 0.6 : 1);
      const r = Math.hypot(dx, dy * 1.06);
      const out = 17.5;
      if (r > out || r < out - w || w < 0.6) continue;
      if (k < 0.35 && (x + y) % 2 === 0) continue;
      const deep = (out - r) / w;
      p.px(x, y, k > 0.7 && deep < 0.75 ? inks[0] : deep < 0.3 ? inks[1] : deep < 0.7 ? inks[2] : inks[3]);
    }
  }
});
defineSweep('sweep', ['#ffffff', '#e3ffff', '#8fe0ea', '#2f86a0']);
// (The same arc from his echo: ../spells/echo.ts plays it.)
defineSweep('sweep:echo', ['#ffffff', '#fff4d6', '#ffe9b0', '#27407e']);

// -------------------------------------------------------------- the contact
/** A star of impact: a solid flash, long points along the blow, then only the tips. Painted for a blow to the right. */
export function defineImpact(name: string, white: string, mid: string, deep: string): void {
  defineFx(`impact:${name}`, 32, 32, 4, (p, f) => {
    const c = 16;
    const spike = (dx: number, dy: number, len: number, w: number, from: number, col: string): void => {
      for (let i = from; i <= len; i++) {
        const h = w * (1 - i / (len + 1));
        for (let o = -Math.floor(h); o <= Math.floor(h); o++) p.px(c + dx * i + (dy !== 0 ? o : 0), c + dy * i + (dx !== 0 ? o : 0), col);
      }
    };
    const slant = (len: number, from: number, col: string): void => {
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) for (let i = from; i <= (sx > 0 ? len + 1 : len - 1); i++) p.px(c + sx * i, c + sy * i, col);
    };
    if (f === 0) {
      // (Small: the creature itself must be seen at the moment of contact.)
      p.ell(c + 0.5, c + 0.5, 4.5, 4.5, K);
      p.ell(c + 0.5, c + 0.5, 3.5, 3.5, white);
      spike(1, 0, 11, 2.6, 4, white);
      spike(-1, 0, 7, 1.6, 4, white);
      spike(0, 1, 8, 2, 4, white);
      spike(0, -1, 8, 2, 4, white);
    } else if (f === 1) {
      for (const [col, g] of [[deep, 1], [mid, 0], [white, -1]] as const) {
        spike(1, 0, 12 + g, 2.6 + g, 0, col);
        spike(-1, 0, 7 + g, 1.8 + g, 0, col);
        spike(0, 1, 9 + g, 2 + g, 0, col);
        spike(0, -1, 9 + g, 2 + g, 0, col);
        if (g < 1) slant(6 + g * 2, 0, col);
      }
    } else if (f === 2) {
      spike(1, 0, 13, 1.4, 7, white);
      spike(-1, 0, 10, 0.9, 6, mid);
      spike(0, 1, 11, 0.9, 7, mid);
      spike(0, -1, 11, 0.9, 7, mid);
      slant(8, 5, mid);
    } else {
      spike(1, 0, 14, 0.5, 11, mid);
      spike(0, 1, 12, 0.5, 9, deep);
      spike(0, -1, 12, 0.5, 9, deep);
      slant(9, 8, deep);
    }
  });
}
defineImpact('wand', '#ffffff', '#8fe0ea', '#1f6f86');
defineImpact('gold', '#ffffff', '#ffe066', '#b06a2a');
defineImpact('iron', '#ffffff', '#fff2a8', '#7a6a50');

/** A smaller tick for bolts, taps and wrong blows. */
defineFx('tick', 16, 16, 3, (p, f) => {
  const arm = (len: number, from: number, c: string): void => {
    for (let i = from; i <= len; i++) for (const [x, y] of [[8 + i, 8], [8 - i, 8], [8, 8 + i], [8, 8 - i]] as const) p.px(x, y, c);
  };
  if (f === 0) {
    p.ell(8.5, 8.5, 3.5, 3.5, '#ffffff');
    arm(5, 2, '#ffffff');
  } else if (f === 1) {
    arm(7, 1, '#ffffff');
    p.ell(8.5, 8.5, 2, 2, '#fff2a8');
  } else arm(7, 6, '#e8d8a0');
});

// ----------------------------------------------------------------- the chips
const chip = (r: Ramp, more: Partial<Spray> = {}): Spray => ({ ramp: r, shape: 'chip', speed: [40, 105], spread: 0.75, up: [45, 105], z: [4, 9], grav: 420, drag: 0.25, life: [22, 40], size: [2.6, 1], bounce: 0.35, solid: true, ...more });
/** How pieces of each stuff fly: number at an ordinary blow, and the way they differ from a plain chip. */
const FLY: Partial<Record<Material, [number, Partial<Spray>]>> = {
  slime: [8, { shape: 'puff', speed: [30, 90], up: [50, 120], size: [3.4, 2], bounce: 0, life: [26, 44], land: 'die' }],
  jelly: [7, { shape: 'bubble', speed: [15, 50], up: [15, 40], grav: -30, size: [3, 4], life: [20, 34] }],
  shell: [6, {}], bark: [7, { size: [3, 1.6] }], wood: [6, { size: [3, 1.4] }],
  plant: [9, { shape: 'leaf', size: [3.4, 2], up: [40, 90], grav: 130, drag: 0.08, sway: 3, life: [30, 52], bounce: 0 }],
  leaves: [9, { shape: 'leaf', size: [3.4, 2], up: [40, 90], grav: 110, drag: 0.08, sway: 4, life: [34, 60], bounce: 0 }],
  fur: [7, { shape: 'leaf', size: [3.2, 2], up: [25, 60], grav: 90, drag: 0.05, sway: 3, life: [26, 44], bounce: 0 }],
  scale: [7, { size: [2, 1] }], hide: [5, { size: [2, 1] }], bone: [6, { size: [2.6, 1.4], bounce: 0.5 }],
  stone: [6, { size: [3.2, 1.6], bounce: 0.45, speed: [35, 85] }], rock: [6, { size: [3.2, 1.6], bounce: 0.45, speed: [35, 85] }],
  metal: [7, { shape: 'streak', speed: [80, 170], up: [30, 90], size: [4, 1], life: [10, 20], bounce: 0.6 }],
  crystal: [7, { shape: 'chip', speed: [60, 130], size: [2.4, 1], bounce: 0.6 }], ice: [7, { speed: [60, 130], size: [3.6, 1.6], bounce: 0.6 }],
  ghost: [6, { shape: 'puff', speed: [15, 45], up: [10, 30], grav: -40, size: [3.4, 1], life: [20, 36], sway: 2 }],
  rift: [8, { shape: 'cross', speed: [40, 110], up: [0, 40], grav: 0, drag: 0.05, size: [3, 1], life: [16, 30] }],
  spark: [7, { shape: 'cross', speed: [40, 110], up: [0, 30], grav: 0, drag: 0.05, size: [3, 1], life: [14, 26] }],
  flame: [7, { shape: 'tongue', speed: [25, 70], up: [20, 50], grav: -40, drag: 0.1, size: [3, 1], life: [16, 30] }],
  ember: [7, { size: [2.4, 1], bounce: 0.4 }],
};
const sprays = new Map<string, Spray>();
function piece(mat: Material, r: Ramp): [number, Spray] {
  const key = `${mat}|${r.join()}`;
  const [n, more] = FLY[mat] ?? [5, {}];
  let s = sprays.get(key);
  if (!s) sprays.set(key, (s = chip(r, more)));
  return [n, s];
}
/** Chips of `mat` from a point, along a direction (none: all round). `amount` 1 = an ordinary blow. */
export function chips(fx: Fx, mat: Material, a: Actor | null, x: number, y: number, dx: number, dy: number, amount: number): void {
  if (mat === 'none') return;
  const [n, s] = piece(mat, chipsOf(a, mat));
  fx.spray(s, Math.max(1, Math.round(n * amount)), x, y, dx, dy);
}

/** A wet mark in the creature's own colours. */
function splat(fx: Fx, a: Actor | null, x: number, y: number, big: boolean): void {
  const r = chipsOf(a, 'slime');
  const id = `splat:${big ? 'big' : 'small'}:${r.join()}`;
  const w = big ? 18 : 9;
  const h = big ? 11 : 6;
  defineFx(id, w, h, 3, (p, f) => blot(p, w, h, f, inkOf(r[2]!), inkOf(r[r.length - 1]!), inkOf(r[0]!)));
  fx.decal(id, x, y, big ? 150 : 70);
}
export function blot(p: Pix, w: number, h: number, seed: number, body: string, rim: string, shine: string | null): void {
  p.ell(w / 2, h / 2, w * 0.36, h * 0.36, body);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + seed * 0.7;
    const d = 0.6 + ((i * 7 + seed * 3) % 5) * 0.09;
    p.ell(w / 2 + Math.cos(a) * w * 0.5 * d, h / 2 + Math.sin(a) * h * 0.5 * d, (i + seed) % 3 === 0 ? 1.6 : 0.9, (i + seed) % 3 === 0 ? 1.2 : 0.8, body);
  }
  for (let y = h - 1; y > 0; y--) for (let x = 0; x < w; x++) if (p.get(x, y) === body && !p.get(x, y + 1)) p.px(x, y, rim);
  if (shine) p.rect(Math.round(w * 0.36), Math.round(h * 0.3), 2, 1, shine);
}

const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [10, 34], spread: 0.6, up: [4, 14], grav: -6, drag: 0.08, life: [14, 26], size: [3.6, 1], jitter: 3 };
const GRIT: Spray = { ramp: RAMPS.gold, shape: 'streak', speed: [70, 150], spread: 0.7, up: [10, 60], z: [5, 8], grav: 300, drag: 0.1, life: [8, 16], size: [4, 1] };

/** Hits by these spells are drawn by their own effect file. */
export const OWN_HITS = new Set<string>();

/** Deaths by these spells are drawn by their own effect file. */
export const OWN_KILLS = new Set<string>();
/** The spell of the blow just dealt ('' for the wand itself). */
export const spellOf = (g: Game): string => g.blow?.spell ?? '';

/** A blow lands on a creature. Shared with other spells: `name` is one of the impact stars. */
export function blow(fx: Fx, e: FxEvent, name: string): void {
  const a = e.actor!;
  const heavy = e.power >= 1.35;
  fx.recoil(a, e.dx, e.dy, e.power);
  if (e.power < 0.75) fx.play('tick', e.x, e.y, { every: 2, layer: 'over' });
  else fx.play(`impact:${name}`, e.x + e.dx * 2, e.y + e.dy * 2, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
  chips(fx, e.mat, a, e.x + e.dx * 4, e.y + 5 + e.dy * 3, e.dx, e.dy, Math.min(1.6, e.power));
  fx.light(e.x, e.y, heavy ? 28 : 22, 8, '#d8f6ff', heavy ? 8 : 6);
  // Its feet slide.
  if (!a.def?.flying && !a.def?.swims && e.power > 0.7) fx.spray(DUST, heavy ? 4 : 3, a.x + a.w / 2, a.y + a.h, e.dx, e.dy);
  if (e.mat === 'slime') splat(fx, a, a.x + a.w / 2 + e.dx * 9 + fx.rr(-3, 3), a.y + a.h + e.dy * 6 + fx.rr(-1, 2), false);
}

/** The swing of this tick was turned away by armour: it goes no further (combat/hits.ts shows how it springs back). */
let turned = -99;
on('swing', (e, fx, g) => {
  const began = fx.now;
  fx.play('sweep', e.x, e.y - 2, { every: 2, turn: turnOf(e.dx, e.dy), held: true, at: () => (turned >= began && fx.now > began + 1 ? null : { x: g.p.x + 5, y: g.p.y + 1 }) });
});

on('hit', (e, fx) => {
  if (!e.actor || OWN_HITS.has(e.kind)) return;
  blow(fx, e, e.power >= 1.35 ? 'gold' : 'wand');
});

// Armour, or the wrong thing: it rings, sparks fly back at the hero, nothing gives.
on('resist', (e, fx) => {
  if (OWN_HITS.has(e.kind)) return;
  if (e.kind === 'melee') turned = fx.now;
  fx.play('tick', e.x, e.y, { every: 2, layer: 'over' });
  fx.spray(GRIT, 5, e.x, e.y + 6, -e.dx, -e.dy);
  fx.light(e.x, e.y, 14, 6, '#ffe9b0', 5);
});

// A wall, a tree, a block: a tick and a few crumbs of it.
on('tap', (e, fx) => {
  if (e.kind !== 'melee' && e.kind !== 'ranged') return;
  fx.play('tick', e.x, e.y, { every: 2 });
  if (e.mat === 'metal' || e.mat === 'stone' || e.mat === 'rock') fx.spray(GRIT, 3, e.x, e.y + 5, -e.dx, -e.dy);
  chips(fx, e.mat, null, e.x, e.y + 5, -e.dx, -e.dy, 0.5);
});

// --------------------------------------------------------------- the last blow
/** Where the renderer puts a creature's sprite. */
export function bodyAt(a: Actor): { x: number; y: number; size: number; flip: boolean } {
  if (a.def?.moves) {
    const own = spriteSize(a.sprite);
    return { x: a.x + a.w / 2 - own.w / 2, y: a.y + a.h - own.h - Math.round(Number(a.d.z ?? 0)), size: own.w, flip: mirrored(a) };
  }
  const size = a.type === 'boss' ? spriteSize(a.sprite).w : a.def?.size && (a.def.size[0] > 16 || a.def.size[1] > 16) ? 24 : TILE;
  return { x: a.x + a.w / 2 - size / 2, y: a.type === 'boss' ? a.y + a.h / 2 - spriteSize(a.sprite).h / 2 : a.y + a.h - size, size, flip: a.type === 'enemy' && a.facing === 'left' };
}
defineFx('rubble', 14, 8, 3, (p, f) => {
  for (let i = 0; i < 5; i++) {
    const x = 1 + ((i * 5 + f * 4) % 10);
    const y = 2 + ((i * 3 + f) % 4);
    p.rect(x, y, 2 + (i % 2), 2, i % 2 ? '#99958b' : '#c9bca1');
    p.rect(x, y + 2, 2 + (i % 2), 1, '#5e5c5a');
  }
});

// (How each kind of creature goes: ../combat/kills.ts; guardians: ../combat/deaths.ts.)

/** What it leaves behind is there at once, but it is seen when the body has gone. `lasting` = frames that takes. */
const ends: { tick: number; x: number; y: number; wait: number }[] = [];
export function lasting(e: FxEvent, wait: number): void {
  if (ends.length > 8) ends.shift();
  ends.push({ tick: e.tick, x: e.x, y: e.y, wait });
}
/** Frames until the body a drop comes from is out of the way (0: at once). What drops is shown by ../rewards/finds.ts. */
export const endOf = (e: FxEvent): number => ends.find((o) => o.tick >= e.tick - 8 && Math.hypot(o.x - e.x, o.y - e.y) < 20)?.wait ?? 0;

/** Plain dust, for others to use. */
export const puffs = (fx: Fx, n: number, x: number, y: number, dx = 0, dy = 0): void => fx.spray(DUST, n, x, y, dx, dy);
