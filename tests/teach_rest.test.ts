// Everything else explains itself as blocks and plates do: a thing answers the
// hand laid on it, a line in the floor runs from what is worked to what it
// works, a strange creature comes alone first, and a chest that waits is seen waiting.

import { describe, expect, it } from 'vitest';
import { BEHAVIORS, feel } from '../src/game/behaviors';
import { flagsOf, fromBehind } from '../src/game/looks';
import { castSpell } from '../src/game/spells';
import type { Actor } from '../src/game/types';
import { lineLit } from '../src/game/wires';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const dungeons = [...maps.keys()].filter((id) => /^d0\d/.test(id)).sort();
const open = (id: string): Sim => sim(maps, id, maps.get(id)!.entities.find((e) => e.type === 'spawn')!.id);
/** Into that room, at a tile of it. */
function enter(s: Sim, room: string, x: number, y: number): void {
  const r = s.g.rooms.find((o) => o.id === room)!;
  s.place(Math.round(r.x / TILE) + x + 1, Math.round(r.y / TILE) + y + 2);
  s.step(40);
  expect(s.g.room?.id).toBe(room);
}

describe('a hand laid on it', () => {
  it('gets an answer from everything that can be worked or stands in the way', () => {
    const dumb: string[] = [];
    const kinds = new Set<string>();
    for (const id of dungeons) {
      const { g } = open(id);
      for (const a of g.actors) {
        if (!a.solid || a.off || !['door', 'obstacle', 'switch', 'torch', 'turbine', 'conduit', 'mechanism'].includes(a.type)) continue;
        g.sfx.length = 0;
        a.d.felt = -9;
        kinds.add(a.type);
        if (!feel(a, g) || g.sfx.length === 0) dumb.push(`${id} ${a.type} ${a.id}`);
      }
    }
    expect(dumb).toEqual([]);
    for (const k of ['door', 'obstacle', 'switch', 'torch', 'turbine', 'conduit']) expect(kinds.has(k), k).toBe(true);
  });
});

describe('lines in the floor', () => {
  it('run unbroken from every crystal, torch and wheel to what it works in the same room', () => {
    const holes: string[] = [];
    let ends = 0;
    for (const id of dungeons) {
      const { g } = open(id);
      for (const w of g.lines.filter((l) => l.coil.type !== 'plate')) {
        for (const e of w.ends) {
          ends++;
          for (let n = 1; n < e.n; n++) if (!w.cells.some((c) => c.n === n)) holes.push(`${id} ${w.coil.id} -> ${e.id} at ${n}`);
        }
      }
    }
    expect(holes).toEqual([]);
    expect(ends).toBeGreaterThan(20);
  });
});

describe('a creature with a trick', () => {
  it('that comes later waits for something in its own room that is there from the start', () => {
    const bad: string[] = [];
    let waves = 0;
    for (const id of dungeons) {
      const { g } = open(id);
      for (const a of g.actors) {
        const waits = a.type === 'enemy' ? flagsOf(a.props.cond) : [];
        if (waits.length === 0) continue;
        waves++;
        if (!waits.every((f) => g.actors.some((o) => o !== a && o.room === a.room && (o.props.flag === f || f === `t.torch_${a.room}`) && String(o.props.cond ?? '') === ''))) bad.push(`${id} ${a.id} ${String(a.props.cond)}`);
      }
    }
    expect(bad).toEqual([]);
    expect(waves).toBeGreaterThan(8);
  });

  it('is one at first, and the shutter does not open between the first and the rest', () => {
    for (const [map, room, x, y] of [['d06_f2', 'r0_1', 3, 0], ['d08_f2', 'r2_0', 6, 3]] as const) {
      // (The Warded Cell has no shutter: its way back, south, is never shut. Only its key door is.)
      const free = map === 'd08_f2';
      const s = open(map);
      enter(s, room, x, y);
      s.step(40);
      const here = () => s.g.actors.filter((a) => a.type === 'enemy' && a.room === room && !a.off && !a.dead);
      const shut = s.g.actors.filter((a) => a.type === 'door' && a.room === room && a.props.lock === 'shutter');
      expect(here().length, map).toBe(1);
      if (free) expect(shut.length, map).toBe(0);
      else expect(shut.length, map).toBeGreaterThan(0);
      const back = (): boolean => {
        const o = s.g.rooms.find((q) => q.id === room)!;
        const ways = Array.from({ length: Math.round(o.w / TILE) }, (_, i) => [Math.round(o.x / TILE) + i, Math.round((o.y + o.h) / TILE) - 1] as const);
        return ways.some(([tx, ty]) => s.g.terrain(tx, ty) === TERRAIN.floor && !s.g.actors.some((a) => a.solid && !a.off && a.x < tx * TILE + TILE && a.x + a.w > tx * TILE && a.y < ty * TILE + TILE && a.y + a.h > ty * TILE));
      };
      if (free) expect(back(), 'the way back').toBe(true);
      expect(shut.every((d) => d.solid), map).toBe(true);
      s.g.sfx.length = 0;
      s.g.kill(here()[0]!);
      expect(here().length, map).toBe(2);
      for (let i = 0; i < 30; i++) {
        s.step(1);
        expect(shut.every((d) => d.solid), `${map} frame ${i}`).toBe(true);
        if (free) expect(back(), `the way back, frame ${i}`).toBe(true);
      }
      expect(s.g.sfx).not.toContain('open');
    }
  });
});

describe('a creature called up by a crystal', () => {
  it('stays when the crystal goes out again', () => {
    const s = open('d04_f2');
    enter(s, 'r0_2', 0, 5);
    const bats = s.g.actors.filter((a) => a.type === 'enemy' && a.room === 'r0_2');
    expect(bats.map((b) => b.off)).toEqual(bats.map(() => true));
    s.g.setFlag('t.bellows');
    s.step(2);
    expect(bats.some((b) => b.off)).toBe(false);
    s.g.setFlag('t.bellows', false);
    s.step(2);
    expect(bats.some((b) => b.off)).toBe(false);
  });
});

describe('a chest that waits', () => {
  it('is seen from the start, and a chain of it breaks with each foe', () => {
    const s = open('d01_f1');
    enter(s, 'r1_3', 3, 4);
    const b = s.g.actors.find((a) => a.type === 'bound' && a.room === 'r1_3')!;
    const chest = s.g.actors.find((a) => a.id === b.props.for)!;
    const seen = [Number(b.d.down)];
    expect([b.off, chest.off]).toEqual([false, true]);
    for (;;) {
      const foe = s.g.actors.find((a) => a.type === 'enemy' && a.room === 'r1_3' && a.props.flag && !a.off && !a.dead);
      if (!foe) break;
      s.g.kill(foe);
      s.step(20);
      seen.push(b.remove ? 99 : Number(b.d.down));
    }
    expect(seen).toEqual([0, 1, 2, 99]);
    expect(chest.off).toBe(false);
  });
});

describe('what the testers fell over', () => {
  const start = (id: string): Sim => { const s = open(id); s.g.cheats.invincible = true; for (const k of ['flame', 'frost', 'telekinesis', 'gale']) s.g.setFlag(`spell.${k}`); return s; };
  const by = (s: Sim, id: string): Actor => s.g.actors.find((a) => a.id === id)!;
  const cast = (s: Sim, id: string): void => { castSpell(s.g, id); };

  it('a key door opens to him who walks into it with the key, and to nobody else', () => {
    for (const keys of [0, 1]) {
      const s = start('d03_f1');
      const { g } = s;
      const door = by(s, 'r1_1_door_n');
      g.save.keys[g.dungeonId] = keys;
      s.place(Math.round(door.x / TILE), Math.round(door.y / TILE) + 1);
      g.p.facing = 'up';
      s.step(60, { x: 0, y: -1 });
      expect(door.solid, `${keys} keys`).toBe(keys === 0);
      expect(g.save.keys[g.dungeonId]).toBe(0);
    }
  });

  it('a chest he touches with his shoulder opens, and he turns to it', () => {
    const s = start('d03_f1');
    const c = s.g.actors.find((a) => a.type === 'chest' && !a.off && a.props.big !== true && s.g.terrainAtPx(a.x - 8, a.y + 8) === TERRAIN.floor)!;
    s.place(Math.round(c.x / TILE) - 1, Math.round(c.y / TILE));
    s.g.p.x = c.x - PLAYER.hitboxW;
    s.g.p.facing = 'down';
    s.press('interact');
    expect([s.g.p.facing, c.frame]).toEqual(['right', 1]);
  });

  it('a hand on a crystal does what a blow does', () => {
    const s = start('d01_f1');
    const c = s.g.actors.find((a) => a.type === 'switch' && !a.off)!;
    expect(c.frame).toBe(0);
    s.step(30);
    BEHAVIORS[c.type]!.interact!(c, s.g);
    s.step(2);
    expect(c.frame).toBe(1);
  });

  it('two torches: the light of one waits where the lines meet, and what both have done stays', () => {
    const s = start('d01_f1');
    const { g } = s;
    const lit = g.actors.filter((a) => a.type === 'torch' && a.props.flag === 'd01.braziers');
    expect(lit.length).toBeGreaterThan(1);
    enter(s, lit[0]!.room!, 6, 3);
    BEHAVIORS[lit[0]!.type]!.spell!(lit[0]!, g, 'flame');
    s.step(60);
    const line = g.lines.find((l) => l.coil === lit[0])!;
    const by = [...line.cells].sort((x, y) => x.n - y.n);
    const first = by[0]!;
    const last = by[by.length - 1]!;
    expect([lineLit(g, line, first), lineLit(g, line, last)]).toEqual([true, false]);
    for (const t of lit.slice(1)) BEHAVIORS[t.type]!.spell!(t, g, 'flame');
    s.step(60);
    expect(lineLit(g, line, last)).toBe(true);
    s.step(500);
    expect(lit.map((t) => t.d.lit)).toEqual(lit.map(() => true));
  });

  it('a bolt that Gale throws back finds the crystal beside the eye', () => {
    const s = start('d04_f2');
    const { g } = s;
    const eye = g.actors.find((a) => a.props.kind === 'd04_echo_eye' && !a.off)!;
    enter(s, eye.room!, 4, 13);
    const c = g.actors.find((a) => a.type === 'switch' && a.room === eye.room)!;
    g.p.x = eye.x + eye.w / 2 - 5;
    g.p.facing = 'up';
    for (let i = 0; i < 900 && c.frame === 0; i++) {
      if (g.shots.some((o) => o.team === 'enemy' && Math.abs(o.x - g.p.x - 5) < 12 && g.p.y - o.y > 0 && g.p.y - o.y < 40)) cast(s, 'gale');
      s.step(1);
    }
    expect(c.frame).toBe(1);
  });

  it('Telekinesis on a stone that has nowhere to go is refused, and the stone jolts', () => {
    const s = start('d03_f1');
    const { g } = s;
    const b = g.actors.find((a) => a.type === 'block' && !a.off)!;
    s.place(Math.round(b.x / TILE), Math.round(b.y / TILE) - 3);
    s.step(40);
    // Walled in on the side it would come to.
    b.x = g.rooms.find((r) => r.id === 'r0_2')!.x + 5 * TILE;
    const y = b.y;
    g.p.x = b.x + 3;
    g.p.y = b.y - 9;
    g.p.facing = 'down';
    g.sfx.length = 0;
    cast(s, 'telekinesis');
    s.step(30);
    expect(b.y).toBe(y);
    expect(g.sfx.some((x) => x === 'fizzle' || x === 'deny')).toBe(true);
  });

  it('chains answer Flame as they answer a hand: they hold', () => {
    const s = start('d01_f1');
    const { g } = s;
    const chain = g.actors.find((a) => a.type === 'bound' && !a.off)!;
    const seen: string[] = [];
    g.sfx.length = 0;
    BEHAVIORS[chain.type]!.spell!(chain, g, 'flame');
    seen.push(...g.sfx);
    expect(seen).toContain('rattle_big');
    s.step(60);
    expect(chain.off || chain.remove).toBeFalsy();
  });

  it('a door that is worked from the other side shows its back here, and its face there', () => {
    let backs = 0;
    for (const id of dungeons) {
      const { g } = open(id);
      for (const a of g.actors) {
        if (a.type !== 'door' || a.props.lock !== 'cond') continue;
        const other = g.actors.find((o) => o.twin === a)?.room ?? null;
        const sides = [fromBehind(a, g, a.room), fromBehind(a, g, other)];
        expect(sides[0] && sides[1], `${id} ${a.id}`).toBe(false);
        if (sides[0] || sides[1]) backs++;
      }
    }
    expect(backs).toBeGreaterThan(3);
  });
});
