/** Rumus langkah murni, tanpa three. Sudut radian; positif = maju untuk paha/lengan, menekuk untuk lutut/siku. */
export interface LegPose { hip: number; knee: number; foot: number }

export const THIGH = 0.4, SHIN = 0.39;

/** Panjang satu langkah (m). Lari punya fase melayang jadi lebih panjang. */
export function stepLength(speed: number, run: number): number {
  const walk = Math.min(1.12, 0.36 + 0.27 * speed), sprint = Math.min(1.9, 0.62 + 0.21 * speed);
  return walk + (sprint - walk) * run;
}

/** phase 0 = tumit kaki ini mendarat; setengah putaran pertama menapak, sisanya mengayun. Menulis ke `out`. */
export function legPose(phase: number, amount: number, run: number, speed: number, out: LegPose): LegPose {
  const reach = Math.asin(Math.min(0.72, stepLength(speed, run) * (0.5 - 0.14 * run) / (THIGH + SHIN)));
  const lift = Math.max(0, -Math.sin(phase + 0.38)), stance = Math.max(0, Math.sin(phase));
  const hip = reach * Math.cos(phase) + 0.1 * run + lift * (0.16 + 0.3 * run);
  const knee = 0.06 + stance * (0.12 + 0.3 * run) + lift * (0.95 + 0.75 * run);
  const push = Math.max(0, -Math.cos(phase)) * stance, strike = Math.max(0, Math.cos(phase)) * (1 - run);
  out.hip = hip * amount;
  out.knee = 0.03 + (knee - 0.03) * amount;
  out.foot = (0.2 * strike - (0.55 + 0.2 * run) * push - 0.25 * lift) * amount; // + ujung kaki naik, relatif ke lantai
  return out;
}

/** Jarak tegak pinggul ke mata kaki; dipakai supaya kaki tumpuan selalu menyentuh lantai. */
export const legDrop = (p: LegPose): number => THIGH * Math.cos(p.hip) + SHIN * Math.cos(p.hip - p.knee);
