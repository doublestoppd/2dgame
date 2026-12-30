// Two more ways for Finn to be on the screen in a scene (the step `pose`):
//   stand    on his two feet with nothing in his hands: no wand at his belt, no water round his neck. A rate makes him walk.
//   ground   sitting on the ground with his legs crossed, for places without a chair. Beat 1: he breathes.
import { LOOKS } from '../../../game/data';
import { type Dir, body, groundShadow, paintHumanoid, rim } from '../creatures';
import { Pix, darken, lighten } from '../draw';
import { OBJECTS } from '../objects';

const hero = () => LOOKS.hero ?? {};
OBJECTS['hero:stand'] = { w: 16, h: 16, frames: 8, paint: (p, f) => paintHumanoid(p, hero(), f) };
OBJECTS['hero:ground'] = {
  w: 16, h: 16, frames: 8,
  paint: (p, f) => {
    const L = hero(), d = Math.floor(f / 2) % 4, dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side', s = new Pix(16, 16);
    body(s, L, dir, 0);
    const legs = L.legs ?? '#3b3350', lit = lighten(legs, 0.22), shoe = darken(legs, 0.4);
    for (let y = 11; y >= 0; y--) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(x, y + 2 + (f % 2 && y < 8 ? 1 : 0), c); }
    if (dir === 'down') { p.rect(3, 13, 10, 1, lit); p.rect(2, 14, 12, 1, legs); p.rect(5, 14, 2, 1, shoe); p.rect(9, 14, 2, 1, shoe); }
    else if (dir === 'up') { p.rect(3, 14, 10, 1, legs); }
    else { p.rect(3, 13, 8, 1, lit); p.rect(2, 14, 9, 1, legs); p.rect(2, 14, 2, 1, shoe); }
    rim(p);
    groundShadow(p, 8, 6);
    if (d === 3) p.mirror();
  },
};
