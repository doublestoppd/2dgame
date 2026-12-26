// Loads all creative data from src/content/**. Every JSON file in a folder is
// merged into one table, so content can be split across files freely.

import dungeonData from '../content/dungeons.json';
import keepsakeData from '../content/keepsakes.json';
import regionData from '../content/regions.json';
import type { DungeonDef } from '../core/progression';
import type { EnemyDef, FishDef, ItemDef, LookDef, QuestDef, RingDef, ScriptStep, ShopDef, SpellDef } from './types';

const files = import.meta.glob('../content/**/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;

function table<T>(folder: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [path, mod] of Object.entries(files)) {
    if (!path.includes(`/content/${folder}/`)) continue;
    for (const [k, v] of Object.entries(mod)) if (!k.startsWith('_')) out[k] = v as T;
  }
  return out;
}

export const DUNGEONS: DungeonDef[] = dungeonData.dungeons;
/** Small belongings from the other world, by id (keep_01 ...). `kind` names the picture: `keep:<kind>`. */
export const KEEPSAKES: Record<string, { kind: string; name: string; text: string }> = keepsakeData.keepsakes;
/** Regions of the overworld by digit (see src/core/world.ts). */
export const REGIONS: Record<string, { name: string; music: string; /** A second country under the same digit, from this screen column on. */ east?: { from: number; name: string } } | undefined> = regionData.regions;
export const ENEMIES = table<EnemyDef>('enemies');
export const SCRIPTS = table<ScriptStep[]>('scripts');
export const QUESTS = table<QuestDef>('quests');
export const SHOPS = table<ShopDef>('shops');
export const LOOKS = table<LookDef>('looks');
export const RINGS = table<RingDef>('rings');
export const ITEMS = table<ItemDef>('items');
export const SPELLS = table<SpellDef>('spells');
export const FISH = table<FishDef[]>('fish');
export const TEXT = table<string>('text');
/** Help for those who ask: map id -> room id ("0" on a map without rooms) -> [nudge, plain answer]. */
export const HINTS = table<Record<string, readonly string[]>>('hints');

/** Picture of something lying on the ground, from its item spec ("heal:2" is a life heart, not a tonic). */
export function specIcon(spec: string): string {
  const kind = spec.split(':')[0]!;
  if (kind === 'keepsake') return `keep:${KEEPSAKES[spec.split(':')[1] ?? '']?.kind ?? 'spoon'}`;
  if (spec === 'item:cork_vest') return 'icon:item_cork_vest';
  return kind === 'heal' ? 'icon:heart' : `icon:${kind}`;
}

export const SPELL_ORDER = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift'] as const;
export function dungeonName(id: string): string {
  return DUNGEONS.find((d) => d.id === id)?.name ?? id;
}
