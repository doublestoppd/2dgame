// Regression tests for the second playtest batch: late-game damage, boss
// length, fishing, Vaelkor, interact choice, poison water, Rimefang, the
// Abyssal Maw's safe spot, the dog over a drop and the debug jump.

import { describe, expect, it } from 'vitest';
import { SIM_DT, TILE } from '../src/core/config';
import { cellIndex, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { BOSSES, registerBoss } from '../src/game/bossapi';
import '../src/game/bosses';
import '../src/game/bosses/d02_abyssal_maw';
import '../src/game/bosses/opt_rimefang';
import { vaelkorPhase, vaelkorSeen } from '../src/game/bosses/vaelkor';
import { DUNGEONS, ENEMIES, FISH, ITEMS, SHOPS } from '../src/game/data';
import { bossSpots, gotoBoss, gotoDungeon, heartsForTiers } from '../src/game/debug';
import { expectedCatch, FISHING, fishFlag, landFish } from '../src/game/fishing';
import { begin } from '../src/game/foes/table';
import { BOSS_TUNE } from '../src/game/game';
import { maxHp } from '../src/game/save';
import type { Actor, Hit } from '../src/game/types';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const strike = (dmg: number): Hit => ({ dmg, kx: 0, ky: 0, spell: null, kind: 'melee' });
const setTerrain = (m: GameMap, tx: number, ty: number, k: number): void => {
  m.collision[cellIndex(m, tx, ty)] = k;
};

describe('late-game damage', () => {
  const tierOf = (id: string): number => DUNGEONS.find((d) => id.startsWith(`${d.id}_`))?.tier ?? 0;

  it('ordinary tier 3 and 4 enemies cost half a heart by touch or shot', () => {
    let seen = 0;
    for (const [id, def] of Object.entries(ENEMIES)) {
      if (tierOf(id) < 3) continue;
      seen++;
      expect(def.dmg, id).toBe(1);
      if (def.shot) expect(def.shot.dmg, id).toBe(1);
      if (def.ai === 'heavy') expect(def.slam, id).toBe(2);
    }
    expect(seen).toBeGreaterThanOrEqual(20);
  });

  const slam = (kind: string): number => {
    const w = sim(openMap(), 'test', 's');
    w.g.p.grace = 0;
    const e = w.g.spawn('enemy', w.g.p.x + 16, w.g.p.y, { kind });
    // (A creature made of moves is asked for its hardest blow; it says itself how long it warns.)
    const move = [...(e.def?.moves ?? [])].sort((p, q) => q.dmg - p.dmg)[0];
    if (move) {
      begin(e, w.g, move.id);
      e.t = Number(e.d.tell) - 0.01;
    } else {
      e.state = 'windup';
      e.t = 0.69;
    }
    const hp = w.g.save.hp;
    w.step(3);
    return hp - w.g.save.hp;
  };

  it('a heavy slam does what the table says, with nothing added', () => {
    expect(slam('d07_magma_golem')).toBe(2);
    expect(slam('d08_fracture_golem')).toBe(2);
    expect(slam('stone_golem')).toBe(ENEMIES.stone_golem!.dmg);
    expect(slam('d01_husk')).toBe(1);
  });
});

describe('boss length', () => {
  registerBoss('test_dummy', { name: 'Dummy', w: 16, h: 16, hp: 28 });

  /** Strike as fast as the wand allows for `seconds`; returns the health taken. */
  const pound = (w: Sim, boss: Actor, dmg: number, seconds: number): number => {
    const before = boss.hp;
    let cd = 0;
    for (let t = 0; t < seconds; t += SIM_DT) {
      if (cd <= 0) {
        boss.inv = 0;
        w.g.hitActor(boss, strike(dmg));
        cd = 0.35;
      }
      cd -= SIM_DT;
      w.step(1);
    }
    return before - boss.hp;
  };
  const dummy = (props: Record<string, string>): { w: Sim; boss: Actor } => {
    const w = sim(openMap(), 'test', 's');
    const boss = w.g.spawn('boss', w.g.p.x + 60, w.g.p.y, { boss: 'test_dummy', ...props });
    w.step(2);
    return { w, boss };
  };

  it('a miniboss loses at most about a quarter of its health in one opening, whatever the wand does', () => {
    for (const dmg of [2, 4, 6]) {
      const { w, boss } = dummy({});
      const took = pound(w, boss, dmg, 2.5);
      expect(took, `strike ${dmg}`).toBeGreaterThanOrEqual(w.g.bossCap(boss));
      expect(took, `strike ${dmg}`).toBeLessThan(w.g.bossCap(boss) + dmg);
      // Braced: more blows in the same opening glance off.
      expect(pound(w, boss, dmg, 0.4)).toBe(0);
    }
  });

  it('the guard lasts 3 s at most, then the next opening counts afresh', () => {
    const { w, boss } = dummy({});
    pound(w, boss, 6, 1);
    const hp = boss.hp;
    expect(w.g.bossBraced(boss)).toBe(true);
    w.step(Math.ceil(BOSS_TUNE.guardMax / SIM_DT) + 2);
    expect(w.g.bossBraced(boss)).toBe(false);
    w.g.hitActor(boss, strike(6));
    expect(boss.hp).toBe(hp - 6);
  });

  it('the guard drops when the boss begins its next move, but never inside 1.2 s', () => {
    const { w, boss } = dummy({});
    boss.state = 'tired';
    pound(w, boss, 6, 0.5);
    expect(w.g.bossBraced(boss)).toBe(true);
    boss.state = 'idle';
    w.step(Math.round(0.4 / SIM_DT));
    expect(w.g.bossBraced(boss)).toBe(true);
    w.step(Math.round(0.8 / SIM_DT));
    expect(w.g.bossBraced(boss)).toBe(false);
  });

  it('bosses that close their own openings are left to it', () => {
    for (const id of ['d01_hollow_bloom', 'd06_the_unseen', 'd08_veilkeeper']) expect(BOSSES[id]!.ownCap, id).toBe(true);
    registerBoss('test_own', { name: 'Own', w: 16, h: 16, hp: 28, ownCap: true });
    const w = sim(openMap(), 'test', 's');
    const boss = w.g.spawn('boss', w.g.p.x + 60, w.g.p.y, { boss: 'test_own' });
    w.step(2);
    expect(pound(w, boss, 6, 1.2)).toBe(24);
  });

  it('every boss takes 3 to 4 openings (miniboss, cave boss) or 5 to 7 (guardian) with the Strike of its point in the journey', () => {
    const w0 = sim(shippedMaps(), 'd01_f1', 'entrance');
    const spots = bossSpots(w0.g).filter((s) => s.kind !== 'final' && BOSSES[s.boss]!.ownCap !== true);
    expect(spots.length).toBe(19);
    for (const spot of spots) {
      const tier = DUNGEONS.find((d) => d.id === spot.dungeon)?.tier ?? 0;
      // Relics held on arrival: none to both of the tier's own (a cave boss can be met early or late).
      const relics = spot.kind === 'optional' ? [0, 4, 8] : [2 * (tier - 1), 2 * (tier - 1) + 1];
      for (const r of relics) {
        const dmg = 2 + 0.5 * r;
        registerBoss('test_copy', { name: 'Copy', w: 16, h: 16, hp: BOSSES[spot.boss]!.hp });
        const w = sim(openMap(), 'test', 's');
        const boss = w.g.spawn('boss', w.g.p.x + 60, w.g.p.y, { boss: 'test_copy', dungeon: spot.kind === 'boss' ? spot.dungeon : '' });
        w.step(2);
        let n = 0;
        while (!boss.dead && n < 30) {
          pound(w, boss, dmg, 2.5);
          w.step(Math.ceil(4 / SIM_DT));
          n++;
        }
        const [lo, hi] = spot.kind === 'boss' ? [5, 7] : [3, 4];
        expect(n, `${spot.boss}, strike ${dmg}`).toBeGreaterThanOrEqual(lo);
        expect(n, `${spot.boss}, strike ${dmg}`).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('one huge blow still lands whole (debug one-hit and scripted finishers)', () => {
    const { w, boss } = dummy({});
    w.g.hitActor(boss, strike(999));
    expect(boss.dead).toBe(true);
  });
});

describe('fishing', () => {
  const fresh = (): Sim => sim(openMap(), 'test', 's');
  const TABLES = Object.keys(FISH);
  /** About one catch every 4 s without bait (3 s average wait, the reel, the result). */
  const PER_MIN = 15;

  it('pays 40 to 60 crowns a minute in every water', () => {
    expect(TABLES.length).toBe(5);
    for (const t of TABLES) {
      const perMin = expectedCatch(fresh().g, t) * PER_MIN;
      expect(perMin, t).toBeGreaterThanOrEqual(40);
      expect(perMin, t).toBeLessThanOrEqual(60);
    }
  });

  it('every water keeps a rare fish worth 20 crowns or more, at 8 in 100 or rarer', () => {
    for (const t of TABLES) {
      const rare = FISH[t]!.filter((f) => f.crowns >= FISHING.rareCrowns);
      const total = FISH[t]!.reduce((n, f) => n + f.weight, 0);
      expect(rare.length, t).toBeGreaterThanOrEqual(1);
      for (const f of rare) expect(f.weight / total, f.name).toBeLessThanOrEqual(0.08);
    }
  });

  it('Fine Bait earns back more than it costs in every shop and water', () => {
    const prices = Object.values(SHOPS).flatMap((s) => s.stock.filter((x) => x.item === 'item:bait').map((x) => x.price));
    expect(prices.length).toBe(10);
    const dearest = Math.max(...prices, ITEMS.bait!.price!);
    for (const t of TABLES) {
      const plain = expectedCatch(fresh().g, t);
      const w = fresh();
      w.g.save.items.bait = 3;
      expect(expectedCatch(w.g, t) - dearest, t).toBeGreaterThan(plain * 0.85);
    }
  });

  it('bait is used up one a catch and keeps the commonest fish away', () => {
    const w = fresh();
    w.g.save.items.bait = 20;
    for (let i = 0; i < 20; i++) expect(landFish(w.g, 'common')!.fish.name).not.toBe('River Minnow');
    expect(w.g.save.items.bait).toBe(0);
    expect(w.g.save.items.fish_caught).toBe(20);
  });

  it('a quest fish is certain by the 8th catch while its quest is open, in all three quests', () => {
    for (const [t, f] of TABLES.flatMap((id) => FISH[id]!.filter((x) => x.quest).map((x) => [id, x] as const))) {
      // Whatever the dice do, eight catches are enough: tried from many starting points of the dice.
      for (let seed = 0; seed < 40; seed++) {
        const w = fresh();
        for (let i = 0; i < seed * 7; i++) w.g.rand();
        w.g.save.quests[f.quest!] = 'fish';
        let n = 0;
        while (!w.g.flag(fishFlag(f)) && n < 50) {
          landFish(w.g, t);
          n++;
        }
        expect(n, `${f.name} seed ${seed}`).toBeLessThanOrEqual(FISHING.questCap);
        expect(Object.keys(w.g.save.items).filter((k) => k.startsWith('fishrun_'))).toEqual([]);
      }
    }
    expect(TABLES.flatMap((id) => FISH[id]!).filter((x) => x.quest).map((x) => x.name).sort()).toEqual(['Cinder Eel', 'Frost Pike', 'Mirror Carp']);
  });

  it('without the quest nothing is forced', () => {
    const w = fresh();
    let carp = 0;
    for (let i = 0; i < 200; i++) if (landFish(w.g, 'lake')!.fish.name === 'Mirror Carp') carp++;
    expect(carp).toBeGreaterThan(4);
    expect(carp).toBeLessThan(200 / FISHING.questCap);
  });
});

describe('interact', () => {
  it('picks the thing straight ahead and nearest, not the last one within reach', () => {
    for (const order of [0, 1]) {
      const m = openMap();
      const ahead = { id: 'ahead', type: 'sign', x: 10, y: 9, w: 1, h: 1, props: { text: 'Ahead.' } };
      const beside = { id: 'beside', type: 'sign', x: 11, y: 9, w: 1, h: 1, props: { text: 'Beside.' } };
      m.entities.push(...(order === 0 ? [ahead, beside] : [beside, ahead]));
      const w = sim(m, 'test', 's');
      w.place(10, 10);
      // Stand toward the right edge of the tile: the probe box reaches both signs.
      w.g.p.x = 10 * TILE + 5;
      w.g.p.facing = 'up';
      expect(w.g.facingActor()?.id, `order ${order}`).toBe('ahead');
      w.g.p.x = 11 * TILE + 1;
      expect(w.g.facingActor()?.id, `order ${order}`).toBe('beside');
    }
  });

  it('of two things in line, takes the nearer', () => {
    const m = openMap();
    m.entities.push({ id: 'far', type: 'sign', x: 10, y: 8, w: 1, h: 2, props: { text: 'Far.' } });
    const w = sim(m, 'test', 's');
    const near = w.g.spawn('chest', 10 * TILE + 2, 9 * TILE + 12, { item: 'crowns:1' }, 'near');
    near.w = 12;
    near.h = 8;
    w.place(10, 10);
    w.g.p.y += 2;
    w.g.p.facing = 'up';
    expect(w.g.facingActor()?.id).toBe('near');
  });
});

describe('interact past an opened chest', () => {
  it('a press that an opened chest ignores goes to the door beside it', () => {
    const m = openMap();
    m.entities.push({ id: 'box', type: 'chest', x: 10, y: 11, w: 1, h: 1, props: { item: 'crowns:1' } });
    m.entities.push({ id: 'gate', type: 'door', x: 11, y: 10, w: 1, h: 1, props: { lock: 'cond', cond: 'never_set', text: 'Shut.' } });
    const w = sim(m, 'test', 's');
    w.g.actor('box')!.frame = 1;
    w.place(10, 10);
    w.g.p.facing = 'right';
    w.g.p.y += 3;
    // The chest comes first on the map and is within reach, but the door is what the hero faces.
    expect(w.g.facingActors().map((a) => a.id)).toEqual(['gate', 'box']);
    w.press('interact');
    w.step(2);
    expect(w.g.script.active).toBe(true);
    w.skipText();
    // Were the chest ranked first, the press still reaches the door: an opened chest has nothing to say.
    const box = w.g.actor('box')!;
    const gate = w.g.actor('gate')!;
    w.g.actors = [gate, box, ...w.g.actors.filter((a) => a !== box && a !== gate)];
    box.y = gate.y;
    box.x = gate.x - 2;
    expect(w.g.facingActors()[0]?.id).toBe('box');
    w.press('interact');
    w.step(2);
    expect(w.g.script.active).toBe(true);
  });
});

describe('poison water', () => {
  const pool = (): Sim => {
    const m = openMap();
    for (let x = 12; x <= 14; x++) setTerrain(m, x, 10, TERRAIN.poison);
    const w = sim(m, 'test', 's');
    w.g.p.grace = 0;
    w.g.dog = null;
    return w;
  };

  it('hurts on the first step in, then once a second', () => {
    const w = pool();
    w.place(13, 10);
    w.step(1);
    expect(w.g.save.hp).toBe(5);
    w.step(Math.round(0.9 / SIM_DT));
    expect(w.g.save.hp).toBe(5);
    w.step(Math.round(0.2 / SIM_DT));
    expect(w.g.save.hp).toBe(4);
  });

  it('stepping out and in again inside the moment of safety is not a second free hit', () => {
    const w = pool();
    w.place(13, 10);
    w.step(1);
    w.place(10, 10);
    w.step(2);
    w.place(13, 10);
    w.step(2);
    expect(w.g.save.hp).toBe(5);
  });
});

describe('Rimefang', () => {
  it('does not hurt by touch while it rests, and does while it hunts', () => {
    const touch = (state: string): number => {
      const w = sim(openMap(), 'test', 's');
      const boss = w.g.spawn('boss', w.g.p.x - 2, w.g.p.y - 2, { boss: 'opt_rimefang' });
      w.step(1);
      w.g.p.grace = 0;
      w.g.p.inv = 0;
      boss.x = w.g.p.x - 4;
      boss.y = w.g.p.y - 2;
      boss.state = state;
      boss.t = 0;
      const hp = w.g.save.hp;
      w.step(2);
      return hp - w.g.save.hp;
    };
    expect(touch('rest')).toBe(0);
    expect(touch('idle')).toBe(1);
  });
});

describe('boss fights on the shipped maps', () => {
  const maps = shippedMaps();
  const at = (boss: string): { w: Sim; a: Actor } => {
    const w = sim(maps, 'd01_f1', 'entrance');
    const spot = bossSpots(w.g).find((s) => s.boss === boss)!;
    expect(gotoBoss(w.g, spot)).toBe(true);
    w.step(2);
    w.skipText();
    if (boss === 'vaelkor') w.g.setFlag('seen.veil_throne_2'); // (the words at the throne have been said: he stands up)
    return { w, a: w.g.actor(spot.entity)! };
  };

  it('the Abyssal Maw reaches a hero who stands back from every pool, in its first phase', () => {
    const { w, a } = at('d02_abyssal_maw');
    const g = w.g;
    const room = g.rooms.find((r) => r.id === a.room)!;
    // The floor tile of the room farthest from any water.
    let best: [number, number, number] | null = null;
    for (let ty = room.y / TILE; ty < (room.y + room.h) / TILE; ty++) {
      for (let tx = room.x / TILE; tx < (room.x + room.w) / TILE; tx++) {
        if (g.terrain(tx, ty) !== TERRAIN.floor) continue;
        let d = 99;
        for (let y = ty - 4; y <= ty + 4; y++) for (let x = tx - 4; x <= tx + 4; x++) if (g.terrain(x, y) === TERRAIN.deep) d = Math.min(d, Math.max(Math.abs(x - tx), Math.abs(y - ty)));
        if (!best || d > best[2]) best = [tx, ty, d];
      }
    }
    expect(best![2], 'a tile no slam reaches exists').toBeGreaterThanOrEqual(3);
    w.place(best![0], best![1]);
    const hp = g.save.hp;
    let warned = 0;
    for (let i = 0; i < 12 / SIM_DT && g.save.hp === hp; i++) {
      w.place(best![0], best![1]);
      g.p.kx = g.p.ky = 0;
      if (a.d.spit === true) warned += SIM_DT;
      w.step(1);
    }
    expect(a.hp).toBe(a.maxHp);
    expect(g.save.hp, 'standing still there is no longer safe').toBeLessThan(hp);
    expect(warned, 'the spit is warned of').toBeGreaterThanOrEqual(0.6);
  });

  it('Vaelkor is whole again when the hero walks out of the throne room and back', () => {
    const { w, a } = at('vaelkor');
    const g = w.g;
    for (let i = 0; i < 200 && a.state === 'sleep'; i++) {
      g.p.inv = 5;
      w.step(1);
    }
    expect(g.boss).toBe(a);
    a.hp = 30;
    a.d.ph = 3;
    const hall = g.rooms.find((r) => r.name === 'Hall of Watchers')!;
    w.place(hall.x / TILE + 5, hall.y / TILE + 4);
    w.step(40);
    expect(g.room?.id).toBe(hall.id);
    expect(g.boss).toBeNull();
    expect(a.hp).toBe(a.maxHp);
    expect(vaelkorPhase(a)).toBe(1);
    expect(a.state).toBe('sleep');
    expect([a.x, a.y]).toEqual([a.homeX, a.homeY]);
    expect(g.actor('vk_pylon_a')).toBeUndefined();
  });

  it("Vaelkor's false images scatter when struck or shot", () => {
    const { w, a } = at('vaelkor');
    const g = w.g;
    for (let i = 0; i < 200 && a.state === 'sleep'; i++) {
      g.p.inv = 5;
      w.step(1);
    }
    a.d.ph = 3;
    a.state = 'idle';
    a.t = 0;
    const set = (): void => {
      a.d.d1x = a.x - 64;
      a.d.d1y = a.y + 48;
      a.d.d2x = a.x + 64;
      a.d.d2y = a.y + 48;
      a.d.d1gone = a.d.d2gone = 0;
      a.t = 0;
      g.p.inv = 5;
      g.p.cd = {};
      g.revealT = 0;
    };
    set();
    g.p.x = Number(a.d.d1x) - 13;
    g.p.y = Number(a.d.d1y) + 4;
    g.p.facing = 'right';
    w.press('melee');
    expect(Number(a.d.d1gone)).toBeGreaterThan(g.time);
    expect(Number(a.d.d2gone)).toBe(0);
    expect(g.fx.some((f) => f.text === 'A COPY')).toBe(true);
    expect(a.hp).toBe(a.maxHp);
    set();
    g.p.x = Number(a.d.d2x) - 40;
    g.p.y = Number(a.d.d2y) + 4;
    w.press('ranged');
    for (let i = 0; i < 30; i++) {
      a.t = 0;
      w.step(1);
    }
    expect(Number(a.d.d2gone)).toBeGreaterThan(g.time);
  });

  it('Vaelkor never winds up an attack out of sight unless its warning is drawn around the hero', () => {
    const { w, a } = at('vaelkor');
    const g = w.g;
    const room = g.rooms.find((r) => r.id === a.room)!;
    let teles = 0;
    let last = '';
    for (const [tx, ty] of [[2, 15], [17, 15], [2, 2], [10, 9]] as const) {
      for (let i = 0; i < 25 / SIM_DT; i++) {
        g.p.x = room.x + tx * TILE;
        g.p.y = room.y + ty * TILE;
        g.p.kx = g.p.ky = 0;
        g.p.inv = 5;
        g.save.hp = maxHp(g.save);
        if (g.script.active) w.skipText();
        w.step(1);
        if (a.state === 'tele' && last !== 'tele') {
          teles++;
          const kind = String(a.d.kind);
          if (!vaelkorSeen(a, g)) expect(['erupt', 'cage'], `unseen ${kind} with the hero at ${tx},${ty}`).toContain(kind);
        }
        last = a.state;
      }
    }
    expect(teles).toBeGreaterThan(20);
  });
});

describe('the dog', () => {
  it('is at the hero\'s side at once when the ground under him is a drop', () => {
    const m = openMap();
    for (let y = 8; y <= 12; y++) for (let x = 4; x <= 6; x++) setTerrain(m, x, y, TERRAIN.pit);
    const w = sim(m, 'test', 's');
    const d = w.g.dog!;
    // A bridge faded, or the hero Blinked over: the dog is left standing on nothing.
    d.x = 5 * TILE;
    d.y = 10 * TILE;
    w.step(1);
    expect(w.g.terrainAtPx(d.x + 6, d.y + 4)).toBe(TERRAIN.floor);
    expect(Math.hypot(d.x - w.g.p.x, d.y - w.g.p.y)).toBeLessThan(20);
    expect(d.sit).toBe(true);
  });

  it('still swims', () => {
    const m = openMap();
    for (let y = 8; y <= 12; y++) for (let x = 4; x <= 6; x++) setTerrain(m, x, y, TERRAIN.deep);
    const w = sim(m, 'test', 's');
    const d = w.g.dog!;
    d.x = 5 * TILE;
    d.y = 10 * TILE;
    w.step(1);
    expect(Math.abs(d.x - 5 * TILE)).toBeLessThan(4);
  });
});

describe('debug jump', () => {
  const maps = shippedMaps();

  it('starts each dungeon with 3 hearts plus one for every finished tier', () => {
    for (const d of DUNGEONS) {
      const w = sim(maps, 'd01_f1', 'entrance');
      expect(gotoDungeon(w.g, d.id)).toBe(true);
      expect(maxHp(w.g.save) / 2, d.id).toBe(heartsForTiers(d.tier - 1));
      expect(w.g.save.hp, d.id).toBe(maxHp(w.g.save));
    }
    expect([0, 1, 2, 3, 4].map(heartsForTiers)).toEqual([3, 4, 5, 6, 7]);
  });

  it('never takes hearts away from a save that has more', () => {
    const w = sim(maps, 'd01_f1', 'entrance');
    w.g.save.fragments = 30;
    gotoDungeon(w.g, 'd03');
    expect(w.g.save.fragments).toBe(30);
  });

  it('leaves no skipped story talk waiting at the dungeon door', () => {
    const w = sim(maps, 'd01_f1', 'entrance');
    gotoDungeon(w.g, 'd07');
    for (const t of [1, 2, 3]) expect(w.g.flag(`seen.story_tier_${t}`), `tier ${t}`).toBe(true);
    expect(w.g.flag('seen.story_tier_4')).toBe(false);
    // Walk out of the front door: no catch-up talk plays.
    const exit = maps.get('d07_f1')!.entities.find((e) => e.type === 'transition' && !String(e.props.targetMap).startsWith('d07'))!;
    w.g.enterMap(String(exit.props.targetMap), String(exit.props.targetSpawn));
    w.step(3);
    expect(w.g.script.active).toBe(false);
  });
});

