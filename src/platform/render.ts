// Draws the whole game (world, HUD, dialogue, menus) at native resolution.

import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import type { Facing } from '../core/movement';
import { BOSSES } from '../game/bossapi';
import { BEHAVIORS } from '../game/behaviors';
import { SPELLS } from '../game/data';
import { FACE, type Game } from '../game/game';
import { maxHp } from '../game/save';
import type { Actor, Draw } from '../game/types';
import { drawSprite, spriteSize } from './art';
import { drawText, drawTextOutlined, LINE_HEIGHT, textWidth } from './pixelFont';
import { drawLayer, drawTile, type View } from './renderer';

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };

/** The game's Draw plus renderer-only extras. */
interface WorldDraw extends Draw {
  /** The sprite's silhouette in one colour (status glazes). */
  tint(id: string, frame: number, x: number, y: number, color: string, alpha: number, flip: boolean): void;
}

function makeDraw(ctx: CanvasRenderingContext2D, ox: number, oy: number, time: number): WorldDraw {
  return {
    time,
    tint: (id, frame, x, y, color, alpha, flip) => drawSprite(ctx, id, frame, Math.round(x - ox), Math.round(y - oy), { tint: color, alpha, flip }),
    sprite: (id, frame, x, y, opts) => drawSprite(ctx, id, frame, Math.round(x - ox), Math.round(y - oy), opts),
    rect: (x, y, w, h, color, alpha) => {
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x - ox), Math.round(y - oy), Math.round(w), Math.round(h));
      ctx.globalAlpha = 1;
    },
    text: (text, x, y, color) => drawText(ctx, text, Math.round(x - ox), Math.round(y - oy), color),
  };
}

/** Burning / stunned markers over a sprite whose top-centre is (cx, top). */
function drawStatus(g: Game, a: Actor, d: Draw, cx: number, top: number): void {
  if (a.burn > 0) {
    // Three little tongues of flame licking upwards.
    for (let i = 0; i < 3; i++) {
      const k = (g.time * 5 + i * 0.37) % 1;
      const x = cx - 5 + i * 4 + (i === 1 ? 0 : Math.round(Math.sin(g.time * 14 + i)));
      const y = top + 3 - Math.round(k * 6);
      d.rect(x, y, 2, 3, k < 0.5 ? '#e4572e' : '#f1a64e');
      d.rect(x, y + 1, 1, 1, '#fff59d');
    }
  }
  if (a.stun > 0 && a.frozen <= 0) {
    // Stars circling the head.
    for (let i = 0; i < 3; i++) {
      const ang = g.time * 7 + (i * Math.PI * 2) / 3;
      const x = cx + Math.cos(ang) * 7 - 1;
      const y = top - 3 + Math.sin(ang) * 2;
      d.rect(x - 1, y, 3, 1, '#14121a');
      d.rect(x, y - 1, 1, 3, '#14121a');
      d.rect(x, y, 1, 1, Math.sin(ang) > 0 ? '#fff59d' : '#f1e36a');
    }
  }
}

function drawActor(g: Game, a: Actor, d: WorldDraw): void {
  const b = BEHAVIORS[a.type];
  // A boss with its own draw() hook draws itself; others use the sprite.
  if (a.type === 'boss' && BOSSES[String(a.props.boss)]?.draw) {
    b?.draw?.(a, g, d);
    return;
  }
  if (a.sprite === '' || a.d.hid) return;
  if (a.type === 'relic' && !a.d.shown) return d.sprite(a.sprite, 0, a.x, a.y);
  if (a.type === 'mechanism') {
    for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) d.sprite(a.sprite, a.frame, x, y);
    return;
  }
  if (a.type === 'door' && !a.solid) return d.sprite(a.sprite, 1, a.x, a.y);
  let frame = a.frame;
  let flip = false;
  let alpha = 1;
  if (a.type === 'npc') frame = DIR[a.facing] * 2 + (a.d.step ? Math.floor(g.time * 6) % 2 : 0);
  if (a.type === 'enemy') {
    flip = a.facing === 'left';
    if (a.def?.ghost && g.revealT <= 0) alpha = 0.12 + 0.06 * Math.sin(g.time * 5);
    if (a.def?.riftShield && g.phase === 'a') alpha = 0.55;
  }
  // Sprites stand with their feet at the bottom-centre of the hitbox.
  const big = a.type === 'enemy' && a.def?.size && (a.def.size[0] > 16 || a.def.size[1] > 16) ? 24 : 16;
  let sx = a.type === 'enemy' || a.type === 'npc' ? a.x + a.w / 2 - big / 2 : a.x;
  let sy = a.type === 'enemy' || a.type === 'npc' ? a.y + a.h - big : a.y;
  let sw = big;
  if (a.type === 'boss') {
    // A boss without its own draw(): its sprite centred on the hitbox.
    const size = spriteSize(a.sprite);
    sx = a.x + a.w / 2 - size.w / 2;
    sy = a.y + a.h / 2 - size.h / 2;
    sw = size.w;
  }
  const tele = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
  d.sprite(a.sprite, frame, sx, sy, { flip, alpha, flash: a.flash > 0 || tele });
  if (a.type !== 'enemy' && a.type !== 'boss') return;
  if (a.frozen > 0 && alpha > 0.3) {
    // Glazed in ice: a pale wash over the body (blinking as it thaws) and two glints.
    const thaw = a.frozen < 0.8 && Math.floor(g.time * 10) % 2 === 0;
    if (!(a.flash > 0 || tele)) d.tint(a.sprite, frame, sx, sy, '#c9f1f7', thaw ? 0.3 : 0.6, flip);
    d.rect(sx + 3, sy + 4, 1, 3, '#ffffff', 0.9);
    d.rect(sx + 2, sy + 5, 3, 1, '#ffffff', 0.9);
    d.rect(sx + sw - 5, sy + sw - 6, 1, 1, '#ffffff', 0.9);
    d.rect(a.x - 1, a.y + a.h - 1, a.w + 2, 2, '#abdcd8', 0.7);
  }
  if (alpha > 0.3) drawStatus(g, a, d, sx + sw / 2, sy);
}

function drawPlayer(g: Game, d: Draw): void {
  const p = g.p;
  if (p.hidden || p.dead) return;
  if (p.inv > 0 && p.dodgeT <= 0 && Math.floor(g.time * 15) % 2 === 0 && !g.script.active) return;
  const x = Math.round(p.x) - PLAYER.hitboxOffsetX;
  const y = Math.round(p.y) - PLAYER.hitboxOffsetY;
  if (p.fallT > 0) {
    if (p.fallT > 0.25) d.sprite('hum:hero', DIR[p.facing] * 2, x, y + Math.round((0.5 - p.fallT) * 12), { alpha: p.fallT * 2 });
    return;
  }
  const frame = DIR[p.facing] * 2 + (p.moving ? Math.floor(p.anim / PLAYER.animFrameTime) % 2 : 0);
  if (p.swim) {
    // Head and shoulders above the water: the pose carries its own ripples and paddling arms.
    d.sprite('fishing', Math.floor(g.time * 3) % 2, x, y + 6, { alpha: 0.7 });
    d.sprite('hero:swim', DIR[p.facing] * 2 + (Math.floor(g.time * (p.moving ? 6 : 3)) % 2), x, y + 3);
  } else if (p.dodgeT > 0) {
    // Tucked roll: a faint after-image one step behind, then the ball itself.
    const f = FACE[p.facing];
    const rf = DIR[p.facing] * 2 + (Math.floor(p.dodgeT * 16) % 2);
    d.sprite('hero:roll', rf ^ 1, x - f.x * 5, y - f.y * 5, { alpha: 0.3 });
    d.sprite('hero:roll', rf, x, y);
  } else if (p.castT > 0 || p.attackT > 0) d.sprite('hero:cast', DIR[p.facing] * 2 + (Math.floor(g.time * 14) % 2), x, y);
  else d.sprite('hum:hero', frame, x, y);
  if (p.attackT > 0) {
    const f = FACE[p.facing];
    d.sprite(`slash:${p.facing}`, p.attackT > 0.09 ? 0 : 1, x + f.x * 12, y + 2 + f.y * 12);
  }
}

function drawDog(g: Game, d: Draw): void {
  const dog = g.dog;
  if (!dog) return;
  const frame = dog.sit && !dog.moving ? 8 : DIR[dog.facing] * 2 + (dog.moving ? Math.floor(dog.anim * 8) % 2 : 0);
  d.sprite('dog', frame, Math.round(dog.x) - 3, Math.round(dog.y) - 8);
}

/** Hearts per HUD row. */
const HEART_COLS = 8;

function drawHud(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const s = g.save;
  const max = maxHp(s) / 2;
  for (let i = 0; i < max; i++) {
    const v = s.hp - i * 2;
    d.sprite('heart', v >= 2 ? 0 : v === 1 ? 1 : 2, 2 + (i % HEART_COLS) * 8, 2 + Math.floor(i / HEART_COLS) * 8);
  }
  // Numbers sit straight on the world, so they carry their own dark edge.
  const crowns = String(s.crowns);
  d.sprite('crown', 0, VIEW_W - 12 - textWidth(crowns), 2);
  drawTextOutlined(ctx, crowns, VIEW_W - 2 - textWidth(crowns), 4, '#f6f1e3');
  if (g.dungeonId) {
    const keys = String(s.keys[g.dungeonId] ?? 0);
    d.sprite('keyicon', 0, VIEW_W - 12 - textWidth(keys), 11);
    drawTextOutlined(ctx, keys, VIEW_W - 2 - textWidth(keys), 13, '#f6f1e3');
  }
  if (s.spell && g.flags.has('has_wand')) {
    d.rect(2, VIEW_H - 20, 18, 18, '#14121a', 0.8);
    d.sprite(`icon:spell_${s.spell}`, 0, 3, VIEW_H - 19);
    const cd = g.p.cd[s.spell] ?? 0;
    const total = SPELLS[s.spell]?.cooldown ?? 1;
    if (cd > 0) d.rect(3, VIEW_H - 19, 16, Math.ceil(16 * Math.min(1, cd / total)), '#14121a', 0.7);
  }
  if (g.boss && !g.boss.dead) {
    const w = 100;
    d.rect(28, VIEW_H - 10, w + 4, 8, '#14121a');
    d.rect(29, VIEW_H - 9, w + 2, 6, '#e8e4d8');
    d.rect(30, VIEW_H - 8, w, 4, '#14121a');
    const fill = Math.max(0, Math.round((w * g.boss.hp) / g.boss.maxHp));
    d.rect(30, VIEW_H - 8, fill, 4, '#ff0054');
    if (fill > 0) d.rect(30, VIEW_H - 8, fill, 1, '#ff7aa2');
  }
  // Timed world states, stacked beside the spell slot (clear of the boss bar).
  if (g.revealT > 0) {
    const ending = g.revealT < 1.5 && Math.floor(g.time * 8) % 2 === 0;
    d.rect(22, VIEW_H - 15, 38, 4, '#14121a', 0.8);
    d.rect(23, VIEW_H - 14, Math.min(36, Math.ceil(g.revealT * 6)), 2, ending ? '#ffffff' : '#b5e48c');
  }
  if (g.phase === 'b') {
    d.rect(22, VIEW_H - 20, 9, 4, '#14121a', 0.8);
    d.rect(23, VIEW_H - 19, 7, 2, Math.floor(g.time * 2) % 2 === 0 ? '#c77dff' : '#e0c2ff');
  }
}

/** Where the name / call-out banner sat last frame, so that it does not hop about. */
const bannerAt = { text: '', y: 20 };

/** Pick a row for the banner that hides neither the hearts, the boss nor the hero. */
function bannerY(g: Game, x: number, w: number): number {
  const rows = Math.ceil(maxHp(g.save) / 2 / HEART_COLS);
  const top = Math.max(20, 4 + rows * 8);
  const hits = (y: number, bx: number, by: number, bw: number, bh: number): boolean => x < bx + bw && x + w > bx && y < by + bh && y + 11 > by;
  const boss = g.boss && !g.boss.dead && !g.boss.off ? g.boss : null;
  const onBoss = (y: number): boolean => boss !== null && hits(y, boss.x - g.cam.x - 8, boss.y - g.cam.y - 16, boss.w + 16, boss.h + 24);
  const onHero = (y: number): boolean => hits(y, g.p.x - g.cam.x - 4, g.p.y - g.cam.y - 12, 18, 22);
  if (bannerAt.text === g.banner && !onBoss(bannerAt.y)) return bannerAt.y;
  const rowsToTry = [top, VIEW_H - 24, top + 16, 56, 76];
  const y = rowsToTry.find((r) => !onBoss(r) && !onHero(r)) ?? rowsToTry.find((r) => !onBoss(r)) ?? top;
  bannerAt.text = g.banner;
  bannerAt.y = y;
  return y;
}

// ------------------------------------------------------------- dark rooms
let darkCanvas: HTMLCanvasElement | null = null;
const lightMasks = new Map<number, HTMLCanvasElement>();

/** A pixel-crisp pool of light: solid inside `r`, a dithered rim of 5 px around it. */
function lightMask(r: number): HTMLCanvasElement {
  let m = lightMasks.get(r);
  if (m) return m;
  const size = (r + 5) * 2 + 1;
  m = document.createElement('canvas');
  m.width = m.height = size;
  const c = m.getContext('2d')!;
  c.fillStyle = '#fff';
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dist = Math.hypot(x - r - 5, y - r - 5);
      if (dist <= r || (dist <= r + 2.5 && (x + y) % 2 === 0) || (dist <= r + 5 && x % 2 === 0 && y % 2 === 0)) c.fillRect(x, y, 1, 1);
    }
  lightMasks.set(r, m);
  return m;
}

/** Darkness over the room, with pools of light at the hero and at every burning torch or campfire. */
function drawDarkness(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
  if (!darkCanvas) {
    darkCanvas = document.createElement('canvas');
    darkCanvas.width = VIEW_W;
    darkCanvas.height = VIEW_H;
  }
  const c = darkCanvas.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, VIEW_W, VIEW_H);
  c.fillStyle = 'rgba(8,6,14,0.86)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.globalCompositeOperation = 'destination-out';
  const light = (x: number, y: number, r: number): void => {
    const m = lightMask(r);
    c.drawImage(m, Math.round(x - cx) - r - 5, Math.round(y - cy) - r - 5);
  };
  light(g.p.x + 5, g.p.y + 2, 34);
  const flicker = Math.floor(g.time * 7) % 2;
  for (const a of g.actors) {
    if (a.off || a.remove || a.dead) continue;
    if ((a.type === 'torch' && a.d.lit === true) || a.type === 'rest') {
      if (a.x < cx - 48 || a.x > cx + VIEW_W + 32 || a.y < cy - 48 || a.y > cy + VIEW_H + 32) continue;
      light(a.x + a.w / 2, a.y + a.h / 2, 27 + flicker);
    }
  }
  ctx.drawImage(darkCanvas, 0, 0);
}

function drawDialog(g: Game, d: Draw): void {
  const dl = g.script.dialog;
  if (!dl) return;
  const opts = dl.options;
  if (opts) {
    const h = opts.length * 9 + 6;
    d.rect(40, VIEW_H - 22 - opts.length * 9 - 4, 116, h, '#14121a');
    opts.forEach((o, i) => {
      const y = VIEW_H - 22 - opts.length * 9 + i * 9;
      if (i === dl.index) d.text('>', 44, y, '#f5e663');
      d.text(o, 50, y, i === dl.index ? '#ffffff' : '#b9b4a6');
    });
  }
  const top = VIEW_H - (opts ? 20 : 34);
  const hgt = opts ? 18 : 32;
  d.rect(2, top, VIEW_W - 4, hgt, '#14121a');
  d.rect(3, top + 1, VIEW_W - 6, 1, '#e8e4d8');
  d.rect(3, top + hgt - 2, VIEW_W - 6, 1, '#e8e4d8');
  d.rect(3, top + 1, 1, hgt - 2, '#e8e4d8');
  d.rect(VIEW_W - 4, top + 1, 1, hgt - 2, '#e8e4d8');
  if (dl.speaker !== '') {
    const w = textWidth(dl.speaker) + 6;
    d.rect(6, top - 7, w, 9, '#14121a');
    d.text(dl.speaker, 9, top - 5, '#f5e663');
  }
  let left = Math.floor(dl.shown);
  (dl.pages[dl.page] ?? []).forEach((l, i) => {
    const part = l.slice(0, Math.max(0, left));
    left -= l.length;
    d.text(part, 8, top + 5 + i * LINE_HEIGHT, '#e8e4d8');
  });
  if (!opts && left >= 0 && Math.floor(d.time * 2.5) % 2 === 0) d.text('>', VIEW_W - 10, top + hgt - 9, '#f5e663');
}

// Reused every frame, so sorting the scene makes no garbage.
const floorList: Actor[] = [];
const mainList: Actor[] = [];
const overList: Actor[] = [];

export function renderGame(ctx: CanvasRenderingContext2D, g: Game, wallTime: number): void {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const ui = makeDraw(ctx, 0, 0, wallTime);
  if (g.mode === 'title' || !g.map) {
    g.ui.draw(g, ui);
    return;
  }
  const shake = g.shake > 0 && !g.save.settings.reduceFlash ? Math.round(Math.sin(g.time * 90) * 2) : 0;
  const cx = g.cam.x + shake;
  const cy = g.cam.y;
  const view: View = { originX: cx, originY: cy, scale: 1, width: VIEW_W, height: VIEW_H };
  const d = makeDraw(ctx, cx, cy, g.time);
  const map = g.map;
  drawLayer(ctx, map, 'ground', view, g.time);
  // Temporary ice and conditional terrain sit on top of the ground.
  for (const i of g.ice.keys()) d.sprite('ice', 0, (i % map.width) * TILE, Math.floor(i / map.width) * TILE, g.ice.get(i)! - g.time < 1.5 && Math.floor(g.time * 8) % 2 ? { alpha: 0.5 } : undefined);
  for (const [i, p] of g.patch) if (p.tile !== '') drawTile(ctx, p.tile, 0, (i % map.width) * TILE - cx, Math.floor(i / map.width) * TILE - cy, TILE);
  // One pass over the actors per frame (the overworld has several hundred):
  // sort what is on screen into its layer, and lay down "off" patch tiles.
  floorList.length = mainList.length = overList.length = 0;
  for (const a of g.actors) {
    if (a.type === 'patch') {
      if (!a.d.on && a.ent && typeof a.props.offTile === 'string' && a.props.offTile !== '') {
        for (let y = a.ent.y; y < a.ent.y + a.ent.h; y++) for (let x = a.ent.x; x < a.ent.x + a.ent.w; x++) drawTile(ctx, a.props.offTile, 0, x * TILE - cx, y * TILE - cy, TILE);
      }
      continue;
    }
    if (a.off || a.remove || (a.dead && a.type !== 'chest')) continue;
    // A boss is drawn even when it is off screen: its own draw() also paints
    // warnings (marks under the hero, bands across the room) far from its body.
    const roomBoss = a.type === 'boss' && (g.rooms.length === 0 || a.room === (g.room?.id ?? null));
    if (!roomBoss && (a.x + a.w <= cx - 32 || a.x >= cx + VIEW_W + 32 || a.y + a.h <= cy - 32 || a.y >= cy + VIEW_H + 32)) continue;
    (a.layer === 'floor' ? floorList : a.layer === 'main' ? mainList : overList).push(a);
  }
  drawLayer(ctx, map, 'objects', view, g.time);
  for (const a of floorList) drawActor(g, a, d);
  // Y-sorted: actors, the hero and the dog by the bottom edge of their hitbox.
  mainList.sort((p, q) => p.y + p.h - (q.y + q.h));
  const heroY = g.p.y + PLAYER.hitboxH;
  const dogY = g.dog ? g.dog.y + 8 : Infinity;
  let heroDone = false;
  let dogDone = g.dog === null;
  for (const a of mainList) {
    const y = a.y + a.h;
    if (!dogDone && dogY < y && (heroDone || dogY < heroY)) {
      drawDog(g, d);
      dogDone = true;
    }
    if (!heroDone && heroY < y) {
      drawPlayer(g, d);
      heroDone = true;
    }
    if (!dogDone && dogY < y) {
      drawDog(g, d);
      dogDone = true;
    }
    drawActor(g, a, d);
  }
  if (!dogDone && dogY < heroY) drawDog(g, d);
  if (!heroDone) drawPlayer(g, d);
  if (!dogDone && dogY >= heroY) drawDog(g, d);
  for (const s of g.shots) d.sprite(`shot:${s.kind}`, Math.floor(g.time * 10) % 2, s.x - 4, s.y - 4);
  drawLayer(ctx, map, 'foreground', view, g.time);
  for (const a of overList) drawActor(g, a, d);
  for (const f of g.fx) {
    const k = 1 - f.t / f.life;
    if (f.kind === 'text') {
      // Floating words: dark-edged so they read on any floor, and kept on screen.
      const text = (f.text ?? '').toUpperCase();
      const w = textWidth(text);
      const tx = Math.round(f.x - w / 2 - cx);
      const ty = Math.round(f.y - cy);
      if (tx > -w - 16 && tx < VIEW_W + 16 && ty > -16 && ty < VIEW_H + 16) drawTextOutlined(ctx, text, Math.max(2, Math.min(VIEW_W - w - 2, tx)), Math.max(12, Math.min(VIEW_H - 18, ty)), f.color);
    }
    else if (f.kind === 'ring') d.rect(f.x + f.vx * f.t * 2, f.y + f.vy * f.t * 2, k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1, f.color, k);
    else if (f.kind === 'puff' || f.kind === 'gust') {
      // a soft round puff that thins to a speck
      if (k > 0.4) { d.rect(f.x - 1, f.y, 3, 1, f.color, k); d.rect(f.x, f.y - 1, 1, 3, f.color, k); }
      else d.rect(f.x, f.y, 1, 1, f.color, Math.min(1, k + 0.3));
    } else if (k > 0.55) {
      // a spark: bright core with a dimmer cross, shrinking to a point
      d.rect(f.x - 1, f.y - 1, 2, 2, f.color, k);
      d.rect(f.x - 1, f.y - 1, 1, 1, '#ffffff', k * 0.7);
    } else d.rect(f.x, f.y, 1, 1, f.color, Math.min(1, k + 0.25));
  }
  if (g.room?.dark && g.revealT <= 0) drawDarkness(ctx, g, cx, cy);
  if (g.phase === 'b') {
    // The far side of the rift: a violet cast and a shimmering frame.
    ctx.fillStyle = 'rgba(116,83,142,0.2)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = `rgba(199,125,255,${0.3 + 0.12 * Math.sin(g.time * 3)})`;
    ctx.fillRect(0, 0, VIEW_W, 2);
    ctx.fillRect(0, VIEW_H - 2, VIEW_W, 2);
    ctx.fillRect(0, 2, 2, VIEW_H - 4);
    ctx.fillRect(VIEW_W - 2, 2, 2, VIEW_H - 4);
  }
  if (g.revealT > 0) {
    // Revelation: a green cast that stutters during its last moments, as a
    // warning that revealed bridges and foes are about to fade.
    const ending = g.revealT < 1.5 && !g.save.settings.reduceFlash;
    const a = ending ? (Math.floor(g.time * 8) % 2 === 0 ? 0.03 : 0.16) : 0.08 + 0.04 * Math.sin(g.time * 6);
    ctx.fillStyle = `rgba(181,228,140,${a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.script.dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${Math.ceil(g.script.dark * 4) / 4})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.bannerT > 0 && g.mode === 'play' && !g.script.active) {
    const w = Math.min(VIEW_W, textWidth(g.banner) + 8);
    const x = Math.floor((VIEW_W - w) / 2);
    const y = bannerY(g, x, w);
    // Fades as a whole (box and words together) in four steps over its last half second.
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = Math.min(1, Math.ceil(g.bannerT * 8) / 4);
    ui.rect(x, y, w, 11, '#14121a');
    ctx.globalAlpha = Math.min(1, Math.ceil(g.bannerT * 8) / 4);
    ui.rect(x + 1, y + 10, w - 2, 1, '#3a3344');
    ctx.globalAlpha = Math.min(1, Math.ceil(g.bannerT * 8) / 4);
    ui.text(g.banner, x + 4, y + 3, '#e8e4d8');
    ctx.globalAlpha = prev;
  }
  // The HUD goes over the banner, so a long call-out never hides hearts or timers.
  if (!g.script.active || g.script.dialog) drawHud(ctx, g, ui);
  if (g.opts.playtest) drawTextOutlined(ctx, 'PLAYTEST', VIEW_W - textWidth('PLAYTEST') - 2, 22, '#ffb347');
  drawDialog(g, ui);
  if (g.mode !== 'play') g.ui.draw(g, ui);
  if (g.fade) {
    const t = g.fade.out ? g.fade.t : 1 - g.fade.t;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, Math.ceil(t * 4) / 4)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.flashT > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, g.flashT * 4)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
