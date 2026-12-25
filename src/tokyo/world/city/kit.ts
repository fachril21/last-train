import * as THREE from 'three';

type V3 = readonly [number, number, number];
export interface KitOptions { readonly glow?: number; readonly ry?: number; readonly shade?: number }
export interface Placement { readonly x?: number; readonly y?: number; readonly z?: number; readonly scale?: number; readonly ry?: number }

const rgbCache = new Map<number, V3>();
function rgb(hex: number): V3 {
  const known = rgbCache.get(hex);
  if (known) return known;
  const c = new THREE.Color(hex), v: V3 = [c.r, c.g, c.b];
  rgbCache.set(hex, v);
  return v;
}
const ICO = (() => {
  const p = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
  return Array.from({ length: p.count }, (_, i): V3 => [p.getX(i), p.getY(i), p.getZ(i)]);
})();

/** Perakit geometri datar: semua bentuk masuk satu buffer (posisi, normal, warna, pendar malam) = satu draw call. */
export class Kit {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly glow: number[] = [];
  private at = { x: 0, y: 0, z: 0, s: 1, c: 1, n: 0 };

  get triangles(): number { return this.glow.length / 3; }

  /** Jalankan fn dengan titik asal, skala, dan putaran sendiri (bisa bersarang). */
  place(p: Placement, fn: (kit: Kit) => void): void {
    const old = this.at, [x, y, z] = this.map(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    const c = Math.cos(p.ry ?? 0), n = Math.sin(p.ry ?? 0);
    this.at = { x, y, z, s: old.s * (p.scale ?? 1), c: old.c * c - old.n * n, n: old.n * c + old.c * n };
    fn(this);
    this.at = old;
  }

  private map(x: number, y: number, z: number): V3 {
    const { s, c, n } = this.at;
    return [this.at.x + (x * c + z * n) * s, this.at.y + y * s, this.at.z + (z * c - x * n) * s];
  }

  tri(a: V3, b: V3, c: V3, hex: number, glow = 0, tone: V3 = [1, 1, 1]): void {
    const p = this.map(...a), q = this.map(...b), r = this.map(...c), [cr, cg, cb] = rgb(hex);
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2]);
    for (const t of tone) { this.nor.push(nx / l, ny / l, nz / l); this.col.push(cr * t, cg * t, cb * t); this.glow.push(glow); }
  }

  /** Titik berlawanan arah jarum jam dilihat dari depan; lo/hi = terang sisi a-b dan c-d. */
  quad(a: V3, b: V3, c: V3, d: V3, hex: number, glow = 0, lo = 1, hi = 1): void {
    this.tri(a, b, c, hex, glow, [lo, lo, hi]);
    this.tri(a, c, d, hex, glow, [lo, hi, hi]);
  }

  /** Balok, y = alas. Sisi bawah digelapkan supaya terasa menempel di tanah. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, hex: number, o: KitOptions = {}): void {
    const a = w / 2, b = d / 2, lo = o.shade ?? 0.72, g = o.glow ?? 0;
    this.place({ x, y, z, ry: o.ry ?? 0 }, () => {
      this.quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b], hex, g, lo);
      this.quad([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b], hex, g, lo);
      this.quad([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b], hex, g, lo);
      this.quad([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b], hex, g, lo);
      this.quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b], hex, g);
    });
  }

  flat(x0: number, z0: number, x1: number, z1: number, y: number, hex: number, glow = 0): void {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], hex, glow);
  }

  /** Tabung/kerucut n sisi; sx/sz melonjongkan. */
  tube(x: number, y: number, z: number, r0: number, r1: number, h: number, n: number, hex: number, o: KitOptions & { sz?: number; open?: boolean } = {}): void {
    const g = o.glow ?? 0, lo = o.shade ?? 0.78, sz = o.sz ?? 1;
    const at = (i: number, r: number, yy: number): V3 => { const t = (i / n) * Math.PI * 2; return [x + Math.sin(t) * r, yy, z + Math.cos(t) * r * sz]; };
    for (let i = 0; i < n; i++) {
      if (r1 > 0) this.quad(at(i, r0, y), at(i + 1, r0, y), at(i + 1, r1, y + h), at(i, r1, y + h), hex, g, lo);
      else this.tri(at(i, r0, y), at(i + 1, r0, y), [x, y + h, z], hex, g, [lo, lo, 1]);
      if (r1 > 0 && !o.open) this.tri([x, y + h, z], at(i, r1, y + h), at(i + 1, r1, y + h), hex, g);
    }
  }

  beam(a: V3, b: V3, t: number, hex: number, glow = 0): void {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3(0, 1, 0).cross(d);
    if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
    u.normalize().multiplyScalar(t / 2);
    const v = d.clone().cross(u);
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector3().addScaledVector(u, i!).addScaledVector(v, j!));
    const on = (p: V3, q: THREE.Vector3): V3 => [p[0] + q.x, p[1] + q.y, p[2] + q.z];
    for (let i = 0; i < 4; i++) { const p = c[i]!, q = c[(i + 1) % 4]!; this.quad(on(a, p), on(a, q), on(b, q), on(b, p), hex, glow); }
  }

  blob(x: number, y: number, z: number, r: number, ry: number, hex: number, glow = 0): void {
    const tone = (v: V3) => 0.78 + v[1] * 0.3, at = (v: V3): V3 => [x + v[0] * r, y + v[1] * ry, z + v[2] * r];
    for (let i = 0; i < ICO.length; i += 3) {
      const a = ICO[i]!, b = ICO[i + 1]!, c = ICO[i + 2]!;
      this.tri(at(a), at(b), at(c), hex, glow, [tone(a), tone(b), tone(c)]);
    }
  }

  /** Atap limas/perisai; ridge = panjang bubungan sepanjang x. */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, ridge: number, hex: number, glow = 0): void {
    const a = w / 2, b = d / 2, r = ridge / 2, p: V3 = [x - r, y + h, z], q: V3 = [x + r, y + h, z];
    const A: V3 = [x - a, y, z + b], B: V3 = [x + a, y, z + b], C: V3 = [x + a, y, z - b], D: V3 = [x - a, y, z - b];
    this.quad(A, B, q, p, hex, glow, 0.8); this.quad(C, D, p, q, hex, glow, 0.8);
    this.tri(B, C, q, hex, glow, [0.8, 0.8, 1]); this.tri(D, A, p, hex, glow, [0.8, 0.8, 1]);
    this.quad(D, C, B, A, hex, glow, 0.5, 0.5);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    return g;
  }
}
