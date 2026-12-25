import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Jalur Camar (Odaiba) dan teluk timur. */
export const BAY_STATIONS: readonly Station[] = [
  st('shiodome', 'Shiodome', '汐留', 35.6625, 139.76, 0.55, 'Menara kaca dan jalan layang berangin.'),
  st('takeshiba', 'Takeshiba', '竹芝', 35.654, 139.7617, 0.2, 'Dermaga feri ke pulau-pulau Izu.'),
  st('hinode', 'Hinode', '日の出', 35.649, 139.7594, 0.15, 'Dermaga kapal wisata teluk.'),
  st('shibaura-futo', 'Shibaura-Futo', '芝浦ふ頭', 35.6412, 139.758, 0.15, 'Gudang pelabuhan di kaki jembatan.'),
  st('odaiba-kaihinkoen', 'Odaiba-Kaihinkoen', 'お台場海浜公園', 35.6298, 139.7785, 0.55, 'Pantai pasir dengan pemandangan jembatan.', 'jembatan-pelangi'),
  st('daiba', 'Daiba', '台場', 35.6257, 139.7714, 0.45, 'Mal tepi teluk dan gedung TV berbola raksasa.'),
  st('cruise-terminal', 'Tokyo-Cruise-Terminal', '東京国際クルーズターミナル', 35.6218, 139.773, 0.1, 'Dermaga kapal pesiar dekat museum maritim.'),
  st('telecom-center', 'Telecom-Center', 'テレコムセンター', 35.6175, 139.779, 0.15, 'Gedung kotak berlubang dengan antena satelit.'),
  st('aomi', 'Aomi', '青海', 35.6247, 139.7812, 0.3, 'Lahan hiburan yang terus berganti wajah.'),
  st('big-sight', 'Tokyo-Big-Sight', '東京ビッグサイト', 35.6302, 139.7919, 0.5, 'Piramida terbalik tempat pameran raksasa.'),
  st('ariake', 'Ariake', '有明', 35.6347, 139.7933, 0.3, 'Arena konser dan apartemen tinggi.'),
  st('ariake-tennis', 'Ariake-Tennis-no-Mori', '有明テニスの森', 35.6405, 139.7882, 0.15, 'Hutan kecil dengan lapangan tenis.'),
  st('shijo-mae', 'Shijo-mae', '市場前', 35.6455, 139.786, 0.35, 'Pasar ikan Toyosu dan lelang tuna subuh.', 'pasar-ikan'),
  st('shin-toyosu', 'Shin-Toyosu', '新豊洲', 35.6487, 139.79, 0.15, 'Museum seni digital dan lahan lapang.'),
  st('toyosu', 'Toyosu', '豊洲', 35.655, 139.7963, 0.65, 'Bekas galangan kapal, kini mal dan apartemen.'),
  st('tatsumi', 'Tatsumi', '辰巳', 35.6456, 139.8106, 0.2, 'Kompleks rumah susun dan kolam renang.'),
  st('tsukishima', 'Tsukishima', '月島', 35.6648, 139.7841, 0.5, 'Gang monjayaki di pulau reklamasi.'),
  st('kachidoki', 'Kachidoki', '勝どき', 35.6589, 139.7772, 0.45, 'Menara apartemen di tepi Sungai Sumida.'),
  st('tsukiji-shijo', 'Tsukiji-Shijo', '築地市場', 35.6647, 139.7668, 0.3, 'Bekas lokasi pasar grosir legendaris.'),
];
