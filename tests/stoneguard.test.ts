// The stone guard: exactly level with whomever it watches, in the same tick.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { GLIDE } from '../src/game/stoneguard';
import { act, cast, ground, put, room, start, stop } from './echo_kit';
import { openMap, type Sim } from './helpers';

/** The Bearer's row: its rail is row 6, columns 4 to 11, a coil behind it; he walks below. */
function hall(more: (m: ReturnType<typeof openMap>) => void = () => {}): { s: Sim; id: string } {
  const m = openMap();
  ground(m, TERRAIN.pit, 4, 6, 8, 1);
  const id = put(m, 'stoneguard', 4, 6, {}, 8, 1);
  more(m);
  const s = start(m, 8, 10);
  s.step(1);
  return { s, id };
}
const level = (s: Sim, id: string, of: { x: number } = s.g.p): void => {
  const want = Math.max(4 * TILE, Math.min(11 * TILE, of.x + 5 - TILE / 2));
  expect(act(s, id).x).toBeCloseTo(want, 6);
  expect(act(s, id).y).toBe(6 * TILE);
};

describe('the stone guard', () => {
  it('is level with him in the same tick, walking, rolling, and at both ends of its rail', () => {
    const { s, id } = hall();
    level(s, id);
    for (const [dir, n] of [[1, 90], [-1, 160], [1, 40]] as const) for (let i = 0; i < n; i++) { s.step(1, { x: dir, y: 0 }); level(s, id); }
    s.step(1, { x: -1, y: 0 }, ['dodge']);
    for (let i = 0; i < 40; i++) { s.step(1, { x: -1, y: 0 }); level(s, id); }
  });
  it('and after a Blink from every pixel of its row', () => {
    for (let x = 4 * TILE; x <= 12 * TILE; x++) for (const f of ['left', 'right'] as const) {
      const { s, id } = hall();
      s.g.p.x = x;
      s.step(1);
      s.g.p.facing = f;
      s.g.save.spell = 'blink';
      s.g.p.cd.blink = 0;
      s.step(1, stop, ['spell']);
      expect(Math.abs(s.g.p.x - x), `${x} ${f}`).toBeGreaterThan(20);
      level(s, id);
    }
  });
  it('Lightning never gets to the coil behind it while it watches him; with an echo aside it does', () => {
    const coil = (m: ReturnType<typeof openMap>): void => { put(m, 'conduit', 8, 4, { flag: 't.live', seconds: 5 }); };
    for (let x = 7 * TILE; x <= 9 * TILE + 6; x += 1) {
      const { s } = hall(coil);
      s.place(8, 8);
      s.g.p.x = x;
      s.g.p.facing = 'up';
      s.step(1);
      cast(s, 'lightning');
      s.step(30);
      expect(s.g.flag('t.live'), `${x}`).toBe(false);
    }
    const { s, id } = hall(coil);
    s.place(4, 9);
    cast(s);
    s.place(8, 8);
    s.g.p.facing = 'up';
    s.step(90);
    level(s, id, s.g.echo!);
    cast(s, 'lightning');
    s.step(5);
    expect(s.g.flag('t.live')).toBe(true);
  });
  it('glides over when it looks from the one to the other, at its own pace, and then it is level again', () => {
    const { s, id } = hall();
    s.place(11, 10);
    s.step(1);
    cast(s);
    s.place(4, 10);
    s.step(2);
    level(s, id, s.g.echo!);
    s.g.echo = null;
    s.step(1);
    const x = act(s, id).x;
    s.step(10);
    expect(x - act(s, id).x).toBeCloseTo((GLIDE * 10) / 60, 1);
    s.step(120);
    level(s, id);
  });
  it('a bolt or a blow turns its head to him for four seconds, with its eyes lit', () => {
    const { s, id } = hall();
    s.place(11, 10);
    cast(s);
    s.place(5, 8);
    s.step(90);
    level(s, id, s.g.echo!);
    s.g.hitActor(act(s, id), { dmg: 1, kx: 0, ky: -1, spell: null, kind: 'ranged' });
    s.step(90);
    level(s, id);
    expect(act(s, id).d.lit).toBe(true);
    s.step(139);
    level(s, id);
    s.step(120);
    level(s, id, s.g.echo!);
    expect(act(s, id).d.lit).toBe(false);
    // A blow of the echo itself does not.
    s.g.hitActor(act(s, id), { dmg: 1, kx: 0, ky: -1, spell: null, kind: 'melee', by: 'echo' });
    s.step(30);
    level(s, id, s.g.echo!);
  });
  it('cannot be hurt, pushed, frozen or pulled, and stops shots', () => {
    const { s, id } = hall();
    s.place(8, 8);
    s.g.p.facing = 'up';
    for (const sp of ['flame', 'frost', 'telekinesis', 'gale', 'lightning']) { cast(s, sp); s.step(40); level(s, id); expect(act(s, id).frozen, sp).toBeLessThanOrEqual(0); }
    s.g.shoot({ x: 8 * TILE + 8, y: 8 * TILE, vx: 0, vy: -80, dmg: 1, kind: 'orb', reflect: true, life: 4 });
    s.step(60);
    expect(s.g.shots.length).toBe(0);
    expect(act(s, id).dead).toBe(false);
  });
  it('holds down the plates on its rail', () => {
    const { s } = hall((m) => { put(m, 'plate', 10, 6, { flag: 't.p' }); });
    s.place(6, 10);
    s.step(3);
    expect(s.g.flag('t.p')).toBe(false);
    s.place(10, 10);
    s.step(3);
    expect(s.g.flag('t.p')).toBe(true);
    s.place(6, 10);
    s.step(3);
    expect(s.g.flag('t.p')).toBe(false);
  });
  it('runs up and down as well, and stands still while he is in another room', () => {
    const m = openMap(24, 12, 4, 5);
    room(m, 'r1', 0, 0, 10, 9);
    room(m, 'r2', 10, 0, 10, 9);
    ground(m, TERRAIN.pit, 7, 1, 1, 6);
    const id = put(m, 'stoneguard', 7, 1, {}, 1, 6);
    const s = start(m, 4, 5);
    s.step(40, { x: 0, y: -1 });
    expect(act(s, id).y).toBeCloseTo(Math.max(TILE, s.g.p.y + 4 - TILE / 2), 6);
    expect(act(s, id).x).toBe(7 * TILE);
    s.place(14, 7);
    s.step(60);
    const y = act(s, id).y;
    s.step(30, { x: 0, y: -1 });
    expect(act(s, id).y).toBe(y);
  });
});
