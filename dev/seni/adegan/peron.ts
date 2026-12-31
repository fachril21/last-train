import * as THREE from 'three';
import { ABU, BESI, HITAM, HIJAU, HIJAU_MUDA, HIJAU_TUA, KREM, KUNING, PUTIH, type Tukang, lukisan, nyala, pijar, polos } from './alat.ts';
import { PANEL, papanGantung, ubinPemandu } from './aula.ts';
import { kolom, lampuTL, simpul } from './bagian.ts';
import { penahanRel, ujungPeron } from './jalan.ts';
import * as L from './lukis.ts';
import { kotakLampu, papanNamaStasiun } from './papan.ts';

export const PERON: readonly [number, number] = [-3.6, 4.2], UJUNG = -80;
const TENGAH = (PERON[0] + PERON[1]) / 2, LEBAR_PERON = PERON[1] - PERON[0];

function lantai(t: Tukang): void {
  const ubin = lukisan(L.ubinPeron(), '#dcd9d8'), beton = lukisan(PANEL, '#a39c98');
  t.balok(LEBAR_PERON - 0.6, 1.2, 68, ubin, TENGAH, -1.2, -50, 3);
  for (const s of [-1, 1]) {
    const x = s < 0 ? PERON[0] : PERON[1];
    t.balok(0.3, 1.02, 68, beton, x - s * 0.17, -1.2, -50, 4);
    for (let z = -16.5; z > -84; z -= 1) t.balok(0.36, 0.18, 0.985, polos((Math.round(z) % 3) ? '#b3aea8' : '#aaa59f'), x - s * 0.16, -0.18, z);
    t.balok(0.09, 0.006, 67, PUTIH, x - s * 0.44, 0, -50).castShadow = false; t.balok(0.05, 0.05, 67, HITAM, x + s * 0.02, -0.12, -50);
    ubinPemandu(t, x - s * 0.75, -16.2, -40, true); t.balok(0.3, 0.018, 43, KUNING, x - s * 0.75, 0, -61.5);
    for (let z = -20; z > -84; z -= 3) t.balok(0.04, 0.6, 1.4, polos('#5c5658'), x - s * 0.02, -0.95, z);
  }
  // Tanda antre di depan pintu kereta.
  for (let z = -21; z > -70; z -= 5) for (const s of [-1, 1]) { const x = s < 0 ? PERON[0] + 1.25 : PERON[1] - 1.25; for (const k of [-0.45, 0.45]) t.balok(0.5, 0.005, 0.07, PUTIH, x, 0, z + k).castShadow = false; t.pasang(new THREE.CircleGeometry(0.1, 3), PUTIH, [x, 0.006, z], [-Math.PI / 2, 0, s < 0 ? Math.PI : 0]).castShadow = false; }
}
function rel(t: Tukang): void {
  const aspal = lukisan(L.aspal(), '#c9c6cc');
  t.balok(24, 0.1, 190, lukisan(L.kerikil(), '#cfcaca'), -2.4, -1.35, -108); t.balok(500, 0.1, 500, polos('#8b878c'), 0, -1.45, -70).castShadow = false;
  t.balok(60, 0.2, 60, aspal, 34.6, -0.3, 15.6, 4); t.balok(5.6, 0.1, 130, aspal, 12.6, -1.32, -79.4, 4);
  // Tembok penahan di tepi jalan, tempat rel mulai.
  t.balok(60, 1.24, 0.3, lukisan(PANEL, '#a39c98'), 34.6, -1.35, -14.5, 4); t.balok(60, 0.1, 0.44, polos('#b3aea8'), 34.6, -0.12, -14.5); t.balok(16, 1.24, 0.3, lukisan(PANEL, '#a39c98'), -11.7, -1.35, -13.9, 4);
  t.balok(0.16, 0.06, 56, PUTIH, 5.6, -0.13, 14).castShadow = false; for (let z = 42; z > -14; z -= 1) for (const x of [5.05, 8.2]) t.balok(0.18, 0.14, 0.98, polos('#a49d96'), x, -0.14, z).castShadow = false;
  const karat = polos('#80685e'), kilap = polos('#b9b6b4');
  for (const x of [-7.4, -5.95, 5.9, 7.35]) { t.balok(0.13, 0.03, 170, karat, x, -1.17, -100); t.balok(0.03, 0.1, 170, karat, x, -1.14, -100); t.balok(0.075, 0.035, 170, kilap, x, -1.04, -100); }
  for (let z = -15.2; z > -140; z -= 0.68) for (const x of [-6.67, 6.62]) { t.balok(2.4, 0.12, 0.24, polos(Math.round(z * 3) % 4 ? '#66605e' : '#6f6866'), x, -1.27, z); if (z > -46) for (const s of [-1, 1]) t.balok(0.3, 0.05, 0.13, BESI, x + s * 0.725, -1.16, z); }
}

/** Atap peron berlubang kaca: cahaya jatuh bergaris di lantai. */
function atap(t: Tukang): void {
  const seng = lukisan(PANEL, '#8a8a8c');
  for (let z = -18; z > -70; z -= 6) {
    t.rakit(TENGAH, 0, z, 0, () => {
      kolom(t, 4.2, 0.28);
      for (const s of [-1, 1] as const) {
        t.balok(3.75, 0.05, 0.2, HIJAU_MUDA, s * 1.9, 4.27, 0); t.balok(3.75, 0.05, 0.2, HIJAU_MUDA, s * 1.9, 4.05, 0); t.balok(3.75, 0.2, 0.06, HIJAU, s * 1.9, 4.08, 0);
        t.rakit(s * 0.14, 4.05, 0, 0, () => simpul(t, 0.42, s)); for (const a of [1.7, 2.8, 3.6]) t.balok(0.03, 0.2, 0.18, HIJAU_TUA, s * a, 4.08, 0);
        const siku = t.balok(1.5, 0.1, 0.1, HIJAU, s * 0.62, 3.62, 0); siku.rotation.z = s * 0.72; t.balok(0.26, 0.05, 0.16, HIJAU_TUA, s * 1.18, 4.0, 0);
      }
    });
    t.noda(TENGAH, z, 0.42); t.padat(TENGAH, z, 0.4, 0.4, 4);
    const kaca = (z / 6) % 3 === 0, d = kaca ? 1.5 : 3.4, z0 = kaca ? z - 0.2 : z - 1.2;
    t.balok(LEBAR_PERON + 0.7, 0.06, d, seng, TENGAH, 4.47, z0, 4);
    for (let k = 0; k < Math.round(d / 0.42); k++) t.balok(LEBAR_PERON + 0.05, 0.06, 0.09, polos('#747579'), TENGAH, 4.41, z0 + d / 2 - 0.2 - k * 0.42);
    for (const x of [-3, -1.4, 1.4, 3]) t.balok(0.07, 0.1, z === -66 ? 3.2 : 6, HIJAU, TENGAH + x, 4.3, z === -66 ? -67.4 : z - 3); t.balok(LEBAR_PERON + 0.05, 0.2, 0.05, HIJAU_TUA, TENGAH, 4.27, z0 + d / 2 + 0.03);
    if (z % 12 === -6 || z % 12 === 0) for (const x of [-1.5, 1.5]) t.rakit(TENGAH + x, 4.0, z - 2.4, 0, () => lampuTL(t, 1.4));
    if (z % 12 === -6) pengeras(t, TENGAH + 0.22, 3.35, z);
  }
  for (const s of [-1, 1]) { t.balok(0.1, 0.28, 53, HIJAU, TENGAH + s * 3.98, 4.16, -42.5); t.balok(0.2, 0.04, 53, HIJAU_MUDA, TENGAH + s * 4.0, 4.43, -42.5); t.pipa([TENGAH + s * 0.5, 4.16, -16], [TENGAH + s * 0.5, 4.16, -68], s < 0 ? 0.045 : 0.03, s < 0 ? KREM : HITAM); }
  t.balok(0.26, 0.02, 51, ABU, TENGAH + 3.4, 3.96, -42); for (const s of [-1, 1]) t.balok(0.02, 0.08, 51, KREM, TENGAH + 3.4 + s * 0.13, 3.96, -42);
}
function pengeras(t: Tukang, x: number, y: number, z: number): void {
  t.rakit(x, y, z, 0.5, () => { t.balok(0.05, 0.05, 0.2, BESI, 0, 0.1, 0); t.pasang(new THREE.CylinderGeometry(0.13, 0.05, 0.22, 16, 1), KREM, [0, 0.12, 0.2], [Math.PI / 2, 0, 0]); t.pasang(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 16), polos('#55535b'), [0, 0.12, 0.31], [Math.PI / 2, 0, 0]); });
}
/** Papan nama stasiun gantung dan jam bulat. */
function papanNama(t: Tukang, x: number, z: number): void {
  const muka = nyala(papanNamaStasiun(), 0.84);
  t.rakit(x, 2.82, z, 0, () => { kotakLampu(t, 2, 0.62, 0.14, muka, true, HIJAU_TUA, nyala(papanNamaStasiun(true), 0.84)); t.balok(2.06, 0.05, 0.2, HIJAU, 0, 0.31, 0); for (const s of [-1, 1]) { t.balok(0.05, 1.1, 0.05, HIJAU, s * 0.75, 0.33, 0); t.balok(0.16, 0.04, 0.16, HIJAU_TUA, s * 0.75, 0.36, 0); } });
}
function jam(t: Tukang, x: number, y: number, z: number): void {
  t.rakit(x, y, z, 0, () => {
    t.pasang(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 28), HITAM, [0, 0, 0], [Math.PI / 2, 0, 0]); t.balok(0.04, 0.7, 0.04, BESI, 0, 0.28, 0);
    for (const s of [1, -1]) t.rakit(0, 0, 0, s < 0 ? Math.PI : 0, () => { t.pasang(new THREE.CircleGeometry(0.26, 28), pijar('#e6e1d6'), [0, 0, 0.082]); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; t.pasang(new THREE.BoxGeometry(0.016, k % 3 ? 0.03 : 0.055, 0.006), pijar('#211f26'), [Math.sin(a) * 0.215, Math.cos(a) * 0.215, 0.086], [0, 0, -a]); } for (const [a, l, w] of [[-5.75 * 0.5236, 0.12, 0.024], [-8.4 * 0.5236, 0.19, 0.016]] as const) t.pasang(new THREE.BoxGeometry(w, l, 0.006), pijar('#211f26'), [Math.sin(-a) * l * 0.42, Math.cos(-a) * l * 0.42, 0.09], [0, 0, a]); });
  });
}
export function bangunPeron(t: Tukang): void {
  lantai(t); rel(t); atap(t); ujungPeron(t, PERON[0], PERON[1], UJUNG - 1.5); penahanRel(t, -6.67, -15.6, -1); penahanRel(t, 6.62, -15.6, -1); papanNama(t, 2.2, -30); papanNama(t, -1.6, -41); jam(t, 1.75, 3.5, -26);
  for (let z = -23; z > -70; z -= 12) { papanGantung(t, z, '← 2  新宿方面', 'SHINJUKU', '#1a1b24', '#f5f2ec', 2.1, -2, 3.3, 0.72, '新宿方面  2 →'); papanGantung(t, z, '成城方面  1 →', 'SEIJO', '#1a1b24', '#f5f2ec', 2.1, 2.5, 3.3, 0.72, '← 1  成城方面'); }
}
