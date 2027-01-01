import * as THREE from 'three';
import type { Platform, Prop, StationPlan } from '../../types.ts';
import { BESI, HIJAU, HIJAU_MUDA, HIJAU_TUA, HITAM, KUNING, Tukang, dalam, gabung, pijar, polos } from '../../seni/alat.ts';
import { kolom, simpul } from '../../seni/bagian.ts';
import { kemasan } from '../../seni/label.ts';
import { kotakLampu } from '../../seni/papan.ts';
import { clockSpots } from '../station/platform-detail.ts';
import type { Aset, NamaModel } from './bagian.ts';
import { HURUF, NAMA, POSTER, UBIN_HIJAU, rakit, ulangi } from './peron-alat.ts';

const TIANG = 3.72, tengah = (r: Prop['rect']): readonly [number, number] => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];

/** Tiang baja di atas umpak lebar, dengan siku ke rusuk atap dan kotak tombol darurat. */
function tiang(t: Tukang): void {
  t.bergaris(() => { t.balok(1.3, 0.42, 0.62, HIJAU_TUA, 0, 0, 0); t.balok(1.36, 0.06, 0.68, HIJAU_MUDA, 0, 0.42, 0); t.rakit(0, 0.1, 0, 0, () => kolom(t, TIANG - 0.1, 0.32)); });
  for (const s of [-1, 1] as const) {
    const siku = t.balok(1.75, 0.1, 0.1, HIJAU, s * 0.78, 3.6, 0); siku.rotation.z = s * 0.62; t.balok(0.3, 0.06, 0.18, HIJAU_TUA, s * 1.5, 4, 0);
    t.rakit(0, TIANG, s * 0.16, Math.PI / 2, () => simpul(t, 0.55, -s as 1 | -1));
    t.balok(0.09, 0.3, 0.2, polos('#b5342a'), s * 0.225, 1.25, 0); t.balok(0.02, 0.09, 0.09, KUNING, s * 0.275, 1.36, 0);
    for (const k of [-0.36, 0.36]) t.balok(0.06, 1.4, 0.05, HIJAU, k, 0.48, s * 0.215);
  }
}
/** Papan nama stasiun di antara dua bangku yang saling membelakangi. */
function papanBangku(t: Tukang, x: number, z: number): void {
  t.bergaris(() => t.rakit(x, 1.62, z, Math.PI / 2, () => { kotakLampu(t, 1.96, 0.62, 0.12, NAMA[1], true, HIJAU_TUA, NAMA[0]); for (const s of [-1, 1]) { t.balok(0.07, 1.98, 0.07, HIJAU, s * 0.72, -1.62, 0); t.balok(0.2, 0.05, 0.2, HIJAU_TUA, s * 0.72, -1.62, 0); } }));
}
/** Kucing pembawa rezeki: satu kaki terangkat, kalung merah, dan koin. Tingginya kira-kira 0,46 m. */
export function kucing(t: Tukang, x: number, y: number, z: number, ry: number): void {
  const bola = (r: number, m: THREE.Material, u: number, v: number, w: number, sy = 1) => { t.pasang(new THREE.SphereGeometry(r, 14, 9), m, [u, v, w]).scale.y = sy; }, putih = dalam('#f4efe4'), merah = dalam('#c23a2e'), gelap = dalam('#26202a');
  t.rakit(x, y, z, ry, () => {
    t.bergaris(() => { bola(0.135, putih, 0, 0.14, 0, 1.05); bola(0.115, putih, 0, 0.34, 0.01, 0.92); for (const s of [-1, 1]) { t.pasang(new THREE.ConeGeometry(0.045, 0.08, 4), putih, [s * 0.068, 0.455, 0], [0, 0.785, -s * 0.25]); bola(0.042, putih, s * 0.07, 0.035, 0.1, 0.7); } t.pipa([0.12, 0.2, 0.03], [0.15, 0.4, 0.07], 0.034, putih, 10); bola(0.043, putih, 0.15, 0.415, 0.08); });
    t.pasang(new THREE.TorusGeometry(0.088, 0.016, 6, 20), merah, [0, 0.255, 0.01], [Math.PI / 2, 0, 0]); bola(0.024, dalam('#e2b341'), 0, 0.235, 0.105);
    t.pasang(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 18), dalam('#e2b341'), [-0.035, 0.13, 0.142], [Math.PI / 2, 0, 0]).scale.z = 1.35; for (const s of [-1, 1]) { bola(0.014, gelap, s * 0.042, 0.355, 0.112, 1.3); t.pasang(new THREE.ConeGeometry(0.024, 0.045, 4), merah, [s * 0.068, 0.452, 0.014], [0, 0.785, -s * 0.25]); }
    bola(0.011, merah, 0, 0.33, 0.121); for (const s of [-1, 1]) for (const k of [0, 1]) t.pipa([s * 0.05, 0.325 - k * 0.014, 0.108], [s * 0.115, 0.332 - k * 0.028, 0.075], 0.003, gelap, 4);
  });
}
/** Satu sisi kios (+z): meja, barang, rak belakang, tirai, dan papan nama. */
function sisiKios(t: Tukang): void {
  t.balok(3, 1.1, 0.12, dalam('#d9c9a8'), 0, 0.94, 0.07);
  t.balok(3.02, 0.12, 0.02, HIJAU_TUA, 0, 0, 0.985); for (let k = 0; k < 5; k++) t.balok(0.5, 0.5, 0.02, dalam(['#c9b78c', '#b8564a', '#d9d2c2', '#5b7391', '#c9ab62'][k]!), -1.16 + k * 0.58, 0.24, 0.985);
  for (let k = 0; k < 5; k++) t.balok(0.4, 0.11, 0.005, dalam('#26202a'), -1.16 + k * 0.58, 0.55, 0.998);
  for (const y of [1.2, 1.5, 1.8]) { t.balok(2.86, 0.025, 0.22, dalam('#a97a55'), 0, y - 0.025, 0.24); t.balok(2.86, 0.035, 0.012, dalam('#f0e8d6'), 0, y - 0.045, 0.355); for (let k = 0; k < 14; k++) kemasan(t, k * 3 + Math.round(y * 10), -1.33 + k * 0.205, y, 0.27); }
  for (let j = 0; j < 2; j++) { t.balok(2, 0.05 + (1 - j) * 0.05, 0.22, dalam('#a97a55'), -0.42, 0.94, 0.62 + j * 0.24); for (let k = 0; k < 9; k++) kemasan(t, k * 5 + j * 3, -1.3 + k * 0.22, 0.99 + (1 - j) * 0.05, 0.6 + j * 0.25, 0.92); }
  kucing(t, 1.18, 0.94, 0.72, -0.2); t.balok(0.3, 0.16, 0.26, dalam('#e4ded0'), 0.8, 0.94, 0.55); t.balok(0.26, 0.12, 0.02, dalam('#26202a'), 0.8, 1.1, 0.5); t.balok(0.22, 0.02, 0.16, dalam('#5b7391'), 0.8, 0.94, 0.8);
  for (let k = 0; k < 15; k++) t.balok(0.195, 0.22, 0.02, polos(k % 2 ? '#d8cfbd' : '#b5463a'), -1.4 + k * 0.2, 1.98, 0.97);
  t.balok(2.8, 0.03, 0.16, pijar('#fff0cf'), 0, 2.16, 0.5); t.rakit(0, 2.355, 1.2, 0, () => kotakLampu(t, 2.9, 0.34, 0.08, HURUF.kios, false, HIJAU_TUA));
}
function kios(t: Tukang, prop: Prop, y: number): void {
  const [x, z] = tengah(prop.rect);
  t.bergaris(() => { t.balok(1.98, 0.88, 3, UBIN_HIJAU, x, y, z, 1); t.balok(2, 0.06, 3, polos('#8a5a40'), x, y + 0.88, z); t.balok(2.3, 0.36, 3.2, HIJAU_TUA, x, y + 2.2, z); t.balok(2.56, 0.05, 3.35, HIJAU_MUDA, x, y + 2.53, z); for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.09, 1.3, 0.09, HIJAU, x + a * 0.95, y + 0.92, z + b * 1.45); });
  for (const s of [-1, 1]) { t.rakit(x, y + 2.365, z + s * 1.62, s < 0 ? Math.PI : 0, () => kotakLampu(t, 2, 0.32, 0.06, HURUF.kios, false, HIJAU_TUA)); t.balok(1.7, 1.26, 0.05, dalam('#d9c9a8'), x, y + 0.94, z + s * 1.46); t.rakit(x, y + 1.55, z + s * 1.5, s < 0 ? Math.PI : 0, () => kotakLampu(t, 0.8, 1.1, 0.03, POSTER[s < 0 ? 1 : 6]!, false, polos('#6a6870'))); }
}
/** Rumah jam digital (angkanya digambar `createBoards`), dan jam bulat bermuka dua. */
function rumahJam(t: Tukang, p: Platform): void {
  for (const { x, z } of clockSpots(p)) { t.bergaris(() => t.balok(1.24, 0.42, 0.16, HITAM, x, 2.64, z)); for (const s of [-1, 1]) t.balok(0.04, 0.7, 0.04, BESI, x + s * 0.4, 3.05, z); }
}
const JAM = 2.46;
function jamBulat(p: Platform): { readonly group: THREE.Group; waktu(time: number): void } {
  const t = new Tukang(), group = new THREE.Group(), jarum: { readonly s: number; readonly jam: THREE.Mesh; readonly menit: THREE.Mesh }[] = [], gelap = pijar('#211f26');
  t.bergaris(() => { t.pasang(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 28), HITAM, [0, 0, 0], [Math.PI / 2, 0, 0]); }); t.balok(0.045, 1.3, 0.045, BESI, 0, 0.3, 0);
  for (const s of [0, Math.PI]) t.rakit(0, 0, 0, s, () => { t.pasang(new THREE.CircleGeometry(0.28, 28), pijar('#e6e1d6'), [0, 0, 0.082]); for (let k = 0; k < 12; k++) { const a = (k / 6) * Math.PI; t.pasang(new THREE.BoxGeometry(0.018, k % 3 ? 0.03 : 0.06, 0.006), gelap, [Math.sin(a) * 0.23, Math.cos(a) * 0.23, 0.086], [0, 0, -a]); } });
  group.add(gabung(t.group)); group.position.set((p.area.x0 + p.area.x1) / 2, JAM, p.area.z1 - 49); // di dekat tiang, jauh dari papan arah supaya tidak menutupinya
  const buat = (l: number, w: number) => new THREE.BoxGeometry(w, l, 0.006).translate(0, l * 0.38, 0), pendek = buat(0.15, 0.028), panjang = buat(0.23, 0.018);
  for (const s of [1, -1]) { const jam = new THREE.Mesh(pendek, gelap), menit = new THREE.Mesh(panjang, gelap); jam.position.z = s * 0.092; menit.position.z = s * 0.098; group.add(jam, menit); jarum.push({ s, jam, menit }); }
  return { group, waktu(time) { const h = (time / 3600) % 12; for (const { s, jam, menit } of jarum) { jam.rotation.z = -s * (h / 6) * Math.PI; menit.rotation.z = -s * (h % 1) * 2 * Math.PI; } } };
}

const SISI_KIOS = rakit(sisiKios), BADAN_TIANG = rakit(tiang);
export interface Isi { readonly group: THREE.Group; /** Salinan model: geometrinya milik `Aset`. */ readonly pinjaman: THREE.Group; waktu(time: number): void }
/** Benda di denah peron, tepat di kotaknya. */
export function buatIsi(plan: StationPlan, p: Platform, aset: Aset): Isi {
  const t = new Tukang(), group = new THREE.Group(), pinjaman = new THREE.Group(), jam = jamBulat(p), props = plan.props.filter((q) => q.y === p.y), jenis = (k: Prop['kind']) => props.filter((q) => q.kind === k);
  const taruh = (n: NamaModel, x: number, z: number, ry: number, varian?: 'biru' | 'krem') => { const m = aset.model(n, varian); m.position.set(x, 0, z); m.rotation.y = ry; pinjaman.add(m); };
  jenis('pilar').forEach((q, i) => { const [x, z] = tengah(q.rect); for (const s of [0, 1]) t.rakit(x, 1.33, z + (s ? -0.27 : 0.27), s * Math.PI, () => { kotakLampu(t, 0.98, 1.36, 0.05, POSTER[(i * 2 + s * 5) % 8]!, false, polos('#6a6870')); t.balok(0.97, 1.35, 0.03, HIJAU_TUA, 0, -0.675, -0.035); }); t.noda(x, z, 0.9, 0.55); });
  for (const q of jenis('bangku')) { const [x, z] = tengah(q.rect); for (const s of [-1, 1]) { taruh('SM_Bangku', x + s * 0.73, z, s * Math.PI / 2); t.noda(x + s * 0.73, z, 0.36, 1.05); } papanBangku(t, x, z); }
  for (const q of jenis('mesin-minuman')) { const [x, z] = tengah(q.rect); t.balok(0.46, 1.84, 1.86, HIJAU_TUA, x, 0, z); for (const s of [-1, 1]) t.rakit(x, 1.1, z + s * 1.0, s < 0 ? Math.PI : 0, () => kotakLampu(t, 0.9, 1.25, 0.03, POSTER[s < 0 ? 3 : 2]!, false, polos('#6a6870'))); t.noda(x, z, 1.15, 1.15); ([[1, 0.5], [1, -0.5, 'biru'], [-1, 0.5, 'krem'], [-1, -0.5]] as const).forEach(([s, d, v]) => taruh('SM_MesinMinum', x + s * 0.615, z + d, s * Math.PI / 2, v)); }
  for (const q of jenis('kios')) { const [x, z] = tengah(q.rect); kios(t, q, 0); t.noda(x, z, 1.15, 1.7); group.add(ulangi([[x, 0, z, Math.PI / 2], [x, 0, z, -Math.PI / 2]], SISI_KIOS)); }
  rumahJam(t, p);
  group.add(gabung(t.group), ulangi(jenis('pilar').map((q) => { const [x, z] = tengah(q.rect); return [x, 0, z]; }), BADAN_TIANG), jam.group);
  return { group, pinjaman, waktu: jam.waktu };
}
