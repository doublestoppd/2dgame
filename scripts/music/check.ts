// Score checker: npx tsx scripts/music/check.ts [piece ids...] [--long]    (without ids: every new piece)

import { findPiece, newPieces } from '../../src/platform/audio/library';
import type { Piece } from '../../src/platform/audio/format';
import { ALL, check } from './analyse';

const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith('--'));
const long = args.includes('--long');
const pieces: Piece[] = ids.length > 0 ? ids.map((id) => findPiece(id) ?? (() => { throw new Error(`no piece "${id}"`); })()) : newPieces();
const pct = (x: number): string => `${Math.round(x * 100)}%`;
let bad = 0;
for (const p of pieces) {
  console.log(`\n== ${p.id}  ${p.metre}, ${p.bpm} beats a minute, ${p.key} ${p.mode}`);
  for (const intensity of [1, 0, 2] as const) {
    const r = check(p, 240, { ...ALL, intensity });
    if (intensity === 1) {
      console.log(`   ${r.bars} bars, intro ${r.intro.toFixed(1)} s, loop ${r.loop.toFixed(1)} s, exact copies ${pct(r.repeated)}, first four bars to come back exactly: ${Number.isFinite(r.firstRepeat) ? `${r.firstRepeat.toFixed(0)} s` : 'not within 240 s'}`);
      for (const [part, m] of Object.entries(r.melody)) {
        console.log(`   melody ${part}: ${m.notes} notes over ${m.span} semitones, steps ${pct(m.steps)}, leaps ${pct(m.leaps)}, widest ${m.widest}, turns ${pct(m.turns)}, highest at ${pct(m.peakAt)} of the loop`);
      }
      for (const m of r.motifs) console.log(`   motif ${m}`);
      for (const x of r.parallels) console.log(`   parallel ${x}`);
    }
    const name = ['calm', 'full', 'danger'][intensity];
    console.log(`   ${name}: on ${r.strongBeats} strong beats ${r.semitones.length} semitones, ${r.sevenths.length} major sevenths, ${r.tritones.length} tritones`);
    const show = (l: string[]): void => (long ? l : [...new Set(l)].slice(0, 5)).forEach((x) => console.log(`      ${x}`));
    show(r.semitones);
    if (long) {
      show(r.sevenths);
      show(r.tritones);
    }
    for (const w of r.warnings) console.log(`   ! ${name}: ${w}`);
    bad += r.warnings.length;
  }
}
console.log(`\n${bad} warnings`);
