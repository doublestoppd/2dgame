// Builds the throwaway save used by "Playtest" from the editor's test
// inventory choices. Pure data in, pure data out (no DOM, no storage), so it
// is unit tested in node. The real player save is never read or written.

import { acquireSpell, collectRelic, defeatBoss, type DungeonDef } from '../core/progression';
import { FRAGMENTS_PER_HEART, newSave, type SaveData } from '../game/save';

/** localStorage key for the editor's test-inventory choices (editor only). */
export const KEY_TEST_INVENTORY = 'eoa.editor.testInventory.v1';

export const MIN_HEARTS = 3;
export const MAX_HEARTS = 20;

export interface TestInventory {
  /** Give the hero the wand (needed to cast any spell). */
  wand: boolean;
  /** Spell ids the hero already knows. */
  spells: string[];
  hearts: number;
  crowns: number;
  /** Small keys for the dungeon of the map being tested. */
  keys: number;
  bossKey: boolean;
  dungeonMap: boolean;
  compass: boolean;
  /** Dungeon ids treated as fully completed (boss, rift and relic). */
  completed: string[];
  /** Ring ids owned. */
  rings: string[];
  /** Extra story flags, comma separated, exactly as typed. */
  extraFlags: string;
}

export function defaultTestInventory(): TestInventory {
  return { wand: true, spells: [], hearts: MIN_HEARTS, crowns: 0, keys: 0, bossKey: false, dungeonMap: false, compass: false, completed: [], rings: [], extraFlags: '' };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x !== ''))] : []);
const int = (v: unknown, min: number, max: number, def: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : def;

/** Clean up choices loaded from storage (anything odd falls back to defaults). */
export function normalizeTestInventory(raw: unknown): TestInventory {
  const d = defaultTestInventory();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  return {
    wand: typeof r.wand === 'boolean' ? r.wand : d.wand,
    spells: strings(r.spells),
    hearts: int(r.hearts, MIN_HEARTS, MAX_HEARTS, d.hearts),
    crowns: int(r.crowns, 0, 99999, d.crowns),
    keys: int(r.keys, 0, 99, d.keys),
    bossKey: r.bossKey === true,
    dungeonMap: r.dungeonMap === true,
    compass: r.compass === true,
    completed: strings(r.completed),
    rings: strings(r.rings),
    extraFlags: typeof r.extraFlags === 'string' ? r.extraFlags : '',
  };
}

/** "a, b ,,c" -> ["a", "b", "c"] */
export function parseFlagList(text: string): string[] {
  return [...new Set(text.split(/[,\n]/).map((s) => s.trim()).filter((s) => s !== ''))];
}

export interface TestSaveContext {
  map: string;
  spawn: string;
  /** Dungeon the tested map belongs to (map property "dungeon"), '' if none. */
  dungeon: string;
  /** Spell ids in menu order; the first known one starts selected. */
  spellOrder?: readonly string[];
  /** Known dungeons; when given, unknown "completed" ids are ignored. */
  dungeons?: readonly DungeonDef[];
}

/** The save the playtest starts from. */
export function buildTestSave(inv: TestInventory, ctx: TestSaveContext): SaveData {
  const s = newSave('TESTER', 'DOG', ctx.map, ctx.spawn);
  const hearts = Math.max(MIN_HEARTS, Math.min(MAX_HEARTS, Math.round(inv.hearts)));
  s.fragments = (hearts - MIN_HEARTS) * FRAGMENTS_PER_HEART;
  s.hp = hearts * 2; // hp is counted in half-hearts
  s.crowns = Math.max(0, Math.round(inv.crowns));

  const order = ctx.spellOrder ?? inv.spells;
  for (const id of inv.spells) if (order.includes(id)) s.progress = acquireSpell(s.progress, id);
  s.spell = order.find((id) => s.progress.spells.includes(id)) ?? null;

  for (const id of inv.completed) {
    if (ctx.dungeons && !ctx.dungeons.some((d) => d.id === id)) continue;
    s.progress = collectRelic(defeatBoss(s.progress, id), id);
  }

  const flags = new Set<string>(parseFlagList(inv.extraFlags));
  if (inv.wand) flags.add('has_wand');
  if (ctx.dungeon !== '') {
    if (inv.keys > 0) s.keys[ctx.dungeon] = Math.round(inv.keys);
    if (inv.bossKey) flags.add(`bosskey.${ctx.dungeon}`);
    if (inv.dungeonMap) flags.add(`dmap.${ctx.dungeon}`);
    if (inv.compass) flags.add(`compass.${ctx.dungeon}`);
  }
  s.flags = [...flags].sort();
  s.rings = [...new Set(inv.rings)];
  s.equipped = s.rings.slice(0, 2);
  return s;
}
