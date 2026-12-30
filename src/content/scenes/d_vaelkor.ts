// Scene 8, Vaelkor: the empty hall, the fall, and the light that is mended.
//
// `veil_hall`  in the throne room (map veil_citadel): the empty hall. The script puts the people in their places.
// `veil_fall`  in the throne room, once he is beaten. Its end takes everybody to the light (map veil, @from_citadel) and
//              leaves the screen black for `veil_mend`, which must follow at once.
// `veil_mend`  the light is steadied. Four soldiers (g1 to g4) sit on the ground round it. Ends in the field; the script
//              goes on with Vaelkor's hand on the ground.
import type { Cue, SceneDef } from '../../game/cinema/types';

// After a place like '@mark:1:0' comes an unused number, then speed, seconds or facing, as in scripts.

const steps = (...times: number[]): [number, string, string][] => times.map((t) => [t, 'sfx', 'grass_step']);

/** Where the soldiers are when he waves them off the bridge, and where they sit down: columns and rows from the citadel's steps. */
const GUARDS = [['g1', 0, 9, -3, 7.6, 'right'], ['g2', -1, 11, -4, 6.6, 'right'], ['g3', 1, 10, 3.4, 5.6, 'left'], ['g4', 0, 12, 4, 6.8, 'left']] as const;
const at = (x: number, y: number): string => `@from_citadel:${x}:${y}`;

const scenes: SceneDef[] = [
  {
    id: 'veil_hall',
    beats: [
      { shot: 'd1_hall', for: 5.4, in: 'black', cues: [[0, 'music', 'none'], [0, 'bed', 'amb_wind'], ...steps(0.5, 1.1, 1.7, 2.2), [3.6, 'sfx', 'air_low']] },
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
      { shot: 'd3_bare', for: 4.6, cues: [[0.8, 'sfx', 'breath_in'], [3.6, 'say', 'Vaelkor', 'Let me speak to Ysmere first. She will have to move them without me.']] },
      {
        field: true, for: 5,
        cues: [
          [0, 'remove', 'vaelkor_yield'], [0, 'spawn', 'vaelkor_yield', 'vaelkor_bare', '@vaelkor:0:1', 0, 'down'], [0, 'pose', 'vaelkor_yield', 'kneel', 0], [0, 'prop', 'crown', 'prop:crown', '@vaelkor:-1:2', 0, 'floor'], [0, 'camera', 'to', '@vaelkor:0:2', 0, 0.01],
          [0.3, 'pose', 'player', 'back', 1], [0.6, 'say', '{hero}', "What? No! I'm not going to kill you! I just want to go put these back! Can you walk?"], [0.8, 'pose', 'player', ''],
          [2, 'pose', 'vaelkor_yield', ''], [2, 'sfx', 'cloth'], [2.6, 'face', 'vaelkor_yield', 'left'], [3.3, 'face', 'vaelkor_yield', 'down'], [3.8, 'go', 'vaelkor_yield', '@vaelkor:-1:3', 0, 34], [4.5, 'face', 'player', 'down'], [4.7, 'wide'],
        ],
      },
      { black: true, for: 0.4, in: 'black', inFor: 0.4 },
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
        field: true, for: 8.4, in: 'black',
        cues: [
          [0, 'bed', 'amb_wind'], [0, 'music', 'none'], [0, 'camera', 'to', at(0, 6), 0, 0.01], [0, 'remove', 'vaelkor_yield'], [0, 'remove', 'vaelkor'], [0, 'spawn', 'vaelkor', 'vaelkor_bare', at(0, 6), 0, 'down'],
          [0, 'place', 'player', at(0, 4), 0, 'down'], [0, 'place', 'dog', at(1, 4), 0, 'down'], ...GUARDS.map(([id, x, y]): [number, string, string, string, string, number, string] => [0, 'spawn', id, 'veil_guard', at(x, y), 0, 'up']),
          ...GUARDS.map(([id]): [number, string, string, string] => [0, 'pose', id, 'spear']),
          [0.9, 'say', 'Vaelkor', 'Off the bridge! All of you sit down and hold on to something!'],
          ...GUARDS.map(([id, , , x, y], i): [number, string, string, string, number, number] => [1.1 + i * 0.15, 'go', id, at(x, y), 0, 74]),
          [2.6, 'go', 'vaelkor', at(-2, 5), 0, 50], [2.6, 'go', 'player', at(0, 6), 0, 44], [2.9, 'go', 'dog', at(1, 6), 0, 44],
          ...GUARDS.flatMap(([id, , , , , f], i): [number, string, string, string][] => [[2.9 + i * 0.3, 'face', id, f], [2.95 + i * 0.3, 'pose', id, 'ground']]), [3.4, 'sfx', 'cloth'], [3.9, 'sfx', 'cloth'],
          [4.1, 'face', 'player', 'up'], [4.1, 'face', 'dog', 'up'], [4.1, 'face', 'vaelkor', 'right'], [4.6, 'pose', 'player', 'raise', 0], [4.6, 'sfx', 'wand_hum'], [5.6, 'pose', 'player', ''],
          [5.8, 'face', 'player', 'right'], [6.1, 'say', '{hero}', 'Is there going to be any left? For {dog}?'], [6.2, 'face', 'dog', 'left'],
          [6.6, 'say', 'Oswin', "There might be. Nobody ever wrote about this part, {hero}, I looked everywhere, I can't promise you that."], [7.4, 'face', 'player', 'up'], [7.7, 'pose', 'player', 'raise', 2],
        ],
      },
      // One, then the next. Every one of them fits somewhere.
      { shot: 'big_light', for: 6.6, look: { lit: 0 }, cues: [[0, 'pose', 'player', ''], [0.4, 'sfx', 'wand_hum'], ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n): Cue[] => [[0.7 + n * 0.55, 'look', 'lit', n], [0.7 + n * 0.55, 'sfx', 'tag_click']])] },
      {
        shot: 'd4_nexus', for: 9, look: { state: 'failing', lit: 0 },
        cues: [
          [1.8, 'sfx', 'power'], [1.8, 'music', 'cue_mended'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((n): [number, string, string, number] => [1.85 + n * 0.35, 'look', 'lit', n]),
          [5.3, 'look', 'state', 'held'],
        ],
      },
      { shot: 'last_speck', for: 2.8, look: { state: 'veil' }, cues: [[0.2, 'sfx', 'wand_hum']] },
      // The wind stops: that is the loudest thing in the scene.
      { shot: 'c9_washing', for: 5, look: { state: 'slack' }, cues: [[0, 'bed', 'off']] },
      { shot: 'c8_veil', for: 3.6, in: 'dissolve', look: { state: 'steady' }, cues: [[0.2, 'music', 'veil']] },
      {
        field: true, for: 2, in: 'dissolve',
        cues: [
          [0, 'place', 'player', '@from_citadel:0:6', 0, 'up'], [0, 'place', 'dog', '@from_citadel:1:6', 0, 'up'], [0, 'remove', 'vaelkor'], [0, 'spawn', 'vaelkor', 'vaelkor_bare', '@from_citadel:-2:5', 0, 'down'],
          ...GUARDS.flatMap(([id, , , x, y, f]): Cue[] => [[0, 'remove', id], [0, 'spawn', id, 'veil_guard', at(x, y), 0, f], [0, 'pose', id, 'ground']]),
          [0, 'camera', 'to', '@from_citadel:0:5', 0, 0.01], [1.3, 'pose', 'vaelkor', 'kneel', 0], [1.3, 'sfx', 'cloth'],
        ],
      },
    ],
    end: [['set', 'veil.stabilised']],
  },
];
export default scenes;
