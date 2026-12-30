// What the story pass still owes, for tests/flags.test.ts and tests/story_orders.test.ts. Nothing is skipped because of
// it: a test that meets one of these knows that it is not there yet, and fails as soon as an entry is no longer true.
// Whoever writes a scene, sets a trigger or hangs a bell takes the entry out. At the end of the pass every list is empty.

/** Scenes that are only a line or two so far. Each begins with the step ["label","stub"], which goes when it is written. */
export const UNWRITTEN: Readonly<Record<string, string>> = {
  quarrel: 'part 2', next_door: 'part 2', story_seven: 'part 2', seven_bell: 'part 2', last_door: 'part 2', last_bell: 'part 2', last_bell_auto: 'part 2',
  ball: 'part 2', evening: 'part 2', lab_notebook: 'part 2', ending_last: 'part 2', veil_landing: 'part 2', veil_throne_2: 'part 2',
  brakka_board: 'part 4', slate_rest: 'part 4', slate_tag: 'part 4', brannoch_wand: 'part 4', halvenne_letter: 'part 4', halvenne_camp: 'part 4',
};
