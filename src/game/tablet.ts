// The ancient tablets: one large carved stone in the room of every miniboss, with the sign of the dungeon's spell on it.
//
//   asleep    dark and cold, as long as the miniboss stands
//   charging  it has fallen: the light it had drunk leaves its body, runs over the floor and climbs into the sign
//   charged   it hums and glows and waits, for as long as nobody comes
//   gift      the hero has touched it: a few seconds in the room that show what the spell is (tabletgift.ts)
//   spent     cracked and empty, for good; the spell is in the wand
//
// Nothing of this is saved. It is worked out from two things that are: is the miniboss down (the flag in `flag`), and does
// the wand hold the spell. So a save made between any two of them is whole, a save from before there were tablets too,
// and whatever gives the spell in some other way (the Debug menu) leaves the tablet spent. The spell itself is given at
// the END of the gift: a gift that is cut off from outside has given nothing, and the tablet still waits.
//
// What a dungeon has to say (its map, content-src/maps/d0N.ts): `tablet(b, {...})` from content-src/lib/tablet.ts.

import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import { hasSpell } from '../core/progression';
import { BREATH, FILL, REST, TABLET_H, TABLET_W } from '../platform/art/tabletsign';
import { look } from './bossend';
import './cinema/sound_tablet';
import type { Game } from './game';
import { pathTo } from './lesson';
import { GIFTS, type GiftId } from './tabletgift';
import type { Actor, Behavior, Draw, ScriptStep } from './types';

/** Seconds (and pixels a second). */
export const TABLET = {
  /** After the fall: the slow moment is over, the light gathers over what is left of it. */
  hush: 0.9, gather: 0.5,
  /** Over the floor: this fast, but never longer or shorter than this. */
  speed: 110, least: 0.5, most: 1.3,
  /** Up into the sign, line by line; then it wakes. */
  climb: 1.6, wake: 0.7,
  /** If it stands outside the picture: the camera's way to it (and back), and how long it stays. No longer: he has things to do. */
  look: 0.4, stay: 0.8,
  /** The hero steps to his place before it. */
  walk: 84,
  /** The spell goes from the tip of the wand to its card. */
  hand: 0.42,
  /** Its hum, and how far it carries (pixels). */
  hum: 2.4, heard: 100,
} as const;
/** The solid part, in pixels: three cells wide, and as deep as its steps. (The slab stands up behind it, over the wall.) */
const DEEP = 26;

const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
export const spellOf = (a: Actor): GiftId => (str(a, 'spell') in GIFTS ? (str(a, 'spell') as GiftId) : 'flame');
const heroX = (g: Game): number => g.p.x + PLAYER.hitboxW / 2;
const heroY = (g: Game): number => g.p.y + PLAYER.hitboxH / 2;

/** Top left corner of its picture. */
export const cornerOf = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2 - TABLET_W / 2, y: a.y + a.h + 1 - TABLET_H });
/** Middle of the sign, and the foot of the stone, where the light runs in. */
export const signAt = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h - 25 });
export const footAt = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h });

const owned = (a: Actor, g: Game): boolean => hasSpell(g.save.progress, str(a, 'spell'));
const down = (a: Actor, g: Game): boolean => g.flags.has(str(a, 'flag'));

/** The tablet of the map the hero is on (there is never more than one), and the one of any dungeon as the maps have it. */
export const tabletHere = (g: Game): Actor | undefined => g.actors.find((a) => a.type === 'tablet');
/**
 * Where a dungeon stands with its spell, from the save alone: 'asleep' (the miniboss stands), 'waiting' (it is down, and
 * the spell is still in the stone) or 'spent'. With the map and the room of the stone, for hints and goals. Null: no tablet.
 */
export function tabletOf(g: Game, d: string): { state: 'asleep' | 'waiting' | 'spent'; spell: string; map: string; room: string; name: string } | null {
  for (const m of g.maps.values()) {
    if (m.properties.dungeon !== d) continue;
    const e = m.entities.find((o) => o.type === 'tablet');
    if (!e) continue;
    const spell = String(e.props.spell ?? '');
    const r = m.entities.find((o) => o.type === 'room' && e.x >= o.x && e.x < o.x + o.w && e.y >= o.y && e.y < o.y + o.h);
    return { state: hasSpell(g.save.progress, spell) ? 'spent' : g.flags.has(String(e.props.flag ?? '')) ? 'waiting' : 'asleep', spell, map: m.id, room: r?.id ?? '', name: String(r?.props.name ?? '') };
  }
  return null;
}

/** Seconds since the present state began. */
export const since = (a: Actor, g: Game): number => g.time - Number(a.d.at ?? 0);
/** The way of the light over the floor: straight down from the body, then across to the foot, with a bend, never a ruled line. */
export function wayAt(a: Actor, k: number): { x: number; y: number } {
  const x0 = Number(a.d.fx), y0 = Number(a.d.fy), f = footAt(a);
  const q = Math.max(0, Math.min(1, k)), swing = Math.sin(q * Math.PI) * (x0 < f.x ? 11 : -11);
  const lx = Math.hypot(f.x - x0, f.y + 2 - y0) || 1;
  return { x: x0 + (f.x - x0) * q + (-(f.y + 2 - y0) / lx) * swing + Math.sin(q * 13) * 1.6 * (1 - q), y: y0 + (f.y + 2 - y0) * q + ((f.x - x0) / lx) * swing };
}
/** How far the sign has filled, 0 to 1. */
export function filled(a: Actor, g: Game): number {
  if (a.state !== 'charging') return a.state === 'charged' || a.state === 'gift' ? 1 : 0;
  return Math.max(0, Math.min(1, (since(a, g) - Number(a.d.run)) / TABLET.climb));
}

function go(a: Actor, g: Game, state: string): void {
  a.state = state;
  a.d.at = g.time;
}

/** The miniboss has just fallen: the light sets out. */
function charge(a: Actor, g: Game): void {
  const f = footAt(a);
  a.d.fx = Number(a.d.bx ?? f.x);
  a.d.fy = Number(a.d.by ?? f.y + 20);
  const way = Math.max(TABLET.least, Math.min(TABLET.most, Math.hypot(f.x - Number(a.d.fx), f.y - Number(a.d.fy)) / TABLET.speed));
  a.d.run = TABLET.gather + way;
  a.d.step = 0;
  a.d.seen = 0;
  go(a, g, 'charging');
  g.sfx.push('tablet_leave');
  g.emit('tabletcharge', Number(a.d.fx), Number(a.d.fy), { kind: spellOf(a), who: 'thing', actor: a, power: 2, tx: f.x, ty: f.y });
}
/** Is the sign in the picture, or most of it? */
export function inPicture(a: Actor, g: Game): boolean {
  const s = signAt(a), sx = s.x - g.cam.x, sy = s.y - g.cam.y;
  return sx > 4 && sx < VIEW_W - 4 && sy > 4 && sy < VIEW_H - 4;
}
/**
 * Where he can see it he goes on playing all the while. Only when it stands outside the picture the camera leans over, once,
 * for the moment in which the light reaches the foot and begins to climb. (Not when he has left the room already: from
 * there it cannot be seen, and he would only stand still.)
 */
function lean(a: Actor, g: Game): void {
  if (a.d.seen !== 0 || since(a, g) < Number(a.d.run) - TABLET.look) return;
  if (a.room !== (g.room?.id ?? null) || g.slide || g.script.active || g.p.dead || g.p.fallT > 0) return;
  a.d.seen = 1;
  if (!inPicture(a, g)) g.run([['tablet', 'look'], ['tablet', 'tick'], ['wait', TABLET.stay], ['tablet', 'back']]);
}
/** What falls due while it charges. */
function tick(a: Actor, g: Game): void {
  if (a.state !== 'charging') return;
  const t = since(a, g) + 1e-6;
  if (a.d.step === 0 && t >= Number(a.d.run)) {
    a.d.step = 1;
    g.sfx.push('tablet_climb');
  }
  if (t < Number(a.d.run) + TABLET.climb) return;
  go(a, g, 'charged');
  a.d.hum = TABLET.hum * 0.5;
  const s = signAt(a);
  g.sfx.push(`tablet_wake_${spellOf(a)}`);
  g.emit('tabletwake', s.x, s.y, { kind: spellOf(a), who: 'thing', actor: a, power: 2 });
  // (He is here and does not see it: the edge of the picture shines on that side.)
  if (a.room !== (g.room?.id ?? null) || inPicture(a, g)) return;
  const dx = s.x - g.cam.x - VIEW_W / 2, dy = s.y - g.cam.y - VIEW_H / 2, side = Math.abs(dx) / VIEW_W > Math.abs(dy) / VIEW_H;
  g.cues.glow = { x: side ? Math.sign(dx) : 0, y: side ? 0 : Math.sign(dy), at: g.time };
}

export const TABLETS: Behavior = {
  init(a, g) {
    a.solid = true;
    a.sprite = `tablet:${spellOf(a)}`;
    a.h = DEEP;
    a.state = owned(a, g) ? 'spent' : down(a, g) ? 'charged' : 'asleep';
    a.d.at = -99;
    a.d.hum = 0.6;
  },
  update(a, g, dt) {
    if (owned(a, g)) {
      if (a.state !== 'spent') go(a, g, 'spent');
      return;
    }
    // (The miniboss is back: the Debug menu.)
    if (!down(a, g)) {
      if (a.state !== 'asleep') go(a, g, 'asleep');
      delete a.d.wait;
      const boss = g.actors.find((o) => o.id === str(a, 'boss'));
      if (boss && !boss.dead) {
        a.d.bx = boss.x + boss.w / 2;
        a.d.by = boss.y + boss.h - 2;
      }
      return;
    }
    // (A gift that something from outside has cut off: nothing was given, it waits on.)
    if (a.state === 'gift') go(a, g, 'charged');
    if (a.state === 'asleep') {
      a.d.wait = Number(a.d.wait ?? TABLET.hush) - dt;
      if (Number(a.d.wait) <= 0 && !g.p.dead) charge(a, g);
      return;
    }
    tick(a, g);
    if (a.state === 'charging') lean(a, g);
    if (a.state !== 'charged') return;
    a.d.hum = Number(a.d.hum ?? 0) - dt;
    if (Number(a.d.hum) > 0 || a.room !== (g.room?.id ?? null) || Math.hypot(heroX(g) - a.x - a.w / 2, heroY(g) - a.y - a.h) > TABLET.heard) return;
    a.d.hum = TABLET.hum;
    g.sfx.push('tablet_hum');
  },
  interact(a, g) {
    if (a.state === 'charged' && !owned(a, g)) {
      takeGift(a, g);
      return true;
    }
    // A knock on cold stone. No words, and never a menu.
    if (a.state === 'gift' || g.time - Number(a.d.felt ?? -9) < 0.35) return true;
    a.d.felt = g.time;
    g.sfx.push(a.state === 'charging' ? 'tablet_hum' : 'tablet_dull');
    g.emit('tabletdull', Math.max(a.x + 4, Math.min(a.x + a.w - 4, heroX(g))), a.y + a.h - 4, { kind: spellOf(a), who: 'thing', mat: 'stone', actor: a, power: 0.5 });
    return true;
  },
  draw,
};

function takeGift(a: Actor, g: Game): void {
  const t = GIFTS[spellOf(a)];
  // Two steps back from the stone, in the middle, so that all of it is in front of him and there is room round him.
  const tx = Math.floor((a.x + a.w / 2) / TILE), ty = Math.floor((a.y + a.h) / TILE) + 2;
  const way = pathTo(g, [tx, ty]);
  // The parts of the table, in the order of their times. (Sounds are not heard when the scene is skipped; the rest is done.)
  const at: [number, ScriptStep[]][] = [
    [0, [['tablet', 'open']]],
    [t.out, [['pose', 'player', 'raise', 6]]],
    // (A gift in which everything stops: his wand too.)
    ...(t.marks?.still === undefined ? [] : [[t.marks.still, [['pose', 'player', 'raise', 0]]] as [number, ScriptStep[]]]),
    [t.fold, [['pose', 'player', 'hold', 0]]],
    [t.into, [['tablet', 'into'], ['pose', 'player', 'hold', 6]]],
    [t.end, [['tablet', 'give']]],
    ...t.sounds.map(([s, id]) => [s, [['sfx', id]]] as [number, ScriptStep[]]),
    ...(t.room ?? []).map(([s], i) => [s, [['tablet', `room${i}`]]] as [number, ScriptStep[]]),
  ];
  at.sort((p, q) => p[0] - q[0]);
  const steps: ScriptStep[] = (way ?? []).slice(1).map(([x, y]) => ['move', 'player', x, y, TABLET.walk]);
  steps.push(['face', 'player', way ? 'up' : g.p.facing]);
  let now = 0;
  for (const [s, more] of at) {
    if (s > now) steps.push(['wait', s - now]);
    now = Math.max(now, s);
    steps.push(...more);
  }
  g.sfx.push('tablet_touch');
  g.run(steps);
}

/** Steps of ["tablet", what]: more steps to play, or seconds to wait. `skip`: only what stays is done. */
export function tabletStep(g: Game, what: string, skip: boolean): ScriptStep[] | number {
  const a = tabletHere(g);
  if (!a) return 0;
  const id = spellOf(a), s = signAt(a);
  switch (what) {
    case 'look': return !skip && look(g, s.x, s.y + 14, 40) ? TABLET.look : 0;
    case 'back':
      if (!g.script.camTarget) return 0;
      g.script.camTarget = null;
      if (skip) return 0;
      g.slide = { fx: g.cam.x, fy: g.cam.y, t: 0, time: TABLET.look };
      return TABLET.look;
    case 'tick':
      tick(a, g);
      return 0;
    case 'open':
      go(a, g, 'gift');
      a.d.gift = g.time;
      if (!skip) g.emit('tabletgift', s.x, s.y, { kind: id, who: 'thing', actor: a, power: 3, tx: heroX(g), ty: heroY(g) });
      return 0;
    // It is in the wand; the stone gives way.
    case 'into':
      a.d.empty = g.time;
      if (!skip) g.emit('tabletspent', s.x, s.y, { kind: id, who: 'thing', mat: 'stone', actor: a, power: 2 });
      return 0;
    // The usual words and the usual lesson. (He still holds the wand up: from its tip the picture of the spell goes to its card.)
    case 'give': {
      const text = g.grant(`spell:${id}`);
      go(a, g, 'spent');
      if (skip) a.d.at = -99;
      g.requestSave();
      if (!skip) g.emit('tabletgive', heroX(g), heroY(g), { kind: id, who: 'thing', actor: a, power: 2 });
      return [['wait', TABLET.hand], ['say', '', text ?? ''], ['pose', 'player'], ['lesson', id]];
    }
    default: {
      const n = /^room(\d+)$/.exec(what);
      if (n) GIFTS[id].room?.[Number(n[1])]?.[1](g, a);
      return 0;
    }
  }
}

function draw(a: Actor, g: Game, d: Draw): void {
  const id = spellOf(a), { x, y } = cornerOf(a);
  const k = filled(a, g), empty = a.state === 'spent' || (a.state === 'gift' && a.d.empty !== undefined && Number(a.d.empty) >= Number(a.d.at));
  const stone = empty ? 2 : k > 0.55 ? 1 : 0;
  const knock = a.state === 'asleep' && g.time - Number(a.d.felt ?? -9) < 0.05 ? 1 : 0;
  d.sprite(`tablet:${id}`, stone, x, y + knock);
  if (empty) d.sprite(`tabletlight:${id}`, REST, x, y);
  else if (k > 0) d.sprite(`tabletlight:${id}`, k < 1 ? Math.floor(k * FILL) : FILL + 1 + (Math.floor(since(a, g) * 3.2) % BREATH), x, y);
}
