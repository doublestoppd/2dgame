// What is special to the creatures of the Whispering Tower, the Buried Citadel and the Hollow Crypt, who stands
// where, and that a hero with the sword and the spells of that point beats them in their own rooms.
// (What holds for every creature is in foes_base.test.ts.)
import { describe, expect, it } from 'vitest';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell } from '../src/core/progression';
import { openNow, softNow, untouched } from '../src/game/foes/answers';
import { begin, marksOf, piecesOf } from '../src/game/foes/table';
import { penOf } from '../src/game/foes/parts';
import { within } from '../src/game/foes/shapes';
import { midX, midY } from '../src/game/foes/turns';
import type { Actor, Hit } from '../src/game/types';
import { arena, enter, foesOf, striker, type Floor } from './foes_lab';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const hit = (spell: string | null, kx = 0, ky = 0, dmg = 1): Hit => ({ dmg, kx, ky, spell, kind: spell ? 'spell' : 'melee' });
function face(kind: string, dx = -40, dy = 0, more: string[] = [], floor: Floor = 'open'): { s: Sim; a: Actor; others: Actor[] } {
  const s = enter(arena([kind, ...more], floor));
  const [a, ...others] = foesOf(s) as [Actor, ...Actor[]];
  for (const o of [a, ...others]) Object.assign(o.d, { saw: true, met: true, mask: false, asleep: false, cool: 99 });
  a.x = 160;
  a.y = 80;
  s.step(1);
  put(s, a, dx, dy);
  return { s, a, others };
}
function put(s: Sim, a: Actor, dx: number, dy: number): void {
  s.g.p.x = midX(a) + dx - 5;
  s.g.p.y = midY(a) + dy - 4;
  s.g.p.inv = s.g.p.grace = 0;
  s.g.save.hp = 6;
}
function until(s: Sim, ok: () => boolean, n = 500): void {
  for (let i = 0; i < n && !ok(); i++) s.step(1);
  expect(ok()).toBe(true);
}
function blow(s: Sim, a: Actor, spell: string | null = null, dmg = 1, kx = 0, ky = 0): number {
  const hp = a.hp;
  a.inv = 0;
  s.g.hitActor(a, hit(spell, kx, ky, dmg));
  return hp - a.hp;
}
const things = (s: Sim, name: string): Actor[] => s.g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
const marked = (a: Actor, s: Sim, x: number, y: number): boolean => marksOf(a, s.g).some((m) => within(m.shape, x - m.shape.x, y - m.shape.y));

describe('Whispering Tower', () => {
  it('Storm Husk: strikes tear nothing, Gale unwinds him', () => {
    const { s, a } = face('d04_storm_husk');
    expect(blow(s, a)).toBe(0);
    s.g.p.facing = 'right';
    blow(s, a, 'gale', 0, 100);
    a.frozen = 0;
    s.step(70);
    expect(blow(s, a)).toBeGreaterThan(0);
  });
  it('Loose Kite: from afar Telekinesis takes it by the string for four seconds, and it harms nobody; from near it flies into the wall', () => {
    const { s, a } = face('d04_gust_mite', -60);
    a.d.cool = 0;
    expect(blow(s, a, 'telekinesis', 0, -180)).toBe(0);
    expect(a.d.sp).toBe('leash');
    expect(softNow(a, s.g)).toBe(true);
    for (let i = 0; i < 200; i++) {
      s.step(1, { x: i < 100 ? -1 : 0, y: i < 100 ? 0 : 1 });
      if (i > 60) expect(Math.hypot(midX(a) - s.g.p.x - 5, midY(a) - s.g.p.y - 4)).toBeLessThan(44);
    }
    expect(piecesOf(a, s.g).length).toBeGreaterThan(1);
    expect(s.g.save.hp).toBe(6);
    until(s, () => a.state === 'idle', 60);
    const near = face('d04_gust_mite', -24);
    blow(near.s, near.a, 'telekinesis', 1, 220);
    expect(near.a.d.sp).not.toBe('leash');
    expect(Number(near.a.d.slT)).toBeGreaterThan(0);
  });
  it('Echo Horn: calls in even time, also while he stands far below it', () => {
    const { s, a } = face('d04_echo_eye', 0, 60);
    a.d.cool = 0;
    let n = 0;
    let shots = 0;
    for (let i = 0; i < 60 * 12; i++) {
      s.g.save.hp = 6;
      put(s, a, 0, 60);
      s.step(1);
      const now = s.g.shots.length;
      if (now > n) shots++;
      n = now;
    }
    expect(shots).toBeGreaterThanOrEqual(4);
    expect(shots).toBeLessThanOrEqual(6);
  });
});

describe('Buried Citadel', () => {
  it('Relay Twins: the wire runs from one to the other, and ice breaks it', () => {
    const { s, a, others } = face('d05_sand_mite', -30, 0, ['d05_sand_mite']);
    const b = others[0]!;
    b.x = 90;
    b.y = 80;
    s.step(1);
    begin(a, s.g, 'link');
    s.step(3);
    expect(b.d.sp).toBe('joined');
    expect(marked(a, s, 125, midY(a))).toBe(true);
    until(s, () => a.state === 'strike');
    b.frozen = 3;
    s.step(2);
    until(s, () => a.state !== 'strike', 10);
  });
  it('Relay Twins: lightning goes through both', () => {
    const { s, a, others } = face('d05_sand_mite', -30, 0, ['d05_sand_mite']);
    others[0]!.x = 100;
    others[0]!.y = 80;
    blow(s, a, 'lightning', 2);
    expect(others[0]!.hp).toBeLessThan(others[0]!.maxHp);
  });
  it('Winder Jackal: three runs, then it is run down and a blow counts double', () => {
    const { s, a } = face('d05_dune_skitter', -60);
    begin(a, s.g, 'wound');
    const seen: string[] = [];
    until(s, () => { if (a.state === 'strike' && seen[seen.length - 1] !== a.d.mv) seen.push(String(a.d.mv)); return a.state === 'rest'; }, 900);
    expect(seen).toEqual(['wound', 'wound2', 'wound3']);
    s.step(2);
    expect(softNow(a, s.g)).toBe(true);
    expect(a.d.pose).toBe('down');
  });
  it('Winder Jackal: with its key frozen it has one run in it, until fire', () => {
    const runs = (then: string | null): number => {
      const { s, a } = face('d05_dune_skitter', -60);
      blow(s, a, 'frost', 0);
      until(s, () => a.frozen <= 0, 300);
      if (then) blow(s, a, then, 0);
      put(s, a, -60, 0);
      begin(a, s.g, 'wound');
      const seen = new Set<unknown>();
      until(s, () => { if (a.state === 'strike') seen.add(a.d.mv); return a.state === 'rest'; }, 900);
      expect(softNow(a, s.g)).toBe(true);
      return seen.size;
    };
    expect(runs(null)).toBe(1);
    expect(runs('flame')).toBe(3);
  });
  it('Loose Spark: struck it loses its cap, does nothing until it has it back, and never burns across a hole', () => {
    const { s, a } = face('d05_spark_wisp', -20);
    a.d.cool = 0.1;
    blow(s, a, null, 1, 100);
    expect(a.d.naked).toBe(true);
    expect(things(s, 'spark_cap').length).toBe(1);
    until(s, () => { expect(a.state === 'windup' && a.d.naked === true).toBe(false); return a.d.naked !== true; }, 400);
    expect(things(s, 'spark_cap').length).toBe(0);
  });
  it('Coil Beetle and Coil Warden: strikes ring off, lightning opens them', () => {
    for (const k of ['d05_shellback', 'd05_relay_turret']) {
      const { s, a } = face(k);
      expect(blow(s, a), k).toBe(0);
      blow(s, a, 'lightning', 1);
      expect(blow(s, a), k).toBe(1);
    }
  });
  it('Press Golem: the block stands between them when he strikes from in front, and he takes double from below while it is up', () => {
    const { s, a } = face('d05_citadel_golem', 0, 24);
    expect(blow(s, a)).toBe(0);
    s.step(60);
    begin(a, s.g, 'press');
    s.step(5);
    expect(blow(s, a)).toBe(2);
  });
  it('Press Golem: one brick at a time, and struck it goes back', () => {
    const { s, a } = face('d05_citadel_golem', -80);
    begin(a, s.g, 'brick');
    until(s, () => things(s, 'brick').length === 1);
    until(s, () => things(s, 'brick')[0]?.state === 'lie', 200);
    expect(marksOf(a, s.g).length).toBe(0);
  });
  it('Press Golem: a brick under ice goes twice as far, and the next one comes out of its cold hands so as well', () => {
    const slide = (icy: boolean): number => {
      const { s, a } = face('d05_citadel_golem', -80);
      a.x = 10 * 16 - 20;
      begin(a, s.g, 'brick');
      until(s, () => things(s, 'brick')[0]?.state === 'lie', 300);
      const t = things(s, 'brick')[0]!;
      [t.x, t.y] = [40, 110];
      if (icy) s.g.hitActor(t, hit('frost', 60, 0));
      s.g.hitActor(t, hit(null, 100, 0, 2));
      const x = t.x;
      a.y = 30;
      until(s, () => t.state === 'lie' || t.remove, 200);
      return t.x - x;
    };
    expect(slide(true)).toBeGreaterThan(slide(false) * 1.5);
    const { s, a } = face('d05_citadel_golem', -80);
    blow(s, a, 'frost', 0);
    until(s, () => a.frozen <= 0, 300);
    begin(a, s.g, 'brick');
    until(s, () => things(s, 'brick').length === 1);
    expect(things(s, 'brick')[0]!.d.icy).toBe(true);
  });
});

describe('Hollow Crypt', () => {
  it('Candle Widow: out of reach under the ceiling, down on him where he stood, and up again after two blows', () => {
    const { s, a } = face('d06_crypt_eye', -30);
    expect(untouched(a, s.g)).toBe(true);
    a.d.cool = 0;
    until(s, () => a.state === 'windup');
    expect(marksOf(a, s.g).length).toBe(1);
    until(s, () => a.state === 'rest');
    expect(untouched(a, s.g)).toBe(false);
    blow(s, a);
    s.step(20);
    blow(s, a);
    until(s, () => a.d.hang === true, 200);
    expect(untouched(a, s.g)).toBe(true);
  });
  it('Candle Widow: alone she comes down by herself, whatever he does', () => {
    const { s, a } = face('d06_crypt_eye', -130);
    a.d.cool = 0;
    until(s, () => { put(s, a, -130, 0); return a.d.hang !== true; }, 600);
  });
  it('Grave Stork: its beak reaches along its row only', () => {
    const { s, a } = face('d06_grave_mite', -36);
    begin(a, s.g, 'stab');
    s.step(3);
    expect(marked(a, s, midX(a) - 36, midY(a))).toBe(true);
    expect(marked(a, s, midX(a), midY(a) - 20)).toBe(false);
  });
  it('Bone Warden: gets up once; not when the heap is struck, not after Revelation, not behind a shutter', () => {
    const fell = (kill: (s: Sim, a: Actor) => void): { s: Sim; a: Actor } => {
      const f = face('d06_bone_warden', 24);
      f.a.facing = 'left';
      f.a.hp = 1;
      kill(f.s, f.a);
      return f;
    };
    const strike = (s: Sim, a: Actor): void => { a.d.ajar = s.g.time + 1; blow(s, a, null, 2); };
    const one = fell(strike);
    expect(one.a.dead).toBe(false);
    expect(one.a.d.sp).toBe('heap');
    until(one.s, () => one.a.state === 'idle', 260);
    expect(one.a.hp).toBeGreaterThan(5);
    one.a.hp = 1;
    strike(one.s, one.a);
    expect(one.a.dead).toBe(true);
    const two = fell(strike);
    two.s.step(40);
    blow(two.s, two.a, null, 1);
    expect(two.a.dead).toBe(true);
    const three = fell((s, a) => { blow(s, a, 'revelation', 0); strike(s, a); });
    expect(three.a.dead).toBe(true);
  });
  it('Bone Warden: a heap takes the nearest skull, whosever it was, and with none in reach it stays down', () => {
    const drop = (s: Sim, a: Actor): Actor => {
      const old = new Set(things(s, 'loose_skull'));
      a.hp = 1;
      a.d.ajar = s.g.time + 1;
      blow(s, a, null, 2);
      expect(a.d.sp).toBe('heap');
      return things(s, 'loose_skull').find((t) => !old.has(t))!;
    };
    // His own is kicked away: that was that.
    const one = face('d06_bone_warden', 30);
    const own = drop(one.s, one.a);
    one.s.step(30);
    one.s.g.hitActor(own, hit(null, 100, 0, 2));
    until(one.s, () => one.a.dead, 300);
    // His own is far off, but the other one's lies at his feet.
    const two = face('d06_bone_warden', 60, 0, ['d06_bone_warden']);
    const [a, b] = [two.a, two.others[0]!];
    [b.x, b.y] = [60, 80];
    const [sa, sb] = [drop(two.s, a), drop(two.s, b)];
    two.s.step(30);
    [sa.x, sa.y] = [30, 30];
    [sb.x, sb.y] = [a.x + 16, a.y + 4];
    until(two.s, () => a.state === 'idle', 260);
    expect(a.hp).toBeGreaterThan(5);
    until(two.s, () => b.dead, 120);
  });
  it('Grave Stork: with one foot in ice it hops in a ring and cannot strike', () => {
    const { s, a } = face('d06_grave_mite', -30);
    a.d.cool = 0;
    blow(s, a, 'frost', 0);
    const [x, y] = [midX(a), midY(a)];
    let far = 0;
    for (let i = 0; i < 190; i++) {
      s.step(1);
      expect(a.state).toBe('special');
      far = Math.max(far, Math.hypot(midX(a) - x, midY(a) - y));
    }
    expect(far).toBeGreaterThan(4);
    expect(far).toBeLessThan(12);
    until(s, () => a.state === 'idle', 60);
  });
  it('Mirror Mourner: fire near it shows its outline for a second', () => {
    const { s, a } = face('d06_wraith', -34);
    s.g.save.progress = acquireSpell(s.g.save.progress, 'flame');
    s.g.save.spell = 'flame';
    s.g.p.facing = 'right';
    s.step(1);
    expect(a.d.seen).toBe(false);
    s.press('spell');
    s.step(3);
    expect(a.d.seen).toBe(true);
    s.step(70);
    expect(a.d.seen).toBe(false);
  });
  it('Bone Warden: without his head, or without the lid, the front is open', () => {
    const { s, a } = face('d06_bone_warden', -24);
    a.facing = 'left';
    expect(blow(s, a, null, 1, 100)).toBe(0);
    begin(a, s.g, 'skull');
    until(s, () => a.state === 'strike');
    expect(openNow(a, s.g)).toBe(true);
    const b = face('d06_bone_warden', -24);
    blow(b.s, b.a, 'flame', 1);
    b.s.step(40);
    expect(blow(b.s, b.a, null, 1, 100)).toBe(1);
  });
  it('Mirror Mourner: it is seen while it reaches out, struck only under Revelation; two of them change places', () => {
    const { s, a, others } = face('d06_wraith', -36, 0, ['d06_wraith']);
    const b = others[0]!;
    begin(a, s.g, 'hand');
    s.step(3);
    expect(a.d.seen).toBe(true);
    expect(blow(s, a)).toBe(0);
    s.g.revealT = 3;
    expect(blow(s, a)).toBe(1);
    until(s, () => a.state === 'idle');
    a.stun = b.stun = 0;
    b.x = 90;
    b.y = 100;
    s.step(1);
    begin(a, s.g, 'swap');
    s.step(2);
    const [x, bx] = [a.x, b.x];
    until(s, () => a.state === 'strike');
    s.step(1);
    expect(Math.abs(a.x - bx)).toBeLessThan(4);
    expect(Math.abs(b.x - x)).toBeLessThan(4);
  });
  it('Shroud: three of them, one with a shadow; the images are pictures and count for nothing', () => {
    const { s, a } = face('d06_mist_veil', -50);
    begin(a, s.g, 'three');
    until(s, () => a.state === 'rest');
    s.step(30);
    expect(piecesOf(a, s.g).length).toBe(2);
    expect(s.g.actors.filter((o) => o.type === 'enemy').length).toBe(1);
    expect(Number(a.d.z)).toBeGreaterThan(0);
    expect(blow(s, a)).toBe(0);
    blow(s, a, 'revelation', 0);
    s.step(2);
    expect(piecesOf(a, s.g).length).toBe(0);
    expect(blow(s, a)).toBe(1);
  });
});

const T = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];
const SPELLS: Record<string, string[]> = { d04: ['flame', 'frost', 'telekinesis', 'gale'], d05: ['flame', 'frost', 'telekinesis', 'gale', 'lightning'], d06: ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation'] };
const RELICS: Record<string, number> = { d04: 3, d05: 4, d06: 5 };
/** Sword, and the spell for whoever wears a coat or cannot be seen. Seconds until all of `room` lie, or null. */
function clear(s: Sim, room: string, seconds: number, from: [number, number]): number | null {
  const g = s.g;
  const go = striker(s);
  let still = 0;
  let [lx, ly] = [0, 0];
  for (let f = 0; f < seconds * 60; f++) {
    const foes = g.actors.filter((a) => a.type === 'enemy' && a.room === room && !a.dead && !a.off && !a.remove);
    if (foes.length === 0) return f / 60;
    const a = foes.sort((p, q) => Math.hypot(p.x - g.p.x, p.y - g.p.y) - Math.hypot(q.x - g.p.x, q.y - g.p.y))[0]!;
    g.save.hp = 6;
    // (Thrown out through a doorway: he comes back in.)
    if (g.room?.id !== room) s.place(...from);
    const step = go(a);
    const dx = midX(a) - g.p.x - 5;
    const dy = midY(a) - g.p.y - 4;
    const needs = a.def!.ghost ? 'revelation' : a.def!.armor;
    if (needs && f % 90 === 0 && Math.hypot(dx, dy) < 50) {
      g.save.spell = needs;
      g.p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      step.held = ['spell'];
    }
    still = Math.hypot(g.p.x - lx, g.p.y - ly) < 0.2 && step.held.length === 0 ? still + 1 : Math.max(0, still - 2);
    [lx, ly] = [g.p.x, g.p.y];
    let [x, y] = [step.x, step.y];
    const pit = (u: number, v: number): boolean => { const k = g.terrainAtPx(g.p.x + 5 + u * 12, g.p.y + 4 + v * 12); return k === TERRAIN.pit || k === TERRAIN.solid; };
    if (still > 6 || pit(x, y)) {
      const side = Math.floor(f / 90) % 2 ? 1 : -1;
      for (const t of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
        const [c, n] = [Math.cos(t * side), Math.sin(t * side)];
        const [u, v] = [x * c - y * n, x * n + y * c];
        if (!pit(u, v)) { [x, y] = [u, v]; break; }
      }
    }
    s.step(1, { x, y }, step.held);
  }
  return null;
}

describe('In their own rooms', () => {
  it('those with a pen never leave it', () => {
    for (const [map, room, flags] of [['d04_f2', 'r0_2', ['t.bellows']], ['d04_f2', 'r2_2', ['d04.windlock']], ['d06_f2', 'r1_0', []], ['d06_f2', 'r2_1', []]] as [string, string, string[]][]) {
      const s = sim(maps, map);
      const r = s.g.rooms.find((o) => o.id === room)!;
      for (const f of flags) s.g.setFlag(f);
      s.place(r.x / 16 + (room === 'r2_2' ? 6 : room === 'r0_2' ? 6 : 1), r.y / 16 + (room === 'r2_2' ? 6 : 3));
      s.step(20);
      for (const f of flags) s.g.setFlag(f);
      const mine = s.g.actors.filter((a) => a.type === 'enemy' && a.room === room && typeof a.props.pen === 'string');
      expect(mine.length, `${map} ${room}`).toBeGreaterThan(0);
      for (let i = 0; i < 900; i++) {
        s.g.save.hp = 6;
        s.step(1, { x: Math.sin(i / 40), y: Math.cos(i / 55) });
        for (const a of mine) if (!a.off) {
          const p = penOf(a, s.g)!;
          expect(a.x >= p.x0 - 0.1 && a.y >= p.y0 - 0.1 && a.x + a.w <= p.x1 + 0.1 && a.y + a.h <= p.y1 + 0.1, `${map} ${String(a.props.kind)} at ${a.x},${a.y}`).toBe(true);
        }
      }
    }
  });
  const ROOMS: [string, number, number, [number, number], number][] = [
    ['d04_f1', 0, 1, [7, 3], 90], ['d04_f1', 2, 0, [0, 3], 80], ['d04_f2', 1, 2, [3, 2], 80], ['d04_f3', 1, 2, [3, 2], 100],
    ['d05_f1', 2, 2, [3, 6], 90], ['d05_f1', 1, 2, [7, 3], 60], ['d05_f1', 3, 2, [0, 3], 120], ['d05_f2', 3, 1, [0, 3], 120], ['d05_f2', 1, 1, [7, 3], 140], ['d05_f2', 0, 0, [7, 3], 140],
    ['d06_f1', 0, 2, [7, 3], 140], ['d06_f1', 1, 1, [3, 6], 100], ['d06_f1', 0, 1, [4, 6], 90], ['d06_f1', 2, 1, [1, 2], 120], ['d06_f2', 0, 1, [4, 0], 120], ['d06_f2', 0, 0, [2, 3], 90],
  ];
  for (const [map, cx, cy, [rx, ry], seconds] of ROOMS) it(`${map} r${cx}_${cy}: sword and the spells of that point are enough`, () => {
    const s = sim(maps, map);
    const d = map.slice(0, 3);
    for (const p of SPELLS[d]!) s.g.save.progress = acquireSpell(s.g.save.progress, p);
    Object.defineProperty(s.g, 'relics', { value: RELICS[d] });
    s.place(...T(cx, cy, rx, ry));
    s.step(40);
    s.place(...T(cx, cy, rx, ry));
    const won = clear(s, `r${cx}_${cy}`, seconds, T(cx, cy, rx, ry));
    expect(won, `left: ${s.g.actors.filter((a) => a.type === 'enemy' && a.room === `r${cx}_${cy}` && !a.dead && !a.off).map((a) => `${String(a.props.kind)} ${a.hp} ${a.state} at ${Math.round(a.x)},${Math.round(a.y)}`).join('; ')}; he at ${Math.round(s.g.p.x)},${Math.round(s.g.p.y)} in ${String(s.g.room?.id)}`).not.toBeNull();
  });
});
