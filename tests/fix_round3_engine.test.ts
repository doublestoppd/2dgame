// Regression tests for the third fix round (engine): fishing income with
// bait, the length of the Hollow Bloom and The Unseen, Vaelkor's cage, boss
// bodies, cancelling a choice, what a shut door says, blocks shoved into a
// corner, and the width of a villager.

import { describe, expect, it } from 'vitest';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import { cellIndex, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { doorNeeds } from '../src/game/behaviors';
import { BOSSES, registerBoss, touch } from '../src/game/bossapi';
import '../src/game/bosses';
import { CAGE_DMG } from '../src/game/bosses/vaelkor';
import { FISH, SCRIPTS, SHOPS } from '../src/game/data';
import { bossSpots, gotoBoss } from '../src/game/debug';
import { catchesPerMinute, expectedCatch, FISHING, fishWeights } from '../src/game/fishing';
import { BOSS_BODY } from '../src/game/game';
import { blockStuck, resetStuckBlocks } from '../src/game/player';
import { choiceCancel } from '../src/game/script';
import type { Actor, Hit, ScriptStep } from '../src/game/types';
import { insideBoss, openMap, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const strike = (dmg: number, spell: string | null = null): Hit => ({ dmg, kx: 0, ky: 0, spell, kind: spell ? 'spell' : 'melee' });
const atBoss = (boss: string): { w: Sim; a: Actor } => {
  const w = sim(maps, 'd01_f1', 'entrance');
  const spot = bossSpots(w.g).find((s) => s.boss === boss)!;
  expect(gotoBoss(w.g, spot)).toBe(true);
  w.step(2);
  w.skipText();
  return { w, a: w.g.actor(spot.entity)! };
};

describe('fishing with Fine Bait', () => {
  const TABLES = Object.keys(FISH);
  const fresh = (bait: boolean): Sim => {
    const w = sim(openMap(), 'test', 's');
    if (bait) w.g.save.items.bait = 5;
    return w;
  };

  it('nets 40 to 60 crowns a minute in every water, at every shop price', () => {
    const prices = Object.values(SHOPS).flatMap((s) => s.stock.filter((x) => x.item === 'item:bait').map((x) => x.price));
    expect(prices.length).toBe(10);
    expect(catchesPerMinute(false)).toBeCloseTo(15, 5);
    expect(catchesPerMinute(true)).toBeGreaterThan(catchesPerMinute(false));
    for (const t of TABLES) {
      const plain = expectedCatch(fresh(false).g, t) * catchesPerMinute(false);
      expect(plain, `${t} without bait`).toBeGreaterThanOrEqual(40);
      expect(plain, `${t} without bait`).toBeLessThanOrEqual(60);
      for (const price of new Set(prices)) {
        const net = (expectedCatch(fresh(true).g, t) - price) * catchesPerMinute(true);
        expect(net, `${t} with bait at ${price}`).toBeGreaterThanOrEqual(40);
        expect(net, `${t} with bait at ${price}`).toBeLessThanOrEqual(60);
      }
    }
  });

  it('is still what to buy for a rare fish or a quest fish: more than twice the chance of each', () => {
    const share = (w: Sim, t: string, pick: (name: string, crowns: number) => boolean): number => {
      const odds = fishWeights(w.g, t);
      const total = odds.reduce((n, o) => n + o.weight, 0);
      return odds.filter((o) => pick(o.fish.name, o.fish.crowns)).reduce((n, o) => n + o.weight, 0) / total;
    };
    for (const t of TABLES) {
      const rare = (_: string, crowns: number): boolean => crowns >= FISHING.rareCrowns;
      expect(share(fresh(true), t, rare), `${t} rare`).toBeGreaterThan(share(fresh(false), t, rare) * 2);
      for (const f of FISH[t]!.filter((x) => x.quest !== undefined)) {
        const it = (name: string): boolean => name === f.name;
        expect(share(fresh(true), t, it), f.name).toBeGreaterThanOrEqual(share(fresh(false), t, it) * 1.7);
      }
    }
  });
});

describe('guardians that close their own openings', () => {
  /** Open the boss with its spell, strike while it stays open, repeat; returns the number of openings it took. */
  const openings = (boss: string, spell: string, dmg: number, isOpen: (a: Actor, w: Sim) => boolean): number => {
    const { w, a } = atBoss(boss);
    const g = w.g;
    g.cheats.invincible = true;
    for (let i = 0; i < 600 && a.state === 'sleep'; i++) w.step(1);
    let n = 0;
    for (let guard = 0; guard < 40 && !a.dead; guard++) {
      for (let i = 0; i < 900 && !isOpen(a, w); i++) {
        a.d.wet = 0;
        g.hitActor(a, strike(0, spell));
        w.step(3);
      }
      expect(isOpen(a, w), `${boss} opens`).toBe(true);
      n++;
      let cd = 0;
      for (let i = 0; i < 900 && isOpen(a, w) && !a.dead; i++) {
        if (cd <= 0) {
          a.inv = 0;
          g.hitActor(a, strike(dmg));
          cd = 0.35;
        }
        cd -= SIM_DT;
        w.step(1);
      }
    }
    expect(a.dead, boss).toBe(true);
    return n;
  };

  it('the Hollow Bloom takes 5 to 7 openings with the Strike of no or one Aetherstone', () => {
    expect(BOSSES.d01_hollow_bloom!.hp).toBe(30);
    for (const dmg of [2, 2.5]) {
      const n = openings('d01_hollow_bloom', 'flame', dmg, (a, w) => Number(a.d.open ?? 0) > w.g.time);
      expect(n, `strike ${dmg}`).toBeGreaterThanOrEqual(5);
      expect(n, `strike ${dmg}`).toBeLessThanOrEqual(7);
    }
  });

  it('The Unseen takes 5 to 7 openings with the Strike of four or five Aetherstones', () => {
    expect(BOSSES.d06_the_unseen!.hp).toBe(56);
    for (const dmg of [4, 4.5]) {
      const n = openings('d06_the_unseen', 'revelation', dmg, (a, w) => Number(a.d.open ?? 0) > w.g.time);
      expect(n, `strike ${dmg}`).toBeGreaterThanOrEqual(5);
      expect(n, `strike ${dmg}`).toBeLessThanOrEqual(7);
    }
  });
});

describe("Vaelkor's cage", () => {
  it('costs one heart at most, even for a hero knocked back inside and caught again', () => {
    const { w, a } = atBoss('vaelkor');
    const g = w.g;
    for (let i = 0; i < 600 && a.state === 'sleep'; i++) w.step(1);
    // A cage whose left wall starts right on the hero; he is then held in the middle until it shuts.
    const px = g.p.x;
    const py = g.p.y;
    const hp = g.save.hp;
    a.x = px + 80;
    a.d.kind = 'cage';
    a.d.cgx = px + PLAYER.hitboxW / 2 + 36;
    a.d.cgy = py + PLAYER.hitboxH / 2;
    a.d.cgHp = hp;
    a.d.cgBlink = false;
    a.state = 'tele';
    a.t = 0;
    g.shots = [];
    let caged = 0;
    for (let i = 0; i < 4 / SIM_DT; i++) {
      if (a.state === 'cage') caged++;
      if (g.save.hp < hp) {
        // Clipped once: now he stands where the walls close.
        g.p.x = Number(a.d.cgx) - PLAYER.hitboxW / 2;
        g.p.y = Number(a.d.cgy) - PLAYER.hitboxH / 2;
        g.p.kx = g.p.ky = 0;
      }
      g.shots = [];
      w.step(1);
      if (caged > 0 && a.state !== 'cage') break;
    }
    expect(caged * SIM_DT, 'the cage ran its time').toBeGreaterThan(1.5);
    expect(g.save.hp, 'the cage bit').toBeLessThan(hp);
    expect(hp - g.save.hp).toBeLessThanOrEqual(CAGE_DMG);
  });
});

describe('boss bodies', () => {
  registerBoss('test_body', {
    name: 'Body',
    w: 20,
    h: 20,
    hp: 50,
    update(a, g) {
      touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
    },
  });
  registerBoss('test_ghost', { name: 'Ghost', w: 20, h: 20, hp: 50, body: () => false });
  const centreX = (w: Sim): number => w.g.p.x + PLAYER.hitboxW / 2;
  const arena = (boss: string, dx: number, dy = 0): { w: Sim; a: Actor } => {
    const w = sim(openMap(), 'test', 's');
    const a = w.g.spawn('boss', w.g.p.x + dx, w.g.p.y + dy - 6, { boss });
    w.g.p.grace = 0;
    w.step(2);
    return { w, a };
  };

  it('the hero cannot walk through a boss, and touching it still hurts', () => {
    const { w, a } = arena('test_body', 40);
    const hp = w.g.save.hp;
    w.step(Math.round(4 / SIM_DT), { x: 1, y: 0 });
    expect(centreX(w), 'still on the near side').toBeLessThan(a.x + a.w / 2);
    expect(insideBoss(w.g, w.g.p.x, w.g.p.y)).toBe(false);
    expect(w.g.save.hp, 'contact damage as before').toBeLessThan(hp);
  });

  it('walking into its side slides him round it instead of snagging', () => {
    const { w, a } = arena('test_body', 40, 9);
    w.g.cheats.invincible = true;
    w.step(Math.round(4 / SIM_DT), { x: 1, y: 0 });
    expect(w.g.p.x, 'past it').toBeGreaterThan(a.x + a.w);
  });

  it('a boss with no body at the moment (burrowed, airborne, faded) is walked through as before', () => {
    const { w, a } = arena('test_ghost', 40);
    w.step(Math.round(4 / SIM_DT), { x: 1, y: 0 });
    expect(w.g.p.x).toBeGreaterThan(a.x + a.w);
    for (const id of ['d03_burrower', 'd04_tempest_wyrm', 'd06_the_unseen', 'd06_faceless_keeper', 'd07_rift_knight', 'd08_betweenwalker', 'd08_veilkeeper', 'd02_abyssal_maw', 'opt_gloomwing', 'vaelkor']) {
      expect(typeof BOSSES[id]!.body, id).toBe('function');
    }
  });

  it('a hero who ends up inside a boss is pushed out within half a second', () => {
    const { w, a } = arena('test_body', 40);
    w.g.cheats.invincible = true;
    a.x = w.g.p.x - 4;
    a.y = w.g.p.y - 7;
    expect(insideBoss(w.g, w.g.p.x, w.g.p.y)).toBe(true);
    w.step(Math.round(0.5 / SIM_DT));
    expect(insideBoss(w.g, w.g.p.x, w.g.p.y)).toBe(false);
    expect(BOSS_BODY.speed).toBeGreaterThan(PLAYER.speed * 1.5);
  });

  it('a dodge still passes through a boss', () => {
    const { w, a } = arena('test_body', 14);
    w.g.cheats.invincible = true;
    w.g.p.facing = 'right';
    w.step(1, { x: 1, y: 0 }, ['dodge']);
    w.step(Math.round(0.6 / SIM_DT), { x: 1, y: 0 });
    expect(insideBoss(w.g, w.g.p.x, w.g.p.y)).toBe(false);
    expect(centreX(w), 'came out on the far side').toBeGreaterThan(a.x + a.w / 2);
  });

  it('never traps him against a wall or pushes him into one, a pit or a doorway', () => {
    // The hero in the top-left corner of the map, a boss coming down on him from the open side.
    const m: GameMap = openMap(20, 20, 0, 0);
    m.collision[cellIndex(m, 1, 0)] = TERRAIN.pit;
    const w = sim(m, 'test', 's');
    const g = w.g;
    g.cheats.invincible = true;
    w.place(0, 1);
    g.p.x = 0;
    const a = g.spawn('boss', 0, 0, { boss: 'test_body' });
    w.step(1);
    for (const [bx, by] of [[4, TILE + 2], [-2, TILE + 6], [2, TILE - 6]] as const) {
      w.place(0, 1);
      g.p.x = 0;
      a.x = bx;
      a.y = by;
      w.step(Math.round(1 / SIM_DT));
      expect(g.p.fallT, 'not pushed into the pit').toBeLessThanOrEqual(0);
      expect(g.p.x).toBeGreaterThanOrEqual(0);
      expect(g.blocked(g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH, 'player')).toBe(false);
      // Wherever the push left him, he can walk away: down the wall and out.
      w.step(Math.round(2.5 / SIM_DT), { x: 0.6, y: 1 });
      expect(insideBoss(g, g.p.x, g.p.y)).toBe(false);
      expect(g.p.y, 'walked clear').toBeGreaterThan(a.y + a.h);
    }
  });
});

describe('cancelling a choice', () => {
  const run = (steps: ScriptStep[]): Sim => {
    const w = sim(openMap(), 'test', 's');
    w.g.run(steps);
    w.step(2);
    return w;
  };
  const ask: ScriptStep[] = [
    ['choice', 'Do you want it?', [['Yes', 'yes'], ['No', 'no']]],
    ['label', 'yes'], ['set', 'said_yes'], ['end'],
    ['label', 'no'], ['set', 'said_no'], ['end'],
  ] as ScriptStep[];

  it('Back, Dodge or Wand shot picks the declining option', () => {
    for (const button of ['pause', 'dodge', 'ranged'] as const) {
      const w = run(ask);
      expect(w.g.script.dialog?.options).toEqual(['Yes', 'No']);
      expect(w.g.script.dialog?.cancel).toEqual({ target: 'no', index: 1 });
      w.press(button);
      expect(w.g.flag('said_no'), button).toBe(true);
      expect(w.g.flag('said_yes'), button).toBe(false);
      expect(w.g.script.active).toBe(false);
    }
  });

  it('a script can name where Back goes, end the talk with it, or forbid it', () => {
    const marked = run([['choice', 'Buy or talk?', [['Buy', 'buy'], ['Talk', 'talk']], 'Marta', 'end'], ['label', 'buy'], ['set', 'bought'], ['end'], ['label', 'talk'], ['set', 'talked']] as ScriptStep[]);
    marked.press('pause');
    expect(marked.g.script.active).toBe(false);
    expect(marked.g.flag('bought') || marked.g.flag('talked')).toBe(false);
    const forbidden = run([['choice', 'Do you want it?', [['Yes', 'yes'], ['No', 'no']], '', false], ['label', 'yes'], ['label', 'no']] as unknown as ScriptStep[]);
    forbidden.press('pause');
    expect(forbidden.g.script.dialog?.options).toEqual(['Yes', 'No']);
  });

  it('a choice with no way of saying no must be answered', () => {
    const w = run([['choice', 'Buy or talk?', [['Buy', 'buy'], ['Talk', 'talk']]], ['label', 'buy'], ['set', 'bought'], ['end'], ['label', 'talk'], ['set', 'talked']] as ScriptStep[]);
    for (const button of ['pause', 'dodge', 'ranged'] as const) w.press(button);
    expect(w.g.script.dialog?.options).toEqual(['Buy', 'Talk']);
    expect(w.g.flag('bought') || w.g.flag('talked')).toBe(false);
  });

  it('the ending cannot be cancelled, but its "are you sure" can', () => {
    const choices = SCRIPTS.veil_choice!.filter((s) => s[0] === 'choice');
    expect(choices.length).toBe(3);
    const [main, ...sure] = choices.map((s) => choiceCancel(s[2] as unknown as [string, string][], s[4]));
    expect(main, 'Release or Leave them together').toBeUndefined();
    for (const c of sure) expect(c).toEqual({ target: 'ask', index: 1 });
    // Played: Back does nothing at the question, and takes "Let me think" at the confirmation.
    const w = sim(openMap(), 'test', 's');
    const g = w.g;
    g.run('veil_choice');
    for (let i = 0; i < 400 && !g.script.dialog?.options; i++) w.press('interact');
    expect(g.script.dialog?.options?.[0]).toBe('Release Oswin');
    w.press('pause');
    w.press('dodge');
    expect(g.script.dialog?.options?.[0]).toBe('Release Oswin');
    w.press('interact');
    expect(g.script.dialog?.options?.[0]).toBe('Yes, release him');
    w.press('pause');
    expect(g.script.dialog?.options?.[0]).toBe('Release Oswin');
    expect(g.flag('ending_seen')).toBe(false);
    expect(g.flag('dog_plain')).toBe(false);
  });
});

describe('what a shut door says', () => {
  const doorsOf = (mapId: string): { w: Sim; doors: Actor[] } => {
    const w = sim(maps, mapId, 'entrance');
    return { w, doors: w.g.actors.filter((a) => a.type === 'door' && a.props.lock === 'cond') };
  };
  const say = (w: Sim, door: Actor): string => {
    const g = w.g;
    g.room = g.rooms.find((r) => r.id === door.room) ?? null;
    door.solid = true;
    g.script.dialog = null;
    expect(doorNeeds(door, g)).not.toMatch(/will not open/);
    return String(door.props.text ?? '') || String(door.props.message ?? '') || doorNeeds(door, g);
  };

  it('no conditional door of a dungeon says only that it will not open; D01 and D07 doors all name what they need', () => {
    let seen = 0;
    for (const id of maps.keys()) {
      if (!/^d0\d_f\d$/.test(id)) continue;
      const { w, doors } = doorsOf(id);
      for (const door of doors) {
        seen++;
        const text = say(w, door);
        expect(text, `${id} ${door.id}`).not.toMatch(/will not open\.$/);
        if (/^d0[17]_/.test(id)) expect(text, `${id} ${door.id}`).toMatch(/switch|plate|torch|block|crystal/i);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(15);
  });

  it('D01 and D07: switch, plate and torch doors without words of their own', () => {
    const d01 = doorsOf('d01_f1');
    const by = (list: Actor[], cond: string): Actor => list.find((d) => String(d.props.cond).includes(cond))!;
    expect(doorNeeds(by(d01.doors, 'd01.vestibule'), d01.w.g)).toMatch(/^This door is shut\. Strike the crystal switch in (this|another) room, or use a wand shot on it\.$/);
    expect(doorNeeds(by(d01.doors, 't.cellar_plate'), d01.w.g)).toMatch(/^This door opens while something heavy is on the plate in (this|another) room\.$/);
    expect(doorNeeds(by(d01.doors, 'd01.kindle'), d01.w.g)).toMatch(/^This door opens when the torch in (this|another) room is lit\. Cast Flame at it\.$/);
    expect(doorNeeds(by(d01.doors, 'd01.braziers'), d01.w.g)).toMatch(/^This door opens when both torches in (this|another) room are lit at the same time\. Cast Flame at them\.$/);
    const d07 = doorsOf('d07_f3');
    expect(doorNeeds(by(d07.doors, 'd07.keep_gate'), d07.w.g)).toMatch(/crystal switch/);
    expect(doorNeeds(by(d07.doors, 't.f3_beacons'), d07.w.g)).toMatch(/^This door opens when both torches in (this|another) room are lit\. Cast Flame at them\.$/);
  });

  it('interacting shows it; a door with its own text or message keeps it; a spell door names the spell', () => {
    const { w, doors } = doorsOf('d01_f1');
    const g = w.g;
    const door = doors.find((d) => String(d.props.cond) === 'd01.vestibule')!;
    w.place(door.x / TILE, door.y / TILE + 1);
    g.p.facing = 'up';
    // (The camera slides to the room first.)
    w.step(40);
    w.skipText();
    g.p.facing = 'up';
    w.press('interact');
    expect(g.script.dialog?.pages.flat().join(' ')).toMatch(/crystal switch/);
    w.skipText();
    door.props.message = 'The gardener keeps this door shut.';
    w.press('interact');
    expect(g.script.dialog?.pages.flat().join(' ')).toBe('The gardener keeps this door shut.');
    w.skipText();
    const rift = g.spawn('door', g.p.x + 64, g.p.y, { lock: 'cond', cond: 'spell:rift' });
    expect(doorNeeds(rift, g)).toBe('This door is sealed. You need the Rift spell to open it.');
    const odd = g.spawn('door', g.p.x + 96, g.p.y, { lock: 'cond', cond: 'some.flag.nobody.sets' });
    expect(doorNeeds(odd, g)).toBe('This door is shut. Something elsewhere in this dungeon opens it.');
  });
});

describe('a block shoved into a corner', () => {
  /** Two rooms side by side; a block and a plate in the left one. */
  const rooms = (): { w: Sim; b: Actor; c: Actor; plate: Actor } => {
    const m = openMap(20, 10, 5, 5);
    m.entities.push({ id: 'left', type: 'room', x: 0, y: 0, w: 10, h: 10, props: { name: 'Left' } });
    m.entities.push({ id: 'right', type: 'room', x: 10, y: 0, w: 10, h: 10, props: { name: 'Right' } });
    m.entities.push({ id: 'b', type: 'block', x: 4, y: 3, w: 1, h: 1, props: {} });
    m.entities.push({ id: 'c', type: 'block', x: 6, y: 3, w: 1, h: 1, props: {} });
    m.entities.push({ id: 'plate', type: 'plate', x: 2, y: 7, w: 1, h: 1, props: { flag: 't.plate' } });
    const w = sim(m, 'test', 's');
    return { w, b: w.g.actor('b')!, c: w.g.actor('c')!, plate: w.g.actor('plate')! };
  };
  /** Walk out to the right-hand room and back in. */
  const leaveAndReturn = (w: Sim): void => {
    const g = w.g;
    w.place(8, 5);
    for (let i = 0; i < 400 && g.room?.id !== 'right'; i++) w.step(1, { x: 1, y: 0 });
    expect(g.room?.id).toBe('right');
    w.step(40);
    for (let i = 0; i < 400 && g.room?.id !== 'left'; i++) w.step(1, { x: -1, y: 0 });
    expect(g.room?.id).toBe('left');
    w.step(40);
  };

  it('is back where it started when the room is entered again', () => {
    const { w, b } = rooms();
    // Pushed for real: left along the top wall until it stops in the corner.
    b.x = 2 * TILE;
    b.y = 0;
    w.place(3, 0);
    w.g.p.facing = 'left';
    w.step(Math.round(3 / SIM_DT), { x: -1, y: 0 });
    expect([b.x, b.y]).toEqual([0, 0]);
    expect(blockStuck(w.g, b)).toBe(true);
    leaveAndReturn(w);
    expect([b.x, b.y]).toEqual([b.homeX, b.homeY]);
  });

  it('a block that can still be pushed, and a block on the plate, stay where they are', () => {
    const { w, b, c, plate } = rooms();
    // Against one wall only: it can still be pushed along it.
    b.x = 4 * TILE;
    b.y = 0;
    expect(blockStuck(w.g, b)).toBe(false);
    // A plate in a dead corner keeps its block.
    plate.x = c.x = 0;
    plate.y = c.y = 9 * TILE;
    expect(blockStuck(w.g, c)).toBe(true);
    w.step(2);
    leaveAndReturn(w);
    expect([b.x, b.y]).toEqual([4 * TILE, 0]);
    expect([c.x, c.y]).toEqual([0, 9 * TILE]);
    expect(w.g.flag('t.plate')).toBe(true);
  });

  it('the Counterweight Room block cannot be left where it is of no use', () => {
    const w = sim(maps, 'd05_f1', 'entrance');
    const g = w.g;
    const r = g.rooms.find((o) => o.name === 'Counterweight Room')!;
    for (const b of g.actors.filter((a) => a.type === 'block' && a.room === r.id)) {
      // Wherever it is cornered off its plate, the next entry of the room undoes it.
      b.x = r.x + TILE;
      b.y = r.y + TILE;
      if (!blockStuck(g, b)) continue;
      resetStuckBlocks(g, r.id);
      expect([b.x, b.y]).toEqual([b.homeX, b.homeY]);
    }
  });

  it('heavy blocks (moved by Telekinesis only) are never put back', () => {
    const w = sim(openMap(), 'test', 's');
    const b = w.g.spawn('block', 0, 0, { heavy: true });
    expect(blockStuck(w.g, b)).toBe(false);
  });
});

describe('villagers', () => {
  it('are solid and as wide as their sprite, so the hero beside one overlaps it by his own 3 pixels at most', () => {
    const m = openMap();
    m.entities.push({ id: 'vil', type: 'npc', x: 13, y: 10, w: 1, h: 1, props: { name: 'Vil', text: 'Hello.' } });
    const w = sim(m, 'test', 's');
    const g = w.g;
    const npc = g.actor('vil')!;
    expect(npc.solid).toBe(true);
    expect(npc.w).toBe(TILE);
    w.step(Math.round(3 / SIM_DT), { x: 1, y: 0 });
    // Sprites: the hero's is 16 wide on a 10 wide box; the villager's is as wide as its box.
    const heroSpriteRight = g.p.x - PLAYER.hitboxOffsetX + PLAYER.spriteW;
    expect(heroSpriteRight - npc.x).toBeLessThanOrEqual(PLAYER.hitboxOffsetX);
    // He can still be talked to from there.
    w.press('interact');
    expect(g.script.dialog?.pages.flat().join(' ')).toBe('Hello.');
  });
});
