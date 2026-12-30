// Every creature of the game against Echo: it can be led, it cannot be beaten by an echo alone,
// and no armour gives way to the echo that would not give way to him.

import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import type { Actor } from '../src/game/types';
import { mark } from '../src/game/echo';
import { act, cast, put, start } from './echo_kit';
import { openMap, type Sim } from './helpers';

const KINDS = Object.keys(ENEMIES).filter((k) => !k.startsWith('test'));

/** One of them, awake, at tile (12,10); the hero at (x,10). */
function meet(kind: string, x = 8): { s: Sim; a: Actor } {
  const m = openMap(24, 20);
  const id = put(m, 'enemy', 12, 10, { kind });
  const s = start(m, x, 10);
  const a = act(s, id);
  // Awake, whatever it pretends to be before a fight.
  Object.assign(a.d, { saw: true, met: true, mask: false, asleep: false, hid: false, under: false });
  return { s, a };
}

describe('Echo and ordinary creatures', () => {
  it('one blow of the echo does what one of his would do from the same place, for every creature there is', () => {
    let harmless = 0;
    for (const kind of KINDS) {
      const done: number[] = [];
      for (const by of ['hero', 'echo'] as const) {
        const { s, a } = meet(kind, 11);
        const g = s.g;
        g.p.facing = 'right';
        if (by === 'echo') {
          cast(s);
          s.place(3, 3);
          g.p.facing = 'up';
        } else s.step(1);
        // Both see it in the same place, looking the same way.
        a.x = 12 * 16 - 4;
        a.y = 10 * 16;
        a.facing = 'left';
        a.inv = 0;
        const hp = a.hp;
        g.p.cd = {};
        g.p.inv = 9;
        s.press('melee');
        done.push(hp - a.hp);
      }
      expect(done[1], kind).toBe(done[0]);
      if (done[0] === 0) harmless++;
    }
    // (Some wear armour, hide or keep a shield before them: the echo is no way round that.)
    expect(harmless).toBeGreaterThan(0);
    expect(harmless).toBeLessThan(KINDS.length / 2);
  });

  it('left alone with an echo for twenty seconds each stays sound, in its room, and hurts nobody far away', () => {
    for (const kind of KINDS) {
      const { s, a } = meet(kind, 9);
      const g = s.g;
      s.g.p.facing = 'right';
      cast(s);
      s.place(2, 2);
      const hp = g.save.hp;
      for (let i = 0; i < 20 * 60; i++) {
        s.step(1);
        if (a.remove || a.dead) break;
        expect(Number.isFinite(a.x) && Number.isFinite(a.y), kind).toBe(true);
      }
      expect(g.echo, `${kind} put it out`).not.toBeNull();
      expect(a.dead, `${kind} died of it`).toBe(false);
      expect(a.x > 0 && a.y > 0 && a.x < 24 * 16 && a.y < 20 * 16, kind).toBe(true);
      // (A shot that misses the echo flies on; nothing else reaches across the room.)
      if (ENEMIES[kind]!.shot === undefined) expect(g.save.hp, kind).toBe(hp);
    }
  });

  it('hurt by him, it leaves the echo and comes for him: nothing can be beaten without a fight', () => {
    for (const kind of KINDS) {
      const def = ENEMIES[kind]!;
      if (def.speed === 0 || !['chase', 'lunge', 'heavy', 'charger'].includes(def.ai) || def.ghost || def.armor || def.swims) continue;
      const { s, a } = meet(kind, 9);
      const g = s.g;
      g.p.facing = 'right';
      cast(s);
      // Where each of them can see him.
      s.place(12, 13);
      a.hp = a.maxHp = 50;
      s.step(20);
      a.x = 12 * 16;
      a.y = 10 * 16;
      a.state = 'idle';
      a.t = a.stun = 0;
      // (Where a blow reaches it: not up on its thread.)
      if (a.d.hang === true) Object.assign(a.d, { hang: false, air: false, z: 0 });
      g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
      // (A thief runs off with what it has; but for the echo it has no eyes either.)
      const runs = kind === 'sheaf_crow';
      if (runs) expect(mark(a, g).echo, kind).toBe(false);
      let near = Infinity;
      for (let i = 0; i < 4 * 60; i++) {
        g.p.inv = def.moves ? 0 : 9;
        g.p.grace = 0;
        g.save.hp = 6;
        s.step(1);
        // (One with a long pike need not come so near: it is enough that it hits him, and not the echo.)
        if (g.save.hp < 6) near = 0;
        near = Math.min(near, Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4));
      }
      if (!runs) expect(near, kind).toBeLessThan(34);
    }
  });
});
