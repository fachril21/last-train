import { describe, expect, test } from 'vitest';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { type Challenge, decodeChallenge, encodeChallenge } from '../src/tokyo/core/challenge.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { ASK_RANGE, ASK_SECONDS, IDLE, type Journey, SCALE, nearStaff, startJourney, step } from '../src/tokyo/core/journey.ts';
import { findPath } from '../src/tokyo/core/move.ts';
import { exitPoint } from '../src/tokyo/core/plan.ts';
import { PHONE_PACE, fewestLegs, findRoute } from '../src/tokyo/core/router.ts';
import { lossesOf } from '../src/tokyo/core/summary.ts';
import { GRACE, type Level, type Trip, createTrip, levelFor } from '../src/tokyo/core/trips.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';

const city = createCity(STATIONS, LINES), SEEDS = 25;
const make = (level: Level) => Array.from({ length: SEEDS }, (_, i) => createTrip(city, 'perjalanan', i + 1, level));
const trips: Readonly<Record<Level, readonly Trip[]>> = { 1: make(1), 2: make(2), 3: make(3) }, last = [1, 2, 3, 4].map((seed) => createTrip(city, 'terakhir', seed, 1));
const askOf = (t: Trip) => ({ origins: [{ at: { station: t.from, time: t.start, serviceId: null }, legs: [] }], to: t.to, exit: t.exit });
const transfers = (t: Trip) => fewestLegs(city, askOf(t))!.legs.length - 1;

describe('tingkat perjalanan', () => {
  test.each([[1, [0]], [2, [1]], [3, [1, 2]]] as const)('tingkat %i: jumlah ganti %j', (level, allowed) => {
    expect([...new Set(trips[level].map(transfers))].sort()).toEqual(allowed);
    expect(trips[level].every((t) => t.level === level)).toBe(true);
  });
  test('kejutan hanya di tingkat 3', () => {
    expect([...trips[1], ...trips[2]].filter((t) => t.delay || t.closure)).toEqual([]);
    expect(trips[3].some((t) => t.delay)).toBe(true);
    expect(trips[3].some((t) => t.closure)).toBe(true);
  });
  test('jam janji = perkiraan tercepat HP + kelonggaran', () => {
    for (const t of [...trips[1], ...trips[2], ...trips[3], ...last]) expect(t.target).toBe(findRoute(city, { ...askOf({ ...t, start: t.deadline ?? t.start }), pace: PHONE_PACE })!.arrive + GRACE);
  });
  test('sama untuk mode, seed, dan tingkat yang sama; tanpa tingkat = 3', () => {
    for (const level of [1, 2, 3] as const) expect(createTrip(city, 'perjalanan', 9, level)).toEqual(trips[level][8]);
    expect(createTrip(city, 'perjalanan', 9)).toEqual(trips[3][8]);
  });
  test('kereta terakhir selalu tingkat 3 dan memberi 30 menit untuk membaca peta', () => {
    for (const t of last) { expect(t.level).toBe(3); expect([1, 2]).toContain(transfers(t)); expect(t.deadline! - t.start).toBe(30 * 60); }
  });
  test.each([[0, 0, 1], [1, 1, 1], [2, 0, 2], [9, 2, 2], [3, 3, 3], [50, 20, 3]])('%i perjalanan, %i tepat waktu: tingkat %i', (played, wins, level) => { expect(levelFor(played, wins)).toBe(level); });
});

describe('kode KT2', () => {
  const sample: Challenge = { mode: 'perjalanan', level: 2, seed: 77, marks: [{ time: 40_000, station: 'shibuya' }, { time: 40_300, station: 'ebisu' }], arrive: 40_400 };
  test.each([1, 2, 3] as const)('tingkat %i bolak-balik tanpa berubah', (level) => {
    const code = encodeChallenge(city, { ...sample, level });
    expect(code).toMatch(new RegExp(`^KT2\\.p\\.${level}\\.`));
    expect(decodeChallenge(city, code)).toEqual({ ...sample, level });
  });
  test('KT1 dan tingkat rusak ditolak', () => {
    const code = encodeChallenge(city, sample);
    for (const bad of [code.replace('KT2.p.2', 'KT1.p'), code.replace('KT2', 'KT1'), ...['0', '4', '22', '', 'x', '-1'].map((level) => code.replace('.p.2.', `.p.${level}.`))]) expect(decodeChallenge(city, bad), bad).toBeNull();
  });
});

describe('sampai lewat gerbang mana pun', () => {
  const trip = trips[1][0]!, at = (station: string, side: 'barat' | 'timur'): Journey => ({ ...startJourney(city, trip), station, pos: exitPoint(city.plan(station), side) });
  test.each(['barat', 'timur'] as const)('gerbang %s', (side) => {
    for (const exit of ['barat', 'timur'] as const) expect(step(city, { ...trip, exit }, at(trip.to, side), IDLE, 1 / 60).phase).toBe('arrived');
    expect(step(city, trip, at(trip.from, side), IDLE, 1 / 60).phase).toBe('station');
  });
  test('hasil menilai gerbong dari gerbang yang dipakai, bukan dari perkiraan', () => {
    // Stasiun dengan aula ujung: gerbong terdekat berbeda untuk kedua gerbang.
    for (const t of trips[1]) {
      const [a, b] = (['barat', 'timur'] as const).map((exit) => playRoute(city, { ...t, exit }, startJourney(city, t), t.best.legs, { hurry: true }));
      expect(lossesOf(city, { ...t, exit: 'timur' }, a!)).toEqual(lossesOf(city, { ...t, exit: 'barat' }, a!));
      expect(lossesOf(city, { ...t, exit: 'timur' }, b!)).toEqual(lossesOf(city, { ...t, exit: 'barat' }, b!));
    }
  });
});

test('bot pembaca peta berhenti membaca sebelum tiap ruas', () => {
  const t = trips[2][0]!, legs = fewestLegs(city, askOf(t))!.legs, waits = (read: number) => playRoute(city, t, startJourney(city, t), legs, { hurry: false, read }).ridden.map((r, i, all) => r.reachedPlatform - (all[i - 1]?.leg.arr ?? t.start));
  const plain = waits(0);
  waits(90).forEach((w, i) => expect(w - plain[i]!).toBeGreaterThan(80));
});

describe('petugas', () => {
  const trip = trips[1][0]!, far = startJourney(city, trip), desks = (id: string) => city.plan(id).props.filter((p) => p.kind === 'petugas').map(({ rect: r }) => ({ x: (r.x0 + r.x1) / 2, z: r.z1 + 0.5 }));
  const near: Journey = { ...far, pos: desks(trip.from)[0]! };
  test('bertanya di dekat loket memajukan waktu 3 menit; jauh dari loket tidak terjadi apa-apa', () => {
    const ask = (j: Journey) => step(city, trip, j, { ...IDLE, action: 'ask' }, 0.1), plain = (j: Journey) => step(city, trip, j, IDLE, 0.1);
    expect(ask(near)).toEqual({ ...plain(near), time: near.time + ASK_SECONDS + 0.1 * SCALE.normal });
    expect(nearStaff(city, far)).toBe(false);
    expect(ask(far)).toEqual(plain(far));
  });
  test('jaraknya dihitung dari tepi loket, dan hanya di stasiun', () => {
    const edge = near.pos.z - 0.5;
    expect(nearStaff(city, { ...near, pos: { ...near.pos, z: edge + ASK_RANGE - 0.01 } })).toBe(true);
    expect(nearStaff(city, { ...near, pos: { ...near.pos, z: edge + ASK_RANGE + 0.01 } })).toBe(false);
    expect(nearStaff(city, { ...near, phase: 'riding' })).toBe(false);
  });
  test('semua loket di semua stasiun bisa didatangi', () => {
    for (const { id } of STATIONS) {
      const plan = city.plan(id), from = { x: plan.gates.barat + 2.5, z: plan.exitHall.barat.z0 + 7.5 }, spots = desks(id);
      expect(spots.length, id).toBeGreaterThan(0);
      for (const pos of spots) { expect(nearStaff(city, { ...far, station: id, pos }), id).toBe(true); expect(findPath(city.grid(id), from, pos).length, id).toBeGreaterThan(0); }
    }
  });
});
