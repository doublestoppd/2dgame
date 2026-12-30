// The main story in every order it can be played in: which scene plays where, each of them once, none of them missing,
// and what happens to somebody who does things early, late, twice or not at all. (The plan of it: docs/STORY.md.)
//
// Two lists in unwritten.ts say what is not there yet. It is laid down here in the meantime, exactly where it will be,
// so that nothing in this file waits for it; and what is on the list must really still be missing.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { InputTracker } from '../src/core/input';
import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { acquireSpell, defeatBoss, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses';
import { chosen, pendingScenes } from '../src/game/beats';
import { DUNGEONS, SCRIPTS } from '../src/game/data';
import { putDog } from '../src/game/dog';
import { Game } from '../src/game/game';
import { mainGoal } from '../src/game/goals';
import { drive, shippedMaps, type Sim } from './helpers';
import { STILL_AT_HOME, UNPLACED } from './unwritten';

const SHIPPED = shippedMaps();
/** The shipped maps, and in them what is still to be placed. */
const MAPS = new Map<string, GameMap>(SHIPPED);
for (const id of new Set(UNPLACED.map((o) => o.map))) {
  const m = structuredClone(SHIPPED.get(id)!);
  for (const o of UNPLACED) if (o.map === id && !m.entities.some((e) => e.id === o.e.id)) m.entities.push(structuredClone(o.e) as MapEntity);
  MAPS.set(id, m);
}
const entity = (map: string, id: string): MapEntity => MAPS.get(map)!.entities.find((e) => e.id === id)!;

/** The scenes this file is about, in no order. */
const STORY = ['first_door', 'flame_out', ...DUNGEONS.map((d) => `after_${d.id}`), 'story_tier_1', 'story_tier_2', 'story_seven', 'story_tier_4', 'quarrel', 'next_door', 'seven_bell', 'last_door', 'last_bell', 'last_bell_auto', 'ball', 'evening', 'veil_finale', 'veil_choice', 'ending_last']
  .filter((id) => SCRIPTS[id]);
const NAME = new Map(STORY.map((id) => [SCRIPTS[id]!, id]));

class Play {
  s: Sim;
  /** Every scene of the story as it began, in order. */
  seen: string[] = [];
  /** How the player reads: every box, or away with it. */
  skips = false;
  constructor(g?: Game) {
    this.s = drive(g ?? this.fresh());
    this.watch();
  }
  get g(): Game { return this.s.g; }
  private fresh(): Game {
    const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
    g.newGame('Tester', 'Dog');
    g.cheats.invincible = true;
    for (const f of ['opening_done', 'has_wand', 'has_vest', 'vest_scene', 'rook_home', 'beacon_stillwater']) g.setFlag(f);
    g.ui.open('none');
    g.mode = 'play';
    return g;
  }
  /** Note every scene that begins, also one that another one runs. */
  private watch(): void {
    const { g } = this;
    const start = g.script.start.bind(g.script);
    g.script.start = (game, steps) => {
      const id = NAME.get(steps);
      if (id) this.seen.push(id);
      start(game, steps);
    };
  }
  /** Close the page and come back. */
  reload(): void {
    const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
    expect(g.loadGame(JSON.stringify(this.g.snapshot()))).toBe(true);
    g.cheats.invincible = true;
    g.ui.open('none');
    this.s = drive(g);
    this.watch();
  }
  /** Time goes by; whatever is said is read. */
  on(frames = 60): void {
    const { s } = this;
    for (let i = 0; i < frames; i++) {
      this.calm();
      s.step(1);
      for (let k = 0; k < 4000 && (this.g.script.active || this.g.fade); k++) {
        const d = this.g.script.dialog;
        if (this.skips && !d?.options) s.press('pause');
        else if (d) s.press('interact');
        s.step(d ? 1 : 3);
      }
      expect(this.g.script.active, `stuck in ${this.seen[this.seen.length - 1]}`).toBe(false);
      expect(mainGoal(this.g).title, 'there is always a goal').not.toBe('');
      expect(mainGoal(this.g).text).not.toBe('');
    }
  }
  /** Nobody fights in this file. */
  calm(): void {
    if (this.g.map.id === 'overworld' && this.g.actors.some((a) => a.team === 'enemy')) this.g.actors = this.g.actors.filter((a) => a.team !== 'enemy');
  }
  /** A dry cell of the screen (sx, sy) that `ok` likes. */
  cell(sx: number, sy: number, ok: (x: number, y: number) => boolean): [number, number] {
    for (let y = sy * 9 + 1; y < sy * 9 + 8; y++) for (let x = sx * 10 + 1; x < sx * 10 + 9; x++) if (this.g.terrain(x, y) === TERRAIN.floor && !this.g.blocked(x * TILE + 3, y * TILE + 6, PLAYER.hitboxW, PLAYER.hitboxH, 'player') && ok(x, y)) return [x, y];
    throw new Error(`no such cell on screen ${sx},${sy}`);
  }
  /** Walk onto a screen of the world where nothing happens by itself. */
  quiet(sx = 7, sy = 8): void {
    if (this.g.map.id !== 'overworld') this.g.enterMap('overworld', 'start');
    this.s.place(...this.cell(sx, sy, (x, y) => !this.g.transitions.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 2)));
    this.on(90);
  }
  /** Up to the door of a dungeon from somewhere on its screen; does he go in after that? */
  door(id: string): void {
    const gate = entity('overworld', `to_${id}`);
    const [sx, sy] = [Math.floor(gate.x / 10), Math.floor(gate.y / 9)];
    if (this.g.map.id !== 'overworld') this.g.enterMap('overworld', 'start');
    this.on(2);
    this.s.place(...this.cell(sx, sy, (x, y) => Math.abs(x - gate.x) > 2 || y > gate.y + 2));
    this.on(10);
    this.s.place(gate.x, gate.y + 2);
    this.on(10);
    this.s.place(gate.x, gate.y + 1);
    this.on(10);
    expect(this.g.cond(gate.props.cond), `${id} is open`).toBe(true);
    for (let i = 0; i < 90 && this.g.map.id === 'overworld'; i++) {
      this.s.step(1, { x: 0, y: -1 });
      if (this.g.script.active) this.on(1);
    }
    this.on(3);
    expect(this.g.map.id, 'he has walked in').toBe(`${id}_f1`);
  }
  /** Read what lies in the laboratory. */
  lab(): void {
    this.g.enterMap('d06_f2', 'f2_up');
    const desk = entity('d06_f2', 'lab_desk');
    this.at(desk, 0, 1, 'up');
    this.s.press('interact');
    this.on(3);
    expect(this.g.flag('seen.lab')).toBe(true);
  }
  at(e: { x: number; y: number }, dx: number, dy: number, facing: 'up' | 'left' | 'right' | 'down'): void {
    this.s.place(e.x + dx, e.y + dy);
    // (The camera has to come over.)
    this.on(50);
    this.g.p.facing = facing;
  }
  /** The guardian is down: in his hall with him, the stone hanging free. */
  hall(id: string): { map: string; stone: MapEntity } {
    for (const m of MAPS.values()) {
      const stone = m.entities.find((e) => e.type === 'relic' && e.props.dungeon === id);
      if (!stone) continue;
      let pr = this.g.save.progress;
      pr = defeatBoss(acquireSpell(pr, DUNGEONS.find((d) => d.id === id)!.spell), id);
      this.g.save.progress = pr;
      this.g.flagVer++;
      const boss = m.entities.find((e) => e.type === 'boss' && e.props.dungeon === id);
      if (boss) this.g.setFlag(String(boss.props.flag));
      this.g.enterMap(m.id, m.entities.find((e) => e.type === 'spawn')!.id);
      this.on(5);
      return { map: m.id, stone };
    }
    throw new Error(id);
  }
  touch(_id: string, stone: MapEntity): void {
    const away = stone.props.wall === 'e' ? -2 : 2;
    this.s.place(stone.x + (stone.props.wall === 'n' ? 0 : away), stone.y + (stone.props.wall === 'n' ? 2 : 0));
    this.on(40);
    this.s.place(stone.x, stone.y);
    this.on(5);
  }
  out(id: string): void {
    this.g.enterMap('overworld', `from_${id}`);
    this.on(40);
  }
  /** The whole of a dungeon, front door to front door. */
  dungeon(id: string): void {
    this.door(id);
    if (id === 'd06' && !this.g.flag('seen.lab')) this.lab();
    const { stone } = this.hall(id);
    this.touch(id, stone);
    if (!isDungeonComplete(this.g.save.progress, id)) {
      // (He has been told to ring first.)
      this.ring(id);
      this.touch(id, stone);
    }
    expect(isDungeonComplete(this.g.save.progress, id), `${id}: he has the stone`).toBe(true);
    this.out(id);
  }
  ring(id: string): void {
    const bell = entity(`${id}_f3`, 'gate_bell');
    const side = bell.x < 20 ? 1 : -1;
    this.at(bell, side, 0, side > 0 ? 'left' : 'right');
    this.s.press('interact');
    this.on(420);
  }
}

/** Which scenes the plan wants, for an order of the last three pairs. */
function wanted(order: readonly string[]): string[] {
  const out = ['first_door', 'after_d01', 'story_tier_1'];
  const [a, b, c, d] = order as [string, string, string, string, string, string];
  out.push(`after_${a}`, ...(b === 'd04' ? ['after_d04', 'story_tier_2'] : ['story_tier_2']));
  out.push(...(c === 'd06' ? ['quarrel', 'next_door', `after_${d}`] : [`after_${c}`, 'quarrel', 'next_door']));
  out.push('story_seven', 'seven_bell', 'last_door', 'last_bell', 'story_tier_4', 'ball', 'evening');
  return out;
}
const ORDERS: string[][] = [];
for (const x of [['d03', 'd04'], ['d04', 'd03']]) for (const y of [['d05', 'd06'], ['d06', 'd05']]) for (const z of [['d07', 'd08'], ['d08', 'd07']]) ORDERS.push([...x, ...y, ...z]);

/** The way through, with a quiet screen after every dungeon. */
function through(p: Play, order: readonly string[], upTo = 8): void {
  for (const id of ['d01', 'd02', ...order].slice(0, upTo)) {
    p.dungeon(id);
    p.quiet();
  }
}
/** To the shore by way of the bank, with eight stones. */
function shore(p: Play): void {
  p.s.place(...p.cell(8, 9, () => true));
  p.on(20);
  p.s.place(...p.cell(9, 9, (x, y) => y > 83 && x < 95));
  p.on(20);
}

describe('what is still to be placed', () => {
  it('is not there yet; whoever puts it there takes it off the list', () => {
    for (const o of UNPLACED) expect(SHIPPED.get(o.map)!.entities.some((e) => e.id === o.e.id), `${o.map}: ${o.e.id} is there: take it out of tests/unwritten.ts`).toBe(false);
  });
  it('has the scene it hangs on, and stands where he can come', () => {
    for (const o of UNPLACED) {
      const m = SHIPPED.get(o.map)!;
      if (o.e.props.script) expect(SCRIPTS[String(o.e.props.script)], o.e.id).toBeDefined();
      let free = 0;
      for (let y = o.e.y - 1; y <= o.e.y + o.e.h; y++) for (let x = o.e.x - 1; x <= o.e.x + o.e.w; x++) if (m.collision[y * m.width + x] === TERRAIN.floor) free++;
      expect(free, o.e.id).toBeGreaterThan(0);
    }
  });
});

describe('all eight orders', () => {
  it.each(ORDERS.map((o) => [o.join(' '), o] as const))('%s', (_name, order) => {
    const p = new Play();
    through(p, order);
    shore(p);
    expect(p.seen).toEqual(wanted(order));
    expect(pendingScenes(p.g)).toEqual([]);
    // What the rest of the game goes by.
    for (const d of DUNGEONS) expect(p.g.flag(`seen.after_${d.id}`), d.id).toBe(true);
    for (const n of [1, 2, 3, 4]) expect(p.g.flag(`seen.story_tier_${n}`), `pair ${n}`).toBe(true);
    expect(p.g.flag('bell.last')).toBe(true);
  }, 60000);
});

describe('he who does it differently', () => {
  it('skips every scene: the same scenes, the same flags', () => {
    const [read, skipped] = [new Play(), new Play()];
    skipped.skips = true;
    for (const p of [read, skipped]) { through(p, ORDERS[0]!); shore(p); }
    expect(skipped.seen).toEqual(read.seen);
    const flags = (p: Play): string[] => [...p.g.flags].filter((f) => /^(seen|pending|bell|restored)\./.test(f)).sort();
    expect(flags(skipped)).toEqual(flags(read));
  }, 60000);

  it.each([[['d03', 'd04', 'd05', 'd06']], [['d03', 'd04', 'd06', 'd05']]])('reads the notebook and walks out: they quarrel at once, and the door behind him is the next door (%s)', (order) => {
    const p = new Play();
    const at = order.indexOf('d06');
    through(p, order, 2 + at);
    p.seen = [];
    p.door('d06');
    p.lab();
    p.out('d06');
    expect(p.seen).toEqual(['quarrel']);
    expect(p.g.flag('seen.after_d06'), 'the stone is still in there').toBe(false);
    p.quiet();
    p.dungeon('d06');
    // (After the stone two lines, and no second quarrel.)
    expect(p.seen).toEqual(['quarrel', 'next_door', 'after_d06']);
    p.quiet();
    if (at === 2) p.dungeon('d05');
    expect(p.seen.filter((x) => x === 'next_door' || x === 'quarrel')).toEqual(['quarrel', 'next_door']);
  }, 60000);

  it('closes the page on the doorstep of the crypt: the next door does not go off under his feet', () => {
    const p = new Play();
    through(p, ['d03', 'd04'], 4);
    p.door('d06');
    p.lab();
    p.out('d06');
    p.seen = [];
    p.on(120);
    expect(p.seen).toEqual([]);
    p.reload();
    p.on(120);
    expect(p.seen, 'not after Continue either').toEqual([]);
    p.door('d06');
    expect(p.seen).toEqual(['next_door']);
  }, 60000);

  it('comes to a gateway that is still shut: nothing happens at its door', () => {
    const p = new Play();
    through(p, ['d03', 'd04', 'd06'], 4);
    p.door('d06');
    p.lab();
    p.out('d06');
    p.seen = [];
    const gate = entity('overworld', 'to_d07');
    p.s.place(...p.cell(Math.floor(gate.x / 10), Math.floor(gate.y / 9), (x, y) => Math.abs(x - gate.x) > 2 || y > gate.y + 2));
    p.on(10);
    p.s.place(gate.x, gate.y + 2);
    p.on(60);
    expect(p.seen).toEqual([]);
  }, 60000);

  it('goes straight from the tower into a house, a dungeon or bed: what waits is not lost', () => {
    const p = new Play();
    through(p, ['d03'], 3);
    p.dungeon('d04');
    p.seen = [];
    expect(pendingScenes(p.g)).toEqual(['story_tier_2']);
    expect(mainGoal(p.g).id).toBe('talk');
    p.reload();
    p.on(60);
    expect(p.seen).toEqual([]);
    expect(pendingScenes(p.g)).toEqual(['story_tier_2']);
    // He goes to the next door without looking left or right: told before he is in.
    p.door('d05');
    expect(p.seen).toEqual(['story_tier_2']);
  }, 60000);

  it('talks to the dog with the seventh stone in his hand: the talk is had there and then', () => {
    const p = new Play();
    through(p, ['d03', 'd04', 'd05', 'd06'], 6);
    p.dungeon('d07');
    expect(p.seen[p.seen.length - 1]).toBe('story_seven');
    expect(mainGoal(p.g)).toMatchObject({ id: 'talk', title: 'Talk to Dog' });
    p.g.p.facing = 'down';
    putDog(p.g.dog!, p.g.p.x - 1, p.g.p.y + 14);
    p.s.press('interact');
    p.on(5);
    expect(p.seen[p.seen.length - 1]).toBe('seven_bell');
    p.quiet();
    expect(p.seen.filter((x) => x === 'seven_bell').length).toBe(1);
    expect(mainGoal(p.g).id).toBe('d08');
  }, 60000);

  it('comes to the shore without passing the bank: first the evening, then the ball, each once', () => {
    const p = new Play();
    through(p, ORDERS[0]!);
    p.seen = [];
    p.s.place(...p.cell(9, 9, (x, y) => y > 83 && x < 95));
    p.on(60);
    expect(p.seen).toEqual(['evening', 'ball']);
    p.s.place(...p.cell(8, 9, () => true));
    p.on(60);
    expect(p.seen).toEqual(['evening', 'ball']);
  }, 60000);
});

describe('the last bell', () => {
  it('rung at the seventh stone it is only a bell: nobody answers who counts, and it is still to be rung at the eighth', () => {
    const p = new Play();
    through(p, ['d03', 'd04', 'd05', 'd06'], 6);
    p.door('d07');
    p.hall('d07');
    p.ring('d07');
    expect(p.g.flag('bell.last')).toBe(false);
    p.touch('d07', p.hall('d07').stone);
    expect(p.g.relics, 'nobody holds him up at the seventh').toBe(7);
    p.out('d07');
    p.quiet();
    p.dungeon('d08');
    expect(p.seen.filter((x) => x.startsWith('last_bell'))).toEqual(['last_bell']);
  }, 60000);

  it.each(['d07', 'd08'])('%s last: he stands on the stone and is told, and as long as he stands there nothing happens', (last) => {
    const p = new Play();
    through(p, ['d03', 'd04', 'd05', 'd06', last === 'd07' ? 'd08' : 'd07'], 7);
    p.door(last);
    const { stone } = p.hall(last);
    p.touch(last, stone);
    expect(p.seen[p.seen.length - 1]).toBe('last_bell');
    expect(mainGoal(p.g)).toMatchObject({ title: 'Ring the bell first' });
    const n = p.seen.length;
    p.on(300);
    expect(p.g.relics).toBe(7);
    expect(p.seen.length).toBe(n);
    // (By hand as well: he has been told.)
    p.s.press('interact');
    p.on(10);
    expect([p.g.relics, p.seen.length]).toEqual([7, n]);
    // He never rings. The second time he does it without being asked, and the time after that the stone is his.
    p.touch(last, stone);
    expect(p.seen.slice(n)).toEqual(['last_bell_auto']);
    expect(p.g.flag('bell.last')).toBe(true);
    p.touch(last, stone);
    expect(p.g.relics).toBe(8);
    p.out(last);
    expect(p.seen.slice(n)).toEqual(['last_bell_auto', 'story_tier_4']);
  }, 60000);

  it('rung before he touches the stone: nobody has to tell him', () => {
    const p = new Play();
    through(p, ['d03', 'd04', 'd05', 'd06', 'd07'], 7);
    p.door('d08');
    p.hall('d08');
    p.ring('d08');
    expect(p.g.flag('bell.last')).toBe(true);
    p.touch('d08', p.hall('d08').stone);
    expect(p.g.relics).toBe(8);
    expect(p.seen.filter((x) => x.startsWith('last_bell'))).toEqual([]);
  }, 60000);
});

describe('the end', () => {
  it('the question is never asked twice, wherever the game was closed', () => {
    for (const [flags, spawn, want] of [
      [['veil.stabilised'], 'start', 'veil_finale'],
      [['veil.stabilised'], 'from_veil', 'veil_choice'],
      [['veil.stabilised', 'ending.release'], 'from_veil', 'ending_last'],
      [['veil.stabilised', 'ending.union'], 'from_veil', 'ending_last'],
      [['veil.stabilised', 'ending.union', 'ending_seen'], 'from_veil', ''],
    ] as const) {
      const p = new Play();
      p.g.enterMap('overworld', 'from_veil');
      p.g.save.spawn = spawn;
      for (const f of flags) p.g.setFlag(f);
      const d = p.g.snapshot();
      d.spawn = spawn;
      const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
      const began: string[] = [];
      const start = g.script.start.bind(g.script);
      g.script.start = (game, steps) => { const id = NAME.get(steps); if (id) began.push(id); start(game, steps); };
      expect(g.loadGame(JSON.stringify(d))).toBe(true);
      g.update(1 / 60, new InputTracker());
      expect(began, flags.join()).toEqual(want === '' ? [] : [want]);
      expect(chosen(g)).toBe(flags.some((f) => f === 'ending.release') ? 'release' : flags.some((f) => f === 'ending.union') ? 'union' : '');
    }
  });
});

describe('the last evening', () => {
  /** Who sits at the fire: they are there, and then they are nowhere else. */
  const THERE = ['Maren', 'Jo', 'Nell', 'Slate', 'Dagny'];
  it('nobody is in two places, and nobody is gone', () => {
    const p = new Play();
    through(p, ORDERS[0]!);
    // (On his way out of the mine he has hung up his tag: until then Slate has no place of his own.)
    p.g.setFlag('seen.slate_tag');
    const count = (name: string): number => {
      let n = 0;
      for (const m of MAPS.values()) for (const e of m.entities) if (e.type === 'npc' && String(e.props.name ?? '').split(' ').pop() === name && p.g.cond(e.props.cond)) n++;
      return n;
    };
    for (const when of ['before', 'during', 'after']) {
      if (when === 'during') shore(p);
      if (when === 'after') p.g.setFlag('veil.stabilised');
      for (const name of THERE) expect(count(name), `${name}, ${when}`).toBe(when === 'during' && STILL_AT_HOME[name] ? 2 : 1);
    }
  }, 60000);
});
