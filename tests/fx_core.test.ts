// The effects themselves, without a canvas: caps, flashes, quality.
import { describe, expect, it } from 'vitest';
import { Fx, FLASH_GAP, listens, QUALITY } from '../src/platform/fx/core';
import { RAMPS } from '../src/platform/fx/palette';
import { Quality } from '../src/platform/fx/quality';
import '../src/platform/fx/effects/strike';
import '../src/platform/fx/effects/flame';
import { openMap, sim } from './helpers';

function make(): { fx: Fx; run: (n: number) => void; g: ReturnType<typeof sim>['g'] } {
  const { g } = sim(openMap());
  const fx = new Fx();
  fx.g = g;
  fx.setLevel(3);
  fx.step(g, []);
  return { fx, g, run: (n) => { for (let i = 0; i < n; i++) fx.step(g, []); } };
}

describe('caps', () => {
  it('holds every kind of thing under its cap at every quality', () => {
    for (let level = 0; level < 4; level++) {
      const { fx } = make();
      fx.setLevel(level);
      const q = QUALITY[level]!;
      for (let i = 0; i < 400; i++) {
        fx.spray({ ramp: RAMPS.ember, speed: [1, 9], life: [50, 60] }, 20, 80, 80);
        fx.ring(80, 80, 1, 9, 50, RAMPS.ember);
        fx.decal('scorch', 80, 80, 500);
        fx.play('impact:fire', 80, 80, { every: 9 });
        fx.act(100, null);
      }
      const l = fx.load;
      expect(l.bits).toBeLessThanOrEqual(q.particles);
      expect(l.rings).toBeLessThanOrEqual(q.rings);
      expect(l.decals).toBeLessThanOrEqual(q.decals);
      expect(l.anims).toBeLessThanOrEqual(80);
      expect(l.acts).toBeLessThanOrEqual(40);
    }
  });
  it('ends by itself', () => {
    const { fx, run } = make();
    fx.spray({ ramp: RAMPS.ember, speed: [1, 9], life: [20, 30] }, 50, 80, 80);
    fx.play('fire:big', 80, 80);
    run(90);
    expect(fx.load.bits + fx.load.anims).toBe(0);
  });
  it('starts afresh on another map', () => {
    const { fx, g } = make();
    fx.play('fire:big', 80, 80);
    g.map = { ...g.map };
    fx.step(g, []);
    expect(fx.load.anims).toBe(0);
  });
});

describe('flashes', () => {
  it('come at most three times a second whatever asks for them', () => {
    const { fx, run } = make();
    let begun = 0;
    let was = false;
    for (let i = 0; i < 600; i++) {
      fx.flash('#ffffff', 0.5, 6);
      const now = fx.flashNow !== null;
      if (now && !was) begun++;
      was = now;
      run(1);
    }
    expect(begun).toBeGreaterThan(5);
    expect(begun / 10).toBeLessThanOrEqual(3);
    expect(60 / FLASH_GAP).toBeLessThanOrEqual(3);
  });
  it('do not come at all with "Reduce flashing"', () => {
    const { fx, g } = make();
    g.save.settings.reduceFlash = true;
    fx.flash('#ffffff', 0.5, 6);
    expect(fx.flashNow).toBeNull();
  });
});

describe('quality', () => {
  /** `cost` ms in the effects, a picture every `gap` ms. */
  const play = (q: Quality, set: (ms: number) => void, cost: number, gap: number, frames: number): void => {
    let t = clock;
    for (let i = 0; i < frames; i++) {
      q.begin();
      set((t += cost));
      q.end();
      set((t += gap - cost));
      q.frame();
    }
    clock = t;
  };
  let clock = 0;
  it('steps down when the effects cost too much, and not below nothing', () => {
    let now = (clock = 0);
    const q = new Quality(() => now);
    play(q, (t) => (now = t), 0.4, 16.7, 300);
    expect(q.level).toBe(3);
    play(q, (t) => (now = t), 4, 16.7, 60);
    expect(q.level).toBeLessThan(3);
    play(q, (t) => (now = t), 4, 16.7, 600);
    expect(q.level).toBe(0);
  });
  it('gives the picture back when stepping down did not help a slow display', () => {
    let now = (clock = 0);
    const q = new Quality(() => now);
    play(q, (t) => (now = t), 0.7, 33, 900);
    expect(q.level).toBe(3);
  });
});

it('the two finished effects listen', () => {
  for (const n of ['swing', 'hit', 'kill', 'tap', 'cast', 'clear', 'wrong', 'ignite'] as const) expect(listens(n), n).toBe(true);
});
