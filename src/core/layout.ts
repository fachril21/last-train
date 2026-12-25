import type { PlatformId } from './network.ts';

/**
 * Stasiun layang: aula di atas rel (z 0-5), dua tangga (z 6-10), dua peron (z 11-36).
 * Satu sel = 1 meter. Tiap sel punya tepat satu ketinggian, jadi jalan cukup dihitung di 2D.
 */
export interface Point { readonly x: number; readonly z: number }

export const WIDTH = 16;
export const LENGTH = 37;
export const HALL_HEIGHT = 3;
export const HALL_END = 6;
export const STAIRS_END = 11;
export const CARS = 4;
export const CAR_LENGTH = 6;
export const TRAIN_START = 12;
export const BODY_RADIUS = 0.3;

export const SPAWN: Point = { x: 8, z: 4.4 };
export const BOARD: Point = { x: 8, z: 0.5 };
export const STAFF: Point = { x: 4.5, z: 1.5 };
export const BENCHES: readonly Point[] = [15, 21, 27, 33].flatMap((z) => [{ x: 0.5, z: z + 0.5 }, { x: 15.5, z: z + 0.5 }]);
export const PILLARS: readonly Point[] = [18, 30].flatMap((z) => [{ x: 1.5, z: z + 0.5 }, { x: 14.5, z: z + 0.5 }]);

const blocked = new Set([STAFF, ...BENCHES, ...PILLARS, ...[6, 7, 8, 9].map((x) => ({ x, z: 0 }))].map((p) => key(Math.floor(p.x), Math.floor(p.z))));

function key(x: number, z: number): number { return z * WIDTH + x; }

export function walkable(x: number, z: number): boolean {
  if (x < 0 || x >= WIDTH || z < 0 || z >= LENGTH || blocked.has(key(x, z))) return false;
  if (z < HALL_END) return true;
  if (z < STAIRS_END) return (x >= 1 && x <= 3) || (x >= 12 && x <= 14);
  return x <= 4 || x >= 11;
}

export function heightAt(z: number): number {
  if (z <= HALL_END) return HALL_HEIGHT;
  if (z >= STAIRS_END) return 0;
  return HALL_HEIGHT * (1 - (z - HALL_END) / (STAIRS_END - HALL_END));
}

export function platformAt(p: Point): PlatformId | null {
  if (p.z < STAIRS_END) return null;
  return p.x < WIDTH / 2 ? 1 : 2;
}

export function doors(platform: PlatformId): Point[] {
  const x = platform === 1 ? 4.5 : 11.5;
  return Array.from({ length: CARS }, (_, i) => ({ x, z: TRAIN_START + i * CAR_LENGTH + CAR_LENGTH / 2 }));
}

export function distance(a: Point, b: Point): number { return Math.hypot(a.x - b.x, a.z - b.z); }

export function nearest(from: Point, points: readonly Point[]): Point {
  const [first, ...rest] = points;
  if (!first) throw new Error('Daftar titik kosong');
  return rest.reduce((best, p) => (distance(from, p) < distance(from, best) ? p : best), first);
}

function fits(x: number, z: number): boolean {
  const r = BODY_RADIUS;
  return [[-r, -r], [r, -r], [-r, r], [r, r]].every(([dx, dz]) => walkable(Math.floor(x + dx!), Math.floor(z + dz!)));
}

/** Geser dengan tabrakan per sumbu, supaya pemain meluncur di sepanjang dinding. */
export function slide(from: Point, dx: number, dz: number): Point {
  const x = fits(from.x + dx, from.z) ? from.x + dx : from.x;
  const z = fits(x, from.z + dz) ? from.z + dz : from.z;
  return { x, z };
}

const SNAP_RANGE = 2.5;

/** Sel jalan terdekat dari titik yang diklik, supaya klik yang sedikit meleset tetap direspons. */
export function snapToFloor(p: Point): Point | null {
  const cells: Point[] = [];
  for (let z = Math.floor(p.z) - 3; z <= p.z + 3; z++) for (let x = Math.floor(p.x) - 3; x <= p.x + 3; x++) if (walkable(x, z)) cells.push({ x: x + 0.5, z: z + 0.5 });
  if (!cells.length) return null;
  const best = nearest(p, cells);
  return distance(best, p) <= SNAP_RANGE ? best : null;
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** A* di grid 8 arah tanpa memotong sudut. Mengembalikan titik tengah sel, kosong kalau tidak ada jalan. */
export function findPath(from: Point, to: Point): Point[] {
  const start = { x: Math.floor(from.x), z: Math.floor(from.z) };
  const goal = { x: Math.floor(to.x), z: Math.floor(to.z) };
  if (!walkable(goal.x, goal.z)) return [];
  const cost = new Map([[key(start.x, start.z), 0]]);
  const parent = new Map<number, number>();
  const open = [{ ...start, f: 0 }];
  while (open.length) {
    open.sort((a, b) => b.f - a.f);
    const cur = open.pop()!;
    const curKey = key(cur.x, cur.z);
    if (cur.x === goal.x && cur.z === goal.z) return trace(parent, curKey);
    for (const [dx, dz] of STEPS) {
      const x = cur.x + dx, z = cur.z + dz;
      if (!walkable(x, z) || !walkable(cur.x, z) || !walkable(x, cur.z)) continue;
      const next = cost.get(curKey)! + Math.hypot(dx, dz);
      const k = key(x, z);
      if (next >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, next);
      parent.set(k, curKey);
      open.push({ x, z, f: next + Math.hypot(goal.x - x, goal.z - z) });
    }
  }
  return [];
}

function trace(parent: ReadonlyMap<number, number>, end: number): Point[] {
  const cells: Point[] = [];
  for (let k: number | undefined = end; k !== undefined; k = parent.get(k)) cells.unshift({ x: (k % WIDTH) + 0.5, z: Math.floor(k / WIDTH) + 0.5 });
  return cells.length > 1 ? cells.slice(1) : cells;
}
