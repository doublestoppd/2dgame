// The spin attack. A press of the strike button strikes at once, as ever. Kept
// down, light gathers at the wand, slowly; full, it rings, and letting go sends
// him round in a circle that hits everything about him. Then it needs a rest
// (`p.cd.spin`); the plain strike never does.

import { PLAYER } from '../core/config';
import type { InputTracker } from '../core/input';
import type { Facing } from '../core/movement';
import type { Game } from './game';
import type { PlayerState } from './player';

export const SPIN = {
  /** Seconds the button is down before light begins to gather (a plain press stays a plain press). */
  from: 0.3,
  /** ... and until it is full. */
  full: 1.25,
  /** Seconds the turn takes. */
  time: 0.34,
  /** Seconds of rest after it. */
  cd: 6,
  /** How far it reaches from the middle of him (pixels). */
  reach: 27,
  /** Times the damage of a plain strike. */
  power: 2.5,
};

/** How full the wand is, 0 to 1. */
export const spinCharge = (p: PlayerState): number => Math.max(0, Math.min(1, (p.charge - SPIN.from) / (SPIN.full - SPIN.from)));
/** Light is gathering, or he is turning: he keeps facing where he does. */
export const spinning = (p: PlayerState): boolean => p.spinT > 0 || p.charge > SPIN.from;

/** Nothing gathered, nothing turning (a fall, a roll, water, a scene). */
export function stopSpin(p: PlayerState): void {
  p.charge = p.spinT = 0;
  p.spun = null;
}

/** A blow knocks the gathered light out of the wand: he has to press again. (A turn already begun goes on.) */
export function breakCharge(g: Game): void {
  const p = g.p;
  if (p.charge > SPIN.from) {
    g.sfx.push('spin_lost');
    g.emit('fizzle', p.x + PLAYER.hitboxW / 2, p.y + PLAYER.hitboxH / 2, { kind: 'spin', who: 'hero' });
  }
  p.charge = 0;
}

const TURN: readonly Facing[] = ['down', 'right', 'up', 'left'];
const STEPS = ['spin_1', 'spin_2', 'spin_3'] as const;

/** One frame. True while he turns: nothing else is done with his hands. */
export function updateSpin(g: Game, dt: number, input: InputTracker, damage: number): boolean {
  const p = g.p;
  if (p.spinT > 0) {
    p.spinT = Math.max(0, p.spinT - dt);
    sweep(g, damage);
    // Once round, and he looks where he looked before.
    const at = TURN.indexOf(p.spinFrom);
    p.facing = p.spinT > 0 ? TURN[(at + 1 + Math.floor((1 - p.spinT / SPIN.time) * 4)) % 4]! : p.spinFrom;
    if (p.spinT <= 0) p.spun = null;
    return p.spinT > 0;
  }
  if (p.charge <= 0) return false;
  if (!input.isHeld('melee')) {
    const full = p.charge >= SPIN.full;
    p.charge = 0;
    if (!full) return false;
    p.spinT = SPIN.time;
    p.spinFrom = p.facing;
    p.spun = new Set();
    p.cd.spin = SPIN.cd;
    g.sfx.push('spin');
    g.emit('spin', p.x + PLAYER.hitboxW / 2, p.y + PLAYER.hitboxH / 2, { who: 'hero', power: 2, tx: SPIN.reach });
    sweep(g, damage);
    return true;
  }
  // (Still resting: the button may stay down, it begins when it can.)
  if ((p.cd.spin ?? 0) > 0) return false;
  const was = p.charge;
  p.charge = Math.min(SPIN.full, p.charge + dt);
  const third = (c: number): number => Math.floor(((c - SPIN.from) / (SPIN.full - SPIN.from)) * 3 + 1e-9);
  if (was < SPIN.full && p.charge >= SPIN.full) g.sfx.push('spin_full');
  else if (p.charge > SPIN.from && (was <= SPIN.from || third(p.charge) > third(was))) g.sfx.push(STEPS[Math.min(2, third(p.charge))]!);
  return false;
}

/** Everything within reach is hit once, and flies outwards. */
function sweep(g: Game, damage: number): void {
  const p = g.p;
  if (!p.spun) return;
  const cx = p.x + PLAYER.hitboxW / 2;
  const cy = p.y + PLAYER.hitboxH / 2 - 2;
  const room = g.rooms.length > 0 ? (g.room?.id ?? null) : undefined;
  for (const a of [...g.actors]) {
    if (a.off || a.dead || a.remove || p.spun.has(a) || (room !== undefined && a.room !== room)) continue;
    const nx = Math.max(a.x, Math.min(cx, a.x + a.w));
    const ny = Math.max(a.y, Math.min(cy, a.y + a.h));
    if (Math.hypot(nx - cx, ny - cy) > SPIN.reach) continue;
    p.spun.add(a);
    const dx = a.x + a.w / 2 - cx;
    const dy = a.y + a.h / 2 - cy;
    const l = Math.hypot(dx, dy) || 1;
    g.hitActor(a, { dmg: damage * SPIN.power, kx: (dx / l) * 200, ky: (dy / l) * 200, spell: null, kind: 'melee' });
  }
  for (const s of g.shots) {
    if (s.team !== 'enemy' || !s.reflect || Math.hypot(s.x - cx, s.y - cy) > SPIN.reach) continue;
    s.team = 'player';
    s.vx = -s.vx;
    s.vy = -s.vy;
    s.dmg = damage;
    g.emit('parry', s.x, s.y, { kind: s.kind, dx: Math.sign(s.vx), dy: Math.sign(s.vy), who: 'hero' });
  }
}
