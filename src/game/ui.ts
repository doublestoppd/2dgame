// Every menu and screen. Layout is in the 160x144 game space; text and fine
// lines land on the hi-res interface grid (see src/game/uikit.ts for the
// theme all screens share). All of it works with any input: up/down +
// Interact to choose, Dodge or Pause to go back, and every row, tab and
// button can also be tapped directly (hot regions, see tap()).

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import type { GameMap } from '../core/mapFormat';
import { regionAt } from '../core/world';
import { isDungeonComplete, isRelicAvailable } from '../core/progression';
import { SPELL_INK } from '../platform/art/spellart';
import { measureText, UI_LINE, wrapUiText } from '../platform/pixelFont';
import { dungeonName, HINTS, ITEMS, KEEPSAKES, QUESTS, REGIONS, RINGS, SHOPS, SPELL_ORDER, SPELLS, TEXT } from './data';
import { bossSpots, completeDungeon, giveAllRings, giveAllSpells, gotoBoss, gotoDungeon, gotoPlace, places, wakeAllWaystones } from './debug';
import { DUNGEONS } from './data';
import { biteDelay, landFish } from './fishing';
import { creditsDim, creditsExtra } from './cinema/title';
import type { Game } from './game';
import { goalSpot, mainGoal } from './goals';
import { openingActive, openingCatch, skipOpening } from './opening';
import { FOG_H, FOG_W, loadSave, maxHp, NAME_MAX, type SaveData, type Settings } from './save';
import { tabletOf } from './tablet';
import { keyName, type Device } from './tips';
import type { Draw } from './types';
import { centerText, dialogLayout, fitText, icon, itemIcon, panel, placeMapNames, type Box, plate, rightText, THEME as T, well } from './uikit';

/** Services the platform provides to menus (storage, files, navigation). */
export interface Host {
  hasSave(): boolean;
  /** Only a save from an older version is there: it cannot be continued. */
  hasOlderSave?(): boolean;
  loadSave(): unknown;
  exportSave(): void;
  /** May resolve with the outcome so the menu can tell the player. */
  importSave(): void | Promise<'ok' | 'bad' | 'old' | 'cancel'>;
  openEditor(): void;
  /** Write the save right now (used before leaving to the title screen). */
  saveNow?(): void;
  /** A new game has begun: it takes the place of the stored one at once, and nothing of that one is kept. */
  beginSave?(): void;
  /** Store the settings on their own (they must hold even before a game is saved). */
  saveSettings?(s: Settings): void;
  /** Editor playtest only: start the playtest again (replaces Save and quit in the pause menu). */
  restartPlaytest?(): void;
}

interface Item {
  label: string;
  right?: string;
  dim?: boolean;
  act: () => void;
  info?: string;
  /** Left (-1) / right (+1) on this row, for values that can be adjusted. */
  side?: (by: number) => void;
  /** Row icon: a uikit icon id, or a sprite id (contains ':') drawn at half size. */
  icon?: string;
  /** How `right` is presented: a slider (value 0..10), a switch, a price in crowns ... */
  kind?: 'slider' | 'toggle' | 'price' | 'tag' | 'go';
  value?: number;
}

/** A tappable area. `i` is a row / key / cell index, or negative for "go back"; `act` overrides both. */
interface Hot { x: number; y: number; w: number; h: number; i: number; act?: () => void }

/**
 * Fixed interface strings are written in capitals (they double as stable row
 * ids for tests and tools); on screen they are shown in sentence case.
 * Anything that already has lower-case letters (names from content) is left alone.
 */
export function nice(s: string): string {
  if (s === '' || /[a-z]/.test(s)) return s;
  return s.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}

/** What is written on an item that can be opened and read (items.json, `letter`). */
export const letterIn = (id: string): string => ITEMS[id]?.letter ?? '';

/** The test menu is for testers: in the editor's playtest, or with ?debug in the address. */
const debugWanted = (g: Game): boolean => g.opts.playtest === true || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'));

/** The tabs along the top of the pause-menu family of screens. */
const TABS: { id: string; icon: string; name: string }[] = [
  { id: 'pause', icon: 'menu', name: 'Menu' },
  { id: 'items', icon: 'bag', name: 'Items' },
  { id: 'quests', icon: 'scroll', name: 'Quests' },
  { id: 'map', icon: 'map', name: 'Map' },
  { id: 'settings', icon: 'sliders', name: 'Settings' },
  { id: 'help', icon: 'pad', name: 'Controls' },
];
// Six tabs, not eight: each closed tab is then about a thumb wide on a phone. Rings share the
// Items tab (it is renamed while a ring is selected) and Debug, a child of Menu, borrows its tab.
const TAB_ALIAS: Record<string, { tab: string; icon: string; name: string }> = {
  rings: { tab: 'items', icon: 'ring', name: 'Rings' },
  debug: { tab: 'pause', icon: 'bug', name: 'Debug' },
};
const PAUSE_ICONS: Record<string, string> = { RESUME: 'play', 'ITEMS AND RINGS': 'bag', 'QUEST LOG': 'scroll', 'DUNGEON MAP': 'map', 'WORLD MAP': 'map', HINT: 'eye', 'SHOW THE ANSWER': 'eye', SETTINGS: 'sliders', CONTROLS: 'pad', 'SKIP THE OPENING': 'play', DEBUG: 'bug', 'SAVE AND QUIT TO TITLE': 'exit', 'RESTART PLAYTEST': 'exit' };
const TITLE_ICONS: Record<string, string> = { CONTINUE: 'play', 'NEW GAME': 'star', 'IMPORT SAVE FILE': 'save', SETTINGS: 'sliders', CONTROLS: 'pad', 'MAP EDITOR': 'map' };

/** Panel that frames the menu screens, and where its rows begin. */
const PX = T.margin;
const PY = T.margin;
const PW = VIEW_W - T.margin * 2;
const PH = VIEW_H - T.margin * 2;
const LIST_TOP = PY + T.header + 0.5;
const FOOT_W = PW - 12;

/** The hint for the room the hero is in, if it has one. */
export function hintFor(g: Game): readonly string[] | null {
  // A spell that waits in its stone comes before everything else: most of what is left here needs it.
  const t = g.dungeonId === '' ? null : tabletOf(g, g.dungeonId);
  if (t?.state === 'waiting') return HINTS.tablet![t.map === g.map.id && t.room === g.room?.id ? 'here' : 'away']!.map((s) => s.replace('{room}', t.name.replace(/^The /, '')));
  // The last guardian is down, and nobody has rung for the people over there yet.
  const bell = g.dungeonId !== '' && g.cond(`boss:${g.dungeonId},!dungeon:${g.dungeonId},relics>=7,!bell.last`) && g.actors.some((a) => a.id === 'gate_bell' && a.room === (g.room?.id ?? null));
  if (bell) return HINTS.bell!.here!;
  return HINTS[g.map?.id ?? '']?.[g.room?.id ?? '0'] ?? null;
}

type ScreenId = 'title' | 'name' | 'confirm' | 'help' | 'pause' | 'items' | 'quests' | 'map' | 'wheel' | 'settings' | 'shop' | 'waystone' | 'fishing' | 'gameover' | 'credits' | 'debug' | 'none';

export { NAME_MAX };
export const DEFAULT_NAMES = ['FINN', 'BISCUIT'] as const;
/** Row height while the touch deck is up (T.row = 14 otherwise). */
export const TOUCH_ROW = 19;
/** The title logo ends here (it is 32 high, drawn at y = 4). */
const TITLE_LOGO_BOTTOM = 37;
const NAME_COLS = 9;
interface NameKey { i: number; x: number; y: number; w: number; h: number }
const KEY_DEL = 26;
const KEY_OK = 27;

/** The controls help: one page per input device, every action on each. */
export const HELP_PAGES: { title: string; rows: [string, string][]; note: string }[] = [
  {
    title: 'KEYBOARD',
    rows: [['MOVE', 'WASD / ARROWS'], ['INTERACT', 'E / ENTER'], ['STRIKE', 'J'], ['SPIN ATTACK', 'HOLD J'], ['WAND SHOT', 'K'], ['CAST SPELL', 'L'], ['DODGE', 'SPACE'], ['SPELL WHEEL', 'Q'], ['ITEMS', 'TAB / I'], ['MAP', 'M'], ['PAUSE', 'ESC / P']],
    note: 'In menus, Interact chooses and Dodge or Pause goes back.',
  },
  {
    title: 'GAMEPAD',
    rows: [['MOVE', 'STICK / D-PAD'], ['INTERACT', 'A'], ['STRIKE', 'X'], ['SPIN ATTACK', 'HOLD X'], ['WAND SHOT', 'B'], ['CAST SPELL', 'RT'], ['DODGE', 'RB'], ['SPELL WHEEL', 'LB'], ['ITEMS', 'Y'], ['MAP', 'VIEW / SELECT'], ['PAUSE', 'MENU / START']],
    note: 'In menus, A chooses and B or RB goes back.',
  },
  {
    title: 'TOUCH',
    rows: [['MOVE', 'LEFT STICK'], ['INTERACT', 'ACT'], ['STRIKE', 'STRIKE'], ['SPIN ATTACK', 'HOLD STRIKE'], ['WAND SHOT', 'SHOT'], ['CAST SPELL', 'SPELL'], ['DODGE', 'DODGE'], ['SPELL WHEEL', 'HOLD SPELL'], ['ITEMS', 'ITEMS'], ['MAP', 'MAP'], ['PAUSE', 'MENU']],
    note: 'ACT shows what it will do. SETUP changes the buttons. FULL makes the game fill the screen.',
  },
];

/** The first fish of the opening: seconds until it bites, and how long it hangs on. */
const FIRST_BITE = 1.6;
const FIRST_WINDOW = 2.5;
/** What he sees when one gets away that morning. */
const MISSED = ['It got away. Here comes another.', 'Missed it. There are plenty more.', "They're lining up down there.", 'This one is slower.'];

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_PINS = 24;
/** The goal's mark on the world map, an arrow pointing down at the place: [x, y, width] of each row. */
const GOAL_FLAG: readonly [number, number, number][] = [[-1, -7, 2], [-1, -6, 2], [-3, -5, 6], [-2, -4, 4], [-1, -3, 2]];

/** Signs of the great landmarks on the world map, one pixel to a character. */
const MAP_SIGNS: Record<string, readonly string[]> = {
  ship: ['...#...', '...##..', '...###.', '...#...', '#######', '.#####.'],
  bones: ['.#####.', '#######', '#..#..#', '#######', '..###..', '..#.#..'],
  tree: ['..###..', '.#####.', '.#####.', '..###..', '...#...', '..###..'],
  stone: ['..###..', '.#####.', '.#.#.#.', '.#####.', '.##.##.', '.#####.'],
  tower: ['..###..', '..#.#..', '..###..', '..#.#..', '..###..', '.#####.'],
  mill: ['#.....#', '.#...#.', '..###..', '..###..', '.#####.', '#.###.#'],
};

export class UI {
  host: Host | null = null;
  /** True while the touch deck is on screen: prompts then name its buttons instead of keys. */
  touch = false;
  /** How much of the room's hint has been asked for since the menu was opened: 0 nothing, 1 the nudge, 2 the answer. */
  private hintStage = 0;
  /** The device used last, for prompts that name a button. */
  device: Device = 'keys';
  /** Cursor row of each parent menu, so coming back from a sub-screen lands where the player left. */
  private memo = new Map<string, number>();
  screen: ScreenId = 'title';
  arg = '';
  private index = 0;
  /** Shop row the last tap chose (-1: none): only a second tap on that row buys. */
  private armed = -1;
  private items: Item[] = [];
  private title = '';
  private scroll = 0;
  private hot: Hot[] = [];
  /** Rows that fit on the current list screen (set by draw, used for paging). */
  private pageRows = 6;
  // title: the stored adventure, summarised beside Continue
  private summary: SaveData | null = null;
  /** The stored save is from an older version: the title says so above NEW GAME. */
  private older = false;
  // naming
  private nameStep = 0;
  private names = ['', ''];
  private gridIndex = 0;
  // map
  private cursor = -1;
  private zoom = 1;
  /** Dungeon floor (map id) shown on the dungeon map. */
  private floor = '';
  // fishing
  /** The float in the water (read by tests and tools). */
  fish = { state: 'wait', t: 0, bite: 0, text: '' };
  /** How many got away on the first morning. */
  private missed = 0;
  // credits
  private creditT = 0;
  /** A picture of the cinema is behind the title menu: its own backdrop and logo stay away. */
  filmed = false;
  private message = '';
  private messageT = 0;
  // controls help
  private page = 0;

  /** Rows of the current list screen (read-only view for tests and tools). */
  get rows(): readonly { label: string; right?: string; dim?: boolean; info?: string }[] {
    return this.items;
  }
  /** Tappable areas of the screen as last drawn (read-only view for tests and tools). */
  get hotRegions(): readonly { x: number; y: number; w: number; h: number; i: number }[] {
    return this.hot;
  }
  get selected(): number {
    return this.index;
  }
  /** Notice currently shown to the player ('' when none). */
  get notice(): string {
    return this.messageT > 0 ? this.message.toUpperCase() : '';
  }
  /** True while the naming screen wants typed letters. */
  get wantsText(): boolean {
    return this.screen === 'name' && this.pending === null;
  }
  /** Names typed so far on the naming screen: [hero, dog]. */
  get typedNames(): readonly string[] {
    return this.names;
  }

  open(screen: ScreenId, arg = ''): void {
    this.pending = { screen, arg };
  }
  private pending: { screen: ScreenId; arg: string } | null = { screen: 'title', arg: '' };
  /** True while a screen requested with open() has not been shown yet. */
  get hasPending(): boolean {
    return this.pending !== null;
  }

  private enter(g: Game, screen: ScreenId, arg: string): void {
    if (screen === 'waystone' && this.awakeStones(g) < 2) {
      // Nowhere to travel to yet: one line instead of a list that only says HERE.
      this.enter(g, 'none', '');
      g.say('', 'No other waystone is lit yet.');
      return;
    }
    const from = this.screen;
    // Leaving play, the game-over screen or a finished game starts every menu at the top again.
    if (from === 'none' || from === 'gameover' || from === 'credits' || (screen === 'title' && from === 'pause')) this.memo.clear();
    else this.memo.set(`${from}:${this.arg}`, this.index);
    this.screen = screen;
    this.arg = arg;
    this.index = 0;
    if (from === 'none') this.hintStage = 0;
    this.armed = -1;
    this.scroll = 0;
    this.message = '';
    this.messageT = 0;
    if (screen === 'none') {
      this.memo.clear();
      g.mode = 'play';
      return;
    }
    const fromTitle = screen === 'title' || screen === 'name' || (screen === 'confirm' && arg !== 'opening') || ((screen === 'settings' || screen === 'help') && arg === 'title');
    g.mode = fromTitle ? 'title' : screen === 'gameover' ? 'gameover' : screen === 'credits' ? 'ending' : 'menu';
    if (screen === 'title') g.music = 'title';
    if (screen === 'name') {
      this.nameStep = 0;
      this.names = ['', ''];
      this.gridIndex = 0;
    }
    if (screen === 'map') {
      this.cursor = -1;
      this.zoom = 1;
      this.floor = g.map?.id ?? '';
    }
    if (arg !== 'opening') this.missed = 0;
    if (screen === 'fishing') this.fish = { state: 'wait', t: 0, bite: arg === 'opening' ? FIRST_BITE : biteDelay(g), text: '' };
    if (screen === 'credits') this.creditT = 0;
    this.wheelAimed = false;
    if (screen === 'wheel') this.index = Math.max(0, SPELL_ORDER.indexOf((g.save.spell ?? 'flame') as 'flame'));
    // The controls help opens on the page for the device in use.
    if (screen === 'help') this.page = this.helpPages()[0]!;
    this.build(g);
    // Back in a parent menu (pause, title, the debug root): the cursor returns to the row it was left on.
    const kept = screen === 'pause' || screen === 'title' || (screen === 'debug' && arg === '') ? this.memo.get(`${screen}:${arg}`) : undefined;
    if (kept !== undefined) this.index = Math.min(kept, Math.max(0, this.items.length - 1));
    if (screen === 'confirm') this.index = 0;
    if (screen === 'items' && arg === 'rings') {
      // The Rings tab: the same list, opened at the first ring.
      this.arg = 'pause';
      this.index = Math.max(0, this.items.findIndex((it) => it.icon === 'icon:ring'));
    }
    g.sfx.push('menu');
  }

  private close(g: Game): void {
    this.enter(g, 'none', '');
  }

  /** A setting changed: rebuild the rows and store it (in a running game). */
  private changed(g: Game): void {
    if (this.arg !== 'title') g.requestSave();
    // Settings are also kept on their own, so they hold before a game is ever saved.
    this.host?.saveSettings?.(g.save.settings);
    this.build(g);
  }

  private say(text: string): void {
    this.message = text;
    this.messageT = 2.5;
  }

  /** Let the player pick a save file; a file that is not a save changes nothing and says so. */
  private importSave(g: Game): void {
    const r = this.host?.importSave();
    if (!r) return;
    void r.then((res) => {
      if (this.screen !== 'title') return;
      if (res === 'bad' || res === 'old') {
        this.say(res === 'old' ? 'That save is from an older version of the game. Nothing was changed.' : 'That file is not a save file. Nothing was changed.');
        g.sfx.push('deny');
      }
    });
  }

  /** Rebuild the rows of the current list screen from live game state. */
  private build(g: Game): void {
    const s = g.save;
    const items: Item[] = [];
    const go = (screen: ScreenId, arg = ''): (() => void) => () => this.enter(g, screen, arg);
    this.title = '';
    switch (this.screen) {
      case 'title':
        if (this.host?.hasSave()) {
          items.push({
            label: 'CONTINUE',
            act: () => {
              // Settings changed on the title screen carry into the game.
              const settings = { ...s.settings };
              if (!g.loadGame(this.host?.loadSave())) this.say('Your saved game could not be loaded.');
              else {
                g.save.settings = settings;
                this.screen = 'none';
              }
            },
          });
        }
        items.push({ label: 'NEW GAME', act: go(this.host?.hasSave() ? 'confirm' : 'name') });
        // With a saved game present, importing asks first: the file replaces it.
        items.push({ label: 'IMPORT SAVE FILE', act: this.host?.hasSave() ? go('confirm', 'import') : () => this.importSave(g) });
        items.push({ label: 'SETTINGS', act: go('settings', 'title') });
        items.push({ label: 'CONTROLS', act: go('help', 'title') });
        if (!g.opts.playtest) items.push({ label: 'MAP EDITOR', act: () => this.host?.openEditor() });
        for (const it of items) it.icon = TITLE_ICONS[it.label];
        this.summary = this.host?.hasSave() ? loadSave(this.host.loadSave()) : null;
        this.older = this.host?.hasOlderSave?.() ?? false;
        break;
      case 'confirm':
        if (this.arg === 'opening') {
          this.title = 'SKIP THE OPENING?';
          const info = "You'll start by the lake.";
          items.push({ label: 'NO, KEEP PLAYING', icon: 'back', info, act: () => this.close(g) });
          items.push({ label: 'YES, SKIP IT', icon: 'play', info, act: () => { this.close(g); skipOpening(g); } });
          break;
        }
        if (this.arg === 'import') {
          this.title = 'IMPORT A SAVE FILE?';
          const info = 'The save file you choose will replace your saved game.';
          items.push({ label: 'NO, KEEP MY SAVE', icon: 'back', info, act: go('title') });
          items.push({ label: 'YES, CHOOSE A FILE', icon: 'star', info, act: () => { this.enter(g, 'title', ''); this.importSave(g); } });
          break;
        }
        this.title = 'START A NEW GAME?';
        items.push({ label: 'NO, KEEP MY SAVE', icon: 'back', info: 'A new game will replace your saved game.', act: go('title') });
        items.push({ label: 'YES, START OVER', icon: 'star', info: 'A new game will replace your saved game.', act: go('name') });
        break;
      case 'pause':
        this.title = 'PAUSED';
        items.push({ label: 'RESUME', act: () => this.close(g) });
        items.push({ label: 'ITEMS AND RINGS', act: go('items', 'pause') });
        items.push({ label: 'QUEST LOG', act: go('quests') });
        items.push({ label: g.dungeonId ? 'DUNGEON MAP' : 'WORLD MAP', act: go('map', 'pause') });
        // Help with the room he is in, only for those who ask: a nudge first, the plain answer when asked again.
        if (hintFor(g)) {
          const [nudge = '', plain = ''] = hintFor(g)!;
          items.push({
            label: this.hintStage === 1 ? 'SHOW THE ANSWER' : 'HINT', info: ['A small hint for this room.', nudge, plain][this.hintStage]!,
            act: () => {
              this.hintStage = Math.min(2, this.hintStage + 1);
              this.build(g);
            },
          });
        }
        items.push({ label: 'SETTINGS', act: go('settings') });
        items.push({ label: 'CONTROLS', act: go('help') });
        if (openingActive(g)) items.push({ label: 'SKIP THE OPENING', info: 'Go straight to the lake.', act: go('confirm', 'opening') });
        if (debugWanted(g)) items.push({ label: 'DEBUG', info: 'TESTING TOOLS: TELEPORT, BOSSES, CHEATS', act: go('debug') });
        // An editor playtest has no title screen worth going to: it starts over instead.
        if (this.host?.restartPlaytest) items.push({ label: 'RESTART PLAYTEST', act: () => this.host?.restartPlaytest?.() });
        else items.push({
          label: 'SAVE AND QUIT TO TITLE',
          act: () => {
            // The autosave loop does not run on the title screen: save first.
            if (this.host?.saveNow) this.host.saveNow();
            else g.requestSave();
            this.enter(g, 'title', '');
          },
        });
        for (const it of items) it.icon = PAUSE_ICONS[it.label];
        break;
      case 'items': {
        this.title = 'ITEMS AND RINGS';
        for (const [id, n] of Object.entries(s.items)) {
          const def = ITEMS[id];
          if (n <= 0 || !def) continue;
          items.push({
            label: def.name, right: `X${n}`, info: def.desc, icon: itemIcon(id, !!def.heal),
            act: () => {
              const letter = letterIn(id);
              if (letter) {
                this.close(g);
                g.run([['letter', letter]]);
                return;
              }
              if (def.heal && s.hp < maxHp(s)) {
                s.items[id] = n - 1;
                g.grant(`heal:${def.heal}`);
                g.sfx.push('item');
                g.requestSave();
                this.say(`You used a ${def.name}.`);
              } else {
                this.say(def.heal ? 'Your hearts are already full.' : "You can't use this here.");
                g.sfx.push('deny');
              }
              this.build(g);
            },
          });
        }
        for (const id of s.rings) {
          const on = s.equipped.includes(id);
          items.push({
            label: RINGS[id]?.name ?? id, right: on ? 'WORN' : 'RING', info: RINGS[id]?.desc ?? '', icon: 'icon:ring', kind: 'tag',
            act: () => {
              if (on) s.equipped = s.equipped.filter((r) => r !== id);
              else if (s.equipped.length < 2) s.equipped.push(id);
              else {
                this.say('You can only wear two rings.');
                g.sfx.push('deny');
              }
              g.requestSave();
              this.build(g);
            },
          });
        }
        if (items.length === 0) items.push({ label: 'NO ITEMS YET', dim: true, info: 'Tonics, rings and quest items you find are listed here.', act: () => undefined });
        items.push({ label: 'BACK', icon: 'back', act: () => this.back(g) });
        break;
      }
      case 'quests': {
        this.title = 'QUEST LOG';
        // The main story always comes first, worked out from the game as it stands.
        const goal = mainGoal(g);
        items.push({ label: goal.title, info: goal.text, icon: 'star', kind: 'tag', act: () => undefined });
        const ids = Object.keys(s.quests).sort((a, b) => Number(s.quests[a] === 'done') - Number(s.quests[b] === 'done'));
        for (const id of ids) {
          const q = QUESTS[id];
          if (!q) continue;
          const done = s.quests[id] === 'done';
          items.push({ label: q.name, right: done ? 'DONE' : '', dim: done, info: q.stages[s.quests[id]!] ?? '', icon: done ? 'check' : 'scroll', kind: 'tag', act: () => undefined });
        }
        if (items.length === 1) items.push({ label: 'NO SIDE QUESTS YET', dim: true, info: 'Talk to people in the towns. Some of them need help.', act: () => undefined });
        items.push({ label: 'BACK', icon: 'back', act: () => this.back(g) });
        break;
      }
      case 'settings':
        this.title = 'SETTINGS';
        const volInfo = this.touch ? 'Tap - or + to change the volume.' : 'Press left or right to change the volume.';
        // Interact steps a volume up by 2 (wrapping to 0); left / right fine-tune by 1.
        const vol = (key: 'music' | 'sfx', by: number): void => {
          const v = s.settings[key];
          s.settings[key] = by === 0 ? (v >= 10 ? 0 : Math.min(10, v + 2)) : Math.max(0, Math.min(10, v + by));
          if (key === 'sfx') g.sfx.push('item');
          this.changed(g);
        };
        items.push({ label: 'MUSIC VOLUME', right: `- ${s.settings.music} +`, icon: 'music', kind: 'slider', value: s.settings.music, info: volInfo, act: () => vol('music', 0), side: (by) => vol('music', by) });
        items.push({ label: 'SOUND VOLUME', right: `- ${s.settings.sfx} +`, icon: 'sound', kind: 'slider', value: s.settings.sfx, info: volInfo, act: () => vol('sfx', 0), side: (by) => vol('sfx', by) });
        const flash = (): void => {
          s.settings.reduceFlash = !s.settings.reduceFlash;
          this.changed(g);
        };
        items.push({ label: 'REDUCE FLASHES', right: s.settings.reduceFlash ? 'ON' : 'OFF', icon: 'flash', kind: 'toggle', info: 'Makes screen flashes and shaking weaker.', act: flash, side: flash });
        if (this.arg !== 'title') {
          items.push({ label: 'EXPORT SAVE FILE', icon: 'save', info: 'Downloads a copy of your saved game.', act: () => { g.requestSave(); this.host?.exportSave(); this.say('Your save file was exported.'); } });
        }
        items.push({ label: 'BACK', icon: 'back', act: go(this.arg === 'title' ? 'title' : 'pause') });
        break;
      case 'shop': {
        const shop = SHOPS[this.arg];
        this.title = shop?.name ?? 'SHOP';
        for (const [i, st] of (shop?.stock ?? []).entries()) {
          if (st.cond !== undefined && !g.cond(st.cond)) continue;
          const flag = `bought.${this.arg}.${i}`;
          const sold = st.once === true && g.flags.has(flag);
          const [kind, id = ''] = st.item.split(':');
          const name = kind === 'ring' ? (RINGS[id]?.name ?? id) : kind === 'item' ? (ITEMS[id]?.name ?? id) : kind === 'fragment' ? 'Heart Fragment' : st.item;
          const info = kind === 'ring' ? (RINGS[id]?.desc ?? '') : kind === 'item' ? (ITEMS[id]?.desc ?? '') : kind === 'fragment' ? 'Four heart fragments make one new heart.' : '';
          items.push({
            label: name, right: sold ? 'SOLD' : `${st.price}C`, dim: sold || s.crowns < st.price, info, kind: sold ? 'tag' : 'price', value: st.price,
            icon: kind === 'ring' ? 'icon:ring' : kind === 'fragment' ? 'icon:fragment' : itemIcon(kind === 'item' ? id : '', kind === 'item' && !!ITEMS[id]?.heal),
            act: () => {
              if (sold) return;
              if (s.crowns < st.price) {
                this.say("You don't have enough crowns.");
                g.sfx.push('deny');
                return;
              }
              s.crowns -= st.price;
              g.grant(st.item, st.once ? flag : '');
              this.say(`You bought ${kind === 'ring' ? 'the ' : kind === 'fragment' || ITEMS[id]?.heal ? 'a ' : ''}${name}.`);
              this.build(g);
            },
          });
        }
        items.push({ label: 'LEAVE', icon: 'back', act: () => this.close(g) });
        break;
      }
      case 'waystone':
        this.title = 'WAYSTONES';
        for (const [id, m] of g.maps) {
          for (const e of m.entities) {
            if (e.type !== 'waystone' || !g.flags.has(`ws.${e.id}`)) continue;
            const here = e.id === this.arg;
            items.push({
              label: String(e.props.name ?? e.id), right: here ? 'HERE' : '', dim: here, icon: 'stone', kind: 'tag',
              act: () => {
                if (here) return;
                this.close(g);
                g.sfx.push('relic');
                g.travel(id, `at_${e.id}`);
              },
            });
          }
        }
        items.push({ label: 'STAY', icon: 'back', act: () => this.close(g) });
        break;
      case 'debug': {
        const c = g.cheats;
        const done = (text: string): void => {
          g.requestSave();
          this.build(g);
          this.say(text);
        };
        // Teleports leave the menu; the screen is cleared without re-entering play twice.
        const jump = (ok: boolean): void => {
          if (!ok) return this.say('That place is missing. Go back to the title screen.');
          this.screen = 'none';
          this.items = [];
          g.requestSave();
        };
        const toggle = (key: keyof typeof c, label: string, info: string): void => {
          const flip = (): void => {
            c[key] = !c[key];
            this.build(g);
          };
          items.push({ label, right: c[key] ? 'ON' : 'OFF', kind: 'toggle', info, act: flip, side: flip });
        };
        if (this.arg === 'dungeons') {
          this.title = 'DEBUG: DUNGEONS';
          for (const d of DUNGEONS) {
            items.push({ label: d.name, right: `T${d.tier}`, kind: 'tag', icon: 'skull', info: 'GO TO THE ENTRANCE WITH ALL EARLIER PAIRS FINISHED', act: () => jump(gotoDungeon(g, d.id)) });
          }
          items.push({ label: 'BACK', icon: 'back', act: go('debug') });
        } else if (this.arg === 'bosses') {
          this.title = 'DEBUG: BOSSES';
          const tag = { boss: 'BOSS', miniboss: 'MINI', final: 'FINAL', optional: 'OPT' } as const;
          for (const b of bossSpots(g)) {
            const info = b.kind === 'boss' ? 'EARLIER PAIRS FINISHED, THIS DUNGEON\'S SPELL GRANTED' : b.kind === 'miniboss' ? 'EARLIER PAIRS FINISHED, THE SPELL BACK IN ITS TABLET' : b.kind === 'final' ? 'ALL EIGHT DUNGEONS FINISHED' : 'OPTIONAL BOSS: NOTHING ELSE IS GRANTED';
            items.push({ label: b.name, right: tag[b.kind], kind: 'tag', icon: 'skull', info, act: () => jump(gotoBoss(g, b)) });
          }
          items.push({ label: 'BACK', icon: 'back', act: go('debug') });
        } else if (this.arg === 'places') {
          this.title = 'DEBUG: PLACES';
          for (const p of places(g)) items.push({ label: p.name, icon: 'pin', act: () => jump(gotoPlace(g, p.map, p.spawn)) });
          items.push({ label: 'BACK', icon: 'back', act: go('debug') });
        } else {
          this.title = 'DEBUG';
          items.push({ label: 'GO TO DUNGEON', kind: 'go', icon: 'skull', act: go('debug', 'dungeons') });
          items.push({ label: 'GO TO BOSS', kind: 'go', icon: 'skull', act: go('debug', 'bosses') });
          items.push({ label: 'GO TO PLACE', kind: 'go', icon: 'pin', act: go('debug', 'places') });
          toggle('invincible', 'INVINCIBLE', 'NOTHING CAN HURT YOU');
          toggle('oneHit', 'ONE-HIT KILLS', 'ANY DAMAGE YOU DEAL IS FATAL');
          toggle('noCooldown', 'NO COOLDOWNS', 'SPELLS, WAND AND DODGE ARE ALWAYS READY');
          toggle('noclip', 'WALK THROUGH WALLS', 'PITS AND WATER STILL APPLY');
          items.push({ label: 'FULL HEAL', act: () => { s.hp = maxHp(s); done('HEALED.'); } });
          items.push({ label: 'ALL SPELLS', act: () => { giveAllSpells(g); done('ALL EIGHT SPELLS LEARNED.'); } });
          items.push({ label: '+1 HEART', act: () => { s.fragments += 4; s.hp = maxHp(s); done('ONE MORE HEART.'); } });
          items.push({ label: '+500 CROWNS', act: () => { s.crowns += 500; done('500 CROWNS ADDED.'); } });
          items.push({ label: 'ALL RINGS', act: () => { giveAllRings(g); done('EVERY RING ADDED.'); } });
          if (g.dungeonId) {
            items.push({ label: 'KEYS FOR THIS DUNGEON', info: '5 SMALL KEYS, GATEWAY KEY, MAP, COMPASS', act: () => { const d = g.dungeonId; s.keys[d] = (s.keys[d] ?? 0) + 5; g.setFlag(`bosskey.${d}`); g.setFlag(`dmap.${d}`); g.setFlag(`compass.${d}`); done('KEYS ADDED.'); } });
          }
          items.push({ label: 'WAKE ALL WAYSTONES', info: 'ALSO REVEALS THE WHOLE WORLD MAP', act: () => { wakeAllWaystones(g); done('WAYSTONES AWAKE. MAP REVEALED.'); } });
          items.push({ label: 'FINISH ALL DUNGEONS', info: 'UNLOCKS THE BREACH AND THE FINALE', act: () => { g.setFlag('has_wand'); for (const d of DUNGEONS) completeDungeon(g, d.id); done('ALL EIGHT GATEWAYS CLOSED.'); } });
          items.push({ label: 'BACK', icon: 'back', act: go('pause') });
        }
        break;
      }
      case 'gameover':
        this.title = 'YOU WENT DOWN.';
        items.push({ label: 'CONTINUE', icon: 'play', info: 'You keep everything you found.', act: () => { this.screen = 'none'; g.respawn(); } });
        items.push({ label: 'QUIT TO TITLE', icon: 'exit', act: () => this.enter(g, 'title', '') });
        break;
      default:
        break;
    }
    this.items = items;
    // Screens without rows (wheel, map ...) keep their own cursor.
    if (items.length > 0) this.index = Math.min(this.index, items.length - 1);
  }

  update(g: Game, dt: number): void {
    if (this.pending) {
      const p = this.pending;
      this.pending = null;
      this.enter(g, p.screen, p.arg);
      return;
    }
    const input = g.input;
    this.messageT = Math.max(0, this.messageT - dt);
    const back = input.wasPressed('dodge') || input.wasPressed('pause') || input.wasPressed('ranged');
    switch (this.screen) {
      case 'name': return this.updateName(g, back);
      case 'map': return this.updateMap(g, back || input.wasPressed('map'));
      case 'wheel': return this.updateWheel(g, back);
      case 'fishing': return this.updateFishing(g, dt, back);
      case 'help': {
        const turn = input.menuX() + (input.wasPressed('interact') ? 1 : 0);
        if (turn !== 0) {
          this.turnHelp(g, turn);
        } else if (back) this.enter(g, this.arg === 'title' ? 'title' : 'pause', '');
        return;
      }
      case 'credits':
        this.creditT += dt * (input.isHeld('interact') ? 4 : 1);
        if (this.creditT > this.creditLines(g).length + 18 + creditsExtra(g, this.arg) || input.wasPressed('pause')) this.enter(g, 'title', '');
        return;
      default:
        break;
    }
    const step = input.menuY();
    if (step !== 0 && this.items.length > 0) {
      this.armed = -1;
      this.index = (this.index + step + this.items.length) % this.items.length;
      g.sfx.push('tick');
      this.messageT = 0;
    }
    const side = input.menuX();
    if (side !== 0 && this.items[this.index]?.side) {
      g.sfx.push('tick');
      this.items[this.index]!.side!(side);
    } else if (input.wasPressed('interact')) {
      g.sfx.push('select');
      this.items[this.index]?.act();
    } else if (back || (this.screen === 'items' && input.wasPressed('inventory'))) this.back(g);
  }

  /** Leave the current list screen the way Dodge / Pause does. */
  private back(g: Game): void {
    if (this.screen === 'title' || this.screen === 'gameover') return;
    if (this.screen === 'pause' || this.screen === 'shop' || this.screen === 'waystone') this.close(g);
    else if (this.screen === 'debug' && this.arg !== '') this.enter(g, 'debug', '');
    else if (this.screen === 'confirm' && this.arg === 'opening') this.enter(g, 'pause', '');
    else if (this.screen === 'confirm' || (this.screen === 'settings' && this.arg === 'title')) this.enter(g, 'title', '');
    // Items opened straight from play (its own button) closes straight back to play.
    else if (this.screen === 'items' && this.arg !== 'pause') this.close(g);
    else this.enter(g, 'pause', '');
  }

  // ----------------------------------------------------------- naming
  /**
   * The keyboard of the naming screen, row by row. With keys or a pad: 9
   * letters a row and DEL / OK in a row of their own. On a touch screen the
   * keys are larger (8 a row, 19 x 19 game pixels each), and DEL and OK
   * finish the last row of letters.
   */
  private nameKeys(): { rows: NameKey[][]; x0: number; pitch: number } {
    const rows: NameKey[][] = [];
    if (this.touch) {
      // (Inside the gold line of the panel on both sides.)
      const x0 = 8.5;
      const pitch = 18;
      for (let i = 0; i < LETTERS.length; i++) (rows[Math.floor(i / 8)] ??= []).push({ i, x: x0 + (i % 8) * pitch, y: 42 + Math.floor(i / 8) * 19, w: pitch - 1, h: 19 });
      rows[3]!.push({ i: KEY_DEL, x: x0 + 2 * pitch, y: 99, w: 3 * pitch - 1, h: 19 }, { i: KEY_OK, x: x0 + 5 * pitch, y: 99, w: 3 * pitch - 1, h: 19 });
      return { rows, x0, pitch };
    }
    const x0 = 8.5;
    const pitch = 16;
    for (let i = 0; i < LETTERS.length; i++) {
      const row = Math.floor(i / NAME_COLS);
      (rows[row] ??= []).push({ i, x: x0 + (i % NAME_COLS) * pitch + (row === 2 ? 8 : 0), y: 43 + row * 18, w: 15, h: 18 });
    }
    rows.push([{ i: KEY_DEL, x: x0, y: 98, w: 71, h: 18 }, { i: KEY_OK, x: x0 + 72, y: 98, w: 71, h: 18 }]);
    return { rows, x0, pitch };
  }

  private updateName(g: Game, back: boolean): void {
    const input = g.input;
    const mx = input.menuX();
    const my = input.menuY();
    // The keys as they are laid out (see nameKeys): rows of letters, with DEL and OK as wide keys in the last row.
    const K = this.nameKeys();
    const rows = K.rows;
    let row = Math.max(0, rows.findIndex((r) => r.some((k) => k.i === this.gridIndex)));
    let col = Math.max(0, rows[row]!.findIndex((k) => k.i === this.gridIndex));
    const wide = (k: NameKey): boolean => k.i >= KEY_DEL;
    // A letter's column is its place in the row; a wide key counts as the column it starts at.
    const firstCol = (k: NameKey): number => Math.round((k.x - K.x0) / K.pitch);
    if (mx !== 0) {
      const n = rows[row]!.length;
      col = (col + mx + n) % n;
    }
    if (my !== 0) {
      const from = rows[row]![col]!;
      row = (row + my + rows.length) % rows.length;
      const to = rows[row]!;
      // Keep the column roughly in place when moving between letters and the wide keys.
      const want = wide(from) ? Math.max(this.nameCol, firstCol(from)) : col;
      const x = K.x0 + want * K.pitch + 1;
      if (to.some(wide)) {
        col = to.findIndex((k) => x >= k.x && x < k.x + k.w + 1);
        if (col < 0) col = to.length - 1;
      } else col = Math.min(want, to.length - 1);
    }
    if (mx !== 0 || my !== 0) {
      const k = rows[row]![col]!;
      this.gridIndex = k.i;
      if (!wide(k)) this.nameCol = col;
      g.sfx.push('tick');
    }
    if (back) return this.nameKey(g, KEY_DEL);
    if (input.wasPressed('interact')) this.nameKey(g, this.gridIndex);
  }
  private nameCol = 0;

  /** A character typed on a real keyboard while naming: a letter, 'DEL' or 'OK'. */
  typeChar(g: Game, ch: string): void {
    if (!this.wantsText) return;
    if (ch === 'DEL') return this.nameKey(g, KEY_DEL);
    if (ch === 'OK') return this.nameKey(g, KEY_OK);
    const i = LETTERS.indexOf(ch.toUpperCase());
    if (i < 0 || ch.length !== 1) return;
    this.nameKey(g, i);
    // Typists finish with Enter: park the cursor on OK.
    this.gridIndex = KEY_OK;
  }

  private nameKey(g: Game, i: number): void {
    const cur = this.names[this.nameStep]!;
    if (i < LETTERS.length) {
      if (cur.length < NAME_MAX) {
        this.names[this.nameStep] = cur + LETTERS[i];
        g.sfx.push('select');
      } else g.sfx.push('deny');
    } else if (i === KEY_DEL) {
      g.sfx.push('tick');
      if (cur.length > 0) this.names[this.nameStep] = cur.slice(0, -1);
      else if (this.nameStep === 1) this.nameStep = 0;
      else this.enter(g, 'title', '');
    } else {
      g.sfx.push('select');
      if (cur.length === 0) this.names[this.nameStep] = DEFAULT_NAMES[this.nameStep]!;
      if (this.nameStep === 0) {
        this.nameStep = 1;
        this.gridIndex = 0;
        this.nameCol = 0;
      } else {
        // Settings chosen on the title screen carry into the new game.
        const settings = { ...g.save.settings };
        this.screen = 'none';
        g.newGame(this.names[0]!, this.names[1]!);
        g.save.settings = settings;
        this.host?.beginSave?.();
      }
    }
  }

  // -------------------------------------------------------------- map
  private updateMap(g: Game, back: boolean): void {
    if (back) return this.arg === 'pause' ? this.enter(g, 'pause', '') : this.close(g);
    const input = g.input;
    if (g.dungeonId) {
      // Left / right leaf through the floors of this dungeon.
      const floors = this.floors(g);
      const turn = input.menuX();
      if (turn !== 0 && floors.length > 1) {
        const at = Math.max(0, floors.findIndex((m) => m.id === this.floor));
        this.floor = floors[(at + turn + floors.length) % floors.length]!.id;
        g.sfx.push('tick');
      }
      return;
    }
    if (input.wasPressed('inventory') || input.wasPressed('wheel')) this.setZoom(g, this.zoom === 1 ? 2 : 1);
    if (this.cursor < 0) {
      const w = g.map.width * TILE;
      const h = g.map.height * TILE;
      this.cursor = g.map.properties.world === true ? Math.floor((g.p.y / h) * FOG_H) * FOG_W + Math.floor((g.p.x / w) * FOG_W) : (FOG_H / 2) * FOG_W + FOG_W / 2;
    }
    let cx = this.cursor % FOG_W;
    let cy = Math.floor(this.cursor / FOG_W);
    const mv = input.move;
    this.scroll += 1;
    if (this.scroll % 4 === 0) {
      if (Math.abs(mv.x) > 0.5) cx = Math.max(0, Math.min(FOG_W - 1, cx + Math.sign(mv.x)));
      if (Math.abs(mv.y) > 0.5) cy = Math.max(0, Math.min(FOG_H - 1, cy + Math.sign(mv.y)));
    }
    this.cursor = cy * FOG_W + cx;
    if (input.wasPressed('interact')) this.togglePin(g);
  }

  /** Every floor (map) of the dungeon the hero is in, in order. */
  private floors(g: Game): GameMap[] {
    const dn = g.dungeonId;
    return [...g.maps.values()].filter((m) => String(m.properties.dungeon ?? '') === dn).sort((a, b) => a.id.localeCompare(b.id));
  }

  private setZoom(g: Game, z: number): void {
    if (z === this.zoom) return void g.sfx.push('deny');
    this.zoom = z;
    g.sfx.push('tick');
  }

  private togglePin(g: Game): void {
    const pins = g.save.pins;
    const i = pins.indexOf(this.cursor);
    if (i >= 0) pins.splice(i, 1);
    else if (pins.length < MAX_PINS) pins.push(this.cursor);
    else return void g.sfx.push('deny');
    g.sfx.push('select');
    g.requestSave();
  }

  /** How many waystones the hero has woken. */
  private awakeStones(g: Game): number {
    let n = 0;
    for (const m of g.maps.values()) for (const e of m.entities) if (e.type === 'waystone' && g.flags.has(`ws.${e.id}`)) n++;
    return n;
  }

  // ------------------------------------------------------------ wheel
  /** Slots of the wheel that hold a learned spell, in wheel order. */
  private knownSlots(g: Game): number[] {
    return SPELL_ORDER.map((id, i) => (g.save.progress.spells.includes(id) ? i : -1)).filter((i) => i >= 0);
  }

  private wheelAimed = false;
  private updateWheel(g: Game, back: boolean): void {
    const input = g.input;
    const mv = input.move;
    const known = this.knownSlots(g);
    // The cursor only ever rests on a learned spell.
    let to = this.index;
    if ((mv.y === 0 && Math.abs(mv.x) === 1) || (mv.x === 0 && Math.abs(mv.y) === 1)) {
      // A plain Left / Right or Up / Down (keys, d-pad): one step round the learned spells for each tap
      // (Right and Down go clockwise, Left and Up the other way).
      const at = known.indexOf(this.index);
      const by = input.menuX() || input.menuY();
      if (by !== 0 && known.length > 0) to = known[(Math.max(0, at) + by + known.length) % known.length]!;
    } else if (Math.hypot(mv.x, mv.y) > 0.6) {
      // Any other direction (stick, drag, diagonals) points at the wheel: the nearest learned spell to it.
      const want = ((Math.atan2(mv.y, mv.x) + Math.PI / 2) / (Math.PI / 4) + 8) % 8;
      const off = (i: number): number => Math.min(Math.abs(i - want), 8 - Math.abs(i - want));
      for (const i of known) if (!known.includes(to) || off(i) < off(to) - 1e-6) to = i;
    }
    if (to !== this.index) {
      this.index = to;
      g.sfx.push('tick');
    }
    // The button kept down since it opened, a direction, and let go: that one.
    if (input.isHeld('wheel') && !this.touch && Math.hypot(mv.x, mv.y) > 0.6) this.wheelAimed = true;
    if (input.wasPressed('interact') || input.wasPressed('spell') || (this.wheelAimed && input.wasReleased('wheel'))) this.pickSpell(g, this.index);
    else if (input.wasPressed('wheel')) {
      // Quick-cycle: each further press of the wheel button readies the next known spell.
      const next = known.find((i) => i > this.index) ?? known[0];
      if (next !== undefined) {
        this.index = next;
        g.save.spell = SPELL_ORDER[next]!;
        g.requestSave();
        g.sfx.push('tick');
      }
    } else if (back) this.close(g);
  }

  private pickSpell(g: Game, i: number): void {
    const id = SPELL_ORDER[i]!;
    if (g.save.progress.spells.includes(id)) {
      g.save.spell = id;
      g.requestSave();
      g.sfx.push('select');
      this.close(g);
    } else g.sfx.push('deny');
  }

  // ---------------------------------------------------------- fishing
  private updateFishing(g: Game, dt: number, back: boolean): void {
    const f = this.fish;
    const press = g.input.wasPressed('interact');
    f.t += dt;
    if (f.state === 'wait') {
      if (back) return this.close(g);
      if (press && this.arg === 'opening') {
        // That morning nothing is lost by pulling too soon: the float stays in the water.
        if (f.t > 0.3) f.text = 'Not yet. Watch the float.';
      } else if (press) {
        f.state = 'done';
        f.t = 0;
        f.text = 'Too early. The fish swam away.';
      } else if (f.t >= f.bite) {
        f.state = 'bite';
        f.t = 0;
        g.sfx.push('bite');
      }
    } else if (f.state === 'bite') {
      // (Every one that gets away makes the next one bolder, and slower to go.)
      const window = this.arg === 'opening' ? FIRST_WINDOW + this.missed * 1.5 : 0.6 + g.ring('angler');
      if (press && this.arg === 'opening') {
        g.sfx.push('splash');
        this.close(g);
        openingCatch(g);
      } else if (f.t > window && this.arg === 'opening') {
        this.missed = Math.min(4, this.missed + 1);
        this.fish = { state: 'wait', t: 0, bite: Math.max(0.7, FIRST_BITE - this.missed * 0.3), text: MISSED[this.missed - 1]! };
      } else if (press) {
        const got = landFish(g, this.arg);
        if (got) {
          const { fish, pay } = got;
          f.text = `You caught ${/^[AEIOU]/.test(fish.name) ? 'an' : 'a'} ${fish.name}! You sold it for ${pay} ${pay === 1 ? 'crown' : 'crowns'}.`;
          g.sfx.push('item');
        }
        f.state = 'done';
        f.t = 0;
      } else if (f.t > window) {
        f.state = 'done';
        f.t = 0;
        f.text = 'Too late. The fish got away.';
      }
    } else if (press || back) {
      if (press && f.t > 0.3) this.enter(g, 'fishing', this.arg);
      else if (back) this.close(g);
    }
  }

  private creditLines(g: Game): string[] {
    return (TEXT.credits ?? 'ECHOES OF ALDERMERE').replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog).split('\n').flatMap((l) => (l.trim() === '' ? [''] : wrapUiText(l, VIEW_W - 16)));
  }

  /** Go back from any screen (tap on a BACK area). */
  private leave(g: Game): void {
    g.sfx.push('tick');
    if (this.screen === 'wheel' || this.screen === 'fishing') this.close(g);
    else if (this.screen === 'map') this.updateMap(g, true);
    else if (this.screen === 'help') this.enter(g, this.arg === 'title' ? 'title' : 'pause', '');
    else this.back(g);
  }

  /** Where the rows and the footer of a list screen go. */
  /** Height of a list row in game pixels: 14 with keys or a pad, 19 under a thumb (on the title: as much of that as fits under the logo). */
  private rowPitch(): number {
    if (!this.touch) return T.row;
    if (this.screen !== 'title') return TOUCH_ROW;
    const room = VIEW_H - 4 - TITLE_LOGO_BOTTOM - (this.summary || this.older ? 19 : 0);
    return Math.max(T.row, Math.min(TOUCH_ROW, Math.floor(room / Math.max(1, Math.min(this.items.length, 6)))));
  }

  private layout(): { top: number; pitch: number; rows: number; x0: number; w: number; footTop: number; footLines: number; detail: boolean } {
    // Under a thumb the rows are taller (a longer list scrolls); the title keeps its six rows clear of the logo.
    const pitch = this.rowPitch();
    const n = this.items.length;
    if (this.screen === 'title') return { top: VIEW_H - 4 - Math.min(n, 6) * pitch, pitch, rows: 6, x0: 62, w: 94, footTop: 0, footLines: 0, detail: false };
    if (this.screen === 'confirm') return { top: 82, pitch, rows: 2, x0: 22, w: 116, footTop: 0, footLines: 0, detail: false };
    if (this.screen === 'gameover') return { top: 84, pitch, rows: 2, x0: 30, w: 100, footTop: 0, footLines: 0, detail: false };
    // Items and shops show the chosen thing large in a detail pane; other screens a line or more of help.
    const detail = this.screen === 'items' || this.screen === 'shop';
    let lines = this.screen === 'pause' ? 1 : 2;
    for (const it of this.items) lines = Math.max(lines, wrapUiText(nice(it.info ?? ''), detail ? FOOT_W - 24 : FOOT_W).length);
    lines = Math.min(lines, 5);
    const footH = detail ? Math.max(24, lines * UI_LINE + 11) : lines * UI_LINE + 3.5;
    const top = LIST_TOP + (this.screen === 'items' || this.screen === 'quests' ? 11 : 0);
    const footTop = PY + PH - 1 - footH;
    return { top, pitch, rows: Math.max(1, Math.floor((footTop - top) / pitch)), x0: PX + 3, w: PW - 6, footTop, footLines: lines, detail };
  }

  /** A tap / click on the game screen, in native pixels. */
  tap(g: Game, x: number, y: number): void {
    if (g.cinema.front) return g.cinema.skip(g);
    if (g.mode === 'play') {
      const d = g.script.dialog;
      if (!d) return;
      if (d.options) {
        // Each choice is a row of its own; a tap anywhere else does nothing (no accidental answers).
        const L = dialogLayout(d.speaker !== '', (d.pages[0] ?? []).length, d.options.length, false, d.top, d.small);
        const i = L.options.findIndex((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
        if (i >= 0) g.script.choose(g, i);
      } else g.script.next(g);
      return;
    }
    for (const h of this.hot) {
      if (x < h.x || y < h.y || x >= h.x + h.w || y >= h.y + h.h) continue;
      if (h.act) h.act();
      else if (h.i < 0) this.leave(g);
      else if (this.screen === 'name') this.nameKey(g, h.i);
      else if (this.screen === 'wheel') this.pickSpell(g, h.i);
      else if (this.screen === 'map') {
        // First tap moves the cursor (and shows what is there); a second tap on it pins.
        if (this.cursor === h.i) this.togglePin(g);
        else {
          this.cursor = h.i;
          g.sfx.push('tick');
        }
      } else if (this.screen === 'shop' && this.armed !== h.i && this.items[h.i]?.kind === 'price') {
        // Wares: the first tap chooses the row and shows what it is; a second tap on it buys.
        // The row that is lit when the shop opens has not been chosen by anyone yet, so it counts as new too.
        this.index = h.i;
        this.armed = h.i;
        this.messageT = 0;
        g.sfx.push('tick');
      } else {
        this.index = h.i;
        g.sfx.push('select');
        this.items[h.i]?.act();
      }
      return;
    }
    if (this.screen === 'fishing' || this.screen === 'credits') g.input.tapAction('interact');
  }

  // ------------------------------------------------------------- draw
  draw(g: Game, d: Draw): void {
    this.hot = [];
    switch (this.screen) {
      case 'none': return;
      case 'title': return this.drawTitle(g, d);
      case 'name': return this.drawName(g, d);
      case 'help': return this.drawHelp(g, d);
      case 'map': return this.drawMap(g, d);
      case 'wheel': return this.drawWheel(g, d);
      case 'fishing': return this.drawFishing(g, d);
      case 'credits': return this.drawCredits(g, d);
      case 'confirm':
        this.drawBackdrop(d, 0.72);
        panel(d, 14, 34, VIEW_W - 28, this.touch ? 90 : 80);
        centerText(d, nice(this.title), VIEW_W / 2, 41, T.gold, { bold: true });
        d.rect(24, 50, VIEW_W - 48, 0.5, T.line);
        wrapUiText(nice(this.items[0]?.info ?? ''), VIEW_W - 52).slice(0, 3).forEach((l, i) => centerText(d, l, VIEW_W / 2, 56 + i * UI_LINE, T.dim));
        this.drawRows(g, d);
        return;
      case 'gameover': {
        d.rect(0, 0, VIEW_W, VIEW_H, '#12060c', 0.82);
        for (let i = 0; i < 5; i++) d.rect(0, i * 3, VIEW_W, 3, T.ink, 0.5 - i * 0.1);
        for (let i = 0; i < 5; i++) d.rect(0, VIEW_H - 3 - i * 3, VIEW_W, 3, T.ink, 0.5 - i * 0.1);
        centerText(d, nice(this.title), VIEW_W / 2, 34, T.bad, { bold: true, size: 2, outline: true });
        d.rect(50, 54, 60, 0.5, T.bad, 0.6);
        d.rect(VIEW_W / 2 - 1, 53, 2, 2.5, T.bad);
        centerText(d, nice(this.items[0]?.info ?? ''), VIEW_W / 2, 62, T.dim);
        this.drawRows(g, d);
        return;
      }
      default:
        break;
    }
    // The framed list screens: pause family, shop, waystones.
    d.rect(0, 0, VIEW_W, VIEW_H, T.ink, 0.62);
    panel(d, PX, PY, PW, PH);
    const hub = this.screen !== 'shop' && this.screen !== 'waystone' && this.arg !== 'title';
    if (hub) this.drawTabs(g, d, this.screen === 'items' && this.items[this.index]?.icon === 'icon:ring' ? 'rings' : this.screen);
    else this.drawHeader(g, d, this.screen === 'shop' ? 'bag' : this.screen === 'waystone' ? 'stone' : 'sliders', nice(this.title), this.screen === 'shop' ? g.save.crowns : -1);
    if (this.screen === 'items') this.drawStatusStrip(g, d);
    if (this.screen === 'quests') this.drawQuestStrip(g, d);
    const L = this.drawRows(g, d);
    // Footer: what the chosen row is, or the latest notice.
    d.rect(PX + 4, L.footTop, PW - 8, 0.5, T.line);
    const it = this.items[this.index];
    const note = this.messageT > 0;
    let info = nice(note ? this.message : (it?.info ?? ''));
    if (this.screen === 'pause' && info === '') {
      const s = g.save;
      info = `${s.hero} & ${s.dog}  \u2022  ${playtime(s.playtime)}  \u2022  ${g.relics}/8 stones`;
    }
    if (L.detail) {
      const y = L.footTop + 2.5;
      well(d, PX + 5, y, 19, 19);
      if (it?.icon?.includes(':')) d.sprite(it.icon, 0, PX + 6.5, y + 1.5);
      else if (it?.icon) icon(d, it.icon, PX + 10.5, y + 5.5, T.dim);
      const tx = PX + 28;
      d.text(fitText(nice(it?.label ?? ''), FOOT_W - 24, { bold: true }), tx, y + 1, it?.dim ? T.dim : T.text, { bold: true });
      if (this.screen === 'shop' && it?.icon) {
        const owned = this.ownedText(g, this.index);
        if (owned !== '') rightText(d, owned, PX + PW - 6, y + 1, T.dim);
      }
      wrapUiText(info, FOOT_W - 24).slice(0, L.footLines).forEach((l, i) => d.text(l, tx, y + 8.5 + i * UI_LINE, note ? T.gold : T.blue));
    } else wrapUiText(info, FOOT_W).slice(0, L.footLines).forEach((l, i) => d.text(l, PX + 6, L.footTop + 2.5 + i * UI_LINE, note ? T.gold : this.screen === 'pause' && !it?.info ? T.faint : T.blue));
  }

  /** How many of a shop row's goods the player already has ('' when that says nothing). */
  private ownedText(g: Game, i: number): string {
    const st = SHOPS[this.arg]?.stock[i];
    if (!st) return '';
    const [kind, id = ''] = st.item.split(':');
    if (kind === 'item') return `Owned ${g.save.items[id] ?? 0}`;
    if (kind === 'ring') return g.save.rings.includes(id) ? 'Owned' : '';
    if (kind === 'fragment') return `${g.save.fragments % 4} of 4`;
    return '';
  }

  /** Dim whatever is behind (the game, or the title scene). */
  private drawBackdrop(d: Draw, alpha: number): void {
    if (this.arg === 'title' || this.screen === 'name' || (this.screen === 'confirm' && this.arg !== 'opening')) this.drawScene(d, false);
    d.rect(0, 0, VIEW_W, VIEW_H, T.ink, alpha);
  }

  /** Header of a screen outside the pause family: icon, title, purse, close button. */
  private drawHeader(g: Game, d: Draw, ic: string, title: string, crowns: number): void {
    const y = PY + 3;
    d.rect(PX + 3, y, PW - 6, T.header - 3, T.ink, 0.55);
    d.rect(PX + 3, PY + T.header, PW - 6, 0.5, T.trimDim);
    icon(d, ic, PX + 6, y + 2.5, T.gold, T.trimDim);
    let right = PX + PW - 3 - 15;
    this.closeButton(g, d, right, PY);
    if (crowns >= 0) {
      const t = String(crowns);
      rightText(d, t, right - 3, y + 4.5, T.gold, { bold: true });
      right -= measureText(t, { bold: true }) + 12;
      d.sprite('crown', 0, right, y + 2.5);
    }
    d.text(fitText(title, right - (PX + 18), { bold: true }), PX + 17, y + 4.5, T.gold, { bold: true });
  }

  private closeButton(g: Game, d: Draw, x: number, y: number): void {
    icon(d, 'close', x + 3.5, y + 5.5, T.dim);
    this.hot.push({ x, y: 0, w: VIEW_W - x, h: PY + T.header + 1, i: -1 });
    void g;
  }

  /** The tab strip of the pause family: every screen one tap away, the open one named. */
  private drawTabs(g: Game, d: Draw, active: string): void {
    const y = PY + 3;
    const h = T.header - 3;
    d.rect(PX + 3, y, PW - 6, h, T.ink, 0.55);
    d.rect(PX + 3, PY + T.header, PW - 6, 0.5, T.trimDim);
    const closeX = PX + PW - 3 - 15;
    const total = closeX - (PX + 3);
    const small = 19;
    const wide = total - small * (TABS.length - 1);
    const alias = TAB_ALIAS[active];
    const activeTab = alias?.tab ?? active;
    let x = PX + 3;
    for (const t of TABS) {
      const on = t.id === activeTab;
      const w = on ? wide : small;
      if (on) {
        plate(d, x, y, w, h + 0.5, T.panel);
        d.rect(x + 1, y, w - 2, 1, T.teal);
        icon(d, alias?.icon ?? t.icon, x + 3, y + 2.5, T.gold, T.trim);
        d.text(fitText(alias?.name ?? t.name, w - 14, { bold: true }), x + 13, y + 4.5, T.gold, { bold: true });
      } else icon(d, t.icon, x + 5.5, y + 2.5, T.dim, T.faint);
      const id = t.id;
      this.hot.push({
        x, y: 0, w, h: PY + T.header + 1, i: -2,
        act: () => {
          // The open tab does nothing, except from Debug, which sits under Menu's tab.
          if (id === active) return;
          if (id === activeTab && active !== 'debug') return;
          g.sfx.push('tick');
          if (id === 'pause') this.enter(g, 'pause', '');
          else if (id === 'items' || id === 'map') this.enter(g, id, 'pause');
          else this.enter(g, id as ScreenId, '');
        },
      });
      x += w;
    }
    this.closeButton(g, d, closeX, PY);
  }

  /** Items screen: what the hero carries at a glance, and the two ring slots. */
  private drawStatusStrip(g: Game, d: Draw): void {
    const s = g.save;
    const y = LIST_TOP + 0.5;
    let x = PX + 6;
    const chip = (sprite: string, text: string): void => {
      d.sprite(sprite, 0, x, y, { scale: 0.5 });
      d.text(text, x + 9.5, y + 2, T.text);
      x += 12 + measureText(text) + 5;
    };
    chip('icon:relic', `${g.relics}/8`);
    chip('icon:fragment', `${s.fragments % 4}/4`);
    chip('icon:crowns', String(s.crowns));
    // Two ring slots, filled as rings are worn.
    const rx = PX + PW - 6 - 21;
    rightText(d, 'Worn', rx - 3, y + 2, T.dim);
    for (let i = 0; i < 2; i++) {
      const on = i < s.equipped.length;
      well(d, rx + i * 11, y - 0.5, 10, 10, on);
      if (on) d.sprite('icon:ring', 0, rx + i * 11 + 1, y + 0.5, { scale: 0.5 });
      else d.rect(rx + i * 11 + 4, y + 4, 2, 1, T.faint);
    }
    d.rect(PX + 4, y + 10, PW - 8, 0.5, T.line);
  }

  /** Quest log: how many tasks are open and how many are finished (finished ones sort last). */
  private drawQuestStrip(g: Game, d: Draw): void {
    const y = LIST_TOP + 0.5;
    const all = Object.keys(g.save.quests).filter((id) => QUESTS[id]);
    const done = all.filter((id) => g.save.quests[id] === 'done').length;
    icon(d, 'scroll', PX + 6, y, T.teal, T.text);
    // (The story is a task like any other.)
    d.text(`Active ${all.length - done + (mainGoal(g).id === 'end' ? 0 : 1)}`, PX + 16, y + 2, T.text);
    const t = `Completed ${done}`;
    rightText(d, t, PX + PW - 6, y + 2, done > 0 ? T.ok : T.faint);
    icon(d, 'check', PX + PW - 17 - measureText(t), y, done > 0 ? T.ok : T.faint);
    d.rect(PX + 4, y + 10, PW - 8, 0.5, T.line);
  }

  /** The rows of a list screen with their tap targets, paging buttons and scrollbar. */
  private drawRows(g: Game, d: Draw): ReturnType<UI['layout']> {
    const L = this.layout();
    const { top, pitch, x0 } = L;
    const n = this.items.length;
    this.pageRows = L.rows;
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + L.rows) this.scroll = this.index - L.rows + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, n - L.rows)));
    const paged = n > L.rows;
    const w = paged ? L.w - 15 : L.w;
    const title = this.screen === 'title';
    const anyIcon = this.items.some((it) => it.icon);
    for (let r = 0; r < L.rows; r++) {
      const i = this.scroll + r;
      const it = this.items[i];
      if (!it) break;
      const y = top + r * pitch;
      // What a row holds stays 14 high, centred in a taller row.
      const cy = y + (pitch - T.row) / 2;
      const on = i === this.index;
      if (title) plate(d, x0, y + 0.5, w, pitch - 1, T.ink, on ? 0.9 : 0.55);
      if (on) {
        plate(d, x0, y + 0.5, w, pitch - 1, T.sel);
        d.rect(x0, y + 2, 1.5, pitch - 4, T.teal);
        d.rect(x0 + 2, y + 0.5, w - 4, 0.5, '#4d4880');
      } else if (r > 0 && !title) d.rect(x0 + 4, y, w - 8, 0.5, T.line, 0.6);
      const color = it.dim ? T.faint : on ? T.white : T.text;
      let tx = x0 + 5;
      if (it.icon) {
        if (it.icon.includes(':')) d.sprite(it.icon, 0, tx, cy + 3, { scale: 0.5, alpha: it.dim ? 0.5 : 1 });
        else icon(d, it.icon, tx, cy + 3, it.dim ? T.faint : on ? T.gold : T.dim, it.dim ? T.faint : on ? T.trim : T.faint);
      } else if (anyIcon) d.rect(tx + 3, cy + 6.5, 2, 1, it.dim ? T.line : T.faint);
      if (anyIcon) tx += 11;
      const rw = this.drawValue(g, d, it, i, x0 + w - 4, cy, on);
      d.text(fitText(nice(it.label), x0 + w - 6 - rw - tx, { bold: on }), tx, cy + 5, color, { bold: on });
      this.hot.push({ x: x0, y, w, h: pitch, i });
    }
    if (paged) {
      // Page up / down buttons with the scroll position between them.
      const bx = x0 + L.w - 14;
      const bottom = top + L.rows * pitch;
      const page = (dir: number): void => {
        const to = Math.max(0, Math.min(n - 1, this.index + dir * Math.max(1, this.pageRows - 1)));
        g.sfx.push(to === this.index ? 'deny' : 'tick');
        this.index = to;
        this.armed = -1;
      };
      for (const [by, dir] of [[top, -1], [bottom - 14, 1]] as const) {
        const can = dir < 0 ? this.scroll > 0 : this.scroll + L.rows < n;
        well(d, bx, by + 0.5, 14, 13);
        icon(d, dir < 0 ? 'up' : 'down', bx + 3, by + 6, can ? T.gold : T.faint);
        // The whole scroll column is the target: its upper half pages up, its lower half down.
        const half = (bottom - top) / 2;
        this.hot.push({ x: bx - 1, y: dir < 0 ? top : top + half, w: 15 + (title ? 0 : 3), h: half, i: -3, act: () => page(dir) });
      }
      const ty = top + 16;
      const th = bottom - 16 - ty;
      d.rect(bx + 6, ty, 2, th, T.ink);
      const thumb = Math.max(4, (th * L.rows) / n);
      d.rect(bx + 6, ty + ((th - thumb) * this.scroll) / Math.max(1, n - L.rows), 2, thumb, T.trim);
    }
    return L;
  }

  /** The right-hand side of a row: a value, a tag, a slider, a switch or a price. Returns its width. */
  private drawValue(g: Game, d: Draw, it: Item, i: number, right: number, y: number, on: boolean): number {
    if (it.kind === 'slider') {
      // [-] ten notches [+]: both ends are buttons of their own.
      const bw = 18;
      const track = 42;
      const pad = (this.rowPitch() - T.row) / 2;
      const x = right - bw * 2 - track + 3;
      const v = it.value ?? 0;
      for (const [bx, sign, by] of [[x, '-', -1], [right - bw + 3, '+', 1]] as const) {
        well(d, bx + 1, y + 1.5, bw - 2, 11, on);
        centerText(d, sign, bx + bw / 2 + 0.5, y + 5 - (sign === '-' ? 1 : 0), by < 0 ? (v > 0 ? T.text : T.faint) : v < 10 ? T.text : T.faint, { bold: true });
        this.hot.push({ x: bx, y: y - pad, w: bw + (by > 0 ? 2 : 0), h: T.row + pad * 2, i, act: () => { this.index = i; g.sfx.push('tick'); it.side?.(by); } });
      }
      for (let k = 0; k < 10; k++) d.rect(x + bw + 1.5 + k * 4, y + 5 - (k < v ? 1 : 0), 3, k < v ? 5 : 3, k < v ? (on ? T.teal : T.tealDim) : T.line);
      return bw * 2 + track;
    }
    if (it.kind === 'toggle') {
      const isOn = it.right === 'ON';
      const x = right - 20;
      plate(d, x, y + 3.5, 20, 8, T.ink);
      plate(d, x + 0.5, y + 4, 19, 7, isOn ? T.tealDim : T.plate);
      plate(d, x + (isOn ? 11 : 1), y + 4.5, 8, 6, isOn ? T.teal : T.faint);
      rightText(d, isOn ? 'On' : 'Off', x - 3, y + 5, isOn ? T.teal : T.dim);
      return 24 + measureText('Off');
    }
    if (it.kind === 'price') {
      const t = String(it.value ?? 0);
      rightText(d, t, right, y + 5, it.dim ? T.bad : T.gold, { bold: true, alpha: it.dim ? 0.8 : 1 });
      const w = measureText(t, { bold: true });
      d.sprite('crown', 0, right - w - 10, y + 3, { alpha: it.dim ? 0.6 : 1 });
      return w + 11;
    }
    if (it.kind === 'go') {
      d.text('>', right - 3, y + 5, on ? T.gold : T.faint, { bold: true });
      return 5;
    }
    const raw = it.right ?? '';
    if (raw === '') return 0;
    // Counts read "x3"; states (Worn, Sold, Here, Done ...) are small tags.
    const count = /^X\d+$/.test(raw);
    const text = count ? `\u00d7${raw.slice(1)}` : nice(raw);
    const strong = raw === 'WORN' || raw === 'HERE' || raw === 'DONE';
    if (it.kind === 'tag' && strong) {
      const w = measureText(text) + 6;
      plate(d, right - w, y + 3, w, 8, raw === 'DONE' ? T.plate : T.tealDim);
      rightText(d, text, right - 3, y + 5, raw === 'DONE' ? T.ok : T.white);
      return w;
    }
    rightText(d, text, right, y + 5, it.dim || it.kind === 'tag' ? T.dim : T.ok);
    return measureText(text);
  }

  // ------------------------------------------------------------ title
  /** The lake at dusk: drifting stars, far hills, the jetty with the fisherman and his dog. */
  private drawScene(d: Draw, people: boolean): void {
    if (this.filmed) return;
    const t = d.time;
    const sky = ['#0f1630', '#131d3b', '#182646', '#1e3152', '#273f5f', '#33506b', '#476573', '#637c78'];
    const horizon = 86;
    sky.forEach((c, i) => d.rect(0, Math.floor((i * horizon) / sky.length), VIEW_W, Math.ceil(horizon / sky.length) + 1, c));
    for (let i = 0; i < 34; i++) {
      const x = (i * 53 + Math.floor(t * (1 + (i % 3)) * 0.6)) % VIEW_W;
      const y = (i * 37) % 62;
      d.rect(x, y, i % 5 === 0 ? 1 : 0.5, i % 5 === 0 ? 1 : 0.5, i % 4 ? '#8fb3cf' : '#e8f4ff', 0.45 + 0.4 * Math.sin(t * (1.3 + (i % 4) * 0.5) + i));
    }
    // Moon, low over the far shore, with a soft ring.
    const mx = 28;
    const my = 56;
    for (let r = -8; r <= 8; r++) {
      const hw = Math.sqrt(64 - r * r);
      d.rect(mx - hw - 2, my + r, hw * 2 + 4, 1, '#cfe6ef', 0.07);
      if (Math.abs(r) <= 6) {
        const w2 = Math.sqrt(36 - r * r);
        d.rect(mx - w2, my + r, w2 * 2, 1, '#f3ecd0');
      }
    }
    d.rect(mx - 3, my - 2, 2, 2, '#ddd3ae');
    d.rect(mx + 1, my + 1, 1.5, 1.5, '#ddd3ae');
    // Two ranges of hills sliding past at different speeds, then a dark tree line.
    const ridge = (base: number, amp: number, speed: number, color: string, k: number): void => {
      for (let x = 0; x < VIEW_W; x += 2) {
        const u = x + t * speed;
        const h = base + Math.sin(u * 0.045 * k + k) * amp + Math.sin(u * 0.11 * k) * amp * 0.4;
        d.rect(x, Math.round(h), 2, horizon - Math.round(h), color);
      }
    };
    ridge(72, 5, 0.8, '#2b4560', 1);
    ridge(78, 4, 1.6, '#1f3348', 1.7);
    for (let x = 0; x < VIEW_W; x += 3) {
      const u = Math.floor((x + t * 2.4) / 3);
      const h = 2 + ((u * 7919) % 5);
      d.rect(x, horizon - h, 3, h, '#14222f');
    }
    // The lake, with the moon's path broken into slow glints.
    const water = ['#1a3346', '#17303f', '#142a38', '#122530', '#0f1f29'];
    water.forEach((c, i) => d.rect(0, horizon + i * 12, VIEW_W, 12, c));
    d.rect(0, horizon, VIEW_W, 0.5, '#6f9aa6', 0.6);
    for (let i = 0; i < 14; i++) {
      const y = horizon + 3 + i * 4;
      const sway = Math.sin(t * 1.2 + i * 0.9) * (2 + i * 0.3);
      const w = 3 + ((i * 5) % 7) + Math.sin(t * 2 + i) * 1.5;
      d.rect(mx - w / 2 + sway, y, w, 0.5 + (i % 2) * 0.5, '#f3ecd0', 0.55 - i * 0.03);
    }
    for (let i = 0; i < 9; i++) {
      const x = (i * 41 + Math.floor(t * 3)) % (VIEW_W + 20) - 10;
      d.rect(x, horizon + 8 + ((i * 29) % 46), 6 + (i % 3) * 2, 0.5, '#6f9aa6', 0.25);
    }
    // The jetty.
    for (const px of [8, 34, 52]) d.rect(px, 116, 2, 14, '#2a1d1a');
    d.rect(0, 114, 58, 4, '#4a3428');
    d.rect(0, 114, 58, 1, '#6b4c38');
    for (let x = 6; x < 58; x += 9) d.rect(x, 114, 0.5, 4, '#2a1d1a', 0.7);
    d.rect(0, 118, 58, 1, '#1a1210', 0.6);
    if (people) {
      d.sprite('hum:hero', 0, 16, 99);
      d.sprite('dog:sit', t % 5 > 3.8 ? Math.floor(t * 6) % 2 : 0, 30, 96);
    }
    // Fireflies over the reeds.
    for (let i = 0; i < 5; i++) {
      const x = 8 + i * 11 + Math.sin(t * 0.7 + i * 2.1) * 6;
      const y = 92 + Math.cos(t * 0.9 + i * 1.3) * 7;
      d.rect(x, y, 1, 1, '#f4e27a', 0.35 + 0.45 * Math.sin(t * 3 + i * 1.7));
    }
  }

  private drawTitle(g: Game, d: Draw): void {
    this.drawScene(d, true);
    if (!this.filmed) d.sprite('title_logo', 0, 16, 4);
    // The stored adventure, summarised: who, how far, how long.
    const s = this.summary;
    if (s && this.messageT <= 0) {
      const on = this.items[this.index]?.label === 'CONTINUE';
      const x = 62;
      const y = VIEW_H - 4 - Math.min(this.items.length, 6) * this.rowPitch() - 19;
      plate(d, x, y, 94, 18, T.ink, 0.8);
      d.rect(x + 2, y + 0.5, 90, 0.5, on ? T.trim : T.trimDim);
      d.text(fitText(`${s.hero} & ${s.dog}`, 86, { bold: true }), x + 4, y + 3, on ? T.gold : T.text, { bold: true });
      let cx = x + 4;
      const stat = (ic: string, text: string, c1: string, c2: string): void => {
        icon(d, ic, cx, y + 9, c1, c2);
        d.text(text, cx + 9.5, y + 11, T.dim);
        cx += 12 + measureText(text) + 3;
      };
      stat('heart', String(maxHp(s) / 2), T.bad, '#ff9aa8');
      stat('star', `${relicsOf(s)}/8`, T.gold, T.gold);
      stat('clock', playtime(s.playtime), T.dim, T.ink);
    }
    if (this.older && this.messageT <= 0) {
      const y = VIEW_H - 4 - Math.min(this.items.length, 6) * this.rowPitch() - 19;
      plate(d, 62, y, 94, 18, T.ink, 0.8);
      d.text(fitText('Your saved game is from', 88), 66, y + 3, T.dim);
      d.text(fitText('an older version.', 88), 66, y + 10, T.dim);
    }
    this.drawRows(g, d);
    if (this.messageT > 0) {
      const lines = wrapUiText(nice(this.message), VIEW_W - 24);
      const h = lines.length * UI_LINE + 6;
      panel(d, 6, 44, VIEW_W - 12, h + 2);
      lines.forEach((l, i) => centerText(d, l, VIEW_W / 2, 49 + i * UI_LINE, T.gold));
    }
  }

  // ----------------------------------------------------------- naming
  private drawName(g: Game, d: Draw): void {
    this.drawBackdrop(d, 0.8);
    panel(d, PX, PY, PW, PH);
    const dogStep = this.nameStep === 1;
    centerText(d, dogStep ? 'What is your dog\'s name?' : 'What is your name?', VIEW_W / 2, 8, T.gold, { bold: true });
    // Who is being named, and one slot per allowed letter so the limit is visible.
    well(d, 9, 17, 22, 22);
    if (dogStep) d.sprite('dog:face', 0, 10, 18);
    else d.sprite('hum:hero', 0, 10, 18, { scale: 2, crop: [3, 1, 10, 10] });
    const cur = this.names[this.nameStep]!;
    for (let i = 0; i < NAME_MAX; i++) {
      const x = 36 + i * 14.5;
      const here = i === cur.length;
      well(d, x, 19, 13, 18, here);
      if (cur[i]) centerText(d, cur[i]!, x + 7, 24, T.gold, { bold: true, size: 2 });
      else if (here && Math.floor(d.time * 2.5) % 2 === 0) d.rect(x + 3, 32, 7, 1, T.teal);
    }
    // A big keyboard: every key is a tap target with no gaps between them.
    const key = (i: number, label: string, x: number, y: number, w: number, h: number, big: boolean): void => {
      const on = i === this.gridIndex;
      plate(d, x, y, w, h - 1, on ? T.teal : T.ink);
      plate(d, x + 0.5, y + 0.5, w - 1, h - 2.5, on ? T.sel : T.plate);
      d.rect(x + 1.5, y + 1, w - 3, 0.5, on ? '#6d66a8' : '#34324f');
      if (big) centerText(d, label, x + w / 2 + 0.5, y + 4, on ? T.white : T.text, { size: 2 });
      else centerText(d, label, x + w / 2, y + 6, on ? T.white : T.text, { bold: true });
      this.hot.push({ x, y, w: w + 1, h, i });
    };
    for (const row of this.nameKeys().rows) {
      for (const k of row) key(k.i, k.i === KEY_DEL ? (cur.length > 0 ? 'Delete' : 'Back') : k.i === KEY_OK ? 'OK' : LETTERS[k.i]!, k.x, k.y, k.w, k.h, k.i < KEY_DEL);
    }
    centerText(d, cur.length > 0 ? `Up to ${NAME_MAX} letters. Choose OK to finish.` : 'Choose letters or type a name.', VIEW_W / 2, 121, T.dim);
    if (cur.length === 0) centerText(d, `Choose OK now to use the name ${DEFAULT_NAMES[this.nameStep]}.`, VIEW_W / 2, 129, T.faint);
    void g;
  }

  // --------------------------------------------------------- controls
  /** Pages the controls help offers: under a thumb only the touch one (a key or pad press puts the deck away, and all are back). */
  private helpPages(): number[] {
    const all = HELP_PAGES.map((_p, i) => i);
    return this.touch ? all.filter((i) => HELP_PAGES[i]!.title === 'TOUCH') : all;
  }

  private turnHelp(g: Game, by: number): void {
    const pages = this.helpPages();
    if (pages.length < 2) return;
    this.page = pages[(pages.indexOf(this.page) + by + pages.length) % pages.length]!;
    g.sfx.push('tick');
  }

  private drawHelp(g: Game, d: Draw): void {
    const pages = this.helpPages();
    if (!pages.includes(this.page)) this.page = pages[0]!;
    const fromTitle = this.arg === 'title';
    if (fromTitle) this.drawBackdrop(d, 0.8);
    else d.rect(0, 0, VIEW_W, VIEW_H, T.ink, 0.62);
    panel(d, PX, PY, PW, PH);
    if (fromTitle) this.drawHeader(g, d, 'pad', 'Controls', -1);
    else this.drawTabs(g, d, 'help');
    // One segment per device; each can be tapped.
    const sw = (PW - 10) / pages.length;
    pages.forEach((i, slot) => {
      const p = HELP_PAGES[i]!;
      const x = PX + 5 + slot * sw;
      const on = i === this.page;
      plate(d, x + 0.5, LIST_TOP + 1, sw - 1, 12, on ? T.sel : T.plate);
      if (on) d.rect(x + 2, LIST_TOP + 12, sw - 4, 1, T.teal);
      centerText(d, nice(p.title), x + sw / 2, LIST_TOP + 5, on ? T.white : T.dim, { bold: on });
      this.hot.push({ x, y: LIST_TOP, w: sw, h: T.row, i, act: () => { if (this.page !== i) g.sfx.push('tick'); this.page = i; } });
    });
    const pg = HELP_PAGES[this.page]!;
    const top = LIST_TOP + 17;
    pg.rows.forEach(([what, how], i) => {
      const y = top + i * 8.5;
      if (i % 2 === 0) d.rect(PX + 5, y - 2, PW - 10, 8.5, T.plate, 0.5);
      d.text(nice(what), PX + 8, y, T.text);
      rightText(d, how, PX + PW - 8, y, T.ok, { bold: true });
    });
    const ny = top + pg.rows.length * 8.5 + 1;
    d.rect(PX + 4, ny - 1.5, PW - 8, 0.5, T.line);
    wrapUiText(nice(pg.note), FOOT_W).slice(0, 2).forEach((l, i) => d.text(l, PX + 6, ny + 1 + i * UI_LINE, T.blue));
    // A tap anywhere else turns the page.
    this.hot.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, i: 0, act: () => this.turnHelp(g, 1) });
  }

  // ------------------------------------------------------------ wheel
  private drawWheel(g: Game, d: Draw): void {
    d.rect(0, 0, VIEW_W, VIEW_H, T.ink, 0.66);
    const cx = VIEW_W / 2;
    const cy = 59;
    const R = 44;
    // The ring the eight slots sit on, and a pointer towards the chosen one.
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      d.rect(cx + Math.cos(a) * R - 0.5, cy + Math.sin(a) * R - 0.5, 1, 1, T.trimDim, 0.8);
    }
    const sel = (this.index / 8) * Math.PI * 2 - Math.PI / 2;
    for (let k = 3; k < 9; k++) d.rect(cx + Math.cos(sel) * (R - 12 - k * 1.5) - 0.5, cy + Math.sin(sel) * (R - 12 - k * 1.5) - 0.5, 1, 1, T.teal, 1 - k * 0.09);
    for (let i = 0; i < 8; i++) {
      const id = SPELL_ORDER[i]!;
      const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const on = i === this.index;
      const half = on ? 11 : 10;
      const x = Math.round(cx + Math.cos(ang) * R) - half;
      const y = Math.round(cy + Math.sin(ang) * R) - half;
      const has = g.save.progress.spells.includes(id);
      plate(d, x, y, half * 2, half * 2, on ? T.teal : T.ink);
      plate(d, x + 1, y + 1, half * 2 - 2, half * 2 - 2, on ? T.sel : T.panel);
      if (!on) d.rect(x + 2, y + 1, half * 2 - 4, 0.5, has ? T.trimDim : T.line);
      d.sprite(has ? `icon:spell_${id}` : 'icon:locked', 0, x + half - 8, y + half - 8, has ? undefined : { alpha: 0.6 });
      if (id === g.save.spell) {
        // The readied spell wears a gold pip.
        plate(d, x + half * 2 - 5, y - 1, 6, 6, T.ink);
        d.rect(x + half * 2 - 3.5, y + 0.5, 3, 3, T.gold);
      }
      this.hot.push({ x: x - 1, y: y - 1, w: half * 2 + 2, h: half * 2 + 2, i });
    }
    const id = SPELL_ORDER[this.index]!;
    const has = g.save.progress.spells.includes(id);
    plate(d, cx - 31, cy - 10, 62, 20, T.ink, 0.7);
    centerText(d, has ? fitText(SPELLS[id]!.name, 62, { bold: true }) : 'Not yet learned', cx, cy - 6, has ? T.gold : T.dim, { bold: has });
    centerText(d, !has ? 'Locked' : id === g.save.spell ? 'Selected' : 'Select', cx, cy + 3, !has ? T.faint : id === g.save.spell ? T.ok : T.teal);
    const lines = wrapUiText(has ? SPELLS[id]!.desc : "You haven't found this spell yet.", VIEW_W - 20).slice(0, 3);
    // The hint sits on its own dark strip: the dimmed ground behind the wheel can still be bright.
    const hint = this.touch ? 'Slide to a spell and let go, or tap it' : `${keyName('wheel', this.device)}: choose next   ${keyName('talk', this.device)}: pick it`;
    const hw = measureText(hint) + 8;
    plate(d, cx - hw / 2, 112.5, hw, 8, T.ink, 0.85);
    centerText(d, hint, cx, 114.5, T.dim);
    const py = 121;
    panel(d, PX, py, PW, VIEW_H - PY - py);
    const ty = py + (VIEW_H - PY - py - lines.length * UI_LINE) / 2 + 1;
    lines.forEach((l, i) => centerText(d, l, cx, ty + i * UI_LINE, T.text));
    // A tap anywhere else puts the wheel away.
    this.hot.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, i: -1 });
  }

  // ---------------------------------------------------------- fishing
  private drawFishing(g: Game, d: Draw): void {
    const f = this.fish;
    const x = 14;
    const y = 30;
    const w = VIEW_W - 28;
    const h = 84;
    panel(d, x, y, w, h);
    icon(d, 'fish', x + 6, y + 4.5, T.gold, T.trim);
    d.text('Fishing', x + 17, y + 6.5, T.gold, { bold: true });
    d.rect(x + 4, y + 15, w - 8, 0.5, T.trimDim);
    // A strip of water with the float: it bobs while waiting and plunges on a bite.
    const wy = y + 18;
    plate(d, x + 5, wy, w - 10, 22, '#15303f');
    for (let i = 0; i < 6; i++) d.rect(x + 9 + ((i * 23 + Math.floor(d.time * 6)) % (w - 26)), wy + 5 + ((i * 7) % 14), 7, 0.5, '#6f9aa6', 0.45);
    const bite = f.state === 'bite';
    const fx = VIEW_W / 2;
    const fy = wy + 8 + (bite ? 4 + Math.round(Math.sin(d.time * 30)) : Math.round(Math.sin(d.time * 2.5)));
    d.rect(fx - 6, fy + 5, 12, 0.5, '#9fd3e6', 0.7);
    if (bite) d.rect(fx - 9, fy + 6.5, 18, 0.5, '#9fd3e6', 0.5);
    d.rect(fx - 0.5, fy - 5, 1, 4, T.text);
    plate(d, fx - 2, fy - 1, 4, 3, T.bad);
    plate(d, fx - 2, fy + 2, 4, 3, T.white);
    const ty = wy + 27;
    if (f.state === 'wait') {
      if (this.arg === 'opening') {
        centerText(d, f.text === '' ? 'When the float goes under,' : f.text, VIEW_W / 2, ty, T.text);
        const how = this.touch ? 'tap REEL.' : `press ${keyName('fish', this.device)}.`;
        centerText(d, f.text === '' ? how : `When the float goes under, ${how}`, VIEW_W / 2, ty + 9, T.text);
      } else {
        centerText(d, 'Your line is in the water.', VIEW_W / 2, ty, T.text);
        centerText(d, 'Wait for a bite.', VIEW_W / 2, ty + 9, T.dim);
      }
    } else if (bite) {
      centerText(d, '!', fx + 9, wy + 3, T.bad, { bold: true, size: 2 });
      centerText(d, this.touch ? 'Tap REEL now!' : `Press ${keyName('fish', this.device)} now!`, VIEW_W / 2, ty + 3, T.gold, { bold: true });
    } else wrapUiText(nice(f.text), w - 16).slice(0, 2).forEach((l, i) => centerText(d, l, VIEW_W / 2, ty + i * UI_LINE, T.text));
    // Two buttons, also for thumbs: cast / strike, and stop.
    const by = y + h - 18;
    const bw = (w - 14) / 2;
    const button = (bx: number, label: string, act: () => void, strong: boolean): void => {
      plate(d, bx, by, bw, 14, strong ? T.tealDim : T.plate);
      d.rect(bx + 2, by + 0.5, bw - 4, 0.5, strong ? T.teal : T.line);
      centerText(d, label, bx + bw / 2, by + 5, strong ? T.white : T.dim, { bold: strong });
      this.hot.push({ x: bx, y: by, w: bw, h: 14, i: -4, act });
    };
    button(x + 6, f.state === 'done' ? 'Fish again' : bite ? 'Reel in!' : 'Reel in', () => g.input.tapAction('interact'), f.state !== 'wait');
    button(x + 8 + bw, 'Stop', () => this.leave(g), false);
  }

  // ---------------------------------------------------------- credits
  private drawCredits(g: Game, d: Draw): void {
    const dim = creditsDim(g, this.arg, this.creditT, this.creditLines(g).length + 16);
    d.rect(0, 0, VIEW_W, VIEW_H, '#0b0a14', dim);
    if (dim === 1) for (let i = 0; i < 40; i++) d.rect((i * 53) % VIEW_W, (i * 37 + Math.floor(this.creditT * (2 + (i % 3)))) % VIEW_H, i % 6 === 0 ? 1 : 0.5, i % 6 === 0 ? 1 : 0.5, i % 4 ? '#55608a' : '#cfe6ef', 0.5 + 0.4 * Math.sin(d.time * 2 + i));
    const lines = this.creditLines(g);
    lines.forEach((l, i) => {
      const y = Math.round((VIEW_H - this.creditT * 9 + i * 9) * 2) / 2;
      if (y <= -8 || y >= VIEW_H) return;
      // Lines fade in at the bottom edge and out at the top.
      const a = Math.max(0, Math.min(1, (VIEW_H - 6 - y) / 14, (y + 4) / 14));
      const head = l !== '' && l === l.toUpperCase() && /[A-Z]/.test(l);
      centerText(d, l, VIEW_W / 2, y, head ? T.gold : T.text, { bold: head, alpha: a });
    });
    for (let i = 0; i < 4; i++) {
      d.rect(0, i * 2, VIEW_W, 2, '#0b0a14', 0.8 - i * 0.2);
      d.rect(0, VIEW_H - 2 - i * 2, VIEW_W, 2, '#0b0a14', 0.8 - i * 0.2);
    }
  }

  // -------------------------------------------------------------- map
  private drawMap(g: Game, d: Draw): void {
    d.rect(0, 0, VIEW_W, VIEW_H, T.ink, 0.7);
    panel(d, PX, PY, PW, PH);
    this.drawTabs(g, d, 'map');
    const dn = g.dungeonId;
    if (dn) return this.drawDungeonMap(g, d, dn);
    // World map: 48 x 36 cells (3 x 3 a screen) in 120 x 90 px; zoomed in, a quarter of them around the cursor.
    // Below it, the name of the region under the cursor.
    const world = [...g.maps.values()].find((m) => m.properties.world === true);
    const mini = String(world?.properties.minimap ?? '');
    const pal = String(world?.properties.minimapColors ?? '').split(',');
    const ox = PX + 3;
    const oy = PY + T.header + 2;
    const size = 120;
    const high = (size * FOG_H) / FOG_W;
    const z = this.zoom;
    const cs = (size / FOG_W) * z;
    const span = FOG_W / z;
    const rows = FOG_H / z;
    const cur = this.cursor >= 0 ? this.cursor : (FOG_H / 2) * FOG_W + FOG_W / 2;
    const vx = z === 1 ? 0 : Math.max(0, Math.min(FOG_W - span, (cur % FOG_W) - span / 2));
    const vy = z === 1 ? 0 : Math.max(0, Math.min(FOG_H - rows, Math.floor(cur / FOG_W) - rows / 2));
    const sx = (cell: number): number => ox + ((cell % FOG_W) - vx) * cs;
    const sy = (cell: number): number => oy + (Math.floor(cell / FOG_W) - vy) * cs;
    const shown = (cell: number): boolean => cell >= 0 && (cell % FOG_W) >= vx && (cell % FOG_W) < vx + span && Math.floor(cell / FOG_W) >= vy && Math.floor(cell / FOG_W) < vy + rows;
    d.rect(ox - 1, oy - 1, size + 2, high + 2, T.ink);
    const fog = g.save.fog;
    // The grid only changes when the hero explores or the view moves: where the renderer can keep
    // a picture of it, it is painted once and reused.
    const grid = (gd: Draw, gx: number, gy: number): void => {
    for (let y = 0; y < rows; y++) {
      // Unexplored land is a soft weave of rows rather than a flat hole. Cells of one colour that
      // touch are drawn as one strip: a few hundred rectangles a frame instead of 1,728.
      const dark = (vy + y) % 2 ? '#1d1b2c' : '#201e31';
      let from = 0;
      let run = '';
      for (let x = 0; x <= span; x++) {
        const i = (vy + y) * FOG_W + vx + x;
        const color = x === span ? '' : fog[i] === '1' ? (pal[parseInt(mini[i] ?? '0', 36)] ?? '#547e9f') : dark;
        if (color === run) continue;
        if (run !== '') gd.rect(gx + from * cs, gy + y * cs, (x - from) * cs, cs, run);
        from = x;
        run = color;
      }
    }
    };
    if (d.cached) d.cached('worldmap', `${z}|${vx}|${vy}|${mini.length}|${fog}`, ox, oy, size, high, (gd) => grid(gd, 0, 0));
    else grid(d, ox, oy);
    const fogAt = (px: number, py: number): number => (world ? Math.floor((py / (world.height * TILE)) * FOG_H) * FOG_W + Math.floor((px / (world.width * TILE)) * FOG_W) : -1);
    const mid = cs / 2;
    let label = '';
    const names: { x: number; y: number; t: string }[] = [];
    if (world) {
      // Where a lit waystone and the sign of its town fall into one square, the stone is what one looks for.
      const lit = new Set(world.entities.flatMap((e) => (e.type === 'waystone' && g.flags.has(`ws.${e.id}`) ? [fogAt(e.x * TILE, e.y * TILE)] : [])));
      for (const e of world.entities) {
        if (e.type !== 'poi' && e.type !== 'waystone') continue;
        // A marker with a condition stays off the map until it holds.
        if (!g.cond(e.props.cond)) continue;
        const cell = fogAt(e.x * TILE, e.y * TILE);
        // Whoever carries the spyglass sees the great landmarks from anywhere.
        if (g.save.fog[cell] !== '1' && !(e.props.icon === 'landmark' && g.ring('spyglass') > 0)) continue;
        const near = cell === this.cursor || Math.abs((cell % FOG_W) - (this.cursor % FOG_W)) + Math.abs(Math.floor(cell / FOG_W) - Math.floor(this.cursor / FOG_W)) <= 1;
        if (near) label = String(e.props.name ?? '');
        if (!shown(cell)) continue;
        const x = sx(cell) + mid;
        const y = sy(cell) + mid;
        const dung = String(e.props.dungeon ?? '');
        const color = e.type === 'waystone' ? (g.flags.has(`ws.${e.id}`) ? T.ok : T.dim) : dung ? (isDungeonComplete(g.save.progress, dung) ? T.blue : T.bad) : T.white;
        const sign = MAP_SIGNS[String(e.props.mark ?? '')];
        if (sign) {
          for (const [c, o] of [[T.ink, 1], ['#ffe9a8', 0]] as const) sign.forEach((row, j) => [...row].forEach((ch, i) => {
            if (ch === '#') d.rect(x - 3.5 + i - o * 0.5, y - 3.5 + j - o * 0.5, 1 + o, 1 + o, c);
          }));
          continue;
        }
        if (e.props.icon === 'town' && lit.has(cell)) continue;
        plate(d, x - 2, y - 2, 4, 4, T.ink);
        d.rect(x - 1, y - 1, 2, 2, color);
        // Zoomed in, awakened waystones name their region.
        if (z > 1 && e.type === 'waystone' && g.flags.has(`ws.${e.id}`) && !near) names.push({ x, y, t: String(e.props.name ?? '') });
      }
      // Names that would run into each other, the cursor or the caption move above their marker or stay off.
      const avoid: Box[] = [];
      if (shown(this.cursor)) avoid.push({ x: sx(this.cursor) + mid - 6, y: sy(this.cursor) + mid - 6, w: 12, h: 12 });
      if (label !== '' || g.map !== world) avoid.push({ x: ox, y: oy + high - 11, w: size, h: 11 });
      for (const n of placeMapNames(names, { x: ox, y: oy, w: size, h: high }, avoid, (t) => measureText(t, { bold: true }))) {
        d.text(n.t, n.x, n.y, T.white, { outline: true, bold: true });
      }
      for (const pin of g.save.pins) {
        if (!shown(pin)) continue;
        plate(d, sx(pin) + mid - 1.5, sy(pin) + mid - 1.5, 3, 3, '#ff66cc');
      }
      // Where the main story goes next: known by name, so it shows even where the land is still dark.
      const aim = goalSpot(g);
      const at = aim ? fogAt(aim.x * TILE, aim.y * TILE) : -1;
      if (shown(at)) {
        const x = sx(at) + mid;
        const y = sy(at) + mid - 1 - (Math.floor(d.time * 2) % 2);
        for (const [dx, dy, w] of GOAL_FLAG) plate(d, x + dx - 1, y + dy - 1, w + 2, 3, T.ink);
        for (const [dx, dy, w] of GOAL_FLAG) d.rect(x + dx, y + dy, w, 1, T.teal);
        if (at === this.cursor) label = mainGoal(g).title;
      }
      if (g.map === world) {
        // You are here: a gold marker with a ring that breathes.
        const c = fogAt(g.p.x, g.p.y);
        if (shown(c)) {
          const x = sx(c) + mid;
          const y = sy(c) + mid;
          const r = 3 + (Math.floor(d.time * 3) % 2);
          d.rect(x - r, y - r, r * 2, 0.5, T.gold);
          d.rect(x - r, y + r - 0.5, r * 2, 0.5, T.gold);
          d.rect(x - r, y - r, 0.5, r * 2, T.gold);
          d.rect(x + r - 0.5, y - r, 0.5, r * 2, T.gold);
          plate(d, x - 1.5, y - 1.5, 3, 3, T.gold);
        }
      }
    }
    if (shown(this.cursor)) {
      const x = sx(this.cursor) + mid;
      const y = sy(this.cursor) + mid;
      for (const [dx, dy, w, h] of [[-5, -0.5, 3, 1], [2, -0.5, 3, 1], [-0.5, -5, 1, 3], [-0.5, 2, 1, 3]] as const) {
        d.rect(x + dx - 0.5, y + dy - 0.5, w + 1, h + 1, T.ink);
        d.rect(x + dx, y + dy, w, h, T.white);
      }
    }
    // One tap target per cell (per 2 x 2 cells when zoomed out).
    const stepc = z === 1 ? 2 : 1;
    for (let y = 0; y < rows; y += stepc) for (let x = 0; x < span; x += stepc) this.hot.push({ x: ox + x * cs, y: oy + y * cs, w: cs * stepc, h: cs * stepc, i: (vy + y) * FOG_W + vx + x });
    // What the cursor is on, over the bottom edge of the map.
    const caption = label !== '' ? label : g.map !== world ? 'You are indoors' : '';
    if (caption !== '') {
      const w = Math.min(size - 4, measureText(caption, { bold: true }) + 10);
      plate(d, ox + (size - w) / 2, oy + high - 11, w, 10, T.ink, 0.88);
      centerText(d, fitText(caption, w - 6, { bold: true }), ox + size / 2, oy + high - 8, label !== '' ? T.gold : T.dim, { bold: true });
    }
    // The region the cursor is in (once some of it has been seen), and what has been picked up on the way.
    const land = (r: string): string => (REGIONS[r]?.east && (this.cursor % FOG_W) / 3 >= REGIONS[r]!.east!.from ? REGIONS[r]!.east!.name : (REGIONS[r]?.name ?? ''));
    const at = world && this.cursor >= 0 ? regionAt(world, Math.floor((((this.cursor % FOG_W) + 0.5) / FOG_W) * world.width), Math.floor(((Math.floor(this.cursor / FOG_W) + 0.5) / FOG_H) * world.height)) : '';
    plate(d, ox - 1, oy + high + 3, size + 2, size - high - 2, T.ink, 0.6);
    centerText(d, at !== '' && fog[this.cursor] === '1' ? land(at) : 'Not yet explored', ox + size / 2, oy + high + 8, at !== '' && fog[this.cursor] === '1' ? T.text : T.dim);
    const kept = g.save.keepsakes.length;
    if (kept > 0) centerText(d, `Keepsakes ${kept}/${Object.keys(KEEPSAKES).length}`, ox + size / 2, oy + high + 19, T.dim);
    // Side column: zoom, legend, pins, back.
    const cx = ox + size + 3;
    const cw = PX + PW - 3 - cx;
    const half = cw / 2;
    ([['-', 1], ['+', 2]] as const).forEach(([sign, to], k) => {
      const bx = cx + k * half;
      const can = this.zoom !== to;
      well(d, bx + 0.5, oy, half - 1, 13, !can);
      centerText(d, sign, bx + half / 2 + 0.5, oy + 4 - (sign === '-' ? 1 : 0), can ? T.text : T.gold, { bold: true });
      this.hot.push({ x: bx, y: oy - 1, w: half + (k ? 3 : 0), h: 15, i: -5, act: () => this.setZoom(g, to) });
    });
    centerText(d, 'Zoom', cx + cw / 2, oy + 16, T.faint);
    const legend: [string, string][] = [[T.gold, 'You'], [T.ok, 'Stone'], [T.white, 'Place'], [T.bad, 'Open'], [T.blue, 'Closed'], ['#ff66cc', 'Pin'], [T.teal, 'Goal']];
    legend.forEach(([color, name], i) => {
      const y = oy + 24.5 + i * 6.3;
      plate(d, cx + 1, y, 4, 4, T.ink);
      d.rect(cx + 2, y + 1, 2, 2, color);
      d.text(name, cx + 8, y, T.dim);
    });
    d.rect(cx, oy + 69, cw, 0.5, T.line);
    centerText(d, 'Pins', cx + cw / 2, oy + 73, T.faint);
    centerText(d, `${g.save.pins.length}/${MAX_PINS}`, cx + cw / 2, oy + 80, T.text, { bold: true });
    wrapUiText('Select twice to pin', cw).slice(0, 3).forEach((l, i) => centerText(d, l, cx + cw / 2, oy + 89 + i * 6, T.faint));
    const by = oy + size - 14;
    plate(d, cx, by, cw, 14, T.plate);
    d.rect(cx + 2, by + 0.5, cw - 4, 0.5, T.line);
    centerText(d, 'Back', cx + cw / 2, by + 5, T.text, { bold: true });
    this.hot.push({ x: cx - 1, y: by - 1, w: cw + 4, h: 17, i: -1 });
  }

  private drawDungeonMap(g: Game, d: Draw, dn: string): void {
    // Rooms seen so far on the chosen floor; the map item shows them all.
    const floors = this.floors(g);
    const floor = floors.find((m) => m.id === this.floor) ?? g.map;
    const here = floor.id === g.map.id;
    const hasMap = g.flags.has(`dmap.${dn}`);
    const compass = g.flags.has(`compass.${dn}`);
    const top = LIST_TOP;
    d.text(fitText(dungeonName(dn), PW - 14 - floors.length * 17, { bold: true }), PX + 6, top + 5, T.gold, { bold: true });
    // Floor selector: one button per floor.
    if (floors.length > 1) {
      floors.forEach((m, i) => {
        const bx = PX + PW - 5 - (floors.length - i) * 17;
        const on = m.id === floor.id;
        well(d, bx + 0.5, top + 0.5, 16, 13, on);
        centerText(d, `F${i + 1}`, bx + 8.5, top + 5, on ? T.white : m.id === g.map.id ? T.gold : T.dim, { bold: on });
        this.hot.push({ x: bx, y: top, w: 17, h: T.row, i: -6, act: () => { if (this.floor !== m.id) g.sfx.push('tick'); this.floor = m.id; } });
      });
    }
    const ax = PX + 5;
    const ay = top + 16;
    const aw = PW - 10;
    const ah = 80;
    plate(d, ax, ay, aw, ah, T.ink);
    const mw = floor.width * TILE;
    const mh = floor.height * TILE;
    const sc = Math.min((aw - 8) / mw, (ah - 8) / mh);
    const ox = ax + (aw - mw * sc) / 2;
    const oy = ay + (ah - mh * sc) / 2;
    const snap = (v: number): number => Math.round(v * 2) / 2;
    let any = false;
    for (const e of floor.entities) {
      if (e.type !== 'room') continue;
      const seen = g.flags.has(`vis.${floor.id}.${e.id}`);
      if (!seen && !hasMap) continue;
      any = true;
      const x = snap(ox + e.x * TILE * sc);
      const y = snap(oy + e.y * TILE * sc);
      const w = Math.max(3, snap(e.w * TILE * sc) - 1);
      const h = Math.max(3, snap(e.h * TILE * sc) - 1);
      const inRoom = here && g.room?.id === e.id;
      d.rect(x, y, w, h, seen ? '#a9a595' : '#3d3c52');
      d.rect(x, y, w, 0.5, seen ? '#d6d2c0' : '#4c4a66');
      if (inRoom) {
        d.rect(x, y, w, h, T.gold, 0.35);
        if (Math.floor(d.time * 3) % 2) plate(d, x + w / 2 - 1.5, y + h / 2 - 1.5, 3, 3, T.gold);
      }
    }
    if (!any) centerText(d, "You haven't been on this floor yet.", ax + aw / 2, ay + ah / 2 - 2, T.faint);
    if (compass && here) {
      for (const a of g.actors) {
        const x = snap(ox + (a.x + 8) * sc);
        const y = snap(oy + (a.y + 8) * sc);
        if (a.type === 'chest' && a.frame === 0) d.rect(x - 1, y - 1, 2, 2, T.ok);
        if (a.type === 'boss' && typeof a.props.dungeon === 'string' && a.props.dungeon !== '' && !a.dead) plate(d, x - 1.5, y - 1.5, 3, 3, T.bad);
      }
    }
    // The tablet that has filled with light and waits: a stone with its colour in it.
    for (const e of floor.entities) {
      if (e.type !== 'tablet' || tabletOf(g, dn)?.state !== 'waiting') continue;
      const x = snap(ox + (e.x + e.w / 2) * TILE * sc);
      const y = snap(oy + (e.y + e.h / 2) * TILE * sc);
      const [, own, high] = SPELL_INK[String(e.props.spell) as keyof typeof SPELL_INK] ?? ['#8a6a2a', T.gold, '#ffffff'];
      // (A round head on a broad foot, in its own colour; only its brightness breathes.)
      const stone = (grow: number, c: string): void => { d.rect(x - 1.5 - grow, y - 4 - grow, 3 + grow * 2, 1, c); d.rect(x - 2.5 - grow, y - 3 - grow, 5 + grow * 2, 5 + grow * 2, c); d.rect(x - 3.5 - grow, y + 1.5 - grow, 7 + grow * 2, 1.5 + grow * 2, c); };
      stone(1.5, T.ink);
      stone(0.5, high);
      stone(0, own);
      const breath = g.save.settings.reduceFlash ? 0.5 : 0.5 + 0.5 * Math.sin(d.time * 4);
      d.rect(x - 1, y - 2.5, 2, 3.5, high, 0.35 + 0.65 * breath);
    }
    // Doors that are still shut, in the rooms he has seen: gold wants a small key, red the big one, blue something else.
    const known = (x: number, y: number): boolean => floor.entities.some((r) => r.type === 'room' && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && g.flags.has(`vis.${floor.id}.${r.id}`));
    for (const e of floor.entities) {
      if (e.type !== 'door' || e.props.lock === 'shutter' || g.flags.has(`open.${floor.id}.${e.id}`)) continue;
      if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => known(e.x + dx!, e.y + dy!))) continue;
      if (e.props.lock === 'cond' && (!here || g.actor(e.id)?.solid !== true)) continue;
      const x = snap(ox + (e.x * TILE + 8) * sc);
      const y = snap(oy + (e.y * TILE + 8) * sc);
      plate(d, x - 2, y - 2, 4, 4, T.ink);
      d.rect(x - 1, y - 1, 2, 2, e.props.lock === 'boss' ? T.bad : e.props.lock === 'cond' ? T.blue : T.gold);
    }
    // What you carry here, as lit or unlit tokens, and how the rift stands.
    const pr = g.save.progress;
    const ty = ay + ah + 3;
    centerText(d, isDungeonComplete(pr, dn) ? 'The gateway is closed.' : isRelicAvailable(pr, dn) ? 'The stone is free. Take it.' : tabletOf(g, dn)?.state === 'waiting' ? 'The tablet is glowing.' : 'The gateway is still open.', VIEW_W / 2, ty, T.blue);
    const tokens: [string, string, boolean][] = [['icon:key', `Keys ${g.save.keys[dn] ?? 0}`, (g.save.keys[dn] ?? 0) > 0], ['icon:bosskey', 'Gateway key', g.flags.has(`bosskey.${dn}`)], ['icon:map', 'Map', hasMap], ['icon:compass', 'Compass', compass]];
    // A token is named only once it is held, so the row reads as a checklist.
    const widths = tokens.map(([, name, on]) => (on ? 10 + measureText(name) : 14));
    const gap = (PW - 12 - widths.reduce((n, w) => n + w, 0)) / (tokens.length - 1);
    let tx = PX + 6;
    tokens.forEach(([sprite, name, on], i) => {
      d.sprite(sprite, 0, tx, ty + 8, { scale: 0.5, alpha: on ? 1 : 0.3 });
      if (on) d.text(name, tx + 9.5, ty + 10, T.text);
      else d.rect(tx + 10, ty + 12, 3, 0.5, T.faint);
      tx += widths[i]! + gap;
    });
  }
}

/** "1h 05m" / "12m" from seconds of play. */
function playtime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}

/** Relics recovered in a stored save. */
function relicsOf(s: SaveData): number {
  return DUNGEONS.filter((dg) => isDungeonComplete(s.progress, dg.id)).length;
}
