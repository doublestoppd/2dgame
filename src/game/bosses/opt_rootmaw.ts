// Rootmaw - optional boss of the Rootmaw Burrow (cave_02). Early, no spell
// needed. It is rooted in place:
//   - it shivers (0.6 s) and SPITS spores: a ring of six, then an aimed
//     spread of three, turn about;
//   - every third attack a ROOT bursts from the floor under the hero: a
//     growing marker shows where for 0.8 s. Keep moving;
//   - stand beside it too long and it SNAPS (0.5 s wind-up, a ring shows
//     the reach): strike a few times, then step back.
// Flame makes it recoil (stunned for a moment) but is never required.

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { aimHero, dropEcho, echoAt, mark } from '../echo';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_rootmaw';
const SPRITE = `boss:${ID}`;
const ROOT_R = 13;
const BITE_R = 26;

const PAL = { k: '#1f1a24', g: '#4f8a3c', G: '#8fc46a', d: '#2f5a2a', r: '#a83a4a', t: '#f1e8c0', b: '#6b4a2e', e: '#f1e36a' };
const SHUT = [
  '......gG....Gg......',
  '.....gGGg..gGGg.....',
  '....kkgGgkkgGgkk....',
  '...kggkkggggkkggk...',
  '..kgGGggggggggGGgk..',
  '..kgGggeeggeegggdk..',
  '.kggggekkggkkegggdk.',
  '.kggggggggggggggddk.',
  '.kggkkkkkkkkkkkkgdk.',
  '.kgktrtrtrtrtrtkgdk.',
  '.kgkrrrrrrrrrrrkgdk.',
  '.kgktrtrtrtrtrtkgdk.',
  '.kggkkkkkkkkkkkkddk.',
  '..kggggggggggggddk..',
  '..kkdgggggggggddkk..',
  '.kbbkkddddddddkkbbk.',
  'kbbk..kkkkkkkk..kbbk',
  'kkk..............kkk',
];
// Open maw: the teeth rows part.
const OPEN = SHUT.map((row, i) => (i === 9 || i === 11 ? row.replace(/r/g, 't') : i === 10 ? row.replace(/r/g, 'k') : row));
defineSprite(SPRITE, PAL, SHUT, OPEN);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;

registerBoss(ID, {
  name: 'Rootmaw',
  w: 18,
  h: 16,
  hp: 14,
  init(a) {
    a.d.n = 0;
  },
  update(a, g) {
    a.d.tele = false;
    if (a.stun > 0) return;
    const to = aim(a, g);
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'idle');
        break;
      case 'idle':
        a.frame = 0;
        if (to.dist < BITE_R - 4 && a.t > 0.7) {
          go(a, 'biteWind');
          break;
        }
        if (a.t < (a.hp <= a.maxHp / 2 ? 1.0 : 1.4)) break;
        a.d.n = Number(a.d.n) + 1;
        if (Number(a.d.n) % 3 === 0) {
          const m = mark(a, g);
          a.d.rx = m.x;
          a.d.ry = m.y;
          go(a, 'rootWind');
        } else go(a, 'spitWind');
        break;
      case 'spitWind':
        a.d.tele = true;
        a.frame = 1;
        if (a.t >= 0.6) {
          if (Number(a.d.n) % 2 === 0) ringShots(g, cx(a), cy(a), 6, 50, { kind: 'spore', life: 1.8, offset: g.rand() * Math.PI });
          else for (const off of [-0.4, 0, 0.4]) {
            const ang = Math.atan2(to.y, to.x) + off;
            g.shoot({ x: cx(a), y: cy(a), vx: Math.cos(ang) * 62, vy: Math.sin(ang) * 62, dmg: 1, kind: 'spore', life: 1.8 });
          }
          g.sfx.push('burst');
          go(a, 'idle');
        }
        break;
      case 'biteWind':
        a.d.tele = true;
        a.frame = 1;
        if (a.t >= 0.5) {
          g.sfx.push('slam');
          for (let i = 0; i < 8; i++) g.pop(cx(a), cy(a), 'puff', '#8fc46a');
          if (aimHero(a, g).dist < BITE_R) g.hurt(1, cx(a), cy(a));
          // An echo within its reach is gone in one bite.
          const e = echoAt(g);
          if (e && Math.hypot(e.x - cx(a), e.y - cy(a)) < BITE_R) dropEcho(g, 'spent');
          go(a, 'idle');
        }
        break;
      case 'rootWind':
        a.d.tele = true;
        if (a.t >= 0.8) {
          const x = Number(a.d.rx);
          const y = Number(a.d.ry);
          g.sfx.push('emerge');
          g.shake = Math.max(g.shake, 0.2);
          for (let i = 0; i < 10; i++) g.pop(x, y, 'puff', '#6b4a2e');
          if (Math.hypot(g.p.x + 5 - x, g.p.y + 4 - y) < ROOT_R) g.hurt(1, x, y);
          go(a, 'idle');
        }
        break;
      default:
        go(a, 'idle');
    }
    if (a.state !== 'sleep') touch(g, a.x + 1, a.y + 1, a.w - 2, a.h - 2, 1);
  },
  hit(a) {
    return a.state === 'sleep';
  },
  spell(a, g, spell) {
    if (spell !== 'flame' || a.state === 'sleep') return;
    a.stun = Math.max(a.stun, 1.2);
    go(a, 'idle');
    g.pop(cx(a), a.y - 6, 'text', '#f1a64e', 'SCORCHED');
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'biteWind') {
      const k = Math.min(1, a.t / 0.5);
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        d.rect(cx(a) + Math.cos(ang) * BITE_R * k - 1, cy(a) + Math.sin(ang) * BITE_R * k - 1, 2, 2, '#e4572e', 0.5 + 0.5 * k);
      }
    }
    if (a.state === 'rootWind') {
      const k = Math.min(1, a.t / 0.8);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        d.rect(Number(a.d.rx) + Math.cos(ang) * ROOT_R * k - 1, Number(a.d.ry) + Math.sin(ang) * ROOT_R * k - 1, 2, 2, '#e4572e', 0.5 + 0.5 * k);
      }
    }
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    const wob = a.stun > 0 ? Math.round(Math.sin(g.time * 24)) : 0;
    d.sprite(SPRITE, a.frame, cx(a) - 10 + wob, a.y + a.h - 18, { flash: a.flash > 0 || blink });
    if (a.stun > 0) for (let i = 0; i < 3; i++) {
      // Stars circle its head while it is helpless.
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(cx(a) + Math.cos(ang) * 8 - 1, a.y + a.h - 22 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
  },
});
