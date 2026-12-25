import * as THREE from 'three';
import { mulberry32 } from '../../../core/rng.ts';
import type { Mesher } from '../builder.ts';
import { createMotion } from './motion.ts';
import { signTexture } from './signs.ts';
import { anchors, ground, house, portal, POLE_STEP, rib, RIB_STEP, shopBuilding, street, tunnel, unitBox } from './shapes.ts';
import { BOX_FRAGMENT, BOX_VERTEX, HOUSE_FRAGMENT, HOUSE_VERTEX, NEAR_FRAGMENT, NEAR_VERTEX } from './shaders.ts';
import { ANCHOR_FRAGMENT, ANCHOR_VERTEX, GROUND_FRAGMENT, GROUND_VERTEX, PROP_FRAGMENT, PROP_VERTEX, RIB_FRAGMENT, RIB_VERTEX, SKY_FRAGMENT, SKY_VERTEX, TUNNEL_FRAGMENT, TUNNEL_VERTEX } from './shaders-lintas.ts';

export interface RideState { travelled: number; dir: 1 | -1; time: number; underground: boolean; density: number; seed: number }
export interface RideView { group: THREE.Group; update(o: RideState): void; dispose(): void }

const L = 960, SKY_L = 1920, TUNNEL_L = 480;
/** x, z0, sisi, nomor */
type Spot = readonly [number, number, number, number];
interface Row { readonly step: number; readonly x: (r: number) => number; readonly jitter: number }

/** Deret tempat di kedua sisi rel dengan jarak tetap, digeser sedikit supaya tidak seperti pagar. */
function rows(length: number, list: readonly Row[], seed: number, sides: readonly number[] = [-1, 1]): Spot[] {
  const rng = mulberry32(seed), out: Spot[] = [];
  for (const row of list) for (const side of sides) for (let z = 0; z < length - 0.01; z += row.step) out.push([side * row.x(rng()), z + (rng() - 0.5) * row.jitter, side, out.length]);
  return out;
}
const LOTS: Row = { step: 12, x: () => 13.6, jitter: 0 };

export function createRideView(): RideView {
  const group = new THREE.Group(), surface = new THREE.Group(), under = new THREE.Group(), motion = createMotion(), owned: { dispose(): void }[] = [];
  const signs = signTexture();
  owned.push(signs);
  motion.common.uSigns = { value: signs };
  const add = (parent: THREE.Group, shape: Mesher, length: number, vertexShader: string, fragmentShader: string, spots: readonly Spot[] | null, extra: Record<string, THREE.IUniform> = {}, parallax = 1) => {
    const base = shape.build(), geometry = spots ? new THREE.InstancedBufferGeometry() : base;
    if (spots && geometry instanceof THREE.InstancedBufferGeometry) {
      geometry.setIndex(base.index);
      for (const name of ['position', 'normal', 'color', 'uv', 'aMix']) geometry.setAttribute(name, base.getAttribute(name));
      geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
      geometry.instanceCount = spots.length;
    }
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...motion.common, ...motion.layer(length, parallax), ...extra } });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; parent.add(mesh); owned.push(geometry, material);
    return mesh;
  };
  const flag = (value: number) => ({ value });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms: motion.common, side: THREE.BackSide, depthWrite: false }));
  sky.frustumCulled = false; sky.renderOrder = 1; // setelah benda padat, supaya hanya mengisi celah
  owned.push(sky.geometry, sky.material); surface.add(sky);

  add(surface, shopBuilding(), L, NEAR_VERTEX, NEAR_FRAGMENT, rows(L, [LOTS], 11));
  add(surface, house(), L, HOUSE_VERTEX, HOUSE_FRAGMENT, rows(L, [LOTS, { step: 12, x: (r) => 32 + r * 3, jitter: 2 }, { step: 14, x: (r) => 45 + r * 4, jitter: 3 }], 11));
  add(surface, unitBox(), L, BOX_VERTEX, BOX_FRAGMENT, rows(L, [{ step: 24, x: (r) => 40 + r * 14, jitter: 8 }, { step: 20, x: (r) => 66 + r * 22, jitter: 9 }, { step: 26, x: (r) => 105 + r * 30, jitter: 12 }, { step: 32, x: (r) => 155 + r * 60, jitter: 16 }], 23), { uSkyline: flag(0) });
  add(surface, unitBox(), SKY_L, BOX_VERTEX, BOX_FRAGMENT, rows(SKY_L, [{ step: 48, x: (r) => 270 + r * 60, jitter: 30 }, { step: 40, x: (r) => 360 + r * 90, jitter: 30 }], 31), { uSkyline: flag(1) }, 0.45);
  add(surface, portal(), L, PROP_VERTEX, PROP_FRAGMENT, rows(L, [{ step: POLE_STEP, x: () => 0, jitter: 0 }], 41, [-1]));
  add(surface, street(), L, PROP_VERTEX, PROP_FRAGMENT, rows(L, [{ step: 12, x: () => 12.6, jitter: 0 }], 43));
  add(surface, ground(), L, GROUND_VERTEX, GROUND_FRAGMENT, null);
  add(under, tunnel(), L, TUNNEL_VERTEX, TUNNEL_FRAGMENT, null);
  add(under, rib(), TUNNEL_L, RIB_VERTEX, RIB_FRAGMENT, rows(TUNNEL_L, [{ step: RIB_STEP, x: () => 2.2, jitter: 0 }], 47));
  const inTunnel = flag(0);
  add(group, anchors(), L, ANCHOR_VERTEX, ANCHOR_FRAGMENT, null, { uTunnel: inTunnel });
  group.add(surface, under);
  return {
    group,
    update(o) {
      surface.visible = !o.underground; under.visible = o.underground; inTunnel.value = o.underground ? 1 : 0;
      motion.update(o);
    },
    dispose() { group.removeFromParent(); for (const item of owned) item.dispose(); },
  };
}
