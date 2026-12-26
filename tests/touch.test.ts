import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../src/core/input';
import { ICON_SIZE, ICONS } from '../src/platform/touchIcons';
import {
  actFor, BUTTON_IDS, clampStickBase, computeLayout, cooldownFraction, deckButtons, deckMode, DEFAULT_TOUCH_SETTINGS, hitButton, MENU_BUTTONS, MIN_TARGET, parseTouchSettings,
  PLAY_BUTTONS, slideButton, snapScale, stickState, VIEW_H, VIEW_W, type Circle, type GameView, type Rect, type ShellLayout, type TouchSettings,
} from '../src/platform/touchLayout';

const PORTRAIT: [number, number, number][] = [[320, 568, 2], [360, 640, 3], [375, 667, 2], [390, 844, 3], [412, 915, 2.625], [430, 932, 3], [768, 1024, 2]];
const LANDSCAPE: [number, number, number][] = [[568, 320, 2], [640, 360, 3], [667, 375, 2], [844, 390, 3], [932, 430, 3], [1024, 768, 2]];
const NOTCH = { top: 47, right: 0, bottom: 34, left: 0 };
const NOTCH_SIDE = { top: 0, right: 47, bottom: 21, left: 47 };
const SETTINGS: TouchSettings[] = (['S', 'M', 'L'] as const).flatMap((size) => [false, true].map((lefty) => ({ ...DEFAULT_TOUCH_SETTINGS, size, lefty })));

const lay = (w: number, h: number, dpr: number, settings = DEFAULT_TOUCH_SETTINGS, insets = { top: 0, right: 0, bottom: 0, left: 0 }): ShellLayout =>
  computeLayout(w, h, { touch: true, dpr, settings, insets, unit: 2 });
const circleRect = (c: Circle): Rect => ({ x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 });
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const gap = (a: Circle, b: Circle): number => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
const pick = (L: ShellLayout, ids: readonly string[]): Circle[] => L.buttons.filter((b) => ids.includes(b.id));
const inside = (r: Rect, w: number, h: number, eps = 0.01): boolean => r.x >= -eps && r.y >= -eps && r.x + r.w <= w + eps && r.y + r.h <= h + eps;

describe('phone shell layout', () => {
  it('portrait: the screen, the icon row and every control fit without touching each other', () => {
    for (const [w, h, dpr] of PORTRAIT) {
      for (const set of SETTINGS) {
        for (const insets of [undefined, NOTCH]) {
          const L = lay(w, h, dpr, set, insets);
          const tag = `${w}x${h} ${set.size}${set.lefty ? ' lefty' : ''}${insets ? ' notch' : ''}`;
          expect(L.kind, tag).toBe('portrait');
          expect(L.overlap, tag).toBe(false);
          expect(inside(L.frame, w, h), `${tag} frame on screen`).toBe(true);
          expect(L.canvas.w / L.canvas.h, tag).toBeCloseTo(VIEW_W / VIEW_H, 6);
          // The screen uses the width: at least three quarters of it on every phone.
          expect(L.canvas.w, `${tag} canvas width`).toBeGreaterThanOrEqual(w * 0.75);
          expect(L.deck, tag).not.toBeNull();
          expect(L.deck!.y, `${tag} deck under the frame`).toBeGreaterThanOrEqual(L.frame.y + L.frame.h);
          for (const s of L.sys) {
            expect(overlaps(s, L.frame), `${tag} ${s.id} clear of the screen`).toBe(false);
            expect(inside(s, w, h), `${tag} ${s.id} on screen`).toBe(true);
            expect(Math.min(s.w, s.h), `${tag} ${s.id} size`).toBeGreaterThanOrEqual(MIN_TARGET);
          }
          for (let i = 0; i < L.sys.length; i++) for (let j = i + 1; j < L.sys.length; j++) expect(overlaps(L.sys[i]!, L.sys[j]!), `${tag} icons ${i}/${j}`).toBe(false);
          const rowBottom = Math.max(...L.sys.map((s) => s.y + s.h));
          for (const b of L.buttons) {
            const r = circleRect(b);
            expect(r.y, `${tag} ${b.id} under the icon row`).toBeGreaterThanOrEqual(rowBottom);
            expect(r.x, `${tag} ${b.id} left`).toBeGreaterThanOrEqual((insets?.left ?? 0) + 2);
            expect(r.x + r.w, `${tag} ${b.id} right`).toBeLessThanOrEqual(w - (insets?.right ?? 0) - 2);
            expect(r.y + r.h, `${tag} ${b.id} above the home bar`).toBeLessThanOrEqual(h - (insets?.bottom ?? 0) - 2);
            expect(b.r * 2, `${tag} ${b.id} target`).toBeGreaterThanOrEqual(MIN_TARGET - 0.01);
          }
          // The resting stick never sits under a button, and stays on its own side.
          const stick: Circle = { id: 'melee', x: L.stickHome.x, y: L.stickHome.y, r: L.stickR };
          expect(L.stickR * 2, `${tag} stick size`).toBeGreaterThanOrEqual(72);
          expect(inside(circleRect(stick), w, h - (insets?.bottom ?? 0)), `${tag} stick on screen`).toBe(true);
          expect(circleRect(stick).y, `${tag} stick under the icon row`).toBeGreaterThanOrEqual(rowBottom);
          for (const b of L.buttons) expect(gap(stick, b), `${tag} stick vs ${b.id}`).toBeGreaterThan(0);
          expect(L.stickZone, tag).not.toBeNull();
          expect(L.stickZone!.w, `${tag} stick zone width`).toBeGreaterThanOrEqual(100);
          for (const b of pick(L, PLAY_BUTTONS)) expect(overlaps(L.stickZone!, { x: b.x - b.r * 0.5, y: b.y - b.r * 0.5, w: b.r, h: b.r }), `${tag} zone vs ${b.id}`).toBe(false);
        }
      }
    }
  });

  it('buttons of one mode never overlap, and are sized by importance', () => {
    for (const [w, h, dpr] of [...PORTRAIT, ...LANDSCAPE]) {
      for (const set of SETTINGS) {
        const L = lay(w, h, dpr, set);
        for (const group of [PLAY_BUTTONS, MENU_BUTTONS]) {
          const bs = pick(L, group);
          expect(bs.length).toBe(group.length);
          for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) expect(gap(bs[i]!, bs[j]!), `${w}x${h} ${set.size} ${bs[i]!.id}/${bs[j]!.id}`).toBeGreaterThanOrEqual(4);
        }
        const r = Object.fromEntries(L.buttons.map((b) => [b.id, b.r]));
        expect(r.melee).toBeGreaterThan(r.ranged!);
        expect(r.ranged).toBeGreaterThanOrEqual(r.spell!);
        expect(r.spell).toBeGreaterThanOrEqual(r.dodge!);
        expect(r.dodge).toBeGreaterThanOrEqual(r.interact!);
        expect(r.confirm).toBeGreaterThan(r.melee!);
        expect(r.confirm).toBeGreaterThan(r.back!);
        for (const b of L.buttons) expect(b.r * 2, `${w}x${h} ${b.id}`).toBeGreaterThanOrEqual(MIN_TARGET - 0.01);
      }
    }
  });

  it('control size setting scales the buttons (never below the minimum)', () => {
    for (const [w, h, dpr] of [[390, 844, 3], [844, 390, 3], [768, 1024, 2]] as const) {
      const r = (size: 'S' | 'M' | 'L'): number => lay(w, h, dpr, { ...DEFAULT_TOUCH_SETTINGS, size }).buttons.find((b) => b.id === 'melee')!.r;
      expect(r('S'), `${w}x${h}`).toBeLessThan(r('M'));
      expect(r('M'), `${w}x${h}`).toBeLessThan(r('L'));
    }
    // Tablets cap the size: a 768 px wide deck does not get hand-sized buttons.
    expect(lay(768, 1024, 2).buttons.find((b) => b.id === 'melee')!.r * 2).toBeLessThanOrEqual(104);
  });

  it('left-handed mode mirrors the deck', () => {
    for (const [w, h, dpr] of [[390, 844, 3], [844, 390, 3]] as const) {
      const a = lay(w, h, dpr);
      const b = lay(w, h, dpr, { ...DEFAULT_TOUCH_SETTINGS, lefty: true });
      expect(a.stickHome.x).toBeLessThan(w / 2);
      expect(b.stickHome.x).toBeGreaterThan(w / 2);
      expect(b.stickHome.x).toBeCloseTo(w - a.stickHome.x, 4);
      for (const c of a.buttons) {
        const m = b.buttons.find((x) => x.id === c.id)!;
        expect(m.x, c.id).toBeCloseTo(w - c.x, 4);
        expect(m.y, c.id).toBeCloseTo(c.y, 4);
      }
    }
  });

  it('landscape: the screen is as tall as it can be and the controls stay off it when there is room', () => {
    for (const [w, h, dpr] of LANDSCAPE) {
      for (const insets of [undefined, NOTCH_SIDE]) {
        const L = lay(w, h, dpr, DEFAULT_TOUCH_SETTINGS, insets);
        const tag = `${w}x${h}${insets ? ' notch' : ''}`;
        expect(L.kind, tag).toBe('landscape');
        expect(inside(L.frame, w, h), `${tag} frame on screen`).toBe(true);
        expect(L.canvas.h, `${tag} canvas height`).toBeGreaterThanOrEqual((h - (insets?.bottom ?? 0)) * 0.72);
        for (const b of L.buttons) {
          const r = circleRect(b);
          expect(r.y, `${tag} ${b.id} top`).toBeGreaterThanOrEqual(0);
          expect(r.x, `${tag} ${b.id} left`).toBeGreaterThanOrEqual((insets?.left ?? 0) + 2);
          expect(r.x + r.w, `${tag} ${b.id} right`).toBeLessThanOrEqual(w - (insets?.right ?? 0) - 2);
          expect(r.y + r.h, `${tag} ${b.id} bottom`).toBeLessThanOrEqual(h - (insets?.bottom ?? 0) - 2);
        }
        const play = pick(L, PLAY_BUTTONS);
        const sysBottom = (side: 'l' | 'r'): number => Math.max(0, ...L.sys.filter((s) => (side === 'l' ? s.x < w / 2 : s.x > w / 2)).map((s) => s.y + s.h));
        // Icons sit in the top corners, above the buttons.
        for (const b of play) expect(circleRect(b).y, `${tag} ${b.id} below the corner icons`).toBeGreaterThanOrEqual(sysBottom('r'));
        if (!L.overlap) {
          for (const b of L.buttons) expect(overlaps(circleRect(b), L.frame), `${tag} ${b.id} clear of the screen`).toBe(false);
          expect(overlaps(circleRect({ id: 'melee', x: L.stickHome.x, y: L.stickHome.y, r: L.stickR }), L.frame), `${tag} stick clear`).toBe(false);
        }
        // The stick zone never covers the screen: menus are tapped there.
        expect(overlaps(L.stickZone!, L.canvas), `${tag} zone vs canvas`).toBe(false);
        expect(L.stickR * 2, `${tag} stick`).toBeGreaterThanOrEqual(MIN_TARGET);
      }
    }
    // Only the very smallest phone has to let the buttons lap over the screen edge.
    expect(lay(844, 390, 3).overlap).toBe(false);
    expect(lay(640, 360, 3).overlap).toBe(false);
    expect(lay(667, 375, 2).overlap).toBe(false);
    expect(lay(1024, 768, 2).overlap).toBe(false);
    const tiny = lay(568, 320, 2);
    if (tiny.overlap) {
      const reach = Math.max(...pick(tiny, PLAY_BUTTONS).map((b) => tiny.canvas.x + tiny.canvas.w - (b.x - b.r)));
      expect(reach).toBeLessThan(tiny.canvas.w * 0.12);
    }
  });

  it('every game pixel is a whole number of device pixels, on a whole device pixel', () => {
    for (const [w, h, dpr] of [...PORTRAIT, ...LANDSCAPE]) {
      const L = lay(w, h, dpr);
      const k = L.scale * dpr;
      expect(Math.abs(k - Math.round(k)), `${w}x${h}@${dpr} scale ${L.scale}`).toBeLessThan(1e-6);
      for (const v of [L.canvas.x, L.canvas.y]) expect(Math.abs(v * dpr - Math.round(v * dpr)), `${w}x${h}@${dpr} origin`).toBeLessThan(1e-6);
    }
    expect(snapScale(2.4, 3)).toBeCloseTo(7 / 3, 9);
    expect(snapScale(0.3, 1)).toBe(1);
    // The hi-res UI grid: an even multiple wins when it costs under a tenth, or always when strict.
    expect(snapScale(5.6, 2, 2)).toBe(5);
    expect(snapScale(2.4, 3, 2)).toBeCloseTo(7 / 3, 9);
    expect(snapScale(5.2, 1, 2, true)).toBe(4);
    expect(snapScale(4.2, 1, 2, true)).toBe(4);
  });

  it('desktop: just the screen, centred, no controls', () => {
    const L = computeLayout(1280, 800, { touch: false, dpr: 1, unit: 2 });
    expect(L.kind).toBe('desktop');
    expect(L.buttons).toEqual([]);
    expect(L.sys).toEqual([]);
    expect(L.scale).toBe(4);
    expect(L.canvas.x + L.canvas.w / 2).toBeCloseTo(640, 0);
    expect(inside(L.frame, 1280, 800)).toBe(true);
    expect(computeLayout(1920, 1080, { touch: false, dpr: 1, unit: 2 }).scale).toBe(6);
    expect(computeLayout(300, 200, { touch: false, dpr: 1 }).scale).toBe(1);
  });

  it('fullscreen icon is optional', () => {
    const L = computeLayout(390, 844, { touch: true, dpr: 3, sys: ['pause', 'map', 'inventory', 'settings'] });
    expect(L.sys.map((s) => s.id)).toEqual(['pause', 'map', 'inventory', 'settings']);
  });
});

describe('touch hit tests', () => {
  const L = lay(390, 844, 3);
  const at = (id: string): Circle => L.buttons.find((b) => b.id === id)!;
  const play = pick(L, PLAY_BUTTONS);

  it('finds the button under the thumb, with a little slop', () => {
    for (const b of play) {
      expect(hitButton(play, b.x, b.y)).toBe(b.id);
      expect(hitButton(play, b.x, b.y - b.r + 1, 0)).toBe(b.id);
    }
    const hit = at('melee');
    expect(hitButton(play, hit.x + hit.r + 6, hit.y + 6, 10)).toBe('melee');
    expect(hitButton(play, L.stickHome.x, L.stickHome.y)).toBeNull();
    expect(hitButton([], 10, 10)).toBeNull();
  });

  it('sliding from one button to the next presses the one under the thumb', () => {
    const a = at('melee');
    const b = at('ranged');
    let cur: string | null = 'melee';
    const seen = new Set<string | null>();
    for (let i = 0; i <= 20; i++) {
      cur = slideButton(play, cur as never, a.x + ((b.x - a.x) * i) / 20, a.y + ((b.y - a.y) * i) / 20);
      seen.add(cur);
    }
    expect(cur).toBe('ranged');
    expect([...seen]).toEqual(['melee', 'ranged']);
    // A thumb that wobbles just past the rim keeps its button; far away lets go.
    expect(slideButton(play, 'dodge', at('dodge').x - at('dodge').r - 5, at('dodge').y)).toBe('dodge');
    expect(slideButton(play, 'dodge', at('dodge').x - at('dodge').r - 60, at('dodge').y)).toBeNull();
  });
});

describe('stick maths', () => {
  it('has a dead zone and reaches full speed at the rim', () => {
    expect(stickState(100, 100, 100, 100, 50, 0.25)).toMatchObject({ x: 0, y: 0, octant: -1 });
    expect(stickState(100, 100, 110, 100, 50, 0.25)).toMatchObject({ x: 0, y: 0, octant: -1 });
    const half = stickState(100, 100, 131.25, 100, 50, 0.25);
    expect(half.x).toBeCloseTo(0.5, 6);
    expect(half.y).toBeCloseTo(0, 6);
    const full = stickState(100, 100, 150, 100, 50, 0.25);
    expect(full.x).toBeCloseTo(1, 6);
    expect(full.knobX).toBeCloseTo(50, 6);
  });

  it('never exceeds length 1 and drags the base behind a thumb that overshoots', () => {
    const s = stickState(100, 100, 220, 100, 50, 0.25);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1, 6);
    expect(s.baseX).toBeCloseTo(170, 6);
    expect(s.baseY).toBeCloseTo(100, 6);
    expect(Math.hypot(s.knobX, s.knobY)).toBeCloseTo(50, 6);
    // Reversing is now a short move: 50 px back is already neutral.
    expect(stickState(s.baseX, s.baseY, 170, 100, 50, 0.25).x).toBe(0);
    for (let a = 0; a < 360; a += 7) {
      const t = stickState(0, 0, Math.cos((a * Math.PI) / 180) * 500, Math.sin((a * Math.PI) / 180) * 500, 40, 0.25);
      expect(Math.hypot(t.x, t.y)).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(stickState(0, 0, 10, 10, 0, 0.25)).toMatchObject({ x: 0, y: 0 });
  });

  it('reports the 8-way direction', () => {
    const dir = (dx: number, dy: number): number => stickState(0, 0, dx, dy, 50, 0.25).octant;
    expect([dir(40, 0), dir(30, 30), dir(0, 40), dir(-30, 30), dir(-40, 0), dir(-30, -30), dir(0, -40), dir(30, -30)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(dir(40, 8)).toBe(0);
  });

  it('a new base stays inside its zone', () => {
    const zone = { x: 0, y: 400, w: 180, h: 300 };
    expect(clampStickBase(zone, 5, 405, 40)).toEqual({ x: 40, y: 440 });
    expect(clampStickBase(zone, 90, 500, 40)).toEqual({ x: 90, y: 500 });
    expect(clampStickBase(zone, 400, 900, 40)).toEqual({ x: 140, y: 660 });
    expect(clampStickBase({ x: 10, y: 10, w: 50, h: 300 }, 0, 100, 40).x).toBe(35);
  });
});

describe('deck buttons for a game state', () => {
  const base: GameView = { mode: 'play', script: false, dialog: false, choice: false, screen: 'none', hasWand: true, spell: 'flame', facing: '', swimming: false };
  const ids = (v: Partial<GameView>): string[] => deckButtons({ ...base, ...v }).map((b) => b.id);
  const get = (v: Partial<GameView>, id: string) => deckButtons({ ...base, ...v }).find((b) => b.id === id)!;

  it('play: the five buttons, the spell showing the current spell; the wheel has none of its own (SPELL is held)', () => {
    expect(ids({})).not.toContain('wheel');
    expect(ids({ spells: 1 })).not.toContain('wheel');
    expect(ids({ spells: 2 }).sort()).toEqual(PLAY_BUTTONS.filter((b) => b !== 'wheel').sort());
    // While a prompt speaks of a button, that button draws the eye.
    expect(get({ spells: 2, teach: 'spell' }, 'spell').pulse).toBe(true);
    expect(get({ spells: 2, teach: 'melee' }, 'melee').pulse).toBe(true);
    expect(get({ spells: 2 }, 'spell').pulse).toBe(false);
    expect(get({}, 'spell').icon).toBe('spell:flame');
    expect(get({ spell: 'frost' }, 'spell').icon).toBe('spell:frost');
    expect(deckButtons(base).every((b) => !b.locked)).toBe(true);
    expect(deckButtons(base)[0]!.id).toBe('melee');
  });

  it('before the wand: STRIKE and SHOT are locked and there is no SPELL', () => {
    expect(ids({ hasWand: false, spell: null })).toEqual(['melee', 'ranged', 'dodge', 'interact']);
    expect(get({ hasWand: false, spell: null }, 'melee').locked).toBe(true);
    expect(get({ hasWand: false, spell: null }, 'ranged').locked).toBe(true);
    expect(get({ hasWand: false, spell: null }, 'dodge').locked).toBe(false);
    // The wand without a spell yet: still no spell button.
    expect(ids({ spell: null })).not.toContain('spell');
    expect(get({ spell: null }, 'ranged').locked).toBe(false);
  });

  it('swimming locks the wand and the dodge', () => {
    for (const id of ['melee', 'ranged', 'spell', 'dodge']) expect(get({ swimming: true }, id).locked, id).toBe(true);
    expect(get({ swimming: true }, 'interact').locked).toBe(false);
  });

  it('ACT names what it would do and pulses when there is something there', () => {
    expect(get({}, 'interact')).toMatchObject({ caption: 'ACT', icon: 'hand', pulse: false });
    const want: Record<string, string> = { npc: 'TALK', sign: 'READ', chest: 'OPEN', door: 'OPEN', fishing: 'FISH', rest: 'REST', waystone: 'TRAVEL', wake: 'WAKE', relic: 'TAKE', dog: 'PET', obstacle: 'LOOK', transition: 'ENTER' };
    for (const [facing, caption] of Object.entries(want)) expect(get({ facing }, 'interact'), facing).toMatchObject({ caption, pulse: true, action: 'interact' });
    expect(actFor('something_new')).toMatchObject({ caption: 'ACT', active: true });
  });

  it('dialogue: one big NEXT and a SKIP; a question must be answered', () => {
    expect(deckMode({ ...base, script: true, dialog: true })).toBe('talk');
    expect(ids({ script: true, dialog: true })).toEqual(['confirm', 'back']);
    expect(get({ script: true, dialog: true }, 'confirm')).toMatchObject({ action: 'interact', caption: 'NEXT' });
    expect(get({ script: true, dialog: true }, 'back')).toMatchObject({ action: 'pause', caption: 'SKIP' });
    expect(ids({ script: true, dialog: true, choice: true })).toEqual(['confirm']);
    // A question that can be declined shows BACK, which presses Dodge (ScriptRunner cancels the choice on it).
    expect(ids({ script: true, dialog: true, choice: true, cancel: true })).toEqual(['confirm', 'back']);
    expect(get({ script: true, dialog: true, choice: true, cancel: true }, 'back')).toMatchObject({ action: 'dodge', caption: 'BACK' });
    // A cutscene between lines: nothing to confirm yet, but it can be skipped.
    expect(get({ script: true }, 'confirm').locked).toBe(true);
    expect(ids({ script: true })).toContain('back');
  });

  it('menus: OK and BACK, no combat buttons', () => {
    for (const screen of ['pause', 'items', 'map', 'wheel', 'settings', 'shop', 'name']) {
      expect(deckMode({ ...base, mode: 'menu', screen }), screen).toBe('menu');
      expect(ids({ mode: 'menu', screen }), screen).toEqual(screen === 'map' ? ['confirm', 'wheel', 'back'] : ['confirm', 'back']);
      expect(get({ mode: 'menu', screen }, 'back').action).toBe('dodge');
    }
    expect(get({ mode: 'menu', screen: 'map' }, 'wheel').caption).toBe('ZOOM');
    expect(ids({ mode: 'menu', screen: 'wheel', spells: 3 })).toEqual(['confirm', 'back']);
    expect(ids({ mode: 'title', screen: 'title' })).toEqual(['confirm']);
    expect(ids({ mode: 'gameover', screen: 'gameover' })).toEqual(['confirm']);
    expect(get({ mode: 'menu', screen: 'fishing' }, 'confirm').caption).toBe('REEL');
    // A menu requested this frame (screen set, mode not yet): already the menu deck.
    expect(deckMode({ ...base, screen: 'pause' })).toBe('menu');
  });

  it('every button maps to a real action and has an icon that exists', () => {
    const views: Partial<GameView>[] = [{}, { hasWand: false, spell: null }, { script: true, dialog: true }, { script: true }, { script: true, dialog: true, choice: true }, { mode: 'menu', screen: 'pause' }, { mode: 'title', screen: 'title' }, { mode: 'ending', screen: 'credits' }];
    for (const facing of ['npc', 'dog', 'sign', 'chest', 'door', 'relic', 'obstacle', 'waystone', 'wake', 'fishing', 'rest', 'boss', 'transition']) views.push({ facing });
    for (const v of views) {
      for (const b of deckButtons({ ...base, ...v })) {
        expect(ACTIONS, b.id).toContain(b.action);
        expect(BUTTON_IDS, b.id).toContain(b.id);
        if (!b.icon.startsWith('spell:')) expect(ICONS[b.icon], `icon ${b.icon}`).toBeDefined();
      }
    }
  });
});

describe('icons, cooldown and settings', () => {
  it('every icon is a 12x12 grid of known marks', () => {
    for (const [id, rows] of Object.entries(ICONS)) {
      expect(rows.length, id).toBe(ICON_SIZE);
      for (const r of rows) expect(r, id).toMatch(/^[.#+-]{12}$/);
      expect(rows.join('').includes('#'), id).toBe(true);
    }
    for (const id of ['pause', 'map', 'inventory', 'wheel', 'settings', 'fullscreen', 'shrink', 'lock']) expect(ICONS[id], id).toBeDefined();
  });

  it('cooldown fraction', () => {
    expect(cooldownFraction(0, 1)).toBe(0);
    expect(cooldownFraction(0.5, 1)).toBe(0.5);
    expect(cooldownFraction(2, 1)).toBe(1);
    expect(cooldownFraction(1, 0)).toBe(0);
    expect(cooldownFraction(Number.NaN, 1)).toBe(0);
  });

  it('settings: defaults for anything broken, values kept when valid', () => {
    expect(parseTouchSettings(null)).toEqual(DEFAULT_TOUCH_SETTINGS);
    expect(parseTouchSettings('nonsense')).toEqual(DEFAULT_TOUCH_SETTINGS);
    expect(parseTouchSettings({ size: 'XL', lefty: 'yes', opacity: 9, captions: 0 })).toEqual({ ...DEFAULT_TOUCH_SETTINGS, opacity: 1 });
    const mine: TouchSettings = { size: 'L', lefty: true, captions: false, haptics: false, opacity: 0.5 };
    expect(parseTouchSettings(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
    expect(parseTouchSettings({ opacity: 0.01 }).opacity).toBe(0.4);
    expect(parseTouchSettings(null)).not.toBe(DEFAULT_TOUCH_SETTINGS);
  });
});
