import type * as THREE from 'three';
import { CAR_WIDTH, type Point } from '../types.ts';

/** Letak kamera dilihat dari badan pemain: arah pandang mendatar ke badan, jarak, tinggi, lalu selisih arah lensanya dari badan itu. */
export interface Pose { yaw: number; away: number; high: number; aside: number; above: number }
/** Gerbong yang dimasuki atau ditinggalkan: sumbu x dan lantainya. side: letak peron dari gerbong. */
export interface Car { readonly x: number; readonly y: number; readonly side: number }
export const CHEST = 1.2;

const TURN = Math.PI * 0.75, CLEAR = 1.15, HEAD = 1.9, ROOF_RISE = 2.5, CLOSEST = 0.6, DIP = 0.5; // CLEAR dan HEAD: ruang lega di dalam gerbong
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function poseOf(at: THREE.Vector3, look: THREE.Vector3, feet: THREE.Vector3, out: Pose): Pose {
  const dx = feet.x - at.x, dy = feet.y + CHEST - at.y, dz = feet.z - at.z;
  out.yaw = Math.atan2(dx, dz); out.away = Math.hypot(dx, dz); out.high = -dy;
  out.aside = wrap(Math.atan2(look.x, look.z) - out.yaw);
  out.above = Math.asin(Math.min(1, Math.max(-1, look.y))) - Math.atan2(dy, out.away);
  return out;
}

/** Putaran dari satu arah ke arah lain. Hampir berbalik penuh: lewat sisi peron, supaya yang terlihat bukan dinding gerbong. */
export function turnVia(from: number, to: number, side: number): number {
  const turn = wrap(to - from);
  return Math.abs(turn) < TURN || !side ? turn : Math.abs(turn) * side * (Math.cos(from) < 0 ? -1 : 1);
}

/** Arah yang dilihat setelah turun: tangga terbuka yang paling sedikit butuh putaran. */
export function yawToStairs(from: number, ways: readonly number[]): number {
  return ways.reduce((best, w) => (Math.abs(wrap(w - from)) < Math.abs(wrap(best - from)) - 1e-6 ? w : best));
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Letak kamera yang mengitari badan. Makin jauh putarannya, makin rapat di tengah jalan, supaya tidak menyapu benda di sekitarnya. */
export function orbit(from: Pose, to: Pose, turn: number, k: number, feet: THREE.Vector3, car: Car | null, at: THREE.Vector3): void {
  const yaw = from.yaw + turn * k, dx = Math.sin(yaw), dz = Math.cos(yaw);
  let away = mix(from.away, to.away, k) * (1 - DIP * Math.sin(Math.PI * k) * Math.min(1, Math.abs(turn) / Math.PI)), y = feet.y + CHEST + mix(from.high, to.high, k);
  if (car && dx * car.side > 1e-3) away = Math.min(away, Math.max(CLOSEST, ((feet.x - car.x) * car.side + CLEAR) / (dx * car.side))); // jangan sampai ke dinding seberang
  const x = feet.x - dx * away;
  if (car) y = Math.min(y, car.y + HEAD + ROOF_RISE * Math.max(0, Math.abs(x - car.x) - CAR_WIDTH / 2));
  at.set(x, y, feet.z - dz * away);
}
/** Titik yang dilihat. Selisih arah lensa dari badan dicampur, jadi badan tetap di layar kalau di awal dan akhir ia di layar. */
export function gaze(from: Pose, to: Pose, k: number, feet: THREE.Vector3, at: THREE.Vector3, out: THREE.Vector3): void {
  const dx = feet.x - at.x, dz = feet.z - at.z, face = Math.atan2(dx, dz) + mix(from.aside, to.aside, k), tilt = Math.atan2(feet.y + CHEST - at.y, Math.hypot(dx, dz)) + mix(from.above, to.above, k), flat = Math.cos(tilt);
  out.set(at.x + Math.sin(face) * flat, at.y + Math.sin(tilt), at.z + Math.cos(face) * flat);
}
export const insideCar = (at: Point, carX: number): boolean => Math.abs(at.x - carX) < CAR_WIDTH / 2;
