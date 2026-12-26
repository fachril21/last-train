import { drawSign, type HallLayers, type Kit } from './kit.ts';

export function buildHallSigns(L: HallLayers, k: Kit): void {
  for (const s of k.signs) if (s.at === 'aula') drawSign(L.signs, k.atlas, s);
}
