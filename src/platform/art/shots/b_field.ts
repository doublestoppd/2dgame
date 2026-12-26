// Small things that lie about in the field scenes of the opening: Oswin's wand, his hat, and he himself.
import { defineSprite } from '../../../game/sprites';

const WOOD = { k: '#1f1a24', a: '#5b4030', b: '#8f6a42', c: '#bd9a68', g: '#e0c070', t: '#65e0e8', w: '#e3ffff', s: '#2c4a3a' };
defineSprite('prop:wand', WOOD, [
  '................', '................', '................', '................', '................',
  '............kk..', '...........ktwk.', '..........kgttk.', '........kkcbkk..', '......kkcbak....', '....kkcbak......', '..kkgbakk.......', '.kcbakk.........', '.kbakss.........', '..kk.ss.........', '................',
]);
defineSprite('prop:oswin_hat', { k: '#1f1a24', d: '#31386b', h: '#3d4a8c', l: '#777ea5', g: '#e0c070', y: '#f0dba8', r: '#c4493e', s: '#3f6a44' }, [
  '................', '................', '................', '................', '......kkkk......', '.....klhhhkk....', '....klhhhhddk...', '....klhhdkkdk...', '...klhhhdk.kk...', '...klhhhddk.....', '.kkkygggrgkkkk..', 'kllhygggggdhhdk.', 'kdhhhhhhhhhhddk.', '.kkddddddddkkks.', '...skkkkkkkss...', '................',
]);
// The same wand carried across a dog's mouth, seen from the front end: only as long as his head is wide.
defineSprite('prop:wand_held', WOOD, [
  '................', '................', '................', '................', '................', '................', '................', '................',
  '...kkkkkkkkk....', '..kbccccckttk...', '..kaabbbbktwk...', '...kkkkkkkkk....',
  '................', '................', '................', '................',
]);
// Oswin on his back in the grass, seen from above: hair, a face with its eyes shut, all that beard, and two shoes at the other end.
const LYING = [
  '........................', '........................', '........................', '........................', '........................',
  '...kkkk.................', '..kwwwwkkkkkkkkkk.......', '.kwwssswwwhhllllhkkkk...', '.kwssksswwwwhhlhhhhgckk.', '.kwsssppswwwwwhhhhhgcbbk', '.kwssksswwwwvhhhhhhgkkk.', '.kvwssswwwvhhhdhhhhgcbbk', '..kvwwwwkhhhdddddddgkbbk', '...kkkkksskkkkkkkkkkkkk.', '.......kkkk.............', '........................',
];
defineSprite('prop:oswin_lying', { k: '#1f1a24', w: '#e8e8e8', v: '#bebdc0', s: '#e0b090', p: '#d98a78', h: '#3d4a8c', l: '#777ea5', d: '#31386b', g: '#e0c070', c: '#e6dcc4', b: '#6f4a35' }, LYING);
