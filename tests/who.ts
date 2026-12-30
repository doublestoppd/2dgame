// Who is where on every kind of day the story has. The same person may be placed several times, each time for a day of
// its own: never twice at once.

import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { evalCond, type CondContext } from '../src/game/cond';

export interface Placed { map: string; e: MapEntity }

/** All people of these maps by their names. */
export function byName(maps: Iterable<GameMap>): Map<string, Placed[]> {
  const out = new Map<string, Placed[]>();
  for (const m of maps) for (const e of m.entities) if (e.type === 'npc') {
    const n = String(e.props.name);
    out.set(n, [...(out.get(n) ?? []), { map: m.id, e }]);
  }
  return out;
}

export interface Day extends CondContext { say: string }
/**
 * Every day on which these people could stand somewhere else: from before the wand to after the end, with each stage of
 * the errands and each of the other things their conditions ask for, had and not had.
 */
export function days(of: readonly Placed[]): Day[] {
  const conds = of.map((p) => String(p.e.props.cond ?? '')).join(',');
  const quests = new Map<string, Set<string>>();
  for (const [, id, stage] of conds.matchAll(/quest:(\w+)=(\w+)/g)) quests.set(id!, (quests.get(id!) ?? new Set(['', 'done'])).add(stage!));
  // What the story itself sets, in its order; whatever else is asked for may be so or not.
  const TOLD = new Set(['has_wand', 'seen.evening', 'veil.stabilised', 'ending_seen', 'seen.lantern_night', 'seen.lanterns_out']);
  const free = [...new Set(conds.split(/[,|]/).map((t) => t.trim().replace(/^!/, '')).filter((t) => t !== '' && !/[:=<>]/.test(t) && !TOLD.has(t)))];
  let picks: Record<string, string>[] = [{}];
  for (const [id, stages] of quests) picks = picks.flatMap((p) => [...stages].map((s) => ({ ...p, [`q:${id}`]: s })));
  for (const f of free) picks = picks.flatMap((p) => [{ ...p, [f]: '' }, { ...p, [f]: 'yes' }]);
  const out: Day[] = [];
  // 0: no wand yet; 1 to 9: with none to eight stones; then the evening, the morning, the end, the night of the lanterns, the day after it.
  for (let at = 0; at < 15; at++) for (const p of picks) {
    const n = Math.max(0, Math.min(8, at - 1));
    // (Slate hangs up his tag when he is out of the mine.)
    if (n < 3 && p['seen.slate_tag'] === 'yes') continue;
    // (The night of the lanterns waits for the festival, and it begins when he comes to it: nobody is seen before that.)
    if (at >= 13 && quests.has('q_sw_festival') && p['q:q_sw_festival'] !== 'done') continue;
    if (at === 12 && p['q:q_sw_festival'] === 'done') continue;
    const told: Record<string, number> = { has_wand: 1, 'seen.evening': 10, 'veil.stabilised': 11, ending_seen: 12, 'seen.lantern_night': 13, 'seen.lanterns_out': 14 };
    out.push({
      say: `day ${at} ${JSON.stringify(p)}`,
      flag: (f) => (f in told ? at >= told[f]! : p[f] === 'yes'),
      value: (v) => (v === 'relics' ? n : 0),
      has: (kind, id) => (kind === 'dungeon' || kind === 'boss' ? Number(id.slice(2)) <= n : kind === 'tier' ? n >= [0, 0, 2, 4, 6][Number(id)]! : kind === 'is' ? (id === 'finale' ? n === 8 : at >= 1) : false),
      quest: (id) => p[`q:${id}`] ?? '',
    });
  }
  return out;
}
export const about = (of: readonly Placed[], day: Day): Placed[] => of.filter((p) => evalCond(p.e.props.cond, day));
