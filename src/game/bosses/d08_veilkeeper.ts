// Veilkeeper - guardian of the Fractured Temple gateway (D08). It lives in
// one of the two worlds at a time (a.d.ph) and can only be hurt while the
// temple is shifted to that same world, so the fight cannot be won without
// Rift: every floor starts in phase A and the Veilkeeper starts in phase B.
// After taking a few blows (or a few seconds face to face) it slips to the
// other world, announced by 0.9 s of flicker, and Rift must be cast again.
// Right after each slip it winds up an attack from the other side.
// Each shift also changes the arena: pillars (cover from its shots) stand
// only in our world, holes open only in the far world.
//
// Stage 1: aimed fans of three.   Stage 2: fans of five, rings, mites.
// Stage 3: adds the Tear, two crossing bands marked 0.8 s ahead.
// Every attack has a wind-up of at least 0.6 s.

import { PLAYER } from '../../core/config';
import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite, rimmed } from '../sprites';
import type { Actor } from '../types';

const ID = 'd08_veilkeeper';
const SPR = `boss:${ID}`;
const WARN = `${SPR}:warn`;
const SIZE = 24;
/** Damage after which it slips to the other world. */
const SHIFT_CAP = 8;
const TEAR_WARN = 0.8;
const TEAR_LIVE = 0.35;
const TEAR_W = 14;

defineSprite(
  SPR,
  // o: the outline it shows from the other world - dark violet, to stand out on the temple's pale floor.
  { k: '#1f1a24', p: '#74538e', d: '#443052', c: '#65b7bc', w: '#e8e4d8', g: '#ffe066', o: '#3d2a6b', r: '#e8e4d8' },
  // 0: eye open
  [
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '..k..kpdd......ddpk..k..',
    '.kck.kpd..kkkk..dpk.kck.',
    '.kck.kp..kcccck..pk.kck.',
    '..k.kpd.kcwwwwck.dpk.k..',
    '....kpd.kcwkkwck.dpk....',
    '....kpd.kcwkkwck.dpk....',
    '..k.kpd.kcwwwwck.dpk.k..',
    '.kck.kp..kcccck..pk.kck.',
    '.kck.kpd..kkkk..dpk.kck.',
    '..k..kpdd......ddpk..k..',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..cc..kdpk.....',
    '.....kpk..c..c..kpk.....',
    '......k....cc....k......',
    '...........cc...........',
    '..........c..c..........',
    '...........cc...........',
  ],
  // 1: eye narrowed (wind-up)
  [
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '.kk..kpdd......ddpk..kk.',
    'kcck.kpd........dpk.kcck',
    'kcck.kp..kkkkkk..pk.kcck',
    '.kk.kpd.kggggggk.dpk.kk.',
    '....kpd.kgwkkwgk.dpk....',
    '....kpd.kgwkkwgk.dpk....',
    '.kk.kpd.kggggggk.dpk.kk.',
    'kcck.kp..kkkkkk..pk.kcck',
    'kcck.kpd........dpk.kcck',
    '.kk..kpdd......ddpk..kk.',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..gg..kdpk.....',
    '.....kpk..g..g..kpk.....',
    '......k....gg....k......',
    '...........gg...........',
    '..........g..g..........',
    '...........gg...........',
  ],
  // 2: in the other world (outline only)
  rimmed([
    '.........o.o.o..........',
    '.......o........o.......',
    '......o..........o......',
    '.....o............o.....',
    '..o..o............o..o..',
    '.....o...o.oo.o...o.....',
    '..o.o...o......o...o.o..',
    '....o...o..oo..o...o....',
    '....o...o..oo..o...o....',
    '..o.o...o......o...o.o..',
    '.....o...o.oo.o...o.....',
    '..o..o............o..o..',
    '.....o............o.....',
    '......o..........o......',
    '.......o........o.......',
    '........o.o..o.o........',
    '.......o........o.......',
    '......o..........o......',
    '.....o.....oo.....o.....',
    '.....o............o.....',
    '......o....oo....o......',
    '........................',
    '...........oo...........',
    '........................',
  ], 'o', 'r'),
);

/** The second picture of a wind-up (it blinks between this and the plain one), so an attack is announced in either world. */
defineSprite(
  WARN,
  { k: '#1f1a24', p: '#74538e', d: '#443052', c: '#65b7bc', w: '#e8e4d8', g: '#ffe066', o: '#3d2a6b', r: '#e8e4d8', y: '#ffd21f' },
  // 0: winding up in the other world: the outline burns yellow and the eye shows through
  rimmed([
    '.........y.y.y..........',
    '.......y........y.......',
    '......y..........y......',
    '.....y............y.....',
    '..y..y............y..y..',
    '.....y...kkkkkk...y.....',
    '..y.y...kggggggk...y.y..',
    '....y...kgwkkwgk...y....',
    '....y...kgwkkwgk...y....',
    '..y.y...kggggggk...y.y..',
    '.....y...kkkkkk...y.....',
    '..y..y............y..y..',
    '.....y............y.....',
    '......y..........y......',
    '.......y........y.......',
    '........y.y..y.y........',
    '.......y........y.......',
    '......y..........y......',
    '.....y.....yy.....y.....',
    '.....y............y.....',
    '......y....yy....y......',
    '........................',
    '...........yy...........',
    '........................',
  ], 'y', 'k'),
  // 1: winding up in this world: the body flares yellow inside its dark edge
  [
    '.........kkkkkk.........',
    '.......kkyyyyyykk.......',
    '......kyyddddddyyk......',
    '.kk..kydd......ddyk..kk.',
    'kcck.kyd........dyk.kcck',
    'kcck.ky..kkkkkk..yk.kcck',
    '.kk.kyd.kggggggk.dyk.kk.',
    '....kyd.kgwkkwgk.dyk....',
    '....kyd.kgwkkwgk.dyk....',
    '.kk.kyd.kggggggk.dyk.kk.',
    'kcck.ky..kkkkkk..yk.kcck',
    'kcck.kyd........dyk.kcck',
    '.kk..kydd......ddyk..kk.',
    '......kyyddddddyyk......',
    '.......kkyyyyyykk.......',
    '........kykkkkyk........',
    '.......kydk..kdyk.......',
    '......kydk....kdyk......',
    '.....kydk..gg..kdyk.....',
    '.....kyk..g..g..kyk.....',
    '......k....gg....k......',
    '...........gg...........',
    '..........g..g..........',
    '...........gg...........',
  ],
);

const stage = (a: Actor): number => (a.hp > a.maxHp * 0.66 ? 1 : a.hp > a.maxHp * 0.33 ? 2 : 3);
const same = (a: Actor, g: Game): boolean => g.phase === a.d.ph;
const open = (a: Actor, g: Game): boolean => same(a, g) && a.state !== 'slip' && a.state !== 'sleep';

function bounds(a: Actor, g: Game): { x: number; y: number; w: number; h: number } {
  const r = g.rooms.find((o) => o.id === a.room);
  return r ? { x: r.x + 16, y: r.y + 16, w: r.w - 32, h: r.h - 32 } : { x: a.homeX - 64, y: a.homeY - 64, w: 128, h: 128 };
}

function minions(a: Actor, g: Game): number {
  let n = 0;
  for (const o of g.actors) if (o.type === 'enemy' && o.ent === null && !o.dead && o.room === a.room) n++;
  return n;
}

function fan(a: Actor, g: Game, n: number): void {
  const to = aim(a, g);
  const base = Math.atan2(to.y, to.x);
  for (let i = 0; i < n; i++) {
    const ang = base + (i - (n - 1) / 2) * 0.3;
    g.shoot({ x: a.x + a.w / 2, y: a.y + a.h / 2, vx: Math.cos(ang) * 62, vy: Math.sin(ang) * 62, dmg: 1, kind: 'orb', life: 2.6, reflect: false });
  }
  g.sfx.push('enemy_shot');
}

registerBoss(ID, {
  name: 'Veilkeeper',
  w: 20,
  h: 20,
  /** Nine shifts of `SHIFT_CAP`. */
  hp: 72,
  /** In the other world it cannot be touched. */
  body: (a, g) => same(a, g),
  ownCap: true,
  init(a) {
    a.d.ph = 'b';
    a.d.mark = a.hp;
    a.d.sync = 0;
    a.d.next = 1.2;
    a.d.n = 0;
    a.d.stg = 1;
    a.d.atk = '';
    a.d.wp = 0;
    a.d.tx = a.x;
    a.d.ty = a.y;
    a.d.cx = 0;
    a.d.cy = 0;
    a.d.stag = 0;
  },
  update(a, g, dt) {
    if (a.state === 'sleep') {
      a.frame = 2;
      if (a.t > 1) go(a, 'idle');
      return;
    }
    const st = stage(a);
    const inSync = same(a, g);
    a.frame = !inSync ? 2 : a.state === 'wind' || a.state === 'tear' ? 1 : 0;

    // Slip to the other world after enough blows or enough time face to face.
    if (a.state === 'slip') {
      if (a.t > 0.9) {
        a.d.ph = a.d.ph === 'a' ? 'b' : 'a';
        a.d.mark = a.hp;
        a.d.sync = 0;
        // A parting shot from the other world: it attacks soon after every
        // slip, so quick blows between shifts cannot keep it silent.
        a.d.next = stage(a) === 1 ? 0.6 : stage(a) === 2 ? 0.4 : 0.3;
        g.sfx.push('spell_rift');
        for (let i = 0; i < 10; i++) g.pop(a.x + a.w / 2, a.y + a.h / 2, 'ring', '#c77dff');
        go(a, 'idle');
      }
      return;
    }
    if (inSync) {
      a.d.sync = Number(a.d.sync) + dt;
      const took = Number(a.d.mark) - a.hp;
      if (a.state === 'idle' && (took >= SHIFT_CAP || Number(a.d.sync) > (st === 1 ? 7 : st === 2 ? 6 : 5))) {
        go(a, 'slip');
        g.sfx.push('emerge');
        return;
      }
    } else {
      a.d.sync = 0;
      a.d.mark = a.hp;
    }
    // Its own stagger clock: the engine's generic stun (Telekinesis adds 1.5 s
    // to anything hostile) must not freeze a gateway guardian mid wind-up.
    if (Number(a.d.stag) > g.time) return;

    // Body contact only matters while it shares the player's world.
    if (inSync) touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);

    if (a.state === 'wind') {
      const atk = String(a.d.atk);
      if (a.t > (atk === 'ring' ? 0.7 : 0.6)) {
        if (atk === 'fan') fan(a, g, st === 1 ? 3 : 5);
        else if (atk === 'ring') {
          ringShots(g, a.x + a.w / 2, a.y + a.h / 2, st === 3 ? 10 : 8, 50, { dmg: 1, life: 2.6, offset: g.rand() * Math.PI });
          g.sfx.push('burst');
        } else if (atk === 'summon') {
          const m = g.spawn('enemy', a.x + a.w / 2 - 6, a.y + a.h + 2, { kind: 'd08_phase_mite' });
          m.stun = 0.6;
          g.sfx.push('emerge');
        }
        a.d.next = st === 1 ? 2.2 : st === 2 ? 1.7 : 1.3;
        go(a, 'idle');
      }
      return;
    }
    if (a.state === 'tear') {
      // Two crossing bands through the spot where the player stood.
      if (a.t > TEAR_WARN && a.t <= TEAR_WARN + TEAR_LIVE) {
        const b = bounds(a, g);
        touch(g, b.x, Number(a.d.cy) - TEAR_W / 2, b.w, TEAR_W, 2);
        touch(g, Number(a.d.cx) - TEAR_W / 2, b.y, TEAR_W, b.h, 2);
      } else if (a.t > TEAR_WARN + TEAR_LIVE) {
        a.d.next = 1.4;
        go(a, 'idle');
      }
      return;
    }

    // Idle: hover around the player at arm's length, then pick an attack.
    a.d.wp = Number(a.d.wp) - dt;
    const b = bounds(a, g);
    if (Number(a.d.wp) <= 0) {
      a.d.wp = 2.4;
      const ang = g.rand() * Math.PI * 2;
      a.d.tx = Math.max(b.x, Math.min(b.x + b.w - a.w, g.p.x + PLAYER.hitboxW / 2 + Math.cos(ang) * 50 - a.w / 2));
      a.d.ty = Math.max(b.y, Math.min(b.y + b.h - a.h, g.p.y + PLAYER.hitboxH / 2 + Math.sin(ang) * 50 - a.h / 2));
    }
    const dx = Number(a.d.tx) - a.x;
    const dy = Number(a.d.ty) - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const sp = (st === 1 ? 26 : st === 2 ? 32 : 40) * dt;
      g.move(a, (dx / dist) * Math.min(sp, dist), (dy / dist) * Math.min(sp, dist), 'fly', a);
    }
    a.d.next = Number(a.d.next) - dt;
    if (Number(a.d.next) > 0) return;
    // Each stage opens with its own move, so even a short fight shows all of them.
    if (a.d.stg !== st) {
      a.d.stg = st;
      a.d.n = 0;
    }
    const n = Number(a.d.n);
    a.d.n = n + 1;
    let atk = 'fan';
    if (st === 2) atk = n % 3 === 0 ? 'ring' : n % 3 === 1 && minions(a, g) < 2 ? 'summon' : 'fan';
    else if (st === 3) atk = n % 3 === 0 ? 'tear' : n % 3 === 1 ? 'ring' : 'fan';
    if (atk === 'tear') {
      a.d.cx = g.p.x + PLAYER.hitboxW / 2;
      a.d.cy = g.p.y + PLAYER.hitboxH / 2;
      go(a, 'tear');
      g.sfx.push('power');
    } else {
      a.d.atk = atk;
      go(a, 'wind');
    }
  },
  hit(a, g) {
    if (open(a, g)) {
      // One shift is worth `SHIFT_CAP` damage: struck that often in the middle of a wind-up, it braces and finishes the attack before it slips.
      if (Number(a.d.mark) - a.hp < SHIFT_CAP) return false;
      g.sfx.push('clang');
      if (Number(a.d.msg ?? 0) <= g.time) {
        a.d.msg = g.time + 0.8;
        g.pop(a.x + a.w / 2, a.y - 8, 'text', '#9fd3e6', 'GUARD');
      }
      return true;
    }
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#65b7bc');
    if (!same(a, g) && a.state !== 'sleep' && Number(a.d.msg ?? 0) <= g.time) {
      a.d.msg = g.time + 0.8;
      g.pop(a.x + a.w / 2, a.y - 6, 'text', '#c77dff', 'OUT OF PHASE');
    }
    return true;
  },
  spell(a, g, spell) {
    // A Rift cast close by, landing in its world, staggers it briefly.
    if (spell === 'rift' && open(a, g) && a.state === 'idle') a.d.stag = g.time + 0.6;
  },
  draw(a, g, d) {
    const x = a.x + a.w / 2 - SIZE / 2;
    const y = a.y + a.h / 2 - SIZE / 2;
    if (a.state === 'tear') {
      const b = bounds(a, g);
      const live = a.t > TEAR_WARN;
      const alpha = live ? 0.75 : 0.15 + 0.25 * (Math.floor(g.time * 10) % 2);
      const color = live ? '#e8e4d8' : '#c77dff';
      d.rect(b.x, Number(a.d.cy) - TEAR_W / 2, b.w, TEAR_W, color, alpha);
      d.rect(Number(a.d.cx) - TEAR_W / 2, b.y, TEAR_W, b.h, color, alpha);
      // Hard edges, so the warning bands stand out from the pale floor.
      const edge = live ? '#ffffff' : Math.floor(g.time * 10) % 2 ? '#c77dff' : '#5b2a86';
      d.rect(b.x, Number(a.d.cy) - TEAR_W / 2, b.w, 1, edge);
      d.rect(b.x, Number(a.d.cy) + TEAR_W / 2 - 1, b.w, 1, edge);
      d.rect(Number(a.d.cx) - TEAR_W / 2, b.y, 1, b.h, edge);
      d.rect(Number(a.d.cx) + TEAR_W / 2 - 1, b.y, 1, b.h, edge);
    }
    if (a.state === 'slip') {
      // Flicker between solid and outline while it slips away.
      const f = Math.floor(g.time * 14) % 2 === 0 ? 2 : 0;
      d.sprite(SPR, f, x, y, {});
      return;
    }
    const warn = (a.state === 'wind' || a.state === 'tear') && Math.floor(g.time * 10) % 2 === 0;
    if (a.frame === 2) d.sprite(warn ? WARN : SPR, warn ? 0 : 2, x, y);
    else if (warn && a.flash <= 0) d.sprite(WARN, 1, x, y);
    else d.sprite(SPR, a.frame, x, y, { flash: a.flash > 0 });
  },
});
