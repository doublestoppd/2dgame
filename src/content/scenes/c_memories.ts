// What the stones remember, one picture after each pair of gateways, without a word: `memory_1` to `memory_4`
// (scripts story_tier_1, story_tier_2, story_seven, story_tier_4). `bowl_<ground>` ends the quarrel (it plays in the
// marsh): the hero has asked for his dog, and sees him in the water; the same picture on grass, marsh, sand or snow.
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
    // Eight stones are lifted out of the light, one after the other. Then: every lamp lit here puts out a field there.
    id: 'memory_2',
    beats: [
      raise,
      {
        shot: 'e2_taken', for: 5.4, in: 'white',
        cues: [[0, 'bed', 'amb_hush'], [0.3, 'music', 'cue_memory'], ...Array.from({ length: 8 }, (_, i): [number, string, string] => [0.92 + i * 0.5, 'sfx', i % 2 ? 'ping' : 'tink']), [5.2, 'music', 'none']],
      },
      {
        shot: 'c5_threads', for: 10.4, in: 'dissolve', inFor: 0.8,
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
    // Somebody fetches water at Finn's fishing spot. On the other side a bucket goes from hand to hand; he walks the
    // wrong way along the line. Silence afterwards; the script brings the music back.
    id: 'memory_3',
    beats: [
      raise,
      { shot: 'e3_night', for: 3.9, in: 'white', cues: [[0, 'bed', 'amb_lake'], [0.2, 'sfx', 'pail_dip'], [1.35, 'sfx', 'pail'], [2.1, 'sfx', 'grass_step'], [2.5, 'sfx', 'grass_step'], [2.9, 'sfx', 'air_low']] },
      {
        shot: 'c6_queue', for: 8.6, in: 'dissolve', look: { state: 'before' },
        cues: [[0, 'bed', 'amb_wind'], [1.3, 'sfx', 'drip'], [3.05, 'sfx', 'drip'], [5.9, 'sfx', 'pail'], [3.4, 'music', 'cue_vaelkor'], ...steps.map((t): [number, string, string] => [t, 'sfx', 'step']), [7.2, 'sfx', 'rumble'], [8, 'music', 'none'], [8, 'sfx', 'stone_go']],
      },
      { shot: 'c6_sleeve', for: 2.8, in: 'hard', cues: [[0, 'bed', 'off'], [0.5, 'sfx', 'grip'], [1.7, 'sfx', 'cloth']] },
      { shot: 'c6_queue', for: 4.6, look: { state: 'after' }, cues: [[0, 'bed', 'amb_hush'], [0.85, 'sfx', 'step'], [1.6, 'music', 'cue_vaelkor'], [3.6, 'sfx', 'drip']] },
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
    // Two hundred years ago somebody with a chisel in his belt (a look at it from close up) is fetched back from the threshold. Then the same doors,
    // this summer, and an old man with a blue candle.
    id: 'memory_4',
    beats: [
      raise,
      {
        shot: 'c4_threshold', for: 10.1, in: 'white', look: { state: 'mending' },
        cues: [[0.4, 'music', 'cue_memory_open'], [2.5, 'sfx', 'step'], [2.8, 'sfx', 'step'], [3.2, 'sfx', 'grip'], [3.8, 'sfx', 'cloth'], [4.6, 'say', 'Oswin', "This is two hundred years ago. See that builder, with the chisel? That's who carved all those tablets!"], [7.4, 'sfx', 'step'], [7.8, 'sfx', 'step'], [8.1, 'sfx', 'stone_go'], [9.3, 'sfx', 'shut'], [9.5, 'bed', 'amb_hush'], [9.5, 'music', 'none']],
      },
      {
        shot: 'c4_threshold', for: 11.6, in: 'dissolve', inFor: 0.9, look: { state: 'candle' },
        cues: [
          [0, 'bed', 'amb_lake'], [1.1, 'sfx', 'air_high'], [1.6, 'sfx', 'stone_go'], [1.6, 'sfx', 'rumble'], [3.5, 'sfx', 'step'], [4.1, 'sfx', 'step'], [5.2, 'sfx', 'breath_in'], [5.6, 'sfx', 'tink'], [5.8, 'sfx', 'grass_step'], [6, 'sfx', 'grass_step'], [6.2, 'sfx', 'grass_step'],
          [8.3, 'say', 'Oswin', "And this is last month. That's Vaelkor. He told me his name and stuck his hand out, and I ran."], [9.2, 'sfx', 'cloth'], [10.1, 'sfx', 'grass_step'],
        ],
      },
      { ...lower(), cues: [[0, 'music', 'none'], [0, 'bed', 'off'], [0, 'pose', 'player', '']] },
    ],
  },
];
export default scenes;
