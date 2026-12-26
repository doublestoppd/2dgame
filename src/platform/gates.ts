// The things that stand in the way outdoors: brush, dead thorns, banks of
// mist, rubble, crystal. They may cover many tiles. They move a little while
// they stand, each in the manner of the spell that clears it, and when one is
// cleared it goes tile by tile, starting where it was struck. The pictures and
// their timing are the ones of the spell language (art/spellanim.ts); what has
// none there (brush, ice) is animated here.

import { TILE } from '../core/config';
import { getTileId } from '../core/mapFormat';
import { SPENT, spentAt } from '../game/behaviors';
import { thornAt } from '../game/critters';
import type { Game } from '../game/game';
import type { Actor, Draw } from '../game/types';
import { spriteSize } from './art';
import { hash } from './art/draw';
import { GROWTH, PIECE, growthSprite } from './art/growth';
import { OBJECTS } from './art/objects';
import { SPELL_ANIM, spellFrame, spellHitFrame } from './art/spellanim';
import { SHAVINGS, shiver, WOBBLE } from '../game/looks';

type D = Draw & { tint(id: string, frame: number, x: number, y: number, color: string, alpha: number, flip: boolean): void };

const spot = (v: number): number => Math.round(v);
/**
 * A bank of mist over the actor's tiles: big rolls in rows that overlap by half and stand in each other's gaps, smaller
 * ones and shreds along the rim, a slow curl here and there. All of it drifts a pixel or two; nothing leaves its place.
 */
function mist(a: Actor, d: D, time: number, cold: boolean, alpha = 1, blowX = 0, blowY = 0): void {
  const small = a.w <= TILE || a.h <= TILE;
  const id = small ? 'mist:puff' : 'mist:bank';
  const { w, h } = spriteSize(id);
  // the rolls may reach this far out of the tiles, no further: there may be a rock beside them
  const out = 5;
  const wide = a.w + out * 2 - w, high = a.h + out * 2 - h;
  const cols = Math.max(1, Math.round(wide / (w * 0.32)) + 1), rows = Math.max(2, Math.round(high / 7) + 1);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const s = hash(i + a.x, j * 3 + a.y, 41), t = time * (0.35 + s * 0.2) + s * 9;
      // (no two rows end on the same line)
      const from = 0.02 + hash(j, a.y, 44) * 0.09, to = 0.98 - hash(j, a.y, 45) * 0.12;
      const along = cols > 1 ? Math.min(to, Math.max(from, (i + (j % 2 ? 0.5 : 0)) / (cols - 0.5) + (s - 0.5) * 0.24)) : 0.5 + (s - 0.65) * 3.4;
      const x = a.x - out + along * wide + Math.sin(t) * 2 + blowX * (1 + s);
      const y = a.y - out + ((j + (s - 0.5) * 0.5) / (rows - 1)) * high + Math.cos(t * 0.8) + blowY * (1 + s);
      // (white on white needs its own shade)
      if (cold) d.tint(id, (i + j) % 2, spot(x) + 1, spot(y) + 3, '#6f8aa6', alpha * 0.4, false);
      d.sprite(id, (i + j) % 2, spot(x), spot(y), { alpha });
      if (hash(i + a.x, j + a.y, 43) < 0.26) d.sprite('mist:curl', i % 2, spot(x + w * 0.3 + Math.sin(t * 0.7) * 3), spot(y + h * 0.3), { alpha: alpha * (0.6 + 0.3 * Math.sin(t)) });
    }
  }
  // the rim: shreds that come loose, and one wisp that the wind pulls out on the lee side
  const round = Math.ceil((a.w + a.h) / TILE);
  for (let i = 0; i < round; i++) {
    const s = hash(i, a.x + a.y, 47), k = (time * 0.12 + s + i * 0.31) % 1;
    const left = i % 2 === 0;
    d.sprite('mist:shred', i % 2, spot((left ? a.x - 7 - k * 3 : a.x + a.w - 9 + k * 4) + blowX), spot(a.y + ((i + 0.3) / round) * (a.h - 6) + blowY), { alpha: alpha * 0.9 * Math.min(1, 4 * k, 3 * (1 - k)) });
  }
  const k = (time * 0.3) % 1;
  d.sprite('mist:wisp', 0, spot(a.x + a.w - 14 + k * 12 + blowX), spot(a.y + a.h * 0.4 + blowY), { alpha: alpha * Math.min(1, 3 * k, 2.4 * (1 - k)) });
}

/** Lightning in the fog: seconds from one ripple to the next, how fast it runs (pixels a second), how long it stays where it has been. */
const RIPPLE = { every: 2.4, speed: 200, stay: 0.34 };
/** Height of the streak over a column of the map: straight pieces between points that jump. */
function jag(x: number, seed: number): number {
  const i = Math.floor(x / 5), k = x / 5 - i;
  const at = (n: number): number => (hash(n, seed, 61) - 0.5) * 12;
  return at(i) * (1 - k) + at(i + 1) * k;
}
/**
 * Now and then a streak of purple lightning runs through the bank from one side to the other. It is worked out from the
 * place on the map, so it runs on from one tile of fog into the next, whether they are one thing or many.
 */
function ripple(g: Game, a: Actor, d: D): void {
  const n = Math.floor(g.time / RIPPLE.every), t = g.time - n * RIPPLE.every;
  const calm = g.save.settings.reduceFlash;
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    const row = Math.round(y / TILE);
    // (Not every row each time, and the rows one after another.)
    if (hash(row, n, 62) > 0.62) continue;
    const back = hash(n, 3, 63) < 0.5;
    for (let x = a.x; x < a.x + a.w; x++) {
      const along = ((x % 160) + 160) % 160;
      const age = t - (row % 9) * 0.09 - (back ? 160 - along : along) / RIPPLE.speed;
      if (age < 0 || age > RIPPLE.stay) continue;
      const seed = row * 31 + n * 7 + (!calm && age > RIPPLE.stay * 0.45 ? 1 : 0);
      const at = y + 8 + jag(x, seed), next = y + 8 + jag(x + 1, seed);
      const top = Math.round(Math.min(at, next)), tall = Math.max(1, Math.round(Math.abs(next - at)));
      const fresh = age < RIPPLE.stay * 0.4, left = 1 - age / RIPPLE.stay;
      d.rect(x, top - 2, 1, tall + 4, '#3b1a63', 0.45 * left);
      d.rect(x, top - 1, 1, tall + 2, fresh ? '#c77dff' : '#9a4fe0', 0.35 + 0.5 * left);
      d.rect(x, top, 1, tall, fresh ? '#ffffff' : '#e6c8ff', 0.5 + 0.5 * left);
      // A twig here and there.
      const twig = Math.floor(x / 9);
      if (hash(twig, seed, 64) < 0.3 && x % 9 < 5) d.rect(x, Math.round(at + (hash(twig, seed, 65) < 0.5 ? -1 : 1) * (2 + (x % 9))), 1, 1, '#d9a6ff', left);
    }
  }
}

/** The heap where something is buried has the colour of the ground it was dug from. */
export function digOn(ground: string): string {
  if (/^(sand|dune|glass_flat)/.test(ground)) return 'dig:sand';
  if (/^(snow|ice|hollow)/.test(ground)) return 'dig:snow';
  if (/^(ash|obsidian|lava|d07)/.test(ground)) return 'dig:ash';
  if (/^(marsh|mud|peat|poison|bog|d03|root_floor)/.test(ground)) return 'dig:mud';
  if (/^(highland)/.test(ground)) return 'dig:rock';
  if (/^veil/.test(ground)) return 'dig:veil';
  return /^(cobble|stone_floor|ruin_floor|d0\d_floor|marble)/.test(ground) ? 'dig:stone' : 'dig';
}
const onSnow = (g: Game, a: Actor): boolean => (getTileId(g.map, 'ground', Math.floor(a.x / TILE), Math.floor(a.y / TILE)) ?? '').startsWith('snow');

/** What is painted as one thing over all its tiles out of doors (art/growth.ts): the sprite of the piece at (x, y). */
function piece(a: Actor, x: number, y: number): string {
  const seed = (Math.round(a.x / TILE) * 7 + Math.round(a.y / TILE) * 13) % 11;
  return growthSprite(OBJECTS, a.sprite, Math.max(1, Math.round(a.w / TILE)), Math.max(1, Math.round(a.h / TILE)), seed, Math.round((x - a.x) / TILE), Math.round((y - a.y) / TILE));
}

export function drawBarrier(g: Game, a: Actor, d: D): void {
  if (a.type === 'spent') return drawSpent(g, a, d);
  const frames = spriteSize(a.sprite).frames;
  const shook = g.time - Number(a.d.shook ?? -9);
  // A blow that did nothing, or his shoulder: it shivers for a moment.
  const wob = shiver(a, g.time);
  const sway = shook < 0.35 ? Math.round(Math.sin(shook * 40) * 1.4 * (1 - shook / 0.35)) : wob >= 0 && wob < WOBBLE ? (Math.floor(wob * 30) % 2 === 0 ? 1 : -1) : 0;
  if (a.sprite === 'obstacle:fog' && g.screens) {
    mist(a, d, g.time, onSnow(g, a), 1, sway * 2);
    return ripple(g, a, d);
  }
  const brush = a.props.kind === 'brush';
  const alive = SPELL_ANIM[a.sprite] !== undefined;
  const grown = g.screens && GROWTH[a.sprite] !== undefined;
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    for (let x = a.x; x < a.x + a.w; x += TILE) {
      if (brush && thornAt(g, x / TILE, y / TILE)) continue;
      if (grown) d.sprite(piece(a, x, y), a.sprite === 'obstacle:brush' ? Math.floor(g.time * 1.6 + a.x) % 4 % 3 : 0, x + sway + PIECE.dx, y + PIECE.dy);
      else d.sprite(a.sprite, alive ? spellFrame(a.sprite, g.time, 'idle', (x + y) / TILE) : frames > 1 ? Math.floor(g.time * 2.2 + hash(x, y, 5) * 3) % frames : a.frame, x + sway, y);
      // Dry wood waits for a spark: now and then one ember drifts off it.
      if (a.sprite === 'obstacle:roots' && g.screens) {
        const k = (g.time * 0.3 + hash(x, y, 9)) % 1;
        if (k < 0.45) d.rect(x + 3 + hash(x, y, 10) * 10 + k * 6, y + 8 - k * 26, 1, 1, k < 0.2 ? '#ffd27a' : '#e4762e', 1 - k * 2);
      }
    }
  }
  if (a.sprite === 'obstacle:fog') ripple(g, a, d);
}

/** Ash, scorched earth or stubble where something stood: one scatter over all its tiles, with the ground whole in between. */
export function drawRemains(a: Actor, d: D): void {
  const n = spriteSize(a.sprite).frames;
  for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) {
    if (GROWTH[a.sprite]) d.sprite(piece(a, x, y), 0, x + PIECE.dx, y + PIECE.dy);
    else d.sprite(a.sprite, Math.floor(hash(x, y, 3) * n), x, y);
  }
}

function drawSpent(g: Game, a: Actor, d: D): void {
  const age = g.time - Number(a.d.at);
  const how = String(a.props.how);
  const fx = Number(a.d.fx);
  const fy = Number(a.d.fy);
  if (how === 'gale' && g.screens) {
    const k = Math.min(1, age / 0.9);
    return mist(a, d, g.time, onSnow(g, a), (1 - k) * (1 - k), fx * k * 70, fy * k * 70);
  }
  const grown = g.screens && GROWTH[a.sprite] !== undefined;
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    for (let x = a.x; x < a.x + a.w; x += TILE) {
      const id = grown ? piece(a, x, y) : a.sprite, px = grown ? x + PIECE.dx : x, py = grown ? y + PIECE.dy : y;
      const t = age - spentAt(how, (Math.abs(x + 8 - Number(a.d.cx)) + Math.abs(y + 8 - Number(a.d.cy)) - 16) / TILE);
      const k = t / SPENT.tile;
      if (k <= 0) {
        d.sprite(id, 0, px, py);
        continue;
      }
      if (k >= 1) continue;
      if (SPELL_ANIM[a.sprite]?.hit) {
        const f = spellHitFrame(a.sprite, t);
        if (f >= 0) d.sprite(id, f, px, py, how === 'gale' && fx < 0 ? { flip: true } : undefined);
        if (how === 'flame') d.rect(x + 3 + hash(x, y, 7) * 6 - k * 3, y - k * 20, 4, 3, '#6d6670', 0.45 * (1 - k));
        continue;
      }
      const r = hash(x, y, 7);
      if (how === 'flame') {
        // It catches, blackens and sinks into its own fire; smoke and sparks go up.
        if (k < 0.6) {
          d.sprite(id, 0, px, py, { alpha: 1 - k });
          d.tint(id, 0, px, py, k < 0.25 ? '#ffb347' : '#2a1a18', k < 0.25 ? 0.55 : 0.75, false);
        }
        const h = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 13;
        for (let i = 0; i < 5; i++) {
          const w = h * (0.55 + 0.45 * Math.sin(g.time * 17 + i * 2.1 + r * 9));
          if (w < 1) continue;
          d.rect(x + 1 + i * 3, y + 14 - w, 3, w, '#e4572e', 0.9);
          d.rect(x + 1 + i * 3, y + 14 - w * 0.65, 3, w * 0.65, '#f1a64e');
          d.rect(x + 2 + i * 3, y + 14 - w * 0.35, 1, w * 0.35, '#fff1b0');
        }
        d.rect(x + 4 + r * 7 + k * 5, y + 8 - k * 22, 1, 1, '#ffd27a', 1 - k);
        d.rect(x + 3 + r * 6 - k * 3, y - k * 20, 4, 3, '#6d6670', 0.45 * (1 - k));
        d.rect(x + 9 - r * 4 + k * 4, y + 2 - k * 26, 3, 2, '#8a8590', 0.35 * (1 - k));
      } else if (how === 'brush') {
        // Cut stalks fly up and turn over.
        d.sprite(id, 0, px + fx * k * 6, py + fy * k * 6 - Math.sin(k * Math.PI) * 6, { alpha: 1 - k });
        for (let i = 0; i < 4; i++) {
          const q = hash(x + i, y, 12);
          d.rect(x + 8 + (q - 0.5) * 26 * k + fx * k * 10, y + 8 - Math.sin(k * Math.PI) * (8 + q * 9) + k * 6, 2, 1, (SHAVINGS[a.sprite] ?? SHAVINGS['obstacle:brush'])![i % 2]!, 1 - k * 0.6);
        }
      } else if (how === 'telekinesis') {
        // Lifted, shaken loose, gone aside.
        const lift = Math.min(1, k * 2) * 9;
        d.rect(x + 3, y + 13, 10, 2, '#1f1a24', 0.35 * (1 - k));
        d.sprite(id, 0, px + Math.sin(g.time * 40) * (1 - k), py - lift - (k > 0.6 ? (k - 0.6) * 40 : 0), { alpha: k < 0.6 ? 1 : (1 - k) * 2.5 });
        for (let i = 0; i < 3; i++) d.rect(x + 8 + Math.cos(g.time * 9 + i * 2.1) * 9, y + 8 - lift + Math.sin(g.time * 9 + i * 2.1) * 4, 1, 1, '#c77dff', 1 - k);
      } else {
        d.sprite(id, 0, px, py, { alpha: 1 - k });
        d.tint(id, 0, px, py, '#fff59d', 0.8 * (1 - k) * (Math.floor(g.time * 24) % 2), false);
        for (let i = 0; i < 3; i++) d.rect(x + 8 + (hash(x, i, 3) - 0.5) * 30 * k, y + 6 + (hash(y, i, 4) - 0.4) * 24 * k, 1, 1, i ? '#b07fd0' : '#fff59d', 1 - k);
      }
    }
  }
}
