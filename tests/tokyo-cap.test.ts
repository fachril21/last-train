import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/tokyo/core/rng.ts';
import { STATIONS } from '../src/tokyo/data/tokyo.ts';
import { MOTIF } from '../src/tokyo/ui/cap-motif.ts';
import { rancang } from '../src/tokyo/ui/cap.ts';

describe('rancangan cap', () => {
  it('ada 260 stasiun', () => expect(STATIONS).toHaveLength(260));

  it('tetap untuk satu stasiun', () => {
    for (const st of STATIONS) expect(rancang({ ...st })).toEqual(rancang(st));
  });

  it('sah untuk semua stasiun', () => {
    for (const st of STATIONS) {
      const r = rancang(st), goresan = MOTIF[r.motif](mulberry32(1));
      expect(goresan.length, st.id).toBeGreaterThan(0);
      for (const [jenis, d] of goresan) {
        expect('TKGL', st.id).toContain(jenis);
        expect(d, st.id).not.toMatch(/NaN|undefined|Infinity/);
      }
      expect([r.bingkai, r.langit, r.tinta].every(Boolean), st.id).toBe(true);
      expect(['pita', 'tegak', 'malam'], st.id).toContain(r.tata);
      if (r.tata === 'tegak') expect([...st.kanji].length, st.id).toBeLessThanOrEqual(4);
      expect(Math.abs(r.miring), st.id).toBeLessThanOrEqual(11);
      expect(r.geser.every(Number.isFinite), st.id).toBe(true);
    }
  });
});
