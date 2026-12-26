import { describe, expect, test } from 'vitest';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { decodeChallenge, encodeChallenge } from '../src/tokyo/core/challenge.ts';
import { type City, DWELL, callOf, createCity, departuresAt, goesOn, isTerminus, nextDeparture } from '../src/tokyo/core/city.ts';
import { IDLE, type Journey, SKIP_LEAD, boardable, canWait, startJourney, step, timeScale, trainAt } from '../src/tokyo/core/journey.ts';
import { distance, findPath, slide, snapToFloor } from '../src/tokyo/core/move.ts';
import { ARRIVALS_ONLY, buildGrid, exitPoint, heightAt, isOpen, platformAt, type Grid } from '../src/tokyo/core/plan.ts';
import { BEST_PACE, PHONE_PACE, fareOf, findRoute, phoneRoutes, signature } from '../src/tokyo/core/router.ts';
import { lossesOf } from '../src/tokyo/core/summary.ts';
import { type Trip, createTrip } from '../src/tokyo/core/trips.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import type { Line } from '../src/tokyo/types.ts';

const city = createCity(CONTOH_STATIONS, CONTOH_LINES);
const tokyo = createCity(STATIONS, LINES);
const NOON = 12 * 3600;
const ask = (from: string, to: string, time = NOON) => ({ origins: [{ at: { station: from, time, serviceId: null }, legs: [] }], to, exit: 'barat' as const });
const tripTo = (from: string, to: string, extra: Partial<Trip> = {}): Trip => {
  const best = findRoute(city, { ...ask(from, to), pace: BEST_PACE })!;
  return { mode: 'perjalanan', seed: 1, from, to, exit: 'barat', start: NOON, delay: null, closure: null, target: NOON + 3600, best, deadline: null, ...extra };
};

/** Semua sel yang bisa dicapai dengan berjalan. */
function flood(grid: Grid, x: number, z: number): Set<string> {
  const seen = new Set([`${x},${z}`]), queue = [[x, z] as const];
  for (const [a, b] of queue) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const key = `${a + dx},${b + dz}`;
    if (!seen.has(key) && isOpen(grid, a + dx, b + dz)) { seen.add(key); queue.push([a + dx, b + dz]); }
  }
  return seen;
}

describe('denah stasiun', () => {
  test('semua pintu, tangga, dan gerbang tersambung lewat jalan kaki', () => {
    for (const id of tokyo.stations.keys()) {
      const plan = tokyo.plan(id), grid = buildGrid(plan), reached = flood(grid, plan.gates.barat + 2, plan.exitHall.barat.z0 + 7), from = { x: plan.gates.barat + 2.5, z: plan.exitHall.barat.z0 + 7.5 };
      const goals = [...plan.platforms.flatMap((p) => p.tracks.flatMap((t) => t.doors)), exitPoint(plan, 'barat'), exitPoint(plan, 'timur')];
      for (const goal of goals) expect(reached.has(`${Math.floor(goal.x)},${Math.floor(goal.z)}`), `${id} ke ${goal.x},${goal.z}`).toBe(true);
      if (id === 'shinjuku') for (const goal of goals) expect(findPath(grid, from, goal).length).toBeGreaterThan(0);
    }
  });
  test('nomor peron unik dan tinggi lantai menyambung', () => {
    const numbers = city.plan('shinjuku').platforms.flatMap((p) => p.tracks.map((t) => t.number));
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const id of tokyo.stations.keys()) {
      const plan = tokyo.plan(id);
      for (const p of plan.platforms) for (const s of [p.stair, p.far]) if (s) {
        const ends = [s.z0, s.z1].map((z) => heightAt(plan, z)); // satu ujung di aula, satu di peron
        expect(Math.abs(ends[0]! + ends[1]! - p.y)).toBeLessThan(1e-9);
        expect(Math.min(...ends.map(Math.abs))).toBe(0);
        expect(heightAt(plan, (p.area.z0 + p.area.z1) / 2)).toBe(p.y);
      }
    }
  });
  test('rel di stasiun terakhir ditandai khusus kedatangan', () => {
    const toward = city.plan('ebisu').platforms.flatMap((p) => p.tracks.map((t) => t.toward));
    expect(toward).toContain(ARRIVALS_ONLY);
  });
  test('dinding menahan, klik meleset menempel ke lantai', () => {
    const grid = city.grid('shibuya');
    expect(slide(grid, { x: 0.5, z: 7.5 }, -3, 0)).toEqual({ x: 0.5, z: 7.5 });
    expect(snapToFloor(grid, { x: -1, z: 7.5 })).toEqual({ x: 0.5, z: 7.5 });
    expect(snapToFloor(grid, { x: -50, z: 7 })).toBeNull();
    expect(isOpen(grid, -1, -1)).toBe(false);
  });
});

describe('jadwal', () => {
  const stop = city.stopsAt.get('yoyogi')![0]!;
  test('keberangkatan berikutnya tidak pernah sebelum jam siap', () => {
    const d = nextDeparture(stop, NOON)!;
    expect(d.dep).toBeGreaterThanOrEqual(NOON);
    expect(d.dep - NOON).toBeLessThan(stop.way.service.headway);
    expect(d.dep - d.arr).toBe(DWELL);
  });
  test('gangguan hanya menggeser kereta sesudah kejadian', () => {
    const lineId = stop.way.service.line.id, plain = nextDeparture(stop, NOON)!;
    const delayed = nextDeparture(stop, NOON, { lineId, from: NOON - 60, seconds: 600 })!;
    expect(delayed.dep).toBeGreaterThanOrEqual(NOON);
    expect(nextDeparture(stop, NOON, { lineId, from: NOON + 9999, seconds: 600 })).toEqual(plain);
    expect(callOf(stop.way, plain.run, stop.index, { lineId, from: NOON - 60, seconds: 600 })!.dep).toBe(plain.dep + 600);
  });
  test('malam berakhir dan stasiun terakhir tidak memberangkatkan', () => {
    expect(departuresAt(city, 'yoyogi', 27 * 3600, null)).toEqual([]);
    expect(departuresAt(city, 'ebisu', NOON, null).some(isTerminus)).toBe(false);
  });
  test('jalur lingkar bisa dinaiki melewati sambungan', () => {
    const ring: Line = { ...CONTOH_LINES[0]!, id: 'ring', stops: ['shinjuku', 'shibuya', 'ebisu', 'aoyama'], loop: true, rapidStops: undefined, rapidHeadway: undefined } as Line;
    const loop: City = createCity(CONTOH_STATIONS, [ring]);
    const r = findRoute(loop, { ...ask('ebisu', 'shinjuku'), pace: BEST_PACE })!;
    expect(r.legs).toHaveLength(1);
    expect(r.legs[0]!.toIndex).toBeGreaterThan(r.legs[0]!.fromIndex);
    const way = loop.ways[0]!;
    expect(callOf(way, 200, 4)!.dep).toBeGreaterThan(callOf(way, 200, 3)!.dep);
    expect(callOf(way, 200, 9)).toBeNull();
  });
});

describe('rute', () => {
  test('rute tersambung dan kereta selalu bisa dikejar', () => {
    const r = findRoute(city, { ...ask('yoyogi', 'aoyama'), pace: PHONE_PACE })!;
    expect(r.legs[0]!.from).toBe('yoyogi');
    expect(r.legs.at(-1)!.to).toBe('aoyama');
    r.legs.slice(1).forEach((leg, i) => { expect(leg.from).toBe(r.legs[i]!.to); expect(leg.dep).toBeGreaterThan(r.legs[i]!.arr); });
    expect(fareOf(city, r)).toBeGreaterThan(0);
  });
  test('tidak pernah menyuruh turun lalu naik jalur yang sama', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const trip = createTrip(tokyo, 'perjalanan', seed), routes = [trip.best, ...phoneRoutes(tokyo, { ...ask(trip.from, trip.to, trip.start), exit: trip.exit })];
      for (const r of routes) r.legs.slice(1).forEach((l, i) => expect(l.way.id).not.toBe(r.legs[i]!.way.id));
    }
  });
  test('HP tidak pernah lebih cepat dari rute terbaik, dan pilihannya berbeda', () => {
    const phone = phoneRoutes(city, ask('shinjuku', 'aoyama')), best = findRoute(city, { ...ask('shinjuku', 'aoyama'), pace: BEST_PACE })!;
    expect(phone[0]!.arrive).toBeGreaterThanOrEqual(best.arrive);
    expect(phone.length).toBeGreaterThan(1);
    expect(new Set(phone.map(signature)).size).toBe(phone.length);
  });
  test('tidak ada rute setelah kereta habis', () => {
    expect(phoneRoutes(city, ask('yoyogi', 'aoyama', 28 * 3600))).toEqual([]);
  });
});

describe('perjalanan', () => {
  const until = (j: Journey, trip: Trip, stop: (s: Journey) => boolean) => { let s = j; for (let i = 0; i < 40_000 && !stop(s); i++) s = step(city, trip, s, IDLE, 1 / 30); return s; };
  const lateNight = (trip: Trip) => { let s = startJourney(tokyo, trip); for (let i = 0; i < 60_000 && s.phase !== 'lost'; i++) s = step(tokyo, trip, s, IDLE, 1 / 10); return s; };
  test('bot mengikuti rute dan sampai lewat gerbang yang benar', () => {
    const trip = tripTo('yoyogi', 'aoyama', { exit: 'timur' }), end = playRoute(city, trip, startJourney(city, trip), trip.best.legs, { hurry: false });
    expect(end.phase).toBe('arrived');
    expect(end.station).toBe('aoyama');
    expect(end.ridden).toHaveLength(trip.best.legs.length);
    expect(end.marks.map((m) => m.time)).toEqual([...end.marks.map((m) => m.time)].sort((a, b) => a - b));
  });
  test('buru-buru tidak pernah lebih lambat dari santai', () => {
    const trip = tripTo('shinjuku', 'aoyama'), run = (hurry: boolean) => playRoute(city, trip, startJourney(city, trip), trip.best.legs, { hurry }).time;
    expect(run(true)).toBeLessThanOrEqual(run(false));
  });
  test('di kereta waktunya real time; lompat berhenti menjelang stasiun, tidak pernah mundur atau melewatinya', () => {
    const trip = tripTo('yoyogi', 'aoyama'), leg = trip.best.legs[0]!, ride = { way: leg.way, run: leg.run, boardIndex: leg.fromIndex, index: leg.fromIndex, car: 1, alight: false, boardedAt: leg.dep };
    const on: Journey = { ...startJourney(city, trip), phase: 'riding', time: leg.dep, ride }, next = callOf(leg.way, leg.run, leg.fromIndex + 1)!;
    expect(timeScale(on)).toBe(1);
    expect(timeScale(step(city, trip, on, { ...IDLE, pace: 5 }, 0.1))).toBe(5);
    const near = step(city, trip, on, { ...IDLE, action: 'skip' }, 0.1);
    expect(near.time).toBe(next.arr - SKIP_LEAD);
    expect(near.ride!.index).toBe(leg.fromIndex);
    const again = step(city, trip, { ...near, time: next.arr - 3 }, { ...IDLE, action: 'skip' }, 0.1);
    expect(again.time).toBeCloseTo(next.arr - 2.9);
  });
  test('tidak minta turun: kebawa sampai stasiun terakhir lalu diturunkan', () => {
    const trip = tripTo('yoyogi', 'harajuku'), track = city.plan('yoyogi').platforms[0]!.tracks[0], door = track.doors[4]!;
    const start = { ...startJourney(city, trip), pos: door };
    const ready = until(start, trip, (s) => boardable(city, trip, s) !== null);
    const riding = step(city, trip, ready, { ...IDLE, action: 'board' }, 1 / 30);
    expect(riding.phase).toBe('riding');
    expect(riding.ride!.car).toBe(1);
    const end = until(riding, trip, (s) => s.phase === 'station');
    expect(end.station).toBe('ebisu');
    expect(platformAt(city.plan('ebisu'), end.pos)).not.toBeNull();
  });
  test('menunggu mempercepat waktu dan berhenti saat kereta masuk', () => {
    const trip = tripTo('yoyogi', 'harajuku'), track = city.plan('yoyogi').platforms[0]!.tracks[0];
    const idle = until({ ...startJourney(city, trip), pos: track.doors[1]! }, trip, (s) => canWait(city, trip, s));
    const waiting = step(city, trip, idle, { ...IDLE, action: 'wait' }, 1 / 30);
    expect(timeScale(waiting)).toBeGreaterThan(timeScale(idle));
    const woke = until(waiting, trip, (s) => !s.waiting);
    expect(trainAt(city, 'yoyogi', track, woke.time, null)).not.toBeNull();
  });
  test('stamina habis lalu pulih, dan jalan kaki tidak menembus benda', () => {
    const trip = tripTo('shibuya', 'aoyama');
    let s = startJourney(city, trip);
    for (let i = 0; i < 190; i++) { s = step(city, trip, s, { move: { x: i % 60 < 30 ? 1 : -1, z: 0 }, run: true }, 1 / 30); expect(isOpen(city.grid('shibuya'), s.pos.x, s.pos.z)).toBe(true); }
    expect(s.exhausted).toBe(true);
    expect(until(s, trip, (q) => !q.exhausted).stamina).toBeGreaterThan(0.29);
  });
  test('mode terakhir: kalah begitu tidak ada rute lagi', () => {
    const trip = createTrip(tokyo, 'terakhir', 5);
    expect(trip.deadline).toBeGreaterThan(trip.start);
    expect(lateNight(trip).phase).toBe('lost');
  });
  test('kereta lingkar terakhir tidak bisa dinaiki di ujung: tidak ada pemain yang terjebak', () => {
    const way = tokyo.ways.find((w) => w.lapRuns)!, index = way.stops.length - 1, station = way.stops[index]!, stop = tokyo.stopsAt.get(station)!.find((s) => s.way === way)!;
    let last = nextDeparture(stop, 23.5 * 3600)!;
    for (let d = nextDeparture(stop, last.dep + 1); d; d = nextDeparture(stop, d.dep + 1)) last = d;
    expect(goesOn(last)).toBe(false);
    const track = tokyo.plan(station).platforms.flatMap((p) => p.tracks).find((t) => t.id === way.id)!, trip = createTrip(tokyo, 'perjalanan', 2);
    const j = { ...startJourney(tokyo, trip), station, time: last.arr + 5, pos: track.doors[4]! };
    expect(boardable(tokyo, trip, j)).toBeNull();
    expect(departuresAt(tokyo, station, last.arr, null).every(goesOn)).toBe(true);
  });
  test('belum kalah selama kereta terakhir masih membuka pintu di depan pemain', () => {
    const trip = createTrip(tokyo, 'terakhir', 5), leg = trip.best.legs[0]!, track = tokyo.plan(trip.from).platforms.flatMap((p) => p.tracks).find((t) => t.id === leg.way.id)!;
    const stop = tokyo.stopsAt.get(trip.from)!.find((s) => s.way === leg.way)!;
    for (let d = nextDeparture(stop, trip.start); d; d = nextDeparture(stop, d.dep + 1)) {
      if (!goesOn(d)) continue;
      const j = { ...startJourney(tokyo, trip), time: d.dep - 1, checked: 0, pos: track.doors[1]! };
      expect(step(tokyo, trip, j, { ...IDLE, action: 'board' }, 1 / 60).phase).toBe('riding');
    }
  });
  test('mode biasa juga berakhir kalau layanan malam habis', () => {
    const trip = createTrip(tokyo, 'perjalanan', 42);
    expect(step(tokyo, trip, { ...startJourney(tokyo, trip), time: 26 * 3600 }, IDLE, 1 / 60).phase).toBe('lost');
  });
  test('perjalanan sama untuk seed yang sama', () => {
    expect(createTrip(tokyo, 'perjalanan', 42)).toEqual(createTrip(tokyo, 'perjalanan', 42));
  });
  test('ringkasan menyebut gerbong yang jauh dari tangga', () => {
    const trip = tripTo('yoyogi', 'aoyama'), end = playRoute(city, trip, startJourney(city, trip), trip.best.legs, { hurry: false });
    expect(lossesOf(city, trip, end).length).toBeGreaterThan(0);
    expect(distance(end.pos, { x: 0, z: 0 })).toBeGreaterThan(0);
  });
});

describe('kode tantangan', () => {
  const sample = { mode: 'harian' as const, seed: 20261225, marks: [{ time: NOON, station: 'shibuya' }, { time: NOON + 300, station: 'aoyama' }], arrive: NOON + 400 };
  test('bolak-balik tanpa berubah', () => { expect(decodeChallenge(city, ` ${encodeChallenge(city, sample)} `)).toEqual(sample); });
  test.each(['', 'KT1', 'KT1.x.1.1.1-1.1', 'KT1.p.1.1.zz-1.1', 'KT1.p.1.1.0.1', 'KT1.p.zzzzzzzzzz.1.0-0.1', `KT1.p.1.1.${'0-0_'.repeat(400)}0-0.1`, '<script>'])('menolak kode rusak: %s', (code) => {
    expect(decodeChallenge(city, code)).toBeNull();
  });
});
