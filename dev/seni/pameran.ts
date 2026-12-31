import * as THREE from 'three';
import type { Character } from '../../src/tokyo/people/character.ts';
import { muatModel } from './model.ts';
import { muatTokoh } from './tokoh.ts';

/** Satu model di bawah cahaya adegan: pameran.html?m=SM_Peti. Dipotret lewat dev/seni/foto.mjs. */
const nama = new URLSearchParams(location.search).get('m') ?? 'SM_Peti', renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98; renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100), matahari = new THREE.DirectionalLight('#ffe2c2', 5.2);
scene.background = new THREE.Color('#aab4c0');
matahari.castShadow = true; matahari.shadow.mapSize.set(2048, 2048); matahari.shadow.normalBias = 0.02; matahari.shadow.bias = -0.0004; Object.assign(matahari.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
const lantai = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#9a8f86' })); lantai.receiveShadow = true;
scene.add(matahari, new THREE.HemisphereLight('#c8d4e8', '#8f8c8a', 2.7), lantai);
const orang: Character | null = nama.startsWith('SK_') ? await muatTokoh(nama, 3) : null, benda = orang?.group ?? await muatModel(nama);
scene.add(benda);
benda.updateMatrixWorld(true);
const kotak = new THREE.Box3(); benda.traverse((x) => { if (x instanceof THREE.Mesh && x.visible) kotak.union(new THREE.Box3().setFromBufferAttribute(x.geometry.getAttribute('position') as THREE.BufferAttribute).applyMatrix4(x.matrixWorld)); });
const pusat = kotak.getCenter(new THREE.Vector3()), besar = kotak.getSize(new THREE.Vector3()).length();
let segitiga = 0; benda.traverse((x) => { if (x instanceof THREE.Mesh && x.visible && x.name !== 'garis') segitiga += (x.geometry.index?.count ?? x.geometry.getAttribute('position').count) / 3; });
interface Sudut { readonly putar?: number; readonly tinggi?: number; readonly jarak?: number; readonly y?: number; readonly cahaya?: number; readonly pose?: 'diam' | 'jalan' | 'lari' | 'duduk'; readonly fase?: number }
/** putar & cahaya dalam derajat, jarak 1 = seluruh model terlihat, y = tinggi yang dilihat (meter). putar 0 = dari depan. */
const potret = (s: Sudut) => {
  const a = THREE.MathUtils.degToRad(s.putar ?? 0), c = THREE.MathUtils.degToRad(s.cahaya ?? 50), r = besar * 2.1 * (s.jarak ?? 1), y = s.y ?? pusat.y;
  kamera.position.set(Math.sin(a) * r, y + (s.tinggi ?? 0.25) * r, Math.cos(a) * r); kamera.lookAt(0, y, 0); matahari.position.set(Math.sin(c) * 9, 6.3, Math.cos(c) * 9);
  if (orang) { const laju = { diam: 0, jalan: 1.4, lari: 5, duduk: 0 }[s.pose ?? 'diam']; for (let i = 0; i < 60 + (s.fase ?? 0); i++) orang.update(1 / 60, { speed: laju, sitting: s.pose === 'duduk', running: s.pose === 'lari' }); }
  renderer.render(scene, kamera);
};
potret({}); Object.assign(window, { pameran: { potret, scene, segitiga, tinggi: kotak.max.y, siap: true } });
