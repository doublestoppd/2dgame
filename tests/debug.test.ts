import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDungeonComplete, isFinaleUnlocked } from '../src/core/progression';
import { DUNGEONS } from '../src/game/data';
import { bossSpots, completeDungeon, gotoBoss, gotoDungeon, places, gotoPlace, storyUpTo } from '../src/game/debug';
import { shippedMaps, sim } from './helpers';

const maps = shippedMaps();
const fresh = () => sim(maps, 'overworld', 'start');

afterEach(() => { vi.unstubAllGlobals(); });

describe('debug tools', () => {
  it('lists every boss: 8 dungeon bosses, 8 minibosses, the final boss and the optional ones', () => {
    const spots = bossSpots(fresh().g);
    expect(spots.filter((s) => s.kind === 'boss').map((s) => s.dungeon)).toEqual(DUNGEONS.map((d) => d.id));
    expect(spots.filter((s) => s.kind === 'miniboss').length).toBe(8);
    expect(spots.filter((s) => s.kind === 'final').length).toBe(1);
    expect(spots.filter((s) => s.kind === 'optional').length).toBeGreaterThanOrEqual(6);
  });

  it('teleports to each dungeon with exactly the earlier tiers finished', () => {
    for (const d of DUNGEONS) {
      const w = fresh();
      expect(gotoDungeon(w.g, d.id)).toBe(true);
      expect(w.g.map.id).toBe(`${d.id}_f1`);
      expect(w.g.flag('has_wand')).toBe(true);
      // The Sunken Palace also has the Sanctuary behind it: that is where the way to the cork vest begins.
      const earlier = (x: { id: string; tier: number }): boolean => x.tier < d.tier || (d.id === 'd02' && x.id === 'd01');
      const want = DUNGEONS.filter(earlier).map((x) => x.spell).sort();
      expect([...w.g.save.progress.spells].sort()).toEqual(want);
      for (const x of DUNGEONS) expect(isDungeonComplete(w.g.save.progress, x.id)).toBe(earlier(x));
      w.step(30);
    }
  });

  it('teleports to every boss, alive, in its room, on open ground, with the right spells', () => {
    for (const spot of bossSpots(fresh().g)) {
      const w = fresh();
      const g = w.g;
      // Even a boss that was already beaten comes back for a rematch.
      if (spot.flag) g.setFlag(spot.flag);
      expect(gotoBoss(g, spot), spot.boss).toBe(true);
      expect(g.map.id).toBe(spot.map);
      const boss = g.actor(spot.entity);
      expect(boss, spot.boss).toBeDefined();
      expect(boss!.dead).toBe(false);
      expect(g.blocked(g.p.x, g.p.y, 10, 8, 'player'), `${spot.boss} landing`).toBe(false);
      if (g.rooms.length > 0) expect(g.room?.id, spot.boss).toBe(boss!.room);
      const def = DUNGEONS.find((d) => d.id === spot.dungeon);
      if (spot.kind === 'boss') expect(g.save.progress.spells).toContain(def!.spell);
      if (spot.kind === 'miniboss') expect(g.save.progress.spells).not.toContain(def!.spell);
      if (spot.kind === 'final') expect(g.save.progress.spells.length).toBe(8);
      if (def) for (const x of DUNGEONS.filter((x) => x.tier < def.tier)) expect(g.save.progress.spells).toContain(x.spell);
      w.step(120);
      w.skipText();
      expect(g.boss ?? boss, spot.boss).toBeTruthy();
    }
  });

  it('cheats: invincible, one-hit kills, walking through walls, no cooldowns', () => {
    const w = fresh();
    const g = w.g;
    const hp = g.save.hp;
    g.cheats.invincible = true;
    g.hurt(4, 0, 0);
    expect(g.save.hp).toBe(hp);
    g.cheats.invincible = false;
    g.p.grace = 0; // the moment of safety at the door has passed
    g.hurt(1, 0, 0);
    expect(g.save.hp).toBe(hp - 1);

    const spot = bossSpots(g).find((s) => s.boss === 'opt_rootmaw')!;
    gotoBoss(g, spot);
    const boss = g.actor(spot.entity)!;
    g.cheats.oneHit = true;
    g.damage(boss, 1);
    expect(boss.dead).toBe(true);

    g.cheats.noclip = true;
    expect(g.blocked(g.p.x, g.p.y - 400, 10, 8, 'player')).toBe(true); // outside the map
    expect(g.blocked(0, 0, 10, 8, 'player')).toBe(false); // inside a wall
    expect(g.blocked(0, 0, 10, 8, 'ground')).toBe(true); // enemies still collide
  });

  it('finishing all dungeons unlocks the finale; places are reachable', () => {
    const w = fresh();
    for (const d of DUNGEONS) completeDungeon(w.g, d.id);
    expect(isFinaleUnlocked(DUNGEONS, w.g.save.progress)).toBe(true);
    for (const p of places(w.g)) {
      expect(gotoPlace(w.g, p.map, p.spawn), p.name).toBe(true);
      expect(w.g.blocked(w.g.p.x, w.g.p.y, 10, 8, 'player'), p.name).toBe(false);
    }
  });

  it('the main story goes with the stones, there and back', () => {
    const w = fresh();
    const told = (): string[] => [...w.g.flags].filter((f) => /^(pending\..*|bell\.last|seen\.(lab|quarrel|next_door|story_seven|last_door|last_bell|ball|evening))$/.test(f)).sort();
    for (const d of ['d01', 'd02', 'd03', 'd04']) completeDungeon(w.g, d);
    storyUpTo(w.g);
    expect(told()).toEqual([]);
    completeDungeon(w.g, 'd06');
    storyUpTo(w.g);
    expect(told()).toEqual(['seen.lab', 'seen.quarrel']);
    for (const d of ['d05', 'd07']) completeDungeon(w.g, d);
    storyUpTo(w.g);
    expect(told()).toEqual(['seen.lab', 'seen.next_door', 'seen.quarrel', 'seen.story_seven']);
    completeDungeon(w.g, 'd08');
    w.g.setFlag('pending.seven_bell');
    storyUpTo(w.g);
    expect(told()).toEqual(['bell.last', 'seen.lab', 'seen.last_bell', 'seen.last_door', 'seen.next_door', 'seen.quarrel', 'seen.story_seven']);
    w.g.setFlag('seen.evening');
    // Back to the last guardian: his stone is gone from the wand, and what is said after it has not been said.
    expect(gotoBoss(w.g, bossSpots(w.g).find((s) => s.kind === 'boss' && s.dungeon === 'd08')!)).toBe(true);
    expect(w.g.relics).toBe(7);
    expect(told()).toEqual(['seen.lab', 'seen.next_door', 'seen.quarrel', 'seen.story_seven']);
  });

  it('the Debug screen is in the pause menu for everybody: in the game as it ships, with ?debug in the address, and in the editor\'s playtest', () => {
    const there = (playtest: boolean, search: string): boolean => {
      vi.stubGlobal('location', { search });
      const w = fresh();
      (w.g.opts as { playtest?: boolean }).playtest = playtest;
      w.press('pause');
      w.step(2);
      expect(w.g.ui.screen).toBe('pause');
      return w.g.ui.rows.filter((r) => r.label === 'DEBUG').length === 1;
    };
    expect(there(false, '')).toBe(true);
    expect(there(false, '?touch=1')).toBe(true);
    expect(there(false, '?debug')).toBe(true);
    expect(there(true, '')).toBe(true);
  });

  it('the Debug screen opens from the pause menu and its rows work', () => {
    const w = fresh();
    const g = w.g;
    w.press('pause');
    w.step(2);
    const at = g.ui.rows.findIndex((r) => r.label === 'DEBUG');
    expect(at).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < at; i++) w.step(1, { x: 0, y: 1 }), w.step(1);
    w.press('interact');
    expect(g.ui.screen).toBe('debug');
    const inv = g.ui.rows.findIndex((r) => r.label === 'INVINCIBLE');
    for (let i = 0; i < inv; i++) w.step(1, { x: 0, y: 1 }), w.step(1);
    w.press('interact');
    expect(g.cheats.invincible).toBe(true);
  });
});
