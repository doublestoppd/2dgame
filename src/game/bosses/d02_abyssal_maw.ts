// Abyssal Maw - guardian of the Sunken Palace gateway (D02). It never leaves
// the water. The body lurks under the middle of its pool where nothing can
// touch it, and it fights with tentacles that rise from the edge of ANY pool
// in the room, next to the hero:
//   bubbles (0.8 s+) -> tentacle rises -> marks a patch of floor (0.6 s) ->
//   slams it -> rests -> marks and slams once more -> sinks away.
// A Frost bolt freezes a risen tentacle solid. Freeze enough of them at once
// (1, then 2) and the Maw cannot retreat: the body is dragged to the surface
// for a few seconds and can be hurt with wand strikes, bolts and Frost. Frost
// also freezes the pool itself, so the hero can walk out to the body.
// Phases (by health): 2 tentacles / 3 tentacles + a ring of ink when it
// dives / 4 quicker tentacles, a denser ring and a shorter opening.
// Losing a third of its health makes it tear free and dive at once.
// Without Frost nothing can ever be frozen, so the body is never exposed.

import { PLAYER, TILE } from '../../core/config';
import { cellIndex, inBounds, TERRAIN } from '../../core/mapFormat';
import { BEHAVIORS } from '../behaviors';
import { go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const BODY = 'boss:d02_abyssal_maw';
const ARM = 'd02:maw_tentacle';
export const TENTACLE = 'd02_tentacle';

// ------------------------------------------------------------------ sprites
/** The body is a 32 x 24 oval, generated so its three frames stay in step. */
function bodyFrame(kind: 'under' | 'open' | 'wide'): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 24; y++) {
    let row = '';
    for (let x = 0; x < 32; x++) {
      const nx = (x - 15.5) / 15.5;
      const ny = (y - 11.5) / 11.5;
      const r = nx * nx + ny * ny;
      let ch = '.';
      if (kind === 'under') {
        if (r <= 0.8) ch = (x + y) % 2 === 0 ? 'u' : '.';
        if (r <= 0.3 && (x * 3 + y) % 5 === 0) ch = 'w';
      } else if (r <= 1) {
        ch = r > 0.82 ? 'k' : ny < -0.25 ? 'b' : 'd';
        // Mottled hide.
        if (ch !== 'k' && (x * 7 + y * 3) % 11 === 0) ch = 'm';
        // The maw: a toothed pit in the middle.
        const mw = kind === 'wide' ? 0.52 : 0.42;
        const mh = kind === 'wide' ? 0.5 : 0.36;
        const mr = (nx * nx) / (mw * mw) + ((ny - 0.12) * (ny - 0.12)) / (mh * mh);
        if (mr <= 1) ch = mr > 0.7 ? (x % 3 === 0 ? 'k' : 't') : mr > 0.35 ? 'r' : 'k';
        // Two pale eyes above it.
        const ex = Math.abs(nx) - 0.5;
        const ey = ny + 0.52;
        if (ex * ex + ey * ey * 1.8 < 0.016) ch = 'e';
        else if (ex * ex + ey * ey * 1.8 < 0.035) ch = 'k';
      }
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}

defineSprite(
  BODY,
  { u: '#1a3550', w: '#7fd6e0', k: '#141a2c', b: '#5a4a9a', d: '#3b2f73', m: '#3f9c8c', t: '#f3ecd8', r: '#b0305c', e: '#ffe066' },
  bodyFrame('under'),
  bodyFrame('open'),
  bodyFrame('wide'),
);

const RISEN = [
  '.......kk.......',
  '......kbbk......',
  '.....kbbsk......',
  '.....kbbbk......',
  '.....kbsbk......',
  '......kbbbk.....',
  '......kbsbk.....',
  '......kbbbk.....',
  '.....kbbsbk.....',
  '.....kbbbdk.....',
  '....kbbsbdk.....',
  '....kbbbddk.....',
  '...ckbsbddkc....',
  '..cckbbdddkcc...',
  '.ccwkkkkkkkwcc..',
  '..ccwwccwwcc....',
];
/** Limp, `n` rows further down in the water: only what is above the foam is seen. */
const sunk = (n: number): string[] => RISEN.map((r, y) => (y > 12 ? r : y < n ? '.'.repeat(16) : RISEN[y - n]!));

defineSprite(
  ARM,
  { w: '#d5f4f0', c: '#7fd6e0', k: '#141a2c', b: '#5a4a9a', d: '#3b2f73', s: '#f0b6c8' },
  // 0: bubbles - it is about to rise here
  [
    '................',
    '................',
    '................',
    '.....ww.........',
    '....w..w...w....',
    '....w..w..w.w...',
    '.....ww....w....',
    '.........ww.....',
    '..ww....w..w....',
    '.w..w...w..w....',
    '.w..w....ww.....',
    '..ww.......ww...',
    '......ww..w..w..',
    '.....w..w..ww...',
    '......ww........',
    '................',
  ],
  // 1: risen, swaying
  RISEN,
  // 2: reared back, about to slam
  [
    '...kkkk.........',
    '..kbbbbk........',
    '..kbssbbk.......',
    '..kbbkbbbk......',
    '...kk.kbbbk.....',
    '.......kbsbk....',
    '.......kbbbk....',
    '.......kbsbk....',
    '......kbbbbk....',
    '......kbsbdk....',
    '.....kbbbddk....',
    '.....kbsbddk....',
    '...ckbbbdddkc...',
    '..cckbbddddkcc..',
    '.ccwkkkkkkkkwcc.',
    '..ccwwccwwccc...',
  ],
  // 3: slammed flat
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..kkkkkkkkkk....',
    '.kbbsbbsbbsbk...',
    '.kbbbbbbbbbbbk..',
    '..kkkkkkkbbddk..',
    '...c....kbdddkc.',
    '..cc.cckbddddkcc',
    '.ccwwcckkkkkkwcc',
    '..ccwwccwwccwc..',
  ],
  // 4 to 7: the Maw is dead, and they slip back under
  sunk(2), sunk(5), sunk(8), sunk(11),
);

// ----------------------------------------------------------------- geometry
interface Slot {
  tx: number;
  ty: number;
  dx: number;
  dy: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const base = (g: Game, tx: number, ty: number): number => (inBounds(g.map, tx, ty) ? g.map.collision[cellIndex(g.map, tx, ty)]! : TERRAIN.solid);

/** Every (pool-edge cell, direction of the floor beside it) in the boss room. */
function slots(a: Actor, g: Game): Slot[] {
  const room = g.rooms.find((r) => r.id === a.room);
  const x0 = room ? room.x / TILE : 0;
  const y0 = room ? room.y / TILE : 0;
  const x1 = room ? x0 + room.w / TILE : g.map.width;
  const y1 = room ? y0 + room.h / TILE : g.map.height;
  const out: Slot[] = [];
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      if (base(g, tx, ty) !== TERRAIN.deep) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        if (base(g, tx + dx, ty + dy) === TERRAIN.floor) out.push({ tx, ty, dx, dy });
      }
    }
  }
  return out;
}

/** The patch of floor a tentacle slams: 3 tiles wide, 2 deep, beside its pool cell. */
function zoneOf(s: Slot): Rect {
  if (s.dx === 0) return { x: (s.tx - 1) * TILE, y: (s.dy < 0 ? s.ty - 2 : s.ty + 1) * TILE, w: 3 * TILE, h: 2 * TILE };
  return { x: (s.dx < 0 ? s.tx - 2 : s.tx + 1) * TILE, y: (s.ty - 1) * TILE, w: 2 * TILE, h: 3 * TILE };
}

const slotOf = (t: Actor): Slot => ({ tx: Math.round(t.x / TILE), ty: Math.round(t.y / TILE), dx: Number(t.d.dx), dy: Number(t.d.dy) });

/** Living tentacles of the fight, in the order they rose. */
export function tentacles(g: Game): Actor[] {
  return g.actors.filter((t) => t.type === TENTACLE && !t.remove);
}

function phaseOf(a: Actor): 1 | 2 | 3 {
  return a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3;
}

function sink(g: Game, t: Actor): void {
  t.remove = true;
  for (let i = 0; i < 4; i++) g.pop(t.x + 8, t.y + 10, 'splash', '#abdcd8');
}

// ---------------------------------------------------------------- tentacles
// Tentacles are their own small actor type so Frost bolts can really hit
// them. They time their own slams; the body decides when they come and go.
BEHAVIORS[TENTACLE] = {
  init(a) {
    a.sprite = ARM;
    a.state = 'bubble';
    a.frame = 0;
  },
  update(a, g, dt) {
    if (!g.boss || g.boss.dead) {
      a.remove = true;
      return;
    }
    if (a.frozen > 0) {
      a.d.tele = false; // no "about to slam" blinking under the ice
      a.frozen -= dt;
      // A thawed tentacle has had enough and waits to be pulled under.
      if (a.frozen <= 0) go(a, 'done');
      return;
    }
    const s = slotOf(a);
    a.d.tele = a.state === 'windup';
    switch (a.state) {
      case 'bubble':
        a.frame = 0;
        if (Math.floor(g.time * 10) % 3 === 0) g.pop(a.x + 4 + g.rand() * 8, a.y + 8, 'splash', '#d5f4f0');
        if (a.t > Number(a.d.delay)) {
          // It bursts through any ice over its cell.
          g.ice.delete(cellIndex(g.map, s.tx, s.ty));
          // Anyone swimming or standing on ice right above it is thrown off.
          touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
          g.sfx.push('emerge');
          go(a, 'up');
        }
        break;
      case 'up':
        a.frame = 1;
        if (a.t > 0.3) go(a, 'windup');
        break;
      case 'windup':
        a.frame = 2;
        if (a.t > Number(a.d.wind)) {
          const z = zoneOf(s);
          touch(g, z.x + 2, z.y + 2, z.w - 4, z.h - 4, 1);
          g.shake = Math.max(g.shake, 0.15);
          g.sfx.push('slam');
          for (let i = 0; i < 6; i++) g.pop(z.x + g.rand() * z.w, z.y + g.rand() * z.h, 'puff', '#abdcd8');
          a.d.slams = Number(a.d.slams ?? 0) + 1;
          go(a, 'slam');
        }
        break;
      case 'slam':
        a.frame = 3;
        if (a.t > 0.25) go(a, Number(a.d.slams) >= 2 ? 'done' : 'rest');
        break;
      case 'rest':
        a.frame = 1;
        if (a.t > 0.7) go(a, 'windup');
        break;
      default:
        a.frame = 1;
    }
  },
  // (Only asked for once the Maw is dead: no strike, no warning, they go limp and are gone before the seal breaks.)
  draw(a, g, d) {
    const n = Math.floor((g.time - Number(a.d.fell ?? -9) - 0.12) / 0.09);
    if (n < 4 && a.state !== 'bubble') d.sprite(ARM, n < 0 ? 1 : 4 + n, a.x, a.y);
  },
  spell(a, g, spell) {
    if (spell !== 'frost' || a.state === 'bubble') return;
    if (a.frozen <= 0) g.pop(a.x + 8, a.y - 4, 'text', '#d5f4f0', 'FROZEN');
    a.frozen = 4.5;
    g.sfx.push('freeze');
  },
  hit(a, g, hit) {
    // Still under water: bolts pass over it.
    if (a.state === 'bubble') return false;
    if (hit.spell !== 'frost') {
      g.sfx.push('clang');
      g.pop(a.x + 8, a.y + 2, 'spark', '#9fd3e6');
    }
    return true;
  },
};

// --------------------------------------------------------------------- body
function raise(a: Actor, g: Game): void {
  const ph = phaseOf(a);
  const want = ph === 1 ? 2 : ph === 2 ? 3 : 4;
  const px = g.p.x + PLAYER.hitboxW / 2;
  const py = g.p.y + PLAYER.hitboxH / 2;
  const dist = (s: Slot): number => {
    const z = zoneOf(s);
    return Math.hypot(z.x + z.w / 2 - px, z.y + z.h / 2 - py);
  };
  const all = slots(a, g).sort((s, t) => dist(s) - dist(t));
  const picked: Slot[] = [];
  for (const s of all) {
    if (picked.length >= want) break;
    if (picked.some((o) => Math.max(Math.abs(o.tx - s.tx), Math.abs(o.ty - s.ty)) < 2)) continue;
    picked.push(s);
  }
  picked.forEach((s, i) => {
    const t = g.spawn(TENTACLE, s.tx * TILE, s.ty * TILE);
    t.d.dx = s.dx;
    t.d.dy = s.dy;
    t.d.delay = 0.8 + i * 0.35;
    t.d.wind = ph === 3 ? 0.5 : 0.6;
    t.d.slams = 0;
  });
}

/** Ink lobbed at a hero who keeps clear of every pool edge: first after this long, with this warning, then this often; it lands on a patch this far across each way. */
const SPIT_FIRST = 1.6;
const SPIT_WIND = 0.7;
const SPIT_EVERY = 2.4;
const SPIT_R = 10;

/** True when the hero stands on floor that no tentacle slam in the room could ever reach. */
function outOfReach(a: Actor, g: Game): boolean {
  const px = g.p.x + PLAYER.hitboxW / 2;
  const py = g.p.y + PLAYER.hitboxH / 2;
  const k = g.terrainAtPx(px, py);
  if (k === TERRAIN.deep || k === TERRAIN.ice) return false;
  return !slots(a, g).some((s) => {
    const z = zoneOf(s);
    return px >= z.x && px < z.x + z.w && py >= z.y && py < z.y + z.h;
  });
}

registerBoss('d02_abyssal_maw', {
  name: 'Abyssal Maw',
  w: 30,
  h: 22,
  hp: 32,
  rooted: true,
  /** Under water there is nothing to bump into. */
  body: (a) => a.state === 'exposed' || a.state === 'sink',
  init(a) {
    // The map entity sits on the tile left of the pool's centre line.
    a.x += TILE / 2;
    a.homeX = a.x;
  },
  update(a, g) {
    const ph = phaseOf(a);
    const arms = tentacles(g);
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 1) go(a, 'lurk');
        break;
      case 'lurk':
        if (a.t > (ph === 1 ? 1.2 : ph === 2 ? 1.0 : 0.8)) {
          raise(a, g);
          a.d.spit = false;
          a.d.spitAt = SPIT_FIRST;
          go(a, 'reach');
        }
        break;
      case 'reach': {
        // Standing back from every pool is no shelter: it lobs ink onto a hero no tentacle can reach.
        if (a.d.spit === true) {
          if (a.t >= Number(a.d.spitAt)) {
            const x = Number(a.d.spitX);
            const y = Number(a.d.spitY);
            touch(g, x - SPIT_R, y - SPIT_R, SPIT_R * 2, SPIT_R * 2, 1);
            for (let i = 0; i < 8; i++) g.pop(x + (g.rand() - 0.5) * SPIT_R * 2, y + (g.rand() - 0.5) * SPIT_R * 2, 'splash', '#2c2438');
            g.sfx.push('slam');
            a.d.spit = false;
            a.d.spitAt = a.t + SPIT_EVERY;
          }
        } else if (a.t >= Number(a.d.spitAt ?? 0) && outOfReach(a, g)) {
          a.d.spit = true;
          a.d.spitAt = a.t + SPIT_WIND;
          a.d.spitX = g.p.x + PLAYER.hitboxW / 2;
          a.d.spitY = g.p.y + PLAYER.hitboxH / 2;
          g.sfx.push('power');
        }
        const frozen = arms.filter((t) => t.frozen > 0).length;
        const need = ph === 1 ? 1 : 2;
        if (frozen >= need) {
          // Pinned: it cannot dive. Free arms let go, frozen ones hold it up.
          for (const t of arms) {
            if (t.frozen > 0) t.frozen = Math.max(t.frozen, ph === 3 ? 4 : 5);
            else sink(g, t);
          }
          g.sfx.push('emerge');
          g.shake = Math.max(g.shake, 0.3);
          g.pop(cx, a.y - 6, 'text', '#ffe066', 'EXPOSED');
          a.d.ph = ph;
          go(a, 'exposed');
        } else if (arms.length === 0 || arms.every((t) => t.state === 'done' && t.frozen <= 0) || a.t > 14) {
          for (const t of arms) sink(g, t);
          go(a, 'lurk');
        }
        break;
      }
      case 'exposed': {
        // A wound deep enough to change its mood makes it tear free early, so
        // every phase of the fight is met (one opening cannot skip a phase).
        const was = Number(a.d.ph ?? ph);
        if (a.t > (was === 3 ? 4 : 5) || ph > was) go(a, 'sink');
        break;
      }
      case 'sink':
        // 0.6 s of thrashing warns of the dive (and of the ink ring later on).
        if (a.t > 0.6) {
          for (const t of arms) sink(g, t);
          if (ph >= 2) {
            ringShots(g, cx, cy, ph === 2 ? 8 : 12, 55, { life: 2.4, offset: g.rand() * Math.PI, kind: 'orb' });
            g.sfx.push('burst');
          }
          for (let i = 0; i < 8; i++) g.pop(cx, cy, 'splash', '#abdcd8');
          go(a, 'lurk');
        }
        break;
      default:
        go(a, 'lurk');
    }
    a.frame = a.state === 'exposed' ? 1 + (Math.floor(g.time * 3) % 2) : a.state === 'sink' ? 2 : 0;
  },
  hit(a, g, hit) {
    if (a.state === 'exposed' || a.state === 'sink') return false;
    // Deep under water: nothing reaches it.
    if (hit.kind !== 'spell') g.pop(a.x + a.w / 2, a.y + a.h / 2, 'splash', '#abdcd8');
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    // Warn of every coming slam, then flash where it lands.
    for (const t of tentacles(g)) {
      if (t.frozen > 0) continue;
      const z = zoneOf(slotOf(t));
      if (t.state === 'windup') d.rect(z.x + 1, z.y + 1, z.w - 2, z.h - 2, '#e4572e', Math.floor(g.time * 10) % 2 === 0 ? 0.42 : 0.2);
      else if (t.state === 'slam') d.rect(z.x + 1, z.y + 1, z.w - 2, z.h - 2, '#ffffff', 0.45);
    }
    if (a.state === 'reach' && a.d.spit === true) {
      // Where the ink will land.
      const x = Number(a.d.spitX);
      const y = Number(a.d.spitY);
      d.rect(x - SPIT_R, y - SPIT_R, SPIT_R * 2, SPIT_R * 2, '#e4572e', Math.floor(g.time * 10) % 2 === 0 ? 0.42 : 0.2);
    }
    const sx = a.x + a.w / 2 - 16;
    const sy = a.y + a.h / 2 - 12;
    if (a.state === 'exposed' || a.state === 'sink') {
      const warn = a.state === 'sink' && Math.floor(g.time * 14) % 2 === 0;
      d.sprite(BODY, a.frame, sx, sy, { flash: a.flash > 0 || warn });
    } else {
      // About to spit: it shows through the water and flashes.
      const spit = a.state === 'reach' && a.d.spit === true;
      d.sprite(BODY, 0, sx + Math.round(Math.sin(g.time * 2) * 2), sy, { alpha: spit ? 1 : 0.7, flash: spit && Math.floor(g.time * 12) % 2 === 0 });
    }
  },
});
