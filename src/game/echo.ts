// Echo, the eighth spell: he leaves an echo of himself where he stands, and it
// strikes when he strikes. One place for its rules: where it can stand, what
// takes it away, who goes for it, and the ways that stay open behind him.
//
// It has health: half of his at the cast. What hurts him hurts it (harm.ts);
// his rings do nothing for it, and nothing moves it from its place.
//
// Maps need nothing for it: plates, blocks, doors and creatures ask here.
// Guardians ask `mark` where to aim (see BossDef.echo in types.ts for how long
// an echo draws them) and hurt through `g.harm`.

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { BOSSES } from './bossapi';
import { FACE, overlap, type Game } from './game';
import { meleeDamage } from './player';
import type { Actor, BossDef } from './types';

export interface Echo {
  /** Hitbox top-left, as the hero's. */
  x: number;
  y: number;
  facing: Facing;
  room: string | null;
  /** Seconds it has stood. */
  t: number;
  /** The raft it was left on; and where that raft lay when the wind took it away with nobody but the echo aboard. */
  raft: Actor | null;
  raftFrom: { x: number; y: number } | null;
  /** Seconds left of its strike (for the picture). */
  swing: number;
  /** Half-hearts left, and how many it began with. */
  hp: number;
  maxHp: number;
  /** Seconds until something can hurt it again. */
  inv: number;
  /** Seconds it has stood in poison since that last hurt it. */
  poison: number;
  /** The way the last blow pushed (unit vector): it shivers that way and stays where it is. */
  hitX: number;
  hitY: number;
}
/** `broken`: its health is gone. */
export type Gone = 'recast' | 'left' | 'ground' | 'gate' | 'broken' | 'spent';

/** How long a creature he has hurt comes for him, whatever stands about (or until he casts a new echo). */
export const ANGER = 4;
/** An echo draws a guardian for `time` seconds, then until its move is over (`finish` at most). Then it sees through every echo for `wary`. */
export const BOSS_LURE = { time: 3, finish: 2, wary: 10 };
/** Half of his health as it is now, in half-hearts, rounded up. */
export const echoHealth = (hp: number): number => Math.max(1, Math.ceil(hp / 2));
/** Seconds after a blow in which nothing hurts it (as with him), seconds between two bites of poison, and seconds until he can cast again when it breaks. */
export const ECHO_HURT = { pause: 1, poison: 1, wait: 2 };
/** Seconds of the cast pose. */
export const ECHO_POSE = 0.25;
const SWING = 0.18;

const HALF_W = PLAYER.hitboxW / 2;
const HALF_H = PLAYER.hitboxH / 2;
type Spot = { x: number; y: number };
const mid = (o: Spot): Spot => ({ x: o.x + HALF_W, y: o.y + HALF_H });
const inside = (p: Spot, a: Actor): boolean => p.x >= a.x && p.x < a.x + a.w && p.y >= a.y && p.y < a.y + a.h;
const raftAt = (g: Game, p: Spot): Actor | null => g.actors.find((a) => a.type === 'raft' && !a.off && !a.remove && inside(p, a)) ?? null;
const holds = (k: number): boolean => k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice || k === TERRAIN.poison;

/** The middle of the echo in this room, or null. */
export function echoAt(g: Game): Spot | null {
  return g.echo ? mid(g.echo) : null;
}

// ------------------------------------------------------------ come and go
/** He leaves an echo where he stands. False: not here, not now (no cooldown is spent). */
export function castEcho(g: Game): boolean {
  const p = g.p;
  if (p.swim || p.fallT > 0 || p.dodgeT > 0 || p.hop || p.dead || p.kx !== 0 || p.ky !== 0) return false;
  // (The one scene in which he casts is the one that shows him how.)
  if (g.script.active && !g.script.lesson) return false;
  const c = mid(p);
  // (With a foot on a raft he means the raft: the echo steps aboard.)
  const raft = raftAt(g, c) ?? footOn(g, p);
  if (!raft && !holds(g.terrainAtPx(c.x, c.y))) return false;
  dropEcho(g, 'recast');
  const at = raft ? { x: clamp(p.x, raft.x + 2, raft.x + raft.w - PLAYER.hitboxW - 2), y: clamp(p.y, raft.y + 2, raft.y + raft.h - PLAYER.hitboxH - 2) } : { x: p.x, y: p.y };
  if (raft && inside(c, raft)) [at.x, at.y] = [p.x, p.y];
  g.echo = { ...at, facing: p.facing, room: g.room?.id ?? null, t: 0, raft, raftFrom: null, swing: 0, hp: echoHealth(g.save.hp), maxHp: echoHealth(g.save.hp), inv: 0, poison: 0, hitX: 0, hitY: 0 };
  if (raft) {
    aboard.set(g.echo, { x: at.x - raft.x, y: at.y - raft.y });
    raft.d.boardAt = g.time;
    g.sfx.push('creak');
  }
  // Whoever was after him looks at what is new: the last thing done is the one that counts. (Guardians have a rule of their own.)
  for (const a of g.actors) if (a.type !== 'boss' && a.room === g.echo.room) a.d.angry = 0;
  const f = FACE[p.facing];
  g.emit('echo_cast', c.x, c.y, { kind: p.facing, dx: f.x, dy: f.y, who: 'hero' });
  return true;
}
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** A raft lying still with one of his feet on it: 3 pixels or more. */
const footOn = (g: Game, p: Spot): Actor | null => g.actors.find((a) => a.type === 'raft' && !a.off && !a.remove && !a.d.vx && !a.d.vy && overlap(p.x, p.y, PLAYER.hitboxW, PLAYER.hitboxH, a.x + 3, a.y + 3, a.w - 6, a.h - 6)) ?? null;
/** Where on its raft an echo stands. */
const aboard = new WeakMap<Echo, Spot>();

/** People talk, a guardian falls: it stands still and shows it. */
export function calmEcho(g: Game): void {
  if (!g.echo) return;
  g.echo.swing = 0;
  g.echo.t = Math.max(g.echo.t, 1);
}

export function dropEcho(g: Game, why: Gone): void {
  const e = g.echo;
  if (!e) return;
  g.echo = null;
  const c = mid(e);
  const f = FACE[e.facing];
  const h = mid(g.p);
  g.emit('echo_gone', c.x, c.y, { kind: why, dx: f.x, dy: f.y, tx: h.x, ty: h.y, who: 'thing' });
  // A raft that sailed off with nobody but the echo comes back to where the wind took it from.
  const r = e.raft;
  if (r && !r.remove && e.raftFrom && !inside(h, r)) {
    r.x = e.raftFrom.x;
    r.y = e.raftFrom.y;
    r.d.vx = r.d.vy = 0;
  }
}

/** Something hurts it: the same half-hearts as him. (Call `g.harm`, which asks for both of them.) */
export function hurtEcho(g: Game, dmg: number, fromX: number, fromY: number): void {
  const e = g.echo;
  if (!e || e.inv > 0 || dmg <= 0 || g.script.active || g.mode !== 'play' || g.fade || g.cheats.invincible) return;
  const c = mid(e);
  const l = Math.hypot(c.x - fromX, c.y - fromY);
  [e.hitX, e.hitY] = l > 0 ? [(c.x - fromX) / l, (c.y - fromY) / l] : [0, 1];
  e.hp = Math.max(0, e.hp - dmg);
  if (e.hp <= 0) return breakEcho(g);
  e.inv = ECHO_HURT.pause;
  g.emit('echo_hurt', c.x, c.y, { kind: String(echoWear(e)), dx: e.hitX, dy: e.hitY, power: dmg, who: 'thing' });
}

/** It goes to pieces, whatever health it had, and he feels it. */
export function breakEcho(g: Game): void {
  const e = g.echo;
  if (!e) return;
  g.echoBroke = { ...mid(e), at: g.time };
  dropEcho(g, 'broken');
  g.p.cd.echo = g.p.cdFull.echo = Math.max(g.p.cd.echo ?? 0, ECHO_HURT.wait);
}

/** How worn it looks: 0 whole, 1 hurt, 2 half gone or worse, 3 the next blow breaks it. */
export const echoWear = (e: { hp: number; maxHp: number }): number => (e.hp <= 1 ? 3 : e.hp * 2 <= e.maxHp ? 2 : e.hp < e.maxHp ? 1 : 0);

/** The raft has moved: whoever was left on it goes along. */
export function rideRaft(g: Game, raft: Actor): void {
  const e = g.echo;
  if (!e || e.raft !== raft) return;
  const o = aboard.get(e)!;
  e.x = raft.x + o.x;
  e.y = raft.y + o.y;
}

/** A gust touches a raft he is not on: with the echo aboard it sails. */
export function blowRaft(g: Game, x: number, y: number, w: number, h: number, f: Spot): void {
  for (const r of g.actors) {
    if (r.type !== 'raft' || r.off || r.remove || inside(mid(g.p), r) || !overlap(x, y, w, h, r.x, r.y, r.w, r.h)) continue;
    const e = g.echo?.raft === r ? g.echo : null;
    if (e) {
      if (!r.d.vx && !r.d.vy) e.raftFrom ??= { x: r.x, y: r.y };
      r.d.vx = f.x;
      r.d.vy = f.y;
    } else if (!r.d.vx && !r.d.vy && g.time - Number(r.d.strain ?? -9) > 0.3) {
      // Nobody aboard: the sail fills and it tugs at its rope, but it stays.
      r.d.strain = g.time;
      r.d.strainX = f.x;
      r.d.strainY = f.y;
      g.sfx.push('lean');
      g.emit('feel', r.x + r.w / 2, r.y + r.h / 2, { kind: 'raft', dx: f.x, dy: f.y, who: 'thing', mat: 'wood', power: 0.5, actor: r });
    }
  }
}

/** Every tick, after the hero has moved and before anything looks at the echo. */
export function updateEcho(g: Game, dt: number): void {
  watchGuardians(g);
  const e = g.echo;
  if (!e) return;
  e.t += dt;
  e.swing = Math.max(0, e.swing - dt);
  e.inv = Math.max(0, e.inv - dt);
  keepUnder(g, mid(g.p));
  if (e.raft) rideRaft(g, e.raft);
  // (He is aboard himself: from now on it is his, and stays where he takes it.)
  if (e.raft && inside(mid(g.p), e.raft)) e.raftFrom = null;
  if (e.raft && (e.raft.off || e.raft.remove)) e.raft = null;
  const c = mid(e);
  if (!e.raft && !holds(g.terrainAtPx(c.x, c.y))) return dropEcho(g, 'ground');
  const shut = (a: Actor): boolean => a.solid && !a.off && !a.dead && !a.remove && (a.type === 'door' || a.type === 'doorback' || a.type === 'obstacle') && overlap(e.x, e.y, PLAYER.hitboxW, PLAYER.hitboxH, a.x, a.y, a.w, a.h);
  if (g.actors.some(shut)) return dropEcho(g, 'gate');
  e.poison = !e.raft && g.terrainAtPx(c.x, c.y) === TERRAIN.poison ? e.poison + dt : 0;
  if (e.poison < ECHO_HURT.poison) return;
  e.poison = e.inv = 0;
  hurtEcho(g, 1, c.x, c.y - 1);
}

/** Is it standing on this plate? The same test as for him. */
export function echoPresses(g: Game, plate: Actor): boolean {
  return g.echo !== null && inside(mid(g.echo), plate);
}

/** Does it stand in this rectangle? (A sliding block stops at it.) */
export function echoIn(g: Game, x: number, y: number, w: number, h: number): boolean {
  return g.echo !== null && overlap(g.echo.x, g.echo.y, PLAYER.hitboxW, PLAYER.hitboxH, x, y, w, h);
}

// ------------------------------------------------------------- its strike
/** Whoever deals the blow under way: him, or the echo in its own place. */
export function striker(g: Game): Spot & { facing: Facing } {
  const e = g.blow?.by === 'echo' ? g.echo : null;
  return e ? { ...mid(e), facing: e.facing } : { ...mid(g.p), facing: g.p.facing };
}

/** The same strike as his, in the same tick, from its own place in its own direction. */
export function echoStrike(g: Game): void {
  const e = g.echo;
  if (!e) return;
  e.swing = SWING;
  const c = mid(e);
  const f = FACE[e.facing];
  const box = strikeBox(c, f);
  g.shared = null;
  const met = g.strike(box.x, box.y, box.w, box.h, { dmg: meleeDamage(g), kx: f.x * 140, ky: f.y * 140, spell: null, kind: 'melee', by: 'echo' });
  g.blow = null;
  turnShots(g, c, f);
  // (Has a blow taken it away, a bridge that went with a switch, it still shows where it stood.)
  const both = g.shared as Actor | null;
  g.emit('echo_strike', c.x, c.y, { kind: e.facing, dx: f.x, dy: f.y, who: 'hero', power: met > 0 ? 1 : 0.5, ...(both ? { actor: both, tx: both.x + both.w / 2, ty: both.y + both.h / 2 } : {}) });
}

/** The reach of the plain strike from a middle, that way. */
export function strikeBox(c: Spot, f: Spot): { x: number; y: number; w: number; h: number } {
  const r = 18;
  return { x: c.x + f.x * 12 - r / 2, y: c.y + f.y * 12 - r / 2 - 2, w: r, h: r };
}

/** A strike turns back the shots it meets. */
export function turnShots(g: Game, c: Spot, f: Spot): void {
  for (const s of g.shots) {
    if (s.team !== 'enemy' || !s.reflect || Math.abs(s.x - (c.x + f.x * 12)) >= 12 || Math.abs(s.y - (c.y + f.y * 12)) >= 12) continue;
    s.team = 'player';
    s.vx = -s.vx;
    s.vy = -s.vy;
    s.dmg = meleeDamage(g);
    g.emit('parry', s.x, s.y, { kind: s.kind, dx: f.x, dy: f.y, who: 'hero' });
  }
}

// --------------------------------------------------------------- the lure
/** Hurt by him: it comes for him. */
export function angerAt(a: Actor, g: Game): void {
  a.d.angry = g.time + ANGER;
}

/** The middle of the one `a` goes for: the echo if it can see it, else him. */
export function mark(a: Actor, g: Game): Spot & { echo: boolean } {
  const e = g.echo;
  const hero = { ...mid(g.p), echo: false };
  if (!e || e.room !== a.room || Number(a.d.angry ?? 0) > g.time) return hero;
  const c = { ...mid(e), echo: true };
  if (a.type === 'boss') return drawnNow(a, g) ? c : hero;
  if (a.type === 'enemy') {
    // (What lies in wait wakes only for something that walks.)
    if (a.d.hid) return hero;
    return Math.hypot(c.x - a.x - a.w / 2, c.y - a.y - a.h / 2) < (a.def?.sight ?? 80) ? c : hero;
  }
  return c;
}

/** Unit vector from the actor to the hero himself, and how far he is: for whatever means him and not his echo. (What hurts asks `g.harm`.) */
export function aimHero(a: Actor, g: Game): { x: number; y: number; dist: number } {
  const c = mid(g.p);
  const dx = c.x - a.x - a.w / 2;
  const dy = c.y - a.y - a.h / 2;
  const dist = Math.hypot(dx, dy) || 1;
  return { x: dx / dist, y: dy / dist, dist };
}

/** An echo and a guardian not made for it: which echo, since when, how its move stood when the time ran out, and when it saw through it. */
interface Drawn { echo: Echo; from: number; state: string | null; t: number; end: number }
const drawn = new WeakMap<Actor, Drawn>();

const rule = (a: Actor, g: Game): 'lure' | 'ignore' | 'always' => {
  const def: BossDef | undefined = BOSSES[String(a.props.boss ?? '')];
  return typeof def?.echo === 'function' ? def.echo(a, g) : (def?.echo ?? 'lure');
};
function drawnNow(a: Actor, g: Game): boolean {
  if (a.state === 'sleep') return false;
  const r = rule(a, g);
  return r === 'always' || (r === 'lure' && drawn.get(a) !== undefined && drawn.get(a)!.end < 0);
}

function watchGuardians(g: Game): void {
  for (const a of g.actors) {
    if (a.type !== 'boss' || a.dead || a.off || a.remove) continue;
    const d = drawn.get(a);
    if (d && d.end < 0) {
      if (g.time - d.from < BOSS_LURE.time) continue;
      const over = d.state !== null && (a.state !== d.state || a.t < d.t);
      d.state ??= a.state;
      d.t = a.t;
      if (over || g.time - d.from >= BOSS_LURE.time + BOSS_LURE.finish) d.end = g.time;
      continue;
    }
    const e = g.echo;
    if (!e || e.room !== a.room || a.state === 'sleep' || e === d?.echo || (d && g.time - d.end < BOSS_LURE.wary) || rule(a, g) !== 'lure') continue;
    drawn.set(a, { echo: e, from: g.time, state: null, t: 0, end: -1 });
  }
}

// ----------------------------------------- a way he has gone stays open
const keptFlag = (g: Game, e: { id: string }): string => `kept.${g.map.id}.${e.id}`;

/** Did he walk this way while an echo stood? Then it no longer asks for its condition. */
export function isKept(g: Game, e: { id: string }): boolean {
  return e.id !== '' && g.flags.has(keptFlag(g, e));
}

/** From now on it is open for good. */
export function keepWay(g: Game, e: Actor): void {
  if (e.id === '' || isKept(g, e)) return;
  g.setFlag(keptFlag(g, e));
  g.sfx.push('way_kept');
  g.emit('way_kept', e.x + e.w / 2, e.y + e.h / 2, { kind: e.type, who: 'thing', actor: e });
}

/**
 * Is it held open by a stone on a plate? Then it is the stone's doing, not that of an echo, and nothing is kept.
 * (Only where no `!` is in play: what must not be pressed says nothing about who does it.)
 */
function stoneHolds(g: Game, a: Actor): boolean {
  const cond = String(a.props.cond ?? '');
  if (cond.includes('!')) return false;
  const on = (o: Actor, b: Actor): boolean => b.type === 'block' && !b.off && !b.remove && Math.abs(b.x - o.x) < 6 && Math.abs(b.y - o.y) < 6;
  return cond.split('|').some((alt) => alt.split(',').every((c) => {
    const flag = c.trim().replace(/^flag:/, '');
    return g.actors.some((o) => o.type === 'plate' && o.props.flag === flag && g.actors.some((b) => on(o, b)));
  }));
}

/** Does it wait for something that only lasts while he is here? */
const fleeting = (a: Actor): boolean => /(^|[,|])\s*!?(flag:)?t\./.test(String(a.props.cond ?? ''));
const walkable = (a: Actor): boolean => [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].some((k) => k === Number(a.props.terrain ?? 0));

/** He is at `c`: whatever way he is standing in stays open, if an echo stands. */
function keepUnder(g: Game, c: Spot): void {
  if (!g.echo) return;
  for (const a of g.actors) {
    if ((a.type !== 'door' && a.type !== 'patch') || a.off || a.remove || !inside(c, a) || !fleeting(a) || isKept(g, a) || stoneHolds(g, a)) continue;
    if (a.type === 'door') {
      if (!a.solid && String(a.props.lock ?? '') === 'cond') keepWay(g, a);
      continue;
    }
    if (a.d.on !== true || !walkable(a)) continue;
    // A bridge of three pieces is one bridge.
    const all = [a];
    for (let i = 0; i < all.length; i++) {
      const at = all[i]!;
      for (const b of g.actors) {
        if (b.type !== 'patch' || all.includes(b) || b.room !== a.room || b.props.cond !== a.props.cond || !walkable(b)) continue;
        const apartX = Math.max(at.x - b.x - b.w, b.x - at.x - at.w);
        const apartY = Math.max(at.y - b.y - b.h, b.y - at.y - at.h);
        if (Math.max(apartX, apartY) <= 0 && Math.min(apartX, apartY) < 0) all.push(b);
      }
    }
    for (const b of all) keepWay(g, b);
  }
}

/** He has gone from one place to another at once (Blink): every way in between counts. */
export function keepBetween(g: Game, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (TILE / 4));
  for (let i = 0; i <= n; i++) keepUnder(g, { x: x0 + ((x1 - x0) * i) / Math.max(1, n), y: y0 + ((y1 - y0) * i) / Math.max(1, n) });
}
