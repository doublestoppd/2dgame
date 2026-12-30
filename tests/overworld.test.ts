// The overworld: required ids exist, and the progression gating holds when
// checked by flood fill on the shipped map (run `npm run build:maps` first).

import { survey } from '../src/platform/rot/land';
import { growNet, whole } from '../src/platform/rot/net';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAVE_IDS, cell, DUNGEON_SITES, INTERIOR_IDS, REGION_GRID, SETTLEMENTS, STAGE_MARKS, WAYSTONES } from '../content-src/lib/places';
import { reach, touched } from '../content-src/overworld/reach';
import { ATLAS } from '../content-src/world/compose';
import { screensReached } from '../content-src/world/route';
import { parseMap, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { screenId, townAt } from '../src/core/world';
import { TILE_IDS } from '../src/core/tileset';
import { evalCond } from '../src/game/cond';
import { castSpell } from '../src/game/spells';
import { shippedMaps, sim } from './helpers';

const parsed = parseMap(readFileSync(resolve(import.meta.dirname, '../public/maps/overworld.json'), 'utf8'));
const map = parsed.map as GameMap;
const W = 160;
const byId = new Map<string, MapEntity>(map.entities.map((e) => [e.id, e]));
const ent = (id: string): MapEntity => {
  const e = byId.get(id);
  if (!e) throw new Error(`overworld has no entity "${id}"`);
  return e;
};
const start = ent('start');
// Tools as the story hands them out: the wand, then Flame, the vest and Frost, then the pairs.
const ONE = ['strike'];
const TWO = [...ONE, 'flame', 'vest', 'frost'];
const THREE = [...TWO, 'telekinesis', 'gale'];
const FOUR = [...THREE, 'lightning', 'revelation'];
const TIER_TOOLS = [ONE, TWO, THREE, FOUR] as const;
const ALL = [...FOUR, 'blink', 'echo'];
const flood = (spells: readonly string[]): Uint8Array => reach(map, start.x, start.y, new Set(spells));
const seenBy = TIER_TOOLS.map((s) => flood(s));
const seenAll = flood(ALL);
const at = (seen: Uint8Array, id: string): boolean => seen[ent(id).y * W + ent(id).x] === 1;
const inCell = (e: MapEntity, name: string, slack = 0): boolean => {
  const c = cell(name);
  return e.x >= c.x - slack && e.x < c.x + 10 + slack && e.y >= c.y - slack && e.y < c.y + 9 + slack;
};

describe('overworld: shape and required ids', () => {
  it('is the 160 x 108 world map of 16 x 12 screens, with a minimap', () => {
    expect(parsed.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect([map.id, map.width, map.height, map.kind]).toEqual(['overworld', 160, 108, 'overworld']);
    expect(map.properties.world).toBe(true);
    expect(map.properties.music).toBe('field');
    expect(map.properties.screens).toBe(REGION_GRID.join(''));
    const mini = String(map.properties.minimap);
    const colors = String(map.properties.minimapColors).split(',');
    expect(mini).toHaveLength(48 * 36);
    expect(colors.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    expect([...mini].every((ch) => parseInt(ch, 36) < colors.length)).toBe(true);
    expect(map.palette.filter((t) => !TILE_IDS.has(t))).toEqual([]);
    expect(map.entities.length).toBeLessThan(1500);
  });

  it('has every dungeon entrance at its atlas cell, sealed by tier (the palace also asks for the vest)', () => {
    const net = whole(growNet(survey(map, [], [map])));
    for (const d of DUNGEON_SITES) {
      const t = ent(`to_${d.id}`);
      expect(t.type).toBe('transition');
      expect([t.props.targetMap, t.props.targetSpawn, t.props.cond]).toEqual([`${d.id}_f1`, 'entrance', `tier:${d.tier},is:wand${d.id === 'd02' ? ',has_vest,dungeon:d01' : ''}`]);
      expect(String(t.props.lockedText).length).toBeGreaterThan(10);
      expect(inCell(t, d.cell)).toBe(true);
      const s = ent(`from_${d.id}`);
      expect([s.type, s.x, s.y, s.props.facing]).toEqual(['spawn', t.x, t.y + 1, 'down']);
      expect(map.entities.some((e) => e.type === 'poi' && e.props.dungeon === d.id && e.props.icon === 'dungeon' && e.props.name === d.name)).toBe(true);
      const rift = map.entities.filter((e) => e.type === 'enemy' && e.props.dimensional === d.id);
      // (Two below the tower and three before the Citadel: the screens in front of those are camps now, tests/story_land.test.ts.)
      expect(rift.length, d.id).toBe({ d01: 4, d04: 2, d05: 3 }[d.id as string] ?? 5);
      // The sick land is no longer a handful of patches but a picture worked out from the map (tests/rot.test.ts): no patch of it is left (only things that stand there until then are in the way), and it covers this screen.
      expect(map.entities.filter((e) => e.type === 'patch' && !/_body_\d+$/.test(e.id) && e.props.cond === `!restored.${d.id}`)).toEqual([]);
      const who = Number(d.id.slice(2));
      let sick = 0;
      for (let y = Math.floor(t.y / 9) * 9, y1 = y + 9; y < y1; y++) for (let x = Math.floor(t.x / 10) * 10, x1 = x + 10; x < x1; x++) if (net.whose[y * map.width + x] === who && net.ill[y * map.width + x]! > 0.4) sick++;
      expect(sick, d.id).toBeGreaterThanOrEqual(30);
    }
  });

  it('has every settlement: doors, outside spawns, marker, sign, townsfolk', () => {
    for (const id of INTERIOR_IDS) {
      const t = ent(`to_${id}`);
      expect([t.type, t.props.targetMap, t.props.targetSpawn]).toEqual(['transition', id, 'door']);
      const s = ent(`out_${id}`);
      expect([s.type, s.x, s.y, s.props.facing]).toEqual(['spawn', t.x, t.y + 1, 'down']);
    }
    for (const s of SETTLEMENTS) {
      const poi = ent(`poi_${s.id}`);
      expect([poi.type, poi.props.icon, poi.props.name]).toEqual(['poi', 'town', s.name]);
      expect(inCell(poi, s.cell, 8)).toBe(true);
      expect(ent(`sign_${s.id}`).type).toBe('sign');
      const folk = map.entities.filter((e) => e.type === 'npc' && townAt(map, e.x, e.y) === s.name);
      // People come and go with the story: so many on any one day. (Two of Stillwater's are out on the breakwater.)
      for (const n of [1, 3, 5, 8]) {
        const done = (id: string): boolean => Number(/^d0(\d)$/.exec(id)?.[1] ?? 9) <= n;
        const day = { flag: (f: string) => f === 'has_wand' || (f === 'seen.slate_tag' && n >= 3) || (f.startsWith('restored.') && done(f.slice(9))), value: () => n, has: (kind: string, id: string) => (kind === 'dungeon' ? done(id) : kind !== 'is' || id !== 'finale'), quest: () => '' };
        const about = folk.filter((e) => evalCond(e.props.cond, day));
        expect(about.length, `${s.id}, ${n}`).toBeGreaterThanOrEqual(s.id === 'stillwater' ? 2 : 3);
        expect(about.length, `${s.id}, ${n}`).toBeLessThanOrEqual(6);
        expect(new Set(about.map((e) => e.props.name)).size, `${s.id}, ${n}`).toBe(about.length);
      }
      if (s.id === 'leafhollow') expect(folk.every((e) => String(e.props.look).startsWith('sylvan'))).toBe(true);
      if (s.id === 'stonehaven') expect(folk.some((e) => String(e.props.look).startsWith('cairn'))).toBe(true);
    }
    expect([start.x, start.y]).toEqual([ent('out_wb_home').x, ent('out_wb_home').y]);
  });

  it('has the intro stage marks and the breach by the water', () => {
    for (const id of STAGE_MARKS) expect(ent(id).type).toBe('spawn');
    // One held screen for the whole scene: its shore is bare around the breach, down to the trees.
    const portal = ent('intro_portal');
    for (let y = portal.y - 1; y <= portal.y + 1; y++) for (let x = portal.x - 3; x <= portal.x + 3; x++) expect(map.collision[y * W + x], `${x},${y}`).toBe(0);
    for (const id of STAGE_MARKS.filter((m) => m !== 'start')) expect(inCell(ent(id), 'J10'), id).toBe(true);
    const fish = ent('intro_fish');
    expect(map.entities.some((e) => e.type === 'fishing' && e.props.table === 'common' && Math.abs(e.x - fish.x) + Math.abs(e.y - fish.y) === 1)).toBe(true);
    const veil = ent('to_veil');
    expect([veil.props.targetMap, veil.props.targetSpawn, veil.props.cond]).toEqual(['veil', 'entrance', 'is:finale']);
    expect(veil.props.lockedText).toBe('The light pushes me back out.');
    expect(Math.abs(veil.x - portal.x) + Math.abs(veil.y - portal.y)).toBe(1);
    const poi = ent('poi_breach');
    expect([poi.props.name, poi.props.icon, poi.props.cond]).toEqual(['The Breach', 'landmark', 'has_wand']);
    expect(inCell(fish, 'J10')).toBe(true);
  });

  it('has all ten waystones, twelve caves and the optional content', () => {
    expect(WAYSTONES).toHaveLength(10);
    for (const w of WAYSTONES) {
      const e = ent(w.id);
      expect([e.type, e.props.name]).toEqual(['waystone', w.name]);
      expect(inCell(e, w.cell, 8)).toBe(true);
      const s = ent(`at_${w.id}`);
      expect([s.type, s.x, s.y]).toEqual(['spawn', e.x, e.y + 1]);
    }
    for (const id of CAVE_IDS) {
      const t = ent(`to_${id}`);
      expect([t.props.targetMap, t.props.targetSpawn]).toEqual([id, 'door']);
      expect([ent(`out_${id}`).x, ent(`out_${id}`).y]).toEqual([t.x, t.y + 1]);
    }
    const count = (f: (e: MapEntity) => boolean): number => map.entities.filter(f).length;
    expect(count((e) => e.type === 'fishing')).toBe(11);
    expect(new Set(map.entities.filter((e) => e.type === 'fishing').map((e) => e.props.table))).toEqual(new Set(['common', 'lake', 'marsh', 'north', 'lava']));
    expect(count((e) => e.type === 'pickup' && e.props.item === 'fragment')).toBe(14);
    expect(count((e) => e.type === 'chest')).toBeGreaterThanOrEqual(10);
    expect(count((e) => e.type === 'dig')).toBe(30);
    expect(count((e) => e.type === 'keepsake')).toBeGreaterThanOrEqual(17);
    expect(count((e) => e.type === 'rest')).toBeGreaterThanOrEqual(6);
    const wild = count((e) => e.type === 'enemy' && !e.props.dimensional);
    expect(wild).toBeGreaterThan(120);
    expect(wild).toBeLessThan(400);
    // Nothing hostile on the first screen.
    expect(count((e) => e.type === 'enemy' && Math.floor(e.x / 10) === Math.floor(start.x / 10) && Math.floor(e.y / 9) === Math.floor(start.y / 9))).toBe(0);
  });
});

describe('overworld: progression gating (flood fill)', () => {
  const screens = (seen: Uint8Array): string[] => {
    const out = new Set<string>();
    seen.forEach((v, i) => { if (v) out.add(screenId(Math.floor((i % W) / 10), Math.floor(Math.floor(i / W) / 9))); });
    return [...out].sort();
  };

  it('every tool opens exactly the screens the atlas says, in the order the story gives them', () => {
    const steps = [[], ONE, [...ONE, 'flame'], [...ONE, 'flame', 'vest'], TWO, [...TWO, 'telekinesis'], [...TWO, 'gale'], THREE, [...THREE, 'lightning'], [...THREE, 'revelation'], FOUR, ALL];
    for (const tools of steps) expect(screens(flood(tools)), `with ${tools.join(', ') || 'nothing'}`).toEqual([...screensReached(new Set(tools))].sort());
    expect(screens(seenAll)).toHaveLength(Object.keys(ATLAS).length);
  });

  it('(a) with the wand alone: the Sanctuary, the three nearby towns and the breach, nothing later', () => {
    const seen = seenBy[0]!;
    for (const id of ['from_d01', ...STAGE_MARKS]) expect(at(seen, id), id).toBe(true);
    for (const id of INTERIOR_IDS.filter((i) => /^(wb|lh|sw)_/.test(i))) expect(at(seen, `out_${id}`), id).toBe(true);
    expect(WAYSTONES.filter((w) => at(seen, `at_${w.id}`)).length).toBeGreaterThanOrEqual(3);
    for (const d of DUNGEON_SITES.filter((q) => q.id !== 'd01')) expect(at(seen, `from_${d.id}`), d.id).toBe(false);
    for (const id of INTERIOR_IDS.filter((i) => !/^(wb|lh|sw)_/.test(i))) expect(at(seen, `out_${id}`), id).toBe(false);
  });

  it('(b)-(d) dungeon 1, the vest, dungeon 2, then each pair of spells opens exactly the next pair', () => {
    TIER_TOOLS.forEach((_, t) => {
      for (const d of DUNGEON_SITES) if (t > 0 || d.id !== 'd02') expect(at(seenBy[t]!, `from_${d.id}`), `${d.id} with tier-${t + 1} tools`).toBe(d.tier <= t + 1);
    });
    // The palace is a swim; Flame alone does not bring him there, the vest does.
    expect(at(flood(['strike', 'flame']), 'from_d02')).toBe(false);
    expect(at(flood(['strike', 'flame', 'vest']), 'from_d02')).toBe(true);
    // Either spell of the second pair alone opens the road to the third.
    for (const s of ['telekinesis', 'gale']) for (const d of ['d05', 'd06']) expect(at(flood([...TWO, s]), `from_${d}`), `${d} by ${s}`).toBe(true);
    // A spell of the third pair is only found behind the second, and opens nothing of it by itself.
    expect(at(flood([...TWO, 'revelation']), 'from_d05')).toBe(false);
    for (const d of ['d02', 'd03', 'd04', 'd05', 'd08']) expect(at(flood([...ONE, 'revelation']), `from_${d}`), `${d} by Revelation`).toBe(false);
  });

  it('(e) with every spell, everything placed can be reached', () => {
    for (const e of map.entities) {
      if (e.type === 'spawn' && !/^(toy|legend)_/.test(e.id)) expect(seenAll[e.y * W + e.x], `spawn ${e.id}`).toBe(1);
      else if (['waystone', 'fishing', 'pickup', 'keepsake', 'dig', 'chest', 'rest', 'sign', 'npc'].includes(e.type) || (e.type === 'transition' && String(e.props.targetMap).startsWith('cave_'))) {
        expect(Array.from({ length: e.w * e.h }, (_, i) => touched(seenAll, W, e.x + (i % e.w), e.y + Math.floor(i / e.w))).some(Boolean), `${e.type} ${e.id} at ${e.x},${e.y}`).toBe(true);
      }
    }
  });

  it('(f) no spawn sits on a blocked cell or under a solid thing', () => {
    const solid = new Set(map.entities.filter((e) => ['sign', 'npc', 'chest', 'waystone', 'rest', 'obstacle'].includes(e.type) && e.props.flat !== true).map((e) => e.y * W + e.x));
    for (const e of map.entities) {
      if (e.type !== 'spawn') continue;
      expect([0, 3, 8], `spawn ${e.id}`).toContain(map.collision[e.y * W + e.x]);
      expect(solid.has(e.y * W + e.x), `spawn ${e.id}`).toBe(false);
    }
  });

  it('spell gates on the roads are permanent and of the right kinds', () => {
    const gates = map.entities.filter((e) => e.type === 'obstacle' && e.id.startsWith('gate_'));
    expect(new Set(gates.map((e) => `${String(e.props.kind)}/${String(e.props.weak)}`))).toEqual(new Set(['brush/strike', 'roots/flame', 'rubble/telekinesis', 'fog/gale', 'barrier/lightning']));
    expect(gates.every((e) => e.props.respawn !== true)).toBe(true);
    expect(map.entities.some((e) => e.type === 'patch' && e.props.cond === 'is:revealed')).toBe(true);
    // A race stops whoever cannot freeze it.
    const race = [...map.collision].flatMap((k, i) => (k === 7 ? [i] : []));
    expect(race.length).toBeGreaterThan(4);
    const noFrost = flood(ALL.filter((t) => t !== 'frost'));
    expect(race.every((i) => noFrost[i] === 0)).toBe(true);
  });
});

describe('overworld: runs in the engine', () => {
  it('simulates 300 frames from the start without exceptions', () => {
    let maps: Map<string, GameMap>;
    try {
      maps = shippedMaps();
    } catch {
      maps = new Map([[map.id, map]]); // someone else's map is mid-edit: the overworld alone will do
    }
    const s = sim(maps, 'overworld', 'start');
    expect(s.g.map.id).toBe('overworld');
    s.step(100);
    s.step(100, { x: 1, y: 0 });
    s.step(100, { x: -1, y: 0 });
    expect(s.g.map.id).toBe('overworld');
    expect(Number.isFinite(s.g.p.x) && Number.isFinite(s.g.p.y)).toBe(true);
  });
});

describe('overworld: the gates open in the real engine', () => {
  const DIRS = [['down', 0, -1], ['up', 0, 1], ['right', -1, 0], ['left', 1, 0]] as const; // facing, offset of the caster from the target
  const walk = (x: number, y: number): boolean => [0, 3, 8].includes(map.collision[y * W + x]!);

  it('each road obstacle falls to its spell, cast from the road beside it', () => {
    const s = sim(map, 'overworld', 'start');
    s.g.cheats.invincible = true; // the wildlife of a hundred screens is not what is tested here
    const gates = map.entities.filter((e) => e.type === 'obstacle');
    expect(gates.length).toBeGreaterThanOrEqual(12);
    for (const gate of gates) {
      // From any side, along any of its tiles, on its own screen.
      const cells = Array.from({ length: gate.w * gate.h }, (_, i) => [gate.x + (i % gate.w), gate.y + Math.floor(i / gate.w)] as const);
      const inside = (x: number, y: number): boolean => x >= gate.x && x < gate.x + gate.w && y >= gate.y && y < gate.y + gate.h;
      const same = (x: number, y: number): boolean => Math.floor(x / 10) === Math.floor(gate.x / 10) && Math.floor(y / 9) === Math.floor(gate.y / 9);
      const from = cells.flatMap(([x, y]) => DIRS.map(([facing, dx, dy]) => [facing, x + dx, y + dy] as const)).find(([, x, y]) => !inside(x, y) && same(x, y) && walk(x, y));
      expect(from, gate.id).toBeDefined();
      s.place(from![1], from![2]);
      s.g.p.facing = from![0];
      s.skipText(); // the card of a find behind the last gate
      for (let i = 0; i < 40; i++) s.step(1);
      s.place(from![1], from![2]);
      s.g.p.facing = from![0];
      for (const a of s.g.actors) if (a.type === 'enemy') a.remove = true; // nobody steps into the spell
      if (gate.props.weak === 'strike') s.press('melee');
      else castSpell(s.g, String(gate.props.weak));
      s.step(60);
      expect(s.g.flags.has(`gone.overworld.${gate.id}`), `${gate.id} (${String(gate.props.weak)})`).toBe(true);
    }
  });

  it('Frost freezes the torrent and Revelation shows the fallen span', () => {
    const s = sim(map, 'overworld', 'start');
    // Any bank of any race will do.
    const bank = [...map.collision].flatMap((k, i) => (k === 7 ? [[i % W, Math.floor(i / W)] as const] : [])).find(([x, y]) => DIRS.some(([, dx, dy]) => map.collision[(y + dy) * W + x + dx] === 0))!;
    const [tx, ty] = bank;
    const side = DIRS.find(([, dx, dy]) => map.collision[(ty + dy) * W + tx + dx] === 0)!;
    s.place(tx + side[1], ty + side[2]);
    s.step(40);
    s.place(tx + side[1], ty + side[2]);
    s.g.p.facing = side[0];
    expect(s.g.terrain(tx, ty)).toBe(7);
    castSpell(s.g, 'frost');
    s.step(30);
    expect(s.g.terrain(tx, ty)).toBe(8);

    const span = map.entities.filter((e) => e.type === 'patch' && e.props.cond === 'is:revealed');
    expect(span.length).toBeGreaterThanOrEqual(2);
    s.place(Math.floor(span[0]!.x / 10) * 10 + 5, Math.floor(span[0]!.y / 9) * 9 + 4);
    s.step(2);
    for (const e of span) expect(s.g.terrain(e.x, e.y)).toBe(4);
    castSpell(s.g, 'revelation');
    s.step(2);
    for (const e of span) expect(s.g.terrain(e.x, e.y)).toBe(0);
  });
});
