import * as THREE from 'three';
import { daylight } from '../types.ts';

export interface Sky { readonly day: number; readonly top: THREE.Color; readonly horizon: THREE.Color; readonly sun: THREE.Color; readonly sunIntensity: number; readonly ambient: number; readonly lamps: number }

const NIGHT = { top: 0x070b1e, horizon: 0x2b2350, sun: 0x8fa4ff }, DAY = { top: 0x4c93d9, horizon: 0xcfe6f5, sun: 0xfff1d6 }, DUSK = { top: 0x2c3a78, horizon: 0xf08a5a, sun: 0xffa566 };
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

/** Satu sumber warna langit dan kekuatan lampu untuk semua adegan. lamps: 0 siang .. 1 malam. */
export function skyAt(time: number): Sky {
  const day = daylight(time);
  const [from, to, t] = day < 0.5 ? [NIGHT, DUSK, day * 2] as const : [DUSK, DAY, day * 2 - 1] as const;
  return {
    day, top: mix(from.top, to.top, t), horizon: mix(from.horizon, to.horizon, t), sun: mix(from.sun, to.sun, t),
    sunIntensity: 0.35 + day * 2.2, ambient: 0.55 + day * 0.9, lamps: 1 - day,
  };
}
