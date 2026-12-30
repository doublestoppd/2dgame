// The real page in a browser nobody sees, for the scripts that take pictures of the game (scene.ts, room.ts).

import { existsSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { build } from 'vite';

export interface Page { on(e: string, f: (x: { message: string }) => void): void; goto(u: string): Promise<unknown>; waitForFunction(f: string): Promise<unknown>; evaluate<T>(f: string): Promise<T> }
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

/** Builds the page, opens it, waits until the maps are there, hands it over, and clears everything away again. */
export async function withPage(root: string, use: (page: Page) => Promise<void>): Promise<void> {
  const dist = join(tmpdir(), `.eoa-page-${process.pid}`);
  await build({ root, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, minify: false } });
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    const file = join(dist, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dist) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { chromium } = createRequire('/')('playwright') as { chromium: { launch(): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } };
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(`page: ${e.message}`));
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.waitForFunction('window.__eoa && window.__eoa.game && window.__eoa.game.maps.size > 0');
    await use(page);
  } finally {
    await browser.close();
    server.close();
    rmSync(dist, { recursive: true, force: true });
  }
}

/** What the canvas shows once the next two frames are drawn, as a PNG. */
export async function shot(page: Page): Promise<Buffer> {
  const url = await page.evaluate<string>(`new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(document.getElementById('game').toDataURL('image/png')))))`);
  return Buffer.from(url.split(',')[1]!, 'base64');
}
