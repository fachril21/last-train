import * as THREE from 'three';
import { mulberry32 } from '../../../core/rng.ts';
import { skyAt } from '../../sky.ts';
import type { RideState } from './index.ts';

const BINS = 32, BIN = 40, WINDOW = BINS * BIN, SEGMENT = 1600, MEET = 700, NOWHERE = 1e5, OPPOSITE_X = 4.2;
const SKY_STEP = 20; // detik game sebelum langit dihitung ulang
const mod = (a: number, b: number) => a - Math.floor(a / b) * b;
/** Acak 0..1 dari bilangan bulat tanpa alokasi. */
function chance(n: number, salt: number): number {
  let t = Math.imul((n | 0) ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
interface Layer { readonly length: number; readonly parallax: number; readonly mod: { value: number }; readonly cell: { value: number } }

export interface Motion { readonly common: Record<string, THREE.IUniform>; layer(length: number, parallax: number): Record<string, THREE.IUniform>; update(o: RideState): void }

/** Mengubah jarak tempuh menjadi beberapa uniform. Tidak ada alokasi per frame. */
export function createMotion(): Motion {
  const num = (value: number) => ({ value });
  const u = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    uDay: num(1), uLamps: num(0), uSunI: num(1), uLit: num(0), uDensity: num(0.5), uS1280: num(0), uS960: num(0),
    uDens: { value: new Float32Array(BINS) }, uGap: { value: new THREE.Vector4(NOWHERE, NOWHERE, 0, 0) }, uOpp: { value: new THREE.Vector2(NOWHERE, OPPOSITE_X) },
  };
  const layers: Layer[] = [];
  let seed = Number.NaN, origin = 0, lastBin = 0, skyTime = Number.NaN;

  const paintSky = (time: number) => {
    if (Math.abs(time - skyTime) < SKY_STEP) return;
    skyTime = time;
    const sky = skyAt(time), hour = mod(time / 3600, 24), a = ((hour - 6) / 12) * Math.PI;
    u.uTop.value.copy(sky.top); u.uHorizon.value.copy(sky.horizon); u.uSun.value.copy(sky.sun);
    if (sky.day > 0.02) u.uSunDir.value.set(Math.cos(a) + 0.45, 0.25 + 0.6 * Math.max(0, Math.sin(a)), 0.5).normalize(); else u.uSunDir.value.set(-0.8, 0.5, 0.35).normalize();
    u.uDay.value = sky.day; u.uLamps.value = sky.lamps; u.uSunI.value = sky.sunIntensity;
    u.uLit.value = sky.lamps * (hour < 5 && hour > 0.5 ? 0.24 : 0.46);
  };
  /** Kepadatan dikunci saat petak masih di balik kabut, jadi gedung tidak berubah di depan mata. */
  const latch = (shift: number, density: number, all: boolean) => {
    const bin = Math.floor((shift - WINDOW / 2) / BIN), data = u.uDens.value;
    const from = all || Math.abs(bin - lastBin) >= BINS ? bin : bin > lastBin ? lastBin + BINS : bin;
    const to = all || Math.abs(bin - lastBin) >= BINS ? bin + BINS : bin > lastBin ? bin + BINS : lastBin;
    for (let i = from; i < to; i++) data[mod(i, BINS)] = Math.min(1, Math.max(0, density + (chance(i, 5) - 0.5) * 0.22));
    lastBin = bin;
  };
  const place = (shift: number, dir: 1 | -1) => {
    const seg = Math.floor(shift / SEGMENT);
    const river = seg * SEGMENT + 200 + chance(seg, 1) * 400, road = seg * SEGMENT + 1000 + chance(seg, 2) * 400;
    // jarak antar sungai >= 1200, jadi yang terdekat selalu cukup; pindah ke ruas sebelah saat masih di luar kabut
    const next = shift - river > SEGMENT / 2 ? 1 : 0, prev = road - shift > SEGMENT / 2 ? 1 : 0;
    const river2 = next ? (seg + 1) * SEGMENT + 200 + chance(seg + 1, 1) * 400 : river, road2 = prev ? (seg - 1) * SEGMENT + 1000 + chance(seg - 1, 2) * 400 : road;
    u.uGap.value.x = chance(seg + next, 3) < 0.65 ? river2 - shift : NOWHERE;
    u.uGap.value.y = chance(seg - prev, 4) < 0.8 ? road2 - shift : NOWHERE;
    const m = Math.floor(shift / MEET), meet = m * MEET + MEET / 2 + (chance(m, 6) - 0.5) * 160;
    u.uOpp.value.set(chance(m, 7) < 0.75 ? 2 * (meet - shift) : NOWHERE, -OPPOSITE_X * dir);
  };
  return {
    common: u as Record<string, THREE.IUniform>,
    layer(length, parallax) {
      const layer: Layer = { length, parallax, mod: num(0), cell: num(0) };
      layers.push(layer);
      return { uL: num(length), uMod: layer.mod, uCell: layer.cell };
    },
    update(o) {
      const fresh = o.seed !== seed;
      if (fresh) { seed = o.seed; origin = Math.floor(mulberry32(o.seed)() * 40) * SEGMENT / 2; }
      const shift = origin + o.travelled * o.dir;
      paintSky(o.time); latch(shift, o.density, fresh); place(shift, o.dir);
      u.uDensity.value = o.density; u.uS1280.value = mod(shift, WINDOW); u.uS960.value = mod(shift, 960);
      for (const layer of layers) {
        const s = shift * layer.parallax;
        layer.cell.value = Math.floor(s / layer.length); layer.mod.value = s - layer.cell.value * layer.length;
      }
    },
  };
}
