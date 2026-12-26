// Behaviours for every placeable entity type. These are the reusable
// building blocks of puzzles, towns and combat; maps only supply data.

import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import { getTileId, TERRAIN } from '../core/mapFormat';
import { isRelicAvailable } from '../core/progression';
import { aim, BOSSES, inView } from './bossapi';
import { ENEMIES, specIcon } from './data';
import { overlap, type Game } from './game';
import { doorSprite, flagsOf, obstacleSprite } from './looks';
import { openingStage } from './opening';
import { SPELL_ANIM, spellHitFrame } from '../platform/art/spellanim';
import { maxHp } from './save';
import type { Actor, Behavior, Hit } from './types';

export const BEHAVIORS: Record<string, Behavior> = {};

const pc = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });
const onPlayer = (a: Actor, g: Game): boolean => overlap(a.x, a.y, a.w, a.h, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
const num = (a: Actor, k: string, d = 0): number => Number(a.props[k] ?? d) || d;
const key = (a: Actor, g: Game, prefix: string): string => `${prefix}.${g.map.id}.${a.id}`;

/** The colour of each spell, for the motes a thing gives off when the wrong blow lands on it. */
const MOTE: Record<string, string> = { flame: '#f1863a', frost: '#a9dcef', telekinesis: '#a06be8', gale: '#a9e6bc', lightning: '#f6d72f', revelation: '#ffb8d8', blink: '#4fe0f0', rift: '#d0389a' };
const SOFT = new Set(['roots', 'web', 'fog', 'steam']);

/**
 * What a thing answers to a blow that does nothing for it: it shivers, and it
 * rings, hisses or sheds a little of what it is made of. `own` is the spell it
 * is waiting for. (Spells that wash over a whole area are not aimed at anything
 * and get no answer.)
 */
function answer(a: Actor, g: Game, spell: string | null, own: string): void {
  if (spell === 'revelation' || spell === 'rift' || spell === 'blink' || spell === own) return;
  if (g.time - Number(a.d.wob ?? -9) < 0.3) return;
  a.d.wob = g.time;
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  const soft = a.type === 'obstacle' && SOFT.has(str(a, 'kind') || 'roots');
  if ((spell === 'flame' && !soft) || (spell === 'frost' && own === 'flame' && a.d.lit === true)) {
    g.play('fx:steam', cx, cy, 0.4);
    g.sfx.push('dodge');
  } else if (soft) g.sfx.push('step');
  else {
    g.play('fx:clank', cx, cy, 0.25);
    g.sfx.push('clang');
  }
  if (own !== '') for (let i = 0; i < 3; i++) g.pop(cx, cy, 'spark', MOTE[own] ?? '#e6dcc4');
}

/** The right spell has landed. */
const took = (a: Actor, g: Game, spell: string): void => g.play(`fx:${spell}`, a.x + a.w / 2, a.y + a.h / 2);

// ------------------------------------------------------------------ story
BEHAVIORS.sign = {
  init(a, g) {
    a.solid = true;
    // A sign placed on bare floor still needs to be seen: draw a post
    // unless the map already has an object tile (plaque, statue...) there.
    // (A hidden one is not drawn until it is revealed, but it needs a post too.)
    if (a.ent && getTileId(g.map, 'objects', a.ent.x, a.ent.y) === null) a.sprite = 'sign_post';
  },
  interact(a, g) {
    g.say('', str(a, 'text'));
    return true;
  },
};

BEHAVIORS.npc = {
  init(a) {
    a.solid = true;
    // As wide as the sprite (a full tile), so the hero standing beside a villager does not overlap him.
    a.w = TILE;
    a.y += 4;
    a.h = 12;
    a.homeX = a.x;
    a.homeY = a.y;
    a.sprite = `hum:${str(a, 'look') || 'villager'}`;
    const f = str(a, 'facing');
    a.facing = f === 'up' || f === 'left' || f === 'right' ? f : 'down';
  },
  update(a, g, dt) {
    a.d.step = 0;
    if (a.props.wander !== true || a.d.scripted) return;
    // Amble around near home.
    if (a.t > Number(a.d.next ?? 0)) {
      a.d.next = a.t + 1 + g.rand() * 2.5;
      const dirs = ['up', 'down', 'left', 'right', '', ''] as const;
      a.d.dir = dirs[Math.floor(g.rand() * dirs.length)]!;
    }
    const dir = String(a.d.dir ?? '');
    if (dir === '') return;
    const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir as 'up']!;
    const nx = a.x + v[0]! * 18 * dt;
    const ny = a.y + v[1]! * 18 * dt;
    if (Math.abs(nx - a.homeX) > 26 || Math.abs(ny - a.homeY) > 26 || g.blocked(nx, ny, a.w, a.h, 'ground', a) || overlap(nx - 2, ny - 2, a.w + 4, a.h + 4, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH)) {
      a.d.dir = '';
      return;
    }
    a.x = nx;
    a.y = ny;
    a.facing = dir as 'up';
    a.d.step = 1;
  },
  interact(a, g) {
    const c = pc(g);
    const dx = c.x - (a.x + a.w / 2);
    const dy = c.y - (a.y + a.h / 2);
    a.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    const script = str(a, 'script');
    if (script !== '') g.run(script);
    else g.say(str(a, 'name'), str(a, 'text') || '...');
    return true;
  },
};

// ------------------------------------------------------------------ items
BEHAVIORS.chest = {
  init(a, g) {
    a.solid = true;
    a.sprite = a.props.big === true ? 'bigchest' : 'chest';
    a.frame = g.flags.has(key(a, g, 'got')) ? 1 : 0;
  },
  interact(a, g) {
    if (a.frame === 1) return false;
    const text = g.grant(str(a, 'item'), key(a, g, 'got'));
    a.frame = 1;
    g.sfx.push('chest');
    if (text) g.announce(str(a, 'item'), text);
    return true;
  },
};

BEHAVIORS.pickup = {
  init(a, g) {
    if (g.flags.has(key(a, g, 'got'))) a.remove = true;
    a.sprite = specIcon(str(a, 'item'));
    a.x += 3;
    a.y += 3;
    a.w = a.h = 10;
  },
  update(a, g) {
    if (!onPlayer(a, g)) return;
    const text = g.grant(str(a, 'item'), key(a, g, 'got'));
    a.remove = true;
    if (text) g.say('', text);
  },
};

/** Temporary drop from a defeated enemy (hearts, crowns). */
BEHAVIORS.drop = {
  init(a) {
    a.w = a.h = 8;
    a.sprite = specIcon(str(a, 'item'));
  },
  update(a, g) {
    const c = pc(g);
    const d = Math.hypot(c.x - a.x - 4, c.y - a.y - 4);
    const reach = 14 + g.ring('magnet');
    if (d < reach && d > 1) {
      a.x += ((c.x - a.x - 4) / d) * 2;
      a.y += ((c.y - a.y - 4) / d) * 2;
    }
    if (onPlayer(a, g)) {
      g.grant(str(a, 'item'));
      a.remove = true;
    } else if (a.t > 9) a.remove = true;
  },
};

BEHAVIORS.relic = {
  init(a, g) {
    a.sprite = 'relic';
    // Not even the empty pedestal shows before the guardian falls (`hid`: not drawn).
    a.d.hid = g.save.progress.dungeons[str(a, 'dungeon')]?.bossDefeated !== true;
  },
  update(a, g) {
    const d = str(a, 'dungeon');
    a.d.hid = g.save.progress.dungeons[d]?.bossDefeated !== true;
    a.d.shown = isRelicAvailable(g.save.progress, d);
    a.frame = a.d.shown ? 1 : 0;
    if (a.d.shown && onPlayer(a, g)) g.takeRelic(d);
  },
  interact(a, g) {
    if (!a.d.shown) return false;
    g.takeRelic(str(a, 'dungeon'));
    return true;
  },
};

// ----------------------------------------------------------------- puzzle
/** What every door says that opens by something other than a key. The picture on it shows by what (see doorSprite in looks.ts). */
export const SHUT = "It won't open.";

BEHAVIORS.door = {
  init(a, g) {
    a.sprite = `door:${str(a, 'lock') || 'key'}`;
    a.solid = true;
    a.d.open = g.flags.has(key(a, g, 'open'));
    if (str(a, 'lock') === 'cond') a.d.art = doorSprite(a, g);
  },
  update(a, g) {
    const lock = str(a, 'lock') || 'key';
    let open = a.d.open === true;
    if (lock === 'cond') open = g.cond(a.props.cond);
    else if (lock === 'shutter') {
      const want = g.hostiles(a.room) > 0 && g.room?.id === a.room && g.roomT > 0.6;
      // Never slam shut on top of the player.
      open = !want || (!a.solid && onPlayer(a, g));
    }
    if (open !== !a.solid) {
      g.sfx.push(open ? 'open' : 'shut');
      // (Not for a door that stands open already when the map is entered.)
      if (open && a.t > 0.1) a.d.openAt = g.time;
    }
    a.solid = !open;
    a.frame = open ? 1 : 0;
  },
  interact(a, g) {
    if (!a.solid) return false;
    const lock = str(a, 'lock') || 'key';
    const d = g.dungeonId;
    // A door may carry its own words (`text`, or `message`).
    const own = str(a, 'text') || str(a, 'message');
    if (lock === 'key') {
      if ((g.save.keys[d] ?? 0) > 0) {
        g.save.keys[d]! -= 1;
        a.d.open = true;
        g.setFlag(key(a, g, 'open'));
        g.sfx.push('unlock');
      } else g.say('', own || "It's locked. There's a small keyhole.");
    } else if (lock === 'boss') {
      if (g.flags.has(`bosskey.${d}`)) {
        a.d.open = true;
        g.setFlag(key(a, g, 'open'));
        g.sfx.push('unlock');
      } else g.say('', own || "It's locked. The keyhole is as big as your hand.");
    } else if (lock === 'shutter') g.say('', "It won't open. Something in here is still moving.");
    else g.say('', own || SHUT);
    return true;
  },
  hit(a, g, hit) {
    if (!a.solid) return;
    if (hit.spell !== null && LURE.some(([device, spell]) => spell === hit.spell && String(a.d.art).includes(device))) return lure(a, g, hit.spell);
    answer(a, g, hit.spell, '');
  },
};

/** The spell that works each device a door may have a picture of. */
const LURE = [['conduit', 'lightning'], ['turbine', 'gale'], ['torch', 'flame']] as const;

/**
 * The right spell, on the door instead of on the thing that works it. Its emblem catches for a moment
 * and dies again, and what was left of it runs back along the wire, the way it ought to have come.
 */
function lure(a: Actor, g: Game, spell: string): void {
  if (g.time - Number(a.d.lure ?? -9) < 0.7) return;
  a.d.lure = g.time;
  took(a, g, spell);
  g.sfx.push('power');
  const from = { x: a.x / TILE, y: a.y / TILE };
  for (const w of g.wires) {
    if (spell !== 'lightning' || !flagsOf(a.props.cond).includes(w.flag) || g.flag(w.flag)) continue;
    const near = w.cells.map((c) => ({ c, d: Math.abs(c.x - from.x) + Math.abs(c.y - from.y) })).sort((m, n) => m.d - n.d);
    if (near.length === 0 || near[0]!.d > 2) continue;
    for (const { c, d } of near) if (d < 14) g.fx.push({ kind: 'spark', x: c.x * TILE + 8, y: c.y * TILE + 8, t: 0 - 0.15 - d * 0.045, life: 0.3, vx: 0, vy: 0, color: MOTE.lightning! });
  }
}

/** Do something to the thing behind a `doorback` as if it stood on this side. */
function through<T>(a: Actor, act: (t: Actor) => T): T {
  const t = a.twin!;
  const { x, y } = t;
  t.x = a.x;
  t.y = a.y;
  try {
    return act(t);
  } finally {
    t.x = x;
    t.y = y;
  }
}

/** The other side of a door or obstacle in a doorway (see doorbacks in game.ts). It is whatever that is. */
BEHAVIORS.doorback = {
  update(a, g) {
    const t = a.twin;
    if (!t || t.remove) {
      a.solid = false;
      a.remove = true;
      return;
    }
    const shut = t.solid && !t.off && !t.dead;
    a.solid = shut && (a.solid || !onPlayer(a, g));
  },
  interact(a, g) {
    return a.solid && a.twin ? (BEHAVIORS[a.twin.type]?.interact?.(a.twin, g) ?? false) : false;
  },
  spell(a, g, spell) {
    if (a.solid && a.twin && !a.twin.remove) through(a, (t) => BEHAVIORS[t.type]?.spell?.(t, g, spell));
  },
  hit(a, g, hit) {
    if (a.solid && a.twin && !a.twin.remove) through(a, (t) => BEHAVIORS[t.type]?.hit?.(t, g, hit));
    return true;
  },
};

BEHAVIORS.switch = {
  init(a) {
    a.solid = true;
    a.sprite = 'switch';
  },
  update(a, g) {
    a.frame = g.flag(str(a, 'flag')) ? 1 : 0;
  },
  hit(a, g) {
    if (a.t < 0.3) return true;
    a.t = 0;
    const f = str(a, 'flag');
    g.setFlag(f, a.props.once === true ? true : !g.flag(f));
    g.sfx.push('switch');
    return true;
  },
};

BEHAVIORS.plate = {
  init(a) {
    a.layer = 'floor';
    a.sprite = 'plate';
  },
  update(a, g) {
    const c = pc(g);
    // A `blockOnly` plate ignores the hero's weight: only a block presses it.
    let down = a.props.blockOnly !== true && c.x >= a.x && c.x < a.x + a.w && c.y >= a.y && c.y < a.y + a.h;
    if (!down) down = g.actors.some((b) => b.type === 'block' && !b.off && Math.abs(b.x - a.x) < 6 && Math.abs(b.y - a.y) < 6);
    const f = str(a, 'flag');
    if (down && !g.flag(f)) g.sfx.push('switch');
    if (down) g.setFlag(f, true);
    else if (a.props.latch !== true) g.setFlag(f, false);
    a.frame = g.flag(f) ? 1 : 0;
  },
};

BEHAVIORS.block = {
  init(a) {
    a.solid = true;
    a.sprite = a.props.heavy === true ? 'block_heavy' : 'block';
  },
  update(a, g, dt) {
    if (!a.d.moving) return;
    const tx = Number(a.d.tx);
    const ty = Number(a.d.ty);
    const step = 110 * dt;
    a.x += Math.max(-step, Math.min(step, tx - a.x));
    a.y += Math.max(-step, Math.min(step, ty - a.y));
    if (a.x !== tx || a.y !== ty) return;
    a.d.moving = false;
    if (a.props.heavy !== true) return;
    a.d.landed = g.time;
    g.sfx.push('shut');
  },
  hit(a, g, hit) {
    // (An ordinary block is only a stone.)
    if (a.props.heavy === true) answer(a, g, hit.spell, 'telekinesis');
  },
};

BEHAVIORS.torch = {
  init(a) {
    a.solid = true;
    a.sprite = 'torch';
    a.d.lit = a.props.lit === true;
  },
  update(a, g, dt) {
    if (a.d.lit && num(a, 'timer') > 0 && a.props.lit !== true) {
      a.d.left = Number(a.d.left ?? 0) - dt;
      if (Number(a.d.left) <= 0) {
        a.d.lit = false;
        const f = str(a, 'flag');
        if (f.startsWith('t.')) g.setFlag(f, false);
      }
    }
    a.frame = a.d.lit ? 1 + (Math.floor(g.time * 6) % 2) : 0;
  },
  spell(a, g, spell) {
    if (a.d.lit ? spell === 'frost' : spell !== 'flame') answer(a, g, spell, 'flame');
    if (spell === 'frost' && a.props.lit !== true) a.d.lit = false;
    if (spell !== 'flame' || a.d.lit) return;
    took(a, g, spell);
    a.d.lit = true;
    a.d.left = num(a, 'timer');
    g.sfx.push('ignite');
    const f = str(a, 'flag');
    if (f !== '' && g.actors.every((o) => o.type !== 'torch' || str(o, 'flag') !== f || o.d.lit)) g.setFlag(f, true);
  },
  hit(a, g, hit) {
    if (hit.spell === null) answer(a, g, null, 'flame');
    return true;
  },
};

BEHAVIORS.obstacle = {
  init(a, g) {
    a.solid = true;
    a.sprite = obstacleSprite(a);
    if (!g.flags.has(key(a, g, 'gone'))) return;
    a.remove = true;
    const left = SPELL_ANIM[a.sprite]?.leaves;
    if (left) g.spawn('mark', a.x, a.y, { sprite: left });
  },
  spell(a, g, spell) {
    if (a.dead || a.remove) return;
    const weak = str(a, 'weak') || 'flame';
    if (spell !== weak) return answer(a, g, spell, weak);
    a.remove = true;
    a.solid = false;
    if (a.props.respawn !== true) g.setFlag(key(a, g, 'gone'));
    g.sfx.push('burn');
    took(a, g, spell);
    // The way is clear at once; what is left of it plays out where it stood.
    const s = g.spawn('spent', a.x, a.y);
    s.sprite = a.sprite;
    s.d.at = g.time;
    s.d.flip = weak === 'gale' && g.p.facing === 'left';
  },
  hit(a, g, hit) {
    if (hit.spell === null) answer(a, g, null, str(a, 'weak') || 'flame');
    return true;
  },
  interact(a, g) {
    // What the hero sees and feels, never what to do about it.
    const seen: Record<string, string> = {
      flame: "Thick roots. They're bone dry.",
      frost: "The water's far too fast to swim.",
      telekinesis: "It's too heavy to push. It didn't even wobble.",
      gale: "Fog. You can't see where to put your feet.",
      lightning: 'It buzzes, and it pushes your hand away.',
      revelation: 'It looks like a wall. Your hand goes cold when you touch it.',
      blink: "You can see the other side, but you can't get through.",
      rift: "It's here, but it looks thin. You can nearly see past it.",
    };
    g.say('', seen[str(a, 'weak') || 'flame'] ?? "You can't get past.");
    return true;
  },
};

/** What an obstacle leaves behind: it burns, blows away or crumbles, and may leave a mark on the floor. */
BEHAVIORS.spent = {
  update(a, g) {
    if (spellHitFrame(a.sprite, g.time - Number(a.d.at)) >= 0) return;
    a.remove = true;
    const left = SPELL_ANIM[a.sprite]?.leaves;
    if (left) g.spawn('mark', a.x, a.y, { sprite: left });
  },
};

/** A mark on the floor: the twin marks of a gap, footprints that stop, ash. Only ever something to look at. */
BEHAVIORS.mark = {
  init(a) {
    a.layer = 'floor';
    a.sprite = str(a, 'sprite') || 'blink:mark';
  },
};

function timedFlag(spellId: string, sprite: string): Behavior {
  return {
    init(a) {
      a.solid = true;
      a.sprite = sprite;
    },
    update(a, g, dt) {
      const f = str(a, 'flag');
      // Only the device that was struck runs the timer, so several timed
      // devices can share one flag without cancelling each other.
      if (a.d.mine && g.flag(f) && num(a, 'timer') > 0) {
        a.d.left = Number(a.d.left ?? 0) - dt;
        if (Number(a.d.left) <= 0) {
          a.d.mine = false;
          g.setFlag(f, false);
        }
      }
      if (!g.flag(f)) a.d.mine = false;
      a.frame = g.flag(f) ? 1 + (Math.floor(g.time * 8) % 2) : 0;
    },
    spell(a, g, spell) {
      if (spell !== spellId) return answer(a, g, spell, spellId);
      took(a, g, spell);
      a.d.left = num(a, 'timer');
      a.d.mine = true;
      if (!g.flag(str(a, 'flag'))) g.sfx.push('power');
      g.setFlag(str(a, 'flag'), true);
    },
    hit(a, g, hit) {
      if (hit.spell === null) answer(a, g, null, spellId);
      return true;
    },
  };
}
BEHAVIORS.turbine = timedFlag('gale', 'turbine');
BEHAVIORS.conduit = timedFlag('lightning', 'conduit');

BEHAVIORS.mechanism = {
  init(a) {
    a.sprite = `mech:${str(a, 'kind') || 'jet'}`;
    a.layer = 'floor';
  },
  update(a, g, dt) {
    a.frozen = Math.max(0, a.frozen - dt);
    const f = str(a, 'flag');
    if (f !== '') g.setFlag(f, a.frozen > 0);
    const jet = (str(a, 'kind') || 'jet') === 'jet';
    const on = a.frozen <= 0 && (!jet || (g.time + (a.homeX + a.homeY) * 0.01) % 3 < 1.8);
    a.d.on = on;
    a.frame = a.frozen > 0 ? 3 : on ? 1 + (Math.floor(g.time * 8) % 2) : 0;
    if (on && overlap(a.x + 2, a.y + 2, a.w - 4, a.h - 4, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH)) g.hurt(num(a, 'damage', 2), a.x + a.w / 2, a.y + a.h / 2);
  },
  spell(a, g, spell) {
    if (spell === 'frost') {
      a.frozen = 6;
      took(a, g, spell);
      g.sfx.push('freeze');
    } else if (a.d.on) answer(a, g, spell, 'frost');
  },
  hit(a, g, hit) {
    if (hit.spell === null && a.d.on) answer(a, g, null, 'frost');
  },
};

BEHAVIORS.patch = {
  init(a) {
    a.layer = 'floor';
  },
};

/**
 * Put a raft back at rest: at its mooring, or (`boarded`) where the hero last
 * stepped onto it, so that falling off never leaves it out of reach.
 */
export function resetRaft(a: Actor, boarded = false): void {
  a.x = boarded && typeof a.d.bx === 'number' ? a.d.bx : a.homeX;
  a.y = boarded && typeof a.d.by === 'number' ? a.d.by : a.homeY;
  a.d.vx = 0;
  a.d.vy = 0;
}

BEHAVIORS.raft = {
  init(a) {
    a.layer = 'floor';
    a.sprite = 'raft';
  },
  update(a, g, dt) {
    const vx = Number(a.d.vx ?? 0);
    const vy = Number(a.d.vy ?? 0);
    const riding = pc(g).x >= a.x && pc(g).x < a.x + a.w && pc(g).y >= a.y && pc(g).y < a.y + a.h;
    // Remember where the hero stepped aboard (see resetRaft).
    if (riding && a.d.ridden !== true) {
      a.d.bx = a.x;
      a.d.by = a.y;
    }
    a.d.ridden = riding;
    if (vx === 0 && vy === 0) return;
    const step = 70 * dt;
    // Look at the cell the leading edge is entering.
    const lx = a.x + a.w / 2 + vx * (a.w / 2 + step);
    const ly = a.y + a.h / 2 + vy * (a.h / 2 + step);
    const k = g.terrainAtPx(lx, ly);
    const sails = k === TERRAIN.pit || k === TERRAIN.deep || k === TERRAIN.current || k === TERRAIN.lava || k === TERRAIN.poison;
    if (!sails) {
      a.x = Math.round(a.x / TILE) * TILE;
      a.y = Math.round(a.y / TILE) * TILE;
      a.d.vx = 0;
      a.d.vy = 0;
      return;
    }
    a.x += vx * step;
    a.y += vy * step;
    if (riding) {
      g.p.x += vx * step;
      g.p.y += vy * step;
    }
  },
};

// ------------------------------------------------------------------ world
BEHAVIORS.waystone = {
  init(a, g) {
    a.solid = true;
    a.sprite = 'waystone';
    a.frame = g.flags.has(`ws.${a.id}`) ? 1 : 0;
  },
  interact(a, g) {
    if (!g.flags.has(`ws.${a.id}`)) {
      const first = ![...g.flags].some((f) => f.startsWith('ws.'));
      g.setFlag(`ws.${a.id}`);
      a.frame = 1;
      warm(a, g);
      g.sfx.push('relic');
      g.say('', `The ${str(a, 'name')} waystone lights up.${first ? " Touch it again to travel to any other one you've lit." : ''}`);
      return true;
    }
    warm(a, g);
    g.ui.open('waystone', a.id);
    return true;
  },
};

/** A hand on a lit waystone: whatever hurt, stops hurting. */
function warm(a: Actor, g: Game): void {
  if (g.save.hp >= maxHp(g.save)) return;
  g.save.hp = maxHp(g.save);
  g.requestSave();
  g.sfx.push('heal');
  for (let i = 0; i < 12; i++) g.fx.push({ kind: 'light', x: g.p.x + 5 + (g.rand() - 0.5) * 14, y: g.p.y + 4 - g.rand() * 10, t: 0, life: 0.6 + g.rand() * 0.6, vx: 0, vy: -12 - g.rand() * 10, color: i % 2 ? '#8ab4ff' : '#ff9ab0' });
  g.pop(a.x + 8, a.y + 4, 'ring', '#8ab4ff');
}

BEHAVIORS.poi = {};

BEHAVIORS.fishing = {
  init(a) {
    a.sprite = 'fishing';
    a.layer = 'floor';
  },
  update(a, g) {
    a.frame = Math.floor(g.time * 3) % 2;
    // Now and then something jumps: that is where the fish are. (Often, on the morning he is looking for the place.)
    const quick = a.id === 'fishing_breach' && openingStage(g) !== null;
    if (a.t < Number(a.d.jump ?? 1)) return;
    a.d.jump = a.t + (quick ? 1.6 : 3.5) + g.rand() * (quick ? 1 : 4);
    if (!onScreen(a, g)) return;
    const x = a.x + 8 + (g.rand() - 0.5) * 8;
    g.fx.push({ kind: 'sprite', sprite: 'fx:fishjump', x, y: a.y + 2, t: 0, life: 0.55, vx: 0, vy: 0, color: '' });
    for (let i = 0; i < 6; i++) g.pop(x, a.y + 8, 'splash', i % 2 ? '#ffffff' : '#abdcd8');
    if (quick && g.first === null) g.sfx.push('splash');
  },
  interact(a, g) {
    // The first cast of the opening is a scene of its own (it cannot be lost).
    g.ui.open('fishing', a.id === 'fishing_breach' && openingStage(g) === 'lake' ? 'opening' : str(a, 'table') || 'common');
    return true;
  },
};

BEHAVIORS.rest = {
  init(a) {
    a.solid = true;
    a.sprite = 'rest';
  },
  update(a, g) {
    a.frame = Math.floor(g.time * 6) % 2;
  },
  interact(_a, g) {
    g.save.hp = maxHp(g.save);
    // Falling in battle on this map returns the hero here.
    g.restAt = { map: g.map.id, x: g.p.x, y: g.p.y };
    g.requestSave();
    g.sfx.push('item');
    g.say('', 'You sit by the fire for a while. Your hearts are full again.');
    return true;
  },
};

// ---------------------------------------------------------------- enemies
const onScreen = (a: Actor, g: Game): boolean => a.x + a.w > g.cam.x + 2 && a.x < g.cam.x + VIEW_W - 2 && a.y + a.h > g.cam.y + 2 && a.y < g.cam.y + VIEW_H - 2;

function enemyHit(a: Actor, g: Game, hit: Hit): boolean {
  const def = a.def;
  if (!def) return false;
  if (a.d.hid) return true;
  if (def.ghost && g.revealT <= 0) return true;
  const clang = (): boolean => {
    g.sfx.push('clang');
    if (g.time - Number(a.d.rang ?? -9) > 0.2) {
      a.d.rang = g.time;
      g.play(hit.spell === 'flame' ? 'fx:steam' : 'fx:clank', a.x + a.w / 2, a.y + a.h / 2, 0.25);
    }
    return true;
  };
  if (def.riftShield && g.phase === 'a') return clang();
  if (hit.spell && def.immune?.includes(hit.spell)) return clang();
  if (def.armor) {
    if (hit.spell === def.armor) {
      a.d.bare = g.time + 5;
      a.stun = Math.max(a.stun, 1.2);
      // The coat comes off (see the :bare sprites).
      took(a, g, hit.spell);
      for (let i = 0; i < 8; i++) g.pop(a.x + a.w / 2, a.y + a.h / 2, 'spark', MOTE[hit.spell] ?? '#ffe066');
    }
    if (Number(a.d.bare ?? 0) < g.time) return clang();
  }
  if (hit.spell && def.weak?.includes(hit.spell)) {
    if (a.inv <= 0) g.damage(a, hit.dmg * 2, hit.kx, hit.ky);
    return true;
  }
  return false;
}

BEHAVIORS.enemy = {
  init(a, g) {
    const def = ENEMIES[str(a, 'kind')] ?? null;
    a.def = def;
    a.team = 'enemy';
    a.sprite = `en:${str(a, 'kind')}`;
    const [w, h] = def?.size ?? [12, 12];
    a.w = w;
    a.h = h;
    if (a.ent) {
      a.x = a.homeX = a.ent.x * TILE + (TILE - w) / 2;
      a.y = a.homeY = a.ent.y * TILE + (TILE - h) / 2;
    }
    a.hp = a.maxHp = def?.hp ?? 2;
    a.state = 'idle';
    a.t = g.rand() * 2;
    a.frozen = a.stun = a.burn = a.kx = a.ky = 0;
    a.d = { hid: def?.ai === 'ambush' };
    if (!def || (str(a, 'flag') !== '' && g.flags.has(str(a, 'flag')))) a.dead = true;
  },
  hit: enemyHit,
  spell(a, g, spell) {
    const def = a.def;
    if (!def || a.d.hid) return;
    if (spell === 'frost' && def.freezable !== false) {
      a.frozen = 3;
      g.sfx.push('freeze');
    } else if (spell === 'flame') {
      a.frozen = 0;
      a.burn = 2;
    }
  },
  update(a, g, dt) {
    const def = a.def;
    if (!def) return;
    const mover = def.flying ? 'fly' : def.swims ? 'swim' : 'ground';
    if (a.kx !== 0 || a.ky !== 0) {
      g.move(a, a.kx * dt, a.ky * dt, mover, a);
      a.kx *= 0.82;
      a.ky *= 0.82;
      if (Math.abs(a.kx) + Math.abs(a.ky) < 6) a.kx = a.ky = 0;
    }
    if (a.burn > 0) {
      a.burn -= dt;
      a.d.bt = Number(a.d.bt ?? 0) + dt;
      if (Number(a.d.bt) > 0.5) {
        a.d.bt = 0;
        g.pop(a.x + a.w / 2, a.y, 'flame', '#f1a64e');
        a.hp -= 0.5;
        if (a.hp <= 0) return g.kill(a);
      }
    }
    if (a.frozen > 0) {
      a.frozen -= dt;
      a.t -= dt;
      return;
    }
    if (a.stun > 0) {
      a.stun -= dt;
      a.t -= dt;
      return;
    }
    const to = aim(a, g);
    const sight = (def.sight ?? 80) * (1 - g.ring('shadows'));
    const sees = to.dist < sight && !g.p.hidden;
    const walk = (vx: number, vy: number, speed: number): { hitX: boolean; hitY: boolean } => {
      if (Math.abs(vx) > Math.abs(vy)) a.facing = vx < 0 ? 'left' : 'right';
      else if (vy !== 0) a.facing = vy < 0 ? 'up' : 'down';
      return g.move(a, vx * speed * dt, vy * speed * dt, mover, a);
    };
    const wander = (speed: number): void => {
      if (a.t > Number(a.d.next ?? 0)) {
        a.d.next = a.t + 0.6 + g.rand() * 1.4;
        const ang = g.rand() * Math.PI * 2;
        const still = g.rand() < 0.3;
        a.d.wx = still ? 0 : Math.cos(ang);
        a.d.wy = still ? 0 : Math.sin(ang);
      }
      const r = walk(Number(a.d.wx ?? 0), Number(a.d.wy ?? 0), speed);
      if (r.hitX) a.d.wx = -Number(a.d.wx);
      if (r.hitY) a.d.wy = -Number(a.d.wy);
    };
    const set = (s: string): void => {
      a.state = s;
      a.t = 0;
      a.d.next = 0;
    };
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;

    switch (def.ai) {
      case 'wander':
        wander(def.speed);
        break;
      case 'erratic':
        if (a.t > Number(a.d.next ?? 0)) {
          a.d.next = a.t + 0.25 + g.rand() * 0.3;
          const ang = sees && g.rand() < 0.5 ? Math.atan2(to.y, to.x) + (g.rand() - 0.5) : g.rand() * Math.PI * 2;
          a.d.wx = Math.cos(ang);
          a.d.wy = Math.sin(ang);
        }
        walk(Number(a.d.wx ?? 0), Number(a.d.wy ?? 0), def.speed);
        break;
      case 'chase':
        if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.5);
        break;
      case 'ambush':
        if (a.d.hid) {
          if (to.dist < 40) {
            a.d.hid = false;
            set('windup');
            g.sfx.push('emerge');
          }
        } else if (a.state === 'windup') {
          if (a.t > 0.4) set('idle');
        } else if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.5);
        break;
      case 'lunge':
        if (a.state === 'windup') {
          if (a.t > 0.45) {
            a.d.lx = to.x;
            a.d.ly = to.y;
            set('lunge');
          }
        } else if (a.state === 'lunge') {
          const r = walk(Number(a.d.lx), Number(a.d.ly), def.speed * 3.2);
          if (a.t > 0.3 || r.hitX || r.hitY) set('rest');
        } else if (a.state === 'rest') {
          if (a.t > 0.7) set('idle');
        } else if (sees && to.dist < 44) set('windup');
        else if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.5);
        break;
      case 'charger':
        if (a.state === 'windup') {
          if (a.t > (def.windup ?? 0.5)) set('lunge');
        } else if (a.state === 'lunge') {
          const r = walk(Number(a.d.lx), Number(a.d.ly), def.speed * 3);
          if (r.hitX || r.hitY || a.t > 1.5) {
            a.stun = 0.9;
            g.shake = Math.max(g.shake, 0.15);
            set('idle');
          }
        } else if (sees && (Math.abs(to.x) > 0.93 || Math.abs(to.y) > 0.93)) {
          a.d.lx = Math.abs(to.x) > Math.abs(to.y) ? Math.sign(to.x) : 0;
          a.d.ly = Math.abs(to.x) > Math.abs(to.y) ? 0 : Math.sign(to.y);
          set('windup');
        } else wander(def.speed * 0.6);
        break;
      case 'shoot':
      case 'turret':
        if (a.state === 'windup') {
          if (a.t > 0.45) {
            const s = def.shot ?? { speed: 70, dmg: 1 };
            g.shoot({ x: cx, y: cy, vx: to.x * s.speed, vy: to.y * s.speed, dmg: s.dmg, kind: s.kind ?? 'orb', reflect: s.reflect ?? true, life: 2.2 });
            g.sfx.push('enemy_shot');
            set('idle');
          }
        } else {
          if (def.ai === 'shoot') {
            if (sees && to.dist < 36) walk(-to.x, -to.y, def.speed);
            else wander(def.speed * 0.6);
          }
          // (Never from outside the picture: a shot the player could not see coming.)
          if (sees && a.t > 1.6 && onScreen(a, g)) set('windup');
        }
        break;
      case 'burst':
        if (a.state === 'windup') {
          if (a.t > 0.6) {
            const s = def.shot ?? { speed: 55, dmg: 1 };
            for (let i = 0; i < 8; i++) {
              const ang = (i / 8) * Math.PI * 2;
              g.shoot({ x: cx, y: cy, vx: Math.cos(ang) * s.speed, vy: Math.sin(ang) * s.speed, dmg: s.dmg, kind: s.kind ?? 'spore', life: 0.6 });
            }
            g.sfx.push('burst');
            set('rest');
          }
        } else if (a.state === 'rest') {
          if (a.t > 1.4) set('idle');
        } else if (sees && to.dist < 30) set('windup');
        else if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.5);
        break;
      case 'heavy':
        if (a.state === 'windup') {
          if (a.t > 0.7) {
            g.shake = Math.max(g.shake, 0.25);
            g.sfx.push('slam');
            for (let i = 0; i < 10; i++) g.pop(cx, cy, 'puff', '#c9bca1');
            if (aim(a, g).dist < 26) g.hurt(def.slam ?? def.dmg, cx, cy);
            set('rest');
          }
        } else if (a.state === 'rest') {
          if (a.t > 1.1) set('idle');
        } else if (sees && to.dist < 22) set('windup');
        else if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.4);
        break;
    }
    a.frame = Math.floor(g.time * 5) % 2;
    a.d.tele = a.state === 'windup';
    const untouchable = a.d.hid || (def.ghost && g.revealT <= 0 && def.ai !== 'chase');
    if (!untouchable && onPlayer(a, g)) g.hurt(def.dmg, cx, cy);
  },
};

// ------------------------------------------------------------------ bosses
BEHAVIORS.boss = {
  init(a, g) {
    const def = BOSSES[str(a, 'boss')];
    if (!def || g.flags.has(str(a, 'flag'))) {
      a.remove = true;
      return;
    }
    a.team = 'enemy';
    a.w = def.w;
    a.h = def.h;
    if (a.ent) {
      a.x = a.homeX = a.ent.x * TILE + (TILE - def.w) / 2;
      a.y = a.homeY = a.ent.y * TILE + (TILE - def.h) / 2;
    }
    a.hp = a.maxHp = def.hp;
    a.sprite = `boss:${str(a, 'boss')}`;
    a.state = 'sleep';
    def.init?.(a, g);
  },
  update(a, g, dt) {
    const def = BOSSES[str(a, 'boss')];
    if (!def) return;
    if (g.rooms.length > 0 && g.room?.id !== a.room) return;
    if (g.boss !== a) {
      g.boss = a;
      g.music = def.music ?? 'boss';
      g.banner = def.name;
      g.bannerT = 2.5;
    }
    a.frozen = Math.max(0, a.frozen - dt);
    a.stun = Math.max(0, a.stun - dt);
    // Words still to be said on the way in: it sleeps on until the hero has walked into them (or into its sight).
    if (a.state === 'sleep' && !inView(a, g) && g.sceneWaiting(a.room)) {
      a.t = 0;
      return;
    }
    def.update?.(a, g, dt);
  },
  hit(a, g, hit) {
    return BOSSES[str(a, 'boss')]?.hit?.(a, g, hit);
  },
  spell(a, g, spell) {
    BOSSES[str(a, 'boss')]?.spell?.(a, g, spell);
  },
  draw(a, g, d) {
    BOSSES[str(a, 'boss')]?.draw?.(a, g, d);
  },
};
