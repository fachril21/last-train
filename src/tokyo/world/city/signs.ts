import * as THREE from 'three';
import { COMMON_GLSL, OUTPUT_GLSL, type Atmos } from './atmos.ts';
import { ATLAS_H, ATLAS_W, signAtlas, signTile, type SignKind } from './signArt.ts';

/** Letak papan: y = alas, ry 0 menghadap +z. */
export interface Sign { readonly kind: SignKind; readonly art: number; readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly h: number; readonly d: number; readonly ry: number }

export function createSigns(signs: readonly Sign[], atmos: Atmos): { mesh: THREE.InstancedMesh; texture: THREE.Texture } {
  const texture = new THREE.CanvasTexture(signAtlas());
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const uv = new Float32Array(signs.length * 4), geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uArt: { value: texture } }, fog: false,
    vertexShader: COMMON_GLSL + /* glsl */`attribute vec4 aUv; varying vec2 vUv; varying float vFar, vLit;
      void main(){ vec2 q=abs(normal.z)>.5?uv:vec2(.03,uv.y); q=mix(vec2(.012),vec2(.988),q); vUv=vec2(aUv.x+q.x*aUv.z,aUv.y+q.y*aUv.w);
        vec3 n=normalize(mat3(instanceMatrix)*normal); vLit=.62+.3*max(0.,dot(n,uSunDir))+.12*n.y;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.); vFar=length(mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: COMMON_GLSL + /* glsl */`uniform sampler2D uArt; varying vec2 vUv; varying float vFar, vLit;
      void main(){ vec3 c=texture2D(uArt,vUv).rgb; c=c*mix(1.12,vLit*1.05,uDay)+c*c*uLamp*.35; gl_FragColor=vec4(mix(c,uHorizon,hazeOf(vFar)),1.); ${OUTPUT_GLSL} }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, signs.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  signs.forEach((sign, i) => {
    mesh.setMatrixAt(i, m.compose(p.set(sign.x, sign.y, sign.z), q.setFromAxisAngle(up, sign.ry), s.set(sign.w, sign.h, sign.d)));
    const [x, y, w, h] = signTile(sign.kind, sign.art);
    uv.set([x / ATLAS_W, 1 - (y + h) / ATLAS_H, w / ATLAS_W, h / ATLAS_H], i * 4);
  });
  geometry.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4));
  mesh.frustumCulled = false;
  return { mesh, texture };
}
