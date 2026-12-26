import * as THREE from 'three';
import { COMMON_GLSL, type Atmos } from './atmos.ts';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
interface Patch { readonly key: string; readonly uniforms?: Record<string, THREE.IUniform>; readonly vertexHead: string; readonly vertexBody: string; readonly head: string; readonly color: string; readonly emissive: string }

/** Lambert + kabut sendiri + pendar lampu. Kabut bawaan three dimatikan supaya tidak dobel. */
function patched(material: THREE.MeshLambertMaterial, atmos: Atmos, p: Patch): THREE.MeshLambertMaterial {
  material.fog = false;
  material.customProgramCacheKey = () => p.key;
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, atmos.uniforms, p.uniforms ?? {});
    shader.vertexShader = `varying vec3 vEye;\n${p.vertexHead}\n` + shader.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>\nvEye=mvPosition.xyz;\n${p.vertexBody}`);
    shader.fragmentShader = `varying vec3 vEye;\n${COMMON_GLSL}\n${p.head}\n` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${p.color}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.emissive}`)
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight*(1.-uQuiet*mix(.72,.3,uDay)),uHorizon,hazeOf(length(vEye)));\n#include <opaque_fragment>');
  };
  return material;
}

/** Untuk semua hasil Kit. aGlow: kekuatan menyala saat malam. street: pantulan lampu jalan (tinggi tanah, jangkauan, kuat). */
export function createKitMaterial(atmos: Atmos, street: { ground: number; reach: number; power: number }): THREE.MeshLambertMaterial {
  return patched(new THREE.MeshLambertMaterial({ vertexColors: true }), atmos, {
    key: 'kota-kit', uniforms: { uStreet: { value: new THREE.Vector3(street.ground, street.reach, street.power) } },
    vertexHead: 'attribute float aGlow; varying float vGlow; varying vec2 vLow; uniform vec3 uStreet;',
    vertexBody: /* glsl */`vGlow=aGlow; vec4 at=vec4(transformed,1.); vec4 face=vec4(objectNormal,0.);
      #ifdef USE_INSTANCING
      at=instanceMatrix*at; face=instanceMatrix*face;
      #endif
      vLow=vec2((modelMatrix*at).y-modelMatrix[3].y,.72+.34*dot(normalize((modelMatrix*face).xyz),vec3(.55,.62,.56)));`,
    head: 'varying float vGlow; varying vec2 vLow; uniform vec3 uStreet;', color: '',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(vGlow*(.12+.88*uLamp)+vec3(1.,.68,.44)*uLamp*uStreet.z*exp(-max(0.,vLow.x-uStreet.x)/uStreet.y)*vLow.y+.13*uDay*vLow.y);',
  });
}

const FACADE = /* glsl */`
uniform vec2 uCell; uniform float uGround, uFirst, uLit, uPower;
varying vec3 vFace; flat varying vec3 vSize;
vec3 lampColor(float r){ return r<.52?vec3(1.,.74,.42):r<.78?vec3(1.,.9,.72):r<.95?vec3(.72,.87,1.):vec3(1.,.5,.62); }
vec3 facade(vec3 base, out vec3 em){
  em = vec3(0.);
  float seed=vSize.z, W=vSize.x, H=vSize.y;
  if(vFace.z<0.){ em=base*(vec3(.05,.045,.09)*uLamp+.1*uDay); return mix(base,vec3(dot(base,vec3(.33))),.35)*.86; }
  float st=fract(seed*7.13);
  vec2 cell=uCell*vec2(.8+fract(seed*3.71)*.9,.92+fract(seed*5.3)*.2);
  float tall=max(H-uFirst,cell.y);
  cell=vec2(W/max(1.,floor(W/cell.x+.5)), tall/max(1.,floor(tall/cell.y+.5)));
  vec2 p=vec2(vFace.x+W*.5, vFace.y-uFirst)/cell, f=fract(p);
  vec2 aa=max(fwidth(vFace.xy)/cell,vec2(1e-4));
  float lod=max(aa.x,aa.y), near=1.-smoothstep(.12,.35,lod);
  vec4 b = st<.28?vec4(.02,.28,.98,.8):st<.6?vec4(.2,.24,.8,.8):st<.78?vec4(.05,.07,.95,.93):vec4(.1,.1,.9,.78);
  vec2 m=smoothstep(b.xy-aa,b.xy+aa,f)*(1.-smoothstep(b.zw-aa,b.zw+aa,f));
  float win=mix(m.x*m.y,(b.z-b.x)*(b.w-b.y),smoothstep(.35,.9,lod))*step(0.,p.y);
  float s=exp2(max(0.,ceil(log2(lod*1.5)))); vec2 id=floor(p/s);
  float r=hash12(id+seed*917.), q=hash12(id.yx+seed*311.+7.);
  float office=st<.28?step(.45,hash12(vec2(id.y,seed*77.))):1.;
  float ratio=uLit*(.55+.9*fract(seed*11.9))*(st<.28?1.5*office+.15:1.);
  float on=mix(step(1.-ratio*uLamp,r),ratio*uLamp,smoothstep(1.,5.,lod)*.75);
  float bright=(.4+.75*q)*mix(1.,.8+.35*f.y,near);
  bright*=mix(1.,.55+.45*smoothstep(.02,.05,abs(f.x-.5)),near);
  em=lampColor(q)*on*win*bright*uPower;
  if(st>=.78){ float rail=1.-smoothstep(.3-aa.y,.3+aa.y,f.y); base*=1.+.16*rail*near*step(0.,p.y); win*=1.-.85*rail*near; em*=1.-.8*rail*near; }
  base*=1.-.13*near*(1.-smoothstep(.0,.05+aa.y,f.y));
  if(p.y<0.&&uFirst>0.){ // lantai dasar: pintu gulung dan jendela
    float n=max(1.,floor(W/3.2)), g=(vFace.x+W*.5)/W*n, gx=fract(g), kind=hash12(vec2(floor(g),seed*53.));
    float r1=smoothstep(.1,.12,gx)*(1.-smoothstep(.88,.9,gx)), top=1.-smoothstep(3.,3.05,vFace.y);
    if(kind<.45){ base*=mix(1.,.62+.14*step(.5,fract(vFace.y*5.))*near,r1*top); }
    else if(kind<.8){ float w1=r1*top*smoothstep(1.,1.05,vFace.y); win=w1; em=lampColor(q)*w1*step(.45,fract(kind*31.))*uLamp*.8; }
    base*=1.-.25*step(3.55,vFace.y)*step(vFace.y,3.8);
  }
  float low=exp(-vFace.y/uGround);
  base*=1.-.38*low;
  em+=base*(vec3(1.,.66,.4)*low*uLamp*.55+vec3(.035,.03,.07)*uLamp+vec3(.2,.185,.165)*uDay)*(1.-win*.8);
  vec3 glass=mix(vec3(.05,.075,.11),mix(uTop,uHorizon,.3+.5*fract(q*9.))*.6,(.25+.45*vFace.y/H)*(.3+.7*uDay));
  return mix(base,glass,win*(st<.6?.86:.93));
}`;

export interface FacadeScale { readonly cell: readonly [number, number]; readonly ground: number; readonly first: number; readonly lit: number; readonly power: number }

/** Gedung instanced dari kotak satuan; jendela dihitung di shader memakai ukuran asli tiap instance. */
export function createFacadeMaterial(atmos: Atmos, o: FacadeScale): THREE.MeshLambertMaterial {
  return patched(new THREE.MeshLambertMaterial(), atmos, {
    key: 'kota-fasad',
    uniforms: { uCell: { value: new THREE.Vector2(...o.cell) }, uGround: { value: o.ground }, uFirst: { value: o.first }, uLit: { value: o.lit }, uPower: { value: o.power } },
    vertexHead: 'attribute float aSeed; varying vec3 vFace; flat varying vec3 vSize;',
    vertexBody: /* glsl */`
      vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      bool sideX=abs(normal.x)>.5;
      vFace=vec3(sideX?position.z*sz.z:position.x*sz.x, position.y*sz.y, abs(normal.y)>.5?-1.:1.);
      vSize=vec3(sideX?sz.z:sz.x, sz.y, aSeed);`,
    head: FACADE, color: 'vec3 kotaEm; diffuseColor.rgb=facade(diffuseColor.rgb,kotaEm);', emissive: 'totalEmissiveRadiance+=kotaEm;',
  });
}

export interface Block { readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly h: number; readonly d: number; readonly ry: number; readonly color: number; readonly seed: number }

/** Kotak satuan tanpa alas, dasar di y 0. */
function unitBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), index = Array.from(g.getIndex()!.array);
  g.setIndex([...index.slice(0, 18), ...index.slice(24)]);
  g.deleteAttribute('uv');
  return g;
}

export function createBlocks(blocks: readonly Block[], material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(unitBox(), material, blocks.length), m = mesh.instanceMatrix.array;
  const colors = new Float32Array(blocks.length * 3), seeds = new Float32Array(blocks.length), cache = new Map<number, THREE.Color>();
  blocks.forEach((b, i) => {
    const c = Math.cos(b.ry), s = Math.sin(b.ry), o = i * 16;
    m[o] = c * b.w; m[o + 2] = -s * b.w; m[o + 5] = b.h; m[o + 8] = s * b.d; m[o + 10] = c * b.d;
    m[o + 12] = b.x; m[o + 13] = b.y; m[o + 14] = b.z; m[o + 15] = 1;
    const color = cache.get(b.color) ?? new THREE.Color(b.color), tone = 0.88 + ((b.seed * 57) % 1) * 0.22;
    cache.set(b.color, color);
    colors[i * 3] = color.r * tone; colors[i * 3 + 1] = color.g * tone; colors[i * 3 + 2] = color.b * tone;
    seeds[i] = b.seed;
  });
  mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false;
  return mesh;
}
