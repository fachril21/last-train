import { mulberry32, type Rng } from '../../core/rng.ts';

/** Atlas papan nama. Semua merek rekaan. Tata letak: 24 papan tegak, 16 muka toko, 8 papan iklan. */
export const ATLAS_W = 2048, ATLAS_H = 1024;
export type SignKind = 'tegak' | 'toko' | 'iklan';
export const SIGN_COUNT: Readonly<Record<SignKind, number>> = { tegak: 24, toko: 16, iklan: 8 };
const V_W = 80, V_H = 480, S_W = 256, S_H = 160, B_H = 224;

export function signTile(kind: SignKind, i: number): readonly [number, number, number, number] {
  if (kind === 'tegak') return [i * V_W, 0, V_W, V_H];
  if (kind === 'toko') return [(i % 8) * S_W, V_H + Math.floor(i / 8) * S_H, S_W, S_H];
  return [i * S_W, V_H + S_H * 2, S_W, B_H];
}
const VERTICAL: readonly (readonly [string, string, string])[] = [
  ['ラーメン月兎', '#c8281e', '#fff4d8'], ['カラオケ星空', '#2a1a78', '#8ff0ff'], ['居酒屋たぬ吉', '#f4e8cf', '#7a1d12'], ['喫茶ミント', '#0f5f4e', '#e9fff4'], ['薬あおば堂', '#ffffff', '#0a7a3c'], ['本ことり書房', '#f6c12e', '#3a2408'],
  ['焼鳥まる福', '#1a1412', '#ffb03a'], ['HOTELLUNA', '#140f38', '#ff8fd0'], ['ゲームぽち', '#ff3f8e', '#ffffff'], ['歯科さくら', '#e8f6ff', '#1a63b8'], ['寿司なみ', '#123a7a', '#ffffff'], ['質ひばり屋', '#ffe23a', '#c01818'],
  ['麻雀四ツ葉', '#0c6b3a', '#fff27a'], ['BARモグラ', '#0d0d16', '#4affc4'], ['うどん白鷺', '#fffaf0', '#1d2a55'], ['英会話キリン', '#2f8ff0', '#ffffff'], ['サウナ湯けむり', '#e2541f', '#fff6e0'], ['珈琲くらげ', '#3b2418', '#f4d9b0'],
  ['中古カメラ堂', '#fff100', '#111111'], ['占いの部屋', '#5a1f86', '#ffd9ff'], ['餃子どらねこ', '#e01f2a', '#ffee55'], ['美容室つむぎ', '#ffd8e2', '#8a2350'], ['牛丼ほくほく', '#ff7a1a', '#ffffff'], ['24Hマンガ', '#10e0b0', '#08203a'],
];
const SHOPS: readonly (readonly [string, string, string])[] = [
  ['コンビニ ぽぽ', '#1f9d63', '#ffffff'], ['ラーメン 月兎', '#c8281e', '#fff4d8'], ['Bakery こむぎ', '#7a4a24', '#ffe9c4'], ['花 すみれ屋', '#7a4fb0', '#ffffff'], ['くすり あおば堂', '#ffffff', '#0a7a3c'], ['喫茶ミント', '#0f5f4e', '#e9fff4'],
  ['八百屋 やおはる', '#2f7a2a', '#fff7a8'], ['古着 NEKO', '#1a1a22', '#ff8fd0'], ['ことり書房', '#f6c12e', '#3a2408'], ['おにぎり こめ太', '#f4efe2', '#1d2a55'], ['クリーニング 白雲', '#5fb4ee', '#ffffff'], ['GAME ぽち', '#ff3f8e', '#ffffff'],
  ['居酒屋 たぬ吉', '#3a1a10', '#ffcf70'], ['めがね ホタル', '#12315f', '#d7f0ff'], ['ドーナツ わっか', '#ffb3c7', '#7a2a3e'], ['自転車 かぜ', '#e8641f', '#ffffff'],
];
const ADS: readonly (readonly [string, string, string, string])[] = [
  ['ソーダ流星', 'しゅわっと、夜空。', '#0fa3e8', '#7af0ff'], ['もち丸', '新発売 きなこ味', '#ff7aa8', '#ffe1a0'], ['夜光バンド', 'LIVE 12.24', '#2a0f5e', '#ff3fa0'], ['ミドリ茶', 'ほっと、ひといき。', '#1c7a3e', '#c7f07a'],
  ['くじら電機', '光る、くらし。', '#0d2a6a', '#ffd23a'], ['星屑シアター', '最後の列車', '#14101e', '#ff9a4a'], ['そら旅', '北へ、三時間。', '#4ab0ff', '#ffffff'], ['ねこ銀行', 'ちょっと貯める。', '#ffcf3a', '#ff7a3a'],
];
const FACE = '"Yu Gothic UI","Yu Gothic","Hiragino Sans","Noto Sans JP",Meiryo,sans-serif';
let cached: HTMLCanvasElement | null = null;

export function signAtlas(): HTMLCanvasElement {
  if (cached) return cached;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas 2D tidak tersedia');
  canvas.width = ATLAS_W; canvas.height = ATLAS_H;
  const rng = mulberry32(77);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const each = <T>(kind: SignKind, list: readonly T[], paint: (item: T, x: number, y: number, w: number, h: number) => void) => list.forEach((item, i) => {
    const [x, y, w, h] = signTile(kind, i);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); paint(item, x, y, w, h); c.restore();
  });
  each('tegak', VERTICAL, ([text, back, ink], x, y, w, h) => paintVertical(c, text, back, ink, x, y, w, h));
  each('toko', SHOPS, ([text, back, ink], x, y, w, h) => paintShop(c, text, back, ink, x, y, w, h, rng));
  each('iklan', ADS, ([title, line, back, accent], x, y, w, h) => paintAd(c, title, line, back, accent, x, y, w, h, rng));
  return (cached = canvas);
}

function paintVertical(c: CanvasRenderingContext2D, text: string, back: string, ink: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = back; c.fillRect(x, y, w, h);
  c.strokeStyle = ink; c.lineWidth = 4; c.strokeRect(x + 6, y + 6, w - 12, h - 12);
  const step = (h - 44) / text.length, size = Math.min(56, step * 0.92);
  c.fillStyle = ink; c.font = `800 ${size}px ${FACE}`;
  [...text].forEach((ch, i) => {
    c.save(); c.translate(x + w / 2, y + 22 + step * (i + 0.5));
    if (ch === 'ー') c.rotate(Math.PI / 2);
    c.fillText(ch, 0, 0, w - 18); c.restore();
  });
}

function paintShop(c: CanvasRenderingContext2D, text: string, back: string, ink: string, x: number, y: number, w: number, h: number, rng: Rng): void {
  const top = 46;
  c.fillStyle = '#2a2622'; c.fillRect(x, y, w, h);
  const glow = c.createLinearGradient(0, y + top, 0, y + h);
  glow.addColorStop(0, '#fff3cf'); glow.addColorStop(0.7, '#f3c98a'); glow.addColorStop(1, '#a8743f');
  c.fillStyle = glow; c.fillRect(x + 6, y + top + 4, w - 12, h - top - 10);
  const tints = ['#d9583f', '#4b8f5a', '#e9b23c', '#5676b8', '#a8613c', '#c98aa8', '#f4ede0'];
  for (const row of [0, 1, 2]) for (let i = 0; i < 15; i++) {
    const bx = x + 12 + i * 10.6; if (bx > x + w * 0.64) break;
    c.fillStyle = tints[Math.floor(rng() * tints.length)]!; const bh = 9 + rng() * 12, by = y + top + 38 + row * 28; c.fillRect(bx, by - bh, 8, bh);
    c.fillStyle = '#6b4a30'; c.fillRect(x + 10, by, w * 0.62, 3);
  }
  const door = x + w * 0.7; // pintu dan tirai kain
  c.fillStyle = 'rgba(255,250,230,.75)'; c.fillRect(door, y + top + 8, w * 0.24, h - top - 12);
  c.fillStyle = back === '#ffffff' ? ink : back; for (let i = 0; i < 3; i++) c.fillRect(door + 2 + i * w * 0.08, y + top + 6, w * 0.073, 26);
  c.strokeStyle = '#2a2622'; c.lineWidth = 4; c.strokeRect(door, y + top + 4, w * 0.24, h - top - 6);
  for (const f of [0.34, 0.68]) c.fillRect(x + w * f, y + top, 4, h - top);
  c.fillStyle = back; c.fillRect(x, y, w, top); c.fillStyle = ink; c.fillRect(x, y + top - 5, w, 3);
  c.font = `800 30px ${FACE}`; c.fillText(text, x + w / 2, y + top / 2 - 1, w - 20);
}

function paintAd(c: CanvasRenderingContext2D, title: string, line: string, back: string, accent: string, x: number, y: number, w: number, h: number, rng: Rng): void {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, back); g.addColorStop(1, accent); c.fillStyle = g; c.fillRect(x, y, w, h);
  c.globalAlpha = 0.5;
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? accent : '#ffffff'; c.beginPath(); c.arc(x + rng() * w, y + rng() * h, 6 + rng() * 34, 0, 7); c.globalAlpha = 0.12 + rng() * 0.25; c.fill(); }
  c.globalAlpha = 1; c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(10,8,30,.65)'; c.lineWidth = 9; c.lineJoin = 'round';
  c.font = `900 50px ${FACE}`; c.strokeText(title, x + w / 2, y + h * 0.42, w - 24); c.fillText(title, x + w / 2, y + h * 0.42, w - 24);
  c.font = `700 22px ${FACE}`; c.lineWidth = 5; c.strokeText(line, x + w / 2, y + h * 0.72, w - 24); c.fillText(line, x + w / 2, y + h * 0.72, w - 24);
}
