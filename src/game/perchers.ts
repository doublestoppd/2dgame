// Animals that keep to one spot (kinds and poses in src/core/perchers.ts). For
// most of the time they do nothing at all; then one small thing, each at its own
// time; and when the hero comes close they have a look at him, or make a fuss.
// None of them is solid: what they sit on is, if it was before they sat there.
//
// To add another animal: its kind and poses in src/core/perchers.ts, its habits
// here, its pictures in src/platform/art/perched.ts, and then
// ['critter', 'name', x, y, { kind }] in a region file.

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import { PERCHER_KINDS, PERCHER_POSES, type PercherKind, type PoseOf } from '../core/perchers';
import type { Game } from './game';
import type { Actor } from './types';

/** One picture for so many seconds; with a third number it goes that many pixels ahead meanwhile. */
type Beat<P> = readonly [pose: P, seconds: number, ahead?: number];
interface Act<P> {
  /** How often, against the others. */
  odds: number;
  beats: readonly Beat<P>[];
  /** Played this many times over. */
  times?: readonly [least: number, most: number];
  /** May turn round first (what goes ahead always may). */
  turns?: boolean;
  /** Something falls into the water at this beat: a ring, a few drops. */
  splash?: { at: number; x: number; y: number };
}
interface Habit<P = string> {
  /** Seconds of nothing between two things. */
  still: readonly [least: number, most: number];
  acts: readonly Act<P>[];
  /** He is this near: it does this, once in a while. */
  near: { at: number; act: Act<P>; again: readonly [least: number, most: number]; faces?: boolean };
  /** Touched, or barked at. */
  fuss: Act<P>;
  voice?: string;
  /** Flies up and away when he comes as near as this, and is back at the next visit. */
  shy?: number;
  /** How far from its place it goes. */
  roam?: number;
  /** Always the same way round. */
  fixed?: boolean;
  /** Its picture is shown turned over from the start. */
  turned?: boolean;
}

const HERON = { fixed: true } as const;
const HERON_ACTS: Act<PoseOf<'heron'>>[] = [
  { odds: 4, beats: [['low', 2.4]] },
  { odds: 2, beats: [['low', 0.8], ['sit', 0.5], ['low', 1.8]] },
  { odds: 2, beats: [['up', 2.2]] },
  { odds: 1, beats: [['up', 0.7], ['back', 1.6], ['up', 0.4]] },
  { odds: 1, beats: [['foot', 1.5], ['sit', 0.6], ['low', 1.6]] },
];
const HERON_FUSS: Act<PoseOf<'heron'>> = { odds: 0, beats: [['wings', 0.3], ['up', 0.25], ['wings', 0.3], ['up', 1.8]] };

const HABITS: { [K in PercherKind]: Habit<PoseOf<K>> } = {
  hen_perch: {
    still: [1.6, 5], roam: 1, voice: 'cluck',
    acts: [
      { odds: 4, beats: [['back', 1.1]] },
      { odds: 4, beats: [['front', 0.9]] },
      { odds: 2, beats: [['front', 0.5], ['back', 0.8]] },
      { odds: 2, turns: true, beats: [['shift', 0.14, 0.5], ['sit', 0.16], ['shift', 0.14, 0.5]] },
    ],
    near: { at: 26, again: [3, 6], faces: true, act: { odds: 0, times: [3, 5], beats: [['flap1', 0.08], ['flap2', 0.08]] } },
    fuss: { odds: 0, times: [5, 7], beats: [['flap1', 0.07], ['flap2', 0.07]] },
  },
  seal: {
    still: [3, 8], fixed: true,
    acts: [
      { odds: 5, beats: [['blink', 0.16]] },
      { odds: 2, beats: [['blink', 0.14], ['sit', 0.2], ['blink', 0.14]] },
      { odds: 3, beats: [['up', 1.9]] },
      { odds: 2, beats: [['front', 1.8]] },
      { odds: 2, beats: [['tail', 0.18], ['sit', 0.16], ['tail', 0.18]] },
      { odds: 1, times: [3, 5], beats: [['scratch1', 0.14], ['scratch2', 0.14]] },
    ],
    near: { at: 52, again: [9, 18], act: { odds: 0, beats: [['front', 1.4], ['sit', 0.3], ['blink', 0.15]] } },
    fuss: { odds: 0, beats: [['up', 0.8], ['front', 1]] },
  },
  seal_pup: {
    still: [3.5, 9], fixed: true,
    acts: [
      { odds: 4, beats: [['blink', 0.18]] },
      { odds: 3, times: [2, 3], beats: [['wave1', 0.22], ['wave2', 0.22]] },
      { odds: 2, beats: [['front', 1.6]] },
      { odds: 2, beats: [['curl', 1.4]] },
      { odds: 2, times: [1, 2], beats: [['tail', 0.2], ['sit', 0.18]] },
    ],
    near: { at: 52, again: [10, 20], act: { odds: 0, beats: [['front', 1.2], ['wave1', 0.22], ['wave2', 0.22], ['wave1', 0.22], ['wave2', 0.22]] } },
    fuss: { odds: 0, beats: [['curl', 0.5], ['front', 1]] },
  },
  heron: { ...HERON, still: [6, 14], acts: HERON_ACTS, near: { at: 24, again: [9, 16], act: { odds: 0, beats: [['up', 1.2], ['sit', 0.6], ['low', 1.6]] } }, fuss: HERON_FUSS },
  heron_fisher: {
    // (The bank is to his left: he fishes to the right.)
    ...HERON, turned: true, still: [6, 13],
    acts: [
      ...HERON_ACTS,
      { odds: 3, beats: [['low', 1.4], ['stab', 0.2], ['low', 0.3], ['up', 0.6]], splash: { at: 1, x: 7, y: 0 } },
      { odds: 2, beats: [['low', 1.7], ['stab', 0.22], ['gulp', 0.7], ['up', 0.9]], splash: { at: 1, x: 7, y: 0 } },
    ],
    near: { at: 34, again: [10, 18], act: { odds: 0, beats: [['up', 1.6]] } }, fuss: HERON_FUSS,
  },
  gull: {
    still: [1.8, 6], roam: 12, shy: 30, voice: 'mew',
    acts: [
      { odds: 3, beats: [['back', 1.4]] },
      { odds: 2, beats: [['front', 1]] },
      { odds: 3, times: [1, 2], beats: [['peck', 0.16], ['sit', 0.28], ['peck', 0.16]] },
      { odds: 4, turns: true, beats: [['step1', 0.13, 1.5], ['sit', 0.09, 1], ['step2', 0.13, 1.5], ['sit', 0.09, 1]], times: [1, 2] },
    ],
    near: { at: 46, again: [4, 8], act: { odds: 0, beats: [['front', 0.8]] } },
    fuss: { odds: 0, beats: [['fly1', 0.1], ['fly2', 0.1]] },
  },
  gull_post: {
    still: [2.5, 8], voice: 'mew',
    acts: [
      { odds: 4, beats: [['back', 1.7]] },
      { odds: 3, beats: [['front', 1.2]] },
      { odds: 2, times: [2, 4], beats: [['preen', 0.2], ['back', 0.24]] },
      { odds: 1, beats: [['cry', 0.8]] },
    ],
    near: { at: 20, again: [4, 8], faces: true, act: { odds: 0, times: [2, 3], beats: [['wings1', 0.12], ['wings2', 0.12]] } },
    fuss: { odds: 0, times: [3, 5], beats: [['wings1', 0.09], ['wings2', 0.09]] },
  },
};

const KINDS = new Set<string>(PERCHER_KINDS);
export const perches = (a: Actor): boolean => a.type === 'critter' && KINDS.has(String(a.props.kind));
const habitOf = (a: Actor): Habit => HABITS[String(a.props.kind) as PercherKind] as Habit;
const poseOf = (a: Actor, name: string): number => (PERCHER_POSES[String(a.props.kind) as PercherKind] as readonly string[]).indexOf(name);

interface Life { act: Act<string> | null; beat: number; left: number; t: number; again: number; dice: number; /** How often each act has been passed over since it was last done. */ waited: number[] }
const LIVES = new WeakMap<Actor, Life>();
function lifeOf(a: Actor): Life {
  let l = LIVES.get(a);
  if (!l) LIVES.set(a, (l = { act: null, beat: 0, left: 0, t: 0, again: 0, waited: [], dice: (Math.imul(a.homeX + 47, 7919) + Math.imul(a.homeY + 23, 104729)) | 0 }));
  return l;
}
function roll(l: Life, from = 0, to = 1): number {
  l.dice = (Math.imul(l.dice, 1664525) + 1013904223) | 0;
  return from + ((l.dice >>> 8) / 16777216) * (to - from);
}

/** Its feet are at the bottom of its cell. */
export function initPercher(a: Actor): void {
  a.solid = false;
  restPercher(a);
}
/** Out of the picture: next time it sits on its place again. */
export function restPercher(a: Actor): void {
  const l = lifeOf(a);
  a.facing = habitOf(a).turned ? 'left' : 'right';
  a.frame = 0;
  l.again = 0.6;
  sit(a, l);
}
function sit(a: Actor, l: Life): void {
  const [least, most] = habitOf(a).still;
  l.act = null;
  l.t = roll(l, least, most);
}
function begin(a: Actor, l: Life, act: Act<string>): void {
  l.act = act;
  l.beat = 0;
  l.left = act.times ? Math.floor(roll(l, act.times[0], act.times[1] + 1)) : 1;
  l.t = act.beats[0]![1];
  if (act.turns) {
    // Rather back to its place than further away from it.
    const off = a.x - a.homeX;
    a.facing = roll(l) < 0.5 + off / (4 * (habitOf(a).roam ?? 1)) ? 'left' : 'right';
  }
}

function forth(a: Actor, g: Game, by: number): void {
  const x = a.x + (a.facing === 'left' ? -by : by);
  if (Math.abs(x - a.homeX) > (habitOf(a).roam ?? 0)) return;
  const [cx, cy] = [Math.floor((x + a.w / 2 + (a.facing === 'left' ? -4 : 4)) / TILE), Math.floor((a.y + a.h - 2) / TILE)];
  if (g.terrain(cx, cy) === TERRAIN.floor) a.x = x;
}

/** The next picture of what it is doing; when that is over it sits for a while. */
function play(a: Actor, g: Game, l: Life, dt: number): void {
  l.t -= dt;
  const act = l.act;
  if (act) {
    const now = act.beats[l.beat]!;
    if (now[2]) forth(a, g, (now[2] * dt) / now[1]);
    if (l.t <= 0) {
      l.beat++;
      if (l.beat >= act.beats.length && --l.left > 0) l.beat = 0;
      const then = act.beats[l.beat];
      if (then) {
        l.t += then[1];
        if (act.splash?.at === l.beat) for (let i = 0; i < 4; i++) g.pop(a.x + a.w / 2 + act.splash.x, a.y + a.h - 2 + act.splash.y, 'splash', i % 2 ? '#ffffff' : '#a9d6e8');
      } else sit(a, l);
    }
  } else if (l.t <= 0) {
    const acts = habitOf(a).acts;
    // (What it has not done for long comes sooner, and nothing twice running.)
    const odds = acts.map((o, i) => o.odds * (l.waited[i] ?? 1));
    let r = roll(l, 0, odds.reduce((n, o) => n + o, 0));
    const pick = Math.max(0, odds.findIndex((o) => (r -= o) < 0));
    l.waited = acts.map((_, i) => (i === pick ? 0 : (l.waited[i] ?? 1) + 1));
    begin(a, l, acts[pick]!);
  }
  a.frame = poseOf(a, l.act ? l.act.beats[l.beat]![0] : 'sit');
}

const say = (a: Actor, g: Game): void => { const v = habitOf(a).voice; if (v && !g.sfx.includes(v)) g.sfx.push(v); };
function flyOff(a: Actor, g: Game, from: number): void {
  a.d.away = true;
  a.d.left = from > a.x + a.w / 2;
  a.facing = a.d.left ? 'left' : 'right';
  a.layer = 'over';
  say(a, g);
}

/** In the air, until it is out of the picture. */
export function flies(a: Actor, dt: number): void {
  const t = Number(a.d.air ?? 0) + dt;
  a.d.air = t;
  a.d.high = Number(a.d.high ?? 0) + 44 * dt;
  a.x += (a.d.left === true ? -1 : 1) * 64 * dt;
  a.frame = poseOf(a, Math.floor(t * 9) % 2 ? 'fly2' : 'fly1');
}

export function updatePercher(a: Actor, g: Game, dt: number): void {
  if (a.d.away === true) return flies(a, dt);
  const h = habitOf(a);
  const l = lifeOf(a);
  const [cx, cy] = [a.x + a.w / 2, a.y + a.h - 6];
  const [px, py] = [g.p.x + PLAYER.hitboxW / 2, g.p.y + PLAYER.hitboxH / 2];
  const d = Math.hypot(px - cx, py - cy);
  l.again -= dt;
  if (h.shy !== undefined && d < h.shy && (g.p.moving || d < 14)) return flyOff(a, g, px);
  if (d < h.near.at && l.again <= 0) {
    l.again = roll(l, h.near.again[0], h.near.again[1]);
    begin(a, l, h.near.act);
    if (h.near.faces && !h.fixed) a.facing = px < cx ? 'left' : 'right';
    if (h.near.at < 30 && roll(l) < 0.5) say(a, g);
  }
  play(a, g, l, dt);
}

/** People are talking, a scene is on: it goes on with its day and minds nobody. */
export function idlePercher(a: Actor, g: Game, dt: number): void {
  if (a.d.away === true) flies(a, dt);
  else play(a, g, lifeOf(a), dt);
}

/** Touched, or barked at. */
export function startlePercher(a: Actor, g: Game): void {
  if (a.d.away === true) return;
  if (habitOf(a).shy !== undefined) return flyOff(a, g, g.p.x + PLAYER.hitboxW / 2);
  const l = lifeOf(a);
  l.again = 4;
  if (l.act !== habitOf(a).fuss) { begin(a, l, habitOf(a).fuss); say(a, g); }
}
