import * as THREE from 'three';
import { HALL_DEPTH, type Platform } from '../../types.ts';
import { BESI, HITAM, KREM, Tukang, gabung, pijar, polos } from '../../seni/alat.ts';
import { kotakLampu } from '../../seni/papan.ts';
import { OUT_SURFACE } from '../station/tracks.ts';
import { ALAS_REL, BETON, KERIKIL, type Letak, NAMA, POSTER, TEBAL_JEMBATAN, deret, rakit, ulangi } from './peron-alat.ts';

const TEPI = 4.4, TIANG = 4, KABEL = 4.07, REL = 0.55, BAWAH = ALAS_REL - TEBAL_JEMBATAN, BAJA = polos('#6f7b80'), BIBIR = polos('#b3aea8'), PAGAR = polos('#5d7d73'); // TEPI, TIANG: jarak dari tepi peron

/** Jembatan rel: lantai beton berlubang di tempat tangga, tembok tepi, dan balas. */
function jembatan(t: Tukang, p: Platform, z0: number, z1: number): void {
  const { area: a, stair: s } = p, x0 = a.x0 - TEPI, x1 = a.x1 + TEPI, cx = (x0 + x1) / 2;
  const lantai = (u0: number, u1: number, v0: number, v1: number) => t.balok(u1 - u0, TEBAL_JEMBATAN, v1 - v0, BETON, (u0 + u1) / 2, BAWAH, (v0 + v1) / 2, 4);
  lantai(x0, x1, z0, s.z0); lantai(x0, x1, s.z1, z1); lantai(x0, a.x0, s.z0, s.z1); lantai(a.x1, x1, s.z0, s.z1);
  const zm = (z0 + z1) / 2, len = z1 - z0;
  for (const k of [-1, 1]) {
    const x = cx + k * (x1 - x0) / 2; t.balok(0.2, 0.1 - ALAS_REL, len, BETON, x - k * 0.1, ALAS_REL, zm, 4); t.balok(0.34, 0.09, len, BIBIR, x - k * 0.1, 0.1, zm);
    t.balok(0.14, 0.3, len, BIBIR, x + k * 0.05, BAWAH, zm); for (const h of [0.55, 0.95]) t.balok(0.05, 0.05, len, PAGAR, x - k * 0.1, h, zm);
    t.balok(0.42, 0.16, len, polos('#96918c'), x - k * 0.45, ALAS_REL, zm); // talang kabel di tepi
  }
  for (const r of p.tracks) {
    t.balok(3, 0.06, len, KERIKIL, r.x, ALAS_REL, zm); for (const k of [-1, 1]) { t.balok(0.11, 0.025, len, polos('#80685e'), r.x + k * REL, -1.13, zm); t.balok(0.025, 0.06, len, polos('#80685e'), r.x + k * REL, -1.12, zm); t.balok(0.065, 0.03, len, polos('#b9b6b4'), r.x + k * REL, -1.08, zm); }
    for (const h of [KABEL, KABEL + 0.75]) t.pipa([r.x, h, z0], [r.x, h, z1], 0.014, HITAM, 5);
  }
  for (const k of [-1, 1]) t.pipa([cx + k * (x1 - x0 - 1) / 2, 6.1, z0], [cx + k * (x1 - x0 - 1) / 2, 6.1, z1], 0.018, HITAM, 5);
}
/** Tiang listrik gerbang: dua kaki, balok rangka, dan gantungan kabel di atas tiap rel. */
function gerbangKabel(t: Tukang, p: Platform): void {
  const cx = (p.area.x0 + p.area.x1) / 2, h = (p.area.x1 - p.area.x0) / 2 + TIANG;
  for (const k of [-1, 1]) { t.balok(0.24, 7, 0.24, BAJA, k * h, ALAS_REL, 0); t.balok(0.44, 0.3, 0.44, polos('#8a8683'), k * h, ALAS_REL, 0); t.balok(0.5, 0.05, 0.05, KREM, k * (h + 0.1), 6.0, 0); t.tabung(0.05, 0.14, KREM, k * (h - 0.1), 5.98, 0, 0.05, 8); }
  for (const y of [5.05, 5.6]) t.balok(h * 2, 0.08, 0.1, BAJA, 0, y, 0);
  for (let i = 0; i < 16; i++) { const a = -h + (i * h) / 8, b = a + h / 8; t.pipa([a, i % 2 ? 5.6 : 5.1, 0], [b, i % 2 ? 5.1 : 5.6, 0], 0.025, BAJA, 5); }
  for (const r of p.tracks) { const x = r.x - cx; t.balok(0.05, 0.28, 0.05, BAJA, x, 4.8, 0); t.tabung(0.06, 0.16, polos('#8f5440'), x, 4.86, 0, 0.06, 8); t.pipa([x + r.side * 1.2, 5.05, 0], [x, KABEL + 0.03, 0], 0.02, BAJA, 5); t.pipa([x, KABEL, 0], [x, KABEL + 0.75, 0], 0.01, HITAM, 4); }
}
/** Lampu sinyal di ujung peron. */
function sinyal(t: Tukang, p: Platform): void {
  for (const r of p.tracks) t.rakit(r.x + r.side * 1.9, 0, p.area.z0 - 4, 0, () => {
    t.balok(0.12, 3.2, 0.12, BESI, 0, ALAS_REL, 0); t.balok(0.42, 1.1, 0.16, HITAM, 0, 1.5, 0);
    const warna = r.dir > 0 ? ['#4b2626', '#4c4326', '#5fd39a'] : ['#e0523f', '#4c4326', '#26443a'];
    warna.forEach((w, i) => { for (const k of [1, -1]) t.pasang(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16), pijar(w), [0, 2.36 - i * 0.32, k * 0.085], [Math.PI / 2, 0, 0]); });
  });
}
/** Papan nama stasiun dan iklan di atas tembok seberang rel, menghadap peron. */
function papanSeberang(t: Tukang, p: Platform): void {
  for (const k of [-1, 1] as const) {
    const x = k < 0 ? p.area.x0 - TEPI + 0.1 : p.area.x1 + TEPI - 0.1, pasang = (z: number, w: number, h: number, isi: () => void) => t.rakit(x - k * 0.14, 0.62 + h / 2, z, -k * Math.PI / 2, () => { isi(); for (const s of [-1, 1]) t.balok(0.07, h + 0.75, 0.07, BESI, s * w * 0.36, -h / 2 - 0.65, -0.1); });
    for (const z of [-24, -49, -73]) pasang(z, 3, 0.94, () => kotakLampu(t, 3, 0.94, 0.12, NAMA[k < 0 ? 1 : 0], false, polos('#30504a')));
    for (const [i, z] of [-33.5, -40, -58, -64.5].entries()) for (const s of [0, 1]) pasang(z - s * 1.15, 1, 1.36, () => kotakLampu(t, 1, 1.36, 0.08, POSTER[(i * 2 + s + (k > 0 ? 3 : 0)) % 8]!, false, polos('#6a6870')));
  }
}
export function buatRel(p: Platform): THREE.Group {
  const t = new Tukang(), { z0: a, z1: b } = p.area, z0 = a - OUT_SURFACE, z1 = HALL_DEPTH + OUT_SURFACE, cx = (p.area.x0 + p.area.x1) / 2, hasil = new THREE.Group();
  jembatan(t, p, z0, z1); sinyal(t, p); papanSeberang(t, p);
  const bantalan = [...deret(a - 12, 8, 0.75), ...deret(z0 + 1, a - 13, 2.2), ...deret(10, z1 - 1, 2.2)].flatMap((z) => p.tracks.map((r): Letak => [r.x, 0, z]));
  // Tiang tidak boleh berdiri di aula atau di tangga.
  const bebas = (z: number, jarak: number) => z < b - jarak || z > HALL_DEPTH + jarak;
  hasil.add(gabung(t.group),
    ulangi(bantalan, rakit((u) => { u.balok(2.05, 0.07, 0.24, polos('#6d6765'), 0, -1.16, 0); for (const k of [-1, 1]) u.balok(0.26, 0.03, 0.13, BESI, k * REL, -1.09, 0); })),
    ulangi(deret(z0 + 4, z1, 20).filter((z) => bebas(z, 1)).map((z): Letak => [cx, 0, z]), rakit((u) => gerbangKabel(u, p))),
    ulangi(deret(z0 + 1, z1, 2).flatMap((z) => [p.area.x0 - TEPI + 0.1, p.area.x1 + TEPI - 0.1].map((x): Letak => [x, 0, z])), rakit((u) => { u.balok(0.07, 0.85, 0.07, PAGAR, 0, 0.18, 0); })),
    ulangi(deret(z0 + 6, z1, 14).filter((z) => bebas(z, 1.5)).map((z): Letak => [cx, 0, z]), rakit((u) => { u.balok(16.2, 0.7, 1.3, BETON, 0, BAWAH - 0.7, 0, 4); for (const k of [-1, 1]) { u.balok(1.1, p.y + BAWAH - 0.7, 1.1, BETON, k * 6.6, -p.y, 0, 4); u.balok(1.3, 0.35, 1.3, polos('#8a8683'), k * 6.6, -p.y, 0); } })));
  return hasil;
}
