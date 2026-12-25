import { type City, DWELL, callOf } from '../core/city.ts';

export interface MapTrain { readonly lineId: string; readonly from: string; readonly to: string; readonly t: number }

/** Posisi semua kereta di kota pada satu waktu, untuk peta 3D. */
export function trainsNow(city: City, time: number): MapTrain[] {
  return city.ways.flatMap((way) => {
    const { headway } = way.service, length = way.at.at(-1)!, last = Math.floor((time - way.phase) / headway), found: MapTrain[] = [];
    for (let run = last; way.phase + run * headway > time - length; run--) {
      const since = time - way.phase - run * headway;
      if (since < 0 || !callOf(way, run, 0)) continue;
      const i = way.at.findIndex((a, k) => since >= a && since < (way.at[k + 1] ?? -1));
      if (i < 0) continue;
      const hop = way.at[i + 1]! - way.at[i]! - DWELL;
      found.push({ lineId: way.service.line.id, from: way.stops[i]!, to: way.stops[i + 1]!, t: Math.min(1, (since - way.at[i]!) / hop) });
    }
    return found;
  });
}
