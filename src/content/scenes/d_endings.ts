// Scene 9, at the lake in the evening: the choice and the two endings. The people stand at `intro_oswin`, where
// Oswin fell on the first morning: open grass (the trees below `from_veil` cover whoever stands there).
//
// `choice_eyes`     the dog's two eyes; stays up behind the ["choice"]. Option 0 must be "Let Oswin go", option 1 "Let them
//                   stay". For "are you sure?" use ["shot", "d5_eyes", "lean", "brown"] or "both", and ["shot", "d5_eyes"] to go back.
// `ending_release`  and `ending_union` go from the answer to the last picture, which stays up; the script "ending_last" and ["credits"] follow.
// `ending_home`     Release only: the village at evening, after the credits.
import type { SceneDef } from '../../game/cinema/types';

// After a place like '@mark:1:0' comes an unused number, then speed, seconds or facing, as in scripts.

const at = (x: number, y: number): string => `@intro_oswin:${x}:${y}`;
const RUN: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];

const scenes: SceneDef[] = [
  { id: 'choice_eyes', hold: true, beats: [{ shot: 'd5_eyes', for: 1.6, in: 'dissolve', cues: [[0, 'music', 'none'], [0, 'bed', 'amb_lake']] }] },
  {
    id: 'ending_release', hold: true,
    beats: [
      {
        field: true, for: 3.2, in: 'dissolve',
        cues: [
          [0, 'music', 'none'], [0, 'light', 'evening', 0], [0, 'bed', 'amb_lake'], [0, 'place', 'player', at(0, 0), 0, 'right'], [0, 'place', 'dog', at(1, 0), 0, 'left'], [0, 'close', 'player', 'dog'],
          [0.8, 'say', 'Oswin', "Thank you. I'm not frightened. Isn't that odd?"], [1.3, 'say', 'Oswin', 'Look after him, {hero}. He looked after me.'],
          [1.8, 'pose', 'player', 'raise', 2], [1.8, 'sfx', 'wand_hum'], [2, 'puff', 'motes', 'dog', 12], [2.6, 'puff', 'motes', 'dog', 12],
        ],
      },
      {
        // The light goes the other way now: out of the dog, to the brim of the hat for a while, and up.
        shot: 'b7_soul', for: 9, in: 'dissolve', look: { release: true, at: 'dog' },
        cues: [[0, 'pose', 'player', ''], [0, 'bed', 'amb_hush'], [0.5, 'music', 'cue_soul_whole'], [1.4, 'look', 'at', 'hat'], [5, 'look', 'at', 'sky']],
      },
      {
        field: true, for: 4.6,
        cues: [[0, 'pose', 'dog', 'still', 0], [0, 'bed', 'amb_lake'], [1.2, 'say', '{hero}', 'Goodbye, Oswin.'], [3, 'pose', 'player', 'kneel', 1], [3.8, 'say', '{hero}', '{dog}?']],
      },
      {
        shot: 'b8_eye', for: 3.8, look: { stage: 1, brown: true },
        cues: [[1, 'look', 'stage', 2], [1.3, 'look', 'stage', 3], [1.7, 'look', 'stage', 2], [2.2, 'sfx', 'breath_in'], [2.3, 'look', 'stage', 4], [2.4, 'look', 'stage', 5], [3.7, 'sfx', 'bark']],
      },
      {
        field: true, for: 9,
        cues: [
          [0, 'music', 'none'], [0, 'pose', 'player', ''], [0, 'pose', 'dog', 'bark', 5], [0, 'emote', 'dog', '!'], [0.3, 'sfx', 'bark'], [0.5, 'say', '{dog}', 'Woof!'], [0.9, 'pose', 'dog', ''],
          ...RUN.map(([x, y], i): [number, string, string, string, number, number] => [1 + i * 0.27, 'go', 'dog', at(x, y), 0, 80]),
          // Over nothing at all.
          [3.3, 'pose', 'dog', 'tumble', 3], [3.3, 'puff', 'dust', 'dog', 9], [3.3, 'sfx', 'flap'], [4.4, 'pose', 'dog', ''], [4.4, 'face', 'dog', 'left'], [4.7, 'pose', 'dog', 'wag', 6], [5, 'emote', 'player', 'heart'],
          [6.4, 'pose', 'dog', 'bark', 5], [6.4, 'sfx', 'bark'], [6.9, 'sfx', 'bark'], [7.3, 'pose', 'dog', ''], [7.6, 'say', '{hero}', 'All right, {dog}. One more cast.'], [8.9, 'wide'],
        ],
      },
      {
        shot: 'd6_release', for: 14, in: 'black', inFor: 1.6, look: { state: 'evening' },
        cues: [[0.1, 'place', 'player', '@intro_fish', 0, 'up'], [0.1, 'place', 'dog', '@intro_fish:1:0', 0, 'up'], [1.4, 'music', 'cue_last'], [4.4, 'sfx', 'air_high'], [7.5, 'sfx', 'wave_b']],
      },
    ],
    end: [['set', 'dog_plain']],
  },
  { id: 'ending_home', hold: true, beats: [{ shot: 'a2_village', for: 4.5, in: 'dissolve', look: { state: 'evening' }, cues: [[0, 'bed', 'amb_lake']] }] },
  {
    id: 'ending_union', hold: true,
    beats: [
      {
        field: true, for: 3.4, in: 'dissolve',
        cues: [
          [0, 'music', 'none'], [0, 'light', 'evening', 0], [0, 'bed', 'amb_lake'], [0, 'place', 'player', at(0, 0), 0, 'right'], [0, 'place', 'dog', at(1, 0), 0, 'left'], [0, 'close', 'player', 'dog'],
          [0.8, 'say', '{hero}', 'Stay. Both of you.'], [1.7, 'say', 'Oswin', "I can't promise who'll be here in the morning."], [2.4, 'say', '{hero}', "He'll want breakfast, whoever he is."], [3, 'puff', 'motes', 'dog', 8],
        ],
      },
      { shot: 'd5_eyes', for: 5.8, look: { wait: false }, cues: [[0.3, 'music', 'cue_soul_whole'], [0.8, 'look', 'settle', true], [4.4, 'sfx', 'breath_in']] },
      {
        field: true, for: 5.4,
        cues: [
          [0, 'pose', 'dog', 'paws', 0], [0.9, 'say', '{hero}', 'Oswin?'], [1.9, 'say', '{hero}', '{dog}?'], [2.6, 'pose', 'dog', ''], [2.6, 'face', 'dog', 'left'],
          [3.4, 'say', '{dog}', 'Yes. Both, I think. Can we go fishing?'], [3.9, 'emote', 'dog', 'note'], [5.3, 'wide'],
        ],
      },
      // A night passes.
      { black: true, for: 1.6, in: 'black', cues: [[0.5, 'music', 'none'], [0.5, 'place', 'player', '@intro_fish', 0, 'up'], [0.5, 'place', 'dog', '@intro_fish:1:0', 0, 'up'], [0.5, 'light', 'dawn', 0], [1.1, 'sfx', 'bird_a']] },
      {
        shot: 'd7_union', for: 18, in: 'dissolve', inFor: 1.6,
        cues: [[2.6, 'sfx', 'bird_b'], [6.4, 'say', '{dog}', "I think you've got a bite."], [6.8, 'look', 'bite', true], [6.8, 'sfx', 'drip'], [7.6, 'music', 'cue_last']],
      },
    ],
  },
];
export default scenes;
