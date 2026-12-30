// A new spell explains itself. The hero lifts it, the wand flares and casts it
// once on its own at an example in front of him, and then he has the wand
// back. Everything here is the real thing: a real cast at a real obstacle (or
// real water, or a real gap), so what he sees is what the spell does.
//
// Where a map has a `lesson` entity for the spell, he walks to that spot and
// faces what the map has put there. Without one (before most of the tablets
// that give the spells) the example rises out of the floor two steps ahead of him.

import { PLAYER, TILE } from '../core/config';
import { cellIndex, TERRAIN, type MapEntity } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { SPELLS } from './data';
import { dropEcho } from './echo';
import { FACE, type Game } from './game';
import { plainStrike } from './player';
import { castSpell } from './spells';
import type { Actor } from './types';

export interface Lesson {
  spell: string;
  stage: 'walk' | 'raise' | 'watch';
  t: number;
  path: { x: number; y: number }[];
  dir: Facing;
  props: Actor[];
  cast: boolean;
  back: boolean;
}

const WALK = 72;
const RAISE = 0.7;
/** Seconds to watch what the cast does. */
const WATCH: Record<string, number> = { frost: 2.4, revelation: 2.4, echo: 2.6, telekinesis: 1.5, blink: 1 };
/** The example's flag. Temporary, and only ever set here. */
export const LESSON_FLAG = 't.lesson';
const COIL_FLAG = 't.lesson_coil';

const spot = (tx: number, ty: number): { x: number; y: number } => ({ x: tx * TILE + (TILE - PLAYER.hitboxW) / 2, y: ty * TILE + TILE - PLAYER.hitboxH - 2 });
const under = (g: Game): [number, number] => [Math.floor((g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((g.p.y + PLAYER.hitboxH / 2) / TILE)];

/** Plain floor of this room with nothing on it. */
function free(g: Game, tx: number, ty: number): boolean {
  if (g.terrain(tx, ty) !== TERRAIN.floor || g.map.layers.objects[cellIndex(g.map, tx, ty)]) return false;
  const x = tx * TILE;
  const y = ty * TILE;
  if (g.room && (g.roomAt(x + 8, y + 8) !== g.room)) return false;
  return !g.actors.some((a) => !a.off && !a.dead && !a.remove && a.x < x + TILE && a.x + a.w > x && a.y < y + TILE && a.y + a.h > y);
}

export function pathTo(g: Game, goal: readonly [number, number]): [number, number][] | null {
  const start = under(g);
  const id = (x: number, y: number): string => `${x},${y}`;
  const from = new Map<string, [number, number] | null>([[id(...start), null]]);
  const queue: [number, number][] = [start];
  for (let q = queue.shift(); q; q = queue.shift()) {
    if (q[0] === goal[0] && q[1] === goal[1]) {
      const out: [number, number][] = [];
      for (let c: [number, number] | null = q; c; c = from.get(id(...c)) ?? null) out.unshift(c);
      return out;
    }
    for (const f of Object.values(FACE)) {
      const n: [number, number] = [q[0] + f.x, q[1] + f.y];
      if (from.has(id(...n)) || from.size > 400) continue;
      const at = spot(...n);
      if (g.blocked(at.x, at.y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) continue;
      from.set(id(...n), q);
      queue.push(n);
    }
  }
  return null;
}

/** Put the example two steps ahead. */
function raiseExample(g: Game, l: Lesson): void {
  const [tx, ty] = under(g);
  const f = FACE[l.dir];
  const px = (n: number): [number, number] => [(tx + f.x * n) * TILE, (ty + f.y * n) * TILE];
  const add = (type: string, n: number, props: Actor['props'], ent = false): void => {
    const [x, y] = px(n);
    const e: MapEntity | null = ent ? { id: '', type, x: x / TILE, y: y / TILE, w: 1, h: 1, props } : null;
    const a = e ? g.makeActor(e) : g.spawn(type, x, y, props);
    if (e) g.actors.push(a);
    l.props.push(a);
    for (let i = 0; i < 6; i++) g.pop(x + 8, y + 10, 'puff', '#c9bca1');
  };
  g.setFlag(LESSON_FLAG);
  if (l.spell === 'flame') add('obstacle', 2, { kind: 'roots', weak: 'flame', respawn: true });
  else if (l.spell === 'gale') add('obstacle', 2, { kind: 'fog', weak: 'gale', respawn: true });
  else if (l.spell === 'telekinesis') add('block', 3, { heavy: true });
  else if (l.spell === 'frost') for (const n of [2, 3]) add('patch', n, { cond: LESSON_FLAG, terrain: TERRAIN.current, tile: 'current' }, true);
  // The coil stands behind a gap no hand reaches over.
  else if (l.spell === 'lightning') {
    add('patch', 2, { cond: LESSON_FLAG, terrain: TERRAIN.pit, tile: 'pit' }, true);
    add('conduit', 3, { flag: COIL_FLAG, timer: 0 });
  // A gap, and what lies across it unseen.
  } else if (l.spell === 'revelation') for (const n of [2, 3]) {
    add('patch', n, { cond: LESSON_FLAG, terrain: TERRAIN.pit, tile: 'pit' }, true);
    add('patch', n, { cond: 'is:revealed', terrain: TERRAIN.floor, tile: f.x !== 0 ? 'bridge' : 'bridge_v' }, true);
  } else if (l.spell === 'blink') for (const n of [1, 2]) add('patch', n, { cond: LESSON_FLAG, terrain: TERRAIN.pit, tile: 'pit' }, true);
  // (Echo needs nothing but the floor: it steps out of him, and he walks on.)
  g.update0();
}

export function beginLesson(g: Game, spell: string): Lesson | null {
  const p = g.p;
  if (p.fallT > 0 || p.dead) return null;
  const l: Lesson = { spell, stage: 'walk', t: 0, path: [], dir: p.facing, props: [], cast: false, back: false };
  const inRoom = (e: MapEntity): boolean => !g.room || g.roomAt(e.x * TILE + 8, e.y * TILE + 8) === g.room;
  const mark = g.map.entities.find((e) => e.type === 'lesson' && e.props.spell === spell && inRoom(e));
  const [tx, ty] = under(g);
  if (mark) {
    const path = pathTo(g, [mark.x, mark.y]);
    if (!path) return null;
    l.path = path.map((c) => spot(...c));
    const f = mark.props.facing;
    l.dir = f === 'up' || f === 'left' || f === 'right' ? f : 'down';
    return l;
  }
  if (!SPELLS[spell]) return null;
  // The nearest spot with three free steps ahead of it. (Sideways reads best: up and down, the hero covers part of it.)
  const spots: [number, number][] = [];
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) spots.push([tx + x, ty + y]);
  spots.sort((a, b) => Math.abs(a[0] - tx) + Math.abs(a[1] - ty) - Math.abs(b[0] - tx) - Math.abs(b[1] - ty));
  for (const [x, y] of spots) {
    if ((x !== tx || y !== ty) && !free(g, x, y)) continue;
    if (g.terrain(x, y) !== TERRAIN.floor) continue;
    const dir = ([p.facing, 'right', 'left', 'up', 'down'] as Facing[]).find((d) => [1, 2, 3].every((n) => free(g, x + FACE[d].x * n, y + FACE[d].y * n)));
    const path = dir ? pathTo(g, [x, y]) : null;
    if (!dir || !path) continue;
    l.dir = dir;
    l.path = path.map((c) => spot(...c));
    return l;
  }
  return null;
}

/** One frame. True when it is over. */
export function stepLesson(g: Game, l: Lesson, dt: number): boolean {
  const p = g.p;
  l.t += dt;
  g.stage(dt);
  if (l.stage === 'walk') {
    const to = l.path[0];
    if (to) {
      const dx = to.x - p.x;
      const dy = to.y - p.y;
      const d = Math.hypot(dx, dy);
      const step = WALK * dt;
      if (d <= step) {
        p.x = to.x;
        p.y = to.y;
        l.path.shift();
      } else {
        p.x += (dx / d) * step;
        p.y += (dy / d) * step;
        if (d > 3) p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        p.moving = true;
        p.anim += dt;
      }
      return false;
    }
    p.moving = false;
    p.facing = l.dir;
    l.stage = 'raise';
    l.t = 0;
    if (!g.map.entities.some((e) => e.type === 'lesson' && e.props.spell === l.spell)) raiseExample(g, l);
    g.script.poses.set('player', { name: 'raise', rate: 6, at: g.time });
    g.sfx.push('magic');
    return false;
  }
  if (l.stage === 'raise') {
    if (Math.floor(l.t * 12) !== Math.floor((l.t - dt) * 12)) g.pop(p.x + 5, p.y - 12, 'ring', '#fffbd0');
    if (l.t < RAISE) return false;
    g.script.poses.delete('player');
    l.stage = 'watch';
    l.t = 0;
    l.cast = true;
    castSpell(g, l.spell);
    return false;
  }
  // The ice of the example starts to crack while he is still looking.
  if (l.spell === 'frost' && l.t > 0.9 && !l.back) {
    l.back = true;
    for (const i of g.ice.keys()) g.ice.set(i, Math.min(g.ice.get(i)!, g.time + 1));
  }
  // What was shown flickers and is gone: crossing it takes a cast of his own.
  if (l.spell === 'revelation' && l.t > 0.8) g.revealT = Math.min(g.revealT, Math.max(0.05, 2.4 - l.t));
  if (l.spell === 'echo') echoLesson(g, l, dt);
  return l.t >= (WATCH[l.spell] ?? 1.4);
}

/** It stands where he stood; he walks two steps on and strikes once, and both strike. What it is good for he finds out himself. */
function echoLesson(g: Game, l: Lesson, dt: number): void {
  const p = g.p;
  p.attackT = Math.max(0, p.attackT - dt);
  if (g.echo) {
    g.echo.t += dt;
    g.echo.swing = Math.max(0, g.echo.swing - dt);
  }
  const f = FACE[l.dir];
  const walks = l.t > 0.7 && l.t <= 0.7 + (TILE * 2) / WALK;
  if (walks) {
    const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
    g.move(box, f.x * WALK * dt, f.y * WALK * dt, 'ground');
    p.x = box.x;
    p.y = box.y;
    p.anim += dt;
  }
  p.moving = walks;
  if (l.t > 1.5 && !l.back) {
    l.back = true;
    plainStrike(g);
  }
}

/** Over, or cut short: he has the wand back, ready to cast, and nothing of the stage is left in his way. */
export function endLesson(g: Game, l: Lesson): void {
  const p = g.p;
  p.moving = false;
  p.castT = 0;
  p.attackT = 0;
  p.inv = 0;
  p.cd[l.spell] = 0;
  g.script.poses.delete('player');
  if (l.cast && l.spell === 'echo') dropEcho(g, 'spent');
  if (l.cast && l.spell === 'revelation' && g.revealT > 0) {
    g.revealT = 0;
    g.flagVer++;
  }
  for (const a of l.props) {
    if (a.remove) continue;
    if (a.type === 'patch' && a.ent) g.ice.delete(cellIndex(g.map, a.ent.x, a.ent.y));
    // The heavy block stays, to be tried out.
    if (a.type === 'block' && l.cast) continue;
    a.remove = true;
    a.solid = false;
    for (let i = 0; i < 5; i++) g.pop(a.x + 8, a.y + 8, 'puff', '#c9bca1');
  }
  g.setFlag(LESSON_FLAG, false);
  g.setFlag(COIL_FLAG, false);
  g.actors = g.actors.filter((a) => !a.remove);
  g.update0();
}
