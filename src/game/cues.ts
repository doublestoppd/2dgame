// Cause and effect. When something opens, closes or appears because of what
// the hero did, he should see it. In view it shows by itself; in the part of a
// large room that is off the screen the camera glances there (under a second,
// once per thing, never in a fight); in another room the edge of the screen
// glows on that side. No words anywhere.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import { BEHAVIORS } from './behaviors';
import type { Game } from './game';
import { doorLamps, flagsOf } from './looks';
import type { Actor } from './types';

/** Seconds of a glance: there, a look, and back. */
export const GLANCE = { go: 0.28, look: 0.36, back: 0.26 };
export const GLANCE_TIME = GLANCE.go + GLANCE.look + GLANCE.back;
/** How long the edge of the screen glows. */
export const GLOW_TIME = 0.7;

export interface Glance { t: number; fromX: number; fromY: number; toX: number; toY: number; target: Actor; shown: boolean }

/** Things that change with a flag: doors, ground that comes and goes, chests that appear. */
function watched(g: Game): Actor[] {
  return g.actors.filter((a) => !a.remove && ((a.type === 'door' && a.props.lock === 'cond') || a.type === 'patch' || (a.type === 'chest' && a.props.cond !== undefined)) && flagsOf(a.props.cond).length > 0 && !/is:|phase:/.test(String(a.props.cond)));
}

/** On the overworld: does this stand on the hero's screen, or on one beside it? */
function nextDoor(g: Game, a: Actor): boolean {
  const r = g.room;
  return r !== null && a.x + a.w > r.x - r.w && a.x < r.x + r.w * 2 && a.y + a.h > r.y - r.h && a.y < r.y + r.h * 2;
}

export class Cues {
  private seen = new Map<Actor, boolean>();
  /** Lamps lit on the doors that wait for several things. */
  private lamps = new Map<Actor, number>();
  private ver = -1;
  glance: Glance | null = null;
  /** The glow at the edge of the screen: which way, and since when. */
  glow: { x: number; y: number; at: number } | null = null;

  /** A new map: take everything as it stands. */
  reset(g: Game): void {
    this.seen.clear();
    this.lamps.clear();
    for (const a of watched(g)) {
      this.seen.set(a, g.cond(a.props.cond));
      this.lamps.set(a, doorLamps(a, g).filter(Boolean).length);
    }
    this.ver = g.flagVer;
    this.glance = null;
    this.glow = null;
  }

  /** Once a frame of play: what has just changed? */
  update(g: Game): void {
    if (this.ver === g.flagVer) return;
    this.ver = g.flagVer;
    const changed: { a: Actor; on: boolean }[] = [];
    for (const [a, was] of this.seen) {
      const on = g.cond(a.props.cond);
      const lit = doorLamps(a, g).filter(Boolean).length;
      const more = lit > (this.lamps.get(a) ?? 0);
      this.lamps.set(a, lit);
      if (on === was && !more) continue;
      this.seen.set(a, on);
      // (Another lamp on a door that stays shut is news as well.)
      // (Out of doors nobody can tell what has changed three valleys away.)
      if (!g.screens || nextDoor(g, a)) changed.push({ a, on: on || more });
    }
    // A scene shows what it wants to show itself.
    if (changed.length === 0 || g.script.active || g.mode !== 'play') return;
    const far: Actor[] = [];
    for (const { a: thing, on } of changed) {
      // (Of a door between two rooms, the side that is in this one.)
      const back = g.actors.find((o) => o.twin === thing && o.room === g.room?.id);
      const a = back && thing.room !== g.room?.id ? back : thing;
      const inView = a.x < g.cam.x + VIEW_W - 4 && a.x + a.w > g.cam.x + 4 && a.y < g.cam.y + VIEW_H - 4 && a.y + a.h > g.cam.y + 4;
      if (!inView) {
        if (on) far.push(a);
      } else if (thing.type !== 'door' && !changed.some((c) => c.on && c.a.props.falls === true)) {
        // (A bridge that comes down makes its own noise and dust.)
        for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) for (let i = 0; i < 2; i++) g.pop(x + 8, y + 8, 'puff', '#e6dcc4');
        if (on) g.sfx.push('open');
      }
    }
    if (far.length === 0) return;
    const room = g.room?.id ?? null;
    const here = far.find((a) => a.room === room && room !== null && a.d.glanced !== true);
    if (here && g.hostiles(room) === 0 && !g.slide && g.p.fallT <= 0) return this.look(g, here);
    // Somewhere else: a sound and a glow from that side.
    const a = far[0]!;
    const dx = a.x + a.w / 2 - (g.cam.x + VIEW_W / 2);
    const dy = a.y + a.h / 2 - (g.cam.y + VIEW_H / 2);
    const side = Math.abs(dx) / VIEW_W > Math.abs(dy) / VIEW_H;
    this.glow = { x: side ? Math.sign(dx) : 0, y: side ? 0 : Math.sign(dy), at: g.time };
    if ((a.twin ?? a).type !== 'door') g.sfx.push('open');
    else if (!g.cond((a.twin ?? a).props.cond)) g.sfx.push('switch');
  }

  private look(g: Game, a: Actor): void {
    a.d.glanced = true;
    // The door waits with opening until it is in the picture.
    const door = a.twin ?? a;
    if (door.type === 'door' && g.cond(door.props.cond)) door.d.openAt = g.time + GLANCE.go + 0.05;
    const r = g.room!;
    const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(Math.max(lo, hi), v));
    this.glance = {
      t: 0, fromX: g.cam.x, fromY: g.cam.y, target: a, shown: false,
      toX: Math.round(clamp(a.x + a.w / 2 - VIEW_W / 2, r.x, r.x + r.w - VIEW_W)),
      toY: Math.round(clamp(a.y + a.h / 2 - VIEW_H / 2, r.y, r.y + r.h - VIEW_H)),
    };
  }

  /** The glance under way: the world stands still meanwhile. True while it lasts. */
  step(g: Game, dt: number, refresh: () => void): boolean {
    const s = this.glance;
    if (!s) return false;
    s.t += dt;
    // Nothing that melts loses time to a look.
    for (const [i, until] of g.ice) g.ice.set(i, until + dt);
    if (!s.shown && s.t >= GLANCE.go) {
      s.shown = true;
      refresh();
      if (s.target.twin) BEHAVIORS[s.target.twin.type]?.update?.(s.target.twin, g, 0);
      BEHAVIORS[s.target.type]?.update?.(s.target, g, 0);
      if ((s.target.twin ?? s.target).type !== 'door') {
        g.sfx.push('open');
        for (let i = 0; i < 8; i++) g.pop(s.target.x + s.target.w / 2, s.target.y + s.target.h / 2, 'puff', '#e6dcc4');
      }
    }
    const back = Math.max(0, (s.t - GLANCE.go - GLANCE.look) / GLANCE.back);
    const k = back > 0 ? 1 - Math.min(1, back) : Math.min(1, s.t / GLANCE.go);
    const e = k * k * (3 - 2 * k);
    g.cam.x = Math.round(s.fromX + (s.toX - s.fromX) * e);
    g.cam.y = Math.round(s.fromY + (s.toY - s.fromY) * e);
    if (s.t >= GLANCE_TIME) this.glance = null;
    return true;
  }
}
