import * as THREE from 'three';
import { createCity } from '../../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../../src/tokyo/data/tokyo.ts';
import { muatModel } from '../../src/tokyo/seni/model.ts';
import { muatTokoh } from '../../src/tokyo/seni/tokoh.ts';
import type { Aset, Bagian, BuatBagian, NamaModel } from '../../src/tokyo/world/gotokuji/bagian.ts';
import { createTrainView } from '../../src/tokyo/world/train/index.ts';
import { buatCahaya, buatComposer } from '../seni/adegan/cahaya.ts';

/** Bagian Gotokuji tanpa game: ?bagian=aula,peron,luar &kamera=x,y,z &lihat=x,y,z &jam=16.5 &tokoh=x,y,z &kereta &atas. window.goto.pandang([x,y,z],[x,y,z]) untuk skrip foto. */
const q = new URLSearchParams(location.search), tiga = (nama: string, bawaan: readonly [number, number, number]) => new THREE.Vector3(...((q.get(nama)?.split(',').map(Number) ?? bawaan) as [number, number, number]));
const BAGIAN = import.meta.glob<Record<string, BuatBagian>>('../../src/tokyo/world/gotokuji/{aula,peron,luar}.ts');
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector<HTMLCanvasElement>('#layar')!, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98; renderer.info.autoReset = false;
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400), plan = createCity(STATIONS, LINES).plan('gotokuji');
scene.fog = new THREE.Fog('#b9bfca', 60, 320);

const nama: readonly NamaModel[] = ['SM_Bangku', 'SM_Gerbang', 'SM_GerbangPintu', 'SM_MesinMinum', 'SM_PapanLipat', 'SM_Peti', 'SM_PotTanaman', 'SM_TokoBuku'];
const model = new Map<string, THREE.Group>(await Promise.all([...nama.map(async (n) => [n, await muatModel(n)] as const),
  ...(['Biru', 'Krem'] as const).map(async (v) => [`SM_MesinMinum/${v.toLowerCase()}`, await muatModel('SM_MesinMinum', { gambar: { M_MesinBadan: `T_MesinBadan${v}` } })] as const)]));
const aset: Aset = { model: (n, varian) => (model.get(varian ? `${n}/${varian}` : n) ?? model.get(n)!).clone() };
const matahari = buatCahaya(scene), composer = buatComposer(renderer, scene, kamera), waktu: Record<string, number> = {}, bagian: Bagian[] = [];
for (const n of (q.get('bagian') ?? 'aula,peron,luar').split(',')) {
  const muat = BAGIAN[`../../src/tokyo/world/gotokuji/${n}.ts`]; if (!muat) continue;
  const buat = (await muat())[`buat${n[0]!.toUpperCase()}${n.slice(1)}`]!, t = performance.now(), b = buat(plan, aset);
  waktu[n] = Math.round(performance.now() - t); b.waktu?.(Number(q.get('jam') ?? 16.5) * 3600); scene.add(b.group); bagian.push(b);
}
if (q.has('kereta')) for (const p of plan.platforms) for (const t of p.tracks) { const k = createTrainView({ color: t.service.line.color, letter: t.service.line.letter, kind: 'lokal', underground: false, seed: t.number }); k.setDestination(t.toward); k.group.position.set(t.x, p.y, p.trainZ0); k.setDoors(1, t.side === 1 ? -1 : 1); scene.add(k.group); }
const tokoh = await muatTokoh('SK_Tokoh', 3); scene.add(tokoh.group);
const lihat = tiga('lihat', [30, 1.2, 7]); kamera.position.copy(tiga('kamera', [9, 2.3, 7.5])); tokoh.group.position.copy(tiga('tokoh', [13, 0, 7.5]));
const gambar = () => {
  const l = innerWidth, t = innerHeight; if (kamera.aspect !== l / t || renderer.domElement.width !== l) { renderer.setSize(l, t, false); composer.setSize(l, t); kamera.aspect = l / t; kamera.updateProjectionMatrix(); }
  kamera.lookAt(lihat); for (const b of bagian) b.lihat?.({ kamera: kamera.position, dariAtas: q.has('atas'), dt: 1 / 60 });
  matahari(tokoh.group.position, kamera.rotation.y); renderer.info.reset(); composer.render();
};
renderer.setAnimationLoop(gambar);
Object.assign(window, { goto: { siap: true, waktu, scene, renderer, kamera, tokoh, info: () => ({ ...renderer.info.render, tekstur: renderer.info.memory.textures }), pandang(a: [number, number, number], b: [number, number, number]) { kamera.position.set(...a); lihat.set(...b); gambar(); } } });
