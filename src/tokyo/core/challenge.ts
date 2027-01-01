import type { City } from './city.ts';
import type { Mark } from './journey.ts';
import type { Level, TripMode } from './trips.ts';

/** Kode tantangan: perjalanan + jejak pemain. Bentuk: KT2.<mode>.<tingkat>.<seed>.<stasiun>-<detik>_... semua basis 36. KT1 ditolak: perjalanannya sudah berbeda. */
export interface Challenge { readonly mode: TripMode; readonly level: Level; readonly seed: number; readonly marks: readonly Mark[]; readonly arrive: number }
const MODES: Readonly<Record<string, TripMode>> = { p: 'perjalanan', h: 'harian', t: 'terakhir' };
const MAX_LENGTH = 1200, MAX_MARKS = 200, MAX_GAP = 4 * 3600, MAX_SEED = 2 ** 32;

export function encodeChallenge(city: City, c: Challenge): string {
  const ids = [...city.stations.keys()], letter = Object.keys(MODES).find((k) => MODES[k] === c.mode)!;
  const start = c.marks[0]?.time ?? c.arrive;
  const parts = c.marks.map((m, i) => `${ids.indexOf(m.station).toString(36)}-${Math.round(m.time - (c.marks[i - 1]?.time ?? start)).toString(36)}`);
  return ['KT2', letter, c.level, c.seed.toString(36), Math.round(start).toString(36), parts.join('_'), Math.round(c.arrive - start).toString(36)].join('.');
}

/** null kalau kodenya rusak: isinya datang dari luar, jadi semuanya diperiksa. */
export function decodeChallenge(city: City, code: string): Challenge | null {
  const text = code.trim();
  if (text.length > MAX_LENGTH || !/^KT2\.[pht]\.[123]\.[0-9a-z]+\.[0-9a-z]+\.[0-9a-z_-]+\.[0-9a-z]+$/.test(text)) return null;
  const [, letter, level, seedText, startText, body, arriveText] = text.split('.') as [string, string, string, string, string, string, string];
  const seed = parseInt(seedText, 36), start = parseInt(startText, 36), length = parseInt(arriveText, 36), ids = [...city.stations.keys()], items = body.split('_');
  if (seed >= MAX_SEED || start > 26 * 3600 || length > MAX_GAP * 2 || items.length > MAX_MARKS) return null;
  const marks: Mark[] = [];
  let time = start;
  for (const item of items) {
    const [id, gap, ...rest] = item.split('-').map((v) => parseInt(v, 36));
    const station = ids[id ?? -1];
    if (!station || gap === undefined || Number.isNaN(gap) || gap > MAX_GAP || rest.length) return null;
    time += gap;
    marks.push({ time, station });
  }
  return { mode: MODES[letter]!, level: Number(level) as Level, seed, marks, arrive: start + length };
}
