import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GameMap } from '../src/core/mapFormat';
import { Pix } from '../src/platform/art/draw';
import { FLAMES, FORGE, GEAR, HEARTH, SPOKES, STIRS, WHEEL, winding, type Stir, type Sway } from '../src/platform/art/stirring';
import '../src/platform/art/joined';
import { drawStirring, stirringIn, swing } from '../src/platform/stirring';

const dir = new URL('../public/maps/', import.meta.url);
const load = (id: string): GameMap => JSON.parse(readFileSync(new URL(`${id}.json`, dir), 'utf8')) as GameMap;
const maps = readdirSync(dir).filter((f) => f.endsWith('.json') && existsSync(new URL(f, dir))).map((f) => load(f.slice(0, -5))).filter((m) => m.layers !== undefined);
const world = maps.find((m) => m.id === 'overworld')!;
/** What moves on one screen of the overworld, named by its letter and number. */
const on = (screen: string) => { const x = (screen.charCodeAt(0) - 65) * 10, y = (Number(screen.slice(1)) - 1) * 9; return stirringIn(world, x, y, x + 9, y + 8); };
const pictures = (stir: Stir): string[] => Array.from({ length: stir.n }, (_, f) => { const p = new Pix(stir.w, stir.h); stir.paint(p, f); return JSON.stringify(p.d); });
const rest = (): Sway => ({ a: 0, v: 0, run: 0, t: 0 });
/** Which pictures show, a sixtieth of a second apart, while the wind blows as told. */
function film(stir: Stir, seed: number, seconds: number, wind: (t: number) => number): number[] {
  const s = rest(), out: number[] = [];
  for (let i = 1; i <= seconds * 60; i++) { swing(s, stir, seed, wind(i / 60), i / 60); out.push(stir.pick(s, seed)); }
  return out;
}
const gust = (at: number) => (t: number): number => (t < at || t > at + 0.5 ? 0 : 1);

describe('what moves by itself', () => {
  it('is where it was painted, on every screen of the survey', () => {
    for (const s of ['H10', 'C6', 'D1', 'H7', 'M3', 'M4', 'M7', 'B7', 'N10', 'G1']) expect(on(s).length, s).toBeGreaterThan(0);
    for (const id of ['d04_f1', 'd04_f2', 'd05_f1', 'd05_f2']) expect(stirringIn(load(id)).some((o) => o.stir === GEAR), id).toBe(true);
    for (const id of ['em_house1', 'fw_house1', 'fw_shop', 'rb_elder', 'sw_house1', 'sw_inn', 'wb_elder', 'wb_home', 'wb_house1']) expect(stirringIn(load(id)).some((o) => o.stir === HEARTH), id).toBe(true);
    // Hilde has an iron stove: no open fire.
    expect(stirringIn(load('fw_inn')).some((o) => o.stir === HEARTH)).toBe(false);
    for (const id of ['em_forge', 'sh_forge']) expect(stirringIn(load(id)).some((o) => o.stir === FORGE), id).toBe(true);
  });

  it('paints every picture it names, and picks no other', () => {
    const all = new Set(maps.flatMap((m) => stirringIn(m).map((o) => o.stir)));
    expect(all.size).toBeGreaterThan(12);
    for (const stir of all) {
      for (const p of pictures(stir)) expect(p).toMatch(/#/);
      for (const f of film(stir, 0.37, 30, gust(3))) { expect(Number.isInteger(f)).toBe(true); expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThan(stir.n); }
    }
  });

  it('washing hangs still in calm air, swings when a gust passes, one piece after the other, and comes to rest', () => {
    for (const screen of ['H10', 'C6']) {
      const cloths = on(screen).filter((o) => o.stir.n > 1);
      expect(cloths.length).toBeGreaterThanOrEqual(4);
      const first: number[] = [];
      for (const o of cloths) {
        expect(new Set(film(o.stir, o.seed, 5, () => 0)).size).toBe(1);
        const f = film(o.stir, o.seed, 8, gust(1 + (o.wx - cloths[0]!.wx) / 138)), calm = f[0]!;
        expect(new Set(f).size).toBeGreaterThanOrEqual(4);
        for (let i = 1; i < f.length; i++) expect(Math.abs(f[i]! - f[i - 1]!)).toBeLessThanOrEqual(1);
        expect(f.slice(-120).every((x) => x === calm)).toBe(true);
        first.push(f.findIndex((x) => x !== calm));
      }
      expect(first).toEqual([...first].sort((a, b) => a - b));
      expect(first.at(-1)!).toBeGreaterThan(first[0]! + 6);
    }
  });

  it('ribbon, rags and flag ripple all the time, and faster in the wind', () => {
    for (const screen of ['M3', 'M7', 'D1']) for (const o of on(screen).filter((q) => q.stir.n === 24)) {
      const calm = film(o.stir, o.seed, 4, () => 0), blown = film(o.stir, o.seed, 4, () => 1), turns = (f: number[]): number => f.filter((x, i) => i > 0 && x !== f[i - 1]).length;
      expect(new Set(calm).size).toBe(8);
      expect(turns(blown)).toBeGreaterThan(turns(calm));
      expect(Math.max(...blown)).toBeGreaterThan(15);
    }
    // the halves of a pole agree, the two poles do not
    const [a, b, c, d] = ['rag_pole', 'rag_top', 'rag_pole_b', 'rag_top_b'].map((id) => { const i = world.palette.indexOf(id) + 1, at = (id.includes('top') ? world.layers.foreground : world.layers.objects).indexOf(i); return STIRS[id]!(() => '', at % world.width, Math.floor(at / world.width))[0]!.seed; });
    expect(a).toBe(b); expect(c).toBe(d); expect(a).not.toBe(c);
  });

  it('gears turn one way, in at least six pictures to a tooth', () => {
    expect(new Set(pictures(GEAR)).size).toBe(GEAR.n);
    expect(GEAR.n / 2).toBeGreaterThanOrEqual(6);
    const f = film(GEAR, 0.2, 12, () => 0);
    for (let i = 1; i < f.length; i++) expect((f[i]! - f[i - 1]! + GEAR.n) % GEAR.n).toBeLessThanOrEqual(1);
    expect(new Set(f).size).toBe(GEAR.n);
  });

  it('flames never show the same picture twice running, and two fires do not beat together', () => {
    for (const stir of [HEARTH, FORGE]) {
      expect(new Set(pictures(stir)).size).toBe(FLAMES);
      const f = film(stir, 0.4, 6, () => 0), changes = f.filter((x, i) => i > 0 && x !== f[i - 1]).length / 6;
      expect(new Set(f).size).toBe(FLAMES);
      expect(changes).toBeGreaterThan(5.5); expect(changes).toBeLessThan(9);
    }
    const [a, b] = on('N10').filter((o) => o.stir === FORGE);
    expect(film(FORGE, a!.seed, 3, () => 0)).not.toEqual(film(FORGE, b!.seed, 3, () => 0));
  });

  it('the winding wheel stands still until the mines are sealed, then turns without a jump', () => {
    expect(new Set(pictures(WHEEL)).size).toBe(SPOKES);
    // (a canvas that only says where something was drawn)
    const ctx = { drawImage: () => {} } as unknown as CanvasRenderingContext2D, x = 12 * 160, y = 3 * 144;
    const wheel = on('M4').find((o) => o.stir === WHEEL)!;
    // (Whatever moves asks for the wind at its place; what stands still does not.)
    const asked = (sealed: boolean): number => {
      let n = 0;
      for (let i = 0; i < 60; i++) drawStirring(ctx, world, false, x, y, 160, 144, i / 60, { wind: (wx, wy) => { if (wx === wheel.wx && wy === wheel.wy) n++; return 0; }, done: (flag) => sealed && flag === 'restored.d03' });
      return n;
    };
    expect(asked(false)).toBe(0);
    expect(asked(true)).toBeGreaterThan(0);
    expect(WHEEL.pick(rest(), 0)).toBe(0);
    const f = film(WHEEL, 0, 80, () => 0);
    for (let i = 1; i < f.length; i++) { const by = (f[i]! - f[i - 1]! + SPOKES) % SPOKES; expect(by === 0 || by === 1 || by === SPOKES - 1).toBe(true); }
    expect(new Set(f).size).toBe(SPOKES);
    // up and down again: never more than a turn and a half away
    for (let t = 0; t < 80; t++) expect(Math.abs(winding(t))).toBeLessThanOrEqual(1.41);
  });
});
