// Renders a piece with the game's own engine and measures it.
//   npx tsx scripts/music/render.ts woods --seconds 60 --set intensity=0 --at 20:intensity=2 --at 35:intensity=1
//   options: --set k=v,k=v   state from the start (intensity 0..2, progress 0..4, phase 1..3, muffle 0..1, low, hush, ambience=woods)
//            --at T:k=v,...  change of state at second T; also T:sting=sting_heart, T:cue=sorrow, T:silence=0, T:release
//            --mute a,b      leave parts out ("drums" = all drums); --solo a,b
//            --bare          without the game's volume and limiter
//            --name x        file name; --out dir (default dist/music); --nowav

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { clicks, measure } from './analyse';
import { studio, type Change } from './browser';
import { writeWav } from './files';

const args = process.argv.slice(2);
const id = args[0] ?? 'woods';
const opt = (k: string): string | undefined => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const value = (v: string): unknown => (v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v);
const parse = (t: number, s: string): Change => {
  const c: Change = { t };
  const set: Record<string, unknown> = {};
  for (const kv of s.split(',')) {
    const [k, v = 'true'] = kv.split('=');
    if (k === 'sting' || k === 'cue' || k === 'silence' || k === 'release' || k === 'stop') Object.assign(c, { [k]: value(v) });
    else set[k!] = value(v);
  }
  if (Object.keys(set).length > 0) c.set = set;
  return c;
};
const changes: Change[] = [{ t: 0, set: { piece: id } }];
if (opt('set')) changes.push(parse(0, opt('set')!));
args.forEach((a, i) => {
  if (a !== '--at') return;
  const m = /^([\d.]+):(.*)$/.exec(args[i + 1] ?? '');
  if (!m) throw new Error('--at needs T:key=value');
  changes.push(parse(Number(m[1]), m[2]!));
});
const seconds = Number(opt('seconds') ?? 60);
const dir = resolve(opt('out') ?? 'dist/music');
mkdirSync(dir, { recursive: true });
const s = await studio();
try {
  const r = await s.render({ seconds, changes, stage: !args.includes('--bare'), ...(opt('mute') ? { mute: opt('mute')!.split(',') } : {}), ...(opt('solo') ? { solo: opt('solo')!.split(',') } : {}) });
  const name = opt('name') ?? id;
  if (!args.includes('--nowav')) writeWav(resolve(dir, `${name}.wav`), r);
  const m = measure(r);
  const c = clicks(r);
  const busy = r.voices.reduce((a, b) => Math.max(a, b), 0);
  writeFileSync(resolve(dir, `${name}.json`), JSON.stringify({ ...m, voices: r.voices, clicks: c, log: r.log, stats: r.stats }, null, 1));
  console.log(`${name}: ${m.seconds.toFixed(1)} s, rendered in ${(r.ms / 1000).toFixed(1)} s`);
  console.log(`  loudness ${m.lufs.toFixed(1)} LUFS (quiet tenth ${m.quietest.toFixed(1)}, loud moments ${m.loudest.toFixed(1)}), peak ${m.peakDb.toFixed(1)} dB, clipped samples ${m.clipped}`);
  console.log(`  energy %: ${Object.entries(m.bands).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  phone speaker (nothing below 200 Hz): ${m.phoneLoss.toFixed(1)} LU quieter; side/mid ${m.width.toFixed(2)}`);
  console.log(`  voices: most ${busy}, average ${(r.voices.reduce((a, b) => a + b, 0) / r.voices.length).toFixed(1)}, notes ${r.stats.played}, left out ${r.stats.dropped}`);
  console.log(`  loudness by second: ${m.curve.map((x) => Math.round(x)).join(' ')}`);
  console.log(`  click-like spikes: ${c.length}${c.length ? ` at ${c.slice(0, 12).map((x) => `${x.t.toFixed(2)} (x${x.ratio.toFixed(0)}, ${x.level.toFixed(4)})`).join(', ')}` : ''}`);
  for (const l of r.log) console.log(`  ${l}`);
} finally {
  await s.close();
}
