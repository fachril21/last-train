import { describe, expect, it } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { barisGerbang, bidangDinding, dilewatiPapan, kotakLetak, letakProp, petakDinding } from '../src/tokyo/world/gotokuji/aula-denah.ts';

const plan = createCity(STATIONS, LINES).plan('gotokuji'), props = plan.props.filter((p) => p.y === 0);

describe('tata letak aula Gotokuji', () => {
  it('tiap benda memenuhi kotaknya di denah, ke mana pun menghadap', () => {
    for (const p of props) for (const facing of ['utara', 'selatan', 'timur', 'barat'] as const) {
      const k = kotakLetak(letakProp({ ...p, facing }));
      for (const s of ['x0', 'x1', 'z0', 'z1'] as const) expect(k[s]).toBeCloseTo(p.rect[s]);
    }
  });
  it('mesin dan bak tanaman menutup semua sel gerbang, dan tidak satu pun bukaan', () => {
    for (const sisi of ['barat', 'timur'] as const) {
      const b = barisGerbang(plan, sisi), sel = [...b.mesin, ...b.tanaman.flatMap(([a, c]) => Array.from({ length: c - a }, (_, i) => a + i))].sort((x, y) => x - y);
      expect(sel).toEqual(props.filter((p) => p.kind === 'gerbang' && p.rect.x0 === b.x).map((p) => p.rect.z0).sort((x, y) => x - y));
      expect(b.mesin).toEqual([2, 4, 6, 8, 10, 12]);
    }
  });
  it('hanya pilar timur yang dipendekkan karena dilewati papan', () => {
    expect(props.filter((p) => p.kind === 'pilar' && dilewatiPapan(plan, letakProp(p))).map((p) => p.rect.x0)).toEqual([30, 30]);
  });
  it('dinding menutup seluruh panjang aula dan hanya terbuka di tangga', () => {
    for (const selatan of [true, false]) {
      const r = bidangDinding(plan, selatan);
      expect(r[0]!.x0).toBe(0); expect(r.at(-1)!.x1).toBe(plan.hall.x1);
      r.forEach((k, i) => { if (i) expect(k.x0).toBe(r[i - 1]!.x1); });
      expect(r.filter((k) => k.kind === 'tangga').map((k) => [k.x0, k.x1])).toEqual(selatan ? [] : [[plan.platforms[0]!.stair.x0, plan.platforms[0]!.stair.x1]]);
      for (const k of r) { const p = petakDinding(k); expect(p[0]![0]).toBe(k.x0); expect(p.at(-1)![1]).toBeCloseTo(k.x1); }
    }
  });
});
