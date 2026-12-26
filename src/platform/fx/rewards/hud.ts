// The interface answers: a heart that is lost cracks and falls apart, the
// last one beats, what flies in makes its counter hop, another spell drops
// into its slot, a card comes to meet the find, a menu unfolds. Everything
// is over in a fifth of a second and nothing waits for it. Called from
// hud.ts, one line each; without listeners (g.events === null) the old
// pictures come back.

import { UI_SCALE, VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import type { Draw } from '../../../game/types';
import type { SpriteOpts } from '../../art';
import { drawSprite, spriteSize } from '../../art';
import type { Dialog } from '../../../game/script';
import { fishOnItsWay } from './fishing';
import { overlay } from '../core';
import { inkOf } from '../palette';
import { fxFrames, fxImage, fxSize } from '../sprites';
import { HEART_H, HEART_W, rampOf } from './art';
import { dialogLayout, panel, THEME as T } from '../../../game/uikit';
import { SPELL_ORDER } from '../../../game/data';
import { iconOf } from './finds';
import { CARD_X, CARD_Y, COUNTER, heartAt, hudUp, onScreen, rewards, SLOT, type Slot } from './state';

const live = (g: Game): boolean => g.events !== null;

// ------------------------------------------------------------------ arrivals
const beat: Record<Slot, number> = { crowns: -9, keys: -9, hearts: -9, spell: -9 };
const paid = { crowns: -9, keys: -9 };
function arrivals(g: Game, now: number): void {
  const list = rewards(g).arrived;
  // (A stream of coins: one hop after the other, not one long one.)
  for (const a of list) if (now - beat[a.slot] > 0.12 || now < beat[a.slot]) beat[a.slot] = now;
  list.length = 0;
}
/** How a counter moves right now: pixels up. */
export function hop(g: Game, slot: 'crowns' | 'keys', now: number): number {
  if (!live(g)) return 0;
  arrivals(g, now);
  // (What goes out makes it dip.)
  const out = now - paid[slot];
  if (out >= 0 && out < 0.1) return -1;
  const t = now - beat[slot];
  return t < 0 || t > 0.12 ? 0 : t < 0.05 ? 2 : t < 0.09 ? 1 : -0.5;
}
/** The number waits until the first coin is there. */
export const counting = (g: Game): boolean => !live(g) || (g.feel.tick >= rewards(g).purseAt && !fishOnItsWay(g));
/** The number on a counter has changed by itself: up, it hops; down, it dips and pales. */
export function bump(slot: 'crowns' | 'keys', now: number, by: number): void {
  if (by < 0) paid[slot] = now;
  else if (slot === 'keys') beat[slot] = now;
}
/** The colour of a number that is going down, or null. */
export const spending = (g: Game, slot: 'crowns' | 'keys', now: number): string | null => (live(g) && now - paid[slot] >= 0 && now - paid[slot] < 0.3 ? '#c9a06a' : null);
/** Keys and hearts as the interface shows them: without what is still on its way. */
export const shownKeys = (g: Game, n: number): number => (live(g) ? Math.min(n, rewards(g).held.keys?.n ?? n) : n);
export function shownHearts(g: Game, hp: number, max: number): { hp: number; max: number } {
  const h = live(g) && !g.p.dead ? rewards(g).held.hearts : null;
  return h ? { hp: Math.min(hp, h.hp), max: h.max } : { hp, max };
}
/** The spell in the slot: a new one gets there by itself. `room`: the slot can be seen. */
export function shownSpell(g: Game, spell: string | null, room: boolean): string | null {
  if (!live(g)) return spell;
  const rw = rewards(g);
  rw.slotShown = room;
  const w = rw.held.spell;
  return w && w.id === spell ? w.was || null : spell;
}
const typed = { dialog: null as Dialog | null, page: 0, shown: 0, pressed: false };
/** Has the player pressed on? Then the words stand there all at once. (Written out by themselves they grow a few letters a frame.) */
function pressedOn(dl: Dialog): boolean {
  if (typed.dialog !== dl || typed.page !== dl.page) {
    typed.dialog = dl;
    typed.page = dl.page;
    typed.shown = Math.min(dl.shown, 12);
    typed.pressed = false;
  }
  if (dl.shown - typed.shown > 6) typed.pressed = true;
  typed.shown = dl.shown;
  return typed.pressed;
}
/** Plain words that wait for what they tell of; whoever presses on reads them at once. */
export function hushed(g: Game): boolean {
  const dl = g.script.dialog;
  if (!dl || !live(g) || dl.item) return false;
  const h = rewards(g).hush;
  if (g.feel.tick >= h.until) return false;
  h.dialog ??= dl;
  return h.dialog === dl && !pressedOn(dl);
}

// -------------------------------------------------------------------- hearts
interface Shard { x: number; y: number; vx: number; side: 0 | 1; at: number }
const row = { g: null as Game | null, hp: -1, max: -1, shards: [] as Shard[], gained: { from: 0, to: 0, at: -9 }, grown: -9 };
const CRACK = 0.1;
const FALL = 0.24;
/** Once a frame, before the row is drawn. */
export function watchHearts(g: Game, hp: number, max: number, now: number, at: (i: number) => { x: number; y: number }): void {
  if (!live(g)) return;
  if (row.g !== g || row.hp < 0) {
    row.g = g;
    row.shards.length = 0;
    row.gained.at = row.grown = -9;
    row.hp = hp;
    row.max = max;
  }
  if (hp < row.hp) {
    // Every heart that lost something: the broken half (or both) falls out of the row.
    for (let half = hp; half < row.hp && row.shards.length < 16; half++) {
      const p = at(Math.floor(half / 2));
      const side = (half % 2) as 0 | 1;
      row.shards.push({ x: p.x + side * 4, y: p.y, vx: side ? 14 : -14, side, at: now + CRACK });
    }
  } else if (hp > row.hp) row.gained = { from: Math.floor(row.hp / 2), to: Math.ceil(hp / 2), at: now };
  if (max > row.max) row.grown = now;
  row.hp = hp;
  row.max = max;
}
const pose: SpriteOpts = {};
/** One heart of the row. `frame` as in the sprite: 0 whole, 1 half, 2 empty. */
export function drawHeart(d: Draw, g: Game, i: number, x: number, y: number, frame: number, now: number): void {
  pose.flash = false;
  pose.grow = undefined;
  if (live(g)) {
    const calm = g.save.settings.reduceFlash;
    const low = row.hp > 0 && row.hp <= 2 && row.max > 1 && frame < 2;
    if (low) {
      // It beats: two thumps and a rest. Nothing blinks.
      const t = (now * 1.15) % 1;
      if (t < 0.12) pose.grow = [4, 4];
      else if (t > 0.2 && t < 0.32) pose.grow = [4, 4];
      else if (t < 0.36) pose.grow = [2, 2];
    }
    const gain = row.gained;
    const since = now - gain.at - (i - gain.from) * 0.1;
    if (frame < 2 && i >= gain.from && i < gain.to && since < 0.22) {
      if (since < 0) frame = 2;
      else {
        pose.grow = since < 0.1 ? [1, 1] : since < 0.16 ? [2, 2] : [-1, -1];
        pose.flash = since < 0.06 && !calm;
      }
    }
    // (A piece has joined: the last heart feels it.)
    if (i === row.max - 1 && now - beat.hearts >= 0 && now - beat.hearts < 0.12 && !pose.grow) pose.grow = [2, 2];
    if (i === row.max - 1 && now - row.grown < 0.9) {
      const t = now - row.grown;
      pose.grow = t < 0.12 ? [4, 4] : t < 0.24 ? [2, 2] : t < 0.36 ? [-1, -1] : pose.grow;
      const r = 5 + Math.min(1, t / 0.4) * 9;
      if (t < 0.5) for (let k = 0; k < 8; k++) d.rect(x + 3.5 + Math.cos((k * Math.PI) / 4) * r, y + 3 + Math.sin((k * Math.PI) / 4) * r, t < 0.25 ? 2 : 1, t < 0.25 ? 2 : 1, k % 2 ? '#ff8fa8' : '#ffe0e8');
    }
  }
  const up = pose.grow ? Math.ceil(pose.grow[1] / 2) : 0;
  d.sprite('heart', frame, x, y + up, pose);
}
/** The pieces that fall, over the row. */
export function drawShards(d: Draw, now: number): void {
  for (let i = 0; i < row.shards.length; i++) {
    const s = row.shards[i]!;
    const t = now - s.at;
    if (t > FALL || t < -1) {
      row.shards.splice(i--, 1);
      continue;
    }
    const crop = [s.side * 4, 0, 4, 8] as const;
    if (t < 0) {
      // Still in its place, white, a crack down the middle.
      d.sprite('heart', 0, s.x, s.y, { crop, flash: t < -CRACK / 2 });
      d.rect(s.x + (s.side ? 0 : 3.5), s.y + 1, 0.5, 2, '#1f1a24');
      d.rect(s.x + (s.side ? 0.5 : 3), s.y + 3, 0.5, 2, '#1f1a24');
      continue;
    }
    if (t > FALL * 0.6 && Math.floor(t * 30) % 2 === 0) continue;
    d.sprite('heart', 0, s.x + s.vx * t, s.y - 16 * t + 240 * t * t, { crop });
  }
}

// ---------------------------------------------------------------- the spell slot
const slot = { spell: '', was: '', at: -9 };
/** The readied spell in its frame: another one drops in from above and pushes the old one out. */
export function drawSlot(d: Draw, g: Game, spell: string, x: number, y: number, now: number, ready: number): void {
  if (slot.spell !== spell) {
    slot.was = slot.spell;
    slot.spell = spell;
    slot.at = now;
  }
  const t = live(g) ? now - slot.at : 9;
  const IN = 0.12;
  if (t < IN && slot.was !== '') {
    const o = Math.round((1 - (1 - t / IN) ** 2) * 16);
    if (o < 16) d.sprite(`icon:spell_${slot.was}`, 0, x, y + o, { crop: [0, 0, 16, 16 - o] });
    if (o > 0) d.sprite(`icon:spell_${spell}`, 0, x, y, { crop: [0, 16 - o, 16, o] });
  } else d.sprite(`icon:spell_${spell}`, 0, x, y, { flash: t < IN + 0.04 });
  if (t >= IN && t < 0.3) {
    // The frame wears its colour for a moment.
    const r = rampOf(`spell:${spell}`);
    const c = inkOf(r[t < 0.2 ? 1 : 2]!);
    for (const [a, b, w, h] of [[0, -1, 16, 1], [0, 16, 16, 1], [-1, 0, 1, 16], [16, 0, 1, 16]] as const) d.rect(x + a, y + b, w, h, c);
  }
  if (live(g) && ready >= 0 && ready < 0.16) {
    // Ready again: a glint runs over it once.
    const o = Math.floor((ready / 0.16) * 26) - 6;
    for (let j = 0; j < 16; j += 1) {
      const a = Math.max(0, o - j / 2);
      const b = Math.min(16, o - j / 2 + 3);
      if (b > a) d.rect(x + a, y + j, b - a, 1, '#ffffff', 0.75);
    }
  }
}

// ------------------------------------------------------------------ item cards
const card = { g: null as Game | null, dialog: null as Dialog | null, at: -9, joined: false };
const fold = { spec: '', lines: 1, at: -9 };
/** The fold of a card that is put away (seconds). */
const FOLD = 0.085;
/** Seconds the card of a find has been up; below 0: the find itself is still on its way, draw nothing yet. */
export function cardAge(g: Game, now: number): number {
  const dl = g.script.dialog;
  if (!dl || !live(g)) return 9;
  const rw = rewards(g);
  const h = rw.hold;
  if (h && h.spec === dl.item && card.dialog !== dl) {
    if (g.feel.tick < h.until && !pressedOn(dl)) return -1;
  }
  if (card.dialog !== dl) {
    card.g = g;
    card.dialog = dl;
    card.at = now;
    card.joined = false;
    rw.hold = null;
    rw.flyers = rw.flyers.filter((f) => f.to !== 'card');
  }
  return now - card.at;
}
/** Called first of all: a card that has just been closed folds up, and the thing goes where it lives. */
export function cardLeaves(d: Draw, g: Game, now: number): void {
  if (!live(g)) return;
  if (card.dialog && g.script.dialog !== card.dialog) {
    const spec = card.dialog.item ?? '';
    const here = card.g === g;
    card.dialog = null;
    if (!here) return;
    fold.spec = spec;
    fold.at = now;
    home(g, spec);
  }
  const k = (now - fold.at) / FOLD;
  if (k < 0 || k >= 1 || g.script.dialog) return;
  const { box } = dialogLayout(false, 1, 0, true);
  const h = Math.round(box.h * (1 - k) * 0.5) * 2;
  if (h < 6) return;
  panel(d, box.x + Math.round(k * 10), box.y + (box.h - h) / 2, box.w - Math.round(k * 10) * 2, h);
}
function home(g: Game, spec: string): void {
  const rw = rewards(g);
  const from = { x0: CARD_X, y0: CARD_Y, scale0: 2, life: 12, bow: 10 };
  const icon = iconOf(spec);
  if (spec.startsWith('crowns')) return;
  if (spec === 'key') {
    if (hudUp(g)) rw.fly({ ...from, sprite: icon, x1: COUNTER.keys.x, y1: COUNTER.keys.y, scale1: 0.6, to: 'keys' });
    else rw.arrive('keys');
    return;
  }
  if (spec === 'fragment') {
    if (g.save.fragments % 4 === 0) return void (card.joined || crownHeart(g));
    const to = heartAt(Math.max(0, row.max - 1));
    if (hudUp(g)) rw.fly({ ...from, sprite: 'find:piece', fx: true, frame: (g.save.fragments + 3) % 4, x1: to.x, y1: to.y, scale0: 1.2, scale1: 0.5, to: 'hearts' });
    return;
  }
  const to = onScreen(g, g.p.x + 5, g.p.y - 2);
  rw.fly({ ...from, sprite: icon, x1: to.x, y1: to.y, scale1: 0.5, to: '' });
}
/** Whole: the new heart leaves the card for its place at the end of the row, and only then the row is filled. */
function crownHeart(g: Game): void {
  card.joined = true;
  const rw = rewards(g);
  const h = rw.held.hearts;
  if (!h) return;
  if (!hudUp(g)) return rw.arrive('hearts');
  const to = heartAt(h.max);
  rw.fly({ sprite: 'heart', x0: CARD_X, y0: CARD_Y, x1: to.x, y1: to.y, scale0: 2.5, scale1: 1, life: 15, to: 'hearts', bow: 16 });
}
/** Rays that turn slowly behind the plaque, in the colour of the find. */
export function cardRays(d: Draw, spec: string, cy: number, now: number, age: number): void {
  const r = rampOf(spec);
  // (They come up with it, turn a little, and are gone before anybody has read the words.)
  if (age > 0.85) return;
  const grow = Math.min(1, age / 0.18, (0.85 - age) / 0.15);
  for (let i = 0; i < 16; i++) {
    const a = now * 0.35 + (i * Math.PI) / 8;
    const sin = Math.sin(a);
    if (sin > 0.12) continue;
    const long = (i % 2 === 0 ? 35 : 29) * grow;
    for (let k = 20; k < long; k += 1.5) {
      const w = 1 + (k - 20) * 0.12;
      d.rect(CARD_X + Math.cos(a) * k - w / 2, cy + sin * k - w / 2, w, w, inkOf(r[k < 26 ? 1 : 2]!), k > 30 ? 0.5 : 0.85);
    }
  }
}
/** The name is written once the plaque has settled. */
export const cardTitled = (age: number): boolean => age >= 0.1;
/** It lands white-hot for two frames; coins have been seen already. */
export const cardWhite = (spec: string, age: number): boolean => age < 0.034 && !spec.startsWith('crowns');
/** The plaque lands: a little too big, then right. How much bigger, in pixels each way. */
export const cardSwell = (age: number): number => (age < 0.05 ? 3 : age < 0.1 ? 1 : 0);
/**
 * A heart fragment is shown as what it is: a heart in four pieces with so many in place, and the new one goes in with a
 * snap. True when it has drawn it.
 */
export function cardHeart(d: Draw, g: Game, spec: string, cx: number, cy: number, age: number, now: number): boolean {
  if (spec !== 'fragment' || !live(g)) return false;
  const n = ((g.save.fragments - 1) % 4) + 1;
  const x = cx - HEART_W / 2;
  const y = cy - HEART_H / 2;
  const SNAP = 0.24;
  const inn = age >= SNAP;
  const beatNow = n === 4 && inn && (now * 1.2) % 1 < 0.14 ? 1 : 0;
  if (n === 4 && inn && !card.joined) crownHeart(g);
  picture(d, 'find:heart4', inn ? n : n - 1, x, y - beatNow);
  if (!inn) {
    const k = 1 - age / SNAP;
    const q = n - 1;
    picture(d, 'find:quarter', q, x + (q % 2 ? 1 : -1) * k * k * 12, y + (q < 2 ? -1 : 1) * k * k * 9);
  } else if (age < SNAP + 0.3) {
    // The join flares; the fourth one sets the whole heart alight.
    const t = (age - SNAP) / 0.3;
    const far = (n === 4 ? 24 : 13) * (0.5 + t * 0.5);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + 0.3;
      d.rect(cx + Math.cos(a) * far - 1, cy + Math.sin(a) * far - 1, t < 0.5 ? 2 : 1, t < 0.5 ? 2 : 1, k % 2 ? '#ffffff' : '#ff8fa8');
    }
  }
  return true;
}
/** A picture of the effects, drawn in the interface layer row by row (it has no canvas of its own there). */
const rows = new Map<string, { x: number; y: number; w: number; c: string }[]>();
export function picture(d: Draw, id: string, frame: number, x: number, y: number): void {
  const key = `${id}|${frame}`;
  let list = rows.get(key);
  if (!list) {
    list = [];
    const img = fxImage(id, frame);
    if (!img) return;
    const { w, h } = fxSize(id);
    const px = img.getContext('2d')!.getImageData(0, 0, w, h).data;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; ) {
        const o = (j * w + i) * 4;
        let n = 1;
        while (i + n < w && px[o + n * 4] === px[o] && px[o + n * 4 + 1] === px[o + 1] && px[o + n * 4 + 2] === px[o + 2] && px[o + n * 4 + 3] === px[o + 3]) n++;
        if (px[o + 3]! > 0) list.push({ x: i, y: j, w: n, c: `rgb(${px[o]},${px[o + 1]},${px[o + 2]})` });
        i += n;
      }
    }
    rows.set(key, list);
  }
  for (const r of list) d.rect(x + r.x, y + r.y, r.w, 1, r.c);
}

// ------------------------------------------------------- what flies to the counters
overlay((ctx, _fx, g) => {
  for (const f of rewards(g).flyers) {
    if (f.t < 0) continue;
    const k = Math.min(1, f.t / f.life);
    // Slow to start, fast to arrive.
    const e = k * k * (1.6 - 0.6 * k);
    const s = f.scale0 + (f.scale1 - f.scale0) * k;
    const x = f.x0 + (f.x1 - f.x0) * e;
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(k * Math.PI) * f.bow;
    ctx.save();
    ctx.translate(Math.round(x * UI_SCALE) / UI_SCALE, Math.round(y * UI_SCALE) / UI_SCALE);
    ctx.scale(s, s);
    if (f.fx) {
      const n = fxFrames(f.sprite);
      const img = fxImage(f.sprite, f.sprite === 'find:coin' ? (f.t >> 1) % n : f.frame);
      const z = fxSize(f.sprite);
      if (img) ctx.drawImage(img, -Math.floor(z.w / 2), -Math.floor(z.h / 2));
    } else {
      const half = spriteSize(f.sprite).w / 2;
      drawSprite(ctx, f.sprite, f.frame, -half, -half);
    }
    ctx.restore();
  }
});

// ------------------------------------------------------------------- menus
/** Menus unfold from the middle, a line of light on both edges, and fold up again; the wheel is dealt out (see below). */
export function unfold(out: CanvasRenderingContext2D, layer: HTMLCanvasElement, k: number, screen: string, fresh: boolean, side: number, g: Game | null = null, closing = false): void {
  const W = VIEW_W * UI_SCALE;
  const H = VIEW_H * UI_SCALE;
  if (k >= 1) {
    out.drawImage(layer, 0, 0);
    return;
  }
  const e = 1 - (1 - k) * (1 - k);
  if (screen === 'wheel' && fresh && g) return wheel(out, g, k, closing);
  if (!fresh) {
    // From one page to the next: a short slide to that side.
    out.drawImage(layer, Math.round((1 - e) * 5) * UI_SCALE * side, 0);
    return;
  }
  out.save();
  out.beginPath();
  const h = Math.round((H / 2) * e);
  out.rect(0, H / 2 - h, W, h * 2);
  out.clip();
  out.drawImage(layer, 0, 0);
  out.restore();
  out.fillStyle = '#f4c95d';
  out.fillRect(UI_SCALE * 4, H / 2 - h, W - UI_SCALE * 8, 1);
  out.fillRect(UI_SCALE * 4, H / 2 + h - 1, W - UI_SCALE * 8, 1);
}

/** Its eight places (as in ui.ts), and how long after the one before each spell leaves. */
const WHEEL = { x: VIEW_W / 2, y: 59, r: 44, late: 0.06 } as const;
/** The spells run out from the hero to their places, one a little after the other; back again, and the chosen one goes to its slot. */
function wheel(out: CanvasRenderingContext2D, g: Game, k: number, closing: boolean): void {
  const S = UI_SCALE;
  out.save();
  out.fillStyle = T.ink;
  out.globalAlpha = k < 0.34 ? 0.33 : 0.66;
  out.fillRect(0, 0, VIEW_W * S, VIEW_H * S);
  out.globalAlpha = 1;
  out.scale(S, S);
  const box = (x: number, y: number, c: string): void => {
    out.fillStyle = c;
    out.fillRect(x + 1, y, 18, 20);
    out.fillRect(x, y + 1, 20, 18);
  };
  const h = onScreen(g, g.p.x + 5, g.p.y - 2);
  for (let i = 0; i < 8; i++) {
    const id = SPELL_ORDER[i]!;
    const has = g.save.progress.spells.includes(id);
    if (!has) {
      if (k < 0.66) continue;
    }
    const q = Math.max(0, Math.min(1, (k - i * WHEEL.late) / (1 - 7 * WHEEL.late)));
    const e = 1 - (1 - q) ** 2;
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const tx = WHEEL.x + Math.cos(a) * WHEEL.r;
    const ty = WHEEL.y + Math.sin(a) * WHEEL.r;
    const picked = closing && id === g.save.spell;
    const from = picked && rewards(g).slotShown ? SLOT : h;
    const x = Math.round((has ? from.x + (tx - from.x) * e : tx) * S) / S - 10;
    const y = Math.round((has ? from.y + (ty - from.y) * e : ty) * S) / S - 10;
    box(x, y, picked ? T.teal : T.ink);
    out.fillStyle = T.panel;
    out.fillRect(x + 1, y + 1, 18, 18);
    drawSprite(out, has ? `icon:spell_${id}` : 'icon:locked', 0, x + 2, y + 2, has ? undefined : { alpha: 0.6 });
  }
  out.restore();
}
