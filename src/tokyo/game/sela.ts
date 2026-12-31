import type { Journey } from '../core/journey.ts';
import { RASA } from '../core/rasa.ts';
import { HALL_DEPTH, type StationPlan } from '../types.ts';

const MAX_MOVE = 0.5, MAX_SECONDS = 2; // satu langkah aturan: lari 0,1 meter, waktu paling cepat 1,3 detik game. Lebih dari ini berarti dipindah.

/** Keadaan untuk ditampilkan: di antara dua langkah aturan terakhir. Pindah tempat tidak dihaluskan. */
export function between(before: Journey | null, now: Journey, alpha: number): Journey {
  if (!before || before.station !== now.station || before.ride?.index !== now.ride?.index) return now;
  const dx = now.pos.x - before.pos.x, dz = now.pos.z - before.pos.z, passed = now.time - before.time;
  if (Math.hypot(dx, dz) > MAX_MOVE || passed < 0 || passed > MAX_SECONDS) return now;
  return { ...now, time: before.time + passed * alpha, pos: { x: before.pos.x + dx * alpha, z: before.pos.z + dz * alpha } };
}

/** Putaran badan menuju `to`, lewat arah terpendek. */
export function turnTo(from: number, to: number, dt: number): number {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + diff * (1 - Math.exp(-RASA.putarBadan * dt));
}

/** Mengejar titik yang selama `dt` bergerak dari `was` ke `now`. Jaraknya tidak bergantung pada fps, beda dengan lerp biasa. */
export function chase(from: number, was: number, now: number, rate: number, dt: number): number {
  if (dt <= 0) return from;
  const k = Math.exp(-rate * dt), lag = (now - was) / (rate * dt);
  return now - lag + (from - was + lag) * k;
}

/** Tinggi lantai dengan ujung tangga yang dibulatkan sepanjang `half` meter ke tiap sisi. Selisih terbesarnya seperdelapan `half`. */
export function softFloor(plan: StationPlan, z: number, half: number): number {
  const p = plan.platforms.find((q) => (q.wing === 'selatan' ? z > HALL_DEPTH / 2 : z < HALL_DEPTH / 2));
  if (!p) return 0;
  const { stair, far } = p, run = stair.z1 - stair.z0, south = p.wing === 'selatan', past = south ? z - HALL_DEPTH : -z;
  const u = Math.min(past, far ? (south ? far.z1 - z : z - far.z0) : Infinity), bend = (v: number) => (v <= -half ? 0 : v >= half ? v : (v + half) ** 2 / (4 * half));
  return (p.y * (bend(u) - bend(u - run))) / run;
}
