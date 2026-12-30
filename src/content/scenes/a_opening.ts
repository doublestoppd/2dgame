// Scene 1, before the title (`opening_dawn`, held behind the menu); and scene 2, the breach, in two parts to be run one
// straight after the other: `opening_breach`, up to the boots, ends by setting `breach_open`, so that the field has its
// breach (at @to_veil) when `opening_shore` cuts back to it. Played with the hero at @intro_fish after his first catch.
// `opening_shore` leaves the stranger, id "stranger", at SHORE.stranger: `opening_oswin` goes on from there.
import { DOG, FISH, SHORE } from '../../game/cinema/shore';
import type { SceneDef } from '../../game/cinema/types';
import { SFX } from '../../platform/audio/songs';

/** Low in a dog's chest: it rolls, and stops for breath. */
SFX.growl = [0, 0.02].map((at, i) => ({ w: 'sawtooth' as const, f: 62 + i * 27, f2: 54 + i * 24, d: 0.85, v: 0.13 - i * 0.05, at, a: 0.12, vib: [27, 14] as [number, number] }));

/** The shore by day with a wooden bucket at the water: the scripts put it there, and `opening_oswin` has it carried off. */
export const BUCKET = '@intro_fish:1:2';
/** Where the hero lands when the light throws him back, and the dog beside him. (`settle` in src/game/opening.ts leaves them there.) */
const THROWN = '@intro_fish:1:2', COMES = '@intro_fish:0:2';
/** Two fingers in his mouth. The dog comes to it. */
SFX.whistle_dog = [{ w: 'sine', f: 1500, f2: 2300, d: 0.14, v: 0.14, at: 0 }, { w: 'sine', f: 1700, f2: 2700, d: 0.22, v: 0.15, at: 0.2 }];
/** The rope of a bucket falls against its side; a bucket goes under and comes up full. */
SFX.pail = [{ w: 'triangle', f: 310, f2: 190, d: 0.09, v: 0.26, at: 0 }, { w: 'triangle', f: 420, f2: 250, d: 0.06, v: 0.14, at: 0.11 }];
SFX.pail_dip = [{ w: 'noise', flt: 'lowpass', f: 700, f2: 300, d: 0.7, v: 0.24, at: 0, a: 0.05 }, { w: 'sine', f: 240, f2: 620, d: 0.5, v: 0.13, at: 0.15, a: 0.05 }, { w: 'sine', f: 520, f2: 980, d: 0.09, v: 0.1, at: 0.72 }];

const scenes: SceneDef[] = [
  {
    id: 'opening_dawn',
    hold: true,
    beats: [
      { black: true, for: 0.5, cues: [[0, 'bed', 'amb_lake'], [0.1, 'sfx', 'bird_c']] },
      { shot: 'a1_lake', for: 5.2, in: 'black', inFor: 1.2, look: { state: 'predawn' }, cues: [[0.8, 'music', 'cue_dawn']] },
      {
        shot: 'a2_village', for: 3.7, in: 'dissolve', inFor: 0.8, look: { lamp: 0 },
        cues: [[1.3, 'sfx', 'latch'], [1.4, 'look', 'lamp', 1], [1.6, 'look', 'lamp', 2], [1.8, 'look', 'lamp', 3], [2.7, 'look', 'star', false]],
      },
      // (The last two notes of the cue fall here, at 1.9 and 3.1 s: with the breath on the candle, and after it.)
      { shot: 'a3_window', for: 3.6, cues: [[0.62, 'sfx', 'peg'], [1.8, 'sfx', 'puff_out']] },
      {
        // The same lake, a little later. We stare at it. Then something is on the water that is not in the sky.
        shot: 'a1_lake', for: 8, look: { state: 'predawn', dawn: 1 },
        cues: [
          [0.6, 'look', 'dawn', 2], [1.2, 'look', 'dawn', 3],
          [1.5, 'voice', 'bird1', false], [1.5, 'voice', 'bird2', false], [1.5, 'voice', 'bird3', false],
          [1.9, 'look', 'line', true], [1.9, 'music', 'cue_vaelkor'], [3, 'music', 'none'],
          [3.8, 'look', 'line', false],
          [4.5, 'voice', 'bird1', true], [4.9, 'voice', 'bird2', true],
          [5.2, 'music', 'title'], [5.2, 'words', 'ECHOES OF|ALDERMERE', 6, 9999],
        ],
      },
    ],
  },
  {
    id: 'opening_breach',
    beats: [
      {
        field: true, for: 1.6,
        cues: [
          [0, 'bed', 'amb_lake'], [0, 'music', 'none'], [0, 'place', 'player', FISH, 'up'], [0, 'place', 'dog', DOG, 'up'],
          [0.4, 'voice', 'bird1', false], [0.8, 'voice', 'bird2', false], [1.2, 'voice', 'bird3', false],
        ],
      },
      { shot: 'a4_float', for: 4, cues: [[1.4, 'look', 'glass', true], [1.9, 'bed'], [2.7, 'look', 'line', true]] },
      { shot: 'a5_growl', for: 3.2, look: { mood: 'calm' }, cues: [[0.8, 'look', 'mood', 'alert'], [1.6, 'look', 'mood', 'growl'], [1.6, 'look', 'violet', true], [1.65, 'sfx', 'growl']] },
      {
        field: true, for: 2.2,
        cues: [
          [0, 'close', 'player', 'dog'], [0, 'face', 'dog', 'right'], [0, 'pose', 'dog', 'growl', 12], [0.1, 'sfx', 'growl'],
          [0.5, 'face', 'player', 'right'], [0.8, 'emote', 'player', '?'], [1, 'say', '{hero}', "What's wrong, boy?"], [1.3, 'sfx', 'growl'],
        ],
      },
      {
        // The picture we know, in the light of the morning. Nothing is wrong with it for a second and a half.
        shot: 'a1_lake', for: 6.4, look: { state: 'day' },
        cues: [
          [1.5, 'look', 'crack', 1], [1.5, 'sfx', 'sky_crack'], [1.6, 'sfx', 'wing'], [2.1, 'look', 'crack', 2], [2.1, 'sfx', 'sky_crack'],
          [2.7, 'look', 'crack', 3], [2.7, 'sfx', 'sky_crack'],
          [3.6, 'look', 'open', true], [3.6, 'sfx', 'portal'], [3.65, 'sfx', 'rumble'], [3.7, 'music', 'cue_breach'], [4.2, 'bed', 'amb_wind'],
        ],
      },
      { shot: 'a6_tear', for: 2.8, cues: [[0.1, 'sfx', 'wind'], [1.15, 'sfx', 'cloth'], [1.8, 'sfx', 'cloth']] },
      { shot: 'a7_boots', for: 3.6, cues: [[0.6, 'sfx', 'grass_step'], [1.8, 'sfx', 'grass_step'], [2, 'sfx', 'cloth']] },
    ],
    end: [['set', 'breach_open']],
  },
  {
    id: 'opening_shore',
    beats: [
      {
        field: true, for: 6.9,
        cues: [
          [0, 'wide'], [0, 'light', 'violet', 0], [0, 'bed', 'amb_wind'], [0, 'air', 'embers', 9, '#c77dff'], [0, 'remove', 'stranger'], [0, 'spawn', 'stranger', 'vaelkor', SHORE.arrives, 'up'],
          [0, 'place', 'player', FISH, 'right'], [0, 'place', 'dog', DOG, 'right'], [0, 'pose', 'dog', 'growl', 12], [0, 'camera', 'to', SHORE.wide, 0],
          // He looks at the lake. He turns round and looks at where he has come from. Then he goes to the water. The camera stays where it is.
          [0.5, 'music', 'cue_vaelkor'], [1.3, 'face', 'stranger', 'down'], [2.6, 'face', 'stranger', 'up'],
          [3.1, 'go', 'stranger', SHORE.stranger, 24],
          ...[3.2, 3.8, 4.4].map((t): [number, string, string] => [t, 'sfx', 'grass_step']),
          // Close, clean double size, for the one thing this scene is about: he goes down on his knee.
          [5, 'close', 'stranger'], [5, 'face', 'stranger', 'up'], [5.7, 'pose', 'stranger', 'kneel', 1.5], [5.7, 'sfx', 'cloth'],
        ],
      },
      {
        // He waits over the water, lets one drop fall, touches it at 2 s, waits again, goes in. The fish is at his finger at 6.2 s.
        shot: 'a8_hand', for: 7.3, look: { at: 2 },
        cues: [[0.6, 'sfx', 'drip'], [2, 'music', 'none'], [2, 'bed', 'amb_hush'], [2, 'sfx', 'drip'], [2.7, 'sfx', 'wave_b'], [4.5, 'sfx', 'wave_a'], [6.2, 'sfx', 'drip']],
      },
      { shot: 'a9_face', for: 5.4, look: { state: 'water', blink: 3 }, cues: [[0.4, 'sfx', 'wave_a'], [3.6, 'sfx', 'wave_b']] },
      {
        field: true, for: 7.6,
        cues: [
          [0, 'wide'], [0, 'camera', 'to', SHORE.all, 0], [0.2, 'pose', 'dog', 'bark', 7], [0.2, 'sfx', 'bark'], [0.3, 'emote', 'dog', '!'], [0.6, 'sfx', 'bark'],
          [1, 'pose', 'stranger', ''], [1, 'sfx', 'cloth'], [1.6, 'pose', 'dog', 'growl', 12], [2, 'face', 'stranger', 'left'], [2.1, 'music', 'cue_breach'],
          // The lake is still on his hand: he wipes it off. He looks past the hero, along the shore, and counts.
          [2.6, 'pose', 'stranger', 'look', 1.5], [3.4, 'pose', 'stranger', ''], [3.4, 'sfx', 'cloth'], [3.9, 'say', 'Stranger', 'How many people live here?'],
          [4.6, 'emote', 'player', '...'], [5.3, 'face', 'stranger', 'down'], [6.1, 'face', 'stranger', 'left'],
          [6.7, 'say', 'Stranger', 'Tell them to leave. I need this land.'],
        ],
      },
    ],
  },
  {
    // After the first fight: he runs at the light, and it throws him back to the water, where the bucket was. (Script "opening_7".)
    id: 'opening_thrown',
    beats: [{
      field: true, for: 3.4,
      cues: [
        [0, 'go', 'player', '@to_veil:-1:0', 118], [0, 'go', 'dog', '@to_veil:-2.6:1', 70],
        [0.75, 'face', 'player', 'right'], [0.75, 'pose', 'player', 'back', 8], [0.75, 'sfx', 'seal_push'], [0.75, 'puff', 'motes', '@to_veil:-0.5:0', 16], [0.75, 'puff', 'sparks', '@to_veil:-0.5:0', 8], [0.75, 'shake', 0.2],
        [0.85, 'fly', 'player', THROWN, 150], [1.35, 'sfx', 'splash'], [1.35, 'puff', 'splash', '@intro_fish:1:2.4', 10], [1.35, 'pose', 'player', 'sit', 0.8], [1.35, 'face', 'player', 'right'],
        [1.7, 'go', 'dog', COMES, 90], [2.7, 'face', 'dog', 'right'], [2.7, 'pose', 'dog', 'sniff', 3], [2.9, 'face', 'player', 'left'],
      ],
    }],
  },
];
export default scenes;
