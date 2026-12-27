// The creatures of the Fractured Temple and the Veil in their own rooms: who
// stands where, and that a hero with sword and Lightning alone beats them there.
import { describe, expect, it } from 'vitest';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell } from '../src/core/progression';
import type { Actor } from '../src/game/types';
import { striker } from './foes_lab';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink'];
/** Rooms of d08 by the corner of their place in the grid. */
const at = (map: string, x: number, y: number): string[] => maps.get(map)!.entities.filter((e) => e.type === 'enemy' && Math.floor(e.x / 10) === x && Math.floor(e.y / 9) === y).map((e) => String(e.props.kind).slice(4)).sort();

function enter(map: string, spawn: string, x: number, y: number): Sim {
  const s = sim(maps, map, spawn);
  for (const p of SPELLS) s.g.save.progress = acquireSpell(s.g.save.progress, p);
  Object.defineProperty(s.g, 'relics', { value: 7 });
  s.place(x, y);
  s.step(40);
  s.place(x, y);
  return s;
}
/** Sword, and Lightning at whoever wears a coat for it. Seconds until all of `room` lie, or null. */
function clear(s: Sim, room: string, seconds: number): { won: number | null; most: number; hurt: number } {
  const g = s.g;
  const go = striker(s);
  const all = (): Actor[] => g.actors.filter((a) => a.type === 'enemy' && a.room === room && !a.dead && !a.off && !a.remove);
  let most = 0;
  let hurt = 0;
  let still = 0;
  let [lx, ly] = [0, 0];
  for (let f = 0; f < seconds * 60; f++) {
    const foes = all();
    most = Math.max(most, foes.length);
    if (foes.length === 0) return { won: f / 60, most, hurt };
    const a = foes.sort((p, q) => Math.hypot(p.x - g.p.x, p.y - g.p.y) - Math.hypot(q.x - g.p.x, q.y - g.p.y))[0]!;
    if (g.save.hp < 6) hurt++;
    g.save.hp = 6;
    const step = go(a);
    const dx = a.x + a.w / 2 - g.p.x - 5;
    const dy = a.y + a.h / 2 - g.p.y - 4;
    if (a.def!.armor === 'lightning' && f % 90 === 0 && Math.hypot(dx, dy) < 50) {
      g.save.spell = 'lightning';
      g.p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      step.held = ['spell'];
    }
    // Round what stands in the way, and round holes.
    still = Math.hypot(g.p.x - lx, g.p.y - ly) < 0.2 && step.held.length === 0 ? still + 1 : Math.max(0, still - 2);
    [lx, ly] = [g.p.x, g.p.y];
    let [x, y] = [step.x, step.y];
    const pit = (u: number, v: number): boolean => { const k = g.terrainAtPx(g.p.x + 5 + u * 12, g.p.y + 4 + v * 12); return k === TERRAIN.pit || k === TERRAIN.solid; };
    if (still > 6 || pit(x, y)) {
      const turns = [0.8, -0.8, 1.6, -1.6, 2.4, -2.4];
      const side = Math.floor(f / 90) % 2 ? 1 : -1;
      for (const t of turns) {
        const [c, n] = [Math.cos(t * side), Math.sin(t * side)];
        const [u, v] = [x * c - y * n, x * n + y * c];
        if (!pit(u, v)) { [x, y] = [u, v]; break; }
      }
    }
    s.step(1, { x, y }, step.held);
  }
  return { won: null, most, hurt };
}
const T = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

describe('The creatures of the Fractured Temple', () => {
  it('stand where they are planned', () => {
    expect(at('d08_f1', 1, 1)).toEqual(['hum_mite', 'hum_mite', 'veil_acolyte']);
    expect(at('d08_f1', 2, 1)).toEqual(['hum_mite', 'hum_mite', 'veil_acolyte']);
    expect(at('d08_f1', 3, 1)).toEqual(['gloom_eye']);
    expect(at('d08_f2', 1, 2)).toEqual(['fracture_golem', 'shield_sentinel', 'veil_acolyte']);
    expect(at('d08_f2', 2, 0)).toEqual(['shield_sentinel', 'shield_sentinel', 'wisp']);
    expect(at('d08_f3', 1, 2)).toEqual(['shield_sentinel', 'shield_sentinel', 'veil_acolyte', 'wisp']);
    expect(at('d08_f3', 2, 1)).toEqual(['fracture_golem', 'hum_mite', 'hum_mite']);
  });
  it('the Lost Doorway keeps three cells from every real door', () => {
    const m = maps.get('d08_f1')!;
    const e = m.entities.find((o) => o.props.kind === 'd08_gloom_eye')!;
    for (const d of m.entities.filter((o) => o.type === 'door')) expect(Math.hypot(d.x - e.x, d.y - e.y), d.id).toBeGreaterThanOrEqual(3);
  });
  const ROOMS: [string, string, number, number, [number, number], number, number][] = [
    ['d08_f1', 'entrance', 1, 1, [4, 6], 3, 70],
    ['d08_f1', 'entrance', 2, 1, [0, 3], 3, 70],
    ['d08_f1', 'entrance', 3, 1, [7, 3], 1, 40],
    ['d08_f2', 'f2_down', 1, 2, [0, 3], 3, 150],
    ['d08_f2', 'f2_down', 2, 0, [4, 6], 2, 150],
    ['d08_f3', 'f3_down', 1, 2, [0, 3], 2, 170],
    ['d08_f3', 'f3_down', 2, 1, [4, 6], 3, 150],
  ];
  for (const [map, spawn, cx, cy, [rx, ry], most, seconds] of ROOMS) it(`${map} r${cx}_${cy}: sword and Lightning are enough, ${most} at once`, () => {
    const s = enter(map, spawn, ...T(cx, cy, rx, ry));
    const r = clear(s, `r${cx}_${cy}`, seconds);
    expect(r.won, `left: ${s.g.actors.filter((a) => a.type === 'enemy' && a.room === `r${cx}_${cy}` && !a.dead && !a.off).map((a) => `${String(a.props.kind)} ${a.hp} at ${Math.round(a.x)},${Math.round(a.y)}`).join('; ')}; he at ${Math.round(s.g.p.x)},${Math.round(s.g.p.y)}`).not.toBeNull();
    expect(r.most).toBe(most);
  });
});

describe('The creatures of the Veil', () => {
  it('stand where they are planned', () => {
    const foes = maps.get('veil')!.entities.filter((e) => e.type === 'enemy').map((e) => `${String(e.props.kind).slice(5)} ${e.x},${e.y}`).sort();
    expect(foes).toEqual(['husk 31,12', 'mote 23,19', 'mote 31,22', 'mote 33,21', 'mote 34,19', 'shade 30,18', 'shardling 32,14', 'stalker 33,25', 'stalker 34,11', 'wisp 30,10', 'wisp 35,17']);
    const c = maps.get('veil_citadel')!.entities.filter((e) => e.type === 'enemy' && e.props.flag).map((e) => `${String(e.props.flag)} ${String(e.props.kind)}`).sort();
    expect(c).toEqual(expect.arrayContaining(['veil.c3_lurker veil_lurker', 'veil.c5_a veil_lurker', 'veil.c5_b veil_warden', 'veil.c5_c veil_stalker']));
    for (const e of maps.get('veil')!.entities.filter((o) => o.type === 'enemy')) expect(maps.get('veil')!.collision[e.y * maps.get('veil')!.width + e.x], `${String(e.props.kind)} ${e.x},${e.y}`).toBe(TERRAIN.floor);
  });
});
