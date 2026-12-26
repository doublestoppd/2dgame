// What a thing looks like right now, so that the picture says what the words
// used to: at rest, answering its spell, working, about to stop. Pure (no
// canvas): the renderer asks, tests can ask too. The pictures themselves are
// in src/platform/art/spellart.ts, their timing in spellanim.ts.

import { TILE } from '../core/config';
import { ENEMIES } from './data';
import { SPELL_ANIM, spellFrame, spellHitFrame } from '../platform/art/spellanim';
import { bellState, isHand } from './bells';
import { isKept } from './echo';
import type { Game } from './game';
import type { Actor } from './types';

export interface Look {
  id: string;
  frame: number;
  dx: number;
  dy: number;
  flip: boolean;
}

/** A timer shows its end this many seconds before it. */
export const WARN = 2;
/** How long a wrong blow makes a thing shiver. */
export const WOBBLE = 0.22;
/** A door shows its lit emblem this long before it is seen to open. */
export const DOOR_LIT = 0.3;
/** How long a door's emblem flickers when its own spell lands on the door instead of on the device. */
const LURE_TIME = 0.5;

const prop = (a: Actor, k: string): string => String(a.props[k] ?? '');
const seed = (a: Actor): number => Math.round((a.homeX + a.homeY) / TILE);

/** The flags a condition waits for (not the ones it wants unset). */
export function flagsOf(cond: unknown): string[] {
  return String(cond ?? '')
    .split(/[,|]/)
    .map((t) => t.trim().replace(/^flag:/, ''))
    .filter((t) => t !== '' && !t.startsWith('!') && !/[:<>=]/.test(t));
}

const DEVICES = new Set(['bell', 'switch', 'plate', 'torch', 'conduit', 'turbine', 'mechanism']);

/** The flag a thing sets. (All bells of a set set one together.) */
export const flagSet = (a: { type: string; props: Actor['props'] }): string => String((a.type === 'bell' ? a.props.set : a.props.flag) ?? '');

/** The things on this map that set a flag. */
export function settersOf(g: Game, flag: string): Actor[] {
  return g.actors.filter((o) => flagSet(o) === flag && o.type !== 'door');
}

/** The picture of a `cond` door: it carries the likeness of whatever opens it. */
export function doorSprite(a: Actor, g: Game): string {
  if (/(^|[,|])\s*phase:/.test(prop(a, 'cond'))) return 'obstacle:barrier:rift';
  // (What shuts it, when it is open unless something is done.)
  const named = flagsOf(a.props.cond);
  const flags = named.length > 0 ? named : flagsOf(prop(a, 'cond').replaceAll('!', ''));
  const kinds = new Set(flags.flatMap((f) => settersOf(g, f)).map((s) => s.type));
  if (kinds.has('mechanism') && kinds.has('conduit')) return 'door:cond:mechanism+conduit';
  for (const f of flags) {
    for (const s of settersOf(g, f)) {
      if (DEVICES.has(s.type)) return `door:cond:${s.type}`;
      if (s.type === 'enemy' || s.type === 'boss') return 'door:shutter';
    }
  }
  // The device may stand on another floor.
  for (const f of flags) {
    for (const m of g.maps.values()) {
      const far = m.entities.find((e) => flagSet(e) === f && DEVICES.has(e.type));
      if (far) return `door:cond:${far.type}`;
    }
  }
  return 'door:cond';
}

/**
 * A door that waits for several things (coils, wheels, plates, crystals) has a small lamp for each.
 * Which of them are lit; empty for a door that waits for one thing, or shows its progress another way.
 */
export function doorLamps(a: Actor, g: Game): boolean[] {
  const cond = prop(a, 'cond');
  if (a.type !== 'door' || prop(a, 'lock') !== 'cond' || cond.includes('|') || !/^door:cond:(conduit|turbine|plate|switch|mechanism)$/.test(String(a.d.art))) return [];
  const all = flagsOf(cond);
  return all.length < 2 ? [] : all.map((f) => g.flag(f));
}

/** Seconds a timed device still has (Infinity when it has no timer, 0 when it is not running). */
export function timeLeft(a: Actor): number {
  if (a.type === 'mechanism') return a.frozen;
  if (a.type === 'torch' ? !a.d.lit : !a.d.mine) return 0;
  return Number(a.props.timer ?? 0) > 0 && a.props.lit !== true ? Number(a.d.left ?? 0) : Infinity;
}

/** Seconds until a flag held up by timed devices drops (Infinity when nothing is counting). */
export function flagLeft(g: Game, flag: string): number {
  if (!g.flag(flag)) return 0;
  let left = 0;
  for (const s of settersOf(g, flag)) if (s.type === 'conduit' || s.type === 'turbine' || s.type === 'mechanism') left = Math.max(left, timeLeft(s));
  return left === 0 ? Infinity : left;
}

/** Is a conditional piece of ground about to give way? */
export function patchWarns(g: Game, a: Actor): boolean {
  if (isKept(g, a)) return false;
  const cond = prop(a, 'cond');
  if (cond.includes('is:revealed')) return g.revealT > 0 && g.revealT < WARN;
  const all = flagsOf(cond).filter((f) => g.flag(f));
  // Any one of several will do ("|"), so the last to go counts; all are needed (","), so the first does.
  const left = all.map((f) => flagLeft(g, f));
  return left.length > 0 && (cond.includes('|') ? Math.max(...left) : Math.min(...left)) < WARN;
}

/** Sprite of a spell obstacle: a barrier looks different for each spell that opens it. */
export function obstacleSprite(a: Actor): string {
  const kind = prop(a, 'kind') || 'roots';
  const own = `obstacle:barrier:${prop(a, 'weak')}`;
  if (kind === 'barrier' && SPELL_ANIM[own]) return own;
  const look = prop(a, 'look');
  return `obstacle:${kind}${look ? `:${look}` : ''}`;
}

/** The spell a chest holds, if that is what it is: it is drawn as a pedestal with the spell on it. */
export function pedestalSpell(a: Actor): string {
  return a.type === 'chest' && prop(a, 'item').startsWith('spell:') ? prop(a, 'item').slice(6) : '';
}

/** The bits that fly off brush when it is cut: green from anything alive, grey from driftwood, yellow from straw, bark from the birch. */
export const SHAVINGS: Readonly<Record<string, readonly [string, string]>> = {
  'obstacle:brush': ['#7fb358', '#d6ea8c'],
  'obstacle:brush:drift': ['#a89a84', '#d8ccb4'],
  'obstacle:brush:sheaf': ['#cdb478', '#f1e0a8'],
  'obstacle:brush:hollow': ['#8a7f74', '#f1ede0'],
};

/** First of the two frames of a creature behind its shield. (To the left it is drawn turned over.) */
const SHIELD_SIDE = { down: 0, up: 2, left: 4, right: 4 } as const;
const GUARD_HEAD = { down: 0, up: 1, left: 2, right: 3 } as const;

/** How to draw an actor right now, or null when its own sprite and frame will do. */
export function lookOf(a: Actor, g: Game): Look | null {
  const t = g.time;
  const look = (id: string, frame: number, more: Partial<Look> = {}): Look => ({ id, frame, dx: 0, dy: 0, flip: false, ...more });
  // A blow that did nothing: it shivers for a moment. (A plain wall never does.)
  const w = t - Number(a.d.wob ?? -9);
  const dx = w >= 0 && w < WOBBLE ? (Math.floor(w * 30) % 2 === 0 ? 1 : -1) : 0;
  const state = (left: number): 'idle' | 'on' | 'warn' => (left <= 0 ? 'idle' : left < WARN ? 'warn' : 'on');
  switch (a.type) {
    // (Whatever stands in the way, and its end, may cover many tiles: src/platform/gates.ts draws them.)
    case 'torch':
      // (The beacon of Stillwater is a torch with a picture of its own.)
      // (The bowl of the beacon stands on top of its tower.)
      if (a.sprite === 'beacon') return look(a.sprite, a.frame, { dx, dy: -18 });
      if (a.sprite !== 'torch') return dx === 0 ? null : look(a.sprite, a.frame, { dx });
      return look('torch', spellFrame('torch', t, state(timeLeft(a)), seed(a)), { dx });
    case 'turbine':
    case 'conduit': {
      // (Two devices may keep one flag up: both run, on the time of the one that was hit.)
      return look(a.type, spellFrame(a.type, t, state(flagLeft(g, prop(a, 'flag'))), seed(a)), { dx });
    }
    case 'mechanism': {
      const id = a.sprite;
      if (a.frozen > 0) return look(id, spellFrame(id, t, state(a.frozen)), { dx });
      return look(id, a.d.on === false ? 0 : spellFrame(id, t, 'idle', seed(a)), { dx });
    }
    case 'block': {
      if (a.props.heavy !== true) return dx === 0 ? null : look(a.sprite, a.frame, { dx });
      if (a.d.moving) return look('block_heavy', spellFrame('block_heavy', t, 'on'));
      const thump = spellHitFrame('block_heavy', t - Number(a.d.landed ?? -9));
      return look('block_heavy', thump >= 0 ? thump : spellFrame('block_heavy', t, 'idle', seed(a)), { dx });
    }
    case 'bell': {
      const now = bellState(a, g);
      const thud = t - Number(a.d.thud ?? -9);
      const more = isHand(a) ? { dy: -8 } : { dx: thud < WOBBLE ? (Math.floor(thud * 30) % 2 ? 1 : -1) : 0 };
      if (now === 'hood') return look(a.sprite, isHand(a) ? 3 : 5, more);
      // (It swings from the moment it was struck.)
      return look(a.sprite, now === 'ring' ? spellFrame(a.sprite, t - Number(a.d.rung), 'on') : spellFrame(a.sprite, t, now === 'hum' ? 'warn' : 'idle', seed(a)), more);
    }
    case 'stoneguard': return look(a.sprite, GUARD_HEAD[a.facing] + (a.d.lit === true ? 4 : 0));
    case 'plate':
      return a.props.blockOnly === true ? look('plate:block', a.frame) : null;
    case 'mark':
      return look(a.sprite, spellFrame(a.sprite, t, a.props.far === true ? 'on' : 'idle'));
    case 'chest': {
      const spell = pedestalSpell(a);
      return spell === '' ? null : look(`pedestal:${spell}`, a.frame === 1 ? 4 : Math.floor(t * 4) % 4, { dy: -8 });
    }
    case 'door': {
      if (prop(a, 'lock') !== 'cond') return dx === 0 ? null : look(a.sprite, a.solid ? 0 : 1, { dx });
      const id = String(a.d.art ?? 'door:cond');
      if (id === 'obstacle:barrier:rift') return look(id, a.solid ? spellFrame(id, t, 'idle', seed(a)) : 4, { dx });
      const since = t - Number(a.d.openAt ?? -9);
      if (!a.solid && since >= DOOR_LIT) return look(id, 1);
      const all = id === 'door:cond:torch';
      // Its own spell on the door itself: the emblem catches, flickers and dies.
      const caught = t - Number(a.d.lure ?? -9);
      if (a.solid && caught >= 0 && caught < LURE_TIME) return look(id, Math.floor(caught * 14) % 3 === 2 ? 0 : all ? 5 : id === 'door:cond:mechanism+conduit' ? 4 : 2, { dx: caught < 0.2 ? (Math.floor(caught * 30) % 2 ? 1 : -1) : 0 });
      if (!a.solid && since >= 0) return look(id, id === 'door:shutter' ? 0 : all ? 5 : 2);
      if (id === 'door:cond:mechanism+conduit') {
        // Each of its two locks answers for itself.
        const up = (type: string): boolean => flagsOf(a.props.cond).some((f) => g.flag(f) && settersOf(g, f).some((o) => o.type === type));
        const ice = up('mechanism');
        const live = up('conduit');
        return look(id, ice && live ? 2 : ice ? 3 : live ? 4 : 0, { dx });
      }
      if (!all) return look(id, 0, { dx });
      // The torch relief fills up as the torches are lit.
      const torches = flagsOf(a.props.cond).flatMap((f) => settersOf(g, f)).filter((o) => o.type === 'torch');
      const lit = torches.filter((o) => o.d.lit).length / Math.max(1, torches.length);
      return look(id, lit === 0 ? 0 : lit <= 0.25 ? 2 : lit <= 0.5 ? 3 : lit < 1 ? 4 : 5, { dx });
    }
    case 'enemy': {
      const def = a.def ?? ENEMIES[prop(a, 'kind')];
      // The coat is off: the body without it.
      const off = (def?.armor && Number(a.d.bare ?? 0) >= t) || (def?.riftShield && g.phase === 'b');
      if (def?.faceShield) return look(a.sprite, SHIELD_SIDE[a.facing] + a.frame % 2);
      return off ? look(`${a.sprite}:bare`, a.frame) : null;
    }
    default:
      return null;
  }
}
