// What creatures throw and lay: kegs, stones, ink, caps, coals, and what is
// left of them. One behavior for all; what each is stands in THINGS (cast/*.ts).
// A thing belongs to nobody (no door waits for it), there are at most eight in
// a room, and it is gone when he leaves.

import { TERRAIN } from '../../core/mapFormat';
import type { Game } from '../game';
import { fresh, inBox, type Meets } from '../harm';
import type { Actor, Behavior } from '../types';
import { untouched } from './answers';
import { thingOf } from './cast';
import { clearLine, disc, heroIn, meets as within, type Shape } from './shapes';
import { heroX, heroY, midX, midY, shoveHero, slowHero } from './turns';

export interface ThingDef {
  w: number;
  h: number;
  /** Seconds it lies before it is gone. */
  life: number;
  /** Lies flat under everybody. */
  flat?: boolean;
  /** Coming down: hurts within `r`. Lying: hurts, slows or pushes whoever stands in `r`. */
  r?: number;
  dmg?: number;
  lie?: { r: number; dmg?: number; slow?: number };
  push?: number;
  /** Struck: `kick` sends it along the blow, `break` ends it. Without it a blow goes through it. */
  struck?: 'kick' | 'break';
  /** What a kicked one does to creatures in its way (default 2). */
  back?: number;
  /** A piece of the one who threw it: against its owner no coat helps. */
  own?: boolean;
  /** Lands and is gone at once. */
  bursts?: boolean;
  sfx?: string;
  /** Pictures a second; without it the frame runs once through its life. */
  fps?: number;
  /** How a leftover goes: rocks where it is, rolls off, slides away from him and lies still, runs off, sails away. */
  goes?: 'rock' | 'roll' | 'slide' | 'run' | 'sail';
  update?(t: Actor, g: Game, dt: number): void;
  /** A kicked one has run into this creature (after its harm). */
  meets?(t: Actor, g: Game, foe: Actor): void;
  hit?(t: Actor, g: Game, spell: string | null): boolean | void;
}

const MOST = 8;
function put(g: Game, name: string, x: number, y: number, life?: number): Actor {
  const def = thingOf(name);
  if (!def) throw new Error(`no thing is called "${name}"`);
  let n = 0;
  let old: Actor | null = null;
  for (const t of g.actors) if (t.type === 'foething' && !t.remove) {
    n++;
    old ??= t;
  }
  if (n >= MOST && old) old.remove = true;
  const t = g.newActor('foething', '', x - def.w / 2, y - def.h / 2, def.w, def.h, { thing: name });
  t.sprite = `thing:${name}`;
  t.layer = def.flat ? 'floor' : 'main';
  t.state = 'lie';
  t.d.life = life ?? def.life;
  t.d.z = 0;
  t.room = g.room?.id ?? null;
  g.actors.push(t);
  return t;
}
/** What is left of somebody, a jar he has lost: it lies there whatever else is near. */
export const leave = (g: Game, name: string, x: number, y: number, life?: number): Actor => put(g, name, x, y, life);
/** It lies there. (Not on doorways, switches, chests or bridges: there nothing is laid.) */
export function lay(g: Game, name: string, x: number, y: number, life?: number): Actor | null {
  const k = g.terrainAtPx(x, y);
  if (k !== TERRAIN.floor && k !== TERRAIN.shallow && k !== TERRAIN.ice) return null;
  for (const a of g.actors) if ((a.solid || a.type === 'plate' || a.type === 'switch' || a.type === 'chest' || a.type === 'patch') && !a.off && a.team !== 'enemy' && x > a.x - 2 && x < a.x + a.w + 2 && y > a.y - 2 && y < a.y + a.h + 2) return null;
  const r = g.room;
  if (r && !g.screens && (x < r.x + 16 || y < r.y + 16 || x > r.x + r.w - 16 || y > r.y + r.h - 16)) return null;
  return put(g, name, x, y, life);
}
/** Thrown from (x, y) in a curve; its spot is marked until it comes down after `air` seconds. */
export function lob(g: Game, name: string, x: number, y: number, tx: number, ty: number, air: number, high = 26): Actor {
  const t = put(g, name, x, y);
  t.state = 'fly';
  Object.assign(t.d, { x0: x, y0: y, x1: tx, y1: ty, air, high });
  return t;
}
/** Rolls along the floor until something stops it; `back`: comes home to the thrower. */
export function roll(g: Game, name: string, x: number, y: number, vx: number, vy: number, far: number, by: Actor | null = null, back = false): Actor {
  const t = put(g, name, x, y);
  t.state = 'roll';
  Object.assign(t.d, { vx, vy, left: far, by: by?.id ?? '', back });
  return t;
}
/** Where a flying thing will come down, for the mark on the floor. */
export function thingShape(t: Actor): Shape | null {
  const def = thingOf(String(t.props.thing));
  // (It lies there and burns: `fuse` seconds are left of `burns`.)
  if (t.state === 'lie' && Number(t.d.fuse) > 0) return disc(midX(t), midY(t), Number(def?.r ?? 8));
  return t.state === 'fly' && def ? disc(Number(t.d.x1), Number(t.d.y1), Number(t.d.r ?? def.r ?? def.lie?.r ?? 8)) : null;
}

/** What it does to him: the move that threw it says how hard (t.d.dmg, t.d.r), else the thing itself. */
const harm = (t: Actor, def: ThingDef): number => Number(t.d.dmg ?? def.dmg ?? 0);
/** Him and his echo, whoever is there; the push is for him alone. */
function hurtHim(g: Game, t: Actor, def: ThingDef, x: number, y: number, hits: Meets, once?: Actor['d']): void {
  const rolls = g.p.dodgeT > 0;
  if (g.harm(harm(t, def), { x, y }, hits, once) && def.push && !rolls) {
    const d = Math.hypot(heroX(g) - x, heroY(g) - y) || 1;
    shoveHero(g, (heroX(g) - x) / d, (heroY(g) - y) / d, def.push);
  }
}
/** The first creature a kicked thing runs into. */
function meets(t: Actor, g: Game): Actor | null {
  for (const a of g.actors) if (a.team === 'enemy' && a.id !== t.d.not && !a.dead && !a.off && !a.remove && !untouched(a, g) && a.x < t.x + t.w && a.x + a.w > t.x && a.y < t.y + t.h && a.y + a.h > t.y) return a;
  return null;
}
function rest(t: Actor): void {
  t.state = 'lie';
  t.t = 0;
  t.d.z = 0;
}

export const FOETHING: Behavior = {
  update(t, g, dt) {
    const def = thingOf(String(t.props.thing));
    if (!def || (g.rooms.length > 0 && t.room !== (g.room?.id ?? null))) {
      t.remove = true;
      return;
    }
    if (t.state === 'fly') {
      const k = Math.min(1, t.t / Number(t.d.air));
      t.x = Number(t.d.x0) + (Number(t.d.x1) - Number(t.d.x0)) * k - t.w / 2;
      t.y = Number(t.d.y0) + (Number(t.d.y1) - Number(t.d.y0)) * k - t.h / 2;
      t.d.z = Math.sin(k * Math.PI) * Number(t.d.high);
      if (k >= 1) {
        const spot = thingShape(t);
        if (spot && (def.r || harm(t, def) > 0)) hurtHim(g, t, def, midX(t), midY(t), within(g, spot));
        if (def.sfx) g.sfx.push(def.sfx);
        for (let i = 0; i < 4; i++) g.pop(midX(t), midY(t), '~puff', '#c9bca1');
        rest(t);
        // (Into a hole, onto a wall: it is gone.)
        const on = g.terrainAtPx(midX(t), midY(t));
        if (def.bursts || on === TERRAIN.pit || on === TERRAIN.lava || on === TERRAIN.solid || (on === TERRAIN.deep && !def.flat)) t.remove = true;
      }
    } else if (t.state === 'roll') {
      const vx = Number(t.d.vx);
      const vy = Number(t.d.vy);
      const n = Math.hypot(vx, vy) * dt;
      const r = g.move(t, vx * dt, vy * dt, 'fly', t);
      t.d.left = Number(t.d.left) - n;
      const mine = t.d.mine === true;
      if (!mine && (harm(t, def) > 0 || def.push)) hurtHim(g, t, def, midX(t) - Math.sign(vx) * 8, midY(t) - Math.sign(vy) * 8, inBox(t.x, t.y, t.w, t.h), t.d);
      const foe = mine ? meets(t, g) : null;
      if (foe) {
        // A blow like any other: a coat or a shield turns it, unless it is the creature's own piece.
        const hp = foe.hp;
        if (t.d.of === foe.id || (def.own && t.d.by === foe.id)) g.damage(foe, def.back ?? 2, vx * 0.6, vy * 0.6);
        else g.hitActor(foe, { dmg: def.back ?? 2, kx: vx * 0.6, ky: vy * 0.6, spell: null, kind: 'ranged' });
        if (foe.hp < hp) {
          foe.stun = Math.max(foe.stun, 0.6);
          def.meets?.(t, g, foe);
        }
        t.remove = def.bursts === true;
      }
      const over = g.terrainAtPx(midX(t), midY(t));
      if (over === TERRAIN.pit || over === TERRAIN.lava) t.remove = true;
      if (r.hitX || r.hitY || Number(t.d.left) <= 0 || foe) {
        const home = t.d.back === true && !mine ? g.actor(String(t.d.by)) : undefined;
        if (home && !home.dead && t.d.home !== true) {
          t.d.home = true;
          fresh(t.d);
          t.d.left = 400;
        } else if (t.d.home !== true || foe) rest(t);
      }
      if (t.d.home === true && t.state === 'roll') {
        const home = g.actor(String(t.d.by));
        if (!home || home.dead) rest(t);
        else {
          const dx = midX(home) - midX(t);
          const dy = midY(home) - midY(t);
          const d = Math.hypot(dx, dy) || 1;
          const v = Math.hypot(vx, vy);
          t.d.vx = (dx / d) * v;
          t.d.vy = (dy / d) * v;
          if (d < 10 || Number(t.d.left) <= 0) t.remove = true;
        }
      }
    } else {
      t.state = 'lie';
      const life = Number(t.d.life);
      if (t.t >= life) {
        t.remove = true;
        return;
      }
      if (def.lie && t.d.mine !== true) {
        const s = disc(midX(t), midY(t), def.lie.r);
        if (def.lie.slow && g.p.dodgeT <= 0 && heroIn(g, s)) slowHero(g, def.lie.slow);
        // (Whoever rolls over it is not burnt.)
        if (def.lie.dmg && t.t > 0.1) g.harm(def.lie.dmg, { x: midX(t), y: midY(t) }, (b) => (b.echo || g.p.dodgeT <= 0) && within(g, s)(b));
      }
      if (def.goes === 'roll') g.move(t, Math.sign(Number(t.d.dx ?? 1)) * 22 * dt * Math.max(0, 1 - t.t), 0, 'fly', t);
      else if (def.goes === 'slide') g.move(t, Number(t.d.dx ?? 1) * 70 * dt * Math.max(0, 1 - t.t * 1.4), Number(t.d.dy ?? 0) * 70 * dt * Math.max(0, 1 - t.t * 1.4), 'fly', t);
      else if (def.goes === 'run') g.move(t, Number(t.d.dx ?? 1) * 60 * dt, Number(t.d.dy ?? 0) * 60 * dt, 'fly', t);
      else if (def.goes === 'sail') t.d.z = t.t * 14;
    }
    t.frame = def.fps ? Math.floor(t.t * def.fps) : 0;
    def.update?.(t, g, dt);
  },
  hit(t, g, hit) {
    const def = thingOf(String(t.props.thing));
    // (High in the air no blow reaches it, only the wind, where its own code knows what to do with it.)
    if (!def || (t.state === 'fly' && Number(t.d.z) > 10 && !(hit.spell === 'gale' && def.hit))) return false;
    if (def.hit?.(t, g, hit.spell) === true) return true;
    if (hit.dmg <= 0 && !hit.spell) return false;
    if (def.struck === 'break') {
      t.remove = true;
      g.sfx.push('hit');
      return true;
    }
    if (def.struck !== 'kick') return false;
    // Away along the blow. (Telekinesis: to his hand first, then the next blow sends it off.)
    const d = Math.hypot(hit.kx, hit.ky) || 1;
    t.state = 'roll';
    t.t = 0;
    Object.assign(t.d, { vx: (hit.kx / d) * 150, vy: (hit.ky / d) * 150, left: 110, mine: true, back: false, home: false, z: 0, not: '' });
    g.sfx.push('hit');
    g.emit('parry', midX(t), midY(t), { kind: 'orb', dx: hit.kx / d, dy: hit.ky / d, who: 'hero' });
    return true;
  },
};
/** Fetched with Telekinesis: it lies still and is his. It hurts him no more, and the next blow sends it off. */
export function fetched(t: Actor): Actor {
  t.state = 'lie';
  t.t = 0;
  Object.assign(t.d, { vx: 0, vy: 0, z: 0, back: false, home: false, mine: true, shone: true, got: true, gotEcho: true });
  return t;
}
/** Loose and small enough for Telekinesis to fetch. */
export const canKick = (t: Actor): boolean => t.type === 'foething' && thingOf(String(t.props.thing))?.struck === 'kick';
/** Can he see (and be hit by) this spot from there? */
export const openTo = (g: Game, x: number, y: number): boolean => clearLine(g, x, y, heroX(g), heroY(g));
