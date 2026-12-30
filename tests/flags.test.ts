// Nothing in the story hangs in the air: what is asked for is set somewhere, what is set is asked for or has a reason,
// and every scene, picture, item and stage that is named is there. Read from the maps, the scripts, the other tables and
// the source itself, so that a slip in a condition ("seen.quarel") is found here and not by a player.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTITY_TYPES } from '../src/core/entityTypes';
import { SCENES } from '../src/game/cinema/scenes';
import { DUNGEONS, ITEMS, LOOKS, QUESTS, RINGS, SCRIPTS, SHOPS } from '../src/game/data';
import { SFX } from '../src/platform/audio/songs';
import { shippedMaps } from './helpers';
import { AWAY_LEFT, UNPLACED, UNWRITTEN } from './unwritten';

const ROOT = resolve(import.meta.dirname, '..');
const MAPS = [...shippedMaps().values()];
const files = (dir: string, ext: RegExp): string[] => readdirSync(resolve(ROOT, dir), { recursive: true }).map(String).filter((f) => ext.test(f)).map((f) => `${dir}/${f}`);
const text = (f: string): string => readFileSync(resolve(ROOT, f), 'utf8');
/** The code that runs the game. (Not the notes of its music, which have commas and bars in them as well.) */
const CODE = ['src/game', 'src/platform', 'src/core'].flatMap((d) => files(d, /\.ts$/)).filter((f) => !/platform\/audio\/(songs|pieces)/.test(f)).map((f) => [f, text(f)] as const);

type Uses = Map<string, string[]>;
const note = (m: Uses, k: string, where: string): void => { if (k !== '') m.set(k, [...(m.get(k) ?? []), where]); };
const read: Uses = new Map();
const set: Uses = new Map();
/** The flags in a condition. */
function cond(c: unknown, where: string): void {
  if (typeof c !== 'string') return;
  for (const raw of c.split(/[|,]/)) {
    const a = raw.trim().replace(/^!/, '').replace(/^flag:/, '');
    if (a === '' || a.includes(':') || /^\w+(>=|<=|=|<|>)\d+$/.test(a)) continue;
    note(read, a, where);
  }
}
const CONDS = new Set(ENTITY_TYPES.flatMap((t) => t.fields.filter((f) => f.kind === 'cond').map((f) => f.key)));
const FLAGS = new Set(['flag', 'once', 'set', 'heard']);
/** Scripts that are named somewhere, and where. */
const named: Uses = new Map();

const entities = [...MAPS.flatMap((m) => m.entities.map((e) => [m.id, e] as const)), ...UNPLACED.map((o) => [o.map, o.e] as const)];
for (const [map, e] of entities) for (const [k, v] of Object.entries(e.props)) {
  const where = `${map}: ${e.id}.${k}`;
  if (CONDS.has(k)) cond(v, where);
  else if (FLAGS.has(k) && typeof v === 'string') note(set, String(v), where);
  else if (k === 'script' && v !== '') note(named, String(v), where);
}
for (const [id, steps] of Object.entries(SCRIPTS)) for (const s of steps) {
  const where = `script ${id}`;
  if (s[0] === 'if') cond(s[1], where);
  if (s[0] === 'set') note(set, String(s[1]), where);
  // (A gift is given once, and so is a bought thing.)
  if ((s[0] === 'give' || s[0] === 'take') && typeof s[2] === 'string') note(set, s[2], where);
  if (s[0] === 'decide') note(set, `ending.${String(s[1])}`, where);
  if (s[0] === 'run') note(named, String(s[1]), where);
  if (s[0] === 'choice') for (const o of (s[2] ?? []) as unknown as unknown[][]) cond(o[2], where);
}
for (const def of Object.values(SCENES)) for (const s of def.end ?? []) {
  if (s[0] === 'set') note(set, String(s[1]), `scene ${def.id}`);
  if (s[0] === 'if') cond(s[1], `scene ${def.id}`);
}
/** Conditions in the other tables (hints, remarks, prices). */
const walk = (o: unknown, where: string): void => {
  if (Array.isArray(o)) for (const v of o) walk(v, where);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'cond' || k === 'when') cond(v, where); else walk(v, where); }
};
for (const f of files('src/content', /\.json$/)) if (!f.includes('/scripts/')) walk(JSON.parse(text(f)), f);
for (const [f, src] of CODE) {
  for (const m of src.matchAll(/(?:flags\.has|\.flag)\(\s*'([^'$]+)'/g)) note(read, m[1]!, f);
  for (const m of src.matchAll(/(?:\bcond|\bwhen|answerIf): '([^'$]+)'|\.cond\('([^']+)'\)/g)) cond(m[1] ?? m[2], f);
  for (const m of src.matchAll(/(?:setFlag|flags\.add)\(\s*'([^'$]+)'(?!, false)/g)) note(set, m[1]!, f);
  for (const m of src.matchAll(/setFlag\([^;\n]*\? '([\w.]+)' : '([\w.]+)'\)/g)) for (const x of [m[1]!, m[2]!]) note(set, x, f);
}

/** Flags whose name the engine puts together, and the line that does it. */
const MADE: readonly [RegExp, string, RegExp][] = [
  [/^restored\.d0[1-8]$/, 'src/game/bossend.ts', /setFlag\(`restored\.\$\{d\}`\)/],
  [/^seen\.after_d0[1-8]$/, 'src/game/beats.ts', /setFlag\(`seen\.after_\$\{d\}`\)/],
  [/^seen\.story_tier_[1-4]$/, 'src/game/beats.ts', /setFlag\(pairFlag\(tier\)\)/],
  [/^seen\.(quarrel|flame_out|story_seven)$/, 'src/game/beats.ts', /setFlag\(`seen\.\$\{id\}`\)/],
  [/^seen\.last_bell$/, 'src/game/bossend.ts', /setFlag\(`seen\.\$\{b\.script\}`\)/],
  [/^t\.from_d0[1-8]$/, 'src/game/beats.ts', /setFlag\(`t\.from_\$\{was\}`\)/],
  [/^gone\.\w+\.\w+$/, 'src/game/behaviors.ts', /key\(a, g, 'gone'\)/],
  [/^keep\.keep_\d\d$/, 'src/game/behaviors.ts', /grant\(`keepsake:\$\{a\.id\}`, `keep\.\$\{a\.id\}`\)/],
  [/^ws\.\w+$/, 'src/game/behaviors.ts', /setFlag\(`ws\.\$\{a\.id\}`\)/],
  [/^fish\.\w+$/, 'src/game/fishing.ts', /`fish\.\$\{/],
  [/^bought\.\w+\.\d+$/, 'src/game/ui.ts', /`bought\.\$\{/],
  [/^op\.foe[12]$/, 'src/game/opening.ts', /setFlag\(`op\.foe\$\{/],
];
/** Set, and never asked for: each with its reason. */
const UNREAD: readonly [RegExp, string][] = [
  [/^(d0\d|veil)\.\w+$/, 'what has been won in a dungeon stays won: the entity itself (boss, enemy, coil, lamp) looks at its own flag'],
  [/^t\.d05_core\d$/, 'as before, until he leaves: a coil looks at its own flag'],
  [/^gone\.overworld\.nook_\d+$/, 'a coil that opens a nook: it looks at its own flag'],
  [/^q\.\w+\.(item|reward2?)$|^got\./, 'a gift is given once: grant() looks at the flag before it gives'],
  [/^pending\./, 'read by its first half: pendingScenes() in src/game/beats.ts'],
  [/^seen\.look_across_i3$/, 'a view that is shown once: the trigger looks at its own flag'],
  [/^seen\.(last_door|ball)$/, 'a scene that plays once: the trigger looks at its own flag'],
];

describe('flags', () => {
  it('every flag that is asked for is set somewhere', () => {
    // (Never set, on purpose: "there with the condition and without it", content-src/maps/d04.ts.)
    const never = new Set(['t.d04_never']);
    const lost = [...read].filter(([f]) => !set.has(f) && !never.has(f) && !MADE.some(([re]) => re.test(f))).map(([f, w]) => `${f} (${w[0]})`);
    expect(lost).toEqual([]);
  });
  it('the engine really makes the flags it is said to make', () => {
    for (const [, file, line] of MADE) expect(text(file), file).toMatch(line);
  });
  it('every flag that is set is asked for, or has a reason not to be', () => {
    /** Named in one of the places of the story that are still to be written: whoever writes them asks for it. */
    const owed = (f: string): boolean => f.startsWith('seen.') && f.slice(5) in UNWRITTEN;
    const idle = [...set].filter(([f]) => !read.has(f) && !owed(f) && !UNREAD.some(([re]) => re.test(f)) && !MADE.some(([re]) => re.test(f))).map(([f, w]) => `${f} (${w[0]})`);
    expect(idle).toEqual([]);
  });
  it('a dungeon or a boss in a condition is one that exists', () => {
    const ids = new Set(DUNGEONS.map((d) => d.id));
    for (const [map, e] of entities) for (const k of CONDS) for (const m of String(e.props[k] ?? '').matchAll(/(?:dungeon|boss):(\w+)/g)) expect(ids.has(m[1]!), `${map}: ${e.id} ${m[0]}`).toBe(true);
    for (const [id, steps] of Object.entries(SCRIPTS)) for (const s of steps) if (s[0] === 'if') for (const m of String(s[1]).matchAll(/(?:dungeon|boss):(\w+)/g)) expect(ids.has(m[1]!), `${id}: ${m[0]}`).toBe(true);
  });
});

describe('scripts', () => {
  it('every one that is named is there', () => {
    expect([...named].filter(([id]) => !SCRIPTS[id]).map(([id, w]) => `${id} (${w[0]})`)).toEqual([]);
  });
  it('every one that is there is named: nothing is written that nobody will ever hear', () => {
    /** Names the engine puts together. */
    const made = [/^relic_d0\d$/, /^boss_down_d0\d$/, /^after_d0[1-8]$/, /^story_tier_\d$/, /^nudge_\d$/, /^before_relic_d0\d$/];
    const inCode = new Set(CODE.flatMap(([, src]) => [...src.matchAll(/'([a-z][a-z0-9_]+)'/g)].map((m) => m[1]!)));
    const pending = new Set([...set.keys()].filter((f) => f.startsWith('pending.')).map((f) => f.slice(8)));
    const lost = Object.keys(SCRIPTS).filter((id) => !named.has(id) && !inCode.has(id) && !pending.has(id) && !made.some((re) => re.test(id)) && !(id in UNWRITTEN));
    expect(lost).toEqual([]);
  });
  it('what is still to be written is exactly what says so', () => {
    const stubs = Object.entries(SCRIPTS).filter(([, steps]) => steps.some((s) => s[0] === 'label' && s[1] === 'stub')).map(([id]) => id);
    expect(stubs.sort()).toEqual(Object.keys(UNWRITTEN).sort());
  });
});

describe('what the scripts ask for', () => {
  const steps = Object.entries(SCRIPTS).flatMap(([id, list]) => list.map((s) => [id, s] as const));
  const only = (op: string) => steps.filter(([, s]) => s[0] === op);
  it('scenes, shops, sounds and looks', () => {
    for (const [id, s] of only('scene')) if (s[1] !== undefined) expect(s[1] === 'bowl' || SCENES[String(s[1])] !== undefined, `${id}: scene ${String(s[1])}`).toBe(true);
    for (const [id, s] of only('shop')) expect(SHOPS[String(s[1])], `${id}: shop ${String(s[1])}`).toBeDefined();
    for (const [id, s] of only('sfx')) expect(SFX[String(s[1])], `${id}: sound ${String(s[1])}`).toBeDefined();
    for (const [id, s] of only('spawn')) expect(LOOKS[String(s[2])], `${id}: look ${String(s[2])}`).toBeDefined();
    for (const [map, e] of entities) if (e.type === 'npc') expect(LOOKS[String(e.props.look ?? 'villager')], `${map}: ${e.id}`).toBeDefined();
  });
  it('things to give and to take', () => {
    const known = (spec: string): boolean => {
      const [kind, id] = spec.split(':');
      if (kind === 'item') return ITEMS[id!] !== undefined;
      if (kind === 'ring') return RINGS[id!] !== undefined;
      return true;
    };
    for (const op of ['give', 'take']) for (const [id, s] of only(op)) expect(known(String(s[1])), `${id}: ${op} ${String(s[1])}`).toBe(true);
    for (const [map, e] of entities) if (typeof e.props.item === 'string') expect(known(e.props.item), `${map}: ${e.id} ${e.props.item}`).toBe(true);
  });
  it('quests and their stages, set and asked for', () => {
    const stage = (id: string, st: string | undefined, where: string): void => {
      expect(QUESTS[id], `${where}: quest ${id}`).toBeDefined();
      if (st !== undefined) expect(Object.keys(QUESTS[id]!.stages), `${where}: ${id}=${st}`).toContain(st);
    };
    const inCond = (c: unknown, where: string): void => { for (const m of String(c ?? '').matchAll(/quest:(\w+)(?:=(\w+))?/g)) stage(m[1]!, m[2], where); };
    for (const [id, s] of only('quest')) stage(String(s[1]), String(s[2]), id);
    for (const [id, s] of only('if')) inCond(s[1], id);
    for (const [map, e] of entities) for (const k of CONDS) inCond(e.props[k], `${map}: ${e.id}`);
  });
  it('the dog turns his head away exactly five times: when Oswin dodges, and never else', () => {
    const at = [
      ...steps.filter(([, s]) => s[0] === 'pose' && s[1] === 'dog' && s[2] === 'away').map(([id]) => id),
      ...Object.values(SCENES).flatMap((def) => [...JSON.stringify(def).matchAll(/\["pose","dog","away"/g)].map(() => `scene ${def.id}`)),
    ].sort();
    // (Until the scenes are written: where he does it today. Then the list is empty, and it is five.)
    if (AWAY_LEFT.length > 0) expect(at).toEqual([...AWAY_LEFT].sort());
    else expect(at.length, at.join(', ')).toBe(5);
  });
});
