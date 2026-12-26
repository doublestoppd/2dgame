// Visual contract checks that need no browser: the pixel font covers every
// character the shipped text uses, and every boss that paints itself really
// does paint its own body (a draw() hook replaces the engine's default).

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BEHAVIORS } from '../src/game/behaviors';
import { BOSSES } from '../src/game/bossapi';
import '../src/game/bosses/index';
import { maxHp } from '../src/game/save';
import { castSpell } from '../src/game/spells';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Draw } from '../src/game/types';
import { drawText, textWidth } from '../src/platform/pixelFont';
import { shippedMaps, sim } from './helpers';

/** Characters drawText would actually paint (anything else is silently blank). */
function hasGlyph(ch: string): boolean {
  if (ch === ' ') return true;
  let painted = 0;
  const ctx = { fillStyle: '', fillRect: () => void painted++ } as unknown as CanvasRenderingContext2D;
  drawText(ctx, ch, 0, 0, '#fff');
  return painted > 0;
}

const root = resolve(import.meta.dirname, '..');

describe('pixel font', () => {
  it('has a glyph for every character of the shipped text', () => {
    const texts: string[] = [];
    // Script lines, quest stages, item / spell / ring / shop / fish names and descriptions, endings.
    const walk = (v: unknown, key: string): void => {
      if (typeof v === 'string') {
        if (['name', 'desc', 'text'].includes(key) || key === 'stage' || key === 'line') texts.push(v);
      } else if (Array.isArray(v)) {
        if ((v[0] === 'say' || v[0] === 'choice') && v.length >= 2) {
          for (const part of v.slice(1)) {
            if (typeof part === 'string') texts.push(part);
            else if (Array.isArray(part)) for (const opt of part) if (Array.isArray(opt) && typeof opt[0] === 'string') texts.push(opt[0]);
          }
        } else v.forEach((x) => walk(x, key));
      } else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) {
          if (k.startsWith('_')) continue;
          walk(x, key === 'stages' ? 'stage' : k);
        }
      }
    };
    const dir = resolve(root, 'src/content');
    for (const folder of readdirSync(dir, { withFileTypes: true })) {
      if (!folder.isDirectory()) continue;
      for (const f of readdirSync(resolve(dir, folder.name))) {
        if (!f.endsWith('.json')) continue;
        const data: unknown = JSON.parse(readFileSync(resolve(dir, folder.name, f), 'utf8'));
        if (folder.name === 'text' && data && typeof data === 'object') for (const [k, v] of Object.entries(data)) if (!k.startsWith('_') && typeof v === 'string') texts.push(v);
        walk(data, '');
      }
    }
    for (const m of shippedMaps().values()) {
      texts.push(m.name);
      for (const e of m.entities) for (const k of ['text', 'name', 'lockedText']) if (typeof e.props[k] === 'string') texts.push(e.props[k] as string);
    }
    for (const def of Object.values(BOSSES)) texts.push(def.name);
    expect(texts.length).toBeGreaterThan(500);
    const missing = new Map<string, string>();
    for (const t of texts) for (const ch of t.replace(/\{(hero|dog|way)\}/g, '').toUpperCase()) if (ch !== '\n' && !hasGlyph(ch) && !missing.has(ch)) missing.set(ch, t.slice(0, 60));
    expect([...missing.entries()]).toEqual([]);
  });

  it('measures text as 4 px per character less the trailing gap', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('ABC')).toBe(11);
  });
});

describe('bosses paint themselves', () => {
  const maps = shippedMaps();
  const placed: { map: string; id: string; boss: string }[] = [];
  for (const m of maps.values()) for (const e of m.entities) if (e.type === 'boss') placed.push({ map: m.id, id: e.id, boss: String(e.props.boss) });

  it('every placed boss is registered and has sprite frames', () => {
    expect(placed.length).toBeGreaterThanOrEqual(23);
    for (const p of placed) {
      expect(BOSSES[p.boss], p.boss).toBeDefined();
      expect(ASCII_SPRITES[`boss:${p.boss}`]?.frames.length ?? 0, p.boss).toBeGreaterThan(0);
    }
  });

  for (const p of placed) {
    if (!BOSSES[p.boss]?.draw) continue;
    it(`${p.boss} draws its body and never an unknown sprite`, () => {
      const map = maps.get(p.map)!;
      const spawn = map.entities.find((e) => e.type === 'spawn')!;
      const s = sim(maps, p.map, spawn.id);
      const g = s.g;
      const a = g.actor(p.id)!;
      expect(a, 'boss actor').toBeDefined();
      // Stand in the boss room, a little below the boss.
      g.p.x = a.x + a.w / 2 - 5;
      g.p.y = a.y + a.h + 30;
      const drawn = new Set<string>();
      let bodyFrames = 0;
      let frames = 0;
      let body = false;
      const d: Draw = {
        time: 0,
        sprite: (id, frame) => {
          drawn.add(id);
          expect(Number.isFinite(frame), `${id} frame`).toBe(true);
          if (id === `boss:${p.boss}`) body = true;
        },
        rect: (x, y, w, h) => expect([x, y, w, h].every(Number.isFinite), 'rect numbers').toBe(true),
        text: () => undefined,
      };
      for (let i = 0; i < 60 * 12; i++) {
        g.save.hp = maxHp(g.save);
        s.step(1);
        // The Unseen has no visible body at all until Revelation is cast.
        if (p.boss === 'd06_the_unseen' && i === 180) castSpell(g, 'revelation');
        if (a.dead || a.remove) break;
        body = false;
        d.time = g.time;
        BEHAVIORS.boss!.draw!(a, g, d);
        frames++;
        if (body) bodyFrames++;
      }
      expect(frames).toBeGreaterThan(300);
      // Some bosses are meant to vanish for a while (hidden, between worlds), none for most of the fight.
      const hides = ['d06_the_unseen', 'd03_burrower', 'd02_abyssal_maw'].includes(p.boss);
      expect(bodyFrames / frames, `${p.boss} body visible`).toBeGreaterThan(hides ? 0 : 0.3);
      for (const id of drawn) expect(ASCII_SPRITES[id] !== undefined || /^(shot|slash|icon|en|hum):|^(heart|ice|chest)$/.test(id), `sprite ${id}`).toBe(true);
    });
  }
});
