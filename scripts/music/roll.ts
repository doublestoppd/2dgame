// Piano roll of a piece as a PNG: npx tsx scripts/music/roll.ts woods [danger|full|calm] [out dir]
// One row per 32 seconds; colours are parts; brighter is louder; the white line under each row is the drums.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LayerState, Piece } from '../../src/platform/audio/format';
import { findPiece } from '../../src/platform/audio/library';
import { ALL, isMelody, unroll } from './analyse';
import { Picture } from './files';

const COLOURS = [0xffd166, 0x5ec8e5, 0xef6f8e, 0x8fd16f, 0xc49cf0, 0xf39c5a, 0x6f8ff0, 0x5fd3b0, 0xd9b48f, 0xe05c5c, 0xa7a3b8, 0xb8d94a];

export function drawRoll(piece: Piece, layers: LayerState, path: string): void {
  const probe = unroll(piece, 1, layers);
  void probe;
  const once = unroll(piece, 400, layers);
  const total = Math.min(once.seconds, once.intro + (once.loop || once.seconds));
  const r = unroll(piece, total - 0.01, layers);
  const row = 32;
  const pps = 44;
  const rows = Math.ceil(total / row);
  const lo = Math.min(...r.notes.map((n) => n.midi), 60) - 1;
  const hi = Math.max(...r.notes.map((n) => n.midi), 72) + 1;
  const ph = 5;
  const kit = [...new Set(r.drums.map((d) => d.k))];
  const rh = (hi - lo + 1) * ph + 16 + kit.length * 4 + 12;
  const left = 34;
  const parts = Object.keys(piece.parts).filter((p) => r.notes.some((n) => n.part === p));
  const pic = new Picture(left + row * pps + 10, rows * rh + 40);
  let x = left;
  pic.text(`${piece.id} ${piece.metre} ${piece.bpm} ${piece.key} ${piece.mode}`, x, 6, 0xffffff, 2);
  x += 380;
  parts.forEach((p, i) => {
    pic.box(x, 6, 10, 10, COLOURS[i % COLOURS.length]!);
    pic.text(p, x + 14, 6, 0xd8d4e4, 2);
    x += 30 + p.length * 8;
  });
  const y0 = (k: number): number => 28 + k * rh;
  for (let k = 0; k < rows; k++) {
    for (let m = lo; m <= hi; m++) {
      const y = y0(k) + 14 + (hi - m) * ph;
      if ([1, 3, 6, 8, 10].includes(m % 12)) pic.box(left, y, row * pps, ph, 0x100e16);
      if (m % 12 === 0) pic.text(`C${m / 12 - 1}`, 4, y - 3, 0x8a8698, 2);
    }
  }
  for (const b of r.bars) {
    const k = Math.floor(b.t / row);
    const bx = left + (b.t - k * row) * pps;
    pic.box(bx, y0(k) + (b.index === 0 ? 0 : 12), 1, rh - (b.index === 0 ? 10 : 22), b.index === 0 ? 0xffffff : 0x4a4658);
    if (b.index === 0) pic.text(b.section, bx + 3, y0(k), 0xffd166, 2);
  }
  const order = [...r.notes].sort((a, b) => Number(isMelody(piece, a.part)) - Number(isMelody(piece, b.part)));
  for (const n of order) {
    const c = COLOURS[parts.indexOf(n.part) % COLOURS.length]!;
    for (let a = n.t; a < n.end - 1e-6; ) {
      const k = Math.floor(a / row + 1e-9);
      const b = Math.min(n.end, (k + 1) * row);
      if (k < rows) pic.box(left + (a - k * row) * pps, y0(k) + 14 + (hi - n.midi) * ph, Math.max(2, (b - a) * pps - 1), ph - 1, c, Math.min(1, 0.35 + n.v * 0.55));
      a = b;
    }
  }
  for (const d of r.drums) {
    const k = Math.floor(d.t / row);
    pic.box(left + (d.t - k * row) * pps, y0(k) + 18 + (hi - lo + 1) * ph + kit.indexOf(d.k) * 4, 3, 3, 0xf2efe6, Math.min(1, 0.25 + d.v * 0.6));
  }
  pic.write(path);
}

if (process.argv[1]?.endsWith('roll.ts')) {
  const [id = 'woods', level = 'full', dir = 'dist/music'] = process.argv.slice(2);
  const piece = findPiece(id);
  if (!piece) throw new Error(`no piece "${id}"`);
  mkdirSync(dir, { recursive: true });
  const path = resolve(dir, `${id}_${level}.png`);
  drawRoll(piece, { ...ALL, intensity: level === 'calm' ? 0 : level === 'danger' ? 2 : 1 }, path);
  console.log(path);
}
