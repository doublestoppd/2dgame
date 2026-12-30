// "Keepsakes n/32" on the world map promises 32: each of them lies somewhere, once, and says what it is in one or two lines.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KEEPSAKES } from '../src/game/data';
import { wrapUiText } from '../src/platform/pixelFont';
import { shippedMaps } from './helpers';
import { KEEPSAKES_LEFT } from './unwritten_words';

describe('keepsakes', () => {
  it('can all be found, each in one place', () => {
    const places = new Map<string, string[]>();
    for (const m of shippedMaps().values()) for (const e of m.entities) for (const v of [e.type === 'keepsake' ? e.id : '', ...Object.values(e.props)]) {
      // (One lies there under its own id; one in a dig spot or a chest is in its properties.)
      const id = typeof v === 'string' ? /^(?:keepsake:)?(keep_\d\d)$/.exec(v)?.[1] : undefined;
      if (id) places.set(id, [...(places.get(id) ?? []), `${m.id}/${e.id}`]);
    }
    const ids = Object.keys(KEEPSAKES);
    expect(ids.length).toBe(32);
    expect(ids.filter((id) => (places.get(id) ?? []).length !== 1 && !(id in KEEPSAKES_LEFT))).toEqual([]);
    expect([...places.keys()].filter((id) => !ids.includes(id))).toEqual([]);
    // It is drawn as what the list says it is.
    for (const m of shippedMaps().values()) for (const e of m.entities) if (e.type === 'keepsake') expect(e.props.kind, e.id).toBe(KEEPSAKES[e.id]!.kind);
    // One that has been laid down leaves the list.
    expect(Object.keys(KEEPSAKES_LEFT).filter((id) => places.has(id))).toEqual([]);
  });

  it('have a text that fits the card', () => {
    for (const [id, k] of Object.entries(KEEPSAKES)) expect(wrapUiText(k.text, 132).length, id).toBeLessThanOrEqual(3);
    expect(JSON.parse(readFileSync(resolve(process.cwd(), 'src/content/keepsakes.json'), 'utf8')).keepsakes.keep_32.text).toBe('A small painting of five people and a dog, squinting into the sun.');
  });
});
