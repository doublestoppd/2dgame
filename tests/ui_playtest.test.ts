// Interface fixes from the playtest round: the spell wheel on Up / Down, the
// waystone with nowhere to go, HUD backing strips and the empty heart, the
// settlement names on the banner, and the closing gateway.
import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/core/config';
import { SPELL_ORDER } from '../src/game/data';
import '../src/game/bosses/index';
import { maxHp } from '../src/game/save';
import type { Draw } from '../src/game/types';
import { Pix } from '../src/platform/art/draw';
import { OBJECTS } from '../src/platform/art/objects';
import { drawHud, heartStrips, STRIP_ALPHA } from '../src/platform/hud';
import { GATE_TIME, newGate, newPlace, placeBanner, stepGate, TOWN_BANNER_TIME } from '../src/platform/place';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const world = (): Sim => sim(MAPS, 'overworld', 'start');
const at = (s: Sim): string => SPELL_ORDER[s.g.ui.selected]!;
const tap = (s: Sim, move: { x: number; y: number }): void => { s.step(1, move); s.step(1); };

describe('spell wheel', () => {
  it('Up and Down step round the learned spells like Left and Right', () => {
    const s = world();
    s.g.save.progress.spells = ['flame', 'gale', 'rift'];
    s.g.save.spell = 'flame';
    s.press('wheel');
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { tap(s, { x: 0, y: 1 }); seen.push(at(s)); }
    expect(seen).toEqual(['gale', 'rift', 'flame', 'gale']);
    tap(s, { x: 0, y: -1 });
    tap(s, { x: 0, y: -1 });
    expect(at(s)).toBe('rift');
    // Holding the key is still one step.
    s.step(20, { x: 0, y: -1 });
    expect(at(s)).toBe('gale');
  });

  it('the hint line has a dark strip behind it', () => {
    const s = world();
    s.g.save.progress.spells = ['flame', 'gale'];
    s.g.save.spell = 'flame';
    s.press('wheel');
    const rects: { x: number; y: number; w: number; h: number; a: number }[] = [];
    let hint = { x: 0, y: 0, after: 0 };
    const d: Draw = {
      time: 0.25, sprite: () => undefined,
      rect: (x, y, w, h, _c, a) => void rects.push({ x, y, w, h, a: a ?? 1 }),
      text: (t, x, y) => { if (/choose/i.test(t)) hint = { x, y, after: rects.length }; },
    };
    s.g.ui.draw(s.g, d);
    const behind = rects.slice(0, hint.after).filter((r) => r.a >= 0.8 && r.w > 60 && r.y <= hint.y - 1 && r.y + r.h >= hint.y + 5 && r.h < 12);
    expect(behind.length).toBeGreaterThan(0);
  });
});

describe('waystone with nowhere to go', () => {
  it('says so in one line instead of opening the list', () => {
    const s = world();
    s.g.setFlag('ws.willowbrook');
    s.g.ui.open('waystone', 'willowbrook');
    s.step(2);
    expect(s.g.ui.screen).toBe('none');
    expect(s.g.mode).toBe('play');
    const lines = readScene(s);
    expect(lines.length).toBe(1);
    expect(lines[0]).toMatch(/no other waystone is lit/i);
    // With a second stone awake the list opens as before.
    s.g.setFlag('ws.leafhollow');
    s.g.ui.open('waystone', 'willowbrook');
    s.step(2);
    expect(s.g.ui.screen).toBe('waystone');
  });
});

describe('HUD', () => {
  it('every heart sits on a backing strip, drawn before the hearts', () => {
    for (const hearts of [3, 8, 9, 14]) {
      const strips = heartStrips(hearts);
      for (let i = 0; i < hearts; i++) {
        const x = 4 + (i % 8) * 8;
        const y = 4 + Math.floor(i / 8) * 8;
        expect(strips.some((r) => x >= r.x && y >= r.y && x + 7 <= r.x + r.w && y + 7 <= r.y + r.h), `heart ${i} of ${hearts}`).toBe(true);
      }
      for (const r of strips) expect(r.x >= 2 && r.y >= 2).toBe(true);
      for (const a of strips) for (const b of strips) if (a !== b) expect(a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    }
    const s = world();
    const order: string[] = [];
    const d: Draw = { time: 1, sprite: (id) => void order.push(id), rect: (_x, _y, _w, _h, _c, a) => void order.push(a !== undefined && a < 1 ? 'strip' : 'rect'), text: () => undefined };
    drawHud(s.g, d);
    expect(order.indexOf('strip')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('strip')).toBeLessThan(order.indexOf('heart'));
    expect(maxHp(s.g.save) / 2).toBeGreaterThanOrEqual(3);
  });

  it('an empty heart is a pale outline round a dark middle', () => {
    const lum = (c: string): number => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
    const p = new Pix(8, 8);
    OBJECTS.heart!.paint(p, 2);
    let rim = 0;
    let inside = 0;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const c = p.get(x, y);
        if (!c) continue;
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => p.get(x + dx!, y + dy!) === null);
        if (edge) { rim++; expect(lum(c), `rim ${x},${y}`).toBeGreaterThan(150); }
        else { inside++; expect(lum(c), `middle ${x},${y}`).toBeLessThan(50); }
      }
    }
    expect(rim).toBeGreaterThan(10);
    expect(inside).toBeGreaterThan(8);
  });

  it('the boss name and bar share a backing strip that stays on screen', () => {
    const s = sim(MAPS, 'd01_f1', 'entrance');
    const boss = s.g.actors.find((a) => a.type === 'boss' && a.props.dungeon === 'd01');
    if (!boss) throw new Error('d01 boss not on d01_f1');
    s.g.boss = boss;
    const strips: { x: number; y: number; w: number; h: number }[] = [];
    let nameY = -1;
    const d: Draw = { time: 1, sprite: () => undefined, rect: (x, y, w, h, _c, a) => { if (a === STRIP_ALPHA) strips.push({ x, y, w, h }); }, text: (_t, _x, y, _c, o) => { if (o?.bold && y > 100) nameY = y; } };
    drawHud(s.g, d);
    expect(nameY).toBeGreaterThan(0);
    const low = strips.filter((r) => r.y > 100 && r.w > 80);
    expect(low.length).toBeGreaterThan(0);
    for (const r of low) expect(r.x >= 2 && r.x + r.w <= VIEW_W - 2 && r.y + r.h <= VIEW_H - 2).toBe(true);
    expect(low.some((r) => r.y <= nameY && r.y + r.h >= VIEW_H - 4 - 1)).toBe(true);
  });
});

describe('area banner', () => {
  const put = (s: Sim, tx: number, ty: number): void => { s.place(tx, ty); s.step(1); };

  it('shows the settlement name on walking into a town, once', () => {
    const s = world();
    const st = newPlace();
    // Out in the wilds east of Willowbrook: the land's name.
    put(s, 130, 175);
    s.g.banner = 'Aldermere';
    s.g.bannerT = 2.5;
    expect(placeBanner(s.g, st)?.text).toBe('Aldermere');
    s.g.bannerT = 0;
    expect(placeBanner(s.g, st)).toBeNull();
    put(s, 112, 175);
    const b = placeBanner(s.g, st);
    expect(b?.text).toBe('Willowbrook');
    expect(b!.t).toBeCloseTo(TOWN_BANNER_TIME, 1);
    // It runs out, and walking about inside the town does not bring it back.
    s.step(Math.ceil((TOWN_BANNER_TIME + 0.2) * 60));
    expect(placeBanner(s.g, st)).toBeNull();
    put(s, 104, 176);
    expect(placeBanner(s.g, st)).toBeNull();
    // Just outside the edge and back in: still the same visit.
    put(s, 117, 175);
    expect(placeBanner(s.g, st)).toBeNull();
    // Leaving for good and coming back announces it again.
    put(s, 130, 175);
    expect(placeBanner(s.g, st)).toBeNull();
    put(s, 110, 175);
    expect(placeBanner(s.g, st)?.text).toBe('Willowbrook');
  });

  it('every settlement is announced at its waystone', () => {
    const towns = MAPS.get('overworld')!.entities.filter((e) => e.type === 'poi' && e.props.icon === 'town');
    expect(towns.length).toBe(8);
    for (const t of towns) {
      const s = world();
      const st = newPlace();
      put(s, 130, 150);
      placeBanner(s.g, st);
      const stone = MAPS.get('overworld')!.entities.find((e) => e.type === 'waystone' && e.props.name === t.props.name)!;
      put(s, stone.x, stone.y + 1);
      expect(placeBanner(s.g, st)?.text, String(t.props.name)).toBe(String(t.props.name));
    }
  });

  it('leaving a house names the town, not the land again; the same name is never announced twice in a row', () => {
    const s = world();
    const st = newPlace();
    s.step(2);
    // A new game starts inside Willowbrook.
    expect(placeBanner(s.g, st)?.text).toBe('Willowbrook');
    const house = [...MAPS.values()].find((m) => m.id.startsWith('wb_') && m.entities.some((e) => e.type === 'spawn' && e.id === 'door'))!;
    s.g.travel(house.id, 'door');
    s.step(90);
    expect(s.g.map.id).toBe(house.id);
    expect(placeBanner(s.g, st)?.text).toBe(house.name);
    s.g.travel('overworld', `out_${house.id}`);
    s.step(90);
    expect(s.g.map.id).toBe('overworld');
    expect(s.g.banner).toBe('Aldermere');
    expect(placeBanner(s.g, st)?.text).toBe('Willowbrook');
    // A cave mouth in the wilds: out and in again by the same name says it once.
    const t = newPlace();
    put(s, 130, 150);
    s.g.banner = 'Aldermere';
    s.g.bannerT = 2.5;
    expect(placeBanner(s.g, t)?.text).toBe('Aldermere');
    t.map = 'somewhere_quiet';
    expect(placeBanner(s.g, t)).toBeNull();
    // A boss name or call-out always shows.
    s.g.banner = 'Hollow Bloom';
    expect(placeBanner(s.g, t)?.text).toBe('Hollow Bloom');
  });
});

describe('the gateway closes', () => {
  it('starts where the guardian stood when its region is restored, and runs out', () => {
    const s = sim(MAPS, 'd01_f1', 'entrance');
    const boss = s.g.actors.find((a) => a.type === 'boss' && a.props.dungeon === 'd01');
    if (!boss) throw new Error('d01 boss not on d01_f1');
    const st = newGate();
    expect(stepGate(s.g, st)).toBe(-1);
    s.g.boss = boss;
    expect(stepGate(s.g, st)).toBe(-1);
    expect(st.x).toBeCloseTo(boss.x + boss.w / 2);
    // Walking away from the fight is not a closing.
    s.g.boss = null;
    expect(stepGate(s.g, st)).toBe(-1);
    s.g.boss = boss;
    stepGate(s.g, st);
    boss.dead = true;
    s.g.boss = null;
    s.g.setFlag('restored.d01');
    expect(stepGate(s.g, st)).toBe(0);
    s.step(60);
    const k = stepGate(s.g, st);
    expect(k).toBeGreaterThan(0.3);
    expect(k).toBeLessThan(1);
    s.step(Math.ceil(GATE_TIME * 60));
    expect(stepGate(s.g, st)).toBe(-1);
  });
});
