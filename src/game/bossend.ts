// The end of a dungeon, the same in all eight: the stone hangs in its seal behind the guardian; the guardian falls and
// the seal breaks; the hero touches the stone, it goes into the wand, and with that wand he shuts the gateway; the ring
// in the floor wakes, and whoever walks onto it may be lifted out to the front door.
//
// What a dungeon has to say (its map, content-src/maps/d0N.ts): one `relic` in the boss room ({ dungeon, id, wall }), on
// the floor cell in front of the wall it hangs at, and one `wayring` ({ dungeon }), 2 x 2 cells. Colours: SEAL_INK in
// src/platform/art/seal.ts. Scripts: `boss_down_d0N` (["bossend","unseal"]) and `relic_d0N` (["bossend","ring"]).
//
// What is saved: the guardian is down (progress) / the stone is in the wand (progress) / the gateway is shut (the flag
// `restored.d0N`). Everything here is worked out from these three, so a save made between any two of them is whole.
//
// THE MOMENT THE GATEWAY SHUTS is `shutGateway`: the flag `restored.d0N` and the event 'gateway' (kind: the dungeon,
// x and y: the spot where the seal hung), both in the same frame, with the boss room on the screen.

import { PLAYER, VIEW_H, VIEW_W } from '../core/config';
import { cameraFor } from '../core/camera';
import { isDungeonComplete, isRelicAvailable } from '../core/progression';
import './cinema/sound_end';
import { answering } from './bells';
import { DUNGEONS, SCRIPTS } from './data';
import type { Game } from './game';
import type { Actor, Behavior, Draw, ScriptStep } from './types';

/** Seconds. */
export const END = {
  /** The camera's way to the stone, and back. */
  look: 0.5,
  /** The seal cracks; its pieces fly off, and the stone stands free. */
  crack: 0.7, burst: 1.1,
  /** Touch: the wand draws the light in, then the chord and what stays of it. */
  rise: 1.65, chord: 0.85,
  /** After the picture of the gateway: the last of it goes out in the room. */
  shut: 0.55,
  /** The ring lights, piece by piece, and stands in its light. */
  ring: 1.15, ringRest: 0.45,
  /** He is lifted out. */
  lift: 1.25,
};
/** The ring asks when the hero's middle is this near to its own (pixels), and is ready to ask again beyond `off`. */
const RING = { on: 9, off: 19 };
const PUSH = 220;

const str = (a: Actor, k: string): string => String(a.props[k] ?? '');
const heroX = (g: Game): number => g.p.x + PLAYER.hitboxW / 2;
const heroY = (g: Game): number => g.p.y + PLAYER.hitboxH / 2;
const INTO: Record<string, readonly [number, number]> = { n: [0, 1], e: [-1, 0], w: [1, 0], s: [0, -1] };
/** From the wall it hangs at into the room. */
const into = (a: Actor): readonly [number, number] => INTO[str(a, 'wall')] ?? INTO.n!;

/** Middle of the stone in its seal, in map pixels (the renderer and the effects ask as well). */
export function stoneAt(a: Actor): { x: number; y: number } {
  const [dx, dy] = into(a);
  return { x: a.x + 8 - dx * 4, y: a.y + (dy > 0 ? -1 : 0) };
}
export const sealed = (a: Actor): boolean => a.d.seal !== 'off';
/** Middle of the gateway: a ring of stone in the wall behind the seal, full of violet light until it is shut. */
export function gateAt(a: Actor): { x: number; y: number } {
  const [dx, dy] = into(a);
  return dy > 0 ? { x: a.x + 8, y: a.y - 8 } : { x: a.x + 8 - dx * 15, y: a.y + 2 };
}
const relicOf = (g: Game, d: string): Actor | undefined => g.actors.find((a) => a.type === 'relic' && str(a, 'dungeon') === d);
const ringOf = (g: Game, d: string): Actor | undefined => g.actors.find((a) => a.type === 'wayring' && str(a, 'dungeon') === d);
/** The stone calls as far as this, the ring hums as far as that (pixels), and neither through a wall. */
const HEARD = { call: 110, hum: 72 };
const near = (g: Game, a: Actor, far: number): boolean => a.room === (g.room?.id ?? null) && Math.hypot(heroX(g) - a.x - a.w / 2, heroY(g) - a.y - a.h / 2) < far;
/** Is the gateway of this dungeon shut? */
export const gateShut = (g: Game, d: string): boolean => isDungeonComplete(g.save.progress, d) && g.flags.has(`restored.${d}`);

// ----------------------------------------------------------------- the stone
function relicState(a: Actor, g: Game): void {
  const d = str(a, 'dungeon');
  a.d.gone = g.save.progress.dungeons[d]?.relicCollected === true;
  a.d.shown = isRelicAvailable(g.save.progress, d);
  a.frame = a.d.shown ? 1 : 0;
}

export const RELIC: Behavior = {
  init(a, g) {
    a.sprite = 'aetherstone';
    a.d.seal = g.save.progress.dungeons[str(a, 'dungeon')]?.bossDefeated === true ? 'off' : 'on';
    a.d.at = -99;
    relicState(a, g);
  },
  update(a, g, dt) {
    relicState(a, g);
    // (The scene of the seal was cut off by something from outside: it is broken all the same. While a scene runs
    // it is that scene's to break: from the last blow until it cracks, the stone is seen in its seal.)
    if (a.d.shown && sealed(a) && !g.script.active) a.d.seal = 'off';
    if (a.d.gone) return;
    const p = g.p;
    const on = (m: number): boolean => p.x < a.x + 16 - m && p.x + PLAYER.hitboxW > a.x + m && p.y < a.y + 16 - m && p.y + PLAYER.hitboxH > a.y + m - 2;
    if (a.d.shown) {
      if (a.d.held === true && !on(-STEPPED_OFF)) a.d.held = false;
      if (on(1)) return touchStone(a, g);
      // It calls, softly, as long as nobody comes.
      a.d.call = Number(a.d.call ?? 0.4) - dt;
      if (Number(a.d.call) <= 0) {
        a.d.call = 2.6;
        if (near(g, a, HEARD.call)) g.sfx.push('stone_call');
      }
      return;
    }
    // The seal throws him back: into the room, and away from its middle.
    if (!on(2) || g.time - Number(a.d.shoved ?? -9) < 0.25 || p.dead || p.fallT > 0) return;
    a.d.shoved = g.time;
    const s = stoneAt(a);
    const [ix, iy] = into(a);
    const x = heroX(g) - s.x + ix * 14;
    const y = heroY(g) - s.y + iy * 14;
    const l = Math.hypot(x, y) || 1;
    p.dodgeT = 0;
    p.kx = (x / l) * PUSH;
    p.ky = (y / l) * PUSH;
    g.sfx.push('seal_push');
    g.emit('sealed', s.x, s.y + 6, { dx: x / l, dy: y / l, kind: str(a, 'dungeon'), who: 'thing', actor: a });
  },
  hit(a, g, hit) {
    if (!sealed(a)) return false;
    a.d.rung = g.time;
    if (hit.kind !== 'spell' || g.time - Number(a.d.rungAt ?? -9) > 0.3) g.sfx.push('seal_ring');
    a.d.rungAt = g.time;
    const s = stoneAt(a);
    g.emit('sealed', s.x, s.y + 6, { kind: str(a, 'dungeon'), who: 'thing', actor: a, power: 0.5 });
    return true;
  },
  interact(a, g) {
    if (!a.d.shown) return false;
    touchStone(a, g);
    return true;
  },
  draw: drawStone,
};

/**
 * What he has to do before he takes a stone: while `when` holds, a touch plays `script` in place of the stone going into
 * the wand, and every later touch plays `again`, which has to do it for him. (A script `before_relic_d0N` with nothing
 * more to it plays once and is all there is.)
 */
interface Before { when: string; script: string; again?: string }
export const BEFORE_STONE: readonly Before[] = [
  // The last one: they have to be told first.
  { when: 'relics>=7,!bell.last', script: 'last_bell', again: 'last_bell_auto' },
];
/** Pixels between him and the stone (his reach) before it minds him again. */
const STEPPED_OFF = 14;

/** He touches the free stone. It ignores whoever has just been told something, until he has stepped off it. */
function touchStone(a: Actor, g: Game): void {
  if (a.d.held === true || g.script.active) return;
  const d = str(a, 'dungeon');
  // (He has rung, and is listening.)
  if (g.actors.some((o) => o.type === 'bell' && o.room === a.room && answering(o) && g.cond(o.props.when) && str(o, 'heard') !== '')) return;
  const own = `before_relic_${d}`;
  for (const b of [...BEFORE_STONE, { when: `!seen.${own}`, script: own } as Before]) {
    if (!g.cond(b.when) || a.d.done === b.script) continue;
    const id = g.flags.has(`seen.${b.script}`) ? (b.again ?? '') : b.script;
    if (!SCRIPTS[id]) continue;
    a.d.held = true;
    // (Whatever became of it: nobody is kept from his stone for good.)
    if (id === b.again) a.d.done = b.script;
    g.setFlag(`seen.${b.script}`);
    g.run(id);
    return;
  }
  g.takeRelic(d);
}

/** Two numbers from 0 to 1 for the n-th piece of the seal. */
const dice = (n: number): [number, number] => [(n * 0.618034) % 1, (n * 0.754878 + 0.31) % 1];

function drawStone(a: Actor, g: Game, d: Draw): void {
  const kind = str(a, 'dungeon');
  const { x, y } = stoneAt(a);
  const t = g.time - Number(a.d.at);
  const calm = g.save.settings.reduceFlash;
  const beat = Math.floor(g.time * 6);
  // The gateway in the wall. Shut, the last of its light runs out of it, and the empty ring of stone stays.
  const gate = gateAt(a);
  const north = into(a)[1] > 0;
  const gone = g.time - Number(a.d.shut ?? -99);
  // (Back from the picture of its closing it is as good as empty already.)
  const drunk = a.d.full !== undefined && g.time - Number(a.d.full) > END.chord + 0.05;
  const f = !gateShut(g, kind) ? (drunk ? 5 : 1 + (Math.floor(g.time * 5) % 4)) : gone < 0.3 ? 6 + Math.floor(gone / 0.15) : 0;
  d.sprite(`${north ? 'gatefront' : 'gateside'}:${kind}`, f, gate.x - (north ? 22 : 10), gate.y - 20, { flip: into(a)[0] < 0 });
  // The plate in the floor stays when everything else has gone.
  d.sprite('sealplate', sealed(a) ? 1 + (Math.floor(g.time * 3) % 2) : 0, a.x - 4, a.y + 6);
  if (a.d.gone) return;
  const bob = Math.round(Math.sin(g.time * 2.4) * 2);
  if (sealed(a)) {
    const rung = g.time - Number(a.d.rung ?? -9) < 0.12 || g.time - Number(a.d.shoved ?? -9) < 0.12;
    const crack = a.d.seal === 'crack' ? Math.min(3, 1 + Math.floor((t / END.crack) * 3)) : 0;
    // It strains against the bands: the last tremble before they give way.
    const jx = crack > 0 && !calm ? (Math.floor(t * 24) % 2 === 0 ? 1 : 0) * (crack > 1 ? 1 : 0) : 0;
    d.sprite(`seal:${kind}`, beat % 4, x - 24, y - 21, { flash: rung && !calm });
    // (Its own green from the start, only asleep; it wakes as the bands crack.)
    d.sprite('aetherstone', crack > 2 ? 1 : crack > 0 ? 4 : 0, x - 8 + jx, y - 10 + bob);
    d.sprite(`sealfront:${kind}`, crack > 0 ? 3 + crack : beat % 4, x - 24, y - 21, { flash: rung && !calm });
    return;
  }
  // Free: it hangs over its plate, one step nearer.
  const k = Math.min(1, t / 0.5);
  const [ix, iy] = into(a);
  const sx = x + ix * 4 * k;
  const sy = y + iy * 6 * k;
  d.rect(sx - 4, a.y + 13, 8, 1, '#1f1a24', 0.35);
  d.sprite('aetherstone', t < 0.1 && !calm ? 3 : 1 + (Math.floor(g.time * 2.5) % 2), sx - 8, sy - 10 + bob);
  // What held it: links and shards, thrown outwards, falling, gone.
  if (t < END.burst) for (let i = 0; i < 22; i++) {
    const [u, v] = dice(i + 1);
    const ang = (i / 22) * Math.PI * 2 + u;
    const far = (22 + v * 46) * (1 - (1 - Math.min(1, t / 0.7)) ** 2);
    const px = sx + Math.cos(ang) * (9 + far);
    const h = 26 * t + 14 * v - 90 * t * t;
    const py = Math.min(sy + 14 + Math.sin(ang) * far * 0.6, sy + Math.sin(ang) * (11 + far * 0.6) - h + 12);
    if (t > 0.6 + u * 0.45 && beat % 2 === 0) continue;
    if (t > 0.75 + u * 0.35) continue;
    d.sprite(`sealbit:${kind}`, (i % 3) * 2 + (Math.floor(t * 12 + i) % 2), px - 3, py - 3);
  }
}

// ----------------------------------------------------------------- the ring
export const WAYRING: Behavior = {
  init(a, g) {
    a.layer = 'floor';
    a.sprite = 'wayring';
    a.d.lit = gateShut(g, str(a, 'dungeon'));
    a.d.at = -99;
    a.d.armed = true;
  },
  update(a, g, dt) {
    if (!a.d.lit) {
      if (!gateShut(g, str(a, 'dungeon'))) return;
      wake(a, g);
    }
    const far = Math.hypot(heroX(g) - a.x - a.w / 2, heroY(g) - a.y - a.h / 2);
    a.d.hum = Number(a.d.hum ?? 0) - dt;
    if (Number(a.d.hum) <= 0 && near(g, a, HEARD.hum)) {
      a.d.hum = 2.2;
      g.sfx.push('ring_hum');
    }
    if (far > RING.off) a.d.armed = true;
    else if (far <= RING.on && a.d.armed && g.p.dodgeT <= 0 && g.p.fallT <= 0 && !g.p.dead && !g.fade) {
      a.d.armed = false;
      g.run('way_out');
    }
  },
  draw(a, g, d) {
    const t = g.time - Number(a.d.at);
    // (Two pixels wider than its cells all round.)
    const f = !a.d.lit ? 0 : t < END.ring ? 1 + Math.min(7, Math.floor((t / END.ring) * 8)) : 9 + (Math.floor(g.time * 2.5) % 2);
    d.sprite('wayring', f, a.x + a.w / 2 - 20, a.y + a.h / 2 - 20);
  },
};

function wake(a: Actor, g: Game): void {
  if (a.d.lit) return;
  a.d.lit = true;
  a.d.at = g.time;
  // Whoever stands on it when it wakes has to step off first.
  a.d.armed = Math.hypot(heroX(g) - a.x - a.w / 2, heroY(g) - a.y - a.h / 2) > RING.off;
  g.sfx.push('ring_wake');
  g.emit('wayring', a.x + a.w / 2, a.y + a.h / 2, { kind: str(a, 'dungeon'), who: 'thing', actor: a });
}

// ----------------------------------------------------------------- the scene
/** Turn the camera to a spot of the room, if it is not well in the picture already. Never past the walls of the room. */
export function look(g: Game, x: number, y: number, m: number): boolean {
  const sx = x - g.cam.x;
  const sy = y - g.cam.y;
  if (sx >= m && sx <= VIEW_W - m && sy >= m && sy <= VIEW_H - m) return false;
  const r = g.room;
  const c = r ? cameraFor(x - r.x, y - r.y, VIEW_W, VIEW_H, r.w, r.h) : { x: x - VIEW_W / 2, y: y - VIEW_H / 2 };
  const to = { x: c.x + (r?.x ?? 0), y: c.y + (r?.y ?? 0) };
  if (to.x === g.cam.x && to.y === g.cam.y) return false;
  g.slide = { fx: g.cam.x, fy: g.cam.y, t: 0, time: END.look };
  g.script.camTarget = to;
  return true;
}

/**
 * THE moment: the gateway is shut for good. Once per stone (the script that takes it is the only caller).
 * (In a save of an older version the flag may be there before the stone is taken; the event comes all the same.)
 */
export function shutGateway(g: Game, d: string): void {
  g.setFlag(`restored.${d}`);
  // Written to storage at once, like the fall of the guardian.
  g.requestSave();
  g.saveNow = true;
  const a = relicOf(g, d);
  if (a) a.d.shut = g.time;
  const at = a ? stoneAt(a) : { x: heroX(g), y: heroY(g) };
  g.emit('gateway', at.x, at.y + 6, { kind: d, mat: 'rift', power: 3, actor: a ?? null });
}

/** 1 when the wand has just taken a stone in, sinking to 0 while the hero walks off with it: it shines strongly for a while. */
export function wandFresh(g: Game): number {
  if (g.dungeonId === '') return 0;
  const a = relicOf(g, g.dungeonId);
  return a?.d.full === undefined ? 0 : Math.max(0, 1 - (g.time - Number(a.d.full)) / WAND_FRESH);
}
/** Seconds of play: the ring lights in the first two of them. */
const WAND_FRESH = 9;

/** Whatever was cut off between the stone and the gateway (a save written out in the middle, a jump of the Debug menu) is made good. */
export function settle(g: Game): void {
  for (const d of DUNGEONS) if (isDungeonComplete(g.save.progress, d.id)) g.setFlag(`restored.${d.id}`);
}

/** Steps of ["bossend", what]: more steps to play, or seconds to wait. `skip`: only what stays is done. */
export function bossEndStep(g: Game, what: string, skip: boolean): ScriptStep[] | number {
  const d = g.dungeonId;
  const relic = relicOf(g, d);
  const ring = ringOf(g, d);
  switch (what) {
    // The guardian is down: the camera leans over, the seal goes, the stone is free.
    case 'unseal': return [['bossend', 'look'], ['bossend', 'crack'], ['bossend', 'burst'], ['bossend', 'back']];
    case 'look': return relic && !skip && look(g, relic.x + 8, relic.y + 4, 28) ? END.look : 0;
    // Back to the hero, if the camera has been away.
    case 'back':
      if (!g.script.camTarget) return 0;
      g.script.camTarget = null;
      if (skip) return 0;
      g.slide = { fx: g.cam.x, fy: g.cam.y, t: 0, time: END.look };
      return END.look;
    case 'crack':
      if (!relic) return 0;
      relic.d.seal = 'crack';
      relic.d.at = g.time;
      if (!skip) g.sfx.push('seal_crack');
      return END.crack;
    case 'burst': {
      if (!relic) return 0;
      relic.d.seal = 'off';
      relic.d.at = skip ? -99 : g.time;
      relicState(relic, g);
      if (skip) return 0;
      const s = stoneAt(relic);
      g.sfx.push('seal_break');
      g.shake = Math.max(g.shake, 0.25);
      g.emit('unseal', s.x, s.y, { kind: d, power: 2, who: 'thing', actor: relic });
      return END.burst;
    }
    // The stone goes into the wand.
    case 'power': {
      const n = Math.max(1, Math.min(8, g.relics));
      const s = relic ? stoneAt(relic) : { x: heroX(g), y: heroY(g) - 10 };
      if (relic) relicState(relic, g);
      if (!skip) {
        g.sfx.push(`wand_rise_${n}`);
        g.emit('relic', heroX(g), heroY(g), { kind: d, power: 3, who: 'hero', tx: s.x, ty: s.y });
      }
      return [['pose', 'player', 'lift', 0], ['wait', END.rise], ['bossend', 'chord'], ['pose', 'player']];
    }
    case 'chord':
      if (skip) return 0;
      g.sfx.push(`wand_chord_${Math.max(1, Math.min(8, g.relics))}`);
      g.script.poses.set('player', { name: 'lift', rate: 6, at: g.time });
      if (relic) relic.d.full = g.time;
      return END.chord;
    case 'shut':
      shutGateway(g, d);
      return END.shut;
    // The way out wakes.
    case 'ring': return [['bossend', 'lookring'], ['bossend', 'wake'], ['bossend', 'back']];
    case 'lookring': return ring && !skip && look(g, ring.x + ring.w / 2, ring.y + ring.h / 2, 20) ? END.look : 0;
    case 'wake':
      if (!ring) return 0;
      wake(ring, g);
      if (skip) ring.d.at = -99;
      return END.ring + END.ringRest;
    // Up and out.
    case 'lift': {
      if (skip || !ring) return 0;
      g.p.facing = 'down';
      g.sfx.push('way_out');
      g.emit('wayout', ring.x + ring.w / 2, ring.y + ring.h / 2, { kind: d, power: 2, who: 'hero' });
      return END.lift;
    }
    case 'out': {
      const [map, spawn] = frontDoor(g, d) ?? [];
      // (Once the script is over: what the world has to say outside is a script of its own.)
      if (map && spawn) g.fade = { t: skip ? 0 : 0.6, out: true, then: () => {
        g.enterMap(map, spawn);
        g.sfx.push('way_in');
        g.emit('wayin', heroX(g), heroY(g), { kind: d, power: 1, who: 'hero' });
      } };
      return 0;
    }
    default: return 0;
  }
}

/** Where the front door of a dungeon lets him out: the map and the spawn its own exit leads to. */
export function frontDoor(g: Game, d: string): [string, string] | null {
  for (const m of g.maps.values()) {
    if (m.properties.dungeon !== d) continue;
    for (const e of m.entities) {
      const to = g.maps.get(String(e.props.targetMap ?? ''));
      if (e.type === 'transition' && to?.properties.world === true) return [to.id, String(e.props.targetSpawn)];
    }
  }
  return null;
}

/** What plays when the stone has been touched. */
export function takeSteps(g: Game, d: string, script: ScriptStep[] | undefined): ScriptStep[] {
  return [['bossend', 'power'], ['scene', `gateway_${d}_${g.relics}`], ['bossend', 'shut'], ...(script ?? [['bossend', 'ring']])];
}
