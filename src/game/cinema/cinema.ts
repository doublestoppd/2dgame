// The cinema: plays scenes (pictures and field beats on one clock) and holds everything a scene shows. It decides
// WHAT is on the screen; src/platform/art/shots/view.ts paints it. It knows nothing about the browser, so scenes run
// in tests too, where they take no time and leave the game in exactly the state a player would find it in.

import { SFX } from '../../platform/audio/songs';
import type { Game } from '../game';
import { dialogPages } from '../script';
import type { ScriptStep } from '../types';
import { SCENES } from './scenes';
import { Stage } from './stage';
import { CUT_TIME, FIELD_OPS, layOut, lookAt, type Arg, type Cut, type Look, type SceneDef, type TimedBeat, type Timeline } from './types';

/** What fills the screen: a shot with its settings and clock, the field, or black. */
export interface Picture {
  kind: 'shot' | 'field' | 'black';
  shot: string;
  look: Look;
  /** For each setting changed on the way, the picture's clock at that moment. */
  since: Record<string, number>;
  /** The picture's own clock, which waits while a line is being read, and the length it was planned for. */
  t: number;
  dur: number;
}
const FIELD: Picture = { kind: 'field', shot: '', look: {}, since: {}, t: 0, dur: 1 };
const BLACK: Picture = { ...FIELD, kind: 'black' };

/** The picture on the screen, and the one it is replacing while the change (`k` 0..1) is under way. */
export interface Screen { pic: Picture; from: Picture | null; cut: Cut; k: number }

interface Run { def: SceneDef; tl: Timeline; t: number; next: number; beat: number; before: Picture; mark: ReturnType<Stage['mark']> | null; waiting: boolean; field: boolean }

/** A guardian's entrance: seconds from start to end, and how long it may not strike afterwards. */
export const BAND = { open: 0.15, move: 0.5, plate: 0.7, close: 1.85, end: 2, calm: 0.5 };

export class Cinema {
  /** Pictures take time only where somebody can see them. Tests set it true to watch a scene in real time. */
  live = typeof document !== 'undefined';
  stage = new Stage();
  /** A picture kept up after its scene, or put up by ["shot", id]. */
  held: Picture | null = null;
  caption: { text: string; t: number; life: number } | null = null;
  /** Large words over a picture (the title): lines, height, seconds. */
  words: { lines: string[]; y: number; t: number; life: number } | null = null;
  band: { id: string; name: string; t: number } | null = null;
  /** A scene playing outside the game (before the title): any button ends it. */
  front = false;
  /** The picture kept up belongs to the title: it goes when a game begins. */
  frontHeld = false;
  private run: Run | null = null;
  private cutT = 9;
  private leaving: { pic: Picture; cut: Cut; dur: number } | null = null;
  private met = new Set<string>();
  private metIn = '';
  private quiet = 0;
  private used = false;

  /** Ids that have an entrance drawn for them. Set by the renderer from the shots called "guardian:<boss id>". */
  static entrances: ReadonlySet<string> = new Set();

  get active(): boolean { return this.run !== null; }
  /** Is there anything here for the renderer to do? */
  get idle(): boolean {
    const s = this.stage;
    return !this.run && !this.held && !this.leaving && !this.band && s.bars === 0 && s.near === null && s.light.amount === 0 && s.iris === 1 && s.whiteT < 0 && s.motes.length === 0 && s.emotes.length === 0;
  }
  /** Hearts and buttons keep out of the picture. */
  get bare(): boolean { return this.run !== null || this.held !== null || this.leaving !== null || this.band !== null || this.stage.dressed; }
  get id(): string { return this.run?.def.id ?? ''; }
  get clock(): number { return this.run?.t ?? 0; }
  get length(): number { return this.run?.tl.length ?? 0; }

  private pictureOf(tb: TimedBeat, tl: Timeline, t: number): Picture {
    const b = tb.beat;
    if (b.field) return FIELD;
    const into = Math.max(0, t - tb.at);
    const { look, since } = lookAt(tb, tl.cues, into);
    for (const k of Object.keys(since)) since[k]! += tb.from;
    return { kind: b.black ? 'black' : 'shot', shot: b.shot ?? '', look, since, t: tb.from + into, dur: tb.from + b.for };
  }

  /** What to paint now. */
  screen(g: Game): Screen {
    const calm = g.save.settings.reduceFlash;
    const mild = (cut: Cut): Cut => (calm && (cut === 'white' || cut === 'hard') ? 'dissolve' : cut);
    const time = (cut: Cut, own?: number): number => (calm && cut === 'hard' ? 0.25 : calm && cut === 'white' ? 0.6 : (own ?? CUT_TIME[cut]));
    const r = this.run;
    if (r) {
      const tb = r.tl.beats[r.beat]!;
      const pic = this.pictureOf(tb, r.tl, r.t);
      const cut = tb.beat.in ?? 'cut';
      const dur = time(cut, tb.beat.inFor);
      if (dur <= 0 || this.cutT >= dur) return { pic, from: null, cut: 'cut', k: 1 };
      const prev = r.tl.beats[r.beat - 1];
      return { pic, from: prev ? this.pictureOf(prev, r.tl, tb.at) : r.before, cut: mild(cut), k: this.cutT / dur };
    }
    const pic = this.held ?? FIELD;
    const l = this.leaving;
    if (l && this.cutT < l.dur) return { pic, from: l.pic, cut: mild(l.cut), k: this.cutT / l.dur };
    return { pic, from: null, cut: 'cut', k: 1 };
  }

  /** The field is out of sight: no need to paint it. */
  covers(g: Game): boolean {
    if (this.idle) return false;
    const s = this.screen(g);
    return s.pic.kind !== 'field' && (s.from === null || s.from.kind !== 'field');
  }

  /** The script steps that close a scene (an unknown scene has none). */
  endSteps(id: string): ScriptStep[] { return SCENES[id]?.end ?? []; }

  start(g: Game, asked: string, front = false): boolean {
    // (The dog's bowl stands on the ground of the place they have just come out of: the desert or the marsh.)
    const id = asked === 'bowl' ? `bowl_${g.save.spawn.includes('d05') ? 'sand' : g.save.spawn.includes('d06') ? 'marsh' : 'grass'}` : asked;
    const def = SCENES[id];
    if (!def) {
      console.warn(`There is no scene "${id}".`);
      return false;
    }
    const field = def.beats.some((b) => b.field) && def.bars !== false;
    if (!front) this.dropTitle(g);
    const before = this.held ?? (front ? BLACK : FIELD);
    this.held = null;
    this.leaving = null;
    this.front = front;
    this.used = true;
    this.cutT = 0;
    this.run = { def, tl: layOut(def), t: 0, next: 0, beat: 0, before, mark: front ? null : this.stage.mark(g), waiting: false, field };
    if (field) this.stage.perform(g, 'bars', ['on']);
    // Where nobody is watching only the lines take time: they wait for the button like any others.
    this.roll(g, this.live ? 0 : Infinity);
    return true;
  }

  private dropTitle(g: Game): void {
    if (!this.frontHeld) return;
    this.frontHeld = false;
    this.held = null;
    this.words = null;
    g.ui.filmed = false;
  }

  /** Jump to the end of the scene. */
  skip(g: Game): void {
    if (this.run) this.finish(g, true);
  }

  private finish(g: Game, skipped = false): void {
    const r = this.run!;
    const last = r.tl.beats[r.tl.beats.length - 1]!;
    const pic = this.pictureOf(last, r.tl, r.tl.length);
    this.run = null;
    this.frontHeld = this.front && r.def.hold === true;
    if (this.frontHeld) g.ui.filmed = true;
    this.front = false;
    this.caption = null;
    if (!r.def.hold) this.words = null;
    else if (skipped) {
      const w = r.tl.cues.filter((c) => c.op === 'words').pop();
      if (w && !this.words) this.cue(g, 'words', w.args);
      if (this.words) this.words.t = Math.max(1, this.words.t);
    }
    if (r.waiting) { g.script.dialog = null; r.waiting = false; }
    // Everybody goes back to where the scene found them, and every instruction is then carried out in full, in order.
    // A scene that was watched to the end and one that was skipped after a second therefore end alike.
    if (r.mark) {
      this.stage.restore(g, r.mark);
      for (const c of r.tl.cues) if (FIELD_OPS.has(c.op)) this.stage.perform(g, c.op, c.args, true);
    }
    const tunes = r.tl.cues.filter((c) => c.op === 'music');
    if (tunes.length > 0) g.music = String(tunes[tunes.length - 1]!.args[0] ?? 'none');
    this.stage.clear(!skipped);
    if (r.def.hold) this.held = { ...pic, t: pic.dur };
    else if (pic.kind !== 'field' && r.def.out && !skipped && this.live) {
      this.leaving = { pic, cut: r.def.out, dur: CUT_TIME[r.def.out] };
      this.cutT = 0;
    }
  }

  /** Run the clock on by `dt`, doing everything that falls due, and stop at a line until it has been read. */
  private roll(g: Game, dt: number): void {
    const r = this.run;
    if (!r) return;
    if (r.waiting) {
      if (g.script.dialog) return;
      r.waiting = false;
      // (The moment the box closes is the moment the scene goes on; no time is lost or gained.)
      dt = 0;
    }
    if (!this.live) dt = Infinity;
    const to = Math.min(r.tl.length, r.t + dt);
    for (;;) {
      const c = r.tl.cues[r.next];
      if (!c || c.at > to) break;
      r.next++;
      r.t = Math.max(r.t, c.at);
      this.turnTo(r);
      if (c.op === 'say') {
        this.say(g, String(c.args[0] ?? ''), String(c.args[1] ?? ''));
        r.waiting = true;
        return;
      }
      this.cue(g, c.op, c.args);
    }
    r.t = to;
    this.turnTo(r);
    if (r.t >= r.tl.length) this.finish(g);
  }

  private turnTo(r: Run): void {
    while (r.beat < r.tl.beats.length - 1 && r.t >= r.tl.beats[r.beat]!.end - 1e-9) {
      r.beat++;
      this.cutT = 0;
    }
  }

  private fill(g: Game, s: string): string {
    return s.replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog);
  }

  private say(g: Game, who: string, text: string): void {
    const speaker = this.fill(g, who);
    g.script.dialog = { speaker, pages: dialogPages(this.fill(g, text), speaker !== ''), page: 0, options: null, targets: [], index: 0, shown: 0 };
  }

  private cue(g: Game, op: string, args: readonly Arg[]): void {
    if (op === 'look') return; // (read straight from the timeline)
    if (!this.live && op !== 'music' && FIELD_OPS.has(op)) return; // (all of them are carried out at the end)
    switch (op) {
      case 'sfx': if (this.live) g.sfx.push(String(args[0])); return;
      case 'music': g.music = String(args[0] ?? 'none'); return;
      case 'caption': this.caption = args[0] ? { text: this.fill(g, String(args[0])), t: 0, life: Number(args[1]) || 2.5 } : null; return;
      case 'words': this.words = args[0] ? { lines: this.fill(g, String(args[0])).split('|'), y: Number(args[1] ?? 24), t: 0, life: Number(args[2]) || 9999 } : null; return;
      default: this.stage.perform(g, op, args);
    }
  }

  /**
   * A step of an ordinary script that belongs to us: ["shot", id, key, value, ...] puts a picture up, ["shot"] takes it
   * down, ["caption"], ["words"] and every field cue. None of them waits; follow with ["wait", seconds].
   */
  op(g: Game, step: ScriptStep, skipping: boolean): boolean {
    const [op, ...rest] = step as [string, ...Arg[]];
    if (op === 'shot') {
      const [id, ...kv] = rest;
      const look: Look = {};
      for (let i = 0; i + 1 < kv.length; i += 2) look[String(kv[i])] = kv[i + 1]!;
      this.held = id === undefined ? null : { kind: 'shot', shot: String(id), look, since: {}, t: 0, dur: 1e9 };
      this.used = true;
      return true;
    }
    if (op === 'caption' || op === 'words') {
      if (!skipping) this.cue(g, op, rest);
      this.used = true;
      return true;
    }
    if (!FIELD_OPS.has(op)) return false;
    this.used = true;
    return this.stage.perform(g, op, rest, skipping);
  }

  /**
   * Once a frame, before everything else. Returns the time the field gets (less in slow motion, 0 while it is
   * frozen), or null when nothing else may happen this frame.
   */
  step(g: Game, dt: number): number | null {
    if (!this.front) this.dropTitle(g);
    if (this.band) {
      this.band.t += dt;
      const any = this.band.t > 0.2 && g.input.heldActions().some((a) => g.input.wasPressed(a));
      if (this.band.t >= BAND.end || any) { this.band = null; this.quiet = BAND.calm; }
      return null;
    }
    this.quiet = Math.max(0, this.quiet - dt);
    // The script that used the stage is over: the field goes back to normal by itself.
    if (this.used && !this.run && !g.script.active) {
      this.used = false;
      this.held = null;
      this.caption = null;
      this.words = null;
      this.stage.clear(true);
      this.stage.relax();
    }
    if (this.idle && !this.used) return dt;
    this.cutT += dt;
    if (this.leaving && this.cutT >= this.leaving.dur) this.leaving = null;
    if (this.caption && (this.caption.t += dt) >= this.caption.life) this.caption = null;
    if (this.words && (this.words.t += dt) >= this.words.life) this.words = null;
    if (this.held && this.held.dur > 1e8) this.held.t += dt;
    const flow = this.stage.step(g, dt, this.live);
    // The scene's own clock never slows: its cuts stay on the music.
    this.roll(g, dt);
    return flow;
  }

  /** One frame of a scene in front of the title. Returns true once it is over (its last picture then stays). */
  stepFront(g: Game, dt: number): boolean {
    const r = this.run;
    if (!r) return true;
    this.step(g, dt);
    if (this.run && g.input.heldActions().some((a) => g.input.wasPressed(a))) this.finish(g, true);
    return this.run === null;
  }

  /**
   * A guardian has just seen the hero. The first time in each visit to the dungeon its picture crosses the screen while
   * everything holds still. Returns true while it may not move yet (the picture, and a breath after it).
   */
  entrance(g: Game, bossId: string, name: string): boolean {
    if (!this.live) return false;
    if (this.metIn !== g.dungeonId) { this.metIn = g.dungeonId; this.met.clear(); }
    if (!this.met.has(bossId) && Cinema.entrances.has(bossId)) {
      this.met.add(bossId);
      this.band = { id: bossId, name, t: 0 };
      g.sfx.push(`guardian_${bossId}` in SFX ? `guardian_${bossId}` : 'rumble');
    }
    return this.band !== null || this.quiet > 0;
  }
}
