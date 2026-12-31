import type { Platform, Point, StationPlan } from '../../src/tokyo/types.ts';

export interface Titik { readonly id: string; readonly nama: string; readonly coba: string; readonly pos: Point; readonly yaw: number; readonly kereta?: { readonly rel: string; readonly detik: number } } // yaw: arah pandang (sin, cos); detik game sesudah kereta tiba
export const STASIUN = [['gotokuji', 'Gotokuji: kecil, rel layang'], ['mejiro', 'Mejiro: kecil, rel di bawah aula'], ['shinjuku', 'Shinjuku: besar, tiga aula'], ['asakusa', 'Asakusa: bawah tanah, ramai']] as const;
const BARAT = -Math.PI / 2, UTARA = Math.PI, SELATAN = 0, MUNDUR = 3.5;

function tangga(p: Platform, dariAula: boolean): Pick<Titik, 'pos' | 'yaw'> {
  const { stair: s } = p, keSelatan = (p.wing === 'selatan') === dariAula;
  return { pos: { x: (s.x0 + s.x1) / 2 + 0.6, z: keSelatan ? s.z0 - MUNDUR : s.z1 + MUNDUR }, yaw: keSelatan ? SELATAN : UTARA };
}

/** Titik uji dihitung dari denah aslinya, jadi tetap benar kalau denahnya berubah. */
export function titikUji(plan: StationPlan): Titik[] {
  const { z0 } = plan.exitHall.barat, x = plan.gates.barat, p = plan.platforms[0]!, turun = p.y < 0, { area, tracks: [rel] } = p, pintu = rel.doors[3]!; // pintu ini jauh dari pilar dan kios peron, jadi pemain tidak tertutup
  const pilar = plan.props.find((q) => q.kind === 'pilar' && q.y === 0)?.rect, toko = plan.props.find((q) => q.y === 0 && q.kind === 'toko' && q.facing === 'selatan')?.rect;
  return [
    { id: 'gerbang', nama: 'Deret gerbang', coba: 'Tahan W. Lurusnya ke tiang gerbang, badan harus bergeser sendiri ke celah.', pos: { x: x + MUNDUR, z: z0 + 7.9 }, yaw: BARAT },
    { id: 'turun', nama: 'Tangga turun', coba: 'Tahan W sampai bawah, lalu coba sambil lari (Shift).', ...tangga(p, turun) },
    { id: 'naik', nama: 'Tangga naik', coba: 'Tahan W sampai atas. Kamera tidak boleh meloncat di ujungnya.', ...tangga(p, !turun) },
    { id: 'sudut', nama: 'Sudut sempit', coba: 'Pojok 2 meter antara gerbang dan pos petugas. Masuk, putar balik, keluar.', pos: { x: x + 2, z: z0 + 4.5 }, yaw: UTARA },
    ...(pilar ? [{ id: 'tiang', nama: 'Tiang', coba: 'Tahan W. Bahu menyerempet tiang, badan harus membelok di sudutnya.', pos: { x: pilar.x1 + MUNDUR, z: pilar.z1 + 0.1 }, yaw: BARAT }] : []),
    ...(toko ? [{ id: 'toko', nama: 'Etalase toko', coba: 'Tahan W serong ke toko. Harus meluncur di dinding, tidak macet.', pos: { x: toko.x0 - 1, z: toko.z1 + 1.6 }, yaw: Math.PI * 0.62 }] : []),
    { id: 'tepi', nama: 'Tepi peron', coba: 'Lari ke tepi. Harus berhenti tepat di pinggir, tidak jatuh.', pos: { x: area.x0 + 2.2, z: pintu.z }, yaw: BARAT },
    { id: 'ramai', nama: 'Kerumunan', coba: 'Jam 8 pagi. Lari menembus orang yang lewat di aula.', pos: { x: (plan.hall.x0 + plan.hall.x1) / 2 + 4, z: plan.hall.z0 + 7 }, yaw: BARAT },
    { id: 'kereta', nama: 'Kereta menunggu', coba: 'Pintu terbuka 8 detik. Jalan ke pintu, tekan E, lalu N untuk lompat dan E untuk turun.', pos: { x: pintu.x + 2, z: pintu.z }, yaw: BARAT, kereta: { rel: rel.id, detik: 1 } },
    { id: 'datang', nama: 'Kereta datang', coba: 'Berhenti sekitar 2 detik lagi. Tekan E tepat sebelum pintunya terbuka: harus tetap naik.', pos: pintu, yaw: BARAT, kereta: { rel: rel.id, detik: -12 } },
  ];
}
