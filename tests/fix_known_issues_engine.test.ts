// Regression tests for the known-issues round (engine, screen and controls):
// tonic pictures, the closing gateway, the WHEEL key, starting in deep water,
// the throne scene, pinned heroes, open doors, Telekinesis, bosses off
// screen, the relic pedestal and the Back hint.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { cellIndex, TERRAIN, type GameMap, type MapEntity, type PropValue } from '../src/core/mapFormat';
import { defeatBoss } from '../src/core/progression';
import { inView, registerBoss } from '../src/game/bossapi';
import '../src/game/bosses';
import { d01BloomRoots } from '../src/game/bosses/d01_hollow_bloom';
import { BEHAVIORS } from '../src/game/behaviors';
import { ITEMS, LOOKS, specIcon } from '../src/game/data';
import { bossSpots, gotoBoss } from '../src/game/debug';
import { castSpell } from '../src/game/spells';
import type { Actor, Draw } from '../src/game/types';
import { BACK_HINT, backHintBox, dialogLayout, itemIcon } from '../src/game/uikit';
import { Pix } from '../src/platform/art/draw';
import { OBJECTS } from '../src/platform/art/objects';
import { drawDialog, faceIn } from '../src/platform/hud';
import { paintWorld } from '../src/platform/render';
import { wheelWorks } from '../src/platform/touchLayout';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const ent = (m: GameMap, type: string, id: string, x: number, y: number, props: Record<string, PropValue> = {}, w = 1, h = 1): MapEntity => {
  const e: MapEntity = { id, type, x, y, w, h, props };
  m.entities.push(e);
  return e;
};
const bossRoom = (boss: string): { w: Sim; a: Actor } => {
  const w = sim(maps, 'd01_f1', 'entrance');
  const spot = bossSpots(w.g).find((s) => s.boss === boss)!;
  expect(gotoBoss(w.g, spot)).toBe(true);
  return { w, a: w.g.actor(spot.entity)! };
};

describe('tonic pictures', () => {
  const picture = (id: string): (string | null)[] => {
    const def = OBJECTS[id]!;
    const p = new Pix(def.w, def.h);
    def.paint(p, 0);
    return [...p.d].map((c) => c ?? null);
  };

  it('the two tonics and the life heart are three different pictures', () => {
    const red = itemIcon('potion', !!ITEMS.potion!.heal);
    const gold = itemIcon('tonic_gold', !!ITEMS.tonic_gold!.heal);
    const heart = specIcon('heal:2');
    expect(new Set([red, gold, heart]).size).toBe(3);
    const pics = [red, gold, heart].map((id) => picture(id));
    const shape = (p: (string | null)[]): string => p.map((c) => (c ? '#' : '.')).join('');
    expect(new Set(pics.map(shape)).size).toBe(3);
  });

  it('a heart dropped by an enemy still shows as a heart', () => {
    const w = sim(openMap());
    expect(w.g.spawn('drop', 0, 0, { item: 'heal:2' }).sprite).toBe('icon:heart');
    expect(w.g.spawn('drop', 0, 0, { item: 'crowns:3' }).sprite).toBe('icon:crowns');
  });
});

describe('the closing gateway', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is painted before the hero and the other actors', () => {
    const log: string[] = [];
    const context = (tag: string): CanvasRenderingContext2D => {
      const c: Record<string, unknown> = { fillStyle: '', globalAlpha: 1 };
      return new Proxy(c, {
        get: (t, k) => {
          if (k === 'fillRect') return () => void log.push(`${tag}:${String(t.fillStyle)}`);
          if (k === 'drawImage') return () => void log.push(`${tag}:image`);
          if (k === 'createImageData') return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
          return k in t ? t[k as string] : () => undefined;
        },
      }) as unknown as CanvasRenderingContext2D;
    };
    const canvas = (tag: string): HTMLCanvasElement => {
      const ctx = context(tag);
      return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    };
    vi.stubGlobal('document', { createElement: () => canvas('other') });
    registerBoss('test_gate', { name: 'Gate', w: 16, h: 16, hp: 5 });
    const m = openMap();
    ent(m, 'boss', 'b', 11, 10, { boss: 'test_gate', dungeon: 'd01', flag: 'x.boss' });
    const w = sim(m);
    const g = w.g;
    g.dog = null;
    w.step(1);
    const out = canvas('world');
    paintWorld(out, g, g.cam.x, g.cam.y);
    g.kill(g.actor('b')!);
    g.script.active = false;
    paintWorld(out, g, g.cam.x, g.cam.y);
    // The guardian is down; the gateway shuts when the stone is in the wand.
    g.setFlag('restored.d01');
    paintWorld(out, g, g.cam.x, g.cam.y);
    g.time += 0.5;
    g.fx = [];
    // What is painted after the last row of the gateway, with the hero there and with him hidden.
    const after = (): number => {
      log.length = 0;
      paintWorld(out, g, g.cam.x, g.cam.y);
      const last = log.lastIndexOf('world:#c77dff');
      expect(last).toBeGreaterThan(0);
      return log.slice(last).filter((l) => l === 'world:image').length;
    };
    const withHero = after();
    g.p.hidden = true;
    expect(after()).toBe(withHero - 1);
  });
});

describe('the WHEEL key', () => {
  it('is lit only where it does something', () => {
    expect(wheelWorks({ mode: 'play', screen: 'none' }, 2)).toBe(true);
    expect(wheelWorks({ mode: 'play', screen: 'none' }, 0)).toBe(false);
    expect(wheelWorks({ mode: 'menu', screen: 'pause' }, 2)).toBe(false);
    expect(wheelWorks({ mode: 'menu', screen: 'items' }, 2)).toBe(false);
    // Its own screen steps to the next spell with it, and the map zooms.
    expect(wheelWorks({ mode: 'menu', screen: 'wheel' }, 2)).toBe(true);
    expect(wheelWorks({ mode: 'menu', screen: 'map' }, 0)).toBe(true);
  });
});

describe('starting in deep water', () => {
  it('the hero swims at once and the dog is beside him, not on top of him', () => {
    const m = openMap();
    m.collision.fill(TERRAIN.deep);
    const w = sim(m);
    const g = w.g;
    g.enterMap('test', 's');
    expect(g.p.swim).toBe(true);
    const apart = (): number => Math.max(Math.abs(g.dog!.x + 2 - g.p.x), Math.abs(g.dog!.y - 2 - g.p.y));
    expect(apart()).toBeGreaterThanOrEqual(12);
    w.step(30);
    expect(g.p.swim).toBe(true);
    expect(apart()).toBeGreaterThanOrEqual(12);
  });

  it('dry ground is still preferred, and pits are never used', () => {
    const m = openMap();
    m.collision[cellIndex(m, 9, 10)] = TERRAIN.deep;
    m.collision[cellIndex(m, 11, 10)] = TERRAIN.pit;
    const g = sim(m).g;
    g.enterMap('test', 's');
    expect(g.p.swim).toBe(false);
    expect(g.terrainAtPx(g.dog!.x + 6, g.dog!.y + 4)).toBe(TERRAIN.floor);
  });
});

describe("Vaelkor's throne scene", () => {
  it('a debug jump plays it before the fight', () => {
    const { w, a } = bossRoom('vaelkor');
    expect(a.state).toBe('sleep');
    w.step(2);
    expect(w.g.script.active).toBe(true);
    expect(w.g.flag('veil.throne_seen')).toBe(true);
    expect(a.state).toBe('sleep');
    w.skipText();
    // He sleeps on until the hero comes up to him; then there are words once more, and then he is awake.
    w.step(120);
    expect(a.state).toBe('sleep');
    for (let i = 0; i < 200 && !w.g.script.active; i++) w.step(1, { x: 0, y: -1 });
    expect(w.g.flag('seen.veil_throne_2')).toBe(true);
    w.skipText();
    w.step(120);
    expect(a.state).not.toBe('sleep');
  });

  it('once seen, the jump lands near him as for any other boss', () => {
    const w = sim(maps, 'd01_f1', 'entrance');
    w.g.setFlag('veil.throne_seen');
    const spot = bossSpots(w.g).find((s) => s.boss === 'vaelkor')!;
    gotoBoss(w.g, spot);
    expect(Math.abs(w.g.p.y / TILE - spot.y)).toBeLessThan(7);
  });

  it('cannot start while the fight is on, and is kept for the next visit', () => {
    const { w, a } = bossRoom('vaelkor');
    const g = w.g;
    g.cheats.invincible = true;
    w.place(19, 7);
    for (let i = 0; i < 300 && a.state === 'sleep'; i++) w.step(1);
    expect(a.state).not.toBe('sleep');
    w.place(15, 15);
    w.step(5);
    expect(g.script.active).toBe(false);
    expect(g.flag('veil.throne_seen')).toBe(false);
  });

  it('he sleeps on while the hero waits in the doorway, so the scene is not lost', () => {
    const { w, a } = bossRoom('vaelkor');
    w.place(15, 17);
    w.step(300);
    expect(w.g.script.active).toBe(false);
    expect(a.state).toBe('sleep');
    for (let i = 0; i < 60 && !w.g.script.active; i++) w.step(1, { x: 0, y: -1 });
    expect(w.g.script.active).toBe(true);
  });
});

describe('a hero pinned in a corner', () => {
  const pinned = (rooted: boolean): { w: Sim; a: Actor } => {
    const id = `test_pin_${rooted}`;
    registerBoss(id, { name: 'Pin', w: 24, h: 24, hp: 50, rooted });
    const m = openMap();
    for (let i = 0; i < 20; i++) m.collision[cellIndex(m, i, 0)] = m.collision[cellIndex(m, 0, i)] = TERRAIN.solid;
    ent(m, 'boss', 'b', 5, 5, { boss: id, flag: 'x.pin' });
    const w = sim(m);
    const a = w.g.actor('b')!;
    w.g.p.x = w.g.p.y = TILE;
    a.x = a.y = TILE;
    return { w, a };
  };
  const over = (w: Sim, a: Actor): boolean => {
    const c = w.g.bossCore(a)!;
    const p = w.g.p;
    return p.x < c.x + c.w && p.x + PLAYER.hitboxW > c.x && p.y < c.y + c.h && p.y + PLAYER.hitboxH > c.y;
  };

  it('is freed because the boss backs off', () => {
    const { w, a } = pinned(false);
    expect(over(w, a)).toBe(true);
    w.step(30);
    expect(over(w, a)).toBe(false);
    expect([w.g.p.x, w.g.p.y]).toEqual([TILE, TILE]);
  });

  it('a boss fixed to its spot stays put', () => {
    const { w, a } = pinned(true);
    w.step(30);
    expect([a.x, a.y]).toEqual([TILE, TILE]);
  });

  it('in the open the hero is pushed and the boss holds its ground', () => {
    const { w, a } = pinned(false);
    a.x = a.y = 6 * TILE;
    w.g.p.x = a.x + 10;
    w.g.p.y = a.y + 14;
    w.step(30);
    expect(over(w, a)).toBe(false);
    expect([a.x, a.y]).toEqual([6 * TILE, 6 * TILE]);
  });
});

describe('an open door', () => {
  it('does not take the interact, or the touch label, from the chest behind it', () => {
    const m = openMap();
    ent(m, 'door', 'd', 10, 9, { lock: 'cond', cond: 'x.open' });
    ent(m, 'chest', 'c', 10, 8, { item: 'crowns:5' });
    const w = sim(m);
    w.g.p.facing = 'up';
    w.g.p.y = 10 * TILE;
    w.step(1);
    expect(w.g.facingActor()?.id).toBe('d');
    w.g.setFlag('x.open');
    w.step(2);
    expect(w.g.facingActor()?.id).not.toBe('d');
    // One step into the doorway.
    w.g.p.y = 9 * TILE + 2;
    expect(w.g.facingActor()?.id).toBe('c');
    w.press('interact');
    expect(w.g.actor('c')!.frame).toBe(1);
  });
});

describe('Telekinesis on a block', () => {
  const pull = (facing: 'up' | 'down' | 'left' | 'right', ox: number, oy: number): number => {
    const m = openMap();
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[facing] as [number, number];
    ent(m, 'block', 'b', 10 + d[0] * 4, 10 + d[1] * 4, { heavy: true });
    const w = sim(m);
    w.g.p.x = 10 * TILE + ox;
    w.g.p.y = 10 * TILE + oy;
    w.g.p.facing = facing;
    castSpell(w.g, 'telekinesis');
    w.step(90);
    const b = w.g.actor('b')!;
    return Math.abs(b.x / TILE - 10) + Math.abs(b.y / TILE - 10);
  };

  it('pulls it right up to the hero wherever in his tile he stands', () => {
    for (const facing of ['up', 'down', 'left', 'right'] as const) {
      for (const ox of [0, 3, TILE - PLAYER.hitboxW]) for (const oy of [0, 4, TILE - PLAYER.hitboxH]) expect(pull(facing, ox, oy), `${facing} ${ox},${oy}`).toBe(1);
    }
  });
});

describe('bosses in rooms larger than the screen', () => {
  // (Where the tablet stands in the corner, the first free cell below it.)
  const corners = (w: Sim, a: Actor): [number, number][] => {
    const r = w.g.rooms.find((o) => o.id === a.room)!;
    const x0 = r.x / TILE;
    const y0 = r.y / TILE;
    const x1 = x0 + r.w / TILE - 1;
    const y1 = y0 + r.h / TILE - 1;
    const at = (x: number, y: number): [number, number] => (w.g.actors.some((o) => o.type === 'tablet' && x * TILE >= o.x && x * TILE < o.x + o.w && y * TILE >= o.y && y * TILE < o.y + o.h) ? at(x, y + 1) : [x, y]);
    return [at(x0 + 2, y0 + 2), at(x1 - 2, y0 + 2), at(x0 + 2, y1 - 2), at(x1 - 2, y1 - 2)];
  };
  const WINDUPS: Record<string, string[]> = {
    d01_warden: ['slamWind', 'chargeWind'],
    d01_hollow_bloom: ['spores', 'spiral', 'summon'],
    d03_burrower: ['rumble'],
    d03_crystal_colossus: ['slam', 'shards', 'rain'],
  };

  for (const [boss, winds] of Object.entries(WINDUPS)) {
    it(`${boss} never begins an attack out of the hero's sight, and still fights`, () => {
      const probe = bossRoom(boss);
      for (const share of [1, 0.5, 0.2]) {
        for (const [tx, ty] of corners(probe.w, probe.a)) {
          const { w, a } = bossRoom(boss);
          const g = w.g;
          g.cheats.invincible = true;
          a.hp = a.maxHp * share;
          let last = a.state;
          let attacks = 0;
          for (let i = 0; i < 1500; i++) {
            w.place(tx, ty);
            const seen = inView(a, g);
            w.step(1);
            if (a.state !== last && winds.includes(a.state)) {
              expect(seen || inView(a, g), `${a.state} from ${tx},${ty}`).toBe(true);
              attacks++;
            }
            if (boss === 'd01_hollow_bloom') attacks += d01BloomRoots(a).length;
            last = a.state;
          }
          expect(attacks, `${boss} against ${tx},${ty}`).toBeGreaterThan(0);
        }
      }
    });
  }
});

describe('the relic pedestal', () => {
  it('carries the sealed stone until the guardian has fallen, then the free one, and stays after the stone is taken', () => {
    const w = sim(maps, 'd01_f1', 'entrance');
    const g = w.g;
    const relic = g.actor('relic')!;
    const seen = (): string[] => {
      const out: string[] = [];
      BEHAVIORS.relic!.draw!(relic, g, { time: g.time, sprite: (id) => void out.push(id), rect: () => undefined, text: () => undefined });
      return out;
    };
    w.step(1);
    expect(relic.d.shown).toBe(false);
    expect(seen()).toEqual(['gateside:d01', 'sealplate', 'seal:d01', 'aetherstone', 'sealfront:d01']);
    g.save.progress = defeatBoss(g.save.progress, 'd01');
    w.step(1);
    expect(relic.d.shown).toBe(true);
    expect(seen()).toEqual(['gateside:d01', 'sealplate', 'aetherstone']);
    g.takeRelic('d01');
    w.skipText();
    w.step(1);
    expect(relic.d.shown).toBe(false);
    expect(seen()).toEqual(['gateside:d01', 'sealplate']);
  });
});

describe('the Back hint on a choice', () => {
  const words = (options: [string, string][], touch: boolean): string[] => {
    const w = sim(openMap());
    w.g.ui.touch = touch;
    w.g.run([['choice', 'Well?', options, 'Marta'], ['label', 'a'], ['label', 'b']]);
    w.step(2);
    expect(w.g.script.dialog?.options).toBeTruthy();
    const out: string[] = [];
    const d: Draw = { time: 0, sprite: () => undefined, rect: () => undefined, text: (t) => void out.push(t) };
    drawDialog(w.g, d);
    return out;
  };

  it('shows for keys and pads when the choice can be left, and only then', () => {
    expect(words([['Yes', 'a'], ['No', 'b']], false)).toContain(BACK_HINT);
    expect(words([['Yes', 'a'], ['No', 'b']], true)).not.toContain(BACK_HINT);
    expect(words([['Free them', 'a'], ['Join them', 'b']], false)).not.toContain(BACK_HINT);
  });

  it('stays on screen and clear of the choices', () => {
    for (const n of [2, 3, 4, 5]) {
      const box = dialogLayout(true, 2, n).optionsBox!;
      const b = backHintBox(box);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(VIEW_W);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.h).toBeLessThanOrEqual(Math.min(VIEW_H, box.y));
    }
  });
});

describe('the face beside the words', () => {
  it('is cut from the plain figure, also of somebody who always has something with him', () => {
    expect(faceIn('hum:veil_child_bucket')).toMatchObject({ id: 'hum:veil_child' });
    expect(faceIn('hum:veil_guard_spear')).toMatchObject({ id: 'hum:veil_guard' });
    expect(faceIn('hum:su_sage_halvenne:letter')).toMatchObject({ id: 'hum:su_sage_halvenne' });
    for (const [who, look] of Object.entries(LOOKS)) if (look.holds) expect(LOOKS[faceIn(`hum:${who}`).id.slice(4)], who).toMatchObject({ skin: look.skin, coat: look.coat });
  });
  it('sits lower on the tall one when the crown is off: his chin is in the picture', () => {
    expect(faceIn('hum:vaelkor_bare').crop![1]).toBeGreaterThan(faceIn('hum:vaelkor').crop![1]);
  });
});
