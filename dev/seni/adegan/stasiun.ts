import * as THREE from 'three';
import { createTrainView } from '../../../src/tokyo/world/train/index.ts';
import { type Balok, Tukang, gabung } from './alat.ts';
import { bangunAula } from './aula.ts';
import { bangunIsian } from './isian.ts';
import { bangunKota } from './kota.ts';
import { PERON, bangunPeron } from './peron.ts';
import { buatTempat, muatProperti } from './tempat.ts';
import { bangunToko } from './toko.ts';

export interface Stasiun { readonly group: THREE.Group; readonly halangan: readonly Balok[]; readonly model: readonly string[] }
export async function bangunStasiun(): Promise<Stasiun> {
  const model = await muatProperti(), t = new Tukang(), benda = new THREE.Group(), tempat = buatTempat(model, benda);
  bangunAula(t); bangunToko(t, tempat); bangunPeron(t); bangunIsian(t, tempat); bangunKota(t);
  const kereta = createTrainView({ color: '#c8322b', letter: 'V', kind: 'lokal', underground: false, seed: 4 });
  kereta.setDestination('Shinjuku'); kereta.setPassengers([0.3, 0.6, 0.5, 0.2]); kereta.group.position.set(-6.67, -0.02, -84);
  kereta.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  t.padat(PERON[0] - 0.3, -50, 0.6, 72); t.padat(PERON[1] + 0.3, -50, 0.6, 72);
  const group = gabung(t.group); group.add(kereta.group, benda);
  return { group, halangan: t.halangan, model: [...model.keys()] };
}
