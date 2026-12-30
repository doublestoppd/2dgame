// Holding the strike button: a press strikes at once, a long hold gathers
// light, letting go spins and hits all round, and then it needs a rest.

import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../src/core/config';
import { SPIN, spinCharge } from '../src/game/spin';
import { currentTip } from '../src/game/tips';
import { openMap, sim, type Sim } from './helpers';

// (And a little: the world stands still for a moment when a blow lands.)
const FULL = Math.ceil(SPIN.full / SIM_DT) + 14;
/** Four beetles without their hay balls (those take the first blow) that stand still, one on each side of him, and one far off. */
function ring(): Sim {
  const m = openMap(20, 20, 10, 10);
  [[10, 9], [10, 11], [9, 10], [11, 10], [15, 10]].forEach(([x, y], i) => m.entities.push({ id: `e${i}`, type: 'enemy', x: x!, y: y!, w: 1, h: 1, props: { kind: 'field_beetle' } }));
  const s = sim(m);
  for (const a of s.g.actors) if (a.type === 'enemy') { a.hp = a.maxHp = 50; a.frozen = 99; a.d.ball = false; }
  s.g.p.inv = 99;
  return s;
}
const hp = (s: Sim): number[] => s.g.actors.filter((a) => a.type === 'enemy').map((a) => a.hp);

describe('spin attack', () => {
  it('a press strikes at once, however long it is held', () => {
    const s = ring();
    s.g.p.facing = 'up';
    s.step(1, undefined, ['melee']);
    expect(s.g.p.attackT).toBeGreaterThan(0);
    expect(hp(s)[0]).toBeLessThan(50);
    s.step(4);
    expect(s.g.p.charge).toBe(0);
    expect(s.g.p.spinT).toBe(0);
  });

  it('let go too soon, nothing more happens', () => {
    const s = ring();
    s.step(Math.floor(FULL / 2), undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBeGreaterThan(0.1);
    s.step(3);
    expect(s.g.p.spinT).toBe(0);
    expect(s.g.p.cd.spin ?? 0).toBe(0);
  });

  it('full, letting go hits everything round him once and nothing far off, and he looks where he looked', () => {
    const s = ring();
    s.g.p.facing = 'up';
    s.step(FULL, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(1);
    const before = hp(s);
    s.step(60);
    const lost = hp(s).map((v, i) => before[i]! - v);
    for (const n of lost.slice(0, 4)) expect(n).toBeCloseTo(lost[0]!, 5);
    expect(lost[0]).toBeGreaterThan(2 * SPIN.power - 0.01);
    expect(lost[4]).toBe(0);
    expect(s.g.p.facing).toBe('up');
  });

  it('rests afterwards; the plain strike does not', () => {
    const s = ring();
    s.step(FULL, undefined, ['melee']);
    s.step(40);
    const rest = s.g.p.cd.spin!;
    expect(rest).toBeGreaterThan(SPIN.cd - 1.5);
    s.step(FULL, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(0);
    s.step(30);
    expect(s.g.p.spinT).toBe(0);
    s.step(1, undefined, ['melee']);
    expect(s.g.p.attackT).toBeGreaterThan(0);
    // Kept down through the rest, it begins by itself when it can.
    s.step(Math.ceil(SPIN.cd / SIM_DT) + FULL, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(1);
  });

  it('a roll, a menu or a scene lets the light go', () => {
    const s = ring();
    s.step(FULL, undefined, ['melee']);
    s.step(1, { x: 1, y: 0 }, ['melee', 'dodge']);
    s.step(2, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(0);
    s.step(60);
    s.step(FULL, undefined, ['melee']);
    s.step(2, undefined, ['melee', 'pause']);
    expect(s.g.p.charge).toBe(0);
    s.g.ui.open('none');
    s.step(60);
    s.step(FULL, undefined, ['melee']);
    s.g.say('', 'Hello.');
    s.step(3, undefined, ['melee']);
    s.skipText();
    s.step(5);
    expect(s.g.p.spinT).toBe(0);
    expect(s.g.p.cd.spin ?? 0).toBe(0);
  });

  it('a blow knocks the light out; it takes a new press to gather it again', () => {
    const s = ring();
    s.step(FULL, undefined, ['melee']);
    s.g.p.inv = s.g.p.grace = 0;
    s.g.hurt(1, s.g.p.x + 20, s.g.p.y);
    expect(s.g.save.hp).toBeLessThan(6);
    expect(s.g.p.charge).toBe(0);
    s.step(FULL, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(0);
    s.step(20);
    expect(s.g.p.spinT).toBe(0);
    expect(s.g.p.cd.spin ?? 0).toBe(0);
    s.step(FULL, undefined, ['melee']);
    expect(spinCharge(s.g.p)).toBe(1);
  });

  it('keeps facing one way and walks slowly while it gathers', () => {
    const s = ring();
    s.place(4, 15);
    s.g.p.facing = 'up';
    s.step(FULL, undefined, ['melee']);
    const x = s.g.p.x;
    s.step(30, { x: 1, y: 0 }, ['melee']);
    expect(s.g.p.facing).toBe('up');
    expect(s.g.p.x - x).toBeGreaterThan(10);
    expect(s.g.p.x - x).toBeLessThan(25);
  });

  it('is shown once, when several come close, and never again after it was used', () => {
    const s = ring();
    for (const f of ['tips', 'tip.move', 'tip.strike', 'tip.shot', 'tip.dodge']) s.g.setFlag(f);
    expect(currentTip(s.g)).toMatchObject({ id: 'spin', verb: 'Hold' });
    s.step(FULL, undefined, ['melee']);
    s.step(5);
    s.g.p.cd.spin = 0;
    expect(currentTip(s.g)?.id).not.toBe('spin');
  });
});

describe('the spell button', () => {
  it('teaches the hold when there is a second spell, by the name on the device', () => {
    const s = sim(openMap());
    for (const f of ['tips', 'tip.move', 'tip.strike', 'tip.shot', 'tip.dodge', 'tip.cast']) s.g.setFlag(f);
    s.g.save.progress.spells = ['flame'];
    s.g.save.spell = 'flame';
    s.g.ui.device = 'touch';
    expect(currentTip(s.g)?.id).not.toBe('wheel');
    s.g.save.progress.spells = ['flame', 'frost'];
    expect(currentTip(s.g)).toMatchObject({ id: 'wheel', verb: 'Hold', key: 'SPELL', text: 'to switch' });
    s.press('wheel');
    s.g.ui.open('none');
    s.step(2);
    expect(currentTip(s.g)?.id).not.toBe('wheel');
  });

  it('keys and pads: held, pointed and let go, the wheel takes it', () => {
    const s = sim(openMap());
    s.g.save.progress.spells = ['flame', 'frost'];
    s.g.save.spell = 'flame';
    s.step(3, undefined, ['wheel']);
    expect(s.g.ui.screen).toBe('wheel');
    s.step(3, { x: 1, y: 0 }, ['wheel']);
    s.step(2, { x: 1, y: 0 });
    expect(s.g.ui.screen).toBe('none');
    expect(s.g.save.spell).toBe('frost');
  });
});
