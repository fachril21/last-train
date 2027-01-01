import type * as THREE from 'three';
import type { StationId, StationPlan } from '../types.ts';
import type { City } from '../core/city.ts';
import { type Crowd, createCrowd } from '../people/index.ts';
import { createSurroundings } from '../world/city/index.ts';
import type { Gotokuji } from '../world/gotokuji/index.ts';
import { type StationView, createStationView } from '../world/station/index.ts';

type Surroundings = ReturnType<typeof createSurroundings>;
export interface Place { readonly id: StationId; readonly full: boolean; readonly plan: StationPlan; readonly view: StationView; readonly around: Surroundings; readonly crowd: Crowd; readonly toon: Gotokuji | null }
export const TOON_STATION: StationId = 'gotokuji';

const MAX_CROWD = 240;

/** Jumlah orang: ramai di jam berangkat dan pulang kerja, sepi larut malam. */
export function crowdAt(base: number, time: number): number {
  const h = (time / 3600) % 24, peak = (at: number, w: number) => Math.exp(-(((h - at) / w) ** 2));
  const day = h < 5 ? 0.12 : h > 22 ? 0.3 : 0.45;
  return Math.min(1, base * (day + 0.6 * peak(8.2, 1.1) + 0.5 * peak(18.4, 1.6)) + 0.04);
}

/** Hanya peron yang dilewati: cukup untuk stasiun yang cuma dilalui dari dalam kereta. */
function passingPlan(plan: StationPlan, wayId: string | null): StationPlan {
  const platforms = plan.platforms.filter((p) => p.tracks.some((t) => t.id === wayId));
  const inside = (x: number, z: number) => platforms.some(({ area: a }) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1);
  return { ...plan, platforms, props: plan.props.filter((q) => q.y !== 0 && inside(q.rect.x0, q.rect.z0) && inside(q.rect.x1, q.rect.z1)) };
}

/** Membangun stasiun sedikit demi sedikit, satu bagian per panggilan, supaya kereta yang melaju tidak tersendat. */
export class PlaceBuilder {
  private readonly toon: Gotokuji | null; // stasiun yang sudah jadi sejak awal: tinggal orangnya
  private view: StationView | null = null;
  private around: Surroundings | null = null;
  private crowd: Crowd | null = null;

  constructor(private readonly city: City, readonly id: StationId, readonly full: boolean, private readonly time: number, private readonly wayId: string | null, toon: Gotokuji | null = null, private readonly orang = 1) { this.toon = id === TOON_STATION ? toon : null; }

  /** true kalau semua bagian sudah jadi. */
  step(): boolean {
    const plan = this.city.plan(this.id), { toon } = this, shown = this.full || toon ? plan : passingPlan(plan, this.wayId);
    if (!this.view) this.view = toon?.view ?? createStationView(shown, { time: this.time });
    else if (!this.around) this.around = toon?.around ?? createSurroundings(plan, { time: this.time });
    else if (!this.crowd) this.crowd = (toon?.crowd ?? createCrowd)(shown, { count: Math.round((crowdAt(plan.station.crowd, this.time) * MAX_CROWD * (toon ? this.orang : 1) * (1 + shown.platforms.length)) / (1 + plan.platforms.length)), seed: plan.seed });
    return this.crowd !== null;
  }

  finish(): Place {
    while (!this.step()) { /* lanjut sampai jadi */ }
    return { id: this.id, full: this.full || this.toon !== null, plan: this.city.plan(this.id), view: this.view!, around: this.around!, crowd: this.crowd!, toon: this.toon };
  }

  dispose(): void { for (const part of [this.view, this.around, this.crowd]) part?.dispose(); }
}

export const partsOf = (p: Place): { readonly group: THREE.Object3D; dispose(): void }[] => [p.view, p.around, p.crowd];
