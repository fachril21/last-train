import * as THREE from 'three';
import type { Line } from '../../types.ts';
import { COMMON_GLSL, OUTPUT_GLSL, type Atmos } from './atmos.ts';
import { LANE_GAP, LINE_Y, type Network, type PathPoint } from './paths.ts';

export interface RouteLeg { readonly lineId: string; readonly stops: readonly string[] }
interface Strip { readonly color: string; readonly points: readonly PathPoint[] }

/** Pita datar: lebar dan jarak lajur dihitung di shader memakai uWiden (makin jauh kamera, makin lebar). */
function stripGeometry(strips: readonly Strip[]): THREE.BufferGeometry {
  const pos: number[] = [], perp: number[] = [], info: number[] = [], col: number[] = [], index: number[] = [], c = new THREE.Color();
  strips.forEach(({ color, points }, n) => {
    c.set(color);
    let along = 0;
    points.forEach((p, i) => {
      if (i) along += Math.hypot(p.x - points[i - 1]!.x, p.z - points[i - 1]!.z);
      const base = pos.length / 3;
      for (const side of [-1, 1]) { pos.push(p.x, LINE_Y + n * 0.0015, p.z); perp.push(p.px, p.pz); info.push(p.lane, side, along); col.push(c.r, c.g, c.b); }
      if (i) index.push(base - 2, base, base - 1, base - 1, base, base + 1);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPerp', new THREE.Float32BufferAttribute(perp, 2));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

/** Perpanjang hop kereta cepat jadi ruas antar stasiun bersebelahan, supaya bisa dicocokkan dengan kereta lokal. */
function eachStation(line: Line | undefined, stops: readonly string[]): readonly string[] {
  if (!line) return stops;
  const n = line.stops.length, at = (id: string) => line.stops.indexOf(id);
  return stops.flatMap((to, k) => {
    if (!k) return [to];
    const a = at(stops[k - 1]!), ahead = line.loop ? (at(to) - a + n) % n : at(to) - a, back = line.loop ? ahead > n / 2 : ahead < 0; // sama dengan Network.between
    return Array.from({ length: back && line.loop ? n - ahead : Math.abs(ahead) }, (_, i) => line.stops[(a + (back ? -1 : 1) * (i + 1) + n) % n]!);
  });
}

/** Geser garis tercepat ke kanan arah jalan, sebesar `shift(i)` lajur di titik ke-i, supaya tidak tertutup rute pemain. */
function beside(points: readonly PathPoint[], shift: (i: number) => number): readonly PathPoint[] {
  const a = points[0], b = points[1];
  if (!a || !b) return points;
  const side = a.px * (a.z - b.z) + a.pz * (b.x - a.x) >= 0 ? 1 : -1;
  return points.map((p, i) => ({ ...p, px: p.px * side, pz: p.pz * side, lane: p.lane * side + shift(i) }));
}

const VERTEX = COMMON_GLSL + /* glsl */`
attribute vec2 aPerp; attribute vec3 aInfo, aColor; uniform float uWiden, uHalf; varying vec3 vC; varying vec2 vS; varying float vFar;
void main(){ vec3 p=position; p.xz+=aPerp*(aInfo.x*${LANE_GAP.toFixed(3)}+aInfo.y*uHalf)*uWiden; vC=aColor; vS=aInfo.yz;
  vec4 mv=modelViewMatrix*vec4(p,1.); vFar=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
const ROUTE_HALF = 0.27, BEST_HALF = 0.17, BESIDE = (ROUTE_HALF + BEST_HALF) / LANE_GAP, SLIDE = 4; // SLIDE: banyak titik untuk pindah ke samping
const HEAD = COMMON_GLSL + 'uniform float uAlpha, uDim, uWiden; varying vec3 vC; varying vec2 vS; varying float vFar;\n';
const FRAGMENTS = {
  jalur: /* glsl */`void main(){ float e=abs(vS.x), aa=fwidth(vS.x)*1.2; float core=smoothstep(.62,.2,e);
    vec3 night=vC*1.25+core*.1, day=mix(vC*.35,vC*1.02+.03,smoothstep(.86,.86-aa,e));
    vec3 col=mix(day,night,uLamp); col=mix(col,uHorizon,hazeOf(vFar)*.7); float grey=dot(vC,vec3(.33));
    col=mix(col,vec3(grey)*mix(.65,.28,uLamp)+uHorizon*.25,uDim);
    gl_FragColor=vec4(col,smoothstep(1.,1.-aa,e)*uAlpha*(1.-.55*uDim)); ${OUTPUT_GLSL} }`,
  pendar: /* glsl */`void main(){ float e=1.-abs(vS.x); gl_FragColor=vec4(vC*e*e*uAlpha*uLamp*(1.-.92*uDim)*(1.-hazeOf(vFar)),1.); ${OUTPUT_GLSL} }`,
  rute: /* glsl */`void main(){ float e=abs(vS.x), aa=fwidth(vS.x)*1.2; float f=fract((vS.y+e*.35*uWiden)/(2.6*uWiden)-uTime*.75);
    float pulse=smoothstep(.5,.92,f)*smoothstep(1.,.95,f); vec3 body=mix(vC*1.05,vec3(1.),pulse*.75);
    vec3 col=mix(vec3(1.),body,smoothstep(.8,.8-aa,e)); gl_FragColor=vec4(col,smoothstep(1.,1.-aa,e)); ${OUTPUT_GLSL} }`,
  // Pita gelap dengan putus-putus putih: terbaca di atas kota siang maupun malam, dan tanpa membedakan warna.
  cepat: /* glsl */`void main(){ float e=abs(vS.x), aa=fwidth(vS.x)*1.2, d=vS.y/(1.5*uWiden), da=fwidth(d); float f=abs(fract(d)-.5);
    float dash=smoothstep(.31+da,.31-da,f)*smoothstep(.66,.66-aa,e); gl_FragColor=vec4(mix(vec3(.012,.018,.05),vec3(1.),dash),smoothstep(1.,1.-aa,e)); ${OUTPUT_GLSL} }`,
} as const;

export interface Ribbons {
  readonly group: THREE.Group;
  setWiden(w: number): void;
  setRoute(mine: readonly RouteLeg[] | null, best: readonly RouteLeg[] | null): void;
  tick(dt: number): void;
}

export function createRibbons(lines: readonly Line[], network: Network, atmos: Atmos): Ribbons {
  const group = new THREE.Group(), widen = { value: 1 }, dim = { value: 0 }, colors = new Map(lines.map((l) => [l.id, l.color])), byId = new Map(lines.map((l) => [l.id, l]));
  const make = (kind: keyof typeof FRAGMENTS, half: number, alpha: number, depthTest: boolean, additive = false): THREE.ShaderMaterial => new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uWiden: widen, uDim: kind === 'rute' ? { value: 0 } : dim, uHalf: { value: half }, uAlpha: { value: alpha } },
    vertexShader: VERTEX, fragmentShader: HEAD + FRAGMENTS[kind], transparent: true, depthWrite: false, depthTest, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
  });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number): THREE.Mesh => { const mesh = new THREE.Mesh(g, m); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh); return mesh; };
  const base = stripGeometry([...network.lines].map(([id, segs]) => ({ color: colors.get(id) ?? '#ffffff', points: segs.flatMap((s, i) => (i ? s.slice(1) : s)) })));
  add(base, make('pendar', 0.75, 0.2, true, true), 1);
  add(base, make('jalur', 0.13, 0.36, false), 2); // samar menembus gedung
  add(base, make('jalur', 0.13, 1, true), 3);
  const routeGlow = add(new THREE.BufferGeometry(), make('pendar', 1.1, 0.42, false, true), 4), routeBody = add(new THREE.BufferGeometry(), make('rute', ROUTE_HALF, 1, false), 5);
  const bestBody = add(new THREE.BufferGeometry(), make('cepat', BEST_HALF, 1, false), 6);
  routeGlow.visible = routeBody.visible = bestBody.visible = false;
  let dimGoal = 0;
  const legsOf = (legs: readonly RouteLeg[] | null) => (legs ?? []).map(({ lineId, stops }) => ({ lineId, stops: eachStation(byId.get(lineId), stops) }));
  /** hop: titik jalur ruas ke-i, searah perjalanan. */
  const stripsOf = (legs: readonly RouteLeg[] | null, hop: (lineId: string, stops: readonly string[], i: number) => readonly PathPoint[]): readonly Strip[] => legsOf(legs).flatMap(({ lineId, stops }) => {
    const points = stops.slice(1).flatMap((_, i) => hop(lineId, stops, i).slice(i ? 1 : 0));
    return points.length > 1 ? [{ color: colors.get(lineId) ?? '#ffffff', points }] : [];
  });
  const along = (lineId: string, from: string, to: string) => network.between(lineId, from, to)?.points ?? [];
  const put = (mesh: THREE.Mesh, strips: readonly Strip[]) => { mesh.geometry.dispose(); mesh.geometry = stripGeometry(strips); mesh.visible = strips.length > 0; };
  return {
    group,
    setWiden(w) { widen.value = w; },
    tick(dt) { dim.value += (dimGoal - dim.value) * (1 - Math.exp(-dt * 5)); atmos.uniforms.uQuiet.value = dim.value; },
    setRoute(mine, best) {
      const taken = new Map(legsOf(mine).flatMap(({ lineId, stops }) => stops.slice(1).flatMap((to, i) => [[`${stops[i]!}|${to}`, lineId], [`${to}|${stops[i]!}`, lineId]] as const)));
      put(routeBody, stripsOf(mine, (lineId, stops, i) => along(lineId, stops[i]!, stops[i + 1]!)));
      routeGlow.geometry = routeBody.geometry; routeGlow.visible = routeBody.visible;
      put(bestBody, stripsOf(best, (lineId, stops, i) => {
        // Ruas bersama menempel di lajur pemain walau jalurnya lain. Ruas sendiri di tengah stasiunnya, dan pindahnya landai.
        const shared = (k: number) => taken.get(`${stops[k]}|${stops[k + 1]}`), owner = shared(i), points = along(owner ?? lineId, stops[i]!, stops[i + 1]!), end = points.length - 1;
        const near = (k: number, steps: number) => (shared(k) ? Math.max(0, 1 - steps / SLIDE) : 0);
        return beside(points, (n) => BESIDE * (owner ? 1 : Math.max(near(i - 1, n), near(i + 1, end - n))));
      }));
      dimGoal = routeBody.visible || bestBody.visible ? 1 : 0;
    },
  };
}
