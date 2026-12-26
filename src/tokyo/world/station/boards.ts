import * as THREE from 'three';
import { ARRIVALS_ONLY } from '../../core/plan.ts';
import { HALL_DEPTH, type Platform, type Rect, type StationPlan, type Track } from '../../types.ts';
import type { DepartureRow } from './index.ts';
import { fill, makeCanvas, ring, text, toTexture, type Ctx } from './atlas.ts';
import { Batch, Frame, type UV } from './batch.ts';
import { DARK, STEEL } from './kit.ts';
import { fadeNear } from './materials.ts';
import type { Mouth, Net } from './lorong.ts';
import { GANTRY_HALF, GANTRY_OFF, type Normal, ceilingOf, gantrySpots } from './papan.ts';
import { clockSpots } from './platform-detail.ts';
import { span } from './tracks.ts';

const W = 1024, ROW = 56, ROWS = 7, PAGE = ROW * (ROWS + 1), CELL_W = 512, BW = GANTRY_HALF, BH = (BW * PAGE) / W;
const AMBER = '#ffb347', GREEN = '#6dffb0', WHITE = '#f3f6ff', BLACK = '#0a0d14';

export interface Boards { /** Satu mesh per aula, urut plan.halls, dalam koordinat dunia. */ readonly halls: readonly THREE.Mesh[]; readonly platforms: Readonly<Record<Platform['wing'], THREE.Mesh>>; setTime(time: number): void; setRows(rows: readonly DepartureRow[]): void; dispose(): void }

/** Papan keberangkatan fisik. Satu kanvas untuk semua; digambar ulang hanya bila isinya berubah. */
export function createBoards(plan: StationPlan, net: Net): Boards {
  const tracks = plan.platforms.flatMap((p) => p.tracks), cells = tracks.length + 1, height = PAGE * 2 + Math.ceil(cells / 2) * ROW;
  const { canvas, ctx } = makeCanvas(W, height), texture = toTexture(canvas), material = fadeNear(new THREE.MeshBasicMaterial({ map: texture, vertexColors: true }), 3, 5.2);
  const uv = (x: number, y: number, w: number, h: number): UV => [x / W, 1 - (y + h) / height, (x + w) / W, 1 - y / height];
  const cellAt = (i: number): readonly [number, number] => [(i % 2) * CELL_W, PAGE * 2 + Math.floor(i / 2) * ROW];
  let clock = '', key = '', rows: readonly DepartureRow[] = [];
  const paintHead = (page: number) => drawHead(ctx, page * PAGE, page, clock);
  const paintClock = () => { const [x, y] = cellAt(tracks.length); fill(ctx, BLACK, x, y, CELL_W, ROW); text(ctx, clock, x + 84, y + 30, 54, GREEN, { align: 'center', weight: 800 }); };
  const paintRows = () => {
    for (const page of [0, 1]) for (let i = 0; i < ROWS; i++) drawRow(ctx, page * PAGE + (i + 1) * ROW, i, rows[page * ROWS + i]);
    tracks.forEach((t, i) => { const [x, y] = cellAt(i); drawCell(ctx, x, y, t, rows.find((r) => r.trackNumber === t.number), key !== ''); });
  };
  const white = uv(1, 1, 1, 1), low = { selatan: new Batch(white), utara: new Batch(white) }; // piksel putih di sudut kepala papan
  // Papan pertama dari tiap pintu memuat kereta terdekat; papan di tengah bergantian dengan lanjutannya.
  const halls = plan.halls.map((h) => {
    const b = new Batch(white), spots = gantrySpots(plan, h);
    spots.forEach((x, i) => hallBoard(b, h, x, ceilingOf(plan), uv(0, tracks.length > ROWS && i % 2 && i < spots.length - 1 ? PAGE : 0, W, PAGE)));
    for (const m of net.mouths.get(h)!) if (!m.isClosed) for (const i of [0, 1] as const) stairBoard(b, m, i, cellUv(tracks.indexOf(m.p.tracks[i])));
    return b;
  });
  for (const p of plan.platforms) p.tracks.forEach((t) => { for (const s of [8, 30, 54]) cellBoard(low[p.wing], (p.area.x0 + p.area.x1) / 2 + t.side * 1.9, span(p, s, s)[0], p.y, cellUv(tracks.indexOf(t))); });
  function cellUv(i: number): UV { const [x, y] = cellAt(i); return uv(x, y, CELL_W, ROW); }
  const [ux, uy] = cellAt(tracks.length);
  for (const p of plan.platforms) for (const c of clockSpots(p)) for (const n of [[0, 1], [0, -1]] as const) face(low[p.wing], c.x, c.z, n, p.y + 2.68, 1.14, 0.35, uv(ux, uy, 168, ROW), 0.085);
  for (const page of [0, 1]) paintHead(page);
  paintClock(); paintRows();
  return {
    halls: halls.map((b) => b.build(material)), platforms: { selatan: low.selatan.build(material), utara: low.utara.build(material) },
    setTime(time) {
      const m = Math.floor(time / 60), next = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      if (next === clock) return;
      clock = next; paintHead(0); paintHead(1); paintClock(); texture.needsUpdate = true;
    },
    setRows(next) {
      const k = JSON.stringify(next);
      if (k === key) return;
      key = k; rows = [...next]; paintRows(); texture.needsUpdate = true;
    },
    dispose() { texture.dispose(); material.dispose(); for (const m of [...this.halls, ...Object.values(this.platforms)]) m.geometry.dispose(); },
  };
}

function face(b: Batch, cx: number, cz: number, n: Normal, y0: number, w: number, h: number, uv: UV, off: number): void {
  new Frame(cx - (n[1] * w) / 2 + n[0] * off, cz + (n[0] * w) / 2 + n[1] * off, n[1], -n[0]).panel(b, 0, w, y0, y0 + h, 0, uv, [1.1, 1.1, 1.1]);
}
function hallBoard(b: Batch, hall: Rect, x: number, ceiling: number, uv: UV): void {
  const y0 = 2.44, z = hall.z0 + HALL_DEPTH / 2 - GANTRY_OFF - BW / 2;
  for (const n of [[1, 0], [-1, 0]] as const) face(b, x, z, n, y0, BW, BH, uv, 0.09);
  const f = new Frame(x + 0.085, z + BW / 2 + 0.05, 0, -1), w = BW + 0.1;
  f.box(b, 0, w, y0 - 0.07, y0, 0, 0.17, [0.12, 0.15, 0.24], 1, true); f.box(b, 0, w, y0 + BH, y0 + BH + 0.07, 0, 0.17, [0.12, 0.15, 0.24], 1);
  for (const u of [0.6, w - 0.68]) f.box(b, u, u + 0.08, y0 + BH, ceiling, 0.05, 0.12, STEEL);
}
/** Kereta berikutnya untuk tiap rel, tepat di bawah papan kepala tangga dan di sisi yang sama. */
function stairBoard(b: Batch, m: Mouth, i: 0 | 1, uv: UV): void {
  const { isSouth } = m, z = m.z + (isSouth ? -0.45 : 0.45), x = m.x + (i ? 1.66 : -1.66), y = 3.3;
  b.box(x - 1.64, x + 1.64, y - 0.04, y + 0.39, z - 0.05, z + 0.05, DARK, 1, true);
  face(b, x, z, [0, isSouth ? -1 : 1], y, 3.2, 0.35, uv, 0.06);
}
function cellBoard(b: Batch, x: number, z: number, Y: number, uv: UV): void {
  for (const n of [[0, 1], [0, -1]] as const) face(b, x, z, n, Y + 2.7, 3.2, 0.35, uv, 0.07);
  b.box(x - 1.64, x + 1.64, Y + 2.64, Y + 3.11, z - 0.06, z + 0.06, DARK, 1, true);
  for (const s of [-1.2, 1.2]) b.box(x + s - 0.02, x + s + 0.02, Y + 3.1, Y + 3.5, z - 0.02, z + 0.02, STEEL);
}

function drawHead(c: Ctx, y: number, page: number, clock: string): void {
  fill(c, '#1d2f63', 0, y, W, ROW); fill(c, '#ffffff', 0, y, 3, 3);
  text(c, page ? '発車案内  Keberangkatan berikutnya' : '発車案内  Keberangkatan', 20, y + 30, 32, WHITE);
  text(c, clock, W - 18, y + 30, 42, GREEN, { align: 'right', weight: 800 });
}
function drawRow(c: Ctx, y: number, i: number, r: DepartureRow | undefined): void {
  fill(c, i % 2 ? '#0f1420' : BLACK, 0, y, W, ROW);
  if (!r) return;
  text(c, r.time, 18, y + 30, 40, AMBER, { weight: 800 });
  ring(c, r.letter, r.color, 176, y + 28, 23);
  fill(c, r.kind === 'cepat' ? '#c93426' : '#27488f', 214, y + 12, 92, 32, 5); text(c, r.kind === 'cepat' ? 'CEPAT' : 'LOKAL', 260, y + 29, 22, WHITE, { align: 'center' });
  text(c, `ke ${r.toward}`, 322, y + 30, 35, WHITE, { max: 410 });
  fill(c, '#f3f6ff', 748, y + 8, 52, 40, 6); text(c, String(r.trackNumber), 774, y + 30, 34, BLACK, { align: 'center', weight: 800 });
  text(c, r.note, W - 14, y + 30, 25, GREEN, { align: 'right', max: 200 });
}
function drawCell(c: Ctx, x: number, y: number, t: Track, r: DepartureRow | undefined, isKnown: boolean): void {
  fill(c, BLACK, x, y, CELL_W, ROW); text(c, String(t.number), x + 26, y + 30, 38, WHITE, { align: 'center', weight: 800 });
  if (!r) {
    const note = t.toward === ARRIVALS_ONLY ? '到着専用  Khusus kedatangan' : isKnown ? '運転終了  Habis malam ini' : '';
    text(c, note, x + 60, y + 30, 26, AMBER, { max: 430 });
    return;
  }
  text(c, r.time, x + 54, y + 30, 36, AMBER, { weight: 800 });
  text(c, `ke ${r.toward}`, x + 160, y + 30, 30, WHITE, { max: 218 });
  text(c, r.note || (r.kind === 'cepat' ? 'Cepat' : 'Lokal'), x + CELL_W - 10, y + 30, 22, GREEN, { align: 'right', max: 118 });
}
