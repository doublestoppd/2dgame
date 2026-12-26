// Scene 8, Vaelkor: the empty hall, the fall, and the light that is mended.
//
// `veil_hall`  in the throne room (map veil_citadel), before "I told you to go home, fisherman.". He ends facing us.
// `veil_fall`  in the throne room, once he is beaten: up to "Come down to the light.". Its end takes everybody to the
//              light (map veil, @from_citadel) and leaves the screen black for `veil_mend`, which must follow at once.
// `veil_mend`  the light is steadied. Ends in the field with him on one knee; the script goes on with "The ground holds.".
import type { SceneDef } from '../../game/cinema/types';

// After a place like '@mark:1:0' comes an unused number, then speed, seconds or facing, as in scripts.

const steps = (...times: number[]): [number, string, string][] => times.map((t) => [t, 'sfx', 'grass_step']);

const scenes: SceneDef[] = [
  {
    id: 'veil_hall',
    beats: [
      { shot: 'd1_hall', for: 5.4, in: 'black', cues: [[0, 'music', 'none'], [0, 'bed', 'amb_wind'], ...steps(0.5, 1.1, 1.7, 2.2), [3.6, 'sfx', 'air_low']] },
      {
        field: true, for: 2.2,
        cues: [
          [0, 'camera', 'to', '@vaelkor:0:2', 0, 0.01], [0, 'place', 'player', '@vaelkor:0:3', 0, 'up'], [0, 'place', 'dog', '@vaelkor:1:3', 0, 'up'],
          // (The guardian has no back view: by the time we see the field he has turned round.)
          [0, 'sfx', 'cloth'], [0.8, 'pose', 'dog', 'growl', 12], [2.1, 'pose', 'dog', ''],
        ],
      },
    ],
  },
  {
    id: 'veil_fall', hold: true,
    beats: [
      {
        field: true, for: 2.7,
        cues: [
          [0, 'music', 'none'], [0, 'remove', 'vaelkor_yield'], [0, 'spawn', 'vaelkor_yield', 'vaelkor', '@vaelkor:0:1', 0, 'down'], [0, 'camera', 'to', '@vaelkor:0:1', 0, 0.01],
          [0, 'place', 'player', '@vaelkor:0:3', 0, 'up'], [0, 'place', 'dog', '@vaelkor:1:3', 0, 'up'], [0, 'close', 'vaelkor_yield', 'player'], [0.05, 'freeze', 0.65],
          [0.7, 'slow', 0.5, 1.8], [1.0, 'pose', 'vaelkor_yield', 'kneel', 0], [1.0, 'sfx', 'slam'], [1.0, 'puff', 'dust', 'vaelkor_yield', 14], [1.5, 'sfx', 'cloth'],
        ],
      },
      { shot: 'd2_crown', for: 5.6, cues: [[0, 'bed', 'amb_hush'], [0.9, 'sfx', 'crown_drop']] },
      { shot: 'd3_bare', for: 4.6, cues: [[0.8, 'sfx', 'breath_in'], [3.9, 'say', 'Vaelkor', "Go on, then. It's what you came for."]] },
      {
        field: true, for: 5,
        cues: [
          [0, 'remove', 'vaelkor_yield'], [0, 'spawn', 'vaelkor_yield', 'vaelkor_bare', '@vaelkor:0:1', 0, 'down'], [0, 'pose', 'vaelkor_yield', 'kneel', 0], [0, 'prop', 'crown', 'prop:crown', '@vaelkor:-1:2', 0, 'floor'], [0, 'camera', 'to', '@vaelkor:0:2', 0, 0.01],
          [0.8, 'say', '{hero}', 'No. Get up.'], [1.7, 'pose', 'vaelkor_yield', ''], [1.7, 'sfx', 'cloth'], [2.7, 'say', 'Vaelkor', 'Why?'],
          [3.4, 'say', 'Oswin', 'Because we want you to see this. Come down to the light.'], [3.8, 'go', 'vaelkor_yield', '@vaelkor:0:2', 0, 30], [4.9, 'wide'],
        ],
      },
      { black: true, for: 0.9, in: 'black' },
    ],
    end: [
      ['tp', 'veil', 'from_citadel'], ['move', 'player', '@from_citadel:0:6', 0, 9999], ['face', 'player', 'up'], ['move', 'dog', '@from_citadel:1:6', 0, 9999], ['face', 'dog', 'up'],
      ['spawn', 'vaelkor_yield', 'vaelkor_bare', '@from_citadel:-2:5', 0, 'right'],
    ],
  },
  {
    id: 'veil_mend',
    beats: [
      {
        shot: 'd4_nexus', for: 10, in: 'black', look: { state: 'failing', lit: 0 },
        cues: [
          [0, 'bed', 'amb_wind'], [0, 'music', 'none'], [1.6, 'say', 'Vaelkor', 'If you break it, everyone here falls.'], [2.0, 'say', '{hero}', 'I know.'],
          [2.8, 'sfx', 'power'], [2.8, 'music', 'cue_mended'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((n): [number, string, string, number] => [2.85 + n * 0.35, 'look', 'lit', n]),
          [6.3, 'look', 'state', 'held'],
        ],
      },
      // The wind stops: that is the loudest thing in the scene.
      { shot: 'c9_washing', for: 5, look: { state: 'slack' }, cues: [[0, 'bed', 'off']] },
      { shot: 'c8_veil', for: 3.6, in: 'dissolve', look: { state: 'steady' }, cues: [[0.2, 'music', 'veil']] },
      {
        field: true, for: 2.6, in: 'dissolve',
        cues: [
          [0, 'place', 'player', '@from_citadel:0:6', 0, 'up'], [0, 'place', 'dog', '@from_citadel:1:6', 0, 'up'], [0, 'remove', 'vaelkor_yield'], [0, 'spawn', 'vaelkor_yield', 'vaelkor_bare', '@from_citadel:-2:5', 0, 'down'],
          [0, 'camera', 'to', '@from_citadel:0:5', 0, 0.01], [1.3, 'pose', 'vaelkor_yield', 'kneel', 0], [1.3, 'sfx', 'cloth'],
        ],
      },
    ],
    end: [['set', 'veil.stabilised']],
  },
];
export default scenes;
