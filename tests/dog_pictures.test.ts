// The dog as he is drawn: one dog in every picture, standing on one line, and paws that stay where they are put.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERO_LOOK, paintHumanoid } from '../src/platform/art/creatures';
import { darken, K, Pix } from '../src/platform/art/draw';
import { DOG_FOAM, DOG_FRAME, DOG_HOLDS, DOG_PAL, DOG_STEP } from '../src/platform/art/dog';
import { DOG_MOODS, dogFace, OSWIN_EYES } from '../src/platform/art/dogface';
import { OBJECTS } from '../src/platform/art/objects';
import { between, DOG_ROOM, dogView } from '../src/platform/dogview';
import { openMap, sim } from './helpers';

const { w: W, h: H } = DOG_FRAME;
const SMALL = Object.keys(OBJECTS).filter((id) => id === 'dog' || (id.startsWith('dog:') && id !== 'dog:face'));
const FUR = new Set<string>(Object.values(DOG_PAL).filter((c) => c !== K));
const draw = (id: string, f: number): Pix => { const s = OBJECTS[id]!, p = new Pix(s.w, s.h); s.paint(p, f); return p; };
const frames = (id: string): number[] => Array.from({ length: OBJECTS[id]!.frames }, (_, f) => f);
const lowest = (p: Pix): number => { for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) if (FUR.has(p.get(x, y) ?? '')) return y; return -1; };
const inAir = (id: string, f: number): boolean => id === 'dog:leap' || (id === 'dog:run' && [3, 4].includes(f % 8));

/** What he holds has colors of its own, and only in the pictures in which he holds it. */
const HOLDING: Record<string, readonly string[]> = { 'dog:fold': DOG_HOLDS.fold, 'dog:rope': DOG_HOLDS.rope, 'dog:ropetrot': DOG_HOLDS.rope, 'dog:tug': DOG_HOLDS.rope, 'dog:ball': DOG_HOLDS.ball, 'dog:balltrot': DOG_HOLDS.ball };

describe('the dog', () => {
  it('is one size, and nothing of him is cut off at the edge', () => {
    expect(SMALL.length).toBeGreaterThan(20);
    for (const id of SMALL) {
      expect(OBJECTS[id], id).toMatchObject({ w: W, h: H });
      for (const f of frames(id)) {
        const p = draw(id, f), at: string[] = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && FUR.has(p.get(x, y) ?? '')) at.push(`${x},${y}`);
        expect(at, `${id} ${f}`).toEqual([]);
      }
    }
  });
  it('stands on one line in every picture that is on the ground', () => {
    for (const id of SMALL) if (id !== 'dog:swim') for (const f of frames(id)) {
      if (inAir(id, f)) expect(lowest(draw(id, f)), `${id} ${f}`).toBeLessThan(18);
      else expect(lowest(draw(id, f)), `${id} ${f}`).toBe(18);
    }
  });
  it('has one set of colours', () => {
    const own = new Set<string>([...Object.values(DOG_PAL), ...Object.values(DOG_PAL).map((c) => darken(c, 0.62))]);
    for (const id of [...SMALL, 'dog:face']) {
      const more: readonly string[] = id === 'dog:swim' ? DOG_FOAM : id === 'dog:face' ? Object.values(OSWIN_EYES).flatMap((c) => [c, darken(c, 0.62)]) : (HOLDING[id] ?? []).flatMap((c) => [c, darken(c, 0.62)]);
      // (The shadow on the ground is no colour of his: it is translucent.)
      for (const f of frames(id)) for (const c of draw(id, f).d) if (c?.startsWith('#')) expect(own.has(c) || more.includes(c), `${id} ${f} ${c}`).toBe(true);
    }
  });
  it('has the same head in every pose', () => {
    // Forehead and nose, or the eye, as he stands, without the ears: the same pixels must be found in every pose with his head up.
    const boxes = [[11, 8, 3, 7], null, [3, 8, 4, 5], [17, 8, 4, 5]] as const;
    const calm: [string, number, number[]][] = [['stand', 2, [0, 1]], ['wag', 2, [0, 1]], ['trot', 8, [0, 1, 2, 3, 4, 5, 6, 7]], ['run', 8, [0, 1, 2, 3, 4, 5, 6, 7]], ['leap', 1, [0]], ['sit', 2, [0, 1]], ['paw', 2, [0, 1]], ['bark', 2, [0]], ['lie', 2, [0]], ['swim', 2, [0, 1]], ['sitting', 1, [0]], ['lying', 1, [0]], ['bow', 1, [0]]];
    boxes.forEach((b, k) => {
      if (!b) return;
      const [bx, by, bw, bh] = b;
      const cut = (p: Pix, x0: number, y0: number): string => { let s = ''; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) s += `${p.get(x0 + x, y0 + y)} `; return s; };
      const head = cut(draw('dog:stand', k * 2), bx, by);
      for (const [pose, per, beats] of calm) for (const f of beats) {
        const p = draw(`dog:${pose}`, k * per + f);
        let found = 0;
        for (let y = 0; y <= H - bh; y++) for (let x = 0; x <= W - bw; x++) if (cut(p, x, y) === head) found++;
        expect(found, `${pose} ${k} ${f}`).toBe(1);
      }
    });
  });
  it('keeps his paws where he sets them down', () => {
    // Trotting to the left: the near forepaw is on the ground for four frames and goes back as fast as he goes on.
    const paw = (f: number): number => { const p = draw('dog:trot', 16 + f); for (let x = 0; x < W; x++) if (p.get(x, 18) === DOG_PAL.c) return x; return -1; };
    const xs = [0, 1, 2, 3].map(paw);
    expect(xs.every((x) => x > 0)).toBe(true);
    xs.slice(1).forEach((x, i) => expect(Math.abs(x - xs[i]! - DOG_STEP.trot), `frame ${i}`).toBeLessThanOrEqual(1));
    expect(Math.abs(xs[3]! - xs[0]! - 3 * DOG_STEP.trot)).toBeLessThanOrEqual(1);
  });
  it('is never mirrored: the standing ear is his right one', () => {
    const dark = (f: number): number => draw('dog:stand', f).d.filter((c) => c === DOG_PAL.e || c === DOG_PAL.E).length;
    expect(dark(4)).toBeGreaterThan(dark(6) * 2); // walking left he shows the dark one
    const side = (f: number): number => { const p = draw('dog:stand', f); let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p.get(x, y) === DOG_PAL.e) n += Math.sign(x - 12); return n; };
    expect(side(0)).toBeGreaterThan(0);
    expect(side(2)).toBeLessThan(0);
  });
  it('has every pose a script or a scene asks for', () => {
    const asked = new Set<string>();
    const look = (dir: string): void => { for (const e of readdirSync(dir, { withFileTypes: true })) {
      const at = join(dir, e.name);
      if (e.isDirectory()) look(at);
      else if (/\.(ts|json)$/.test(e.name)) for (const m of readFileSync(at, 'utf8').matchAll(/['"]pose['"],\s*['"]dog['"],\s*['"]([a-z]+)['"]/g)) asked.add(m[1]!);
    } };
    look(join(__dirname, '../src/content'));
    expect(asked.size).toBeGreaterThan(8);
    for (const pose of asked) expect(OBJECTS[`dog:${pose}`], pose).toBeDefined();
  });
});

describe('what he does in the story', () => {
  it('two beats that differ, seen from every side, and what he holds is seen from the front and from both sides', () => {
    for (const id of ['tremble', 'chin', 'fold', 'rope', 'tug', 'nap', 'wait', 'ball']) for (let v = 0; v < 4; v++) {
      const a = draw(`dog:${id}`, v * 2), b = draw(`dog:${id}`, v * 2 + 1), own = HOLDING[`dog:${id}`];
      if (v !== 1) expect(a.d.join(), `${id} ${v}`).not.toBe(b.d.join());
      if (own && v !== 1) expect(a.d.filter((c) => own.includes(c ?? '')).length, `${id} ${v}`).toBeGreaterThan(6);
    }
  });
  it('trembling, his head stays where it is: only the legs shake', () => {
    for (let v = 0; v < 4; v++) expect(draw('dog:tremble', v * 2).d.slice(0, W * 14).join()).toBe(draw('dog:tremble', v * 2 + 1).d.slice(0, W * 14).join());
  });
  it('walking he keeps in his mouth what he had in it', () => {
    const s = sim(openMap()), g = s.g, seen = new Set<string>();
    g.script.poses.set('dog', { name: 'ball', rate: 4, at: g.time });
    for (let i = 0; i < 200; i++) { s.step(1, { x: i < 100 ? 1 : 0, y: 0 }); seen.add(dogView(g)!.id); }
    expect(seen).toContain('dog:balltrot'); expect(seen).toContain('dog:ball'); expect(seen).not.toContain('dog:trot'); expect(seen).not.toContain('dog:run');
  });
  it('gets down and up through the picture half way', () => {
    for (const [a, b, half] of [['stand', 'nap', 'lying'], ['wait', 'stand', 'lying'], ['stand', 'chin', 'sitting'], ['stand', 'fold', 'bow'], ['ball', 'balltrot', ''], ['rope', 'tug', '']] as const) expect(between(a, b), `${a} ${b}`).toBe(half);
  });
});

describe('his face beside the words', () => {
  it('shows every mood, and Oswin by his eyes', () => {
    expect(new Set(frames('dog:face').map((f) => draw('dog:face', f).d.join())).size).toBe(DOG_MOODS.length);
    const blue = (f: number): boolean => draw('dog:face', f).d.includes(OSWIN_EYES.deep);
    expect(blue(dogFace(true))).toBe(true);
    for (const pose of ['', 'growl', 'paw', 'away', 'still']) expect(blue(dogFace(false, pose)), pose).toBe(false);
    expect(dogFace(false, 'growl')).not.toBe(dogFace(false));
    // He barks for joy as well: that is not the face he growls with.
    expect(DOG_MOODS[dogFace(false, 'bark')]).toBe('glad');
  });
  it('has one eye of each when the two are one: the blue one on the left of the picture, as in d5_eyes', () => {
    const f = dogFace(false, 'paws', true), p = draw('dog:face', f), blue: number[] = [];
    expect(DOG_MOODS[f]).toBe('both');
    p.d.forEach((c, i) => { if (c === OSWIN_EYES.deep) blue.push(i % p.w); });
    expect(blue.length).toBeGreaterThan(2);
    for (const x of blue) expect(x).toBeLessThan(8);
    expect(dogFace(true, '', true)).toBe(dogFace(true));
  });
});

describe('the picture shown', () => {
  it('goes half way between poses that lie far apart, and only there', () => {
    expect(between('stand', 'sit')).toBe('sitting');
    expect(between('sit', 'trot')).toBe('sitting');
    expect(between('lie', 'run')).toBe('lying');
    expect(between('stand', 'sniff')).toBe('bow');
    for (const [a, b] of [['stand', 'trot'], ['trot', 'run'], ['stand', 'bark'], ['sit', 'paw'], ['sniff', 'dig'], ['stand', 'growl'], ['stand', 'swim']] as const) expect(between(a, b), `${a} ${b}`).toBe('');
  });
  it('names frames that exist, says the same when asked twice, and changes nothing in the game', () => {
    const s = sim(openMap());
    const g = s.g, seen = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      // A walk with corners and stops.
      const k = i % 400;
      s.step(1, { x: k < 90 ? 1 : k >= 150 && k < 220 ? -1 : 0, y: k >= 90 && k < 150 ? 1 : k >= 220 && k < 250 ? -1 : 0 });
      const before = JSON.stringify(g.dog), v = dogView(g)!;
      expect(dogView(g)).toEqual(v);
      expect(JSON.stringify(g.dog)).toBe(before);
      expect(v.frame, v.id).toBeLessThan(OBJECTS[v.id]!.frames);
      if (v.how === 'land') {
        // (Beside the hero he is drawn a little further back, see `room` in dogview.ts.)
        expect(Math.abs(v.y - DOG_FRAME.y - g.dog!.y)).toBeLessThan(3.5);
        expect(Math.abs(v.x - DOG_FRAME.x - g.dog!.x)).toBeLessThan(3.5 + (g.dog!.speed < 1 ? DOG_ROOM.most : 1));
      }
      seen.add(v.id);
    }
    for (const id of ['dog:trot', 'dog:stand', 'dog:sit', 'dog:sitting']) expect(seen, id).toContain(id);
  });
  it('leaves ground between his nose and the hero when he stands beside him, and does not jump there', () => {
    for (const [dx, facing] of [[16, 'left'], [-16, 'right'], [17, 'left'], [-17, 'right']] as const) {
      const g = sim(openMap()).g, d = g.dog!;
      const put = (x: number, y = g.p.y): void => { d.x = d.px = x; d.y = d.py = y; d.moving = false; d.leap = null; d.facing = facing; d.act = null; };
      g.p.x = Math.round(g.p.x); g.p.y = Math.round(g.p.y);
      // Both as they are drawn, outlines and all: at least one column of ground between them at the height of his nose.
      const him = Array.from({ length: 16 }, (_, y) => y), hero = new Pix(16, 16);
      paintHumanoid(hero, HERO_LOOK, facing === 'left' ? 6 : 4);
      const gap = (): number => {
        const v = dogView(g)!, p = draw(v.id, v.frame), hx = g.p.x - 3, hy = g.p.y - 8;
        let least = 99;
        for (const y of him) {
          const row = hy + y - v.y, mine = [...Array(W).keys()].filter((x) => row >= 0 && row < H && p.get(x, row)?.startsWith('#')).map((x) => x + v.x);
          const his = [...Array(16).keys()].filter((x) => hero.get(x, y)?.startsWith('#')).map((x) => x + hx);
          if (mine.length && his.length) least = Math.min(least, dx > 0 ? Math.min(...mine) - Math.max(...his) : Math.min(...his) - Math.max(...mine));
        }
        return least - 1;
      };
      // (A little higher or lower too: then it is the brim of the hat that is before his nose.)
      for (let dy = -6; dy <= 6; dy++) { g.time += 1; put(g.p.x + dx, g.p.y + dy); expect(gap(), `${dx} ${dy}`).toBeGreaterThanOrEqual(1); }
      g.time += 1;
      // He turns to it: no more than a pixel a frame, and never further than allowed.
      put(g.p.x + dx); d.facing = 'down'; g.time += 1;
      let last = dogView(g)!.x;
      const from = last;
      d.facing = facing;
      for (let i = 0; i < 30; i++) { g.time += 1 / 60; const x = dogView(g)!.x; expect(Math.abs(x - last)).toBeLessThanOrEqual(1); last = x; }
      expect(Math.abs(last - from)).toBeLessThanOrEqual(DOG_ROOM.most);
      expect(gap()).toBeGreaterThanOrEqual(1);
    }
  });
});
