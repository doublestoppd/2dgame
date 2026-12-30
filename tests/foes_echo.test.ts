// Every creature against the echo with health: whatever it does to him it does to his echo, from the same
// places and for the same amount (src/game/harm.ts), and one left alone with it breaks it.

import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { ENEMIES } from '../src/game/data';
import { act, cast, ground, heard, put, start } from './echo_kit';
import { openMap } from './helpers';

/** With their own rows of moves, and with at least one that hurts. (The bite of the Net Skimmer is for who swims, and no echo swims.) */
const KINDS = Object.keys(ENEMIES).filter((k) => !k.startsWith('test') && ENEMIES[k]!.moves?.some((m) => m.dmg > 0) && k !== 'net_skimmer');
const box = (x: number, y: number, echo: boolean) => ({ x, y, w: PLAYER.hitboxW, h: PLAYER.hitboxH, cx: x + PLAYER.hitboxW / 2, cy: y + PLAYER.hitboxH / 2, echo });

describe('creatures and the echo that can break', () => {
  it.each(KINDS)('%s: the same answer for both of them, asked wherever they stand, and it does break the echo', (kind) => {
    const def = ENEMIES[kind]!;
    const m = openMap(24, 20);
    // (Who lives in water has some, with a dry strip for him and a plank for the echo.)
    if (def.swims) {
      ground(m, TERRAIN.deep, 2, 3, 20, 6);
      ground(m, TERRAIN.floor, 12, 6);
    }
    const id = put(m, 'enemy', 12, 8, { kind });
    const s = start(m, 12, 10);
    const g = s.g;
    g.save.crowns = 0;
    cast(s);
    const e = g.echo!;
    e.hp = e.maxHp = 99;
    // (Near enough that all of it is in the picture.)
    s.place(15, 10);
    const a = act(s, id);
    a.hp = a.maxHp = 999;
    // (To those that never come to him, or not onto dry land, the echo goes.)
    if (def.swims) e.y = 6 * 16 + 4;
    else if (def.speed === 0 || kind === 'sand_lurker') e.y = a.y + (def.speed === 0 ? 22 : 12);
    // (Awake, whatever it pretends to be before a fight.)
    Object.assign(a.d, { saw: true, met: true, mask: false, asleep: false, hid: false, under: false });
    const ev = heard(s);
    const wrong = new Set<string>();
    const free = new Set<string>();
    const all = new Set<string>();
    const harm = g.harm.bind(g);
    let k = 0;
    g.harm = (dmg, from, meets, once) => {
      const by = `${a.state} ${String(a.d.mv ?? '')}`;
      all.add(by);
      for (let i = 0; i < 6; i++) {
        k++;
        const [x, y] = [a.x - 60 + ((k * 0.754877) % 1) * 130, a.y - 60 + ((k * 0.56984) % 1) * 130];
        if (meets(box(x, y, true)) !== meets(box(x, y, false))) wrong.add(by);
      }
      if (!meets(box(g.p.x, g.p.y, false))) free.add(by);
      return harm(dmg, from, meets, once);
    };
    for (let i = 0; i < 60 * 60; i++) {
      g.p.inv = 9;
      e.hp = 99;
      s.step(1);
    }
    expect([...wrong]).toEqual([]);
    expect([...all].filter((x) => !free.has(x))).toEqual([]);
    expect(ev.filter((o) => o.name === 'echo_hurt').length).toBeGreaterThan(0);
  });
});
