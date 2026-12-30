// The optional hints of the pause menu (src/content/hints/hints.json), and the
// rule that signs and doors inside dungeons do not give a room's answer away.

import { describe, expect, it } from 'vitest';
import hints from '../src/content/hints/hints.json';
import spells from '../src/content/spells/spells.json';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { hasUiGlyph } from '../src/platform/pixelFont';
import { dialogPages } from '../src/game/script';
import { shippedMaps } from './helpers';

const maps = shippedMaps();
const HINTS = Object.fromEntries(Object.entries(hints as Record<string, unknown>).filter(([k]) => !k.startsWith('_'))) as Record<string, Record<string, string[]>>;
const SPELL = new RegExp(`\\b(${Object.entries(spells).filter(([k]) => !k.startsWith('_')).map(([, s]) => (s as { name: string }).name).join('|')})\\b`);
const indoors = [...maps.values()].filter((m) => /^(d0\d_f\d|cave_\d\d|veil_citadel)$/.test(m.id));
/** What makes a room worth a hint: a boss, a gate, or something that waits for a spell or a push. */
const NEEDS = new Set(['boss', 'door', 'switch', 'plate', 'block', 'obstacle', 'turbine', 'conduit', 'raft']);
const isTorch = (e: MapEntity): boolean => e.type === 'torch' && e.props.lit !== true;
/** Rooms a door belongs to: the one it stands in the wall of. */
const inside = (r: MapEntity, e: MapEntity): boolean => e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h;
const roomsOf = (m: GameMap): MapEntity[] => {
  const rooms = m.entities.filter((e) => e.type === 'room');
  return rooms.length > 0 ? rooms : [{ id: '0', type: 'room', x: 0, y: 0, w: m.width, h: m.height, props: {} }];
};

describe('hints', () => {
  it('every room with a puzzle, a gate or a boss has a nudge and an answer', () => {
    const missing: string[] = [];
    for (const m of indoors) for (const r of roomsOf(m)) {
      if (!m.entities.some((e) => inside(r, e) && (NEEDS.has(e.type) || isTorch(e)))) continue;
      if (HINTS[m.id]?.[r.id]?.length !== 2) missing.push(`${m.id}/${r.id} ${String(r.props.name ?? '')}`);
    }
    expect(missing).toEqual([]);
  });

  it('names only rooms that exist', () => {
    // ("tablet" is no map: it stands in for a dungeon whose spell waits in its stone; src/game/ui.ts, hintFor.)
    expect(Object.keys(HINTS.tablet!)).toEqual(['here', 'away']);
    // ("bell" is none either: the hall of the last guardian, once he is down and before the bell has been rung.)
    expect(Object.keys(HINTS.bell!)).toEqual(['here']);
    for (const [id, rooms] of Object.entries(HINTS)) {
      if (id === 'tablet' || id === 'bell') continue;
      const m = maps.get(id);
      expect(m, id).toBeDefined();
      const ids = roomsOf(m!).map((r) => r.id);
      for (const r of Object.keys(rooms)) expect(ids, id).toContain(r);
    }
  });

  it('the nudge never names a spell, and both texts fit', () => {
    for (const [id, rooms] of Object.entries(HINTS)) for (const [r, [nudge, answer]] of Object.entries(rooms)) {
      expect(nudge, `${id}/${r}`).not.toMatch(SPELL);
      expect(dialogPages(nudge!, false).length, `${id}/${r}: ${nudge}`).toBe(1);
      expect(dialogPages(answer!, false).length, `${id}/${r}: ${answer}`).toBeLessThanOrEqual(2);
      for (const ch of nudge! + answer!) expect(hasUiGlyph(ch), `${id}/${r} "${ch}"`).toBe(true);
    }
  });
});

describe('signs and doors keep the answer to themselves', () => {
  it('no sign, door or stair inside a dungeon, a cave or the citadel names a spell or tells the hero what to do', () => {
    const told: string[] = [];
    for (const m of indoors) for (const e of m.entities) for (const k of ['text', 'message', 'lockedText']) {
      const t = String(e.props[k] ?? '');
      if (SPELL.test(t) || /\b(cast|strike|wand shot|push the|seconds)\b/i.test(t)) told.push(`${m.id}/${e.id}: ${t}`);
    }
    expect(told).toEqual([]);
  });

  it('no dungeon has more than four things with words, and each fits one box', () => {
    for (let n = 1; n <= 8; n++) {
      // (Eight graves with the same words are one of them.)
      const signs = indoors.filter((m) => m.id.startsWith(`d0${n}_`)).flatMap((m) => m.entities.filter((e) => e.type === 'sign'));
      const words = new Set(signs.map((s) => String(s.props.text)));
      expect(words.size, `d0${n}`).toBeGreaterThanOrEqual(2);
      expect(words.size, `d0${n}`).toBeLessThanOrEqual(4);
      for (const s of signs) expect(dialogPages(String(s.props.text), false).length, String(s.props.text)).toBe(1);
    }
  });
});
