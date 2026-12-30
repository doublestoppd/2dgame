// Echo outside its temple: the six places on the map, the closet in the Cinder
// Throne, the hall with two bells in the citadel, and the two silent pairs of
// bells in old dungeons. All of it played on the shipped maps with the stick
// and the buttons, and tried without the spell first.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { reach, touched } from '../content-src/overworld/reach';
import { cell } from '../content-src/lib/places';
import { ENEMIES } from '../src/game/data';
import { TILE } from '../src/core/config';
import { tileOf, face, interactWith, selectSpell, shippedMaps, sim, walkTo, type Dir, type Sim } from './helpers';

const maps = shippedMaps();
const world = maps.get('overworld')!;
const SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink'];

/** One place, with its own coordinates: (0, 0) is the corner of its screen or room. */
interface Spot { s: Sim; ox: number; oy: number; go(x: number, y: number): void; look(d: Dir): void; cast(id?: string): void; strike(): void; at(): [number, number]; run(d: Dir, n: number, roll?: boolean): void }
function open(map: string, ox: number, oy: number, x: number, y: number, echo = true, alive = false): Spot {
  const s = sim(maps, map, maps.get(map)!.entities.find((e) => e.type === 'spawn')!.id);
  const g = s.g;
  // (That would shield the echo as well.)
  g.cheats.invincible = !alive;
  g.save.progress.spells = echo ? [...SPELLS, 'echo'] : [...SPELLS];
  for (const f of ['tips', 'tip.move', 'tip.strike', 'tip.shot', 'tip.dodge', 'tip.cast', 'tip.wheel', 'veil_intro', 'veil_seen']) g.setFlag(f);
  s.place(ox + x, oy + y);
  s.step(1);
  while (g.slide) s.step(1);
  s.skipText();
  s.place(ox + x, oy + y);
  // (The creatures of the place have tests of their own.)
  if (!alive) for (const a of g.actors) if (a.type === 'enemy') a.remove = true;
  s.step(2);
  const at = (): [number, number] => { const [tx, ty] = tileOf(g); return [tx - ox, ty - oy]; };
  return {
    s, ox, oy, at,
    go(tx, ty) { expect(walkTo(s, [ox + tx, oy + ty]), `to ${tx},${ty} in ${map}, standing at ${at().join()}`).toBe(true); s.step(2); },
    look(d) { face(s, d); s.step(2); },
    cast(id = 'echo') {
      expect(selectSpell(s, id)).toBe(true);
      s.step(Math.ceil((g.p.cd[id] ?? 0) * 60) + 20);
      s.press('spell');
      s.step(20);
      if (id === 'echo') expect(g.echo, 'an echo stands').not.toBeNull();
    },
    strike() { s.press('melee'); s.step(30); },
    run(d, n, roll = false) {
      const v = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[d];
      s.step(2, v);
      if (roll) s.step(1, v, ['dodge']);
      s.step(n, v);
    },
  };
}
const screen = (id: string, x: number, y: number, echo = true): Spot => { const c = cell(id); return open('overworld', c.x, c.y, x, y, echo); };
const kept = (p: Spot, id: string): boolean => p.s.g.flags.has(`kept.${p.s.g.map.id}.${id}`);
const kind = (p: Spot, x: number, y: number): number => p.s.g.terrain(p.ox + x, p.oy + y);
const shut = (p: Spot, id: string): boolean => p.s.g.actor(id)!.solid;

describe('the map outside: what waits for Echo', () => {
  const start = world.entities.find((e) => e.id === 'start')!;
  it('nothing behind an echo gate can be reached without the spell, all of it with it', () => {
    const tools = ['strike', 'vest', ...SPELLS];
    const without = reach(world, start.x, start.y, new Set(tools));
    const all = reach(world, start.x, start.y, new Set([...tools, 'echo']));
    for (const id of ['chest_24', 'chest_27', 'chest_28', 'frag_10']) {
      const e = world.entities.find((q) => q.id === id)!;
      expect(touched(without, world.width, e.x, e.y), `${id} without Echo`).toBe(false);
      expect(touched(all, world.width, e.x, e.y), id).toBe(true);
    }
    // The long gap is a short cut: both its banks are reached by other roads as well.
    const span = world.entities.find((e) => e.id === 'gate_echo_n3')!;
    expect([without[span.y * world.width + span.x], all[span.y * world.width + span.x]]).toEqual([0, 1]);
  });

  it('N3, the long gap: the bridge goes as he steps off the plate, and stays once he has crossed with an echo on it', () => {
    let p = screen('N3', 1, 4, false);
    expect(kind(p, 5, 4)).toBe(4);
    p.go(2, 5);
    expect(kind(p, 5, 4)).toBe(0);
    // Off the plate and over as fast as he can: it has gone before he is there.
    p.run('right', 14, true);
    expect(kind(p, 5, 4)).toBe(4);
    p = screen('N3', 1, 4);
    p.go(2, 5);
    p.cast();
    p.go(4, 4);
    expect(kept(p, 'gate_echo_n3')).toBe(true);
    p.go(8, 4);
    // Gone from the screen and back: a road for good.
    p.s.g.echo = null;
    p.s.step(5);
    p.go(2, 4);
    expect(p.at()).toEqual([2, 4]);
  });

  it('G7, the roofless farm: two dinner bells in one strike open the kitchen door', () => {
    const p = screen('G7', 4, 7);
    p.go(4, 6); p.look('left'); p.strike();
    p.go(6, 6); p.look('right'); p.strike();
    expect(p.s.g.flags.has('gone.g7')).toBe(false);
    expect(shut(p, 'gate_echo_g7')).toBe(true);
    p.cast();
    p.go(4, 6); p.look('left'); p.strike();
    expect(p.s.g.flags.has('gone.g7')).toBe(true);
    p.s.step(60);
    p.s.skipText();
    expect(shut(p, 'gate_echo_g7')).toBe(false);
    expect(interactWith(p.s, 'chest_27')).toBe(true);
    p.s.skipText();
    expect(p.s.g.save.items.farm_quilt).toBeTruthy();
  });

  it('O8, the caravan ring: the cart wants a weight on both plates and then lies there for good', () => {
    const p = screen('O8', 5, 3);
    p.go(7, 6);
    expect(kind(p, 7, 7)).toBe(1);
    p.go(2, 5);
    expect(kind(p, 7, 7)).toBe(1);
    p.cast();
    p.go(7, 6);
    p.s.step(40);
    expect(kind(p, 7, 7)).toBe(0);
    p.s.g.echo = null;
    p.go(7, 5);
    expect(kind(p, 7, 7)).toBe(0);
    expect(interactWith(p.s, 'chest_28')).toBe(true);
  });

  it('P2, half an orchard: the statue comes along and the bridge goes; it stays with an echo', () => {
    let p = screen('P2', 1, 5, false);
    p.go(1, 2);
    p.s.step(60);
    expect(kind(p, 6, 2)).toBe(0);
    p.run('right', 60);
    expect(kind(p, 6, 2)).toBe(4);
    p.s.step(60);
    expect(p.at()[0]).toBeLessThan(5);
    p = screen('P2', 1, 5);
    p.go(1, 2);
    p.cast();
    p.s.step(60);
    p.go(8, 2);
    expect(kept(p, 'gate_echo_p2')).toBe(true);
    p.go(8, 3);
    p.s.skipText();
    expect(p.s.g.flags.has('got.overworld.frag_10') || p.s.g.actor('frag_10')?.off !== false || p.s.g.actor('frag_10')?.remove === true).toBe(true);
    // And home again.
    p.go(1, 5);
  });

  it('P5, the walled garden: one echo after the other, and no gate shuts him in', () => {
    const p = screen('P5', 1, 4);
    p.go(2, 7);
    expect(shut(p, 'gate_echo_p5')).toBe(false);
    p.go(4, 7);
    expect(shut(p, 'gate_echo_p5')).toBe(true);
    p.go(2, 7);
    p.cast();
    p.go(4, 5);
    expect(kept(p, 'gate_echo_p5')).toBe(true);
    p.go(3, 3);
    p.cast();
    expect(shut(p, 'gate_echo_p5')).toBe(false);
    p.go(6, 4);
    expect(kept(p, 'gate_echo_p5b')).toBe(true);
    expect(interactWith(p.s, 'chest_24')).toBe(true);
    p.s.skipText();
    p.go(1, 4);
  });
});

describe('the same places for a hero on his last half heart, with their creatures alive', () => {
  // (Nothing hurts him here, but his echo has the one half heart and nobody shields it.)
  const weak = (id: string, x: number, y: number): { s: Sim; go(x: number, y: number): boolean; cast(): void; ring(d: Dir): void; g: Sim['g'] } => {
    const c = cell(id);
    const s = sim(maps, 'overworld', 'start');
    const g = s.g;
    g.save.progress.spells = [...SPELLS, 'echo'];
    g.save.spell = 'echo';
    for (const f of ['tips', 'veil_intro', 'veil_seen']) g.setFlag(f);
    s.place(c.x + x, c.y + y);
    s.step(1);
    while (g.slide) s.step(1);
    s.skipText();
    s.place(c.x + x, c.y + y);
    const step = s.step.bind(s);
    s.step = (n = 1, move, held) => { for (let i = 0; i < n; i++) { g.p.inv = 9; g.save.hp = 1; step(1, move, held); } };
    return {
      s, g,
      go: (tx, ty) => walkTo(s, [c.x + tx, c.y + ty]),
      cast() { for (let i = 0; i < 200 && (g.p.cd.echo ?? 0) > 0; i++) s.step(1); s.press('spell'); expect(g.echo?.hp, 'one half heart').toBe(1); },
      ring(d) { face(s, d); s.step(2); s.press('melee'); s.step(20); },
    };
  };
  const has = (g: Sim['g'], id: string): boolean => g.flags.has(`kept.overworld.${id}`);
  it('N3, P2 and P5: one echo each time, and the way is his', () => {
    let p = weak('N3', 1, 4);
    p.go(2, 5); p.cast();
    expect(p.go(4, 4)).toBe(true);
    expect(has(p.g, 'gate_echo_n3')).toBe(true);
    p = weak('P2', 1, 5);
    p.go(1, 2); p.cast(); p.s.step(60);
    expect(p.go(8, 2)).toBe(true);
    expect(has(p.g, 'gate_echo_p2')).toBe(true);
    p = weak('P5', 1, 4);
    p.go(2, 7); p.cast();
    expect(p.go(4, 5)).toBe(true);
    expect(has(p.g, 'gate_echo_p5')).toBe(true);
    p.go(3, 3); p.cast();
    expect(p.go(6, 4)).toBe(true);
    expect(has(p.g, 'gate_echo_p5b')).toBe(true);
  });
  it('O8 and G7: the cart and the two bells', () => {
    let p = weak('O8', 5, 3);
    const c = cell('O8');
    p.go(2, 5); p.cast(); p.go(7, 6); p.s.step(40);
    expect(p.g.terrain(c.x + 7, c.y + 7)).toBe(0);
    p = weak('G7', 4, 7);
    p.go(6, 6); face(p.s, 'right'); p.s.step(2); p.cast();
    p.go(4, 6); p.ring('left');
    expect(p.g.flags.has('gone.g7')).toBe(true);
  });
});

describe('indoors', () => {
  it('the closet in cave_12 and the Hall of Two Sides, with everybody alive and an echo with one half heart', () => {
    const room = maps.get('veil_citadel')!.entities.find((e) => e.type === 'room' && e.props.name === 'Hall of Two Sides')!;
    const frail = (map: string, ox: number, oy: number, x: number, y: number): Spot => {
      const p = open(map, ox, oy, x, y, true, true);
      p.s.g.save.hp = 1;
      return p;
    };
    let p = frail('cave_12', 11, 1, 3, 2);
    p.go(3, 4); p.look('down'); p.cast();
    expect(p.s.g.echo!.hp).toBe(1);
    p.go(2, 0); p.look('left'); p.strike(); p.s.step(40);
    expect(shut(p, 'gate_in')).toBe(false);
    expect(interactWith(p.s, 'chest_secret')).toBe(true);
    p = frail('veil_citadel', room.x + 1, room.y + 1, 5, 6);
    p.go(5, 6); p.look('right'); p.cast();
    expect(p.s.g.echo!.hp).toBe(1);
    p.go(2, 6); p.look('up'); p.cast('blink');
    p.go(1, 2); p.look('up'); p.strike(); p.s.step(60);
    expect(p.s.g.flags.has('veil.c4_bells')).toBe(true);
  });

  it('cave_12: from the closet he strikes the crystal in the hall', () => {
    const p = open('cave_12', 11, 1, 3, 2);
    p.go(3, 4); p.look('down');
    // He strikes it himself: the closet opens at the back and shuts in front.
    p.strike();
    expect([shut(p, 'gate_in'), shut(p, 'gate_out')]).toEqual([false, true]);
    p.strike();
    expect([shut(p, 'gate_in'), shut(p, 'gate_out')]).toEqual([true, false]);
    p.cast();
    p.go(2, 0); p.look('left');
    p.strike();
    p.s.step(40);
    expect(shut(p, 'gate_in')).toBe(false);
    expect(interactWith(p.s, 'chest_secret')).toBe(true);
    p.s.skipText();
    // The way out is his for good.
    p.go(4, 3);
  });

  it('cave_12: in the closet without an echo standing outside he is never shut in', () => {
    const p = open('cave_12', 11, 1, 3, 3);
    p.go(2, 0);
    for (const d of ['left', 'right', 'down'] as const) { p.look(d); p.strike(); }
    p.go(4, 3);
  });

  it('the Hall of Two Sides: an echo at one bell, he Blinks to the other', () => {
    const room = maps.get('veil_citadel')!.entities.find((e) => e.type === 'room' && e.props.name === 'Hall of Two Sides')!;
    const p = open('veil_citadel', room.x + 1, room.y + 1, 5, 6);
    const door = `${room.id}_door_e`;
    p.go(5, 6); p.look('right'); p.strike();
    expect(shut(p, door)).toBe(true);
    p.cast();
    p.go(2, 6); p.look('up'); p.cast('blink');
    expect(p.at()[1]).toBeLessThan(4);
    p.go(1, 2); p.look('up'); p.strike();
    p.s.step(60);
    expect(p.s.g.flags.has('veil.c4_bells')).toBe(true);
    expect(shut(p, door)).toBe(false);
  });

  it.each([['d04_f2', 'Engine Landing', 6, 'd04.bells', 'd04_bell_chest'], ['d06_f1', "Cartographer's Niche", 5, 'd06.bells', 'bell_chest']] as const)('%s, %s: two bells that say nothing on the first visit, and a chest for the second', (map, name, row, flag, chest) => {
    const room = maps.get(map)!.entities.find((e) => e.type === 'room' && e.props.name === name)!;
    const p = open(map, room.x + 1, room.y + 1, 3, 3);
    expect(p.s.g.actor(chest)!.off).toBe(true);
    p.go(2, row); p.look('left'); p.strike();
    p.go(5, row); p.look('right'); p.strike();
    expect(p.s.g.flags.has(flag)).toBe(false);
    p.cast();
    p.go(2, row); p.look('left'); p.strike();
    expect(p.s.g.flags.has(flag)).toBe(true);
    p.s.step(60);
    expect(interactWith(p.s, chest)).toBe(true);
  });

  it('nobody stands with a foot in another world: no map and no creature knows of one', () => {
    for (const m of maps.values()) for (const e of m.entities) {
      expect(e.props.phase, `${m.id}/${e.id}`).toBeUndefined();
      for (const k of ['cond', 'cover']) expect(String(e.props[k] ?? ''), `${m.id}/${e.id}`).not.toMatch(/phase:|spell:rift/);
      expect(e.id).not.toMatch(/gate_rift/);
    }
    for (const [id, d] of Object.entries(ENEMIES)) expect(d, id).not.toHaveProperty('riftShield');
    expect(TILE).toBe(16);
  });
});
