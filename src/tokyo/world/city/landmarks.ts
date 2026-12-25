import type { Kit } from './kit.ts';
import { gedungKembar, jembatanPelangi, menaraLangit, menaraMerah, rodaRaksasa } from './landmarks-towers.ts';
import { gerbangKuil, istana, kebunBinatang, kotaListrik, pasarIkan, patungAnjing, simpangBesar, stadion, stasiunBata, tamanSakura } from './landmarks-town.ts';

/** height/radius dalam meter model. street: 'jauh' berdiri di ujung pandangan rel, 'dekat' di tepi stasiun. */
export interface LandmarkModel { readonly height: number; readonly radius: number; readonly street: 'jauh' | 'dekat'; readonly streetHeight: number; readonly depth?: number /* setengah kedalaman bila jauh lebih tipis dari radius */; readonly build: (k: Kit) => void }

export const LANDMARKS: Readonly<Record<string, LandmarkModel>> = {
  'menara-merah': { height: 333, radius: 52, street: 'jauh', streetHeight: 150, build: menaraMerah },
  'menara-langit': { height: 634, radius: 60, street: 'jauh', streetHeight: 210, build: menaraLangit },
  'gedung-kembar': { height: 248, radius: 75, street: 'jauh', streetHeight: 135, build: gedungKembar },
  'jembatan-pelangi': { height: 124, radius: 330, street: 'jauh', streetHeight: 72, build: jembatanPelangi },
  'roda-raksasa': { height: 118, radius: 40, street: 'jauh', streetHeight: 92, build: rodaRaksasa },
  'stasiun-bata': { height: 47, radius: 88, street: 'dekat', streetHeight: 27, depth: 20, build: stasiunBata },
  istana: { height: 62, radius: 48, street: 'dekat', streetHeight: 38, build: istana },
  stadion: { height: 47, radius: 74, street: 'dekat', streetHeight: 24, build: stadion },
  'simpang-besar': { height: 66, radius: 46, street: 'dekat', streetHeight: 46, build: simpangBesar },
  'kota-listrik': { height: 78, radius: 42, street: 'dekat', streetHeight: 48, build: kotaListrik },
  'gerbang-kuil': { height: 21, radius: 15, street: 'dekat', streetHeight: 24, build: gerbangKuil },
  'pasar-ikan': { height: 23, radius: 37, street: 'dekat', streetHeight: 19, build: pasarIkan },
  'taman-sakura': { height: 7, radius: 24, street: 'dekat', streetHeight: 11, build: tamanSakura },
  'kebun-binatang': { height: 15, radius: 25, street: 'dekat', streetHeight: 17, build: kebunBinatang },
  'patung-anjing': { height: 7.3, radius: 4, street: 'dekat', streetHeight: 11, build: patungAnjing },
};
