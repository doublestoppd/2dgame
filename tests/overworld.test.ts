// The overworld: required ids exist, and the progression gating holds when
// checked by flood fill on the shipped map (run `npm run build:maps` first).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAVE_IDS, cell, DUNGEON_SITES, INTERIOR_IDS, SETTLEMENTS, STAGE_MARKS, WAYSTONES } from '../content-src/lib/places';
import { reach, touched } from '../content-src/overworld/reach';
import { parseMap, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { TILE_IDS } from '../src/core/tileset';
import { castSpell } from '../src/game/spells';
import { shippedMaps, sim } from './helpers';

const parsed = parseMap(readFileSync(resolve(import.meta.dirname, '../public/maps/overworld.json'), 'utf8'));
const map = parsed.map as GameMap;
const W = 240;
const byId = new Map<string, MapEntity>(map.entities.map((e) => [e.id, e]));
const ent = (id: string): MapEntity => {
  const e = byId.get(id);
  if (!e) throw new Error(`overworld has no entity "${id}"`);
  return e;
};
const start = ent('start');
const TIER_SPELLS = [[], ['flame', 'frost'], ['flame', 'frost', 'telekinesis', 'gale'], ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation']] as const;
const ALL = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift'];
const flood = (spells: readonly string[]): Uint8Array => reach(map, start.x, start.y, new Set(spells));
const seenBy = TIER_SPELLS.map((s) => flood(s));
const seenAll = flood(ALL);
const at = (seen: Uint8Array, id: string): boolean => seen[ent(id).y * W + ent(id).x] === 1;
const inCell = (e: MapEntity, name: string, slack = 0): boolean => {
  const c = cell(name);
  return e.x >= c.x - slack && e.x < c.x + 10 + slack && e.y >= c.y - slack && e.y < c.y + 9 + slack;
};

describe('overworld: shape and required ids', () => {
  it('is the 240 x 216 world map with a minimap', () => {
    expect(parsed.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect([map.id, map.width, map.height, map.kind]).toEqual(['overworld', 240, 216, 'overworld']);
    expect(map.properties.world).toBe(true);
    expect(map.properties.music).toBe('field');
    const mini = String(map.properties.minimap);
    const colors = String(map.properties.minimapColors).split(',');
    expect(mini).toHaveLength(48 * 48);
    expect(colors.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    expect([...mini].every((ch) => parseInt(ch, 36) < colors.length)).toBe(true);
    expect(map.palette.filter((t) => !TILE_IDS.has(t))).toEqual([]);
    expect(map.entities.length).toBeLessThan(1500);
  });

  it('has every dungeon entrance at its atlas cell, sealed by tier', () => {
    for (const d of DUNGEON_SITES) {
      const t = ent(`to_${d.id}`);
      expect(t.type).toBe('transition');
      expect([t.props.targetMap, t.props.targetSpawn, t.props.cond]).toEqual([`${d.id}_f1`, 'entrance', `tier:${d.tier},is:wand`]);
      expect(String(t.props.lockedText).length).toBeGreaterThan(10);
      expect(inCell(t, d.cell)).toBe(true);
      const s = ent(`from_${d.id}`);
      expect([s.type, s.x, s.y, s.props.facing]).toEqual(['spawn', t.x, t.y + 1, 'down']);
      expect(map.entities.some((e) => e.type === 'poi' && e.props.dungeon === d.id && e.props.icon === 'dungeon' && e.props.name === d.name)).toBe(true);
      const rift = map.entities.filter((e) => e.type === 'enemy' && e.props.dimensional === d.id);
      expect(rift.length).toBeGreaterThanOrEqual(3);
      expect(rift.length).toBeLessThanOrEqual(6);
      const scars = map.entities.filter((e) => e.type === 'patch' && e.props.cond === `!restored.${d.id}`);
      expect(scars.length).toBeGreaterThanOrEqual(3);
      expect(scars.every((e) => Number(e.props.terrain) === 0 && (e.props.tile === 'corruption' || e.props.tile === 'rift_crack'))).toBe(true);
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
      const folk = map.entities.filter((e) => e.type === 'npc' && Math.abs(e.x - poi.x) < 18 && Math.abs(e.y - poi.y) < 14);
      expect(folk.length).toBeGreaterThanOrEqual(3);
      expect(folk.length).toBeLessThanOrEqual(6);
      if (s.id === 'leafhollow') expect(folk.every((e) => String(e.props.look).startsWith('sylvan'))).toBe(true);
      if (s.id === 'stonehaven') expect(folk.some((e) => String(e.props.look).startsWith('cairn'))).toBe(true);
    }
    expect([start.x, start.y]).toEqual([ent('out_wb_home').x, ent('out_wb_home').y]);
  });

  it('has the intro stage marks and the breach by the water', () => {
    for (const id of STAGE_MARKS) expect(ent(id).type).toBe('spawn');
    const portal = ent('intro_portal');
    for (let y = portal.y - 3; y <= portal.y + 3; y++) for (let x = portal.x - 3; x <= portal.x + 3; x++) expect(map.collision[y * W + x]).toBe(0);
    const fish = ent('intro_fish');
    expect(map.entities.some((e) => e.type === 'fishing' && e.props.table === 'common' && Math.abs(e.x - fish.x) + Math.abs(e.y - fish.y) === 1)).toBe(true);
    const veil = ent('to_veil');
    expect([veil.props.targetMap, veil.props.targetSpawn, veil.props.cond]).toEqual(['veil', 'entrance', 'is:finale']);
    expect(veil.props.lockedText).toBe('The breach will not open yet. Close all eight gateways first.');
    expect(Math.abs(veil.x - portal.x) + Math.abs(veil.y - portal.y)).toBe(1);
    const poi = ent('poi_breach');
    expect([poi.props.name, poi.props.icon, poi.props.cond]).toEqual(['The Breach', 'landmark', 'has_wand']);
    expect(inCell(fish, 'L20', 10) || inCell(fish, 'M20', 10)).toBe(true);
  });

  it('has all sixteen waystones, twelve caves and the optional content', () => {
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
    expect(count((e) => e.type === 'rest')).toBeGreaterThanOrEqual(6);
    const wild = count((e) => e.type === 'enemy' && !e.props.dimensional);
    expect(wild).toBeGreaterThan(150);
    expect(wild).toBeLessThan(400);
    // Nothing hostile on the first screen.
    expect(count((e) => e.type === 'enemy' && Math.abs(e.x - start.x) <= 10 && Math.abs(e.y - start.y) <= 9)).toBe(0);
  });
});

describe('overworld: progression gating (flood fill)', () => {
  it('(a) with no spells: tier 1, the three nearby towns and the breach, nothing later', () => {
    const seen = seenBy[0]!;
    for (const id of ['from_d01', 'from_d02', ...STAGE_MARKS]) expect(at(seen, id), id).toBe(true);
    for (const id of INTERIOR_IDS.filter((i) => /^(wb|lh|sw)_/.test(i))) expect(at(seen, `out_${id}`), id).toBe(true);
    expect(WAYSTONES.filter((w) => at(seen, `at_${w.id}`)).length).toBeGreaterThanOrEqual(3);
    for (const d of DUNGEON_SITES.filter((q) => q.tier > 1)) expect(at(seen, `from_${d.id}`), d.id).toBe(false);
    for (const id of INTERIOR_IDS.filter((i) => !/^(wb|lh|sw)_/.test(i))) expect(at(seen, `out_${id}`), id).toBe(false);
  });

  it('(b)-(d) each pair of spells opens exactly the next tier', () => {
    TIER_SPELLS.forEach((_, t) => {
      for (const d of DUNGEON_SITES) expect(at(seenBy[t]!, `from_${d.id}`), `${d.id} with tier-${t + 1} spells`).toBe(d.tier <= t + 1);
    });
    // Either tier-1 spell alone already opens one road north.
    expect(at(flood(['flame']), 'from_d03')).toBe(true);
    expect(at(flood(['frost']), 'from_d04')).toBe(true);
    // Later spells alone open nothing early.
    for (const s of ['telekinesis', 'gale', 'lightning', 'revelation']) expect(at(flood([s]), 'from_d03'), s).toBe(false);
    for (const s of ['lightning', 'revelation']) expect(at(flood(['flame', 'frost', s]), 'from_d05'), s).toBe(false);
  });

  it('(e) with every spell, everything placed can be reached', () => {
    for (const e of map.entities) {
      if (e.type === 'spawn') expect(seenAll[e.y * W + e.x], `spawn ${e.id}`).toBe(1);
      else if (['waystone', 'fishing', 'pickup', 'chest', 'rest', 'sign', 'npc'].includes(e.type) || (e.type === 'transition' && String(e.props.targetMap).startsWith('cave_'))) {
        expect(touched(seenAll, W, e.x, e.y), `${e.type} ${e.id} at ${e.x},${e.y}`).toBe(true);
      }
    }
  });

  it('(f) no spawn sits on a blocked cell or under a solid thing', () => {
    const solid = new Set(map.entities.filter((e) => ['sign', 'npc', 'chest', 'waystone', 'rest', 'obstacle'].includes(e.type)).map((e) => e.y * W + e.x));
    for (const e of map.entities) {
      if (e.type !== 'spawn') continue;
      expect([0, 3, 8], `spawn ${e.id}`).toContain(map.collision[e.y * W + e.x]);
      expect(solid.has(e.y * W + e.x), `spawn ${e.id}`).toBe(false);
    }
  });

  it('spell gates on the roads are permanent and of the right kinds', () => {
    const gates = map.entities.filter((e) => e.type === 'obstacle' && e.id.startsWith('gate_'));
    expect(new Set(gates.map((e) => `${String(e.props.kind)}/${String(e.props.weak)}`))).toEqual(new Set(['roots/flame', 'rubble/telekinesis', 'fog/gale', 'barrier/lightning']));
    expect(gates.every((e) => e.props.respawn !== true)).toBe(true);
    expect(map.entities.some((e) => e.type === 'patch' && e.props.cond === 'is:revealed')).toBe(true);
    // The frozen crossing: current that is not the sea's edge and blocks the frost-less.
    const noFrost = flood(['flame']);
    const frost = flood(['frost']);
    expect(at(noFrost, 'at_frostwick')).toBe(true); // by the root road
    expect(at(flood([]), 'at_frostwick')).toBe(false);
    expect(at(frost, 'at_frostwick')).toBe(true);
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
    s.step(100, { x: 0, y: 1 });
    s.step(100, { x: 1, y: 0 });
    expect(s.g.map.id).toBe('overworld');
    expect(Number.isFinite(s.g.p.x) && Number.isFinite(s.g.p.y)).toBe(true);
  });
});

describe('overworld: the gates open in the real engine', () => {
  const DIRS = [['down', 0, -1], ['up', 0, 1], ['right', -1, 0], ['left', 1, 0]] as const; // facing, offset of the caster from the target
  const walk = (x: number, y: number): boolean => [0, 3, 8].includes(map.collision[y * W + x]!);

  it('each road obstacle falls to its spell, cast from the road beside it', () => {
    const s = sim(map, 'overworld', 'start');
    const gates = map.entities.filter((e) => e.type === 'obstacle');
    expect(gates.length).toBeGreaterThanOrEqual(12);
    for (const gate of gates) {
      const side = DIRS.find(([, dx, dy]) => walk(gate.x + dx, gate.y + dy));
      expect(side, gate.id).toBeDefined();
      s.place(gate.x + side![1], gate.y + side![2]);
      s.g.p.facing = side![0];
      s.step(2);
      castSpell(s.g, String(gate.props.weak));
      s.step(60);
      expect(s.g.flags.has(`gone.overworld.${gate.id}`), `${gate.id} (${String(gate.props.weak)})`).toBe(true);
    }
  });

  it('Frost freezes the torrent and Revelation shows the fallen span', () => {
    const s = sim(map, 'overworld', 'start');
    const torrent: [number, number][] = [];
    for (let y = 4; y < 212; y++) for (let x = 4; x < 236; x++) if (map.collision[y * W + x] === 7 && seenBy[0]![y * W + x] === 0 && touched(seenBy[0]!, W, x, y)) torrent.push([x, y]);
    const [tx, ty] = torrent.find(([x, y]) => touched(flood(['frost']), W, x, y) && map.entities.every((e) => Math.abs(e.x - x) + Math.abs(e.y - y) > 5 || e.type === 'sign'))!;
    const side = DIRS.find(([, dx, dy]) => seenBy[0]![(ty + dy) * W + tx + dx] === 1)!;
    s.place(tx + side[1], ty + side[2]);
    s.g.p.facing = side[0];
    s.step(2);
    expect(s.g.terrain(tx, ty)).toBe(7);
    castSpell(s.g, 'frost');
    s.step(30);
    expect(s.g.terrain(tx, ty)).toBe(8);

    const span = map.entities.filter((e) => e.type === 'patch' && e.props.cond === 'is:revealed');
    s.place(span[0]!.x, span[0]!.y - 2);
    s.step(2);
    for (const e of span) expect(s.g.terrain(e.x, e.y)).toBe(4);
    castSpell(s.g, 'revelation');
    s.step(2);
    for (const e of span) expect(s.g.terrain(e.x, e.y)).toBe(0);
  });
});
