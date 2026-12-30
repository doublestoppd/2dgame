// What the story pass still owes, for tests/flags.test.ts and tests/story_orders.test.ts. Nothing is skipped because of
// it: a test that meets one of these knows that it is not there yet, and fails as soon as an entry is no longer true.
// Whoever writes a scene, sets a trigger or hangs a bell takes the entry out. At the end of the pass every list is empty.

/** Scenes that are only a line or two so far. Each begins with the step ["label","stub"], which goes when it is written. */
export const UNWRITTEN: Readonly<Record<string, string>> = {
  quarrel: 'part 2', next_door: 'part 2', story_seven: 'part 2', seven_bell: 'part 2', last_door: 'part 2', last_bell: 'part 2', last_bell_auto: 'part 2',
  ball: 'part 2', evening: 'part 2', lab_notebook: 'part 2', ending_last: 'part 2', veil_landing: 'part 2', veil_throne_2: 'part 2',
};

/** What the scenes hang on in the maps, exactly as the plan puts it there; until it is, the tests lay it down themselves. */
export interface Owed { map: string; part: string; e: { id: string; type: string; x: number; y: number; w: number; h: number; props: Record<string, string | number | boolean> } }
/** The doorstep of each gateway: the three columns before the door, two rows deep. */
const DOORS: Readonly<Record<string, readonly [x: number, y: number, tier: number]>> = { d05: [154, 47, 3], d06: [36, 84, 3], d07: [154, 84, 4], d08: [154, 32, 4] };
const doorstep = (d: string, script: string, cond: string): Owed => {
  const [x, y, tier] = DOORS[d]!;
  return { map: 'overworld', part: 'part 5', e: { id: `${script}_${d}`, type: 'trigger', x: x - 1, y: y + 1, w: 3, h: 2, props: { script, once: `seen.${script}`, armed: true, cond: `tier:${tier},is:wand,!dungeon:${d},${cond}` } } };
};
const lastBell = { look: 'wall', answer: 'bell_far', after: 3, strokes: 3, answerIf: 'boss:d07', heard: 'bell.last', when: 'relics>=7' };
export const UNPLACED: readonly Owed[] = [
  ...['d05', 'd06', 'd07', 'd08'].map((d) => doorstep(d, 'next_door', 'seen.quarrel')),
  ...['d07', 'd08'].map((d) => doorstep(d, 'last_door', 'relics>=7')),
  { map: 'd06_f2', part: 'part 3', e: { id: 'lab_desk', type: 'critter', x: 4, y: 2, w: 1, h: 1, props: { kind: 'spot', script: 'lab_notebook' } } },
  { map: 'd07_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 10, y: 8, w: 1, h: 1, props: { ...lastBell } } },
  { map: 'd08_f3', part: 'part 3', e: { id: 'gate_bell', type: 'bell', x: 39, y: 17, w: 1, h: 1, props: { ...lastBell, answerIf: 'boss:d08' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'ball_bank', type: 'trigger', x: 80, y: 81, w: 10, h: 9, props: { script: 'ball', once: 'seen.ball', cond: 'relics>=8' } } },
  // (Whoever comes to the shore another way finds it there, after the evening.)
  { map: 'overworld', part: 'part 5', e: { id: 'ball_shore', type: 'trigger', x: 90, y: 81, w: 10, h: 9, props: { script: 'ball', once: 'seen.ball', cond: 'relics>=8,seen.evening' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'evening_shore', type: 'trigger', x: 90, y: 81, w: 10, h: 9, props: { script: 'evening', once: 'seen.evening', cond: 'relics>=8' } } },
  // The scenes and people of the towns in the east (content-src/towns/people/stonehaven.ts, sunwell.ts, emberstead.ts).
  { map: 'd03_f2', part: 'part 3', e: { id: 'rest_words', type: 'trigger', x: 12, y: 19, w: 6, h: 7, props: { script: 'slate_rest', once: 'seen.slate_rest', cond: '!dungeon:d03' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'l4_slate_tag', type: 'trigger', x: 112, y: 31, w: 7, h: 4, props: { script: 'slate_tag', cond: 'dungeon:d03,!seen.slate_tag' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'j4_arn', type: 'npc', x: 97, y: 32, w: 1, h: 1, props: { name: 'Arn', look: 'arn', script: 'town_stonehaven_arn', cond: '!quest:q_sh_ore=done' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'p8_ilse', type: 'npc', x: 157, y: 67, w: 1, h: 1, props: { name: 'Ilse', look: 'ilse', script: 'town_sunwell_ilse', cond: '!quest:q_su_scarab=done,!ending_seen' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'm10_garnet', type: 'npc', x: 126, y: 86, w: 1, h: 1, props: { name: 'Garnet', look: 'villager', script: 'town_emberstead_garnet' } } },
  // The evening at the hole: they are not at home meanwhile (content-src/maps/interiors.ts). Jo and Slate, who live out of doors, only move over.
  { map: 'overworld', part: 'part 5', e: { id: 'j10_maren', type: 'npc', x: 92, y: 87, w: 1, h: 1, props: { name: 'Elder Maren', look: 'wb_elder_maren', script: 'town_wb_elder_maren', cond: 'seen.evening,!veil.stabilised' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'j10_nell', type: 'npc', x: 93, y: 88, w: 1, h: 1, props: { name: 'Nell', look: 'wb_home_nell', script: 'town_wb_home_nell', cond: 'seen.evening,!veil.stabilised' } } },
  { map: 'overworld', part: 'part 5', e: { id: 'j10_dagny', type: 'npc', x: 94, y: 88, w: 1, h: 1, props: { name: 'Forgemaster Dagny', look: 'em_forge_valka', script: 'town_em_forge_valka', cond: 'seen.evening,!veil.stabilised' } } },
];

/** Where the dog turns his head away today. When the scenes of the main story are written there are five left (tests/flags.test.ts), and this list is empty. */
export const AWAY_LEFT: readonly string[] = ['first_door', 'news_d05', 'news_d06', 'nudge_1', 'opening_5', 'opening_7', 'story_tier_4', 'halvenne_letter'];
