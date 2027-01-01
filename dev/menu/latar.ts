import * as THREE from 'three';
import { type Character } from '../../src/tokyo/people/character.ts';
import { type TrainView, createTrainView } from '../../src/tokyo/world/train/index.ts';
import { Tukang, gabung } from '../seni/adegan/alat.ts';
import { buatCahaya, buatComposer } from '../seni/adegan/cahaya.ts';
import { bangunIsian } from '../seni/adegan/isian.ts';
import { bangunKota } from '../seni/adegan/kota.ts';
import { buatPejalan, muatTokohUtama } from '../seni/adegan/orang.ts';
import { bangunPeron } from '../seni/adegan/peron.ts';
import { adaModel, buatTempat } from '../seni/adegan/tempat.ts';
import { muatModel } from '../seni/model.ts';
import { type Latar, type PasangLatar, halus } from './kerangka.ts';

/** Peron Gotokuji di belakang papan judul. Kereta datang dari belakang kamera dan pergi menjauh, supaya kedua ujungnya tidak pernah kelihatan muncul. */
const REL_X = -6.67, KERETA_Z = -84, NAIK = 600; // ms
const FOV = 40, HORISON = 0.69; // garis mata di layar; judul.css memakai angka yang sama untuk papan
const DIAM = { x: 1.2, y: 1.4, z: -18.3, yaw: 0.14 }, DEPAN_PINTU = { x: -3.3, y: 1.55, z: -22.65, yaw: 1.42 };
const TOKOH = new THREE.Vector3(-2.35, 0, -23.7), JARAK_PAPAN = 5.6, LEBAR_PAPAN = 740 / 720; // terhadap tinggi layar
const PAPAN_PERTAMA = -23;
const SINGGAH = 15, PERGI = 14, SEPI = 3, DATANG = 8.6, PUTARAN = SINGGAH + PERGI + SEPI + DATANG; // detik
const { smoothstep, lerp } = THREE.MathUtils;

/** Memberi giliran ke tombol menu di antara pekerjaan berat. */
const sela = (): Promise<void> => new Promise((ok) => { setTimeout(ok); });

/** Geseran kereta (meter, positif = di belakang kamera) dan bukaan pintu di detik `t`. */
export function jadwalKereta(t: number): { readonly geser: number; readonly pintu: number } {
  const s = t % PUTARAN;
  if (s < SINGGAH) return { geser: 0, pintu: smoothstep(s, 0.8, 2.2) * (1 - smoothstep(s, SINGGAH - 3.4, SINGGAH - 2)) };
  if (s < SINGGAH + PERGI) return { geser: -0.8 * (s - SINGGAH) ** 2, pintu: 0 };
  return { geser: Math.max(0, PUTARAN - s) ** 2, pintu: 0 };
}

async function bangun(scene: THREE.Scene): Promise<{ readonly kereta: TrainView; readonly tokoh: Character; readonly pejalan: (dt: number, z: number) => void; readonly orang: THREE.Group }> {
  const properti = new Map<string, THREE.Group>(), muat = async (kunci: string, nama: string, gambar?: Record<string, string>) => {
    if (!adaModel(nama)) return;
    try { properti.set(kunci, await muatModel(nama, gambar ? { gambar } : {})); } catch (e) { console.warn(`${nama} memakai versi lama`, e); }
  };
  const mesin = ['T_MesinBadanBiru', 'T_MesinBadanKrem'].map((v) => muat(v, 'SM_MesinMinum', { M_MesinBadan: v })), orang = new THREE.Group();
  const [utama, pejalan] = await Promise.all([muatTokohUtama(), buatPejalan(orang as unknown as THREE.Scene), muat('SM_Bangku', 'SM_Bangku'), muat('SM_MesinMinum', 'SM_MesinMinum'), ...mesin]);
  const t = new Tukang(), benda = new THREE.Group();
  bangunPeron(t); await sela(); bangunIsian(t, buatTempat(properti, benda)); await sela(); bangunKota(t); await sela(); // aula dan toko ada di belakang kamera
  for (const g of t.group.children.filter((x) => x.position.z === PAPAN_PERTAMA)) g.removeFromParent(); // tempat ini dipakai papan judul dan papan jadwal
  const kereta = createTrainView({ color: '#c8322b', letter: 'V', kind: 'lokal', underground: false, seed: 4 });
  kereta.setDestination('Shinjuku'); kereta.setPassengers([0.3, 0.6, 0.5, 0.2]); kereta.group.position.set(REL_X, -0.02, KERETA_Z);
  kereta.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  await sela(); const diam = gabung(t.group); await sela();
  utama.c.group.position.copy(TOKOH); utama.c.group.rotation.y = -2.05;
  scene.add(diam, benda, orang, kereta.group, utama.c.group);
  return { kereta, tokoh: utama.c, pejalan, orang };
}

/** Shader dan gambar disiapkan dicicil, supaya gambar pertama tidak membekukan menu. Target harus sama dengan yang dipakai nanti: shader-nya beda untuk layar. */
async function hangatkan(renderer: THREE.WebGLRenderer, scene: THREE.Scene, kamera: THREE.Camera, target: THREE.WebGLRenderTarget): Promise<void> {
  const gambar = new Set<THREE.Texture>();
  scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) for (const t of [m.map, m.specularMap]) if (t) gambar.add(t); });
  renderer.setRenderTarget(target); const siap = renderer.compileAsync(scene, kamera); renderer.setRenderTarget(null);
  for (const g of gambar) { renderer.initTexture(g); await sela(); }
  await siap;
}

export const pasangLatar: PasangLatar = async (kanvas): Promise<Latar> => {
  const renderer = new THREE.WebGLRenderer({ canvas: kanvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
  const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400), pandang = new THREE.Vector3(DIAM.x, 0, DIAM.z);
  scene.fog = new THREE.Fog('#b9bfca', 34, 300);
  const { kereta, tokoh, pejalan, orang } = await bangun(scene), matahari = buatCahaya(scene), composer = buatComposer(renderer, scene, kamera), papan = document.querySelector<HTMLElement>('.m-judul-gantungan');
  matahari(pandang, DIAM.yaw);

  let t = 1.6, pusatX = 0, beku = false, maju = 0, naik: { readonly mulai: number; readonly geser: number; readonly pintu: number } | null = null;
  /** Bidang gambar digeser, bukan kameranya, supaya tiang tetap tegak. Geserannya hilang saat kamera maju ke pintu. */
  const geserLensa = () => { const w = innerWidth, l = innerHeight, s = 1 - maju; kamera.setViewOffset(w, l, (w / 2 - pusatX) * s, l * (0.5 - HORISON) * s, w, l); };
  const gerak = (dt: number) => {
    t += dt;
    let { geser, pintu } = jadwalKereta(t);
    if (naik) { // pemain memilih: kereta dikejar ke tempatnya, pintu terbuka, kamera mendekat
      const p = Math.min(1, (performance.now() - naik.mulai) / NAIK);
      geser = naik.geser * (1 - smoothstep(p, 0, 0.45)); pintu = Math.max(naik.pintu, smoothstep(p, 0.3, 0.8)); maju = p * p * (3 - 2 * p); geserLensa();
    }
    kereta.group.position.z = KERETA_Z + geser; kereta.group.visible = Math.abs(geser) < 170; kereta.setDoors(pintu, 1);
    pejalan(dt, DIAM.z); tokoh.update(dt, { speed: 0, sitting: false, running: false });
    for (const g of orang.children) g.visible = g.position.z < DIAM.z - 3.2 || maju > 0; // yang lewat persis di depan lensa tidak digambar
    const ax = Math.sin(t * 0.31) * 0.03, ay = Math.sin(t * 0.47) * 0.016;
    kamera.position.set(lerp(DIAM.x, DEPAN_PINTU.x, maju) + ax, lerp(DIAM.y, DEPAN_PINTU.y, maju) + ay, lerp(DIAM.z, DEPAN_PINTU.z, maju)); kamera.rotation.y = lerp(DIAM.yaw, DEPAN_PINTU.yaw, maju);
    const piksel = innerHeight / 2 / Math.tan((FOV * Math.PI) / 360) / JARAK_PAPAN; // papan ikut bergeser seperti benda di jarak 5,6 m
    if (papan) papan.style.translate = `${(-ax * piksel).toFixed(2)}px ${(ay * piksel).toFixed(2)}px`;
  };
  const jam = new THREE.Timer(); jam.connect(document);
  const gambar = () => { jam.update(); gerak(Math.min(0.05, Math.max(0, jam.getDelta()))); composer.render(); };
  const atur = () => renderer.setAnimationLoop(!beku && halus() ? gambar : null);
  const ukur = () => {
    const w = innerWidth, l = innerHeight, r = Math.min(devicePixelRatio, 2), f = l / 2 / Math.tan((FOV * Math.PI) / 360), sudut = Math.atan2(DIAM.x - TOKOH.x, DIAM.z - TOKOH.z) - DIAM.yaw;
    const tokohX = Math.max(w * 0.14, (w - LEBAR_PAPAN * l) / 2), pusat = tokohX + Math.tan(sudut) * f; // tokoh selalu di tengah bidang kosong di kiri papan
    composer.setPixelRatio(r); renderer.setPixelRatio(r); renderer.setSize(w, l, false); composer.setSize(w, l);
    kamera.aspect = w / l; pusatX = pusat; geserLensa();
    document.documentElement.style.setProperty('--horison-x', `${((pusat / w) * 100).toFixed(1)}%`); composer.render();
  };
  gerak(0); await hangatkan(renderer, scene, kamera, composer.renderTarget1); ukur();
  addEventListener('resize', ukur); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', atur);
  new MutationObserver(atur).observe(document.documentElement, { attributeFilter: ['data-kurangi-gerak'] });
  atur();
  if (import.meta.env.DEV) Object.assign(window, { latar: { renderer, scene, kamera, DIAM, DEPAN_PINTU, TOKOH, tokoh, lompat: (d: number) => { t = d; }, ukur, gambar } });
  return {
    beku(ya) {
      beku = ya;
      if (document.documentElement.dataset.layar !== 'hp') { naik = null; maju = 0; geserLensa(); }
      atur();
    },
    pintu: () => new Promise((selesai) => { naik = { mulai: performance.now(), ...jadwalKereta(t) }; if (naik.geser < 0) naik = { ...naik, geser: 60 }; setTimeout(selesai, NAIK); }),
  };
};
