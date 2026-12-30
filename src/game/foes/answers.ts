// How a creature answers him: blows, shots, looks. A strike lands in the very
// frame the button is pressed, so "jumps aside" has to happen here, in the hit
// itself: it was ready, the blow misses, it is somewhere else. It is ready again
// after `again` seconds, and never while it warns, strikes or is open.

import { TERRAIN } from '../../core/mapFormat';
import { angerAt } from '../echo';
import { FACE, type Game } from '../game';
import type { Actor, AnswerDef, Hit } from '../types';
import { codeOf } from './cast';
import { D, mover, say, target } from './parts';
import { noise, rise } from './life';
import { reach } from './shapes';
import { pushIce, thrown } from './spells';
import { leave } from './things';
import { heroX, heroY, midX, midY, struckGrip, worldOf } from './turns';

/** In the air, in the ground: blows, shots and bolts go on to what is behind it. */
export const untouched = (a: Actor, g: Game): boolean => a.def?.moves !== undefined && (a.d.air === true || a.d.under === true || a.d.hid === true || (a.def.ghost === true && g.revealT <= 0));

/**
 * Is it open by itself, whatever coat or shield it has: the glass turning over, the snake without its drums?
 * Asked in the moment of the blow, so that ice or a stun cannot close what he has just opened.
 */
export const openNow = (a: Actor, g: Game): boolean => a.def?.moves !== undefined && (Number(a.d.ajar ?? 0) > g.time || codeOf(a).open?.(a, g) === true);
/** Does a blow count double right now? */
export const softNow = (a: Actor, g: Game): boolean => Number(a.d.soft ?? 0) > g.time || (a.def?.moves !== undefined && codeOf(a).soft?.(a, g) === true);

/**
 * The first blow on one that posed as a statue, a door, a stump only finds it out: chips fly, it hops back and is
 * there. (A spell does what it always does.) True: that is what happened.
 */
export function unmask(a: Actor, g: Game, hit: Hit): boolean {
  if (a.d.mask !== true || hit.spell || hit.dmg >= a.hp + 10) return false;
  rise(a, g);
  a.d.met = true;
  g.sfx.push('clang');
  for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a), '~puff', a.def!.colors[0]);
  const d = Math.hypot(hit.kx, hit.ky) || 1;
  if (a.def!.speed > 0) back(a, g, hit.kx / d, hit.ky / d, 14, 0.18);
  a.d.cool = 0.3;
  a.inv = 0.2;
  return true;
}
/** Back along (ux, uy) by up to `far` pixels, or past him to the side: in short hops. False: no room. */
export function back(a: Actor, g: Game, ux: number, uy: number, far: number, time: number): boolean {
  const m = mover(a);
  // (It stands exactly where he does: any way will do.)
  if (Math.hypot(ux, uy) < 0.5) [ux, uy] = [-(D(a, 'side') || 1), 0];
  const s = (D(a, 'side') || 1) * 0.7071;
  let best = 0;
  for (const [x, y] of [[ux, uy], [(ux - uy) * s, (uy + ux) * s], [(ux + uy) * s, (uy - ux) * s], [-uy, ux], [uy, -ux]] as const) {
    const n = Math.hypot(x, y) || 1;
    const r = reach(a, g, x / n, y / n, far, m);
    if (r <= best + 4) continue;
    best = r;
    a.d.hx = x / n;
    a.d.hy = y / n;
  }
  if (best < Math.min(12, far)) return false;
  special(a, 'away', time);
  a.d.left = best;
  a.d.pace = best / time;
  return true;
}

/** Begin a special state: `name` is one of those below or of the creature's own `states`. */
export function special(a: Actor, name: string, seconds: number, pose = ''): void {
  a.state = 'special';
  a.t = 0;
  a.d.st = 0;
  a.d.sp = name;
  a.d.spT = seconds;
  a.d.spPose = pose;
  a.d.tele = false;
  a.d.z = 0;
}
const readyFor = (a: Actor, g: Game, x: AnswerDef): boolean =>
  g.time >= D(a, `no_${x.do}`) && (!x.is || Boolean(a.d[x.is])) && (!x.not || !a.d[x.not]) && a.frozen <= 0 && a.stun <= 0;
const spend = (a: Actor, g: Game, x: AnswerDef): void => { a.d[`no_${x.do}`] = g.time + (x.again ?? 1.6) + (x.time ?? 0); };
const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';

/** Does he look at it (within a quarter of a circle or so)? */
export function heLooks(a: Actor, g: Game): boolean {
  const f = FACE[g.p.facing];
  const dx = midX(a) - heroX(g);
  const dy = midY(a) - heroY(g);
  return (dx * f.x + dy * f.y) / (Math.hypot(dx, dy) || 1) > 0.65;
}
/** Does the blow come from the side it is turned to? */
export function fromFront(a: Actor, g: Game): boolean {
  const f = FACE[a.facing];
  return (heroX(g) - midX(a)) * f.x + (heroY(g) - midY(a)) * f.y > 0;
}

/** 14 pixels out of the way: to whichever side there is room, else back. */
function hop(a: Actor, g: Game, ux: number, uy: number): boolean {
  const m = mover(a);
  const s = D(a, 'side') || 1;
  for (const [x, y] of [[-uy * s, ux * s], [uy * s, -ux * s], [ux, uy]] as const) {
    if (reach(a, g, x, y, 16, m) < 12) continue;
    special(a, 'hop', 0.14);
    a.d.hx = x;
    a.d.hy = y;
    for (let i = 0; i < 3; i++) g.pop(midX(a), a.y + a.h, '~puff', '#e8e4d8');
    g.sfx.push('dodge');
    return true;
  }
  return false;
}
/** Runs from him, slower than he walks. */
export function flee(a: Actor, seconds: number, pose = ''): void {
  special(a, 'flee', seconds, pose);
}

/** The answers of the row, and of its own code, to a blow or a shot that would have hurt. True: it did nothing. */
export function foeAnswer(a: Actor, g: Game, hit: Hit): boolean {
  a.d.saw = true;
  // (Whoever struck at it, it knows now, whether the blow counted or not.)
  if (hit.by !== 'echo' && hit.dmg > 0) angerAt(a, g);
  if (codeOf(a).answer?.(a, g, hit) === true) return true;
  // Shut: whatever comes rings on it, spells as well.
  if (a.state === 'special' && a.d.sp === 'shut') {
    ring(a, g);
    return true;
  }
  if (hit.spell) return false;
  const kind = hit.kind === 'ranged' ? 'shot' : 'blow';
  const d = Math.hypot(hit.kx, hit.ky) || 1;
  for (const x of a.def!.answer ?? []) {
    if (x.to !== kind || !free(a) || !readyFor(a, g, x) || (x.front && !fromFront(a, g))) continue;
    if (x.do === 'hop' && hop(a, g, hit.kx / d, hit.ky / d)) {
      spend(a, g, x);
      return true;
    }
    if (x.do === 'shut') {
      spend(a, g, x);
      special(a, 'shut', x.time ?? 0.8, x.pose ?? 'shut');
      ring(a, g);
      return true;
    }
    if (x.do === 'swallow') {
      spend(a, g, x);
      special(a, 'full', x.time ?? 0.7, x.pose ?? 'full');
      g.sfx.push('stuck');
      return true;
    }
  }
  return false;
}
function ring(a: Actor, g: Game): void {
  g.sfx.push('clang');
  if (g.time - D(a, 'rang') > 0.2) {
    a.d.rang = g.time;
    g.play('fx:clank', midX(a), midY(a), 0.25);
  }
}
/** It was hurt (called by Game.damage): it wakes, runs, plays dead, and the grip loosens. */
export function foeHurt(a: Actor, g: Game, kx: number, ky: number): void {
  a.d.saw = true;
  const hit = { dmg: 1, kx, ky, spell: g.blow?.spell ?? null, kind: 'melee' as const };
  if (hit.spell === 'telekinesis') thrown(a, hit);
  else pushIce(a, hit);
  noise(g, midX(a), midY(a), 60);
  a.d.asleep = a.d.mask = false;
  struckGrip(g, a);
  if (a.hp > 0) say(a, g, 'hit');
  if (a.state === 'special' && a.d.sp === 'dead') return flee(a, 1.4);
  if (enough(a, g, kx, ky)) return;
  if (a.hp <= 0 || (!free(a) && a.state !== 'rest')) return;
  for (const x of a.def!.answer ?? []) {
    if (x.to !== 'hurt' || (x.do === 'dead' && a.ent === null) || !readyFor(a, g, x)) continue;
    spend(a, g, x);
    if (x.do === 'flee') flee(a, x.time ?? 2, x.pose);
    else if (x.do === 'dead') special(a, 'dead', Math.min(2, x.time ?? 2), x.pose ?? 'dead');
    else if (x.do === 'shut') special(a, 'shut', x.time ?? 0.8, x.pose ?? 'shut');
    else continue;
    return;
  }
}
/** Blows of his in one go before it springs out of his reach. */
const ENOUGH = 3;
/**
 * Three blows without a pause and it leaps back, and its next move begins there: nobody dies before he has shown what
 * he can do. Not in ice, not stunned, not while a blow counts double, and not one whose coat has just been opened.
 */
function enough(a: Actor, g: Game, kx: number, ky: number): boolean {
  if (g.blow?.spell) return false;
  a.d.blows = g.time - D(a, 'blowT') < 1 ? D(a, 'blows') + 1 : 1;
  a.d.blowT = g.time;
  const def = a.def!;
  if (D(a, 'blows') < ENOUGH || a.hp <= 0 || def.armor || def.faceShield || def.speed <= 0) return false;
  if ((!free(a) && a.state !== 'rest' && a.state !== 'windup') || a.d.on || a.frozen > 0 || a.stun > 0 || softNow(a, g) || openNow(a, g)) return false;
  const d = Math.hypot(kx, ky) || 1;
  a.d.blows = 0;
  if (!back(a, g, kx / d, ky / d, 30, 0.24)) return false;
  a.kx = a.ky = 0;
  Object.assign(a.d, { cool: 0, sprung: true, tried: false });
  g.sfx.push('dodge');
  return true;
}
/** It has fallen (called by Game.kill). */
export function foeFell(a: Actor, g: Game): void {
  const w = worldOf(g);
  w.fell++;
  daunt(a, g, w.fell);
  say(a, g, 'die');
  const left = a.def!.leave;
  // (Not out of the ice, not over the rim, and nothing it had already lost.)
  if (left && a.frozen <= 0 && a.hp > -99 && a.d.naked !== true) {
    const t = leave(g, left.thing, midX(a), a.y + a.h - 4, left.life);
    const d = Math.hypot(midX(a) - heroX(g), midY(a) - heroY(g)) || 1;
    Object.assign(t.d, { dx: (midX(a) - heroX(g)) / d, dy: (midY(a) - heroY(g)) / d });
  }
}
/** The last small one of three or more stops short for a moment. Then it runs, or it pulls itself together. */
function daunt(a: Actor, g: Game, fell: number): void {
  if (fell < 2 || a.ent === null) return;
  const left = g.actors.filter((o) => o !== a && o.type === 'enemy' && !o.dead && !o.off && !o.remove && o.room === a.room && (g.rooms.length > 0 || Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) < 160));
  const o = left[0];
  if (left.length !== 1 || !o?.def?.moves || !o.def.light || o.def.armor || o.def.speed <= 0 || o.ent === null || o.d.met !== true || !(free(o) || (o.state === 'special' && o.d.sp === 'duck')) || o.d.hid === true || o.d.on || o.d.daunted === true) return;
  o.d.daunted = true;
  special(o, 'daunt', 1.5, 'rest');
  g.pop(midX(o) + 4, o.y - 6, '~spark', '#bfe0ea');
}
/** Looked at from near: plays dead, shuts. Called while it is free. */
export function foeSeen(a: Actor, g: Game, dist: number): boolean {
  if (a.d.on) return false;
  for (const x of a.def!.answer ?? []) {
    // (Whoever was called by a guardian does not play dead.)
    if (x.to !== 'look' || (x.do === 'dead' && a.ent === null) || dist > (x.near ?? 26) || !readyFor(a, g, x) || !heLooks(a, g)) continue;
    spend(a, g, x);
    special(a, x.do, Math.min(x.do === 'dead' ? 2 : 9, x.time ?? 1.5), x.pose ?? x.do);
    return true;
  }
  return false;
}
/** A shot is about to touch it: does it jump over? (Asked by Game.updateShots before the shot counts.) */
export function slips(a: Actor, g: Game, shot: { vx: number; vy: number; spell: string | null }): boolean {
  if (!a.def?.moves) return false;
  if (a.state === 'special' && a.d.sp === 'over') return true;
  for (const x of a.def.answer ?? []) {
    if (x.do !== 'over' || shot.spell || !free(a) || !readyFor(a, g, x)) continue;
    spend(a, g, x);
    special(a, 'over', 0.35, x.pose ?? '');
    g.sfx.push('dodge');
    return true;
  }
  return false;
}
/** Out over the rim: it is gone, and what it carried lies on the edge. */
export function overEdge(a: Actor, g: Game): void {
  a.d.teeter = false;
  g.sfx.push('fall');
  a.hp = -99;
  g.kill(a);
}
/** The ground ahead drops away? */
export const dropAhead = (a: Actor, g: Game, ux: number, uy: number): boolean => {
  const k = g.terrainAtPx(midX(a) + ux * (a.w / 2 + 5), midY(a) + uy * (a.h / 2 + 5));
  return k === TERRAIN.pit || k === TERRAIN.lava || (k === TERRAIN.deep && a.def?.swims !== true);
};

/** One frame of a special state. True: it is over. */
export function specialStep(a: Actor, g: Game, dt: number, walk: (vx: number, vy: number, speed: number) => boolean): boolean {
  const name = String(a.d.sp);
  const own = codeOf(a).states?.[name];
  if (own) return own(a, g, dt);
  const over = a.t >= D(a, 'spT');
  if (name === 'hop') {
    g.move(a, D(a, 'hx') * 110 * dt, D(a, 'hy') * 110 * dt, mover(a), a);
    a.d.z = Math.sin(Math.min(1, a.t / 0.14) * Math.PI) * 4;
  } else if (name === 'away') {
    const n = Math.min(D(a, 'pace') * dt, D(a, 'left'));
    a.d.left = D(a, 'left') - n;
    g.move(a, D(a, 'hx') * n, D(a, 'hy') * n, mover(a), a);
    a.d.z = Math.abs(Math.sin((a.t / D(a, 'spT')) * Math.PI * Math.max(1, Math.round(D(a, 'spT') / 0.28)))) * (a.w >= 15 ? 6 : 4);
  } else if (name === 'over') a.d.z = Math.sin(Math.min(1, a.t / 0.35) * Math.PI) * 12;
  else if (name === 'flee') {
    const to = target(a, g);
    // It stumbles for a moment every two seconds: then he has it.
    const trips = a.t % 2 > 1.6;
    a.d.trips = trips;
    if (!trips) {
      let [vx, vy] = [-to.ux, -to.uy];
      // In a corner it slips out along the wall.
      if (D(a, 'turnT') > 0) {
        a.d.turnT = D(a, 'turnT') - dt;
        [vx, vy] = [D(a, 'hx'), D(a, 'hy')];
      }
      if (walk(vx, vy, Math.min(54, Math.max(38, (a.def?.speed ?? 30) * 1.7))) && D(a, 'turnT') <= 0) {
        const s = g.rand() < 0.5 ? 1 : -1;
        a.d.hx = -to.uy * s;
        a.d.hy = to.ux * s;
        a.d.turnT = 0.5;
      }
    }
  } else if (name === 'roll') {
    const r = g.move(a, D(a, 'hx') * 130 * dt, D(a, 'hy') * 130 * dt, mover(a), a);
    if (r.hitX || r.hitY) {
      if (dropAhead(a, g, D(a, 'hx'), D(a, 'hy')) && a.def?.light) {
        overEdge(a, g);
        return false;
      }
      a.stun = Math.max(a.stun, 0.8);
      a.d.z = 0;
      return true;
    }
  } else if (name === 'full' && over) {
    // Back on the line it came from: never stronger than his own shot.
    const to = target(a, g);
    g.shoot({ x: midX(a) + to.ux * 6, y: midY(a) + to.uy * 6, vx: to.ux * 55, vy: to.uy * 55, dmg: 1, kind: 'orb', reflect: true, life: 2 });
    g.sfx.push('enemy_shot');
  }
  if (over) a.d.z = 0;
  if (over && name === 'daunt') {
    if (a.def?.timid === true || Math.round(a.homeX + a.homeY) % 3 === 0) {
      flee(a, 3);
      return false;
    }
    // Quicker from now on, and longer open for it.
    Object.assign(a.d, { brave: true, haste: 1.35, hasteT: 99 });
  }
  return over;
}
