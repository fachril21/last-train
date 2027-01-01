import * as THREE from 'three';
import type { StationPlan } from '../../types.ts';
import { toon } from '../../seni/toon.ts';
import { BONE_NAMES } from '../dimas.ts';
import { shadowTexture } from '../character.ts';
import { FIXED, type Wardrobe, dress } from './palette.ts';
import { type CrowdInput, CrowdSim } from './sim.ts';
import { Stage } from './state.ts';
import { type Badan, WARNA, badanSiap } from './toon-badan.ts';
import { Langkah, TULANG, type Tubuh } from './toon-pose.ts';
import type { Crowd } from './view.ts';

export { muatOrang } from './toon-badan.ts';

const MAKS = 260, MAKS_DEKAT = 32, AWAL = 12, TERDEKAT = 5, TERJAUH = 18, ANGKAT = 0.018, BARIS = 64, SUDUT = 0.4; // meter dari lensa; BARIS: matriks per baris tekstur; SUDUT: cosinus, sedikit lebih lebar dari layar
const TANGAN = BONE_NAMES.indexOf('foreL') * 16, PONSEL = new THREE.Matrix4().makeRotationX(-0.5).setPosition(0.2, 0.77, 0.05);

/** Banyak orang berbadan sama pada satu tingkat detail: badan, garis tepi, dan bayangannya masing-masing satu draw call. */
class Rombongan {
  readonly mesh: readonly THREE.SkinnedMesh[];
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly orang: THREE.InstancedBufferAttribute;
  private jumlah = 0;
  constructor(bentuk: THREE.BufferGeometry, b: Badan, rangka: THREE.Skeleton, muat: number) {
    this.orang = new THREE.InstancedBufferAttribute(new Float32Array(muat * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.geometry.setIndex(bentuk.getIndex());
    for (const [nama, a] of Object.entries(bentuk.attributes)) this.geometry.setAttribute(nama, a);
    this.geometry.setAttribute('iOrang', this.orang);
    this.mesh = [b.kulit, b.garis].map((bahan) => {
      const m = new THREE.SkinnedMesh(this.geometry, bahan);
      m.bind(rangka, new THREE.Matrix4());
      m.frustumCulled = false; m.boundingSphere = new THREE.Sphere(); // tanpa ini three menghitungnya dari tulang, yang di sini kosong
      m.castShadow = m.receiveShadow = bahan === b.kulit; m.customDepthMaterial = b.bayang; m.name = bahan === b.garis ? 'garis' : 'orang';
      return m;
    });
  }
  kosongkan(): void { this.jumlah = 0; }
  tambah(tulang: number, warna: number, muncul: number): void { this.orang.setXYZ(this.jumlah++, tulang, warna, muncul); }
  /** `visible` tidak disentuh: mode ringan boleh mematikan mesh bernama 'garis' sekali saja. */
  kirim(): void { this.geometry.instanceCount = this.jumlah; this.orang.needsUpdate = true; }
  /** Bentuk badan dipakai kerumunan lain: hanya milik sendiri yang dilepas. */
  dispose(): void {
    this.geometry.setIndex(null);
    for (const nama of Object.keys(this.geometry.attributes)) if (nama !== 'iOrang') this.geometry.deleteAttribute(nama);
    this.geometry.dispose();
  }
}

function buatRangka(orang: number): { readonly rangka: THREE.Skeleton; readonly data: Float32Array; readonly tekstur: THREE.DataTexture } {
  const data = new Float32Array(BARIS * 16 * Math.max(1, Math.ceil((orang * TULANG) / BARIS))), tekstur = new THREE.DataTexture(data, BARIS * 4, data.length / (BARIS * 16), THREE.RGBAFormat, THREE.FloatType), rangka = new THREE.Skeleton([]);
  rangka.boneTexture = tekstur;
  rangka.update = () => {}; // matriksnya ditulis langsung oleh Langkah
  return { rangka, data, tekstur };
}

function ponsel(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.072, 0.15, 0.009), warna = new Float32Array(g.getAttribute('position').count * 3).fill(0.03);
  for (let i = 16; i < 20; i++) warna.set([0.7, 0.88, 1], i * 3); // sisi yang menghadap pemegangnya
  return g.setAttribute('color', new THREE.BufferAttribute(warna, 3));
}

class ToonCrowd implements Crowd {
  readonly group = new THREE.Group();
  private readonly sim: CrowdSim;
  private readonly wear: Wardrobe;
  private readonly langkah: readonly Langkah[];
  private readonly hp: Float32Array; // 0..1 halus: tangan naik memegang ponsel
  private readonly dekat: readonly Rombongan[];
  private readonly jauh: readonly Rombongan[];
  private readonly rangka: ReturnType<typeof buatRangka>;
  private readonly alas: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ponsel: THREE.InstancedMesh;
  private readonly tubuh: Tubuh = { x: 0, y: 0, z: 0, yaw: 0, hp: 0, tinggi: 1, lebar: 1 };
  private readonly matriks = new THREE.Matrix4();
  private radius = AWAL;
  private readonly mata = new THREE.Vector3(); // letak dan arah lensa di gambar sebelumnya: yang dekat lensa harus rinci walau jauh dari pemain
  private readonly pandang = new THREE.Vector3(); // nol = belum pernah digambar

  constructor(plan: StationPlan, private readonly o: { count: number; seed: number }) {
    const n = Math.min(MAKS, Math.max(0, Math.floor(o.count))), badan = badanSiap();
    this.sim = new CrowdSim(plan, { count: n, seed: o.seed });
    this.wear = dress(n, o.seed);
    this.hp = new Float32Array(n);
    this.langkah = Array.from({ length: n }, (_, i) => new Langkah((i * 0.618) % 1));
    this.rangka = buatRangka(n);
    const muat = Math.ceil(n / badan.length) + 1;
    this.dekat = badan.map((b) => new Rombongan(b.dekat, b, this.rangka.rangka, Math.min(muat, MAKS_DEKAT)));
    this.jauh = badan.map((b) => new Rombongan(b.jauh, b, this.rangka.rangka, muat));
    this.alas = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.5, depthWrite: false }), Math.max(1, n));
    (this.alas.instanceMatrix.array as Float32Array).fill(0);
    this.ponsel = new THREE.InstancedMesh(ponsel(), toon({ warnaTitik: true }), Math.max(1, n));
    this.alas.frustumCulled = this.ponsel.frustumCulled = false;
    this.alas.onBeforeRender = (_r, _s, k) => { this.mata.setFromMatrixPosition(k.matrixWorld); k.getWorldDirection(this.pandang); };
    this.group.add(...[...this.dekat, ...this.jauh].flatMap((r) => r.mesh), this.alas, this.ponsel);
    this.mata.set(plan.hall.x1 / 2, 0, 7);
    this.gambar(0);
  }

  update(dt: number, s: CrowdInput): void { this.sim.update(dt, s); this.gambar(dt, s); }

  /** Dekat lensa dan kira-kira di dalam layar. */
  private terlihat(x: number, y: number, z: number): boolean {
    const { mata, pandang, radius } = this, dx = x - mata.x, dy = y + 1 - mata.y, dz = z - mata.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return d < radius && dx * pandang.x + dy * pandang.y + dz * pandang.z >= d * SUDUT - 1.2;
  }

  private gambar(dt: number, s?: CrowdInput): void {
    const { sim: { people: p }, wear, hp, dekat, jauh, tubuh, rangka } = this, alas = this.alas.instanceMatrix.array as Float32Array;
    let rinci = 0, mau = 0, bayang = 0, pegang = 0;
    for (const r of dekat) r.kosongkan();
    for (const r of jauh) r.kosongkan();
    for (let i = 0; i < p.count; i++) {
      const stage = p.stage[i]!, lapang = s?.clear ? THREE.MathUtils.clamp(Math.hypot(p.x[i]! - s.player.x, p.z[i]! - s.player.z) - s.clear, 0, 1) : 1, muncul = p.fade[i]! * lapang;
      if (stage === Stage.Hidden || muncul <= 0.01) continue;
      const dalam = this.terlihat(p.x[i]!, p.y[i]!, p.z[i]!), rupa = (i * 5 + this.o.seed) % (dekat.length * WARNA), badan = rupa % dekat.length, tulang = i * TULANG;
      hp[i]! += (((stage === Stage.Queue || stage === Stage.Dwell) && wear.phone[i] ? 1 : 0) - hp[i]!) * Math.min(1, dt * 4);
      tubuh.x = p.x[i]!; tubuh.y = p.y[i]!; tubuh.z = p.z[i]!; tubuh.yaw = p.yaw[i]!; tubuh.hp = hp[i]!; tubuh.tinggi = wear.size[i]!; tubuh.lebar = wear.fixed[i * FIXED + 1]!;
      this.langkah[i]!.hitung(dt, tubuh, rangka.data, tulang * 16);
      if (dalam) mau++;
      (dalam && rinci < MAKS_DEKAT ? (rinci++, dekat[badan]!) : jauh[badan]!).tambah(tulang, Math.floor(rupa / dekat.length), muncul);
      const k = bayang++ * 16, size = tubuh.tinggi * muncul;
      alas[k] = alas[k + 10] = size; alas[k + 5] = alas[k + 15] = 1; alas[k + 12] = tubuh.x; alas[k + 13] = tubuh.y + ANGKAT; alas[k + 14] = tubuh.z;
      if (hp[i]! > 0.4) this.ponsel.setMatrixAt(pegang++, this.matriks.fromArray(rangka.data, tulang * 16 + TANGAN).multiply(PONSEL));
    }
    this.radius = mau > MAKS_DEKAT ? Math.max(TERDEKAT, this.radius * 0.97) : mau < MAKS_DEKAT - 10 ? Math.min(TERJAUH, this.radius + 0.05) : this.radius;
    this.kirim(bayang, pegang);
  }

  private kirim(bayang: number, pegang: number): void {
    for (const r of [...this.dekat, ...this.jauh]) r.kirim();
    this.rangka.tekstur.needsUpdate = true;
    this.alas.count = bayang; this.alas.instanceMatrix.needsUpdate = true;
    this.ponsel.count = pegang; this.ponsel.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const r of [...this.dekat, ...this.jauh]) r.dispose();
    this.rangka.rangka.dispose(); // termasuk teksturnya
    this.alas.material.map?.dispose();
    for (const m of [this.alas, this.ponsel]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
  }
}

/** Kerumunan bergaya baru. muatOrang() harus sudah selesai. */
export function createToonCrowd(plan: StationPlan, o: { count: number; seed: number }): Crowd { return new ToonCrowd(plan, o); }
