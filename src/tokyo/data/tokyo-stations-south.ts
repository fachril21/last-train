import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Jalur Pesisir, Teluk, dan Dermaga (selatan dan utara). */
export const SOUTH_STATIONS: readonly Station[] = [
  st('akabane', 'Akabane', '赤羽', 35.7778, 139.721, 0.65, 'Gerbang utara, terkenal bar pagi yang murah.'),
  st('higashi-jujo', 'Higashi-Jujo', '東十条', 35.7637, 139.7269, 0.2, 'Lingkungan pabrik lama dan warung sederhana.'),
  st('oji', 'Oji', '王子', 35.7529, 139.7381, 0.4, 'Taman Asukayama dan legenda rubah.'),
  st('kami-nakazato', 'Kami-Nakazato', '上中里', 35.7472, 139.7457, 0.1, 'Salah satu stasiun paling sepi di dalam kota.'),
  st('oimachi', 'Oimachi', '大井町', 35.6062, 139.7348, 0.6, 'Gang makan sempit di samping gedung baru.'),
  st('omori', 'Omori', '大森', 35.5884, 139.7279, 0.5, 'Situs gundukan kerang purba yang terkenal.'),
  st('kamata', 'Kamata', '蒲田', 35.5625, 139.716, 0.65, 'Gyoza bersayap dan pemandian air hitam.'),
  st('jujo', 'Jujo', '十条', 35.7601, 139.7222, 0.3, 'Arkade belanja panjang dengan lauk murah.'),
  st('itabashi', 'Itabashi', '板橋', 35.745, 139.7195, 0.3, 'Bekas pos persinggahan jalan kuno Nakasendo.'),
  st('shinagawa-seaside', 'Shinagawa-Seaside', '品川シーサイド', 35.6087, 139.7502, 0.35, 'Kompleks kantor di tepi kanal.'),
  st('tennozu-isle', 'Tennozu-Isle', '天王洲アイル', 35.6227, 139.7508, 0.35, 'Gudang tua jadi galeri seni di pulau kanal.'),
  st('tokyo-teleport', 'Tokyo-Teleport', '東京テレポート', 35.6275, 139.7787, 0.45, 'Pintu utama Odaiba dan gedung stasiun TV.'),
  st('kokusai-tenjijo', 'Kokusai-Tenjijo', '国際展示場', 35.6345, 139.7916, 0.45, 'Penuh sesak saat pameran besar di Big Sight.'),
  st('shinonome', 'Shinonome', '東雲', 35.6409, 139.804, 0.2, 'Apartemen baru di lahan reklamasi.'),
  st('shin-kiba', 'Shin-Kiba', '新木場', 35.6459, 139.8265, 0.4, 'Kawasan kayu di teluk, bau serbuk gergaji.'),
  st('kita-shinagawa', 'Kita-Shinagawa', '北品川', 35.6223, 139.7392, 0.15, 'Jalan pos tua Tokaido yang masih terasa.'),
  st('shimbamba', 'Shimbamba', '新馬場', 35.6177, 139.7414, 0.15, 'Kuil Shinagawa dengan gerbang berukir naga.'),
  st('aomono-yokocho', 'Aomono-Yokocho', '青物横丁', 35.6095, 139.7432, 0.3, 'Bekas pasar sayur di jalan pos lama.'),
  st('samezu', 'Samezu', '鮫洲', 35.6048, 139.7423, 0.15, 'Pusat ujian SIM warga Tokyo.'),
  st('tachiaigawa', 'Tachiaigawa', '立会川', 35.5985, 139.7389, 0.15, 'Jejak samurai Sakamoto Ryoma.'),
  st('omori-kaigan', 'Omori-Kaigan', '大森海岸', 35.5877, 139.7354, 0.2, 'Dekat akuarium Shinagawa.'),
  st('heiwajima', 'Heiwajima', '平和島', 35.5788, 139.7349, 0.25, 'Arena balap perahu dan pemandian.'),
  st('omorimachi', 'Omorimachi', '大森町', 35.5722, 139.7321, 0.15, 'Kampung pengolah rumput laut nori.'),
  st('umeyashiki', 'Umeyashiki', '梅屋敷', 35.5668, 139.7282, 0.15, 'Taman plum peninggalan zaman Edo.'),
  st('keikyu-kamata', 'Keikyu-Kamata', '京急蒲田', 35.561, 139.7238, 0.5, 'Percabangan kereta menuju bandara Haneda.'),
];
