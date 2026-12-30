// The gifts of the tablets as pictures, without a canvas: each shows something from its first moment to its last, keeps
// within what a phone can carry, never touches the game, and leaves nothing behind when it is skipped or cut off.
import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { DUNGEONS } from '../src/game/data';
import { completeDungeon } from '../src/game/debug';
import type { FxEvent } from '../src/game/fx/events';
import type { Game } from '../src/game/game';
import { GIFTS, type GiftId } from '../src/game/tabletgift';
import type { Actor } from '../src/game/types';
import { airOf } from '../src/platform/fx/ambience';
import { Fx } from '../src/platform/fx/core';
import '../src/platform/fx/tablet';
import { hasCinematic } from '../src/platform/fx/tablet/stage';
import { shippedMaps, sim, tabletSpot, type Sim } from './helpers';

/** What stands in for a canvas here: it takes everything, and whoever reads it back finds a round figure in the middle. */
function sheet(): unknown {
  const c = { width: 0, height: 0, getContext: () => ctx };
  const ctx: unknown = new Proxy({ canvas: c } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : k === 'getImageData' || k === 'createImageData'
      ? (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (Math.hypot(((i >> 2) % w) - w / 2, Math.floor((i >> 2) / w) - h / 2) < w * 0.4 ? 200 : 0)) })
      : () => undefined),
    set: (o, k: string, v) => { o[k] = v; return true; },
  });
  return c;
}
(globalThis as Record<string, unknown>).document ??= { createElement: sheet };

const MAPS = shippedMaps();
const ALL = [...MAPS.values()].flatMap((m) => m.entities.filter((e) => e.type === 'tablet').map((e) => [String(e.props.spell) as GiftId, m.id, String(m.properties.dungeon)] as const));

/** In front of the stone that waits, one frame after the touch has been answered. */
function begin(spell: GiftId, calm = false): { w: Sim; g: Game; a: Actor; fx: Fx; step(n?: number): void } {
  const [, map, d] = ALL.find((o) => o[0] === spell)!;
  const w = sim(MAPS, map, MAPS.get(map)!.entities.find((e) => e.type === 'spawn')!.id), { g } = w;
  const def = DUNGEONS.find((o) => o.id === d)!;
  for (const o of DUNGEONS) if (o.tier < def.tier) completeDungeon(g, o.id);
  w.skipText();
  g.save.settings.reduceFlash = calm;
  const fx = new Fx();
  fx.g = g;
  const step = (n = 1): void => { for (let i = 0; i < n; i++) { const said: FxEvent[] = (g.events = []); w.step(1); fx.step(g, said); } };
  w.place(...tabletSpot(g));
  step(8);
  g.p.inv = 1e6;
  g.kill(g.actors.find((o) => o.type === 'boss')!);
  for (let i = 0; i < 1200 && !(g.actor('tablet')!.state === 'charged' && !g.script.active); i++) {
    step();
    if (i % 60 === 59 && g.script.active && g.ui.screen !== 'none') w.skipText();
  }
  expect(g.actor('tablet')!.state).toBe('charged');
  w.place(...tabletSpot(g));
  step(20);
  g.p.facing = 'up';
  w.press('interact');
  const a = g.actor('tablet')!;
  for (let i = 0; i < 200 && a.state !== 'gift'; i++) step();
  expect(a.state).toBe('gift');
  return { w, g, a, fx, step };
}
const lights = (fx: Fx): number => (fx as unknown as { glows: unknown[] }).glows.length;

describe('the gifts as pictures', () => {
  it.each(ALL)('%s: something is seen all the time, and never more than a phone can carry', (spell) => {
    for (const calm of [false, true]) {
      const { a, fx, step } = begin(spell, calm);
      expect(hasCinematic(spell)).toBe(true);
      let most = 0, dark = 0, n = 0;
      while (a.state === 'gift' && n++ < 400) {
        step();
        const l = fx.load;
        most = Math.max(most, l.acts);
        dark = lights(fx) === 0 ? dark + 1 : 0;
        expect(lights(fx), `${spell}: lights`).toBeLessThanOrEqual(24);
        // (No half a second without a light of its own before the spell is in the wand.)
        if (n < GIFTS[spell].into * 60) expect(dark, `${spell}: no light at ${n}`).toBeLessThan(36);
      }
      expect(most, `${spell}: acts`).toBeLessThan(40);
      expect(n).toBeLessThan(400);
    }
  });

  it.each(ALL)('%s: the game goes the same way with the picture and without it', (spell) => {
    const run = (seen: boolean): string => {
      const { g, w, fx, step } = begin(spell);
      if (seen) step(200);
      else { fx.clear(); for (let i = 0; i < 200; i++) w.step(1); }
      return JSON.stringify([g.p.x, g.p.y, g.time, g.save.progress.spells, g.actors.map((o) => [o.id, o.x, o.y, o.state]), g.rand()]);
    };
    expect(run(true)).toBe(run(false));
  });

  it.each(ALL)('%s: cut off in the middle, no light, no dusk and no missing hero stay behind', (spell) => {
    for (const at of [0.3, 0.55, 0.8]) {
      const { g, a, fx, step } = begin(spell);
      const full = airOf(g).tint;
      step(Math.round(GIFTS[spell].into * 60 * at));
      g.script.abort?.(g);
      step(4);
      expect(a.state).toBe('charged');
      expect(lights(fx), `${spell} at ${at}`).toBe(0);
      expect(fx.gone).toBeLessThanOrEqual(fx.now);
      step(120);
      expect(airOf(g).tint, `${spell} at ${at}`).toBe(full);
    }
  });
});
