import { CARS, type Platform } from '../types.ts';
import { type City, type Departure, callOf, kmBetween, nextDeparture } from './city.ts';
import type { Delay, Stop, Way } from './city.ts';
import { hash } from './rng.ts';

/** Seberapa penuh tiap gerbong. 1 = tidak muat lagi. Sama untuk kereta yang sama, jadi adil untuk Rute Harian dan Tantang teman. */
const MORNING = { at: 8, wide: 1.1 }, EVENING = { at: 18.3, wide: 1.6 }, LATE = { at: 23.8, wide: 0.9 };
const QUIET = 0.24, MORNING_IN = 0.95, MORNING_OUT = 0.32, EVENING_OUT = 0.86, EVENING_IN = 0.36, LATE_OUT = 0.5, LUCK = 0.4;
const NEAR_STAIR = 1.16, MIDDLE = 1, FAR_CAR = 0.82, MAX_IN_ROW = 2, CENTRE = 'tokyo';

const bump = (h: number, p: { readonly at: number; readonly wide: number }) => Math.exp(-(((h - p.at) / p.wide) ** 2));
const chance = (way: Way, run: number) => (hash(`${way.id}#${run}`) % 1000) / 1000;

/** 1 = menuju pusat kota, -1 = menjauh. */
function inward(city: City, d: Departure): number {
  const n = d.way.stops.length, here = city.stations.get(d.station)!, next = city.stations.get(d.way.stops[(d.index + 1) % n]!)!, centre = city.stations.get(CENTRE) ?? here;
  return Math.max(-1, Math.min(1, (kmBetween(here, centre) - kmBetween(next, centre)) / Math.max(0.2, kmBetween(here, next))));
}

/** Kepadatan rata-rata kereta ini saat meninggalkan stasiun, sebelum dibagi per gerbong. */
function demand(city: City, d: Departure): number {
  const plain = callOf(d.way, d.run, d.index)!, h = (plain.dep / 3600) % 24, into = (inward(city, d) + 1) / 2, busy = 0.72 + 0.4 * city.stations.get(d.station)!.crowd;
  const morning = bump(h, MORNING) * (MORNING_OUT + (MORNING_IN - MORNING_OUT) * into), evening = bump(h, EVENING) * (EVENING_OUT + (EVENING_IN - EVENING_OUT) * into), late = Math.max(bump(h, LATE), bump(h + 24, LATE)) * LATE_OUT * (1 - into);
  return (QUIET + morning + evening + late) * busy * (1 + (chance(d.way, d.run) - 0.5) * LUCK);
}

/** Orang menumpuk di gerbong dekat tangga. */
function share(p: Platform, car: number): number {
  const near = p.wing === 'selatan' ? car : CARS - 1 - car, gap = p.far ? Math.min(near, CARS - 1 - near) : near;
  return gap === 0 ? NEAR_STAIR : gap === CARS - 1 ? FAR_CAR : p.far ? 0.92 : MIDDLE - (gap - 1) * 0.06;
}

const lightest = (p: Platform) => Math.min(...Array.from({ length: CARS }, (_, c) => share(p, c)));

export function loadsOf(city: City, d: Departure): number[] {
  const p = city.plan(d.station).platforms.find((q) => q.service.id === d.way.service.id)!, least = lightest(p);
  let mean = demand(city, d);
  if (mean * least >= 1) {
    // Paling banyak MAX_IN_ROW kereta penuh berturut-turut; yang sesudahnya selalu menyisakan tempat.
    let before = 0;
    while (before < MAX_IN_ROW * 4 && callOf(d.way, d.run - before - 1, d.index) && demand(city, { ...d, run: d.run - before - 1 }) * least >= 1) before++;
    if (before % (MAX_IN_ROW + 1) === MAX_IN_ROW) mean = 0.97 / least;
  }
  return Array.from({ length: CARS }, (_, c) => mean * share(p, c));
}
export const isFull = (load: number): boolean => load >= 1;

const CAR_WALK = 22; // detik game untuk lari melewati satu gerbong
/** Detik tambahan untuk mencapai gerbong terdekat dari tangga yang masih muat. Infinity = penuh semua. */
function reach(city: City, d: Departure): number {
  const south = city.plan(d.station).platforms.find((q) => q.service.id === d.way.service.id)!.wing === 'selatan';
  return Math.min(...loadsOf(city, d).map((load, c) => (isFull(load) ? Infinity : (south ? c : CARS - 1 - c) * CAR_WALK)));
}

/** Kereta berikutnya yang masih punya tempat, dan gerbongnya sempat dikejar. */
export function nextWithRoom(city: City, stop: Stop, ready: number, delay: Delay | null): Departure | null {
  let d = nextDeparture(stop, ready, delay);
  for (let i = 0; d && i <= MAX_IN_ROW + 1 && d.dep < ready + reach(city, d); i++) d = nextDeparture(stop, d.dep + 1, delay);
  return d;
}
