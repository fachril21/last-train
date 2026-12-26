import {
  CARS, CAR_LENGTH, DOOR_OFFSETS, HALL_DEPTH, ISLAND_WIDTH, PITCH, PLATFORM_LENGTH, PLATFORM_Y, STAIR_LENGTH, STAIR_WIDTH, TRACK_GAP,
  type Dir, type Platform, type Point, type Prop, type Rect, type Service, type Station, type StationPlan, type Track,
} from '../types.ts';
import { type Rng, hash, mulberry32 } from './rng.ts';

const HALL_MARGIN = 14, MIN_HALL = 44, GATE_X = 6, TRAIN_MARGIN = 3;
export const GATE_OPENINGS: readonly number[] = [3, 5, 7, 9, 11]; // sel z yang bisa dilewati di baris gerbang

/** Denah stasiun dirakit dari data: satu peron pulau per layanan. Jalur permukaan dan bawah tanah dipisah sayap. */
export function buildPlan(station: Station, services: readonly Service[], nameOf: (id: string) => string): StationPlan {
  const seed = hash(station.id), rng = mulberry32(seed);
  const here = services.filter((s) => s.stops.includes(station.id));
  const surface = here.filter((s) => !s.line.underground), under = here.filter((s) => s.line.underground);
  const flip = seed % 2 === 1;
  const south = flip ? under : surface, north = flip ? surface : under;
  const width = Math.max(MIN_HALL, HALL_MARGIN * 2 + PITCH * Math.max(south.length, north.length));
  const hall: Rect = { x0: 0, x1: width, z0: 0, z1: HALL_DEPTH };
  const platforms = [...wing(south, 'selatan', width, 1, station, nameOf), ...wing(north, 'utara', width, 1 + south.length * 2, station, nameOf)];
  const hasNorth = north.length > 0, hasSouth = south.length > 0, reach = STAIR_LENGTH + PLATFORM_LENGTH;
  return {
    station, seed, hall, platforms, gates: { barat: GATE_X, timur: width - GATE_X - 1 },
    props: [...hallProps(hall, platforms, rng), ...platforms.flatMap((p) => platformProps(p, rng))],
    bounds: { x0: 0, x1: width, z0: hasNorth ? -reach : 0, z1: HALL_DEPTH + (hasSouth ? reach : 0) },
  };
}

function wing(services: readonly Service[], side: Platform['wing'], width: number, firstNumber: number, station: Station, nameOf: (id: string) => string): Platform[] {
  const left = Math.floor((width - services.length * PITCH) / 2);
  return services.map((service, i) => {
    const x0 = left + i * PITCH + (PITCH - ISLAND_WIDTH) / 2, x1 = x0 + ISLAND_WIDTH, sx = x0 + (ISLAND_WIDTH - STAIR_WIDTH) / 2;
    const isSouth = side === 'selatan';
    const stair: Rect = { x0: sx, x1: sx + STAIR_WIDTH, z0: isSouth ? HALL_DEPTH : -STAIR_LENGTH, z1: isSouth ? HALL_DEPTH + STAIR_LENGTH : 0 };
    const z0 = isSouth ? stair.z1 : -STAIR_LENGTH - PLATFORM_LENGTH;
    const area: Rect = { x0, x1, z0, z1: z0 + PLATFORM_LENGTH };
    const trainZ0 = z0 + TRAIN_MARGIN;
    const track = (dir: Dir, trackSide: Dir, number: number): Track => ({
      id: `${service.id}:${dir}`, service, dir, number, side: trackSide,
      toward: directionName(service, dir, station.id, nameOf),
      x: trackSide < 0 ? x0 - TRACK_GAP : x1 + TRACK_GAP,
      doors: Array.from({ length: CARS }, (_, c) => DOOR_OFFSETS.map((o) => ({ x: trackSide < 0 ? x0 + 0.5 : x1 - 0.5, z: trainZ0 + c * CAR_LENGTH + o }))).flat(),
    });
    return { service, wing: side, area, stair, trainZ0, tracks: [track(1, -1, firstNumber + i * 2), track(-1, 1, firstNumber + i * 2 + 1)] };
  });
}

export const ARRIVALS_ONLY = 'Kedatangan'; // rel di stasiun terakhir: kereta tidak bisa dinaiki

/** Tujuan akhir. Di jalur lingkar: tiga stasiun ke depan, seperti papan di jalur lingkar sungguhan. */
export function directionName(service: Service, dir: Dir, at: string, nameOf: (id: string) => string): string {
  const ids = directionIds(service, dir, at);
  return ids[0] === at ? ARRIVALS_ONLY : ids.map(nameOf).join(' · ');
}

export function directionIds(service: Service, dir: Dir, at: string): string[] {
  const { stops } = service, i = stops.indexOf(at), n = stops.length;
  if (!service.line.loop) return [dir === 1 ? stops.at(-1)! : stops[0]!];
  return [3, 7].map((k) => stops[(((i + dir * k) % n) + n) % n]!);
}

const cell = (x: number, z: number, w = 1, d = 1): Rect => ({ x0: x, x1: x + w, z0: z, z1: z + d });

function hallProps(hall: Rect, platforms: readonly Platform[], rng: Rng): Prop[] {
  const props: Prop[] = [];
  const add = (kind: Prop['kind'], rect: Rect, facing: Prop['facing']) => props.push({ kind, rect, y: 0, facing, seed: Math.floor(rng() * 1e9) });
  for (const x of [GATE_X, hall.x1 - GATE_X - 1]) for (let z = 0; z < HALL_DEPTH; z++) if (!GATE_OPENINGS.includes(z)) add('gerbang', cell(x, z), 'timur');
  add('petugas', cell(GATE_X + 3, 0, 2, 2), 'selatan');
  add('petugas', cell(hall.x1 - GATE_X - 5, 0, 2, 2), 'selatan');
  add('mesin-tiket', cell(1, 0, 3, 1), 'selatan');
  add('mesin-tiket', cell(hall.x1 - 4, 0, 3, 1), 'selatan');
  // Toko, loker, dan mesin minuman mengisi dinding di antara tangga.
  for (const [z, facing, side] of [[0, 'selatan', 'utara'], [HALL_DEPTH - 2, 'utara', 'selatan']] as const) {
    const busy = platforms.filter((p) => p.wing === side).map((p) => p.stair);
    for (let x = GATE_X + 7; x + 5 <= hall.x1 - GATE_X - 6; x += 5) {
      if (busy.some((s) => x < s.x1 + 1 && x + 5 > s.x0 - 1)) continue;
      const pick = rng();
      if (pick < 0.62) add('toko', cell(x, z, 5, 2), facing);
      else if (pick < 0.8) add('mesin-minuman', cell(x + 1, facing === 'selatan' ? z : z + 1, 3, 1), facing);
      else add('loker', cell(x, facing === 'selatan' ? z : z + 1, 4, 1), facing);
    }
  }
  const blocksStair = (x: number) => platforms.some(({ stair: s }) => x + 1 > s.x0 && x < s.x1); // pilar di depan tangga menutupi papannya
  for (let x = GATE_X + 8; x < hall.x1 - GATE_X - 6; x += 8) if (!blocksStair(x)) for (const z of [4, 9]) add('pilar', cell(x, z), 'selatan');
  return props;
}

function platformProps(p: Platform, rng: Rng): Prop[] {
  const mid = (p.area.x0 + p.area.x1) / 2 - 1;
  const add = (kind: Prop['kind'], offset: number, d = 1): Prop => ({ kind, rect: cell(mid, p.area.z0 + offset, 2, d), y: PLATFORM_Y, facing: rng() < 0.5 ? 'barat' : 'timur', seed: Math.floor(rng() * 1e9) });
  const near = p.wing === 'selatan' ? (o: number) => o : (o: number) => PLATFORM_LENGTH - o - 3; // tidak menutup kaki tangga
  return [12, 24, 36, 48, 60].flatMap((o, i) => {
    const extra: Prop['kind'] = i === 1 ? 'kios' : i === 3 ? 'mesin-minuman' : 'bangku';
    return [add('pilar', near(o)), add(extra, near(o + 4), extra === 'kios' ? 3 : 2)];
  });
}

/** Grid jalan 1 meter. Tiap sel punya tepat satu ketinggian, jadi gerak cukup dihitung di 2D. */
export interface Grid { readonly x0: number; readonly z0: number; readonly cols: number; readonly rows: number; readonly open: Uint8Array }

export function buildGrid(plan: StationPlan): Grid {
  const { bounds: b } = plan, cols = b.x1 - b.x0, rows = b.z1 - b.z0, open = new Uint8Array(cols * rows);
  const fill = (r: Rect, v: number) => { for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) open[(z - b.z0) * cols + x - b.x0] = v; };
  fill(plan.hall, 1);
  for (const p of plan.platforms) { fill(p.area, 1); fill(p.stair, 1); }
  for (const prop of plan.props) fill(prop.rect, 0);
  return { x0: b.x0, z0: b.z0, cols, rows, open };
}

export function isOpen(g: Grid, x: number, z: number): boolean {
  const cx = Math.floor(x) - g.x0, cz = Math.floor(z) - g.z0;
  return cx >= 0 && cz >= 0 && cx < g.cols && cz < g.rows && g.open[cz * g.cols + cx] === 1;
}

export function heightAt(z: number): number {
  if (z >= 0 && z <= HALL_DEPTH) return 0;
  const past = z < 0 ? -z : z - HALL_DEPTH;
  return PLATFORM_Y * Math.min(1, past / STAIR_LENGTH);
}

export function platformAt(plan: StationPlan, p: Point): Platform | null {
  return plan.platforms.find(({ area: a }) => p.x >= a.x0 && p.x < a.x1 && p.z >= a.z0 && p.z < a.z1) ?? null;
}
