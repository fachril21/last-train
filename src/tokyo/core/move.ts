import type { Point } from '../types.ts';
import { type Grid, isOpen } from './plan.ts';

export const BODY_RADIUS = 0.3;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export function nearestIndex(from: Point, points: readonly Point[]): number {
  if (!points.length) throw new Error('Daftar titik kosong');
  return points.reduce((best, p, i) => (distance(from, p) < distance(from, points[best]!) ? i : best), 0);
}

const fits = (g: Grid, x: number, z: number, r = BODY_RADIUS) => isOpen(g, x - r, z - r) && isOpen(g, x + r, z - r) && isOpen(g, x - r, z + r) && isOpen(g, x + r, z + r);

/** Geser dengan tabrakan per sumbu, supaya pemain meluncur di sepanjang dinding. */
export function slide(g: Grid, from: Point, dx: number, dz: number): Point {
  const x = fits(g, from.x + dx, from.z) ? from.x + dx : from.x;
  return { x, z: fits(g, x, from.z + dz) ? from.z + dz : from.z };
}

/** Sel jalan terdekat dari titik yang diklik. */
export function snapToFloor(g: Grid, p: Point, range = 3): Point | null {
  let best: Point | null = null;
  for (let z = Math.floor(p.z - range); z <= p.z + range; z++) for (let x = Math.floor(p.x - range); x <= p.x + range; x++) {
    const c = { x: x + 0.5, z: z + 0.5 };
    if (isOpen(g, c.x, c.z) && distance(c, p) <= range && (!best || distance(c, p) < distance(best, p))) best = c;
  }
  return best;
}

const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/** A* 8 arah tanpa memotong sudut. Mengembalikan titik tengah sel, tanpa sel awal. */
export function findPath(g: Grid, from: Point, to: Point): Point[] {
  const cell = (p: Point) => (Math.floor(p.z) - g.z0) * g.cols + Math.floor(p.x) - g.x0;
  const start = cell(from), goal = cell(to);
  if (!isOpen(g, to.x, to.z) || start === goal) return [];
  const gx = goal % g.cols, gz = Math.floor(goal / g.cols), cost = new Float32Array(g.open.length).fill(Infinity), parent = new Int32Array(g.open.length).fill(-1);
  const heap: [number, number][] = [[0, start]];
  cost[start] = 0;
  while (heap.length) {
    const [f, cur] = popMin(heap), x = cur % g.cols, z = Math.floor(cur / g.cols);
    if (cur === goal) return trace(g, parent, goal, start);
    if (f > cost[cur]! + Math.hypot(gx - x, gz - z) + 1e-3) continue;
    for (const [dx, dz, d] of STEPS) {
      const nx = x + dx, nz = z + dz, n = nz * g.cols + nx;
      if (nx < 0 || nz < 0 || nx >= g.cols || nz >= g.rows || !g.open[n] || !g.open[z * g.cols + nx] || !g.open[nz * g.cols + x]) continue;
      const c = cost[cur]! + d;
      if (c >= cost[n]!) continue;
      cost[n] = c; parent[n] = cur;
      pushMin(heap, [c + Math.hypot(gx - nx, gz - nz), n]);
    }
  }
  return [];
}

function trace(g: Grid, parent: Int32Array, goal: number, start: number): Point[] {
  const cells: Point[] = [];
  for (let k = goal; k !== start; k = parent[k]!) cells.push({ x: (k % g.cols) + g.x0 + 0.5, z: Math.floor(k / g.cols) + g.z0 + 0.5 });
  return cells.reverse();
}

function pushMin(a: [number, number][], item: [number, number]): void {
  let i = a.push(item) - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (a[p]![0] <= item[0]) break; a[i] = a[p]!; i = p; }
  a[i] = item;
}

function popMin(a: [number, number][]): [number, number] {
  const top = a[0]!, last = a.pop()!;
  if (!a.length) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= a.length) break;
    if (c + 1 < a.length && a[c + 1]![0] < a[c]![0]) c++;
    if (a[c]![0] >= last[0]) break;
    a[i] = a[c]!; i = c;
  }
  a[i] = last;
  return top;
}

export function follow(pos: Point, path: readonly Point[], reach: number): { pos: Point; path: readonly Point[] } {
  let at = pos, left = reach, i = 0;
  for (; i < path.length; i++) {
    const goal = path[i]!, d = distance(at, goal);
    if (d > left) return { pos: { x: at.x + ((goal.x - at.x) / d) * left, z: at.z + ((goal.z - at.z) / d) * left }, path: path.slice(i) };
    at = goal; left -= d;
  }
  return { pos: at, path: [] };
}
