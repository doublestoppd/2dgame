// Fixes from the second playtest round (phone, menus, saves, editor).

import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../src/core/config';
import { createEmptyMap, setTile, type MapEntity } from '../src/core/mapFormat';
import { entitySpriteId } from '../src/editor/ops';
import { SHOPS } from '../src/game/data';
import { NO_SPELLS } from '../src/game/game';
import { loadSave, MAX_COUNT, MAX_CROWNS, MAX_FRAGMENTS, maxHp, NAME_MAX, normalizeSettings } from '../src/game/save';
import { SKIP_ASK_TIME } from '../src/game/script';
import type { Draw } from '../src/game/types';
import { HELP_PAGES, type Host } from '../src/game/ui';
import { skipPromptText } from '../src/platform/hud';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const world = (): Sim => sim(MAPS, 'overworld', 'start');
const labels = (s: Sim): string[] => s.g.ui.rows.map((r) => r.label);
/** A Draw that records every piece of text. */
function recorder(): { d: Draw; texts: string[] } {
  const texts: string[] = [];
  return { texts, d: { time: 0.25, sprite: () => undefined, rect: () => undefined, text: (t: string) => void texts.push(t) } };
}
const drawn = (s: Sim): string => {
  const r = recorder();
  s.g.ui.draw(s.g, r.d);
  return r.texts.join(' | ');
};
function pick(s: Sim, label: string): void {
  const i = labels(s).indexOf(label);
  if (i < 0) throw new Error(`no row "${label}" in ${labels(s).join(', ')}`);
  for (let n = 0; n < 60 && s.g.ui.selected !== i; n++) {
    s.step(1, { x: 0, y: 1 });
    s.step(1);
  }
  s.press('interact');
}

describe('skipping a scene', () => {
  const scene = (): Sim => {
    const s = sim(openMap());
    s.g.script.start(s.g, [['say', '', 'One.'], ['say', '', 'Two.'], ['set', 'scene_done'], ['wait', 2], ['set', 'after_wait']]);
    s.step(2);
    return s;
  };

  it('one Pause never skips: it asks, and the prompt goes away again', () => {
    const s = scene();
    s.press('pause');
    expect(s.g.script.active).toBe(true);
    expect(s.g.script.dialog).not.toBeNull();
    expect(s.g.script.skipAsk).toBeGreaterThan(0);
    expect(s.g.flag('scene_done')).toBe(false);
    // The pause menu does not open either: the game stays in the scene.
    expect(s.g.ui.screen).toBe('none');
    // Left alone, the prompt lapses and the next Pause only asks again.
    s.step(Math.ceil(SKIP_ASK_TIME / SIM_DT) + 2);
    expect(s.g.script.skipAsk).toBe(0);
    s.press('pause');
    expect(s.g.script.active).toBe(true);
    expect(s.g.flag('scene_done')).toBe(false);
  });

  it('a second Pause while the prompt is up skips to the end, applying every change', () => {
    const s = scene();
    s.press('pause');
    s.press('pause');
    s.step(3);
    expect(s.g.script.active).toBe(false);
    expect(s.g.flag('scene_done')).toBe(true);
    expect(s.g.flag('after_wait')).toBe(true);
    expect(s.g.script.skipAsk).toBe(0);
  });

  it('reading on keeps the scene; the same two presses work during a wait', () => {
    const s = scene();
    s.press('pause');
    s.press('interact');
    s.press('interact');
    s.press('interact');
    s.press('interact');
    s.step(2);
    // Now in the 2 s wait, well inside the prompt time of the first press: start counting afresh.
    expect(s.g.flag('scene_done')).toBe(true);
    expect(s.g.flag('after_wait')).toBe(false);
    s.step(Math.ceil(SKIP_ASK_TIME / SIM_DT));
    expect(s.g.script.active).toBe(false);
  });

  it('the prompt names the control in use', () => {
    expect(skipPromptText('keys')).toMatch(/Esc again/);
    expect(skipPromptText('pad')).toMatch(/Start again/);
    expect(skipPromptText('touch')).toMatch(/SKIP again/);
  });
});

describe('loading an edited save', () => {
  const raw = (over: Record<string, unknown>): unknown => ({ ...JSON.parse(JSON.stringify(world().g.snapshot())), ...over });

  it('holds hearts, crowns, counts and names to what the game can show', () => {
    const s = loadSave(raw({ fragments: 4000, crowns: 1e15, hp: 99999, items: { potion: -3, tonic_gold: 1.5, bait: 5, big: 1e9, zero: 0 }, keys: { d01: -1, d02: 2.9 }, hero: '<b>ABCDEFGHIJKLMNOPQRSTUVWXYZ</b>'.repeat(2), dog: '', playtime: -5 }))!;
    expect(s).not.toBeNull();
    expect(s.fragments).toBe(MAX_FRAGMENTS);
    expect(maxHp(s)).toBe(40);
    expect(s.hp).toBe(40);
    expect(s.crowns).toBe(MAX_CROWNS);
    expect(s.items).toEqual({ tonic_gold: 1, bait: 5, big: MAX_COUNT, zero: 0 });
    expect(s.keys).toEqual({ d02: 2 });
    expect(s.hero.length).toBeLessThanOrEqual(NAME_MAX);
    expect(s.hero).not.toMatch(/[<>/]/);
    expect(s.dog).toBe('Dog');
    expect(s.playtime).toBe(0);
  });

  it('leaves an honest save exactly as it was', () => {
    const g = world().g;
    g.save.crowns = 321;
    g.save.fragments = 9;
    g.save.items = { potion: 2, bait: 3 };
    const snap = g.snapshot();
    expect(loadSave(JSON.stringify(snap))).toEqual(snap);
  });

  it('settings stored on their own are normalised the same way', () => {
    expect(normalizeSettings({ music: 2, sfx: 99, reduceFlash: true })).toEqual({ music: 2, sfx: 10, reduceFlash: true });
    expect(normalizeSettings('nonsense')).toEqual({ music: 6, sfx: 8, reduceFlash: false });
    expect(normalizeSettings(null)).toEqual({ music: 6, sfx: 8, reduceFlash: false });
  });
});

describe('menus', () => {
  it('a settings change is handed to the host at once, also from the title screen', () => {
    const s = world();
    const seen: unknown[] = [];
    s.g.ui.host = { hasSave: () => false, loadSave: () => null, exportSave: () => undefined, importSave: () => undefined, openEditor: () => undefined, saveSettings: (x) => void seen.push({ ...x }) } satisfies Host;
    s.g.ui.open('settings', 'title');
    s.step(2);
    const i = s.g.ui.rows.findIndex((r) => /FLASH/.test(r.label));
    expect(i).toBeGreaterThanOrEqual(0);
    pick(s, s.g.ui.rows[i]!.label);
    expect(s.g.save.settings.reduceFlash).toBe(true);
    expect(seen.at(-1)).toMatchObject({ reduceFlash: true });
  });

  it('the pause menu returns to the row it was left on, and starts at the top from play', () => {
    const s = world();
    s.press('pause');
    s.step(1);
    const at = labels(s).indexOf('DEBUG');
    pick(s, 'DEBUG');
    expect(s.g.ui.screen).toBe('debug');
    pick(s, 'GO TO BOSS');
    s.press('dodge');
    expect(s.g.ui.screen).toBe('debug');
    expect(labels(s)[s.g.ui.selected]).toBe('GO TO BOSS');
    s.press('dodge');
    expect(s.g.ui.screen).toBe('pause');
    expect(s.g.ui.selected).toBe(at);
    s.press('dodge');
    expect(s.g.ui.screen).toBe('none');
    s.press('pause');
    s.step(1);
    expect(s.g.ui.selected).toBe(0);
  });

  it('an editor playtest offers Restart playtest instead of the title screen', () => {
    const s = world();
    let restarted = 0;
    s.g.ui.host = { hasSave: () => false, loadSave: () => null, exportSave: () => undefined, importSave: () => undefined, openEditor: () => undefined, restartPlaytest: () => void restarted++ } satisfies Host;
    s.press('pause');
    s.step(1);
    expect(labels(s)).not.toContain('SAVE AND QUIT TO TITLE');
    pick(s, 'RESTART PLAYTEST');
    expect(restarted).toBe(1);
  });

  it('the controls help opens on the page of the device in use', () => {
    const s = world();
    s.g.ui.open('help');
    s.step(2);
    expect(drawn(s)).toContain(HELP_PAGES[0]!.rows[0]![1]);
    s.press('dodge');
    s.g.ui.touch = true;
    s.g.ui.open('help');
    s.step(2);
    const touch = HELP_PAGES.find((p) => p.title === 'TOUCH')!;
    expect(drawn(s)).toContain(touch.rows[0]![1]);
    expect(drawn(s)).not.toContain(HELP_PAGES[0]!.rows[0]![1]);
  });

  it('prompts name touch buttons while the deck is shown', () => {
    const s = world();
    s.g.save.progress.spells.push('flame');
    s.g.save.spell = 'flame';
    s.g.ui.open('wheel');
    s.step(2);
    expect(drawn(s)).toContain('E: ready it');
    s.g.ui.touch = true;
    expect(drawn(s)).not.toContain('E: ready it');
    expect(drawn(s)).toContain('press OK');
  });

  it('the wheel button says why nothing opens before the first spell', () => {
    const s = world();
    expect(s.g.save.progress.spells).toEqual([]);
    s.press('wheel');
    s.press('wheel');
    expect(s.g.ui.screen).toBe('none');
    expect(s.g.script.toasts).toEqual([NO_SPELLS]);
  });

  it('the world map legend explains every marker colour', () => {
    const s = world();
    s.g.ui.open('map');
    s.step(2);
    const text = drawn(s);
    for (const name of ['You', 'Stone', 'Place', 'Open', 'Closed', 'Pin']) expect(text, name).toContain(name);
  });

  it('in a shop a tap chooses a ware and a second tap on it buys', () => {
    const id = Object.keys(SHOPS).find((k) => SHOPS[k]!.stock.filter((x) => !x.once && x.item.startsWith('item:')).length >= 1 && SHOPS[k]!.stock.length >= 2)!;
    const shop = SHOPS[id]!;
    const want = shop.stock.findIndex((x, i) => i > 0 && !x.once && x.item.startsWith('item:'));
    expect(want).toBeGreaterThan(0);
    const s = world();
    s.g.save.crowns = 999;
    s.g.ui.open('shop', id);
    s.step(2);
    const r = recorder();
    s.g.ui.draw(s.g, r.d);
    const h = s.g.ui.hotRegions.find((x) => x.i === want)!;
    const tap = (): void => {
      s.g.ui.tap(s.g, h.x + h.w / 2, h.y + h.h / 2);
      s.g.ui.draw(s.g, r.d);
    };
    tap();
    expect(s.g.ui.selected).toBe(want);
    expect(s.g.save.crowns).toBe(999);
    tap();
    expect(s.g.save.crowns).toBe(999 - shop.stock[want]!.price);
    tap();
    expect(s.g.save.crowns).toBe(999 - 2 * shop.stock[want]!.price);
    // Leave is not a ware: one tap leaves.
    const leave = s.g.ui.hotRegions.find((x) => x.i === shop.stock.length)!;
    s.g.ui.tap(s.g, leave.x + leave.w / 2, leave.y + leave.h / 2);
    expect(s.g.ui.screen).toBe('none');
  });
});

describe('editor', () => {
  it('shows a sign on bare floor with the post the game gives it', () => {
    const m = createEmptyMap('t', '', 8, 8, 't');
    const sign: MapEntity = { id: 'sign_1', type: 'sign', x: 3, y: 3, w: 1, h: 1, props: { text: 'Hello.' } };
    expect(entitySpriteId(sign, m)).toBe('sign_post');
    expect(entitySpriteId({ ...sign, props: { hidden: true } }, m)).toBeNull();
    setTile(m, 'objects', 3, 3, 'statue');
    expect(entitySpriteId(sign, m)).toBeNull();
    // And the game agrees.
    const g = openMap();
    g.entities.push({ ...sign, x: 9, y: 8 });
    expect(sim(g).g.actors.find((a) => a.type === 'sign')!.sprite).toBe('sign_post');
  });
});
