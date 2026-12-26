// Dev only: opens fxcheck.html in a browser and hands over the page. Needs
// Playwright somewhere on the machine (not a dependency of the game).
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServer } from 'vite';

export async function launch(work) {
  let playwright;
  for (const base of [import.meta.url, '/', '/usr/lib/node_modules/', '/opt/node22/lib/node_modules/']) {
    try {
      playwright = createRequire(base)('playwright');
      break;
    } catch { /* next place */ }
  }
  if (!playwright) throw new Error('Playwright was not found');
  const server = await createServer({ root: resolve(import.meta.dirname, '..'), logLevel: 'error', server: { port: 0 } });
  await server.listen();
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page:', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
    await page.goto(`http://localhost:${server.httpServer.address().port}/fxcheck.html?quiet`);
    await page.waitForFunction(() => window.fxStrip);
    await work(page);
  } finally {
    await browser.close();
    await server.close();
  }
}
