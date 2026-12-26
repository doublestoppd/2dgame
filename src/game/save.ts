// Save data: versioned, plain JSON, platform-neutral. Storage adapters live
// in src/platform/saves.ts.

import { createProgress, type ProgressState } from '../core/progression';

/** Raised whenever the world or the story changes too much to carry a game over. Older saves are recognised, never loaded. */
export const SAVE_VERSION = 3;
/** Cells of the world map picture: FOG_PER x FOG_PER for each of its 16 x 12 screens. */
export const FOG_PER = 3;
export const FOG_W = 48;
export const FOG_H = 36;

export interface Settings {
  music: number; // 0..10
  sfx: number; // 0..10
  reduceFlash: boolean;
}

export interface SaveData {
  v: number;
  hero: string;
  dog: string;
  /** Where the player (re)appears: last door, waystone or rest point. */
  map: string;
  spawn: string;
  hp: number; // half-hearts
  fragments: number;
  crowns: number;
  rings: string[];
  equipped: string[];
  spell: string | null;
  progress: ProgressState;
  /** Permanent flags: opened chests, doors, story events, waystones ... */
  flags: string[];
  /** Small keys held, per dungeon id. */
  keys: Record<string, number>;
  /** Consumables and countable items. */
  items: Record<string, number>;
  /** Quest id -> stage id ("done" when finished). */
  quests: Record<string, string>;
  /** Explored overworld sub-cells, FOG_W * FOG_H characters of 0/1. */
  fog: string;
  /** Keepsakes found (keep_01 ...), in the order they were found: what stands on the shelf at home. */
  keepsakes: string[];
  /** Player map pins as fog cell indices. */
  pins: number[];
  playtime: number;
  settings: Settings;
}

export const BASE_HP = 6;
export const FRAGMENTS_PER_HEART = 4;
/** Limits a loaded save is held to: 20 hearts, a purse the HUD can show, names that fit the screen. */
export const MAX_FRAGMENTS = (20 - BASE_HP / 2) * FRAGMENTS_PER_HEART;
export const MAX_CROWNS = 99999;
export const MAX_COUNT = 999;
export const NAME_MAX = 8;

export function newSave(hero: string, dog: string, map: string, spawn: string): SaveData {
  return {
    v: SAVE_VERSION, hero, dog, map, spawn, hp: BASE_HP, fragments: 0, crowns: 0, rings: [], equipped: [], spell: null,
    progress: createProgress(), flags: [], keys: {}, items: {}, quests: {}, keepsakes: [], fog: '0'.repeat(FOG_W * FOG_H), pins: [], playtime: 0,
    settings: { music: 6, sfx: 8, reduceFlash: false },
  };
}

export function maxHp(s: SaveData): number {
  return BASE_HP + 2 * Math.floor(s.fragments / FRAGMENTS_PER_HEART);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
/** Counts (items, keys): whole numbers from 0 to MAX_COUNT; fractions are cut, negatives dropped. */
function numRec(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isObj(v)) {
    for (const [k, x] of Object.entries(v)) {
      if (typeof x !== 'number' || !Number.isFinite(x)) continue;
      const n = Math.min(MAX_COUNT, Math.floor(x));
      if (n >= 0) out[k] = n;
    }
  }
  return out;
}
/** A hero or dog name: plain letters, digits and spaces, at most NAME_MAX long. */
function cleanName(v: string, fallback: string): string {
  const name = v.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, NAME_MAX).trim();
  return name === '' ? fallback : name;
}

export function normalizeSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const vol = (x: unknown, d: number): number => Math.max(0, Math.min(10, Math.round(num(x, d))));
  return { music: vol(s.music, 6), sfx: vol(s.sfx, 8), reduceFlash: s.reduceFlash === true };
}

/** JSON text or an already parsed value; undefined when the text is not JSON. */
function parsed(input: unknown): unknown {
  if (typeof input !== 'string') return input;
  try {
    return JSON.parse(input);
  } catch {
    return undefined;
  }
}

/** Is this a save of an earlier version of the game? It cannot be continued; the title screen says so. */
export function isOlderSave(input: unknown): boolean {
  const raw = parsed(input);
  return isObj(raw) && typeof raw.v === 'number' && raw.v >= 1 && raw.v < SAVE_VERSION && typeof raw.hero === 'string';
}

/**
 * Validate and normalise untrusted save data (from storage or an imported
 * file). Unknown or damaged fields fall back to safe defaults instead of
 * discarding the save. Returns null only when it is not a save at all or
 * comes from another version of the game (older ones are not carried over).
 */
export function loadSave(input: unknown): SaveData | null {
  const raw = parsed(input);
  if (!isObj(raw) || raw.v !== SAVE_VERSION) return null;
  if (typeof raw.hero !== 'string' || typeof raw.map !== 'string') return null;
  const base = newSave(cleanName(raw.hero, 'Hero'), cleanName(typeof raw.dog === 'string' ? raw.dog : '', 'Dog'), raw.map, typeof raw.spawn === 'string' ? raw.spawn : '');
  const progress = createProgress();
  if (isObj(raw.progress)) {
    progress.spells = strArr(raw.progress.spells).sort();
    if (isObj(raw.progress.dungeons)) {
      for (const [id, d] of Object.entries(raw.progress.dungeons)) {
        if (isObj(d)) progress.dungeons[id] = { bossDefeated: d.bossDefeated === true, riftClosed: d.riftClosed === true, relicCollected: d.relicCollected === true };
      }
    }
  }
  const quests: Record<string, string> = {};
  if (isObj(raw.quests)) for (const [k, x] of Object.entries(raw.quests)) if (typeof x === 'string') quests[k] = x;
  const rings = [...new Set(strArr(raw.rings))];
  const s: SaveData = {
    ...base,
    fragments: Math.max(0, Math.min(MAX_FRAGMENTS, Math.floor(num(raw.fragments, 0)))),
    crowns: Math.max(0, Math.min(MAX_CROWNS, Math.floor(num(raw.crowns, 0)))),
    rings,
    equipped: strArr(raw.equipped).filter((r) => rings.includes(r)).slice(0, 2),
    spell: typeof raw.spell === 'string' && progress.spells.includes(raw.spell) ? raw.spell : (progress.spells[0] ?? null),
    progress,
    flags: [...new Set(strArr(raw.flags))].sort(),
    keys: numRec(raw.keys),
    items: numRec(raw.items),
    quests,
    keepsakes: [...new Set(strArr(raw.keepsakes))],
    fog: typeof raw.fog === 'string' && raw.fog.length === FOG_W * FOG_H ? raw.fog : base.fog,
    pins: Array.isArray(raw.pins) ? raw.pins.filter((p): p is number => Number.isInteger(p) && p >= 0 && p < FOG_W * FOG_H) : [],
    playtime: Math.max(0, num(raw.playtime, 0)),
    settings: normalizeSettings(raw.settings),
  };
  s.hp = Math.max(1, Math.min(maxHp(s), Math.floor(num(raw.hp, maxHp(s)))));
  return s;
}
