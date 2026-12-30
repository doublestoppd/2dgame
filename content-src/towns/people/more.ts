// What the files of the towns share besides kit.ts: a shopkeeper's own greeting, and words that come before
// everything else a person says (a question answered once, a thing somebody recognizes in his bag).

import { townScripts, type Step } from '../kit';

const script = (town: string, id: string): Step[] => {
  const s = townScripts[town]?.[id];
  if (!s) throw new Error(`${town}: there is no script "${id}" yet`);
  return s;
};

/**
 * What a shopkeeper says over the counter, in place of the plain question of kit.ts. The first condition that holds
 * wins, null = else. Two short lines at most: the answers stand under it.
 */
export function greet(town: string, id: string, lines: readonly (readonly [cond: string | null, text: string])[]): void {
  const s = script(town, id);
  const at = s.findIndex((x) => x[0] === 'choice');
  if (at < 0) throw new Error(`${id} has no counter`);
  const ask = (text: string): Step => ['choice', text, ...s[at]!.slice(2)];
  const last = lines.find((l) => l[0] === null);
  if (!last) throw new Error(`${id}: a greeting for every day is missing`);
  const some = lines.filter((l) => l[0] !== null);
  s.splice(at, 1, ...some.map(([c], i): Step => ['if', c!, `greet${i}`]), ask(last[1]), ...some.flatMap(([, text], i): Step[] => [['label', `greet${i}`], ask(text)]));
}

let n = 0;
/**
 * Said before anything else this person has to say, while `when` holds. With `once` (a flag of its own) it is said a
 * single time. Whatever is added last comes first.
 */
export function before(town: string, id: string, when: string, steps: readonly Step[], once = ''): void {
  const s = script(town, id);
  const label = `before${++n}`;
  s.unshift(['if', once === '' ? when : when.split('|').map((w) => `${w},!${once}`).join('|'), label]);
  s.push(['label', label], ...(once === '' ? [] : [['set', once] as Step]), ...steps, ['end']);
}

/** A shopkeeper's word about something, once, under "Talk": the shop itself opens at the first word. */
export function under(town: string, id: string, when: string, steps: readonly Step[], once: string): void {
  const s = script(town, id);
  const at = s.findIndex((x) => x[0] === 'label' && x[1] === 'talk');
  if (at < 0) throw new Error(`${id} has no counter`);
  const label = `under${++n}`;
  s.splice(at + 1, 0, ['if', when.split('|').map((w) => `${w},!${once}`).join('|'), label]);
  s.push(['label', label], ['set', once], ...steps, ['end']);
}

/**
 * The word about the one good ring in the window. It shows itself there, so nobody starts with it: it comes the second
 * time somebody talks, once, and only while it is for sale (`bought` = bought.<shop>.<index in the list>).
 */
export function ring(town: string, id: string, bought: string, steps: readonly Step[], when = ''): void {
  const key = id.replace(/^town_/, '');
  under(town, id, `talked.${key},!${bought}${when ? `,${when}` : ''}`, steps, `met.${key}.ring`);
  const s = script(town, id);
  const talk = s.findIndex((x) => x[0] === 'label' && x[1] === 'talk');
  s.splice(talk + 2, 0, ['set', `talked.${key}`]);
}

/** "One stone later": a flag for the number of stones there were, and the two conditions that go with it. */
const STONES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
export const markStones = (name: string): Step[] => STONES.flatMap((k): Step[] => [['if', `!relics=${k}`, `not${k}`], ['set', `${name}.${k}`], ['label', `not${k}`]]);
export const stoneLater = (name: string): string => STONES.map((k) => (k === 8 ? `${name}.8,ending_seen` : `${name}.${k},relics>=${k + 1}`)).join('|');
export const sameStone = (name: string): string => STONES.map((k) => (k === 8 ? `${name}.8,!ending_seen` : `${name}.${k},!relics>=${k + 1}`)).join('|');
