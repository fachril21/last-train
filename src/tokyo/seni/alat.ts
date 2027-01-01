import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/rng.ts';
import { type ToonOptions, garisTepi, toon } from './toon.ts';
import { sentuh } from './lukis.ts';
import { bersinar } from './olah.ts';

export type Mat = THREE.Material;
export interface Balok { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly tinggi?: number } // tinggi (meter) hanya untuk benda yang bisa menutupi kamera
type XYZ = readonly [number, number, number];

/** Bayangan benda diam: sejuk netral, dan sedikit lebih redup daripada tokoh. */
export const TEDUH = '#747d98';
export const lukisan = (map: THREE.Texture, warna: THREE.ColorRepresentation = '#fff', extra: ToonOptions = {}): Mat => toon({ map, warna, bayangan: TEDUH, tepi: 0, ...extra });
const NYALA = new Map<string, THREE.MeshBasicMaterial>();
/** Permukaan yang memancarkan cahaya sendiri, misalnya papan toko. */
export function nyala(map: THREE.Texture, kuat = 0.86): Mat {
  const k = `${map.uuid}${kuat}`, m = NYALA.get(k) ?? bersinar(new THREE.MeshBasicMaterial({ map, color: new THREE.Color(kuat, kuat, kuat) }));
  NYALA.set(k, m); return m;
}

/** Semua warna polos berbagi satu tekstur palet, jadi ribuan bagian kecil tetap satu panggilan gambar. */
const SISI = 32, PALET = document.createElement('canvas'), KOTAK = new Map<string, Mat>(), PIJAR = new Map<string, Mat>(), DALAM = new Map<string, Mat>();
PALET.width = PALET.height = SISI;
const paletTex = new THREE.CanvasTexture(PALET);
paletTex.colorSpace = THREE.SRGBColorSpace; paletTex.minFilter = paletTex.magFilter = THREE.NearestFilter; paletTex.generateMipmaps = false;
const PALET_TOON = lukisan(paletTex), PALET_PIJAR = bersinar(new THREE.MeshBasicMaterial({ map: paletTex })), PALET_DALAM = toon({ map: paletTex, bayangan: '#e2cfb4' });
/** Warna polos lingkungan ditahan: kurang jenuh dan sedikit lebih gelap, supaya tokoh menonjol. */
function redup(warna: string): string {
  const c = new THREE.Color(warna), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  return `#${c.lerp(new THREE.Color(l, l, l), 0.24).multiplyScalar(0.8).getHexString()}`;
}
function tanda(peta: Map<string, Mat>, warna: string, asli: Mat): Mat {
  const ada = peta.get(warna); if (ada) return ada;
  const i = KOTAK.size + PIJAR.size + DALAM.size; if (i >= SISI * SISI) throw new Error('Palet warna penuh');
  const c = PALET.getContext('2d')!; c.fillStyle = asli === PALET_PIJAR ? warna : redup(warna); c.fillRect(i % SISI, Math.floor(i / SISI), 1, 1); paletTex.needsUpdate = true;
  const m = new THREE.MeshBasicMaterial({ color: warna }); m.userData = { asli, u: ((i % SISI) + 0.5) / SISI, v: 1 - (Math.floor(i / SISI) + 0.5) / SISI };
  peta.set(warna, m); return m;
}
export const polos = (warna: string): Mat => tanda(KOTAK, warna, PALET_TOON);
export const pijar = (warna: string): Mat => tanda(PIJAR, warna, PALET_PIJAR);
/** Benda di dalam toko: sisi teduhnya hampir seterang sisi terang, karena di sana ada lampu. */
export const dalam = (warna: string): Mat => tanda(DALAM, warna, PALET_DALAM);
export const BESI = polos('#3b3a42'), HITAM = polos('#211f26'), KUNING = polos('#d3ac45'), KREM = polos('#b9b5ab'), PUTIH = polos('#d3cfc6'), MERAH = polos('#b5342a'), ABU = polos('#85848a'), HIJAU = polos('#466a5f'), HIJAU_MUDA = polos('#5b8175'), HIJAU_TUA = polos('#30504a');

export class Tukang {
  readonly group = new THREE.Group();
  readonly halangan: Balok[] = [];
  readonly rng = mulberry32(20);
  private garis = false;
  private sunyi = false;
  private kini: THREE.Group = this.group;
  private readonly bulat = new THREE.MeshBasicMaterial({ map: sentuh(), transparent: true, depthWrite: false, color: '#241c28', opacity: 0.8 });

  /** Merakit bagian dalam sumbu sendiri: +z = depan. */
  rakit(x: number, y: number, z: number, ry: number, isi: () => void): THREE.Group {
    const g = new THREE.Group(), lama = this.kini; g.position.set(x, y, z); g.rotation.y = ry;
    lama.add(g); this.kini = g; isi(); this.kini = lama;
    return g;
  }
  /** Benda yang dirakit di sini mendapat garis tepi seperti model Blender. */
  bergaris(isi: () => void): void { this.garis = true; isi(); this.garis = false; }
  /** Bangunan jauh tidak menjatuhkan bayangan ke stasiun, jadi tingginya bebas. */
  tanpaBayangan(isi: () => void): void { this.sunyi = true; isi(); this.sunyi = false; }
  pasang(g: THREE.BufferGeometry, m: Mat | Mat[], [x, y, z]: XYZ, [rx, ry, rz]: XYZ = [0, 0, 0]): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = !this.sunyi; mesh.receiveShadow = true; mesh.userData.garis = this.garis;
    this.kini.add(mesh);
    return mesh;
  }
  /** Balok dengan tekstur berskala meter. (x, z) tengah, y = alas. */
  balok(w: number, h: number, d: number, m: Mat | Mat[], x: number, y: number, z: number, meter = 2, ry = 0): THREE.Mesh {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute('uv'), n = g.getAttribute('normal');
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
      uv.setXY(i, (uv.getX(i) * a) / meter, (uv.getY(i) * b) / meter);
    }
    return this.pasang(g, m, [x, y + h / 2, z], [0, ry, 0]);
  }
  tabung(r: number, h: number, m: Mat, x: number, y: number, z: number, atas = r, seg = 14): THREE.Mesh { return this.pasang(new THREE.CylinderGeometry(atas, r, h, seg), m, [x, y + h / 2, z]); }
  bidang(w: number, h: number, m: Mat, p: XYZ, r: XYZ = [0, 0, 0]): THREE.Mesh { const q = this.pasang(new THREE.PlaneGeometry(w, h), m, p, r); q.castShadow = false; return q; }
  /** Pipa lurus antara dua titik. */
  pipa(a: XYZ, b: XYZ, r: number, m: Mat, seg = 8): void {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), arah = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, arah.length(), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.normalize()));
    const t = p.add(q).multiplyScalar(0.5); this.pasang(g, m, [t.x, t.y, t.z]);
  }
  /** Paku keling: kepala segi enam di muka yang menghadap `r`. */
  keling(titik: readonly XYZ[], r: XYZ, m: Mat, besar = 0.018): void { for (const p of titik) this.pasang(new THREE.CylinderGeometry(besar * 0.7, besar, besar * 0.9, 6), m, p, r).castShadow = false; }
  padat(x: number, z: number, w: number, d: number, tinggi = 0): void { this.halangan.push({ tinggi, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }); }
  noda(x: number, z: number, rx: number, rz = rx, y = 0.014): void { const q = this.bidang(rx * 2, rz * 2, this.bulat, [x, y, z], [-Math.PI / 2, 0, 0]); q.userData.garis = false; q.renderOrder = 1; q.receiveShadow = false; }
  pilih<A>(list: readonly A[]): A { return list[Math.floor(this.rng() * list.length)]!; }
}

interface Tumpuk { readonly m: Mat; readonly contoh: THREE.Mesh; readonly geo: THREE.BufferGeometry[] }
function potong(g: THREE.BufferGeometry, mulai: number, banyak: number, tanda: Mat['userData']): THREE.BufferGeometry {
  const hasil = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'uv']) { const a = g.getAttribute(n), s = a.itemSize; hasil.setAttribute(n, new THREE.BufferAttribute((a.array as Float32Array).slice(mulai * s, banyak === Infinity ? undefined : (mulai + banyak) * s), s)); }
  if (tanda.asli) { const uv = hasil.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, tanda.u, tanda.v); }
  return hasil;
}
/** Normal rata-rata per titik supaya garis tepi tidak pecah di sudut balok. */
function kulitGaris(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), jumlah = new Map<string, THREE.Vector3>(), kunci = Array.from({ length: p.count }, (_, i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`), halus = new Float32Array(p.count * 3), v = new THREE.Vector3();
  kunci.forEach((k, i) => jumlah.set(k, (jumlah.get(k) ?? new THREE.Vector3()).add(v.fromBufferAttribute(n, i)))); kunci.forEach((k, i) => v.copy(jumlah.get(k)!).normalize().toArray(halus, i * 3));
  const hasil = new THREE.BufferGeometry(); hasil.setAttribute('position', p); hasil.setAttribute('normal', n); hasil.setAttribute('_halus', new THREE.BufferAttribute(halus, 3)); return hasil;
}
/** Semua benda diam dengan bahan sama menjadi satu mesh: ribuan panggilan gambar tinggal puluhan. */
export function gabung(asal: THREE.Group): THREE.Group {
  const tumpuk = new Map<string, Tumpuk>(), hasil = new THREE.Group(), kulit: THREE.BufferGeometry[] = [];
  asal.updateMatrixWorld(true);
  asal.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld) as THREE.BufferGeometry, banyak = Array.isArray(o.material);
    if (o.userData.garis) kulit.push(kulitGaris(g));
    for (const b of banyak ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }]) {
      const tandaan = (banyak ? o.material[b.materialIndex ?? 0] : o.material) as Mat, m = (tandaan.userData.asli as Mat | undefined) ?? tandaan, k = `${m.uuid}${o.castShadow}${o.receiveShadow}${o.renderOrder}`;
      const t: Tumpuk = tumpuk.get(k) ?? { m, contoh: o, geo: [] }; t.geo.push(potong(g, b.start, b.count, tandaan.userData)); tumpuk.set(k, t);
    }
  });
  for (const { m, contoh, geo } of tumpuk.values()) { const x = new THREE.Mesh(mergeGeometries(geo)!, m); x.castShadow = contoh.castShadow; x.receiveShadow = contoh.receiveShadow; x.renderOrder = contoh.renderOrder; hasil.add(x); }
  if (kulit.length) hasil.add(new THREE.Mesh(mergeGeometries(kulit)!, garisTepi({ tebal: 1.8, jauh: 26 })));
  return hasil;
}
