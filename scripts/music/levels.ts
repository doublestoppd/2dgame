// Plays every instrument alone at v = 1 and prints its loudness, so that levels can be matched in instruments.ts.

import { measure } from './analyse';
import { studio } from './browser';

const s = await studio();
try {
  for (const name of await s.instruments()) {
    const midi = /bass|drone|growl/.test(name) ? 38 : /bell|musicbox|glass|whistle/.test(name) ? 76 : /pad|choir|organ|tremolo|stab/.test(name) ? 57 : 67;
    const r = await s.render({ seconds: 4.6, changes: [], inst: { name, midi } });
    const m = measure(r);
    console.log(`${name.padEnd(10)} ${m.lufs.toFixed(1)} LUFS  peak ${m.peakDb.toFixed(1)}  phone -${m.phoneLoss.toFixed(1)}  above 4k ${(m.bands['4k-8k']! + m.bands['above 8k']!).toFixed(1)}%`);
  }
} finally {
  await s.close();
}
