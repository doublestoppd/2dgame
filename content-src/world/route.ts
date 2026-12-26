// Which screens can be reached with which tools, by the atlas alone: a walk
// over the openings and the gates between the parts of a screen.

import { ATLAS, type AtlasScreen, type Side } from './compose';

/** Tool names of the atlas, as the reachability code calls them. */
export const TOOL: Record<string, string> = { 'wand strike': 'strike', 'cork vest': 'vest', Flame: 'flame', Frost: 'frost', Telekinesis: 'telekinesis', Gale: 'gale', Lightning: 'lightning', Revelation: 'revelation', Blink: 'blink', Rift: 'rift' };

const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };

/** Parts of screens reached from the hero's door; a screen in one piece is its own part. */
export function partsReached(tools: ReadonlySet<string>, from = 'H10'): Set<string> {
  const can = (tool: string | null): boolean => tool === null || tools.has(TOOL[tool] ?? tool);
  const seen = new Set<string>([from]);
  const todo = [from];
  const go = (part: string): void => {
    if (seen.has(part)) return;
    seen.add(part);
    todo.push(part);
  };
  while (todo.length > 0) {
    const part = todo.pop()!;
    const id = /^[A-P]\d+/.exec(part)![0];
    const a = ATLAS[id]!;
    for (const g of a.gates) {
      if (!g.splits?.includes(part) || !can(g.tool)) continue;
      if (g.oneway && g.splits[0] !== part) continue;
      for (const q of g.splits) go(q);
    }
    for (const [side, list] of Object.entries(a.exitInfo) as [Side, NonNullable<AtlasScreen['exitInfo'][Side]>][]) {
      list.forEach((x, n) => {
        if (x.part !== part || x.way === 'in' || !can(x.tool)) return;
        const other = ATLAS[x.to]!.exitInfo[BACK[side]]!;
        const back = other.filter((q) => q.to === id)[n] ?? other[0]!;
        if (can(back.tool)) go(back.part);
      });
    }
  }
  return seen;
}
export const screensReached = (tools: ReadonlySet<string>): Set<string> => new Set([...partsReached(tools)].map((p) => /^[A-P]\d+/.exec(p)![0]));
