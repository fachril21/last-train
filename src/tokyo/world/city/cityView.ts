import * as THREE from 'three';
import type { Line, Station } from '../../types.ts';
import { createAtmos, createSkyDome } from './atmos.ts';
import { disposeTree } from './dispose.ts';
import { createStationDots, createTrains, type TrainSpot } from './dots.ts';
import { createGlowPoints } from './glow.ts';
import { createGround } from './ground.ts';
import { Kit } from './kit.ts';
import { createMarkers, type Marker } from './markers.ts';
import { createMask } from './mask.ts';
import { createBlocks, createFacadeMaterial, createKitMaterial } from './materials.ts';
import { buildLandmarkKit, createClearance, layMiniature, type Miniature } from './miniature.ts';
import { createNetwork } from './paths.ts';
import { createProjection } from './proj.ts';
import { createRibbons, type RouteLeg } from './ribbons.ts';
import { createRig } from './rig.ts';

export interface CityView {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  update(time: number, dt: number, trains: readonly TrainSpot[]): void;
  focus(ids: readonly string[] | null): void;
  /** mine: pita warna jalur. best: garis putus putih di sampingnya. */
  showRoute(mine: readonly RouteLeg[] | null, best?: readonly RouteLeg[] | null): void;
  setMarkers(m: readonly Marker[]): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

function createTrees(trees: Miniature['trees'], material: THREE.Material): THREE.InstancedMesh {
  const kit = new Kit();
  kit.tube(0, 0, 0, 0.75, 1, 0.8, 5, 0xffffff, { shade: 0.5 }); kit.tube(0, 0.8, 0, 1, 0, 0.9, 5, 0xffffff);
  const mesh = new THREE.InstancedMesh(kit.geometry(), material, trees.length), m = new THREE.Matrix4(), c = new THREE.Color();
  trees.forEach((t, i) => {
    mesh.setMatrixAt(i, m.makeScale(t.s, t.s * 0.95, t.s).setPosition(t.x, 0, t.z));
    mesh.setColorAt(i, c.set(t.pink ? 0xffa9c4 : [0x3d7a3c, 0x55913f, 0x2f6a45][i % 3]!));
  });
  mesh.frustumCulled = false;
  return mesh;
}

/** Kota miniatur: layar judul dan ikhtisar rute. */
export function createCityView(stations: readonly Station[], lines: readonly Line[]): CityView {
  const proj = createProjection(stations), network = createNetwork(stations, lines, proj), atmos = createAtmos(0.0066), scene = new THREE.Scene(), rig = createRig();
  const mask = createMask(stations, proj), mini = layMiniature(stations, proj, mask, createClearance(network, proj)), landmarks = buildLandmarkKit(proj);
  const kitMaterial = createKitMaterial(atmos, { ground: 0, reach: 1.6, power: 0.4 }), height = { value: 720 }, widen = { value: 1 };
  const ground = createGround(mask, atmos), ribbons = createRibbons(lines, network, atmos), trains = createTrains(lines, network, atmos, widen);
  const dots = createStationDots(stations, network, atmos, widen), markers = createMarkers(network);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x554a44, 1), sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.copy(atmos.uniforms.uSunDir.value).multiplyScalar(100);
  scene.add(
    createSkyDome(atmos), ground.mesh, createBlocks(mini.blocks, createFacadeMaterial(atmos, { cell: [0.075, 0.09], ground: 0.12, first: 0, lit: 0.55, power: 1.2 })),
    createTrees(mini.trees, kitMaterial), new THREE.Mesh(landmarks.kit.geometry(), kitMaterial), ribbons.group, dots.mesh, trains.mesh,
    createGlowPoints([...mini.lights, ...landmarks.lights], atmos, height), markers.group, hemi, sun,
  );
  return {
    scene, camera: rig.camera,
    update(time, dt, list) {
      atmos.set(time, dt); rig.update(dt); ribbons.tick(dt);
      const u = atmos.uniforms;
      hemi.color.copy(u.uTop.value).lerp(u.uHorizon.value, 0.6); hemi.intensity = 0.9 + u.uDay.value * 1.3;
      sun.color.copy(u.uSun.value); sun.intensity = 0.35 + u.uDay.value * 2.1;
      widen.value = THREE.MathUtils.clamp(rig.distance / 34, 0.6, 2.2); ribbons.setWiden(widen.value);
      trains.update(list, widen.value);
    },
    focus(ids) { rig.focus(ids?.flatMap((id) => network.spots.get(id) ?? []) ?? null); },
    showRoute(mine, best = null) { ribbons.setRoute(mine, best); dots.setRoute(mine || best ? new Set([...(mine ?? []), ...(best ?? [])].flatMap((l) => l.stops)) : null); },
    setMarkers(list) { markers.set(list); },
    resize(w, h) { rig.resize(w, h); height.value = h; markers.resize(h); },
    dispose() { markers.dispose(); ground.texture.dispose(); disposeTree(scene); scene.clear(); },
  };
}
