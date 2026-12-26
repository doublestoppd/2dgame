// The things that stand in the way outdoors: brush, dead thorns, banks of
// mist, rubble, crystal. They may cover many tiles. They move a little while
// they stand, each in the manner of the spell that clears it, and when one is
// cleared it goes tile by tile, starting where it was struck. The pictures and
// their timing are the ones of the spell language (art/spellanim.ts); what has
// none there (brush, ice) is animated here.

import { TILE } from '../core/config';
import { SPENT, spentAt } from '../game/behaviors';
import { thornAt } from '../game/critters';
import type { Game } from '../game/game';
import type { Actor, Draw } from '../game/types';
import { spriteSize } from './art';
import { hash } from './art/draw';
import { SPELL_ANIM, spellFrame, spellHitFrame } from './art/spellanim';
import { SHAVINGS, shiver, WOBBLE } from '../game/looks';

type D = Draw & { tint(id: string, frame: number, x: number, y: number, color: string, alpha: number, flip: boolean): void };

/** A bank of mist over the actor's tiles: puffs that roll past each other, and wisps that the wind pulls out of it. */
function mist(a: Actor, d: D, time: number, alpha = 1, blowX = 0, blowY = 0): void {
  const cols = Math.max(1, Math.round(a.w / TILE));
  const rows = Math.max(1, Math.round(a.h / TILE));
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      for (let n = 0; n < 3; n++) {
        const s = hash(i + a.x, j * 3 + n + a.y, 41);
        const t = time * (0.55 + s * 0.35) + s * 9;
        const x = a.x + i * TILE - 4 + Math.sin(t) * 5 + (n === 1 ? 5 : n === 2 ? 1 : -2) + blowX * (1 + s);
        const y = a.y + j * TILE + (n === 1 ? 1 : n === 2 ? 5 : -4) + Math.cos(t * 0.8) * 2 + blowY * (1 + s);
        d.sprite('mist:puff', n % 2, Math.round(x), Math.round(y), { alpha: alpha * (0.86 + 0.14 * Math.sin(t * 1.3)) });
      }
    }
    // One wisp to a row, leaving on the lee side and thinning as it goes.
    const k = (time * 0.45 + j * 0.37) % 1;
    d.sprite('mist:wisp', 0, Math.round(a.x + a.w * 0.35 + k * (a.w * 0.65 + 12) + blowX), a.y + j * TILE + 4 + blowY, { alpha: alpha * Math.min(1, 3 * k, 2.4 * (1 - k)) });
  }
}

export function drawBarrier(g: Game, a: Actor, d: D): void {
  if (a.type === 'spent') return drawSpent(g, a, d);
  const frames = spriteSize(a.sprite).frames;
  const shook = g.time - Number(a.d.shook ?? -9);
  // A blow that did nothing, or his shoulder: it shivers for a moment.
  const wob = shiver(a, g.time);
  const sway = shook < 0.35 ? Math.round(Math.sin(shook * 40) * 1.4 * (1 - shook / 0.35)) : wob >= 0 && wob < WOBBLE ? (Math.floor(wob * 30) % 2 === 0 ? 1 : -1) : 0;
  if (a.sprite === 'obstacle:fog' && g.screens) return mist(a, d, g.time, 1, sway * 2);
  const brush = a.props.kind === 'brush';
  const alive = SPELL_ANIM[a.sprite] !== undefined;
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    for (let x = a.x; x < a.x + a.w; x += TILE) {
      if (brush && thornAt(g, x / TILE, y / TILE)) continue;
      d.sprite(a.sprite, alive ? spellFrame(a.sprite, g.time, 'idle', (x + y) / TILE) : frames > 1 ? Math.floor(g.time * 2.2 + hash(x, y, 5) * 3) % frames : a.frame, x + sway, y);
      // Dry wood waits for a spark: now and then one ember drifts off it.
      if (a.sprite === 'obstacle:roots' && g.screens) {
        const k = (g.time * 0.3 + hash(x, y, 9)) % 1;
        if (k < 0.45) d.rect(x + 3 + hash(x, y, 10) * 10 + k * 6, y + 8 - k * 26, 1, 1, k < 0.2 ? '#ffd27a' : '#e4762e', 1 - k * 2);
      }
    }
  }
}

/** Ash, scorched earth or stubble over every tile where something stood. */
export function drawRemains(a: Actor, d: D): void {
  const n = spriteSize(a.sprite).frames;
  for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) d.sprite(a.sprite, Math.floor(hash(x, y, 3) * n), x, y);
}

function drawSpent(g: Game, a: Actor, d: D): void {
  const age = g.time - Number(a.d.at);
  const how = String(a.props.how);
  const fx = Number(a.d.fx);
  const fy = Number(a.d.fy);
  if (how === 'gale' && g.screens) {
    const k = Math.min(1, age / 0.9);
    return mist(a, d, g.time, (1 - k) * (1 - k), fx * k * 70, fy * k * 70);
  }
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    for (let x = a.x; x < a.x + a.w; x += TILE) {
      const t = age - spentAt(how, (Math.abs(x + 8 - Number(a.d.cx)) + Math.abs(y + 8 - Number(a.d.cy)) - 16) / TILE);
      const k = t / SPENT.tile;
      if (k <= 0) {
        d.sprite(a.sprite, 0, x, y);
        continue;
      }
      if (k >= 1) continue;
      if (SPELL_ANIM[a.sprite]?.hit) {
        const f = spellHitFrame(a.sprite, t);
        if (f >= 0) d.sprite(a.sprite, f, x, y, how === 'gale' && fx < 0 ? { flip: true } : undefined);
        if (how === 'flame') d.rect(x + 3 + hash(x, y, 7) * 6 - k * 3, y - k * 20, 4, 3, '#6d6670', 0.45 * (1 - k));
        continue;
      }
      const r = hash(x, y, 7);
      if (how === 'flame') {
        // It catches, blackens and sinks into its own fire; smoke and sparks go up.
        if (k < 0.6) {
          d.sprite(a.sprite, 0, x, y, { alpha: 1 - k });
          d.tint(a.sprite, 0, x, y, k < 0.25 ? '#ffb347' : '#2a1a18', k < 0.25 ? 0.55 : 0.75, false);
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
        d.sprite(a.sprite, 0, x + fx * k * 6, y + fy * k * 6 - Math.sin(k * Math.PI) * 6, { alpha: 1 - k });
        for (let i = 0; i < 4; i++) {
          const q = hash(x + i, y, 12);
          d.rect(x + 8 + (q - 0.5) * 26 * k + fx * k * 10, y + 8 - Math.sin(k * Math.PI) * (8 + q * 9) + k * 6, 2, 1, (SHAVINGS[a.sprite] ?? SHAVINGS['obstacle:brush'])![i % 2]!, 1 - k * 0.6);
        }
      } else if (how === 'telekinesis') {
        // Lifted, shaken loose, gone aside.
        const lift = Math.min(1, k * 2) * 9;
        d.rect(x + 3, y + 13, 10, 2, '#1f1a24', 0.35 * (1 - k));
        d.sprite(a.sprite, 0, x + Math.sin(g.time * 40) * (1 - k), y - lift - (k > 0.6 ? (k - 0.6) * 40 : 0), { alpha: k < 0.6 ? 1 : (1 - k) * 2.5 });
        for (let i = 0; i < 3; i++) d.rect(x + 8 + Math.cos(g.time * 9 + i * 2.1) * 9, y + 8 - lift + Math.sin(g.time * 9 + i * 2.1) * 4, 1, 1, '#c77dff', 1 - k);
      } else {
        d.sprite(a.sprite, 0, x, y, { alpha: 1 - k });
        d.tint(a.sprite, 0, x, y, '#fff59d', 0.8 * (1 - k) * (Math.floor(g.time * 24) % 2), false);
        for (let i = 0; i < 3; i++) d.rect(x + 8 + (hash(x, i, 3) - 0.5) * 30 * k, y + 6 + (hash(y, i, 4) - 0.4) * 24 * k, 1, 1, i ? '#b07fd0' : '#fff59d', 1 - k);
      }
    }
  }
}
