import type { LineId, StationId } from '../types.ts';
import { RIDERS } from './penumpang.ts';

/** Ciri stasiun aslinya. Letak, kedalaman, dan nama pintu ditulis AI dari ingatan; jumlah penumpang dari data resmi (penumpang.ts). */
export interface Card {
  readonly riders: number; // ribu orang per hari
  readonly elevated: boolean; // rel permukaannya layang, di atas aula
  readonly halls: 1 | 2 | 3;
  readonly spread: number; // meter tambahan antarperon: stasiun yang jalurnya berjauhan
  readonly exits: { readonly barat: string; readonly timur: string };
}

const words = (s: string) => s.trim().split(/\s+/);
const ELEVATED = new Set(words(`
  tokyo yurakucho shimbashi hamamatsucho kanda akihabara okachimachi shin-okubo takadanobaba gotanda shibuya ebisu
  kichijoji nishi-ogikubo asagaya koenji okubo oji nerima nakamurabashi fujimidai nerima-takanodai shakujii-koen
  umegaoka gotokuji kyodo chitose-funabashi soshigaya-okura naka-meguro yutenji gakugei-daigaku toritsu-daigaku shin-maruko musashi-kosugi
  futako-tamagawa shimbamba aomono-yokocho samezu tachiaigawa omori-kaigan heiwajima omorimachi umeyashiki keikyu-kamata
  shin-mikawashima machiya senju-ohashi keisei-sekiya aoto shin-kiba shinonome
  shiodome takeshiba hinode shibaura-futo odaiba-kaihinkoen daiba cruise-terminal telecom-center aomi big-sight ariake ariake-tennis shijo-mae shin-toyosu toyosu`));

type Special = Partial<Pick<Card, 'halls' | 'spread' | 'exits'>>;
const out = (barat: string, timur: string) => ({ barat, timur });
const SPECIAL: Readonly<Record<StationId, Special>> = {
  shinjuku: { halls: 3 }, // terbesar: tiga aula, dua pintunya di ujung yang berlawanan
  shibuya: { halls: 2, exits: out('Hachiko', 'Miyamasuzaka') },
  ikebukuro: { halls: 2, exits: out('Barat (Tobu)', 'Timur (Seibu)') }, // Seibu berarti barat tapi ada di timur, Tobu kebalikannya
  tokyo: { halls: 2, exits: out('Marunouchi', 'Yaesu') },
  ueno: { halls: 2, exits: out('Taman', 'Hirokoji') },
  shinagawa: { halls: 2, exits: out('Takanawa', 'Konan') },
  otemachi: { halls: 2, spread: 14 }, // lima jalur disambung lorong panjang
  nagatacho: { spread: 12 }, 'akasaka-mitsuke': { spread: 6 }, iidabashi: { halls: 2, spread: 8 }, 'shinjuku-sanchome': { spread: 8 },
  akihabara: { halls: 2, exits: out('Kota Listrik', 'Showa-dori') },
  shimbashi: { halls: 2, exits: out('Lapangan Lokomotif', 'Shiodome') },
  ginza: { spread: 8, exits: out('Sukiyabashi', 'Yon-chome') },
  yurakucho: { exits: out('Hibiya', 'Ginza') }, hibiya: { exits: out('Taman Hibiya', 'Yurakucho') },
  harajuku: { exits: out('Omotesando', 'Takeshita') }, asakusa: { exits: out('Kaminarimon', 'Sumida') },
  'kita-senju': { halls: 2 }, takadanobaba: { exits: out('Toyama', 'Waseda') }, nippori: { halls: 2 },
};

const BIG = 300; // ribu orang; di atas ini tangga tersedia di kedua ujung peron
export function cardOf(id: StationId, services: number): Card {
  const riders = RIDERS[id] ?? 50, extra = SPECIAL[id] ?? {};
  return { riders, elevated: ELEVATED.has(id), halls: extra.halls ?? (riders >= BIG && services > 1 ? 2 : 1), spread: extra.spread ?? 0, exits: extra.exits ?? out('Barat', 'Timur') };
}

/** Kedalaman jalur bawah tanah, meter di bawah aula. Jalur tua dangkal, jalur baru menyelam di bawahnya. */
const DEPTH: Readonly<Record<LineId, number>> = { lentera: 4, nila: 4, bambu: 5, mawar: 6, cemara: 8, kabut: 8, mentari: 9, delima: 11, anggrek: 11, karang: 6, samudra: 8, pala: 9, zaitun: 13 };
export const depthOf = (line: LineId): number => DEPTH[line] ?? 6;
