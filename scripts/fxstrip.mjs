// Dev only: filmstrips of effects as PNG files.
//   node scripts/fxstrip.mjs <out dir> <scene,scene,...|all> [every=2] [from=] [cells=] [cols=8] [scale=4] [rows=before,after] [full=1]
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { launch } from './fxbrowser.mjs';

const [out = 'fxstrips', names = 'all', ...rest] = process.argv.slice(2);
const o = Object.fromEntries(rest.map((r) => r.split('=')).map(([k, v]) => [k, k === 'rows' ? v : Number(v)]));
if (o.full !== undefined) o.full = !!o.full;
mkdirSync(out, { recursive: true });
await launch(async (page) => {
  const list = names === 'all' ? await page.evaluate(() => window.fxNames()) : names.split(',');
  for (const n of list) {
    // (A fresh page for each: counters and menus remember what they showed last.)
    await page.reload();
    await page.waitForFunction(() => window.fxStrip);
    const url = await page.evaluate(([a, b]) => window.fxStrip(a, b), [n, o]);
    const file = resolve(out, `${n}.png`);
    writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    console.log(file);
  }
});
