import * as THREE from 'three';
import { mulberry32 } from '../../../core/rng.ts';
import { createAtmos, createSkyDome } from '../../city/atmos.ts';
import type { Mesher } from '../builder.ts';
import type { Clear } from './clear.ts';
import { SKY_STEP, createMotion } from './motion.ts';
import { Mouths } from './mouths.ts';
import { signTexture } from './signs.ts';
import { anchors, ground, house, portal, POLE_STEP, rib, RIB_STEP, shopBuilding, street, tunnel, unitBox } from './shapes.ts';
import { BOX_FRAGMENT, BOX_VERTEX, HOUSE_FRAGMENT, HOUSE_VERTEX, NEAR_FRAGMENT, NEAR_VERTEX } from './shaders.ts';
import { ANCHOR_FRAGMENT, ANCHOR_VERTEX, GROUND_FRAGMENT, GROUND_VERTEX, PROP_FRAGMENT, PROP_VERTEX, RIB_FRAGMENT, RIB_VERTEX, TUNNEL_FRAGMENT, TUNNEL_VERTEX } from './shaders-lintas.ts';

export { type Clear, HANDOVER, clearRange, gapTo, shiftClear } from './clear.ts';
/** clear, clear2: dunia yang sudah digambar stasiun (yang ditinggalkan dan yang dituju), z dunia. group.position harus sudah di kereta. */
export interface RideState { travelled: number; dir: 1 | -1; time: number; underground: boolean; density: number; seed: number; clear?: Clear | null; clear2?: Clear | null }
export interface RideView { group: THREE.Group; update(o: RideState): void; dispose(): void }

const L = 960, SKY_L = 1920, TUNNEL_L = 480, TUNNEL_SEEN = 300;
// Digambar sebelum stasiun: lubang terowongan (mask) mengunci kedalaman di depan panel gelap stasiun.
const ORDER = { solid: -300, sky: -299, mask: -240 } as const;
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
  const flag = (value: number) => ({ value }), none = { value: new THREE.Vector4(1, 0, 1, 0) }, open = { value: motion.clears }, inner = flag(0), innerRange = { value: motion.clears };
  Object.assign(motion.common, { uSigns: { value: signs }, uBuka: open, uDalam: flag(0), uAngkat: flag(1) });
  const below = { uBuka: innerRange, uDalam: inner, uAngkat: flag(0) };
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
    mesh.frustumCulled = false; mesh.renderOrder = ORDER.solid; parent.add(mesh); owned.push(geometry, material);
    return mesh;
  };
  const atmos = createAtmos(0), sky = createSkyDome(atmos); // langit yang sama dengan di stasiun
  sky.renderOrder = ORDER.sky; // setelah benda perjalanan, supaya hanya mengisi celah
  owned.push(sky.geometry, sky.material); surface.add(sky);

  add(surface, shopBuilding(), L, NEAR_VERTEX, NEAR_FRAGMENT, rows(L, [LOTS], 11));
  add(surface, house(), L, HOUSE_VERTEX, HOUSE_FRAGMENT, rows(L, [LOTS, { step: 12, x: (r) => 32 + r * 3, jitter: 2 }, { step: 14, x: (r) => 45 + r * 4, jitter: 3 }], 11));
  add(surface, unitBox(), L, BOX_VERTEX, BOX_FRAGMENT, rows(L, [{ step: 24, x: (r) => 40 + r * 14, jitter: 8 }, { step: 20, x: (r) => 66 + r * 22, jitter: 9 }, { step: 26, x: (r) => 105 + r * 30, jitter: 12 }, { step: 32, x: (r) => 155 + r * 60, jitter: 16 }], 23), { uSkyline: flag(0) });
  add(surface, unitBox(), SKY_L, BOX_VERTEX, BOX_FRAGMENT, rows(SKY_L, [{ step: 48, x: (r) => 270 + r * 60, jitter: 30 }, { step: 40, x: (r) => 360 + r * 90, jitter: 30 }], 31), { uSkyline: flag(1), uBuka: none }, 0.45);
  add(surface, portal(), L, PROP_VERTEX, PROP_FRAGMENT, rows(L, [{ step: POLE_STEP, x: () => 0, jitter: 0 }], 41, [-1]));
  add(surface, street(), L, PROP_VERTEX, PROP_FRAGMENT, rows(L, [{ step: 12, x: () => 12.6, jitter: 0 }], 43));
  add(surface, ground(), L, GROUND_VERTEX, GROUND_FRAGMENT, null);
  add(under, tunnel(), L, TUNNEL_VERTEX, TUNNEL_FRAGMENT, null, below);
  add(under, rib(), TUNNEL_L, RIB_VERTEX, RIB_FRAGMENT, rows(TUNNEL_L, [{ step: RIB_STEP, x: () => 2.2, jitter: 0 }], 47), below);
  const inTunnel = flag(0);
  add(group, anchors(), L, ANCHOR_VERTEX, ANCHOR_FRAGMENT, null, { uTunnel: inTunnel });
  const mouths = [new Mouths({ ...motion.common, ...motion.layer(L, 1), uBuka: none }), new Mouths({ ...motion.common, ...motion.layer(L, 1), uBuka: none })] as const;
  for (const m of mouths) { m.solid.renderOrder = ORDER.solid; m.mask.renderOrder = ORDER.mask; group.add(m.solid, m.mask); owned.push(m); }
  group.add(surface, under);
  let skyTime = Number.NaN;
  const isNear = (z0: number, z1: number) => z0 < 64 + TUNNEL_SEEN && z1 > -TUNNEL_SEEN;
  return {
    group,
    update(o) {
      const { clears: c, tunnels: t } = motion;
      motion.update(o, group.position.z);
      const inHall = isNear(t.x, t.y) || isNear(t.z, t.w);
      surface.visible = !o.underground; under.visible = o.underground || inHall;
      inTunnel.value = o.underground ? 1 : 0; inner.value = o.underground ? 0 : 1; innerRange.value = o.underground ? c : t;
      mouths[0].update(o.clear ?? null, group.position); mouths[1].update(o.clear2 ?? null, group.position);
      if (Math.abs(o.time - skyTime) < SKY_STEP) return;
      skyTime = o.time; atmos.set(o.time, 0); atmos.uniforms.uTime.value = o.time;
    },
    dispose() { group.removeFromParent(); for (const item of owned) item.dispose(); },
  };
}
