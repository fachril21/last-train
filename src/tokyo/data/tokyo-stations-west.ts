import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Jalur Poros (barat ke pusat) dan jalur Kenari. */
export const WEST_STATIONS: readonly Station[] = [
  st('mitaka', 'Mitaka', '三鷹', 35.7027, 139.5607, 0.55, 'Gerbang barat yang tenang, dekat museum animasi.'),
  st('kichijoji', 'Kichijoji', '吉祥寺', 35.7031, 139.5798, 0.8, 'Taman Inokashira dan toko kecil, idaman warga.'),
  st('nishi-ogikubo', 'Nishi-Ogikubo', '西荻窪', 35.7038, 139.5994, 0.35, 'Toko barang antik dan kedai mungil.'),
  st('ogikubo', 'Ogikubo', '荻窪', 35.7045, 139.6201, 0.55, 'Permukiman dengan warung ramen legendaris.'),
  st('asagaya', 'Asagaya', '阿佐ヶ谷', 35.7048, 139.6358, 0.4, 'Jalan zelkova rindang dan festival tanabata.'),
  st('koenji', 'Koenji', '高円寺', 35.7054, 139.6496, 0.55, 'Toko baju bekas, musik bawah tanah, tari Awa.'),
  st('nakano', 'Nakano', '中野', 35.7058, 139.6658, 0.7, 'Nakano Broadway, gudang koleksi barang hobi.'),
  st('higashi-nakano', 'Higashi-Nakano', '東中野', 35.7063, 139.6829, 0.3, 'Permukiman di tepi parit rel berbunga.'),
  st('okubo', 'Okubo', '大久保', 35.7008, 139.6974, 0.35, 'Kedai makan Asia dari banyak negara.'),
  st('sendagaya', 'Sendagaya', '千駄ヶ谷', 35.6812, 139.7112, 0.3, 'Gedung olahraga Tokyo di tepi taman Gyoen.'),
  st('shinanomachi', 'Shinanomachi', '信濃町', 35.6801, 139.7202, 0.25, 'Rumah sakit universitas dan taman luar Meiji.'),
  st('shiinamachi', 'Shiinamachi', '椎名町', 35.7263, 139.6944, 0.25, 'Kampung lama para pembuat manga.'),
  st('higashi-nagasaki', 'Higashi-Nagasaki', '東長崎', 35.7301, 139.6832, 0.25, 'Deretan toko lingkungan yang bersahaja.'),
  st('ekoda', 'Ekoda', '江古田', 35.7375, 139.6728, 0.35, 'Kota mahasiswa seni dengan harga ramah.'),
  st('sakuradai', 'Sakuradai', '桜台', 35.739, 139.6625, 0.2, 'Permukiman dengan jalan berjejer sakura.'),
  st('nerima', 'Nerima', '練馬', 35.7375, 139.6543, 0.45, 'Pusat distrik Nerima, daerah hunian luas.'),
  st('nakamurabashi', 'Nakamurabashi', '中村橋', 35.7367, 139.6375, 0.25, 'Dekat museum seni distrik Nerima.'),
  st('fujimidai', 'Fujimidai', '富士見台', 35.7357, 139.6293, 0.2, 'Hunian tenang yang namanya berarti bukit pandang Fuji.'),
  st('nerima-takanodai', 'Nerima-Takanodai', '練馬高野台', 35.7378, 139.6173, 0.2, 'Stasiun hunian dekat kuil Chomeiji.'),
  st('shakujii-koen', 'Shakujii-Koen', '石神井公園', 35.7436, 139.6064, 0.45, 'Taman kolam luas, pelarian akhir pekan.'),
];
