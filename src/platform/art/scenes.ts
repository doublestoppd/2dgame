// Small believable rooms for the spell-language sheets (dev only): one per kind
// of obstacle, drawn with the game's own tile renderer, three beats side by side.

import { createEmptyMap, setTile } from '../../core/mapFormat';
import { drawSprite } from '../art';
import { drawLayer } from '../renderer';

type Put = readonly [id: string, x: number, y: number, frames: readonly [number, number, number], opts?: { flip?: boolean; alpha?: number; dx?: readonly [number, number, number] }];
export interface Scene {
  /** Tile theme for '.' and '#'. */
  theme: string;
  /** '#' wall, '.' floor, '~' fast water, 'w' deep water, ' ' pit, 'o' void, 'g' grass, 'c' cliff, 'T' tree. */
  rows: readonly string[];
  /** Drawn in order. Positions in tiles. */
  put: readonly Put[];
  /** Which spell (or other thing) the scene is about: the answer in the key. */
  answer: string;
  what: string;
}
const HU: readonly [number, number, number] = [2, 2, 2], HD: readonly [number, number, number] = [0, 0, 0], HR: readonly [number, number, number] = [6, 6, 6];
const hero = (x: number, y: number, f = HU): Put => ['hum:hero', x, y, f];
const HALL = ['###.###', '###.###', '###.###', '#.....#', '#.....#', '#.....#'] as const;
const W0: readonly [number, number, number] = [0, 0, 0];

export const SCENES: Record<string, Scene> = {
  roots: { theme: 'd01', rows: HALL, answer: 'flame', what: 'dead thorns in a doorway', put: [['obstacle:roots', 3, 2, [0, 1, 3]], hero(3, 4)] },
  web: { theme: 'd03', rows: HALL, answer: 'flame', what: 'a thick web with dry leaves in it across a doorway', put: [['obstacle:web', 3, 2, [0, 1, 0]], hero(3, 4)] },
  torch: { theme: 'd01', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'flame', what: 'two cold braziers and a door with a dark flame in it', put: [['door:cond:torch', 3, 1, W0], ['torch', 2, 2, [0, 3, 4]], ['torch', 4, 2, [4, 5, 0]], hero(3, 4)] },
  current: { theme: 'd02', rows: ['#.....#', '#.....#', '~~~~~~~', '~~~~~~~', '#.....#', '#.....#'], answer: 'frost', what: 'racing water across the way', put: [hero(3, 4)] },
  steam: { theme: 'd04', rows: HALL, answer: 'frost', what: 'a hissing steam vent in a passage', put: [['mech:jet', 3, 2, [1, 2, 1]], hero(3, 4)] },
  blade: { theme: 'd05', rows: HALL, answer: 'frost', what: 'a wet spinning saw across a passage', put: [['mech:blade', 3, 2, [1, 2, 1]], ['mech:blade', 3, 1, [2, 1, 2]], hero(3, 4)] },
  crusher: { theme: 'd02', rows: HALL, answer: 'frost', what: 'a press with water pouring down it', put: [['mech:crusher', 3, 2, [1, 2, 1]], hero(3, 4)] },
  heavy: { theme: 'd03', rows: HALL, answer: 'telekinesis (the pale stone at the left is an ordinary block, pushed by hand)', what: 'a hovering iron-bound block in a doorway, an ordinary block beside it', put: [['block_heavy', 3, 2, [0, 1, 3]], ['block', 1, 4, W0], hero(3, 4)] },
  rubble: { theme: 'd03', rows: ['ccgggcc', 'ccgggcc', 'cccgccc', 'ggggggg', 'ggggggg', 'ggggggg'], answer: 'telekinesis', what: 'a hovering boulder in a mountain pass', put: [['obstacle:rubble', 3, 2, [0, 1, 3]], hero(3, 4)] },
  fog: { theme: 'd04', rows: ['##...##', '##...##', '##...##', '#.....#', '#.....#', '#.....#'], answer: 'gale', what: 'a bank of swirling fog across the hall', put: [['obstacle:fog', 2, 2, [0, 1, 2]], ['obstacle:fog', 3, 2, [2, 3, 0]], ['obstacle:fog', 4, 2, [1, 2, 3]], hero(3, 4)] },
  turbine: { theme: 'd04', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'gale', what: 'a still pinwheel beside a door that has the same wheel on it', put: [['door:cond:turbine', 4, 1, W0], ['turbine', 2, 2, [0, 3, 4]], hero(2, 4)] },
  raft: { theme: 'd04', rows: ['#.....#', '#.....#', 'wwwwwww', 'wwwwwww', '#.....#', '#.....#'], answer: 'gale', what: 'a raft with a slack sail', put: [['raft', 3, 3, W0], ['raft:sail', 3, 2.1, [0, 1, 2]], hero(1.6, 4)] },
  coil: { theme: 'd05', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'lightning', what: 'a dead coil, a dead wire along the floor, a door with a coil on it', put: [['wire:4', 5, 1, W0], ['wire:9', 5, 2, W0], ['wire:10', 4, 2, W0], ['wire:10', 3, 2, W0], ['wire:6', 2, 2, W0], ['door:cond:conduit', 5, 1, W0], ['wire:5', 2, 3, W0], ['conduit', 2, 4, [0, 3, 4]], hero(4, 4, [4, 4, 4])] },
  coilgate: { theme: 'd05', rows: HALL, answer: 'lightning', what: 'a shutter between two dead coils', put: [['obstacle:barrier:lightning', 3, 2, [0, 1, 2]], hero(3, 4)] },
  generator: { theme: 'd05', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'lightning', what: 'a big dead machine with two coils', put: [['generator', 2.5, 2, [0, 1, 0]], hero(3, 4.4)] },
  bridge: { theme: 'd06', rows: ['#.....#', '#.....#', '       ', '       ', '#.....#', '#.....#'], answer: 'revelation', what: 'a bridge that flickers for an instant over a pit; footprints stop at the edge', put: [['hidden:steps', 3, 4, W0], ['hidden:bridge_v', 3, 2, [0, 1, 2]], ['hidden:bridge_v', 3, 3, [0, 1, 2]], hero(4.4, 4.2)] },
  illusion: { theme: 'd06', rows: HALL, answer: 'revelation', what: 'a wall that footprints walk into, and that is only an outline for an instant', put: [['hidden:steps', 3, 3, W0], ['obstacle:barrier:revelation', 3, 2, [0, 1, 2]], hero(4.2, 4)] },
  gap: { theme: 'd07', rows: ['#.....#', '#.....#', '       ', '#.....#', '#.....#', '#.....#'], answer: 'blink', what: 'a gap with a mark on each side, lighting in turn', put: [['blink:mark', 3, 1, [0, 0, 3]], ['blink:mark', 3, 3, [2, 1, 0]], hero(3, 4.1)] },
  lattice: { theme: 'd07', rows: HALL, answer: 'blink', what: 'bars you can see through, a mark on each side', put: [['obstacle:barrier:blink', 3, 2, [0, 1, 2]], ['blink:mark', 3, 1, [0, 0, 3]], ['blink:mark', 3, 3, [2, 1, 0]], hero(3, 4.2)] },
  rift: { theme: 'd08', rows: ['#.....#', '#.....#', 'ooooooo', 'ooooooo', '#.....#', '#.....#'], answer: 'rift', what: 'a floor that is only a ghost of itself over nothing', put: [['rift:ghost_floor', 2, 2, [0, 1, 2]], ['rift:ghost_floor', 3, 2, [0, 1, 2]], ['rift:ghost_floor', 4, 2, [0, 1, 2]], ['rift:ghost_floor', 2, 3, [0, 1, 2]], ['rift:ghost_floor', 3, 3, [0, 1, 2]], ['rift:ghost_floor', 4, 3, [0, 1, 2]], hero(3, 4)] },
  riftwall: { theme: 'd08', rows: HALL, answer: 'rift', what: 'a torn wall whose halves do not line up', put: [['obstacle:barrier:rift', 3, 2, [0, 1, 2]], hero(3, 4)] },
  keydoor: { theme: 'd01', rows: HALL, answer: 'a small key', what: 'a padlocked door', put: [['door:key', 3, 2, W0], hero(3, 4)] },
  bossdoor: { theme: 'd02', rows: HALL, answer: 'the special key of this dungeon', what: 'a gold-framed door with a keyhole mask', put: [['door:boss', 3, 2, W0], hero(3, 4)] },
  barred: { theme: 'd06', rows: HALL, answer: 'beat the enemies in the room', what: 'bars over the door while creatures are in the room', put: [['door:shutter', 3, 2, W0], ['en:d06_bone_warden', 1, 3, [0, 1, 0]], ['en:d06_grave_mite', 5, 4, [1, 0, 1]], hero(3, 4)] },
  switch: { theme: 'd03', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'hit the crystal (any blow)', what: 'a dark crystal and a door with the same crystal in it', put: [['door:cond:switch', 4, 1, W0], ['switch', 2, 3, W0], hero(4, 4)] },
  plate: { theme: 'd03', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: 'push the pale block onto the plate by hand', what: 'an ordinary block, a floor plate, a door with both on it', put: [['door:cond:plate', 4, 1, W0], ['plate:block', 2, 2, W0], ['block', 2, 4, W0], hero(4, 4, [4, 4, 4])] },
  coat_flame: { theme: 'd01', rows: HALL, answer: 'flame', what: 'a stump creature covered in dry spines', put: [['en:d01_husk', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_frost: { theme: 'd02', rows: HALL, answer: 'frost', what: 'a creature with a streaming wet shell', put: [['en:d02_shellback', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_tk: { theme: 'd03', rows: HALL, answer: 'telekinesis', what: 'a creature under floating iron slabs', put: [['en:d03_plateback', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_gale: { theme: 'd04', rows: HALL, answer: 'gale', what: 'a knight wrapped in loose cloth', put: [['en:d04_storm_husk', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_lightning: { theme: 'd05', rows: HALL, answer: 'lightning', what: 'a beetle wound in copper', put: [['en:d05_shellback', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_reveal: { theme: 'd06', rows: HALL, answer: 'revelation', what: 'a creature half of which is only an outline', put: [['en:d06_mist_veil', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  coat_blink: { theme: 'd07', rows: HALL, answer: 'blink (get behind it)', what: 'a knight with a tall shield, a mark on it and its twin behind him', put: [['en:d07_bastion_guard', 3, 3, [0, 1, 0]], hero(1.1, 4.2, HR)] },
  coat_rift: { theme: 'd08', rows: HALL, answer: 'rift', what: 'a sentinel that is in two places at once', put: [['en:d08_riftbound_sentinel', 3, 3, [0, 1, 0]], hero(2, 4.9)] },
  // not a question: what the right spell does, in three beats
  after_flame: { theme: 'd01', rows: HALL, answer: '-', what: 'thorns burning', put: [['obstacle:roots', 3, 2, [4, 5, 7]], hero(3, 4)] },
  after_coil: { theme: 'd05', rows: ['#######', '#######', '#.....#', '#.....#', '#.....#', '#.....#'], answer: '-', what: 'the wire carries it to the door', put: [['wire:9', 5, 2, [0, 1, 3]], ['wire:10', 4, 2, [0, 2, 4]], ['wire:10', 3, 2, [1, 3, 1]], ['wire:6', 2, 2, [2, 4, 2]], ['door:cond:conduit', 5, 1, [0, 2, 1]], ['wire:5', 2, 3, [1, 3, 1]], ['conduit', 2, 4, [1, 2, 1]], hero(4, 4, HD)] },
};

const TILE_OF: Record<string, string> = { '~': 'current', w: 'water', ' ': 'pit', o: 'void', g: 'grass', c: 'cliff', T: 'tree' };

export function paintScene(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D, s: Scene): void {
  const w = s.rows[0]!.length, h = s.rows.length, pw = w * 16, ph = h * 16, gap = 8;
  canvas.width = pw * 3 + gap * 2;
  canvas.height = ph;
  // one ring of cells around the picture, so that walls and banks join up at its edges
  const map = createEmptyMap('scene', '', w + 2, h + 2, 'aldermere-v1');
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) {
    const ch = s.rows[Math.min(h - 1, Math.max(0, y - 1))]![Math.min(w - 1, Math.max(0, x - 1))]!;
    const wall = ch === '#', nature = ch === 'c' || ch === 'T';
    setTile(map, 'ground', x, y, nature ? 'grass' : TILE_OF[ch] ?? `${s.theme}_floor`);
    if (wall) setTile(map, 'objects', x, y, `${s.theme}_wall`);
    if (nature) setTile(map, 'objects', x, y, TILE_OF[ch]!);
  }
  for (let beat = 0; beat < 3; beat++) {
    const one = document.createElement('canvas');
    one.width = pw; one.height = ph;
    const o = one.getContext('2d')!;
    const view = { originX: 16, originY: 16, scale: 1, width: pw, height: ph };
    const t = beat / 3 + 0.02;
    drawLayer(o, map, 'ground', view, t);
    drawLayer(o, map, 'objects', view, t);
    for (const [id, x, y, frames, opts] of s.put) drawSprite(o, id, frames[beat]!, Math.round(x * 16) + (opts?.dx?.[beat] ?? 0), Math.round(y * 16), opts);
    c.drawImage(one, beat * (pw + gap), 0);
  }
}
