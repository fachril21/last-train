import * as THREE from 'three';
import { ABU, BESI, HITAM, HIJAU, HIJAU_MUDA, HIJAU_TUA, KREM, KUNING, PUTIH, type Tukang, lukisan, nyala, polos } from './alat.ts';
import { balokI, kolom, lampuTL, simpul } from './bagian.ts';
import * as L from './lukis.ts';
import { kotakLampu, papanNamaStasiun, poster, tulisan } from './papan.ts';

/** Pemain melihat ke -z; kanan = +x. Aula z 10..-14, gerbang di -14, peron -16..-84. Satu satuan = satu meter. */
export const LEBAR = 4.6, GERBANG = -14;
export const KAYU = L.kayu(), PANEL = L.panel(), UBIN = L.ubinDinding();
const DEPAN = 10, PANJANG = DEPAN - GERBANG + 2;

/** Ubin pemandu 30 cm: batang memanjang di jalur, titik di persimpangan. */
export function ubinPemandu(t: Tukang, x: number, z0: number, z1: number, titik: boolean): void {
  const n = Math.round((z0 - z1) / 0.3), batang = polos('#e0bc58'), nat = polos('#9c7f35');
  t.balok(0.32, 0.012, z0 - z1, nat, x, 0, (z0 + z1) / 2).castShadow = false;
  for (let i = 0; i < n; i++) {
    const z = z0 - 0.15 - i * 0.3; t.balok(0.3, 0.018, 0.285, KUNING, x, 0, z).castShadow = false;
    if (titik) for (let k = 0; k < 16; k++) t.tabung(0.026, 0.008, batang, x - 0.105 + (k % 4) * 0.07, 0.018, z - 0.105 + Math.floor(k / 4) * 0.07, 0.018, 6).castShadow = false;
    else for (let k = 0; k < 4; k++) t.balok(0.026, 0.009, 0.24, batang, x - 0.1 + k * 0.067, 0.018, z).castShadow = false;
  }
}

function lantai(t: Tukang): void {
  const tengah = DEPAN - PANJANG / 2, bata = lukisan(L.bata(), '#efe8e6'), tepi = lukisan(L.batuTepi(), '#dedad8'), tutup = lukisan(L.tutupLubang());
  t.balok(5, 0.3, PANJANG, bata, 0, -0.3, tengah);
  for (const s of [-1, 1]) {
    t.balok(2.1, 0.3, PANJANG, tepi, s * 3.55, -0.3, tengah);
    for (let z = DEPAN - 0.5, i = 0; z > GERBANG - 2; z -= 1, i++) t.balok(0.2, 0.05, 0.985, polos(['#a8a097', '#aea69d', '#a39b92'][i % 3]!), s * 2.5, 0, z).castShadow = false;
    t.balok(0.24, 0.008, PANJANG, HITAM, s * 2.26, 0, tengah).castShadow = false;
  }
  // Saluran air: rangka dan jeruji besi di dalam dua sisi jalan bata.
  for (const x of [-2.26, 2.26]) for (let z = DEPAN - 0.4; z > GERBANG - 1.6; z -= 0.8) { for (const s of [-1, 1]) t.balok(0.02, 0.016, 0.78, ABU, x + s * 0.11, 0, z).castShadow = false; for (let k = 0; k < 9; k++) t.balok(0.2, 0.014, 0.036, ABU, x, 0, z - 0.34 + k * 0.085).castShadow = false; }
  ubinPemandu(t, -1.86, DEPAN - 1, GERBANG + 2.4, false); ubinPemandu(t, -1.86, GERBANG + 2.4, GERBANG + 1.5, true);
  for (const [x, z] of [[0.9, 1.7], [-0.5, -6.4]] as const) { t.tabung(0.36, 0.008, KREM, x, 0, z, 0.36, 28).castShadow = false; t.pasang(new THREE.CircleGeometry(0.33, 28), tutup, [x, 0.0095, z], [-Math.PI / 2, 0, 0.4]).castShadow = false; }
  t.balok(5, 0.012, 0.5, polos('#77696a'), 0, 0, GERBANG + 1.35).castShadow = false;
}

/** Sisi kanan terbuka ke jalan: dinding rendah, tiang, dan ambang. Matahari masuk dari sini. */
function sisiJalan(t: Tukang): void {
  const ubin = lukisan(UBIN, '#cfcac4'), kayu = lukisan(KAYU, '#7d5240');
  for (let z = 10; z > GERBANG; z -= 4) {
    t.rakit(LEBAR, 0, z, 0, () => kolom(t, 3.9, 0.36)); t.padat(LEBAR, z, 0.4, 0.4, 4);
    if (z !== 2) {
      t.balok(0.24, 0.92, 3.5, ubin, LEBAR, 0, z - 2); t.balok(0.3, 0.16, 3.5, polos('#7d766f'), LEBAR, 0, z - 2); t.balok(0.4, 0.06, 3.5, kayu, LEBAR, 0.92, z - 2); t.balok(0.34, 0.04, 3.5, polos('#583a2f'), LEBAR, 0.885, z - 2);
      for (const y of [1.18, 1.38]) t.pipa([LEBAR, y, z - 0.25], [LEBAR, y, z - 3.75], 0.022, BESI); for (const k of [1.35, 2.65]) t.balok(0.05, 0.42, 0.05, BESI, LEBAR, 0.98, z - k);
      if (z !== -10) { t.balok(0.02, 0.5, 0.36, KREM, LEBAR - 0.13, 0.28, z - 2.9); t.balok(0.022, 0.03, 0.28, ABU, LEBAR - 0.135, 0.68, z - 2.9); for (let k = 0; k < 5; k++) t.balok(0.022, 0.02, 0.28, ABU, LEBAR - 0.135, 0.34 + k * 0.05, z - 2.9); }
    }
    // Lisplang kayu: papan tegak terpisah di atas bukaan.
    for (let k = 0; k < 14; k++) t.balok(0.05, 0.42 + (k % 2) * 0.05, 0.235, kayu, LEBAR, 3.3 - (k % 2) * 0.05, z - 0.34 - k * 0.255);
    t.balok(0.1, 0.06, 3.6, HIJAU_TUA, LEBAR, 3.72, z - 2);
    for (const s of [1, -1] as const) t.rakit(LEBAR - 0.2, 3.72, z - s * 0.2, Math.PI / 2, () => simpul(t, 0.5, s, 0));
  }
  t.padat(LEBAR, -2, 0.5, 26);
  t.rakit(LEBAR, 3.78, -2.5, Math.PI / 2, () => balokI(t, 25, 0.36, 1));
}

/** Pipa, talang kabel, dan rangka atap di atas kepala. */
function atas(t: Tukang): void {
  for (const z of [6, -3, -11]) {
    t.rakit(0, 4.55, z, 0, () => { balokI(t, LEBAR * 2, 0.3, 0.92); for (const s of [1, -1] as const) t.rakit(-s * (LEBAR - 0.1), 0, 0, 0, () => simpul(t, 0.6, s)); });
    for (const x of [-2.6, 2.6]) t.pipa([x, 4.86, z], [x, 6.2, z], 0.014, BESI);
  }
  t.balok(0.32, 0.02, 24, ABU, 4.32, 4.2, -2); for (const s of [-1, 1]) t.balok(0.02, 0.09, 24, KREM, 4.32 + s * 0.16, 4.2, -2);
  for (const [x, r, m] of [[4.23, 0.035, HITAM], [4.33, 0.028, polos('#8c3b34')], [4.41, 0.025, KREM]] as const) t.pipa([x, 4.25, 10], [x, 4.25, -14], r, m);
  t.pipa([-4.2, 4.0, 10], [-4.2, 4.0, -14], 0.07, KREM, 12); t.pipa([-4.02, 3.96, 10], [-4.02, 3.96, -14], 0.035, polos('#a5503f'), 10);
  for (let z = 8; z > -14; z -= 3) t.tabung(0.085, 0.09, ABU, -4.2, 3.955, z).rotation.x = Math.PI / 2;
  for (const z of [1.5, -7]) for (const x of [-1.3, 1.3]) t.rakit(x, 4.46, z, 0, () => lampuTL(t, 1.3));
  for (const z of [1.5, -7]) t.balok(3, 0.05, 0.05, BESI, 0, 4.7, z);
}

/** Tembok di belakang titik mulai: pintu petugas, papan nama, dan poster berjajar. */
function tembokBelakang(t: Tukang): void {
  t.balok(LEBAR * 2, 4, 0.3, lukisan(UBIN, '#cfcac4'), 0, 0, 10.2); t.balok(LEBAR * 2, 0.22, 0.4, polos('#7d766f'), 0, 0, 10.2); t.balok(LEBAR * 2 + 0.1, 0.12, 0.46, KREM, 0, 4, 10.2);
  t.rakit(0, 0, 10.05, Math.PI, () => {
    for (const x of [-4.2, -1.4, 1.4, 4.2]) { t.balok(0.3, 4, 0.12, HIJAU, x, 0, 0.02); t.balok(0.42, 0.42, 0.2, HIJAU_TUA, x, 0, 0.04); t.balok(0.4, 0.1, 0.18, HIJAU_MUDA, x, 3.5, 0.04); }
    t.rakit(0, 2.95, 0.12, 0, () => kotakLampu(t, 2.4, 0.66, 0.14, nyala(papanNamaStasiun(), 0.84), false, HIJAU_TUA));
    [-2.95, -2.05, 2.05, 2.95].forEach((x, i) => t.rakit(x, 1.75, 0.05, 0, () => kotakLampu(t, 0.82, 1.14, 0.06, lukisan(poster(i + 2)), false, polos('#6a6870'))));
    t.balok(1.1, 2.15, 0.05, polos('#56666c'), 0, 0.02, 0); for (const s of [-1, 1]) t.balok(0.09, 2.24, 0.14, KREM, s * 0.59, 0, 0.04); t.balok(1.27, 0.1, 0.16, KREM, 0, 2.17, 0.04);
    t.balok(0.5, 0.6, 0.02, polos('#8fa3ad'), 0, 1.35, 0.03); t.balok(0.8, 0.3, 0.02, polos('#6d7d83'), 0, 0.25, 0.03); t.balok(0.04, 0.2, 0.08, ABU, 0.43, 0.95, 0.05); t.balok(0.36, 0.1, 0.012, PUTIH, 0, 2.02, 0.03);
    t.pipa([-3.8, 0.1, 0.06], [-3.8, 4, 0.06], 0.05, KREM); t.pipa([3.7, 0.1, 0.06], [3.7, 4, 0.06], 0.035, ABU);
  });
}
/** Ambang menuju peron, tepat di balik gerbang. */
function ambang(t: Tukang): void {
  t.balok(LEBAR * 2 + 0.6, 0.75, 0.3, HIJAU, 0, 3.15, GERBANG - 1); t.balok(LEBAR * 2 + 0.7, 0.07, 0.44, HIJAU_MUDA, 0, 3.86, GERBANG - 1); t.balok(LEBAR * 2 + 0.7, 0.07, 0.44, HIJAU_MUDA, 0, 3.12, GERBANG - 1);
  for (let x = -4.2; x <= 4.21; x += 0.7) { t.balok(0.05, 0.62, 0.38, HIJAU_TUA, x, 3.19, GERBANG - 1); for (const y of [3.28, 3.72]) t.keling([[x + 0.12, y, GERBANG - 0.845]], [Math.PI / 2, 0, 0], HIJAU_TUA); }
  for (const s of [-1, 1] as const) t.rakit(s * 4.35, 0, GERBANG - 1, 0, () => { kolom(t, 3.15, 0.34); t.rakit(-s * 0.17, 3.12, 0, 0, () => simpul(t, 0.6, -s as 1 | -1)); });
  t.padat(-4.35, GERBANG - 1, 0.44, 0.44, 3); t.padat(4.35, GERBANG - 1, 0.44, 0.44, 3);
}

/** Poster dalam bingkai kaca di dinding jalan. */
function bingkaiPoster(t: Tukang): void {
  for (const i of [0, 2, 3]) t.padat(LEBAR - 0.22, 8 - i * 4, 0.2, 0.95, 3);
  for (const i of [0, 2, 3]) t.rakit(LEBAR - 0.25, 2.06, 8 - i * 4, -Math.PI / 2, () => {
    kotakLampu(t, 0.92, 1.26, 0.06, nyala(poster(i + 4), 0.78), true, polos('#6a6870')); for (const s of [-1, 1]) t.pipa([s * 0.36, 0.62, -0.02], [s * 0.36, 1.24, -0.2], 0.012, BESI);
  });
}
export function papanGantung(t: Tukang, z: number, teks: string, kecil: string, dasar: string, huruf: string, w = 3.2, x = 0.3, y = 2.95, tiang = 0.85, balik = teks): void {
  t.rakit(x, y, z, 0, () => {
    const muka = (x: string) => nyala(tulisan({ teks: x, kecil, dasar, huruf, gaya: 'petunjuk' }, 1024, 288), 0.84); kotakLampu(t, w, w * 0.29, 0.2, muka(teks), true, undefined, muka(balik));
    for (const s of [-1, 1]) { t.balok(0.045, tiang, 0.045, BESI, s * w * 0.38, w * 0.145, 0); t.balok(0.14, 0.05, 0.2, ABU, s * w * 0.38, w * 0.145, 0); t.balok(0.16, 0.03, 0.16, ABU, s * w * 0.38, w * 0.145 + tiang - 0.03, 0); }
    t.balok(w + 0.06, 0.035, 0.26, polos('#5b5962'), 0, w * 0.145, 0);
  });
}
export function bangunAula(t: Tukang): void {
  lantai(t); tembokBelakang(t); sisiJalan(t); atas(t); ambang(t); bingkaiPoster(t);
  papanGantung(t, -11.4, '1・2 のりば ↑', 'JALUR SENJA  SHINJUKU', '#1a1b24', '#f5f2ec', 3.2, 0, 3.75, 0.36);
  papanGantung(t, GERBANG - 1.3, '出口 ↓', 'PINTU KELUAR', '#f2c230', '#1c181c', 2.2, -1.9, 2.72, 0.2);
  for (const [z, x] of [[-4.6, 4.28], [6.8, 4.28]] as const) { t.balok(0.1, 0.34, 0.2, polos('#8c3b34'), x, 1.42, z); t.balok(0.11, 0.05, 0.14, PUTIH, x - 0.005, 1.6, z); }
}
