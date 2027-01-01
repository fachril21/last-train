import type { StationId } from '../types.ts';
import { type City, type Delay, type Departure, type Way, callOf } from './city.ts';
import { isFull, loadsOf, nextWithRoom } from './kepadatan.ts';
import { type Journey, type Ridden, gateOf, goalAt, nearestCar } from './journey.ts';
import { BEST_PACE, type Leg, type Query, type Route, callsAfter, fewestLegs, findRoute, walkSeconds } from './router.ts';
import type { Trip } from './trips.ts';

export interface Loss { readonly text: string; readonly minutes: number }
const LONG_WAIT = 150, CAR_SECONDS = 20; // jalan satu gerbong di peron, detik game
const MAX_LOSSES = 3;
const MIN_SLIP = 150, MIN_EARLY = 60; // selisih di bawah ini bisa cuma beda satu kereta

/** Satu kesalahan. first..last: ruas yang kena; menunggu dan gerbong sesudahnya sudah termasuk di `seconds`. delayed: gangguannya juga sudah termasuk. */
interface Slip { readonly text: string; readonly seconds: number; readonly first: number; readonly last: number; readonly delayed: boolean }
/** Ruas berurutan di layanan dan arah yang sama, dianggap satu kali naik. tail: ruas terakhirnya. */
interface Trek { readonly first: number; readonly last: number; readonly leg: Leg; readonly tail: Leg }
interface Ask { readonly city: City; readonly trip: Trip; readonly known: Delay | null } // known: gangguan yang ikut dihitung

/** Di mana waktunya hilang, dari yang paling mahal. */
export function lossesOf(city: City, trip: Trip, j: Journey): Loss[] {
  const name = (id: StationId) => city.stations.get(id)!.name, used: Trip = { ...trip, exit: gateOf(city, j) ?? trip.exit }, slips = slipsOf(city, used, j);
  const waits = j.ridden.flatMap(({ leg, reachedPlatform }, i) => {
    const seconds = leg.dep - reachedPlatform, caused = slips.some((s) => i > s.first && i <= s.last + 1);
    return seconds >= LONG_WAIT && !caused ? [{ seconds, text: `Nunggu kereta di ${name(leg.from)}` }] : [];
  });
  const legs = j.ridden.map((r) => r.leg);
  const cars = j.ridden.flatMap(({ leg, car }, i) => {
    if (slips.some((s) => i >= s.first && i <= s.last)) return [];
    const best = nearestCar(city, leg.to, leg.way.service.id, goalAt(city, used, legs.slice(i + 1), leg.to));
    // Gerbong yang penuh saat naik bukan salah pemain.
    const full = best !== null && isFull(loadsOf(city, callOf(leg.way, leg.run, leg.fromIndex, trip.delay)!)[best]!);
    const off = best === null || full ? 0 : Math.abs(best - car);
    return off ? [{ seconds: off * CAR_SECONDS, text: `Turun dari gerbong ${car + 1} di ${name(leg.to)}, padahal tangganya dekat gerbong ${best! + 1}` }] : [];
  });
  // Hanya salah kalau kabarnya sudah ada saat naik dan rute tercepat menghindari jalur itu.
  const onDelayed = !trip.best.legs.some((leg) => isHit(leg, trip.delay)) && legs.some((leg, i) => isHit(leg, trip.delay) && leg.dep >= trip.delay!.from && !slips.some((s) => s.delayed && i >= s.first));
  const late = onDelayed ? [{ seconds: trip.delay!.seconds, text: 'Tetap naik jalur yang lagi terganggu' }] : [];
  return [...slips, ...waits, ...cars, ...late].sort((a, b) => b.seconds - a.seconds).slice(0, MAX_LOSSES).map((l) => ({ text: l.text, minutes: Math.max(1, Math.round(l.seconds / 60)) }));
}

const isHit = (leg: Leg, delay: Delay | null) => delay !== null && leg.way.service.line.id === delay.lineId && leg.arr >= delay.from;

function slipsOf(city: City, trip: Trip, j: Journey): Slip[] {
  return treksOf(j.ridden).flatMap((trek, i, treks) => {
    const early = earlyOf(city, trip, j.ridden, trek), next = treks[i + 1]?.leg;
    const slip = next && turnedBack(trek.leg, next) ? returnOf(city, trip, trek, next, early) : fairSlip(city, trip, trek, j.time, early);
    return slip ? [slip, ...(slip.text.startsWith('Kelewatan') ? early : [])] : early;
  });
}

/** Gangguan yang belum diumumkan saat naik bukan alasan menuduh, dan tidak boleh dituduh kalau nyatanya pilihan pemain lebih baik: harus salah di kedua keadaan. */
function fairSlip(city: City, trip: Trip, trek: Trek, end: number, early: readonly Slip[]): Slip | null {
  const { delay } = trip, real = slipOf({ city, trip, known: delay }, trek, end, early);
  if (!real || !delay || delay.from <= trek.leg.dep) return real;
  const plain = slipOf({ city, trip, known: null }, trek, end, early);
  return plain && plain.seconds < real.seconds ? plain : plain && real;
}

function treksOf(ridden: readonly Ridden[]): Trek[] {
  return ridden.reduce<Trek[]>((all, { leg }, i) => {
    const before = all.at(-1);
    return before?.leg.way === leg.way ? [...all.slice(0, -1), { ...before, last: i, tail: leg, leg: { ...before.leg, to: leg.to, toIndex: before.leg.toIndex + leg.toIndex - leg.fromIndex, arr: leg.arr } }] : [...all, { first: i, last: i, leg, tail: leg }];
  }, []);
}

/** Turun lalu naik lagi kereta sesudahnya: bandingkan dengan tetap di kereta yang pertama. */
function earlyOf(city: City, trip: Trip, ridden: readonly Ridden[], trek: Trek): Slip[] {
  return ridden.slice(trek.first, trek.last).flatMap(({ leg }, k) => {
    const i = trek.first + k, next = ridden[i + 1]!.leg, stayed = callOf(leg.way, leg.run, leg.toIndex + next.toIndex - next.fromIndex, trip.delay);
    const seconds = stayed ? next.arr - stayed.arr : 0;
    return seconds >= MIN_EARLY ? [{ text: `Turun terlalu cepat di ${city.stations.get(leg.to)!.name}`, seconds, first: i, last: i, delayed: false }] : [];
  });
}

const search = ({ city, trip, known }: Ask, origins: Query['origins']) => (origins.length ? findRoute(city, { origins, to: trip.to, exit: trip.exit, pace: BEST_PACE, crowdAware: true, delay: known }) : null);

/** Jumlah ruas paling sedikit dari peron ini ke tujuan. */
const hopsFrom = ({ city, trip, known }: Ask, station: StationId, time: number, way: Way) => fewestLegs(city, { origins: [{ at: { station, time, serviceId: way.service.id }, legs: [] }], to: trip.to, exit: trip.exit, delay: known })?.legs.length ?? Infinity;

/** Semua tempat turun dari satu kereta, sebagai titik awal pencarian. */
const seats = (d: Departure, known: Delay | null): Query['origins'] => callsAfter(d, known).map((c) => ({
  at: { station: c.station, time: c.arr, serviceId: d.way.service.id }, legs: [{ way: d.way, run: d.run, fromIndex: d.index, toIndex: c.index, from: d.station, to: c.station, dep: d.dep, arr: c.arr }],
}));

/** Kereta lain di jalur yang sama, dari peron tempat pemain naik. */
function others({ city, known }: Ask, { way, from, dep }: Leg, dir: Way['dir']): Query['origins'] {
  return city.stopsAt.get(from)!.filter((s) => s.way !== way && s.way.service.line === way.service.line && s.way.dir === dir).flatMap((stop) => {
    const d = nextWithRoom(city, stop, dep + walkSeconds(city, from, way.service.id, stop.way.service.id, 'barat', BEST_PACE), known);
    return d ? seats(d, known) : [];
  });
}

/** Stasiun ini dilewati atau disinggahi, termasuk oleh kereta cepat yang tidak berhenti di situ. */
function touches({ way, from, to }: Leg, id: StationId): boolean {
  const { stops } = way.service.line, n = stops.length, at = (s: StationId) => stops.indexOf(s), ahead = (s: StationId) => ((at(s) - at(from)) * way.dir + n) % n;
  return at(id) >= 0 && ahead(id) <= (ahead(to) || n);
}
const comesBack = (route: Route, id: StationId) => route.legs.slice(1).some((l) => touches(l, id));

/** Pemain berbalik di jalur yang sama, melewati tempat naiknya atau turun di stasiun yang tadi dilewati. */
const turnedBack = (leg: Leg, next: Leg) => next.way.service.line === leg.way.service.line && next.way.dir !== leg.way.dir && next.to !== leg.from && (touches(next, leg.from) || touches(leg, next.to));

/** Kesalahan yang diperbaiki pemain sendiri: bandingkan jam tibanya dengan kereta yang seharusnya, di stasiun yang sama. */
function returnOf(city: City, trip: Trip, trek: Trek, next: Leg, early: readonly Slip[]): Slip | null {
  const { leg } = trek, { delay } = trip, wrong = touches(next, leg.from), name = (id: StationId) => city.stations.get(id)!.name, ask: Ask = { city, trip, known: delay };
  const trains = wrong ? others(ask, leg, next.way.dir) : [...seats(callOf(leg.way, leg.run, leg.fromIndex, delay)!, delay), ...others(ask, leg, leg.way.dir)];
  const ideal = trains.flatMap((o) => o.legs).filter((l) => l.to === next.to).sort((a, b) => a.arr - b.arr)[0], back = callOf(next.way, next.run, next.toIndex, delay);
  if (!ideal || !back) return null;
  // Tiba lebih awal di situ belum tentu berguna: bisa saja sambungannya kereta yang sama.
  const arrival = (l: Leg, time: number) => search(ask, [{ at: { station: next.to, time, serviceId: l.way.service.id }, legs: [] }])?.arrive;
  const soon = arrival(ideal, ideal.arr), late = arrival(next, back.arr), lost = soon !== undefined && late !== undefined ? late - soon : back.arr - ideal.arr;
  const seconds = lost - (wrong ? 0 : total(early)), text = wrong ? wrongText(city, leg) : `Kelewatan ${name(next.to)}, baru turun di ${name(leg.to)}`;
  return seconds < MIN_SLIP ? null : { text, seconds, first: trek.first, last: trek.last, delayed: isHit(next, delay) && !isHit(ideal, delay) };
}
const total = (slips: readonly Slip[]) => slips.reduce((sum, s) => sum + s.seconds, 0);
const wrongText = (city: City, { way, from }: Leg) => `Salah arah di ${city.stations.get(from)!.name}, naik yang ke ${city.plan(from).platforms.flatMap((p) => p.tracks).find((t) => t.id === way.id)!.toward}`;

/** Salah arah atau kelewatan pada satu kali naik. */
function slipOf(ask: Ask, trek: Trek, end: number, early: readonly Slip[]): Slip | null {
  const { city, trip, known } = ask, { leg, tail } = trek, { way, from, to } = leg, train = callOf(way, leg.run, leg.fromIndex, known)!, { arr } = callOf(way, tail.run, tail.toIndex, known)!;
  const own = seats(train, known), other = others(ask, leg, way.dir), back = others(ask, leg, way.dir === 1 ? -1 : 1);
  const got = search(ask, [{ at: { station: to, time: arr, serviceId: way.service.id }, legs: [] }]), soon = got ? got.arrive - MIN_SLIP : Infinity;
  const best = search(ask, [...own, ...other, ...back].filter(({ at }) => at.time < soon));
  if (!best || (got && best.arrive > soon)) return null; // kebanyakan ruas selesai di sini
  const stay = search(ask, own), turn = search(ask, back), swap = search(ask, other), name = (id: StationId) => city.stations.get(id)!.name;
  const n = way.stops.length, farSide = way.lapRuns > 0 && leg.toIndex - leg.fromIndex >= (2 * n) / 3; // memutar lewat sisi jauh jalur lingkar
  /** null kalau pilihan pemain masih wajar: gantinya tidak bertambah, atau ia tidak perlu kembali ke `spot` dan jadi lebih dekat ke tujuan. */
  const make = (text: string, ideal: Route, spot: StationId, since: number, counted = 0): Slip | null => {
    const seconds = (got ? got.arrive - ideal.arrive : end - since) - counted, closer = got && !got.legs.some((l) => touches(l, spot)) && seconds < arr - since;
    if (seconds < MIN_SLIP || (!farSide && (closer || hopsFrom(ask, from, train.dep, way) > hopsFrom(ask, to, arr, way)))) return null;
    return { text, seconds, first: trek.first, last: trek.last, delayed: known !== null && !ideal.legs.some((l) => isHit(l, known)) };
  };
  const useless = !stay || comesBack(stay, from), atGoal = own.filter(({ at }) => at.station === trip.to && at.time < arr).slice(0, 1); // tujuannya sendiri yang kelewatan
  if (!atGoal.length && turn && !comesBack(turn, from) && (useless || turn.arrive < stay.arrive)) return make(wrongText(city, leg), turn, from, train.dep);
  const ideal = [...(atGoal.length ? [search(ask, atGoal)] : [stay, swap])].filter((r) => r !== null && !comesBack(r, from)).sort((a, b) => a!.arrive - b!.arrive)[0], spot = ideal && passedStop(leg, ideal);
  return spot ? make(`Kelewatan ${name(spot.to)}, baru turun di ${name(to)}`, ideal, spot.to, spot.arr, total(early)) : null;
}

/** Ruas yang berakhir di tempat turun yang seharusnya, kalau pemain melewatinya. Pindah cepat-lokal di jalur yang sama dihitung satu perjalanan. */
function passedStop(leg: Leg, ideal: Route): Leg | undefined {
  const { line } = leg.way.service, off = ideal.legs.findIndex((l) => l.way.service.line !== line || l.way.dir !== leg.way.dir);
  return ideal.legs.slice(0, off < 0 ? undefined : off).findLast((l) => l.to !== leg.to && touches(leg, l.to));
}
