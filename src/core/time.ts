/** Semua waktu di core memakai detik game sejak 00:00. Lewat tengah malam tetap naik (24:10 = 87000). */
export const SCALE_NORMAL = 5;
export const SCALE_FAST = 20;

export function clock(text: string): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (!match) throw new Error(`Jam tidak valid: "${text}"`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60;
}

export function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}
