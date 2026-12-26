// WAV and PNG writers for the music tools.

import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import type { Sound } from './analyse';

export function writeWav(path: string, s: Sound): void {
  const n = s.l.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(s.rate, 24);
  b.writeUInt32LE(s.rate * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s.l[i]!)) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s.r[i]!)) * 32767), 46 + i * 4);
  }
  writeFileSync(path, b);
}

export class Picture {
  readonly px: Buffer;
  constructor(readonly w: number, readonly h: number, bg = 0x17151f) {
    this.px = Buffer.alloc(w * h * 3);
    this.box(0, 0, w, h, bg);
  }
  box(x: number, y: number, w: number, h: number, c: number, alpha = 1): void {
    for (let j = Math.max(0, Math.round(y)); j < Math.min(this.h, Math.round(y + h)); j++) {
      for (let i = Math.max(0, Math.round(x)); i < Math.min(this.w, Math.round(x + w)); i++) {
        const o = (j * this.w + i) * 3;
        for (let k = 0; k < 3; k++) this.px[o + k] = Math.round(this.px[o + k]! * (1 - alpha) + ((c >> (16 - 8 * k)) & 255) * alpha);
      }
    }
  }
  text(s: string, x: number, y: number, c = 0xd8d4e4, size = 2): void {
    let at = x;
    for (const ch of s.toUpperCase()) {
      const g = GLYPHS[ch];
      if (g !== undefined) for (let i = 0; i < 15; i++) if ((g >> (14 - i)) & 1) this.box(at + (i % 3) * size, y + Math.floor(i / 3) * size, size, size, c);
      at += 4 * size;
    }
  }
  write(path: string): void {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) this.px.copy(raw, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3);
    const chunk = (type: string, d: Buffer): Buffer => {
      const body = Buffer.concat([Buffer.from(type), d]);
      const out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(d.length, 0);
      body.copy(out, 4);
      out.writeUInt32BE(crc32(body) >>> 0, out.length - 4);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.w, 0);
    head.writeUInt32BE(this.h, 4);
    head[8] = 8;
    head[9] = 2;
    writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}

/** 3 x 5 letters, one bit a dot, read row by row. */
const GLYPHS: Record<string, number> = Object.fromEntries(Object.entries({
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011',
  H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101',
  O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111',
  V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111',
  2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', '.': '000000000000010', ':': '000010000010000', '-': '000000111000000', '#': '101111101111101', '_': '000000000000111', '/': '001001010100100', '+': '000010111010000',
}).map(([k, v]) => [k, parseInt(v, 2)]));
