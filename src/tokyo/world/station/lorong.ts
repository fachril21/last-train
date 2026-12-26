import { type ExitSide, PLATFORM_LENGTH, type Platform, type Rect, type StationPlan } from '../../types.ts';

/** Mulut tangga di dinding sebuah aula. isSouth: dinding selatan aula itu. */
export interface Mouth { readonly p: Platform; readonly hall: Rect; readonly rect: Rect; readonly isSouth: boolean; readonly isFar: boolean; readonly isClosed: boolean; readonly x: number; readonly z: number }
export interface Net { readonly plan: StationPlan; readonly mouths: ReadonlyMap<Rect, readonly Mouth[]> }
export type Goal = { readonly platform: Platform } | { readonly exit: ExitSide };
/** Yang dituju di aula ini: gerbang (mouth null) atau tangga, entah tangga peronnya sendiri atau peron yang harus dilewati. */
export interface Step { readonly cost: number; readonly x: number; readonly z: number; readonly mouth: Mouth | null }

export const runOf = (p: Platform): number => p.stair.z1 - p.stair.z0;

/** Kedua ujung peron yang punya tangga. Aula ujung menempel di ujung tangga yang jauh. */
export function endsOf(plan: StationPlan, p: Platform): Mouth[] {
  const make = (rect: Rect, isFar: boolean): Mouth => {
    const isSouth = (p.wing === 'selatan') !== isFar, z = isSouth ? rect.z0 : rect.z1, hall = isFar ? plan.halls.find((h) => h !== plan.hall && (isSouth ? h.z1 : h.z0) === z) : plan.hall;
    return { p, hall: hall ?? plan.hall, rect, isSouth, isFar, isClosed: p.closed === (isFar ? 'jauh' : 'dekat'), x: (rect.x0 + rect.x1) / 2, z };
  };
  return [make(p.stair, false), ...(p.far ? [make(p.far, true)] : [])];
}
export function netOf(plan: StationPlan): Net {
  const all = plan.platforms.flatMap((p) => endsOf(plan, p));
  return { plan, mouths: new Map(plan.halls.map((h) => [h, all.filter((m) => m.hall === h)])) };
}

/** Langkah berikutnya dari titik x di sebuah aula, dengan ukuran yang sama seperti walkIn. Aula hanya tersambung lewat peron yang kedua tangganya terbuka. */
export function stepTo(net: Net, hall: Rect, x: number, goal: Goal, from: Rect | null = null): Step | null {
  const { plan } = net, open = net.mouths.get(hall)!.filter((m) => !m.isClosed);
  if ('exit' in goal) {
    if (plan.exitHall[goal.exit] === hall) { const gx = plan.gates[goal.exit] + 0.5; return { cost: Math.abs(x - gx), x: gx, z: hall.z0 + 7.5, mouth: null }; }
  } else {
    const own = open.find((m) => m.p === goal.platform);
    if (own) return { cost: Math.abs(x - own.x) + runOf(own.p), x: own.x, z: own.z, mouth: own };
  }
  let best: Step | null = null;
  for (const m of open) {
    const other = endsOf(plan, m.p).find((e) => e.isFar !== m.isFar);
    if (!other || other.isClosed || other.hall === from) continue;
    const rest = stepTo(net, other.hall, m.x, goal, hall);
    if (!rest) continue;
    const cost = Math.abs(x - m.x) + runOf(m.p) * 2 + PLATFORM_LENGTH + 14 + rest.cost;
    if (!best || cost < best.cost) best = { cost, x: m.x, z: m.z, mouth: m };
  }
  return best;
}

/** Tangga terbaik dari titik `s` meter di peron, dihitung dari kaki tangga aula utama. */
export function endTo(net: Net, p: Platform, s: number, goal: Goal): Mouth | null {
  const options = endsOf(net.plan, p).filter((m) => !m.isClosed).flatMap((m) => { const step = stepTo(net, m.hall, m.x, goal); return step ? [{ m, cost: (m.isFar ? PLATFORM_LENGTH - s : s) + runOf(p) + step.cost }] : []; });
  return options.length ? options.reduce((a, b) => (b.cost < a.cost ? b : a)).m : null;
}
