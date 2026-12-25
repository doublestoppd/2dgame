// Draws the whole game (world, HUD, dialogue, menus) at native resolution.

import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import type { Facing } from '../core/movement';
import { BOSSES } from '../game/bossapi';
import { BEHAVIORS } from '../game/behaviors';
import { SPELLS } from '../game/data';
import { FACE, type Game } from '../game/game';
import { maxHp } from '../game/save';
import type { Actor, Draw } from '../game/types';
import { drawSprite } from './art';
import { drawText, LINE_HEIGHT, textWidth } from './pixelFont';
import { drawLayer, drawTile, type View } from './renderer';

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };

function makeDraw(ctx: CanvasRenderingContext2D, ox: number, oy: number, time: number): Draw {
  return {
    time,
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

function drawActor(g: Game, a: Actor, d: Draw): void {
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
  const big = a.type === 'enemy' && a.def?.size && Math.max(...a.def.size) > 16 ? 24 : 16;
  const sx = a.type === 'enemy' || a.type === 'npc' ? a.x + a.w / 2 - big / 2 : a.x;
  const sy = a.type === 'enemy' || a.type === 'npc' ? a.y + a.h - big : a.y;
  const tele = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
  d.sprite(a.sprite, frame, sx, sy, { flip, alpha, flash: a.flash > 0 || tele });
  if (a.frozen > 0) d.rect(a.x - 1, a.y - 1, a.w + 2, a.h + 2, '#abdcd8', 0.5);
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
    d.sprite('fishing', Math.floor(g.time * 3) % 2, x, y + 4);
    d.sprite('hum:hero', frame, x, y + 5, { alpha: 0.95 });
    d.rect(x + 1, y + 13, 14, 8, '#4a8db5', 0.75);
  } else d.sprite('hum:hero', frame, x, y, p.dodgeT > 0 ? { alpha: 0.6 } : undefined);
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

function drawHud(ctx: CanvasRenderingContext2D, g: Game, d: Draw): void {
  const s = g.save;
  const max = maxHp(s) / 2;
  for (let i = 0; i < max; i++) {
    const v = s.hp - i * 2;
    d.sprite('heart', v >= 2 ? 0 : v === 1 ? 1 : 2, 2 + (i % 8) * 8, 2 + Math.floor(i / 8) * 8);
  }
  const crowns = String(s.crowns);
  d.sprite('crown', 0, VIEW_W - 11 - textWidth(crowns), 2);
  d.text(crowns, VIEW_W - 2 - textWidth(crowns), 4, '#e8e4d8');
  if (g.dungeonId) {
    const keys = String(s.keys[g.dungeonId] ?? 0);
    d.sprite('keyicon', 0, VIEW_W - 11 - textWidth(keys), 11);
    d.text(keys, VIEW_W - 2 - textWidth(keys), 13, '#e8e4d8');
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
    d.rect(29, VIEW_H - 9, w + 2, 6, '#14121a');
    d.rect(30, VIEW_H - 8, Math.max(0, Math.round((w * g.boss.hp) / g.boss.maxHp)), 4, '#ff0054');
  }
  if (g.revealT > 0) d.rect(22, VIEW_H - 4, Math.round(g.revealT * 6), 2, '#b5e48c');
  if (g.phase === 'b') d.rect(22, VIEW_H - 7, 6, 2, '#c77dff');
  void ctx;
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
  for (const a of g.actors) {
    if (a.type === 'patch' && !a.d.on && a.ent && typeof a.props.offTile === 'string' && a.props.offTile !== '') {
      for (let y = a.ent.y; y < a.ent.y + a.ent.h; y++) for (let x = a.ent.x; x < a.ent.x + a.ent.w; x++) drawTile(ctx, a.props.offTile, 0, x * TILE - cx, y * TILE - cy, TILE);
    }
  }
  drawLayer(ctx, map, 'objects', view, g.time);
  const visible = (a: Actor): boolean => !a.off && !a.remove && !(a.dead && a.type !== 'chest') && a.x + a.w > cx - 32 && a.x < cx + VIEW_W + 32 && a.y + a.h > cy - 32 && a.y < cy + VIEW_H + 32;
  for (const a of g.actors) if (a.layer === 'floor' && visible(a)) drawActor(g, a, d);
  const main: { y: number; draw: () => void }[] = [];
  for (const a of g.actors) if (a.layer === 'main' && visible(a)) main.push({ y: a.y + a.h, draw: () => drawActor(g, a, d) });
  main.push({ y: g.p.y + PLAYER.hitboxH, draw: () => drawPlayer(g, d) });
  if (g.dog) main.push({ y: g.dog.y + 8, draw: () => drawDog(g, d) });
  main.sort((a, b) => a.y - b.y);
  for (const m of main) m.draw();
  for (const s of g.shots) d.sprite(`shot:${s.kind}`, Math.floor(g.time * 10) % 2, s.x - 4, s.y - 4);
  drawLayer(ctx, map, 'foreground', view, g.time);
  for (const a of g.actors) if (a.layer === 'over' && visible(a)) drawActor(g, a, d);
  for (const f of g.fx) {
    const k = 1 - f.t / f.life;
    if (f.kind === 'text') d.text(f.text ?? '', f.x - textWidth(f.text ?? '') / 2, f.y, f.color);
    else if (f.kind === 'ring') d.rect(f.x + f.vx * f.t * 2, f.y + f.vy * f.t * 2, 2, 2, f.color, k);
    else d.rect(f.x - 1, f.y - 1, f.kind === 'puff' || f.kind === 'gust' ? 3 : 2, f.kind === 'puff' || f.kind === 'gust' ? 3 : 2, f.color, k);
  }
  if (g.room?.dark && g.revealT <= 0) {
    // Dark rooms: only a pool of light around the player.
    const px = Math.round(g.p.x + 5 - cx);
    const py = Math.round(g.p.y + 4 - cy);
    ctx.fillStyle = 'rgba(8,6,14,0.82)';
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.arc(px, py, 34, 0, Math.PI * 2, true);
    ctx.fill();
  }
  if (g.phase === 'b') {
    ctx.fillStyle = 'rgba(116,83,142,0.18)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.revealT > 0) {
    ctx.fillStyle = `rgba(181,228,140,${0.08 + 0.04 * Math.sin(g.time * 6)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (g.script.dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${Math.ceil(g.script.dark * 4) / 4})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (!g.script.active || g.script.dialog) drawHud(ctx, g, ui);
  if (g.bannerT > 0 && g.mode === 'play' && !g.script.active) {
    const w = textWidth(g.banner) + 8;
    const x = Math.floor((VIEW_W - w) / 2);
    ui.rect(x, 20, w, 11, '#14121a', Math.min(1, g.bannerT));
    ui.text(g.banner, x + 4, 23, '#e8e4d8');
  }
  if (g.opts.playtest) ui.text('PLAYTEST', VIEW_W - textWidth('PLAYTEST') - 2, VIEW_H - 7, '#ffb347');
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
