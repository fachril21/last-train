import { CARS, type StationId } from '../types.ts';
import { formatClock } from '../../core/time.ts';
import { type City, callOf, departuresAt } from '../core/city.ts';
import { type Journey, type Mark, boardable, canWait, currentCall, nearestCar, timeScale } from '../core/journey.ts';
import { platformAt } from '../core/plan.ts';
import { type Leg, type Route, fareOf } from '../core/router.ts';
import type { Trip } from '../core/trips.ts';
import type { LegView, Mode, PlayView, Rival, RouteView, TripCard } from '../ui/model.ts';
import type { DepartureRow } from '../world/station/index.ts';
import { type Guide, announcedDelay, phoneDelay, primaryOf, trackOf } from './guide.ts';

export const tripCard = (city: City, trip: Trip, mode: Mode): TripCard =>
  ({ mode, from: city.stations.get(trip.from)!, to: city.stations.get(trip.to)!, start: trip.start, exit: city.plan(trip.to).exitNames[trip.exit], deadline: trip.deadline });

export function legView(city: City, leg: Leg): LegView {
  const track = trackOf(city, leg.from, leg.way.id)!, { line, kind } = leg.way.service, n = leg.way.stops.length;
  return {
    lineId: line.id, letter: line.letter, lineName: line.name, color: line.color, kind, toward: track.toward, from: city.stations.get(leg.from)!.name, to: city.stations.get(leg.to)!.name,
    stopIds: Array.from({ length: leg.toIndex - leg.fromIndex + 1 }, (_, i) => leg.way.stops[(leg.fromIndex + i) % n]!), dep: leg.dep, arr: leg.arr, trackNumber: track.number,
  };
}

export function routeViews(city: City, trip: Trip, time: number, routes: readonly Route[]): RouteView[] {
  const fares = routes.map((r) => fareOf(city, r)), least = Math.min(...routes.map((r) => r.legs.length));
  const hidden = trip.delay && time >= trip.delay.from && !phoneDelay(trip, time) ? city.lines.find((l) => l.id === trip.delay!.lineId) : null;
  return routes.map((r, i) => ({
    id: String(i), arrive: r.arrive, minutes: Math.round((r.arrive - time) / 60), transfers: r.legs.length - 1, walkMinutes: Math.max(1, Math.round(r.walk / 60)), fare: fares[i]!,
    tags: [i === 0 ? 'Paling cepat' : '', routes.length > 1 && r.legs.length === least && i > 0 ? 'Transit paling sedikit' : '', routes.length > 1 && fares[i] === Math.min(...fares) ? 'Paling murah' : ''].filter(Boolean),
    legs: r.legs.map((l) => legView(city, l)),
    warning: hidden && r.legs.some((l) => l.way.service.line.id === hidden.id) ? `Belum menghitung gangguan di ${hidden.name}` : null,
  }));
}

/** Kereta berikutnya di setiap rel. Semuanya, karena papan di peron dan kepala tangga mencari relnya di sini. */
export function departureRows(city: City, trip: Trip, j: Journey): DepartureRow[] {
  return departuresAt(city, j.station, j.time, announcedDelay(trip, j.time), 1).map((d) => {
    const track = trackOf(city, j.station, d.way.id)!, { line, kind } = d.way.service, late = trip.delay?.lineId === line.id && j.time >= trip.delay.from;
    return { trackNumber: track.number, letter: line.letter, color: line.color, kind, toward: track.toward, time: formatClock(d.dep), note: late ? 'Terlambat' : j.time >= d.arr ? 'Pintu terbuka' : '' };
  });
}

/** Jejak sebuah rute seolah dijalani tepat waktu: lawan "HP". */
export function marksOf(trip: Trip, route: Route): Mark[] {
  return [{ time: trip.start, station: trip.from }, ...route.legs.flatMap((l) =>
    Array.from({ length: l.toIndex - l.fromIndex }, (_, i) => { const c = callOf(l.way, l.run, l.fromIndex + i + 1)!; return { time: c.arr, station: c.station }; }))];
}

export interface Opponent { readonly id: string; readonly label: string; readonly color: string; readonly marks: readonly Mark[]; readonly arrive: number }
export function rivalView(city: City, o: Opponent, time: number): Rival & { stationId: StationId } {
  const at = o.marks.filter((m) => m.time <= time).at(-1) ?? o.marks[0]!, done = time >= o.arrive;
  return { id: o.id, label: o.label, color: o.color, stationId: at.station, stationName: city.stations.get(at.station)!.name, status: done ? `sampai ${formatClock(o.arrive)}` : `sejak ${formatClock(at.time)}` };
}

export interface PlayExtra { readonly mode: Mode; readonly guide: Guide; readonly opponents: readonly Opponent[]; readonly notice: string | null; readonly topView: boolean; readonly muted: boolean; readonly learned: readonly string[]; readonly help: boolean }
/** Suasana kereta di jam ini, seperti yang diketahui semua orang Tokyo. */
export function moodAt(time: number): string {
  const h = (time / 3600) % 24;
  if (h >= 6.5 && h < 9.6) return 'Jam berangkat kerja: kereta ke pusat kota penuh.';
  if (h >= 16.6 && h < 20) return 'Jam pulang kerja: kereta ke luar kota penuh.';
  return h >= 22.5 || h < 2 ? 'Menjelang kereta terakhir: yang ke luar kota mulai penuh.' : 'Kereta lagi lenggang.';
}

export const learnKey = (station: StationId, serviceId: string) => `${station}|${serviceId}`;

export function playView(city: City, trip: Trip, j: Journey, x: PlayExtra): PlayView {
  const here = city.stations.get(j.ride ? currentCall(trip, j.ride).station : j.station)!;
  return {
    trip: tripCard(city, trip, x.mode), time: j.time, target: trip.target, place: here.name, placeKanji: here.kanji,
    where: j.ride ? 'kereta' : platformAt(city.plan(j.station), j.pos) ? 'peron' : 'aula', step: x.guide.step, speed: timeScale(j), stamina: j.stamina, spirit: j.spirit, help: x.help, pace: j.pace, exhausted: j.exhausted,
    primary: primaryOf(city, trip, j, boardable(city, trip, j) !== null)?.label ?? null, canWait: canWait(city, trip, j), waiting: j.waiting,
    riding: j.ride ? ridingView(city, trip, j, x) : null, notice: x.notice,
    rivals: x.opponents.map((o) => rivalView(city, o, j.time)), topView: x.topView, muted: x.muted,
  };
}

const STRIP = 7;
function ridingView(city: City, trip: Trip, j: Journey, x: PlayExtra): NonNullable<PlayView['riding']> {
  const ride = j.ride!, { line, kind } = ride.way.service, name = (id: StationId) => city.stations.get(id)!.name, stops = [];
  for (let i = Math.max(ride.boardIndex, ride.index - 1); stops.length < STRIP; i++) {
    const c = callOf(ride.way, ride.run, i, announcedDelay(trip, j.time));
    if (!c) break;
    stops.push({ name: name(c.station), time: c.arr, passed: i <= ride.index });
  }
  const next = callOf(ride.way, ride.run, ride.index + 1, trip.delay), goal = x.guide.alightAt ?? next?.station ?? null;
  const known = goal !== null && x.learned.includes(learnKey(goal, ride.way.service.id)) ? x.guide.exitCar ?? nearestCar(city, goal, ride.way.service.id) : null;
  return {
    line: line.name, color: line.color, letter: line.letter, kind, toward: trackOf(city, callOf(ride.way, ride.run, ride.boardIndex)!.station, ride.way.id)!.toward,
    stops, next: next ? name(next.station) : name(currentCall(trip, ride).station), car: ride.car, cars: CARS, alighting: ride.alight, nearExitCar: known, // keduanya dihitung dari 0
  };
}
