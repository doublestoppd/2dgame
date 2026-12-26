// Starts the preinstalled headless browser with the music engine loaded into an empty page.

import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import type { Sound } from './analyse';
import type { Change, Job } from './page';

interface Page {
  addScriptTag(o: { content: string }): Promise<unknown>;
  evaluate<T, A>(fn: (a: A) => Promise<T> | T, a: A): Promise<T>;
  goto(url: string): Promise<unknown>;
  on(ev: string, fn: (e: { message: string }) => void): void;
}
interface Browser {
  newPage(): Promise<Page>;
  close(): Promise<void>;
}

export interface Rendered extends Sound {
  log: string[];
  voices: number[];
  stats: { played: number; dropped: number; peak: number };
  ms: number;
}

function playwright(): { chromium: { launch(o?: object): Promise<Browser> } } {
  const tries = [process.cwd(), '/opt/node22/lib', '/usr/lib', '/usr/local/lib'];
  for (const dir of tries) {
    try {
      return createRequire(resolve(dir, 'x.js'))('playwright');
    } catch { /* next */ }
  }
  throw new Error('playwright was not found; it is not a dependency of the game, only of these tools');
}

export async function studio(): Promise<{ render(job: Job): Promise<Rendered>; instruments(): Promise<string[]>; close(): Promise<void> }> {
  const code = await build({ entryPoints: [resolve(import.meta.dirname, 'page.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' });
  const fixed = '/opt/pw-browsers/chromium/chrome-linux/chrome';
  const browser = await playwright().chromium.launch(existsSync(fixed) ? { executablePath: fixed } : {});
  const errors: string[] = [];
  const fresh = async (): Promise<Page> => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('about:blank');
    await page.addScriptTag({ content: code.outputFiles[0]!.text });
    return page;
  };
  const un = (b64: string): Float32Array => {
    const b = Buffer.from(b64, 'base64');
    const x = new Float32Array(b.length / 2);
    for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(i * 2) / 32767;
    return x;
  };
  return {
    async render(job) {
      const page = await fresh();
      const r = await page.evaluate((j) => (window as unknown as { MusicPage: { render(j: Job): Promise<{ rate: number; l: string; r: string; stats: Rendered['stats']; log: string[]; voices: number[]; ms: number }> } }).MusicPage.render(j), job);
      if (errors.length > 0) throw new Error(errors.join('\n'));
      await (page as unknown as { close(): Promise<void> }).close();
      return { rate: r.rate, l: un(r.l), r: un(r.r), stats: r.stats, log: r.log, voices: r.voices, ms: r.ms };
    },
    async instruments() {
      return (await fresh()).evaluate(() => (window as unknown as { MusicPage: { instruments: string[] } }).MusicPage.instruments, null);
    },
    close: () => browser.close(),
  };
}

export type { Change, Job };
