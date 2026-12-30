// Pure layout and input maths for the phone shell (no DOM, no game imports):
// where the screen, the system icons, the stick and the action buttons go for
// a given viewport, which buttons a game state shows, and the stick vector.
// touch.ts applies the result to the page; tests/touch.test.ts checks it.

import type { Action } from '../core/input';

export const VIEW_W = 160;
export const VIEW_H = 144;

export interface Rect { x: number; y: number; w: number; h: number }
export interface Insets { top: number; right: number; bottom: number; left: number }
export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

// ------------------------------------------------------------- settings

export type ControlSize = 'S' | 'M' | 'L';
export interface TouchSettings {
  size: ControlSize;
  /** Left-handed: stick on the right, buttons on the left. */
  lefty: boolean;
  captions: boolean;
  haptics: boolean;
  /** Opacity of the controls, 0.4 .. 1. */
  opacity: number;
}
export const DEFAULT_TOUCH_SETTINGS: TouchSettings = { size: 'M', lefty: false, captions: true, haptics: true, opacity: 1 };
export const TOUCH_SETTINGS_KEY = 'eoa.touch.v1';
export const OPACITY_STEPS = [0.5, 0.75, 1] as const;
const SIZE_FACTOR: Record<ControlSize, number> = { S: 0.88, M: 1, L: 1.14 };

/** Anything (old data, hand-edited JSON, null) -> valid settings. */
export function parseTouchSettings(raw: unknown): TouchSettings {
  const d = DEFAULT_TOUCH_SETTINGS;
  if (typeof raw !== 'object' || raw === null) return { ...d };
  const o = raw as Record<string, unknown>;
  const opacity = typeof o.opacity === 'number' && Number.isFinite(o.opacity) ? Math.min(1, Math.max(0.4, o.opacity)) : d.opacity;
  return {
    size: o.size === 'S' || o.size === 'M' || o.size === 'L' ? o.size : d.size,
    lefty: typeof o.lefty === 'boolean' ? o.lefty : d.lefty,
    captions: typeof o.captions === 'boolean' ? o.captions : d.captions,
    haptics: typeof o.haptics === 'boolean' ? o.haptics : d.haptics,
    opacity,
  };
}

// ---------------------------------------------------------------- layout

export type ButtonId = 'melee' | 'ranged' | 'spell' | 'dodge' | 'interact' | 'wheel' | 'confirm' | 'back';
export type SysId = 'pause' | 'map' | 'inventory' | 'fullscreen' | 'settings';
export const BUTTON_IDS: readonly ButtonId[] = ['melee', 'ranged', 'spell', 'dodge', 'interact', 'wheel', 'confirm', 'back'];
export const PLAY_BUTTONS: readonly ButtonId[] = ['melee', 'ranged', 'spell', 'dodge', 'interact', 'wheel'];
export const MENU_BUTTONS: readonly ButtonId[] = ['confirm', 'back', 'wheel'];
/** How long SPELL is held before the spell wheel opens (seconds). */
export const HOLD_FOR_WHEEL = 0.28;
/** How far the thumb slides from there to point at a spell (pixels). */
export const WHEEL_SLIDE = 16;
/** Sliding off this far (pixels) opens it at once, without the wait. */
export const WHEEL_FLICK = 24;
/** Middle of the wheel on the game screen (game pixels); ui.ts draws it there. */
export const WHEEL_MID = { x: VIEW_W / 2, y: 59 } as const;

export interface Circle { id: ButtonId; x: number; y: number; r: number }
export interface SysRect extends Rect { id: SysId }
export type ShellKind = 'desktop' | 'portrait' | 'landscape';

export interface ShellLayout {
  kind: ShellKind;
  /** CSS pixels per game pixel (always a whole number of device pixels). */
  scale: number;
  canvas: Rect;
  /** The bezel around the screen. */
  frame: Rect;
  /** Portrait only: the control deck under the screen. */
  deck: Rect | null;
  sys: SysRect[];
  /** Where a touch starts the stick. */
  stickZone: Rect | null;
  /** Resting place of the stick. */
  stickHome: { x: number; y: number };
  stickR: number;
  buttons: Circle[];
  /** Landscape on a very short screen: controls lie over the screen edges. */
  overlap: boolean;
  /** Size factor the controls were drawn with (1 = reference size). */
  factor: number;
  /** Portrait on a narrow phone: the screen runs edge to edge (no side bezel) because that buys a larger whole-pixel scale. */
  bleed?: boolean;
}

export interface LayoutOptions {
  touch: boolean;
  dpr?: number;
  insets?: Insets;
  settings?: TouchSettings;
  /** System icons to place, in order (fullscreen is left out where unsupported). */
  sys?: readonly SysId[];
  /** Device pixels per game pixel should be a multiple of this (the hi-res UI grid). */
  unit?: number;
}

export const MIN_TARGET = 44;
const BEZEL = 6;
const SYS = 44;
const SYS_GAP = 6;
/** Reference cluster (factor 1): HIT in the middle of an arc of four. */
const R = { melee: 38, ranged: 30, spell: 29, dodge: 28, interact: 27, wheel: 27, confirm: 50, back: 33 } as const;
const ARC_GAP = 10;
/** Angles (degrees, 0 = towards the outer edge, counter-clockwise) around HIT. */
const ARC: [Exclude<ButtonId, 'melee' | 'wheel' | 'confirm' | 'back'>, number][] = [['dodge', 208], ['ranged', 158], ['spell', 108], ['interact', 58]];
/** HIT centre measured from the outer bottom corner of the cluster box. */
const HIT_X = 77;
const HIT_Y = 74;
export const CLUSTER_W = 188;
export const CLUSTER_H = 192;
/** ZOOM (on the map) sits outside the arc. */
const WHEEL_AT = { deg: 133, dist: 124 } as const;
const STICK_R = 56;
/** Smallest factor that keeps the smallest button at 44 px. */
const MIN_FACTOR = MIN_TARGET / 2 / R.interact;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Largest scale <= fit that maps every game pixel to a whole number of device
 * pixels. `unit` is the hi-res UI grid (UI_SCALE): a multiple of it keeps the
 * fine menu text perfectly even, so that is preferred whenever it costs under
 * a tenth of the size (always, with `strict`: desktop screens have room).
 */
export function snapScale(fit: number, dpr: number, unit = 1, strict = false): number {
  const k = Math.max(1, Math.floor(fit * dpr + 1e-6));
  const even = k - (k % unit);
  if (even !== k && even >= unit && (strict || even / k >= 0.9)) return even / dpr;
  return k / dpr;
}

/** Button circles for a cluster whose outer bottom corner is (ox, oy); dir = -1 when it sits on the right. */
function cluster(ox: number, oy: number, dir: 1 | -1, f: number): Circle[] {
  const hx = ox + dir * HIT_X * f;
  const hy = oy - HIT_Y * f;
  const out: Circle[] = [{ id: 'melee', x: hx, y: hy, r: R.melee * f }];
  for (const [id, deg] of ARC) {
    const a = (deg * Math.PI) / 180;
    const dist = (R.melee + ARC_GAP + R[id]) * f;
    // deg is measured with 0 pointing at the outer edge, so mirror x by dir.
    out.push({ id, x: hx - dir * Math.cos(a) * dist, y: hy - Math.sin(a) * dist, r: R[id] * f });
  }
  const wa = (WHEEL_AT.deg * Math.PI) / 180;
  out.push({ id: 'wheel', x: hx - dir * Math.cos(wa) * WHEEL_AT.dist * f, y: hy - Math.sin(wa) * WHEEL_AT.dist * f, r: R.wheel * f });
  // Dialogue / menus: one big confirm under the thumb, BACK down and inwards from it.
  const cx = ox + dir * 62 * f;
  const cy = oy - 100 * f;
  out.push({ id: 'confirm', x: cx, y: cy, r: R.confirm * f });
  out.push({ id: 'back', x: cx + dir * 76 * f, y: cy + 54 * f, r: R.back * f });
  return out;
}

export function computeLayout(vw: number, vh: number, opts: LayoutOptions): ShellLayout {
  const dpr = opts.dpr !== undefined && opts.dpr > 0 ? opts.dpr : 1;
  const ins = opts.insets ?? NO_INSETS;
  const set = opts.settings ?? DEFAULT_TOUCH_SETTINGS;
  const sysIds = opts.sys ?? ['pause', 'map', 'inventory', 'fullscreen', 'settings'];
  const unit = opts.unit !== undefined && opts.unit >= 1 ? Math.floor(opts.unit) : 1;
  const px = (v: number): number => Math.round(v * dpr) / dpr;
  const place = (scale: number, cx: number, top: number): { canvas: Rect; frame: Rect } => {
    const w = VIEW_W * scale;
    const h = VIEW_H * scale;
    const canvas = { x: px(cx - w / 2), y: px(top), w, h };
    return { canvas, frame: { x: canvas.x - BEZEL, y: canvas.y - BEZEL, w: w + BEZEL * 2, h: h + BEZEL * 2 } };
  };
  const left = ins.left;
  const right = vw - ins.right;
  const top = ins.top;
  const bottom = vh - ins.bottom;
  const iw = right - left;
  const ih = bottom - top;

  if (!opts.touch) {
    // Desktop: the screen alone, centred, with room for the key hint under it.
    const hint = ih > 420 ? 58 : 0;
    const fit = Math.min((iw - 2 * (BEZEL + 10)) / VIEW_W, (ih - 2 * (BEZEL + 10) - hint) / VIEW_H);
    // A whole multiple of the UI grid wherever there is room for 2x. In a window too small for that, any
    // whole number of device pixels is taken instead (1.5x on a 2x display) rather than dropping to 1x.
    const even = snapScale(fit, dpr, unit, true);
    const scale = even < 2 ? Math.max(even, snapScale(fit, dpr, unit)) : even;
    const p = place(scale, left + iw / 2, top + (ih - hint - VIEW_H * scale) / 2);
    return { kind: 'desktop', scale, ...p, deck: null, sys: [], stickZone: null, stickHome: { x: 0, y: 0 }, stickR: 0, buttons: [], overlap: false, factor: 1 };
  }

  const sizeF = SIZE_FACTOR[set.size];
  const tablet = Math.min(vw, vh) >= 600;
  const maxF = (tablet ? 1.3 : 1.15) * sizeF;
  const minF = Math.max(MIN_FACTOR, MIN_FACTOR * sizeF);
  const dir: 1 | -1 = set.lefty ? 1 : -1; // which way "inwards" points from the cluster's outer corner
  const sysSize = tablet ? 52 : SYS;

  if (vw <= vh * 1.2) {
    // ---- Portrait: screen on top, icon row, then the control deck.
    // The deck starts right under the screen; its top shelf carries the icon row.
    const shelf = sysSize + 18;
    const topPad = 6;
    // (On the smallest phones the screen comes first: large buttons give way, see `room`.)
    const deckMin = 184 * minF + 12;
    const fitH = (ih - topPad - 2 * BEZEL - 8 - shelf - deckMin) / VIEW_H;
    const framed = snapScale(Math.min((iw - 2 * (BEZEL + 2)) / VIEW_W, fitH), dpr, unit);
    // Narrow phones (320, 375 and 430 wide ...) gain a whole step of screen size by giving up the side bezel.
    const edge2edge = snapScale(Math.min(iw / VIEW_W, fitH), dpr, unit);
    const bleed = edge2edge > framed + 1e-9;
    const scale = bleed ? edge2edge : framed;
    const p = place(scale, left + iw / 2, top + topPad + BEZEL);
    if (bleed) {
      // The bezel is a band above and below: it ends at the edges of the page.
      const fx = Math.max(0, p.frame.x);
      p.frame.w = Math.min(vw, p.frame.x + p.frame.w) - fx;
      p.frame.x = fx;
    }
    const deck: Rect = { x: 0, y: p.frame.y + p.frame.h + 8, w: vw, h: vh - (p.frame.y + p.frame.h + 8) };
    const rowY = deck.y + 9;
    const ctrlTop = deck.y + shelf;
    const deckH = bottom - ctrlTop;
    // Icon row: game screens on one side, system on the other, aligned with the frame (or the safe area).
    const rowL = Math.max(left + 8, Math.min(p.frame.x, left + iw / 2 - 170));
    const rowR = Math.min(right - 8, Math.max(p.frame.x + p.frame.w, left + iw / 2 + 170));
    const game = sysIds.filter((s) => s !== 'fullscreen' && s !== 'settings');
    const util = sysIds.filter((s) => s === 'fullscreen' || s === 'settings');
    const gap = clamp((rowR - rowL - sysIds.length * sysSize) / Math.max(1, sysIds.length), 2, 10);
    const sys: SysRect[] = [];
    game.forEach((id, i) => sys.push({ id, x: rowL + i * (sysSize + gap), y: rowY, w: sysSize, h: sysSize }));
    util.forEach((id, i) => sys.push({ id, x: rowR - (util.length - i) * sysSize - (util.length - 1 - i) * gap, y: rowY, w: sysSize, h: sysSize }));

    // (However large he wants them, they stay on the deck.)
    const room = Math.max(MIN_FACTOR, (deckH - 4) / CLUSTER_H);
    const f = clamp(Math.min(iw / 340, (deckH - 12) / CLUSTER_H, (iw - 124) / CLUSTER_W) * sizeF, Math.min(minF, room), Math.min(maxF, room));
    // Float the cluster a little below the middle of the deck: where thumbs rest.
    const spare = Math.max(0, deckH - CLUSTER_H * f);
    const oy = bottom - Math.min(spare * 0.42, 150);
    const ox = set.lefty ? left : right;
    const buttons = cluster(ox, oy, dir, f);
    const edge = CLUSTER_W * f;
    const stickZone: Rect = set.lefty ? { x: left + edge, y: ctrlTop, w: vw - left - edge, h: vh - ctrlTop } : { x: 0, y: ctrlTop, w: left + iw - edge, h: vh - ctrlTop };
    const stickR = Math.min(STICK_R * f, (iw - edge - 10) / 2);
    // In the middle of its zone on a phone; on a tablet near the edge, where the thumb is.
    const fromEdge = Math.min((iw - edge) / 2, stickR + 44);
    const stickHome = { x: set.lefty ? right - fromEdge : left + fromEdge, y: Math.min(bottom - stickR - 10, oy - HIT_Y * f - 6 * f) };
    return { kind: 'portrait', scale, ...p, deck, sys, stickZone, stickHome, stickR, buttons, overlap: false, factor: f, bleed };
  }

  // ---- Landscape: screen in the middle, controls in the gutters beside it.
  const fitH = (ih - 2 * (BEZEL + 2)) / VIEW_H;
  const fitW = (iw - 2 * (BEZEL + 2)) / VIEW_W;
  const s0 = snapScale(Math.min(fitH, fitW), dpr, unit);
  const gutterOf = (s: number): number => (vw - VIEW_W * s) / 2 - BEZEL - Math.max(ins.left, ins.right) - 4;
  const baseF = clamp(Math.min(ih / 330, (ih - sysSize - 14) / CLUSTER_H) * sizeF, minF, maxF);
  let scale = s0;
  // Room is what it is beside the screen: here the size setting can only ask, so the floor is the 44 px minimum.
  const need = CLUSTER_W * MIN_FACTOR - 6;
  let overlap = gutterOf(s0) < need;
  if (overlap) {
    // Give up a little screen (never more than a fifth) if that clears the controls.
    for (let k = Math.round(s0 * dpr) - 1; k >= 1 && k / dpr >= s0 * 0.8 - 1e-9; k--) {
      if (gutterOf(k / dpr) >= need) {
        scale = k / dpr;
        overlap = false;
        break;
      }
    }
  }
  // Still too tight: slide the screen towards the stick, which needs less room than the buttons.
  const stickNeed = STICK_R * MIN_FACTOR * 1.7 + 14;
  const shift = overlap ? Math.max(0, Math.min(need - gutterOf(scale), gutterOf(scale) - stickNeed)) : 0;
  const p = place(scale, vw / 2 + (set.lefty ? shift : -shift), top + (ih - VIEW_H * scale) / 2);
  const gutter = gutterOf(scale) + (overlap ? shift : 0);
  if (overlap && gutter >= need) overlap = false;
  const f = overlap ? MIN_FACTOR : clamp(Math.min(baseF, gutter / CLUSTER_W), MIN_FACTOR, maxF);
  // Hold the cluster a touch above the bottom edge on tall (tablet) screens.
  const spare = Math.max(0, ih - sysSize - 14 - CLUSTER_H * f);
  const oy = bottom - Math.min(spare * 0.35, 120);
  const buttons = cluster(set.lefty ? left : right, oy, dir, f);
  // System icons in the top corners: game screens outside the stick side, wrapped to the gutter width.
  // Each side wraps to the room it really has (the screen may have slid towards the stick).
  const fitRow = (room: number): number => clamp(Math.floor((room - 6 - 4 + SYS_GAP) / (sysSize + SYS_GAP)), 1, 3);
  const perRowL = fitRow(p.frame.x - left);
  const perRowR = fitRow(right - (p.frame.x + p.frame.w));
  const sideA: SysId[] = sysIds.filter((s) => s === 'pause' || s === 'settings' || s === 'fullscreen');
  const sideB = sysIds.filter((s) => !sideA.includes(s));
  const sys: SysRect[] = [];
  sideA.forEach((id, i) => sys.push({ id, x: left + 6 + (i % perRowL) * (sysSize + SYS_GAP), y: top + 6 + Math.floor(i / perRowL) * (sysSize + SYS_GAP), w: sysSize, h: sysSize }));
  sideB.forEach((id, i) => sys.push({ id, x: right - 6 - sysSize - (i % perRowR) * (sysSize + SYS_GAP), y: top + 6 + Math.floor(i / perRowR) * (sysSize + SYS_GAP), w: sysSize, h: sysSize }));
  const stickSideRows = set.lefty ? Math.ceil(sideB.length / perRowR) : Math.ceil(sideA.length / perRowL);
  const zoneTop = top + 6 + stickSideRows * (sysSize + SYS_GAP);
  // The stick owns the whole gutter on its side (never the screen: menus are tapped there).
  const zoneW = set.lefty ? vw - (p.frame.x + p.frame.w) : p.frame.x;
  const stickZone: Rect = { x: set.lefty ? vw - zoneW : 0, y: zoneTop, w: zoneW, h: vh - zoneTop };
  const stickGutter = Math.max(40, gutterOf(scale) - shift);
  const stickR = Math.max(MIN_TARGET / 2, Math.min(STICK_R * f, (stickGutter - 8) / 2, (bottom - zoneTop - 12) / 2));
  const fromEdge = Math.min(Math.max(stickGutter / 2, stickR + 4), stickR + 30 * f);
  const stickHome = { x: set.lefty ? right - fromEdge : left + fromEdge, y: Math.min(bottom - stickR - 10, oy - HIT_Y * f) };
  return { kind: 'landscape', scale, ...p, deck: null, sys, stickZone, stickHome, stickR, buttons, overlap, factor: f };
}

// ------------------------------------------------------------ hit tests

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

/**
 * The button under a touch: the one whose edge is nearest, allowing `slop`
 * pixels outside the circle so a thumb that lands slightly off still counts.
 */
export function hitButton(buttons: readonly Circle[], x: number, y: number, slop = 10): ButtonId | null {
  let best: ButtonId | null = null;
  let bestD = slop;
  for (const b of buttons) {
    const d = Math.hypot(x - b.x, y - b.y) - b.r;
    if (d <= bestD) {
      bestD = d;
      best = b.id;
    }
  }
  return best;
}

/**
 * Sliding between buttons: the held button keeps the thumb until it has
 * clearly left it (`hold` pixels), then whatever is under the thumb takes over.
 */
export function slideButton(buttons: readonly Circle[], current: ButtonId | null, x: number, y: number, hold = 8): ButtonId | null {
  const cur = current === null ? undefined : buttons.find((b) => b.id === current);
  const under = hitButton(buttons, x, y, 0);
  if (under !== null && under !== current) return under;
  if (cur && Math.hypot(x - cur.x, y - cur.y) <= cur.r + hold) return current;
  return hitButton(buttons, x, y, hold);
}

// ----------------------------------------------------------------- stick

export interface StickState {
  /** Movement, length 0..1, after the dead zone. */
  x: number;
  y: number;
  /** Knob offset from the base centre in pixels (never past the rim). */
  knobX: number;
  knobY: number;
  /** New base centre: the base trails a thumb that travels past the rim. */
  baseX: number;
  baseY: number;
  /** 0 = right, 1 = down-right ... 7 = up-right (screen coords); -1 inside the dead zone. */
  octant: number;
}

export function stickState(baseX: number, baseY: number, px: number, py: number, radius: number, deadzone: number): StickState {
  let dx = px - baseX;
  let dy = py - baseY;
  const len = Math.hypot(dx, dy);
  if (len > radius && len > 0) {
    // Drag the base along so reversing direction is always a short move.
    const over = len - radius;
    baseX += (dx / len) * over;
    baseY += (dy / len) * over;
    dx = (dx / len) * radius;
    dy = (dy / len) * radius;
  }
  const n = radius > 0 ? Math.min(1, Math.hypot(dx, dy) / radius) : 0;
  if (n <= deadzone || !Number.isFinite(n)) return { x: 0, y: 0, knobX: dx, knobY: dy, baseX, baseY, octant: -1 };
  const scaled = (n - deadzone) / (1 - deadzone);
  const ux = dx / (n * radius);
  const uy = dy / (n * radius);
  const octant = ((Math.round(Math.atan2(uy, ux) / (Math.PI / 4)) % 8) + 8) % 8;
  return { x: ux * scaled, y: uy * scaled, knobX: dx, knobY: dy, baseX, baseY, octant };
}

/** Keep a freshly placed stick base fully inside its zone. */
export function clampStickBase(zone: Rect, x: number, y: number, radius: number): { x: number; y: number } {
  const cx = zone.w >= radius * 2 ? clamp(x, zone.x + radius, zone.x + zone.w - radius) : zone.x + zone.w / 2;
  const cy = zone.h >= radius * 2 ? clamp(y, zone.y + radius, zone.y + zone.h - radius) : zone.y + zone.h / 2;
  return { x: cx, y: cy };
}

// ---------------------------------------------------- buttons per state

export type DeckMode = 'play' | 'talk' | 'menu';
export interface GameView {
  /** Game.mode */
  mode: string;
  /** A cutscene / dialogue is running. */
  script: boolean;
  /** A dialogue box is open; `choice` when it asks a question. */
  dialog: boolean;
  choice: boolean;
  /** The open question can be left with Back (ScriptRunner dialog.cancel). */
  cancel?: boolean;
  /** UI screen id ('none' while playing). */
  screen: string;
  hasWand: boolean;
  spell: string | null;
  /** How many spells he knows. */
  spells?: number;
  /** Type of the entity the hero faces ('' = nothing; 'dog' for the companion). */
  facing: string;
  /** The button a prompt is about right now. */
  teach?: ButtonId | '';
  swimming: boolean;
}

export interface ButtonSpec {
  id: ButtonId;
  action: Action;
  icon: string;
  caption: string;
  /** Shown but unusable (dimmed, padlock). */
  locked: boolean;
  /** Draw attention to it (something can be interacted with). */
  pulse: boolean;
}

/**
 * Does the WHEEL key do anything now? It needs a spell to show; behind a menu it only works in the
 * wheel itself (next spell) and on the map (zoom).
 */
export function wheelWorks(v: Pick<GameView, 'mode' | 'screen'>, spells: number): boolean {
  if (v.mode !== 'play' && v.screen === 'map') return true;
  return spells > 0 && (v.mode === 'play' || v.screen === 'wheel');
}

export function deckMode(v: GameView): DeckMode {
  if (v.mode !== 'play' || v.screen !== 'none') return 'menu';
  return v.script ? 'talk' : 'play';
}

const ACT: Record<string, [icon: string, caption: string]> = {
  npc: ['talk', 'TALK'], dog: ['paw', 'PET'], sign: ['look', 'LOOK'], chest: ['chest', 'OPEN'], door: ['key', 'OPEN'], relic: ['gem', 'TAKE'],
  obstacle: ['look', 'LOOK'], waystone: ['travel', 'TRAVEL'], wake: ['travel', 'WAKE'], fishing: ['fish', 'FISH'], rest: ['rest', 'REST'], tablet: ['hand', 'TOUCH'], boss: ['talk', 'TALK'], transition: ['enter', 'ENTER'],
};

/** What the ACT button offers for the thing in front of the hero. */
export function actFor(facing: string): { icon: string; caption: string; active: boolean } {
  const a = ACT[facing];
  return a ? { icon: a[0], caption: a[1], active: true } : { icon: 'hand', caption: 'ACT', active: facing !== '' };
}

/** The buttons the deck shows for a game state, most important first. */
export function deckButtons(v: GameView): ButtonSpec[] {
  const mode = deckMode(v);
  const b = (id: ButtonId, action: Action, icon: string, caption: string, locked = false, pulse = false): ButtonSpec => ({ id, action, icon, caption, locked, pulse });
  if (mode === 'menu') {
    const out = [b('confirm', 'interact', 'check', v.screen === 'fishing' ? 'REEL' : v.screen === 'map' ? 'PIN' : v.screen === 'help' ? 'NEXT' : v.screen === 'name' ? 'PICK' : 'OK')];
    if (v.screen === 'map') out.push(b('wheel', 'wheel', 'look', 'ZOOM'));
    // The title screen and the game-over screen have nowhere to go back to.
    if (v.screen !== 'title' && v.screen !== 'gameover' && v.screen !== 'credits') out.push(b('back', 'dodge', 'back', 'BACK'));
    else if (v.screen === 'credits') out.push(b('back', 'pause', 'skip', 'SKIP'));
    return out;
  }
  if (mode === 'talk') {
    // Pause skips a cutscene; a question has to be answered unless it can be declined with Back.
    const out = [b('confirm', 'interact', v.dialog ? (v.choice ? 'check' : 'next') : 'wait', v.dialog ? (v.choice ? 'CHOOSE' : 'NEXT') : '', !v.dialog, v.dialog)];
    if (!v.choice) out.push(b('back', 'pause', 'skip', 'SKIP'));
    else if (v.cancel) out.push(b('back', 'dodge', 'back', 'BACK'));
    return out;
  }
  const act = actFor(v.facing);
  const wandBusy = !v.hasWand || v.swimming;
  const out = [
    b('melee', 'melee', 'wand', 'STRIKE', wandBusy, v.teach === 'melee'),
    b('ranged', 'ranged', 'bolt', 'SHOT', wandBusy),
    b('dodge', 'dodge', 'roll', 'DODGE', v.swimming),
    b('interact', 'interact', act.icon, act.caption, false, act.active),
  ];
  // No spell slot until there is a wand AND a spell to put in it.
  if (v.hasWand && v.spell !== null) out.splice(2, 0, b('spell', 'spell', `spell:${v.spell}`, 'SPELL', v.swimming, v.teach === 'spell'));
  return out;
}

/** Fraction of a cooldown left (0 = ready), given the largest value seen since it started. */
export function cooldownFraction(left: number, total: number): number {
  if (!(left > 0) || !(total > 0)) return 0;
  return Math.min(1, left / total);
}
