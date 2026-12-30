// What the story pass still owes, for tests/flags.test.ts and tests/story_orders.test.ts. Nothing is skipped because of
// it: a test that meets one of these knows that it is not there yet, and fails as soon as an entry is no longer true.
// Whoever writes a scene, sets a trigger or hangs a bell takes the entry out. At the end of the pass every list is empty.

/** Scenes that are only a line or two so far. Each begins with the step ["label","stub"], which goes when it is written. */
export const UNWRITTEN: Readonly<Record<string, string>> = {
  quarrel: 'part 2', next_door: 'part 2', story_seven: 'part 2', seven_bell: 'part 2', last_door: 'part 2', last_bell: 'part 2', last_bell_auto: 'part 2',
  ball: 'part 2', evening: 'part 2', lab_notebook: 'part 2', ending_last: 'part 2', veil_landing: 'part 2', veil_throne_2: 'part 2',
  brakka_board: 'part 4', slate_rest: 'part 4', slate_tag: 'part 4', brannoch_wand: 'part 4', halvenne_letter: 'part 4', halvenne_camp: 'part 4',
};

/** What the scenes hang on in the maps, exactly as the plan puts it there; until it is, the tests lay it down themselves. */
export interface Owed { map: string; part: string; e: { id: string; type: string; x: number; y: number; w: number; h: number; props: Record<string, string | number | boolean> } }
const lastBell = { look: 'wall', answer: 'bell_far', after: 3, strokes: 3, answerIf: 'boss:d07', heard: 'bell.last', when: 'relics>=7' };
export const UNPLACED: readonly Owed[] = [
  { map: 'd06_f2', part: 'part 3', e: { id: 'lab_desk', type: 'critter', x: 4, y: 2, w: 1, h: 1, props: { kind: 'spot', script: 'lab_notebook' } } },
  { map: 'd07_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 10, y: 8, w: 1, h: 1, props: { ...lastBell } } },
  { map: 'd08_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 39, y: 17, w: 1, h: 1, props: { ...lastBell, answerIf: 'boss:d08' } } },
];

/** Where the dog turns his head away today. When the scenes of the main story are written there are five left (tests/flags.test.ts), and this list is empty. */
export const AWAY_LEFT: readonly string[] = ['first_door', 'news_d05', 'news_d06', 'nudge_1', 'opening_5', 'opening_7', 'story_tier_4'];

/** People of the last evening who are at the lake and, until their houses know it, at home as well: `person()` in content-src/world/people.ts says when they are out. */
export const STILL_AT_HOME: Readonly<Record<string, string>> = { Maren: 'part 4', Nell: 'part 4', Dagny: 'part 4' };
