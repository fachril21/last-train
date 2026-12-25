import * as THREE from 'three';
import { HALL_DEPTH, PLATFORM_Y, STAIR_LENGTH, type ExitSide, type Platform, type StationPlan, type Track } from '../../types.ts';

export interface Guide { readonly group: THREE.Group; set(trackId: string | null, exit: ExitSide | null): void; update(dt: number, camera: THREE.Vector3 | null): void; dispose(): void }
type P3 = readonly [number, number, number];
const HALF = 0.62, LIFT = 0.05, PIN_NEAR = 4.5; // penanda disembunyikan saat kamera terlalu dekat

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
  const show = (path: readonly P3[], color: string, at: P3) => {
    ribbon.geometry.dispose();
    const made = ribbonGeometry(path);
    ribbon.geometry = made.geometry; material.uniforms['uLength']!.value = made.length;
    (material.uniforms['uColor']!.value as THREE.Color).set(color); pin.material.color.set(color);
    pin.position.set(...at); base = at[1]; group.visible = true;
  };
  return {
    group,
    set(trackId, exit) {
      const found = plan.platforms.flatMap((p) => p.tracks.map((t) => ({ p, t }))).find((e) => e.t.id === trackId);
      if (found) show(trackPath(found.p, found.t), found.t.service.line.color, pinAt(found.p));
      else if (exit) { const s = exit === 'barat' ? 1 : -1, x = plan.gates[exit] + 0.5; show([[x + s * 11, 0, 7.5], [x - s * 5.5, 0, 7.5]], '#ffc928', [x + s * 1.6, 2.1, 7.5]); }
      else group.visible = false;
    },
    update(dt, camera) { time += dt; pin.visible = !camera || camera.distanceTo(pin.position) > PIN_NEAR; clock.value = time % 1000; pin.position.y = base + Math.sin(time * 3) * 0.12; pin.rotation.y = time * 1.6; },
    dispose() { ribbon.geometry.dispose(); pin.geometry.dispose(); material.dispose(); pin.material.dispose(); },
  };
}

function pinAt(p: Platform): P3 { return [(p.stair.x0 + p.stair.x1) / 2, 2.05, p.wing === 'selatan' ? HALL_DEPTH - 1.1 : 1.1]; }
function trackPath(p: Platform, t: Track): P3[] {
  const s = p.wing === 'selatan' ? 1 : -1, x = (p.stair.x0 + p.stair.x1) / 2, z0 = s > 0 ? HALL_DEPTH : 0, foot = z0 + s * STAIR_LENGTH, y = PLATFORM_Y, tx = t.x - t.side * 3.4;
  return [[x, 0, 7], [x, 0, z0], [x, y, foot], [x, y, foot + s * 1.4], [tx, y, foot + s * 3.6], [tx, y, foot + s * 12]];
}
function ribbonGeometry(path: readonly P3[]): { geometry: THREE.BufferGeometry; length: number } {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let run = 0;
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = (-dz / l) * HALF, nz = (dx / l) * HALF;
    if (i > 0) run += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    pos.push(p[0] - nx, p[1] + LIFT, p[2] - nz, p[0] + nx, p[1] + LIFT, p[2] + nz); uv.push(-1, run, 1, run);
    if (i > 0) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(idx);
  return { geometry, length: run };
}
function pinGeometry(): THREE.BufferGeometry { const g = new THREE.ConeGeometry(0.26, 0.5, 4); g.rotateX(Math.PI); return g; }
