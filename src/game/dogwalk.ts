// The dog's legs: one way of moving for everything he does (following,
// running ahead, coming to heel, pointing, making room, walking to a mark in
// a scene). He has a speed that rises and falls, a heading that swings round,
// a gait, and a path round walls, solid things and people. He sets off and
// stops for good reasons only, and turns his head only when he means it.
//
// Every frame: any number of thoughts, then exactly one of go() or rest(),
// then endStep(). The minds are in dog.ts; the frames he is drawn with in
// src/platform/art/dog.ts.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import { inBounds, TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import type { Game } from './game';
import type { Actor } from './types';

/** His body where it touches the ground. */
export const DOG_W = 12;
export const DOG_H = 8;

export interface Spot { x: number; y: number }

export interface Legs {
  x: number;
  y: number;
  facing: Facing;
  /** On his way (as opposed to standing). It changes at most twice a second. */
  moving: boolean;
  /** Running, not trotting. */
  run: boolean;
  /** Pixels a second right now, and which way (a unit vector). */
  speed: number;
  hx: number;
  hy: number;
  /** Pixels covered since he set off: the frames of his gait go by this, so his feet never slide. */
  stride: number;
  /** Seconds since he last set off, stopped, and turned. */
  sinceGo: number;
  sinceStop: number;
  sinceTurn: number;
  /** How long his heading has asked for another facing. */
  swing: number;
  /** A turn asked for just after another one: it waits its moment. */
  look: Facing | null;
  /** Corners still to pass, the place itself last. `cut`: there is no way there, this is as near as he gets. */
  path: Spot[];
  cut: boolean;
  /** The path crosses water. */
  wade: boolean;
  /** The only way there is past the hero, so past the hero he goes. */
  thru: boolean;
  /** He has set off again soon after he stopped. */
  again: boolean;
  /** Seconds until he may look for another path, and how long something has been in his way. */
  think: number;
  stuck: number;
  /** The picture he shows and for how long: none is so short that it only flickers (dogPicture in dog.ts). */
  pic: string;
  picT: number;
  /** Over a ledge or a gap in one leap. */
  leap: { x0: number; y0: number; x1: number; y1: number; t: number; time: number } | null;
  /** Where he is drawn (whole pixels), see endStep(). */
  px: number;
  py: number;
}

export const newLegs = (): Legs => ({
  x: 0, y: 0, facing: 'down', moving: false, run: false, speed: 0, hx: 0, hy: 1, stride: 0, sinceGo: 9, sinceStop: 9, sinceTurn: 9, swing: 0,
  look: null, path: [], cut: false, wade: false, thru: false, again: false, think: 0, stuck: 0, pic: 'wag', picT: 9, leap: null, px: 0, py: 0,
});

export const GAIT = {
  /** Pixels a second, per second. */
  speedUp: 380,
  slowDown: 460,
  /** He breaks into a run above, and falls back to a trot below. */
  run: 92,
  trot: 78,
  /** Seconds between two turns, and how long a new heading has to last before he turns to it. */
  turn: 0.17,
  swing: 0.08,
  /** Between two starts, and between a stop and the next start (less when there is a long way to go). */
  goAgain: 1.02,
  rest: 0.86,
  hurry: 0.6,
  /** ... or this much, when he is being left behind. */
  soon: 0.4,
  /** No picture of him is shorter than this. */
  picture: 0.1,
  swim: 58,
} as const;

/** Which way (dx, dy) points; a diagonal keeps `now` if that is one of its two ways. */
export function toward(dx: number, dy: number, now?: Facing): Facing {
  const h: Facing = dx < 0 ? 'left' : 'right';
  const v: Facing = dy < 0 ? 'up' : 'down';
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (now === h && ax * 1.4 >= ay && ax > 0) return h;
  if (now === v && ay * 1.4 >= ax && ay > 0) return v;
  return ax >= ay ? h : v;
}

/** Look that way as soon as his last turn is over. */
export function turnTo(d: Legs, f: Facing): void {
  if (f === d.facing) d.look = null;
  else if (d.sinceTurn >= GAIT.turn) {
    d.facing = f;
    d.sinceTurn = 0;
    d.look = null;
  } else d.look = f;
}

/** Put him down somewhere: out of sight, behind a fade, or at the start of a scene. */
export function setDown(d: Legs, x: number, y: number, facing?: Facing): void {
  Object.assign(d, newLegs(), { x, y, facing: facing ?? d.facing, px: Math.round(x), py: Math.round(y) });
}

// ------------------------------------------------------------- the ground
/** The solid things about him, gathered once a frame. */
let seen: { g: Game | null; time: number; list: Actor[] } = { g: null, time: -1, list: [] };
const REACH = 15 * TILE;
function solids(g: Game, d: Spot): Actor[] {
  if (seen.g !== g || seen.time !== g.time) {
    seen = { g, time: g.time, list: g.actors.filter((a) => a.solid && !a.off && !a.dead && !a.remove && a.x + a.w > d.x - REACH && a.x < d.x + REACH && a.y + a.h > d.y - REACH && a.y < d.y + REACH) };
  }
  return seen.list;
}

/** The solid things that are in his way: not the one who has just walked into him, or he could never step out of him. */
const around = (g: Game, d: Spot): Actor[] => solids(g, d).filter((a) => !(d.x < a.x + a.w && d.x + DOG_W > a.x && d.y < a.y + a.h && d.y + DOG_H > a.y));

/** May he set foot here? He swims if he must; walls, drops, lava and strong currents are out of the question. */
const passable = (kind: number, wade: boolean): boolean => kind === TERRAIN.floor || kind === TERRAIN.shallow || kind === TERRAIN.ice || kind === TERRAIN.poison || (wade && kind === TERRAIN.deep);

/** Something he goes no nearer to than two tiles: the middle of an open gateway, in map pixels. Set by dog.ts for one frame at a time. */
let hot: Spot | null = null;
/** (A hair under two tiles, so that a tile two away will do.) */
const HOT = 2 * TILE - 1;
export function keepOff(at: Spot | null): void {
  hot = at;
}
/** Is he nearer to it than he likes? */
export const tooNear = (s: Spot, at: Spot): boolean => Math.hypot(s.x + DOG_W / 2 - at.x, s.y + DOG_H / 2 - at.y) < HOT;

const NOBODY: Actor[] = [];
function freeAmong(g: Game, x: number, y: number, wade: boolean, list: Actor[]): boolean {
  if (hot && tooNear({ x, y }, hot)) return false;
  const x1 = Math.floor((x + DOG_W - 0.001) / TILE);
  const y1 = Math.floor((y + DOG_H - 0.001) / TILE);
  for (let ty = Math.floor(y / TILE); ty <= y1; ty++) for (let tx = Math.floor(x / TILE); tx <= x1; tx++) if (!passable(g.terrain(tx, ty), wade)) return false;
  for (const a of list) if (x < a.x + a.w && x + DOG_W > a.x && y < a.y + a.h && y + DOG_H > a.y) return false;
  return true;
}
/** Is there room for him with his body's corner at (x, y)? */
export const dogFits = (g: Game, x: number, y: number, wade = false): boolean => freeAmong(g, x, y, wade, solids(g, { x, y }));

/** Nothing in the way along a straight line? */
function clear(g: Game, a: Spot, b: Spot, wade: boolean, list: Actor[]): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.ceil(len / 3);
  for (let i = 1; i <= n; i++) if (!freeAmong(g, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, wade, list)) return false;
  return true;
}

/** Is any of him in deep water? Then he may swim on. */
const paddling = (g: Game, d: Spot): boolean => !freeAmong(g, d.x, d.y, false, NOBODY) && freeAmong(g, d.x, d.y, true, NOBODY);

const centre = (tx: number, ty: number): Spot => ({ x: tx * TILE + (TILE - DOG_W) / 2, y: ty * TILE + (TILE - DOG_H) / 2 });
const tileOf = (s: Spot): [number, number] => [Math.floor((s.x + DOG_W / 2) / TILE), Math.floor((s.y + DOG_H / 2) / TILE)];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/**
 * Tiles in the order he would reach them from `from`, nearest first, each with the one before it.
 * Swimming counts as a long way round. Stops where `done` says so.
 */
function flood(g: Game, from: Spot, list: Actor[], reach: number, done: (tx: number, ty: number, wet: boolean) => boolean): { at: number; back: Map<number, number>; w: number; wet: Set<number> } {
  const w = g.map.width;
  const back = new Map<number, number>();
  const wet = new Set<number>();
  const cost = new Map<number, number>();
  const rings: number[][] = [];
  const add = (i: number, c: number, prev: number, inWater: boolean): void => {
    if (c > reach || (cost.get(i) ?? Infinity) <= c) return;
    cost.set(i, c);
    back.set(i, prev);
    if (inWater) wet.add(i);
    (rings[c] ??= []).push(i);
  };
  const [sx, sy] = tileOf(from);
  // From where he stands to the middle of his tile, or of one beside it.
  for (const [ox, oy] of [[0, 0], ...SIDES]) {
    const c = centre(sx + ox!, sy + oy!);
    if (inBounds(g.map, sx + ox!, sy + oy!) && clear(g, from, c, true, list)) add((sy + oy!) * w + sx + ox!, ox === 0 && oy === 0 ? 0 : 1, -1, g.terrain(sx + ox!, sy + oy!) === TERRAIN.deep);
  }
  for (let c = 0; c < rings.length; c++) {
    for (const i of rings[c] ?? []) {
      if (cost.get(i) !== c) continue;
      const tx = i % w;
      const ty = (i - tx) / w;
      if (done(tx, ty, wet.has(i))) return { at: i, back, w, wet };
      for (const [dx, dy] of SIDES) {
        const nx = tx + dx;
        const ny = ty + dy;
        const n = ny * w + nx;
        if (!inBounds(g.map, nx, ny) || cost.has(n) && cost.get(n)! <= c + 1) continue;
        const deep = g.terrain(nx, ny) === TERRAIN.deep;
        const to = centre(nx, ny);
        if (!freeAmong(g, to.x, to.y, deep, list) || !freeAmong(g, to.x - dx * 8, to.y - dy * 8, true, list)) continue;
        add(n, c + (deep ? 5 : 1), i, deep);
      }
    }
  }
  return { at: -1, back, w, wet };
}

/** Find the way to a place, or to the nearest spot he can get to. */
function findWay(g: Game, d: Legs, to: Spot, list: Actor[]): void {
  const [gx, gy] = tileOf(to);
  let best = -1;
  let near = Infinity;
  const f = flood(g, d, list, 48, (tx, ty) => {
    const off = Math.hypot(tx - gx, ty - gy);
    if (off < near) {
      near = off;
      best = ty * g.map.width + tx;
    }
    return off === 0;
  });
  d.path = [];
  d.wade = false;
  for (let i = best; i >= 0; i = f.back.get(i) ?? -1) {
    d.path.unshift(centre(i % f.w, Math.floor(i / f.w)));
    if (f.wet.has(i)) d.wade = true;
  }
  const last = d.path[d.path.length - 1];
  const whole = f.at >= 0 && last !== undefined && clear(g, last, to, d.wade, list);
  // (Close enough: the thing he goes to stands on that very spot.)
  d.cut = !whole && Math.hypot((last?.x ?? d.x) - to.x, (last?.y ?? d.y) - to.y) > 14;
  if (whole) d.path.push({ x: to.x, y: to.y });
  // (Not to the middle of the last tile and back again.)
  const n = d.path.length;
  if (whole && n > 2 && clear(g, d.path[n - 3]!, to, d.wade, list)) d.path.splice(n - 2, 1);
  // (Nor back to the middle of the first one, when a step to the side will do.)
  const [a, b] = d.path;
  if (!a || !b) return;
  for (const s of [{ x: a.x, y: d.y }, { x: d.x, y: a.y }]) {
    if (Math.hypot(b.x - s.x, b.y - s.y) >= Math.hypot(b.x - a.x, b.y - a.y) || !clear(g, d, s, d.wade, list) || !clear(g, s, b, d.wade, list)) continue;
    d.path[0] = s;
    return;
  }
}

/** The nearest place out of the picture from which he can come running to `hero`, or null. */
export function outOfSight(g: Game, hero: Spot): Spot | null {
  const list = solids(g, hero);
  let at: Spot | null = null;
  flood(g, hero, list, 14, (tx, ty, wet) => {
    const c = centre(tx, ty);
    if (wet || inPicture(g, c, 6)) return false;
    at = c;
    return true;
  });
  return at;
}

/** The nearest dry place, going from `from`, that is good enough for `good`; null when there is none about. */
export function placeFrom(g: Game, from: Spot, good: (s: Spot, tx: number, ty: number) => boolean, reach = 14): Spot | null {
  const was = hot;
  hot = null;
  let at: Spot | null = null;
  flood(g, from, solids(g, from), reach, (tx, ty, wet) => {
    const c = centre(tx, ty);
    if (wet || !good(c, tx, ty)) return false;
    at = c;
    return true;
  });
  hot = was;
  return at;
}
/** The middles of the tiles he goes over on the way from `from` to the first one that `done` picks, that one included. */
export function wayTo(g: Game, from: Spot, done: (tx: number, ty: number) => boolean, reach = 24): Spot[] {
  const f = flood(g, from, solids(g, from), reach, (tx, ty) => done(tx, ty));
  const out: Spot[] = [];
  for (let i = f.at; i >= 0; i = f.back.get(i) ?? -1) out.unshift(centre(i % f.w, Math.floor(i / f.w)));
  return out;
}

/** Is any of him (with `rim` pixels around) in the picture? */
export const inPicture = (g: Game, s: Spot, rim = 0): boolean => s.x + DOG_W + 2 + rim > g.cam.x && s.x - 2 - rim < g.cam.x + VIEW_W && s.y + DOG_H + rim > g.cam.y && s.y - 8 - rim < g.cam.y + VIEW_H;

/** Is there any way for him to a place? (He goes and looks, in his head.) */
export function canReach(g: Game, d: Legs, to: Spot): boolean {
  const probe = { ...d, path: [] };
  findWay(g, probe, to, around(g, d));
  return !probe.cut;
}

/** The nearest spot to (x, y) that he fits in, for putting him down. */
export function nearestFit(g: Game, x: number, y: number): Spot {
  if (dogFits(g, x, y, true)) return { x, y };
  const [tx, ty] = tileOf({ x, y });
  let best: Spot = { x, y };
  let near = Infinity;
  for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
    const c = centre(tx + ox, ty + oy);
    const off = Math.hypot(c.x - x, c.y - y);
    if (off < near && dogFits(g, c.x, c.y)) {
      near = off;
      best = c;
    }
  }
  return best;
}

// --------------------------------------------------------------- walking
function setOff(d: Legs, tx: number, ty: number): void {
  d.moving = true;
  d.again = d.sinceStop < GAIT.rest;
  d.sinceGo = 0;
  d.run = false;
  d.stride = 0;
  d.speed = 0;
  d.hx = tx;
  d.hy = ty;
  d.swing = 0;
  turnTo(d, toward(tx, ty, d.facing));
}

function halt(d: Legs): void {
  if (d.moving) d.sinceStop = 0;
  d.moving = false;
  d.run = false;
  d.speed = 0;
  d.stuck = 0;
  d.thru = false;
}

/** Has he stood, and gone, long enough to set off once more? */
export const mayGo = (d: Legs, far = false, soon = false): boolean => d.moving || (d.sinceGo >= GAIT.goAgain && d.sinceStop >= (soon ? GAIT.soon : far ? GAIT.hurry : GAIT.rest));

/** The room the hero takes up: he goes round it, unless he is in it already. */
function heroBox(g: Game, d: Spot): Actor[] {
  const b = { x: g.p.x - 1, y: g.p.y - 5, w: 12, h: 13 };
  return d.x < b.x + b.w && d.x + DOG_W > b.x && d.y < b.y + b.h && d.y + DOG_H > b.y ? NOBODY : [b as Actor];
}

/** One step along his heading. What is in the way he slides along. */
function stride(g: Game, d: Legs, dt: number, list: Actor[]): void {
  const len = d.speed * dt;
  if (len <= 0) return;
  const wade = d.wade || paddling(g, d);
  const x0 = d.x;
  const y0 = d.y;
  // (Put down badly, he may walk out again.)
  const wall = !freeAmong(g, d.x, d.y, true, NOBODY);
  if (wall || freeAmong(g, d.x + d.hx * len, d.y, wade, list)) d.x += d.hx * len;
  if (wall || freeAmong(g, d.x, d.y + d.hy * len, wade, list)) d.y += d.hy * len;
  const came = Math.hypot(d.x - x0, d.y - y0);
  d.stride += came;
  d.stuck = came < len * 0.4 ? d.stuck + dt : Math.max(0, d.stuck - dt * 2);
}

export interface Pace {
  /** Pixels a second at most. */
  speed: number;
  /** Walk through people (a scene has the last word). */
  through?: boolean;
  /** Go round the hero, not through him, if there is any way round. */
  round?: boolean;
  /** He is being left behind: he may set off again soon after a stop. */
  soon?: boolean;
}

/**
 * One frame on the way to a place. True once he stands there (or as near as he can get: see `cut`).
 */
export function go(g: Game, d: Legs, to: Spot, pace: Pace, dt: number): boolean {
  if (stepLeap(d, dt)) return false;
  const all = pace.through ? NOBODY : around(g, d);
  const list = pace.round && !d.thru ? [...all, ...heroBox(g, d)] : all;
  const off = Math.hypot(to.x - d.x, to.y - d.y);
  if (off < 0.6) {
    d.x = to.x;
    d.y = to.y;
    halt(d);
    return true;
  }
  // (For two pixels nobody gets up.)
  if (!d.moving && !pace.through && off < 3) return true;
  if (!d.moving && !pace.through && d.picT < GAIT.picture) return false;
  if (!d.moving && !mayGo(d, off > 40, pace.soon)) return false;
  // The way there: straight, or round what is in between.
  const inWater = g.terrainAtPx(d.x + DOG_W / 2, d.y + DOG_H / 2) === TERRAIN.deep;
  const wade = inWater || paddling(g, d);
  const end = d.path[d.path.length - 1];
  if (d.stuck < 0.3 && clear(g, d, to, wade, list)) {
    d.path = [{ x: to.x, y: to.y }];
    d.cut = false;
    d.wade = wade;
  } else if (d.think <= 0 && (d.stuck >= 0.3 || !end || Math.hypot(end.x - to.x, end.y - to.y) > 6 || !clear(g, d, d.path[0]!, true, list))) {
    findWay(g, d, to, list);
    if (d.cut && list !== all) {
      d.thru = true;
      findWay(g, d, to, all);
    }
    d.think = 0.3;
    d.stuck = 0;
  }
  while (d.path.length > 1 && (Math.hypot(d.path[0]!.x - d.x, d.path[0]!.y - d.y) < 1.5 || (d.stuck <= 0 && clear(g, d, d.path[1]!, d.wade, list)))) d.path.shift();
  const [mx, my] = tileOf(d);
  if (!passable(g.terrain(mx, my), true)) d.path = [nearestFit(g, d.x, d.y)];
  const aim = d.path[0];
  if (!aim) {
    rest(g, d, dt);
    return !d.moving;
  }
  let left = 0;
  for (let i = 0, at: Spot = d; i < d.path.length; at = d.path[i++]!) left += Math.hypot(d.path[i]!.x - at.x, d.path[i]!.y - at.y);
  const ax = aim.x - d.x;
  const ay = aim.y - d.y;
  const alen = Math.hypot(ax, ay);
  if (left < 0.6) {
    halt(d);
    return true;
  }
  const tx = ax / alen;
  const ty = ay / alen;
  if (!d.moving) setOff(d, tx, ty);
  // Round the bend: his heading swings over, and he slows for it. To go back he has to stop first.
  let want: number = inWater ? Math.min(pace.speed, GAIT.swim) : pace.speed;
  const dot = d.hx * tx + d.hy * ty;
  if (d.speed < 14 || alen < 2) {
    d.hx = tx;
    d.hy = ty;
  } else if (dot < -0.25) want = 0;
  else {
    const k = 0.3;
    const nx = d.hx + (tx - d.hx) * k;
    const ny = d.hy + (ty - d.hy) * k;
    const n = Math.hypot(nx, ny) || 1;
    d.hx = nx / n;
    d.hy = ny / n;
    want *= Math.max(0.5, dot);
  }
  want = Math.min(want, Math.max(16, Math.sqrt(2 * GAIT.slowDown * 0.75 * left)));
  // (He takes his time over a short way: he is not there again before he has properly set off.)
  const rush = (d.again ? 0.66 : 0.13) - d.sinceGo;
  if (rush > 0 && !pace.through) want = Math.min(want, Math.max(6, left / rush));
  d.speed += Math.max(-GAIT.slowDown * dt, Math.min(GAIT.speedUp * dt, want - d.speed));
  // (Never past the last corner in one step.)
  if (d.speed * dt > left) d.speed = left / dt;
  // (Brushing past the hero is no reason to stumble.)
  stride(g, d, dt, all);
  heading(d, dt);
  return false;
}

/** Let him come to a stand, and stay there. */
export function rest(g: Game, d: Legs, dt: number): void {
  if (stepLeap(d, dt) || !d.moving) return;
  // (Up again soon after a stop, he walks a few steps at least.)
  d.speed = Math.max(d.sinceGo < (d.again ? 0.62 : GAIT.picture) ? 20 : 0, d.speed - GAIT.slowDown * dt);
  if (d.speed < 8) {
    halt(d);
    d.path = [];
    return;
  }
  stride(g, d, dt, around(g, d));
}

/** He turns with his heading, once it has clearly and lastingly changed. */
function heading(d: Legs, dt: number): void {
  const f = toward(d.hx, d.hy, d.facing);
  d.swing = f === d.facing ? 0 : d.swing + dt;
  if (d.swing >= GAIT.swing && d.sinceTurn >= GAIT.turn) {
    turnTo(d, f);
    d.swing = 0;
  }
}

/** Over a ledge or a gap. */
export function leapTo(d: Legs, x1: number, y1: number): void {
  if (!d.moving) d.sinceGo = 0;
  d.moving = true;
  d.leap = { x0: d.x, y0: d.y, x1, y1, t: 0, time: Math.max(0.3, Math.hypot(x1 - d.x, y1 - d.y) / 150) };
  d.path = [];
  turnTo(d, toward(x1 - d.x, y1 - d.y, d.facing));
}

function stepLeap(d: Legs, dt: number): boolean {
  const l = d.leap;
  if (!l) return false;
  l.t = Math.min(1, l.t + dt / l.time);
  d.x = l.x0 + (l.x1 - l.x0) * l.t;
  d.y = l.y0 + (l.y1 - l.y0) * l.t;
  if (l.t >= 1) {
    d.leap = null;
    d.speed = 36;
  }
  return true;
}
/** How high he is off the ground, for the picture. */
export const leapHeight = (d: Legs): number => (d.leap ? Math.round(Math.sin(d.leap.t * Math.PI) * 9) : 0);

/** Does the picture follow the hero along this axis just now (a place larger than the picture)? */
function scrolls(size: number, at: number, view: number): boolean {
  return size > view && at > view / 2 && at < size - view / 2;
}

/**
 * The end of a frame: clocks, a turn that was waiting, and the whole pixel he is drawn on.
 * That pixel changes only when he has clearly left it, so rounding never makes him tremble. Where
 * the picture moves with the hero he is placed by his distance to him, so the two never shake
 * against each other either.
 */
export function endStep(g: Game, d: Legs, dt: number): void {
  d.sinceGo += dt;
  d.sinceTurn += dt;
  d.think = Math.max(0, d.think - dt);
  if (!d.moving) d.sinceStop += dt;
  d.run = d.moving && (d.run ? d.speed > GAIT.trot : d.speed > GAIT.run);
  if (d.look && !d.moving && d.sinceTurn >= GAIT.turn) turnTo(d, d.look);
  if (d.moving) d.look = null;
  const r = g.room ?? { x: 0, y: 0, w: g.map.width * TILE, h: g.map.height * TILE };
  const hero = { x: Math.round(g.p.x), y: Math.round(g.p.y) };
  const wx = scrolls(r.w, g.p.x + 5 - r.x, VIEW_W) && d.moving ? hero.x - g.p.x : 0;
  const wy = scrolls(r.h, g.p.y - r.y, VIEW_H) && d.moving ? hero.y - g.p.y : 0;
  const ex = d.x + wx - d.px;
  const ey = d.y + wy - d.py;
  const far = (e: number): boolean => Math.abs(e) > (d.moving ? 0.9 : 1.4);
  if (Math.abs(ex) > 3 || Math.abs(ey) > 3) {
    d.px = Math.round(d.x);
    d.py = Math.round(d.y);
    return;
  }
  // On a slant both steps fall together: no stairs.
  const both = d.moving && Math.abs(d.hx) > 0.5 && Math.abs(d.hy) > 0.5;
  const mx = far(ex) || (both && far(ey) && Math.abs(ex) > 0.55 && Math.sign(ex) === Math.sign(d.hx));
  const my = far(ey) || (both && far(ex) && Math.abs(ey) > 0.55 && Math.sign(ey) === Math.sign(d.hy));
  if (mx) d.px += Math.sign(ex) * Math.max(1, Math.round(Math.abs(ex)));
  if (my) d.py += Math.sign(ey) * Math.max(1, Math.round(Math.abs(ey)));
}
