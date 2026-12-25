import { type Grid, GATE_OPENINGS, buildGrid, isOpen } from '../../core/plan.ts';
import { HALL_DEPTH, type Dir, type Platform, type Point, type Prop, type StationPlan } from '../../types.ts';

/** Arah jalan per sel aula. next: sel terjauh yang terlihat lurus; step: sel tetangga berikutnya (cadangan kalau tersangkut). */
export interface Field { readonly next: Int32Array; readonly step: Int32Array }
export interface Spot { readonly field: Field; readonly x: number; readonly z: number; readonly face: number } // tempat berhenti di aula
export interface Lane { readonly platform: Platform; readonly south: Dir; readonly foot: number; readonly down: number; readonly up: number } // south 1: peron di z positif
export interface Nav {
  readonly grid: Grid;
  readonly cols: number;
  readonly gatesIn: readonly (readonly Field[])[]; // [barat, timur]
  readonly gatesOut: readonly (readonly Field[])[];
  readonly toPlatform: readonly Field[];
  readonly spots: readonly Spot[];
  readonly lanes: readonly Lane[];
}

const ROWS = HALL_DEPTH + 2; // aula + satu baris mulut tangga di utara dan selatan
const ORTHO = 5, DIAGONAL = 7, WALL_COST = 4, SIGHT = 22, BODY = 0.32, FAR = 1e9;
const IN_ROWS = [1, 3], OUT_ROWS = [0, 2, 4], MAX_SPOTS = 14;

export const cellX = (cols: number, c: number): number => (c % cols) + 0.5;
export const cellZ = (cols: number, c: number): number => Math.floor(c / cols) - 0.5;
export const hallCell = (cols: number, x: number, z: number): number => (Math.floor(z) + 1) * cols + Math.floor(x);

interface Region { cols: number; open: Uint8Array; cost: Uint8Array }

function region(plan: StationPlan, grid: Grid): Region {
  const cols = plan.hall.x1, open = new Uint8Array(cols * ROWS), cost = new Uint8Array(cols * ROWS);
  for (let c = 0; c < open.length; c++) open[c] = isOpen(grid, cellX(cols, c), cellZ(cols, c)) ? 1 : 0;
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
  const order = Array.from({ length: size }, (_, c) => c).filter((c) => dist[c]! < FAR && dist[c]! > 0).sort((a, b) => dist[a]! - dist[b]!);
  for (const c of order) next[c] = sees(r, c, next[step[c]!]!) ? next[step[c]!]! : step[c]!;
  return { next, step };
}

const FACES: Record<Prop['facing'], readonly [number, number, number]> = { selatan: [0, 1, Math.PI], utara: [0, -1, 0], timur: [1, 0, -Math.PI / 2], barat: [-1, 0, Math.PI / 2] };

/** Orang berhenti di depan toko/mesin (menghadap barangnya) dan bersandar di pilar (membelakangi pilar). */
function spotCells(plan: StationPlan, grid: Grid): { x: number; z: number; face: number }[] {
  const out: { x: number; z: number; face: number }[] = [];
  const add = (x: number, z: number, face: number) => { if (isOpen(grid, x, z)) out.push({ x, z, face }); };
  plan.props.filter((p) => p.y === 0).forEach((p, i) => {
    const { x0, x1, z0, z1 } = p.rect, [, fz, look] = FACES[p.facing];
    if (p.kind === 'pilar') { const e = i % 2 ? 1 : -1; add((x0 + x1) / 2 + e, z0 + 0.5, (e * Math.PI) / 2); }
    if (p.kind !== 'toko' && p.kind !== 'mesin-minuman' && p.kind !== 'mesin-tiket') return;
    add(Math.floor(x0 + 1 + (p.seed % Math.max(1, x1 - x0 - 1))) + 0.5, fz > 0 ? z1 + 0.5 : z0 - 0.5, look);
  });
  const stride = Math.max(1, out.length / MAX_SPOTS);
  return Array.from({ length: Math.min(MAX_SPOTS, out.length) }, (_, i) => out[Math.floor(i * stride)]!);
}

function lane(p: Platform): Lane {
  const south: Dir = p.wing === 'selatan' ? 1 : -1, mid = (p.stair.x0 + p.stair.x1) / 2;
  return { platform: p, south, foot: south > 0 ? p.stair.z1 : p.stair.z0, down: mid + south, up: mid - south }; // lajur kiri, seperti di Tokyo
}

export function buildNav(plan: StationPlan): Nav {
  const grid = buildGrid(plan), r = region(plan, grid), size = r.open.length;
  const scratch = { dist: new Int32Array(size), queue: new Int32Array(size), queued: new Uint8Array(size) };
  const field = (cells: readonly Point[], within = r) => buildField(within, cells.map((p) => hallCell(r.cols, p.x, p.z)), scratch);
  // Tiap bukaan gerbang punya medan sendiri (bukaan lain dianggap tutup); tujuannya sel tepat sesudah gerbang.
  const through = (gateX: number, row: number, beyond: number): Field => {
    const open = r.open.slice();
    for (const z of GATE_OPENINGS) if (z !== GATE_OPENINGS[row]) open[hallCell(r.cols, gateX, z)] = 0;
    return field([{ x: gateX + 0.5 + beyond, z: GATE_OPENINGS[row]! + 0.5 }], { ...r, open });
  };
  const gates = (rows: readonly number[], inward: Dir) => [through.bind(null, plan.gates.barat), through.bind(null, plan.gates.timur)].map((go, i) => rows.map((k) => go(k, i ? -inward : inward)));
  const lanes = plan.platforms.map(lane);
  return {
    grid, cols: r.cols, gatesIn: gates(IN_ROWS, 1), gatesOut: gates(OUT_ROWS, -1), lanes,
    toPlatform: lanes.map((l) => field([-0.5, 0.5].map((d) => ({ x: l.down + d, z: l.south > 0 ? HALL_DEPTH + 0.5 : -0.5 })))),
    spots: spotCells(plan, grid).map((s) => ({ ...s, field: field([s]) })),
  };
}
