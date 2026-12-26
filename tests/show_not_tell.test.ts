// Things explain themselves: the pause menu's hint row, words that only
// describe, answers to the wrong spell, looks at what has opened, wires, and
// the wand showing each new spell once by itself.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { GLANCE_TIME } from '../src/game/cues';
import { HINTS, SPELLS } from '../src/game/data';
import type { Game } from '../src/game/game';
import { beginLesson } from '../src/game/lesson';
import { doorSprite, flagsOf, lookOf, patchWarns } from '../src/game/looks';
import type { Actor } from '../src/game/types';
import { drawBarrier } from '../src/platform/gates';
import { signOf } from '../src/platform/render';
import { shippedMaps, sim, type Sim } from './helpers';

const drawnText = (g: Game): string[] => {
  const out: string[] = [];
  g.ui.draw(g, { time: 0.25, sprite: () => undefined, rect: () => undefined, text: (t: string) => void out.push(t) });
  return out;
};

const maps = shippedMaps();
const NAMES = /\b(Flame|Frost|Telekinesis|Gale|Lightning|Revelation|Blink|Rift|Echo)\b/;
const words = (g: Game): string => g.script.dialog?.pages.flat().join(' ') ?? '';
const rows = (s: Sim): string[] => s.g.ui.rows.map((i) => i.label);
const inRoom = (map: string, room: string): Sim => {
  const m = maps.get(map)!;
  const r = m.entities.find((e) => e.type === 'room' && e.id === room)!;
  const s = sim(maps, map, m.entities.find((e) => e.type === 'spawn')!.id);
  for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
    if (s.g.terrain(x, y) !== 0 || m.entities.some((e) => e.type !== 'room' && e.type !== 'trigger' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h)) continue;
    s.place(x, y);
    for (const a of s.g.actors) if (a.type === 'enemy' || a.type === 'boss') a.remove = true;
    s.step(60);
    s.skipText();
    return s;
  }
  throw new Error('no free floor');
};
const flat = (t: string): string => t.toUpperCase().replace(/\s+/g, ' ');
/** Everything the menu draws. */
const shown = (s: Sim): string => flat(drawnText(s.g).join(' '));
const pick = (s: Sim, label: string): void => {
  const at = rows(s).indexOf(label);
  expect(at, label).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 40 && s.g.ui.selected !== at; i++) {
    s.step(1, { x: 0, y: 1 });
    s.step(1);
  }
  s.press('interact');
  s.step(1);
};

describe('the hint row', () => {
  it('gives the nudge first and the answer second, and starts over next time', () => {
    const s = inRoom('d01_f1', Object.keys(HINTS.d01_f1!)[0]!);
    const [nudge, plain] = HINTS.d01_f1![s.g.room!.id]!;
    s.g.ui.open('pause');
    s.step(2);
    const row = (): { label: string; info?: string } => s.g.ui.rows.find((i) => i.label === 'HINT' || i.label === 'SHOW THE ANSWER')!;
    expect(row().info).not.toContain(nudge);
    pick(s, 'HINT');
    expect(row()).toMatchObject({ label: 'SHOW THE ANSWER', info: nudge });
    expect(shown(s)).toContain(flat(nudge!));
    // (The cursor has stayed on the row.)
    s.press('interact');
    s.step(1);
    expect(row()).toMatchObject({ label: 'HINT', info: plain });
    expect(shown(s)).toContain(flat(plain!));
    s.press('pause');
    s.step(2);
    expect(s.g.mode).toBe('play');
    s.press('pause');
    s.step(2);
    expect(row().info).not.toContain(nudge);
  });

  it('is not there where there is nothing to hint at', () => {
    const s = sim(maps, 'overworld', 'from_d01');
    s.g.ui.open('pause');
    s.step(2);
    expect(rows(s).length).toBeGreaterThan(3);
    expect(rows(s)).not.toContain('HINT');
  });

  it('every room with a puzzle, a gate or a guardian has one', () => {
    const missing: string[] = [];
    for (const m of maps.values()) {
      if (!/^(d0|cave_|veil_citadel)/.test(m.id)) continue;
      const list = m.entities.filter((e) => e.type === 'room');
      for (const e of m.entities) {
        const gate = ['switch', 'plate', 'torch', 'turbine', 'conduit', 'boss', 'raft', 'lesson', 'obstacle'].includes(e.type) && e.props.lit !== true;
        if (!gate) continue;
        const r = list.find((q) => e.x >= q.x && e.x < q.x + q.w && e.y >= q.y && e.y < q.y + q.h);
        if (!HINTS[m.id]?.[r?.id ?? '0']) missing.push(`${m.id}/${r?.id ?? 0} ${e.type}`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});

describe('words describe and never instruct', () => {
  it('no obstacle, door or sign of the shipped maps names a spell to use', () => {
    const bad: string[] = [];
    for (const m of maps.values()) for (const e of m.entities) for (const k of ['text', 'message', 'lockedText']) {
      const t = String(e.props[k] ?? '');
      if (e.type !== 'npc' && /\b(cast|use)\b.*\b(spell|Flame|Frost|Telekinesis|Gale|Lightning|Revelation|Blink|Rift|Echo)\b|\b\w+ spell can\b/i.test(t)) bad.push(`${m.id}/${e.id}: ${t}`);
    }
    expect(bad).toEqual([]);
  });

  it('an obstacle says what it is like, not what removes it', () => {
    const s = inRoom('d01_f1', Object.keys(HINTS.d01_f1!)[0]!);
    for (const weak of Object.keys(SPELLS)) {
      const a = s.g.spawn('obstacle', s.g.p.x, s.g.p.y - 14, { kind: 'barrier', weak });
      s.g.p.facing = 'up';
      s.press('interact');
      expect(words(s.g), weak).not.toBe('');
      expect(words(s.g), weak).not.toMatch(NAMES);
      s.skipText();
      a.remove = true;
      s.step(2);
    }
  });

  it('a fight raises signs, not words', () => {
    expect([signOf('GUARD'), signOf('A COPY'), signOf('EXPOSED')]).toEqual(['sign:guard', 'sign:no', 'sign:open']);
  });
});

describe('things answer', () => {
  const world = (): Sim => inRoom('d01_f1', Object.keys(HINTS.d01_f1!)[0]!);
  const blow = (spell: string | null) => ({ dmg: 1, kx: 0, ky: 0, spell, kind: spell ? 'spell' : 'melee' }) as never;

  it('the wrong spell makes an obstacle shiver, the right one plays its end and leaves the way clear', () => {
    const { g } = world();
    const a = g.spawn('obstacle', g.p.x + 32, g.p.y, { kind: 'roots', weak: 'flame', respawn: true });
    g.time += 1;
    g.fx.length = 0;
    g.hitActor(a, blow('gale'));
    expect(a.remove).toBe(false);
    // What is really drawn, not a picture nobody uses: it stands to one side, then to the other.
    const drawn = (o: Actor): { id: string; f: number; x: number }[] => {
      const out: { id: string; f: number; x: number }[] = [];
      drawBarrier(g, o, { sprite: (id: string, f: number, x: number) => out.push({ id, f, x }), rect: () => {}, tint: () => {} } as never);
      return out;
    };
    expect(drawn(a)[0]!.x).not.toBe(a.x);
    g.time += 1;
    expect(drawn(a)[0]!.x).toBe(a.x);
    expect(g.fx.length).toBeGreaterThan(0);
    g.hitActor(a, blow('flame'));
    expect(a.remove).toBe(true);
    const spent = g.actors.find((o) => o.type === 'spent')!;
    expect(spent.solid).toBe(false);
    const frames = new Set<number>();
    for (let i = 0; i < 40; i++, g.time += 1 / 30) for (const p of drawn(spent)) if (p.id === 'obstacle:roots') frames.add(p.f);
    expect(frames.size, 'it goes through its end').toBeGreaterThan(2);
    expect(drawn(spent), 'and nothing stays standing').toEqual([]);
  });

  it('metal and stone ring: the wrong blow clanks', () => {
    const { g } = world();
    const a = g.spawn('conduit', g.p.x + 32, g.p.y, { flag: 't.x' });
    g.time += 1;
    g.sfx.length = 0;
    g.hitActor(a, blow(null));
    expect(g.sfx).toContain('clang');
    expect(g.fx.some((f) => f.sprite === 'fx:clank')).toBe(true);
    expect(g.flag('t.x')).toBe(false);
  });

  it('every coil that powers something on its map has a wire, and the ground it holds up warns before it goes', () => {
    let wires = 0;
    let warned = 0;
    for (const m of maps.values()) {
      const coils = m.entities.filter((e) => e.type === 'conduit');
      if (coils.length === 0) continue;
      const { g } = sim(maps, m.id, m.entities.find((e) => e.type === 'spawn')!.id);
      for (const w of g.wires) {
        wires++;
        for (const c of w.cells) expect(c.mask, `${m.id} ${w.flag}`).toBeGreaterThan(0);
      }
      for (const p of g.actors.filter((a) => a.type === 'patch')) {
        const coil = g.actors.find((a) => a.type === 'conduit' && Number(a.props.timer ?? 0) > 0 && flagsOf(p.props.cond).includes(String(a.props.flag)));
        if (!coil) continue;
        g.setFlag(String(coil.props.flag));
        coil.d.mine = true;
        coil.d.left = 5;
        expect(patchWarns(g, p)).toBe(false);
        coil.d.left = 1;
        expect(patchWarns(g, p)).toBe(true);
        warned++;
        g.setFlag(String(coil.props.flag), false);
      }
    }
    expect(wires).toBeGreaterThan(5);
    expect(warned).toBeGreaterThan(0);
  });

  it('a door with a saw and a coil shows both, each with its own line along the floor, and each lights for itself', () => {
    const { g } = sim(maps, 'd05_f2', maps.get('d05_f2')!.entities.find((e) => e.type === 'spawn')!.id);
    const door = g.actors.find((a) => a.id === 'gate_reg')!;
    const [chain] = g.chains;
    expect(g.chains).toHaveLength(1);
    expect(chain!.coil.id).toBe('regulator');
    const wire = g.wires.find((w) => w.flag === 't.d05_regp')!;
    // Both end in the cell in front of the door.
    const front = [Math.round(door.x / 16), Math.round(door.y / 16) - 1];
    for (const w of [chain!, wire]) expect(w.cells.some((c) => c.x === front[0] && c.y === front[1] && (c.mask & 4) !== 0)).toBe(true);
    const seen = (): number => lookOf(door, g)!.frame;
    expect(lookOf(door, g)!.id).toBe('door:cond:mechanism+conduit');
    const rest = seen();
    g.setFlag('t.d05_reg');
    const ice = seen();
    g.setFlag('t.d05_reg', false);
    g.setFlag('t.d05_regp');
    const live = seen();
    g.setFlag('t.d05_reg');
    expect(new Set([rest, ice, live, seen()]).size).toBe(4);
  });

  it('a look at a door out of view takes under a second, is never taken in a fight, and a button cuts it short', () => {
    expect(GLANCE_TIME).toBeLessThan(1);
    const setup = (foe: boolean): Sim => {
      const m = [...maps.values()].find((q) => q.id === 'd03_f1')!;
      const s = sim(maps, m.id, 'entrance');
      s.place(17, 5);
      s.step(60);
      s.skipText();
      for (const a of s.g.actors) if (a.type === 'boss' || a.type === 'enemy') a.remove = true;
      s.step(5);
      s.skipText();
      if (foe) s.g.spawn('enemy', 240, 60, { kind: 'dusk_bat' });
      s.g.setFlag('d03.burrower');
      s.step(2);
      return s;
    };
    const s = setup(false);
    expect(s.g.cues.glance?.target.id).toBe('r0_0_door_s0');
    s.step(Math.ceil(GLANCE_TIME * 60) + 1);
    expect(s.g.cues.glance).toBeNull();
    const t = setup(false);
    t.press('melee');
    expect(t.g.cues.glance).toBeNull();
    const hostile = setup(true);
    if (hostile.g.hostiles(hostile.g.room!.id) > 0) expect(hostile.g.cues.glance).toBeNull();
    else throw new Error('no foe in the room');
  });

  it('a conditional door shows its device', () => {
    const g = sim(maps, 'd01_f1', 'entrance').g;
    const d = g.actors.find((a) => a.type === 'door' && String(a.props.cond).includes('kindle'))!;
    expect(doorSprite(d, g)).toBe('door:cond:torch');
  });
});

describe('the wand shows each new spell once', () => {
  const where: [string, string, string][] = [];
  for (const m of maps.values()) for (const e of m.entities) {
    const item = String(e.props.item ?? e.props.drop ?? '');
    if (!/^d0/.test(m.id) || !item.startsWith('spell:')) continue;
    const r = m.entities.find((q) => q.type === 'room' && e.x >= q.x && e.x < q.x + q.w && e.y >= q.y && e.y < q.y + q.h)!;
    where.push([m.id, r.id, item.slice(6)]);
  }
  it('there is one place for each of the eight', () => expect(where.map((w) => w[2]).sort()).toEqual(Object.keys(SPELLS).sort()));

  const lesson = (map: string, room: string, spell: string): Sim => {
    const s = inRoom(map, room);
    // (Where he stands when he opens the chest.)
    const chest = s.g.actors.find((a) => a.type === 'chest' && a.props.item === `spell:${spell}`);
    if (chest) s.place(chest.x / TILE, chest.y / TILE + 1);
    s.g.grant(`spell:${spell}`);
    s.g.run([['lesson', spell]]);
    s.step(1);
    expect(s.g.script.lesson, `${map}/${room}`).not.toBeNull();
    return s;
  };
  it.each(where)('%s %s: %s', (map, room, spell) => {
    const s = lesson(map, room, spell);
    const { g } = s;
    const before = g.actors.length;
    const did: boolean[] = [];
    const gone = new Set<Actor>();
    const x0 = g.p.x;
    let start = '';
    for (let i = 0; i < 60 * 12 && g.script.active; i++) {
      s.step(1);
      if (g.script.lesson?.stage === 'raise') {
        start = `${g.p.x},${g.p.y}`;
        for (const a of g.actors) if (a.type === 'obstacle') gone.add(a);
      }
      if (g.script.lesson?.stage !== 'watch') continue;
      did.push(
        spell === 'frost' ? g.ice.size > 0
          : spell === 'revelation' ? g.revealT > 0
          : spell === 'echo' ? g.echo !== null && g.p.attackT > 0
          : spell === 'blink' ? `${g.p.x},${g.p.y}` !== start
          : spell === 'telekinesis' ? g.actors.some((a) => a.type === 'block' && a.d.moving === true)
          : spell === 'lightning' ? g.wires.some((w) => g.flag(w.flag)) || g.actors.some((a) => a.type === 'conduit' && g.flag(String(a.props.flag)))
          : [...gone].some((a) => a.remove),
      );
    }
    expect(g.script.active, 'it ends').toBe(false);
    expect(did.some(Boolean), 'the spell did something').toBe(true);
    expect(g.echo).toBeNull();
    expect(g.phase).toBe('a');
    expect(g.revealT).toBeLessThanOrEqual(0);
    expect(g.flag('t.lesson')).toBe(false);
    expect(g.p.cd[spell] ?? 0).toBe(0);
    expect(g.terrainAtPx(g.p.x + 5, g.p.y + 4)).toBe(0);
    expect(Math.abs(before - g.actors.length)).toBeLessThan(12);
    expect(Number.isFinite(x0)).toBe(true);
  });

  it.each(where)('%s %s: %s can be cut short', (map, room, spell) => {
    const s = lesson(map, room, spell);
    s.step(20);
    s.press('interact');
    expect(s.g.script.lesson).toBeNull();
    expect(s.g.script.active).toBe(false);
    expect(s.g.flag('t.lesson')).toBe(false);
    expect(s.g.phase).toBe('a');
    expect(s.g.terrainAtPx(s.g.p.x + 5, s.g.p.y + 4)).toBe(0);
  });

  it('casting nothing at all needs a known spell', () => {
    const s = inRoom('d01_f1', Object.keys(HINTS.d01_f1!)[0]!);
    expect(beginLesson(s.g, 'no_such_spell')).toBeNull();
    expect(TILE).toBe(16);
  });
});
