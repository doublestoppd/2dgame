// Runs in the browser for scripts/preview.ts: paints screens with the game's
// own renderer and hands them back as PNG data.

import { parseMap } from '../src/core/mapFormat';
import { screenOrigin } from '../src/core/world';
import '../src/game/bosses/index';
import { Game } from '../src/game/game';
import { paintWorld } from '../src/platform/render';
import { drawText } from '../src/platform/pixelFont';

const TILE = 16;
interface Shot { id: string; name: string; standIn: boolean }
interface Options { flags: string[]; scale: number; cols: number; /** Lay the screens out as on the map, with short names. */ map: boolean }

function preview(json: string, shots: Shot[], o: Options): { sheet: string; single: Record<string, string> } {
  const map = parseMap(json).map!;
  const g = new Game(new Map([[map.id, map]]), { startMap: map.id, startSpawn: 'start', playtest: true });
  g.newGame('Tam', 'Pip');
  for (const f of o.flags) g.setFlag(f);
  g.ui.open('none');
  g.mode = 'play';
  g.enterMap(map.id, 'start');
  g.script.active = false;
  g.script.dialog = null;
  g.dog = null;
  g.p.hidden = true;
  const single: Record<string, string> = {};
  const [w, h] = [160 * o.scale, 144 * o.scale];
  const bar = o.map ? 5 : 12;
  const sheet = document.createElement('canvas');
  const small = document.createElement('canvas');
  const rows = o.map ? 12 : Math.ceil(shots.length / o.cols);
  sheet.width = o.cols * (w + 6) + 6;
  sheet.height = rows * (h + bar * 2 + 6) + 6;
  const c = sheet.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#15131f';
  c.fillRect(0, 0, sheet.width, sheet.height);
  shots.forEach((s, n) => {
    const at = screenOrigin(s.id);
    small.width = 160;
    small.height = 144;
    g.p.x = (at.x + 5) * TILE;
    g.p.y = (at.y + 4) * TILE;
    g.room = g.rooms.find((r) => r.id === s.id) ?? g.room;
    for (const a of g.actors) if (a.d.hid) a.d.hid = false;
    paintWorld(small, g, at.x * TILE, at.y * TILE);
    const x = 6 + (o.map ? at.x / 10 : n % o.cols) * (w + 6);
    const y = 6 + (o.map ? at.y / 9 : Math.floor(n / o.cols)) * (h + bar * 2 + 6);
    c.save();
    c.translate(x, o.map ? y : y + 4);
    if (!o.map) c.scale(2, 2);
    drawText(c, o.map ? s.id : `${s.id} ${s.name}${s.standIn ? ' (stand-in)' : ''}`, 0, 0, s.standIn ? '#8a8598' : '#f3ead3');
    c.restore();
    c.drawImage(small, x, y + bar * 2, w, h);
    const one = document.createElement('canvas');
    one.width = w;
    one.height = h;
    const oc = one.getContext('2d')!;
    oc.imageSmoothingEnabled = false;
    oc.drawImage(small, 0, 0, w, h);
    single[s.id] = one.toDataURL('image/png');
  });
  return { sheet: sheet.toDataURL('image/png'), single };
}
Object.assign(window, { preview });
