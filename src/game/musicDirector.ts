// Turns what is happening in the game into what the music should be doing. direct() is a pure step function
// (memory in, memory out) so that it can be tested without a game or a sound; readMusic() is the only part that
// looks at the Game. Everything that could flicker (danger, health, region borders) has to hold for a moment
// before the music follows, and longer on the way out than on the way in.

import { TILE } from '../core/config';
import { BED_OF, BOSS_PIECE, OPTIONAL_BOSS_PIECE, type StingId } from '../platform/audio/catalog';
import type { MusicState } from '../platform/audio/engine';
import { findPiece, resolvePiece } from '../platform/audio/library';
import { DUNGEONS, ITEMS, SCRIPTS } from './data';
import type { Game } from './game';
import { SCENE_MUSIC } from './musicScenes';
import { maxHp } from './save';

export interface MusicContext {
  /** 'title', 'play', 'gameover', 'credits'. */
  scene: 'title' | 'play' | 'gameover' | 'credits';
  /** Track the map asks for, and the one the game asks for now (a script or a guardian may have changed it). */
  mapMusic: string;
  music: string;
  world: boolean;
  /** Overworld piece id of the region the hero stands in, and the settlement ('' in the wilds). */
  region: string;
  town: string;
  /** Map id, for houses and caves. */
  map: string;
  dungeon: string;
  /** Dungeon progress 0..4 (see dungeonProgress) and whether its guardian has fallen. */
  progress: number;
  cleared: boolean;
  /** Standing near the shut door of the guardian. */
  bossDoor: boolean;
  boss: { id: string; optional: boolean; awake: boolean; phase: number } | null;
  /** Enemies that have noticed the hero, and enemies in this room or on this screen at all. */
  hunting: number;
  enemies: number;
  hp: number;
  maxHp: number;
  menu: boolean;
  talking: boolean;
  /** A script is running, and which (the outermost one with music of its own, see musicScenes.ts), or ''. */
  scripted: boolean;
  script: string;
  /** Pictures are on the screen: they bring all their sound with them. */
  film: boolean;
  /** A question is on the screen; figures of a memory are standing about. */
  asking: boolean;
  figures: boolean;
  /** The hero is walking. */
  moving: boolean;
  /** Keepsakes on the shelf at home. */
  keepsakes: number;
  swimming: boolean;
  fishing: boolean;
  /** Effects the game asked for this frame. */
  sounds: readonly string[];
  /** What was just given to the hero ("fragment", "spell:flame"), or ''; "stone" for an Aetherstone, "quest" for one completed. */
  granted: string;
}

export interface DirectorMemory {
  region: string;
  town: string;
  /** A border has been crossed: the new place, and for how long. */
  toPlace: string;
  toPlaceT: number;
  intensity: 0 | 1 | 2;
  /** Seconds since an enemy last hunted the hero, and since the last one was seen at all. */
  quietT: number;
  emptyT: number;
  low: boolean;
  hush: boolean;
  hushT: number;
  /** The fight of the last frame, for the moment it ends. */
  boss: string;
  bossPhase: number;
  /** Seconds left of the closing blow and the silence after it, and the piece it belongs to. */
  overT: number;
  overPiece: string;
  overBig: boolean;
  biteT: number;
  cleared: boolean;
  scene: string;
  /** Seconds he has stood still, and walked, without a break. */
  stillT: number;
  moveT: number;
  /** The scene with music of its own: how long it has run, how far it has come, and how long its end has held. */
  script: string;
  scriptT: number;
  scriptSeen: boolean;
  scriptOffT: number;
  /** Seconds that music asked for by a script has gone on after the script; the one that has had its time. */
  leftT: number;
  spent: string | null;
  /** Seconds left of the wonder after a new spell (it begins once the fanfare is over). */
  wonderT: number;
  wonderMap: string;
}

export const newDirector = (): DirectorMemory => ({
  region: '', town: '', toPlace: '', toPlaceT: 0, intensity: 1, quietT: 99, emptyT: 0, low: false, hush: false, hushT: 0,
  boss: '', bossPhase: 1, overT: 0, overPiece: '', overBig: false, biteT: 0, cleared: false, scene: '',
  stillT: 0, moveT: 0, script: '', scriptT: 0, scriptSeen: false, scriptOffT: 0, leftT: 0, spent: null, wonderT: 0, wonderMap: '',
});

/** Seconds, unless said otherwise. */
export const TIMING = {
  /** Danger stays this long after the last hunter has gone. */
  dangerOut: 3,
  /** The wilds fall calm after this long with nobody hostile about. */
  calmAfter: 9,
  /** A new region or settlement must hold this long. */
  region: 1.2,
  /** Low health begins at this share of all hearts (or one heart) and ends half a heart and more above it. */
  lowShare: 0.25,
  hushIn: 0.4,
  hushOut: 1.5,
  /** The last blow, then silence. */
  overBig: 4.5,
  overSmall: 3,
  bite: 1.6,
  /** In a village the busy layer goes when he has stood this long, and is back when he has walked this long. */
  still: 8,
  stroll: 1,
  /** After a scene: how long its silence lasts, and how long a piece that plays once may still ring. */
  silence: 18,
  after: 12,
  /** The fanfare of a new spell, then its music. */
  spellSting: 3.2,
  wonder: 29,
  /** The end of a memory or a decision must hold this long. */
  sceneEnd: 1.2,
  answer: 2.5,
};

export interface Direction {
  memory: DirectorMemory;
  state: MusicState;
  stings: StingId[];
}

const SHOPS = /_(store|shop|inn|market|tackle|boatshop|forge)$/;
/** Caves by the country above them: the north and the peaks, and the places where the worlds touch. */
const COLD = new Set(['cave_05', 'cave_06', 'cave_07', 'cave_08']);
const STRANGE = new Set(['cave_10', 'cave_11', 'cave_12']);
const TOWN_BY_PREFIX: Record<string, string> = {
  wb: 'town', lh: 'town_leafhollow', sw: 'town_stillwater', sh: 'town_stonehaven', fw: 'town_frostwick', su: 'town_sunwell', rb: 'town_reedbank', em: 'town_emberstead',
};

/** Words that mean "the music of this place" when the hero is on the overworld. */
const HERE = new Set(['field', 'overworld', 'town', 'village']);

/** Is what the game asks for simply the music of the place? */
function isPlace(c: MusicContext): boolean {
  if (c.music === c.mapMusic) return true;
  if (c.world && HERE.has(c.music)) return true;
  return c.music !== '' && resolvePiece(c.music) === resolvePiece(c.mapMusic) && resolvePiece(c.music) !== '';
}

/** A fight without a guardian, in the plain words of scripts: the sky opening. */
const FIGHT = new Set(['boss', 'battle', 'danger']);

/** The piece that belongs to where the hero is, leaving fights and scenes aside. */
export function placePiece(c: MusicContext, region: string, town: string): string {
  if (c.world) return town || region || 'field';
  if (c.dungeon) return c.mapMusic;
  if (c.map === 'wb_home') return 'home';
  if (c.map === 'veil_citadel') return 'citadel';
  if (c.map.startsWith('cave_')) return COLD.has(c.map) ? 'cave_cold' : STRANGE.has(c.map) ? 'cave_strange' : 'cave';
  if (SHOPS.test(c.map)) return 'cosy';
  if (c.mapMusic === 'town') return TOWN_BY_PREFIX[c.map.slice(0, 2)] ?? 'town';
  return c.mapMusic;
}

export function direct(before: DirectorMemory, c: MusicContext, dt: number): Direction {
  const m: DirectorMemory = { ...before };
  const stings: StingId[] = [];
  const entered = m.scene !== c.scene;
  m.scene = c.scene;

  if (c.scene !== 'play') {
    const keep = newDirector();
    keep.scene = c.scene;
    // (Pictures before the title bring their own music: whatever is asked for then is played.)
    const film = c.scene === 'title' && c.film;
    const piece = c.scene === 'gameover' ? 'gameover' : c.scene === 'credits' ? 'credits' : film ? c.music : 'title';
    return { memory: keep, state: { piece, intensity: 1, progress: 4, phase: 1, over: false, low: false, hush: false, muffle: 0, duck: 0, ambience: '' }, stings };
  }

  // Where he is. A border has to be crossed for good before the music changes, and not in the
  // middle of a fight (unless he comes from a village, whose tune knows no danger).
  const place = `${c.region}/${c.town}`;
  const have = `${m.region}/${m.town}`;
  const settle = (): void => {
    m.region = c.region;
    m.town = c.town;
    m.stillT = 0;
    m.toPlace = '';
    m.toPlaceT = 0;
  };
  if (c.world) {
    if (entered || m.region === '') settle();
    else if (place === have) m.toPlace = '';
    else {
      m.toPlaceT = m.toPlace === place ? m.toPlaceT + dt : 0;
      m.toPlace = place;
      if (m.toPlaceT >= TIMING.region && (m.intensity < 2 || m.town !== '' || m.toPlaceT >= 8)) settle();
    }
  } else m.region = m.town = '';

  // How much is going on.
  m.quietT = c.hunting > 0 ? 0 : m.quietT + dt;
  m.emptyT = c.enemies > 0 ? 0 : m.emptyT + dt;
  if (c.moving) {
    m.moveT += dt;
    if (m.moveT > TIMING.stroll) m.stillT = 0;
  } else {
    m.moveT = 0;
    m.stillT += dt;
  }
  const village = m.town !== '' || (!c.world && c.mapMusic === 'town');
  if (c.hunting > 0) m.intensity = 2;
  else if (m.intensity === 2 && m.quietT < TIMING.dangerOut) m.intensity = 2;
  else m.intensity = (village ? m.stillT > TIMING.still : m.emptyT > TIMING.calmAfter) ? 0 : 1;

  // Health: in at a quarter (or one heart), out clearly above it.
  const line = Math.max(2, c.maxHp * TIMING.lowShare);
  if (c.hp <= line && c.hp < c.maxHp) m.low = true;
  else if (c.hp > line + 1) m.low = false;

  // The guardian's door.
  const door = c.bossDoor || (c.boss !== null && !c.boss.awake);
  m.hushT = door === m.hush ? 0 : m.hushT + dt;
  if (m.hushT > (door ? TIMING.hushIn : TIMING.hushOut)) {
    m.hush = door;
    m.hushT = 0;
  }

  // Fights.
  const fight = c.boss?.awake ? c.boss : null;
  if (fight) {
    // (A guardian that heals does not take its last third back.)
    m.bossPhase = m.boss === fight.id ? Math.max(m.bossPhase, fight.phase) : fight.phase;
    m.boss = fight.id;
    m.overT = 0;
  } else if (m.boss !== '') {
    // He won (a hero who fell is on the game-over screen; one who walked out finds the guardian still there).
    if (c.boss === null) {
      m.overPiece = bossPiece(m.boss, false);
      m.overBig = c.cleared && !m.cleared;
      m.overT = m.overBig ? TIMING.overBig : TIMING.overSmall;
    }
    m.boss = '';
  }
  m.cleared = c.cleared;

  let piece = placePiece(c, m.region, m.town);
  let over = false;
  let phase = 1;
  let scene = false;
  if (fight) {
    piece = c.music === 'finalboss' && fight.id === 'vaelkor' ? 'finalboss' : bossPiece(fight.id, fight.optional);
    phase = m.bossPhase;
    m.wonderT = 0;
  } else if (m.overT > 0) {
    m.overT -= dt;
    piece = m.overPiece;
    phase = m.bossPhase;
    over = true;
    if (m.overT <= 0) stings.push(m.overBig ? 'sting_cleared' : 'sting_victory');
  } else {
    const asked = c.boss === null ? sceneMusic(m, c, dt) : null;
    if (asked !== null) {
      piece = asked;
      scene = true;
    } else if (c.fishing) piece = 'fishing';
    else if (wonder(m, c, dt)) {
      piece = 'wonder';
      scene = true;
    }
  }

  // Fishing: the tune perks up on a bite.
  m.biteT = c.sounds.includes('bite') ? TIMING.bite : Math.max(0, m.biteT - dt);

  // Things found. (The plain effect of the same moment is swallowed by the player, see audio.ts.)
  const kind = c.granted.split(':')[0]!;
  const heard = (id: string): boolean => c.sounds.includes(id);
  if (kind === 'fragment') stings.push('sting_heart');
  else if (kind === 'spell') {
    stings.push('sting_spell');
    m.wonderT = TIMING.wonder + TIMING.spellSting;
    m.wonderMap = c.map;
  } else if (kind === 'keepsake') stings.push('sting_keepsake');
  else if (kind === 'stone') stings.push('sting_stone');
  else if (kind === 'swap' || heard('swap')) stings.push('sting_swap');
  else if (c.fishing && heard('item')) stings.push('sting_catch');
  else if (kind === 'treasure') stings.push('sting_item');
  else if (kind === 'quest') stings.push('sting_quest');
  // A waystone wakes ("relic" outside a scene), or something hidden comes to light.
  else if (heard('secret') || (heard('relic') && !c.scripted && !fight && !over)) stings.push('sting_secret');

  const indoors = !c.world && !c.dungeon && c.map !== 'veil' && !c.map.startsWith('cave_');
  // Shops and homes have music of their own; other houses hear the town through the wall.
  const wall = indoors && piece.startsWith('town') ? 0.45 : 0;
  // Air: none in a fight, under pictures and while a scene holds its breath; when it is over, the birds are back first.
  const airHere = c.world ? BED_OF[m.town] ?? BED_OF[m.region] ?? '' : wall > 0 ? 'fire' : BED_OF[placePiece(c, '', '')] ?? '';
  const air = fight || over || c.film || (scene && (c.scripted || resolvePiece(piece) !== '')) ? '' : airHere;
  const state: MusicState = {
    piece,
    intensity: fight ? 2 : scene ? (piece === 'breach' && (c.hunting > 0 || c.music === 'battle') ? 2 : 1) : c.fishing ? (m.biteT > 0 ? 2 : 1) : m.intensity,
    progress: c.dungeon ? (c.cleared ? 4 : c.progress) : piece === 'home' ? shelf(c.keepsakes) : 4,
    phase,
    over,
    low: m.low && !scene,
    hush: m.hush && !fight && !over && !scene && !c.cleared,
    muffle: Math.max(c.menu ? 0.5 : 0, wall, c.swimming ? 0.12 : 0),
    duck: c.talking ? 1 : 0,
    ambience: air,
  };
  return { memory: m, state, stings };
}

/** The music box at home: its own tune, the lullaby once a few keepsakes stand there, an echo when the shelf fills up. */
const shelf = (n: number): number => (n >= 16 ? 4 : n >= 4 ? 2 : 0);

/** What a scene wants to hear, or null for the music of the place. Changes the memory it is given. */
function sceneMusic(m: DirectorMemory, c: MusicContext, dt: number): string | null {
  const own = SCENE_MUSIC[c.script];
  if (c.script !== m.script) {
    m.script = c.script;
    m.scriptT = m.scriptOffT = 0;
    m.scriptSeen = false;
  }
  const here = isPlace(c);
  if (own && !c.film && (here || own.over?.includes(c.music))) {
    m.leftT = 0;
    const rest = here ? null : resolvePiece(c.music) === '' ? '' : null;
    const sign = own.until === 'answer' ? c.asking : c.figures;
    m.scriptT += dt;
    if (sign) m.scriptSeen = true;
    if (own.from && !m.scriptSeen) return rest;
    if (m.scriptT < (own.wait ?? 0)) return rest;
    if (own.until && m.scriptSeen) {
      m.scriptOffT = sign ? 0 : m.scriptOffT + dt;
      if (m.scriptOffT > (own.until === 'answer' ? TIMING.answer : TIMING.sceneEnd)) return own.then ?? rest;
    }
    return own.piece;
  }
  if (here) {
    m.leftT = 0;
    m.spent = null;
    return null;
  }
  if (m.spent !== c.music) m.spent = null;
  // Once a scene is over, its silence or its last note does not hang over the country for ever.
  if (m.spent === c.music) return null;
  const piece = FIGHT.has(c.music) ? 'breach' : c.music;
  const id = resolvePiece(piece);
  const lasts = id === '' ? TIMING.silence : playsOnce(id) ? TIMING.after : Infinity;
  m.leftT = c.scripted || c.film ? 0 : m.leftT + dt;
  if (m.leftT > lasts) {
    m.spent = c.music;
    m.leftT = 0;
    return null;
  }
  return piece;
}

const playsOnce = (id: string): boolean => id.startsWith('cue_') || findPiece(id)?.form.loop.length === 0;

/** The music of a new spell, after its fanfare: until it has played out, danger comes, or he leaves. */
function wonder(m: DirectorMemory, c: MusicContext, dt: number): boolean {
  if (m.wonderT <= 0) return false;
  m.wonderT -= dt;
  if (c.hunting > 0 || c.map !== m.wonderMap) m.wonderT = 0;
  return m.wonderT > 0 && m.wonderT <= TIMING.wonder;
}

const bossPiece = (id: string, optional: boolean): string => BOSS_PIECE[id] ?? (optional || id.startsWith('opt_') ? OPTIONAL_BOSS_PIECE : 'boss');

// ------------------------------------------------------------- the country
const PIECE_OF: Record<string, string> = {
  f: 'field', r: 'road', w: 'woods', l: 'lake', m: 'mountains', s: 'snow', d: 'desert', a: 'ash', b: 'marsh', n: 'northeast',
  y: 'mystery', // hidden corners
};
const TOWN_OF: Record<string, string> = {
  W: 'town', L: 'town_leafhollow', S: 'town_stillwater', T: 'town_stonehaven', F: 'town_frostwick', U: 'town_sunwell', R: 'town_reedbank', E: 'town_emberstead',
};
/** What lies around a settlement whose screens carry a capital letter. */
const COUNTRY_OF: Record<string, string> = { W: 'f', L: 'w', S: 'l', T: 'm', F: 's', U: 'd', R: 'b', E: 'a' };

/**
 * Which country each screen (10 x 9 tiles) belongs to: small letters are regions, capitals settlements, "." has
 * nothing. A world map may bring its own grid as the property `musicGrid` (rows joined by "/"); otherwise the
 * one with its number of screens is used.
 */
export const GRIDS: string[][] = [
  // The composed overworld, 16 x 12.
  [
    '...sssssssm...n.',
    '...ssssssmmmm.nn',
    '..wwssFFsmmmmmnn',
    '.wwwwwssmTTTmmnn',
    'wwwwwwrrrrmmmdnn',
    'wwLLLrrrrrlldddd',
    '.wwwwrrrllSSlUUd',
    'bbbbrrrrlllldadd',
    'bRRRrrrWllllaaaa',
    'bbbbffWWffffEEEa',
    '.bbbffWWffy.aaaa',
    '....ffffff..aa..',
  ],
  // The first overworld, 24 x 24 (settlements are found by their map markers).
  [
    '........................', '.......ssssssss.........', '.....ssssssssssmmmm.....', '....ssssssssssmmmmmmnn..',
    '...wwsssssssssmmmmmmnnn.', '..wwwwsssssssmmmmmmmnnn.', '..wwwwwwsssssmmmmmmmnnn.', '.wwwwwwwwsssrrmmmmmmnnn.',
    '.wwwwwwwwwrrrrrmmmmmnnn.', '.wwwwwwwwrrrrrrrmmmmddd.', '.wwwwwwwwrrrrrrrddddddd.', '.wwwwwwwrrrrrlllddddddd.',
    '.wwwwwwrrrrrllllddddddd.', '.bbbbwwrrrrrlllllddddddd', '.bbbbbbrrrrllllllddddddd', '.bbbbbbfffflllllldddddaa',
    '.bbbbbbffffflllllddddaaa', '.bbbbbbffffffllllaaaaaa.', '..bbbbbfffffffllaaaaaaa.', '..bbbbbffffffffaaaaaaa..',
    '...bbbffffffffffaaaaaa..', '....ffffffffffffaaaaa...', '......ffffffffffaaa.....', '........................',
  ],
];

export function countryAt(col: number, row: number, cols: number, own?: unknown): { region: string; town: string } | null {
  const grid = typeof own === 'string' && own !== '' ? own.split('/') : GRIDS.find((g) => g[0]!.length === cols);
  const ch = grid?.[row]?.[col] ?? '.';
  const town = TOWN_OF[ch] ?? '';
  const region = PIECE_OF[COUNTRY_OF[ch] ?? ch] ?? '';
  return region ? { region, town } : null;
}

const TOWN_NAMES: Record<string, string> = {
  Willowbrook: 'town', Leafhollow: 'town_leafhollow', Stillwater: 'town_stillwater', Stonehaven: 'town_stonehaven',
  Frostwick: 'town_frostwick', Sunwell: 'town_sunwell', Reedbank: 'town_reedbank', Emberstead: 'town_emberstead',
};

// ------------------------------------------------------------ the game
const phaseOf = (hp: number, max: number): number => (hp > (max * 2) / 3 ? 1 : hp > max / 3 ? 2 : 3);

/** How far the hero is into a dungeon: 1 after a few rooms or a key, 2 map or compass, 3 its spell, 4 the guardian's key. */
export function dungeonProgress(g: Game, d: string): number {
  const spell = spellOf(d);
  if (g.flags.has(`bosskey.${d}`)) return 4;
  if (spell && g.save.progress.spells.includes(spell)) return 3;
  if (g.flags.has(`compass.${d}`) || g.flags.has(`dmap.${d}`)) return 2;
  let rooms = 0;
  for (const f of g.flags) if (f.startsWith(`vis.${d}_`) && ++rooms >= 4) return 1;
  return 0;
}

const spellOf = (d: string): string => DUNGEONS.find((x) => x.id === d)?.spell ?? '';

const TITLE: MusicContext = {
  scene: 'title', mapMusic: '', music: '', world: false, region: '', town: '', map: '', dungeon: '', progress: 0, cleared: false, bossDoor: false, boss: null,
  hunting: 0, enemies: 0, hp: 1, maxHp: 1, menu: false, talking: false, scripted: false, script: '', film: false, asking: false, figures: false, moving: false, keepsakes: 0,
  swimming: false, fishing: false, sounds: [], granted: '',
};

/** Scripts with music of their own, found again by their steps (a running script does not know its name). */
const SCENE_STEPS = new Map<unknown, string>(Object.keys(SCENE_MUSIC).flatMap((id) => (SCRIPTS[id] ? [[SCRIPTS[id], id] as const] : [])));

function sceneOf(g: Game): string {
  if (!g.script.active) return '';
  const now = SCENE_STEPS.get(g.script['steps']);
  if (now !== undefined) return now;
  for (const s of g.script['stack']) {
    const id = SCENE_STEPS.get(s.steps);
    if (id !== undefined) return id;
  }
  return '';
}

/** Parts of the game that other branches bring: read when they are there. */
interface Later {
  /** The tune the game itself would give this spot (it may differ from the map's). */
  placeMusic?(): string;
  cinema?: { active?: boolean; front?: boolean };
}

/** Looks at the game once a frame. Keeps only what it needs to notice changes. */
export function musicReader(): { read(g: Game): MusicContext } {
  let grant: unknown = null;
  let region = '';
  let first = true;
  let stones = 0;
  return {
    read(g) {
      const later = g as unknown as Later;
      const film = later.cinema?.active === true || later.cinema?.front === true;
      if (!g.map && film) return { ...TITLE, film, music: g.music };
      if (!g.map) return TITLE; // nothing is loaded before the first game begins
      const world = g.map.properties.world === true;
      const dungeon = g.dungeonId;
      const room = g.room?.id ?? null;
      let town = '';
      if (world) {
        const col = Math.floor((g.p.x + 5) / TILE / 10);
        const row = Math.floor((g.p.y + 4) / TILE / 9);
        const cols = Math.round(g.map.width / 10);
        const at = countryAt(col, row, cols, g.map.properties.musicGrid);
        // Open sea belongs to the coast he came from.
        region = at?.region ?? (region || 'field');
        town = at?.town ?? '';
        if (cols === 24) {
          for (const e of g.map.entities) {
            if (e.type === 'poi' && e.props.icon === 'town' && Math.max(Math.abs(e.x - g.p.x / TILE), Math.abs(e.y - g.p.y / TILE)) <= 10) town = TOWN_NAMES[String(e.props.name)] ?? '';
          }
        }
      }
      let hunting = 0;
      let enemies = 0;
      let bossDoor = false;
      for (const a of g.actors) {
        if (a.off || a.remove || a.dead) continue;
        const far = Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4);
        if (a.type === 'door') {
          if (a.solid && a.props.lock === 'boss' && far < 64) bossDoor = true;
          continue;
        }
        if (a.team !== 'enemy' || a.type === 'boss') continue;
        if (g.rooms.length > 0 ? a.room !== room : far > 120) continue;
        enemies++;
        if (a.d.hid !== true && far < Math.min(96, a.def?.sight ?? 80) && !g.p.hidden) hunting++;
      }
      const b = g.boss && !g.boss.dead ? g.boss : null;
      const id = b ? String(b.props.boss ?? '') : '';
      const s = g.ui.screen;
      const mapMusic = String(g.map.properties.music ?? (dungeon ? 'dungeon' : 'field'));
      const fresh = g.lastGrant !== null && g.lastGrant !== grant;
      grant = g.lastGrant;
      let granted = fresh && !first ? g.lastGrant!.spec : '';
      // Finds that matter for good: maps, compasses, rings, the big key, and things no shop sells.
      const [what, id2 = ''] = granted.split(':') as [string, string?];
      if (/^(map|compass|ring|bosskey)$/.test(what) || (what === 'item' && ITEMS[id2] !== undefined && !ITEMS[id2].heal && ITEMS[id2].price === undefined)) granted = 'treasure';
      const has = g.relics;
      if (!first && has > stones) granted = 'stone';
      stones = has;
      if (granted === '' && g.sfx.includes('quest') && g.script.toasts[g.script.toasts.length - 1]?.startsWith('Quest complete')) granted = 'quest';
      first = false;
      return {
        scene: g.mode === 'title' || s === 'title' ? 'title' : s === 'credits' ? 'credits' : g.mode === 'gameover' || g.p.dead ? 'gameover' : 'play',
        mapMusic, music: later.placeMusic && g.music === later.placeMusic() ? mapMusic : g.music,
        world, region: world ? region : '', town, map: g.map.id, dungeon,
        progress: dungeon ? dungeonProgress(g, dungeon) : 0,
        cleared: dungeon !== '' && g.flags.has(`restored.${dungeon}`),
        bossDoor,
        boss: b ? { id, optional: id.startsWith('opt_'), awake: b.state !== 'sleep', phase: phaseOf(b.hp, b.maxHp) } : null,
        hunting, enemies, hp: g.save.hp, maxHp: maxHp(g.save),
        menu: s !== 'none' && s !== 'fishing' && s !== 'wheel' && s !== 'shop' && s !== 'waystone',
        talking: g.script.dialog !== null,
        scripted: g.script.active, script: sceneOf(g), film,
        asking: g.script.dialog?.options != null,
        figures: g.actors.some((a) => a.id.startsWith('mem_') && !a.remove),
        moving: g.p.moving,
        keepsakes: (g.save as { keepsakes?: unknown[] }).keepsakes?.length ?? 0,
        swimming: g.p.swim === true,
        fishing: s === 'fishing',
        sounds: g.sfx.slice(),
        granted,
      };
    },
  };
}

/** The whole thing for main.ts: call once a frame, before the frame's sound effects are played and cleared. */
export function musicDirector(): { step(g: Game, dt: number): { state: MusicState; stings: StingId[] } } {
  const reader = musicReader();
  let memory = newDirector();
  return {
    step(g, dt) {
      const r = direct(memory, reader.read(g), dt);
      memory = r.memory;
      return { state: r.state, stings: r.stings };
    },
  };
}
