import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Shinjuku, Nakano, dan barat Oedo. */
export const SHINJUKU_STATIONS: readonly Station[] = [
  st('nakano-sakaue', 'Nakano-Sakaue', '中野坂上', 35.6971, 139.683, 0.4, 'Simpang bukit dengan menara kantor.'),
  st('nishi-shinjuku', 'Nishi-Shinjuku', '西新宿', 35.6945, 139.6925, 0.45, 'Hotel dan kantor di barat Shinjuku.'),
  st('nishi-shinjuku-gochome', 'Nishi-Shinjuku-gochome', '西新宿五丁目', 35.6897, 139.684, 0.2, 'Hunian rendah di bawah bayang pencakar langit.'),
  st('tochomae', 'Tochomae', '都庁前', 35.6906, 139.6925, 0.35, 'Menara kembar balai kota, dek pandang gratis.', 'gedung-kembar'),
  st('shinjuku-nishiguchi', 'Shinjuku-Nishiguchi', '新宿西口', 35.6939, 139.6987, 0.5, 'Gang yakitori sempit dekat pintu barat.'),
  st('shinjuku-sanchome', 'Shinjuku-Sanchome', '新宿三丁目', 35.6907, 139.7061, 0.65, 'Toserba, bioskop, dan bar kecil.'),
  st('shinjuku-gyoemmae', 'Shinjuku-Gyoemmae', '新宿御苑前', 35.6886, 139.7106, 0.35, 'Gerbang ke taman nasional yang asri.'),
  st('yotsuya-sanchome', 'Yotsuya-Sanchome', '四谷三丁目', 35.6879, 139.72, 0.3, 'Gang makan Arakicho bernuansa lama.'),
  st('yotsuya', 'Yotsuya', '四ツ谷', 35.686, 139.7302, 0.55, 'Kampus Sophia dan istana tamu negara.'),
  st('akebonobashi', 'Akebonobashi', '曙橋', 35.6924, 139.7227, 0.2, 'Jalan lembah di bawah jembatan.'),
  st('higashi-shinjuku', 'Higashi-Shinjuku', '東新宿', 35.6985, 139.7076, 0.3, 'Pinggir Kabukicho yang lebih tenang.'),
  st('wakamatsu-kawada', 'Wakamatsu-Kawada', '若松河田', 35.6995, 139.7181, 0.15, 'Lingkungan rumah sakit dan hunian.'),
  st('ushigome-yanagicho', 'Ushigome-Yanagicho', '牛込柳町', 35.6996, 139.726, 0.15, 'Simpang kecil di antara bukit Ushigome.'),
  st('ushigome-kagurazaka', 'Ushigome-Kagurazaka', '牛込神楽坂', 35.701, 139.736, 0.2, 'Pintu belakang Kagurazaka yang sunyi.'),
  st('kagurazaka', 'Kagurazaka', '神楽坂', 35.7038, 139.7345, 0.45, 'Gang batu ala geisha dan bistro Prancis.'),
  st('waseda', 'Waseda', '早稲田', 35.7058, 139.7212, 0.45, 'Kampus Waseda dan kedai porsi besar.'),
  st('nishi-waseda', 'Nishi-Waseda', '西早稲田', 35.7078, 139.7092, 0.3, 'Kampus teknik dan lereng hijau.'),
  st('ochiai', 'Ochiai', '落合', 35.711, 139.687, 0.15, 'Pertemuan dua sungai kecil.'),
  st('nakai', 'Nakai', '中井', 35.715, 139.6867, 0.2, 'Kampung pewarna kain di tepi sungai.'),
  st('ochiai-minami-nagasaki', 'Ochiai-Minami-Nagasaki', '落合南長崎', 35.7235, 139.683, 0.15, 'Dekat museum asrama mangaka Tokiwaso.'),
  st('shin-egota', 'Shin-Egota', '新江古田', 35.7326, 139.6707, 0.15, 'Hunian kalem di perbatasan Nakano.'),
];
