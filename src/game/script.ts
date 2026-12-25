// Cutscene / dialogue runner. A script is a JSON list of steps:
//   ["say", speaker, text]            text may use {hero} and {dog}
//   ["choice", prompt, [[label, gotoLabel], ...]]
//   ["label", name] ["goto", name] ["if", cond, name] ["end"]
//   ["set", flag] ["clear", flag] ["give", itemSpec, onceFlag?]
//   ["take", "crowns"|itemId, amount]  ["quest", id, stage] ["heal"] ["save"]
//   ["wait", seconds] ["fade", "out"|"in"] ["tp", map, spawn]
//   ["spawn", id, look, tx, ty, facing?] ["remove", id] ["face", id, dir]
//   ["move", id, tx, ty, speed?]       id may be "player" or "dog"
//   ["hide", id] ["show", id] ["cam", tx, ty] ["cam"]
//   ["fx", "flash"|"shake"|"burst"|"portal", tx?, ty?, color?]
//   Any tx,ty pair may instead be "@entityId" or "@entityId:dx:dy", 0
//   (a named mark on the map, e.g. a spawn), so scripts survive map edits.
//   ["sfx", id] ["music", id] ["shop", id] ["run", scriptId] ["ending", id]
// Pressing Pause during a cutscene skips ahead to the next choice or the
// end, still applying every state change, so skipping is always safe.

import { TILE } from '../core/config';
import type { Facing } from '../core/movement';
import { wrapUiText } from '../platform/pixelFont';
import { QUESTS, SCRIPTS } from './data';
import type { Game } from './game';
import { maxHp } from './save';
import type { ScriptStep } from './types';
import { DIALOG_LINES, dialogTextWidth } from './uikit';

export interface Dialog {
  speaker: string;
  pages: string[][];
  page: number;
  options: string[] | null;
  targets: string[];
  index: number;
  /** Characters revealed so far on this page (typewriter effect). */
  shown: number;
  /** Grant spec ("ring:haste") when this text announces a find: it is shown as an item card. */
  item?: string;
}

/** Letters per second of the typewriter, and how long it rests after punctuation (in letters). */
const TYPE_SPEED = 60;
const TYPE_REST: Record<string, number> = { '.': 9, '!': 9, '?': 9, ',': 4, ';': 5, ':': 5 };

/** Dialogue text broken into pages; lines are wrapped by MEASURED width, so none can overflow the box. */
export function dialogPages(text: string, named: boolean): string[][] {
  const lines = wrapUiText(text, dialogTextWidth(named));
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += DIALOG_LINES) pages.push(lines.slice(i, i + DIALOG_LINES));
  return pages;
}

const isDir = (v: unknown): v is Facing => v === 'up' || v === 'down' || v === 'left' || v === 'right';

export class ScriptRunner {
  active = false;
  dialog: Dialog | null = null;
  /** Short quest notices waiting to be shown by the HUD (presentation only, never saved). */
  toasts: string[] = [];
  camTarget: { x: number; y: number } | null = null;
  private steps: ScriptStep[] = [];
  private pc = 0;
  private waitT = 0;
  private mover: { id: string; x: number; y: number; speed: number } | null = null;
  private skipping = false;
  private stack: { steps: ScriptStep[]; pc: number }[] = [];
  private fadeHeld = false;
  /** 0..1 darkness held by ["fade","out"] until ["fade","in"]. */
  dark = 0;
  private darkDir = 0;

  start(g: Game, steps: ScriptStep[]): void {
    if (this.active) this.stack.push({ steps: this.steps, pc: this.pc });
    this.steps = steps;
    this.pc = 0;
    this.active = true;
    this.skipping = false;
    g.p.moving = false;
    this.advance(g);
  }

  private finish(g: Game): void {
    const prev = this.stack.pop();
    if (prev) {
      this.steps = prev.steps;
      this.pc = prev.pc;
      this.advance(g);
      return;
    }
    this.active = false;
    this.dialog = null;
    this.camTarget = null;
    this.skipping = false;
    this.dark = 0;
    this.darkDir = 0;
    g.p.hold = false;
    for (const a of g.actors) a.d.scripted = false;
    g.requestSave();
  }

  private text(g: Game, raw: unknown): string {
    return String(raw ?? '').replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog);
  }

  private pos(g: Game, id: string): { x: number; y: number; facing: Facing; moving?: boolean; anim?: number } | null {
    if (id === 'player') return g.p;
    if (id === 'dog') return g.dog;
    return g.actor(id) ?? null;
  }

  /**
   * Tile position from script arguments. Either two numbers, or a marker in
   * the first slot: "@entityId" or "@entityId:dx:dy" (any entity on the
   * current map, usually a spawn used as a named stage mark).
   */
  private tile(g: Game, x: unknown, y: unknown): { x: number; y: number } {
    if (typeof x === 'string' && x.startsWith('@')) {
      const [id, dx = '0', dy = '0'] = x.slice(1).split(':');
      const e = g.map.entities.find((m) => m.id === id);
      return { x: (e?.x ?? 0) + Number(dx), y: (e?.y ?? 0) + Number(dy) };
    }
    return { x: Number(x) || 0, y: Number(y) || 0 };
  }

  /** Run steps until one needs to wait for time or the player. */
  private advance(g: Game): void {
    for (let guard = 0; guard < 500; guard++) {
      const s = this.steps[this.pc++];
      if (!s) return this.finish(g);
      const [op, a, b, c, d, e] = s;
      switch (op) {
        case 'say': {
          if (this.skipping) break;
          const speaker = this.text(g, a);
          const words = this.text(g, b);
          this.dialog = { speaker, pages: dialogPages(words, speaker !== ''), page: 0, options: null, targets: [], index: 0, shown: 0 };
          // A line that announces something just received is presented as an item card.
          if (speaker === '' && g.lastGrant && g.lastGrant.text === words) this.dialog.item = g.lastGrant.spec;
          return;
        }
        case 'choice': {
          this.skipping = false;
          const opts = (b as unknown as [string, string][]) ?? [];
          this.dialog = { speaker: '', pages: [wrapUiText(this.text(g, a), dialogTextWidth(false)).slice(0, 2)], page: 0, options: opts.map((o) => this.text(g, o[0])), targets: opts.map((o) => String(o[1])), index: 0, shown: 999 };
          return;
        }
        case 'label': break;
        case 'goto': this.jump(String(a)); break;
        case 'if': if (g.cond(a)) this.jump(String(b)); break;
        case 'end': this.pc = this.steps.length; break;
        case 'set': g.setFlag(String(a)); break;
        case 'clear': g.setFlag(String(a), false); break;
        case 'give': {
          const text = g.grant(String(a), typeof b === 'string' ? b : '');
          if (text && !this.skipping) {
            this.steps = [...this.steps.slice(0, this.pc), ['say', '', text], ...this.steps.slice(this.pc)];
          }
          break;
        }
        case 'take':
          if (a === 'crowns') g.save.crowns = Math.max(0, g.save.crowns - Number(b));
          else g.save.items[String(a)] = Math.max(0, (g.save.items[String(a)] ?? 0) - (Number(b) || 1));
          break;
        case 'quest': {
          const id = String(a);
          const was = g.save.quests[id];
          g.save.quests[id] = String(b);
          if (was !== String(b) && !this.skipping) {
            g.sfx.push('quest');
            g.pop(g.p.x, g.p.y - 14, 'text', '#b5e48c', b === 'done' ? 'QUEST COMPLETE' : was ? 'QUEST UPDATED' : 'NEW QUEST');
            if (this.toasts.length < 4) this.toasts.push(`${b === 'done' ? 'Quest complete' : was ? 'Quest updated' : 'New quest'}: ${QUESTS[id]?.name ?? id}`);
          }
          break;
        }
        case 'heal': g.save.hp = maxHp(g.save); break;
        case 'save': g.requestSave(); break;
        case 'wait':
          if (this.skipping) break;
          this.waitT = Number(a) || 0.5;
          return;
        case 'fade':
          this.darkDir = a === 'out' ? 1 : -1;
          if (this.skipping) {
            this.dark = a === 'out' ? 1 : 0;
            this.darkDir = 0;
            break;
          }
          this.fadeHeld = true;
          return;
        case 'tp':
          g.enterMap(String(a), String(b));
          g.p.hold = true;
          break;
        case 'spawn': {
          const at = this.tile(g, c, d);
          const act = g.spawn('npc', at.x * TILE, at.y * TILE, { look: String(b), facing: isDir(e) ? e : 'down' }, String(a));
          act.d.scripted = true;
          break;
        }
        case 'remove': {
          const act = g.actor(String(a));
          if (act) act.remove = true;
          g.actors = g.actors.filter((x) => !x.remove);
          break;
        }
        case 'face': {
          const t = this.pos(g, String(a));
          if (t && isDir(b)) t.facing = b;
          break;
        }
        case 'move': {
          const t = this.pos(g, String(a));
          if (!t) break;
          const at = this.tile(g, b, c);
          const x = at.x * TILE + (a === 'player' ? 3 : 2);
          const y = at.y * TILE + (a === 'player' ? 8 : 4);
          if (this.skipping) {
            t.x = x;
            t.y = y;
            break;
          }
          this.mover = { id: String(a), x, y, speed: Number(d) || 48 };
          return;
        }
        case 'hide': if (a === 'player') g.p.hidden = true; else { const t = g.actor(String(a)); if (t) t.off = true; } break;
        case 'show': if (a === 'player') g.p.hidden = false; else { const t = g.actor(String(a)); if (t) t.off = false; } break;
        case 'cam':
          this.camTarget = a === undefined ? null : { x: Math.round(this.tile(g, a, b).x * TILE - 72), y: Math.round(this.tile(g, a, b).y * TILE - 64) };
          break;
        case 'fx':
          if (this.skipping) break;
          if (a === 'shake') g.shake = 0.6;
          else if (a === 'flash') { if (!g.save.settings.reduceFlash) g.flashT = 0.25; }
          else for (let i = 0; i < 24; i++) g.pop(this.tile(g, b, c).x * TILE + 8, this.tile(g, b, c).y * TILE + 8, a === 'portal' ? 'ring' : 'puff', String(d ?? '#c77dff'));
          break;
        case 'sfx': if (!this.skipping) g.sfx.push(String(a)); break;
        case 'music': g.music = String(a); break;
        case 'shop':
          g.ui.open('shop', String(a));
          return;
        case 'run':
          if (SCRIPTS[String(a)]) {
            this.stack.push({ steps: this.steps, pc: this.pc });
            this.steps = SCRIPTS[String(a)]!;
            this.pc = 0;
          }
          break;
        case 'ending':
          g.setFlag(`ending.${String(a)}`);
          g.setFlag('ending_seen');
          this.active = false;
          this.dialog = null;
          this.stack = [];
          g.p.hold = false;
          g.ui.open('credits', String(a));
          return;
        default:
          break;
      }
    }
  }

  private jump(label: string): void {
    const i = this.steps.findIndex((s) => s[0] === 'label' && s[1] === label);
    this.pc = i < 0 ? this.steps.length : i + 1;
  }

  update(g: Game, dt: number): void {
    const input = g.input;
    g.p.hold = true;
    if (g.mode !== 'play') return; // a shop or other screen is open
    this.dark = Math.max(0, Math.min(1, this.dark + this.darkDir * dt * 3));
    if (this.fadeHeld) {
      if ((this.darkDir > 0 && this.dark >= 1) || (this.darkDir < 0 && this.dark <= 0)) {
        this.fadeHeld = false;
        this.advance(g);
      }
      return;
    }
    const d = this.dialog;
    if (d) {
      const page = d.pages[d.page] ?? [];
      const total = page.reduce((n, l) => n + l.length, 0);
      // Typewriter: letters flow evenly and rest for a beat after punctuation.
      const at = Math.floor(d.shown);
      const last = at > 0 && at < total ? page.join('').charAt(at - 1) : '';
      d.shown = Math.min(total, d.shown + (dt * TYPE_SPEED) / (TYPE_REST[last] ?? 1));
      if (d.options) {
        const step = input.menuY();
        if (step !== 0) {
          d.index = (d.index + step + d.options.length) % d.options.length;
          g.sfx.push('tick');
        }
        if (input.wasPressed('interact')) this.choose(g, d.index);
      } else if (input.wasPressed('interact') || input.wasPressed('melee')) this.next(g);
      else if (input.wasPressed('pause')) {
        this.skipping = true;
        this.dialog = null;
        this.advance(g);
      }
      return;
    }
    if (input.wasPressed('pause')) this.skipping = true;
    if (this.waitT > 0) {
      this.waitT -= dt;
      if (this.waitT <= 0 || this.skipping) {
        this.waitT = 0;
        this.advance(g);
      }
      return;
    }
    if (this.mover) {
      const m = this.mover;
      const t = this.pos(g, m.id);
      if (!t) {
        this.mover = null;
        return this.advance(g);
      }
      const dx = m.x - t.x;
      const dy = m.y - t.y;
      const dist = Math.hypot(dx, dy);
      const step = m.speed * dt;
      if (dist <= step || this.skipping) {
        t.x = m.x;
        t.y = m.y;
        if ('moving' in t) t.moving = false;
        const act = g.actor(m.id);
        if (act) act.d.step = 0;
        this.mover = null;
        this.advance(g);
        return;
      }
      t.x += (dx / dist) * step;
      t.y += (dy / dist) * step;
      t.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      if ('moving' in t) {
        t.moving = true;
        t.anim = (t.anim ?? 0) + dt;
      }
      const act = g.actor(m.id);
      if (act) act.d.step = 1;
      return;
    }
    this.advance(g);
  }

  /** Confirm: finish typing, turn the page, or close the box. */
  next(g: Game): void {
    const d = this.dialog;
    if (!d || d.options) return;
    const total = (d.pages[d.page] ?? []).reduce((n, l) => n + l.length, 0);
    if (d.shown < total) {
      d.shown = total;
      return;
    }
    g.sfx.push('tick');
    if (d.page < d.pages.length - 1) {
      d.page++;
      d.shown = 0;
      return;
    }
    this.dialog = null;
    this.advance(g);
  }

  choose(g: Game, index: number): void {
    const d = this.dialog;
    if (!d?.options) return;
    g.sfx.push('select');
    const target = d.targets[index] ?? '';
    this.dialog = null;
    this.jump(target);
    this.advance(g);
  }
}
