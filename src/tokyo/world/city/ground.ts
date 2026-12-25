import * as THREE from 'three';
import { COMMON_GLSL, OUTPUT_GLSL, type Atmos } from './atmos.ts';
import { MASK_EXTENT, type CityMask } from './mask.ts';

const FRAGMENT = /* glsl */`
uniform sampler2D uMask; varying vec3 vW;
float streets(vec2 p, float s){ vec2 q=p/s, w=max(fwidth(q),vec2(.001)); vec2 g=abs(fract(q-.5)-.5); vec2 l=1.-smoothstep(vec2(.045),vec2(.045)+w*1.3,g); return max(l.x,l.y)*(1.-smoothstep(.25,.7,max(w.x,w.y))); }
void main(){
  vec2 uv=vec2(vW.x,vW.z)/${MASK_EXTENT.toFixed(1)}+.5; uv.y=1.-uv.y;
  vec3 mk=texture2D(uMask,clamp(uv,.002,.998)).rgb;
  float edge=smoothstep(.5,.44,max(abs(uv.x-.5),abs(uv.y-.5)));
  float water=smoothstep(.35,.65,mk.r), park=smoothstep(.25,.6,mk.g), urban=mix(.12,mk.b,edge);
  vec3 toCam=cameraPosition-vW; float dist=length(toCam); vec3 v=toCam/dist;
  float block=hash12(floor(vW.xz/1.1));
  vec2 rp=mat2(.94,.34,-.34,.94)*vW.xz;
  float st=max(streets(rp,1.15),streets(vW.xz+vec2(noise2(vW.xz*.15)*2.),2.9));
  vec3 land=mix(vec3(.50,.52,.48),vec3(.62,.60,.56),urban)*(.9+.14*block);
  land=mix(land,vec3(.72,.71,.68),st*.55);
  vec3 green=mix(vec3(.16,.34,.15),vec3(.28,.46,.2),noise2(vW.xz*3.));
  land=mix(land,green,park);
  vec3 nightLand=mix(vec3(.012,.014,.032),vec3(.05,.04,.055),urban); nightLand=mix(nightLand,vec3(.008,.024,.022),park);
  float tw=hash12(floor(rp/.36)); 
  vec3 street=mix(vec3(1.,.44,.14),vec3(1.,.7,.42),block*block)*(st*(.03+urban*urban*1.1)*(.35+.9*noise2(rp*2.1))+step(.95-.1*urban,tw)*(.25+urban*.9))*(1.-park*.92);
  vec3 col=mix(nightLand+street*.62,land,uDay);
  if(water>.003){
    vec2 wp=vW.xz*2.4; float t=uTime*.5;
    float n=noise2(wp+t)+noise2(wp*2.3-t*1.3)*.6-.8;
    vec3 nrm=normalize(vec3(n*.12,1.,(noise2(wp*1.7+9.-t)-.5)*.16));
    float fr=pow(1.-max(dot(v,nrm),0.),3.5);
    vec3 deep=mix(vec3(.007,.014,.045),vec3(.075,.27,.40),uDay);
    vec3 refl=mix(uTop,uHorizon,.55);
    vec3 w=mix(deep,refl,.12+.72*fr);
    vec2 dir=-normalize(v.xz)/${MASK_EXTENT.toFixed(1)}; dir.y=-dir.y; float city=0.;
    for(int i=1;i<7;i++){ vec3 m=texture2D(uMask,uv+dir*float(i)*(1.3+n*.5)+vec2(n*.0012,0.)).rgb; city+=m.b*(1.-m.r)*(1.15-float(i)*.16); }
    float ray=atan(v.x,v.z); float streak=pow(noise2(vec2(ray*70.,dist*.05))*.65+noise2(vec2(ray*230.,dist*.35))*.35,2.2)*2.2;
    w+=uLamp*city*streak*mix(vec3(1.,.56,.28),vec3(.5,.7,1.),noise2(vW.xz*.4))*.24*(.7+n*.6)*smoothstep(.85,.3,v.y);
    w+=uSun*pow(max(dot(reflect(-v,nrm),uSunDir),0.),90.)*(uDay*1.1+.05);
    w+=mix(vec3(.05,.045,.05)*uLamp,vec3(.25,.3,.3)*uDay,.5)*smoothstep(.95,.5,mk.r);
    col=mix(col,w,water);
  }
  col*=1.-uQuiet*mix(.72,.22,uDay);
  col=mix(col,uHorizon,hazeOf(dist));
  gl_FragColor=vec4(col,1.);
  ${OUTPUT_GLSL}
}`;

export function createGround(mask: CityMask, atmos: Atmos): { mesh: THREE.Mesh; texture: THREE.Texture } {
  const texture = new THREE.CanvasTexture(mask.canvas);
  texture.anisotropy = 4;
  const material = new THREE.ShaderMaterial({
    uniforms: { ...atmos.uniforms, uMask: { value: texture } }, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: COMMON_GLSL + FRAGMENT,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = -10;
  return { mesh, texture };
}
