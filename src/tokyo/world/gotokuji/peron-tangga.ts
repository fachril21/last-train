import * as THREE from 'three';
import type { Platform } from '../../types.ts';
import { ABU, HIJAU, HIJAU_MUDA, HIJAU_TUA, HITAM, KREM, KUNING, PUTIH, Tukang, gabung, polos } from '../../seni/alat.ts';
import { jendela, lampuTL } from '../../seni/bagian.ts';
import { kotakLampu } from '../../seni/papan.ts';
import { ALAS_REL, ATAP, BETON, BUKAAN, HURUF, PEMANDU, POSTER, SENG, type Letak, UBIN, UBIN_HIJAU, deret, rakit, serong, ulangi } from './peron-alat.ts';

const PER_METER = 5.6; // anak tangga per meter naik; garis `heightAt` lewat tepat di tengah tiap pijakan

/** Lorong tangga: anak tangga, dinding ubin, pegangan dua tinggi, plafon miring, dan lampu. */
function lorong(t: Tukang, p: Platform): void {
  const { x0, x1, z0, z1 } = p.stair, cx = (x0 + x1) / 2, w = x1 - x0, run = z1 - z0, zm = (z0 + z1) / 2, k = p.y / run, tengah = -p.y / 2;
  const miring = (lebar: number, tinggi: number, m: Parameters<Tukang['balok']>[3], x: number, y: number) => serong(t.balok(lebar, tinggi, run, m, x, tengah + y, zm, 1), k);
  miring(w + 0.4, 0.5, BETON, cx, -0.6); miring(w + 0.4, 0.16, polos('#d9d4c8'), cx, BUKAAN); for (const u of [-1.35, 0, 1.35]) miring(0.05, 0.03, KREM, cx + u, BUKAAN - 0.03);
  for (const [x, s] of [[x0, -1], [x1, 1]] as const) {
    miring(0.2, BUKAAN + 0.7, UBIN, x + s * 0.1, -0.6); miring(0.03, 1.15, UBIN_HIJAU, x - s * 0.005, -0.12); miring(0.05, 0.05, HIJAU_TUA, x - s * 0.01, 1.03); miring(0.05, 0.14, polos('#5a5f60'), x - s * 0.012, -0.05);
    miring(0.06, 0.14, HIJAU, x - s * 0.01, BUKAAN - 0.14);
    for (const h of [0.62, 0.86]) t.pipa([x - s * 0.08, h - p.y, z1], [x - s * 0.08, h, z0], 0.024, ABU);
    for (const d of deret(0.8, run - 0.4, 1.75)) t.balok(0.07, 0.29, 0.02, ABU, x - s * 0.045, d * k - p.y + 0.58, z1 - d);
  }
  for (const d of deret(1.75, run - 1, 3.5)) {
    const y = d * k - p.y; t.rakit(cx, y + BUKAAN - 0.19, z1 - d, 0, () => { for (const s of [-1, 1]) t.rakit(s * 0.85, 0, 0, 0, () => lampuTL(t, 1.5)); }).rotation.x = Math.atan(k);
    t.balok(w, 0.12, 0.1, HIJAU, cx, y + BUKAAN + 0.62, z1 - d - 1.75);
  }
  [3.2, 6.7, 10.2].forEach((d, i) => { for (const s of [-1, 1] as const) t.rakit(s < 0 ? x0 + 0.05 : x1 - 0.05, d * k - p.y + 1.92, z1 - d, -s * Math.PI / 2, () => kotakLampu(t, 0.8, 1.1, 0.05, POSTER[(i * 3 + (s > 0 ? 1 : 0)) % 8]!, false, polos('#6a6870'))); });
}
/** Rumah tangga di peron: muka berubin menghadap peron, jendela ke arah rel, dan atap yang menyambung atap peron. */
function rumah(t: Tukang, p: Platform): void {
  const { x0, x1 } = p.area, { x0: a, x1: b, z0, z1 } = p.stair, cx = (x0 + x1) / 2, run = z1 - z0, zm = (z0 + z1) / 2;
  for (const [u, v, s] of [[x0, a, -1], [b, x1, 1]] as const) {
    const w = v - u, x = (u + v) / 2, luar = s < 0 ? x0 : x1; t.balok(w, ATAP, 0.2, UBIN, x, 0, z0 + 0.1, 1); t.balok(w, 0.16, 0.06, HIJAU_TUA, x, 0, z0 - 0.02); t.balok(w, 1.05, 0.02, UBIN_HIJAU, x, 0, z0 - 0.005, 1); t.balok(w, 0.05, 0.05, HIJAU_TUA, x, 1.05, z0 - 0.01);
    t.balok(0.2, ATAP - ALAS_REL, run, UBIN, luar - s * 0.1, ALAS_REL, zm, 1); t.balok(0.22, 0.95, run, UBIN_HIJAU, luar - s * 0.1, 0, zm, 1); t.balok(0.3, 0.1, run, KREM, luar - s * 0.1, 0.95, zm);
    for (const d of [2.4, 7, 11.6]) t.rakit(luar, 1.35, z0 + d, s * Math.PI / 2, () => jendela(t, { w: 2.2, h: 1.3, kaca: Math.round(d) % 8, kusen: HIJAU, kisi: 'tiga' }));
    for (const d of [0.12, 4.7, 9.3, run - 0.12]) t.balok(0.14, ATAP - ALAS_REL, 0.24, HIJAU, luar + s * 0.02, ALAS_REL, z0 + d);
    t.rakit(x, 1.74, z0 - 0.035, Math.PI, () => kotakLampu(t, 0.98, 1.36, 0.05, POSTER[s < 0 ? 4 : 7]!, false, polos('#6a6870')));
    t.balok(0.2, BUKAAN, 0.1, HIJAU, s < 0 ? a - 0.1 : b + 0.1, 0, z0 - 0.03); t.balok(0.3, 0.34, 0.12, HIJAU_TUA, s < 0 ? a - 0.15 : b + 0.15, 0, z0 - 0.03);
  }
  t.balok(b - a, ATAP - BUKAAN, 0.2, UBIN, cx, BUKAAN, z0 + 0.1, 1); t.balok(b - a + 0.4, 0.12, 0.1, HIJAU_MUDA, cx, BUKAAN, z0 - 0.03); t.balok(x1 - x0, 0.34, 0.12, HIJAU, cx, ATAP - 0.6, z0 - 0.02);
  t.balok(x1 - x0, ATAP - ALAS_REL + 1, 0.2, UBIN, cx, ALAS_REL - 1, z1 - 0.1, 1);
  t.balok(x1 - x0 + 0.5, 0.12, run + 0.3, SENG, cx, ATAP, zm + 0.15, 4); t.balok(x1 - x0 + 0.6, 0.22, 0.1, HIJAU_TUA, cx, ATAP - 0.06, z1 + 0.3);
}
function tanda(t: Tukang, p: Platform): void {
  const { x0, x1, z0 } = p.stair, cx = (x0 + x1) / 2;
  for (const x of [x0 - 1, x1 + 1]) t.rakit(x, 2.72, z0 - 0.05, Math.PI, () => kotakLampu(t, 1.2, 0.45, 0.06, HURUF.awas, false, HIJAU_TUA));
  t.balok(p.area.x1 - p.area.x0 - 1.7, 0.012, 0.4, PEMANDU, cx, 0, z0 - 0.75, 0.4).castShadow = false;
}

export function buatTangga(p: Platform): THREE.Group {
  const t = new Tukang(), { stair: s } = p, n = Math.round(p.y * PER_METER), run = (s.z1 - s.z0) / n, naik = p.y / n, w = s.x1 - s.x0, hasil = new THREE.Group();
  lorong(t, p); rumah(t, p); tanda(t, p);
  const anak = Array.from({ length: n }, (_, i): Letak => [(s.x0 + s.x1) / 2, (i + 0.5) * naik - p.y, s.z1 - (i + 0.5) * run]);
  hasil.add(gabung(t.group), ulangi(anak, rakit((u) => {
    u.balok(w, naik, run, polos('#c2bbb1'), 0, -naik, 0); u.balok(w - 0.1, naik - 0.03, 0.01, polos('#8f8a86'), 0, -naik, run / 2); u.balok(w, 0.022, 0.045, KUNING, 0, -0.02, run / 2 - 0.02); u.balok(w, 0.004, 0.03, HITAM, 0, 0, run / 2 - 0.075).castShadow = false; u.balok(0.09, 0.004, run - 0.12, PUTIH, 0, 0, -0.03).castShadow = false;
  })));
  return hasil;
}
