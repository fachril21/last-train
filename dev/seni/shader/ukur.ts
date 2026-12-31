import * as THREE from 'three';

/**
 * Kedipan saat kamera menoleh sangat pelan (seperempat piksel per bingkai). Tepi yang bergerak mulus hanya naik atau
 * turun, jadi yang dihitung adalah piksel yang berbalik arah antara dua bingkai berturut-turut. Hasil per sejuta piksel.
 */
export function kedip(renderer: THREE.WebGLRenderer, scene: THREE.Scene, kamera: THREE.PerspectiveCamera, bingkai: number): { halus: number; jelas: number } {
  const gl = renderer.getContext() as WebGL2RenderingContext, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, langkah = (THREE.MathUtils.degToRad(kamera.fov) / h) * 0.25;
  const foto = [0, 1, 2].map(() => new Uint8Array(w * h * 4)); let halus = 0, jelas = 0;
  for (let n = 0; n < bingkai; n++) {
    kamera.rotateY(langkah); renderer.render(scene, kamera);
    const c = foto[n % 3]!, b = foto[(n + 2) % 3]!, a = foto[(n + 1) % 3]!;
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, c);
    if (n < 2) continue;
    for (let i = 1; i < c.length; i += 4) {
      const maju = c[i]! - b[i]!, lalu = b[i]! - a[i]!;
      if (maju * lalu >= 0) continue;
      const kecil = Math.min(Math.abs(maju), Math.abs(lalu)); if (kecil > 8) halus++; if (kecil > 32) jelas++;
    }
  }
  const total = w * h * (bingkai - 2); return { halus: (halus / total) * 1e6, jelas: (jelas / total) * 1e6 };
}

/** Milidetik GPU per bingkai: tengah dari 40 sampel. NaN bila pewaktu GPU tidak tersedia. */
export async function biaya(renderer: THREE.WebGLRenderer, scene: THREE.Scene, kamera: THREE.Camera): Promise<number> {
  const gl = renderer.getContext() as WebGL2RenderingContext, x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), hasil: number[] = [];
  if (!x) return NaN;
  for (let i = 0; i < 40; i++) {
    const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); for (let k = 0; k < 4; k++) renderer.render(scene, kamera); gl.endQuery(x.TIME_ELAPSED_EXT); gl.flush();
    do await new Promise((ok) => setTimeout(ok, 4)); while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE));
    hasil.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 4e6); gl.deleteQuery(q);
  }
  return hasil.sort((a, b) => a - b)[20]!;
}
