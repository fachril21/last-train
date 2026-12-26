import type { ExitSide, StationId, Track } from '../types.ts';
import { type City, callOf, nextDeparture } from '../core/city.ts';
import { type Journey, currentCall, originOf, trainAt, crowdedOut, goalAt, nearestCar } from '../core/journey.ts';
import { platformAt } from '../core/plan.ts';
import { type AskQuery, type Leg, type Route, phoneRoutes } from '../core/router.ts';
import type { Trip } from '../core/trips.ts';
import { formatClock } from '../../core/time.ts';
import type { Step } from '../ui/model.ts';

const PHONE_LAG = 180; // detik game sebelum HP tahu ada gangguan

export const phoneDelay = (trip: Trip, time: number) => (trip.delay && time >= trip.delay.from + PHONE_LAG ? trip.delay : null);

/** Yang boleh terlihat di papan dan petunjuk: gangguan baru muncul setelah terjadi. */
export const announcedDelay = (trip: Trip, time: number) => (trip.delay && time >= trip.delay.from ? trip.delay : null);

/** Pertanyaan ke HP dari posisi sekarang. Saat di kereta: tetap naik sampai salah satu stasiun berikutnya. */
export function askFromHere(city: City, trip: Trip, j: Journey): AskQuery {
  const delay = phoneDelay(trip, j.time), base = { to: trip.to, exit: trip.exit, delay };
  if (!j.ride) return { ...base, origins: [{ at: originOf(city, j), legs: [] }] };
  const { way, run, boardIndex, index } = j.ride, start = callOf(way, run, boardIndex, trip.delay)!, origins: { at: AskQuery['origins'][number]['at']; legs: Leg[] }[] = [];
  const end = way.lapRuns ? index + way.stops.length : way.stops.length;
  for (let i = index + 1; i < end; i++) {
    const c = callOf(way, run, i, delay);
    if (!c) break;
    origins.push({ at: { station: c.station, time: c.arr, serviceId: way.service.id }, legs: [{ way, run, fromIndex: boardIndex, toIndex: i, from: start.station, to: c.station, dep: start.dep, arr: c.arr }] });
  }
  return { ...base, origins };
}

export const askPhone = (city: City, trip: Trip, j: Journey): Route[] => phoneRoutes(city, askFromHere(city, trip, j));

/** Berapa pemberhentian lagi sampai `to`. 0 = sedang berhenti di sana. null = tidak dilewati atau sudah kelewatan. */
export function stopsLeft(j: Journey, to: StationId): number | null {
  const { way, boardIndex, index } = j.ride!, n = way.stops.length, end = way.lapRuns ? boardIndex + n : n;
  for (let i = boardIndex + 1; i < end; i++) if (way.stops[i % n] === to) return i >= index ? i - index : null;
  return null;
}

/** Ruas rencana yang sedang relevan. null = pemain keluar dari rencana. */
export function currentLeg(j: Journey, legs: readonly Leg[]): Leg | null {
  if (j.ride) return legs.find((l) => l.way.id === j.ride!.way.id && stopsLeft(j, l.to) !== null) ?? null;
  return legs.find((l) => l.from === j.station) ?? legs.find((l) => passes(l, j.station)) ?? null;
}

/** Turun terlalu cepat: stasiunnya masih di tengah ruas, jadi naik jalur yang sama lagi. */
function passes(l: Leg, station: StationId): boolean {
  for (let i = l.fromIndex + 1; i < l.toIndex; i++) if (l.way.stops[i % l.way.stops.length] === station) return true;
  return false;
}

export interface Guide { readonly step: Step; readonly trackId: string | null; readonly exit: ExitSide | null; readonly alightAt: StationId | null; readonly exitCar?: number | null; readonly help: boolean }
const plain = (text: string, detail: string): Step => ({ text, detail, color: null, letter: null });

export function trackOf(city: City, station: StationId, wayId: string): Track | null {
  return city.plan(station).platforms.flatMap((p) => p.tracks).find((t) => t.id === wayId) ?? null;
}

/** help: sebutkan nomor peron. Tanpa itu pemain mencarinya sendiri di papan; trackId dan exit tetap diisi untuk aturan game. */
export function guideOf(city: City, trip: Trip, j: Journey, legs: readonly Leg[], help: boolean): Guide {
  const name = (id: StationId) => city.stations.get(id)!.name, leg = currentLeg(j, legs);
  if (j.ride) {
    const { line } = j.ride.way.service;
    const missed = legs.some((l) => l.way.id === j.ride!.way.id);
    if (!leg) return { step: { ...plain(missed ? 'Kelewatan!' : 'Kereta ini nggak ada di rencana', 'Buka HP, atau turun di stasiun berikutnya'), color: line.color, letter: line.letter }, trackId: null, exit: null, alightAt: null, help };
    const left = stopsLeft(j, leg.to)!;
    return { step: { text: `Turun di ${name(leg.to)}`, detail: left > 1 ? `${left} stasiun lagi` : left === 1 ? 'Stasiun berikutnya' : 'Sekarang', color: line.color, letter: line.letter }, trackId: null, exit: null, alightAt: leg.to, exitCar: nearestCar(city, leg.to, j.ride.way.service.id, goalAt(city, trip, legs, leg.to)), help };
  }
  if (j.station === trip.to) return { step: plain(`Keluar lewat Pintu ${city.plan(trip.to).exitNames[trip.exit]} ${trip.exit === 'barat' ? '西口' : '東口'}`, `${name(trip.to)}, tinggal lewat gerbang`), trackId: null, exit: trip.exit, alightAt: null, help };
  const track = leg && trackOf(city, j.station, leg.way.id);
  if (!leg || !track) return { step: plain('Rencananya meleset', 'Buka HP buat cari rute dari sini'), trackId: null, exit: null, alightAt: null, help };
  const stop = city.stopsAt.get(j.station)!.find((s) => s.way.id === track.id)!, open = trainAt(city, j.station, track, j.time, trip.delay);
  const next = open && j.time < open.dep ? open : nextDeparture(stop, j.time, announcedDelay(trip, j.time)), { line, kind } = track.service;
  const here = platformAt(city.plan(j.station), j.pos)?.service.id === track.service.id;
  const when = next ? (j.time >= next.arr ? 'pintu terbuka sekarang!' : `berangkat ${formatClock(next.dep)}`) : 'sudah habis malam ini';
  return {
    step: { text: help ? `${here ? 'Naik' : 'Ke'} peron ${track.number}${here ? '' : `, ${line.name}`}` : `Naik ${line.name}`, detail: `${kind === 'cepat' ? 'Cepat' : 'Lokal'} ke ${track.toward}, ${when}`, color: line.color, letter: line.letter },
    trackId: track.id, exit: null, alightAt: null, help,
  };
}

/** Tombol E. */
export function primaryOf(city: City, trip: Trip, j: Journey, canBoard: boolean): { action: 'board' | 'alight'; label: string } | null {
  if (!j.ride) {
    const crowded = canBoard ? null : crowdedOut(city, trip, j);
    return canBoard ? { action: 'board', label: 'Naik' } : crowded ? { action: 'board', label: crowded === 'semua' ? 'Penuh semua, tunggu kereta berikutnya' : 'Penuh, coba gerbong lain' } : null;
  }
  const call = currentCall(trip, j.ride), open = j.time < call.dep && j.ride.index > j.ride.boardIndex;
  if (open) return { action: 'alight', label: `Turun sekarang di ${city.stations.get(call.station)!.name}` };
  const next = callOf(j.ride.way, j.ride.run, j.ride.index + 1, trip.delay);
  if (!next) return null;
  return { action: 'alight', label: j.ride.alight ? 'Batal turun' : `Turun di ${city.stations.get(next.station)!.name}` };
}
