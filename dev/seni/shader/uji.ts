import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createCharacter } from '../../../src/tokyo/people/character.ts';
import { type ToonOptions, garisTepi, toon } from '../toon.ts';
import { BAWAAN, GARIS, pengaliBayangan } from './aturan.ts';
import { biaya, kedip } from './ukur.ts';

/** Halaman uji shader: ?tingkat=3 untuk tiga nada, ?panel=0 tanpa pengatur. Dipotret oleh test-results/seni/shader/foto.mjs. */
const cari = new URLSearchParams(location.search), tingkat = cari.get('tingkat') === '3' ? 3 : 2;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98; renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.1, 400);
scene.background = new THREE.Color('#aab4c0'); scene.fog = new THREE.Fog('#c2c2c8', 34, 300);
const matahari = new THREE.DirectionalLight('#fff0e0', 5.2), lampu = new THREE.PointLight('#ffb36b', 6, 6);
matahari.castShadow = true; matahari.shadow.mapSize.set(4096, 4096); matahari.shadow.bias = -0.0004; matahari.shadow.normalBias = 0.03;
Object.assign(matahari.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
lampu.position.set(3.4, 1.1, 1.2); scene.add(matahari, matahari.target, lampu, new THREE.HemisphereLight('#c8d4e8', '#8f8c8a', 2.7));

/** Masker contoh: kiri selalu teduh, tengah ambang bergeser, kanan biasa; pita kilau di tengah tinggi. */
function maskerUji(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), k = c.getContext('2d')!; c.width = c.height = 256;
  for (let x = 0; x < 3; x++) for (let y = 0; y < 16; y++) { k.fillStyle = `rgb(${[0, 150, 255][x]}, ${y > 4 && y < 8 ? 255 : 0}, 255)`; k.fillRect(x * 86, y * 16, 86, 16); }
  return new THREE.CanvasTexture(c);
}

const bahan: THREE.Material[] = [], meshGaris: THREE.Object3D[] = [], bahanGaris = garisTepi() as THREE.ShaderMaterial;
const buatBahan = (o: ToonOptions) => { const m = toon({ tingkat, ...o }); bahan.push(m); return m; };
/** Normal rata-rata per posisi, seperti atribut _HALUS dari Blender. */
function haluskan(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), jumlah = new Map<string, THREE.Vector3>(), v = new THREE.Vector3();
  const kunci = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e4)).join();
  for (let i = 0; i < p.count; i++) { const k = kunci(i); jumlah.set(k, (jumlah.get(k) ?? new THREE.Vector3()).add(v.fromBufferAttribute(n, i))); }
  return g.setAttribute('_halus', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => jumlah.get(kunci(i))!.clone().normalize().toArray()).flat(), 3));
}
function taruh(g: THREE.BufferGeometry, o: ToonOptions, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(g, buatBahan(o)), t = new THREE.Mesh(g, bahanGaris); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); m.add(t); meshGaris.push(t); scene.add(m); return m;
}
const TOKOH = { bayangan: '#4A1F3D', tepi: 0.3 } as const, bola = new THREE.SphereGeometry(0.5, 64, 40);
taruh(bola, { warna: '#f5f2ec' }, -3.6, 0.5, 0); taruh(bola, { warna: '#e8b795', ...TOKOH }, -2.4, 0.5, 0); taruh(bola, { warna: '#c9ccd2', masker: maskerUji(), kilau: 0.8, tepi: 0.3 }, -1.2, 0.5, 0);
taruh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 4, 0.05), { warna: '#c23a32' }, 1.35, 0.45, 0).rotation.y = 0.5;
taruh(haluskan(new THREE.CylinderGeometry(0.35, 0.35, 1.5, 48)), { warna: '#7d9a8c' }, 2.6, 0.75, 0); taruh(new THREE.TorusKnotGeometry(0.34, 0.12, 160, 24), { warna: '#3e5f9a', kilau: 0.5 }, 3.8, 0.62, 0);
taruh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 16), { warna: '#5a5f66' }, -2.75, 1.1, 1.05); // tiang tipis: bayangannya jatuh melintasi bola
taruh(new THREE.BoxGeometry(60, 0.1, 90), { warna: '#9a8f86' }, 0, -0.05, -30); taruh(haluskan(new THREE.BoxGeometry(12, 3, 0.2)), { warna: '#b9b2a6' }, 0, 1.5, -2.6);
const bola2 = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 32, 20), buatBahan({ warna: '#d9a13b' }), 16), garis2 = new THREE.InstancedMesh(bola2.geometry, bahanGaris, 16);
for (let i = 0; i < 16; i++) for (const m of [bola2, garis2]) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(7 + (i % 2), 0.3, 2 - i * 3));
bola2.castShadow = bola2.receiveShadow = true; meshGaris.push(garis2); scene.add(bola2, garis2);

const orang = [0, 1, 2, 3].map((i) => {
  const c = createCharacter({ look: 'dimas', seed: i + 1 }), kulit = c.group.children.find((x) => x instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
  c.group.children.filter((x) => x instanceof THREE.Mesh && x !== kulit).forEach((x) => { x.visible = false; });
  kulit.material = buatBahan({ warnaTitik: true, ...TOKOH }); kulit.castShadow = kulit.receiveShadow = true;
  const t = new THREE.SkinnedMesh(kulit.geometry, bahanGaris); t.bind(kulit.skeleton, kulit.bindMatrix); t.frustumCulled = false; c.group.add(t); meshGaris.push(t);
  c.group.position.set([0.1, -8, -10.5, -15][i]!, 0, [0.4, -6, -14, -28][i]!); scene.add(c.group); for (let k = 0; k < 50 + i * 9; k++) c.update(1 / 60, { speed: i ? 1.4 : 0, sitting: false, running: false }); return c;
});

const setel: Record<string, number> = { cahaya: 40, ambang: BAWAAN.ambang, lembut: BAWAAN.lembut, kilau: 0.8, tepi: 0.3, tepiLebar: BAWAAN.tepiLebar, tebal: GARIS.tebal, jauh: GARIS.jauh };
const NAMA: Record<string, string> = { ambang: 'uAmbang', lembut: 'uLembut', kilau: 'uKilau', tepi: 'uTepi', tepiLebar: 'uTepiLebar' };
function atur(nama: string, nilai: number): void {
  setel[nama] = nilai;
  if (nama === 'cahaya') { const a = THREE.MathUtils.degToRad(nilai); matahari.position.set(Math.sin(a) * 18, 15, Math.cos(a) * 18); }
  for (const m of bahan) { const u = m.userData.uniform[NAMA[nama] ?? '']; if (u && (u.value > 0 || !['kilau', 'tepi'].includes(nama))) u.value = nilai; }
  if (nama === 'tebal' || nama === 'jauh') bahanGaris.uniforms[nama]!.value = nilai;
}
function geser(nama: string, min: number, maks: number): void {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'); i.type = 'range'; i.min = `${min}`; i.max = `${maks}`; i.step = `${(maks - min) / 200}`; i.value = o.value = `${setel[nama]}`;
  i.addEventListener('input', () => { o.value = `${+Number(i.value).toFixed(3)}`; atur(nama, Number(i.value)); gambar(); }); l.append(nama, i, o); document.querySelector('#panel')!.append(l);
}
const warnaBayangan = (w: string) => { for (const m of bahan) m.userData.uniform.uBayangan.value.copy(pengaliBayangan(w)); gambar(); };
const nyala = (ada: boolean) => { for (const g of meshGaris) g.visible = ada; };
const pandang = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { kamera.position.set(x, y, z); kamera.lookAt(tx, ty, tz); };
const gambar = () => renderer.render(scene, kamera);
for (const [n, a, b] of [['cahaya', 0, 360], ['ambang', -0.5, 0.9], ['lembut', 0, 0.3], ['kilau', 0.01, 1.5], ['tepi', 0.01, 1.5], ['tepiLebar', 0, 0.8], ['tebal', 0, 6], ['jauh', 5, 100]] as const) geser(n, a, b);
document.querySelector<HTMLElement>('#panel')!.hidden = cari.get('panel') === '0';
if (cari.get('panel') === '0') document.querySelector('#panel')!.remove();
renderer.domElement.addEventListener('pointermove', (e) => { if (e.buttons) { const a = (e.clientX / innerWidth - 0.5) * 4; pandang(Math.sin(a) * 8, 1.7, Math.cos(a) * 8, 0, 0.8, 0); gambar(); } });
atur('cahaya', 40); pandang(0, 1.9, 7.6, 0, 0.8, 0); gambar();
Object.assign(window, { uji: { atur, warnaBayangan, nyala, pandang, gambar, scene, kamera, renderer, orang, bahan, THREE, kedip: (n: number) => kedip(renderer, scene, kamera, n), biaya: () => biaya(renderer, scene, kamera), siap: true } });
