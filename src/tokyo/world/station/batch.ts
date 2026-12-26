import * as THREE from 'three';
import type { Prop } from '../../types.ts';

export type RGB = readonly [number, number, number];
export type UV = readonly [number, number, number, number]; // u0, v0 (bawah), u1, v1 (atas)

const cache = new Map<string, RGB>();
/** Hex sRGB ke warna linear untuk vertex color. */
export function rgb(hex: string): RGB {
  const hit = cache.get(hex);
  if (hit) return hit;
  const c = new THREE.Color(hex), out: RGB = [c.r, c.g, c.b];
  cache.set(hex, out);
  return out;
}
export const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const blend = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const WHITE: RGB = [1, 1, 1];

const SHADE = { top: 1, x: 0.86, z: 0.76, bottom: 0.5 };

/** Penampung geometri: semua quad jadi satu draw call. Cahaya dipanggang di vertex color, jadi tanpa normal. */
export class Batch {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly uvs: number[] = [];
  private readonly idx: number[] = [];
  private readonly white: UV;
  constructor(white: UV = [0, 0, 0, 0]) { this.white = white; }

  get empty(): boolean { return this.idx.length === 0; }

  /** Sudut: kiri-bawah, kanan-bawah, kanan-atas, kiri-atas dilihat dari depan. */
  quad(p: readonly number[], bottom: RGB, top: RGB = bottom, uv: UV = this.white): void {
    const n = this.pos.length / 3;
    for (let i = 0; i < 12; i++) this.pos.push(p[i]!);
    this.col.push(...bottom, ...bottom, ...top, ...top);
    this.uvs.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  /** Menghadap ke atas. c = sisi z1, far = sisi z0. */
  floor(x0: number, x1: number, z0: number, z1: number, y: number, c: RGB, uv?: UV, far: RGB = c): void {
    this.quad([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0], c, far, uv);
  }
  /** Menghadap ke bawah. c = sisi z0, far = sisi z1. */
  ceil(x0: number, x1: number, z0: number, z1: number, y: number, c: RGB, far: RGB = c, uv?: UV): void {
    this.quad([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], c, far, uv);
  }
  /** Kotak dengan sisi bawah digelapkan (ao) sebagai bayangan kontak palsu. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB, ao = 0.7, hasBottom = false): void {
    const isLamp = c[0] > 1, sx = isLamp ? c : dim(c, SHADE.x), sz = isLamp ? c : dim(c, SHADE.z);
    this.quad([x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], dim(sz, ao), sz);
    this.quad([x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], dim(sz, ao), sz);
    this.quad([x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], dim(sx, ao), sx);
    this.quad([x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], dim(sx, ao), sx);
    this.floor(x0, x1, z0, z1, y1, c);
    if (hasBottom) this.ceil(x0, x1, z0, z1, y0, isLamp ? c : dim(c, SHADE.bottom));
  }
  cyl(cx: number, cz: number, r: number, y0: number, y1: number, c: RGB, seg = 8, rTop = r, ao = 0.7): void {
    const pt = (i: number, rad: number): [number, number] => { const a = (i / seg) * Math.PI * 2; return [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad]; };
    for (let i = 0; i < seg; i++) {
      const [ax, az] = pt(i + 1, r), [bx, bz] = pt(i, r), [dx, dz] = pt(i + 1, rTop), [ex, ez] = pt(i, rTop);
      const k = 0.78 + 0.2 * Math.cos(((i + 0.5) / seg) * Math.PI * 2 - 0.8), s = dim(c, k);
      this.quad([ax, y0, az, bx, y0, bz, ex, y1, ez, dx, y1, dz], dim(s, ao), s);
      if (rTop > 0.02) this.quad([ex, y1, ez, cx, y1, cz, cx, y1, cz, dx, y1, dz], c);
    }
  }
  /** Batang miring di bidang yz (pegangan tangga). */
  slope(x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, h: number, c: RGB): void {
    const a = dim(c, 0.6);
    this.quad([x1, y0, z0, x1, y1, z1, x1, y1 + h, z1, x1, y0 + h, z0], a, c);
    this.quad([x1, y1, z1, x1, y0, z0, x1, y0 + h, z0, x1, y1 + h, z1], a, c);
    this.quad([x0, y0, z0, x0, y1, z1, x0, y1 + h, z1, x0, y0 + h, z0], a, c);
    this.quad([x0, y1, z1, x0, y0, z0, x0, y0 + h, z0, x0, y1 + h, z1], a, c);
    const top = [x0, y1 + h, z1, x1, y1 + h, z1, x1, y0 + h, z0, x0, y0 + h, z0];
    this.quad(z1 > z0 ? top : [x0, y0 + h, z0, x1, y0 + h, z0, x1, y1 + h, z1, x0, y1 + h, z1], c);
  }
  /** Stiker bulat di lantai; atas gambar menghadap ke arah z = dir. */
  disc(cx: number, cz: number, r: number, y: number, dir: 1 | -1, uv: UV): void {
    const um = (uv[0] + uv[2]) / 2, vm = (uv[1] + uv[3]) / 2, ur = (uv[2] - uv[0]) / 2, vr = (uv[3] - uv[1]) / 2, n = this.pos.length / 3, SEG = 24;
    this.pos.push(cx, y, cz); this.col.push(1, 1, 1); this.uvs.push(um, vm);
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      this.pos.push(cx - dir * c * r, y, cz + dir * s * r); this.col.push(1, 1, 1); this.uvs.push(um + c * ur * 0.98, vm + s * vr * 0.98);
      if (i > 0) this.idx.push(n, n + i, n + i + 1);
    }
  }
  build(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

/** Kerangka lokal sebuah muka: u ke kanan dilihat dari depan, d masuk ke belakang (negatif = menonjol ke depan). */
export class Frame {
  readonly ox: number; readonly oz: number; readonly rx: number; readonly rz: number;
  constructor(ox: number, oz: number, rx: number, rz: number) { this.ox = ox; this.oz = oz; this.rx = rx; this.rz = rz; }
  at(u: number, d: number): [number, number] { return [this.ox + this.rx * u + this.rz * d, this.oz + this.rz * u - this.rx * d]; }
  box(b: Batch, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, c: RGB, ao?: number, hasBottom?: boolean): void {
    const [ax, az] = this.at(u0, d0), [bx, bz] = this.at(u1, d1);
    b.box(Math.min(ax, bx), Math.max(ax, bx), y0, y1, Math.min(az, bz), Math.max(az, bz), c, ao, hasBottom);
  }
  panel(b: Batch, u0: number, u1: number, y0: number, y1: number, d: number, uv?: UV, bottom: RGB = WHITE, top: RGB = bottom): void {
    const [ax, az] = this.at(u0, d), [bx, bz] = this.at(u1, d);
    b.quad([ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az], bottom, top, uv);
  }
  floor(b: Batch, u0: number, u1: number, d0: number, d1: number, y: number, c: RGB, uv?: UV): void {
    const [ax, az] = this.at(u0, d0), [bx, bz] = this.at(u1, d0), [cx, cz] = this.at(u1, d1), [ex, ez] = this.at(u0, d1);
    b.quad([ax, y, az, bx, y, bz, cx, y, cz, ex, y, ez], c, c, uv);
  }
}

export function frameOf(prop: Pick<Prop, 'rect' | 'facing'>): Frame {
  const { x0, x1, z0, z1 } = prop.rect;
  switch (prop.facing) {
    case 'selatan': return new Frame(x0, z1, 1, 0);
    case 'utara': return new Frame(x1, z0, -1, 0);
    case 'timur': return new Frame(x1, z1, 0, -1);
    case 'barat': return new Frame(x0, z0, 0, 1);
  }
}

/** Bayangan lembut dan cahaya aditif dalam satu mesh (alpha premultiplied): alpha > 0 menggelapkan, rgb menerangi. */
export class Fx {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly uvs: number[] = [];
  private readonly idx: number[] = [];
  get empty(): boolean { return this.idx.length === 0; }
  private add(p: readonly number[], c: readonly number[]): void {
    const n = this.pos.length / 3;
    this.pos.push(...p);
    for (let i = 0; i < 4; i++) this.col.push(...c);
    this.uvs.push(-1, -1, 1, -1, 1, 1, -1, 1);
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  shadow(x0: number, x1: number, z0: number, z1: number, y: number, a = 0.5, grow = 0.45): void {
    const X0 = x0 - grow, X1 = x1 + grow, Z0 = z0 - grow, Z1 = z1 + grow, Y = y + 0.015;
    this.add([X0, Y, Z1, X1, Y, Z1, X1, Y, Z0, X0, Y, Z0], [0, 0, 0, a]);
  }
  pool(cx: number, cz: number, rx: number, rz: number, y: number, c: RGB, k: number): void {
    const Y = y + 0.022;
    this.add([cx - rx, Y, cz + rz, cx + rx, Y, cz + rz, cx + rx, Y, cz - rz, cx - rx, Y, cz - rz], [...dim(c, k), 0]);
  }
  halo(f: Frame, u: number, y: number, d: number, w: number, h: number, c: RGB, k: number): void {
    const [ax, az] = f.at(u - w, d), [bx, bz] = f.at(u + w, d);
    this.add([ax, y - h, az, bx, y - h, bz, bx, y + h, bz, ax, y + h, az], [...dim(c, k), 0]);
  }
  build(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.col, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.idx);
    const mesh = new THREE.Mesh(g, material);
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 3;
    return mesh;
  }
}
