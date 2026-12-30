import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/game';
import { BEDS } from '../src/platform/audio/beds';
import { BED_OF } from '../src/platform/audio/catalog';
import { resolvePiece } from '../src/platform/audio/library';
import '../src/game/bosses/index';
import { countryAt, direct, dungeonProgress, GRID, musicDirector, musicReader, newDirector, TIMING, type Direction, type MusicContext } from '../src/game/musicDirector';
import { openMap, shippedMaps, sim } from './helpers';

const base: MusicContext = {
  scene: 'play', mapMusic: 'field', music: 'field', world: true, region: 'field', town: '', map: 'overworld', dungeon: '', progress: 0, cleared: false, downed: false, bossDoor: false,
  boss: null, hunting: 0, enemies: 1, hp: 6, maxHp: 6, menu: false, talking: false, scripted: false, script: '', film: false, asking: false, figures: false, moving: true, keepsakes: 0, swimming: false, fishing: false, sounds: [], granted: '',
};

function film() {
  let m = newDirector();
  let last!: Direction;
  const stings: string[] = [];
  const seen: string[] = [];
  return {
    stings, seen,
    play(c: Partial<MusicContext>, seconds = 0.05): Direction['state'] {
      for (let t = 0; t < seconds - 1e-9; t += 0.05) {
        last = direct(m, { ...base, ...c }, 0.05);
        m = last.memory;
        stings.push(...last.stings);
        const s = `${last.state.piece}/${last.state.intensity}`;
        if (seen[seen.length - 1] !== s) seen.push(s);
      }
      return last.state;
    },
  };
}
const cave = { world: false, region: '', mapMusic: 'cave', music: 'cave', map: 'cave_01' };
const deep = { world: false, region: '', mapMusic: 'd01', music: 'd01', map: 'd01_f1', dungeon: 'd01' };

describe('where the hero is', () => {
  it('gives every region, town and kind of house its music', () => {
    const at = (c: Partial<MusicContext>): string => film().play(c, 0.05).piece;
    expect(at({})).toBe('field');
    expect(at({ region: 'woods' })).toBe('woods');
    expect(at({ region: 'woods', town: 'town_leafhollow' })).toBe('town_leafhollow');
    const inside = { world: false, region: '', mapMusic: 'town', music: 'town' };
    expect(at({ ...inside, map: 'wb_home' })).toBe('home');
    expect(at({ ...inside, map: 'fw_inn' })).toBe('cosy');
    expect(at({ ...inside, map: 'sh_hall' })).toBe('town_stonehaven');
    expect(at(cave)).toBe('cave');
    expect(at({ ...cave, map: 'cave_08' })).toBe('cave_cold');
    expect(at(deep)).toBe('d01');
    expect(at({ ...deep, dungeon: '', map: 'veil_citadel', mapMusic: 'veil', music: 'veil' })).toBe('citadel');
    expect(at({ scene: 'title' })).toBe('title');
    expect(at({ scene: 'credits', music: 'ending' })).toBe('credits'); // the roll has a medley of its own
  });

  it('answers while an echo of him stands, but not over a fight or the credits', () => {
    expect(film().play({ ...deep, echo: true }).echo).toBe(true);
    expect(film().play(deep).echo).toBe(false);
    expect(film().play({ ...deep, echo: true, boss: { id: 'd01_hollow_bloom', optional: false, awake: true, phase: 1 } }).echo).toBe(false);
    expect(film().play({ echo: true, scene: 'credits', music: 'ending' }).echo).toBe(false);
    const f = film();
    f.play({ ...deep, echo: true, hunting: 0 }, 2);
    expect(f.stings).toEqual([]);
  });

  it('muffles the town through a house wall, but not the shop music', () => {
    const inside = { world: false, region: '', mapMusic: 'town', music: 'town' };
    expect(film().play({ ...inside, map: 'wb_house1' }).muffle).toBeGreaterThan(0.3);
    expect(film().play({ ...inside, map: 'wb_store' }).muffle).toBe(0);
    expect(film().play({ menu: true }).muffle).toBeGreaterThan(0.3);
  });

  it('does not change at a border the hero only brushes', () => {
    const f = film();
    f.play({}, 2);
    f.play({ region: 'woods' }, 0.8);
    f.play({}, 0.5);
    f.play({ region: 'woods' }, 0.8);
    expect(f.seen.every((s) => s.startsWith('field'))).toBe(true);
    expect(f.play({ region: 'woods' }, 1.5).piece).toBe('woods');
  });

  it('does not change in the middle of a fight, unless it drags on', () => {
    const f = film();
    f.play({ hunting: 1 }, 1);
    expect(f.play({ hunting: 1, region: 'lake' }, 5).piece).toBe('field');
    expect(f.play({ hunting: 1, region: 'lake' }, 5).piece).toBe('lake');
  });

  it('knows the country of every screen of the overworld', () => {
    expect(GRID.length).toBe(12);
    for (const row of GRID) expect(row.length).toBe(16);
    expect(countryAt(7, 8, 16)).toEqual({ region: 'field', town: 'town' }); // H9, Willowbrook
    expect(countryAt(9, 9, 16)).toEqual({ region: 'field', town: '' }); // J10, the cove
    expect(countryAt(3, 5, 16)).toEqual({ region: 'woods', town: 'town_leafhollow' }); // D6
    expect(countryAt(10, 9, 24)).toBeNull(); // another width, and no grid of its own
    expect(countryAt(0, 0, 16)).toBeNull();
    expect(countryAt(1, 0, 2, 'ws/Fd')).toEqual({ region: 'snow', town: '' });
    expect(countryAt(-3, 40, 16)).toBeNull();
  });
});

describe('danger', () => {
  it('comes at once and goes only after a while', () => {
    const f = film();
    f.play({}, 1);
    expect(f.play({ hunting: 1 }).intensity).toBe(2);
    expect(f.play({ hunting: 0 }, TIMING.dangerOut - 0.2).intensity).toBe(2);
    expect(f.play({ hunting: 0 }, 0.5).intensity).toBe(1);
  });

  it('does not flicker when an enemy sees and loses the hero', () => {
    const f = film();
    f.play({}, 1);
    for (let i = 0; i < 30; i++) f.play({ hunting: i % 2 }, 0.6);
    expect(f.seen).toEqual(['field/1', 'field/2']);
  });

  it('grows calm where nobody is about, and wakes with the next enemy', () => {
    const f = film();
    expect(f.play({ enemies: 0 }, TIMING.calmAfter - 1).intensity).toBe(1);
    expect(f.play({ enemies: 0 }, 2).intensity).toBe(0);
    expect(f.play({ enemies: 2 }).intensity).toBe(1);
  });

  it('rests in a village while he stands still, and walks when he walks', () => {
    const f = film();
    const v = { town: 'town' };
    expect(f.play({ ...v }, 20).intensity).toBe(1);
    expect(f.play({ ...v, moving: false }, TIMING.still - 1).intensity).toBe(1);
    expect(f.play({ ...v, moving: false }, 2).intensity).toBe(0);
    expect(f.play({ ...v }, TIMING.stroll - 0.3).intensity).toBe(0);
    expect(f.play({ ...v }, 0.6).intensity).toBe(1);
  });

  it('thins a dungeon out when its rooms are quiet', () => {
    const f = film();
    f.play({ ...deep, enemies: 2, hunting: 1 }, 2);
    expect(f.play({ ...deep, enemies: 0 }, TIMING.dangerOut + 1).intensity).toBe(1);
    expect(f.play({ ...deep, enemies: 0 }, TIMING.calmAfter).intensity).toBe(0);
    expect(f.play({ ...deep, enemies: 1 }).intensity).toBe(1);
  });

  it('turns thin at low health and does not hover on the edge', () => {
    const f = film();
    expect(f.play({ hp: 3 }).low).toBe(false);
    expect(f.play({ hp: 2 }).low).toBe(true);
    expect(f.play({ hp: 3 }).low).toBe(true);
    expect(f.play({ hp: 4 }).low).toBe(false);
    expect(film().play({ hp: 2, maxHp: 2 }).low).toBe(false);
  });
});

describe('dungeons and guardians', () => {
  const boss = (o: object = {}) => ({ id: 'd01_hollow_bloom', optional: false, awake: true, phase: 1, ...o });

  it('passes the progress on, and hushes at the big door', () => {
    const f = film();
    expect(f.play({ ...deep, progress: 2 }).progress).toBe(2);
    expect(f.play({ ...deep, progress: 4, bossDoor: true }, 0.2).hush).toBe(false);
    expect(f.play({ ...deep, progress: 4, bossDoor: true }, 0.6).hush).toBe(true);
    expect(f.play({ ...deep, progress: 4 }, 1).hush).toBe(true);
    expect(f.play({ ...deep, progress: 4 }, 1).hush).toBe(false);
  });

  it('stays quiet while the guardian sleeps, even though the game already asks for its music', () => {
    const f = film();
    const s = f.play({ ...deep, music: 'boss', boss: boss({ awake: false }) }, 1);
    expect(s.piece).toBe('d01');
    expect(s.hush).toBe(true);
  });

  it('follows the fight: phases, the last blow, silence, and the fanfare', () => {
    const f = film();
    f.play({ ...deep, music: 'boss', boss: boss() }, 2);
    expect(f.play({ ...deep, music: 'boss', boss: boss({ phase: 2 }) })).toMatchObject({ piece: 'boss', phase: 2, intensity: 2, over: false, low: false });
    // (The guardian is down; the gateway shuts later, with the stone in the wand.)
    const s = f.play({ ...deep, downed: true, talking: true });
    expect(s).toMatchObject({ piece: 'boss', over: true });
    f.play({ ...deep, downed: true }, TIMING.overBig + 0.2);
    expect(f.stings).toEqual(['sting_cleared']);
    expect(f.play({ ...deep, downed: true, cleared: true })).toMatchObject({ piece: 'd01', over: false, hush: false, progress: 4 });
  });

  it('gives a lesser guardian the shorter end, and none to a hero who fell or fled', () => {
    const f = film();
    f.play({ ...cave, music: 'boss', boss: boss({ id: 'opt_rootmaw', optional: true }) }, 1);
    expect(f.seen).toEqual(['boss_wild/2']);
    f.play(cave, TIMING.overSmall + 0.3);
    expect(f.stings).toEqual(['sting_victory']);
    const g = film();
    g.play({ ...cave, music: 'boss', boss: boss() }, 1);
    g.play({ scene: 'gameover', music: '' }, 1);
    g.play(cave, 5);
    expect(g.stings).toEqual([]);
  });

  it('never takes a guardian back to an earlier phase', () => {
    const f = film();
    const fight = (phase: number) => f.play({ ...deep, music: 'boss', boss: boss({ phase }) }).phase;
    expect([1, 2, 1, 3, 2].map(fight)).toEqual([1, 2, 2, 3, 3]);
  });

  it('gives the guardians more than one tune', () => {
    const of = (id: string): string => film().play({ ...deep, music: 'boss', boss: boss({ id }) }).piece;
    expect(new Set(['d01_hollow_bloom', 'd02_abyssal_maw', 'd04_tempest_wyrm', 'opt_cragback'].map(of)).size).toBe(4);
    expect(film().play({ ...deep, music: 'finalboss', boss: boss({ id: 'vaelkor' }) }).piece).toBe('finalboss');
  });
});

describe('scenes and small moments', () => {
  it('fills the shelf at home: the box plays another tune when keepsakes stand there', () => {
    const home = { world: false, region: '', mapMusic: 'town', music: 'town', map: 'wb_home' };
    expect([0, 3, 4, 16].map((keepsakes) => film().play({ ...home, keepsakes }).progress)).toEqual([0, 0, 2, 4]);
  });

  it('has air for every place, and none in a fight', () => {
    const f = film();
    for (const region of ['field', 'road', 'woods', 'lake', 'mountains', 'snow', 'desert', 'marsh', 'ash', 'northeast', 'mystery']) {
      const bed = f.play({ region }, 10).ambience;
      expect(BEDS[bed], `${region}: ${bed}`).toBeDefined();
    }
    for (const bed of Object.values(BED_OF)) expect(BEDS[bed], bed).toBeDefined();
    expect(f.play({ boss: { id: 'opt_cragback', optional: true, awake: true, phase: 1 } }).ambience).toBe('');
  });

  it('gives scripts what they ask for; "boss" with no guardian about is the sky opening', () => {
    expect(film().play({ music: 'sorrow', scripted: true })).toMatchObject({ piece: 'sorrow', intensity: 1 });
    expect(film().play({ music: 'boss', scripted: true }).piece).toBe('breach');
    expect(film().play({ music: '' }).piece).toBe('');
    expect(film().play({ talking: true }).duck).toBe(1);
  });

  it('perks up on a bite and settles again', () => {
    const f = film();
    expect(f.play({ fishing: true })).toMatchObject({ piece: 'fishing', intensity: 1 });
    expect(f.play({ fishing: true, sounds: ['bite'] }).intensity).toBe(2);
    f.play({ fishing: true, sounds: ['item'] });
    expect(f.stings).toEqual(['sting_catch']);
    expect(f.play({ fishing: true }, 2).intensity).toBe(1);
  });

  it('answers each kind of find with its own fanfare', () => {
    const f = film();
    f.play({ granted: 'fragment', sounds: ['item'] });
    f.play({ granted: 'spell:frost' });
    f.play({ granted: 'keepsake:keep_04' });
    f.play({ granted: 'stone', sounds: ['wand_chord_1'] });
    f.play({ granted: 'crowns:5', sounds: ['coin'] });
    f.play({ granted: 'treasure' });
    f.play({ granted: 'quest', sounds: ['quest'] });
    f.play({ sounds: ['relic'] }); // a waystone wakes
    f.play({ sounds: ['relic'], scripted: true }); // the effect in a scene stays an effect
    f.play({ granted: 'swap:swap_03' });
    expect(f.stings).toEqual(['sting_heart', 'sting_spell', 'sting_keepsake', 'sting_stone', 'sting_item', 'sting_quest', 'sting_secret', 'sting_swap']);
  });

  it('follows a new spell with its own music, until danger comes or he leaves', () => {
    const f = film();
    f.play({ ...deep, granted: 'spell:flame', scripted: true });
    expect(f.play({ ...deep, scripted: true }, TIMING.spellSting - 0.3).piece).toBe('d01');
    expect(f.play({ ...deep }, 1).piece).toBe('wonder');
    expect(f.play({ ...deep }, TIMING.wonder).piece).toBe('d01');
    const g = film();
    g.play({ ...deep, granted: 'spell:flame' });
    g.play(deep, 5);
    expect(g.play({ ...deep, hunting: 1 })).toMatchObject({ piece: 'd01', intensity: 2 });
    expect(g.play(deep, 5).piece).toBe('d01');
  });

  it('fills in scenes that name no music, and obeys those that do', () => {
    const f = film();
    expect(f.play({ script: 'story_seven', scripted: true }, 2).piece).toBe('field');
    expect(f.play({ script: 'story_seven', scripted: true, figures: true }, 5).piece).toBe('memory');
    expect(f.play({ script: 'story_seven', scripted: true }, 2).piece).toBe('field');
    expect(f.play({ script: 'quarrel', scripted: true }, 2).piece).toBe('quarrel');
    expect(f.play({}, 0.1).piece).toBe('field');
    expect(f.play({ script: 'story_tier_1', scripted: true, figures: true, music: 'cue_memory', film: true }, 1).piece).toBe('cue_memory');
    const g = film();
    const lake = { script: 'veil_choice', scripted: true, music: 'ending' };
    expect(g.play(lake, 5).piece).toBe('choice');
    expect(g.play({ ...lake, asking: true }, 5).piece).toBe('choice');
    expect(g.play(lake, 1).piece).toBe('choice');
    expect(g.play({ ...lake, asking: true }, 1).piece).toBe('choice');
    expect(g.play(lake, 4).piece).toBe('ending');
    expect(film().play({ script: 'opening_5', scripted: true, music: 'none' }, 1).piece).toBe('');
    expect(film().play({ script: 'opening_5', scripted: true, music: 'none' }, 3).piece).toBe('sorrow');
  });

  it('takes the words for "this place" as such, and lets the silence of a scene end', () => {
    const f = film();
    for (const music of ['overworld', 'town', 'field']) expect(f.play({ region: 'woods', music }, 3).piece).toBe('woods');
    expect(f.play({ music: 'none', scripted: true }, 40)).toMatchObject({ piece: 'none', ambience: '' });
    expect(f.play({ music: 'none' }, 5)).toMatchObject({ piece: 'none', ambience: 'meadow' });
    expect(f.play({ music: 'none' }, TIMING.silence).piece).toBe('field');
    expect(f.play({ music: 'none', scripted: true }, 5).piece).toBe('field');
    const g = film();
    g.play({ music: 'breach', scripted: true }, 1);
    expect(g.play({ music: 'breach' }, 60).piece).toBe('breach');
    expect(g.play({ music: 'battle' }, 1)).toMatchObject({ piece: 'breach', intensity: 2 });
  });

  it('only ever asks for music that can be played', () => {
    const f = film();
    for (const region of ['field', 'road', 'woods', 'lake', 'mountains', 'snow', 'desert', 'marsh', 'ash', 'northeast']) expect(resolvePiece(f.play({ region }, 10).piece)).not.toBe('');
  });
});

describe('the reader', () => {
  const maps = shippedMaps();

  it('reads house, village, dungeon and guardian from a running game', () => {
    const s = sim(maps, 'wb_home', 'door');
    const d = musicDirector();
    const now = (): string => {
      s.step(1);
      return d.step(s.g, 1 / 60).state.piece;
    };
    expect(now()).toBe('home');
    s.g.enterMap('overworld', 'out_wb_home');
    expect(now()).toBe('town');
    s.g.enterMap('cave_08', 'entrance');
    expect(now()).toBe('cave_cold');

    const spot = [...maps.values()].flatMap((m) => m.entities.filter((e) => e.type === 'boss' && e.props.boss === 'd01_hollow_bloom').map((e) => ({ m, e })))[0]!;
    s.g.enterMap(spot.m.id, spot.m.entities.find((e) => e.type === 'spawn')!.id);
    expect(now()).toBe('d01');
    const read = musicReader();
    expect(read.read(s.g)).toMatchObject({ dungeon: 'd01', progress: 0, cleared: false, boss: null, world: false });
    s.place(spot.e.x, spot.e.y + 3);
    let c = read.read(s.g);
    for (let i = 0; i < 400 && !c.boss?.awake; i++) {
      s.step(1);
      c = read.read(s.g);
    }
    expect(c.boss).toMatchObject({ id: 'd01_hollow_bloom', optional: false, awake: true, phase: 1 });
    s.g.boss!.hp = s.g.boss!.maxHp * 0.5;
    expect(read.read(s.g).boss?.phase).toBe(2);
  });

  it('plays the title before any map is loaded', () => {
    expect(musicDirector().step(new Game(maps, { startMap: 'wb_home', startSpawn: 'door' }), 1 / 60).state.piece).toBe('title');
  });

  it('counts only enemies that could have seen the hero', () => {
    const m = openMap(20, 20, 3, 3);
    m.entities.push({ id: 'far', type: 'enemy', x: 17, y: 17, w: 1, h: 1, props: { kind: 'meadow_slime' } }, { id: 'near', type: 'enemy', x: 5, y: 4, w: 1, h: 1, props: { kind: 'meadow_slime' } });
    const s = sim(m);
    const c = musicReader().read(s.g);
    expect(c.enemies).toBeGreaterThanOrEqual(1);
    expect(c.hunting).toBe(1);
  });

  it('measures progress in a dungeon by what has been found', () => {
    const { g } = sim(openMap());
    expect(dungeonProgress(g, 'd01')).toBe(0);
    for (const r of ['a', 'b', 'c', 'd']) g.flags.add(`vis.d01_f1.${r}`);
    expect(dungeonProgress(g, 'd01')).toBe(1);
    g.flags.add('compass.d01');
    expect(dungeonProgress(g, 'd01')).toBe(2);
    g.grant('spell:flame');
    expect(dungeonProgress(g, 'd01')).toBe(3);
    g.flags.add('bosskey.d01');
    expect(dungeonProgress(g, 'd01')).toBe(4);
  });

  it('notices what the hero is given, once', () => {
    const { g } = sim(openMap());
    const r = musicReader();
    r.read(g);
    g.grant('fragment');
    expect(r.read(g).granted).toBe('fragment');
    expect(r.read(g).granted).toBe('');
  });
});
