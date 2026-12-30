// Paints what the cinema shows: shots made of layers, the changes between pictures, and over the field its light,
// bars, close view, particles and small signs. Every drawing of a layer is painted once and kept; the next pictures
// of a scene are painted ahead, a little in each frame, so that no cut stutters.

import { UI_SCALE, VIEW_H, VIEW_W } from '../../../core/config';
import { BOSSES } from '../../../game/bossapi';
import { BAND, Cinema, type Picture } from '../../../game/cinema/cinema';
import { SCENES } from '../../../game/cinema/scenes';
import { Stage } from '../../../game/cinema/stage';
import { layOut, lookAt, type Look } from '../../../game/cinema/types';
import type { Game } from '../../../game/game';
import type { Draw } from '../../../game/types';
import { ASCII_SPRITES } from '../../../game/sprites';
import { onLost } from '../../lost';
import { OBJECTS } from '../objects';
import { dots, hash, Sheet } from './kit';
import { SHOTS } from './index';
import { circle, easedOver, isLive, leftOf, type Brush, type Env, type Layer, type LiveLayer, type Shape, type Shot } from './shot';

type Ctx = CanvasRenderingContext2D;

Cinema.entrances = new Set(Object.keys(SHOTS).filter((id) => id.startsWith('guardian:')).map((id) => id.slice(9)));
Stage.known = (id) => OBJECTS[id] !== undefined || ASCII_SPRITES[id] !== undefined;

function canvas(w: number, h: number): Ctx {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return x;
}

// ------------------------------------------------------------ drawings
/** The drawings kept, by shot, layer, settings and number. */
const kept = new Map<string, HTMLCanvasElement>();
let keptBytes = 0;
/** About 250 full-screen drawings. A scene needs far fewer; when it is passed everything not on screen goes. */
const KEEP = 28e6;

function toCanvas(p: Sheet): HTMLCanvasElement {
  const c = canvas(p.w, p.h);
  const img = c.createImageData(p.w, p.h);
  const data = img.data;
  for (let i = 0; i < p.d.length; i++) {
    const col = p.d[i];
    if (col == null) continue;
    const n = parseInt(col.slice(1, 7), 16);
    data[i * 4] = n >> 16;
    data[i * 4 + 1] = (n >> 8) & 255;
    data[i * 4 + 2] = n & 255;
    data[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return c.canvas;
}

const keyOf = (s: Shot, l: Layer, look: Look, f: number): string => `${s.id}|${l.name}|${(l.by ?? ['state']).map((k) => String(look[k] ?? '')).join(',')}|${f}`;

function drawing(s: Shot, l: Layer, look: Look, f: number): HTMLCanvasElement {
  const key = keyOf(s, l, look, f);
  let c = kept.get(key);
  if (!c) {
    const [w, h] = l.size ?? s.size ?? [176, 152];
    if (keptBytes > KEEP) { kept.clear(); keptBytes = 0; }
    const p = new Sheet(w, h);
    l.paint(p, f, look);
    kept.set(key, (c = toCanvas(p)));
    keptBytes += w * h * 4;
  }
  return c;
}

/** Forget every drawing (the preview does, when a file has changed). */
export function forgetShots(): void { kept.clear(); keptBytes = 0; queue.length = 0; }
onLost(() => { forgetShots(); queuedFor = ''; });

const queue: (() => void)[] = [];
let queuedFor = '';
/** When the last scene ended (seconds; -1: it has not), and how long after it the drawings go. */
let over = -1;
const LINGER = 15;
export const shotsKept = (): number => kept.size;
/** Line up everything a scene will need, in the order it will need it. */
export function prepare(id: string): void {
  const def = SCENES[id];
  queuedFor = id;
  queue.length = 0;
  if (!def) return;
  const tl = layOut(def);
  const seen = new Set<string>();
  for (const tb of tl.beats) {
    const s = SHOTS[tb.beat.shot ?? ''];
    if (!s) continue;
    // Every value a setting takes during the beat is a drawing of its own.
    const looks = [lookAt(tb, tl.cues, -1).look, ...tl.cues.filter((c) => c.op === 'look' && c.beat === tb.index).map((c) => lookAt(tb, tl.cues, c.at - tb.at).look)];
    for (const look of looks) for (const l of s.layers) {
      if (isLive(l)) continue;
      for (let f = 0; f < (l.frames ?? 1); f++) {
        const key = keyOf(s, l, look, f);
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push(() => void drawing(s, l, look, f));
      }
    }
  }
}
/** Work through the line for at most `ms`, always at least one drawing. Returns how many are left. */
export function paintAhead(ms: number): number {
  const until = performance.now() + ms;
  while (queue.length > 0) {
    queue.shift()!();
    if (performance.now() >= until) break;
  }
  return queue.length;
}

// --------------------------------------------------------------- dots
/** The 17 steps of the ordered pattern, as fill patterns of opaque dots. */
const patterns = new WeakMap<Ctx, (CanvasPattern | null)[]>();
function pattern(c: Ctx, level: number): CanvasPattern | null {
  let list = patterns.get(c);
  if (!list) patterns.set(c, (list = []));
  let p = list[level];
  if (p === undefined) {
    const t = canvas(4, 4);
    t.fillStyle = '#ffffff';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (dots(x, y, level / 16)) t.fillRect(x, y, 1, 1);
    p = list[level] = c.createPattern(t.canvas, 'repeat');
  }
  return p;
}
const pools = new Map<string, HTMLCanvasElement>();
function pool(r: number, color: string, level: number): HTMLCanvasElement {
  const key = `${r}|${color}|${level}`;
  let c = pools.get(key);
  if (!c) {
    if (pools.size > 120) pools.clear();
    const p = new Sheet(r * 2, r * 2);
    p.glow(r, r, r, r, color, level / 8);
    pools.set(key, (c = toCanvas(p)));
  }
  return c;
}

const brushes = new WeakMap<Ctx, { b: Brush; at: { x: number; y: number }; e: Env | null }>();
function brushFor(c: Ctx): { b: Brush; at: { x: number; y: number }; e: Env | null } {
  let h = brushes.get(c);
  if (h) return h;
  const at = { x: 0, y: 0 };
  const held = { b: null as unknown as Brush, at, e: null as Env | null };
  const rect: Brush['rect'] = (x, y, w, h2, color, alpha) => {
    if (alpha !== undefined) c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.fillStyle = color;
    c.fillRect(Math.round(x) + at.x, Math.round(y) + at.y, Math.round(w), Math.round(h2));
    if (alpha !== undefined) c.globalAlpha = 1;
  };
  held.b = {
    rect,
    px: (x, y, color, alpha) => rect(Math.floor(x), Math.floor(y), 1, 1, color, alpha),
    pool: (x, y, r, color, level = 1) => {
      const R = Math.max(1, Math.round(r)), L = Math.round(Math.max(0, Math.min(1, level)) * 8);
      if (L > 0) c.drawImage(pool(R, color, L), Math.round(x) - R + at.x, Math.round(y) - R + at.y);
    },
    motes: (n, seed, period, path) => {
      const now = held.e?.loop ?? 0;
      for (let i = 0; i < n; i++) {
        const life = now / period + hash(i, 11, seed);
        const turn = Math.floor(life);
        const m = path(life - turn, (j) => hash(i * 31 + j, turn, seed));
        if (m) rect(m.x, m.y, m.size ?? 1, m.size ?? 1, m.color, m.alpha);
      }
    },
  };
  brushes.set(c, held);
  return held;
}

// ------------------------------------------------------------ one shot
let part: Ctx | null = null;
let stencil: Ctx | null = null;

function placeOf(s: Shot, l: Layer | LiveLayer, e: Env): [number, number] {
  const [w, h] = isLive(l) ? [VIEW_W, VIEW_H] : (l.size ?? s.size ?? [176, 152]);
  const [x, y] = l.at ?? [Math.round((VIEW_W - w) / 2), Math.round((VIEW_H - h) / 2)];
  const m = l.move?.(e) ?? [0, 0];
  return [
    Math.round(x + (l.drift?.[0] ?? 0) * e.t + (l.push?.[0] ?? 0) * e.k + m[0]),
    Math.round(y + (l.drift?.[1] ?? 0) * e.t + (l.push?.[1] ?? 0) * e.k + m[1]),
  ];
}

function drawingAt(l: Layer, e: Env): number {
  const n = l.frames ?? 1;
  if (l.frame) return Math.max(0, Math.min(n - 1, Math.floor(l.frame(e))));
  if (n < 2) return 0;
  const fps = e.calm && (l.fps ?? 4) > 6 ? 3 : (l.fps ?? 4);
  const i = Math.floor(e.loop * fps);
  return l.order ? l.order[i % l.order.length]! : i % n;
}

function paintLayer(c: Ctx, s: Shot, l: Layer | LiveLayer, e: Env): void {
  const [x, y] = placeOf(s, l, e);
  if (isLive(l)) {
    const h = brushFor(c);
    h.at.x = x;
    h.at.y = y;
    h.e = e;
    l.live(h.b, e);
    c.globalAlpha = 1;
    return;
  }
  const img = drawing(s, l, e.look, drawingAt(l, e));
  const w = l.wave?.(e);
  const from = w ? Math.max(0, (w.from ?? 0) - y) : img.height;
  const to = w ? Math.min(img.height, (w.to ?? VIEW_H) - y) : img.height;
  for (let X = l.wrap ? ((x % img.width) + img.width) % img.width - img.width : x; X < VIEW_W; X += img.width) {
    if (!w) c.drawImage(img, X, y);
    else {
      if (from > 0) c.drawImage(img, 0, 0, img.width, from, X, y, img.width, from);
      for (let r = from; r < to; r++) c.drawImage(img, 0, r, img.width, 1, X + Math.round(Math.sin(((y + r) / w.length + e.loop * w.speed) * Math.PI * 2) * w.amp), y + r, img.width, 1);
      if (to < img.height) c.drawImage(img, 0, to, img.width, img.height - to, X, y + to, img.width, img.height - to);
    }
    if (!l.wrap) break;
  }
}

/** Keep of `c` only what lies inside a shape, with `soft` rows of dots along its sides. */
function cutOut(c: Ctx, shape: Shape, soft: number, w = VIEW_W, h = VIEW_H): void {
  stencil ??= canvas(VIEW_W, VIEW_H);
  const m = stencil;
  m.clearRect(0, 0, VIEW_W, VIEW_H);
  for (let i = soft; i >= 0; i--) {
    m.fillStyle = i === 0 ? '#ffffff' : (pattern(m, Math.round(16 * (1 - i / (soft + 1)))) ?? '#ffffff');
    for (let y = 0; y < h; y++) {
      // (Rows above and below are taken in too, so that the dots go all the way round.)
      let a = Infinity, b = -Infinity;
      for (const v of i === 0 ? [y] : [y - i, y, y + i]) { const r = shape(v); if (r) { a = Math.min(a, r[0]); b = Math.max(b, r[1]); } }
      a -= i; b += i;
      const x0 = Math.max(0, a), x1 = Math.min(w, b);
      if (x1 > x0) m.fillRect(x0, y, x1 - x0, 1);
    }
  }
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(m.canvas, 0, 0);
  c.globalCompositeOperation = 'source-over';
}

function thin(c: Ctx, level: number): void {
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = level <= 0 ? 'rgba(0,0,0,0)' : (pattern(c, level) ?? '#ffffff');
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.globalCompositeOperation = 'source-over';
}

export function envFor(p: Picture, loop: number, calm: boolean, choice: number): Env {
  return { t: p.t, dur: p.dur, k: easedOver(p.t, p.dur), loop, calm, look: p.look, choice, since: (key) => (p.since[key] === undefined ? 1e6 : p.t - p.since[key]!) };
}

/** Paint a shot over the whole of a 160 x 144 canvas. */
export function paintShot(c: Ctx, id: string, e: Env): void {
  const s = SHOTS[id];
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = s?.ground ?? '#000000';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (!s) return;
  for (const l of s.layers) {
    const v = l.show?.(e) ?? true;
    const level = v === true ? 16 : v === false ? 0 : Math.round(Math.max(0, Math.min(1, v)) * 16);
    if (level === 0) continue;
    const shape = l.mask?.(e) ?? null;
    if (l.mask && !shape) continue;
    if (level === 16 && !shape) {
      paintLayer(c, s, l, e);
      continue;
    }
    part ??= canvas(VIEW_W, VIEW_H);
    part.clearRect(0, 0, VIEW_W, VIEW_H);
    paintLayer(part, s, l, e);
    if (shape) cutOut(part, shape, l.soft ?? 0);
    if (level < 16) thin(part, level);
    c.drawImage(part.canvas, 0, 0);
  }
}

// ----------------------------------------------------- the whole screen
let film: Ctx | null = null;
let other: Ctx | null = null;
let shade: Ctx | null = null;

/** Signs over heads, 9 x 9, on a pale bubble with a tail. */
const SIGNS: Record<string, [string, string[]]> = {
  '!': ['#c4493e', ['.....', '..#..', '..#..', '..#..', '.....', '..#..', '.....']],
  '?': ['#3d5fa8', ['.....', '.##..', '...#.', '..#..', '.....', '..#..', '.....']],
  '...': ['#4a4356', ['.....', '.....', '.....', '#.#.#', '.....', '.....', '.....']],
  heart: ['#d2506a', ['.....', '.#.#.', '#####', '#####', '.###.', '..#..', '.....']],
  anger: ['#c4493e', ['.....', '.#.#.', '##.##', '.....', '##.##', '.#.#.', '.....']],
  sweat: ['#4a82ad', ['.....', '..#..', '.##..', '.###.', '.###.', '..#..', '.....']],
  note: ['#37694a', ['.....', '..##.', '..#.#', '..#..', '.##..', '.##..', '.....']],
  sleep: ['#5b6a9c', ['.....', '.###.', '...#.', '..#..', '.#...', '.###.', '.....']],
  sad: ['#4a4356', ['.....', '.#.#.', '.....', '.###.', '#...#', '.....', '.....']],
};
function sign(c: Ctx, kind: string, x: number, y: number, t: number, left: number): void {
  const s = SIGNS[kind];
  if (!s) return;
  // It pops up in two steps and goes in one.
  const rise = t < 0.06 ? 3 : t < 0.12 ? -1 : 0;
  const X = Math.round(x) - 5, Y = Math.round(y) - 12 + rise + (kind === 'note' || kind === 'sleep' ? Math.round(Math.sin(t * 5)) : 0);
  if (t < 0.06 || left < 0.05) return void ((c.fillStyle = '#f7f3e6'), c.fillRect(X + 3, Y + 4, 5, 4));
  c.fillStyle = '#1f1a24';
  c.fillRect(X + 1, Y - 1, 9, 11); c.fillRect(X, Y, 11, 9); c.fillRect(X + 4, Y + 10, 3, 2);
  c.fillStyle = '#f7f3e6';
  c.fillRect(X + 1, Y, 9, 9); c.fillRect(X + 5, Y + 9, 1, 2);
  c.fillStyle = s[0];
  s[1].forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') c.fillRect(X + 3 + i, Y + 1 + j, 1, 1); });
}

function paintMotes(c: Ctx, g: Game, cx: number, cy: number): void {
  for (const m of g.cinema.stage.motes) {
    const x = Math.round(m.x - cx), y = Math.round(m.y - cy);
    const late = m.t / m.life > 0.7;
    c.fillStyle = m.color;
    if (m.kind === 'rain') c.fillRect(x, y, 1, 4);
    else if (m.kind === 'leaves' || m.kind === 'petals') { const turn = Math.floor(m.t * 5 + m.seed * 4) % 4; c.fillRect(x, y, turn === 1 ? 1 : 2, turn === 3 ? 2 : 1); }
    else if (m.kind === 'dust') { if (late) c.fillRect(x, y, 1, 1); else { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); } }
    else if (m.kind === 'motes') { c.fillRect(x, y, 1, 1); if (!late) { c.globalAlpha = 0.5; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); c.globalAlpha = 1; } }
    else c.fillRect(x, y, late ? 1 : 2, late ? 1 : 2);
  }
}

/** The field as the scene wants it seen: its light, what flies about, signs, the 2x view and the bars. */
function paintField(c: Ctx, world: HTMLCanvasElement, g: Game, cx: number, cy: number): void {
  const st = g.cinema.stage;
  c.globalAlpha = 1;
  c.drawImage(world, 0, 0);
  const l = st.light;
  if (l.amount > 0) {
    c.globalAlpha = l.amount;
    if (!l.dark) { if (l.warm) c.globalCompositeOperation = 'multiply'; c.fillStyle = l.tint; c.fillRect(0, 0, VIEW_W, VIEW_H); c.globalCompositeOperation = 'source-over'; }
    else {
      shade ??= canvas(VIEW_W, VIEW_H);
      const s = shade;
      s.globalCompositeOperation = 'source-over';
      s.clearRect(0, 0, VIEW_W, VIEW_H);
      s.fillStyle = l.tint;
      s.fillRect(0, 0, VIEW_W, VIEW_H);
      s.globalCompositeOperation = 'destination-out';
      for (const lamp of st.lamps) {
        const p = st.spot(g, lamp.at);
        for (let i = 3; i >= 0; i--) {
          s.fillStyle = i === 0 ? '#ffffff' : (pattern(s, 16 - i * 4) ?? '#ffffff');
          const shape = circle(p.x - cx, p.y - cy, lamp.r + i * 3);
          for (let y = 0; y < VIEW_H; y++) { const r = shape(y); if (r) s.fillRect(r[0], y, r[1] - r[0], 1); }
        }
      }
      s.globalCompositeOperation = 'source-over';
      c.drawImage(s.canvas, 0, 0);
    }
    c.globalAlpha = 1;
  }
  paintMotes(c, g, cx, cy);
  if (st.near) {
    // Exactly twice the size, around whoever is meant, on whole pixels.
    let x = 0, y = 0;
    const who = st.near.length > 0 ? st.near : ['player'];
    for (const id of who) { const p = st.spot(g, id); x += p.x / who.length; y += p.y / who.length; }
    const w = VIEW_W / 2, h = VIEW_H / 2;
    const sx = Math.max(0, Math.min(VIEW_W - w, Math.round(x - cx - w / 2))), sy = Math.max(0, Math.min(VIEW_H - h, Math.round(y - cy - h / 2)));
    other ??= canvas(VIEW_W, VIEW_H);
    other.globalCompositeOperation = 'source-over';
    other.drawImage(c.canvas, 0, 0);
    c.drawImage(other.canvas, sx, sy, w, h, 0, 0, VIEW_W, VIEW_H);
    for (const e of st.emotes) { const p = st.spot(g, e.id); sign(c, e.kind, (p.x - cx - sx) * 2, (p.y - cy - sy) * 2 - 18, e.t, e.life - e.t); }
  } else for (const e of st.emotes) { const p = st.spot(g, e.id); sign(c, e.kind, p.x - cx, p.y - cy - 9, e.t, e.life - e.t); }
  const b = Math.round(12 * st.bars);
  if (b > 0) {
    c.fillStyle = '#000000';
    c.fillRect(0, 0, VIEW_W, b);
    c.fillRect(0, VIEW_H - b, VIEW_W, b);
  }
}

let mixing: Ctx | null = null;
let beatOf = false;
/** Everything the cinema puts between the world and the interface. Returns the canvas to enlarge. */
export function filmFrame(world: HTMLCanvasElement, g: Game, cx: number, cy: number, wall: number): HTMLCanvasElement {
  const cine = g.cinema;
  if (cine.idle) {
    // (Its drawings are many megabytes: a quarter of a minute after the last scene they go. The next one paints its own ahead.)
    if (over < 0) over = wall;
    if (kept.size > 0 && wall - over > LINGER) { forgetShots(); queuedFor = ''; }
    return world;
  }
  over = -1;
  film ??= canvas(VIEW_W, VIEW_H);
  const c = film;
  if (cine.active && queuedFor !== cine.id) prepare(cine.id);
  const calm = g.save.settings.reduceFlash;
  const d = g.script.dialog;
  const choice = d?.options ? d.index : -1;
  const show = (to: Ctx, p: Picture): void => {
    if (p.kind === 'field') paintField(to, world, g, cx, cy);
    else if (p.kind === 'black') { to.fillStyle = '#000000'; to.fillRect(0, 0, VIEW_W, VIEW_H); }
    else paintShot(to, p.shot, envFor(p, wall, calm, choice));
  };
  const s = cine.screen(g);
  if (!s.from) show(c, s.pic);
  else if (s.cut === 'dissolve' || s.cut === 'wipe') {
    show(c, s.from);
    mixing ??= canvas(VIEW_W, VIEW_H);
    mixing.globalCompositeOperation = 'source-over';
    show(mixing, s.pic);
    if (s.cut === 'dissolve') thin(mixing, Math.round(s.k * 16));
    else cutOut(mixing, leftOf(-24 + s.k * 208, 24), 5);
    c.drawImage(mixing.canvas, 0, 0);
  } else {
    // Out of one picture and into the other through black, white or a closing circle.
    const half = s.cut === 'white' ? 0.27 : 0.45;
    show(c, s.k < half ? s.from : s.pic);
    const cover = s.k < half ? s.k / half : s.cut === 'white' ? Math.max(0, 1 - (s.k - 0.34) / 0.66) : s.k < 0.55 ? 1 : 1 - (s.k - 0.55) / 0.45;
    if (s.cut === 'iris') paintIris(c, g, cx, cy, 1 - cover, (s.k < half ? s.from : s.pic).kind === 'field');
    else {
      c.fillStyle = s.cut === 'white' ? '#e8e4f4' : '#000000';
      c.globalAlpha = Math.ceil(cover * 8) / 8;
      c.fillRect(0, 0, VIEW_W, VIEW_H);
      c.globalAlpha = 1;
    }
  }
  const st = cine.stage;
  if (st.iris < 1) paintIris(c, g, cx, cy, st.iris, true);
  if (st.whiteT >= 0) {
    const t = st.whiteT;
    c.globalAlpha = t < 0.15 ? t / 0.15 : t < 0.25 ? 1 : Math.max(0, 1 - (t - 0.25) / 0.5);
    c.fillStyle = '#e8e4f4';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    c.globalAlpha = 1;
  }
  if (cine.band) paintBand(c, cine.band, wall, calm);
  // Paint ahead in every other frame, so that the picture on the screen keeps moving smoothly.
  if (queue.length > 0 && (beatOf = !beatOf)) paintAhead(2);
  return c.canvas;
}

function paintIris(c: Ctx, g: Game, cx: number, cy: number, open: number, field: boolean): void {
  const p = field ? g.cinema.stage.spot(g, g.cinema.stage.irisAt) : null;
  const x = p ? p.x - cx : VIEW_W / 2, y = p ? p.y - cy : VIEW_H / 2 - 6;
  const shape = circle(x, y, open * open * 190);
  c.fillStyle = '#000000';
  for (let j = 0; j < VIEW_H; j++) {
    const r = open > 0 ? shape(j) : null;
    if (!r) { c.fillRect(0, j, VIEW_W, 1); continue; }
    if (r[0] > 0) c.fillRect(0, j, r[0], 1);
    if (r[1] < VIEW_W) c.fillRect(r[1], j, VIEW_W - r[1], 1);
  }
}

/** Where a guardian's band lies on the screen. */
export const BAND_BOX = { y: 32, h: 76 };
function bandOpen(t: number): number { return Math.max(0, Math.min(1, t / BAND.open, (BAND.end - t) / (BAND.end - BAND.close))); }
function paintBand(c: Ctx, b: { id: string; t: number }, loop: number, calm: boolean): void {
  const open = bandOpen(b.t);
  c.fillStyle = '#0a0812';
  c.globalAlpha = 0.55 * open;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.globalAlpha = 1;
  const h = Math.round(BAND_BOX.h * open);
  if (h < 2) return;
  other ??= canvas(VIEW_W, VIEW_H);
  paintShot(other, `guardian:${b.id}`, envFor({ kind: 'shot', shot: '', look: {}, since: {}, t: b.t, dur: BAND.end }, loop, calm, -1));
  const top = BAND_BOX.y + Math.floor((BAND_BOX.h - h) / 2);
  // The shot's own rows 34..110 (the middle of the picture) are what shows.
  c.drawImage(other.canvas, 0, top, VIEW_W, h, 0, top, VIEW_W, h);
}

/** Words that belong to the picture, on the fine grid of the interface. */
export function filmWords(g: Game, ui: Draw): void {
  const cine = g.cinema;
  if (cine.words) {
    const w = cine.words;
    const k = Math.min(1, w.t / 0.8), e = 1 - (1 - k) * (1 - k);
    const a = Math.min(e, (w.life - w.t) / 0.4);
    if (a > 0) w.lines.forEach((l, i) => {
      // One pixel of night blue round the letters, not the black box of the interface's outline.
      const y = w.y + i * 16 + (1 - e) * 3, alpha = Math.ceil(a * 8) / 8;
      if (alpha >= 1) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) ui.text(l, VIEW_W / 2 + dx, y + dy, '#14203c', { bold: true, size: 2, align: 'center' });
      ui.text(l, VIEW_W / 2, y, '#f7f3e6', { bold: true, size: 2, align: 'center', alpha });
    });
  }
  if (cine.caption && !g.script.dialog) {
    const p = cine.caption;
    const a = Math.min(1, p.t / 0.25, (p.life - p.t) / 0.25);
    if (a > 0) ui.text(p.text, VIEW_W / 2, 119, '#f7f3e6', { align: 'center', outline: true, alpha: Math.ceil(a * 4) / 4 });
  }
  const b = cine.band;
  if (b && b.t >= BAND.plate && b.t < BAND.close) {
    const x = 8, y = BAND_BOX.y + BAND_BOX.h - 13;
    const slide = Math.max(0, 1 - (b.t - BAND.plate) / 0.12) * 8;
    ui.rect(x - slide, y - 4, 58, 1, SHOTS[`guardian:${b.id}`]?.accent ?? '#ffffff');
    ui.text(b.name || (BOSSES[b.id]?.name ?? ''), x - slide, y, '#ffffff', { bold: true, outline: true });
  }
}

/** A picture on its own, behind a menu or scrolling text: `dim` 0..1 darkens it. Returns false when there is none. */
export function filmBackdrop(out: Ctx, g: Game, wall: number, dim = 0): boolean {
  if (!g.cinema.held && !g.cinema.front) return false;
  film ??= canvas(VIEW_W, VIEW_H);
  const c = filmFrame(film.canvas, g, 0, 0, wall);
  out.drawImage(c, 0, 0, VIEW_W * UI_SCALE, VIEW_H * UI_SCALE);
  if (dim > 0) {
    out.globalAlpha = dim;
    out.fillStyle = '#000000';
    out.fillRect(0, 0, VIEW_W * UI_SCALE, VIEW_H * UI_SCALE);
    out.globalAlpha = 1;
  }
  return true;
}
