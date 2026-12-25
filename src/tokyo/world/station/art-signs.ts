import type { ExitSide, Platform, StationPlan, Track } from '../../types.ts';
import { fill, ring, text, type AtlasOrder, type Ctx } from './atlas.ts';
import type { Theme } from './theme.ts';

export const NAVY = '#10182e', EXIT_YELLOW = '#f7c61b';
export const EXIT_KANJI: Readonly<Record<ExitSide, string>> = { barat: '西口', timur: '東口' };
export type Arrow = 'kiri' | 'kanan' | 'atas' | 'bawah';
const ANGLE: Readonly<Record<Arrow, number>> = { atas: 0, kanan: Math.PI / 2, bawah: Math.PI, kiri: -Math.PI / 2 };

export function drawTrack(c: Ctx, w: number, h: number, t: Track): void {
  const { line, kind } = t.service;
  fill(c, NAVY, 0, 0, w, h); fill(c, line.color, 0, h - 9, w, 9);
  fill(c, '#ffffff', 12, 12, 78, 78, 10);
  text(c, String(t.number), 51, 53, t.number > 9 ? 58 : 70, NAVY, { align: 'center', weight: 800 });
  ring(c, line.letter, line.color, 142, 51, 39);
  text(c, `ke ${t.toward}`, 194, 38, 43, '#ffffff', { max: w - 206 });
  text(c, line.name, 194, 79, 23, '#b9c4e4', { weight: 600, max: w - 330 });
  const isFast = kind === 'cepat';
  fill(c, isFast ? '#e2452f' : '#3f69c4', w - 118, 65, 106, 29, 6);
  text(c, isFast ? '快速 CEPAT' : '各停 LOKAL', w - 65, 80, 18, '#ffffff', { align: 'center', max: 100 });
}

function drawArrow(c: Ctx, s: number, dir: Arrow, bg: string, fg: string): void {
  fill(c, bg, 0, 0, s, s);
  c.translate(s / 2, s / 2); c.rotate(ANGLE[dir]); c.fillStyle = fg;
  c.beginPath(); c.moveTo(0, -s * 0.36); c.lineTo(s * 0.32, -s * 0.02); c.lineTo(s * 0.12, -s * 0.02); c.lineTo(s * 0.12, s * 0.35);
  c.lineTo(-s * 0.12, s * 0.35); c.lineTo(-s * 0.12, -s * 0.02); c.lineTo(-s * 0.32, -s * 0.02); c.closePath(); c.fill();
}

function drawExit(c: Ctx, w: number, h: number, side: ExitSide): void {
  fill(c, EXIT_YELLOW, 0, 0, w, h); fill(c, '#1a1a1a', 0, h - 7, w, 7);
  text(c, EXIT_KANJI[side], 14, h / 2 - 2, 66, '#15130c', { weight: 800 });
  text(c, side === 'barat' ? 'Pintu Barat' : 'Pintu Timur', 164, 40, 47, '#15130c', { max: w - 176, weight: 800 });
  text(c, side === 'barat' ? '出口  West Exit' : '出口  East Exit', 166, 83, 25, '#4a3f12', { max: w - 176 });
}

function drawPlate(c: Ctx, w: number, h: number, p: Platform, plan: StationPlan): void {
  const { line } = p.service, [a, b] = p.tracks;
  fill(c, '#fbfaf5', 0, 0, w, h);
  text(c, plan.station.kanji, w / 2, 32, 42, '#141b30', { align: 'center', max: w * 0.6, weight: 800 });
  text(c, plan.station.name, w / 2, 70, 25, '#3a4460', { align: 'center', max: w * 0.6 });
  fill(c, line.color, 0, 88, w, 22);
  fill(c, '#ffffff', w / 2 - 13, 88, 26, 22);
  ring(c, line.letter, line.color, 40, 44, 28);
  text(c, `◀ ${b.toward}`, 10, 121, 17, '#3a4460', { max: w * 0.45 });
  text(c, `${a.toward} ▶`, w - 10, 121, 17, '#3a4460', { align: 'right', max: w * 0.45 });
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
    for (const track of p.tracks) o.add(`rel:${track.number}`, 448, 112, (c, w, h) => drawTrack(c, w, h, track));
    const id = p.service.id, color = p.service.line.color;
    o.add(`nama:${id}`, 448, 132, (c, w, h) => drawPlate(c, w, h, p, plan));
    o.add(`tangga:${id}`, 192, 192, (c, w) => drawStairMark(c, w, p));
    for (let car = 1; car <= 4; car++) o.add(`gerbong:${color}:${car}`, 112, 80, (c, w, h) => drawDoorMark(c, w, h, car, color));
  }
  for (const a of ['kiri', 'kanan', 'atas', 'bawah'] as const) {
    o.add(`panah:${a}`, 112, 112, (c, w) => { drawArrow(c, w, a, NAVY, '#ffffff'); });
    o.add(`panahk:${a}`, 112, 112, (c, w) => { drawArrow(c, w, a, EXIT_YELLOW, '#15130c'); });
  }
  for (const side of ['barat', 'timur'] as const) o.add(`keluar:${side}`, 448, 112, (c, w, h) => drawExit(c, w, h, side));
  o.add('stasiun', 640, 176, (c, w, h) => drawStationName(c, w, h, plan, t));
  o.add('aula', 448, 112, (c, w, h) => {
    fill(c, EXIT_YELLOW, 0, 0, w, h); fill(c, '#1a1a1a', 0, h - 7, w, 7);
    text(c, '出口・のりかえ', 16, 34, 40, '#15130c', { max: w - 30, weight: 800 }); text(c, 'Keluar & pindah jalur', 16, 80, 34, '#15130c', { max: w - 30 });
  });
  o.add('gerbang', 448, 96, (c, w, h) => { fill(c, '#1c5c43', 0, 0, w, h); text(c, '改札', 16, 48, 56, '#fff', { weight: 800 }); text(c, 'Gerbang tiket', 150, 48, 44, '#fff', { max: w - 164 }); });
  o.add('petugas', 256, 64, (c, w, h) => { fill(c, '#24489c', 0, 0, w, h); text(c, '駅係員  Petugas', w / 2, 33, 30, '#fff', { align: 'center', max: w - 16 }); });
  o.add('go', 64, 64, (c, s) => { drawArrow(c, s, 'atas', '#06281a', '#41f59a'); });
  o.add('stop', 64, 64, (c, s) => { fill(c, '#2c0709', 0, 0, s, s); fill(c, '#ff4a43', 10, 25, 44, 14, 3); });
}
