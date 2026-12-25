import * as THREE from 'three';
import { skyAt } from '../sky.ts';

/** Uniform bersama satu pemandangan: langit, lampu, kabut. Semua material membaca objek yang sama. */
export interface Atmos {
  readonly uniforms: {
    readonly uTime: THREE.IUniform<number>; readonly uDay: THREE.IUniform<number>; readonly uLamp: THREE.IUniform<number>;
    readonly uTop: THREE.IUniform<THREE.Color>; readonly uHorizon: THREE.IUniform<THREE.Color>; readonly uSun: THREE.IUniform<THREE.Color>;
    readonly uSunDir: THREE.IUniform<THREE.Vector3>; readonly uHazeK: THREE.IUniform<number>;
    /** 0 biasa .. 1 kota diredupkan supaya rute menonjol. */
    readonly uQuiet: THREE.IUniform<number>;
  };
  set(time: number, dt: number): void;
}

export function createAtmos(hazeK: number): Atmos {
  const uniforms = {
    uTime: { value: 0 }, uDay: { value: 1 }, uLamp: { value: 0 }, uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.6).normalize() }, uHazeK: { value: hazeK }, uQuiet: { value: 0 },
  };
  return {
    uniforms,
    set(time, dt) {
      const sky = skyAt(time);
      uniforms.uTime.value += dt;
      uniforms.uDay.value = sky.day; uniforms.uLamp.value = sky.lamps;
      uniforms.uTop.value.copy(sky.top); uniforms.uHorizon.value.copy(sky.horizon); uniforms.uSun.value.copy(sky.sun);
    },
  };
}

export const COMMON_GLSL = /* glsl */`
uniform float uTime, uDay, uLamp, uHazeK, uQuiet;
uniform vec3 uTop, uHorizon, uSun, uSunDir;
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float hazeOf(float d){ float k=d*uHazeK; return 1.-exp(-k*k); }
`;
export const OUTPUT_GLSL = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

const SKY_FRAGMENT = /* glsl */`
varying vec3 vDir;
const float FUJI = -1.94;
float ridge(float a){
  float d = abs(mod(a-FUJI+PI, 2.*PI)-PI);
  float fuji = .078*exp(-pow(d/.085,1.15)) - .0035*step(d,.012);
  float west = smoothstep(1.5,.2,d);
  return max(fuji, west*(.012+.02*noise2(vec2(a*14.,3.))+.006*noise2(vec2(a*60.,7.))));
}
void main(){
  vec3 d = normalize(vDir);
  float up = max(d.y,0.), a = atan(d.x,d.z);
  vec3 col = mix(uHorizon, uTop, pow(smoothstep(0.,.75,up),.62));
  float dusk = 4.*uDay*(1.-uDay);
  float s = max(dot(d,uSunDir),0.);
  col += uSun*(uDay*(pow(s,420.)*2.+pow(s,9.)*.16) + dusk*pow(s,3.)*.25);
  vec3 moon = normalize(vec3(-.55,.42,-.7));
  float m = dot(d,moon);
  col += uLamp*(smoothstep(.99955,.9997,m)*vec3(.95,.93,.82) + pow(max(m,0.),260.)*.18*vec3(.6,.7,1.));
  vec2 sp = d.xz/(d.y+.35)*95.;
  float star = hash12(floor(sp)); vec2 sf = fract(sp)-.5;
  col += uLamp*smoothstep(.02,.4,up)*step(.985,star)*smoothstep(.16,.0,length(sf))*(.22+.25*sin(uTime*1.5+star*900.));
  vec2 cp = d.xz/(up+.16)*1.7+uTime*.004;
  float cl = noise2(cp)*.55+noise2(cp*2.3)*.28+noise2(cp*5.1)*.17;
  cl = smoothstep(.5,.82,cl)*smoothstep(.02,.2,up)*(1.-smoothstep(.6,1.,up)*.5);
  vec3 cloud = mix(mix(uTop,uHorizon,.55)*1.25+vec3(.03,.015,.03), vec3(1.), uDay);
  cloud = mix(cloud, uSun, dusk*.5);
  col = mix(col, cloud, cl*mix(.42,.7,uDay));
  col += uLamp*exp(-up*9.)*vec3(.16,.075,.06);
  float r = ridge(a), hill = smoothstep(.0012,-.0012,d.y-r);
  float snow = smoothstep(.043,.052,d.y+.012*noise2(vec2(a*90.,1.)))*step(abs(mod(a-FUJI+PI,2.*PI)-PI),.2);
  vec3 rock = mix(uHorizon*.62+uTop*.1, mix(uHorizon,vec3(.33,.46,.66),.55), uDay);
  col = mix(col, mix(rock, mix(uHorizon*1.25,vec3(.96,.98,1.),uDay), snow), hill);
  if(d.y<0.) col = mix(uHorizon, col, smoothstep(-.02,0.,d.y));
  gl_FragColor = vec4(col,1.);
  ${OUTPUT_GLSL}
}`;

/** Kubah langit: selalu di bidang terjauh, tidak peduli camera.far. */
export function createSkyDome(atmos: Atmos): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    uniforms: atmos.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }`,
    fragmentShader: '#include <common>\n' + COMMON_GLSL + SKY_FRAGMENT,
  });
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.SphereGeometry(10, 32, 20), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}
