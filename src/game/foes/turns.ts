// Who may attack, and when: the shared state of the creatures around the hero.
// Everything is decided by the clock of the game and the order of the actors,
// so the same play gives the same fight.

import { codeOf } from './cast';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../../core/config';
import { TERRAIN } from '../../core/mapFormat';
import { mark } from '../echo';
import type { Game } from '../game';
import type { Actor, MoveDef } from '../types';

/** Least warning and least opening by tier, in seconds. */
export const TIERS = [
  { tell: 0.7, open: 1.0, cool: 1.1, shot: 50 },
  { tell: 0.6, open: 0.9, cool: 1.0, shot: 55 },
  { tell: 0.5, open: 0.8, cool: 0.8, shot: 66 },
  { tell: 0.45, open: 0.7, cool: 0.7, shot: 66 },
  { tell: 0.4, open: 0.6, cool: 0.6, shot: 72 },
] as const;
/** No creature of any tier may ever warn for less. */
export const LEAST_TELL = 0.35;
/** The first second belongs to him, and the way he came by until he has left it. */
export const GRACE = 0.9;
const DOOR = 44;
const LEFT = 24;
const APART = 0.35;
/** One who swims can neither strike nor roll: so long after an attack begins, nobody else begins one. */
export const SWIM_PAUSE = 3.2;
/** How far back his steps are kept, in frames (0.45 s). */
export const LATE = 27;

export interface FoeWorld {
  map: unknown;
  room: string | null;
  roomT: number;
  time: number;
  enter: number;
  ex: number;
  ey: number;
  moved: boolean;
  /** When the last attack began. */
  last: number;
  /** Moves he has seen since he came in. */
  seen: Set<string>;
  /** How many have fallen here since then, and whether a door waits for all of them. */
  fell: number;
  shutter: boolean;
  /** Since when nobody hostile has been awake. */
  quiet: number;
  px: number;
  py: number;
  /** His last steps, for whoever copies them. */
  steps: Float64Array;
  at: number;
  shove: { x: number; y: number; left: number };
}
const worlds = new WeakMap<Game, FoeWorld>();

export const heroX = (g: Game): number => g.p.x + PLAYER.hitboxW / 2;
export const heroY = (g: Game): number => g.p.y + PLAYER.hitboxH / 2;
export const midX = (a: Actor): number => a.x + a.w / 2;
export const midY = (a: Actor): number => a.y + a.h / 2;

/** The state of the place he is in, brought up to this frame. */
export function worldOf(g: Game): FoeWorld {
  let w = worlds.get(g);
  const room = g.room?.id ?? null;
  if (!w || w.map !== g.map || w.room !== room || g.roomT < w.roomT || g.time < w.time) {
    w = {
      map: g.map, room, roomT: g.roomT, time: -1, enter: g.time, ex: heroX(g), ey: heroY(g), moved: false, last: -9, seen: new Set(), fell: 0,
      shutter: g.actors.some((a) => a.type === 'door' && a.room === room && a.props.lock === 'shutter'), quiet: g.time, px: g.p.x, py: g.p.y, steps: new Float64Array(LATE * 2), at: 0, shove: { x: 0, y: 0, left: 0 },
    };
    worlds.set(g, w);
  }
  if (w.time !== g.time) tick(g, w);
  return w;
}

function tick(g: Game, w: FoeWorld): void {
  const dt = w.time < 0 ? 0 : g.time - w.time;
  w.time = g.time;
  w.roomT = g.roomT;
  const x = heroX(g);
  const y = heroY(g);
  if (!w.moved && (Math.hypot(x - w.ex, y - w.ey) > LEFT || g.time - w.enter > 4)) w.moved = true;
  const dx = g.p.x - w.px;
  const dy = g.p.y - w.py;
  // He is suddenly somewhere else (Blink): whoever was aiming strikes at where he was.
  if (Math.hypot(dx, dy) > 14) for (const a of g.actors) if (a.def?.moves && a.d.tele === true) a.d.lock = true;
  w.steps[w.at * 2] = Math.hypot(dx, dy) > 14 ? 0 : dx;
  w.steps[w.at * 2 + 1] = Math.hypot(dx, dy) > 14 ? 0 : dy;
  w.at = (w.at + 1) % LATE;
  if (w.shove.left > 0) {
    const n = Math.min(w.shove.left, 170 * dt);
    w.shove.left = pushHero(g, w.shove.x * n, w.shove.y * n) ? w.shove.left - n : 0;
  }
  if (awake(g) > 0) w.quiet = g.time;
  w.px = g.p.x;
  w.py = g.p.y;
}

const here = (a: Actor, g: Game): boolean => a.team === 'enemy' && !a.dead && !a.off && !a.remove && (g.rooms.length === 0 || a.room === (g.room?.id ?? null));
/** Living creatures in this place that can be seen and fought right now. */
function awake(g: Game): number {
  let n = 0;
  for (const a of g.actors) if (here(a, g) && a.d.hid !== true && a.d.asleep !== true && a.d.mask !== true) n++;
  return n;
}
export function living(g: Game): number {
  let n = 0;
  for (const a of g.actors) if (here(a, g)) n++;
  return n;
}
/** Everybody who is left hides or sleeps, and he waits for them: time to come out. */
export const mustRise = (g: Game, w: FoeWorld): boolean => (w.fell > 0 || w.shutter) && g.time - w.quiet > 1.6 && g.time - w.enter > 2;

/** Wholly in the picture? (Nothing begins outside it.) */
export const inPicture = (a: Actor, g: Game, rim = 0): boolean => a.x >= g.cam.x + rim && a.y >= g.cam.y + rim && a.x + a.w <= g.cam.x + VIEW_W - rim && a.y + a.h <= g.cam.y + VIEW_H - rim;

/** May this creature begin an attack in this frame? */
export function mayStart(a: Actor, g: Game, w: FoeWorld): boolean {
  if (g.time - w.last < APART || g.p.dead || g.p.hidden || g.p.fallT > 0 || g.script.active) return false;
  // (In a large room the picture still moves in this frame.)
  if (codeOf(a).afar !== true && !inPicture(a, g, g.screens ? 0 : 3)) return false;
  if (a.ent !== null) {
    if (g.time - w.enter < GRACE) return false;
    if (!w.moved && Math.hypot(midX(a) - w.ex, midY(a) - w.ey) < DOOR) return false;
  }
  // Who lives on land leaves a swimmer alone; who lives in the water takes its turn, and then there is a long pause.
  if (g.p.swim && !mark(a, g).echo && ((a.def?.swims !== true && a.def?.flying !== true) || g.time - w.last < SWIM_PAUSE)) return false;
  const tier = a.def?.tier ?? 0;
  let busy = 0;
  let all = 0;
  for (const o of g.actors) {
    if (o === a || !here(o, g)) continue;
    all++;
    // One that has asked for its turn for long goes first.
    if (o.state === 'idle' && g.time - Number(o.d.asked ?? -9) < 0.1 && g.time - Number(o.d.askedFrom) > 3 && a.ent !== null && Number(o.d.askedFrom) < Number(a.d.askedFrom)) return false;
    if (o.d.tele === true || (o.def?.moves && o.state === 'strike')) {
      busy++;
      if (o.def?.moves?.find((m) => m.id === o.d.mv)?.solo) return false;
    }
  }
  return busy < (tier < 1 ? 1 : tier === 1 ? (all >= 3 ? 2 : 1) : tier < 4 ? 2 : 3);
}

/** Seconds this move warns now: the first time after he came in it takes a quarter longer. */
export function tellTime(a: Actor, m: MoveDef, w: FoeWorld): number {
  const key = `${String(a.props.kind)}.${m.id}`;
  if (w.seen.has(key) || m.steady) return m.tell;
  w.seen.add(key);
  return m.tell * 1.25;
}

// ------------------------------------------------------------- what they do to him
const DROPS: ReadonlySet<number> = new Set([TERRAIN.pit, TERRAIN.lava, TERRAIN.current, TERRAIN.poison]);
/** Move him a little, but never over an edge (it ends 10 px before), into a hazard or out of the room. False: he went nowhere. */
export function pushHero(g: Game, dx: number, dy: number): boolean {
  const p = g.p;
  const n = Math.hypot(dx, dy);
  if (n === 0 || p.dodgeT > 0 || p.fallT > 0 || p.hop || p.dead) return false;
  const ux = dx / n;
  const uy = dy / n;
  for (const side of [-5, 0, 5]) {
    const k = g.terrainAtPx(heroX(g) + ux * (12 + n) - uy * side, heroY(g) + uy * (12 + n) + ux * side);
    if (DROPS.has(k) || (k === TERRAIN.deep && !p.swim)) return false;
  }
  const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
  g.move(box, dx, dy, 'dodge');
  if (Math.hypot(box.x - p.x, box.y - p.y) < 0.01) return false;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  if (g.roomAt(cx, cy) !== g.roomAt(heroX(g), heroY(g))) return false;
  const tx = Math.floor(cx / TILE);
  const ty = Math.floor(cy / TILE);
  if (g.transitions.some((e) => tx >= e.x && tx < e.x + e.w && ty >= e.y && ty < e.y + e.h)) return false;
  p.x = box.x;
  p.y = box.y;
  return true;
}
/** Thrown `n` pixels along (ux, uy), over the next moments. */
export function shoveHero(g: Game, ux: number, uy: number, n: number): void {
  const w = worldOf(g);
  g.p.kx = g.p.ky = 0;
  w.shove.x = ux * Math.sign(n);
  w.shove.y = uy * Math.sign(n);
  w.shove.left = Math.abs(n);
}

interface Hampered { slow: number; grip: number; by: Actor | null; free: number; blows: number }
const hampered = new WeakMap<Game, Hampered>();
const hamper = (g: Game): Hampered => {
  let h = hampered.get(g);
  if (!h) hampered.set(g, (h = { slow: -1, grip: -1, by: null, free: -9, blows: 0 }));
  return h;
};
/** He walks at 60% for so long (never more than a second beyond now). */
export function slowHero(g: Game, seconds: number): void {
  const h = hamper(g);
  h.slow = Math.max(h.slow, g.time + Math.min(1, seconds));
}
/** Held fast, for 0.8 s at most, and not again within 3 s. A dodge or two blows free him. */
export function gripHero(g: Game, a: Actor, seconds: number): boolean {
  const h = hamper(g);
  if (g.time - h.free < 3 || g.p.dodgeT > 0) return false;
  h.grip = h.free = g.time + Math.min(0.8, seconds);
  h.by = a;
  h.blows = 0;
  return true;
}
export function struckGrip(g: Game, a: Actor): void {
  const h = hampered.get(g);
  if (h && h.by === a && ++h.blows >= 2) h.grip = -1;
}
/** What is left of his speed (read by player.ts). */
export function paceOf(g: Game): number {
  const h = hampered.get(g);
  if (!h) return 1;
  if (h.grip > g.time && h.by && !h.by.dead && !h.by.remove && h.by.frozen <= 0 && h.by.stun <= 0) return 0;
  return h.slow > g.time && g.time + 1.01 > h.slow ? 0.6 : 1;
}
/** He tears himself loose. */
export function breakGrip(g: Game): void {
  const h = hampered.get(g);
  if (h) h.grip = -1;
}
