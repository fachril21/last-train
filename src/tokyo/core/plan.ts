import { cardOf, depthOf } from '../data/kartu.ts';
import {
  CARS, CAR_LENGTH, DOOR_OFFSETS, HALL_DEPTH, ISLAND_WIDTH, PITCH, PLATFORM_LENGTH, STAIR_WIDTH, TRACK_GAP,
  type Dir, type ExitSide, type Platform, type Point, type Prop, type Rect, type Service, type Station, type StationPlan, type Track,
} from '../types.ts';
import { type Rng, hash, mulberry32 } from './rng.ts';

const HALL_MARGIN = 14, GATE_X = 6, TRAIN_MARGIN = 3, SURFACE_Y = -5, ELEVATED_Y = 7, // cukup tinggi supaya relnya lewat di atas plafon aula
  STEP_RUN = 2; // 2 meter mendatar per meter naik
export const GATE_OPENINGS: readonly number[] = [3, 5, 7, 9, 11]; // jarak dari tepi aula; sel yang bisa dilewati di baris gerbang

/** Lebar aula menurut jumlah penumpang asli. */
const widthFor = (riders: number) => (riders < 40 ? 32 : riders < 120 ? 44 : riders < 300 ? 58 : riders < 800 ? 76 : riders < 2000 ? 100 : 130);

/** Denah stasiun dirakit dari data stasiun aslinya: satu peron pulau per layanan. Jalur permukaan dan bawah tanah dipisah sayap. */
export function buildPlan(station: Station, services: readonly Service[], nameOf: (id: string) => string): StationPlan {
  const seed = hash(station.id), rng = mulberry32(seed), here = services.filter((s) => s.stops.includes(station.id)), card = cardOf(station.id, here.length);
  const surface = shuffled(here.filter((s) => !s.line.underground), rng), under = shuffled(here.filter((s) => s.line.underground), rng), flip = seed % 2 === 1;
  const southHas = flip ? under : surface, northHas = flip ? surface : under;
  const yOf = (list: readonly Service[]) => (list[0]?.line.underground ? -Math.max(...list.map((s) => depthOf(s.line.id))) : card.elevated ? ELEVATED_Y : SURFACE_Y);
  // Aula kedua di ujung sayap yang jalurnya paling banyak; aula ketiga di sayap satunya.
  const southFirst = southHas.length >= northHas.length, wants = (first: boolean, list: readonly Service[]) => list.length > 0 && card.halls > (first ? 1 : 2);
  const pitch = PITCH + card.spread, width = Math.max(widthFor(card.riders), HALL_MARGIN * 2 + pitch * Math.max(southHas.length, northHas.length) - card.spread);
  const numbers = shuffled([...southHas, ...northHas], rng), wing = (list: readonly Service[], side: Platform['wing'], far: boolean) =>
    wingOf({ services: list, side, far, y: yOf(list), width, pitch, numberOf: (s) => 1 + numbers.indexOf(s) * 2, at: station.id, nameOf, rng });
  const south = wing(southHas, 'selatan', wants(southFirst, southHas)), north = wing(northHas, 'utara', wants(!southFirst, northHas)), platforms = [...south, ...north];
  const hall: Rect = { x0: 0, x1: width, z0: 0, z1: HALL_DEPTH }, end = (p?: Platform) => (p?.far ? (p.wing === 'selatan' ? p.far.z1 : p.far.z0 - HALL_DEPTH) : null);
  const farHall = (z: number | null): Rect | null => (z === null ? null : { x0: 0, x1: width, z0: z, z1: z + HALL_DEPTH }), far = [farHall(end(south[0])), farHall(end(north[0]))];
  const halls = [hall, ...far.filter((h): h is Rect => h !== null)], ends = [...south, ...north].flatMap((p) => [p.area.z0, p.area.z1]);
  // Dua aula: tiap aula punya satu pintu keluar. Tiga aula: pintunya di kedua ujung, aula tengah hanya untuk pindah jalur.
  const exitHall = { barat: halls[2] ?? hall, timur: halls[1] ?? hall }, gates = { barat: GATE_X, timur: width - GATE_X - 1 };
  return {
    station, seed, hall, halls, platforms, gates, exitHall, exitNames: card.exits, riders: card.riders, enclosed: surface.length === 0,
    props: [...halls.flatMap((h) => hallProps(h, platforms, { barat: exitHall.barat === h, timur: exitHall.timur === h }, rng)), ...platforms.flatMap((p) => platformProps(p, rng))],
    bounds: { x0: 0, x1: width, z0: Math.min(...halls.map((h) => h.z0), ...ends), z1: Math.max(...halls.map((h) => h.z1), ...ends) },
  };
}

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  return items.map((item) => ({ item, key: rng() })).sort((a, b) => a.key - b.key).map((e) => e.item);
}

interface WingSpec { readonly services: readonly Service[]; readonly side: Platform['wing']; readonly far: boolean; readonly y: number; readonly width: number; readonly pitch: number; readonly numberOf: (s: Service) => number; readonly at: string; readonly nameOf: (id: string) => string; readonly rng: Rng }

function wingOf({ services, side, far, y, width, pitch, numberOf, at, nameOf, rng }: WingSpec): Platform[] {
  const used = (services.length - 1) * pitch + PITCH, loose = Math.max(0, width - HALL_MARGIN * 2 - used), south = side === 'selatan', run = Math.abs(y) * STEP_RUN;
  // Sisa ruang dibagi tidak rata, supaya letak tangga tidak bisa dihafal dari stasiun lain.
  const left = HALL_MARGIN + Math.floor(loose * (0.2 + rng() * 0.6));
  return services.map((service, i) => {
    const x0 = left + i * pitch + (PITCH - ISLAND_WIDTH) / 2, x1 = x0 + ISLAND_WIDTH, sx = x0 + (ISLAND_WIDTH - STAIR_WIDTH) / 2, first = numberOf(service);
    const stairAt = (z: number): Rect => ({ x0: sx, x1: sx + STAIR_WIDTH, z0: z, z1: z + run });
    const stair = stairAt(south ? HALL_DEPTH : -run), z0 = south ? stair.z1 : -run - PLATFORM_LENGTH, area: Rect = { x0, x1, z0, z1: z0 + PLATFORM_LENGTH }, trainZ0 = z0 + TRAIN_MARGIN;
    const track = (dir: Dir, trackSide: Dir, number: number): Track => ({
      id: `${service.id}:${dir}`, service, dir, number, side: trackSide, toward: directionName(service, dir, at, nameOf), x: trackSide < 0 ? x0 - TRACK_GAP : x1 + TRACK_GAP,
      doors: Array.from({ length: CARS }, (_, c) => DOOR_OFFSETS.map((o) => ({ x: trackSide < 0 ? x0 + 0.5 : x1 - 0.5, z: trainZ0 + c * CAR_LENGTH + o }))).flat(),
    });
    return { service, wing: side, y, area, stair, far: far ? stairAt(south ? area.z1 : area.z0 - run) : null, trainZ0, tracks: [track(1, -1, first), track(-1, 1, first + 1)] };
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

function hallProps(hall: Rect, platforms: readonly Platform[], exits: Readonly<Record<'barat' | 'timur', boolean>>, rng: Rng): Prop[] {
  const props: Prop[] = [], { z0 } = hall, last = hall.x1 - GATE_X - 1;
  const add = (kind: Prop['kind'], rect: Rect, facing: Prop['facing']) => props.push({ kind, rect, y: 0, facing, seed: Math.floor(rng() * 1e9) });
  for (const [x, on] of [[GATE_X, exits.barat], [last, exits.timur]] as const) if (on) for (let z = 0; z < HALL_DEPTH; z++) if (!GATE_OPENINGS.includes(z)) add('gerbang', cell(x, z0 + z), 'timur');
  if (exits.barat) { add('petugas', cell(GATE_X + 3, z0, 2, 2), 'selatan'); add('mesin-tiket', cell(1, z0, 3, 1), 'selatan'); }
  if (exits.timur) { add('petugas', cell(last - 4, z0, 2, 2), 'selatan'); add('mesin-tiket', cell(hall.x1 - 4, z0, 3, 1), 'selatan'); }
  // Tangga yang bermuara di dinding utara atau selatan aula ini.
  const mouths = (z: number) => platforms.flatMap((p) => [p.stair, ...(p.far ? [p.far] : [])]).filter((s) => s.z0 === z || s.z1 === z);
  // Toko, loker, dan mesin minuman mengisi dinding di antara tangga.
  for (const [z, facing, wall] of [[z0, 'selatan', z0], [z0 + HALL_DEPTH - 2, 'utara', z0 + HALL_DEPTH]] as const) {
    const busy = mouths(wall);
    for (let x = GATE_X + 7; x + 5 <= hall.x1 - GATE_X - 6; x += 5) {
      if (busy.some((s) => x < s.x1 + 1 && x + 5 > s.x0 - 1)) continue;
      const pick = rng();
      if (pick < 0.62) add('toko', cell(x, z, 5, 2), facing);
      else if (pick < 0.8) add('mesin-minuman', cell(x + 1, facing === 'selatan' ? z : z + 1, 3, 1), facing);
      else add('loker', cell(x, facing === 'selatan' ? z : z + 1, 4, 1), facing);
    }
  }
  const stairs = [...mouths(z0), ...mouths(z0 + HALL_DEPTH)], blocksStair = (x: number) => stairs.some((s) => x + 1 > s.x0 && x < s.x1); // pilar di depan tangga menutupi papannya
  for (let x = GATE_X + 8; x < hall.x1 - GATE_X - 6; x += 8) if (!blocksStair(x)) for (const z of [4, 9]) add('pilar', cell(x, z0 + z), 'selatan');
  return props;
}

function platformProps(p: Platform, rng: Rng): Prop[] {
  const mid = (p.area.x0 + p.area.x1) / 2 - 1;
  const add = (kind: Prop['kind'], offset: number, d = 1): Prop => ({ kind, rect: cell(mid, p.area.z0 + offset, 2, d), y: p.y, facing: rng() < 0.5 ? 'barat' : 'timur', seed: Math.floor(rng() * 1e9) });
  const near = p.wing === 'selatan' ? (o: number) => o : (o: number) => PLATFORM_LENGTH - o - 3; // tidak menutup kaki tangga
  return [12, 24, 36, 48].flatMap((o, i) => {
    const extra: Prop['kind'] = i === 1 ? 'kios' : i === 3 ? 'mesin-minuman' : 'bangku';
    return [add('pilar', near(o)), add(extra, near(o + 4), extra === 'kios' ? 3 : 2)];
  });
}

/** Grid jalan 1 meter. Tiap sel punya tepat satu ketinggian, jadi gerak cukup dihitung di 2D. */
export interface Grid { readonly x0: number; readonly z0: number; readonly cols: number; readonly rows: number; readonly open: Uint8Array }

export function buildGrid(plan: StationPlan): Grid {
  const { bounds: b } = plan, cols = b.x1 - b.x0, rows = b.z1 - b.z0, open = new Uint8Array(cols * rows);
  const fill = (r: Rect, v: number) => { for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) open[(z - b.z0) * cols + x - b.x0] = v; };
  plan.halls.forEach((h) => fill(h, 1));
  for (const p of plan.platforms) { fill(p.area, 1); if (p.closed !== 'dekat') fill(p.stair, 1); if (p.far && p.closed !== 'jauh') fill(p.far, 1); }
  for (const prop of plan.props) fill(prop.rect, 0);
  return { x0: b.x0, z0: b.z0, cols, rows, open };
}

/** Titik tepat di luar gerbang pintu keluar. */
export function exitPoint(plan: StationPlan, exit: ExitSide): Point {
  return { x: exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: plan.exitHall[exit].z0 + 7.5 };
}

export function isOpen(g: Grid, x: number, z: number): boolean {
  const cx = Math.floor(x) - g.x0, cz = Math.floor(z) - g.z0;
  return cx >= 0 && cz >= 0 && cx < g.cols && cz < g.rows && g.open[cz * g.cols + cx] === 1;
}

/** Tinggi lantai. Semua peron di satu sayap sama tingginya, jadi cukup dihitung dari z. */
export function heightAt(plan: StationPlan, z: number): number {
  const p = plan.platforms.find((q) => (q.wing === 'selatan' ? z > HALL_DEPTH : z < 0));
  if (!p) return 0;
  const { stair, far } = p, run = stair.z1 - stair.z0, south = p.wing === 'selatan', past = south ? z - HALL_DEPTH : -z;
  const back = far ? (south ? far.z1 - z : z - far.z0) : Infinity; // jarak ke aula ujung
  return p.y * Math.min(1, Math.max(0, Math.min(past, back) / run));
}

export function platformAt(plan: StationPlan, p: Point): Platform | null {
  return plan.platforms.find(({ area: a }) => p.x >= a.x0 && p.x < a.x1 && p.z >= a.z0 && p.z < a.z1) ?? null;
}
