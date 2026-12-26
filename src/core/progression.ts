// Deterministic progression rules (design spec section 3, "Progression
// logic"). Pure functions over plain data so they can be tested exhaustively
// and reused unchanged by saves, the map screen and entrance seals.
//
// Confirmed rules encoded here:
//  - Eight dungeons in four tier pairs; either order inside a pair, except
//    that the Sunken Palace needs the cork vest, which follows dungeon 1 (`after`).
//  - A tier opens only when BOTH dungeons of every earlier tier are complete.
//  - Complete = boss defeated AND rift closed AND relic collected.
//  - A spell is kept as soon as it is acquired, and never unlocks a tier.
//  - The finale needs all eight dungeons complete.

export interface DungeonDef {
  id: string;
  name: string;
  tier: number;
  spell: string;
  /** A dungeon that has to be finished before this one, within the pair (the Sunken Palace lies under deep water, and the vest comes after the Sanctuary). */
  after?: string;
}

export interface DungeonProgress {
  bossDefeated: boolean;
  riftClosed: boolean;
  relicCollected: boolean;
}

export interface ProgressState {
  dungeons: Record<string, DungeonProgress>;
  /** Stable spell ids, independent of acquisition order. */
  spells: string[];
}

export function createProgress(): ProgressState {
  return { dungeons: {}, spells: [] };
}

function entry(state: ProgressState, id: string): DungeonProgress {
  return state.dungeons[id] ?? { bossDefeated: false, riftClosed: false, relicCollected: false };
}

function withDungeon(state: ProgressState, id: string, patch: Partial<DungeonProgress>): ProgressState {
  return { ...state, dungeons: { ...state.dungeons, [id]: { ...entry(state, id), ...patch } } };
}

export function isDungeonComplete(state: ProgressState, id: string): boolean {
  const d = entry(state, id);
  return d.bossDefeated && d.riftClosed && d.relicCollected;
}

export function isTierComplete(defs: readonly DungeonDef[], state: ProgressState, tier: number): boolean {
  const inTier = defs.filter((d) => d.tier === tier);
  return inTier.length > 0 && inTier.every((d) => isDungeonComplete(state, d.id));
}

/** A tier is open when every dungeon of every earlier tier is complete. */
export function isTierUnlocked(defs: readonly DungeonDef[], state: ProgressState, tier: number): boolean {
  return defs.filter((d) => d.tier < tier).every((d) => isDungeonComplete(state, d.id));
}

export function canEnterDungeon(defs: readonly DungeonDef[], state: ProgressState, id: string): boolean {
  const def = defs.find((d) => d.id === id);
  return def !== undefined && isTierUnlocked(defs, state, def.tier) && (def.after === undefined || isDungeonComplete(state, def.after));
}

export function isFinaleUnlocked(defs: readonly DungeonDef[], state: ProgressState): boolean {
  return defs.length > 0 && defs.every((d) => isDungeonComplete(state, d.id));
}

export function relicCount(defs: readonly DungeonDef[], state: ProgressState): number {
  return defs.filter((d) => entry(state, d.id).relicCollected).length;
}

/** Number of fully completed pairs; story revelations key off this. */
export function completedTiers(defs: readonly DungeonDef[], state: ProgressState): number {
  const tiers = [...new Set(defs.map((d) => d.tier))];
  return tiers.filter((t) => isTierComplete(defs, state, t)).length;
}

export function hasSpell(state: ProgressState, spell: string): boolean {
  return state.spells.includes(spell);
}

/** Spells are permanent the moment they are picked up. Idempotent. */
export function acquireSpell(state: ProgressState, spell: string): ProgressState {
  if (hasSpell(state, spell)) return state;
  return { ...state, spells: [...state.spells, spell].sort() };
}

/** Defeating the boss severs its link to the rift, which closes it. */
export function defeatBoss(state: ProgressState, id: string): ProgressState {
  return withDungeon(state, id, { bossDefeated: true, riftClosed: true });
}

export function isRelicAvailable(state: ProgressState, id: string): boolean {
  const d = entry(state, id);
  return d.bossDefeated && d.riftClosed && !d.relicCollected;
}

/**
 * Collect the relic. Only possible once the rift is closed; collecting twice
 * changes nothing (no duplicate relics on re-entry).
 */
export function collectRelic(state: ProgressState, id: string): ProgressState {
  if (!isRelicAvailable(state, id)) return state;
  return withDungeon(state, id, { relicCollected: true });
}

/** Spells every player is guaranteed to have when a tier opens. */
export function guaranteedSpells(defs: readonly DungeonDef[], tier: number): string[] {
  return defs
    .filter((d) => d.tier < tier)
    .map((d) => d.spell)
    .sort();
}
