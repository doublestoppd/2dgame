// What the story pass still owes in wording, for tests/american, tests/banned_words, tests/no_solution and tests/keepsakes.
// Nothing is skipped because of it: every file that is not in a list is held to the rule, and a file that has been put
// right makes the test fail until it is taken out of the list. The pass is over: every list is empty.

/** Files with British words or turns of phrase. (Text made by a generator counts for the file it is made from.) */
export const BRITISH_LEFT: Readonly<Record<string, string>> = {};

/** Files that call something going up a lift. */
export const LIFT_LEFT: Readonly<Record<string, string>> = {};

/** Files with a word or a habit that is gone (scripts/wording.ts). */
export const BANNED_LEFT: Readonly<Record<string, string>> = {};

/** Files in which somebody says how it is done. */
export const SOLUTION_LEFT: Readonly<Record<string, string>> = {};

/** Keepsakes that lie nowhere yet. */
export const KEEPSAKES_LEFT: Readonly<Record<string, string>> = {};

/** Items that nobody gives yet. */
export const ITEMS_LEFT: Readonly<Record<string, string>> = {};
