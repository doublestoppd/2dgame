// Every menu and screen, drawn at the native 160x144 resolution. All of it
// works with any input: up/down + Interact to choose, Dodge or Pause to go
// back, and every row can also be tapped directly.

import { TILE, VIEW_H, VIEW_W } from '../core/config';
import { isDungeonComplete, isRelicAvailable } from '../core/progression';
import { textWidth, wrapText } from '../platform/pixelFont';
import { dungeonName, FISH, ITEMS, QUESTS, RINGS, SHOPS, SPELL_ORDER, SPELLS, TEXT } from './data';
import { bossSpots, completeDungeon, giveAllRings, giveAllSpells, gotoBoss, gotoDungeon, gotoPlace, places, wakeAllWaystones } from './debug';
import { DUNGEONS } from './data';
import type { Game } from './game';
import { FOG_H, FOG_W, maxHp } from './save';
import type { Draw } from './types';

/** Services the platform provides to menus (storage, files, navigation). */
export interface Host {
  hasSave(): boolean;
  loadSave(): unknown;
  exportSave(): void;
  /** May resolve with the outcome so the menu can tell the player. */
  importSave(): void | Promise<'ok' | 'bad' | 'cancel'>;
  openEditor(): void;
  /** Write the save right now (used before leaving to the title screen). */
  saveNow?(): void;
}

interface Item {
  label: string;
  right?: string;
  dim?: boolean;
  act: () => void;
  info?: string;
  /** Left (-1) / right (+1) on this row, for values that can be adjusted. */
  side?: (by: number) => void;
}

type ScreenId = 'title' | 'name' | 'confirm' | 'help' | 'pause' | 'items' | 'quests' | 'map' | 'wheel' | 'settings' | 'shop' | 'waystone' | 'fishing' | 'gameover' | 'credits' | 'debug' | 'none';

/** Longest hero / dog name, in letters. */
export const NAME_MAX = 8;
export const DEFAULT_NAMES = ['FINN', 'BISCUIT'] as const;
const NAME_COLS = 9;
const KEY_DEL = 26;
const KEY_OK = 27;

/** The controls help: one page per input device, every action on each. */
export const HELP_PAGES: { title: string; rows: [string, string][]; note: string }[] = [
  {
    title: 'KEYBOARD',
    rows: [['MOVE', 'WASD / ARROWS'], ['INTERACT', 'E / ENTER'], ['STRIKE', 'J'], ['WAND SHOT', 'K'], ['CAST SPELL', 'L'], ['DODGE', 'SPACE'], ['SPELL WHEEL', 'Q'], ['ITEMS', 'TAB / I'], ['MAP', 'M'], ['PAUSE', 'ESC / P']],
    note: 'MENUS: INTERACT PICKS, DODGE OR PAUSE GOES BACK.',
  },
  {
    title: 'GAMEPAD',
    rows: [['MOVE', 'STICK / D-PAD'], ['INTERACT', 'A'], ['STRIKE', 'X'], ['WAND SHOT', 'B'], ['CAST SPELL', 'RT'], ['DODGE', 'RB'], ['SPELL WHEEL', 'LB'], ['ITEMS', 'Y'], ['MAP', 'VIEW / SELECT'], ['PAUSE', 'MENU / START']],
    note: 'MENUS: A PICKS, B OR RB GOES BACK.',
  },
  {
    title: 'TOUCH',
    rows: [['MOVE', 'LEFT STICK'], ['INTERACT', 'ACT'], ['STRIKE', 'HIT'], ['WAND SHOT', 'SHOT'], ['CAST SPELL', 'SPELL'], ['DODGE', 'DODGE'], ['SPELL WHEEL', 'WHEEL'], ['ITEMS', 'ITEMS'], ['MAP', 'MAP'], ['PAUSE', 'MENU']],
    note: 'MENUS: TAP A ROW TO PICK IT. DODGE GOES BACK.',
  },
];

const C = { bg: '#14121a', fg: '#e8e4d8', dim: '#8a8698', hi: '#f5e663', ok: '#b5e48c', bad: '#ff6b6b', blue: '#9fd3e6' };
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const INFO_COLS = 33;
const MAX_PINS = 24;

export class UI {
  host: Host | null = null;
  screen: ScreenId = 'title';
  private arg = '';
  private index = 0;
  private items: Item[] = [];
  private title = '';
  private scroll = 0;
  private hot: { x: number; y: number; w: number; h: number; i: number }[] = [];
  // naming
  private nameStep = 0;
  private names = ['', ''];
  private gridIndex = 0;
  // map
  private cursor = -1;
  // fishing
  private fish = { state: 'wait', t: 0, bite: 0, text: '' };
  // credits
  private creditT = 0;
  private message = '';
  private messageT = 0;
  // controls help
  private page = 0;

  /** Rows of the current list screen (read-only view for tests and tools). */
  get rows(): readonly { label: string; right?: string; dim?: boolean; info?: string }[] {
    return this.items;
  }
  get selected(): number {
    return this.index;
  }
  /** Notice currently shown to the player ('' when none). */
  get notice(): string {
    return this.messageT > 0 ? this.message : '';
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
    this.screen = screen;
    this.arg = arg;
    this.index = 0;
    this.scroll = 0;
    this.message = '';
    this.messageT = 0;
    if (screen === 'none') {
      g.mode = 'play';
      return;
    }
    const fromTitle = screen === 'title' || screen === 'name' || screen === 'confirm' || ((screen === 'settings' || screen === 'help') && arg === 'title');
    g.mode = fromTitle ? 'title' : screen === 'gameover' ? 'gameover' : screen === 'credits' ? 'ending' : 'menu';
    if (screen === 'title') g.music = 'title';
    if (screen === 'name') {
      this.nameStep = 0;
      this.names = ['', ''];
      this.gridIndex = 0;
    }
    if (screen === 'map') this.cursor = -1;
    if (screen === 'fishing') this.fish = { state: 'wait', t: 0, bite: 1.5 + g.rand() * 3 * ((g.save.items.bait ?? 0) > 0 ? 0.5 : 1), text: '' };
    if (screen === 'credits') this.creditT = 0;
    if (screen === 'wheel') this.index = Math.max(0, SPELL_ORDER.indexOf((g.save.spell ?? 'flame') as 'flame'));
    if (screen === 'help') this.page = 0;
    this.build(g);
    if (screen === 'confirm') this.index = 0;
    g.sfx.push('menu');
  }

  private close(g: Game): void {
    this.enter(g, 'none', '');
  }

  /** A setting changed: rebuild the rows and store it (in a running game). */
  private changed(g: Game): void {
    if (this.arg !== 'title') g.requestSave();
    this.build(g);
  }

  private say(text: string): void {
    this.message = text;
    this.messageT = 2.5;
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
              if (!g.loadGame(this.host?.loadSave())) this.say('THE SAVE COULD NOT BE READ.');
              else {
                g.save.settings = settings;
                this.screen = 'none';
              }
            },
          });
        }
        items.push({ label: 'NEW GAME', act: go(this.host?.hasSave() ? 'confirm' : 'name') });
        items.push({
          label: 'IMPORT SAVE FILE',
          act: () => {
            const r = this.host?.importSave();
            if (!r) return;
            void r.then((res) => {
              if (this.screen !== 'title') return;
              if (res === 'bad') {
                this.say('THAT FILE IS NOT A SAVE. NOTHING WAS CHANGED.');
                g.sfx.push('deny');
              }
            });
          },
        });
        items.push({ label: 'SETTINGS', act: go('settings', 'title') });
        items.push({ label: 'CONTROLS', act: go('help', 'title') });
        if (!g.opts.playtest) items.push({ label: 'MAP EDITOR', act: () => this.host?.openEditor() });
        break;
      case 'confirm':
        this.title = 'START A NEW GAME?';
        items.push({ label: 'NO, KEEP MY SAVE', info: 'YOUR SAVED ADVENTURE WILL BE REPLACED BY THE NEW ONE.', act: go('title') });
        items.push({ label: 'YES, START OVER', info: 'YOUR SAVED ADVENTURE WILL BE REPLACED BY THE NEW ONE.', act: go('name') });
        break;
      case 'pause':
        this.title = 'PAUSED';
        items.push({ label: 'RESUME', act: () => this.close(g) });
        items.push({ label: 'ITEMS AND RINGS', act: go('items', 'pause') });
        items.push({ label: 'QUEST LOG', act: go('quests') });
        items.push({ label: g.dungeonId ? 'DUNGEON MAP' : 'WORLD MAP', act: go('map', 'pause') });
        items.push({ label: 'SETTINGS', act: go('settings') });
        items.push({ label: 'CONTROLS', act: go('help') });
        items.push({ label: 'DEBUG', info: 'TESTING TOOLS: TELEPORT, BOSSES, CHEATS', act: go('debug') });
        items.push({
          label: 'SAVE AND QUIT TO TITLE',
          act: () => {
            // The autosave loop does not run on the title screen: save first.
            if (this.host?.saveNow) this.host.saveNow();
            else g.requestSave();
            this.enter(g, 'title', '');
          },
        });
        break;
      case 'items': {
        this.title = 'ITEMS AND RINGS';
        for (const [id, n] of Object.entries(s.items)) {
          const def = ITEMS[id];
          if (n <= 0 || !def) continue;
          items.push({
            label: def.name, right: `X${n}`, info: def.desc,
            act: () => {
              if (def.heal && s.hp < maxHp(s)) {
                s.items[id] = n - 1;
                g.grant(`heal:${def.heal}`);
                g.sfx.push('item');
                g.requestSave();
                this.say(`YOU USED A ${def.name.toUpperCase()}.`);
              } else {
                this.say(def.heal ? 'YOUR HEARTS ARE ALREADY FULL.' : 'YOU CANNOT USE THAT HERE.');
                g.sfx.push('deny');
              }
              this.build(g);
            },
          });
        }
        for (const id of s.rings) {
          const on = s.equipped.includes(id);
          items.push({
            label: RINGS[id]?.name ?? id, right: on ? 'WORN' : 'RING', info: RINGS[id]?.desc ?? '',
            act: () => {
              if (on) s.equipped = s.equipped.filter((r) => r !== id);
              else if (s.equipped.length < 2) s.equipped.push(id);
              else {
                this.say('ONLY TWO RINGS CAN BE WORN.');
                g.sfx.push('deny');
              }
              g.requestSave();
              this.build(g);
            },
          });
        }
        if (items.length === 0) items.push({ label: 'NOTHING YET', dim: true, info: 'TONICS, QUEST ITEMS AND RINGS YOU FIND ARE KEPT HERE.', act: () => undefined });
        items.push({ label: 'BACK', act: () => this.back(g) });
        break;
      }
      case 'quests': {
        this.title = 'QUEST LOG';
        const ids = Object.keys(s.quests).sort((a, b) => Number(s.quests[a] === 'done') - Number(s.quests[b] === 'done'));
        for (const id of ids) {
          const q = QUESTS[id];
          if (!q) continue;
          const done = s.quests[id] === 'done';
          items.push({ label: q.name, right: done ? 'DONE' : '', dim: done, info: q.stages[s.quests[id]!] ?? '', act: () => undefined });
        }
        if (items.length === 0) items.push({ label: 'NO QUESTS YET', dim: true, info: 'TALK TO PEOPLE. MANY NEED A HAND.', act: () => undefined });
        items.push({ label: 'BACK', act: () => this.back(g) });
        break;
      }
      case 'settings':
        this.title = 'SETTINGS';
        // Interact steps a volume up by 2 (wrapping to 0); left / right fine-tune by 1.
        const vol = (key: 'music' | 'sfx', by: number): void => {
          const v = s.settings[key];
          s.settings[key] = by === 0 ? (v >= 10 ? 0 : Math.min(10, v + 2)) : Math.max(0, Math.min(10, v + by));
          if (key === 'sfx') g.sfx.push('item');
          this.changed(g);
        };
        items.push({ label: 'MUSIC VOLUME', right: `- ${s.settings.music} +`, info: 'LEFT / RIGHT OR INTERACT TO CHANGE', act: () => vol('music', 0), side: (by) => vol('music', by) });
        items.push({ label: 'SOUND VOLUME', right: `- ${s.settings.sfx} +`, info: 'LEFT / RIGHT OR INTERACT TO CHANGE', act: () => vol('sfx', 0), side: (by) => vol('sfx', by) });
        const flash = (): void => {
          s.settings.reduceFlash = !s.settings.reduceFlash;
          this.changed(g);
        };
        items.push({ label: 'REDUCE FLASHES', right: s.settings.reduceFlash ? 'ON' : 'OFF', info: 'SOFTENS SCREEN FLASH AND SHAKE', act: flash, side: flash });
        if (this.arg !== 'title') {
          items.push({ label: 'EXPORT SAVE FILE', info: 'DOWNLOAD A BACKUP OF YOUR SAVE', act: () => { g.requestSave(); this.host?.exportSave(); this.say('SAVE FILE EXPORTED.'); } });
        }
        items.push({ label: 'BACK', act: go(this.arg === 'title' ? 'title' : 'pause') });
        break;
      case 'shop': {
        const shop = SHOPS[this.arg];
        this.title = (shop?.name ?? 'SHOP').toUpperCase();
        for (const [i, st] of (shop?.stock ?? []).entries()) {
          const flag = `bought.${this.arg}.${i}`;
          const sold = st.once === true && g.flags.has(flag);
          const [kind, id = ''] = st.item.split(':');
          const name = kind === 'ring' ? (RINGS[id]?.name ?? id) : kind === 'item' ? (ITEMS[id]?.name ?? id) : kind === 'fragment' ? 'Heart Fragment' : st.item;
          const info = kind === 'ring' ? (RINGS[id]?.desc ?? '') : kind === 'item' ? (ITEMS[id]?.desc ?? '') : '';
          items.push({
            label: name, right: sold ? 'SOLD' : `${st.price}C`, dim: sold || s.crowns < st.price, info,
            act: () => {
              if (sold) return;
              if (s.crowns < st.price) {
                this.say('NOT ENOUGH CROWNS.');
                g.sfx.push('deny');
                return;
              }
              s.crowns -= st.price;
              g.grant(st.item, st.once ? flag : '');
              this.say(`BOUGHT ${name.toUpperCase()}.`);
              this.build(g);
            },
          });
        }
        items.push({ label: 'LEAVE', act: () => this.close(g) });
        break;
      }
      case 'waystone':
        this.title = 'WAYSTONES';
        for (const [id, m] of g.maps) {
          for (const e of m.entities) {
            if (e.type !== 'waystone' || !g.flags.has(`ws.${e.id}`)) continue;
            const here = e.id === this.arg;
            items.push({
              label: String(e.props.name ?? e.id), right: here ? 'HERE' : '', dim: here,
              act: () => {
                if (here) return;
                this.close(g);
                g.sfx.push('relic');
                g.travel(id, `at_${e.id}`);
              },
            });
          }
        }
        items.push({ label: 'STAY', act: () => this.close(g) });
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
          if (!ok) return this.say('THAT PLACE IS MISSING.');
          this.screen = 'none';
          this.items = [];
          g.requestSave();
        };
        const toggle = (key: keyof typeof c, label: string, info: string): void => {
          const flip = (): void => {
            c[key] = !c[key];
            this.build(g);
          };
          items.push({ label, right: c[key] ? 'ON' : 'OFF', info, act: flip, side: flip });
        };
        if (this.arg === 'dungeons') {
          this.title = 'DEBUG: DUNGEONS';
          for (const d of DUNGEONS) {
            items.push({ label: d.name, right: `T${d.tier}`, info: 'GO TO THE ENTRANCE WITH ALL EARLIER TIERS FINISHED', act: () => jump(gotoDungeon(g, d.id)) });
          }
          items.push({ label: 'BACK', act: go('debug') });
        } else if (this.arg === 'bosses') {
          this.title = 'DEBUG: BOSSES';
          const tag = { boss: 'BOSS', miniboss: 'MINI', final: 'FINAL', optional: 'OPT' } as const;
          for (const b of bossSpots(g)) {
            const info = b.kind === 'boss' ? 'EARLIER TIERS FINISHED, THIS DUNGEON\'S SPELL GRANTED' : b.kind === 'miniboss' ? 'EARLIER TIERS FINISHED (NOT THIS DUNGEON\'S SPELL)' : b.kind === 'final' ? 'ALL EIGHT DUNGEONS FINISHED' : 'OPTIONAL BOSS: NOTHING ELSE IS GRANTED';
            items.push({ label: b.name, right: tag[b.kind], info, act: () => jump(gotoBoss(g, b)) });
          }
          items.push({ label: 'BACK', act: go('debug') });
        } else if (this.arg === 'places') {
          this.title = 'DEBUG: PLACES';
          for (const p of places(g)) items.push({ label: p.name, act: () => jump(gotoPlace(g, p.map, p.spawn)) });
          items.push({ label: 'BACK', act: go('debug') });
        } else {
          this.title = 'DEBUG';
          items.push({ label: 'GO TO DUNGEON', act: go('debug', 'dungeons') });
          items.push({ label: 'GO TO BOSS', act: go('debug', 'bosses') });
          items.push({ label: 'GO TO PLACE', act: go('debug', 'places') });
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
          items.push({ label: 'FINISH ALL DUNGEONS', info: 'UNLOCKS THE BREACH AND THE FINALE', act: () => { g.setFlag('has_wand'); for (const d of DUNGEONS) completeDungeon(g, d.id); done('ALL EIGHT RIFTS CLOSED.'); } });
          items.push({ label: 'BACK', act: go('pause') });
        }
        break;
      }
      case 'gameover':
        this.title = 'YOU FELL';
        items.push({ label: 'CONTINUE', info: 'NOTHING YOU FOUND IS LOST.', act: () => { this.screen = 'none'; g.respawn(); } });
        items.push({ label: 'QUIT TO TITLE', act: () => this.enter(g, 'title', '') });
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
          this.page = (this.page + turn + HELP_PAGES.length) % HELP_PAGES.length;
          g.sfx.push('tick');
        } else if (back) this.enter(g, this.arg === 'title' ? 'title' : 'pause', '');
        return;
      }
      case 'credits':
        this.creditT += dt * (input.isHeld('interact') ? 4 : 1);
        if (this.creditT > this.creditLines(g).length + 18 || input.wasPressed('pause')) this.enter(g, 'title', '');
        return;
      default:
        break;
    }
    const step = input.menuY();
    if (step !== 0 && this.items.length > 0) {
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
    else if (this.screen === 'confirm' || (this.screen === 'settings' && this.arg === 'title')) this.enter(g, 'title', '');
    // Items opened straight from play (its own button) closes straight back to play.
    else if (this.screen === 'items' && this.arg !== 'pause') this.close(g);
    else this.enter(g, 'pause', '');
  }

  // ----------------------------------------------------------- naming
  private updateName(g: Game, back: boolean): void {
    const input = g.input;
    const mx = input.menuX();
    const my = input.menuY();
    // Rows 0-2 hold the letters (9 per row, the last row has 8); row 3 holds DEL and OK.
    let row = this.gridIndex >= KEY_DEL ? 3 : Math.floor(this.gridIndex / NAME_COLS);
    let col = this.gridIndex >= KEY_DEL ? (this.gridIndex === KEY_DEL ? 0 : 1) : this.gridIndex % NAME_COLS;
    if (mx !== 0) {
      const n = row === 3 ? 2 : row === 2 ? LETTERS.length - 2 * NAME_COLS : NAME_COLS;
      col = (col + mx + n) % n;
    }
    if (my !== 0) {
      const next = (row + my + 4) % 4;
      // Keep the column roughly in place when moving between letters and the two wide keys.
      if (next === 3) col = col < 5 ? 0 : 1;
      else if (row === 3) col = col === 0 ? this.nameCol : Math.max(this.nameCol, 5);
      if (next === 2) col = Math.min(col, LETTERS.length - 2 * NAME_COLS - 1);
      row = next;
    }
    if (mx !== 0 || my !== 0) {
      this.gridIndex = row === 3 ? KEY_DEL + col : row * NAME_COLS + col;
      if (row !== 3) this.nameCol = col;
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
      }
    }
  }

  // -------------------------------------------------------------- map
  private updateMap(g: Game, back: boolean): void {
    if (back) return this.arg === 'pause' ? this.enter(g, 'pause', '') : this.close(g);
    if (g.dungeonId) return;
    const input = g.input;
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

  private togglePin(g: Game): void {
    const pins = g.save.pins;
    const i = pins.indexOf(this.cursor);
    if (i >= 0) pins.splice(i, 1);
    else if (pins.length < MAX_PINS) pins.push(this.cursor);
    else return void g.sfx.push('deny');
    g.sfx.push('select');
    g.requestSave();
  }

  // ------------------------------------------------------------ wheel
  private updateWheel(g: Game, back: boolean): void {
    const input = g.input;
    const mv = input.move;
    if (Math.hypot(mv.x, mv.y) > 0.6) {
      const ang = Math.atan2(mv.y, mv.x) + Math.PI / 2;
      const i = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
      if (i !== this.index) {
        this.index = i;
        g.sfx.push('tick');
      }
    }
    if (input.wasPressed('interact') || input.wasPressed('spell')) this.pickSpell(g, this.index);
    else if (input.wasPressed('wheel')) {
      // Quick-cycle: each further press of the wheel button readies the next known spell.
      const known = SPELL_ORDER.map((id, i) => ({ id, i })).filter((x) => g.save.progress.spells.includes(x.id));
      const next = known.find((x) => x.i > this.index) ?? known[0];
      if (next) {
        this.index = next.i;
        g.save.spell = next.id;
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
      if (press) {
        f.state = 'done';
        f.t = 0;
        f.text = 'TOO EARLY. THE WATER GOES STILL.';
      } else if (f.t >= f.bite) {
        f.state = 'bite';
        f.t = 0;
        g.sfx.push('bite');
      }
    } else if (f.state === 'bite') {
      const window = 0.6 + g.ring('angler');
      if (press) {
        const table = FISH[this.arg] ?? FISH.common ?? [];
        const total = table.reduce((n, x) => n + x.weight * (x.crowns >= 20 ? 1 + g.ring('angler') * 4 : 1), 0);
        let r = g.rand() * total;
        let got = table[0];
        for (const x of table) {
          r -= x.weight * (x.crowns >= 20 ? 1 + g.ring('angler') * 4 : 1);
          if (r <= 0) {
            got = x;
            break;
          }
        }
        if ((g.save.items.bait ?? 0) > 0) g.save.items.bait! -= 1;
        if (got) {
          const pay = got.crowns + Math.round(got.crowns * g.ring('fishmonger'));
          g.save.crowns += pay;
          g.save.items.fish_caught = (g.save.items.fish_caught ?? 0) + 1;
          g.setFlag(`fish.${got.name.toLowerCase().replace(/\W+/g, '_')}`);
          f.text = `YOU CAUGHT A ${got.name.toUpperCase()}! THE FISHMONGER PAYS ${pay} CROWNS.`;
          g.requestSave();
          g.sfx.push('item');
        }
        f.state = 'done';
        f.t = 0;
      } else if (f.t > window) {
        f.state = 'done';
        f.t = 0;
        f.text = 'IT GOT AWAY.';
      }
    } else if (press || back) {
      if (press && f.t > 0.3) this.enter(g, 'fishing', this.arg);
      else if (back) this.close(g);
    }
  }

  private creditLines(g: Game): string[] {
    const raw = `${TEXT[`ending_${this.arg}`] ?? ''}\n \n${TEXT.credits ?? 'ECHOES OF ALDERMERE'}`;
    return raw.replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog).split('\n').flatMap((l) => (l.trim() === '' ? [''] : wrapText(l, 36)));
  }

  /** Go back from any screen (tap on a BACK area). */
  private leave(g: Game): void {
    g.sfx.push('tick');
    if (this.screen === 'wheel') this.close(g);
    else if (this.screen === 'map') this.updateMap(g, true);
    else if (this.screen === 'help') this.enter(g, this.arg === 'title' ? 'title' : 'pause', '');
    else this.back(g);
  }

  /** Where the rows and the info text of a list screen go. */
  private layout(): { top: number; pitch: number; rows: number; x0: number; w: number; infoTop: number; infoLines: number } {
    if (this.screen === 'title') return { top: 88, pitch: 9, rows: 6, x0: 40, w: 80, infoTop: 0, infoLines: 0 };
    // The info box grows with the longest description on the screen (quest stages run long).
    let n = 2;
    for (const it of this.items) n = Math.max(n, wrapText(it.info ?? '', INFO_COLS).length);
    n = Math.min(n, 5);
    const infoTop = 134 - n * 7;
    return { top: 30, pitch: 10, rows: Math.floor((infoTop - 32) / 10), x0: 14, w: VIEW_W - 28, infoTop, infoLines: n };
  }

  /** A tap / click on the game screen, in native pixels. */
  tap(g: Game, x: number, y: number): void {
    if (g.mode === 'play') {
      const d = g.script.dialog;
      if (!d) return;
      if (d.options) {
        const i = Math.floor((y - (VIEW_H - 22 - d.options.length * 9)) / 9);
        if (i >= 0 && i < d.options.length) g.script.choose(g, i);
      } else g.script.next(g);
      return;
    }
    for (const h of this.hot) {
      if (x < h.x || y < h.y || x >= h.x + h.w || y >= h.y + h.h) continue;
      if (h.i < 0) this.leave(g);
      else if (this.screen === 'name') this.nameKey(g, h.i);
      else if (this.screen === 'wheel') this.pickSpell(g, h.i);
      else if (this.screen === 'help') {
        this.page = (this.page + 1) % HELP_PAGES.length;
        g.sfx.push('tick');
      } else if (this.screen === 'map') {
        // First tap moves the cursor (and shows what is there); a second tap on it pins.
        if (this.cursor === h.i) this.togglePin(g);
        else {
          this.cursor = h.i;
          g.sfx.push('tick');
        }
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
    if (this.screen === 'none') return;
    const panel = (x: number, y: number, w: number, h: number): void => {
      d.rect(x, y, w, h, C.bg);
      d.rect(x + 1, y + 1, w - 2, 1, C.fg);
      d.rect(x + 1, y + h - 2, w - 2, 1, C.fg);
      d.rect(x + 1, y + 1, 1, h - 2, C.fg);
      d.rect(x + w - 2, y + 1, 1, h - 2, C.fg);
    };
    const center = (t: string, y: number, color: string): void => d.text(t, Math.floor((VIEW_W - textWidth(t)) / 2), y, color);

    switch (this.screen) {
      case 'title': {
        d.rect(0, 0, VIEW_W, VIEW_H, '#1c2a3a');
        for (let i = 0; i < 40; i++) d.rect((i * 53 + Math.floor(d.time * (3 + (i % 3)))) % VIEW_W, (i * 37) % 70, 1, 1, i % 4 ? '#547e9f' : '#abdcd8');
        d.rect(0, 84, VIEW_W, 60, '#203e35');
        d.rect(0, 82, VIEW_W, 2, '#37694a');
        d.sprite('title_logo', 0, 16, 14);
        d.sprite('hum:hero', 0, 56, 66);
        d.sprite('dog', 0, 82, 68);
        break;
      }
      case 'name': {
        d.rect(0, 0, VIEW_W, VIEW_H, C.bg);
        center(this.nameStep === 0 ? 'WHAT IS THE FISHERMAN CALLED?' : 'AND WHAT IS HIS DOG CALLED?', 8, C.fg);
        d.sprite(this.nameStep === 0 ? 'hum:hero' : 'dog', 0, 72, 18);
        const cur = this.names[this.nameStep]!;
        // One slot per allowed letter, so the length limit is visible.
        const nx = Math.floor((VIEW_W - NAME_MAX * 6) / 2);
        for (let i = 0; i < NAME_MAX; i++) {
          d.rect(nx + i * 6, 48, 5, 1, i === cur.length && Math.floor(d.time * 2) % 2 ? C.hi : C.dim);
          if (cur[i]) d.text(cur[i]!, nx + i * 6 + 1, 41, C.hi);
        }
        const key = (i: number, label: string, x: number, y: number, w: number): void => {
          d.rect(x, y, w, 13, i === this.gridIndex ? '#4b4560' : '#211f2a');
          d.text(label, x + Math.floor((w - textWidth(label)) / 2), y + 4, i === this.gridIndex ? C.hi : C.fg);
          this.hot.push({ x, y, w: w + 2, h: 15, i });
        };
        for (let i = 0; i < LETTERS.length; i++) key(i, LETTERS[i]!, 14 + (i % NAME_COLS) * 15, 55 + Math.floor(i / NAME_COLS) * 15, 13);
        key(KEY_DEL, cur.length > 0 ? 'DELETE' : 'BACK', 14, 100, 65);
        key(KEY_OK, 'OK', 82, 100, 65);
        center(cur.length > 0 ? `UP TO ${NAME_MAX} LETTERS. OK WHEN DONE.` : `PICK LETTERS OR TYPE. UP TO ${NAME_MAX}.`, 121, C.dim);
        center(cur.length > 0 ? '' : `OK NOW FOR THE NAME ${DEFAULT_NAMES[this.nameStep]}.`, 130, C.dim);
        return;
      }
      case 'help': {
        d.rect(0, 0, VIEW_W, VIEW_H, C.bg, g.mode === 'title' ? 1 : 0.6);
        panel(8, 4, VIEW_W - 16, VIEW_H - 8);
        const pg = HELP_PAGES[this.page]!;
        d.text(`CONTROLS: ${pg.title}`, 14, 10, C.hi);
        d.text(`${this.page + 1}/${HELP_PAGES.length}`, VIEW_W - 14 - textWidth('1/3'), 10, C.dim);
        pg.rows.forEach(([what, how], i) => {
          d.text(what, 14, 21 + i * 8, C.fg);
          d.text(how, 66, 21 + i * 8, C.ok);
        });
        wrapText(pg.note, INFO_COLS).slice(0, 2).forEach((l, i) => d.text(l, 14, 104 + i * 7, C.blue));
        d.rect(12, 120, VIEW_W - 24, 1, C.dim);
        d.text('INTERACT: NEXT PAGE', 14, 125, C.dim);
        d.text('DODGE: BACK', VIEW_W - 14 - textWidth('DODGE: BACK'), 125, C.dim);
        this.hot.push({ x: 80, y: 118, w: 80, h: 26, i: -1 });
        this.hot.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, i: 0 });
        return;
      }
      case 'map':
        this.drawMap(g, d, panel);
        return;
      case 'wheel': {
        d.rect(0, 0, VIEW_W, VIEW_H, C.bg, 0.6);
        for (let i = 0; i < 8; i++) {
          const id = SPELL_ORDER[i]!;
          const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
          const x = Math.round(VIEW_W / 2 + Math.cos(ang) * 44) - 9;
          const y = Math.round(62 + Math.sin(ang) * 44) - 9;
          const has = g.save.progress.spells.includes(id);
          d.rect(x, y, 18, 18, i === this.index ? C.hi : '#3a3648');
          d.rect(x + 1, y + 1, 16, 16, C.bg);
          if (has) d.sprite(`icon:spell_${id}`, 0, x + 1, y + 1);
          else d.sprite('icon:locked', 0, x + 1, y + 1);
          if (id === g.save.spell) d.rect(x + 6, y + 19, 6, 1, C.ok);
          this.hot.push({ x, y, w: 18, h: 18, i });
        }
        const id = SPELL_ORDER[this.index]!;
        const has = g.save.progress.spells.includes(id);
        center(has ? SPELLS[id]!.name : 'NOT YET LEARNED', 58, has ? C.hi : C.dim);
        const lines = wrapText(has ? SPELLS[id]!.desc : 'A GATEWAY STILL GUARDS THIS MAGIC.', 38);
        d.rect(0, 118, VIEW_W, VIEW_H - 118, C.bg, 0.85);
        lines.forEach((l, i) => center(l, 122 + i * 7, C.fg));
        // A tap anywhere else puts the wheel away.
        this.hot.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, i: -1 });
        return;
      }
      case 'fishing': {
        panel(10, 40, VIEW_W - 20, 56);
        const f = this.fish;
        center('FISHING', 46, C.hi);
        if (f.state === 'wait') {
          center('THE FLOAT BOBS...', 60, C.fg);
          center('WAIT FOR A BITE', 76, C.dim);
        } else if (f.state === 'bite') {
          center('!', 58, C.bad);
          center('PRESS INTERACT NOW', 70, C.hi);
        } else {
          wrapText(f.text, 32).forEach((l, i) => center(l, 58 + i * 7, C.fg));
          d.text('INTERACT: AGAIN', 16, 85, C.dim);
          d.text('DODGE: STOP', VIEW_W - 16 - textWidth('DODGE: STOP'), 85, C.dim);
        }
        return;
      }
      case 'credits': {
        d.rect(0, 0, VIEW_W, VIEW_H, C.bg);
        const lines = this.creditLines(g);
        lines.forEach((l, i) => {
          const y = Math.round(VIEW_H - this.creditT * 9 + i * 9);
          if (y > -8 && y < VIEW_H) center(l, y, C.fg);
        });
        return;
      }
      default:
        d.rect(0, 0, VIEW_W, VIEW_H, C.bg, this.screen === 'gameover' ? 0.85 : 0.6);
    }

    // Generic list.
    const L = this.layout();
    const { top, pitch, x0, w } = L;
    const rowsVisible = L.rows;
    if (this.screen !== 'title') {
      panel(8, 8, VIEW_W - 16, VIEW_H - 16);
      const coins = this.screen === 'shop' || this.screen === 'items' ? `${g.save.crowns}C` : '';
      // A long shop name moves left so it never runs into the purse.
      const tx = Math.floor((VIEW_W - textWidth(this.title)) / 2);
      d.text(this.title, coins !== '' ? Math.max(14, Math.min(tx, VIEW_W - 20 - textWidth(coins) - textWidth(this.title))) : tx, 15, C.hi);
      if (coins !== '') d.text(coins, VIEW_W - 14 - textWidth(coins), 15, C.ok);
    }
    if (this.index < this.scroll) this.scroll = this.index;
    if (this.index >= this.scroll + rowsVisible) this.scroll = this.index - rowsVisible + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, this.items.length - rowsVisible)));
    for (let r = 0; r < rowsVisible; r++) {
      const i = this.scroll + r;
      const it = this.items[i];
      if (!it) break;
      const y = top + r * pitch;
      if (i === this.index) {
        d.rect(x0 - 2, y - 2, w + 4, 9, '#3a3648');
        d.text('>', x0, y, C.hi);
      }
      d.text(it.label, x0 + 6, y, it.dim ? C.dim : i === this.index ? '#ffffff' : C.fg);
      if (it.right) d.text(it.right, x0 + w - textWidth(it.right), y, it.dim ? C.dim : C.ok);
      this.hot.push({ x: x0 - 2, y: y - 2, w: w + 4, h: pitch, i });
    }
    // Small arrows when the list continues above / below.
    const arrow = (y: number, dir: number): void => {
      for (let k = 0; k < 3; k++) d.rect(VIEW_W / 2 - 2 + k, y + (dir > 0 ? k : 2 - k), 5 - k * 2, 1, C.hi);
    };
    if (this.scroll > 0) arrow(top - 6, -1);
    if (this.scroll + rowsVisible < this.items.length) arrow(top + rowsVisible * pitch - 2, 1);
    if (this.screen === 'title') {
      if (this.messageT > 0) {
        const lines = wrapText(this.message, 36);
        d.rect(4, 62, VIEW_W - 8, lines.length * 7 + 5, C.bg);
        lines.forEach((l, i) => center(l, 65 + i * 7, C.hi));
      }
      return;
    }
    const info = this.messageT > 0 ? this.message : (this.items[this.index]?.info ?? '');
    wrapText(info, INFO_COLS).slice(0, L.infoLines).forEach((l, i) => d.text(l, 14, L.infoTop + i * 7, this.messageT > 0 ? C.hi : C.blue));
    if (this.screen === 'items') {
      const s = g.save;
      d.text(`RELICS ${g.relics}/8 FRAGMENTS ${s.fragments % 4}/4 RINGS ${s.equipped.length}/2`, 14, 22, C.dim);
    }
  }

  private drawMap(g: Game, d: Draw, panel: (x: number, y: number, w: number, h: number) => void): void {
    d.rect(0, 0, VIEW_W, VIEW_H, C.bg);
    const dn = g.dungeonId;
    if (dn) {
      // Dungeon map: rooms seen so far; the map item shows them all.
      d.text(dungeonName(dn).toUpperCase(), 6, 5, C.hi);
      const hasMap = g.flags.has(`dmap.${dn}`);
      const compass = g.flags.has(`compass.${dn}`);
      const mw = g.map.width * TILE;
      const mh = g.map.height * TILE;
      const sc = Math.min(140 / mw, 100 / mh);
      const ox = Math.floor((VIEW_W - mw * sc) / 2);
      const oy = 18 + Math.floor((104 - mh * sc) / 2);
      for (const r of g.rooms) {
        const seen = g.flags.has(`vis.${g.map.id}.${r.id}`);
        if (!seen && !hasMap) continue;
        const x = ox + Math.round(r.x * sc);
        const y = oy + Math.round(r.y * sc);
        const w = Math.max(3, Math.round(r.w * sc) - 1);
        const h = Math.max(3, Math.round(r.h * sc) - 1);
        d.rect(x, y, w, h, seen ? '#99958b' : '#41434a');
        if (r === g.room && Math.floor(d.time * 3) % 2) d.rect(x + Math.floor(w / 2) - 1, y + Math.floor(h / 2) - 1, 3, 3, C.hi);
      }
      if (compass) {
        for (const a of g.actors) {
          const x = ox + Math.round((a.x + 8) * sc);
          const y = oy + Math.round((a.y + 8) * sc);
          if (a.type === 'chest' && a.frame === 0) d.rect(x - 1, y - 1, 2, 2, C.ok);
          if (a.type === 'boss' && typeof a.props.dungeon === 'string' && a.props.dungeon !== '' && !a.dead) d.rect(x - 1, y - 1, 3, 3, C.bad);
        }
      }
      const pr = g.save.progress;
      d.text(`KEYS ${g.save.keys[dn] ?? 0}  ${g.flags.has(`bosskey.${dn}`) ? 'GATEWAY KEY  ' : ''}${hasMap ? 'MAP  ' : ''}${compass ? 'COMPASS' : ''}`, 6, 126, C.fg);
      d.text(isDungeonComplete(pr, dn) ? 'RIFT CLOSED. RELIC RECOVERED.' : isRelicAvailable(pr, dn) ? 'RIFT CLOSED. THE RELIC WAITS.' : 'THE RIFT IS STILL OPEN.', 6, 134, C.blue);
      this.hot.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, i: -1 });
      return;
    }
    // World map: 48 x 48 fog cells, 2.5 px each -> 120 px square.
    const world = [...g.maps.values()].find((m) => m.properties.world === true);
    const mini = String(world?.properties.minimap ?? '');
    const pal = String(world?.properties.minimapColors ?? '').split(',');
    const ox = 20;
    const oy = 4;
    const cs = 2.5;
    panel(ox - 3, oy - 3, 126, 126);
    for (let y = 0; y < FOG_H; y++) {
      for (let x = 0; x < FOG_W; x++) {
        const i = y * FOG_W + x;
        const seen = g.save.fog[i] === '1';
        const color = seen ? (pal[parseInt(mini[i] ?? '0', 36)] ?? '#547e9f') : '#211f2a';
        d.rect(ox + Math.floor(x * cs), oy + Math.floor(y * cs), 3, 3, color);
      }
    }
    const fogAt = (px: number, py: number): number => (world ? Math.floor((py / (world.height * TILE)) * FOG_H) * FOG_W + Math.floor((px / (world.width * TILE)) * FOG_W) : -1);
    let label = '';
    if (world) {
      for (const e of world.entities) {
        if (e.type !== 'poi' && e.type !== 'waystone') continue;
        // A marker with a condition stays off the map until it holds.
        if (!g.cond(e.props.cond)) continue;
        const cell = fogAt(e.x * TILE, e.y * TILE);
        if (g.save.fog[cell] !== '1') continue;
        const x = ox + Math.floor((cell % FOG_W) * cs);
        const y = oy + Math.floor(Math.floor(cell / FOG_W) * cs);
        const dung = String(e.props.dungeon ?? '');
        const color = e.type === 'waystone' ? (g.flags.has(`ws.${e.id}`) ? C.ok : C.dim) : dung ? (isDungeonComplete(g.save.progress, dung) ? C.blue : C.bad) : '#ffffff';
        d.rect(x - 1, y - 1, 4, 4, C.bg);
        d.rect(x, y, 2, 2, color);
        if (cell === this.cursor || Math.abs((cell % FOG_W) - (this.cursor % FOG_W)) + Math.abs(Math.floor(cell / FOG_W) - Math.floor(this.cursor / FOG_W)) <= 1) label = String(e.props.name ?? '');
      }
      for (const pin of g.save.pins) d.rect(ox + Math.floor((pin % FOG_W) * cs), oy + Math.floor(Math.floor(pin / FOG_W) * cs), 2, 2, '#ff66cc');
      if (g.map === world && Math.floor(d.time * 3) % 2) {
        const c = fogAt(g.p.x, g.p.y);
        d.rect(ox + Math.floor((c % FOG_W) * cs) - 1, oy + Math.floor(Math.floor(c / FOG_W) * cs) - 1, 4, 4, C.hi);
      }
    }
    if (this.cursor >= 0) {
      const x = ox + Math.floor((this.cursor % FOG_W) * cs);
      const y = oy + Math.floor(Math.floor(this.cursor / FOG_W) * cs);
      d.rect(x - 2, y, 7, 1, '#ffffff');
      d.rect(x + 1, y - 3, 1, 7, '#ffffff');
    }
    for (let y = 0; y < FOG_H; y += 2) for (let x = 0; x < FOG_W; x += 2) this.hot.push({ x: ox + Math.floor(x * cs), y: oy + Math.floor(y * cs), w: 5, h: 5, i: y * FOG_W + x });
    if (label !== '') d.text(label.toUpperCase(), Math.floor((VIEW_W - textWidth(label)) / 2), 129, C.hi);
    else if (g.map !== world) d.text('YOU ARE INDOORS', Math.floor((VIEW_W - textWidth('YOU ARE INDOORS')) / 2), 129, C.dim);
    d.text(`INTERACT: PIN (${g.save.pins.length}/${MAX_PINS})`, 6, 137, C.dim);
    d.text('DODGE: BACK', VIEW_W - 6 - textWidth('DODGE: BACK'), 137, C.dim);
    this.hot.push({ x: 0, y: 127, w: VIEW_W, h: 17, i: -1 });
  }
}
