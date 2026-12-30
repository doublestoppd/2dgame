// What keeps the game smooth on a slow phone, counted and never timed: what is
// painted once stays painted, the next screen is there before he is, nothing is
// drawn that nobody sees, and every store has an end. (How long a picture takes
// is measured by scripts/speed.mjs.)
import { beforeEach, describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { VIEW_H, VIEW_W } from '../src/core/config';
import type { Draw } from '../src/game/types';
import { nextPlate, prepareAll, preparePlates } from '../src/platform/ahead';
import { KEEP as CELLS, groundPiece } from '../src/platform/art/terrain';
import { BUDGET, Quality } from '../src/platform/fx/quality';
import { LightMap } from '../src/platform/fx/light';
import { Losses, onLost, paintAnew, WAIT, type LossPorts } from '../src/platform/lost';
import { drawUiText } from '../src/platform/pixelFont';
import { drawPlates, forgetPlates, KEEP_PLATES, plateReady, platesKept, turnPlates, work } from '../src/platform/plates';
import { Notes } from '../src/platform/redraw';
import { renderGame } from '../src/platform/render';
import { KEEP as PANELS, kept, rot } from '../src/platform/rot';
import { shippedMaps, sim, type Sim } from './helpers';

/** A canvas that takes every call and counts it. */
const calls: Record<string, number> = {};
let canvases = 0;
interface Rect { x: number; y: number; w: number; h: number }
const rects: Rect[] = [];
function sheet(): { width: number; height: number; getContext(): CanvasRenderingContext2D } {
  canvases++;
  const c = { width: 300, height: 150, getContext: () => ctx as unknown as CanvasRenderingContext2D };
  const image = (w: number, h: number): unknown => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const ctx: unknown = new Proxy({ canvas: c, globalAlpha: 1, createImageData: image, getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createPattern: () => ({ setTransform: () => undefined }), createLinearGradient: () => ({ addColorStop: () => undefined }), createRadialGradient: () => ({ addColorStop: () => undefined }) } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : (...a: number[]) => { calls[k] = (calls[k] ?? 0) + 1; if (k === 'fillRect') rects.push({ x: a[0]!, y: a[1]!, w: a[2]!, h: a[3]! }); }),
    set: (o, k: string, v) => { o[k] = v; return true; },
  });
  return c;
}
(globalThis as Record<string, unknown>).document = { createElement: sheet };

const maps = shippedMaps(), world = maps.get('overworld')!;
const page = sheet().getContext();
const LAYERS = ['ground', 'objects', 'foreground'] as const;
const lay = (map = world, cx = 0, cy = 0, time = 0): void => { turnPlates(); for (const l of LAYERS) drawPlates(page, map, l, cx, cy, time); };
/** In the middle of a screen of the world, the picture at rest. */
const at = (sx: number, sy: number): Sim => {
  const s = sim(maps, 'overworld', world.entities.find((e) => e.type === 'spawn')!.id);
  s.place(sx * 10 + 5, sy * 9 + 4);
  s.g.room = s.g.rooms.find((q) => s.g.p.x >= q.x && s.g.p.x < q.x + q.w && s.g.p.y >= q.y && s.g.p.y < q.y + q.h) ?? null;
  s.g.fade = null; s.g.slide = null; s.g.snapCamera();
  return s;
};
beforeEach(() => { forgetPlates(); for (const k in calls) delete calls[k]; rects.length = 0; });

describe('plates of tiles', () => {
  it('are painted once: a picture that stands still, or comes back, asks the map for nothing', () => {
    lay(world, 640, 432);
    const cells = work.painted, whole = (VIEW_W / 16) * (VIEW_H / 16) * 3;
    for (let i = 0; i < 60; i++) lay(world, 640, 432, 0.001 * i);
    expect(work.painted).toBe(cells);
    lay(world, 720, 432); // half way to the next screen: only what is seen of that one is new
    expect(work.painted).toBe(cells + whole / 2);
    lay(world, 800, 432); lay(world, 640, 432);
    expect(work.painted).toBe(cells + whole);
  });

  it('that are not there when he goes are painted as they slide into view, a column or a row at a time', () => {
    lay(world, 640, 432);
    for (const [dx, dy, most] of [[1, 0, VIEW_H / 16], [0, 1, VIEW_W / 16]] as const) for (let i = 4; i <= 160 * dx + 144 * dy; i += 4) {
      const cells = work.painted;
      lay(world, 640 + i * dx, 432 + i * dy);
      expect(work.painted - cells).toBeLessThanOrEqual(most * 3);
    }
  });

  it('lay anew only the cells in which something moves, once for each step of it', () => {
    // (The lake is full of water; the map says where.)
    lay(world, 1440, 1008);
    const painted = work.painted, cells = work.cells;
    lay(world, 1440, 1008, 0.6);
    const step = work.cells - cells;
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThanOrEqual((VIEW_W / 16) * (VIEW_H / 16) * 3);
    for (let i = 0; i < 20; i++) lay(world, 1440, 1008, 0.6);
    expect(work.cells - cells).toBe(step);
    expect(work.painted).toBe(painted);
  });

  it('are at most as many as they may be, however far he goes', () => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) lay(world, x * VIEW_W, y * VIEW_H);
    expect(platesKept().screens).toBe(KEEP_PLATES);
    expect(platesKept().spare).toBeLessThanOrEqual(6);
    const before = canvases;
    for (let x = 0; x < 6; x++) lay(world, x * VIEW_W, 0);
    // (The sheets of those thrown out are used again. New canvases are the cells painted for them.)
    expect(platesKept().screens).toBe(KEEP_PLATES);
    expect(canvases - before).toBeLessThan(6 * 90 * 4);
  });

  it('of the screens round him are there before he goes, the one he looks at first, and are not made twice', () => {
    const { g } = at(5, 5);
    lay(world, g.cam.x, g.cam.y);
    g.p.facing = 'left';
    expect(nextPlate(g)).toMatchObject({ x: g.cam.x - VIEW_W, y: g.cam.y });
    for (let i = 0; i < 9000 && nextPlate(g); i++) preparePlates(g, 5);
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) expect(plateReady(world, g.cam.x + x * VIEW_W, g.cam.y + y * VIEW_H), `${x},${y}`).toBe(true);
    const cells = work.painted;
    for (const x of [40, 80, 160]) lay(world, g.cam.x + x, g.cam.y);
    preparePlates(g, 5);
    expect(work.painted).toBe(cells);
  });

  it('are painted ahead in small bites: one cell, and not a row of ten, when there is no time', () => {
    const { g } = at(5, 6);
    lay(world, g.cam.x, g.cam.y);
    for (let i = 0; i < 40; i++) {
      const cells = work.painted, looks = work.looks;
      let now = 0;
      const real = performance.now;
      performance.now = () => now++; // (every look at the clock is a millisecond later)
      try { preparePlates(g, 1.5); } finally { performance.now = real; }
      expect(work.looks - looks).toBeLessThanOrEqual(2);
      expect(work.painted - cells).toBeLessThanOrEqual(VIEW_W / 16);
    }
  });

  it('are not painted ahead while the picture slides', () => {
    const { g } = at(5, 5);
    g.slide = {} as never;
    const cells = work.painted;
    expect(preparePlates(g, 50)).toBe(0);
    expect(work.painted).toBe(cells);
  });
});

describe('a whole picture', () => {
  const out = sheet().getContext();
  it('takes no more strokes than it needs, and makes no new canvas while nothing new is to be seen', () => {
    const s = at(4, 3);
    // (With a clock that stands still the work ahead is done at once, on every machine at the same picture.)
    const real = performance.now;
    performance.now = () => 1000;
    try {
      for (let i = 0; i < 240; i++) { s.step(1); renderGame(out, s.g, i / 60); }
      expect(rot.first(s.g) || rot.working(s.g) || nextPlate(s.g) !== null).toBe(false);
      for (const k in calls) delete calls[k];
      const cells = work.painted, before = canvases;
      for (let i = 0; i < 60; i++) { s.step(1); renderGame(out, s.g, 4 + i / 60); }
      // (It was 80 pictures and 183 squares, and is 34 and 63. What stirs may differ a little.)
      expect((calls.drawImage ?? 0) / 60).toBeLessThan(50);
      expect((calls.fillRect ?? 0) / 60).toBeLessThan(100);
      expect(calls.getImageData ?? 0).toBe(0);
      expect(calls.createLinearGradient ?? 0).toBe(0);
      expect(calls.createRadialGradient ?? 0).toBe(0);
      expect(work.painted - cells).toBe(0);
      expect(canvases - before).toBeLessThan(40);
    } finally { performance.now = real; }
  }, 60000);

  it('works out the corruption in view before it paints the screens round it', () => {
    const s = at(4, 3);
    rot.tend(s.g);
    expect(rot.first(s.g)).toBe(true);
    const cells = work.painted;
    let n = 0;
    while (rot.first(s.g) && n++ < 3000) {
      turnPlates();
      renderGame(out, s.g, n / 60);
    }
    expect(rot.first(s.g)).toBe(false);
    // (The screen in view is painted when it is drawn, 270 cells, and none of those round it.)
    expect(work.painted - cells).toBeLessThanOrEqual(270);
  }, 60000);

  it('works out the corruption round it before the tiles: at the edge the picture waits for that, and not for them', () => {
    const s = at(4, 3), { g } = s, sides = [[0, -1], [0, 1], [1, 0], [-1, 0]] as const;
    const ready = (dx: number, dy: number): boolean => !rot.lacks(g, g.cam.x + dx * VIEW_W, g.cam.y + dy * VIEW_H);
    rot.lost();
    for (let i = 0; i < 9000 && (rot.first(g) || i === 0); i++) prepareAll(g);
    g.p.facing = 'down'; // (in the middle, near to no edge)
    g.p.x = g.cam.x + 75; g.p.y = g.cam.y + 60;
    const looks = work.looks;
    let n = 0;
    while (!sides.every(([x, y]) => ready(x, y)) && n++ < 9000) { prepareAll(g); expect(work.looks).toBe(looks); }
    expect(sides.every(([x, y]) => ready(x, y))).toBe(true);
    for (let i = 0; i < 9000 && nextPlate(g); i++) prepareAll(g);
    expect(nextPlate(g)).toBe(null);
  }, 60000);

  it('gets both for the screen he is about to step onto, before anything else', () => {
    const s = at(4, 3), { g } = s;
    rot.lost();
    for (let i = 0; i < 9000 && (rot.first(g) || i === 0); i++) prepareAll(g);
    g.p.facing = 'left'; g.p.x = g.cam.x + 30;
    const x = g.cam.x - VIEW_W, y = g.cam.y;
    for (let i = 0; i < 9000 && (rot.lacks(g, x, y) || !plateReady(g.map, x, y)); i++) prepareAll(g);
    expect(plateReady(g.map, x, y)).toBe(true);
    expect(platesKept().screens).toBe(1);
    // (Another one may have been begun in the last bite, and no more.)
    expect([[0, -1], [0, 1], [1, 0]].filter(([a, b]) => !rot.lacks(g, g.cam.x + a! * VIEW_W, g.cam.y + b! * VIEW_H)).length).toBeLessThanOrEqual(1);
  }, 60000);

  it('keeps the corruption within its store on a long way', () => {
    const s = at(4, 3);
    for (let x = 1; x < 9; x++) for (let y = 1; y < 5; y++) {
      s.place(x * 10 + 5, y * 9 + 4); s.g.slide = null; s.g.snapCamera();
      for (let i = 0; i < 12; i++) rot.tend(s.g);
    }
    expect(kept().panels).toBeLessThanOrEqual(PANELS);
    expect(kept().spare).toBeLessThanOrEqual(14);
  }, 60000);
});

describe('light', () => {
  it('is worked out again only when a light has changed', () => {
    const m = new LightMap(), draw = (x: number, r = 20): void => { m.begin(); m.add(x, 60, r, '#ffd27a', 0.5); m.add(70, 66, 24, '#9fd8ff', 0.4); m.draw(page, 0, 0, '#4a5a8c', 1); };
    draw(60);
    const made = m.made;
    expect(made).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) draw(60);
    expect(m.made).toBe(made);
    draw(61);
    expect(m.made).toBe(made + 1);
  });
  it('of a pool that grows needs no picture of its own for every size', () => {
    const m = new LightMap();
    const grow = (from: number, to: number): void => { for (let r = from; r < to; r += 2) { m.begin(); m.add(60, 60, r, '#ffd27a', 0.5); m.add(70, 66, r, '#9fd8ff', 0.4); m.draw(page, 0, 0, '#4a5a8c', 1); } };
    grow(10, 12);
    const before = canvases;
    grow(12, 60);
    expect(canvases).toBe(before);
  });
});

describe('what stands still', () => {
  it('is not painted again: a page of a menu, until one stroke of it changes', () => {
    const n = new Notes(), said: string[] = [];
    const real = { time: 0, sprite: () => said.push('s'), rect: () => said.push('r'), text: () => said.push('t') } as unknown as Draw;
    let cleared = 0, x = 3;
    const show = (): boolean => n.redraw(real, (d) => { d.rect(x, 1, 2, 2, '#ffffff'); d.sprite('heart', 0, 4, 4, { scale: 2, crop: [0, 0, 4, 8] }); d.text('BACK', 1, 1, '#ffffff', { outline: true }); }, () => cleared++);
    expect(show()).toBe(true);
    for (let i = 0; i < 50; i++) expect(show()).toBe(false);
    expect([n.painted, cleared, said.length]).toEqual([1, 1, 3]);
    x = 4;
    expect(show()).toBe(true);
    expect(show()).toBe(false);
    n.forget();
    expect(show()).toBe(true);
    expect(n.painted).toBe(3);
  });
  it('is laid down in one piece when it is a line of outlined words', () => {
    // (A line that is seen for the first time may still be written letter by letter.)
    for (let i = 0; i < 5; i++) drawUiText(page, 'THE OLD MILL', 10, 10, '#ffffff', { outline: true });
    calls.drawImage = 0;
    drawUiText(page, 'THE OLD MILL', 10, 10, '#ffffff', { outline: true });
    expect(calls.drawImage).toBe(1);
  });
});

describe('painted cells', () => {
  it('are let go: the oldest when there are too many, and all of a map he left long ago', () => {
    const [a, b, c, d] = [...maps.values()].filter((m) => m.width * m.height > 90).slice(0, 4) as [typeof world, typeof world, typeof world, typeof world];
    const find = (m: typeof world): [number, number] | null => { for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (groundPiece(m, x, y)) return [x, y]; return null; };
    const one = find(world)!, piece = groundPiece(world, ...one);
    expect(groundPiece(world, ...one)).toBe(piece);
    for (let i = 0, y = 0; y < world.height && i <= CELLS * 2; y++) for (let x = 0; x < world.width && i <= CELLS * 2; x++) if (x !== one[0] || y !== one[1]) { groundPiece(world, x, y); i++; }
    const again = groundPiece(world, ...one);
    expect(again).not.toBe(piece);
    for (const m of [a, b, c, d]) if (m !== world) groundPiece(m, 0, 0);
    expect(groundPiece(world, ...one)).not.toBe(again);
  }, 60000);
  it('of the map he always comes back to are kept, whatever doors he goes through', () => {
    const [x, y] = ((): [number, number] => { for (let v = 0; v < world.height; v++) for (let u = 0; u < world.width; u++) if (groundPiece(world, u, v)) return [u, v]; throw new Error('no such cell'); })();
    const piece = groundPiece(world, x, y);
    for (const m of [...maps.values()].filter((q) => q !== world).slice(0, 9)) {
      groundPiece(m, 0, 0);
      expect(groundPiece(world, x, y)).toBe(piece);
    }
  });
});

describe('the quality of the effects', () => {
  /** `cost(level)`: milliseconds a picture's effects take. Returns the levels it went through. */
  const play = (cost: (level: number) => number, windows: number): number[] => {
    let now = 0;
    const q = new Quality(() => now), seen = [q.level];
    for (let i = 0; i < windows * 45; i++) { q.begin(); now += cost(q.level); q.end(); now += 16 - cost(q.level); const l = q.frame(); if (l !== seen.at(-1)) seen.push(l); }
    return seen;
  };
  it('never goes back and forth: a step that was too dear twice is not tried a third time', () => {
    const seen = play((l) => (l >= 2 ? BUDGET * 1.5 : 0.2), 400);
    expect(seen).toEqual([3, 2, 1, 2, 1]);
  });
  it('comes back in the end when the bad moments were few', () => {
    let now = 0;
    const q = new Quality(() => now), run = (cost: number, seconds: number): void => { for (const end = now + seconds * 1000; now < end;) { q.begin(); now += cost; q.end(); now += 16 - cost; q.frame(); } };
    for (let i = 0; i < 6; i++) { run(BUDGET * 3, 1.5); run(0.2, 120); }
    expect(q.level).toBeLessThan(3);
    run(0.2, 3600);
    expect(q.level).toBe(3);
  });
  it('is not lowered by one hitch, nor by a picture that was not drawn', () => {
    let now = 0;
    const q = new Quality(() => now);
    for (let i = 0; i < 450; i++) { q.begin(); now += i % 45 === 20 ? 60 : 0.3; q.end(); now += 15; if (i % 50 === 0) { now += 150; q.rest(); } expect(q.frame()).toBe(3); }
  });
});

describe('pictures that the browser has thrown away', () => {
  /** Sheets whose one pixel can be lost, and a page round them. */
  const page0 = (over: Partial<LossPorts> = {}): { l: Losses; lose(small: boolean): void; go(s: number): void; did: string[] } => {
    const sheets: { small: boolean; there: boolean }[] = [], did: string[] = [], store = new Map<string, string>();
    let now = 0;
    const l = new Losses({
      sheet: (w) => { const c = { small: w < 100, there: false }; sheets.push(c); return { fillRect: () => { c.there = true; }, getImageData: () => ({ data: c.there ? [37, 91, 143, 255] : [0, 0, 0, 0] }) } as unknown as CanvasRenderingContext2D; },
      now: () => now, clock: () => 1e6 + now, store: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
      place: () => 'calm', online: () => true, safe: () => false, keep: () => { did.push('keep'); return true; }, reload: () => did.push('reload'), ...over,
    });
    return { l, did, lose: (small) => { for (const c of sheets) if (small || !c.small) c.there = false; }, go: (s) => { for (const end = now + s; now < end; now += 1 / 60) l.step(); } };
  };
  let anew = 0;
  onLost(() => anew++);
  it('are painted again when only the large ones are gone, and the page stays', () => {
    const p = page0(), was = anew;
    p.l.returned(); p.go(3);
    expect(anew).toBe(was); // nothing was lost
    p.lose(false);
    p.go(3);
    expect(anew).toBe(was); // nobody looks without a reason
    p.l.returned(); p.go(3);
    expect(anew).toBe(was + 1);
    expect(p.did).toEqual([]);
  });
  it('bring the page back to where he stood when the tiles are gone too, and once only', () => {
    const p = page0();
    p.lose(true); p.l.returned(); p.go(0.1);
    expect(p.did).toEqual(['keep', 'reload']);
    p.l.returned(); p.go(30);
    expect(p.did).toEqual(['keep', 'reload']);
  });
  it('wait a little for a quiet moment, and do without the net only what can be done', () => {
    const p = page0({ place: () => 'busy' });
    p.lose(true); p.l.returned(); p.go(WAIT - 0.2);
    expect(p.did).toEqual([]);
    p.go(0.5);
    expect(p.did).toEqual(['reload']); // (the last save holds)
    const q = page0({ place: () => 'busy', safe: () => true });
    q.lose(true); q.l.returned(); q.go(WAIT + 0.2);
    expect(q.did).toEqual(['keep', 'reload']);
    const o = page0({ online: () => false });
    o.lose(true); o.l.returned(); o.go(20);
    expect(o.did).toEqual([]);
  });
  it('are never guessed at where a browser answers with noise', () => {
    const p = page0({ sheet: () => ({ fillRect: () => undefined, getImageData: () => ({ data: [9, 9, 9, 255] }) }) as unknown as CanvasRenderingContext2D });
    expect(p.l.sure).toBe(false);
    p.l.returned(); p.go(5);
    expect(p.did).toEqual([]);
  });
  it('are forgotten by everybody who keeps them: tiles, corruption, light, a page of a menu', () => {
    const s = at(4, 3), out = sheet().getContext(), m = new LightMap();
    for (let i = 0; i < 40; i++) { s.step(1); renderGame(out, s.g, i / 60); }
    const light = (): void => { m.begin(); m.add(60, 60, 20, '#ffd27a', 0.5); m.draw(page, 0, 0, '#4a5a8c', 1); };
    light(); light();
    const made = m.made;
    expect(platesKept().screens).toBeGreaterThan(0);
    paintAnew();
    expect(platesKept()).toEqual({ screens: 0, spare: 0 });
    expect(kept()).toEqual({ panels: 0, spare: 0 });
    light();
    expect(m.made).toBe(made + 1);
  }, 60000);
});
