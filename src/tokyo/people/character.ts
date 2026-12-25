import * as THREE from 'three';
import { mulberry32 } from '../core/rng.ts';
import { BONES, BONE_NAMES, type BoneName, PARENT, dimasGeometry } from './dimas.ts';
import { type LegPose, SHIN, legDrop, legPose, stepLength } from './gait.ts';

export interface Character {
  readonly group: THREE.Group; // kaki di y=0, menghadap +z
  readonly stepCount: number; // naik satu tiap telapak mendarat
  update(dt: number, s: { speed: number; sitting: boolean; running: boolean }): void;
  dispose(): void;
}

const ANKLE = 0.08, SEAT_DROP = 0.42, SEAT_BACK = 0.12, WALK_SPEED = 1.2, IDLE_SPEED = 0.08;
type Rig = Record<BoneName, THREE.Bone>;

function buildRig(): Rig {
  const rig = Object.fromEntries(BONE_NAMES.map((n) => [n, new THREE.Bone()])) as Rig;
  for (const name of BONE_NAMES) {
    const [x, y, z] = BONES[name], parent = PARENT[name];
    const [px, py, pz] = parent ? BONES[parent] : [0, 0, 0];
    rig[name].position.set(x - px, y - py, z - pz);
    if (parent) rig[parent].add(rig[name]);
  }
  return rig;
}

/** Hantu cyan: isi tipis, tepi menyala, garis pindai naik pelan. */
function ghostMaterial(time: { value: number }): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: 0x2fcdf5, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGhostN; varying vec3 vGhostV; varying float vGhostY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGhostY = position.y;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvGhostN = normalize(transformedNormal); vGhostV = normalize(-mvPosition.xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vGhostN; varying vec3 vGhostV; varying float vGhostY;')
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(dot(normalize(vGhostN), normalize(vGhostV)), 0.0, 1.0), 1.7);
        float scan = 0.5 + 0.5 * sin(vGhostY * 46.0 - uTime * 3.0);
        outgoingLight += vec3(0.45, 0.4, 0.2) * rim;
        diffuseColor.a = (0.3 + rim * 0.7 + scan * 0.1) * (0.5 + 0.5 * smoothstep(0.0, 0.5, vGhostY));
        #include <opaque_fragment>`);
  };
  return m;
}

export function shadowTexture(): THREE.DataTexture {
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - 15.5, y - 15.5) / 15.5, a = Math.max(0, 1 - r) ** 1.5;
    data[(y * n + x) * 4 + 3] = a * 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

class CharacterRig implements Character {
  readonly group = new THREE.Group();
  private readonly rig = buildRig();
  private readonly geometry = dimasGeometry();
  private readonly skeleton: THREE.Skeleton;
  private readonly materials: THREE.Material[] = [];
  private readonly shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private readonly time = { value: 0 };
  private readonly left: LegPose = { hip: 0, knee: 0, foot: 0 };
  private readonly right: LegPose = { hip: 0, knee: 0, foot: 0 };
  private phase = 0;
  private move = 0; // 0 diam .. 1 berjalan
  private run = 0;
  private sit = 0;
  private speed = 0;

  constructor(look: 'dimas' | 'bayangan', seed: number) {
    this.time.value = mulberry32(seed)() * 20;
    this.group.add(this.rig.hips);
    this.group.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(BONE_NAMES.map((n) => this.rig[n]));
    if (look === 'dimas') {
      this.addSkin(new THREE.MeshLambertMaterial({ vertexColors: true }), 0);
      this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
      this.shadow.position.y = 0.015;
      this.group.add(this.shadow);
    } else {
      this.addSkin(new THREE.MeshBasicMaterial({ colorWrite: false }), 5); // isi depth dulu supaya bagian dalam tidak menumpuk
      this.addSkin(ghostMaterial(this.time), 6);
    }
    this.update(0, { speed: 0, sitting: false, running: false });
  }

  get stepCount(): number { return Math.floor(this.phase / Math.PI); }

  private addSkin(material: THREE.Material, order: number): void {
    const mesh = new THREE.SkinnedMesh(this.geometry, material);
    mesh.bind(this.skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.materials.push(material);
    this.group.add(mesh);
  }

  update(dt: number, s: { speed: number; sitting: boolean; running: boolean }): void {
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
    const speed = s.sitting ? 0 : Math.max(0, s.speed), moving = speed > IDLE_SPEED;
    this.time.value += dt;
    this.speed = ease(this.speed, speed, 12);
    this.move = ease(this.move, moving ? Math.min(1, 0.35 + speed / WALK_SPEED) : 0, moving ? 10 : 8);
    this.run = ease(this.run, s.running && speed > 2 ? 1 : 0, 7);
    this.sit = ease(this.sit, s.sitting ? 1 : 0, 6);
    if (moving) this.phase += (speed * dt * Math.PI) / stepLength(speed, this.run);
    this.poseLegs();
    this.poseBody();
    this.poseArms();
  }

  private poseLegs(): void {
    const { rig, move, run, sit } = this, stride = Math.max(this.speed, 0.6);
    const l = legPose(this.phase, move, run, stride, this.left), r = legPose(this.phase + Math.PI, move, run, stride, this.right);
    const flight = run * move * 0.05 * (0.5 + 0.5 * Math.cos(this.phase * 2 - 0.9 + Math.PI));
    const standing = Math.max(legDrop(l), legDrop(r)) + ANKLE + flight + 0.03; // 0.03: pinggul sedikit di atas sendi paha
    for (const [p, thigh, shin, foot, s] of [[l, rig.thighL, rig.shinL, rig.footL, 1], [r, rig.thighR, rig.shinR, rig.footR, -1]] as const) {
      const hip = THREE.MathUtils.lerp(p.hip, 1.5, sit), knee = THREE.MathUtils.lerp(p.knee, 1.5, sit);
      thigh.rotation.set(-hip, 0, s * THREE.MathUtils.lerp(0.015, 0.09, sit));
      shin.rotation.x = knee;
      foot.rotation.x = hip - knee - p.foot * (1 - sit);
    }
    rig.hips.position.y = THREE.MathUtils.lerp(standing, SHIN + ANKLE + 0.03, sit);
    rig.hips.position.z = -SEAT_DROP * SEAT_BACK * sit;
  }

  private poseBody(): void {
    const { rig, move, run, sit } = this, sway = Math.sin(this.phase), idle = (1 - move) * (1 - sit * 0.5), t = this.time.value;
    const lean = move * (0.045 + run * 0.17), breath = Math.sin(t * 1.7) * 0.012 * idle;
    rig.hips.position.x = -Math.sin(this.phase - 0.5) * -0.016 * move + Math.sin(t * 0.55) * 0.012 * idle;
    rig.hips.rotation.set(lean * 0.5, -Math.cos(this.phase) * 0.1 * move, sway * 0.035 * move);
    rig.thighL.rotation.x += lean * -0.5;
    rig.thighR.rotation.x += lean * -0.5;
    rig.chest.rotation.set(lean * 0.6 + breath + sit * 0.04, Math.cos(this.phase) * (0.19 + run * 0.1) * move, -sway * 0.04 * move);
    rig.head.rotation.set(-lean * 0.9 - breath + sit * 0.05, -Math.cos(this.phase) * 0.09 * move + Math.sin(t * 0.37) * Math.sin(t * 0.21) * 0.45 * idle, sway * 0.012 * move);
    if (this.shadow) this.shadow.scale.set(0.95 + sit * 0.1, 1, 0.95 + run * 0.35 * move + sit * 0.25);
  }

  private poseArms(): void {
    const { rig, move, run, sit } = this, L = THREE.MathUtils.lerp, t = this.time.value;
    for (const [arm, fore, s] of [[rig.armL, rig.foreL, 1], [rig.armR, rig.foreR, -1]] as const) {
      const swing = -s * Math.cos(this.phase - 0.12) * move, idle = Math.sin(t * 1.7 + s) * 0.015 * (1 - move);
      const shoulder = swing * L(0.42, 0.85, run) + move * 0.03 + idle, elbow = L(0.14, 0.32 + Math.max(0, swing) * 0.3, move);
      arm.rotation.set(-L(shoulder, 0.5, sit), 0, s * L(L(0.035, 0.12, run * move), 0.02, sit));
      fore.rotation.set(-L(L(elbow, 1.55 + swing * 0.25, run * move), 0.95, sit), 0, -s * L(run * move * 0.35, 0.35, sit));
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.skeleton.dispose();
    for (const m of this.materials) m.dispose();
    this.shadow?.geometry.dispose();
    this.shadow?.material.map?.dispose();
    this.shadow?.material.dispose();
  }
}

export function createCharacter(o: { look: 'dimas' | 'bayangan'; seed: number }): Character {
  return new CharacterRig(o.look, o.seed);
}
