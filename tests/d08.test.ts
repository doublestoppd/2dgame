// D08 Fractured Temple: loads, every room can be entered, the critical path
// works with the real mechanics, bosses behave, key doors match keys.
// Run `npm run build:maps` first (reads public/maps).

import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import type { Facing } from '../src/core/movement';
import { acquireSpell, hasSpell, isDungeonComplete, relicCount } from '../src/core/progression';
import '../src/game/bosses/d08_betweenwalker';
import '../src/game/bosses/d08_veilkeeper';
import { DUNGEONS, ENEMIES, SCRIPTS } from '../src/game/data';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { wrapText } from '../src/platform/pixelFont';
import { shippedMaps, sim, type Sim } from './helpers';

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
  expect(s.g.phase).toBe('a');
}

describe('D08 Fractured Temple', () => {
  it('has its data: dungeon entry, enemies, scripts, sprites', () => {
    expect(DUNGEONS.find((d) => d.id === 'd08')?.spell).toBe('rift');
    const mine = Object.keys(ENEMIES).filter((k) => k.startsWith('d08_'));
    expect(mine.length).toBeGreaterThanOrEqual(4);
    expect(mine.length).toBeLessThanOrEqual(6);
    for (const k of mine) {
      expect(ENEMIES[k]!.hp).toBeGreaterThanOrEqual(5);
      expect(ENEMIES[k]!.hp).toBeLessThanOrEqual(12);
      // Half a heart by touch or shot; only a heavy slam costs a full heart.
      expect(ENEMIES[k]!.dmg).toBe(1);
      expect(ENEMIES[k]!.slam ?? 1).toBeLessThanOrEqual(2);
    }
    expect(SCRIPTS.boss_down_d08).toBeDefined();
    expect(SCRIPTS.relic_d08).toBeDefined();
    for (const id of ['boss:d08_betweenwalker', 'boss:d08_veilkeeper']) {
      const spr = ASCII_SPRITES[id]!;
      expect(spr.frames.length).toBe(3);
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
            if (id === 'd08_f1') expect(e.props.phase).toBeUndefined();
          }
          if (['bosskey', 'map', 'compass'].includes(String(e.props.item))) {
            expect(e.props.hidden).toBeUndefined();
            expect(e.props.phase).toBeUndefined();
          }
        }
        if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], String(e.props.kind)).toBeDefined();
        if (e.type === 'sign') {
          expect(String(e.props.text)).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
        }
        // Nothing in this dungeon may lean on the sibling spell.
        expect(JSON.stringify(e.props)).not.toContain('blink');
      }
    }
    expect(doors).toBe(6);
    expect(keyItems).toBe(doors);
    expect(rooms).toBeGreaterThanOrEqual(18);
    expect(rooms).toBeLessThanOrEqual(26);
    for (const need of ['bosskey', 'map', 'compass', 'fragment', 'ring:protection']) expect(items.filter((i) => i === need).length, need).toBe(1);
    const all = FLOORS.flatMap((id) => maps.get(id)!.entities);
    expect(all.filter((e) => e.type === 'sign').length).toBeGreaterThanOrEqual(4);
    expect(all.filter((e) => e.type === 'rest').length).toBe(1);
    expect(all.filter((e) => e.type === 'boss' && e.props.dungeon === 'd08' && e.props.flag === 'd08.boss').length).toBe(1);
    expect(all.filter((e) => e.type === 'boss' && !e.props.dungeon && e.props.drop === 'spell:rift').length).toBe(1);
    expect(all.filter((e) => e.type === 'relic' && e.props.dungeon === 'd08').length).toBe(1);
    expect(all.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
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
        const things = inside.filter((e) => ['enemy', 'boss', 'chest', 'sign', 'plate', 'block', 'conduit', 'rest', 'relic', 'transition', 'obstacle', 'patch'].includes(e.type));
        expect(things.length, `${id} ${String(r.props.name)} has something in it`).toBeGreaterThanOrEqual(1);
        expect(special + inside.filter((e) => e.type === 'patch').length, `${id} ${String(r.props.name)} is not a bare rectangle`).toBeGreaterThanOrEqual(2);
        const purpose = things.some((e) => e.type === 'boss') ? 'boss' : things.some((e) => ['plate', 'block', 'conduit', 'patch', 'obstacle'].includes(e.type)) ? 'puzzle'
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
    expect(kinds.puzzle).toBeGreaterThanOrEqual(8);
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
    // Floor 2, Weighing Room: same from the far (east) bank and from the bridge.
    s = start('d08_f2', 'f2_down');
    g = s.g;
    goto(s, T(0, 1, 1, 3), 'right');
    cast(s, 'telekinesis', 'right');
    s.step(70);
    expect(g.flag('t.f2_weigh')).toBe(true);
    for (let ry = 0; ry < 7; ry++) {
      for (let rx = 3; rx < 8; rx++) {
        const cell = T(0, 1, rx, ry);
        if (terrain(s, cell) !== TERRAIN.floor || g.blocked(cell[0] * TILE + 3, cell[1] * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
        for (const f of facings) {
          goto(s, cell, f, 2);
          cast(s, 'telekinesis', f);
          s.step(30);
          expect(g.flag('t.f2_weigh'), `pulled off from ${rx},${ry} facing ${f}`).toBe(true);
        }
      }
    }
    // Fuzz: random pushes and Telekinesis casts from random cells; the block stays inside its room.
    let seed = 7;
    const rnd = (n: number): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
      return (seed >>> 9) % n;
    };
    const cases: [string, string, [number, number], string, boolean][] = [
      ['d08_f1', 'entrance', [0, 1], '', false],
      ['d08_f2', 'f2_down', [0, 1], '', false],
      ['d08_f3', 'f3_down', [0, 1], 'f3_block', true],
    ];
    for (const [mapId, spawn, room, blockId, far] of cases) {
      s = start(mapId, spawn);
      g = s.g;
      if (far) {
        g.phase = 'b';
        g.flagVer++;
        s.step(2);
      }
      const block = blockId ? actor(s, blockId) : g.actors.find((o) => o.type === 'block')!;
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

  it('Frozen Moment with real inputs and real cooldowns: peek, shift back, freeze, step on, shift, walk through', () => {
    const s = start('d08_f3', 'f3_down');
    const g = s.g;
    g.save.progress = acquireSpell(g.save.progress, 'rift');
    // Stand on the near bank under the gap (column 6), facing the channel. No cooldown resets from here on.
    s.place(...T(1, 0, 6, 4));
    g.p.facing = 'up';
    s.step(30);
    const hp = g.save.hp;
    const pressSpell = (id: string): void => {
      g.save.spell = id;
      for (let i = 0; i < 400 && (g.p.cd[id] ?? 0) > 0; i++) s.step(1);
      s.press('spell');
    };
    const t0 = g.time;
    pressSpell('rift'); // peek: the gap shows in the far world
    expect(g.phase).toBe('b');
    expect(terrain(s, T(1, 0, 6, 1))).toBe(TERRAIN.floor);
    pressSpell('rift'); // back: only here can the water freeze
    expect(g.phase).toBe('a');
    pressSpell('frost');
    for (let i = 0; i < 60 && terrain(s, T(1, 0, 6, 2)) !== TERRAIN.ice; i++) s.step(1);
    const frozenAt = g.time;
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.ice);
    // Walk onto the ice (two cells deep) and stop on the far cell.
    for (let i = 0; i < 200 && Math.floor((g.p.y + 4) / TILE) > T(1, 0, 6, 2)[1]; i++) s.step(1, { x: 0, y: -1 });
    s.step(1);
    expect(Math.floor((g.p.y + 4) / TILE)).toBe(T(1, 0, 6, 2)[1]);
    pressSpell('rift'); // waits out the 2 s cooldown of the shift back
    expect(g.phase).toBe('b');
    expect(g.p.fallT).toBe(0);
    for (let i = 0; i < 200 && !g.flag('t.f3_thaw'); i++) s.step(1, { x: 0, y: -1 });
    expect(g.flag('t.f3_thaw')).toBe(true);
    expect(g.p.fallT).toBe(0);
    expect(g.save.hp).toBe(hp);
    // Comfortable: the whole crossing used well under the 8 s the ice lasts.
    expect(g.time - frozenAt).toBeLessThan(5);
    expect(g.time - t0).toBeLessThan(12);
    // And if the player dawdles on the ice until it melts, the fall is free and lands on the near bank.
    const s2 = start('d08_f3', 'f3_down');
    s2.g.save.progress = acquireSpell(s2.g.save.progress, 'rift');
    s2.place(...T(1, 0, 6, 4));
    s2.g.p.facing = 'up';
    s2.step(30);
    s2.g.save.spell = 'frost';
    s2.press('spell');
    s2.step(40);
    for (let i = 0; i < 200 && Math.floor((s2.g.p.y + 4) / TILE) > T(1, 0, 6, 2)[1]; i++) s2.step(1, { x: 0, y: -1 });
    s2.g.save.spell = 'rift';
    s2.press('spell');
    expect(s2.g.phase).toBe('b');
    s2.step(10 * 60);
    expect(s2.g.mode).toBe('play');
    expect(s2.g.save.hp).toBe(6);
    expect(Math.floor((s2.g.p.y + 4) / TILE)).toBeGreaterThanOrEqual(T(1, 0, 6, 4)[1]);
    s2.press('spell');
    expect(s2.g.phase).toBe('a');
  });

  it('every room on every floor can be entered, in both phases', () => {
    for (const id of FLOORS) {
      for (const phase of ['a', 'b'] as const) {
        const s = start(id, id === 'd08_f1' ? 'entrance' : id === 'd08_f2' ? 'f2_down' : 'f3_down');
        expect(s.g.map.id).toBe(id);
        s.g.phase = phase;
        s.g.flagVer++;
        s.step(2);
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
          s.step(60);
          if (s.g.mode === 'play' && !s.g.script.active) expect(s.g.room?.id, `${id} ${r.id}`).toBe(r.id);
          s.skipText();
          if (s.g.mode !== 'play') s.g.respawn();
        }
      }
    }
  });

  it('critical path: keys, puzzles, Betweenwalker, Rift rooms, Veilkeeper, relic, re-entry', () => {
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

    // Drowned Cell: Frost makes a path over the current to the map.
    goto(s, T(0, 2, 4, 1), 'down');
    expect(terrain(s, T(0, 2, 4, 3))).toBe(TERRAIN.current);
    cast(s, 'frost', 'down');
    s.step(45);
    for (const ry of [2, 3, 4]) expect(terrain(s, T(0, 2, 4, ry))).toBe(TERRAIN.ice);
    goto(s, T(0, 2, 3, 5), 'down');
    interact(s);
    expect(g.flags.has('dmap.d08')).toBe(true);

    // Door 1 (Hall of Echoes, east).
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

    // Door 2 (Lantern Court, north), then the stairs.
    unlock(s, T(2, 1, 4, 0), 'up', 'r2_1_door_n', 0);
    useStairs(s, T(2, 0, 3, 2), 'd08_f2');

    // ------------------------------------------------------------ floor 2
    // Weighing Room: Telekinesis pulls the heavy block onto the plate.
    goto(s, T(0, 1, 1, 3), 'right');
    expect(terrain(s, T(0, 1, 4, 5))).toBe(TERRAIN.pit);
    cast(s, 'telekinesis', 'right');
    s.step(70);
    expect(g.flag('t.f2_weigh')).toBe(true);
    expect(terrain(s, T(0, 1, 4, 5))).toBe(TERRAIN.floor);
    goto(s, T(0, 1, 7, 2), 'up');
    interact(s);
    expect(keys(s)).toBe(1);

    // Door 3 (Chapel, north) leads to the miniboss.
    unlock(s, T(1, 2, 4, 0), 'up', 'r1_2_door_n', 0);
    const seal = actor(s, 'r1_1_door_e');
    goto(s, T(1, 1, 4, 5), 'up');
    expect(seal.solid).toBe(true);
    const walker = actor(s, 'miniboss');
    expect(g.boss).toBe(walker);
    expect(hasSpell(g.save.progress, 'rift')).toBe(false);
    // Between the worlds it cannot be hurt at all.
    for (let i = 0; i < 200 && walker.state !== 'between'; i++) s.step(1);
    expect(walker.state).toBe('between');
    const full = walker.hp;
    walker.inv = 0;
    g.hitActor(walker, MELEE);
    g.hitActor(walker, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    expect(walker.hp).toBe(full);
    // Intended loop: wait until it has lunged and is spent, then strike.
    for (let i = 0; i < 6000 && !walker.dead; i++) {
      g.p.inv = 999;
      if (walker.state === 'tired') {
        walker.inv = 0;
        const before = walker.hp;
        // (Once it has lost a quarter of its health in one opening it braces, and the next blows glance off.)
        const braced = g.bossBraced(walker);
        g.hitActor(walker, MELEE);
        if (braced) expect(walker.hp).toBe(before);
        else expect(walker.hp).toBeLessThan(before);
        s.step(25);
      } else s.step(1);
    }
    expect(walker.dead).toBe(true);
    s.skipText();
    expect(g.flags.has('d08.miniboss')).toBe(true);
    expect(hasSpell(g.save.progress, 'rift')).toBe(true);
    s.step(3);
    expect(seal.solid).toBe(false);

    // First Step: the bridge is whole only in the far world.
    goto(s, T(3, 1, 1, 3), 'right');
    expect(g.phase).toBe('a');
    expect(terrain(s, T(3, 1, 2, 3))).toBe(TERRAIN.pit);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    expect(terrain(s, T(3, 1, 2, 3))).toBe(TERRAIN.floor);
    expect(terrain(s, T(3, 1, 3, 3))).toBe(TERRAIN.floor);
    // Standing on the bridge, shifting back is refused (never dropped in a pit).
    goto(s, T(3, 1, 2, 3), 'right', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    expect(g.p.fallT).toBe(0);

    // Twin Hall: walls of each world; key 4 only exists in the far world.
    goto(s, T(3, 0, 4, 5), 'up');
    expect(terrain(s, T(3, 0, 0, 4))).toBe(TERRAIN.floor);
    expect(terrain(s, T(3, 0, 0, 1))).toBe(TERRAIN.solid);
    const farKey = actor(s, 'f2_key_b');
    expect(farKey.off).toBe(false);
    goto(s, T(3, 0, 2, 2), 'up', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    expect(terrain(s, T(3, 0, 0, 4))).toBe(TERRAIN.solid);
    expect(terrain(s, T(3, 0, 0, 1))).toBe(TERRAIN.floor);
    s.step(2);
    expect(farKey.off).toBe(true);
    // Standing where a far-world wall would be: the spell fizzles.
    goto(s, T(3, 0, 1, 1), 'up', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    goto(s, T(3, 0, 1, 0), 'left', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    s.step(2);
    interact(s);
    expect(keys(s)).toBe(1);

    // Warded Cell: wardens are untouchable in our world.
    goto(s, T(2, 0, 6, 6), 'up', 60);
    const shutter = actor(s, 'r2_0_door_e');
    expect(shutter.solid).toBe(true);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    const wards = ['ward1', 'ward2', 'ward3'].map((id) => actor(s, id));
    for (const w of wards) {
      const hp = w.hp;
      w.inv = 0;
      g.hitActor(w, MELEE);
      expect(w.hp).toBe(hp);
    }
    goto(s, T(2, 0, 6, 6), 'up', 1);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    for (const w of wards) {
      for (let i = 0; i < 20 && !w.dead; i++) {
        w.inv = 0;
        g.hitActor(w, MELEE);
      }
      expect(w.dead).toBe(true);
    }
    s.step(5);
    expect(shutter.solid).toBe(false);
    for (const f of ['d08.ward1', 'd08.ward2', 'd08.ward3']) expect(g.flags.has(f)).toBe(true);

    // Door 4 (Warded Cell, west), then the stairs.
    unlock(s, T(2, 0, 0, 3), 'left', 'r2_0_door_w', 0);
    useStairs(s, T(1, 0, 2, 3), 'd08_f3');

    // ------------------------------------------------------------ floor 3
    // Hall of Weights: the block exists only in the far world.
    goto(s, T(0, 1, 2, 5), 'up');
    const block = actor(s, 'f3_block');
    expect(block.off).toBe(true);
    cast(s, 'telekinesis', 'up');
    s.step(40);
    expect(g.flag('t.f3_weigh')).toBe(false);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    expect(block.off).toBe(false);
    cast(s, 'telekinesis', 'up');
    s.step(70);
    expect(g.flag('t.f3_weigh')).toBe(true);
    expect(terrain(s, T(0, 1, 6, 2))).toBe(TERRAIN.floor);
    expect(terrain(s, T(0, 1, 6, 1))).toBe(TERRAIN.solid);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    expect(terrain(s, T(0, 1, 6, 1))).toBe(TERRAIN.floor);
    expect(terrain(s, T(0, 1, 6, 2))).toBe(TERRAIN.floor);
    goto(s, T(0, 1, 1, 0), 'left');
    interact(s);
    expect(keys(s)).toBe(1);

    // Door 5 (Sundered Nave, north).
    unlock(s, T(1, 2, 4, 0), 'up', 'r1_2_door_n', 0);

    // Crossing of Storms: the conduit is walled in, in our world only.
    goto(s, T(1, 1, 2, 5), 'up');
    cast(s, 'lightning', 'up');
    s.step(3);
    expect(g.flags.has('d08.f3_power')).toBe(false);
    expect(terrain(s, T(1, 1, 5, 3))).toBe(TERRAIN.pit);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    cast(s, 'lightning', 'up');
    s.step(3);
    expect(g.flags.has('d08.f3_power')).toBe(true);
    expect(terrain(s, T(1, 1, 5, 3))).toBe(TERRAIN.floor);
    expect(terrain(s, T(1, 1, 6, 3))).toBe(TERRAIN.floor);

    // Frozen Moment: void in the far world (cannot freeze), wall in ours.
    // The far wall has a gap only in the far world, above column 6.
    goto(s, T(1, 0, 6, 4), 'up');
    expect(g.phase).toBe('b');
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.pit);
    expect(terrain(s, T(1, 0, 6, 1))).toBe(TERRAIN.floor);
    for (const rx of [0, 1, 2, 3, 4, 5, 7]) expect(terrain(s, T(1, 0, rx, 1))).toBe(TERRAIN.solid);
    cast(s, 'frost', 'up');
    s.step(40);
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.pit);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.current);
    for (let rx = 0; rx < 8; rx++) expect(terrain(s, T(1, 0, rx, 1))).toBe(TERRAIN.solid);
    cast(s, 'frost', 'up');
    s.step(40);
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.ice);
    expect(terrain(s, T(1, 0, 6, 2))).toBe(TERRAIN.ice);
    goto(s, T(1, 0, 6, 2), 'up', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    expect(g.p.fallT).toBe(0);
    expect(terrain(s, T(1, 0, 6, 1))).toBe(TERRAIN.floor);
    // Really walk north through the gap: it opens straight onto the plate
    // that latches the bridge back, so the way home cannot be missed.
    expect(g.flag('t.f3_thaw')).toBe(false);
    for (let i = 0; i < 120 && !g.flag('t.f3_thaw'); i++) s.step(1, { x: 0, y: -1 });
    expect(g.flag('t.f3_thaw')).toBe(true);
    expect(g.p.fallT).toBe(0);
    // Once the ice has melted the bridge is what remains.
    expect(terrain(s, T(1, 0, 6, 2))).toBe(TERRAIN.ice);
    s.step(9 * 60);
    expect(terrain(s, T(1, 0, 6, 2))).toBe(TERRAIN.floor);
    expect(terrain(s, T(1, 0, 6, 3))).toBe(TERRAIN.floor);
    goto(s, T(1, 0, 1, 0), 'left', 5);
    interact(s);
    expect(keys(s)).toBe(1);
    // In our world the far bank is closed, but the shift back always works there.
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    expect(terrain(s, T(1, 0, 6, 1))).toBe(TERRAIN.solid);
    expect(terrain(s, T(1, 0, 6, 2))).toBe(TERRAIN.floor);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    // Really walk home over the latched bridge.
    goto(s, T(1, 0, 6, 0), 'down', 5);
    for (let i = 0; i < 80; i++) s.step(1, { x: 0, y: 1 });
    expect(g.p.fallT).toBe(0);
    expect(Math.floor((g.p.y + 4) / TILE)).toBeGreaterThanOrEqual(T(1, 0, 6, 4)[1]);

    // Door 6 (Gallery of Halves, north) and the gateway key.
    unlock(s, T(2, 1, 4, 0), 'up', 'r2_1_door_n', 0);
    goto(s, T(2, 0, 3, 4), 'up');
    interact(s);
    expect(g.flags.has('bosskey.d08')).toBe(true);
    // Optional ring: hidden AND only in the far world.
    const ring = actor(s, 'f3_ring');
    expect(g.phase).toBe('b');
    expect(ring.off).toBe(true);
    goto(s, T(2, 0, 1, 0), 'left', 5);
    cast(s, 'revelation');
    s.step(2);
    expect(ring.off).toBe(false);
    interact(s);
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
    const home = T(3, 1, 0, 12);
    goto(s, home, 'right', 120);
    const boss = actor(s, 'boss');
    expect(g.boss).toBe(boss);
    expect(boss.state).not.toBe('sleep');
    expect(boss.d.ph).toBe('b');
    // In our world (where every visit starts) nothing can hurt it.
    if (g.phase !== 'a') cast(s, 'rift');
    expect(g.phase).toBe('a');
    const bossFull = boss.hp;
    boss.inv = 0;
    g.hitActor(boss, MELEE);
    g.hitActor(boss, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    g.hitActor(boss, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
    expect(boss.hp).toBe(bossFull);
    let shifts = 0;
    for (let i = 0; i < 4000 && !boss.dead; i++) {
      goto(s, home, 'right', 0);
      if (boss.state === 'slip') {
        // Slipping away: untouchable.
        const hp = boss.hp;
        boss.inv = 0;
        g.hitActor(boss, MELEE);
        expect(boss.hp).toBe(hp);
        s.step(4);
      } else if (g.phase !== boss.d.ph) {
        const hp = boss.hp;
        boss.inv = 0;
        g.hitActor(boss, MELEE);
        expect(boss.hp).toBe(hp);
        cast(s, 'rift');
        expect(g.phase).toBe(boss.d.ph);
        shifts++;
      } else {
        boss.inv = 0;
        const hp = boss.hp;
        g.hitActor(boss, MELEE);
        expect(boss.hp).toBeLessThan(hp);
        s.step(12);
      }
    }
    expect(boss.dead).toBe(true);
    expect(shifts).toBeGreaterThanOrEqual(4);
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
    goto(s, T(0, 1, 1, 0), 'left');
    interact(s);
    expect(actor(s, 'f3_key_a').frame).toBe(1);
    const relic2 = actor(s, 'relic');
    s.place(Math.round(relic2.x / TILE), Math.round(relic2.y / TILE));
    s.step(40);
    s.skipText();
    expect(relicCount(DUNGEONS, g.save.progress)).toBe(relics);
    for (const d of ['r1_2_door_n', 'r2_1_door_n', 'r2_2_door_e']) expect(actor(s, d).solid).toBe(false);
    expect(terrain(s, T(1, 1, 5, 3))).toBe(TERRAIN.floor); // storm bridge is a permanent shortcut

    g.enterMap('d08_f2', 'f2_down');
    s.step(3);
    expect(g.actors.some((a) => a.type === 'boss')).toBe(false);
    for (const id of ['ward1', 'ward2', 'ward3']) expect(actor(s, id).dead).toBe(true);
    goto(s, T(0, 1, 7, 2), 'up');
    interact(s);
    for (const d of ['r1_2_door_n', 'r1_1_door_e', 'r2_0_door_w']) expect(actor(s, d).solid).toBe(false);

    g.enterMap('d08_f1', 'entrance');
    s.step(3);
    goto(s, T(3, 1, 7, 1), 'up');
    interact(s);
    for (const d of ['r1_1_door_e', 'r2_1_door_n']) expect(actor(s, d).solid).toBe(false);
    expect({ keys: keys(s), fragments: g.save.fragments, spells: g.save.progress.spells.length, rings: g.save.rings.length }).toEqual(snapshot);
    s = start('d08_f1', 'entrance');
    g = s.g;
    expect(keys(s)).toBe(0);
  });

  it('optional fragment: Rift opens the alcove, Flame clears the far-world roots', () => {
    const s = start('d08_f2', 'f2_down');
    const g = s.g;
    g.save.progress = acquireSpell(g.save.progress, 'rift');
    goto(s, T(3, 2, 3, 6), 'up');
    const roots = actor(s, 'f2_roots');
    expect(roots.off).toBe(true);
    expect(terrain(s, T(3, 2, 3, 5))).toBe(TERRAIN.solid);
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    s.step(2);
    expect(terrain(s, T(3, 2, 3, 5))).toBe(TERRAIN.floor);
    expect(roots.off).toBe(false);
    expect(roots.solid).toBe(true);
    cast(s, 'flame', 'up');
    s.step(3);
    expect(g.flags.has('gone.d08_f2.f2_roots')).toBe(true);
    expect(g.actor('f2_roots')).toBeUndefined();
    // Inside the alcove a shift back is allowed and can always be undone.
    goto(s, T(3, 2, 4, 4), 'up', 5);
    cast(s, 'rift');
    expect(g.phase).toBe('a');
    cast(s, 'rift');
    expect(g.phase).toBe('b');
    goto(s, T(3, 2, 5, 4), 'up', 5);
    interact(s);
    expect(g.save.fragments).toBe(1);
  });

  it('Betweenwalker AI: 30 s with the player standing still', () => {
    const s = start('d08_f2', 'f2_down');
    const g = s.g;
    s.place(...T(1, 1, 4, 3));
    let minHp = g.save.hp;
    let died = false;
    for (let f = 0; f < 30 * 60; f++) {
      s.step(1);
      minHp = Math.min(minHp, g.save.hp);
      died ||= g.mode === 'gameover';
      if (f === 3 * 60) {
        expect(died).toBe(false);
        expect(g.save.hp).toBeGreaterThan(0);
      }
    }
    expect(died || minHp < 6).toBe(true);
  });

  it('Veilkeeper AI: 30 s with the player standing still', () => {
    const s = start('d08_f3', 'f3_down');
    const g = s.g;
    s.place(...T(3, 1, 4, 8));
    let minHp = g.save.hp;
    let died = false;
    for (let f = 0; f < 30 * 60; f++) {
      s.step(1);
      minHp = Math.min(minHp, g.save.hp);
      died ||= g.mode === 'gameover';
      if (f === 3 * 60) {
        expect(died).toBe(false);
        expect(g.save.hp).toBeGreaterThan(0);
        expect(g.boss?.props.boss).toBe('d08_veilkeeper');
      }
    }
    expect(died || minHp < 6).toBe(true);
    // Without Rift the temple never leaves phase A and the boss never leaves B.
    expect(g.phase).toBe('a');
  });
});
