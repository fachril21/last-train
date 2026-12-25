import { describe, expect, test } from 'vitest';
import { servicesOf } from '../src/tokyo/core/services.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import type { Line, Station } from '../src/tokyo/types.ts';

const byId = new Map(STATIONS.map((s) => [s.id, s]));
const unique = (xs: readonly string[]) => new Set(xs).size === xs.length;
const LANDMARKS = ['menara-merah', 'menara-langit', 'simpang-besar', 'gerbang-kuil', 'stasiun-bata', 'istana', 'taman-sakura', 'kota-listrik',
  'jembatan-pelangi', 'roda-raksasa', 'pasar-ikan', 'gedung-kembar', 'patung-anjing', 'stadion', 'kebun-binatang'];

/** Jarak haversine dalam km. */
function km(a: Station, b: Station): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const pairs = (l: Line): [string, string][] =>
  l.stops.slice(l.loop ? 0 : 1).map((id, i) => [l.loop ? id : l.stops[i]!, l.loop ? l.stops[(i + 1) % l.stops.length]! : id]);

// Pasangan yang boleh di luar 0.3-6 km (dibenarkan secara nyata). Saat ini tidak ada.
const DISTANCE_EXCEPTIONS: readonly string[] = [];

describe('tokyo data', () => {
  test('has the requested scale', () => {
    expect(STATIONS.length).toBeGreaterThanOrEqual(200);
    expect(STATIONS.length).toBeLessThanOrEqual(260);
    expect(LINES.length).toBeGreaterThanOrEqual(20);
    expect(LINES.length).toBeLessThanOrEqual(24);
    expect(LINES.filter((l) => l.underground)).toHaveLength(13);
    const loops = LINES.filter((l) => l.loop);
    expect(loops).toHaveLength(1);
    expect(loops[0]!.stops).toHaveLength(30);
    expect(loops[0]!.underground).toBe(false);
  });

  test('stations have unique ids and names and complete fields', () => {
    expect(unique(STATIONS.map((s) => s.id))).toBe(true);
    expect(unique(STATIONS.map((s) => s.name))).toBe(true);
    for (const s of STATIONS) {
      expect(s.kanji.length, s.id).toBeGreaterThan(0);
      expect(s.district.length, s.id).toBeGreaterThan(0);
      expect(s.district.length, `${s.id}: ${s.district}`).toBeLessThanOrEqual(70);
      expect(s.crowd >= 0 && s.crowd <= 1, s.id).toBe(true);
      expect(s.lat >= 35.5 && s.lat <= 35.85, s.id).toBe(true);
      expect(s.lon >= 139.5 && s.lon <= 139.95, s.id).toBe(true);
    }
  });

  test('landmarks come from the list and are each used once', () => {
    const used = STATIONS.flatMap((s) => (s.landmark ? [s.landmark] : []));
    expect(used.toSorted()).toEqual(LANDMARKS.toSorted());
  });

  test('lines have unique ids, letters, names, colours and sane settings', () => {
    for (const key of ['id', 'letter', 'name', 'color'] as const) expect(unique(LINES.map((l) => l[key])), key).toBe(true);
    for (const l of LINES) {
      expect(l.letter.length >= 1 && l.letter.length <= 2, l.id).toBe(true);
      expect(l.color, l.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(l.headway >= 3 && l.headway <= 7, l.id).toBe(true);
      expect(unique(l.stops), l.id).toBe(true);
    }
    expect(new Set(LINES.map((l) => l.pattern)).size).toBe(5);
  });

  test('every stop exists and every station is served', () => {
    for (const l of LINES) for (const id of l.stops) expect(byId.has(id), `${l.id}:${id}`).toBe(true);
    const served = new Set(LINES.flatMap((l) => l.stops));
    expect(STATIONS.filter((s) => !served.has(s.id)).map((s) => s.id)).toEqual([]);
  });

  test('network is fully connected', () => {
    const next = new Map<string, string[]>(STATIONS.map((s) => [s.id, []]));
    for (const l of LINES) for (const [a, b] of pairs(l)) { next.get(a)!.push(b); next.get(b)!.push(a); }
    const seen = new Set([STATIONS[0]!.id]);
    for (const id of seen) for (const n of next.get(id)!) seen.add(n);
    expect(seen.size).toBe(STATIONS.length);
  });

  test('consecutive stops are 0.3-6 km apart', () => {
    const bad = LINES.flatMap((l) => pairs(l)
      .map(([a, b]) => ({ key: `${l.id}:${a}>${b}`, d: km(byId.get(a)!, byId.get(b)!) }))
      .filter((p) => (p.d < 0.3 || p.d > 6) && !DISTANCE_EXCEPTIONS.includes(p.key))
      .map((p) => `${p.key} ${p.d.toFixed(2)}`));
    expect(bad).toEqual([]);
  });

  test('rapid stops are an ordered subset including both ends, on 7-9 surface lines', () => {
    const rapids = LINES.filter((l) => l.rapidStops);
    expect(rapids.length).toBeGreaterThanOrEqual(7);
    expect(rapids.length).toBeLessThanOrEqual(9);
    for (const l of rapids) {
      const stops = l.rapidStops!, at = stops.map((id) => l.stops.indexOf(id));
      expect(l.loop || l.underground, l.id).toBe(false);
      expect(at.every((v, i) => v >= 0 && (i === 0 || v > at[i - 1]!)), l.id).toBe(true);
      expect([stops[0], stops.at(-1)], l.id).toEqual([l.stops[0], l.stops.at(-1)]);
      expect(stops.length, l.id).toBeLessThan(l.stops.length);
      expect(l.rapidHeadway! >= 7 && l.rapidHeadway! <= 12, l.id).toBe(true);
    }
  });

  test('no station has more than 9 services', () => {
    const services = servicesOf(LINES);
    const over = STATIONS.map((s) => ({ id: s.id, n: services.filter((v) => v.stops.includes(s.id)).length })).filter((x) => x.n > 9);
    expect(over).toEqual([]);
  });
});
