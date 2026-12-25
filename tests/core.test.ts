import { describe, expect, test } from 'vitest';
import { MALAM_1 } from '../src/content/malam-1.ts';
import { BENCHES, LENGTH, SPAWN, STAFF, WIDTH, doors, findPath, heightAt, nearest, platformAt, slide, snapToFloor, walkable } from '../src/core/layout.ts';
import { buildTimetable, planRoute, upcoming } from '../src/core/network.ts';
import { IDLE, type Input, type NightState, boardable, createNight, initialState, lastChance, step, timeScale } from '../src/core/night.ts';
import { clock, formatClock } from '../src/core/time.ts';

const DT = 1 / 60;
const night = createNight(MALAM_1);

function until(state: NightState, done: (s: NightState) => boolean, input: Input = IDLE, limitSeconds = 400): NightState {
  let s = state;
  for (let i = 0; i < limitSeconds / DT; i++) {
    if (done(s)) return s;
    s = step(night, s, input, DT);
  }
  throw new Error(`Tidak tercapai dalam ${limitSeconds} detik; jam ${formatClock(s.time)}, fase ${s.phase}`);
}
const goTo = (s: NightState, target: { x: number; z: number }) => until(step(night, s, { ...IDLE, target }, DT), (x) => x.path.length === 0);
const boardAt = (s: NightState, platform: 1 | 2) => {
  const ready = until(goTo(s, doors(platform)[0]!), (x) => boardable(night, x) !== undefined);
  return step(night, ready, { ...IDLE, action: 'board' }, DT);
};

describe('jam', () => {
  test('menulis jam lewat tengah malam', () => expect(formatClock(clock('24:03'))).toBe('00:03'));
  test('menolak jam yang salah tulis', () => expect(() => clock('23.46')).toThrow());
});

describe('jaringan', () => {
  test('kereta yang berakhir di sini tidak ditawarkan', () => expect(upcoming(night.trains, 'Hoshi', 0).every(({ train }) => train.destination === 'Hana')).toBe(true));
  test('rute salah arah tetap menemukan jalan pulang selama masih ada kereta', () => {
    expect(planRoute(night.trains, 'Hana', 'Hoshi', clock('23:52'))?.at(-1)?.to).toBe('Hoshi');
    expect(planRoute(night.trains, 'Hana', 'Hoshi', clock('24:00'))).toBeNull();
  });
  test('menolak layanan satu stasiun', () => expect(() => buildTimetable([{ platform: 1, stops: ['Kita'], departures: [0] }])).toThrow());
});

describe('denah', () => {
  test('semua sel jalan terhubung dari titik mulai', () => {
    for (let z = 0; z < LENGTH; z++) for (let x = 0; x < WIDTH; x++) {
      if (walkable(x, z)) expect(findPath(SPAWN, { x, z }).length, `sel ${x},${z}`).toBeGreaterThan(0);
    }
  });
  test('rel dan bangku tidak bisa diinjak', () => {
    expect(walkable(7, 20)).toBe(false);
    expect(findPath(SPAWN, BENCHES[0]!)).toEqual([]);
  });
  test('pemain tertahan di tepi peron', () => {
    let p = { x: 3.5, z: 20.5 };
    for (let i = 0; i < 200; i++) p = slide(p, 0.05, 0);
    expect(p.x).toBeLessThan(5);
  });
  test('tangga menurun dari aula ke peron', () => {
    expect(heightAt(6)).toBe(3);
    expect(heightAt(8.5)).toBeCloseTo(1.5);
    expect(heightAt(11)).toBe(0);
  });
  test('klik meleset menempel ke lantai terdekat, klik jauh diabaikan', () => {
    expect(snapToFloor({ x: 5.4, z: 20.5 })).toEqual({ x: 4.5, z: 20.5 });
    expect(snapToFloor({ x: 60, z: 20 })).toBeNull();
    expect(snapToFloor({ x: 8, z: 14 })).toBeNull();
  });
  test('titik terdekat butuh minimal satu titik', () => expect(() => nearest(SPAWN, [])).toThrow());
});

describe('malam 1', () => {
  test('naik di peron 2 membawa pulang', () => {
    const riding = boardAt(initialState(night), 2);
    expect(riding.phase).toBe('riding');
    const end = until(riding, (s) => s.phase !== 'riding');
    expect(end).toMatchObject({ phase: 'won', station: 'Hoshi', stats: { wrongTrains: 0 } });
    expect(formatClock(end.time)).toBe('23:54');
  });

  test('salah arah masih bisa diselamatkan dari Hana', () => {
    const wrong = until(boardAt(initialState(night), 1), (s) => s.phase === 'station');
    expect(wrong).toMatchObject({ station: 'Hana', stats: { wrongTrains: 1 } });
    const end = until(boardAt(wrong, 2), (s) => s.phase === 'station' || s.phase === 'won', { ...IDLE });
    expect(end.phase).toBe('won');
    expect(formatClock(end.time)).toBe('00:05');
  });

  test('bisa turun di stasiun tengah saat pintu terbuka, tapi tidak di stasiun naik', () => {
    const start = { ...initialState(night), station: 'Hana', time: clock('23:48') + 30, pos: doors(2)[0]! };
    const riding = step(night, start, { ...IDLE, action: 'board' }, DT);
    expect(step(night, riding, { ...IDLE, action: 'alight' }, DT).phase).toBe('riding');
    expect(until(riding, (s) => s.phase !== 'riding', { ...IDLE, action: 'alight' })).toMatchObject({ phase: 'station', station: 'Kita' });
  });

  test('diam saja berakhir ketinggalan tepat saat kereta terakhir berangkat', () => {
    const end = until(initialState(night), (s) => s.phase === 'lost');
    expect(end.lostReason).toBe('terlewat');
    expect(formatClock(end.time)).toBe('00:03');
    expect(step(night, end, IDLE, DT)).toBe(end);
  });

  test('kereta salah arah yang terakhir membuat kalah dengan sebab yang benar', () => {
    const late = { ...initialState(night), time: clock('23:59') + 20, pos: doors(1)[0]! };
    const riding = step(night, late, { ...IDLE, action: 'board' }, DT);
    expect(until(riding, (s) => s.phase !== 'riding' && s.phase !== 'station').lostReason).toBe('salah-arah');
  });

  test('pintu tertutup tidak bisa dinaiki', () => {
    const early = { ...initialState(night), pos: doors(2)[0]!, time: clock('23:50') };
    expect(boardable(night, early)).toBeUndefined();
    expect(step(night, early, { ...IDLE, action: 'board' }, DT).phase).toBe('station');
  });

  test('duduk mempercepat waktu dan berhenti saat kereta masuk', () => {
    const seated = step(night, initialState(night), { ...IDLE, action: 'sit' }, DT);
    expect(timeScale(night, seated)).toBe(20);
    const up = until(seated, (s) => !s.sitting);
    expect(up.time).toBeLessThan(clock('23:48') + 15);
    expect(timeScale(night, up)).toBe(5);
  });

  test('duduk di peron 2 tidak terputus oleh kereta di peron 1', () => {
    const seated = step(night, { ...initialState(night), pos: { x: 13.5, z: 14.5 } }, { ...IDLE, action: 'sit' }, DT);
    expect(until(seated, (s) => !s.sitting).time).toBeGreaterThan(clock('23:50') + 50);
  });

  test('petugas memakan 2 menit dan memberi kereta yang benar', () => {
    const near = goTo(initialState(night), { x: STAFF.x, z: STAFF.z + 1 });
    const asked = until(step(night, near, { ...IDLE, action: 'ask' }, DT), (s) => s.askUntil === null);
    expect(asked.time - near.time).toBeGreaterThanOrEqual(120);
    expect(asked.advice?.train.destination).toBe('Hoshi');
    expect(asked.stats.asks).toBe(1);
  });

  test('stamina habis setelah lari, lalu pulih', () => {
    let s = { ...initialState(night), pos: { x: 13.5, z: 12.5 } };
    for (let i = 0; i < 6.1 / DT; i++) s = step(night, s, { move: { x: 0, z: i % 240 < 120 ? 1 : -1 }, run: true }, DT);
    expect(s).toMatchObject({ exhausted: true, running: false });
    for (let i = 0; i < 5 / DT; i++) s = step(night, s, IDLE, DT);
    expect(s.exhausted).toBe(false);
  });

  test('kesempatan terakhir dari Kita jam 00:03', () => {
    expect(lastChance(night, 'Kita', night.startTime)).toBe(clock('24:03'));
    expect(lastChance(night, 'Kita', clock('24:03'))).toBeNull();
  });
  test('aula bukan peron', () => expect(platformAt(SPAWN)).toBeNull());
});
