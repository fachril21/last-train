import * as THREE from 'three';
import { Mesher, type Paint } from '../builder.ts';
import { type Clear, TUNNEL_TOP } from './clear.ts';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './shaders.ts';

const BLACK = 0, CONCRETE = 1, SOOT = 2, SHADE = 3;
const DECK = 7.65, TUBE = 6.6, TUBE_TOP = TUNNEL_TOP, HOLE = 1.85, FLOOR = -1.2, BRIDGE = 6, LIFT = 0.15;
const paint = (part: number): Paint => ({ color: part === BLACK ? 0x010102 : part === CONCRETE ? 0x9a988f : 0x77746c, tint: part });

const VERTEX = /* glsl */`
  ${VERTEX_HEAD}
  uniform vec3 uGeser;
  void main() { vLocal = position; vInfo = vec4(aMix.x, 0.0, 0.3, 0.0); selesai(position, normal); vPos = position + uGeser; }
`;
const FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD}
  void main() {
    float bagian = floor(vInfo.x + 0.5); vec3 c = vColor * (0.85 + 0.15 * acak(floor(vLocal.x / 2.4), floor(vLocal.y / 1.6)));
    if (bagian == 3.0) { // kolong jembatan: tiang beton, di antaranya gelap, sedikit pantulan dari tanah
      float tiang = step(mod(vLocal.x, 9.0), 1.3), tinggi = clamp((vLocal.y + 1.3) / 7.3, 0.0, 1.0);
      vec3 gelap = mix(uHorizon, vec3(0.5, 0.47, 0.42), 0.6) * mix(0.16, 0.03, sqrt(tinggi)) * (0.12 + uDay);
      keluar(kabut(mix(gelap, terangi(c * 0.55, normalize(vNormal2)), tiang), 1.0));
    } else if (bagian == 2.0) keluar(mix(c * vec3(0.12, 0.115, 0.11), vec3(0.004, 0.005, 0.008), smoothstep(20.0, 170.0, jauh())));
    else keluar(bagian == 1.0 ? kabut(terangi(c, normalize(vNormal2)), 1.0) : vColor);
  }
`;

/** Panel tegak di z, menghadap +z kalau out > 0. */
function panel(m: Mesher, x0: number, x1: number, y0: number, y1: number, z: number, out: number, part: number): void {
  if (x1 - x0 < 0.01) return;
  if (out > 0) m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], paint(part)); else m.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], paint(part));
}
/** Dinding berlubang setengah lebar `half` di sekitar rel kereta (x 0). */
function holed(m: Mesher, x0: number, x1: number, y0: number, y1: number, half: number, top: number, z: number, out: number, part: number): void {
  panel(m, x0, -half, y0, y1, z, out, part); panel(m, half, x1, y0, y1, z, out, part);
  if (y1 > top) panel(m, -half, half, top, y1, z, out, part);
}

const EMPTY = new THREE.BufferGeometry();
/** Muka pertemuan stasiun dan perjalanan: bayangan di bawah jembatan jalan, mulut terowongan, dan `mask`, lubang di panel gelap stasiun. */
export class Mouths {
  readonly solid: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly mask: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly shift = { value: new THREE.Vector3() };
  private z0 = Number.NaN;
  private z1 = Number.NaN;
  private x = Number.NaN;
  private ground = Number.NaN;

  constructor(uniforms: Record<string, THREE.IUniform>) {
    const make = (o: THREE.ShaderMaterialParameters) => {
      const mesh = new THREE.Mesh(EMPTY, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...uniforms, uGeser: this.shift }, ...o }));
      mesh.frustumCulled = false;
      return mesh;
    };
    this.solid = make({}); this.mask = make({ colorWrite: false });
  }

  /** Geometri ada di koordinat stasiun, jadi hanya disusun ulang saat stasiunnya berganti. */
  update(c: Clear | null, at: THREE.Vector3): void {
    this.solid.visible = this.mask.visible = c !== null;
    if (!c) return;
    this.shift.value.set(0, 0, -at.z);
    this.solid.position.z = this.mask.position.z = -at.z;
    if (c.z0 === this.z0 && c.z1 === this.z1 && at.x === this.x && c.ground === this.ground) return;
    this.z0 = c.z0; this.z1 = c.z1; this.x = at.x; this.ground = c.ground;
    const solid = new Mesher(false), mask = new Mesher(false), x0 = c.x0 - at.x, x1 = c.x1 - at.x, yard = c.ground - 0.1;
    /** Panel gelap stasiun di z; out = arah menjauhi peron. */
    const throat = (z: number, out: number) => { for (const [side, part] of [[out, SOOT], [-out, BLACK]] as const) holed(solid, -TUBE, TUBE, FLOOR, TUBE_TOP, HOLE, TUBE_TOP, z, side, part); panel(mask, -HOLE, HOLE, FLOOR, TUBE_TOP, z - out * LIFT, -out, BLACK); };
    if (c.underground) { throat(c.z0, -1); throat(c.z1, 1); }
    else for (const [z, out] of [[c.z0, -1], [c.z1, 1]] as const) holed(solid, x0, x1, yard, BRIDGE, DECK, BRIDGE, z, -out, SHADE);
    if (c.tunnel) {
      const isLow = c.tunnel.z0 - c.z0 < c.z1 - c.tunnel.z1, [portal, mouth, out] = isLow ? [c.tunnel.z1, c.tunnel.z0, -1] : [c.tunnel.z0, c.tunnel.z1, 1];
      throat(portal, out); holed(solid, x0, x1, yard, BRIDGE, TUBE, TUBE_TOP, mouth, out, CONCRETE);
    }
    this.clean(); this.solid.geometry = solid.build(); this.mask.geometry = mask.build();
  }

  private clean(): void { for (const m of [this.solid, this.mask]) if (m.geometry !== EMPTY) m.geometry.dispose(); }
  dispose(): void { this.clean(); this.solid.material.dispose(); this.mask.material.dispose(); }
}
