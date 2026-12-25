# Riset: bikin "Kereta Terakhir" dimainkan sampai tamat

Tanggal: 25 Desember 2026. Dokumen pasangannya: [rencana pengembangan](rencana-pengembangan.md).

Pertanyaan yang dijawab: **apa yang bikin orang terus main sampai tujuannya tercapai, dan apa yang harus diubah dari ide awal supaya itu terjadi?**

## 1. Kesimpulan

Ide dasarnya kuat: semua orang langsung paham rasanya ngejar kereta terakhir. Tapi versi sekarang akan habis dalam satu sesi. Lima level dengan durasi sekitar 5 menit cuma memberi kira-kira setengah jam main, dan sesudah rutenya ketahuan tidak ada alasan balik.

Enam perubahan yang gua sarankan, urut dari yang paling berpengaruh:

1. **Beri satu tujuan besar sejak menit pertama.** Jalur kereta ke rumah Dimas akan ditutup permanen 30 malam lagi. Dimas menemukan buku stempel yang belum penuh dan harus mengembalikannya sebelum malam terakhir. Judulnya jadi punya dua arti.
2. **Ganti 5 level lepas jadi 30 malam di satu kota yang sama.** Yang naik level adalah pengetahuan pemain tentang kota itu.
3. **Beri dilema tiap malam: langsung pulang, atau mampir ambil stempel dan berisiko ketinggalan.**
4. **Kalah tetap memajukan cerita.** Malam di warnet atau hotel kapsul membuka adegan yang tidak bisa dilihat dengan cara lain.
5. **Isi waktu di dalam kereta dengan keputusan.** Kalau aturan "1 detik = 5 detik" dipakai apa adanya, sekitar dua pertiga waktu main hanya menunggu.
6. **Sesudah tamat, sediakan Rute Harian** yang sama untuk semua orang, tanpa hukuman kalau bolong sehari.

**Batas janjinya:** tidak ada desain yang bikin semua pemain bertahan. Game besar pun kehilangan mayoritas pemainnya sebelum tamat (bagian 2). Target yang masuk akal adalah persentase tamat yang jelas di atas rata-rata, lalu diukur dan diperbaiki.

### Seberapa kuat buktinya

| Label | Artinya |
|---|---|
| **[Data]** | Angka atau hasil studi dari sumber yang ditautkan |
| **[Kasus]** | Pengalaman satu game atau satu developer; belum tentu berlaku umum |
| **[Simulasi]** | Hasil hitungan gua sendiri, memakai jaringan contoh |
| **[Dugaan]** | Penilaian desain gua; harus diuji ke pemain |

## 2. Kenyataan soal retensi

| Fakta | Angka | Label |
|---|---|---|
| Median retensi hari ke-30 game mobile, 2025 | 0,69–0,79% | [Data] [GameAnalytics](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game) |
| Median retensi hari ke-7 game mobile, 2025 | sedikit di bawah 4%; 10% teratas 11–12% | [Data] sumber sama |
| Retensi hari ke-1 game PC, 25% teratas | 15–16% | [Data] sumber sama |
| Median lama sesi di PC | 18 menit | [Data] sumber sama |
| Pemain Steam yang menamatkan game utama | di hampir separuh game yang diteliti, 10% atau kurang | [Data] [Bailey, 2017](https://link.springer.com/chapter/10.1007/978-3-319-66715-7_65) |
| Contoh: Portal 2 / World of Goo | 55,7% / 18,6% menamatkan | [Data] [Kotaku](https://kotaku.com/one-out-of-two-portal-2-players-on-steam-hasnt-finished-5796282) |

Dua pelajaran:

- **"Tamat" adalah target yang lebih tepat daripada "main terus selamanya".** Game ini punya cerita dengan akhir. Mengejar retensi hari ke-30 ala game gratisan akan mendorong ke mekanik yang tidak cocok, seperti energi, hadiah login, dan notifikasi.
- **Tamat 20–25% dari semua yang mulai sudah bagus** untuk puzzle bercerita. Angka ini target gua sendiri, diletakkan di antara contoh di atas.

## 3. Kenapa orang bertahan

### 3.1 Tiga kebutuhan yang memprediksi mau main lagi

Studi Ryan, Rigby, dan Przybylski menemukan bahwa rasa **mampu** (*competence*), **bebas memilih** (*autonomy*), dan **terhubung** (*relatedness*) masing-masing memprediksi kesenangan dan niat main lagi. [Data] ([makalah 2006](https://www.doi.org/10.1007/S11031-006-9051-8), [ringkasan Universitas Rochester](https://www.rochester.edu/news/printable.php?id=2719)). Bukti untuk "terhubung" di studi itu paling jelas pada game online ramai. Ada juga [tinjauan 2024](https://arxiv.org/html/2405.12639v1) yang mengkritik cara teori ini dipakai di riset game, jadi perlakukan sebagai panduan, bukan rumus.

| Kebutuhan | Di ide awal | Yang ditambahkan |
|---|---|---|
| Mampu | Bintang 1–3 | Pemain hafal kota: gerbong yang pas, pintu pintas, irama jadwal. Hasil malam menjelaskan *kenapa* berhasil atau gagal |
| Bebas memilih | Satu rute benar per level | Minimal dua rute yang bisa sampai, plus pilihan mampir atau pulang |
| Terhubung | Teman mabuk di satu level | Orang yang sama muncul lagi antar malam, dan semuanya hadir di kereta terakhir |

### 3.2 Hadiah bisa merusak rasa suka

Analisis gabungan 128 studi menemukan hadiah yang diberikan karena ikut, karena selesai, atau karena prestasi **menurunkan** motivasi intrinsik (d = −0,40, −0,36, −0,28), sedangkan umpan balik positif **menaikkannya** (d = 0,33). [Data] ([Deci, Koestner, Ryan, 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/)). Studinya bukan tentang game, dan kesimpulannya pernah diperdebatkan peneliti lain.

Untuk game ini: bintang dipakai sebagai umpan balik ("sisa 4 menit, bisa lebih hemat 120 yen"). Bintang **tidak pernah** mengunci bab berikutnya. Tidak ada hadiah login.

### 3.3 Tujuan yang terasa sudah berjalan

- Pada percobaan kartu cuci mobil, kartu yang sudah dicap dua kali ditukar oleh 34% orang, dibanding 19% untuk kartu kosong, padahal sisa capnya sama-sama delapan. [Data, dari sumber sekunder] ([ringkasan](https://en.wikipedia.org/wiki/Goal_pursuit); [PDF asli](https://msbfile03.usc.edu/digitalmeasures/jnunes/intellcont/Endowed%20Progress%20Effect-1.pdf) tidak berhasil gua buka untuk dicek).
- Orang bergerak lebih cepat makin dekat ke hadiah. [Data] ([Kivetz dkk., 2006](https://business.columbia.edu/faculty/research/goal-gradient-hypothesis-resurrected-purchase-acceleration-illusionary-goal)).

Ini cocok sekali dengan stempel stasiun. Budayanya nyata: stempel stasiun pertama muncul tahun 1931 di Stasiun Fukui ([National Geographic](https://nationalgeographic.com/travel/article/practical-guide-to-collecting-japans-eki-train-station-stamps)). Jadi bukunya **sudah berisi 4 stempel** dari pemilik lama saat ditemukan, dan itu juga petunjuk cerita.

### 3.4 Penasaran, dan pengetahuan sebagai kemajuan

Di *Outer Wilds* karakter tidak pernah jadi lebih kuat. Desainernya, Alex Beachum, menyebut pengetahuan sebagai satu-satunya hal yang bernilai di dunianya, dan dunia itu berjalan dengan jamnya sendiri, ada pemain atau tidak. [Kasus] ([Game Developer](https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system)). Jadwal kereta bekerja persis begitu.

Peringatan dari artikel yang sama: mereka pernah membuka game dengan benda jatuh dari langit ke desa, dan itu gagal memancing penasaran karena pemain belum kenal desanya. Jadi misteri buku stempel baru didorong **sesudah** pemain merasakan satu perjalanan pulang yang normal.

### 3.5 Kesulitan yang pas

- Data 95.266 pemain *Angry Birds Dream Blast* di 168 level menunjukkan tingkat lulus level berhubungan dengan tingkat berhenti main. Pemain yang kurang terampil dan kurang tekun pergi lebih dulu. [Data] ([Roohi dkk., 2020](https://arxiv.org/abs/2008.12937)).
- Studi lain menemukan belajar paling cepat saat tingkat berhasil sekitar 85%. [Data] ([Wilson dkk., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579)). Itu berlaku untuk tugas benar/salah yang sederhana, jadi gua pakai hanya sebagai titik awal, bukan aturan.

*Papers, Please* menambah aturan per hari sehingga tekanannya naik bertahap, dan mencampur kejadian yang ditulis tangan dengan isian acak dari aturan hari itu. [Kasus] ([Game Developer](https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-)). Pola "satu malam, satu hal baru" diambil dari sini.

### 3.6 Kebiasaan harian tanpa rasa bersalah

*Wordle* punya satu puzzle per hari yang sama untuk semua orang dan hasil yang bisa dibagikan tanpa membocorkan jawaban. [Kasus] ([UX Magazine](https://uxmag.com/articles/the-fascinating-psychology-tricks-that-make-wordle-so-addictive)).

Tapi hitungan beruntun (*streak*) punya risiko: peneliti Alix Barasch menyatakan orang sering meninggalkan kegiatannya begitu rekornya putus, dan pesan yang menyoroti kegagalan biasanya tidak membantu. [Data] ([Universitas Colorado](https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch)). Karena itu Rute Harian memakai "12 dari 31 hari bulan ini", bukan "beruntun 12 hari".

## 4. Pelajaran dari game pembanding

| Game | Yang relevan | Yang diambil |
|---|---|---|
| **Mini Metro** | Terjual karena konsepnya bisa dipahami dari satu gambar. Versi web gratis disebut penentu hidupnya studio. Setahun lebih mereka bilang "dua-tiga bulan lagi selesai" karena tidak ada rencana lingkup ([postmortem](https://www.gamedeveloper.com/audio/postmortem-dinosaur-polo-club-s-i-mini-metro-i-)) | Demo web gratis sejak awal; daftar potong fitur yang tegas |
| **Mini Motorways** | Sekitar 1,48 juta permainan tantangan harian pada laporan 2021 ([rilis pers](https://gamespress.com/Best-Selling-Strategy-Sim-Mini-Motorways-Speeds-into-the-Holiday-Seaso)) | Mode harian memang dimainkan. Angka ini bukan bukti retensi |
| **The Exit 8** | Game pendek berlatar lorong stasiun Jepang, 3 juta lebih terjual ([PLAYISM](https://playism.com/en/news/2026/0907/1716/)) | Latar stasiun Jepang punya pasar. Bedanya, game itu selesai 15–60 menit |
| **Outer Wilds** | Pengetahuan sebagai kemajuan | Kota yang sama selama 30 malam |
| **Papers, Please** | Aturan bertambah per hari | Satu hal baru per malam |

### Celah pasar

Hasil pencarian Steam untuk tema "kereta terakhir" didominasi horor, misalnya [Suspended: The Unscheduled Stop](https://store.steampowered.com/app/5406380) dan [Midnight Train: New Moon](https://store.steampowered.com/app/4337230). Gua tidak menemukan game yang hangat, lucu, dan soal membaca rute. Pencariannya tidak menyeluruh, jadi anggap ini sinyal bagus, bukan kepastian.

**Soal nama:** hindari judul Inggris "Last Train Home". Itu sudah dipakai [game strategi terbitan THQ Nordic, 2023](https://store.steampowered.com/app/1469610/Last_Train_Home/).

### Kenapa cerita "jalur ditutup" terasa nyata

Penutupan jalur kereta memang jadi peristiwa emosional di Jepang. Saat Jalur Utama Rumoi di Hokkaido berhenti pada 31 Maret 2026, orang berkumpul untuk perjalanan terakhirnya ([Jiji lewat Adnkronos](https://english.adnkronos.com/2026/03/31/jr-hokkaidos-115-year-old-rumoi-main-line-ends-service/)). Ini memberi tenggat yang wajar tanpa penjahat atau kiamat.

## 5. Uji angka: apakah desainnya jalan?

Gua bikin simulasi kecil: 12 stasiun, 4 jalur, 124 kereta, 400 malam acak. Kodenya di [simulasi/jaringan.mjs](simulasi/jaringan.mjs), hasil lengkapnya di [simulasi/hasil.txt](simulasi/hasil.txt). Jaringan dan perilaku botnya buatan gua, jadi pakai polanya; angka persisnya akan berubah.

### 5.1 Skala waktu 1:5 bikin bosan

| Aturan waktu | Lama satu malam | Porsi menunggu dan duduk |
|---|---|---|
| 1:5 terus (ide awal) | 4,8 menit | 67% |
| 1:5 saat jalan, 1:20 di dalam kereta | 3,3 menit | 51% |
| 1:5 saat jalan, 1:20 di kereta dan saat menunggu | 2,4 menit | 33% |

Mempercepat waktu saja tidak cukup; masih sepertiga waktu yang pasif. Sisanya harus diisi keputusan. Praktik nyatanya sudah ada: di peron Tokyo ada peta yang menunjukkan **gerbong mana yang berhenti dekat tangga atau pintu keluar** ([Expat's Guide](https://expatsguide.jp/?p=7725)). Jadi selama kereta jalan, pemain pindah ke gerbong yang tepat. Itu keputusan, dan itu pengetahuan yang menumpuk antar malam.

### 5.2 Kelonggaran waktu adalah tombol kesulitan yang bagus

"Kelonggaran" = selisih antara jam mulai dan jam paling telat yang masih bisa sampai rumah, dalam menit game.

| Tipe pemain (bot) | 0 | 5 | 10 | 15 | 20 | 30 |
|---|---|---|---|---|---|---|
| Baca jadwal, jarang salah (10%) | 88% | 88% | 91% | 92% | 97% | 99% |
| Baca jadwal, sering salah (25%) | 73% | 75% | 77% | 84% | 88% | 94% |
| Cuma lihat peta, jarang salah | 56% | 65% | 69% | 92% | 92% | 98% |
| Cuma lihat peta, sering salah | 50% | 59% | 61% | 80% | 84% | 93% |

Satu angka ini cukup untuk mengatur kesulitan dari ramah (30) sampai tegang (5), dan pada kelonggaran sempit pemain yang membaca jadwal jelas lebih unggul. Artinya kemampuan benar-benar berpengaruh.

### 5.3 Stempel menghasilkan dilema yang sehat

Mampir ke stasiun lain sebelum pulang memakan median 14 menit game. Dengan kelonggaran 15, sekitar 53% stempel masih terkejar; dengan 30, 95%. Jadi pada kelonggaran 15–20 pertanyaan "mampir atau tidak?" memang tidak punya jawaban otomatis.

### 5.4 Yang harus dijaga

Hanya **50%** malam acak yang punya dua pilihan jalur awal. Kalau malam dibuat asal, separuhnya terasa seperti lorong lurus. Malam cerita harus dipilih, dan pembuat Rute Harian harus menolak malam yang cuma punya satu pilihan.

## 6. Penilaian tiap bagian ide awal

| Bagian | Putusan | Alasan |
|---|---|---|
| Kejar kereta terakhir | **Pertahankan** | Langsung dipahami; tegang tanpa kekerasan |
| Isometrik low-poly | **Pertahankan** | Realistis untuk tim kecil, terbaca di layar HP |
| 1 detik = 5 detik | **Ubah** | Lihat 5.1. Waktu berubah sesuai kegiatan |
| Jam jalan saat buka peta | **Pertahankan**, dengan mode Santai | Sumber tegang yang bagus, tapi batas waktu menyulitkan sebagian pemain ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/do-not-make-precise-timing-essential-to-gameplay-offer-alternatives-actions-that-can-be-carried-out-while-paused-or-a-skip-mechanism/)) |
| Lokal vs ekspres | **Pertahankan** | Keputusan terbaik di ide awal |
| Baterai HP | **Pertahankan** | Tukar informasi dengan sumber daya |
| Stamina | **Uji** | Risikonya cuma jadi tombol yang ditahan. Buang kalau M1 tidak membuktikan gunanya |
| Petugas selalu benar | **Pertahankan** | Jaring pengaman untuk pemain bingung |
| Teman mabuk | **Pertahankan, taruh di akhir** | Lucu, tapi AI pendamping mahal dibuat dan bisa bikin kesal |
| 5 level | **Ganti** | Jadi 30 malam dalam 5 bab |
| Kalah = pilih penginapan | **Kembangkan** | Pilihannya realistis ([Time Out Tokyo](https://www.timeout.com/tokyo/things-to-do/things-to-do-in-tokyo-when-youve-missed-the-last-train)); jadikan jalur cerita |
| Koleksi stempel | **Naikkan jadi tujuan utama** | Lihat 3.3 dan 5.3 |
| Mode rute acak | **Kembangkan** | Jadi Rute Harian |

## 7. Titik rawan pemain berhenti

Ini dugaan urutan bahayanya, untuk dicek lewat data uji main. [Dugaan]

| Kapan | Kenapa berhenti | Penangkal |
|---|---|---|
| 60 detik pertama | Loading lama, terlalu banyak teks | Langsung pegang kendali; pelajaran lewat kejadian |
| Malam 1–2 | Tidak paham arah dan peron | Kelonggaran 30; petugas berdiri di jalur utama |
| Sesudah kalah pertama | Merasa dihukum | Kalah membuka adegan; ulang malam dalam 2 detik |
| Malam 8–14 | "Gini lagi, gini lagi" | Hal baru tiap malam; bab 3 mengubah bentuk stasiun |
| Sekitar jam ke-2 | Tujuannya kabur | Pengungkapan besar pertama soal pemilik buku di malam 12 |
| Malam 20–25 | Terlalu sulit | Bantuan opsional; bab tidak dikunci bintang |
| Sesudah tamat | Selesai | Rute Harian dan stempel yang tersisa |

## 8. Tempat rilis

| Tempat | Fakta penting | Peran |
|---|---|---|
| **itch.io** | Game HTML di sana hanya bisa menerima donasi, bukan dijual | Demo dan uji main |
| **CrazyGames** | Wajib berbahasa Inggris dan sesuai PEGI 12 ([syarat](https://docs.crazygames.com/requirements/gameplay/)); unduhan awal ≤50 MB, atau ≤20 MB agar tampil di beranda mobile ([teknis](https://docs.crazygames.com/requirements/technical/)). Patokan bagus: main rata-rata 10+ menit, kembali di hari ke-1 10–15%, konversi 80%+ ([metrik](https://docs.crazygames.com/resources/basic-launch-metrics/)) | Uji demo ke orang asing. Link ke Steam boleh di versi desktop, di menu utama atau akhir demo |
| **Steam** | Biaya US$100 per game, kembali setelah pendapatan US$1.000 ([Steamworks](https://partner.steamgames.com/doc/gettingstarted/appfee)). Refund berlaku untuk main di bawah 2 jam ([kebijakan](https://store.steampowered.com/steam_refunds/)) | Versi penuh berbayar |

**Next Fest:** edisi Februari 2027 **dibatalkan**. Edisi berikutnya 14–21 Juni 2027, pendaftaran tutup 25 April, dan materi harus masuk review paling telat 24 Mei ([Steamworks](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)). Satu game hanya boleh ikut sekali, jadi jangan dipakai kalau demonya belum siap.

**Harga pembanding** (harga normal di toko AS, dicek 25 Desember 2026): The Exit 8 US$3,99 dan Mini Metro US$9,99.

**Ekspektasi pendapatan:** jangan jadikan ini sumber penghasilan utama. Satu ringkasan memperkirakan median pendapatan kotor seumur hidup sebuah game Steam sekitar US$1.100–3.500 ([Steam Page Analyzer](https://www.steampageanalyzer.com/blog/median-steam-game-2026)); perkiraan lain lebih rendah lagi, karena metodenya berbeda.

## 9. Yang belum terjawab

Riset meja tidak bisa membuktikan ini. Jawabannya baru ada setelah prototipe dicoba orang:

1. Apakah membaca papan sambil dikejar jam terasa **seru** atau **bikin stres**?
2. Apakah pindah gerbong terasa sebagai keputusan, atau cuma kerjaan tambahan?
3. Apakah orang mau mampir ambil stempel padahal berisiko?
4. Apakah pemain yang belum pernah naik kereta Jepang paham lokal, ekspres, dan arah?

**Sumber yang cuma gua baca lewat cuplikan hasil pencarian** karena halamannya menolak dibuka: Bailey 2017, Kotaku, makalah Ryan dkk. 2006, Kivetz dkk. 2006, dan UX Magazine. Cek ulang dulu kalau angkanya mau dikutip ke publik.

Yang tidak gua temukan: angka tamat khusus game puzzle isometrik, waktu main rata-rata game pembanding, dan data yang mengukur langsung pengaruh mode harian terhadap retensi.
