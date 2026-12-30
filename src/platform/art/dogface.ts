// The dog's face beside the words, 20 x 20: the same dog as in dog.ts, with what he feels, and with Oswin's eyes.
import { rim } from './creatures';
import { DOG_PAL } from './dog';
import { Pix, type SpriteDef } from './draw';

/** One frame each, in this order. */
export const DOG_MOODS = ['calm', 'glad', 'growl', 'sad', 'shut', 'oswin', 'both'] as const;
type Mood = (typeof DOG_MOODS)[number];
/** The two blues of Oswin looking out of him. */
export const OSWIN_EYES = { deep: '#4f86d6', light: '#8ab4ff' } as const;
/** What his face says while he holds a pose. */
const FEELS: Record<string, Mood> = { growl: 'growl', bark: 'glad', wag: 'glad', paw: 'glad', away: 'sad', low: 'sad', still: 'shut', nap: 'shut', tremble: 'sad', chin: 'sad', wait: 'sad', ball: 'glad' };
/** The frame of `dog:face` for who speaks out of him ('both': since the two are one), and how he holds himself. */
export const dogFace = (oswin: boolean, pose = '', both = false): number => DOG_MOODS.indexOf(oswin ? 'oswin' : both ? 'both' : FEELS[pose] ?? 'calm');

const FACE = `
..t...............
.tTt..............
.tDtt.tTTtt.hhe...
.tDDtTTTttttheeee.
.tdtTTTtttttEeeeee
..tTTttttttttEeeeE
.tTTttttttttddEeeE
.ttttttttttttdEeeE
.ttkktttttkktdEeeE
.ttkkttcttkktdEeeE
.ttkktccctkktdEeeE
.tttcnnnnnctddEEeE
.tttccnnnccCdd.EE.
..tccccEccccCd....
..tcEccEccEcCd....
...ccEEcEEcCd.....
....ccccccCC......
..rrrrrrrrrrRR....
.ttrrrrgggrrRRdd..`.split('\n').slice(1);
function portrait(p: Pix, mood: Mood = 'calm'): void {
  p.stamp(FACE, DOG_PAL, 1, 1);
  const q = (cells: string): void => cells.split(' ').forEach((v) => { const [x, y, col] = v.split(','); p.px(+x! + 1, +y! + 1, col === '.' ? null : col![0] === '#' ? col! : DOG_PAL[col as keyof typeof DOG_PAL]); });
  const eyes = (rows: string[], x: number): void => p.stamp(rows, { ...DOG_PAL, b: OSWIN_EYES.deep, B: OSWIN_EYES.light }, x + 1, 9);
  if (mood === 'calm') q('3,8,w 10,8,w');
  if (mood === 'oswin') { for (const x of [3, 10]) eyes(['wB', 'bk', 'bb'], x); q('2,6,D 3,6,D 4,6,D 10,6,D 11,6,D 12,6,D'); }
  if (mood === 'both') { eyes(['wB', 'bk', 'bb'], 3); eyes(['wE', 'Ek', 'EE'], 10); }
  if (mood === 'glad') { for (const x of [3, 10]) eyes(['kk', 'tt', 'tt'], x); q('2,9,k 5,9,k 9,9,k 12,9,k 4,13,E 5,14,m 6,14,m 7,14,m 8,14,m 9,14,m 10,13,E 6,15,p 7,15,p 8,15,p 6,16,p 7,16,p 8,16,p 5,15,m 9,15,m'); }
  if (mood === 'shut') { for (const x of [3, 10]) eyes(['tt', 'tt', 'kk'], x); q('2,9,k 5,9,k 9,9,k 12,9,k'); }
  if (mood === 'growl') { for (const x of [3, 10]) eyes(['tt', 'kk', 'wk'], x); q('2,7,k 3,8,k 4,8,k 5,9,k 12,7,k 11,8,k 10,8,k 9,9,k 10,10,k 11,10,w 4,14,m 5,14,m 6,14,m 7,14,m 8,14,m 9,14,m 10,14,m 4,15,w 5,15,m 6,15,w 7,15,m 8,15,w 9,15,m 10,15,w'); }
  if (mood === 'sad') q('3,8,w 10,8,w 2,7,D 3,6,D 4,6,D 12,7,D 11,6,D 10,6,D 4,13,t 10,13,c 5,14,c 6,14,E 7,14,E 8,14,E 9,14,c 5,15,E 9,15,E');
  if (mood === 'growl' || mood === 'sad') { p.rect(1, 1, 5, 5, null); p.stamp(['...tT', 'ttttT', 'tDDtt', '.tttt'], DOG_PAL, 1, 4); }
  rim(p);
}

export function registerDogFace(reg: Record<string, SpriteDef>): void {
  reg['dog:face'] = { w: 20, h: 20, frames: DOG_MOODS.length, paint: (p, f) => portrait(p, DOG_MOODS[f]) };
}
