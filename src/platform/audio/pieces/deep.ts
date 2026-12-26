// The pieces for dungeons, guardians, the last boss, the breach and the Veil (composer C).
// They are written in ../songs/c_*.ts; list them here.

import type { Piece } from '../format';
import { d01, d02, d03, d04 } from '../songs/c_dungeons_a';
import { d05, d06, d07, d08, dungeon } from '../songs/c_dungeons_b';
import { GUARDIANS } from '../songs/c_guardians';
import { OTHER_WORLD } from '../songs/c_veil';

export const DEEP: Piece[] = [dungeon, d01, d02, d03, d04, d05, d06, d07, d08, ...GUARDIANS, ...OTHER_WORLD];
