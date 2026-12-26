// D03 boss - the Crystal Colossus. A rift creature that wears the mine's
// conductive crystal as armour. While any plate remains nothing hurts it.
// Each Telekinesis cast tears one plate off; with the last plate gone the
// core is exposed and it kneels, helpless, for a few seconds. Then it calls
// the minerals back (a clear, slow rebuild) and the cycle repeats.
//
// Phases (by health): 1 = two plates, slow, slam + 3 shards.
//                     2 = three plates, faster, 5 shards, rebuild throws a ring.
//                     3 = four plates, fastest, adds a marked crystal rain.
// Every attack has a wind-up of at least 0.6 s and can be walked out of.

import { PLAYER } from '../../core/config';
import { aim, go, inView, registerBoss, ringShots, touch } from '../bossapi';
import { aimHero } from '../echo';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const SIZE = 32;
const SLAM_R = 34;
const RAIN_R = 10;
const RAIN_N = 4;
/** Pace while the hero is too far off to see it (the lode is four screens large). */
const STALK_SPEED = 48;
/** Least time between coming into view and the next wind-up. */
const SEEN_WAIT = 0.4;

// ------------------------------------------------------------------ sprite
function art(plates: number, glow: boolean): string[] {
  const g = Array.from({ length: SIZE }, () => Array<string>(SIZE).fill('.'));
  const box = (x0: number, y0: number, x1: number, y1: number, ch: string, edge = 'k'): void => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y]![x] = x === x0 || x === x1 || y === y0 || y === y1 ? edge : ch;
  };
  const gem = (cx: number, cy: number, r: number): void => {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        const m = Math.abs(x - cx) + Math.abs(y - cy);
        if (m <= r) g[y]![x] = m === r ? 'q' : x + y < cx + cy ? (glow ? 'w' : 'h') : glow ? 'h' : 'p';
      }
    }
  };
  const low = plates === 0 ? 3 : 0; // kneels when bare
  box(9, 20 + low, 14, 30, 'r'); // legs
  box(17, 20 + low, 22, 30, 'r');
  box(7, 8 + low, 24, 22 + low, 'r'); // torso
  box(2, 10 + low, 7, 21 + low, 's'); // arms
  box(24, 10 + low, 29, 21 + low, 's');
  box(11, 2 + low, 20, 9 + low, 's'); // head
  g[5 + low]![13] = glow ? 'w' : 'e';
  g[5 + low]![18] = glow ? 'w' : 'e';
  // The core: always there, only reachable when no plate covers it.
  for (let y = 12 + low; y <= 18 + low; y++) for (let x = 12; x <= 19; x++) g[y]![x] = (x === 12 || x === 19 || y === 12 + low || y === 18 + low) ? 'k' : plates === 0 || glow ? 'c' : 'o';
  if (plates === 0) {
    g[15 + low]![15] = 'w';
    g[15 + low]![16] = 'w';
  }
  // Crystal plates, added in a fixed order: chest, left shoulder, right shoulder, crown.
  if (plates >= 1) gem(15, 15, 5);
  if (plates >= 2) gem(4, 10, 4);
  if (plates >= 3) gem(27, 10, 4);
  if (plates >= 4) gem(15, 4, 4);
  return g.map((r) => r.join(''));
}

const PAL = { k: '#1f1a24', r: '#5b5563', s: '#7a7385', e: '#c77dff', w: '#ffffff', c: '#ff5d8f', o: '#7a2f55', p: '#9d6fe0', h: '#e9d5ff', q: '#4a3470' };
// Frames 0..4 = that many plates; 5..9 = the same, glowing (wind-up).
defineSprite('boss:d03_crystal_colossus', PAL, art(0, false), art(1, false), art(2, false), art(3, false), art(4, false), art(0, true), art(1, true), art(2, true), art(3, true), art(4, true));

// -------------------------------------------------------------------- logic
const phaseOf = (a: Actor): number => (a.hp > a.maxHp * 0.66 ? 1 : a.hp > a.maxHp * 0.33 ? 2 : 3);
const plates = (a: Actor): number => Number(a.d.plates ?? 0);
const centre = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });

/** The hero is not in the boss room (the engine pauses the boss then). */
const away = (a: Actor, g: Game): boolean => g.rooms.length > 0 && g.room?.id !== a.room;

function shed(a: Actor, g: Game): void {
  const c = centre(a);
  for (let i = 0; i < 10; i++) g.pop(c.x, c.y, 'spark', i % 2 ? '#e9d5ff' : '#9d6fe0');
  g.sfx.push('clang');
}

registerBoss('d03_crystal_colossus', {
  name: 'Crystal Colossus',
  w: 24,
  h: 24,
  hp: 40,
  init(a) {
    a.d.plates = 2;
    a.d.cool = 1.5;
    a.d.turn = 0;
    a.frame = 2;
  },
  update(a, g, dt) {
    const ph = phaseOf(a);
    const c = centre(a);
    const to = aim(a, g);
    a.d.tele = false;
    const body = (): void => {
      touch(g, a.x + 3, a.y + 3, a.w - 6, a.h - 6, 1);
    };
    switch (a.state) {
      case 'sleep':
        if (a.t > 1.2) go(a, 'walk');
        break;
      case 'core':
        // Exposed: kneeling, harmless, open to every attack.
        if (Math.floor(g.time * 6) !== Math.floor((g.time - dt) * 6)) g.pop(c.x, c.y, 'spark', '#ff5d8f');
        // It closes up when its time runs out, or at once when a third of
        // its health is gone: every phase has to be opened at least once.
        if (a.t > 5.5 - Number(a.d.corePh ?? ph) * 0.5 || ph > Number(a.d.corePh ?? ph)) {
          go(a, 'rebuild');
          g.sfx.push('power');
        }
        break;
      case 'rebuild':
        // Shards fly back in for over a second before the armour closes.
        a.d.tele = true;
        if (Math.floor(g.time * 15) !== Math.floor((g.time - dt) * 15)) {
          const ang = g.rand() * Math.PI * 2;
          g.pop(c.x + Math.cos(ang) * 30, c.y + Math.sin(ang) * 30, 'spark', '#e9d5ff');
        }
        if (a.t > 1.2) {
          a.d.plates = ph + 1;
          g.shake = Math.max(g.shake, 0.2);
          g.sfx.push('slam');
          if (ph >= 2 && inView(a, g)) ringShots(g, c.x, c.y, 8, 55, { kind: 'd03_shard', life: 2, offset: g.rand() * Math.PI });
          a.d.cool = 1;
          go(a, 'walk');
        }
        break;
      case 'walk': {
        body();
        // Out of sight it only hurries closer: every wind-up starts in plain view.
        const seen = inView(a, g);
        const sp = seen ? 14 + ph * 6 : STALK_SPEED;
        if (to.dist > 16) g.move(a, to.x * sp * dt, to.y * sp * dt, 'fly', a);
        a.d.cool = Number(a.d.cool) - dt;
        if (!seen) a.d.cool = Math.max(SEEN_WAIT, Number(a.d.cool));
        if (Number(a.d.cool) <= 0) {
          a.d.turn = Number(a.d.turn) + 1;
          if (to.dist < SLAM_R + 2) go(a, 'slam');
          else if (ph === 3 && Number(a.d.turn) % 2 === 0) {
            // Mark where the crystals will fall: on and around the player.
            const px = g.p.x + PLAYER.hitboxW / 2;
            const py = g.p.y + PLAYER.hitboxH / 2;
            for (let i = 0; i < RAIN_N; i++) {
              const ang = g.rand() * Math.PI * 2;
              const r = i === 0 ? 0 : 18 + g.rand() * 22;
              a.d[`rx${i}`] = px + Math.cos(ang) * r;
              a.d[`ry${i}`] = py + Math.sin(ang) * r;
            }
            go(a, 'rain');
          } else go(a, 'shards');
        }
        break;
      }
      case 'slam':
        // Raises both arms (flashing), then a shockwave around its feet.
        body();
        a.d.tele = true;
        if (a.t > 0.7) {
          g.shake = Math.max(g.shake, 0.35);
          g.sfx.push('slam');
          for (let i = 0; i < 14; i++) g.pop(c.x, c.y + 6, 'puff', '#c9bca1');
          if (aimHero(a, g).dist < SLAM_R) g.hurt(2, c.x, c.y);
          go(a, 'rest');
        }
        break;
      case 'shards':
        body();
        a.d.tele = true;
        if (a.t > 0.6) {
          const base = Math.atan2(to.y, to.x);
          const fan = ph === 1 ? [-0.3, 0, 0.3] : [-0.6, -0.3, 0, 0.3, 0.6];
          for (const off of fan) g.shoot({ x: c.x, y: c.y, vx: Math.cos(base + off) * 70, vy: Math.sin(base + off) * 70, dmg: 1, kind: 'd03_shard', life: 2.2, reflect: true });
          g.sfx.push('enemy_shot');
          go(a, 'rest');
        }
        break;
      case 'rain':
        body();
        a.d.tele = true;
        if (a.t > 0.9) {
          const px = g.p.x + PLAYER.hitboxW / 2;
          const py = g.p.y + PLAYER.hitboxH / 2;
          for (let i = 0; i < RAIN_N; i++) {
            const x = Number(a.d[`rx${i}`]);
            const y = Number(a.d[`ry${i}`]);
            for (let n = 0; n < 5; n++) g.pop(x, y, 'spark', '#e9d5ff');
            if (Math.hypot(px - x, py - y) < RAIN_R) g.hurt(1, x, y);
          }
          g.sfx.push('burst');
          go(a, 'rest');
        }
        break;
      case 'rest':
        body();
        if (a.t > 1 - ph * 0.15) {
          a.d.cool = 1.7 - ph * 0.3;
          go(a, 'walk');
        }
        break;
      default:
        go(a, 'walk');
    }
    a.frame = plates(a) + (a.d.tele ? 5 : 0);
  },
  hit(a, g) {
    // It stands frozen while the hero is outside the room: no free hits
    // through the doorway, armour or not.
    if (away(a, g) || plates(a) > 0 || a.state === 'rebuild' || a.state === 'sleep') {
      g.sfx.push('clang');
      g.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
      return true;
    }
    return false;
  },
  spell(a, g, spell) {
    if (spell !== 'telekinesis' || plates(a) <= 0 || a.state === 'sleep' || away(a, g)) return;
    a.d.plates = plates(a) - 1;
    shed(a, g);
    g.pop(a.x + a.w / 2, a.y - 6, 'text', '#ffe066', plates(a) === 0 ? 'EXPOSED' : 'CRACKED');
    a.frame = plates(a);
    if (plates(a) === 0) {
      // Any attack it was winding up is lost with the armour.
      a.d.tele = false;
      a.d.corePh = phaseOf(a);
      g.shake = Math.max(g.shake, 0.25);
      go(a, 'core');
    }
  },
  draw(a, g, d) {
    if (a.dead) return;
    const c = centre(a);
    if (a.state === 'slam') {
      // The whole danger zone (a disc of SLAM_R around its centre) shows at
      // once and brightens through the wind-up, so its edge can be trusted.
      const alpha = 0.18 + 0.3 * Math.min(1, a.t / 0.7);
      for (let dy = -SLAM_R; dy < SLAM_R; dy += 4) {
        const half = Math.sqrt(SLAM_R * SLAM_R - (dy + 2) * (dy + 2));
        d.rect(c.x - half, c.y + dy, half * 2, 4, '#ff5d8f', alpha);
      }
    }
    if (a.state === 'rain') {
      for (let i = 0; i < RAIN_N; i++) {
        const x = Number(a.d[`rx${i}`]);
        const y = Number(a.d[`ry${i}`]);
        d.rect(x - RAIN_R, y - RAIN_R, RAIN_R * 2, RAIN_R * 2, '#e9d5ff', Math.floor(g.time * 10) % 2 ? 0.65 : 0.35);
      }
    }
    const tele = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    d.sprite(a.sprite, a.frame, c.x - SIZE / 2, c.y - SIZE / 2 - 2, { flash: a.flash > 0 || tele });
  },
});
