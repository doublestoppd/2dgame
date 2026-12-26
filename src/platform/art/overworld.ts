// Pictures that came with the rebuilt overworld: ledges, brush, the beacon,
// Rook's boat, turned earth, the cork vest and the keepsakes.

import { groundShadow, rim } from './creatures';
import { K, Pix, darken, hash, lighten, type Pal } from './draw';
import { growth } from './growth';
import { OBJECTS } from './objects';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

type Paint = (p: Pix, f: number) => void;
function def(id: string, frames: number, paint: Paint, w = 16, h = 16, outline = true, post?: Paint): void {
  OBJECTS[id] = { w, h, frames, paint: (p, f) => { paint(p, f); if (outline) rim(p); post?.(p, f); } };
}

// ---------------------------------------------------------------- ledges
// A knee-high step: turf hangs over the edge, a short earth face, and shade on
// the lower ground. The whole step sits in one tile so that it never reads as a
// cliff. On bare rock, ash and marble the renderer picks the step of that stone.
interface Step { top: string; light: string; face: string; faceD: string; faceL: string }
const SHADE = 'rgba(31,26,36,0.32)';
const south = (c: Step): ((p: Pix, f: number, v?: number) => void) => (p, _f, v = 0) => {
  for (let x = 0; x < 16; x++) {
    const lip = 5 + (hash(x >> 1, v, 11) < 0.45 ? 1 : 0);
    p.rect(x, 3, 1, lip - 3, c.top);
    p.px(x, 2, hash(x, v, 12) < 0.6 ? c.light : c.top);
    p.px(x, lip, darken(c.top, 0.45));
    p.rect(x, lip + 1, 1, 10 - lip, hash(x, v, 13) < 0.25 ? c.faceL : c.face);
    p.rect(x, 10, 1, 2, c.faceD);
    p.px(x, 12, darken(c.faceD, 0.4));
    p.px(x, 13, SHADE);
    if ((x + v) % 2 === 0) p.px(x, 14, SHADE);
  }
  for (const x of v ? [2, 9, 13] : [4, 7, 12]) { p.rect(x, 8, 2, 1, c.faceD); p.px(x, 7, lighten(c.faceL, 0.2)); }
};
const side = (c: Step, flip: boolean) => (p: Pix, _f: number, v = 0): void => {
  // the high ground is on the right; it drops to the left
  for (let y = 0; y < 16; y++) {
    const n = hash(y >> 1, v, 21) < 0.45 ? 1 : 0;
    p.rect(9 - n, y, 3 + n, 1, c.top);
    p.px(12, y, hash(y, v, 22) < 0.6 ? c.light : c.top);
    p.px(8 - n, y, darken(c.top, 0.45));
    p.rect(5, y, 3 - n, 1, hash(y, v, 23) < 0.25 ? c.face : c.faceD);
    p.px(4, y, darken(c.faceD, 0.4));
    p.px(3, y, SHADE);
    if ((y + v) % 2 === 0) p.px(2, y, SHADE);
  }
  if (flip) p.mirror();
};
const STEPS: Record<string, Step> = {
  '': { top: '#7fae5c', light: '#c2d98a', face: '#a5835c', faceD: '#6d5340', faceL: '#c9a878' },
};
for (const [stone, c] of Object.entries(STEPS)) {
  T[`ledge_s${stone}`] = south(c);
  T[`ledge_w${stone}`] = side(c, false);
  T[`ledge_e${stone}`] = side(c, true);
  for (const d of ['s', 'w', 'e']) TILE_VARIANTS[`ledge_${d}${stone}`] = 2;
}

// ---------------------------------------------------------------- brush
// Bracken grown over a path: broad, soft, pale leaves with the path showing
// between them, never still. Reeds are upright and dark, bushes are round and
// dark; this is neither, and one can see that it is only leaves.
// (Over several tiles it is one thicket: growth.ts, cut into tiles by src/platform/gates.ts.)
const one = (kind: string, seed: number, frames = 1): void => def(kind, frames, (p, f) => { const q = growth(kind, 1, 1, seed, f); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x + 4, y + 9)); }, 16, 16, false);
one('obstacle:brush', 3, 3);
one('gate:stubble', 3);
one('gate:scorch', 1);

// ---------------------------------------------------------------- mist
// A bank of fog is laid from three sizes of the same soft roll: round shoulders,
// lit from above, deep violet below, thinner in two steps to its rim. (Purple: no
// weather, a thing to be blown away. gates.ts sends lightning through it.)
const roll = (lobes: readonly (readonly [number, number, number])[], thick: number): Paint => (p) => {
  const low = Math.max(...lobes.map(([, y, r]) => y + r)), top = Math.min(...lobes.map(([, y, r]) => y - r));
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    let deep = -1, lit = 0;
    for (const [cx, cy, r] of lobes) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.25, d = r - Math.hypot(dx, dy);
      if (d > deep) { deep = d; lit = -(dx * 0.5 + dy * 0.85) / r; }
    }
    if (deep < 0) continue;
    const a = (deep < 1.2 ? 0.2 : deep < 2.6 ? 0.45 : 0.7) * thick, k = (y - top) / (low - top);
    const c = lit > 0.42 && deep < 4.5 ? '176,142,226' : k > 0.74 ? '88,60,142' : k > 0.5 ? '112,80,170' : '136,100,192';
    p.px(x, y, `rgba(${c},${a.toFixed(2)})`);
  }
};
def('mist:bank', 2, (p, f) => roll(f ? [[9, 14, 7], [18, 9, 8.5], [28, 12, 8], [35, 15, 5], [20, 15, 7]] : [[7, 15, 5.5], [14, 11, 8], [24, 8, 7.5], [32, 13, 7.5], [22, 15, 7]], 1)(p, f), 40, 22, false);
def('mist:puff', 2, (p, f) => roll(f ? [[7, 9, 6], [14, 7, 6.5], [19, 10, 4.5]] : [[5, 10, 4.5], [11, 7, 6.5], [18, 9, 5.5]], 0.85)(p, f), 24, 16, false);
def('mist:shred', 2, (p, f) => roll(f ? [[4, 5, 3], [9, 4, 3.6], [13, 5, 2.6]] : [[5, 4, 3.6], [10, 5, 3]], 0.6)(p, f), 16, 9, false);
/** The slow turn of air in a bank: long, thin and nearly white, with a breath of shade under it. */
def('mist:curl', 2, (p, f) => {
  const pts: [number, number][] = f ? [[0, 6], [1, 5], [2, 4], [3, 4], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 4], [10, 4], [11, 5], [12, 5], [13, 5], [14, 5], [15, 4], [16, 3], [16, 2], [15, 1], [14, 1], [13, 2]] : [[0, 3], [1, 3], [2, 4], [3, 4], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 4], [10, 4], [11, 3], [12, 2], [12, 1], [11, 0], [10, 0], [9, 1], [9, 2]];
  for (const [x, y] of pts) p.px(x, y + 1, 'rgba(70,44,120,0.5)');
  for (const [x, y] of pts) p.px(x, y, 'rgba(204,176,240,0.85)');
}, 18, 8, false);
def('mist:wisp', 1, (p) => {
  for (let x = 0; x < 20; x++) { const y = 3 + Math.round(Math.sin(x * 0.42) * 1.2); p.px(x, y, `rgba(206,176,244,${x < 3 || x > 16 ? 0.35 : 0.7})`); if (x > 3 && x < 14) p.px(x, y + 1, 'rgba(122,86,182,0.45)'); }
}, 20, 7, false);

// ---------------------------------------------------------------- beacon
def('beacon', 3, (p, f) => {
  const s = '#99958b', sd = '#5e5a55', sl = '#d2c8b4';
  p.poly([4, 15, 5, 10, 11, 10, 12, 15], s); p.rect(5, 10, 1, 5, sl); p.rect(10, 11, 2, 4, sd);
  p.rect(1, 7, 14, 3, '#5e5c6a'); p.rect(1, 7, 14, 1, '#a8a6b4'); p.rect(2, 9, 12, 1, '#33313b'); p.rect(3, 10, 10, 1, '#33313b');
  if (f === 0) { p.rect(3, 6, 10, 1, '#26242e'); p.px(5, 5, '#3a3440'); p.px(8, 5, '#3a3440'); p.px(9, 4, 'rgba(180,180,190,0.6)'); p.px(8, 2, 'rgba(180,180,190,0.45)'); p.px(9, 0, 'rgba(180,180,190,0.3)'); return; }
  const t = f === 1 ? 1 : -1;
  p.poly([2, 7, 3, 3, 6, 4, 8 + t, 0, 11, 3, 13, 2, 14, 7], '#e4572e');
  p.poly([4, 7, 5, 4, 8, 2 - t * 0.5, 11, 4, 12, 7], '#f1a64e');
  p.poly([6, 7, 7, 5, 8 - t, 3, 10, 7], '#f9d77a');
}, 16, 16, true, (p) => groundShadow(p, 8, 6));

// ---------------------------------------------------------------- Rook's boat
// (Of one family with the rowing boats in the harbour: seen from the side and a little above.)
def('boat', 3, (p, f) => {
  const W = ['#4f3622', '#6b4a2f', '#8f6a42', '#b58a5a', '#d9b684'] as const, home = f === 2;
  for (let x = 0; x < 24; x++) {
    const u = (x + 0.5 - 12) / 12, top = 6 - Math.round(2.2 * u ** 4), low = Math.round(14.6 - 6.2 * Math.abs(u) ** 3.2), rim = top + 4 - Math.round(1.6 * u * u);
    for (let y = top; y <= low; y++) p.px(x, y, y === top ? W[3] : y < rim ? (y === top + 1 ? '#3a2a20' : '#5a4230') : y === rim ? W[4] : y === rim + 1 ? W[3] : y === low ? W[0] : (y - rim) % 3 === 0 || x > 19 ? W[1] : W[2]);
  }
  p.rect(5, 7, 2, 2, W[3]); p.rect(5, 7, 2, 1, W[4]); p.rect(16, 7, 2, 2, W[3]); p.rect(16, 7, 2, 1, W[4]);
  if (home) { p.line(3, 6, 14, 9, '#d9ccb0'); p.line(3, 7, 14, 10, '#8f7f66'); p.rect(14, 8, 3, 2, '#d9ccb0'); p.rect(19, 6, 3, 2, '#e0b040'); p.px(19, 6, '#f6d76a'); return; }
  // a small boy in an oilskin too big for him, waving
  p.rect(9, 5, 6, 5, '#e0b040'); p.rect(9, 5, 1, 5, '#f6d76a'); p.rect(14, 6, 1, 4, '#a8842f');
  p.rect(9, 1, 5, 4, '#f0c8a0'); p.rect(9, 0, 5, 2, '#7a4a2a'); p.rect(8, 1, 1, 3, '#7a4a2a'); p.px(10, 3, '#1f1a24'); p.px(13, 3, '#1f1a24'); p.px(12, 4, '#8a4030');
  if (f === 0) { p.line(15, 6, 18, 2, '#e0b040'); p.px(18, 1, '#f0c8a0'); } else { p.line(15, 6, 19, 5, '#e0b040'); p.px(20, 4, '#f0c8a0'); }
}, 24, 16, true, (p) => { for (let x = 2; x < 22; x++) if (x % 5 < 3) p.px(x, 15, '#abdcd8'); });

// ---------------------------------------------------------------- turned earth, blink marks
// Freshly turned earth: a low round heap, dark where it is damp, dry crumbs thrown
// to one side, a bent blade on top. Frame 1 is the hole when it has been dug out.
// (light, middle, dark, deepest, blade), by the ground it lies on.
const SOIL: Record<string, readonly [string, string, string, string, string]> = {
  dig: ['#a97f50', '#7f5b39', '#5a3f29', '#3b291d', '#a9d06a'],
  'dig:sand': ['#d9a765', '#b07f48', '#865c36', '#603f28', '#c9b45e'],
  'dig:snow': ['#a89684', '#7d6a5c', '#5a4a42', '#3f332f', '#ffffff'],
  'dig:ash': ['#8a8088', '#5f5560', '#423a45', '#2b252f', '#d98a4a'],
  'dig:mud': ['#8a7050', '#614a35', '#443325', '#2d2119', '#8fa35a'],
  'dig:rock': ['#a5947c', '#7b6b58', '#574a3e', '#3a312b', '#8cb862'],
  'dig:veil': ['#d3b3e2', '#9a76b4', '#46305c', '#1f1430', '#65d7d4'],
};
for (const [id, [l, m, d, k, blade]] of Object.entries(SOIL)) {
  def(id, 2, (p, f) => {
    const rows = f === 0
      ? ['......ll.....', '....lllmm....', '..lllmmmmd...', '.lmmmdkkmmd..', '.mmddkkkkmdd.', '..ddkkkddddk.', '...kkkkkkkk..']
      : ['...mlllmm....', '..lmddddmmd..', '.lmdkkkkkdmd.', '.mdkkkkkkkdd.', '.mmdkkkkkddl.', '..mmddddmmll.', '...ddmmmdd...'];
    p.stamp(rows, { l, m, d, k }, 1, 5);
    // crumbs, thrown to the right and up: never in a row under it
    for (const [x, y, c] of f === 0 ? [[13, 7, m], [14, 10, d], [1, 7, d], [12, 5, d]] as const : [[13, 5, m], [15, 8, d], [14, 12, m], [1, 5, d], [11, 3, m]] as const) p.px(x, y, c);
    if (id === 'dig:snow') for (const [x, y] of [[4, 6], [8, 5], [3, 8], [12, 9], [13, 12]] as const) p.px(x, y, '#ffffff');
    if (f === 0) { p.px(9, 5, blade); p.px(9, 4, blade); p.px(10, 3, blade); p.px(11, 3, blade); p.px(10, 6, d); }
    // the shade it throws, down and to the right
    for (const [x, y, w] of [[5, 12, 8], [13, 11, 1]] as const) for (let i = 0; i < w; i++) if (p.get(x + i, y) == null) p.px(x + i, y, SHADE);
  }, 16, 16, false);
}
// On paving: two flags have been lifted out and laid down again askew; between them and round them lies dark earth.
def('dig:stone', 2, (p, f) => {
  const [h, l, m, d, k] = ['#e2dccb', '#c2bbaa', '#a49d90', '#66615b', '#2b2019'];
  // the bed they came out of, square like the paving
  p.rect(2, 4, 12, 10, k); p.rect(1, 6, 1, 6, k); p.rect(14, 5, 1, 7, k); p.rect(3, 6, 10, 7, '#4a3324'); p.rect(4, 8, 8, 4, '#5f422c');
  for (const [x, y, c] of [[6, 7, '#7f5b39'], [8, 10, '#7f5b39'], [10, 12, '#6d4c32'], [5, 12, '#6d4c32'], [12, 7, '#6d4c32']] as const) p.rect(x, y, 2, 1, c);
  const flag = (x: number, y: number, w: number, n: number, slip: number): void => {
    // seen from above and a little from the front, one side propped up
    for (let i = 0; i < w; i++) { const t = y + Math.round((i / w) * slip); p.rect(x + i, t, 1, n, i === 0 ? l : m); p.px(x + i, t, h); p.rect(x + i, t + n, 1, 2, d); p.px(x + i, t + n + 2, '#1c1410'); }
    p.px(x + w - 1, y + slip + 1, l); p.px(x + (w >> 1), y + (slip >> 1) + 2, d); p.px(x + (w >> 1) + 1, y + (slip >> 1) + 3, d);
  };
  if (f === 0) { flag(1, 3, 6, 5, 2); flag(9, 8, 6, 4, -2); } else { p.rect(4, 7, 8, 5, '#1a1210'); p.rect(4, 7, 8, 1, '#0f0a0a'); flag(0, 2, 5, 4, 1); flag(11, 10, 5, 3, -1); }
  p.px(0, 13, '#7f5b39'); p.px(8, 14, '#7f5b39'); p.px(15, 6, '#5a3f29');
}, 16, 16, false);

// ---------------------------------------------------------------- the toll pole of K6, standing open
/** Red and white, from its pivot on the post up over two more tiles; (x, y) counts from the upper left corner of the topmost. */
const pole = (oy: number): Paint => (p) => {
  const R = '#c4493e', RL = '#e0735a', RD = '#8f2f33', W = '#f4efd0', WL = '#ffffff', WD = '#c9bca1';
  for (let y = 3; y < 48; y++) {
    const x = Math.round(14.5 - ((y - 3) / 37) * 6.5), red = Math.floor((y - 3) / 5) % 2 === 0;
    p.px(x - 1, y - oy, K); p.px(x + 3, y - oy, K);
    p.px(x, y - oy, red ? RL : WL); p.px(x + 1, y - oy, red ? R : W); p.px(x + 2, y - oy, red ? RD : WD);
  }
  if (oy === 0) p.rect(13, 2, 4, 1, K);
};
T.toll_pole_0 = (p, f) => { pole(0)(p, f); };
T.toll_pole_1 = (p, f) => { pole(16)(p, f); };
const post: Paint = (p) => { p.rect(5, 4, 5, 11, '#8a6440'); p.rect(5, 4, 1, 11, '#c49a68'); p.rect(9, 4, 1, 11, '#5a3f28'); p.px(7, 8, '#5a3f28'); p.px(7, 9, '#5a3f28'); };
T.toll_post = (p) => {
  post(p, 0); p.outline();
  // the pole goes through the post; its short end carries a stone
  const q = new Pix(16, 16); pole(32)(q, 0);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
  p.ell(7.5, 6.5, 1.6, 1.6, '#5e5c6a'); p.px(7, 6, '#a8a6b4');
  p.rect(2, 9, 6, 5, '#7f7b72'); p.rect(2, 9, 6, 1, '#c9c4b4'); p.rect(2, 9, 1, 5, '#a8a499'); p.rect(3, 13, 5, 1, '#5a564f'); p.rect(1, 9, 1, 5, K); p.rect(2, 14, 6, 1, K); p.rect(2, 8, 5, 1, K);
  p.rect(6, 15, 7, 1, SHADE);
};
T.toll_fork = (p) => {
  post(p, 0); p.rect(3, 1, 2, 5, '#a8a6b4'); p.rect(10, 1, 2, 5, '#5e5c6a'); p.rect(3, 5, 9, 2, '#8a8896'); p.rect(3, 5, 9, 1, '#a8a6b4'); p.rect(5, 1, 5, 4, null);
  p.outline(); p.rect(6, 15, 7, 1, SHADE);
};

// ---------------------------------------------------------------- small pictures
const P: Pal = {
  k: '#1f1a24', w: '#ffffff', p: '#f4efd0', P: '#c9bca1', n: '#8f6a42', N: '#d2a877', m: '#6b4a2f', g: '#e0c070', l: '#f8e6a0', d: '#a8842f',
  r: '#c4493e', R: '#f1a6b4', D: '#8c2f3a', b: '#4a8db5', B: '#abdcd8', c: '#284b73', e: '#4f9a52', E: '#a5dc84', G: '#2f6b45', o: '#f1a64e', y: '#f9d77a',
  i: '#5e5c6a', I: '#a8a6b4', s: '#99958b', S: '#d8d2c4', v: '#74538e', V: '#b07fd0',
};
function small(id: string, rows: string[], after?: Paint): void {
  const w = Math.max(...rows.map((r) => r.length));
  def(id, 1, (p, f) => { p.stamp(rows, P, Math.floor((16 - w) / 2), Math.floor((16 - rows.length) / 2)); after?.(p, f); });
}
small('icon:item_cork_vest', [
  '.rr....rr.',
  '.rr....rr.',
  'NNrr..rrNN',
  'NnNrrrrNnN',
  'nNnNrrNnNn',
  'rrrrrrrrrr',
  'NnNnrrnNnN',
  'nNnNrrNnNn',
  'rrrrllrrrr',
  'NnNnrrnNnN',
  'nNnNrrNnNn',
  '.mmmrrmmm.',
]);
const keep: Record<string, string[]> = {
  spoon: ['.......NN.', '......NNNn', '......NNnn', '.......nn.', '......Nn..', '.....Nn...', '....Nn....', '..NNn.....', '.NnNn.....', '.nNn......', '..n.......'],
  bracelet: ['...eEEe...', '..E.ee.E..', '.e......e.', 'eE......Ee', 'E........E', 'eE......Ee', '.e......e.', '..EGeeGE..', '...eEEe...'],
  cup: ['bBBBBBBb..', 'bbbbbbbb..', 'bBbwbbbbbb', 'bBwbbbcb.b', 'bBbwbbcb.b', 'bBwbwbcbbb', 'bBbbbwcb..', '.bbbbcc...', '..cccc....'],
  top: ['....n.....', '....N.....', '..rrrrrr..', '.rRRrrrrD.', 'yyyyyyyyyo', '.bBBbbbbc.', '..bBbbbc..', '...ggdd...', '....gd....', '....k.....'],
  kite_tail: ['P.........', '.P.rr.....', '..PrRr....', '..r.P.bb..', '.....PbB..', '...b.b.P..', '....ee..P.', '....eEeP..', '.....P.yy.', '....P..yoy', '...P......'],
  comb: ['ppppppppp.', 'pPPPPPPPPp', 'pppppppppp', 'p.pp...ppp', 'p.pp...p.p', 'p.pp...p.p', 'P.PP...P.P'],
  boot: ['..eEEee...', '..eEeee...', '..eEeeG...', '..eEeeG...', '..eEeeG...', '..eEeeee..', '..eEeeeeee', '..eeeeeeeG', '..GGGGGGGG', '..kk..kkkk'],
  half_kite: ['....yy....', '...yyyy...', '..yyyy....', '.yykyyy...', 'yyyyykNNn.', '.yyyyyy...', '..ykky....', '...yyyy...', '....yy....', '.....yP...', '....P..P..', '.....PP...'],
  fish_wheels: ['...NNNN...', '.NNNNNNn.n', 'NNkNNnNnnn', 'NNNNNNNnnn', '.nNNNnnn.n', '..nnnnn...', '.ii...ii..', '.iI...iI..', '.ii...ii..'],
  key: ['.rr.......', 'rRrlgg....', '.rlg..g...', 'r..g..g...', '...gggg...', '......lg..', '.......lg.', '......gglg', '.......g.g'],
  mitten: ['...eEee...', '..eEeeee..', '..eEeeee..', '.eeEeeee..', 'eEeeEeee..', 'eeeeeeEe..', '.eeeeeee..', '..ppppp...', '..PpPpP...', '..ppppp...'],
  mirror: ['..gggg....', '.gBBBwg...', 'gBBBwBBg..', 'gBBwBBbg..', 'gBwBBBbg..', '.gBBbbg...', '..gggdg...', '.....ggd..', '......ggd.', '.......dd.'],
  nightcap: ['......ww..', '.....wwP..', '...rrwP...', '..rRr.....', '..bbbb....', '.wwwwww...', '.rRrrrrr..', 'bbbbbbbbb.', 'pppppppppp', 'PpPpPpPpPp'],
  marble: ['..BBBB..', '.BwwBBb.', 'BwwBeBbb', 'BwBeEbbb', 'BBeEebbb', 'BBGebbbc', '.BbbbbC.', '..bbcc..'],
  thimble: ['...IIII...', '..IwIiIi..', '..IIwIii..', '..IwIiIi..', '.IIIIiiii.', '.SSSSSSii.', '....r..r..', '...r....r.', '...r...r..', '....rrr...'],
  doll: ['..oooooo..', '.oNNNNNNo.', '.oNbNNkNo.', '.oNbNNNNo.', '..NNrrNN..', '...rrrr...', '.NrrRrrrN.', 'N.rrrrr..N', '..rrrrrr..', '..N....N..', '..k....k..'],
  shoe: ['..........', '.w.w......', '..wRR.....', '.RwRRR....', '.RRwRRR...', 'rRRRwRRRR.', 'rRRRRRRRRR', 'rrrrrrrrrr', 'mmm..mmmmm'],
  letter_blocks: ['.....NNNNN', '.....NbbNn', '.....NNbNn', '.....NbNNn', '.....Nbbbn', 'NNNNNnnnnn', 'NrNrNn....', 'NNrNNn....', 'NrrrNn....', 'nnnnnn....'],
  whistle: ['......r...', '.....r.r..', '.....r..r.', 'pppppprr..', 'pPkkppppp.', 'ppppppPkPp', '....pPPPPp', '....pppppp', '.....pppp.'],
  sunhat: ['...llll...', '..lggggg..', '..lgggggd.', '..rrrrrrr.', '.lggggggg.', 'llgggggg..', 'lggggggg..', '.dddddd...'],
  candle: ['....o.....', '...oyo....', '...yy.....', '....k.....', '...RRr....', '...RRr....', '...RRr....', '..RRRr....', '..RRRrr...', '.RRRRRrr..'],
  spectacles: ['k........k', 'k........k', '.k......k.', '.iiii.iiii', 'iBBwinBwBi', 'iBwBinwBBi', 'iBBBi.BBBi', '.iii...ii.', '.....N....'],
  dice: ['.....wwww.', '.....wkwwP', '.....wwwwP', '.....wwkwP', '.wwwwPPPP.', '.wwwwPwwww', '.wkwwPwkww', '.wwwwPwwww', '..PPPPwwww', '......PPPP'],
  song_sheet: ['pppppppp..', 'pkkkkkkpP.', 'ppkppkppP.', 'pkkkkkkpP.', 'pppsppspP.', 'pkkkkkkpP.', 'pkppkpppP.', 'pkkkkkkpP.', 'ppppppppP.', '.PPPPPPPP.'],
  seed_packet: ['NNNNNNNN', 'pppppppp', 'pppVVppp', 'ppVyyVpp', 'pppVVppp', 'pppEeppp', 'ppEeeppp', 'pppEpppp', 'PPPPPPPP'],
  bath_boat: ['....I.....', '...rI.....', '..rrI.kk..', '....I.oo..', '....IiiI..', 'IIIIIIIIII', 'iwIIIIIIi.', '.iIIIIii..', '..iiiiii..'],
  lunch_tin: ['...iiii...', '..i....i..', 'IIIIIIIIIi', 'IwbbbbbbIi', 'IbpppprbIi', 'IbppprrrIi', 'IbpppprbIi', 'IIIIIIIIIi', '.iiiiiiii.'],
  door_bell: ['.ii.......', 'i..iiii...', 'i..i..i...', '.ii...lg..', '.....lgggd', '....lggggd', '....lggggd', '...lgggggd', '...dddddd.', '.....kk...'],
  sand_picture: ['nnnnnnnnnn', 'nBBBBBBBBm', 'nBBBooBBBm', 'nBooooooBm', 'nrrrooooom', 'nrrrrrryym', 'nyyyrryyym', 'nyyyyyyyym', 'nmmmmmmmmm'],
  height_stick: ['...NNNn...', '...NNNn...', '...kkNn...', '...NNNn...', '...kNNn...', '...kkNn...', '...NNNn...', '...kkNn...', '...kNNn...', '...NNNn...', '...kkNn...', '...nnnn...'],
  medal: ['.rr....rr.', '.rrb..brr.', '..rrbbrr..', '...rrrr...', '..IIIIII..', '.IIwIIIIi.', '.IwIggIIi.', '.IIIggIIi.', '.IIIIIIii.', '..iiiiii..'],
  family_picture: ['gggggggggggg', 'gBBBBBByyBBd', 'gBoBnBmByBBd', 'gBNBNBNBoBpd', 'grrbbeevNrNd', 'grrbbeevvrrd', 'geebeeeennEd', 'gEEEEEEnnnEd', 'gddddddddddd'],
};
for (const [k, rows] of Object.entries(keep)) small(`keep:${k}`, rows, undefined);
