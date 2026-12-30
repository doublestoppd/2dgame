// Behaviours for every placeable entity type. These are the reusable
// building blocks of puzzles, towns and combat; maps only supply data.

import { RELIC, WAYRING } from './bossend';
import { TABLETS } from './tablet';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import { getTileId, TERRAIN } from '../core/mapFormat';
import { aim, BOSSES, inView } from './bossapi';
import { BELL } from './bells';
import { ENEMIES, KEEPSAKES, specIcon } from './data';
import { echoPresses, isKept, keepWay, mark, rideRaft, striker } from './echo';
import { inBox, inCircle } from './harm';
import { cues } from './fx/events';
import { materialOf } from './fx/materials';
import { dogRests } from './dog';
import { dogFits } from './dogwalk';
import { FACE, overlap, type Game } from './game';
import { foeAnswer, openNow, softNow, unmask, untouched } from './foes/answers';
import { carried, foeSpell } from './foes/spells';
import { dressDazed, dressPlain, foeInit, foeUpdate, keepIn } from './foes/table';
import { FOETHING } from './foes/things';
import { countSheep, CRITTER } from './critters';
import { BACK, doorSprite, flagsOf, FROZEN, obstacleSprite, SHAVINGS } from './looks';
import { openingActive, openingStage, talkOswin } from './opening';
import { SPELL_ANIM } from '../platform/art/spellanim';
import { maxHp } from './save';
import { inDoorway, plunging, ranIn, shielded, shieldHit, turnShield } from './shield';
import { guardPresses, STONEGUARD } from './stoneguard';
import type { Actor, Behavior, Hit } from './types';
import { lineLag, lineRuns, WIRE_SPEED } from './wires';

export const BEHAVIORS: Record<string, Behavior> = {};
BEHAVIORS.critter = CRITTER;
BEHAVIORS.bell = BELL;
// (Asked for when it is needed: its file may still be loading while this one runs.)
Object.defineProperty(BEHAVIORS, 'stoneguard', { enumerable: true, get: () => STONEGUARD });

const pc = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });
/** Seconds the hero leans on a strolling villager before he is let past. */
const LET_BY = 0.3;
const onPlayer = (a: Actor, g: Game): boolean => overlap(a.x, a.y, a.w, a.h, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
const num = (a: Actor, k: string, d = 0): number => Number(a.props[k] ?? d) || d;
const key = (a: Actor, g: Game, prefix: string): string => `${prefix}.${g.map.id}.${a.id}`;

/** The colour of each spell, for the motes a thing gives off when the wrong blow lands on it. */
const MOTE: Record<string, string> = { flame: '#f1863a', frost: '#a9dcef', telekinesis: '#a06be8', gale: '#a9e6bc', lightning: '#f6d72f', revelation: '#ffb8d8', blink: '#4fe0f0', echo: '#ffe9b0' };
const SOFT = new Set(['roots', 'web', 'fog', 'steam']);

/**
 * What a thing answers to a blow that does nothing for it: it shivers, and it
 * rings, hisses or sheds a little of what it is made of. `own` is the spell it
 * is waiting for. (Spells that wash over a whole area are not aimed at anything
 * and get no answer.)
 */
function answer(a: Actor, g: Game, spell: string | null, own: string): void {
  if (spell === 'revelation' || spell === 'blink' || spell === own) return;
  if (g.time - Number(a.d.wob ?? -9) < 0.3) return;
  // (Fire and wind need a moment to get there.)
  const slow = spell === 'flame' || spell === 'gale';
  a.d.wob = g.time;
  const { x: cx, y: cy } = touched(a, g);
  const soft = a.type === 'obstacle' && SOFT.has(str(a, 'kind') || 'roots');
  if ((spell === 'flame' && !soft) || (spell === 'frost' && own === 'flame' && a.d.lit === true)) {
    g.play(slow ? '~fx:steam' : 'fx:steam', cx, cy, 0.4);
    g.sfx.push('dodge');
  } else if (soft) g.sfx.push('step');
  else {
    g.play(slow ? '~fx:clank' : 'fx:clank', cx, cy, 0.25);
    g.sfx.push('clang');
  }
  if (spell !== null) g.emit('wrong', cx, cy, { kind: spell, need: own, who: 'thing', mat: materialOf(a), actor: a });
  if (own !== '') for (let i = 0; i < 3; i++) g.pop(cx, cy, slow ? '~spark' : 'spark', MOTE[own] ?? '#e6dcc4');
}

/** The right spell has landed. */
function took(a: Actor, g: Game, spell: string): void {
  const { x, y } = touched(a, g);
  g.play(`~fx:${spell}`, x, y);
  g.emit('took', x, y, { kind: spell, who: 'thing', mat: materialOf(a), actor: a });
}

/** Where a blow landed: the middle of a thing, or of the tile of a large one that is nearest to whoever dealt it. */
export function touched(a: Actor, g: Game): { x: number; y: number } {
  const c = striker(g);
  const near = (at: number, from: number, size: number): number => (size <= TILE ? from + size / 2 : Math.max(from + TILE / 2, Math.min(from + size - TILE / 2, at)));
  return { x: near(c.x, a.x, a.w), y: near(c.y, a.y, a.h) };
}

/** Seconds between two answers of a thing he goes on leaning on. */
export const FEEL_AGAIN = 0.8;

/**
 * He leans on a thing, or puts his hand to it: whatever it is, it answers in that very frame. It gives a
 * shiver and a sound of its own, and shows a little of what it is waiting for (src/platform/fx/effects/touch.ts).
 * False when there is nothing about it to feel.
 */
export function feel(a: Actor, g: Game): boolean {
  if (a.twin && !a.twin.remove) return a.solid && through(a, (t) => feel(t, g));
  if (g.time - Number(a.d.felt ?? -9) < 0.3) return a.solid;
  const sound = a.solid ? BEHAVIORS[a.type]?.touch?.(a, g) : undefined;
  if (!sound) return false;
  a.d.felt = g.time;
  g.sfx.push(sound);
  const { x, y } = touched(a, g);
  const f = FACE[g.p.facing];
  const own = a.type === 'obstacle' ? str(a, 'weak') || 'flame' : a.type === 'door' ? (str(a, 'lock') === 'cond' ? String(a.d.art ?? '').split(/[:+]/)[2] ?? '' : str(a, 'lock') || 'key') : '';
  g.emit('feel', x - f.x * 6, y - f.y * 6, { dx: f.x, dy: f.y, tx: x, ty: y, kind: a.type, need: own, who: 'thing', mat: materialOf(a), power: 0.5, actor: a });
  return true;
}

// ------------------------------------------------------------------ story
BEHAVIORS.sign = {
  init(a, g) {
    // (`flat`: what is written there lies on the ground, or its picture stands in the way by itself.)
    a.solid = a.props.flat !== true;
    // A sign placed on bare floor still needs to be seen: draw a post
    // unless the map already has an object tile (plaque, statue...) there.
    // (A hidden one is not drawn until it is revealed, but it needs a post too.)
    // (`bare`: its picture is a thing of its own, content-src/lib/things.ts.)
    if (a.props.bare !== true && a.ent && getTileId(g.map, 'objects', a.ent.x, a.ent.y) === null) a.sprite = 'sign_post';
  },
  interact(a, g) {
    g.script.about = a;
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
    if (a.props.counts === true) return countSheep(a, g, dt);
    // (The old man of the opening stands where the road is narrow.)
    if (a.props.wander !== true && a.id !== 'old_man') return;
    // Somebody out for a stroll never plugs a lane: lean on him for a moment and he lets you by.
    const near = overlap(a.x - 1.5, a.y - 1.5, a.w + 3, a.h + 3, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
    a.d.lean = near && g.p.moving ? Number(a.d.lean ?? 0) + dt : 0;
    if (Number(a.d.lean) > LET_BY) a.solid = false;
    else if (!near) a.solid = true;
    if (a.d.scripted || a.props.wander !== true) return;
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
    a.d.said = a.d.beat = 0;
    const script = str(a, 'script');
    if (a.id === 'old_man' && openingActive(g)) talkOswin(g);
    else if (script !== '') g.run(script);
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

/** Seconds a chain takes to break and fall. */
export const WITHER = 0.7;

/**
 * Iron chains round a chest that waits for its keepers to fall: the chest itself is not there yet (`cond`), but
 * from the first moment he sees what it is they keep. With each flag it waits for one chain breaks and drops. No
 * blow and no spell does anything to them; whatever he tries, they rattle, and a glint runs from them to each
 * keeper that still stands (src/platform/fx/effects/touch.ts).
 */
BEHAVIORS.bound = {
  init(a, g) {
    a.solid = true;
    a.sprite = g.map.entities.find((e) => e.id === str(a, 'for'))?.props.big === true ? 'bigchest' : 'chest';
  },
  update(a, g) {
    const kept = g.actor(str(a, 'for'));
    if (!kept || !kept.off) {
      a.remove = true;
      a.solid = false;
      if (kept && a.d.down !== undefined && kept.frame === 0) for (let i = 0; i < 6; i++) g.pop(a.x + 2 + i * 2.4, a.y + 9, 'puff', i % 2 ? '#8a8694' : '#7a4a34');
      return;
    }
    const down = flagsOf(kept.props.cond).filter((f) => g.flag(f)).length;
    if (a.d.down !== undefined && down > Number(a.d.down)) {
      a.d.fellAt = g.time;
      g.sfx.push('creak');
    }
    a.d.down = down;
    a.d.all = flagsOf(kept.props.cond).length;
  },
  touch: () => 'rattle_big',
  interact(a, g) {
    return tug(a, g);
  },
  spell(a, g, spell) {
    if (spell !== 'revelation' && spell !== 'blink') tug(a, g);
  },
  hit(a, g) {
    tug(a, g);
    return true;
  },
};
function tug(a: Actor, g: Game): boolean {
  if (g.time - Number(a.d.felt ?? -9) >= 0.3) feel(a, g);
  return true;
}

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
    // (He has to get there first.)
    if (g.dog?.dig && !g.dog.dig.there) {
      a.t = 0;
      return;
    }
    if (Math.floor(a.t * 8) !== Math.floor((a.t - 1 / 60) * 8)) {
      g.pop(a.x + 8, a.y + 9, 'puff', '#8f6a42');
      g.emit('dig', a.x + 8, a.y + 9, { mat: 'dirt', who: 'dog', power: 0.6, actor: a });
    }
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
    // He digs from beside it, away from the hero if there is room, so that the hole is seen.
    const away = g.p.x > a.x ? -1 : 1;
    const y = a.y + 2;
    const side = [away, -away].find((s) => dogFits(g, a.x + 2 + s * 10, y));
    g.dog.dig = { x: a.x + 2 + (side ?? 0) * 10, y, there: false, t: 0, face: (side ?? away) > 0 ? 'left' : 'right' };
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

// The Aetherstones and the ring that leads out.
BEHAVIORS.relic = RELIC;
BEHAVIORS.wayring = WAYRING;
// The ancient tablets that give the spells.
BEHAVIORS.tablet = TABLETS;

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
    if (lock === 'cond') {
      const runs = lineRuns(g, a);
      if (!runs && a.props.stays === true && g.cond(a.props.cond)) keepWay(g, a);
      // (He has gone this way while an echo stood: it no longer asks.)
      open = isKept(g, a) || (runs ? !a.solid : g.cond(a.props.cond));
    }
    else if (lock === 'shutter') {
      const want = g.hostiles(a.room) > 0 && g.room?.id === a.room && g.roomT > 0.6;
      // Never slam shut on top of the player.
      open = !want || (!a.solid && onPlayer(a, g));
    }
    if (open !== !a.solid) {
      g.sfx.push(open ? 'open' : 'shut');
      // (Not for a door that stands open already when the map is entered.)
      if (open && a.t > 0.1) a.d.openAt = g.time + lineLag(g, a);
    }
    a.solid = !open;
    a.frame = open ? 1 : 0;
  },
  touch(a) {
    const lock = str(a, 'lock') || 'key';
    return lock === 'key' ? 'rattle' : lock === 'boss' ? 'rattle_big' : 'barred';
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
        g.emit('unlock', a.x + a.w / 2, a.y + a.h / 2, { kind: 'key', who: 'thing', mat: 'wood', actor: a });
      } else g.say('', own || "It's locked. There's a small keyhole.");
    } else if (lock === 'boss') {
      if (g.flags.has(`bosskey.${d}`)) {
        a.d.open = true;
        g.setFlag(key(a, g, 'open'));
        g.sfx.push('unlock');
        g.emit('unlock', a.x + a.w / 2, a.y + a.h / 2, { kind: 'boss', who: 'thing', mat: 'wood', power: 2, actor: a });
      } else g.say('', own || "It's locked. The keyhole is as big as your hand.");
    } else g.say('', own || SHUT);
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
  g.emit('lure', a.x + a.w / 2, a.y + a.h / 2, { kind: spell, who: 'thing', mat: 'wood', actor: a });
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
  touch: () => 'chime',
  // (A hand on it does what a blow does.)
  interact(a, g) {
    if (a.t >= 0.3) BEHAVIORS.switch!.hit!(a, g, { dmg: 0, kx: 0, ky: 0, spell: null, kind: 'melee' });
    return true;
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
    const foot = c.x >= a.x && c.x < a.x + a.w && c.y >= a.y && c.y < a.y + a.h;
    const heavy = (b: Actor): boolean => b.type === 'block' && !b.off && !lost(b) && Math.abs(b.x - a.x) < 6 && Math.abs(b.y - a.y) < 6;
    const down = (a.props.blockOnly !== true && (foot || echoPresses(g, a) || guardPresses(g, a))) || g.actors.some(heavy);
    const f = str(a, 'flag');
    const was = g.flag(f);
    if (down && !was) g.sfx.push('plate_down');
    if (down) g.setFlag(f, true);
    else if (a.props.latch !== true) {
      if (was) g.sfx.push('plate_up');
      g.setFlag(f, false);
    }
    a.frame = g.flag(f) ? 1 : 0;
    // He is too light for this one: it gives a little under him, creaks, and comes up again when he goes.
    const light = foot && a.frame === 0;
    if (light && a.d.light !== true) {
      a.d.lightAt = g.time;
      g.sfx.push('plate_light');
      g.emit('feel', a.x + 8, a.y + 12, { kind: 'plate', who: 'thing', mat: 'stone', power: 0.5, actor: a });
    }
    a.d.light = light;
  },
};

/** It is on its way home: it holds nothing down. */
const lost = (b: Actor): boolean => b.d.back !== undefined;

/**
 * It goes home (see resetStuckBlocks in player.ts), and he watches it go. It is solid where it is seen: at the old
 * place until it has sunk, then nowhere, then at home, once nobody stands there.
 */
function comeBack(a: Actor, g: Game, dt: number): void {
  const was = Number(a.d.back);
  let t = was + dt;
  const down = BACK.wait + BACK.sink;
  const past = (at: number): boolean => was < at && t >= at;
  if (past(down)) {
    a.solid = false;
    a.x = a.homeX;
    a.y = a.homeY;
  }
  // (While the hero or a creature stands on the place it waits below.)
  const busy = overlap(a.x, a.y, a.w, a.h, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH) || g.actors.some((o) => o.type === 'enemy' && !o.off && !o.dead && overlap(a.x, a.y, a.w, a.h, o.x, o.y, o.w, o.h));
  if (t >= down + BACK.away && !a.solid) {
    if (busy) t = was;
    else a.solid = true;
  }
  a.d.back = t;
  if (past(BACK.wait)) {
    g.sfx.push('sink');
    g.emit('sink', Number(a.d.bx) + 8, Number(a.d.by) + 14, { kind: 'down', who: 'thing', mat: 'stone', actor: a });
  }
  if (past(down + BACK.away)) {
    g.sfx.push('sink');
    g.emit('sink', a.x + 8, a.y + 14, { kind: 'up', who: 'thing', mat: 'stone', actor: a });
  }
  if (t < down + BACK.away + BACK.rise) return;
  a.solid = true;
  delete a.d.back;
  g.sfx.push('settle');
}

BEHAVIORS.block = {
  init(a) {
    a.solid = true;
    a.sprite = a.props.heavy === true ? 'block_heavy' : 'block';
  },
  update(a, g, dt) {
    if (a.d.back !== undefined) return comeBack(a, g, dt);
    if (!a.d.moving) return;
    const tx = Number(a.d.tx);
    const ty = Number(a.d.ty);
    // A stone that is pushed goes at the pace of the man behind it, and settles over its last pixels. A lifted one flies.
    const left = Math.abs(tx - a.x) + Math.abs(ty - a.y);
    const step = (a.props.heavy === true ? 110 : left > 4 ? 76 : 48) * dt;
    a.x += Math.max(-step, Math.min(step, tx - a.x));
    a.y += Math.max(-step, Math.min(step, ty - a.y));
    if (a.x !== tx || a.y !== ty) return;
    a.d.moving = false;
    if (a.props.heavy !== true) return void g.sfx.push('settle');
    a.d.landed = g.time;
    g.sfx.push('shut');
  },
  hit(a, g, hit) {
    // (An ordinary block is only a stone.)
    if (a.props.heavy === true) answer(a, g, hit.spell, 'telekinesis');
  },
};

BEHAVIORS.torch = {
  init(a, g) {
    a.solid = true;
    a.sprite = str(a, 'look') === 'beacon' ? 'beacon' : 'torch';
    // A flame that set a lasting flag burns on when the hero comes back.
    const f = str(a, 'flag');
    a.d.lit = a.props.lit === true || (f !== '' && !f.startsWith('t.') && g.flags.has(f));
  },
  update(a, g, dt) {
    // What it was lit for has happened, for good: it burns on, and its line stays alight.
    const f0 = str(a, 'flag');
    a.d.kept = f0 !== '' && !f0.startsWith('t.') && g.flags.has(f0);
    if (a.d.lit && num(a, 'timer') > 0 && a.props.lit !== true && !a.d.kept) {
      a.d.left = Number(a.d.left ?? 0) - dt;
      if (Number(a.d.left) <= 0) {
        a.d.lit = false;
        const f = str(a, 'flag');
        if (f.startsWith('t.')) g.setFlag(f, false);
      }
    }
    a.frame = a.d.lit ? 1 + (Math.floor(g.time * 6) % 2) : 0;
  },
  touch: () => 'tink',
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

/** What lies on the ground, tile by tile, where a gate stood: ash or scorched earth, stubble. */
function remains(a: Actor, g: Game): void {
  const brush = str(a, 'kind') === 'brush';
  // Out of doors the earth itself is scorched; on a floor of stone only ash is left.
  const left = brush ? (str(a, 'look') === '' ? 'gate:stubble' : '') : str(a, 'kind') === 'ice' ? '' : g.screens && str(a, 'weak') === 'flame' ? 'gate:scorch' : (SPELL_ANIM[a.sprite]?.leaves ?? '');
  if (left === '') return;
  // A gate on the border of a screen stands on both sides of it, and leaves the same on both, whichever side it was struck from.
  const spots = a.back ? [{ x: a.homeX, y: a.homeY }, a.back] : [a];
  for (const { x, y } of spots) Object.assign(g.spawn('mark', x, y, { sprite: left }), { w: a.w, h: a.h });
}

function clearObstacle(a: Actor, g: Game, sfx: string): void {
  a.remove = true;
  a.solid = false;
  if (a.props.respawn !== true) g.setFlag(key(a, g, 'gone'));
  g.sfx.push(sfx);
  // The way is free at once. What stood there goes tile by tile from where it was struck (drawn by src/platform/gates.ts).
  const c = striker(g);
  const f = FACE[c.facing];
  const s = g.spawn('spent', a.x, a.y, { how: str(a, 'kind') === 'brush' ? 'brush' : str(a, 'weak') || 'flame' });
  Object.assign(s, { w: a.w, h: a.h, sprite: a.sprite });
  Object.assign(s.d, { at: g.time, cx: c.x, cy: c.y, fx: f.x, fy: f.y });
  const at = touched(a, g);
  g.emit('clear', a.x + a.w / 2, a.y + a.h / 2, { kind: String(s.props.how), mat: materialOf(a), dx: f.x, dy: f.y, tx: at.x, ty: at.y, power: a.w * a.h > TILE * TILE ? 2 : 1, who: 'thing', actor: a });
  // A wall that opens a whole country is worth a tremble and a second breath of sound.
  if (a.w * a.h >= 6 * TILE * TILE) g.shake = Math.max(g.shake, 0.35);
  if (a.w * a.h > TILE * TILE) s.d.again = sfx;
  if (str(a, 'run') !== '') runSparks(a, g);
  remains(a, g);
}

/** Seconds a cleared gate takes to be gone, tile after tile. */
export const SPENT = { step: 0.13, tile: 0.7 };
/** When a tile `steps` tiles further on begins to go. (Fire, wind and the ring of Revelation take a moment to get there.) */
export const spentAt = (how: string, steps: number): number => (how === 'revelation' ? 0.09 + steps * 0.045 : Math.max(how === 'flame' ? 0.09 : how === 'gale' ? 0.06 : -9, steps * SPENT.step));

/** An obstacle on its way out: it burns, blows away or crumbles from the hero's side. Only a picture. */
BEHAVIORS.spent = {
  update(a, g) {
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
    a.sprite = obstacleSprite(a);
    if (!g.flags.has(key(a, g, 'gone'))) return;
    a.remove = true;
    remains(a, g);
  },
  update(a, g, dt) {
    // A coil that is wired to it has set its flag: it goes the same way as if it had been struck itself.
    if (!a.remove && g.flags.has(key(a, g, 'gone'))) return clearObstacle(a, g, 'burn');
    if (str(a, 'kind') !== 'brush') return;
    // Whoever leans on brush hears it give, and sees that it is only leaves.
    const near = overlap(a.x - 2, a.y - 2, a.w + 4, a.h + 4, g.p.x, g.p.y, PLAYER.hitboxW, PLAYER.hitboxH);
    const lean = near && g.p.moving;
    if (lean && a.d.rustle !== true) {
      a.d.shook = g.time;
      g.sfx.push('step');
      const c = pc(g);
      const f = FACE[g.p.facing];
      g.emit('rustle', c.x + f.x * 10, c.y + f.y * 10, { dx: f.x, dy: f.y, mat: 'leaves', who: 'thing', power: 0.5, actor: a });
      const bits = SHAVINGS[a.sprite] ?? SHAVINGS['obstacle:brush']!;
      for (let i = 0; i < 3; i++) g.pop(c.x + f.x * 10, c.y + f.y * 10 - 4, 'puff', bits[i % 2]!);
    }
    a.d.rustle = lean || (a.d.rustle === true && g.time - Number(a.d.shook ?? 0) < 0.4 + dt);
  },
  touch(a) {
    // (Brush has its own way of giving: see update.)
    const kind = str(a, 'kind') || 'roots';
    const by: Record<string, string> = { brush: '', roots: 'creak', web: 'creak', fog: 'hush', steam: 'hush', rubble: 'stuck_heavy', ice: 'chime' };
    return by[kind] ?? (str(a, 'weak') === 'lightning' ? 'crackle' : str(a, 'weak') === 'telekinesis' ? 'stuck_heavy' : 'hum');
  },
  spell(a, g, spell) {
    if (a.dead || a.remove) return;
    const weak = str(a, 'weak') || 'flame';
    // Brush is cut by the wand, but nobody is surprised that it burns too.
    if (str(a, 'kind') === 'brush') {
      if (spell === 'flame') clearObstacle(a, g, 'burn');
      return;
    }
    if (spell !== weak) return answer(a, g, spell, weak);
    took(a, g, spell);
    clearObstacle(a, g, 'burn');
  },
  hit(a, g, hit) {
    if (str(a, 'kind') === 'brush') {
      // (Something has grown right through it while the first fight is on: see critters.ts, "thorn".)
      if (openingActive(g)) return true;
      if (hit.kind === 'melee' && !a.remove) clearObstacle(a, g, 'swing');
      return true;
    }
    if (hit.spell === null) answer(a, g, null, str(a, 'weak') || 'flame');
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
    // What the hero sees and feels, never what to do about it.
    const seen: Record<string, string> = {
      flame: "Thick roots. They're bone dry.",
      frost: "The water's far too fast to swim.",
      telekinesis: "It's too heavy to push. It didn't even wobble.",
      gale: "The fog's so thick you can't see what's in it.",
      lightning: 'It buzzes, and it pushes your hand away.',
      revelation: 'It looks like a wall. Your hand goes cold when you touch it.',
      blink: "You can see the other side, but you can't get through.",
    };
    const ice = "A block of ice, as tall as you are. It's dripping.";
    g.say('', str(a, 'kind') === 'ice' ? ice : seen[str(a, 'weak') || 'flame'] ?? "You can't get past.");
    return true;
  },
};

/** A mark on the floor: the twin marks of a gap, footprints that stop, ash. Only ever something to look at. */
BEHAVIORS.mark = {
  init(a) {
    a.layer = a.props.over === true ? 'over' : 'floor';
    // (`tile`: the picture of a tile, painted over what is there: render.ts)
    a.sprite = str(a, 'tile') !== '' ? 'tile' : str(a, 'sprite') || 'blink:mark';
  },
};

/**
 * Out of doors a cable is painted into the screen, and `run` says how it goes: "dx,dy dx,dy ..." in tiles from the
 * thing it starts at. When the power comes on, sparks run along it to what it feeds.
 */
function runSparks(a: Actor, g: Game): void {
  let x = a.homeX + TILE / 2;
  let y = a.homeY + TILE / 2;
  let far = 0;
  const path = [x, y];
  for (const step of str(a, 'run').split(' ').filter(Boolean)) {
    const [dx = 0, dy = 0] = step.split(',').map(Number);
    const [tx, ty] = [a.homeX + dx * TILE + TILE / 2, a.homeY + dy * TILE + TILE / 2];
    const n = Math.max(1, Math.round(Math.hypot(tx - x, ty - y) / 5));
    for (let i = 1; i <= n; i++) {
      far += Math.hypot(tx - x, ty - y) / n / TILE;
      g.fx.push({ kind: 'spark', x: x + ((tx - x) * i) / n, y: y + ((ty - y) * i) / n, t: -far / WIRE_SPEED, life: 0.35, vx: 0, vy: 0, color: MOTE.lightning! });
    }
    [x, y] = [tx, ty];
    path.push(x, y);
  }
  if (path.length > 2) g.emit('wire', path[0]!, path[1]!, { kind: 'cable', tx: x, ty: y, path, who: 'thing', mat: 'metal', actor: a });
}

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
      // (However it came on: struck here, or at the bars it feeds.)
      if (g.flag(f) && a.d.live === false) runSparks(a, g);
      a.d.live = g.flag(f);
    },
    touch: () => (spellId === 'gale' ? 'whir' : 'crackle'),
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

/** Pixels a second at which a saw (kind "saw") runs up and down its track. */
const SAW_SPEED = 104;
/** Left edge of the wheel of a saw. */
export function sawAt(a: Actor): number {
  const far = Math.max(1, a.w - TILE);
  const way = Number(a.d.way ?? 0) % (2 * far);
  return a.x + (way > far ? 2 * far - way : way);
}

BEHAVIORS.mechanism = {
  init(a) {
    // (A press in the way is drawn as one. The same machine with water pouring down it is a pump: it works something.)
    a.sprite = `mech:${str(a, 'kind') || 'jet'}${str(a, 'kind') === 'crusher' && str(a, 'flag') === '' ? ':press' : ''}`;
    a.layer = 'floor';
  },
  update(a, g, dt) {
    a.frozen = Math.max(0, a.frozen - dt);
    const f = str(a, 'flag');
    if (f !== '') g.setFlag(f, a.frozen > 0);
    const jet = (str(a, 'kind') || 'jet') === 'jet';
    const beat = (g.time + (a.homeX + a.homeY) * 0.01) % 3;
    const on = a.frozen <= 0 && (!jet || beat < 1.8);
    a.d.on = on;
    a.d.soon = jet && beat > 2.4;
    a.frame = a.frozen > 0 ? 3 : on ? 1 + (Math.floor(g.time * 8) % 2) : 0;
    const saw = str(a, 'kind') === 'saw';
    if (saw && on) a.d.way = Number(a.d.way ?? 0) + SAW_SPEED * dt;
    if (on) g.harm(num(a, 'damage', 2), { x: saw ? sawAt(a) + TILE / 2 : a.x + a.w / 2, y: a.y + a.h / 2 }, inBox((saw ? sawAt(a) : a.x) + 2, a.y + 2, (saw ? TILE : a.w) - 4, a.h - 4));
  },
  spell(a, g, spell) {
    if (spell === 'frost') {
      a.frozen = FROZEN;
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
    if (!g.sfx.includes('slam')) g.sfx.push('slam');
    g.emit('crash', a.x + a.w / 2, a.y + a.h / 2, { power: 2, mat: 'wood', who: 'thing', actor: a });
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
      // It takes his weight: the planks creak, and the sail stirs.
      a.d.boardAt = g.time;
      g.sfx.push('creak');
      g.emit('feel', a.x + a.w / 2, a.y + a.h - 3, { kind: 'raft', who: 'thing', mat: 'wood', power: 0.5, actor: a });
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
      rideRaft(g, a);
      return;
    }
    a.x += vx * step;
    a.y += vy * step;
    rideRaft(g, a);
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
    // (`bare`: the fire is part of a larger picture on the map)
    a.sprite = a.props.bare === true ? '' : 'rest';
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
    dogRests(g);
    g.say('', 'You sit by the fire for a while. Your hearts are full again.');
    return true;
  },
};

// ---------------------------------------------------------------- enemies
const onScreen = (a: Actor, g: Game): boolean => a.x + a.w > g.cam.x + 2 && a.x < g.cam.x + VIEW_W - 2 && a.y + a.h > g.cam.y + 2 && a.y < g.cam.y + VIEW_H - 2;

function enemyHit(a: Actor, g: Game, hit: Hit): boolean {
  const def = a.def;
  if (!def) return false;
  if (a.d.hid || a.d.plunge !== undefined || untouched(a, g)) return true;
  if (def.ghost && g.revealT <= 0) return true;
  const clang = (): boolean => {
    g.sfx.push('clang');
    if (g.time - Number(a.d.rang ?? -9) > 0.2) {
      a.d.rang = g.time;
      g.play(hit.spell === 'flame' ? 'fx:steam' : 'fx:clank', a.x + a.w / 2, a.y + a.h / 2, 0.25);
    }
    return true;
  };
  if (shielded(a, g, hit)) {
    if (def.moves) a.d.saw = true;
    shieldHit(a, g, hit);
    return clang();
  }
  if (hit.spell && def.immune?.includes(hit.spell)) return clang();
  if (def.armor) {
    if (hit.spell === def.armor) {
      a.d.bare = g.time + 5;
      a.stun = Math.max(a.stun, 1.2);
      // The coat comes off (see the :bare sprites).
      took(a, g, hit.spell);
      g.emit('bare', a.x + a.w / 2, a.y + a.h / 2, { kind: hit.spell, mat: materialOf(a), who: 'foe', actor: a });
      for (let i = 0; i < 8; i++) g.pop(a.x + a.w / 2, a.y + a.h / 2, 'spark', MOTE[hit.spell] ?? '#ffe066');
    }
    if (Number(a.d.bare ?? 0) < g.time && !openNow(a, g)) return clang();
  }
  if (def.moves) {
    if (unmask(a, g, hit) || foeAnswer(a, g, hit)) return true;
    if (softNow(a, g) && !def.weak?.includes(hit.spell ?? '')) {
      if (a.inv <= 0) g.damage(a, hit.dmg * 2, hit.kx, hit.ky);
      return true;
    }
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
    if (def?.moves) foeInit(a, g);
    if (!def || (str(a, 'flag') !== '' && g.flags.has(str(a, 'flag')))) a.dead = true;
  },
  hit: enemyHit,
  spell(a, g, spell) {
    const def = a.def;
    if (!def || shielded(a, g, g.blow)) return;
    if (def.moves ? foeSpell(a, g, spell) : a.d.hid) return;
    if (spell === 'frost' && def.freezable !== false) {
      a.frozen = Math.max(a.frozen, 3); // (Some freeze harder, see foes/spells.ts.)
      g.sfx.push('freeze');
    } else if (spell === 'flame') {
      a.frozen = 0;
      a.burn = 2;
    }
  },
  update(a, g, dt) {
    const def = a.def;
    if (!def) return;
    if (plunging(a, g)) return;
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
        g.pop(a.x + a.w / 2, a.y, '~flame', '#f1a64e');
        a.hp -= 0.5;
        if (a.hp <= 0) return g.kill(a);
      }
    }
    if (def.moves && carried(a, g, dt)) return keepIn(a, g);
    if (def.poses && !def.moves) dressPlain(a, g);
    if (a.frozen > 0) {
      a.frozen -= dt;
      a.t -= dt;
      if (def.moves) keepIn(a, g);
      return;
    }
    if (a.stun > 0) {
      a.stun -= dt;
      a.t -= dt;
      if (def.moves) {
        keepIn(a, g);
        dressDazed(a, g);
      }
      return;
    }
    if (def.moves) return foeUpdate(a, g, dt);
    const to = aim(a, g);
    const sight = (def.sight ?? 80) * (1 - g.ring('shadows'));
    // (`aim` turns to the echo when there is one it can see.)
    const lured = mark(a, g).echo;
    const sees = lured || (to.dist < sight && !g.p.hidden);
    if (def.faceShield) turnShield(a, to, dt);
    const walk = (vx: number, vy: number, speed: number): { hitX: boolean; hitY: boolean } => {
      if (def.faceShield) {
        // (It turns its shield in its own time.)
      } else if (Math.abs(vx) > Math.abs(vy)) a.facing = vx < 0 ? 'left' : 'right';
      else if (vy !== 0) a.facing = vy < 0 ? 'up' : 'down';
      const [x0, y0] = [a.x, a.y];
      const r = g.move(a, vx * speed * dt, vy * speed * dt, def.fallsIn === true && a.state === 'lunge' ? 'fly' : mover, a);
      // (A shield in the doorway would leave him no way in: its bearer stops short of it.)
      if (def.faceShield && inDoorway(a, g) && !inDoorway({ ...a, x: x0, y: y0 }, g)) {
        [a.x, a.y] = [x0, y0];
        return { hitX: vx !== 0, hitY: vy !== 0 };
      }
      return r;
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
        // (`pace`: the first fight goes easy on whoever has lost it twice, see opening.ts.)
        if (sees) walk(to.x, to.y, def.speed * Number(a.d.pace ?? 1));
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
          if (ranIn(a, g)) return;
          if (a.t > 0.3 || r.hitX || r.hitY) set('rest');
        } else if (a.state === 'rest') {
          if (a.t > 0.7) set('idle');
        } else if (sees && to.dist < 44) set('windup');
        else if (sees) {
          // (With a hole between them it does not go round: it runs for it. So a lunge can end in the hole.)
          const r = walk(to.x, to.y, def.speed);
          if (def.fallsIn === true && to.dist < 72 && (r.hitX || r.hitY)) set('windup');
        }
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
            g.harm(def.slam ?? def.dmg, { x: cx, y: cy }, inCircle(cx, cy, 26));
            set('rest');
          }
        } else if (a.state === 'rest') {
          if (a.t > 1.1) set('idle');
        } else if (sees && to.dist < 22) set('windup');
        else if (sees) walk(to.x, to.y, def.speed);
        else wander(def.speed * 0.4);
        break;
    }
    if (!def.poses) a.frame = Math.floor(g.time * 5) % 2;
    a.d.tele = a.state === 'windup';
    const untouchable = a.d.hid || (def.ghost && g.revealT <= 0 && def.ai !== 'chase');
    if (!untouchable) g.harm(def.dmg, { x: cx, y: cy }, inBox(a.x, a.y, a.w, a.h));
  },
};

// What creatures throw and lay, and what is left of them.
BEHAVIORS.foething = FOETHING;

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
      g.emit('wake', a.x + a.w / 2, a.y + a.h / 2, { kind: str(a, 'boss'), power: 2, who: 'foe', actor: a });
    }
    if (g.cinema.entrance(g, str(a, 'boss'), def.name)) return;
    a.frozen = Math.max(0, a.frozen - dt);
    a.stun = Math.max(0, a.stun - dt);
    // Words still to be said on the way in: it sleeps on until the hero has walked into them (or into its sight).
    if (a.state === 'sleep' && !inView(a, g) && g.sceneWaiting(a.room)) {
      a.t = 0;
      return;
    }
    const heard = g.sfx.length;
    def.update?.(a, g, dt);
    cues(g, a, heard);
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
