// Vaelkor's scenes, the choice, the two endings and the eight guardians: well made, and the same end however they are left.
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { SFX, TRACKS } from '../src/platform/audio/songs';
import { checkWords } from '../src/game/cinema/check';
import { installSoftCanvas } from '../src/game/cinema/preview/softcanvas';
import { openReel } from '../src/game/cinema/preview/reel';
import { SCENES } from '../src/game/cinema/scenes';
import { checkScene } from '../src/game/cinema/types';
import type { ScriptStep } from '../src/game/types';
import { SHOTS } from '../src/platform/art/shots/index';
import { shippedMaps } from './helpers';

installSoftCanvas();
const maps = shippedMaps();
const HALL = { map: 'veil_citadel', spawn: 'vaelkor' }, LAKE = { map: 'overworld', spawn: 'from_veil' };
const IDS = ['veil_hall', 'veil_fall', 'veil_mend', 'choice_eyes', 'ending_release', 'ending_home', 'ending_union'];

function run(place: { map: string; spawn: string }, steps: ScriptStep[], live: boolean, skipAt = Infinity): unknown {
  const r = openReel(new Map(maps), [], place), { g } = r;
  g.cinema.live = live;
  // (The last picture of a scene that holds stays up while the script runs, so look at the state from inside it; a skip stops at a choice.)
  g.run([...steps, ['wait', 1], ['set', 'd_done'], ['choice', 'Well?', [['Yes', 'x']]]]);
  for (let i = 0; i < 120 * 60 && !g.flags.has('d_done'); i++) {
    const t = i / 60;
    r.step(t >= skipAt && t < skipAt + 1 ? (i % 20 === 0 ? ['pause'] : []) : g.script.dialog && i % 4 === 0 ? ['interact'] : []);
  }
  expect(g.flags.has('d_done')).toBe(true);
  const at = (v: { x: number; y: number; facing: string }): unknown => [Math.round(v.x), Math.round(v.y), v.facing];
  return {
    map: g.map.id, player: at(g.p), dog: at(g.dog!), cast: g.actors.filter((a) => a.d.scripted).map((a) => [a.id, a.sprite, at(a)]),
    held: (g.cinema.held as { shot?: string; kind?: string } | null)?.shot ?? g.cinema.held?.kind ?? null, music: g.music,
    flags: ['veil.stabilised', 'dog_plain'].filter((f) => g.flags.has(f)),
  };
}

describe('Vaelkor, the choice and the endings', () => {
  it('use only words, pictures and sounds that exist, and spare the eyes', () => {
    for (const id of IDS) {
      const def = SCENES[id]!;
      expect(checkScene(def, (s) => SHOTS[s] !== undefined), id).toEqual([]);
      expect(checkWords(def), id).toEqual([]);
      for (const b of def.beats) for (const [, op, a] of b.cues ?? []) {
        if (op === 'sfx') expect(SFX, `${id}: ${String(a)}`).toHaveProperty([String(a)]);
        if (op === 'music' && a !== 'none') expect(TRACKS, `${id}: ${String(a)}`).toHaveProperty([String(a)]);
      }
    }
  });
  for (const [name, place, steps, holds, flags] of [
    ['the fall and the light', HALL, [['scene', 'veil_fall'], ['scene', 'veil_mend']], null, ['veil.stabilised']],
    ['Release', LAKE, [['scene', 'ending_release']], 'd6_release', ['dog_plain']],
    ['Union', LAKE, [['scene', 'ending_union']], 'd7_union', []],
  ] as [string, typeof HALL, ScriptStep[], string | null, string[]][]) it(`${name}: ends alike watched, skipped or unseen`, () => {
    const want = run(place, steps, true);
    expect(want).toMatchObject({ held: holds, flags });
    for (const s of [0.5, 6]) expect(run(place, steps, true, s), `skipped at ${s} s`).toEqual(want);
    expect(run(place, steps, false)).toEqual(want);
  });
  it('gives every guardian an entrance', () => {
    const ids = ['d01_hollow_bloom', 'd02_abyssal_maw', 'd03_crystal_colossus', 'd04_tempest_wyrm', 'd05_living_engine', 'd06_the_unseen', 'd07_severed_titan', 'd08_veilkeeper'];
    for (const id of ids) expect(existsSync(`src/game/bosses/${id}.ts`), id).toBe(true);
    for (const id of ids) expect(SHOTS[`guardian:${id}`]?.accent, id).toBeTruthy();
  });
});
