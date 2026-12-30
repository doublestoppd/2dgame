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
/** The doorstep of each gateway: the three columns before the door, two rows deep. */
const DOORS: Readonly<Record<string, readonly [x: number, y: number, tier: number]>> = { d05: [154, 47, 3], d06: [36, 84, 3], d07: [154, 84, 4], d08: [154, 32, 4] };
const doorstep = (d: string, script: string, cond: string): Owed => {
  const [x, y, tier] = DOORS[d]!;
  return { map: 'overworld', part: 'part 2', e: { id: `${script}_${d}`, type: 'trigger', x: x - 1, y: y + 1, w: 3, h: 2, props: { script, once: `seen.${script}`, armed: true, cond: `tier:${tier},is:wand,!dungeon:${d},${cond}` } } };
};
const lastBell = { look: 'wall', answer: 'bell_far', after: 3, strokes: 3, answerIf: 'boss:d07', heard: 'bell.last', when: 'relics>=7' };
export const UNPLACED: readonly Owed[] = [
  ...['d05', 'd06', 'd07', 'd08'].map((d) => doorstep(d, 'next_door', 'seen.quarrel')),
  ...['d07', 'd08'].map((d) => doorstep(d, 'last_door', 'relics>=7')),
  { map: 'd06_f2', part: 'part 3', e: { id: 'lab_desk', type: 'critter', x: 4, y: 2, w: 1, h: 1, props: { kind: 'spot', script: 'lab_notebook' } } },
  { map: 'd07_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 10, y: 8, w: 1, h: 1, props: { ...lastBell } } },
  { map: 'd08_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 39, y: 17, w: 1, h: 1, props: { ...lastBell, answerIf: 'boss:d08' } } },
  { map: 'overworld', part: 'part 2', e: { id: 'ball_bank', type: 'trigger', x: 80, y: 81, w: 10, h: 9, props: { script: 'ball', once: 'seen.ball', cond: 'relics>=8' } } },
  // (Whoever comes to the shore another way finds it there, after the evening.)
  { map: 'overworld', part: 'part 2', e: { id: 'ball_shore', type: 'trigger', x: 90, y: 81, w: 10, h: 9, props: { script: 'ball', once: 'seen.ball', cond: 'relics>=8,seen.evening' } } },
  { map: 'overworld', part: 'part 2', e: { id: 'evening_shore', type: 'trigger', x: 90, y: 81, w: 10, h: 9, props: { script: 'evening', once: 'seen.evening', cond: 'relics>=8' } } },
];

/** Where the dog turns his head away today. When the scenes of the main story are written there are five left (tests/flags.test.ts), and this list is empty. */
export const AWAY_LEFT: readonly string[] = ['first_door', 'news_d05', 'news_d06', 'nudge_1', 'opening_5', 'opening_7', 'story_tier_4'];
