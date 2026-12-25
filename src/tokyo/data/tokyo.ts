import type { Station } from '../types.ts';
import { BAY_STATIONS } from './tokyo-stations-bay.ts';
import { CENTER_STATIONS } from './tokyo-stations-center.ts';
import { EAST_STATIONS } from './tokyo-stations-east.ts';
import { LOOP_STATIONS } from './tokyo-stations-loop.ts';
import { MINATO_STATIONS } from './tokyo-stations-minato.ts';
import { NORTH_STATIONS } from './tokyo-stations-north.ts';
import { SHINJUKU_STATIONS } from './tokyo-stations-shinjuku.ts';
import { SOUTH_STATIONS } from './tokyo-stations-south.ts';
import { SOUTHWEST_STATIONS } from './tokyo-stations-southwest.ts';
import { WEST_STATIONS } from './tokyo-stations-west.ts';

export { LINES } from './tokyo-lines.ts';

export const STATIONS: readonly Station[] = [
  ...LOOP_STATIONS, ...WEST_STATIONS, ...SOUTHWEST_STATIONS, ...SOUTH_STATIONS, ...BAY_STATIONS,
  ...EAST_STATIONS, ...CENTER_STATIONS, ...MINATO_STATIONS, ...SHINJUKU_STATIONS, ...NORTH_STATIONS,
];
