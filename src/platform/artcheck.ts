// Dev-only art preview (open /artcheck.html under `vite`). Draws every tile,
// character, creature, object and icon at 4x with labels. Not part of the build.

import { TILES } from '../core/tileset';
import { ENEMIES, LOOKS } from '../game/data';
import { ASCII_SPRITES } from '../game/sprites';
import type { EnemyDef, LookDef } from '../game/types';
import { drawSprite, spriteSize, tileImage } from './art';
import { ENEMY_BODIES } from './art/creatures';
import { OBJECT_IDS } from './art/objects';

const SCALE = 4;
const WIDTH = 1500;

// Sample content so the page is useful even before content JSON exists.
const SAMPLE_LOOKS: Record<string, LookDef> = {
  _villager: { coat: '#a8453c', hair: '#3b2a20', hat: 'none' },
  _hooded: { coat: '#5f7f4e', hat: 'hood', hatColor: '#3d5a45', skin: '#c99a70' },
  _capped: { coat: '#e0c070', hat: 'cap', hatColor: '#4a6fa5', hair: '#e0b060', legs: '#6b4a2f' },
  _royal: { coat: '#74538e', hat: 'crown', hatColor: '#e0c070', hair: '#e8e4da' },
  _pointy: { coat: '#2f6f8f', hat: 'point', hatColor: '#c4493e', hair: '#1f1a24', skin: '#8a5a3a' },
  _sylvan: { species: 'sylvan' },
  _cairn: { species: 'cairn' },
  _veil: { species: 'veil' },
  _wizard: { species: 'wizard' },
  _vaelkor: { species: 'vaelkor' },
};
const PALETTES: [string, string, string][] = [
  ['#7fb86a', '#37694a', '#c2d98a'], ['#c4693e', '#7a3a2a', '#f1a64e'], ['#74538e', '#443052', '#65b7bc'],
  ['#99958b', '#41434a', '#c9bca1'], ['#4a82ad', '#284b73', '#abdcd8'], ['#3b3350', '#1f1a24', '#e0668a'],
];
for (const [k, v] of Object.entries(SAMPLE_LOOKS)) LOOKS[k] ??= v;
ENEMY_BODIES.forEach((body, i) => {
  const base = { name: body, body, colors: PALETTES[i % PALETTES.length]!, hp: 1, dmg: 1, speed: 1, ai: 'wander' } as EnemyDef;
  ENEMIES[`_${body}`] ??= base;
  ENEMIES[`_${body}_big`] ??= { ...base, colors: PALETTES[(i + 2) % PALETTES.length]!, size: [24, 24] } as EnemyDef;
});
ENEMIES._unknown_body ??= { name: '?', body: 'nonsense', colors: PALETTES[0]!, hp: 1, dmg: 1, speed: 1, ai: 'wander' } as EnemyDef;

interface Cell { id: string; frame: number; label: string; bg?: string }
const sections: { title: string; cells: Cell[]; bg: string }[] = [];
const all = (id: string, label = id): Cell[] => Array.from({ length: spriteSize(id).frames }, (_, f) => ({ id, frame: f, label: f ? `#${f}` : label }));

const groups = new Map<string, Cell[]>();
for (const t of TILES) {
  const list = groups.get(t.group) ?? [];
  for (let f = 0; f < (t.frames ?? 1); f++) list.push({ id: t.id, frame: f, label: f ? `#${f}` : t.id, bg: t.category === 'ground' ? undefined : t.group === 'furniture' ? 'house_floor' : 'grass' });
  groups.set(t.group, list);
}
for (const [g, cells] of groups) sections.push({ title: `tiles: ${g}`, cells, bg: '#2b2733' });
sections.push({ title: 'humanoids (down0 down1 up0 up1 left0 left1 right0 right1)', cells: ['hero', 'no_such_look', ...Object.keys(LOOKS)].flatMap((k) => all(`hum:${k}`, k)), bg: '#a5c46e' });
sections.push({ title: 'dog', cells: all('dog'), bg: '#a5c46e' });
sections.push({ title: 'enemies', cells: Object.keys(ENEMIES).flatMap((k) => all(`en:${k}`, k)), bg: '#8a867c' });
const pick = (fn: (id: string) => boolean): Cell[] => OBJECT_IDS.filter(fn).flatMap((id) => all(id));
const special = (id: string): boolean => id.startsWith('icon:') || id.startsWith('shot:') || id.startsWith('slash:') || ['heart', 'crown', 'keyicon', 'title_logo'].includes(id);
sections.push({ title: 'objects', cells: pick((id) => !special(id)), bg: '#8fa3b8' });
sections.push({ title: 'icons', cells: pick((id) => id.startsWith('icon:')), bg: '#f4efd0' });
sections.push({ title: 'hud / shots / fx', cells: pick((id) => special(id) && !id.startsWith('icon:') && id !== 'title_logo'), bg: '#4a4550' });
sections.push({ title: 'title_logo', cells: all('title_logo'), bg: '#1f1a24' });
sections.push({ title: 'ascii sprites (src/game/sprites.ts)', cells: Object.keys(ASCII_SPRITES).flatMap((id) => all(id)), bg: '#8a867c' });
sections.push({ title: 'unknown id fallback (magenta expected)', cells: [{ id: 'no_such_sprite', frame: 0, label: 'unknown' }], bg: '#2b2733' });

// layout pass
interface Placed extends Cell { x: number; y: number; w: number; h: number; sbg: string }
const placed: Placed[] = [];
const titles: { y: number; text: string }[] = [];
let y = 4;
for (const s of sections) {
  if (!s.cells.length) continue;
  titles.push({ y: y + 10, text: s.title });
  y += 16;
  let x = 4, rowH = 0;
  for (const c of s.cells) {
    const size = spriteSize(c.id);
    const w = Math.max(size.w * SCALE, 64) + 6;
    if (x + w > WIDTH) { x = 4; y += rowH + 16; rowH = 0; }
    placed.push({ ...c, x, y, w: size.w, h: size.h, sbg: s.bg });
    rowH = Math.max(rowH, size.h * SCALE);
    x += w;
  }
  y += rowH + 22;
}

const canvas = document.getElementById('sheet') as HTMLCanvasElement;
canvas.width = WIDTH;
canvas.height = y;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;
ctx.fillStyle = '#2b2733';
ctx.fillRect(0, 0, WIDTH, y);
ctx.font = '10px monospace';
for (const t of titles) { ctx.fillStyle = '#f1d69b'; ctx.fillText(t.text, 4, t.y); }
const missing: string[] = [];
for (const c of placed) {
  ctx.fillStyle = c.sbg;
  ctx.fillRect(c.x, c.y, c.w * SCALE, c.h * SCALE);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(SCALE, SCALE);
  if (c.bg) drawSprite(ctx, c.bg, 0, 0, 0);
  drawSprite(ctx, c.id, c.frame, 0, 0);
  ctx.restore();
  ctx.fillStyle = '#ddd';
  ctx.fillText(c.label.slice(0, 13), c.x, c.y + c.h * SCALE + 10);
}
for (const t of TILES) if (!tileImage(t.id)) missing.push(t.id);
// flash + flip + alpha smoke test
drawSprite(ctx, 'hum:hero', 0, WIDTH - 60, 4, { flash: true });
drawSprite(ctx, 'hum:hero', 4, WIDTH - 40, 4, { flip: true });
drawSprite(ctx, 'dog', 0, WIDTH - 20, 4, { alpha: 0.5 });
(window as unknown as { artcheck: unknown }).artcheck = { missing, count: placed.length };
document.title = missing.length ? `MISSING: ${missing.join(' ')}` : `art ok (${placed.length} frames)`;
