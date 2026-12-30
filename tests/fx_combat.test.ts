// The look of a fight, checked without a canvas: nobody is forgotten, nothing
// is given away, nothing wears the colour of danger.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { BOSSES } from '../src/game/bossapi';
import { ENEMIES } from '../src/game/data';
import { type Material, materialOf } from '../src/game/fx/materials';
import type { Actor } from '../src/game/types';
import { hasEnd } from '../src/platform/fx/combat/deaths';
import { hasEntrance } from '../src/platform/fx/combat/entrances';
import { gathering, GUARDS, secret } from '../src/platform/fx/combat/guards';
import { hasEnding } from '../src/platform/fx/combat/kills';
import { inkOf } from '../src/platform/fx/palette';
import { openMap, sim } from './helpers';

const { g } = sim(openMap());
const guardian = (boss: string, state: string, t: number, d: Record<string, unknown> = {}): Actor => ({ type: 'boss', props: { boss }, state, t, d, x: 60, y: 60, w: 20, h: 20, hp: 9, maxHp: 9, frozen: 0, dead: false }) as unknown as Actor;

describe('every creature', () => {
  it('has an ending of its own kind', () => {
    for (const [kind, def] of Object.entries(ENEMIES)) {
      const a = { type: 'enemy', props: { kind }, def, sprite: '', d: {} } as unknown as Actor;
      // (A row may name its ending itself: a cloud of gnats is of no stuff, and goes like mist.)
      const end = (def.die as Material | undefined) ?? materialOf(a);
      expect(hasEnding(end), `${kind}: ${end}`).toBe(true);
    }
  });
});

describe('every guardian', () => {
  it('has its colours, its entrance, its wind-ups, its angry room and its own end', () => {
    for (const id of Object.keys(BOSSES)) {
      expect(GUARDS[id], id).toBeDefined();
      expect(hasEnd(id), id).toBe(true);
      expect(hasEntrance(id), id).toBe(true);
      expect(GUARDS[id]!.anger, id).toBeDefined();
    }
    expect(Object.keys(GUARDS).filter((id) => !BOSSES[id])).toEqual([]);
  });
  it('gathers itself in states it really has', () => {
    for (const [id, gd] of Object.entries(GUARDS)) {
      const src = readFileSync(`src/game/bosses/${id}.ts`, 'utf8');
      for (const [state, [sec]] of Object.entries(gd.winds)) {
        expect(src.includes(`'${state}'`), `${id}: ${state}`).toBe(true);
        expect(sec, `${id}: ${state}`).toBeGreaterThan(0.3);
      }
    }
  });
  it('never glows in the red of a warning', () => {
    for (const [id, gd] of Object.entries(GUARDS)) {
      for (const i of gd.ramp) {
        const n = parseInt(inkOf(i).slice(1), 16);
        const [r, gr, b] = [n >> 16, (n >> 8) & 255, n & 255];
        expect(r > 150 && gr < r * 0.45 && b < r * 0.45, `${id}: ${inkOf(i)}`).toBe(false);
      }
    }
  });
});

describe('secrets are kept', () => {
  it('does not show which image is the Unseen, nor which one is Vaelkor', () => {
    expect(secret(guardian('d06_the_unseen', 'cast', 0.2), g)).toBe(true);
    expect(secret(guardian('d06_the_unseen', 'reel', 0.2), g)).toBe(false);
    expect(gathering(guardian('d06_the_unseen', 'lashwind', 0.25), g)).toBeCloseTo(0.5);
    const v = (ph: number): Actor => guardian('vaelkor', 'tele', 0.4, { ph, kind: 'ring', open: 0 });
    expect(gathering(v(1), g)).toBeCloseTo(0.5);
    expect(gathering(v(3), g)).toBe(-1);
  });
  it('stops when the blow is due, and while it is frozen or dead', () => {
    expect(gathering(guardian('d01_warden', 'slamWind', 0.71), g)).toBe(-1);
    expect(gathering(guardian('d01_warden', 'idle', 0.1), g)).toBe(-1);
    expect(gathering({ ...guardian('d01_warden', 'slamWind', 0.2), frozen: 1 } as Actor, g)).toBe(-1);
  });
});
