// The spell wheel with keys / d-pad, and sprites for every enemy shot.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/core/config';
import { SPELL_ORDER } from '../src/game/data';
import type { Draw } from '../src/game/types';
import { measureText, type TextOpts } from '../src/platform/pixelFont';
import { shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const RIGHT = { x: 1, y: 0 };
const LEFT = { x: -1, y: 0 };

function wheel(known: string[], readied: string): Sim {
  const s = sim(MAPS, 'overworld');
  s.g.save.progress.spells = [...known];
  s.g.save.spell = readied;
  s.press('wheel');
  expect(s.g.ui.screen).toBe('wheel');
  return s;
}
/** One tap of a direction: pushed for a frame, then let go. */
function tap(s: Sim, move: { x: number; y: number }): void {
  s.step(1, move);
  s.step(1);
}
const at = (s: Sim): string => SPELL_ORDER[s.g.ui.selected]!;

describe('spell wheel with single taps', () => {
  it('Right then Interact readies the second spell', () => {
    const s = wheel(['flame', 'frost'], 'flame');
    tap(s, RIGHT);
    expect(at(s)).toBe('frost');
    s.press('interact');
    s.step(2);
    expect(s.g.save.spell).toBe('frost');
    expect(s.g.mode).toBe('play');
  });

  it('Left and Right step round the learned spells only, and wrap', () => {
    const s = wheel(['flame', 'gale', 'echo'], 'flame');
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { tap(s, RIGHT); seen.push(at(s)); }
    expect(seen).toEqual(['gale', 'echo', 'flame', 'gale']);
    tap(s, LEFT);
    tap(s, LEFT);
    expect(at(s)).toBe('echo');
    // Holding the key is still one step.
    s.step(20, LEFT);
    expect(at(s)).toBe('gale');
  });

  it('reaches all eight spells by single taps', () => {
    const s = wheel([...SPELL_ORDER], 'flame');
    const seen = new Set<string>([at(s)]);
    for (let i = 0; i < 7; i++) { tap(s, RIGHT); seen.add(at(s)); }
    expect(seen.size).toBe(8);
  });

  it('a stick or drag snaps to the nearest learned spell, never a locked slot', () => {
    const s = wheel(['flame', 'gale', 'echo'], 'gale');
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      s.step(1, { x: Math.cos(a), y: Math.sin(a) });
      expect(s.g.save.progress.spells).toContain(at(s));
    }
    // A stick pushed up (never exactly on the axis) points at Flame, the first slot. A plain Up key steps instead.
    s.step(1, { x: 0.05, y: -1 });
    expect(at(s)).toBe('flame');
  });

  it('says how to choose, on screen and clear of the other text', () => {
    const s = wheel(['flame', 'frost'], 'flame');
    const out: { t: string; x: number; y: number; w: number }[] = [];
    const text = (t: string, x: number, y: number, _c: string, o?: TextOpts): void => {
      const w = measureText(t, o);
      out.push({ t, x: o?.align === 'center' ? x - w / 2 : o?.align === 'right' ? x - w : x, y, w });
    };
    const d: Draw = { time: 0.25, sprite: () => undefined, rect: () => undefined, text };
    s.g.ui.draw(s.g, d);
    const hint = out.find((t) => /choose/i.test(t.t) && /pick it/i.test(t.t));
    expect(hint).toBeDefined();
    expect(hint!.x).toBeGreaterThanOrEqual(0);
    expect(hint!.x + hint!.w).toBeLessThanOrEqual(VIEW_W);
    for (const t of out) {
      expect(t.y + 5).toBeLessThanOrEqual(VIEW_H);
      if (t !== hint) expect(Math.abs(t.y - hint!.y), `"${t.t}" against the hint`).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('enemy shots', () => {
  it('every shot kind an enemy fires has a sprite', () => {
    // Painted shots live in the art module; a few bosses define their own beside their code.
    const art = [readFileSync('src/platform/art/objects.ts', 'utf8'), ...readdirSync('src/game/bosses').map((f) => readFileSync(`src/game/bosses/${f}`, 'utf8'))].join('\n');
    const kinds = new Set<string>();
    for (const f of readdirSync('src/content/enemies')) {
      const walk = (v: unknown): void => {
        if (!v || typeof v !== 'object') return;
        const o = v as Record<string, unknown>;
        if (o.shot && typeof o.shot === 'object' && typeof (o.shot as { kind?: unknown }).kind === 'string') kinds.add((o.shot as { kind: string }).kind);
        Object.values(o).forEach(walk);
      };
      walk(JSON.parse(readFileSync(`src/content/enemies/${f}`, 'utf8')));
    }
    expect(kinds.has('ice')).toBe(true);
    for (const k of kinds) expect(art.includes(`shot('shot:${k}'`) || art.includes(`def('shot:${k}', 2,`) || art.includes(`defineSprite('shot:${k}'`), `no sprite for shot kind "${k}"`).toBe(true);
  });
});
