// The scenes before the title and at the breach: well made, and the same end whether nobody watches or somebody does.
import { afterEach, describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { checkWords } from '../src/game/cinema/check';
import { installSoftCanvas } from '../src/game/cinema/preview/softcanvas';
import { openReel, type Reel } from '../src/game/cinema/preview/reel';
import { SCENES } from '../src/game/cinema/scenes';
import { checkScene } from '../src/game/cinema/types';
import { SHOTS } from '../src/platform/art/shots/index';
import { shippedMaps } from './helpers';

installSoftCanvas();
const maps = shippedMaps();
const IDS = ['opening_dawn', 'opening_breach', 'opening_shore'];
let r: Reel | null = null;
afterEach(() => { r = null; });

/** Run both breach scenes to the end; `skipAt` presses Pause twice after so many seconds. */
function run(live: boolean, skipAt = Infinity): unknown {
  r = openReel(new Map(maps), []);
  const { g } = r;
  g.cinema.live = live;
  g.run([['scene', 'opening_breach'], ['scene', 'opening_shore']]);
  for (let i = 0; i < 90 * 60 && (g.script.active || g.cinema.active); i++) {
    const t = i / 60;
    r.step(t >= skipAt && t < skipAt + 1 ? (i % 20 === 0 ? ['pause'] : []) : g.script.dialog && i % 4 === 0 ? ['interact'] : []);
  }
  expect(g.script.active || g.cinema.active).toBe(false);
  const s = g.actor('stranger')!;
  return { player: [g.p.x, g.p.y, g.p.facing].map(String), dog: [g.dog!.x, g.dog!.y].map(Math.round), stranger: [Math.round(s.x / TILE), Math.round(s.y / TILE), s.facing], open: g.flags.has('breach_open') };
}

describe('the opening', () => {
  it('uses only words, pictures and sounds that exist, and spares the eyes', () => {
    for (const id of IDS) {
      expect(checkScene(SCENES[id]!, (s) => SHOTS[s] !== undefined)).toEqual([]);
      expect(checkWords(SCENES[id]!)).toEqual([]);
    }
  });
  it('ends alike watched, skipped or unseen, with the stranger on his mark and the breach open', () => {
    const unseen = run(false);
    expect(unseen).toMatchObject({ open: true, stranger: [133, 172, 'left'] });
    expect(run(true)).toEqual(unseen);
    expect(run(true, 6)).toEqual(unseen);
  });
});
