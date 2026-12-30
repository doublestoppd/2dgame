// The end-to-end playthrough driver used by tests/e2e*.test.ts: one hero,
// one continuous save, from "new game" to the credits on the shipped maps.
//
// REAL (driven through input only, through the normal game code):
//  - the opening (walked, fished and fought), every dialogue and choice;
//  - every step on the overworld, in the Shattered Veil and in the citadel:
//    a route is planned over the live terrain and walked with the stick
//    through the real movement / collision code (tests/helpers.ts walkTo);
//  - road gates, currents and the citadel's halls: the right spell is chosen
//    on the real spell wheel and cast with the spell button at the obstacle;
//  - every map change: dungeon entrances (cond tier:N,is:wand), exits, stairs
//    and lifts, the breach (cond is:finale), the citadel door, waystone travel
//    through the waystone menu;
//  - every chest, key door, boss door, rest point: the interact button;
//  - every blow that hurts a boss: the melee button from beside it (or the
//    ranged button from the nearest bank when it sits in water), and every
//    spell that opens a boss: the spell button, after its real cooldown;
//  - saving: the run keeps the save file exactly as src/game/main.ts would
//    (written after a frame that asked for it, never during a cutscene or
//    while the hero is down); "continue" is a fresh Game.loadGame of that
//    file; dying: the game-over screen's CONTINUE;
//  - leaving a finished dungeon: walked from the last stair to the exit
//    where the way is open (6 of 8 at the time of writing), then through the
//    real exit transition.
// SHORTCUTS (stated here once, and where they happen):
//  - the hero is kept unhurt (`safe`) while walking the overworld and the
//    Veil, in dungeons and in fights: enemies are not fought or dodged;
//  - inside dungeons the hero is TELEPORTED from one point of interest to the
//    next (`go`), as every dungeon's own walkthrough test does; the walking
//    between rooms and the puzzles skipped by that are covered by those tests;
//  - ordinary enemies of a room are removed with `damage` (`clear`);
//  - in a fight the hero is placed beside the boss (or at the spot the spell
//    must be cast from) rather than walked there.

import { expect } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { isDungeonComplete, isTierUnlocked } from '../src/core/progression';
import '../src/game/bosses';
import { DUNGEONS } from '../src/game/data';
import { Game } from '../src/game/game';
import { meleeDamage } from '../src/game/player';
import { maxHp } from '../src/game/save';
import type { Actor } from '../src/game/types';
import { takeTablet, tabletSpot, DIR_VEC, drive, face, findPath, interactWith, readScene, selectSpell, shippedMaps, tileFree, tileOf, walkTo, type Dir, type Sim } from './helpers';
import { playOpening } from './opening_play';

export const MAPS = shippedMaps();
export const TIERS = [1, 2, 3, 4].map((t) => DUNGEONS.filter((d) => d.tier === t).map((d) => d.id));
/** The four pair orders the suite plays: first-first, second-first and both alternations. */
/** The Sunken Palace needs the vest, and that comes after the Sanctuary: the first pair has one order only. */
const FIRST = TIERS[0]!;
export const ORDERS = {
  first: TIERS.flatMap((p) => [p[0]!, p[1]!]),
  second: TIERS.flatMap((p) => (p === FIRST ? [p[0]!, p[1]!] : [p[1]!, p[0]!])),
  alternating: TIERS.flatMap((p, i) => (i % 2 ? [p[1]!, p[0]!] : [p[0]!, p[1]!])),
  alternating2: TIERS.flatMap((p, i) => (i % 2 || p === FIRST ? [p[0]!, p[1]!] : [p[1]!, p[0]!])),
} as const;

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
type Tile = readonly [number, number];

export class Run {
  s: Sim;
  /** Notes about what happened (gates opened, scenes seen...), for assertions and the report. */
  log: string[] = [];
  /** Wand swings that could not be made with the button (no room beside the boss) and went through hitActor instead. */
  hookSwings = 0;
  realSwings = 0;
  hookLog: Record<string, number> = {};
  /** Frames a boss spent outside its own room, by boss id (must stay empty). */
  strays: Record<string, number> = {};
  realShots = 0;
  framesWalked = 0;
  /**
   * Checkpoints the dungeon recipes announce ('key': a small key is in hand,
   * 'miniboss': the miniboss just fell, 'midboss': the boss is half beaten,
   * 'rest': a rest point was just used, 'relic': the boss has fallen and the
   * relic is not taken yet). A test may reload, die or wander off there.
   * For 'midboss', return true when the fight must start over.
   */
  hooks: Partial<Record<'key' | 'miniboss' | 'midboss' | 'rest' | 'relic', (r: Run, where: string) => boolean | void>> = {};
  at(point: 'key' | 'miniboss' | 'midboss' | 'rest' | 'relic', where = this.g.dungeonId): boolean {
    return this.hooks[point]?.(this, where) === true;
  }

  /**
   * The save file as the platform layer keeps it (src/game/main.ts): after
   * every frame, if the game asked for a save, the snapshot is written as
   * JSON - but never during a cutscene, on the title screen or while the
   * hero is down; then the request stays pending. CONTINUE loads this.
   */
  disk: string | null = null;
  writes = 0;

  constructor(public g: Game = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' })) {
    this.s = this.attach(g);
  }

  private attach(g: Game): Sim {
    const s = drive(g);
    const raw = s.step;
    s.step = (n = 1, move, held) => {
      for (let i = 0; i < n; i++) {
        raw(1, move, held);
        if (g.saveDirty && g.mode !== 'title' && !g.script.active && !g.p.dead) {
          g.saveDirty = false;
          this.disk = JSON.stringify(g.snapshot());
          this.writes++;
        }
      }
    };
    return s;
  }

  /** A fresh Game continued from a JSON save, exactly as the title screen's CONTINUE does. */
  static load(json: string): Run {
    const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
    expect(g.loadGame(json)).toBe(true);
    g.ui.open('none');
    const r = new Run(g);
    r.disk = json;
    r.s.step(2);
    expect(g.mode).toBe('play');
    return r;
  }

  /**
   * Quit and CONTINUE: a fresh Game loads what is on disk right now, and the
   * run goes on in it. The autosave must be up to date: apart from the
   * clock nothing the hero owns or has done may differ from the live game.
   */
  reload(): string {
    expect(this.disk, 'a save has been written').not.toBeNull();
    const json = this.disk!;
    const live = this.g.snapshot();
    const next = Run.load(json);
    const loaded = next.g.snapshot();
    expect({ ...loaded, playtime: 0 }).toEqual({ ...live, playtime: 0 });
    this.g = next.g;
    this.s = this.attach(next.g);
    return json;
  }

  // ------------------------------------------------------------ basics
  ent(id: string, map: GameMap = this.g.map): MapEntity {
    const e = map.entities.find((o) => o.id === id);
    if (!e) throw new Error(`no entity ${id} on ${map.id}`);
    return e;
  }
  actor(id: string): Actor {
    const a = this.g.actor(id);
    if (!a) throw new Error(`no actor ${id} on ${this.g.map.id}`);
    return a;
  }
  tile(): [number, number] {
    return tileOf(this.g);
  }
  keys(): number {
    return this.g.save.keys[this.g.dungeonId] ?? 0;
  }
  has(spell: string): boolean {
    return this.g.save.progress.spells.includes(spell);
  }
  /** Keep the hero unhurt (dungeon traversal and fights are not survival tests here). */
  safe(): void {
    this.g.p.inv = Math.max(this.g.p.inv, 5);
    this.g.save.hp = maxHp(this.g.save);
  }
  step(n = 1, move = { x: 0, y: 0 }): void {
    for (let i = 0; i < n; i++) {
      this.safe();
      this.s.step(1, move);
    }
  }
  /** Read any dialogue or cutscene through; returns what was said. */
  read(pick?: (prompt: string, options: string[]) => number): string[] {
    return readScene(this.s, pick);
  }
  /** Wait until the spell's cooldown is over, choose it on the wheel and press the spell button. */
  cast(spell: string, dir?: Dir): void {
    const g = this.g;
    expect(this.has(spell), `the hero does not know ${spell} yet`).toBe(true);
    expect(selectSpell(this.s, spell), `choose ${spell} on the wheel`).toBe(true);
    for (let i = 0; i < 600 && ((g.p.cd[spell] ?? 0) > 0 || g.slide || g.fade); i++) this.step(1);
    if (dir) face(this.s, dir);
    this.safe();
    this.s.press('spell');
  }

  // ------------------------------------------------------------ new game
  /**
   * A new game from the hero's bed: the whole opening is played with the stick
   * and the buttons (tests/opening_play.ts), and the hero ends in front of the
   * breach with the wand and the dog.
   */
  newGame(hero = 'Finn', dog = 'Biscuit'): void {
    const g = this.g;
    g.newGame(hero, dog);
    g.ui.open('none');
    expect(g.map.id).toBe('wb_home');
    expect(g.script.active).toBe(true);
    expect(g.flag('has_wand')).toBe(false);
    const { said, seen } = playOpening(this.s);
    const at = (id: string): [number, number] => [this.ent(id).x, this.ent(id).y];
    expect(said.length).toBeGreaterThan(35);
    // (Where they stand is checked in cinema_opening.test.ts.)
    expect(seen.stranger?.length).toBeGreaterThan(0);
    expect(seen.oswin?.length).toBeGreaterThan(0);
    for (const id of ['intro_fish', 'intro_portal', 'intro_oswin', 'intro_vaelkor', 'from_veil', 'opening_road']) expect(tileFree(g, ...at(id)), id).toBe(true);
    for (const id of ['stranger', 'oswin', 'old_man', 'first_foe']) expect(g.actor(id) && !g.actor(id)!.off ? id : '').toBe('');
    // The hero: at the lake, wand in hand, free to move, the dog beside them.
    expect(g.map.id).toBe('overworld');
    expect(g.flag('has_wand')).toBe(true);
    expect(g.save.spawn).toBe('intro_fish');
    expect(this.tile()).toEqual([at('to_veil')[0] - 2, at('to_veil')[1] - 2]);
    expect(g.p.hold).toBe(false);
    expect(g.p.hidden).toBe(false);
    expect(g.script.camTarget).toBeNull();
    expect(g.dog).not.toBeNull();
    expect(Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y)).toBeLessThan(40);
    expect(g.save.progress.spells).toEqual([]);
    expect(g.save.hp).toBe(6);
    expect(g.mode).toBe('play');
    this.log.push('intro');
  }

  // ------------------------------------------------------------ overworld (real walking)
  /**
   * Which closed tiles a route may count on opening, by how much magic it
   * takes: 0 none, 1 road obstacles whose spell the hero owns, 2 also
   * currents (Frost), 3 also hidden spans (Revelation).
   */
  private gateOpen(level: number): (x: number, y: number) => boolean {
    const g = this.g;
    const obstacles = new Map<number, Actor>();
    // (A gate on the border of a screen shows on both sides: its twin stands for it on the neighbouring screen.)
    for (const a of g.actors) {
      const o = a.twin ?? a;
      if (o.type === 'obstacle' && !a.remove && !a.off) for (let y = Math.floor(a.y / TILE); y < (a.y + a.h) / TILE; y++) for (let x = Math.floor(a.x / TILE); x < (a.x + a.w) / TILE; x++) obstacles.set(y * g.map.width + x, o);
    }
    const spans = new Set<number>();
    for (const e of g.map.entities) if (e.type === 'patch' && e.props.cond === 'is:revealed') for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) spans.add(y * g.map.width + x);
    return (x, y) => {
      if (level <= 0) return false;
      const i = y * g.map.width + x;
      const o = obstacles.get(i);
      if (o) return !o.remove && (o.props.weak === 'strike' ? g.flag('has_wand') : this.has(String(o.props.weak ?? 'flame')));
      if (level >= 2 && g.terrain(x, y) === TERRAIN.current && this.has('frost')) return true;
      return level >= 3 && spans.has(i) && this.has('revelation');
    };
  }

  /** Open the closed tile ahead with the right spell, really cast. */
  private openGate(x: number, y: number, dir: Dir): boolean {
    const g = this.g;
    const at = g.actors.find((a) => (a.twin ?? a).type === 'obstacle' && !a.remove && !a.off && a.x < (x + 1) * TILE && a.x + a.w > x * TILE && a.y < (y + 1) * TILE && a.y + a.h > y * TILE);
    if (at) {
      const o = at.twin ?? at;
      const spell = String(o.props.weak ?? 'flame');
      if (spell === 'strike') {
        face(this.s, dir);
        this.s.press('melee');
      } else this.cast(spell, dir);
      this.s.step(10);
      this.read();
      const gone = g.flags.has(`gone.${g.map.id}.${o.id}`);
      if (gone) this.log.push(`gate:${o.id}:${spell}`);
      return gone;
    }
    if (g.terrain(x, y) === TERRAIN.current) {
      this.cast('frost', dir);
      for (let i = 0; i < 60 && g.terrain(x, y) !== TERRAIN.ice; i++) this.s.step(1);
      if (g.terrain(x, y) === TERRAIN.ice) this.log.push(`frost:${x},${y}`);
      return g.terrain(x, y) === TERRAIN.ice;
    }
    if (g.terrain(x, y) === TERRAIN.pit) {
      this.cast('revelation', dir);
      this.s.step(2);
      if (tileFree(g, x, y)) this.log.push(`revelation:${x},${y}`);
      return tileFree(g, x, y);
    }
    return false;
  }

  /**
   * Walk to a tile of the current outdoor map, opening spell gates on the
   * way. Enemies are not fought: the hero is kept unhurt (see `safe`).
   */
  walk(goal: Tile, why = ''): void {
    if (this.stroll(goal)) return;
    // A span that comes down when a gate goes: open the gates the hero has the magic for, then try again.
    // One may lie behind another, so go round until none gives way any more.
    for (let more = true; more; ) {
      more = false;
      for (const gate of this.spanGates()) {
        if (!this.openFrom(gate)) continue;
        if (this.stroll(goal)) return;
        more = true;
      }
    }
    throw new Error(`cannot walk to ${goal.join(',')} on ${this.g.map.id} from ${this.tile().join(',')} ${why}`);
  }

  /** Standing obstacles that hold up a bridge or stairs (a patch waiting for them to be gone), if the hero owns their spell. */
  private spanGates(): Actor[] {
    const g = this.g;
    const held = g.map.entities.filter((e) => e.type === 'patch').map((e) => String(e.props.cond ?? '').split('|'));
    return g.actors.filter((a) => a.type === 'obstacle' && !a.remove && !a.off && held.some((c) => c.includes(`gone.${g.map.id}.${a.id}`)) && this.has(String(a.props.weak ?? 'flame')));
  }

  /** Walk up to an obstacle from whichever side can be reached and open it. */
  private openFrom(o: Actor): boolean {
    const x = Math.floor((o.x + o.w / 2) / TILE);
    const y = Math.floor((o.y + o.h / 2) / TILE);
    for (const [dir, tx, ty] of [['up', x, y + 1], ['left', x + 1, y], ['right', x - 1, y], ['down', x, y - 1]] as const) {
      if (tileFree(this.g, tx, ty) && this.stroll([tx, ty]) && this.openGate(x, y, dir)) return true;
    }
    return false;
  }

  /** One walk, casting at whatever stands on the route itself. */
  private stroll(goal: Tile): boolean {
    const g = this.g;
    for (let level = 0; level <= 3; level++) {
      const open = this.gateOpen(level);
      if (!findPath(g, goal, (x, y) => tileFree(g, x, y) || open(x, y))) continue;
      const t0 = g.time;
      const ok = walkTo(this.s, goal, { open, gate: (x, y, d) => this.openGate(x, y, d), tick: () => this.safe() });
      this.framesWalked += Math.round((g.time - t0) * 60);
      if (ok) return true;
    }
    return false;
  }

  /** The route the hero would walk right now (with the spells owned), or null. */
  route(goal: Tile): [number, number][] | null {
    const open = this.gateOpen(3);
    return findPath(this.g, goal, (x, y) => tileFree(this.g, x, y) || open(x, y));
  }
  canWalk(goal: Tile): boolean {
    return this.route(goal) !== null;
  }

  /** Step from the tile below a transition onto it, holding the stick, and report what happened. */
  private stepInto(id: string): { entered: boolean; said: string[] } {
    const g = this.g;
    const t = this.ent(id);
    const from = g.map.id;
    expect(this.tile()).toEqual([t.x, t.y + 1]);
    let said: string[] = [];
    for (let i = 0; i < 90 && g.map.id === from && !g.script.active; i++) this.s.step(1, DIR_VEC.up);
    if (g.script.active) said = this.read();
    for (let i = 0; i < 40 && g.fade; i++) this.s.step(1);
    return { entered: g.map.id !== from, said };
  }

  /** Walk to a dungeon's door and through its real entrance transition. */
  enterDungeon(id: string): void {
    const g = this.g;
    expect(g.map.id).toBe('overworld');
    const door = this.ent(`to_${id}`);
    expect(door.props.cond).toBe(`tier:${DUNGEONS.find((d) => d.id === id)!.tier},is:wand${id === 'd02' ? ',has_vest,dungeon:d01' : ''}`);
    this.walk([door.x, door.y + 1], `to the door of ${id}`);
    const r = this.stepInto(`to_${id}`);
    expect(r.entered, `${id} lets the hero in: ${r.said.join(' ')}`).toBe(true);
    expect(g.map.id).toBe(`${id}_f1`);
    expect(g.save.spawn).toBe('entrance');
    expect(g.dungeonId).toBe(id);
    expect(g.dog).toBeNull();
    this.log.push(`enter:${id}`);
  }

  /**
   * A sealed entrance refuses the hero: stand below it, walk into it, read
   * the seal's words, stay outside. With `teleport` the hero is put on the
   * spawn below the door first (and back afterwards); otherwise they must
   * already stand there.
   */
  refused(id: string, teleport: boolean): void {
    const g = this.g;
    const back = { x: g.p.x, y: g.p.y };
    const door = this.ent(`to_${id}`);
    if (teleport) {
      this.s.place(door.x, door.y + 1);
      this.s.step(2);
      for (let i = 0; i < 60 && g.slide; i++) this.s.step(1);
      this.s.place(door.x, door.y + 1);
    }
    const r = this.stepInto(`to_${id}`);
    expect(r.entered, `${id} must stay sealed`).toBe(false);
    expect(r.said.join(' ')).toContain(String(door.props.lockedText).toLowerCase().slice(0, 20));
    expect(g.map.id).toBe('overworld');
    if (teleport) {
      g.p.x = back.x;
      g.p.y = back.y;
      this.s.step(2);
    }
  }

  /** Every entrance of a tier that is not open yet refuses the hero (teleporting from door to door). */
  sealedDoorsRefuse(): void {
    const pr = this.g.save.progress;
    for (const d of DUNGEONS) if (!isTierUnlocked(DUNGEONS, pr, d.tier)) this.refused(d.id, true);
    if (!this.g.cond('is:finale')) this.refused('veil', true);
  }

  /**
   * The breakwater south of Stillwater, after the first dungeon: light the
   * beacon, get the cork vest, swim out and bring Rook home.
   */
  fetchVest(): void {
    const g = this.g;
    expect(g.canSwim).toBe(false);
    const fire = this.ent('beacon_stillwater');
    this.walk([fire.x, fire.y + 1], 'to the beacon');
    this.cast('flame', 'up');
    for (let i = 0; i < 120 && !g.script.active; i++) this.step(1);
    expect(this.read().join(' ')).toMatch(/can you swim.*put this on/s);
    expect(g.canSwim).toBe(true);
    expect(g.save.items.cork_vest).toBe(1);
    const boat = this.actor('rook_boat');
    this.walk([Math.floor(boat.x / TILE) + 1, Math.floor(boat.y / TILE) + 1], 'out to the boat');
    expect(g.p.swim).toBe(true);
    const [hx, hy] = String(boat.props.home).split(',').map(Number) as [number, number];
    this.walk([hx, hy], 'home with the boat');
    for (let i = 0; i < 600 && !g.flag('rook_home'); i++) this.step(1);
    this.step(40);
    this.read();
    expect(g.flag('rook_home')).toBe(true);
    this.log.push('vest');
  }

  /** Leave the dungeon through its real exit, read whatever plays outside. Returns the scene's lines. */
  leaveDungeon(): string[] {
    const g = this.g;
    const id = g.dungeonId;
    if (this.ringNext) {
      const said = this.ring(id);
      return this.outside(id, said);
    }
    expect(g.map.id).toBe(`${id}_f1`);
    const exit = g.transitions.find((t) => t.props.targetMap === 'overworld')!;
    // Walk to the door for real when the way is open from here (shortcuts, opened doors); else teleport.
    const open = this.gateOpen(2);
    let room = g.room;
    const walked =
      findPath(g, [exit.x, exit.y - 1], (x, y) => tileFree(g, x, y) || open(x, y)) !== null &&
      walkTo(this.s, [exit.x, exit.y - 1], {
        open,
        gate: (x, y, d) => this.openGate(x, y, d),
        tick: () => {
          this.safe();
          if (g.room !== room && !g.slide) {
            room = g.room;
            this.clear();
          }
        },
      });
    this.log.push(`out:${id}:${walked ? 'walked' : 'teleported'}`);
    if (!walked) this.s.place(exit.x, exit.y - 1);
    this.step(3);
    this.read();
    for (let i = 0; i < 90 && g.map.id !== 'overworld'; i++) this.s.step(1, DIR_VEC.down);
    return this.outside(id);
  }

  /** The way out by the ring in the floor of the boss room: once "stay here", then step off, on again, and out. */
  ringNext = false;
  private ring(id: string): string[] {
    const g = this.g;
    const e = this.ent('wayring');
    const mid = (): void => { g.p.x = (e.x + 1) * TILE - 5; g.p.y = (e.y + 1) * TILE - 4; };
    // (Off it: where the stone hung.)
    const stone = g.actors.find((a) => a.type === 'relic')!;
    const off = (): void => { g.p.x = stone.x + 3; g.p.y = stone.y + 8; };
    off();
    this.step(30);
    mid();
    this.step(2);
    expect(g.script.dialog?.options?.length, `the ring of ${id} asks`).toBe(2);
    this.read(() => 0);
    this.step(30);
    expect(g.dungeonId).toBe(id);
    expect(g.script.active).toBe(false);
    off();
    this.step(2);
    mid();
    this.step(2);
    // (Reading goes on until he can walk again: what is said outside belongs to it.)
    const said = this.read((q) => (q.includes('leave now?') ? 1 : 0)).filter((t) => !t.includes('leave now?'));
    for (let i = 0; i < 150 && g.map.id !== 'overworld'; i++) this.s.step(1);
    for (let i = 0; i < 90 && !g.script.active; i++) this.s.step(1); // (the light sets him down first)
    this.log.push(`out:${id}:ring`);
    return said;
  }
  private outside(id: string, heard: string[] = []): string[] {
    const g = this.g;
    expect(g.map.id).toBe('overworld');
    expect(g.save.spawn).toBe(`from_${id}`);
    this.s.step(2);
    const said = [...heard, ...this.read()];
    this.s.step(15);
    expect(g.dog).not.toBeNull();
    // On the doorstep, or where the scene that has just played leaves him: a few steps down the path, on open ground.
    const ends: Record<string, [number, number]> = { d01: [0, 3], d02: [1, 0], 'd03:3': [1, 3], 'd05:5': [1, 1], 'd05:6': [0, 2], d06: [0, 1], 'd07:7': [1, 3], 'd08:7': [1, 4] };
    const [dx, dy] = (said.length > 0 && (ends[`${id}:${g.relics}`] ?? ends[id])) || [0, 0];
    expect(this.tile(), `${id}, ${g.relics} stones`).toEqual([this.ent(`from_${id}`).x + dx, this.ent(`from_${id}`).y + dy]);
    expect(tileFree(g, ...this.tile())).toBe(true);
    this.log.push(`leave:${id}`);
    return said;
  }

  // ------------------------------------------------------------ dungeons (teleport between points of interest)
  /** Teleport onto a tile, let the room's camera settle, face a direction. The hero is kept unhurt. */
  go(t: Tile, dir: Dir = 'down', settle = 12): void {
    const g = this.g;
    const put = (): void => {
      this.s.place(t[0], t[1]);
      g.p.facing = dir;
      g.p.kx = g.p.ky = 0;
    };
    put();
    this.step(2);
    for (let i = 0; i < 80 && (g.slide || g.fade); i++) this.step(1);
    put();
    this.step(settle);
    this.read();
    put();
    this.step(1);
    put();
  }

  /** Teleport, face, press interact, read what it says. */
  use(t: Tile, dir: Dir): void {
    this.go(t, dir, 4);
    this.s.press('interact');
    this.read();
    this.step(2);
  }

  /** Use a rest point from a tile beside it: hurt first, healed after, and it becomes the respawn spot. */
  rest(t: Tile, dir: Dir): void {
    const g = this.g;
    this.go(t, dir, 4);
    g.save.hp = 1;
    this.s.press('interact');
    expect(g.save.hp).toBe(maxHp(g.save));
    expect(this.read().join(' ')).toMatch(/sit by the fire/);
    expect(g.restAt).toEqual({ map: g.map.id, x: g.p.x, y: g.p.y });
    this.step(2);
  }

  /** A free tile beside an entity and the direction that faces the entity from it. */
  private beside(e: { x: number; y: number }): [Tile, Dir] {
    const g = this.g;
    for (const dir of ['down', 'left', 'right', 'up'] as const) {
      const t: Tile = [e.x + DIR_VEC[dir].x, e.y + DIR_VEC[dir].y];
      if (tileFree(g, t[0], t[1]) && g.terrain(t[0], t[1]) !== TERRAIN.deep) return [t, OPPOSITE[dir]];
    }
    throw new Error(`no free tile beside ${e.x},${e.y} on ${g.map.id}`);
  }

  /** Open a chest with the interact button. */
  chest(id: string): void {
    const a = this.actor(id);
    expect(a.off, `chest ${id} is there`).toBe(false);
    expect(a.frame, `chest ${id} is still shut`).toBe(0);
    const [t, dir] = this.beside(this.ent(id));
    this.use(t, dir);
    expect(a.frame, `chest ${id} opened`).toBe(1);
    expect(this.g.flag(`got.${this.g.map.id}.${id}`)).toBe(true);
  }

  /** The miniboss is down: wait for the light to climb into the tablet, find a way to it on foot, touch it, watch, and have the spell. */
  tablet(spell: string): void {
    const g = this.g;
    this.read();
    expect(this.has(spell), `${spell} is still in the stone`).toBe(false);
    const a = this.actor('tablet');
    for (let i = 0; i < 60 * 12 && (a.state !== 'charged' || g.script.active); i++) this.step(1);
    expect(a.state).toBe('charged');
    expect(findPath(g, tabletSpot(g)), 'a way to the tablet').not.toBeNull();
    takeTablet(this.s, spell);
    expect(a.state).toBe('spent');
    expect(this.has(spell)).toBe(true);
  }

  /** Open a key door or the boss door with the interact button; a small key is spent on a key door. */
  unlock(id: string): void {
    const g = this.g;
    const a = this.actor(id);
    const lock = String(a.props.lock ?? 'key');
    const before = this.keys();
    expect(a.solid, `${id} starts locked`).toBe(true);
    if (lock === 'key') expect(before, `a key in hand for ${id}`).toBeGreaterThan(0);
    else expect(g.flag(`bosskey.${g.dungeonId}`), `gateway key in hand for ${id}`).toBe(true);
    const [t, dir] = this.beside(this.ent(id));
    this.use(t, dir);
    expect(a.solid, `${id} opened`).toBe(false);
    expect(this.keys()).toBe(lock === 'key' ? before - 1 : before);
    expect(g.flag(`open.${g.map.id}.${id}`)).toBe(true);
  }

  /** Remove the ordinary enemies of the room the hero stands in (combat with them is not part of this run). */
  clear(): void {
    const g = this.g;
    for (const a of g.actors) if (a.type === 'enemy' && !a.dead && !a.off && a.room === (g.room?.id ?? null)) g.damage(a, 999);
    g.shots = [];
    this.step(3);
  }

  /** Teleport, then cast for real (wheel, cooldown, button). */
  castAt(spell: string, t: Tile, dir: Dir, after = 3): void {
    this.go(t, dir, 4);
    this.cast(spell);
    this.step(after);
    this.read();
  }

  /** Lean on a block from a tile until a flag comes on. */
  pushUntil(from: Tile, dir: Dir, flag: string): void {
    this.go(from, dir, 4);
    for (let i = 0; i < 500 && !this.g.flag(flag); i++) this.step(1, DIR_VEC[dir]);
    // (The door waits for the light to run to it from the plate.)
    this.step(45);
    expect(this.g.flag(flag), flag).toBe(true);
  }

  /** Take a stair / lift: stand beside its transition tile and walk onto it. */
  stairs(id: string, toMap: string, toSpawn: string): void {
    const g = this.g;
    const e = this.ent(id);
    const [t, dir] = this.beside(e);
    this.go(t, dir, 4);
    for (let i = 0; i < 120 && g.map.id !== toMap; i++) {
      this.step(1, DIR_VEC[dir]);
      if (g.script.active) throw new Error(`${id}: ${this.read().join(' ')}`);
    }
    for (let i = 0; i < 40 && g.fade; i++) this.step(1);
    expect(g.map.id).toBe(toMap);
    expect(g.save.spawn).toBe(toSpawn);
    this.step(5);
  }

  /** The free tile of a room nearest to a wanted tile. */
  freeNear(want: Tile, room: string | null): Tile {
    const g = this.g;
    let best: Tile | null = null;
    let bestD = Infinity;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const t: Tile = [want[0] + dx, want[1] + dy];
        const d = Math.abs(dx) + Math.abs(dy);
        if (d >= bestD || !tileFree(g, t[0], t[1]) || g.terrain(t[0], t[1]) === TERRAIN.deep) continue;
        if (g.rooms.length > 0 && (g.roomAt(t[0] * TILE + 8, t[1] * TILE + 12)?.id ?? null) !== room) continue;
        best = t;
        bestD = d;
      }
    }
    if (!best) throw new Error(`no free tile near ${want.join(',')} on ${g.map.id}`);
    return best;
  }

  /** Swing the wand at a boss with the melee button from a free spot right beside it. Returns the damage done. */
  swing(b: Actor): number {
    const g = this.g;
    const hp = b.hp;
    for (let i = 0; i < 40 && (g.p.cd.melee ?? 0) > 0; i++) this.step(1);
    const sameRoom = (x: number, y: number): boolean => g.rooms.length === 0 || (g.roomAt(x, y)?.id ?? null) === b.room;
    const spot = this.spotBeside(b, 1) ?? this.spotBeside(b, 4) ?? this.spotBeside(b, 8);
    if (b.dead) return 0;
    if (!spot) {
      // No room to stand beside it (it sits in water or against a wall): a real wand bolt from the nearest bank in line.
      const stand = (x: number, y: number): boolean => sameRoom(x + 5, y + 4) && sameRoom(x, y) && sameRoom(x + 9, y + 7) && !g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') && [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].includes(g.terrainAtPx(x + 5, y + 4) as 0);
      for (let d = 12; d <= 64; d += 4) {
        const far: [number, number, Dir][] = [
          [b.x + b.w / 2 - 5, b.y + b.h + d, 'up'],
          [b.x - 10 - d, b.y + b.h / 2 - 1, 'right'],
          [b.x + b.w + d, b.y + b.h / 2 - 1, 'left'],
          [b.x + b.w / 2 - 5, b.y - 8 - d, 'down'],
        ];
        const at = far.find(([x, y]) => stand(x, y));
        if (!at) continue;
        if ((g.p.cd.ranged ?? 0) > 0) return 0;
        g.p.x = at[0];
        g.p.y = at[1];
        g.p.facing = at[2];
        g.p.kx = g.p.ky = 0;
        this.safe();
        this.s.press('ranged');
        for (let i = 0; i < 40 && b.hp === hp && g.shots.some((q) => q.team === 'player'); i++) this.step(1);
        if (b.hp < hp) {
          this.realShots++;
          return hp - b.hp;
        }
        return 0;
      }
      if ((g.p.cd.melee ?? 0) > 0) return 0;
      // Not even that: the same blow through the hit path.
      this.hookSwings++;
      this.hookLog[b.id] = (this.hookLog[b.id] ?? 0) + 1;
      g.p.cd.melee = 0.35;
      g.hitActor(b, { dmg: meleeDamage(g), kx: 0, ky: 0, spell: null, kind: 'melee' });
      this.step(1);
      return hp - b.hp;
    }
    g.p.x = spot[0];
    g.p.y = spot[1];
    g.p.facing = spot[2];
    g.p.kx = g.p.ky = 0;
    g.p.dodgeT = 0;
    this.safe();
    this.s.press('melee');
    this.realSwings++;
    return hp - b.hp;
  }

  /**
   * A boss fight through its real loop. Every frame: when `open(b)` says the
   * boss can be hurt, swing the wand at it; otherwise stand at `home` and
   * call `act` (which casts the spells that create the opening).
   * Returns how many separate openings were used.
   */
  fight(id: string, o: { home?: Tile; open: (b: Actor) => boolean; act?: (b: Actor, r: Run) => void; wake?: number; frames?: number; stay?: boolean; prod?: number }, again = false): number {
    const g = this.g;
    const b = this.actor(id);
    expect(b.type).toBe('boss');
    const home = o.home ?? this.freeNear([this.ent(id).x, this.ent(id).y + 2], b.room);
    this.go(home, 'up', o.wake ?? 60);
    expect(g.boss, `${id} wakes`).toBe(b);
    const full = b.hp;
    expect(full).toBe(b.maxHp);
    let openings = 0;
    let wasOpen = false;
    let shut = 0;
    let asked = again || this.hooks.midboss === undefined;
    for (let f = 0; f < (o.frames ?? 60 * 240) && !b.dead; f++) {
      this.safe();
      if (g.mode !== 'play') throw new Error(`fight ${id}: mode ${g.mode}`);
      // A guardian never leaves its own room (there it would stop being updated).
      if (g.rooms.length > 0 && g.roomAt(b.x + b.w / 2, b.y + b.h / 2)?.id !== b.room) this.strays[id] = (this.strays[id] ?? 0) + 1;
      if (!asked && b.hp <= full * 0.5) {
        asked = true;
        if (this.at('midboss', id)) return this.fight(id, o, true);
      }
      const isOpen = o.open(b);
      if (isOpen && !wasOpen) openings++;
      wasOpen = isOpen;
      if (isOpen) {
        if (b.inv <= 0 && this.swing(b) > 0) continue;
        this.step(1);
        continue;
      }
      // Shut: a swing now and then must do nothing at all.
      if (++shut % (o.prod ?? 97) === 0 && b.state !== 'sleep') {
        const hp = b.hp;
        this.swing(b);
        if (!o.open(b)) expect(b.hp, `${id} cannot be hurt while shut (${b.state})`).toBe(hp);
      }
      if (!o.stay) {
        g.p.x = home[0] * TILE + 3;
        g.p.y = home[1] * TILE + 8;
        g.p.kx = g.p.ky = 0;
      }
      if (o.act) o.act(b, this);
      else this.step(1);
    }
    expect(b.dead, `${id} falls (hp ${b.hp}/${full}, state ${b.state})`).toBe(true);
    this.read();
    this.step(5);
    this.read();
    expect(g.flag(String(b.props.flag))).toBe(true);
    this.log.push(`boss:${id}:${openings}`);
    return openings;
  }

  /** Step onto the relic that the fallen guardian left, read the scene, check the dungeon is complete. */
  relic(id = 'relic'): void {
    const map = this.g.map.id;
    this.at('relic');
    const g = this.g;
    expect(g.map.id).toBe(map);
    const d = g.dungeonId;
    const e = this.ent(id);
    const n = g.relics;
    expect(g.flag(`restored.${d}`)).toBe(false);
    expect(isDungeonComplete(g.save.progress, d)).toBe(false);
    this.s.place(e.x, e.y);
    this.step(5);
    this.read();
    if (n === 7) {
      // Before the last one they have to be told. He stands there, and nothing happens; then the bell is rung.
      expect(g.relics).toBe(n);
      expect(g.flag('seen.last_bell')).toBe(true);
      for (let i = 0; i < 2 && g.relics === n; i++) {
        this.s.place(e.x + (e.props.wall === 'e' ? -2 : e.props.wall === 'w' ? 2 : 0), e.y + (e.props.wall === 'n' ? 2 : 0));
        this.step(10);
        this.s.place(e.x, e.y);
        this.step(5);
        this.read();
      }
      expect(g.flag('bell.last')).toBe(true);
    }
    this.step(3);
    expect(isDungeonComplete(g.save.progress, d)).toBe(true);
    expect(g.flag(`restored.${d}`)).toBe(true);
    expect(g.relics).toBe(n + 1);
    expect(g.save.hp).toBe(maxHp(g.save));
    this.log.push(`relic:${d}`);
  }

  // ------------------------------------------------------------ the Shattered Veil (real walking)
  /** A free spot `gap` pixels from an actor's side, in its room, and the facing that looks at it. */
  spotBeside(b: Actor, gap = 1): [number, number, Dir] | null {
    const g = this.g;
    const inRoom = (x: number, y: number): boolean => g.rooms.length === 0 || (g.roomAt(x, y)?.id ?? null) === b.room;
    // (Nobody stands where the sealed stone hangs: it would throw him back.)
    const stone = g.actors.find((a) => a.type === 'relic');
    const ok = (x: number, y: number): boolean =>
      !(stone && Math.abs(stone.x + 3 - x) < 18 && Math.abs(stone.y + 4 - y) < 18) && inRoom(x + 5, y + 4) && inRoom(x, y) && inRoom(x + 9, y + 7) && !g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') && [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].includes(g.terrainAtPx(x + 5, y + 4) as 0);
    const spots: [number, number, Dir][] = [
      [b.x - 10 - gap, b.y + b.h / 2 - 4, 'right'],
      [b.x + b.w + gap, b.y + b.h / 2 - 4, 'left'],
      [b.x + b.w / 2 - 5, b.y + b.h + gap, 'up'],
      [b.x + b.w / 2 - 5, b.y - 8 - gap, 'down'],
    ];
    return spots.find(([x, y]) => ok(x, y)) ?? null;
  }

  /** Walk through the breach by the fishing spot (its cond is `is:finale`) into the Veil. */
  enterVeil(): string[] {
    const g = this.g;
    expect(g.cond('is:finale')).toBe(true);
    const breach = this.ent('to_veil');
    expect(breach.props.cond).toBe('is:finale');
    this.walk([breach.x, breach.y + 1], 'to the breach');
    const r = this.stepInto('to_veil');
    expect(r.entered, `the breach opens: ${r.said.join(' ')}`).toBe(true);
    expect(g.map.id).toBe('veil');
    expect(g.save.spawn).toBe('entrance');
    expect(g.dog).not.toBeNull();
    // Oswin's first look at the place starts as soon as the hero steps forward.
    for (let i = 0; i < 120 && !g.script.active && !g.flag('veil.arrived'); i++) this.s.step(1, DIR_VEC.up);
    const said = this.read();
    expect(g.flag('veil.arrived')).toBe(true);
    this.log.push('enter:veil');
    return said;
  }

  /** Cross the Veil on foot: north to the fallen bridge, Blink over the gap, on to the citadel stairs. */
  crossVeil(): void {
    const g = this.g;
    expect(g.map.id).toBe('veil');
    // (The Nexus can also be reached the long way round through the Fields of Ruin; the bridge is the short way.)
    expect(g.terrain(20, 16)).toBe(TERRAIN.pit);
    this.walk([20, 17], 'to the fallen bridge');
    const y = g.p.y;
    this.cast('blink', 'up');
    expect(g.p.y, 'Blink carries the hero over the gap').toBeLessThan(y - 2 * TILE);
    this.step(30);
    expect(g.save.hp).toBe(maxHp(g.save));
    expect(g.mode).toBe('play');
    this.walk([20, 3], 'to the citadel stairs');
    this.read();
    const from = g.map.id;
    for (let i = 0; i < 120 && g.map.id === from; i++) {
      this.s.step(1, DIR_VEC.up);
      if (g.script.active) this.read();
    }
    for (let i = 0; i < 40 && g.fade; i++) this.s.step(1);
    expect(g.map.id).toBe('veil_citadel');
    expect(g.save.spawn).toBe('entrance');
    this.log.push('enter:citadel');
  }

  /**
   * The citadel's five halls, on foot, each opened by its two spells:
   * Frost + Flame, Telekinesis + Gale, Lightning + Revelation, Blink + Echo,
   * then the last guard. Ends in the throne room with Vaelkor awake.
   * Can be walked again after a reload: what was opened for good stays
   * open, what belongs to the moment (the ice) is cast again.
   */
  citadelHalls(): void {
    const g = this.g;
    const solid = (id: string): boolean => this.actor(id).solid;
    const first = !g.flag('veil.throne_seen');
    expect(g.map.id).toBe('veil_citadel');
    // Hall of Thorn and Tide: the current holds the hero back, Frost bridges it; Flame burns the roots.
    const roots = g.actors.find((a) => a.type === 'obstacle' && a.props.weak === 'flame' && a.room === 'r1_4');
    expect(roots !== undefined).toBe(first);
    expect(findPath(g, [15, 35])).toBeNull();
    const n = this.log.length;
    this.walk([15, 35], 'through the first hall');
    expect(this.log.slice(n).some((l) => l.startsWith('frost:'))).toBe(true);
    if (roots) expect(this.log.slice(n)).toContain(`gate:${roots.id}:flame`);
    expect(g.room?.id).toBe('r1_3');
    // Hall of Weight and Wind: Telekinesis lands the heavy block on the far plate, Gale clears the mist and spins the wheel.
    expect(solid('r1_3_door_w')).toBe(first);
    if (!g.flag('veil.c2_plate')) {
      this.walk([11, 29]);
      this.cast('telekinesis', 'right');
      this.step(90);
      expect(g.flag('veil.c2_plate')).toBe(true);
      expect(solid('r1_3_door_w')).toBe(true);
    }
    if (!g.flag('veil.c2_wind')) {
      this.walk([16, 33]);
      this.cast('gale', 'right');
      this.step(10);
      expect(g.flag('veil.c2_wind')).toBe(true);
    }
    expect(solid('r1_3_door_w')).toBe(false);
    // Hall of Storm and Sight: Lightning wakes the engine across the gap, Revelation shows the switch.
    this.walk([6, 33]);
    expect(g.room?.id).toBe('r0_3');
    expect(solid('r0_3_door_n')).toBe(first);
    if (!g.flag('veil.c3_power')) {
      this.cast('lightning', 'left');
      this.step(5);
      expect(g.flag('veil.c3_power')).toBe(true);
      expect(solid('r0_3_door_n')).toBe(true);
    }
    if (!g.flag('veil.c3_seen')) {
      this.walk([3, 28]);
      face(this.s, 'left');
      this.s.press('melee');
      this.step(3);
      expect(g.flag('veil.c3_seen')).toBe(false); // nothing there to strike, as far as the eye can tell
      this.cast('revelation', 'left');
      this.step(30);
      this.s.press('melee');
      this.step(5);
      expect(g.flag('veil.c3_seen')).toBe(true);
    }
    expect(solid('r0_3_door_n')).toBe(false);
    // Hall of Two Sides: an echo at the near bell, Blink over the gap, and one strike rings both.
    const bells = !g.flag('veil.c4_bells');
    expect(bells).toBe(first);
    this.walk([6, 25]);
    expect(g.room?.id).toBe('r0_2');
    expect(this.canWalk([7, 22])).toBe(false);
    if (bells) {
      this.cast('echo', 'right');
      expect(g.echo).not.toBeNull();
    }
    this.walk([3, 25]);
    this.cast('blink', 'up');
    expect(g.p.y).toBeLessThan(23 * TILE);
    this.step(20);
    if (bells) {
      this.walk([2, 21]);
      expect(solid('r0_2_door_e')).toBe(true);
      face(this.s, 'up');
      this.s.press('melee');
      this.step(30);
      expect(g.flag('veil.c4_bells')).toBe(true);
    }
    expect(solid('r0_2_door_e')).toBe(false);
    // Hall of Echoes: the last guard bars the shutter (they are removed, not fought) and stays beaten.
    this.walk([12, 22]);
    expect(g.room?.id).toBe('r1_2');
    this.step(50);
    expect(solid('r1_2_door_n')).toBe(first);
    this.clear();
    this.step(5);
    expect(solid('r1_2_door_n')).toBe(false);
    for (const f of ['veil.c5_a', 'veil.c5_b', 'veil.c5_c']) expect(g.flag(f)).toBe(true);
    // The throne room: words before the fight, once.
    this.walk([15, 14]);
    const said = this.read();
    expect(g.room?.id).toBe('r1_0');
    expect(g.flag('veil.throne_seen')).toBe(true);
    if (!first) expect(said).toEqual([]);
    this.log.push('throne');
  }

  /**
   * Vaelkor, through his four phases. In each phase only that phase's two
   * spells break the ward (both are used, in turn, really cast); while it is
   * broken the wand bites. Returns the openings used per phase.
   */
  fightVaelkor(pairs: readonly (readonly [string, string])[], phaseOf: (b: Actor) => number, isOpen: (b: Actor, g: Game) => boolean, again = false): number[] {
    let g = this.g;
    const b = g.actors.find((a) => a.type === 'boss')!;
    if (!g.flag('seen.veil_throne_2')) {
      // He sits there until the hero walks up to him, and there are words once more.
      for (let i = 0; i < 300 && !g.script.active; i++) this.s.step(1, DIR_VEC.up);
      expect(g.flag('seen.veil_throne_2')).toBe(true);
      expect(this.read().length).toBeGreaterThan(5);
    }
    for (let i = 0; i < 300 && b.state === 'sleep'; i++) this.step(1);
    expect(g.boss).toBe(b);
    expect(b.hp).toBe(b.maxHp);
    const openings = [0, 0, 0, 0];
    const used = new Set<string>();
    let wasOpen = false;
    let turn = 0;
    let asked = again || this.hooks.midboss === undefined;
    for (let f = 0; f < 60 * 600 && !b.dead; f++) {
      this.safe();
      g = this.g;
      const ph = phaseOf(b);
      if (!asked && ph === 3) {
        asked = true;
        if (this.at('midboss', 'vaelkor')) return this.fightVaelkor(pairs, phaseOf, isOpen, true);
      }
      const open = isOpen(b, g) && b.state !== 'shift';
      if (open && !wasOpen) openings[ph - 1]!++;
      wasOpen = open;
      if (open) {
        if (b.inv <= 0) this.swing(b);
        else this.step(1);
        continue;
      }
      const busy = b.state === 'sleep' || b.state === 'shift' || b.state === 'warp_out' || b.state === 'warp_in' || g.time < Number(b.d.lock ?? 0);
      if (busy) {
        this.step(1);
        continue;
      }
      // The ward is up: plain wand blows do nothing ...
      const hp = b.hp;
      if (turn % 3 === 0) this.swing(b);
      expect(b.hp).toBe(hp);
      // ... and neither does a spell from another phase's pair.
      const spell = pairs[ph - 1]![turn % 2]!;
      turn++;
      const spot = this.spotBeside(b, spell === 'blink' ? 34 : 2);
      if (!spot) {
        this.step(1);
        continue;
      }
      if (spell === 'lightning') {
        // Overload a pylon rather than aim at one of three look-alikes.
        const pylon = this.actor('vk_pylon_a');
        g.p.x = pylon.x + 30;
        g.p.y = pylon.y + 4;
        g.p.facing = 'left';
      } else {
        g.p.x = spot[0];
        g.p.y = spot[1];
        g.p.facing = spot[2];
      }
      g.p.kx = g.p.ky = 0;
      this.cast(spell);
      used.add(spell);
      for (let i = 0; i < 20 && !isOpen(b, g) && !b.dead; i++) this.step(1);
    }
    expect(b.dead, `Vaelkor falls (hp ${b.hp}, phase ${phaseOf(b)}, ${b.state})`).toBe(true);
    expect([...used].sort()).toEqual(pairs.flat().sort());
    expect(g.flag('veil.vaelkor')).toBe(true);
    this.log.push(`boss:vaelkor:${openings.join('+')}`);
    return openings;
  }

  // ------------------------------------------------------------ the ending
  /**
   * The finale after Vaelkor falls: read it, make the choice with the stick
   * and the confirm button (first looking at the other option and backing
   * out with "Not yet" when `hesitate` is set), reach the credits.
   * Returns `before`: the save file on disk when the choice was first
   * offered (the game writes nothing during the finale, so this is from the
   * fight: quitting at the choice means facing Vaelkor again), and `midway`:
   * a snapshot of that very moment, which the game itself never writes.
   */
  finale(ending: 'release' | 'union', hesitate = false): { before: string; midway: string; said: string[] } {
    const g = this.g;
    expect(g.script.active, 'the finale is running').toBe(true);
    let before = '';
    let midway = '';
    let asked = 0;
    const want = ending === 'release' ? 0 : 1;
    const said = this.read((prompt, options) => {
      if (prompt.includes('what will you do')) {
        expect(options.length).toBe(2);
        if (before === '') {
          before = this.disk!;
          midway = JSON.stringify(g.snapshot());
          expect(g.flag('veil.stabilised')).toBe(true);
          expect(g.flag('ending_seen')).toBe(false);
          expect(g.map.id).toBe('overworld');
        }
        asked++;
        return hesitate && asked === 1 ? 1 - want : want;
      }
      expect(prompt).toContain("this can't be undone");
      return hesitate && asked === 1 ? 1 : 0; // "Not yet" the first time round
    });
    expect(asked).toBe(hesitate ? 2 : 1);
    expect(before).not.toBe('');
    const other = ending === 'release' ? 'union' : 'release';
    expect(g.flag('veil.vaelkor')).toBe(true);
    expect(g.flag('veil.stabilised')).toBe(true);
    expect(g.flag(`ending.${ending}`)).toBe(true);
    expect(g.flag(`ending.${other}`)).toBe(false);
    expect(g.flag('ending_seen')).toBe(true);
    expect(g.flag('dog_plain')).toBe(ending === 'release');
    expect(g.map.id).toBe('overworld');
    expect(g.save.spawn).toBe('from_veil');
    expect(g.script.active).toBe(false);
    // The credits roll, and end on the title screen.
    this.s.step(3);
    expect(g.ui.screen).toBe('credits');
    expect(g.mode).toBe('ending');
    for (let i = 0; i < 60 * 240 && g.ui.screen === 'credits'; i++) this.s.step(1, { x: 0, y: 0 }, ['interact']);
    expect(g.ui.screen).toBe('title');
    // The ending is on disk as soon as the choice is made.
    expect(JSON.parse(this.disk!).flags).toContain(`ending.${ending}`);
    this.log.push(`ending:${ending}`);
    return { before, midway, said };
  }

  /** Press interact on the dog: face him (he answers only when faced), but not through something else that would answer the button. */
  pokeDog(): void {
    const g = this.g;
    const dx = g.dog!.x + 6 - (g.p.x + 5);
    const dy = g.dog!.y + 4 - (g.p.y + 4);
    const h = dx < 0 ? 'left' : 'right';
    const v = dy < 0 ? 'up' : 'down';
    for (const dir of Math.abs(dx) >= Math.abs(dy) ? ([h, v] as const) : ([v, h] as const)) {
      face(this.s, dir);
      if (g.facingActor()) continue;
      this.s.press('interact');
      if (g.script.active) break;
    }
  }

  /** Talk to the dog with the interact button; returns what was said. */
  talkToDog(pick?: (prompt: string, options: string[]) => number): string[] {
    const g = this.g;
    expect(g.dog).not.toBeNull();
    this.s.step(30);
    for (let i = 0; i < 300 && Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y) > 20; i++) this.s.step(1); // (he comes over)
    expect(Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y)).toBeLessThan(22);
    this.pokeDog();
    expect(g.script.active).toBe(true);
    return this.read(pick);
  }

  // ------------------------------------------------------------ dying
  /** Everything the hero owns, as plain data (for "nothing is lost" checks). */
  belongings(): unknown {
    const s = this.g.snapshot();
    return { ...s, hp: 0, playtime: 0, map: '', spawn: '' };
  }

  /**
   * The hero falls: either a foe really kills them (`killer`: stand in it,
   * unprotected, until the hearts run out) or a lethal blow is dealt
   * through `hurt`. Then CONTINUE is chosen on the game-over screen.
   */
  dieAndContinue(killer?: Actor): 'killed' | 'forced' {
    const g = this.g;
    let how: 'killed' | 'forced' = 'forced';
    // Held on top of the foe while he falls, the hero would pick up whatever it dropped there; that is not what these checks are about.
    for (const a of g.actors) if (a.type === 'drop') a.remove = true;
    this.read();
    g.p.inv = 0;
    if (killer) {
      for (let i = 0; i < 60 * 90 && g.mode === 'play'; i++) {
        g.p.x = killer.x + killer.w / 2 - 5;
        g.p.y = killer.y + killer.h / 2 - 4;
        g.p.kx = g.p.ky = 0;
        this.s.step(1);
      }
      if (g.mode === 'gameover') how = 'killed';
    }
    if (g.mode === 'play') {
      g.p.inv = 0;
      g.p.grace = 0;
      g.hurt(99, g.p.x, g.p.y - 10);
    }
    expect(g.mode).toBe('gameover');
    expect(g.p.dead).toBe(true);
    this.s.step(2);
    expect(g.ui.screen).toBe('gameover');
    expect(g.ui.rows[0]?.label).toBe('CONTINUE');
    this.s.press('interact');
    this.s.step(2);
    expect(g.mode).toBe('play');
    expect(g.p.dead).toBe(false);
    expect(g.save.hp).toBe(maxHp(g.save));
    this.log.push(`death:${how}`);
    return how;
  }

  /** Touch a waystone for real (walk beside it, interact). */
  wakeWaystone(id: string): void {
    const g = this.g;
    const open = this.gateOpen(3);
    expect(interactWith(this.s, id, { open, gate: (x, y, d) => this.openGate(x, y, d), tick: () => this.safe() }), `reach waystone ${id}`).toBe(true);
    this.read();
    expect(g.flag(`ws.${id}`)).toBe(true);
  }

  /** Travel between two awake waystones through the real waystone menu. */
  waystoneTravel(from: string, to: string): void {
    const g = this.g;
    expect(g.flag(`ws.${from}`) && g.flag(`ws.${to}`)).toBe(true);
    expect(interactWith(this.s, from, { tick: () => this.safe() })).toBe(true);
    this.s.step(2);
    expect(g.ui.screen).toBe('waystone');
    const rows = g.ui.rows;
    const want = rows.findIndex((r) => r.label === String(this.ent(to).props.name));
    expect(want).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < want; i++) {
      this.s.step(1, { x: 0, y: 1 });
      this.s.step(1);
    }
    this.s.press('interact');
    for (let i = 0; i < 60 && (g.fade || g.mode !== 'play'); i++) this.s.step(1);
    expect(this.tile()).toEqual([this.ent(`at_${to}`).x, this.ent(`at_${to}`).y]);
    this.log.push(`waystone:${from}>${to}`);
  }
}

