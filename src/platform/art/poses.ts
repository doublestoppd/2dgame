// Acting poses: what people DO in a scene, so that a line need not say it.
//
// Every pose is a 16x16 sprite of 8 frames in the order of `hum:*` and `dog`:
// down0 down1 up0 up1 left0 left1 right0 right1, i.e. facing * 2 + beat.
// Ids are the plain sprite's id plus ":<pose>":
//   hum:vaelkor:kneel look strike      hum:oswin:raise run fallen reach
//   hero:kneel back raise lift push         dog:sniff growl low still tumble paws paw away bark

import { LOOKS } from '../../game/data';
import { type Dir, DOG, HERO_LOOK, type Look, body, dogPal, groundShadow, rim } from './creatures';
import { sitBack } from './dog';
import { K, Pix, type SpriteDef, darken, lighten } from './draw';

const WOOD = '#8f6a42', TIP = '#65e0e8', TIPL = '#e3ffff';

/** Copy rows y0..y1 of `src`, moved by (dx,dy). */
function shift(p: Pix, src: Pix, y0: number, y1: number, dx: number, dy: number): void {
  for (let y = y0; y <= y1; y++) for (let x = 0; x < src.w; x++) { const c = src.get(x, y); if (c) p.px(x + dx, y + dy, c); }
}
function base(look: Look, dir: Dir, step = 0): Pix {
  const s = new Pix(16, 16);
  body(s, look, dir, step);
  return s;
}
function glow(p: Pix, x: number, y: number, on: boolean, c = TIP): void {
  if (!on) { p.px(x, y, '#5a6f7a'); return; }
  p.px(x, y, '#ffffff');
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (p.get(x + dx, y + dy) == null || p.get(x + dx, y + dy) === K) p.px(x + dx, y + dy, c);
}

type Beat = (p: Pix, dir: Dir, step: number) => ((p: Pix) => void) | void;
/** `paint` draws the figure facing down, up or LEFT; right is its mirror image. The returned hook runs after the outline. */
function pose(reg: Record<string, SpriteDef>, id: string, half: number, paint: Beat, outline = true): void {
  reg[id] = {
    w: 16, h: 16, frames: 8,
    paint: (p, frame) => {
      const d = Math.floor(frame / 2) % 4;
      const dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
      const post = paint(p, dir, frame % 2);
      if (outline) rim(p);
      if (half > 0) groundShadow(p, 8, half);
      post?.(p);
      if (d === 3) p.mirror();
    },
  };
}

const look = (id: string, fallback: Look = {}): Look => LOOKS[id] ?? fallback;

export function registerPoses(reg: Record<string, SpriteDef>): void {
  // ------------------------------------------------------------ Vaelkor
  // Down on one knee at the water's edge, bowed over it, one hand under the surface.
  pose(reg, 'hum:vaelkor:kneel', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir), arm = L.coat ?? '#74538e', glowC = L.skin ?? '#65e0e8', legs = L.legs ?? '#33233f';
    if (dir === 'side') {
      shift(p, s, 7, 12, 2, 2); // cape and torso settle
      p.rect(5, 13, 3, 2, legs); p.rect(5, 12, 3, 1, arm); p.rect(10, 14, 5, 1, '#231730'); // near knee, cape pooled behind
      shift(p, s, 0, 6, -1, 4); // the helm bows forward
      p.rect(3, 11, 3, 1, lighten(arm, 0.4)); p.px(2, 12, arm); p.px(2, 13, glowC); // the arm goes down into the water
      return (q) => { for (const x of step ? [0, 1, 4, 5] : [1, 3, 4]) q.px(x, 14, '#e3f6f0'); for (const x of step ? [1, 2, 3, 4] : [0, 2, 5]) q.px(x, 15, '#abdcd8'); };
    }
    if (dir === 'down') {
      shift(p, s, 7, 13, 0, 1); shift(p, s, 0, 6, 0, 3);
      p.rect(4, 13, 3, 2, arm); p.rect(4, 14, 3, 1, legs); p.rect(9, 14, 4, 1, legs);
      p.rect(8, 11, 1, 3, lighten(arm, 0.4)); p.px(8, 14, glowC);
      return (q) => { for (const x of step ? [6, 7, 9, 10] : [7, 9]) q.px(x, 14, '#e3f6f0'); for (const x of step ? [7, 8, 9] : [5, 6, 10, 11]) q.px(x, 15, '#abdcd8'); };
    }
    shift(p, s, 7, 14, 0, 1); shift(p, s, 0, 6, 0, 4); p.rect(2, 14, 12, 1, '#231730');
    return undefined;
  });
  // His own hand held up in front of him, the helm bent towards it.
  pose(reg, 'hum:vaelkor:look', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir), arm = L.coat ?? '#74538e', al = lighten(arm, 0.4), hand = L.skin ?? '#9a86c0', hl = lighten(hand, 0.55);
    shift(p, s, 7, 15, 0, 0);
    if (dir === 'up') { shift(p, s, 0, 6, 0, 1); p.rect(12, 8, 2, 2, arm); return undefined; }
    if (dir === 'side') {
      shift(p, s, 0, 6, -1, 1);
      p.rect(3, 11, 4, 2, arm); p.rect(3, 11, 4, 1, al); // forearm forward, palm up
      p.rect(1, 9, 2, 3, hand); p.px(1, 9, hl); p.px(2, 9, hl); p.px(0, step ? 10 : 8, hl); p.px(1, step ? 9 : 8, hl);
      return undefined;
    }
    shift(p, s, 0, 6, 0, 1);
    p.rect(3, 10, 3, 3, arm); p.rect(3, 12, 4, 1, al);
    p.rect(5, 9, 3, 3, hand); p.rect(5, 9, 3, 1, hl); p.px(8, step ? 10 : 11, hl); if (step) p.rect(5, 8, 3, 1, hl); else { p.px(5, 8, hl); p.px(7, 8, hl); }
    return undefined;
  });
  // Arm thrown out, light in the palm.
  pose(reg, 'hum:vaelkor:strike', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir, 1), arm = L.coat ?? '#74538e', al = lighten(arm, 0.4);
    shift(p, s, 0, 15, 0, 0);
    let x = 1, y = 9;
    if (dir === 'side') { p.rect(2, 9, 5, 2, arm); p.rect(2, 9, 5, 1, al); }
    else if (dir === 'down') { p.rect(3, 9, 2, 5, arm); p.rect(3, 9, 1, 5, al); x = 3; y = 14; }
    else { p.rect(12, 5, 2, 4, arm); p.rect(12, 5, 1, 4, al); x = 13; y = 4; }
    return (q) => { glow(q, x, y, true); if (step) for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1]] as const) q.px(x + i, y + j, TIPL); };
  });

  // ------------------------------------------------------------ Oswin
  const oswin = (): Look => ({ ...look('oswin', { species: 'wizard' }), emptyHanded: true });
  // The wand held high, sleeve fallen back. Beat 1 flares.
  pose(reg, 'hum:oswin:raise', 5, (p, dir, step) => {
    const L = oswin(), s = base(L, dir), robe = L.coat ?? '#3d4a8c', rl = lighten(robe, 0.3), skin = L.skin ?? '#e0b090';
    shift(p, s, 0, 15, dir === 'side' ? 1 : 0, 0);
    let x: number;
    if (dir === 'side') { p.rect(4, 9, 3, 2, robe); p.rect(2, 8, 3, 2, rl); p.px(1, 7, skin); p.px(1, 6, skin); p.rect(1, 3, 1, 3, WOOD); x = 1; }
    else if (dir === 'down') { p.rect(2, 8, 3, 2, rl); p.rect(1, 6, 2, 2, robe); p.px(1, 5, skin); p.rect(1, 2, 1, 3, WOOD); x = 1; }
    else { p.rect(11, 8, 3, 2, robe); p.rect(13, 6, 2, 2, robe); p.px(14, 5, skin); p.rect(14, 2, 1, 3, WOOD); x = 14; }
    return (q) => { glow(q, x, 1, true); if (step) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [2, 0], [-2, 0]] as const) if (q.get(x + i, 1 + j) == null) q.px(x + i, 1 + j, TIPL); };
  });
  // Running: head first, robe and hat flying behind, both feet working.
  pose(reg, 'hum:oswin:run', 6, (p, dir, step) => {
    const L = oswin(), s = base(L, dir, step), robe = L.coat ?? '#3d4a8c', rd = darken(robe, 0.3), rl = lighten(robe, 0.3), skin = L.skin ?? '#e0b090', shoe = '#4a3426';
    if (dir === 'side') {
      shift(p, s, 9 + step, 12, 1, 0);
      p.poly([6, 11, 12, 10, 15, step ? 12 : 11, 15, step ? 14 : 13, 10, 13, 5, 13], robe); p.rect(12, step ? 13 : 12, 3, 1, '#e0c070'); p.rect(8, 12, 4, 1, rd);
      if (step) { p.rect(3, 14, 3, 1, shoe); p.px(5, 13, skin); p.rect(11, 14, 3, 1, shoe); } else { p.rect(6, 14, 3, 1, shoe); p.px(9, 13, skin); }
      shift(p, s, 0, 8 + step, -1, step ? -1 : 0);
      p.rect(3, 10, 3, 1, rl); p.px(2, 10, skin); p.px(1, 9, WOOD); p.px(0, 8, WOOD);
      return (q) => glow(q, 0, 7, true);
    }
    const up = dir === 'up';
    shift(p, s, 9, 12, 0, 0); shift(p, s, 0, 8, 0, 0);
    p.rect(3, 12, 10, 2, robe); p.rect(3, 13, 10, 1, '#e0c070'); p.rect(step ? 9 : 4, 14, 3, 1, shoe); p.px(step ? 3 : 12, 13, null);
    const wx = up ? 13 : 2;
    p.rect(up ? 11 : 3, 8, 2, 2, rl); p.px(wx, 7 - step, skin); p.rect(wx, 4 - step, 1, 3, WOOD);
    return (q) => glow(q, wx, 3 - step, true);
  });
  // Flat on his back, head to the left, the hat rolled away, the wand by his open hand.
  const lying = (p: Pix, reach: number): void => {
    const L = oswin(), robe = L.coat ?? '#3d4a8c', skin = L.skin ?? '#e0b090', beard = L.hair ?? '#e8e8e8';
    const rd = darken(robe, 0.3), rl = lighten(robe, 0.3), bd = darken(beard, 0.2), g = '#e0c070';
    if (reach === 0) {
      p.stamp([
        '.bbbb...........',
        'bbsssbbrRRRr....',
        'bskssbBbrrrrrgo.',
        'bssssBBbbrrrrgoo',
        'bskssbBbrrrrrg..',
        '.bsssbbrdddddgoo',
        '..bb..dd....ddo.',
      ], { b: beard, B: bd, s: skin, k: K, r: robe, R: rl, d: rd, g, o: '#4a3426' }, 0, 7);
      p.px(2, 9, darken(skin, 0.35)); p.px(2, 11, darken(skin, 0.35)); // eyes shut
      p.rect(7, 13, 2, 1, robe); p.px(7, 14, skin); // an arm thrown out, open hand
      p.stamp(['....h.', '...hh.', '.hhhd.', 'hggghh'], { h: robe, d: rd, g }, 8, 2); // his hat
      return;
    }
    // propped on one elbow, the other arm held out with the wand
    const up = reach - 1;
    p.stamp([
      '...bbbb.........',
      '..bsssbb........',
      '..kskssb........',
      '..sssssbb.......',
      '..bbbbbbrr......',
      '...bBbbrRRrr....',
      '...bbbrrrrrrrrg.',
      '....brrrrrrrrrgo',
      '....sddddddddgoo',
    ], { b: beard, B: bd, s: skin, k: K, r: robe, R: rl, d: rd, g, o: '#4a3426' }, 2, 6);
    p.px(4, 8, skin); p.px(5, 8, K); p.px(7, 8, K); p.px(6, 8, skin);
    p.rect(3, 12 - up, 4, 1, rl); p.px(2, 12 - up, skin); p.px(1, 11 - up, WOOD); p.px(1, 10 - up, WOOD); p.px(0, 9 - up, WOOD);
  };
  pose(reg, 'hum:oswin:fallen', 0, (p) => { lying(p, 0); });
  pose(reg, 'hum:oswin:reach', 0, (p, _dir, step) => { lying(p, 1 + step); return (q) => glow(q, 0, 8 - step, true); });

  // ------------------------------------------------------------ the hero
  const hero = (): Look => LOOKS.hero ?? HERO_LOOK;
  // Dropped to one knee beside someone, bent over them, a hand held out.
  pose(reg, 'hero:kneel', 6, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      p.rect(5, 13, 3, 1, lighten(legs, 0.2)); p.rect(5, 14, 2, 1, shoe); p.rect(8, 14, 5, 1, legs); p.rect(12, 13, 2, 2, shoe); // front knee up, back shin on the ground
      for (let y = 9; y <= 11; y++) p.rect(6 + (y > 9 ? 1 : 0), y + 1, 5, 1, y === 11 ? darken(coat, 0.3) : coat);
      shift(p, s, 0, 8, -1, 3);
      p.rect(4, 12, 3, 1, cl); p.px(3, 12 + step, skin); p.px(2, 12 + step, skin);
      return undefined;
    }
    shift(p, s, 9, 11, 0, 2);
    p.rect(4, 13, 3, 1, lighten(legs, 0.2)); p.rect(4, 14, 3, 1, shoe); p.rect(9, 14, 4, 1, legs); p.px(12, 14, shoe);
    shift(p, s, 0, 8, 0, 3);
    if (dir === 'down') { p.rect(8, 12, 1, 2, cl); p.px(8, 14 - (step ? 0 : 1), skin); p.px(9, 14 - (step ? 0 : 1), skin); }
    return undefined;
  });
  // Recoiling: weight on the back foot, both hands up in front.
  pose(reg, 'hero:back', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      p.rect(10 + step, 13, 2, 1, legs); p.rect(10 + step, 14, 3, 1, shoe); p.px(6, 13, legs); p.px(5, 13, legs); p.rect(3, 14, 2, 1, shoe); p.px(4, 13, shoe);
      shift(p, s, 9, 12, 1, 0); shift(p, s, 0, 8, 3, 0);
      p.rect(4, 9, 3, 1, cl); p.rect(5, 11, 3, 1, coat); p.rect(3, 7 + step, 1, 2, skin); p.px(4, 11 - step, skin); p.px(4, 10 - step, skin);
      return undefined;
    }
    const oy = dir === 'down' ? -1 : 0;
    shift(p, s, 9, 12, 0, 0); shift(p, s, 0, 8, 0, oy);
    p.rect(4, 13, 2, 1, legs); p.rect(3, 14, 2, 1, shoe); p.rect(10, 13, 2, 1, legs); p.rect(11, 14 - step, 2, 1, shoe);
    p.px(4, 12, null); p.px(11, 12, null); p.px(4, 11, null); p.px(11, 11, null);
    p.rect(2, 8, 2, 2, cl); p.rect(12, 8, 2, 2, darken(coat, 0.3)); p.rect(1, 6 + step, 2, 2, skin); p.rect(13, 6 + (step ? 0 : 1), 2, 2, skin);
    return undefined;
  });
  // The wand raised as high as he can. Beat 0: the tip is dead. Beat 1: it is lit.
  pose(reg, 'hero:raise', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), skin = L.skin ?? '#f0c8a0';
    shift(p, s, 0, 15, dir === 'side' ? 1 : 0, 0);
    let x: number, y = 0;
    if (dir === 'side') { p.rect(4, 9, 4, 1, coat); p.rect(3, 8, 2, 1, cl); p.rect(2, 7, 1, 2, skin); p.px(1, 6, WOOD); p.px(1, 5, WOOD); p.px(0, 4, WOOD); p.px(0, 3, WOOD); x = 0; y = 2; }
    else if (dir === 'down') { p.rect(4, 9, 1, 4, null); p.rect(2, 8, 2, 2, cl); p.rect(1, 6, 1, 2, cl); p.px(1, 5, skin); p.rect(1, 2, 1, 3, WOOD); x = 1; y = 1; }
    else { p.rect(11, 10, 1, 3, null); p.rect(12, 8, 2, 2, coat); p.rect(14, 6, 1, 2, coat); p.px(14, 5, skin); p.rect(14, 2, 1, 3, WOOD); x = 14; y = 1; }
    return (q) => { glow(q, x, y, step === 1); if (step) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) if (q.get(x + i, y + j) == null) q.px(x + i, y + j, TIPL); };
  });
  // Against a stone: arms straight, head down between them, one leg braced far behind; the feet change places.
  pose(reg, 'hero:push', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), cd = darken(coat, 0.3), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      // legs: the near one under him, the far one stretched out
      p.rect(6 + step, 13, 2, 1, legs); p.rect(5 + step * 2, 14, 2, 1, shoe);
      p.rect(9 + step, 12, 2, 1, legs); p.rect(10 + step, 13, 2, 1, legs); p.rect(11 + step, 14, 2, 1, shoe);
      // the back slants into the push
      p.rect(5, 8, 5, 2, coat); p.rect(6, 10, 5, 2, coat); p.rect(7, 12, 4, 1, cd); p.rect(9, 9, 1, 3, cd);
      shift(p, s, 0, 7, -1, 1 + step);
      p.rect(2, 9, 5, 1, cl); p.rect(3, 11, 4, 1, coat); p.rect(0, 8, 2, 2, skin); p.rect(1, 10, 2, 2, skin);
      return undefined;
    }
    if (dir === 'up') {
      p.rect(5, 13 - step, 2, 1 + step, legs); p.rect(5, 14 - step, 2, 1, shoe); p.rect(9, 12 + step, 2, 1, legs); p.rect(9, 13 + step, 2, 1, shoe);
      shift(p, s, 7, 12, 0, 0); shift(p, s, 0, 7, 0, 1 - step);
      p.rect(2, 5, 2, 5, cl); p.rect(12, 5, 2, 5, cd); p.rect(2, 3, 2, 2, skin); p.rect(12, 3, 2, 2, skin); p.px(4, 11, null); p.px(11, 11, null);
      return undefined;
    }
    p.rect(5, 12 + step, 2, 1, legs); p.rect(5, 13 + step, 2, 1, shoe); p.rect(9, 13 - step, 2, 1, legs); p.rect(9, 14 - step, 2, 1, shoe);
    shift(p, s, 7, 11, 0, 0); shift(p, s, 0, 7, 0, 1 + step);
    p.rect(3, 9, 2, 4, cl); p.rect(11, 9, 2, 4, cd); p.rect(3, 13, 2, 2, skin); p.rect(11, 13, 2, 2, skin);
    return undefined;
  });
  // Both arms up, holding something over his head (the thing itself is drawn above him).
  pose(reg, 'hero:lift', 5, (p, _dir, step) => {
    const L = hero(), s = base(L, 'down'), coat = L.coat ?? '#2f6f8f', skin = L.skin ?? '#f0c8a0';
    shift(p, s, 0, 15, 0, 1);
    p.rect(4, 10, 1, 4, null); p.rect(11, 10, 1, 4, null);
    p.rect(2, 4, 1, 6, lighten(coat, 0.32)); p.px(3, 9, coat); p.px(3, 10, coat); p.rect(13, 4, 1, 6, darken(coat, 0.3)); p.px(12, 9, coat); p.px(12, 10, coat);
    p.rect(2, 2 - step, 2, 2 + step, skin); p.rect(12, 2 - step, 2, 2 + step, skin);
  });

  // ------------------------------------------------------------ the dog
  const pal = dogPal();
  const DP = pal;
  const st = (p: Pix, rows: string[], ox = 0, oy = 0): void => p.stamp(rows, DP, ox, oy);
  const HEAD_DOWN = DOG.down!.slice(2, 9), HEAD_UP = DOG.up!.slice(2, 9), HEAD_SIDE = DOG.side!.slice(3, 9).map((r, i) => (i < 5 ? r : r.slice(0, 7)));
  const SIT_SIDE = [
    '.....tcggTtt....',
    '.....tccttttt...',
    '.....tcctttttd..',
    '.....tct.ttttdd.',
    '.....tt.tttttdd.',
    '....ccc.cccctdt.',
  ];
  const sitSide = (p: Pix, tail: number): void => { st(p, SIT_SIDE, 0, 9); p.px(14, 13, DP.t!); p.px(15, 13 - tail, DP.c!); };
  const sitDown = (p: Pix): void => { st(p, DOG.sit!.slice(8), 0, 8); p.px(14, 12, DP.t!); p.px(15, 11, DP.t!); p.px(15, 10, DP.c!); };

  // Nose to the ground, tail up. Beat 1: the nose works.
  pose(reg, 'dog:sniff', 7, (p, dir, step) => {
    if (dir === 'side') {
      st(p, [
        step ? '.............c..' : '..............c.',
        '..............t.',
        '.......tttttttt.',
        '....eerTTtttttt.',
        '..TteeerttttttTd',
        '..tteeeetttttttd',
        '.tkteee..cctttdd',
        '.cctte...tt..tdd',
        step ? 'ncccc....tt..tt.' : '.cccc....tt..tt.',
        step ? '.ccc....cc..cc..' : 'nccc....cc..cc..',
      ], 0, 5);
      return undefined;
    }
    if (dir === 'down') {
      p.ball(8, 6.5, 4.5, 4, DP.t!, DP.d!, DP.T!); p.rect(7, 1, 1, 2, DP.t!); p.px(step ? 8 : 6, 0, DP.c!);
      p.rect(3, 13, 2, 2, DP.c!); p.rect(11, 13, 2, 2, DP.c!);
      st(p, HEAD_DOWN, 0, 6 + step);
      return undefined;
    }
    st(p, HEAD_UP, 0, 0); p.ball(8, 9, 5, 4.6, DP.t!, DP.d!, DP.T!); p.rect(4, 13, 2, 2, DP.t!); p.rect(10, 13, 2, 2, DP.d!); p.rect(7, 6, 1, 3, DP.d!); p.px(step ? 8 : 6, 5, DP.c!);
    return undefined;
  });
  // Head low, hackles up, teeth showing, tail stiff. Beat 1 is one pixel off: play it fast and he trembles.
  pose(reg, 'dog:growl', 7, (p, dir, step) => {
    if (dir === 'side') {
      st(p, [
        '.......E.E.E....',
        '..Tt..EeEeEEt..t',
        '.TttteetttttttTt',
        '.kktteeetttttt..',
        'ccctteeetttttt..',
        'nccctteetttttd..',
        'wwkwttertttt.dd.',
        'kwkktterttttTdd.',
        '.ccctrrtttttttd.',
        '...tttcc...tdtt.',
        '..cc..cc..cc.cc.',
      ], 0, 4);
      p.px(1, 7, K); p.px(2, 6, K); p.px(3, 7, K); // brow pressed down over the eye
      if (step) p.rect(1, 11, 3, 1, K); // the jaw drops a little
      return undefined;
    }
    if (dir === 'down') {
      p.ball(8, 7, 5.5, 4.5, DP.t!, DP.d!, DP.T!); for (const x of [4, 6, 8, 10]) p.px(x + step, 2, DP.E!); for (const x of [4, 5, 6, 7, 8, 9, 10, 11]) p.px(x, 3, DP.e!);
      p.rect(3, 12, 2, 3, DP.t!); p.rect(11, 12, 2, 3, DP.d!); p.rect(2, 14, 3, 1, DP.c!); p.rect(11, 14, 3, 1, DP.c!);
      st(p, HEAD_DOWN, 0, 5);
      p.px(5, 8, K); p.px(6, 9, K); p.px(10, 8, K); p.px(9, 9, K); // slanted brows
      p.rect(6, 11, 4, 1, '#ffffff'); p.px(7 + step, 11, K); p.rect(6, 12, 4, 1, K); p.px(6, 12, '#ffffff'); p.px(9, 12, '#ffffff');
      return undefined;
    }
    st(p, DOG.up!, 0, 2); for (const x of [5, 7, 9]) { p.px(x + step, 9, DP.E!); p.px(x, 10, DP.e!); } p.rect(3, 14, 3, 1, DP.t!); p.rect(10, 14, 3, 1, DP.d!); p.rect(7, 11, 2, 3, DP.d!);
    return undefined;
  });
  // Pressed to the ground, ears back, tail gone: he is afraid. Beat 1 a pixel lower.
  pose(reg, 'dog:low', 7, (p, dir, step) => {
    if (dir === 'side') {
      st(p, [
        '..TTttt.........',
        '.TtttteeeE......',
        '.tkktteeeetttt..',
        'ccctttteErTTttt.',
        'ncccctttrttttttd',
        '.cccctttrtttttdd',
        '...tttcccccctddd',
        '..ccc.ccc..cccdd',
      ], 0, 7 + step);
      if (step) p.rect(0, 15, 16, 1, null);
      return undefined;
    }
    if (dir === 'down') {
      p.ball(8, 9 + step, 5.4, 4, DP.t!, DP.d!, DP.T!);
      p.rect(3, 13, 2, 2, DP.c!); p.rect(11, 13, 2, 2, DP.c!);
      // (The ears lie flat against his neck.)
      const h = new Pix(16, 16); h.stamp(HEAD_DOWN, DP, 0, 7 + step); h.rect(2, 7, 2, 4, null); h.rect(12, 7, 2, 4, null); h.rect(2, 11, 2, 3, DP.e!); h.rect(12, 11, 2, 3, DP.E!);
      shift(p, h, 0, 14, 0, 0);
      return undefined;
    }
    st(p, HEAD_UP, 0, 4 + step); p.ball(8, 12, 6, 3.2, DP.t!, DP.d!, DP.T!); p.rect(5, 10, 6, 1, DP.r!);
    p.rect(7, 13, 2, 2, DP.d!); // tail between his legs
    return undefined;
  });
  // Flat on his side, legs out, eyes shut. Both beats are the same: he does not move.
  pose(reg, 'dog:still', 0, (p) => {
    st(p, [
      '...tteee........',
      '..Ttteeee.......',
      '.ttttteeerttttt.',
      'cckkkteeerTTtttt',
      'ncccttttrttttttt',
      '.cccctttrcccctdt',
      '..cc.tttcccccctt',
      '....cc..cc..cctc',
    ], 0, 7);
  });
  // Falling over his own legs: beat 0 chin on the ground and rump in the air, beat 1 on his back with four paws up.
  pose(reg, 'dog:tumble', 6, (p, _dir, step) => {
    if (step === 0) st(p, [
      '..........c.....',
      '...........t....',
      '.........ttttt..',
      '........tTTtttt.',
      '.......ttttttttd',
      '....eertttttttdd',
      '..TteeerttttcTtd',
      '..kteeeettt..tdd',
      '.ccttee.cc...tt.',
      'nccccc.cccccc.cc',
    ], 0, 5);
    else st(p, [
      '......cc...cc...',
      '..cc..tt...td...',
      '...tt.tt..td.cc.',
      '....tttttttttt..',
      '..e.tccccccttt..',
      '.eetrccccccctttc',
      'eetrtTcccccttttc',
      '.ttkttttttttttd.',
      'ncctkettttttdd..',
      '.cc.eee.........',
    ], 0, 5);
  });
  // Sitting, head bent over a paw he has never seen before: beat 0 one paw, beat 1 the other.
  pose(reg, 'dog:paws', 5, (p, dir, step) => {
    if (dir === 'side') {
      sitSide(p, 0);
      st(p, HEAD_SIDE, 1, 5);
      p.px(4, 7, DP.t!); p.px(4, 8, K); // eye turned down
      if (step) { p.rect(4, 13, 3, 1, DP.t!); p.rect(2, 12, 3, 2, DP.c!); p.rect(5, 14, 2, 1, null); } else { p.rect(1, 14, 5, 1, DP.c!); p.px(1, 14, DP.T!); }
      return undefined;
    }
    if (dir === 'up') {
      // From behind: the head goes down, and an elbow comes out on the side he is looking at.
      sitBack(p, 0, 2);
      if (step) { p.rect(13, 9, 1, 2, DP.d!); p.rect(13, 11, 2, 1, DP.c!); } else { p.rect(2, 9, 1, 2, DP.t!); p.rect(1, 11, 2, 1, DP.c!); }
      return undefined;
    }
    sitDown(p); st(p, HEAD_DOWN, 0, 4);
    p.rect(6, 8, 1, 1, DP.t!); p.rect(5, 8, 1, 1, DP.t!); p.rect(10, 8, 1, 1, DP.t!); p.px(6, 9, K); p.px(5, 9, K); p.px(10, 9, K); p.px(9, 9, K); // lids down
    const x = step ? 9 : 4;
    p.rect(x, 12, 3, 2, DP.c!); p.px(x + 1, 13, DP.p!); p.px(x, 12, '#ffffff');
    return undefined;
  });
  // Sitting up straight, one paw held up. Beat 1 a pixel higher.
  pose(reg, 'dog:paw', 5, (p, dir, step) => {
    if (dir === 'side') {
      sitSide(p, 1); st(p, HEAD_SIDE, 1, 3); p.rect(6, 9, 5, 1, DP.r!);
      p.rect(4, 14, 3, 1, null); p.rect(6, 13, 1, 2, DP.c!);
      p.rect(3, 11 - step, 3, 1, DP.t!); p.rect(1, 9 - step, 2, 3, DP.c!); p.px(1, 10 - step, DP.p!);
      return undefined;
    }
    if (dir === 'up') {
      // From behind: his back, and the paw beside his shoulder, held out to somebody we cannot see.
      sitBack(p, step);
      p.rect(2, 10 - step, 2, 2, DP.t!); p.px(1, 9 - step, DP.t!); p.rect(0, 7 - step, 2, 2, DP.c!);
      return undefined;
    }
    st(p, HEAD_DOWN, 0, 1); sitDown(p);
    p.rect(4, 12, 2, 3, null); p.rect(4, 14, 2, 1, DP.t!);
    p.rect(2, 10 - step, 2, 2, DP.t!); p.rect(0, 7 - step, 3, 3, DP.c!); p.px(1, 8 - step, DP.p!);
    return undefined;
  });
  // Sitting, the face turned from whoever he is talking to, ears down. Beat 1: he glances at the ground.
  pose(reg, 'dog:away', 5, (p, dir, step) => {
    if (dir === 'side') {
      // the body still faces left; the head has turned right
      sitSide(p, 0);
      const h = new Pix(16, 16); h.stamp(HEAD_SIDE, DP, 0, 4 + step); h.mirror(); shift(p, h, 0, 15, -2, 0);
      p.rect(5, 10, 5, 1, DP.r!);
      return undefined;
    }
    if (dir === 'up') sitBack(p, 0); else sitDown(p);
    if (dir === 'up') p.rect(1, 1, 14, 8, null);
    st(p, HEAD_SIDE, 1, 3 + step); p.rect(4, 9, 7, 1, DP.r!);
    return undefined;
  });
  // A real dog's bark: head thrown up, mouth wide open on beat 1.
  pose(reg, 'dog:bark', 7, (p, dir, step) => {
    if (dir === 'side') {
      st(p, DOG.side!, 0, 1); p.px(14, 9, DP.t!); p.px(15, 8, DP.t!); p.px(15, 7, DP.c!); p.rect(6, 14, 2, 1, DP.c!); p.rect(12, 14, 2, 1, DP.c!);
      if (step) { p.rect(0, 5, 4, 5, null); p.rect(1, 6, 3, 1, DP.c!); p.px(0, 5, '#2a1f26'); p.px(1, 5, DP.c!); p.px(2, 6, DP.c!); p.rect(1, 7, 3, 1, '#7a2a30'); p.px(2, 8, DP.p!); p.px(3, 8, '#7a2a30'); p.rect(2, 9, 3, 1, DP.c!); }
      return undefined;
    }
    if (dir === 'down') {
      st(p, DOG.down!, 0, 0); p.rect(4, 13, 2, 1, DP.t!); p.rect(10, 13, 2, 1, DP.d!); p.rect(4, 14, 2, 1, DP.c!); p.rect(10, 14, 2, 1, DP.c!);
      if (step) { p.rect(6, 9, 4, 2, '#7a2a30'); p.rect(7, 10, 2, 1, DP.p!); p.rect(6, 11, 4, 1, DP.c!); }
      return undefined;
    }
    st(p, DOG.up!, 0, step ? -1 : 0); p.rect(4, 12, 2, 3, DP.t!); p.rect(10, 12, 2, 3, DP.d!); p.px(step ? 9 : 6, 8, DP.c!); p.rect(7, 9, 1, 3, DP.d!);
    return undefined;
  });
}
