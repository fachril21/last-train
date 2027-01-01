import * as THREE from 'three';
import type { Platform, StationPlan } from '../../types.ts';
import { ABU, BESI, HIJAU, HIJAU_MUDA, HIJAU_TUA, HITAM, KREM, Tukang, gabung, polos } from '../../seni/alat.ts';
import { lampuTL } from '../../seni/bagian.ts';
import { signList } from '../station/papan.ts';
import { ATAP, GANTUNG, type Letak, SENG, deret, rakit, ulangi } from './peron-alat.ts';

const SELA = 4, SAMPAI = 60.5, SAYAP = 4.3, GELAGAR = 3.72, LISTRIK = [8, 30, 54]; // LISTRIK: jarak papan jadwal dari kaki tangga di `createBoards`

/** Satu petak atap: rusuk baja, gording, seng bergelombang, dan dua lampu. Petak bercelah meloloskan garis cahaya ke lantai. */
function petak(t: Tukang, celah: boolean): void {
  for (const s of [-1, 1] as const) {
    t.balok(SAYAP, 0.045, 0.2, HIJAU_MUDA, s * SAYAP / 2, 4.25, 0); t.balok(SAYAP, 0.045, 0.2, HIJAU_MUDA, s * SAYAP / 2, 4.05, 0); t.balok(SAYAP, 0.16, 0.05, HIJAU, s * SAYAP / 2, 4.09, 0);
    for (const a of [1.2, 2.4, 3.6]) t.balok(0.03, 0.16, 0.17, HIJAU_TUA, s * a, 4.09, 0);
    t.rakit(s * 2, 3.86, 0, 0, () => lampuTL(t, 1.8)); for (const a of [1.1, 2.7, 3.9]) t.balok(0.07, 0.1, SELA, HIJAU, s * a, 4.3, 0);
  }
  const d = celah ? 1.5 : SELA; t.balok(SAYAP * 2 + 0.15, 0.05, d, SENG, 0, ATAP + 0.04, 0, 4);
  for (let k = 0; k < Math.round(d / 0.4); k++) t.balok(SAYAP * 2 + 0.05, 0.04, 0.1, polos('#747579'), 0, ATAP, -d / 2 + 0.2 + k * 0.4);
  if (celah) for (const s of [-1, 1]) t.balok(SAYAP * 2, 0.16, 0.05, HIJAU_TUA, 0, ATAP - 0.06, s * 0.76);
  else t.balok(SAYAP * 2 + 0.05, 0.04, 0.2, polos('#747579'), 0, ATAP, SELA / 2); // menutup sambungan ke petak berikutnya, yang membocorkan garis cahaya
}
const RAPAT = rakit((t) => petak(t, false)), CELAH = rakit((t) => petak(t, true));
/** Batang gantung melintang di atas tiap papan, supaya papan tidak menggantung di udara. */
function gantungan(t: Tukang, plan: StationPlan, p: Platform): void {
  const cx = (p.area.x0 + p.area.x1) / 2, lebar = new Map<number, number>();
  for (const s of signList(plan)) if (s.at === 'peron' && s.platform === p) lebar.set(s.z, Math.max(lebar.get(s.z) ?? 0, Math.abs(s.x - cx) + s.w * 0.35 + 0.15));
  for (const s of LISTRIK) lebar.set(p.area.z1 - s, 3.3);
  for (const [z, w] of lebar) { t.balok(w * 2, 0.07, 0.09, HIJAU, cx, GANTUNG, z); for (const k of w > 2 ? [-3, -1.1, 1.1, 3] : [-0.6, 0.6]) t.balok(0.04, 4.3 - GANTUNG, 0.04, BESI, cx + k, GANTUNG, z); }
}
export function buatAtap(plan: StationPlan, p: Platform): THREE.Group {
  const t = new Tukang(), cx = (p.area.x0 + p.area.x1) / 2, z1 = p.area.z1, z0 = z1 - SAMPAI, zm = (z0 + z1) / 2, hasil = new THREE.Group();
  t.balok(0.05, 0.28, SAMPAI, HIJAU, cx, GELAGAR + 0.03, zm); for (const y of [GELAGAR, GELAGAR + 0.28]) t.balok(0.22, 0.04, SAMPAI, HIJAU_MUDA, cx, y, zm);
  for (const s of [-1, 1]) {
    t.balok(0.1, 0.34, SAMPAI, HIJAU, cx + s * SAYAP, 4.12, zm); t.balok(0.18, 0.05, SAMPAI, HIJAU_MUDA, cx + s * (SAYAP + 0.03), 4.46, zm); t.balok(0.16, 0.04, SAMPAI, HIJAU_TUA, cx + s * SAYAP, 4.1, zm);
    t.tanpaBayangan(() => t.pipa([cx + s * 0.45, 3.98, z0], [cx + s * 0.45, 3.98, z1], s < 0 ? 0.045 : 0.028, s < 0 ? KREM : HITAM)); // terlalu tipis untuk peta bayangan: jadinya garis putus
  }
  t.balok(0.26, 0.02, SAMPAI, ABU, cx + 3.35, 3.98, zm); for (const s of [-1, 1]) t.balok(0.02, 0.09, SAMPAI, KREM, cx + 3.35 + s * 0.13, 3.98, zm);
  for (const z of [z0, z1 - 0.12]) t.balok(SAYAP * 2, 0.36, 0.08, HIJAU_TUA, cx, 4.1, z);
  t.balok(SAYAP * 2 + 0.15, 0.05, 0.6, SENG, cx, ATAP + 0.04, z1 - 0.2, 4);
  gantungan(t, plan, p);
  const pusat = deret(0, SAMPAI - SELA - 0.4, SELA).map((d) => z1 - 0.5 - SELA / 2 - d), letak = (bercelah: boolean) => pusat.filter((_, i) => (i % 3 === 1) === bercelah).map((z): Letak => [cx, 0, z]);
  hasil.add(gabung(t.group), ulangi(letak(false), RAPAT), ulangi(letak(true), CELAH));
  return hasil;
}
