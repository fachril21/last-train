import { type ExitSide, type Platform, type StationId, HALL_DEPTH, STAIR_LENGTH } from '../types.ts';
import { type City, type Delay, type Departure, type Way, callOf, isTerminus, kmBetween, nextDeparture } from './city.ts';

/** Cara menghitung waktu jalan. HP: aman dan malas. Terbaik: lari secukupnya dan gerbong yang pas. */
export interface Pace { readonly metersPerSecond: number; readonly platformMeters: number; readonly margin: number; readonly exitMargin: number }
const GAME_PER_REAL = 5;
export const PHONE_PACE: Pace = { metersPerSecond: 3.6, platformMeters: 22, margin: 8, exitMargin: 0 };
export const BEST_PACE: Pace = { metersPerSecond: 4.4, platformMeters: 12, margin: 5, exitMargin: 0 };

/** Batas paling optimis: hanya bertanya apakah masih ada kereta sama sekali. */
export const ANY_PACE: Pace = { metersPerSecond: Infinity, platformMeters: 0, margin: 0, exitMargin: 0 };

export interface Leg { readonly way: Way; readonly run: number; readonly fromIndex: number; readonly toIndex: number; readonly from: StationId; readonly to: StationId; readonly dep: number; readonly arr: number }
export interface Route { readonly legs: readonly Leg[]; readonly arrive: number; readonly walk: number }
export interface Origin { readonly station: StationId; readonly time: number; readonly serviceId: string | null } // serviceId null: di aula
export interface Query { readonly origins: readonly { readonly at: Origin; readonly legs: readonly Leg[] }[]; readonly to: StationId; readonly exit: ExitSide; readonly pace: Pace; readonly delay?: Delay | null; readonly skipLines?: ReadonlySet<string>; readonly legCost?: number }

const centre = (p: Platform) => (p.area.x0 + p.area.x1) / 2;

/** Detik game untuk berjalan di dalam stasiun. null = aula/gerbang. */
export function walkSeconds(city: City, id: StationId, from: string | null, to: string | null, exit: ExitSide, pace: Pace): number {
  const plan = city.plan(id), find = (s: string | null) => plan.platforms.find((p) => p.service.id === s);
  const a = find(from), b = find(to), gate = plan.gates[exit];
  const ax = a ? centre(a) : gate, bx = b ? centre(b) : gate;
  if (a && b && a === b) return pace.margin;
  const crosses = a && b && a.wing === b.wing ? 4 : HALL_DEPTH;
  const meters = Math.abs(ax - bx) + crosses + (a ? pace.platformMeters + STAIR_LENGTH : 0) + (b ? Math.min(pace.platformMeters, 16) + STAIR_LENGTH : 0);
  return (meters / pace.metersPerSecond) * GAME_PER_REAL + (b ? pace.margin : pace.exitMargin);
}

interface Label { readonly station: StationId; readonly serviceId: string | null; readonly time: number; readonly cost: number; readonly legs: readonly Leg[]; readonly walk: number }

class Queue {
  private readonly items: Label[] = [];
  push(item: Label): void {
    const a = this.items;
    let i = a.push(item) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p]!.cost <= item.cost) break; a[i] = a[p]!; i = p; }
    a[i] = item;
  }
  pop(): Label | undefined {
    const a = this.items, top = a[0], last = a.pop();
    if (!top || !last || !a.length) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= a.length) break;
      if (c + 1 < a.length && a[c + 1]!.cost < a[c]!.cost) c++;
      if (a[c]!.cost >= last.cost) break;
      a[i] = a[c]!; i = c;
    }
    a[i] = last;
    return top;
  }
}

const SLACK = 600; // label yang datang lebih dari ini setelah yang tercepat tidak mungkin berguna
const MAX_LEGS = 6;

/** Rute tiba paling awal di gerbang tujuan (Dijkstra atas stasiun x layanan kedatangan). */
export function findRoute(city: City, q: Query): Route | null {
  const queue = new Queue(), done = new Set<string>(), first = new Map<StationId, number>(), delay = q.delay ?? null, legCost = q.legCost ?? 0;
  for (const { at, legs } of q.origins) queue.push({ station: at.station, serviceId: at.serviceId, time: at.time, cost: at.time + legCost * legs.length, legs, walk: 0 });
  for (;;) {
    const cur = queue.pop();
    if (!cur) return null;
    if (cur.station === '#') return { legs: cur.legs, arrive: cur.time, walk: cur.walk };
    const key = `${cur.station}|${cur.serviceId}`, seen = first.get(cur.station);
    if (done.has(key) || (seen !== undefined && cur.cost > seen + SLACK)) continue;
    done.add(key);
    if (seen === undefined) first.set(cur.station, cur.cost);
    if (cur.station === q.to) {
      const walk = walkSeconds(city, cur.station, cur.serviceId, null, q.exit, q.pace);
      queue.push({ ...cur, station: '#', time: cur.time + walk, cost: cur.cost + walk, walk: cur.walk + walk });
      continue;
    }
    if (cur.legs.length < MAX_LEGS) expand(city, q, cur, delay, legCost, queue, done);
  }
}

function expand(city: City, q: Query, cur: Label, delay: Delay | null, legCost: number, queue: Queue, done: ReadonlySet<string>): void {
  for (const stop of city.stopsAt.get(cur.station)!) {
    const { way } = stop;
    if (cur.legs.at(-1)?.way === way) continue; // turun lalu naik jalur yang sama bukan transit
    if (isTerminus(stop) || q.skipLines?.has(way.service.line.id)) continue;
    const walk = walkSeconds(city, cur.station, cur.serviceId, way.service.id, 'barat', q.pace);
    const departure = nextDeparture(stop, cur.time + walk, delay);
    if (!departure) continue;
    for (const call of callsAfter(departure, delay)) {
      if (done.has(`${call.station}|${way.service.id}`)) continue;
      const leg: Leg = { way, run: departure.run, fromIndex: stop.index, toIndex: call.index, from: cur.station, to: call.station, dep: departure.dep, arr: call.arr };
      queue.push({ station: call.station, serviceId: way.service.id, time: call.arr, cost: cur.cost + call.arr - cur.time + legCost, legs: [...cur.legs, leg], walk: cur.walk + walk });
    }
  }
}

/** Pemberhentian berikutnya; di jalur lingkar paling jauh satu putaran penuh. */
export function callsAfter(d: Departure, delay: Delay | null): Departure[] {
  const n = d.way.stops.length, end = d.way.lapRuns ? d.index + n : n, calls: Departure[] = [];
  for (let i = d.index + 1; i < end; i++) { const c = callOf(d.way, d.run, i, delay); if (!c) break; calls.push(c); }
  return calls;
}

export const signature = (r: Route) => r.legs.map((l) => l.way.id).join('>');

export type AskQuery = Omit<Query, 'skipLines' | 'legCost' | 'pace'>;
const MAX_WORSE = 15 * 60, FEWER_TRANSFERS = 8 * 60;

/** Pilihan di HP: paling banyak 3 rute yang benar-benar berbeda, tercepat dulu. */
export function phoneRoutes(city: City, q: AskQuery, known?: Route): Route[] {
  const ask = (extra: Partial<Query>) => findRoute(city, { ...q, pace: PHONE_PACE, ...extra });
  const best = known ?? ask({});
  if (!best) return [];
  const ban = (r: Route, i: number) => r.legs[i] && ask({ skipLines: new Set([r.legs[i]!.way.service.line.id]) });
  const candidates = [best, ask({ legCost: FEWER_TRANSFERS }), ...best.legs.slice(0, 3).map((_, i) => ban(best, i))];
  const unique = new Map<string, Route>();
  for (const r of candidates) if (r && r.arrive - best.arrive <= MAX_WORSE && !unique.has(signature(r))) unique.set(signature(r), r);
  return [...unique.values()].sort((a, b) => a.arrive - b.arrive).slice(0, 3);
}

export function legKm(city: City, leg: Leg): number {
  const { stops } = leg.way;
  let km = 0;
  for (let i = leg.fromIndex; i < leg.toIndex; i++) km += kmBetween(city.stations.get(stops[i % stops.length]!)!, city.stations.get(stops[(i + 1) % stops.length]!)!);
  return km;
}

/** Ongkos contoh dalam yen: tarif dasar per jalur ditambah jarak. */
export function fareOf(city: City, r: Route): number {
  return r.legs.reduce((sum, leg) => sum + Math.round((130 + 16 * legKm(city, leg)) / 10) * 10, 0);
}
