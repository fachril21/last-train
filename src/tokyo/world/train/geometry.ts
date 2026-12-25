import * as THREE from 'three';
import { TRAIN_LENGTH } from '../../types.ts';

/** Bola pembatas seluruh kereta, untuk InstancedMesh yang isinya bergeser. */
export const CAR_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 1, TRAIN_LENGTH / 2), TRAIN_LENGTH / 2 + 4);

const cache = new Map<string, THREE.BufferGeometry>();
/** Geometri dipakai bersama semua kereta dan sengaja tidak pernah dibuang. */
export function shared(key: string, make: () => { build(): THREE.BufferGeometry }): THREE.BufferGeometry {
  const found = cache.get(key);
  if (found) return found;
  const made = make().build();
  cache.set(key, made);
  return made;
}
