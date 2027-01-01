import type { Prop, Rect, StationPlan } from '../../types.ts';
import { type Run, wallRuns } from '../station/hall.ts';
import { type Kit, roomOf } from '../station/kit.ts';
import { netOf } from '../station/lorong.ts';
import { gantrySpots } from '../station/papan.ts';

/** Tata letak aula tanpa gambar, supaya bisa diuji terhadap denah. Sumbu benda: +z = arah hadap, w = lebar, d = dalam. */
export interface Letak { readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number }
const PUTAR = { selatan: 0, utara: Math.PI, timur: Math.PI / 2, barat: -Math.PI / 2 } as const;
export function letakProp(p: Prop): Letak {
  const { x0, x1, z0, z1 } = p.rect, melintang = p.facing === 'timur' || p.facing === 'barat';
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: PUTAR[p.facing], w: melintang ? z1 - z0 : x1 - x0, d: melintang ? x1 - x0 : z1 - z0 };
}
export function kotakLetak(l: Letak): Rect {
  const c = Math.abs(Math.cos(l.ry)), s = Math.abs(Math.sin(l.ry)), a = (l.w * c + l.d * s) / 2, b = (l.w * s + l.d * c) / 2;
  return { x0: l.x - a, x1: l.x + a, z0: l.z - b, z1: l.z + b };
}

/** Sel di baris gerbang: di antara dua bukaan berdiri mesin, sisanya sampai dinding menjadi kotak tanaman. */
export interface BarisGerbang { readonly x: number; readonly mesin: readonly number[]; readonly tanaman: readonly (readonly [number, number])[] }
export function barisGerbang(plan: StationPlan, sisi: 'barat' | 'timur'): BarisGerbang {
  const x = plan.gates[sisi], z = plan.props.filter((p) => p.kind === 'gerbang' && p.rect.x0 === x).map((p) => p.rect.z0).sort((a, b) => a - b);
  const mesin = z.filter((k) => !z.includes(k - 1) || k === 2).filter((k) => k > 0 && k < plan.hall.z1 - 1), sisa = z.filter((k) => !mesin.includes(k)), tanaman: [number, number][] = [];
  for (const k of sisa) { const akhir = tanaman.at(-1); if (akhir?.[1] === k) akhir[1] = k + 1; else tanaman.push([k, k + 1]); }
  return { x, mesin, tanaman };
}

/** Bidang dinding dari denah: bukaan tangga, dinding padat di belakang benda, dan bidang bebas. */
export function bidangDinding(plan: StationPlan, selatan: boolean): Run[] {
  const kit = { plan, signs: [], mouths: [...netOf(plan).mouths.values()].flat() };
  return wallRuns(roomOf(kit as unknown as Kit, plan.hall), selatan);
}
/** Bidang bebas dibagi menjadi petak selebar 2 sampai 3 meter. */
export function petakDinding(r: Run): [number, number][] {
  const n = Math.max(1, Math.round((r.x1 - r.x0) / 2.4)), s = (r.x1 - r.x0) / n;
  return Array.from({ length: n }, (_, i) => [r.x0 + i * s, r.x0 + (i + 1) * s]);
}
/** Papan melintang di denah ini tepat di sumbu pilar timur, jadi pilarnya berhenti di bawah papan. */
export const dilewatiPapan = (plan: StationPlan, l: Letak): boolean => gantrySpots(plan, plan.hall).some((x) => Math.abs(x - l.x) < l.w / 2);
