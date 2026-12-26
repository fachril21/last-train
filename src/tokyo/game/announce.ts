import type { Announcement } from '../audio/kalimat.ts';
import { type City, callOf } from '../core/city.ts';
import { isFull, loadsOf } from '../core/kepadatan.ts';
import { currentCall, facingTrack, trainAt } from '../core/journey.ts';
import { directionIds } from '../core/plan.ts';
import type { StationId } from '../types.ts';
import type { Session, Signal } from './session.ts';

const MAX_TRANSFERS = 3;

function transfersAt(city: City, station: StationId, except: string): string[] {
  const lines = city.plan(station).platforms.map((p) => p.service.line.id);
  return [...new Set(lines)].filter((id) => id !== except).slice(0, MAX_TRANSFERS);
}

/** Pengumuman yang terdengar untuk satu kejadian. null = tidak ada. */
export function announcementFor(signal: Signal, s: Session): Announcement | null {
  const { city, trip, journey: j } = s, track = j.ride ? null : facingTrack(city, j);
  const shut = trip.closure?.station === j.station ? trip.closure : null;
  if (signal === 'turun' && shut) return { kind: 'tutup', track: city.plan(j.station).platforms.find((p) => p.service.id === shut.serviceId)!.tracks[0].number };
  if (signal === 'gangguan') return { kind: 'gangguan', line: trip.delay!.lineId, minutes: Math.round(trip.delay!.seconds / 60) };
  if (track) {
    const { service } = track, toward = directionIds(service, track.dir, j.station).filter((id) => id !== j.station); // kosong = berakhir di sini
    const train = signal === 'pintu' ? trainAt(city, j.station, track, j.time, trip.delay) : null;
    if (train) return loadsOf(city, train).every(isFull) ? { kind: 'penuh', track: track.number } : null;
    if (signal === 'masuk') return { kind: 'datang', track: track.number, line: service.line.id, service: service.kind, toward };
    return signal === 'berangkat' ? { kind: 'menutup', track: track.number } : null;
  }
  if (!j.ride) return null;
  const { way } = j.ride, { service } = way, now = currentCall(trip, j.ride), next = callOf(way, j.ride.run, j.ride.index + 1, trip.delay);
  if (!next) return null;
  if (signal === 'berangkat') return { kind: 'berangkat', line: service.line.id, service: service.kind, toward: directionIds(service, way.dir, now.station), next: next.station };
  if (signal !== 'menjelang') return null;
  const last = callOf(way, j.ride.run, j.ride.index + 2, trip.delay) === null;
  return last ? { kind: 'terakhir', station: next.station } : { kind: 'berikutnya', station: next.station, transfers: transfersAt(city, next.station, service.line.id) };
}
