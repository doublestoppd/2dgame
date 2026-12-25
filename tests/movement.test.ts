import { describe, expect, it } from 'vitest';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import { combineSamples, digitalAxis, InputTracker, type Action } from '../src/core/input';
import { createEmptyMap } from '../src/core/mapFormat';
import { applyDeadzone, chooseFacing, normalizeMove } from '../src/core/movement';
import { createWorld, stepWorld } from '../src/core/world';

describe('movement normalization', () => {
  it('keeps cardinal input at full speed', () => {
    expect(normalizeMove(1, 0)).toEqual({ x: 1, y: 0 });
    expect(normalizeMove(0, -1)).toEqual({ x: 0, y: -1 });
  });

  it('scales every diagonal to length 1', () => {
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const v = normalizeMove(x, y);
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 10);
      expect(Math.sign(v.x)).toBe(x);
      expect(Math.sign(v.y)).toBe(y);
    }
  });

  it('preserves partial analog input and handles zero / bad values', () => {
    expect(normalizeMove(0.3, 0.4)).toEqual({ x: 0.3, y: 0.4 });
    expect(normalizeMove(0, 0)).toEqual({ x: 0, y: 0 });
    expect(normalizeMove(NaN, 1)).toEqual({ x: 0, y: 0 });
  });

  it('covers the same distance per second diagonally as cardinally', () => {
    const map = createEmptyMap('open', 'open', 40, 40, 't');
    map.entities.push({ id: 's', type: 'spawn', x: 20, y: 20, w: 1, h: 1, props: {} });
    const run = (x: number, y: number): number => {
      const w = createWorld(map, 's');
      const start = { x: w.player.x, y: w.player.y };
      for (let i = 0; i < 60; i++) stepWorld(w, normalizeMove(x, y), SIM_DT);
      return Math.hypot(w.player.x - start.x, w.player.y - start.y);
    };
    const cardinal = run(1, 0);
    expect(cardinal).toBeCloseTo(PLAYER.speed, 6);
    expect(run(1, 1)).toBeCloseTo(cardinal, 6);
    expect(run(-1, 1)).toBeCloseTo(cardinal, 6);
    expect(TILE).toBe(16);
  });
});

describe('dead zone', () => {
  it('ignores small stick drift', () => {
    expect(applyDeadzone(0.1, 0.1, 0.25)).toEqual({ x: 0, y: 0 });
  });
  it('rescales so full tilt is still 1 and never exceeds 1', () => {
    expect(applyDeadzone(1, 0, 0.25).x).toBeCloseTo(1);
    const v = applyDeadzone(1, 1, 0.25);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(applyDeadzone(0.625, 0, 0.25).x).toBeCloseTo(0.5);
  });
});

describe('four-direction facing', () => {
  it('faces the direction of cardinal movement', () => {
    expect(chooseFacing('down', { x: 1, y: 0 })).toBe('right');
    expect(chooseFacing('down', { x: -1, y: 0 })).toBe('left');
    expect(chooseFacing('left', { x: 0, y: -1 })).toBe('up');
    expect(chooseFacing('left', { x: 0, y: 1 })).toBe('down');
  });
  it('keeps the previous facing when idle', () => {
    expect(chooseFacing('up', { x: 0, y: 0 })).toBe('up');
  });
  it('keeps a facing that matches one of the diagonal directions', () => {
    const d = normalizeMove(1, -1);
    expect(chooseFacing('up', d)).toBe('up');
    expect(chooseFacing('right', d)).toBe('right');
  });
  it('prefers horizontal on a diagonal when the previous facing does not match', () => {
    expect(chooseFacing('down', normalizeMove(1, -1))).toBe('right');
    expect(chooseFacing('right', normalizeMove(-1, 1))).toBe('left');
  });
  it('follows the dominant axis of an analog stick', () => {
    expect(chooseFacing('down', { x: 0.9, y: 0.3 })).toBe('right');
    expect(chooseFacing('right', { x: 0.2, y: -0.8 })).toBe('up');
  });
});

describe('input merging', () => {
  const held = (...a: Action[]): Set<Action> => new Set(a);
  it('opposite digital directions cancel', () => {
    expect(digitalAxis(true, true)).toBe(0);
    expect(digitalAxis(true, false)).toBe(-1);
    expect(digitalAxis(false, true)).toBe(1);
  });
  it('sums devices but never exceeds length 1', () => {
    const s = combineSamples([
      { move: { x: 1, y: 0 }, held: held('melee') },
      { move: { x: 1, y: 1 }, held: held('dodge') },
    ]);
    expect(Math.hypot(s.move.x, s.move.y)).toBeCloseTo(1);
    expect([...s.held].sort()).toEqual(['dodge', 'melee']);
  });
  it('reports press and release edges exactly once', () => {
    const t = new InputTracker();
    t.update({ move: { x: 0, y: 0 }, held: held('interact') });
    expect(t.wasPressed('interact')).toBe(true);
    t.update({ move: { x: 0, y: 0 }, held: held('interact') });
    expect(t.wasPressed('interact')).toBe(false);
    expect(t.isHeld('interact')).toBe(true);
    t.update({ move: { x: 0, y: 0 }, held: held() });
    expect(t.wasReleased('interact')).toBe(true);
    expect(t.isHeld('interact')).toBe(false);
  });
  it('steps menus once per push, not once per frame', () => {
    const t = new InputTracker();
    t.update({ move: { x: 0, y: 1 }, held: held() });
    expect(t.menuY()).toBe(1);
    t.update({ move: { x: 0, y: 1 }, held: held() });
    expect(t.menuY()).toBe(0);
    t.update({ move: { x: 0, y: 0 }, held: held() });
    t.update({ move: { x: 0, y: -1 }, held: held() });
    expect(t.menuY()).toBe(-1);
  });
});
