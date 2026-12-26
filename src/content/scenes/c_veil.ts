// First steps in the Shattered Veil (script veil_arrival, map veil_isles, hero and dog at the entrance): how large it
// is, how it falls, and that somebody has done their washing.
import '../../game/cinema/sound_gates';
import type { SceneDef } from '../../game/cinema/types';

const scenes: SceneDef[] = [
  {
    id: 'veil_washing',
    beats: [
      { black: true, for: 1.2, in: 'black', inFor: 0.5, cues: [[0, 'music', 'none'], [0.3, 'sfx', 'step'], [0.75, 'sfx', 'step'], [1.1, 'bed', 'amb_wind']] },
      { shot: 'c8_veil', for: 7.4, in: 'dissolve', inFor: 1, look: { state: 'falling' } },
      {
        shot: 'c9_washing', for: 7.4, look: { state: 'taut' },
        cues: [
          [0.2, 'sfx', 'flap'], [1.1, 'sfx', 'flap'], [2, 'sfx', 'line_hum'], [2.02, 'sfx', 'cloth'], [2.6, 'sfx', 'step'], [2.85, 'sfx', 'step'], [3, 'sfx', 'peg'], [3.1, 'sfx', 'step'], [3.35, 'sfx', 'step'],
          [3.75, 'sfx', 'flap'], [4.4, 'music', 'cue_wash'], [5.45, 'sfx', 'peg'], [5.8, 'sfx', 'peg'], [6.6, 'sfx', 'flap'],
        ],
      },
      { field: true, for: 2.6, in: 'iris', inFor: 1.1, cues: [[0, 'air', 'motes', 3], [1.4, 'say', '{hero}', "Somebody's done their washing."], [2, 'bed', 'off'], [2.2, 'air', 'off']] },
    ],
    end: [['music', 'veil']],
  },
];
export default scenes;
