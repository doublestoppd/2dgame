// What spells do to creatures with moves, besides their harm (the general
// rules; what is special to one stands in its row under `on`, or in its code).

import { TERRAIN } from '../../core/mapFormat';
import { FACE, type Game } from '../game';
import type { Actor, Hit } from '../types';
import { codeOf } from './cast';
import { flee, overEdge, special } from './answers';
import { D } from './parts';
import { noise, rise } from './life';
import { frameOf } from './table';
import { midX, midY } from './turns';

/** A spell has touched it. True: the general effect (ice, fire) is left out. */
export function foeSpell(a: Actor, g: Game, spell: string): boolean {
  if (spell === 'revelation' && (a.d.hid === true || a.d.mask === true) && a.state === 'idle') rise(a, g);
  if (a.d.under === true || a.d.air === true || a.d.hid === true) return true;
  a.d.saw = true;
  a.d.asleep = a.d.mask = false;
  noise(g, midX(a), midY(a), 60);
  if (codeOf(a).spells?.[spell]?.(a, g) === true) return true;
  if (a.state === 'special' && a.d.sp === 'shut') return true;
  const on = a.def!.on?.[spell];
  const f = FACE[g.p.facing];
  const strong = spell === 'gale' || spell === 'telekinesis';
  if (strong && a.d.teeter === true) {
    overEdge(a, g);
    return true;
  }
  if (on) {
    const t = on.time ?? 2;
    if (on.do === 'stun') a.stun = Math.max(a.stun, t);
    else if (on.do === 'flee') flee(a, t, on.pose);
    else if (on.do === 'soft') a.d.soft = g.time + t;
    else if (on.do === 'fall') {
      a.hp = -99;
      g.kill(a);
    }
    else if (on.do === 'roll') swept(a, f.x, f.y, on.pose);
    else if (on.do === 'none') return true;
  } else if (spell === 'gale') {
    if (a.def!.light) swept(a, f.x, f.y, '');
    else if (!a.def!.kbResist) {
      // Turned about: for a moment it does not know where he is.
      a.stun = Math.max(a.stun, 0.5);
    }
  }
  if (spell === 'frost' && a.def!.swims && g.terrainAtPx(midX(a), midY(a)) === TERRAIN.deep) a.frozen = Math.max(a.frozen, 6);
  return false;
}
/** Carried off along (ux, uy) until something stops it, or over the edge. */
export function swept(a: Actor, ux: number, uy: number, pose = ''): void {
  special(a, 'roll', 0.45, pose || 'hurt');
  a.d.hx = ux;
  a.d.hy = uy;
}
/** A frozen little one that is struck slides away over the floor like a stone on ice. */
export function pushIce(a: Actor, hit: Hit): void {
  if (a.frozen <= 0 || !a.def?.light || hit.spell === 'frost' || a.hp <= 0) return;
  const d = Math.hypot(hit.kx, hit.ky);
  if (d < 1) return;
  a.d.slx = hit.kx / d;
  a.d.sly = hit.ky / d;
  a.d.slT = 1.2;
}
/** Thrown by Telekinesis, or sliding in its ice: it moves although it cannot. True: the frame is over. */
export function carried(a: Actor, g: Game, dt: number): boolean {
  if (D(a, 'slT') <= 0) return false;
  a.d.slT = D(a, 'slT') - dt;
  // (Some turn over and over.)
  if (a.d.spin) a.frame = frameOf(a.def!, `${String(a.d.spin)}${Math.floor(D(a, 'slT') * 20 + 40) % 4}`, a.facing);
  const ux = D(a, 'slx');
  const uy = D(a, 'sly');
  const r = g.move(a, ux * 140 * dt, uy * 140 * dt, a.def?.flying ? 'fly' : 'ground', a);
  a.kx = a.ky = 0;
  let foe: Actor | null = null;
  for (const o of g.actors) if (o !== a && o.type === 'enemy' && !o.dead && !o.off && o.d.hid !== true && o.d.air !== true && o.x < a.x + a.w && o.x + o.w > a.x && o.y < a.y + a.h && o.y + o.h > a.y) foe = o;
  if (foe || r.hitX || r.hitY) {
    a.d.slT = 0;
    g.sfx.push('stuck');
    if (foe) g.damage(foe, 2, ux * 120, uy * 120);
    // (Into a hole: gone.)
    else {
      const k = g.terrainAtPx(midX(a) + ux * (a.w / 2 + 5), midY(a) + uy * (a.h / 2 + 5));
      if (k === TERRAIN.pit || k === TERRAIN.lava) {
        overEdge(a, g);
        return true;
      }
    }
    a.inv = 0;
    g.damage(a, 2);
  }
  return true;
}
/** Pushed out with Telekinesis from near, a light one flies into whatever is there. */
export function thrown(a: Actor, hit: Hit): void {
  if (!a.def?.light || a.hp <= 0) return;
  const d = Math.hypot(hit.kx, hit.ky);
  if (d < 200) return; // (drawn in, not pushed out)
  a.d.slx = hit.kx / d;
  a.d.sly = hit.ky / d;
  a.d.slT = 0.4;
}
