// The phone shell: lays out the screen, the system icons and the control
// deck (floating stick + action buttons), turns touches into game actions,
// and keeps the buttons in step with the game (current spell, cooldowns,
// what ACT would do, dialogue / menu mode). All measuring and rules live in
// touchLayout.ts (pure, tested); this file only talks to the DOM.

import { STICK_DEADZONE, UI_SCALE } from '../core/config';
import type { Action, InputSample, InputSource } from '../core/input';
import type { Vec } from '../core/movement';
import type { Game } from '../game/game';
import { spellWait } from '../game/spells';
import { SPIN, spinCharge } from '../game/spin';
import { currentTip } from '../game/tips';
import { drawSprite } from './art';
import { drawUiText, measureText, UI_CAP, UI_DESCENT } from './pixelFont';
import { loadJson, saveJson } from './storage';
import { ICON_SIZE, paintIcon, type IconColors } from './touchIcons';
import {
  VIEW_H, VIEW_W, WHEEL_FLICK, WHEEL_MID,
  BUTTON_IDS, clampStickBase, computeLayout, cooldownFraction, deckButtons, deckMode, hitButton, inRect, OPACITY_STEPS, parseTouchSettings, slideButton, stickState, HOLD_FOR_WHEEL, WHEEL_SLIDE,
  TOUCH_SETTINGS_KEY, type ButtonId, type ButtonSpec, type DeckMode, type GameView, type Insets, type ShellLayout, type SysId, type TouchSettings,
} from './touchLayout';

const SYS_ACTION: Partial<Record<SysId, Action>> = { pause: 'pause', map: 'map', inventory: 'inventory' };
const SYS_LABEL: Record<SysId, [aria: string, caption: string]> = {
  pause: ['Pause menu', 'MENU'], map: ['World map', 'MAP'], inventory: ['Items', 'ITEMS'], fullscreen: ['Full screen', 'FULL'], settings: ['Touch settings', 'SETUP'],
};
const ARIA: Record<ButtonId, string> = { melee: 'Strike', ranged: 'Wand shot', spell: 'Cast spell', dodge: 'Dodge', interact: 'Interact', wheel: 'Spell wheel', confirm: 'Confirm', back: 'Back' };
const INK: Record<ButtonId, IconColors> = {
  melee: { main: '#f4c95d', light: '#fff3c4', dark: '#a8741c' },
  ranged: { main: '#86cfe8', light: '#e2f7ff', dark: '#3d87a8' },
  spell: { main: '#c7a0f0', light: '#f0e2ff', dark: '#7a55a8' },
  dodge: { main: '#a5dc84', light: '#e3f8d2', dark: '#5a9444' },
  interact: { main: '#f1e8d2', light: '#ffffff', dark: '#a79c84' },
  wheel: { main: '#c7a0f0', light: '#f0e2ff', dark: '#7a55a8' },
  confirm: { main: '#f4c95d', light: '#fff3c4', dark: '#a8741c' },
  back: { main: '#d6cde6', light: '#ffffff', dark: '#8c82a0' },
};
const SYS_INK: IconColors = { main: '#cfc5e0', light: '#ffffff', dark: '#8d82a3' };
const LOCK_INK: IconColors = { main: '#8d82a3', light: '#b9b0cc', dark: '#3a3149' };
const CAPTION = '#efe6d0';

/** Haptic patterns (milliseconds) for sound events that should be felt. */
const BUZZ: Record<string, number | number[]> = { hurt: 45, fall: 45, death: [80, 60, 180], relic: [25, 50, 25, 50, 90], chest: 20, unlock: 20 };
const BUZZ_BOSS = [60, 40, 60, 40, 200];
const BUZZ_PRESS = 9;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.append(e);
  return e;
}

/** A line of text in the game's own interface face, as a crisp canvas (sized in CSS by --w/--h times --fpx). */
function paintLabel(c: HTMLCanvasElement, text: string, color: string, bold = true): void {
  const w = Math.max(1, Math.ceil(measureText(text, { bold }) * UI_SCALE));
  const h = UI_CAP + UI_DESCENT;
  c.width = w;
  c.height = h;
  c.style.setProperty('--w', String(w));
  c.style.setProperty('--h', String(h));
  const ctx = c.getContext('2d');
  if (ctx && text !== '') drawUiText(ctx, text, 0, 0, color, { bold });
}
function label(text: string, color: string, cls: string, parent?: HTMLElement, bold = true): HTMLCanvasElement {
  const c = el('canvas', `pxl ${cls}`, parent);
  c.setAttribute('aria-hidden', 'true');
  paintLabel(c, text, color, bold);
  return c;
}

function iconCanvas(cls: string, parent: HTMLElement): HTMLCanvasElement {
  const c = el('canvas', cls, parent);
  c.width = ICON_SIZE;
  c.height = ICON_SIZE;
  c.setAttribute('aria-hidden', 'true');
  return c;
}
function drawIcon(c: HTMLCanvasElement, id: string, ink: IconColors): void {
  const spell = id.startsWith('spell:');
  const n = spell ? 16 : ICON_SIZE;
  c.width = n;
  c.height = n;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, n, n);
  if (spell) drawSprite(ctx, `icon:spell_${id.slice(6)}`, 0, 0, 0);
  else paintIcon(ctx, id, ink);
}

interface Btn { id: ButtonId; el: HTMLElement; icon: HTMLCanvasElement; cap: HTMLCanvasElement; lock: HTMLCanvasElement; iconId: string; capText: string; spec: ButtonSpec | null; cd: number; cdTotal: number }
interface Sys { id: SysId; el: HTMLElement; icon: HTMLCanvasElement }
/** `since`: SPELL is down and may still become a hold. 'aim': it did; the thumb points at the open wheel from there. */
type Aim = { kind: 'aim'; x: number; y: number; to: Vec | null };
type Pointer = { kind: 'stick' } | { kind: 'button'; id: ButtonId | null; since?: number; polls?: number } | Aim | { kind: 'sys'; id: SysId };

export interface TouchParts {
  /** Holds every control; hidden until the first touch. */
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  /** The bezel drawn around the canvas. */
  frame: HTMLElement;
  /** The keyboard hint shown on desktop. */
  hint: HTMLElement;
  /** The settings sheet container. */
  sheet: HTMLElement;
  /** Fixed safe-area insets for testing ("top,right,bottom,left"), else measured from env(). */
  insets?: string | null;
}

export class TouchInput implements InputSource {
  settings: TouchSettings;
  layoutNow: ShellLayout | null = null;
  /** Called when the settings sheet opens (true) or closes. */
  onSheet: ((open: boolean) => void) | null = null;

  private move: Vec = { x: 0, y: 0 };
  private pointers = new Map<number, Pointer>();
  /** Actions tapped since the last poll, so a very quick tap is never missed. */
  private tapped = new Set<Action>();
  private visible = false;
  private faded = false;
  private lastTouch = -1e9;
  private usedKeys = false;

  private root: HTMLElement;
  private deck: HTMLElement;
  /** The maker's mark engraved in the free band of a tall deck. */
  private mark: HTMLElement;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private dirMark: HTMLElement;
  private stickBase = { x: 0, y: 0 };
  private buttons = new Map<ButtonId, Btn>();
  private sys = new Map<SysId, Sys>();
  private probe: HTMLElement;
  private viewKey = '';
  private mode: DeckMode = 'menu';
  private specs: ButtonSpec[] = [];
  private frameNo = 0;
  private facing = '';
  private teach: ButtonId | '' = '';
  private bossUp = false;
  private bossMap = '';
  private sheetOpen = false;

  constructor(private parts: TouchParts) {
    this.root = parts.root;
    this.settings = parseTouchSettings(loadJson<unknown>(TOUCH_SETTINGS_KEY));
    this.probe = el('div', 'safe-probe', document.body);

    this.deck = el('div', 'deck', this.root);
    el('div', 'deck-lip', this.deck);
    this.mark = el('div', 'deck-mark', this.deck);
    el('i', 'deck-mark-line', this.mark);
    label('Echoes of Aldermere', '#8b7cab', 'deck-mark-text', this.mark, false);
    el('i', 'deck-mark-line', this.mark);
    this.stick = el('div', 'stick', this.root);
    for (let i = 0; i < 8; i++) el('i', `stick-tick${i % 2 === 0 ? ' major' : ''}`, this.stick).style.transform = `rotate(${i * 45}deg)`;
    this.dirMark = el('div', 'stick-dir', this.stick);
    this.knob = el('div', 'stick-knob', this.stick);
    el('div', 'stick-zone', this.root);

    for (const id of ['pause', 'map', 'inventory', 'fullscreen', 'settings'] as const) {
      if (id === 'fullscreen' && !this.canFullscreen()) continue;
      const b = el('div', `sys sys-${id}`, this.root);
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', SYS_LABEL[id][0]);
      const icon = iconCanvas('sys-icon', b);
      drawIcon(icon, id, SYS_INK);
      label(SYS_LABEL[id][1], '#a79dba', 'sys-cap', b);
      this.sys.set(id, { id, el: b, icon });
      if (id === 'pause') this.menuCap = b.querySelector('canvas.sys-cap');
    }
    for (const id of BUTTON_IDS) {
      const b = el('div', `tb tb-${id}`, this.root);
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', ARIA[id]);
      const face = el('div', 'tb-face', b);
      const icon = iconCanvas('tb-icon', face);
      const cap = label('', CAPTION, 'tb-cap', face);
      el('div', 'tb-cd', b);
      if (id === 'melee') {
        el('div', 'tb-charge', b);
        el('div', 'tb-ring', b);
      }
      const lock = iconCanvas('tb-lock', b);
      drawIcon(lock, 'lock', LOCK_INK);
      this.buttons.set(id, { id, el: b, icon, cap, lock, iconId: '', capText: '', spec: null, cd: 0, cdTotal: 0 });
    }

    const r = this.root;
    r.addEventListener('pointerdown', (e) => this.down(e));
    r.addEventListener('pointermove', (e) => this.moveTo(e));
    const end = (e: PointerEvent): void => this.up(e);
    r.addEventListener('pointerup', end);
    r.addEventListener('pointercancel', end);
    r.addEventListener('lostpointercapture', end);
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('fullscreenchange', () => {
      const s = this.sys.get('fullscreen');
      if (s) drawIcon(s.icon, document.fullscreenElement ? 'shrink' : 'fullscreen', SYS_INK);
      this.layout();
    });
    label('Move  WASD / arrows      Interact  E      Menu  Esc', '#a399b8', 'hint-text', parts.hint, false);
    label('Strike  J      Wand shot  K      Spell  L      Dodge  Space', '#a399b8', 'hint-text', parts.hint, false);
    this.buildSheet();
    this.applySettings();
    this.applySpecs();
  }

  // ------------------------------------------------------------ visibility

  get isVisible(): boolean {
    return this.visible;
  }

  /** The deck is on screen and in use (not put away by keys or a pad). */
  get isActive(): boolean {
    return this.visible && !this.faded;
  }

  /** The sheet of touch settings is up. */
  get isSheetOpen(): boolean {
    return this.sheetOpen;
  }

  /** Show the deck (first touch, or a touch-first device). */
  show(): void {
    this.lastTouch = performance.now();
    if (this.faded) {
      this.faded = false;
      this.root.classList.remove('faded');
      this.layout();
    }
    if (this.visible) return;
    this.visible = true;
    this.root.hidden = false;
    document.body.classList.add('touch');
    this.layout();
  }

  /** A key or a pad was used: hide the hint, and put the deck away once touch has been idle. */
  noteOtherInput(now: number): void {
    if (!this.usedKeys) {
      this.usedKeys = true;
      this.parts.hint.classList.add('gone');
    }
    if (!this.visible || this.faded || this.sheetOpen || now - this.lastTouch < 4000) return;
    this.faded = true;
    this.root.classList.add('faded');
    this.releaseAll();
    // A laptop with a touch screen goes back to the plain desktop view; a phone keeps its layout.
    if (this.finePointer()) this.layout();
  }

  private finePointer(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(pointer: coarse)').matches;
  }

  // ---------------------------------------------------------------- layout

  private insets(): Insets {
    if (this.parts.insets) {
      const [top = 0, right = 0, bottom = 0, left = 0] = this.parts.insets.split(',').map((v) => Number(v) || 0);
      return { top, right, bottom, left };
    }
    const s = getComputedStyle(this.probe);
    return { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
  }

  /** Measure the viewport and put everything in its place. Safe to call at any time. */
  layout(): void {
    const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    const touch = this.visible && !(this.faded && this.finePointer());
    const L = computeLayout(window.innerWidth, window.innerHeight, { touch, dpr, insets: this.insets(), settings: this.settings, sys: [...this.sys.keys()], unit: UI_SCALE });
    this.layoutNow = L;
    const body = document.body;
    body.classList.add('ready');
    body.classList.toggle('portrait', L.kind === 'portrait');
    body.classList.toggle('landscape', L.kind === 'landscape');
    body.classList.toggle('desktop', L.kind === 'desktop');
    this.root.classList.toggle('overlap', L.overlap);
    body.classList.toggle('bleed', L.bleed === true);
    const box = (e: HTMLElement, x: number, y: number, w: number, h: number): void => {
      e.style.left = `${x}px`;
      e.style.top = `${y}px`;
      e.style.width = `${w}px`;
      e.style.height = `${h}px`;
    };
    box(this.parts.canvas, L.canvas.x, L.canvas.y, L.canvas.w, L.canvas.h);
    box(this.parts.frame, L.frame.x, L.frame.y, L.frame.w, L.frame.h);
    const hint = this.parts.hint;
    hint.style.top = `${L.frame.y + L.frame.h + 10}px`;
    // Font pixel sizes: whole device pixels, so the labels stay as crisp as the game.
    const fp = (css: number): string => `${Math.max(1, Math.round(css * dpr)) / dpr}px`;
    const rs = document.documentElement.style;
    rs.setProperty('--fp-s', fp(L.factor < 0.9 ? 0.85 : 1));
    rs.setProperty('--fp-m', fp(1.34));
    rs.setProperty('--fp-l', fp(2));
    if (L.kind === 'desktop') return;

    this.deck.hidden = L.deck === null;
    if (L.deck) {
      box(this.deck, L.deck.x, L.deck.y, L.deck.w, L.deck.h);
      if (L.stickZone) this.deck.style.setProperty('--shelf', `${L.stickZone.y - L.deck.y}px`);
      // A tall phone leaves a band between the icon shelf and the controls: it carries the mark.
      const bandTop = (L.stickZone?.y ?? L.deck.y) + 4;
      const bandBottom = Math.min(L.stickHome.y - L.stickR, ...L.buttons.map((c) => c.y - c.r)) - 10;
      const room = bandBottom - bandTop;
      this.mark.hidden = room < 56;
      this.mark.style.top = `${Math.round(bandTop + room / 2 - L.deck.y)}px`;
    }
    const ipx = (size: number, n: number, frac: number): number => Math.max(1, Math.floor((size * frac * dpr) / n)) / dpr;
    for (const s of L.sys) {
      const b = this.sys.get(s.id);
      if (!b) continue;
      box(b.el, s.x, s.y, s.w, s.h);
      const k = ipx(s.w, ICON_SIZE, this.settings.captions ? 0.5 : 0.56);
      b.icon.style.width = b.icon.style.height = `${k * ICON_SIZE}px`;
    }
    for (const c of L.buttons) {
      const b = this.buttons.get(c.id);
      if (!b) continue;
      box(b.el, c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      b.el.style.setProperty('--d', `${c.r * 2}px`);
      this.sizeIcon(b);
    }
    this.stick.style.width = this.stick.style.height = `${L.stickR * 2}px`;
    if (!this.hasStick()) this.restStick();
    const zone = this.root.querySelector<HTMLElement>('.stick-zone');
    if (zone && L.stickZone) box(zone, L.stickZone.x, L.stickZone.y, L.stickZone.w, L.stickZone.h);
  }

  private sizeIcon(b: Btn): void {
    const L = this.layoutNow;
    const c = L?.buttons.find((x) => x.id === b.id);
    if (!L || !c) return;
    const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    const n = b.icon.width;
    const caps = this.settings.captions && b.capText !== '';
    const frac = (n === 16 ? 0.7 : 0.5) * (caps ? 0.92 : 1.08);
    const k = Math.max(1, Math.floor((c.r * 2 * frac * dpr) / n)) / dpr;
    b.icon.style.width = b.icon.style.height = `${k * n}px`;
  }

  // -------------------------------------------------------------- settings

  private applySettings(): void {
    const s = this.settings;
    this.root.style.setProperty('--op', String(s.opacity));
    this.root.classList.toggle('no-caps', !s.captions);
    this.root.classList.toggle('lefty', s.lefty);
    for (const row of this.parts.sheet.querySelectorAll<HTMLElement>('[data-set]')) {
      const [key, value] = (row.dataset.set ?? '').split('=');
      const cur = key === 'opacity' ? String(s.opacity) : String(s[key as keyof TouchSettings]);
      row.classList.toggle('on', cur === value);
    }
  }

  private change(key: string, value: string): void {
    const s = this.settings;
    if (key === 'size' && (value === 'S' || value === 'M' || value === 'L')) s.size = value;
    else if (key === 'opacity') s.opacity = Number(value) || 1;
    else if (key === 'lefty') s.lefty = value === 'true';
    else if (key === 'captions') s.captions = value === 'true';
    else if (key === 'haptics') {
      s.haptics = value === 'true';
      if (s.haptics) this.buzz(30);
    }
    saveJson(TOUCH_SETTINGS_KEY, s);
    this.applySettings();
    this.layout();
  }

  private buildSheet(): void {
    const sheet = this.parts.sheet;
    sheet.textContent = '';
    const panel = el('div', 'sheet-panel', sheet);
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Touch controls');
    el('div', 'sheet-grip', panel);
    label('Touch controls', '#f4c95d', 'sheet-title', panel);
    const row = (title: string, key: string, options: [text: string, value: string][], note = ''): void => {
      const r = el('div', 'sheet-row', panel);
      const head = el('div', 'sheet-head', r);
      label(title, '#efe6d0', 'sheet-name', head, false);
      if (note) label(note, '#8f86a3', 'sheet-note', head, false);
      const seg = el('div', 'seg', r);
      for (const [text, value] of options) {
        const o = el('div', 'seg-opt', seg);
        o.dataset.set = `${key}=${value}`;
        o.setAttribute('role', 'button');
        o.setAttribute('aria-label', `${title}: ${text}`);
        label(text, '#efe6d0', 'seg-text', o);
      }
    };
    row('Button size', 'size', [['Small', 'S'], ['Medium', 'M'], ['Large', 'L']]);
    row('Opacity', 'opacity', OPACITY_STEPS.map((o, i) => [['Faint', 'Soft', 'Solid'][i] ?? String(o), String(o)]));
    row('Button side', 'lefty', [['Left', 'true'], ['Right', 'false']]);
    row('Button names', 'captions', [['Show', 'true'], ['Hide', 'false']]);
    row('Vibration', 'haptics', [['On', 'true'], ['Off', 'false']], typeof navigator.vibrate === 'function' ? '' : 'does not work in this browser');
    const done = el('div', 'sheet-done', panel);
    done.setAttribute('role', 'button');
    done.dataset.close = '1';
    label('Done', '#1b1626', 'done-text', done);
    // Pointer events instead of clicks: nothing waits for a double-tap, and fast taps never get swallowed.
    sheet.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-set], [data-close]');
      if (e.target === sheet || t?.dataset.close) this.toggleSheet(false);
      else if (t?.dataset.set) {
        const [key = '', value = ''] = t.dataset.set.split('=');
        this.buzz(BUZZ_PRESS);
        this.change(key, value);
      }
    });
    sheet.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  toggleSheet(open = !this.sheetOpen): void {
    if (open === this.sheetOpen) return;
    this.sheetOpen = open;
    this.parts.sheet.hidden = !open;
    document.body.classList.toggle('sheet-open', open);
    if (open) this.releaseAll();
    this.onSheet?.(open);
  }

  // ---------------------------------------------------------------- haptics

  private buzz(pattern: number | number[]): void {
    if (!this.settings.haptics || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Blocked until the first tap in some browsers: silently skip.
    }
  }

  /** A game sound was played: some of them are also felt, while the player is holding the phone. */
  sfx(id: string): void {
    const p = BUZZ[id];
    if (p !== undefined && this.visible && !this.faded) this.buzz(p);
  }

  // -------------------------------------------------------------- fullscreen

  private canFullscreen(): boolean {
    const standalone = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    return !standalone && document.fullscreenEnabled === true && typeof document.documentElement.requestFullscreen === 'function';
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
    } catch {
      // Not allowed here (an embedded frame, for example): the button simply does nothing.
    }
  }

  // ---------------------------------------------------------------- pointers

  private visibleButtons(): { id: ButtonId; x: number; y: number; r: number }[] {
    const L = this.layoutNow;
    if (!L) return [];
    return L.buttons.filter((c) => this.specs.some((s) => s.id === c.id));
  }

  private hasStick(): boolean {
    for (const p of this.pointers.values()) if (p.kind === 'stick') return true;
    return false;
  }

  private down(e: PointerEvent): void {
    const L = this.layoutNow;
    if (!L || this.faded) return;
    this.lastTouch = performance.now();
    const target = e.target as HTMLElement;
    const x = e.clientX;
    const y = e.clientY;
    let p: Pointer | null = null;
    const sysEl = target.closest<HTMLElement>('.sys');
    if (sysEl) {
      const s = [...this.sys.values()].find((v) => v.el === sysEl);
      if (s) {
        p = { kind: 'sys', id: s.id };
        s.el.classList.add('down');
        const a = SYS_ACTION[s.id];
        if (a) this.tapped.add(a);
      }
    } else {
      const id = hitButton(this.visibleButtons(), x, y, 12);
      if (id) {
        p = this.begin(id);
        this.holdAt = { x, y };
      } else if (L.stickZone && inRect(L.stickZone, x, y) && !this.hasStick()) {
        p = { kind: 'stick' };
        this.stickBase = clampStickBase({ x: Math.max(L.stickZone.x, 0), y: L.stickZone.y, w: L.stickZone.w, h: L.stickZone.h }, x, y, L.stickR * 0.6);
        this.stick.classList.add('live');
      } else if (target.closest('.tb')) p = { kind: 'button', id: null };
    }
    if (!p) return;
    this.pointers.set(e.pointerId, p);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is already gone (or synthetic): the control still works without capture.
    }
    if (p.kind === 'stick') this.stickTo(x, y);
    else this.buzz(BUZZ_PRESS);
    e.preventDefault();
  }

  private moveTo(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.kind === 'stick') this.stickTo(e.clientX, e.clientY);
    else if (p.kind === 'aim') {
      this.aim(p, e.clientX, e.clientY);
    } else if (p.kind === 'button') {
      // Off SPELL without waiting: the wheel opens at once, and the thumb is already pointing.
      if (p.since !== undefined && Math.hypot(e.clientX - this.holdAt.x, e.clientY - this.holdAt.y) >= WHEEL_FLICK) {
        const a = this.openWheel(e.pointerId);
        return this.aim(a, e.clientX, e.clientY);
      }
      if (p.since !== undefined) return;
      // Sliding: the button under the thumb takes over.
      const id = slideButton(this.visibleButtons(), p.id, e.clientX, e.clientY);
      if (id === p.id) return;
      this.settle(p);
      if (p.id) this.buttons.get(p.id)?.el.classList.remove('down');
      p.id = id;
      if (id) {
        p.since = this.begin(id).since;
        p.polls = 0;
        this.holdAt = { x: e.clientX, y: e.clientY };
        this.buzz(BUZZ_PRESS);
      }
    }
  }

  private up(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (p.kind === 'stick') this.restStick();
    else if (p.kind === 'aim') {
      this.buttons.get('spell')?.el.classList.remove('down');
      // Pointed at one: letting go takes it. Otherwise the wheel stays open.
      if (p.to && e.type === 'pointerup') this.flick = { to: p.to, n: 0 };
    } else if (p.kind === 'button') {
      if (e.type === 'pointerup') this.settle(p);
      if (p.id && !this.heldButton(p.id)) this.buttons.get(p.id)?.el.classList.remove('down');
    } else {
      const s = this.sys.get(p.id);
      s?.el.classList.remove('down');
      // Released on the icon: settings and full screen act on the way up (it counts as the user's gesture).
      if (s && e.type === 'pointerup') {
        const r = s.el.getBoundingClientRect();
        if (inRect({ x: r.left - 8, y: r.top - 8, w: r.width + 16, h: r.height + 16 }, e.clientX, e.clientY)) {
          if (p.id === 'settings') this.toggleSheet(true);
          else if (p.id === 'fullscreen') this.toggleFullscreen();
        }
      }
    }
  }

  private heldButton(id: ButtonId): boolean {
    for (const p of this.pointers.values()) if (p.kind === 'button' && p.id === id) return true;
    return false;
  }

  /** Where the thumb came down on SPELL, and the screen that is open. */
  private holdAt = { x: 0, y: 0 };
  private screen = 'none';
  private known = 0;
  /** Let go while pointing: the wheel takes it as soon as it is open (`n` = polls waited). */
  private flick: { to: Vec; n: number } | null = null;
  private now = (): number => performance.now() / 1000;

  /** A thumb comes down on a button. SPELL waits for the thumb when there is more than one: a tap casts, a hold opens the wheel. */
  private begin(id: ButtonId): { kind: 'button'; id: ButtonId; since?: number } {
    if (id !== 'spell' || this.mode !== 'play' || this.known < 2) {
      this.press(id);
      return { kind: 'button', id };
    }
    this.buttons.get(id)?.el.classList.add('down');
    return { kind: 'button', id, since: this.now() };
  }

  /** SPELL was held (or slid off): the wheel opens, and the thumb points from where it is. */
  private openWheel(pointer: number): Aim {
    const a: Aim = { kind: 'aim', ...this.holdAt, to: null };
    this.pointers.set(pointer, a);
    this.tapped.add('wheel');
    this.buzz(BUZZ_PRESS);
    return a;
  }

  /** Where the thumb points: away from where it came down, or, up on the game screen, from the middle of the wheel itself. */
  private aim(p: Aim, x: number, y: number): void {
    const c = this.layoutNow?.canvas;
    const on = c && inRect(c, x, y);
    const dx = on ? x - (c.x + (WHEEL_MID.x / VIEW_W) * c.w) : x - p.x;
    const dy = on ? y - (c.y + (WHEEL_MID.y / VIEW_H) * c.h) : y - p.y;
    const far = Math.hypot(dx, dy);
    // (A little under 1: this points, it is no step of a menu.)
    if (far >= WHEEL_SLIDE) p.to = { x: (dx / far) * 0.98, y: (dy / far) * 0.98 };
    // Back where it began: nothing is picked, the wheel stays open.
    else if (far < WHEEL_SLIDE * 0.6) p.to = null;
  }

  /** The thumb left SPELL before it became a hold: that was a cast. */
  private settle(p: Pointer): void {
    if (p.kind !== 'button' || p.since === undefined) return;
    p.since = undefined;
    if (p.id) this.press(p.id);
  }

  private press(id: ButtonId): void {
    const b = this.buttons.get(id);
    const spec = this.specs.find((s) => s.id === id);
    if (!b || !spec) return;
    b.el.classList.add('down');
    this.tapped.add(spec.action);
  }

  private stickTo(x: number, y: number): void {
    const L = this.layoutNow;
    if (!L) return;
    const s = stickState(this.stickBase.x, this.stickBase.y, x, y, L.stickR, STICK_DEADZONE);
    this.stickBase = { x: s.baseX, y: s.baseY };
    this.move = { x: s.x, y: s.y };
    this.stick.style.transform = `translate3d(${s.baseX - L.stickR}px, ${s.baseY - L.stickR}px, 0)`;
    // The knob travels a little over half the radius, so it stays inside the well and never hides the direction mark.
    this.knob.style.transform = `translate3d(${s.knobX * 0.58}px, ${s.knobY * 0.58}px, 0)`;
    this.stick.classList.toggle('pushed', s.octant >= 0);
    if (s.octant >= 0) this.dirMark.style.transform = `rotate(${s.octant * 45}deg)`;
  }

  private restStick(): void {
    const L = this.layoutNow;
    this.move = { x: 0, y: 0 };
    this.stick.classList.remove('live', 'pushed');
    this.knob.style.transform = '';
    if (L) {
      this.stickBase = { ...L.stickHome };
      this.stick.style.transform = `translate3d(${L.stickHome.x - L.stickR}px, ${L.stickHome.y - L.stickR}px, 0)`;
    }
  }

  private releaseAll(): void {
    this.pointers.clear();
    this.flick = null;
    this.tapped.clear();
    this.restStick();
    for (const e of this.root.querySelectorAll('.down')) e.classList.remove('down');
  }

  // -------------------------------------------------------------- game state

  private applySpecs(): void {
    this.root.dataset.mode = this.mode;
    for (const b of this.buttons.values()) {
      const spec = this.specs.find((s) => s.id === b.id) ?? null;
      b.spec = spec;
      b.el.classList.toggle('shown', spec !== null);
      if (!spec) {
        b.el.classList.remove('down', 'pulse');
        continue;
      }
      b.el.classList.toggle('locked', spec.locked);
      b.el.classList.toggle('pulse', spec.pulse && !spec.locked);
      if (spec.icon !== b.iconId) {
        b.iconId = spec.icon;
        drawIcon(b.icon, spec.icon, INK[b.id]);
      }
      if (spec.caption !== b.capText) {
        b.capText = spec.caption;
        paintLabel(b.cap, spec.caption, CAPTION);
      }
      this.sizeIcon(b);
    }
    // A thumb resting on a button that just went away must not keep pressing it.
    for (const p of this.pointers.values()) if (p.kind === 'button' && p.id && !this.specs.some((s) => s.id === p.id)) { p.id = null; p.since = undefined; }
  }

  /** The words under the menu button: in a scene it skips, so it says so. */
  private menuCap: HTMLCanvasElement | null = null;
  private menuSkips = false;

  private setCooldown(id: ButtonId, left: number, total?: number): void {
    const b = this.buttons.get(id);
    if (!b) return;
    if (total !== undefined) b.cdTotal = total;
    else if (left > b.cdTotal || left <= 0) b.cdTotal = Math.max(left, 0);
    const q = Math.round(cooldownFraction(left, b.cdTotal) * 48) / 48;
    if (q === b.cd) return;
    b.cd = q;
    b.el.style.setProperty('--cd', `${q * 360}deg`);
    b.el.classList.toggle('cooling', q > 0);
  }

  /** STRIKE: a ring round it fills while the spin attack rests (full: ready), and the key glows as light gathers. */
  private spinShown = '';
  private setSpin(left: number, charge: number): void {
    const fill = Math.round((1 - Math.min(1, left / SPIN.cd)) * 120) / 120;
    const glow = Math.round(charge * 20) / 20;
    const key = `${fill}|${glow}`;
    const e = this.buttons.get('melee')?.el;
    if (!e || key === this.spinShown) return;
    this.spinShown = key;
    e.style.setProperty('--spin', `${fill * 360}deg`);
    e.style.setProperty('--charge', String(glow));
    e.classList.toggle('resting', fill < 1);
    e.classList.toggle('charged', glow >= 1);
  }

  private echoLost = false;
  /** Once per rendered frame: keep the deck in step with the game. */
  sync(g: Game): void {
    if (!this.visible || this.faded) return;
    const playing = g.mode === 'play' && !g.script.active && g.ui.screen === 'none';
    // Looking for the thing in front of the hero walks every actor: a few times a second is plenty.
    if (this.frameNo++ % 6 === 0) {
      let facing = '';
      if (playing && g.first === null) {
        const a = g.facingActor();
        if (a) {
          facing = a.twin?.type ?? a.type;
          if ((a.type === 'chest' && a.frame === 1) || (a.type === 'door' && !a.solid) || (a.type === 'relic' && a.d.shown !== true) || (a.type === 'tablet' && a.state !== 'charged')) facing = '';
          else if (a.type === 'waystone' && !g.flags.has(`ws.${a.id}`)) facing = 'wake';
        }
        if (facing === '' && g.dog && Math.hypot(g.dog.x - g.p.x, g.dog.y - g.p.y) <= 22) facing = 'dog';
      }
      this.facing = facing;
      const tip = playing ? currentTip(g)?.id : undefined;
      this.teach = tip === 'wheel' ? 'spell' : tip === 'spin' ? 'melee' : '';
    }
    const d = g.script.dialog;
    const view: GameView = {
      mode: g.mode, script: g.script.active, dialog: d !== null, choice: d !== null && d.options !== null, cancel: d?.cancel !== undefined, screen: g.ui.screen,
      hasWand: g.flags.has('has_wand'), spell: g.save.spell, spells: g.save.progress.spells.length, facing: playing ? this.facing : '', teach: playing ? this.teach : '', swimming: g.p.swim,
    };
    const key = `${view.mode}|${view.script}|${view.dialog}|${view.choice}|${view.cancel}|${view.screen}|${view.hasWand}|${view.spell}|${view.spells}|${view.facing}|${view.teach}|${view.swimming}`;
    if (key !== this.viewKey) {
      this.viewKey = key;
      const skips = view.mode === 'play' && view.script && !view.choice;
      if (skips !== this.menuSkips && this.menuCap) {
        this.menuSkips = skips;
        paintLabel(this.menuCap, skips ? 'SKIP' : SYS_LABEL.pause[1], '#a79dba');
        const m = this.sys.get('pause');
        if (m) drawIcon(m.icon, skips ? 'skip' : 'pause', SYS_INK);
      }
      this.mode = deckMode(view);
      // Outside a running game the map and items have nothing to open: show them as unavailable.
      this.root.classList.toggle('no-game', view.mode !== 'play' && view.mode !== 'menu');
      this.specs = deckButtons(view);
      this.applySpecs();
    }
    this.screen = view.screen;
    this.known = view.spells ?? 0;
    if (this.mode === 'play') {
      this.setCooldown('spell', view.spell ? spellWait(g, view.spell) : 0, 1);
      this.setCooldown('dodge', g.p.dodgeCd);
      this.setCooldown('ranged', g.p.cd.ranged ?? 0);
      this.setSpin(g.p.cd.spin ?? 0, spinCharge(g.p));
    }
    // His echo has broken out there: the SPELL button gives a start.
    const lost = view.spell === 'echo' && g.echoBroke !== null && g.time - g.echoBroke.at < 0.35;
    if (lost !== this.echoLost) {
      this.echoLost = lost;
      this.buttons.get('spell')?.el.classList.toggle('jolted', lost);
      if (lost) this.buzz(18);
    }
    // A guardian falling is the biggest moment in the game: make the phone say so.
    const bossUp = g.boss !== null && !g.boss.dead;
    if (this.bossUp && !bossUp && g.map.id === this.bossMap && !g.p.dead && g.mode === 'play') this.buzz(BUZZ_BOSS);
    this.bossUp = bossUp;
    if (bossUp) this.bossMap = g.map.id;
  }

  // ------------------------------------------------------------ InputSource

  poll(): InputSample {
    let move = this.move;
    for (const [k, p] of this.pointers) {
      if (p.kind !== 'button' || p.since === undefined) continue;
      // (Pictures counted as well: on a phone that stutters, a tap must not turn into a hold.)
      p.polls = (p.polls ?? 0) + 1;
      if (this.now() - p.since < HOLD_FOR_WHEEL || p.polls < 8) continue;
      this.openWheel(k);
    }
    const held = new Set<Action>(this.tapped);
    if (this.flick) {
      move = this.flick.to;
      if (this.screen === 'wheel') held.add('interact');
      if (this.screen === 'wheel' || ++this.flick.n > 30) this.flick = null;
    }
    for (const p of this.pointers.values()) {
      if (p.kind === 'aim') move = p.to ?? { x: 0, y: 0 };
      else if (p.kind === 'button' && p.id && p.since === undefined) {
        const a = this.specs.find((s) => s.id === p.id)?.action;
        if (a) held.add(a);
      } else if (p.kind === 'sys') {
        const a = SYS_ACTION[p.id];
        if (a) held.add(a);
      }
    }
    this.tapped.clear();
    return { move, held };
  }

  reset(): void {
    this.releaseAll();
  }
}
