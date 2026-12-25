import type * as THREE from 'three';
import { canvasTexture, context } from '../materials.ts';

// Nama toko karangan. 16 mendatar (atas), 16 tegak (bawah).
const WIDE = ['ホシカゲ珈琲', '麺処 かぜ丸', 'カラオケ ポポン', 'ミナモ電機', 'ツキノワ薬局', '居酒屋 ねこ舟', 'ゲーム 銀河堂', 'とび魚寿司', '雲海サウナ', '塾 あけぼの', 'BAR ランタン', 'コモレビ保険', '質 まるふく', 'ホテル 汐風', '焼肉 ほむら', '古本 ことり堂'];
const TALL = ['カラオケ', 'ラーメン', '薬', '居酒屋', '歯科', 'ホテル汐風', '焼鳥', 'ゲーム', '麻雀', 'サウナ', '寿司', '英会話', '質屋', '喫茶', '漫画', 'めがね'];
const SKINS = [['#d81e2c', '#fff7e0'], ['#ffd21f', '#c01020'], ['#0f9d6b', '#ffffff'], ['#f7f3e8', '#d11a2a'], ['#1746c9', '#ffffff'], ['#ff6a13', '#fff8dc'], ['#1a1030', '#ff5fd2'], ['#081a2a', '#5ff4ff']] as const;
const FONT = '"Yu Gothic", "Noto Sans JP", sans-serif';

export function signTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = context(canvas);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  WIDE.forEach((text, i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 128, [bg, ink] = SKINS[(i * 5 + 1) % SKINS.length]!;
    c.fillStyle = bg; c.fillRect(x, y, 256, 128);
    c.strokeStyle = ink; c.lineWidth = 5; c.strokeRect(x + 7, y + 7, 242, 114);
    c.fillStyle = ink; c.font = `900 58px ${FONT}`; c.fillText(text, x + 128, y + 66, 218);
  });
  TALL.forEach((text, i) => {
    const x = i * 64, [bg, ink] = SKINS[(i * 3) % SKINS.length]!, step = Math.min(92, 480 / text.length);
    c.fillStyle = bg; c.fillRect(x, 512, 64, 512);
    c.fillStyle = ink; c.font = `900 50px ${FONT}`;
    [...text].forEach((ch, k) => c.fillText(ch === 'ー' ? '｜' : ch, x + 32, 768 + (k - (text.length - 1) / 2) * step, 56));
  });
  return canvasTexture(canvas);
}
