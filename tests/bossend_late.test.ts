// The end of the last three dungeons: what the sealed stone and the ring must not do to their fights, and what follows
// the eighth stone. (What is the same for all eight: bossend.test.ts.)
import { castEcho } from '../src/game/echo';
import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import '../src/game/bosses';
import { DUNGEONS } from '../src/game/data';
import { mainGoal } from '../src/game/goals';
import type { Actor } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
/** The boss hall of a dungeon, its guardian asleep in it, with every other dungeon of `have` done. */
function hall(id: string, have: string[] = []): { s: Sim; stone: Actor; ring: Actor; room: { x: number; y: number; w: number; h: number } } {
  const m = [...maps.values()].find((q) => q.entities.some((e) => e.type === 'relic' && e.props.dungeon === id))!;
  const s = sim(maps, m.id, m.entities.find((e) => e.type === 'spawn')!.id);
  for (const d of have) {
    s.g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true } as never;
    s.g.setFlag(`restored.${d}`);
    s.g.setFlag(`seen.after_${d}`);
  }
  for (let t = 1; t <= Math.floor(have.length / 2); t++) s.g.setFlag(`seen.story_tier_${t}`);
  const of = (type: string): Actor => s.g.actors.find((a) => a.type === type)!;
  return { s, stone: of('relic'), ring: of('wayring'), room: s.g.rooms.find((r) => r.id === of('relic').room)! };
}

describe('the seal throws him back, never into a pit, whichever side he comes from', () => {
  it.each([['d06', false], ['d07', false], ['d08', false], ['d08', true]] as const)('%s, with an echo beside it: %s', (id, echo) => {
    const { s, stone } = hall(id);
    const { g } = s;
    g.actors = g.actors.filter((a) => a.type !== 'boss');
    const from = stone.x + (stone.props.wall === 'e' ? -32 : 32);
    let pushed = 0;
    for (let k = 0; k < 24; k++) {
      s.place(Math.round(from / TILE), stone.y / TILE);
      s.step(1); // (He is in the room now.)
      // (An echo right in front of the stone changes nothing for him, and nothing throws it back.)
      if (echo && !g.echo) expect(castEcho(g)).toBe(true);
      s.step(20);
      const a = (k / 24) * Math.PI * 2;
      const [x, y] = [stone.x + 8 + Math.cos(a) * 13, stone.y + 8 + Math.sin(a) * 13];
      g.p.x = x - PLAYER.hitboxW / 2;
      g.p.y = y - PLAYER.hitboxH / 2;
      g.p.grace = 0;
      g.save.hp = 6;
      g.sfx.length = 0;
      let hit = false;
      for (let i = 0; i < 50; i++) {
        s.step(1, hit ? { x: 0, y: 0 } : { x: -Math.cos(a), y: -Math.sin(a) });
        hit ||= g.sfx.includes('seal_push');
        expect(g.p.fallT, `from ${k}`).toBeLessThanOrEqual(0);
      }
      if (hit) pushed++;
      expect(g.echo !== null).toBe(echo);
      expect(g.save.hp).toBe(6);
    }
    expect(pushed).toBeGreaterThan(18);
  });
});

it('d06: neither stone nor ring covers a spot where The Unseen gives its warning', () => {
  const { stone, ring, room } = hall('d06');
  // (d06_the_unseen.ts: anchors.) Half the warning is 6 pixels wide, the ring 20, the bands of the seal 15.
  for (const fy of [0.28, 0.72]) for (const fx of [0.14, 0.32, 0.5, 0.68, 0.86]) {
    const [x, y] = [room.x + room.w * fx, room.y + room.h * fy];
    expect(Math.hypot(x - stone.x - 8, y - stone.y), `seal ${fx}`).toBeGreaterThan(22);
    expect(Math.hypot(x - ring.x - 16, y - ring.y - 16), `ring ${fx}`).toBeGreaterThan(26);
  }
});

describe('the eighth stone', () => {
  const ALL = DUNGEONS.map((d) => d.id);
  it.each(['d07', 'd08'])('%s last: out by the ring, "all eight", and back with them', (id) => {
    const { s, stone, ring } = hall(id, ALL.filter((d) => d !== id));
    const { g } = s;
    g.cheats.invincible = true;
    s.place(stone.x / TILE + (stone.props.wall === 'e' ? -2 : 2), stone.y / TILE);
    s.step(60);
    const boss = g.actors.find((a) => a.type === 'boss')!;
    // (The Veilkeeper falls with an echo in the hall.)
    if (id === 'd08') expect(castEcho(g)).toBe(true);
    boss.hp = 0;
    g.kill(boss);
    for (let i = 0; i < 1500 && (i < 5 || g.script.active); i++) s.step(1);
    expect(g.relics).toBe(7);
    // Before the last one he rings the bell (the scene that asks for it: tests/story_orders.test.ts).
    expect(mainGoal(g)).toMatchObject({ id: `pick.${id}`, title: 'Ring the bell first' });
    g.setFlag('bell.last');
    expect(mainGoal(g)).toMatchObject({ id: `pick.${id}`, title: 'Touch the stone' });
    g.p.x = stone.x + 3;
    g.p.y = stone.y + 4;
    s.step(1);
    expect(g.relics).toBe(8);
    for (let i = 0; i < 1500 && g.script.active; i++) s.step(1);
    expect(mainGoal(g).id).not.toBe(`pick.${id}`);
    g.p.x = ring.x + 16 - PLAYER.hitboxW / 2;
    g.p.y = ring.y + 16 - PLAYER.hitboxH / 2;
    s.step(2);
    expect(g.script.dialog?.options?.length).toBe(2);
    s.step(2, { x: 0, y: 1 });
    s.step(2);
    s.press('interact');
    for (let i = 0; i < 200 && g.map.id !== 'overworld'; i++) s.step(1);
    expect(g.save.spawn).toBe(`from_${id}`);
    expect(g.echo).toBeNull();
    for (let i = 0; i < 240 && !g.script.active; i++) s.step(1);
    s.skipText();
    expect(g.flag('seen.story_tier_4')).toBe(true);
    expect(mainGoal(g).title).toBe('Take the stones back');
  });
});
