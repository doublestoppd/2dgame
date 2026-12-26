// Small living (and growing) things on a screen that take notice of the hero:
// the sheep in the lane, the goose nobody owns, frogs, birds, crabs and
// butterflies, the hare on his wall, a bush full of berries, flat stones by
// the water, and the thorns that grow out of a breach. None of them can be
// hurt, pay anything or keep anybody out for good. One entity type
// ("critter") with a kind for each; the pictures are in
// src/platform/art/critters.ts. Animals that graze or peck on a patch of their
// own have a file to themselves: src/game/grazers.ts, and so have those that sit on
// one spot: src/game/perchers.ts.

import { PLAYER, TILE } from '../core/config';
import { GRAZER_KINDS } from '../core/grazers';
import { TERRAIN } from '../core/mapFormat';
import { PERCHER_KINDS } from '../core/perchers';
import type { Game } from './game';
import { FACE, overlap } from './geometry';
import { answerGrazer, givesWay, grazes, idleGrazer, initGrazer, isLight, restGrazer, scareGrazer, updateGrazer, voiceOf } from './grazers';
import { idlePercher, initPercher, perches, restPercher, startlePercher, updatePercher } from './perchers';
import type { Actor, Behavior } from './types';

export const CRITTERS = ['sheep', 'goose', 'thorn', 'frog', 'bird', 'crab', 'butterfly', 'hare', 'berries', 'skip', 'spot', ...GRAZER_KINDS, ...PERCHER_KINDS] as const;
export type CritterKind = (typeof CRITTERS)[number];
/** Those that nobody can walk through. */
const SOLID = new Set<string>(['sheep', 'goose', 'thorn']);

const kindOf = (a: Actor): CritterKind => String(a.props.kind ?? 'bird') as CritterKind;
export const standsInTheWay = (a: Actor): boolean => SOLID.has(kindOf(a)) || (grazes(a) && !givesWay(a));
const hero = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });
const mid = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const far = (a: Actor, g: Game): number => Math.hypot(mid(a).x - hero(g).x, mid(a).y - hero(g).y);
const here = (a: Actor, g: Game): boolean => g.room === null || a.room === g.room.id;
const seed = (a: Actor): number => (a.homeX * 7 + a.homeY * 13) / TILE;

/** A short word over somebody's head: a number, a "z". */
export function word(g: Game, x: number, y: number, text: string, color = '#fff6e0'): void {
  g.fx.push({ kind: 'word', x, y, t: 0, life: 0.9, vx: 0, vy: -9, color, text });
}

const noise = (g: Game, id: string): void => {
  if (!g.sfx.includes(id)) g.sfx.push(id);
};

/** Somebody touched it, or the dog barked at it: up it goes, all four feet at once. */
function hop(a: Actor, g: Game, loud = true, voice = 'baa'): void {
  if (g.time - Number(a.d.hop ?? -9) < 0.5) return;
  a.d.hop = g.time;
  if (loud) noise(g, voice);
}

/** Every sheep in the picture gets a fright (the dog has barked). Those in the open run a little way from him as well. */
export function startleSheep(g: Game): void {
  for (const a of g.actors) {
    if (a.type !== 'critter' || a.off || !here(a, g) || far(a, g) >= 70) continue;
    if (kindOf(a) === 'sheep') hop(a, g, false);
    else if (grazes(a)) fright(a, g, g.dog ?? hero(g), false);
    else if (perches(a)) startlePercher(a, g);
  }
}

function fright(a: Actor, g: Game, from: { x: number; y: number }, loud = true): void {
  hop(a, g, loud, voiceOf(a));
  scareGrazer(a, { x: from.x, y: from.y });
}

/** How high it is in the air, for the picture. */
export function critterLift(a: Actor, g: Game): number {
  const t = g.time - Number(a.d.hop ?? -9);
  if (t < 0 || t > 0.32) return Number(a.d.high ?? 0);
  return Math.round(Math.sin((t / 0.32) * Math.PI) * (kindOf(a) === 'frog' ? 7 : 4));
}

const free = (g: Game, x: number, y: number, wet = false): boolean => {
  const k = g.terrainAtPx(x, y);
  return k === TERRAIN.floor || k === TERRAIN.shallow || (wet && k === TERRAIN.deep);
};

/** Move by a step if there is ground there, inside its own screen. */
function step(a: Actor, g: Game, dx: number, dy: number, wet = false): boolean {
  const c = mid(a);
  const r = g.roomAt(a.homeX + 8, a.homeY + 8);
  const [x, y] = [c.x + dx, c.y + dy];
  if (r && (x < r.x + 6 || y < r.y + 8 || x > r.x + r.w - 6 || y > r.y + r.h - 6)) return false;
  if (!free(g, x, y, wet)) return false;
  a.x += dx;
  a.y += dy;
  return true;
}

function goHome(a: Actor): void {
  a.x = a.homeX;
  a.y = a.homeY;
  a.d = {};
  a.state = 'idle';
  a.remove = false;
}

export const CRITTER: Behavior = {
  init(a) {
    const kind = kindOf(a);
    a.solid = standsInTheWay(a);
    a.sprite = kind === 'spot' || kind === 'berries' || kind === 'skip' ? '' : `critter:${kind}`;
    if (kind === 'butterfly') a.layer = 'over';
    if (grazes(a)) initGrazer(a);
    else if (perches(a)) initPercher(a);
  },
  update(a, g, dt) {
    const kind = kindOf(a);
    // Out of the picture nothing moves, and what flew off is back by the next visit.
    if (!here(a, g)) {
      if (a.d.away !== undefined || a.x !== a.homeX || a.y !== a.homeY || (grazes(a) && a.solid)) {
        goHome(a);
        if (grazes(a)) restGrazer(a);
        else if (perches(a)) {
          a.layer = 'main';
          restPercher(a);
        }
      }
      return;
    }
    if (grazes(a)) return updateGrazer(a, g, dt);
    if (perches(a)) return updatePercher(a, g, dt);
    const c = hero(g);
    const d = far(a, g);
    const s = seed(a);
    switch (kind) {
      case 'sheep': {
        // Chewing, looking round, and every so often one of them has an opinion.
        a.frame = Math.floor(g.time * 1.5 + s) % 5 === 0 ? 1 : 0;
        const near = overlap(a.x - 1.5, a.y - 1.5, a.w + 3, a.h + 3, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
        if (near && g.p.moving && g.time > Number(a.d.next ?? 0)) {
          a.d.next = g.time + 1.6;
          hop(a, g);
        }
        break;
      }
      case 'goose': {
        a.facing = c.x < mid(a).x ? 'left' : 'right';
        const cross = d < 34;
        if (cross && a.d.cross !== true) honk(a, g);
        a.d.cross = cross || (a.d.cross === true && d < 44);
        a.frame = g.time - Number(a.d.honk ?? -9) < 0.7 ? 2 + (Math.floor(g.time * 14) % 2) : a.d.cross ? 1 : 0;
        break;
      }
      case 'thorn': {
        const up = Number(a.d.up ?? 0) + dt;
        if (a.d.up === undefined) for (let i = 0; i < 6; i++) g.pop(mid(a).x, mid(a).y + 4, 'spark', i % 2 ? '#c77dff' : '#7a4fb0');
        a.d.up = up;
        a.frame = up < 0.35 ? Math.floor(up / 0.12) : 3 + (Math.floor(g.time * 3 + s) % 2);
        break;
      }
      case 'frog': {
        const leaping = a.d.tx !== undefined;
        if (leaping) {
          const dx = Number(a.d.tx) - mid(a).x;
          const dy = Number(a.d.ty) - mid(a).y;
          const len = Math.hypot(dx, dy);
          if (len < 2 || g.time - Number(a.d.hop) > 0.32 || !step(a, g, (dx / len) * 70 * dt, (dy / len) * 70 * dt, true)) delete a.d.tx;
          if (a.d.tx === undefined && g.terrainAtPx(mid(a).x, mid(a).y) === TERRAIN.deep) {
            // Plop.
            a.d.away = true;
            noise(g, 'splash');
            for (let i = 0; i < 6; i++) g.pop(mid(a).x, mid(a).y, 'splash', i % 2 ? '#ffffff' : '#abdcd8');
          }
        } else if (d < 26 && a.d.away !== true && g.time - Number(a.d.hop ?? -9) > 0.45) {
          [a.d.tx, a.d.ty] = leap(a, g, 22);
          a.d.hop = g.time;
          noise(g, 'ribbit');
        }
        a.frame = a.d.tx !== undefined ? 1 : Math.floor(g.time * 2 + s) % 7 === 0 ? 2 : 0;
        break;
      }
      case 'bird':
        if (a.d.away === true) {
          a.d.high = Number(a.d.high ?? 0) + 46 * dt;
          a.x += (a.d.left === true ? -1 : 1) * 60 * dt;
          a.frame = 2 + (Math.floor(g.time * 12) % 2);
        } else {
          // Peck, peck, look up.
          a.frame = Math.floor(g.time * 4 + s) % 9 < 2 ? 1 : 0;
          if (d < 32 && (g.p.moving || d < 14)) {
            a.d.away = true;
            a.d.left = c.x > mid(a).x;
            a.facing = a.d.left ? 'left' : 'right';
            noise(g, 'chirp');
          }
        }
        break;
      case 'crab': {
        const run = d < 38;
        const dir = Number(a.d.dir ?? (c.x < mid(a).x ? 1 : -1));
        const idle = Math.sin(g.time * 0.7 + s) > 0.6;
        if (run || idle) {
          const v = (run ? 58 : 14) * dt;
          if (!step(a, g, dir * v, 0)) a.d.dir = -dir;
          else a.d.dir = run && Math.abs(c.x - mid(a).x) > 10 ? (c.x < mid(a).x ? 1 : -1) : dir;
        }
        a.frame = run || idle ? Math.floor(g.time * (run ? 14 : 6)) % 2 : 0;
        break;
      }
      case 'butterfly': {
        // Round and round its flower, and a little way after anybody who walks past.
        const tx = (d < 40 ? c.x : a.homeX + 8) + Math.cos(g.time * 1.3 + s) * 15;
        const ty = (d < 40 ? c.y - 8 : a.homeY + 8) + Math.sin(g.time * 2.1 + s) * 9;
        a.x += (tx - mid(a).x) * Math.min(1, dt * 1.4);
        a.y += (ty - mid(a).y) * Math.min(1, dt * 1.4);
        a.frame = Math.floor(g.time * 9 + s) % 2;
        break;
      }
      case 'hare': return hare(a, g, dt, d);
      case 'skip': return skipping(a, g, dt);
      default:
    }
  },
  interact(a, g) {
    const kind = kindOf(a);
    const script = String(a.props.script ?? '');
    if (script !== '') {
      g.run(script);
      return true;
    }
    if (grazes(a) && !isLight(a)) answerGrazer(a, g);
    else if (kind === 'sheep') hop(a, g);
    else if (kind === 'goose') honk(a, g);
    else if (kind === 'berries') return shake(a, g);
    else if (kind === 'skip') return throwStone(a, g);
    else return false;
    return true;
  },
  hit(a, g) {
    // (Nobody hits a sheep. It is only offended.)
    if (grazes(a)) fright(a, g, hero(g));
    else if (perches(a)) startlePercher(a, g);
    else if (kindOf(a) === 'sheep') hop(a, g);
    else if (kindOf(a) === 'goose') honk(a, g);
    else if (kindOf(a) === 'thorn') {
      if (g.time - Number(a.d.rang ?? -9) > 0.3) {
        a.d.rang = g.time;
        noise(g, 'clang');
        for (let i = 0; i < 3; i++) g.pop(mid(a).x, mid(a).y, 'spark', '#c77dff');
      }
      return true;
    }
    return false;
  },
};

function honk(a: Actor, g: Game): void {
  if (g.time - Number(a.d.honk ?? -9) < 1.2) return;
  a.d.honk = g.time;
  noise(g, 'honk');
}

/** Where a frog jumps to: away from the hero, into the water if there is any. */
function leap(a: Actor, g: Game, len: number): [number, number] {
  const m = mid(a);
  const c = hero(g);
  const away = Math.atan2(m.y - c.y, m.x - c.x);
  let best: [number, number] = [m.x, m.y];
  let score = -Infinity;
  for (let i = 0; i < 12; i++) {
    const w = away + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8;
    const [x, y] = [m.x + Math.cos(w) * len, m.y + Math.sin(w) * len];
    if (!free(g, x, y, true)) continue;
    const v = Math.hypot(x - c.x, y - c.y) + (g.terrainAtPx(x, y) === TERRAIN.deep ? 30 : 0);
    if (v > score) {
      score = v;
      best = [x, y];
    }
  }
  return best;
}

/** The thorns of a breach fall to pieces: the way is open again. */
export function burstThorns(g: Game): void {
  let any = false;
  for (const a of g.actors) {
    if (a.type !== 'critter' || kindOf(a) !== 'thorn' || a.off || !here(a, g)) continue;
    any = true;
    for (let i = 0; i < 9; i++) g.pop(mid(a).x, mid(a).y, i % 3 ? 'spark' : 'puff', i % 2 ? '#c77dff' : '#4a2f6a');
  }
  if (any) g.sfx.push('burst');
}

/** Does a thorn of the breach stand on this tile? (What it has grown through is not drawn as well.) */
export const thornAt = (g: Game, tx: number, ty: number): boolean => g.actors.some((a) => a.type === 'critter' && kindOf(a) === 'thorn' && !a.off && !a.remove && Math.floor(mid(a).x / TILE) === tx && Math.floor(mid(a).y / TILE) === ty);

/** While people talk nobody hangs in mid-air: what has flown up flies off, butterflies go on, and sheep chew. */
export function flyOn(g: Game, dt: number): void {
  for (const a of g.actors) {
    if (a.type !== 'critter' || a.off || a.remove) continue;
    const kind = kindOf(a);
    if (kind === 'butterfly' || (kind === 'bird' && a.d.away === true) || (kind === 'frog' && a.d.tx !== undefined)) CRITTER.update?.(a, g, dt);
    else if (grazes(a) && here(a, g)) idleGrazer(a, dt);
    else if (perches(a) && here(a, g)) idlePercher(a, g, dt);
  }
}

// ------------------------------------------------------------------- games
/**
 * The hare on the wall. Come near and he is down and off round the lanes, always a little faster
 * than a walk. Cut him off once and he sits down, beaten, and lets himself be looked at.
 */
function hare(a: Actor, g: Game, dt: number, d: number): void {
  const m = mid(a);
  const c = hero(g);
  if (a.state === 'idle') {
    a.frame = Math.floor(g.time * 6) % 12 === 0 ? 1 : 0;
    if (d < 40) {
      a.state = 'run';
      a.d.t = 0;
      a.d.hop = g.time;
      noise(g, 'step');
      // Down from the wall, onto the grass.
      const down = [[0, 1], [-1, 0], [1, 0], [0, -1]].map(([x, y]) => [m.x + x! * TILE, m.y + y! * TILE] as const).find(([x, y]) => free(g, x, y));
      if (down) {
        a.x += down[0] - m.x;
        a.y += down[1] - m.y;
      } else a.state = 'idle';
    }
    return;
  }
  if (a.state === 'caught') {
    a.frame = 1;
    return;
  }
  a.d.t = Number(a.d.t) + dt;
  if (d < 11 && Number(a.d.t) > 0.6) {
    a.state = 'caught';
    a.d.away = true;
    g.sfx.push('coin');
    for (let i = 0; i < 8; i++) g.pop(m.x, m.y - 4, 'ring', i % 2 ? '#f8e6a0' : '#ff9ab0');
    if (!g.flags.has('toy.hare')) {
      g.setFlag('toy.hare');
      g.grant('crowns:5');
      word(g, m.x, m.y - 12, '+5', '#f8e6a0');
    }
    return;
  }
  if (g.time > Number(a.d.turn ?? 0)) {
    // Which way is best? Away from him, where there is room to run.
    let best = Number(a.d.dir ?? 0);
    let score = -Infinity;
    for (let i = 0; i < 16; i++) {
      const w = (i / 16) * Math.PI * 2;
      let room = 0;
      while (room < 40 && free(g, m.x + Math.cos(w) * (room + 8), m.y + Math.sin(w) * (room + 8)) && inRoom(a, g, m.x + Math.cos(w) * (room + 8), m.y + Math.sin(w) * (room + 8))) room += 8;
      const v = room + Math.hypot(m.x + Math.cos(w) * 24 - c.x, m.y + Math.sin(w) * 24 - c.y) * 0.9 + Math.cos(w - Number(a.d.dir ?? w)) * 9;
      if (room > 0 && v > score) {
        score = v;
        best = w;
      }
    }
    a.d.dir = best;
    a.d.turn = g.time + 0.22;
  }
  // He tires a little every few seconds: that is when he can be had.
  const speed = d > 70 ? 0 : Math.sin(g.time * 1.4) > 0.55 ? 50 : 92;
  const w = Number(a.d.dir ?? 0);
  if (speed > 0) {
    if (!step(a, g, Math.cos(w) * speed * dt, Math.sin(w) * speed * dt)) a.d.turn = 0;
    a.facing = Math.cos(w) < 0 ? 'left' : 'right';
  }
  a.frame = speed === 0 ? 0 : 2 + (Math.floor(g.time * 12) % 2);
}
function inRoom(a: Actor, g: Game, x: number, y: number): boolean {
  const r = g.roomAt(a.homeX + 8, a.homeY + 8);
  return r === null || (x > r.x + 8 && y > r.y + 10 && x < r.x + r.w - 8 && y < r.y + r.h - 8);
}

/** Shake the bush: a berry flies up, and the dog has it before it lands. The more in a row, the higher they go. */
function shake(a: Actor, g: Game): boolean {
  const since = g.time - Number(a.d.shook ?? -9);
  if (since < 0.6) return true;
  const n = since < 2.4 ? Math.min(9, Number(a.d.row ?? 0) + 1) : 1;
  a.d.shook = g.time;
  a.d.row = n;
  noise(g, 'step');
  // (A whole row of bushes is one thing: it is the one in front of him that shakes.)
  const f = FACE[g.p.facing];
  const m = { x: hero(g).x + f.x * 13, y: hero(g).y + f.y * 11 };
  for (let i = 0; i < 4; i++) g.pop(m.x, m.y - 4, 'puff', i % 2 ? '#7fb358' : '#d6ea8c');
  g.fx.push({ kind: 'word', x: m.x, y: m.y - 14 - n * 2, t: 0, life: 0.9, vx: 0, vy: -10 - n * 3, color: '#ff9ab0', text: String(n) });
  for (let i = 0; i < 3; i++) g.fx.push({ kind: 'light', x: m.x + (i - 1) * 5, y: m.y - 6, t: 0, life: 0.5, vx: (i - 1) * 10, vy: -40 - n * 6, color: '#d8405f' });
  if (n === 9) {
    a.d.row = 0;
    noise(g, 'heal');
    g.grant('heal:2');
  }
  return true;
}

/** Seconds a stone is in the air from one touch to the next: one tile. */
const HOP = 0.18;
/** How many tiles off the water begins that way (at least so `wide`), over open bank or the heap and what stands by it; 0 if it does not. */
function toWater(a: Actor, g: Game, way: Game['p']['facing'], wide: 1 | 2): number {
  const c = hero(g);
  const at = (n: number): [number, number] => [c.x + FACE[way].x * TILE * n, c.y + FACE[way].y * TILE * n];
  const wet = (n: number): boolean => [TERRAIN.deep, TERRAIN.shallow].some((k) => k === g.terrainAtPx(...at(n)));
  for (let n = 1; n <= 4; n++) {
    if (wet(n)) return wet(n + wide - 1) ? n : 0;
    const [x, y] = at(n);
    if (!free(g, x, y) && !(x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h)) return 0;
  }
  return 0;
}
/** A flat stone, flicked out over the water. How often it skips depends on how the water lies just then. */
function throwStone(a: Actor, g: Game): boolean {
  if (STONES.has(a)) return true;
  // The way he looks if there is water that way; if not (he looks at the heap), he turns to where there is.
  const ways = [g.p.facing, 'right', 'left', 'up', 'down'] as const;
  const way = ways.find((w) => toWater(a, g, w, 2) > 0) ?? ways.find((w) => toWater(a, g, w, 1) > 0);
  if (!way) return false;
  g.p.facing = way;
  const f = FACE[way];
  const c = hero(g);
  const dry = (toWater(a, g, way, 1) - 1) * HOP;
  // The ripples come and go. Throw as they flatten.
  const calm = (Math.sin(g.time * 2.2) + 1) / 2;
  STONES.set(a, { x: c.x, y: c.y, dx: f.x, dy: f.y, left: 1 + Math.round(calm * 6), n: 0, t: -dry, dry });
  noise(g, 'swing');
  return true;
}
interface Stone { x: number; y: number; dx: number; dy: number; left: number; n: number; t: number; /** The time it flies over the bank first. */ dry: number }
const STONES = new WeakMap<Actor, Stone>();
function skipping(a: Actor, g: Game, dt: number): void {
  const s = STONES.get(a);
  if (!s) return;
  s.t += dt;
  s.x += s.dx * 90 * dt;
  s.y += s.dy * 90 * dt;
  if (s.t < HOP) return;
  s.t = s.dry = 0;
  const wet = g.terrainAtPx(s.x, s.y);
  if (wet !== TERRAIN.deep && wet !== TERRAIN.shallow) {
    // The far bank: what it did on the way still counts.
    STONES.delete(a);
    if (s.n > 0) skipped(a, g, s);
    return;
  }
  s.n++;
  noise(g, 'step');
  for (let i = 0; i < 4; i++) g.pop(s.x, s.y, 'splash', i % 2 ? '#ffffff' : '#abdcd8');
  if (s.n < s.left) return;
  noise(g, 'splash');
  STONES.delete(a);
  skipped(a, g, s);
}
/** How often it touched the water; gold when that is the best so far. */
function skipped(a: Actor, g: Game, s: Stone): void {
  word(g, s.x, s.y - 6, String(s.n), s.n > Number(a.d.best ?? 0) ? '#f8e6a0' : '#fff6e0');
  a.d.best = Math.max(Number(a.d.best ?? 0), s.n);
}

/** The stone on its way, for the picture. */
export function stoneOf(a: Actor): { x: number; y: number } | null {
  const s = STONES.get(a);
  return s ? { x: s.x, y: s.y - Math.sin(((s.t + s.dry) / (HOP + s.dry)) * Math.PI) * 5 } : null;
}

// ------------------------------------------------------------ the shepherd
/**
 * He counts his sheep. Six or seven of them in, his chin goes down, and he has to begin again.
 * (Whoever talks to him makes him lose count as well.)
 */
export function countSheep(a: Actor, g: Game, dt: number): void {
  if (!here(a, g)) return;
  const beat = Number(a.d.beat ?? 0) + dt;
  a.d.beat = beat;
  const n = Math.floor(beat / 0.85);
  if (n === Number(a.d.said ?? -1)) return;
  a.d.said = n;
  const at = n % 13;
  const up = at < 6;
  a.facing = up ? (at % 3 === 0 ? 'left' : at % 3 === 1 ? 'up' : 'right') : 'down';
  if (up) word(g, a.x + 8, a.y - 12, String(at + 1));
  else if (at < 11) word(g, a.x + 11, a.y - 10, 'z', '#cfe0ff');
}
