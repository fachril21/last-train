import * as THREE from 'three';
import { RASA } from '../core/rasa.ts';
import { mulberry32 } from '../core/rng.ts';
import { BONES, BONE_NAMES, type BoneName, PARENT, dimasGeometry } from './dimas.ts';
import { Feet, IDLE_SPEED, anklePoint } from './feet.ts';
import { ANKLE, type LegPose, SHIN, hipHeight, reachUp, smooth, solveLeg, strideOf } from './gait.ts';

export interface Character {
  readonly group: THREE.Group; // kaki di y=0, menghadap +z
  readonly stepCount: number; // naik satu tiap telapak mendarat
  update(dt: number, s: { speed: number; sitting: boolean; running: boolean }): void;
  dispose(): void;
}

const SEAT_DROP = 0.42, SEAT_BACK = 0.12, WALK_SPEED = 1.2, HIP_UP = 0.03, // pinggul sedikit di atas sendi paha
  MAX_LEAN = 0.13; // radian, 7,4 derajat
const AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0), AXIS_Z = new THREE.Vector3(0, 0, 1);
const aim = new THREE.Vector3(), turn = new THREE.Quaternion(), goal = new THREE.Quaternion(), seat = new THREE.Quaternion(), ankle: [number, number, number] = [0, 0, 0], bent: LegPose = { hip: 0, knee: 0, foot: 0 };
const SEATED = [new THREE.Euler(-1.5, 0, 0.09), new THREE.Euler(-1.5, 0, -0.09)] as const;
const wrap = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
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
  private readonly feet = new Feet();
  private move = 0; // 0 diam .. 1 berjalan
  private run = 0; // 0 jalan .. 1 lari penuh
  private sit = 0;
  private speed = 0;
  private slow = 0; // laju dan arah yang tertinggal: selisihnya dengan yang sekarang = dorongan ke badan
  private slowYaw = 0;
  private yaw = NaN;
  private pitch = 0; // condong karena mulai/mengerem dan karena berbelok
  private roll = 0;
  private sink = 0;
  private bend = 0; // siku menekuk seperti orang lari
  private swing = 0; // ayunan lengan dan dada, -1..1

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

  get stepCount(): number { return this.feet.landed; }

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
    const speed = s.sitting ? 0 : Math.max(0, s.speed / this.group.scale.z), moving = speed > IDLE_SPEED, yaw = this.group.rotation.y;
    if (Number.isNaN(this.yaw)) this.yaw = this.slowYaw = yaw;
    const turned = wrap(yaw - this.yaw);
    this.yaw = yaw;
    this.time.value += dt;
    this.speed = ease(this.speed, speed, 12);
    this.move = ease(this.move, moving ? Math.min(1, 0.35 + speed / WALK_SPEED) : 0, moving ? 10 : 8);
    this.run = Math.min(1, Math.max(0, (this.speed - 1.6) / 4.4));
    this.bend = ease(this.bend, smooth(this.speed, 1.8, 4.5), 9);
    this.sit = ease(this.sit, s.sitting ? 1 : 0, 6);
    this.slow = ease(this.slow, speed, 7);
    this.slowYaw = yaw - wrap(yaw - this.slowYaw) * Math.exp(-7 * dt);
    this.feet.advance(dt, speed, turned, strideOf(this.speed));
    this.swing = ease(this.swing, Math.cos(this.feet.phase + 0.25), 25);
    this.push(speed, ease);
    this.poseBody();
    this.poseLegs(ease);
    this.poseArms();
  }

  /** Badan condong ke arah dorongan: maju saat mulai, mundur saat mengerem, ke dalam saat berbelok. */
  private push(speed: number, ease: (from: number, to: number, rate: number) => number): void {
    const ahead = (speed - this.slow) * 0.04, side = -speed * wrap(this.yaw - this.slowYaw) * 0.1, size = Math.hypot(ahead, side);
    const k = size > 1e-6 ? (RASA.condong * MAX_LEAN * Math.tanh(size / MAX_LEAN)) / size : 0;
    this.pitch = ease(this.pitch, ahead * k, 14);
    this.roll = ease(this.roll, side * k, 14);
  }

  private poseBody(): void {
    const { rig, move, run, sit, pitch, roll, swing, feet: { phase } } = this, sway = Math.sin(phase), idle = (1 - move) * (1 - sit * 0.5), t = this.time.value;
    const lean = move * (0.045 + run * 0.15), breath = Math.sin(t * 1.7) * 0.012 * idle;
    rig.hips.position.x = Math.sin(phase - 0.5) * 0.016 * move + Math.sin(t * 0.55) * 0.012 * idle - roll * 0.25;
    rig.hips.position.z = pitch * 0.25 - SEAT_DROP * SEAT_BACK * sit;
    rig.hips.rotation.set(lean * 0.5 + pitch * 0.5, -swing * (0.1 + run * 0.06) * move, sway * 0.035 * move + roll * 0.5);
    rig.chest.rotation.set(lean * 0.6 + pitch * 0.5 + breath + sit * 0.04, swing * (0.19 + run * 0.16) * move, -sway * 0.04 * move + roll * 0.5);
    rig.head.rotation.set(-lean * 0.9 - pitch * 0.6 - breath + sit * 0.05, -swing * 0.09 * move + Math.sin(t * 0.37) * Math.sin(t * 0.21) * 0.45 * idle, sway * 0.012 * move - roll * 0.6);
    if (this.shadow) this.shadow.scale.set(0.95 + sit * 0.1, 1, 0.95 + run * 0.35 * move + sit * 0.25);
  }

  /** Telapak dulu, baru sudut kaki: pinggul boleh bergoyang tanpa menggeser telapak. */
  private poseLegs(ease: (from: number, to: number, rate: number) => number): void {
    const { rig, sit, feet } = this, { hips } = rig, apart = Math.min(1, Math.abs(feet.left.z - feet.right.z) * 4), stand = hipHeight(feet.phase, strideOf(this.speed), Math.max(this.move, apart)) + HIP_UP; // kaki masih terbuka: pinggul belum naik
    let low = 0;
    for (const f of [feet.left, feet.right]) if (!f.air) {
      anklePoint(f, ankle);
      const joint = rig[f === feet.left ? 'thighL' : 'thighR'].position;
      aim.copy(joint).applyQuaternion(hips.quaternion).add(hips.position);
      low = Math.max(low, stand + aim.y - hips.position.y - ankle[1] - reachUp(Math.hypot(ankle[0] - aim.x, ankle[2] - aim.z)));
    }
    this.sink = Math.max(low, ease(this.sink, low, 12)); // turun seketika supaya telapak tidak terangkat, naik lagi pelan
    hips.position.y = stand - this.sink;
    for (const [f, thigh, shin, foot] of [[feet.left, rig.thighL, rig.shinL, rig.footL], [feet.right, rig.thighR, rig.shinR, rig.footR]] as const) {
      anklePoint(f, ankle);
      turn.copy(hips.quaternion).invert();
      aim.fromArray(ankle).sub(hips.position).applyQuaternion(turn).sub(thigh.position);
      solveLeg(aim.z, Math.hypot(aim.x, aim.y), bent);
      thigh.quaternion.setFromAxisAngle(AXIS_Z, Math.atan2(aim.x, -aim.y)).multiply(goal.setFromAxisAngle(AXIS_X, -bent.hip));
      shin.quaternion.setFromAxisAngle(AXIS_X, bent.knee);
      turn.copy(hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert();
      foot.quaternion.copy(turn).multiply(goal.setFromAxisAngle(AXIS_Y, f.yaw)).multiply(goal.setFromAxisAngle(AXIS_X, -f.pitch));
      if (sit > 1e-3) {
        thigh.quaternion.slerp(seat.setFromEuler(SEATED[f.side === 1 ? 0 : 1]), sit);
        shin.quaternion.slerp(seat.setFromAxisAngle(AXIS_X, 1.5), sit);
        foot.quaternion.slerp(seat.identity(), sit);
      }
    }
    hips.position.y = THREE.MathUtils.lerp(hips.position.y, SHIN + ANKLE + HIP_UP, sit);
  }

  private poseArms(): void {
    const { rig, move, run, sit, bend } = this, L = THREE.MathUtils.lerp, t = this.time.value;
    for (const [arm, fore, s] of [[rig.armL, rig.foreL, 1], [rig.armR, rig.foreR, -1]] as const) {
      const swing = -s * this.swing * move, idle = Math.sin(t * 1.7 + s) * 0.015 * (1 - move);
      const shoulder = swing * L(0.42, 0.85, run) + move * 0.03 + idle, elbow = L(0.14, 0.32 + Math.max(0, swing) * 0.3, move);
      arm.rotation.set(-L(shoulder, 0.5, sit), 0, s * L(L(0.035, 0.12, bend * move), 0.02, sit));
      fore.rotation.set(-L(L(elbow, 1.55 + swing * 0.25, bend * move), 0.95, sit), 0, -s * L(bend * move * 0.35, 0.35, sit));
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
