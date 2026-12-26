// The dog companion: follows by a breadcrumb trail, never blocks or takes
// damage, swims along, and waits outside dungeons (he is simply not created
// on dungeon maps). Talking to him runs the "dog_talk" script.

import { PLAYER } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { SCRIPTS } from './data';
import { FACE, type Game } from './game';
import { dogWay } from './opening';

export interface DogState {
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  anim: number;
  trail: { x: number; y: number }[];
  sit: boolean;
  /** Running ahead of the hero: how far along the way he is (in pixels), and how long he has waited. */
  ahead?: { at: number; wait: number } | undefined;
}

export function newDog(): DogState {
  return { x: 0, y: 0, facing: 'down', moving: false, anim: 0, trail: [], sit: true };
}

export function placeDog(g: Game, d: DogState): void {
  // Sit beside the hero (first free side), not on top of them.
  d.x = g.p.x - 2;
  d.y = g.p.y + 2;
  // Dry ground first; with none about he treads water beside a swimming hero ('dodge' refuses walls, pits and lava).
  search: for (const mover of ['ground', 'dodge'] as const) {
    for (const [ox, oy] of [[-14, 0], [14, 0], [0, 12], [0, -12]] as const) {
      if (!g.blocked(g.p.x + ox, g.p.y + oy, 10, 8, mover)) {
        d.x = g.p.x + ox - 2;
        d.y = g.p.y + oy + 2;
        break search;
      }
    }
  }
  d.trail = [];
  d.sit = g.terrainAtPx(d.x + 6, d.y + 4) !== TERRAIN.deep;
}

const FOLLOW_DIST = 18;

export function updateDog(g: Game, d: DogState, dt: number): void {
  const p = g.p;
  const last = d.trail[d.trail.length - 1];
  if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 4) d.trail.push({ x: p.x, y: p.y });
  if (d.trail.length > 400) d.trail.shift();
  const dist = Math.hypot(p.x - d.x, p.y - d.y);
  d.moving = false;
  // Left far behind (teleport, fall), or standing over a drop (a bridge faded under him, the hero Blinked across a gap): he is at the hero's side at once.
  const under = g.terrainAtPx(d.x + 6, d.y + 4);
  if (dist > 160 || under === TERRAIN.pit || under === TERRAIN.lava) {
    placeDog(g, d);
    return;
  }
  if (leadOn(g, d, dt)) return;
  if (dist <= FOLLOW_DIST) {
    makeRoom(g, d, dt);
    if (d.trail.length > 12) d.trail.splice(0, d.trail.length - 12);
    d.anim = 0;
    return;
  }
  d.sit = false;
  const target = d.trail[0] ?? { x: p.x, y: p.y };
  const dx = target.x - d.x;
  const dy = target.y - d.y;
  const len = Math.hypot(dx, dy);
  const speed = dist > 60 ? 110 : 70;
  if (len < speed * dt + 1) {
    d.trail.shift();
  } else {
    d.x += (dx / len) * speed * dt;
    d.y += (dy / len) * speed * dt;
    d.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    d.moving = true;
    d.anim += dt;
  }
}

/** Nobody wants a dog on his feet: standing where somebody else stands, he shuffles aside. */
function makeRoom(g: Game, d: DogState, dt: number): void {
  for (const a of g.actors) {
    if (a.type !== 'npc' || a.off || a.remove) continue;
    const dx = d.x + 6 - (a.x + a.w / 2);
    const dy = d.y + 4 - (a.y + a.h / 2);
    if (Math.abs(dx) > 13 || Math.abs(dy) > 9) continue;
    const step = (dx < 0 ? -1 : 1) * 40 * dt;
    if (g.terrainAtPx(d.x + 6 + Math.sign(step) * 8, d.y + 4) === TERRAIN.floor) d.x += step;
    return;
  }
}

/** How far ahead he runs, how far he lets the hero stray from the way before he comes back to him. */
const LEAD = { ahead: 46, stray: 60, speed: 88 };

/**
 * On the first morning he knows where they are going: he runs ahead along the way, waits for the
 * hero, and barks at the water once he is there. False when he should follow as usual.
 */
function leadOn(g: Game, d: DogState, dt: number): boolean {
  const way = dogWay(g)?.map(([x, y]) => ({ x: x * 16 + 2, y: y * 16 + 4 }));
  if (!way) {
    d.ahead = undefined;
    return false;
  }
  // The point of the way nearest to somebody: how far along it is, and how far off.
  const along = (x: number, y: number): { at: number; off: number } => {
    let best = { at: 0, off: Infinity };
    let sum = 0;
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1]!;
      const b = way[i]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const k = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (len * len)));
      const off = Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y);
      if (off < best.off) best = { at: sum + len * k, off };
      sum += len;
    }
    return best;
  };
  const total = way.slice(1).reduce((n, b, i) => n + Math.hypot(b.x - way[i]!.x, b.y - way[i]!.y), 0);
  const point = (at: number): { x: number; y: number } => {
    let left = at;
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1]!;
      const b = way[i]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (left <= len) return { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len };
      left -= len;
    }
    return way[way.length - 1]!;
  };
  const hero = along(g.p.x, g.p.y);
  if (hero.off > LEAD.stray) {
    d.ahead = undefined;
    return false;
  }
  const s = (d.ahead ??= { at: along(d.x, d.y).at, wait: 0 });
  const want = Math.min(total, hero.at + LEAD.ahead);
  if (want > s.at) s.at = Math.min(want, s.at + LEAD.speed * dt);
  const to = point(s.at);
  const dx = to.x - d.x;
  const dy = to.y - d.y;
  const len = Math.hypot(dx, dy);
  d.trail = [];
  if (len > 1.5) {
    const step = Math.min(len, LEAD.speed * 1.25 * dt);
    d.x += (dx / len) * step;
    d.y += (dy / len) * step;
    d.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    d.moving = true;
    d.sit = false;
    d.anim += dt;
    s.wait = 0;
    return true;
  }
  d.anim = 0;
  // There, or waiting: he looks back at the hero (at the spot itself, at the water), and barks when it takes too long.
  const there = s.at >= total - 1 && dogWay(g)!.length > 2;
  const hx = g.p.x - d.x;
  const hy = g.p.y - d.y;
  d.facing = there && Math.hypot(hx, hy) < 40 ? 'left' : Math.abs(hx) > Math.abs(hy) ? (hx < 0 ? 'left' : 'right') : hy < 0 ? 'up' : 'down';
  const was = s.wait;
  s.wait += dt;
  const beat = 5;
  if (Math.floor(s.wait / beat) > Math.floor(was / beat) || (there && was === 0)) {
    g.script.poses.set('dog', { name: 'bark', rate: 6, at: g.time });
    g.sfx.push('bark');
  } else if (s.wait % beat > 0.7) g.script.poses.delete('dog');
  return true;
}

/** Talk to the dog when the player faces him: he must be ahead, within reach, and not off to one side. */
export function interactDog(g: Game, d: DogState): boolean {
  const p = g.p;
  if (!SCRIPTS.dog_talk) return false;
  // Centre of the dog (he is drawn about 12 x 8) against the centre of the hero.
  const dx = d.x + 6 - (p.x + PLAYER.hitboxW / 2);
  const dy = d.y + 4 - (p.y + PLAYER.hitboxH / 2);
  const f = FACE[p.facing];
  const along = dx * f.x + dy * f.y;
  const across = Math.abs(dx * f.y) + Math.abs(dy * f.x);
  // (He sits anywhere within 18 px, often at a diagonal, so the reach is generous to the side.)
  if (along < 4 || along > 22 || across > 14) return false;
  g.run('dog_talk');
  return true;
}
