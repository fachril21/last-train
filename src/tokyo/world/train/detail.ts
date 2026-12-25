import { CARS, CAR_LENGTH, DOOR_OFFSETS } from '../../types.ts';
import { Mesher, type Paint, type V3 } from './builder.ts';
import { AD_COLS, AD_ROWS } from './adverts.ts';
import { benches, CEIL, IN, seatCount, seatZ } from './interior.ts';

const g = (color: number, gain = 1): Paint => ({ color, glow: 1, gain });
const STEEL = g(0xd4dade, 1.15), WHITE = g(0xf4f1e8, 1.2), STRAP = g(0x8a857a);
export const RAIL_X = 0.68, RAIL_Y = 2.0;

/** Tiang, rel, gantungan, rak bagasi. Hanya digambar saat pemain di dalam atau pintu terbuka. */
export function buildDetail(): Mesher {
  const m = new Mesher();
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    for (const b of benches(car)) for (const s of [-1, 1]) {
      rack(m, s, b.z0, b.z1);
      for (const z of [b.z0 - 0.015, b.z1 + 0.015]) {
        m.tube([s * 0.86, 0, z], [s * 0.86, CEIL, z], 0.017, 5, STEEL);
        m.tube([s * 0.86, RAIL_Y, z], [s * RAIL_X, RAIL_Y, z], 0.014, 4, STEEL);
      }
      m.tube([s * RAIL_X, RAIL_Y, b.z0], [s * RAIL_X, RAIL_Y, b.z1], 0.015, 5, STEEL);
      for (let i = 0; i < seatCount(b); i++) strap(m, s * RAIL_X, seatZ(b, i));
    }
    for (const o of DOOR_OFFSETS) for (const s of [-1, 1]) { // rel dan gantungan depan pintu
      m.tube([s * RAIL_X, RAIL_Y + 0.12, o - 0.85], [s * RAIL_X, RAIL_Y + 0.12, o + 0.85], 0.015, 4, STEEL);
      strap(m, s * RAIL_X, o - 0.55, 0.12); strap(m, s * RAIL_X, o + 0.55, 0.12);
    }
  }
  return m.at(0);
}

function strap(m: Mesher, x: number, z: number, lift = 0): void {
  const y = RAIL_Y + lift, r = 0.062, c = y - 0.27 - lift * 0.5, SIDES = 8;
  m.box(x - 0.014, x + 0.014, c + r, y, z - 0.005, z + 0.005, STRAP, 'xXzZ');
  const at = (i: number): V3 => { const t = (i / SIDES) * Math.PI * 2 + Math.PI / 2; return [x, c + Math.sin(t) * r, z + Math.cos(t) * r]; };
  for (let i = 0; i < SIDES; i++) m.tube(at(i), at(i + 1), 0.009, 3, WHITE);
}

function rack(m: Mesher, s: number, z0: number, z1: number): void {
  for (const x of [1.0, 1.1, 1.2]) m.tube([s * x, 1.99, z0], [s * x, 1.99, z1], 0.01, 3, STEEL);
  const n = Math.max(2, Math.round((z1 - z0) / 1));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    m.box(Math.min(s * 0.98, s * IN), Math.max(s * 0.98, s * IN), 1.96, 1.985, z - 0.012, z + 0.012, STEEL);
  }
}

function adUv(slot: number): number[] {
  const n = slot % (AD_COLS * AD_ROWS), u = (n % AD_COLS) / AD_COLS, v = 1 - (Math.floor(n / AD_COLS) + 1) / AD_ROWS, e = 0.004;
  return [u + e, v + e, u + 1 / AD_COLS - e, v + e, u + 1 / AD_COLS - e, v + 1 / AD_ROWS - e, u + e, v + 1 / AD_ROWS - e];
}

/** Iklan gantung melintang lorong, poster di atas rak, poster samping pintu. */
export function buildAds(): Mesher {
  const m = new Mesher();
  let slot = 0;
  const lit = g(0xffffff, 1.15);
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    for (const z of [4.6, 6.4, 9.6, 11.4]) for (const x of [-0.34, 0.34]) {
      const uv = adUv(slot++), back = adUv(slot++), y0 = 2.07, y1 = 2.37, w = 0.29;
      m.quad([x - w, y0, z + 0.004], [x + w, y0, z + 0.004], [x + w, y1, z + 0.004], [x - w, y1, z + 0.004], lit, uv);
      m.quad([x + w, y0, z - 0.004], [x - w, y0, z - 0.004], [x - w, y1, z - 0.004], [x + w, y1, z - 0.004], lit, back);
    }
    for (const b of benches(car)) for (const s of [-1, 1]) {
      for (let z = b.z0 + 0.05; z + 0.45 < b.z1 + 0.01; z += 0.49) cove(m, s, z, z + 0.45, adUv(slot++), lit);
    }
  }
  return m.at(0);
}
/** Poster menempel pada lengkung plafon di atas rak. */
function cove(m: Mesher, s: number, z0: number, z1: number, uv: number[], paint: Paint): void {
  const lo: [number, number] = [s * (IN - 0.03), 2.205], hi: [number, number] = [s * 1.045, 2.395];
  if (s > 0) m.quad([lo[0], lo[1], z0], [lo[0], lo[1], z1], [hi[0], hi[1], z1], [hi[0], hi[1], z0], paint, uv);
  else m.quad([lo[0], lo[1], z1], [lo[0], lo[1], z0], [hi[0], hi[1], z0], [hi[0], hi[1], z1], paint, uv);
}
