// The hi-res interface face and the layout rules that depend on it:
//  - every character of the shipped text (in its authored case) has a glyph,
//  - dialogue is wrapped by measured width and never overflows its box,
//  - everything that can be tapped in a menu is at least 14 game pixels tall.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIM_DT, VIEW_H, VIEW_W } from '../src/core/config';
import { InputTracker } from '../src/core/input';
import { BOSSES } from '../src/game/bossapi';
import '../src/game/bosses/index';
import { SHOPS } from '../src/game/data';
import { Game } from '../src/game/game';
import { dialogPages } from '../src/game/script';
import type { Draw } from '../src/game/types';
import { nice, NAME_MAX } from '../src/game/ui';
import { DIALOG_LINES, dialogLayout, dialogTextWidth, THEME } from '../src/game/uikit';
import { hasUiGlyph, measureText, wrapUiText } from '../src/platform/pixelFont';
import { shippedMaps, sim } from './helpers';

const root = resolve(import.meta.dirname, '..');
const MAPS = shippedMaps();

interface Line { speaker: string; text: string }

/**
 * Everything the game can put on screen from content: the same walk as the
 * collector in tests/visual.test.ts, kept in the authored case, plus who
 * speaks each line of dialogue.
 */
function collect(): { texts: string[]; says: Line[]; choices: { prompt: string; options: string[] }[] } {
  const texts: string[] = [];
  const says: Line[] = [];
  const choices: { prompt: string; options: string[] }[] = [];
  const walk = (v: unknown, key: string): void => {
    if (typeof v === 'string') {
      if (['name', 'desc', 'text'].includes(key) || key === 'stage' || key === 'line') texts.push(v);
    } else if (Array.isArray(v)) {
      if (v[0] === 'say' && typeof v[1] === 'string' && typeof v[2] === 'string') {
        says.push({ speaker: v[1], text: v[2] });
        texts.push(v[1], v[2]);
      } else if (v[0] === 'choice' && typeof v[1] === 'string' && Array.isArray(v[2])) {
        const options = (v[2] as unknown[]).filter((o): o is [string, string] => Array.isArray(o) && typeof o[0] === 'string').map((o) => o[0]);
        choices.push({ prompt: v[1], options });
        texts.push(v[1], ...options);
      } else v.forEach((x) => walk(x, key));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k.startsWith('_')) continue;
        walk(x, key === 'stages' ? 'stage' : k);
      }
    }
  };
  const dir = resolve(root, 'src/content');
  for (const folder of readdirSync(dir, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    for (const f of readdirSync(resolve(dir, folder.name))) {
      if (!f.endsWith('.json')) continue;
      const data: unknown = JSON.parse(readFileSync(resolve(dir, folder.name, f), 'utf8'));
      if (folder.name === 'text' && data && typeof data === 'object') for (const [k, v] of Object.entries(data)) if (!k.startsWith('_') && typeof v === 'string') texts.push(v);
      walk(data, '');
    }
  }
  for (const m of MAPS.values()) {
    texts.push(m.name);
    for (const e of m.entities) {
      for (const k of ['text', 'name', 'lockedText']) if (typeof e.props[k] === 'string') texts.push(e.props[k] as string);
      // People and signs speak their text under their own name.
      if (typeof e.props.text === 'string' && e.props.text !== '') says.push({ speaker: e.type === 'npc' ? String(e.props.name ?? '') : '', text: e.props.text });
    }
  }
  for (const def of Object.values(BOSSES)) texts.push(def.name);
  return { texts, says, choices };
}

const ALL = collect();
/** The widest names a player can choose. */
const widest = (t: string): string => t.replace(/\{hero\}/g, 'W'.repeat(NAME_MAX)).replace(/\{dog\}/g, 'M'.repeat(NAME_MAX)).replace(/\{way\}/g, 'a long way north-west of here');

describe('interface font', () => {
  it('has a glyph for every character of the shipped text, in the case it was written in', () => {
    expect(ALL.texts.length).toBeGreaterThan(500);
    const missing = new Map<string, string>();
    for (const t of ALL.texts) for (const ch of t.replace(/\{(hero|dog)\}/g, '')) if (ch !== '\n' && !hasUiGlyph(ch) && !missing.has(ch)) missing.set(ch, t.slice(0, 60));
    expect([...missing.entries()]).toEqual([]);
    // Both cases, digits and the punctuation menus use.
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?\'"-:;/()+&%\u00d7\u2022\u2026') expect(hasUiGlyph(ch), ch).toBe(true);
  });

  it('is proportional, and heavier or larger text measures wider', () => {
    expect(measureText('')).toBe(0);
    expect(measureText('i')).toBeLessThan(measureText('m'));
    expect(measureText('Aa')).toBeLessThan(measureText('Aa', { bold: true }));
    expect(measureText('Aa', { size: 2 })).toBe(measureText('Aa') * 2);
    // The tiny face keeps its fixed 4 px advance.
    expect(measureText('ABC', { font: 'tiny' })).toBe(11);
    // About as much room as the old 3x5 capitals needed, with both cases.
    const sample = 'The lake has been restless since the lights came down.';
    expect(measureText(sample)).toBeLessThan(sample.length * 4);
  });

  it('wraps by measured width and splits a word that is wider than the line', () => {
    const lines = wrapUiText('A veryveryveryveryveryveryverylongword and some more words to wrap around', 40);
    expect(lines.length).toBeGreaterThan(3);
    for (const l of lines) expect(measureText(l), l).toBeLessThanOrEqual(40);
    expect(lines.join('').replace(/\s/g, '')).toBe('Averyveryveryveryveryveryverylongwordandsomemorewordstowraparound');
    expect(wrapUiText('one\ntwo', 100)).toEqual(['one', 'two']);
  });

  it('shows fixed interface strings in sentence case and leaves content names alone', () => {
    expect(nice('SAVE AND QUIT TO TITLE')).toBe('Save and quit to title');
    expect(nice('NOT ENOUGH CROWNS. TRY AGAIN.')).toBe('Not enough crowns. Try again.');
    expect(nice("Angler's Ring")).toBe("Angler's Ring");
    expect(nice('')).toBe('');
  });
});

describe('dialogue', () => {
  it('no authored line of dialogue overflows the box, with or without a portrait', () => {
    expect(ALL.says.length).toBeGreaterThan(400);
    let pagesTotal = 0;
    for (const s of ALL.says) {
      const named = s.speaker !== '';
      const max = dialogTextWidth(named);
      const pages = dialogPages(widest(s.text), named);
      pagesTotal += pages.length;
      for (const page of pages) {
        expect(page.length).toBeLessThanOrEqual(DIALOG_LINES);
        for (const l of page) expect(measureText(l), `"${l}" (${s.speaker})`).toBeLessThanOrEqual(max);
      }
      // Nothing is lost in wrapping.
      expect(pages.flat().join(' ').replace(/\s+/g, ' ').trim()).toBe(widest(s.text).replace(/\s+/g, ' ').trim());
      // The speaker's name plate fits above the box.
      if (named) expect(measureText(widest(s.speaker), { bold: true }) + 10, s.speaker).toBeLessThanOrEqual(VIEW_W - 16);
    }
    expect(pagesTotal).toBeGreaterThanOrEqual(ALL.says.length);
  });

  it('the box, the portrait and the text column stay on screen and do not overlap', () => {
    for (const named of [true, false]) {
      const L = dialogLayout(named, DIALOG_LINES, 0);
      expect(L.box.x).toBeGreaterThanOrEqual(THEME.margin);
      expect(L.box.x + L.box.w).toBeLessThanOrEqual(VIEW_W - THEME.margin);
      expect(L.box.y + L.box.h).toBeLessThanOrEqual(VIEW_H - THEME.margin);
      expect(L.textX + dialogTextWidth(named)).toBeLessThanOrEqual(L.box.x + L.box.w - 4);
      if (named) expect(L.portrait!.x + L.portrait!.size).toBeLessThanOrEqual(L.textX);
      else expect(L.portrait).toBeNull();
    }
  });

  it('every authored choice gets a row of its own, at least 14 px tall, that a tap picks', () => {
    expect(ALL.choices.length).toBeGreaterThan(5);
    for (const c of ALL.choices) {
      const lines = wrapUiText(widest(c.prompt), dialogTextWidth(false));
      for (const l of lines) expect(measureText(l), l).toBeLessThanOrEqual(dialogTextWidth(false));
      const L = dialogLayout(false, Math.min(2, lines.length), c.options.length);
      expect(L.options.length).toBe(c.options.length);
      expect(L.optionsBox!.y).toBeGreaterThanOrEqual(THEME.margin);
      L.options.forEach((r, i) => {
        expect(r.h).toBeGreaterThanOrEqual(14);
        expect(r.y + r.h).toBeLessThanOrEqual(L.box.y);
        if (i > 0) expect(r.y).toBe(L.options[i - 1]!.y + L.options[i - 1]!.h);
        expect(measureText(widest(c.options[i]!), { bold: true }), c.options[i]).toBeLessThanOrEqual(r.w - 12);
      });
    }
    // A tap on the second row chooses the second answer; a tap elsewhere chooses nothing.
    const s = sim(MAPS, 'overworld', 'start');
    s.g.run([['choice', 'Well?', [['First', 'a'], ['Second', 'b']]], ['label', 'a'], ['set', 'picked_a'], ['end'], ['label', 'b'], ['set', 'picked_b']]);
    s.step(2);
    expect(s.g.script.dialog?.options).toEqual(['First', 'Second']);
    const L = dialogLayout(false, 1, 2);
    s.g.ui.tap(s.g, 10, 10);
    expect(s.g.script.dialog?.options).toBeTruthy();
    s.g.ui.tap(s.g, L.options[1]!.x + 5, L.options[1]!.y + 5);
    s.step(2);
    expect(s.g.flags.has('picked_b')).toBe(true);
    expect(s.g.flags.has('picked_a')).toBe(false);
  });

  it('a tap anywhere advances plain dialogue; the typewriter rests after punctuation', () => {
    const s = sim(MAPS, 'overworld', 'start');
    s.g.say('Oswin', 'Wait. Listen, the lake is singing.');
    s.step(1);
    const d = s.g.script.dialog!;
    expect(d.pages[0]!.join(' ')).toBe('Wait. Listen, the lake is singing.');
    // Letters up to the first full stop arrive at full speed, then there is a pause.
    s.step(5);
    expect(Math.floor(d.shown)).toBe(5);
    s.step(5);
    expect(Math.floor(d.shown)).toBeLessThan(8);
    s.g.ui.tap(s.g, 80, 20);
    expect(d.shown).toBe(d.pages[0]!.reduce((n, l) => n + l.length, 0));
    s.g.ui.tap(s.g, 80, 20);
    s.step(2);
    expect(s.g.script.dialog).toBeNull();
  });

  it('a find is announced as an item card; other narration is not', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const text = s.g.grant('fragment')!;
    s.g.say('', text);
    s.step(1);
    expect(s.g.script.dialog?.item).toBe('fragment');
    s.skipText();
    s.g.say('', 'The wind turns.');
    s.step(1);
    expect(s.g.script.dialog?.item).toBeUndefined();
  });
});

describe('tap targets', () => {
  const blank: Draw = { time: 0.25, sprite: () => undefined, rect: () => undefined, text: () => undefined };
  /** Draw the screen and check every hot region; returns the row indices that have one. */
  const check = (g: Game, where: string): Set<number> => {
    g.ui.draw(g, blank);
    const rows = new Set<number>();
    for (const h of g.ui.hotRegions) {
      // Map cells are a grid for the cursor, not buttons.
      if (g.ui.screen === 'map' && h.i >= 0) continue;
      expect(h.h, `${where}: target ${h.i} is ${h.h} px tall`).toBeGreaterThanOrEqual(14);
      expect(h.w, `${where}: target ${h.i} is ${h.w} px wide`).toBeGreaterThanOrEqual(13);
      expect(h.x >= 0 && h.y >= 0 && h.x + h.w <= VIEW_W && h.y + h.h <= VIEW_H, `${where}: target ${h.i} leaves the screen`).toBe(true);
      if (h.i >= 0) rows.add(h.i);
    }
    return rows;
  };
  /** Walk the cursor over every row of a list screen: each one must be tappable when it is in view. */
  const everyRow = (s: ReturnType<typeof sim>, where: string): void => {
    const n = s.g.ui.rows.length;
    expect(n, where).toBeGreaterThan(0);
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      const rows = check(s.g, `${where} row ${i}`);
      expect(rows.has(s.g.ui.selected), `${where}: the selected row ${s.g.ui.selected} has no tap target`).toBe(true);
      for (const r of rows) seen.add(r);
      s.step(1, { x: 0, y: 1 });
      s.step(1);
    }
    expect(seen.size, `${where}: rows with a target`).toBe(n);
  };
  const open = (s: ReturnType<typeof sim>, screen: Parameters<Game['ui']['open']>[0], arg = ''): void => {
    s.g.ui.open(screen, arg);
    s.step(2);
  };

  it('every row of every list screen is a target at least 14 px tall', () => {
    const s = sim(MAPS, 'overworld', 'start');
    s.g.save.crowns = 500;
    s.g.save.items = { potion: 2, bait: 3, warm_pie: 1 };
    s.g.save.rings = ['angler', 'haste'];
    s.g.save.quests = { warm_pie: 'start' };
    for (const e of MAPS.get('overworld')!.entities) if (e.type === 'waystone') s.g.setFlag(`ws.${e.id}`);
    for (const [screen, arg] of [['pause', ''], ['items', 'pause'], ['quests', ''], ['settings', ''], ['debug', ''], ['debug', 'dungeons'], ['debug', 'bosses'], ['debug', 'places'], ['waystone', 'willowbrook'], ['gameover', ''], ['confirm', '']] as const) {
      open(s, screen, arg);
      expect(s.g.ui.screen).toBe(screen);
      everyRow(s, `${screen} ${arg}`);
    }
    for (const id of Object.keys(SHOPS)) {
      open(s, 'shop', id);
      everyRow(s, `shop ${id}`);
    }
  });

  it('the title menu, the pager and the other screens only have comfortable targets', () => {
    const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start', playtest: false });
    const input = new InputTracker();
    const step = (n = 1): void => {
      for (let i = 0; i < n; i++) {
        input.update({ move: { x: 0, y: 0 }, held: new Set() });
        g.update(SIM_DT, input);
      }
    };
    step(2);
    expect(g.ui.screen).toBe('title');
    expect(check(g, 'title').size).toBe(g.ui.rows.length);
    g.ui.open('name');
    step(2);
    expect(check(g, 'name').size).toBe(28);
    const s = sim(MAPS, 'overworld', 'start');
    for (const [screen, arg] of [['help', ''], ['wheel', ''], ['map', 'pause'], ['fishing', 'common']] as const) {
      open(s, screen, arg);
      check(s.g, screen);
      expect(s.g.ui.hotRegions.length, screen).toBeGreaterThan(0);
    }
    const d = sim(MAPS, 'd03_f1', 'entrance');
    open(d, 'map', 'pause');
    check(d.g, 'dungeon map');
  });

  it('a long list pages with its buttons, and the tabs switch screens', () => {
    const s = sim(MAPS, 'overworld', 'start');
    open(s, 'debug', 'places');
    const n = s.g.ui.rows.length;
    expect(n).toBeGreaterThan(8);
    s.g.ui.draw(s.g, blank);
    const pagers = s.g.ui.hotRegions.filter((h) => h.i === -3);
    expect(pagers.length).toBe(2);
    const down = pagers[1]!;
    s.g.ui.tap(s.g, down.x + 2, down.y + 2);
    expect(s.g.ui.selected).toBeGreaterThan(1);
    for (let i = 0; i < 40; i++) {
      s.g.ui.draw(s.g, blank);
      s.g.ui.tap(s.g, down.x + 2, down.y + 2);
    }
    expect(s.g.ui.selected).toBe(n - 1);
    s.g.ui.draw(s.g, blank);
    expect(s.g.ui.hotRegions.some((h) => h.i === n - 1)).toBe(true);
    // Tabs: six of them (Rings share the Items tab, Debug sits under Menu's), so each closed tab
    // is a thumb wide on a phone. The second one is Items, the third Quests.
    const tabsNow = (): typeof s.g.ui.hotRegions => s.g.ui.hotRegions.filter((h) => h.i === -2);
    let tabs = tabsNow();
    expect(tabs.length).toBe(6);
    for (const t of tabs) expect(t.w).toBeGreaterThanOrEqual(19);
    s.g.ui.tap(s.g, tabs[2]!.x + 2, tabs[2]!.y + 2);
    expect(s.g.ui.screen).toBe('quests');
    s.g.ui.draw(s.g, blank);
    tabs = tabsNow();
    s.g.ui.tap(s.g, tabs[1]!.x + 2, tabs[1]!.y + 2);
    expect(s.g.ui.screen).toBe('items');
    // From Debug, the tab it borrows leads back to the menu.
    open(s, 'debug', '');
    s.g.ui.draw(s.g, blank);
    tabs = tabsNow();
    s.g.ui.tap(s.g, tabs[0]!.x + 2, tabs[0]!.y + 2);
    expect(s.g.ui.screen).toBe('pause');
    open(s, 'items', 'pause');
    s.g.ui.draw(s.g, blank);
    s.press('dodge');
    expect(s.g.ui.screen).toBe('pause');
  });

  it('settings: - and + are targets of their own and change the value by one', () => {
    const s = sim(MAPS, 'overworld', 'start');
    open(s, 'settings');
    s.g.ui.draw(s.g, blank);
    const music = s.g.save.settings.music;
    const ends = s.g.ui.hotRegions.filter((h) => h.i === 0);
    // [-] and [+] come before the row itself.
    expect(ends.length).toBe(3);
    s.g.ui.tap(s.g, ends[0]!.x + 3, ends[0]!.y + 3);
    expect(s.g.save.settings.music).toBe(music - 1);
    s.g.ui.draw(s.g, blank);
    s.g.ui.tap(s.g, ends[1]!.x + 3, ends[1]!.y + 3);
    s.g.ui.draw(s.g, blank);
    s.g.ui.tap(s.g, ends[1]!.x + 3, ends[1]!.y + 3);
    expect(s.g.save.settings.music).toBe(music + 1);
  });
});
