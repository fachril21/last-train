import * as THREE from 'three';
import type { Line, Station } from '../../types.ts';
import type { Projection } from './proj.ts';

export const SAMPLES = 10, LANE_GAP = 0.27, LINE_Y = 0.55;
/** Titik jalur: posisi sumbu, tegak lurus (px,pz), dan lajur (satuan LANE_GAP) supaya jalur sejajar tidak bertumpuk. */
export interface PathPoint { readonly x: number; readonly z: number; readonly px: number; readonly pz: number; readonly lane: number }
export interface Path { readonly points: readonly PathPoint[]; readonly length: readonly number[]; readonly total: number }
export interface Network {
  readonly spots: ReadonlyMap<string, { x: number; z: number }>;
  readonly lines: ReadonlyMap<string, readonly (readonly PathPoint[])[]>; // per ruas antar stasiun
  between(lineId: string, from: string, to: string): Path | null;
}

/** forward: arah jalur pertama di ruas itu; urutan lajur mengikutinya agar jalur sejajar tidak saling silang. */
type Lanes = ReadonlyMap<string, { readonly ids: readonly string[]; readonly forward: boolean }>;
const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function measure(points: readonly PathPoint[]): Path {
  const length = [0];
  for (let i = 1; i < points.length; i++) length.push(length[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
  return { points, length, total: length.at(-1) ?? 0 };
}

export function createNetwork(stations: readonly Station[], lines: readonly Line[], proj: Projection): Network {
  const spots = new Map(stations.map((s) => [s.id, proj.at(s.lon, s.lat)]));
  const usable = lines.map((line) => ({ line, stops: line.stops.filter((id) => spots.has(id)) })).filter((l) => l.stops.length > 1);
  const lanes = assignLanes(usable);
  const segments = new Map(usable.map(({ line, stops }) => [line.id, buildSegments(line, stops, spots, lanes)]));
  const order = new Map(usable.map(({ line, stops }) => [line.id, { index: new Map(stops.map((id, i) => [id, i])), loop: line.loop, n: stops.length }]));
  const cache = new Map<string, Path | null>();
  const find = (lineId: string, from: string, to: string): Path | null => {
    const o = order.get(lineId), segs = segments.get(lineId), a = o?.index.get(from), b = o?.index.get(to);
    if (!o || !segs || a === undefined || b === undefined || a === b) return null;
    const ahead = o.loop ? (b - a + o.n) % o.n : b - a, forward = o.loop ? ahead <= o.n / 2 : ahead > 0;
    const hops = forward ? ahead : o.loop ? o.n - ahead : -ahead, points: PathPoint[] = [];
    for (let i = 0; i < hops; i++) {
      const seg = segs[forward ? (a + i) % segs.length : (a - 1 - i + segs.length) % segs.length]!;
      points.push(...(forward ? seg : [...seg].reverse()).slice(i ? 1 : 0));
    }
    return measure(points);
  };
  return {
    spots, lines: segments,
    between(lineId, from, to) {
      const key = `${lineId}|${from}|${to}`, known = cache.get(key);
      if (known !== undefined) return known;
      const path = find(lineId, from, to);
      cache.set(key, path);
      return path;
    },
  };
}

function assignLanes(lines: readonly { line: Line; stops: readonly string[] }[]): Lanes {
  const lanes = new Map<string, { ids: string[]; forward: boolean }>();
  for (const { line, stops } of lines) for (let i = 0; i < stops.length - (line.loop ? 0 : 1); i++) {
    const a = stops[i]!, b = stops[(i + 1) % stops.length]!, key = edgeKey(a, b), lane = lanes.get(key);
    if (lane) lane.ids.push(line.id); else lanes.set(key, { ids: [line.id], forward: a < b });
  }
  return lanes;
}

function buildSegments(line: Line, stops: readonly string[], spots: ReadonlyMap<string, { x: number; z: number }>, lanes: Lanes): PathPoint[][] {
  const n = stops.length, count = n - (line.loop ? 0 : 1);
  const at = (i: number) => spots.get(stops[line.loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!)!;
  const laneOf = (i: number): number => {
    const j = line.loop ? (i + n) % n : i;
    if (j < 0 || j >= count) return NaN;
    const a = stops[j]!, b = stops[(j + 1) % n]!, { ids, forward } = lanes.get(edgeKey(a, b))!;
    return (ids.indexOf(line.id) - (ids.length - 1) / 2) * ((a < b) === forward ? 1 : -1);
  };
  return Array.from({ length: count }, (_, i) => {
    const lane = laneOf(i), before = laneOf(i - 1), after = laneOf(i + 1);
    const start = Number.isNaN(before) ? lane : (lane + before) / 2, end = Number.isNaN(after) ? lane : (lane + after) / 2;
    const p = [at(i - 1), at(i), at(i + 1), at(i + 2)] as const, chord = Math.hypot(p[2].x - p[1].x, p[2].z - p[1].z) || 1e-3;
    const tangent = (a: { x: number; z: number }, b: { x: number; z: number }) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: ((b.x - a.x) / l) * chord, z: ((b.z - a.z) / l) * chord }; };
    const t0 = tangent(p[0], p[2]), t1 = tangent(p[1], p[3]);
    return Array.from({ length: SAMPLES + 1 }, (_, s) => hermite(p[1], p[2], t0, t1, s / SAMPLES, start, lane, end));
  });
}

function hermite(a: { x: number; z: number }, b: { x: number; z: number }, ta: { x: number; z: number }, tb: { x: number; z: number }, t: number, start: number, lane: number, end: number): PathPoint {
  const t2 = t * t, t3 = t2 * t, mix = (k: 'x' | 'z') => (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * ta[k] + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * tb[k];
  const slope = (k: 'x' | 'z') => (6 * t2 - 6 * t) * a[k] + (3 * t2 - 4 * t + 1) * ta[k] + (6 * t - 6 * t2) * b[k] + (3 * t2 - 2 * t) * tb[k];
  const dx = slope('x'), dz = slope('z'), l = Math.hypot(dx, dz) || 1, ease = (u: number) => THREE.MathUtils.smoothstep(u, 0, 1);
  const at = t < 0.3 ? start + (lane - start) * ease(t / 0.3) : t > 0.7 ? lane + (end - lane) * ease((t - 0.7) / 0.3) : lane;
  return { x: mix('x'), z: mix('z'), px: -dz / l, pz: dx / l, lane: at };
}

/** Posisi di sepanjang jalur, t 0..1. */
export function pointAt(path: Path, t: number, widen: number): { x: number; z: number; angle: number } {
  const goal = Math.min(1, Math.max(0, t)) * path.total, { points, length } = path;
  let i = 1;
  while (i < points.length - 1 && length[i]! < goal) i++;
  const a = points[i - 1]!, b = points[i]!, span = length[i]! - length[i - 1]! || 1, u = (goal - length[i - 1]!) / span, off = (p: PathPoint) => p.lane * LANE_GAP * widen;
  const ax = a.x + a.px * off(a), az = a.z + a.pz * off(a), bx = b.x + b.px * off(b), bz = b.z + b.pz * off(b);
  return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, angle: Math.atan2(b.x - a.x, b.z - a.z) };
}
