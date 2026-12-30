// Cinderlord - optional boss of the Cinder Throne (cave_12). Late game, the
// hardest optional fight; still needs no particular spell.
//   - it strides after the hero;
//   - FAN: raises its arm (0.6 s) and throws five fireballs in a fan;
//   - CALL: stamps (0.8 s) and an ember crawler climbs out of the floor
//     (never more than two at once);
//   - ERUPT (when two crawlers already live): three marked spots near the
//     hero burst after 0.8 s.
// Fire cannot hurt it. Frost freezes it solid for two seconds, and frozen
// foes take half again as much damage (optional).

import { aim, go, registerBoss, touch } from '../bossapi';
import { mark } from '../echo';
import type { Game } from '../game';
import { inCircle } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_cinderlord';
const SPRITE = `boss:${ID}`;
const BURST_R = 12;

const PAL = { k: '#1f1a24', o: '#302c35', O: '#4a4452', f: '#e4572e', F: '#f1a64e', y: '#ffe08a', c: '#c4693e' };
const TOP = [
  '....kk...kyk...kk.......',
  '...kFfk.kyFyk.kfFk......',
  '...kfFfkkFfFkkfFfk......',
  '....kkfFFfffFFfkk.......',
  '....kOOkkkkkkkOOk.......',
  '...kOOoooooooooOOk......',
  '...kOoyykoookyyoOk......',
  '...kOoFFkoookFFoOk......',
  '...kOoooookoooooOk......',
  '....kooffffffoook.......',
  '..kkkkoofFFfookkkkk.....',
  '.kOOokkoooooookkoOOk....',
  'kOOookOocccccoOkooOOk...',
  'kOookkOoocfcoooOkkoOk...',
  'kOok.kOooocooooOk.kOk...',
  '.kk..kOooooooooOk..kk...',
  '.....kOOoookoooOk.......',
];
const FEET_A = ['....kOOook.kOOook.......', '....kkkkkk.kkkkkk.......'];
const FEET_B = ['...kOOook...kOOook......', '...kkkkkk...kkkkkk......'];
defineSprite(SPRITE, PAL, [...TOP, ...FEET_A], [...TOP, ...FEET_B]);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;
const crawlers = (a: Actor, g: Game): number => g.actors.filter((o) => o.type === 'enemy' && !o.dead && !o.remove && o.room === a.room).length;

registerBoss(ID, {
  name: 'Cinderlord',
  w: 18,
  h: 18,
  hp: 40,
  init(a) {
    a.d.n = 0;
  },
  update(a, g, dt) {
    a.d.tele = false;
    if (a.frozen > 0 || a.stun > 0) return;
    const to = aim(a, g);
    const fast = a.hp <= a.maxHp / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'walk');
        break;
      case 'walk':
        g.move(a, to.x * (fast ? 32 : 22) * dt, to.y * (fast ? 32 : 22) * dt, 'ground', a);
        a.frame = Math.floor(g.time * 4) % 2;
        if (a.t > (fast ? 1.2 : 1.7)) {
          a.d.n = Number(a.d.n) + 1;
          if (Number(a.d.n) % 3 !== 0) go(a, 'fanWind');
          else if (crawlers(a, g) < 2) go(a, 'callWind');
          else {
            const m = mark(a, g);
            for (let i = 0; i < 3; i++) {
              a.d[`ex${i}`] = m.x + (i - 1) * 22 * -to.y + (g.rand() - 0.5) * 8;
              a.d[`ey${i}`] = m.y + (i - 1) * 22 * to.x + (g.rand() - 0.5) * 8;
            }
            go(a, 'eruptWind');
          }
        }
        break;
      case 'fanWind':
        a.d.tele = true;
        if (a.t >= 0.6) {
          const base = Math.atan2(to.y, to.x);
          for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) {
            g.shoot({ x: cx(a), y: cy(a) - 4, vx: Math.cos(base + off) * 78, vy: Math.sin(base + off) * 78, dmg: 2, kind: 'fire', life: 2 });
          }
          g.sfx.push('enemy_shot');
          go(a, 'rest');
        }
        break;
      case 'callWind':
        a.d.tele = true;
        if (a.t >= 0.8) {
          // To one side of him, or wherever around him there is room (never inside a wall).
          const side = g.rand() < 0.5 ? -22 : 22;
          const spots = [[side, 4], [-side, 4], [0, 22], [0, -22], [0, 4]].map(([dx, dy]) => ({ x: cx(a) - 6 + dx!, y: cy(a) + dy! }));
          const at = spots.find((s) => !g.blocked(s.x, s.y, 12, 12, 'ground', a)) ?? spots[4]!;
          const m = g.spawn('enemy', at.x, at.y, { kind: 'ember_crawler' });
          m.stun = 0.8;
          for (let i = 0; i < 8; i++) g.pop(m.x + 6, m.y + 6, 'flame', '#f1a64e');
          g.sfx.push('emerge');
          go(a, 'rest');
        }
        break;
      case 'eruptWind':
        a.d.tele = true;
        if (a.t >= 0.8) {
          for (let i = 0; i < 3; i++) {
            const x = Number(a.d[`ex${i}`]);
            const y = Number(a.d[`ey${i}`]);
            for (let n = 0; n < 8; n++) g.pop(x, y, 'flame', n % 2 ? '#f1a64e' : '#e4572e');
            g.harm(2, { x, y }, inCircle(x, y, BURST_R));
          }
          g.shake = Math.max(g.shake, 0.3);
          g.sfx.push('burst');
          go(a, 'rest');
        }
        break;
      default:
        // rest
        if (a.t > (fast ? 0.6 : 1)) go(a, 'walk');
    }
    // (Half a heart: he walks into a hero once a second. His fire costs a whole one.)
    if (a.state !== 'sleep') touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
  },
  hit(a, g, hit) {
    if (a.state === 'sleep') return true;
    if (hit.spell !== 'flame') return false;
    g.sfx.push('clang');
    g.pop(cx(a), a.y, 'spark', '#f1a64e');
    return true;
  },
  spell(a, g, spell) {
    if (spell !== 'frost' || a.state === 'sleep' || a.frozen > 0) return;
    a.frozen = 2;
    g.sfx.push('freeze');
    go(a, 'rest');
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'eruptWind') {
      const k = Math.min(1, a.t / 0.8);
      for (let n = 0; n < 3; n++) {
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2;
          d.rect(Number(a.d[`ex${n}`]) + Math.cos(ang) * BURST_R * k - 1, Number(a.d[`ey${n}`]) + Math.sin(ang) * BURST_R * k - 1, 2, 2, '#e4572e', 0.5 + 0.5 * k);
        }
      }
    }
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    d.sprite(SPRITE, a.frame, cx(a) - 10, a.y + a.h - 19, { flash: a.flash > 0 || blink });
    if (a.frozen > 0) d.rect(a.x - 1, a.y - 3, a.w + 2, a.h + 4, '#abdcd8', 0.45);
  },
});
