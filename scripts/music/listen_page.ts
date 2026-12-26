// The listening page: the game's own engine behind a list of every piece. Bundled by listen.ts.

import { BED_OF } from '../../src/platform/audio/catalog';
import { DEFAULT_STATE, MusicEngine, type MusicState } from '../../src/platform/audio/engine';
import { Walker, type Piece } from '../../src/platform/audio/format';
import { findPiece } from '../../src/platform/audio/library';
import { GROUPS } from './listen_list';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const el = (tag: string, cls = '', text = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- sound: the same stage as in the game
let ctx: AudioContext | null = null;
let engine: MusicEngine | null = null;
let level: GainNode | null = null;
let volume = 0.8;
/** After the game's own limiter, so that this page only turns the finished sound up or down. */
const gainOf = (v: number): number => v * 1.45;

function sound(): MusicEngine {
  if (engine && ctx) {
    if (ctx.state !== 'running') void ctx.resume();
    return engine;
  }
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const c = new C();
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 6;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  level = c.createGain();
  level.gain.value = gainOf(volume);
  comp.connect(level);
  level.connect(c.destination);
  const music = c.createGain();
  music.gain.value = 0.9 * 0.36 * 0.8; // the game's volumes: main, 6 of 10, music
  music.connect(comp);
  const air = c.createGain();
  air.gain.value = 0.9 * 0.64 * 0.9; // main, 8 of 10, effects
  air.connect(comp);
  engine = new MusicEngine(c, music, air);
  ctx = c;
  void c.resume();
  window.setInterval(() => {
    if (c.state === 'running') engine!.pump(c.currentTime, c.currentTime + (document.hidden ? 1.6 : 0.3));
  }, 40);
  return engine;
}

// --------------------------------------------------------------------- what plays
let current = '';
let state: Partial<MusicState> = {};
let air = true;
let walk: { until: number; steps: Step[]; at: number } | null = null;
let stingEnd = 0;

interface Span { index: number; start: number; long: number }
interface Plan { spans: Span[]; total: number }
/** The sections of one round (and the introduction) with their times. */
function plan(p: Piece, form: string): Plan {
  const w = new Walker(p, form);
  const n = (w.form.intro?.length ?? 0) + w.form.loop.length;
  const spans: Span[] = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const x = w.next()!;
    const long = x.at(x.steps);
    spans.push({ index: w.index, start: total, long });
    total += long;
  }
  return { spans, total };
}
const plans = new Map<string, Plan>();
const planOf = (p: Piece, form: string): Plan => {
  const k = `${p.id}/${form}`;
  if (!plans.has(k)) plans.set(k, plan(p, form));
  return plans.get(k)!;
};

const bedOf = (id: string): string => (air ? BED_OF[id] ?? '' : '');
function send(): void {
  engine?.set({ ...DEFAULT_STATE, ...state, piece: current, ambience: current ? bedOf(current) : '' });
}

/** In the game a piece goes on where it was left. Here a tap starts it from the top; only the walk remembers. */
const resumes = new Map<Piece, boolean | undefined>();
function remember(on: boolean): void {
  for (const g of GROUPS) {
    for (const [id] of g.pieces) {
      const p = findPiece(id)!;
      if (!resumes.has(p)) resumes.set(p, p.resume);
      p.resume = on ? resumes.get(p) : false;
    }
  }
}

function play(id: string): void {
  stopWalk();
  remember(false);
  const e = sound();
  const p = findPiece(id)!;
  if (p.role === 'sting') {
    if (current) stop();
    e.sting(id);
    stingEnd = ctx!.currentTime + 0.05 + planOf(p, '').total;
    current = id;
    e.set({ ...DEFAULT_STATE, piece: '' });
  } else {
    state = { ...(START[p.role] ?? {}), ...(id === 'home' ? { progress: 0 } : {}) };
    e.set({ piece: '' });
    current = id;
    send();
  }
  mark();
}
const START: Record<string, Partial<MusicState>> = { dungeon: { progress: 0 }, boss: { intensity: 2 }, town: { intensity: 1 } };

function stop(): void {
  stopWalk();
  current = '';
  engine?.silence(0.15);
  window.setTimeout(() => engine?.release(), 60);
  engine?.set({ ...DEFAULT_STATE });
  mark();
}

// --------------------------------------------------------------------- a walk
interface Step { at: number; say: string; piece: string; set?: Partial<MusicState>; sting?: string }
const WALK: Step[] = [
  { at: 0, say: 'Willowbrook. He walks down the lane.', piece: 'town' },
  { at: 12, say: 'Out on the plains. Nobody about yet.', piece: 'field', set: { intensity: 0 } },
  { at: 30, say: 'On the move: slimes in the grass.', piece: 'field' },
  { at: 42, say: 'They have seen him.', piece: 'field', set: { intensity: 2 } },
  { at: 54, say: 'The last one is gone.', piece: 'field' },
  { at: 62, say: 'Into the woods.', piece: 'woods', set: { intensity: 0 } },
  { at: 80, say: 'The first dungeon. Nearly empty rooms.', piece: 'd01', set: { progress: 0 } },
  { at: 94, say: 'He finds the compass.', piece: 'd01', set: { progress: 2 }, sting: 'sting_item' },
  { at: 106, say: 'A new spell.', piece: 'd01', set: { progress: 3 }, sting: 'sting_spell' },
  { at: 124, say: 'He has the big key. The door of the guardian.', piece: 'd01', set: { progress: 4, hush: true } },
  { at: 134, say: 'The guardian wakes.', piece: 'boss', set: { intensity: 2 } },
  { at: 148, say: 'Second stage.', piece: 'boss', set: { intensity: 2, phase: 2 } },
  { at: 160, say: 'Last third.', piece: 'boss', set: { intensity: 2, phase: 3 } },
  { at: 171, say: 'The last blow.', piece: 'boss', set: { intensity: 2, phase: 3, over: true } },
  { at: 176, say: 'Won.', piece: 'd01', set: { intensity: 1 }, sting: 'sting_cleared' },
  { at: 186, say: 'Back in the woods, where the tune was left.', piece: 'woods', set: { intensity: 0 } },
  { at: 202, say: '', piece: '' },
];
function startWalk(): void {
  const e = sound();
  stop();
  remember(true);
  e.release();
  walk = { until: 0, steps: [...WALK], at: ctx!.currentTime + 0.25 };
  mark();
}
function stopWalk(): void {
  walk = null;
  $('walk').textContent = 'Play a short walk';
  $('caption').textContent = '';
}
function stepWalk(): void {
  if (!walk || !ctx) return;
  const t = ctx.currentTime - walk.at;
  const s = walk.steps[0];
  if (!s || t < s.at) return;
  walk.steps.shift();
  if (!s.piece) {
    stop();
    return;
  }
  current = s.piece;
  state = s.set ?? {};
  send();
  if (s.sting) engine!.sting(s.sting);
  $('caption').textContent = s.say;
  $('walk').textContent = 'Stop the walk';
  mark();
}

// -------------------------------------------------------------------- the list
type Choice = [label: string, set: Partial<MusicState>];
function choices(p: Piece): { title: string; options: Choice[] }[] {
  if (p.role === 'sting') return [];
  if (p.role === 'boss') return [{ title: 'The fight', options: [['First stage', { phase: 1, over: false }], ['Second stage', { phase: 2, over: false }], ['Last third', { phase: 3, over: false }], ['The last blow', { over: true }]] }];
  const layers = Object.values(p.parts).map((x) => x.layer ?? '').join(' ');
  const out: { title: string; options: Choice[] }[] = [];
  if (p.id === 'fishing') out.push({ title: 'The line', options: [['Waiting', { intensity: 1 }], ['A bite!', { intensity: 2 }]] });
  else if (p.role === 'town') out.push({ title: 'The hero', options: [['Stands still', { intensity: 0 }], ['Walks', { intensity: 1 }]] });
  else if (/danger/.test(layers)) out.push({ title: 'What is about', options: [['Calm', { intensity: 0 }], ['On the move', { intensity: 1 }], ['Danger', { intensity: 2 }]] });
  if (p.id === 'home') out.push({ title: 'Keepsakes on the shelf', options: [['None', { progress: 0 }], ['A few', { progress: 2 }], ['Many', { progress: 4 }]] });
  else if (/p[1-4]/.test(layers)) out.push({ title: 'Progress', options: [['First rooms', { progress: 0 }], ['Some rooms', { progress: 1 }], ['Map', { progress: 2 }], ['Spell', { progress: 3 }], ['Big key', { progress: 4 }]] });
  if (/hush/.test(layers)) out.push({ title: 'Before the big door', options: [['No', { hush: false }], ['Yes', { hush: true }]] });
  return out;
}
const matches = (set: Partial<MusicState>): boolean => {
  const s = { ...DEFAULT_STATE, ...state } as unknown as Record<string, unknown>;
  if (s.over === true && !('over' in set && set.over)) return !('phase' in set) && Object.entries(set).every(([k, v]) => s[k] === v);
  return Object.entries(set).every(([k, v]) => s[k] === v);
};

const rows = new Map<string, { row: HTMLElement; button: HTMLElement; more: HTMLElement }>();
const NOTES_KEY = 'aldermere-listening';
let notes: Record<string, { mark?: string; text?: string }> = {};
try {
  notes = JSON.parse(localStorage.getItem(NOTES_KEY) ?? '{}');
} catch { /* a page opened from a file may have no storage */ }
const keep = (): void => {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch { /* see above */ }
};

let count = 0;
for (const g of GROUPS) {
  const box = el('section');
  box.append(el('h2', '', g.title));
  if (g.note) box.append(el('p', 'note', g.note));
  for (const [id, name, place, mood] of g.pieces) {
    const p = findPiece(id);
    if (!p) throw new Error(`no piece "${id}"`);
    count++;
    const row = el('article', 'row');
    row.dataset.id = id;
    const head = el('button', 'head') as HTMLButtonElement;
    head.type = 'button';
    const icon = el('span', 'icon');
    icon.setAttribute('aria-hidden', 'true');
    const words = el('span', 'words');
    words.append(el('strong', '', name), el('span', 'place', place), el('span', 'mood', mood));
    const len = el('span', 'len', clock(planOf(p, '').total));
    head.append(icon, words, len);
    head.addEventListener('click', () => (current === id && !walk ? stop() : play(id)));
    const more = el('div', 'more');
    more.hidden = true;
    row.append(head, more);
    box.append(row);
    rows.set(id, { row, button: head, more });
  }
  $('list').append(box);
}
$('count').textContent = String(count);

/** Buttons under the piece that is playing. */
function fill(id: string): void {
  const { more } = rows.get(id)!;
  more.replaceChildren();
  const p = findPiece(id)!;
  for (const c of choices(p)) {
    const f = el('div', 'choice');
    f.append(el('span', 'label', c.title));
    const set = el('div', 'options');
    for (const [label, change] of c.options) {
      const b = el('button', 'opt', label) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-pressed', String(matches(change)));
      b.addEventListener('click', () => {
        if (walk) stopWalk();
        state = { ...state, ...change };
        send();
        fill(id);
      });
      set.append(b);
    }
    f.append(set);
    more.append(f);
  }
  if (p.role !== 'sting') {
    const f = el('div', 'choice');
    f.append(el('span', 'label', 'And also'));
    const set = el('div', 'options');
    const toggle = (label: string, on: () => boolean, flip: () => void): void => {
      const b = el('button', 'opt', label) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on()));
      b.addEventListener('click', () => {
        flip();
        send();
        fill(id);
      });
      set.append(b);
    };
    toggle('Little health', () => state.low === true, () => { state = { ...state, low: !state.low }; });
    toggle('Through a wall', () => (state.muffle ?? 0) > 0, () => { state = { ...state, muffle: state.muffle ? 0 : 0.45 }; });
    toggle('Somebody speaks', () => (state.duck ?? 0) > 0, () => { state = { ...state, duck: state.duck ? 0 : 1 }; });
    if (BED_OF[id]) toggle('Wind and birds', () => air, () => { air = !air; });
    f.append(set);
    more.append(f);
  }
  const verdict = el('div', 'choice');
  verdict.append(el('span', 'label', 'Your ears'));
  const set = el('div', 'options');
  for (const v of ['Lovely', 'Fine', 'Change it']) {
    const b = el('button', 'opt', v) as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('aria-pressed', String(notes[id]?.mark === v));
    b.addEventListener('click', () => {
      notes[id] = { ...notes[id], mark: notes[id]?.mark === v ? undefined : v };
      keep();
      fill(id);
      badge(id);
    });
    set.append(b);
  }
  verdict.append(set);
  const text = document.createElement('input');
  text.type = 'text';
  text.placeholder = 'A note, if you like';
  text.setAttribute('aria-label', `Note about ${GROUPS.flatMap((g) => g.pieces).find((x) => x[0] === id)![1]}`);
  text.value = notes[id]?.text ?? '';
  text.addEventListener('input', () => {
    notes[id] = { ...notes[id], text: text.value };
    keep();
    badge(id);
  });
  verdict.append(text);
  more.append(verdict);
}
function badge(id: string): void {
  const n = notes[id];
  rows.get(id)!.row.dataset.mark = n?.mark ?? (n?.text ? 'note' : '');
}
for (const id of Object.keys(notes)) if (rows.has(id)) badge(id);

let open = '';
function mark(): void {
  for (const [id, r] of rows) {
    const on = id === current;
    r.row.classList.toggle('on', on);
    r.button.setAttribute('aria-pressed', String(on));
  }
  // (A piece keeps its buttons open after Stop, so that a note can still be written.)
  if (current && current !== open) {
    if (open) rows.get(open)!.more.hidden = true;
    open = current;
  }
  if (open) {
    fill(open);
    rows.get(open)!.more.hidden = false;
  }
  const name = GROUPS.flatMap((g) => g.pieces).find((x) => x[0] === (current || open))?.[1] ?? 'Nothing yet';
  $('name').textContent = name;
  $('toggle').classList.toggle('playing', current !== '');
  $('toggle').setAttribute('aria-label', current ? 'Stop' : 'Play');
}

// ------------------------------------------------------------------ the bar below
const seek = $<HTMLInputElement>('seek');
let dragging = false;
function shown(): { p: Piece; plan: Plan; t: number; resting: boolean } | null {
  if (!engine || !ctx || !current) return null;
  const now = ctx.currentTime;
  const x = engine.playing;
  const p = findPiece(current)!;
  if (p.role === 'sting') return { p, plan: planOf(p, ''), t: Math.max(0, now - (stingEnd - planOf(p, '').total)), resting: false };
  if (!x || x.id !== current) return null;
  const pl = planOf(p, x.form);
  const s = pl.spans[x.index - 1];
  return { p, plan: pl, t: s ? Math.max(0, s.start + Math.min(s.long, now - x.since)) : 0, resting: x.resting };
}
seek.addEventListener('input', () => {
  dragging = true;
  const s = shown();
  if (s) $('time').textContent = `${clock((Number(seek.value) / 1000) * s.plan.total)} / ${clock(s.plan.total)}`;
});
seek.addEventListener('change', () => {
  dragging = false;
  const s = shown();
  if (s && s.p.role !== 'sting') engine!.seek(Math.min(s.plan.total - 0.5, (Number(seek.value) / 1000) * s.plan.total));
});
$('toggle').addEventListener('click', () => (current ? stop() : play(open || 'title')));
$('walk').addEventListener('click', () => (walk ? stop() : startWalk()));
const vol = $<HTMLInputElement>('vol');
vol.addEventListener('input', () => {
  volume = Number(vol.value) / 100;
  if (level && ctx) level.gain.setTargetAtTime(gainOf(volume), ctx.currentTime, 0.03);
});
$('copy').addEventListener('click', () => {
  const lines = GROUPS.flatMap((g) => g.pieces).filter(([id]) => notes[id]?.mark || notes[id]?.text).map(([id, name]) => `${name} (${id}): ${[notes[id]!.mark, notes[id]!.text].filter(Boolean).join('. ')}`);
  const text = lines.length > 0 ? lines.join('\n') : 'No notes yet.';
  const box = $<HTMLTextAreaElement>('notes');
  box.hidden = false;
  box.value = text;
  box.select();
  void navigator.clipboard?.writeText(text).then(() => { $('copy').textContent = 'Copied'; window.setTimeout(() => { $('copy').textContent = 'Copy my notes'; }, 1500); }).catch(() => {});
});

let lastText = '';
function frame(): void {
  stepWalk();
  const s = shown();
  if (s && findPiece(current)!.role === 'sting' && ctx!.currentTime > stingEnd + 0.6) {
    current = '';
    mark();
  }
  const t = s ? Math.min(s.t, s.plan.total) : 0;
  if (!dragging) seek.value = String(s ? Math.round((t / s.plan.total) * 1000) : 0);
  seek.disabled = !s || s.p.role === 'sting';
  const text = s ? (s.resting ? 'resting' : `${clock(t)} / ${clock(s.plan.total)}`) : current ? 'silence' : '';
  if (!dragging && text !== lastText) $('time').textContent = lastText = text;
  requestAnimationFrame(frame);
}
mark();
frame();

Object.assign(window, { __listen: { get playing() { return engine?.playing ?? null; }, get ctx() { return ctx; }, get state() { return state; } } });
