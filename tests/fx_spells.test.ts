// What the spells show, without a canvas: each has its own look, and none of them touches the game.
import { describe, expect, it } from 'vitest';
import { Fx, listens } from '../src/platform/fx/core';
import '../src/platform/fx/effects/spells';
import '../src/platform/fx/effects/strike';
import '../src/platform/fx/effects/flame';
import { OWN_HITS, OWN_KILLS } from '../src/platform/fx/effects/strike';
import { SPELL_ORDER } from '../src/game/data';
import type { FxEvent } from '../src/game/fx/events';
import { openMap, sim } from './helpers';

function make(): { fx: Fx; g: ReturnType<typeof sim>['g'] } {
  const { g } = sim(openMap());
  const fx = new Fx();
  fx.g = g;
  fx.setLevel(3);
  fx.step(g, []);
  return { fx, g };
}
const cast = (kind: string): FxEvent => ({ name: 'cast', tick: 0, kind, x: 60, y: 60, dx: 1, dy: 0, power: 1, mat: 'none', need: '', who: 'hero', actor: null, tx: 110, ty: 60, path: null });
/** What the game says when it is cast. (Three of them have an event of their own as well.) */
const OWN: Record<string, FxEvent['name']> = { revelation: 'reveal', blink: 'blink', echo: 'echo_cast' };
const said = (id: string): FxEvent[] => [cast(id), ...(OWN[id] ? [{ ...cast(id), name: OWN[id] }] : [])];
const total = (fx: Fx): number => { const l = fx.load; return l.bits + l.rings + l.decals + l.anims + l.acts; };

describe('spells', () => {
  it('have handlers for casting, working, and failing', () => {
    for (const type of ['cast', 'took', 'wrong', 'resist', 'hit', 'kill'] as const) expect(listens(type), type).toBe(true);
    for (const id of SPELL_ORDER) if (id !== 'flame' && id !== 'revelation' && id !== 'blink' && id !== 'echo') {
      expect(OWN_HITS.has(id), `hit by ${id}`).toBe(true);
      expect(OWN_KILLS.has(id), `killed by ${id}`).toBe(true);
    }
    // (Echo hurts nobody by itself: it stands, strikes with the wand beside him, and goes.)
    for (const type of ['echo_cast', 'echo_strike', 'echo_gone', 'echo_hurt', 'bell', 'way_kept'] as const) expect(listens(type), type).toBe(true);
  });
  it.each([...SPELL_ORDER])('%s shows something when cast, and it ends', (id) => {
    const { fx, g } = make();
    fx.step(g, said(id));
    let most = total(fx);
    for (let i = 0; i < 20; i++) { fx.step(g, []); most = Math.max(most, total(fx)); }
    // (Flame and frost fly: their shot carries most of it.)
    expect(most).toBeGreaterThan(0);
    for (let i = 0; i < 700; i++) fx.step(g, []);
    expect(total(fx)).toBe(0);
  });
  it.each([...SPELL_ORDER])('%s leaves the game as it was, its dice included', (id) => {
    const { fx, g } = make();
    const state = (): string => JSON.stringify([g.p, g.actors, g.time, g.shots]);
    const before = state();
    let rolled = 0;
    const rand = g.rand.bind(g);
    g.rand = (...a) => { rolled++; return rand(...a); };
    fx.step(g, said(id));
    for (const name of ['took', 'wrong', 'resist'] as const) fx.step(g, [{ ...cast(id), name }]);
    for (let i = 0; i < 90; i++) fx.step(g, []);
    expect(state()).toBe(before);
    expect(rolled).toBe(0);
  });
  it('the hero is never left unseen after a blink', () => {
    const { fx, g } = make();
    fx.step(g, [{ ...cast('blink'), name: 'blink' }]);
    expect(fx.gone).toBeGreaterThan(fx.now);
    for (let i = 0; i < 40; i++) fx.step(g, []);
    expect(fx.gone).toBeLessThanOrEqual(fx.now);
  });
});
