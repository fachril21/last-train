import * as THREE from 'three';
import { mulberry32 } from '../../core/rng.ts';
import { POLOS, type Sel } from './luar-atlas.ts';

export type Titik = readonly [number, number, number];
const TAU = Math.PI * 2, UKUR = 11, REDAM = 0.3, GELAP = 0.66; // per titik: letak 3, normal 3, uv 2, warna 3
const WARNA = new Map<string, THREE.Color>();
/** Kota lebih kusam dan gelap daripada stasiun, supaya papan dan tokoh menonjol di depannya. */
function warnaOf(w: string): THREE.Color {
  const ada = WARNA.get(w); if (ada) return ada;
  const c = new THREE.Color(w), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.lerp(new THREE.Color(l, l, l), REDAM).multiplyScalar(GELAP); WARNA.set(w, c); return c;
}

/** Seluruh kota jadi satu mesh. `Tukang` membuat satu Mesh per balok, terlalu lambat untuk ribuan balok dalam 60 ms. */
export class Juru {
  readonly rng: () => number;
  private data = new Float32Array(UKUR * 60000); private n = 0; private readonly idx: number[] = [];
  private ox = 0; private oy = 0; private oz = 0; private s = 0; private c = 1;
  constructor(benih: number) { this.rng = mulberry32(benih); }

  /** Merakit di sumbu sendiri: +z = depan. Bisa bersarang. */
  di(x: number, y: number, z: number, ry: number, isi: () => void): void {
    const lama = [this.ox, this.oy, this.oz, this.s, this.c] as const, [a, , b] = this.titik(x, y, z), s = Math.sin(ry), c = Math.cos(ry);
    this.ox = a; this.oy += y; this.oz = b; [this.s, this.c] = [this.s * c + this.c * s, this.c * c - this.s * s];
    isi(); [this.ox, this.oy, this.oz, this.s, this.c] = lama;
  }
  private titik(x: number, y: number, z: number): Titik { return [this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c]; }
  private taruh(px: number, py: number, pz: number, nx: number, ny: number, nz: number, u: number, v: number, w: THREE.Color): void {
    let i = this.n++ * UKUR; if (i + UKUR > this.data.length) { const lama = this.data; this.data = new Float32Array(lama.length * 2); this.data.set(lama); }
    const d = this.data, { s, c } = this; d[i++] = this.ox + px * c + pz * s; d[i++] = this.oy + py; d[i++] = this.oz - px * s + pz * c; d[i++] = nx * c + nz * s; d[i++] = ny; d[i++] = nz * c - nx * s; d[i++] = u; d[i++] = v; d[i++] = w.r; d[i++] = w.g; d[i] = w.b;
  }
  /** Titik berlawanan arah jarum jam dari kiri bawah. */
  segi(a: Titik, b: Titik, c: Titik, d: Titik, warna: string, sel: Sel = POLOS): void {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2]; let x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx; const l = Math.hypot(x, y, z) || 1, w = warnaOf(warna), i = this.n; x /= l; y /= l; z /= l;
    this.taruh(a[0], a[1], a[2], x, y, z, sel.u0, sel.v0, w); this.taruh(b[0], b[1], b[2], x, y, z, sel.u1, sel.v0, w); this.taruh(c[0], c[1], c[2], x, y, z, sel.u1, sel.v1, w); this.taruh(d[0], d[1], d[2], x, y, z, sel.u0, sel.v1, w); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Bidang tegak menghadap +z, kiri bawah di (x, y). */
  muka(x: number, y: number, z: number, w: number, h: number, warna: string, sel?: Sel): void { this.segi([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], warna, sel); }
  lantai(x0: number, z0: number, x1: number, z1: number, y: number, warna: string, sel?: Sel): void { this.segi([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], warna, sel); }
  /** (x, z) tengah, y alas. Sisi bawah hanya digambar kalau diminta; `tempel` = sisi belakangnya menempel dinding. */
  balok(w: number, h: number, d: number, warna: string, x: number, y: number, z: number, bawah = false, tempel = false): void {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h;
    this.muka(a, y, f, w, h, warna); if (!tempel) this.segi([b, y, e], [a, y, e], [a, t, e], [b, t, e], warna); this.segi([b, y, f], [b, y, e], [b, t, e], [b, t, f], warna); this.segi([a, y, e], [a, y, f], [a, t, f], [a, t, e], warna); this.lantai(a, e, b, f, t, warna);
    if (bawah) this.segi([a, y, e], [b, y, e], [b, y, f], [a, y, f], warna);
  }
  tabung(r: number, h: number, warna: string, x: number, y: number, z: number, atas = r, n = 7): void {
    const w = warnaOf(warna), i = this.n, u = POLOS.u0, v = POLOS.v0, miring = (r - atas) / h;
    for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, s = Math.sin(a), c = Math.cos(a); for (const [q, t] of [[r, 0], [atas, h]] as const) this.taruh(x + s * q, y + t, z + c * q, s, miring, c, u, v, w); }
    for (let k = 0; k < n; k++) { const a = i + k * 2; this.idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    if (atas < 0.03) return;
    const p = this.n; for (let k = 0; k < n; k++) this.taruh(x + Math.sin((k / n) * TAU) * atas, y + h, z + Math.cos((k / n) * TAU) * atas, 0, 1, 0, u, v, w); for (let k = 1; k < n - 1; k++) this.idx.push(p, p + k, p + k + 1);
  }
  /** Gumpalan daun atau lampion. */
  bola(r: number, warna: string, x: number, y: number, z: number, pipih = 1, sel: Sel = POLOS, n = 8): void {
    const w = warnaOf(warna), i = this.n, m = n / 2;
    for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const b = (j / m) * Math.PI, a = (k / n) * TAU, p = Math.sin(b) * Math.sin(a), q = -Math.cos(b), t = Math.sin(b) * Math.cos(a); this.taruh(x + p * r, y + q * r * pipih, z + t * r, p, q, t, sel.u0 + (sel.u1 - sel.u0) * (k / n), sel.v0 + (sel.v1 - sel.v0) * (j / m), w); }
    for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const a = i + j * (n + 1) + k, b = a + n + 1; this.idx.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  /** Kabel: prisma segitiga yang melendut. */
  kabel(a: Titik, b: Titik, lendut: number, r = 0.022, n = 6): void {
    const w = warnaOf('#26242b'), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / l, sz = (b[0] - a[0]) / l, i = this.n, u = POLOS.u0, v = POLOS.v0;
    for (let k = 0; k <= n; k++) { const t = k / n, y = a[1] + (b[1] - a[1]) * t - lendut * 4 * t * (1 - t), x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; for (const [p, q] of [[1, -0.6], [-1, -0.6], [0, 1]] as const) this.taruh(x + sx * p * r, y + q * r, z + sz * p * r, sx * p, q, sz * p, u, v, w); }
    for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) { const p = i + k * 3 + e, q = i + k * 3 + ((e + 1) % 3); this.idx.push(p, p + 3, q + 3, p, q + 3, q); }
  }
  bentuk(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(this.data.slice(0, this.n * UKUR), UKUR); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    for (const [nama, besar, mulai] of [['position', 3, 0], ['normal', 3, 3], ['uv', 2, 6], ['color', 3, 8]] as const) g.setAttribute(nama, new THREE.InterleavedBufferAttribute(b, besar, mulai));
    return g;
  }
}
