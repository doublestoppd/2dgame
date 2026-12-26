// The visual language of the spells: every target has
// its art, moves while at rest, reacts, shows its timer, and keeps to itself
// the colours that mean "a spell works here".

import { describe, expect, it } from 'vitest';
import { TILES } from '../src/core/tileset';
import { ENEMIES, SPELL_ORDER } from '../src/game/data';
import { DOG_FRAME } from '../src/platform/art/dog';
import { Pix } from '../src/platform/art/draw';
import { OBJECTS } from '../src/platform/art/objects';
import '../src/platform/art/overworld';
import '../src/platform/art/plains';
import { SPELL_ANIM, spellFrame, spellHitFrame } from '../src/platform/art/spellanim';
import { SPELL_INK } from '../src/platform/art/spellart';
import { TILE_PAINTERS } from '../src/platform/art/tiles';
import { shippedMaps } from './helpers';

function frame(id: string, f: number): Pix {
  const s = OBJECTS[id];
  expect(s, id).toBeDefined();
  const p = new Pix(s!.w, s!.h);
  s!.paint(p, f);
  return p;
}
const painted = (p: Pix): number => p.d.filter((c) => c != null).length;
/** Brightness only, translucent ink by its strength: what is left without colour. */
function grey(p: Pix): number[] {
  return p.d.map((c) => {
    if (c == null) return -1;
    if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return Math.round((((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 16); }
    return c.length;
  });
}
const differs = (a: Pix, b: Pix): number => { const x = grey(a), y = grey(b); return x.filter((v, i) => v !== y[i]).length; };

/** Floor lines come as one sprite per shape: a straight piece stands for them all. */
const keyOf = (id: string): string => (id === 'wire' || id === 'chain' ? `${id}:10` : id);

const POSES = ['hum:vaelkor:kneel', 'hum:vaelkor:look', 'hum:vaelkor:strike', 'hum:oswin:raise', 'hum:oswin:run', 'hum:oswin:fallen', 'hum:oswin:reach', 'hero:kneel', 'hero:back', 'hero:raise', 'hero:lift', 'dog:sniff', 'dog:growl', 'dog:still', 'dog:tumble', 'dog:paws', 'dog:paw', 'dog:away', 'dog:bark'];

describe('acting poses', () => {
  it('are of one size with eight frames, all painted', () => {
    for (const id of POSES) {
      expect(OBJECTS[id], id).toMatchObject(id.startsWith('dog:') ? { w: DOG_FRAME.w, h: DOG_FRAME.h, frames: 8 } : { w: 16, h: 16, frames: 8 });
      for (let f = 0; f < 8; f++) expect(painted(frame(id, f)), `${id} ${f}`).toBeGreaterThan(50);
    }
  });
  it('move between their two beats, except the ones that must lie still', () => {
    for (const id of POSES) {
      const d = differs(frame(id, 4), frame(id, 5));
      if (['dog:still', 'hum:oswin:fallen'].includes(id)) expect(d, id).toBe(0);
      else expect(d, id).toBeGreaterThan(0);
    }
  });
});

describe('spell targets', () => {
  it('every animation names frames that exist', () => {
    for (const [id, a] of Object.entries(SPELL_ANIM)) {
      const s = OBJECTS[keyOf(id)];
      expect(s, id).toBeDefined();
      for (const list of [a.idle, a.hit ?? [], a.on ?? [], a.warn ?? []]) for (const f of list) expect(f, `${id} frame`).toBeLessThan(s!.frames);
      if (a.leaves) expect(OBJECTS[a.leaves], a.leaves).toBeDefined();
    }
  });
  it('what is at rest still moves, and the movement shows without colour', () => {
    const still = ['wire', 'ice_sheet'];
    for (const [id, a] of Object.entries(SPELL_ANIM)) {
      if (still.includes(id)) continue;
      const kinds = [...new Set(a.idle)];
      expect(kinds.length, id).toBeGreaterThan(1);
      expect(Math.max(...kinds.slice(1).map((f) => differs(frame(keyOf(id), kinds[0]!), frame(keyOf(id), f)))), id).toBeGreaterThan(4);
    }
  });
  it('a thing that works looks unlike the same thing at rest', () => {
    for (const [id, a] of Object.entries(SPELL_ANIM)) if (a.on) { const key = keyOf(id); expect(differs(frame(key, a.idle[0]!), frame(key, a.on[0]!)), id).toBeGreaterThan(15); }
  });
  it('the frames the engine has always used keep their meaning', () => {
    for (const [id, n] of [['torch', 3], ['turbine', 3], ['conduit', 3], ['mech:jet', 4], ['mech:blade', 4], ['mech:crusher', 4], ['switch', 2], ['plate', 2], ['door:cond', 2]] as const) expect(OBJECTS[id]!.frames, id).toBeGreaterThanOrEqual(n);
  });
  it('spellFrame loops and spellHitFrame ends', () => {
    expect(spellFrame('torch', 0)).toBe(0);
    expect([1, 2]).toContain(spellFrame('torch', 3.7, 'on'));
    expect(spellFrame('no such thing', 5)).toBe(0);
    expect(spellHitFrame('obstacle:roots', 0)).toBe(4);
    expect(spellHitFrame('obstacle:roots', 9)).toBe(-1);
  });
  it('every obstacle on the maps has a picture of its own for its spell', () => {
    for (const m of shippedMaps().values()) for (const e of m.entities) if (e.type === 'obstacle') {
      const kind = String(e.props.kind ?? 'roots');
      const look = String(e.props.look ?? '');
      const id = kind === 'barrier' ? `obstacle:barrier:${String(e.props.weak)}` : `obstacle:${kind}${look && `:${look}`}`;
      expect(OBJECTS[id], `${m.id} ${e.id}`).toBeDefined();
      // (Brush falls to one swing of the wand: it answers no spell.)
      if (kind !== 'brush') expect(SPELL_ANIM[id], id).toBeDefined();
    }
  });
  it('every armoured enemy wears a coat it can lose', () => {
    for (const [id, e] of Object.entries(ENEMIES)) if (e.armor || e.riftShield) expect(differs(frame(`en:${id}`, 0), frame(`en:${id}:bare`, 0)), id).toBeGreaterThan(20);
  });
  it('fast water does not look like still water', () => {
    const p = new Pix(16, 16), q = new Pix(16, 16);
    TILE_PAINTERS.current!(p, 0); TILE_PAINTERS.water!(q, 0);
    expect(p.d.filter((c) => c === '#ffffff').length).toBeGreaterThan(12);
    expect(q.d.filter((c) => c === '#ffffff').length).toBe(0);
    expect(TILES.find((t) => t.id === 'current')!.frames).toBe(4);
  });
});

describe('one look per spell', () => {
  const inks = (id: string): Set<string> => { const out = new Set<string>(); for (let f = 0; f < OBJECTS[id]!.frames; f++) for (const c of frame(id, f).d) if (c) out.add(c); return out; };
  it('icon, pedestal and effect share the colour', () => {
    for (const id of SPELL_ORDER) for (const key of [`icon:spell_${id}`, `pedestal:${id}`, `fx:${id}`]) {
      const seen = inks(key);
      if (id === 'rift' && key === 'fx:rift') continue; // translucent versions of the same two
      expect(SPELL_INK[id].some((c) => seen.has(c)), key).toBe(true);
    }
  });
  it('things no spell works on never use a spell colour', () => {
    const own = new Map<string, string>();
    for (const [id, list] of Object.entries(SPELL_INK)) for (const c of list) if (c !== '#ffffff') own.set(c, id);
    for (const key of ['block', 'switch', 'plate', 'plate:block', 'door:key', 'door:boss', 'door:shutter', 'door:cond', 'door:cond:switch', 'door:cond:plate']) for (const c of inks(key)) expect(own.get(c), `${key} uses ${c}`).toBeUndefined();
  });
});
