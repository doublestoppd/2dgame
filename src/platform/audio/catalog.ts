// Every piece the game can ask for, and what plays until a composer has written it. The plan behind this list
// (metres, keys, motifs, forms) is in the score plan; README.md says how to add a piece.

import { A_BED_OF } from './songs/a_beds';

/** New id -> what to play while it does not exist. Chains are fine; they must end at an original track or ''. */
export const FALLBACKS: Record<string, string> = {
  // Regions of the overworld (the south is "field").
  road: 'field', woods: 'field', lake: 'field', mountains: 'field', snow: 'field', desert: 'field', marsh: 'field', ash: 'field', northeast: 'field',
  // Caves by where they lie.
  cave_cold: 'cave', cave_strange: 'cave',
  // Settlements (Willowbrook is "town") and rooms.
  town_leafhollow: 'town', town_stillwater: 'town', town_stonehaven: 'town', town_frostwick: 'town', town_sunwell: 'town', town_reedbank: 'town', town_emberstead: 'town',
  cosy: 'town', home: 'town',
  // Moments.
  dawn: 'title', sorrow: 'veil', wonder: 'title', mystery: 'cave', quarrel: 'veil', memory: 'veil', choice: 'ending', fishing: 'town', toy: 'town', credits: 'ending', gameover: '',
  // The other world.
  breach: 'boss', citadel: 'veil',
  // Cues of the picture scenes, for a build without their own short tracks.
  cue_dawn: 'dawn', cue_breach: 'breach', cue_vaelkor: 'breach', cue_soul: 'sorrow', cue_soul_whole: 'choice', cue_green: 'wonder', cue_memory: 'memory', cue_memory_open: 'memory',
  cue_wash: 'veil', cue_mended: 'wonder', cue_last: 'ending',
  // Guardians and other big fights.
  boss_heavy: 'boss', boss_swift: 'boss', boss_wild: 'boss',
};

/** Short fanfares. While one is missing, the plain sound effect plays instead. */
export const STINGS = [
  'sting_item', 'sting_keepsake', 'sting_heart', 'sting_spell', 'sting_stone', 'sting_cleared', 'sting_secret', 'sting_swap', 'sting_victory', 'sting_catch', 'sting_quest',
] as const;
export type StingId = (typeof STINGS)[number];

/** Which guardian fights to which piece ("boss" = the original guardian tune, extended). */
export const BOSS_PIECE: Record<string, string> = {
  d01_warden: 'boss', d01_hollow_bloom: 'boss',
  d02_sentinel: 'boss', d02_abyssal_maw: 'boss_heavy',
  d03_burrower: 'boss_heavy', d03_crystal_colossus: 'boss_heavy',
  d04_storm_sentinel: 'boss_swift', d04_tempest_wyrm: 'boss_swift',
  d05_arc_sentinel: 'boss', d05_living_engine: 'boss_heavy',
  d06_faceless_keeper: 'boss_swift', d06_the_unseen: 'boss_swift',
  d07_rift_knight: 'boss_swift', d07_severed_titan: 'boss_heavy',
  d08_betweenwalker: 'boss_swift', d08_veilkeeper: 'boss',
  vaelkor: 'finalboss',
};
export const OPTIONAL_BOSS_PIECE = 'boss_wild';

/** Ambience bed of each region, town and kind of place. Composer A may add beds of their own in beds.ts. */
export const BED_OF: Record<string, string> = {
  field: 'woods', road: 'wind', woods: 'woods', lake: 'water', mountains: 'wind', snow: 'wind', desert: 'wind', marsh: 'water', ash: 'wind', northeast: 'wind',
  cave: 'cave', cave_cold: 'cave', cave_strange: 'cave', town_stillwater: 'water', d02: 'water',
  d03: 'cave', d04: 'highwind', d06: 'cave', d08: 'cracks', veil: 'cracks', citadel: 'wind', mystery: 'surf',
  ...A_BED_OF,
};
