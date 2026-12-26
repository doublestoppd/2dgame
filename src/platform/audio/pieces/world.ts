// The pieces for overworld regions and caves (composer A).
// One file per piece beside this one; list them here.

import type { Piece } from '../format';
import { woods } from './woods';
import { ash } from '../songs/a_ash';
import { cave, caveCold, caveStrange } from '../songs/a_caves';
import { desert } from '../songs/a_desert';
import { field } from '../songs/a_field';
import { lake } from '../songs/a_lake';
import { marsh } from '../songs/a_marsh';
import { mountains } from '../songs/a_mountains';
import { northeast } from '../songs/a_northeast';
import { snow } from '../songs/a_snow';
import { road } from '../songs/a_road';

export const WORLD: Piece[] = [woods, field, road, lake, mountains, snow, desert, marsh, ash, northeast, cave, caveCold, caveStrange];
