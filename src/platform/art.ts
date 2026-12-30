// Turns sprite / tile ids into pixels. All art is ORIGINAL and generated in
// code on first use (no binary assets); results are cached per id. Importing
// this module never touches `document`, so it is safe in Node tests.
//
// Id families:
//   <tile id>            every id in src/core/tileset.ts (16x16, `frames` wide)
//   hum:<lookId>         8 frames: down0 down1 up0 up1 left0 left1 right0 right1
//   dog, dog:<pose>      24x20, see art/dog.ts
//   en:<enemyId>         with a painter in art/foes: one frame per named picture, its own size;
//                        else 2 frames, 16x16 or 24x24 (see art/creatures.ts bodies)
//   thing:<name>         what creatures throw and lay (art/foes)
//   chest, door:key ...  objects, icon:*, heart/crown/keyicon, shot:*, slash:*,
//                        title_logo (see art/objects.ts)
//   anything registered in src/game/sprites.ts (ASCII sprites) wins over all.

import { onLost } from './lost';
import { TILE_BY_ID } from '../core/tileset';
import { ENEMIES, LOOKS } from '../game/data';
import { ASCII_SPRITES } from '../game/sprites';
import { HERO_LOOK, paintEnemy, paintHeroPose, paintHumanoid } from './art/creatures';
import { Pix, type SpriteDef } from './art/draw';
import { foeSprite } from './art/foes';
import { OBJECTS } from './art/objects';
import './art/overworld';
import './art/seal';
import './art/tablet';
import './art/woods';
import './art/plains';
import './art/south';
import './art/landmarks';
import './art/marshpics';
import './art/desert';
import './art/snow';
import './art/marsh';
import './art/scars';
import './art/terrain';
import './art/joined';
import './art/trees';
import './art/openings';
import './art/outdoors';
import './art/props';
import './art/lake';
import './art/peaks';
import './art/northern';
import './art/mainthings';
import './art/places';
import { drained, echoed, haloed } from './art/echoart';
import { TILE_PAINTERS } from './art/tiles';
import { dungeonFrames } from './art/tiles_dungeon';
import { BUILDING_FRAMES } from './art/tiles_buildings';

export interface SpriteOpts {
  flip?: boolean;
  alpha?: number;
  flash?: boolean;
  /** Draw the sprite's silhouette in this colour instead (e.g. an ice glaze laid over a frozen foe). */
  tint?: string;
  /** Moved by whole pixels (a body jolted by a blow). */
  push?: [number, number] | undefined;
  /** Wider and taller by whole pixels, feet where they were (squash and stretch). */
  grow?: [number, number] | undefined;
}

interface Built {
  def: SpriteDef;
  image: HTMLCanvasElement | null;
  white: HTMLCanvasElement | null;
  tints: Map<string, HTMLCanvasElement> | null;
}

const cache = new Map<string, Built>();

function resolve(id: string): SpriteDef | null {
  const ascii = ASCII_SPRITES[id];
  if (ascii && ascii.frames.length > 0) {
    const h = Math.max(1, ...ascii.frames.map((f) => f.length));
    const w = Math.max(1, ...ascii.frames.flatMap((f) => f.map((row) => row.length)));
    return { w, h, frames: ascii.frames.length, paint: (p, f) => p.stamp(ascii.frames[f]!, ascii.palette) };
  }
  const tile = TILE_PAINTERS[id];
  if (tile) return { w: 16, h: 16, frames: TILE_BY_ID.get(id)?.frames ?? dungeonFrames(id) ?? BUILDING_FRAMES[id] ?? 1, paint: tile };
  const obj = foeSprite(id) ?? OBJECTS[id];
  if (obj) return obj;
  if (id.startsWith('hum:')) {
    const key = id.slice(4);
    const look = LOOKS[key] ?? (key === 'hero' ? HERO_LOOK : {});
    return { w: 16, h: 16, frames: 8, paint: (p, f) => paintHumanoid(p, look, f) };
  }
  // hero:swim / hero:roll / hero:cast - extra poses of the player's look, 8 frames like hum:*
  if (id.startsWith('hero:')) {
    const look = LOOKS.hero ?? HERO_LOOK;
    const pose = id.slice(5);
    return { w: 16, h: 16, frames: 8, paint: (p, f) => paintHeroPose(p, look, pose, f) };
  }
  // echo:hero, echo:cast: his echo. (Every second frame of echo:hero is a breath, not a step.)
  // (`:1` to `:3`: worn, see drained.)
  if (id === 'echo:halo' || /^echo:(hero|cast)(:[123])?$/.test(id)) {
    const wear = Number(id.split(':')[2] ?? 0);
    const cast = id.startsWith('echo:cast');
    const look = LOOKS.hero ?? HERO_LOOK;
    if (id === 'echo:halo') return { w: 20, h: 20, frames: 8, paint: (out, f) => { const p = new Pix(16, 16); paintHumanoid(p, look, f & ~1); haloed(p, out); } };
    return { w: 18, h: 18, frames: 8, paint: (out, f) => {
      const p = new Pix(16, 16);
      if (cast) paintHeroPose(p, look, 'cast', f);
      else paintHumanoid(p, look, f & ~1);
      if (!cast && f & 1) for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) p.px(x, y, p.get(x, y + 1));
      echoed(p, out);
      if (wear > 0) drained(out, wear);
    } };
  }
  if (id.startsWith('en:')) {
    const e = ENEMIES[id.slice(3)];
    const big = !!e?.size && (e.size[0] > 16 || e.size[1] > 16);
    const size = big ? 24 : 16;
    const colors = e?.colors ?? (['#7fb86a', '#37694a', '#c2d98a'] as const);
    return { w: size, h: size, frames: 2, paint: (p, f) => paintEnemy(p, e?.body ?? 'blob', colors, f) };
  }
  return null;
}

/** (The long strips of large creatures; browsers keep small sheets in ordinary memory.) */
onLost(() => { for (const b of cache.values()) if (b.image && b.image.width * b.image.height >= 1 << 14) { b.image = b.white = null; b.tints = null; } });

function lookup(id: string): Built | null {
  let b = cache.get(id);
  if (!b) {
    const def = resolve(id);
    if (!def) return null; // not cached: ASCII sprites may be registered later
    b = { def, image: null, white: null, tints: null };
    cache.set(id, b);
  }
  return b;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function image(b: Built): HTMLCanvasElement {
  if (b.image) return b.image;
  const { w, h, frames } = b.def;
  const canvas = document.createElement('canvas');
  canvas.width = w * frames;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  // One ImageData write per sprite sheet: far cheaper than a fillRect per
  // pixel, which showed up as frame spikes when new sprites scrolled into view.
  const img = c.createImageData(w * frames, h);
  const data = img.data;
  const odd: { x: number; y: number; col: string }[] = [];
  for (let f = 0; f < frames; f++) {
    const p = new Pix(w, h);
    b.def.paint(p, f);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const col = p.d[y * w + x];
        if (col == null) continue;
        if (!HEX.test(col)) {
          odd.push({ x: f * w + x, y, col });
          continue;
        }
        const n = parseInt(col.slice(1), 16);
        const i = (y * w * frames + f * w + x) * 4;
        data[i] = (n >> 16) & 255;
        data[i + 1] = (n >> 8) & 255;
        data[i + 2] = n & 255;
        data[i + 3] = 255;
      }
  }
  c.putImageData(img, 0, 0);
  // Anything that is not plain #rrggbb (named or translucent colours) is left to the canvas.
  for (const o of odd) {
    c.fillStyle = o.col;
    c.fillRect(o.x, o.y, 1, 1);
  }
  b.image = canvas;
  return canvas;
}

function silhouette(b: Built, color: string): HTMLCanvasElement {
  const src = image(b);
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const c = canvas.getContext('2d')!;
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function tintImage(b: Built, color: string): HTMLCanvasElement {
  if (!b.tints) b.tints = new Map();
  let t = b.tints.get(color);
  if (!t) {
    t = silhouette(b, color);
    b.tints.set(color, t);
  }
  return t;
}

function whiteImage(b: Built): HTMLCanvasElement {
  if (!b.white) b.white = silhouette(b, '#ffffff');
  return b.white;
}

/** Draw frame `frame` of sprite `id` with its top-left at (x,y). Unknown id -> small magenta box. */
export function drawSprite(ctx: CanvasRenderingContext2D, id: string, frame: number, x: number, y: number, opts?: SpriteOpts): void {
  const b = lookup(id);
  if (!b) {
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(x + 4, y + 4, 8, 8);
    return;
  }
  const { w, h, frames } = b.def;
  const f = ((Math.floor(frame) % frames) + frames) % frames;
  const img = opts?.flash ? whiteImage(b) : opts?.tint ? tintImage(b, opts.tint) : image(b);
  const alpha = opts?.alpha ?? 1;
  const prev = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = prev * alpha;
  let dw = w;
  let dh = h;
  if (opts?.push) {
    x += opts.push[0];
    y += opts.push[1];
  }
  if (opts?.grow) {
    dw += opts.grow[0];
    dh += opts.grow[1];
    x -= Math.floor(opts.grow[0] / 2);
    y -= opts.grow[1];
  }
  if (opts?.flip) {
    ctx.save();
    ctx.translate(x + dw, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, f * w, 0, w, h, 0, 0, dw, dh);
    ctx.restore();
  } else ctx.drawImage(img, f * w, 0, w, h, x, y, dw, dh);
  if (alpha !== 1) ctx.globalAlpha = prev;
}

export function spriteSize(id: string): { w: number; h: number; frames: number } {
  const b = lookup(id);
  return b ? { w: b.def.w, h: b.def.h, frames: b.def.frames } : { w: 16, h: 16, frames: 1 };
}

/** For map tile ids: a canvas holding the tile's frames side by side (16px each), or null if unknown. */
export function tileImage(id: string): { image: HTMLCanvasElement; frames: number } | null {
  if (!TILE_PAINTERS[id] && !ASCII_SPRITES[id]) return null;
  const b = lookup(id);
  return b ? { image: image(b), frames: b.def.frames } : null;
}
