import * as THREE from 'three';
import type { Platform } from '../../types.ts';
import { BESI, HITAM, KREM, MERAH, PUTIH, Tukang, gabung, polos } from '../../seni/alat.ts';
import { kotakLampu } from '../../seni/papan.ts';
import type { BuatBagian } from './bagian.ts';
import { ALAS_REL, BETON, HURUF, LANTAI, type Letak, PEMANDU, deret, rakit, ulangi } from './peron-alat.ts';
import { buatAtap } from './peron-atap.ts';
import { buatIsi } from './peron-isi.ts';
import { buatRel } from './peron-rel.ts';
import { buatTangga } from './peron-tangga.ts';

const BIBIR = 0.4, DARI_ATAS = 34, DEKAT = 14, PERON_TERLIHAT = 4.7; // DARI_ATAS: tinggi kamera peta. PERON_TERLIHAT: di bawahnya isi peron tidak mungkin tampak dari aula

/** Tanda pintu, dilihat dari penumpang yang menghadap rel: tepi peron di z 0, rel di -z. */
function tandaPintu(t: Tukang): void {
  const tipis = (w: number, d: number, m: Parameters<Tukang['balok']>[3], x: number, z: number) => { t.balok(w, 0.006, d, m, x, 0, z).castShadow = false; };
  for (const s of [-1, 1]) { tipis(0.08, 1.5, PUTIH, s * 0.72, 2.15); tipis(0.08, 1.2, PUTIH, s * 1.24, 2); tipis(0.3, 0.12, KREM, s * 0.98, 2.96); tipis(0.12, 0.24, MERAH, s * 0.76, 0.52); }
  const panah = new THREE.Shape([new THREE.Vector2(-0.2, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0, 0.24)]);
  t.pasang(new THREE.ShapeGeometry(panah), polos('#5b8175'), [0, 0.007, 1.62], [-Math.PI / 2, 0, 0]).castShadow = false;
}
const PINTU = rakit(tandaPintu), BALOK = rakit((t) => { t.balok(BIBIR, 0.2, 0.985, polos('#b3aea8'), 0, -0.2, 0); });
function lantai(p: Platform): THREE.Group {
  const t = new Tukang(), { x0, x1, z0, z1 } = p.area, cx = (x0 + x1) / 2, len = z1 - z0, zm = (z0 + z1) / 2, hasil = new THREE.Group(), balok: Letak[] = [], pintu: Letak[] = [];
  t.balok(x1 - x0 - BIBIR * 2, 0.3, len, LANTAI, cx, -0.3, zm, 3);
  for (const s of [-1, 1] as const) {
    const x = s < 0 ? x0 : x1; for (const z of deret(z0 + 0.5, z1 - 0.4, 1)) balok.push([x - s * BIBIR / 2, 0, z]);
    t.balok(0.2, -ALAS_REL - 0.2, len, BETON, x - s * 0.22, ALAS_REL, zm, 4); t.balok(0.05, 0.07, len, HITAM, x - s * 0.02, -0.12, zm);
    t.balok(0.1, 0.006, len, PUTIH, x - s * 0.46, 0, zm).castShadow = false; t.balok(0.05, 0.006, len, MERAH, x - s * 0.16, 0, zm).castShadow = false;
    t.balok(0.4, 0.012, len - 1.1, PEMANDU, x - s * 0.95, 0, zm - 0.4, 0.4).castShadow = false; t.balok(0.05, 0.016, len - 1.1, polos('#e0bc58'), x - s * 1.2, 0, zm - 0.4).castShadow = false;
  }
  for (const r of p.tracks) r.doors.forEach((d, i) => {
    const tepi = r.side < 0 ? x0 : x1, ry = -r.side * Math.PI / 2, gerbong = Math.floor((i * 4) / r.doors.length); pintu.push([tepi, 0, d.z, ry]);
    t.rakit(tepi - r.side * 2.05, 0.008, d.z, ry, () => t.bidang(0.92, 0.46, HURUF.gerbong[gerbong]!, [0, 0, 0], [-Math.PI / 2, 0, 0]));
  });
  ujung(t, p);
  hasil.add(gabung(t.group), ulangi(balok, BALOK), ulangi(pintu, PINTU));
  return hasil;
}
/** Pagar dan larangan di ujung peron, menempel di batas jalan. */
function ujung(t: Tukang, p: Platform): void {
  const { x0, x1, z0 } = p.area, cx = (x0 + x1) / 2, z = z0 + 0.12, m = polos('#4b6d62'), w = x1 - x0 - 0.2;
  t.bergaris(() => {
    for (const y of [0.12, 0.62, 1.12]) t.balok(w, 0.05, 0.05, m, cx, y, z); for (const x of deret(x0 + 0.14, x1 - 0.13, 1.288)) t.balok(0.08, 1.2, 0.08, m, x, 0, z);
    t.rakit(cx, 1.56, z + 0.02, 0, () => { kotakLampu(t, 2.5, 0.74, 0.08, HURUF.larangan); for (const s of [-0.95, 0.95]) t.balok(0.06, 1.8, 0.06, BESI, s, -1.56, -0.06); });
  });
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.2) t.balok(0.022, 1, 0.022, m, x, 0.12, z);
  for (const s of [-1, 1]) t.rakit(cx + s * 3.7, 0, z, 0, () => { t.tabung(0.09, 0.3, polos('#43504f'), 0, 0, 0); t.tabung(0.05, 3.9, polos('#5b6a68'), 0, 0.3, 0, 0.04); t.balok(0.16, 0.08, 1.7, polos('#5b6a68'), 0, 4.2, 0.75); t.balok(0.12, 0.03, 0.8, PUTIH, 0, 4.17, 1.1); });
}

export const buatPeron: BuatBagian = (plan, aset) => {
  const p = plan.platforms[0]!, group = new THREE.Group(), isi = buatIsi(plan, p, aset), rakitan = [buatRel(p), lantai(p), buatTangga(p), isi.group], atap = buatAtap(plan, p), milik = [...rakitan, atap], { area: a } = p;
  group.position.y = p.y; group.add(...milik, isi.pinjaman);
  return {
    group,
    lihat({ kamera: c, dariAtas }) {
      const dx = Math.max(a.x0 - c.x, 0, c.x - a.x1), dz = Math.max(a.z0 - c.z, 0, c.z - a.z1);
      group.visible = !dariAtas || c.y > p.y / 2 + DARI_ATAS; // dari atas, rel layang akan menutupi pemain di aula
      atap.visible = !dariAtas; isi.group.visible = isi.pinjaman.visible = dariAtas || (c.y > PERON_TERLIHAT && Math.hypot(dx, dz) < DEKAT);
    },
    waktu: isi.waktu,
    dispose() { group.removeFromParent(); for (const g of milik) g.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); if (x instanceof THREE.InstancedMesh) x.dispose(); }); },
  };
};
