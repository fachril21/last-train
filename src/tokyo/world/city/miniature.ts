import type { Station } from '../../types.ts';
import { type Rng, mulberry32 } from '../../core/rng.ts';
import type { GlowPoint } from './glow.ts';
import { CORES, LANDMARK_SPOTS } from './geography.ts';
import { Kit } from './kit.ts';
import { LANDMARKS } from './landmarks.ts';
import type { CityMask } from './mask.ts';
import type { Block } from './materials.ts';
import { LANE_GAP, type Network } from './paths.ts';
import type { Projection } from './proj.ts';

const HALF_X = 82, HALF_Z = 72, MAX_BLOCKS = 29_000, CELL = 0.6, CLEAR_CELL = 0.2, CLEAR_N = 900;
const PALETTE = [0xd9d4ca, 0xc9c6c0, 0xb7bcc2, 0xe4ded0, 0xa9a29a, 0xc7b49c, 0x9fadb9, 0xb98f78, 0xe9e7e2, 0x8e98a5] as const;

/** Sel yang harus kosong: koridor rel, bangunan khas. */
export function createClearance(network: Network, proj: Projection): (x: number, z: number, r: number) => boolean {
  const used = new Uint8Array(CLEAR_N * CLEAR_N), cell = (v: number) => Math.floor(v / CLEAR_CELL) + CLEAR_N / 2;
  const stamp = (x: number, z: number, r: number) => {
    for (let j = cell(z - r); j <= cell(z + r); j++) for (let i = cell(x - r); i <= cell(x + r); i++) if (i >= 0 && j >= 0 && i < CLEAR_N && j < CLEAR_N) used[j * CLEAR_N + i] = 1;
  };
  for (const segs of network.lines.values()) for (const seg of segs) seg.forEach((p, i) => {
    const next = seg[i + 1] ?? p, steps = Math.max(1, Math.ceil(Math.hypot(next.x - p.x, next.z - p.z) / 0.25)), off = p.lane * LANE_GAP;
    for (let s = 0; s < steps; s++) stamp(p.x + p.px * off + ((next.x - p.x) * s) / steps, p.z + p.pz * off + ((next.z - p.z) * s) / steps, 0.13);
  });
  for (const spot of LANDMARK_SPOTS) {
    const model = LANDMARKS[spot.slug]!, p = proj.at(...spot.at);
    if (spot.slug !== 'jembatan-pelangi') stamp(p.x, p.z, (model.radius / model.height) * spot.h * 0.85 + 0.1);
  }
  return (x, z, r) => {
    for (const dx of [-r, 0, r]) for (const dz of [-r, 0, r]) { const i = cell(x + dx), j = cell(z + dz); if (i >= 0 && j >= 0 && i < CLEAR_N && j < CLEAR_N && used[j * CLEAR_N + i]) return false; }
    return true;
  };
}

/** Tinggi khas di sebuah titik: gabungan keramaian stasiun dan inti gedung tinggi. */
function heightField(stations: readonly Station[], proj: Projection): (x: number, z: number) => number {
  const N = 180, step = 1, field = new Float32Array(N * N);
  const dab = (x: number, z: number, r: number, h: number) => {
    const reach = Math.ceil(r * 2.4);
    for (let j = Math.floor(z - reach); j <= z + reach; j++) for (let i = Math.floor(x - reach); i <= x + reach; i++) {
      const a = i + N / 2, b = j + N / 2;
      if (a >= 0 && b >= 0 && a < N && b < N) field[b * N + a] = field[b * N + a]! + h * Math.exp(-((i - x) ** 2 + (j - z) ** 2) / (r * r));
    }
  };
  for (const s of stations) { const p = proj.at(s.lon, s.lat); dab(p.x, p.z, 1 + s.crowd * 1.4, 0.12 + s.crowd * 0.5); }
  for (const c of CORES) { const p = proj.at(...c.at); dab(p.x, p.z, Math.max(1.5, (c.r * 1.4) / proj.metresPerUnit), c.h * 1.5); }
  const read = (i: number, j: number) => (i < 0 || j < 0 || i >= N || j >= N ? 0 : field[j * N + i]!);
  return (x, z) => {
    const u = x / step + N / 2, v = z / step + N / 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (read(i, j) * (1 - a) + read(i + 1, j) * a) * (1 - b) + (read(i, j + 1) * (1 - a) + read(i + 1, j + 1) * a) * b;
  };
}

export interface Miniature { readonly blocks: readonly Block[]; readonly trees: readonly { x: number; z: number; s: number; pink: boolean }[]; readonly lights: readonly GlowPoint[] }

export function layMiniature(stations: readonly Station[], proj: Projection, mask: CityMask, clear: (x: number, z: number, r: number) => boolean): Miniature {
  const rng = mulberry32(20_260), tall = heightField(stations, proj), blocks: Block[] = [], trees: { x: number; z: number; s: number; pink: boolean }[] = [], lights: GlowPoint[] = [];
  for (let gz = -HALF_Z; gz < HALF_Z; gz += CELL) for (let gx = -HALF_X; gx < HALF_X; gx += CELL) {
    const x = gx + (rng() - 0.5) * 0.24, z = gz + (rng() - 0.5) * 0.24, m = mask.read(x, z), roll = rng();
    if (m.water > 0.08) continue;
    if (m.park > 0.3) { if (roll < 0.5 && clear(x, z, 0.1)) trees.push({ x, z, s: 0.17 + rng() * 0.17, pink: rng() < 0.13 }); continue; }
    const reach = Math.hypot(x / HALF_X, z / HALF_Z), chance = Math.min(1, 0.42 + m.urban * 1.5) * Math.min(1, (1 - reach) * 3.2);
    if (roll > chance || blocks.length > MAX_BLOCKS) continue;
    pushBlock(blocks, lights, x, z, tall(x, z), rng, clear);
  }
  return { blocks, trees, lights };
}

function pushBlock(blocks: Block[], lights: GlowPoint[], x: number, z: number, field: number, rng: Rng, clear: (x: number, z: number, r: number) => boolean): void {
  const w = 0.3 + rng() * 0.25, d = 0.3 + rng() * 0.25, r = Math.max(w, d) / 2;
  if (!clear(x, z, r)) return;
  const spike = rng(), h = 0.1 + rng() * 0.13 + field * (0.12 + 0.88 * spike * spike), seed = rng(), ry = 0.35 * Math.sin(x * 0.07) + 0.3 * Math.cos(z * 0.09);
  const glassy = h > 0.9 && rng() < 0.45, color = glassy ? [0x7f9bb5, 0x5f7a95, 0x93a9b5][Math.floor(rng() * 3)]! : PALETTE[Math.floor(rng() * PALETTE.length)]!;
  if (h < 0.75 || rng() < 0.35) blocks.push({ x, y: 0, z, w, h, d, ry, color, seed });
  else {
    const cut = 0.45 + rng() * 0.35;
    blocks.push({ x, y: 0, z, w: w * 1.12, h: h * cut, d: d * 1.12, ry, color, seed }, { x, y: h * cut, z, w: w * 0.78, h: h * (1 - cut), d: d * 0.78, ry, color, seed: (seed + 0.013) % 1 });
  }
  if (h > 1.5) lights.push({ x, y: h + 0.05, z, size: 0.3, color: 0xff3325, blink: 1.6 + seed });
}

/** Semua bangunan khas menjadi satu geometri. */
export function buildLandmarkKit(proj: Projection): { kit: Kit; lights: GlowPoint[] } {
  const kit = new Kit(), lights: GlowPoint[] = [];
  for (const spot of LANDMARK_SPOTS) {
    const model = LANDMARKS[spot.slug]!, p = proj.at(...spot.at), scale = spot.h / model.height;
    kit.place({ x: p.x, y: 0.01, z: p.z, scale, ry: spot.ry ?? 0 }, model.build);
    if (spot.h > 3) lights.push({ x: p.x, y: spot.h, z: p.z, size: 0.55, color: 0xff3325, blink: 1.7 });
  }
  const glow = (slug: string, y: number, size: number, color: number) => { const s = LANDMARK_SPOTS.find((l) => l.slug === slug)!, p = proj.at(...s.at); lights.push({ x: p.x, y: y * s.h, z: p.z, size, color }); };
  glow('menara-merah', 0.2, 3.4, 0x8a3010); glow('menara-merah', 0.4, 1.6, 0xb0502a); glow('menara-langit', 0.72, 2.2, 0x2f6f9a); glow('roda-raksasa', 0.5, 3, 0x5a2f7a); glow('stasiun-bata', 0.4, 2.6, 0x7a4818);
  glow('gerbang-kuil', 0.4, 1.6, 0x8a2a14); glow('kota-listrik', 0.5, 2.6, 0x7a2a6a); glow('stadion', 0.9, 2.2, 0x6f7a5a); glow('simpang-besar', 0.5, 2.8, 0x5a3f8a); glow('istana', 0.5, 2, 0x5a4a30);
  return { kit, lights };
}
