// The eight regions, in the order of their digits in the atlas.
import type { Region } from '../compose';
import desert from './desert_ash';
import lake from './lake';
import marsh from './marsh_farnorth';
import mountains from './mountains';
import plains from './plains';
import snow from './snow';
import south from './south';
import woods from './woods';

export const REGIONS: Record<string, Region> = { south, woods, plains, lake, mountains, snow, desert, marsh };
