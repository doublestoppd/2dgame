// Draws the whole game. The world is painted at the native 160x144 into an
// off-screen buffer and enlarged by UI_SCALE onto the canvas (square pixels);
// HUD, dialogue, banners and menus are then drawn over it on the finer grid.

import { PLAYER, TILE, UI_SCALE, VIEW_H, VIEW_W } from '../core/config';
import type { Facing } from '../core/movement';
import { BOSSES } from '../game/bossapi';
import { BEHAVIORS } from '../game/behaviors';
import { FACE, type Game } from '../game/game';
import type { Actor, Draw } from '../game/types';
import { THEME as T } from '../game/uikit';
import { drawSprite, spriteSize } from './art';
import { clearBanner, drawBanner, drawDialog, drawHud, drawScreens, drawSkipPrompt, drawToast, makeUiDraw, resetBanner, stepBanner } from './hud';
import { drawBarrier } from './gates';
import { sceneOrder, type Standing } from './order';
import { newGate, stepGate } from './place';
import { drawText, drawTextOutlined, textWidth } from './pixelFont';
import { TERRAIN, type GameMap, type LayerName } from '../core/mapFormat';
import { drawLayer, drawTile } from './renderer';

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
  if (a.type === 'obstacle' || a.type === 'spent') return drawBarrier(g, a, d);
  if (a.type === 'mechanism') {
    for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) d.sprite(a.sprite, a.frame, x, y);
    return;
  }
  if (a.type === 'door' && !a.solid) return d.sprite(a.sprite, 1, a.x, a.y);
  let frame = a.frame;
  let flip = false;
  let alpha = 1;
  if (a.type === 'npc') frame = DIR[a.facing] * 2 + (a.d.step ? Math.floor(g.time * 6) % 2 : 0);
  if (a.type === 'boat') return d.sprite(a.sprite, frame, a.x - 1, a.y - 4 + Math.round(Math.sin(g.time * 2)), { flip: a.facing === 'left' });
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
  // (Nothing frozen is about to strike, so the wind-up blink stops under the ice.)
  const tele = a.d.tele === true && a.frozen <= 0 && Math.floor(g.time * 12) % 2 === 0;
  d.sprite(a.sprite, frame, sx, sy, { flip, alpha, flash: a.flash > 0 || tele });
  const foe = a.type === 'enemy' || a.type === 'boss';
  // (A boss's own parts, such as the Maw's tentacles, are glazed like any foe.)
  if (!foe && a.frozen <= 0) return;
  if (a.frozen > 0 && alpha > 0.3) {
    // Glazed in ice: a pale wash over the body (blinking as it thaws) and two glints.
    const thaw = a.frozen < 0.8 && Math.floor(g.time * 10) % 2 === 0;
    if (!(a.flash > 0 || tele)) d.tint(a.sprite, frame, sx, sy, '#c9f1f7', thaw ? 0.3 : 0.6, flip);
    d.rect(sx + 3, sy + 4, 1, 3, '#ffffff', 0.9);
    d.rect(sx + 2, sy + 5, 3, 1, '#ffffff', 0.9);
    d.rect(sx + sw - 5, sy + sw - 6, 1, 1, '#ffffff', 0.9);
    d.rect(a.x - 1, a.y + a.h - 1, a.w + 2, 2, '#abdcd8', 0.7);
  }
  if (foe && alpha > 0.3) drawStatus(g, a, d, sx + sw / 2, sy);
}

function drawPlayer(g: Game, d: Draw): void {
  const p = g.p;
  if (p.hidden || p.dead) return;
  if (p.inv > 0 && p.dodgeT <= 0 && Math.floor(g.time * 15) % 2 === 0 && !g.script.active) return;
  const x = Math.round(p.x) - PLAYER.hitboxOffsetX;
  const y = Math.round(p.y) - PLAYER.hitboxOffsetY;
  const swim = g.canSwim ? 'hero:swimvest' : 'hero:swim';
  if (p.hop) {
    // Off the ledge: up a little, then down, his shadow going ahead of him.
    d.rect(x + 4, y + 14, 8, 2, '#1f1a24', 0.35);
    d.sprite('hum:hero', DIR[p.facing] * 2 + 1, x, y - Math.round(Math.sin(p.hop.t * Math.PI) * 9));
    return;
  }
  if (p.wet && p.fallT > 0) {
    // In over his head for a moment, arms going, then he climbs out.
    if (p.fallT > 0.12) d.sprite('hero:swim', DIR[p.facing] * 2 + (Math.floor(p.fallT * 14) % 2), x, y + 3 + Math.round(Math.sin((0.5 - p.fallT) * 8) * 3));
    return;
  }
  if (p.fallT > 0) {
    if (p.fallT > 0.25) d.sprite('hum:hero', DIR[p.facing] * 2, x, y + Math.round((0.5 - p.fallT) * 12), { alpha: p.fallT * 2 });
    return;
  }
  const frame = DIR[p.facing] * 2 + (p.moving ? Math.floor(p.anim / PLAYER.animFrameTime) % 2 : 0);
  if (p.swim) {
    // Head and shoulders above the water: the pose carries its own ripples and paddling arms.
    d.sprite('fishing', Math.floor(g.time * 3) % 2, x, y + 6, { alpha: 0.7 });
    d.sprite(swim, DIR[p.facing] * 2 + (Math.floor(g.time * (p.moving ? 6 : 3)) % 2), x, y + 3);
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
  if (g.terrainAtPx(dog.x + 6, dog.y + 4) === TERRAIN.deep) {
    // Paddling: only his head and back show, with a ring of ripples.
    d.sprite('fishing', Math.floor(g.time * 3) % 2, Math.round(dog.x) - 3, Math.round(dog.y) - 3, { alpha: 0.6 });
    d.sprite('dog:swim', DIR[dog.facing] * 2 + (Math.floor(g.time * 5) % 2), Math.round(dog.x) - 3, Math.round(dog.y) - 5);
    return;
  }
  const frame = dog.sit && !dog.moving ? 8 : DIR[dog.facing] * 2 + (dog.moving ? Math.floor(dog.anim * 8) % 2 : 0);
  d.sprite('dog', frame, Math.round(dog.x) - 3, Math.round(dog.y) - 8);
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
const falling: [Actor, number][] = [];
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
  light(g.p.x + 5, g.p.y + 2, 34 + g.ring('glow'));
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

let worldCanvas: HTMLCanvasElement | null = null;
/** What the world buffer currently shows: a frame in which nothing moved is not painted again. */
let worldKey = '';

// Tile layers change only when the camera crosses a tile edge or an animated
// tile ticks (a few times a second), so each is kept in a buffer one tile
// larger than the view and blitted with the sub-tile offset: three blits a
// frame instead of ~400. Crossing a tile edge scrolls the buffer and paints
// only the new row or column; a layer with nothing animated in view ignores
// the animation clock.
interface LayerCache {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** What drawLayer paints through: counts animated tiles and shifts strips into place. */
  pen: CanvasRenderingContext2D;
  map: GameMap | null;
  tx: number;
  ty: number;
  f2: number;
  f4: number;
  /** Bit 1: a two-frame tile is in the buffer; bit 2: a four-frame one. */
  anim: number;
  ox: number;
  oy: number;
}
const layerCaches = new Map<LayerName, LayerCache>();
const BUF_W = VIEW_W + TILE;
const BUF_H = VIEW_H + TILE;

function makeLayerCache(): LayerCache {
  const canvas = document.createElement('canvas');
  canvas.width = BUF_W;
  canvas.height = BUF_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const c: LayerCache = { canvas, ctx, pen: ctx, map: null, tx: 0, ty: 0, f2: -1, f4: -1, anim: 0, ox: 0, oy: 0 };
  // drawLayer only blits tiles (and fills a square for a missing one).
  const pen = {
    set fillStyle(v: string) { ctx.fillStyle = v; },
    fillRect: (x: number, y: number, w: number, h: number): void => ctx.fillRect(x + c.ox, y + c.oy, w, h),
    drawImage: (img: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void => {
      if (img.width > sw) c.anim |= img.width > sw * 2 ? 2 : 1;
      ctx.drawImage(img, sx, sy, sw, sh, dx + c.ox, dy + c.oy, dw, dh);
    },
  };
  c.pen = pen as unknown as CanvasRenderingContext2D;
  return c;
}

/** Paint the cells of one part of the buffer (in buffer pixels, tile aligned). */
function paintCells(c: LayerCache, map: GameMap, layer: LayerName, x: number, y: number, w: number, h: number, time: number): void {
  c.ctx.save();
  c.ctx.beginPath();
  c.ctx.rect(x, y, w, h);
  c.ctx.clip();
  c.ctx.clearRect(x, y, w, h);
  c.ox = x;
  c.oy = y;
  // One pixel short, so the range ends on the last cell inside the part.
  drawLayer(c.pen, map, layer, { originX: c.tx * TILE + x, originY: c.ty * TILE + y, scale: 1, width: w - 1, height: h - 1 }, time);
  c.ctx.restore();
}

export function drawLayerCached(ctx: CanvasRenderingContext2D, map: GameMap, layer: LayerName, cx: number, cy: number, time: number): void {
  let c = layerCaches.get(layer);
  if (!c) layerCaches.set(layer, (c = makeLayerCache()));
  const tx = Math.floor(cx / TILE);
  const ty = Math.floor(cy / TILE);
  const f2 = Math.floor(time * 2);
  const f4 = Math.floor(time * 3);
  const dx = tx - c.tx;
  const dy = ty - c.ty;
  const ticked = ((c.anim & 1) !== 0 && f2 !== c.f2) || ((c.anim & 2) !== 0 && f4 !== c.f4);
  if (c.map !== map || ticked || Math.abs(dx) > 1 || Math.abs(dy) > 1) {
    c.map = map;
    c.tx = tx;
    c.ty = ty;
    c.anim = 0;
    paintCells(c, map, layer, 0, 0, BUF_W, BUF_H, time);
    c.f2 = f2;
    c.f4 = f4;
  } else if (dx !== 0 || dy !== 0) {
    // One tile over: slide what is there and paint the strip that came into view.
    c.ctx.globalCompositeOperation = 'copy';
    c.ctx.drawImage(c.canvas, -dx * TILE, -dy * TILE);
    c.ctx.globalCompositeOperation = 'source-over';
    c.tx = tx;
    c.ty = ty;
    if (dx !== 0) paintCells(c, map, layer, dx > 0 ? BUF_W - TILE : 0, 0, TILE, BUF_H, time);
    if (dy !== 0) paintCells(c, map, layer, 0, dy > 0 ? BUF_H - TILE : 0, BUF_W, TILE, time);
  }
  if (c.anim === 0) {
    // Nothing animated: the clock is free to run on.
    c.f2 = f2;
    c.f4 = f4;
  }
  ctx.drawImage(c.canvas, Math.round(tx * TILE - cx), Math.round(ty * TILE - cy));
}

/** The gateway of the dungeon being cleared, for its closing. */
const gate = newGate();

// Reused every frame, so sorting the scene makes no garbage.
const floorList: Actor[] = [];
const mainList: Actor[] = [];
const overList: Actor[] = [];
const orderList: Standing[] = [];

export function renderGame(out: CanvasRenderingContext2D, g: Game, wallTime: number): void {
  // The canvas backing store holds the hi-res interface grid.
  if (out.canvas.width !== VIEW_W * UI_SCALE || out.canvas.height !== VIEW_H * UI_SCALE) {
    out.canvas.width = VIEW_W * UI_SCALE;
    out.canvas.height = VIEW_H * UI_SCALE;
  }
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalAlpha = 1;
  out.imageSmoothingEnabled = false;
  const ui = makeUiDraw(out, wallTime);
  if (g.mode === 'title' || !g.map) {
    out.fillStyle = '#000';
    out.fillRect(0, 0, out.canvas.width, out.canvas.height);
    drawScreens(out, g, wallTime);
    resetBanner();
    return;
  }
  // ---- world pass: native resolution, off screen
  if (!worldCanvas) {
    worldCanvas = document.createElement('canvas');
    worldCanvas.width = VIEW_W;
    worldCanvas.height = VIEW_H;
  }
  const shake = g.shake > 0 && !g.save.settings.reduceFlash ? Math.round(Math.sin(g.time * 90) * 2) : 0;
  const cx = g.cam.x + shake;
  const cy = g.cam.y;
  const map = g.map;
  // The simulation stands still behind menus and the game-over screen: the
  // world buffer is then reused as it is.
  const key = `${map.id}|${g.time}|${cx}|${cy}|${g.phase}|${g.p.x}|${g.p.y}|${g.p.dead}|${g.actors.length}|${g.script.dark}|${g.mode}`;
  if (g.mode === 'play' || key !== worldKey) {
    worldKey = key;
    paintWorld(worldCanvas, g, cx, cy);
  }
  // ---- compose, then the interface pass on the hi-res grid
  out.drawImage(worldCanvas, 0, 0, VIEW_W * UI_SCALE, VIEW_H * UI_SCALE);
  const named = stepBanner(g);
  if (named && g.mode === 'play' && !g.script.active) drawBanner(out, g, ui);
  else clearBanner();
  // The HUD goes over the banner, so a long call-out never hides hearts or timers.
  if (!g.script.active || g.script.dialog) drawHud(g, ui);
  if (g.mode === 'play' && !g.script.active) drawToast(out, g, ui);
  if (g.opts.playtest) ui.text('PLAYTEST', VIEW_W - T.margin - 2, 24, '#ffb347', { font: 'tiny', outline: true, align: 'right' });
  drawDialog(g, ui);
  drawSkipPrompt(g, ui);
  drawScreens(out, g, wallTime);
  if (g.fade) {
    const t = g.fade.out ? g.fade.t : 1 - g.fade.t;
    out.fillStyle = `rgba(0,0,0,${Math.min(1, Math.ceil(t * 8) / 8)})`;
    out.fillRect(0, 0, out.canvas.width, out.canvas.height);
  }
  if (g.flashT > 0) {
    out.fillStyle = `rgba(255,255,255,${Math.min(0.7, g.flashT * 4)})`;
    out.fillRect(0, 0, out.canvas.width, out.canvas.height);
  }
}

/** "The gateway closes": a violet oval where the guardian stood draws shut (`closing` runs from 0 to 1). */
function drawGate(d: WorldDraw, x: number, y: number, closing: number, time: number): void {
  const r = 15 * (1 - closing) * (1 - closing);
  const wob = closing < 0.7 ? Math.sin(time * 30) : 0;
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
    const half = Math.sqrt(Math.max(0, r * r - dy * dy)) * 0.65;
    if (half < 0.5) continue;
    d.rect(x - half - 1 + wob, y + dy, half * 2 + 2, 1, '#c77dff', 0.85);
    if (half > 2) d.rect(x - half + 1 + wob, y + dy, half * 2 - 2, 1, '#2a1245', 0.9);
  }
  if (r < 2) d.rect(x - 1, y - 1, 2, 2, '#ffffff', 1 - closing);
}

/** The world pass: native resolution, off screen. */
export function paintWorld(worldCanvas: HTMLCanvasElement, g: Game, cx: number, cy: number): void {
  const ctx = worldCanvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const d = makeDraw(ctx, cx, cy, g.time);
  const map = g.map;
  drawLayerCached(ctx, map, 'ground', cx, cy, g.time);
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
      // A bridge on its way down: the deck swings over from the side it is hinged on.
      if (a.d.fall !== undefined && a.ent) {
        const k = Math.min(1, (g.time - Number(a.d.fall)) / 0.35);
        falling.push([a, k * k]);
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
  drawLayerCached(ctx, map, 'objects', cx, cy, g.time);
  for (const [a, k] of falling) {
    // Not there yet: what lies under it still shows, and the shadow of the deck runs ahead.
    const e = a.ent!;
    const open = Math.ceil((1 - k) * e.w * 2) / 2;
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + open; x++) drawTile(ctx, 'lava', Math.floor(g.time * 3), x * TILE - cx, y * TILE - cy, TILE);
    d.rect(a.x, a.y, open * TILE, a.h, '#1f1a24', 0.2 + k * 0.5);
  }
  falling.length = 0;
  for (const a of floorList) drawActor(g, a, d);
  // The closing gateway stands behind everyone, the hero beside it included.
  const closing = stepGate(g, gate);
  if (closing >= 0) drawGate(d, gate.x, gate.y, closing, g.time);
  // Y-sorted: actors, the hero and the dog by the bottom edge of their hitbox.
  for (const it of sceneOrder(g, mainList, orderList)) {
    if (it === 'hero') drawPlayer(g, d);
    else if (it === 'dog') drawDog(g, d);
    else drawActor(g, it, d);
  }
  for (const s of g.shots) d.sprite(`shot:${s.kind}`, Math.floor(g.time * 10) % 2, s.x - 4, s.y - 4);
  drawLayerCached(ctx, map, 'foreground', cx, cy, g.time);
  for (const a of overList) drawActor(g, a, d);
  if (closing >= 0 && closing < 0.12 && !g.save.settings.reduceFlash) {
    ctx.fillStyle = `rgba(224,194,255,${(0.45 * (1 - closing / 0.12)).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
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
    else if (f.kind === 'light') {
      // A mote of light that hangs in the air and rises (cutscenes).
      const c = Math.min(1, k * 2);
      d.rect(f.x - 2, f.y - 1, 5, 3, f.color, c * 0.7);
      d.rect(f.x - 1, f.y - 2, 3, 5, f.color, c * 0.7);
      d.rect(f.x, f.y - 1, 1, 2, '#ffffff', c);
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
}
