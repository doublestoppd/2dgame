// Choirmaster - miniboss of the Fractured Temple (D08). It leaves copies of
// itself in light, and when it strikes, they strike: the hero sees what Echo
// is before the wand has learned it. Beaten without Echo.
//
//   peel    0.6 s  it steps to another side of him; where it stood a copy stays
//   raise   0.7 s  it and every copy lift the baton; lines on the floor show the blows
//   strike         a crescent from each of them, in the same tick
//   (three times, then)
//   spent          it leans on its baton: the only time it can be hurt
//
// Stage 1: one copy.  Stage 2: two.  Stage 3: while it raises the baton it
// changes places with one of them. Lightning dazes it for longer.

import type { Facing } from '../../core/movement';
import { go, registerBoss } from '../bossapi';
import { mark } from '../echo';
import { FACE, type Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor, Draw } from '../types';

const ID = 'd08_choirmaster';
const SPR = `boss:${ID}`;
export const CHOIR = { peel: 0.6, raise: 0.7, strike: 0.4, spent: [1.8, 1.6, 1.4], daze: 1.2, blows: 3, reach: 64, speed: 90, near: 42 } as const;
/** Seconds into the raise at which it changes places (stage 3). */
const SWAP = 0.16;

type Rows = string[];
const pad = (rows: Rows): Rows => [...Array<string>(4).fill('.'.repeat(24)), ...rows.map((r) => `....${r}....`), ...Array<string>(4).fill('.'.repeat(24))];
/** The same picture with other pixels laid over it: [column, row, pixels]. */
const over = (rows: Rows, ...bits: readonly (readonly [number, number, string])[]): Rows => {
  const out = rows.map((r) => [...r]);
  for (const [x, y, s] of bits) [...s].forEach((c, i) => { if (c !== '.') out[y]![x + i] = c === '_' ? '.' : c; });
  return out.map((r) => r.join(''));
};
const BODY = pad([
  '......kkkk......',
  '.....kppppk.....',
  '....kppppppk....',
  '....kpwwwwpk....',
  '....kpdccdpk....',
  '.....kppppk.....',
  '...kkpwwwwpkk...',
  '..kppkpwwpkppk..',
  '..kpdkpwwpkdpk..',
  '..kck.kppk.kck..',
  '.....kppppk.....',
  '.....kpddpk.....',
  '....kppddppk....',
  '....kpdppdpk....',
  '....kpdppdpk....',
  '.....kkkkkk.....',
]);
// A stick of pale wood with a bright head, held low, lifted, and swung.
const STAND = over(BODY, [20, 12, 'kk'], [19, 13, 'kbk'], [18, 14, 'kbk'], [17, 15, 'kbk']);
const RAISED = over(BODY, [17, 11, '___'], [18, 10, 'kpk'], [18, 9, 'kck'], [19, 8, 'kbk'], [19, 7, 'kbk'], [20, 6, 'kbk'], [20, 5, 'kbk'], [21, 4, 'kbk'], [20, 3, 'kbbk'], [20, 2, 'kwbk'], [21, 1, 'kk'], [18, 11, '__'], [18, 12, '__'], [18, 13, '__']);
const SWUNG = over(BODY, [17, 13, 'kck'], [18, 14, 'kbk'], [19, 15, 'kbk'], [20, 16, 'kbk'], [21, 17, 'kbk'], [21, 18, 'kwk'], [22, 19, 'k']);
const LEANS = over(
  pad([
    '................',
    '................',
    '......kkkk......',
    '.....kppppk.....',
    '....kppppppk....',
    '....kpddddpk....',
    '....kpwwwwpk....',
    '...kkkppppkkk...',
    '..kppkwwwwkppk..',
    '..kpdkpwwpkkppk.',
    '.kpk..kppk..kck.',
    '.kck.kppppk.....',
    '.....kpddpk.....',
    '....kppddppk....',
    '....kpdppdpk....',
    '.....kkkkkk.....',
  ]),
  [16, 13, 'kwk'], [16, 14, 'kbk'], [16, 15, 'kbk'], [16, 16, 'kbk'], [16, 17, 'kbk'], [16, 18, 'kbk'], [17, 19, 'k'],
);
const FRAMES = [STAND, RAISED, SWUNG, LEANS];
defineSprite(SPR, { k: '#1f1a24', p: '#74538e', d: '#443052', c: '#c9a08a', w: '#e8e4d8', b: '#d8b070' }, ...FRAMES);
/** The same, in the two tones of Echo. */
defineSprite(`${SPR}:copy`, { k: '#27407e', p: '#ffe9b0', d: '#d9b878', c: '#ffffff', w: '#ffffff', b: '#ffffff' }, ...FRAMES);
/** The blow of a baton: a bow of light, 14 pixels across, that opens backwards. One picture for each way it flies. */
function bow(f: { x: number; y: number }, bright: boolean): Rows {
  const lit = (x: number, y: number): boolean => Math.hypot(x - 7, y - 7) < 6.1 && Math.hypot(x - 7 + f.x * 3.4, y - 7 + f.y * 3.4) > 5.4 && (x - 7) * f.x + (y - 7) * f.y > -1.5;
  return Array.from({ length: 14 }, (_, j) => Array.from({ length: 14 }, (_v, i) => {
    const x = i + 0.5;
    const y = j + 0.5;
    if (lit(x, y)) return lit(x + f.x * 2, y + f.y * 2) === bright ? 'a' : 'w';
    return lit(x - 1, y) || lit(x + 1, y) || lit(x, y - 1) || lit(x, y + 1) ? 'k' : '.';
  }).join(''));
}
for (const f of ['down', 'left', 'up', 'right'] as const) defineSprite(`shot:crescent_${f}`, { k: '#27407e', a: '#ffe9b0', w: '#ffffff' }, bow(FACE[f], true), bow(FACE[f], false));

/** One of its copies: where it stands and which way its baton points. */
export interface Copy { x: number; y: number; f: Facing }
const copies = new WeakMap<Actor, Copy[]>();
export function copiesOf(a: Actor): Copy[] {
  let l = copies.get(a);
  if (!l) copies.set(a, (l = []));
  return l;
}
const stage = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const num = (a: Actor, k: string): number => Number(a.d[k] ?? 0);
const mid = (o: { x: number; y: number }, a: Actor): { x: number; y: number } => ({ x: o.x + a.w / 2, y: o.y + a.h / 2 });
const SIDES: readonly Facing[] = ['down', 'left', 'up', 'right'];

/** It steps to another side of him, on a level with him, and looks at him from there. */
function step(a: Actor, g: Game): void {
  const r = g.rooms.find((o) => o.id === a.room);
  const to = mark(a, g);
  const from = num(a, 'side');
  const turnBy = g.rand() < 0.5 ? [1, 3, 2, 0] : [3, 1, 2, 0];
  let best = { x: a.x, y: a.y, side: from, far: -1 };
  for (const k of turnBy) {
    const side = (from + k) % 4;
    // (It looks the way of `side`, so it stands on the opposite side of him.)
    const f = FACE[SIDES[side]!];
    let x = to.x - f.x * CHOIR.near - a.w / 2;
    let y = to.y - f.y * CHOIR.near - a.h / 2;
    if (r) {
      x = Math.max(r.x + 18, Math.min(r.x + r.w - 18 - a.w, x));
      y = Math.max(r.y + 18, Math.min(r.y + r.h - 18 - a.h, y));
    }
    if (g.blocked(x, y, a.w, a.h, 'fly', a)) continue;
    const far = Math.abs(f.x !== 0 ? x + a.w / 2 - to.x : y + a.h / 2 - to.y);
    const taken = copiesOf(a).some((c) => Math.abs(c.x - x) < 16 && Math.abs(c.y - y) < 16);
    if (taken || far <= best.far) continue;
    best = { x, y, side, far };
    if (far >= CHOIR.near - 4) break;
  }
  a.d.tx = best.x;
  a.d.ty = best.y;
  a.d.side = best.side;
}

function peel(a: Actor, g: Game): void {
  const list = copiesOf(a);
  list.push({ x: a.x, y: a.y, f: a.facing });
  while (list.length > (stage(a) === 1 ? 1 : 2)) list.shift();
  step(a, g);
  a.d.ox = a.x;
  a.d.oy = a.y;
  a.facing = SIDES[num(a, 'side')]!;
  go(a, 'peel');
  g.sfx.push('cast_echo');
}

registerBoss(ID, {
  name: 'Choirmaster',
  w: 14,
  h: 14,
  hp: 28,
  /** On its way to another place it is light on its feet: nobody is pushed about by it. */
  body: (a) => a.state !== 'peel',
  init(a) {
    a.d.side = 0;
    a.d.beat = 0;
    a.d.daze = 0;
    a.d.swapped = 0;
  },
  update(a, g) {
    const st = stage(a);
    a.d.tele = a.state === 'raise';
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.9) {
          a.d.beat = 0;
          peel(a, g);
        }
        break;
      case 'peel': {
        const k = Math.min(1, a.t / (CHOIR.peel - 0.15));
        const e = 1 - (1 - k) ** 2;
        a.x = num(a, 'ox') + (num(a, 'tx') - num(a, 'ox')) * e;
        a.y = num(a, 'oy') + (num(a, 'ty') - num(a, 'oy')) * e;
        if (a.t >= CHOIR.peel) {
          a.d.swapped = 0;
          go(a, 'raise');
          g.sfx.push('spin_1');
        }
        break;
      }
      case 'raise': {
        const list = copiesOf(a);
        if (st === 3 && a.d.swapped === 0 && a.t >= SWAP && list.length > 0) {
          // It is the copy now, and the copy is it. The blows stay where they were announced.
          const c = list[Math.floor(g.rand() * list.length)]!;
          const own: Copy = { x: a.x, y: a.y, f: a.facing };
          a.x = c.x;
          a.y = c.y;
          a.facing = c.f;
          a.d.side = SIDES.indexOf(c.f);
          Object.assign(c, own);
          a.d.swapped = g.time;
          a.d.sx = own.x;
          a.d.sy = own.y;
          g.sfx.push('echo_streak');
        }
        if (a.t >= CHOIR.raise) {
          for (const c of [{ x: a.x, y: a.y, f: a.facing }, ...list]) {
            const f = FACE[c.f];
            const m = mid(c, a);
            g.shoot({ x: m.x + f.x * 6, y: m.y + f.y * 6, vx: f.x * CHOIR.speed, vy: f.y * CHOIR.speed, r: 5, dmg: 1, kind: `crescent_${c.f}`, life: (CHOIR.reach - 6) / CHOIR.speed });
          }
          g.sfx.push('swing', 'echo_strike');
          a.d.beat = num(a, 'beat') + 1;
          go(a, 'strike');
        }
        break;
      }
      case 'strike':
        if (a.t < CHOIR.strike) break;
        if (num(a, 'beat') < CHOIR.blows) peel(a, g);
        else {
          a.d.beat = 0;
          a.d.daze = 0;
          for (const c of copiesOf(a).splice(0)) g.emit('echo_gone', c.x + a.w / 2, c.y + a.h / 2, { kind: 'copy', dx: FACE[c.f].x, dy: FACE[c.f].y, who: 'foe', actor: a });
          go(a, 'spent');
          g.sfx.push('echo_gone');
        }
        break;
      case 'spent':
        if (a.t > CHOIR.spent[st - 1]! + num(a, 'daze')) peel(a, g);
        break;
      default:
        go(a, 'spent');
    }
    a.frame = a.state === 'raise' ? 1 : a.state === 'strike' ? 2 : a.state === 'spent' ? 3 : 0;
  },
  hit(a, g) {
    if (a.state === 'spent') return false;
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#d8b070');
    return true;
  },
  spell(a, g, spell) {
    if (spell !== 'lightning' || a.state !== 'spent' || num(a, 'daze') > 0) return;
    a.d.daze = CHOIR.daze;
    g.pop(a.x + a.w / 2, a.y - 4, 'text', '#ffe066', 'DAZED');
  },
  leave(a) {
    copies.delete(a);
    a.d.beat = 0;
    go(a, 'sleep');
  },
  floor(a, _g, d) {
    if (a.state === 'raise') for (const c of [{ x: a.x, y: a.y, f: a.facing }, ...copiesOf(a)]) lane(d, mid(c, a), c.f, a.t / CHOIR.raise, a.t);
  },
  draw(a, g, d) {
    const X = (x: number): number => Math.round(x + a.w / 2) - 12;
    const Y = (y: number): number => Math.round(y + a.h) - 21;
    const list = copiesOf(a);
    const flip = (f: Facing): boolean => f === 'left' || f === 'up';
    const pose = a.state === 'raise' ? 1 : a.state === 'strike' ? 2 : 0;
    for (const c of list) d.sprite(`${SPR}:copy`, pose, X(c.x), Y(c.y), { flip: flip(c.f) });
    // Changing places: two streaks that cross.
    const since = g.time - num(a, 'swapped');
    if (num(a, 'swapped') > 0 && since < 0.16) {
      const from = mid({ x: num(a, 'sx'), y: num(a, 'sy') }, a);
      const to = mid(a, a);
      const at = since / 0.16;
      for (let i = 0; i < 10; i++) {
        const k = Math.max(0, Math.min(1, at * 1.6 - i * 0.06));
        for (const [p, q, c] of [[from, to, '#74538e'], [to, from, '#ffe9b0']] as const) d.rect(Math.round(p.x + (q.x - p.x) * k) - 1, Math.round(p.y + (q.y - p.y) * k) - 4 + (i % 3) * 3, 3, 2, i < 3 ? '#ffffff' : c);
      }
    }
    d.sprite(SPR, a.frame, X(a.x), Y(a.y), { flip: a.state !== 'spent' && flip(a.facing), flash: a.flash > 0 });
    if (a.state === 'spent') {
      // Three stars circle its head while it can be hurt.
      for (let i = 0; i < 3; i++) {
        const an = g.time * 5 + (i / 3) * Math.PI * 2;
        const sx = Math.round(a.x + a.w / 2 + Math.cos(an) * 8);
        const sy = Math.round(a.y - 4 + Math.sin(an) * 3);
        d.rect(sx - 2, sy - 2, 4, 4, '#1f1a24');
        d.rect(sx - 1, sy - 1, 2, 2, '#ffd21f');
      }
    }
  },
});

/** The way a blow will go: chevrons that run along the floor, as long as the blow itself, and a line at the end. */
function lane(d: Draw, m: { x: number; y: number }, f: Facing, k: number, t: number): void {
  const w = FACE[f];
  const run = Math.floor(t * 20) % 8;
  for (let i = 10 + run; i < CHOIR.reach; i += 8) {
    const lit = i < 14 + k * CHOIR.reach;
    for (let j = -5; j <= 5; j++) {
      const back = i - Math.abs(j);
      const x = Math.round(m.x + w.x * back + w.y * j);
      const y = Math.round(m.y + w.y * back + w.x * j);
      d.rect(x, y, w.x !== 0 ? 2 : 1, w.y !== 0 ? 2 : 1, lit ? '#ffffff' : '#ffe9b0', lit ? 1 : 0.7);
      d.rect(x + (w.x !== 0 ? -w.x * 2 : 0), y + (w.y !== 0 ? -w.y * 2 : 0), w.x !== 0 ? 2 : 1, w.y !== 0 ? 2 : 1, '#27407e', lit ? 1 : 0.6);
    }
  }
}
