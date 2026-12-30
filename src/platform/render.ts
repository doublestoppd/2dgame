// Draws the whole game. The world is painted at the native 160x144 into an
// off-screen buffer and enlarged by UI_SCALE onto the canvas (square pixels);
// HUD, dialogue, banners and menus are then drawn over it on the finer grid.

import { LIVE } from './art/mainthings';
import { PLAYER, TILE, UI_SCALE, VIEW_H, VIEW_W } from '../core/config';
import type { Facing } from '../core/movement';
import { isEvening } from '../game/beats';
import { BOSSES } from '../game/bossapi';
import { PLUNGE } from '../game/shield';
import { ECHO_HURT, echoWear } from '../game/echo';
import { spinning } from '../game/spin';
import { BEHAVIORS, sawAt, WITHER } from '../game/behaviors';
import { FACE, type Game } from '../game/game';
import { DOOR_LIT, doorLamps, flagLeft, fromBehind, hauling, lookOf, LIGHT, patchWarns, shiver, WARN, WOBBLE } from '../game/looks';
import { breachSize, openingActive } from '../game/opening';
import { poseBeat } from '../game/script';
import { defineSprite } from '../game/sprites';
import type { Actor, Draw } from '../game/types';
import { THEME as T } from '../game/uikit';
import { covered, lineLit, lineWarns, type Wire, type WireCell, wireLive } from '../game/wires';
import { GLOW_TIME } from '../game/cues';
import { drawSprite, spriteSize } from './art';
import { drawMarks } from './foemarks';
import { mirrored, piecesOf } from '../game/foes/table';
import { effects } from './fx/hooks';
import { drawShots, rim } from './fx/danger';
import { heroFalls } from './fx/combat/hero';
import { penFor } from './fx/combat/pen';
import { OBJECTS } from './art/objects';
import { drawWandLight } from './art/seal';
import { wandFresh } from '../game/bossend';
import { spellFrame, spellHitFrame } from './art/spellanim';
import { clearBanner, drawBanner, drawCaption, drawDialog, drawGoalNote, drawHud, drawScreens, drawTip, drawSkipPrompt, drawToast, makeUiDraw, resetBanner, stepBanner } from './hud';
import { dogView } from './dogview';
import { digOn, drawBarrier, drawRemains } from './gates';
import { filmBackdrop, filmFrame, filmWords } from './art/shots/view';
import { sceneOrder, type Standing } from './order';
import { isWallPicture } from './art/tiles_dungeon';
import { drawKept, patchTile, surveyPatches, wallTile } from './patches';
import { keepBehind, showBehind } from './peek';
import { newGate, stepGate } from './place';
import { drawText, drawTextOutlined, textWidth } from './pixelFont';
import { critterLift, stoneOf } from '../game/critters';
import { getTileId, TERRAIN, type GameMap, type LayerName, type MapEntity } from '../core/mapFormat';
import { drawMillSails, drawMillShades } from './mills';
import { drawLayer, drawTile } from './renderer';
import { drawStirring, type Drive } from './stirring';
import { windAt } from './fx/world/wind';
import { rot } from './rot';

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };

/** The game's Draw plus renderer-only extras. */
interface WorldDraw extends Draw {
  /** The sprite's silhouette in one colour (status glazes). */
  tint(id: string, frame: number, x: number, y: number, color: string, alpha: number, flip: boolean): void;
  /** Water over the lowest `depth` rows of what was just drawn on (x, y - depth .. y), and the ripple around it. */
  wade(x: number, y: number, w: number, depth: number, moving: boolean): void;
  /** The picture of a tile. */
  tile(id: string, x: number, y: number): void;
}

function makeDraw(ctx: CanvasRenderingContext2D, ox: number, oy: number, time: number): WorldDraw {
  return {
    time,
    tint: (id, frame, x, y, color, alpha, flip) => drawSprite(ctx, id, frame, Math.round(x - ox), Math.round(y - oy), { tint: color, alpha, flip }),
    sprite: (id, frame, x, y, opts) => drawSprite(ctx, id, frame, Math.round(x - ox), Math.round(y - oy), opts),
    tile: (id, x, y) => drawTile(ctx, id, Math.floor(time * 2), Math.round(x - ox), Math.round(y - oy), TILE),
    rect: (x, y, w, h, color, alpha) => {
      if (alpha !== undefined) ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x - ox), Math.round(y - oy), Math.round(w), Math.round(h));
      ctx.globalAlpha = 1;
    },
    text: (text, x, y, color) => drawText(ctx, text, Math.round(x - ox), Math.round(y - oy), color),
    wade: (x, y, w, depth, moving) => {
      const c = layerCaches.get('ground');
      const sx = Math.round(x - ox), sy = Math.round(y - oy) - depth;
      if (!c) return;
      // the same water that lies in the ground buffer, put back over the feet
      const bx = sx - Math.round(c.tx * TILE - ox), by = sy - Math.round(c.ty * TILE - oy);
      if (bx < 0 || by < 0 || bx + w > BUF_W || by + depth > BUF_H) return;
      ctx.drawImage(c.canvas, bx, by, w, depth, sx, sy, w, depth);
      rot.over(ctx, ox, oy, sx, sy, w, depth);
      const beat = Math.floor(time * (moving ? 7 : 2.5)) % 2;
      const line = (dx: number, dy: number, n: number, color: string): void => { ctx.fillStyle = color; ctx.fillRect(sx + dx, sy + dy, n, 1); };
      const a = 2 - beat;
      line(a + 1, 0, w - 2 * a - 2, '#f0fbf6');
      line(a - 1, 1, 2, '#f0fbf6');
      line(w - a - 1, 1, 2, '#f0fbf6');
      line(a + 1, 1, w - 2 * a - 2, '#4a82ad');
      line(a + 1, 2, w - 2 * a - 2, '#a9dcda');
    },
  };
}

/** Is there open water at this point that somebody would stand in (0: no, 1: to the ankles, 2: over his head)? */
function waterAt(g: Game, x: number, y: number): 0 | 1 | 2 {
  const t = g.terrainAtPx(x, y);
  if (t !== TERRAIN.shallow && t !== TERRAIN.deep && t !== TERRAIN.current) return 0;
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (g.patch.has(ty * g.map.width + tx)) return 0;
  const id = getTileId(g.map, 'ground', tx, ty);
  return id === 'shallows' ? 1 : id === 'water' || id === 'current' ? 2 : 0;
}

// Signs over a fight. The rules raise them by name ("GUARD"); the player sees a
// picture: a shield that turns the blow away, a cracked one, or a cross mark.
const SIGN_INK = { k: '#1a1422', w: '#ffffff', c: '#9fd3e6', y: '#ffe066', o: '#f1a64e', r: '#e0668a' };
defineSprite('sign:guard', SIGN_INK, ['.kkkkkkk.', 'kcwwcccck', 'kcwccccck', 'kccccccck', 'kccccccck', '.kccccck.', '..kccck..', '...kck...', '....k....']);
defineSprite('sign:open', SIGN_INK, ['.kkk.kkk.', 'kyyk.kyyk', 'kywyk.kyk', 'kyyk.kyyk', 'kyyyk.kyk', '.kyk.kyk.', '..kyk.k..', '...k.k...', '.........']);
defineSprite('sign:no', SIGN_INK, ['.kk...kk.', 'krrk.krrk', 'krrrkrrrk', '.krrrrrk.', '..krrrk..', '.krrrrrk.', 'krrrkrrrk', 'krrk.krrk', '.kk...kk.']);
const GUARDED = new Set(['GUARD', 'TOO SOON', 'ABSORBED', 'REGROWN', '3 COILS', '4 COILS']);
const WRONG = new Set(['A COPY', 'TOO WET', 'TOO HIGH']);
/** The picture for a sign raised in a fight. */
export const signOf = (word: string): string => (GUARDED.has(word) ? 'sign:guard' : WRONG.has(word) ? 'sign:no' : 'sign:open');

/** Sprite and frame of somebody who holds an acting pose right now, or null (see ["pose"] in script.ts). `own`: how he is when nobody tells him anything (the npc's field "pose"). */
function posed(g: Game, id: string, sprite: string, facing: Facing, own = ''): { id: string; frame: number } | null {
  const pose = g.script.poses.get(id) ?? (own === '' ? undefined : { name: own, rate: 0.6, at: 0 });
  if (!pose) return null;
  const key = `${sprite}:${pose.name}`;
  // (A name nobody has drawn shows the plain figure rather than nothing.)
  return OBJECTS[key] ? { id: key, frame: DIR[facing] * 2 + poseBeat(pose, g.time) } : null;
}

/** A ball of light (a soul on its way, a bolt from a hand): "orb:#8ab4ff". */
function drawOrb(d: Draw, x: number, y: number, color: string, time: number): void {
  const bob = Math.round(Math.sin(time * 4));
  const r = 4 + (Math.floor(time * 8) % 2);
  d.rect(x - r - 2, y - 1 + bob, r * 2 + 4, 2, color, 0.25);
  d.rect(x - 1, y - r - 2 + bob, 2, r * 2 + 4, color, 0.25);
  d.rect(x - r + 1, y - r + 1 + bob, r * 2 - 2, r * 2 - 2, color, 0.45);
  d.rect(x - 3, y - 2 + bob, 6, 4, color);
  d.rect(x - 2, y - 3 + bob, 4, 6, color);
  d.rect(x - 1, y - 1 + bob, 2, 2, '#ffffff');
}

/** Burning / stunned markers over a sprite whose top-centre is (cx, top). */
function drawStatus(g: Game, a: Actor, d: Draw, cx: number, top: number): void {
  if (a.burn > 0 && !effects.on) {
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

/** Pictures on a wall that begin right under the hearts, or end under the counters: there is no other place for them beside the door. */
const WALL_PICTURE = /^(tally_beam|choirmural|walkermural|crossednames)_/;
/** He stands before one of them and looks up at it, with nothing alive in the room: then it is seen whole. */
export function overPicture(g: Game): boolean {
  if (g.p.moving || g.p.facing !== 'up' || g.dungeonId === '') return false;
  const x0 = Math.floor(g.cam.x / TILE), y0 = Math.floor(g.cam.y / TILE), foot = Math.floor(g.p.y / TILE);
  if (foot - y0 > 4) return false;
  let seen = false;
  for (let y = y0; y < y0 + 2 && !seen; y++) for (const x of [0, 1, 2, 7, 8, 9]) for (const layer of ['foreground', 'objects'] as const) if (WALL_PICTURE.test(getTileId(g.map, layer, x0 + x, y) ?? '')) seen = true;
  return seen && !g.actors.some((a) => (a.type === 'enemy' || a.type === 'boss') && !a.off && !a.dead && !a.remove && a.room === (g.room?.id ?? null));
}

/**
 * Do the hearts and the counters show? In a talk they do. A scene has the picture to itself, or they would blink in and out
 * with every line, over whatever it is about; only where he gets something, or is asked for something, does it matter what he has.
 */
export function hudShown(g: Game): boolean {
  const { active, dialog: d, staged } = g.script;
  if (g.cinema.bare || overPicture(g)) return false;
  if (!active) return true;
  return d !== null && !d.top && !openingActive(g) && (!staged || d.speaker === '' || d.options !== null);
}

function drawActor(g: Game, a: Actor, d: WorldDraw, behind?: string | null): void {
  if (effects.hides(g, a)) return;
  const b = BEHAVIORS[a.type];
  // A boss with its own draw() hook draws itself; others use the sprite.
  if (a.type === 'boss' && BOSSES[String(a.props.boss)]?.draw) {
    b?.draw?.(a, g, penFor(g, a, d));
    return;
  }
  if (a.twin) {
    // The other side of a door: the same picture, in this cell. (Once it is open there is only the doorway.)
    const t = a.twin;
    if (!t.solid && g.time - Number(t.d.openAt ?? -9) > DOOR_LIT) return;
    const { x, y } = t;
    t.x = a.x;
    t.y = a.y;
    drawActor(g, t, d, a.room);
    t.x = x;
    t.y = y;
    return;
  }
  if (a.type === 'relic' || a.type === 'wayring' || a.type === 'tablet' || (a.d.fell !== undefined && b?.draw && a.type !== 'boss')) return b!.draw!(a, g, penFor(g, a, d));
  const stone = a.type === 'critter' ? stoneOf(a) : null;
  if (stone) d.rect(stone.x - 1, stone.y - 1, 3, 2, '#5e5a58');
  if (a.sprite === '' || (a.d.hid && a.d.show !== true)) return;
  if (a.sprite === 'tile') {
    const id = String(a.props.tile);
    // (The chain of a barred door runs while the bar goes up; what hangs in a wall brings the wall of this room with it.)
    if (id.startsWith('pull_')) return d.sprite(`prop:${id}`, hauling(g) ? Math.floor(g.time * 12) % 2 : 0, a.x, a.y);
    return d.tile(isWallPicture(id) ? wallTile(g, id, a.x / TILE, a.y / TILE) : id, a.x, a.y);
  }
  if (a.sprite.startsWith('orb:')) return drawOrb(d, a.x + a.w / 2, a.y + a.h / 2, a.sprite.slice(4), g.time);
  const pose = a.type === 'npc' ? posed(g, a.id, a.sprite, a.facing, String(a.props.pose ?? '')) : null;
  // (His dark coat is lost on the dark floor of his hall: a pale edge round him, as in the fight.)
  if (a.type === 'npc' && g.map.id === 'veil_citadel' && /vaelkor$/.test(a.sprite)) {
    const id = pose?.id ?? a.sprite, n = spriteSize(id), f = pose?.frame ?? DIR[a.facing] * 2 + (a.d.step ? Math.floor(g.time * 6) % 2 : 0);
    for (const [ex, ey] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) d.tint(id, f, a.x + a.w / 2 - n.w / 2 + ex, a.y + a.h - n.h + ey, '#a48cc8', 1, false);
  }
  if (pose) { const n = spriteSize(pose.id); return d.sprite(pose.id, pose.frame, a.x + a.w / 2 - n.w / 2, a.y + a.h - n.h); }
  if (a.type === 'obstacle' || a.type === 'spent') return drawBarrier(g, a, d);
  if (a.type === 'bound') {
    d.sprite(a.sprite, 0, a.x, a.y);
    const shake = shiver(a, g.time) < WOBBLE ? (Math.floor(g.time * 30) % 2 === 0 ? 1 : -1) : 0;
    const age = (g.time - Number(a.d.fellAt ?? -9)) / WITHER;
    const down = Number(a.d.down ?? 0);
    for (let i = down - (age < 1 ? 1 : 0); i < Number(a.d.all ?? 0); i++) d.sprite(`bind:${i % 3}`, i < down ? (age < 0.4 ? 1 : 2) : 0, a.x - 2 + shake, a.y - 2 + (i < down ? Math.floor(age * 5) : 0));
    return;
  }
  if (a.type === 'mark' && !a.ent) return drawRemains(a, d);
  if (a.type === 'dig') return d.sprite(digOn(getTileId(g.map, 'ground', Math.floor(a.x / TILE), Math.floor(a.y / TILE)) ?? ''), a.frame, a.x, a.y);
  if (a.type === 'foething') return drawThing(a, d);
  const look = lookOf(a, g);
  if (a.type === 'mechanism' && look) {
    for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) d.sprite(look.id, look.frame, x + look.dx, y + look.dy);
    return;
  }
  // The back of a door whose lock is worked from the other side: no emblem, only its braces. Nothing in this room opens it.
  if (a.type === 'door' && a.solid && fromBehind(a, g, behind ?? a.room)) return d.sprite('door:back', 0, a.x + (look?.dx ?? 0), a.y);
  if (look && a.type !== 'enemy') {
    d.sprite(look.id, look.frame, a.x + look.dx, a.y + look.dy, look.flip ? { flip: true } : undefined);
    // One small lamp for each thing the door waits for.
    const lamps = a.solid ? doorLamps(a, g) : [];
    lamps.forEach((on, i) => {
      const x = a.x + 8 - lamps.length * 2 + i * 4 + look.dx;
      d.rect(x, a.y - 1, 4, 4, '#1f1a24');
      d.rect(x + 1, a.y, 2, 2, on ? '#ffe066' : '#5a5660');
      if (on) d.rect(x + 1, a.y, 1, 1, '#ffffff');
    });
    return;
  }
  if (a.type === 'critter') {
    const size = spriteSize(a.sprite);
    const x = a.x + a.w / 2 - size.w / 2;
    const y = a.y + a.h - size.h;
    const lift = critterLift(a, g);
    if (lift > 0) d.rect(a.x + a.w / 2 - 4, a.y + a.h - 2, 8, 2, '#1f1a24', 0.3);
    // (Every other sheep looks the other way.)
    const flip = a.props.kind === 'sheep' ? (a.homeX / TILE + a.homeY / TILE) % 2 === 0 : a.facing === 'left';
    d.sprite(a.sprite, a.frame, x, y - lift, { flip });
    return;
  }
  if (a.type === 'door' && !a.solid) return d.sprite(a.sprite, 1, a.x, a.y);
  // (An enemy whose coat is off is drawn without it.)
  const sprite = look?.id ?? a.sprite;
  let frame = a.type === 'enemy' && a.def?.faceShield && look && !a.def.moves ? look.frame : a.frame;
  let flip = false;
  let alpha = 1;
  if (a.type === 'npc') frame = DIR[a.facing] * 2 + (a.d.step ? Math.floor(g.time * 6) % 2 : 0);
  // A thing on the stage: its corner is the corner of its cell, as with tiles, and what moves by itself moves.
  if (a.type === 'prop' && LIVE[a.sprite]) return d.sprite(a.sprite, Math.floor(g.time * LIVE[a.sprite]!) % spriteSize(a.sprite).frames, a.x, a.y);
  if (a.type === 'boat') return d.sprite(a.sprite, frame, a.x - 1, a.y - 1 + Math.round(Math.sin(g.time * 2)), { flip: a.facing === 'left' });
  if (a.type === 'enemy') {
    flip = mirrored(a);
    if (a.def?.ghost && g.revealT <= 0 && a.d.seen !== true) alpha = 0.14 + 0.4 * Math.max(0, Math.sin(g.time * 2.6 + a.homeX)) ** 8; // (Next to nothing, and now and then it shows through for an instant.)
  }
  // (It has run over an edge: it drops out of sight like the hero.)
  const down = a.d.plunge === undefined ? 0 : Math.min(1, (g.time - Number(a.d.plunge)) / PLUNGE);
  alpha *= 1 - down;
  // What lies there to be picked up lies in the middle of its cell.
  if (a.type === 'pickup') { const n = spriteSize(a.sprite); return d.sprite(a.sprite, a.frame, a.x + a.w / 2 - n.w / 2, a.y + a.h / 2 - n.h / 2); }
  // Sprites stand with their feet at the bottom-centre of the hitbox.
  const own = a.def?.poses ? spriteSize(sprite) : null;
  const big = a.type === 'enemy' && a.def?.size && (a.def.size[0] > 16 || a.def.size[1] > 16) ? 24 : 16;
  let sx = a.type === 'enemy' || a.type === 'npc' ? a.x + a.w / 2 - big / 2 : a.x;
  let sy = a.type === 'enemy' || a.type === 'npc' ? a.y + a.h - big : a.y;
  if (down > 0) sy += Math.round(down * 9);
  let sw = big;
  if (a.type === 'npc') {
    // (With something in his hands his picture is wider; his feet are where they always are.)
    const size = spriteSize(sprite);
    sx = a.x + a.w / 2 - size.w / 2;
    sy = a.y + a.h - size.h;
  }
  if (a.type === 'boss') {
    // A boss without its own draw(): its sprite centred on the hitbox.
    const size = spriteSize(a.sprite);
    sx = a.x + a.w / 2 - size.w / 2;
    sy = a.y + a.h / 2 - size.h / 2;
    sw = size.w;
  }
  if (own) {
    // A creature with pictures of its own size; off the ground its shadow stays below.
    const z = Math.round(Number(a.d.z ?? 0));
    sw = own.w;
    sx = a.x + a.w / 2 - own.w / 2;
    sy = a.y + a.h - own.h - z;
    if (z > 0) {
      const n = Math.max(4, a.w - Math.floor(z / 5) * 2);
      d.rect(a.x + a.w / 2 - n / 2, a.y + a.h - 2, n, 2, '#1f1a24', 0.34);
      d.rect(a.x + a.w / 2 - n / 2 + 1, a.y + a.h - 3, n - 2, 4, '#1f1a24', 0.34);
    }
  }
  // (Nothing frozen is about to strike, so the wind-up blink stops under the ice.)
  // (One made of moves warns with its picture, which the white must not hide: two frames of it, right before the blow.)
  const tele = a.d.tele === true && a.frozen <= 0 && (own ? Number(a.d.tell) - a.t < 0.034 : Math.floor(g.time * 12) % 2 === 0);
  const body = effects.body(g, a, { flip, alpha, flash: a.flash > 0 || tele });
  if (effects.on && a.d.tele === true && a.frozen <= 0 && alpha > 0.3) rim(d.sprite, sprite, frame, sx, sy, body);
  // Made of several pictures: some behind the body, some over it.
  const more = own ? piecesOf(a, g) : [];
  const piece = (p: (typeof more)[number]): void => d.sprite(sprite, p.frame, p.x - own!.w / 2, p.y - own!.h, { ...body, flip: p.flip ?? flip });
  for (const p of more) if (!p.over) piece(p);
  d.sprite(sprite, frame, sx, sy, body);
  for (const p of more) if (p.over) piece(p);
  if ((a.type === 'npc' || a.type === 'enemy') && alpha === 1 && !a.def?.flying) {
    const wet = waterAt(g, a.x + a.w / 2, a.y + a.h - 2);
    if (Number(a.d.z ?? 0) <= 0 && (a.def?.swims ? wet : wet === 1)) d.wade(a.type === 'npc' ? a.x + a.w / 2 - 7 : sx + 1, a.type === 'npc' ? a.y + a.h : sy + (own?.h ?? big), sw - 2, a.def?.swims ? 7 : 3, a.type === 'enemy' || a.d.step === true);
  }
  const foe = a.type === 'enemy' || a.type === 'boss';
  // (A boss's own parts, such as the Maw's tentacles, are glazed like any foe.)
  if (!foe && a.frozen <= 0) return;
  if (a.frozen > 0 && alpha > 0.3) {
    // Glazed in ice: a pale wash over the body (blinking as it thaws) and two glints.
    const thaw = a.frozen < 0.8 && Math.floor(g.time * 10) % 2 === 0;
    if (!((a.flash > 0 && !effects.on) || tele)) d.tint(sprite, frame, sx, sy, '#c9f1f7', thaw ? 0.3 : 0.6, flip);
    d.rect(sx + 3, sy + 4, 1, 3, '#ffffff', 0.9);
    d.rect(sx + 2, sy + 5, 3, 1, '#ffffff', 0.9);
    d.rect(sx + sw - 5, sy + (own?.h ?? sw) - 6, 1, 1, '#ffffff', 0.9);
    d.rect(a.x - 1, a.y + a.h - 1, a.w + 2, 2, '#abdcd8', 0.7);
  }
  if (foe && alpha > 0.3) drawStatus(g, a, d, sx + sw / 2, sy);
}

/** What a creature threw or laid (src/game/foes/things.ts). */
function drawThing(a: Actor, d: Draw): void {
  const n = spriteSize(a.sprite);
  const z = Math.round(Number(a.d.z ?? 0));
  if (z > 0) d.rect(a.x + a.w / 2 - 4, a.y + a.h - 2, 8, 2, '#1f1a24', 0.34);
  // (About to be gone: it blinks.)
  const left = Number(a.d.life ?? 0) - a.t;
  if (a.state === 'lie' && left < 0.6 && Math.floor(a.t * 12) % 2 === 0) return;
  // Flat things lie round their middle, the others stand on their lower edge.
  d.sprite(a.sprite, a.frame, a.x + a.w / 2 - n.w / 2, a.layer === 'floor' ? a.y + a.h / 2 - n.h / 2 : a.y + a.h - n.h - z);
}

/** Jo has tied it on him, and he keeps it on until the boy is home. (Indoors and under the ground he has it with him.) */
export const wearsVest = (g: Game): boolean => g.canSwim && g.flag('vest_scene') && !g.flag('rook_home') && g.map.id === 'overworld';

function drawPlayer(g: Game, d: WorldDraw): void {
  const p = g.p;
  if (p.hidden || p.dead || effects.heroGone(g)) return;
  if (p.inv > 0 && p.dodgeT <= 0 && (effects.on ? g.feel.tick % 6 < 2 : Math.floor(g.time * 15) % 2 === 0) && !g.script.active && !effects.heroSteady(g)) return;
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
  const pose = posed(g, 'player', 'hero', p.facing);
  if (pose) return d.sprite(pose.id, pose.frame, x, y, effects.hero(g));
  const eyes = p.castT > 0 || p.attackT > 0 || p.push ? p.facing : glance(g);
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
  } else if (p.push && p.moving && p.castT <= 0 && p.attackT <= 0) {
    // Both hands on the stone, his feet working against the floor.
    // (Seen from the front the stone begins a little lower than his feet: he bends down to it.)
    d.sprite('hero:push', DIR[p.facing] * 2 + (Math.floor(p.push.t * 7) % 2), x, y + (p.facing === 'down' ? 3 : 0), effects.hero(g));
  } else if (p.castT > 0 || p.attackT > 0 || spinning(p)) d.sprite('hero:cast', DIR[p.facing] * 2 + (Math.floor(g.time * 14) % 2), x, y);
  else d.sprite(wearsVest(g) ? 'hero:vest' : 'hum:hero', eyes !== p.facing ? DIR[eyes] * 2 : frame, x, y, effects.hero(g));
  if (!p.swim && p.dodgeT <= 0) drawWandLight(d, g.relics, eyes, p.castT > 0 || p.attackT > 0, frame % 2, x, y, g.time, wandFresh(g));
  if (!p.swim && p.dodgeT <= 0 && waterAt(g, x + 8, y + 13) === 1) d.wade(x + 1, y + 16, 14, 3, p.moving);
  if (p.attackT > 0 && !effects.on) {
    const f = FACE[p.facing];
    d.sprite(`slash:${p.facing}`, p.attackT > 0.09 ? 0 : 1, x + f.x * 12, y + 2 + f.y * 12);
  }
}

/** Where his eyes go: round to the place where his echo has just broken. (Only while he stands about, and only in the picture: a step or a blow goes where he faced.) */
function glance(g: Game): Facing {
  const b = g.echoBroke;
  const p = g.p;
  if (b === null || g.time - b.at < 0.08 || g.time - b.at > 0.7 || p.moving) return p.facing;
  const [dx, dy] = [b.x - p.x - 5, b.y - p.y - 4];
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}

/** Seconds in which the echo steps out of him and back to its place, and how far (pixels). */
const PEEL = { time: 0.42, far: 13 };
/** His echo: him in light, a pool of it at his feet. It breathes; when he strikes, it strikes. */
function drawEcho(g: Game, d: WorldDraw): void {
  const e = g.echo;
  if (!e) return;
  const x = Math.round(e.x) - PLAYER.hitboxOffsetX;
  const y = Math.round(e.y) - PLAYER.hitboxOffsetY;
  const dir = DIR[e.facing] * 2;
  // It steps out of him to the side, in full view, and back to where he left it: somebody else stands there now.
  const k = e.t / PEEL.time;
  const side = k < 1 ? Math.round(Math.sin(Math.min(1, k * 1.15) * Math.PI) * PEEL.far) * (e.facing === 'left' ? -1 : 1) : 0;
  const wear = echoWear(e);
  const as = (id: string): string => (wear > 0 ? `${id}:${wear}` : id);
  // Struck it shivers the way the blow went, and flickers until something can hurt it again. The less it has left, the fainter the light at its feet.
  const since = e.inv > 0 ? ECHO_HURT.pause - e.inv : 9;
  const jolt = since < 0.24 ? Math.round(Math.cos(since * 52) * (since < 0.12 ? 3 : 1.6)) : 0;
  const [jx, jy] = [Math.round(e.hitX * jolt), Math.round(e.hitY * jolt)];
  const faint = since < 9 && since > 0.1 && Math.floor(since * 15) % 2 === 1;
  const look = { flash: since < 0.07, alpha: faint ? (g.save.settings.reduceFlash ? 0.7 : 0.35) : 1 };
  d.sprite('echo:pool', 0, x + side, y + 11, { alpha: 1 - wear * 0.25 });
  // While he still stands in it the light goes all round him.
  const over = Math.abs(g.p.x - e.x) < 7 && Math.abs(g.p.y - e.y) < 9;
  if (over && k > 0.8 && (g.save.settings.reduceFlash || Math.floor(e.t * 5) % 3 !== 2)) d.sprite('echo:halo', DIR[g.p.facing] * 2, x - 2, y - 2);
  if (e.swing > 0) {
    d.sprite(as('echo:cast'), dir + (Math.floor(g.time * 14) % 2), x - 1 + jx, y - 1 + jy, look);
    if (!effects.on) {
      const f = FACE[e.facing];
      d.sprite(`slash:${e.facing}`, e.swing > 0.09 ? 0 : 1, x + f.x * 12, y + 2 + f.y * 12);
    }
    return;
  }
  const breath = !g.save.settings.reduceFlash && e.t % 1 > 0.5 ? 1 : 0;
  // (The next blow is its last: every other moment it gives a shiver.)
  const shiver = wear === 3 && !g.save.settings.reduceFlash && e.t % 0.9 < 0.1 ? (e.t % 0.9 < 0.05 ? 1 : -1) : 0;
  d.sprite(as('echo:hero'), dir + breath, x - 1 + side + jx + shiver, y - 1 + jy, look);
}

function drawDog(g: Game, d: WorldDraw): void {
  const dog = g.dog, v = dogView(g);
  if (!dog || !v) return;
  if (v.how === 'leap') d.rect(v.x + 5, dog.py + 6, 14, 2, '#1f1a24', 0.35);
  d.sprite(v.id, v.frame, v.x, v.y);
  if (v.how !== 'land' || waterAt(g, dog.x + 5, dog.y + 6) !== 1) return;
  // (Only as far as the water goes: he is longer than he is wide, and the bank stays dry.)
  const long = dog.facing === 'left' || dog.facing === 'right';
  let x0 = v.x + (long ? 1 : 3), x1 = x0 + (long ? 22 : 18);
  while (x0 < x1 && waterAt(g, x0, dog.y + 6) !== 1) x0++;
  while (x1 > x0 && waterAt(g, x1 - 1, dog.y + 6) !== 1) x1--;
  if (x1 - x0 > 7) d.wade(x0, dog.py + 8, x1 - x0, 3, dog.moving);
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
  if (g.echo) light(g.echo.x + 5, g.echo.y + 2, 34 + g.ring('glow'));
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
  drawLayer(c.pen, map, layer, { originX: c.tx * TILE + x, originY: c.ty * TILE + y, scale: 1, width: w - 1, height: h - 1 }, time, true);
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

/** The breach on a world map (its place never changes, so it is looked up once). */
let breachMap: GameMap | null = null;
let breachEnt: MapEntity | null = null;
function breachAt(map: GameMap): MapEntity | null {
  if (breachMap !== map) {
    breachMap = map;
    breachEnt = map.entities.find((e) => e.id === 'to_veil') ?? null;
  }
  return breachEnt;
}

/** The gateway of the dungeon being cleared, for its closing. */
const gate = newGate();

// Reused every frame, so sorting the scene makes no garbage.
const floorList: Actor[] = [];
const mainList: Actor[] = [];
const overList: Actor[] = [];
const veiled: Actor[] = [];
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
    rot.ahead(g, performance.now() + 4);
    out.fillStyle = '#000';
    out.fillRect(0, 0, out.canvas.width, out.canvas.height);
    // (A scene before the title plays alone; its last picture stays behind whatever the menu leaves open.)
    filmBackdrop(out, g, wallTime);
    filmWords(g, ui);
    if (!g.cinema.front) drawScreens(out, g, wallTime);
    resetBanner();
    return;
  }
  // ---- world pass: native resolution, off screen
  if (!worldCanvas) {
    worldCanvas = document.createElement('canvas');
    worldCanvas.width = VIEW_W;
    worldCanvas.height = VIEW_H;
  }
  effects.frame(g);
  rot.tend(g);
  rot.holds(g);
  const shake = g.feel.offset(g);
  const cx = g.cam.x + shake.x;
  const cy = g.cam.y + shake.y;
  const map = g.map;
  // The simulation stands still behind menus and the game-over screen: the
  // world buffer is then reused as it is.
  const key = `${map.id}|${g.time}|${g.feel.tick}|${cx}|${cy}|${g.p.x}|${g.p.y}|${g.p.dead}|${g.actors.length}|${g.script.dark}|${g.mode}`;
  if (!g.cinema.covers(g) && (g.mode === 'play' || key !== worldKey)) {
    worldKey = key;
    paintWorld(worldCanvas, g, cx, cy);
    if (isEvening(g)) tint(worldCanvas, EVENING);
  }
  // ---- compose, then the interface pass on the hi-res grid
  out.drawImage(filmFrame(worldCanvas, g, cx, cy, wallTime), 0, 0, VIEW_W * UI_SCALE, VIEW_H * UI_SCALE);
  const named = stepBanner(g);
  if (named && g.mode === 'play' && !g.script.active) drawBanner(out, g, ui);
  else clearBanner();
  // The HUD goes over the banner, so a long call-out never hides hearts or timers.
  if (hudShown(g)) drawHud(g, ui, out);
  if (!g.cinema.bare) effects.overlay(out, g, wallTime);
  if (g.mode === 'play' && !g.script.active) {
    drawToast(out, g, ui);
    drawGoalNote(out, g, ui);
    drawTip(g, ui);
  }
  filmWords(g, ui);
  drawCaption(out, g, ui);
  if (g.opts.playtest) ui.text('PLAYTEST', VIEW_W - T.margin - 2, 24, '#ffb347', { font: 'tiny', outline: true, align: 'right' });
  drawDialog(g, ui);
  drawSkipPrompt(g, ui);
  // (When he has fallen, the words wait until that has been seen.)
  if (!effects.on || !heroFalls(g)) drawScreens(out, g, wallTime);
  if (g.fade || rot.blind) {
    const t = rot.blind || !g.fade ? 1 : g.fade.out ? g.fade.t : 1 - g.fade.t;
    out.fillStyle = `rgba(0,0,0,${Math.min(1, Math.ceil(t * 8) / 8)})`;
    out.fillRect(0, 0, out.canvas.width, out.canvas.height);
  }
  effects.screen(out, g);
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

/** The breach by the fishing spot: a tall tear in the air, `size` 0 (none) to 1 (open) and a little more while somebody comes through. */
function drawBreach(d: WorldDraw, x: number, y: number, size: number, time: number): void {
  const h = 15 * Math.min(1, size * 4);
  const w = 7.5 * size;
  for (let dy = -Math.ceil(h); dy <= Math.ceil(h); dy++) {
    const k = Math.sqrt(Math.max(0, 1 - (dy * dy) / (h * h || 1)));
    const wave = Math.sin(time * 3 + dy * 0.55) * Math.min(1, size) * 1.2;
    const half = w * k + (size > 0.3 ? Math.sin(time * 5 + dy * 1.3) * 0.7 : 0);
    if (half < 0.4) {
      if (k > 0) d.rect(x + wave, y + dy, 1, 1, '#e0c2ff');
      continue;
    }
    d.rect(x - half - 2 + wave, y + dy, half * 2 + 4, 1, '#c77dff', 0.35);
    d.rect(x - half - 1 + wave, y + dy, half * 2 + 2, 1, '#c77dff');
    if (half > 1.5) d.rect(x - half + 1 + wave, y + dy, half * 2 - 2, 1, '#3b1a63');
    if (half > 4) d.rect(x - half + 3 + wave, y + dy, half * 2 - 6, 1, '#1b0d33');
  }
  // It crackles: now and then a bolt jumps from one of its edges into the grass, never twice the same.
  if (size > 0.3) {
    const beat = Math.floor(time * 5);
    const rnd = (n: number): number => { const v = Math.sin(beat * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    if (rnd(1) < 0.55 && time * 5 - beat < 0.7) {
      const side = rnd(2) < 0.5 ? -1 : 1;
      let px = x + side * w * 0.9;
      let py = y - h * 0.6 + rnd(3) * h * 1.2;
      const legs = 3 + Math.floor(rnd(4) * 3);
      for (let i = 0; i < legs; i++) {
        const nx = px + side * (2 + rnd(5 + i) * 3);
        const ny = py + (rnd(11 + i) - 0.3) * 6;
        for (let k = 0; k <= 4; k++) d.rect(px + ((nx - px) * k) / 4, py + ((ny - py) * k) / 4, 1, 1, k % 2 ? '#ffffff' : '#e0a0ff');
        px = nx;
        py = ny;
      }
    }
  }
  // Motes drawn into it.
  if (size > 0.3) {
    for (let i = 0; i < 6; i++) {
      const t = (time * 0.6 + i / 6) % 1;
      const a = i * 2.4 + time * 0.8;
      const r = (1 - t) * 18;
      d.rect(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 1, 1, i % 2 ? '#65b7bc' : '#e0c2ff', t);
    }
  }
}

/** A bridge that only Revelation shows: its place, almost seen now and then. */
function drawHidden(g: Game, a: Actor, d: Draw, cx: number, cy: number): void {
  const e = a.ent!;
  if (!String(a.props.cond ?? '').includes('is:revealed') || Number(a.props.terrain ?? 0) === TERRAIN.pit) return;
  const id = a.props.tile === 'bridge_v' ? 'hidden:bridge_v' : 'hidden:bridge';
  for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
    if (x * TILE < cx - TILE || x * TILE > cx + VIEW_W || y * TILE < cy - TILE || y * TILE > cy + VIEW_H) continue;
    d.sprite(id, spellFrame(id, g.time), x * TILE, y * TILE);
  }
}

/** Wires along the floor: dead, or with the power running from the coil to what it feeds. */
function drawWires(g: Game, d: Draw): void {
  const seen = (x: number, y: number): boolean => x * TILE >= g.cam.x - TILE && x * TILE <= g.cam.x + VIEW_W && y * TILE >= g.cam.y - TILE && y * TILE <= g.cam.y + VIEW_H;
  // What blocks have worn into the floor.
  for (const s of g.scuffs) if (seen(s.x, s.y)) d.sprite(`scuff:${s.dx !== 0 ? 'h' : 'v'}`, s.whole ? 0 : s.dx + s.dy > 0 ? 1 : 2, s.x * TILE, s.y * TILE);
  // Over a pit, lava or water there is nothing to cut a line into: it stops at the edge and goes on beyond.
  const shown = (c: WireCell): boolean => !c.over && !covered(g, c) && seen(c.x, c.y);
  // The lines of plates, crystals, torches and wheels: a groove, or full of light.
  // (The dark ones first: where two plates share a groove, one light is enough to fill it.)
  const dim = Math.floor(g.time * 7) % 2 === 0;
  // (Too little weight on a plate: its light stutters a little way out, and dies.)
  const spark = (w: Wire, n: number): boolean => w.at === -1 && w.coil.type === 'plate' && g.time - Number(w.coil.d.lightAt ?? -9) < LIGHT.spark && n <= LIGHT.cells && Math.floor(g.time * 14) % 2 === 0;
  for (const lit of [false, true]) for (const w of g.lines) for (const c of w.cells) if ((lineLit(g, w, c) || spark(w, c.n)) === lit && shown(c)) d.sprite(`${w.coil.type === 'plate' ? 'line' : `line_${w.coil.type}`}:${c.mask}`, lit && !(dim && lineWarns(w)) ? 1 + ((Math.floor(g.time * 8) + 64 - (c.n % 4)) % 4) : 0, c.x * TILE, c.y * TILE);
  for (const [kind, w] of [...g.chains.map((c) => ['chain', c] as const), ...g.wires.map((c) => ['wire', c] as const)]) {
    const on = w.at !== -1;
    const left = on ? flagLeft(g, w.flag) : 0;
    for (const c of w.cells) {
      if (c.x * TILE < g.cam.x - TILE || c.x * TILE > g.cam.x + VIEW_W || c.y * TILE < g.cam.y - TILE || c.y * TILE > g.cam.y + VIEW_H || (kind === 'wire' && (c.over || covered(g, c)))) continue;
      const live = wireLive(g, w, c);
      const id = `${kind}:${c.mask}`;
      d.sprite(id, live ? spellFrame(id, g.time, left < WARN ? 'warn' : 'on') : spellFrame(id, g.time), c.x * TILE, c.y * TILE);
    }
  }
}

const sails = new WeakMap<Actor, Actor>();
/** The sail of a raft stands up from its deck, so it takes its own place among the standing things. */
function sailOf(raft: Actor): Actor {
  let s = sails.get(raft);
  if (!s) sails.set(raft, (s = { ...raft, type: 'sail' }));
  s.x = raft.x;
  s.y = raft.y - 6;
  s.d = raft.d;
  return s;
}
/** The blade of a saw stands up out of its track: among the standing things, wherever it is just now. */
function wheelOf(m: Actor): Actor {
  let s = sails.get(m);
  if (!s) sails.set(m, (s = { ...m, type: 'wheel', w: TILE }));
  s.x = sawAt(m);
  s.frozen = m.frozen;
  return s;
}
function drawWheel(g: Game, s: Actor, d: Draw): void {
  const y = s.y - 5;
  const still = s.frozen > 0;
  d.rect(s.x + 2, s.y + 11, 12, 2, '#1f1a24', 0.35);
  d.sprite('saw', still ? spellFrame('saw', g.time, s.frozen < WARN ? 'warn' : 'on') : spellFrame('saw', g.time), s.x, y);
  // Sparks where its teeth graze the slot.
  if (still) return;
  const n = Math.floor(g.time * 12);
  for (let i = 0; i < 3; i++) if ((i + n) % 3) d.rect(s.x + 3 + ((i * 5 + n * 3) % 10), s.y + 10 - ((i + n) % 2), 1, 1, i ? '#ffd27a' : '#ffffff');
}
function drawSail(g: Game, s: Actor, d: Draw): void {
  const vx = Number(s.d.vx ?? 0);
  // (A gust with nobody aboard: the sail fills and shakes for a moment, and it stays where it is.)
  const tug = g.time - Number(s.d.strain ?? -9);
  const tugs = tug < 0.5;
  const moving = vx !== 0 || Number(s.d.vy ?? 0) !== 0 || tugs;
  const dir = tugs ? Number(s.d.strainX ?? 0) : vx;
  d.sprite('raft:sail', spellFrame('raft:sail', g.time, moving ? 'on' : 'idle'), s.x + (tugs ? Math.round(Math.sin(tug * 40)) : 0), s.y - 8, { flip: dir < 0 });
}

/** Something has opened on that side, further away: the edge of the screen glows for a moment. */
function drawGlow(ctx: CanvasRenderingContext2D, g: Game): void {
  const w = g.cues.glow;
  const t = w ? g.time - w.at : GLOW_TIME;
  if (!w || t < 0 || t >= GLOW_TIME) return;
  const k = 1 - t / GLOW_TIME;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = `rgba(255,240,190,${(0.5 * k * (1 - i / 4)).toFixed(3)})`;
    if (w.x !== 0) ctx.fillRect(w.x < 0 ? i * 2 : VIEW_W - 2 - i * 2, 0, 2, VIEW_H);
    else ctx.fillRect(0, w.y < 0 ? i * 2 : VIEW_H - 2 - i * 2, VIEW_W, 2);
  }
}

/** What moves the washing, the flags and the machines. */
const drive: Drive & { of: Game | null } = { of: null, wind: (x, y) => (effects.on ? windAt(x, y) : 0), done: (flag) => drive.of?.flags.has(flag) === true };
/** One filled rectangle over the picture of the world: what is white takes on this color, what is dark stays dark. */
const EVENING = '#f6c3a6';
function tint(worldCanvas: HTMLCanvasElement, color: string): void {
  const ctx = worldCanvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalCompositeOperation = 'source-over';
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
  rot.ground(ctx, g, cx, cy);
  surveyPatches(g, cx, cy);
  // Temporary ice and conditional terrain sit on top of the ground.
  const cell = (i: number): [number, number] => [(i % map.width) * TILE, Math.floor(i / map.width) * TILE];
  for (const [i, p] of g.patch) {
    const [x, y] = cell(i);
    if (x < cx - TILE || x > cx + VIEW_W || y < cy - TILE || y > cy + VIEW_H || effects.hides(g, p.by)) continue;
    const cond = String(p.by.props.cond ?? '');
    if (p.terrain === TERRAIN.floor && cond.includes('is:revealed')) {
      // Seen for as long as the spell lasts, and never quite like stone.
      const id = p.tile === 'bridge_v' ? 'hidden:bridge_v' : 'hidden:bridge';
      d.sprite(id, spellFrame(id, g.time, patchWarns(g, p.by) ? 'warn' : 'on'), x, y);
      continue;
    }
    if (p.by.props.look === 'grate') {
      d.sprite('grate', spellFrame('mech:blade', g.time) % 4, x, y);
      continue;
    }
    // Ground that is about to go shakes and darkens first; it is there to be seen for as long as it carries him.
    if (p.tile !== '') {
      const goes = patchWarns(g, p.by);
      const beat = Math.floor(g.time * 14);
      const at = goes ? ((beat + x / TILE + y / TILE) % 3) - 1 : 0;
      drawTile(ctx, patchTile(g, p.tile, x / TILE, y / TILE), 0, x - cx, y - cy + (p.terrain === TERRAIN.floor ? at : 0), TILE);
      if (goes) d.rect(x, y, TILE, TILE, '#120f17', beat % 4 < 2 ? 0.5 : 0.2);
    }
  }
  for (const [i, until] of g.ice) {
    const [x, y] = cell(i);
    const left = until - g.time;
    const set = spellHitFrame('ice_sheet', g.time - (g.iceFrom.get(i) ?? -9));
    d.sprite('ice_sheet', left < 0.1 ? 5 : left < WARN ? spellFrame('ice_sheet', g.time, 'warn') : set >= 0 ? set : 2, x, y);
  }
  // One pass over the actors per frame (the overworld has several hundred):
  // sort what is on screen into its layer, and lay down "off" patch tiles.
  floorList.length = mainList.length = overList.length = veiled.length = 0;
  for (const a of g.actors) {
    if (a.type === 'patch') {
      if (!a.d.on && a.ent && typeof a.props.offTile === 'string' && a.props.offTile !== '') {
        for (let y = a.ent.y; y < a.ent.y + a.ent.h; y++) for (let x = a.ent.x; x < a.ent.x + a.ent.w; x++) {
          const t = patchTile(g, a.props.offTile, x, y);
          if (t !== '') drawTile(ctx, t, 0, x * TILE - cx, y * TILE - cy, TILE);
        }
      }
      if (!a.d.on && a.ent) drawHidden(g, a, d, cx, cy);
      if (!a.d.on && a.ent && a.props.look === 'grate') for (let x = a.x; x < a.x + a.w; x += TILE) d.sprite('grate', 4, x, a.y);
      // A bridge on its way down: the deck swings over from the side it is hinged on.
      if (a.d.fall !== undefined && a.ent) {
        const k = Math.min(1, (g.time - Number(a.d.fall)) / 0.35);
        falling.push([a, k * k]);
      }
      continue;
    }
    if (a.d.veiled === true && a.x > cx - TILE && a.x < cx + VIEW_W && a.y > cy - TILE && a.y < cy + VIEW_H) veiled.push(a);
    if (a.off || a.remove || (a.dead && a.type !== 'chest')) continue;
    // A boss is drawn even when it is off screen: its own draw() also paints
    // warnings (marks under the hero, bands across the room) far from its body.
    const roomBoss = a.type === 'boss' && (g.rooms.length === 0 || a.room === (g.room?.id ?? null));
    if (!roomBoss && (a.x + a.w <= cx - 32 || a.x >= cx + VIEW_W + 32 || a.y + a.h <= cy - 32 || a.y >= cy + VIEW_H + 32)) continue;
    (a.layer === 'floor' ? floorList : a.layer === 'main' ? mainList : overList).push(a);
    if (a.type === 'raft') mainList.push(sailOf(a));
    if (a.type === 'mechanism' && a.props.kind === 'saw') mainList.push(wheelOf(a));
  }
  drawKept(g, d);
  drawWires(g, d);
  drawLayerCached(ctx, map, 'objects', cx, cy, g.time);
  rot.walls(ctx, g, cx, cy);
  drawMillShades(ctx, map, cx, cy, VIEW_W, VIEW_H, g.time);
  for (const [a, k] of falling) {
    // Not there yet: what lies under it still shows, and the shadow of the deck runs ahead.
    const e = a.ent!;
    const open = Math.ceil((1 - k) * e.w * 2) / 2;
    const left = a.props.hinge === 'left' ? e.w - open : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(a.x + left * TILE - cx, a.y - cy, open * TILE, a.h);
    ctx.clip();
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) drawTile(ctx, getTileId(map, 'ground', x, y) ?? 'void', Math.floor(g.time * 3), x * TILE - cx, y * TILE - cy, TILE);
    ctx.restore();
    d.rect(a.x + left * TILE, a.y, open * TILE, a.h, '#1f1a24', 0.2 + k * 0.5);
  }
  falling.length = 0;
  for (const a of floorList) drawActor(g, a, d);
  if (g.boss && !g.boss.dead && !g.boss.off) BOSSES[String(g.boss.props.boss)]?.floor?.(g.boss, g, d);
  // Something hidden here: for an instant every few seconds it is almost seen.
  for (const a of veiled) {
    const f = spellFrame('hidden:spot', g.time);
    d.sprite('hidden:spot', f, a.x, a.y);
    if (f === 2 && a.type !== 'enemy') {
      const look = lookOf(a, g);
      if (!look && a.sprite === '') continue;
      d.sprite(look?.id ?? a.sprite, look?.frame ?? a.frame, a.x, a.y + (look?.dy ?? 0), { alpha: 0.35 });
    }
  }
  rot.haze(ctx, g, cx, cy); // (under every warning and light on the floor)
  effects.floor(ctx, g, cx, cy);
  drawMarks(ctx, g, cx, cy);
  // (After the grass has been bent: it takes along whatever is painted in its cell.)
  drive.of = g;
  drawStirring(ctx, map, false, cx, cy, VIEW_W, VIEW_H, g.time, drive);
  // The closing gateway stands behind everyone, the hero beside it included.
  const closing = effects.on && g.events !== null ? -1 : stepGate(g, gate); // (with effects: fx/rewards/places.ts)
  if (closing >= 0) drawGate(d, gate.x, gate.y, closing, g.time);
  const tear = map.properties.world === true ? breachSize(g) : 0;
  if (tear > 0) {
    const b = breachAt(map);
    if (b) drawBreach(d, b.x * TILE + 8, b.y * TILE + 3, tear, g.time);
  }
  // Y-sorted: actors, the hero and the dog by the bottom edge of their hitbox.
  for (const it of sceneOrder(g, mainList, orderList)) {
    if (it === 'hero') drawPlayer(g, d);
    else if (it === 'dog') drawDog(g, d);
    else if (it === 'echo') drawEcho(g, d);
    else if (it.type === 'sail') drawSail(g, it, d);
    else if (it.type === 'wheel') drawWheel(g, it, d);
    else drawActor(g, it, d);
  }
  effects.mid(ctx, g, cx, cy);
  if (!effects.on) for (const s of g.shots) d.sprite(`shot:${s.kind}`, Math.floor(g.time * 10) % 2, s.x - spriteSize(`shot:${s.kind}`).w / 2, s.y - spriteSize(`shot:${s.kind}`).h / 2);
  keepBehind(worldCanvas, g, mainList, cx, cy);
  drawLayerCached(ctx, map, 'foreground', cx, cy, g.time);
  drawMillSails(ctx, map, cx, cy, VIEW_W, VIEW_H, g.time);
  drawStirring(ctx, map, true, cx, cy, VIEW_W, VIEW_H, g.time, drive);
  rot.crowns(ctx, g, cx, cy);
  showBehind(ctx, (a) => drawActor(g, a, d));
  for (const a of overList) drawActor(g, a, d);
  if (closing >= 0 && closing < 0.12 && !g.save.settings.reduceFlash) {
    ctx.fillStyle = `rgba(224,194,255,${(0.45 * (1 - closing / 0.12)).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  rot.air(ctx, g, cx, cy);
  // The light of the place and what shines in it, then the effects in the air.
  const lit = effects.light(ctx, g, cx, cy);
  for (const f of g.fx) {
    if (f.t < 0) continue;
    // ('~' marks a mote that an effect has replaced: drawn only in the old look.)
    const kind = effects.on ? f.kind : f.kind.replace('~', '');
    if (kind[0] === '~') continue;
    const k = 1 - f.t / f.life;
    if (kind === 'sprite') {
      if (effects.on && f.sprite?.[0] === '~') continue;
      const id = (f.sprite ?? '').replace('~', '');
      const n = OBJECTS[id]?.frames ?? 1;
      d.sprite(id, Math.min(n - 1, Math.floor((f.t / f.life) * n)), f.x - 8, f.y - 8);
    } else if (kind === 'text') {
      // A sign over a fight: it pops up, hangs a moment and is gone.
      const x = Math.max(2, Math.min(VIEW_W - 11, Math.round(f.x - 4 - cx)));
      const y = Math.max(12, Math.min(VIEW_H - 18, Math.round(f.y - 4 - cy) - (f.t < 0.08 ? 0 : 2)));
      const offX = f.x - cx;
      const offY = f.y - cy;
      if (offX > -16 && offX < VIEW_W + 16 && offY > -16 && offY < VIEW_H + 16 && (k > 0.3 || Math.floor(g.time * 14) % 2 === 0)) d.sprite(signOf(f.text ?? ''), 0, x + cx, y + cy);
    }
    else if (kind === 'word') {
      const text = f.text ?? '';
      drawTextOutlined(ctx, text, Math.round(f.x - cx - textWidth(text) / 2), Math.round(f.y - cy), f.color);
    }
    else if (kind === 'light') {
      // A mote of light that hangs in the air and rises (cutscenes).
      const c = Math.min(1, k * 2);
      d.rect(f.x - 2, f.y - 1, 5, 3, f.color, c * 0.7);
      d.rect(f.x - 1, f.y - 2, 3, 5, f.color, c * 0.7);
      d.rect(f.x, f.y - 1, 1, 2, '#ffffff', c);
    }
    else if (kind === 'ring') d.rect(f.x + f.vx * f.t * 2, f.y + f.vy * f.t * 2, k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1, f.color, k);
    else if (kind === 'puff' || kind === 'gust') {
      // a soft round puff that thins to a speck
      if (k > 0.4) { d.rect(f.x - 1, f.y, 3, 1, f.color, k); d.rect(f.x, f.y - 1, 1, 3, f.color, k); }
      else d.rect(f.x, f.y, 1, 1, f.color, Math.min(1, k + 0.3));
    } else if (k > 0.55) {
      // a spark: bright core with a dimmer cross, shrinking to a point
      d.rect(f.x - 1, f.y - 1, 2, 2, f.color, k);
      d.rect(f.x - 1, f.y - 1, 1, 1, '#ffffff', k * 0.7);
    } else d.rect(f.x, f.y, 1, 1, f.color, Math.min(1, k + 0.25));
  }
  // (Last of all that lives here: danger is never hidden by an effect or by the light.)
  if (effects.on) drawShots(d.sprite, g);
  if (!lit && g.room?.dark && g.revealT <= 0) drawDarkness(ctx, g, cx, cy);
  if (g.revealT > 0) {
    // Revelation: a pink-white cast, breathing slowly. (Only the things that are about to fade blink as a
    // warning, never the whole picture; a frame that runs out shows how long is left: fx/spells/revelation.ts.)
    ctx.fillStyle = `rgba(255,184,216,${0.08 + 0.03 * Math.sin(g.time * 3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  effects.post(ctx, g, cx, cy);
  drawGlow(ctx, g);
  if (g.script.dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${Math.ceil(g.script.dark * 4) / 4})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
