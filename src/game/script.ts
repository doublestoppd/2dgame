// Cutscene / dialogue runner. A script is a JSON list of steps:
//   ["say", speaker, text]            text may use {hero}, {dog} and {way} (which way the goal is from here: "northeast of here")
//   ["choice", prompt, [[label, gotoLabel], ...], asker?, cancel?]
//       Back (Pause, Dodge or Wand shot) answers a choice only where that is safe:
//       cancel = a label to go to ("end" with no such label ends the script), or
//       false for a choice that must be answered. Without it, Back picks the last
//       option that plainly declines ("No", "Not now", "Let me think", "Leave" ...);
//       a choice with no such option cannot be cancelled.
//   ["label", name] ["goto", name] ["if", cond, name] ["end"]
//   ["set", flag] ["clear", flag] ["give", itemSpec, onceFlag?]
//   ["take", "crowns"|itemId, amount]  ["quest", id, stage] ["heal"] ["save"]
//   ["wait", seconds] ["fade", "out"|"in"] ["tp", map, spawn]
//   ["spawn", id, look, tx, ty, facing?] ["remove", id] ["face", id, dir]
//   ["move", id, tx, ty, speed?]       id may be "player" or "dog"
//   ["hide", id] ["show", id] ["cam", tx, ty] ["cam"]
//   ["fx", "flash"|"shake"|"burst"|"portal"|"light", tx?, ty?, color?]
//       ("light" hangs over the spot and rises for a few seconds, so it can be seen behind a text box)
//   Any tx,ty pair may instead be "@entityId" or "@entityId:dx:dy", 0
//   (a named mark on the map, e.g. a spawn), so scripts survive map edits.
//       ("@beside" is the free tile next to the hero that is nearest to the mover)
//   ["sfx", id] ["music", id] ["shop", id] ["run", scriptId]
//   ["decide", "release"|"union"]     what he answered by the lake, for good: written down at once (the flag ending.<id>)
//   ["credits"]                       the story is told (the flag ending_seen): title and credits. Ends the script.
//   ["bell", id, "ring"|"swing"]      a bell on the map rings as if he had struck it, or only moves a little (bells.ts)
//   ["letter", text]                  a sheet of paper over the picture, one page, closed like any box
// Acting:
//   ["pose", id, name, beats?]          hold an acting pose (src/platform/art/poses.ts): the sprite "<sprite>:<name>",
//       `beats` a second (0 = hold beat 0, -1 = hold beat 1). ["pose", id] goes back to normal. Poses end with the script.
//   ["go", id, tx, ty, speed?]          like move, but the script goes on while they walk
//   ["arrive"]                          wait until everybody sent off with "go" is there
//   ["pan", tx, ty, seconds?] ["pan"]   move the camera smoothly to a spot, or back to the hero
//   ["prop", id, sprite, tx, ty]        put a thing on the stage (a sprite id, or "orb" for a ball of light)
//   ["fly", id, tx, ty, speed?]         move a prop through the air to a spot (waits)
//   ["caption", text, seconds]          a few words over the picture, without a box
//   ["box", "top"|"foot"]             where the text box goes from here on (else it looks where the hero, the speaker and the dog are)
//   ["calm"]                            no enemies near the hero until the map is entered again (scenes out in the world)
//   ["lesson", spell]                 the wand casts a new spell once by itself (src/game/lesson.ts); Interact or Pause cuts it short
//   ["bossend", what]                the end of a dungeon: seal, stone, gateway, ring (src/game/bossend.ts)
//   ["tablet", what]                 a tablet charges, or gives its spell (src/game/tablet.ts)
//   ["breach", "open"|"wide"|"rest"]    how the breach by the fishing spot stands (see breachSize)
// The playable opening (src/game/opening.ts):
//   ["scene"]                           a new scene: skipping the one before stops here
//   ["checkpoint", spawn]               Continue comes back to this spawn of the current map
//   ["opening", stage]                  what follows a scene (see openingStep; "leave": the old man goes his own way from here)
//   ["scene", id]                      play a scene of pictures and field beats (src/content/scenes), then go on
//   ["shot", id, key, value, ...] ["shot"]   put a single picture up behind what follows, and take it down
//   The field cues of the scenes (bars, camera, close, light, emote, puff, freeze, slow, iris ...) work here as
//   steps too, and none of them waits: see src/game/cinema/README.md
// Pressing Pause twice during a cutscene (the first press asks) skips ahead to
// the next choice, the next ["scene"] or the end, still applying every state change, so skipping
// is always safe.

import { calmEcho } from './echo';
import { chosen } from './beats';
import { ringBell } from './bells';
import { bossEndStep } from './bossend';
import { tabletStep } from './tablet';
import { wayWords } from './goals';
import { propLayer } from '../core/tileset';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../core/config';
import type { Facing } from '../core/movement';
import { letterDialog } from '../platform/letter';
import { wrapUiText } from '../platform/pixelFont';
import { QUESTS, SCRIPTS } from './data';
import { dogToMark, putDog } from './dog';
import { turnTo } from './dogwalk';
import type { Game } from './game';
import { beginLesson, endLesson, stepLesson, type Lesson } from './lesson';
import { maxHp } from './save';
import { besideHero, openingStep } from './opening';
import type { ScriptStep } from './types';
import { type Box, DIALOG_LINES, dialogOnTop, dialogTextWidth } from './uikit';

export interface Dialog {
  speaker: string;
  pages: string[][];
  page: number;
  options: string[] | null;
  targets: string[];
  index: number;
  /** Characters revealed so far on this page (typewriter effect). */
  shown: number;
  /** A choice that Back may answer: the label Back goes to, and the option it stands for (-1 when it is none of them). */
  cancel?: { target: string; index: number };
  /** Grant spec ("ring:haste") when this text announces a find: it is shown as an item card. */
  item?: string;
  /** A short question by itself: one small box, the answers under it. */
  small?: boolean;
  /** It is written on a sheet of paper that lies over the picture (["letter", text]). */
  letter?: boolean;
  /** The box is at the head of the picture, because somebody who is talking stands where it usually is. */
  top?: boolean;
}

/** Letters per second of the typewriter, and how long it rests after punctuation (in letters). */
const TYPE_SPEED = 60;
const TYPE_REST: Record<string, number> = { '.': 9, '!': 9, '?': 9, ',': 4, ';': 5, ':': 5 };

/** Sentences of a text: split after . ! ? (and any closing quote) where a space follows. */
function sentences(text: string): string[] {
  return text.split(/(?<=[.!?]["')\u2019\u201d]*)\s+/).filter((s) => s !== '');
}

/**
 * Dialogue text broken into pages of at most DIALOG_LINES lines. Lines are
 * wrapped by MEASURED width, so none can overflow the box. A page holds whole
 * sentences: one that does not fit in the space left starts the next page.
 * Only a sentence longer than a page is split, evenly, so no page is left
 * with a stray last line.
 */
export function dialogPages(text: string, named: boolean): string[][] {
  const width = dialogTextWidth(named);
  const wrap = (parts: string[]): string[] => wrapUiText(parts.join(' '), width);
  // Each page is a list of parts; `whole` marks the ones that are complete sentences.
  const pages: { parts: string[]; whole: boolean[] }[] = [];
  let cur: { parts: string[]; whole: boolean[] } = { parts: [], whole: [] };
  const flush = (): void => {
    if (cur.parts.length > 0) pages.push(cur);
    cur = { parts: [], whole: [] };
  };
  for (const paragraph of text.split('\n')) {
    flush();
    for (const s of sentences(paragraph)) {
      if (cur.parts.length > 0 && wrap([...cur.parts, s]).length <= DIALOG_LINES) {
        cur.parts.push(s);
        cur.whole.push(true);
        continue;
      }
      flush();
      const lines = wrap([s]);
      if (lines.length <= DIALOG_LINES) {
        cur = { parts: [s], whole: [true] };
        continue;
      }
      // Too long for one page: share its lines evenly (4 lines become 2 + 2, not 3 + 1).
      const n = Math.ceil(lines.length / DIALOG_LINES);
      const base = Math.floor(lines.length / n);
      let at = 0;
      for (let i = 0; i < n; i++) {
        const take = base + (i < lines.length % n ? 1 : 0);
        cur = { parts: [lines.slice(at, at + take).join(' ')], whole: [false] };
        at += take;
        if (i < n - 1) flush();
      }
    }
  }
  flush();
  // A page of one short line borrows the sentence before it, when the page before has one to spare.
  for (let i = 1; i < pages.length; i++) {
    const a = pages[i - 1]!;
    const b = pages[i]!;
    if (wrap(b.parts).length > 1 || a.parts.length < 2 || !a.whole[a.parts.length - 1] || !b.whole[0]) continue;
    const moved = [a.parts[a.parts.length - 1]!, ...b.parts];
    if (wrap(moved).length > DIALOG_LINES) continue;
    a.parts.pop();
    a.whole.pop();
    b.parts = moved;
    b.whole.unshift(true);
  }
  const out = pages.map((pg) => wrap(pg.parts));
  return out.length > 0 ? out : [['']];
}

/** Option labels that plainly decline or walk away. Back picks the last such option of a choice. */
const DECLINES = /^(no|no,? thanks?|no,? thank you|not now|not yet|not today|maybe later|later|let me think|never mind|nothing|leave|goodbye|bye|back|cancel|stop)[.!]?$/i;

/** What Back does at a choice (see the notes at the top of this file); undefined = it must be answered. */
export function choiceCancel(options: readonly (readonly [string, string])[], spec: unknown): { target: string; index: number } | undefined {
  if (spec === false) return undefined;
  if (typeof spec === 'string' && spec !== '') return { target: spec, index: options.findIndex((o) => o[1] === spec) };
  for (let i = options.length - 1; i >= 0; i--) if (DECLINES.test(String(options[i]![0]).trim())) return { target: String(options[i]![1]), index: i };
  return undefined;
}

const isDir = (v: unknown): v is Facing => v === 'up' || v === 'down' || v === 'left' || v === 'right';

/** How long the "press again to skip" prompt stays up, in seconds. */
export const SKIP_ASK_TIME = 3;

/** An acting pose somebody holds: beat `rate` times a second since `at` (0: beat 0, below 0: beat 1). */
export interface Pose { name: string; rate: number; at: number }

/** He trembles for half a second, holds still, and trembles again. */
export const growlBeat = (t: number): number => (t % 2.1 < 0.5 ? Math.floor(t * 12) % 2 : 0);

/** Which of its two drawings a pose shows at `time`. */
export function poseBeat(p: Pose, time: number): number {
  if (p.name === 'growl' && p.rate > 0) return growlBeat(time - p.at);
  return p.rate === 0 ? 0 : p.rate < 0 ? 1 : Math.floor((time - p.at) * p.rate) % 2;
}

/** What makes a scene of a talk. */
const STAGING = new Set(['move', 'go', 'fly', 'place', 'spawn', 'scene', 'shot', 'cam', 'pan']);
const isStaged = (steps: readonly ScriptStep[]): boolean => steps.some((s) => STAGING.has(String(s[0])));

interface Walk { id: string; x: number; y: number; speed: number; air: boolean }

export class ScriptRunner {
  active = false;
  dialog: Dialog | null = null;
  /** Short quest notices waiting to be shown by the HUD (presentation only, never saved). */
  toasts: string[] = [];
  camTarget: { x: number; y: number } | null = null;
  private steps: ScriptStep[] = [];
  private pc = 0;
  private waitT = 0;
  private mover: Walk | null = null;
  /** People sent off with "go", who walk while the script goes on. */
  private walkers: Walk[] = [];
  private arriving = false;
  /** The wand showing what a new spell does, while it lasts. */
  lesson: Lesson | null = null;
  /** Poses held right now, by "player", "dog" or actor id (drawn by the renderer). */
  poses = new Map<string, Pose>();
  /** Words over the picture and the seconds they still stay. */
  caption: { text: string; t: number } | null = null;
  private skipping = false;
  /** What was handed over in the part that was skipped: the cards are shown at the end, so nobody misses that he got something. */
  private missed: ScriptStep[] = [];
  /** Where the box of this conversation is: chosen with its first words, so that it does not jump about (null = not yet). */
  private onTop: boolean | null = null;
  /** People walk about in what runs now, or the picture itself goes somewhere: a scene, not only somebody saying something. The hearts and the counters keep out of it (render.ts). */
  staged = false;
  /** The thing whose words are being read. */
  about: { x: number; y: number; w: number; h: number } | null = null;
  /** Seconds left in which a second Pause skips the scene (the HUD shows the prompt while above 0). */
  skipAsk = 0;
  private stack: { steps: ScriptStep[]; pc: number }[] = [];
  /** A scene started by ["scene", id] has the screen. */
  private filming = false;

  /** Is a scene of this name still to come in what runs now? (The picture of the land asks: src/platform/rot.) */
  toCome(id: RegExp): boolean {
    const in_ = (steps: ScriptStep[], pc: number): boolean => steps.some((s, i) => i >= pc && s[0] === 'scene' && id.test(String(s[1] ?? '')));
    return this.active && (in_(this.steps, this.pc) || this.stack.some((s) => in_(s.steps, s.pc)));
  }
  /** Is it still running? A skip ends it here; its lines come back here when they have been read. */
  private stillFilming(g: Game): boolean {
    if (this.filming && this.skipping) g.cinema.skip(g);
    return (this.filming = this.filming && g.cinema.active);
  }
  private fadeHeld = false;
  /** 0..1 darkness held by ["fade","out"] until ["fade","in"]. */
  dark = 0;
  private darkDir = 0;

  /**
   * Pause was pressed in a scene. The first press only asks (one reflex key press must not lose a
   * scene); a second press while the prompt is up skips. Returns true when the scene should skip.
   */
  private askSkip(g: Game): boolean {
    if (this.skipAsk > 0) {
      this.skipAsk = 0;
      return true;
    }
    this.skipAsk = SKIP_ASK_TIME;
    g.sfx.push('tick');
    return false;
  }

  start(g: Game, steps: ScriptStep[]): void {
    if (this.active) this.stack.push({ steps: this.steps, pc: this.pc });
    // Nothing hangs in the air while people talk.
    else g.shots = g.shots.filter((s) => s.spell !== null && s.team === 'player');
    this.steps = steps;
    this.pc = 0;
    this.staged = isStaged(steps) || (this.active && this.staged);
    this.active = true;
    this.skipping = false;
    this.skipAsk = 0;
    g.p.moving = false;
    // A swing or cast in progress must not stay drawn for the whole scene.
    g.p.attackT = 0;
    g.p.castT = 0;
    calmEcho(g);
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
    this.active = this.staged = false;
    this.about = null;
    this.dialog = null;
    this.onTop = null;
    this.camTarget = null;
    this.skipping = false;
    this.poses.clear();
    this.caption = null;
    this.walkers = [];
    this.arriving = false;
    this.dark = 0;
    this.darkDir = 0;
    g.p.hold = false;
    for (const a of g.actors) a.d.scripted = false;
    // A breath before anything can hit him again.
    g.p.grace = Math.max(g.p.grace, 0.8);
    g.requestSave();
    if (this.missed.length > 0) this.start(g, this.missed.splice(0));
  }

  private text(g: Game, raw: unknown): string {
    return String(raw ?? '').replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog).replace(/\{way\}/g, () => wayWords(g));
  }

  /** The box must not hide the people who talk: the hero, whoever speaks, and the dog when he is with them. */
  private place(g: Game, speaker: string): boolean {
    if (this.onTop !== null) return this.onTop;
    const at = (o: { x: number; y: number }, w: number, h: number): Box => ({ x: o.x - g.cam.x, y: o.y + h - 16 - g.cam.y, w, h: 16 });
    const people: Box[] = g.p.hidden ? [] : [at(g.p, PLAYER.hitboxW, PLAYER.hitboxH)];
    const name = speaker.toLowerCase();
    const who = g.actors.find((a) => a.type === 'npc' && !a.off && !a.remove && (String(a.props.name ?? '').toLowerCase() === name || a.id.toLowerCase() === name));
    if (who) people.push(at(who, who.w, who.h));
    if (g.dog && Math.hypot(g.dog.x - g.p.x, g.dog.y - g.p.y) < 3 * TILE) people.push(at(g.dog, 12, 12));
    // (What is written on a big thing is read with the thing in sight.)
    if (this.about && name === '') { const o = this.about; for (let y = 0; y < o.h; y += TILE) people.push({ x: o.x - g.cam.x, y: o.y + y - g.cam.y, w: o.w, h: TILE }); }
    this.onTop = dialogOnTop(people.filter((p) => p.x + p.w > 0 && p.y + p.h > 0 && p.x < VIEW_W && p.y < VIEW_H));
    return this.onTop;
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
  private tile(g: Game, x: unknown, y: unknown, who = ''): { x: number; y: number } {
    if (x === '@beside') return besideHero(g, this.pos(g, who));
    if (typeof x === 'string' && x.startsWith('@')) {
      const [id, dx = '0', dy = '0'] = x.slice(1).split(':');
      const here = g.marks.get(id!);
      if (here) return { x: here.x + Number(dx), y: here.y + Number(dy) };
      // The live actor first (a boss lies where it fell, a spawned npc stands where it walked), then the map entity.
      const live = id === 'player' ? g.p : id === 'dog' ? g.dog : g.actor(id!);
      if (live) {
        const w = 'w' in live ? live.w : PLAYER.hitboxW;
        const h = 'h' in live ? live.h : PLAYER.hitboxH;
        return { x: Math.floor((live.x + w / 2) / TILE) + Number(dx), y: Math.floor((live.y + h / 2) / TILE) + Number(dy) };
      }
      const e = g.map.entities.find((m) => m.id === id);
      return { x: (e?.x ?? 0) + Number(dx), y: (e?.y ?? 0) + Number(dy) };
    }
    return { x: Number(x) || 0, y: Number(y) || 0 };
  }

  /** Where someone stands on a tile: centred (the hero is 10 wide, the dog 12, a villager a full tile). */
  private walkTo(g: Game, id: string, x: unknown, y: unknown, speed: unknown): Walk | null {
    const t = this.pos(g, id);
    if (!t) return null;
    const at = this.tile(g, x, y, id);
    return {
      id, speed: Number(speed) || 48, air: false,
      x: at.x * TILE + (id === 'player' ? 3 : 'w' in t && typeof t.w === 'number' ? (TILE - t.w) / 2 : 2),
      y: at.y * TILE + (id === 'player' ? 8 : 4),
    };
  }

  /** One frame of a walk. True once it is over. */
  private stepWalk(g: Game, m: Walk, dt: number): boolean {
    const t = this.pos(g, m.id);
    if (!t) return true;
    // The dog walks on legs of his own.
    if (m.id === 'dog' && g.dog && !this.skipping) return dogToMark(g, g.dog, m, m.speed, dt);
    const dx = m.x - t.x;
    const dy = m.y - t.y;
    const dist = Math.hypot(dx, dy);
    const step = m.speed * dt;
    const act = g.actor(m.id);
    if (t === g.dog) {
      putDog(g.dog, m.x, m.y);
      return true;
    }
    if (dist <= step || this.skipping) {
      t.x = m.x;
      t.y = m.y;
      if ('moving' in t) t.moving = false;
      if (act) act.d.step = 0;
      return true;
    }
    t.x += (dx / dist) * step;
    t.y += (dy / dist) * step;
    // (Someone who recoils goes backwards, still looking at what frightened him.)
    if (m.air || this.poses.get(m.id)?.name === 'back') return false;
    t.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    if ('moving' in t) {
      t.moving = true;
      t.anim = (t.anim ?? 0) + dt;
    }
    if (act) act.d.step = 1;
    return false;
  }

  /** Run steps until one needs to wait for time or the player. */
  private advance(g: Game): void {
    if (this.stillFilming(g)) return;
    for (let guard = 0; guard < 500; guard++) {
      const s = this.steps[this.pc++];
      if (!s) return this.finish(g);
      const [op, a, b, c, d, e] = s;
      switch (op) {
        case 'say': {
          if (this.skipping) break;
          const speaker = this.text(g, a);
          const words = this.text(g, b);
          this.dialog = { speaker, pages: dialogPages(words, speaker !== ''), page: 0, options: null, targets: [], index: 0, shown: 0, top: this.place(g, speaker) };
          // A line that announces something just received is presented as an item card.
          if (typeof c === 'string') this.dialog.item = c;
          else if (speaker === '' && g.lastGrant && g.lastGrant.text === words) this.dialog.item = g.lastGrant.spec;
          return;
        }
        case 'choice': {
          this.skipping = false;
          const opts = (b as unknown as [string, string][]) ?? [];
          // An optional fourth entry names who is asking, shown on the name plate.
          const asker = typeof c === 'string' ? this.text(g, c) : '';
          this.dialog = { speaker: asker, pages: [wrapUiText(this.text(g, a), dialogTextWidth(asker !== '')).slice(0, 2)], page: 0, options: opts.map((o) => this.text(g, o[0])), targets: opts.map((o) => String(o[1])), index: 0, shown: 999, top: this.place(g, asker) };
          // An optional fifth entry says what Back does here.
          const cancel = choiceCancel(opts, d);
          if (cancel) this.dialog.cancel = cancel;
          // ("small": a short question by itself. Its box keeps to the half of the picture where the hero is not.)
          if (e === 'small') {
            this.dialog.small = true;
            this.dialog.top = g.p.y + PLAYER.hitboxH / 2 - g.cam.y > VIEW_H / 2;
          }
          return;
        }
        case 'label': break;
        case 'goto': this.jump(String(a)); break;
        case 'if': if (g.cond(a)) this.jump(String(b)); break;
        case 'end': this.pc = this.steps.length; break;
        case 'set': g.setFlag(String(a)); break;
        case 'clear': g.setFlag(String(a), false); break;
        case 'give': {
          // An optional fourth entry names the giver: "Marta gave you ..." instead of "You found ...".
          const text = g.grant(String(a), typeof b === 'string' ? b : '', typeof c === 'string' ? this.text(g, c) : '');
          if (text && !this.skipping) {
            this.steps = [...this.steps.slice(0, this.pc), ['say', '', text], ...this.steps.slice(this.pc)];
          } else if (text && !String(a).startsWith('crowns')) this.missed.push(['say', '', text, String(a)]);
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
          // (Who is where, and what lies about, can hang on it.)
          if (was !== String(b)) g.flagVer++;
          if (was !== String(b) && !this.skipping) {
            g.sfx.push('quest');
            if (this.toasts.length < 4) this.toasts.push(`${b === 'done' ? 'Quest complete' : was ? 'Quest updated' : 'New quest'}: ${QUESTS[id]?.name ?? id}`);
          }
          break;
        }
        case 'heal': g.save.hp = maxHp(g.save); break;
        case 'save':
          // Scripts hold ordinary saves until they end; an explicit save step writes at once.
          g.requestSave();
          g.saveNow = true;
          break;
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
          this.onTop = null;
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
          if (t && isDir(b)) {
            if (t === g.dog && !this.skipping) turnTo(g.dog, b);
            else t.facing = b;
          }
          break;
        }
        case 'move':
        case 'go': {
          const m = this.walkTo(g, String(a), b, c, d);
          if (!m) break;
          this.walkers = this.walkers.filter((w) => w.id !== m.id);
          if (this.skipping) this.stepWalk(g, m, 0);
          else if (op === 'go') this.walkers.push(m);
          else {
            this.mover = m;
            return;
          }
          break;
        }
        case 'arrive':
          if (this.skipping || this.walkers.length === 0) break;
          this.arriving = true;
          return;
        case 'pose':
          if (typeof b === 'string' && b !== '') this.poses.set(String(a), { name: b, rate: typeof c === 'number' ? c : 1, at: g.time });
          else this.poses.delete(String(a));
          break;
        case 'pan': {
          const at = a === undefined ? null : this.tile(g, a, b);
          this.camTarget = at ? { x: at.x * TILE - 72, y: at.y * TILE - 64 } : null;
          if (!this.skipping) g.slide = { fx: g.cam.x, fy: g.cam.y, t: 0, time: Number(c) || 0.8 };
          break;
        }
        case 'prop': {
          const at = this.tile(g, c, d);
          const act = g.newActor('prop', String(a), at.x * TILE, at.y * TILE, TILE, TILE);
          act.sprite = String(b);
          act.layer = propLayer(act.sprite, e);
          act.d.scripted = true;
          g.actors.push(act);
          break;
        }
        case 'fly': {
          const act = g.actor(String(a));
          if (!act) break;
          const at = this.tile(g, b, c);
          const m: Walk = { id: String(a), x: at.x * TILE, y: at.y * TILE, speed: Number(d) || 48, air: true };
          if (this.skipping) {
            this.stepWalk(g, m, 0);
            break;
          }
          this.mover = m;
          return;
        }
        case 'box':
          this.onTop = a === 'top';
          break;
        case 'calm':
          // Whatever was prowling about here has gone off somewhere (it is back the next time he comes by).
          for (const o of g.actors) if (o.type === 'enemy' && Math.hypot(o.x - g.p.x, o.y - g.p.y) < 130) o.dead = true;
          break;
        case 'lesson':
          if (this.skipping) break;
          this.lesson = beginLesson(g, String(a));
          if (!this.lesson) break;
          return;
        // The end of a dungeon (bossend.ts): "unseal", "power", "shut", "ring", "lift", "out". The tablets (tablet.ts).
        case 'bossend':
        case 'tablet': {
          const next = (op === 'tablet' ? tabletStep : bossEndStep)(g, String(a), this.skipping);
          if (typeof next !== 'number') {
            this.stack.push({ steps: this.steps, pc: this.pc });
            this.steps = next;
            this.pc = 0;
          } else if (next > 0 && !this.skipping) {
            this.waitT = next;
            return;
          }
          break;
        }
        case 'caption':
          if (!this.skipping) this.caption = { text: this.text(g, a), t: Number(b) || 2 };
          break;
        case 'breach':
          g.breach = { to: String(a), at: g.time };
          break;
        case 'checkpoint':
          g.save.map = g.map.id;
          g.save.spawn = String(a);
          g.requestSave();
          break;
        case 'opening':
          openingStep(g, String(a));
          break;
        case 'hide': if (a === 'player') g.p.hidden = true; else { const t = g.actor(String(a)); if (t) t.off = true; } break;
        case 'show': if (a === 'player') g.p.hidden = false; else { const t = g.actor(String(a)); if (t) t.off = false; } break;
        case 'cam':
          this.camTarget = a === undefined ? null : { x: Math.round(this.tile(g, a, b).x * TILE - 72), y: Math.round(this.tile(g, a, b).y * TILE - 64) };
          break;
        case 'fx':
          if (this.skipping) break;
          if (a === 'shake') g.shake = 0.6;
          else if (a === 'flash') { if (!g.save.settings.reduceFlash) g.flashT = 0.25; }
          else if (a === 'light') {
            const at = this.tile(g, b, c);
            for (let i = 0; i < 14; i++) g.fx.push({ kind: 'light', x: at.x * TILE + 8 + (g.rand() - 0.5) * 10, y: at.y * TILE + 6 - g.rand() * 6, t: 0, life: 4 + g.rand() * 2, vx: (g.rand() - 0.5) * 2, vy: -4 - g.rand() * 5, color: String(d ?? '#8ab4ff') });
          }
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
            this.staged ||= isStaged(this.steps);
          }
          break;
        // Two steps, so that a game closed between them is not asked again (beats.ts, `unfinished`).
        case 'decide':
          g.setFlag(`ending.${String(a)}`);
          g.requestSave();
          g.saveNow = true;
          break;
        case 'credits':
          g.setFlag('ending_seen');
          this.active = false;
          this.dialog = null;
          this.onTop = null;
          this.poses.clear();
          this.caption = null;
          this.stack = [];
          g.p.hold = false;
          g.ui.open('credits', chosen(g));
          return;
        case 'bell':
          ringBell(g, String(a), b === 'swing' ? 'swing' : 'ring', this.skipping);
          break;
        case 'letter': {
          if (this.skipping) break;
          this.dialog = letterDialog(this.text(g, a));
          return;
        }
        case 'scene':
          // (Without an id: a new scene of the script begins, and skipping the one before stops here.)
          if (a === undefined) { this.skipping = false; this.onTop = null; break; }
          // Its closing steps run after it like the steps of any script.
          this.stack.push({ steps: this.steps, pc: this.pc });
          this.steps = g.cinema.endSteps(String(a));
          this.pc = 0;
          this.filming = g.cinema.start(g, String(a));
          if (this.stillFilming(g)) return;
          break;
        default:
          g.cinema.op(g, s, this.skipping);
          break;
      }
    }
  }

  /** Stop whatever is playing, wherever it is (debug jumps, skipping the opening). Nothing more of it is applied. */
  abort(g: Game): void {
    this.stack = [];
    this.missed = [];
    this.waitT = 0;
    this.mover = null;
    if (this.lesson) endLesson(g, this.lesson);
    this.lesson = null;
    this.fadeHeld = false;
    this.steps = [];
    this.finish(g);
  }

  /** The scene is being skipped: everybody still on the way is there. */
  private landAll(g: Game): void {
    for (const m of this.walkers.splice(0)) this.stepWalk(g, m, 0);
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
    if (this.lesson) {
      const cut = input.wasPressed('interact') || input.wasPressed('pause') || input.wasPressed('melee');
      if (!stepLesson(g, this.lesson, dt) && !cut) return;
      endLesson(g, this.lesson);
      this.lesson = null;
      return this.advance(g);
    }
    this.skipAsk = Math.max(0, this.skipAsk - dt);
    if (this.caption && (this.caption.t -= dt) <= 0) this.caption = null;
    if (this.walkers.length > 0) this.walkers = this.walkers.filter((m) => !this.stepWalk(g, m, dt));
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
        else if (d.cancel && (input.wasPressed('pause') || input.wasPressed('dodge') || input.wasPressed('ranged'))) this.cancelChoice(g);
      } else if (input.wasPressed('interact') || input.wasPressed('melee')) this.next(g);
      else if (input.wasPressed('pause') && this.askSkip(g)) {
        this.skipping = true;
        this.dialog = null;
        this.landAll(g);
        this.advance(g);
      }
      return;
    }
    if (input.wasPressed('pause') && this.askSkip(g)) this.skipping = true;
    if (this.filming) return this.advance(g);
    if (this.waitT > 0) {
      this.waitT -= dt;
      if (this.skipping) this.landAll(g);
      if (this.waitT <= 0 || this.skipping) {
        this.waitT = 0;
        this.advance(g);
      }
      return;
    }
    if (this.arriving) {
      if (this.skipping) for (const m of this.walkers.splice(0)) this.stepWalk(g, m, 0);
      if (this.walkers.length > 0) return;
      this.arriving = false;
      return this.advance(g);
    }
    if (this.mover) {
      if (!this.stepWalk(g, this.mover, dt)) return;
      this.mover = null;
      return this.advance(g);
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

  /** Back at a choice: take the declining answer, where the choice has one. Returns false when it must be answered. */
  cancelChoice(g: Game): boolean {
    const d = this.dialog;
    if (!d?.options || !d.cancel) return false;
    g.sfx.push('tick');
    this.dialog = null;
    this.jump(d.cancel.target);
    this.advance(g);
    return true;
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
