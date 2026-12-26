import type { Prop } from '../../types.ts';
import { mulberry32, type Rng } from '../../core/rng.ts';
import { type Batch, Frame, type Fx, type RGB, dim, frameOf, rgb } from './batch.ts';
import { SHOPS, type Shop } from './art-shops.ts';
import { DARK, type Kit, LAMP, STEEL, staff } from './kit.ts';

const SNACKS = ['#e2553f', '#f2b134', '#3f9b62', '#3b7fc4', '#f0ede2', '#c95d9a', '#ee8a3c'].map(rgb);
const pick = (r: Rng): RGB => SNACKS[Math.floor(r() * SNACKS.length)]!;

/** Toko 5 x 2 m dengan bagian dalam sungguhan: dinding, rak, meja, barang, lampu, papan nama. */
export function shop(b: Batch, fx: Fx, k: Kit, p: Prop): void {
  const i = p.seed % SHOPS.length, s = SHOPS[i]!, f = frameOf(p), r = mulberry32(p.seed), color = rgb(s.color), light = rgb(s.light);
  shell(b, f, color, light);
  sideWalls(b, k, f, p, color);
  for (const [a, c] of [[0.16, 2.5], [2.5, 4.84]] as const) f.panel(b, a, c, 0.35, 2.55, 1.9, k.atlas.uv(`isi:${i}`), dim(light, 0.95), dim(light, 1.12));
  f.box(b, 0, 5, 2.55, 3.05, -0.12, 0.2, dim(color, 0.8), 0.9, true);
  f.panel(b, 0.05, 4.95, 2.6, 3.0, -0.13, undefined, dim(color, 0.95));
  f.panel(b, 1.35, 3.65, 2.59, 3.02, -0.135, k.atlas.uv(`toko:${i}`), [1.15, 1.15, 1.15]);
  furnish(b, f, s, r);
  if (s.noren) noren(b, f, color); else awning(b, f, color);
  // Papan tegak kecil di ujung, terbaca saat berjalan menyusuri aula.
  f.box(b, 4.86, 4.98, 1.7, 2.5, -0.62, -0.1, color, 0.9, true);
  f.box(b, 4.85, 4.99, 1.76, 2.44, -0.56, -0.16, dim(rgb(s.ink), 1.05), 1);
  const [cx, cz] = f.at(2.5, -0.9);
  fx.pool(cx, cz, 3.4, 2, 0, light, 0.2);
  fx.halo(f, 2.5, 2.8, -0.2, 3.2, 0.7, color, 0.35);
}

/** Toko yang tutup: pintu gulung dan papan nama yang padam. */
export function shutter(b: Batch, k: Kit, p: Prop): void {
  const i = p.seed % SHOPS.length, f = frameOf(p), color = rgb(SHOPS[i]!.color), metal = rgb('#a9adb0');
  sideWalls(b, k, f, p, color); f.box(b, 0, 5, 0, 2.6, 0.12, 1.95, dim(metal, 0.7));
  for (let y = 0.1; y < 2.5; y += 0.16) f.panel(b, 0.12, 4.88, y, y + 0.14, 0.1, undefined, dim(metal, 0.62), metal);
  f.box(b, 0, 5, 2.55, 3.05, -0.12, 0.2, dim(color, 0.5), 0.9, true); f.panel(b, 1.35, 3.65, 2.59, 3.02, -0.135, k.atlas.uv(`toko:${i}`), [0.5, 0.5, 0.5]);
}

/** Sisi luar toko: lis kayu, poster, lampu kecil, supaya bukan bidang polos. */
function sideWalls(b: Batch, k: Kit, f: Frame, p: Prop, color: RGB): void {
  for (const [u, s] of [[0, -1], [5, 1]] as const) {
    const [ox, oz] = f.at(u + s * 0.01, s < 0 ? 1.95 : 0), g = new Frame(ox, oz, s * f.rz, -s * f.rx);
    g.panel(b, 0, 1.95, 0, 0.8, 0, undefined, dim(k.wood, 0.35), dim(k.wood, 0.7)); g.panel(b, 0, 1.95, 0.8, 0.86, -0.01, undefined, k.accent);
    g.panel(b, 0, 1.95, 0.86, 2.6, 0, undefined, dim(rgb('#efe6d4'), 0.62), dim(rgb('#efe6d4'), 0.85));
    g.box(b, 0.5, 1.45, 1.05, 2.32, -0.05, 0, DARK); g.panel(b, 0.54, 1.41, 1.09, 2.28, -0.055, k.atlas.uv(`iklan:${(p.seed + u) % 8}`), [1.1, 1.1, 1.1]);
    g.panel(b, 0, 1.95, 2.42, 2.6, -0.005, undefined, dim(color, 0.8));
  }
}

function shell(b: Batch, f: Frame, color: RGB, light: RGB): void {
  f.floor(b, 0.1, 4.9, 0, 1.95, 0.02, dim(light, 0.55));
  f.panel(b, 0, 5, 0, 2.6, 1.95, undefined, dim(light, 0.5), light);
  f.box(b, 0, 0.12, 0, 2.6, 0, 1.95, dim(color, 0.75)); f.box(b, 4.88, 5, 0, 2.6, 0, 1.95, dim(color, 0.75));
  const [ax, az] = f.at(0.12, 0), [bx, bz] = f.at(4.88, 1.95);
  b.ceil(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), 2.55, dim(light, 0.85));
  for (const u of [0.9, 2.5, 4.1]) f.box(b, u - 0.35, u + 0.35, 2.48, 2.54, 0.5, 0.62, LAMP, 1, true);
}

function furnish(b: Batch, f: Frame, s: Shop, r: Rng): void {
  const wood = rgb(s.goods === 'rak' ? '#e8ecef' : '#9b6a3e');
  if (s.goods === 'ramen' || s.goods === 'kopi') {
    f.box(b, 0.5, 4.5, 0, 1.02, 0.45, 0.85, wood); f.box(b, 0.42, 4.58, 1.02, 1.08, 0.38, 0.92, dim(rgb('#5a3018'), 1.2));
    for (let u = 0.9; u < 4.4; u += 0.72) { const [x, z] = f.at(u, 0.16); b.cyl(x, z, 0.04, 0, 0.62, STEEL, 5); b.cyl(x, z, 0.17, 0.62, 0.7, rgb(s.color), 8); f.box(b, u - 0.1, u + 0.1, 1.08, 1.17, 0.5, 0.7, pick(r)); }
    for (const u of [1.3, 2.5, 3.7]) { const [x, z] = f.at(u, 0.6); b.cyl(x, z, 0.16, 1.98, 2.18, rgb('#ffb45a'), 8, 0.1, 1.2); f.box(b, u - 0.01, u + 0.01, 2.18, 2.55, 0.59, 0.61, DARK); }
    return;
  }
  f.box(b, 0.3, 1.45, 0, 0.95, 0.35, 0.85, wood); f.box(b, 0.95, 1.3, 0.95, 1.25, 0.45, 0.7, DARK); f.box(b, 0.98, 1.27, 1.0, 1.22, 0.71, 0.72, rgb('#6fd0ff'), 1);
  staff(b, f, 0.7, 1.15, rgb(s.color));
  for (const u0 of [1.8, 3.35]) {
    for (const [y, d] of [[0.3, 0.15], [0.62, 0.3], [0.94, 0.45]] as const) {
      f.box(b, u0, u0 + 1.3, y - 0.05, y, d, 0.95, wood);
      for (let u = u0 + 0.05; u < u0 + 1.2; u += 0.17) goods(b, f, s, r, u, y, d);
    }
    f.box(b, u0, u0 + 0.04, 0, 0.9, 0.2, 0.95, dim(wood, 0.8)); f.box(b, u0 + 1.26, u0 + 1.3, 0, 0.9, 0.2, 0.95, dim(wood, 0.8));
  }
}

function goods(b: Batch, f: Frame, s: Shop, r: Rng, u: number, y: number, d: number): void {
  const h = 0.1 + r() * 0.12;
  if (s.goods === 'bunga') {
    const [x, z] = f.at(u + 0.07, d + 0.12);
    b.cyl(x, z, 0.05, y, y + 0.12, rgb('#a9b4bd'), 5, 0.07); b.cyl(x, z, 0.1, y + 0.12, y + 0.2, rgb('#3f8a4a'), 5, 0.12); b.cyl(x, z, 0.12, y + 0.2, y + 0.32, pick(r), 6, 0.05);
    return;
  }
  const c = s.goods === 'roti' ? dim(rgb('#d9954a'), 0.8 + r() * 0.5) : pick(r);
  f.box(b, u, u + 0.13, y, y + (s.goods === 'roti' ? h * 0.6 : h), d + 0.03, d + 0.16, c);
}

function noren(b: Batch, f: Frame, color: RGB): void {
  f.box(b, 0.5, 4.5, 2.44, 2.48, -0.1, -0.06, rgb('#7a5230'));
  for (let i = 0; i < 6; i++) { const u = 0.56 + i * 0.66; f.panel(b, u, u + 0.6, 1.92, 2.45, -0.09 + (i % 2) * 0.02, undefined, dim(color, 0.8), color); if (i % 2) f.panel(b, u + 0.18, u + 0.42, 2.08, 2.32, -0.095, undefined, rgb('#f4ead2')); }
}
function awning(b: Batch, f: Frame, color: RGB): void {
  for (let i = 0; i < 12; i++) {
    const u = 0.1 + i * 0.4, [ax, az] = f.at(u, -0.6), [bx, bz] = f.at(u + 0.4, -0.6), [cx, cz] = f.at(u + 0.4, -0.02), [dx, dz] = f.at(u, -0.02), c = i % 2 ? rgb('#f6efe0') : color;
    b.quad([ax, 2.36, az, bx, 2.36, bz, cx, 2.6, cz, dx, 2.6, dz], dim(c, 0.85), c);
    f.panel(b, u, u + 0.4, 2.26, 2.36, -0.6, undefined, dim(c, 0.8));
  }
}
