import { type Grid, GATE_OPENINGS, buildGrid, isOpen } from '../../core/plan.ts';
import { HALL_DEPTH, type Dir, type Platform, type Point, type Prop, type Rect, type StationPlan } from '../../types.ts';

/** Arah jalan per sel aula. next: sel terjauh yang terlihat lurus; step: sel tetangga berikutnya (cadangan kalau tersangkut). */
export interface Field { readonly next: Int32Array; readonly step: Int32Array }
export interface Spot { readonly hall: number; readonly field: Field; readonly x: number; readonly z: number; readonly face: number } // tempat berhenti di aula
/** Satu tangga yang terbuka. dir: arah z dari aula ke peron. Dua lajur, jalan di kiri seperti di Tokyo. */
export interface Lane { readonly platform: number; readonly hall: number; readonly dir: Dir; readonly mid: number; readonly foot: number; readonly run: number; readonly down: number; readonly up: number; readonly field: Field }
export interface Nav {
  readonly grid: Grid;
  readonly cols: number;
  readonly halls: readonly Rect[];
  readonly exitHall: readonly [number, number]; // nomor aula pintu keluar [barat, timur]
  readonly gatesIn: readonly (readonly Field[])[]; // [barat, timur]
  readonly gatesOut: readonly (readonly Field[])[];
  readonly spots: readonly Spot[];
  readonly lanes: readonly (readonly Lane[])[]; // per peron: satu atau dua tangga yang terbuka
}

const ROWS = HALL_DEPTH + 2; // aula + satu baris mulut tangga di utara dan selatan
const ORTHO = 5, DIAGONAL = 7, WALL_COST = 4, SIGHT = 22, BODY = 0.32, FAR = 1e9;
export const IN_ROWS = [1, 3], OUT_ROWS = [0, 2, 4]; // bukaan gerbang yang dipakai masuk dan keluar
const MAX_SPOTS = 14, SPOTS_PER_EXTRA_HALL = 7;

export const cellX = (cols: number, c: number): number => (c % cols) + 0.5;
export const cellZ = (cols: number, c: number, z0: number): number => z0 + Math.floor(c / cols) - 0.5;
export const hallCell = (cols: number, x: number, z: number, z0: number): number => (Math.floor(z) - z0 + 1) * cols + Math.floor(x);
export const hallAt = (halls: readonly Rect[], z: number): number => { for (let h = 0; h < halls.length; h++) if (z >= halls[h]!.z0 && z < halls[h]!.z1) return h; return -1; };

interface Region { cols: number; open: Uint8Array; cost: Uint8Array }

function region(hall: Rect, grid: Grid): Region {
  const cols = hall.x1, open = new Uint8Array(cols * ROWS), cost = new Uint8Array(cols * ROWS);
  for (let c = 0; c < open.length; c++) open[c] = isOpen(grid, cellX(cols, c), cellZ(cols, c, hall.z0)) ? 1 : 0;
  for (let c = 0; c < open.length; c++) {
    const x = c % cols, blocked = (i: number, ok: boolean) => !ok || open[i] !== 1;
    if (blocked(c - 1, x > 0) || blocked(c + 1, x < cols - 1) || blocked(c - cols, c >= cols) || blocked(c + cols, c + cols < open.length)) cost[c] = WALL_COST;
  }
  return { cols, open, cost };
}

/** Garis lurus selebar badan antara dua pusat sel, tanpa menyentuh sel tertutup. */
function sees(r: Region, a: number, b: number): boolean {
  const ax = a % r.cols + 0.5, az = Math.floor(a / r.cols) + 0.5, dx = b % r.cols + 0.5 - ax, dz = Math.floor(b / r.cols) + 0.5 - az, d = Math.hypot(dx, dz);
  if (d > SIGHT) return false;
  const n = Math.ceil(d / 0.45), nx = (-dz / d) * BODY, nz = (dx / d) * BODY;
  for (let i = 1; i < n; i++) {
    const x = ax + (dx * i) / n, z = az + (dz * i) / n;
    if (r.open[Math.floor(z + nz) * r.cols + Math.floor(x + nx)] !== 1 || r.open[Math.floor(z - nz) * r.cols + Math.floor(x - nx)] !== 1) return false;
  }
  return true;
}

function buildField(r: Region, goals: readonly number[], scratch: { dist: Int32Array; queue: Int32Array; queued: Uint8Array }): Field {
  const { cols, open, cost } = r, size = open.length, { dist, queue, queued } = scratch;
  const next = new Int32Array(size), step = new Int32Array(size);
  dist.fill(FAR);
  for (let c = 0; c < size; c++) next[c] = step[c] = c;
  let head = 0, tail = 0, waiting = 0;
  const push = (c: number) => { if (queued[c]) return; queued[c] = 1; queue[tail] = c; tail = (tail + 1) % size; waiting++; };
  for (const g of goals) { dist[g] = 0; push(g); }
  while (waiting > 0) {
    const c = queue[head]!, x = c % cols;
    head = (head + 1) % size; waiting--; queued[c] = 0;
    for (let dz = -cols; dz <= cols; dz += cols) for (let dx = -1; dx <= 1; dx++) {
      const n = c + dz + dx, diagonal = dx !== 0 && dz !== 0;
      if (n === c || n < 0 || n >= size || x + dx < 0 || x + dx >= cols || open[n] !== 1) continue;
      if (diagonal && (open[c + dx] !== 1 || open[c + dz] !== 1)) continue;
      const d = dist[c]! + (diagonal ? DIAGONAL : ORTHO) + cost[n]!;
      if (d < dist[n]!) { dist[n] = d; step[n] = c; push(n); }
    }
  }
  // Urut dari yang terdekat: jarak dan nomor sel dijadikan satu angka supaya bisa diurutkan tanpa fungsi pembanding.
  const keys = new Float64Array(size);
  let reached = 0;
  for (let c = 0; c < size; c++) if (dist[c]! < FAR && dist[c]! > 0) keys[reached++] = dist[c]! * size + c;
  for (const key of keys.subarray(0, reached).sort()) { const c = key % size; next[c] = sees(r, c, next[step[c]!]!) ? next[step[c]!]! : step[c]!; }
  return { next, step };
}

const FACES: Record<Prop['facing'], readonly [number, number, number]> = { selatan: [0, 1, Math.PI], utara: [0, -1, 0], timur: [1, 0, -Math.PI / 2], barat: [-1, 0, Math.PI / 2] };

interface Place { readonly x: number; readonly z: number; readonly face: number }
/** Orang berhenti di depan toko/mesin (menghadap barangnya) dan bersandar di pilar (membelakangi pilar). */
function spotCells(plan: StationPlan, grid: Grid, hall: Rect, most: number): Place[] {
  const out: Place[] = [];
  const add = (x: number, z: number, face: number) => { if (isOpen(grid, x, z)) out.push({ x, z, face }); };
  plan.props.filter((p) => p.y === 0 && p.rect.z0 >= hall.z0 && p.rect.z1 <= hall.z1).forEach((p, i) => {
    const { x0, x1, z0, z1 } = p.rect, [, fz, look] = FACES[p.facing];
    if (p.kind === 'pilar') { const e = i % 2 ? 1 : -1; add((x0 + x1) / 2 + e, z0 + 0.5, (e * Math.PI) / 2); }
    if (p.kind !== 'toko' && p.kind !== 'mesin-minuman' && p.kind !== 'mesin-tiket') return;
    add(Math.floor(x0 + 1 + (p.seed % Math.max(1, x1 - x0 - 1))) + 0.5, fz > 0 ? z1 + 0.5 : z0 - 0.5, look);
  });
  const stride = Math.max(1, out.length / most);
  return Array.from({ length: Math.min(most, out.length) }, (_, i) => out[Math.floor(i * stride)]!);
}

type Stair = Omit<Lane, 'field' | 'platform'>;
/** Tangga terbuka sebuah peron; yang ditutup perbaikan tidak pernah ditawarkan. */
function stairsOf(plan: StationPlan, p: Platform): Stair[] {
  const south: Dir = p.wing === 'selatan' ? 1 : -1, stairs: Stair[] = [];
  for (const [rect, dir, end] of [[p.stair, south, 'dekat'], [p.far, south > 0 ? -1 : 1, 'jauh']] as const) {
    if (!rect || p.closed === end) continue;
    const mid = (rect.x0 + rect.x1) / 2, mouth = dir > 0 ? rect.z0 : rect.z1, hall = plan.halls.findIndex((h) => (dir > 0 ? h.z1 : h.z0) === mouth);
    if (hall >= 0) stairs.push({ hall, dir, mid, foot: dir > 0 ? rect.z1 : rect.z0, run: rect.z1 - rect.z0, down: mid + dir, up: mid - dir });
  }
  return stairs;
}

export function buildNav(plan: StationPlan): Nav {
  const grid = buildGrid(plan), regions = plan.halls.map((h) => region(h, grid)), { cols } = regions[0]!, size = cols * ROWS;
  const scratch = { dist: new Int32Array(size), queue: new Int32Array(size), queued: new Uint8Array(size) };
  const field = (hall: number, cells: readonly Point[], within = regions[hall]!) => buildField(within, cells.map((p) => hallCell(cols, p.x, p.z, plan.halls[hall]!.z0)), scratch);
  const exitHall = [plan.halls.indexOf(plan.exitHall.barat), plan.halls.indexOf(plan.exitHall.timur)] as const;
  // Tiap bukaan gerbang punya medan sendiri (bukaan lain dianggap tutup); tujuannya sel tepat sesudah gerbang.
  const through = (hall: number, gateX: number, row: number, beyond: number): Field => {
    const r = regions[hall]!, open = r.open.slice(), { z0 } = plan.halls[hall]!;
    for (const z of GATE_OPENINGS) if (z !== GATE_OPENINGS[row]) open[hallCell(cols, gateX, z0 + z, z0)] = 0;
    return field(hall, [{ x: gateX + 0.5 + beyond, z: z0 + GATE_OPENINGS[row]! + 0.5 }], { ...r, open });
  };
  const gates = (rows: readonly number[], inward: Dir) => [plan.gates.barat, plan.gates.timur].map((x, i) => rows.map((k) => through(exitHall[i]!, x, k, i ? -inward : inward)));
  return {
    grid, cols, halls: plan.halls, exitHall, gatesIn: gates(IN_ROWS, 1), gatesOut: gates(OUT_ROWS, -1),
    lanes: plan.platforms.map((p, platform) => stairsOf(plan, p).map((s) => ({ ...s, platform, field: field(s.hall, [-0.5, 0.5].map((d) => ({ x: s.down + d, z: s.foot - s.dir * (s.run - 0.5) }))) }))),
    spots: plan.halls.flatMap((h, hall) => spotCells(plan, grid, h, hall ? SPOTS_PER_EXTRA_HALL : MAX_SPOTS).map((s) => ({ ...s, hall, field: field(hall, [s]) }))),
  };
}

export interface Way { readonly meters: number; readonly lane: Lane | null } // lane null: tujuannya sudah di aula ini
const NOWHERE: Way = { meters: Infinity, lane: null };

/** Tujuan: 0/1 = pintu keluar barat/timur, 2 + k = peron k. Aula hanya tersambung lewat peron, jadi kadang harus melewati peron lain. */
export function wayTo(nav: Nav, gates: StationPlan['gates'], hall: number, x: number, dest: number, from = -1): Way {
  if (dest < 2 && nav.exitHall[dest] === hall) return { meters: Math.abs(x - (dest ? gates.timur : gates.barat)), lane: null };
  const direct = dest < 2 ? undefined : nav.lanes[dest - 2]!.find((l) => l.hall === hall);
  if (direct) return { meters: Math.abs(x - direct.mid) + direct.run, lane: direct };
  let best = NOWHERE;
  for (const pair of nav.lanes) {
    const lane = pair.find((l) => l.hall === hall), other = pair.find((l) => l.hall !== hall);
    if (!lane || !other || other.hall === from) continue;
    const meters = Math.abs(x - lane.mid) + lane.run * 2 + Math.abs(lane.foot - other.foot) + HALL_DEPTH + wayTo(nav, gates, other.hall, lane.mid, dest, hall).meters;
    if (meters < best.meters) best = { meters, lane };
  }
  return best;
}

/** Tangga terbaik untuk meninggalkan peron dari titik z menuju `dest`; null kalau tidak ada jalan. */
export function wayOut(nav: Nav, gates: StationPlan['gates'], platform: number, z: number, dest: number): Lane | null {
  let best: Lane | null = null, least = Infinity;
  for (const lane of nav.lanes[platform]!) {
    const meters = Math.abs(z - lane.foot) + lane.run + wayTo(nav, gates, lane.hall, lane.mid, dest).meters;
    if (meters < least) { least = meters; best = lane; }
  }
  return best;
}

/** Tempat berhenti di aula: satu orang per tempat. */
export class SpotUse {
  private readonly used: Uint8Array;
  constructor(private readonly spots: readonly Spot[]) { this.used = new Uint8Array(spots.length); }

  /** Ambil tempat kosong di aula itu, mulai dari titik acak (0..1); -1 kalau penuh. */
  take(hall: number, from: number): number {
    const n = this.spots.length, first = Math.floor(from * n);
    for (let k = 0; k < n; k++) {
      const s = (first + k) % n;
      if (this.used[s] || this.spots[s]!.hall !== hall) continue;
      this.used[s] = 1;
      return s;
    }
    return -1;
  }
  free(spot: number): void { this.used[spot] = 0; }
}
