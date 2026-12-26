import { type City, callOf } from './city.ts';
import { isFull, loadsOf } from './kepadatan.ts';
import { type Journey, goalAt, nearestCar } from './journey.ts';
import type { Trip } from './trips.ts';

export interface Loss { readonly text: string; readonly minutes: number }
const LONG_WAIT = 150, CAR_SECONDS = 20; // jalan satu gerbong di peron, detik game
const MAX_LOSSES = 3;

/** Di mana waktunya hilang, dari yang paling mahal. */
export function lossesOf(city: City, trip: Trip, j: Journey): Loss[] {
  const name = (id: string) => city.stations.get(id)!.name;
  const waits = j.ridden.map(({ leg, reachedPlatform }) => ({ seconds: leg.dep - reachedPlatform, text: `Nunggu kereta di ${name(leg.from)}` })).filter((w) => w.seconds >= LONG_WAIT);
  const legs = j.ridden.map((r) => r.leg);
  const cars = j.ridden.flatMap(({ leg, car }) => {
    const best = nearestCar(city, leg.to, leg.way.service.id, goalAt(city, trip, legs, leg.to));
    // Gerbong yang penuh saat naik bukan salah pemain.
    const full = best !== null && isFull(loadsOf(city, callOf(leg.way, leg.run, leg.fromIndex, trip.delay)!)[best]!);
    const off = best === null || full ? 0 : Math.abs(best - car);
    return off ? [{ seconds: off * CAR_SECONDS, text: `Turun dari gerbong ${car + 1} di ${name(leg.to)}, padahal tangganya dekat gerbong ${best! + 1}` }] : [];
  });
  const onDelayed = trip.delay && j.ridden.some(({ leg }) => leg.way.service.line.id === trip.delay!.lineId && leg.arr >= trip.delay!.from);
  const late = onDelayed ? [{ seconds: trip.delay!.seconds, text: 'Tetap naik jalur yang lagi terganggu' }] : [];
  return [...waits, ...cars, ...late].sort((a, b) => b.seconds - a.seconds).slice(0, MAX_LOSSES).map((l) => ({ text: l.text, minutes: Math.max(1, Math.round(l.seconds / 60)) }));
}
