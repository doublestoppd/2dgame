// There is one world. The spell that switched between two of them is gone, and
// this keeps every piece of it from coming back: code, maps, texts, scripts.
// The word "rift" stays where it means a gateway or a creature from one.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SPELL_ORDER } from '../src/game/data';
import { SPELL_ANIM } from '../src/platform/art/spellanim';
import { OBJECTS } from '../src/platform/art/objects';
import { shippedMaps } from './helpers';

const ROOT = resolve(import.meta.dirname, '..');
const files = (dir: string): string[] => readdirSync(join(ROOT, dir)).flatMap((n) => {
  const p = `${dir}/${n}`;
  return statSync(join(ROOT, p)).isDirectory() ? files(p) : /\.(ts|tsx|js|mjs|json|html|css|md)$/.test(n) ? [p] : [];
});
const ALL = ['src', 'content-src', 'public/maps', 'scripts'].flatMap(files);

const GONE: [string, RegExp][] = [
  ['the state of the world', /\bg(ame)?\.phase\b|\bthis\.phase\b|\bflipPhase\b|\bphaseT\b/],
  ['conditions on it', /\bphase:[ab]\b/],
  ['the property of things', /"phase"\s*:\s*"[ab]"/],
  ['shields of the old kind', /\briftShield\b/i],
  ['the spell', /spell[:_]rift|cast_rift|['"]rift['"]\s*:\s*\{\s*"name"/],
  ['its gates', /gate_rift/],
  ['its creatures', /betweenwalker/i],
  ['its words', /out of phase|other side of the rift|shift between worlds/i],
  ['its files', /otherworld/],
];

describe('one world', () => {
  it('nothing of the second one is left in the code, the maps, the texts or the scripts', () => {
    expect(ALL.length).toBeGreaterThan(200);
    const found: string[] = [];
    for (const f of ALL) {
      if (/otherworld/.test(f)) found.push(f);
      const text = readFileSync(join(ROOT, f), 'utf8');
      for (const [what, re] of GONE) {
        const m = re.exec(text);
        if (m) found.push(`${f}:${text.slice(0, m.index).split('\n').length} ${what}: ${m[0]}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('no thing on any map asks which world it is in, and none is locked by the old spell', () => {
    const maps = shippedMaps();
    let seen = 0;
    for (const m of maps.values()) for (const e of m.entities) {
      seen++;
      expect(e.props.phase, `${m.id}:${e.id}`).toBeUndefined();
      for (const [k, v] of Object.entries(e.props)) if (k !== 'text') expect(['rift', 'spell:rift'].includes(String(v)), `${m.id}:${e.id} ${k}`).toBe(false);
    }
    expect(seen).toBeGreaterThan(1000);
  });

  it('the eighth spell is Echo, in every list there is', () => {
    expect(SPELL_ORDER).toHaveLength(8);
    expect(SPELL_ORDER).toContain('echo');
    expect(SPELL_ORDER as readonly string[]).not.toContain('rift');
    for (const id of [...Object.keys(OBJECTS), ...Object.keys(SPELL_ANIM)]) expect(/spell_rift|pedestal:rift|fx:rift$|^rift:|barrier:rift/.test(id), id).toBe(false);
  });

  it('where the word is still used it names a gateway or something that came out of one', () => {
    const maps = shippedMaps();
    const kinds = new Set<string>();
    for (const m of maps.values()) for (const e of m.entities) if (/(^|_)rift/.test(String(e.props.kind ?? ''))) kinds.add(String(e.props.kind));
    for (const k of kinds) expect(k).toMatch(/^(d0\d_)?rift_(mite|eye|knight|turret)$/);
  });
});
