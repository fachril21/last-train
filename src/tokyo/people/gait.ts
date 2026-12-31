/** Rumus langkah murni, tanpa three. Telapak yang menapak tetap di satu titik lantai, sudut kaki dicari dari situ. Rumus yang sama ada di crowd/material.ts. */
export interface LegPose { hip: number; knee: number; foot: number } // radian; hip + maju, knee + menekuk, foot + ujung kaki naik dari lantai
export interface Stride {
  readonly step: number; readonly duty: number; // panjang satu langkah; bagian putaran saat menapak, di bawah 0,5 ada fase melayang
  readonly front: number; readonly strike: number; // titik mendarat di depan pinggul; ujung kaki naik saat mendarat
  readonly lift: number; readonly kick: number; readonly claw: number; // saat mengayun: tinggi telapak, ayunan tumit ke belakang, tarikan mundur tepat sebelum mendarat
  readonly low: number; readonly bob: number; // pinggul turun dan naik-turunnya
}

export const THIGH = 0.4, SHIN = 0.39, ANKLE = 0.08, TAU = Math.PI * 2;
/** Tinggi sendi paha saat berdiri; lutut sedikit menekuk. */
export const HIP = ANKLE + 0.787;
const HEEL = 0.09, TOE = 0.16, REACH = 0.789, SOFT = 0.782, NEAR = 0.3; // ujung sol dari mata kaki; kaki terpanjang, mulai melambat, terpendek
const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x));
export const smooth = (x: number, from = 0, to = 1): number => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };

/** Panjang satu langkah (m). Datar di 1,15-1,6 m/s: GPU cuma tahu laju orang di stasiun sampai 1,15. */
export function stepLength(speed: number, _run = 0): number {
  return Math.max(Math.min(0.62, 0.22 + 0.348 * speed), 0.14 + 0.3 * speed);
}

/** Jalan biasa sampai 1,6 m/s, lalu makin mirip lari kecil. 6 m/s = lari penuh. */
export function strideOf(speed: number): Stride {
  const step = stepLength(speed), duty = Math.min(0.58, 0.42 / step), run = clamp((speed - 1.6) / 4.4), jog = smooth(speed, 1.4, 3.3);
  return {
    step, duty, front: step * duty * 2 * (0.385 - 0.065 * jog), strike: 0.3 * (1 - jog), lift: 0.025 + 0.08 * jog + 0.17 * run, kick: 0.15 + 0.35 * jog + 0.5 * run, claw: 1 + 0.6 * jog,
    low: 0.026 + 0.034 * jog, bob: 0.01 - 0.028 * jog - 0.012 * run,
  };
}

/** Ujung kaki naik (+) atau tumit naik (-) selama menapak. Tumit mengikuti jarak telapak di belakang pinggul, jadi berhenti di tengah langkah tetap wajar. */
export const stancePitch = (z: number, since: number, strike: number): number => strike * (1 - smooth(since)) - 0.85 * clamp((-z - 0.06) / 0.43, 0, 1.2) ** 2;

export const swingPitch = (u: number, off: number, g: Stride): number => off * (1 - smooth(u, 0, 0.6)) - g.kick * hump(Math.min(1, u * 1.35)) + g.strike * smooth(u, 0.45, 1);

/** Naik cepat, turun pelan. Puncak 1 di u = 0,39. */
export const hump = (u: number): number => 3.787 * u * (1 - u) * (1.5 - u);

/** Telapak mengayun dari `a` ke `b`, dilihat dari badan: masih tertinggal di awal dan sudah ikut mundur di akhir. */
export function swingZ(u: number, a: number, b: number, g: Stride): number {
  const back = Math.min(0.55, g.step * 2 * (1 - g.duty)), v = 1 - u;
  return a + (b - a) * u * u * (3 - 2 * u) - back * u * v * (v - g.claw * u);
}

/** Mata kaki kalau telapak dimiringkan di ujung sol yang menyentuh lantai: [geser maju, tinggi]. */
export function ankleAt(pitch: number): readonly [number, number] {
  const arm = pitch > 0 ? HEEL : -TOE, s = Math.sin(pitch), c = Math.cos(pitch);
  return [arm * (c - 1) - ANKLE * s, arm * s + ANKLE * c];
}

/** Dua ruas kaki ke mata kaki sejauh `ahead` di depan dan `down` di bawah sendi paha. Lutut tidak pernah lurus terkunci atau terbalik. */
export function solveLeg(ahead: number, down: number, out: LegPose): LegPose {
  const far = Math.max(0, Math.hypot(ahead, down) - SOFT) / (REACH - SOFT), d = far > 0 ? SOFT + (REACH - SOFT) * (1 - Math.exp(-far)) : Math.max(NEAR, Math.hypot(ahead, down)); // melambat sebelum lurus, tidak mentok
  out.knee = Math.acos(clamp((d * d - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN), -1));
  out.hip = Math.atan2(ahead, down) + Math.asin((SHIN * Math.sin(out.knee)) / d);
  return out;
}

/** Setinggi apa sendi paha boleh berada di atas mata kaki yang mendatar sejauh `across`. */
export const reachUp = (across: number): number => Math.sqrt(Math.max(0.09, 0.787 ** 2 - across * across));

/** Tinggi sendi paha dari lantai. Jalan: tertinggi saat satu kaki tegak. Lari: terendah di situ, tertinggi saat melayang. */
export const hipHeight = (phase: number, g: Stride, amount: number): number => HIP + amount * (g.bob * Math.cos(2 * (phase - Math.PI * g.duty)) - g.low);

/** Langkah ajek tanpa ingatan, kembaran rumus GPU orang di stasiun. phase 0 = kaki ini mendarat. */
export function legPose(phase: number, amount: number, _run: number, speed: number, out: LegPose): LegPose {
  const g = strideOf(speed), ph = phase - Math.floor(phase / TAU) * TAU, off = TAU * g.duty, long = 2 * g.step * g.duty, u = clamp((ph - off) / (TAU - off));
  const back = g.front - long, z = u > 0 ? swingZ(u, back, g.front, g) : g.front - (ph / off) * long;
  const pitch = (u > 0 ? swingPitch(u, stancePitch(back, 1, 0), g) : stancePitch(z, (ph / off) * 5, g.strike)) * amount, [dz, y] = ankleAt(pitch);
  solveLeg(z * amount + dz, hipHeight(phase, g, amount) - y - g.lift * hump(u) * amount, out);
  out.foot = pitch;
  return out;
}

/** Jarak tegak pinggul ke mata kaki. */
export const legDrop = (p: LegPose): number => THIGH * Math.cos(p.hip) + SHIN * Math.cos(p.hip - p.knee);
