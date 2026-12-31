import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../src/tokyo/core/rng.ts';
import { createTrainView } from '../../src/tokyo/world/train/index.ts';
import * as T from './tekstur.ts';

/** Stasiun contoh. Pemain melihat ke -z; kanan = +x. Aula z 10..-14, gerbang di -14, peron -16..-84. Satu satuan = satu meter. */
export const LEBAR = 4.6, GERBANG = -14, PERON: readonly [number, number] = [-3.6, 4.2], UJUNG = -80;
export interface Balok { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }
export interface Stasiun { readonly group: THREE.Group; readonly halangan: readonly Balok[] }

type Mat = THREE.Material;
const kasar = (map: THREE.Texture, bump = 1.2, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 0.92, ...extra });
const CAT = new Map<string, THREE.MeshStandardMaterial>();
function polos(color: string, roughness = 0.75): THREE.MeshStandardMaterial {
  const k = `${color}${roughness}`, ada = CAT.get(k) ?? new THREE.MeshStandardMaterial({ color, roughness });
  CAT.set(k, ada);
  return ada;
}
const nyala = (map: THREE.Texture, kuat = 1) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(kuat, kuat, kuat), toneMapped: true });

class Tukang {
  readonly group = new THREE.Group();
  readonly halangan: Balok[] = [];
  readonly rng = mulberry32(20);
  private readonly gelap = new THREE.MeshBasicMaterial({ map: T.tepi(), transparent: true, depthWrite: false });
  private readonly bulat = new THREE.MeshBasicMaterial({ map: T.pudar(), transparent: true, depthWrite: false, color: '#0a0408', opacity: 0.75 });

  pasang(g: THREE.BufferGeometry, m: Mat | Mat[], x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
  /** Balok dengan tekstur berskala meter. (x, z) tengah, y = alas. */
  balok(w: number, h: number, d: number, m: Mat | Mat[], x: number, y: number, z: number, meter = 2, ry = 0): THREE.Mesh {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute('uv'), n = g.getAttribute('normal');
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
      uv.setXY(i, (uv.getX(i) * a) / meter, (uv.getY(i) * b) / meter);
    }
    return this.pasang(g, m, x, y + h / 2, z, ry);
  }
  padat(x: number, z: number, w: number, d: number): void { this.halangan.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); }
  bidang(w: number, h: number, m: Mat, x: number, y: number, z: number, ry = 0, rx = 0): THREE.Mesh { const q = this.pasang(new THREE.PlaneGeometry(w, h), m, x, y, z, ry, rx); q.castShadow = false; return q; }
  /** Bayangan sentuh: garis gelap di kaki dinding, atau lingkaran di bawah barang. */
  kaki(panjang: number, x: number, z: number, ry: number, tinggi = 0.7, y = 0): void {
    const a = this.bidang(panjang, tinggi, this.gelap, x, y + 0.012, z, 0, 0); a.rotation.set(-Math.PI / 2, 0, ry); a.translateY(tinggi / 2); a.renderOrder = 1; a.receiveShadow = false;
    const b = this.bidang(panjang, tinggi, this.gelap, x, y + tinggi / 2, z, ry); b.translateZ(0.012); b.renderOrder = 1; b.receiveShadow = false;
  }
  noda(x: number, z: number, r: number, y = 0.013): void { const q = this.bidang(r * 2, r * 2, this.bulat, x, y, z, 0, -Math.PI / 2); q.renderOrder = 1; q.receiveShadow = false; }
  pilih<A>(list: readonly A[]): A { return list[Math.floor(this.rng() * list.length)]!; }
}

const BESI = polos('#2d2a31', 0.55), HITAM = polos('#16131a', 0.7), KUNING = polos('#d9ac3c', 0.6), KREM = polos('#d0ccc3', 0.85), PUTIH = polos('#e9e7e2', 0.8), MERAH = polos('#c62f22', 0.6);

function lantai(t: Tukang): void {
  const merah = kasar(T.bata(12, 17, 43, 7), 2.6), krem = kasar(T.bata(30, 8, 52, 8), 2.4), peron = T.ubinPeron();
  t.balok(5, 0.3, 26, merah, 0, -0.3, -3, 2);
  for (const s of [-1, 1]) { t.balok(2.1, 0.3, 26, krem, s * 3.55, -0.3, -3, 2); t.balok(0.16, 0.03, 26, kasar(T.plester('#b9a27c', 72), 1), s * 2.5, 0, -3, 1); }
  t.balok(PERON[1] - PERON[0], 1.2, 68, kasar(peron, 2), (PERON[0] + PERON[1]) / 2, -1.2, -50, 3);
  t.balok(60, 0.1, 74, kasar(T.kerikil(), 3), 0, -1.35, -50, 2);
  t.balok(60, 0.2, 40, kasar(T.plester('#5b4a45', 71), 2), 34, -0.3, 0, 4); // jalan di luar aula
  // Ubin pemandu dan garis tepi peron.
  for (const x of [PERON[0] + 0.75, PERON[1] - 0.75]) { t.balok(0.36, 0.022, 66, KUNING, x, 0, -50); t.balok(0.1, 0.014, 66, PUTIH, x + Math.sign(x) * 0.42, 0, -50); }
  t.balok(0.36, 0.022, 24, KUNING, -2.05, 0, -3);
  const titik = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.04, 0.016, 8), KUNING, 2 * 4 * 640), m = new THREE.Matrix4();
  for (let i = 0; i < titik.count; i++) { const sisi = i % 2 ? PERON[0] + 0.75 : PERON[1] - 0.75, k = Math.floor(i / 2); titik.setMatrixAt(i, m.makeTranslation(sisi - 0.13 + (k % 4) * 0.087, 0.028, -17.1 - Math.floor(k / 4) * 0.102)); }
  t.group.add(titik);
  for (const x of [-7.4, -5.95, 5.9, 7.35]) t.balok(0.09, 0.16, 74, polos('#a08a78', 0.35), x, -1.2, -50);
  for (let z = -14; z > -86; z -= 0.68) for (const x of [-6.67, 6.62]) t.balok(2.4, 0.12, 0.24, HITAM, x, -1.27, z);
}

function dindingAula(t: Tukang): void {
  const ubin = kasar(T.ubinDinding(34, 41), 1.6), hijau = kasar(T.plester('#66857a', 42), 1.4), papanKayu = kasar(T.kayu('#6b3a20', 43), 1.6);
  // Sisi kanan terbuka ke jalan: dinding rendah, tiang, dan ambang. Matahari masuk dari sini.
  for (let z = 10; z > -14; z -= 4) {
    t.balok(0.42, 3.9, 0.42, hijau, LEBAR, 0, z, 2); t.kaki(0.42, LEBAR - 0.21, z, -Math.PI / 2);
    if (z !== 2) { t.balok(0.24, 0.95, 3.6, ubin, LEBAR, 0, z - 2, 2); t.balok(0.34, 0.07, 3.6, papanKayu, LEBAR, 0.95, z - 2); t.kaki(3.6, LEBAR - 0.12, z - 2, -Math.PI / 2, 0.6); }
    t.balok(0.16, 0.5, 3.6, papanKayu, LEBAR, 3.25, z - 2, 2);
    for (const k of [1.2, 2.4]) t.balok(0.07, 2.3, 0.07, BESI, LEBAR, 0.98, z - 0.2 - k);
  }
  t.padat(LEBAR, -2, 0.5, 26);
  t.balok(0.5, 0.3, 25, hijau, LEBAR, 3.8, -2.5, 2);
  for (const z of [-3, -11]) t.balok(LEBAR * 2, 0.16, 0.16, BESI, 0, 4.6, z, 2);
  t.balok(LEBAR * 2, 4, 0.3, ubin, 0, 0, 10.2, 2);
  t.balok(LEBAR * 2 + 0.6, 0.75, 0.35, hijau, 0, 3.15, GERBANG - 1, 2); // ambang ke peron
}

/** Deret toko di kiri aula: tiap petak punya warna, papan, dan barang sendiri. */
function toko(t: Tukang): void {
  const petak = [
    { z: 7.6, w: 4.6, warna: '#7a1f19', nama: '立ち食いそば', kecil: 'SOBA MARUHI', dasar: '#1a1210', huruf: '#ffcf5a', isi: 'soba' },
    { z: 2.8, w: 4.6, warna: '#1d3f7c', nama: 'つきかげ書店', kecil: 'BUKU BEKAS', dasar: '#f0d9a0', huruf: '#7a1a14', isi: 'buku' },
    { z: -2, w: 4.6, warna: '#ab8b48', nama: 'ひかり売店', kecil: 'HIKARI', dasar: '#b8382e', huruf: '#fff2d8', isi: 'warung' },
    { z: -6.6, w: 4.2, warna: '#5b5550', nama: '準備中', kecil: 'TUTUP', dasar: '#2f3b3a', huruf: '#d9cdb8', isi: 'tutup' },
  ];
  const X = -LEBAR;
  petak.forEach((p, i) => {
    const dinding = kasar(T.plester(p.warna, 50 + i), 1.5);
    for (const s of [-1, 1]) t.balok(0.35, 3.6, 0.4, dinding, X, 0, p.z + s * (p.w / 2 - 0.15), 3);
    t.balok(0.35, 0.95, p.w, dinding, X, 2.65, p.z, 3);
    const nama = nyala(T.papan({ teks: p.nama, kecil: p.kecil, dasar: p.dasar, huruf: p.huruf, nyala: true }, 1024, 220, 60 + i), p.isi === 'tutup' ? 0.35 : 0.95);
    t.bidang(p.w - 0.6, 0.72, nama, X + 0.25, 3.08, p.z, Math.PI / 2); t.balok(0.1, 0.82, p.w - 0.5, HITAM, X + 0.19, 2.68, p.z);
    if (p.isi === 'tutup') { t.balok(0.08, 2.65, p.w - 0.6, kasar(T.rolling(), 2), X + 0.05, 0, p.z, 1.6); t.kaki(p.w - 0.6, X + 0.1, p.z, Math.PI / 2); return; }
    const buku = T.rak(70 + i), isiRak = kasar(buku, 0.6, { emissive: '#ffe2c0', emissiveMap: buku, emissiveIntensity: 0.4 });
    t.balok(0.1, 3, p.w - 0.4, isiRak, X - 1.9, 0, p.z, 2.2);
    t.balok(2, 0.05, p.w, polos('#3a2418'), X - 0.95, 0, p.z);
    for (const s of [-1, 1]) t.balok(2, 3, 0.12, isiRak, X - 0.95, 0, p.z + s * (p.w / 2 - 0.2), 2.2);
    t.balok(2, 0.1, p.w, polos('#4a3020'), X - 0.95, 2.75, p.z);
    t.balok(0.7, 0.95, p.w - 0.9, kasar(T.kayu('#8a4c28', 80 + i), 1.5), X + 0.12, 0, p.z, 2); t.kaki(p.w - 0.9, X + 0.47, p.z, Math.PI / 2); t.padat(X + 0.2, p.z, 1, p.w);
    t.balok(0.86, 0.06, p.w - 0.7, PUTIH, X + 0.14, 0.95, p.z);
    barang(t, p.isi, X + 0.16, p.z, p.w);
    const lampu = new THREE.PointLight('#ffdcb4', 6, 6.5, 1.9); lampu.position.set(X - 0.2, 2.45, p.z); t.group.add(lampu);
  });
  t.balok(0.3, 3.9, 3.8, kasar(T.ubinDinding(34, 49), 1.6), X, 0, -11.2, 2); t.kaki(3.8, X + 0.15, -11.2, Math.PI / 2); t.padat(X, -2, 0.5, 26);
}

function barang(t: Tukang, isi: string, x: number, z: number, w: number): void {
  if (isi === 'soba') {
    const merah = new THREE.MeshStandardMaterial({ color: '#a51d17', roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) t.pasang(new THREE.PlaneGeometry(0.58, 0.62), merah, x + 0.24, 2.3, z - 1.65 + i * 0.66, Math.PI / 2 + (t.rng() - 0.5) * 0.12, 0); // noren
    for (let i = 0; i < 4; i++) { t.pasang(new THREE.CylinderGeometry(0.12, 0.075, 0.09, 20), PUTIH, x + 0.05, 1.05, z - 1.3 + i * 0.85); kursi(t, x + 0.85, z - 1.3 + i * 0.85); }
    for (const s of [-1, 1]) lampion(t, x + 0.45, 2.35, z + s * (w / 2 - 0.35));
    return;
  }
  const warna = ['#e84a2f', '#f2b92c', '#2f7fc4', '#3b9a5b', '#efe3c9', '#d8437a', '#6a3fa0'];
  for (let i = 0; i < 46; i++) { const b = isi === 'buku' ? [0.17, 0.05 + t.rng() * 0.16, 0.24] : [0.12 + t.rng() * 0.1, 0.07 + t.rng() * 0.12, 0.14 + t.rng() * 0.08]; t.balok(b[0]!, b[1]!, b[2]!, polos(t.pilih(warna), 0.7), x - 0.24 + (i % 3) * 0.22, 1.01, z - w / 2 + 0.75 + ((i / 46) * (w - 1.5)), 1, (t.rng() - 0.5) * 0.3); }
  if (isi === 'warung') for (let i = 0; i < 5; i++) t.bidang(0.42, 0.3, new THREE.MeshStandardMaterial({ map: T.poster(i + 2), side: THREE.DoubleSide }), x + 0.42, 0.62, z - 1.5 + i * 0.74, Math.PI / 2);
  if (isi === 'buku') { for (let k = 0; k < 2; k++) { t.balok(0.5, 0.75, 1, kasar(T.rak(90 + k), 0.5), x + 0.75, 0, z - 1 + k * 2, 0.8); t.noda(x + 0.75, z - 1 + k * 2, 0.8); t.padat(x + 0.75, z - 1 + k * 2, 0.6, 1.1); } }
}
function kursi(t: Tukang, x: number, z: number): void {
  t.pasang(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 20), MERAH, x, 0.66, z); t.pasang(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 10), BESI, x, 0.32, z); t.pasang(new THREE.CylinderGeometry(0.17, 0.2, 0.03, 20), BESI, x, 0.02, z); t.noda(x, z, 0.35); t.padat(x, z, 0.3, 0.3);
}
function lampion(t: Tukang, x: number, y: number, z: number): void {
  const p = [[0.05, -0.24], [0.13, -0.2], [0.17, -0.1], [0.18, 0], [0.17, 0.1], [0.13, 0.2], [0.05, 0.24]].map(([a, b]) => new THREE.Vector2(a, b));
  t.pasang(new THREE.LatheGeometry(p, 24), new THREE.MeshStandardMaterial({ color: '#e0341f', emissive: '#ff4a1c', emissiveIntensity: 0.9, roughness: 0.8 }), x, y, z);
  for (const s of [-1, 1]) t.pasang(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 16), HITAM, x, y + s * 0.25, z);
}

function gerbang(t: Tukang): void {
  const badan = polos('#cfcfcc', 0.45), muka = nyala(T.papan({ teks: 'タッチ', dasar: '#0b3f8f', huruf: '#dff1ff', nyala: true }, 256, 200, 3)), panah = nyala(T.papan({ teks: '↑', dasar: '#06351f', huruf: '#5dff9d', nyala: true }, 200, 200, 4));
  for (let i = 0; i < 5; i++) {
    const x = -3.2 + i * 1.6;
    t.pasang(new RoundedBoxGeometry(0.34, 1.05, 1.9, 4, 0.06), badan, x, 0.525, GERBANG); t.balok(0.36, 0.05, 1.7, HITAM, x, 1.03, GERBANG);
    t.bidang(0.24, 0.2, muka, x, 1.09, GERBANG + 0.6, 0, -Math.PI / 2); t.bidang(0.2, 0.2, panah, x, 0.72, GERBANG + 0.955);
    t.noda(x, GERBANG, 1.1); t.padat(x, GERBANG, 0.4, 2);
  }
}

/** Atap peron berlubang kaca: cahaya jatuh bergaris di lantai. */
function atap(t: Tukang): void {
  const seng = kasar(T.plester('#75706c', 45), 1.5), hijau = kasar(T.plester('#5c7a70', 46), 1.4), x = (PERON[0] + PERON[1]) / 2;
  for (let z = -18; z > -70; z -= 6) {
    t.balok(0.3, 4.2, 0.3, hijau, x, 0, z, 2); t.noda(x, z, 0.7); t.padat(x, z, 0.4, 0.4);
    for (const s of [-1, 1]) { t.balok(3.7, 0.16, 0.2, hijau, x + s * 1.85, 4.15, z, 2); const siku = t.balok(1.3, 0.1, 0.12, hijau, x + s * 0.55, 3.72, z, 2); siku.rotation.z = s * 0.72; }
    if ((z / 6) % 3 !== 0) { t.balok(PERON[1] - PERON[0] + 0.6, 0.1, 3.4, seng, x, 4.32, z - 1.2, 3); t.balok(PERON[1] - PERON[0] + 0.7, 0.28, 0.08, hijau, x, 4.2, z + 0.5, 2); }
    else t.balok(PERON[1] - PERON[0] + 0.6, 0.1, 1.5, seng, x, 4.32, z - 0.2, 3);
    if (z % 12 === -6 || z % 12 === 0) { t.balok(0.16, 0.06, 1.5, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.68, 1.6) }), x + 1.5, 4.05, z - 1.5); }
  }
  for (const s of [-1, 1]) t.balok(0.14, 0.22, 56, hijau, x + s * 3.95, 4.18, -44, 2);
}

function papanGantung(t: Tukang, z: number, teks: string, kecil: string, dasar: string, huruf: string, w = 3.2, x = 0.3, y = 2.95): void {
  const m = nyala(T.papan({ teks, kecil, dasar, huruf, nyala: true }, 1024, 300, Math.abs(z * 7)), 0.82);
  t.pasang(new THREE.BoxGeometry(w, w * 0.29, 0.16), [HITAM, HITAM, HITAM, HITAM, m, m], x, y, z);
  for (const s of [-1, 1]) t.balok(0.04, 0.9, 0.04, BESI, x + s * w * 0.4, y + w * 0.14, z);
}

function mesinMinum(t: Tukang, x: number, z: number, ry: number, warna: string, seed: number): void {
  const muka = nyala(T.mesin(warna, seed), 0.88), badan = polos(warna, 0.5);
  t.pasang(new THREE.BoxGeometry(1, 1.9, 0.75), [badan, badan, badan, badan, muka, badan], x, 0.95, z, ry); t.noda(x, z, 1.1); t.padat(x, z, 1, 1);
}
function kerucut(t: Tukang, x: number, z: number): void {
  const jingga = polos('#d9481c', 0.7); t.pasang(new THREE.ConeGeometry(0.15, 0.62, 20, 1, false), jingga, x, 0.35, z); t.pasang(new THREE.CylinderGeometry(0.085, 0.108, 0.13, 20), PUTIH, x, 0.36, z); t.balok(0.38, 0.05, 0.38, HITAM, x, 0, z); t.noda(x, z, 0.4); t.padat(x, z, 0.3, 0.3);
}
/** Papan lipat berdiri seperti di depan toko. */
function papanLipat(t: Tukang, x: number, z: number, ry: number, i: number): void {
  const g = new THREE.Group(), m = kasar(T.poster(i), 0.4), rangka = polos('#5a2313', 0.8);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.98, 0.04), [rangka, rangka, rangka, rangka, s > 0 ? m : rangka, s > 0 ? rangka : m]); p.position.set(0, 0.56, s * 0.17); p.rotation.x = -s * 0.24; p.castShadow = p.receiveShadow = true; g.add(p); for (const k of [-1, 1]) { const kaki = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.15, 0.05), rangka); kaki.position.set(k * 0.33, 0.56, s * 0.17); kaki.rotation.x = -s * 0.24; kaki.castShadow = true; g.add(kaki); } }
  g.position.set(x, 0, z); g.rotation.y = ry; t.group.add(g); t.noda(x, z, 0.62); t.padat(x, z, 0.7, 0.6);
}
function bangku(t: Tukang, x: number, z: number): void {
  for (let i = 0; i < 4; i++) { t.pasang(new RoundedBoxGeometry(0.42, 0.07, 0.42, 3, 0.03), i % 2 ? MERAH : polos('#d3a23a', 0.6), x, 0.43, z - i * 0.5); t.pasang(new RoundedBoxGeometry(0.06, 0.42, 0.42, 3, 0.03), i % 2 ? MERAH : polos('#d3a23a', 0.6), x + 0.2, 0.7, z - i * 0.5, 0, 0, -0.12); }
  t.balok(0.08, 0.07, 1.9, BESI, x, 0.35, z - 0.75); for (const k of [0, 1.5]) t.balok(0.3, 0.36, 0.06, BESI, x, 0, z - k); t.noda(x, z - 0.75, 1.1); t.padat(x, z - 0.75, 0.6, 2.1);
}
function tanaman(t: Tukang, x: number, z: number): void {
  t.pasang(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 18), polos('#8f3b1e', 0.9), x, 0.17, z);
  for (let i = 0; i < 26; i++) { const d = t.pasang(new THREE.ConeGeometry(0.05, 0.5 + t.rng() * 0.35, 5), polos(t.pilih(['#2f5a2a', '#3f7332', '#24451f']), 0.9), x, 0.5, z, t.rng() * 6.3, 0.15 + t.rng() * 0.75); d.rotation.order = 'YXZ'; d.translateY(0.12); }
  t.noda(x, z, 0.5); t.padat(x, z, 0.4, 0.4);
}

function isian(t: Tukang): void {
  mesinMinum(t, -4, -10.1, Math.PI / 2, '#b8231a', 21); mesinMinum(t, -4, -11.3, Math.PI / 2, '#1b4f9c', 22); mesinMinum(t, -4, -12.5, Math.PI / 2, '#e9e2d4', 23);
  papanLipat(t, -2.7, 5.1, 0.35, 0); papanLipat(t, -3, 0.35, 0.2, 1); papanLipat(t, 3.5, -8.2, -0.5, 3); papanLipat(t, 3.2, -24, -0.4, 4);
  tanaman(t, -3.7, 5.2); tanaman(t, 4, 2.6); tanaman(t, 4, 1.5); kerucut(t, 3.7, -11.4); kerucut(t, 3.3, -12.1); kerucut(t, 3.6, -38);
  for (let i = 0; i < 4; i++) t.bidang(0.95, 1.34, kasar(T.poster(i + 4), 0.4), 4.36, 1.75, 8 - i * 4 + 0, -Math.PI / 2);
  for (let z = -20; z > -66; z -= 12) { bangku(t, -0.5, z - 1.5); mesinMinum(t, 0.3, z - 5.2, 0, t.pilih(['#b8231a', '#1b4f9c', '#e9e2d4']), Math.abs(z)); }
  for (let i = 0; i < 9; i++) { const x = -3 + t.rng() * 6.4, z = 8 - t.rng() * 60; t.pasang(new THREE.PlaneGeometry(0.26, 0.34), kasar(T.poster(i), 0), x, 0.016, z, 0, -Math.PI / 2, t.rng() * 6); } // kertas berserakan
  for (const [x, z] of [[3.9, -4], [3.95, -4.6], [3.75, -17.5]] as const) { t.pasang(new RoundedBoxGeometry(0.42, 0.8, 0.42, 3, 0.05), polos('#4a5a52', 0.6), x, 0.4, z); t.pasang(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), HITAM, x, 0.81, z); t.noda(x, z, 0.5); t.padat(x, z, 0.5, 0.5); }
  for (let i = 0; i < 5; i++) t.balok(0.42, 0.3, 0.55, kasar(T.kayu('#a4733c', 95 + i), 1), -3.6 + (i % 2) * 0.08, 0.3 * (i % 3), 0.95 - Math.floor(i / 3) * 0.6, 1, (t.rng() - 0.5) * 0.2);
  papanGantung(t, -11, '1・2 のりば ↑', 'JALUR SENJA  SHINJUKU', '#13161f', '#ffffff', 3.2, 0, 3.75); papanGantung(t, -15.2, '出口 ↓', 'PINTU KELUAR', '#e2b742', '#15100f', 2.4, -1.8, 2.75);
  for (let z = -23; z > -70; z -= 12) { papanGantung(t, z, '← 1  新宿方面', 'SHINJUKU', '#13161f', '#ffffff', 2.1, -2, 3.3); papanGantung(t, z, '成城方面  2 →', 'SEIJO', '#13161f', '#ffffff', 2.1, 2.5, 3.3); }
}

const KATA = ['カラオケ', '焼肉', '麻雀', 'ラーメン', '喫茶', '質屋', '酒場', '薬局', '古着', '映画', '占い', '時計'];
/** Lorong gedung di luar: muka bertekstur, papan tegak yang menyala, tiang, dan kabel. */
function kota(t: Tukang): void {
  const muka = ['#8c7d70', '#94604f', '#5c686b', '#a3957c', '#6d626b', '#8b8984'].map((w, i) => kasar(T.gedung(w, 200 + i), 1.6)), atasGedung = polos('#2c2328', 0.95);
  const gedung = (x: number, z: number, w: number, h: number, d: number) => { const m = t.pilih(muka), a = t.balok(w, h, d, [m, m, atasGedung, atasGedung, m, m], x, -1.3, z, 1), uv = a.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 12); };
  // Lorong depan: gedung menempel di atas toko kiri, dan deret bercelah di kanan supaya matahari jatuh berpetak.
  for (const [z, w, h] of [[7.4, 5.4, 12], [2.2, 4.8, 9], [-3.1, 5.6, 15], [-9.9, 7.8, 10.5]] as const) { gedung(-7.4, z, 5.6, h, w); geser(t, 5); }
  for (const [z, w, h] of [[9.5, 5, 7], [-0.2, 3.4, 5], [-8.6, 3.4, 6.2]] as const) gedung(11.4, z, 5, h, w);
  papanLorong(t);
  for (let z = 14; z > -120; z -= 9) { gedung(-19 - t.rng() * 2, z, 10, 15 + t.rng() * 17, 8.6); if (z < -16) gedung(20 + t.rng() * 3, z, 9, 4.5 + t.rng() * (z < -84 ? 20 : 4.4), 7.4); gedung(-33, z, 12, 30 + t.rng() * 14, 8.8); }
  for (let i = 0; i < 9; i++) gedung(-28 + i * 7, -128 - t.rng() * 10, 6.7, 16 + t.rng() * 28, 10);
  let k = 0;
  for (let z = -20; z > -100; z -= 5.5) for (const sisi of [-1, 1]) {
    const [dasar, huruf] = t.pilih([['#c23a30', '#fff3dc'], ['#e2b742', '#1c1210'], ['#14366f', '#ffe9a8'], ['#efe4cd', '#b3211a'], ['#0f6f68', '#fff3dc'], ['#1a1416', '#ff5a3c']] as const);
    const h = 3 + t.rng() * 2.6, w = 0.95 + t.rng() * 0.35, m = nyala(T.papan({ teks: KATA[k++ % KATA.length]!, dasar, huruf, tegak: true, nyala: true }, 256, Math.round((256 * h) / w), 300 + k), 0.9), x = sisi < 0 ? -13.2 : 14.9, y = sisi < 0 ? 3.5 + t.rng() * 5 : 1.6 + t.rng() * 1.6;
    t.pasang(new THREE.BoxGeometry(w, h, 0.24), [HITAM, HITAM, HITAM, HITAM, m, m], x, y + h / 2, z);
  }
  for (let z = 4; z > -90; z -= 14) { t.pasang(new THREE.CylinderGeometry(0.13, 0.17, 10, 12), KREM, 10.4, 3.7, z); t.balok(1.9, 0.12, 0.12, BESI, 10.4, 7.6, z); t.pasang(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 16), BESI, 10.75, 6.6, z); }
  for (const [x, y] of [[9.6, 7.7], [10.1, 7.75], [11.2, 7.7], [-4.8, 5.4], [6.6, 5.4], [-6.7, 5.7]] as const) t.balok(0.035, 0.035, 110, HITAM, x, y, -40);
  for (let z = -16; z > -88; z -= 2.6) t.balok(0.08, 1.5, 0.08, BESI, 9.4, -1.3, z); for (const y of [-0.4, 0.12]) t.balok(0.05, 0.05, 74, BESI, 9.4, y, -51);
}

function geser(t: Tukang, y: number): void { t.group.children.at(-1)!.position.y += y; }
/** Papan yang menjorok bertumpuk di atas lorong, spanduk, balkon, dan lampu jalan bulat. */
function papanLorong(t: Tukang): void {
  const isi = [[8.6, 4.2, 4.2, 1.1, '焼肉', '#efe4cd', '#b3211a'], [6.4, 4.6, 5.4, 1, 'カラオケ', '#c23a30', '#fff3dc'], [4.2, 4.1, 3, 1.2, '麻雀', '#14366f', '#ffe9a8'], [1.6, 4.4, 5, 0.95, 'ラーメン', '#e2b742', '#1c1210'], [-0.9, 4.1, 3.4, 1.15, '古着', '#0f6f68', '#fff3dc'], [-3, 5, 5.6, 1, '夜行喫茶', '#c23a30', '#fff3dc'], [-5.6, 4.2, 3.2, 1.1, '占い', '#5b2a6e', '#ffd95e'], [-8.2, 4.6, 4.8, 1, 'まんが', '#e2b742', '#b3211a'], [-11, 4.2, 4, 1, '薬局', '#1c7a3e', '#fff3dc']] as const;
  isi.forEach(([z, y, h, w, teks, dasar, huruf], i) => {
    const m = nyala(T.papan({ teks, dasar, huruf, tegak: true, nyala: true }, 256, Math.round((256 * h) / w), 400 + i), 0.86);
    t.pasang(new THREE.BoxGeometry(w, h, 0.26), [HITAM, HITAM, HITAM, HITAM, m, m], -4.5 + w / 2 + (i % 3) * 0.12, y + h / 2, z);
    for (const s of [0.25, 0.75]) t.balok(0.5, 0.05, 0.05, BESI, -4.6, y + h * s, z);
    if (i % 2) { const q = nyala(T.papan({ teks: KATA[(i * 5) % KATA.length]!, dasar: huruf, huruf: dasar, tegak: true, nyala: true }, 256, 900, 430 + i), 0.86); t.pasang(new THREE.BoxGeometry(0.95, 3.4, 0.24), [HITAM, HITAM, HITAM, HITAM, q, q], 8.35, 3.6 + (i % 4), z); }
  });
  for (const z of [5.2, -2, -7]) { t.balok(1, 0.12, 2.2, KREM, -4.2, 6.2, z, 2); for (let k = 0; k < 9; k++) t.balok(0.04, 0.85, 0.04, KREM, -3.74, 6.3, z - 1.05 + k * 0.26); t.balok(0.06, 0.06, 2.2, KREM, -3.74, 7.15, z); }
  for (const [x, z] of [[2.75, -2.6], [-2.75, -8.6], [2.75, -12.6]] as const) lampuJalan(t, x, z);
}
function lampuJalan(t: Tukang, x: number, z: number): void {
  t.pasang(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 16), KREM, x, 2.2, z); t.pasang(new THREE.CylinderGeometry(0.13, 0.15, 0.5, 16), KREM, x, 0.25, z); t.noda(x, z, 0.4); t.padat(x, z, 0.2, 0.2);
  t.balok(1.3, 0.07, 0.07, KREM, x, 4.3, z); const kuning = kasar(T.papan({ teks: '夕市', dasar: '#e2b24a', huruf: '#7a1a14', tegak: true }, 256, 512, 77), 0.2, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) { t.pasang(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshStandardMaterial({ color: '#f6f4ef', emissive: '#fff3e2', emissiveIntensity: 0.5 }), x + s * 0.62, 4.5, z); t.bidang(0.5, 1, kuning, x + s * 0.36, 3.6, z); }
}

/** Semua benda diam dengan bahan sama menjadi satu mesh: ribuan panggilan gambar tinggal ratusan. */
function gabung(asal: THREE.Group): THREE.Group {
  interface Tumpuk { readonly m: Mat; readonly contoh: THREE.Mesh; readonly geo: THREE.BufferGeometry[] }
  const tumpuk = new Map<string, Tumpuk>(), hasil = new THREE.Group();
  asal.updateMatrixWorld(true);
  asal.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.InstancedMesh) { hasil.add(o.clone()); return; }
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld) as THREE.BufferGeometry, banyak = Array.isArray(o.material);
    for (const bagian of banyak ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }]) {
      const m = (banyak ? o.material[bagian.materialIndex ?? 0] : o.material) as Mat, k = `${m.uuid}${o.castShadow}${o.receiveShadow}${o.renderOrder}`, potong = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'uv']) { const a = g.getAttribute(n), s = a.itemSize; potong.setAttribute(n, new THREE.BufferAttribute((a.array as Float32Array).slice(bagian.start * s, bagian.count === Infinity ? undefined : (bagian.start + bagian.count) * s), s)); }
      const t: Tumpuk = tumpuk.get(k) ?? { m, contoh: o, geo: [] }; t.geo.push(potong); tumpuk.set(k, t);
    }
  });
  for (const { m, contoh, geo } of tumpuk.values()) { const x = new THREE.Mesh(mergeGeometries(geo)!, m); x.castShadow = contoh.castShadow; x.receiveShadow = contoh.receiveShadow; x.renderOrder = contoh.renderOrder; hasil.add(x); }
  return hasil;
}

export function bangunStasiun(): Stasiun {
  const t = new Tukang();
  lantai(t); dindingAula(t); toko(t); gerbang(t); atap(t); isian(t); kota(t);
  const kereta = createTrainView({ color: '#d9291c', letter: 'V', kind: 'lokal', underground: false, seed: 4 });
  kereta.setDestination('Shinjuku'); kereta.setPassengers([0.3, 0.6, 0.5, 0.2]); kereta.group.position.set(-6.67, -0.02, -84);
  kereta.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  t.padat(PERON[0] - 0.3, -50, 0.6, 72); t.padat(PERON[1] + 0.3, -50, 0.6, 72);
  const group = gabung(t.group); group.add(kereta.group);
  return { group, halangan: t.halangan };
}
