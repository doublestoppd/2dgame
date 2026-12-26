// The one look of danger: whoever is about to strike and every enemy shot wear
// it, and the hero's own shots never do.
import { describe, expect, it } from 'vitest';
import type { SpriteOpts } from '../src/platform/art';
import { DANGER, drawShots, rim } from '../src/platform/fx/danger';
import { openMap, sim } from './helpers';

type Call = [string, number, number, string | undefined];
const record = (): { calls: Call[]; put: (id: string, frame: number, x: number, y: number, o?: SpriteOpts) => void } => {
  const calls: Call[] = [];
  return { calls, put: (id, _f, x, y, o) => void calls.push([id, x, y, o?.tint ?? undefined]) };
};

describe('danger', () => {
  it('is one pixel of the reserved colour on all four sides', () => {
    const { calls, put } = record();
    rim(put, 'mob', 0, 10, 20, { flip: true });
    expect(calls).toEqual([['mob', 9, 20, DANGER], ['mob', 11, 20, DANGER], ['mob', 10, 19, DANGER], ['mob', 10, 21, DANGER]]);
  });
  it('marks the shots of the other side, not his own', () => {
    const { g } = sim(openMap());
    const shot = (team: string, x: number): never => ({ kind: 'orb', team, x, y: 50 }) as never;
    g.shots = [shot('player', 40), shot('enemy', 90)];
    const { calls, put } = record();
    drawShots(put, g);
    expect(calls.filter((c) => c[3] === DANGER)).toHaveLength(4);
    expect(calls.filter((c) => c[3] === DANGER).every((c) => Math.abs(c[1] - 86) <= 1)).toBe(true);
    // The shot itself comes last, over its rim.
    expect(calls.at(-1)).toEqual(['shot:orb', 86, 46, undefined]);
  });
});
