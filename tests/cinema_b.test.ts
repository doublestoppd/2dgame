// The coming of Oswin, and the dog: both scenes are sound, and end in one state whether they were watched or skipped.
import { describe, expect, it } from 'vitest';
import { installSoftCanvas } from '../src/game/cinema/preview/softcanvas';
import { openReel, type Reel } from '../src/game/cinema/preview/reel';
import { checkWords } from '../src/game/cinema/check';
import { SCENES } from '../src/game/cinema/scenes';
import { checkScene } from '../src/game/cinema/types';
import type { ScriptStep } from '../src/game/types';
import { SHOTS } from '../src/platform/art/shots/index';
import { shippedMaps } from './helpers';

installSoftCanvas();
const maps = shippedMaps();
const IDS = ['opening_oswin', 'opening_soul'];

const run = (skipAt: number): Reel => {
  const r = openReel(new Map(maps), [...IDS.map((id): ScriptStep => ['scene', id]), ['set', 'talk'], ['choice', 'Go on?', [['Yes', 'x']]], ['label', 'x']]);
  // (The talk follows in the same script: people and things of a script go when it is over.)
  for (let i = 0; i < 120 * 60 && !r.g.flags.has('talk'); i++) {
    const skip = i >= skipAt && i % 2 === 0;
    r.step(skip ? ['pause'] : r.g.script.dialog && i % 4 === 0 ? ['interact'] : []);
  }
  expect(r.g.flags.has('talk')).toBe(true);
  return r;
};
const state = ({ g }: Reel): unknown => ({
  cast: g.actors.filter((a) => a.d.scripted).map((a) => [a.id, a.sprite, Math.round(a.x), Math.round(a.y)]).sort(),
  hero: [Math.round(g.p.x), Math.round(g.p.y), g.p.facing], dog: g.dog && [Math.round(g.dog.x), Math.round(g.dog.y), g.dog.facing], breach: g.flags.has('breach_open'), music: g.music,
});

describe('Oswin and the dog', () => {
  it('has pictures, sounds and words that exist', () => {
    for (const id of IDS) expect([...checkScene(SCENES[id]!, (s) => s in SHOTS), ...checkWords(SCENES[id]!)]).toEqual([]);
  });
  it('ends the same way however it is left, with only the hat in the grass', () => {
    const want = state(run(Infinity));
    expect((want as { cast: unknown[][] }).cast.map((c) => c[0])).toEqual(['hat']);
    for (const at of [3, 200, 700, 1500]) expect(state(run(at)), `skipped at frame ${at}`).toEqual(want);
  });
});
