/** Mengganti requestAnimationFrame supaya game yang asli bisa dijalankan pada fps mana pun. Harus dimuat sebelum main.ts. */
const asli = window.requestAnimationFrame.bind(window), sekarang = performance.now.bind(performance);
const DEKAT = 4; // milidetik: di bawah ini setTimeout terlalu kasar, jadi ditunggu lewat pesan
const kanal = new MessageChannel();
let antrean = new Map<number, FrameRequestCallback>(), nomor = 0, batas = 0, berikut = 0, beku = false, maya: number | null = null;
let setelah: (t: number) => void = () => {};

window.requestAnimationFrame = (cb) => { antrean.set(++nomor, cb); return nomor; };
window.cancelAnimationFrame = (id) => { antrean.delete(id); };

function gambar(t: number): void {
  const siap = antrean;
  antrean = new Map();
  for (const cb of siap.values()) try { cb(t); } catch (error) { reportError(error); }
  setelah(t);
}

function putar(): void {
  if (beku) { setTimeout(putar, 50); return; }
  if (!batas) { asli((t) => { if (!beku) gambar(t); putar(); }); return; }
  const sisa = berikut - sekarang();
  if (sisa > DEKAT) { setTimeout(putar, sisa - DEKAT); return; }
  if (sisa <= 0) { berikut = Math.max(berikut + 1000 / batas, sekarang()); gambar(sekarang()); }
  kanal.port2.postMessage(0);
}
kanal.port1.onmessage = putar;
putar();

/** fps 0 = ikut layar. */
export function batasi(fps: number): void { batas = fps; berikut = 0; }
export function tiapGambar(kerja: (t: number) => void): void { setelah = kerja; }

/** Untuk skrip ukur: jalankan sekian detik dengan jam buatan, jadi hasilnya sama di komputer mana pun. */
export function langkah(detik: number, fps: number): void {
  beku = true;
  maya ??= sekarang();
  try {
    for (let i = Math.round(detik * fps); i > 0; i--) { const t = maya += 1000 / fps; performance.now = () => t; gambar(t); }
  } finally { performance.now = sekarang; }
}
