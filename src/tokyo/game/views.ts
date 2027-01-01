import { CARS, type StationId } from '../types.ts';
import { formatClock } from '../../core/time.ts';
import { type City, callOf, departuresAt } from '../core/city.ts';
import { type Journey, type Mark, boardable, canWait, currentCall, goalAt, nearestCar, timeScale } from '../core/journey.ts';
import { platformAt } from '../core/plan.ts';
import type { Leg } from '../core/router.ts';
import type { Trip } from '../core/trips.ts';
import type { LegView, Mode, PlayView, Rival, TripCard } from '../ui/model.ts';
import type { DepartureRow } from '../world/station/index.ts';
import { type Guide, isUseful, announcedDelay, primaryOf, trackOf } from './guide.ts';

export const tripCard = (city: City, trip: Trip, mode: Mode): TripCard =>
  ({ mode, from: city.stations.get(trip.from)!, to: city.stations.get(trip.to)!, start: trip.start, target: trip.target, deadline: trip.deadline });

export function legView(city: City, leg: Leg): LegView {
  const { line } = leg.way.service, n = leg.way.stops.length;
  return {
    lineId: line.id, letter: line.letter, lineName: line.name, color: line.color, from: city.stations.get(leg.from)!.name, to: city.stations.get(leg.to)!.name,
    stopIds: Array.from({ length: leg.toIndex - leg.fromIndex + 1 }, (_, i) => leg.way.stops[(leg.fromIndex + i) % n]!), dep: leg.dep, arr: leg.arr,
  };
}

/** Kereta berikutnya di setiap rel. Semuanya, karena papan di peron dan kepala tangga mencari relnya di sini. */
export function departureRows(city: City, trip: Trip, j: Journey): DepartureRow[] {
  return departuresAt(city, j.station, j.time, announcedDelay(trip, j.time), 1).map((d) => {
    const track = trackOf(city, j.station, d.way.id)!, { line, kind } = d.way.service, late = trip.delay?.lineId === line.id && j.time >= trip.delay.from;
    return { trackNumber: track.number, letter: line.letter, color: line.color, kind, toward: track.toward, time: formatClock(d.dep), note: late ? 'Terlambat' : j.time >= d.arr ? 'Pintu terbuka' : '' };
  });
}

export interface Opponent { readonly id: string; readonly label: string; readonly color: string; readonly marks: readonly Mark[]; readonly arrive: number }
/** Hanya status: stasiun lawan akan membocorkan rute. */
export const rivalView = (o: Opponent, time: number): Rival =>
  ({ id: o.id, label: o.label, color: o.color, status: time >= o.arrive ? `sampai ${formatClock(o.arrive)}` : 'masih di jalan' });
/** Tempat lawan di peta hasil. */
export const rivalStation = (o: Opponent, time: number): StationId => (o.marks.filter((m) => m.time <= time).at(-1) ?? o.marks[0]!).station;

export interface PlayExtra { readonly mode: Mode; readonly guide: Guide; readonly opponents: readonly Opponent[]; readonly notice: string | null; readonly topView: boolean; readonly muted: boolean; readonly learned: readonly string[] }
/** Suasana kereta di jam ini, seperti yang diketahui semua orang Tokyo. */
export function moodAt(time: number): string {
  const h = (time / 3600) % 24;
  if (h >= 6.5 && h < 9.6) return 'Jam berangkat kerja: kereta ke pusat kota penuh.';
  if (h >= 16.6 && h < 20) return 'Jam pulang kerja: kereta ke luar kota penuh.';
  return h >= 22.5 || h < 2 ? 'Menjelang kereta terakhir: yang ke luar kota mulai penuh.' : 'Kereta lagi lenggang.';
}

export const learnKey = (station: StationId, serviceId: string) => `${station}|${serviceId}`;

export const whereOf = (city: City, j: Journey): PlayView['where'] => (j.ride ? 'kereta' : platformAt(city.plan(j.station), j.pos) ? 'peron' : 'aula');

export function playView(city: City, trip: Trip, j: Journey, x: PlayExtra): PlayView {
  const here = city.stations.get(j.ride ? currentCall(trip, j.ride).station : j.station)!;
  return {
    trip: tripCard(city, trip, x.mode), time: j.time, place: here.name, placeKanji: here.kanji,
    where: whereOf(city, j), step: x.guide.step, speed: timeScale(j), stamina: j.stamina, spirit: j.spirit, pace: j.pace, exhausted: j.exhausted,
    primary: primaryOf(city, trip, j, boardable(city, trip, j) !== null, isUseful(x.guide))?.label ?? null, canWait: canWait(city, trip, j), waiting: j.waiting,
    riding: j.ride ? ridingView(city, trip, j, x) : null, notice: x.notice,
    rivals: x.opponents.map((o) => rivalView(o, j.time)), topView: x.topView, muted: x.muted,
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
  const next = callOf(ride.way, ride.run, ride.index + 1, trip.delay), goal = next?.station ?? null;
  const known = goal !== null && x.learned.includes(learnKey(goal, ride.way.service.id)) ? nearestCar(city, goal, ride.way.service.id, goalAt(city, trip, [], goal)) : null;
  return {
    line: line.name, color: line.color, letter: line.letter, kind, toward: trackOf(city, callOf(ride.way, ride.run, ride.boardIndex)!.station, ride.way.id)!.toward,
    stops, next: next ? name(next.station) : name(currentCall(trip, ride).station), car: ride.car, cars: CARS, alighting: ride.alight, nearExitCar: known, // keduanya dihitung dari 0
  };
}
