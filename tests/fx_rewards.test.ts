// What finds, doors and the interface show, without a canvas: they tell what happened, end, and never touch the game or the player's time.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { Fx, listens } from '../src/platform/fx/core';
import '../src/platform/fx/effects/rewards';
import '../src/platform/fx/rewards/fishing';
import { cardAge, cardLeaves, cardWhite, counting, shownHearts, shownKeys } from '../src/platform/fx/rewards/hud';
import { rewards } from '../src/platform/fx/rewards/state';
import { fxIds } from '../src/platform/fx/sprites';
import type { FxEvent } from '../src/game/fx/events';
import { openMap, shippedMaps, sim } from './helpers';

function make(): { fx: Fx; g: ReturnType<typeof sim>['g']; run: (n: number) => void } {
  const { g } = sim(openMap());
  const fx = new Fx();
  fx.g = g;
  g.events = [];
  fx.setLevel(3);
  fx.step(g, []);
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) {
      g.feel.tick++;
      fx.step(g, []);
    }
  };
  return { fx, g, run };
}
const ev = (g: ReturnType<typeof sim>['g'], name: FxEvent['name'], kind: string, more: Partial<FxEvent> = {}): FxEvent => ({ name, tick: g.feel.tick, kind, x: 60, y: 60, dx: 0, dy: 0, power: 1, mat: 'none', need: '', who: 'hero', actor: null, tx: 0, ty: 0, path: null, ...more }) as FxEvent;
const total = (fx: Fx): number => { const l = fx.load; return l.bits + l.rings + l.decals + l.anims + l.acts; };
const FINDS = ['crowns:50', 'key', 'bosskey', 'fragment', 'ring:haste', 'item:potion', 'keepsake:keep_03', 'spell:flame', 'spell:frost', 'spell:telekinesis', 'spell:gale', 'spell:lightning', 'spell:revelation', 'spell:blink', 'spell:echo'];

describe('rewards', () => {
  it('listen for every find and every door', () => {
    for (const n of ['grant', 'chest', 'pickup', 'drop', 'heal', 'choose', 'unlock', 'open', 'shut', 'appear', 'sealed', 'unseal', 'relic', 'gateway', 'wayring', 'wayout', 'wayin', 'waystone'] as const) expect(listens(n), n).toBe(true);
  });
  it.each(FINDS)('a chest with %s shows it, ends, and leaves the game as it was', (spec) => {
    const { fx, g, run } = make();
    let rolled = 0;
    const rand = g.rand.bind(g);
    g.rand = (...a) => { rolled++; return rand(...a); };
    const state = (): string => JSON.stringify([g.p, g.time, g.save, g.actors.map((a) => [a.id, a.x, a.y, a.d])]);
    const before = state();
    fx.step(g, [ev(g, 'grant', spec), ev(g, 'chest', spec)]);
    run(4);
    expect(total(fx)).toBeGreaterThan(0);
    run(700);
    expect(rewards(g).flyers).toHaveLength(0);
    expect(rewards(g).hold).toBeNull();
    expect(state()).toBe(before);
    expect(rolled).toBe(0);
  });
  it('the card waits for the thing itself, but not for a player who presses on', () => {
    for (const press of [false, true]) {
      const { fx, g, run } = make();
      const page: { shown: number } = { name: '', pages: [['You found a ring.']], page: 0, shown: 0, item: 'ring:haste' } as never;
      g.script.dialog = page as never;
      fx.step(g, [ev(g, 'grant', 'ring:haste'), ev(g, 'chest', 'ring:haste')]);
      expect(cardAge(g, 1)).toBeLessThan(0);
      if (press) page.shown = 99;
      else run(90);
      expect(cardAge(g, 2)).toBe(0);
      expect(cardAge(g, 2.5)).toBeCloseTo(0.5);
    }
  });
  it('what somebody hands him in a scene is no treasure: it never comes white, a find still does', () => {
    for (const spec of ['item:oswin_letter', 'keepsake:keep_03', 'ring:haste']) {
      const { fx, g } = make();
      g.script.active = true;
      fx.step(g, [ev(g, 'grant', spec)]);
      expect(cardWhite(g, spec, 0), spec).toBe(false);
      fx.step(g, [ev(g, 'grant', spec), ev(g, 'chest', spec)]);
      expect(cardWhite(g, spec, 0), spec).toBe(true);
      expect(cardWhite(g, spec, 0.05), spec).toBe(false);
    }
  });
  it('a card that is closed goes to him, but never across the next words', () => {
    for (const next of [null, { name: '', pages: [['And then?']], page: 0, shown: 0 }]) {
      const { g } = make();
      g.script.active = true;
      g.script.dialog = { name: '', pages: [['A letter.']], page: 0, shown: 9, item: 'item:oswin_letter' } as never;
      cardAge(g, 1);
      g.script.dialog = next as never;
      cardLeaves(g);
      expect(rewards(g).flyers).toHaveLength(next ? 0 : 1);
    }
  });
  it('the purse counts when the first coin is there, and always in the end', () => {
    const { fx, g, run } = make();
    fx.step(g, [ev(g, 'grant', 'crowns:50'), ev(g, 'chest', 'crowns:50')]);
    expect(counting(g)).toBe(false);
    run(90);
    expect(counting(g)).toBe(true);
    // Never held back when nobody shows any coins.
    g.events = null;
    expect(counting(g)).toBe(true);
  });
  it('a short text that has written itself out does not open the card early', () => {
    const { fx, g, run } = make();
    const page: { shown: number } = { name: '', pages: [['30 crowns.']], page: 0, shown: 0, item: 'crowns:50' } as never;
    g.script.dialog = page as never;
    fx.step(g, [ev(g, 'grant', 'crowns:50'), ev(g, 'chest', 'crowns:50')]);
    for (let i = 0; i < 10; i++) {
      page.shown = i;
      run(1);
      expect(cardAge(g, 1)).toBeLessThan(0);
    }
  });
  it('hearts and keys on the screen wait for what flies there, and are paid in the end', () => {
    const { fx, g, run } = make();
    run(1);
    const { hp } = g.save;
    const id = g.dungeonId;
    const keys = g.save.keys[id] ?? 0;
    g.save.hp = hp - 2;
    run(1);
    g.save.hp = hp;
    fx.step(g, [ev(g, 'grant', 'heal:2'), ev(g, 'pickup', 'heal:2')]);
    expect(shownHearts(g, hp, 3).hp).toBe(hp - 2);
    g.save.keys[id] = keys + 1;
    fx.step(g, [ev(g, 'grant', 'key'), ev(g, 'pickup', 'key')]);
    expect(shownKeys(g, keys + 1)).toBe(keys);
    run(400);
    expect(shownKeys(g, keys + 1)).toBe(keys + 1);
    expect(shownHearts(g, hp, 3).hp).toBe(hp);
  });
  it('the stone is there while the scene of a fallen guardian looks at it', () => {
    const w = sim(shippedMaps(), 'd01_f1', 'entrance');
    const { g } = w;
    const guard = g.actors.find((a) => a.id === 'hollow_bloom')!;
    const stone = g.actors.find((a) => a.type === 'relic')!;
    // It hangs in its seal from the first.
    expect(stone.d.seal).toBe('on');
    expect(stone.d.shown).toBe(false);
    guard.hp = 0;
    g.kill(guard);
    for (let i = 0; i < 600 && stone.d.seal === 'on'; i++) w.step(1);
    // The script runs, so nothing on the map moves by itself; the seal breaks all the same.
    expect(g.script.active).toBe(true);
    expect(stone.d.seal).toBe('crack');
    for (let i = 0; i < 120 && stone.d.seal !== 'off'; i++) w.step(1);
    expect(g.script.active).toBe(true);
    expect(stone.d.shown).toBe(true);
  });
  it('fifty finds at once stay within bounds', () => {
    const { fx, g } = make();
    fx.step(g, Array.from({ length: 50 }, (_, i) => ev(g, 'pickup', FINDS[i % 4]!)));
    for (let i = 0; i < 60; i++) {
      fx.step(g, []);
      expect(rewards(g).flyers.length).toBeLessThanOrEqual(24);
      expect(fx.load.acts).toBeLessThanOrEqual(40);
    }
  });
  it('the gateway shuts in the very frame of its event, and the last of it is gone soon after', () => {
    const { fx, g, run } = make();
    expect(fx.load.rings).toBe(0);
    fx.step(g, [ev(g, 'gateway', 'd01')]);
    expect(fx.load.acts).toBeGreaterThan(0);
    // The thread of its light closes first; and all of it is over before the ring in the floor begins (END.shut, END.look).
    run(22);
    expect(fx.load.rings).toBeGreaterThan(0);
    run(44);
    expect(fx.load.rings).toBe(0);
    run(194);
    expect(total(fx)).toBe(0);
  });
  it('the seal, the wand, the ring and the way out are shown, and end', () => {
    for (const name of ['sealed', 'unseal', 'relic', 'wayring', 'wayout', 'wayin'] as const) {
      const { fx, g, run } = make();
      fx.step(g, [ev(g, name, 'd01', { tx: 60, ty: 60 })]);
      run(3);
      expect(total(fx), name).toBeGreaterThan(0);
      run(360);
      expect(total(fx), name).toBe(0);
    }
  });
  it('every picture that is played has been drawn', () => {
    const dir = new URL('../src/platform/fx/rewards/', import.meta.url);
    const ids = new Set(fxIds());
    for (const f of readdirSync(dir)) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/(?:play|decal)\('([^']+)'|cell\(ctx, '([^']+)'|picture\(d, '([^']+)'/g)) expect(ids.has((m[1] ?? m[2] ?? m[3])!), `${f}: ${m[0]}`).toBe(true);
  });
});
