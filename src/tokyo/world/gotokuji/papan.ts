import * as THREE from 'three';
import { bersinar } from '../../seni/olah.ts';
import type { StationPlan } from '../../types.ts';
import { orderSigns } from '../station/art-signs.ts';
import { AtlasOrder } from '../station/atlas.ts';
import { Batch, Frame, rgb } from '../station/batch.ts';
import { drawSign } from '../station/kit.ts';
import type { Net } from '../station/lorong.ts';
import { fadeNear } from '../station/materials.ts';
import { GANTRY_HALF, GANTRY_OFF, type Normal, ceilingOf, gantrySpots, signList } from '../station/papan.ts';
import { themeOf } from '../station/theme.ts';

const HIJAU = rgb('#3d6a5d'), TUA = rgb('#28463f'), TEBAL = 0.08, JADWAL_Y = 2.44, JADWAL_TINGGI = (GANTRY_HALF * 7) / 16; // letak papan jadwal di boards.ts
interface Muka { readonly x: number; readonly z: number; readonly n: Normal; readonly w: number; readonly y0: number; readonly y1: number; readonly top: number; readonly dalam: readonly [number, number] }
/** Rangka baja hijau di sekeliling papan, dan dua batang ke plafon atau atap. */
function rangka(b: Batch, { x, z, n, w, y0, y1, top, dalam: [d0, d1] }: Muka): void {
  const f = new Frame(x - (n[1] * w) / 2, z + (n[0] * w) / 2, n[1], -n[0]);
  for (const y of [y0 - TEBAL, y1]) f.box(b, -TEBAL, w + TEBAL, y, y + TEBAL, d0, d1, HIJAU, 0.85, true);
  for (const u of [-TEBAL, w]) f.box(b, u, u + TEBAL, y0, y1, d0, d1, HIJAU, 0.85);
  if (top > y1 + 0.1) for (const u of [w * 0.15, w * 0.85]) { f.box(b, u - 0.045, u + 0.045, y1 + TEBAL, top, d0 + 0.02, d1 - 0.02, TUA, 0.85); f.box(b, u - 0.1, u + 0.1, y1 + TEBAL, y1 + TEBAL + 0.05, d0 - 0.02, d1 + 0.02, HIJAU, 0.85); }
}

/** Papan petunjuk: isi, letak, dan ukurannya sama dengan stasiun lain, rangkanya khas Gotokuji. */
export function buatPapan(plan: StationPlan, net: Net): { readonly aula: THREE.Mesh; readonly peron: THREE.Mesh } {
  const pesan = new AtlasOrder(); orderSigns(pesan, plan, themeOf(plan.seed));
  const atlas = pesan.pack(), aula = new Batch(atlas.white), peron = new Batch(atlas.white);
  for (const s of signList(plan, net)) {
    const b = s.hall ? aula : peron; drawSign(b, atlas, s);
    rangka(b, { ...s, n: s.faces[0]!.n, w: s.w + 0.1, y0: s.y - 0.05, y1: s.y + s.h * Math.max(...s.faces.map((f) => f.rows.length)) + 0.05, dalam: [-0.09, 0.09] });
  }
  for (const h of plan.halls) for (const x of gantrySpots(plan, h)) rangka(aula, { x, z: (h.z0 + h.z1) / 2 - GANTRY_OFF - GANTRY_HALF / 2, n: [1, 0], w: GANTRY_HALF + 0.1, y0: JADWAL_Y - 0.07, y1: JADWAL_Y + JADWAL_TINGGI + 0.07, top: ceilingOf(plan), dalam: [-0.12, 0.12] });
  const bahan = bersinar(fadeNear(new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true }), 3.7, 4.3)); // larutnya singkat, supaya tidak ada papan setengah tembus yang bertumpuk tulisan
  return { aula: aula.build(bahan), peron: peron.build(bahan) };
}
