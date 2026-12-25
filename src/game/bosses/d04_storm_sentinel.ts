// Storm Sentinel - miniboss of the Whispering Tower (D04). An Aetherian
// weather automaton wrapped in a spinning wind shield. Beaten with the plain
// wand (Gale is the prize in the vault behind it):
//   guard   drifts at the hero; the wind shield turns every blow aside
//   aim     0.6 s: stops, flashes and shows the line of its rush
//   rush    hurtles along that line until it rams a wall
//   dazed   the shield is DOWN and its vane is bent - strike now
//   charge  0.6 s glow, then a fan of storm orbs. Bat one back with the
//           wand (melee) and the shield bursts early.
// Below half health it rushes twice in a row and throws wider fans.

import { TILE } from '../../core/config';
import { aim, go, registerBoss, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const SPRITE = 'boss:d04_storm_sentinel';
const W = 20;
const H = 21;

const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r].reverse().join(''));

const HALF = [
  '.........k',
  '........kl',
  '.......kll',
  '........kl',
  '.....kkkkk',
  '...kkggggg',
  '..kgggglll',
  '.kggggyyyy',
  '.kggggyyyy',
  '.kgggggggg',
  'kkkkkkkkkk',
  'kwwkgggggg',
  'kwkgggdddd',
  '.kkgggdlld',
  'kwkgggdlld',
  'kwwkggdddd',
  '.kkkgggggg',
  '..kggggggg',
  '..kgggkkkk',
  '..kggk....',
  '..kkkk....',
];

defineSprite(
  SPRITE,
  { k: '#1f1a24', g: '#7a8fa0', l: '#cfe8f0', y: '#ffe066', d: '#3d5a6b', w: '#e0eef0', r: '#c4493e' },
  // 0 / 1: shield spinning
  mirror(HALF),
  mirror(HALF.map((r, i) => (i % 2 === 0 ? r.replace(/w/g, 'l') : r.replace(/w/g, '.')))),
  // 2: dazed - shield gone, visor dark
  mirror(HALF.map((r) => r.replace(/w/g, '.').replace(/y/g, 'r'))),
);

const open = (a: Actor): boolean => a.state === 'dazed';

/**
 * Keep the automaton inside the walls of its round: an unlocked doorway is
 * open floor, and a rush down it would carry the fight into the next room
 * (where it is no longer updated). Returns true when it had to be stopped.
 */
function hold(a: Actor, g: Game): boolean {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return false;
  const x = Math.max(r.x + TILE, Math.min(r.x + r.w - TILE - a.w, a.x));
  const y = Math.max(r.y + TILE, Math.min(r.y + r.h - TILE - a.h, a.y));
  const moved = x !== a.x || y !== a.y;
  a.x = x;
  a.y = y;
  return moved;
}

function lock(a: Actor, g: Game): void {
  const to = aim(a, g);
  a.d.lx = to.x;
  a.d.ly = to.y;
}

registerBoss('d04_storm_sentinel', {
  name: 'Storm Sentinel',
  w: 16,
  h: 16,
  hp: 20,
  update(a, g, dt) {
    const to = aim(a, g);
    const rage = a.hp <= a.maxHp / 2;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.9) go(a, 'guard');
        break;
      case 'guard':
        g.move(a, to.x * 22 * dt, to.y * 22 * dt, 'ground', a);
        hold(a, g);
        touch(g, a.x, a.y, a.w, a.h, 1);
        if (a.t > (rage ? 1.1 : 1.6)) {
          a.d.n = Number(a.d.n ?? 0) + 1;
          if (Number(a.d.n) % 3 === 0) go(a, 'charge');
          else {
            a.d.left = rage ? 2 : 1;
            lock(a, g);
            go(a, 'aim');
          }
          g.sfx.push('emerge');
        }
        break;
      case 'aim':
        // The line was fixed when the wind-up began.
        if (a.t > (Number(a.d.left) === 1 && rage ? 0.45 : 0.6)) {
          go(a, 'rush');
          g.sfx.push('dodge');
        }
        break;
      case 'rush': {
        const r = g.move(a, Number(a.d.lx) * 190 * dt, Number(a.d.ly) * 190 * dt, 'ground', a);
        // A doorway counts as wall: the rush ends there and it is dazed as usual.
        if (hold(a, g)) r.hitX = true;
        touch(g, a.x, a.y, a.w, a.h, 1);
        if (r.hitX || r.hitY || a.t > 1.2) {
          g.shake = Math.max(g.shake, 0.2);
          g.sfx.push('slam');
          a.d.left = Number(a.d.left) - 1;
          if (Number(a.d.left) > 0) {
            lock(a, g);
            go(a, 'aim');
          } else go(a, 'dazed');
        }
        break;
      }
      case 'dazed':
        if (a.t > (a.d.short ? 1.2 : rage ? 1.4 : 1.7)) {
          a.d.short = false;
          go(a, 'guard');
        }
        break;
      case 'charge':
        touch(g, a.x, a.y, a.w, a.h, 1);
        if (a.t > 0.6) {
          const n = rage ? 5 : 3;
          const base = Math.atan2(to.y, to.x);
          for (let i = 0; i < n; i++) {
            const ang = base + (i - (n - 1) / 2) * 0.38;
            g.shoot({ x: cx, y: cy, vx: Math.cos(ang) * 72, vy: Math.sin(ang) * 72, dmg: 1, kind: 'orb', reflect: true, life: 2.4 });
          }
          g.sfx.push('burst');
          go(a, 'guard');
        }
        break;
      default:
        go(a, 'guard');
    }
    a.frame = open(a) ? 2 : Math.floor(g.time * 8) % 2;
  },
  hit(a, g, hit) {
    if (open(a)) return false;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    // One of its own orbs, batted back, bursts the shield.
    if (a.state !== 'sleep' && hit.kind === 'ranged' && g.shots.some((s) => s.team === 'player' && s.kind === 'orb' && Math.abs(s.x - cx) < a.w / 2 + 6 && Math.abs(s.y - cy) < a.h / 2 + 6)) {
      a.d.short = true;
      go(a, 'dazed');
      g.shake = Math.max(g.shake, 0.2);
      g.pop(cx, a.y - 6, 'text', '#ffe066', 'SHIELD DOWN');
      return true;
    }
    if (hit.dmg > 0 || hit.kind !== 'spell') {
      g.sfx.push('clang');
      g.pop(cx, a.y, 'spark', '#e0eef0');
    }
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    if (a.state === 'aim') {
      for (let i = 1; i <= 7; i++) {
        if ((i + Math.floor(g.time * 10)) % 2 === 0) d.rect(cx + Number(a.d.lx) * i * 13 - 2, cy + Number(a.d.ly) * i * 13 - 2, 4, 4, '#e0eef0', 0.85);
      }
    }
    if (a.state === 'charge' && Math.floor(g.time * 12) % 2 === 0) d.rect(a.x - 3, a.y - 3, a.w + 6, a.h + 6, '#ffe066', 0.35);
    if (!open(a) && a.state !== 'sleep') {
      // The wind shield: four motes circling the body.
      for (let i = 0; i < 4; i++) {
        const ang = g.time * 6 + (i * Math.PI) / 2;
        d.rect(cx + Math.cos(ang) * 13 - 1, cy + Math.sin(ang) * 11 - 1, 2, 2, '#e0eef0', 0.8);
      }
    }
    const blink = ((a.state === 'aim' || a.state === 'charge') && Math.floor(g.time * 12) % 2 === 0) || a.flash > 0;
    d.sprite(SPRITE, a.frame, Math.round(cx - W / 2), Math.round(a.y + a.h - H), { flash: blink });
    if (open(a) && Math.floor(g.time * 4) % 2 === 0) d.text('!', cx - 2, a.y - 12, '#ffe066');
  },
});
