// The game simulation: one object that owns the save, the loaded map, every
// actor and all rules. It never touches the browser; the platform layer
// feeds it input and draws it (src/platform/render.ts).

import { cameraFor } from '../core/camera';
import { PLAYER, SIM_DT, TILE, VIEW_H, VIEW_W } from '../core/config';
import type { InputTracker } from '../core/input';
import { cellIndex, entityContains, inBounds, TERRAIN, type GameMap, type MapEntity, type PropValue } from '../core/mapFormat';
import { acquireSpell, collectRelic, completedTiers, defeatBoss, hasSpell, isDungeonComplete, isFinaleUnlocked, isTierUnlocked, relicCount } from '../core/progression';
import { hasScreens, regionAt, SCREEN_H, SCREEN_W, screenId, townAt } from '../core/world';
import { BEHAVIORS, resetRaft } from './behaviors';
import { Beats, exitScene, isGateway, playPending, unfinished } from './beats';
import { alone, bellsInScene } from './bells';
import { BOSSES } from './bossapi';
import { settle, takeSteps } from './bossend';
import { Cinema } from './cinema/cinema';
import { leaveTitle, titleScene } from './cinema/title';
import { evalCond, type CondContext } from './cond';
import { DUNGEONS, dungeonName, ITEMS, KEEPSAKES, REGIONS, RINGS, SCRIPTS, SPELLS } from './data';
import { Cues } from './cues';
import { fell, grazed, pushEvent, shrugged, struck, stung, watch, type FxEvent, type FxName } from './fx/events';
import { Feel, FEEL } from './fx/feel';
import { keyName } from './tips';
import { dogAhead, dogInScene, newDog, placeDog, updateDog, type DogState } from './dog';
import { flyOn, standsInTheWay } from './critters';
import { foeFell, foeHurt, slips, untouched } from './foes/answers';
import { codeOf } from './foes/cast';
import { FACE, overlap } from './geometry';
import { GoalWatch, inVeil, nearPlace } from './goals';
import { markScuffs, newPlayer, resetStuckBlocks, updatePlayer, type PlayerState, swimmingAt } from './player';
import { breakCharge, stopSpin } from './spin';
import { FOG_H, FOG_PER, FOG_W, loadSave, maxHp, newSave, type SaveData } from './save';
import { newNudge, updateNudge, type Nudge } from './nudge';
import { newMorning, updateOldMan, type Morning } from './morning';
import { breachSize, openingActive, openingEnter, lostFirst, openingPossible, startOpening, updateOpening, type FightState } from './opening';
import { ScriptRunner } from './script';
import { usedControl, watchControls } from './tips';
import type { Actor, Fx, Hit, Room, ScriptStep, Shot } from './types';
import { UI } from './ui';
import { buildLines, buildWires, watchWires, type Wire } from './wires';
import { harm, shotMeets, type Body, type Meets, type Struck } from './harm';
import { angerAt, dropEcho, isKept, keepWay, updateEcho, type Echo } from './echo';
import { moveGuards } from './stoneguard';

export type Mode = 'title' | 'play' | 'menu' | 'gameover' | 'ending';
export type Mover = 'player' | 'dodge' | 'ground' | 'fly' | 'swim' | 'block';

export interface GameOptions {
  startMap: string;
  startSpawn: string;
  /** Playtest from the editor: nothing is written to the real save. */
  playtest?: boolean;
}

/**
 * How long boss fights last. A boss that has lost its share of health in one
 * opening braces ("GUARD") for a few seconds, so Strike growing with the
 * relics cannot end a fight in one or two openings.
 */
export const BOSS_TUNE = {
  /** A dungeon guardian loses at most 1/7 of its health per opening (5 to 7 openings). */
  mainOpenings: 7,
  /** Minibosses and cave bosses lose at most 1/4 (3 to 4 openings). */
  miniOpenings: 4,
  /** A braced boss stays so until its next move begins: at least guardMin seconds, at most guardMax. */
  guardMin: 1.2,
  guardMax: 3,
  /** Seconds without a hit after which the count starts again. */
  lull: 2,
};

/**
 * Boss bodies. The hero cannot stand inside a boss or walk through it: he is pushed out of its
 * core (the hitbox less `inset` pixels a side, so touching the boss still hurts as it always did)
 * at `speed` pixels a second, toward the nearest free side. A wall, a pit or a doorway in the way
 * stops the push rather than trapping him, and a dodge roll still passes through. When he has
 * nowhere to go (a corner), the boss is the one that backs off, unless it is `rooted`.
 */
export const BOSS_BODY = { inset: 5, speed: 120 };

/** Notice shown when the spell wheel is asked for before any spell is known. */
export const NO_SPELLS = "You don't know any spells yet.";
/** How many tiles away a drop may be moved to dry floor (a wand bolt flies about 5.5, further with the Farsight Ring). */
export const DROP_REACH = 10;
/** Seconds the camera takes from one room to the next. */
const ROOM_SLIDE = 0.35;

/** What he may use without looking at it, if he touches it and nothing else. */
const BESIDE: ReadonlySet<string> = new Set(['chest', 'switch', 'sign']);

export class Game {
  save: SaveData;
  flags = new Set<string>();
  /** Map-scoped flags (names start with "t."); cleared on every map load. */
  temp = new Set<string>();
  flagVer = 0;

  map!: GameMap;
  actors: Actor[] = [];
  shots: Shot[] = [];
  fx: Fx[] = [];
  rooms: Room[] = [];
  room: Room | null = null;
  roomT = 0;
  /** The overworld: `rooms` are its screens (see src/core/world.ts), all of the map is covered by them. */
  screens = false;
  transitions: MapEntity[] = [];
  triggers: MapEntity[] = [];
  p: PlayerState = newPlayer();
  dog: DogState | null = null;
  boss: Actor | null = null;
  /** Last rest point used on the current map (respawn spot after death). */
  restAt: { map: string; x: number; y: number } | null = null;

  /** The echo he has left standing, if any (src/game/echo.ts). */
  echo: Echo | null = null;
  /** Where and when the last echo broke, for him to look round at. */
  echoBroke: { x: number; y: number; at: number } | null = null;
  /** What his own strike met, and what his echo's strike met as well: such a pair counts once. */
  private struck = new Set<Actor>();
  shared: Actor | null = null;
  revealT = 0;
  /** Temporary ice: cell index -> expiry time. */
  ice = new Map<number, number>();
  /** When each cell of temporary ice froze. */
  iceFrom = new Map<number, number>();
  /** Terrain overrides from active "patch" entities, and the entity each comes from. */
  patch = new Map<number, { terrain: number; tile: string; by: Actor }>();
  /** Wires along the floor, from each coil to what it powers. */
  wires: Wire[] = [];
  /** Drive chains along the floor, from each machine to the door it holds shut. */
  chains: Wire[] = [];
  /** Lines cut into the floor, from each plate, bell, crystal, torch and wind wheel to what it works. */
  lines: Wire[] = [];
  /** Where the light blocks of this map have worn the floor (see markScuffs in player.ts). */
  scuffs: { x: number; y: number; dx: number; dy: number; whole: boolean }[] = [];
  /** What the hero sees of the things his deeds have changed. */
  cues = new Cues();
  /** Cells whose footing can vanish (ice, patches): falling there is free. */
  soft = new Set<number>();
  private patchVer = -1;

  time = 0;
  mode: Mode = 'title';
  input!: InputTracker;
  ui = new UI();
  script = new ScriptRunner();
  /** Scenes of pictures, and the direction of the field in cutscenes (src/game/cinema). */
  cinema = new Cinema();
  cam = { x: 0, y: 0 };
  /**
   * The camera on its way to the next room or a new place; `time` = seconds it takes (default ROOM_SLIDE).
   * On the overworld (dx, dy) also carries the hero a step inside the next screen.
   */
  slide: { fx: number; fy: number; t: number; time?: number; dx?: number; dy?: number } | null = null;
  fade: { t: number; out: boolean; then: (() => void) | null } | null = null;
  shake = 0;
  /** Hit-stop, slow time and the knock of the camera, in fixed frames (src/game/fx/feel.ts). */
  feel = new Feel();
  /** What happened, for the special effects: null while nobody listens (src/game/fx/events.ts). */
  events: FxEvent[] | null = null;
  /** The blow being dealt right now, for the events. */
  blow: Hit | null = null;
  flashT = 0;
  banner = '';
  bannerT = 0;
  /** The last thing grant() announced, so its message can be shown as an item card (presentation only). */
  lastGrant: { spec: string; text: string } | null = null;
  transitionArmed = false;

  /** Output for the platform layer; drained every frame. */
  sfx: string[] = [];
  music = '';
  saveDirty = false;
  /** Debug switches (Pause -> Debug). Never saved. */
  cheats = { invincible: false, oneHit: false, noclip: false, noCooldown: false };
  /** Ask the platform to save immediately, even during a cutscene. */
  saveNow = false;
  /** The opening's first fight (src/game/opening.ts), and what the village makes of a hero who dawdles (morning.ts). */
  first: FightState | null = null;
  morning: Morning = newMorning();
  /** How long nothing has moved in the story (nudge.ts). */
  nudge: Nudge = newNudge();
  /** Marks of a scene that is played somewhere else than where the map has them: entity id -> tile. */
  marks = new Map<string, { x: number; y: number }>();
  /** Places on the world map where Continue and a defeat bring the hero back to: waystones and dungeon doors. */
  private havens: { x: number; y: number; reach: number; spawn: MapEntity }[] = [];
  /** How the breach by the fishing spot stands (see breachSize). */
  breach = { to: 'rest', at: -99 };
  /** The main goal, watched for changes, and how long the hero has walked (for the first control prompt). */
  goals = new GoalWatch();
  /** Scenes that wait for a quiet screen, and doorsteps (src/game/beats.ts). */
  beats = new Beats();
  walked = 0;
  /** The control prompt that is up and for how long, and until when the patient ones rest (see tips.ts). */
  tipUp = { id: '', t: 0 };
  tipRest: Record<string, number> = {};
  private uid = 0;
  private fogCell = -1;

  constructor(
    public maps: Map<string, GameMap>,
    public opts: GameOptions,
  ) {
    this.save = newSave('Finn', 'Biscuit', opts.startMap, opts.startSpawn);
  }

  /** Tell the special effects that something happened. They never answer. */
  emit(name: FxName, x: number, y: number, more?: Partial<FxEvent>): void {
    if (this.events) pushEvent(this, name, x, y, more);
  }

  // ------------------------------------------------------------ save data
  newGame(hero: string, dog: string): void {
    this.save = newSave(hero, dog, this.opts.startMap, this.opts.startSpawn);
    this.flags = new Set();
    this.mode = 'play';
    this.temp.clear();
    this.cheats = { invincible: false, oneHit: false, noclip: false, noCooldown: false };
    this.breach = { to: 'rest', at: -99 };
    this.goals.reset();
    this.beats.reset();
    this.nudge = newNudge();
    this.walked = 0;
    if (!this.opts.playtest) {
      // A new game shows the control prompts; the editor's playtest never does.
      this.flags.add('tips');
      if (openingPossible(this.maps)) return startOpening(this);
      this.flags.add('has_wand');
    }
    this.enterMap(this.save.map, this.save.spawn);
  }

  loadGame(data: unknown): boolean {
    const s = loadSave(data);
    if (!s) return false;
    this.save = s;
    this.flags = new Set(s.flags);
    this.breach = { to: 'rest', at: -99 };
    this.goals.reset();
    this.beats.reset();
    this.morning = newMorning();
    this.nudge = newNudge();
    this.mode = 'play';
    this.enterMap(this.maps.has(s.map) ? s.map : this.opts.startMap, s.spawn);
    this.wakeInPeace();
    // Closed between Vaelkor's surrender and the credits: the story picks up at the scene it had come to.
    const open = this.opts.playtest ? '' : unfinished(this);
    if (open !== '') this.run(open);
    return true;
  }

  /** Snapshot for storage (flags are kept in a Set while playing). */
  snapshot(): SaveData {
    this.save.flags = [...this.flags].sort();
    return JSON.parse(JSON.stringify(this.save)) as SaveData;
  }

  requestSave(): void {
    this.saveDirty = true;
  }

  // ---------------------------------------------------------------- flags
  flag(name: string): boolean {
    return name.startsWith('t.') ? this.temp.has(name) : this.flags.has(name);
  }

  setFlag(name: string, on = true): void {
    if (name === '') return;
    const set = name.startsWith('t.') ? this.temp : this.flags;
    if (set.has(name) === on) return;
    if (on) set.add(name);
    else set.delete(name);
    this.flagVer++;
    if (set === this.flags) this.requestSave();
  }

  private condCtx: CondContext = {
    flag: (n) => this.flag(n),
    value: (n) => {
      switch (n) {
        case 'relics': return relicCount(DUNGEONS, this.save.progress);
        case 'tiers': return completedTiers(DUNGEONS, this.save.progress);
        case 'crowns': return this.save.crowns;
        case 'fragments': return this.save.fragments;
        case 'hearts': return maxHp(this.save) / 2;
        default: return this.save.items[n] ?? 0;
      }
    },
    has: (kind, id) => {
      const pr = this.save.progress;
      switch (kind) {
        case 'spell': return hasSpell(pr, id);
        case 'dungeon': return isDungeonComplete(pr, id);
        case 'boss': return pr.dungeons[id]?.bossDefeated === true;
        case 'ring': return this.save.rings.includes(id);
        case 'item': return (this.save.items[id] ?? 0) > 0;
        case 'tier': return isTierUnlocked(DUNGEONS, pr, Number(id));
        case 'is': return id === 'revealed' ? this.revealT > 0 : id === 'finale' ? isFinaleUnlocked(DUNGEONS, pr) : id === 'wand' ? this.flags.has('has_wand') : false;
        // Where he is: near a place of the world map (goals.ts), or in the other world.
        case 'near': return nearPlace(this, id);
        case 'in': return id === 'veil' && inVeil(this);
        default: return false;
      }
    },
    quest: (id) => this.save.quests[id] ?? '',
  };

  cond(expr: unknown): boolean {
    return evalCond(expr, this.condCtx);
  }

  /** Total value of an effect: the rings that are worn and the treasures that are carried. */
  ring(effect: string): number {
    let v = 0;
    for (const id of this.save.equipped) if (RINGS[id]?.effect === effect) v += RINGS[id]!.value;
    for (const id in this.save.items) if (ITEMS[id]?.effect === effect && this.save.items[id]! > 0) v += ITEMS[id]!.value ?? 0;
    return v;
  }

  get dungeonId(): string {
    return String(this.map.properties.dungeon ?? '');
  }
  /** Deep water carries the hero only once he wears the cork vest. */
  get canSwim(): boolean {
    return this.flags.has('has_vest');
  }
  get relics(): number {
    return relicCount(DUNGEONS, this.save.progress);
  }

  // ---------------------------------------------------------------- items
  /**
   * Give the player something. With a flag the grant is idempotent: the same
   * chest or reward can never pay out twice, whatever happens around saves.
   * Returns the announcement text, or null when it was already granted.
   */
  grant(spec: string, flag = '', giver = ''): string | null {
    if (flag !== '' && this.flags.has(flag)) return null;
    const [kind, id = '', n = ''] = spec.split(':');
    const s = this.save;
    const d = this.dungeonId;
    let text = '';
    switch (kind) {
      case 'key':
        s.keys[d] = (s.keys[d] ?? 0) + 1;
        text = 'You found a small key! It opens one locked door in here.';
        break;
      case 'bosskey':
        this.flags.add(`bosskey.${d}`);
        text = 'You found the gateway key! It opens the big door.';
        break;
      case 'map':
        this.flags.add(`dmap.${d}`);
        text = `You found a map of the ${dungeonName(d)}!`;
        break;
      case 'compass':
        this.flags.add(`compass.${d}`);
        text = 'You found a compass! Chests now show on your map.';
        break;
      case 'crowns':
        s.crowns += Number(id) || 0;
        text = `You found ${id} ${id === '1' ? 'crown' : 'crowns'}.`;
        break;
      case 'fragment':
        s.fragments += 1;
        if (s.fragments % 4 === 0) {
          s.hp = maxHp(s);
          text = 'You found a heart fragment! That makes four. You have a new heart.';
        } else text = `You found a heart fragment! ${4 - (s.fragments % 4)} more and you'll have a new heart.`;
        break;
      case 'ring':
        if (!s.rings.includes(id)) s.rings.push(id);
        text = `You found the ${RINGS[id]?.name ?? id}! ${RINGS[id]?.desc ?? ''}${s.rings.length <= 2 ? ' You can wear it from the Items menu.' : ''}`;
        break;
      case 'spell': {
        const had = hasSpell(s.progress, id);
        s.progress = acquireSpell(s.progress, id);
        // A spell just learned is the one in hand.
        if (!had || !s.spell) s.spell = id;
        // (The card shows its picture and its name. What it does, the wand shows: see lesson.ts.)
        text = this.ui.touch ? 'Tap SPELL to cast it.' : `Press ${keyName('cast', this.ui.device)} to cast it.`;
        break;
      }
      case 'item':
        s.items[id] = (s.items[id] ?? 0) + (Number(n) || 1);
        if (id === 'cork_vest') {
          s.items[id] = 1;
          this.flags.add('has_vest');
        }
        text = `You got ${ITEMS[id]?.heal ? 'a ' : ITEMS[id] && ITEMS[id].price === undefined && !ITEMS[id].name.startsWith('Oswin') ? 'the ' : ''}${ITEMS[id]?.name ?? id}. ${ITEMS[id]?.desc ?? ''}`;
        break;
      case 'keepsake':
        if (!s.keepsakes.includes(id)) s.keepsakes.push(id);
        // The card carries its name; the words only say how it looks.
        text = KEEPSAKES[id]?.text ?? '';
        break;
      case 'heal':
        s.hp = Math.min(maxHp(s), s.hp + (Number(id) || 2));
        break;
      default:
        text = '';
    }
    if (flag !== '') this.flags.add(flag);
    this.flagVer++;
    this.emit('grant', this.p.x + 5, this.p.y, { kind: spec, who: 'hero' });
    this.sfx.push(kind === 'crowns' || kind === 'heal' ? 'coin' : 'item');
    this.requestSave();
    if (giver !== '') text = text.replace(/^You (found|got) /, `${giver} gave you `);
    if (text !== '') this.lastGrant = { spec, text };
    return text;
  }

  /** The wheel or Cast was pressed with no spell learned: say so instead of ignoring the button. */
  noSpells(): void {
    if (!this.script.toasts.includes(NO_SPELLS)) this.script.toasts.push(NO_SPELLS);
    this.sfx.push('deny');
  }

  /**
   * Where a drop from something that died at (x, y) should lie: on the spot,
   * or on the nearest plain floor of the same room when the spot is water, a
   * pit or lava. The search reaches further than any shot the hero can fire.
   */
  dropSpot(x: number, y: number): { x: number; y: number } {
    const tx = Math.floor((x + 4) / TILE);
    const ty = Math.floor((y + 4) / TILE);
    const room = this.roomAt(x + 4, y + 4);
    const here = (cx: number, cy: number): boolean => room === null || this.roomAt((cx + 0.5) * TILE, (cy + 0.5) * TILE) === room;
    const ok = (cx: number, cy: number): boolean => inBounds(this.map, cx, cy) && [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].some((k) => k === this.terrain(cx, cy));
    if (ok(tx, ty)) return { x, y };
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let dy = -DROP_REACH; dy <= DROP_REACH; dy++) {
      for (let dx = -DROP_REACH; dx <= DROP_REACH; dx++) {
        if (!ok(tx + dx, ty + dy) || !here(tx + dx, ty + dy)) continue;
        const px = (tx + dx) * TILE + TILE / 2 - 4;
        const py = (ty + dy) * TILE + TILE / 2 - 4;
        const d = Math.hypot(px - x, py - y);
        if (d < bestD) {
          bestD = d;
          best = { x: px, y: py };
        }
      }
    }
    return best ?? { x, y };
  }

  // ----------------------------------------------------------------- maps
  /** Fade out, change map, fade in. */
  travel(mapId: string, spawnId: string): void {
    if (this.fade) return;
    this.sfx.push('door');
    this.fade = { t: 0, out: true, then: () => this.enterMap(mapId, spawnId) };
  }

  enterMap(mapId: string, spawnId: string): void {
    const map = this.maps.get(mapId);
    if (!map) {
      this.say('', `The map "${mapId}" is missing. Go back to the title screen.`);
      return;
    }
    const wasDungeon = this.map ? this.dungeonId : '';
    if (this.restAt && this.restAt.map !== mapId) this.restAt = null;
    this.map = map;
    this.temp.clear();
    this.marks.clear();
    this.ice.clear();
    this.iceFrom.clear();
    this.soft.clear();
    this.patch.clear();
    this.patchVer = -1;
    this.shots = [];
    this.fx = [];
    this.echo = null;
    this.echoBroke = null;
    this.revealT = 0;
    this.boss = null;
    this.flagVer++;
    settle(this);
    this.rooms = [];
    this.transitions = [];
    this.triggers = [];
    for (const a of this.actors) if (a.def?.moves && !a.dead) codeOf(a).left?.(a, this);
    this.actors = [];
    this.screens = hasScreens(map);
    if (this.screens) {
      for (let y = 0; y < map.height / SCREEN_H; y++) {
        for (let x = 0; x < map.width / SCREEN_W; x++) this.rooms.push({ id: screenId(x, y), name: '', x: x * SCREEN_W * TILE, y: y * SCREEN_H * TILE, w: SCREEN_W * TILE, h: SCREEN_H * TILE, dark: false });
      }
    }
    for (const e of map.entities) {
      if (e.type === 'room') this.rooms.push({ id: e.id, name: String(e.props.name ?? ''), x: e.x * TILE, y: e.y * TILE, w: e.w * TILE, h: e.h * TILE, dark: e.props.dark === true });
      else if (e.type === 'transition') this.transitions.push(e);
      else if (e.type === 'trigger') this.triggers.push(e);
      else if (e.type === 'patch') {
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) this.soft.add(cellIndex(map, x, y));
        this.actors.push(this.makeActor(e));
      } else if (BEHAVIORS[e.type]) this.actors.push(this.makeActor(e));
    }
    for (const a of this.actors) a.back = this.backOf(a);
    for (const a of this.actors) BEHAVIORS[a.type]?.init?.(a, this);
    this.doorbacks();
    this.havens = this.findHavens();
    // Place the player.
    const spawns = map.entities.filter((e) => e.type === 'spawn');
    const sp = spawns.find((e) => e.id === spawnId) ?? spawns.find((e) => e.id === 'start') ?? spawns[0];
    const p = this.p;
    const keepHp = this.save.hp;
    this.p = newPlayer();
    this.p.cd = p.cd;
    if (sp) {
      this.p.x = sp.x * TILE + (TILE - PLAYER.hitboxW) / 2;
      this.p.y = sp.y * TILE + TILE - PLAYER.hitboxH;
      const f = sp.props.facing;
      this.p.facing = f === 'up' || f === 'left' || f === 'right' ? f : 'down';
    }
    this.p.safeX = this.p.x;
    this.p.safeY = this.p.y;
    // A moment of safety at the door, so nothing waiting inside lands a hit before the player can act.
    this.p.grace = 1.5;
    this.save.hp = keepHp;
    this.save.map = map.id;
    this.save.spawn = sp?.id ?? '';
    this.dog = this.dungeonId === '' && map.properties.noDog !== true ? newDog() : null;
    if (this.dog) placeDog(this, this.dog);
    this.refreshPresence();
    // Put down in deep water he swims from the first frame.
    this.p.swim = swimmingAt(this);
    this.room = this.roomAt(this.p.x + 5, this.p.y + 4);
    this.roomT = 0;
    this.slide = null;
    if (this.room && !this.screens) this.setFlag(`vis.${map.id}.${this.room.id}`);
    this.transitionArmed = !this.transitionUnder();
    this.snapCamera();
    this.music = this.placeMusic();
    if (map.name && map.properties.quiet !== true) {
      this.banner = map.name;
      this.bannerT = 2.5;
    }
    this.fogCell = -1;
    this.requestSave();
    this.wires = buildWires(this);
    this.chains = buildWires(this, 'mechanism');
    this.lines = buildLines(this);
    markScuffs(this);
    this.cues.reset(this);
    this.beats.entered();
    if (openingActive(this)) {
      openingEnter(this);
      // Out of the house: where were they going?
      if (this.map.properties.world === true) this.goals.reset();
    }
    // Story beats that wait for the player to step back outside.
    if (wasDungeon !== '' && this.dungeonId === '') {
      const scene = exitScene(this, wasDungeon);
      if (scene !== '') this.run(scene);
    }
  }

  /** The tune of the place the hero stands in: his town or region on the overworld, else the map's own. */
  placeMusic(): string {
    if (this.screens) {
      const tx = Math.floor((this.p.x + 5) / TILE);
      const ty = Math.floor((this.p.y + 4) / TILE);
      if (townAt(this.map, tx, ty) !== '') return 'town';
      const song = REGIONS[regionAt(this.map, tx, ty)]?.music;
      if (song) return song;
    }
    return String(this.map.properties.music ?? (this.dungeonId ? 'dungeon' : 'field'));
  }

  /**
   * A doorway between two rooms is two cells deep, one in the wall of each room, and the door stands
   * in one of them. From the other room it would be out of the picture, and the hero would run into
   * nothing. So its other side stands in the second cell: same picture, same answers, same state.
   * It is the same between two screens of the overworld, where brush or roots may close a whole road.
   */
  private doorbacks(): void {
    for (const a of [...this.actors]) {
      if (!a.back || a.remove) continue;
      const b = this.newActor('doorback', `${a.id}~back`, a.back.x, a.back.y, a.w, a.h);
      b.twin = a;
      b.solid = a.solid;
      this.actors.push(b);
    }
  }

  /** Where the other side of a door or obstacle in a doorway stands, if it has one. */
  private backOf(a: Actor): { x: number; y: number } | undefined {
    const world = this.screens;
    if ((a.type !== 'door' && a.type !== 'obstacle') || !a.ent || (!world && (a.ent.w !== 1 || a.ent.h !== 1))) return undefined;
    const r = this.rooms.find((o) => o.id === a.room);
    if (!r) return undefined;
    const { x, y, w, h } = a.ent;
    const sides = [
      [x * TILE === r.x, -w, 0], [(x + w) * TILE === r.x + r.w, w, 0],
      [y * TILE === r.y, 0, -h], [(y + h) * TILE === r.y + r.h, 0, h],
    ] as const;
    const at = sides.filter(([touches]) => touches);
    if (!world && at.length !== 1) return undefined;
    const backs = at.flatMap(([, dx, dy]) => {
      const bx = x + dx;
      const by = y + dy;
      const there = this.roomAt((bx + 0.5) * TILE, (by + 0.5) * TILE);
      if (!there || there === r) return [];
      for (let cy = by; cy < by + h; cy++) {
        for (let cx = bx; cx < bx + w; cx++) {
          if (!inBounds(this.map, cx, cy) || this.map.collision[cellIndex(this.map, cx, cy)] !== TERRAIN.floor) return [];
          if (this.map.entities.some((e) => e.type !== 'room' && e.type !== 'trigger' && entityContains(e, cx, cy))) return [];
        }
      }
      return [{ x: bx * TILE, y: by * TILE }];
    });
    return backs.length === 1 ? backs[0] : undefined;
  }

  private findHavens(): { x: number; y: number; reach: number; spawn: MapEntity }[] {
    if (this.map.properties.world !== true) return [];
    const spawns = new Map(this.map.entities.filter((e) => e.type === 'spawn').map((e) => [e.id, e]));
    return this.map.entities.flatMap((e) => {
      const spawn = spawns.get(e.type === 'waystone' ? `at_${e.id}` : /^to_d\d\d$/.test(e.id) ? `from_${e.id.slice(3)}` : '');
      return spawn ? [{ x: e.x, y: e.y, reach: e.type === 'waystone' ? 9 : 4, spawn }] : [];
    });
  }

  /** Out in the world he comes back to the last waystone or dungeon door he was near, not to where the story began. */
  private updateHaven(): void {
    if (this.havens.length === 0 || openingActive(this)) return;
    const x = this.p.x / TILE;
    const y = this.p.y / TILE;
    let best: MapEntity | null = null;
    let bestD = Infinity;
    for (const h of this.havens) {
      const d = Math.max(Math.abs(h.x - x), Math.abs(h.y - y));
      if (d > h.reach || d >= bestD) continue;
      // Where the world is made of screens he must be on the same one: past its border there may be a gate he has not opened.
      if (this.screens && this.roomAt(h.x * TILE, h.y * TILE)?.id !== this.roomAt(this.p.x, this.p.y)?.id) continue;
      best = h.spawn;
      bestD = d;
    }
    if (!best || best.id === this.save.spawn) return;
    this.save.spawn = best.id;
    // (He has seen the place he will wake up at.)
    this.explore(best.x * TILE + TILE / 2, best.y * TILE + TILE / 2);
    this.requestSave();
  }

  makeActor(e: MapEntity): Actor {
    return this.newActor(e.type, e.id, e.x * TILE, e.y * TILE, e.w * TILE, e.h * TILE, e.props, e);
  }

  newActor(type: string, id: string, x: number, y: number, w: number, h: number, props: Record<string, PropValue> = {}, ent: MapEntity | null = null): Actor {
    return {
      id: id || `${type}#${this.uid++}`, type, x, y, w, h, solid: false, props, ent, hp: 1, maxHp: 1, team: 'neutral', dead: false, off: false, remove: false,
      facing: 'down', state: 'idle', t: 0, inv: 0, frozen: 0, stun: 0, burn: 0, kx: 0, ky: 0, sprite: '', frame: 0, layer: 'main', flash: 0,
      room: this.roomAt(x + w / 2, y + h / 2)?.id ?? null, homeX: x, homeY: y, def: null, d: {},
    };
  }

  /** Add an actor at runtime (cutscenes, bosses summoning minions ...). */
  spawn(type: string, x: number, y: number, props: Record<string, PropValue> = {}, id = ''): Actor {
    const a = this.newActor(type, id, x, y, TILE, TILE, props);
    this.actors.push(a);
    BEHAVIORS[type]?.init?.(a, this);
    return a;
  }

  actor(id: string): Actor | undefined {
    return this.actors.find((a) => a.id === id);
  }

  roomAt(x: number, y: number): Room | null {
    if (this.screens) {
      const c = Math.floor(x / (SCREEN_W * TILE));
      const cols = this.map.width / SCREEN_W;
      return c < 0 || c >= cols || y < 0 ? null : (this.rooms[Math.floor(y / (SCREEN_H * TILE)) * cols + c] ?? null);
    }
    return this.rooms.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) ?? null;
  }

  /** Living enemies in a room (used by shutter doors). */
  hostiles(roomId: string | null): number {
    let n = 0;
    for (const a of this.actors) if (a.team === 'enemy' && !a.dead && !a.off && a.room === roomId) n++;
    return n;
  }

  /** Re-evaluate which actors and terrain patches are present right now. */
  update0(): void {
    this.refreshPresence();
  }

  private refreshPresence(): void {
    const revealed = this.revealT > 0;
    // Nothing hostile is about on the first morning.
    const calm = openingActive(this);
    for (const a of this.actors) {
      const pr = a.props;
      // (A creature that a crystal or a lamp has called up does not go back when that goes out again.)
      const called = a.type === 'enemy' && /^t\.\w+$/.test(String(pr.cond ?? ''));
      if (called && this.cond(pr.cond)) a.d.called = true;
      let off = !this.cond(pr.cond) && a.d.called !== true && a.type !== 'door' && a.type !== 'patch' && a.type !== 'transition';
      if (pr.hidden === true) off ||= !revealed;
      if (typeof pr.dimensional === 'string' && pr.dimensional !== '') off ||= this.flags.has(`restored.${pr.dimensional}`);
      if (calm && a.type === 'enemy' && a.ent) off = true;
      // Only Revelation is missing: the renderer lets it be glimpsed. (Not what has been emptied or struck already.)
      // (Someone who was only waiting has come out: the fight goes on.)
      if (a.type === 'enemy' && a.off && !off && a.ent && a.room !== '' && a.room === this.room?.id && String(pr.cond ?? '') !== '' && !a.dead && !revealed) this.sfx.push('emerge');
      a.d.veiled = off && pr.hidden === true && !revealed && this.cond(pr.cond) && a.frame !== 1 && !(typeof pr.flag === 'string' && this.flag(pr.flag)) && !a.dead;
      a.off = off;
      // (Sheep that have gone home are in nobody's way.)
      if (a.type === 'critter') a.solid = !off && standsInTheWay(a);
    }
    for (const a of this.actors) if (a.twin) a.off = a.twin.off;
    this.patch.clear();
    const lay = (a: Actor, e: MapEntity): void => {
      for (let y = e.y; y < e.y + e.h; y++) {
        for (let x = e.x; x < e.x + e.w; x++) this.patch.set(cellIndex(this.map, x, y), { terrain: Number(pr0(a, 'terrain', 0)), tile: String(a.props.tile ?? ''), by: a });
      }
    };
    const stay: Actor[] = [];
    for (const a of this.actors) {
      if (a.type !== 'patch' || !a.ent) continue;
      let on = this.cond(a.props.cond);
      if (on && a.props.stays === true) keepWay(this, a);
      // (A way he has gone while an echo stood; it lies over whatever else would be there.)
      const kept = isKept(this, a);
      on ||= kept;
      a.d.on = on;
      if (kept) stay.push(a);
      else if (on) lay(a, a.ent);
    }
    for (const a of stay) lay(a, a.ent!);
    this.patchVer = this.flagVer;
  }

  // -------------------------------------------------------------- terrain
  terrain(tx: number, ty: number): number {
    if (!inBounds(this.map, tx, ty)) return TERRAIN.solid;
    const i = cellIndex(this.map, tx, ty);
    if (this.ice.has(i)) return TERRAIN.ice;
    const p = this.patch.get(i);
    return p ? p.terrain : this.map.collision[i]!;
  }

  terrainAtPx(x: number, y: number): number {
    return this.terrain(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** True when the base map (ignoring ice and patches) is plain safe ground. */
  isSafeGround(x: number, y: number): boolean {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (!inBounds(this.map, tx, ty)) return false;
    const i = cellIndex(this.map, tx, ty);
    const k = this.map.collision[i];
    return (k === TERRAIN.floor || k === TERRAIN.shallow) && !this.soft.has(i);
  }

  private terrainBlocks(kind: number, mover: Mover): boolean {
    // On the first morning he stops at the edge of the water: he is there to fish, not to swim.
    if (kind === TERRAIN.deep && (mover === 'player' || mover === 'dodge') && openingActive(this)) return true;
    switch (mover) {
      case 'player': return kind === TERRAIN.solid || kind === TERRAIN.current;
      case 'dodge': return kind === TERRAIN.solid || kind === TERRAIN.current || kind === TERRAIN.pit || kind === TERRAIN.lava || (kind === TERRAIN.deep && !this.canSwim);
      case 'fly': return kind === TERRAIN.solid;
      case 'swim': return kind !== TERRAIN.deep && kind !== TERRAIN.shallow;
      case 'block': return kind !== TERRAIN.floor && kind !== TERRAIN.ice;
      default: return kind !== TERRAIN.floor && kind !== TERRAIN.shallow && kind !== TERRAIN.ice;
    }
  }

  /** Would this rectangle be blocked for the given kind of mover? */
  blocked(x: number, y: number, w: number, h: number, mover: Mover, self: Actor | null = null): boolean {
    // Debug: the hero walks through everything except the edge of the map.
    if (this.cheats.noclip && (mover === 'player' || mover === 'dodge')) return x < 0 || y < 0 || x + w > this.map.width * TILE || y + h > this.map.height * TILE;
    const x0 = Math.floor(x / TILE);
    const y0 = Math.floor(y / TILE);
    const x1 = Math.floor((x + w - 0.001) / TILE);
    const y1 = Math.floor((y + h - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.terrainBlocks(this.terrain(tx, ty), mover)) return true;
    for (const a of this.actors) {
      if (a.solid && !a.off && !a.dead && a !== self && overlap(x, y, w, h, a.x, a.y, a.w, a.h)) return true;
    }
    return false;
  }

  /** Would going from (x0, y0) to (x, y) take a box deeper into anything it may not enter? (A wall counts for more than water or a drop.) */
  private deeper(o: { x: number; y: number; w: number; h: number }, x: number, y: number, mover: Mover, self: Actor | null): boolean {
    const { w, h } = o;
    const part = (px: number, py: number, ax: number, ay: number, aw: number, ah: number): number => Math.max(0, Math.min(px + w, ax + aw) - Math.max(px, ax)) * Math.max(0, Math.min(py + h, ay + ah) - Math.max(py, ay));
    const ground = (px: number, py: number): number => {
      let n = 0;
      for (let ty = Math.floor(py / TILE); ty <= Math.floor((py + h) / TILE); ty++) {
        for (let tx = Math.floor(px / TILE); tx <= Math.floor((px + w) / TILE); tx++) {
          const kind = this.terrain(tx, ty);
          if (this.terrainBlocks(kind, mover)) n += part(px, py, tx * TILE, ty * TILE, TILE, TILE) * (kind === TERRAIN.solid ? 4 : 1);
        }
      }
      return n;
    };
    if (ground(x, y) > ground(o.x, o.y) + 1e-6) return true;
    // Each body by itself: whoever stands in somebody must not get out of him through a hedge.
    return this.actors.some((a) => a.solid && !a.off && !a.dead && a !== self && part(x, y, a.x, a.y, a.w, a.h) > part(o.x, o.y, a.x, a.y, a.w, a.h) + 1e-6);
  }

  /** Move a box with sliding collision. Returns which axes were blocked. */
  move(o: { x: number; y: number; w: number; h: number }, dx: number, dy: number, mover: Mover, self: Actor | null = null): { hitX: boolean; hitY: boolean } {
    let hitX = false;
    let hitY = false;
    const stuck = this.blocked(o.x, o.y, o.w, o.h, mover, self);
    // A box that starts inside something forbidden (it hangs over water or a drop, or somebody walked into it)
    // may leave it, but never goes deeper.
    const passes = (x: number, y: number): boolean => !this.blocked(x, y, o.w, o.h, mover, self) || (stuck && !this.deeper(o, x, y, mover, self));
    for (let rem = dx; rem !== 0 && !hitX; ) {
      const step = Math.max(-2, Math.min(2, rem));
      rem -= step;
      if (passes(o.x + step, o.y)) o.x += step;
      else {
        const s = Math.sign(step);
        const edge = s > 0 ? Math.ceil(o.x + o.w) - o.w : Math.floor(o.x);
        if (edge !== o.x && Math.abs(edge - o.x) < Math.abs(step) && !this.blocked(edge, o.y, o.w, o.h, mover, self)) o.x = edge;
        hitX = true;
      }
    }
    for (let rem = dy; rem !== 0 && !hitY; ) {
      const step = Math.max(-2, Math.min(2, rem));
      rem -= step;
      if (passes(o.x, o.y + step)) o.y += step;
      else {
        const s = Math.sign(step);
        const edge = s > 0 ? Math.ceil(o.y + o.h) - o.h : Math.floor(o.y);
        if (edge !== o.y && Math.abs(edge - o.y) < Math.abs(step) && !this.blocked(o.x, edge, o.w, o.h, mover, self)) o.y = edge;
        hitY = true;
      }
    }
    return { hitX, hitY };
  }

  /** Freeze water cells (deep or current) into temporary ice. */
  freeze(tx: number, ty: number, seconds: number): boolean {
    if (!inBounds(this.map, tx, ty)) return false;
    const i = cellIndex(this.map, tx, ty);
    const k = this.patch.get(i)?.terrain ?? this.map.collision[i];
    if (k !== TERRAIN.deep && k !== TERRAIN.current && k !== TERRAIN.poison) return false;
    if (!this.ice.has(i)) this.iceFrom.set(i, this.time);
    this.ice.set(i, this.time + seconds);
    this.soft.add(i);
    return true;
  }

  // --------------------------------------------------------------- combat
  /** Apply a player attack to everything inside a rectangle. */
  strike(x: number, y: number, w: number, h: number, hit: Hit): number {
    let n = 0;
    if (hit.by === 'hero') this.struck.clear();
    for (const a of this.actors) {
      if (a.off || a.dead || a.remove || !overlap(x, y, w, h, a.x, a.y, a.w, a.h) || untouched(a, this)) continue;
      if (hit.by === 'echo' && this.struck.has(a)) {
        this.shared = a;
        n++;
        if (BOSSES[String(a.props.boss ?? '')]?.bothBlows !== true) continue;
      }
      const hp = a.hp;
      if (this.hitActor(a, hit)) n++;
      // (A blow his echo deals to the back of a shield still counts when his own rang off the front.)
      if (hit.by === 'hero' && !(a.def?.faceShield && a.hp === hp)) this.struck.add(a);
    }
    return n;
  }

  hitActor(a: Actor, hit: Hit): boolean {
    // (Creatures stand as many blows in the fortress as in the first forest: his spells grow with his sword, by a quarter for each relic.)
    if (hit.spell && hit.dmg > 0 && a.def?.moves) hit = { ...hit, dmg: (hit.dmg * (1 + this.relics * 0.25)) / (1 + this.relics * 0.1) };
    const b = BEHAVIORS[a.type];
    const hp = a.hp;
    this.blow = hit;
    if (hit.spell) b?.spell?.(a, this, hit.spell);
    if (b?.hit?.(a, this, hit) === true) {
      if (a.hp === hp) shrugged(this, a, hit);
      return true;
    }
    if (a.team !== 'enemy' || a.inv > 0) return false;
    this.damage(a, hit.dmg, hit.kx, hit.ky);
    return true;
  }

  /** Raw damage to an enemy actor (after its own hit hook agreed). */
  damage(a: Actor, dmg: number, kx = 0, ky = 0): void {
    if (dmg <= 0 || a.dead) return;
    if (this.cheats.oneHit) dmg = 9999;
    else if (a.type === 'boss' && this.bossGuarded(a)) return;
    const dealt = dmg * (a.frozen > 0 ? 1.5 : 1);
    a.hp -= dealt;
    // (His echo's blows anger nobody.)
    if (this.blow?.by !== 'echo') angerAt(a, this);
    if (a.type === 'boss' && a.hp > 0) this.bossBurst(a, dealt);
    a.inv = 0.25;
    a.flash = 0.15;
    if (!a.def?.kbResist && a.type !== 'boss') {
      a.kx = kx;
      a.ky = ky;
    }
    this.sfx.push('hit');
    this.pop(a.x + a.w / 2, a.y, '~spark', '#ffffff');
    struck(this, a, dealt, kx, ky);
    if (a.def?.moves) foeHurt(a, this, kx, ky);
    if (a.hp <= 0) this.kill(a);
  }

  /** Damage each boss has taken in the opening under way, and its guard once that reaches the cap. */
  private bursts = new WeakMap<Actor, { dmg: number; last: number; from: number; state: string; t: number }>();

  /** The most one opening can take off a boss: a seventh of a guardian's health, a quarter of a lesser boss's. */
  bossCap(a: Actor): number {
    return a.maxHp / (String(a.props.dungeon ?? '') !== '' ? BOSS_TUNE.mainOpenings : BOSS_TUNE.miniOpenings);
  }

  /**
   * True while a boss is braced after a full opening's worth of damage. The
   * guard ends when the boss moves on to its next move (but lasts at least
   * guardMin seconds), or after guardMax seconds at the latest.
   */
  bossBraced(a: Actor): boolean {
    const b = this.bursts.get(a);
    if (!b || b.from < 0) return false;
    const t = this.time - b.from;
    // Has it left the state it was braced in (or begun that state again)?
    if (a.state !== b.state || a.t < b.t) b.state = '\u0000';
    b.t = a.t;
    if (t < BOSS_TUNE.guardMin || (t < BOSS_TUNE.guardMax && a.state === b.state)) return true;
    b.from = -1;
    return false;
  }

  /** A blow on a braced boss glances off. */
  private bossGuarded(a: Actor): boolean {
    if (BOSSES[String(a.props.boss ?? '')]?.ownCap === true || !this.bossBraced(a)) return false;
    this.sfx.push('clang');
    this.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
    return true;
  }

  private bossBurst(a: Actor, dealt: number): void {
    if (BOSSES[String(a.props.boss ?? '')]?.ownCap === true) return;
    let b = this.bursts.get(a);
    if (!b || this.time - b.last > BOSS_TUNE.lull) this.bursts.set(a, (b = { dmg: 0, last: 0, from: -1, state: '', t: 0 }));
    b.dmg += dealt;
    b.last = this.time;
    if (b.dmg < this.bossCap(a) - 0.001) return;
    // It has taken all one opening allows: it braces until this opening is over.
    b.dmg = 0;
    b.from = this.time;
    b.state = a.state;
    b.t = a.t;
    this.pop(a.x + a.w / 2, a.y - 8, 'text', '#9fd3e6', 'GUARD');
  }

  kill(a: Actor): void {
    if (a.dead) return;
    // (Some get up again. Not after a blow of ten more than they had left.)
    if (a.def?.moves && a.hp > -10 && codeOf(a).dies?.(a, this) === true) return;
    if (a.def?.moves && a.hp <= -10) codeOf(a).left?.(a, this);
    a.dead = true;
    a.solid = false;
    this.sfx.push('die');
    for (let i = 0; i < 6; i++) this.pop(a.x + a.w / 2, a.y + a.h / 2, '~puff', '#e8e4d8');
    fell(this, a);
    if (a.def?.moves) foeFell(a, this);
    if (a.type === 'boss') {
      // Written to storage at once, even though a cutscene follows.
      this.saveNow = true;
      this.bossDefeated(a);
      return;
    }
    if (typeof a.props.flag === 'string' && a.props.flag !== '') {
      this.setFlag(a.props.flag);
      // (Whoever was waiting for this one to fall is there at once, or a shutter would think the fight was over.)
      this.refreshPresence();
    }
    if (a.def?.crowns === 0) return;
    // Drops: crowns and the occasional heart.
    const r = this.rand();
    const { x: cx, y: cy } = this.dropSpot(a.x + a.w / 2 - 4, a.y + a.h / 2 - 4);
    if (r < 0.25 && this.save.hp < maxHp(this.save)) this.spawn('drop', cx, cy, { item: 'heal:2' });
    else if (r < 0.75) this.spawn('drop', cx, cy, { item: `crowns:${(a.def?.crowns ?? 1) * (this.ring('fortune') > 0 ? 2 : 1)}` });
  }

  private bossDefeated(a: Actor): void {
    const d = String(a.props.dungeon ?? '');
    this.setFlag(String(a.props.flag ?? ''));
    this.boss = null;
    // (A goal that has not been shown yet is out of date now.)
    this.goals.note = this.goals.title = '';
    this.shake = 0.8;
    this.music = this.placeMusic();
    for (const o of this.actors) if (o !== a && o.room === a.room) {
      if (o.team === 'enemy') o.dead = true;
      // (What was about to strike never does: no warning blinks on after the end. A limb of the guardian goes with it.)
      if (o.d.tele === true) o.d.tele = false;
      if (o.ent === null) o.d.fell = this.time;
    }
    this.shots = [];
    if (d !== '') {
      // The guardian is cut off from the gateway: the seal of the stone breaks. The gateway itself shuts when the
      // hero has the stone in his wand (bossend.ts, shutGateway).
      this.save.progress = defeatBoss(this.save.progress, d);
      this.flagVer++;
      this.requestSave();
      // (Slow time first. The camera leans over to a guardian that fell near the edge.)
      // (Hero and guardian fell in the same moment: he wakes at the door, and the seal is broken when he comes back.)
      if (this.p.dead) return;
      const far = Math.abs(a.x + a.w / 2 - this.cam.x - VIEW_W / 2) > 44 || Math.abs(a.y + a.h / 2 - this.cam.y - VIEW_H / 2) > 36;
      this.run([...(far ? [['pan', `@${a.id}`, 0, 0.7] as ScriptStep] : []), ['wait', FEEL.bossDown.hush], ...(SCRIPTS[`boss_down_${d}`] ?? [['bossend', 'unseal']])]);
    } else if (typeof a.props.drop === 'string' && a.props.drop !== '') {
      const text = this.grant(a.props.drop, `got.${this.map.id}.${a.id}`);
      // (Coins jump out and fly to the purse: they need no card.)
      if (text && !a.props.drop.startsWith('crowns')) this.announce(a.props.drop, text, FEEL.bossDown.find);
    }
  }

  /** Say what has been found. A new spell shows what it does as well. */
  announce(spec: string, text: string, hush: number = spec.startsWith('spell:') ? FEEL.spellFound : 0): void {
    const words: ScriptStep[] = spec.startsWith('spell:') ? [['say', '', text], ['lesson', spec.slice(6)]] : [['say', '', text]];
    this.run(hush > 0 ? [['wait', hush], ...words] : words);
  }

  /** Player picks up a dungeon's relic. Safe to call repeatedly. */
  takeRelic(d: string): void {
    const before = relicCount(DUNGEONS, this.save.progress);
    this.save.progress = collectRelic(this.save.progress, d);
    if (relicCount(DUNGEONS, this.save.progress) === before) return;
    this.save.hp = maxHp(this.save);
    this.flagVer++;
    this.requestSave();
    // One move: the wand takes the stone in, shuts the gateway, and the way out lights up.
    this.run(takeSteps(this, d, SCRIPTS[`relic_${d}`]));
  }

  /** Something hurts whoever stands in it: the hero and his echo (see harm.ts). True when it met the hero. */
  harm(dmg: number, from: { x: number; y: number } | ((b: Body) => { x: number; y: number }), meets: Meets, once?: Struck): boolean {
    return harm(this, dmg, from, meets, once);
  }

  /** Damage the hero himself (half-hearts), with knockback away from a point. What hurts by where one stands calls `harm`. */
  hurt(dmg: number, fromX: number, fromY: number): void {
    // (A blow without force, one that only pushes, is no wound: no pause after it, no cry.)
    if (dmg <= 0) return;
    const p = this.p;
    grazed(this, fromX, fromY);
    if (p.inv > 0 || p.grace > 0 || p.dead || p.fallT > 0 || this.script.active || this.mode !== 'play' || this.fade || this.cheats.invincible) return;
    // Nothing can hurt him before he has the wand.
    if (openingActive(this) && !this.flags.has('has_wand')) return;
    if (dmg >= 2 && this.ring('protection') > 0) dmg -= 1;
    this.save.hp = Math.max(0, this.save.hp - dmg);
    p.inv = 1 + this.ring('vigor');
    if (this.ring('stability') === 0) {
      const dx = p.x + 5 - fromX;
      const dy = p.y + 4 - fromY;
      const len = Math.hypot(dx, dy) || 1;
      p.kx = (dx / len) * 110;
      p.ky = (dy / len) * 110;
    }
    breakCharge(this);
    stung(this, dmg, fromX, fromY);
    this.sfx.push('hurt');
    if (this.save.hp <= 0) this.die();
  }

  private die(): void {
    this.p.dead = true;
    dropEcho(this, 'left');
    lostFirst(this);
    this.sfx.push('death');
    this.music = '';
    // Nothing is lost on death: the save keeps every item and flag.
    this.save.hp = maxHp(this.save);
    this.requestSave();
    this.mode = 'gameover';
    this.ui.open('gameover');
  }

  /** Out in the world he wakes up where nothing is waiting for him: what prowls this screen is back the next time he comes by. */
  private wakeInPeace(): void {
    if (!this.screens) return;
    for (const a of this.actors) if (a.type === 'enemy' && a.room === this.room?.id) a.dead = true;
  }

  /** Continue after death: back to the last rest point used on this map, or the last door, with full health. */
  respawn(): void {
    this.save.hp = maxHp(this.save);
    this.mode = 'play';
    const rest = this.restAt;
    this.enterMap(this.save.map, this.save.spawn);
    this.wakeInPeace();
    if (rest && rest.map === this.map.id) {
      this.restAt = rest;
      this.p.x = this.p.safeX = rest.x;
      this.p.y = this.p.safeY = rest.y;
      this.room = this.roomAt(rest.x + 5, rest.y + 4);
      if (this.dog) placeDog(this, this.dog);
      this.transitionArmed = true;
      this.snapCamera();
    }
  }

  /** Back on the spot where he stood before the page was loaded again (src/game/resume.ts): no door, no name of the place, nothing waiting. */
  putAt(x: number, y: number, facing: PlayerState['facing']): void {
    const p = this.p;
    p.x = p.safeX = x;
    p.y = p.safeY = y;
    p.facing = facing;
    this.room = this.roomAt(x + 5, y + 4);
    if (this.dog) placeDog(this, this.dog);
    this.transitionArmed = !this.transitionUnder();
    this.bannerT = 0;
    this.banner = '';
    this.snapCamera();
    this.music = this.placeMusic();
    this.wakeInPeace();
  }

  shoot(s: Partial<Shot> & { x: number; y: number; vx: number; vy: number }): Shot {
    const shot: Shot = { r: 3, dmg: 1, team: 'enemy', kind: 'orb', life: 2, spell: null, reflect: false, dead: false, ...s };
    this.shots.push(shot);
    this.emit('shoot', shot.x, shot.y, { kind: shot.kind, dx: Math.sign(shot.vx), dy: Math.sign(shot.vy), who: shot.team === 'player' ? 'hero' : 'foe', power: shot.dmg });
    return shot;
  }

  pop(x: number, y: number, kind: string, color: string, text?: string): void {
    const a = this.rand() * Math.PI * 2;
    const sp = kind === 'text' ? 0 : 10 + this.rand() * 30;
    const fx: Fx = { kind, x, y, t: 0, life: kind === 'text' ? 0.9 : 0.35 + this.rand() * 0.2, vx: Math.cos(a) * sp, vy: kind === 'text' ? -18 : Math.sin(a) * sp, color };
    if (text !== undefined) fx.text = text;
    this.fx.push(fx);
  }

  /** A small animation, played once, centred on (x, y): the answer of a thing to a blow. */
  play(sprite: string, x: number, y: number, life = 0.33): void {
    this.fx.push({ kind: 'sprite', x, y, t: 0, life, vx: 0, vy: 0, color: '', sprite });
  }

  private seed = 12345;
  /** Deterministic RNG (so tests and replays behave the same). */
  rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
    return (this.seed >>> 0) / 4294967296;
  }

  // -------------------------------------------------------------- scripts
  run(script: string | ScriptStep[]): void {
    const steps = typeof script === 'string' ? SCRIPTS[script] : script;
    if (!steps) {
      console.error(`Missing script: ${String(script)}`);
      return;
    }
    this.script.start(this, steps);
  }

  say(speaker: string, text: string): void {
    this.run([['say', speaker, text]]);
  }

  // ---------------------------------------------------------------- update
  update(dt: number, input: InputTracker): void {
    // Only a blow dealt inside a frame of play stops time: not a script, a debug switch or a test reaching in from outside.
    this.feel.live = true;
    this.frame(dt, input);
    this.feel.live = false;
  }

  private frame(dt: number, input: InputTracker): void {
    this.input = input;
    if (this.mode === 'play' || this.mode === 'gameover') this.feel.tick++;
    if (this.fade) {
      this.fade.t += dt / 0.2;
      if (this.fade.t >= 1) {
        if (this.fade.out) {
          const then = this.fade.then;
          this.fade = { t: 0, out: false, then: null };
          then?.();
        } else this.fade = null;
      }
      return;
    }
    // (A scene before the title menu.)
    if (this.mode !== 'title') leaveTitle(this);
    else if (titleScene(this, dt)) return;
    if (this.cinema.front && !this.cinema.stepFront(this, dt)) return;
    // A screen opened during play (pause, shop, credits...) takes over on the next frame.
    if (this.mode !== 'play' || this.ui.hasPending) {
      stopSpin(this.p);
      this.ui.update(this, dt);
      return;
    }
    const flow = this.cinema.step(this, dt);
    if (flow === null) return;
    // Hit-stop holds the world still; slow time stretches it. Fixed counts, so every machine plays the same game.
    dt = this.feel.step(this, flow);
    if (dt === 0) {
      // (What the blow set off, a chest or a bridge, is there at once.)
      if (this.patchVer !== this.flagVer) this.refreshPresence();
      // The room's own clock (shutters fall 0.6 s after the hero walks in) does not wait.
      if (this.room) this.roomT += SIM_DT;
      return;
    }
    this.save.playtime += dt;
    this.time += dt;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.shake = Math.max(0, this.shake - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    if (this.script.active) {
      stopSpin(this.p);
      this.script.update(this, dt);
      if (this.dog) dogInScene(this, this.dog, dt);
      if (openingActive(this)) updateOldMan(this, dt, true);
      flyOn(this, dt);
      bellsInScene(this);
      // A flag set by the cutscene shows at once (conditional entities, terrain patches).
      if (this.patchVer !== this.flagVer) this.refreshPresence();
      this.updateFx(dt);
      // A room slide still under way when a cutscene starts runs out here, or the camera would stay on the old room.
      if (this.slide) {
        this.slide.t += dt / (this.slide.time ?? ROOM_SLIDE);
        if (this.slide.t >= 1) this.slide = null;
      }
      this.updateCamera();
      watch(this);
      return;
    }
    if (this.slide) {
      this.slide.t += dt / (this.slide.time ?? ROOM_SLIDE);
      this.slideHero(dt);
      if (this.slide.t >= 1) this.slide = null;
      this.updateCamera();
      return;
    }
    // A look at something that has just opened out of view.
    // (Whoever wants to act does not have to wait for it.)
    if (['melee', 'ranged', 'spell', 'dodge', 'interact'].some((b) => input.wasPressed(b as 'melee'))) this.cues.glance = null;
    if (this.cues.step(this, dt, () => this.refreshPresence())) return this.updateFx(dt);
    if (input.wasPressed('pause')) return this.ui.open('pause');
    if (input.wasPressed('inventory')) return this.ui.open('items');
    if (input.wasPressed('map')) return this.ui.open('map');
    if (input.wasPressed('wheel')) {
      if (this.save.progress.spells.length > 0) {
        usedControl(this, 'wheel');
        return this.ui.open('wheel');
      }
      // Nothing to choose from yet: say so instead of ignoring the button.
      this.noSpells();
    }

    // Timed world state.
    this.timedWorld(dt);

    updatePlayer(this, dt);
    updateEcho(this, dt);
    // (Before any plate is read: a guard is level with him in the same tick.)
    moveGuards(this, dt);
    if (this.dog) updateDog(this, this.dog, dt);
    const near = (a: Actor): boolean => (this.rooms.length > 0 ? a.room === (this.room?.id ?? null) : Math.abs(a.x - this.p.x) < 150 && Math.abs(a.y - this.p.y) < 130);
    for (const a of this.actors) {
      if (a.off || a.remove) continue;
      a.flash = Math.max(0, a.flash - dt);
      if (a.dead) continue;
      if (a.team === 'enemy' && !near(a)) continue;
      a.t += dt;
      a.inv = Math.max(0, a.inv - dt);
      BEHAVIORS[a.type]?.update?.(a, this, dt);
      if (this.screens && a.team === 'enemy') this.keepOnScreen(a);
      // (Watched every frame so the end of a braced boss's opening is never missed.)
      if (a.type === 'boss') this.bossBraced(a);
    }
    this.shoveFromBosses(dt);
    this.updateShots(dt);
    this.updateFx(dt);
    if (this.actors.some((a) => a.remove || (a.dead && a.team === 'enemy' && a.type !== 'boss' && a.ent === null))) {
      this.actors = this.actors.filter((a) => !a.remove && !(a.dead && a.ent === null && a.type !== 'boss'));
    }
    this.updateRoom(dt);
    this.updateZones();
    if (!this.script.active) this.beats.update(this, dt);
    updateOpening(this, dt);
    updateNudge(this, dt);
    watchControls(this, dt);
    if (!this.opts.playtest) this.goals.update(this, dt);
    this.updateFog();
    this.updateHaven();
    this.updateCamera();
    watch(this);
    watchWires(this);
    this.cues.update(this);
  }

  private timedWorld(dt: number): void {
    if (this.revealT > 0) {
      this.revealT -= dt;
      if (this.revealT <= 0) this.flagVer++;
    }
    for (const [i, until] of this.ice) if (until <= this.time) this.ice.delete(i);
    if (this.patchVer !== this.flagVer) this.refreshPresence();
  }

  /** Let water, blocks, coils and the like run on during a scene (a spell being shown). Creatures and the hero hold still. */
  stage(dt: number): void {
    this.timedWorld(dt);
    for (const a of this.actors) {
      if (a.off || a.remove || a.dead || a.team === 'enemy' || a.type === 'npc' || a.type === 'pickup' || a.type === 'drop' || a.type === 'relic' || a.type === 'wayring' || a.type === 'tablet' || (this.room && a.room !== this.room.id)) continue;
      a.t += dt;
      BEHAVIORS[a.type]?.update?.(a, this, dt);
    }
    this.updateShots(dt);
    if (this.actors.some((a) => a.remove)) this.actors = this.actors.filter((a) => !a.remove);
    watchWires(this);
  }

  /** While the overworld slides to the next screen the hero is carried a step inside it, and the dog trots after him. */
  private slideHero(dt: number): void {
    const { dx = 0, dy = 0 } = this.slide!;
    if ((dx === 0 && dy === 0) || this.p.hop) return;
    const p = this.p;
    const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
    // Under his own power: what blocks a walk blocks this, and it never carries him over an edge or into water.
    this.move(box, (dx * 9 * dt) / ROOM_SLIDE, (dy * 9 * dt) / ROOM_SLIDE, p.swim ? 'player' : 'ground');
    p.x = box.x;
    p.y = box.y;
    p.anim += dt;
    if (this.dog) updateDog(this, this.dog, dt);
  }

  /** Enemies of the overworld never leave the screen they belong to. */
  private keepOnScreen(a: Actor): void {
    const r = this.roomAt(a.homeX + a.w / 2, a.homeY + a.h / 2);
    if (!r) return;
    a.x = Math.max(r.x + 1, Math.min(r.x + r.w - a.w - 1, a.x));
    a.y = Math.max(r.y + 1, Math.min(r.y + r.h - a.h - 1, a.y));
  }

  /** The core of a boss the hero can bump into right now, or null (see BOSS_BODY). */
  bossCore(a: Actor): { x: number; y: number; w: number; h: number } | null {
    if (a.type !== 'boss' || a.dead || a.off || a.remove) return null;
    if (this.rooms.length > 0 && a.room !== (this.room?.id ?? null)) return null;
    const def = BOSSES[String(a.props.boss ?? '')];
    if (!def || def.body?.(a, this) === false) return null;
    const i = Math.max(0, Math.min(BOSS_BODY.inset, a.w / 2 - 2, a.h / 2 - 2));
    return { x: a.x + i, y: a.y + i, w: a.w - i * 2, h: a.h - i * 2 };
  }

  /** Push the hero out of any boss he overlaps (after the boss has had its chance to hurt him by touch). */
  private shoveFromBosses(dt: number): void {
    const p = this.p;
    if (p.dodgeT > 0 || p.fallT > 0 || p.dead || this.cheats.noclip) return;
    const max = BOSS_BODY.speed * dt;
    for (const a of this.actors) {
      const c = this.bossCore(a);
      if (!c || !overlap(p.x, p.y, PLAYER.hitboxW, PLAYER.hitboxH, c.x, c.y, c.w, c.h)) continue;
      // Pushed along the line from the core's centre to his own, he slides round the body instead of snagging on it.
      const rx = p.x + PLAYER.hitboxW / 2 - (c.x + c.w / 2);
      const ry = p.y + PLAYER.hitboxH / 2 - (c.y + c.h / 2);
      const len = Math.hypot(rx, ry);
      const ux = len > 0.01 ? rx / len : 0;
      const uy = len > 0.01 ? ry / len : 1;
      // How far he has to go to be clear, along each axis and along that line.
      const outX = (ux > 0 ? c.x + c.w - p.x : p.x + PLAYER.hitboxW - c.x) + 0.01;
      const outY = (uy > 0 ? c.y + c.h - p.y : p.y + PLAYER.hitboxH - c.y) + 0.01;
      const along = Math.min(ux !== 0 ? outX / Math.abs(ux) : Infinity, uy !== 0 ? outY / Math.abs(uy) : Infinity);
      const push = Math.min(max, along);
      // Straight away from the centre first; if a wall stops that, along either axis alone.
      const outs = [
        { dx: ux * push, dy: uy * push },
        { dx: Math.sign(ux) * Math.min(max, outX), dy: 0 },
        { dx: 0, dy: Math.sign(uy) * Math.min(max, outY) },
      ].filter((o) => o.dx !== 0 || o.dy !== 0);
      const onExit = this.transitionUnder() !== null;
      // 'dodge' also refuses pits and lava: he is never pushed into a fall. (Already over an edge, he is pushed as a walker;
      // already inside something solid, he is left alone, because a box that starts blocked would slide through walls.)
      const mover: Mover = this.blocked(p.x, p.y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') ? 'player' : 'dodge';
      if (mover === 'player' && this.blocked(p.x, p.y, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
      const heroX = p.x;
      const heroY = p.y;
      for (const o of outs) {
        const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
        const fromX = p.x;
        const fromY = p.y;
        this.move(box, o.dx, o.dy, mover);
        if (box.x === fromX && box.y === fromY) continue;
        p.x = box.x;
        p.y = box.y;
        // Only his own steps take him through a door, or out of the boss's room.
        const out = this.rooms.length > 0 && this.roomAt(p.x + PLAYER.hitboxW / 2, p.y + PLAYER.hitboxH / 2)?.id !== this.room?.id;
        if (out || (!onExit && this.transitionUnder() !== null)) {
          p.x = fromX;
          p.y = fromY;
          continue;
        }
        break;
      }
      // Pinned (or only creeping along a wall): the boss gives way.
      const freed = Math.hypot(p.x - heroX, p.y - heroY);
      if (freed < push * 0.25) this.backOff(a, -ux * (push - freed), -uy * (push - freed));
    }
  }

  /** Move a boss away from a hero it has pinned, within its own room and over ground it can stand on. */
  private backOff(a: Actor, dx: number, dy: number): void {
    if (a.solid || BOSSES[String(a.props.boss ?? '')]?.rooted === true) return;
    const mover: Mover = this.blocked(a.x, a.y, a.w, a.h, 'ground', a) ? 'fly' : 'ground';
    if (mover === 'fly' && this.blocked(a.x, a.y, a.w, a.h, 'fly', a)) return;
    const box = { x: a.x, y: a.y, w: a.w, h: a.h };
    this.move(box, dx, dy, mover, a);
    const room = this.rooms.find((r) => r.id === a.room);
    if (room && (box.x < room.x || box.y < room.y || box.x + box.w > room.x + room.w || box.y + box.h > room.y + room.h)) return;
    a.x = box.x;
    a.y = box.y;
  }

  private updateShots(dt: number): void {
    for (const s of this.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      const tx = Math.floor(s.x / TILE);
      const ty = Math.floor(s.y / TILE);
      if (s.spell === 'frost') {
        if (this.freeze(tx, ty, SPELLS.frost?.duration ?? 8)) this.pop(s.x, s.y, 'spark', '#abdcd8');
      }
      if (s.life <= 0 || this.terrain(tx, ty) === TERRAIN.solid || (this.screens && this.roomAt(s.x, s.y) !== this.room)) {
        s.dead = true;
        continue;
      }
      if (s.team === 'player') {
        const hit: Hit = { dmg: s.dmg, kx: s.vx * 0.5, ky: s.vy * 0.5, spell: s.spell, kind: s.spell ? 'spell' : 'ranged' };
        // (Foes first: one that floats over a thorn or a stone is not hidden by it.)
        for (const foes of [true, false]) for (const a of this.actors) {
          if (s.dead || (a.team === 'enemy') !== foes) continue;
          if (a.off || a.dead || a.remove || !overlap(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2, a.x, a.y, a.w, a.h)) continue;
          if (untouched(a, this) || slips(a, this, s)) continue;
          if (this.hitActor(a, hit) || a.solid) {
            s.dead = true;
            break;
          }
        }
      } else {
        if (shotMeets(this, s)) {
          s.dead = true;
          continue;
        }
        for (const a of this.actors) {
          if (a.solid && !a.off && !a.dead && a.team !== 'enemy' && overlap(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2, a.x, a.y, a.w, a.h)) s.dead = true;
        }
      }
    }
    for (const s of this.shots) if (s.dead) this.emit('shotend', s.x, s.y, { kind: s.kind, dx: Math.sign(s.vx), dy: Math.sign(s.vy), who: s.team === 'player' ? 'hero' : 'foe', power: s.dmg });
    if (this.shots.some((s) => s.dead)) this.shots = this.shots.filter((s) => !s.dead);
  }

  private updateFx(dt: number): void {
    for (const f of this.fx) {
      f.t += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    if (this.fx.length > 0 && this.fx[0]!.t >= 0) this.fx = this.fx.filter((f) => f.t < f.life);
  }

  private updateRoom(dt: number): void {
    if (this.rooms.length === 0) return;
    const p = this.p;
    const r = this.roomAt(p.x + PLAYER.hitboxW / 2, p.y + PLAYER.hitboxH / 2);
    this.roomT += dt;
    if (!r || r === this.room) return;
    dropEcho(this, 'left');
    for (const a of this.actors) if (a.def?.moves && !a.dead && a.room === (this.room?.id ?? null)) codeOf(a).left?.(a, this);
    // Enemies of the room being entered start fresh; defeated bosses stay gone.
    for (const a of this.actors) {
      if (a.room !== r.id || a.type !== 'enemy' || !a.ent) continue;
      if (typeof a.props.flag === 'string' && a.props.flag !== '' && this.flags.has(a.props.flag)) continue;
      a.dead = false;
      a.x = a.homeX;
      a.y = a.homeY;
      BEHAVIORS.enemy?.init?.(a, this);
    }
    // A raft left adrift is back at its mooring.
    for (const a of this.actors) if (a.type === 'raft' && a.room === r.id) resetRaft(a);
    // A block shoved where it is of no more use goes back to where it started, before his eyes.
    resetStuckBlocks(this, r.id);
    this.shots = [];
    for (const a of this.actors) if (a.type === 'foething') a.remove = true;
    // Walking out of a boss room ends the encounter display until re-entry.
    if (this.boss && this.boss.room !== r.id) {
      if (!this.boss.dead) BOSSES[String(this.boss.props.boss ?? '')]?.leave?.(this.boss, this);
      this.boss = null;
      this.music = this.placeMusic();
    }
    this.slide = { fx: this.cam.x, fy: this.cam.y, t: 0 };
    const old = this.room;
    this.room = r;
    this.roomT = 0;
    if (!this.screens) return this.setFlag(`vis.${this.map.id}.${r.id}`);
    if (old && Math.abs(r.x - old.x) <= old.w && Math.abs(r.y - old.y) <= old.h) {
      this.slide.dx = Math.sign(r.x - old.x);
      this.slide.dy = Math.sign(r.y - old.y);
      this.beats.crossed(this);
    } else this.slide = null; // carried further than next door: the picture is simply there
    // Spells and drops stay behind; the tune follows the land.
    this.ice.clear();
    for (const a of this.actors) if (a.type === 'drop') a.remove = true;
    if (!this.boss) this.music = this.placeMusic();
  }

  transitionUnder(): MapEntity | null {
    const tx = Math.floor((this.p.x + PLAYER.hitboxW / 2) / TILE);
    const ty = Math.floor((this.p.y + PLAYER.hitboxH / 2) / TILE);
    return this.transitions.find((e) => entityContains(e, tx, ty)) ?? null;
  }

  /** Has this trigger its scene still to play (condition met, not played yet)? */
  triggerReady(t: MapEntity): boolean {
    const once = String(t.props.once ?? '');
    return !(once !== '' && this.flags.has(once)) && !this.temp.has(`t.trig.${t.id}`) && this.cond(t.props.cond);
  }

  /** Is there a scene in this room that the hero has not walked into yet? */
  sceneWaiting(roomId: string | null): boolean {
    return roomId !== null && this.triggers.some((t) => this.roomAt((t.x + t.w / 2) * TILE, (t.y + t.h / 2) * TILE)?.id === roomId && this.triggerReady(t));
  }

  /** A boss of the room the hero is in is awake: no scene may start now. */
  private fighting(): boolean {
    const b = this.boss;
    return b !== null && !b.dead && this.room !== null && b.room === this.room.id && b.state !== 'sleep';
  }

  private updateZones(): void {
    let zone = this.transitionUnder();
    // Before it is torn open (and until the first fight is over) the breach is not a way anywhere.
    if (zone?.id === 'to_veil' && (breachSize(this) === 0 || openingActive(this))) zone = null;
    if (!zone) this.transitionArmed = true;
    else if (this.transitionArmed && this.p.fallT <= 0) {
      this.transitionArmed = false;
      const { targetMap, targetSpawn } = zone.props;
      // (He is about to go down there: what has been waiting to be said is said now, and then he goes.)
      if (isGateway(zone) && this.cond(zone.props.cond) && !this.fighting() && playPending(this)) this.transitionArmed = true;
      else if (!this.cond(zone.props.cond)) this.say('', String(zone.props.lockedText || "You can't go this way yet."));
      else if (typeof targetMap === 'string' && typeof targetSpawn === 'string' && targetMap !== '') this.travel(targetMap, targetSpawn);
      return;
    }
    const tx = Math.floor((this.p.x + PLAYER.hitboxW / 2) / TILE);
    const ty = Math.floor((this.p.y + PLAYER.hitboxH / 2) / TILE);
    for (const t of this.triggers) {
      // (A scene missed because the fight had begun plays when the hero next comes in and the boss is asleep again.)
      if (!entityContains(t, tx, ty)) {
        this.beats.outside(this, t);
        continue;
      }
      if (!this.triggerReady(t) || !this.beats.armed(t) || this.fighting()) continue;
      // (Two scenes on one step: the one that has waited longer goes first.)
      if (t.props.armed === true && playPending(this)) return;
      const once = String(t.props.once ?? '');
      if (once !== '') this.setFlag(once);
      else this.temp.add(`t.trig.${t.id}`);
      this.run(String(t.props.script));
      return;
    }
  }

  /** The map fills in screen by screen: standing on one shows all of it. */
  private updateFog(): void {
    if (this.map.properties.world !== true) return;
    const cx = Math.floor(((this.p.x + 5) / (this.map.width * TILE)) * (FOG_W / FOG_PER));
    const cy = Math.floor(((this.p.y + 4) / (this.map.height * TILE)) * (FOG_H / FOG_PER));
    const cell = cy * FOG_W + cx;
    if (cell === this.fogCell) return;
    this.fogCell = cell;
    this.explore(this.p.x + 5, this.p.y + 4);
  }

  /** Put the land around a spot of the world map (in pixels) on the player's map. */
  explore(x: number, y: number): void {
    const cx = Math.floor((x / (this.map.width * TILE)) * (FOG_W / FOG_PER));
    const cy = Math.floor((y / (this.map.height * TILE)) * (FOG_H / FOG_PER));
    const fog = this.save.fog.split('');
    let changed = false;
    // Screen by screen: one look at it shows all of it.
    for (let v = cy * FOG_PER; v < (cy + 1) * FOG_PER; v++) {
      for (let u = cx * FOG_PER; u < (cx + 1) * FOG_PER; u++) {
        if (u < 0 || v < 0 || u >= FOG_W || v >= FOG_H || fog[v * FOG_W + u] === '1') continue;
        fog[v * FOG_W + u] = '1';
        changed = true;
      }
    }
    if (changed) {
      this.save.fog = fog.join('');
      // Explored ground is progress too: without this it only reached the save file with the next door or chest.
      this.requestSave();
    }
  }

  camTarget(): { x: number; y: number } {
    const px = Math.round(this.p.x) + PLAYER.hitboxW / 2;
    const py = Math.round(this.p.y) + PLAYER.hitboxH / 2 - 4;
    const r = this.room;
    if (r) {
      const c = cameraFor(px - r.x, py - r.y, VIEW_W, VIEW_H, r.w, r.h);
      return { x: c.x + r.x, y: c.y + r.y };
    }
    return cameraFor(px, py, VIEW_W, VIEW_H, this.map.width * TILE, this.map.height * TILE);
  }

  /** A cutscene looking at a spot of the overworld sees that spot's whole screen, never half of two; in a dungeon it stays within the room, as in play. */
  private holdOnScreen(t: { x: number; y: number }): { x: number; y: number } {
    const r = this.roomAt(t.x + VIEW_W / 2, t.y + VIEW_H / 2);
    if (!r) return t;
    if (this.screens) return { x: r.x, y: r.y };
    const c = cameraFor(t.x + VIEW_W / 2 - r.x, t.y + VIEW_H / 2 - r.y, VIEW_W, VIEW_H, r.w, r.h);
    return { x: c.x + r.x, y: c.y + r.y };
  }

  private updateCamera(): void {
    if (this.cinema.stage.frame(this)) return;
    const t = this.script.camTarget ? this.holdOnScreen(this.script.camTarget) : this.camTarget();
    if (this.slide) {
      const k = Math.min(1, this.slide.t);
      const e = k * k * (3 - 2 * k);
      this.cam.x = Math.round(this.slide.fx + (t.x - this.slide.fx) * e);
      this.cam.y = Math.round(this.slide.fy + (t.y - this.slide.fy) * e);
    } else {
      this.cam.x = t.x;
      this.cam.y = t.y;
    }
  }

  snapCamera(): void {
    const t = this.camTarget();
    this.cam.x = t.x;
    this.cam.y = t.y;
  }

  /** The actor the player is facing, for the interact button. */
  facingActor(): Actor | null {
    return this.facingActors()[0] ?? null;
  }

  /** Everything within `reach` of the interact button, best first: the most squarely ahead of the hero, then the nearest. */
  facingActors(reach = 5): Actor[] {
    const p = this.p;
    const d = FACE[p.facing];
    const hx = p.x + PLAYER.hitboxW / 2;
    const hy = p.y + PLAYER.hitboxH / 2;
    const cx = hx + d.x * 10;
    const cy = hy + d.y * 10;
    const found: { a: Actor; score: number }[] = [];
    for (const a of this.actors) {
      if (a.off || a.remove || (a.dead && a.type !== 'boss') || !BEHAVIORS[a.type]?.interact) continue;
      // An open door is only a doorway: whatever stands behind it gets the press (and the touch deck's label).
      if ((a.type === 'door' || a.type === 'doorback') && !a.solid) continue;
      // (Bells that belong together want to be struck.)
      if (a.type === 'bell' && !alone(a, this)) continue;
      // (The lowest step of a tablet ends short of its cells: whoever stands in the cell before it still reaches it.)
      if (!overlap(cx - reach, cy - reach, reach * 2, reach * 2, a.x, a.y, a.w, a.h + (a.type === 'tablet' ? 6 : 0))) continue;
      // From the hero's centre to the nearest point of the actor, split along and across his facing.
      // Something off to one side counts three times as far as something straight ahead.
      const nx = Math.max(a.x, Math.min(hx, a.x + a.w)) - hx;
      const ny = Math.max(a.y, Math.min(hy, a.y + a.h)) - hy;
      const across = Math.abs(nx * d.y) + Math.abs(ny * d.x);
      const along = Math.abs(nx * d.x) + Math.abs(ny * d.y);
      // Something wholly to one side (not ahead at all) comes after anything that is ahead.
      found.push({ a, score: across * 3 + along + (along === 0 && across > 0 ? 100 : 0) });
    }
    // Nothing ahead, but he stands right against one thing that wants a hand, and looks past it: he means that. (Unless it is the dog he looks at.)
    if (found.length === 0 && !(this.dog && dogAhead(this, this.dog))) {
      const by = this.actors.filter((a) => BESIDE.has(a.type) && a.solid && !a.off && !a.remove && !a.dead && !(a.type === 'chest' && a.frame === 1) && overlap(p.x - 3, p.y - 3, PLAYER.hitboxW + 6, PLAYER.hitboxH + 6, a.x, a.y, a.w, a.h));
      if (by.length === 1) return by;
    }
    return found.sort((m, n) => m.score - n.score).map((f) => f.a);
  }
}

function pr0(a: Actor, key: string, d: number): PropValue {
  return a.props[key] ?? d;
}

export { FACE, overlap };
