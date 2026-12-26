/** Cara baca kana: hiragana, dan katakana untuk kata serapan. Ditulis menurut bunyinya, karena dibacakan mesin suara. */
const pairs = (s: string): Readonly<Record<string, string>> => Object.fromEntries(s.trim().split('\n').flatMap((row) => row.trim().split(/ {2,}/)).map((p) => p.split(' ') as [string, string]));

export const STATION_KANA = pairs(`
  tokyo とうきょう  yurakucho ゆうらくちょう  shimbashi しんばし  hamamatsucho はままつちょう  tamachi たまち  takanawa-gateway たかなわゲートウェイ
  shinagawa しながわ  osaki おおさき  gotanda ごたんだ  meguro めぐろ  ebisu えびす  shibuya しぶや  harajuku はらじゅく  yoyogi よよぎ
  shinjuku しんじゅく  shin-okubo しんおおくぼ  takadanobaba たかだのばば  mejiro めじろ  ikebukuro いけぶくろ  otsuka おおつか  sugamo すがも
  komagome こまごめ  tabata たばた  nishi-nippori にしにっぽり  nippori にっぽり  uguisudani うぐいすだに  ueno うえの  okachimachi おかちまち
  akihabara あきはばら  kanda かんだ  mitaka みたか  kichijoji きちじょうじ  nishi-ogikubo にしおぎくぼ  ogikubo おぎくぼ  asagaya あさがや
  koenji こうえんじ  nakano なかの  higashi-nakano ひがしなかの  okubo おおくぼ  sendagaya せんだがや  shinanomachi しなのまち
  shiinamachi しいなまち  higashi-nagasaki ひがしながさき  ekoda えこだ  sakuradai さくらだい  nerima ねりま  nakamurabashi なかむらばし
  fujimidai ふじみだい  nerima-takanodai ねりまたかのだい  shakujii-koen しゃくじいこうえん  minami-shinjuku みなみしんじゅく  sangubashi さんぐうばし
  yoyogi-hachiman よよぎはちまん  yoyogi-uehara よよぎうえはら  higashi-kitazawa ひがしきたざわ  shimo-kitazawa しもきたざわ
  setagaya-daita せたがやだいた  umegaoka うめがおか  gotokuji ごうとくじ  kyodo きょうどう  chitose-funabashi ちとせふなばし
  soshigaya-okura そしがやおおくら  seijo-gakuenmae せいじょうがくえんまえ  daikanyama だいかんやま  naka-meguro なかめぐろ  yutenji ゆうてんじ
  gakugei-daigaku がくげいだいがく  toritsu-daigaku とりつだいがく  jiyugaoka じゆうがおか  den-en-chofu でんえんちょうふ  tamagawa たまがわ
  shin-maruko しんまるこ  musashi-kosugi むさしこすぎ  ikejiri-ohashi いけじりおおはし  sangen-jaya さんげんじゃや  komazawa-daigaku こまざわだいがく
  sakura-shimmachi さくらしんまち  yoga ようが  futako-tamagawa ふたこたまがわ  akabane あかばね  higashi-jujo ひがしじゅうじょう  oji おうじ
  kami-nakazato かみなかざと  oimachi おおいまち  omori おおもり  kamata かまた  jujo じゅうじょう  itabashi いたばし
  shinagawa-seaside しながわシーサイド  tennozu-isle てんのうずアイル  tokyo-teleport とうきょうテレポート  kokusai-tenjijo こくさいてんじじょう
  shinonome しののめ  shin-kiba しんきば  kita-shinagawa きたしながわ  shimbamba しんばんば  aomono-yokocho あおものよこちょう  samezu さめず
  tachiaigawa たちあいがわ  omori-kaigan おおもりかいがん  heiwajima へいわじま  omorimachi おおもりまち  umeyashiki うめやしき
  keikyu-kamata けいきゅうかまた  shiodome しおどめ  takeshiba たけしば  hinode ひので  shibaura-futo しばうらふとう
  odaiba-kaihinkoen おだいばかいひんこうえん  daiba だいば  cruise-terminal とうきょうこくさいクルーズターミナル  telecom-center テレコムセンター
  aomi あおみ  big-sight とうきょうビッグサイト  ariake ありあけ  ariake-tennis ありあけテニスのもり  shijo-mae しじょうまえ
  shin-toyosu しんとよす  toyosu とよす  tatsumi たつみ  tsukishima つきしま  kachidoki かちどき  tsukiji-shijo つきじしじょう
  shin-mikawashima しんみかわしま  machiya まちや  senju-ohashi せんじゅおおはし  keisei-sekiya けいせいせきや  horikiri-shobuen ほりきりしょうぶえん
  ohanajaya おはなじゃや  aoto あおと  kita-senju きたせんじゅ  minami-senju みなみせんじゅ  minowa みのわ  iriya いりや
  naka-okachimachi なかおかちまち  ueno-hirokoji うえのひろこうじ  ueno-okachimachi うえのおかちまち  suehirocho すえひろちょう  inaricho いなりちょう
  tawaramachi たわらまち  asakusa あさくさ  honjo-azumabashi ほんじょあずまばし  oshiage おしあげ  kinshicho きんしちょう  sumiyoshi すみよし
  kiyosumi-shirakawa きよすみしらかわ  monzen-nakacho もんぜんなかちょう  kiba きば  morishita もりした  kikukawa きくかわ  ryogoku りょうごく
  kuramae くらまえ  shin-okachimachi しんおかちまち  asakusabashi あさくさばし  higashi-nihombashi ひがしにほんばし  bakuro-yokoyama ばくろよこやま
  hamacho はまちょう  ginza ぎんざ  higashi-ginza ひがしぎんざ  ginza-itchome ぎんざいっちょうめ  kyobashi きょうばし  takaracho たからちょう
  nihombashi にほんばし  mitsukoshimae みつこしまえ  kayabacho かやばちょう  hatchobori はっちょうぼり  ningyocho にんぎょうちょう
  kodemmacho こでんまちょう  suitengumae すいてんぐうまえ  shintomicho しんとみちょう  tsukiji つきじ  otemachi おおてまち  takebashi たけばし
  nijubashimae にじゅうばしまえ  hibiya ひびや  uchisaiwaicho うちさいわいちょう  sakuradamon さくらだもん  kasumigaseki かすみがせき
  awajicho あわじちょう  ogawamachi おがわまち  shin-ochanomizu しんおちゃのみず  ochanomizu おちゃのみず  iwamotocho いわもとちょう
  jimbocho じんぼうちょう  kudanshita くだんした  suidobashi すいどうばし  iidabashi いいだばし  ichigaya いちがや  kojimachi こうじまち
  hanzomon はんぞうもん  nagatacho ながたちょう  kokkai-gijidomae こっかいぎじどうまえ  akasaka-mitsuke あかさかみつけ  akasaka あかさか
  tameike-sanno ためいけさんのう  toranomon とらのもん  toranomon-hills とらのもんヒルズ  kamiyacho かみやちょう  onarimon おなりもん
  shibakoen しばこうえん  daimon だいもん  mita みた  sengakuji せんがくじ  takanawadai たかなわだい  shirokane-takanawa しろかねたかなわ
  shirokanedai しろかねだい  akabanebashi あかばねばし  azabu-juban あざぶじゅうばん  roppongi ろっぽんぎ  roppongi-itchome ろっぽんぎいっちょうめ
  hiroo ひろお  nogizaka のぎざか  omotesando おもてさんどう  gaiemmae がいえんまえ  aoyama-itchome あおやまいっちょうめ
  kokuritsu-kyogijo こくりつきょうぎじょう  yoyogi-koen よよぎこうえん  meiji-jingumae めいじじんぐうまえ  kita-sando きたさんどう
  nakano-sakaue なかのさかうえ  nishi-shinjuku にししんじゅく  nishi-shinjuku-gochome にししんじゅくごちょうめ  tochomae とちょうまえ
  shinjuku-nishiguchi しんじゅくにしぐち  shinjuku-sanchome しんじゅくさんちょうめ  shinjuku-gyoemmae しんじゅくぎょえんまえ
  yotsuya-sanchome よつやさんちょうめ  yotsuya よつや  akebonobashi あけぼのばし  higashi-shinjuku ひがししんじゅく  wakamatsu-kawada わかまつかわだ
  ushigome-yanagicho うしごめやなぎちょう  ushigome-kagurazaka うしごめかぐらざか  kagurazaka かぐらざか  waseda わせだ  nishi-waseda にしわせだ
  ochiai おちあい  nakai なかい  ochiai-minami-nagasaki おちあいみなみながさき  shin-egota しんえごた  kasuga かすが  korakuen こうらくえん
  hongo-sanchome ほんごうさんちょうめ  todaimae とうだいまえ  hon-komagome ほんこまごめ  nishigahara にしがはら  hakusan はくさん  sengoku せんごく
  yushima ゆしま  nezu ねづ  sendagi せんだぎ  myogadani みょうがだに  shin-otsuka しんおおつか  edogawabashi えどがわばし  gokokuji ごこくじ
  higashi-ikebukuro ひがしいけぶくろ  zoshigaya ぞうしがや  kanamecho かなめちょう  senkawa せんかわ  kotake-mukaihara こたけむかいはら
`);

/** Nama Jepang jalur, karangan sendiri menurut arti nama Indonesianya; bukan nama jalur asli. */
export const LINE_JA: Readonly<Record<string, { readonly ja: string; readonly kana: string }>> = {
  cincin: { ja: '円環線', kana: 'えんかんせん' }, poros: { ja: '主軸線', kana: 'しゅじくせん' }, pesisir: { ja: '海辺線', kana: 'うみべせん' },
  teluk: { ja: '入江線', kana: 'いりえせん' }, camar: { ja: '海鳥線', kana: 'うみどりせん' }, kamelia: { ja: '椿線', kana: 'つばきせん' },
  'kayu-manis': { ja: 'シナモン線', kana: 'シナモンせん' }, senja: { ja: '夕暮れ線', kana: 'ゆうぐれせん' }, kenari: { ja: 'カナリア線', kana: 'カナリアせん' },
  bangau: { ja: '千鶴線', kana: 'ちづるせん' }, dermaga: { ja: '波止場線', kana: 'はとばせん' }, lentera: { ja: '提灯線', kana: 'ちょうちんせん' },
  nila: { ja: '藍色線', kana: 'あいいろせん' }, bambu: { ja: '若竹線', kana: 'わかたけせん' }, mawar: { ja: '野ばら線', kana: 'のばらせん' },
  cemara: { ja: '松葉線', kana: 'まつばせん' }, kabut: { ja: '薄霧線', kana: 'うすぎりせん' }, mentari: { ja: '太陽線', kana: 'たいようせん' },
  delima: { ja: 'ざくろ線', kana: 'ざくろせん' }, anggrek: { ja: '蘭花線', kana: 'らんかせん' }, karang: { ja: '珊瑚線', kana: 'さんごせん' },
  samudra: { ja: '海原線', kana: 'うなばらせん' }, pala: { ja: 'ナツメグ線', kana: 'ナツメグせん' }, zaitun: { ja: 'オリーブ線', kana: 'オリーブせん' },
};
