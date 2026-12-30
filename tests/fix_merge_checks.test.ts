// What the checks after the merge of the new overworld turned up, kept from
// coming back: gates between two screens, painted cables, bridges that fall,
// where the words stand, and small things in the story.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { getTileId, TERRAIN, type MapEntity } from '../src/core/mapFormat';
import { completeDungeon } from '../src/game/debug';
import { mainGoal } from '../src/game/goals';
import { FIRST_FOES, FOE_ID } from '../src/game/opening';
import type { Actor } from '../src/game/types';
import { dialogLayout } from '../src/game/uikit';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const WORLD = MAPS.get('overworld')!;
const world = (spawn = 'start'): Sim => {
  const s = sim(MAPS, 'overworld', spawn);
  s.g.cheats.invincible = true;
  return s;
};
const blow = (spell: string | null) => ({ dmg: 1, kx: 0, ky: 0, spell, kind: spell ? 'spell' : 'melee' }) as never;
const said = (s: Sim): string => s.g.script.dialog?.pages.flat().join(' ') ?? '';
/** What stands on a tile and is in the way. */
const inTheWay = (s: Sim, x: number, y: number): string[] =>
  s.g.actors.filter((a) => a.solid && !a.remove && a.x <= x && a.x + a.w > x && a.y <= y && a.y + a.h > y).map((a) => a.id);

describe('a gate on the border of two screens', () => {
  const pairs = world().g.actors.filter((a) => a.twin?.type === 'obstacle').map((a) => a.twin!.id);

  it('there are such gates', () => expect(pairs.length).toBeGreaterThan(5));

  for (const id of pairs) {
    for (const side of ['front', 'back'] as const) {
      it(`${id}, cleared from the ${side}: open and its remains on both screens, now and later`, () => {
        const s = world();
        const { g } = s;
        const a = g.actor(id)!;
        const b = g.actors.find((o) => o.twin === a)!;
        expect(g.roomAt(a.x + 8, a.y + 8)).not.toBe(g.roomAt(b.x + 8, b.y + 8));
        expect([a.solid, b.solid]).toEqual([true, true]);
        g.time += 1;
        g.hitActor(side === 'front' ? a : b, blow(a.props.kind === 'brush' ? null : String(a.props.weak)));
        s.step(90);
        const spots = [[a.homeX + 8, a.homeY + 8], [b.x + 8, b.y + 8]] as const;
        const marks = (): number[] => spots.map(([x, y]) => g.actors.filter((o) => o.type === 'mark' && !o.remove && o.x <= x && o.x + o.w > x && o.y <= y && o.y + o.h > y).length);
        for (const [x, y] of spots) expect(inTheWay(s, x, y)).toEqual([]);
        const now = marks();
        expect(now[0]).toBe(now[1]);
        g.enterMap('overworld', 'start');
        s.step(2);
        for (const [x, y] of spots) expect(inTheWay(s, x, y)).toEqual([]);
        expect(marks()).toEqual(now);
      });
    }
  }
});

describe('a painted cable', () => {
  const coils = WORLD.entities.filter((e) => e.type === 'conduit' && String(e.props.run ?? '') !== '');
  const alongTheWay = (e: MapEntity, s: Sim): void => {
    const steps = String(e.props.run).split(' ').map((p) => p.split(',').map(Number) as [number, number]);
    const sparks = s.g.fx.filter((f) => f.kind === 'spark' && f.t < 0);
    for (const [dx, dy] of steps) {
      const at = [(e.x + dx + 0.5) * TILE, (e.y + dy + 0.5) * TILE] as const;
      expect(sparks.some((f) => Math.hypot(f.x - at[0], f.y - at[1]) < 2), `${e.id} ${dx},${dy}`).toBe(true);
    }
  };

  it('carries a spark from the coil to what it feeds, and that opens', () => {
    expect(coils.length).toBeGreaterThanOrEqual(4);
    for (const e of coils) {
      const s = world();
      const { g } = s;
      s.step(2);
      const flag = String(e.props.flag);
      expect(g.flag(flag), e.id).toBe(false);
      g.time += 1;
      g.hitActor(g.actor(e.id)!, blow('lightning'));
      expect(g.flag(flag), e.id).toBe(true);
      g.fx.length = 0;
      wake(s, e.id);
      alongTheWay(e, s);
      const gate = flag.startsWith('gone.overworld.') ? flag.slice('gone.overworld.'.length) : '';
      s.step(90);
      if (gate !== '') expect(g.actor(gate) === undefined || g.actor(gate)!.remove, gate).toBe(true);
    }
  });
  it('is live as well when the bars themselves were struck', () => {
    for (const e of coils.filter((c) => String(c.props.flag).startsWith('gone.'))) {
      const s = world();
      s.step(2);
      s.g.time += 1;
      s.g.hitActor(s.g.actor(String(e.props.flag).slice('gone.overworld.'.length))!, blow('lightning'));
      s.step(60);
      expect(s.g.actor(e.id)!.frame, e.id).toBeGreaterThan(0);
    }
  });
});
/** One frame of one thing (the coil may be far from the hero, where nothing else is awake). */
function wake(s: Sim, id: string): void {
  const a = s.g.actor(id)!;
  const e = WORLD.entities.find((o) => o.id === id)!;
  s.place(e.x, e.y + 1);
  s.g.room = s.g.roomAt(a.x + 8, a.y + 8) ?? null;
  a.d.live = false;
  s.step(1);
}

describe('bridges out of doors', () => {
  it('those hung on chains or hinges come down, they do not just appear', () => {
    for (const id of ['l6_lift', 'l6_lift_far', 'n4_span']) expect(WORLD.entities.find((e) => e.id === id)?.props.falls, id).toBe(true);
  });
});

describe('the breach', () => {
  it('no crown hides anything on the floor where the first fight is', () => {
    const b = WORLD.entities.find((e) => e.id === 'to_veil')!;
    const left = Math.floor(b.x / 10) * 10;
    const top = Math.floor(b.y / 9) * 9;
    const hidden: string[] = [];
    for (let y = top; y < top + 9; y++) for (let x = left; x < left + 10; x++) {
      const crown = getTileId(WORLD, 'foreground', x, y);
      const walk = WORLD.collision[y * WORLD.width + x] === TERRAIN.floor;
      if (walk && crown && /tree|pine|palm|top/.test(crown)) hidden.push(`${x - left},${y - top} ${crown}`);
    }
    expect(hidden).toEqual([]);
  });

  it('the horned one charges at a hero who just stands there, within a few seconds', () => {
    for (const [dx, dy] of [[-2, 1], [2, 1], [-3, -1], [2, -2], [-5, 0], [-6, 1]] as const) {
      const s = world();
      const { g } = s;
      const b = WORLD.entities.find((e) => e.id === 'to_veil')!;
      for (const f of ['op.on', 'op.home', 'op.met', 'op.caught']) g.setFlag(f);
      s.place(b.x + dx, b.y + dy);
      g.room = g.roomAt(g.p.x, g.p.y) ?? null;
      g.actors = g.actors.filter((a) => a.team !== 'enemy');
      const ram = g.spawn('enemy', b.x * TILE + 2, b.y * TILE + 2, { kind: FIRST_FOES.find((k) => k === 'breach_ram')! }, FOE_ID);
      g.first = { foe: FIRST_FOES.indexOf('breach_ram'), wait: 0, idle: 0 };
      const at = { x: g.p.x, y: g.p.y };
      let t = 0;
      for (; t < 60 * 6 && ram.state === 'idle'; t++) {
        g.p.x = at.x;
        g.p.y = at.y;
        s.step(1);
      }
      expect(t / 60, `from ${dx},${dy}`).toBeLessThan(4.5);
    }
  });
});

describe('coming back', () => {
  it('after a defeat or Continue nothing on that screen is after him, and it is all there the next time', () => {
    const s = sim(MAPS, 'overworld', 'from_d01');
    const { g } = s;
    s.step(2);
    s.skipText();
    const here = (): Actor[] => g.actors.filter((a) => a.type === 'enemy' && a.room === g.room?.id && !a.off);
    expect(here().length).toBeGreaterThan(0);
    g.respawn();
    s.step(2);
    s.skipText();
    expect(here().filter((a) => !a.dead)).toEqual([]);
    const hp = g.save.hp;
    s.step(60 * 6);
    expect(g.save.hp).toBe(hp);
    const e = WORLD.entities.find((o) => o.id === 'from_d01')!;
    const home = g.room!.id;
    g.cheats.invincible = true;
    s.place(e.x, e.y + 9);
    s.step(90);
    expect(g.room!.id).not.toBe(home);
    s.place(e.x, e.y);
    s.step(90);
    expect(g.room!.id).toBe(home);
    expect(here().filter((a) => !a.dead).length).toBeGreaterThan(0);
  });
});

describe('the box of a conversation', () => {
  it('leaves the picture of who is speaking free: at the first door both are to be seen all the time', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const { g } = s;
    const t = WORLD.entities.find((e) => e.id === 'door_scene_d01')!;
    s.place(t.x + 1, t.y + 2);
    s.step(90);
    g.p.facing = 'up';
    for (let i = 0; i < 90 && !g.script.active; i++) s.step(1, { x: 0, y: -1 });
    for (let i = 0; i < 400 && !g.script.dialog; i++) s.step(1);
    // He stands up at the door now, and the dog below him: every box of the talk leaves them both free.
    const seen = new Set<unknown>();
    for (let i = 0; i < 3000 && g.script.active; i++) {
      const d = g.script.dialog;
      if (!d) { s.step(1); continue; }
      if (!seen.has(d)) {
        seen.add(d);
        const { box } = dialogLayout(d.speaker !== '', 2, 0, false, d.top);
        for (const who of [g.p, g.dog!]) {
          const y = who.y - g.cam.y;
          if (d.top) expect(y - 14, d.speaker).toBeGreaterThan(box.y + box.h - 6);
          else expect(y + 10, d.speaker).toBeLessThan(box.y);
        }
      }
      s.press('interact');
    }
    expect(seen.size).toBeGreaterThan(6);
  });
  it('and with the box at the top, its choices are under it and can be tapped there', () => {
    const at = dialogLayout(true, 2, 2, false, true);
    expect(at.optionsBox!.y).toBeGreaterThanOrEqual(at.box.y + at.box.h - 1);
    const foot = dialogLayout(true, 2, 2, false, false);
    expect(foot.optionsBox!.y).toBeLessThan(foot.box.y);
  });
});

describe('the boy in the boat', () => {
  const ready = (): Sim => {
    const s = world();
    completeDungeon(s.g, 'd01');
    s.g.setFlag('has_vest');
    s.g.setFlag('vest_scene');
    return s;
  };
  it('comes before the palace, in the log and for the dog', () => {
    const s = ready();
    expect(mainGoal(s.g).title).toMatch(/Rook/);
    // (First he has news to tell, and a question to answer.)
    const heard: string[] = [];
    for (let i = 0; i < 4; i++) {
      s.g.run('dog_talk');
      heard.push(...readScene(s));
    }
    expect(heard.join(' ')).toMatch(/boy first/);
    s.g.setFlag('rook_home');
    expect(mainGoal(s.g).text).toMatch(/Sunken Palace/);
  });
  it('whoever skips the scene with the harbourmaster still sees what he was given', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const { g } = s;
    g.setFlag('has_vest', false);
    g.run('vest_scene');
    for (let i = 0; i < 200 && !g.script.dialog; i++) s.step(1);
    // (Esc asks first, and once more means yes.)
    s.press('pause');
    for (let i = 0; i < 300 && !/cork vest/i.test(said(s)); i++) i % 40 === 39 ? s.press('pause') : s.step(1);
    expect(said(s)).toMatch(/cork vest/i);
    expect(g.script.dialog!.item).toBe('item:cork_vest');
    s.skipText();
    expect(g.script.active).toBe(false);
  });
});

describe('small things on the way', () => {
  it('the picture looks once across the gap where the far mark is on the next screen', () => {
    const s = world();
    const { g } = s;
    const e = WORLD.entities.find((o) => o.id === 'i3_look')!;
    s.place(e.x - 1, e.y + 1);
    s.step(90);
    for (let i = 0; i < 60 && !g.script.active; i++) s.step(1, { x: 1, y: 0 });
    let far = 0;
    const from = g.cam.x;
    for (let i = 0; i < 600 && g.script.active; i++) {
      s.step(1);
      far = Math.max(far, g.cam.x - from);
    }
    expect(far).toBeGreaterThan(60);
    expect(Math.abs(g.cam.x - from)).toBeLessThan(2);
    s.place(e.x - 1, e.y + 1);
    s.step(5);
    s.step(40, { x: 1, y: 0 });
    expect(g.script.active).toBe(false);
  });
  it('Halvenne saves her string first, and takes the letter in the same visit', () => {
    const s = sim(MAPS, 'su_sage', 'door');
    s.g.save.quests.q_fw_apprentice = 'deliver';
    s.g.save.items.oswin_letter = 1;
    s.g.run('town_su_sage_halvenne');
    const all = readScene(s).join(' ');
    expect(all).toMatch(/watch the string[\s\S]*that's his writing[\s\S]*oswin\? is that you\? in the dog/i);
    expect(s.g.save.quests.q_fw_apprentice).toBe('done');
  });
});
