import type { Kind } from '../../types.ts';
import type { Mesher, Paint, V3 } from './builder.ts';

export const HALF = 1.45, SHOULDER = 2.4, ROOF = 2.9, CAB = 1.5;
const COLS = [-1, -0.97, -0.9, -0.78, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.78, 0.9, 0.97, 1] as const;

/** Tinggi atap di posisi x: bahu melengkung lalu hampir datar. */
export function roofY(x: number): number {
  const t = Math.min(1, Math.abs(x) / HALF);
  return SHOULDER + (ROOF - SHOULDER) * Math.pow(1 - Math.pow(t, 3.2), 0.6);
}
/** Kedalaman muka kereta: jarak dari ujung gerbong ke permukaan. */
function depth(kind: Kind, u: number, y: number): number {
  const a = Math.abs(u);
  if (kind === 'lokal') return 0.08 + 0.3 * Math.pow(a, 7) + Math.max(0, y - 0.95) * 0.13 + Math.max(0, y - 2.25) * 0.35;
  return 0.02 + 0.5 * Math.pow(a, 2.6) + 0.36 * Math.pow(Math.max(0, y - 0.55), 1.15) + Math.max(0, 0.2 - y) * 0.32;
}
/** Titik di muka kereta (ujung z = 0), u -1..1 melintang, y tinggi. Baris teratas mengikuti lengkung atap. */
export function facePoint(kind: Kind, u: number, y: number, lift = 0): V3 {
  const x = u * HALF, top = roofY(x);
  const yy = y > 2.15 ? 2.15 + ((y - 2.15) / (ROOF - 2.15)) * (top - 2.15) : y;
  return [x * (1 + lift * 0.2), yy, depth(kind, u, yy) - lift];
}
export function sideEdge(kind: Kind, y: number): number { return facePoint(kind, 1, Math.min(y, SHOULDER))[2]; }
export function roofEdge(kind: Kind, x: number): number { return facePoint(kind, x / HALF, ROOF)[2]; }

const GLASS: Paint = { color: 0x10182a, gain: 1 }, BLACK: Paint = { color: 0x14171f }, SILVER: Paint = { color: 0xccd4db }, WHITE: Paint = { color: 0xf1f3f2 };
const LINE: Paint = { color: 0xffffff, tint: 1 }, SKIRT: Paint = { color: 0x343a45 }, SKY: Paint = { color: 0x3a5270 };

function lokalPaint(u: number, y: number): Paint {
  const a = Math.abs(u);
  if (y < -0.22) return SKIRT;
  if (y > 2.62) return SILVER;
  if (y > 0.98 && a < 0.9) return y < 2.1 && a > 0.12 ? (y > 1.75 ? SKY : GLASS) : BLACK; // dua kaca besar dengan tiang tengah
  if (y > 0.98) return LINE;
  if (y > 0.3 && y < 0.92) return a < 0.6 ? LINE : BLACK;
  return y < 0.3 ? LINE : SILVER;
}
function cepatPaint(u: number, y: number): Paint {
  const a = Math.abs(u);
  if (y < -0.22) return SKIRT;
  if (y > 0.92 && y < 2.62 && a < 0.9 - (y > 2.2 ? 0.12 : 0)) return y > 1.1 && y < 2.12 && a < 0.78 ? (y > 1.8 ? SKY : GLASS) : BLACK;
  if (y < 0.16) return LINE; // ujungnya naik jadi mata panah lewat chevron()
  return WHITE;
}

/** Muka 'cepat': batas warna terangkat di tengah membentuk mata panah. */
function chevron(kind: Kind, u: number, y: number): number {
  if (kind === 'lokal' || y <= -0.22 || y >= 0.92) return y;
  return y + 0.27 * Math.sin((Math.PI * (y + 0.22)) / 1.14) * Math.pow(1 - Math.abs(u), 1.2);
}

/** Muka kabin: permukaan lengkung berwarna per sel, sisi luar menghadap -z. */
export function buildFace(m: Mesher, kind: Kind): void {
  const rows = kind === 'lokal' ? [-0.95, -0.22, 0.08, 0.3, 0.6, 0.92, 0.98, 1.35, 1.75, 2.1, 2.15, 2.62, 2.8, ROOF]
    : [-0.95, -0.55, -0.22, 0, 0.16, 0.4, 0.66, 0.92, 1.1, 1.45, 1.8, 2.12, 2.2, 2.62, 2.8, ROOF];
  const paint = kind === 'lokal' ? lokalPaint : cepatPaint;
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < COLS.length; i++) {
    const y0 = rows[j]!, y1 = rows[j + 1]!, u0 = COLS[i]!, u1 = COLS[i + 1]!;
    const p = (u: number, y: number) => facePoint(kind, u, chevron(kind, u, y));
    m.quad(p(u1, y0), p(u0, y0), p(u0, y1), p(u1, y1), paint((u0 + u1) / 2, (y0 + y1) / 2));
  }
  trim(m, kind);
}

function trim(m: Mesher, kind: Kind): void {
  const patch = (u0: number, u1: number, y0: number, y1: number, paint: Paint) =>
    m.quad(facePoint(kind, u1, y0, 0.02), facePoint(kind, u0, y0, 0.02), facePoint(kind, u0, y1, 0.02), facePoint(kind, u1, y1, 0.02), paint);
  const lens: Paint = { color: 0xfdfbf0, glow: 0 };
  for (const s of [-1, 1]) {
    const [a, b] = kind === 'lokal' ? [0.64, 0.86] : [0.58, 0.8];
    const y = kind === 'lokal' ? 0.6 : 0.96;
    patch(Math.min(s * a, s * b), Math.max(s * a, s * b), y, y + (kind === 'lokal' ? 0.16 : 0.09), lens);
    const wiper = facePoint(kind, s * 0.2, 1.02, 0.04), tip = facePoint(kind, s * 0.5, 1.6, 0.04);
    m.tube(wiper, tip, 0.012, 3, { color: 0x05070b });
  }
  // perangkai dan pelat penyapu
  m.box(-0.22, 0.22, -0.72, -0.42, -0.12, 0.3, { color: 0x2a2f38 }).box(-1.1, 1.1, -1.02, -0.78, 0.12, 0.2, { color: 0x4a505c });
}
