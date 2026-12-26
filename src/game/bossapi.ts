// Registry + helpers for bosses and minibosses. Each boss lives in its own
// file under src/game/bosses/ and calls registerBoss(). A boss is an Actor
// of type "boss"; the engine handles its health bar, room lock, defeat,
// rift closure and relic. The boss file only describes how it fights.

import { PLAYER, VIEW_H, VIEW_W } from '../core/config';
import { mark } from './echo';
import type { Game } from './game';
import type { Actor, BossDef } from './types';

export const BOSSES: Record<string, BossDef> = {};

export function registerBoss(id: string, def: BossDef): void {
  BOSSES[id] = def;
}

/**
 * Unit vector from the actor's centre to the one it goes for (the hero, or his echo), plus distance.
 * For moving and aiming only: what decides whether the hero is hurt asks `aimHero` (echo.ts).
 */
export function aim(a: Actor, g: Game): { x: number; y: number; dist: number } {
  const to = mark(a, g);
  const dx = to.x - (a.x + a.w / 2);
  const dy = to.y - (a.y + a.h / 2);
  const dist = Math.hypot(dx, dy) || 1;
  return { x: dx / dist, y: dy / dist, dist };
}

/**
 * Is the boss's whole body on the hero's screen? In a room larger than one screen a boss must not
 * begin an attack while this is false, unless the warning is drawn around the hero himself.
 */
export function inView(a: Actor, g: Game): boolean {
  return a.x >= g.cam.x && a.x + a.w <= g.cam.x + VIEW_W && a.y >= g.cam.y && a.y + a.h <= g.cam.y + VIEW_H;
}

/** Fire `n` shots in a ring from a point. */
export function ringShots(g: Game, x: number, y: number, n: number, speed: number, opts: { dmg?: number; kind?: string; life?: number; offset?: number; reflect?: boolean } = {}): void {
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + (opts.offset ?? 0);
    g.shoot({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg: opts.dmg ?? 1, kind: opts.kind ?? 'orb', life: opts.life ?? 2, reflect: opts.reflect ?? false });
  }
}

/** Change state and restart its timer. */
export function go(a: Actor, state: string): void {
  a.state = state;
  a.t = 0;
}

/** Hurt the player if they overlap a rectangle. */
export function touch(g: Game, x: number, y: number, w: number, h: number, dmg: number): boolean {
  const p = g.p;
  if (p.x < x + w && p.x + PLAYER.hitboxW > x && p.y < y + h && p.y + PLAYER.hitboxH > y) {
    g.hurt(dmg, x + w / 2, y + h / 2);
    return true;
  }
  return false;
}
