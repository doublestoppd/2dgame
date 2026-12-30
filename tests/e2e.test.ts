// End-to-end playthrough on the shipped maps: new game -> intro -> eight
// dungeons -> the Shattered Veil -> Vaelkor -> the choice -> credits.
//
// This file plays the pairs in atlas order (d01 d02 ... d08) and, on the
// way, saves and continues five times: snapshot -> JSON -> a fresh Game
// (exactly what CONTINUE on the title screen does) -> the run goes on in the
// loaded game. "Save" here is the file the platform layer would really have
// on disk at that moment (see Run.disk). Then both endings: Release in the
// run itself, Union from the save that was on disk when the choice came up.
//
// What is real and what is shortcut is documented at the top of
// tests/e2e_run.ts and tests/e2e_dungeons.ts.

import { describe, expect, it } from 'vitest';
import { maxHp } from '../src/game/save';
import { checkPostgame, playToFinale, replayThrone } from './e2e_play';
import { ORDERS, Run } from './e2e_run';

describe('end to end: atlas order, with five saves on the way', () => {
  it('plays from new game to the credits, continues from every save, and reaches both endings', () => {
    const points: string[] = [];
    const r = new Run();

    // 1. Inside a dungeon with a key in hand.
    r.hooks.key = (run, where) => {
      if (where !== 'd03') return;
      expect(run.keys()).toBe(1);
      const crowns = run.g.save.crowns;
      run.reload();
      const g = run.g;
      expect(g.map.id).toBe('d03_f1');
      expect(g.save.spawn).toBe('entrance');
      expect(g.dungeonId).toBe('d03');
      expect(run.keys()).toBe(1);
      expect(g.save.crowns).toBe(crowns);
      expect(run.actor('key1').frame).toBe(1); // the chest stays open
      expect(g.relics).toBe(2);
      expect(g.dog).toBeNull();
      points.push('keys');
    };
    // 2. Right after a miniboss.
    r.hooks.miniboss = (run, where) => {
      if (where !== 'd05') return;
      expect(run.has('lightning')).toBe(true);
      run.reload();
      const g = run.g;
      expect(g.map.id).toBe('d05_f1');
      expect(g.flag('d05.mini')).toBe(true);
      expect(g.actor('arc_sentinel')).toBeUndefined();
      expect(run.has('lightning')).toBe(true);
      expect(run.actor('tablet').state).toBe('spent');
      expect(g.boss).toBeNull();
      points.push('miniboss');
    };
    // 3. In the boss room, the boss half beaten: it is whole again after loading.
    r.hooks.midboss = (run, where) => {
      if (where !== 'unseen') return false;
      const hurt = run.actor('unseen');
      expect(hurt.hp).toBeLessThanOrEqual(hurt.maxHp / 2);
      expect(run.g.room?.id).toBe(hurt.room);
      run.reload();
      const g = run.g;
      expect(g.map.id).toBe('d06_f2');
      expect(g.save.spawn).toBe('f2_up');
      const fresh = run.actor('unseen');
      expect(fresh).not.toBe(hurt);
      expect(fresh.hp).toBe(fresh.maxHp);
      expect(fresh.state).toBe('sleep');
      expect(g.flag('d06.boss')).toBe(false);
      expect(g.flag('bosskey.d06')).toBe(true);
      expect(run.actor('r1_2_door_e').solid).toBe(false); // the boss door stays open
      expect(run.keys()).toBe(0);
      points.push('bossroom');
      return true;
    };

    playToFinale(
      {
        order: ORDERS.first,
        revisit: true,
        // 4. On the overworld, half way along the road to the next gateway.
        before: (run, n, id) => {
          if (n !== 4) return;
          const door = run.ent(`to_${id}`);
          const road = run.route([door.x, door.y + 1])!;
          expect(road.length).toBeGreaterThan(60);
          run.walk(road[Math.floor(road.length / 2)]!, 'half way');
          const fog = run.g.save.fog;
          const gates = run.g.snapshot().flags.filter((f) => f.startsWith('gone.overworld.'));
          const back = run.g.save.spawn;
          run.reload();
          const g = run.g;
          // Back at the last dungeon door or waystone he passed; the ground explored and the gates opened on the way are kept.
          expect(g.map.id).toBe('overworld');
          expect(back).toMatch(/^(from_d\d\d|at_\w+)$/);
          expect(g.save.spawn).toBe(back);
          expect(run.tile()).toEqual([run.ent(back).x, run.ent(back).y]);
          expect(g.save.fog).toBe(fog);
          expect([...g.save.fog].filter((c) => c === '1').length).toBeGreaterThan(100);
          for (const f of gates) expect(g.flag(f)).toBe(true);
          expect(g.dog).not.toBeNull();
          expect(g.relics).toBe(4);
          expect(g.flag('seen.story_tier_2')).toBe(true);
          expect(g.script.active).toBe(false); // the scene does not play again
          expect(g.flags.has('has_wand')).toBe(true);
          points.push('overworld');
        },
        // 5. In the Veil.
        veil: (run) => {
          run.reload();
          const g = run.g;
          expect(g.map.id).toBe('veil');
          expect(g.save.spawn).toBe('entrance');
          expect(g.flag('veil.arrived')).toBe(true);
          expect(g.dog).not.toBeNull();
          expect(g.relics).toBe(8);
          run.s.step(30, { x: 0, y: -1 });
          expect(g.script.active).toBe(false); // the arrival scene does not play again
          points.push('veil');
        },
      },
      r,
    );
    expect(points).toEqual(['keys', 'overworld', 'miniboss', 'bossroom', 'veil']);
    // Every blow that hurt a boss was a real button press.
    expect(r.hookSwings).toBe(0);
    // No guardian was ever lured out of its room.
    expect(r.strays).toEqual({});
    expect(r.realSwings).toBeGreaterThan(100);
    expect(r.g.save.hp).toBe(maxHp(r.g.save));

    // Release. The save file holds the ending the moment it is chosen.
    const { before, said } = r.finale('release');
    expect(said.join(' ')).toMatch(/the ground holds/);
    checkPostgame(r.disk!, 'release');

    // The other ending, from the save that was on disk when the choice was offered. Nothing is
    // written during the finale, so that save is from the fight: the halls stay open, Vaelkor
    // stands again, and beating him again leads to the same choice.
    expect(JSON.parse(before).flags).not.toContain('veil.vaelkor');
    const again = replayThrone(before);
    again.finale('union', true);
    checkPostgame(again.disk!, 'union');
  }, 240000);
});
