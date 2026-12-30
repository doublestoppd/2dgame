// The gift of Revelation. Without a word it has to say: it was here all the time; now you see it.
//
//   0      wake    the carved eye opens, a living one; it looks to one side, to the other, and finds him
//   out    blink   the lids of a great eye close over the whole picture ...
//   show           ... and open again: this is how it sees. No colour is left, and nothing moves
//   sweep          a ring goes out from the stone, and whatever is hidden answers as it passes: writing on every wall,
//                  steps on the floor, the sleepers under their lids, his own heart; and those who made the stone,
//                  still at their work
//   turn           they stop, and look at him; one lifts a hand
//   fold    fold   everything that was seen comes loose and goes into the wand; the lids close
//   into           and open on the old colours: only he and a cracked stone, and it is his

import { VIEW_H, VIEW_W } from '../../../core/config';
import { hash, type Pix } from '../../art/draw';
import { SIGN } from '../../art/tabletsign';
import { setHush } from '../ambience';
import { paint, type Point } from '../core';
import { buffer } from '../light';
import { RAMPS, ramp } from '../palette';
import type { Spray } from '../particles';
import { BAYER, defineFx, fxImage } from '../sprites';
import { cinematic, type Stage } from './stage';
import { foldIn, given, glow } from './tools';

const W = '#ffffff', L = '#ffd4e8', M = '#ff9cc8', D = '#b04a80', E = '#42183a';
/** (T: a tunic, B: trousers and boots. Skin, cloth and legs have to be three tones, or they look like dolls.) */
const INK: Record<string, string> = { W, L, M, D, E, G: '#fff2b8', T: '#9a5cc0', B: '#5c3a80' };
const PINK = ramp('#ffe3f0', '#ffb8d8', '#e88fba', '#c2648f');
const LIGHT = '#ffd0e6';
/**
 * The world as the eye sees it: one grey for everything, and how dark it lies. (The dark is one picture here, painted
 * at the touch, with a paler place round him and round the stone; the air of the room stays light. A dark air and its
 * lamps would cost a phone three pictures of the whole view in every frame.)
 */
const GREY = '#69637e', DIM = ['#7f798e', '#a29cb2', '#c6c0d6', '#ece8f8'] as const, AIR = '#dcd8e4';
let dark: CanvasRenderingContext2D | null = null;

// ------------------------------------------------------------- pictures
const rows = (p: Pix, r: readonly string[], x = 0, y = 0): void => { for (let j = 0; j < r.length; j++) for (let i = 0; i < r[j]!.length; i++) { const c = INK[r[j]![i]!]; if (c) p.px(x + i, y + j, c); } };
/**
 * Those who made the stone, at their daily work: bare heads and short hair, light faces, a neck, a short dark tunic with a belt,
 * bare forearms, two legs. (They have to be craftsmen at first sight and a hand's breadth high: no hood, no robe, no mask.)
 */
const HEAD = [
  '....DDDDDD....', '...DDDDDDDD...', '...DLLLLLLD...', '..LLLELLELLL..', '...LLLLLLLL...', '...LLLMMLLL...', '....LLLLLL....', '......LL......',
];
const LEGS = ['....GGGGGG....', '....TTTTTT....', '....TTTTTT....', '....BB..BB....', '....BB..BB....', '....BB..BB....', '...BBB..BBB...'];
const FRONT = [...HEAD, '...TTTLLTTT...', '..TTTTTTTTTT..', '.TTTTTTTTTTTT.', '.LL.TTTTTT.LL.', '.LL.TTTTTT.LL.', '.LL.TTTTTT.LL.', ...LEGS];
/** One hand lifted. */
const WAVE = [
  '....DDDDDD..LL', '...DDDDDDDD.LL', '...DLLLLLLD.LL', '..LLLELLELLLLL', '...LLLLLLLL.LL', '...LLLMMLLL.LL', '....LLLLLL..LL', '......LL....TT',
  '...TTTLLTTTTTT', '..TTTTTTTTTTT.', '.TTTTTTTTTT...', '.LL.TTTTTT....', '.LL.TTTTTT....', '.LL.TTTTTT....', ...LEGS,
];
/** From behind, her hair in a knot. */
const BACK = [
  '.....DDDD.....', '....DDDDDD....', '...DDDDDDDD...', '..LDDDDDDDDL..', '...DDDDDDDD...', '....DDDDDD....', '.....LLLL.....', '......LL......',
  '...TTTTTTTT...', '..TTTTTTTTTT..', '.TTTTTTTTTTTT.', '.LL.TTTTTT.LL.', '.LL.TTTTTT.LL.', '.LL.TTTTTT.LL.', ...LEGS,
];
/** At work, from the side: the chisel held to the stone, the hammer up; and down. */
const STEP = ['.........GGGGGG.....', '.........TTTTTT.....', '.........TTTTTTT....', '.........BB..BB.....', '.........BB..BB.....', '........BBB...BB....', '.......BBBB..BBBB...'];
const UP = [
  '..........DDDDD.....', 'MMMMM....DDDDDDD....', 'WWWWW....LLLLDDD....', 'MMMMM...LLELLLDD....', '...GG....LLLLLLD....', '....GG...LLLLLL.....', '.....GLL..LLLL......', '......LLL..LL.......',
  '.......LTTTTTTT.....', '.........TTTTTTT....', 'GG.......TTTTTTT....', '.GGGLLLLLLTTTTT.....', '...GLLLLLTTTTTT.....', '.........TTTTTT.....', ...STEP,
];
const DOWN = [
  '..........DDDDD.....', '.........DDDDDDD....', '.........LLLLDDD....', '........LLELLLDD....', '.........LLLLLLD....', '.........LLLLLL.....', '.MMMMM....LLLL......', '.WWWWW.....LL.......',
  '.MMMMMGLLTTTTTT.....', '......GLLLTTTTTT....', 'GG.......TTTTTTT....', '.GGGLLLLLLTTTTT.....', '...GLLLLLTTTTTT.....', '.........TTTTTT.....', ...STEP,
];
const maker = (p: Pix, f: number): void => rows(p, [UP, DOWN, FRONT, WAVE][f]!, f > 1 ? 3 : 0, 2);
defineFx('gift:maker', 20, 24, 4, maker);
defineFx('gift:maker_r', 20, 24, 4, (p, f) => { maker(p, f); p.mirror(); });
/** One who carries the light for them. 0: she looks up at the work, 1: at whoever has come. */
defineFx('gift:bearer', 22, 26, 2, (p, f) => {
  rows(p, f === 0 ? BACK : FRONT, 0, 4);
  if (f === 1) { p.rect(5, 2, 4, 2, D); p.rect(3, 6, 1, 4, D); p.rect(10, 6, 1, 4, D); }
  p.rect(13, 14, 5, 2, L); p.rect(18, 2, 1, 24, D); p.rect(17, 2, 3, 1, L); p.rect(16, 3, 5, 6, '#fff2b8'); p.rect(17, 4, 3, 4, W); p.rect(16, 9, 5, 1, M); p.px(18, 1, L);
});
/** The way up to the crown of the stone. */
defineFx('gift:ladder', 9, 40, 1, (p) => { for (let y = 0; y < 40; y++) { p.px(1, y, M); p.px(7, y, M); if (y % 5 === 2) p.rect(2, y, 5, 1, L); } });
/** Somebody lies in every coffin. */
defineFx('gift:sleeper', 10, 13, 1, (p) => rows(p, ['...WWWW...', '..WWWWWW..', '..WEWWEW..', '..WWWWWW..', '...WEEW...', '....WW....', '.LLWWWWLL.', '.L.LWWL.L.', '.LLWLLWLL.', '...LWWL...', '....WW....', '...L..L...', '...L..L...']));
/** What is written on the walls: an eye, a hand, a star, water, a gate, a bird, the moon, somebody. (The second eight: white, as they are found.) */
const LETTERS = ['.WWW.W.W.WWW.WW.W.W.WWW..', 'W.W.WW.W.WWWWWW.WWW..WWW.', '..W..W.W.W.WWW.W.W.W..W..', '.W.W.W.W.W......W.W.W.W.W', 'WWWWWW...WW.W.WW.W.WW.W.W', 'W...WWW.WW.WWW..WWW...W..', '.WWW.WW...W....WW....WWW.', '..W...WWW.W.W.W..W...W.W.'];
defineFx('gift:letter', 5, 5, LETTERS.length * 2, (p, f) => { for (let i = 0; i < 25; i++) if (LETTERS[f % 8]![i] === 'W') p.px(i % 5, (i / 5) | 0, f > 7 ? W : i < 10 ? '#c2648f' : '#94487a'); });
defineFx('gift:heart', 7, 6, 2, (p, f) => rows(p, f === 0 ? ['.......', '.WM.MM.', '.MMMMM.', '..MMM..', '...M...'] : ['WWM.MMD', 'WMMMMMD', 'MMMMMMD', '.MMMMD.', '..MMD..', '...D...']));
/** The eye of the stone, alive: how far open, and where it looks. */
const LOOKS: readonly (readonly [number, number, number])[] = [[0.12, 0, 0], [0.5, 0, 0], [1, 0, 0], [1, -5, 0], [1, 5, 0], [1.08, 0, 2], [0.55, 0, 1], [0.1, 0, 0]];
defineFx('gift:eye', SIGN.w, SIGN.h, LOOKS.length, (p, f) => {
  const [open, lx, ly] = LOOKS[f]!;
  for (let x = -12; x <= 12; x++) {
    const h = Math.round(Math.max(0, open * 6.4 * Math.pow(1 - (x / 12.8) ** 2, 0.8)));
    p.rect(13 + x, 12 - h - 1, 1, h * 2 + 3, M);
    p.rect(13 + x, 12 - h, 1, h * 2 + 1, '#fff8fb');
    if (h > 1) p.px(13 + x, 12 - h, L);
  }
  if (open < 0.4) return;
  const ball = p.d.map((c) => c === '#fff8fb' || c === L);
  for (const [r, c] of [[4.6, D], [3.6, M], [2.3, E]] as const) for (let y = 0; y < SIGN.h; y++) for (let x = 0; x < SIGN.w; x++) if (Math.hypot(x - 13 - lx, y - 12 - ly) < r && ball[y * SIGN.w + x]) p.px(x, y, c);
  p.rect(11 + lx, 10 + ly, 2, 2, W);
});
/** One step of somebody long gone. */
defineFx('gift:step', 6, 2, 2, (p, f) => { p.rect(f ? 2 : 0, 0, 4, 2, L); p.px(f ? 5 : 0, f ? 1 : 0, M); p.rect(f ? 0 : 5, 0, 1, 2, M); });

// ------------------------------------------------------ what was here all the time
/** One hidden thing: a picture of its own, where it is, and the frame it answers in. */
interface Seen { id: string; frame: number; p: Point; at: number }
let letters: Seen[] = [], steps: Seen[] = [], sleepers: Seen[] = [], figures: (Seen & { kind: 'high' | 'low' | 'light' })[] = [];
/** Dots that everything breaks up into: from where, and how late. */
let crumbs: { p: Point; late: number; side: number }[] = [];
/** The writing is laid onto one sheet, letter by letter, and drawn in one go. */
let sheet: CanvasRenderingContext2D | null = null;
let laid = 0;

const FAR = 150, LIFE = 44;
/** The same ring as that of the spell, so that things answer exactly as it passes. */
const passes = (s: Stage, p: Point): number => s.at('sweep') + Math.round((1 - Math.sqrt(1 - Math.min(0.99, Math.hypot(p.x - s.sign.x, (p.y - s.sign.y) / 0.92) / FAR))) * LIFE);

function find(s: Stage): void {
  const { g, sign, foot } = s, r = g.room ?? { x: g.cam.x, y: g.cam.y, w: VIEW_W, h: VIEW_H };
  const seen = (id: string, frame: number, x: number, y: number): Seen => ({ id, frame, p: { x, y }, at: passes(s, { x, y }) });
  letters = [];
  const write = (x: number, y: number): void => {
    // (Only on what is wall all round, and not across the stone or a lamp.)
    if (Math.abs(x - sign.x) < 28 && y < foot.y) return;
    for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) if (s.ground(x + dx, y + dy) !== 1) return;
    if (s.things.some((o) => Math.abs(o.x - x) < (o.actor ? 14 : 7) && Math.abs(o.y - y) < 14)) return;
    const n = Math.floor(hash(x, y, 9) * 9);
    // (Now and then there is a gap between two words.)
    if (n < LETTERS.length) letters.push(seen('gift:letter', n, x, y));
  };
  for (let x = r.x + 20; x < r.x + r.w - 16; x += 7) { write(x, r.y + 10); write(x, r.y + r.h - 9); }
  for (let y = r.y + 5; y < r.y + r.h - 2; y += 8) for (const x of [r.x + 4, r.x + 11, r.x + r.w - 11, r.x + r.w - 5]) write(x, y);
  letters.sort((p, q) => p.at - q.at);
  steps = [];
  // From the doors to the stone: somebody came in on each side.
  for (const side of [-1, 1]) {
    const from = side < 0 ? r.x + 21 : r.x + r.w - 21, many = Math.floor((Math.abs(sign.x - from) - 24) / 8);
    for (let i = 0; i <= many; i++) {
      const x = from - side * i * 8, y = s.hero.y - 6 + (i % 2 ? 3 : -2);
      if (s.ground(x, y) === 0) steps.push({ ...seen('gift:step', side < 0 ? 1 : 0, x, y), at: s.at('sweep') + 26 + i * 6 });
    }
  }
  sleepers = s.all(/sarcophagus/).map((o) => seen('gift:sleeper', 0, o.x, o.y - 1));
  figures = [];
  const stand = (kind: 'high' | 'low' | 'light', x: number, y: number): void => { if (kind === 'high' || s.ground(x, y + 11) === 0) figures.push({ ...seen('', 0, x, y), kind }); };
  stand('high', sign.x - 33, foot.y - 27);
  stand('low', sign.x + 34, foot.y - 2);
  stand('light', sign.x - 50, foot.y + 4);
  crumbs = [];
  const loose = (list: readonly Seen[], n: number, wide: number, high: number): void => list.forEach((o, j) => {
    for (let i = 0; i < n; i++) crumbs.push({ p: { x: o.p.x + (hash(i, j, 1) - 0.5) * wide, y: o.p.y + (hash(i, j, 2) - 0.5) * high }, late: hash(i, j, 3), side: hash(i, j, 4) - 0.5 });
  });
  loose(figures, 9, 10, 16);
  loose(sleepers, 5, 6, 10);
  loose(letters.filter((_, i) => i % 4 === 0), 1, 2, 2);
  loose(steps.filter((_, i) => i % 3 === 0), 1, 2, 2);
}

// --------------------------------------------------------------- how it is seen
/** The frame in which the world was last seen without its colours. (It is painted before everything that shines.) */
let greyAt = -9;
paint('over', (ctx, _cx, _cy, fx) => {
  if (fx.now - greyAt > 1 || fx.now < greyAt) return;
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = GREY;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalCompositeOperation = 'multiply';
  if (dark) ctx.drawImage(dark.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
});
/** The dark of this room: in flat steps with a broken rim, like every light of the game. */
function paintDark(s: Stage): void {
  const c = (dark ??= buffer()), { cam } = s.g, spots = [{ x: s.hero.x - cam.x, y: s.hero.y - 6 - cam.y, r: 34 }, { x: s.sign.x - cam.x, y: s.sign.y + 4 - cam.y, r: 42 }];
  c.fillStyle = DIM[0];
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let n = 1; n < DIM.length; n++) {
    c.fillStyle = DIM[n]!;
    for (const o of spots) {
      const r = o.r * (1 - (n - 1) * 0.3), x0 = Math.round(o.x), y0 = Math.round(o.y);
      for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) {
        const k = (r - Math.hypot(i, j)) / 4;
        if (k > 1 || (k > 0 && BAYER[((y0 + j) & 3) * 4 + ((x0 + i) & 3)]! / 16 < k)) c.fillRect(x0 + i, y0 + j, 1, 1);
      }
    }
  }
}
const ease = (k: number): number => k * k * (3 - 2 * k);
/** How far the great lids are open, 0 to 1. */
function lids(s: Stage): number {
  const shut = s.at('shut'), show = s.at('show');
  if (s.t < s.at('out') || s.t > shut + 36) return 1;
  if (s.t < show) return 1 - ease(Math.min(1, s.part('out', 'show') * 1.15));
  if (s.t < shut - 24) return ease(Math.min(1, (s.t - show) / 30));
  return s.t <= shut ? 1 - ease(Math.min(1, (s.t - shut + 24) / 20)) : ease((s.t - shut) / 36);
}
/** Is the world between the two blinks? */
const inside = (s: Stage): boolean => s.t >= s.at('show') && s.t < s.at('shut');
const LID = '#120c1a';
function drawLids(ctx: CanvasRenderingContext2D, s: Stage, open: number, cy: number): void {
  if (open >= 1) return;
  const mx = VIEW_W / 2, my = Math.max(56, Math.min(88, s.hero.y - 16 - cy)), tall = open * 176;
  // The upper lid comes down farther than the lower comes up. (Columns of the same height are drawn as one.)
  const edge = (x: number): readonly [number, number] => { const h = tall * Math.pow(1 - ((x + 1 - mx) / 96) ** 2, 0.75); return [Math.round(my - h + (1 - open) * 10), Math.round(my + h * 0.86 + (1 - open) * 10)]; };
  const runs: [number, number, number, number][] = [];
  for (let x = 0; x < VIEW_W; x += 2) {
    const [a, b] = edge(x), last = runs.at(-1);
    if (last && last[2] === a && last[3] === b) last[1] += 2;
    else runs.push([x, 2, a, b]);
  }
  ctx.fillStyle = LID;
  for (const [x, w, a, b] of runs) {
    if (a > 0) ctx.fillRect(x, 0, w, a);
    if (b < VIEW_H) ctx.fillRect(x, b, w, VIEW_H - b);
  }
  ctx.fillStyle = D;
  for (const [x, w, a, b] of runs) {
    if (a > 1) ctx.fillRect(x, a - 2, w, 2);
    if (b < VIEW_H) ctx.fillRect(x, b, w, 1);
  }
  ctx.fillStyle = L;
  for (const [x, w, a] of runs) if (a > 0) ctx.fillRect(x, a, w, 1);
  // Lashes.
  ctx.fillStyle = D;
  for (let i = -6; i <= 6; i++) {
    const x = mx + i * 12, h = tall * Math.pow(1 - ((x - mx) / 96) ** 2, 0.75), b = my + h * 0.86 + (1 - open) * 10, a = my - h + (1 - open) * 10;
    for (let k = 1; k < 8 - Math.abs(i) * 0.5; k++) {
      ctx.fillRect(Math.round(x + i * k * 0.16), Math.round(b + k), 1, 1);
      ctx.fillRect(Math.round(x + i * k * 0.16), Math.round(a - 2 - k), k < 4 ? 2 : 1, 1);
    }
  }
}

/** A light that lasts no longer than the scene, also when that is cut off. */
const held = (s: Stage, x: number, y: number): { at: () => Point | null } => ({ at: () => (s.tablet.state === 'gift' ? { x, y } : null) });
const RISE: Spray = { ramp: RAMPS.revelation, shape: 'cross', speed: [2, 10], up: [8, 20], grav: -6, drag: 0.3, life: [18, 34], size: [3, 1], jitter: 6, layer: 'over' };
/** Which of its pictures a figure shows. */
function doing(s: Stage, kind: 'high' | 'low' | 'light'): number {
  const turned = s.t - s.at('turn') - (kind === 'high' ? 8 : kind === 'light' ? 4 : 0);
  if (kind === 'light') return turned > 0 ? 1 : 0;
  if (turned > 0) return kind === 'low' && turned > 14 ? 3 : 2;
  return (s.t + (kind === 'high' ? 14 : 0)) % 28 < 18 ? 0 : 1;
}
const strikes = (s: Stage, kind: 'high' | 'low' | 'light'): boolean => kind !== 'light' && s.t < s.at('turn') && (s.t + (kind === 'high' ? 14 : 0)) % 28 === 18;

cinematic('revelation', {
  dusk: '#9a90ac',
  begin(s) {
    find(s);
    paintDark(s);
    sheet ??= buffer();
    sheet.clearRect(0, 0, VIEW_W, VIEW_H);
    laid = 0;
  },
  step(s, fx) {
    const { sign, hero, tip } = s;
    if (inside(s)) greyAt = fx.now;
    if (s.hit('out')) {
      fx.ring(sign.x, sign.y, 8, 60, 22, PINK, { thick: 3, flat: 0.92, layer: 'over' });
      glow(s, fx, sign.x, sign.y + 8, 72, 72, LIGHT, s.at('show') - s.at('out'));
    }
    if (s.hit('show')) setHush(AIR, 0.5, true);
    // ---- and everything answers
    if (s.hit('sweep')) {
      fx.ring(sign.x, sign.y, 6, FAR, LIFE, PINK, { thick: 5, flat: 0.92, layer: 'over' });
      fx.ring(sign.x, sign.y, 6, FAR, LIFE, RAMPS.revelation, { thick: 2, flat: 0.92, layer: 'over' });
    }
    if (inside(s) && s.t < s.at('fold')) {
      for (const o of [...sleepers, ...figures]) if (s.was < o.at && s.t >= o.at) {
        fx.play('glint', o.p.x + 5, o.p.y - 9, { every: 2, layer: 'over' });
        fx.spray(RISE, 3, o.p.x, o.p.y);
        glow(s, fx, o.p.x, o.p.y, 26, 26, LIGHT, 20);
        // (And her lantern gives light, as it did.)
        if (figures.some((q) => q === o && q.kind === 'light')) glow(s, fx, o.p.x + 7, o.p.y - 6, 24, 24, '#fff2b8', s.at('fold') + 12 - s.t, { hold: 1 });
      }
      for (const o of figures) if (strikes(s, o.kind) && s.t > o.at + 8) {
        const x = o.p.x + (o.kind === 'high' ? 9 : -9);
        fx.play('gleam', x, o.p.y - 1, { every: 3, layer: 'over' });
        fx.spray({ ...RISE, shape: 'dot', speed: [12, 40], up: [0, 20], grav: 90, size: [1, 1], jitter: 0 }, 2, x, o.p.y);
      }
      if (s.every(9) && letters.length > 0) { const o = letters[Math.floor(fx.rr(0, letters.length))]!; if (s.t > o.at) fx.play('gleam', o.p.x, o.p.y, { every: 3, layer: 'over' }); }
    }
    // ---- it all goes into the wand
    if (s.hit('fold')) glow(s, fx, tip.x, tip.y, 44, 44, LIGHT, s.at('into') - s.at('fold'), held(s, tip.x, tip.y));
    if (s.during('fold', 'into')) foldIn(s, fx, 40);
    // The lids are shut: here the old colours come back.
    if (s.hit('shut')) setHush(null, 1, true);
    if (s.hit('into')) {
      given(s, fx, { flash: false, light: '#ffe8f2' });
      for (let i = 0; i < 7; i++) fx.later(6 + i * 5, () => fx.spray(RISE, 1, hero.x + fx.rr(-30, 30), hero.y + fx.rr(-22, 10)));
    }
  },
  over(ctx, s, cx, cy) {
    const { fx } = s, out = s.at('out'), fold = s.at('fold'), shut = s.at('shut');
    // ---- the eye in the stone
    if (s.t < shut) {
      const k = s.t / out, look = s.t >= fold + 14 ? 7 : s.t >= fold ? 6 : k < 0.1 ? 0 : k < 0.18 ? 1 : k < 0.32 ? 2 : k < 0.52 ? 3 : k < 0.74 ? 4 : 5;
      const x0 = Math.round(s.corner.x + SIGN.x - cx), y0 = Math.round(s.corner.y + SIGN.y - cy);
      if (s.t < fold + 14) for (const c of s.signs.cells) if (c.y < 5 || c.y > 18) { ctx.fillStyle = s.t % 40 < 20 || s.calm ? M : L; ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1); }
      fx.cell(ctx, 'gift:eye', look, s.corner.x + SIGN.x + SIGN.w / 2, s.corner.y + SIGN.y + SIGN.h / 2, 0, 0, cx, cy);
    }
    if (inside(s)) {
      // ---- the writing
      while (laid < letters.length && letters[laid]!.at <= s.t) {
        const o = letters[laid++]!, img = fxImage(o.id, o.frame);
        if (img) sheet!.drawImage(img, Math.round(o.p.x - cx - 2), Math.round(o.p.y - cy - 2));
      }
      const gone = s.part('fold', 'shut');
      if (gone < 0.6) {
        ctx.drawImage(sheet!.canvas, 0, 0);
        // (Each is white in the moment it is found.)
        for (let i = laid - 1; i >= 0 && s.t - letters[i]!.at < 9; i--) { const img = fxImage('gift:letter', letters[i]!.frame + 8); if (img) ctx.drawImage(img, Math.round(letters[i]!.p.x - cx - 2), Math.round(letters[i]!.p.y - cy - 2)); }
      }
      const fade = (o: Seen): number => (s.t >= fold ? Math.floor(gone * 7) : s.calm ? 0 : Math.max(0, 4 - ((s.t - o.at) >> 1)));
      for (const o of steps) if (s.t >= o.at) fx.cell(ctx, o.id, o.frame, o.p.x, o.p.y, 0, fade(o), cx, cy);
      for (const o of sleepers) if (s.t >= o.at) fx.cell(ctx, o.id, 0, o.p.x, o.p.y, 0, fade(o), cx, cy);
      for (const o of figures) {
        if (s.t < o.at) continue;
        const n = doing(s, o.kind);
        if (o.kind === 'high') fx.cell(ctx, 'gift:ladder', 0, o.p.x - 1, o.p.y + 18, 0, fade(o), cx, cy);
        fx.cell(ctx, o.kind === 'light' ? 'gift:bearer' : o.kind === 'high' ? 'gift:maker_r' : 'gift:maker', n, o.p.x, o.p.y - (s.t >= fold ? Math.round(gone * 8) : 0), 0, fade(o), cx, cy);
      }
      // ---- and in himself
      if (s.t > s.at('sweep') + 14 && s.t < fold) fx.cell(ctx, 'gift:heart', s.t % 44 < 8 || (s.t % 44 > 13 && s.t % 44 < 20) ? 1 : 0, s.hero.x, s.hero.y - 5, 0, 0, cx, cy);
      if (s.t >= fold) for (const c of crumbs) {
        const k = (s.t - fold) / (shut - fold) * 1.5 - c.late * 0.5;
        if (k < 0 || k >= 1) continue;
        const q = k * k, bow = Math.sin(k * Math.PI) * c.side * 40;
        ctx.fillStyle = k < 0.4 ? L : W;
        ctx.fillRect(Math.round(c.p.x + (s.tip.x - c.p.x) * q + bow * 0.5 - cx), Math.round(c.p.y + (s.tip.y - c.p.y) * q - Math.abs(bow) * 0.6 - cy), k < 0.7 ? 2 : 1, k < 0.7 ? 2 : 1);
      }
    }
    drawLids(ctx, s, lids(s), cy);
  },
});
