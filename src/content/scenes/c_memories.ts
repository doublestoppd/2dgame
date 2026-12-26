// What the stones remember, one picture after each pair of gateways, without a word: `memory_1` to `memory_4`
// (scripts story_tier_1 to 4; they replace the figures that were spawned there). `bowl_<ground>` comes in the middle
// of story_tier_3, after the hero has asked for his dog: the same picture on grass, marsh, sand or snow.
import '../../game/cinema/sound_gates';
import type { Beat, SceneDef } from '../../game/cinema/types';

/** He holds the wand up and the stones begin to glow. */
const raise: Beat = {
  field: true, for: 1.3,
  cues: [[0, 'music', 'none'], [0, 'face', 'player', 'down'], [0, 'pose', 'player', 'raise', 2], [0.1, 'sfx', 'wand_hum'], [0.2, 'puff', 'motes', 'player', 10], [0.7, 'puff', 'motes', 'player', 14]],
};
const lower = (seconds = 1): Beat => ({ field: true, for: seconds, in: 'dissolve', cues: [[0, 'bed', 'off'], [0, 'pose', 'player', '']] });

/** LAMPS in shots/c_threads.ts. */
const LAMPS = [2.3, 3.6, 4.8, 5.8];
const steps = [3.6, 4, 5.1, 5.45, 5.8, 6.7, 7.1];

const scenes: SceneDef[] = [
  {
    // Two strangers swap a lamp and a cap. Then the same place with its doors shut, and the lamp still burning.
    id: 'memory_1',
    beats: [
      raise,
      { shot: 'c4_threshold', for: 7.9, in: 'white', look: { state: 'meeting' }, cues: [[0.3, 'music', 'cue_memory'], [3.8, 'sfx', 'latch'], [5.8, 'sfx', 'cloth']] },
      { shot: 'c4_threshold', for: 3.2, in: 'dissolve', inFor: 0.9, look: { state: 'shut' }, cues: [[0, 'music', 'none'], [0, 'bed', 'amb_hush']] },
      lower(),
    ],
    end: [['music', 'overworld']],
  },
  {
    // Every lamp lit here puts out a field there.
    id: 'memory_2',
    beats: [
      raise,
      {
        shot: 'c5_threads', for: 10.4, in: 'white',
        cues: [
          ...LAMPS.map((t, i): [number, string, string] => [t, 'sfx', `lamp_${i + 1}`]),
          [4.05, 'sfx', 'sky_crack'], [5.25, 'sfx', 'sky_crack'], [6.35, 'sfx', 'sky_crack'], [7, 'sfx', 'stone_go'], [8.4, 'sfx', 'shut'], [8.9, 'bed', 'amb_hush'],
        ],
      },
      lower(),
    ],
    end: [['music', 'overworld']],
  },
  {
    // He walks the wrong way along the line. Silence afterwards: the quarrel follows, and the script brings the music back.
    id: 'memory_3',
    beats: [
      raise,
      {
        shot: 'c6_queue', for: 8.6, in: 'white', look: { state: 'before' },
        cues: [[0, 'bed', 'amb_wind'], [3.4, 'music', 'cue_vaelkor'], ...steps.map((t): [number, string, string] => [t, 'sfx', 'step']), [7.2, 'sfx', 'rumble'], [8, 'music', 'none'], [8, 'sfx', 'stone_go']],
      },
      { shot: 'c6_sleeve', for: 2.8, in: 'hard', cues: [[0, 'bed', 'off'], [0.5, 'sfx', 'grip'], [1.7, 'sfx', 'cloth']] },
      { shot: 'c6_queue', for: 3.9, look: { state: 'after' }, cues: [[0, 'bed', 'amb_hush'], [0.85, 'sfx', 'step'], [1.6, 'music', 'cue_vaelkor']] },
      { ...lower(), cues: [[0, 'music', 'none'], [0, 'bed', 'off'], [0, 'pose', 'player', '']] },
    ],
  },
  ...['grass', 'marsh', 'sand', 'snow'].map((ground): SceneDef => ({
    id: `bowl_${ground}`,
    beats: [
      { shot: 'c7_bowl', for: 8.8, in: 'dissolve', look: { ground }, cues: [[0, 'music', 'none'], [0, 'bed', 'amb_hush'], [1.5, 'sfx', 'drip'], [5.1, 'sfx', 'drip']] },
      { field: true, for: 0.9, cues: [[0, 'bed', 'off']] },
    ],
  })),
  {
    // Somebody who could have helped, going home.
    id: 'memory_4',
    beats: [
      raise,
      { shot: 'c4_threshold', for: 10.4, in: 'white', look: { state: 'mending' }, cues: [[0.4, 'music', 'cue_memory_open'], [5.9, 'sfx', 'latch'], [7.2, 'sfx', 'step'], [7.7, 'sfx', 'step'], [8.2, 'sfx', 'step'], [8.6, 'bed', 'amb_hush']] },
      { ...lower(), cues: [[0, 'music', 'none'], [0, 'bed', 'off'], [0, 'pose', 'player', '']] },
    ],
    end: [['music', 'overworld']],
  },
];
export default scenes;
