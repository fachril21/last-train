import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Minato: Shiba, Roppongi, Aoyama, Shirokane. */
export const MINATO_STATIONS: readonly Station[] = [
  st('kamiyacho', 'Kamiyacho', '神谷町', 35.6629, 139.745, 0.3, 'Kedutaan dan kuil di kaki menara.'),
  st('onarimon', 'Onarimon', '御成門', 35.6609, 139.7516, 0.2, 'Sisi utara kuil Zojoji dan taman Shiba.'),
  st('shibakoen', 'Shibakoen', '芝公園', 35.6541, 139.7496, 0.2, 'Taman tua dengan bukit makam kuno.'),
  st('daimon', 'Daimon', '大門', 35.6567, 139.7548, 0.4, 'Gerbang besar menuju kuil Zojoji.'),
  st('mita', 'Mita', '三田', 35.6481, 139.7467, 0.5, 'Kampus Keio dan kedai mahasiswa.'),
  st('sengakuji', 'Sengakuji', '泉岳寺', 35.6385, 139.74, 0.3, 'Makam empat puluh tujuh ronin.'),
  st('takanawadai', 'Takanawadai', '高輪台', 35.6317, 139.7304, 0.15, 'Bukit hunian tenang di Takanawa.'),
  st('shirokane-takanawa', 'Shirokane-Takanawa', '白金高輪', 35.6429, 139.734, 0.35, 'Percabangan sepi di selatan Minato.'),
  st('shirokanedai', 'Shirokanedai', '白金台', 35.6379, 139.7261, 0.25, 'Kawasan anggun dengan taman alam.'),
  st('akabanebashi', 'Akabanebashi', '赤羽橋', 35.655, 139.7437, 0.25, 'Keluar stasiun, menara merah di depan mata.', 'menara-merah'),
  st('azabu-juban', 'Azabu-Juban', '麻布十番', 35.6546, 139.737, 0.45, 'Jalan belanja tua di tengah kawasan elit.'),
  st('roppongi', 'Roppongi', '六本木', 35.6641, 139.7315, 0.8, 'Kehidupan malam dan museum seni.'),
  st('roppongi-itchome', 'Roppongi-itchome', '六本木一丁目', 35.6655, 139.739, 0.3, 'Atrium kantor di lereng bukit.'),
  st('hiroo', 'Hiroo', '広尾', 35.6522, 139.7223, 0.35, 'Lingkungan ekspatriat dan taman Arisugawa.'),
  st('nogizaka', 'Nogizaka', '乃木坂', 35.6666, 139.7263, 0.25, 'Pintu langsung ke pusat seni nasional.'),
  st('omotesando', 'Omotesando', '表参道', 35.6652, 139.7123, 0.75, 'Jalan zelkova dengan arsitektur butik.'),
  st('gaiemmae', 'Gaiemmae', '外苑前', 35.6705, 139.7178, 0.4, 'Jalan ke stadion bisbol dan deretan ginkgo.'),
  st('aoyama-itchome', 'Aoyama-itchome', '青山一丁目', 35.6727, 139.7241, 0.45, 'Persimpangan kantor di tepi taman istana.'),
  st('kokuritsu-kyogijo', 'Kokuritsu-Kyogijo', '国立競技場', 35.6797, 139.7146, 0.35, 'Stadion Nasional berselimut kayu.', 'stadion'),
  st('yoyogi-koen', 'Yoyogi-Koen', '代々木公園', 35.6691, 139.6898, 0.3, 'Taman luas untuk piknik dan festival.'),
  st('meiji-jingumae', 'Meiji-Jingumae', '明治神宮前', 35.6686, 139.7054, 0.65, 'Pintu bawah tanah ke Harajuku dan kuil.'),
  st('kita-sando', 'Kita-Sando', '北参道', 35.6784, 139.7055, 0.2, 'Studio desain dan jalan sisi kuil.'),
];
