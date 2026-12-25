import * as THREE from 'three';

/** Satu irisan mendatar: setengah lebar rx/rz di ketinggian y, boleh digeser x/z. */
export interface Ring { readonly y: number; readonly rx: number; readonly rz: number; readonly x?: number; readonly z?: number }

const superCos = (a: number, exp: number) => { const c = Math.cos(a); return Math.sign(c) * Math.abs(c) ** exp; };
const superSin = (a: number, exp: number) => { const s = Math.sin(a); return Math.sign(s) * Math.abs(s) ** exp; };

/**
 * Tabung halus dari tumpukan irisan (urut y naik), tertutup di dua ujung. Normal dihaluskan sampai tutup,
 * jadi bentuknya membulat walau segitiganya sedikit. square 0 = elips, 1 = kotak membulat. capped false: ujung terbuka (tersembunyi).
 */
export function loft(rings: readonly Ring[], seg: number, square = 0, capped = true): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = [], exp = 1 - square * 0.55, n = rings.length;
  for (const r of rings) for (let j = 0; j < seg; j++) {
    const a = ((j + 0.5) / seg) * Math.PI * 2;
    pos.push((r.x ?? 0) + r.rx * superCos(a, exp), r.y, (r.z ?? 0) + r.rz * superSin(a, exp));
  }
  const first = rings[0]!, last = rings[n - 1]!, bottom = n * seg, top = bottom + 1;
  if (capped) pos.push(first.x ?? 0, first.y, first.z ?? 0, last.x ?? 0, last.y, last.z ?? 0);
  for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg;
    for (let i = 0; i < n - 1; i++) {
      const a = i * seg + j, b = i * seg + k;
      index.push(a, a + seg, b, b, a + seg, b + seg);
    }
    if (capped) index.push(bottom, j, k, top, (n - 1) * seg + k, (n - 1) * seg + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Bola/telur dari irisan. from/to memotong bola: 0 = kutub bawah, 1 = kutub atas. */
export function egg(rx: number, ry: number, rz: number, seg: number, rows: number, from = 0, to = 1): THREE.BufferGeometry {
  const rings: Ring[] = [];
  for (let i = 0; i <= rows; i++) {
    const t = from + (to - from) * ((i === 0 ? 0.35 : i === rows ? rows - 0.35 : i) / rows), a = (t - 0.5) * Math.PI;
    rings.push({ y: Math.sin(a) * ry, rx: Math.cos(a) * rx, rz: Math.cos(a) * rz });
  }
  return loft(rings, seg);
}

export function place(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
}

/** Warna per titik, digelapkan ke bawah (bayangan sentuh palsu). shade = [kecerahan bawah, atas]. */
export function paint(g: THREE.BufferGeometry, hex: number, shade: readonly [number, number] = [0.8, 1.04]): THREE.BufferGeometry {
  const p = g.getAttribute('position'), c = new THREE.Color(hex), out = new Float32Array(p.count * 3);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, h = Math.max(1e-4, max.y - min.y);
  for (let i = 0; i < p.count; i++) {
    const s = shade[0] + (shade[1] - shade[0]) * ((p.getY(i) - min.y) / h);
    out.set([c.r * s, c.g * s, c.b * s], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}
