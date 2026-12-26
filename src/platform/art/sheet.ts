// Dev-only contact sheets of the spell language (open /spellsheet.html under
// `vite`; not part of the build). scripts/spellsheet.mjs drives it headless.
//   ?ids=dog:sniff,obstacle:roots   every frame of those sprites, one row each
//   ?scene=<name>                   three beats of a small scene (see scenes.ts)
//   ?icons=flame,frost            those spell icons in a numbered row
//   &scale=4 &bg=grass &grey=1

import { drawSprite, spriteSize } from '../art';
import { drawText } from '../pixelFont';
import { SCENES, paintScene } from './scenes';
import { OBJECT_IDS } from './objects';

const q = new URLSearchParams(location.search);
const scale = Number(q.get('scale') ?? 4);
const canvas = document.getElementById('sheet') as HTMLCanvasElement;
const native = document.createElement('canvas');
const c = native.getContext('2d')!;

const scene = q.get('scene');
if (scene) paintScene(native, c, SCENES[scene]!);
else if (q.get('icons')) {
  const list = q.get('icons')!.split(',');
  native.width = list.length * 24; native.height = 32;
  c.fillStyle = '#4a4550'; c.fillRect(0, 0, native.width, 32);
  list.forEach((id, i) => { drawSprite(c, `icon:spell_${id}`, 0, i * 24 + 4, 3); drawText(c, String(i + 1), i * 24 + 10, 23, '#f4efd0'); });
} else {
  const like = q.get('like');
  const ids = like ? OBJECT_IDS.filter((id) => new RegExp(like).test(id)) : (q.get('ids') ?? '').split(',').filter(Boolean);
  const bg = q.get('bg') ?? 'grass';
  const rows = ids.map((id) => spriteSize(id));
  native.width = Math.max(16, ...rows.map((r) => r.frames * (r.w + 3)));
  native.height = rows.reduce((n, r) => n + r.h + 3, 0);
  let y = 0;
  ids.forEach((id, i) => {
    const r = rows[i]!;
    for (let f = 0; f < r.frames; f++) {
      const x = f * (r.w + 3);
      c.save();
      c.beginPath(); c.rect(x, y, r.w, r.h); c.clip();
      for (let j = 0; j < r.h; j += 16) for (let k = 0; k < r.w; k += 16) drawSprite(c, bg, 0, x + k, y + j);
      drawSprite(c, id, f, x, y);
      c.restore();
    }
    y += r.h + 3;
  });
}
canvas.width = native.width * scale;
canvas.height = native.height * scale;
const out = canvas.getContext('2d')!;
out.imageSmoothingEnabled = false;
if (q.get('grey')) out.filter = 'grayscale(1)';
out.fillStyle = '#2b2733';
out.fillRect(0, 0, canvas.width, canvas.height);
out.drawImage(native, 0, 0, canvas.width, canvas.height);
document.title = 'ready';
