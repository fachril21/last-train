import type { ExitSide, StationId, Track } from '../types.ts';
import { type City, callOf, nextDeparture } from '../core/city.ts';
import { ASK_SECONDS, type Journey, currentCall, trainAt, crowdedOut, nearStaff } from '../core/journey.ts';
import { platformAt } from '../core/plan.ts';
import type { Leg } from '../core/router.ts';
import type { Trip } from '../core/trips.ts';
import { formatClock } from '../../core/time.ts';
import type { Step } from '../ui/model.ts';

/** Yang boleh terlihat di papan dan petunjuk: gangguan baru muncul setelah terjadi. */
export const announcedDelay = (trip: Trip, time: number) => (trip.delay && time >= trip.delay.from ? trip.delay : null);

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

export interface Guide { readonly step: Step | null; readonly trackId: string | null; readonly exit: ExitSide | null; readonly alightAt: StationId | null }
export const NO_GUIDE: Guide = { step: null, trackId: null, exit: null, alightAt: null }; // belum bertanya ke petugas
/** Petunjuk masih bisa diikuti. Kalau tidak, pemain boleh bertanya lagi. */
export const isUseful = (g: Guide): boolean => g.trackId !== null || g.exit !== null;
const plain = (text: string, detail: string): Step => ({ text, detail, color: null, letter: null });

export function trackOf(city: City, station: StationId, wayId: string): Track | null {
  return city.plan(station).platforms.flatMap((p) => p.tracks).find((t) => t.id === wayId) ?? null;
}

/** Apa yang harus dilakukan sekarang untuk mengikuti `legs`. Hanya untuk jawaban petugas dan uji otomatis: pemain yang belum bertanya tidak boleh melihatnya. */
export function guideOf(city: City, trip: Trip, j: Journey, legs: readonly Leg[]): Guide {
  const name = (id: StationId) => city.stations.get(id)!.name, leg = currentLeg(j, legs);
  if (j.ride) {
    const { line } = j.ride.way.service;
    const missed = legs.some((l) => l.way.id === j.ride!.way.id);
    if (!leg) return { step: { ...plain(missed ? 'Kelewatan!' : 'Kereta ini nggak ada di rencana', 'Turun di stasiun berikutnya'), color: line.color, letter: line.letter }, trackId: null, exit: null, alightAt: null };
    const left = stopsLeft(j, leg.to)!;
    return { step: { text: `Turun di ${name(leg.to)}`, detail: left > 1 ? `${left} stasiun lagi` : left === 1 ? 'Stasiun berikutnya' : 'Sekarang', color: line.color, letter: line.letter }, trackId: null, exit: null, alightAt: leg.to };
  }
  if (j.station === trip.to) return { step: plain('Keluar lewat gerbang mana saja', `Ini sudah ${name(trip.to)}`), trackId: null, exit: trip.exit, alightAt: null };
  const track = leg && trackOf(city, j.station, leg.way.id);
  if (!leg || !track) return { step: plain(`Nggak ada kereta ke ${name(trip.to)} dari sini`, 'Cek lagi papan jadwal'), trackId: null, exit: null, alightAt: null };
  const stop = city.stopsAt.get(j.station)!.find((s) => s.way.id === track.id)!, open = trainAt(city, j.station, track, j.time, trip.delay);
  const next = open && j.time < open.dep ? open : nextDeparture(stop, j.time, announcedDelay(trip, j.time)), { line, kind } = track.service;
  const here = platformAt(city.plan(j.station), j.pos)?.service.id === track.service.id;
  const when = next ? (j.time >= next.arr ? 'pintu terbuka sekarang!' : `berangkat ${formatClock(next.dep)}`) : null;
  if (!when) return { step: { ...plain('Kereta di jalur ini sudah habis malam ini', 'Tanya petugas lagi, atau cek papan jadwal'), color: line.color, letter: line.letter }, trackId: null, exit: null, alightAt: null };
  return {
    step: { text: `${here ? 'Naik' : 'Ke'} peron ${track.number}${here ? '' : `, ${line.name}`}`, detail: `${kind === 'cepat' ? 'Cepat' : 'Lokal'} ke ${track.toward}, ${when}`, color: line.color, letter: line.letter },
    trackId: track.id, exit: null, alightAt: null,
  };
}

/** Tombol E. asked: petunjuk petugas masih berlaku. */
export function primaryOf(city: City, trip: Trip, j: Journey, canBoard: boolean, asked: boolean): { action: 'board' | 'alight' | 'ask'; label: string } | null {
  if (!j.ride) {
    const crowded = canBoard ? null : crowdedOut(city, trip, j);
    if (canBoard) return { action: 'board', label: 'Naik' };
    if (crowded) return { action: 'board', label: crowded === 'semua' ? 'Penuh semua, tunggu kereta berikutnya' : 'Penuh, coba gerbong lain' };
    return !asked && nearStaff(city, j) ? { action: 'ask', label: `Tanya petugas (${ASK_SECONDS / 60} menit)` } : null;
  }
  const call = currentCall(trip, j.ride), open = j.time < call.dep && j.ride.index > j.ride.boardIndex;
  if (open) return { action: 'alight', label: `Turun sekarang di ${city.stations.get(call.station)!.name}` };
  const next = callOf(j.ride.way, j.ride.run, j.ride.index + 1, trip.delay);
  if (!next) return null;
  return { action: 'alight', label: j.ride.alight ? 'Batal turun' : `Turun di ${city.stations.get(next.station)!.name}` };
}
