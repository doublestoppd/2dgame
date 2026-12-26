// The dog in the large pictures is the dog of the field: one coat, a cream muzzle and no blaze, a tan ear that stands
// (his right one) and a dark one that hangs (his left one), whatever scene he is in.

import { describe, expect, it } from 'vitest';
import { DOG_PAL } from '../src/platform/art/dog';
import { OSWIN_EYES } from '../src/platform/art/dogface';
import { DAY, dogHead, type DogLook } from '../src/platform/art/shots/d_dog';
import { TAN as EYES_TAN } from '../src/platform/art/shots/d_eyes';
import { SHOTS } from '../src/platform/art/shots/index';
import { RAMPS, Sheet } from '../src/platform/art/shots/kit';
import { isLive, type Layer } from '../src/platform/art/shots/shot';

const K = 2, S = 160;
const head = (look: DogLook = {}): Sheet => { const p = new Sheet(S, S); dogHead(p, 64, 70, K, 0, DAY, look); return p; };
/** A point of his 64 x 64 box on that sheet. */
const at = (p: Sheet, x: number, y: number): string | null => p.get(Math.round(64 + (x - 32) * K), Math.round(70 + (y - 27) * K));
const has = (p: Sheet, c: string): boolean => p.d.includes(c);
const EAR: readonly string[] = RAMPS.ear, TAN: readonly string[] = RAMPS.tan, CREAM: readonly string[] = RAMPS.cream;
const paint = (shot: string, layer: string, look: Record<string, string | boolean | number> = {}, f = 0): Sheet => {
  const s = SHOTS[shot]!, l = s.layers.find((q) => q.name === layer) as Layer, [w, h] = l.size ?? s.size!, p = new Sheet(w, h);
  expect(isLive(l), `${shot} ${layer}`).toBe(false);
  l.paint(p, f, look);
  return p;
};

describe('the dog in the large pictures', () => {
  it('wears the colours of the small one', () => {
    expect(TAN.slice(0, 4)).toEqual([DOG_PAL.D, DOG_PAL.d, DOG_PAL.t, DOG_PAL.T]);
    expect(CREAM.slice(1, 3)).toEqual([DOG_PAL.C, DOG_PAL.c]);
    expect(EAR.slice(1)).toEqual([DOG_PAL.E, DOG_PAL.e, DOG_PAL.h]);
    expect(RAMPS.collar[1]).toBe(DOG_PAL.r);
  });
  it('has one ear of each kind, never the other way round', () => {
    for (const look of [{}, { ears: [1, 1] as const }, { shut: true }, { panting: true }, { unsure: true }] satisfies DogLook[]) {
      const p = head(look);
      let dark = 0;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (EAR.slice(2).includes(p.get(x, y) ?? '')) { expect(x, 'the dark ear is on the right').toBeGreaterThan(64); dark++; }
      expect(dark).toBeGreaterThan(200);
      expect(TAN, 'the ear on the left stands').toContain(at(p, 11, 6));
    }
  });
  it('has no blaze: forehead tan, muzzle cream', () => {
    const p = head();
    for (let y = 12; y <= 25; y++) expect(TAN, `row ${y}`).toContain(at(p, 32, y));
    for (const x of [24, 40]) expect(CREAM).toContain(at(p, x, 40));
  });
  it("shows Oswin by the blue of the face beside the words", () => {
    expect(has(head({ left: 'blue' }), OSWIN_EYES.deep) && has(head({ left: 'blue' }), OSWIN_EYES.light)).toBe(true);
    expect(has(head(), OSWIN_EYES.deep)).toBe(false);
  });
  it('is not cut off at the top of the picture when he pricks his ears', () => {
    // A5, listening: the tip of the standing ear is on the screen, which begins at row 4 of the layer.
    const p = paint('a5_growl', 'head', { mood: 'alert' });
    for (let y = 0; y < 4; y++) for (let x = 0; x < 70; x++) expect(p.get(x, y), `${x},${y}`).toBeNull();
  });
  it('sees in the bowl what is there: his dark ear on the right of the water', () => {
    const p = paint('c7_bowl', 'dog');
    const sum = (x0: number, x1: number): number => { let n = 0, t = 0; for (let y = 50; y < 85; y++) for (let x = x0; x < x1; x++) { const c = p.get(x, y)!; t += parseInt(c.slice(1, 3), 16); n++; } return t / n; };
    expect(sum(116, 122)).toBeLessThan(sum(62, 68));
  });
  it('is the same coat so close that only his eyes are to be seen, and has no spots over them', () => {
    const p = paint('d5_eyes', 'fur');
    const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const off = (a: string, b: string): number => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i]!)));
    [DOG_PAL.D, DOG_PAL.d, DOG_PAL.t, DOG_PAL.T].forEach((c, i) => expect(off(EYES_TAN[i]!, c), c).toBeLessThan(18));
    // Forehead and brows: his tan and its shade, nothing paler. (The layer lies 8 and 4 pixels outside the picture.)
    const n = new Map<string, number>();
    for (let y = 14; y < 44; y++) for (let x = 48; x < 130; x++) { const c = p.get(x, y)!; n.set(c, (n.get(c) ?? 0) + 1); }
    expect(n.get(EYES_TAN[2]!)! / (30 * 82)).toBeGreaterThan(0.6);
    expect(n.get(EYES_TAN[3]!) ?? 0).toBeLessThan(60);
  });
});
