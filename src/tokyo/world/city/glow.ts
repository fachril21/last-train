import * as THREE from 'three';
import { COMMON_GLSL, OUTPUT_GLSL, type Atmos } from './atmos.ts';

/** blink > 0: berkedip pelan (lampu merah puncak gedung). */
export interface GlowPoint { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly color: number; readonly blink?: number }

function attributes(list: readonly GlowPoint[]): { pos: Float32Array; col: Float32Array; size: Float32Array } {
  const pos = new Float32Array(list.length * 3), col = new Float32Array(list.length * 3), size = new Float32Array(list.length * 2), c = new THREE.Color();
  list.forEach((p, i) => {
    pos.set([p.x, p.y, p.z], i * 3);
    col.set(c.set(p.color).toArray(), i * 3);
    size.set([p.size, p.blink ?? 0], i * 2);
  });
  return { pos, col, size };
}

/** Titik cahaya aditif, semua lampu dalam satu draw call. size dalam satuan dunia. */
export function createGlowPoints(list: readonly GlowPoint[], atmos: Atmos, height: { value: number }): THREE.Points {
  const g = new THREE.BufferGeometry(), { pos, col, size } = attributes(list);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uHeight: height }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: COMMON_GLSL + /* glsl */`attribute vec3 aColor; attribute vec2 aSize; uniform float uHeight; varying vec3 vC;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        float px=aSize.x*uHeight*projectionMatrix[1][1]*.5/max(.1,-mv.z); gl_PointSize=clamp(px,2.,160.);
        float bl=aSize.y>0.?smoothstep(-.2,.7,sin(uTime*aSize.y+position.x*3.)):1.;
        vC=aColor*uLamp*bl*min(1.,px*.5)*(1.-hazeOf(-mv.z)); }`,
    fragmentShader: /* glsl */`varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;
      float a=pow(1.-r,2.6)*.55+smoothstep(.24,.08,r)*.9; gl_FragColor=vec4(vC*a,1.); ${OUTPUT_GLSL} }`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return points;
}

/** Genangan cahaya di jalan (lingkaran rata, aditif). size = radius. */
export function createGlowPools(list: readonly GlowPoint[], atmos: Atmos): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry(), { pos, col, size } = attributes(list);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
  g.instanceCount = list.length;
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: COMMON_GLSL + /* glsl */`attribute vec3 aAt,aColor; attribute vec2 aSize; varying vec2 vP; varying vec3 vC;
      void main(){ vP=position.xz; vec4 mv=modelViewMatrix*vec4(position*aSize.x+aAt,1.); vC=aColor*uLamp*(1.-hazeOf(length(mv.xyz))); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec2 vP; varying vec3 vC; void main(){ float r=length(vP); if(r>1.) discard; float a=pow(1.-r,1.7);
      gl_FragColor=vec4(vC*a*.5,1.); ${OUTPUT_GLSL} }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}
