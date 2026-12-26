// Samples for the people who make the real scenes: a picture with sound, a picture with stages, and the field.
// Nothing in the story uses them. A file in this folder exports a list of scenes as its default.
import type { SceneDef } from '../../game/cinema/types';

const scenes: SceneDef[] = [
  {
    id: 'sample_dawn',
    beats: [
      { black: true, for: 0.8, cues: [[0, 'bed', 'amb_lake']] },
      {
        shot: 'a1_lake', for: 9, in: 'black', inFor: 1.6, look: { state: 'predawn' },
        cues: [
          [0.4, 'music', 'cue_dawn'],
          [2, 'caption', 'Aldermere. Before sunrise.', 3],
          [5, 'look', 'dawn', 1], [6, 'look', 'dawn', 2], [7, 'look', 'dawn', 3],
        ],
      },
      { shot: 'a1_lake', keep: true, for: 3.2, look: { state: 'predawn', dawn: 3 }, cues: [[0.2, 'bed', 'amb_hush'], [0.6, 'look', 'line', true], [2, 'look', 'line', false]] },
      { black: true, for: 0.8, in: 'black', inFor: 0.7 },
    ],
  },
  {
    id: 'sample_eye',
    beats: [
      { black: true, for: 1.4, cues: [[0.3, 'sfx', 'heartbeat'], [1.0, 'sfx', 'heartbeat']] },
      {
        shot: 'b8_eye', for: 6, in: 'black', inFor: 0.8, look: { stage: 1 },
        cues: [
          [0.3, 'music', 'cue_soul'],
          [1.4, 'look', 'stage', 2], [1.65, 'look', 'stage', 3], [2.1, 'look', 'stage', 2],
          [2.75, 'sfx', 'breath_in'], [2.8, 'look', 'stage', 4], [2.88, 'look', 'stage', 5],
        ],
      },
    ],
    end: [['music', 'overworld']],
  },
  {
    // At @intro_fish on the island.
    id: 'sample_field',
    beats: [
      {
        field: true, for: 5,
        cues: [
          [0, 'spawn', 'visitor', 'oswin', '@intro_fish:5:0', 'left'],
          [0.2, 'light', 'predawn', 0.8],
          [0.6, 'go', 'visitor', '@intro_fish:2:0', 40], [0.6, 'camera', 'to', '@intro_fish:2:0', 1.6],
          [2.4, 'emote', 'player', '!'], [2.4, 'face', 'player', 'right'],
          [3.2, 'emote', 'visitor', '...'],
        ],
      },
      { field: true, for: 3, cues: [[0, 'close', 'player', 'visitor'], [0.6, 'say', 'Visitor', 'Good morning, {hero}. Is that all your fish?'], [1, 'light', 'day', 1.5], [1.6, 'emote', 'player', 'heart']] },
      { field: true, for: 3, cues: [[0, 'wide'], [0.3, 'air', 'leaves', 2.5], [0.8, 'puff', 'dust', 'visitor', 8], [1, 'camera', 'home', 1]] },
      { field: true, for: 1.4, in: 'iris', inFor: 1.2, cues: [[0, 'remove', 'visitor'], [0, 'camera', 'free']] },
    ],
  },
];
export default scenes;
