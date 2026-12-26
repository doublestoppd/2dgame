// Waystones are few and far apart, so that each of them saves a walk worth
// saving: how many there are, how far one is from the next on foot, how far
// the rest of the world is from them, and in what order they can be had. Then
// the places where a stone stood once: each has something of its own to do.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { WAYSTONES } from '../content-src/lib/places';
import { moves, reach } from '../content-src/overworld/reach';
import { TILE } from '../src/core/config';
import { screenId } from '../src/core/world';
import { stoneOf } from '../src/game/critters';
import { Game } from '../src/game/game';
import { drive, selectSpell, shippedMaps, sim, tileOf } from './helpers';

const maps = shippedMaps();
const map = maps.get('overworld')!;
const W = map.width;
const ALL = ['strike', 'flame', 'vest', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const ent = (id: string) => map.entities.find((e) => e.id === id)!;
const cellOf = (id: string): number => ent(id).y * W + ent(id).x;
const screenOf = (i: number): string => screenId(Math.floor((i % W) / 10), Math.floor(Math.floor(i / W) / 9));
const DOORS = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil'].map((d) => `from_${d}`);

/** Steps on foot from a cell to every other one, eight ways, a slanting step 1.41 (only where he fits round the corner). */
function walks(tools: readonly string[]): (from: number) => Float64Array {
  const { stand, from } = moves(map, new Set(tools));
  const ways: [number, number][][] = Array.from({ length: W * map.height }, (_, i) => {
    const out: [number, number][] = [];
    if (!stand(i)) return out;
    const near = new Set<number>();
    from(i, (j) => {
      const d = Math.abs((j % W) - (i % W)) + Math.abs(Math.floor(j / W) - Math.floor(i / W));
      out.push([j, d]);
      if (d === 1) near.add(j);
    });
    for (const dx of [-1, 1]) for (const dy of [-W, W]) if (near.has(i + dx) && near.has(i + dy) && stand(i + dx + dy)) out.push([i + dx + dy, Math.SQRT2]);
    return out;
  });
  return (src) => {
    const dist = new Float64Array(ways.length).fill(Infinity);
    dist[src] = 0;
    // (Cells wait in the bucket of their whole distance: no step is shorter than one.)
    const buckets: number[][] = [[src]];
    for (let b = 0; b < buckets.length; b++) {
      for (const i of buckets[b] ?? []) {
        if (Math.floor(dist[i]!) !== b) continue;
        for (const [j, d] of ways[i]!) {
          const n = dist[i]! + d;
          if (n >= dist[j]!) continue;
          dist[j] = n;
          (buckets[Math.floor(n)] ??= []).push(j);
        }
      }
    }
    return dist;
  };
}

const open = walks(ALL);
const fromStone = new Map(WAYSTONES.map((w) => [w.id as string, open(cellOf(`at_${w.id}`))]));

describe('where the waystones stand', () => {
  it('nine or ten of them, and none on the map that is not in the list', () => {
    expect(WAYSTONES.length).toBeGreaterThanOrEqual(9);
    expect(WAYSTONES.length).toBeLessThanOrEqual(10);
    expect(map.entities.filter((e) => e.type === 'waystone').map((e) => e.id)).toEqual(WAYSTONES.map((w) => w.id));
  });

  it('no two within 38 steps of each other on foot, with every gate open, and none on neighbouring screens', () => {
    for (const a of WAYSTONES) for (const b of WAYSTONES) {
      if (a.id === b.id) continue;
      expect(fromStone.get(a.id)![cellOf(`at_${b.id}`)]!, `${a.id} to ${b.id}`).toBeGreaterThanOrEqual(38);
      const [p, q] = [ent(a.id), ent(b.id)];
      const apart = Math.max(Math.abs(Math.floor(p.x / 10) - Math.floor(q.x / 10)), Math.abs(Math.floor(p.y / 9) - Math.floor(q.y / 9)));
      expect(apart, `${a.id} and ${b.id}`).toBeGreaterThan(1);
    }
  });

  it('nearly the whole world is within five screens of one, and every dungeon door within four', () => {
    const near = (i: number): number => Math.min(...[...fromStone.values()].map((d) => d[i]!));
    const start = ent('start');
    const seen = reach(map, start.x, start.y, new Set(ALL));
    const cells = new Map<string, number[]>();
    seen.forEach((v, i) => {
      if (v && (map.collision[i] === 0 || map.collision[i] === 3)) cells.set(screenOf(i), [...(cells.get(screenOf(i)) ?? []), near(i)]);
    });
    const mean = [...cells].map(([id, d]) => [id, d.reduce((a, b) => a + b, 0) / d.length] as const);
    const far = mean.filter(([, d]) => d > 50);
    expect(mean.length).toBeGreaterThan(160);
    expect(far.length, far.map(([id, d]) => `${id} ${d.toFixed(0)}`).join(', ')).toBeLessThanOrEqual(5);
    expect(Math.max(...mean.map(([, d]) => d))).toBeLessThan(60);
    for (const id of DOORS) expect(near(cellOf(id)), id).toBeLessThanOrEqual(41);
  });

  it('travel never passes a gate: with any tools, the stones he can reach can be walked between', () => {
    const steps = [['strike'], ['strike', 'flame'], ALL.slice(0, 3), ALL.slice(0, 4), ALL.slice(0, 5), [...ALL.slice(0, 4), 'gale'], ALL.slice(0, 6), ALL.slice(0, 7), ALL.slice(0, 8), ALL];
    let had = 0;
    for (const tools of steps) {
      const go = walks(tools);
      const start = go(cellOf('start'));
      const can = WAYSTONES.filter((w) => start[cellOf(`at_${w.id}`)]! < Infinity);
      for (const a of can) for (const b of can) expect(go(cellOf(`at_${a.id}`))[cellOf(`at_${b.id}`)]!, `${tools.at(-1)}: ${a.id} to ${b.id}`).toBeLessThan(Infinity);
      // Four before the first dungeon is done, and at the end all.
      if (had === 0) expect(can.map((w) => w.id)).toEqual(['willowbrook', 'dark_lighthouse', 'leafhollow', 'stillwater']);
      had = can.length;
    }
    expect(had).toBe(WAYSTONES.length);
  }, 60000);

  it('a save made at a stone that is gone still opens, and its flag does no harm', () => {
    const s = sim(maps, 'overworld', 'start');
    for (const f of ['has_wand', 'ws.ancient_crossroads', 'ws.veils_edge', 'ws.leafhollow', 'ws.willowbrook']) s.g.setFlag(f);
    const save = { ...s.g.snapshot(), spawn: 'at_ancient_crossroads' };
    const g = new Game(maps, { startMap: 'overworld', startSpawn: 'start', playtest: true });
    expect(g.loadGame(JSON.parse(JSON.stringify(save)))).toBe(true);
    const again = drive(g);
    g.ui.open('none');
    again.step(30);
    expect(g.map.id).toBe('overworld');
    expect(tileOf(g)).toEqual([ent('start').x, ent('start').y]);
    g.ui.open('waystone', 'willowbrook');
    again.step(2);
    const labels = (g.ui as unknown as { items: { label: string }[] }).items.map((i) => i.label);
    expect(labels.slice(0, 2)).toEqual(['Willowbrook', 'Leafhollow']);
    expect(labels).toHaveLength(3); // and the way out
    g.ui.open('map');
    again.step(5);
    g.ui.open('none');
    again.step(2);
    g.respawn();
    expect(g.map.id).toBe('overworld');
  });
});

describe('where a waystone stood once', () => {
  const at = (id: string) => {
    const e = ent(id);
    const s = sim(maps, 'overworld', 'start');
    for (const f of ['has_wand', 'opening_done', 'intro_done']) s.g.setFlag(f);
    return { s, g: s.g, e };
  };

  it('Ashen Crossing: Flame lights the watch fire for good, and the pay beside it shows', () => {
    const { s, g, e } = at('n8_watch');
    g.save.progress.spells.push('flame');
    s.place(e.x, e.y + 2);
    s.step(60);
    expect(g.actor('n8_pay')!.off).toBe(true);
    expect(selectSpell(s, 'flame')).toBe(true);
    s.step(2, { x: 0, y: -1 });
    s.press('spell');
    s.step(60);
    expect(g.flag('watch_ashen')).toBe(true);
    expect(g.actor('n8_pay')!.off).toBe(false);
    const crowns = g.save.crowns;
    s.place(ent('n8_pay').x, ent('n8_pay').y);
    s.step(5);
    expect(g.save.crowns).toBe(crowns + 20);
    g.enterMap('overworld', 'start');
    expect(g.actor('n8_watch')!.d.lit).toBe(true);
  });

  it("Fisherman's Crossing: a flat stone skips over the lake from the west bank", () => {
    const { s, g } = at('i9_stones');
    const [x, y] = [80, 72]; // the corner of I9
    s.place(x + 2, y + 2);
    s.step(60);
    s.step(2, { x: 1, y: 0 });
    // However hard he throws: it always ends in a number, also when it runs up the far bank.
    const best: number[] = [];
    for (let n = 0; n < 8; n++) {
      delete g.actor('i9_stones')!.d.best;
      s.press('interact');
      s.step(120 + n * 11);
      best.push(Number(g.actor('i9_stones')!.d.best));
    }
    expect(best.every((n) => n >= 1 && n <= 7), best.join(' ')).toBe(true);
    expect(new Set(best).size).toBeGreaterThan(2);
  });

  it.each(['i9_stones', 'k10_stones'])('flat stones (%s): wherever ACT lights for them, a press throws one, also at the heap', (id) => {
    const { s, g, e } = at(id);
    let threw = 0;
    const thrown = new Set<string>();
    for (let y = e.y - 1; y <= e.y + e.h; y++) for (let x = e.x - 1; x <= e.x + e.w; x++) {
      if (map.collision[y * W + x] !== 0) continue;
      s.place(x, y);
      s.step(150); // (the last one has sunk)
      for (const f of ['up', 'down', 'left', 'right'] as const) {
        s.place(x, y);
        g.p.facing = f;
        const stones = g.actor(id)!;
        if (g.facingActors()[0] !== stones) continue;
        delete stones.d.best;
        s.press('interact');
        expect(stoneOf(stones), `${x - e.x},${y - e.y} ${f}`).not.toBeNull();
        s.step(150);
        expect(Number(stones.d.best), `${x - e.x},${y - e.y} ${f}`).toBeGreaterThanOrEqual(1);
        thrown.add(`${x % 10},${y % 9} ${f}`);
        threw++;
      }
    }
    expect(threw).toBeGreaterThan(3);
    // Facing the heap from beside it and from below it.
    if (id === 'i9_stones') for (const p of ['2,2 left', '2,2 up', '2,2 right', '1,3 up']) expect([...thrown]).toContain(p);
  });

  it("Veil's Edge: the last bush of home gives berries, and nine shakes in a row mend a heart", () => {
    const { s, g, e } = at('o3_bush');
    s.place(e.x, e.y + 1);
    s.step(60);
    g.save.hp = 2;
    s.step(2, { x: 0, y: -1 });
    for (let i = 0; i < 9; i++) {
      s.press('interact');
      s.step(45);
    }
    expect(g.save.hp).toBe(4);
  });

  it('the old tree: he can walk into it, and rest at the fire outside', () => {
    const { s, g } = at('d4_hollow');
    const crowns = g.save.crowns;
    s.place(ent('d4_hollow').x, ent('d4_hollow').y + 2);
    s.step(60);
    s.step(50, { x: 0, y: -1 });
    expect(g.save.crowns).toBe(crowns + 10);
    s.skipText();
    g.save.hp = 1;
    s.place(ent('d4_fire').x, ent('d4_fire').y - 1);
    s.step(2, { x: 0, y: 1 });
    s.press('interact');
    expect(g.save.hp).toBeGreaterThan(1);
  });

  it('the crossroads: every closed gateway lights one ray of the floor, all eight the middle', () => {
    const { s, g } = at('h6_ray_1');
    const lit = (id: string): boolean => (g.patch.get(ent(id).y * W + ent(id).x)?.tile ?? '').startsWith('round_lit_');
    g.enterMap('overworld', 'start');
    for (let n = 1; n <= 8; n++) {
      expect(lit(`h6_ray_${n}`), `ray ${n} before`).toBe(false);
      expect(lit('h6_ray_all')).toBe(false);
      g.setFlag(`restored.d0${n}`);
      s.step(1);
      expect(lit(`h6_ray_${n}`), `ray ${n}`).toBe(true);
    }
    expect(lit('h6_ray_all')).toBe(true);
    // Nothing stands on it any more.
    expect(g.blocked(ent('h6_ray_all').x * TILE + 2, ent('h6_ray_all').y * TILE + 2, 10, 10, 'ground')).toBe(false);
  });
});
