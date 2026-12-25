import type { Station } from '../../types.ts';

export type LonLat = readonly [number, number];
export interface Projection { readonly metresPerUnit: number; at(lon: number, lat: number): { x: number; z: number } }

const LAT0 = 35.68, LON0 = 139.75, M_LAT = 110_950, M_LON = 111_320 * Math.cos((LAT0 * Math.PI) / 180);
const CITY_WIDTH = 120, MIN_SCALE = 230, MAX_SCALE = 430;

/** Lintang/bujur ke satuan miniatur; x timur, z selatan. */
export function createProjection(stations: readonly Station[]): Projection {
  const lons = stations.map((s) => s.lon), span = stations.length ? (Math.max(...lons) - Math.min(...lons)) * M_LON : 0;
  const metresPerUnit = Math.min(MAX_SCALE, Math.max(MIN_SCALE, span / CITY_WIDTH));
  return { metresPerUnit, at: (lon, lat) => ({ x: ((lon - LON0) * M_LON) / metresPerUnit, z: (-(lat - LAT0) * M_LAT) / metresPerUnit }) };
}
