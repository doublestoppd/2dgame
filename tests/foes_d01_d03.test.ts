// The creatures of the first three temples in their own rooms: who stands
// where, that a hero with sword and the spells he has by then beats them
// there, and how each of them answers those spells.
import { describe, expect, it } from 'vitest';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell } from '../src/core/progression';
import { begin, marksOf } from '../src/game/foes/table';
import { leave } from '../src/game/foes/things';
import type { Actor } from '../src/game/types';
import { arena, enter as pen, foesOf, striker } from './foes_lab';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const at = (map: string, x: number, y: number): string[] => maps.get(map)!.entities.filter((e) => e.type === 'enemy' && Math.floor(e.x / 10) === x && Math.floor(e.y / 9) === y).map((e) => String(e.props.kind).slice(4)).sort();
const SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink'];
const RELICS = { d01: 0, d02: 1, d03: 2 } as const;
const naked = (s: Sim, a: Actor): boolean => Number(a.d.bare ?? 0) > s.g.time || a.frozen > 0;

function enter(map: string, spawn: string, x: number, y: number): Sim {
  const s = sim(maps, map, spawn);
  const n = RELICS[map.slice(0, 3) as keyof typeof RELICS];
  for (const p of SPELLS.slice(0, n + 1)) s.g.save.progress = acquireSpell(s.g.save.progress, p);
  Object.defineProperty(s.g, 'relics', { value: n });
  // (All lamps lit: the moles of the gallery are up.)
  s.g.setFlag('t.torch_r1_1');
  s.place(x, y);
  s.step(40);
  s.place(x, y);
  return s;
}
/** Sword, and at whoever wears a coat the spell for it. Seconds until all of `room` lie, or null. */
function clear(s: Sim, room: string, seconds: number): { won: number | null; most: number; hurt: number } {
  const g = s.g;
  const go = striker(s);
  const all = (): Actor[] => g.actors.filter((a) => a.type === 'enemy' && a.room === room && !a.dead && !a.off && !a.remove);
  let most = 0;
  let hurt = 0;
  let still = 0;
  let away = 0;
  let stuck = 0;
  const start = [g.p.x, g.p.y] as const;
  let [lx, ly] = [0, 0];
  let [bx, by] = [0, 0];
  for (let f = 0; f < seconds * 60; f++) {
    const foes = all();
    most = Math.max(most, foes.length);
    if (foes.length === 0) return { won: f / 60, most, hurt };
    const a = foes.sort((p, q) => Math.hypot(p.x - g.p.x, p.y - g.p.y) - Math.hypot(q.x - g.p.x, q.y - g.p.y))[0]!;
    if (g.save.hp < 6) hurt++;
    g.save.hp = 6;
    const step = go(a);
    const dx = a.x + a.w / 2 - g.p.x - 5;
    const dy = a.y + a.h / 2 - g.p.y - 4;
    if (a.def!.armor && naked(s, a) === false && f % 90 === 0 && Math.hypot(dx, dy) < 50) {
      g.save.spell = a.def!.armor;
      g.p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      step.held = ['spell'];
    }
    // Round what stands in the way, and round holes.
    still = Math.hypot(g.p.x - lx, g.p.y - ly) < 0.2 && step.held.length === 0 ? still + 1 : Math.max(0, still - 2);
    [lx, ly] = [g.p.x, g.p.y];
    let [x, y] = [step.x, step.y];
    // He gets nowhere from here: back to where he came in, and at them again from there.
    stuck = Math.hypot(g.p.x - bx, g.p.y - by) < 14 && step.held.length === 0 ? stuck + 1 : 0;
    if (stuck === 0) [bx, by] = [g.p.x, g.p.y];
    if (stuck > 150) { away = 60; stuck = 0; }
    if (away-- > 0) {
      const d = Math.hypot(start[0] - g.p.x, start[1] - g.p.y) || 1;
      [x, y] = [(start[0] - g.p.x) / d, (start[1] - g.p.y) / d];
    }
    const pit = (u: number, v: number): boolean => { const k = g.terrainAtPx(g.p.x + 5 + u * 12, g.p.y + 4 + v * 12); return k === TERRAIN.pit || k === TERRAIN.solid; };
    if (still > 6 || pit(x, y)) {
      const turns = [0.8, -0.8, 1.6, -1.6, 2.4, -2.4];
      const side = Math.floor(f / 90) % 2 ? 1 : -1;
      for (const t of turns) {
        const [c, n] = [Math.cos(t * side), Math.sin(t * side)];
        const [u, v] = [x * c - y * n, x * n + y * c];
        if (!pit(u, v)) { [x, y] = [u, v]; break; }
      }
    }
    s.step(1, { x, y }, step.held);
  }
  return { won: null, most, hurt };
}
const T = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

describe('The creatures of the first three temples', () => {
  it('stand where they are planned', () => {
    expect(at('d01_f1', 1, 2)).toEqual(['mossling', 'mossling', 'sporeling']);
    expect(at('d01_f1', 1, 3)).toEqual(['mossling', 'thorncrawler', 'thorncrawler', 'thorncrawler']);
    expect(at('d01_f1', 0, 1)).toEqual(['husk', 'husk']);
    expect(at('d01_f1', 4, 3)).toEqual(['sporeling', 'vine_stalker', 'vine_stalker']);
    expect(at('d02_f1', 1, 2)).toEqual(['puddle', 'puddle', 'tidecrawler']);
    expect(at('d02_f1', 3, 0)).toEqual(['shellback', 'spitter']);
    expect(at('d02_f1', 4, 1)).toEqual(['jelly', 'snapjaw']);
    expect(at('d03_f1', 1, 1)).toEqual(['gloom_bat', 'gloom_bat']);
    expect(at('d03_f1', 1, 2)).toEqual(['shardling', 'tunnel_mite', 'tunnel_mite']);
    expect(at('d03_f1', 2, 1)).toEqual(['ore_beetle', 'shardling', 'tunnel_mite']);
    expect(at('d03_f1', 2, 2)).toEqual(['tunnel_mite', 'tunnel_mite']);
    expect(at('d03_f2', 0, 1)).toEqual(['plateback', 'plateback']);
    expect(at('d03_f2', 1, 3)).toEqual(['drift_eye', 'plateback', 'plateback', 'shardling']);
  });
  const ROOMS: [string, string, number, number, [number, number], number][] = [
    ['d01_f1', 'entrance', 4, 3, [4, 6], 60],
    ['d01_f1', 'entrance', 1, 3, [0, 3], 90],
    ['d01_f1', 'entrance', 2, 5, [4, 5], 40],
    ['d01_f1', 'entrance', 0, 1, [4, 5], 90],
    ['d02_f1', 'entrance', 1, 2, [4, 5], 120],
    ['d02_f1', 'entrance', 2, 2, [4, 3], 120],
    ['d03_f1', 'entrance', 1, 1, [4, 6], 120],
    ['d03_f1', 'entrance', 1, 2, [4, 6], 120],
    ['d03_f1', 'entrance', 2, 1, [1, 3], 150],
    ['d03_f2', 'f2_down', 0, 1, [4, 6], 150],
    ['d03_f2', 'f2_down', 0, 2, [4, 5], 120],
  ];
  for (const [map, spawn, cx, cy, [rx, ry], seconds] of ROOMS) it(`${map} r${cx}_${cy}: sword and the spells he has are enough`, () => {
    const s = enter(map, spawn, ...T(cx, cy, rx, ry));
    const r = clear(s, `r${cx}_${cy}`, seconds);
    expect(r.won, `left: ${s.g.actors.filter((a) => a.type === 'enemy' && a.room === `r${cx}_${cy}` && !a.dead && !a.off).map((a) => `${String(a.props.kind)} ${a.hp} at ${Math.round(a.x)},${Math.round(a.y)} ${a.state}`).join('; ')}; he at ${Math.round(s.g.p.x)},${Math.round(s.g.p.y)}`).not.toBeNull();
    expect(r.most).toBeGreaterThan(0);
  });
});

/** One of them alone, `d` pixels to his right, awake, with nothing on its mind. */
function face(kind: string, d = 40): { s: Sim; a: Actor } {
  const s = pen(arena([kind], 'open'), 1);
  s.step(30);
  const a = foesOf(s)[0]!;
  Object.assign(a.d, { hid: false, under: false, mask: false, asleep: false, show: false, saw: true, met: true, cool: 99 });
  a.state = 'idle';
  s.g.p.x = a.x - d;
  s.g.p.y = a.y + 2;
  s.g.p.facing = 'right';
  s.g.p.inv = 0;
  return { s, a };
}
const cast = (s: Sim, a: Actor, spell: string): boolean => s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell, kind: 'spell' });
const things = (s: Sim, name: string): Actor[] => s.g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
const until = (s: Sim, ok: () => boolean, frames = 300): boolean => {
  for (let i = 0; i < frames; i++) {
    if (ok()) return true;
    s.step(1);
  }
  return ok();
};

describe('How they answer', () => {
  it('the first blow takes the keg off a Powder Tick: it burns, is marked, and goes off; a blow sends it away', () => {
    const { s, a } = face('d03_tunnel_mite', 18);
    s.g.hitActor(a, { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(a.d.naked).toBe(true);
    s.step(24);
    const keg = things(s, 'keg')[0]!;
    expect(marksOf(keg, s.g)).toHaveLength(1);
    const x = keg.x;
    s.g.hitActor(keg, { dmg: 3, kx: 60, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    s.step(8);
    expect(keg.x).toBeGreaterThan(x + 8);
    expect(until(s, () => keg.remove === true)).toBe(true);
  });
  it('Frost puts out the wick, Flame lights it', () => {
    const { s, a } = face('d03_tunnel_mite', 60);
    cast(s, a, 'flame');
    expect([a.state, a.d.mv]).toEqual(['windup', 'lit']);
    s.step(10);
    cast(s, a, 'frost');
    expect(a.state).toBe('idle');
    s.step(200);
    expect(a.dead).toBe(false);
  });
  it('a keg hurts the others, and him by one', () => {
    const s = pen(arena(['d03_tunnel_mite', 'd03_shardling'], 'open'), 1);
    s.step(30);
    const [a, b] = ['d03_tunnel_mite', 'd03_shardling'].map((k) => foesOf(s).find((o) => o.props.kind === k)!) as [Actor, Actor];
    Object.assign(a.d, { saw: true, met: true });
    Object.assign(b.d, { cool: 99 });
    begin(a, s.g, 'lit');
    s.g.p.x = a.x - 12;
    s.g.p.y = a.y;
    const hp = s.g.save.hp;
    until(s, () => a.t > 1.6);
    b.x = a.x + 6; // (Farther off it would get away in time.)
    b.y = a.y;
    const was = b.hp;
    s.g.p.inv = 0;
    expect(until(s, () => a.dead)).toBe(true);
    expect(was - b.hp).toBe(8);
    expect(hp - s.g.save.hp).toBe(1);
  });
  it('all of the mine run from a wick that is nearly down, and one that lies stunned does not', () => {
    for (const kind of ['d03_shardling', 'd03_gloom_bat', 'd03_ore_beetle', 'd03_plateback', 'd03_drift_eye', 'd03_tunnel_mite']) for (const stunned of [false, true]) {
      const { s, a } = face(kind, 70);
      const keg = leave(s.g, 'keg', a.x + a.w / 2 + 14, a.y + a.h / 2);
      keg.d.fuse = keg.d.burns = 0.9;
      const dist = (): number => Math.hypot(keg.x + keg.w / 2 - a.x - a.w / 2, keg.y + keg.h / 2 - a.y - a.h / 2);
      const was = dist();
      if (stunned) a.stun = 2;
      s.step(50);
      if (stunned) expect(dist(), kind).toBeCloseTo(was, 1);
      else expect(dist(), kind).toBeGreaterThan(was + 9);
      // (The wick went down: whoever is still in reach is hurt, whoever got away is not.)
      const hp = a.hp;
      s.step(8);
      expect(keg.remove).toBe(true);
      if (stunned) expect(a.hp, kind).toBeLessThan(hp);
    }
  });
  it('two Snags behind the gateway shut and come out round him when one is struck; Blink draws a seam tight', () => {
    const s = pen(arena(['d01_rift_mite', 'd01_rift_mite'], 'open'), 1);
    s.step(30);
    const foes = foesOf(s);
    for (const o of foes) { Object.assign(o.d, { saw: true, met: true, cool: 99 }); o.state = 'idle'; }
    s.g.hitActor(foes[0]!, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(foes.map((o) => o.d.sp)).toEqual(['fold', 'fold']);
    expect(until(s, () => foes.every((o) => o.state === 'idle'))).toBe(true);
    for (const o of foes) expect(o.d.hid).toBe(false);
    const { s: s2, a } = face('d01_rift_mite', 30);
    cast(s2, a, 'blink');
    expect(a.stun).toBeGreaterThanOrEqual(2.9);
  });
  it('Frost snaps a chip off the Husk Sentinel and does it no harm', () => {
    const { s, a } = face('d01_husk', 30);
    const hp = a.hp;
    cast(s, a, 'frost');
    expect([a.hp, things(s, 'husk_chip').length]).toEqual([hp, 1]);
    s.step(150);
    expect(things(s, 'husk_chip')).toHaveLength(0);
  });
  it('Flame blinds the Lamp Mole, Frost keeps it above ground', () => {
    const { s, a } = face('d03_gloom_bat', 50);
    cast(s, a, 'flame');
    expect(a.stun).toBeGreaterThanOrEqual(3);
    const two = face('d03_gloom_bat', 50);
    cast(two.s, two.a, 'frost');
    two.a.d.cool = 0;
    for (let i = 0; i < 420; i++) { two.s.step(1); expect(two.a.d.mv === 'up' && two.a.state !== 'idle').toBe(false); }
  });
  it('it does not come up where a block, a plate or a plank is', () => {
    const { s, a } = face('d03_gloom_bat', 50);
    a.d.cool = 0;
    a.d.empty = true;
    const p = { ...a, id: 'plate_x', type: 'plate', team: 'none', x: s.g.p.x, y: s.g.p.y, w: 14, h: 14, d: {}, props: {}, def: undefined } as unknown as Actor;
    s.g.actors.push(p);
    for (let i = 0; i < 120; i++) { p.x = s.g.p.x; p.y = s.g.p.y; s.step(1); expect(a.d.mv).not.toBe('up'); }
  });
  it('Telekinesis tips over the Spike Dancer and blows count double; its turning throws a shot aside', () => {
    const { s, a } = face('d03_shardling');
    const hp = a.hp;
    s.g.hitActor(a, { dmg: 1, kx: 40, ky: 0, spell: null, kind: 'ranged' });
    expect(a.hp).toBe(hp);
    cast(s, a, 'telekinesis');
    const left = a.hp;
    a.inv = 0;
    s.g.hitActor(a, { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(left - a.hp).toBe(6);
  });
  it('Telekinesis empties the Cart Lurker: light, quick and soft, and it tips nothing more', () => {
    const { s, a } = face('d03_ore_beetle', 50);
    cast(s, a, 'telekinesis');
    expect([a.d.light, things(s, 'ore').length]).toEqual([true, 2]);
    a.stun = 0;
    a.d.cool = 0;
    for (let i = 0; i < 300; i++) { s.step(1); s.g.save.hp = 6; expect(a.d.mv).not.toBe('tip'); }
  });
  it('the plates of the Ironback: blows ring on them until Telekinesis has them, and Gale sends a thrown one home', () => {
    const { s, a } = face('d03_plateback', 50);
    const hp = a.hp;
    s.g.hitActor(a, { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(a.hp).toBe(hp);
    begin(a, s.g, 'plate');
    expect(until(s, () => things(s, 'iron_plate').length > 0)).toBe(true);
    s.step(4);
    s.g.hitActor(things(s, 'iron_plate')[0]!, { dmg: 1, kx: 100, ky: 0, spell: 'gale', kind: 'spell' });
    expect(until(s, () => a.stun > 1, 90)).toBe(true);
    a.inv = 0;
    cast(s, a, 'telekinesis');
    const left = a.hp;
    a.inv = 0;
    s.g.hitActor(a, { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(a.hp).toBeLessThan(left);
  });
  it('Telekinesis turns the beam of the Mine Lantern on its friends', () => {
    const s = pen(arena(['d03_drift_eye', 'd03_shardling'], 'open'), 1);
    s.step(30);
    const [a, b] = ['d03_drift_eye', 'd03_shardling'].map((k) => foesOf(s).find((o) => o.props.kind === k)!) as [Actor, Actor];
    for (const o of [a, b]) Object.assign(o.d, { saw: true, met: true, cool: 99 });
    s.g.p.x = a.x - 50;
    s.g.p.y = a.y;
    begin(a, s.g, 'beam');
    s.step(10);
    cast(s, a, 'telekinesis');
    // (It stands still: otherwise it would be on its way round him.)
    b.stun = 5;
    b.x = a.x + 50;
    b.y = a.y;
    const [hp, was] = [s.g.save.hp, b.hp];
    until(s, () => a.state === 'rest');
    expect(b.hp).toBeLessThan(was);
    expect(s.g.save.hp).toBe(hp);
  });
  it('Frost takes the coat off the Fountain Bearer', () => {
    const { s, a } = face('d02_shellback', 40);
    const hp = a.hp;
    s.g.hitActor(a, { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(a.hp).toBe(hp);
    cast(s, a, 'frost');
    const left = a.hp;
    a.inv = 0;
    s.g.hitActor(a, { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(a.hp).toBeLessThan(left);
  });
});
