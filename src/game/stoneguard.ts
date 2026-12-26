// A statue on a rail. It keeps exactly level with whomever it watches, the
// echo if one stands in the room, else him; also through a roll or a Blink.
// Only when it looks from one to the other does it glide over. It presses the
// plates on its rail, and nothing gets past it: no shot, no Lightning.

import { TILE } from '../core/config';
import { angerAt, mark, type Echo } from './echo';
import type { Game } from './game';
import type { Actor, Behavior } from './types';

/** Pixels a second while it glides from the one to the other. */
export const GLIDE = 96;

/** Seconds its eyes stay lit after it has turned to another. */
export const LOOK = 0.7;

interface Rail { x: number; y: number; w: number; h: number }
const railOf = (a: Actor): Rail => {
  const e = a.ent;
  return e ? { x: e.x * TILE, y: e.y * TILE, w: e.w * TILE, h: e.h * TILE } : { x: a.homeX, y: a.homeY, w: Number(a.props.w ?? 1) * TILE, h: Number(a.props.h ?? 1) * TILE };
};

/** Whom each of them watches; nobody yet when he has just come in. */
const watched = new WeakMap<Actor, Echo | 'hero'>();

/** One tick: watch, and be level. Before any plate is read. */
function stand(a: Actor, g: Game, dt: number): void {
  // (Nobody in its room: it stays where it is, and is level again the moment he comes in.)
  if (g.rooms.length > 0 && g.room?.id !== a.room) {
    watched.delete(a);
    return;
  }
  const m = mark(a, g);
  const who = m.echo ? g.echo! : 'hero';
  const before = watched.get(a);
  watched.set(a, who);
  const r = railOf(a);
  const along = r.w >= r.h;
  const lo = along ? r.x : r.y;
  const hi = along ? r.x + r.w - TILE : r.y + r.h - TILE;
  const to = Math.max(lo, Math.min(hi, (along ? m.x : m.y) - TILE / 2));
  const at = along ? a.x : a.y;
  const step = GLIDE * dt;
  if (before !== undefined && before !== who) {
    a.d.glide = true;
    if (Math.abs(to - at) > TILE / 2) g.sfx.push('guard_slide');
    // It says so whenever it looks from one to the other: that is all there is to know about it.
    a.d.turned = g.time;
    g.sfx.push('guard_turn');
    g.emit('guard_look', a.x + TILE / 2, a.y + 5, { kind: m.echo ? 'echo' : 'hero', who: 'thing', mat: 'stone', tx: m.x, ty: m.y, actor: a });
  } else if (before === undefined) a.d.glide = false;
  let now = to;
  if (a.d.glide === true) {
    if (Math.abs(to - at) > step) now = at + Math.sign(to - at) * step;
    else a.d.glide = false;
  }
  if (along) a.x = now;
  else a.y = now;
  // Its head follows the one it watches.
  const dx = m.x - a.x - TILE / 2;
  const dy = m.y - a.y - TILE / 2;
  a.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  a.d.lit = Number(a.d.angry ?? 0) > g.time || g.time - Number(a.d.turned ?? -9) < LOOK;
}

/** All guards of the map, right after the hero and his echo have moved. */
export function moveGuards(g: Game, dt: number): void {
  for (const a of g.actors) if (a.type === 'stoneguard' && !a.off && !a.remove) stand(a, g, dt);
}

export const STONEGUARD: Behavior = {
  init(a) {
    a.solid = true;
    a.sprite = 'stoneguard';
    a.w = a.h = TILE;
  },
  hit(a, g, hit) {
    if (hit.spell === 'revelation' || hit.spell === 'blink') return;
    if (hit.by !== 'echo' && hit.dmg > 0) {
      angerAt(a, g);
    }
    if (g.time - Number(a.d.rang ?? -9) > 0.2) {
      a.d.rang = g.time;
      g.sfx.push('clang');
    }
    return true;
  },
};

/** Does it hold this plate down? */
export function guardPresses(g: Game, plate: Actor): boolean {
  return g.actors.some((a) => a.type === 'stoneguard' && !a.off && !a.remove && a.x + TILE / 2 >= plate.x && a.x + TILE / 2 < plate.x + plate.w && a.y + TILE / 2 >= plate.y && a.y + TILE / 2 < plate.y + plate.h);
}
