import { drawSign, type HallKit, type HallLayers } from './kit.ts';

export function buildHallSigns(L: HallLayers, k: HallKit): void {
  for (const s of k.room.signs) drawSign(L.signs, k.atlas, s);
}
