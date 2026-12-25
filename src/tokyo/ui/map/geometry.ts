import type { Line, Station } from '../../types.ts';

/** Hitungan peta: proyeksi, jalur sejajar, garis halus, letak nama. Tanpa DOM. */
export type Pt = readonly [number, number];
const KM_PER_DEGREE = 111;

export function projectStations(stations: readonly Station[]): ReadonlyMap<string, Pt> {
  if (stations.length === 0) return new Map();
  const lats = stations.map((s) => s.lat), minLon = Math.min(...stations.map((s) => s.lon)), maxLat = Math.max(...lats);
  const squeeze = Math.cos(((maxLat + Math.min(...lats)) / 2) * (Math.PI / 180));
  return new Map(stations.map((s) => [s.id, [(s.lon - minLon) * squeeze * KM_PER_DEGREE, (maxLat - s.lat) * KM_PER_DEGREE] as const]));
}

const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export type Corridors = ReadonlyMap<string, readonly string[]>;

function edgesOf(line: Line): readonly (readonly [string, string])[] {
  const n = line.stops.length;
  return Array.from({ length: Math.max(0, line.loop ? n : n - 1) }, (_, i) => [line.stops[i]!, line.stops[(i + 1) % n]!] as const);
}

export function findCorridors(lines: readonly Line[]): Corridors {
  const map = new Map<string, readonly string[]>();
  for (const line of lines) for (const [a, b] of edgesOf(line)) {
    const key = edgeKey(a, b), list = map.get(key) ?? [];
    if (!list.includes(line.id)) map.set(key, [...list, line.id]);
  }
  return map;
}

/** Geser tegak lurus untuk satu ruas; arah dibakukan supaya jalur sejajar tidak saling silang. */
function edgeOffset(lineId: string, a: string, b: string, at: ReadonlyMap<string, Pt>, corridors: Corridors): Pt {
  const mates = corridors.get(edgeKey(a, b)) ?? [];
  const from = at.get(a < b ? a : b), to = at.get(a < b ? b : a);
  if (mates.length < 2 || !from || !to) return [0, 0];
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1;
  const slot = mates.indexOf(lineId) - (mates.length - 1) / 2;
  return [(-dy / len) * slot, (dx / len) * slot];
}

export interface Track2D { readonly line: Line; readonly base: readonly Pt[]; readonly shift: readonly Pt[] }

export function buildTracks(lines: readonly Line[], at: ReadonlyMap<string, Pt>): readonly Track2D[] {
  const corridors = findCorridors(lines);
  return lines.map((raw) => {
    const line = { ...raw, stops: raw.stops.filter((id) => at.has(id)) }, n = line.stops.length;
    const offset = (i: number): readonly Pt[] =>
      line.loop || (i >= 0 && i < n - 1) ? [edgeOffset(line.id, line.stops[(i + n) % n]!, line.stops[(i + 1) % n]!, at, corridors)] : [];
    const shift = line.stops.map((_, i): Pt => {
      const near = [...offset(i - 1), ...offset(i)], count = near.length || 1;
      return [near.reduce((t, p) => t + p[0], 0) / count, near.reduce((t, p) => t + p[1], 0) / count];
    });
    return { line, base: line.stops.map((id) => at.get(id)!), shift };
  });
}

export const place = (track: Track2D, scale: number, gap: number): readonly Pt[] =>
  track.base.map((p, i) => [p[0] * scale + track.shift[i]![0] * gap, p[1] * scale + track.shift[i]![1] * gap] as const);

const n1 = (v: number) => v.toFixed(1);
export const move = (p: Pt): string => `M${n1(p[0])} ${n1(p[1])}`;

/** Satu perintah C per ruas. Gagang dibatasi 30% panjang ruas supaya tidak pernah melingkar. */
export function curves(points: readonly Pt[], loop: boolean): readonly string[] {
  const n = points.length, at = (i: number) => points[loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
  const tangent = (i: number): Pt => {
    const a = at(i - 1), b = at(i + 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  };
  return Array.from({ length: Math.max(0, loop ? n : n - 1) }, (_, i) => {
    const p = at(i), q = at(i + 1), reach = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.3, u = tangent(i), v = tangent(i + 1);
    return `C${n1(p[0] + u[0] * reach)} ${n1(p[1] + u[1] * reach)} ${n1(q[0] - v[0] * reach)} ${n1(q[1] - v[1] * reach)} ${n1(q[0])} ${n1(q[1])}`;
  });
}

/** Ruas-ruas jalur yang dilewati satu perjalanan. Jalur lingkar memilih arah yang memuat semua pemberhentian. */
export function legSegments(line: Line, stopIds: readonly string[]): readonly number[] {
  const n = line.stops.length, a = line.stops.indexOf(stopIds[0] ?? ''), b = line.stops.indexOf(stopIds[stopIds.length - 1] ?? '');
  if (a < 0 || b < 0 || a === b) return [];
  const walk = (from: number, to: number) => Array.from({ length: (to - from + n) % n }, (_, i) => (from + i) % n);
  if (!line.loop) return walk(Math.min(a, b), Math.max(a, b));
  const options = [walk(a, b), walk(b, a)].sort((p, q) => p.length - q.length);
  const covers = (segments: readonly number[]) => stopIds.every((id) => segments.some((i) => line.stops[i] === id || line.stops[(i + 1) % n] === id));
  return options.find(covers) ?? options[0]!;
}

export interface LabelAsk { readonly id: string; readonly x: number; readonly y: number; readonly width: number; readonly reach: number }
export interface LabelSpot { readonly x: number; readonly y: number; readonly anchor: 'start' | 'end' | 'middle' }
type Box = readonly [number, number, number, number];

function spotsFor(a: LabelAsk, height: number): readonly (readonly [LabelSpot, Box])[] {
  const mid = a.y + height * 0.32, half = height / 2;
  return [
    [{ x: a.x + a.reach, y: mid, anchor: 'start' }, [a.x + a.reach, a.y - half, a.x + a.reach + a.width, a.y + half]],
    [{ x: a.x - a.reach, y: mid, anchor: 'end' }, [a.x - a.reach - a.width, a.y - half, a.x - a.reach, a.y + half]],
    [{ x: a.x, y: a.y + a.reach + height * 0.7, anchor: 'middle' }, [a.x - a.width / 2, a.y + a.reach, a.x + a.width / 2, a.y + a.reach + height]],
    [{ x: a.x, y: a.y - a.reach - 2, anchor: 'middle' }, [a.x - a.width / 2, a.y - a.reach - height, a.x + a.width / 2, a.y - a.reach]],
  ];
}

/** Penempatan rakus: asks terurut dari yang paling penting; nama yang bertabrakan tidak ditampilkan. */
export function placeLabels(asks: readonly LabelAsk[], height: number, pad: number, blocked: readonly Pt[]): ReadonlyMap<string, LabelSpot> {
  const taken: Box[] = blocked.map((p) => [p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9] as const), result = new Map<string, LabelSpot>();
  const free = (b: Box) => taken.every((t) => b[2] < t[0] || b[0] > t[2] || b[3] < t[1] || b[1] > t[3]);
  for (const ask of asks) {
    const found = spotsFor(ask, height).find(([, b]) => free([b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]));
    if (!found) continue;
    taken.push(found[1]);
    result.set(ask.id, found[0]);
  }
  return result;
}
