import type { Station } from '../types.ts';
import { st } from './tokyo-station.ts';

/** Utara: Bunkyo, Toshima, Kita. */
export const NORTH_STATIONS: readonly Station[] = [
  st('kasuga', 'Kasuga', '春日', 35.709, 139.7528, 0.3, 'Balai distrik Bunkyo berdek pandang.'),
  st('korakuen', 'Korakuen', '後楽園', 35.7078, 139.7515, 0.6, 'Taman hiburan dan bianglala Tokyo Dome.', 'roda-raksasa'),
  st('hongo-sanchome', 'Hongo-Sanchome', '本郷三丁目', 35.707, 139.76, 0.35, 'Jalan buku menuju Universitas Tokyo.'),
  st('todaimae', 'Todaimae', '東大前', 35.718, 139.758, 0.25, 'Kampus Todai, ada patung Hachiko dan tuannya.', 'patung-anjing'),
  st('hon-komagome', 'Hon-Komagome', '本駒込', 35.7244, 139.7537, 0.15, 'Deretan kuil di permukiman sepi.'),
  st('nishigahara', 'Nishigahara', '西ケ原', 35.746, 139.7422, 0.1, 'Sunyi, dekat taman mawar Furukawa.'),
  st('hakusan', 'Hakusan', '白山', 35.7215, 139.752, 0.25, 'Festival hydrangea di kuil Hakusan.'),
  st('sengoku', 'Sengoku', '千石', 35.7278, 139.7447, 0.15, 'Hunian dengan lorong toko mungil.'),
  st('yushima', 'Yushima', '湯島', 35.7076, 139.7699, 0.3, 'Kuil Tenjin tempat doa lulus ujian.'),
  st('nezu', 'Nezu', '根津', 35.7172, 139.7658, 0.3, 'Kuil dengan lorong gerbang merah kecil.'),
  st('sendagi', 'Sendagi', '千駄木', 35.7254, 139.7631, 0.25, 'Gang lawas Yanesen penuh kucing.'),
  st('myogadani', 'Myogadani', '茗荷谷', 35.7172, 139.737, 0.25, 'Lembah kampus di Bunkyo.'),
  st('shin-otsuka', 'Shin-Otsuka', '新大塚', 35.7258, 139.73, 0.15, 'Stasiun sederhana di jalan lebar.'),
  st('edogawabashi', 'Edogawabashi', '江戸川橋', 35.7096, 139.7333, 0.25, 'Sakura sepanjang Sungai Kanda.'),
  st('gokokuji', 'Gokokuji', '護国寺', 35.7191, 139.7276, 0.2, 'Kuil besar dengan balairung zaman Edo.'),
  st('higashi-ikebukuro', 'Higashi-Ikebukuro', '東池袋', 35.7256, 139.7196, 0.3, 'Sisi Sunshine City yang dilewati trem.'),
  st('zoshigaya', 'Zoshigaya', '雑司が谷', 35.7204, 139.715, 0.15, 'Kuil Kishimojin dan jajanan lawas.'),
  st('kanamecho', 'Kanamecho', '要町', 35.7333, 139.6987, 0.2, 'Bekas koloni seniman Ikebukuro.'),
  st('senkawa', 'Senkawa', '千川', 35.7383, 139.689, 0.15, 'Dinamai dari saluran air tua.'),
  st('kotake-mukaihara', 'Kotake-Mukaihara', '小竹向原', 35.7434, 139.6794, 0.3, 'Titik pisah kereta bawah tanah dan swasta.'),
];
