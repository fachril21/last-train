import { DETOUR, type Delay, type Departure, type Way, callOf, kmBetween } from './city.ts';
import type { City } from './city.ts';

const ACCEL = 0.8; // m/detik², kira-kira kereta komuter
const DEPOT = 900, DEPOT_SECONDS = 80; // sebelum stasiun pertama dan sesudah stasiun terakhir

/** Keadaan kereta di antara dua stasiun. done + left = panjang rel di antaranya, dalam meter. */
export interface Motion { readonly done: number; readonly left: number; readonly speed: number }

export function hopMeters(city: City, way: Way, index: number): number {
  const n = way.stops.length, at = (i: number) => city.stations.get(way.stops[i % n]!)!;
  return kmBetween(at(index), at(index + 1)) * DETOUR * 1000;
}

/** Melaju, jalan stabil, mengerem: tepat menempuh `meters` dalam `seconds`. */
export function travel(meters: number, seconds: number, elapsed: number): Motion {
  const t = Math.min(seconds, Math.max(0, elapsed)), a = Math.max(ACCEL, (4 * meters) / seconds ** 2);
  const top = (a * seconds - Math.sqrt(Math.max(0, (a * seconds) ** 2 - 4 * a * meters))) / 2, ramp = top / a;
  const from = (s: number) => (s < ramp ? (a * s * s) / 2 : top * (s - ramp / 2));
  const done = t <= seconds - ramp ? from(t) : meters - (a * (seconds - t) ** 2) / 2;
  return { done, left: meters - done, speed: Math.min(top, a * t, a * (seconds - t)) };
}

const HOLD_AFTER = 60, HOLD_SHORT = 400, LAST_BIT = 60;
/** Kena gangguan di tengah ruas: jalan biasa, berhenti menunggu sinyal, lalu masuk stasiun. Bukan merayap sepanjang ruas. */
function held(meters: number, usual: number, seconds: number, elapsed: number): Motion {
  const rest = Math.min(HOLD_SHORT, meters / 3), a = travel(meters - rest, usual, elapsed), b = travel(rest, LAST_BIT, elapsed - (seconds - LAST_BIT));
  return { done: a.done + b.done, left: a.left + b.left, speed: a.speed + b.speed };
}

/** Kereta yang baru meninggalkan pemberhentian `now`, dilihat pada `time`. */
export function leaving(city: City, now: Departure, delay: Delay | null, time: number): Motion {
  const next = callOf(now.way, now.run, now.index + 1, delay);
  if (next) {
    const usual = callOf(now.way, now.run, now.index + 1)!.arr - callOf(now.way, now.run, now.index)!.dep, seconds = next.arr - now.dep, meters = hopMeters(city, now.way, now.index);
    return seconds > usual + HOLD_AFTER ? held(meters, usual, seconds, time - now.dep) : travel(meters, seconds, time - now.dep);
  }
  return travel(DEPOT, DEPOT_SECONDS, time - now.dep);
}

/** Kereta yang sedang menuju pemberhentian `next`. */
export function coming(city: City, next: Departure, delay: Delay | null, time: number): Motion {
  const before = callOf(next.way, next.run, next.index - 1, delay);
  return before ? leaving(city, before, delay, time) : travel(DEPOT, DEPOT_SECONDS, time - next.arr + DEPOT_SECONDS);
}
