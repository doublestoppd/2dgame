// Tiny condition language used by map entities and scripts.
//   term      := [!] atom
//   atom      := flag:NAME | NAME (bare flag) | spell:ID | dungeon:ID | boss:ID
//                | ring:ID | quest:ID=STAGE | relics>=N | tiers>=N | crowns>=N
//                | item:ID | phase:a|b | revealed | wand
//   condition := term {, term}   (AND)   joined with | for OR

export interface CondContext {
  flag(name: string): boolean;
  value(name: string): number; // relics, tiers, crowns, fragments, hearts
  has(kind: string, id: string): boolean; // spell, dungeon, boss, ring, item, phase
  quest(id: string): string; // stage id or ''
}

function atom(a: string, c: CondContext): boolean {
  const cmp = /^(\w+)(>=|<=|=|<|>)(\d+)$/.exec(a);
  if (cmp) {
    const v = c.value(cmp[1]!);
    const n = Number(cmp[3]);
    switch (cmp[2]) {
      case '>=': return v >= n;
      case '<=': return v <= n;
      case '<': return v < n;
      case '>': return v > n;
      default: return v === n;
    }
  }
  const i = a.indexOf(':');
  if (i < 0) return c.flag(a);
  const kind = a.slice(0, i);
  const rest = a.slice(i + 1);
  if (kind === 'flag') return c.flag(rest);
  if (kind === 'quest') {
    const [id, stage] = rest.split('=');
    return stage === undefined ? c.quest(id!) !== '' : c.quest(id!) === stage;
  }
  return c.has(kind, rest);
}

export function evalCond(expr: unknown, c: CondContext): boolean {
  if (typeof expr !== 'string' || expr.trim() === '') return true;
  return expr.split('|').some((alt) =>
    alt.split(',').every((raw) => {
      const t = raw.trim();
      if (t === '') return true;
      return t.startsWith('!') ? !atom(t.slice(1), c) : atom(t, c);
    }),
  );
}
