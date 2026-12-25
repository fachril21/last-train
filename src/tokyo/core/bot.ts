import { CARS } from '../types.ts';
import type { City } from './city.ts';
import { IDLE, type Input, type Journey, boardable, canWait, currentCall, nearestCar, step } from './journey.ts';
import { distance } from './move.ts';
import type { Leg } from './router.ts';
import type { Trip } from './trips.ts';

export interface BotStyle { readonly hurry: boolean }
const DT = 1 / 20, MAX_STEPS = 60_000;

/** Pemain otomatis yang menjalani satu daftar ruas lewat aturan game yang sama dengan manusia. Dipakai untuk menguji desain. */
export function playRoute(city: City, trip: Trip, start: Journey, legs: readonly Leg[], style: BotStyle): Journey {
  let j = start, at = 0;
  for (let i = 0; i < MAX_STEPS && j.phase !== 'arrived' && j.phase !== 'lost'; i++) {
    if (j.phase === 'station' && j.ridden.length > at) at = j.ridden.length;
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
    const best = style.hurry && leg ? nearestCar(city, leg.to, j.ride.way.service.id)! : j.ride.car, car = Math.sign(best - j.ride.car) as 1 | -1 | 0;
    return { ...IDLE, ...(car ? { car } : {}), ...((goal || coming) && !j.ride.alight ? { action: 'alight' as const } : {}) };
  }
  const plan = city.plan(j.station);
  if (!leg) return go(j, { x: trip.exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: 7.5 }, style);
  const ready = boardable(city, trip, j), track = plan.platforms.flatMap((p) => p.tracks).find((t) => t.id === leg.way.id)!;
  if (ready?.train.way === leg.way) return { ...IDLE, action: 'board' };
  // Yang santai berdiri di gerbong 2; yang buru-buru di pintu terdekat dari tangga.
  const near = nearestCar(city, j.station, leg.way.service.id)!, door = track.doors[(style.hurry ? near : Math.min(CARS - 1, 1)) * 3 + 1]!;
  if (distance(j.pos, door) > 0.4) return go(j, door, style);
  return canWait(city, trip, j) && !j.waiting ? { ...IDLE, action: 'wait' } : IDLE;
}

function go(j: Journey, to: { x: number; z: number }, style: BotStyle): Input {
  const end = j.path.at(-1), going = end && distance(end, { x: Math.floor(to.x) + 0.5, z: Math.floor(to.z) + 0.5 }) < 0.1;
  return { ...IDLE, run: style.hurry && !j.exhausted, ...(going ? {} : { target: to }) };
}
