import * as THREE from 'three';
import { createToonCrowd, muatOrang } from '../../people/crowd/toon.ts';
import type { Crowd } from '../../people/index.ts';
import { olahDiShader } from '../../seni/olah.ts';
import { type Tokoh, muatTokoh } from '../../seni/tokoh.ts';
import type { StationPlan } from '../../types.ts';
import type { Surroundings } from '../city/surroundings.ts';
import { createBoards } from '../station/boards.ts';
import { createGuide } from '../station/guide.ts';
import type { StationView } from '../station/index.ts';
import { netOf } from '../station/lorong.ts';
import { muatAset } from './aset.ts';
import { buatAula } from './aula.ts';
import type { Bagian } from './bagian.ts';
import { buatLuar } from './luar.ts';
import { buatPapan } from './papan.ts';
import { buatPeron } from './peron.ts';
import { Suasana } from './suasana.ts';

/** Gotokuji dibangun sekali dan disimpan: datang lagi tidak perlu membangun, mengompilasi, atau mengunggah apa pun. `dispose` hanya melepasnya dari adegan. */
export interface Gotokuji {
  readonly view: StationView; readonly around: Surroundings; readonly suasana: Suasana; readonly tokoh: Tokoh;
  crowd(plan: StationPlan, o: { count: number; seed: number }): Crowd;
}
const HIGH = 4.7; // kamera di atas ini: di peron, bukan di aula

function rakitStasiun(plan: StationPlan, aula: Bagian, peron: Bagian, time: number): StationView {
  const group = new THREE.Group(), net = netOf(plan), papan = buatPapan(plan, net), jadwal = createBoards(plan, net), panah = createGuide(plan), mata = new THREE.Vector3();
  const diAula = [papan.aula, ...jadwal.halls], diPeron = [papan.peron, jadwal.platforms.utara, jadwal.platforms.selatan];
  group.add(aula.group, peron.group, ...diAula, ...diPeron, panah.group);
  let atas = false, menit = -1;
  const view: StationView = {
    group,
    update(t, dt, kamera) {
      mata.copy(kamera);
      const tinggi = kamera.y > HIGH;
      for (const m of diAula) m.visible = !atas && !tinggi;
      for (const m of diPeron) m.visible = !atas && (tinggi || kamera.y < 2.5);
      for (const b of [aula, peron]) b.lihat?.({ kamera: mata, dariAtas: atas, dt });
      jadwal.setTime(t); panah.update(dt, atas ? null : kamera);
      if (Math.floor(t / 60) === menit) return;
      menit = Math.floor(t / 60); for (const b of [aula, peron]) b.waktu?.(t);
    },
    setTopView(on) { atas = on; },
    setDepartures(rows) { jadwal.setRows(rows); },
    highlight(trackId, exit) { panah.set(trackId, exit); },
    dispose() { group.removeFromParent(); },
  };
  view.update(time, 0, new THREE.Vector3(plan.hall.x1 / 2, 3, 7));
  return view;
}

type Luar = Bagian & { setRiding?(on: boolean): void };
function rakitLuar(luar: Luar, time: number): Surroundings {
  let menit = -1;
  const update = (t: number, dt: number) => {
    luar.lihat?.({ kamera: ASAL, dariAtas: false, dt });
    if (Math.floor(t / 60) === menit) return;
    menit = Math.floor(t / 60); luar.waktu?.(t);
  };
  update(time, 0);
  return { group: luar.group, update, setRiding(on) { luar.setRiding?.(on); }, dispose() { luar.group.removeFromParent(); } };
}
const ASAL = new THREE.Vector3();

/** jeda: napas di antara bagian, supaya layar judul tidak tersendat. */
export async function muatGotokuji(plan: StationPlan, time: number, jeda: () => Promise<void>): Promise<Gotokuji> {
  olahDiShader();
  const [aset, tokoh] = await Promise.all([muatAset(), muatTokoh('SK_Tokoh', 1, { toon: { tepi: 0.3, kilau: 0.25 } }), muatOrang()]);
  await jeda(); const aula = buatAula(plan, aset);
  await jeda(); const peron = buatPeron(plan, aset);
  await jeda(); const luar = rakitLuar(buatLuar(plan), time);
  await jeda(); const view = rakitStasiun(plan, aula, peron, time);
  return { view, around: luar, suasana: new Suasana(plan), tokoh, crowd: createToonCrowd };
}
