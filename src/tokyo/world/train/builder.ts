import * as THREE from 'three';
import { TRAIN_LENGTH } from '../../types.ts';

export type V3 = readonly [number, number, number];
/** tint: 1 = dikali warna jalur; glow: 1 = tidak terpengaruh matahari (interior yang diterangi lampu sendiri). */
export interface Paint { readonly color: number; readonly tint?: number; readonly glow?: number; readonly gain?: number }

export const sharedColor = new THREE.Color();
const LAMP_Y = 2.42;

/** Cahaya palsu interior: lampu di plafon, sudut lantai dan dinding lebih gelap. */
function interiorLight(p: V3, ny: number): number {
  const facing = ny > 0.5 ? 1 : ny < -0.5 ? 0.62 : 0.86;
  const height = 0.66 + 0.34 * Math.min(1, Math.max(0, p[1] / LAMP_Y));
  const corner = 1 - 0.3 * Math.max(0, (Math.abs(p[0]) - 0.75) / 0.6) * (p[1] < 0.5 ? 1 : 0.25);
  return facing * height * corner;
}
/** Bayangan kontak palsu eksterior: makin ke bawah makin gelap. */
function exteriorLight(p: V3): number {
  return p[1] > 0.9 ? 1 : p[1] > -0.3 ? 0.86 + 0.14 * ((p[1] + 0.3) / 1.2) : 0.6 + 0.26 * Math.max(0, (p[1] + 1.2) / 0.9);
}

/** Pengumpul segi empat berwarna menjadi satu geometri. Urutan titik berlawanan jarum jam dari sisi yang terlihat. */
export class Mesher {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly mix: number[] = [];
  private readonly uv: number[] = [];
  private readonly idx: number[] = [];
  private turned = false;
  private originZ = 0;

  /** baked false: warna mentah, pencahayaan dihitung shader sendiri. */
  constructor(private readonly baked = true) {}

  /** Geser semua titik berikutnya sepanjang z. */
  at(z: number): this { this.originZ = z; return this; }
  /** Putar 180 derajat terhadap tengah kereta, untuk ujung belakang. */
  turn(on: boolean): this { this.turned = on; return this; }

  private place(p: V3): V3 {
    const z = p[2] + this.originZ;
    return this.turned ? [-p[0], p[1], TRAIN_LENGTH - z] : [p[0], p[1], z];
  }

  quad(a: V3, b: V3, c: V3, d: V3, paint: Paint, uv: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1]): this {
    const points = [a, b, c, d].map((p) => this.place(p));
    const [p0, p1, p2, p3] = points as [V3, V3, V3, V3];
    // diagonal dipakai supaya segi empat yang meruncing tetap punya normal
    const u: V3 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], v: V3 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
    const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1, base = this.pos.length / 3, glow = paint.glow ?? 0;
    const c3 = sharedColor.set(paint.color);
    points.forEach((p, i) => {
      const light = (!this.baked ? 1 : glow > 0.5 ? interiorLight(p, n[1] / len) : exteriorLight(p)) * (paint.gain ?? 1);
      this.pos.push(...p); this.nor.push(n[0] / len, n[1] / len, n[2] / len);
      this.col.push(c3.r * light, c3.g * light, c3.b * light);
      this.mix.push(paint.tint ?? 0, glow); this.uv.push(uv[i * 2] ?? 0, uv[i * 2 + 1] ?? 0);
    });
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }

  /** Kotak; faces memilih sisi: x X y Y z Z (huruf kecil = sisi minimum). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint, faces = 'xXyYzZ'): this {
    if (faces.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], paint);
    if (faces.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], paint);
    if (faces.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], paint);
    if (faces.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], paint);
    if (faces.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], paint);
    if (faces.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], paint);
    return this;
  }

  /** Batang bulat antara dua titik; r1 untuk ujung kedua yang berbeda tebal. */
  tube(a: V3, b: V3, r: number, sides: number, paint: Paint, r1 = r, caps = false): this {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const e1 = new THREE.Vector3(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
    const e2 = dir.clone().cross(e1);
    const ring = (o: V3, rad: number, i: number): V3 => {
      const t = (i / sides) * Math.PI * 2, c = Math.cos(t) * rad, s = Math.sin(t) * rad;
      return [o[0] + e1.x * c + e2.x * s, o[1] + e1.y * c + e2.y * s, o[2] + e1.z * c + e2.z * s];
    };
    for (let i = 0; i < sides; i++) {
      this.quad(ring(a, r, i), ring(a, r, i + 1), ring(b, r1, i + 1), ring(b, r1, i), paint);
      if (caps) this.quad(b, ring(b, r1, i), ring(b, r1, i + 1), b, paint).quad(a, ring(a, r, i + 1), ring(a, r, i), a, paint);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const add = (name: string, data: readonly number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(data as number[], size));
    add('position', this.pos, 3); add('normal', this.nor, 3); add('color', this.col, 3); add('aMix', this.mix, 2); add('uv', this.uv, 2);
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

export interface Hole { readonly z0: number; readonly z1: number; readonly y0: number; readonly y1: number }
/** Dinding memanjang z di x tetap, dipotong lubang jendela/pintu; warna ditentukan per baris y. */
export function wall(m: Mesher, x: number, out: 1 | -1, zs: readonly [number, number], rows: readonly number[], holes: readonly Hole[], paintAt: (y: number, z: number) => Paint | null): void {
  const sorted = (list: number[], lo: number, hi: number) => [...new Set(list)].filter((v) => v >= lo && v <= hi).sort((a, b) => a - b);
  const yLo = rows[0] ?? 0, yHi = rows[rows.length - 1] ?? 0;
  const zb = sorted([...zs, ...holes.flatMap((h) => [h.z0, h.z1])], zs[0], zs[1]);
  const yb = sorted([...rows, ...holes.flatMap((h) => [h.y0, h.y1])], yLo, yHi);
  for (let i = 0; i + 1 < zb.length; i++) for (let j = 0; j + 1 < yb.length; j++) {
    const z0 = zb[i]!, z1 = zb[i + 1]!, y0 = yb[j]!, y1 = yb[j + 1]!, zc = (z0 + z1) / 2, yc = (y0 + y1) / 2;
    if (holes.some((h) => zc > h.z0 && zc < h.z1 && yc > h.y0 && yc < h.y1)) continue;
    const paint = paintAt(yc, zc);
    if (!paint) continue;
    if (out > 0) m.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], paint);
    else m.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], paint);
  }
}
