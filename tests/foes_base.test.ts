// The engine of the creatures (src/game/foes) and everything that is made with it.
import { describe, expect, it } from 'vitest';
import { cellIndex, setTile, TERRAIN } from '../src/core/mapFormat';
import { ENEMIES } from '../src/game/data';
import { slips, untouched } from '../src/game/foes/answers';
import { thingNames } from '../src/game/foes/cast';
import { noise } from '../src/game/foes/life';
import { disc, lane, ring, wedge, within } from '../src/game/foes/shapes';
import { begin, frameOf, marksOf } from '../src/game/foes/table';
import { lay, lob } from '../src/game/foes/things';
import { gripHero, heroX, heroY, midX, midY, paceOf, slowHero } from '../src/game/foes/turns';
import { materialOf } from '../src/game/fx/materials';
import type { Actor, Hit } from '../src/game/types';
import { foeSprite, paintedFoes, paintedThings, painterOf } from '../src/platform/art/foes';
import { Pix } from '../src/platform/art/draw';
import { FOE_VOICES } from '../src/platform/audio/foes';
import { SFX } from '../src/platform/audio/songs';
import { hasEnding } from '../src/platform/fx/combat/kills';
import type { Material } from '../src/game/fx/materials';
import { arena, enter, foesOf, movers, readRow, watch, type Floor } from './foes_lab';
import { type Sim } from './helpers';

const blow = (kx: number, ky: number, dmg = 1, spell: string | null = null): Hit => ({ dmg, kx, ky, spell, kind: spell ? 'magic' : 'melee' }) as Hit;
/** Alone with one of them, awake, `d` pixels to its left. */
function face(kind: string, d = 30, floor: Floor = 'open'): { s: Sim; a: Actor } {
  const s = enter(arena([kind], floor, [[10, 5]]));
  s.step(60);
  const a = foesOf(s)[0]!;
  Object.assign(a.d, { saw: true, met: true, asleep: false, hid: false, under: false, mask: false });
  a.state = 'idle';
  s.g.p.x = midX(a) - d - 5;
  s.g.p.y = midY(a) - 4;
  s.g.p.facing = 'right';
  s.step(1);
  return { s, a };
}
/** Steps until `ok`, at most `n` frames. */
function until(s: Sim, ok: () => boolean, n = 600): number {
  for (let i = 0; i < n; i++) {
    if (ok()) return i;
    s.step(1);
  }
  return -1;
}

describe('every creature with moves', () => {
  it('there are some', () => expect(movers().length).toBeGreaterThanOrEqual(3));
  for (const kind of movers()) {
    describe(kind, () => {
      const def = ENEMIES[kind]!;
      it('has a sound row', () => expect(readRow(kind)).toEqual([]));
      it('has every picture that its row names, each different from the first', () => {
        const id = def.sprite ?? kind;
        const f = painterOf(id);
        expect(f, 'a painter').toBeDefined();
        expect(def.poses).toEqual(f!.poses);
        const s = foeSprite(`en:${id}`)!;
        const draw = (i: number): Pix => { const p = new Pix(s.w, s.h); s.paint(p, i); return p; };
        const rest = draw(0);
        f!.poses.forEach((q, i) => {
          const p = draw(i);
          expect(p.d.filter((c) => c !== null).length, q).toBeGreaterThan(24);
          expect(p.d.some((c) => c?.toLowerCase() === '#ff3b2a'), `${q}: the red of the marks`).toBe(false);
          if (i > 0) expect(p.d.filter((c, k) => c !== rest.d[k]).length, `${q} looks like rest`).toBeGreaterThan(3);
        });
        for (const m of def.moves!) {
          const at = (n: string): Pix => draw(f!.poses.indexOf(n.split(',')[0]!));
          expect(at(m.pose).d.filter((c, k) => c !== rest.d[k]).length, `${m.id}: the warning can be seen`).toBeGreaterThan(24);
        }
        if (def.armor) expect(foeSprite(`en:${id}:bare`), 'a picture without its coat').not.toBeNull();
      });
      it('has its voices, stuff and leftovers', () => {
        for (const v of def.voice ?? []) expect(FOE_VOICES[`foe_${def.sprite ?? kind}_${v}`], v).toBeDefined();
        for (const z of ['small', 'mid', 'big']) expect(SFX[`foe_tell_${def.mat}_${z}`], def.mat).toBeDefined();
        expect(hasEnding((def.die ?? def.mat) as Material)).toBe(true);
        if (def.leave) expect(thingNames()).toContain(def.leave.thing);
      });
      const floors: Floor[] = def.swims ? ['water'] : ['open', 'pillars', 'pits'];
      for (const floor of floors) it(`behaves while he stands, walks and comes near (${floor})`, () => {
        for (const plan of ['stand', 'walk', 'near'] as const) for (const n of [1, 3]) expect(watch(Array<string>(n).fill(kind), plan, floor, 24, n).faults, `${plan}, ${n}`).toEqual([]);
      });
      it('can be beaten by somebody who dodges and strikes', () => {
        const r = watch([kind], 'fight', def.swims ? 'water' : 'open', 60, 2);
        expect(r.faults).toEqual([]);
        expect(r.won, 'fallen within 60 s').not.toBeNull();
      });
      it('does the same in the same play', () => expect(watch([kind, kind], 'near', 'open', 14, 3)).toEqual(watch([kind, kind], 'near', 'open', 14, 3)));
      it('shows each of its moves', () => {
        for (const m of def.moves!) {
          const { s, a } = face(kind, 34, def.swims ? 'water' : 'open');
          // (A chord needs two.)
          if (m.part === 'link') Object.assign(s.g.spawn('enemy', a.x + 48, a.y, { kind }).d, { saw: true, met: true });
          begin(a, s.g, m.id);
          expect(a.state).toBe('windup');
          s.step(3);
          if (m.mark !== false && m.dmg > 0 && m.part !== 'shoot') expect(marksOf(a, s.g).length, `${m.id}: a mark`).toBeGreaterThan(0);
          expect(until(s, () => a.state === 'strike', 200), `${m.id} strikes`).toBeGreaterThan(0);
          expect(until(s, () => a.state === 'rest' || a.dead, 400), `${m.id} ends`).toBeGreaterThanOrEqual(0);
          if (!a.dead) expect(until(s, () => a.state !== 'rest', 300), `${m.id} is over`).toBeGreaterThanOrEqual(0);
        }
      });
      it('a very hard blow ends it, whatever it does', () => {
        const { s, a } = face(kind);
        a.d.hid = a.d.under = a.d.air = false;
        s.g.damage(a, a.hp + 10);
        expect(a.dead).toBe(true);
      });
      it('called by a guardian it uses its first move only, and does not sleep', () => {
        const s = enter(arena([]));
        const a = s.g.spawn('enemy', 160, 80, { kind });
        const used = new Set<string>();
        for (let i = 0; i < 1500; i++) {
          s.step(1);
          s.g.save.hp = 6;
          if (a.state === 'windup') used.add(String(a.d.mv));
          expect(a.d.asleep === true || a.d.mask === true).toBe(false);
          expect(a.d.sp).not.toBe('dead');
        }
        expect([...used].filter((m) => m !== def.moves![0]!.id)).toEqual([]);
      });
    });
  }
  it('no painter and no thing is left over', () => {
    const used = new Set(Object.keys(ENEMIES).filter((k) => ENEMIES[k]!.poses).map((k) => ENEMIES[k]!.sprite ?? k));
    expect(paintedFoes().filter((id) => !used.has(id))).toEqual([]);
    expect(thingNames().filter((n) => !paintedThings().includes(n))).toEqual([]);
  });
});

describe('the shapes of attack', () => {
  it('hold what they show', () => {
    expect(within(disc(0, 0, 10), 6, 6)).toBe(true);
    expect(within(disc(0, 0, 10), 8, 8)).toBe(false);
    expect(within(lane(0, 0, 0, 1, 40, 12), 5, 30)).toBe(true);
    expect(within(lane(0, 0, 0, 1, 40, 12), 7, 30)).toBe(false);
    expect(within(lane(0, 0, 0, 1, 40, 12), 0, -3)).toBe(false);
    expect(within(wedge(0, 0, -1, 0, 20, 90), -10, 9)).toBe(true);
    expect(within(wedge(0, 0, -1, 0, 20, 90), -10, 12)).toBe(false);
    expect(within(wedge(0, 0, -1, 0, 20, 90), 10, 0)).toBe(false);
    expect(within(ring(0, 0, 15, 20, 1, 0, 60), -17, 0)).toBe(true);
    expect(within(ring(0, 0, 15, 20, 1, 0, 60), 17, 2)).toBe(false);
    expect(within(ring(0, 0, 15, 20), 5, 0)).toBe(false);
  });
});

describe('fair play', () => {
  it('nobody begins in the first moment, nor at the doorway before he has moved', () => {
    const s = enter(arena(['ledge_ram', 'd01_mossling', 'd02_tidecrawler'], 'open', [[5, 5], [5, 4], [5, 6]]));
    for (let i = 0; i < 53; i++) {
      s.step(1);
      expect(foesOf(s).some((a) => a.state === 'windup')).toBe(false);
    }
  });
  it('two attacks never begin in the same moment', () => {
    const s = enter(arena(['ledge_ram', 'ledge_ram', 'ledge_ram', 'ledge_ram']));
    const was = new Map<string, string>();
    let last = -9;
    let most = 0;
    for (let i = 0; i < 2400; i++) {
      s.step(1, { x: Math.sin(i / 50), y: 0 });
      s.g.save.hp = 6;
      let busy = 0;
      for (const a of foesOf(s)) {
        if (a.dead) continue; // (It fell in the middle of its own wind-up.)
        if (a.state === 'windup' && was.get(a.id) !== 'windup') {
          expect(s.g.time - last).toBeGreaterThanOrEqual(0.34);
          last = s.g.time;
        }
        if (a.state === 'windup' || a.state === 'strike') busy++;
        was.set(a.id, a.state);
      }
      most = Math.max(most, busy);
    }
    expect(most).toBe(2);
  });
  it('the aim stands still for the last moment, and strikes where he was when he blinks away', () => {
    const { s, a } = face('ledge_ram', 60);
    begin(a, s.g, 'charge');
    s.step(20);
    s.g.p.y -= 40;
    s.step(4);
    expect(a.d.lock).toBe(true);
    expect(a.d.ay).toBe(0);
    expect(a.d.ax).toBe(-1);
  });
  it('slows to 60% for a second at most, holds for 0.8 s at most and not again at once; a dodge frees him', () => {
    const { s, a } = face('ledge_ram', 60);
    slowHero(s.g, 9);
    expect(paceOf(s.g)).toBe(0.6);
    s.g.time += 1.05;
    expect(paceOf(s.g)).toBe(1);
    expect(gripHero(s.g, a, 5)).toBe(true);
    expect(paceOf(s.g)).toBe(0);
    s.press('dodge');
    expect(paceOf(s.g)).toBe(1);
    expect(gripHero(s.g, a, 0.5)).toBe(false);
  });
  it('a throw never carries him over an edge', () => {
    const { s, a } = face('ledge_ram', 20, 'pits');
    const g = s.g;
    a.x = 9 * 16;
    a.y = 7.5 * 16 - 6;
    g.p.x = 7 * 16 + 9;
    g.p.y = 7.5 * 16 - 4;
    begin(a, g, 'hook');
    until(s, () => a.state === 'rest', 120);
    s.step(40);
    expect(g.save.hp).toBeLessThan(6 * 9);
    expect(g.p.fallT).toBeLessThanOrEqual(0);
    expect(heroX(g)).toBeGreaterThan(7 * 16);
  });
  it('a wall between them: no blow through it', () => {
    const { s, a } = face('d02_tidecrawler', 26);
    const tx = Math.floor((midX(a) - 13) / 16);
    const ty = Math.floor(midY(a) / 16);
    begin(a, s.g, 'arm');
    until(s, () => Number(a.d.tell) - a.t < 0.05);
    const hp = s.g.save.hp;
    setTile(s.g.map, 'objects', tx, ty, 'statue');
    s.g.map.collision[cellIndex(s.g.map, tx, ty)] = TERRAIN.solid;
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(hp);
  });
});

describe('things on the floor', () => {
  it('at most eight, none on a doorway side or in a wall, gone when he leaves', () => {
    const { s } = face('d02_tidecrawler', 60);
    for (let i = 0; i < 14; i++) lay(s.g, 'ink', 40 + i * 9, 60);
    s.step(1);
    expect(s.g.actors.filter((t) => t.type === 'foething' && !t.remove).length).toBe(8);
    expect(lay(s.g, 'ink', 8, 60)).toBeNull();
    s.place(16, 5);
    s.step(3);
    expect(s.g.actors.some((t) => t.type === 'foething' && !t.remove)).toBe(false);
  });
  it('ink slows him while he stands in it and hurts nobody', () => {
    const { s } = face('d02_tidecrawler', 90);
    lay(s.g, 'ink', heroX(s.g), heroY(s.g));
    const hp = s.g.save.hp;
    s.step(3);
    expect(paceOf(s.g)).toBe(0.6);
    expect(s.g.save.hp).toBe(hp);
  });
  it('a thrown thing marks where it comes down', () => {
    const { s } = face('d02_tidecrawler', 90);
    const t = lob(s.g, 'jar', 100, 60, 140, 90, 0.6);
    s.step(10);
    const m = marksOf(t, s.g);
    expect(m).toHaveLength(1);
    expect(m[0]!.shape.x).toBe(140);
    expect(Number(t.d.z)).toBeGreaterThan(5);
    s.step(40);
    expect(t.state).toBe('lie');
  });
  it('a kicked jar rolls off and hurts a creature', () => {
    const s = enter(arena(['ledge_ram'], 'open', [[9, 5]]));
    s.step(5);
    const a = foesOf(s)[0]!;
    const jar = lay(s.g, 'jar', midX(a) - 40, midY(a))!;
    s.g.hitActor(jar, blow(100, 0));
    until(s, () => a.hp < a.maxHp, 60);
    expect(a.hp).toBe(a.maxHp - 2);
  });
});

describe('Mossling', () => {
  it('plays dead when he looks at it from near, and runs with a squeak when it is struck', () => {
    const { s, a } = face('d01_mossling', 22);
    a.d.cool = 9;
    expect(until(s, () => a.d.sp === 'dead' && a.state === 'special', 30)).toBeGreaterThanOrEqual(0);
    expect(String(a.d.pose)).toMatch(/dead|peek/);
    a.inv = 0;
    s.g.hitActor(a, blow(100, 0));
    s.step(1);
    expect(a.hp).toBe(1);
    expect(a.d.sp).toBe('flee');
  });
  it('steps back three times before it runs, and lies there after', () => {
    const { s, a } = face('d01_mossling', 30);
    const x = a.x;
    begin(a, s.g, 'bump');
    s.step(28);
    expect(a.x - x).toBeGreaterThan(6);
    until(s, () => a.state === 'rest');
    s.step(2);
    expect(a.d.pose).toBe('back');
  });
  it('rolls away in the wind and pops in the fire', () => {
    const { s, a } = face('d01_mossling', 24);
    a.hp = a.maxHp = 9;
    const x = a.x;
    s.g.hitActor(a, blow(200, 0, 0, 'gale'));
    s.step(20);
    expect(a.x - x).toBeGreaterThan(30);
    a.inv = 0;
    s.g.hitActor(a, blow(50, 0, 1, 'flame'));
    expect(s.g.sfx).toContain('foe_d01_mossling_pop');
    expect(a.hp).toBe(7);
  });
  it('rides on a big one and jumps down at him', () => {
    const s = enter(arena(['d01_husk', 'd01_mossling'], 'open', [[10, 5], [11, 5]]));
    s.step(80);
    const [host, a] = foesOf(s) as [Actor, Actor];
    expect(a.d.on).toBe(host.id);
    expect(Math.abs(midX(a) - midX(host))).toBeLessThan(1);
    s.g.p.x = midX(host) - 30;
    s.g.p.y = midY(host);
    s.g.p.inv = 99;
    expect(until(s, () => a.state === 'windup' && a.d.mv === 'drop', 400)).toBeGreaterThanOrEqual(0);
    expect(until(s, () => a.state === 'rest', 200)).toBeGreaterThanOrEqual(0);
    s.step(2);
    expect(a.d.on).toBe('');
    // Its mount falls: it is on the floor again.
    const t = enter(arena(['d01_husk', 'd01_mossling'], 'open', [[10, 5], [11, 5]]));
    t.step(20);
    const [h, b] = foesOf(t) as [Actor, Actor];
    t.g.damage(h, 99);
    t.step(2);
    expect(b.d.on).toBe('');
    expect(b.stun).toBeGreaterThan(0);
  });
  it('in ice it slides like a stone and hurts whom it meets', () => {
    const s = enter(arena(['d01_mossling', 'ledge_ram'], 'open', [[8, 5], [10, 5]]));
    s.step(2);
    const [a, ram] = foesOf(s) as [Actor, Actor];
    a.hp = a.maxHp = 6;
    s.g.hitActor(a, blow(20, 0, 1, 'frost'));
    expect(a.frozen).toBeGreaterThan(0);
    a.inv = 0;
    const x = a.x;
    s.g.hitActor(a, blow(90, 0));
    s.step(20);
    expect(a.x - x).toBeGreaterThan(15);
    expect(ram.hp).toBe(ram.maxHp - 2);
  });
});

describe('Vase Octopus', () => {
  const strike = (s: Sim, a: Actor): void => { a.inv = 0; s.g.hitActor(a, blow(80, 0)); };
  it('is safe in its jar; three blows break it and it runs about bare', () => {
    const { s, a } = face('d02_tidecrawler', 24);
    strike(s, a);
    expect(a.hp).toBe(5);
    s.step(1);
    expect(a.d.pose).toBe('hidden');
    strike(s, a);
    strike(s, a);
    expect(a.d.form).toBe('bare');
    s.step(40);
    expect(ENEMIES.d02_tidecrawler!.poses![a.frame]).toMatch(/^bare/);
    strike(s, a);
    expect(a.hp).toBe(4);
  });
  it('is hurt while it warns, strikes and rests', () => {
    const { s, a } = face('d02_tidecrawler', 24);
    begin(a, s.g, 'arm');
    s.step(5);
    strike(s, a);
    expect(a.hp).toBe(4);
  });
  it('Frost splits the jar; Telekinesis takes it, and it comes back for it', () => {
    const one = face('d02_tidecrawler', 24);
    one.s.g.hitActor(one.a, blow(20, 0, 1, 'frost'));
    expect(one.a.d.naked).toBe(true);
    expect(one.a.frozen).toBeGreaterThan(0);
    const two = face('d02_tidecrawler', 60);
    two.s.g.hitActor(two.a, blow(-100, 0, 1, 'telekinesis'));
    expect(two.a.d.naked).toBe(true);
    const jar = two.s.g.actors.find((t) => t.props.thing === 'jar')!;
    const x = jar.x;
    two.s.step(15);
    expect(jar.x).toBeLessThan(x - 15);
    two.s.g.p.x = 30;
    two.s.g.p.y = 30;
    two.a.d.cool = 99;
    expect(until(two.s, () => two.a.d.naked === false, 480)).toBeGreaterThan(0);
  });
  it('rolls into the wall and is dizzy', () => {
    const { s, a } = face('d02_tidecrawler', 60);
    begin(a, s.g, 'roll');
    until(s, () => a.state === 'rest', 300);
    s.step(2);
    expect(a.d.pose).toBe('dizzy');
    expect(until(s, () => a.state !== 'rest', 200)).toBeGreaterThan(84);
  });
});

describe('Ledge Ram', () => {
  it('runs until the wall and sees stars', () => {
    const { s, a } = face('ledge_ram', 60);
    s.g.p.inv = 9;
    begin(a, s.g, 'charge');
    until(s, () => a.state === 'rest', 300);
    s.step(1);
    expect(a.d.pose).toBe('stunned');
    expect(a.x).toBeLessThan(30);
  });
  it('sways at an edge; there the wind takes it', () => {
    const { s, a } = face('ledge_ram', 50, 'pits');
    const g = s.g;
    a.x = 9 * 16;
    a.y = 2.5 * 16;
    g.p.x = 5 * 16;
    g.p.y = a.y + 2;
    g.p.inv = 9;
    begin(a, g, 'charge');
    until(s, () => a.state === 'rest', 300);
    s.step(1);
    expect(String(a.d.pose)).toMatch(/teeter/);
    expect(a.d.teeter).toBe(true);
    g.hitActor(a, blow(-200, 0, 0, 'gale'));
    expect(a.dead).toBe(true);
  });
  it('jumps over a shot, but not over a spell', () => {
    const { s, a } = face('ledge_ram', 60);
    const bolt = { vx: 100, vy: 0, spell: null };
    expect(slips(a, s.g, { ...bolt, spell: 'flame' })).toBe(false);
    expect(slips(a, s.g, bolt)).toBe(true);
    s.step(10);
    expect(Number(a.d.z)).toBeGreaterThan(8);
    until(s, () => a.state === 'idle');
    expect(slips(a, s.g, bolt)).toBe(false);
  });
  it('two that run into each other are both hurt', () => {
    const s = enter(arena(['ledge_ram', 'ledge_ram'], 'open', [[5, 5], [10, 5]]));
    s.step(70);
    const [a, b] = foesOf(s) as [Actor, Actor];
    a.y = b.y = s.g.p.y = 84;
    a.x = 60;
    b.x = 170;
    s.g.p.x = 115;
    s.g.p.inv = 99;
    begin(a, s.g, 'charge');
    begin(b, s.g, 'charge');
    s.g.p.y += 1;
    until(s, () => a.hp < a.maxHp || b.hp < b.maxHp, 200);
    expect(a.hp).toBe(a.maxHp - 3);
    expect(b.hp).toBe(b.maxHp - 3);
  });
  it('frozen in its run it slides on', () => {
    const { s, a } = face('ledge_ram', 70);
    s.g.p.inv = 9;
    begin(a, s.g, 'charge');
    until(s, () => a.state === 'strike');
    s.step(3);
    const x = a.x;
    s.g.hitActor(a, blow(0, 0, 1, 'frost'));
    s.step(15);
    expect(x - a.x).toBeGreaterThan(20);
  });
});

describe('the rest of the engine', () => {
  it('noise wakes sleepers and makes the timid duck', () => {
    const { s, a } = face('d01_mossling', 80);
    a.d.asleep = true;
    a.d.saw = false;
    noise(s.g, midX(a) + 100, midY(a), 60);
    expect(a.d.asleep).toBe(true);
    noise(s.g, midX(a) + 40, midY(a), 60);
    expect(a.d.asleep).toBe(false);
    a.state = 'idle';
    noise(s.g, midX(a), midY(a), 60);
    expect(a.d.sp).toBe('duck');
  });
  it('blows and bolts go past whoever is in the air or in the ground', () => {
    const { s, a } = face('ledge_ram', 20);
    a.d.air = true;
    expect(untouched(a, s.g)).toBe(true);
    expect(s.g.strike(a.x, a.y, a.w, a.h, blow(1, 0))).toBe(0);
    a.d.air = false;
    a.d.under = true;
    expect(s.g.strike(a.x, a.y, a.w, a.h, blow(1, 0))).toBe(0);
  });
  it('creatures without moves are not touched by any of it', () => {
    const s = enter(arena(['d08_rift_crawler' in ENEMIES ? 'd08_rift_crawler' : 'stone_golem']));
    s.step(120);
    const a = foesOf(s)[0]!;
    expect(untouched(a, s.g)).toBe(false);
    expect(marksOf(a, s.g)).toEqual([]);
    expect(a.d.mv).toBeUndefined();
  });
  it('pictures are found by name and view, and what is missing falls back', () => {
    const ram = ENEMIES.ledge_ram!;
    expect(ram.poses![frameOf(ram, 'wind', 'down')]).toBe('front_wind');
    expect(ram.poses![frameOf(ram, 'attack', 'up')]).toBe('back_attack');
    expect(ram.poses![frameOf(ram, 'wind2', 'down')]).toBe('front_wind');
    expect(ram.poses![frameOf(ram, 'hook', 'up')]).toBe('back_wind');
    expect(ram.poses![frameOf(ram, 'hook2', 'down')]).toBe('front_attack');
    expect(ram.poses![frameOf(ram, 'wind', 'left')]).toBe('wind');
    expect(ram.poses![frameOf(ram, 'nothing', 'left')]).toBe('rest');
    expect(materialOf({ type: 'enemy', def: ram, props: { kind: 'ledge_ram' } } as unknown as Actor)).toBe('fur');
  });
});
