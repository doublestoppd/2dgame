// What the four towns in the east are written with, on top of the kit: somebody with several things to say, one after the
// other, a shopkeeper with a greeting of his own, and somebody out of doors who takes part in a quest.
//
// The order in which a person speaks:
//   1. `hooks`: something to hand over, a scene. At once, in a shop as well.
//   2. In a shop the greeting, with Buy and Talk; all that follows comes under Talk.
//   3. `offers`: a quest, or a word about one that is running.
//   4. `once`: what is said one time only, when it is time for it.
//   5. `lines`: what is said from then on, for as long as things stand as they do.

import { npc, townScripts, type Hook, type Line, type Step } from '../kit';

export interface Once { id: string; when?: string; says: (string | Step)[] }
export interface Shop {
  id: string;
  /** What the keeper says over the counter: after the ending, after the ruin by the town is done, before. */
  ask: readonly [last: string, after: string, before: string];
  ruin: string;
  /** The one good ring in the window: where it stands in the shop's list, and the word about it (the second time he talks). */
  ring: readonly [index: number, ...says: (string | Step)[]];
}
export interface Person {
  name: string;
  hooks?: Hook[];
  offers?: Hook[];
  once?: Once[];
  shop?: Shop;
  lines: Line[];
}

const spoken = (name: string, t: string | Step): Step => (typeof t !== 'string' ? t : t.startsWith('@hero ') ? ['say', '{hero}', t.slice(6)] : ['say', name, t]);

function build(key: string, p: Person): Step[] {
  const head: Step[] = [];
  const bodies: Step[] = [];
  const branch = (when: string, label: string, steps: Step[]): void => {
    head.push(['if', when, label]);
    bodies.push(['label', label], ...steps, ['end']);
  };
  (p.hooks ?? []).forEach((h, i) => branch(h.when, `h${i}`, [['run', h.run]]));
  const talked = `talked.${key}`;
  if (p.shop) {
    const { id, ask: [last, after, before], ruin } = p.shop;
    const ask = (words: string): Step[] => [['choice', words, [['Buy', 'buy'], ['Talk', 'talk']], p.name, 'end']];
    head.push(['if', 'ending_seen', 'ask_last'], ['if', `restored.${ruin}`, 'ask_after'], ...ask(before), ['label', 'ask_after'], ...ask(after), ['label', 'ask_last'], ...ask(last));
    head.push(['label', 'buy'], ['shop', id], ['end'], ['label', 'talk']);
  }
  (p.offers ?? []).forEach((h, i) => branch(h.when, `t${i}`, [['run', h.run]]));
  for (const o of p.once ?? []) {
    const flag = `met.${key}.${o.id}`;
    branch(`${o.when ? `${o.when},` : ''}!${flag}`, `o_${o.id}`, [['set', flag], ...o.says.map((t) => spoken(p.name, t))]);
  }
  if (p.shop) {
    const [index, ...says] = p.shop.ring;
    branch(`${talked},!bought.${p.shop.id}.${index},!met.${key}.ring`, 'o_ring', [['set', `met.${key}.ring`], ...says.map((t) => spoken(p.name, t))]);
    head.push(['set', talked]);
  }
  let open = true;
  p.lines.forEach(([cond, ...text], i) => {
    const says = text.map((t) => spoken(p.name, t));
    if (cond === null) {
      head.push(...says);
      open = false;
    } else branch(cond, `c${i}`, says);
  });
  if (open) throw new Error(`${p.name} has nothing to say when none of his conditions holds`);
  return [...head, ['end'], ...bodies];
}

/** Somebody who lives in a house. (kit.ts puts him on the list of who lives where, and gives him his look.) */
export function person(town: string, map: string, key: string, p: Person & { look: Record<string, string> }): void {
  npc(town, map, key, { name: p.name, look: p.look, lines: [[null, '']] });
  townScripts[town]![`town_${map}_${key}`] = build(`${map}_${key}`, p);
}

/** Somebody out of doors. Where, when and how he looks is in content-src/world and content-src/overworld/towns.ts. */
export function outdoors(town: string, key: string, p: Person): void {
  (townScripts[town] ??= {})[`town_${town}_${key}`] = build(`${town}_${key}`, p);
}

/** "One stone later": a flag per number of stones when it happened, and the condition that asks for one more. */
export const markStones = (name: string): Step[] => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k): Step[] => [['if', `!relics=${k}`, `not${k}`], ['set', `${name}.${k}`], ['label', `not${k}`]]);
export const stoneLater = (name: string, more = ''): string => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `${name}.${k},relics>=${k + 1}${more ? `,${more}` : ''}`).join('|');
