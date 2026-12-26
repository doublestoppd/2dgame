// Scene 3, Oswin comes running; and scene 4, the dog. Written to be played one after the other at @intro_fish, after
// the breach (`opening_shore`, or a script of its own that leaves the stranger, id "stranger", at SHORE.stranger).
//
// `opening_oswin` ends with the stranger gone, Oswin lying at SHORE.body (the prop "body"; he himself, id "oswin", is
// waiting out of sight, so that his own face goes with his lines) and his wand in the grass at SHORE.wand.
// `opening_soul` ends with him gone, his hat where he lay, and the dog on his feet; the talk that
// follows, the wand itself, flags and the save belong to the script that plays them.
import { DOG, FISH, SHORE as S } from '../../game/cinema/shore';
import type { SceneDef } from '../../game/cinema/types';

const scenes: SceneDef[] = [
  {
    id: 'opening_oswin',
    beats: [
      {
        shot: 'b1_run', for: 1.8, in: 'hard',
        cues: [
          [0, 'music', 'none'], [0, 'bed', 'amb_wind'],
          ...[0.05, 0.3, 0.55, 0.8, 1.05, 1.3, 1.55].map((t): [number, string, string] => [t, 'sfx', 'grass_step']),
          [0.7, 'sfx', 'cloth'], [0.75, 'look', 'page', true], [1.2, 'sfx', 'breath_in'],
        ],
      },
      {
        shot: 'b2_stand', for: 3.2,
        cues: [
          [0, 'remove', 'stranger'], [0, 'spawn', 'stranger', 'vaelkor', S.stranger, 'left'],
          [0, 'remove', 'oswin'], [0, 'spawn', 'oswin', 'oswin', S.oswin, 'right'], [0, 'pose', 'dog', 'growl', 12],
          [0, 'place', 'player', FISH, 'right'], [0, 'place', 'dog', DOG, 'right'],
          [0.5, 'sfx', 'cloth'], [0.6, 'look', 'up', true], [0.62, 'sfx', 'wand_hum'], [1.2, 'look', 'flare', 2], [1.7, 'look', 'flare', 1],
          [1.8, 'say', 'Oswin', 'Close it! Go back!'],
          [2.4, 'look', 'flare', 2], [2.9, 'look', 'flare', 1],
        ],
      },
      {
        field: true, for: 2.2,
        cues: [
          [0, 'camera', 'to', S.all, 0], [0, 'light', 'violet', 0], [0, 'close', 'oswin', 'stranger'], [0, 'pose', 'oswin', 'raise', 5], [0, 'face', 'stranger', 'left'],
          [0.4, 'say', 'Stranger', 'Put that down, old man.'],
          [0.7, 'sfx', 'wand_hum'], [0.8, 'puff', 'motes', 'oswin', 10], [1.2, 'emote', 'oswin', 'sweat'], [1.5, 'pose', 'oswin', 'raise', 10], [1.5, 'puff', 'motes', 'oswin', 14], [1.8, 'sfx', 'charge'], [2.1, 'pose', 'stranger', 'strike', 10],
        ],
      },
      { shot: 'b3_palm', for: 0.7, in: 'hard', cues: [[0, 'bed', 'off']] },
      { shot: 'b4_through', for: 0.7, in: 'hard', cues: [[0, 'sfx', 'thunder']] },
      {
        shot: 'b5_wand', for: 5.4, in: 'hard', look: { tip: 3 },
        cues: [
          [0, 'pose', 'oswin', ''], [0, 'pose', 'stranger', ''], [0, 'place', 'oswin', S.off, 'right'], [0, 'remove', 'body'], [0, 'prop', 'body', 'prop:oswin_lying', S.body, 'floor'], [0, 'prop', 'wand', 'prop:wand', S.wand, 'floor'], [0, 'place', 'dog', '@intro_fish:-1:0', 'right'], [0, 'pose', 'dog', ''],
          [0.9, 'look', 'tip', 2], [1.2, 'sfx', 'wand_drop'], [1.5, 'look', 'tip', 1], [2.1, 'look', 'tip', 0], [2.4, 'bed', 'amb_hush'],
          [2.6, 'look', 'warm', true], [3.4, 'look', 'hat', true], [4.25, 'sfx', 'cloth'],
        ],
      },
      { shot: 'a9_face', for: 3.4, look: { state: 'after' }, cues: [[1.6, 'look', 'down', true]] },
      {
        field: true, for: 5.4,
        cues: [
          [0, 'wide'], [0, 'camera', 'to', S.wide, 0], [0, 'light', 'violet', 0], [0, 'face', 'stranger', 'left'],
          [1, 'face', 'stranger', 'right'],
          [1.5, 'go', 'stranger', '@to_veil', 24],
          ...[1.6, 2.2].map((t): [number, string, string] => [t, 'sfx', 'grass_step']),
          [2.8, 'remove', 'stranger'], [2.8, 'sfx', 'portal'], [2.8, 'puff', 'motes', '@to_veil', 12],
          [3.4, 'light', 'day', 1.2], [4.2, 'camera', 'to', S.near, 1.1],
        ],
      },
    ],
    end: [['set', 'breach_open'], ['music', 'none']],
  },
  {
    id: 'opening_soul',
    beats: [
      {
        field: true, for: 8.8,
        cues: [
          // (Said again, so that the scene stands by itself: he lies here, his wand there.)
          [0, 'remove', 'oswin'], [0, 'spawn', 'oswin', 'oswin', S.off, 'right'], [0, 'remove', 'body'], [0, 'prop', 'body', 'prop:oswin_lying', S.body, 'floor'], [0, 'remove', 'wand'], [0, 'prop', 'wand', 'prop:wand', S.wand, 'floor'],
          [0, 'bed', 'amb_hush'], [0, 'camera', 'to', S.near, 0], [0, 'go', 'player', S.hero, 72], [0.7, 'close', 'player', 'body'], [0.9, 'face', 'player', 'right'], [1, 'pose', 'player', 'kneel', 1],
          [1.4, 'say', '{hero}', "Don't move. I'll get help."],
          [2, 'say', 'Oswin', 'No time. Take it.'],
          // He can't reach it. The dog thinks this is a game: he goes and gets it, wand in his mouth.
          [2.1, 'camera', 'to', S.oswin, 0.8], [2.3, 'close', 'player', 'dog'], [2.3, 'pose', 'dog', ''], [2.3, 'go', 'dog', S.wand, 112], [3.5, 'sfx', 'peg'], [3.6, 'face', 'dog', 'left'], [3.6, 'remove', 'wand'], [3.6, 'prop', 'stick', 'prop:wand_held', S.carried], [3.5, 'emote', 'dog', 'note'],
          [3.9, 'go', 'dog', S.dogBy, 72], [3.9, 'go', 'stick', S.brought, 72], [4.7, 'face', 'dog', 'left'], [4.8, 'pose', 'player', ''], [4.8, 'face', 'player', 'down'], [4.9, 'pose', 'dog', 'paw', 2],
          [5.4, 'remove', 'stick'], [5.4, 'prop', 'held', 'prop:wand', S.held], [5.4, 'pose', 'player', 'lift', 2], [5.4, 'sfx', 'item'], [5.5, 'caption', "Oswin's wand", 1.8],
          [7.4, 'remove', 'held'], [7.4, 'pose', 'player', 'kneel', 1], [7.4, 'face', 'player', 'right'], [7.4, 'pose', 'dog', ''], [7.5, 'go', 'dog', S.dogFar, 60], [7.5, 'close', 'body', 'dog'], [8.4, 'face', 'dog', 'left'],
        ],
      },
      {
        shot: 'b6_nose', for: 5.4,
        cues: [[1.7, 'sfx', 'breath_in'], [2, 'look', 'touch', 1], [3.5, 'sfx', 'bird_c'], [3.6, 'look', 'touch', 2], [4.7, 'say', 'Oswin', 'Forgive me.']],
      },
      {
        shot: 'b7_soul', for: 7.4, in: 'dissolve', look: { at: 'chest' },
        cues: [[0.6, 'music', 'cue_soul'], [1.2, 'look', 'at', 'air'], [4.9, 'look', 'at', 'dog'], [0.7, 'bed', 'off']],
      },
      { black: true, for: 2.2, in: 'black', inFor: 0.6, cues: [[0, 'remove', 'oswin'], [0, 'remove', 'body'], [0, 'music', 'none'], [0, 'place', 'dog', S.dogFar, 'left'], [0, 'pose', 'dog', 'still', 0], [0, 'prop', 'hat', 'prop:oswin_hat', S.body, 'floor'], [1.0, 'sfx', 'heartbeat'], [1.65, 'sfx', 'heartbeat']] },
      {
        shot: 'b8_eye', for: 4.4, in: 'black', inFor: 0.7, look: { stage: 1 },
        cues: [[1.3, 'look', 'stage', 2], [1.55, 'look', 'stage', 3], [2, 'look', 'stage', 2], [2.6, 'sfx', 'breath_in'], [2.65, 'look', 'stage', 4], [2.73, 'look', 'stage', 5]],
      },
      {
        field: true, for: 9.2,
        cues: [
          [0, 'light', 'day', 0], [0, 'bed', 'amb_lake'], [0, 'close', 'player', 'dog'], [0, 'face', 'player', 'right'],
          [0.4, 'say', '{hero}', '{dog}? {dog}!'],
          // Up; down on his chin; up; over on his back.
          [1.2, 'pose', 'dog', ''], [1.9, 'face', 'dog', 'left'], [1.9, 'pose', 'dog', 'tumble', 0], [1.9, 'puff', 'dust', 'dog', 5], [1.9, 'sfx', 'flap'],
          [2.9, 'pose', 'dog', ''], [3.4, 'face', 'dog', 'right'], [3.7, 'pose', 'dog', 'tumble', -1], [3.7, 'puff', 'dust', 'dog', 8], [3.7, 'sfx', 'flap'],
          [5, 'pose', 'dog', ''], [5.2, 'face', 'dog', 'down'], [5.5, 'pose', 'dog', 'paws', 0.8], [5.8, 'emote', 'dog', '...'],
          [7.6, 'pose', 'dog', ''], [7.7, 'say', '{dog}', 'Oh dear.'], [7.8, 'pose', 'player', 'back', -1], [7.9, 'emote', 'player', '!'], [8.9, 'pose', 'player', ''], [8.9, 'wide'],
        ],
      },
    ],
  },
];
export default scenes;
