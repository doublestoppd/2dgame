// Kit of the townsfolk generator: what the files in people/ are written with, and what they fill.
// (gen.ts imports one file per town and then writes the output.)


export type Step = (string | number | [string, string][])[];
/** A text is said by the villager, or by the hero when it starts with "@hero ". */
export type Line = [cond: string | null, ...text: string[]];
export interface Hook { when: string; run: string }
export interface Meet {
  when: string;
  /** Lines, and script steps in between where a line depends on something. */
  says: (string | Step)[];
  /** A person with several exchanges gives the later ones a name of their own (flag met.<map>_<key>.<id>). */
  id?: string;
  /** Before anything else this person does, quests included. */
  first?: boolean;
}
export interface NpcSpec {
  name: string;
  look: Record<string, string>;
  /** Checked first, in order. */
  hooks?: Hook[];
  /** Shopkeepers only: hooks reachable through "Talk" (reminders). */
  talkHooks?: Hook[];
  shop?: string;
  /** Short exchanges heard once each, the first time the hero talks to this person while `when` holds. */
  meet?: Meet | Meet[];
  /** State dependent chatter; first true condition wins, null = default. */
  lines: Line[];
  morning?: Morning;
}
/**
 * The first morning, before the hero has the wand. He may talk to somebody three times over and hear
 * something new each time: [first, second, third]. The third is what they say from then on. `met` is
 * heard once, the first time he comes by after he has met the old man. (Flags "op.*": gone after the opening.)
 */
export interface Morning { says: readonly [string, string | (string | Step)[], string | (string | Step)[]]; met?: string }

export const townScripts: Record<string, Record<string, Step[]>> = {};
export const questScripts: Record<string, Record<string, Step[]>> = {};
export const quests: Record<string, { name: string; giver: string; stages: Record<string, string> }> = {};
export const looks: Record<string, Record<string, string>> = {};
export const roster: Record<string, Record<string, { name: string; look: string; script: string }>> = {};

const SKIN = { human: ['#e8b88a', '#c99670', '#f0c8a0', '#a8754f'], sylvan: ['#8fbf6a', '#7aa85a', '#a3c97a'], cairn: ['#99958b', '#8a867c', '#a8a39a'] } as const;
let skinN = 0;
/** Every town starts at its own place in the list of skins, so that a new person in one town does not repaint the others. */
export function skinsFrom(n: number): void {
  skinN = n;
}
export function look(species: 'human' | 'sylvan' | 'cairn', coat: string, hair: string, hat = '', hatColor = ''): Record<string, string> {
  const skins = SKIN[species];
  const out: Record<string, string> = { species, skin: skins[skinN++ % skins.length]!, hair, coat, legs: species === 'cairn' ? '#41434a' : species === 'sylvan' ? '#5a4a2a' : '#3d3a4a' };
  if (hat) {
    out.hat = hat;
    out.hatColor = hatColor;
  }
  return out;
}

const spoken = (name: string, text: string): Step => (text.startsWith('@hero ') ? ['say', '{hero}', text.slice(6)] : ['say', name, text]);

function chatter(name: string, lines: Line[], key = '', morning?: Morning): Step[] {
  const out: Step[] = [];
  const bodies: Step[] = [];
  if (morning) {
    const part = (label: string, flag: string, what: string | (string | Step)[]): void =>
      void bodies.push(['label', label], ...(flag === '' ? [] : [['set', flag]]), ...(Array.isArray(what) ? what : [what]).map((t) => (typeof t === 'string' ? spoken(name, t) : t)), ['end']);
    const f = (n: string): string => `op.${key}${n}`;
    if (morning.met) {
      out.push(['if', `op.on,op.met,!${f('_met')}`, 'm_met']);
      part('m_met', f('_met'), morning.met);
    }
    out.push(['if', `op.on,${f('2')}`, 'm_3'], ['if', `op.on,${f('1')}`, 'm_2'], ['if', 'op.on,!is:wand', 'm_1']);
    part('m_1', f('1'), morning.says[0]);
    part('m_2', f('2'), morning.says[1]);
    part('m_3', '', morning.says[2]);
  }
  lines.forEach(([cond, ...text], i) => {
    const says = text.map((t) => spoken(name, t));
    if (cond === null) out.push(...says, ['end']);
    else {
      out.push(['if', cond, `c${i}`]);
      bodies.push(['label', `c${i}`], ...says, ['end']);
    }
  });
  if (!lines.some((l) => l[0] === null)) out.push(['end']);
  return [...out, ...bodies];
}

function hookSteps(hooks: Hook[], prefix: string): { checks: Step[]; bodies: Step[] } {
  const checks: Step[] = [];
  const bodies: Step[] = [];
  hooks.forEach((h, i) => {
    checks.push(['if', h.when, `${prefix}${i}`]);
    bodies.push(['label', `${prefix}${i}`], ['run', h.run], ['end']);
  });
  return { checks, bodies };
}

export function npc(town: string, map: string, key: string, spec: NpcSpec): void {
  const id = `town_${map}_${key}`;
  const lookId = `${map}_${key}`;
  looks[lookId] = spec.look;
  (roster[map] ??= {})[key] = { name: spec.name, look: lookId, script: id };
  const auto = hookSteps(spec.hooks ?? [], 'h');
  const talk = hookSteps(spec.talkHooks ?? [], 't');
  const meets = (Array.isArray(spec.meet) ? spec.meet : spec.meet ? [spec.meet] : []).map((m, i) => ({ ...m, flag: `met.${map}_${key}${m.id ? `.${m.id}` : ''}`, label: `meet${i || ''}` }));
  const checks = (first: boolean): Step[] => meets.filter((m) => (m.first === true) === first).map((m): Step => ['if', `${m.when},!${m.flag}`, m.label]);
  const steps: Step[] = [...checks(true), ...auto.checks, ...checks(false)];
  if (spec.shop) {
    steps.push(['choice', 'What will it be?', [['Buy', 'buy'], ['Talk', 'talk']], spec.name, 'end'], ['label', 'buy'], ['shop', spec.shop], ['end'], ['label', 'talk']);
  }
  steps.push(...talk.checks, ...chatter(spec.name, spec.lines, key, spec.morning), ...auto.bodies, ...talk.bodies);
  for (const m of meets) steps.push(['label', m.label], ['set', m.flag], ...m.says.map((t) => (typeof t === 'string' ? spoken(spec.name, t) : t)),
    // (Whoever brings something hands it over in the same breath, and does not have to ask twice.)
    ...(m.first ? auto.checks.filter((c) => String(c[1]).includes('item:')) : []), ['end']);
  (townScripts[town] ??= {})[id] = steps;
}

/**
 * An outdoor villager whose words change with the state of the town. The place,
 * the look and one line for every state are in content-src/overworld/towns.ts,
 * which names this script; run gen.ts before build:maps.
 */
export function outside(town: string, key: string, name: string, lines: Line[], morning?: Morning): void {
  (townScripts[town] ??= {})[`town_${town}_${key}`] = chatter(name, lines, key, morning);
}

/**
 * A scene of the main story that belongs to people of this town ("slate_tag"): a script under its own name, started by a
 * trigger, by a person's hook or by another script. It is written to town_<town>.json with the rest.
 */
export function scene(town: string, id: string, steps: Step[]): void {
  (townScripts[town] ??= {})[id] = steps;
}

/** A gift handed over right after a villager speaks is announced as "<name> gave you ...". */
function withGivers(steps: Step[]): Step[] {
  let who = '';
  return steps.map((s) => {
    if (s[0] === 'say') who = String(s[1]);
    else if (s[0] === 'give' && who !== '' && s.length === 3) return [...s, who];
    else if (s[0] !== 'give' && s[0] !== 'take' && s[0] !== 'quest' && s[0] !== 'set') who = '';
    return s;
  });
}

export function quest(town: string, id: string, name: string, giver: string, stages: Record<string, string>, scripts: Record<string, Step[]>): void {
  quests[id] = { name, giver, stages };
  for (const [k, v] of Object.entries(scripts)) (questScripts[town] ??= {})[`quest_${id.slice(2)}_${k}`] = withGivers(v);
}
export const say = (who: string, text: string): Step => ['say', who, text];

/** `when`, but not on the last evening: whoever sits at the lake then has other things to talk about, and what one brings can wait. */
export const notThatEvening = (when: string): string => when.split('|').flatMap((c) => [`${c},!seen.evening`, `${c},veil.stabilised`]).join('|');

// Standard hook sets.
export const giver = (q: string, extra = ''): Hook[] => [{ when: `!quest:${q}${extra ? `,${extra}` : ''}`, run: `quest_${q.slice(2)}_offer` }];
export const R = (q: string, part: string): string => `quest_${q.slice(2)}_${part}`;
