// Menu logic, headless: every screen is driven through the same input the
// player uses (direction steps, Interact, Dodge, taps) and drawn into a
// recording surface so layout mistakes (text off the 160x144 screen) fail.
// Text is measured with the face it is drawn in (hi-res interface face or the
// tiny 3x5 one), honouring alignment, weight and size.

import { describe, expect, it } from 'vitest';
import { SIM_DT, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { ACTIONS, InputTracker, type Action } from '../src/core/input';
import type { GameMap } from '../src/core/mapFormat';
import { HINTS, ITEMS, QUESTS, RINGS, SHOPS, SPELL_ORDER } from '../src/game/data';
import { Game } from '../src/game/game';
import { FOG_H, FOG_W, loadSave } from '../src/game/save';
import type { Draw } from '../src/game/types';
import { DEFAULT_NAMES, HELP_PAGES, NAME_MAX, type Host } from '../src/game/ui';
import { DEFAULT_PAD_BINDINGS } from '../src/platform/gamepad';
import { DEFAULT_KEY_BINDINGS } from '../src/platform/keyboard';
import { measureText, type TextOpts } from '../src/platform/pixelFont';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();

/** A drawn piece of text: upper-cased words, and the box it covers (x is the LEFT edge whatever the alignment). */
interface Text { t: string; x: number; y: number; w: number; h: number }
/** Draw the current screen and return every piece of text with its position. */
function drawn(g: Game): Text[] {
  const out: Text[] = [];
  const text = (t: string, x: number, y: number, _c: string, o?: TextOpts): void => {
    const w = measureText(t, o);
    const left = o?.align === 'center' ? x - w / 2 : o?.align === 'right' ? x - w : x;
    // Capitals are 4 game px tall in the interface face (5 in the tiny one), descenders 1 more.
    out.push({ t: t.toUpperCase(), x: left, y, w, h: o?.font === 'tiny' ? 5 : 5 * (o?.size ?? 1) });
  };
  const d: Draw = { time: 0.25, sprite: () => undefined, rect: () => undefined, text };
  g.ui.draw(g, d);
  return out;
}
/** Fail when any text leaves the screen or two texts overlap. */
function expectTidy(g: Game, where: string, scrolling = false): Text[] {
  const texts = drawn(g).filter((t) => t.t.trim() !== '');
  for (const t of texts) {
    const ok = t.x >= 0 && t.x + t.w <= VIEW_W && (scrolling || (t.y >= 0 && t.y + t.h <= VIEW_H));
    expect(ok, `${where}: "${t.t}" at ${t.x},${t.y} leaves the screen`).toBe(true);
  }
  for (const a of texts) {
    for (const b of texts) {
      if (a === b || a.x > b.x) continue;
      const apart = a.x + a.w <= b.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
      expect(apart || (a.x === b.x && a.y === b.y && a.t === b.t), `${where}: "${a.t}" overlaps "${b.t}"`).toBe(true);
    }
  }
  return texts;
}
/** Tap targets of the screen as last drawn. */
const hotOf = (g: Game): readonly { x: number; y: number; w: number; h: number; i: number }[] => {
  drawn(g);
  return g.ui.hotRegions;
};
const labels = (g: Game): string[] => g.ui.rows.map((r) => r.label);
const row = (g: Game, label: string): { label: string; right?: string; dim?: boolean; info?: string } => {
  const r = g.ui.rows.find((x) => x.label === label);
  if (!r) throw new Error(`no row "${label}" in ${labels(g).join(', ')}`);
  return r;
};
/** Move the cursor to a row with up/down steps, then press Interact. */
function pick(s: Sim, label: string): void {
  const i = labels(s.g).indexOf(label);
  if (i < 0) throw new Error(`no row "${label}" in ${labels(s.g).join(', ')}`);
  for (let n = 0; n < 60 && s.g.ui.selected !== i; n++) {
    s.step(1, { x: 0, y: 1 });
    s.step(1);
  }
  s.press('interact');
}
function open(s: Sim, screen: Parameters<Game['ui']['open']>[0], arg = ''): void {
  s.g.ui.open(screen, arg);
  s.step(2);
}
const world = (): Sim => sim(MAPS, 'overworld', 'start');

/** A game sitting on the title screen, with a fake platform host. */
function atTitle(stored: unknown = null): { g: Game; host: Host & { saved: unknown; importResult: 'ok' | 'bad' | 'cancel' }; step(n?: number, move?: { x: number; y: number }, held?: Action[]): void; press(a: Action): void; pick(label: string): void } {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start', playtest: false });
  const input = new InputTracker();
  const host = {
    saved: stored,
    importResult: 'bad' as 'ok' | 'bad' | 'cancel',
    hasSave: () => host.saved !== null,
    loadSave: () => host.saved,
    exportSave: () => undefined,
    importSave: () => Promise.resolve(host.importResult),
    openEditor: () => undefined,
    saveNow: () => void (host.saved = g.snapshot()),
  };
  g.ui.host = host;
  const t = {
    g,
    host,
    step(n = 1, move = { x: 0, y: 0 }, held: Action[] = []) {
      for (let i = 0; i < n; i++) {
        input.update({ move, held: new Set(held) });
        g.update(SIM_DT, input);
      }
    },
    press(a: Action) {
      t.step(1, { x: 0, y: 0 }, [a]);
      t.step(1);
    },
    pick(label: string) {
      const i = labels(g).indexOf(label);
      if (i < 0) throw new Error(`no row "${label}" in ${labels(g).join(', ')}`);
      for (let n = 0; n < 60 && g.ui.selected !== i; n++) {
        t.step(1, { x: 0, y: 1 });
        t.step(1);
      }
      t.press('interact');
    },
  };
  t.step(2);
  return t;
}

describe('items and rings', () => {
  it('wears at most two rings and takes them off again', () => {
    const s = world();
    s.g.save.rings = ['netmender', 'angler', 'haste'].filter((r) => RINGS[r]);
    const ids = Object.keys(RINGS).slice(0, 3);
    s.g.save.rings = ids;
    s.press('inventory');
    expect(s.g.ui.screen).toBe('items');
    pick(s, RINGS[ids[0]!]!.name);
    pick(s, RINGS[ids[1]!]!.name);
    expect(s.g.save.equipped).toEqual([ids[0], ids[1]]);
    expect(row(s.g, RINGS[ids[0]!]!.name).right).toBe('WORN');
    pick(s, RINGS[ids[2]!]!.name);
    expect(s.g.save.equipped).toEqual([ids[0], ids[1]]);
    expect(s.g.ui.notice).toMatch(/TWO RINGS/);
    expect(s.g.sfx).toContain('deny');
    pick(s, RINGS[ids[0]!]!.name);
    expect(s.g.save.equipped).toEqual([ids[1]]);
    pick(s, RINGS[ids[2]!]!.name);
    expect(s.g.save.equipped).toEqual([ids[1], ids[2]]);
    expect(s.g.saveDirty).toBe(true);
    expectTidy(s.g, 'items');
  });

  it('a tonic heals and is used up; none is wasted at full hearts', () => {
    const s = world();
    s.g.save.items = { potion: 2, warm_pie: 1 };
    s.g.save.hp = 1;
    s.press('inventory');
    pick(s, ITEMS.potion!.name);
    expect(s.g.save.hp).toBe(6);
    expect(s.g.save.items.potion).toBe(1);
    expect(row(s.g, ITEMS.potion!.name).right).toBe('X1');
    pick(s, ITEMS.potion!.name);
    expect(s.g.save.items.potion).toBe(1);
    expect(s.g.ui.notice).toMatch(/FULL/);
    s.g.save.hp = 5;
    pick(s, ITEMS.potion!.name);
    expect(s.g.save.hp).toBe(6);
    expect(labels(s.g)).not.toContain(ITEMS.potion!.name);
    // Quest items are listed but cannot be consumed.
    pick(s, ITEMS.warm_pie!.name);
    expect(s.g.save.items.warm_pie).toBe(1);
  });

  it('opened with its own button it closes straight back to play; from the pause menu it returns there', () => {
    const s = world();
    s.press('inventory');
    s.press('dodge');
    expect(s.g.mode).toBe('play');
    s.press('pause');
    pick(s, 'ITEMS AND RINGS');
    expect(s.g.ui.screen).toBe('items');
    pick(s, 'BACK');
    expect(s.g.ui.screen).toBe('pause');
    pick(s, 'WORLD MAP');
    s.press('dodge');
    expect(s.g.ui.screen).toBe('pause');
    s.press('pause');
    s.step(2);
    s.press('map');
    expect(s.g.ui.screen).toBe('map');
    s.press('map');
    expect(s.g.mode).toBe('play');
  });
});

describe('shops', () => {
  it('sells stock for crowns, once-only goods a single time, and nothing on credit', () => {
    const id = Object.keys(SHOPS).find((k) => SHOPS[k]!.stock.some((x) => x.once) && SHOPS[k]!.stock.some((x) => !x.once))!;
    const shop = SHOPS[id]!;
    const once = shop.stock.findIndex((x) => x.once);
    const many = shop.stock.findIndex((x) => !x.once && x.item.startsWith('item:'));
    const s = world();
    s.g.save.crowns = shop.stock[once]!.price + shop.stock[many]!.price * 2 + 3;
    open(s, 'shop', id);
    expect(labels(s.g).length).toBe(shop.stock.length + 1);
    const names = labels(s.g);
    pick(s, names[once]!);
    expect(s.g.flags.has(`bought.${id}.${once}`)).toBe(true);
    expect(s.g.ui.rows[once]!.right).toBe('SOLD');
    const left = s.g.save.crowns;
    pick(s, names[once]!);
    expect(s.g.save.crowns).toBe(left);
    const item = shop.stock[many]!.item.split(':')[1]!;
    pick(s, names[many]!);
    pick(s, names[many]!);
    expect(s.g.save.items[item]).toBe(2);
    expect(s.g.save.crowns).toBe(3);
    pick(s, names[many]!);
    expect(s.g.save.items[item]).toBe(2);
    expect(s.g.ui.notice).toMatch(/DON'T HAVE ENOUGH CROWNS/);
    // The once-only purchase survives a save and reload.
    const again = loadSave(JSON.stringify(s.g.snapshot()))!;
    expect(again.flags).toContain(`bought.${id}.${once}`);
    pick(s, 'LEAVE');
    expect(s.g.mode).toBe('play');
  });

  it('every shop fits the screen', () => {
    const s = world();
    s.g.save.crowns = 9999;
    for (const id of Object.keys(SHOPS)) {
      open(s, 'shop', id);
      for (let i = 0; i < s.g.ui.rows.length; i++) {
        expectTidy(s.g, `shop ${id} row ${i}`);
        s.step(1, { x: 0, y: 1 });
        s.step(1);
      }
      s.press('dodge');
    }
  });
});

describe('spell wheel', () => {
  const known = ['flame', 'gale', 'echo'];
  const wheel = (): Sim => {
    const s = world();
    s.g.save.progress.spells = [...known];
    s.g.save.spell = 'gale';
    s.press('wheel');
    expect(s.g.ui.screen).toBe('wheel');
    return s;
  };

  it('opens on the readied spell and picks by direction', () => {
    const s = wheel();
    expect(s.g.ui.selected).toBe(SPELL_ORDER.indexOf('gale'));
    // Slot 0 is straight up, then clockwise in eighths.
    const i = SPELL_ORDER.indexOf('echo');
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    s.step(2, { x: Math.cos(ang), y: Math.sin(ang) });
    expect(s.g.ui.selected).toBe(i);
    s.step(1, { x: Math.cos(ang), y: Math.sin(ang) }, ['interact']);
    s.step(2);
    expect(s.g.save.spell).toBe('echo');
    expect(s.g.mode).toBe('play');
  });

  it('never rests the cursor on a spell that is not learned yet', () => {
    const s = wheel();
    const i = SPELL_ORDER.indexOf('frost');
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
    s.step(2, { x: Math.cos(ang), y: Math.sin(ang) });
    // Pointing at a locked slot snaps to the nearest learned spell instead.
    expect(s.g.ui.selected).not.toBe(i);
    expect(s.g.save.progress.spells).toContain(SPELL_ORDER[s.g.ui.selected]);
    const at = SPELL_ORDER[s.g.ui.selected]!;
    s.step(1, { x: Math.cos(ang), y: Math.sin(ang) }, ['interact']);
    s.step(2);
    expect(s.g.save.spell).toBe(at);
    expect(s.g.save.spell).not.toBe('frost');
    expect(s.g.mode).toBe('play');
  });

  it('quick-cycles through known spells with the wheel button', () => {
    const s = wheel();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      s.press('wheel');
      seen.push(s.g.save.spell);
    }
    expect(seen).toEqual(['echo', 'flame', 'gale', 'echo']);
    s.press('dodge');
    expect(s.g.mode).toBe('play');
    expect(s.g.save.spell).toBe('echo');
  });

  it('a tap picks a slot and every slot fits the screen', () => {
    const s = wheel();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      s.step(2, { x: Math.cos(ang), y: Math.sin(ang) });
      expectTidy(s.g, `wheel slot ${i}`);
    }
    s.step(2);
    drawn(s.g);
    const a = (SPELL_ORDER.indexOf('flame') / 8) * Math.PI * 2 - Math.PI / 2;
    s.g.ui.tap(s.g, VIEW_W / 2 + Math.cos(a) * 44, 62 + Math.sin(a) * 44);
    expect(s.g.save.spell).toBe('flame');
    expect(s.g.ui.screen).toBe('none');
  });
});

describe('waystones', () => {
  it('lists exactly the waystones that were touched, marks the current one, and travels', () => {
    const s = world();
    const stones = MAPS.get('overworld')!.entities.filter((e) => e.type === 'waystone');
    expect(stones.length).toBeGreaterThanOrEqual(8);
    const [a, b, c] = stones;
    s.g.setFlag(`ws.${a!.id}`);
    s.g.setFlag(`ws.${c!.id}`);
    open(s, 'waystone', a!.id);
    expect(labels(s.g)).toEqual([String(a!.props.name), String(c!.props.name), 'STAY']);
    expect(labels(s.g)).not.toContain(String(b!.props.name));
    expect(row(s.g, String(a!.props.name)).right).toBe('HERE');
    // Choosing the stone you stand at does nothing.
    pick(s, String(a!.props.name));
    expect(s.g.ui.screen).toBe('waystone');
    pick(s, String(c!.props.name));
    s.step(60);
    expect(s.g.mode).toBe('play');
    expect(Math.abs(s.g.p.x / TILE - c!.x)).toBeLessThan(4);
    expect(Math.abs(s.g.p.y / TILE - c!.y)).toBeLessThan(4);
    expect(s.g.save.spawn).toBe(`at_${c!.id}`);
  });

  it('the full list scrolls and fits the screen', () => {
    const s = world();
    for (const e of MAPS.get('overworld')!.entities) if (e.type === 'waystone') s.g.setFlag(`ws.${e.id}`);
    open(s, 'waystone', 'willowbrook');
    const n = s.g.ui.rows.length;
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      for (const t of expectTidy(s.g, `waystones ${i}`)) seen.add(t.t);
      s.step(1, { x: 0, y: 1 });
      s.step(1);
    }
    for (const l of labels(s.g)) expect(seen.has(l.toUpperCase()), l).toBe(true);
    s.press('dodge');
    expect(s.g.mode).toBe('play');
  });
});

describe('settings', () => {
  it('changes are stored in the save and survive a reload', () => {
    const s = world();
    s.g.saveDirty = false;
    s.press('pause');
    pick(s, 'SETTINGS');
    expect(row(s.g, 'MUSIC VOLUME').right).toBe('- 6 +');
    s.step(1, { x: -1, y: 0 });
    s.step(1);
    expect(s.g.save.settings.music).toBe(5);
    expect(s.g.saveDirty).toBe(true);
    pick(s, 'SOUND VOLUME');
    expect(s.g.save.settings.sfx).toBe(10);
    s.press('interact');
    expect(s.g.save.settings.sfx).toBe(0);
    s.step(1, { x: -1, y: 0 });
    s.step(1);
    expect(s.g.save.settings.sfx).toBe(0);
    for (let i = 0; i < 12; i++) {
      s.step(1, { x: 1, y: 0 });
      s.step(1);
    }
    expect(s.g.save.settings.sfx).toBe(10);
    pick(s, 'REDUCE FLASHES');
    expect(row(s.g, 'REDUCE FLASHES').right).toBe('ON');
    expectTidy(s.g, 'settings');
    const back = loadSave(JSON.stringify(s.g.snapshot()))!;
    expect(back.settings).toEqual({ music: 5, sfx: 10, reduceFlash: true });
    const other = sim(MAPS, 'overworld', 'start');
    expect(other.g.loadGame(back)).toBe(true);
    expect(other.g.save.settings).toEqual({ music: 5, sfx: 10, reduceFlash: true });
  });

  it('settings chosen on the title screen carry into a new game and into Continue', () => {
    const t = atTitle();
    t.pick('SETTINGS');
    expect(t.g.mode).toBe('title');
    t.press('interact');
    t.pick('REDUCE FLASHES');
    t.press('dodge');
    expect(t.g.ui.screen).toBe('title');
    t.pick('NEW GAME');
    expect(t.g.ui.screen).toBe('name');
    t.g.ui.typeChar(t.g, 'OK');
    t.g.ui.typeChar(t.g, 'OK');
    expect(t.g.mode).toBe('play');
    expect(t.g.save.settings).toEqual({ music: 8, sfx: 8, reduceFlash: true });

    const stored = t.g.snapshot();
    const u = atTitle(stored);
    u.g.save.settings = { music: 2, sfx: 3, reduceFlash: false };
    u.pick('CONTINUE');
    expect(u.g.mode).toBe('play');
    expect(u.g.save.hero).toBe(DEFAULT_NAMES[0]);
    expect(u.g.save.settings).toEqual({ music: 2, sfx: 3, reduceFlash: false });
  });
});

describe('title screen', () => {
  it('offers Continue only when there is a save, and asks before replacing one', () => {
    const t = atTitle();
    expect(labels(t.g)).toEqual(['NEW GAME', 'IMPORT SAVE FILE', 'SETTINGS', 'CONTROLS', 'MAP EDITOR']);
    expectTidy(t.g, 'title');
    const s = world();
    const u = atTitle(s.g.snapshot());
    expect(labels(u.g)[0]).toBe('CONTINUE');
    expectTidy(u.g, 'title with save');
    u.pick('NEW GAME');
    expect(u.g.ui.screen).toBe('confirm');
    expect(u.g.ui.selected).toBe(0);
    expectTidy(u.g, 'confirm');
    u.press('interact');
    expect(u.g.ui.screen).toBe('title');
    u.pick('NEW GAME');
    u.pick('YES, START OVER');
    expect(u.g.ui.screen).toBe('name');
  });

  it('a file that is not a save gives a readable message and changes nothing', async () => {
    const s = world();
    const stored = s.g.snapshot();
    const t = atTitle(stored);
    // With a save present, importing asks first (the file would replace it); "no" is the default.
    t.pick('IMPORT SAVE FILE');
    expect(t.g.ui.screen).toBe('confirm');
    expect(t.g.ui.selected).toBe(0);
    expect(t.g.ui.rows[0]!.info).toMatch(/replace your saved game/);
    expectTidy(t.g, 'confirm import');
    t.press('interact');
    expect(t.g.ui.screen).toBe('title');
    t.pick('IMPORT SAVE FILE');
    t.pick('YES, CHOOSE A FILE');
    await Promise.resolve();
    await Promise.resolve();
    t.step(1);
    expect(t.g.ui.notice).toMatch(/NOT A SAVE/);
    expect(t.g.ui.screen).toBe('title');
    expect(t.host.saved).toBe(stored);
    expectTidy(t.g, 'title with message');
    // Cancelling the picker says nothing.
    const u = atTitle();
    u.host.importResult = 'cancel';
    u.pick('IMPORT SAVE FILE');
    await Promise.resolve();
    await Promise.resolve();
    expect(u.g.ui.notice).toBe('');
  });

  it('Save and Quit writes the save before the title screen takes over', () => {
    const t = atTitle();
    t.pick('NEW GAME');
    t.g.ui.typeChar(t.g, 'OK');
    t.g.ui.typeChar(t.g, 'OK');
    // Skip the intro the way a player does: Pause during the cutscene.
    for (let i = 0; i < 400 && (t.g.script.active || t.g.fade); i++) {
      t.press('pause');
      t.step(4);
    }
    t.step(30);
    expect(t.g.script.active).toBe(false);
    t.g.save.crowns = 41;
    t.press('pause');
    expect(t.g.ui.screen).toBe('pause');
    t.pick('SAVE AND QUIT TO TITLE');
    expect(t.g.ui.screen).toBe('title');
    expect((t.host.saved as { crowns: number }).crowns).toBe(41);
    expect(labels(t.g)[0]).toBe('CONTINUE');
  });
});

describe('naming', () => {
  it('typed letters, the length limit, delete and the defaults', () => {
    const t = atTitle();
    t.pick('NEW GAME');
    expect(t.g.ui.wantsText).toBe(true);
    for (const c of 'abcdefghijkl') t.g.ui.typeChar(t.g, c);
    expect(t.g.ui.typedNames[0]).toBe('ABCDEFGH');
    expect(NAME_MAX).toBe(8);
    expectTidy(t.g, 'name full');
    t.g.ui.typeChar(t.g, 'DEL');
    t.g.ui.typeChar(t.g, '7');
    t.g.ui.typeChar(t.g, ' ');
    expect(t.g.ui.typedNames[0]).toBe('ABCDEFG');
    // After typing, Interact (Enter) confirms the name.
    t.press('interact');
    expect(t.g.ui.typedNames).toEqual(['ABCDEFG', '']);
    expectTidy(t.g, 'name dog');
    // Dodge on an empty dog name steps back to the hero.
    t.press('dodge');
    t.press('dodge');
    expect(t.g.ui.typedNames[0]).toBe('ABCDEF');
    t.g.ui.typeChar(t.g, 'OK');
    t.g.ui.typeChar(t.g, 'OK');
    expect(t.g.mode).toBe('play');
    expect([t.g.save.hero, t.g.save.dog]).toEqual(['ABCDEF', DEFAULT_NAMES[1]]);
  });

  it('the letter grid works with directions alone and with taps', () => {
    const t = atTitle();
    t.pick('NEW GAME');
    const go = (x: number, y: number): void => {
      t.step(1, { x, y });
      t.step(1);
    };
    go(1, 0);
    t.press('interact'); // B
    go(0, 1);
    go(0, 1);
    go(-1, 0);
    go(-1, 0);
    t.press('interact'); // T -> S -> wraps left in the short row to Z
    go(0, 1);
    expect(t.g.ui.typedNames[0]).toBe('BZ');
    t.press('interact'); // OK
    expect(t.g.ui.typedNames).toEqual(['BZ', '']);
    // Taps: every key has a target; press D, O, G then OK.
    const hot = (t.g.ui as unknown as { hot: { x: number; y: number; w: number; h: number; i: number }[] });
    drawn(t.g);
    expect(hot.hot.length).toBe(28);
    for (const h of hot.hot) expect(h.x >= 0 && h.x + h.w <= VIEW_W && h.y + h.h <= VIEW_H, `key ${h.i}`).toBe(true);
    for (const i of [3, 14, 6, 27]) {
      drawn(t.g);
      const h = hot.hot.find((k) => k.i === i)!;
      t.g.ui.tap(t.g, h.x + 2, h.y + 2);
    }
    expect(t.g.mode).toBe('play');
    expect([t.g.save.hero, t.g.save.dog]).toEqual(['BZ', 'DOG']);
  });

  it('backing out of an empty hero name returns to the title', () => {
    const t = atTitle();
    t.pick('NEW GAME');
    t.press('dodge');
    expect(t.g.ui.screen).toBe('title');
  });
});

describe('maps', () => {
  const cellOf = (m: GameMap, x: number, y: number): number => Math.floor((y / m.height) * FOG_H) * FOG_W + Math.floor((x / m.width) * FOG_W);

  it('a marker with a condition is hidden until the condition holds', () => {
    const over = MAPS.get('overworld')!;
    const poi = over.entities.find((e) => e.type === 'poi' && typeof e.props.cond === 'string' && e.props.cond !== '')!;
    expect(poi, 'the overworld has a conditional marker').toBeTruthy();
    const s = world();
    s.g.save.fog = '1'.repeat(FOG_W * FOG_H);
    s.g.flags.delete('has_wand');
    s.press('map');
    s.step(2);
    (s.g.ui as unknown as { cursor: number }).cursor = cellOf(over, poi.x, poi.y);
    const name = String(poi.props.name).toUpperCase();
    expect(drawn(s.g).some((t) => t.t === name)).toBe(false);
    s.g.setFlag(String(poi.props.cond));
    expect(drawn(s.g).some((t) => t.t === name)).toBe(true);
    expectTidy(s.g, 'world map');
  });

  it('markers stay hidden in the fog; pins toggle, are capped and are saved', () => {
    const over = MAPS.get('overworld')!;
    const s = world();
    const stone = over.entities.find((e) => e.type === 'waystone' && e.id !== 'willowbrook')!;
    s.press('map');
    s.step(2);
    const ui = s.g.ui as unknown as { cursor: number };
    ui.cursor = cellOf(over, stone.x, stone.y);
    const name = String(stone.props.name).toUpperCase();
    expect(s.g.save.fog[ui.cursor]).toBe('0');
    expect(drawn(s.g).some((t) => t.t === name)).toBe(false);
    s.g.save.fog = '1'.repeat(FOG_W * FOG_H);
    expect(drawn(s.g).some((t) => t.t === name)).toBe(true);
    s.press('interact');
    expect(s.g.save.pins).toEqual([ui.cursor]);
    s.press('interact');
    expect(s.g.save.pins).toEqual([]);
    for (let i = 0; i < 30; i++) {
      ui.cursor = i;
      s.press('interact');
    }
    expect(s.g.save.pins.length).toBe(24);
    expect(loadSave(JSON.stringify(s.g.snapshot()))!.pins.length).toBe(24);
    // Touch: the first tap moves the cursor, a second tap on it pins.
    s.g.save.pins = [];
    drawn(s.g);
    s.g.ui.tap(s.g, 60, 60);
    expect(s.g.save.pins).toEqual([]);
    drawn(s.g);
    s.g.ui.tap(s.g, 60, 60);
    expect(s.g.save.pins.length).toBe(1);
    // The Back button of the map's side column (layout changed: it used to be the whole bottom strip).
    const back = hotOf(s.g).find((h) => h.i === -1 && h.y > 100)!;
    expect(back.h).toBeGreaterThanOrEqual(14);
    s.g.ui.tap(s.g, back.x + back.w / 2, back.y + back.h / 2);
    expect(s.g.mode).toBe('play');
  });

  it('the dungeon map shows what the map and compass add', () => {
    const s = sim(MAPS, 'd01_f1', 'entrance');
    s.press('map');
    s.step(2);
    // Layout changed: what is held is shown as named tokens (one text each) instead of one line of words.
    // "Map" is also the name of the open tab, so the map token is the SECOND "MAP".
    let words = expectTidy(s.g, 'dungeon map').map((t) => t.t);
    expect(words).not.toContain('COMPASS');
    expect(words).not.toContain('GATEWAY KEY');
    expect(words.filter((w) => w === 'MAP').length).toBe(1);
    s.g.setFlag('dmap.d01');
    s.g.setFlag('compass.d01');
    s.g.setFlag('bosskey.d01');
    s.g.save.keys.d01 = 3;
    words = expectTidy(s.g, 'dungeon map full').map((t) => t.t);
    for (const w of ['KEYS 3', 'GATEWAY KEY', 'COMPASS']) expect(words).toContain(w);
    expect(words.filter((w) => w === 'MAP').length).toBe(2);
    s.press('dodge');
    expect(s.g.mode).toBe('play');
  });
});

describe('other screens', () => {
  it('the quest log shows whole stage texts, however long', () => {
    const s = world();
    for (const [id, q] of Object.entries(QUESTS)) s.g.save.quests[id] = Object.keys(q.stages)[0]!;
    const some = Object.keys(QUESTS)[2]!;
    s.g.save.quests[some] = 'done';
    s.press('pause');
    pick(s, 'QUEST LOG');
    const rows = s.g.ui.rows;
    expect(rows[rows.length - 2]!.right).toBe('DONE');
    for (let i = 0; i < rows.length; i++) {
      const texts = expectTidy(s.g, `quests ${i}`).map((t) => t.t).join(' ');
      const info = rows[s.g.ui.selected]!.info ?? '';
      for (const word of info.toUpperCase().split(/\s+/)) expect(texts.includes(word), `quest ${rows[s.g.ui.selected]!.label}: "${word}" is not shown`).toBe(true);
      s.step(1, { x: 0, y: 1 });
      s.step(1);
    }
  });

  it('every hint fits the pause menu whole, and a tap asks for it as well as a key', () => {
    const s = world();
    const g = s.g;
    const map = g.map;
    let n = 0;
    for (const [id, rooms] of Object.entries(HINTS)) {
      if (!MAPS.has(id)) continue; // (The lines for the tablets belong to no map; tests/tablet.test.ts opens those.)
      for (const [room, [nudge, plain]] of Object.entries(rooms)) {
        g.map = MAPS.get(id)!;
        g.room = room === '0' ? null : { ...(g.room ?? { x: 0, y: 0, w: 160, h: 144, name: '' }), id: room } as typeof g.room;
        open(s, 'pause');
        for (const [label, info] of [['HINT', nudge!], ['SHOW THE ANSWER', plain!]] as const) {
          const h = hotOf(g).find((q) => q.i === labels(g).indexOf(label));
          expect(h, `${id}/${room} ${label}`).toBeDefined();
          g.ui.tap(g, h!.x + 2, h!.y + 2);
          const texts = expectTidy(g, `hint ${id}/${room}`).map((t) => t.t).join(' ');
          for (const word of info.toUpperCase().split(/\s+/)) expect(texts.includes(word), `${id}/${room}: "${word}" is not shown`).toBe(true);
        }
        g.map = map;
        g.room = null;
        s.press('pause');
        n++;
      }
    }
    expect(n).toBeGreaterThan(40);
  });

  it('the items list fits the screen with every ring and item owned', () => {
    const s = world();
    for (const id of Object.keys(ITEMS)) s.g.save.items[id] = 99;
    s.g.save.rings = Object.keys(RINGS);
    s.g.save.crowns = 99999;
    s.g.save.fragments = 31;
    s.press('inventory');
    for (let i = 0; i < s.g.ui.rows.length; i++) {
      expectTidy(s.g, `items ${i}`);
      s.step(1, { x: 0, y: 1 });
      s.step(1);
    }
  });

  it('the controls help lists every action for keyboard, gamepad and touch', () => {
    const s = world();
    s.press('pause');
    pick(s, 'CONTROLS');
    expect(s.g.ui.screen).toBe('help');
    expect(HELP_PAGES.map((p) => p.title)).toEqual(['KEYBOARD', 'GAMEPAD', 'TOUCH']);
    for (const p of HELP_PAGES) {
      // (Moving, and the strike button kept down, come on top.)
      expect(p.rows.length).toBe(ACTIONS.length + 2);
      expect(p.rows.some(([what]) => what === 'SPIN ATTACK')).toBe(true);
      expect(drawn(s.g).some((t) => t.t.includes(p.title))).toBe(true);
      expectTidy(s.g, `help ${p.title}`);
      s.press('interact');
    }
    // The help must name a key / button for every bound action.
    expect(new Set(Object.values(DEFAULT_KEY_BINDINGS)).size).toBe(ACTIONS.length);
    expect(new Set(Object.values(DEFAULT_PAD_BINDINGS)).size).toBe(ACTIONS.length);
    const kb = HELP_PAGES[0]!.rows.map((r) => r[1]).join(' ');
    for (const k of ['E', 'ENTER', 'J', 'K', 'L', 'SPACE', 'Q', 'TAB', 'I', 'M', 'ESC', 'P']) expect(kb.split(/[ /]+/)).toContain(k);
    s.press('dodge');
    expect(s.g.ui.screen).toBe('pause');
    const t = atTitle();
    t.pick('CONTROLS');
    t.step(1, { x: 1, y: 0 });
    t.step(1);
    expect(drawn(t.g).some((x) => x.t.includes('GAMEPAD'))).toBe(true);
    t.press('pause');
    expect(t.g.ui.screen).toBe('title');
  });

  it('fishing: too early, a catch that pays, and the one that got away', () => {
    const m = openMap();
    const s = sim(m);
    const fish = s.g.ui as unknown as { fish: { state: string; text: string } };
    open(s, 'fishing', 'common');
    expectTidy(s.g, 'fishing wait');
    s.press('interact');
    expect(fish.fish.text).toMatch(/TOO EARLY/i);
    expectTidy(s.g, 'fishing early');
    s.step(30);
    s.press('interact');
    expect(fish.fish.state).toBe('wait');
    for (let i = 0; i < 600 && fish.fish.state !== 'bite'; i++) s.step(1);
    expect(fish.fish.state).toBe('bite');
    expectTidy(s.g, 'fishing bite');
    const before = s.g.save.crowns;
    s.press('interact');
    const paid = s.g.save.crowns - before;
    expect(paid).toBeGreaterThan(0);
    expect(fish.fish.text.toUpperCase()).toContain(`SOLD IT FOR ${paid} CROWNS`);
    expect(s.g.save.items.fish_caught).toBe(1);
    expectTidy(s.g, 'fishing caught');
    s.step(30);
    s.press('interact');
    for (let i = 0; i < 600 && fish.fish.state !== 'bite'; i++) s.step(1);
    s.step(120);
    expect(fish.fish.text).toMatch(/GOT AWAY/i);
    s.press('dodge');
    expect(s.g.mode).toBe('play');
  });

  it('game over: Continue revives with nothing lost, Quit returns to the title', () => {
    const s = world();
    s.g.save.crowns = 12;
    s.g.p.grace = 0; // the door-safety window after map entry would swallow the blow
    s.g.hurt(99, 0, 0);
    s.step(3);
    expect(s.g.ui.screen).toBe('gameover');
    expectTidy(s.g, 'game over');
    s.press('dodge');
    s.press('pause');
    expect(s.g.ui.screen).toBe('gameover');
    s.press('interact');
    s.step(30);
    expect(s.g.mode).toBe('play');
    expect(s.g.p.dead).toBe(false);
    expect([s.g.save.hp, s.g.save.crowns]).toEqual([6, 12]);
    s.g.p.inv = 0;
    s.g.p.grace = 0; // reviving re-enters the map, which starts the door-safety window again
    s.g.hurt(99, 0, 0);
    s.step(3);
    pick(s, 'QUIT TO TITLE');
    expect(s.g.ui.screen).toBe('title');
    expect(s.g.mode).toBe('title');
  });

  it('credits fit the screen, scroll to the end and return to the title', () => {
    for (const ending of ['release', 'union']) {
      const s = world();
      s.g.save.hero = 'WWWWWWWW';
      s.g.save.dog = 'MMMMMMMM';
      open(s, 'credits', ending);
      expect(s.g.ui.screen).toBe('credits');
      let lines = 0;
      for (let i = 0; i < 60 * 600 && s.g.ui.screen === 'credits'; i += 20) {
        lines += expectTidy(s.g, `credits ${ending}`, true).length;
        s.step(20, { x: 0, y: 0 }, ['interact']);
      }
      expect(lines).toBeGreaterThan(20);
      expect(s.g.ui.screen).toBe('title');
    }
  });

  it('the public game has the Debug entry in its pause menu, without anything in the address', () => {
    const t = atTitle();
    t.g.newGame('Finn', 'Biscuit');
    t.g.script.abort(t.g);
    t.g.ui.open('pause');
    t.step(1);
    expect(t.g.opts.playtest).toBe(false);
    expect(labels(t.g)).toContain('DEBUG');
    t.pick('DEBUG');
    t.step(1);
    expect(t.g.ui.screen).toBe('debug');
  });

  it('every pause entry opens and Dodge walks back out', () => {
    const s = world();
    s.press('pause');
    expect(labels(s.g)).toEqual(['RESUME', 'ITEMS AND RINGS', 'QUEST LOG', 'WORLD MAP', 'SETTINGS', 'CONTROLS', 'DEBUG', 'SAVE AND QUIT TO TITLE']);
    expectTidy(s.g, 'pause');
    for (const [label, screen] of [['ITEMS AND RINGS', 'items'], ['QUEST LOG', 'quests'], ['WORLD MAP', 'map'], ['SETTINGS', 'settings'], ['CONTROLS', 'help'], ['DEBUG', 'debug']] as const) {
      pick(s, label);
      s.step(2);
      expect(s.g.ui.screen).toBe(screen);
      expectTidy(s.g, screen);
      s.press('dodge');
      expect(s.g.ui.screen).toBe('pause');
    }
    // Rows can be tapped.
    drawn(s.g);
    const hot = (s.g.ui as unknown as { hot: { x: number; y: number; i: number }[] }).hot;
    const h = hot.find((k) => k.i === labels(s.g).indexOf('QUEST LOG'))!;
    s.g.ui.tap(s.g, h.x + 3, h.y + 3);
    expect(s.g.ui.screen).toBe('quests');
    s.press('pause');
    s.press('pause');
    expect(s.g.mode).toBe('play');
  });
});
