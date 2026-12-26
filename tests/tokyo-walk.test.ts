import { describe, expect, test } from 'vitest';
import { createCity, goesOn, nextDeparture } from '../src/tokyo/core/city.ts';
import { isFull, loadsOf, nextWithRoom } from '../src/tokyo/core/kepadatan.ts';
import { IDLE, startJourney, step } from '../src/tokyo/core/journey.ts';
import { findPath } from '../src/tokyo/core/move.ts';
import { buildGrid, exitPoint, isOpen } from '../src/tokyo/core/plan.ts';
import { createTrip } from '../src/tokyo/core/trips.ts';
import { stillOpen, withClosure } from '../src/tokyo/core/tutup.ts';
import { walkIn } from '../src/tokyo/core/walk.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import type { Point } from '../src/tokyo/types.ts';

const city = createCity(STATIONS, LINES), size = (id: string) => { const p = city.plan(id); return p.hall.x1 * p.halls.length * p.platforms.length; };
const lengthOf = (from: Point, path: readonly Point[]) => path.reduce((sum, p, i) => sum + Math.hypot(p.x - (path[i - 1] ?? from).x, p.z - (path[i - 1] ?? from).z), 0);

describe('jarak jalan di dalam stasiun', () => {
  test('perkiraan HP cocok dengan jalan sungguhan di semua stasiun', () => {
    let worst = 0;
    for (const s of STATIONS) {
      const plan = city.plan(s.id), grid = city.grid(s.id), start = { x: plan.gates.barat + 1.5, z: plan.exitHall.barat.z0 + 7.5 };
      for (const p of plan.platforms) {
        const foot = { x: (p.area.x0 + p.area.x1) / 2, z: p.wing === 'selatan' ? p.area.z0 + 0.5 : p.area.z1 - 0.5 }, other = p.far ? { x: foot.x, z: p.wing === 'selatan' ? p.area.z1 - 0.5 : p.area.z0 + 0.5 } : foot;
        const real = Math.min(...[foot, other].map((f) => lengthOf(start, findPath(grid, start, f)))), guess = walkIn(plan, null, { platform: p }, 0).meters;
        expect(Math.abs(guess - real), `${s.id} ${p.service.id}: kira ${guess.toFixed(0)}, asli ${real.toFixed(0)}`).toBeLessThan(26);
        worst = Math.max(worst, Math.abs(guess - real));
      }
      const out = lengthOf(start, findPath(grid, start, exitPoint(plan, 'timur')));
      expect(out, s.id).toBeGreaterThan(0);
    }
  });
  test('ukuran stasiun terkenal mengikuti aslinya', () => {
    const order = ['shinjuku', 'shibuya', 'ikebukuro', 'ueno', 'meguro', 'mejiro'].map(size);
    expect(order).toEqual([...order].sort((a, b) => b - a));
    expect(size('shinjuku')).toBe(Math.max(...STATIONS.map((s) => size(s.id))));
  });
  test('stasiun yang semua jalurnya bawah tanah punya aula tertutup, yang lain tidak', () => {
    for (const s of STATIONS) { const p = city.plan(s.id); expect(p.enclosed, s.id).toBe(p.platforms.every((x) => x.service.line.underground)); }
    expect(city.plan('yurakucho').platforms.some((p) => p.y > 0)).toBe(true);
  });
});

describe('tangga ditutup', () => {
  const trips = Array.from({ length: 60 }, (_, i) => createTrip(city, 'perjalanan', i + 1)), closed = trips.filter((t) => t.closure);
  test('terjadi di sebagian perjalanan, selalu menyisakan jalan, dan tidak bersamaan dengan gangguan', () => {
    expect(closed.length).toBeGreaterThan(4);
    for (const t of closed) {
      expect(t.delay).toBeNull();
      const plan = withClosure(city, t.closure).plan(t.closure!.station), shut = plan.platforms.find((p) => p.closed)!;
      expect(stillOpen(plan)).toBe(true);
      const stair = shut.closed === 'dekat' ? shut.stair : shut.far!, grid = buildGrid(plan);
      expect(isOpen(grid, stair.x0 + 1, stair.z0 + 1)).toBe(false);
      for (const p of plan.platforms) for (const exit of ['barat', 'timur'] as const) expect(findPath(grid, p.tracks[0].doors[4]!, exitPoint(plan, exit)).length, `${t.closure!.station} ${p.service.id} ${exit}`).toBeGreaterThan(0);
    }
  });
  test('HP tidak tahu, pemain yang tahu tetap bisa menang', () => {
    for (const t of closed) expect(t.best.arrive).toBeLessThan(t.target);
    expect(city.plan(closed[0]!.closure!.station).platforms.some((p) => p.closed)).toBe(false);
  });
});

describe('kereta penuh', () => {
  const stop = (station: string, way: string) => city.stopsAt.get(station)!.find((s) => s.way.id === way)!;
  const mean = (station: string, way: string, hour: number) => { let sum = 0, t = hour * 3600; for (let i = 0; i < 12; i++) { const d = nextDeparture(stop(station, way), t)!; sum += loadsOf(city, d).reduce((a, b) => a + b, 0) / 4; t = d.dep + 1; } return sum / 12; };
  test('pagi penuh ke pusat, sore penuh ke luar, siang lenggang', () => {
    const into = 'poros-lokal:1', away = 'poros-lokal:-1';
    expect(mean('nakano', into, 7.6)).toBeGreaterThan(mean('nakano', away, 7.6) * 1.4);
    expect(mean('nakano', away, 18)).toBeGreaterThan(mean('nakano', into, 18) * 1.2);
    expect(mean('nakano', into, 13)).toBeLessThan(0.5);
    expect(mean('nakano', into, 7.6)).toBeGreaterThan(0.85);
  });
  test('tidak pernah lebih dari dua kereta penuh berturut-turut, dan hanya di jam sibuk', () => {
    let full = 0, seen = 0, noon = 0;
    for (const s of STATIONS) for (const at of city.stopsAt.get(s.id)!) for (const hour of [7.5, 13, 18]) {
      let t = hour * 3600, streak = 0;
      for (let i = 0; i < 10; i++) {
        const d = nextDeparture(at, t); if (!d) break;
        const all = loadsOf(city, d).every(isFull);
        streak = all ? streak + 1 : 0; seen++; if (all) { full++; if (hour === 13) noon++; }
        expect(streak, `${at.way.id} di ${s.id}`).toBeLessThanOrEqual(2);
        t = d.dep + 1;
      }
    }
    expect(noon).toBe(0);
    expect(full / seen).toBeGreaterThan(0.01);
    expect(full / seen).toBeLessThan(0.2);
  });
  test('larut malam di depan gerbong yang masih muat: belum kalah, walau gerbong dekat tangga penuh', () => {
    let seen = 0;
    for (const s of STATIONS) for (const at of city.stopsAt.get(s.id)!) for (let d = nextDeparture(at, 23.2 * 3600); d && seen < 40; d = nextDeparture(at, d.dep + 1)) {
      const loads = loadsOf(city, d), car = loads.findIndex((l) => !isFull(l)), next = at.way.stops[at.index + 1];
      if (!isFull(loads[0]!) && !isFull(loads[3]!) || car < 0 || !next || !goesOn(d)) continue;
      seen++;
      const track = city.plan(s.id).platforms.flatMap((p) => p.tracks).find((x) => x.id === at.way.id)!, trip = { ...createTrip(city, 'terakhir', 1), from: s.id, to: next, delay: null, closure: null };
      expect(step(city, trip, { ...startJourney(city, trip), time: d.dep - 10, checked: 0, pos: track.doors[car * 3 + 1]! }, IDLE, 1 / 60).phase, `${s.id} ${at.way.id}`).toBe('station');
    }
    expect(seen).toBeGreaterThan(0);
  });
  test('nextWithRoom selalu memberi kereta yang masih muat', () => {
    for (const s of STATIONS.slice(0, 60)) for (const at of city.stopsAt.get(s.id)!) { const d = nextWithRoom(city, at, 7.8 * 3600, null); if (d) expect(loadsOf(city, d).some((l) => !isFull(l))).toBe(true); }
  });
});
