// What the story pass still owes, for tests/flags.test.ts and tests/story_orders.test.ts. Nothing is skipped because of
// it: a test that meets one of these knows that it is not there yet, and fails as soon as an entry is no longer true.
// Whoever writes a scene, sets a trigger or hangs a bell takes the entry out. The pass is over: every list is empty.

/** Scenes that are only a line or two so far. Each begins with the step ["label","stub"], which goes when it is written. */
export const UNWRITTEN: Readonly<Record<string, string>> = {};

/** What the scenes hang on in the maps, exactly as the plan puts it there; until it is, the tests lay it down themselves. */
export interface Owed { map: string; part: string; e: { id: string; type: string; x: number; y: number; w: number; h: number; props: Record<string, string | number | boolean> } }
export const UNPLACED: readonly Owed[] = [];

/** Where the dog turns his head away in a scene that is not written yet. In the written game it is exactly five times (tests/flags.test.ts). */
export const AWAY_LEFT: readonly string[] = [];
