// Renders /spellsheet.html to PNG files with a headless browser.
//   node scripts/spellsheet.mjs <base url> <out file> "<query>" [<out file> "<query>" ...]
// Needs a running `npx vite` and a globally installed Playwright (dev machines only).
import { createRequire } from 'node:module';

const { chromium } = createRequire('/')('playwright');
const [base, ...jobs] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
for (let i = 0; i + 1 < jobs.length; i += 2) {
  await page.goto(`${base}/spellsheet.html?${jobs[i + 1]}`);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 20000 }).catch(() => errors.push(`${jobs[i]}: never ready`));
  await page.locator('#sheet').screenshot({ path: jobs[i] });
}
await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
