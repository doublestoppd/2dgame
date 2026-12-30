// The interface layer of the renderer: everything drawn over the world on
// the hi-res grid - HUD, banners, toasts, the dialogue box and item cards -
// plus the short open / close transitions of the menu screens.

import { onLost } from './lost';
import { drawLetter } from './letter';
import { UI_SCALE, VIEW_H, VIEW_W } from '../core/config';
import { BOSSES } from '../game/bossapi';
import { ITEMS, KEEPSAKES, LOOKS, specIcon, RINGS, SPELLS } from '../game/data';
import type { Game } from '../game/game';
import { maxHp } from '../game/save';
import { currentTip, type Device } from '../game/tips';
import { spellWait } from '../game/spells';
import { SPIN } from '../game/spin';
import type { Actor, Draw } from '../game/types';
import { BACK_HINT, backHintBox, centerText, dialogLayout, fitText, icon, itemIcon, NAME_PLATE_RISE, panel, plate, THEME as T, well } from '../game/uikit';
import { drawSprite } from './art';
import { drawFishingWater } from './fx/rewards/fishing';
import { bump, cardAge, cardHeart, cardLeaves, cardRays, cardSwell, cardTitled, cardWhite, counting, drawHeart, drawShards, drawSlot, hop, hushed, shownHearts, shownKeys, shownSpell, spending, unfold, watchHearts } from './fx/rewards/hud';
import { newPlace, placeBanner } from './place';
import { dogFace } from './art/dogface';
import { Notes } from './redraw';
import { drawText, drawTextOutlined, drawUiText, measureText, textWidth, UI_LINE } from './pixelFont';

const S = UI_SCALE;

/** A Draw for the interface: coordinates are game pixels, snapped to the hi-res grid. */
export function makeUiDraw(ctx: CanvasRenderingContext2D, time: number): Draw {
  const px = (v: number): number => Math.round(v * S);
  return {
    time,
    sprite: (id, frame, x, y, opts) => {
      const k = (opts?.scale ?? 1) * S;
      ctx.save();
      ctx.translate(px(x), px(y));
      ctx.scale(k, k);
      if (opts?.crop) {
        const [sx, sy, w, h] = opts.crop;
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
        ctx.translate(-sx, -sy);
      }
      drawSprite(ctx, id, frame, 0, 0, opts);
      ctx.restore();
    },
    rect: (x, y, w, h, color, alpha) => {
      const X = px(x);
      const Y = px(y);
      const W = px(x + w) - X;
      const H = px(y + h) - Y;
      if (W <= 0 || H <= 0) return;
      const prev = ctx.globalAlpha;
      if (alpha !== undefined) ctx.globalAlpha = prev * alpha;
      ctx.fillStyle = color;
      ctx.fillRect(X, Y, W, H);
      ctx.globalAlpha = prev;
    },
    text: (text, x, y, color, opts) => {
      if (opts?.font !== 'tiny') return drawUiText(ctx, text, px(x), px(y), color, opts);
      const w = textWidth(text);
      const tx = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
      const prev = ctx.globalAlpha;
      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = prev * opts.alpha;
      ctx.translate(px(tx), px(y));
      ctx.scale(S, S);
      if (opts.outline) drawTextOutlined(ctx, text, 0, 0, color);
      else drawText(ctx, text, 0, 0, color);
      ctx.restore();
    },
    cached: (id, key, x, y, w, h, paint) => {
      let c = pictures.get(id);
      const W = Math.max(1, px(w));
      const H = Math.max(1, px(h));
      if (!c || c.canvas.width !== W || c.canvas.height !== H) {
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        c = { canvas, key: null };
        pictures.set(id, c);
      }
      if (c.key !== key) {
        c.key = key;
        const cc = c.canvas.getContext('2d')!;
        cc.imageSmoothingEnabled = false;
        cc.clearRect(0, 0, W, H);
        paint(makeUiDraw(cc, time));
      }
      ctx.drawImage(c.canvas, px(x), px(y));
    },
  };
}
/** Pictures kept by Draw.cached (the world-map grid). */
const pictures = new Map<string, { canvas: HTMLCanvasElement; key: string | null }>();

// ------------------------------------------------------------------ HUD
/** Hearts per HUD row. */
const HEART_COLS = 8;
const EDGE = T.margin + 2;

/** How dark the backing strips of the hearts and the boss bar are. */
export const STRIP_ALPHA = 0.72;
/** The backing strip of each heart row (the last row may be shorter). */
export function heartStrips(hearts: number): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let row = 0; row * HEART_COLS < hearts; row++) {
    const n = Math.min(HEART_COLS, hearts - row * HEART_COLS);
    out.push({ x: EDGE - 2, y: row === 0 ? EDGE - 2 : EDGE + row * 8, w: n * 8 + 3, h: row === 0 ? 10 : 8 });
  }
  return out;
}

/** What the HUD showed last frame, so that changes can be animated. */
const hud = {
  hp: -1, lostFrom: 0, hurtAt: -9,
  crowns: -1, crownAt: -9, keys: '', keyAt: -9,
  boss: null as Actor | null, bossHp: 0, bossDim: 0,
  cd: 0, cdOf: '', readyAt: -9,
};

/**
 * The touch deck is on screen: its SPELL button already shows the readied
 * spell and its cooldown, so the HUD leaves its own slot out (one place for
 * one fact, and more of the small screen for the game).
 */
let deckShowsSpell = false;
export function setDeckShowsSpell(on: boolean): void {
  deckShowsSpell = on;
}

export function drawHud(g: Game, d: Draw, ctx?: CanvasRenderingContext2D): void {
  // (Hearts, keys and the spell in hand are counted when they have got there: fx/rewards.)
  const s = { ...g.save, ...shownHearts(g, g.save.hp, maxHp(g.save) / 2) };
  const now = d.time;
  const calm = s.settings.reduceFlash;
  // ---- hearts: a shake and a white blink when hurt, a slow pulse on the last heart
  const max = s.max;
  if (hud.hp < 0 || s.hp > hud.hp) hud.hp = s.hp;
  if (s.hp < hud.hp) {
    hud.lostFrom = hud.hp;
    hud.hp = s.hp;
    hud.hurtAt = now;
  }
  const hurt = now - hud.hurtAt;
  const low = s.hp > 0 && s.hp <= 2 && max > 1;
  watchHearts(g, s.hp, max, now, (i) => ({ x: EDGE + (i % HEART_COLS) * 8, y: EDGE + Math.floor(i / HEART_COLS) * 8 }));
  // A soft dark strip behind the rows, so wall decoration does not show between the hearts.
  for (const r of heartStrips(max)) plate(d, r.x, r.y, r.w, r.h, T.ink, STRIP_ALPHA);
  for (let i = 0; i < max; i++) {
    // (The save is whole again the moment he falls; the picture is not.)
    const v = g.mode === 'gameover' ? 0 : s.hp - i * 2;
    const frame = v >= 2 ? 0 : v === 1 ? 1 : 2;
    let x = EDGE + (i % HEART_COLS) * 8;
    let y = EDGE + Math.floor(i / HEART_COLS) * 8;
    if (hurt < 0.3 && !calm) {
      x += Math.round(Math.sin(now * 70 + i * 1.7));
      y += hurt < 0.15 ? Math.round(Math.cos(now * 55 + i)) : 0;
    }
    // (With the effects off: the old blink.)
    const lost = g.events === null && hurt < 0.3 && i * 2 < hud.lostFrom && (i + 1) * 2 > s.hp;
    if (lost) d.sprite('heart', frame, x, y, { flash: calm || Math.floor(hurt * 20) % 2 === 0 });
    else drawHeart(d, g, i, x, y, frame, now);
    if (g.events === null && low && v > 0 && !calm) d.sprite('heart', frame, x, y, { flash: true, alpha: 0.5 * (0.5 + 0.5 * Math.sin(now * 7)) });
  }
  if (g.events !== null) drawShards(d, now);
  // ---- crowns tick towards their real value; keys only where they matter
  if (hud.crowns < 0 || Math.abs(s.crowns - hud.crowns) > 600) hud.crowns = s.crowns;
  if (hud.crowns !== s.crowns && counting(g)) {
    const diff = s.crowns - hud.crowns;
    hud.crowns += Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) / 12));
    hud.crownAt = now;
    bump('crowns', now, diff);
  }
  // (A tablet that has not given its spell yet stands under the counters: they step back, unless something is being counted.)
  const back = g.actors.some((a) => a.type === 'tablet' && a.state !== 'spent' && a.room === g.room?.id && a.x + a.w - g.cam.x > VIEW_W - 26 && a.x - g.cam.x < VIEW_W && a.y - g.cam.y < 40 && a.y + a.h - g.cam.y > 0);
  const counter = (sprite: string, value: string, y: number, hot: boolean): void => {
    const quiet = back && ctx && now - (sprite === 'crown' ? hud.crownAt : hud.keyAt) > 1.2;
    if (quiet) { ctx.save(); ctx.globalAlpha *= 0.3; }
    const which = sprite === 'crown' ? 'crowns' : 'keys';
    const h = hop(g, which, now);
    const w = measureText(value, { bold: true });
    plate(d, VIEW_W - EDGE - w - 11.5, y - 1, w + 13, 9.5, T.ink, STRIP_ALPHA);
    d.sprite(sprite, 0, VIEW_W - EDGE - w - 10, y - h);
    d.text(value, VIEW_W - EDGE, y + 2 - h / 2, spending(g, which, now) ?? (hot ? T.gold : T.text), { bold: true, outline: true, align: 'right' });
    if (quiet) ctx.restore();
  };
  counter('crown', String(hud.crowns), EDGE, now - hud.crownAt < 0.25);
  // (A key found or used: its counter hops as well.)
  const have = shownKeys(g, s.keys[g.dungeonId] ?? 0);
  const keys = g.dungeonId ? `${g.dungeonId}:${have}` : '';
  if (keys !== hud.keys && keys.split(':')[0] === hud.keys.split(':')[0]) {
    bump('keys', now, have - Number(hud.keys.split(':')[1]));
    hud.keyAt = now;
  }
  hud.keys = keys;
  if (g.dungeonId) counter('keyicon', String(have), EDGE + 9, false);
  // ---- readied spell with a clockwise cooldown sweep
  const sy = VIEW_H - EDGE - 18;
  const slot = !deckShowsSpell || g.script.active;
  s.spell = shownSpell(g, s.spell, !deckShowsSpell);
  if (s.spell && g.flags.has('has_wand') && slot) {
    const cd = g.p.cd[s.spell] ?? 0;
    const broke = s.spell === 'echo' && g.echoBroke !== null ? g.time - g.echoBroke.at : 9;
    // (The whole slot jumps, its frame and its shade with it.)
    const sx = EDGE + (broke < 0.3 && !calm ? Math.round(Math.sin(broke * 60) * 1.6) : 0);
    // (Ready again: this spell, not another one that he has turned to.)
    if (hud.cd > 0 && cd <= 0 && hud.cdOf === s.spell) hud.readyAt = now;
    hud.cd = cd;
    hud.cdOf = s.spell;
    const ready = now - hud.readyAt < 0.3;
    plate(d, sx, sy, 18, 18, broke < 0.3 ? T.text : ready ? T.teal : T.ink);
    plate(d, sx + 0.5, sy + 0.5, 17, 17, T.panel);
    d.rect(sx + 2, sy + 1, 14, 0.5, ready ? T.teal : T.trimDim);
    drawSlot(d, g, s.spell, sx + 1, sy + 1, now, cd > 0 ? -1 : now - hud.readyAt);
    if (cd > 0) {
      const frac = spellWait(g, s.spell);
      for (let py = 0; py < 16; py++) {
        let run = 0;
        for (let pxl = 0; pxl <= 16; pxl++) {
          const a = Math.atan2(pxl + 0.5 - 8, 8 - (py + 0.5));
          const covered = pxl < 16 && (a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2) >= 1 - frac;
          if (covered) run++;
          else if (run > 0) {
            d.rect(sx + 1 + pxl - run, sy + 1 + py, run, 1, T.ink, 0.72);
            run = 0;
          }
        }
      }
    }
  }
  // ---- the spin attack rests: a small ring fills beside the slot (on the touch deck it is round the STRIKE button)
  const rest = g.p.cd.spin ?? 0;
  if (rest > 0 && slot) {
    const mx = EDGE + (s.spell ? 27 : 8);
    const my = sy + 10;
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2 - Math.PI / 2;
      const done = k / 40 < 1 - rest / SPIN.cd;
      d.rect(mx + Math.cos(a) * 6 - 1, my + Math.sin(a) * 6 - 1, 2, 2, T.ink);
      d.rect(mx + Math.cos(a) * 6 - 0.5, my + Math.sin(a) * 6 - 0.5, 1, 1, done ? T.gold : T.line);
    }
  }
  // ---- timed world states, stacked above the spell slot
  if (g.revealT > 0) {
    const ending = g.revealT < 1.5 && Math.floor(g.time * 8) % 2 === 0;
    plate(d, EDGE, sy - 6, 38, 4, T.ink, 0.85);
    d.rect(EDGE + 1, sy - 5, Math.min(36, Math.ceil(g.revealT * 6)), 2, ending ? T.white : T.ok);
  }
  // ---- boss: name, phase pips, and a bar whose lost part drains after the hit
  const boss = g.boss && !g.boss.dead ? g.boss : null;
  if (boss) {
    const fresh = hud.boss !== boss;
    if (fresh) {
      hud.boss = boss;
      hud.bossHp = boss.hp;
    }
    hud.bossHp = hud.bossHp > boss.hp ? Math.max(boss.hp, hud.bossHp - boss.maxHp * 0.008) : boss.hp;
    const x = slot ? 30 : EDGE + 2;
    const w = VIEW_W - EDGE - x - 1;
    const y = VIEW_H - EDGE - 6;
    const part = (hp: number): number => Math.max(0, Math.min(w, Math.round((w * 2 * hp) / boss.maxHp) / 2));
    // Whoever is down there is seen through it: him, the guardian, his echo, a bell.
    const under = (px: number, py: number, pw: number, ph: number): boolean => px + pw > g.cam.x + x - 5 && px < g.cam.x + x + w + 5 && py + ph > g.cam.y + y - 12 && py < g.cam.y + VIEW_H;
    const busy = under(g.p.x - 2, g.p.y - 8, 14, 16) || under(boss.x, boss.y, boss.w, boss.h) || (g.echo !== null && under(g.echo.x - 2, g.echo.y - 8, 14, 16)) || g.actors.some((a) => a.type === 'bell' && !a.remove && under(a.x, a.y - 8, 16, 24));
    // (A new guardian's name shows in full first.)
    hud.bossDim = fresh ? 0 : Math.max(0, Math.min(1, hud.bossDim + (busy ? 0.1 : -0.1)));
    const seen = 1 - 0.65 * hud.bossDim;
    const thin: Draw = { ...d, rect: (rx, ry, rw, rh, c, k) => d.rect(rx, ry, rw, rh, c, (k ?? 1) * seen), text: (t, tx, ty, c, o) => d.text(t, tx, ty, c, { ...o, alpha: (o?.alpha ?? 1) * seen }) };
    // The name, the pips and the bar share one soft dark strip.
    plate(thin, x - 3, y - 10, w + 6, 17.5, T.ink, STRIP_ALPHA);
    plate(thin, x - 1, y - 1, w + 2, 7, T.ink);
    thin.rect(x, y, w, 5, '#2b1422');
    thin.rect(x, y, part(hud.bossHp), 5, '#ffe3ea');
    const fill = part(boss.hp);
    thin.rect(x, y, fill, 5, '#e0245e');
    thin.rect(x, y, fill, 1, '#ff7aa2');
    thin.rect(x, y + 4, fill, 1, '#9c1242');
    for (let k = 1; k < 4; k++) thin.rect(x + (w * k) / 4, y, 0.5, 5, T.ink, 0.45);
    const name = BOSSES[String(boss.props.boss)]?.name ?? '';
    const phase = typeof boss.d.phase === 'number' ? boss.d.phase : 0;
    const pipsW = phase > 0 ? Math.max(3, phase) * 5 : 0;
    thin.text(fitText(name, w - pipsW - 2, { bold: true }), x, y - 7.5, T.text, { bold: true, outline: true });
    for (let k = 0; k < (phase > 0 ? Math.max(3, phase) : 0); k++) {
      const px = x + w - pipsW + k * 5 + 1;
      plate(thin, px, y - 6.5, 4, 4, T.ink);
      thin.rect(px + 1, y - 5.5, 2, 2, k < phase ? T.gold : T.faint);
    }
  } else hud.boss = null;
}

// --------------------------------------------------------------- banner
/** Where the name / call-out banner sits, so that it does not hop about, and when it appeared. */
const banner = { text: '', y: 22, at: 0, lastT: 0 };
const BANNER_H = 12;

/** Pick a row for the banner that hides neither the hearts, the boss nor the hero. */
function bannerY(g: Game, x: number, w: number): number {
  const rows = Math.ceil(maxHp(g.save) / 2 / HEART_COLS);
  const top = Math.max(22, EDGE + 2 + rows * 8);
  const hits = (y: number, bx: number, by: number, bw: number, bh: number): boolean => x < bx + bw && x + w > bx && y < by + bh && y + BANNER_H > by;
  const boss = g.boss && !g.boss.dead && !g.boss.off ? g.boss : null;
  const onBoss = (y: number): boolean => boss !== null && hits(y, boss.x - g.cam.x - 8, boss.y - g.cam.y - 16, boss.w + 16, boss.h + 24);
  const onHero = (y: number): boolean => hits(y, g.p.x - g.cam.x - 4, g.p.y - g.cam.y - 12, 18, 22);
  // (Nor over the stone in its seal, or the tablet that fills with light: they are what he has come for.)
  const stone = g.actors.find((a) => ((a.type === 'relic' && a.d.gone !== true) || a.type === 'tablet') && a.room === g.room?.id);
  const onStone = (y: number): boolean => stone !== undefined && hits(y, stone.x - g.cam.x - (stone.w > 16 ? 0 : 14), stone.y - g.cam.y - 22, stone.w > 16 ? stone.w : 44, 44);
  if (banner.text === shown.text && !onBoss(banner.y) && !onHero(banner.y) && !onStone(banner.y)) return banner.y;
  const rowsToTry = [top, VIEW_H - 40, top + 16, 56, 76];
  const y = rowsToTry.find((r) => !onBoss(r) && !onHero(r) && !onStone(r)) ?? rowsToTry.find((r) => !onBoss(r) && !onHero(r)) ?? rowsToTry.find((r) => !onBoss(r)) ?? top;
  banner.y = y;
  return y;
}

/** The banner of this frame: an area, settlement or boss name, or a call-out. */
const place = newPlace();
let shown = { text: '', t: 0 };
/** Work out this frame's banner; false when there is none. Call once per frame during play. */
export function stepBanner(g: Game): boolean {
  shown = placeBanner(g, place) ?? { text: '', t: 0 };
  return shown.t > 0;
}

/** Back on the title screen: the next game announces its places afresh. */
export function resetBanner(): void {
  Object.assign(place, newPlace());
  shown = { text: '', t: 0 };
}

/** Area, settlement and boss names, call-outs: a ribbon that eases in and out. */
export function drawBanner(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const now = d.time;
  const bold = measureText(shown.text, { bold: true }) + 22 <= VIEW_W - 8;
  const text = fitText(shown.text, VIEW_W - 30, { bold });
  const w = Math.min(VIEW_W - 8, measureText(text, { bold }) + 22);
  const x = Math.floor((VIEW_W - w) / 2);
  const y0 = bannerY(g, x, w);
  if (banner.text !== shown.text || shown.t > banner.lastT + 0.2) banner.at = now;
  banner.text = shown.text;
  banner.lastT = shown.t;
  const tin = Math.min(1, (now - banner.at) / 0.22);
  const tout = Math.min(1, shown.t / 0.35);
  const ease = 1 - (1 - tin) * (1 - tin) * (1 - tin);
  const y = y0 - (1 - ease) * 5 - (1 - tout) * 3;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * Math.min(ease, tout);
  // Folded tails behind, then the band.
  for (const tx of [x - 4, x + w - 2]) {
    plate(d, tx, y + 3, 6, BANNER_H - 2, T.ink);
    d.rect(tx + 1, y + 4, 4, BANNER_H - 4, T.trimDim);
  }
  plate(d, x, y, w, BANNER_H, T.ink);
  d.rect(x + 1, y + 1, w - 2, BANNER_H - 2, T.panel);
  d.rect(x + 2, y + 1.5, w - 4, 0.5, T.trim);
  d.rect(x + 2, y + BANNER_H - 2, w - 4, 0.5, T.trim);
  for (const ox of [x + 4, x + w - 5.5]) {
    d.rect(ox, y + 5.5, 1.5, 1.5, T.trim);
    d.rect(ox + 0.5, y + 5, 0.5, 2.5, T.trim);
  }
  centerText(d, text, VIEW_W / 2, y + 4, T.gold, { bold });
  ctx.globalAlpha = prev;
}

/** Forget the banner once it is gone, so that the next one eases in again. */
export function clearBanner(): void {
  banner.text = '';
}

// ---------------------------------------------------------------- toast
const toast = { text: '', at: -9 };
const TOAST_TIME = 3.2;

/** Quest news: a small plate under the hearts, or lower down when the hero stands there. */
export function drawToast(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const now = d.time;
  const queue = g.script.toasts;
  if (now - toast.at > TOAST_TIME && queue.length > 0) {
    toast.text = queue.shift()!;
    toast.at = now;
  }
  const t = now - toast.at;
  if (t > TOAST_TIME || toast.text === '' || shown.t > 0) return;
  const text = fitText(toast.text, VIEW_W - 34);
  const w = measureText(text) + 18;
  const x = Math.floor((VIEW_W - w) / 2);
  const rows = Math.ceil(maxHp(g.save) / 2 / HEART_COLS);
  let y = EDGE + 3 + rows * 8;
  const hy = g.p.y - g.cam.y;
  if (hy - 14 < y + 12 && hy + 12 > y) y = VIEW_H - 40;
  const k = Math.min(1, t / 0.18, (TOAST_TIME - t) / 0.3);
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * k;
  plate(d, x, y - (1 - k) * 3, w, 11, T.ink, 0.92);
  d.rect(x + 1, y + 9.5 - (1 - k) * 3, w - 2, 0.5, T.teal);
  icon(d, 'scroll', x + 3, y + 1.5 - (1 - k) * 3, T.teal, T.text);
  d.text(text, x + 13, y + 3.5 - (1 - k) * 3, T.text);
  ctx.globalAlpha = prev;
}

// ----------------------------------------------- goal notice and prompts
const goal = { text: '', at: -9 };
const GOAL_TIME = 4.5;

/** The main goal has changed: one line under the hearts, like the quest news but in gold. */
export function drawGoalNote(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const now = d.time;
  // (A place name or quest news on screen goes first, and a guardian before both.)
  if (!g.boss && g.goals.note !== '' && shown.t <= 0 && now - toast.at > TOAST_TIME && g.script.toasts.length === 0) {
    goal.text = g.goals.note;
    g.goals.note = '';
    goal.at = now;
  }
  const t = now - goal.at;
  if (t < 0 || t > GOAL_TIME || goal.text === '' || goal.text !== g.goals.title) return;
  const text = fitText(goal.text, VIEW_W - 30, { bold: true });
  const w = measureText(text, { bold: true }) + 19;
  const x = Math.floor((VIEW_W - w) / 2);
  let y = EDGE + 3 + Math.ceil(maxHp(g.save) / 2 / HEART_COLS) * 8;
  const hides = (a: { x: number; y: number }, up: number, down: number): boolean => a.y - g.cam.y - up < y + 12 && a.y - g.cam.y + down > y;
  // (Nor over the boy who is waiting to be fetched.)
  const adrift = g.actors.find((a) => a.type === 'boat' && !a.off && !a.d.home && a.room === g.room?.id);
  if (hides(g.p, 14, 12) || (adrift && hides(adrift, 16, adrift.h))) y += 40;
  // (He walked into a place while it was up: the name of the place keeps its spot.)
  else if (banner.text !== '') y += BANNER_H + 5;
  // (Never across an ancient tablet, neither while it calls nor when he wants to see what became of it.)
  const slab = g.actors.find((a) => a.type === 'tablet' && a.room === g.room?.id);
  if (slab && slab.x - g.cam.x < x + w && slab.x + slab.w - g.cam.x > x && hides(slab, 20, slab.h)) y = VIEW_H - 40;
  const k = Math.min(1, t / 0.2, (GOAL_TIME - t) / 0.35);
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * k;
  y -= (1 - k) * 3;
  plate(d, x, y, w, 12, T.ink, 0.92);
  d.rect(x + 1, y + 10.5, w - 2, 0.5, T.gold);
  icon(d, 'star', x + 3, y + 2, T.gold);
  d.text(text, x + 14, y + 4, T.gold, { bold: true });
  ctx.globalAlpha = prev;
}

/** The button for something the player has not done yet: a key cap and a word, low in the picture. */
export function drawTip(g: Game, d: Draw): void {
  // (The last step of the game has looked already: there was none. Looking walks every creature.)
  if (g.tipUp.id === '') return;
  const tip = currentTip(g);
  if (!tip) return;
  const kw = Math.max(11, measureText(tip.key, { bold: true }) + 7);
  const verb = tip.verb ?? (tip.text === '' ? 'Tap' : '');
  const lead = verb === '' ? 0 : measureText(verb, { bold: true }) + 5;
  const w = lead + kw + (tip.text === '' ? 7 : measureText(tip.text, { bold: true }) + 12);
  const px = Math.floor((VIEW_W - w) / 2);
  const x = px + lead;
  // Low in the middle; above the hero when he stands down there himself.
  const hy = g.p.y - g.cam.y;
  // (Over the bar of a boss, and never on the way out of the house: the first one stands at the top.)
  const bar = g.boss && !g.boss.dead ? 19 : 0;
  const y = tip.id === 'move' ? 35 : hy > VIEW_H - 38 - bar ? VIEW_H - 62 - bar : VIEW_H - EDGE - 17 - bar;
  plate(d, px, y, w, 17, T.ink, 0.92);
  if (lead > 0) d.text(verb, px + 5, y + 6, T.white, { bold: true });
  // The key gives a little, so it reads as something to press.
  const down = Math.floor(d.time * 1.6) % 2 === 0 ? 0 : 1;
  plate(d, x + 3, y + 3, kw, 12, T.trimDim);
  plate(d, x + 3, y + 2 + down, kw, 11, T.gold);
  centerText(d, tip.key, x + 3 + kw / 2, y + 5 + down, T.ink, { bold: true });
  d.text(tip.text, x + kw + 7, y + 6, T.white, { bold: true });
}

/** A few words over a scene, without a box: the name of a thing being held up. */
export function drawCaption(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const c = g.script.caption;
  if (!g.script.active || !c || g.mode !== 'play') return;
  const w = measureText(c.text, { bold: true }) + 14;
  const x = Math.floor((VIEW_W - w) / 2);
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * Math.min(1, c.t / 0.3);
  plate(d, x, VIEW_H - 30, w, 13, T.ink, 0.92);
  d.rect(x + 2, VIEW_H - 18.5, w - 4, 0.5, T.trim);
  centerText(d, c.text, VIEW_W / 2, VIEW_H - 26, T.gold, { bold: true });
  ctx.globalAlpha = prev;
}

// ------------------------------------------------------------- dialogue
interface Face { id: string; frame: number; crop?: readonly [number, number, number, number] }
const HUMAN_FACE = [3, 1, 10, 10] as const, BARE_FACE = [3, 3, 10, 10] as const;

const STORY_FACES: Readonly<Record<string, string>> = { vaelkor: 'vaelkor' };

/** The face of a figure. (Whoever always has something with him, "veil_child_bucket", has a wider picture as well: the same person without it is his name without the last word.) */
export function faceIn(sprite: string): Face {
  let who = sprite.split(':')[1] ?? '';
  const held = LOOKS[who]?.holds;
  if (held) who = who.slice(0, who.lastIndexOf('_'));
  // (Without his crown the tall one's head begins lower down.)
  return { id: `hum:${who}`, frame: 0, crop: who === 'vaelkor_bare' ? BARE_FACE : HUMAN_FACE };
}

/** Whose face goes beside the words: the hero, a person on this map, or the dog (Oswin speaks through him). */
function faceOf(g: Game, speaker: string): Face | null {
  if (speaker === g.save.hero) return { id: 'hum:hero', frame: 0, crop: HUMAN_FACE };
  const key = speaker.toLowerCase();
  const first = key.split(' ').pop() ?? key;
  const a = g.actors.find((n) => n.type === 'npc' && !n.remove && n.sprite.startsWith('hum:') && (String(n.props.name ?? '').toLowerCase() === key || n.id.toLowerCase() === key || n.id.toLowerCase() === first));
  // (With something in his hands he has a wider picture, "hum:who:what"; the face is cut from the plain one.)
  if (a) return faceIn(a.sprite);
  // Story characters who are not a townsperson on this map (Vaelkor is a boss in his throne room).
  // (He takes his crown off when he has lost, and never puts it on again.)
  const look = key === 'vaelkor' && (g.cinema.id === 'veil_fall' || g.flag('veil.stabilised')) ? 'vaelkor_bare' : STORY_FACES[key];
  if (look) return faceIn(`hum:${look}`);
  if (speaker === g.save.dog || speaker === 'Oswin') return { id: 'dog:face', frame: dogFace(speaker === 'Oswin', g.script.poses.get('dog')?.name, g.cinema.id === 'ending_union' || g.flag('ending.union')) };
  return null;
}

/** Icon and title of an item card, from a grant spec such as "ring:haste" or "crowns:50". */
function cardOf(spec: string): { icon: string; title: string } {
  const [kind = '', id = ''] = spec.split(':');
  switch (kind) {
    case 'key': return { icon: 'icon:key', title: 'Small Key' };
    case 'bosskey': return { icon: 'icon:bosskey', title: 'Gateway Key' };
    case 'map': return { icon: 'icon:map', title: 'Dungeon Map' };
    case 'compass': return { icon: 'icon:compass', title: 'Compass' };
    case 'crowns': return { icon: 'icon:crowns', title: id === '1' ? '1 Crown' : `${id} Crowns` };
    case 'fragment': return { icon: 'icon:fragment', title: 'Heart Fragment' };
    case 'ring': return { icon: 'icon:ring', title: RINGS[id]?.name ?? 'Ring' };
    case 'spell': return { icon: `icon:spell_${id}`, title: SPELLS[id]?.name ?? 'Spell' };
    case 'item': return { icon: itemIcon(id, !!ITEMS[id]?.heal), title: ITEMS[id]?.name ?? 'Item' };
    case 'keepsake': return { icon: specIcon(spec), title: KEEPSAKES[id]?.name ?? '' };
    default: return { icon: 'icon:item', title: '' };
  }
}

/** What the skip prompt says, for the input in use. */
export function skipPromptText(device: Device): string {
  return device === 'touch' ? 'Tap SKIP again to skip' : device === 'pad' ? 'Press Start again to skip' : 'Press Esc again to skip';
}

/** After a first Pause in a scene: say that a second one skips it. */
export function drawSkipPrompt(g: Game, d: Draw): void {
  if (!g.script.active || g.script.skipAsk <= 0 || g.mode !== 'play') return;
  const text = skipPromptText(g.ui.touch ? 'touch' : g.ui.device);
  const w = measureText(text, { bold: true }) + 10;
  const y = g.script.dialog?.top ? VIEW_H - 14 : 3;
  plate(d, (VIEW_W - w) / 2, y, w, 11, T.ink, 0.9);
  centerText(d, text, VIEW_W / 2, y + 3, T.gold, { bold: true });
}

export function drawDialog(g: Game, d: Draw): void {
  const dl = g.script.dialog;
  const now = d.time;
  cardLeaves(g);
  if (!dl || hushed(g)) return;
  if (dl.letter) return drawLetter(d, dl);
  const page = dl.pages[dl.page] ?? [];
  const named = dl.speaker !== '';
  const opts = dl.options;
  const card = !opts && typeof dl.item === 'string' && dl.item !== '';
  // (The find itself comes first, its card after it.)
  const age = card ? cardAge(g, now) : 9;
  if (age < 0) return;
  const L = dialogLayout(named, page.length, opts?.length ?? 0, card, dl.top, dl.small);
  const { box } = L;
  if (opts) {
    // (A small question has its answers in the box itself, under it.)
    const ob = L.optionsBox ?? box;
    panel(d, ob.x, ob.y, ob.w, ob.h);
    opts.forEach((o, i) => {
      const r = L.options[i]!;
      const on = i === dl.index;
      if (on) {
        plate(d, r.x + 1, r.y + 1, r.w - 2, r.h - 2, T.sel);
        d.rect(r.x + 1, r.y + 2, 1.5, r.h - 4, T.teal);
      } else if (i > 0) d.rect(r.x + 4, r.y, r.w - 8, 0.5, T.line);
      d.text(fitText(o, r.w - 12, { bold: on }), r.x + 7, r.y + 5, on ? T.white : T.text, { bold: on });
    });
    // The touch deck has a BACK button of its own while a question can be left.
    if (dl.cancel && !g.ui.touch) {
      const b = backHintBox(ob, dl.top);
      plate(d, b.x, b.y, b.w, b.h, T.ink, 0.9);
      d.text(BACK_HINT, b.x + 4, b.y + 2.5, T.dim);
    }
  }
  if (L.optionsBox || !opts) panel(d, box.x, box.y, box.w, box.h);
  if (card) {
    // Item card: the find shown large on a plaque that straddles the top edge.
    const c = cardOf(dl.item!);
    const cx = VIEW_W / 2;
    const bob = Math.round(Math.sin(now * 3)) * 0.5;
    if (g.events !== null) cardRays(d, dl.item!, box.y - 3, now, age);
    else for (let i = 0; i < 8; i++) {
      const a = now * 0.8 + (i * Math.PI) / 4;
      d.rect(cx - 0.5 + Math.cos(a) * 24, box.y - 5 + Math.sin(a) * 24, 1, 1, T.gold, 0.5 + 0.4 * Math.sin(now * 5 + i));
    }
    const sw = cardSwell(age);
    plate(d, cx - 19 - sw, box.y - 22 - sw, 38 + sw * 2, 38 + sw * 2, sw === 3 ? T.gold : T.ink);
    plate(d, cx - 18 - sw, box.y - 21 - sw, 36 + sw * 2, 36 + sw * 2, T.plate);
    d.rect(cx - 16, box.y - 20, 32, 0.5, T.trim);
    d.rect(cx - 16, box.y + 13.5, 32, 0.5, T.trimDim);
    if (!cardHeart(d, g, dl.item!, cx, box.y - 3, age, now)) d.sprite(c.icon, 0, cx - 16, box.y - 19 + bob, { scale: 2, flash: g.events !== null && !g.save.settings.reduceFlash && cardWhite(g, dl.item!, age) });
    if (cardTitled(age)) centerText(d, fitText(c.title, box.w - 16, { bold: true }), cx, box.y + 18, T.gold, { bold: true });
  }
  if (named) {
    const w = measureText(dl.speaker, { bold: true }) + 10;
    const nx = box.x + 5;
    plate(d, nx, box.y - NAME_PLATE_RISE, w, 11, T.ink);
    plate(d, nx + 0.5, box.y - 7.5, w - 1, 10, T.trim);
    d.rect(nx + 1.5, box.y - 7, w - 3, 0.5, '#f0d58a');
    d.text(dl.speaker, nx + 5, box.y - 4.5, T.ink, { bold: true });
  }
  if (L.portrait) {
    const p = L.portrait;
    well(d, p.x, p.y, p.size, p.size);
    const f = faceOf(g, dl.speaker);
    if (f) d.sprite(f.id, f.frame, p.x + 1, p.y + 1, f.crop && { scale: 2, crop: f.crop });
    else centerText(d, dl.speaker.slice(0, 1).toUpperCase(), p.x + p.size / 2 + 0.5, p.y + 7, T.dim, { bold: true, size: 2 });
  }
  let left = Math.floor(dl.shown);
  page.forEach((l, i) => {
    const part = l.slice(0, Math.max(0, left));
    left -= l.length;
    if (card) centerText(d, part === l ? l : part, VIEW_W / 2 - (part === l ? 0 : (measureText(l) - measureText(part)) / 2), L.textY + i * UI_LINE, T.text);
    else d.text(part, opts && L.optionsBox ? box.x + 6 : L.textX, L.textY + i * UI_LINE, T.text);
  });
  if (!opts && left >= 0) {
    // "More": a caret that dips; on the last page a small square instead.
    const last = dl.page >= dl.pages.length - 1;
    const cx = box.x + box.w - 12;
    const cy = box.y + box.h - 7 + (Math.floor(now * 4) % 2 === 0 ? 0 : 1);
    if (last) {
      d.rect(cx + 1.5, cy - 0.5, 4, 4, T.ink);
      d.rect(cx + 2, cy, 3, 3, T.gold);
    }
    else icon(d, 'down', cx, cy, T.gold);
  }
}

// ----------------------------------------------------- menu transitions
let layer: HTMLCanvasElement | null = null;
const trans = { screen: 'none', from: 'none', at: 0, closeAt: -9 };
const OPEN_TIME = 0.12;
const CLOSE_TIME = 0.1;

/**
 * Menu screens are drawn into their own layer, so that opening one can ease
 * in (a short rise and fade) and closing one can fade out over the game.
 */
/** What the menu page was last painted from. */
export const pageNotes = new Notes();
onLost(() => { pageNotes.forget(); pictures.clear(); });
export function drawScreens(out: CanvasRenderingContext2D, g: Game, now: number): void {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = VIEW_W * S;
    layer.height = VIEW_H * S;
  }
  const scr = g.ui.screen;
  const active = (g.mode !== 'play' || !g.map) && scr !== 'none';
  if (active) {
    if (trans.screen !== scr) {
      trans.from = trans.screen;
      trans.screen = scr;
      trans.at = now;
    }
    const lc = layer.getContext('2d')!;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalAlpha = 1;
    lc.imageSmoothingEnabled = false;
    // (Nothing on the page has changed: the picture of it still holds.)
    pageNotes.redraw(makeUiDraw(lc, now), (pen) => { g.ui.draw(g, pen); drawFishingWater(g, pen); }, () => lc.clearRect(0, 0, VIEW_W * S, VIEW_H * S));
    const k = Math.min(1, Math.max(0, (now - trans.at) / OPEN_TIME));
    const e = 1 - (1 - k) * (1 - k);
    const fresh = trans.from === 'none';
    if (g.events !== null) return unfold(out, layer, k, scr, fresh, 1, g);
    out.globalAlpha = fresh ? e : 0.55 + 0.45 * e;
    out.drawImage(layer, 0, fresh ? Math.round((1 - e) * 3) * S : 0);
    out.globalAlpha = 1;
    return;
  }
  if (trans.screen !== 'none') {
    trans.from = trans.screen;
    trans.screen = 'none';
    trans.closeAt = now;
  }
  const k = (now - trans.closeAt) / CLOSE_TIME;
  if (k >= 0 && k < 1 && g.mode === 'play') {
    if (g.events !== null) return unfold(out, layer, 1 - k, trans.from, true, 1, g, true);
    out.globalAlpha = 1 - k;
    out.drawImage(layer, 0, Math.round(k * 2) * S);
    out.globalAlpha = 1;
  }
}
