// Animals on their own patch of ground (kinds in src/core/grazers.ts): they
// eat with their heads down, chew, look up, take a few steps, keep together,
// have a look at the hero and get out of his way. They are solid, but nobody is
// ever shut in by one: whoever walks at her makes her step aside, and where
// there is no room to do so she lets him through. The small ones (`light`: hens,
// ducks) are never solid at all: they run or swim off, between his legs if they
// have to.
//
// To add another animal: its kind in src/core/grazers.ts, its manner here (a
// line in MANNERS), its pictures in src/platform/art/flock.ts, and then
// ['critter', 'name', x, y, { kind }] in a region file. Nothing else.

import { PLAYER, TILE } from '../core/config';
import { GRAZER_DIRS, GRAZER_FRAMES, GRAZER_KINDS, GRAZER_POSES as POSE, type GrazerKind } from '../core/grazers';
import { getTileId, TERRAIN, type GameMap } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { DOG_H, DOG_W } from './dogwalk';
import type { Game } from './game';
import { FACE, overlap } from './geometry';
import { perches } from './perchers';
import type { Actor } from './types';

export interface Manner {
  /** Where its feet are. */
  on: 'land' | 'water';
  /** Too small to stop anybody. */
  light: boolean;
  /** The body on the ground, for walking into. */
  size: readonly [w: number, h: number];
  /** Pixels a second: from tuft to tuft, and out of the way. */
  pace: number;
  hurry: number;
  /** Ground covered from one picture of the walk to the next, at either speed. */
  stride: readonly [number, number];
  /** How far from where it was put it goes of its own accord. */
  range: number;
  /** Seconds with the head down. */
  eats: readonly [least: number, most: number];
  /** What it does when it has got somewhere: 1, eat at once; 0.5, as often as not. */
  hungry: number;
  /** Seconds of a rest, how many of its two pictures a second, and how often it rather stands and looks: 0 to 1. */
  rests: readonly [least: number, most: number];
  restsPerSecond: number;
  looks: number;
  /** Eating, picture by picture (0 down, 1 tearing or pecking), and how many of them a second. */
  bites: readonly (0 | 1)[];
  bitesPerSecond: number;
  /** Ground it finds something on; null: everywhere. */
  food: RegExp | null;
  /** Keeps near others of its kind. */
  flocks: boolean;
  /** Goes after this one when it has got too far ahead. */
  follows?: GrazerKind;
  /** The hero is noticed at this distance, and made way for at this one. */
  sees: number;
  shy: number;
  /** Its sound (src/platform/audio/songs.ts), and how often it says something when he comes by: 0 to 1. */
  voice: string;
  talks: number;
}

const HEN: Manner = {
  on: 'land', light: true, size: [8, 6], pace: 24, hurry: 62, stride: [2, 4], range: 14, eats: [0.7, 2.6], hungry: 0.7, rests: [0.7, 1.7], restsPerSecond: 6, looks: 0.6,
  bites: [0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0], bitesPerSecond: 8, food: null, flocks: false, sees: 36, shy: 22, voice: 'cluck', talks: 0.25,
};
const DUCK: Manner = {
  on: 'water', light: true, size: [12, 6], pace: 9, hurry: 27, stride: [2.6, 3.2], range: 20, eats: [1.6, 3], hungry: 0.3, rests: [2.4, 6], restsPerSecond: 1.3, looks: 0.25,
  bites: [0, 1, 0, 1, 1, 0], bitesPerSecond: 5, food: null, flocks: false, sees: 44, shy: 30, voice: 'quack', talks: 0.2,
};
export const MANNERS: Record<GrazerKind, Manner> = {
  ewe: {
    on: 'land', light: false, size: [12, 10], pace: 13, hurry: 44, stride: [2.5, 5], range: 34, eats: [3, 8], hungry: 1, rests: [1.8, 3.6], restsPerSecond: 3.5, looks: 0.2,
    bites: [0, 1, 0, 1, 0, 1, 0, 0, 0], bitesPerSecond: 4,
    food: /grass|plains|moss|highland|^thaw$/, flocks: true, sees: 40, shy: 19, voice: 'baa', talks: 0.3,
  },
  hen: HEN,
  hen_white: HEN,
  mallard: DUCK,
  // (She is never far behind him.)
  mallard_hen: { ...DUCK, pace: 11, follows: 'mallard' },
};

const KINDS = new Set<string>(GRAZER_KINDS);
export const grazes = (a: Actor): boolean => a.type === 'critter' && KINDS.has(String(a.props.kind));
const mannerOf = (a: Actor): Manner => MANNERS[String(a.props.kind) as GrazerKind];
/** Nobody notices walking into it, or stops to talk to it. */
export const isLight = (a: Actor): boolean => grazes(a) && mannerOf(a).light;
export const voiceOf = (a: Actor): string => mannerOf(a).voice;
/** She does not stand in his way (she has given up, or he is not on her screen): he walks through. */
export const givesWay = (a: Actor): boolean => a.d.soft === true;

interface Life {
  act: 'stand' | 'eat' | 'chew' | 'look' | 'walk' | 'flee';
  /** Seconds this has gone on, and how long it is meant to. */
  t: number;
  time: number;
  /** Where the feet are going, one leg of the way after the other. */
  way: { x: number; y: number }[];
  gone: number;
  /** How long the hero has been walking at her. */
  lean: number;
  /** Nobody has been in her for this long. */
  clear: number;
  /** Seconds until she takes notice of him, makes way early, or speaks again. */
  seen: number;
  wary: number;
  hush: number;
  /** A fright: she jumps first, and runs from here when she comes down. */
  bolt: { t: number; x: number; y: number } | null;
  /** Cornered: off she goes, whoever stands there. */
  wild: boolean;
  /** What takes up room on this screen, gathered whenever she sets off. */
  others: Actor[];
  dice: number;
}
const LIVES = new WeakMap<Actor, Life>();
function lifeOf(a: Actor): Life {
  let l = LIVES.get(a);
  if (!l) {
    l = { act: 'stand', t: 0, time: 0, way: [], gone: 0, lean: 0, clear: 0, seen: 0, wary: 0, hush: 0, bolt: null, wild: false, others: [], dice: (Math.imul(a.homeX + 31, 7919) + Math.imul(a.homeY + 17, 104729)) | 0 };
    LIVES.set(a, l);
  }
  return l;
}
/** Her own dice, so that the same game always plays the same way. */
function roll(l: Life, from = 0, to = 1): number {
  l.dice = (Math.imul(l.dice, 1664525) + 1013904223) | 0;
  return from + ((l.dice >>> 8) / 16777216) * (to - from);
}

export function initGrazer(a: Actor): void {
  const [w, h] = mannerOf(a).size;
  a.homeX += (a.w - w) / 2;
  a.homeY += a.h - h - 2;
  [a.x, a.y, a.w, a.h] = [a.homeX, a.homeY, w, h];
  a.facing = roll(lifeOf(a)) < 0.5 ? 'left' : 'right';
  soften(a);
}
/** While nobody is there to see her she is in nobody's way; she stands firm a moment after he has come, if he is not in her. */
function soften(a: Actor): void {
  a.d.soft = true;
  a.solid = false;
}

/** Out of the picture: next time she starts from her place again. */
export function restGrazer(a: Actor): void {
  const l = lifeOf(a);
  LIVES.set(a, { ...l, act: 'stand', t: 0, time: 0, way: [], lean: 0, seen: 0, wary: 0, clear: 0, bolt: null, wild: false, others: [] });
  soften(a);
}

// ------------------------------------------------------------------- ground
const mid = (a: { x: number; y: number; w: number; h: number }): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const hero = (g: Game): { x: number; y: number; w: number; h: number } => ({ x: g.p.x, y: g.p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH });
/** Ground for a body of this kind: a duck keeps to the water, everybody else out of it. */
const holds = (a: Actor, g: Game, tx: number, ty: number): boolean => (mannerOf(a).on === 'water' ? wet(g, tx, ty) : dry(g, tx, ty));
const wet = (g: Game, tx: number, ty: number): boolean => { const k = g.terrain(tx, ty); return k === TERRAIN.deep || k === TERRAIN.shallow; };
const dry = (g: Game, tx: number, ty: number): boolean => { const k = g.terrain(tx, ty); return k === TERRAIN.floor || k === TERRAIN.shallow; };

/** How much room she leaves of her own accord to whatever somebody may want to get at. */
const ROOM_FOR: Readonly<Record<string, number>> = { npc: 12, sign: 12, chest: 12, waystone: 12, rest: 12, transition: 14, door: 14, keepsake: 6, pickup: 6, dig: 6, spawn: 2, fishing: 6 };
interface Zone { x: number; y: number; w: number; h: number }
const KEPT = new WeakMap<GameMap, Map<string, Zone[]>>();
function keptFree(a: Actor, g: Game): Zone[] {
  let rooms = KEPT.get(g.map);
  if (!rooms) KEPT.set(g.map, (rooms = new Map()));
  const id = a.room ?? '';
  let list = rooms.get(id);
  if (!list) {
    const r = g.roomAt(a.homeX, a.homeY);
    list = g.map.entities.flatMap((e) => {
      const m = ROOM_FOR[e.type];
      const [x, y] = [e.x * TILE, e.y * TILE];
      if (m === undefined || (r && (x < r.x - TILE || y < r.y - TILE || x > r.x + r.w || y > r.y + r.h))) return [];
      return [{ x: x - m, y: y - m, w: e.w * TILE + m * 2, h: e.h * TILE + m * 2 }];
    });
    rooms.set(id, list);
  }
  return list;
}

/** Solid things, and small birds that sit there. */
const inWay = (o: Actor): boolean => o.solid || (o.type === 'critter' && o.props.kind === 'bird' && o.d.away !== true);
/** What a body keeps clear of. (The small ones also of each other, and of whoever sits there.) */
const blocks = (a: Actor, o: Actor): boolean => inWay(o) || (mannerOf(a).light && (grazes(o) || perches(o)));

/** Can her feet be here? What she is standing in already does not hold her. */
function fits(a: Actor, g: Game, l: Life, x: number, y: number): boolean {
  const [x1, y1] = [x + a.w - 0.01, y + a.h - 0.01];
  for (const [px, py] of [[x, y], [x1, y], [x, y1], [x1, y1]] as const) if (!holds(a, g, Math.floor(px / TILE), Math.floor(py / TILE))) return false;
  // (A swimmer's head as well: it would lie over the bank behind, or over a tree on it.)
  if (mannerOf(a).on === 'water' && !(holds(a, g, Math.floor(x / TILE), Math.floor((y - 8) / TILE)) && holds(a, g, Math.floor(x1 / TILE), Math.floor((y - 8) / TILE)))) return false;
  // (Where the next screen begins somebody may be just arriving.)
  const r = g.roomAt(a.homeX, a.homeY);
  if (r && (x < r.x + 14 || y < r.y + 14 || x1 > r.x + r.w - 14 || y1 > r.y + r.h - 14)) return false;
  const inside = (o: Zone, by: number): boolean => overlap(x - by, y - by, a.w + by * 2, a.h + by * 2, o.x, o.y, o.w, o.h) && !overlap(a.x - by, a.y - by, a.w + by * 2, a.h + by * 2, o.x, o.y, o.w, o.h);
  if (!l.wild && inside(hero(g), 1)) return false;
  if (!l.wild && g.dog && inside({ x: g.dog.x, y: g.dog.y, w: DOG_W, h: DOG_H }, 0)) return false;
  return !l.others.some((o) => blocks(a, o) && !o.off && !o.dead && !o.remove && inside(o, 1));
}
/** A way one tile wide: a stair, a gap, a lane. */
const narrow = (g: Game, tx: number, ty: number): boolean => dry(g, tx, ty) && ((!dry(g, tx - 1, ty) && !dry(g, tx + 1, ty)) || (!dry(g, tx, ty - 1) && !dry(g, tx, ty + 1)));
/** Nor does she go and stand where she would be in the way: in a narrow place or right before it, or at somebody's elbow. */
function welcome(a: Actor, g: Game, x: number, y: number): boolean {
  const [tx, ty] = [Math.floor((x + a.w / 2) / TILE), Math.floor((y + a.h / 2) / TILE)];
  if (!mannerOf(a).light && (narrow(g, tx, ty) || narrow(g, tx, ty - 1) || narrow(g, tx, ty + 1) || narrow(g, tx - 1, ty) || narrow(g, tx + 1, ty))) return false;
  return !keptFree(a, g).some((o) => overlap(x, y, a.w, a.h, o.x, o.y, o.w, o.h));
}
const gather = (a: Actor, g: Game): Actor[] => g.actors.filter((o) => o !== a && blocks(a, o) && !o.off && !o.dead && o.room === a.room);

const tasty = (a: Actor, g: Game, x = a.x, y = a.y): boolean => {
  const food = mannerOf(a).food;
  return food === null || food.test(getTileId(g.map, 'ground', Math.floor((x + a.w / 2) / TILE), Math.floor((y + a.h - 2) / TILE)) ?? '');
};

// ------------------------------------------------------------------- what she does
function begin(l: Life, act: Life['act'], time: number): void {
  l.act = act;
  l.t = 0;
  l.time = time;
  l.way = [];
}

/** A few steps to another tuft: first one way, then the other, never through anything. */
function wander(a: Actor, g: Game, l: Life): boolean {
  const m = mannerOf(a);
  l.others = gather(a, g);
  const mates = m.flocks ? l.others.filter((o) => o.props.kind === a.props.kind && Math.hypot(o.x - a.x, o.y - a.y) < 72) : [];
  const lead = leader(a, g);
  let best: { x: number; y: number }[] | null = null;
  let least = Infinity;
  // (Where she should not be, or finds nothing, she looks further round, and thinks of the place she came from.)
  const lost = !welcome(a, g, a.x, a.y) || !tasty(a, g);
  for (let i = 0; i < (lost ? 16 : 9); i++) {
    const w = roll(l, 0, Math.PI * 2);
    const len = roll(l, 7, lost ? 46 : 30);
    const [x, y] = lost && i === 0 ? [a.homeX, a.homeY] : [Math.round(a.x + Math.cos(w) * len), Math.round(a.y + Math.sin(w) * len * 0.8)];
    if (Math.hypot(x - a.x, y - a.y) < 4) continue;
    const from = Math.hypot(x - a.homeX, y - a.homeY);
    // (Whoever has been driven off comes back, step by step.)
    let cost = Math.max(0, from - m.range) * 4 + roll(l, 0, 14) + (tasty(a, g, x, y) ? 0 : 40);
    for (const o of mates) cost += Math.max(0, Math.hypot(o.x - x, o.y - y) - 26) * 0.3;
    if (lead) cost += Math.abs(Math.hypot(lead.x - x, lead.y - y) - 15) * 2;
    if (cost >= least) continue;
    // (Whoever swims goes straight there.)
    if (m.on === 'water') {
      if (!welcome(a, g, x, y) || !open(a, g, l, a, { x, y })) continue;
      least = cost;
      best = [{ x, y }];
      continue;
    }
    const corner = Math.abs(x - a.x) > Math.abs(y - a.y) ? { x, y: a.y } : { x: a.x, y };
    if (!welcome(a, g, x, y) || !open(a, g, l, a, corner) || !open(a, g, l, corner, { x, y })) continue;
    least = cost;
    best = [corner, { x, y }];
  }
  if (!best) return false;
  begin(l, 'walk', 6);
  l.way = best;
  return true;
}
const leader = (a: Actor, g: Game): Actor | null => { const k = mannerOf(a).follows; return k ? g.actors.find((o) => o.type === 'critter' && o.props.kind === k && !o.off && o.room === a.room) ?? null : null; };
function open(a: Actor, g: Game, l: Life, from: { x: number; y: number }, to: { x: number; y: number }): boolean {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4);
  for (let i = 1; i <= n; i++) if (!fits(a, g, l, from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n)) return false;
  return true;
}

/** Away from a point, wherever there is most room; `path`: the way he is going, which she leaves to him. False: there is nowhere to go. */
function flee(a: Actor, g: Game, l: Life, from: { x: number; y: number }, len: number, path?: { x: number; y: number }): boolean {
  l.others = gather(a, g);
  const c = mid(a);
  const d = Math.hypot(c.x - from.x, c.y - from.y) || 1;
  const off = { x: (c.x - from.x) / d, y: (c.y - from.y) / d };
  let best = -Infinity;
  let to: { x: number; y: number } | null = null;
  for (let i = 0; i < 8; i++) {
    const v = { x: Math.cos((i * Math.PI) / 4), y: Math.sin((i * Math.PI) / 4) };
    let n = 0;
    while (n < len && fits(a, g, l, a.x + v.x * (n + 3), a.y + v.y * (n + 3))) n += 3;
    if (n < 6) continue;
    const at = { x: a.x + v.x * n, y: a.y + v.y * n };
    const score = n + (off.x * v.x + off.y * v.y) * 14 - (path ? Math.abs(path.x * v.x + path.y * v.y) * 16 : 0) - (welcome(a, g, at.x, at.y) ? 0 : 8) + roll(l, 0, 2);
    if (score <= best) continue;
    best = score;
    to = at;
  }
  if (!to) return false;
  begin(l, 'flee', 2);
  l.way = [to];
  return true;
}

/** One step along her way; false when she is there, or something is. */
function go(a: Actor, g: Game, l: Life, dt: number): boolean {
  const m = mannerOf(a);
  let left = (l.act === 'flee' ? m.hurry : m.pace) * dt;
  while (l.way.length > 0 && left > 0) {
    const to = l.way[0]!;
    const [dx, dy] = [to.x - a.x, to.y - a.y];
    const d = Math.hypot(dx, dy);
    if (d < 0.01) { l.way.shift(); continue; }
    const s = Math.min(d, left);
    const [x, y] = [a.x + (dx / d) * s, a.y + (dy / d) * s];
    if (!fits(a, g, l, x, y)) return false;
    a.facing = toward(dx, dy);
    a.x = s === d ? to.x : x;
    a.y = s === d ? to.y : y;
    l.gone += s;
    left -= s;
  }
  return l.way.length > 0;
}
/** (Rather from the side: that is where she looks most like one.) */
const toward = (dx: number, dy: number): Facing => (Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');

function speak(a: Actor, g: Game, l: Life): void {
  if (l.hush > 0) return;
  // One at a time.
  for (const o of g.actors) if (grazes(o) && o.room === a.room && o.props.kind === a.props.kind) lifeOf(o).hush = Math.max(lifeOf(o).hush, 7);
  l.hush = 12 + roll(l, 0, 8);
  const v = mannerOf(a).voice;
  if (!g.sfx.includes(v)) g.sfx.push(v);
}

/** The next thing, when the last one is over. */
function next(a: Actor, g: Game, l: Life): void {
  const m = mannerOf(a);
  const r = roll(l);
  const eat = (): void => begin(l, 'eat', roll(l, m.eats[0], m.eats[1]));
  const rest = (): void => (r > 1 - m.looks ? begin(l, 'look', roll(l, 0.8, 1.7)) : begin(l, 'chew', roll(l, m.rests[0], m.rests[1])));
  const food = tasty(a, g);
  if (!food || !welcome(a, g, a.x, a.y)) return void (wander(a, g, l) || (food && r > 0.4 ? eat() : rest()));
  if ((l.act === 'walk' || l.act === 'flee') && r <= m.hungry) return eat();
  if (l.act === 'walk' || l.act === 'flee') return rest();
  if (l.act === 'eat') return void (r > 0.45 ? rest() : wander(a, g, l) || rest());
  if (r > 0.55 + 0.3 * (1 - m.hungry) || !wander(a, g, l)) eat();
}

export function updateGrazer(a: Actor, g: Game, dt: number): void {
  const m = mannerOf(a);
  const l = lifeOf(a);
  l.t += dt;
  l.seen -= dt;
  l.wary -= dt;
  l.hush -= dt;
  const p = hero(g);
  const c = mid(a);
  const h = mid(p);
  const d = Math.hypot(h.x - c.x, h.y - c.y);
  const f = FACE[g.p.facing];

  if (m.light) return updateLight(a, g, l, dt, d);
  // He walks at her: she steps aside. If he still leans on her after that, or is in her already, he is let through.
  const touch = overlap(a.x - 2, a.y - 2, a.w + 4, a.h + 4, p.x, p.y, p.w, p.h);
  const ahead = d > 0.1 && (f.x * (c.x - h.x) + f.y * (c.y - h.y)) / d > 0.75;
  const pushes = g.p.moving && (touch || (ahead && d < m.shy && l.wary <= 0));
  // (Short taps add up as well: it is forgotten slowly while he stays at her, and at once when he turns away.)
  l.lean = pushes ? l.lean + dt : touch || (ahead && d < m.shy) ? Math.max(0, l.lean - dt * 0.25) : 0;
  const stuck = overlap(a.x, a.y, a.w, a.h, p.x, p.y, p.w, p.h);
  if (stuck || (touch && l.lean > 0.5)) a.d.soft = true;
  l.clear = touch ? 0 : l.clear + dt;
  if (l.clear > 0.25) a.d.soft = false;
  a.solid = !givesWay(a);
  if (pushes && l.lean > 0.1 && l.act !== 'flee' && !l.bolt) {
    l.wary = 1.5;
    flee(a, g, l, h, 20, f);
  }

  live(a, g, l, dt, d);
}

/** The small ones: whoever comes along (the dog as well) makes them run, and in a corner they fly up and dash past him. */
function updateLight(a: Actor, g: Game, l: Life, dt: number, d: number): void {
  const m = mannerOf(a);
  const c = mid(a);
  const dog = g.dog ? { x: g.dog.x + DOG_W / 2, y: g.dog.y + DOG_H / 2 } : null;
  const byDog = dog !== null && Math.hypot(dog.x - c.x, dog.y - c.y) < d;
  const who = byDog ? dog : mid(hero(g));
  const near = byDog ? Math.hypot(dog.x - c.x, dog.y - c.y) : d;
  const comes = byDog ? g.dog!.moving : g.p.moving;
  if (l.act !== 'flee') l.wild = false;
  if (!l.bolt && l.wary <= 0 && comes && near < m.shy * (byDog ? 0.7 : 1)) {
    l.wary = near < 10 ? 0.5 : 1.1;
    const f = FACE[g.p.facing];
    if (!flee(a, g, l, who, m.on === 'water' ? 26 : 30, byDog ? undefined : f)) {
      if (near < 15) {
        l.wild = true;
        a.d.hop = g.time;
        l.bolt = { t: 0.3, x: who.x, y: who.y };
        speak(a, g, l);
      }
    } else if (roll(l) < m.talks) speak(a, g, l);
  }
  // Left behind: after him.
  const lead = l.act === 'walk' || l.act === 'flee' || l.bolt ? null : leader(a, g);
  if (lead && l.t > 0.6 && Math.hypot(lead.x - a.x, lead.y - a.y) > 27) { l.t = 0; wander(a, g, l); }
  live(a, g, l, dt, d);
}

/** What goes on by itself. */
function live(a: Actor, g: Game, l: Life, dt: number, d: number): void {
  const m = mannerOf(a);
  const c = mid(a);
  const h = mid(hero(g));
  if (l.bolt) {
    l.bolt.t -= dt;
    if (l.bolt.t <= 0) {
      const from = l.bolt;
      l.bolt = null;
      if (!flee(a, g, l, from, 40)) begin(l, 'look', 1);
    }
  } else if (l.act === 'walk' || l.act === 'flee') {
    if (!go(a, g, l, dt) || l.t > l.time) {
      const ran = l.act === 'flee';
      next(a, g, l);
      // (After a run she wants to know what that was.)
      if (ran) { begin(l, 'look', roll(l, 0.6, 1.4)); a.facing = toward(h.x - a.x, h.y - a.y); }
    }
  } else if (d < m.sees && l.seen <= 0 && l.act !== 'look') {
    l.seen = 6 + roll(l, 0, 7);
    begin(l, 'look', roll(l, 0.8, 1.8));
    a.facing = toward(h.x - c.x, h.y - c.y);
    if (roll(l) < m.talks) speak(a, g, l);
  } else if (l.t > l.time) next(a, g, l);
  picture(a, l);
}

/** People are talking, a scene is on: she stands where she is and goes on eating. */
export function idleGrazer(a: Actor, dt: number): void {
  const l = lifeOf(a);
  if (l.act === 'walk' || l.act === 'flee') begin(l, 'chew', 1.5);
  l.t += dt;
  picture(a, l);
}

function picture(a: Actor, l: Life): void {
  const m = mannerOf(a);
  const view = GRAZER_DIRS.indexOf(a.facing === 'left' ? 'right' : a.facing);
  let pose: number = POSE.stand;
  if (l.bolt) pose = POSE.start;
  else if (l.act === 'walk' || l.act === 'flee') pose = POSE.walk + (Math.floor(l.gone / m.stride[l.act === 'flee' ? 1 : 0]) % 4);
  else if (l.act === 'eat') pose = POSE.eat + m.bites[Math.floor(l.t * m.bitesPerSecond) % m.bites.length]!;
  else if (l.act === 'chew') pose = Math.floor(l.t * m.restsPerSecond) % 2 ? POSE.chew : POSE.stand;
  else if (l.act === 'look') pose = POSE.look;
  a.frame = view * GRAZER_FRAMES + pose;
}

/** A fright: up in the air (the caller lets her hop), and then away from there. */
export function scareGrazer(a: Actor, from: { x: number; y: number }): void {
  lifeOf(a).bolt = { t: 0.3, x: from.x, y: from.y };
}

/** Spoken to: she looks up and answers. */
export function answerGrazer(a: Actor, g: Game): void {
  const l = lifeOf(a);
  const h = mid(hero(g));
  begin(l, 'look', 1.6);
  l.wary = 2;
  a.facing = toward(h.x - a.x - a.w / 2, h.y - a.y - a.h / 2);
  l.hush = Math.min(l.hush, 0);
  speak(a, g, l);
}
