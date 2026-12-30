// What the story pass still owes in wording, for tests/american, tests/banned_words, tests/no_solution and tests/keepsakes.
// Nothing is skipped because of it: every file that is not in a list is held to the rule, and a file that has been put
// right makes the test fail until it is taken out of the list. At the end of the pass every list is empty.

/** Files with British words or turns of phrase. (Text made by a generator counts for the file it is made from.) */
export const BRITISH_LEFT: Readonly<Record<string, string>> = {
  'src/content/scripts/story.json': 'part 2', 'src/content/scripts/veil.json': 'part 2', 'src/content/scripts/vest.json': 'part 2', 'src/content/text/story.json': 'part 2',
  'src/content/scenes/b_oswin.ts': 'part 2', 'src/content/scenes/c_veil.ts': 'part 2', 'src/content/scenes/d_vaelkor.ts': 'part 2', 'src/game/bosses/vaelkor.ts': 'part 2',
  'src/content/hints/hints.json': 'part 3', 'content-src/maps/d02.ts': 'part 3', 'content-src/maps/d07.ts': 'part 3',
  'content-src/towns/people/willowbrook.ts': 'part 4', 'content-src/towns/people/leafhollow.ts': 'part 4', 'content-src/towns/people/stillwater.ts': 'part 4', 'content-src/towns/people/reedbank.ts': 'part 4',
  'content-src/towns/people/stonehaven.ts': 'part 4', 'content-src/towns/people/frostwick.ts': 'part 4', 'content-src/towns/people/sunwell.ts': 'part 4', 'content-src/towns/people/emberstead.ts': 'part 4',
  'content-src/overworld/towns.ts': 'part 4',
};

/** Files that call something going up a lift. */
export const LIFT_LEFT: Readonly<Record<string, string>> = { 'src/content/hints/hints.json': 'part 3', 'content-src/maps/d05.ts': 'part 3' };

/** Files with a word or a habit that is gone (scripts/wording.ts). */
export const BANNED_LEFT: Readonly<Record<string, string>> = {
  'src/content/scripts/story.json': 'part 2', 'src/content/scripts/veil.json': 'part 2', 'src/game/bosses/d07_rift_knight.ts': 'part 2',
  'src/content/enemies/d05.json': 'part 3', 'content-src/maps/d02.ts': 'part 3', 'content-src/maps/d03.ts': 'part 3', 'content-src/maps/d08.ts': 'part 3', 'content-src/maps/veil.ts': 'part 3',
  'content-src/towns/people/frostwick.ts': 'part 4', 'content-src/towns/people/sunwell.ts': 'part 4', 'content-src/maps/interiors.ts': 'part 4',
};

/** Files in which somebody says how it is done. */
export const SOLUTION_LEFT: Readonly<Record<string, string>> = {};

/** Keepsakes that lie nowhere yet. */
export const KEEPSAKES_LEFT: Readonly<Record<string, string>> = Object.fromEntries(['21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32'].map((n) => [`keep_${n}`, 'part 3']));

/** Items that nobody gives yet. (glacier_shard and reed_filter go out of the table when part 4 stops giving them.) */
export const ITEMS_LEFT: Readonly<Record<string, string>> = { guard_coat: 'part 3', iron_hoops: 'part 4', soup_jar: 'part 4', oilskin_lantern: 'part 4', winter_jar: 'part 4', reeds: 'part 4' };
