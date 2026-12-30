// D05 boss: the Living Engine. A creature of the other world has grown into
// the citadel's great engine and feeds on its current. The housing turns
// every blow aside and simply drinks Lightning thrown at it. The only way in
// is to OVERLOAD it: wake enough of the four power conduits of the Engine
// Core (map flags t.d05_core1..4, each live for a few seconds) at the same
// time. The housing then bursts open and the organism is exposed.
//
// Phases (by health thirds): 2, then 3, then all 4 conduits are needed.
// One exposure can take at most one third of its health; it then slams shut
// with a telegraphed shock around the housing.
// Attacks, all with a wind-up of 0.6 s or more:
//   aim   - a fan of bolts at the player
//   surge - the floor under the player's feet is marked, then erupts
//   ring  - (last phase) a ring of bolts, and static mites crawl out

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { mark } from '../echo';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

export const D05_CORE_FLAGS = ['t.d05_core1', 't.d05_core2', 't.d05_core3', 't.d05_core4'] as const;

const HALF = [
  '....kkkkkkkkkk',
  '...kmmmmmmmmmm',
  '..kmmllllllmmm',
  '.kmmlkkkkkklmm',
  '.kmlkddddddkkk',
  'kmmlkdmmmmmmmm',
  'kmmlkdmkkkkkkk',
  'kmmlkdmkgggggg',
  'kmmlkdmkgkgkgk',
  'kmmlkdmkgggggg',
  'kmmlkdmkgkgkgk',
  'kmmlkdmkgggggg',
  'kmmlkdmkkkkkkk',
  'kmmlkdmmmmmmmm',
  'kcclkddddddddd',
  'kcclkkkkkkkkkk',
  'kmmllllllllmmm',
  'kmmmmmmmmmmmmm',
  'kmkkmmkkmmkkmm',
  'kmkkmmkkmmkkmm',
  'kmmmmmmmmmmmmm',
  '.kmmmmmmmmmmmm',
  '..kkmmkkkkmmkk',
  '...kkk....kkkk',
];
const OPEN: Record<number, string> = {
  6: 'kmmlkdm.......',
  7: 'kmmlkd..vvvvvv',
  8: 'kmmlkd.vvvvvee',
  9: 'kmmlkd.vvvveew',
  10: 'kmmlkd.vvvvvee',
  11: 'kmmlkd..vvvvvv',
  12: 'kmmlkdm..v..v.',
};
const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r].reverse().join(''));
const swap = (rows: string[], map: Record<string, string>): string[] => rows.map((r) => [...r].map((c) => map[c] ?? c).join(''));
const closed = mirror(HALF);
const open = mirror(HALF.map((r, i) => OPEN[i] ?? r));
defineSprite(
  'boss:d05_living_engine',
  { k: '#241f2b', m: '#b08d57', l: '#e0c48a', d: '#5e4a33', g: '#8a7a66', c: '#65d6e0', y: '#fff59d', v: '#8b5fb0', u: '#b98ad6', e: '#f4f0ff', w: '#2a1d38' },
  closed,
  swap(closed, { c: 'y' }),
  open,
  swap(open, { v: 'u', c: 'y' }),
);

const litCount = (g: Game): number => D05_CORE_FLAGS.filter((f) => g.flag(f)).length;
const needFor = (a: Actor): number => Number(a.d.phase) + 1;
const relays = (a: Actor, g: Game): number => g.actors.filter((o) => o.type === 'enemy' && !o.dead && !o.remove && o.room === a.room).length;
const clearCore = (g: Game): void => {
  for (const f of D05_CORE_FLAGS) g.setFlag(f, false);
};
/** Health the engine cannot drop below during the current phase. */
const floorHp = (a: Actor): number => (Number(a.d.phase) >= 3 ? 0 : (a.maxHp * (3 - Number(a.d.phase))) / 3);

registerBoss('d05_living_engine', {
  name: 'Living Engine',
  w: 28,
  h: 24,
  hp: 48,
  init(a) {
    // Sits between two tiles, a fixed part of the room.
    a.x += 8;
    a.homeX = a.x;
    a.solid = true;
    a.d.phase = 1;
    a.d.cycle = 0;
    a.d.sx = 0;
    a.d.sy = 0;
  },
  update(a, g) {
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    let phase = Number(a.d.phase);
    // Health thresholds move the fight on, whatever state it is in.
    while (phase < 3 && a.hp <= floorHp(a) + 0.001) {
      phase += 1;
      a.d.phase = phase;
      g.shake = Math.max(g.shake, 0.4);
      // The coil count matters more than the "GUARD" the same blow may have raised, and there is room for one of them.
      g.fx = g.fx.filter((f) => f.text !== 'GUARD');
      g.pop(cx, a.y - 6, 'text', '#e0668a', phase === 3 ? '4 COILS' : '3 COILS');
      if (a.state === 'open') go(a, 'purge');
    }
    a.d.tele = a.state === 'aim' || a.state === 'surge' || a.state === 'ring' || a.state === 'purge' || a.state === 'overload';
    switch (a.state) {
      case 'sleep':
        if (a.t > 1.2) {
          clearCore(g);
          go(a, 'idle');
        }
        break;
      case 'idle': {
        if (litCount(g) >= needFor(a)) {
          g.sfx.push('power');
          g.shake = Math.max(g.shake, 0.3);
          g.pop(cx, a.y - 6, 'text', '#fff59d', 'OVERLOAD');
          go(a, 'overload');
          break;
        }
        // (The relay it has sent out draws on the same current: until that one has fallen it charges more slowly.)
        const gap = phase === 1 ? 2.2 : phase === 2 ? 1.8 : relays(a, g) > 0 ? 3 : 1.5;
        if (a.t > gap) {
          const cycle = Number(a.d.cycle);
          a.d.cycle = cycle + 1;
          const menu = phase === 1 ? ['aim'] : phase === 2 ? ['aim', 'surge'] : ['aim', 'surge', 'ring'];
          const next = menu[cycle % menu.length] ?? 'aim';
          if (next === 'surge') {
            const m = mark(a, g);
            a.d.sx = m.x;
            a.d.sy = m.y;
          }
          g.sfx.push('charge');
          go(a, next);
        }
        break;
      }
      case 'aim':
        if (a.t > 0.6) {
          const to = aim(a, g);
          const base = Math.atan2(to.y, to.x);
          const fan = phase === 1 ? [-0.3, 0, 0.3] : [-0.5, -0.25, 0, 0.25, 0.5];
          for (const off of fan) g.shoot({ x: cx, y: cy + 6, vx: Math.cos(base + off) * 76, vy: Math.sin(base + off) * 76, dmg: 1, kind: 'bolt', life: 2.6 });
          g.sfx.push('enemy_shot');
          go(a, 'idle');
        }
        break;
      case 'surge':
        if (a.t > 0.8) {
          const sx = Number(a.d.sx);
          const sy = Number(a.d.sy);
          touch(g, sx - 11, sy - 11, 22, 22, 2);
          for (let i = 0; i < 10; i++) g.pop(sx, sy, 'bolt', '#fff59d');
          g.shake = Math.max(g.shake, 0.2);
          g.sfx.push('slam');
          go(a, 'idle');
        }
        break;
      case 'ring':
        if (a.t > 0.7) {
          ringShots(g, cx, cy + 6, 10, 56, { dmg: 1, kind: 'bolt', life: 2.6, offset: Number(a.d.cycle) * 0.3 });
          // (One at a time: he has bolts to read and coils to wake as well.)
          if (relays(a, g) < 1) {
            const m = g.spawn('enemy', cx - 6, a.y + a.h + 6, { kind: 'd05_sand_mite' });
            m.hp = m.maxHp = 4;
          }
          g.sfx.push('burst');
          go(a, 'idle');
        }
        break;
      case 'overload':
        if (a.t > 0.5) {
          clearCore(g);
          go(a, 'open');
        }
        break;
      case 'open':
        if (a.t > (phase === 3 ? 4.5 : 5)) go(a, 'purge');
        break;
      case 'purge':
        // The housing slams shut and discharges around itself.
        if (a.t > 0.7) {
          touch(g, a.x - 14, a.y - 14, a.w + 28, a.h + 28, 1);
          for (let i = 0; i < 12; i++) g.pop(cx, cy, 'bolt', '#65d6e0');
          g.sfx.push('slam');
          clearCore(g);
          go(a, 'idle');
        }
        break;
      default:
        go(a, 'idle');
    }
    const blink = Math.floor(g.time * 5) % 2;
    a.frame = a.state === 'open' ? 2 + blink : blink;
  },
  hit(a, g, hit) {
    const cx = a.x + a.w / 2;
    if (a.state !== 'open') {
      g.sfx.push('clang');
      g.pop(cx, a.y + 4, 'spark', '#9fd3e6');
      if (hit.spell === 'lightning' && a.inv <= 0) {
        a.inv = 0.25;
        g.pop(cx, a.y - 6, 'text', '#65d6e0', 'ABSORBED');
      }
      return true;
    }
    if (a.inv > 0) return true;
    if (Number(a.d.phase) >= 3) return false;
    // Never more than one third of its health per exposure.
    const dmg = Math.min(hit.dmg, a.hp - floorHp(a));
    if (dmg > 0) g.damage(a, dmg);
    return true;
  },
  draw(a, g, d) {
    const tele = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    if (!a.dead) {
      if (a.state === 'surge') {
        const blink = Math.floor(g.time * 10) % 2 === 0;
        const sx = Number(a.d.sx) - 11;
        const sy = Number(a.d.sy) - 11;
        d.rect(sx, sy, 22, 22, '#fff59d', blink ? 0.55 : 0.25);
        // A hard red edge: pale yellow alone is lost on the sandstone floor.
        const edge = blink ? '#e0668a' : '#7a2f4a';
        d.rect(sx, sy, 22, 1, edge);
        d.rect(sx, sy + 21, 22, 1, edge);
        d.rect(sx, sy + 1, 1, 20, edge);
        d.rect(sx + 21, sy + 1, 1, 20, edge);
      }
      if (a.state === 'purge') {
        const on = Math.floor(g.time * 10) % 2 === 0;
        d.rect(a.x - 14, a.y - 14, a.w + 28, a.h + 28, '#65d6e0', on ? 0.4 : 0.15);
        const edge = on ? '#e8fbff' : '#2f7f8a';
        d.rect(a.x - 14, a.y - 14, a.w + 28, 1, edge);
        d.rect(a.x - 14, a.y + a.h + 13, a.w + 28, 1, edge);
        d.rect(a.x - 14, a.y - 13, 1, a.h + 26, edge);
        d.rect(a.x + a.w + 13, a.y - 13, 1, a.h + 26, edge);
      }
    }
    d.sprite(a.sprite, a.frame, a.x, a.y, { flash: a.flash > 0 || tele, alpha: a.dead ? 0.5 : 1 });
    if (a.dead || a.state === 'sleep') return;
    // Charge pips: how many conduits are live, out of how many it takes.
    const need = needFor(a);
    const lit = a.state === 'open' || a.state === 'overload' ? need : Math.min(need, litCount(g));
    for (let i = 0; i < need; i++) d.rect(a.x + a.w / 2 - need * 3 + i * 6, a.y - 5, 4, 3, i < lit ? '#fff59d' : '#3a3344');
  },
});
