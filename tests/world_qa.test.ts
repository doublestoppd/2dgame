// Play QA of the overworld: a path-walker drives the REAL movement input from
// the start to every Willowbrook door, the fishing spot, the first towns and
// the first two dungeons; waystones are woken and used through their menu;
// wildlife, signposts and the rift corruption are checked on the shipped map.
// Run `npm run build:maps` first.

import { openGates } from '../src/platform/rot';
import { survey } from '../src/platform/rot/land';
import { growNet, whole } from '../src/platform/rot/net';
import { paintSheet } from '../src/platform/rot/paint';
import { describe, expect, it } from 'vitest';
import { CAVE_IDS, DUNGEON_SITES, SETTLEMENTS, WAYSTONES } from '../content-src/lib/places';
import { CAVE_NAMES } from '../content-src/maps/caves';
import { ATLAS } from '../content-src/world/compose';
import { PLAYER, TILE } from '../src/core/config';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { screenId, townAt } from '../src/core/world';
import { FISH } from '../src/game/data';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const world = maps.get('overworld') as GameMap;
const W = world.width;
const ent = (id: string, map: GameMap = world): MapEntity => {
  const e = map.entities.find((q) => q.id === id);
  if (!e) throw new Error(`${map.id} has no entity "${id}"`);
  return e;
};
const cellOf = (s: Sim): [number, number] => [Math.floor((s.g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((s.g.p.y + PLAYER.hitboxH / 2) / TILE)];
const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** When set, the walker keeps its feet dry: no swimming, bridges and shallows only. */
let dryFeet = false;

/** Cheapest walk over the map as it is right now (solid actors and other doors are avoided). */
function plan(s: Sim, gx: number, gy: number): number[] | null {
  const g = s.g;
  const m = g.map;
  const n = m.width * m.height;
  const block = new Uint8Array(n);
  for (const a of g.actors) {
    if (!a.solid || a.off || a.dead) continue;
    // Whoever is out for a stroll lets the hero by once he leans on him, so he is only dear, not a wall.
    const stroller = a.type === 'npc' && a.props.wander === true ? 2 : 1;
    for (let y = Math.floor(a.y / TILE); y <= Math.floor((a.y + a.h - 1) / TILE); y++) for (let x = Math.floor(a.x / TILE); x <= Math.floor((a.x + a.w - 1) / TILE); x++) if (x >= 0 && y >= 0 && x < m.width && y < m.height) block[y * m.width + x] ||= stroller;
  }
  for (const e of m.entities) if (e.type === 'transition') block[e.y * m.width + e.x] = 1;
  const goal = gy * m.width + gx;
  block[goal] = 0;
  const cost = (i: number): number => {
    if (block[i] === 1) return Infinity;
    if (block[i] === 2) return 20;
    const k = g.terrain(i % m.width, Math.floor(i / m.width));
    return k === 0 ? 1 : k === 3 ? 1.2 : k === 2 ? (dryFeet ? Infinity : 1.7) : k === 8 ? 4 : Infinity;
  };
  const [sx, sy] = cellOf(s);
  const start = sy * m.width + sx;
  const dist = new Float32Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  // Dijkstra with a bucket queue (costs are small multiples of 0.1).
  const buckets: number[][] = [];
  const push = (i: number, d: number): void => {
    (buckets[Math.round(d * 10)] ??= []).push(i);
  };
  dist[start] = 0;
  push(start, 0);
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    if (!list) continue;
    for (let q = 0; q < list.length; q++) {
      const i = list[q]!;
      if (Math.round(dist[i]! * 10) !== b) continue;
      if (i === goal) {
        const path: number[] = [];
        for (let c = goal; c >= 0; c = prev[c]!) path.push(c);
        return path.reverse();
      }
      const x = i % m.width;
      for (const j of [x + 1 < m.width ? i + 1 : -1, x > 0 ? i - 1 : -1, i + m.width, i - m.width]) {
        if (j < 0 || j >= n) continue;
        const d = dist[i]! + cost(j);
        if (d < dist[j]!) {
          dist[j] = d;
          prev[j] = i;
          push(j, d);
        }
      }
    }
  }
  return null;
}

interface Walk { ok: boolean; frames: number; cells: number[] }
/**
 * Walk to a cell with real movement input. Stops early when the map changes
 * (walking into a door). Hearts are topped up every frame: combat is not what
 * is being tested, but the wildlife is there and may shove the hero about.
 */
function walk(s: Sim, gx: number, gy: number, maxFrames = 60 * 240): Walk {
  const g = s.g;
  const mapId = g.map.id;
  const cells: number[] = [];
  let path = plan(s, gx, gy);
  let k = 1;
  let frames = 0;
  let still = 0;
  let replans = 0;
  while (frames < maxFrames) {
    if (g.map.id !== mapId) return { ok: true, frames, cells };
    g.save.hp = 12;
    if (g.fade) {
      s.step(1);
      frames++;
      continue;
    }
    if (g.script.active) {
      s.press('interact');
      frames += 2;
      continue;
    }
    const [cx, cy] = cellOf(s);
    const here = cy * g.map.width + cx;
    if (cells[cells.length - 1] !== here) cells.push(here);
    if (!path || k >= path.length || (path[k] !== here && path[k - 1] !== here) || still > 40) {
      // Off the route (shoved, blocked by a wanderer): plan again from here.
      if (cx === gx && cy === gy) return { ok: true, frames, cells };
      if (++replans > 400) {
        console.log(`gave up at ${cx},${cy} on the way to ${gx},${gy} on ${g.map.id}`);
        return { ok: false, frames, cells };
      }
      if (still > 40) {
        // Something stands in the way: wait a moment for it to move on.
        s.step(20);
        frames += 20;
      }
      path = plan(s, gx, gy);
      // Somebody out for a stroll fills the gap: he will move on.
      for (let n = 0; n < 40 && !path; n++) {
        s.step(20);
        frames += 20;
        path = plan(s, gx, gy);
      }
      k = 1;
      still = 0;
      if (!path) {
        console.log(`no path from ${cx},${cy} to ${gx},${gy} on ${g.map.id} after ${frames} frames`);
        return { ok: false, frames, cells };
      }
      if (path.length === 1) return { ok: true, frames, cells };
      continue;
    }
    if (path[k] === here && k === path.length - 1) return { ok: true, frames, cells };
    const t = path[k]!;
    const tx = (t % g.map.width) * TILE + (TILE - PLAYER.hitboxW) / 2;
    // Aim for the middle of the cell, so that a pixel of slack never catches on a corner.
    const ty = Math.floor(t / g.map.width) * TILE + (TILE - PLAYER.hitboxH) / 2;
    const dx = tx - g.p.x;
    const dy = ty - g.p.y;
    if (Math.abs(dx) <= 1.2 && Math.abs(dy) <= 1.2) {
      k++;
      continue;
    }
    const bx = g.p.x;
    const by = g.p.y;
    s.step(1, { x: Math.abs(dx) > 1.2 ? Math.sign(dx) : 0, y: Math.abs(dy) > 1.2 ? Math.sign(dy) : 0 });
    frames++;
    still = Math.abs(g.p.x - bx) + Math.abs(g.p.y - by) < 0.2 ? still + 1 : 0;
  }
  console.log(`out of time at ${cellOf(s).join(',')} on the way to ${gx},${gy}: script ${String(g.script.active)}, screen ${g.ui.screen}, mode ${g.mode}`);
  return { ok: false, frames, cells };
}
const secs = (frames: number): number => Math.round(frames / 6) / 10;
const fresh = (): Sim => sim(maps, 'overworld', 'start');
const liveEnemies = (s: Sim): number => s.g.actors.filter((a) => a.type === 'enemy' && !a.off && !a.dead).length;
const settle = (s: Sim, n = 60): void => {
  for (let i = 0; i < n; i++) {
    s.g.save.hp = 12;
    s.step(1);
  }
};

const times: Record<string, number> = {};

describe('walking the starting lands for real', () => {
  it('every Willowbrook door can be walked into and out of, landing outside without re-entering', () => {
    const s = fresh();
    expect(liveEnemies(s)).toBeGreaterThan(120);
    for (const place of SETTLEMENTS[0].places) {
      const id = `wb_${place}`;
      const door = ent(`to_${id}`);
      const w = walk(s, door.x, door.y);
      expect(w.ok, `walk to the door of ${id}`).toBe(true);
      settle(s, 90);
      expect(s.g.map.id, `inside ${id}`).toBe(id);
      const inside = maps.get(id) as GameMap;
      expect(cellOf(s)).toEqual([ent('door', inside).x, ent('door', inside).y]);
      // The spawn is right above the exit: step off it and walk back, like a player would.
      const exit = ent('exit', inside);
      const [sx, sy] = cellOf(s);
      const aside = ([[0, -1], [-1, 0], [1, 0]] as const).map(([dx, dy]) => [sx + dx, sy + dy] as const).find(([x, y]) => plan(s, x, y) !== null);
      expect(aside, `room to step inside ${id}`).toBeDefined();
      expect(walk(s, aside![0], aside![1]).ok).toBe(true);
      expect(walk(s, exit.x, exit.y).ok, `walk out of ${id}`).toBe(true);
      settle(s, 90);
      expect(s.g.map.id).toBe('overworld');
      const out = ent(`out_${id}`);
      expect(cellOf(s), `outside ${id}`).toEqual([out.x, out.y]);
      expect(s.g.fade).toBeNull();
      expect(s.g.script.active).toBe(false);
      expect(s.g.dog).not.toBeNull();
    }
  }, 60000);

  it('the fishing spot: a short, peaceful walk from home, and the rod works there', () => {
    const s = fresh();
    const spot = ent('intro_fish');
    const w = walk(s, spot.x, spot.y);
    expect(w.ok).toBe(true);
    times.fishing_spot = secs(w.frames);
    expect(times.fishing_spot).toBeLessThan(60);
    // Nothing hostile anywhere near the way the opening scene and the first walk take.
    const hostile = world.entities.filter((e) => e.type === 'enemy');
    for (const c of w.cells) for (const e of hostile) expect(cheb(e.x, e.y, c % W, Math.floor(c / W)), `${e.id} near the path at ${c % W},${Math.floor(c / W)}`).toBeGreaterThan(5);
    s.step(4, { x: 0, y: -1 });
    s.press('interact');
    s.step(2);
    expect(s.g.ui.screen).toBe('fishing');
  }, 60000);

  it('Leafhollow and the Overgrown Sanctuary: reachable on foot in well under three minutes', () => {
    const s = fresh();
    const town = ent('at_leafhollow');
    const a = walk(s, town.x, town.y);
    expect(a.ok).toBe(true);
    times.leafhollow = secs(a.frames);
    const d = ent('from_d01');
    const b = walk(s, d.x, d.y);
    expect(b.ok).toBe(true);
    times.d01_via_leafhollow = secs(a.frames + b.frames);
    const direct = fresh();
    const c = walk(direct, d.x, d.y);
    expect(c.ok).toBe(true);
    times.d01 = secs(c.frames);
    expect(times.d01).toBeLessThan(180);
    expect(times.d01_via_leafhollow).toBeLessThan(180);
    // A waystone lies on the way: calling at Leafhollow's stone first costs a few seconds, no more.
    expect(times.d01_via_leafhollow - times.d01).toBeLessThan(15);
    // The seal answers at once in tier 1: stepping on the stairs enters the dungeon.
    const door = ent('to_d01');
    expect(walk(direct, door.x, door.y).ok).toBe(true);
    settle(direct, 90);
    expect(direct.g.map.id).toBe('d01_f1');
  }, 60000);

  it('Stillwater and the Sunken Palace: reachable on foot in well under three minutes', () => {
    const s = fresh();
    const town = ent('at_stillwater');
    const a = walk(s, town.x, town.y);
    expect(a.ok).toBe(true);
    times.stillwater = secs(a.frames);
    const direct = fresh();
    const d = ent('from_d02');
    const c = walk(direct, d.x, d.y);
    expect(c.ok).toBe(true);
    times.d02 = secs(c.frames);
    expect(times.stillwater).toBeLessThan(180);
    expect(times.d02).toBeLessThan(180);
    // The same trips for a hero who will not swim (roads, bridges and fords only). The palace is not among them: it lies in deep water.
    dryFeet = true;
    try {
      for (const [key, id] of [['d01_dry', 'from_d01'], ['stillwater_dry', 'at_stillwater'], ['fishing_spot_dry', 'intro_fish']] as const) {
        const dry = fresh();
        const w = walk(dry, ent(id).x, ent(id).y);
        expect(w.ok, key).toBe(true);
        times[key] = secs(w.frames);
        expect(times[key]).toBeLessThan(180);
      }
      expect(plan(fresh(), ent('from_d02').x, ent('from_d02').y), 'the palace on foot').toBeNull();
    } finally {
      dryFeet = false;
    }
    console.log(`walking times from the start (seconds): ${JSON.stringify(times)}`);
  }, 60000);
});

describe('signposts', () => {
  const signs = world.entities.filter((e) => e.type === 'sign');
  const text = (e: MapEntity): string => String(e.props.text);
  it('every sign has a post, or is a thing with a picture of its own; drawable text, and a free cell to read it from', () => {
    const objects = world.layers.objects;
    const tile = (x: number, y: number): string | null => { const ref = objects[y * W + x]!; return ref > 0 ? world.palette[ref - 1]! : null; };
    for (const e of signs) {
      if (e.props.bare === true) {
        // (content-src/lib/things.ts: no post, and something that is there to be looked at whenever the words are.)
        const own = (m: MapEntity): boolean => m.type === 'mark' && (m.props.cond ?? '') === (e.props.cond ?? '') && String(m.props.tile ?? '') !== '' && m.x >= e.x && m.x < e.x + e.w && m.y >= e.y && m.y < e.y + e.h;
        expect(tile(e.x, e.y), e.id).not.toBe('sign_post');
        expect(e.props.cond ? world.entities.some(own) : tile(e.x, e.y) !== null, `${e.id} has a picture`).toBe(true);
      } else expect(tile(e.x, e.y), e.id).toBe('sign_post');
      expect(text(e)).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
      expect(Array.from({ length: e.w * e.h }, (_, i) => [e.x + (i % e.w), e.y + Math.floor(i / e.w)] as const).some(([ex, ey]) => [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => world.collision[(ey + dy!) * W + ex + dx!] === 0)), `${e.id} can be read`).toBe(true);
    }
  });

  it('the fingerposts name real places, and every settlement has its name on a sign', () => {
    const names = new Set<string>([...SETTLEMENTS.map((s) => s.name), ...WAYSTONES.map((w) => w.name), ...DUNGEON_SITES.map((d) => d.name), 'the fishing spot']);
    const posts = signs.filter((e) => e.id.startsWith('post_'));
    expect(posts.length).toBeGreaterThanOrEqual(3);
    for (const p of posts) {
      const places = [...text(p).matchAll(/(?:North|South|East|West|North-east|North-west|South-east|South-west): ([^.]+)\./g)].flatMap((m) => m[1]!.split(', '));
      expect(places.length, p.id).toBeGreaterThan(0);
      for (const n of places) expect(names.has(n), `${p.id} names "${n}"`).toBe(true);
    }
    for (const t of SETTLEMENTS) {
      const sign = ent(`sign_${t.id}`);
      // (The name, and nothing about what one sees anyway. On the boards of the marsh there is one thing to know.)
      expect(text(sign), t.id).toBe(t.id === 'reedbank' ? 'Reedbank. Stay on the boards.' : t.name);
      expect(townAt(world, sign.x, sign.y), t.id).toBe(t.name);
    }
    // No signpost names a ruin nobody has told the hero about.
    for (const p of posts) for (const d of DUNGEON_SITES) expect(text(p), p.id).not.toContain(d.name);
    expect(text(posts.find((p) => text(p).startsWith('Ancient Crossroads.'))!)).toMatch(/Leafhollow/);
  });

  it('a sealed gateway says that it will not open, not what to do about it', () => {
    for (const d of DUNGEON_SITES) {
      const locked = String(ent(`to_${d.id}`).props.lockedText);
      expect(locked, d.id).toMatch(/^It won't open\./);
      for (const q of DUNGEON_SITES) expect(locked, d.id).not.toContain(q.name);
      if (d.tier > 1) expect(locked).toMatch(/wand/);
    }
    const s = sim(maps, 'overworld', 'from_d03');
    const door = ent('to_d03');
    s.step(30, { x: 0, y: -1 });
    expect(cellOf(s)).toEqual([door.x, door.y]);
    expect(s.g.script.active).toBe(true);
    expect(s.g.script.dialog?.pages.flat().join(' ')).toMatch(/too weak/);
    expect(s.g.map.id).toBe('overworld');
  });

  it('every cave is marked by name on the map', () => {
    for (const id of CAVE_IDS) {
      const name = (maps.get(id) as GameMap).name;
      expect(CAVE_NAMES[id]).toBe(name);
      const door = ent(`to_${id}`);
      const poi = ent(`poi_${id}`);
      expect([poi.type, poi.props.name, poi.props.icon, poi.x, poi.y]).toEqual(['poi', name, 'cave', door.x, door.y]);
    }
  });
});

describe('wildlife', () => {
  const hostile = world.entities.filter((e) => e.type === 'enemy');
  it('keeps away from the start and out of every settlement', () => {
    const start = ent('start');
    // Nothing hostile on the first screen, and nothing where the atlas says so (every town street among them).
    for (const e of hostile) expect(Math.floor(e.x / 10) === Math.floor(start.x / 10) && Math.floor(e.y / 9) === Math.floor(start.y / 9), e.id).toBe(false);
    expect(hostile.filter((e) => !e.props.dimensional && ATLAS[screenId(Math.floor(e.x / 10), Math.floor(e.y / 9))]!.safe).map((e) => e.id)).toEqual([]);
  });

  it('leaves room to swim: the Great Lake holds a modest number of snappers', () => {
    const snappers = hostile.filter((e) => e.props.kind === 'snapper').length;
    expect(snappers).toBeGreaterThanOrEqual(8);
    expect(snappers).toBeLessThanOrEqual(18);
  });

  it('what came through a rift, and its corruption, is gone once that rift is closed', () => {
    const world = maps.get('overworld')!, net = whole(growNet(survey(world, [], [world])));
    for (const d of DUNGEON_SITES) {
      const s = sim(maps, 'overworld', `from_${d.id}`);
      const g = s.g;
      const rift = g.actors.filter((a) => a.type === 'enemy' && a.props.dimensional === d.id);
      expect(rift.length, d.id).toBe({ d01: 4, d04: 2, d05: 3 }[d.id as string] ?? 5);
      // (the corruption is a picture that knows the flag: how much of this screen it covers, and for whom)
      const sick = (): number => {
        const sheet = whole(paintSheet(net, openGates(g.flags), Math.floor(g.p.x / 160) * 160, Math.floor(g.p.y / 144) * 144));
        return sheet.floor.reduce((n, v, k) => n + (v !== 0 && sheet.whose[k] === Number(d.id.slice(2)) ? 1 : 0), 0);
      };
      expect(sick(), d.id).toBeGreaterThan(1500);
      expect(rift.every((a) => !a.off)).toBe(true);
      g.setFlag(`restored.${d.id}`);
      s.step(2);
      expect(rift.every((a) => a.off), d.id).toBe(true);
      expect(sick(), d.id).toBe(0);
      // It stays that way on the next visit, and other rifts are untouched.
      g.enterMap('overworld', `from_${d.id}`);
      expect(g.actors.filter((a) => a.props.dimensional === d.id).every((a) => a.off)).toBe(true);
      expect(g.actors.filter((a) => typeof a.props.dimensional === 'string' && a.props.dimensional !== d.id).every((a) => !a.off)).toBe(true);
    }
  });

  it('the breach is a clean meadow until the opening scene tears it open', () => {
    const s = fresh();
    s.step(3);
    const g = s.g;
    const scars = g.actors.filter((a) => a.id.startsWith('breach_scar_'));
    expect(scars).toHaveLength(1);
    expect(scars.every((a) => a.d.on === true)).toBe(true); // the test hero already carries the wand
    g.setFlag('has_wand', false);
    g.update0();
    expect(scars.every((a) => a.d.on === false)).toBe(true);
    g.setFlag('breach_open');
    g.update0();
    expect(scars.every((a) => a.d.on === true)).toBe(true);
  });
});

describe('waystones', () => {
  it('every stone wakes at a touch and carries the hero and the dog to any other', () => {
    const s = fresh();
    const g = s.g;
    const ui = g.ui as unknown as { items: { label: string }[]; index: number; screen: string };
    const touch = (): void => {
      s.step(3, { x: 0, y: -1 });
      s.press('interact');
      s.step(2);
    };
    // Wake them all, standing on the arrival mark below each.
    for (const w of WAYSTONES) {
      const at = ent(`at_${w.id}`);
      s.place(at.x, at.y);
      settle(s, 30); // the picture slides to its screen first
      touch();
      expect(g.flag(`ws.${w.id}`), w.id).toBe(true);
      expect(g.script.active).toBe(true);
      s.skipText();
    }
    // Then hop around the whole ring through the menu.
    const order = [...WAYSTONES.slice(1), WAYSTONES[0]];
    for (const next of order) {
      touch();
      expect(ui.screen).toBe('waystone');
      expect(ui.items).toHaveLength(WAYSTONES.length + 1);
      const want = ui.items.findIndex((i) => i.label === next.name);
      expect(want).toBeGreaterThanOrEqual(0);
      for (let n = 0; n < 40 && ui.index !== want; n++) {
        s.step(1, { x: 0, y: 1 });
        s.step(1);
      }
      expect(ui.index).toBe(want);
      s.press('interact');
      settle(s, 90);
      const at = ent(`at_${next.id}`);
      expect(g.map.id).toBe('overworld');
      expect(cellOf(s), `arrival at ${next.id}`).toEqual([at.x, at.y]);
      expect(g.fade).toBeNull();
      expect(g.dog).not.toBeNull();
      expect(Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y)).toBeLessThan(40);
      expect(g.blocked(g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH, 'ground')).toBe(false);
    }
  }, 30000);
});

describe('fishing spots', () => {
  it('all eleven have a table with fish and a bank the rod can be cast from', () => {
    const spots = world.entities.filter((e) => e.type === 'fishing');
    expect(spots).toHaveLength(11);
    for (const f of spots) {
      const table = FISH[String(f.props.table)];
      expect(table?.length, `${f.id}: table ${String(f.props.table)}`).toBeGreaterThan(0);
      const bank = ([[0, 1], [1, 0], [-1, 0], [0, -1]] as const).map(([dx, dy]) => [f.x + dx, f.y + dy] as const).find(([x, y]) => world.collision[y * W + x] === 0 || world.collision[y * W + x] === 8);
      expect(bank, `${f.id} has a bank`).toBeDefined();
      const s = fresh();
      s.place(bank![0], bank![1]);
      settle(s, 30); // the picture slides to its screen first
      expect(s.g.blocked(s.g.p.x, s.g.p.y, PLAYER.hitboxW, PLAYER.hitboxH, 'ground'), `${f.id}: bank is free`).toBe(false);
      s.step(1, { x: Math.sign(f.x - bank![0]), y: Math.sign(f.y - bank![1]) }); // turn to the water (or the lava) without stepping in
      s.press('interact');
      s.step(2);
      expect(s.g.ui.screen, `${f.id}: rod casts`).toBe('fishing');
    }
  }, 30000);

  it('the three in the starting lands are reached on foot from the start', () => {
    const s = fresh();
    for (const id of ['fishing_breach', 'fishing_1', 'fishing_2']) {
      const f = ent(id);
      const bank = ([[0, 1], [1, 0], [-1, 0], [0, -1]] as const).map(([dx, dy]) => [f.x + dx, f.y + dy] as const).find(([x, y]) => world.collision[y * W + x] === 0)!;
      expect(walk(s, bank[0], bank[1]).ok, id).toBe(true);
    }
  }, 60000);
});
