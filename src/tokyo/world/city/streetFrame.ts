import type { StationPlan } from '../../types.ts';
import { OUT_SURFACE, opensThrough } from '../station/tracks.ts';
import { TRACK_BED_Y } from '../../types.ts';
import { mulberry32, type Rng } from '../../core/rng.ts';
import type { GlowPoint } from './glow.ts';
import { Kit } from './kit.ts';
import { LANDMARKS, type LandmarkModel } from './landmarks.ts';
import type { Block } from './materials.ts';
import type { Sign } from './signs.ts';

export const GROUND_Y = TRACK_BED_Y, EDGE = 4, REACH = 150, RIM = OUT_SURFACE; // RIM: batas dunia dekat; di luarnya hanya dekor jauh
/** Potongan jalan sejajar rel, diukur dari pagar stasiun ke luar (meter). */
export const STREET = { walk0: 0.6, road0: 3.6, road1: 10.8, walk1: 13.4, lampAt: 2.9, poleAt: 11.5, lanes: [5.4, 9] } as const;
export interface Tree { readonly x: number; readonly z: number; readonly s: number; readonly color: number }
export interface Spot { readonly model: LandmarkModel; readonly slug: string; readonly x: number; readonly z: number; readonly scale: number; readonly halfX: number; readonly halfZ: number; readonly ry: number; readonly side: 1 | -1; readonly end: 1 | -1 }

/** Penampung semua hasil tata kota; satu kelompok = satu draw call. */
export interface Frame {
  readonly plan: StationPlan; readonly rng: Rng; readonly crowd: number;
  readonly west: number; readonly east: number; readonly z0: number; readonly z1: number; // tepi luar stasiun
  readonly rail: { readonly x0: number; readonly x1: number; readonly tracks: readonly number[]; readonly laid: readonly (1 | -1)[] /* ujung yang relnya sudah digambar modul stasiun */ }; // koridor kosong
  readonly landmark: Spot | null;
  readonly kit: Kit; readonly blocks: Block[]; readonly farKit: Kit; readonly farBlocks: Block[]; // far: hanya terlihat dari peron, diganti pemandangan perjalanan saat naik kereta
  readonly signs: Sign[]; readonly lights: GlowPoint[]; readonly pools: GlowPoint[]; readonly trees: Tree[]; readonly wires: number[];
  readonly crossings: readonly number[]; // z tengah jalan melintang
  at(side: 1 | -1, u: number): number;
}

export function createFrame(plan: StationPlan): Frame {
  const { bounds: b, platforms } = plan, rng = mulberry32(plan.seed ^ 0x51ed), west = b.x0 - EDGE, east = b.x1 + EDGE, mid = (b.x0 + b.x1) / 2;
  const xs = platforms.flatMap((p) => p.tracks.map((t) => t.x)), rail = { x0: Math.min(mid - 8, ...xs) - 4.5, x1: Math.max(mid + 8, ...xs) + 4.5, tracks: platforms.filter((p) => !p.service.line.underground).flatMap((p) => p.tracks.map((t) => t.x)) };
  const open = platforms.find((p) => !p.service.line.underground), side: 1 | -1 = open?.wing === 'utara' ? -1 : 1;
  const laid: (1 | -1)[] = !open ? [] : opensThrough(plan, side > 0) ? [-1, 1] : [side], crossings: number[] = [];
  for (let z = b.z0 - REACH + 20 + rng() * 20; z < b.z1 + REACH - 4; z += 44 + rng() * 22) crossings.push(z);
  const at = (side: 1 | -1, u: number) => (side > 0 ? east + u : west - u);
  return { plan, rng, crowd: plan.station.crowd, west, east, z0: b.z0, z1: b.z1, rail: { ...rail, laid }, landmark: placeLandmark(plan, at, rng, rail), kit: new Kit(), blocks: [], farKit: new Kit(), farBlocks: [], signs: [], lights: [], pools: [], trees: [], wires: [], crossings, at };
}

/** 'jauh': di ujung garis pandang rel. 'dekat': petak di seberang jalan, sejajar tengah peron. */
function placeLandmark(plan: StationPlan, at: Frame['at'], rng: Rng, rail: { readonly x0: number; readonly x1: number }): Spot | null {
  const slug = plan.station.landmark, model = slug ? LANDMARKS[slug] : undefined;
  if (!slug || !model) return null;
  const { bounds: b } = plan, open = plan.platforms.find((p) => !p.service.line.underground) ?? plan.platforms[0], end: 1 | -1 = open?.wing === 'utara' ? -1 : 1, side: 1 | -1 = rng() < 0.5 ? 1 : -1;
  const scale = model.streetHeight / model.height, r = model.radius * scale, halfX = (model.depth ?? model.radius) * scale, focus = open ? (open.area.z0 + open.area.z1) / 2 : 7;
  if (model.street === 'dekat') return { model, slug, scale, halfX, halfZ: r, side, end, x: at(side, STREET.road1 + 1.5 + halfX), z: focus, ry: (-side * Math.PI) / 2 };
  const bridge = slug === 'jembatan-pelangi', x = bridge ? (b.x0 + b.x1) / 2 : side > 0 ? rail.x1 + r : rail.x0 - r; // di samping rel, supaya kereta tidak menembusnya
  return { model, slug, scale, halfX: Math.min(70, r), halfZ: Math.min(70, r), side, end, x, z: (end > 0 ? b.z1 : b.z0) + end * (REACH + 32 + (bridge ? 26 : r)), ry: end > 0 ? Math.PI : 0 };
}
