// Pictures that came with the rebuilt overworld: ledges, brush, the beacon,
// Rook's boat, turned earth, the cork vest and the keepsakes.

import { groundShadow, rim } from './creatures';
import { darken, hash, lighten, type Pal, type Pix } from './draw';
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
  _rock: { top: '#aaa69a', light: '#cfcabb', face: '#7f7a70', faceD: '#5a564f', faceL: '#99958b' },
  _ash: { top: '#5a5562', light: '#7d7787', face: '#36313b', faceD: '#231f28', faceL: '#4a4550' },
  _marble: { top: '#d9d4ea', light: '#ffffff', face: '#a99cc4', faceD: '#74688f', faceL: '#c8bedd' },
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
def('obstacle:brush', 3, (p, f) => {
  const g = '#a9cf5e', gl = '#dcee92', gd = '#5f9442', stem = '#7fae4a';
  const frond = (x: number, y: number, dx: number, len: number, up: number): void => {
    let px = x;
    let py = y;
    for (let i = 0; i <= len; i++) {
      const k = i / len;
      px = x + dx * i;
      py = y - up * Math.sin(k * 2.1);
      const w = k < 0.2 ? 1 : Math.round(3 * (1 - k) + 1);
      p.rect(px, py, 1, 1 + w, i % 2 ? g : gd);
      if (i % 2) p.px(px, py - 1, gl);
      p.px(px, py, k > 0.8 ? gl : stem);
    }
    p.px(px, py + 1, gl);
  };
  const s = f === 1 ? 0 : f === 2 ? -0.08 : 0.08;
  frond(8, 13, -0.75 + s, 9, 8 + (f === 1 ? 1 : 0));
  frond(8, 13, 0.75 + s, 9, 8);
  frond(8, 14, -0.95 + s, 7, 3.5);
  frond(8, 14, 0.95 + s, 7, 3.5);
  frond(8, 13, 0.12 + s * 2, 6, 12 + (f === 1 ? 0 : 1));
  // a few pale heads of flowers on top
  for (const [x, y] of [[4, 5], [11, 4]] as const) { p.px(x + (f === 2 ? -1 : 0), y, '#fffbe6'); p.px(x + 1 + (f === 2 ? -1 : 0), y, '#f6e27a'); }
}, 16, 16, true, (p) => groundShadow(p, 8, 7));
def('gate:stubble', 3, (p, f) => {
  for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(hash(i, f, 61) * 14), y = 3 + Math.floor(hash(i, f, 62) * 11); p.px(x, y, '#7fae4a'); if (i % 3 === 0) p.px(x + 1, y - 1, '#c6dc82'); }
}, 16, 16, false);
def('gate:scorch', 3, (p, f) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5 + hash(f, 1, 63) * 3 - 1.5, (y - 8) * 1.2) + hash(x >> 1, y >> 1, 64 + f) * 3.4;
    if (d < 5.5) p.px(x, y, hash(x, y, 65) < 0.4 ? 'rgba(31,24,28,0.62)' : 'rgba(48,38,38,0.5)');
    else if (d < 8 && (x + y) % 2 === 0) p.px(x, y, 'rgba(48,38,38,0.4)');
  }
  for (let i = 0; i < 5; i++) p.px(2 + hash(i, f, 66) * 12, 3 + hash(i, f, 67) * 10, i % 2 ? '#b9b3ae' : '#8a8280');
  p.line(4, 10, 8, 9, '#2b2226'); p.line(9, 5, 11, 6, '#2b2226');
}, 16, 16, false);

// ---------------------------------------------------------------- mist
def('mist:puff', 2, (p, f) => {
  // One soft roll of mist, thin at its rim, with a curl of paler air in it.
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
    const u = (x - 11.5) / 11.5, v = (y - 8) / 7.6, d = u * u + v * v + (hash(x >> 1, y >> 1, 71 + f) - 0.5) * 0.18;
    if (d > 1) continue;
    const a = Math.min(0.94, (1 - d) * 1.7);
    p.px(x, y, v > 0.35 ? `rgba(176,196,206,${a.toFixed(2)})` : v > -0.2 ? `rgba(212,226,228,${a.toFixed(2)})` : `rgba(240,248,244,${a.toFixed(2)})`);
  }
  const c = 'rgba(150,186,176,0.75)';
  for (const [x, y] of f ? [[7, 9], [8, 10], [9, 10], [10, 10], [11, 9], [12, 8], [12, 7], [11, 6], [10, 6], [9, 7]] : [[9, 6], [10, 5], [11, 5], [12, 5], [13, 6], [14, 7], [15, 8], [16, 8], [17, 8]]) p.px(x!, y!, c);
}, 24, 16, false);
def('mist:wisp', 1, (p) => {
  const c = 'rgba(196,232,208,0.95)', e = 'rgba(232,246,236,0.7)';
  for (let x = 0; x < 13; x++) p.px(x, 5 + Math.round(Math.sin(x * 0.55) * 1.3), x < 3 ? e : c);
  for (const [x, y] of [[13, 3], [13, 2], [12, 1], [11, 1], [10, 2], [10, 3]] as const) p.px(x, y, c);
}, 16, 8, false);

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
def('boat', 3, (p, f) => {
  const w = '#b58a5a', wd = '#6b4a2f', wl = '#dcb888';
  p.poly([1, 9, 23, 9, 20, 15, 4, 15], w); p.rect(1, 8, 22, 1, wl); p.rect(3, 12, 18, 1, wd); p.rect(5, 14, 14, 1, wd); p.rect(1, 9, 22, 1, wd);
  p.rect(0, 7, 2, 2, w); p.rect(22, 7, 2, 2, w);
  if (f === 2) { p.rect(8, 9, 2, 3, wl); p.rect(14, 9, 2, 3, wl); return; }
  // a small boy in an oilskin too big for him, waving
  p.rect(9, 5, 6, 5, '#e0b040'); p.rect(9, 5, 1, 5, '#f6d76a'); p.rect(14, 6, 1, 4, '#a8842f');
  p.rect(9, 1, 5, 4, '#f0c8a0'); p.rect(9, 0, 5, 2, '#7a4a2a'); p.rect(8, 1, 1, 3, '#7a4a2a'); p.px(10, 3, '#1f1a24'); p.px(13, 3, '#1f1a24'); p.px(12, 4, '#8a4030');
  if (f === 0) { p.line(15, 6, 18, 2, '#e0b040'); p.px(18, 1, '#f0c8a0'); } else { p.line(15, 6, 19, 5, '#e0b040'); p.px(20, 4, '#f0c8a0'); }
}, 24, 16, true, (p) => { for (let x = 2; x < 22; x++) if (x % 5 < 3) p.px(x, 15, '#abdcd8'); });

// ---------------------------------------------------------------- turned earth, blink marks
def('dig', 2, (p, f) => {
  const e = '#8f6a42', d = '#5f452e', l = '#b9905c';
  if (f === 0) {
    // four crumbs and a soft hump: easy to miss
    p.ell(8, 9, 4.6, 2.4, e); p.rect(5, 8, 5, 1, l); p.px(6, 7, l);
    for (const [x, y] of [[3, 7], [12, 8], [4, 12], [11, 12]] as const) p.px(x, y, d);
    for (const [x, y] of [[6, 10], [9, 9], [10, 11]] as const) p.px(x, y, d);
  } else {
    p.ell(8, 9, 5, 3, e); p.ell(8, 9.4, 3.8, 2, '#3a2a20'); p.rect(5, 7, 5, 1, l);
    for (const [x, y] of [[2, 7], [13, 7], [3, 13], [12, 13], [14, 10]] as const) p.rect(x, y, 2, 1, e);
  }
}, 16, 16, false);
def('blinkmark', 4, (p, f) => {
  const ink = ['#1f8fa8', '#4fe0f0', '#e0ffff', '#4fe0f0'][f]!;
  for (let i = 0; i <= 5; i++) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) p.px(7.5 + sx * i, 8 + sy * (5 - i), ink);
  p.rect(7, 7, 2, 2, f === 2 ? '#ffffff' : ink);
}, 16, 16, false);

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
  half_kite: ['....yy....', '...yyyk...', '..yyyyk...', '.yykyyk...', 'yyyyyyk...', '.yyyyyk...', '..ykkkk...', '...yyyk...', '....yyk...', '.....yP...', '.......P..'],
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
