// Dev only: what the effects cost on a slow machine.
//   node scripts/fxstress.mjs [scene=stress] [slowdown=4] [frames=360]
// Prints milliseconds per frame, with the quality held at each step and then left to itself.
import { launch } from './fxbrowser.mjs';

const [scene = 'stress', slow = '4', frames = '360'] = process.argv.slice(2);
await launch(async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) });
  const row = (name, r) => console.log(`${name.padEnd(12)} effects ${r.mean.toFixed(2)} ms (95%: ${r.p95.toFixed(2)})   whole picture ${r.whole.toFixed(2)} ms   level ${r.level}   ${r.load}`);
  row('without', await page.evaluate(([n, f]) => window.fxMeasure(n, f, false), [scene, 120]));
  for (const level of [3, 2, 1, 0]) row(`level ${level}`, await page.evaluate(([n, f, l]) => window.fxMeasure(n, f, true, l), [scene, Number(frames) / 2, level]));
  row('automatic', await page.evaluate(([n, f]) => window.fxMeasure(n, f, true), [scene, Number(frames)]));
});
