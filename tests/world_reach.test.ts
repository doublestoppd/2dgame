// The finished overworld walked with every set of tools: nowhere to get stuck,
// no way round the cork vest, things worth wanting across deep water, and the
// flood fill of content-src/overworld/reach.ts agrees with the engine: every
// step it takes is one the hero's own box can take.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { moves, reach, touched, traps } from '../content-src/overworld/reach';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { screenId } from '../src/core/world';
import { readScene, shippedMaps, sim, tileOf, type Sim } from './helpers';

const maps = shippedMaps();
const map = maps.get('overworld')!;
const W = map.width;
const start = map.entities.find((e) => e.id === 'start')!;
const PAIRS = ['telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const BASE = ['strike', 'flame', 'vest', 'frost'];
/** The tools in the order the story gives them, and each later spell found before its partner. */
const SETS: string[][] = [
  [], ['strike'], ['strike', 'flame'], ['strike', 'flame', 'vest'], BASE,
  ...[0, 2, 4].flatMap((n) => {
    const had = [...BASE, ...PAIRS.slice(0, n)];
    return [[...had, PAIRS[n]!], [...had, PAIRS[n + 1]!], [...had, PAIRS[n]!, PAIRS[n + 1]!]];
  }),
];
const place = (i: number): string => {
  const [x, y] = [i % W, Math.floor(i / W)];
  return `${screenId(Math.floor(x / 10), Math.floor(y / 9))} (${x % 10},${y % 9})`;
};
const scr = (x: number, y: number): string => screenId(Math.floor(x / 10), Math.floor(y / 9));
const flood = (tools: readonly string[]): Uint8Array => reach(map, start.x, start.y, new Set(tools));

/** The game as it stands for a hero with these tools: the gates they open are gone. */
function world(tools: readonly string[]): Sim {
  const s = sim(maps, 'overworld', 'start');
  s.g.setFlag('has_vest', tools.includes('vest'));
  s.g.setFlag('has_wand', tools.includes('strike'));
  for (const e of map.entities) if (e.type === 'obstacle' && tools.includes(String(e.props.weak))) s.g.setFlag(`gone.overworld.${e.id}`);
  s.g.enterMap('overworld', 'start');
  s.step(2);
  s.g.cheats.invincible = true;
  return s;
}

describe('overworld: with any tools', () => {
  it.each(SETS.map((t) => [t.at(-1) ?? 'nothing', t] as const))('up to %s there is a way back from everywhere', (_, tools) => {
    expect(traps(map, start.x, start.y, new Set(tools)).map(place)).toEqual([]);
  });

  it('at least six tempting things lie across deep water before the vest, on screens he walks through', () => {
    const before = flood(['strike', 'flame']);
    const after = flood(['strike', 'flame', 'vest']);
    const seen = new Set([...before].flatMap((v, i) => (v ? [scr(i % W, Math.floor(i / W))] : [])));
    const want = map.entities.filter((e) => ['chest', 'pickup', 'keepsake', 'transition', 'boat'].includes(e.type) && seen.has(scr(e.x, e.y)) && !touched(before, W, e.x, e.y) && touched(after, W, e.x, e.y));
    expect(want.length, want.map((e) => e.id).join(' ')).toBeGreaterThanOrEqual(6);
    expect(new Set(want.map((e) => scr(e.x, e.y))).size).toBeGreaterThanOrEqual(6);
  });

  it('the vest waits on dry land, and only for a hero who has closed the first gateway', () => {
    const scene = map.entities.find((e) => e.type === 'trigger' && String(e.props.script).endsWith('vest_scene'))!;
    expect(String(scene.props.cond).split(',')).toContain('restored.d01');
    const dry = flood(['strike', 'flame']);
    expect(Array.from({ length: scene.w * scene.h }, (_, n) => dry[(scene.y + Math.floor(n / scene.w)) * W + scene.x + (n % scene.w)]).some((v) => v === 1)).toBe(true);
  });
});

describe('the breakwater at Stillwater', () => {
  it('no boat before the beacon burns; then Rook comes in, the hero gets the vest and brings him home', () => {
    const s = world(['strike', 'flame']);
    const g = s.g;
    g.setFlag('restored.d01');
    const bowl = map.entities.find((e) => e.id === 'beacon_stillwater')!;
    s.place(bowl.x, bowl.y + 1); // (the mooring post stands one further down)
    s.step(30);
    const boat = g.actor('rook_boat')!;
    expect(boat.off).toBe(true);
    g.setFlag('beacon_stillwater');
    s.step(2);
    expect(g.script.active).toBe(true);
    expect(boat.off).toBe(false);
    // It starts outside the picture and drifts in along open water, ending where it lies for the rescue.
    expect(boat.x + boat.w).toBeLessThan((bowl.x - 5) * TILE);
    expect(readScene(s).join(' ')).toMatch(/mooom.*can you swim.*put this on.*cork vest.*tied that boat up myself/s);
    expect([Math.round(boat.x - boat.homeX), Math.round(boat.y - boat.homeY)].every((d) => Math.abs(d) <= 6)).toBe(true);
    expect(g.canSwim).toBe(true);
    // The scene leaves everybody on their feet and does not play twice.
    expect(tileOf(g)).toEqual([bowl.x, bowl.y + 1]);
    s.step(60);
    expect(g.script.active).toBe(false);
  });

  it('skipping the scene gives the same end', () => {
    const s = world(['strike', 'flame']);
    const g = s.g;
    g.setFlag('restored.d01');
    const bowl = map.entities.find((e) => e.id === 'beacon_stillwater')!;
    s.place(bowl.x, bowl.y + 2);
    g.setFlag('beacon_stillwater');
    s.step(4);
    s.press('pause');
    s.press('pause');
    s.step(20);
    // All that is left of it is the card of what he was given.
    expect(g.script.dialog?.item).toBe('item:cork_vest');
    s.skipText();
    expect(g.script.active).toBe(false);
    expect(g.canSwim).toBe(true);
    const boat = g.actor('rook_boat')!;
    expect(Math.hypot(boat.x - boat.homeX, boat.y - boat.homeY)).toBeLessThan(6);
  });
});

describe('overworld: the flood fill and the engine agree', () => {
  it.each([['nothing', []], ['strike', ['strike']], ['flame', ['strike', 'flame']], ['the vest', ['strike', 'flame', 'vest']], ['the second pair', [...BASE, 'telekinesis', 'gale']]] as const)('every step with %s fits the hero', (_, tools) => {
    const s = world(tools);
    const kit = new Set<string>(tools);
    const seen = flood(tools);
    const way = moves(map, kit);
    const box = (x: number, y: number): boolean => s.g.blocked(x * TILE + (TILE - PLAYER.hitboxW) / 2, y * TILE + TILE - PLAYER.hitboxH, PLAYER.hitboxW, PLAYER.hitboxH, 'player');
    // A shut gate on the border of a screen stands in the picture on both sides: its other half takes the tiles in front of it.
    const halves = new Set<number>();
    for (const a of s.g.actors) if (a.twin && a.solid && !a.remove) for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) halves.add((y / TILE) * W + x / TILE);
    const bad: string[] = [];
    seen.forEach((v, i) => {
      if (halves.has(i)) return;
      if (!v || map.collision[i] === TERRAIN.current) return;
      const [x, y] = [i % W, Math.floor(i / W)];
      way.from(i, (j) => {
        const [nx, ny] = [j % W, Math.floor(j / W)];
        if (halves.has(j) || j < i || Math.abs(nx - x) + Math.abs(ny - y) !== 1 || map.collision[j] === TERRAIN.current) return;
        for (let k = 0; k <= 4; k++) if (box(x + ((nx - x) * k) / 4, y + ((ny - y) * k) / 4)) return void bad.push(`${place(i)} to ${place(j)}`);
      });
    });
    expect(bad).toEqual([]);
  });

  it('every border can be walked both ways: the picture slides once and he stands on the other side', () => {
    const tools = [...BASE, 'telekinesis', 'gale', 'lightning'];
    const s = world(tools);
    const seen = flood(tools);
    const bad: string[] = [];
    const doors = new Set(map.entities.filter((e) => e.type === 'transition').map((e) => e.y * W + e.x));
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      seen.forEach((v, i) => {
        const [x, y] = [i % W, Math.floor(i / W)];
        const [nx, ny] = [x + dx, y + dy];
        const j = ny * W + nx;
        const dry = (n: number): boolean => seen[n] === 1 && ![TERRAIN.current, TERRAIN.pit].includes(map.collision[n]! as never) && !doors.has(n);
        if (!v || nx < 0 || ny < 0 || nx >= W || ny >= map.height || scr(nx, ny) === scr(x, y) || !dry(i) || !dry(j)) return;
        s.place(x, y);
        s.step(1);
        while (s.g.slide) s.step(1);
        s.place(x, y);
        s.g.p.kx = s.g.p.ky = 0;
        for (let n = 0; n < 40 && s.g.room?.id === scr(x, y); n++) {
          s.step(1, { x: dx, y: dy });
          if (s.g.script.active) s.skipText();
        }
        for (let n = 0; n < 60 && s.g.slide; n++) s.step(1);
        s.step(2);
        const [ax, ay] = tileOf(s.g);
        const line = dx === 0 ? ax === nx : ay === ny;
        if (s.g.room?.id !== scr(nx, ny) || !line || s.g.p.fallT > 0) bad.push(`${place(i)} to ${place(j)}: ends at ${place(ay * W + ax)}`);
        s.skipText();
      });
    }
    expect(bad).toEqual([]);
  });

  it('every ledge lets him down onto ground he can leave', () => {
    const s = world([...BASE, ...PAIRS]);
    const tile = (x: number, y: number): string => map.palette[map.layers.objects[y * W + x]! - 1] ?? '';
    const from: Record<string, readonly [number, number]> = { ledge_s: [0, 1], ledge_w: [-1, 0], ledge_e: [1, 0] };
    const seen = flood([...BASE, ...PAIRS]);
    let hops = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < W; x++) {
        const d = from[tile(x, y)];
        if (!d || !seen[(y - d[1]) * W + x - d[0]] || from[tile(x - d[0], y - d[1])]) continue;
        let [lx, ly] = [x, y];
        while (tile(lx, ly) === tile(x, y)) {
          lx += d[0];
          ly += d[1];
        }
        if (!seen[ly * W + lx]) continue; // a stone or a wall below: a step to look at
        s.place(x - d[0], y - d[1]);
        s.step(2);
        while (s.g.slide) s.step(1);
        s.skipText(); // something lay there
        s.place(x - d[0], y - d[1]);
        for (let n = 0; n < 60 && !s.g.p.hop; n++) s.step(1, { x: d[0], y: d[1] });
        for (let n = 0; n < 60 && (s.g.p.hop || s.g.slide); n++) s.step(1);
        expect(tileOf(s.g), `${tile(x, y)} at ${place(y * W + x)}`).toEqual([lx, ly]);
        hops++;
        s.skipText();
      }
    }
    expect(hops).toBeGreaterThan(20);
  });
});

