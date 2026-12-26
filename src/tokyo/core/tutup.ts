import type { StationId, StationPlan } from '../types.ts';
import type { City } from './city.ts';
import { type Grid, buildGrid } from './plan.ts';
import { type End, walkIn } from './walk.ts';

/** Satu tangga yang ditutup perbaikan selama satu perjalanan. */
export interface Closure { readonly station: StationId; readonly serviceId: string; readonly end: End }

export function closePlan(plan: StationPlan, c: Closure): StationPlan {
  return { ...plan, platforms: plan.platforms.map((p) => (p.service.id === c.serviceId ? { ...p, closed: c.end } : p)) };
}

/** Semua peron dan pintu keluar masih bisa dicapai lewat jalan lain. */
export function stillOpen(plan: StationPlan): boolean {
  const goals = [...plan.platforms.map((platform) => ({ platform })), { exit: 'barat' as const }, { exit: 'timur' as const }];
  return [null, ...plan.platforms].every((from) => goals.every((goal) => Number.isFinite(walkIn(plan, from, goal, 0).meters)));
}

/** Kota yang dijalani pemain. HP tetap memakai kota tanpa penutupan. */
export function withClosure(city: City, c: Closure | null): City {
  if (!c) return city;
  const plan = closePlan(city.plan(c.station), c);
  let grid: Grid | null = null;
  return { ...city, plan: (id) => (id === c.station ? plan : city.plan(id)), grid: (id) => (id === c.station ? (grid ??= buildGrid(plan)) : city.grid(id)) };
}
