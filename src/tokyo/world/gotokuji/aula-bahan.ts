import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Mat, Tukang, gabung } from '../../seni/alat.ts';
import { toon } from '../../seni/toon.ts';
import { addNearFade } from '../station/materials.ts';

/** Di dalam aula hampir semua di luar jangkauan matahari, jadi bentuk benda dibaca dari warna per arah muka. */
const RUANG = new Map<string, Mat>(), TEDUH_RUANG = '#a5a2b0';
function bahanRuang(m: THREE.MeshLambertMaterial): Mat {
  const ada = RUANG.get(m.uuid); if (ada) return ada;
  const b = toon({ map: m.map, warna: m.color, bayangan: TEDUH_RUANG, warnaTitik: true });
  RUANG.set(m.uuid, b); return b;
}
const arah = (x: number, y: number): number => (y > 0.5 ? 1 : y < -0.5 ? 0.78 : Math.abs(x) > 0.6 ? 0.76 : 0.92);
export function gabungRuang(asal: THREE.Group): THREE.Group {
  const g = gabung(asal);
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshLambertMaterial)) return;
    const n = o.geometry.getAttribute('normal'), warna = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) warna.fill(arah(n.getX(i), n.getY(i)), i * 3, i * 3 + 3);
    o.geometry.setAttribute('color', new THREE.BufferAttribute(warna, 3)); o.material = bahanRuang(o.material);
  });
  return g;
}

const PUDAR = new Map<string, Mat>();
/** Bahan yang larut saat kamera dekat, jaraknya sama dengan papan petunjuk: kamera sering berada tepat di balik balok gerbang. */
function pudar(m: Mat): Mat {
  const ada = PUDAR.get(m.uuid); if (ada) return ada;
  const b = m.clone(), asli = m.onBeforeCompile, kunci = m.customProgramCacheKey; if (m.defines) b.defines = m.defines;
  b.onBeforeCompile = (s, r) => { asli.call(m, s, r); addNearFade(s as THREE.WebGLProgramParametersWithUniforms, 3, 5.2); }; b.customProgramCacheKey = () => `${kunci.call(m)}|pudar`; // ditangkap sekarang: game kelak membungkus m dan b sendiri-sendiri
  PUDAR.set(m.uuid, b); return b;
}
export function memudar(g: THREE.Group): THREE.Group { g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = pudar(o.material as Mat); }); return g; }

/** Salinan model yang sama menjadi satu mesh per bahan, lengkap dengan atribut garis tepinya. */
export function satukan(asal: THREE.Group): THREE.Group {
  const tumpuk = new Map<Mat, THREE.BufferGeometry[]>(), hasil = new THREE.Group(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  asal.updateMatrixWorld(true);
  asal.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld), halus = g.getAttribute('_halus'); nm.getNormalMatrix(o.matrixWorld);
    if (halus) for (let i = 0; i < halus.count; i++) { v.fromBufferAttribute(halus, i).applyMatrix3(nm).normalize(); halus.setXYZ(i, v.x, v.y, v.z); }
    tumpuk.set(o.material as Mat, [...(tumpuk.get(o.material as Mat) ?? []), g]);
  });
  for (const [m, geo] of tumpuk) { const x = new THREE.Mesh(mergeGeometries(geo)!, m); x.castShadow = x.receiveShadow = m instanceof THREE.MeshLambertMaterial; if (!x.castShadow) x.name = 'garis'; hasil.add(x); }
  return hasil;
}

/** Benda rakitan yang selalu sama dibuat sekali lalu dipakai lagi, jadi merakit stasiun tinggal menaruhnya. Geometrinya milik bersama, jangan dilepas. */
const CETAKAN = new Map<string, THREE.Group>();
export function cetakan(kunci: string, isi: (t: Tukang) => void): THREE.Group {
  const ada = CETAKAN.get(kunci); if (ada) return ada.clone();
  const t = new Tukang(); isi(t); const g = gabungRuang(t.group);
  CETAKAN.set(kunci, g); return g.clone();
}
