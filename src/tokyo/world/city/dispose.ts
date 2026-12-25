import * as THREE from 'three';

/** Lepas geometri, material, dan buffer instance di bawah root. Tekstur dilepas pemiliknya. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
