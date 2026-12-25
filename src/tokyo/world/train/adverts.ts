import * as THREE from 'three';
import { canvasTexture, context } from './materials.ts';

export const AD_COLS = 4, AD_ROWS = 5;
interface Ad { readonly title: string; readonly sub: string; readonly line: string; readonly bg: string; readonly ink: string; readonly pop: string; readonly art: 'matahari' | 'gunung' | 'mangkuk' | 'garis' | 'bulan' | 'buku' }
// Semua merek di sini karangan.
const ADS: readonly Ad[] = [
  { title: '麦ほし', sub: 'MUGIHOSHI', line: '冷えてる夜に。', bg: '#f3b229', ink: '#3b1d0a', pop: '#fff6d8', art: 'matahari' },
  { title: 'ツキノワ薬局', sub: '深夜も営業', line: '眠れない街の味方', bg: '#0d7d74', ink: '#ffffff', pop: '#ffe36e', art: 'bulan' },
  { title: '転職なら ツギノ', sub: 'TSUGINO', line: '次の駅で、降りよう。', bg: '#e8442f', ink: '#ffffff', pop: '#1d1f3a', art: 'garis' },
  { title: 'かぜ丸ラーメン', sub: '替玉 無料', line: '終電前の一杯', bg: '#fdf4e0', ink: '#b3231b', pop: '#e88b1d', art: 'mangkuk' },
  { title: '雲海サウナ', sub: 'UNKAI', line: '朝まで、ととのう', bg: '#2f4fb0', ink: '#f4f8ff', pop: '#9ed6ff', art: 'gunung' },
  { title: '週刊まちかど', sub: '特集 終電物語', line: '今週の表紙は誰?', bg: '#ffffff', ink: '#111111', pop: '#e6005c', art: 'buku' },
  { title: 'コモレビ保険', sub: 'もしもの前に', line: '家族のとなりに', bg: '#cfe8b5', ink: '#23502c', pop: '#f4a23c', art: 'matahari' },
  { title: 'ミナモ電機', sub: '大感謝祭', line: '全館 最大半額', bg: '#ffd400', ink: '#c1121f', pop: '#1a3fb8', art: 'garis' },
  { title: '北の宿 しらね', sub: '週末は雪見', line: '新宿から二時間', bg: '#27385f', ink: '#f6efe2', pop: '#d9e6f5', art: 'gunung' },
  { title: 'ホシカゲ珈琲', sub: 'HOSHIKAGE', line: '夜をひとくち', bg: '#4a2f22', ink: '#f5e3c8', pop: '#d6914c', art: 'bulan' },
  { title: '英会話 ポルカ', sub: '入会金 0円', line: '話せば、近い。', bg: '#ff8fb0', ink: '#3a1230', pop: '#fff3b8', art: 'buku' },
  { title: 'とび魚寿司', sub: '一皿 120円', line: '回る、跳ねる', bg: '#e9f4f7', ink: '#0d3c66', pop: '#ef6644', art: 'mangkuk' },
  { title: 'ゲーム銀河堂', sub: '新作入荷', line: '三階、全部ゲーム', bg: '#2a1554', ink: '#8ff5ff', pop: '#ff5bd0', art: 'garis' },
  { title: '塾 あけぼの', sub: '春期講習', line: 'まだ間に合う', bg: '#fdfdfa', ink: '#173a8c', pop: '#ffb72b', art: 'matahari' },
  { title: 'ねこ舟文庫', sub: '新刊', line: '「改札の向こう」', bg: '#d9cdb7', ink: '#2c2a28', pop: '#9d3c35', art: 'buku' },
  { title: '山の水 せせらぎ', sub: 'SESERAGI', line: 'ごくり、森。', bg: '#a8def0', ink: '#0b4e6b', pop: '#ffffff', art: 'gunung' },
  { title: '夜光バス', sub: '大阪まで', line: '眠れば、朝。', bg: '#121a3c', ink: '#ffd98a', pop: '#4b66d9', art: 'bulan' },
  { title: '花見団子 三色', sub: '季節限定', line: '春は、もちもち', bg: '#f9d5dd', ink: '#6b2239', pop: '#7fae63', art: 'mangkuk' },
  { title: '引越 かるがも', sub: '見積り無料', line: 'みんなで、よいしょ', bg: '#ff9b2f', ink: '#1f2a1c', pop: '#fff8e4', art: 'garis' },
  { title: 'マナーのお願い', sub: '車内では', line: '通話はご遠慮ください', bg: '#ffffff', ink: '#1c6b4a', pop: '#1c6b4a', art: 'garis' },
];
const W = 256, H = 132;

function art(c: CanvasRenderingContext2D, ad: Ad): void {
  c.fillStyle = ad.pop; c.strokeStyle = ad.pop; c.lineWidth = 7;
  const x = 206, y = 62;
  c.beginPath();
  if (ad.art === 'matahari') { c.arc(x, y, 36, 0, Math.PI * 2); c.fill(); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.moveTo(x + Math.cos(a) * 44, y + Math.sin(a) * 44); c.lineTo(x + Math.cos(a) * 58, y + Math.sin(a) * 58); } c.stroke(); }
  if (ad.art === 'gunung') { c.moveTo(130, 132); c.lineTo(196, 34); c.lineTo(256, 132); c.fill(); }
  if (ad.art === 'mangkuk') { c.arc(x, y, 42, 0, Math.PI); c.fill(); for (const dx of [-18, 0, 18]) { c.moveTo(x + dx, y - 10); c.quadraticCurveTo(x + dx + 12, y - 24, x + dx, y - 40); } c.stroke(); }
  if (ad.art === 'bulan') { c.arc(x, y, 38, 0, Math.PI * 2); c.fill(); c.fillStyle = ad.bg; c.beginPath(); c.arc(x + 17, y - 10, 33, 0, Math.PI * 2); c.fill(); }
  if (ad.art === 'garis') { for (let i = 0; i < 5; i++) { c.moveTo(150 + i * 26, 140); c.lineTo(190 + i * 26, -8); } c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1; }
  if (ad.art === 'buku') { c.fillRect(170, 18, 62, 86); c.fillStyle = ad.ink; c.globalAlpha = 0.75; c.beginPath(); c.arc(201, 50, 17, 0, Math.PI * 2); c.fill(); c.fillRect(182, 72, 38, 26); c.globalAlpha = 1; }
}

let material: THREE.MeshBasicMaterial | null = null;
/** Atlas iklan dipakai bersama semua kereta. */
export function adMaterial(): THREE.MeshBasicMaterial {
  if (material) return material;
  const canvas = document.createElement('canvas');
  canvas.width = W * AD_COLS; canvas.height = H * AD_ROWS;
  const c = context(canvas);
  ADS.forEach((ad, i) => {
    c.save();
    c.translate((i % AD_COLS) * W, Math.floor(i / AD_COLS) * H);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.fillStyle = ad.bg; c.fillRect(0, 0, W, H);
    art(c, ad);
    c.fillStyle = ad.ink; c.textBaseline = 'middle';
    c.font = '900 34px "Yu Gothic", "Noto Sans JP", sans-serif'; c.fillText(ad.title, 12, 40, 222);
    c.font = '700 19px "Yu Gothic", "Noto Sans JP", sans-serif'; c.fillText(ad.sub, 13, 74, 150);
    c.font = '600 15px "Yu Gothic", "Noto Sans JP", sans-serif'; c.fillText(ad.line, 13, 106, 160);
    c.restore();
  });
  material = new THREE.MeshBasicMaterial({ map: canvasTexture(canvas), vertexColors: true });
  return material;
}
