import * as THREE from 'three';
import type { ExitSide, Rect, StationPlan, Track } from '../../types.ts';
import { type Goal, type Mouth, endsOf, netOf, stepTo } from './lorong.ts';

export interface Guide { readonly group: THREE.Group; set(trackId: string | null, exit: ExitSide | null): void; update(dt: number, camera: THREE.Vector3 | null): void; dispose(): void }
type P3 = readonly [number, number, number];
const ASIDE = 2.6, HALF = 0.62, LIFT = 0.05, PIN_NEAR = 4.5; // penanda disembunyikan saat kamera terlalu dekat

/** Pita panah bercahaya yang mengalir di lantai ke tangga atau gerbang yang dituju. */
export function createGuide(plan: StationPlan): Guide {
  const group = new THREE.Group(), clock = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { uTime: clock, uColor: { value: new THREE.Color('#fff') }, uLength: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uLength; varying vec2 vUv;
void main(){ float a = abs(vUv.x); float w = fract((vUv.y + a * 0.55) / 1.3 - uTime * 0.9);
float chev = smoothstep(0.0, 0.08, w) * (1.0 - smoothstep(0.38, 0.5, w)); float edge = 1.0 - smoothstep(0.86, 1.0, a); float side = smoothstep(0.86, 0.93, a) * edge;
float ends = smoothstep(0.0, 1.2, vUv.y) * (1.0 - smoothstep(uLength - 0.8, uLength, vUv.y));
gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.25) * (chev * 0.85 + 0.16 + side * 0.6) * edge * ends, 1.0); }`,
  });
  const ribbon = new THREE.Mesh(new THREE.BufferGeometry(), material);
  const pin = new THREE.Mesh(pinGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  ribbon.renderOrder = 4; ribbon.frustumCulled = false; group.add(ribbon, pin); group.visible = false;
  let time = 0, base = 0;
  const show = (paths: readonly (readonly P3[])[], color: string, at: P3) => {
    ribbon.geometry.dispose();
    const made = ribbonGeometry(paths);
    ribbon.geometry = made.geometry; material.uniforms['uLength']!.value = made.length;
    (material.uniforms['uColor']!.value as THREE.Color).set(color); pin.material.color.set(color);
    pin.position.set(...at); base = at[1]; group.visible = true;
  };
  return {
    group,
    set(trackId, exit) {
      const track = plan.platforms.flatMap((p) => p.tracks).find((t) => t.id === trackId), platform = track && plan.platforms.find((p) => p.tracks.includes(track));
      if (track && platform) {
        const doors = endsOf(plan, platform).filter((m) => !m.isClosed), main = doors[0]!;
        show([...doors.map((m) => trackPath(m, track)), ...detours(plan, { platform }, main.x)], track.service.line.color, [main.x, 2.05, main.z + (main.isSouth ? -1.1 : 1.1)]);
      } else if (exit) {
        const s = exit === 'barat' ? 1 : -1, x = plan.gates[exit] + 0.5, z = plan.exitHall[exit].z0 + 7.5;
        show([[[x + s * 11, 0, z], [x - s * 5.5, 0, z]], ...detours(plan, { exit }, x)], '#ffc928', [x + s * 1.6, 2.1, z]);
      }
      else group.visible = false;
    },
    update(dt, camera) { time += dt; pin.visible = !camera || camera.distanceTo(pin.position) > PIN_NEAR; clock.value = time % 1000; pin.position.y = base + Math.sin(time * 3) * 0.12; pin.rotation.y = time * 1.6; },
    dispose() { ribbon.geometry.dispose(); pin.geometry.dispose(); material.dispose(); pin.material.dispose(); },
  };
}

/** Dari tengah aula turun lewat tangga m sampai melewati kakinya. */
function stairPath(m: Mouth): P3[] {
  const s = m.isSouth ? 1 : -1, foot = m.isSouth ? m.rect.z1 : m.rect.z0;
  return [[m.x, 0, m.z - s * 7], [m.x, 0, m.z], [m.x, m.p.y, foot], [m.x, m.p.y, foot + s * 1.4]];
}
function trackPath(m: Mouth, t: Track): P3[] {
  const s = m.isSouth ? 1 : -1, foot = m.isSouth ? m.rect.z1 : m.rect.z0, tx = t.x - t.side * 3.4;
  return [...stairPath(m), [tx, m.p.y, foot + s * 3.6], [tx, m.p.y, foot + s * 12]];
}
/** Dari tiap aula yang tidak tersambung langsung: turun ke peron penghubung, menyusurinya, lalu naik ke aula di ujung satunya. */
function detours(plan: StationPlan, goal: Goal, x: number): P3[][] {
  const net = netOf(plan);
  return plan.halls.flatMap((hall: Rect) => {
    const m = stepTo(net, hall, x, goal)?.mouth;
    if (!m || ('platform' in goal && m.p === goal.platform)) return [];
    const other = endsOf(plan, m.p).find((e) => e.isFar !== m.isFar)!, down = stairPath(m), up = stairPath(other).reverse(), side = m.x + ASIDE;
    return [[...down, [side, m.p.y, down[3]![2] + (m.isSouth ? 2.6 : -2.6)], [side, m.p.y, up[0]![2] + (m.isSouth ? -2.6 : 2.6)], ...up]];
  });
}
function ribbonGeometry(paths: readonly (readonly P3[])[]): { geometry: THREE.BufferGeometry; length: number } {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let length = 0;
  for (const path of paths) {
    let run = 0;
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = (-dz / l) * HALF, nz = (dx / l) * HALF, n = pos.length / 3;
      if (i > 0) run += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      pos.push(p[0] - nx, p[1] + LIFT, p[2] - nz, p[0] + nx, p[1] + LIFT, p[2] + nz); uv.push(-1, run, 1, run);
      if (i > 0) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
    });
    length = Math.max(length, run); // ujung pita yang lebih pendek tidak memudar
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(idx);
  return { geometry, length };
}
function pinGeometry(): THREE.BufferGeometry { const g = new THREE.ConeGeometry(0.26, 0.5, 4); g.rotateX(Math.PI); return g; }
