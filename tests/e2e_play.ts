// One whole playthrough for a given order of the eight dungeons, with the
// checks every order must pass. Used by tests/e2e*.test.ts.

import { expect } from 'vitest';
import { isDungeonComplete, isFinaleUnlocked, isTierUnlocked } from '../src/core/progression';
import { VAELKOR, VAELKOR_PAIRS, vaelkorOpen, vaelkorPhase } from '../src/game/bosses/vaelkor';
import { DUNGEONS } from '../src/game/data';
import { mainGoal } from '../src/game/goals';
import { DUNGEON } from './e2e_dungeons';
import { Run } from './e2e_run';
import { UNWRITTEN } from './unwritten';

export interface Plan {
  order: readonly string[];
  /** On the overworld, before the walk to dungeon n (0-based). */
  before?: (r: Run, n: number, id: string) => void;
  /** On the overworld, right after leaving dungeon n (any story scene has been read). */
  after?: (r: Run, n: number, id: string) => void;
  /** In the Veil, after the arrival scene. */
  veil?: (r: Run) => void;
  /** In the citadel's throne room, before the fight. */
  throne?: (r: Run) => void;
  /** Go back into the second dungeon of each pair to check nothing repeats. */
  revisit?: boolean;
}

const def = (id: string) => DUNGEONS.find((d) => d.id === id)!;

/** New game -> eight dungeons in the given order -> the Veil -> the citadel -> Vaelkor defeated (the finale is running). */
export function playToFinale(plan: Plan, r = new Run()): Run {
  const { order } = plan;
  expect([...order].sort()).toEqual(DUNGEONS.map((d) => d.id).sort());
  r.newGame();

  // The breach by the fishing spot is right there, and shut.
  const breach = r.ent('to_veil');
  r.walk([breach.x, breach.y + 1], 'to the breach');
  r.refused('veil', false);
  // The first dungeon can be walked to from the start; nothing later can, the palace in the lake included.
  for (const d of DUNGEONS) {
    const door = r.ent(`to_${d.id}`);
    expect(r.canWalk([door.x, door.y + 1]), `${d.id} reachable on foot at the start`).toBe(d.id === 'd01');
  }

  order.forEach((id, n) => {
    const g0 = r.g;
    const tier = def(id).tier;
    expect(isTierUnlocked(DUNGEONS, g0.save.progress, tier)).toBe(true);
    expect(isFinaleUnlocked(DUNGEONS, g0.save.progress)).toBe(false);
    // Every door of a tier that is not open yet, and the breach, refuse the hero.
    r.sealedDoorsRefuse();
    plan.before?.(r, n, id);
    // The rift's creatures still roam around this gateway.
    expect(r.g.actors.some((a) => a.props.dimensional === id && !a.off)).toBe(true);

    r.enterDungeon(id);
    expect(r.keys()).toBe(0);
    // Out by the ring in the floor in three of the dungeons, on foot in the others.
    r.ringNext = n === 1 || n === 4 || n === 7;
    DUNGEON[id]!(r);
    expect(r.keys(), `${id}: every key was spent`).toBe(0);
    expect(r.g.dungeonId).toBe(id);
    const said = r.leaveDungeon();
    r.ringNext = false;

    const g = r.g;
    const pairDone = n % 2 === 1;
    const scene = `seen.story_tier_${tier}`;
    // A scene plays as he steps outside. By the number of stones: the second, the fourth, the seventh and the eighth have one of their own.
    const plays = n === 1 ? 'story_tier_1' : n === 3 && id !== 'd04' ? 'story_tier_2' : n === 6 ? 'story_seven' : n === 7 ? 'story_tier_4' : `after_${id}`;
    expect(said.length, `${plays} plays`).toBeGreaterThan(plays in UNWRITTEN || plays === 'after_d06' ? 0 : 3); // (after the crypt Finn says one thing, and they go home)
    expect(g.flag(`seen.${plays}`)).toBe(true);
    if (n === 3 && id === 'd04') {
      // At the tower two things are to be told: the second comes when he turns to the dog, or on the next quiet screen.
      expect(g.flag('pending.story_tier_2')).toBe(true);
      const text = r.talkToDog().join(' ');
      expect(g.flag('pending.story_tier_2')).toBe(false);
      expect(text.length).toBeGreaterThan(200);
    }
    // One goal at a time: the gateway of this pair that is left, or the first one of the next pair, or the hole at the lake.
    const next = pairDone ? DUNGEONS.find((d) => d.tier === tier + 1) : DUNGEONS.find((d) => d.tier === tier && d.id !== id);
    expect(mainGoal(g).id).toBe(n === 0 ? 'beacon' : n === 6 ? 'talk' : n === 7 ? 'back' : next!.id);
    expect(g.flag(`seen.after_${id}`)).toBe(true);
    expect(g.flag(scene)).toBe(pairDone);
    for (let t = tier + 1; t <= 4; t++) expect(g.flag(`seen.story_tier_${t}`)).toBe(false);
    // Asked, the dog names it. (When they are not on good terms he names only the town.)
    if (n !== 6) {
      for (let i = 0; i < 300 && Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y) > 20; i++) r.step(1); // (he comes over)
      const text = [...r.talkToDog(), ...r.talkToDog()].join(' ');
      const town: Record<string, string> = { d05: 'sunwell', d06: 'reedbank', d07: 'emberstead', d08: 'past the mines' };
      const cold = g.flag('seen.quarrel') && !g.flag('seen.next_door');
      expect(text).toContain(n === 7 ? 'hole by the lake' : cold ? town[next!.id]! : next!.name.toLowerCase());
    }
    expect(g.relics).toBe(n + 1);
    expect(isDungeonComplete(g.save.progress, id)).toBe(true);
    expect([...g.save.progress.spells].sort()).toEqual(order.slice(0, n + 1).map((x) => def(x).spell).sort());
    if (tier < 4) expect(isTierUnlocked(DUNGEONS, g.save.progress, tier + 1)).toBe(pairDone);
    expect(isFinaleUnlocked(DUNGEONS, g.save.progress)).toBe(n === 7);
    // The region is healed: the rift's creatures are gone from the overworld.
    r.s.step(2);
    expect(g.flag(`restored.${id}`)).toBe(true);
    expect(g.actors.filter((a) => a.props.dimensional === id).every((a) => a.off)).toBe(true);

    if (pairDone && plan.revisit) {
      // Back inside: no guardian, no second relic, no second scene on the way out.
      const crowns = g.save.crowns;
      r.enterDungeon(id);
      r.step(30);
      expect(r.g.actors.some((a) => a.type === 'boss')).toBe(false);
      expect(r.g.boss).toBeNull();
      for (const a of r.g.actors) if (a.type === 'chest' && r.g.flag(`got.${r.g.map.id}.${a.id}`)) expect(a.frame, a.id).toBe(1);
      expect(r.leaveDungeon()).toEqual([]);
      expect(r.g.relics).toBe(n + 1);
      expect(r.g.save.crowns).toBe(crowns);
    }
    if (id === 'd01') r.fetchVest();
    plan.after?.(r, n, id);
  });

  expect(r.g.cond('is:finale')).toBe(true);
  // After the relic, most dungeons could be walked out of on foot from the last stair (the rest: teleported to the door).
  expect(r.log.filter((l) => l.startsWith('out:') && l.endsWith(':walked')).length).toBeGreaterThanOrEqual(4);
  r.enterVeil();
  plan.veil?.(r);
  r.crossVeil();
  r.citadelHalls();
  plan.throne?.(r);
  const openings = r.fightVaelkor(VAELKOR_PAIRS, vaelkorPhase, vaelkorOpen);
  // One opening is worth at most half a phase: every phase takes at least two.
  for (const n of openings) expect(n).toBeGreaterThanOrEqual(Math.ceil(VAELKOR.phaseHp / VAELKOR.openingCap));
  expect(r.g.script.active).toBe(true);
  return r;
}

/** From a save in the citadel (before Vaelkor fell): through the halls again, the fight again, up to the finale. */
export function replayThrone(json: string): Run {
  const r = Run.load(json);
  const g = r.g;
  expect(g.map.id).toBe('veil_citadel');
  expect(g.save.spawn).toBe('entrance');
  expect(g.flag('veil.vaelkor')).toBe(false);
  expect(g.relics).toBe(8);
  const boss = g.actors.find((a) => a.type === 'boss')!;
  expect(boss.hp).toBe(boss.maxHp);
  r.citadelHalls();
  r.fightVaelkor(VAELKOR_PAIRS, vaelkorPhase, vaelkorOpen);
  expect(g.script.active).toBe(true);
  return r;
}

/** After the credits: the save on disk loads, the world is at peace, the finale never repeats. */
export function checkPostgame(json: string, ending: 'release' | 'union'): Run {
  const r = Run.load(json);
  const g = r.g;
  expect(g.map.id).toBe('overworld');
  expect(g.save.spawn).toBe('from_veil');
  expect(g.flag(`ending.${ending}`)).toBe(true);
  expect(g.relics).toBe(8);
  expect(g.script.active).toBe(false);
  // The companion: only a dog after Release, someone new after Union.
  const said = r.talkToDog();
  expect(said.length).toBeGreaterThan(0);
  if (ending === 'release') expect(said[0]).toBe(`${g.save.dog}: woof!`);
  else expect(said[0]!.startsWith(`${g.save.dog}: `)).toBe(true);
  expect(g.flag('ending_seen')).toBe(true);
  // The breach stays open; the Veil is quiet and its lord is building.
  const breach = r.ent('to_veil');
  r.walk([breach.x, breach.y + 1]);
  r.enterVeil();
  expect(g.actors.filter((a) => a.type === 'enemy').every((a) => a.off)).toBe(true);
  expect(r.actor('vaelkor_builder').off).toBe(false);
  expect(g.script.active).toBe(false);
  return r;
}
