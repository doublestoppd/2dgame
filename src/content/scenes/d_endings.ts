// Scene 9, at the lake in the evening: the choice and the two endings. The people stand at `intro_oswin`, where
// Oswin fell on the first morning: open grass (the trees below `from_veil` cover whoever stands there).
//
// `choice_eyes`     the dog's two eyes; stays up behind the ["choice"]. Option 0 must be "Let Oswin go", option 1 "Let them
//                   stay". For "are you sure?" use ["shot", "d5_eyes", "lean", "brown"] or "both", and ["shot", "d5_eyes"] to go back.
// `ending_release`  and `ending_union` go from the answer to the last picture, which stays up; the script "ending_last" and ["credits"] follow.
// `ending_home`     Release only: the village at evening, after the credits.
import type { Cue, SceneDef } from '../../game/cinema/types';

// After a place like '@mark:1:0' comes an unused number, then speed, seconds or facing, as in scripts.

const at = (x: number, y: number): string => `@intro_oswin:${x}:${y}`;
const RUN: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];

const scenes: SceneDef[] = [
  { id: 'choice_eyes', hold: true, beats: [{ shot: 'd5_eyes', for: 1.6, in: 'dissolve', cues: [[0, 'music', 'none'], [0, 'bed', 'amb_lake']] }] },
  {
    id: 'ending_release', hold: true,
    beats: [
      {
        field: true, for: 5.4, in: 'dissolve',
        cues: [
          [0, 'music', 'none'], [0, 'light', 'evening', 0], [0, 'bed', 'amb_lake'], [0, 'place', 'player', at(0, 0), 0, 'right'], [0, 'place', 'dog', at(1, 0), 0, 'left'], [0, 'close', 'player', 'dog'],
          [0.8, 'say', 'Oswin', "I never paid Brannoch for the candles, it was a whole box, the blue ones. Could you do that?"], [1, 'say', '{hero}', "Yeah. I'll pay him."],
          [1.8, 'pose', 'player', 'raise', 2], [1.8, 'sfx', 'wand_hum'], [2.6, 'pose', 'dog', 'sit', 1], [3.8, 'say', 'Oswin', 'Bye, {hero}.'], [4.1, 'puff', 'motes', 'dog', 12], [4.7, 'puff', 'motes', 'dog', 14],
        ],
      },
      {
        // The light goes the other way now: out of the dog, to the brim of the hat for a while, and up.
        shot: 'b7_soul', for: 9, in: 'dissolve', look: { release: true, at: 'dog' },
        cues: [[0, 'pose', 'player', ''], [0, 'bed', 'amb_hush'], [0.5, 'music', 'cue_soul_whole'], [1.4, 'look', 'at', 'hat'], [5, 'look', 'at', 'sky']],
      },
      {
        field: true, for: 4.2,
        cues: [[0, 'pose', 'dog', 'still', 0], [0, 'bed', 'amb_lake'], [2, 'pose', 'player', 'kneel', 1], [3.4, 'say', '{hero}', '{dog}?']],
      },
      {
        shot: 'b8_eye', for: 3.8, look: { stage: 1, brown: true },
        cues: [[1, 'look', 'stage', 2], [1.3, 'look', 'stage', 3], [1.7, 'look', 'stage', 2], [2.2, 'sfx', 'breath_in'], [2.3, 'look', 'stage', 4], [2.4, 'look', 'stage', 5], [3.7, 'sfx', 'bark']],
      },
      {
        field: true, for: 8.4,
        cues: [
          [0, 'music', 'none'], [0, 'pose', 'player', ''], [0, 'pose', 'dog', 'bark', 5], [0, 'emote', 'dog', '!'], [0.3, 'sfx', 'bark'], [0.5, 'say', '{dog}', 'Woof!'], [0.9, 'pose', 'dog', ''],
          ...RUN.map(([x, y], i): [number, string, string, string, number, number] => [1 + i * 0.27, 'go', 'dog', at(x, y), 0, 80]),
          // Over nothing at all.
          [3.3, 'pose', 'dog', 'tumble', 3], [3.3, 'puff', 'dust', 'dog', 9], [3.3, 'sfx', 'flap'], [4.4, 'pose', 'dog', ''], [4.4, 'face', 'dog', 'left'], [4.7, 'pose', 'dog', 'wag', 6], [5, 'emote', 'player', 'heart'],
          [6.4, 'pose', 'dog', 'bark', 5], [6.4, 'sfx', 'bark'], [6.9, 'sfx', 'bark'], [7.3, 'pose', 'dog', ''], [7.8, 'wide'],
        ],
      },
      {
        shot: 'd6_release', for: 10, in: 'black', inFor: 1.6, look: { state: 'evening' },
        cues: [[0.1, 'place', 'player', '@intro_fish', 0, 'up'], [0.1, 'place', 'dog', '@intro_fish:1:0', 0, 'up'], [1.4, 'music', 'cue_last'], [4.4, 'sfx', 'air_high'], [7.5, 'sfx', 'wave_b']],
      },
      // Next morning, at home. Two bowls out of habit, and somebody drinks the tea.
      { shot: 'two_bowls', for: 6.4, in: 'black', inFor: 1.4, cues: [[0, 'bed', 'amb_hush'], [0.4, 'sfx', 'bird_a'], [0.9, 'sfx', 'tag_click'], ...[2.1, 2.5, 2.9, 3.3, 3.7, 4.1].map((t): [number, string, string] => [t, 'sfx', 'drip'])] },
    ],
    end: [['set', 'dog_plain']],
  },
  // The first catch of the first morning goes back. A small hand this time.
  { id: 'last_fish', hold: true, beats: [{ shot: 'e4_let_go', for: 6.2, in: 'dissolve', cues: [[0, 'bed', 'amb_lake'], [0.9, 'sfx', 'pail_dip'], [1.9, 'sfx', 'splash'], [3.4, 'music', 'cue_last']] }] },
  { id: 'ending_home', hold: true, beats: [{ shot: 'a2_village', for: 4.5, in: 'dissolve', look: { state: 'evening' }, cues: [[0, 'bed', 'amb_lake']] }] },
  {
    id: 'ending_union', hold: true,
    beats: [
      {
        field: true, for: 7.4, in: 'dissolve',
        cues: [
          [0, 'music', 'none'], [0, 'light', 'evening', 0], [0, 'bed', 'amb_lake'], [0, 'place', 'player', at(0, 0), 0, 'right'], [0, 'place', 'dog', at(1, 0), 0, 'left'], [0, 'close', 'player', 'dog'],
          [0.7, 'say', '{hero}', 'Stay. Both of you.'], [1.4, 'say', 'Oswin', 'Are you going to sit up with us?'], [1.6, 'say', '{hero}', 'Yeah. Move over.'],
          [1.8, 'go', 'dog', at(1.5, 0), 0, 30], [2.4, 'face', 'dog', 'down'], [2.5, 'pose', 'dog', 'lie', 1], [2.6, 'go', 'player', at(0.6, 0), 0, 30], [3.4, 'face', 'player', 'right'], [3.5, 'pose', 'player', 'kneel', 1],
          [3.9, 'prop', 'coat', 'prop:coat_over', at(1.1, 0), 0, 'over'], [3.9, 'sfx', 'cloth'], [4.6, 'face', 'player', 'down'], [4.6, 'pose', 'player', 'ground', 0.6], [5, 'puff', 'motes', 'dog', 8],
        ],
      },
      { shot: 'd5_eyes', for: 5.8, look: { wait: false }, cues: [[0.3, 'music', 'cue_soul_whole'], [0.8, 'look', 'settle', true], [4.4, 'sfx', 'breath_in']] },
      // A night passes.
      { black: true, for: 1.6, in: 'black', cues: [[0.5, 'music', 'none'], [0.5, 'light', 'dawn', 0], [0.5, 'remove', 'coat'], [0.5, 'remove', 'ball'], [0.6, 'remove', 'ball'], [0.5, 'face', 'player', 'down'], [0.5, 'place', 'dog', at(3, 1), 0, 'left'], [0.5, 'pose', 'dog', 'low', 0], [1.1, 'sfx', 'bird_a']] },
      {
        field: true, for: 13.4, in: 'dissolve', inFor: 1.2,
        cues: [
          [0, 'bed', 'amb_lake'], [0, 'prop', 'bug', 'prop:beetle', at(1.7, 1.2), 0, 'floor'], ...[1.2, 3.1, 6.6].flatMap((t): Cue[] => [[t, 'fly', 'bug', at(1.7, 0.8), 0, 8], [t + 1.3, 'fly', 'bug', at(1.7, 1.2), 0, 60]]), [0.6, 'light', 'day', 9], [1.6, 'pose', 'player', ''], [1.8, 'face', 'player', 'right'], [2.3, 'say', '{hero}', 'Oswin?'],
          [3.3, 'pose', 'dog', 'paw', 1], [3.9, 'pose', 'dog', 'low', 0], [4.2, 'say', '{hero}', '{dog}?'], [4.5, 'pose', 'dog', ''], [4.6, 'face', 'dog', 'right'], [5.1, 'face', 'dog', 'left'],
          [5.6, 'say', '{dog}', "Who's that? Hold on, there's a bug here. He keeps falling off."], [5.7, 'face', 'dog', 'left'], [5.7, 'pose', 'dog', 'low', 0],
          [6.6, 'pose', 'player', 'hold', 0], [6.9, 'prop', 'ball', 'prop:blue_ball:roll', at(1, 0.5), 0, 'floor'], [6.9, 'pose', 'player', ''], [6.9, 'sfx', 'flap'], [6.95, 'go', 'ball', at(6, 1), 0, 60],
          [7.3, 'pose', 'dog', ''], [7.4, 'face', 'dog', 'right'], [9.6, 'face', 'dog', 'left'], [10, 'say', '{dog}', 'Did you want that back?'],
          [10.6, 'pose', 'player', 'ground', 0.6], [10.7, 'go', 'dog', at(1, 1), 0, 44], [11.7, 'go', 'dog', at(1.15, 0), 0, 30], [12.3, 'face', 'dog', 'left'], [12.6, 'face', 'dog', 'right'], [12.9, 'face', 'dog', 'left'], [13, 'pose', 'dog', 'lie', 1],
        ],
      },
      {
        field: true, for: 4.4,
        cues: [
          [0.3, 'prop', 'coat', 'prop:coat_over', at(1.2, 0), 0, 'over'], [0.3, 'sfx', 'cloth'], [0.9, 'say', '{dog}', 'I like this coat. Is it yours?'], [1, 'face', 'player', 'right'], [1.1, 'say', '{hero}', 'Yeah.'], [1.6, 'say', '{dog}', 'Can I stay in it?'],
          [1.9, 'pose', 'player', 'kneel', 1], [2.2, 'sfx', 'cloth'], [2.3, 'go', 'coat', at(1.05, -0.1), 0, 8], [3.2, 'pose', 'player', 'ground', 0.6], [4.2, 'wide'],
        ],
      },
      { shot: 'd7_union', for: 12, in: 'dissolve', inFor: 1.6, cues: [[0.4, 'place', 'player', '@intro_fish', 0, 'up'], [0.4, 'place', 'dog', '@intro_fish:1:0', 0, 'up'], [0.4, 'remove', 'coat'], [0.4, 'remove', 'bug'], [0.4, 'remove', 'ball'], [0.4, 'pose', 'player', ''], [0.4, 'pose', 'dog', ''], [2.6, 'sfx', 'bird_b'], [3.6, 'music', 'cue_last']] },
    ],
  },
];
export default scenes;
