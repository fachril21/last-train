import * as THREE from 'three';
import { SUASANA } from '../../seni/olah.ts';
import type { StationPlan } from '../../types.ts';
import { ceilingOf } from '../station/papan.ts';

/** Cahaya Gotokuji menurut jam. matahari, langit, lampu: warna linear kali kuat untuk shader toon. Warna langit dan kabut: warna layar. */
interface Nada { readonly jam: number; readonly matahari: string; readonly kuat: number; readonly langit: string; readonly isi: number; readonly lampu: number; readonly kaki: string; readonly tengah: string; readonly puncak: string; readonly awan: string; readonly kabut: string }
const MALAM = { matahari: '#8ea4e8', kuat: 0.5, langit: '#5868a8', isi: 0.95, lampu: 4.3, kaki: '#39406b', tengah: '#1c2450', puncak: '#0c1230', awan: '#2b3260', kabut: '#2a3158' };
const SIANG = { matahari: '#fff4e2', kuat: 5.2, langit: '#c4d2e6', isi: 2.75, lampu: 1.1, kaki: '#d5e3ea', tengah: '#86b8dc', puncak: '#3f7fbd', awan: '#f1f4f4', kabut: '#c3d2de' };
const NADA: readonly Nada[] = [
  { jam: 4.8, ...MALAM },
  { jam: 5.9, matahari: '#ffb48a', kuat: 2.6, langit: '#a9a6cc', isi: 1.9, lampu: 3, kaki: '#f0c2a4', tengah: '#a9a5c8', puncak: '#5a6ea8', awan: '#e6b9ae', kabut: '#c5a9b0' },
  { jam: 7.5, matahari: '#ffeccf', kuat: 4.8, langit: '#c2d0e6', isi: 2.6, lampu: 1.3, kaki: '#e8e0cf', tengah: '#93bcd8', puncak: '#4a83b8', awan: '#eeece4', kabut: '#c6ced6' },
  { jam: 10, ...SIANG }, { jam: 14.5, ...SIANG },
  { jam: 16.5, matahari: '#ffe8d0', kuat: 5.2, langit: '#aeb4bd', isi: 2.7, lampu: 1, kaki: '#e4d6c0', tengah: '#87a7c4', puncak: '#38618f', awan: '#d6d4ce', kabut: '#bcc2cb' },
  { jam: 17.7, matahari: '#ff9a5e', kuat: 3.6, langit: '#a89ac4', isi: 1.9, lampu: 3, kaki: '#f2a878', tengah: '#a883a4', puncak: '#465088', awan: '#d98f86', kabut: '#b78f98' },
  { jam: 18.8, ...MALAM },
];

const SKY = {
  vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 v; uniform vec3 kaki, tengah, puncak, awan; float n(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); } float s(vec2 p){ vec2 f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(n(p), n(p+vec2(1,0)), f.x), mix(n(p+vec2(0,1)), n(p+vec2(1,1)), f.x), f.y); }
void main(){ float h = max(0.0, v.y); vec3 c = mix(kaki, tengah, smoothstep(0.0, 0.14, h)); c = mix(c, puncak, smoothstep(0.1, 0.5, h));
vec2 p = v.xz / (h + 0.16) * 1.7; float a = s(p*1.3)*0.52 + s(p*3.1)*0.32 + s(p*6.0)*0.16; c = mix(c, mix(puncak, awan, 0.75), smoothstep(0.55, 0.575, a) * 0.8); c = mix(c, awan, smoothstep(0.62, 0.645, a) * 0.85); gl_FragColor = vec4(c, 1.0); }`,
};
const LANGIT = ['kaki', 'tengah', 'puncak', 'awan'] as const, WARNA = new THREE.Color();
const layar = (hex: string, ke: THREE.Color): THREE.Color => ke.set(hex).convertLinearToSRGB(); // kubah langit menulis langsung ke layar

const LUAS = 16, DEPAN = 10, JAUH = 45, SORE = [0.74, 0.52, -0.62] as const;
/** Arah matahari dipilih sekali saat masuk supaya bayangan tidak merayap selama bermain. */
function arahMatahari(jam: number): THREE.Vector3 {
  if (jam < 4.8 || jam > 18.8) return new THREE.Vector3(...SORE).normalize();
  return jam < 10 ? new THREE.Vector3(-0.7, 0.55, -0.6).normalize() : jam < 14.5 ? new THREE.Vector3(0.38, 0.9, -0.42).normalize() : new THREE.Vector3(...SORE).normalize();
}

export class Suasana {
  readonly langit: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly arah = new THREE.Vector3(...SORE).normalize();
  private readonly kanan = new THREE.Vector3();
  private readonly atas = new THREE.Vector3();
  private jam = NaN;

  constructor(private readonly plan: StationPlan) {
    const uniforms = Object.fromEntries(LANGIT.map((k) => [k, { value: new THREE.Color() }]));
    this.langit = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ ...SKY, uniforms, side: THREE.BackSide, depthWrite: false, fog: false }));
    this.langit.frustumCulled = false; this.langit.renderOrder = -260;
  }

  /** Baru tiba di Gotokuji: matahari boleh pindah. */
  masuk(time: number): void {
    this.arah.copy(arahMatahari((time / 3600) % 24)); this.jam = NaN;
    this.kanan.set(0, 1, 0).cross(this.arah).normalize(); this.atas.copy(this.arah).cross(this.kanan);
  }

  /** Warna cahaya dan langit. geser: letak stasiun ini di dunia (bukan nol saat dilihat dari kereta yang datang). */
  waktu(time: number, geser: THREE.Vector3, kabut: THREE.Fog): void {
    const { hall, platforms: [p] } = this.plan, [a, b, c, d] = SUASANA.uRuang.value;
    a!.set(hall.x0, 0, hall.z0).add(geser); b!.set(hall.x1, ceilingOf(this.plan), hall.z1).add(geser);
    c!.set(p!.area.x0, 0, p!.area.z0).add(geser); d!.set(p!.area.x1, p!.y + 4, hall.z0).add(geser); // tangganya ikut terang
    kabut.near = 60; kabut.far = 320;
    const jam = (time / 3600) % 24;
    if (!(Math.abs(jam - this.jam) < 1 / 600)) { // NaN: baru masuk
      this.jam = jam;
      const i = NADA.findIndex((n) => n.jam > jam), x = NADA.at(i < 0 ? -1 : i - 1)!, y = NADA[i < 0 ? 0 : i]!, t = i < 1 ? 0 : (jam - x.jam) / (y.jam - x.jam), campur = (k: 'kuat' | 'isi' | 'lampu') => THREE.MathUtils.lerp(x[k], y[k], t);
      const warna = (k: 'matahari' | 'langit', ke: THREE.Color, kuat: number) => ke.set(x[k]).lerp(WARNA.set(y[k]), t).multiplyScalar(kuat);
      warna('matahari', SUASANA.uMatahari.value, campur('kuat')); warna('langit', SUASANA.uLangit.value, campur('isi')); SUASANA.uLampu.value.set('#ffe9c8').multiplyScalar(campur('lampu'));
      for (const k of LANGIT) layar(x[k], this.langit.material.uniforms[k]!.value as THREE.Color).lerp(layar(y[k], WARNA), t);
      this.kabut.set(x.kabut).lerp(WARNA.set(y.kabut), t);
    }
    kabut.color.copy(this.kabut);
  }
  private readonly kabut = new THREE.Color();

  /** Bayangan mengikuti pemain, digeser per teksel supaya tepinya tidak merayap. depan: arah lihat kamera; yang di belakang punggung kamera tidak terlihat. */
  sorot(m: THREE.DirectionalLight, p: THREE.Vector3, depan: THREE.Vector3): void {
    const teksel = (LUAS * 2) / m.shadow.mapSize.x, bulat = (v: number) => Math.round(v / teksel) * teksel, { kanan, atas, arah } = this, pusat = m.target.position;
    const x = p.x + depan.x * DEPAN, z = p.z + depan.z * DEPAN, y = p.y;
    pusat.copy(kanan).multiplyScalar(bulat(x * kanan.x + z * kanan.z)).addScaledVector(atas, bulat(x * atas.x + y * atas.y + z * atas.z)).addScaledVector(arah, x * arah.x + y * arah.y + z * arah.z);
    m.position.copy(pusat).addScaledVector(arah, JAUH); this.langit.position.set(p.x, 0, p.z);
  }
}

/** Lampu matahari dengan bayangan. Selalu castShadow supaya jumlah lampunya tetap dan shader tidak dikompilasi ulang; petanya hanya digambar di Gotokuji. */
export function siapkanBayangan(m: THREE.DirectionalLight, sisi: number): void {
  m.castShadow = true; m.shadow.mapSize.set(sisi, sisi); m.shadow.bias = -0.0004; m.shadow.normalBias = 0.05; m.shadow.autoUpdate = false; m.shadow.intensity = 0;
  Object.assign(m.shadow.camera, { left: -LUAS, right: LUAS, top: LUAS, bottom: -LUAS, near: 1, far: 90 });
}

const LUAR = { matahari: new THREE.Color('#fff3e4').multiplyScalar(6), langit: new THREE.Color('#d6dae2').multiplyScalar(3.6) };
/** Di stasiun lama dan di kereta tokoh utama selalu terang, sama dengan orang di sekitarnya. */
export function suasanaLama(): void { SUASANA.uMatahari.value.copy(LUAR.matahari); SUASANA.uLangit.value.copy(LUAR.langit); SUASANA.uLampu.value.setRGB(0, 0, 0); }
