import { beforeEach, describe, expect, test, vi } from 'vitest';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { decodeChallenge } from '../src/tokyo/core/challenge.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { IDLE } from '../src/tokyo/core/journey.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { askPhone, guideOf, primaryOf } from '../src/tokyo/game/guide.ts';
import { Session } from '../src/tokyo/game/session.ts';
import { trainsNow } from '../src/tokyo/game/trains-map.ts';
import { departureRows, playView, rivalView } from '../src/tokyo/game/views.ts';

const city = createCity(STATIONS, LINES), SEED = 7;
const extra = (s: Session) => ({ mode: s.mode, guide: s.guide(), opponents: s.opponents, notice: s.notice(), topView: false, muted: false, learned: [], help: s.help });
function delayed(): Session {
  for (let seed = 1; seed < 80; seed++) { const s = Session.create(city, 'perjalanan', seed, null); if (s.trip.delay) return s; }
  throw new Error('tidak ada perjalanan dengan gangguan');
}

describe('sesi permainan', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

  test('memilih rute, panduan awal menunjuk peron yang ada', () => {
    const s = Session.create(city, 'perjalanan', SEED, null);
    expect(s.routeCards().length).toBeGreaterThan(0);
    expect(s.choose('99')).toBe(false);
    expect(s.choose('0')).toBe(true);
    const g = s.guide();
    expect(city.plan(s.trip.from).platforms.flatMap((p) => p.tracks.map((t) => t.id))).toContain(g.trackId);
    const view = playView(city, s.trip, s.journey, extra(s));
    expect(view.riding).toBeNull();
    expect(departureRows(city, s.trip, s.journey).length).toBeGreaterThan(0);
  });

  test('dimainkan sampai habis: panduan, tampilan kereta, hasil, dan kode teman konsisten', () => {
    const s = Session.create(city, 'perjalanan', SEED, null);
    s.choose('0');
    let rode = false;
    const heard = new Set<string>(), end = playRoute(city, s.trip, s.journey, s.legs, { hurry: true });
    expect(end.phase).toBe('arrived');
    // Jalankan sesi sungguhan dengan mengikuti panduan di layar saja.
    for (let i = 0; i < 60_000 && s.journey.phase !== 'arrived'; i++) {
      const g = s.guide(), j = s.journey, plan = city.plan(j.station), go = primaryOf(city, s.trip, j, s.canBoard());
      if (j.ride) {
        rode = true;
        const v = playView(city, s.trip, j, extra(s)).riding!;
        expect(v.stops.length).toBeGreaterThan(0);
        expect(v.car).toBe(j.ride.car); // UI menghitung gerbong dari 0
        const coming = v.next === city.stations.get(g.alightAt!)?.name && !go?.label.startsWith('Turun sekarang');
        s.advance({ ...IDLE, ...(coming && !j.ride.alight && i % 20 === 0 ? { action: 'alight' as const } : {}) }, 1 / 20).forEach((x) => heard.add(x));
        continue;
      }
      const track = plan.platforms.flatMap((p) => p.tracks).find((t) => t.id === g.trackId);
      const goal = track ? track.doors[4]! : { x: g.exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: 7.5 };
      const right = go && track && Math.hypot(j.pos.x - goal.x, j.pos.z - goal.z) < 1.2;
      s.advance({ ...IDLE, run: true, ...(right ? { action: 'board' as const } : i % 40 === 0 ? { target: goal } : {}) }, 1 / 20).forEach((x) => heard.add(x));
    }
    expect(rode).toBe(true);
    expect(s.journey.phase).toBe('arrived');
    for (const signal of ['naik', 'turun', 'pintu', 'berangkat', 'gerbang']) expect(heard).toContain(signal);
    const result = s.finish('2026-12-25');
    expect(result.mine.length).toBe(s.journey.ridden.length);
    expect(result.learned.length).toBeGreaterThan(0);
    const code = decodeChallenge(city, result.challengeCode)!;
    expect(code.seed).toBe(SEED);
    const friend = Session.create(city, 'tantangan', code.seed, code);
    expect([friend.trip.from, friend.trip.to]).toEqual([s.trip.from, s.trip.to]);
    expect(friend.opponents.map((o) => o.id)).toContain('teman');
  });

  test('HP baru tahu gangguan setelah tiga menit, sebelumnya memberi peringatan', () => {
    const s = delayed(), { delay } = s.trip, at = (time: number) => ({ ...s.journey, time });
    const lineOf = (time: number) => askPhone(city, s.trip, at(time)).flatMap((r) => r.legs);
    expect(s.notice()).toBeNull();
    s.journey = at(delay!.from + 10);
    s.replan();
    expect(s.notice()).toContain('terlambat');
    const affected = s.routes.map((r) => r.legs.some((l) => l.way.service.line.id === delay!.lineId));
    expect(s.routeCards().map((r) => r.warning !== null)).toEqual(affected);
    expect(lineOf(delay!.from + 400).length).toBeGreaterThan(0);
  });

  test('panduan mengaku kalau pemain keluar dari rencana', () => {
    const s = Session.create(city, 'perjalanan', SEED, null);
    expect(guideOf(city, s.trip, s.journey, [], true).trackId).toBeNull();
    s.choose('0');
    const long = s.legs.find((l) => l.toIndex - l.fromIndex > 1)!, early = long.way.stops[(long.fromIndex + 1) % long.way.stops.length]!;
    expect(guideOf(city, s.trip, { ...s.journey, station: early }, s.legs, true).trackId).toBe(long.way.id);
    expect(guideOf(city, s.trip, { ...s.journey, station: s.trip.to }, [], true).exit).toBe(s.trip.exit);
  });

  test('kelewatan stasiun: petunjuk bilang begitu, bukan terus menyuruh turun', () => {
    const s = Session.create(city, 'perjalanan', SEED, null);
    s.choose('0');
    const leg = s.legs.find((l) => l.toIndex < l.way.stops.length - 1)!, ride = { way: leg.way, run: leg.run, boardIndex: leg.fromIndex, index: leg.toIndex, car: 0, alight: false, boardedAt: leg.dep };
    expect(guideOf(city, s.trip, { ...s.journey, phase: 'riding', ride }, s.legs, true).step.detail).toBe('Sekarang');
    expect(guideOf(city, s.trip, { ...s.journey, phase: 'riding', ride: { ...ride, index: leg.toIndex + 1 } }, s.legs, true).step.text).toBe('Kelewatan!');
  });

  test('papan stasiun tidak membocorkan gangguan sebelum terjadi', () => {
    const s = delayed(), before = { ...s.journey, time: s.trip.delay!.from - 1 };
    expect(departureRows(city, s.trip, before)).toEqual(departureRows(city, { ...s.trip, delay: null }, before));
  });

  test('lawan HP berangkat dari asal dan berakhir di tujuan', () => {
    const s = Session.create(city, 'perjalanan', SEED, null), phone = s.opponents[0]!;
    expect(rivalView(city, phone, s.trip.start).stationId).toBe(s.trip.from);
    expect(rivalView(city, phone, phone.arrive).stationId).toBe(s.trip.to);
  });

  test('peta kota ramai siang hari dan kosong setelah kereta terakhir', () => {
    const noon = trainsNow(city, 12 * 3600);
    expect(noon.length).toBeGreaterThan(200);
    expect(noon.every((t) => t.t >= 0 && t.t <= 1)).toBe(true);
    expect(trainsNow(city, 28 * 3600)).toHaveLength(0);
    expect(departureRows(city, { delay: null } as never, { station: 'shibuya', time: 28 * 3600 } as never)).toEqual([]);
  });
});
