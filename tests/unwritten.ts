// What the story pass still owes, for tests/flags.test.ts and tests/story_orders.test.ts. Nothing is skipped because of
// it: a test that meets one of these knows that it is not there yet, and fails as soon as an entry is no longer true.
// Whoever writes a scene, sets a trigger or hangs a bell takes the entry out. At the end of the pass every list is empty.

/** Scenes that are only a line or two so far. Each begins with the step ["label","stub"], which goes when it is written. */
export const UNWRITTEN: Readonly<Record<string, string>> = {
  brakka_board: 'part 4', slate_rest: 'part 4', slate_tag: 'part 4', brannoch_wand: 'part 4', halvenne_letter: 'part 4', halvenne_camp: 'part 4',
};

/** What the scenes hang on in the maps, exactly as the plan puts it there; until it is, the tests lay it down themselves. */
export interface Owed { map: string; part: string; e: { id: string; type: string; x: number; y: number; w: number; h: number; props: Record<string, string | number | boolean> } }
export const UNPLACED: readonly Owed[] = [];

/** Where the dog turns his head away today. When the scenes of the main story are written there are five left (tests/flags.test.ts), and this list is empty. */
export const AWAY_LEFT: readonly string[] = ['after_d01', 'first_door', 'opening_7', 'story_tier_1']; // (the fifth: halvenne_letter, part 4)

/** People of the last evening who are at the lake and, until their houses know it, at home as well: `person()` in content-src/world/people.ts says when they are out. */
export const STILL_AT_HOME: Readonly<Record<string, string>> = { Maren: 'part 4', Nell: 'part 4', Dagny: 'part 4' };
