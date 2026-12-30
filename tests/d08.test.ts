// D08 Fractured Temple: loads, every room can be entered, the critical path
// works with the real mechanics, bosses behave, key doors match keys.
// Run `npm run build:maps` first (reads public/maps).

import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import type { Facing } from '../src/core/movement';
import { acquireSpell, hasSpell, isDungeonComplete, relicCount } from '../src/core/progression';
import '../src/game/bosses/d08_choirmaster';
import '../src/game/bosses/d08_veilkeeper';
import { lidDown } from '../src/game/bosses/d08_veilkeeper';
import { sawAt } from '../src/game/behaviors';
import { DUNGEONS, ENEMIES, SCRIPTS } from '../src/game/data';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { wrapText } from '../src/platform/pixelFont';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const FLOORS = ['d08_f1', 'd08_f2', 'd08_f3'] as const;
const EARLIER = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation'];
const MELEE: Hit = { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' };

let maps: Map<string, GameMap>;
beforeAll(() => {
  maps = shippedMaps();
});

/** Tile of interior cell (rx, ry) of the room whose top-left grid cell is (cx, cy). */
const T = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

function start(mapId: string, spawn: string): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of EARLIER) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  return s;
}

/** Teleport, let the camera settle, and stand exactly on the cell (unhurt). */
function goto(s: Sim, cell: [number, number], facing: Facing = 'down', settle = 30): void {
  const put = (): void => {
    s.place(cell[0], cell[1]);
    s.g.p.kx = s.g.p.ky = 0;
    s.g.p.inv = 999;
    s.g.p.facing = facing;
  };
  put();
  s.step(settle);
  put();
}

function cast(s: Sim, spell: string, facing?: Facing): void {
  s.g.save.spell = spell;
  s.g.p.cd = {};
  if (facing) s.g.p.facing = facing;
  s.press('spell');
}

function interact(s: Sim): void {
  s.press('interact');
  s.skipText();
}

function actor(s: Sim, id: string): Actor {
  const a = s.g.actor(id);
  if (!a) throw new Error(`no actor ${id} on ${s.g.map.id}`);
  return a;
}

const keys = (s: Sim): number => s.g.save.keys.d08 ?? 0;
const terrain = (s: Sim, cell: [number, number]): number => s.g.terrain(cell[0], cell[1]);

function unlock(s: Sim, from: [number, number], facing: Facing, doorId: string, keysAfter: number): void {
  const door = actor(s, doorId);
  goto(s, from, facing);
  expect(door.solid, `${doorId} starts locked`).toBe(true);
  interact(s);
  s.step(2);
  expect(door.solid, `${doorId} opened`).toBe(false);
  expect(keys(s)).toBe(keysAfter);
  expect(keys(s)).toBeGreaterThanOrEqual(0);
}

function useStairs(s: Sim, cell: [number, number], toMap: string): void {
  s.place(cell[0], cell[1]);
  s.step(90);
  expect(s.g.map.id).toBe(toMap);
}

const WALK: Record<Facing, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const footing = (s: Sim): [number, number] => [Math.floor((s.g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((s.g.p.y + PLAYER.hitboxH / 2) / TILE)];
/** Hold a direction until something is so. */
function walkUntil(s: Sim, dir: Facing, done: () => boolean, max = 240): boolean {
  for (let i = 0; i < max && !done(); i++) s.step(1, WALK[dir]);
  s.step(1);
  return done();
}
const cellIs = (s: Sim, cell: [number, number]) => (): boolean => footing(s)[0] === cell[0] && footing(s)[1] === cell[1];
/** Up to the chest in front of him, and open it. */
function take(s: Sim, dir: Facing): void {
  s.step(14, WALK[dir]);
  interact(s);
}
/** Leave an echo on a cell. */
function leave(s: Sim, cell: [number, number], facing: Facing): void {
  goto(s, cell, facing);
  cast(s, 'echo', facing);
  expect(s.g.echo, 'an echo stands').not.toBeNull();
}
/** Strike from a cell, with the button. */
function strike(s: Sim, cell: [number, number], facing: Facing): void {
  goto(s, cell, facing, 5);
  s.press('melee');
  s.step(20);
}
const learnt = (s: Sim): void => { s.g.save.progress = acquireSpell(s.g.save.progress, 'echo'); };

describe('D08 Fractured Temple', () => {
  it('has its data: dungeon entry, enemies, scripts, sprites', () => {
    expect(DUNGEONS.find((d) => d.id === 'd08')?.spell).toBe('echo');
    const mine = Object.keys(ENEMIES).filter((k) => k.startsWith('d08_'));
    expect(mine.length).toBeGreaterThanOrEqual(4);
    expect(mine.length).toBeLessThanOrEqual(6);
    for (const k of mine) {
      // (His sword does 5.5 by then: two blows are too few to see what it does, seven are the most.)
      expect(Math.ceil(ENEMIES[k]!.hp / 5.5), k).toBeGreaterThanOrEqual(3);
      expect(Math.ceil(ENEMIES[k]!.hp / 5.5), k).toBeLessThanOrEqual(7);
      // Half a heart by touch or shot; only a heavy slam costs a full heart.
      expect(ENEMIES[k]!.dmg).toBe(1);
      expect(ENEMIES[k]!.slam ?? 1).toBeLessThanOrEqual(2);
    }
    expect(SCRIPTS.boss_down_d08).toBeDefined();
    expect(SCRIPTS.relic_d08).toBeDefined();
    for (const id of ['boss:d08_choirmaster', 'boss:d08_veilkeeper']) {
      const spr = ASCII_SPRITES[id]!;
      expect(spr.frames.length).toBeGreaterThanOrEqual(3);
      for (const f of spr.frames) {
        expect(new Set(f.map((r) => r.length)).size).toBe(1);
        for (const row of f) for (const ch of row) expect(ch === '.' || ch in spr.palette, `${id} uses "${ch}"`).toBe(true);
      }
    }
  });

  it('static: floors, rooms, required items, key doors match keys, text is drawable', () => {
    let doors = 0;
    let keyItems = 0;
    let rooms = 0;
    const items: string[] = [];
    for (const id of FLOORS) {
      const m = maps.get(id)!;
      expect(m, id).toBeDefined();
      expect(m.properties.dungeon).toBe('d08');
      expect(m.properties.music).toBe('d08');
      for (const e of m.entities) {
        if (e.type === 'room') {
          rooms++;
          expect(String(e.props.name)).not.toBe('');
        }
        if (e.type === 'door' && e.props.lock === 'key') doors++;
        if (e.type === 'chest' || e.type === 'pickup') {
          items.push(String(e.props.item));
          if (e.props.item === 'key') {
            keyItems++;
            // Before the spell is won nothing may need it; no key is ever hidden.
            expect(e.props.hidden).toBeUndefined();
          }
          if (['bosskey', 'map', 'compass'].includes(String(e.props.item))) {
            expect(e.props.hidden).toBeUndefined();
          }
        }
        if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], String(e.props.kind)).toBeDefined();
        if (e.type === 'sign') {
          expect(String(e.props.text)).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
        }
        // There is one world, and nobody here speaks of another.
        expect('phase' in e.props, e.id).toBe(false);
        expect(JSON.stringify(e.props), e.id).not.toMatch(/\brift\b|(far|other|two|both) worlds?/i);
        // Nothing in this dungeon may lean on the sibling spell.
        expect(JSON.stringify(e.props)).not.toContain('blink');
      }
    }
    expect(doors).toBe(6);
    expect(keyItems).toBe(doors);
    expect(rooms).toBeGreaterThanOrEqual(18);
    expect(rooms).toBeLessThanOrEqual(27);
    for (const need of ['bosskey', 'map', 'compass', 'fragment', 'ring:protection']) expect(items.filter((i) => i === need).length, need).toBe(1);
    const all = FLOORS.flatMap((id) => maps.get(id)!.entities);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(all.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d08_bench', 'thing_d08_book', 'thing_d08_mural2']);
    expect(all.filter((e) => e.type === 'rest').length).toBe(1);
    expect(all.filter((e) => e.type === 'boss' && e.props.dungeon === 'd08' && e.props.flag === 'd08.boss').length).toBe(1);
    expect(all.filter((e) => e.type === 'tablet' && e.props.spell === 'echo').length).toBe(1);
    expect(all.some((e) => String(e.props.drop ?? '').startsWith('spell:'))).toBe(false);
    expect(all.filter((e) => e.type === 'relic' && e.props.dungeon === 'd08').length).toBe(1);
    expect(all.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(all.filter((e) => e.type === 'lesson' && e.props.spell === 'echo').length).toBe(1);
    // A set of bells is two of them, never more, and both hang in one room.
    const sets = new Map<string, string[]>();
    for (const id of FLOORS) for (const e of maps.get(id)!.entities.filter((x) => x.type === 'bell' && x.id !== 'gate_bell')) sets.set(String(e.props.set), [...(sets.get(String(e.props.set)) ?? []), `${id}:${Math.floor(e.x / 10)},${Math.floor(e.y / 9)}`]);
    expect(sets.size).toBe(5);
    // (And the one of the gateway, which hangs alone: the other world is what answers it.)
    expect(all.filter((e) => e.type === 'bell' && e.props.set === undefined).map((e) => [e.id, e.props.answer, e.props.heard])).toEqual([['gate_bell', 'bell_far', 'bell.last']]);
    for (const [set, where] of sets) { expect(where.length, set).toBe(2); expect(where[0], set).toBe(where[1]); }
    const f1 = maps.get('d08_f1')!;
    expect(f1.entities.some((e) => e.type === 'spawn' && e.id === 'entrance')).toBe(true);
    expect(f1.entities.some((e) => e.type === 'transition' && e.props.targetMap === 'overworld' && e.props.targetSpawn === 'from_d08')).toBe(true);
    for (const steps of [SCRIPTS.boss_down_d08!, SCRIPTS.relic_d08!]) {
      for (const st of steps) if (st[0] === 'say') expect(String(st[2])).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
    }
  });

  it('rooms are all different and none is an empty box; text fits the dialogue box', () => {
    const layouts = new Set<string>();
    let rooms = 0;
    const kinds: Record<string, number> = {};
    for (const id of FLOORS) {
      const m = maps.get(id)!;
      for (const r of m.entities.filter((e) => e.type === 'room')) {
        rooms++;
        const inside = m.entities.filter((e) => e.type !== 'room' && e.x >= r.x && e.y >= r.y && e.x < r.x + r.w && e.y < r.y + r.h);
        let cells = '';
        let special = 0;
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
          for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
            const k = m.collision[y * m.width + x]!;
            cells += k;
            if (k !== TERRAIN.floor) special++;
          }
        }
        layouts.add(`${cells}|${inside.filter((e) => e.type !== 'door' && e.type !== 'spawn').map((e) => `${e.type}@${e.x - r.x},${e.y - r.y}`).sort().join(' ')}`);
        const things = inside.filter((e) => ['enemy', 'boss', 'chest', 'sign', 'plate', 'block', 'conduit', 'rest', 'relic', 'transition', 'obstacle', 'patch', 'bell', 'stoneguard', 'mechanism', 'raft'].includes(e.type));
        expect(things.length, `${id} ${String(r.props.name)} has something in it`).toBeGreaterThanOrEqual(1);
        expect(special + inside.filter((e) => e.type === 'patch').length, `${id} ${String(r.props.name)} is not a bare rectangle`).toBeGreaterThanOrEqual(2);
        const purpose = things.some((e) => e.type === 'boss') ? 'boss' : things.some((e) => ['plate', 'block', 'conduit', 'patch', 'obstacle', 'bell', 'stoneguard', 'mechanism', 'raft'].includes(e.type)) ? 'puzzle'
          : things.some((e) => e.type === 'enemy') ? 'combat' : things.some((e) => e.type === 'chest') ? 'treasure' : 'passage';
        kinds[purpose] = (kinds[purpose] ?? 0) + 1;
      }
      // Dialogue: 36 characters per line; every sign and script line must wrap cleanly.
      for (const e of m.entities.filter((x) => x.type === 'sign')) {
        const lines = wrapText(String(e.props.text), 36);
        for (const l of lines) expect(l.length, `${e.id}: "${l}"`).toBeLessThanOrEqual(36);
        expect(lines.length, e.id).toBeLessThanOrEqual(9);
      }
    }
    expect(layouts.size).toBe(rooms);
    expect(kinds.boss).toBe(2);
    expect(kinds.puzzle).toBeGreaterThanOrEqual(13);
    expect(kinds.combat).toBeGreaterThanOrEqual(4);
    for (const steps of [SCRIPTS.boss_down_d08!, SCRIPTS.relic_d08!]) {
      for (const st of steps) if (st[0] === 'say') for (const l of wrapText(String(st[2]), 36)) expect(l.length).toBeLessThanOrEqual(36);
    }
    for (const k of Object.keys(ENEMIES).filter((x) => x.startsWith('d08_'))) expect(ENEMIES[k]!.name).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
  });

  it('real engine: a block on its plate cannot be pulled off from the far bank; blocks never leave their rooms', () => {
    // Floor 1, Split Gallery: block on the plate, then Telekinesis from every cell of the far (west) bank.
    let s = start('d08_f1', 'entrance');
    let g = s.g;
    goto(s, T(0, 1, 5, 1), 'down');
    for (let i = 0; i < 200 && !g.flag('t.f1_plate'); i++) s.step(1, { x: 0, y: 1 });
    s.step(20);
    expect(g.flag('t.f1_plate')).toBe(true);
    const facings: Facing[] = ['up', 'down', 'left', 'right'];
    for (let ry = 0; ry < 7; ry++) {
      for (let rx = 0; rx <= 3; rx++) {
        const cell = T(0, 1, rx, ry);
        if (terrain(s, cell) !== TERRAIN.floor || g.blocked(cell[0] * TILE + 3, cell[1] * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
        for (const f of facings) {
          goto(s, cell, f, 2);
          cast(s, 'telekinesis', f);
          s.step(30);
          expect(g.flag('t.f1_plate'), `pulled off from ${rx},${ry} facing ${f}`).toBe(true);
        }
      }
    }
    // Floor 3, The Counterweight: once the stone lies on its plate the plate stays down, so no pull undoes it.
    s = start('d08_f3', 'f3_down');
    g = s.g;
    goto(s, T(0, 1, 1, 0), 'down');
    cast(s, 'telekinesis', 'down');
    s.step(60);
    expect(g.flag('t.f3_p')).toBe(false);
    goto(s, T(0, 1, 5, 2), 'left');
    cast(s, 'telekinesis', 'left');
    s.step(60);
    expect(g.flag('t.f3_p')).toBe(true);
    const gateKey = actor(s, 'f3_gate_key');
    for (let ry = 0; ry < 7; ry++) {
      for (let rx = 0; rx < 8; rx++) {
        const cell = T(0, 1, rx, ry);
        if (terrain(s, cell) !== TERRAIN.floor || g.blocked(cell[0] * TILE + 3, cell[1] * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
        for (const f of facings) {
          goto(s, cell, f, 2);
          cast(s, 'telekinesis', f);
          s.step(30);
          expect(gateKey.solid, `the way to the key shut from ${rx},${ry} facing ${f}`).toBe(false);
        }
      }
    }
    // Fuzz: random pushes and Telekinesis casts from random cells; the block stays inside its room.
    let seed = 7;
    const rnd = (n: number): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return (seed >>> 9) % n;
    };
    const cases: [string, string, [number, number]][] = [
      ['d08_f1', 'entrance', [0, 1]],
      ['d08_f3', 'f3_down', [0, 1]],
    ];
    for (const [mapId, spawn, room] of cases) {
      s = start(mapId, spawn);
      g = s.g;
      const block = g.actors.find((o) => o.type === 'block')!;
      const x0 = room[0] * 10;
      const y0 = room[1] * 9;
      let moves = 0;
      for (let i = 0; i < 700; i++) {
        // Any free cell of the room, its doorways, or the first rows of the rooms next door.
        // Half the time stand in line with the block and face it, so that something happens.
        const bx0 = Math.round(block.x / TILE);
        const by0 = Math.round(block.y / TILE);
        const aim = rnd(2) === 0;
        const along = rnd(2) === 0;
        const cell: [number, number] = !aim ? [x0 + rnd(12), y0 - 1 + rnd(12)] : along ? [x0 + rnd(12), by0] : [bx0, y0 - 1 + rnd(12)];
        const k = terrain(s, cell);
        if ((k !== TERRAIN.floor && k !== TERRAIN.shallow) || g.blocked(cell[0] * TILE + 3, cell[1] * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
        const f: Facing = !aim ? facings[rnd(4)]! : along ? (cell[0] < bx0 ? 'right' : 'left') : cell[1] < by0 ? 'down' : 'up';
        const before = `${block.x},${block.y}`;
        g.save.hp = 6; // walking into a pit on purpose costs half a heart each time
        goto(s, cell, f, 1);
        if (rnd(3) === 0) {
          const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[f];
          s.step(30, { x: v[0]!, y: v[1]! });
        } else cast(s, 'telekinesis', f);
        s.step(40);
        if (`${block.x},${block.y}` !== before) moves++;
        const bx = Math.round(block.x / TILE);
        const by = Math.round(block.y / TILE);
        expect(bx > x0 && bx < x0 + 9 && by > y0 && by < y0 + 8, `${mapId}: block left its room (${bx},${by})`).toBe(true);
        expect(g.mode).toBe('play');
      }
      expect(moves, `${mapId}: the fuzz really moved the block`).toBeGreaterThan(10);
    }
  });

  it.each([['three hearts', 6, false], ['half a heart', 1, false], ['half a heart, and he dawdles', 1, true], ['ten hearts, and he dawdles', 20, true]] as const)('Under the Blade with real inputs and real cooldowns (%s): stop the saw, step on, leave an echo, walk through; and a slow player only loses time', (_, health, dawdles) => {
    const s = start('d08_f3', 'f3_down');
    const g = s.g;
    g.save.hp = health;
    learnt(s);
    s.place(...T(1, 0, 3, 6));
    g.p.facing = 'up';
    s.step(30);
    const hp = g.save.hp;
    const [saw, gate] = [actor(s, 'f3_blade'), actor(s, 'f3_gate_blade')];
    const pressSpell = (id: string): void => {
      g.save.spell = id;
      for (let i = 0; i < 400 && (g.p.cd[id] ?? 0) > 0; i++) s.step(1);
      s.press('spell');
    };
    // It really runs, from one end of its stream to the other and back.
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = 0; i < 400; i++) { s.step(1); lo = Math.min(lo, sawAt(saw)); hi = Math.max(hi, sawAt(saw)); }
    expect(lo).toBeLessThan(saw.x + 3);
    expect(hi).toBeGreaterThan(saw.x + saw.w - TILE - 3);
    pressSpell('frost');
    s.step(20);
    expect(saw.frozen).toBeGreaterThan(0);
    const t0 = g.time;
    expect(walkUntil(s, 'up', cellIs(s, T(1, 0, 3, 4)))).toBe(true);
    s.step(5);
    expect(g.flag('t.f3_blade')).toBe(true);
    pressSpell('echo');
    expect(walkUntil(s, 'up', cellIs(s, T(1, 0, 3, 2)))).toBe(true);
    // Comfortable: well under the 6 s the saw stands still.
    expect(g.time - t0).toBeLessThan(3);
    if (dawdles) {
      // He stands about until it runs again: it cuts the echo to pieces, the gate falls, and he begins anew.
      for (let i = 0; i < 20 * 60 && g.echo; i++) s.step(1);
      expect(saw.frozen).toBe(0);
      expect(g.echo, 'steel breaks an echo').toBeNull();
      s.step(90);
      expect(gate.solid).toBe(true);
      expect(g.p.dead).toBe(false);
      return;
    }
    expect(walkUntil(s, 'left', cellIs(s, T(1, 0, 1, 2)))).toBe(true);
    expect(walkUntil(s, 'up', cellIs(s, T(1, 0, 1, 1)))).toBe(true);
    // Through the gate at an ordinary walk with a second and a half to spare, and it is his from now on.
    expect(g.time - t0).toBeLessThan(4.5);
    expect(saw.frozen).toBeGreaterThan(1.5);
    s.step(8 * 60);
    expect(g.echo).toBeNull();
    expect(gate.solid).toBe(false);
    take(s, 'up');
    expect(keys(s)).toBe(1);
    expect(g.save.hp).toBe(hp);
    // The way back stays open with nobody left on the plate.
    goto(s, T(1, 0, 6, 6), 'up');
    cast(s, 'echo', 'up');
    s.step(10);
    expect(g.flag('t.f3_blade')).toBe(false);
    expect(gate.solid).toBe(false);

    // Whoever stays on the plate himself is hit, and by no more than a heart; the gate is shut again once he is off.
    const s2 = start('d08_f3', 'f3_down');
    learnt(s2);
    goto(s2, T(1, 0, 3, 4), 'up', 5);
    s2.g.p.inv = 0;
    const before = s2.g.save.hp;
    for (let i = 0; i < 600 && s2.g.save.hp === before; i++) s2.step(1);
    expect(before - s2.g.save.hp).toBeGreaterThan(0);
    expect(before - s2.g.save.hp).toBeLessThanOrEqual(2);
    goto(s2, T(1, 0, 0, 6), 'up', 20);
    expect(actor(s2, 'f3_gate_blade').solid).toBe(true);
    // Its two ends are free: he walks from the south of the room to the north without being touched.
    goto(s2, T(1, 0, 0, 6), 'up', 5);
    s2.g.p.inv = 0;
    const now = s2.g.save.hp;
    expect(walkUntil(s2, 'up', cellIs(s2, T(1, 0, 0, 2)))).toBe(true);
    expect(s2.g.save.hp).toBe(now);
  });

  it('a Shield Sentinel that goes for the echo runs into the hole between them; one that goes for him can be struck in the back', () => {
    const s = start('d08_f3', 'f3_down');
    const g = s.g;
    learnt(s);
    goto(s, T(1, 2, 0, 1), 'right');
    for (const o of g.actors) if (o.type === 'enemy' && o.room === 'r1_2') o.dead = o.props.kind !== 'd08_shield_sentinel' || g.actors.find((q) => q.type === 'enemy' && q.room === 'r1_2' && q.props.kind === 'd08_shield_sentinel') !== o;
    const foe = g.actors.find((o) => o.type === 'enemy' && o.room === 'r1_2' && !o.dead)!;
    foe.x = T(1, 2, 3, 1)[0] * TILE;
    foe.y = T(1, 2, 3, 1)[1] * TILE + 2;
    cast(s, 'echo', 'right');
    goto(s, T(1, 2, 0, 4), 'up', 1);
    const crowns = g.save.crowns;
    let sank = false;
    for (let i = 0; i < 600 && !foe.dead; i++) {
      g.p.inv = 999;
      s.step(1);
      sank ||= foe.d.plunge !== undefined;
    }
    expect(sank).toBe(true);
    expect(foe.dead).toBe(true);
    expect(g.save.crowns).toBeGreaterThanOrEqual(crowns);
    // Its shield: nothing from the front, everything from behind, and Lightning stuns it.
    const s2 = start('d08_f2', 'f2_down');
    goto(s2, T(2, 0, 4, 6), 'up', 2);
    const w = actor(s2, 'ward1');
    const blow = (kx: number, spell: string | null = null): number => {
      const hp = w.hp;
      w.inv = 0;
      s2.g.hitActor(w, { dmg: 1, kx, ky: 0, spell, kind: spell ? 'spell' : 'melee', by: 'hero' });
      return hp - w.hp;
    };
    w.facing = 'right';
    expect(blow(-60)).toBe(0);
    expect(blow(60)).toBe(1);
    w.facing = 'left';
    expect(blow(60)).toBe(0);
    expect(blow(-60)).toBe(1);
    w.stun = 0;
    expect(blow(60, 'lightning')).toBe(0);
    expect(w.stun).toBeGreaterThan(0.5);
  });

  it('every room on every floor can be entered, with and without an echo standing in it', () => {
    for (const id of FLOORS) {
      for (const echo of [false, true]) {
        const s = start(id, id === 'd08_f1' ? 'entrance' : id === 'd08_f2' ? 'f2_down' : 'f3_down');
        expect(s.g.map.id).toBe(id);
        for (const r of s.g.rooms) {
          // The free floor cell closest to the middle of the room.
          let best: [number, number] | null = null;
          let bestD = Infinity;
          for (let ty = r.y / TILE + 1; ty < (r.y + r.h) / TILE - 1; ty++) {
            for (let tx = r.x / TILE + 1; tx < (r.x + r.w) / TILE - 1; tx++) {
              if (s.g.terrain(tx, ty) !== TERRAIN.floor) continue;
              if (s.g.blocked(tx * TILE + 3, ty * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
              const d = Math.hypot(tx * TILE - (r.x + r.w / 2), ty * TILE - (r.y + r.h / 2));
              if (d < bestD) {
                bestD = d;
                best = [tx, ty];
              }
            }
          }
          expect(best, `${id} ${r.id} has free floor`).not.toBeNull();
          s.place(best![0], best![1]);
          s.step(2);
          if (echo) {
            learnt(s);
            cast(s, 'echo', 'down');
          }
          s.step(58);
          if (s.g.mode === 'play' && !s.g.script.active) expect(s.g.room?.id, `${id} ${r.id}`).toBe(r.id);
          s.skipText();
          if (s.g.mode !== 'play') s.g.respawn();
        }
      }
    }
  });

  it('critical path: keys, puzzles, Choirmaster, Echo rooms, Veilkeeper, relic, re-entry', () => {
    // ------------------------------------------------------------ floor 1
    let s = start('d08_f1', 'entrance');
    let g = s.g;
    expect(g.room?.name).toBe('Threshold');
    expect(keys(s)).toBe(0);

    // Split Gallery: push the block two cells down onto the plate.
    goto(s, T(0, 1, 5, 1), 'down');
    expect(terrain(s, T(0, 1, 3, 3))).toBe(TERRAIN.pit);
    for (let i = 0; i < 200 && !g.flag('t.f1_plate'); i++) s.step(1, { x: 0, y: 1 });
    expect(g.flag('t.f1_plate')).toBe(true);
    s.step(20);
    expect(g.flag('t.f1_plate')).toBe(true);
    expect(terrain(s, T(0, 1, 3, 3))).toBe(TERRAIN.floor);
    goto(s, T(0, 1, 0, 1), 'up');
    interact(s);
    expect(keys(s)).toBe(1);

    // Drowned Cell: Frost makes a path over both currents to the map; mites sit on the strip between them.
    goto(s, T(0, 2, 4, 1), 'down');
    for (const ry of [2, 4]) for (let rx = 0; rx < 8; rx++) expect(terrain(s, T(0, 2, rx, ry))).toBe(TERRAIN.current);
    expect(g.actors.filter((a) => a.type === 'enemy' && a.room === 'r0_2').length).toBe(2);
    cast(s, 'frost', 'down');
    s.step(45);
    for (const ry of [2, 4]) expect(terrain(s, T(0, 2, 4, ry))).toBe(TERRAIN.ice);
    expect(terrain(s, T(0, 2, 4, 3))).toBe(TERRAIN.floor);
    goto(s, T(0, 2, 3, 5), 'down');
    interact(s);
    expect(g.flags.has('dmap.d08')).toBe(true);

    // Hall of Answers: the north door opens under his feet and drops when he steps off. However he runs, he is too late.
    const hub = actor(s, 'r1_1_door_n');
    goto(s, T(1, 1, 4, 5), 'up');
    s.step(20);
    expect(hub.solid).toBe(false);
    for (let i = 0; i < 200; i++) s.step(1, WALK.up, i % 40 === 0 ? ['dodge'] : []);
    expect(hub.solid).toBe(true);
    expect(g.room?.id).toBe('r1_1');

    // Door 1 (Hall of Answers, east).
    unlock(s, T(1, 1, 7, 3), 'right', 'r1_1_door_e', 0);

    // Lantern Court: compass.
    goto(s, T(2, 1, 0, 1), 'up');
    interact(s);
    expect(g.flags.has('compass.d08')).toBe(true);

    // Storm Vault: Lightning wakes the conduit, the bridge appears.
    goto(s, T(3, 1, 3, 3), 'right');
    expect(terrain(s, T(3, 1, 4, 3))).toBe(TERRAIN.pit);
    cast(s, 'lightning', 'right');
    s.step(3);
    expect(g.flag('t.f1_storm')).toBe(true);
    expect(terrain(s, T(3, 1, 4, 3))).toBe(TERRAIN.floor);
    expect(terrain(s, T(3, 1, 5, 3))).toBe(TERRAIN.floor);
    goto(s, T(3, 1, 7, 1), 'up');
    interact(s);
    expect(keys(s)).toBe(1);

    // Door 2 (Lantern Court, north) leads to the Choirmaster.
    unlock(s, T(2, 1, 4, 0), 'up', 'r2_1_door_n', 0);
    goto(s, T(2, 0, 4, 5), 'up');
    const master = actor(s, 'miniboss');
    expect(g.boss).toBe(master);
    expect(hasSpell(g.save.progress, 'echo')).toBe(false);
    // It cannot be hurt while it sings.
    for (let i = 0; i < 600 && master.state !== 'raise'; i++) s.step(1);
    expect(master.state).toBe('raise');
    const full = master.hp;
    master.inv = 0;
    g.hitActor(master, MELEE);
    g.hitActor(master, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    expect(master.hp).toBe(full);
    // Intended loop: wait until it leans on its baton, then strike.
    for (let i = 0; i < 9000 && !master.dead; i++) {
      g.p.inv = 999;
      if (master.state === 'spent') {
        master.inv = 0;
        const before = master.hp;
        // (Once it has lost a quarter of its health in one opening it braces, and the next blows glance off.)
        const braced = g.bossBraced(master);
        g.hitActor(master, MELEE);
        if (braced) expect(master.hp).toBe(before);
        else expect(master.hp).toBeLessThan(before);
        s.step(25);
      } else s.step(1);
    }
    expect(master.dead).toBe(true);
    s.skipText(4000);
    expect(g.flags.has('d08.miniboss')).toBe(true);
    expect(hasSpell(g.save.progress, 'echo')).toBe(false);
    takeTablet(s, 'echo');
    expect(hasSpell(g.save.progress, 'echo')).toBe(true);

    // Hall of Answers again: now somebody stays on the plate. He walks out, and the way stays open for good.
    leave(s, T(1, 1, 4, 5), 'up');
    s.step(20);
    expect(hub.solid).toBe(false);
    expect(walkUntil(s, 'up', () => g.room?.id === 'r1_0', 400)).toBe(true);
    s.step(60);
    expect(g.echo, 'the echo does not come along').toBeNull();
    expect(g.flag('t.f1_hub')).toBe(false);
    expect(hub.solid).toBe(false);
    useStairs(s, T(1, 0, 3, 2), 'd08_f2');

    // ------------------------------------------------------------ floor 2
    // The One Across: alone, the gate drops in front of him.
    const across = actor(s, 'f2_gate_x');
    goto(s, T(0, 1, 2, 4), 'up');
    expect(across.solid).toBe(false);
    expect(walkUntil(s, 'up', cellIs(s, T(0, 1, 2, 1)))).toBe(true);
    s.step(40);
    expect(across.solid).toBe(true);
    leave(s, T(0, 1, 4, 5), 'up');
    goto(s, T(0, 1, 2, 3), 'up', 40);
    expect(walkUntil(s, 'up', cellIs(s, T(0, 1, 2, 1)))).toBe(true);
    s.step(40);
    expect(across.solid).toBe(false);
    expect(walkUntil(s, 'right', cellIs(s, T(0, 1, 6, 1)))).toBe(true);
    take(s, 'right');
    expect(keys(s)).toBe(1);

    // Door 3 (Chapel, north).
    unlock(s, T(1, 2, 4, 0), 'up', 'r1_2_door_n', 0);

    // Two Bells: one is not enough, one after the other neither.
    const seal = actor(s, 'r1_1_door_e');
    strike(s, T(1, 1, 1, 2), 'up');
    strike(s, T(1, 1, 6, 2), 'up');
    expect(g.flag('d08.f2_bells')).toBe(false);
    expect(seal.solid).toBe(true);
    leave(s, T(1, 1, 1, 2), 'up');
    strike(s, T(1, 1, 6, 2), 'up');
    expect(g.flag('d08.f2_bells')).toBe(true);
    s.step(60);
    expect(seal.solid).toBe(false);

    // Hold and Ring: weight and hand from one spot.
    const hold = actor(s, 'f2_gate_hold');
    goto(s, T(2, 1, 5, 3), 'down');
    expect(hold.solid).toBe(true);
    leave(s, T(2, 1, 1, 1), 'left');
    goto(s, T(2, 1, 5, 3), 'down', 40);
    expect(hold.solid).toBe(false);
    expect(walkUntil(s, 'down', cellIs(s, T(2, 1, 5, 5)))).toBe(true);
    s.step(3, WALK.right);
    s.press('melee');
    s.step(60);
    expect(g.flag('d08.f2_ring')).toBe(true);
    expect(actor(s, 'f2_gate_ring').solid).toBe(false);
    expect(walkUntil(s, 'left', cellIs(s, T(2, 1, 1, 5)))).toBe(true);
    take(s, 'left');
    expect(keys(s)).toBe(1);

    // Warded Cell: one comes alone, then two more; the shields turn every blow from the front, and the way back is never shut.
    goto(s, T(2, 0, 4, 5), 'up', 60);
    const south = g.actor('r2_0_door_s');
    expect(south?.solid ?? false).toBe(false);
    expect([actor(s, 'ward1').off, actor(s, 'ward2').off, actor(s, 'ward3').off]).toEqual([false, true, true]);
    const back: Record<Facing, [number, number]> = { up: [0, -60], down: [0, 60], left: [-60, 0], right: [60, 0] };
    for (const id of ['ward1', 'ward2']) {
      s.step(2);
      const w = actor(s, id);
      expect(w.off).toBe(false);
      const [kx, ky] = back[w.facing];
      const hp = w.hp;
      w.inv = 0;
      g.hitActor(w, { ...MELEE, kx: -kx, ky: -ky });
      expect(w.hp).toBe(hp);
      for (let i = 0; i < 20 && !w.dead; i++) {
        w.inv = 0;
        g.hitActor(w, { ...MELEE, kx: back[w.facing][0], ky: back[w.facing][1] });
      }
      expect(w.dead).toBe(true);
    }
    s.step(5);
    expect(g.hostiles(actor(s, 'ward3').room)).toBe(1);
    for (let i = 0; i < 20 && !actor(s, 'ward3').dead; i++) {
      actor(s, 'ward3').inv = 0;
      g.hitActor(actor(s, 'ward3'), MELEE);
    }
    s.step(5);
    expect(g.hostiles(actor(s, 'ward3').room)).toBe(0);
    expect(south?.solid ?? false).toBe(false);
    for (const f of ['d08.ward1', 'd08.ward2', 'd08.ward3']) expect(g.flags.has(f)).toBe(true);

    // Door 4 (Warded Cell, west), then the stairs.
    unlock(s, T(2, 0, 0, 3), 'left', 'r2_0_door_w', 0);
    useStairs(s, T(1, 0, 2, 3), 'd08_f3');

    // ------------------------------------------------------------ floor 3
    // The Counterweight: off the first plate, an echo in its place, over the hole onto the second.
    const stoneGate = actor(s, 'f3_gate_stone');
    goto(s, T(0, 1, 1, 0), 'down');
    expect(stoneGate.solid).toBe(false);
    cast(s, 'telekinesis', 'down');
    s.step(60);
    expect(stoneGate.solid).toBe(true);
    leave(s, T(0, 1, 1, 1), 'down');
    s.step(20);
    expect(stoneGate.solid).toBe(false);
    goto(s, T(0, 1, 5, 5), 'up');
    for (const [dir, x, y] of [['up', 5, 4], ['right', 6, 4], ['up', 6, 2], ['left', 5, 2]] as const) {
      expect(walkUntil(s, dir, cellIs(s, T(0, 1, x, y))), `${x},${y}`).toBe(true);
      s.step(5, WALK[dir]);
    }
    expect(actor(s, 'f3_gate_key').solid).toBe(true);
    cast(s, 'telekinesis', 'left');
    s.step(70);
    expect(g.flag('t.f3_p')).toBe(true);
    expect(actor(s, 'f3_gate_key').solid).toBe(false);
    expect(walkUntil(s, 'up', cellIs(s, T(0, 1, 5, 1)))).toBe(true);
    take(s, 'up');
    expect(keys(s)).toBe(1);

    // Door 5 (Nave, north).
    unlock(s, T(1, 2, 4, 0), 'up', 'r1_2_door_n', 0);

    // The Bearer: it is always in the line, until it goes for somebody else.
    const east = actor(s, 'r1_1_door_e');
    for (const ry of [3, 2, 4]) {
      goto(s, T(1, 1, 4, ry), 'left', 60);
      cast(s, 'lightning', 'left');
      s.step(5);
      expect(g.flag('d08.f3_power')).toBe(false);
    }
    leave(s, T(1, 1, 5, 0), 'down');
    goto(s, T(1, 1, 4, 3), 'left', 60);
    cast(s, 'lightning', 'left');
    s.step(60);
    expect(g.flag('d08.f3_power')).toBe(true);
    expect(east.solid).toBe(false);

    // Under the Blade (its timing has a test of its own).
    goto(s, T(1, 0, 3, 6), 'up');
    cast(s, 'frost', 'up');
    s.step(20);
    leave(s, T(1, 0, 3, 4), 'up');
    goto(s, T(1, 0, 1, 2), 'up', 20);
    expect(walkUntil(s, 'up', cellIs(s, T(1, 0, 1, 1)))).toBe(true);
    take(s, 'up');
    expect(keys(s)).toBe(1);

    // Door 6 (Gallery, north). The Last Choir: the hood is down unless the plate is, and the statue is in the north.
    unlock(s, T(2, 1, 4, 0), 'up', 'r2_1_door_n', 0);
    const vault = actor(s, 'f3_gate_choir');
    leave(s, T(2, 0, 3, 5), 'left'); // rings the near bell, but the plate is up
    strike(s, T(2, 0, 6, 1), 'up');
    expect(g.flag('d08.f3_choir')).toBe(false);
    // The echo on the plate does the weight and one hand, but it holds the statue in the south.
    leave(s, T(2, 0, 4, 5), 'left');
    goto(s, T(2, 0, 6, 1), 'up', 60);
    s.press('melee');
    s.step(60);
    expect(g.flag('d08.f3_choir')).toBe(false);
    // The other way round: lure and hand up there, weight and hand down here.
    leave(s, T(2, 0, 6, 1), 'up');
    goto(s, T(2, 0, 4, 5), 'left', 60);
    s.press('melee');
    s.step(60);
    expect(g.flag('d08.f3_choir')).toBe(true);
    expect(vault.solid).toBe(false);
    goto(s, T(2, 0, 3, 2), 'up', 5);
    expect(walkUntil(s, 'up', cellIs(s, T(2, 0, 3, 1)))).toBe(true);
    take(s, 'up');
    expect(g.flags.has('bosskey.d08')).toBe(true);

    // The Silent Room: a bell nobody sees rings for nobody.
    leave(s, T(3, 0, 1, 4), 'down');
    strike(s, T(3, 0, 6, 4), 'down');
    expect(g.flag('d08.f3_silent')).toBe(false);
    cast(s, 'revelation');
    strike(s, T(3, 0, 6, 4), 'down');
    s.step(60);
    expect(g.flag('d08.f3_silent')).toBe(true);
    goto(s, T(3, 0, 3, 2), 'up', 5);
    expect(walkUntil(s, 'up', cellIs(s, T(3, 0, 3, 1)))).toBe(true);
    take(s, 'up');
    expect(g.save.rings).toContain('protection');

    // Last Vigil: rest, then the boss door.
    goto(s, T(2, 2, 6, 2), 'up');
    g.save.hp = 1;
    interact(s);
    expect(g.save.hp).toBe(6);
    const bossDoor = actor(s, 'r2_2_door_e');
    goto(s, T(2, 2, 7, 3), 'right');
    expect(bossDoor.solid).toBe(true);
    interact(s);
    s.step(2);
    expect(bossDoor.solid).toBe(false);

    // Veilkeeper.
    goto(s, T(3, 1, 0, 12), 'right', 120);
    const boss = actor(s, 'boss');
    expect(g.boss).toBe(boss);
    expect(boss.state).not.toBe('sleep');
    // While it looks at him nothing of his gets through.
    const bossFull = boss.hp;
    boss.inv = 0;
    g.hitActor(boss, { ...MELEE, by: 'hero' });
    g.hitActor(boss, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    g.hitActor(boss, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
    expect(boss.hp).toBe(bossFull);
    // Intended loop: an echo on one side of it, he on the other, and strike.
    const beside = (side: number): void => {
      g.p.x = boss.x + boss.w / 2 + side * 19 - PLAYER.hitboxW / 2;
      g.p.y = boss.y + boss.h / 2 - PLAYER.hitboxH / 2;
      g.p.kx = g.p.ky = 0;
      g.p.facing = side < 0 ? 'right' : 'left';
    };
    let echoes = 0;
    for (let i = 0; i < 4000 && !boss.dead; i++) {
      g.p.inv = 999;
      g.save.hp = 6;
      if (!lidDown(boss)) {
        beside(-1);
        cast(s, 'echo');
        echoes++;
        // (Its look needs a moment to go over to the echo.)
        for (let k = 0; k < 36; k++) {
          beside(1);
          s.step(1);
        }
        s.press('melee');
      }
      s.step(12);
    }
    expect(boss.dead).toBe(true);
    expect(echoes).toBeGreaterThanOrEqual(4);
    s.skipText();
    expect(g.flags.has('d08.boss')).toBe(true);
    expect(g.flags.has('restored.d08')).toBe(false); // not before the stone is in the wand
    expect(isDungeonComplete(g.save.progress, 'd08')).toBe(false);
    // The relic, at the far end of the room from the boss's start.
    const relic = actor(s, 'relic');
    expect(Math.abs(relic.y - boss.homeY)).toBeGreaterThan(8 * TILE);
    s.place(Math.round(relic.x / TILE), Math.round(relic.y / TILE));
    s.step(5);
    s.skipText();
    expect(isDungeonComplete(g.save.progress, 'd08')).toBe(true);
    expect(g.flags.has('restored.d08')).toBe(true);
    const relics = relicCount(DUNGEONS, g.save.progress);
    expect(relics).toBe(1);
    expect(keys(s)).toBe(0);

    // ------------------------------------------------------------ re-entry
    const snapshot = { keys: keys(s), fragments: g.save.fragments, spells: g.save.progress.spells.length, rings: g.save.rings.length };
    g.enterMap('d08_f3', 'f3_down');
    s.step(3);
    expect(g.actors.some((a) => a.type === 'boss')).toBe(false);
    expect(actor(s, 'f3_bosskey').frame).toBe(1);
    expect(actor(s, 'f3_key_a').frame).toBe(1);
    const relic2 = actor(s, 'relic');
    s.place(Math.round(relic2.x / TILE), Math.round(relic2.y / TILE));
    s.step(40);
    s.skipText();
    expect(relicCount(DUNGEONS, g.save.progress)).toBe(relics);
    for (const d of ['r1_2_door_n', 'r2_1_door_n', 'r2_2_door_e']) expect(actor(s, d).solid).toBe(false);
    // What was opened with an echo stays open, with nobody on any plate.
    for (const d of ['r1_1_door_e', 'f3_gate_stone', 'f3_gate_blade', 'f3_gate_choir', 'f3_gate_silent']) expect(actor(s, d).solid, d).toBe(false);

    g.enterMap('d08_f2', 'f2_down');
    s.step(3);
    expect(g.actors.some((a) => a.type === 'boss')).toBe(false);
    for (const id of ['ward1', 'ward2', 'ward3']) expect(actor(s, id).dead).toBe(true);
    goto(s, T(0, 1, 6, 1), 'right');
    interact(s);
    for (const d of ['r1_2_door_n', 'r1_1_door_e', 'r2_0_door_w', 'f2_gate_x', 'f2_gate_hold', 'f2_gate_ring']) expect(actor(s, d).solid).toBe(false);

    g.enterMap('d08_f1', 'entrance');
    s.step(3);
    goto(s, T(3, 1, 7, 1), 'up');
    interact(s);
    for (const d of ['r1_1_door_e', 'r2_1_door_n', 'r1_1_door_n']) expect(actor(s, d).solid).toBe(false);
    expect({ keys: keys(s), fragments: g.save.fragments, spells: g.save.progress.spells.length, rings: g.save.rings.length }).toEqual(snapshot);
    s = start('d08_f1', 'entrance');
    g = s.g;
    expect(keys(s)).toBe(0);
  });

  it('The Ferry for a hero with one half heart: the blades break his echo and the raft comes back; stopped by Frost they let it through', () => {
    const s = start('d08_f2', 'f2_down');
    const g = s.g;
    learnt(s);
    const raft = actor(s, 'f2_raft');
    const blades = actor(s, 'f2_ferry_blades');
    const spell = (id: string): void => {
      g.save.spell = id;
      for (let i = 0; i < 400 && (g.p.cd[id] ?? 0) > 0; i++) s.step(1);
      s.press('spell');
    };
    for (const frost of [false, true]) {
      goto(s, T(3, 1, 1, 0), 'right');
      g.p.inv = 0;
      g.save.hp = 1;
      expect(walkUntil(s, 'right', cellIs(s, T(3, 1, 2, 0)))).toBe(true);
      s.step(6, WALK.right);
      spell('echo');
      expect(g.echo!.hp).toBe(1);
      expect(walkUntil(s, 'left', cellIs(s, T(3, 1, 1, 0)))).toBe(true);
      // (Both feet off the raft, or the wind would take him along.)
      s.step(6, WALK.left);
      s.step(2, WALK.right);
      if (frost) {
        spell('frost');
        s.step(20);
        expect(blades.frozen).toBeGreaterThan(5);
      }
      spell('gale');
      s.step(90);
      expect(cellIs(s, T(3, 1, 1, 0))()).toBe(true);
      expect(g.echo !== null).toBe(frost);
      expect(Math.floor((raft.x + 8) / TILE)).toBe(T(3, 1, frost ? 6 : 2, 0)[0]);
    }
    goto(s, T(3, 1, 1, 4), 'down', 5);
    g.save.hp = 1;
    s.press('melee');
    s.step(60);
    expect(g.flag('d08.f2_ferry')).toBe(true);
  });

  it('optional fragment: the ferry carries the echo to the far bell, and two statues follow two leaders', () => {
    const s = start('d08_f2', 'f2_down');
    const g = s.g;
    learnt(s);
    goto(s, T(3, 1, 1, 0), 'right');
    expect(walkUntil(s, 'right', cellIs(s, T(3, 1, 2, 0)))).toBe(true);
    s.step(6, WALK.right);
    cast(s, 'echo', 'right');
    expect(g.echo?.raft).not.toBeNull();
    expect(walkUntil(s, 'left', cellIs(s, T(3, 1, 1, 0)))).toBe(true);
    // (Both feet off the raft, or the wind would take him along.)
    s.step(6, WALK.left);
    s.step(2, WALK.right);
    cast(s, 'gale', 'right');
    s.step(90);
    // Through the blades and to the other side: they have bitten once.
    expect(g.echo).not.toBeNull();
    expect(g.echo!.hp).toBe(g.echo!.maxHp - 2);
    expect(Math.floor((g.echo!.x + 5) / TILE)).toBe(T(3, 1, 6, 0)[0]);
    strike(s, T(3, 1, 1, 4), 'down');
    s.step(60);
    expect(g.flag('d08.f2_ferry')).toBe(true);
    expect(actor(s, 'r3_1_door_s').solid).toBe(false);

    const minds = actor(s, 'f2_gate_minds');
    for (const ry of [0, 2, 4]) {
      goto(s, T(3, 2, 3, ry), 'down', 90);
      expect(minds.solid).toBe(true);
    }
    leave(s, T(3, 2, 4, 0), 'right');
    s.step(60);
    expect(minds.solid).toBe(true);
    // A bolt at the statue on the right turns its head to him.
    goto(s, T(3, 2, 4, 0), 'right', 5);
    s.press('ranged');
    s.step(20);
    goto(s, T(3, 2, 3, 3), 'down', 1);
    expect(walkUntil(s, 'down', cellIs(s, T(3, 2, 3, 6)))).toBe(true);
    s.step(3, WALK.left);
    expect(walkUntil(s, 'left', cellIs(s, T(3, 2, 2, 6)))).toBe(true);
    take(s, 'left');
    expect(g.save.fragments).toBe(1);
    // And out again, long after.
    s.step(600);
    expect(minds.solid).toBe(false);
  });

  it.each([['Choirmaster', 'd08_f1', 'entrance', T(2, 0, 4, 3), 'd08_choirmaster'], ['Veilkeeper', 'd08_f3', 'f3_down', T(3, 1, 4, 8), 'd08_veilkeeper']] as const)('%s AI: 30 s with the player standing still', (_, map, spawn, cell, boss) => {
    const s = start(map, spawn);
    const g = s.g;
    s.place(cell[0], cell[1]);
    let minHp = g.save.hp;
    let died = false;
    for (let f = 0; f < 30 * 60; f++) {
      s.step(1);
      minHp = Math.min(minHp, g.save.hp);
      died ||= g.mode === 'gameover';
      if (f === 3 * 60) {
        expect(died).toBe(false);
        expect(g.save.hp).toBeGreaterThan(0);
        expect(g.boss?.props.boss).toBe(boss);
      }
    }
    expect(died || minHp < 6).toBe(true);
  });
});
