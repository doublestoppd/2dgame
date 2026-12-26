// Creatures that belong together: riders.

import type { Game } from '../game';
import type { Actor } from '../types';
import { friends } from './parts';
import { midX, midY } from './turns';

/** Climb onto another one. It goes where that one goes until it jumps down (a move with `when.is: "on"`) or its mount falls. */
export function mount(a: Actor, host: Actor): void {
  a.d.on = host.id;
}
/** Small ones with life.ride look for a broad back near them, once. */
export function seekSeat(a: Actor, g: Game): void {
  if (a.d.sought === true || !a.def?.life?.ride || a.ent === null) return;
  a.d.sought = true;
  const taken = new Set(g.actors.map((o) => o.d.on));
  const host = friends(a, g, 48).find((o) => o.w >= 13 && o.w > a.w && !o.def?.flying && !o.d.hid && !taken.has(o.id));
  if (host) mount(a, host);
}
/** One frame on another's back. False: it sits on nobody (any more). */
export function rides(a: Actor, g: Game): boolean {
  if (!a.d.on) return false;
  const host = g.actor(String(a.d.on));
  if (host && !host.dead && !host.off && !host.remove && host.d.hid !== true && host.d.air !== true && a.state !== 'strike' && a.state !== 'special') {
    a.x = midX(host) - a.w / 2;
    // (Its feet a hair in front, so that it is drawn over its mount.)
    a.y = host.y + host.h - a.h + 0.5;
    a.d.z = Math.min(12, host.h) + (host.d.on ? Number(host.d.z ?? 0) : 0);
    a.homeX = a.x;
    a.homeY = a.y;
    return true;
  }
  a.d.on = '';
  a.d.z0 = a.state === 'strike' ? Number(a.d.z ?? 0) : 0;
  a.d.z = 0;
  if (host?.dead) {
    a.stun = Math.max(a.stun, 0.8);
    a.d.saw = true;
  }
  const r = g.room;
  if (r && g.blocked(a.x, a.y, a.w, a.h, 'ground', a)) a.y = midY(a) < r.y + r.h / 2 ? a.y + 4 : a.y - 4;
  return false;
}
