import { describe, expect, test } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { closePlan, stillOpen } from '../src/tokyo/core/tutup.ts';
import { walkIn } from '../src/tokyo/core/walk.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { type ExitSide, HALL_DEPTH, PLATFORM_LENGTH, type Platform, type Rect, type StationPlan } from '../src/tokyo/types.ts';
import { type Mouth, endsOf } from '../src/tokyo/world/station/lorong.ts';
import { type Arrow, type Face, type Normal, type Sign, ceilingOf, faceWidth, signList } from '../src/tokyo/world/station/papan.ts';

const city = createCity(STATIONS, LINES), plans = STATIONS.map((s) => city.plan(s.id));
/** Tiap tangga yang bisa ditutup tanpa memutus stasiunnya. */
const closures = plans.flatMap((plan) => plan.platforms.filter((p) => p.far).flatMap((p) => (['dekat', 'jauh'] as const).map((end) => closePlan(plan, { station: plan.station.id, serviceId: p.service.id, end })))).filter(stillOpen);
const nameOf = (plan: StationPlan): string => `${plan.station.id}${plan.platforms.filter((p) => p.closed).map((p) => ` tutup ${p.service.id} ${p.closed}`).join('')}`;

type Goal = { readonly platform: Platform } | { readonly exit: ExitSide };
const labelOf = (g: Goal): readonly string[] => ('exit' in g ? [`keluar:${g.exit}`] : [`layanan:${g.platform.service.id}`, ...g.platform.tracks.map((t) => `rel:${t.number}`)]);
/** Panah untuk sebuah tujuan di satu muka papan. Papan umum hanya dipakai kalau tujuannya tidak disebut sendiri. */
function read(f: Face | undefined, g: Goal, general: readonly string[] = []): Arrow | null {
  const groups = f?.rows.flat() ?? [], find = (names: readonly string[]) => groups.find((k) => k.arrow !== 'tutup' && k.items.some((i) => names.includes(i)))?.arrow ?? null;
  return find(labelOf(g)) ?? find(general);
}
const faceFor = (s: Sign, dx: number, dz: number): Face | undefined => s.faces.find((f) => f.n[0] === -dx && f.n[1] === -dz);
const platformZ = (p: Platform, s: number): number => (p.wing === 'selatan' ? p.area.z0 + s : p.area.z1 - s);

/** Pejalan yang hanya tahu isi papan: tidak pernah melihat denah untuk memilih arah. */
class Walker {
  meters = 0; steps = 0; readonly plan: StationPlan; readonly signs: readonly Sign[]; readonly mouths: readonly Mouth[]; readonly goal: Goal;
  constructor(plan: StationPlan, signs: readonly Sign[], mouths: readonly Mouth[], goal: Goal) { this.plan = plan; this.signs = signs; this.mouths = mouths; this.goal = goal; }
  private tick(): void { if (++this.steps > 12) throw new Error('berputar-putar'); }

  /** Menyusuri aula ke timur (dir 1) atau barat sampai papan menyuruh turun, atau sampai gerbang. */
  along(hall: Rect, x: number, dir: 1 | -1): void {
    this.tick();
    const n: Normal = [-dir, 0], { goal, plan } = this;
    const marks = this.signs.filter((s) => s.at === 'aula' && s.hall === hall && (s.x - x) * dir > 0.5 && s.faces.some((f) => f.n[0] === n[0] && f.n[0] !== 0)).sort((a, b) => (a.x - b.x) * dir);
    for (const s of marks) {
      const arrow = read(faceFor(s, dir, 0), goal);
      if (s.mouth) { if (arrow === 'kiri' || arrow === 'kanan') { const south = (arrow === 'kanan') === (dir === 1), to = this.mouths.find((m) => m.hall === hall && m.x === s.x && m.isSouth === south); if (!to) throw new Error(`panah ke dinding di ${s.x}`); this.meters += Math.abs(s.x - x); return this.enter(to); } }
      else if (arrow !== 'atas' && !('exit' in goal && this.gatePassed(hall, x, dir, s.x))) throw new Error(`papan melintang di ${s.x} tidak menyebut tujuan`);
    }
    if (!('exit' in goal) || plan.exitHall[goal.exit] !== hall || (goal.exit === 'timur') !== (dir === 1)) throw new Error('aula habis tanpa menemukan tujuan');
    this.meters += Math.abs(plan.gates[goal.exit] - x);
  }
  private gatePassed(hall: Rect, x: number, dir: number, at: number): boolean { const g = 'exit' in this.goal ? this.goal.exit : null; return g !== null && this.plan.exitHall[g] === hall && (this.plan.gates[g] - x) * dir > 0 && (at - this.plan.gates[g]) * dir > 0; }

  /** Baru keluar dari tangga m ke aula. */
  arrive(m: Mouth): void {
    this.tick();
    const cross = this.signs.find((s) => s.at === 'aula' && s.mouth === null ? false : s.at === 'aula' && s.platform === null && same(s.mouth, m)), arrow = read(cross?.faces[0], this.goal);
    if (!arrow) throw new Error(`papan seberang tangga di ${m.x} tidak menyebut tujuan`);
    if (arrow === 'balik') return this.enter(m);
    if (arrow === 'atas') { const to = this.mouths.find((k) => k.hall === m.hall && Math.abs(k.x - m.x) < 2.4 && k.isSouth !== m.isSouth); if (!to) throw new Error('lurus ke dinding'); return this.enter(to); }
    this.along(m.hall, m.x, (arrow === 'kanan') === m.isSouth ? 1 : -1); // keluar dari dinding selatan berarti menghadap utara: timur ada di kanan
  }
  /** Turun atau naik lewat tangga m ke peronnya. */
  enter(m: Mouth): void {
    if (m.isClosed) throw new Error('diarahkan ke tangga yang ditutup');
    this.meters += m.rect.z1 - m.rect.z0;
    if ('platform' in this.goal && this.goal.platform === m.p) return;
    this.onPlatform(m.p, m.isFar ? PLATFORM_LENGTH : 0, m.isFar ? -1 : 1);
  }
  /** Di titik s peron, menghadap ke s yang membesar (dir 1) atau mengecil. */
  onPlatform(p: Platform, s: number, dir: 1 | -1): void {
    this.tick();
    const out = p.wing === 'selatan' ? 1 : -1, at = (k: Sign): number => (k.z - platformZ(p, 0)) * out;
    const next = this.signs.filter((k) => k.at === 'peron' && k.platform === p && !k.faces[0]!.rows.flat().some((g) => g.items[0]!.startsWith('rel')) && (at(k) - s) * dir > 0).sort((a, b) => (at(a) - at(b)) * dir)[0];
    if (!next) return this.onPlatform(p, s, dir === 1 ? -1 : 1);
    const arrow = read(faceFor(next, 0, dir * out), this.goal, ['pindah', 'aula']);
    if (arrow !== 'atas' && arrow !== 'balik') throw new Error(`papan peron di s=${at(next)} tidak menyebut tujuan`);
    const isFar = (arrow === 'atas') === (dir === 1), exit = this.mouths.find((m) => m.p === p && m.isFar === isFar)!;
    const head = this.signs.find((k) => k.at === 'tangga' && same(k.mouth, exit));
    if (exit.isClosed || !read(head?.faces[0], this.goal, ['pindah', 'aula'])) throw new Error(`papan kepala tangga ${isFar ? 'jauh' : 'dekat'} tidak cocok dengan papan peron`);
    this.meters += (isFar ? PLATFORM_LENGTH - s : s) + (p.stair.z1 - p.stair.z0) + HALL_DEPTH / 2;
    this.arrive(exit);
  }
}
const same = (a: Mouth | null, b: Mouth): boolean => a !== null && a.p === b.p && a.isFar === b.isFar;

/** Semua perjalanan di satu stasiun: dari tiap gerbang dan dari tiap titik peron, ke semua peron dan pintu. */
function lost(plan: StationPlan): string[] {
  const signs = signList(plan), mouths = plan.platforms.flatMap((p) => endsOf(plan, p)), exits: ExitSide[] = ['barat', 'timur'], bad: string[] = [];
  const goals: Goal[] = [...plan.platforms.map((platform) => ({ platform })), ...exits.map((exit) => ({ exit }))];
  for (const goal of goals) {
    const run = (from: string, start: Platform | null, go: (w: Walker) => void): void => {
      const w = new Walker(plan, signs, mouths, goal);
      try { go(w); const best = start ? Math.min(...[0, PLATFORM_LENGTH].map((along) => walkIn(plan, start, goal, along).meters)) : 0; if (start && w.meters > best + PLATFORM_LENGTH + HALL_DEPTH * 2) throw new Error(`memutar: ${w.meters} m, terpendek ${best} m`); }
      catch (e) { bad.push(`${from} ke ${labelOf(goal)[0]}: ${(e as Error).message}`); }
    };
    for (const side of exits) if (!('exit' in goal && goal.exit === side)) run(`gerbang ${side}`, null, (w) => w.along(plan.exitHall[side], plan.gates[side] + (side === 'barat' ? 1 : 0), side === 'barat' ? 1 : -1));
    for (const p of plan.platforms) if (!('platform' in goal && goal.platform === p)) for (const s of [2, 34, 68]) for (const dir of [1, -1] as const) run(`${p.service.id} s=${s} arah ${dir}`, p, (w) => w.onPlatform(p, s, dir));
  }
  return bad;
}

/** Setiap panah diperiksa terhadap letak benda yang disebut. */
function wrongArrows(plan: StationPlan): string[] {
  const mouths = plan.platforms.flatMap((p) => endsOf(plan, p)), bad: string[] = [];
  for (const s of signList(plan)) for (const f of s.faces) for (const g of f.rows.flat()) for (const item of g.items) {
    const [kind, id] = item.split(/:(.*)/) as [string, string], [nx, nz] = f.n, place = (x: number, z: number) => ({ ahead: -(x - s.x) * nx - (z - s.z) * nz, right: (x - s.x) * nz - (z - s.z) * nx });
    const p = plan.platforms.find((q) => (kind === 'layanan' ? q.service.id === id : kind === 'rel' && q.tracks.some((t) => String(t.number) === id)));
    const fail = (why: string) => bad.push(`${item} ${g.arrow} di ${s.at} ${s.x},${s.z}: ${why}`);
    if (g.arrow === 'tutup') { if (!s.mouth?.isClosed) fail('tangganya terbuka'); continue; }
    if (kind === 'rel' && s.at === 'peron') { const { right } = place(p!.tracks.find((t) => String(t.number) === id)!.x, s.z); if (g.arrow === 'kiri' ? right > -1 : g.arrow !== 'kanan' || right < 1) fail('sisi rel'); continue; }
    if (kind === 'rel') { if (s.mouth?.p !== p || s.mouth!.isClosed) fail('bukan tangganya'); }
    if (s.hall === null) continue; // papan peron diperiksa oleh pejalan
    // Di aula: panah harus mengarah ke gerbang itu sendiri, atau ke tangga terbuka di aula yang sama.
    const gate = kind === 'keluar' && plan.exitHall[id as ExitSide] === s.hall ? [place(plan.gates[id as ExitSide] + 0.5, s.hall.z0 + 7.5)] : [];
    const targets = gate.length ? gate : mouths.filter((m) => m.hall === s.hall && !m.isClosed && (kind === 'keluar' || m.p === p || !mouths.some((k) => k.p === p && k.hall === s.hall && !k.isClosed))).map((m) => place(m.x, m.z));
    const ok = targets.some(({ ahead, right }) => ({ kiri: right < -1, kanan: right > 1, atas: ahead > 0.3, balik: ahead < -0.3, bawah: Math.abs(right) < 1 && Math.abs(ahead) < 1, tutup: false })[g.arrow]);
    if (!ok) fail('tidak ada tujuan di arah itu');
  }
  return bad;
}

function misplaced(plan: StationPlan): string[] {
  const bad: string[] = [], roof = ceilingOf(plan);
  const boxes = signList(plan).filter((s) => s.at !== 'pagar').map((s) => { const w = s.w / 2, across = s.faces[0]!.n[0] !== 0; return { s, x0: s.x - (across ? 0.05 : w), x1: s.x + (across ? 0.05 : w), z0: s.z - (across ? w : 0.05), z1: s.z + (across ? w : 0.05), y1: s.y + s.h * Math.max(...s.faces.map((f) => f.rows.length)) }; });
  for (const [i, a] of boxes.entries()) {
    const { s } = a, at = `${s.at} ${s.x},${s.z}`;
    if (s.hall && (a.y1 > roof - 0.04 || a.z0 < s.hall.z0 || a.z1 > s.hall.z1)) bad.push(`${at} keluar dari aula (${a.y1})`);
    if (!s.hall && (a.y1 > s.platform!.y + 3.95 || a.x0 < s.platform!.area.x0 || a.x1 > s.platform!.area.x1)) bad.push(`${at} keluar dari peron`);
    if (s.h < 0.36) bad.push(`${at} terlalu kecil: ${s.h}`);
    for (const f of s.faces) if (faceWidth(f, s.h) > s.w + 1e-6) bad.push(`${at} tidak muat`);
    for (const b of boxes.slice(i + 1)) if (a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1 && s.y < b.y1 && b.s.y < a.y1) bad.push(`${at} menembus ${b.s.at} ${b.s.x},${b.s.z}`);
  }
  return bad;
}

describe.each(plans.map((plan) => [plan.station.id, plan] as const))('papan %s', (_, plan) => {
  const signs = signList(plan);
  test('setiap panah menunjuk ke tempat yang disebut', () => { expect(wrongArrows(plan)).toEqual([]); });
  test('dengan membaca papan saja, dari gerbang dan peron mana pun semua peron dan pintu ketemu tanpa memutar', () => { expect(lost(plan)).toEqual([]); });
  test('papan muat, terbaca, dan tidak saling menembus', () => { expect(misplaced(plan)).toEqual([]); });
  test('di tiap mulut tangga kedua rel disebut dari timur, barat, dan depan, urut seperti letaknya', () => {
    for (const m of plan.platforms.flatMap((p) => endsOf(plan, p))) {
      const near = signs.filter((s) => s.at === 'aula' && s.platform && same(s.mouth, m)), items = (nx: number, nz: number) => near.flatMap((s) => s.faces).filter((f) => f.n[0] === nx && f.n[1] === nz).flatMap((f) => f.rows.flat().flatMap((g) => g.items));
      for (const [nx, nz] of [[-1, 0], [1, 0], [0, m.isSouth ? -1 : 1]] as const) expect(items(nx, nz)).toEqual(expect.arrayContaining(m.p.tracks.map((t) => `rel:${t.number}`)));
      const xs = items(0, m.isSouth ? -1 : 1).map((i) => m.p.tracks.find((t) => `rel:${t.number}` === i)!.x);
      expect((xs[1]! - xs[0]!) * (m.isSouth ? -1 : 1)).toBeGreaterThan(0); // menghadap selatan, barat ada di kanan
    }
  });
});

describe('tangga ditutup', () => {
  test('ada penutupan di setiap stasiun yang punya aula ujung dengan dua peron atau lebih', () => { expect(new Set(closures.map((p) => p.station.id)).size).toBeGreaterThan(15); });
  test.each(closures.map((plan) => [nameOf(plan), plan] as const))('%s: papan benar, jalan lain ketemu, tangga itu disilang', (_, plan) => {
    expect(wrongArrows(plan)).toEqual([]); expect(lost(plan)).toEqual([]); expect(misplaced(plan)).toEqual([]);
    const own = signList(plan).filter((s) => s.mouth?.isClosed && s.platform);
    expect(own.filter((s) => s.at === 'pagar')).toHaveLength(2);
    for (const s of own) for (const f of s.faces) expect(f.rows.flat().some((g) => g.arrow === 'tutup')).toBe(true);
  });
});
