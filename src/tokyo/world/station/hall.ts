import type * as THREE from 'three';
import { HALL_DEPTH, type Prop } from '../../types.ts';
import { makeCanvas, toTexture } from './atlas.ts';
import { Frame, blend, dim, rgb, WHITE, type RGB } from './batch.ts';
import { CREAM, DARK, type HallKit, type HallLayers, LAMP, type Room, STAIR_HEAD, STEEL, floorUv, tactile, tileUv, tileWall } from './kit.ts';
import { SHOPS } from './art-shops.ts';

type Bay = 'tangga' | 'padat' | 'jendela' | 'poster';
export interface Run { readonly kind: Bay; readonly x0: number; readonly x1: number }
const SILL = 0.8, BAND = 3.2, HEAD = 4.25;
export const EXIT_Z: readonly [number, number] = [3, 12];

/** Isi dinding per meter: bukaan tangga, dinding padat di belakang toko, jendela ke kota, atau dinding berposter di bawah tanah. */
export function wallRuns(room: Room, isSouth: boolean): Run[] {
  const stairs = room.mouths.filter((m) => m.isSouth === isSouth).map((m) => m.rect);
  const props = room.props.filter((p) => p.kind !== 'gerbang' && (isSouth ? p.rect.z1 === HALL_DEPTH : p.rect.z0 === 0));
  const kindAt = (x: number): Bay => {
    if (stairs.some((s) => x >= s.x0 && x < s.x1)) return 'tangga';
    if (x < 1 || x >= room.width - 1 || props.some((p) => x >= p.rect.x0 && x < p.rect.x1)) return 'padat';
    return room.isEnclosed ? 'poster' : 'jendela';
  };
  const runs: Run[] = [];
  for (let x = 0; x < room.width; x++) {
    const kind = kindAt(x), last = runs.at(-1);
    if (last?.kind === kind) runs[runs.length - 1] = { ...last, x1: x + 1 };
    else runs.push({ kind, x0: x, x1: x + 1 });
  }
  return runs;
}

/** Pipa dan rak kabel yang tergantung di plafon bawah tanah. */
function ducts(L: HallLayers, k: HallKit): void {
  const top = k.room.ceiling;
  for (const [z, r, c] of [[1.55, 0.2, STEEL], [2.0, 0.08, k.deep], [12.45, 0.2, STEEL], [12.0, 0.08, k.accent]] as const) L.ceiling.box(0, k.room.width, top - 0.06 - r * 1.6, top - 0.06, z - r, z + r, dim(c, 0.55), 0.6, true);
}

const TILE_LOW: RGB = [0.62, 0.6, 0.62], TILE_MID: RGB = [0.98, 0.97, 0.95];

function longWall(L: HallLayers, k: HallKit, isSouth: boolean): void {
  const W = k.room.width, f = isSouth ? new Frame(W, HALL_DEPTH, -1, 0) : new Frame(0, 0, 1, 0);
  for (const r of wallRuns(k.room, isSouth)) {
    const u0 = isSouth ? W - r.x1 : r.x0, u1 = isSouth ? W - r.x0 : r.x1;
    if (r.kind === 'tangga') stairPortal(L, k, f, u0, u1);
    else {
      const top = r.kind === 'jendela' ? SILL : BAND;
      tileWall(L.tile, f, u0, u1, 0, Math.min(top, 1.2), 0, TILE_LOW, r.kind === 'jendela' ? dim(TILE_MID, 0.9) : TILE_MID);
      if (top > 1.2) tileWall(L.tile, f, u0, u1, 1.2, top, 0, TILE_MID);
      f.box(L.main, u0, u1, 0, 0.14, -0.04, 0, DARK);
      if (r.kind === 'jendela') windowBand(L, f, u0, u1, SILL, BAND, 1.5);
      if (r.kind === 'poster') posters(L, k, f, u0, u1);
    }
  }
  f.box(L.main, 0, W, BAND, BAND + 0.16, -0.1, 0, k.accent, 0.8, true);
  upperWall(L, k, f, W, BAND + 0.16);
}

/** Di atas pita aksen: jendela atas, atau dinding rapat dan pipa di bawah tanah. */
function upperWall(L: HallLayers, k: HallKit, f: Frame, w: number, y0: number): void {
  if (!k.room.isEnclosed) { windowBand(L, f, 0, w, y0, HEAD, 2); f.panel(L.main, 0, w, HEAD, k.room.ceiling, 0, undefined, dim(CREAM, 0.7), dim(CREAM, 0.55)); return; }
  f.panel(L.main, 0, w, y0, k.room.ceiling, 0, undefined, dim(CREAM, 0.5), dim(CREAM, 0.26));
  f.box(L.main, 0, w, 3.72, 3.9, -0.24, -0.06, dim(STEEL, 0.6), 0.7, true); f.box(L.main, 0, w, 3.98, 4.08, -0.18, -0.08, dim(k.deep, 1.1), 0.7, true);
}
/** Deret poster bercahaya di dinding bawah tanah. */
function posters(L: HallLayers, k: HallKit, f: Frame, u0: number, u1: number): void {
  const n = Math.floor((u1 - u0) / 1.9), gap = (u1 - u0) / Math.max(1, n);
  for (let i = 0; i < n; i++) { const u = u0 + gap * (i + 0.5); f.box(L.main, u - 0.72, u + 0.72, 0.95, 2.85, -0.07, 0, DARK, 1, true); f.panel(L.main, u - 0.66, u + 0.66, 1.0, 2.8, -0.075, k.atlas.uv(`iklan:${(Math.round(u) + k.plan.seed) % 8}`), [1.1, 1.1, 1.1]); }
}

function windowBand(L: HallLayers, f: Frame, u0: number, u1: number, y0: number, y1: number, step: number): void {
  f.panel(L.glass, u0, u1, y0, y1, 0.02);
  const n = Math.max(1, Math.round((u1 - u0) / step));
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; f.box(L.main, u - 0.04, u + 0.04, y0, y1, -0.05, 0.05, dim(STEEL, 0.75), 0.9); }
  f.box(L.main, u0, u1, y0 - 0.05, y0 + 0.03, -0.09, 0.02, dim(STEEL, 0.85));
}

function stairPortal(L: HallLayers, k: HallKit, f: Frame, u0: number, u1: number): void {
  tileWall(L.tile, f, u0, u1, STAIR_HEAD, BAND, 0, dim(TILE_MID, 0.8));
  for (const [a, b] of [[u0 - 0.22, u0], [u1, u1 + 0.22]] as const) f.box(L.main, a, b, 0, STAIR_HEAD + 0.2, -0.16, 0, k.deep, 0.75);
  f.box(L.main, u0 - 0.22, u1 + 0.22, STAIR_HEAD, STAIR_HEAD + 0.2, -0.16, 0, k.deep, 1, true);
  f.panel(L.main, u0, u1, STAIR_HEAD + 0.05, STAIR_HEAD + 0.1, -0.17, undefined, LAMP);
}

function endWall(L: HallLayers, k: HallKit, isEast: boolean): void {
  const f = isEast ? new Frame(k.room.width, 0, 0, 1) : new Frame(0, HALL_DEPTH, 0, -1), isOpen = isEast ? k.room.hasEast : k.room.hasWest;
  const [a, b] = isEast ? EXIT_Z : [HALL_DEPTH - EXIT_Z[1], HALL_DEPTH - EXIT_Z[0]];
  for (const [u0, u1] of isOpen ? [[0, a], [b, HALL_DEPTH]] as const : [[0, HALL_DEPTH]] as const) {
    tileWall(L.tile, f, u0, u1, 0, 1.2, 0, TILE_LOW, TILE_MID); tileWall(L.tile, f, u0, u1, 1.2, BAND, 0, TILE_MID);
    f.box(L.main, u0, u1, 0, 0.14, -0.04, 0, DARK);
  }
  f.box(L.main, 0, HALL_DEPTH, BAND + 0.12, BAND + 0.22, -0.1, 0, k.accent, 0.8, true);
  upperWall(L, k, f, HALL_DEPTH, BAND + 0.22);
  if (!isOpen) { posters(L, k, f, 1, HALL_DEPTH - 1); return; }
  f.box(L.main, a, b, BAND - 0.18, BAND + 0.12, -0.14, 0.14, k.deep, 1, true);
  const [mx, mz] = f.at((a + b) / 2, -1.4);
  L.fx.pool(mx, mz, 2.6, 4.5, 0, [1, 0.95, 0.85], k.room.isEnclosed ? 0.3 : 0.16);
  if (k.room.isEnclosed) { streetStairs(L, f, a, b); return; }
  // Bukaan ke kota: rangka, dua panel kaca samping, pintu geser terbuka.
  for (const u of [a, a + 1.5, b - 1.5, b]) f.box(L.main, u - 0.07, u + 0.07, 0, BAND, -0.1, 0.12, DARK);
  f.panel(L.glass, a, a + 1.5, 0.1, BAND, 0); f.panel(L.glass, b - 1.5, b, 0.1, BAND, 0);
}

const STREET_RISE = 4.4, STREET_RUN = 8.8, STREET_STEPS = 26;
/** Keluar dari aula bawah tanah: tangga naik ke cahaya jalan. Anak tangganya makin terang ke atas, dan ikut gelap saat malam. */
function streetStairs(L: HallLayers, f: Frame, a: number, b: number): void {
  const run = STREET_RUN / STREET_STEPS, rise = STREET_RISE / STREET_STEPS, stone = rgb('#b9b3a8'), at = (u: number, d: number, y: number): number[] => { const [x, z] = f.at(u, d); return [x, y, z]; };
  for (let i = 0; i < STREET_STEPS; i++) {
    const d = 0.3 + i * run, y = i * rise, c = blend(dim(stone, 0.75), [1.12, 1.16, 1.2], i / STREET_STEPS);
    f.panel(L.deck, a, b, y, y + rise, d, undefined, dim(c, 0.7), dim(c, 0.85)); f.floor(L.deck, a, b, d, d + run, y + rise, c); f.floor(L.deck, a, b, d, d + 0.06, y + rise + 0.004, rgb('#f0c02a'));
  }
  const end = STREET_RUN + 0.3, high = STREET_RISE + BAND, wall = dim(TILE_MID, 0.8), glow = dim(TILE_MID, 1.1);
  L.tile.quad([...at(a, 0, 0), ...at(a, end, 0), ...at(a, end, high), ...at(a, 0, BAND)], wall, glow, tileUv(0, end, 0, high)); L.tile.quad([...at(b, end, 0), ...at(b, 0, 0), ...at(b, 0, BAND), ...at(b, end, high)], wall, glow, tileUv(0, end, 0, high));
  L.main.quad([...at(b, 0, BAND), ...at(a, 0, BAND), ...at(a, end, high), ...at(b, end, high)], dim(CREAM, 0.5), dim(CREAM, 0.95));
  for (const u of [a + 0.12, (a + b) / 2, b - 0.12]) { const [x0, z0] = f.at(u - 0.04, 0.3), [x1, z1] = f.at(u + 0.04, end); rail(L, Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), x1 < x0); }
  // Langit di ujung tangga ikut jam: siang terang, malam biru gelap.
  f.panel(L.deck, a, b, STREET_RISE, high, end + 0.01, undefined, rgb('#eef4f6'), rgb('#9fcbee')); L.fx.halo(f, (a + b) / 2, STREET_RISE + 1, end - 0.5, 5, 2.4, [0.9, 0.95, 1], 0.35);
}
/** Pegangan tangga yang naik ke arah x: ke barat atau ke timur. */
function rail(L: HallLayers, x0: number, x1: number, z0: number, z1: number, toWest: boolean): void {
  const y0 = toWest ? STREET_RISE + 0.9 : 0.9, y1 = toWest ? 0.9 : STREET_RISE + 0.9;
  L.main.quad([x0, y0, z1, x1, y1, z1, x1, y1 + 0.07, z1, x0, y0 + 0.07, z1], dim(STEEL, 0.7), STEEL); L.main.quad([x1, y1, z0, x0, y0, z0, x0, y0 + 0.07, z0, x1, y1 + 0.07, z0], dim(STEEL, 0.7), STEEL);
  L.main.quad([x0, y0 + 0.07, z1, x1, y1 + 0.07, z1, x1, y1 + 0.07, z0, x0, y0 + 0.07, z0], STEEL);
}

function ceiling(L: HallLayers, k: HallKit): void {
  const W = k.room.width, { isEnclosed } = k.room, base = dim(blend(CREAM, k.accent, 0.06), isEnclosed ? 0.62 : 1), beam = isEnclosed ? 0.1 : 0.38; // di bawah tanah baloknya tipis supaya tidak memotong papan
  const stops = [[0, 0.42], [1.3, 0.62], [2.5, 0.95], [3.7, 0.62], [4.75, 0.5], [5.8, 0.62], [7, 0.95], [8.2, 0.62], [9.25, 0.5], [10.3, 0.62], [11.5, 0.95], [12.7, 0.62], [14, 0.42]] as const;
  for (let i = 1; i < stops.length; i++) { const [za, ka] = stops[i - 1]!, [zb, kb] = stops[i]!; L.ceiling.ceil(0, W, za, zb, k.room.ceiling, dim(base, ka), dim(base, kb)); }
  for (let x = 4; x < W; x += 8) for (const z of [2.5, 7, 11.5]) {
    L.ceiling.box(x - 3.25, x + 3.25, k.room.ceiling - 0.12, k.room.ceiling, z - 0.2, z + 0.2, STEEL, 0.9);
    L.ceiling.ceil(x - 3.2, x + 3.2, z - 0.15, z + 0.15, k.room.ceiling - 0.125, LAMP);
  }
  for (const p of k.room.props) if (p.kind === 'pilar' && p.rect.z0 < 7) L.ceiling.box(p.rect.x0 + 0.25, p.rect.x1 - 0.25, k.room.ceiling - beam, k.room.ceiling, 0, HALL_DEPTH, dim(blend(k.deep, CREAM, 0.35), 0.8), 0.7, true);
  if (isEnclosed) { ducts(L, k); return; }
  if (k.theme.ceiling === 'kisi') for (let x = 0.5; x < W; x += 0.8) for (const [a, b] of [[3.1, 6.4], [7.6, 10.9]] as const) L.ceiling.box(x, x + 0.1, k.room.ceiling - 0.3, k.room.ceiling - 0.06, a, b, k.wood, 0.65, true);
}

const BUSY = 800; // ribu penumpang per hari
function pillar(L: HallLayers, k: HallKit, p: Prop): void {
  const cx = p.rect.x0 + 0.5, cz = p.rect.z0 + 0.5, r = 0.43, faces = [new Frame(cx - r, cz + r, 1, 0), new Frame(cx + r, cz - r, -1, 0), new Frame(cx + r, cz + r, 0, -1), new Frame(cx - r, cz - r, 0, 1)];
  faces.forEach((f, i) => {
    const s = i < 2 ? 0.8 : 0.95;
    tileWall(L.tile, f, 0, r * 2, 0.3, 1.2, 0, dim(TILE_LOW, s), dim(TILE_MID, s)); tileWall(L.tile, f, 0, r * 2, 1.2, k.room.ceiling - 0.3, 0, dim(TILE_MID, s), dim(TILE_MID, s * 0.8));
    f.panel(L.main, 0, r * 2, 2.72, 2.9, -0.01, undefined, k.accent);
    if (k.plan.riders >= BUSY) { // stasiun raksasa: tiangnya dibungkus layar iklan
      f.box(L.main, 0.02, r * 2 - 0.02, 0.36, 2.66, -0.05, 0, DARK); f.panel(L.main, 0.05, r * 2 - 0.05, 0.4, 2.62, -0.055, k.atlas.uv(`iklan:${(p.seed + (i >> 1)) % 8}`), [1.2, 1.2, 1.2]); return;
    }
    if (i < 2) return;
    f.box(L.main, 0.06, 0.8, 0.98, 2.1, -0.05, 0, DARK);
    f.panel(L.main, 0.1, 0.76, 1.05, 2.03, -0.055, k.atlas.uv(`iklan:${(p.seed + i) % 8}`), [1.1, 1.1, 1.1]);
  });
  L.main.box(cx - 0.47, cx + 0.47, 0, 0.3, cz - 0.47, cz + 0.47, DARK, 0.6);
  L.fx.shadow(cx - 0.45, cx + 0.45, cz - 0.45, cz + 0.45, 0, 0.6, 0.6);
}

function floor(L: HallLayers, k: HallKit): void {
  const W = k.room.width, bands = [[0, 1.6, 0.72, 0.96], [1.6, 12.4, 0.96, 0.96], [12.4, 14, 0.96, 0.72]] as const;
  for (const [a, b, ka, kb] of bands) L.floor.floor(0, W, a, b, 0, dim(WHITE, kb), floorUv(0, W, a, b), dim(WHITE, ka));
  tactile(L.tactile, 'x', 0.6, W - 0.6, 7.5, 0, 0);
  for (const m of k.room.mouths) {
    const x = m.rect.x0 + 1, { isSouth } = m, edge = isSouth ? HALL_DEPTH - 0.9 : 0.9;
    if (isSouth) tactile(L.tactile, 'z', 7.7, edge - 0.2, x, 0, 0); else tactile(L.tactile, 'z', edge + 0.2, 7.3, x, 0, 0);
    tactile(L.tactile, 'x', m.rect.x0, m.rect.x1, edge, 0, 1);
    if (!m.isClosed) L.main.disc(m.x, isSouth ? 11.2 : 2.8, 0.85, 0.02, isSouth ? 1 : -1, k.atlas.uv(`tangga:${m.p.service.id}`)); // nomor peron di lantai, terbaca juga dari atas
  }
}

export function buildHall(L: HallLayers, k: HallKit): void {
  floor(L, k); ceiling(L, k);
  longWall(L, k, false); longWall(L, k, true); endWall(L, k, false); endWall(L, k, true);
  for (const p of k.room.props) if (p.kind === 'pilar') pillar(L, k, p);
}

/** Warna dinding per meter untuk pantulan di lantai: baris bawah = dinding utara, atas = selatan. */
export function wallGlow(room: Room): THREE.CanvasTexture {
  const w = room.width * 2, { canvas, ctx } = makeCanvas(w, 2);
  for (const isSouth of [false, true]) {
    const y = isSouth ? 0 : 1;
    for (const r of wallRuns(room, isSouth)) { ctx.fillStyle = r.kind === 'tangga' ? '#6d7488' : r.kind === 'jendela' ? '#4a5876' : '#8d8778'; ctx.fillRect(r.x0 * 2, y, (r.x1 - r.x0) * 2, 1); }
    for (const p of room.props) {
      if ((p.rect.z0 < 7) === isSouth) continue;
      if (p.kind === 'toko') ctx.fillStyle = SHOPS[p.seed % SHOPS.length]!.light;
      else if (p.kind === 'mesin-minuman') ctx.fillStyle = '#eaf6ff'; else continue;
      ctx.fillRect(p.rect.x0 * 2, y, (p.rect.x1 - p.rect.x0) * 2, 1);
    }
  }
  return toTexture(canvas);
}
