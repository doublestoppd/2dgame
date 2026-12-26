// The small creatures of src/game/critters.ts, all 16 x 16, looking to the
// right where they have a side to them (the renderer turns them over).

import { groundShadow, rim } from './creatures';
import { hash, K, type Pix, type SpriteDef } from './draw';
import { registerFlock } from './flock';
import { registerPerched } from './perched';

const WOOL = '#f1ede0', WOOLD = '#c4bba6', FACE = '#4a4048';

export function registerCritters(reg: Record<string, SpriteDef>): void {
  const def = (id: string, frames: number, paint: (p: Pix, f: number) => void, shadow: [number, number] | null = [8, 6]): void => {
    reg[`critter:${id}`] = { w: 16, h: 16, frames, paint: (p, f) => { paint(p, f); rim(p); if (shadow) groundShadow(p, shadow[0], shadow[1]); } };
  };

  // Those that graze have a sheet of their own, and those that keep to one spot.
  registerFlock(reg);
  registerPerched(reg);

  // The sheep of the first morning, who stand in the lane. Frame 0 chews, frame 1 looks at you.
  def('sheep', 2, (p, f) => {
    for (const x of [3, 5, 10, 12]) p.rect(x, 12, 1, 3, '#3b3640');
    for (const [x, y, r] of [[4, 8, 3.4], [8, 6.6, 3.8], [11, 8.6, 3.2], [7, 9.6, 3.6]] as const) p.ball(x, y, r, r * 0.85, WOOL, WOOLD, '#ffffff');
    const y = f ? 5 : 8;
    p.ell(13, y + 1.5, 2.2, 2.6, FACE); p.px(14, y + 1, '#ffffff'); p.rect(12, y - 1, 3, 1, WOOL); p.px(11, y, FACE); p.px(15, y, f ? FACE : null);
    if (!f) p.rect(14, 12, 2, 1, '#7fb358');
  });

  // 0 waddling about its own business, 1 neck out, 2 and 3 honking with its wings up.
  def('goose', 4, (p, f) => {
    const W = '#fbf8ee', D = '#cfc8b6', B = '#f1933e';
    p.rect(6, 13, 1, 2, B); p.rect(9, 13, 1, 2, B); p.px(7, 14, B); p.px(10, 14, B);
    p.ell(7, 10, 5, 3.4, W); p.ell(6, 11, 3.6, 1.8, D); p.poly([0, 7, 4, 8, 3, 11], W);
    if (f === 0) { p.rect(10, 3, 2, 7, W); p.rect(10, 2, 3, 3, W); p.px(12, 3, K); p.rect(13, 4, 2, 1, B); } else {
      // low and forward: everybody knows what that means
      p.line(10, 9, 13, 7, W); p.line(10, 8, 13, 6, W); p.rect(12, 5, 3, 3, W); p.px(13, 6, K);
      p.rect(15, 6, 1, 1, B); if (f > 1) { p.px(15, 8, B); p.px(14, 8, '#d8554f'); } else p.px(15, 7, B);
    }
    if (f > 1) { const u = f === 2 ? 0 : 2; p.poly([3, 9, 1, 2 + u, 5, 1 + u, 9, 8], W); p.line(2, 3 + u, 5, 8, D); p.line(4, 2 + u, 7, 8, D); } else p.line(4, 9, 9, 10, D);
  });

  // Crystal thorns: three frames of growing, two of standing there and glinting.
  def('thorn', 5, (p, f) => {
    const k = [0.3, 0.6, 0.85, 1, 1][f]!;
    for (const [x, w, h, lean] of [[2, 3, 9, -1], [6, 4, 14, 0], [11, 3, 11, 1], [9, 2, 6, 1], [4, 2, 6, -1]] as const) {
      const t = Math.round(h * k);
      for (let i = 0; i < t; i++) {
        const half = Math.max(0, Math.ceil((w / 2) * (1 - i / t)));
        const cx = x + w / 2 + Math.round((lean * i) / 4);
        for (let o = -half; o < half; o++) p.px(cx + o, 14 - i, o < 0 ? '#b07af0' : '#5a3590');
        if (i > 1 && i % 3 === 0) p.px(cx - half, 14 - i, '#e6c8ff');
      }
      p.px(x + w / 2 + Math.round((lean * t) / 4), 14 - t, '#f4e6ff');
    }
    if (f > 2) { p.px(f === 3 ? 7 : 12, f === 3 ? 5 : 7, '#ffffff'); p.px(f === 3 ? 3 : 8, 9, '#f4e6ff'); }
    for (let x = 1; x < 15; x++) if (hash(x, 3, 9) < 0.5) p.px(x, 14, '#3a2358');
  }, [8, 7]);

  def('frog', 3, (p, f) => {
    const G = '#6fae4a', L = '#a8d86a', D = '#3f7a3a';
    if (f === 1) { p.ell(8, 9, 4, 2.6, G); p.rect(1, 11, 4, 1, D); p.rect(2, 12, 2, 1, D); p.rect(11, 7, 3, 1, G); p.px(11, 6, K); p.rect(6, 7, 4, 1, L); } else {
      p.ell(8, 12, 4, 2.6, G); p.rect(4, 13, 2, 2, D); p.rect(10, 13, 3, 2, G); p.rect(9, 9, 2, 2, G); p.px(10, 9, K); p.rect(6, 11, 3, 1, L); if (f === 2) p.ell(12, 13, 1.6, 1.4, '#e8f0b0');
    }
  }, [8, 4]);

  // 0 looks up, 1 pecks, 2 and 3 fly.
  def('bird', 4, (p, f) => {
    const B = '#8f6a4a', L = '#c99a6a', R = '#e0785a';
    if (f > 1) {
      p.ell(8, 9, 3, 1.8, B); p.rect(10, 7, 2, 2, B); p.px(12, 8, '#f1b04e'); p.rect(7, 10, 3, 1, R); p.rect(3, 8, 3, 1, B);
      if (f === 2) p.poly([5, 8, 6, 3, 9, 8], L); else p.poly([5, 9, 6, 14, 9, 9], L);
    } else {
      p.ell(7, 12, 3, 2, B); p.rect(6, 12, 3, 1, R); p.rect(2, 11, 3, 1, B); p.px(7, 14, '#5a4030'); p.px(8, 14, '#5a4030');
      if (f) { p.rect(9, 12, 2, 2, B); p.px(11, 14, '#f1b04e'); } else { p.rect(8, 9, 3, 3, B); p.px(9, 10, K); p.px(11, 10, '#f1b04e'); }
    }
  }, [7, 3]);

  def('crab', 2, (p, f) => {
    const R = '#d8553f', L = '#f08a68';
    p.ell(8, 12, 4, 2.2, R); p.rect(6, 10, 4, 1, L); p.px(6, 9, K); p.px(9, 9, K);
    p.rect(2, 9 + f, 2, 2, R); p.rect(12, 10 - f, 2, 2, R); p.px(3, 8 + f, R); p.px(13, 9 - f, R);
    for (const x of [4, 7, 10]) p.px(x + f, 14, '#a03a30');
  }, [8, 5]);

  def('butterfly', 2, (p, f) => {
    if (f) { p.rect(5, 6, 2, 3, '#f6c04e'); p.rect(9, 6, 2, 3, '#f6c04e'); p.px(5, 9, '#e0785a'); p.px(10, 9, '#e0785a'); } else { p.rect(7, 5, 1, 3, '#f6c04e'); p.rect(9, 5, 1, 3, '#f8dc8a'); }
    p.rect(8, 6, 1, 4, '#4a3a2c');
  }, null);

  // 0 and 1 sit (the ears turn), 2 and 3 run.
  def('hare', 4, (p, f) => {
    const B = '#b98d5c', D = '#8f6a42', L = '#e6cfa0';
    if (f < 2) {
      p.ell(7, 11, 4, 3.6, B); p.ell(10.5, 8, 2.4, 2.2, B); p.rect(9, 1 + f, 1, 6 - f, D); p.rect(11, 1, 1, 6, B); if (f) p.rect(7, 2, 3, 1, D);
      p.px(12, 7, K); p.rect(2, 11, 2, 2, '#f8eccc'); p.rect(8, 11, 2, 3, L); p.rect(5, 14, 7, 1, D); p.px(13, 9, '#f1a6b4');
    } else {
      const s = f === 2;
      p.ell(8, 9, s ? 5 : 3.6, 2.4, B); p.ell(13, 7, 2, 1.8, B); p.line(11, 5, 7, 3, D); p.line(12, 5, 8, 4, B); p.px(14, 6, K); p.rect(2, 8, 2, 2, '#f8eccc');
      if (s) { p.line(3, 11, 0, 13, D); p.line(12, 11, 15, 13, D); } else { p.line(6, 11, 8, 14, D); p.line(10, 11, 8, 14, D); }
    }
  }, [8, 5]);

  // The blanket off the bed, as a dog carries it.
  reg['obj:blanket'] = { w: 16, h: 16, frames: 1, paint: (p) => {
    p.poly([1, 6, 13, 5, 15, 13, 9, 15, 2, 13], '#5a7fb5'); p.line(1, 6, 13, 5, '#8fb0dc'); p.line(3, 9, 14, 8, '#e6d5a1'); p.line(3, 12, 14, 11, '#e6d5a1'); p.line(5, 6, 6, 14, '#46658f'); p.line(10, 5, 11, 14, '#46658f'); rim(p);
  } };
}
