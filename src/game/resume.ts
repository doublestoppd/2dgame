// Leaving the game for a moment without the player noticing: may the page be
// loaded again right now, and how does the hero get back to the very spot?
// (Used when a newer version is waiting, see src/platform/fresh.ts.)

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import type { Game } from './game';
import { openingActive } from './opening';

/** Where he stood, and where he last rested on this map (he comes back there when he falls). It lives beside the save, for one start of the page only. */
export interface Footing { map: string; x: number; y: number; facing: Facing; rest?: { x: number; y: number } }

/** What may live in a house without anything of it being lost when it is entered anew. */
const HOMELY = new Set(['npc', 'chest', 'pickup', 'keepsake', 'sign', 'poi', 'rest', 'mark', 'critter', 'waystone', 'patch', 'fishing', 'dig']);

/** Nothing going on, nothing near, and nothing here that is forgotten when the place is entered anew. */
export function calm(g: Game): boolean {
  const p = g.p;
  if (g.mode !== 'play' || g.ui.screen !== 'none' || g.ui.hasPending || g.script.active || g.cinema.active || g.fade || g.slide || g.boss || g.first || g.opts.playtest) return false;
  if (openingActive(g) || (g.flags.has('veil.stabilised') && !g.flags.has('ending_seen'))) return false;
  if (p.dead || p.hold || p.hidden || p.swim || p.hop || p.fallT > 0 || p.stunT > 0 || p.attackT > 0 || p.raftId !== '' || p.kx !== 0 || p.ky !== 0) return false;
  if (g.shots.length > 0 || g.marks.size > 0 || g.ice.size > 0 || g.revealT > 0) return false;
  // Puzzles half done: a dungeon forgets them at the door, so there he waits for a better moment.
  if (g.dungeonId !== '') return false;
  for (const t of g.temp) if (!t.startsWith('t.trig.') && !t.startsWith('t.from_')) return false;
  for (const a of g.actors) {
    if (a.off || a.remove || a.dead) continue;
    if (!g.screens && !HOMELY.has(a.type)) return false;
    // (What an enemy has just let fall would be gone.)
    if (a.type === 'drop' && (!g.room || (a.x + a.w > g.room.x && a.y + a.h > g.room.y && a.x < g.room.x + g.room.w && a.y < g.room.y + g.room.h))) return false;
    if (a.team === 'enemy' && (!g.screens || a.room === g.room?.id) && Math.hypot(a.x + a.w / 2 - p.x - 5, a.y + a.h / 2 - p.y - 4) < 96) return false;
  }
  return stands(g, p.x, p.y);
}

/** Dry, firm ground under both his feet, and room for him. */
function stands(g: Game, x: number, y: number): boolean {
  for (const dx of [0, PLAYER.hitboxW - 0.01]) for (const dy of [0, PLAYER.hitboxH - 0.01]) {
    const k = g.terrain(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE));
    if (k !== TERRAIN.floor && k !== TERRAIN.shallow) return false;
  }
  return !g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'player');
}

export function footing(g: Game): Footing {
  const rest = g.restAt?.map === g.map.id ? { rest: { x: g.restAt.x, y: g.restAt.y } } : {};
  return { map: g.map.id, x: g.p.x, y: g.p.y, facing: g.p.facing, ...rest };
}

/** Right after the save was loaded: put him back where he stood, if that still is a place to stand. Otherwise he is where Continue brings him. */
export function standAgain(g: Game, note: unknown): boolean {
  const n = note as Partial<Footing> | null;
  if (!n || typeof n !== 'object' || n.map !== g.map.id || typeof n.x !== 'number' || typeof n.y !== 'number' || !Number.isFinite(n.x) || !Number.isFinite(n.y)) return false;
  // (Somebody who strolls about may be back on that very spot: then right beside it.)
  const { x, y } = n as Footing;
  const at = [[0, 0], [-6, 0], [6, 0], [0, 6], [0, -6], [-10, 0], [10, 0], [0, 10], [0, -10]].find(([dx, dy]) => stands(g, x + dx!, y + dy!));
  if (!at) return false;
  g.putAt(x + at[0]!, y + at[1]!, n.facing === 'up' || n.facing === 'left' || n.facing === 'right' ? n.facing : 'down');
  if (Number.isFinite(n.rest?.x) && Number.isFinite(n.rest?.y)) g.restAt = { map: g.map.id, x: n.rest!.x, y: n.rest!.y };
  // He knows what he was about: no need to announce it again.
  g.goals.update(g, 1);
  g.goals.note = '';
  return true;
}
