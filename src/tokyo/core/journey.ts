import { CARS, type ExitSide, type Point, type StationId, type Track } from '../types.ts';
import { type City, type Delay, type Departure, type Way, callOf, goesOn, isTerminus, nextDeparture } from './city.ts';
import { distance, findPath, nearestIndex, walkFree, walkPath } from './move.ts';
import { platformAt } from './plan.ts';
import { ANY_PACE, type Leg, type Origin, findRoute } from './router.ts';
import type { Trip } from './trips.ts';
import { isFull, loadsOf } from './kepadatan.ts';
import { type Goal, walkIn } from './walk.ts';

export const WALK_SPEED = 3.4, RUN_SPEED = 6, STAMINA_SECONDS = 6, STAMINA_RECOVERY = 10;
const WAIT_SECONDS = 6; // menunggu selama apa pun terasa kira-kira selama ini, sebelum keretanya terlihat
const START_INSIDE = 7; // cukup jauh dari gerbang supaya kamera tidak terhalang papan
export const DOOR_RANGE = 1.5, APPROACH = 45; // detik game kereta terlihat dari peron sebelum dan sesudah berhenti
export const SKIP_LEAD = 12; // lompat berhenti sekian detik sebelum pintu terbuka, jadi pengeremannya tetap terlihat
export const SCALE = { normal: 5, wait: 14, waitMax: 30, skip: 80 } as const;
export const ASK_SECONDS = 180, ASK_RANGE = 2.2; // bertanya ke petugas: detik game yang hilang, meter dari tepi loketnya
const LATE_NIGHT = 23 * 3600; // sebelum ini selalu masih ada kereta
const HOPELESS_CHECK = 30; // detik game antar-pemeriksaan "masih bisa pulang?"

export interface Ride { readonly way: Way; readonly run: number; readonly boardIndex: number; readonly index: number; readonly car: number; readonly alight: boolean; readonly boardedAt: number }
/** Satu ruas yang sudah dijalani, bahan layar hasil. */
export interface Ridden { readonly leg: Leg; readonly reachedPlatform: number; readonly car: number }
export interface Mark { readonly time: number; readonly station: StationId }
export interface Journey {
  readonly phase: 'station' | 'riding' | 'arrived' | 'lost';
  readonly time: number; readonly real: number; readonly station: StationId; readonly pos: Point; readonly vel: Point; readonly path: readonly Point[]; // vel: meter per detik nyata
  readonly gait: number; // kecepatan penuh gerak terakhir (jalan atau lari): mengerem setelah lari memakai laju lari
  readonly stamina: number; readonly exhausted: boolean; readonly running: boolean; readonly moving: boolean; readonly waiting: boolean; readonly waitRate: number;
  readonly pace: 1 | 5; // kecepatan waktu di dalam kereta; 1 = real time
  readonly spirit: number; // tenaga lari tambahan dari minigame menunggu, 0..1
  readonly ride: Ride | null; readonly ridden: readonly Ridden[]; readonly marks: readonly Mark[];
  readonly platformSince: number | null; readonly checked: number;
}
/** wait: percepat waktu (sekali lagi = lebih cepat). rest: kembali ke waktu normal. skip: di kereta, lompat ke menjelang stasiun berikutnya. ask: bertanya ke petugas, hanya di dekat loketnya. */
export interface Input { readonly move: Point; readonly run: boolean; readonly target?: Point; readonly action?: 'board' | 'alight' | 'wait' | 'rest' | 'skip' | 'ask'; readonly pace?: 1 | 5; readonly car?: 1 | -1; readonly cheer?: number }
const STILL: Point = { x: 0, z: 0 };
export const IDLE: Input = { move: { x: 0, z: 0 }, run: false };

export function startJourney(city: City, trip: Trip): Journey {
  const plan = city.plan(trip.from), hall = plan.exitHall.barat;
  return {
    phase: 'station', time: trip.start, real: 0, station: trip.from, pos: { x: plan.gates.barat + START_INSIDE, z: hall.z0 + 7.5 }, vel: STILL, path: [], gait: WALK_SPEED, stamina: 1, exhausted: false, running: false, moving: false,
    waiting: false, waitRate: SCALE.wait, pace: 1, spirit: 0, ride: null, ridden: [], marks: [{ time: trip.start, station: trip.from }], platformSince: null, checked: trip.start,
  };
}

/** Kereta yang sedang masuk, berhenti, atau baru pergi di rel ini. */
export function trainAt(city: City, station: StationId, track: Track, time: number, delay: Delay | null): Departure | null {
  const stop = city.stopsAt.get(station)!.find((s) => s.way.id === track.id);
  const next = stop && nextDeparture(stop, time - APPROACH, delay);
  return next && time >= next.arr - APPROACH ? next : null;
}

function nearDoor(city: City, j: Journey): { track: Track; door: number } | null {
  const platform = platformAt(city.plan(j.station), j.pos);
  if (!platform) return null;
  const options = platform.tracks.map((track) => ({ track, door: nearestIndex(j.pos, track.doors) }));
  const best = options.sort((a, b) => distance(j.pos, a.track.doors[a.door]!) - distance(j.pos, b.track.doors[b.door]!))[0]!;
  return distance(j.pos, best.track.doors[best.door]!) <= DOOR_RANGE ? best : null;
}

export function boardable(city: City, trip: Trip, j: Journey): { train: Departure; car: number } | null {
  const at = atDoor(city, trip, j);
  return at && !isFull(loadsOf(city, at.train)[at.car]!) ? at : null;
}

/** Pemain di depan pintu terbuka, tapi gerbongnya penuh. 'semua' = tunggu kereta berikutnya. */
export function crowdedOut(city: City, trip: Trip, j: Journey): 'gerbong' | 'semua' | null {
  const at = atDoor(city, trip, j), loads = at && loadsOf(city, at.train);
  return !loads || !isFull(loads[at.car]!) ? null : loads.every(isFull) ? 'semua' : 'gerbong';
}

/** Kereta dengan pintu terbuka tepat di depan pemain. */
function atDoor(city: City, trip: Trip, j: Journey): { train: Departure; car: number } | null {
  if (j.phase !== 'station') return null;
  const near = nearDoor(city, j), train = near && trainAt(city, j.station, near.track, j.time, trip.delay);
  if (!near || !train || j.time < train.arr || j.time >= train.dep || isTerminus(train) || !goesOn(train)) return null;
  return { train, car: Math.floor(near.door / 3) };
}

/** Rel yang paling dekat dengan pemain: hanya kereta di sana yang menghentikan "tunggu". */
export function facingTrack(city: City, j: Journey): Track | null {
  const platform = platformAt(city.plan(j.station), j.pos);
  return platform && [...platform.tracks].sort((a, b) => Math.abs(a.x - j.pos.x) - Math.abs(b.x - j.pos.x))[0]!;
}

export function canWait(city: City, trip: Trip, j: Journey): boolean {
  const track = j.phase === 'station' ? facingTrack(city, j) : null;
  if (!track) return false;
  const train = trainAt(city, j.station, track, j.time, trip.delay);
  return !train || j.time >= train.dep;
}

/** Makin lama menunggunya, makin cepat waktunya berjalan. */
function waitRate(city: City, trip: Trip, j: Journey): number {
  const track = facingTrack(city, j), stop = track && city.stopsAt.get(j.station)!.find((s) => s.way.id === track.id);
  const next = stop ? nextDeparture(stop, j.time, trip.delay) : null;
  return next ? Math.min(SCALE.waitMax, Math.max(SCALE.wait, (next.arr - APPROACH - j.time) / WAIT_SECONDS)) : SCALE.wait;
}

export function currentCall(trip: Trip, ride: Ride): Departure {
  const call = callOf(ride.way, ride.run, ride.index, trip.delay);
  if (!call) throw new Error(`Kereta hilang: ${ride.way.id}#${ride.run}`);
  return call;
}

export function timeScale(j: Journey): number {
  return j.ride ? j.pace : j.waiting ? j.waitRate : SCALE.normal;
}

export function step(city: City, trip: Trip, j: Journey, input: Input, dt: number): Journey {
  if (j.phase === 'arrived' || j.phase === 'lost') return j;
  const next = { ...j, pace: input.pace ?? j.pace, time: j.time + dt * timeScale(j), real: j.real + dt };
  return next.ride ? rideOn(city, trip, next, next.ride, input) : atStation(city, trip, next, input, dt);
}

function rideOn(city: City, trip: Trip, at: Journey, ride: Ride, input: Input): Journey {
  const wish = input.action === 'alight' ? !ride.alight : ride.alight;
  const car = Math.min(CARS - 1, Math.max(0, ride.car + (input.car ?? 0)));
  const coming = callOf(ride.way, ride.run, ride.index + 1, trip.delay);
  const j = input.action === 'skip' && coming ? { ...at, time: Math.max(at.time, coming.arr - SKIP_LEAD) } : at;
  const index = coming && j.time >= coming.arr ? ride.index + 1 : ride.index;
  const now: Ride = { ...ride, index, car, alight: wish };
  const call = currentCall(trip, now), last = callOf(ride.way, ride.run, index + 1, trip.delay) === null;
  const marks = index > ride.index ? [...j.marks, { time: call.arr, station: call.station }] : j.marks;
  if (index > ride.boardIndex && (last || (wish && j.time < call.dep))) return alight(city, trip, { ...j, marks }, now, call);
  return { ...j, ride: now, marks };
}

function alight(city: City, trip: Trip, j: Journey, ride: Ride, call: Departure): Journey {
  const track = city.plan(call.station).platforms.flatMap((p) => p.tracks).find((t) => t.id === ride.way.id)!;
  const boarded = callOf(ride.way, ride.run, ride.boardIndex, trip.delay)!;
  const leg: Leg = { way: ride.way, run: ride.run, fromIndex: ride.boardIndex, toIndex: ride.index, from: boarded.station, to: call.station, dep: boarded.dep, arr: call.arr };
  return {
    ...j, phase: 'station', station: call.station, pos: track.doors[ride.car * 3 + 1]!, vel: STILL, path: [], ride: null, waiting: false, moving: false, running: false, platformSince: null,
    ridden: [...j.ridden, { leg, reachedPlatform: ride.boardedAt, car: ride.car }],
  };
}

function atStation(city: City, trip: Trip, j: Journey, input: Input, dt: number): Journey {
  if (j.time > LATE_NIGHT && j.time - j.checked >= HOPELESS_CHECK) {
    return hasHope(city, trip, j) ? act(city, trip, { ...j, checked: j.time }, input, dt) : { ...j, phase: 'lost' };
  }
  return act(city, trip, j, input, dt);
}

function act(city: City, trip: Trip, j: Journey, input: Input, dt: number): Journey {
  const found = input.action === 'board' ? boardable(city, trip, j) : null;
  if (found) {
    const { train, car } = found;
    return { ...j, phase: 'riding', vel: STILL, path: [], waiting: false, moving: false, running: false, ride: { way: train.way, run: train.run, boardIndex: train.index, index: train.index, car, alight: false, boardedAt: j.platformSince ?? j.time } };
  }
  return walk(city, trip, input.action === 'ask' && nearStaff(city, j) ? { ...j, time: j.time + ASK_SECONDS } : j, input, dt);
}

/** Cukup dekat dengan loket petugas untuk bertanya. */
export function nearStaff(city: City, { phase, station, pos }: Journey): boolean {
  return phase === 'station' && city.plan(station).props.some(({ kind, y, rect: r }) => kind === 'petugas' && y === 0
    && Math.hypot(Math.max(r.x0 - pos.x, 0, pos.x - r.x1), Math.max(r.z0 - pos.z, 0, pos.z - r.z1)) <= ASK_RANGE);
}

export function originOf(city: City, j: Journey): Origin {
  return { station: j.station, time: j.time, serviceId: platformAt(city.plan(j.station), j.pos)?.service.id ?? null, pos: j.pos };
}

function hasHope(city: City, trip: Trip, j: Journey): boolean {
  if (j.station === trip.to || boardable(city, trip, j)) return true;
  return findRoute(city, { origins: [{ at: originOf(city, j), legs: [] }], to: trip.to, exit: trip.exit, pace: ANY_PACE, delay: trip.delay }) !== null;
}

function walk(city: City, trip: Trip, j: Journey, input: Input, dt: number): Journey {
  const grid = city.grid(j.station), manual = Math.hypot(input.move.x, input.move.z) > 0.01;
  const path = manual ? [] : input.target ? findPath(grid, j.pos, input.target) : j.path;
  const moving = manual || path.length > 0;
  const asked = input.action === 'wait', waiting = !moving && input.action !== 'rest' && (asked || j.waiting) && canWait(city, trip, j);
  const rate = !waiting || !asked ? j.waitRate : j.waiting ? SCALE.skip : waitRate(city, trip, j); // minta lagi saat menunggu = percepat
  const running = input.run && moving && !j.exhausted;
  const effort = running ? dt / STAMINA_SECONDS : 0, spirit = Math.min(1, j.spirit + Math.max(0, input.cheer ?? 0)), spent = Math.min(spirit, effort);
  const stamina = running ? Math.max(0, j.stamina - (effort - spent)) : Math.min(1, j.stamina + dt / STAMINA_RECOVERY);
  const gait = running ? RUN_SPEED : moving ? WALK_SPEED : j.gait;
  const moved = path.length ? walkPath(grid, j, path, gait, dt) : { ...walkFree(grid, j, manual ? { x: input.move.x * gait, z: input.move.z * gait } : STILL, gait, dt), path };
  const onPlatform = platformAt(city.plan(j.station), moved.pos) !== null;
  const next: Journey = {
    ...j, ...moved, gait, stamina, exhausted: stamina === 0 || (j.exhausted && stamina < 0.3), running, moving, waiting, waitRate: rate, spirit: spirit - spent,
    platformSince: onPlatform ? j.platformSince ?? j.time : null,
  };
  return next.station === trip.to && gateOf(city, next) ? { ...next, phase: 'arrived' } : next;
}

/** Gerbang tiket yang sudah dilewati pemain. Di stasiun tujuan, gerbang mana pun berarti sampai. */
export function gateOf(city: City, { station, pos }: Journey): ExitSide | null {
  const { gates, exitHall } = city.plan(station), inHall = (side: ExitSide) => pos.z >= exitHall[side].z0 && pos.z <= exitHall[side].z1;
  return inHall('barat') && pos.x < gates.barat ? 'barat' : inHall('timur') && pos.x > gates.timur + 1 ? 'timur' : null;
}

/** Gerbong yang paling dekat tangga menuju tujuan berikutnya di stasiun ini. goal null = tangga ke aula utama. */
export function nearestCar(city: City, station: StationId, serviceId: string, goal: Goal | null = null): number | null {
  const plan = city.plan(station), p = plan.platforms.find((q) => q.service.id === serviceId);
  if (!p) return null;
  const far = goal ? walkIn(plan, p, goal, 0).end === 'jauh' : p.closed === 'dekat';
  return (p.wing === 'selatan') === far ? CARS - 1 : 0;
}

/** Ke mana pemain setelah turun di `station`: peron ruas berikutnya, atau pintu keluar di tujuan. */
export function goalAt(city: City, trip: Trip, legs: readonly Leg[], station: StationId): Goal | null {
  if (station === trip.to) return { exit: trip.exit };
  const next = legs.find((l) => l.from === station), platform = next && city.plan(station).platforms.find((p) => p.service.id === next.way.service.id);
  return platform ? { platform } : null;
}
