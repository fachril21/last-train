import * as THREE from 'three';
import type { Point, Rect } from '../../types.ts';
import { skyAt } from '../sky.ts';
import type { Atlas } from './atlas.ts';
import type { Theme } from './theme.ts';
import { floorTexture, tactileTexture, wallTexture } from './theme.ts';

/** Satu keluarga bahan untuk satu suasana cahaya: 'dalam' tetap terang, 'luar' ikut langit. */
export interface Family { readonly atlas: THREE.MeshBasicMaterial; readonly tile: THREE.MeshBasicMaterial; readonly tactile: THREE.MeshBasicMaterial; readonly floor: THREE.MeshBasicMaterial; readonly fx: THREE.ShaderMaterial }
export interface Materials {
  readonly dalam: Family; readonly /** Lantai tiap aula, urut plan.halls: pantulannya bergantung letak dinding. */ lantai: readonly THREE.MeshBasicMaterial[]; readonly luar: Family; readonly bawah: Family;
  readonly glass: THREE.MeshBasicMaterial; readonly signs: THREE.MeshBasicMaterial; readonly plafon: THREE.MeshBasicMaterial;
  setTime(time: number): void;
  dispose(): void;
}

const FLOOR_VERTEX = `#include <project_vertex>
vFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
/** Pantulan analitis: sinar pandang dipantulkan ke plafon/dinding, lalu lampu dan muka toko digambar dengan rumus. */
const FLOOR_FRAGMENT = `
vec3 fv = normalize(vFloor - cameraPosition);
vec2 cell = floor(vFloor.xz * 2.0);
vec2 wob = fract(sin(vec2(dot(cell, vec2(12.9, 78.2)), dot(cell, vec2(39.3, 11.1)))) * 43758.5) - 0.5;
vec3 rr = normalize(vec3(fv.x + wob.x * 0.012, max(-fv.y, 0.02), fv.z + wob.y * 0.012));
float fres = 0.07 + 0.75 * pow(1.0 - rr.y, 3.5);
float tc = uCeil / rr.y;
vec2 hit = vFloor.xz + rr.xz * tc;
float soft = 0.10 + tc * 0.022;
vec3 refl = vec3(0.0);
#ifdef HALL
  float tw = (rr.z > 0.0 ? uRect.w - vFloor.z : uRect.z - vFloor.z) / (abs(rr.z) < 0.0005 ? 0.0005 : rr.z);
  float dz = abs(mod(hit.y - uRect.z - 0.25, 4.5) - 2.25);
  float dx = abs(mod(hit.x, 8.0) - 4.0);
  float strip = (1.0 - smoothstep(0.12, 0.12 + soft * 2.0, dz)) * (1.0 - smoothstep(3.1, 3.3 + soft, dx));
  vec3 up = vec3(0.16, 0.17, 0.2) + vec3(1.5, 1.45, 1.32) * strip;
  float hy = rr.y * tw;
  vec3 shop = texture2D(uWall, vec2((vFloor.x + rr.x * tw) / uRect.y, rr.z > 0.0 ? 0.75 : 0.25)).rgb;
  vec3 side = shop * smoothstep(0.0, 0.5, hy) * (1.0 - smoothstep(2.5, 3.4, hy)) * 1.5 + vec3(0.09, 0.1, 0.13);
  refl = tw < tc ? side : up;
#else
  float cx = mod(hit.x - uRect.x, 16.0) - 8.0;
  float dl = abs(abs(cx) - 2.0);
  float dash = 1.0 - smoothstep(1.7, 1.9 + soft, abs(mod(hit.y - uRect.z, 5.0) - 2.5));
  refl = vec3(0.1, 0.11, 0.14) + vec3(1.35, 1.32, 1.2) * (1.0 - smoothstep(0.1, 0.1 + soft * 2.2, dl)) * dash;
#endif
outgoingLight += refl * fres * uGloss;
#include <opaque_fragment>`;

/** Benda yang terlalu dekat kamera larut dengan pola titik, jadi papan dan pilar tidak menutup pemain. */
export function fadeNear(m: THREE.MeshBasicMaterial, near: number, far: number): THREE.MeshBasicMaterial {
  m.onBeforeCompile = (s) => addNearFade(s, near, far);
  m.customProgramCacheKey = () => 'pudar-dekat';
  return m;
}
export function addNearFade(s: THREE.WebGLProgramParametersWithUniforms, near: number, far: number): void {
  s.uniforms['uFade'] = { value: new THREE.Vector2(near, far) };
  s.vertexShader = `varying vec3 vNear;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvNear = mvPosition.xyz;')}`;
  s.fragmentShader = `varying vec3 vNear; uniform vec2 uFade;\n${s.fragmentShader.replace('void main() {', `void main() {
  float keep = smoothstep(uFade.x, uFade.y, length(vNear));
  if (keep < 1.0 && keep <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;`)}`;
}

interface FloorOptions { readonly map: THREE.Texture; readonly ceil: number; readonly rect: Rect; readonly gloss: number; readonly wall: THREE.Texture | null }

function floorMaterial(o: FloorOptions): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: o.map, vertexColors: true });
  if (o.wall) m.defines = { ...m.defines, HALL: '' };
  m.onBeforeCompile = (s) => {
    s.uniforms['uCeil'] = { value: o.ceil }; s.uniforms['uGloss'] = { value: o.gloss }; s.uniforms['uWall'] = { value: o.wall };
    s.uniforms['uRect'] = { value: new THREE.Vector4(o.rect.x0, o.rect.x1, o.rect.z0, o.rect.z1) };
    s.vertexShader = `varying vec3 vFloor;\n${s.vertexShader.replace('#include <project_vertex>', FLOOR_VERTEX)}`;
    s.fragmentShader = `varying vec3 vFloor;\nuniform float uCeil; uniform float uGloss; uniform vec4 uRect; uniform sampler2D uWall;\n${s.fragmentShader.replace('#include <opaque_fragment>', FLOOR_FRAGMENT)}`;
  };
  m.customProgramCacheKey = () => (o.wall ? 'lantai-aula' : 'lantai-peron');
  return m;
}

function fxMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uGlow: { value: 1 } },
    vertexShader: 'attribute vec4 tint; varying vec4 vTint; varying vec2 vUv; void main(){ vTint = tint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uGlow; varying vec4 vTint; varying vec2 vUv; void main(){ vec2 a = 1.0 - smoothstep(0.15, 1.0, abs(vUv)); float f = a.x * a.y; gl_FragColor = vec4(vTint.rgb * uGlow * f, vTint.a * f); }',
  });
}

const CLOSE = 0.15, CLEAR = 0.5; // yang menutupi pemain dari jauh dilubangi game/tembus.ts, jadi di sini cukup yang menempel di lensa
export interface MaterialInput { readonly atlas: Atlas; readonly theme: Theme; readonly seed: number; readonly halls: readonly { readonly rect: Rect; readonly wall: THREE.Texture }[]; readonly ceiling: number; readonly stripLuar: Point; readonly stripBawah: Point }

export function createMaterials(o: MaterialInput): Materials {
  const floorMap = floorTexture(o.theme, o.seed), wallMap = wallTexture(o.theme, o.seed), tactileMap = tactileTexture();
  const basic = (map: THREE.Texture, offset = 0) => new THREE.MeshBasicMaterial({ map, vertexColors: true, polygonOffset: offset !== 0, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  const strip = (p: Point): Rect => ({ x0: p.x, x1: 0, z0: p.z, z1: 0 }); // titik nol pola lampu peron
  const family = (floor: THREE.MeshBasicMaterial): Family => ({ atlas: fadeNear(basic(o.atlas.texture), CLOSE, CLEAR), tile: fadeNear(basic(wallMap), CLOSE, CLEAR), tactile: basic(tactileMap, -2), floor, fx: fxMaterial() });
  const lantai = o.halls.map((h) => floorMaterial({ map: floorMap, ceil: o.ceiling, rect: h.rect, gloss: 1, wall: h.wall })), dalam = family(lantai[0]!);
  const luar = family(floorMaterial({ map: floorMap, ceil: 3.4, rect: strip(o.stripLuar), gloss: 0.45, wall: null }));
  const bawah = family(floorMaterial({ map: floorMap, ceil: 4, rect: strip(o.stripBawah), gloss: 0.85, wall: null }));
  const signs = fadeNear(basic(o.atlas.texture), 3, 5.2);
  const plafon = basic(o.atlas.texture); // plafon tidak ikut larut
  const glass = new THREE.MeshBasicMaterial({ color: '#a9d3e6', transparent: true, opacity: 0.14, depthWrite: false });
  const night = new THREE.Color('#6d74a0'), tint = new THREE.Color();
  return {
    dalam, lantai, luar, bawah, glass, signs, plafon,
    setTime(time) {
      const sky = skyAt(time);
      tint.copy(night).lerp(sky.sun, 0.25 * (1 - sky.lamps)).lerp(WHITE_COLOR, Math.min(1, sky.day * 1.1) * 0.95);
      luar.atlas.color.copy(tint);
      for (const m of [luar.tile, luar.tactile, luar.floor]) m.color.copy(tint).lerp(LAMP_LIT, sky.lamps * 0.72); // di bawah atap peron lampu yang berkuasa
      const hall = 0.94 + sky.day * 0.06;
      for (const m of [dalam.atlas, dalam.tile, dalam.tactile, ...lantai]) m.color.setRGB(hall, hall * (0.97 + sky.day * 0.03), hall * (0.92 + sky.day * 0.08));
      luar.fx.uniforms['uGlow']!.value = 0.12 + sky.lamps * 0.88;
      glass.opacity = 0.1 + sky.lamps * 0.12;
    },
    dispose() {
      for (const f of [dalam, luar, bawah]) for (const m of [f.atlas, f.tile, f.tactile, f.floor, f.fx]) m.dispose();
      for (const m of lantai) m.dispose();
      for (const t of [floorMap, wallMap, tactileMap, o.atlas.texture, ...o.halls.map((h) => h.wall)]) t.dispose();
      glass.dispose(); signs.dispose(); plafon.dispose();
    },
  };
}
const WHITE_COLOR = new THREE.Color(1, 1, 1), LAMP_LIT = new THREE.Color(0.95, 0.88, 0.78);
