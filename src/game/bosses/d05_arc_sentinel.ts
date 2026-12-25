// D05 miniboss: the Arc Sentinel, a warden machine of the Buried Citadel.
// Its charged shell turns every attack aside. It drifts after the intruder,
// charges up (flashing, 0.7 s) and looses volleys; after a few volleys it
// must VENT its heat and hangs open and helpless for a moment: strike then.
// (A bolt of Lightning overloads it and forces a vent at once.)

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { defineSprite } from '../sprites';

const HALF = [
  '......kkkk',
  '....kkssss',
  '...kssssss',
  '..kssddsss',
  '.kssdkkdss',
  '.ksdkcckds',
  'kssdkccckk',
  'kssdkkkkcc',
  'ksssddkccy',
  'ksssskccyy',
  'ksssskccyy',
  'ksssddkccy',
  'kssdkkkkcc',
  'kssdkccckk',
  '.ksdkcckds',
  '.kssdkkdss',
  '..kssddsss',
  '...kssssss',
  '....kkssss',
  '......kkkk',
];
const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r].reverse().join(''));
const swap = (rows: string[], map: Record<string, string>): string[] => rows.map((r) => [...r].map((c) => map[c] ?? c).join(''));
const closed = mirror(HALF);
defineSprite(
  'boss:d05_arc_sentinel',
  { k: '#2a2433', s: '#c9a86a', d: '#7a5f3c', c: '#65d6e0', y: '#fff59d', r: '#e0668a', h: '#5a4a3a' },
  closed,
  swap(closed, { c: 'y', y: 'c' }),
  // Venting: shell dull, core glowing raw.
  swap(closed, { s: 'd', d: 'h', c: 'r', y: 'r' }),
  swap(closed, { s: 'd', d: 'h', c: 'r', y: 'y' }),
);

registerBoss('d05_arc_sentinel', {
  name: 'Arc Sentinel',
  w: 20,
  h: 20,
  hp: 24,
  init(a) {
    a.d.n = 0;
    a.d.volley = 0;
  },
  update(a, g, dt) {
    const fierce = a.hp <= a.maxHp / 2;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    a.d.tele = a.state === 'charge';
    switch (a.state) {
      case 'sleep':
        if (a.t > 1) go(a, 'drift');
        break;
      case 'drift': {
        const to = aim(a, g);
        const sp = fierce ? 32 : 24;
        if (to.dist > 14) g.move(a, to.x * sp * dt, to.y * sp * dt, 'fly', a);
        touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
        if (a.t > (fierce ? 1.2 : 1.7)) {
          g.sfx.push('charge');
          go(a, 'charge');
        }
        break;
      }
      case 'charge':
        touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
        if (a.t > 0.7) {
          const volley = Number(a.d.volley);
          if (volley % 2 === 0) {
            const to = aim(a, g);
            const base = Math.atan2(to.y, to.x);
            for (const off of [-0.32, 0, 0.32]) g.shoot({ x: cx, y: cy, vx: Math.cos(base + off) * 78, vy: Math.sin(base + off) * 78, dmg: 1, kind: 'bolt', life: 2, reflect: true });
          } else ringShots(g, cx, cy, fierce ? 10 : 8, 58, { dmg: 1, kind: 'bolt', life: 1.8, offset: volley * 0.4 });
          g.sfx.push('enemy_shot');
          a.d.volley = volley + 1;
          a.d.n = Number(a.d.n) + 1;
          if (Number(a.d.n) >= (fierce ? 3 : 2)) {
            a.d.n = 0;
            g.pop(cx, a.y - 4, 'text', '#fff59d', 'VENTING');
            go(a, 'vent');
          } else go(a, 'drift');
        }
        break;
      case 'vent':
        if (a.t > (fierce ? 2.6 : 3.2)) go(a, 'drift');
        break;
      default:
        go(a, 'drift');
    }
    const blink = Math.floor(g.time * 6) % 2;
    a.frame = a.state === 'vent' ? 2 + blink : blink;
  },
  hit(a, g) {
    if (a.state === 'vent') return false;
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#65d6e0');
    return true;
  },
  spell(a, g, spell) {
    if (spell !== 'lightning' || a.state === 'vent' || a.state === 'sleep') return;
    a.d.n = 0;
    g.pop(a.x + a.w / 2, a.y - 4, 'text', '#fff59d', 'OVERLOAD');
    go(a, 'vent');
  },
});
