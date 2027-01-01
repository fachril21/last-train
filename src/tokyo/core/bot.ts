import { type City, nextDeparture } from './city.ts';
import { isFull, loadsOf } from './kepadatan.ts';
import { exitPoint } from './plan.ts';
import { IDLE, type Input, type Journey, boardable, canWait, currentCall, goalAt, nearestCar, step } from './journey.ts';
import { distance } from './move.ts';
import type { Leg } from './router.ts';
import type { Trip } from './trips.ts';

export interface BotStyle { readonly hurry: boolean; readonly read?: number } // read: detik game berhenti membaca sebelum tiap ruas
const DT = 1 / 20, MAX_STEPS = 60_000, BOARDING = 6; // detik game; kereta yang sisa waktunya kurang dari ini tidak dikejar

/** Pemain otomatis yang menjalani satu daftar ruas lewat aturan game yang sama dengan manusia. Dipakai untuk menguji desain. */
export function playRoute(city: City, trip: Trip, start: Journey, legs: readonly Leg[], style: BotStyle): Journey {
  const read = (s: Journey, leg: number): Journey => (legs[leg] ? { ...s, time: s.time + (style.read ?? 0) } : s);
  let j = read(start, 0), at = 0;
  for (let i = 0; i < MAX_STEPS && j.phase !== 'arrived' && j.phase !== 'lost'; i++) {
    if (j.phase === 'station' && j.ridden.length > at) { at = j.ridden.length; j = read(j, at); }
    j = step(city, trip, j, decide(city, trip, j, legs, at, style), DT);
  }
  return j;
}

function decide(city: City, trip: Trip, j: Journey, legs: readonly Leg[], at: number, style: BotStyle): Input {
  const leg = legs[at];
  if (j.ride) {
    const { way, index } = j.ride, call = currentCall(trip, j.ride), stopAt = (i: number) => way.stops[i % way.stops.length];
    // E saat pintu terbuka = turun sekarang, jadi minta turun hanya setelah pintu tertutup.
    const goal = call.station === leg?.to, coming = j.time >= call.dep && stopAt(index + 1) === leg?.to;
    const best = style.hurry && leg ? nearestCar(city, leg.to, j.ride.way.service.id, goalAt(city, trip, legs, leg.to))! : j.ride.car, car = Math.sign(best - j.ride.car) as 1 | -1 | 0;
    return { ...IDLE, ...(car ? { car } : {}), action: (goal || coming) && !j.ride.alight ? 'alight' : 'skip' };
  }
  const plan = city.plan(j.station);
  if (!leg) return go(j, exitPoint(plan, trip.exit), style);
  const ready = boardable(city, trip, j), track = plan.platforms.flatMap((p) => p.tracks).find((t) => t.id === leg.way.id)!;
  if (ready?.train.way === leg.way) return { ...IDLE, action: 'board' };
  // Yang santai berdiri di gerbong 2; yang buru-buru di pintu terdekat dari tangga.
  const near = style.hurry ? nearestCar(city, j.station, leg.way.service.id)! : 1, stop = city.stopsAt.get(j.station)!.find((s) => s.way === leg.way)!, coming = nextDeparture(stop, j.time + BOARDING, trip.delay);
  // Gerbong penuh terlihat dari peron, jadi keduanya pindah ke gerbong terdekat yang masih muat.
  const room = coming ? loadsOf(city, coming).map((load, c) => ({ c, load })).filter((x) => !isFull(x.load)).sort((a, b) => Math.abs(a.c - near) - Math.abs(b.c - near))[0]?.c : undefined;
  const door = track.doors[(room ?? near) * 3 + 1]!;
  if (distance(j.pos, door) > 0.4) return go(j, door, style);
  return canWait(city, trip, j) && !j.waiting ? { ...IDLE, action: 'wait' } : IDLE;
}

function go(j: Journey, to: { x: number; z: number }, style: BotStyle): Input {
  const end = j.path.at(-1), going = end && distance(end, { x: Math.floor(to.x) + 0.5, z: Math.floor(to.z) + 0.5 }) < 0.1;
  return { ...IDLE, run: style.hurry && !j.exhausted, ...(going ? {} : { target: to }) };
}
