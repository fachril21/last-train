import type { Point } from '../types.ts';
import { type Grid, isOpen } from './plan.ts';
import { RASA } from './rasa.ts';

export const BODY_RADIUS = 0.3;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export function nearestIndex(from: Point, points: readonly Point[]): number {
  if (!points.length) throw new Error('Daftar titik kosong');
  return points.reduce((best, p, i) => (distance(from, p) < distance(from, points[best]!) ? i : best), 0);
}

const SUBSTEP = 0.1, TOUCH = 1e-6; // SUBSTEP di bawah BODY_RADIUS: titik tengah badan tidak pernah sempat masuk sel tertutup
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Titik sudut sel yang paling dekat, kalau sel di seberangnya tertutup. */
function cornerNear(g: Grid, p: Point): Point | null {
  const x = Math.round(p.x), z = Math.round(p.z);
  return isOpen(g, p.x < x ? x : x - 1, p.z < z ? z : z - 1) ? null : { x, z };
}

/** Dorong badan keluar dari sel tertutup. Sisi dulu baru sudut, supaya sambungan antar-sel di dinding rata tidak terasa. */
function pushOut(g: Grid, p: Point): Point {
  const cx = Math.floor(p.x), cz = Math.floor(p.z), r = BODY_RADIUS, wall = (x: number, z: number) => !isOpen(g, x, z);
  const x = clamp(p.x, wall(cx - 1, cz) ? cx + r : -Infinity, wall(cx + 1, cz) ? cx + 1 - r : Infinity);
  const z = clamp(p.z, wall(cx, cz - 1) ? cz + r : -Infinity, wall(cx, cz + 1) ? cz + 1 - r : Infinity);
  const corner = cornerNear(g, { x, z }), d = corner ? distance({ x, z }, corner) : r;
  return !corner || d >= r || d === 0 ? { x, z } : { x: corner.x + ((x - corner.x) / d) * r, z: corner.z + ((z - corner.z) / d) * r };
}

/** Geser badan bundar dengan tabrakan: berhenti tepat di dinding, meluncur di sepanjangnya, membulat di sudut. */
export function slide(g: Grid, from: Point, dx: number, dz: number): Point {
  const n = Math.ceil(Math.hypot(dx, dz) / SUBSTEP);
  let p = from;
  for (let i = 0; i < n; i++) p = pushOut(g, { x: p.x + dx / n, z: p.z + dz / n });
  return p;
}

/** Buang bagian kecepatan yang mengarah ke dinding yang sedang disentuh. */
export function alongWalls(g: Grid, p: Point, v: Point): Point {
  const cx = Math.floor(p.x), cz = Math.floor(p.z), sx = Math.sign(v.x), sz = Math.sign(v.z), near = BODY_RADIUS + TOUCH;
  const hitX = sx !== 0 && (sx > 0 ? cx + 1 - p.x : p.x - cx) <= near && !isOpen(g, cx + sx, cz), hitZ = sz !== 0 && (sz > 0 ? cz + 1 - p.z : p.z - cz) <= near && !isOpen(g, cx, cz + sz);
  const x = hitX ? 0 : v.x, z = hitZ ? 0 : v.z, corner = cornerNear(g, p), d = corner ? distance(p, corner) : Infinity;
  if (!corner || d > near || d === 0) return { x, z };
  const nx = (p.x - corner.x) / d, nz = (p.z - corner.z) / d, into = Math.min(0, x * nx + z * nz);
  return { x: x - nx * into, z: z - nz * into };
}

interface Ramp { readonly v: number; readonly d: number }
/** Kecepatan satu arah menuju `top` dengan percepatan tetap, berhenti tepat setelah `left` meter. Dihitung utuh, jadi hasilnya sama untuk langkah waktu berapa pun. */
function ramp(v: number, top: number, gain: number, brake: number, dt: number, left = Infinity): Ramp {
  if (v < 0) {
    const t = Math.min(dt, -v / brake), rest = ramp(0, top, gain, brake, dt - t, left);
    return t === dt ? { v: v + brake * t, d: v * t + (brake * t * t) / 2 } : { v: rest.v, d: rest.d + (v * t) / 2 };
  }
  if ((v * v) / (2 * brake) >= left) {
    const cut = (v * v) / (2 * left), t = Math.min(dt, v / cut);
    return { v: v - cut * t, d: v * t - (cut * t * t) / 2 };
  }
  const peak = Math.min(top, Math.sqrt((left + (v * v) / (2 * gain)) / (1 / (2 * gain) + 1 / (2 * brake))));
  const rate = peak > v ? gain : -brake, t1 = (peak - v) / rate;
  if (dt <= t1) return { v: v + rate * dt, d: v * dt + (rate * dt * dt) / 2 };
  const d1 = ((v + peak) / 2) * t1, t2 = left === Infinity ? Infinity : (left - d1 - (peak * peak) / (2 * brake)) / peak, rest = dt - t1;
  if (rest <= t2) return { v: peak, d: d1 + peak * rest };
  const t3 = Math.min(rest - t2, peak / brake);
  return { v: peak - brake * t3, d: d1 + peak * t2 + peak * t3 - (brake * t3 * t3) / 2 };
}

export interface Body { readonly pos: Point; readonly vel: Point }
const STILL: Point = { x: 0, z: 0 }, rates = (gait: number) => [gait / Math.max(RASA.melaju, 1e-3), gait / Math.max(RASA.mengerem, 1e-3)] as const;

/** Satu langkah jalan manual. `wish`: kecepatan yang diminta; `gait`: kecepatan penuh jalan atau lari, penentu percepatannya. */
export function walkFree(g: Grid, { pos, vel }: Body, wish: Point, gait: number, dt: number): Body {
  const asked = throughGap(g, pos, wish), onX = Math.abs(wish.x) > Math.abs(wish.z);
  // Sudut celah ikut mendorong badan ke samping; bersama bantuannya tetap tidak melebihi laju geseran.
  const eased = (v: Point): Point => { const k = asked === wish ? 1 : Math.min(1, RASA.geserCelah / Math.max(Math.abs(onX ? v.z : v.x), TOUCH)); return { x: v.x * k, z: v.z * k }; };
  const goal = eased(alongWalls(g, pos, asked)), top = Math.hypot(goal.x, goal.z), speed = Math.hypot(vel.x, vel.z);
  if (!top && !speed) return { pos, vel: STILL };
  // Bagian yang searah tujuan melaju, sisanya direm: berbelok langsung terasa, tidak licin.
  const [gain, brake] = rates(gait), dir = top ? { x: goal.x / top, z: goal.z / top } : { x: vel.x / speed, z: vel.z / speed };
  const along = vel.x * dir.x + vel.z * dir.z, cross = vel.z * dir.x - vel.x * dir.z, a = ramp(along, top, gain, brake, dt), b = ramp(Math.abs(cross), 0, gain, brake, dt), s = Math.sign(cross);
  const at = slide(g, pos, dir.x * a.d - dir.z * b.d * s, dir.z * a.d + dir.x * b.d * s);
  return { pos: at, vel: eased(alongWalls(g, at, { x: dir.x * a.v - dir.z * b.v * s, z: dir.z * a.v + dir.x * b.v * s })) };
}

const LOOK = 0.6, STRAIGHT = Math.tan((25 * Math.PI) / 180), LEAN = 0.15, WIDEST = 4, DEEP = 3, INSIDE = 0.1, SETTLE = 12, SIDE = 0.7; // SIDE: bagian kecepatan yang boleh dipakai menyamping
/** Menahan arah hampir lurus tapi terhalang tepi celah (gerbang, mulut tangga): belokkan sedikit ke celahnya. */
function throughGap(g: Grid, p: Point, wish: Point): Point {
  const onX = Math.abs(wish.x) > Math.abs(wish.z), ahead = onX ? wish.x : wish.z, side = onX ? wish.z : wish.x;
  if (!ahead || Math.abs(side) > Math.abs(ahead) * STRAIGHT) return wish;
  const dir = Math.sign(ahead), a = onX ? p.x : p.z, at = onX ? p.z : p.x, row = Math.floor(a), edge = BODY_RADIUS - TOUCH;
  const open = (k: number, c: number) => (onX ? isOpen(g, row + dir * k, c) : isOpen(g, c, row + dir * k));
  if ((dir > 0 ? row + 1 - a : a - row) - BODY_RADIUS > LOOK || (open(1, at - edge) && open(1, at + edge))) return wish;
  const shift = gapShift(open, at, Math.abs(side) > Math.abs(ahead) * LEAN ? Math.sign(side) : 0), speed = Math.hypot(wish.x, wish.z);
  if (!shift || RASA.geserCelah <= 0) return wish;
  const slip = Math.sign(shift) * Math.min(RASA.geserCelah, speed * SIDE, Math.abs(shift) * SETTLE), on = dir * Math.sqrt(speed * speed - slip * slip);
  return onX ? { x: on, z: slip } : { x: slip, z: on };
}

/** Geseran terpendek ke celah yang bisa dilewati; 0 = tidak ada. lean: pemain sendiri condong ke sisi ini, jangan ditarik ke sisi lain. */
function gapShift(open: (row: number, cell: number) => boolean, at: number, lean: number): number {
  let best = 0;
  for (let c = Math.floor(at - RASA.bantuCelah); c <= at + RASA.bantuCelah; c++) {
    if (!open(1, c)) continue;
    let lo = c, hi = c + 1;
    while (hi - lo <= WIDEST && open(1, lo - 1)) lo--;
    while (hi - lo <= WIDEST && open(1, hi)) hi++;
    if (hi - lo > WIDEST) continue;
    const goal = clamp(at, lo + BODY_RADIUS + INSIDE, hi - BODY_RADIUS - INSIDE), shift = goal - at, cell = Math.floor(goal);
    if ((lean && Math.sign(shift) !== lean) || (best && Math.abs(shift) >= Math.abs(best))) continue;
    let free = true;
    for (let k = 1; k <= DEEP; k++) free &&= open(k, cell); // ceruk di antara toko bukan jalan
    for (let k = Math.min(cell, Math.floor(at)); k <= Math.max(cell, at); k++) free &&= open(0, k);
    if (free) best = shift;
  }
  return best;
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

/** Satu langkah mengikuti titik yang diklik: melaju, tidak melambat di titik antara, lalu mengerem tepat di titik terakhir. */
export function walkPath(g: Grid, { pos, vel }: Body, path: readonly Point[], gait: number, dt: number): Body & { readonly path: readonly Point[] } {
  const left = path.reduce((sum, p, i) => sum + distance(i ? path[i - 1]! : pos, p), 0), from = towards(pos, path), [gain, brake] = rates(gait);
  if (left < TOUCH) return { pos: path.at(-1)!, vel: STILL, path: [] };
  const { v, d } = ramp(Math.max(0, vel.x * from.x + vel.z * from.z), gait, gain, brake, dt, left);
  if (left - d < TOUCH) return { pos: path.at(-1)!, vel: STILL, path: [] };
  const next = follow(pos, path, d), at = slide(g, pos, next.pos.x - pos.x, next.pos.z - pos.z), dir = towards(at, next.path);
  return { pos: at, vel: { x: dir.x * v, z: dir.z * v }, path: next.path };
}

/** Arah ke titik pertama yang belum terinjak. */
function towards(at: Point, path: readonly Point[]): Point {
  const goal = path.find((p) => distance(at, p) > TOUCH), d = goal ? distance(at, goal) : 1;
  return goal ? { x: (goal.x - at.x) / d, z: (goal.z - at.z) / d } : STILL;
}

function follow(pos: Point, path: readonly Point[], reach: number): { pos: Point; path: readonly Point[] } {
  let at = pos, left = reach, i = 0;
  for (; i < path.length; i++) {
    const goal = path[i]!, d = distance(at, goal);
    if (d > left) return { pos: { x: at.x + ((goal.x - at.x) / d) * left, z: at.z + ((goal.z - at.z) / d) * left }, path: path.slice(i) };
    at = goal; left -= d;
  }
  return { pos: at, path: [] };
}
