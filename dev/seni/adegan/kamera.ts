import * as THREE from 'three';
import type { Balok } from './alat.ts';
import { MAKS_PUDAR, PUDAR } from './tembus.ts';

const JARAK = 3.9, TERDEKAT = 1.3, GESER = 0.28, TINGGI = 1.4; // meter; yang lebih rendah dari TINGGI tidak menutupi tokoh
/** Bagian ruas a-b (0..1) tempat ruas pertama kali masuk ke kotak, atau null. */
export function potongRuas(k: Balok, ax: number, az: number, bx: number, bz: number, longgar = 0): number | null {
  let masuk = 0, keluar = 1;
  for (const [a, d, lo, hi] of [[ax, bx - ax, k.x0 - longgar, k.x1 + longgar], [az, bz - az, k.z0 - longgar, k.z1 + longgar]] as const) {
    if (Math.abs(d) < 1e-6) { if (a < lo || a > hi) return null; continue; }
    const p = (lo - a) / d, q = (hi - a) / d; masuk = Math.max(masuk, Math.min(p, q)); keluar = Math.min(keluar, Math.max(p, q));
  }
  return masuk <= keluar ? masuk : null;
}
const diLuar = (x: number, z: number) => x > 5.8 || z > 9.75 || z < -81 || x < (z > -15 ? -4.15 : -5.05);

export class KameraIkut {
  private jarak = JARAK;
  private readonly kadar = new Map<Balok, number>(); private readonly lihat = new THREE.Vector3(); private readonly tinggi: readonly Balok[];
  constructor(private readonly kamera: THREE.Camera, halangan: readonly Balok[]) { this.tinggi = halangan.filter((b) => (b.tinggi ?? 0) >= TINGGI); }

  ikuti(p: THREE.Vector3, yaw: number, pitch: number, dt: number): void {
    const dx = Math.sin(yaw), dz = Math.cos(yaw), ox = p.x + dz * GESER, oz = p.z - dx * GESER; let mau = JARAK;
    while (mau > TERDEKAT && diLuar(ox + dx * mau, oz + dz * mau)) mau -= 0.05;
    // Benda lebar menahan kamera. Kolom dan tiang tipis cukup dipudarkan, supaya kamera tidak maju-mundur tiap melewatinya.
    for (const b of this.tinggi) { if (Math.min(b.x1 - b.x0, b.z1 - b.z0) < 0.45) continue; const f = potongRuas(b, ox, oz, ox + dx * mau, oz + dz * mau, 0.12); if (f !== null) mau = Math.max(TERDEKAT, f * mau - 0.1); }
    this.jarak += (mau - this.jarak) * (1 - Math.exp(-(mau < this.jarak ? 16 : 3.5) * dt));
    const x = ox + dx * this.jarak, z = oz + dz * this.jarak;
    this.kamera.position.set(x, 1.62 + pitch * 2.4 + (JARAK - this.jarak) * 0.08, z); // makin dekat makin tinggi, supaya kepala tokoh tidak menutupi layar
    this.lihat.set(ox - dx * 6, 1.8 - pitch * 2.2 - (JARAK - this.jarak) * 0.09, oz - dz * 6); this.kamera.lookAt(this.lihat);
    this.pudarkan(p, x, z, dt);
  }
  /** Yang menempel di kamera hilang penuh, karena titiknya akan memenuhi layar. */
  private pudarkan(p: THREE.Vector3, x: number, z: number, dt: number): void {
    for (const b of this.tinggi) {
      const f = potongRuas(b, x, z, p.x, p.z, 0.32), dekat = f !== null && f * Math.hypot(x - p.x, z - p.z) < 1.2, lama = this.kadar.get(b) ?? 0, kini = lama + ((f === null ? 0 : dekat ? 1.02 : 0.8) - lama) * (1 - Math.exp(-11 * dt));
      if (kini > 0.02) this.kadar.set(b, kini); else this.kadar.delete(b);
    }
    const isi = [...this.kadar].sort((a, b) => b[1] - a[1]);
    for (let i = 0; i < MAKS_PUDAR; i++) { const b = isi[i]; PUDAR.uKadar.value[i] = b?.[1] ?? 0; if (b) PUDAR.uKotak.value[i]!.set(b[0].x0 - 0.14, b[0].x1 + 0.14, b[0].z0 - 0.14, b[0].z1 + 0.14); }
  }
}
