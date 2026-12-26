import { type ExitSide, HALL_DEPTH, PLATFORM_LENGTH, type Platform, type Point, type Rect, type StationPlan } from '../types.ts';

export type End = 'dekat' | 'jauh'; // tangga ke aula utama, atau ke aula ujung
export type Goal = { readonly platform: Platform } | { readonly exit: ExitSide };
export interface Walk { readonly meters: number; readonly end: End | null } // end: tangga yang dipakai meninggalkan peron asal

const middle = (p: Platform) => (p.area.x0 + p.area.x1) / 2, runOf = (p: Platform) => p.stair.z1 - p.stair.z0, INTO_HALL = 7;
/** Aula di kedua ujung sebuah peron yang tangganya terbuka. */
function hallsOf(plan: StationPlan, p: Platform): readonly { readonly hall: Rect; readonly end: End }[] {
  const far = p.far && plan.halls.find((h) => h !== plan.hall && (p.wing === 'selatan' ? h.z0 === p.far!.z1 : h.z1 === p.far!.z0));
  return [{ hall: plan.hall, end: 'dekat' as const }, ...(far ? [{ hall: far, end: 'jauh' as const }] : [])].filter((e) => e.end !== p.closed);
}

/** Meter dari titik x di aula `from` ke titik x di aula `to`. Aula hanya tersambung lewat peron. */
function between(plan: StationPlan, from: Rect, x: number, to: Rect, tx: number): number {
  if (from === to) return Math.abs(x - tx);
  if (from !== plan.hall && to !== plan.hall) return Math.min(...plan.platforms.filter((p) => links(plan, p, from)).map((p) => Math.abs(x - middle(p)) + across(p) + between(plan, plan.hall, middle(p), to, tx)));
  const side = from === plan.hall ? to : from;
  return Math.min(...plan.platforms.filter((p) => links(plan, p, side)).map((p) => Math.abs(x - middle(p)) + across(p) + Math.abs(middle(p) - tx)));
}
/** Peron ini menyambung aula utama dengan aula ujung `far`. */
const links = (plan: StationPlan, p: Platform, far: Rect) => { const open = hallsOf(plan, p); return open.length === 2 && open[1]!.hall === far; };
const across = (p: Platform) => runOf(p) * 2 + PLATFORM_LENGTH + INTO_HALL * 2;

/** Jalan terpendek di dalam stasiun. `along`: meter di peron antara pintu kereta dan tangga. from null = di aula, di titik `pos` atau baris gerbang barat. */
export function walkIn(plan: StationPlan, from: Platform | null, goal: Goal, along: number, pos?: Point): Walk {
  const inHall = pos && plan.halls.find((h) => pos.z >= h.z0 && pos.z <= h.z1);
  const starts = from ? hallsOf(plan, from).map((e) => ({ hall: e.hall, x: middle(from), cost: along + runOf(from), end: e.end as End | null })) : [{ hall: inHall ?? plan.exitHall.barat, x: inHall ? pos!.x : plan.gates.barat, cost: 0, end: null }];
  const ends = 'exit' in goal ? [{ hall: plan.exitHall[goal.exit], x: plan.gates[goal.exit], cost: 0, wing: null }] : hallsOf(plan, goal.platform).map((e) => ({ hall: e.hall, x: middle(goal.platform), cost: Math.min(along, 16) + runOf(goal.platform), wing: goal.platform.wing }));
  const options = starts.flatMap((s) => ends.map((e) => ({ end: s.end, meters: s.cost + between(plan, s.hall, s.x, e.hall, e.x) + e.cost + (from && e.wing === from.wing ? 4 : HALL_DEPTH) })));
  return options.reduce((a, b) => (b.meters < a.meters ? b : a));
}
