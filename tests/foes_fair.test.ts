import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import { SWIM_PAUSE } from '../src/game/foes/turns';
import { begin } from '../src/game/foes/table';
import { sceneOrder } from '../src/platform/order';
import { arena, enter, foesOf, movers } from './foes_lab';

const mid = (a: { x: number; y: number; w: number; h: number }): [number, number] => [a.x + a.w / 2, a.y + a.h / 2];

describe('creatures are fair', () => {
  /** Their second move needs a friend, water at his feet, or something he has done to them. */
  const WAITS = new Set([
    'd01_sporeling', 'dusk_bat', 'glass_shard', 'veil_mote', 'post_owl', 'meadow_slime', 'd02_jelly',
    'bramble_hog', 'cinder_imp', 'd01_mossling', 'd03_tunnel_mite', 'rock_crab', 'sheaf_crow',
  ]);
  // At the distance of a sword, for as long as it takes to see what a creature is about.
  it('whoever knows two attacks shows two of them within a short fight', () => {
    const poor: string[] = [];
    for (const kind of movers()) {
      const def = ENEMIES[kind]!;
      if (def.swims || def.moves!.length < 2 || WAITS.has(kind)) continue;
      const seen = new Set<string>();
      for (let seed = 0; seed < 2 && seen.size < 2; seed++) {
        const s = enter(arena([kind], 'open', [[7, 5]]), seed + 1);
        seen.clear();
        for (let f = 0; f < 60 * 22 && seen.size < 2; f++) {
          const a = foesOf(s)[0];
          if (!a || a.dead) break;
          const [x, y] = mid(a);
          const [dx, dy] = [x - s.g.p.x - 5, y - s.g.p.y - 4];
          const d = Math.hypot(dx, dy) || 1;
          s.step(1, d > [20, 44][seed]! ? { x: dx / d, y: dy / d } : { x: 0, y: 0 });
          s.g.save.hp = 6;
          if (a.state === 'windup') seen.add(String(a.d.mv));
        }
      }
      if (seen.size < 2) poor.push(`${kind}: ${[...seen].join()}`);
    }
    expect(poor).toEqual([]);
  });

  it('a swimmer is left alone by those on land, and attacked by one at a time in the water', () => {
    const land = enter(arena(['stone_golem', 'bramble_hog'], 'water', [[3, 3], [3, 7]]), 1);
    for (let f = 0; f < 60 * 8; f++) {
      if (land.g.p.x < 6.5 * 16) land.step(1, { x: 1, y: 0 });
      else land.step(1);
      land.g.save.hp = 6;
      if (land.g.p.swim) for (const a of foesOf(land)) if (a.state === 'windup' && a.t < 0.02) expect.fail(`${a.props.kind} attacks a swimmer`);
    }
    const s = enter(arena(['net_skimmer', 'net_skimmer', 'd02_snapjaw'], 'water', [[8, 4], [9, 6], [10, 5]]), 2);
    const at: number[] = [];
    const was = new Map<string, string>();
    for (let f = 0; f < 60 * 24; f++) {
      s.step(1, s.g.p.x < 7 * 16 ? { x: 1, y: 0 } : { x: 0, y: 0 });
      s.g.save.hp = 6;
      for (const a of foesOf(s)) {
        if (a.state === 'windup' && was.get(a.id) !== 'windup' && s.g.p.swim) at.push(s.g.time);
        was.set(a.id, a.state);
      }
    }
    expect(at.length).toBeGreaterThan(2);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(SWIM_PAUSE - 0.05);
  });

  it('three that wait for him do not stand in each other', () => {
    const s = enter(arena(['d01_mossling', 'd01_mossling', 'd01_mossling'], 'open', [[6, 5], [7, 5], [6, 4]]), 1);
    let inside = 0;
    let frames = 0;
    for (let f = 0; f < 60 * 15; f++) {
      s.step(1);
      s.g.save.hp = 6;
      const all = foesOf(s).filter((a) => a.state === 'idle' && a.d.met === true);
      for (const a of all) for (const b of all) if (a.id < b.id) {
        frames++;
        if (Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]) < 8) inside++;
      }
    }
    expect(frames).toBeGreaterThan(100);
    expect(inside / frames).toBeLessThan(0.05);
  });

  it('a flyer that finds itself over a wall comes out of it', () => {
    const s = enter(arena(['d04_hailer'], 'pillars', [[9, 5]]), 1);
    const a = foesOf(s)[0]!;
    s.step(5);
    Object.assign(a.d, { saw: true, met: true });
    [a.x, a.y] = [8 * 16, 5 * 16 + 1];
    expect(s.g.blocked(a.x, a.y, a.w, a.h, 'fly', a)).toBe(true);
    for (let f = 0; f < 120 && s.g.blocked(a.x, a.y, a.w, a.h, 'fly', a); f++) s.step(1);
    expect(s.g.blocked(a.x, a.y, a.w, a.h, 'fly', a)).toBe(false);
  });

  it('the Sheaf Crow gives back what it stole when he leaves or fells it at one blow', () => {
    for (const way of ['blow', 'leave'] as const) {
      const s = enter(arena(['sheaf_crow'], 'open', [[7, 5]]), 1);
      const a = foesOf(s)[0]!;
      s.g.save.crowns = 20;
      a.d.coin = 5;
      const had = s.g.save.crowns;
      if (way === 'blow') s.g.damage(a, 99);
      else s.place(20, 5);
      s.step(30);
      expect(s.g.save.crowns, way).toBeGreaterThanOrEqual(had + 5);
    }
  });

  it('stunned, frozen or thrown, a creature stays in its room, also in front of an open door', () => {
    for (const how of ['stun', 'frozen', 'free'] as const) {
      const s = enter(arena(['d03_tunnel_mite'], 'open', [[12, 5]]), 1);
      const a = foesOf(s)[0]!;
      s.step(5);
      if (how !== 'free') a[how] = 3;
      for (let f = 0; f < 90; f++) {
        a.kx = 200;
        s.step(1);
        expect(a.x + a.w, how).toBeLessThanOrEqual(14 * 16 + 0.01);
      }
    }
  });

  it('a wall that lies on the floor is drawn under him who stands there', () => {
    const s = enter(arena(['d07_bastion_guard'], 'open', [[6, 5]]), 1);
    const a = foesOf(s)[0]!;
    Object.assign(a.d, { saw: true, met: true });
    s.g.p.x = a.x - 24;
    s.g.p.y = a.y - 4;
    begin(a, s.g, 'drop');
    for (let f = 0; f < 90 && a.state !== 'rest'; f++) s.step(1);
    s.step(1);
    const order = sceneOrder(s.g, [a]);
    expect(order.indexOf('hero')).toBeGreaterThan(order.indexOf(a));
  });
});
