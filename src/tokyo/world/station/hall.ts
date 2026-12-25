import type * as THREE from 'three';
import { HALL_CEILING, HALL_DEPTH, type Prop, type StationPlan } from '../../types.ts';
import { makeCanvas, toTexture } from './atlas.ts';
import { Frame, blend, dim, WHITE, type RGB } from './batch.ts';
import { CREAM, DARK, type HallLayers, type Kit, LAMP, STAIR_HEAD, STEEL, floorUv, tactile, tileWall } from './kit.ts';
import { SHOPS } from './art-shops.ts';

type Bay = 'tangga' | 'padat' | 'jendela';
export interface Run { readonly kind: Bay; readonly x0: number; readonly x1: number }
const SILL = 0.8, BAND = 3.2, HEAD = 4.25;
export const EXIT_Z: readonly [number, number] = [3, 12];

/** Isi dinding per meter: bukaan tangga, dinding padat di belakang toko, atau jendela ke kota. */
export function wallRuns(plan: StationPlan, isSouth: boolean): Run[] {
  const stairs = plan.platforms.filter((p) => (p.wing === 'selatan') === isSouth).map((p) => p.stair);
  const props = plan.props.filter((p) => p.y === 0 && p.kind !== 'gerbang' && (isSouth ? p.rect.z1 === HALL_DEPTH : p.rect.z0 === 0));
  const kindAt = (x: number): Bay => {
    if (stairs.some((s) => x >= s.x0 && x < s.x1)) return 'tangga';
    if (x < 1 || x >= plan.hall.x1 - 1 || props.some((p) => x >= p.rect.x0 && x < p.rect.x1)) return 'padat';
    return 'jendela';
  };
  const runs: Run[] = [];
  for (let x = 0; x < plan.hall.x1; x++) {
    const kind = kindAt(x), last = runs.at(-1);
    if (last?.kind === kind) runs[runs.length - 1] = { ...last, x1: x + 1 };
    else runs.push({ kind, x0: x, x1: x + 1 });
  }
  return runs;
}

const TILE_LOW: RGB = [0.62, 0.6, 0.62], TILE_MID: RGB = [0.98, 0.97, 0.95];

function longWall(L: HallLayers, k: Kit, isSouth: boolean): void {
  const W = k.plan.hall.x1, f = isSouth ? new Frame(W, HALL_DEPTH, -1, 0) : new Frame(0, 0, 1, 0);
  for (const r of wallRuns(k.plan, isSouth)) {
    const u0 = isSouth ? W - r.x1 : r.x0, u1 = isSouth ? W - r.x0 : r.x1;
    if (r.kind === 'tangga') stairPortal(L, k, f, u0, u1);
    else {
      const top = r.kind === 'padat' ? BAND : SILL;
      tileWall(L.tile, f, u0, u1, 0, Math.min(top, 1.2), 0, TILE_LOW, r.kind === 'padat' ? TILE_MID : dim(TILE_MID, 0.9));
      if (top > 1.2) tileWall(L.tile, f, u0, u1, 1.2, top, 0, TILE_MID);
      f.box(L.main, u0, u1, 0, 0.14, -0.04, 0, DARK);
      if (r.kind === 'jendela') windowBand(L, f, u0, u1, SILL, BAND, 1.5);
    }
  }
  f.box(L.main, 0, W, BAND, BAND + 0.16, -0.1, 0, k.accent, 0.8, true);
  windowBand(L, f, 0, W, BAND + 0.16, HEAD, 2);
  f.panel(L.main, 0, W, HEAD, HALL_CEILING, 0, undefined, dim(CREAM, 0.7), dim(CREAM, 0.55));
}

function windowBand(L: HallLayers, f: Frame, u0: number, u1: number, y0: number, y1: number, step: number): void {
  f.panel(L.glass, u0, u1, y0, y1, 0.02);
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; f.box(L.main, u - 0.04, u + 0.04, y0, y1, -0.05, 0.05, dim(STEEL, 0.75), 0.9); }
  f.box(L.main, u0, u1, y0 - 0.05, y0 + 0.03, -0.09, 0.02, dim(STEEL, 0.85));
}

function stairPortal(L: HallLayers, k: Kit, f: Frame, u0: number, u1: number): void {
  tileWall(L.tile, f, u0, u1, STAIR_HEAD, BAND, 0, dim(TILE_MID, 0.8));
  for (const [a, b] of [[u0 - 0.22, u0], [u1, u1 + 0.22]] as const) f.box(L.main, a, b, 0, STAIR_HEAD + 0.2, -0.16, 0, k.deep, 0.75);
  f.box(L.main, u0 - 0.22, u1 + 0.22, STAIR_HEAD, STAIR_HEAD + 0.2, -0.16, 0, k.deep, 1, true);
  f.panel(L.main, u0, u1, STAIR_HEAD + 0.05, STAIR_HEAD + 0.1, -0.17, undefined, LAMP);
}

function endWall(L: HallLayers, k: Kit, isEast: boolean): void {
  const f = isEast ? new Frame(k.plan.hall.x1, 0, 0, 1) : new Frame(0, HALL_DEPTH, 0, -1);
  const [a, b] = isEast ? EXIT_Z : [HALL_DEPTH - EXIT_Z[1], HALL_DEPTH - EXIT_Z[0]];
  for (const [u0, u1] of [[0, a], [b, HALL_DEPTH]] as const) {
    tileWall(L.tile, f, u0, u1, 0, 1.2, 0, TILE_LOW, TILE_MID); tileWall(L.tile, f, u0, u1, 1.2, BAND, 0, TILE_MID);
    f.box(L.main, u0, u1, 0, 0.14, -0.04, 0, DARK);
  }
  // Bukaan ke kota: rangka, dua panel kaca samping, pintu geser terbuka.
  for (const u of [a, a + 1.5, b - 1.5, b]) f.box(L.main, u - 0.07, u + 0.07, 0, BAND, -0.1, 0.12, DARK);
  f.panel(L.glass, a, a + 1.5, 0.1, BAND, 0); f.panel(L.glass, b - 1.5, b, 0.1, BAND, 0);
  f.box(L.main, a, b, BAND - 0.18, BAND + 0.12, -0.14, 0.14, k.deep, 1, true);
  f.box(L.main, 0, HALL_DEPTH, BAND + 0.12, BAND + 0.22, -0.1, 0, k.accent, 0.8, true);
  windowBand(L, f, 0, HALL_DEPTH, BAND + 0.22, HEAD, 2);
  f.panel(L.main, 0, HALL_DEPTH, HEAD, HALL_CEILING, 0, undefined, dim(CREAM, 0.7), dim(CREAM, 0.55));
  const [mx, mz] = f.at((a + b) / 2, -1.4);
  L.fx.pool(mx, mz, 2.6, 4.5, 0, [1, 0.95, 0.85], 0.16);
}

function ceiling(L: HallLayers, k: Kit): void {
  const W = k.plan.hall.x1, base = blend(CREAM, k.accent, 0.06);
  const stops = [[0, 0.42], [1.3, 0.62], [2.5, 0.95], [3.7, 0.62], [4.75, 0.5], [5.8, 0.62], [7, 0.95], [8.2, 0.62], [9.25, 0.5], [10.3, 0.62], [11.5, 0.95], [12.7, 0.62], [14, 0.42]] as const;
  for (let i = 1; i < stops.length; i++) { const [za, ka] = stops[i - 1]!, [zb, kb] = stops[i]!; L.ceiling.ceil(0, W, za, zb, HALL_CEILING, dim(base, ka), dim(base, kb)); }
  for (let x = 4; x < W; x += 8) for (const z of [2.5, 7, 11.5]) {
    L.ceiling.box(x - 3.25, x + 3.25, HALL_CEILING - 0.12, HALL_CEILING, z - 0.2, z + 0.2, STEEL, 0.9);
    L.ceiling.ceil(x - 3.2, x + 3.2, z - 0.15, z + 0.15, HALL_CEILING - 0.125, LAMP);
  }
  for (const p of k.plan.props) if (p.kind === 'pilar' && p.y === 0 && p.rect.z0 < 7) L.ceiling.box(p.rect.x0 + 0.25, p.rect.x1 - 0.25, HALL_CEILING - 0.38, HALL_CEILING, 0, HALL_DEPTH, dim(blend(k.deep, CREAM, 0.35), 0.8), 0.7, true);
  if (k.theme.ceiling === 'kisi') for (let x = 0.5; x < W; x += 0.8) for (const [a, b] of [[3.1, 6.4], [7.6, 10.9]] as const) L.ceiling.box(x, x + 0.1, HALL_CEILING - 0.3, HALL_CEILING - 0.06, a, b, k.wood, 0.65, true);
}

function pillar(L: HallLayers, k: Kit, p: Prop): void {
  const cx = p.rect.x0 + 0.5, cz = p.rect.z0 + 0.5, r = 0.43, faces = [new Frame(cx - r, cz + r, 1, 0), new Frame(cx + r, cz - r, -1, 0), new Frame(cx + r, cz + r, 0, -1), new Frame(cx - r, cz - r, 0, 1)];
  faces.forEach((f, i) => {
    const s = i < 2 ? 0.8 : 0.95;
    tileWall(L.tile, f, 0, r * 2, 0.3, 1.2, 0, dim(TILE_LOW, s), dim(TILE_MID, s)); tileWall(L.tile, f, 0, r * 2, 1.2, HALL_CEILING - 0.3, 0, dim(TILE_MID, s), dim(TILE_MID, s * 0.8));
    f.panel(L.main, 0, r * 2, 2.72, 2.9, -0.01, undefined, k.accent);
    if (i < 2) return;
    f.box(L.main, 0.06, 0.8, 0.98, 2.1, -0.05, 0, DARK);
    f.panel(L.main, 0.1, 0.76, 1.05, 2.03, -0.055, k.atlas.uv(`iklan:${(p.seed + i) % 8}`), [1.1, 1.1, 1.1]);
  });
  L.main.box(cx - 0.47, cx + 0.47, 0, 0.3, cz - 0.47, cz + 0.47, DARK, 0.6);
  L.fx.shadow(cx - 0.45, cx + 0.45, cz - 0.45, cz + 0.45, 0, 0.6, 0.6);
}

function floor(L: HallLayers, k: Kit): void {
  const W = k.plan.hall.x1, bands = [[0, 1.6, 0.72, 0.96], [1.6, 12.4, 0.96, 0.96], [12.4, 14, 0.96, 0.72]] as const;
  for (const [a, b, ka, kb] of bands) L.floor.floor(0, W, a, b, 0, dim(WHITE, kb), floorUv(0, W, a, b), dim(WHITE, ka));
  tactile(L.tactile, 'x', 0.6, W - 0.6, 7.5, 0, 0);
  for (const p of k.plan.platforms) {
    const x = p.stair.x0 + 1, isSouth = p.wing === 'selatan', edge = isSouth ? HALL_DEPTH - 0.9 : 0.9, cx = p.stair.x0 + 2;
    if (isSouth) tactile(L.tactile, 'z', 7.7, edge - 0.2, x, 0, 0); else tactile(L.tactile, 'z', edge + 0.2, 7.3, x, 0, 0);
    tactile(L.tactile, 'x', p.stair.x0, p.stair.x1, edge, 0, 1);
    L.main.disc(cx, isSouth ? 11.2 : 2.8, 0.85, 0.02, isSouth ? 1 : -1, k.atlas.uv(`tangga:${p.service.id}`)); // nomor peron di lantai, terbaca juga dari atas
  }
}

export function buildHall(L: HallLayers, k: Kit): void {
  floor(L, k); ceiling(L, k);
  longWall(L, k, false); longWall(L, k, true); endWall(L, k, false); endWall(L, k, true);
  for (const p of k.plan.props) if (p.kind === 'pilar' && p.y === 0) pillar(L, k, p);
}

/** Warna dinding per meter untuk pantulan di lantai: baris bawah = dinding utara, atas = selatan. */
export function wallGlow(plan: StationPlan): THREE.CanvasTexture {
  const w = plan.hall.x1 * 2, { canvas, ctx } = makeCanvas(w, 2);
  for (const isSouth of [false, true]) {
    const y = isSouth ? 0 : 1;
    for (const r of wallRuns(plan, isSouth)) { ctx.fillStyle = r.kind === 'tangga' ? '#6d7488' : r.kind === 'jendela' ? '#4a5876' : '#8d8778'; ctx.fillRect(r.x0 * 2, y, (r.x1 - r.x0) * 2, 1); }
    for (const p of plan.props) {
      if (p.y !== 0 || (p.rect.z0 < 7) === isSouth) continue;
      if (p.kind === 'toko') ctx.fillStyle = SHOPS[p.seed % SHOPS.length]!.light;
      else if (p.kind === 'mesin-minuman') ctx.fillStyle = '#eaf6ff'; else continue;
      ctx.fillRect(p.rect.x0 * 2, y, (p.rect.x1 - p.rect.x0) * 2, 1);
    }
  }
  return toTexture(canvas);
}
