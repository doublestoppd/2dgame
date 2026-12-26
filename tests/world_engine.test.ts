// The machinery of the screen-by-screen overworld: the held camera and its
// slide, creatures per screen, the dog, deep water before and after the cork
// vest, ledges, brush, buried things, keepsakes, the boat, music and names by
// place, fog and old saves.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { createEmptyMap, setTile, TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { hasScreens, regionAt, screenId, screenOrigin, townAt } from '../src/core/world';
import { KEEPSAKES } from '../src/game/data';
import { Game } from '../src/game/game';
import { gotoDungeon } from '../src/game/debug';
import { FOG_H, FOG_W, isOlderSave, loadSave, newSave, SAVE_VERSION } from '../src/game/save';
import { castSpell } from '../src/game/spells';
import { drive, shippedMaps, sim, tileOf, type Sim } from './helpers';

/** Four screens (A1 B1 / A2 B2) of open grass, with whatever a test adds. */
function world(...ents: Partial<MapEntity>[]): GameMap {
  const m = createEmptyMap('overworld', 'Test', 20, 18, 't');
  Object.assign(m.properties, { world: true, music: 'field', screens: '12..', towns: 'Dell|Ford', townScreens: '.a..' });
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) setTile(m, 'ground', x, y, 'grass');
  m.entities.push({ id: 's', type: 'spawn', x: 5, y: 4, w: 1, h: 1, props: {} });
  ents.forEach((e, i) => m.entities.push({ id: `e${i}`, type: 'spawn', x: 0, y: 0, w: 1, h: 1, props: {}, ...e }));
  return m;
}
const paint = (m: GameMap, tile: string, kind: number, cells: readonly (readonly [number, number])[], layer: 'ground' | 'objects' = 'ground'): void => {
  for (const [x, y] of cells) {
    setTile(m, layer, x, y, tile);
    m.collision[y * m.width + x] = kind;
  }
};
const play = (m: GameMap, vest = false): Sim => {
  const s = sim(m, 'overworld', 's');
  s.g.setFlag('has_vest', vest);
  return s;
};

describe('screens', () => {
  it('names screens like a map grid and knows region and town by place', () => {
    expect([screenId(0, 0), screenId(7, 9), screenOrigin('H10')]).toEqual(['A1', 'H10', { x: 70, y: 81 }]);
    const m = world();
    expect(hasScreens(m)).toBe(true);
    expect([regionAt(m, 3, 3), regionAt(m, 12, 3), townAt(m, 12, 3), townAt(m, 3, 3)]).toEqual(['1', '2', 'Dell', '']);
  });

  it('the camera holds while the hero walks about, and slides once when he leaves', () => {
    const s = play(world());
    expect([s.g.cam.x, s.g.cam.y]).toEqual([0, 0]);
    s.step(50, { x: 1, y: 0 });
    expect(s.g.room?.id).toBe('A1');
    expect([s.g.cam.x, s.g.cam.y]).toEqual([0, 0]);
    let frames = 0;
    const seen: number[] = [];
    for (let i = 0; i < 200 && s.g.room?.id === 'A1'; i++) s.step(1, { x: 1, y: 0 });
    expect(s.g.room?.id).toBe('B1');
    while (s.g.slide) {
      seen.push(s.g.cam.x);
      s.step(1, { x: 1, y: 0 });
      frames++;
    }
    expect(frames).toBeLessThanOrEqual(24); // as fast as a dungeon room
    expect(seen.every((x, i) => i === 0 || x >= seen[i - 1]!)).toBe(true);
    expect([s.g.cam.x, s.g.cam.y]).toEqual([VIEW_W, 0]);
    // He is carried a step inside, the dog comes along, and turning back slides back.
    expect(s.g.p.x).toBeGreaterThan(VIEW_W + 2);
    s.step(30);
    expect(s.g.dog!.x).toBeGreaterThan(VIEW_W - 8);
    for (let i = 0; i < 90; i++) s.step(1, { x: -1, y: 0 });
    expect(s.g.room?.id).toBe('A1');
    expect(s.g.cam.x).toBe(0);
  });

  it('carried far away, the picture is simply there', () => {
    const m = createEmptyMap('overworld', 'Test', 40, 9, 't');
    Object.assign(m.properties, { world: true, screens: '1111' });
    m.entities.push({ id: 's', type: 'spawn', x: 5, y: 4, w: 1, h: 1, props: {} });
    const s = play(m);
    s.place(35, 4);
    s.step(1);
    expect(s.g.slide).toBeNull();
    expect(s.g.cam.x).toBe(3 * VIEW_W);
  });

  it('a cutscene looks at whole screens', () => {
    const s = play(world());
    s.g.script.camTarget = { x: 90, y: 100 };
    s.step(1);
    expect(s.g.cam.x % VIEW_W).toBe(0);
    expect(s.g.cam.y % VIEW_H).toBe(0);
  });

  it('creatures are fresh on every visit, stay on their screen and sleep on the others', () => {
    const s = play(world({ id: 'slime', type: 'enemy', x: 17, y: 4, props: { kind: 'meadow_slime' } }));
    s.g.cheats.invincible = true;
    const slime = s.g.actor('slime')!;
    const home = [slime.x, slime.y];
    s.step(200);
    expect([slime.x, slime.y]).toEqual(home);
    s.place(12, 4);
    for (let i = 0; i < 400; i++) {
      s.step(1);
      expect(slime.x).toBeGreaterThanOrEqual(VIEW_W);
    }
    slime.dead = true;
    s.place(5, 4);
    s.step(40);
    s.place(12, 4);
    s.step(2);
    expect(slime.dead).toBe(false);
    expect([slime.homeX, slime.homeY]).toEqual(home);
  });

  it('the map is drawn screen by screen', () => {
    const s = play(world());
    expect(s.g.save.fog).toHaveLength(FOG_W * FOG_H);
    const seen = (): number => [...s.g.save.fog].filter((c) => c === '1').length;
    s.step(30);
    expect(seen()).toBe(9);
    s.place(12, 4);
    s.step(40);
    expect(seen()).toBe(18);
  });
});

describe('villagers out for a stroll', () => {
  it('one standing in a narrow lane lets the hero by when he leans on him, and is solid again after', () => {
    const m = world({ id: 'pip', type: 'npc', x: 7, y: 4, props: { name: 'Pip', look: 'child', text: 'Hm.', wander: true } });
    paint(m, 'tree', TERRAIN.solid, Array.from({ length: 6 }, (_, i) => [[4 + i, 3], [4 + i, 5]] as const).flat(), 'objects');
    const s = play(m);
    s.place(5, 4);
    const pip = s.g.actor('pip')!;
    // Leaning on him from the left: past him within a few seconds, wherever he has strolled to.
    s.step(240, { x: 1, y: 0 });
    expect(tileOf(s.g)[0]).toBeGreaterThan(8);
    s.step(60);
    expect(pip.solid).toBe(true);
  });

  it('never steps onto a doorstep', () => {
    const m = world(
      { id: 'pip', type: 'npc', x: 4, y: 5, props: { name: 'Pip', look: 'child', text: 'Hm.', wander: true } },
      { id: 'door', type: 'transition', x: 5, y: 4, props: { targetMap: 'overworld', targetSpawn: 's' } },
    );
    const s = play(m);
    s.place(9, 7);
    const pip = s.g.actor('pip')!;
    for (let i = 0; i < 3600; i++) {
      s.step(1);
      expect(pip.x + pip.w > 5 * TILE && pip.x < 6 * TILE && pip.y + pip.h > 4 * TILE && pip.y < 6 * TILE).toBe(false);
    }
  });
});

describe('deep water and the cork vest', () => {
  const lake = (): GameMap => {
    const m = world();
    paint(m, 'water', TERRAIN.deep, Array.from({ length: 27 }, (_, i) => [7 + (i % 3), Math.floor(i / 3)] as const));
    return m;
  };

  it('without it: in up to the neck, a splash, and out again where he stood, unhurt', () => {
    const s = play(lake());
    const hp = s.g.save.hp;
    let splash = false;
    for (let i = 0; i < 240; i++) {
      s.step(1, { x: 1, y: 0 });
      splash ||= s.g.p.wet === true;
      expect(s.g.p.swim).toBe(false);
    }
    s.step(60);
    expect(splash).toBe(true);
    expect(tileOf(s.g)[0]).toBeLessThan(7);
    expect(s.g.terrain(...tileOf(s.g))).toBe(TERRAIN.floor);
    expect(s.g.save.hp).toBe(hp);
    // Nor can he dodge across.
    for (let i = 0; i < 120; i++) s.step(1, { x: 1, y: 0 }, i % 20 === 0 ? ['dodge'] : []);
    s.step(60);
    expect(tileOf(s.g)[0]).toBeLessThan(7);
    expect(s.g.save.hp).toBe(hp);
  });

  it('nor does he slip over the corner between two ponds', () => {
    const m = world();
    // Ground A (up to 5,4) meets ground B only at one corner, with water on both sides of it.
    paint(m, 'water', TERRAIN.deep, [...Array.from({ length: 5 }, (_, i) => [6 + i, 4 - i] as const), ...Array.from({ length: 14 }, (_, i) => [6 + i, 4] as const), ...Array.from({ length: 13 }, (_, i) => [5, 5 + i] as const)]);
    for (let lean = 0; lean < 24; lean++) {
      const s = play(m);
      s.place(5, 4);
      s.g.p.x += 3.4 + (lean % 6) * 0.25;
      s.g.p.y -= Math.floor(lean / 6) * 0.25;
      s.step(50, { x: 1, y: 1 });
      s.step(40);
      const [x, y] = tileOf(s.g);
      expect(x > 5 && y > 4, `lean ${lean}`).toBe(false);
    }
  });

  it('with it he swims across', () => {
    const s = play(lake());
    expect(s.g.canSwim).toBe(false);
    expect(s.g.grant('item:cork_vest')).toMatch(/Cork Vest/);
    expect(s.g.canSwim).toBe(true);
    expect(s.g.save.items.cork_vest).toBe(1);
    let swam = false;
    for (let i = 0; i < 260; i++) {
      s.step(1, { x: 1, y: 0 });
      swam ||= s.g.p.swim;
    }
    expect(swam).toBe(true);
    expect(tileOf(s.g)[0]).toBeGreaterThan(9);
  });

  it('the debug menu gives it to whoever is sent past the first dungeon', () => {
    const maps = shippedMaps();
    for (const [id, has] of [['d01', false], ['d02', true], ['d05', true]] as const) {
      const s = sim(maps, 'overworld', 'start');
      s.g.setFlag('has_vest', false);
      gotoDungeon(s.g, id);
      expect(s.g.canSwim, id).toBe(has);
    }
  });

  it('a boat that follows him home', () => {
    const m = world({ id: 'boat', type: 'boat', x: 8, y: 1, props: { home: '7,7', flag: 'boat_home', script: '' } });
    paint(m, 'water', TERRAIN.deep, Array.from({ length: 27 }, (_, i) => [7 + (i % 3), Math.floor(i / 3)] as const));
    const s = play(m, true);
    s.place(8, 2);
    s.step(5);
    s.place(8, 2);
    for (let i = 0; i < 400 && !s.g.flag('boat_home'); i++) s.step(1, { x: 0, y: s.g.p.y < 7 * TILE ? 1 : 0 });
    expect(s.g.flag('boat_home')).toBe(true);
  });
});

describe('ways', () => {
  it('a ledge lets him down and never back up', () => {
    const m = world();
    paint(m, 'ledge_s', TERRAIN.solid, Array.from({ length: 10 }, (_, x) => [x, 6] as const), 'objects');
    const s = play(m);
    s.step(90, { x: 0, y: 1 });
    s.step(30);
    expect(tileOf(s.g)[1]).toBeGreaterThanOrEqual(7);
    s.step(120, { x: 0, y: -1 });
    expect(tileOf(s.g)[1]).toBe(7);
  });

  it('brush falls to one swing of the wand, all of it, for good, and without a word', () => {
    const s = play(world({ id: 'gate', type: 'obstacle', x: 6, y: 3, w: 1, h: 3, props: { kind: 'brush', weak: 'strike' } }));
    s.g.p.facing = 'right';
    s.press('interact');
    expect(s.g.script.active).toBe(false);
    s.step(40, { x: 1, y: 0 });
    expect(tileOf(s.g)[0]).toBe(5);
    s.press('melee');
    s.step(10);
    expect(s.g.flag('gone.overworld.gate')).toBe(true);
    s.step(40, { x: 1, y: 0 });
    expect(tileOf(s.g)[0]).toBeGreaterThan(5);
  });

  it('a gate several tiles wide falls to one spell', () => {
    const s = play(world({ id: 'gate', type: 'obstacle', x: 2, y: 2, w: 6, h: 2, props: { kind: 'roots', weak: 'flame' } }));
    s.g.p.facing = 'up';
    castSpell(s.g, 'flame');
    s.step(60);
    expect(s.g.flag('gone.overworld.gate')).toBe(true);
    expect(s.g.actor('gate')).toBeUndefined();
  });
});

describe('things to find', () => {
  it('a keepsake is kept in the order found, once', () => {
    const s = play(world({ id: 'keep_03', type: 'keepsake', x: 5, y: 5, props: { kind: KEEPSAKES.keep_03!.kind } }));
    s.step(40, { x: 0, y: 1 });
    expect(s.g.save.keepsakes).toEqual(['keep_03']);
    s.skipText();
    s.g.enterMap('overworld', 's');
    s.step(60, { x: 0, y: 1 });
    expect(s.g.save.keepsakes).toEqual(['keep_03']);
    expect(loadSave(JSON.parse(JSON.stringify(s.g.snapshot())))!.keepsakes).toEqual(['keep_03']);
  });

  it('what the dog smells can be dug up', () => {
    const s = play(world({ id: 'dig_01', type: 'dig', x: 6, y: 4, props: { item: 'crowns:5' } }));
    const crowns = s.g.save.crowns;
    for (let i = 0; i < 900 && !s.g.flag('got.overworld.dig_01'); i++) {
      s.step(1);
      if (i % 60 === 59) {
        s.g.p.facing = 'right';
        s.press('interact');
      }
    }
    s.skipText();
    expect(s.g.flag('got.overworld.dig_01')).toBe(true);
    expect(s.g.save.crowns).toBe(crowns + 5);
  });
});

describe('old saves', () => {
  const v1 = { ...newSave('A', 'B', 'overworld', 'at_stillwater'), v: 1, fog: '1'.repeat(48 * 48), flags: ['has_wand'], pins: [[200, 200]] };
  it('one from an older version is recognised and not loaded', () => {
    expect([isOlderSave(v1), loadSave(v1)]).toEqual([true, null]);
    expect(isOlderSave(JSON.stringify(v1))).toBe(true);
    for (const other of [newSave('A', 'B', 'overworld', 'start'), { ...v1, v: SAVE_VERSION + 1 }, 'junk', null, {}]) expect(isOlderSave(other)).toBe(false);
    const s = sim(shippedMaps(), 'overworld', 'start');
    const before = s.g.save;
    expect(s.g.loadGame(v1)).toBe(false);
    expect(s.g.save).toBe(before);
  });
  it('the title offers a new game and no way to continue it', () => {
    const g = new Game(shippedMaps(), { startMap: 'overworld', startSpawn: 'start', playtest: false });
    g.ui.host = { hasSave: () => false, hasOlderSave: () => true, loadSave: () => null, exportSave: () => undefined, importSave: () => undefined, openEditor: () => undefined };
    const s = drive(g);
    s.step(3);
    const rows = (g.ui as unknown as { items: { label: string }[] }).items.map((i) => i.label);
    expect(rows).toContain('NEW GAME');
    expect(rows).not.toContain('CONTINUE');
  });
});
