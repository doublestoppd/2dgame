// What happens on the first morning when the hero does not do what he set out
// to do. Nobody stops him and nobody tells him off. The village is simply
// full of a village morning (sheep in the lane, a goose, a cart on three
// wheels: content-src/world/regions/south.ts), the dog comes and fetches him
// (dog.ts), and if he never turns up on the bridge, the old man who is waiting
// there comes to him. When they have met, the old man goes up the road as he
// said he would, and gets no further than the sheep.
//
// The hero can stand anywhere in the village when they meet, so the marks of
// "opening_3" are looked for on the spot (Game.marks), and everybody finds his
// own way there.

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import { SCREEN_H, SCREEN_W, screenOrigin } from '../core/world';
import { toward } from './dogwalk';
import type { Game } from './game';
import { overlap } from './geometry';
import { dogWay, openingStage } from './opening';
import type { Actor } from './types';

export interface Morning {
  /** Seconds he has been about in the village without coming to the bridge. */
  out: number;
  /** The old man has set out to look for somebody to ask. */
  coming: boolean;
  /** He has said goodbye and is on his way up the road. */
  leaving: boolean;
  /** His way, tile by tile, and seconds until he looks for a better one. */
  path: [number, number][];
  think: number;
}
export const newMorning = (): Morning => ({ out: 0, coming: false, leaving: false, path: [], think: 0 });

/** So long the old man waits on the bridge (seconds). */
export const PATIENCE = 75;
/** This near he speaks to the hero (pixels). */
const HAIL = 46;
const PACE = { stroll: 44, search: 62, leave: 54 };

const heroTile = (g: Game): [number, number] => [Math.floor((g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((g.p.y + PLAYER.hitboxH / 2) / TILE)];
const manTile = (a: Actor): [number, number] => [Math.floor((a.x + a.w / 2) / TILE), Math.floor((a.y + a.h / 2) / TILE)];

/** Where the road north begins, beside the sheep: this is where he waits, like everybody else. */
function lane(): [number, number] {
  const o = screenOrigin('H9');
  return [o.x + 8, o.y + 4];
}

/** The shortest way over dry, free tiles from one tile to the first that `goal` accepts, without the start; null when there is none. */
export function wayTo(g: Game, from: readonly [number, number], goal: (x: number, y: number) => boolean, self: Actor | null = null, shut: readonly [number, number] | null = null, past = false): [number, number][] | null {
  const w = g.map.width;
  const key = (x: number, y: number): number => y * w + x;
  const back = new Map<number, number>([[key(...from), -1]]);
  const todo: [number, number][] = [[from[0], from[1]]];
  for (let n = 0; n < todo.length && n < 1200; n++) {
    const [x, y] = todo[n]!;
    if (goal(x, y)) {
      const out: [number, number][] = [];
      for (let k = key(x, y); k !== key(...from); k = back.get(k)!) out.unshift([k % w, Math.floor(k / w)]);
      return out;
    }
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const [nx, ny] = [x + dx, y + dy];
      if (back.has(key(nx, ny)) || (shut && nx === shut[0] && ny === shut[1]) || !open(g, nx, ny, self, past)) continue;
      back.set(key(nx, ny), key(x, y));
      todo.push([nx, ny]);
    }
  }
  return null;
}

/** Can somebody stand on this tile? (`past`: people do not count, they step aside for him.) */
export function open(g: Game, tx: number, ty: number, self: Actor | null = null, past = false): boolean {
  if (g.terrain(tx, ty) !== TERRAIN.floor) return false;
  const [x, y] = [tx * TILE, ty * TILE];
  if (g.transitions.some((t) => tx >= t.x && tx < t.x + t.w && ty >= t.y && ty < t.y + t.h)) return false;
  return !g.actors.some((a) => a !== self && a.solid && !a.off && !a.dead && !(past && a.type === 'npc') && overlap(x + 1, y + 1, TILE - 2, TILE - 2, a.x, a.y, a.w, a.h));
}

const oldMan = (g: Game): Actor | null => {
  const a = g.actor('old_man');
  return a && !a.off && !a.remove ? a : null;
};

/** Put him on a tile. */
function stand(a: Actor, tx: number, ty: number): void {
  a.x = tx * TILE;
  a.y = ty * TILE + TILE - a.h;
}

/** One frame along his way. True at the end of it. */
function walk(g: Game, a: Actor, speed: number, dt: number): boolean {
  const next = g.morning.path[0];
  if (!next) return true;
  // (He goes round people, and nobody can stand in his way for long.)
  a.solid = false;
  const dx = next[0] * TILE - a.x;
  const dy = next[1] * TILE + TILE - a.h - a.y;
  const len = Math.hypot(dx, dy);
  const step = speed * dt;
  if (len <= step) {
    a.x += dx;
    a.y += dy;
    g.morning.path.shift();
  } else {
    a.x += (dx / len) * step;
    a.y += (dy / len) * step;
    a.facing = toward(dx, dy);
  }
  a.d.step = 1;
  return false;
}

/** The hero has come out of a door, or the game was continued: where is the old man by now? */
export function placeOldMan(g: Game): void {
  const man = oldMan(g);
  if (!man || g.map.properties.world !== true) return;
  const m = g.morning;
  m.path = [];
  g.marks.clear();
  if (g.flags.has('op.met')) {
    m.leaving = true;
    stand(man, ...lane());
    man.facing = 'up';
  } else if (m.coming || m.out > PATIENCE) {
    // He has found the right door.
    m.coming = true;
    const r = g.roomAt(g.p.x + 5, g.p.y + 4);
    const [hx, hy] = heroTile(g);
    const far = wayTo(g, [hx, hy], (x, y) => Math.abs(x - hx) + Math.abs(y - hy) >= 4 && g.roomAt(x * TILE + 8, y * TILE + 8) === r, man);
    const at = far?.[far.length - 1];
    if (at) stand(man, at[0], at[1]);
  }
}

/** One frame of the old man's own morning. `scene`: people are talking, and he only goes on leaving. */
export function updateOldMan(g: Game, dt: number, scene = false): void {
  const stage = openingStage(g);
  const m = g.morning;
  if (stage !== 'road' && stage !== 'lake') return;
  const world = g.map.properties.world === true;
  if (stage === 'road' && !m.leaving && !scene && (world || g.map.id !== 'wb_home')) m.out += dt;
  const man = world ? oldMan(g) : null;
  if (!man) return;
  if (m.leaving) {
    const to = lane();
    const [x, y] = manTile(man);
    if (x === to[0] && y === to[1] && m.path.length === 0) {
      // There are sheep in the road. He waits, and looks at them.
      // (He is solid again as soon as nobody touches him, and lets by whoever leans on him: see "npc" in behaviors.ts.)
      if (man.d.waits !== true) {
        man.d.waits = true;
        man.d.step = 0;
        man.facing = 'up';
      }
      // (Up there between Wat, the hedge and the sheep is one free tile. Nobody is shut in on it.)
      const [px, py] = heroTile(g);
      if (px === x && py < y && py > y - 3) man.solid = false;
      return;
    }
    if (m.path.length === 0) m.path = wayTo(g, [x, y], (tx, ty) => tx === to[0] && ty === to[1], man, heroTile(g)) ?? wayTo(g, [x, y], (tx, ty) => tx === to[0] && ty === to[1], man) ?? [to];
    walk(g, man, PACE.leave, dt);
    return;
  }
  if (scene || stage !== 'road' || g.slide || g.fade) return;
  if (!m.coming) {
    if (m.out < PATIENCE) return;
    m.coming = true;
  }
  const [hx, hy] = heroTile(g);
  const near = g.roomAt(man.x + 8, man.y + 6) === g.room;
  // (Not through a hedge: he comes round it.)
  if (near && Math.hypot(man.x + 3 - g.p.x, man.y + 4 - g.p.y) < HAIL && (line(g, ...manTile(man), hx, hy, man) || (m.path.length === 0 && m.think < 0.4))) return meet(g, man);
  m.think -= dt;
  if (m.think <= 0 && (m.path.length === 0 || m.think < -0.5)) {
    m.think = 0.5;
    const from = manTile(man);
    // (In the same picture: next door nobody sees him, and he sees nobody.)
    const beside = (x: number, y: number): boolean => Math.abs(x - hx) + Math.abs(y - hy) <= 1 && g.roomAt(x * TILE + 8, y * TILE + 8) === g.room;
    // (Somebody standing in the only gap must not keep them apart.)
    m.path = wayTo(g, from, beside, man) ?? wayTo(g, from, beside, man, null, true) ?? [];
  }
  walk(g, man, near ? PACE.stroll : PACE.search, dt);
}

/** Is there a clear straight line for a man between two tiles? */
function line(g: Game, x0: number, y0: number, x1: number, y1: number, self: Actor | null): boolean {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 4;
  for (let i = 0; i <= n; i++) {
    const [x, y] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
    if (g.blocked(x * TILE + 3, y * TILE + 7, PLAYER.hitboxW, PLAYER.hitboxH, 'ground', self)) return false;
  }
  return true;
}

/**
 * They meet, wherever that is. The scene needs four free tiles: the hero, the old man on his right,
 * and the dog below either of them.
 */
export function meet(g: Game, man: Actor): void {
  const [hx, hy] = heroTile(g);
  const r = g.room;
  const o = r ? [Math.floor(r.x / TILE), Math.floor(r.y / TILE)] : [0, 0];
  let best: [number, number] | null = null;
  let route: [number, number][] = [];
  let score = Infinity;
  for (let y = o[1]!; y < o[1]! + SCREEN_H - 1; y++) {
    for (let x = o[0]! + 1; x < o[0]! + SCREEN_W; x++) {
      if (![[x, y], [x - 1, y], [x - 1, y + 1], [x, y + 1]].every(([tx, ty]) => open(g, tx!, ty!, man))) continue;
      const far = Math.abs(x - 1 - hx) + Math.abs(y - hy);
      if (far >= score) continue;
      const there = (tx: number, ty: number): boolean => tx === x - 1 && ty === y;
      const way = wayTo(g, [hx, hy], there, man) ?? wayTo(g, [hx, hy], there, man, null, true);
      if (!way) continue;
      const s = way.length + (line(g, ...manTile(man), x, y, man) ? 0 : 2) + Math.hypot(...([x - manTile(man)[0], y - manTile(man)[1]] as [number, number])) * 0.2;
      if (s < score) {
        score = s;
        best = [x, y];
        route = way;
      }
    }
  }
  g.morning.path = [];
  g.marks.clear();
  // (No room for all of them anywhere: then they talk where the old man stands.)
  const [mx, my] = best ?? manTile(man);
  g.marks.set('opening_road', { x: mx, y: my });
  man.solid = false;
  man.d.step = 0;
  // Out from between the bushes first, if that is where he is: the corners of his way there.
  const via: [number, number][] = [];
  let at: [number, number] = [hx, hy];
  while (route.length > 0 && via.length < 3) {
    let i = route.length - 1;
    while (i > 0 && !line(g, ...at, ...route[i]!, man)) i--;
    at = route[i]!;
    via.push(at);
    route = route.slice(i + 1);
  }
  if (via.length < 2) {
    g.run('opening_3');
    return;
  }
  for (let i = 0; i < 2; i++) g.marks.set(`opening_via${i + 1}`, { x: via[Math.min(i, via.length - 2)]![0], y: via[Math.min(i, via.length - 2)]![1] });
  g.run('opening_3_near');
}

/** He walks on to the bridge while the old man is out looking for him somewhere else. */
export function overtake(g: Game, man: Actor): void {
  const [hx, hy] = heroTile(g);
  if (Math.abs(manTile(man)[0] - hx) > 7 || Math.abs(manTile(man)[1] - hy) > 5) {
    // He comes after him out of the village.
    const o = screenOrigin('I10');
    stand(man, o.x - 1, o.y + 5);
  }
  meet(g, man);
}

/** Talked to: on the bridge or in the village it is the meeting itself, by the sheep he has a word to say about sheep. */
export function talkOswin(g: Game): void {
  const man = oldMan(g);
  if (!man) return;
  if (openingStage(g) === 'road') meet(g, man);
  else g.run('opening_lane');
}

/** Is the old man still where the map puts him? */
export const atBridge = (man: Actor): boolean => man.x === man.homeX && man.y === man.homeY;

// ------------------------------------------------------------------ the dog
/** The next place on the way to the lake from where he stands, tile by tile. In a house that is the door. */
export function rightWay(g: Game, from: readonly [number, number]): [number, number][] | null {
  const stage = openingStage(g);
  if (stage !== 'road' && stage !== 'lake') return null;
  const way = dogWay(g);
  if (!way) {
    const door = g.transitions[0];
    if (!door || g.map.properties.world === true) return null;
    return wayTo(g, from, (x, y) => x === door.x && y === door.y - 1);
  }
  const [hx] = heroTile(g);
  const stop = way.find(([x]) => x > Math.max(from[0], hx) + 1) ?? way[way.length - 1]!;
  return wayTo(g, from, (x, y) => x === stop[0] && y === stop[1]);
}
