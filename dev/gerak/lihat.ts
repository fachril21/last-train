import * as THREE from 'three';
import { heightAt } from '../../src/tokyo/core/plan.ts';
import type { Stage } from '../../src/tokyo/game/stage.ts';
import { CAR_WIDTH, type Point, type PropKind, type StationPlan, TRAIN_LENGTH } from '../../src/tokyo/types.ts';
import { ceilingOf } from '../../src/tokyo/world/station/papan.ts';

const LEBAR = 640, TINGGI = 360, PINGGANG = 0.95, CUKUP = 0.5; // CUKUP: separuh titik gambar badan atas masih tampak
/** Tinggi benda menurut gambarnya, supaya pemeriksaan ini tidak memakai angka kamera sendiri. */
const TINGGI_BENDA: Readonly<Record<PropKind, number>> = { pilar: 9, bangku: 0.95, 'mesin-minuman': 1.86, toko: 3.05, kios: 2.62, petugas: 2.98, loker: 2.05, gerbang: 0.98, 'mesin-tiket': 2.35 };

/** diLayar: dada dan kepala pemain ada di dalam bingkai, terhalang atau tidak. */
export interface Pandang { readonly semua: number; readonly tanpaOrang: number; readonly diLayar: boolean }
export const tampak = (bagian: number): boolean => bagian >= CUKUP;

/** Menghitung titik gambar badan atas yang benar-benar sampai ke layar: gambar sekali sendirian, lalu sekali dengan semua benda. */
export class Penglihatan {
  private readonly layar = new THREE.WebGLRenderTarget(LEBAR, TINGGI);
  private readonly titik = new Uint8Array(LEBAR * TINGGI * 4);
  private readonly batas = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly cat = new THREE.MeshBasicMaterial({ color: '#ff00ff', fog: false, toneMapped: false, clippingPlanes: [this.batas] });
  private readonly gambar: THREE.WebGLRenderer['render'];
  constructor(private readonly renderer: THREE.WebGLRenderer) { this.gambar = renderer.render.bind(renderer); }

  private hitung(scene: THREE.Scene, camera: THREE.Camera): number {
    this.gambar(scene, camera);
    this.renderer.readRenderTargetPixels(this.layar, 0, 0, LEBAR, TINGGI, this.titik);
    let n = 0;
    for (let i = 0; i < this.titik.length; i += 4) if (this.titik[i]! > 170 && this.titik[i + 1]! < 90 && this.titik[i + 2]! > 170) n++; // longgar: kaca jendela sedikit mengubah warnanya
    return n;
  }

  ukur(stage: Stage): Pandang {
    const { scene, view: { camera } } = stage, tokoh = stage['hero'].group, orang = stage['place']?.crowd.group, kulit = tokoh.children.find((c) => c instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh, asli = kulit.material, sasaran = this.renderer.getRenderTarget();
    this.batas.constant = -(tokoh.position.y + PINGGANG);
    kulit.material = this.cat; this.renderer.setRenderTarget(this.layar);
    const lain = scene.children.filter((c) => c !== tokoh && c.visible);
    for (const c of lain) c.visible = false;
    const penuh = this.hitung(scene, camera);
    for (const c of lain) c.visible = true;
    const semua = this.hitung(scene, camera);
    if (orang) orang.visible = false;
    const tanpaOrang = this.hitung(scene, camera);
    if (orang) orang.visible = true;
    kulit.material = asli; this.renderer.setRenderTarget(sasaran);
    const titik = new THREE.Vector3(), { x, y, z } = tokoh.position, diLayar = [1.1, 1.65].every((t) => { titik.set(x, y + t, z).project(camera); return Math.abs(titik.x) < 1 && Math.abs(titik.y) < 1 && titik.z < 1; });
    return penuh < 20 ? { semua: 0, tanpaOrang: 0, diLayar } : { semua: semua / penuh, tanpaOrang: tanpaOrang / penuh, diLayar };
  }
}

/** Benda padat yang memuat titik ini, atau null. */
export function diDalam(plan: StationPlan, stage: Stage, v: THREE.Vector3): string | null {
  const { x, y, z } = v;
  for (const { kind, rect: r, y: dasar } of plan.props) {
    const tepi = kind === 'pilar' ? (dasar === 0 ? 0.07 : 0.18) : 0, kurus = kind === 'pilar' && dasar !== 0 ? 0.45 : tepi;
    if (x > r.x0 + kurus && x < r.x1 - kurus && z > r.z0 + tepi && z < r.z1 - tepi && y > dasar && y < dasar + TINGGI_BENDA[kind]) return kind;
  }
  for (const { group: g } of stage['trains'].values()) if (g.visible && Math.abs(x - g.position.x) < CAR_WIDTH / 2 && z > g.position.z && z < g.position.z + TRAIN_LENGTH && y > g.position.y - 1 && y < g.position.y + 3) return 'kereta';
  for (const sisi of ['barat', 'timur'] as const) { const h = plan.exitHall[sisi], a = x - plan.gates[sisi]; if (a > 0.35 && a < 0.65 && z > h.z0 + 2.1 && z < h.z0 + 12.9 && y > 2.9 && y < 3.62) return 'papan gerbang'; }
  const aula = plan.halls.find((h) => z >= h.z0 && z <= h.z1);
  if (aula && y > 0) return y > ceilingOf(plan) ? 'plafon' : x < aula.x0 || x > aula.x1 ? 'dinding' : null;
  for (const p of plan.platforms) {
    for (const s of p.far ? [p.stair, p.far] : [p.stair]) if (x > s.x0 && x < s.x1 && z >= s.z0 && z <= s.z1) { const d = y - heightAt(plan, z); return d < 0 ? 'anak tangga' : d > 3 ? 'atap tangga' : null; }
    const { area: a } = p;
    if (x < a.x0 - 3.5 || x > a.x1 + 3.5 || z < a.z0 || z > a.z1) continue;
    const bawah = p.service.line.underground, atap = bawah ? 3.85 : 3.45;
    return y > p.y + atap && (bawah || (x > a.x0 - 0.35 && x < a.x1 + 0.35 && y < p.y + 3.9)) ? 'atap peron' : null;
  }
  return 'dinding';
}

/** Tujuan jalan kaki yang melewati aula, gerbang, tangga, peron, dan depan toko. */
export function rute(plan: StationPlan): Point[] {
  const { barat, timur } = plan.exitHall, toko = plan.props.find((p) => p.kind === 'toko' && p.y === 0 && p.facing === 'selatan')?.rect, gerbang = (h: typeof barat, x: number): Point => ({ x, z: h.z0 + 7.5 });
  const peron = [...new Set([plan.platforms[0]!, plan.platforms[plan.platforms.length >> 1]!, plan.platforms.at(-1)!])].flatMap(({ area: a, wing }): Point[] => {
    const [dekat, jauh] = wing === 'selatan' ? [a.z0, a.z1] : [a.z1, a.z0], arah = Math.sign(jauh - dekat);
    return [{ x: a.x0 + 1, z: dekat + arah * 20 }, { x: a.x1 - 1.2, z: jauh - arah * 12 }];
  });
  return [...(toko ? [{ x: toko.x0 + 2, z: toko.z1 + 0.6 }] : []), ...peron, gerbang(timur, plan.gates.timur - 2), gerbang(barat, plan.gates.barat + 3)];
}
