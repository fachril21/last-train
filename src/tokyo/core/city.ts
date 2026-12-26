import { type Dir, type Line, type Service, type Station, type StationId, type StationPlan } from '../types.ts';
import { type Grid, buildGrid, buildPlan } from './plan.ts';
import { hash } from './rng.ts';
import { servicesOf } from './services.ts';

export const DWELL = 40; // detik game pintu terbuka
export const FIRST_TRAIN = 5 * 3600, LAST_TRAIN = 24 * 3600 + 15 * 60; // jam berangkat dari stasiun pertama
export const DETOUR = 1.15; // rel tidak lurus
const KMH = { lokal: 52, cepat: 78, bawah: 48 } as const;
const HOP_OVERHEAD = 28; // detik untuk melaju dan mengerem

/** Satu layanan di satu arah. at[i] = detik dari berangkat stasiun pertama sampai BERANGKAT stasiun i. */
export interface Way { readonly id: string; readonly service: Service; readonly dir: Dir; readonly stops: readonly StationId[]; readonly at: readonly number[]; readonly phase: number; readonly lapRuns: number }
export interface Stop { readonly way: Way; readonly index: number }
export interface Delay { readonly lineId: string; readonly from: number; readonly seconds: number }
/** Satu keberangkatan nyata: kereta ke-`run` pada `way`, di pemberhentian `index`. */
export interface Departure { readonly way: Way; readonly run: number; readonly index: number; readonly station: StationId; readonly arr: number; readonly dep: number }
export interface City {
  readonly stations: ReadonlyMap<StationId, Station>;
  readonly lines: readonly Line[];
  readonly services: readonly Service[];
  readonly ways: readonly Way[];
  readonly stopsAt: ReadonlyMap<StationId, readonly Stop[]>;
  plan(id: StationId): StationPlan;
  grid(id: StationId): Grid;
}

export function kmBetween(a: Station, b: Station): number {
  const rad = Math.PI / 180, x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6371;
}

function makeWay(service: Service, dir: Dir, station: (id: StationId) => Station): Way {
  const stops = dir === 1 ? service.stops : [...service.stops].reverse();
  const speed = service.line.underground ? KMH.bawah : KMH[service.kind];
  const hop = (a: StationId, b: StationId) => Math.round(((kmBetween(station(a), station(b)) * DETOUR * 3600) / speed + HOP_OVERHEAD) / 5) * 5 + DWELL;
  const at = stops.reduce<number[]>((all, id, i) => (i ? [...all, all[i - 1]! + hop(stops[i - 1]!, id)] : [0]), []);
  // Putaran jalur lingkar dibulatkan ke kelipatan jarak kereta, jadi putaran kedua kereta k = putaran pertama kereta k + lapRuns.
  const lapRuns = service.line.loop ? Math.ceil((at.at(-1)! + hop(stops.at(-1)!, stops[0]!)) / service.headway) : 0;
  const id = `${service.id}:${dir}`;
  return { id, service, dir, stops, at, phase: Math.round((hash(id) % service.headway) / 5) * 5, lapRuns };
}

export function createCity(stations: readonly Station[], lines: readonly Line[]): City {
  const byId = new Map(stations.map((s) => [s.id, s]));
  const station = (id: StationId): Station => { const s = byId.get(id); if (!s) throw new Error(`Stasiun tidak dikenal: ${id}`); return s; };
  const services = servicesOf(lines);
  const ways = services.flatMap((s) => [makeWay(s, 1, station), makeWay(s, -1, station)]);
  const stopsAt = new Map<StationId, Stop[]>(stations.map((s) => [s.id, []]));
  for (const way of ways) way.stops.forEach((id, index) => stopsAt.get(id)!.push({ way, index }));
  const plans = new Map<StationId, StationPlan>(), grids = new Map<StationId, Grid>();
  const plan = (id: StationId): StationPlan => {
    const known = plans.get(id);
    if (known) return known;
    const made = buildPlan(station(id), services, (other) => station(other).name);
    plans.set(id, made);
    return made;
  };
  const grid = (id: StationId): Grid => {
    const known = grids.get(id);
    if (known) return known;
    const made = buildGrid(plan(id));
    grids.set(id, made);
    return made;
  };
  return { stations: byId, lines, services, ways, stopsAt, plan, grid };
}

const originOf = (way: Way, run: number) => way.phase + run * way.service.headway;
const exists = (way: Way, run: number) => originOf(way, run) >= FIRST_TRAIN && originOf(way, run) <= LAST_TRAIN;
const isLate = (way: Way, delay: Delay | null): delay is Delay => delay !== null && delay.lineId === way.service.line.id;

/** Pemberhentian ke-index dari kereta `run`. Di jalur lingkar index boleh melewati satu putaran. */
export function callOf(way: Way, run: number, index: number, delay: Delay | null = null): Departure | null {
  const n = way.stops.length, lap = Math.floor(index / n);
  if (index < 0 || (lap > 0 && !way.lapRuns) || lap > 1) return null;
  const realRun = run + lap * way.lapRuns, i = index % n;
  if (!exists(way, realRun)) return null;
  const dep = originOf(way, realRun) + way.at[i]!, arr = dep - DWELL;
  const shift = (t: number) => (isLate(way, delay) && t >= delay.from ? t + delay.seconds : t);
  return { way, run, index, station: way.stops[i]!, arr: shift(arr), dep: shift(dep) };
}

/** Kereta pertama yang berangkat dari pemberhentian ini pada atau setelah `ready`. */
export function nextDeparture(stop: Stop, ready: number, delay: Delay | null = null): Departure | null {
  const { way, index } = stop, { headway } = way.service;
  const runFor = (t: number) => Math.max(Math.ceil((FIRST_TRAIN - way.phase) / headway), Math.ceil((t - way.phase - way.at[index]!) / headway));
  const nominal = callOf(way, runFor(ready), index);
  if (!nominal || !isLate(way, delay) || nominal.dep < delay.from) return nominal;
  return callOf(way, runFor(Math.max(delay.from, ready - delay.seconds)), index, delay);
}

export function isTerminus(stop: Stop): boolean {
  return !stop.way.lapRuns && stop.index === stop.way.stops.length - 1;
}

/** Kereta ini masih melanjutkan perjalanan, bukan berakhir di sini. Kereta lingkar terakhir malam itu berhenti di tengah lingkaran. */
export const goesOn = (d: Departure): boolean => callOf(d.way, d.run, d.index + 1) !== null;

export function departuresAt(city: City, id: StationId, time: number, delay: Delay | null, perTrack = 2): Departure[] {
  return city.stopsAt.get(id)!.filter((s) => !isTerminus(s)).flatMap((stop) => {
    const found: Departure[] = [];
    for (let t = time, tries = 0; found.length < perTrack && tries < perTrack + 2; tries++) {
      const next = nextDeparture(stop, t, delay);
      if (!next) break;
      if (goesOn(next)) found.push(next);
      t = next.dep + 1;
    }
    return found;
  }).sort((a, b) => a.dep - b.dep);
}
