// A gateway closed. `gateway_d01_1`: the gateway of dungeon 1, the first stone in the wand; `gateway_d01_2`: the same
// when it was the second. The first two show what it does to the land outside; the other six are short.
// Played inside the dungeon, after the stone is picked up and before the item card.
import '../../game/cinema/sound_gates';
import type { Beat, Cue, SceneDef } from '../../game/cinema/types';

/** Four rings run out at these moments (RINGS in shots/c_land.ts). */
const RINGS = [0.8, 2, 3.2, 4.4];
const LAND: Record<number, { shot: string; third: Cue[]; bed: string }> = {
  1: { shot: 'c2_forest', bed: 'amb_wind', third: [[3.4, 'sfx', 'wing'], [3.8, 'sfx', 'wing'], [4.6, 'sfx', 'bird_a'], [5.6, 'sfx', 'bird_b'], [6.6, 'sfx', 'bird_a']] },
  2: { shot: 'c3_lakebed', bed: 'amb_lake', third: [[3.5, 'sfx', 'drip'], [4.5, 'sfx', 'drip'], [5.4, 'sfx', 'bird_c']] },
};

function gateway(dungeon: number, stones: number): SceneDef {
  const land = LAND[dungeon];
  const beats: Beat[] = [
    { field: true, for: land ? 1.4 : 0.8, cues: [[0, 'music', 'none'], [0, 'pose', 'player', 'lift', 2], [0, 'light', 'dark', 0.4], [0, 'lamp', 'player', 34]] },
    { shot: 'c1_drink', for: land ? 4.8 : 4.5, look: { dungeon, stones }, cues: [[0.3, 'sfx', 'gate_drink'], [3.7, 'sfx', 'socket']] },
  ];
  if (land) beats.push({ shot: land.shot, for: 8, in: 'dissolve', inFor: 0.7, cues: [[0, 'music', 'cue_green'], [RINGS[0]!, 'bed', land.bed], ...land.third] });
  beats.push({ field: true, for: 1.2, in: land ? 'iris' : 'cut', inFor: land ? 1.1 : 0, cues: [[0, 'bed', 'off'], [0, 'light', 'day', 0], [0, 'pose', 'player', '']] });
  return { id: `gateway_d0${dungeon}_${stones}`, beats, end: [['music', `d0${dungeon}`]] };
}

// Gateways open in pairs, and either of a pair can be first.
const scenes: SceneDef[] = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((d) => { const first = d % 2 ? d : d - 1; return [gateway(d, first), gateway(d, first + 1)]; });
export default scenes;
