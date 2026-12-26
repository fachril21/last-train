import { describe, expect, test } from 'vitest';
import { callOf, createCity } from '../src/tokyo/core/city.ts';
import { coming, hopMeters, leaving, travel } from '../src/tokyo/core/motion.ts';
import { Transit } from '../src/tokyo/game/transit.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';

const city = createCity(STATIONS, LINES);

describe('gerak kereta', () => {
  test('mulai dan berakhir diam, menempuh jarak penuh, tidak pernah mundur atau melompat', () => {
    for (const [m, s] of [[1300, 115], [600, 85], [4000, 210], [900, 40], [1300, 900]] as const) {
      expect(travel(m, s, 0)).toEqual({ done: 0, left: m, speed: 0 });
      expect(travel(m, s, s).left).toBeCloseTo(0);
      expect(travel(m, s, s).speed).toBeCloseTo(0);
      let last = 0;
      for (let t = 0; t <= s; t += 0.1) { const { done, speed } = travel(m, s, t); expect(done).toBeGreaterThanOrEqual(last - 1e-6); expect(done - last).toBeLessThanOrEqual(speed * 0.1 + 0.3); last = done; }
    }
  });
  test('di seluruh kota kecepatannya masuk akal untuk kereta sungguhan', () => {
    const top = city.ways.flatMap((way) => way.stops.slice(1).map((_, i) => { const m = hopMeters(city, way, i), s = way.at[i + 1]! - way.at[i]! - 40; return travel(m, s, s / 2).speed * 3.6; }));
    expect(Math.min(...top)).toBeGreaterThan(20);
    expect(Math.max(...top)).toBeLessThan(110);
  });
  test('gangguan di tengah ruas: berhenti menunggu, lalu tetap tiba tepat di jadwal barunya', () => {
    const way = city.ways[0]!, plain = callOf(way, 200, 1)!, delay = { lineId: way.service.line.id, from: plain.dep + 10, seconds: 600 }, now = callOf(way, 200, 1, delay)!, next = callOf(way, 200, 2, delay)!;
    expect(next.arr - now.dep).toBeGreaterThan(600);
    expect(leaving(city, now, delay, now.dep + 300).speed).toBeCloseTo(0);
    expect(leaving(city, now, delay, now.dep + 30).speed).toBeGreaterThan(5);
    expect(leaving(city, now, delay, next.arr).left).toBeCloseTo(0);
  });
  test('dilihat dari stasiun asal atau tujuan, keretanya di tempat yang sama', () => {
    const way = city.ways[0]!, now = callOf(way, 200, 1)!, next = callOf(way, 200, 2)!, t = (now.dep + next.arr) / 2;
    expect(coming(city, next, null, t)).toEqual(leaving(city, now, null, t));
    expect(coming(city, callOf(way, 200, 0)!, null, callOf(way, 200, 0)!.arr).left).toBeCloseTo(0);
  });
});

describe('melangkah lewat pintu', () => {
  const door = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 4 }] as const;
  test('selalu bergerak maju sampai selesai, kurang dari dua detik', () => {
    const t = new Transit('naik', door), seen = [];
    for (let i = 0; i < 200; i++) { const at = t.advance(1 / 60, door[3]); if (!at) break; seen.push(at.x + at.z); }
    expect(seen.length).toBeGreaterThan(30);
    expect(seen.length).toBeLessThan(120);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });
  test('saat turun, tujuannya mengikuti pemain yang sudah mulai berjalan', () => {
    const t = new Transit('turun', door);
    let last = { x: 0, z: 0 };
    for (let i = 0; i < 200; i++) { const at = t.advance(1 / 60, { x: 3 + i / 60, z: 4 }); if (!at) break; last = at; }
    expect(last.x).toBeGreaterThan(3.5);
  });
});
