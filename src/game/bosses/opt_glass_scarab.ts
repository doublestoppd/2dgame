// Glass Scarab - optional boss of the Glass Warren (cave_09). Late game.
//   - its mirrored shell throws WAND BOLTS straight back: fight it up
//     close with strikes (or spells);
//   - it scuttles in short bursts, then plants its legs (0.5 s) and fires
//     beams along the four straight lines, then the four diagonals;
//   - below half health both volleys come at once.
// Lightning cracks the shell: it lies stunned for two seconds (optional).

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_glass_scarab';
const SPRITE = `boss:${ID}`;

const PAL = { k: '#1f1a24', g: '#9fe0d8', G: '#e8fffa', d: '#3a7a8a', e: '#ffe066', l: '#52789a' };
const BODY = [
  '....kk..........kk......',
  '...kllk..kkkk..kllk.....',
  '....klkkkGGggkkklk......',
  '...kkkgGGggggggdkkk.....',
  '..kgGGggggkkggggggdk....',
  '.kgGggggggkkgggggggdk...',
  '.kgGgegggggggggeggddk...',
  '.kggggggggkkgggggggdk...',
  '.kgggggggkddkggggggdk...',
  '..kggggggkddkgggggdk....',
  '..kkdgggggkkgggggdkk....',
];
const LEGS_A = ['.klkkkddddddddddkkklk...', 'klk..kkkkkkkkkkkk..klk..', 'kk..klk......klk....kk..'];
const LEGS_B = ['.klkkkddddddddddkkklk...', '.klk.kkkkkkkkkkkk.klk...', '..kk.klk......klk.kk....'];
defineSprite(SPRITE, PAL, [...BODY, ...LEGS_A], [...BODY, ...LEGS_B]);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;

registerBoss(ID, {
  name: 'Glass Scarab',
  w: 20,
  h: 13,
  hp: 32,
  init(a) {
    a.d.n = 0;
  },
  update(a, g, dt) {
    a.d.tele = false;
    if (a.stun > 0) return;
    const to = aim(a, g);
    const fast = a.hp <= a.maxHp / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'pause');
        break;
      case 'pause':
        if (a.t > 0.35) {
          a.d.n = Number(a.d.n) + 1;
          if (Number(a.d.n) % 4 === 0) go(a, 'wind');
          else {
            // Scuttle roughly toward the hero, never in a straight line.
            const ang = Math.atan2(to.y, to.x) + (g.rand() - 0.5) * 1.8;
            a.d.vx = Math.cos(ang);
            a.d.vy = Math.sin(ang);
            go(a, 'scuttle');
          }
        }
        break;
      case 'scuttle': {
        const r = g.move(a, Number(a.d.vx) * 70 * dt, Number(a.d.vy) * 70 * dt, 'ground', a);
        a.frame = Math.floor(g.time * 12) % 2;
        if (a.t > 0.45 || r.hitX || r.hitY) go(a, 'pause');
        break;
      }
      case 'wind':
        a.d.tele = true;
        if (a.t >= 0.5) {
          ringShots(g, cx(a), cy(a), 4, 85, { dmg: 2, kind: 'orb', life: 1.6 });
          if (fast) ringShots(g, cx(a), cy(a), 4, 85, { dmg: 2, kind: 'orb', life: 1.6, offset: Math.PI / 4 });
          g.sfx.push('enemy_shot');
          go(a, 'wind2');
        }
        break;
      case 'wind2':
        a.d.tele = a.t > 0.2;
        if (a.t >= 0.7) {
          ringShots(g, cx(a), cy(a), 4, 85, { dmg: 2, kind: 'orb', life: 1.6, offset: Math.PI / 4 });
          g.sfx.push('enemy_shot');
          go(a, 'pause');
        }
        break;
      default:
        go(a, 'pause');
    }
    if (a.state !== 'sleep') touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 2);
  },
  hit(a, g, hit) {
    if (a.state === 'sleep') return true;
    if (hit.kind !== 'ranged' || a.stun > 0) return false;
    // Mirror shell: the bolt comes straight back.
    const to = aim(a, g);
    g.shoot({ x: cx(a), y: cy(a), vx: to.x * 110, vy: to.y * 110, dmg: 1, kind: 'bolt', life: 1.2 });
    g.sfx.push('clang');
    g.pop(cx(a), a.y, 'spark', '#9fe0d8');
    return true;
  },
  spell(a, g, spell) {
    if (spell !== 'lightning' || a.state === 'sleep') return;
    a.stun = Math.max(a.stun, 2);
    go(a, 'pause');
    g.pop(cx(a), a.y - 6, 'text', '#ffe066', 'CRACKED');
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'wind' || a.state === 'wind2') {
      const off = a.state === 'wind2' ? Math.PI / 4 : 0;
      for (let n = 0; n < 4; n++) {
        const ang = off + (n * Math.PI) / 2;
        for (let i = 1; i <= 5; i++) d.rect(cx(a) + Math.cos(ang) * i * 12 - 1, cy(a) + Math.sin(ang) * i * 12 - 1, 2, 2, '#ffe066', 0.25 + 0.1 * i);
      }
    }
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    const wob = a.stun > 0 ? Math.round(Math.sin(g.time * 24)) : 0;
    d.sprite(SPRITE, a.frame, cx(a) - 11 + wob, a.y + a.h - 14, { flash: a.flash > 0 || blink });
    if (a.stun > 0) for (let i = 0; i < 3; i++) {
      // Stars circle its head while it is helpless.
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(cx(a) + Math.cos(ang) * 8 - 1, a.y + a.h - 18 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
  },
});
