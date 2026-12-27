// The sickness out of the open gateways is a picture: worked out from the map
// and the flags alone, never over anything that matters, gone with its
// gateway, and the game plays on exactly as if it were not there.
import { beforeAll, describe, expect, it } from 'vitest';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import type { Action } from '../src/core/input';
import type { Game } from '../src/game/game';
import { infected, openGates, rot } from '../src/platform/rot';
import { DUNGEONS, SCRIPTS } from '../src/game/data';
import { doorsAway, LIE, survey } from '../src/platform/rot/land';
import { growNet, whole, type Net } from '../src/platform/rot/net';
import { EYE_H, EYE_W, nestsOf, POD_H, POD_W } from '../src/platform/rot/nests';
import { paintBeat, paintSheet, span, wither, type Sheet } from '../src/platform/rot/paint';
import { SH, SN, SW } from '../src/platform/rot/tone';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps(), world = maps.get('overworld')!;
const ALL = 0b111111110;
const dungeons = [...maps.values()].filter((m) => m.kind === 'dungeon' && /^d0[1-8]$/.test(String(m.properties.dungeon ?? '')));
const nets = new Map<string, Net>();
const busyOf = (m: GameMap): { x: number; y: number }[] => {
  const g = sim(maps, m.id, m.entities.find((e) => e.type === 'spawn')!.id).g;
  return [...g.wires, ...g.chains, ...g.lines].flatMap((w) => w.cells);
};
const netOf = (m: GameMap): Net => {
  let n = nets.get(m.id);
  if (!n) nets.set(m.id, (n = whole(growNet(survey(m, busyOf(m), m === world ? [m] : dungeons.filter((o) => o.properties.dungeon === m.properties.dungeon))))));
  return n;
};
const sheets = new Map<string, Sheet>();
const sheetOf = (m: GameMap, x: number, y: number): Sheet => {
  const k = `${m.id} ${x} ${y}`;
  let s = sheets.get(k);
  if (!s) sheets.set(k, (s = whole(paintSheet(netOf(m), ALL, x, y))));
  return s;
};
const screens = (m: GameMap): [number, number][] => { const o: [number, number][] = []; for (let y = 0; y + 9 <= m.height; y += 9) for (let x = 0; x + 10 <= m.width; x += 10) o.push([x * 16, y * 16]); return o; };
const count = (a: Uint32Array | null): number => (a ? a.reduce((n, v) => n + (v ? 1 : 0), 0) : 0);
const screen = (id: string): [number, number] => [(id.charCodeAt(0) - 65) * SW, (Number(id.slice(1)) - 1) * SH];
const roots = (s: Sheet): number => s.beat.reduce((n, b) => n + b.length / 4, 0);

beforeAll(() => { for (const m of [world, ...dungeons]) netOf(m); }, 120000);

describe('where the sickness grows', () => {
  it('is the same every time', () => {
    for (const [m, x, y] of [[world, ...screen('E4')], [maps.get('d01_f1')!, 320, 288], [maps.get('d08_f3')!, 480, 288]] as const) {
      const a = sheetOf(m, x, y), n = whole(growNet(survey(m, busyOf(m), m === world ? [m] : dungeons.filter((o) => o.properties.dungeon === m.properties.dungeon)))), b = whole(paintSheet(n, ALL, x, y));
      expect(Buffer.from(b.floor.buffer).equals(Buffer.from(a.floor.buffer))).toBe(true);
      expect(Buffer.from(b.high!.buffer).equals(Buffer.from(a.high!.buffer))).toBe(true);
      expect(nestsOf(n, ALL, x, y)).toEqual(nestsOf(netOf(m), ALL, x, y));
    }
  }, 60000);

  it('reaches every room of every dungeon, and is thicker where the gateway is', () => {
    for (const m of dungeons) {
      const steps = doorsAway(dungeons.filter((o) => o.properties.dungeon === m.properties.dungeon));
      for (const r of m.entities.filter((e) => e.type === 'room')) {
        let n = 0;
        for (let y = r.y; y < r.y + r.h; y += 9) for (let x = r.x; x < r.x + r.w; x += 10) n += roots(sheetOf(m, x * 16, y * 16));
        expect(n, `${m.id}/${r.id}`).toBeGreaterThan(60);
        expect(steps.has(`${m.id}/${r.id}`), r.id).toBe(true);
      }
    }
    for (let d = 1; d <= 8; d++) {
      const kin = dungeons.filter((o) => o.properties.dungeon === `d0${d}`), steps = doorsAway(kin), rooms: [number, number][] = [];
      for (const m of kin) m.entities.filter((e) => e.type === 'room').forEach((r, k) => rooms.push([steps.get(`${m.id}/${r.id}`)!, netOf(m).land.ill[k]!]));
      rooms.sort((a, b) => a[0] - b[0]);
      expect(rooms[0]).toEqual([0, 1]);
      for (let i = 1; i < rooms.length; i++) expect(rooms[i]![1]).toBeLessThanOrEqual(rooms[i - 1]![1]);
      expect(rooms.at(-1)![1]).toBeLessThan(0.45);
    }
  }, 180000);

  it('gathers in the room of the gateway: nowhere in its dungeon do more roots lie on what floor is free', () => {
    for (let d = 1; d <= 8; d++) {
      const all: [number, number][] = [];
      for (const m of dungeons.filter((o) => o.properties.dungeon === `d0${d}`)) m.entities.filter((e) => e.type === 'room').forEach((r, k) => {
        const { land } = netOf(m);
        let n = 0, free = 0;
        for (let y = r.y; y < r.y + r.h; y += 9) for (let x = r.x; x < r.x + r.w; x += 10) n += roots(sheetOf(m, x * 16, y * 16));
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (land.lie[y * m.width + x]! < LIE.wet) free++;
        all.push([land.ill[k]!, n / free]);
      });
      const heart = all.find((a) => a[0] === 1)![1], most = Math.max(...all.map((a) => a[1]));
      expect(heart, `d0${d}`).toBeGreaterThan(most * 0.92);
    }
  }, 180000);

  it('runs to a point wherever something cuts it off, and is not chopped', () => {
    let cuts = 0;
    for (const m of dungeons) {
      const net = netOf(m), { land, lim, flow, next, w, px, py } = net, stairs = new Set(m.entities.filter((e) => e.type === 'transition').map((e) => e.y * m.width + e.x));
      for (let k = 0; k < flow.length; k++) {
        const q = next[k]!, c = ((k / w) >> 1) * m.width + ((k % w) >> 1), to = q < 0 ? -1 : (py[q]! >> 4) * m.width + (px[q]! >> 4);
        if (!(flow[k]! > 0) || q < 0 || land.lie[c]! > LIE.wet || !(land.lie[to] === LIE.skip || stairs.has(to))) continue;
        cuts++;
        expect(lim[k]!, `${m.id} ${c % m.width},${(c / m.width) | 0}`).toBeLessThan(0.6);
      }
    }
    expect(cuts).toBeGreaterThan(40);
  });

  it('keeps the water clear that a guardian rises from', () => {
    const m = maps.get('d02_f1')!, { land } = netOf(m);
    let wet = 0;
    for (let i = 0; i < land.lie.length; i++) {
      if (land.lie[i] !== LIE.wet || land.room[i]! < 0 || land.ill[land.room[i]!] !== 1) continue;
      const x = i % m.width, y = (i / m.width) | 0, x0 = Math.floor(x / 10) * 10, y0 = Math.floor(y / 9) * 9, s = sheetOf(m, x0 * 16, y0 * 16);
      wet++;
      for (let k = 0; k < 256; k++) expect(s.floor[((y - y0) * 16 + (k >> 4)) * SW + (x - x0) * 16 + (k & 15)]).toBe(0);
    }
    expect(wet).toBeGreaterThan(20);
  }, 60000);

  it('spreads over several screens from every front door and thins on the way', () => {
    const net = netOf(world), sick = (sx: number, sy: number, who: number): number => { let a = 0; for (let y = sy * 9; y < sy * 9 + 9; y++) for (let x = sx * 10; x < sx * 10 + 10; x++) if (net.whose[y * world.width + x] === who) a += net.ill[y * world.width + x]!; return a / 90; };
    for (let d = 1; d <= 8; d++) {
      const e = world.entities.find((o) => o.id === `to_d0${d}`)!, X = Math.floor(e.x / 10), Y = Math.floor(e.y / 9), rings: number[][] = [];
      let touched = 0;
      for (let y = 0; y < world.height / 9; y++) for (let x = 0; x < world.width / 10; x++) { const s = sick(x, y, d); (rings[Math.max(Math.abs(x - X), Math.abs(y - Y))] ??= []).push(s); if (s > 0.03) touched++; }
      const mean = rings.map((r) => r.reduce((a, b) => a + b, 0) / r.length);
      expect(touched, `d0${d}`).toBeGreaterThanOrEqual(5);
      expect(touched, `d0${d}`).toBeLessThanOrEqual(45);
      expect(mean[0]!, `d0${d}`).toBeGreaterThan(0.6);
      expect(mean[1]!, `d0${d}`).toBeLessThan(mean[0]!);
      expect(mean[2]!, `d0${d}`).toBeLessThan(mean[1]!);
      expect(mean[7] ?? 0, `d0${d}`).toBeLessThan(0.02);
    }
  });

  it('leaves the first village alone, and stays out of the middle of the others', () => {
    const towns = String(world.properties.townScreens), start = world.entities.find((e) => e.id === 'start')!, cols = world.width / 10;
    const first = towns[Math.floor(start.y / 9) * cols + Math.floor(start.x / 10)]!;
    expect(first).toMatch(/[a-z]/);
    // Nor does it touch the shore of the first morning and the last evening.
    const fish = world.entities.find((e) => e.id === 'intro_fish')!, shore = sheetOf(world, Math.floor(fish.x / 10) * SW, Math.floor(fish.y / 9) * SH);
    expect(count(shore.floor) + count(shore.high) + count(shore.crown)).toBe(0);
    // Nor the bridge between the two, the first thing he sees out of doors.
    expect(towns[Math.floor(fish.y / 9) * cols + Math.floor(fish.x / 10) - 2]).toBe(first);
    const way = sheetOf(world, (Math.floor(fish.x / 10) - 1) * SW, Math.floor(fish.y / 9) * SH);
    expect(count(way.floor) + count(way.high) + count(way.crown)).toBe(0);
    for (const [x, y] of screens(world)) {
      const t = towns[(y / SH) * cols + x / SW]!;
      if (t === '.') continue;
      const s = sheetOf(world, x, y);
      if (t === first) { expect(count(s.floor) + count(s.high) + count(s.crown), `${x / SW},${y / SH}`).toBe(0); continue; }
      let inside = 0;
      for (const l of [s.floor, s.high, s.crown]) if (l) for (let k = 0; k < SN; k++) if (l[k] && k % SW >= 16 && k % SW < 144 && k >= 16 * SW && k < 128 * SW) inside++;
      expect(inside, `${x / SW},${y / SH}`).toBe(0);
    }
  }, 120000);
});

describe('the last chapter', () => {
  it('has a look of its own: nothing of this in the Veil', () => {
    for (const id of ['veil', 'veil_citadel']) expect(infected(maps.get(id)!), id).toBe(false);
    for (const id of ['overworld', 'd08_f3']) expect(infected(maps.get(id)!), id).toBe(true);
  });
});

describe('what it must not touch', () => {
  // Everything that is used, read, pushed, lit, taken or broken, and every floor that does something.
  const FREE = new Set(['room', 'spawn', 'poi', 'trigger', 'enemy', 'critter', 'lesson', 'boss']);
  it('lays not one pixel on a thing or a floor that matters, on any map', () => {
    for (const m of [world, ...dungeons]) {
      const bad = new Uint8Array(m.width * m.height);
      for (const e of m.entities) if (!FREE.has(e.type) && !/^to_d0\d$/.test(e.id)) for (let y = Math.max(0, e.y); y < Math.min(m.height, e.y + e.h); y++) for (let x = Math.max(0, e.x); x < Math.min(m.width, e.x + e.w); x++) bad[y * m.width + x] = 1;
      for (const c of busyOf(m)) bad[c.y * m.width + c.x] = 1;
      for (let i = 0; i < bad.length; i++) if (([TERRAIN.pit, TERRAIN.lava, TERRAIN.poison, TERRAIN.current, TERRAIN.ice] as number[]).includes(m.collision[i]!)) bad[i] = 1;
      const wrong: string[] = [];
      for (const [x0, y0] of screens(m)) {
        const s = sheetOf(m, x0, y0);
        for (const [n, l] of [['floor', s.floor], ['high', s.high]] as const) if (l) for (let cy = 0; cy < 9; cy++) for (let cx = 0; cx < 10; cx++) {
          const c = (y0 / 16 + cy) * m.width + x0 / 16 + cx;
          if (!bad[c]) continue;
          for (let k = 0; k < 256; k++) if (l[(cy * 16 + (k >> 4)) * SW + cx * 16 + (k & 15)]) { wrong.push(`${m.id} ${n} ${x0 / 16 + cx},${y0 / 16 + cy}`); break; }
        }
        // (nor its haze)
        if (s.air) for (let k = 0; k < SN; k++) if (s.air[k] && bad[(y0 / 16 + (k / SW >> 4)) * m.width + x0 / 16 + ((k % SW) >> 4)]) { wrong.push(`${m.id} haze ${x0 / 16 + ((k % SW) >> 4)},${y0 / 16 + (k / SW >> 4)}`); break; }
        for (const b of s.beat) for (let q = 0; q < b.length; q += 4) if (bad[(y0 / 16 + (b[q + 1]! >> 4)) * m.width + x0 / 16 + (b[q]! >> 4)]) wrong.push(`${m.id} beat`);
        // Pods and eyes are taller than a cell: their whole picture stays clear.
        for (const o of nestsOf(netOf(m), ALL, x0, y0)) {
          const [l, t, w, h] = o.eye ? [o.x - EYE_W / 2, o.y - EYE_H / 2, EYE_W, EYE_H] : [o.x - POD_W / 2, o.y - POD_H + 2, POD_W, POD_H];
          for (let y = Math.max(0, t >> 4); y <= Math.min(m.height - 1, (t + h - 1) >> 4); y++) for (let x = Math.max(0, l >> 4); x <= Math.min(m.width - 1, (l + w - 1) >> 4); x++) if (bad[y * m.width + x]) wrong.push(`${m.id} nest ${x},${y}`);
          expect(m.collision[(Math.min(o.y, m.height * 16 - 1) >> 4) * m.width + (o.x >> 4)], 'sits on a wall').toBe(TERRAIN.solid);
        }
      }
      expect(wrong.slice(0, 12), m.id).toEqual([]);
    }
  }, 240000);
});

describe('purple fog and purple haze', () => {
  it('no haze of it on a screen where fog lies that a gust blows away', () => {
    const fog = world.entities.filter((e) => e.type === 'obstacle' && e.props.kind === 'fog');
    expect(fog.length).toBeGreaterThan(3);
    for (const e of fog) expect(sheetOf(world, Math.floor(e.x / 10) * SW, Math.floor(e.y / 9) * SH).air, e.id).toBeNull();
    expect(sheetOf(world, ...screen('M4')).air).not.toBeNull();
  }, 60000);
});

describe('the front of a dungeon', () => {
  it('is gripped, but its door stays open', () => {
    for (let d = 1; d <= 8; d++) {
      const e = world.entities.find((o) => o.id === `to_d0${d}`)!, x0 = Math.floor(e.x / 10) * SW, y0 = Math.floor(e.y / 9) * SH, s = sheetOf(world, x0, y0);
      expect(count(s.high), `d0${d}`).toBeGreaterThan(300);
      for (const l of [s.floor, s.high]) if (l) for (let y = 0; y < 16; y++) for (let x = 4; x < 12; x++) expect(l[(e.y * 16 - y0 + y) * SW + e.x * 16 - x0 + x], `d0${d} ${x},${y}`).toBe(0);
    }
  }, 60000);
});

describe('when a gateway is shut', () => {
  it('nothing of it is left, and the others stay', () => {
    const shut = (...d: number[]): number => openGates(new Set(d.map((n) => `restored.d0${n}`)));
    expect(shut()).toBe(ALL);
    expect(shut(1, 2, 3, 4, 5, 6, 7, 8)).toBe(0);
    const m = maps.get('d01_f1')!;
    for (const [map, x, y] of [[world, ...screen('E4')], [m, 320, 288]] as const) {
      const s = whole(paintSheet(netOf(map), shut(1), x, y));
      expect(count(s.floor) + count(s.high) + count(s.crown) + s.arms).toBe(0);
      expect(nestsOf(netOf(map), shut(1), x, y)).toEqual([]);
    }
    expect(count(whole(paintSheet(netOf(world), shut(1), ...screen('J8'))).floor)).toBeGreaterThan(500);
  }, 60000);
  it('dies from the door outward until not a pixel is left', () => {
    const [x, y] = screen('E4'), s = sheetOf(world, x, y), out = new Uint32Array(SN), [a, b] = span(s, 0b10);
    let last = count(s.floor);
    for (let i = 0; i <= 10; i++) { wither(s.floor, s, 0b10, a + ((b - a) * i) / 10, x, y, out); const n = count(out); expect(n).toBeLessThanOrEqual(last); last = n; }
    expect(last).toBe(0);
    // Half way the ground by the door is free and the far edge is not.
    wither(s.floor, s, 0b10, (a + b) / 2, x, y, out);
    let near = 0, far = 0, nearAll = 0, farAll = 0;
    for (let k = 0; k < SN; k++) if (s.floor[k]) { const w = s.when[k]!; if (w < a + (b - a) * 0.2) { nearAll++; if (out[k]) near++; } else if (w > a + (b - a) * 0.7) { farAll++; if (out[k]) far++; } }
    expect(near / Math.max(1, nearAll)).toBeLessThan(0.2);
    expect(farAll === 0 ? 1 : far / farAll).toBeGreaterThan(0.8);
  }, 60000);
  it('the beat never flickers: it moves on, and is dim where flashes are turned down', () => {
    const s = sheetOf(world, ...screen('E4')), was: number[] = [], a = new Uint32Array(SN), b = new Uint32Array(SN);
    let before = 0;
    for (let at = 0; at < 128; at += 2) { paintBeat(s, at, [a, b], was, false); const n = count(a) + count(b); expect(n).toBeLessThan(2600); if (at > 0) expect(Math.abs(n - before)).toBeLessThan(700); before = n; }
  }, 60000);
});

// A page of its own for the canvases: every call is taken and nothing is drawn.
const ctx = (): unknown => new Proxy({ canvas: null as unknown }, { get: (_, k) => (k === 'createImageData' || k === 'getImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop: () => 0 })), set: () => true });
const paper = <T>(work: () => T): T => {
  const page = globalThis as { document?: unknown }, had = page.document;
  page.document = { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
  try { return work(); } finally { if (had === undefined) delete page.document; else page.document = had; }
};

describe('how the land is seen to heal', () => {
  interface Shown { mask: number; dead: number; from: number; long: number; buds: unknown[] }
  const inner = rot as unknown as { panels: Map<string, Shown>; owed: number; healed: Map<string, number>; clear(): void };
  const page = ctx() as CanvasRenderingContext2D;
  const draw = (g: Game): void => { const { x, y } = g.cam; rot.tend(g); rot.ground(page, g, x, y); rot.walls(page, g, x, y); rot.haze(page, g, x, y); rot.crowns(page, g, x, y); rot.air(page, g, x, y); };
  /** Stand in the open on a screen of the world. */
  const stand = (s: Sim, sx: number, sy: number): void => {
    for (let i = 0; i < 90; i++) { const x = sx * 10 + 1 + (i % 8), y = sy * 9 + 1 + (i >> 3) % 7; if (s.g.terrain(x, y) === TERRAIN.floor) { s.place(x, y); break; } }
    s.g.room = s.g.rooms.find((q) => s.g.p.x >= q.x && s.g.p.x < q.x + q.w && s.g.p.y >= q.y && s.g.p.y < q.y + q.h) ?? null;
    s.g.fade = null; s.g.slide = null; s.g.snapCamera();
  };
  /** Draw until the screen is there. */
  const ready = (s: Sim, sx: number, sy: number): Shown => { const key = `overworld:${sx * SW},${sy * SH}`; draw(s.g); for (let i = 0; i < 4000 && !inner.panels.has(key); i++) draw(s.g); const p = inner.panels.get(key); expect(p, key).toBeDefined(); return p!; };
  const pass = (s: Sim, seconds: number): void => { for (let i = 0; i < seconds * 30; i++) { s.g.time += 1 / 30; draw(s.g); } };
  /** Shut the gateway of a dungeon from its last room, and come out. */
  const shut = (s: Sim, d: number): void => {
    const m = dungeons.find((o) => o.properties.dungeon === `d0${d}` && o.entities.some((e) => e.type === 'relic'))!;
    s.g.enterMap(m.id, m.entities.find((e) => e.type === 'spawn')!.id); draw(s.g);
    s.g.setFlag(`restored.d0${d}`); draw(s.g);
    // (He comes out of the dark, as in play: nothing dies before the picture is there.)
    s.g.enterMap('overworld', `from_d0${d}`); s.g.fade = { t: 0, out: false, then: null }; draw(s.g);
  };

  it('is never seen to come: the game waits until a screen is painted, and it stands there whole', () => paper(() => {
    const s = sim(maps, 'overworld', 'from_d01');
    draw(s.g);
    inner.clear();
    for (const [sx, sy] of [[4, 3], [5, 3], [5, 2]] as const) {
      stand(s, sx, sy);
      // (Sliding from the screen next door: what he will see is asked for before it comes into view.)
      if (sx === 5) { const to = s.g.camTarget(); s.g.slide = { fx: to.x - (sy === 3 ? SW : 0), fy: to.y + (sy === 2 ? SH : 0), t: 0 }; s.g.cam.x = s.g.slide.fx; s.g.cam.y = s.g.slide.fy; }
      const key = `overworld:${sx * SW},${sy * SH}`, was = inner.panels.has(key);
      expect(rot.holds(s.g), key).toBe(!was);
      for (let i = 0; i < 4000 && rot.holds(s.g); i++) draw(s.g);
      expect(rot.holds(s.g) || rot.blind).toBe(false);
      expect((inner.panels.get(key) as unknown as { born: number }).born, key).toBe(-99);
    }
  }), 60000);

  it('from each gateway in its turn, also where two of them share a screen', () => paper(() => {
    const s = sim(maps, 'overworld', 'from_d01');
    draw(s.g);
    shut(s, 1);
    stand(s, 5, 1);
    expect(ready(s, 5, 1).mask & 0b10010).toBe(0b10010);
    pass(s, 0.5);
    expect(inner.panels.get(`overworld:${5 * SW},${SH}`)!.dead).toBe(0b10);
    pass(s, 5);
    expect(inner.panels.get(`overworld:${5 * SW},${SH}`)!.mask & 0b10010).toBe(0b10000);
    // The next one: its growth is still there when he comes back, and dies then.
    shut(s, 4);
    inner.clear();
    stand(s, 5, 1);
    expect(ready(s, 5, 1).mask & 0b10010).toBe(0b10000);
    pass(s, 0.5);
    expect(inner.panels.get(`overworld:${5 * SW},${SH}`)!.dead).toBe(0b10000);
    pass(s, 5);
    expect((inner.panels.get(`overworld:${5 * SW},${SH}`)?.mask ?? 0) & 0b10010).toBe(0);
  }), 60000);

  it('another save in the same page is another land, both ways', () => paper(() => {
    const s = sim(maps, 'overworld', 'from_d01');
    const seen = (yes: boolean): unknown => { const d = s.g.snapshot(); d.map = 'overworld'; d.spawn = 'from_d01'; d.flags = [...d.flags.filter((f) => f !== 'seen.after_d01'), 'restored.d01', ...(yes ? ['seen.after_d01'] : [])]; return d; };
    const still = seen(false), past = seen(true);
    expect(s.g.loadGame(still)).toBe(true); draw(s.g);
    expect(inner.owed).toBe(0b10);
    expect(s.g.loadGame(past)).toBe(true); draw(s.g);
    expect(inner.owed).toBe(0);
    expect([...inner.panels.values()].some((p) => p.mask & 0b10)).toBe(false);
    expect(s.g.loadGame(still)).toBe(true); draw(s.g);
    expect(inner.owed).toBe(0b10);
    // In the dungeon itself: shut long ago in the save that is loaded, so nothing dies there now.
    const t = sim(maps, 'd01_f1', maps.get('d01_f1')!.entities.find((e) => e.type === 'spawn')!.id), d = t.g.snapshot();
    draw(t.g);
    d.flags = [...d.flags, 'restored.d01', 'seen.after_d01'];
    expect(t.g.loadGame(d)).toBe(true); draw(t.g);
    expect([inner.owed, inner.panels.size]).toEqual([0, 0]);
  }), 60000);

  it('only after the painted story of it, never under it', () => paper(() => {
    // (The first two gateways have one: story.json.)
    const told = DUNGEONS.filter((d) => JSON.stringify(SCRIPTS[`after_${d.id}`] ?? []).includes('healed_')).map((d) => d.id);
    expect(told).toContain('d01');
    const s = sim(maps, 'overworld', 'from_d01'), key = `overworld:${4 * SW},${3 * SH}`;
    s.g.setFlag('opening_done');
    draw(s.g);
    shut(s, 1);
    s.g.cinema.live = true; s.g.fade = null; s.g.slide = null;
    s.g.script.start(s.g, SCRIPTS.after_d01!);
    ready(s, 4, 3);
    let filmed = false, after = 0, begun = -1;
    for (let i = 0; i < 900 && begun < 0; i++) {
      s.step(1); draw(s.g);
      const p = inner.panels.get(key)!, film = s.g.cinema.id === 'healed_d01';
      if (film) filmed = true;
      if (!filmed || film) expect(p.dead, `frame ${i}`).toBe(0);
      if (filmed && !film) { after++; if (p.dead) begun = p.from; }
    }
    expect(filmed).toBe(true);
    // It begins at once then, from the door, with the circle open and before anybody speaks.
    expect(after).toBeLessThan(20);
    expect(begun).toBeGreaterThan(s.g.time - 0.05);
    expect(s.g.cinema.stage.iris).toBe(1);
    expect(s.g.script.dialog).toBeNull();
  }), 60000);

  it('a sick tree that is struck stays sick, and drops sick leaves', () => paper(() => {
    const s = sim(maps, 'overworld', 'from_d01');
    ready(s, 4, 3);
    let sick = 0;
    for (let y = 27; y < 36; y++) for (let x = 40; x < 50; x++) if (rot.ails(s.g, x, y)) sick++;
    expect(sick).toBeGreaterThan(30);
    shut(s, 1);
    pass(s, 6);
    for (let y = 27; y < 36; y++) for (let x = 40; x < 50; x++) expect(rot.ails(s.g, x, y)).toBe(false);
  }), 60000);
});

describe('the game does not know of it', () => {
  const state = (g: Game): string => JSON.stringify([g.save, [...g.flags].sort(), g.mode, g.time, g.p, g.cam, g.rand(), g.map.collision.reduce((a, v, i) => (a * 31 + v * (i + 1)) % 1000003, 7), g.actors.map((a) => [a.type, a.x, a.y, a.hp, a.state, a.dead, a.off, a.frame]), g.shots.map((s) => [s.kind, s.x, s.y])]);
  const play = (s: Sim, frames: number, drawn: boolean): string => {
    const page = ctx() as CanvasRenderingContext2D, move = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    let seed = 11, m = move[0]!, held: Action[] = [];
    for (let i = 0; i < frames; i++) {
      if (i % 9 === 0) { seed = (seed * 16807) % 2147483647; m = move[seed % 5]!; held = (seed >> 4) % 3 === 0 ? (['melee', 'spell', 'ranged'] as const).slice((seed >> 6) % 3, ((seed >> 6) % 3) + 1) : []; }
      s.g.save.hp = 6;
      if (i === frames - 200) s.g.setFlag('restored.d01');
      s.step(1, m, held);
      if (drawn) { const { x, y } = s.g.cam; rot.tend(s.g); rot.ground(page, s.g, x, y); rot.walls(page, s.g, x, y); rot.haze(page, s.g, x, y); rot.crowns(page, s.g, x, y); rot.air(page, s.g, x, y); }
    }
    return state(s.g);
  };
  it('plays the same drawn and not drawn, in the woods and in the first dungeon', () => {
    paper(() => {
      for (const [id, spawn] of [['overworld', 'from_d01'], ['d01_f1', maps.get('d01_f1')!.entities.find((e) => e.type === 'spawn')!.id]] as const) {
        expect(play(sim(maps, id, spawn), 900, true), id).toBe(play(sim(maps, id, spawn), 900, false));
        expect(rot.cost.net, 'it was at work').toBeGreaterThan(0);
        expect(rot.cost.paint, 'it was at work').toBeGreaterThan(0);
      }
    });
  }, 120000);
});
