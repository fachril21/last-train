import * as THREE from 'three';
import type { StationPlan } from '../../types.ts';
import { OUT_SURFACE } from '../station/tracks.ts';
import { createAtmos, createSkyDome, type Atmos } from './atmos.ts';
import { disposeTree } from './dispose.ts';
import { createGlowPoints, createGlowPools } from './glow.ts';
import { Kit } from './kit.ts';
import { createBlocks, createFacadeMaterial, createKitMaterial } from './materials.ts';
import { createSigns } from './signs.ts';
import { layBuildings } from './streetBuildings.ts';
import { layStreets } from './streetDetail.ts';
import { createFrame, type Tree } from './streetFrame.ts';
import { createTraffic } from './traffic.ts';

export interface Surroundings { readonly group: THREE.Group; update(time: number, dt: number): void; /** true saat pemain di dalam kereta: dekor jauh dan langit diserahkan ke pemandangan perjalanan. */ setRiding(on: boolean): void; dispose(): void }
const HAZE = 0.0023, HAZE_FAR = 0.005, HAZE_OVER = 450, UNDER_MASK = -250;

function createTrees(trees: readonly Tree[], ground: number, material: THREE.Material): THREE.InstancedMesh {
  const k = new Kit();
  k.tube(0, 0, 0, 0.16, 0.1, 2.6, 5, 0x8a7a70); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 3) * 0.45; k.blob(Math.sin(a) * r, 4.4 - (i % 3) * 0.55 + (i % 2) * 0.25, Math.cos(a) * r, 0.95 - (i % 3) * 0.1, 0.72, [0xffffff, 0xe4e4e4, 0xd0d0d0][i % 3]!); }
  const mesh = new THREE.InstancedMesh(k.geometry(), material, trees.length), m = new THREE.Matrix4(), c = new THREE.Color();
  trees.forEach((t, i) => { mesh.setMatrixAt(i, m.makeRotationY(i * 2.4).scale(new THREE.Vector3(t.s, t.s, t.s)).setPosition(t.x, ground, t.z)); mesh.setColorAt(i, c.set(t.color)); });
  mesh.frustumCulled = false;
  return mesh;
}

function createWires(points: readonly number[], atmos: Atmos): THREE.LineSegments {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: atmos.uniforms, transparent: true, fog: false,
    vertexShader: 'varying float vD; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vD=length(mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uDay; varying float vD; void main(){ gl_FragColor=vec4(mix(vec3(.012,.014,.03),vec3(.05,.055,.07),uDay),.85*(1.-smoothstep(30.,150.,vD))); }',
  }));
  lines.frustumCulled = false;
  return lines;
}

/** Kota di sekitar stasiun permukaan. Stasiun yang aulanya di bawah tanah tidak melihatnya: grupnya kosong. Cahaya hemisphere/directional datang dari integrator; camera.far sebaiknya >= 700. */
export function createSurroundings(plan: StationPlan, o: { time: number }): Surroundings {
  const group = new THREE.Group();
  if (plan.enclosed) return { group, update() {}, setRiding() {}, dispose() { group.removeFromParent(); } };
  const atmos = createAtmos(HAZE), frame = createFrame(plan), kitMaterial = createKitMaterial(atmos, { ground: frame.ground, reach: 7, power: 0.36 }), height = { value: 720 };
  layBuildings(frame);
  layStreets(frame);
  const signs = createSigns(frame.signs, atmos), traffic = createTraffic(frame, kitMaterial, atmos), points = createGlowPoints(frame.lights, atmos, height);
  points.onBeforeRender = (renderer) => { height.value = renderer.domElement.height; };
  const lampLayer = [createGlowPools(frame.pools, atmos), points];
  const facade = createFacadeMaterial(atmos, { cell: [2.5, 3.3], ground: 3.2, first: 4.2, lit: 0.46, power: 1 }), blocks = createBlocks(frame.blocks, facade);
  const far = [createSkyDome(atmos), new THREE.Mesh(frame.farKit.geometry(), kitMaterial), createBlocks(frame.farBlocks, facade)];
  // Dari kereta, sayap bawah tanah di seberang tidak digambar; tanpa alas ini tempatnya bolong. Saat berjalan alasnya akan menutup tangga ke bawah.
  const base = new Kit();
  if (frame.tunnel) base.flat(plan.bounds.x0, frame.tunnel.z0, plan.bounds.x1, frame.tunnel.z1, frame.ground - 0.1, 0x7b776f);
  const floor = new THREE.Mesh(base.geometry(), kitMaterial);
  floor.visible = false;
  group.add(
    ...far, floor, new THREE.Mesh(frame.kit.geometry(), kitMaterial), blocks, signs.mesh, createTrees(frame.trees, frame.ground, kitMaterial), createWires(frame.wires, atmos), traffic.group, ...lampLayer,
  );
  // Dari dekat jernih, dari kereta yang menjauh larut penuh sebelum stasiun disembunyikan.
  const middle = new THREE.Vector3(), half = (frame.r1 - frame.r0) / 2 - OUT_SURFACE, center = (frame.r0 + frame.r1) / 2;
  blocks.onBeforeRender = (_r, _s, camera) => {
    const away = Math.abs(camera.matrixWorld.elements[14]! - group.getWorldPosition(middle).z - center) - half;
    atmos.uniforms.uHazeK.value = THREE.MathUtils.lerp(HAZE, HAZE_FAR, THREE.MathUtils.smoothstep(away, 0, HAZE_OVER));
  };
  group.traverse((o) => { if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).transparent) return; o.renderOrder = UNDER_MASK; }); // sebelum lubang terowongan dikunci oleh pemandangan perjalanan
  far[0]!.renderOrder = UNDER_MASK - 1; blocks.renderOrder = UNDER_MASK - 0.5;
  const update = (time: number, dt: number) => {
    atmos.set(time, dt); atmos.uniforms.uTime.value = time; traffic.update(dt);
    for (const layer of lampLayer) layer.visible = atmos.uniforms.uLamp.value > 0.01;
  };
  update(o.time, 0);
  return { group, update, setRiding(on) { for (const o of far) o.visible = !on; floor.visible = on && frame.tunnel !== null; }, dispose() { group.removeFromParent(); signs.texture.dispose(); disposeTree(group); } };
}
