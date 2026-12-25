import * as THREE from 'three';

export interface Sign { readonly sprite: THREE.Sprite; draw(text: string, accent: string): void }

/** Papan bertulisan yang selalu menghadap kamera. Lebar dalam meter. */
export function makeSign(width: number): Sign {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(width, width / 4, 1);
  sprite.renderOrder = 10;
  return {
    sprite,
    draw(text, accent) {
      ctx.fillStyle = '#f7f5ee'; ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = accent; ctx.fillRect(0, 108, 512, 20);
      ctx.fillStyle = '#131a30'; ctx.font = '700 68px "Segoe UI", "Noto Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 56, 490);
      texture.needsUpdate = true;
    },
  };
}
