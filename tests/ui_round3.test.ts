// Interface work after the second playtest round: a picture per quest item,
// feet-first draw order, thumb-sized rows and name keys on a touch screen,
// world-map names that keep clear of each other, and 1.5x in a small window.
import { describe, expect, it } from 'vitest';
import { PLAYER, VIEW_H, VIEW_W } from '../src/core/config';
import { ITEMS, TEXT } from '../src/game/data';
import type { Game } from '../src/game/game';
import type { Actor, Draw } from '../src/game/types';
import { TOUCH_ROW } from '../src/game/ui';
import { letterIn } from '../src/game/ui';
import { LETTER_LINES, letterLines } from '../src/platform/letter';
import { ITEM_ART, itemIcon, placeMapNames, THEME } from '../src/game/uikit';
import { Pix } from '../src/platform/art/draw';
import { OBJECTS } from '../src/platform/art/objects';
import { drawDialog } from '../src/platform/hud';
import { sceneOrder } from '../src/platform/order';
import { measureText } from '../src/platform/pixelFont';
import { computeLayout } from '../src/platform/touchLayout';
import { shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const world = (): Sim => sim(MAPS, 'overworld', 'start');
const blank: Draw = { time: 0.25, sprite: () => undefined, rect: () => undefined, text: () => undefined };
const sprites = (g: Game, paint: (d: Draw) => void): string[] => {
  const out: string[] = [];
  paint({ ...blank, sprite: (id) => void out.push(id) });
  void g;
  return out;
};
const picture = (id: string): string => {
  const def = OBJECTS[id]!;
  const p = new Pix(def.w, def.h);
  def.paint(p, 0);
  return p.d.map((c) => c ?? '.').join(',');
};

describe('item pictures', () => {
  const quest = Object.keys(ITEMS).filter((id) => !ITEMS[id]!.heal);

  it('every item that is not a tonic has a picture of its own', () => {
    expect(quest.length).toBeGreaterThanOrEqual(13);
    const seen = new Map<string, string>();
    seen.set(picture('icon:item'), 'the parcel');
    seen.set(picture('icon:heal'), 'the tonic');
    for (const id of quest) {
      expect(ITEM_ART.has(id), `${id} has no picture`).toBe(true);
      const icon = itemIcon(id);
      expect(icon).toBe(`icon:item_${id}`);
      expect(OBJECTS[icon], `${icon} is not drawn in the art module`).toBeDefined();
      const pic = picture(icon);
      expect(pic.split(',').filter((c) => c !== '.').length, `${icon} is nearly empty`).toBeGreaterThan(30);
      expect(seen.get(pic), `${icon} looks the same as ${seen.get(pic)}`).toBeUndefined();
      seen.set(pic, icon);
    }
    for (const id of ITEM_ART) expect(ITEMS[id], `picture for an item that does not exist: ${id}`).toBeDefined();
  });

  it('tonics keep the bottle and an unknown item the parcel', () => {
    expect(itemIcon('potion', true)).toBe('icon:heal');
    expect(itemIcon('no_such_item')).toBe('icon:item');
  });

  it('the items screen and the item card use it', () => {
    const s = world();
    s.g.save.items = { frostcap: 1, potion: 2 };
    s.g.ui.open('items', 'pause');
    s.step(2);
    const list = sprites(s.g, (d) => s.g.ui.draw(s.g, d));
    expect(list).toContain('icon:item_frostcap');
    expect(list).toContain('icon:heal');
    expect(list).not.toContain('icon:item');
    const t = world();
    const text = t.g.grant('item:soul_lantern')!;
    t.g.say('', text);
    t.step(1);
    expect(t.g.script.dialog?.item).toBe('item:soul_lantern');
    expect(sprites(t.g, (d) => drawDialog(t.g, d))).toContain('icon:item_soul_lantern');
  });
});

describe('an item with writing on it', () => {
  it('opens as a sheet of paper, stays in the bag, and gives the game back', () => {
    const readable = Object.keys(ITEMS).filter((id) => letterIn(id) !== '');
    expect(readable).toEqual(['oswin_letter']);
    // The whole of it fits on the sheet.
    for (const id of readable) expect(letterLines(letterIn(id)).length, id).toBeLessThanOrEqual(LETTER_LINES);
    const s = world();
    s.g.save.items = { oswin_letter: 1 };
    s.g.ui.open('items', 'pause');
    s.step(2);
    s.press('interact');
    s.step(2);
    expect(s.g.ui.screen).toBe('none');
    expect(s.g.script.dialog).toMatchObject({ letter: true });
    expect(s.g.script.dialog!.pages.flat().join(' ')).toMatch(/^Halvenne\. .*ringing.*Oswin$/);
    s.press('interact');
    s.step(2);
    expect(s.g.script.dialog).toBeNull();
    expect(s.g.save.items.oswin_letter).toBe(1);
  });
});

describe('the credits', () => {
  it('are the credits and nothing else: the ending has been seen by then', () => {
    const s = world();
    for (const end of ['release', 'union']) {
      s.g.ui.open('credits', end);
      const lines = (s.g.ui as unknown as { creditLines(g: typeof s.g): string[] }).creditLines(s.g).filter((l) => l !== '');
      expect(lines[0]).toBe('ECHOES OF ALDERMERE');
      expect(lines.join(' ')).toBe(TEXT.credits!.replace(/\{hero\}/g, s.g.save.hero).replace(/\s+/g, ' ').trim());
    }
  });
});

describe('draw order', () => {
  const actor = (id: string, y: number, h = 12): Actor => ({ id, x: 0, y, w: 10, h } as unknown as Actor);
  const names = (g: Game, list: Actor[]): string[] => sceneOrder(g, list).map((it) => (typeof it === 'string' ? it : it.id));

  it('whoever stands lower on the screen is drawn later (in front)', () => {
    const s = world();
    const g = s.g;
    const feet = g.p.y + PLAYER.hitboxH;
    g.dog = null;
    // A villager whose feet are above the hero's, an enemy below, a tall thing whose top is above but whose feet are below.
    const above = actor('villager', feet - 3 - 12);
    const below = actor('enemy', feet + 2 - 12);
    const tall = actor('tall', feet + 6 - 40, 40);
    expect(names(g, [tall, below, above])).toEqual(['villager', 'hero', 'enemy', 'tall']);
    // The hero walks down past the enemy: now he covers it.
    g.p.y += 4;
    expect(names(g, [tall, below, above])).toEqual(['villager', 'enemy', 'hero', 'tall']);
    // Level feet: the hero is in front.
    g.p.y = below.y + below.h - PLAYER.hitboxH;
    expect(names(g, [below])).toEqual(['enemy', 'hero']);
  });

  it('the dog is sorted by his feet too, on either side of the hero', () => {
    const s = world();
    const g = s.g;
    expect(g.dog).not.toBeNull();
    const feet = g.p.y + PLAYER.hitboxH;
    const mid = actor('villager', feet - 12);
    g.dog!.y = feet - 8 - 5;
    expect(names(g, [mid])).toEqual(['dog', 'villager', 'hero']);
    g.dog!.y = feet - 8 + 5;
    expect(names(g, [mid])).toEqual(['villager', 'hero', 'dog']);
    expect(names(g, [])).toEqual(['hero', 'dog']);
    g.dog!.y = feet - 8 - 5;
    expect(names(g, [])).toEqual(['dog', 'hero']);
  });
});

describe('touch: thumb-sized menus', () => {
  const rowsOf = (g: Game): { x: number; y: number; w: number; h: number; i: number }[] => {
    g.ui.draw(g, blank);
    return g.ui.hotRegions.filter((h) => h.i >= 0);
  };

  it('list rows are 19 game pixels tall under a thumb and 14 with keys', () => {
    for (const screen of ['pause', 'settings', 'items', 'quests'] as const) {
      const s = world();
      s.g.save.items = { frostcap: 1, potion: 2, bait: 3 };
      s.g.ui.open(screen, screen === 'items' ? 'pause' : '');
      s.step(2);
      for (const r of rowsOf(s.g)) expect(r.h, `${screen} with keys`).toBe(THEME.row);
      s.g.ui.touch = true;
      const rows = rowsOf(s.g);
      expect(rows.length, screen).toBeGreaterThan(0);
      for (const r of rows) {
        expect(r.h, `${screen} on touch`).toBe(TOUCH_ROW);
        expect(r.y + r.h, `${screen}: a row leaves the screen`).toBeLessThanOrEqual(VIEW_H);
      }
    }
    // 19 game pixels are 44 CSS px on a 390 x 844 phone (the screen is 7/3 there); 14 were 32.7.
    const L = computeLayout(390, 844, { touch: true, dpr: 3, unit: 2 });
    expect(TOUCH_ROW * L.scale).toBeGreaterThanOrEqual(44);
  });

  it('the taller pause list scrolls: every row can be reached and tapped', () => {
    const s = world();
    s.g.ui.touch = true;
    s.g.ui.open('pause', '');
    s.step(2);
    const n = s.g.ui.rows.length;
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      const rows = rowsOf(s.g);
      expect(rows.some((r) => r.i === s.g.ui.selected), `row ${s.g.ui.selected} has no target`).toBe(true);
      for (const r of rows) seen.add(r.i);
      s.step(1, { x: 0, y: 1 });
      s.step(1);
    }
    expect(seen.size).toBe(n);
  });

  it('the close button reaches the corner of the screen and is at least as wide as a tab', () => {
    const s = world();
    s.g.ui.open('pause', '');
    s.step(2);
    s.g.ui.draw(s.g, blank);
    const close = s.g.ui.hotRegions.find((h) => h.i === -1)!;
    expect(close.x + close.w).toBe(VIEW_W);
    expect(close.y).toBe(0);
    expect(close.w).toBeGreaterThanOrEqual(19);
    expect(close.h).toBeGreaterThanOrEqual(19);
    // No tab lies under it.
    for (const h of s.g.ui.hotRegions) if (h.i === -2) expect(h.x + h.w).toBeLessThanOrEqual(close.x);
  });

  it('name keys are 18 x 19 on touch, lie inside the gold line of the panel, tile the keyboard without overlap, and all work', () => {
    const s = world();
    s.g.ui.open('name' as never, '');
    s.step(2);
    s.g.ui.draw(s.g, blank);
    const before = s.g.ui.hotRegions.filter((h) => h.i >= 0);
    expect(before.length).toBe(28);
    expect(Math.min(...before.map((h) => h.w))).toBe(16);
    // (The line runs from 6 to 154; a region is one pixel wider than its key.)
    for (const k of before) expect(k.x > 6.5 && k.x + k.w - 1 < 153.5, `key ${k.i} on the line`).toBe(true);
    s.g.ui.touch = true;
    s.g.ui.draw(s.g, blank);
    const keys = s.g.ui.hotRegions.filter((h) => h.i >= 0);
    expect(keys.length).toBe(28);
    for (const k of keys) {
      expect(k.w, `key ${k.i}`).toBeGreaterThanOrEqual(18);
      expect(k.x > 6.5 && k.x + k.w - 1 < 153.5, `key ${k.i} on the line`).toBe(true);
      expect(k.h, `key ${k.i}`).toBeGreaterThanOrEqual(19);
      expect(k.x >= 0 && k.x + k.w <= VIEW_W && k.y + k.h <= 120, `key ${k.i} leaves its place`).toBe(true);
      for (const o of keys) if (o !== k) expect(k.x + k.w <= o.x || o.x + o.w <= k.x || k.y + k.h <= o.y || o.y + o.h <= k.y, `keys ${k.i} and ${o.i} overlap`).toBe(true);
    }
    // Tap Z, A, then Delete, then OK: the taps land on the right keys.
    const tap = (i: number): void => { const k = keys.find((h) => h.i === i)!; s.g.ui.tap(s.g, k.x + k.w / 2, k.y + k.h / 2); };
    tap(25);
    tap(0);
    expect(s.g.ui.typedNames[0]).toBe('ZA');
    tap(26);
    expect(s.g.ui.typedNames[0]).toBe('Z');
  });

  it('the stick walks every name key on touch, and Down from a letter lands on the key under it', () => {
    const s = world();
    s.g.ui.touch = true;
    s.g.ui.open('name' as never, '');
    s.step(2);
    const cursor = (): number => {
      // The chosen key is the one drawn with the selection plate.
      let on = -1;
      const rects: { x: number; y: number; c: string }[] = [];
      s.g.ui.draw(s.g, { ...blank, rect: (x, y, _w, _h, c) => void rects.push({ x, y, c }) });
      for (const h of s.g.ui.hotRegions) if (h.i >= 0 && rects.some((r) => r.x === h.x + 1 && r.y === h.y && r.c === THEME.teal)) on = h.i;
      return on;
    };
    const move = (x: number, y: number): number => { s.step(1, { x, y }); s.step(1); return cursor(); };
    expect(cursor()).toBe(0);
    const seen = new Set<number>([0]);
    // Right along each row (rows of 8, 8, 8 and Y Z Delete OK), then down.
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 8; i++) seen.add(move(1, 0));
      seen.add(move(0, 1));
    }
    expect(seen.size).toBe(28);
    // From C (third column) three rows down is Delete, which starts in that column; from A it is Y.
    const t = world();
    t.g.ui.touch = true;
    t.g.ui.open('name' as never, '');
    t.step(2);
    const down = (): void => { t.step(1, { x: 0, y: 1 }); t.step(1); };
    down(); down(); down();
    t.press('interact');
    expect(t.g.ui.typedNames[0]).toBe('Y');
  });
});

describe('world map names', () => {
  const width = (t: string): number => measureText(t, { bold: true });
  const area = { x: 4, y: 20, w: 120, h: 120 };
  const hits = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('a name alone sits under its marker, inside the map', () => {
    const [n] = placeMapNames([{ x: 60, y: 60, t: 'Willowbrook' }], area, [], width);
    expect(n!.y).toBe(63);
    expect(n!.x + n!.w / 2).toBeCloseTo(60, 5);
    const [edge] = placeMapNames([{ x: 6, y: 60, t: 'Willowbrook' }], area, [], width);
    expect(edge!.x).toBeGreaterThanOrEqual(area.x + 1);
  });

  it('names never overlap each other, the cursor or the caption', () => {
    const cursor = { x: 54, y: 62, w: 12, h: 12 };
    const caption = { x: 4, y: 129, w: 120, h: 11 };
    const names = [
      { x: 60, y: 60, t: 'Willowbrook' }, // would sit on the cursor: goes above its marker
      { x: 64, y: 50, t: 'Leafhollow' }, // would then collide with the first: left out
      { x: 20, y: 30, t: 'Stonehaven' },
      { x: 24, y: 31, t: 'Ancient Crossroads' }, // under and over are both taken or cramped
      { x: 90, y: 126, t: 'Reedbank' }, // would cover the caption: goes above
      { x: 100, y: 22, t: 'Sunwell' },
    ];
    const placed = placeMapNames(names, area, [cursor, caption], width);
    expect(placed.map((p) => p.t)).toContain('Willowbrook');
    expect(placed.find((p) => p.t === 'Willowbrook')!.y).toBeLessThan(60);
    expect(placed.find((p) => p.t === 'Reedbank')!.y).toBeLessThan(126);
    for (const a of placed) {
      expect(hits(a, cursor), `${a.t} covers the cursor`).toBe(false);
      expect(hits(a, caption), `${a.t} covers the caption`).toBe(false);
      expect(a.x >= area.x && a.x + a.w <= area.x + area.w && a.y >= area.y && a.y + a.h <= area.y + area.h, `${a.t} leaves the map`).toBe(true);
      for (const b of placed) if (a !== b) expect(hits(a, b), `${a.t} and ${b.t} overlap`).toBe(false);
    }
  });

  it('a name with no free place above or below its marker is left out', () => {
    const placed = placeMapNames([{ x: 60, y: 60, t: 'Willowbrook' }, { x: 60, y: 54, t: 'Leafhollow' }, { x: 60, y: 57, t: 'Stonehaven' }], area, [], width);
    expect(placed.map((p) => p.t)).toEqual(['Willowbrook', 'Leafhollow']);
    expect(placed[1]!.y).toBeLessThan(54);
  });
});

describe('small desktop windows', () => {
  const scale = (w: number, h: number, dpr: number): number => computeLayout(w, h, { touch: false, dpr, unit: 2 }).scale;

  it('a window too small for 2x gets 1.5x on a 2x display instead of 1x', () => {
    expect(scale(350, 300, 2)).toBe(1.5);
    // Every game pixel is still a whole number of device pixels.
    expect(Number.isInteger(scale(350, 300, 2) * 2)).toBe(true);
    // A 1x display cannot show 1.5x crisply: it stays at 1.
    expect(scale(350, 300, 1)).toBe(1);
  });

  it('windows with room keep a whole multiple of the UI grid', () => {
    expect(scale(500, 400, 2)).toBe(2);
    expect(scale(500, 400, 1)).toBe(2);
    expect(scale(700, 560, 1)).toBe(2);
    expect(scale(1280, 800, 1)).toBe(4);
    expect(scale(1280, 800, 2)).toBe(4);
  });
});
