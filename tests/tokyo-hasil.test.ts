import { describe, expect, test } from 'vitest';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { type City, type Delay, createCity } from '../src/tokyo/core/city.ts';
import { type Journey, startJourney } from '../src/tokyo/core/journey.ts';
import { BEST_PACE, type Leg, fewestLegs, findRoute } from '../src/tokyo/core/router.ts';
import { mulberry32 } from '../src/tokyo/core/rng.ts';
import { lossesOf } from '../src/tokyo/core/summary.ts';
import { type Trip, createTrip } from '../src/tokyo/core/trips.ts';
import { closePlan, stillOpen, withClosure } from '../src/tokyo/core/tutup.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';

const city = createCity(STATIONS, LINES), NOON = 12 * 3600, SLIP = /^(Salah arah|Kelewatan|Turun terlalu cepat)/;
const askOf = (t: Pick<Trip, 'from' | 'to' | 'exit' | 'start'>) => ({ origins: [{ at: { station: t.from, time: t.start, serviceId: null }, legs: [] }], to: t.to, exit: t.exit });
const tripOf = (from: string, to: string, extra: Partial<Trip> = {}): Trip => {
  const base = { mode: 'perjalanan', level: 3, seed: 1, from, to, exit: 'barat', start: NOON, delay: null, closure: null, target: NOON + 3600, deadline: null, ...extra } as const;
  return { ...base, best: findRoute(city, { ...askOf(base), pace: BEST_PACE, delay: base.delay })! };
};
type Hop = readonly [service: string, from: string, to: string];
/** Ruas untuk bot: arahnya mengikuti urutan stasiun; '-' di depan layanan = arah sebaliknya (jalur lingkar). */
const plan = (hops: readonly Hop[]): Leg[] => hops.map(([name, from, to]) => {
  const back = name.startsWith('-'), service = city.services.find((s) => s.id === name.replace(/^-/, ''))!, onLoop = service.line.loop;
  const ahead = onLoop ? !back : service.stops.indexOf(from) < service.stops.indexOf(to), way = city.ways.find((w) => w.service === service && w.dir === (ahead ? 1 : -1))!;
  return { way, run: 0, fromIndex: way.stops.indexOf(from), toIndex: way.stops.indexOf(to), from, to, dep: 0, arr: 0 };
});
const ride = (trip: Trip, hops: readonly Hop[], where: City = city): Journey => playRoute(where, trip, startJourney(where, trip), plan(hops), { hurry: false, read: 90 }); // membaca dulu, jadi tidak naik lagi kereta yang sama
const texts = (trip: Trip, j: Journey, where: City = city) => lossesOf(where, trip, j).map((l) => l.text);
const slips = (trip: Trip, j: Journey, where: City = city) => lossesOf(where, trip, j).filter((l) => SLIP.test(l.text));

describe('salah arah', () => {
  const trip = tripOf('ueno', 'asakusa');
  test('naik ke arah sebaliknya lalu berbalik', () => {
    const wrong = ride(trip, [['lentera-lokal', 'ueno', 'kanda'], ['lentera-lokal', 'kanda', 'asakusa']]), right = ride(trip, [['lentera-lokal', 'ueno', 'asakusa']]);
    const [slip, ...rest] = slips(trip, wrong);
    expect(slip!.text).toBe('Salah arah di Ueno, naik yang ke Shibuya');
    expect(rest).toEqual([]);
    expect(Math.abs(slip!.minutes - (wrong.time - right.time) / 60)).toBeLessThan(3.5);
    // Menunggu dan gerbong di tempat berbalik sudah termasuk di menitnya.
    expect(texts(trip, wrong).filter((t) => t.includes('di Kanda'))).toEqual([]);
  });
  test('jalur lingkar: berbalik, atau memutar jauh sampai tujuan', () => {
    const t = tripOf('ueno', 'akihabara');
    expect(slips(t, ride(t, [['-cincin-lokal', 'ueno', 'nippori'], ['cincin-lokal', 'nippori', 'akihabara']])).map((l) => l.text)).toEqual([expect.stringMatching(/^Salah arah di Ueno/)]);
    const [slip, ...rest] = slips(t, ride(t, [['-cincin-lokal', 'ueno', 'akihabara']]));
    expect(slip!.text).toMatch(/^Salah arah di Ueno/);
    expect(slip!.minutes).toBeGreaterThan(30);
    expect(rest).toEqual([]);
  });
  test('jalur lingkar: dua arah yang hampir sama lamanya bukan kesalahan', () => {
    const t = tripOf('ueno', 'shibuya');
    for (const service of ['cincin-lokal', '-cincin-lokal']) expect(slips(t, ride(t, [[service, 'ueno', 'shibuya']])), service).toEqual([]);
  });
});

describe('kelewatan', () => {
  const trip = tripOf('shibuya', 'ginza');
  test('tetap di kereta melewati tujuan', () => {
    const [slip, ...rest] = slips(trip, ride(trip, [['lentera-lokal', 'shibuya', 'kanda'], ['lentera-lokal', 'kanda', 'ginza']]));
    expect(slip!.text).toBe('Kelewatan Ginza, baru turun di Kanda');
    expect(slip!.minutes).toBeGreaterThan(5);
    expect(rest).toEqual([]);
  });
  test('kelewatan tempat ganti kereta', () => {
    const t = tripOf('asakusa', 'iriya');
    expect(slips(t, ride(t, [['lentera-lokal', 'asakusa', 'nihombashi'], ['lentera-lokal', 'nihombashi', 'ueno'], ['bambu-lokal', 'ueno', 'iriya']])).map((l) => l.text)).toEqual(['Kelewatan Ueno, baru turun di Nihombashi']);
  });
  test('kereta cepat yang melewati tujuan', () => {
    const t = tripOf('shinjuku', 'umegaoka');
    expect(slips(t, ride(t, [['senja-cepat', 'shinjuku', 'seijo-gakuenmae'], ['senja-lokal', 'seijo-gakuenmae', 'umegaoka']])).map((l) => l.text)).toEqual(['Kelewatan Umegaoka, baru turun di Seijo-Gakuenmae']);
  });
  test('jalur lingkar melewati ujung daftar stasiunnya', () => {
    const t = tripOf('akihabara', 'tokyo');
    expect(slips(t, ride(t, [['cincin-lokal', 'akihabara', 'hamamatsucho'], ['-cincin-lokal', 'hamamatsucho', 'tokyo']])).map((l) => l.text)).toEqual(['Kelewatan Tokyo, baru turun di Hamamatsucho']);
  });
});

describe('turun terlalu cepat', () => {
  const trip = tripOf('ueno', 'asakusa');
  test('turun lalu naik lagi layanan dan arah yang sama', () => {
    const end = ride(trip, [['lentera-lokal', 'ueno', 'inaricho'], ['lentera-lokal', 'inaricho', 'asakusa']]);
    expect(slips(trip, end)).toEqual([{ text: 'Turun terlalu cepat di Inaricho', minutes: 3 }]);
    expect(texts(trip, end).filter((t) => t.includes('di Inaricho'))).toHaveLength(1);
  });
  test('pindah dari kereta cepat ke lokal bukan kesalahan', () => {
    const t = tripOf('shinjuku', 'umegaoka');
    expect(slips(t, ride(t, [['senja-cepat', 'shinjuku', 'shimo-kitazawa'], ['senja-lokal', 'shimo-kitazawa', 'umegaoka']]))).toEqual([]);
  });
  test('turun sebentar saat ke arah yang salah hanya dihitung salah arah', () => {
    const end = ride(trip, [['lentera-lokal', 'ueno', 'suehirocho'], ['lentera-lokal', 'suehirocho', 'nihombashi'], ['lentera-lokal', 'nihombashi', 'asakusa']]);
    expect(slips(trip, end).map((l) => l.text)).toEqual(['Salah arah di Ueno, naik yang ke Shibuya']);
  });
});

test('dua kesalahan dalam satu perjalanan, jumlahnya tidak melebihi yang benar-benar hilang', () => {
  const trip = tripOf('ueno', 'ginza');
  const end = ride(trip, [['lentera-lokal', 'ueno', 'asakusa'], ['lentera-lokal', 'asakusa', 'shimbashi'], ['lentera-lokal', 'shimbashi', 'ginza']]), found = slips(trip, end);
  expect(found.map((l) => l.text).sort()).toEqual(['Kelewatan Ginza, baru turun di Shimbashi', 'Salah arah di Ueno, naik yang ke Asakusa']);
  expect(found.reduce((sum, l) => sum + l.minutes, 0)).toBeLessThanOrEqual((end.time - trip.best.arrive) / 60 + 1);
  expect(lossesOf(city, trip, end).length).toBeLessThanOrEqual(3);
});

describe('keadaan khusus', () => {
  test('kereta terakhir: salah arah sampai kehabisan kereta', () => {
    const trip = tripOf('ueno', 'asakusa', { mode: 'terakhir', start: 24 * 3600 + 10 * 60 });
    const end = ride(trip, [['lentera-lokal', 'ueno', 'shibuya'], ['lentera-lokal', 'shibuya', 'asakusa']]), [slip, ...rest] = slips(trip, end);
    expect(end.phase).toBe('lost');
    expect(slip!.text).toBe('Salah arah di Ueno, naik yang ke Shibuya');
    expect(slip!.minutes).toBeGreaterThan(20);
    expect(slip!.minutes).toBeLessThanOrEqual((end.time - trip.start) / 60);
    expect(rest).toEqual([]);
  });
  test('belum naik apa pun: kosong', () => {
    const trip = tripOf('ueno', 'asakusa');
    expect(lossesOf(city, trip, { ...startJourney(city, trip), phase: 'lost' })).toEqual([]);
  });
  test('tangga ditutup di tempat ganti tidak dituduhkan ke pemain', () => {
    const trip = tripOf('awajicho', 'hanzomon', { closure: { station: 'otemachi', serviceId: 'nila-lokal', end: 'dekat' } }), shut = withClosure(city, trip.closure);
    expect(slips(trip, ride(trip, [['nila-lokal', 'awajicho', 'otemachi'], ['mentari-lokal', 'otemachi', 'hanzomon']], shut), shut)).toEqual([]);
    expect(slips(trip, ride(trip, [['nila-lokal', 'awajicho', 'ginza'], ['nila-lokal', 'ginza', 'otemachi'], ['mentari-lokal', 'otemachi', 'hanzomon']], shut), shut).map((l) => l.text)).toEqual(['Kelewatan Otemachi, baru turun di Ginza']);
  });
  test('gangguan yang belum diumumkan bukan alasan menuduh', () => {
    // Ganti di Ueno baru jadi pilihan yang lebih baik setelah pemain melewatinya.
    const delay: Delay = { lineId: 'lentera', from: NOON + 15 * 60, seconds: 13 * 60 }, trip = tripOf('asakusa', 'ginza', { delay });
    expect(slips(trip, ride(trip, [['lentera-lokal', 'asakusa', 'ginza']]))).toEqual([]);
  });
});

describe('tidak ada tuduhan palsu', () => {
  test('mundur dulu untuk mengejar kereta cepat, karena sambungannya tetap sama', () => {
    const t = tripOf('umeyashiki', 'toranomon-hills', { start: 29_133 });
    expect(slips(t, playRoute(city, t, startJourney(city, t), t.best.legs, { hurry: true }))).toEqual([]);
  });
  const ids = STATIONS.map((s) => s.id);
  /** createTrip butuh ratusan milidetik per perjalanan. Ini perjalanan acak dengan jumlah ruas yang sama; `odd`: seed ganjil kena gangguan, genap kena tangga ditutup. */
  const randomTrip = (seed: number, legs: number, odd: boolean, night: boolean): { trip: Trip; fewest: readonly Leg[] } => {
    const rng = mulberry32(seed * 7919 + legs), one = <T,>(all: readonly T[]): T => all[Math.floor(rng() * all.length)]!;
    for (;;) {
      const from = one(ids), to = one(legs === 1 ? one(city.stopsAt.get(from)!).way.stops : ids), start = night ? 23.4 * 3600 + rng() * 1800 : 7 * 3600 + rng() * 15 * 3600;
      const base = { from, to, start, exit: one(['barat', 'timur'] as const) }, route = from !== to && fewestLegs(city, askOf(base));
      if (!route || route.legs.length !== legs) continue;
      const hit = one(route.legs), closure = { station: hit.to, serviceId: hit.way.service.id, end: one(['dekat', 'jauh'] as const) }, plan = city.plan(hit.to);
      const works = odd && seed % 2 === 0 && plan.platforms.find((p) => p.service === hit.way.service)!.far && stillOpen(closePlan(plan, closure)) ? closure : null;
      return { fewest: route.legs, trip: tripOf(from, to, { ...base, closure: works, delay: odd && seed % 2 ? { lineId: hit.way.service.line.id, from: start + (hit.arr - start) * rng(), seconds: 600 } : null }) };
    }
  };
  test.each([['tanpa ganti', 1, 60, false, false], ['ganti 1 kali', 2, 40, false, false], ['ganti 1 kali dengan kejutan', 2, 20, true, false], ['ganti 2 kali dengan kejutan', 3, 20, true, false], ['larut malam', 2, 6, false, true]] as const)('%s', (_, legs, seeds, odd, night) => {
    for (let seed = 1; seed <= seeds; seed++) {
      const { trip, fewest } = randomTrip(seed, legs, odd, night), where = withClosure(city, trip.closure);
      for (const [route, hurry] of [[trip.best.legs, true], [fewest, false]] as const) {
        expect(slips(trip, playRoute(where, trip, startJourney(where, trip), route, { hurry }), where), `seed ${seed}, ${hurry ? 'terbaik' : 'ruas paling sedikit'}`).toEqual([]);
      }
    }
  });
  test('naik jalur terganggu hanya disebut kalau kabarnya sudah ada dan rute tercepat menghindarinya', () => {
    const calm = tripOf('ueno', 'asakusa'), first = calm.best.legs[0]!, j = playRoute(city, calm, startJourney(city, calm), calm.best.legs, { hurry: true });
    const said = (from: number, legs: readonly Leg[]) => texts({ ...calm, delay: { lineId: first.way.service.line.id, from, seconds: 600 }, best: { ...calm.best, legs } }, j).some((t) => t.includes('terganggu'));
    expect(said(j.ridden[0]!.leg.dep - 60, [])).toBe(true);
    expect(said(j.ridden[0]!.leg.dep + 1, [])).toBe(false); // sudah di dalam kereta saat diumumkan
    expect(said(j.ridden[0]!.leg.dep - 60, calm.best.legs)).toBe(false); // rute tercepat pun lewat sana
  });
  test('menghindari jalur yang kemudian terganggu tidak dituduh', () => {
    const t = createTrip(city, 'harian', 41);
    expect(slips(t, playRoute(city, t, startJourney(city, t), t.best.legs, { hurry: true }))).toEqual([]);
  });
  test('perjalanan asli dari createTrip', () => {
    for (const level of [1, 2, 3] as const) for (let seed = 1; seed <= 2; seed++) {
      const trip = createTrip(city, 'perjalanan', seed, level), where = withClosure(city, trip.closure);
      expect(slips(trip, playRoute(where, trip, startJourney(where, trip), trip.best.legs, { hurry: true }), where), `tingkat ${level}, seed ${seed}`).toEqual([]);
    }
  });
});
