// A gateway closed. `gateway_d01_1`: the gateway of dungeon 1, the first stone in the wand; `gateway_d01_2`: the same
// when it was the second. Played inside the dungeon, straight after the wand has taken the stone in
// (src/game/bossend.ts); when the room is back, the gateway shuts there.
// `healed_d01`, `healed_d02`: what that does to the land outside. Played when the hero stands at the front door again,
// before the dog comes with the news (story.json: after_d01, story_tier_1).
import '../../game/cinema/sound_gates';
import type { Cue, SceneDef } from '../../game/cinema/types';

function gateway(dungeon: number, stones: number): SceneDef {
  return {
    id: `gateway_d0${dungeon}_${stones}`,
    beats: [
      { shot: 'c1_drink', for: 4.4, in: 'white', inFor: 0.3, look: { dungeon, stones }, cues: [[0, 'music', 'none'], [0.3, 'sfx', 'gate_drink'], [3.7, 'sfx', 'socket']] },
      { field: true, for: 0.3, in: 'cut', inFor: 0, cues: [[0, 'bed', 'off']] },
    ],
    end: [['music', `d0${dungeon}`]],
  };
}
/** Four rings run out (RINGS in shots/c_land.ts); the last has gone by at 5.1. */
function healed(dungeon: number, shot: string, bed: string, third: Cue[]): SceneDef {
  return {
    id: `healed_d0${dungeon}`,
    beats: [
      { shot, for: 5.8, in: 'dissolve', inFor: 0.6, cues: [[0, 'music', 'cue_green'], [0.8, 'bed', bed], ...third] },
      { field: true, for: 0.9, in: 'iris', inFor: 0.8, cues: [[0, 'bed', 'off']] },
    ],
    end: [['music', 'overworld']],
  };
}

// Gateways open in pairs, and either of a pair can be first.
const scenes: SceneDef[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((d) => { const first = d % 2 ? d : d - 1; return [gateway(d, first), gateway(d, first + 1)]; }),
  healed(1, 'c2_forest', 'amb_wind', [[3.4, 'sfx', 'wing'], [3.8, 'sfx', 'wing'], [4.6, 'sfx', 'bird_a'], [5.3, 'sfx', 'bird_b']]),
  healed(2, 'c3_lakebed', 'amb_lake', [[3.5, 'sfx', 'drip'], [4.5, 'sfx', 'drip'], [5.2, 'sfx', 'bird_c']]),
];
export default scenes;
