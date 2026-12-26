// D07 boss: the Severed Titan. A walking bulwark whose plates turn every
// blow. It always keeps its front to the hero; the only seam in the armour
// is on its BACK, and the only way to reach it before the Titan turns is to
// Blink through (or past) it. Landing behind it with Blink staggers it and
// opens the seam for a few seconds.
//
// Attacks (all telegraphed >= 0.5 s):
//   wave    - a ring of sheared space expands from the Titan (1 damage).
//             Blink or roll through the ring as it passes.
//   barrier - a wall of folded space is drawn across the whole room between
//             the Titan and the hero (0.8 s warning, then it burns on touch).
//             Blink across it.
//   slam    - a mark appears under the hero; 0.9 s later that spot ruptures.
// Phases at 2/3 and 1/3 health: each opening can only take the Titan down to
// the next threshold, then it reseals with a shockwave and grows faster.

import { PLAYER } from '../../core/config';
import { aim, go, registerBoss, touch } from '../bossapi';
import { mark } from '../echo';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor, Room } from '../types';

const W = 26;
const H = 26;
const HP = 60;
/** Health floor of phase 1, 2, 3: one opening never goes below it. */
const FLOORS = [40, 20, 0];
const WAVE_SPEED = 64;
const WAVE_MAX = 176;
const WAVE_HALF = 5;
const WAVES = 4;
/** Seconds between the rings of a volley: longer than the dodge-roll cooldown (0.75 s), so each can be rolled. */
const WAVE_GAP = 0.8;
const BARS = 2;
const BAR_WARN = 0.8;
const BAR_THICK = 6;
const SLAM_DELAY = 0.9;
const SLAM_R = 15;
const OPEN_TIME = 3;
const DIRS: Record<string, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const CYCLES: string[][] = [['wave', 'bar'], ['wave', 'slam', 'bar'], ['wave', 'slam', 'bar', 'slam']];

const PAL = { k: '#1f1a24', a: '#5b5560', h: '#9a94a3', m: '#f1783a', c: '#65b7bc', v: '#74538e', s: '#fff3d6' };
const BASE = [
  '........kkkkkkkk........',
  '.......kahhhhhhak.......',
  '......kahaaaaaahak......',
  '......kaammmmmmaak......',
  '......kahaaaaaahak......',
  '...kkkkkaaaaaaaakkkkk...',
  '..kahhakkkkkkkkkkahhak..',
  '.kahaaakhhhhhhhhkaaahak.',
  '.kaaaaakhaaaaaahkaaaaak.',
  '.kaaaaakhavvvvahkaaaaak.',
  '.kaaaakkhavccvahkkaaaak.',
  '.kaaak.khavccvahk.kaaak.',
  '.kaaak.khavvvvahk.kaaak.',
  '.kaaak.khaaaaaahk.kaaak.',
  '.kaaak.kkhhhhhhkk.kaaak.',
  '.kmmmk..kaaaaaak..kmmmk.',
  '.kaaak..kaakkaak..kaaak.',
  '..kkk..kaaakkaaak..kkk..',
  '.......kaaakkaaak.......',
  '.......kahakkahak.......',
  '.......kaaakkaaak.......',
  '......kaaaakkaaaak......',
  '......khhhakkahhhk......',
  '......kkkkkkkkkkkk......',
];
defineSprite(
  'boss:d07_severed_titan',
  PAL,
  BASE,
  // 1: gathering power (vents white-hot)
  BASE.map((r) => r.replace(/m/g, 's')),
  // 2: staggered, plates slack, core bare
  BASE.map((r) => r.replace(/h/g, 'a').replace(/c/g, 's').replace(/v/g, 'c').replace(/m/g, 'v')),
);

const num = (a: Actor, k: string): number => Number(a.d[k] ?? 0);
const phaseOf = (a: Actor): number => Math.max(1, Math.min(3, num(a, 'phase') || 1));
const pcx = (g: Game): number => g.p.x + PLAYER.hitboxW / 2;
const pcy = (g: Game): number => g.p.y + PLAYER.hitboxH / 2;

function roomOf(a: Actor, g: Game): Room | null {
  return g.rooms.find((r) => r.id === a.room) ?? null;
}

function emitWave(a: Actor, g: Game): void {
  for (let i = 0; i < WAVES; i++) {
    if (num(a, `w${i}r`) > 0) continue;
    a.d[`w${i}r`] = 12;
    a.d[`w${i}x`] = a.x + W / 2;
    a.d[`w${i}y`] = a.y + H / 2;
    break;
  }
  g.sfx.push('slam');
  g.shake = Math.max(g.shake, 0.2);
}

/** Draw a wall of folded space across the room between Titan and hero. */
function raiseBarriers(a: Actor, g: Game, count: number): void {
  const r = roomOf(a, g);
  const x0 = r ? r.x + 16 : a.x - 120;
  const y0 = r ? r.y + 16 : a.y - 120;
  const x1 = r ? r.x + r.w - 16 : a.x + 120;
  const y1 = r ? r.y + r.h - 16 : a.y + 120;
  const cx = a.x + W / 2;
  const cy = a.y + H / 2;
  const dx = pcx(g) - cx;
  const dy = pcy(g) - cy;
  const vertical = Math.abs(dx) > Math.abs(dy);
  // Never closer than 22 px to where the hero stands when it is drawn.
  const between = (c: number, p: number): number => {
    const mid = (c + p) / 2;
    return Math.abs(mid - p) < 22 ? p - Math.sign(p - c || 1) * 22 : mid;
  };
  const place = (slot: number, vert: boolean, at: number): void => {
    a.d[`b${slot}t`] = 0.001;
    a.d[`b${slot}life`] = BAR_WARN + 3.5 + phaseOf(a) * 0.5;
    a.d[`b${slot}x`] = vert ? Math.max(x0, Math.min(x1 - BAR_THICK, at - BAR_THICK / 2)) : x0;
    a.d[`b${slot}y`] = vert ? y0 : Math.max(y0, Math.min(y1 - BAR_THICK, at - BAR_THICK / 2));
    a.d[`b${slot}w`] = vert ? BAR_THICK : x1 - x0;
    a.d[`b${slot}h`] = vert ? y1 - y0 : BAR_THICK;
  };
  place(0, vertical, vertical ? between(cx, pcx(g)) : between(cy, pcy(g)));
  if (count > 1) {
    // A second wall on the other axis, behind the hero: a closing corner.
    const s = vertical ? Math.sign(dy) || 1 : Math.sign(dx) || 1;
    place(1, !vertical, (vertical ? pcy(g) : pcx(g)) + s * 26);
  }
  g.sfx.push('power');
}

/** Blink landed: does the hero now stand at the Titan's back? */
function tryExpose(a: Actor, g: Game): void {
  if (a.dead || a.state === 'open' || a.state === 'reel' || a.state === 'sleep' || g.time < num(a, 'seal')) return;
  const f = DIRS[a.facing] ?? [0, 1];
  const dx = pcx(g) - (a.x + W / 2);
  const dy = pcy(g) - (a.y + H / 2);
  const along = dx * f[0] + dy * f[1];
  const side = Math.abs(dx * f[1] - dy * f[0]);
  if (along > -8 || along < -56 || side > 26) return;
  go(a, 'open');
  a.d.wq = 0;
  g.sfx.push('clang');
  g.shake = Math.max(g.shake, 0.15);
  g.pop(a.x + W / 2, a.y - 6, 'text', '#ffe066', 'EXPOSED');
  for (let i = 0; i < 8; i++) g.pop(a.x + W / 2 - f[0] * 12, a.y + H / 2 - f[1] * 12, 'spark', PAL.c);
}

function hazards(a: Actor, g: Game, dt: number): void {
  const px = pcx(g);
  const py = pcy(g);
  for (let i = 0; i < WAVES; i++) {
    const r = num(a, `w${i}r`);
    if (r <= 0) continue;
    const nr = r + WAVE_SPEED * dt;
    const wx = num(a, `w${i}x`);
    const wy = num(a, `w${i}y`);
    if (Math.abs(Math.hypot(px - wx, py - wy) - nr) < WAVE_HALF) g.hurt(1, wx, wy);
    a.d[`w${i}r`] = nr > WAVE_MAX ? 0 : nr;
  }
  for (let i = 0; i < BARS; i++) {
    const t = num(a, `b${i}t`);
    if (t <= 0) continue;
    const nt = t + dt;
    const bx = num(a, `b${i}x`);
    const by = num(a, `b${i}y`);
    const bw = num(a, `b${i}w`);
    const bh = num(a, `b${i}h`);
    if (nt > BAR_WARN && g.p.x < bx + bw && g.p.x + PLAYER.hitboxW > bx && g.p.y < by + bh && g.p.y + PLAYER.hitboxH > by) {
      // Push straight away from the wall, whichever side the hero is on.
      if (bw < bh) g.hurt(1, bx + bw / 2, py);
      else g.hurt(1, px, by + bh / 2);
    }
    a.d[`b${i}t`] = nt > num(a, `b${i}life`) ? 0 : nt;
  }
  const st = num(a, 'st');
  if (st > 0) {
    const nt = st + dt;
    if (nt >= SLAM_DELAY) {
      const sx = num(a, 'sx');
      const sy = num(a, 'sy');
      if (Math.hypot(px - sx, py - sy) < SLAM_R + 3) g.hurt(2, sx, sy);
      for (let i = 0; i < 10; i++) g.pop(sx, sy, 'puff', PAL.v);
      g.sfx.push('slam');
      g.shake = Math.max(g.shake, 0.2);
      a.d.st = 0;
    } else a.d.st = nt;
  }
}

registerBoss('d07_severed_titan', {
  name: 'Severed Titan',
  w: W,
  h: H,
  hp: HP,
  music: 'boss',
  init(a) {
    a.d.phase = 1;
    a.d.n = 0;
    a.d.seal = 0;
    a.d.pcd = 0;
    a.d.wq = 0;
    a.d.st = 0;
    a.facing = 'down';
  },
  update(a, g, dt) {
    // A fresh Blink shows as its cooldown jumping up (a fizzle only adds 0.3).
    const cd = g.p.cd.blink ?? 0;
    if (cd > num(a, 'pcd') + 0.45) tryExpose(a, g);
    a.d.pcd = cd;
    hazards(a, g, dt);

    const phase = phaseOf(a);
    const to = aim(a, g);
    a.d.tele = a.state.startsWith('wind_') || a.state === 'reel';
    // Its body burns on touch, but not while the seam is bare nor while the plates are still
    // closing: a hero striking the seam gets the whole reel (0.6 s) to step back.
    if (a.state !== 'open' && a.state !== 'reel' && a.state !== 'sleep') touch(g, a.x + 4, a.y + 4, W - 8, H - 8, 1);

    switch (a.state) {
      case 'sleep':
        a.frame = 0;
        if (a.t > 0.8) go(a, 'idle');
        break;
      case 'idle': {
        a.frame = 0;
        a.facing = Math.abs(to.x) > Math.abs(to.y) ? (to.x < 0 ? 'left' : 'right') : to.y < 0 ? 'up' : 'down';
        if (to.dist > 30) g.move(a, to.x * (10 + phase * 4) * dt, to.y * (10 + phase * 4) * dt, 'ground', a);
        if (a.t > 1.7 - phase * 0.3) {
          const cycle = CYCLES[phase - 1] ?? ['wave'];
          const kind = cycle[num(a, 'n') % cycle.length] ?? 'wave';
          a.d.n = num(a, 'n') + 1;
          if (kind === 'bar') raiseBarriers(a, g, phase >= 3 ? 2 : 1);
          if (kind === 'slam') {
            a.d.st = 0.001;
            const m = mark(a, g);
            a.d.sx = m.x;
            a.d.sy = m.y;
          }
          go(a, `wind_${kind}`);
        }
        break;
      }
      case 'wind_wave':
        a.frame = 1;
        if (a.t > 0.8) {
          emitWave(a, g);
          a.d.wq = phase - 1;
          go(a, 'waving');
        }
        break;
      case 'waving':
        a.frame = 1;
        if (num(a, 'wq') <= 0) go(a, 'idle');
        else if (a.t > WAVE_GAP) {
          emitWave(a, g);
          a.d.wq = num(a, 'wq') - 1;
          a.t = 0;
        }
        break;
      case 'wind_bar':
        a.frame = 1;
        if (a.t > 0.7) go(a, 'idle');
        break;
      case 'wind_slam':
        a.frame = 1;
        if (a.t > 0.6) go(a, 'idle');
        break;
      case 'open': {
        a.frame = 2;
        const floor = FLOORS[phase - 1] ?? 0;
        if (floor > 0 && a.hp <= floor) {
          a.d.phase = phase + 1;
          go(a, 'reel');
        } else if (a.t > OPEN_TIME) go(a, 'reel');
        break;
      }
      case 'reel':
        // The plates slam shut and throw the hero back with one shockwave.
        a.frame = 1;
        if (a.t > 0.6) {
          emitWave(a, g);
          a.d.seal = g.time + 1.2;
          go(a, 'idle');
        }
        break;
      default:
        go(a, 'idle');
    }
  },
  hit(a, g, hit) {
    if (a.state !== 'open') {
      g.sfx.push('clang');
      g.pop(a.x + W / 2, a.y, 'spark', '#9fd3e6');
      return true;
    }
    if (a.inv > 0) return true;
    const floor = FLOORS[phaseOf(a) - 1] ?? 0;
    const dmg = floor > 0 ? Math.min(hit.dmg, a.hp - floor) : hit.dmg;
    if (dmg > 0) g.damage(a, dmg);
    return true;
  },
  spell(a, g, spell) {
    if (spell === 'blink') tryExpose(a, g);
  },
  draw(a, g, d) {
    const blinkOn = Math.floor(g.time * 12) % 2 === 0;
    for (let i = 0; i < BARS; i++) {
      const t = num(a, `b${i}t`);
      if (t <= 0) continue;
      const bx = num(a, `b${i}x`);
      const by = num(a, `b${i}y`);
      const bw = num(a, `b${i}w`);
      const bh = num(a, `b${i}h`);
      if (t < BAR_WARN) {
        if (bw < bh) d.rect(bx + 2, by, 2, bh, PAL.c, blinkOn ? 0.7 : 0.25);
        else d.rect(bx, by + 2, bw, 2, PAL.c, blinkOn ? 0.7 : 0.25);
      } else {
        const fading = num(a, `b${i}life`) - t < 0.8 && blinkOn;
        d.rect(bx, by, bw, bh, PAL.v, fading ? 0.4 : 0.85);
        if (bw < bh) d.rect(bx + 2, by, 2, bh, PAL.s, fading ? 0.4 : 0.9);
        else d.rect(bx, by + 2, bw, 2, PAL.s, fading ? 0.4 : 0.9);
      }
    }
    for (let i = 0; i < WAVES; i++) {
      const r = num(a, `w${i}r`);
      if (r <= 0) continue;
      const wx = num(a, `w${i}x`);
      const wy = num(a, `w${i}y`);
      const dots = Math.max(16, Math.floor(r * 0.7));
      for (let k = 0; k < dots; k++) {
        const ang = (k / dots) * Math.PI * 2 + r * 0.01;
        d.rect(wx + Math.cos(ang) * r - 1, wy + Math.sin(ang) * r - 1, 3, 3, k % 2 ? PAL.c : PAL.s, 0.9);
      }
    }
    const st = num(a, 'st');
    if (st > 0) {
      const sx = num(a, 'sx');
      const sy = num(a, 'sy');
      const k = st / SLAM_DELAY;
      d.rect(sx - SLAM_R, sy - SLAM_R, SLAM_R * 2, SLAM_R * 2, PAL.v, 0.15 + 0.45 * k);
      d.rect(sx - SLAM_R, sy - SLAM_R, SLAM_R * 2, 1, PAL.s, blinkOn ? 0.9 : 0.4);
      d.rect(sx - SLAM_R, sy + SLAM_R - 1, SLAM_R * 2, 1, PAL.s, blinkOn ? 0.9 : 0.4);
      d.rect(sx - SLAM_R, sy - SLAM_R, 1, SLAM_R * 2, PAL.s, blinkOn ? 0.9 : 0.4);
      d.rect(sx + SLAM_R - 1, sy - SLAM_R, 1, SLAM_R * 2, PAL.s, blinkOn ? 0.9 : 0.4);
    }
    const tele = a.d.tele === true && blinkOn;
    d.sprite(a.sprite, a.frame, a.x + W / 2 - 12, a.y + H / 2 - 12, { flash: a.flash > 0 || tele });
    // Which way it faces (burning visor) and the seam on its back.
    const f = DIRS[a.facing] ?? [0, 1];
    const cx = a.x + W / 2;
    const cy = a.y + H / 2;
    d.rect(cx + f[0] * 12 - 3, cy + f[1] * 12 - 2, 6, 4, PAL.m, 0.95);
    if (a.state === 'open') d.rect(cx - f[0] * 12 - 4, cy - f[1] * 12 - 4, 8, 8, blinkOn ? PAL.s : PAL.c, 0.95);
    else d.rect(cx - f[0] * 12 - 1, cy - f[1] * 12 - 1, 3, 3, PAL.c, g.time < num(a, 'seal') ? 0.2 : 0.7);
  },
});
