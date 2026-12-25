import * as THREE from 'three';
import type { Line, Station } from '../../types.ts';
import { COMMON_GLSL, OUTPUT_GLSL, type Atmos } from './atmos.ts';
import { LINE_Y, pointAt, type Network } from './paths.ts';

export interface TrainSpot { readonly lineId: string; readonly from: string; readonly to: string; readonly t: number }
export interface Dots { readonly mesh: THREE.Mesh; setRoute(ids: ReadonlySet<string> | null): void }

function quadInstances(count: number, attributes: Record<string, [Float32Array, number]>): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, [array, size]] of Object.entries(attributes)) g.setAttribute(name, new THREE.InstancedBufferAttribute(array, size));
  g.instanceCount = count;
  return g;
}

/** Titik stasiun: cakram menghadap kamera, besar menurut keramaian, redup bila di luar rute. */
export function createStationDots(stations: readonly Station[], network: Network, atmos: Atmos, widen: THREE.IUniform<number>): Dots {
  const at = new Float32Array(stations.length * 4), on = new Float32Array(stations.length).fill(1);
  stations.forEach((s, i) => { const p = network.spots.get(s.id)!; at.set([p.x, LINE_Y + 0.02, p.z, 0.12 + s.crowd * 0.17], i * 4); });
  const geometry = quadInstances(stations.length, { aAt: [at, 4], aOn: [on, 1] });
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uWiden: widen }, transparent: true, depthWrite: false, depthTest: false, fog: false,
    vertexShader: COMMON_GLSL + /* glsl */`attribute vec4 aAt; attribute float aOn; uniform float uWiden; varying vec2 vP; varying vec2 vO;
      void main(){ vP=position.xy; vec4 mv=modelViewMatrix*vec4(aAt.xyz,1.); float on=min(aOn,1.); vO=vec2(on,hazeOf(length(mv.xyz)));
        mv.xy+=position.xy*aAt.w*uWiden*mix(.55,1.+.35*step(1.5,aOn),on); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: COMMON_GLSL + /* glsl */`varying vec2 vP; varying vec2 vO; void main(){ float r=length(vP), aa=fwidth(r)*1.3; if(r>1.) discard;
      vec3 col=mix(vec3(.06,.08,.16),vec3(1.,.985,.95),smoothstep(.72,.72-aa,r)); col=mix(col,uHorizon,vO.y*.6);
      gl_FragColor=vec4(col,smoothstep(1.,1.-aa,r)*mix(.3,1.,vO.x)); ${OUTPUT_GLSL} }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.renderOrder = 7;
  return {
    mesh,
    setRoute(ids) {
      stations.forEach((s, i) => { on[i] = !ids ? 1 : ids.has(s.id) ? 2 : 0; });
      geometry.getAttribute('aOn').needsUpdate = true;
    },
  };
}

const MAX_TRAINS = 4000;
export interface Trains { readonly mesh: THREE.Mesh; update(trains: readonly TrainSpot[], widen: number): void }

/** Kereta: garis cahaya dengan kepala terang; ekor memudar ke belakang. */
export function createTrains(lines: readonly Line[], network: Network, atmos: Atmos, widen: THREE.IUniform<number>): Trains {
  const at = new Float32Array(MAX_TRAINS * 4), col = new Float32Array(MAX_TRAINS * 3), colors = new Map(lines.map((l) => [l.id, new THREE.Color(l.color)]));
  const geometry = quadInstances(0, { aAt: [at, 4], aColor: [col, 3] });
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uWiden: widen }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: COMMON_GLSL + /* glsl */`attribute vec4 aAt; attribute vec3 aColor; uniform float uWiden; varying vec2 vP; varying vec3 vC; varying float vH;
      void main(){ vP=position.xy; vC=aColor; float s=sin(aAt.w), c=cos(aAt.w); vec2 q=vec2(position.x*.25,position.y*.62-.36)*uWiden;
        vec3 p=aAt.xyz+vec3(q.x*c+q.y*s,0.,-q.x*s+q.y*c); vec4 mv=modelViewMatrix*vec4(p,1.); vH=hazeOf(length(mv.xyz)); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: COMMON_GLSL + /* glsl */`varying vec2 vP; varying vec3 vC; varying float vH; void main(){
      float body=smoothstep(.42,.3,abs(vP.x))*smoothstep(-.35,-.2,vP.y)*smoothstep(.9,.8,vP.y);
      float win=step(.35,fract(vP.y*7.))*smoothstep(.2,.14,abs(vP.x));
      float head=exp(-dot((vP-vec2(0.,.72))*vec2(1.5,3.),(vP-vec2(0.,.72))*vec2(1.5,3.))*3.5);
      float tail=pow(max(0.,1.-abs(vP.x)),2.)*smoothstep(-1.,.7,vP.y)*smoothstep(1.,.75,vP.y);
      vec3 shell=mix(vec3(1.),vec3(1.,.9,.62),win*uLamp); vec3 c=mix(vC*1.3+.3,shell,body)+head*vec3(1.,.95,.8)*(.3+uLamp);
      float a=max(body,max(tail*.7*uLamp,head*(.35+.65*uLamp))); gl_FragColor=vec4(mix(c,uHorizon,vH*.6),a*(1.-.55*uQuiet)); ${OUTPUT_GLSL} }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  return {
    mesh,
    update(trains, w) {
      let n = 0;
      for (const train of trains) {
        const path = n < MAX_TRAINS ? network.between(train.lineId, train.from, train.to) : null;
        if (!path) continue;
        const p = pointAt(path, train.t, w), c = colors.get(train.lineId)!;
        at[n * 4] = p.x; at[n * 4 + 1] = LINE_Y + 0.09; at[n * 4 + 2] = p.z; at[n * 4 + 3] = p.angle;
        col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b;
        n++;
      }
      geometry.instanceCount = n;
      geometry.getAttribute('aAt').needsUpdate = geometry.getAttribute('aColor').needsUpdate = true;
    },
  };
}
