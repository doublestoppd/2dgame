// The things of the main story, as tiles and as pictures for scenes.
import { describe, expect, it } from 'vitest';
import { MAIN_THINGS, TILES } from '../src/core/tileset';
import { LOOKS } from '../src/game/data';
import '../src/platform/art';
import { BUCKET, CARRIERS, SITTERS } from '../src/platform/art/carried';
import { Pix } from '../src/platform/art/draw';
import { LIVE } from '../src/platform/art/mainthings';
import { OBJECTS } from '../src/platform/art/objects';
import { TILE_PAINTERS } from '../src/platform/art/tiles';

const draw = (id: string, f = 0): Pix => { const s = OBJECTS[id]!, p = new Pix(s.w, s.h); s.paint(p, f); return p; };
const count = (p: Pix): number => p.d.filter(Boolean).length;

describe('the things of the main story', () => {
  it('are each a whole picture, and its tiles put together are that picture', () => {
    for (const [id, w, h, , frames = 1] of MAIN_THINGS) for (let f = 0; f < frames; f++) {
      const whole = draw(`prop:${id}`, f), first = draw(`prop:${id}`);
      expect([whole.w, whole.h], id).toEqual([w * 16, h * 16]);
      expect(count(whole), id).toBeGreaterThan(w * h * 12);
      if (f) expect(whole.d.join(), `${id} ${f}`).not.toBe(first.d.join());
      const made = new Pix(w * 16, h * 16);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const name = w * h === 1 ? id : `${id}_${x}${y}`, p = new Pix(16, 16);
        expect(TILES.some((t) => t.id === name), name).toBe(true);
        TILE_PAINTERS[name]!(p, f);
        for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) made.px(x * 16 + i, y * 16 + j, p.get(i, j));
      }
      if (OBJECTS[`prop:${id}`]!.frames === frames) expect(made.d.join() === whole.d.join(), `${id} ${f}`).toBe(true);
    }
  });
  it('what moves by itself has more than one picture, and every state can be put on the stage by its own id', () => {
    for (const id of Object.keys(LIVE)) expect(new Set(Array.from({ length: OBJECTS[id]!.frames }, (_, f) => draw(id, f).d.join())).size, id).toBeGreaterThan(1);
    for (const [id, n] of [['bar_door', 5], ['mooring', 5], ['bucket', 5], ['gray_cake', 3], ['post_bell', 3], ['gate_bell', 3], ['cowbell_post', 3]] as const) expect(new Set(Array.from({ length: n }, (_, f) => draw(`prop:${id}:${f}`).d.join())).size, id).toBe(n);
  });
  it('one tag is missing on the board, and only that one', () => {
    const a = draw('prop:tag_board'), b = draw('prop:tag_board_full');
    const tags = (p: Pix): number => p.d.filter((c) => c === '#ffe9a0').length;
    expect(tags(b)).toBe(32);
    expect(tags(a)).toBe(31);
  });
});

describe('people with something in their hands', () => {
  it('stand on the line they stand on without it, in eight pictures, and take steps', () => {
    for (const [who, what] of Object.entries(CARRIERS)) for (const w of what) {
      const id = `hum:${who}:${w}`;
      expect(LOOKS[who], who).toBeDefined();
      expect(OBJECTS[id], id).toMatchObject({ h: 20, frames: 8 });
      for (let f = 0; f < 8; f++) expect(count(draw(id, f)), `${id} ${f}`).toBeGreaterThan(150);
      expect(draw(id, 0).d.join(), id).not.toBe(draw(id, 1).d.join());
    }
  });
  it('the bucket has its blue handle in every picture of it', () => {
    const blue: string[] = [BUCKET.rope, BUCKET.ropeHi, BUCKET.ropeLo];
    const has = (id: string, f: number): number => draw(id, f).d.filter((c) => blue.includes(c ?? '')).length;
    for (let f = 0; f < 5; f++) expect(has('prop:bucket', f), `${f}`).toBeGreaterThan(6);
    for (const [who, what] of Object.entries(CARRIERS)) for (const w of what) if (/bucket/.test(w)) for (let f = 0; f < 8; f++) expect(has(`hum:${who}:${w}`, f), `${who} ${w} ${f}`).toBeGreaterThan(4);
  });
  it('and some can sit', () => {
    for (const who of SITTERS) {
      const id = who === 'hero' ? 'hero:sit' : `hum:${who}:sit`;
      expect(OBJECTS[id], id).toMatchObject({ w: 16, h: 20, frames: 8 });
      for (let f = 0; f < 8; f += 2) expect(draw(id, f).d.join(), `${id} ${f}`).not.toBe(draw(id, f + 1).d.join());
    }
  });
});
