// The dog companion: follows by a breadcrumb trail, never blocks or takes
// damage, swims along, and waits outside dungeons (he is simply not created
// on dungeon maps). Talking to him runs the "dog_talk" script.

import { PLAYER } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { SCRIPTS } from './data';
import { FACE, type Game } from './game';

export interface DogState {
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  anim: number;
  trail: { x: number; y: number }[];
  sit: boolean;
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
  if (dist <= FOLLOW_DIST) {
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
