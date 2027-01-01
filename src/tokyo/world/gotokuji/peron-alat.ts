import * as THREE from 'three';
import { type Mat, Tukang, gabung, lukisan, nyala } from '../../seni/alat.ts';
import * as L from '../../seni/lukis.ts';
import { papanNamaStasiun, poster, tulisan } from '../../seni/papan.ts';

/** Ukuran peron, dilihat dari lantai peron (y 0 = lantai). Rel dan kabel sama dengan stasiun lain, supaya kereta pas. */
export const ALAS_REL = -1.2, TEBAL_JEMBATAN = 1.05, ATAP = 4.4, GANTUNG = 3.5, BUKAAN = 3; // GANTUNG: ujung atas tiang papan di `signList` dan `createBoards`

/** Ubin titik 40 cm: kuning dengan kubah kecil. */
const titik = L.kanvas(256, 256, 1, (c) => {
  L.isi(c, '#cfa63f', 0, 0, 256, 256); L.isi(c, '#a07f30', 0, 0, 256, 5); L.isi(c, '#a07f30', 0, 0, 5, 256);
  for (let i = 0; i < 25; i++) for (const [r, w, d] of [[17, '#a5822f', 3], [15, '#e2bd58', 0], [8, '#efd07a', -3]] as const) { c.fillStyle = w; c.beginPath(); c.arc(28 + (i % 5) * 50 + d, 28 + Math.floor(i / 5) * 50 + d, r, 0, 7); c.fill(); }
});
const ubin = L.ubinDinding(), panel = L.panel();
export const LANTAI = lukisan(L.ubinPeron(), '#dcd9d8'), BETON = lukisan(panel, '#a39c98'), SENG = lukisan(panel, '#8a8a8c'), UBIN = lukisan(ubin, '#f0ece4'), UBIN_HIJAU = lukisan(ubin, '#86a596'), KERIKIL = lukisan(L.kerikil(), '#cfcaca'), PEMANDU = lukisan(titik), POSTER = Array.from({ length: 8 }, (_, i) => lukisan(poster(i)));
/** Semua tulisan dilukis saat berkas dimuat, bukan saat stasiun dirakit. NAMA: muka papan nama, lalu muka belakangnya. */
export const NAMA = [nyala(papanNamaStasiun(), 0.84), nyala(papanNamaStasiun(true), 0.84)] as const, HURUF = {
  awas: nyala(tulisan({ teks: '足もと注意', kecil: 'AWAS TANGGA', dasar: '#30504a', huruf: '#f0ece4', gaya: 'petunjuk' }, 512, 192), 0.84),
  kios: nyala(tulisan({ teks: 'まねき売店', kecil: 'KIOS MANEKI', dasar: '#30504a', huruf: '#f0ece4', gaya: 'petunjuk' }, 1024, 160), 0.86),
  larangan: nyala(tulisan({ teks: '立入禁止', kecil: 'BUKAN JALAN UMUM', dasar: '#e2bb4a', huruf: '#26202a', gaya: 'petunjuk' }, 512, 152), 0.8),
  gerbong: [1, 2, 3, 4].map((n) => nyala(tulisan({ teks: `${n}号車`, kecil: `GERBONG ${n}`, dasar: '#e8e2d4', huruf: '#b5342a' }, 384, 192), 0.7)),
};

export type Letak = readonly [x: number, y: number, z: number, ry?: number];
type Rakitan = readonly THREE.Mesh<THREE.BufferGeometry, Mat>[];
/** Rakitan yang tidak bergantung denah dibuat saat berkas dimuat, supaya merakit stasiun tidak tersendat. */
export function rakit(isi: (t: Tukang) => void): Rakitan { const t = new Tukang(); isi(t); return gabung(t.group).children as THREE.Mesh<THREE.BufferGeometry, Mat>[]; }
/** Satu rakitan digambar berkali-kali, satu panggilan gambar per bahan. */
export function ulangi(letak: readonly Letak[], isi: Rakitan): THREE.Group {
  const hasil = new THREE.Group(), m = new THREE.Matrix4();
  for (const x of isi) {
    const n = new THREE.InstancedMesh(x.geometry, x.material, letak.length);
    letak.forEach(([a, b, c, ry = 0], i) => n.setMatrixAt(i, m.makeRotationY(ry).setPosition(a, b, c)));
    n.castShadow = x.castShadow; n.receiveShadow = x.receiveShadow; n.renderOrder = x.renderOrder; hasil.add(n);
  }
  return hasil;
}
export const deret = (dari: number, sampai: number, sela: number): number[] => Array.from({ length: Math.floor((sampai - dari) / sela + 1.001) }, (_, i) => dari + i * sela);

/** Memiringkan balok lurus menjadi sejajar tangga: naik `tanjak` meter per meter ke arah -z. */
export function serong(x: THREE.Mesh, tanjak: number): THREE.Mesh {
  const p = x.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - p.getZ(i) * tanjak);
  x.geometry.computeVertexNormals(); return x;
}
