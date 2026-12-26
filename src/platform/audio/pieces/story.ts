// The pieces for towns, home, story moments, fishing, toys, fanfares, title and ending (composer B).
// The scores are in ../songs/b_*.ts; list them here.

import type { Piece } from '../format';
import { ROOMS } from '../songs/b_home';
import { MOMENTS } from '../songs/b_story';
import { STINGS_B } from '../songs/b_stings';
import { THEMES } from '../songs/b_theme';
import { TOWNS_SOUTH } from '../songs/b_towns';
import { TOWNS_NORTH } from '../songs/b_towns2';
import { STING_PIECES } from './stings';

export const STORY: Piece[] = [...STING_PIECES, ...STINGS_B, ...TOWNS_SOUTH, ...TOWNS_NORTH, ...ROOMS, ...MOMENTS, ...THEMES];
