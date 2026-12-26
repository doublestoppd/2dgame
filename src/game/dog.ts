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
  ahead?: { way: unknown; at: number; wait: number } | undefined;
  /** Digging here right now. */
  dig?: { x: number; y: number } | null;
  /** Pointing at something buried nearby: seconds until the next whine. */
  sniff?: number;
  /** Seconds since the hero last took a step. */
  still?: number;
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

/** Do the two pictures (16 x 16 each) lie over each other? */
const covers = (g: Game, d: DogState): boolean => Math.abs(d.x + 2 - g.p.x) < 12 && Math.abs(d.y - 2 - g.p.y) < 12;

/** Where he sits down: the nearest free spot beside the hero, never the one the hero is looking at, and wholly in the picture. */
function heel(g: Game, d: DogState): { x: number; y: number } | null {
  const p = g.p;
  const r = g.screens ? g.room : null;
  let best: { x: number; y: number } | null = null;
  let score = Infinity;
  for (const [ox, oy] of [[-17, 0], [17, 0], [0, 15], [0, -15]] as const) {
    const f = FACE[p.facing];
    if (ox * f.x + oy * f.y > 0) continue;
    const x = p.x + ox - 2;
    const y = p.y + oy + 2;
    if (r && (x < r.x + 2 || x + 12 > r.x + r.w - 2 || y < r.y + 8 || y + 8 > r.y + r.h - 1)) continue;
    if (g.blocked(x, y, 12, 8, p.swim ? 'player' : 'ground') || (!p.swim && g.terrainAtPx(x + 6, y + 4) === TERRAIN.deep)) continue;
    const far = Math.hypot(x - d.x, y - d.y);
    if (far < score) {
      score = far;
      best = { x, y };
    }
  }
  return best;
}

export function updateDog(g: Game, d: DogState, dt: number): void {
  const p = g.p;
  const last = d.trail[d.trail.length - 1];
  if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 4) d.trail.push({ x: p.x, y: p.y });
  if (d.trail.length > 400) d.trail.shift();
  const dist = Math.hypot(p.x - d.x, p.y - d.y);
  d.moving = false;
  if (d.dig) {
    d.x = d.dig.x;
    d.y = d.dig.y;
    d.moving = true;
    d.sit = false;
    d.anim += dt * 2;
    return;
  }
  // (On the first morning there is only one thing on his mind.)
  if (!dogWay(g) && point(g, d, dt)) return;
  // Left far behind (teleport, fall), or standing over a drop (a bridge faded under him, the hero Blinked across a gap): he is at the hero's side at once.
  const under = g.terrainAtPx(d.x + 6, d.y + 4);
  if (dist > 160 || under === TERRAIN.pit || under === TERRAIN.lava) {
    placeDog(g, d);
    return;
  }
  if (leadOn(g, d, dt)) return;
  // On the overworld he does not stop half out of the picture when the hero has just walked into the next screen.
  const r = g.screens ? g.room : null;
  const halfOut = r !== null && dist > 6 && (d.x < r.x + 2 || d.x + 12 > r.x + r.w - 2 || d.y < r.y + 2 || d.y + 8 > r.y + r.h - 2);
  if (dist <= FOLLOW_DIST && !halfOut) {
    makeRoom(g, d, dt);
    if (d.trail.length > 12) d.trail.splice(0, d.trail.length - 12);
    // He does not stop on top of the hero: as soon as the hero stands still he goes and sits beside him.
    d.still = p.moving ? 0 : (d.still ?? 0) + dt;
    if (d.still > 0.15 && covers(g, d) && !g.script.active && walkTo(d, heel(g, d), 60, dt)) return;
    d.anim = 0;
    return;
  }
  if (halfOut && dist <= FOLLOW_DIST * 2 && walkTo(d, heel(g, d), 80, dt)) {
    d.trail = [];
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
  const plan = dogWay(g);
  const way = plan?.map(([x, y]) => ({ x: x * 16 + 2, y: y * 16 + 4 }));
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
    return { ...way[way.length - 1]! };
  };
  const hero = along(g.p.x, g.p.y);
  if (hero.off > LEAD.stray) {
    d.ahead = undefined;
    return false;
  }
  // (A new way begins where he is.)
  if (d.ahead?.way !== plan) d.ahead = undefined;
  const s = (d.ahead ??= { way: plan, at: along(d.x, d.y).at, wait: 0 });
  const want = Math.min(total, hero.at + LEAD.ahead);
  if (want > s.at) s.at = Math.min(want, s.at + LEAD.speed * dt);
  const to = point(s.at);
  // He never runs out of the picture: at its edge he waits, in full view, until the hero follows.
  const r = g.screens ? g.room : null;
  if (r) {
    to.x = Math.max(r.x + 4, Math.min(r.x + r.w - 16, to.x));
    to.y = Math.max(r.y + 10, Math.min(r.y + r.h - 12, to.y));
  }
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

/** One step toward a spot. False when there is none, or he is there. */
function walkTo(d: DogState, spot: { x: number; y: number } | null, speed: number, dt: number): boolean {
  if (!spot) return false;
  const dx = spot.x - d.x;
  const dy = spot.y - d.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return false;
  const step = Math.min(len, speed * dt);
  d.x += (dx / len) * step;
  d.y += (dy / len) * step;
  d.moving = true;
  d.sit = false;
  d.anim += dt;
  if (len > 2) d.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  return true;
}

/** Something is here that no eye can see: he stops, looks straight at it and wonders. Revelation shows what he means. */
function wonder(g: Game, d: DogState, dt: number): boolean {
  const it = g.revealT > 0 ? undefined : g.actors.find((a) => (a.type === 'chest' || a.type === 'pickup') && a.props.hidden === true && !a.remove && !g.flags.has(`got.${g.map.id}.${a.id}`) && (!g.room || a.room === g.room.id) && Math.hypot(a.x + 8 - g.p.x - 5, a.y + 8 - g.p.y - 4) < 60);
  if (!it) {
    d.sniff = 0;
    return false;
  }
  d.sniff = (d.sniff ?? 0) - dt;
  if (d.sniff <= 0) {
    d.sniff = 4;
    g.sfx.push('bark');
    g.pop(d.x + 6, d.y - 12, 'text', '#b5e48c', '?');
  }
  // For a moment he will not come along.
  if (d.sniff < 2.6) return false;
  const dx = it.x - d.x;
  const dy = it.y - d.y;
  d.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  d.moving = false;
  d.anim = 0;
  return true;
}

/** Something is buried within his nose's reach: he goes to it, stops and points, and whines now and then. */
function point(g: Game, d: DogState, dt: number): boolean {
  if (g.dungeonId !== '' || g.p.swim) return false;
  const spot = g.actors.find((a) => a.type === 'dig' && a.frame === 0 && !a.off && Math.hypot(a.x + 8 - g.p.x - 5, a.y + 8 - g.p.y - 4) < 44 + g.ring('nose'));
  if (!spot || (g.room && spot.room !== g.room.id)) {
    if (!spot) return wonder(g, d, dt);
    d.sniff = 0;
    return false;
  }
  // He stands beside the spot, on whichever side he came from.
  const side = d.x + 6 < spot.x + 8 ? -1 : 1;
  const dx = spot.x + 2 + side * 12 - d.x;
  const dy = spot.y + 4 - d.y;
  const len = Math.hypot(dx, dy);
  const step = 80 * dt;
  if (len > step + 0.5) {
    const nx = d.x + (dx / len) * step;
    const ny = d.y + (dy / len) * step;
    if (g.terrainAtPx(nx + 6, ny + 4) === TERRAIN.solid) return false;
    d.x = nx;
    d.y = ny;
    d.moving = true;
    d.sit = false;
    d.anim += dt;
    d.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  } else {
    d.facing = side < 0 ? 'right' : 'left';
    d.anim = 0;
    d.sniff = (d.sniff ?? 0) - dt;
    if (d.sniff <= 0) {
      d.sniff = 2.6;
      g.sfx.push('bark');
      g.pop(d.x + 6, d.y - 12, 'text', '#f9d77a', '!');
    }
  }
  d.trail = [];
  return true;
}

/** Talk to the dog when the player faces him: he must be ahead, within reach, and not off to one side. */
export function interactDog(g: Game, d: DogState): boolean {
  if (!SCRIPTS.dog_talk || !dogAhead(g, d)) return false;
  g.run('dog_talk');
  return true;
}

export function dogAhead(g: Game, d: DogState): boolean {
  const p = g.p;
  // Centre of the dog (he is drawn about 12 x 8) against the centre of the hero.
  const dx = d.x + 6 - (p.x + PLAYER.hitboxW / 2);
  const dy = d.y + 4 - (p.y + PLAYER.hitboxH / 2);
  const f = FACE[p.facing];
  const along = dx * f.x + dy * f.y;
  const across = Math.abs(dx * f.y) + Math.abs(dy * f.x);
  // (He sits anywhere within 18 px, often at a diagonal, so the reach is generous to the side.)
  return along >= 4 && along <= 22 && across <= 14;
}
