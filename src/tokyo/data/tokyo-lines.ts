import type { Line } from '../types.ts';

/** Jalur meniru topologi asli Tokyo; nama, huruf, dan warna semuanya karangan sendiri. */
type Extra = Partial<Pick<Line, 'loop' | 'underground' | 'rapidStops' | 'rapidHeadway'>>;
const ids = (s: string): string[] => s.trim().split(/\s+/);
const line = (id: string, letter: string, name: string, color: string, pattern: Line['pattern'], headway: number, stops: string, extra: Extra = {}): Line =>
  ({ id, letter, name, color, pattern, headway, stops: ids(stops), loop: false, underground: false, ...extra });
const rapid = (rapidHeadway: number, stops: string): Extra => ({ rapidHeadway, rapidStops: ids(stops) });
const under: Extra = { underground: true };

const SURFACE: readonly Line[] = [
  line('cincin', 'O', 'Jalur Cincin', '#d6336c', 'polos', 3,
    `tokyo yurakucho shimbashi hamamatsucho tamachi takanawa-gateway shinagawa osaki gotanda meguro ebisu shibuya harajuku yoyogi shinjuku
     shin-okubo takadanobaba mejiro ikebukuro otsuka sugamo komagome tabata nishi-nippori nippori uguisudani ueno okachimachi akihabara kanda`,
    { loop: true }),
  line('poros', 'P', 'Jalur Poros', '#7c4dff', 'ganda', 4,
    `mitaka kichijoji nishi-ogikubo ogikubo asagaya koenji nakano higashi-nakano okubo shinjuku yoyogi sendagaya shinanomachi yotsuya
     ichigaya iidabashi suidobashi ochanomizu kanda tokyo`,
    rapid(8, 'mitaka kichijoji ogikubo nakano shinjuku yotsuya ochanomizu kanda tokyo')),
  line('pesisir', 'U', 'Jalur Pesisir', '#2f9e44', 'polos', 4,
    `akabane higashi-jujo oji kami-nakazato tabata nishi-nippori nippori uguisudani ueno okachimachi akihabara kanda tokyo yurakucho shimbashi
     hamamatsucho tamachi takanawa-gateway shinagawa oimachi omori kamata`,
    rapid(9, 'akabane tabata ueno akihabara tokyo hamamatsucho shinagawa oimachi kamata')),
  line('teluk', 'K', 'Jalur Teluk', '#e8590c', 'putus', 6,
    `akabane jujo itabashi ikebukuro shinjuku shibuya ebisu osaki oimachi shinagawa-seaside tennozu-isle tokyo-teleport kokusai-tenjijo
     shinonome shin-kiba`),
  line('camar', 'W', 'Jalur Camar', '#00a8cc', 'titik', 5,
    `shimbashi shiodome takeshiba hinode shibaura-futo odaiba-kaihinkoen daiba cruise-terminal telecom-center aomi big-sight ariake
     ariake-tennis shijo-mae shin-toyosu toyosu`),
  line('kamelia', 'D', 'Jalur Kamelia', '#1c7ed6', 'polos', 5,
    `shibuya daikanyama naka-meguro yutenji gakugei-daigaku toritsu-daigaku jiyugaoka den-en-chofu tamagawa shin-maruko musashi-kosugi`,
    rapid(9, 'shibuya naka-meguro jiyugaoka den-en-chofu musashi-kosugi')),
  line('kayu-manis', 'Q', 'Jalur Kayu Manis', '#9a6a12', 'silang', 5,
    `shibuya ikejiri-ohashi sangen-jaya komazawa-daigaku sakura-shimmachi yoga futako-tamagawa`,
    { ...rapid(10, 'shibuya sangen-jaya futako-tamagawa'), ...under }), // aslinya memang bawah tanah, kecuali di ujungnya
  line('senja', 'V', 'Jalur Senja', '#e03131', 'ganda', 5,
    `shinjuku minami-shinjuku sangubashi yoyogi-hachiman yoyogi-uehara higashi-kitazawa shimo-kitazawa setagaya-daita umegaoka gotokuji
     kyodo chitose-funabashi soshigaya-okura seijo-gakuenmae`,
    rapid(8, 'shinjuku yoyogi-uehara shimo-kitazawa kyodo seijo-gakuenmae')),
  line('kenari', 'R', 'Jalur Kenari', '#d4a200', 'putus', 5,
    `ikebukuro shiinamachi higashi-nagasaki ekoda sakuradai nerima nakamurabashi fujimidai nerima-takanodai shakujii-koen`,
    rapid(9, 'ikebukuro nerima shakujii-koen')),
  line('bangau', 'B', 'Jalur Bangau', '#9c36b5', 'titik', 6,
    `ueno nippori shin-mikawashima machiya senju-ohashi keisei-sekiya horikiri-shobuen ohanajaya aoto`,
    rapid(11, 'ueno nippori aoto')),
  line('dermaga', 'X', 'Jalur Dermaga', '#5c7c0a', 'silang', 5,
    `shinagawa kita-shinagawa shimbamba aomono-yokocho samezu tachiaigawa omori-kaigan heiwajima omorimachi umeyashiki keikyu-kamata`,
    rapid(8, 'shinagawa aomono-yokocho heiwajima keikyu-kamata')),
];

const SUBWAY: readonly Line[] = [
  line('lentera', 'J', 'Jalur Lentera', '#0ca678', 'polos', 3,
    `shibuya omotesando gaiemmae aoyama-itchome akasaka-mitsuke tameike-sanno toranomon shimbashi ginza kyobashi nihombashi mitsukoshimae
     kanda suehirocho ueno-hirokoji ueno inaricho tawaramachi asakusa`, under),
  line('nila', 'L', 'Jalur Nila', '#4263eb', 'ganda', 3,
    `nakano-sakaue nishi-shinjuku shinjuku shinjuku-sanchome shinjuku-gyoemmae yotsuya-sanchome yotsuya akasaka-mitsuke kokkai-gijidomae
     kasumigaseki ginza tokyo otemachi awajicho ochanomizu hongo-sanchome korakuen myogadani shin-otsuka ikebukuro`, under),
  line('bambu', 'BM', 'Jalur Bambu', '#82c91e', 'putus', 4,
    `naka-meguro ebisu hiroo roppongi kamiyacho toranomon-hills kasumigaseki hibiya ginza higashi-ginza tsukiji hatchobori kayabacho ningyocho
     kodemmacho akihabara naka-okachimachi ueno iriya minowa minami-senju kita-senju`, under),
  line('mawar', 'MW', 'Jalur Mawar', '#ff7ba9', 'polos', 4,
    `nakano ochiai takadanobaba waseda kagurazaka iidabashi kudanshita takebashi otemachi nihombashi kayabacho monzen-nakacho kiba`,
    under),
  line('cemara', 'CM', 'Jalur Cemara', '#a1887f', 'titik', 4,
    `yoyogi-uehara yoyogi-koen meiji-jingumae omotesando nogizaka akasaka kokkai-gijidomae kasumigaseki hibiya nijubashimae otemachi
     shin-ochanomizu yushima nezu sendagi nishi-nippori machiya kita-senju`, under),
  line('kabut', 'KB', 'Jalur Kabut', '#607d8b', 'ganda', 5,
    `kotake-mukaihara senkawa kanamecho ikebukuro higashi-ikebukuro gokokuji edogawabashi iidabashi ichigaya kojimachi nagatacho sakuradamon
     yurakucho ginza-itchome shintomicho tsukishima toyosu tatsumi shin-kiba`, under),
  line('mentari', 'MT', 'Jalur Mentari', '#ff9f1c', 'silang', 4,
    `shibuya omotesando aoyama-itchome nagatacho hanzomon kudanshita jimbocho otemachi mitsukoshimae suitengumae kiyosumi-shirakawa sumiyoshi
     kinshicho oshiage`, under),
  line('delima', 'DL', 'Jalur Delima', '#ad1457', 'titik', 5,
    `meguro shirokanedai shirokane-takanawa azabu-juban roppongi-itchome tameike-sanno nagatacho yotsuya ichigaya iidabashi korakuen todaimae
     hon-komagome komagome nishigahara oji`, under),
  line('anggrek', 'AG', 'Jalur Anggrek', '#ba68c8', 'polos', 5,
    `kotake-mukaihara senkawa kanamecho ikebukuro zoshigaya nishi-waseda higashi-shinjuku shinjuku-sanchome kita-sando meiji-jingumae shibuya`,
    under),
  line('karang', 'KR', 'Jalur Karang', '#ff6b57', 'putus', 5,
    `gotanda takanawadai sengakuji mita daimon shimbashi higashi-ginza takaracho nihombashi ningyocho higashi-nihombashi asakusabashi kuramae
     asakusa honjo-azumabashi oshiage`, under),
  line('samudra', 'SM', 'Jalur Samudra', '#2b7a8c', 'ganda', 6,
    `meguro shirokanedai shirokane-takanawa mita shibakoen onarimon uchisaiwaicho hibiya otemachi jimbocho suidobashi kasuga hakusan sengoku
     sugamo`, under),
  line('pala', 'PL', 'Jalur Pala', '#8e3b2f', 'silang', 5,
    `shinjuku shinjuku-sanchome akebonobashi ichigaya kudanshita jimbocho ogawamachi iwamotocho bakuro-yokoyama hamacho morishita kikukawa
     sumiyoshi`, under),
  line('zaitun', 'ZT', 'Jalur Zaitun', '#a4a11a', 'titik', 6,
    `nerima shin-egota ochiai-minami-nagasaki nakai higashi-nakano nakano-sakaue nishi-shinjuku-gochome tochomae shinjuku yoyogi
     kokuritsu-kyogijo aoyama-itchome roppongi azabu-juban akabanebashi daimon shiodome tsukiji-shijo kachidoki tsukishima monzen-nakacho
     kiyosumi-shirakawa morishita ryogoku kuramae shin-okachimachi ueno-okachimachi hongo-sanchome kasuga iidabashi ushigome-kagurazaka
     ushigome-yanagicho wakamatsu-kawada higashi-shinjuku shinjuku-nishiguchi`, under),
];

export const LINES: readonly Line[] = [...SURFACE, ...SUBWAY];
