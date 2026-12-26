// Fishing rules: how long a bite takes, which fish is on the line, and what
// it pays. The fishing screen (ui.ts) only shows the result.

import { FISH } from './data';
import type { Game } from './game';
import type { FishDef } from './types';

export const FISHING = {
  /** A bite comes after biteMin + up to biteSpan seconds. */
  biteMin: 1.5,
  biteSpan: 3,
  /** Fine Bait: the random part of the wait is this much shorter (0.8 = a fifth shorter) ... */
  baitWait: 0.8,
  /** Seconds a catch takes besides the wait: the reel and reading the result. */
  handling: 1,
  /** ... the commonest fish of the water leaves the bait alone, and rare fish are this much likelier. */
  baitRare: 2,
  /** Fish sold for this much or more count as rare. */
  rareCrowns: 20,
  /** While a quest asks for a fish, it is certain on this catch at the latest (counted in that water). */
  questCap: 8,
};

/** Seconds until the next bite. */
export function biteDelay(g: Game): number {
  return FISHING.biteMin + g.rand() * FISHING.biteSpan * ((g.save.items.bait ?? 0) > 0 ? FISHING.baitWait : 1);
}

const tableOf = (tableId: string): FishDef[] => FISH[tableId] ?? FISH.common ?? [];
const runKey = (quest: string): string => `fishrun_${quest}`;

/** The fish a quest is waiting for in this water right now, if any. */
export function questFish(g: Game, tableId: string): FishDef | null {
  return tableOf(tableId).find((f) => f.quest !== undefined && g.save.quests[f.quest] === 'fish' && !g.flag(fishFlag(f))) ?? null;
}

export function fishFlag(f: FishDef): string {
  return `fish.${f.name.toLowerCase().replace(/\W+/g, '_')}`;
}

/** Chance weights of a table as they stand now (rings and bait counted). */
export function fishWeights(g: Game, tableId: string): { fish: FishDef; weight: number }[] {
  const table = tableOf(tableId);
  const bait = (g.save.items.bait ?? 0) > 0;
  const commonest = table.reduce<FishDef | null>((m, f) => (!m || f.weight > m.weight ? f : m), null);
  return table.map((fish) => {
    const rare = fish.crowns >= FISHING.rareCrowns;
    let weight = fish.weight * (rare ? 1 + g.ring('angler') * 4 : 1);
    if (bait) weight = fish === commonest && table.length > 1 ? 0 : weight * (rare ? FISHING.baitRare : 1);
    return { fish, weight };
  });
}

/**
 * Land a fish from a table: pick it, use one bait, pay for it, count it and
 * set its flag. Returns null only when the table is empty.
 */
export function landFish(g: Game, tableId: string): { fish: FishDef; pay: number } | null {
  const odds = fishWeights(g, tableId);
  if (odds.length === 0) return null;
  const total = odds.reduce((n, o) => n + o.weight, 0);
  let r = g.rand() * total;
  let got = odds[0]!.fish;
  for (const o of odds) {
    r -= o.weight;
    if (o.weight > 0 && r <= 0) {
      got = o.fish;
      break;
    }
  }
  // Bad-luck cap: a fish a quest is waiting for cannot stay away for ever.
  const wanted = questFish(g, tableId);
  if (wanted?.quest !== undefined) {
    const key = runKey(wanted.quest);
    const run = (g.save.items[key] ?? 0) + 1;
    if (run >= FISHING.questCap) got = wanted;
    if (got === wanted) delete g.save.items[key];
    else g.save.items[key] = run;
  }
  if ((g.save.items.bait ?? 0) > 0) g.save.items.bait! -= 1;
  const pay = got.crowns + Math.round(got.crowns * g.ring('fishmonger'));
  g.save.crowns += pay;
  g.save.items.fish_caught = (g.save.items.fish_caught ?? 0) + 1;
  g.setFlag(fishFlag(got));
  g.requestSave();
  return { fish: got, pay };
}

/** Average crowns from one catch (for tuning and tests). */
export function expectedCatch(g: Game, tableId: string): number {
  const odds = fishWeights(g, tableId);
  const total = odds.reduce((n, o) => n + o.weight, 0) || 1;
  return odds.reduce((n, o) => n + (o.weight / total) * (o.fish.crowns + Math.round(o.fish.crowns * g.ring('fishmonger'))), 0);
}

/** Catches a minute at an average wait, with or without bait (for tuning and tests). */
export function catchesPerMinute(bait: boolean): number {
  return 60 / (FISHING.biteMin + (FISHING.biteSpan / 2) * (bait ? FISHING.baitWait : 1) + FISHING.handling);
}
