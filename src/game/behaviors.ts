// Behaviours for every placeable entity type. These are the reusable
// building blocks of puzzles, towns and combat; maps only supply data.

import { PLAYER, TILE } from '../core/config';
import { getTileId, TERRAIN } from '../core/mapFormat';
import { isRelicAvailable } from '../core/progression';
import { aim, BOSSES, inView } from './bossapi';
import { ENEMIES, KEEPSAKES, specIcon, SPELLS } from './data';
import { FACE, overlap, type Game } from './game';
import { maxHp } from './save';
import type { Actor, Behavior, Hit } from './types';

export const BEHAVIORS: Record<string, Behavior> = {};

const pc = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });
/** Seconds the hero leans on a strolling villager before he is let past. */
const LET_BY = 0.3;
const onPlayer = (a: Actor, g: Game): boolean => overlap(a.x, a.y, a.w, a.h, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
const num = (a: Actor, k: string, d = 0): number => Number(a.props[k] ?? d) || d;
const key = (a: Actor, g: Game, prefix: string): string => `${prefix}.${g.map.id}.${a.id}`;

// ------------------------------------------------------------------ story
BEHAVIORS.sign = {
  init(a, g) {
    a.solid = true;
    // A sign placed on bare floor still needs to be seen: draw a post
    // unless the map already has an object tile (plaque, statue...) there.
    if (a.ent && a.props.hidden !== true && getTileId(g.map, 'objects', a.ent.x, a.ent.y) === null) a.sprite = 'sign_post';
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
    if (a.props.wander !== true) return;
    // Somebody out for a stroll never plugs a lane: lean on him for a moment and he lets you by.
    const near = overlap(a.x - 1.5, a.y - 1.5, a.w + 3, a.h + 3, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
    a.d.lean = near && g.p.moving ? Number(a.d.lean ?? 0) + dt : 0;
    if (Number(a.d.lean) > LET_BY) a.solid = false;
    else if (!near) a.solid = true;
    if (a.d.scripted) return;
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
    // On the overworld they keep to their screen, and off its rim, where people come in.
    const r = g.screens ? g.roomAt(a.homeX + 8, a.homeY + 6) : null;
    const rim = r !== null && (nx < r.x + 24 || ny < r.y + 24 || nx + a.w > r.x + r.w - 24 || ny + a.h > r.y + r.h - 24) && Math.abs(nx - a.homeX) + Math.abs(ny - a.homeY) >= Math.abs(a.x - a.homeX) + Math.abs(a.y - a.homeY);
    // Never into the hero, but always out of his way: whoever stands right beside him may still step back.
    const c = pc(g);
    const from = (x: number, y: number): number => Math.hypot(x + a.w / 2 - c.x, y + a.h / 2 - c.y);
    const closer = from(nx, ny) < from(a.x, a.y);
    // Nor onto a doorstep: with the hero beside him he would stand in the doorway for good.
    const step = (x: number, y: number): boolean => g.transitions.some((d) => overlap(x, y, a.w, a.h, d.x * TILE, d.y * TILE, d.w * TILE, (d.h + 1) * TILE));
    // Nor so close behind or before a neighbour that one stands in the other's head.
    const crowd = g.actors.some((o) => o !== a && o.type === 'npc' && !o.remove && overlap(nx, ny, a.w, a.h, o.x - 2, o.y - 12, o.w + 4, o.h + 24) && Math.abs(ny - o.y) + Math.abs(nx - o.x) < Math.abs(a.y - o.y) + Math.abs(a.x - o.x));
    if (rim || crowd || (step(nx, ny) && !step(a.x, a.y)) || Math.abs(nx - a.homeX) > 26 || Math.abs(ny - a.homeY) > 26 || g.blocked(nx, ny, a.w, a.h, 'ground', a) || (closer && overlap(nx - 2, ny - 2, a.w + 4, a.h + 4, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH))) {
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
    if (text) g.say('', text);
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

/** Something small that somebody lost. The find is the whole event: its card says how it looks, nothing more. */
BEHAVIORS.keepsake = {
  init(a, g) {
    a.sprite = `keep:${KEEPSAKES[a.id]?.kind ?? (str(a, 'kind') || 'spoon')}`;
    a.x += 3;
    a.y += 3;
    a.w = a.h = 10;
    if (g.save.keepsakes.includes(a.id)) a.remove = true;
  },
  update(a, g) {
    if (!onPlayer(a, g)) return;
    a.remove = true;
    const text = g.grant(`keepsake:${a.id}`, `keep.${a.id}`);
    if (text) g.say('', text);
  },
};

/** What a `dig` spot may hold, in the words the map uses, as a grant spec. */
export function digSpec(item: string): string {
  const bait = /^fine bait(?: x(\d+))?$/.exec(item);
  return bait ? `item:bait:${bait[1] ?? 1}` : item === 'heart' ? 'fragment' : item;
}

/** Turned earth, easy to miss. The dog notices it (see dog.ts); ask there and he digs. */
BEHAVIORS.dig = {
  init(a, g) {
    a.layer = 'floor';
    a.sprite = 'dig';
    a.frame = g.flags.has(key(a, g, 'got')) ? 1 : 0;
  },
  update(a, g) {
    if (a.frame === 1 || a.state !== 'dig') return;
    if (Math.floor(a.t * 8) !== Math.floor((a.t - 1 / 60) * 8)) g.pop(a.x + 8, a.y + 9, 'puff', '#8f6a42');
    if (a.t < 0.9) return;
    a.state = 'idle';
    a.frame = 1;
    if (g.dog) g.dog.dig = null;
    const item = digSpec(str(a, 'item') || 'crowns:10');
    if (item === 'crab') {
      g.setFlag(key(a, g, 'got'));
      g.spawn('enemy', a.x + 2, a.y + 2, { kind: 'rock_crab' });
      g.sfx.push('emerge');
      return;
    }
    const text = g.grant(item, key(a, g, 'got'));
    if (text) g.say('', text.replace(/^You (found|got) /, '{dog} dug up '));
  },
  interact(a, g) {
    if (a.frame === 1 || a.state === 'dig' || !g.dog) return false;
    a.state = 'dig';
    a.t = 0;
    g.dog.dig = { x: a.x + 2, y: a.y + 2 };
    g.sfx.push('bark');
    return true;
  },
};

/**
 * A little boat that cannot get home by itself. Once the hero swims up to it,
 * it follows in his wake; when he brings it to its `home` mooring or climbs
 * out beside it, it is home for good, sets `flag` and plays `script`.
 */
BEHAVIORS.boat = {
  init(a, g) {
    a.sprite = 'boat';
    a.w = 22;
    a.h = 12;
    a.d.home = g.flag(str(a, 'flag'));
    const [hx, hy] = str(a, 'home').split(',').map(Number);
    a.d.hx = hx !== undefined && Number.isFinite(hx) ? hx * TILE : a.homeX;
    a.d.hy = hy !== undefined && Number.isFinite(hy) ? hy * TILE : a.homeY;
    // Until `away` holds it has not left home yet.
    if (a.d.home || !g.cond(a.props.away)) {
      a.d.home = true;
      a.frame = 2;
      a.x = Number(a.d.hx);
      a.y = Number(a.d.hy);
    }
  },
  update(a, g, dt) {
    a.frame = a.d.home ? 2 : Math.floor(g.time * 3) % 2;
    if (a.d.home) return;
    const c = pc(g);
    const near = Math.hypot(c.x - (a.x + a.w / 2), c.y - (a.y + a.h / 2));
    if (!a.d.tow) {
      if (near > 26 || !g.p.swim) return;
      a.d.tow = true;
      wakes.set(a, [c]);
      g.sfx.push('splash');
    }
    if (g.room?.id !== a.room) {
      // He swam off without it: it drifts back to where it was stuck.
      a.d.tow = false;
      a.x = a.homeX;
      a.y = a.homeY;
      return;
    }
    const wake = wakes.get(a) ?? [];
    const last = wake[wake.length - 1];
    if (g.p.swim && (!last || Math.hypot(c.x - last.x, c.y - last.y) > 4)) wake.push(c);
    const moored = Math.hypot(a.x - Number(a.d.hx), a.y - Number(a.d.hy)) < 26;
    if (moored || (!g.p.swim && near < 40)) {
      a.d.home = true;
      a.frame = 2;
      g.setFlag(str(a, 'flag'));
      if (str(a, 'script') !== '') g.run(str(a, 'script'));
      return;
    }
    // Along the way he swam, never cutting a corner, and a length behind him.
    let left = 46 * dt;
    while (left > 0 && wake.length > 0 && near > 20) {
      const dx = wake[0]!.x - (a.x + a.w / 2);
      const dy = wake[0]!.y - (a.y + a.h / 2);
      const d = Math.hypot(dx, dy);
      if (d <= left) wake.shift();
      const go = Math.min(d, left);
      if (d > 0) {
        a.x += (dx / d) * go;
        a.y += (dy / d) * go;
      }
      left -= Math.max(go, 0.01);
    }
  },
};
/** Where the hero swam since the boat began to follow him. */
const wakes = new WeakMap<Actor, { x: number; y: number }[]>();

/** The two ends of a Blink: a mark on the near side and its twin on the far one. */
BEHAVIORS.mark = {
  init(a) {
    a.layer = 'floor';
    a.sprite = 'blinkmark';
  },
  update(a, g) {
    a.frame = Math.floor(g.time * 4) % 4;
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
const COUNT_WORDS: Record<number, string> = { 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

/**
 * What a shut conditional door is waiting for, as far as the map shows it:
 * the switch, plate, torches, turbine, relay, machine or enemy that sets a
 * flag of its condition, or the spell the condition asks for. Used when the
 * door carries no `text` (or `message`) of its own.
 */
export function doorNeeds(a: Actor, g: Game): string {
  const terms = String(a.props.cond ?? '').split(/[,|]/).map((t) => t.trim()).filter((t) => t !== '' && !t.startsWith('!'));
  const unmet = terms.filter((t) => !g.cond(t));
  for (const t of unmet.length > 0 ? unmet : terms) {
    const cut = t.indexOf(':');
    const kind = cut < 0 ? 'flag' : t.slice(0, cut);
    const id = cut < 0 ? t : t.slice(cut + 1);
    if (kind === 'spell') return `This door is sealed. You need the ${SPELLS[id]?.name ?? id} spell to open it.`;
    if (kind !== 'flag') continue;
    const all = g.actors.filter((o) => o !== a && !o.remove && o.props.flag === id);
    const live = all.filter((o) => !o.off);
    const setters = live.length > 0 ? live : all;
    const first = setters[0];
    if (!first) continue;
    const where = setters.every((o) => o.room === (g.room?.id ?? null)) ? 'in this room' : 'in another room';
    const n = setters.filter((o) => o.type === first.type).length;
    switch (first.type) {
      case 'switch': return `This door is shut. Strike the crystal switch ${where}, or use a wand shot on it.`;
      case 'plate': return first.props.latch === true ? `This door opens when the plate ${where} is pressed down.` : `This door opens while something heavy is on the plate ${where}.`;
      case 'torch':
        if (n === 1) return `This door opens when the torch ${where} is lit. Cast Flame at it.`;
        return `This door opens when ${n === 2 ? 'both' : `all ${COUNT_WORDS[n] ?? n}`} torches ${where} are lit${num(first, 'timer') > 0 ? ' at the same time' : ''}. Cast Flame at them.`;
      case 'turbine': return `This door opens while the turbine ${where} is spinning. Cast Gale at it.`;
      case 'conduit': return `This door opens while the relay ${where} has power. Cast Lightning at it.`;
      case 'mechanism': return `This door opens while the machine ${where} is frozen. Cast Frost at it.`;
      case 'enemy':
      case 'boss': return `This door opens when the enemy ${where} is beaten.`;
      default: break;
    }
  }
  return g.dungeonId !== '' ? 'This door is shut. Something elsewhere in this dungeon opens it.' : 'This door will not open yet.';
}

BEHAVIORS.door = {
  init(a, g) {
    a.sprite = `door:${str(a, 'lock') || 'key'}`;
    a.solid = true;
    a.d.open = g.flags.has(key(a, g, 'open'));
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
    if (open !== !a.solid) g.sfx.push(open ? 'open' : 'shut');
    a.solid = !open;
    a.frame = open ? 1 : 0;
  },
  interact(a, g) {
    if (!a.solid) return false;
    const lock = str(a, 'lock') || 'key';
    const d = g.dungeonId;
    // A door may carry its own words (`text`, or `message`); otherwise the engine names what it needs.
    const own = str(a, 'text') || str(a, 'message');
    if (lock === 'key') {
      if ((g.save.keys[d] ?? 0) > 0) {
        g.save.keys[d]! -= 1;
        a.d.open = true;
        g.setFlag(key(a, g, 'open'));
        g.sfx.push('unlock');
      } else g.say('', own || 'This door is locked. You need a small key.');
    } else if (lock === 'boss') {
      if (g.flags.has(`bosskey.${d}`)) {
        a.d.open = true;
        g.setFlag(key(a, g, 'open'));
        g.sfx.push('unlock');
      } else g.say('', own || 'This big door is locked. You need the gateway key.');
    } else if (lock === 'shutter') g.say('', 'This door is shut. Beat every enemy in the room to open it.');
    else g.say('', own || doorNeeds(a, g));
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
  update(a, _g, dt) {
    if (!a.d.moving) return;
    const tx = Number(a.d.tx);
    const ty = Number(a.d.ty);
    const step = 110 * dt;
    a.x += Math.max(-step, Math.min(step, tx - a.x));
    a.y += Math.max(-step, Math.min(step, ty - a.y));
    if (a.x === tx && a.y === ty) a.d.moving = false;
  },
};

BEHAVIORS.torch = {
  init(a, g) {
    a.solid = true;
    a.sprite = str(a, 'look') === 'beacon' ? 'beacon' : 'torch';
    // A flame that set a lasting flag burns on when the hero comes back.
    const f = str(a, 'flag');
    a.d.lit = a.props.lit === true || (f !== '' && !f.startsWith('t.') && num(a, 'timer') === 0 && g.flags.has(f));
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
    if (spell === 'frost' && a.props.lit !== true) a.d.lit = false;
    if (spell !== 'flame' || a.d.lit) return;
    a.d.lit = true;
    a.d.left = num(a, 'timer');
    g.sfx.push('ignite');
    const f = str(a, 'flag');
    if (f !== '' && g.actors.every((o) => o.type !== 'torch' || str(o, 'flag') !== f || o.d.lit)) g.setFlag(f, true);
  },
  hit() {
    return true;
  },
};

/** What is left on the ground where a gate stood: scorched earth, stubble. */
function remains(a: Actor, g: Game): void {
  const left = str(a, 'weak') === 'flame' ? 'gate:scorch' : str(a, 'kind') === 'brush' && str(a, 'look') === '' ? 'gate:stubble' : '';
  if (left === '' || !g.screens) return;
  const m = g.spawn('spent', a.x, a.y, { left });
  Object.assign(m, { w: a.w, h: a.h, layer: 'floor', sprite: left });
}

function clearObstacle(a: Actor, g: Game, sfx: string): void {
  a.remove = true;
  a.solid = false;
  if (a.props.respawn !== true) g.setFlag(key(a, g, 'gone'));
  g.sfx.push(sfx);
  // The way is free at once. What stood there goes tile by tile from where it was struck (drawn by src/platform/gates.ts).
  if (g.screens && a.sprite !== '') {
    const c = pc(g);
    const s = g.spawn('spent', a.x, a.y, { how: str(a, 'kind') === 'brush' ? 'brush' : str(a, 'weak') || 'flame' });
    Object.assign(s, { w: a.w, h: a.h, sprite: a.sprite });
    Object.assign(s.d, { at: g.time, cx: c.x, cy: c.y, fx: FACE[g.p.facing].x, fy: FACE[g.p.facing].y });
    // A wall that opens a whole country is worth a tremble and a second breath of sound.
    if (a.w * a.h >= 6 * TILE * TILE) g.shake = Math.max(g.shake, 0.35);
    if (a.w * a.h > TILE * TILE) s.d.again = sfx;
    remains(a, g);
    return;
  }
  const color = str(a, 'kind') === 'brush' ? '#8cc070' : '#c9bca1';
  for (let y = a.y; y < a.y + a.h; y += TILE) for (let x = a.x; x < a.x + a.w; x += TILE) for (let i = 0; i < 8; i++) g.pop(x + 8, y + 8, 'puff', color);
}

/** Seconds a cleared gate takes to be gone, tile after tile. */
export const SPENT = { step: 0.13, tile: 0.7 };

BEHAVIORS.spent = {
  init(a) {
    a.sprite = str(a, 'left') || a.sprite;
  },
  update(a, g) {
    if (a.d.at === undefined) return;
    const t = g.time - Number(a.d.at);
    if (a.d.again && t > 0.35) {
      g.sfx.push(String(a.d.again));
      a.d.again = '';
    }
    if (t > SPENT.tile + SPENT.step * (a.w + a.h) / TILE) a.remove = true;
  },
};

BEHAVIORS.obstacle = {
  init(a, g) {
    a.solid = true;
    a.sprite = `obstacle:${str(a, 'kind') || 'roots'}${str(a, 'look') ? `:${str(a, 'look')}` : ''}`;
    if (!g.flags.has(key(a, g, 'gone'))) return;
    a.remove = true;
    remains(a, g);
  },
  update(a, g, dt) {
    if (str(a, 'kind') !== 'brush') return;
    // Whoever leans on brush hears it give, and sees that it is only leaves.
    const near = overlap(a.x - 2, a.y - 2, a.w + 4, a.h + 4, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
    const lean = near && g.p.moving;
    if (lean && a.d.rustle !== true) {
      a.d.shook = g.time;
      g.sfx.push('step');
      const c = pc(g);
      const f = FACE[g.p.facing];
      for (let i = 0; i < 3; i++) g.pop(c.x + f.x * 10, c.y + f.y * 10 - 4, 'puff', i % 2 ? '#d6ea8c' : '#8cc070');
    }
    a.d.rustle = lean || (a.d.rustle === true && g.time - Number(a.d.shook ?? 0) < 0.4 + dt);
  },
  spell(a, g, spell) {
    // Brush is cut by the wand, but nobody is surprised that it burns too.
    const brush = str(a, 'kind') === 'brush';
    if ((spell !== (str(a, 'weak') || 'flame') && !(brush && spell === 'flame')) || a.dead) return;
    clearObstacle(a, g, 'burn');
  },
  hit(a, g, hit) {
    if (str(a, 'kind') === 'brush') {
      if (hit.kind === 'melee' && !a.remove) clearObstacle(a, g, 'swing');
      return true;
    }
    if (hit.spell === null) {
      const c = pc(g);
      g.pop(Math.max(a.x, Math.min(a.x + a.w, c.x)), Math.max(a.y, Math.min(a.y + a.h, c.y)), 'spark', '#8a867c');
    }
    return true;
  },
  interact(a, g) {
    // Brush needs no words: one swing answers it. Something that hides a thing rattles when it is touched.
    if (str(a, 'kind') === 'brush') {
      if (str(a, 'text') === '') return false;
      a.d.shook = g.time;
      g.sfx.push('step');
      g.say('', str(a, 'text'));
      return true;
    }
    const hint: Record<string, string> = {
      flame: 'You cannot get past this. The Flame spell could burn it away.', frost: 'You cannot get past this. The Frost spell could freeze it.',
      telekinesis: 'This is too heavy to move by hand. The Telekinesis spell could move it.', gale: 'You cannot get past this. The Gale spell could blow it away.',
      lightning: 'You cannot get past this. The Lightning spell could break it.', revelation: 'You cannot get past this. The Revelation spell could make it disappear.',
      blink: 'You cannot get past this. The Blink spell could remove it.', rift: 'You cannot get past this. The Rift spell could remove it.',
    };
    g.say('', hint[str(a, 'weak') || 'flame'] ?? 'You cannot get past this.');
    return true;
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
      if (spell !== spellId) return;
      a.d.left = num(a, 'timer');
      a.d.mine = true;
      if (!g.flag(str(a, 'flag'))) g.sfx.push('power');
      g.setFlag(str(a, 'flag'), true);
    },
    hit() {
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
      g.sfx.push('freeze');
    }
  },
};

BEHAVIORS.patch = {
  init(a) {
    a.layer = 'floor';
  },
  update(a, g) {
    // Something heavy that comes down in front of the hero's eyes: chains first, then the blow, dust all along it.
    if (a.props.falls !== true) return;
    const on = a.d.on === true;
    if (a.d.was === false && on) {
      a.d.fall = g.time;
      g.sfx.push('push');
    }
    a.d.was = on;
    if (a.d.fall === undefined || g.time - Number(a.d.fall) < 0.35) return;
    delete a.d.fall;
    g.shake = Math.max(g.shake, 0.7);
    g.sfx.push('slam');
    for (let x = a.x - TILE; x <= a.x + a.w + TILE; x += 6) for (const y of [a.y, a.y + a.h]) g.pop(x, y, 'puff', (x / 6) % 2 < 1 ? '#a89f98' : '#6d6670');
    for (let i = 0; i < 14; i++) g.pop(a.x + g.rand() * a.w, a.y + g.rand() * a.h, 'spark', i % 2 ? '#ffd27a' : '#e4762e');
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
      g.setFlag(`ws.${a.id}`);
      a.frame = 1;
      g.sfx.push('relic');
      g.say('', `You woke the ${str(a, 'name')} waystone. Touch any waystone to travel to another one you have woken.`);
      return true;
    }
    g.ui.open('waystone', a.id);
    return true;
  },
};

BEHAVIORS.poi = {};

BEHAVIORS.fishing = {
  init(a) {
    a.sprite = 'fishing';
    a.layer = 'floor';
  },
  update(a, g) {
    a.frame = Math.floor(g.time * 3) % 2;
  },
  interact(a, g) {
    g.ui.open('fishing', str(a, 'table') || 'common');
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
    g.say('', 'You rest by the fire. Your hearts are full again.');
    return true;
  },
};

// ---------------------------------------------------------------- enemies
function enemyHit(a: Actor, g: Game, hit: Hit): boolean {
  const def = a.def;
  if (!def) return false;
  if (a.d.hid) return true;
  if (def.ghost && g.revealT <= 0) return true;
  const clang = (): boolean => {
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
    return true;
  };
  if (def.riftShield && g.phase === 'a') return clang();
  if (hit.spell && def.immune?.includes(hit.spell)) return clang();
  if (def.armor) {
    if (hit.spell === def.armor) {
      a.d.bare = g.time + 5;
      a.stun = Math.max(a.stun, 1.2);
      g.pop(a.x + a.w / 2, a.y - 4, 'text', '#ffe066', 'EXPOSED');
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
          if (a.t > 0.5) set('lunge');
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
          if (sees && a.t > 1.6) set('windup');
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
