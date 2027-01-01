import * as THREE from 'three';
import { reducedMotion } from '../../game/setelan.ts';

interface Pose { readonly x: number; readonly z: number; readonly dist: number; readonly tilt: number; readonly turn: number; readonly lift: number }
export interface CameraRig { readonly camera: THREE.PerspectiveCamera; readonly distance: number; update(dt: number): void; focus(points: readonly { x: number; z: number }[] | null): void; resize(w: number, h: number): void }

const HOME: Pose = { x: -2, z: 1, dist: 47, tilt: 0.27, turn: 1.12, lift: 5.2 }, EASE = 1.7, MIN_DIST = 11, LOWER = 0.06; // LOWER: rute sedikit naik di layar, bawahnya ditempati bilah hasil

/** Kamera sinematik: berayun pelan di atas kota, atau membingkai beberapa stasiun. */
export function createRig(): CameraRig {
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 1600), target = new THREE.Vector3();
  let goal: Pose = HOME, now: Pose = HOME, clock = 0, points: readonly { x: number; z: number }[] | null = null;
  const frame = (): Pose => {
    if (!points?.length) return HOME;
    const xs = points.map((p) => p.x), zs = points.map((p) => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const tilt = 0.95, tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(((x1 - x0) / 2) / (tan * camera.aspect), (((z1 - z0) / 2) * Math.sin(tilt)) / tan) * 1.3 + MIN_DIST * 0.6;
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 + Math.max(MIN_DIST, dist) * LOWER, dist: Math.max(MIN_DIST, dist), tilt, turn: 0.08, lift: 0 };
  };
  const apply = () => {
    const calm = reducedMotion() ? 0 : 1, free = points ? 0.18 : 1, turn = now.turn + Math.sin(clock * 0.045) * 0.62 * free * calm, tilt = now.tilt + Math.sin(clock * 0.031 + 1) * 0.05 * free * calm;
    target.set(now.x + Math.sin(clock * 0.037) * 6 * (points ? 0 : calm), 0.6, now.z + Math.cos(clock * 0.029) * 4 * (points ? 0 : calm));
    camera.position.set(target.x + Math.sin(turn) * Math.cos(tilt) * now.dist, target.y + Math.sin(tilt) * now.dist, target.z + Math.cos(turn) * Math.cos(tilt) * now.dist);
    target.y += now.lift;
    camera.lookAt(target);
  };
  apply();
  return {
    camera,
    get distance() { return now.dist; },
    update(dt) {
      clock += dt;
      const k = 1 - Math.exp(-Math.min(dt, 0.1) * EASE), mix = (key: keyof Pose) => now[key] + (goal[key] - now[key]) * k;
      now = { x: mix('x'), z: mix('z'), dist: mix('dist'), tilt: mix('tilt'), turn: mix('turn'), lift: mix('lift') };
      apply();
    },
    focus(list) { points = list; goal = frame(); },
    resize(w, h) { camera.aspect = Math.max(0.2, w / Math.max(1, h)); camera.updateProjectionMatrix(); goal = frame(); },
  };
}
