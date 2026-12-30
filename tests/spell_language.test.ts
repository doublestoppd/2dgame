// The visual language of the spells: every target has
// its art, moves while at rest, reacts, shows its timer, and keeps to itself
// the colours that mean "a spell works here".

import { describe, expect, it } from 'vitest';
import { TILES } from '../src/core/tileset';
import { ENEMIES, SPELL_ORDER } from '../src/game/data';
import { DOG_FRAME } from '../src/platform/art/dog';
import { Pix } from '../src/platform/art/draw';
import { foeSprite } from '../src/platform/art/foes';
import { OBJECTS } from '../src/platform/art/objects';
import '../src/platform/art/overworld';
import '../src/platform/art/plains';
import '../src/platform/art/mainthings';
import { echoed, paintShield } from '../src/platform/art/echoart';
import { HERO_LOOK, paintHeroPose, paintHumanoid } from '../src/platform/art/creatures';
import { SPELL_ANIM, spellFrame, spellHitFrame } from '../src/platform/art/spellanim';
import { SPELL_INK } from '../src/platform/art/spellart';
import { TILE_PAINTERS } from '../src/platform/art/tiles';
import { shippedMaps } from './helpers';

function frame(id: string, f: number): Pix {
  const s = foeSprite(id) ?? OBJECTS[id];
  expect(s, id).toBeDefined();
  const p = new Pix(s!.w, s!.h);
  s!.paint(p, f);
  return p;
}
/** His echo as art.ts makes it: a pose of his in two tones. */
function echoPix(id: string, f: number): Pix {
  const p = new Pix(16, 16), out = new Pix(18, 18);
  if (id === 'echo:cast') paintHeroPose(p, HERO_LOOK, 'cast', f);
  else paintHumanoid(p, HERO_LOOK, f & ~1);
  echoed(p, out);
  return out;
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
const keyOf = (id: string): string => (id === 'wire' || id === 'chain' || id === 'line' ? `${id}:10` : id);

const POSES = ['hum:vaelkor:kneel', 'hum:vaelkor:look', 'hum:vaelkor:strike', 'hum:oswin:raise', 'hum:oswin:run', 'hum:oswin:fallen', 'hum:oswin:reach', 'hero:kneel', 'hero:back', 'hero:raise', 'hero:lift', 'dog:sniff', 'dog:growl', 'dog:still', 'dog:tumble', 'dog:paws', 'dog:paw', 'dog:away', 'dog:bark', 'dog:tremble', 'dog:chin', 'dog:fold', 'dog:rope', 'dog:tug', 'dog:nap', 'dog:wait', 'dog:ball'];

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
    const still = ['wire', 'line', 'ice_sheet'];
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
    for (const [id, e] of Object.entries(ENEMIES)) if (e.armor || e.faceShield) expect(differs(frame(`en:${id}`, 0), frame(`en:${id}:bare`, 0)), id).toBeGreaterThan(20);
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
      expect(SPELL_INK[id].some((c) => seen.has(c)), key).toBe(true);
    }
  });
  it('what Echo works on wears the colours of Echo', () => {
    const own = [SPELL_INK.echo[0], SPELL_INK.echo[1]];
    // (A bell shows them at rest as well as when it is struck; a guard in its eyes, turned to us or to a side.)
    const at: [string, number[]][] = [['bell', [0, 1, 2, 3, 4]], ['hand', [0, 1]], ['stoneguard', [0, 2, 3]], ['door:cond:bell', [0]], ['line_bell:10', [0]], ['echo:hero', [0, 1, 2, 4, 6]], ['echo:cast', [0]]];
    for (const [id, frames] of at) for (const f of frames) {
      const seen = new Set(OBJECTS[id] ? frame(id, f).d : echoPix(id, f).d);
      if (id === 'bell' && f > 0) expect(seen.has(own[1]!), `${id} ${f}`).toBe(true);
      else for (const c of own) if (!(id === 'line_bell:10' && c === own[1])) expect(seen.has(c), `${id} ${f} ${c}`).toBe(true);
    }
    // Its eyes light up when it is angry, and it says so without colour.
    for (const f of [0, 2, 3]) expect(differs(frame('stoneguard', f), frame('stoneguard', f + 4)), `guard ${f}`).toBeGreaterThan(3);
    // Nothing of it is purple: that is corruption and the Gale's fog.
    for (const c of SPELL_INK.echo) { const n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; expect(r > g + 12 && b > g + 12, c).toBe(false); }
  });
  it('the shield of one that keeps its face to him shows on every side', () => {
    const p = (side: number): Pix => { const q = new Pix(16, 16); for (let y = 3; y < 15; y++) for (let x = 4; x < 12; x++) q.px(x, y, '#65b7bc'); paintShield(q, side, 0); return q; };
    for (const side of [0, 1, 2]) for (const c of SPELL_INK.echo.slice(0, 2)) expect(p(side).d.includes(c), `${side} ${c}`).toBe(true);
    // From behind he sees its back, and only the rim beside it.
    expect(p(1).d.filter((c) => c === '#65b7bc').length).toBe(96);
    expect(p(0).d.filter((c) => c === '#65b7bc').length).toBeLessThan(60);
  });
  it('things no spell works on never use a spell colour', () => {
    const own = new Map<string, string>();
    for (const [id, list] of Object.entries(SPELL_INK)) for (const c of list) if (c !== '#ffffff') own.set(c, id);
    for (const key of ['block', 'switch', 'plate', 'plate:block', 'door:key', 'door:boss', 'door:shutter', 'door:cond', 'door:cond:switch', 'door:cond:plate']) for (const c of inks(key)) expect(own.get(c), `${key} uses ${c}`).toBeUndefined();
  });
});
