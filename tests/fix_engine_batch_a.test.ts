// Regression tests for engine problems found in playtesting: dialogue pages,
// talking to the dog, doorways, pits, door safety, Blink, plates, rafts and
// the script runner.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { SCRIPTS } from '../src/game/data';
import { dialogPages } from '../src/game/script';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const tile = (v: number): number => Math.floor(v / TILE);
const heroTile = (w: Sim): [number, number] => [tile(w.g.p.x + PLAYER.hitboxW / 2), tile(w.g.p.y + PLAYER.hitboxH / 2)];
/** Let a room slide or an entry scene finish. */
const settle = (w: Sim): void => {
  w.step(30);
  w.skipText();
  w.step(5);
};
const ENDS = /[.!?]["')\u2019\u201d]*$/;

describe('dialogue pages', () => {
  const HINT = 'One gateway is still open. It is in the Sunken Palace, in the lake just south-west of Stillwater. Stillwater is north-east of Willowbrook.';

  it('keeps the last sentence of the dog hint whole', () => {
    const pages = dialogPages(HINT, true);
    for (const pg of pages) {
      expect(pg.length).toBeLessThanOrEqual(3);
      expect(pg[pg.length - 1]).toMatch(ENDS);
    }
    expect(pages.some((pg) => pg.join(' ').includes('Stillwater is north-east of Willowbrook.'))).toBe(true);
    expect(pages.map((pg) => pg.join(' ')).join(' ')).toBe(HINT);
  });

  it('splits a sentence longer than a page evenly, never 3 lines + 1', () => {
    const long = 'The road runs past the mill and the old stone bridge and the three tall pines and on through the low green hills until it comes at last to the grey gate of the town where the market is held on the first day of every month and the bells are rung at noon for the boats coming in from the lake';
    for (const named of [true, false]) {
      const pages = dialogPages(long, named);
      expect(pages.length).toBeGreaterThan(1);
      for (const pg of pages) expect(pg.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('no shipped line ends a page mid-sentence when it could end on one, or leaves a one-line last page after a full one', () => {
    const bad: string[] = [];
    for (const [id, steps] of Object.entries(SCRIPTS)) {
      for (const s of steps) {
        if (s[0] !== 'say') continue;
        const text = String(s[2]).replace(/\{hero\}/g, 'Tester').replace(/\{dog\}/g, 'Dog').replace(/\{way\}/g, 'a long way north-west of here');
        const pages = dialogPages(text, s[1] !== '');
        expect(pages.map((pg) => pg.join(' ')).join(' ')).toBe(text.split(/\s+/).join(' '));
        pages.forEach((pg, i) => {
          expect(pg.length).toBeLessThanOrEqual(3);
          const midSentence = i < pages.length - 1 && !ENDS.test(pg[pg.length - 1]!);
          // Only a sentence too long for one page may run over, and then no page of it is a stray line.
          if (midSentence && pg.length < 2) bad.push(`${id}: "${pg.join(' / ')}"`);
          if (i > 0 && pg.length === 1 && !ENDS.test(pages[i - 1]![pages[i - 1]!.length - 1]!)) bad.push(`${id}: stray "${pg[0]}"`);
        });
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('talking to the dog', () => {
  const setup = (): Sim => {
    const w = sim(openMap(), 'test', 's');
    w.step(2);
    expect(w.g.dog).not.toBeNull();
    // He sits just to the hero's left.
    w.g.dog!.x = w.g.p.x - 16;
    w.g.dog!.y = w.g.p.y + 2;
    return w;
  };

  it('needs the hero to face him', () => {
    for (const facing of ['right', 'up', 'down'] as const) {
      const w = setup();
      w.g.p.facing = facing;
      w.press('interact');
      expect(w.g.script.active, facing).toBe(false);
    }
    const w = setup();
    w.g.p.facing = 'left';
    w.press('interact');
    expect(w.g.script.active).toBe(true);
  });
});

describe('one-tile doorways', () => {
  it('the hero lines himself up with the cellar door and the boss door of the Overgrown Sanctuary', () => {
    const w = sim(maps, 'd01_f1', 'entrance');
    const g = w.g;
    g.setFlag('d01.cellar');
    w.place(38, 31);
    g.p.y = 504.9;
    w.step(3);
    expect(g.actor('r3_3_door_e')!.solid).toBe(false);
    w.step(60, { x: 1, y: 0 });
    expect(heroTile(w)[0]).toBeGreaterThanOrEqual(40);

    g.setFlag('open.d01_f1.r1_0_door_s1');
    g.enterMap('d01_f1', 'entrance');
    w.place(25, 19);
    g.p.x = 395.1;
    w.step(3);
    expect(g.actor('r1_0_door_s1')!.solid).toBe(false);
    w.step(120, { x: 0, y: -1 });
    expect(heroTile(w)[1]).toBeLessThanOrEqual(16);
  });

  it('never nudges the hero onto a pit, and leaves a flat wall alone', () => {
    // A doorway at (5,2) in a wall, with a pit right beside the approach.
    const m = openMap(10, 6, 2, 3);
    for (let x = 0; x < 10; x++) m.collision[2 * 10 + x] = x === 5 ? TERRAIN.floor : TERRAIN.solid;
    m.collision[3 * 10 + 5] = TERRAIN.pit;
    const w = sim(m);
    const hp = w.g.save.hp;
    // Under the wall, 4 px short of lining up with the door, but the pit is in the way.
    w.place(4, 3);
    w.g.p.x = 5 * TILE - PLAYER.hitboxW - 1;
    w.step(2);
    w.step(60, { x: 0, y: -1 });
    expect(w.g.save.hp).toBe(hp);
    expect(heroTile(w)).toEqual([4, 3]);
    // Against a flat wall he stays where he is.
    w.place(2, 3);
    w.step(2);
    const x = w.g.p.x;
    w.step(40, { x: 0, y: -1 });
    expect(w.g.p.x).toBe(x);
  });
});

describe('pits', () => {
  const lantern = (): Sim => {
    const w = sim(maps, 'd01_f1', 'entrance');
    w.place(24, 20);
    w.g.p.grace = 0;
    for (const a of w.g.actors) if (a.team === 'enemy') a.off = true;
    settle(w);
    return w;
  };

  it('holding into the Lantern Walk pit for 3 s costs at most two half-hearts', () => {
    const w = lantern();
    const hp = w.g.save.hp;
    w.step(180, { x: 1, y: 0 });
    expect(w.g.save.hp).toBeLessThan(hp);
    expect(w.g.save.hp).toBeGreaterThanOrEqual(hp - 2);
  });

  it('a hit that sends the hero into a pit costs only the hit', () => {
    const w = lantern();
    const g = w.g;
    const hp = g.save.hp;
    g.hurt(1, g.p.x - 20, g.p.y + 4);
    expect(g.save.hp).toBe(hp - 1);
    w.step(20, { x: 1, y: 0 });
    expect(g.p.fallT).toBeGreaterThan(0);
    w.step(40);
    expect(g.p.fallT).toBeLessThanOrEqual(0);
    expect(g.save.hp).toBe(hp - 1);
    // Back on his feet he is safe for a moment, and cannot walk straight back in.
    expect(g.p.inv).toBeGreaterThan(0.5);
    expect(g.terrainAtPx(g.p.x + 5, g.p.y + 4)).toBe(TERRAIN.floor);
  });
});

describe('doors are safe', () => {
  it.each(['cave_06', 'cave_09'])('standing still at the door of %s for 5 s never ends outside', (id) => {
    const w = sim(maps, id, 'door');
    w.step(300);
    expect(w.g.map.id).toBe(id);
    expect(w.g.fade).toBeNull();
  });

  it.each(['cave_06', 'cave_09'])('a blow at the door of %s cannot push the hero out through it', (id) => {
    const w = sim(maps, id, 'door');
    const g = w.g;
    const hp = g.save.hp;
    // Nothing hurts in the first moment inside.
    g.hurt(1, g.p.x + 5, g.p.y - 20);
    expect(g.save.hp).toBe(hp);
    w.step(100);
    for (let i = 0; i < 5; i++) {
      g.p.inv = 0;
      g.hurt(1, g.p.x + 5, g.p.y - 20);
      w.step(30);
      if (g.mode !== 'play') break;
      expect(g.map.id).toBe(id);
      expect(g.fade).toBeNull();
    }
    expect(g.save.hp).toBeLessThan(hp);
  });

  it('walking onto the exit still leaves', () => {
    const w = sim(maps, 'cave_06', 'door');
    w.step(60, { x: 0, y: 1 });
    expect(w.g.map.id).not.toBe('cave_06');
  });
});

describe('Blink against a barrier', () => {
  it.each([0, 1, 5])('removes the Magma Span barrier from %i px away', (gap) => {
    const w = sim(maps, 'd07_f2', 'down_a');
    const g = w.g;
    g.grant('spell:blink');
    expect(g.save.spell).toBe('blink');
    const barrier = g.actor('f2_barrier')!;
    w.place(12, 4);
    g.p.x = barrier.x - PLAYER.hitboxW - gap;
    settle(w);
    g.p.facing = 'right';
    const x = g.p.x;
    w.press('spell');
    expect(g.actor('f2_barrier')).toBeUndefined();
    expect(g.flag('gone.d07_f2.f2_barrier')).toBe(true);
    expect(g.p.cd.blink).toBeGreaterThan(0);
    if (gap < 4) expect(g.p.x).toBe(x);
  });

  it('still fizzles against a plain wall', () => {
    const m = openMap(10, 5, 2, 2);
    m.collision[2 * 10 + 3] = TERRAIN.solid;
    const w = sim(m);
    w.g.grant('spell:blink');
    w.step(30, { x: 1, y: 0 });
    w.press('spell');
    // (A refused cast only has the short retry delay, not the spell's cooldown.)
    expect(w.g.p.cd.blink).toBeLessThanOrEqual(0.3);
    expect(w.g.p.castT).toBe(0);
    expect(heroTile(w)[0]).toBe(2);
  });
});

describe('plates', () => {
  it('a blockOnly plate ignores the hero and latches from a block', () => {
    const m = openMap();
    m.entities.push({ id: 'pl', type: 'plate', x: 5, y: 5, w: 1, h: 1, props: { flag: 't.pl', latch: true, blockOnly: true } });
    m.entities.push({ id: 'plain', type: 'plate', x: 8, y: 5, w: 1, h: 1, props: { flag: 't.plain' } });
    m.entities.push({ id: 'bl', type: 'block', x: 5, y: 8, w: 1, h: 1, props: {} });
    const w = sim(m);
    w.place(5, 5);
    w.step(5);
    expect(w.g.flag('t.pl')).toBe(false);
    w.place(8, 5);
    w.step(5);
    expect(w.g.flag('t.plain')).toBe(true);
    const block = w.g.actor('bl')!;
    block.x = 5 * TILE;
    block.y = 5 * TILE;
    w.step(2);
    expect(w.g.flag('t.pl')).toBe(true);
    block.y = 8 * TILE;
    w.step(2);
    expect(w.g.flag('t.pl')).toBe(true);
  });
});

describe('the Windlass Dock raft', () => {
  const adrift = (): { w: Sim; raft: NonNullable<ReturnType<Sim['g']['actor']>> } => {
    const w = sim(maps, 'd04_f1', 'entrance');
    const g = w.g;
    for (const a of g.actors) if (a.team === 'enemy') a.off = true;
    w.place(22, 13);
    w.step(3);
    const raft = g.actor('d04_dock_raft')!;
    w.place(23, 13);
    w.step(2);
    raft.d.vy = -1; // as a Gale cast facing up does
    w.step(90);
    expect(tile(raft.y)).toBeLessThan(13);
    expect(heroTile(w)).toEqual([23, tile(raft.y)]);
    return { w, raft };
  };

  it('goes back to its mooring when the hero falls off it', () => {
    const { w, raft } = adrift();
    w.step(40, { x: 1, y: 0 });
    w.step(60);
    expect(w.g.p.fallT).toBeLessThanOrEqual(0);
    expect(heroTile(w)).toEqual([22, 13]);
    expect([tile(raft.x), tile(raft.y)]).toEqual([23, 13]);
    expect(raft.d.vx).toBe(0);
    expect(raft.d.vy).toBe(0);
  });

  it('goes back to its mooring when the room is entered again', () => {
    const { w, raft } = adrift();
    w.place(15, 13);
    w.step(40);
    expect(w.g.room?.id).not.toBe('r2_1');
    w.place(21, 13);
    w.step(40);
    expect(w.g.room?.id).toBe('r2_1');
    expect([raft.x, raft.y]).toEqual([23 * TILE, 13 * TILE]);
  });
});

describe('script runner', () => {
  it('a swing in progress is not left drawn when a scene begins', () => {
    const w = sim(openMap());
    w.step(1, { x: 0, y: 0 }, ['melee']);
    expect(w.g.p.attackT).toBeGreaterThan(0);
    w.g.say('', 'Stop.');
    w.step(12);
    expect(w.g.script.active).toBe(true);
    expect(w.g.p.attackT).toBe(0);
    expect(w.g.p.castT).toBe(0);
  });

  it('"@id" marks follow the live actor, and the camera accepts them', () => {
    const m = openMap();
    m.entities.push({ id: 'who', type: 'npc', x: 4, y: 4, w: 1, h: 1, props: {} });
    const w = sim(m);
    const g = w.g;
    const who = g.actor('who')!;
    who.x += 3 * TILE;
    who.y += 5 * TILE;
    g.run([['spawn', 'echo', 'villager', '@who:0:1', 0, 'down'], ['cam', '@who'], ['wait', 1]]);
    const echo = g.actor('echo')!;
    expect([tile(echo.x + echo.w / 2), tile(echo.y + echo.h / 2)]).toEqual([7, 10]);
    expect(g.script.camTarget).toEqual({ x: 7 * TILE - 72, y: 9 * TILE - 64 });
    // With no such actor the mark on the map is used.
    who.remove = true;
    g.actors = g.actors.filter((a) => !a.remove);
    g.run([['spawn', 'echo2', 'villager', '@who:0:1', 0, 'down'], ['wait', 1]]);
    const e2 = g.actor('echo2')!;
    expect([tile(e2.x + e2.w / 2), tile(e2.y + e2.h / 2)]).toEqual([4, 5]);
  });

  it('a "save" step asks for a write at once, not when the scene ends', () => {
    const w = sim(openMap());
    const g = w.g;
    g.saveDirty = false;
    g.saveNow = false;
    g.run([['save'], ['wait', 5]]);
    w.step(2);
    expect(g.script.active).toBe(true);
    expect([g.saveDirty, g.saveNow]).toEqual([true, true]);
  });

  it('a room slide under way when a scene starts still finishes', () => {
    const w = sim(openMap());
    const g = w.g;
    g.slide = { fx: g.cam.x + 100, fy: g.cam.y, t: 0 };
    g.run([['wait', 2]]);
    w.step(40);
    expect(g.script.active).toBe(true);
    expect(g.slide).toBe(null);
  });

  it('a quest change is announced once, by the toast', () => {
    const w = sim(openMap());
    w.g.run([['quest', 'q_test', 'start'], ['wait', 0.2]]);
    expect(w.g.script.toasts.length).toBe(1);
    expect(w.g.fx.filter((f) => f.kind === 'text').length).toBe(0);
  });

  it('a newly learned spell is the readied one', () => {
    const w = sim(openMap());
    w.g.grant('spell:flame');
    expect(w.g.save.spell).toBe('flame');
    w.g.grant('spell:frost');
    expect(w.g.save.spell).toBe('frost');
    // Learning it again changes nothing.
    w.g.save.spell = 'flame';
    w.g.grant('spell:frost');
    expect(w.g.save.spell).toBe('flame');
  });
});
