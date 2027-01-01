import * as THREE from 'three';
import type { TrainView } from '../world/train/index.ts';

const POTONG_MS = 5; // kerja per gambar layar
interface Panggung { readonly scene: THREE.Scene; readonly camera: THREE.Camera; readonly hemi: THREE.Light; readonly sun: THREE.DirectionalLight }
/** Kirim gambar, shader, dan bentuk ke GPU sepotong demi sepotong, supaya tidak ada sendatan saat pertama terlihat. */
export async function unggah(renderer: THREE.WebGLRenderer, p: Panggung, semua: readonly THREE.Object3D[], jeda: () => Promise<void>): Promise<void> {
  for (const t of texturesOf(semua)) { await jeda(); renderer.initTexture(t); }
  for (const g of semua) { await jeda(); await renderer.compileAsync(g, p.camera, p.scene); }
  const benda: THREE.Object3D[] = [];
  for (const g of semua) g.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) benda.push(o); });
  let mulai = 0;
  for (const o of benda) { if (performance.now() - mulai > POTONG_MS) { await jeda(); mulai = performance.now(); } kilat(renderer, p, o); }
}
/** Gambar satu benda di satu piksel yang langsung tertimpa gambar berikutnya. */
function kilat(renderer: THREE.WebGLRenderer, { scene, camera, hemi, sun }: Panggung, o: THREE.Object3D): void {
  const { children } = scene, { visible, frustumCulled } = o, size = renderer.getSize(new THREE.Vector2());
  scene.children = [hemi, sun, sun.target, o]; o.visible = true; o.frustumCulled = false; sun.shadow.needsUpdate = true;
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.setViewport(0, 0, 1, 1);
  renderer.render(scene, camera);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
  scene.children = children; Object.assign(o, { visible, frustumCulled });
}

function texturesOf(groups: readonly THREE.Object3D[]): Set<THREE.Texture> {
  const out = new Set<THREE.Texture>();
  for (const g of groups) g.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) for (const t of [m.map, m.specularMap]) if (t) out.add(t); });
  return out;
}
/** Kereta hanya berbayang di Gotokuji. */
export function shade(train: TrainView, on: boolean): void { train.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = on && !(o.material as THREE.Material).transparent; }); }
