// A proving ground for creatures with moves: puts them into small rooms with a
// hero who stands, walks about or fights, watches every frame and says what is
// wrong. Every creature with `moves` in src/content/enemies has to pass it.

import { TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { cellIndex, setTile, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { ENEMIES } from '../src/game/data';
import { codeOf, thingNames } from '../src/game/foes/cast';
import { PARTS } from '../src/game/foes/parts';
import { LEAST_TELL, TIERS } from '../src/game/foes/turns';
import { FACE } from '../src/game/game';
import type { Actor } from '../src/game/types';
import { openMap, sim, type Sim } from './helpers';

export const movers = (): string[] => Object.keys(ENEMIES).filter((k) => ENEMIES[k]!.moves);

export type Plan = 'stand' | 'walk' | 'near' | 'fight';
export type Floor = 'open' | 'pillars' | 'pits' | 'water';

/** A room of 15 x 11 with walls all round and a second one beside it, joined by an open doorway. */
export function arena(kinds: readonly string[], floor: Floor = 'open', at: readonly (readonly [number, number])[] = [[10, 4], [11, 6], [9, 7], [12, 3], [6, 2]]): GameMap {
  const m = openMap(30, 11, 3, 5);
  const put = (layer: 'objects' | 'ground', x: number, y: number, tile: string, terrain: number): void => {
    setTile(m, layer, x, y, tile);
    m.collision[cellIndex(m, x, y)] = terrain;
  };
  for (let x = 0; x < 30; x++) for (let y = 0; y < 11; y++) if (y === 0 || y === 10 || x === 0 || x === 29 || ((x === 14 || x === 15) && y !== 5)) put('objects', x, y, 'statue', TERRAIN.solid);
  if (floor === 'pillars') for (const [x, y] of [[5, 3], [5, 7], [8, 5], [10, 2], [10, 8]] as const) put('objects', x, y, 'statue', TERRAIN.solid);
  if (floor === 'pits') for (const [x, y] of [[6, 2], [6, 3], [6, 7], [6, 8], [12, 5], [9, 9]] as const) put('ground', x, y, 'pit', TERRAIN.pit);
  if (floor === 'water') for (let x = 5; x < 14; x++) for (let y = 1; y < 10; y++) if (x > 5 || y % 3 === 0) put('ground', x, y, 'water', TERRAIN.deep);
  const room = (id: string, x: number): void => { m.entities.push({ id, type: 'room', x, y: 0, w: 15, h: 11, props: { name: id } }); };
  room('one', 0);
  room('two', 15);
  kinds.forEach((kind, i) => m.entities.push({ id: `foe${i}`, type: 'enemy', x: at[i % at.length]![0], y: at[i % at.length]![1], w: 1, h: 1, props: { kind } }));
  return m;
}
export function enter(m: GameMap, seed = 0): Sim {
  const s = sim(m, 'test', 's');
  for (let i = 0; i < seed * 7; i++) s.g.rand();
  s.g.p.grace = 0;
  return s;
}
export const foesOf = (s: Sim): Actor[] => s.g.actors.filter((a) => a.type === 'enemy');

export interface Report {
  /** What went wrong, in words. */
  faults: string[];
  /** Every move that was begun, how often. */
  moves: Record<string, number>;
  /** Seconds until all had fallen (fight), or null. */
  won: number | null;
  hurt: number;
  /** All of it, for comparing two runs. */
  trace: number;
}

/** Play `seconds` in a room with these creatures and watch every frame. */
export function watch(kinds: readonly string[], plan: Plan, floor: Floor, seconds: number, seed = 0): Report {
  const s = enter(arena(kinds, floor), seed);
  const g = s.g;
  const out: Report = { faults: [], moves: {}, won: null, hurt: 0, trace: 0 };
  const fault = (t: string): void => { if (out.faults.length < 12 && !out.faults.includes(t)) out.faults.push(t); };
  const seen = new Map<string, { state: string; since: number; free: number; warned: number }>();
  let struckAt = -9;
  let fell = -9;
  let swing = 0;
  let dodge = 0;
  const frames = Math.round(seconds * 60);
  for (let f = 0; f < frames; f++) {
    const all = foesOf(s).filter((a) => !a.dead && !a.off && !a.remove);
    if (all.length === 0) {
      out.won = f / 60;
      break;
    }
    // ------------------------------------------------------------ the hero
    let mx = 0;
    let my = 0;
    const held: ('melee' | 'dodge' | 'ranged')[] = [];
    const goal = all.filter((a) => a.d.hid !== true).sort((p, q) => Math.hypot(p.x - g.p.x, p.y - g.p.y) - Math.hypot(q.x - g.p.x, q.y - g.p.y))[0] ?? (plan === 'fight' ? all[0] : undefined); // (Nobody to be seen: he goes to have a look.)
    const dx = goal ? goal.x + goal.w / 2 - (g.p.x + 5) : 0;
    const dy = goal ? goal.y + goal.h / 2 - (g.p.y + 4) : 0;
    const d = Math.hypot(dx, dy);
    if (plan === 'walk') {
      const t = f / 70 + seed;
      mx = Math.cos(t);
      my = Math.sin(t * 1.3);
    } else if (plan === 'near' && goal && d > 26) {
      mx = dx / d;
      my = dy / d;
    } else if (plan === 'fight' && goal) {
      const danger = all.find((a) => (a.d.tele === true && a.t > Number(a.d.tell) - 0.14) || a.state === 'strike');
      if (danger && dodge <= 0 && Math.hypot(danger.x - g.p.x, danger.y - g.p.y) < 60) {
        // Off across the line of the attack.
        const side = f % 240 < 120 ? 1 : -1;
        mx = -Number(danger.d.ay) * side;
        my = Number(danger.d.ax) * side;
        held.push('dodge');
        dodge = 34;
      } else if (floor === 'water' && goal.d.hid !== true && (d > 19 || goal.x > 5 * TILE)) {
        // Nobody can strike while he swims: from the shore, along its row, with the wand.
        my = Math.abs(dy) > 5 ? Math.sign(dy) : 0;
        mx = g.p.x > 4 * TILE ? -1 : my !== 0 ? 0 : g.p.x < 3 * TILE ? 1 : g.p.facing !== 'right' ? 0.2 : 0;
        if (my === 0 && g.p.facing === 'right' && swing <= 0) {
          held.push('ranged');
          swing = 20;
        }
      } else {
        // Into his row or column, then a blow that way.
        const row = Math.abs(dx) >= Math.abs(dy);
        const off = row ? dy : dx;
        if (d > 19 || Math.abs(off) > 7) {
          mx = row && Math.abs(off) > 4 && d < 26 ? 0 : dx / d;
          my = !row && Math.abs(off) > 4 && d < 26 ? 0 : dy / d;
          if (g.p.x === s.g.p.x && f % 120 > 90) [mx, my] = [my, -mx];
        } else {
          mx = row ? Math.sign(dx) : 0;
          my = row ? 0 : Math.sign(dy);
          if (swing <= 0) {
            held.push('melee');
            swing = 20;
          }
        }
      }
    }
    // Now and then he has the right spell for a coat, sees what is hidden, or gets behind a shield.
    if (plan === 'fight' && f % 480 === 0) for (const a of all) {
      if (a.def!.ghost) g.revealT = 5;
      if (a.def!.armor) g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: a.def!.armor, kind: 'spell' });
      if (a.def!.faceShield) a.d.ajar = g.time + 3;
    }
    dodge--;
    swing--;
    const hp = g.save.hp;
    const flying = g.shots.some((o) => o.team === 'enemy') || g.actors.some((o) => o.type === 'foething');
    s.step(1, { x: mx, y: my }, held);
    // ----------------------------------------------------------- what is seen
    const r = g.rooms[0]!;
    const back = g.room?.id !== 'one';
    if (back) {
      s.place(3, 5);
      s.step(1);
    }
    for (const a of foesOf(s)) {
      // (It went off, and itself with it.)
      if (a.dead && seen.get(a.id)?.state === 'windup') struckAt = g.time;
      if (a.dead || a.off || a.remove) continue;
      const def = a.def!;
      const name = String(a.props.kind);
      const e = seen.get(a.id) ?? { state: a.state, since: g.time, free: g.time, warned: -9 };
      seen.set(a.id, e);
      out.trace = (Math.imul(out.trace, 31) + Math.round(a.x * 16) + Math.round(a.y * 16) * 977 + a.frame * 7 + a.hp) | 0;
      if (a.x < r.x + TILE - 0.01 || a.y < r.y + TILE - 0.01 || a.x + a.w > r.x + r.w - TILE + 0.01 || a.y + a.h > r.y + r.h - TILE + 0.01) fault(`${name} is outside its room at ${a.x.toFixed(1)}, ${a.y.toFixed(1)} (${a.state} ${String(a.d.mv)})`);
      if (a.d.air !== true && a.d.hid !== true && !a.d.on && g.terrainAtPx(a.x + a.w / 2, a.y + a.h / 2) === TERRAIN.solid) fault(`${name} stands in a wall (${a.state} ${String(a.d.mv)})`);
      const under = g.terrainAtPx(a.x + a.w / 2, a.y + a.h / 2);
      if (a.d.air !== true && a.d.plunge === undefined && !def.flying && (under === TERRAIN.pit || under === TERRAIN.lava)) fault(`${name} stands over a hole (${a.state} ${String(a.d.mv)})`);
      if (!Number.isInteger(a.frame) || a.frame < 0 || a.frame >= def.poses!.length) fault(`${name}: no picture ${a.frame} (${String(a.d.pose)})`);
      if ((a.d.tele === true) !== (a.state === 'windup')) fault(`${name}: tele is ${String(a.d.tele)} in ${a.state}`);
      for (const [k, v] of Object.entries(a.d)) if (!['number', 'string', 'boolean', 'undefined'].includes(typeof v) || Number.isNaN(v)) fault(`${name}: a.d.${k} is ${String(v)}`);
      if (a.state !== e.state) {
        if (a.state === 'windup') {
          // (Not when he has just been put back: the picture was elsewhere.)
          const id = `${name}.${String(a.d.mv)}`;
          out.moves[id] = (out.moves[id] ?? 0) + 1;
          if (codeOf(a).afar !== true && !back && g.time - fell > 0.3 && (a.x < g.cam.x || a.y < g.cam.y || a.x + a.w > g.cam.x + VIEW_W || a.y + a.h > g.cam.y + VIEW_H)) fault(`${name} begins ${String(a.d.mv)} outside the picture`);
          e.free = g.time;
        }
        // (Over in the frame in which it began: against a wall, with him between.)
        if (a.state === 'strike' || (a.state === 'rest' && e.state === 'windup')) {
          const long = g.time - e.since;
          if (e.state !== 'windup') fault(`${name} strikes out of ${e.state}, without a warning`);
          else if (long < Math.max(LEAST_TELL, TIERS[def.tier ?? 0]!.tell) - 0.035) fault(`${name}.${String(a.d.mv)} warns for only ${long.toFixed(2)} s`);
          e.warned = g.time;
          struckAt = g.time;
        }
        e.state = a.state;
        e.since = g.time;
      }
      if (a.state === 'strike') struckAt = g.time;
      if (g.time - e.since > 9 && a.state !== 'idle') fault(`${name} has been in ${a.state} for 9 s`);
      if (a.d.met !== true || a.state === 'notice') e.free = g.time;
      // (What cannot walk can only wait for him.)
      if (def.speed === 0 && Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4) > Math.max(...def.moves!.map((m) => m.when?.near ?? 0)) - 2) e.free = g.time;
      // Awake and with him in the same room it has to do something now and then.
      if ((plan === 'near' || plan === 'stand') && a.d.met === true && g.time - e.free > 14) fault(`${name} has done nothing for 14 s (${a.state}, ${Math.round(Math.hypot(a.x - g.p.x, a.y - g.p.y))} px away)`);
    }
    const lost = hp - g.save.hp;
    if (g.p.fallT > 0) fell = g.time;
    if (lost > 0 && g.time - fell < 1) g.save.hp = 6; // (He has walked into a hole.)
    else if (lost > 0) {
      out.hurt++;
      const pricks = foesOf(s).some((a) => a.def!.thorns);
      if (g.time - struckAt > 0.1 && !flying && !pricks) fault(`${kinds.join('+')}: he was hurt out of nowhere`);
      const worst = Math.max(...kinds.map((k) => Math.max(...ENEMIES[k]!.moves!.map((m) => m.dmg))));
      if (lost > worst) fault(`${kinds.join('+')}: one blow took ${lost}`);
      g.save.hp = 6;
    }
    if (g.actors.filter((o) => o.type === 'foething' && !o.remove).length > 8) fault('more than eight things lie about');
    if (g.p.dead) fault('he is dead');
    out.trace = (Math.imul(out.trace, 31) + Math.round(g.p.x * 16) + g.shots.length) | 0;
  }
  return out;
}

/** Faults in the row itself. */
export function readRow(kind: string): string[] {
  const def = ENEMIES[kind]!;
  const tier = TIERS[def.tier ?? 0]!;
  const out: string[] = [];
  const poses = new Set(def.poses ?? []);
  const known = (list: string | undefined, where: string): void => { for (const p of (list ?? '').split(',').filter(Boolean)) if (!poses.has(p)) out.push(`${kind}: ${where} asks for a picture "${p}"`); };
  if (def.poses?.[0] !== 'rest') out.push(`${kind}: the first picture is not "rest"`);
  if (!poses.has('hurt')) out.push(`${kind}: no picture "hurt"`);
  if (def.tier === undefined) out.push(`${kind}: no tier`);
  if (!def.size || !def.view || !def.mat) out.push(`${kind}: size, view and mat are needed`);
  known(def.life?.play?.join(), 'life');
  const code = codeOf({ props: { kind } } as unknown as Actor);
  for (const m of def.moves!) {
    if (!PARTS[m.part] && !code.moves?.[m.id]) out.push(`${kind}.${m.id}: no part "${m.part}"`);
    if (m.tell < Math.max(LEAST_TELL, tier.tell)) out.push(`${kind}.${m.id}: warns ${m.tell} s, tier ${def.tier} needs ${tier.tell}`);
    if ((m.open ?? 0) < tier.open && (m.dmg > 0 || m.open !== undefined)) out.push(`${kind}.${m.id}: open for ${m.open} s, tier ${def.tier} needs ${tier.open}`);
    if (m.dmg > 1 && ((def.tier ?? 0) < 2 || m.tell < 0.6)) out.push(`${kind}.${m.id}: two half hearts are not allowed here`);
    if ((m.hold ?? 0) > 0.8) out.push(`${kind}.${m.id}: holds longer than 0.8 s`);
    if (m.thing && !thingNames().includes(m.thing)) out.push(`${kind}.${m.id}: no thing "${m.thing}"`);
    known(m.pose, `${m.id}.pose`);
    known(m.act, `${m.id}.act`);
    known(m.after, `${m.id}.after`);
  }
  for (const x of def.answer ?? []) if (x.to !== 'hurt' && (x.again ?? 1.6) < 1.6) out.push(`${kind}: answers again after ${x.again} s`);
  return out;
}

export interface Bout { won: number | null; moves: string[]; begun: number; left: number }
/** Walks up to `a` (behind a shield: round it) and strikes, nothing else. Returns the frame for one step; call it every frame. */
export function striker(s: Sim): (a: Actor) => { x: number; y: number; held: ('melee' | 'spell')[] } {
  const g = s.g;
  let swing = 0;
  return (a) => {
    const look = FACE[a.facing];
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const [px, py] = [g.p.x + 5, g.p.y + 4];
    const shield = a.def!.faceShield === true;
    const front = (px - ax) * look.x + (py - ay) * look.y > -4;
    // (Past its shoulder first, then in behind it.)
    const side = (px - ax) * -look.y + (py - ay) * look.x > 0 ? 1 : -1;
    const [tx, ty] = !shield || !front ? [ax, ay] : [ax - look.y * side * 24 - look.x * 14, ay + look.x * side * 24 - look.y * 14];
    const dx = tx - px;
    const dy = ty - py;
    const d = Math.hypot(dx, dy) || 1;
    const row = Math.abs(dx) >= Math.abs(dy);
    const held: ('melee' | 'spell')[] = [];
    let [x, y] = [dx / d, dy / d];
    if (!(shield && front) && d < 21 && Math.abs(row ? dy : dx) < 8) {
      [x, y] = row ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      if (swing <= 0) {
        held.push('melee');
        swing = 22;
      }
    }
    swing--;
    return { x, y, held };
  };
}
/**
 * One creature against a hero with the sword he has by then (`relics`), who does nothing but walk up to it and strike;
 * no spell, no help. Behind a shield he goes round it. He never dies: what counts is what it gets to do.
 */
export function bout(kind: string, relics: number, seed = 0, seconds = 60, floor: Floor = 'open'): Bout {
  const s = enter(arena([kind], floor), seed);
  const g = s.g;
  Object.defineProperty(g, 'relics', { value: relics });
  const a = foesOf(s)[0]!;
  const go = striker(s);
  let was = '';
  let first = -1;
  const moves: string[] = [];
  for (let f = 0; f < seconds * 60; f++) {
    if (a.dead || a.remove) return { won: (f - Math.max(0, first)) / 60, moves: [...new Set(moves)], begun: moves.length, left: 0 };
    if (g.room?.id !== 'one') s.place(3, 5);
    g.save.hp = 6;
    if (a.def!.ghost) g.revealT = 5;
    const { x, y, held } = go(a);
    if (first < 0 && held.length > 0) first = f;
    s.step(1, { x, y }, held);
    if (a.state === 'windup' && was !== 'windup') moves.push(String(a.d.mv));
    was = a.state;
  }
  return { won: null, moves: [...new Set(moves)], begun: moves.length, left: a.hp };
}
