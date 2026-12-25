import * as THREE from 'three';

/** Lambert + warna jalur + bagian interior yang tidak kena matahari. Satu material per kereta, satu program bersama. */
export function paintMaterial(color: string): THREE.MeshLambertMaterial {
  const line = { value: new THREE.Color(color) };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLine = line;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aMix; varying vec2 vMix;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLine; varying vec2 vMix;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), uLine, vMix.x);')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, vMix.y);\n#include <opaque_fragment>');
  };
  return material;
}

let glass: THREE.MeshBasicMaterial | null = null;
export function glassMaterial(): THREE.MeshBasicMaterial {
  if (glass) return glass;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = context(canvas);
  ctx.fillStyle = 'rgba(120,165,190,.16)'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(235,248,255,.13)';
  for (const [x, w] of [[20, 26], [54, 8]] as const) {
    ctx.beginPath(); ctx.moveTo(x + 40, 0); ctx.lineTo(x + 40 + w, 0); ctx.lineTo(x + w, 128); ctx.lineTo(x, 128); ctx.fill();
  }
  glass = new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  return glass;
}

/** Lampu ujung: halo aditif. Ujung z besar putih bila arah 1, merah bila -1. */
export function lampMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uDir: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, clipping: true,
    vertexShader: `#include <clipping_planes_pars_vertex>
      attribute vec2 aMix; attribute vec3 color; uniform float uDir; varying vec2 vUv; varying vec3 vTint;
      void main() {
        vUv = uv * 2.0 - 1.0; bool front = (aMix.x > 0.5) == (uDir > 0.0);
        vTint = front ? vec3(1.0, 0.93, 0.78) * color.r : vec3(1.0, 0.05, 0.03) * color.r * (aMix.y > 0.5 ? 0.0 : 0.6);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      varying vec2 vUv; varying vec3 vTint;
      void main() {
        #include <clipping_planes_fragment>
        float d = length(vUv), halo = pow(max(0.0, 1.0 - d), 2.6);
        gl_FragColor = vec4(vTint * halo + vec3(0.8) * vTint * smoothstep(0.24, 0.1, d), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  return ctx;
}
export function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
