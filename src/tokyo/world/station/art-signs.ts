import { ARRIVALS_ONLY } from '../../core/plan.ts';
import { STATIONS } from '../../data/tokyo.ts';
import type { ExitSide, Kind, Platform, StationPlan, Track } from '../../types.ts';
import { fill, ring, text, type AtlasOrder, type Ctx } from './atlas.ts';
import type { Arrow } from './papan.ts';
import type { Theme } from './theme.ts';

export const NAVY = '#10182e', EXIT_YELLOW = '#f7c61b';
export const EXIT_KANJI: Readonly<Record<ExitSide, string>> = { barat: '西口', timur: '東口' };
const ANGLE: Readonly<Record<Exclude<Arrow, 'balik' | 'tutup'>, number>> = { atas: 0, kanan: Math.PI / 2, bawah: Math.PI, kiri: -Math.PI / 2 };

const KANJI = new Map(STATIONS.map((s) => [s.name, s.kanji]));
const isArrival = (t: Track): boolean => t.toward === ARRIVALS_ONLY;
/** 'Shibuya · Shinagawa' menjadi '渋谷・品川方面'. */
const towardKanji = (t: Track): string => `${t.toward.split(' · ').map((n) => KANJI.get(n) ?? n).join('・')}方面`;

function drawNumber(c: Ctx, n: number, x: number, y: number, w: number): void {
  fill(c, '#ffffff', x, y, w, 78, 10); text(c, String(n), x + w / 2, y + 41, n > 9 ? w * 0.76 : w * 0.95, NAVY, { align: 'center', weight: 800 });
}
function drawKind(c: Ctx, kind: Kind, x: number, y: number, w: number, h: number): void {
  const isFast = kind === 'cepat';
  fill(c, isFast ? '#d63a26' : '#3560bd', x, y, w, h, 6);
  text(c, isFast ? '快速' : '各停', x + w / 2, y + h * 0.36, h * 0.4, '#ffffff', { align: 'center', max: w - 8, weight: 800 });
  text(c, isFast ? 'CEPAT' : 'LOKAL', x + w / 2, y + h * 0.77, h * 0.27, '#ffffff', { align: 'center', max: w - 8 });
}
function drawTrack(c: Ctx, w: number, h: number, t: Track): void {
  const { line, kind } = t.service;
  fill(c, NAVY, 0, 0, w, h); fill(c, line.color, 0, h - 9, w, 9);
  drawNumber(c, t.number, 12, 12, 78); ring(c, line.letter, line.color, 142, 51, 39);
  text(c, isArrival(t) ? 'Khusus kedatangan' : `ke ${t.toward}`, 194, 32, 43, isArrival(t) ? '#ffcf5c' : '#ffffff', { max: w - 206 });
  text(c, isArrival(t) ? '到着専用・乗車できません' : towardKanji(t), 194, 66, 23, '#ffffff', { max: w - 292 });
  text(c, line.name, 194, 90, 20, '#b9c4e4', { weight: 600, max: w - 292 });
  drawKind(c, kind, w - 86, 54, 76, 46);
}
/** Kepingan ringkas untuk papan arah: dua nomor peron, huruf jalur, jenis. */
function drawService(c: Ctx, w: number, h: number, p: Platform): void {
  const { line, kind } = p.service;
  fill(c, NAVY, 0, 0, w, h); fill(c, line.color, 0, h - 11, w - 6, 11);
  p.tracks.forEach((t, i) => drawNumber(c, t.number, 8 + i * 66, 11, 62));
  ring(c, line.letter, line.color, 180, 50, 38); drawKind(c, kind, 222, 13, 60, 74);
}

function drawArrow(c: Ctx, s: number, dir: Arrow, bg: string, fg: string): void {
  fill(c, bg, 0, 0, s, s);
  if (dir === 'balik') { drawTurn(c, s, fg); return; }
  if (dir === 'tutup') { drawCross(c, s); return; }
  c.translate(s / 2, s / 2); c.rotate(ANGLE[dir]); c.fillStyle = fg;
  c.beginPath(); c.moveTo(0, -s * 0.36); c.lineTo(s * 0.32, -s * 0.02); c.lineTo(s * 0.12, -s * 0.02); c.lineTo(s * 0.12, s * 0.35);
  c.lineTo(-s * 0.12, s * 0.35); c.lineTo(-s * 0.12, -s * 0.02); c.lineTo(-s * 0.32, -s * 0.02); c.closePath(); c.fill();
}
/** Silang merah: tangga ini ditutup. */
function drawCross(c: Ctx, s: number): void {
  c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, 7); c.fillStyle = '#ffffff'; c.fill();
  c.strokeStyle = '#d8231c'; c.lineWidth = s * 0.16; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.32, s * 0.32); c.lineTo(s * 0.68, s * 0.68); c.moveTo(s * 0.68, s * 0.32); c.lineTo(s * 0.32, s * 0.68); c.stroke();
}
/** Putar balik: tangganya di belakang pembaca. */
function drawTurn(c: Ctx, s: number, fg: string): void {
  c.strokeStyle = c.fillStyle = fg; c.lineWidth = s * 0.15;
  c.beginPath(); c.moveTo(s * 0.72, s * 0.84); c.lineTo(s * 0.72, s * 0.4); c.arc(s * 0.52, s * 0.4, s * 0.2, 0, Math.PI, true); c.lineTo(s * 0.32, s * 0.56); c.stroke();
  c.beginPath(); c.moveTo(s * 0.32, s * 0.86); c.lineTo(s * 0.1, s * 0.54); c.lineTo(s * 0.54, s * 0.54); c.closePath(); c.fill();
}

/** Nama pintu asli dibaca paling besar; mata angin tetap ada karena itulah yang disebut HP. */
function drawExit(c: Ctx, w: number, h: number, side: ExitSide, name: string): void {
  const plain = side === 'barat' ? 'Barat' : 'Timur', isNamed = name !== plain;
  fill(c, EXIT_YELLOW, 0, 0, w, h); fill(c, '#1a1a1a', 0, h - 7, w, 7);
  text(c, EXIT_KANJI[side], 14, h / 2 - 2, 66, '#15130c', { weight: 800 });
  text(c, isNamed ? name : `Pintu ${plain}`, 164, 40, 47, '#15130c', { max: w - 176, weight: 800 });
  text(c, isNamed ? `出口  Pintu ${plain}` : side === 'barat' ? '出口  West Exit' : '出口  East Exit', 166, 83, 25, '#4a3f12', { max: w - 176 });
}

/** side: sisi pembaca. Kereta arah 1 melaju ke selatan, jadi dari timur ia pergi ke kiri. null: tanpa panah, untuk dinding. */
function drawPlate(c: Ctx, w: number, h: number, p: Platform, plan: StationPlan, side: 'timur' | 'barat' | null): void {
  const { line } = p.service, [south, north] = p.tracks, [left, right] = side === 'timur' ? [south, north] : [north, south];
  fill(c, '#fbfaf5', 0, 0, w, h);
  text(c, plan.station.kanji, w / 2, 32, 42, '#141b30', { align: 'center', max: w * 0.6, weight: 800 });
  text(c, plan.station.name, w / 2, 70, 25, '#3a4460', { align: 'center', max: w * 0.6 });
  fill(c, line.color, 0, 88, w, 22);
  fill(c, '#ffffff', w / 2 - 13, 88, 26, 22);
  ring(c, line.letter, line.color, 40, 44, 28);
  if (side === null) return;
  if (!isArrival(left)) text(c, `◀ ${left.toward}`, 10, 121, 17, '#3a4460', { max: w * 0.45 });
  if (!isArrival(right)) text(c, `${right.toward} ▶`, w - 10, 121, 17, '#3a4460', { align: 'right', max: w * 0.45 });
}

function drawStationName(c: Ctx, w: number, h: number, plan: StationPlan, t: Theme): void {
  fill(c, t.accentDeep, 0, 0, w, h); fill(c, t.accent, 0, h - 14, w, 14);
  text(c, plan.station.kanji, w / 2, h * 0.38, h * 0.52, '#ffffff', { align: 'center', max: w - 40, weight: 800 });
  text(c, `STASIUN ${plan.station.name.toUpperCase()}`, w / 2, h * 0.78, h * 0.17, '#f3ead2', { align: 'center', max: w - 40 });
}

function drawStairMark(c: Ctx, s: number, p: Platform): void {
  const { line } = p.service;
  c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 2, 0, 7); c.fillStyle = line.color; c.fill();
  c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 16, 0, 7); c.fillStyle = '#f6f3ea'; c.fill();
  ring(c, line.letter, line.color, s / 2, s * 0.33, s * 0.17);
  text(c, p.tracks.map((t) => t.number).join(' · '), s / 2, s * 0.68, s * 0.27, NAVY, { align: 'center', max: s * 0.7, weight: 800 });
}

function drawDoorMark(c: Ctx, w: number, h: number, car: number, color: string): void {
  fill(c, '#f4f1e6', 0, 0, w, h); fill(c, color, 0, 0, w, 12);
  text(c, `${car}`, w * 0.36, h * 0.56, h * 0.72, NAVY, { align: 'center', weight: 800 });
  text(c, '号車', w * 0.74, h * 0.45, h * 0.27, NAVY, { align: 'center' });
  text(c, 'gerbong', w * 0.74, h * 0.76, h * 0.17, '#4a5576', { align: 'center', max: w * 0.45 });
}

export function orderSigns(o: AtlasOrder, plan: StationPlan, t: Theme): void {
  for (const p of plan.platforms) {
    for (const track of p.tracks) o.add(`rel:${track.number}`, 560, 112, (c, w, h) => drawTrack(c, w, h, track));
    const id = p.service.id, color = p.service.line.color;
    o.add(`layanan:${id}`, 291, 112, (c, w, h) => drawService(c, w, h, p));
    for (const side of ['timur', 'barat', null] as const) o.add(side ? `nama:${id}:${side}` : `nama:${id}`, 448, 132, (c, w, h) => drawPlate(c, w, h, p, plan, side));
    o.add(`tangga:${id}`, 192, 192, (c, w) => drawStairMark(c, w, p));
    for (let car = 1; car <= 4; car++) o.add(`gerbong:${color}:${car}`, 112, 80, (c, w, h) => drawDoorMark(c, w, h, car, color));
  }
  for (const a of ['kiri', 'kanan', 'atas', 'bawah', 'balik', 'tutup'] as const) {
    o.add(`panah:${a}`, 112, 112, (c, w) => { drawArrow(c, w, a, NAVY, '#ffffff'); });
    o.add(`panahk:${a}`, 112, 112, (c, w) => { drawArrow(c, w, a, EXIT_YELLOW, '#15130c'); });
  }
  for (const side of ['barat', 'timur'] as const) o.add(`keluar:${side}`, 448, 112, (c, w, h) => drawExit(c, w, h, side, plan.exitNames[side]));
  o.add('stasiun', 640, 176, (c, w, h) => drawStationName(c, w, h, plan, t));
  o.add('aula', 448, 112, (c, w, h) => {
    fill(c, EXIT_YELLOW, 0, 0, w, h); fill(c, '#1a1a1a', 0, h - 7, w, 7);
    text(c, '出口・のりかえ', 16, 34, 40, '#15130c', { max: w - 30, weight: 800 }); text(c, 'Keluar & pindah jalur', 16, 80, 34, '#15130c', { max: w - 30 });
  });
  o.add('pindah', 448, 112, (c, w, h) => { fill(c, NAVY, 0, 0, w, h); fill(c, '#8fa3d8', 0, h - 7, w, 7); text(c, 'のりかえ', 16, 34, 42, '#ffffff', { max: w - 30, weight: 800 }); text(c, 'Pindah jalur', 16, 80, 34, '#ffffff', { max: w - 30 }); });
  o.add('tutup', 448, 112, (c, w, h) => { fill(c, '#f7c61b', 0, 0, w, h); fill(c, '#c9201a', 0, 0, w, 60); text(c, '工事中 通行止め', 16, 31, 46, '#ffffff', { max: w - 30, weight: 800 }); text(c, 'Tangga ditutup', 16, 86, 38, '#15130c', { max: w - 30, weight: 800 }); });
  o.add('gerbang', 448, 96, (c, w, h) => { fill(c, '#1c5c43', 0, 0, w, h); text(c, '改札', 16, 48, 56, '#fff', { weight: 800 }); text(c, 'Gerbang tiket', 150, 48, 44, '#fff', { max: w - 164 }); });
  o.add('petugas', 256, 64, (c, w, h) => { fill(c, '#24489c', 0, 0, w, h); text(c, '駅係員  Petugas', w / 2, 33, 30, '#fff', { align: 'center', max: w - 16 }); });
  o.add('go', 64, 64, (c, s) => { drawArrow(c, s, 'atas', '#06281a', '#41f59a'); });
  o.add('stop', 64, 64, (c, s) => { fill(c, '#2c0709', 0, 0, s, s); fill(c, '#ff4a43', 10, 25, 44, 14, 3); });
}
