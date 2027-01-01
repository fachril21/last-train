# Rencana langkah 4: tampilan baru dan suara stasiun asli

Status 1 Januari 2027: nomor 1 sampai 4 selesai. Aturan bersamanya: [dev/KONTRAK-LAYAR.md](../dev/KONTRAK-LAYAR.md).

Sisa untuk nomor 5:

- `game/stage.ts` 470 baris, di atas batas 400.
- Stempel baru di minigame masih tulisan, belum gambar capnya.
- HP tegak: panel jawaban petugas menutupi sebagian papan aula.
- Peta HP menampilkan lebih sedikit nama saat baru dibuka karena hurufnya lebih besar.
- Belum dicek: kelancaran di RTX, HP sungguhan, Safari dan Firefox, bunyi cap dengan telinga, dan penilai yang tidak ikut membuat.

## Hasil akhirnya

- Dari judul sampai hasil, semua layar memakai satu gaya: papan jadwal, karcis, dan cap.
- Di aula dan peron terdengar orang dan stasiun sungguhan. Ramai saat jam sibuk, sepi menjelang malam.
- Aturan main, waktu, kamera, dan gerak tidak berubah.

## A. Suara stasiun asli

### Keadaan sekarang

Keramaian yang terdengar sekarang 100% buatan kode: 13 "suara" tiruan yang diputar tiap 7 detik (`audio/engine.ts`). Sistem tempat (aula, peron, kereta), tingkat ramai, tuas Suasana, dan pengecilan saat petugas bicara sudah ada. Jadi yang diganti cukup sumber suaranya.

### Rekaman yang ditemukan

Repo ini publik dan file suaranya ikut tersebar bersama game, jadi hanya CC0 (bebas) dan CC BY (wajib sebut nama) yang dipakai.

| Rekaman | Dipakai untuk | Lisensi | Panjang, ukuran | Cara unduh |
|---|---|---|---|---|
| [Tokyo station](https://freesound.org/people/ula.wav/sounds/506264/), ula.wav: dekat gerbang tiket Stasiun Tokyo | **Aula** (pilihan utama) | CC BY 4.0 | 9:57, 109 MB | Perlu akun Freesound |
| [Sound Effect: Tokyo Station](https://makotohiramatsu.itch.io/tokyo-station), Makoto Hiramatsu: 11 suasana keramaian di sekitar Stasiun Tokyo, Agustus 2022 | **Lapisan ramai** | CC BY 4.0 | 612 MB, satu zip | Gratis, tampaknya tanpa akun |
| [Tokyo-subway](https://freesound.org/people/xserra/sounds/84643/), xserra: dalam stasiun bawah tanah, kereta datang dan berhenti | **Peron**, kalau bagian sebelum keretanya cukup panjang | CC BY 4.0 | 0:45, 7,6 MB | Perlu akun |
| [Stasiun dan peron Tokyo/Chiba](https://freesound.org/people/RutgerMuller/sounds/364902/), RutgerMuller: langkah dan koper | Cadangan | CC0 | 0:15, 8,1 MB | Perlu akun |

Yang diketahui baru dari keterangan halamannya. **Isinya belum didengar siapa pun di proyek ini.**

Tidak dipakai:

- [効果音ラボ](https://soundeffect-lab.info/agreement/): ada rekaman stasiun yang pas, tapi penyebaran ulang filenya dilarang.
- [Busy train station ambience](https://freesound.org/people/TuneSeeker/sounds/802066/): bebas dan ramai, tapi halamannya tidak menyebut Jepang.
- Artlist dan sejenisnya: berbayar, lisensinya bukan CC.

### Hasil unduhan

- **Paket itch.io ternyata direkam di luar stasiun** dan nyaris tanpa suara orang yang bisa dibuktikan dari pengukuran. Hanya cocok untuk peron layang.
- Empat rekaman lain diunduh dari archive.org (radio aporee), tanpa akun. Ochanomizu, Ueno, dan toserba Hanshin dipakai.
- **Peron JR Shinjuku dicoret:** pengumuman dan melodinya hampir tidak berhenti, tidak ada 40 detik yang bersih.
- Rekaman Freesound tidak lagi wajib. Berguna kalau calon aula atau peron yang ada tidak cocok.
- Tiga rekaman yang terpilih beserta sumber dan lisensinya: [dev/suara/README.md](../dev/suara/README.md). Calon lain dan halaman pilihnya sudah dibuang. Potongan Ueno CC BY-SA, jadi tetap berlisensi sama.

### Yang harus disaring dari rekaman

| Masalah | Penanganan |
|---|---|
| Pengumuman asli menyebut stasiun atau kereta sungguhan, padahal pemain mencari petunjuk dari pengumuman | Ambil bagian tanpa pengumuman yang jelas |
| Melodi keberangkatan asli bisa punya hak cipta sendiri, terpisah dari lisensi rekamannya | Bagian yang ada melodi atau musiknya dibuang |
| Obrolan pribadi yang terdengar jelas | Pilih bagian yang hanya gumam |
| Bunyi gerbang atau kereta bentrok dengan kejadian di game | Bagian kereta datang dibuang. Bunyi gerbang jauh boleh |

Gua tidak bisa mendengar. Gua bisa menandai musik dan pengumuman dari grafik suaranya, tapi **yang memutuskan telinga lu**: gua siapkan halaman kecil berisi 2-3 potongan per tempat, lu pilih.

### Cara kerjanya di game

Tiga putaran stereo, sekitar 40 detik, mp3 seperti suara pengumuman:

| Lapisan | Kapan terdengar |
|---|---|
| `aula` | Selalu di aula, pelan |
| `peron` | Selalu di peron, pelan |
| `ramai` | Ditambah menurut kepadatan stasiun dan jam. Di kereta tipis dan teredam |

- Sambungan putaran dihaluskan dengan fungsi `seamless` yang sudah ada, dan mulainya dari titik acak.
- Dimuat setelah klik pertama, jadi tidak menahan layar judul. Sebelum siap, atau kalau gagal dimuat, gumam buatan yang lama tetap dipakai.
- Tetap ikut tuas Suasana, jeda, dan mengecil saat pengumuman. Tidak ada pengaturan baru.
- Angin, dengung, jangkrik, dan bunyi rel tetap buatan kode.
- Kredit pembuatnya ditulis di Pengaturan, di bawah kredit suara yang sudah ada, termasuk keterangan bahwa rekamannya dipotong dan diolah.

File yang disentuh: `audio/{engine,ambience,index}.ts`, `ui/pengaturan.ts`, `public/suara/suasana/`, satu skrip pemotong di `dev/suara/`, dan tesnya. File mentah tidak masuk git.

## B. Tampilan baru

Sumbernya contoh yang sudah disetujui: `dev/menu/` dan `dev/seni/{hud,hp}/`.

| Layar | Yang dikerjakan | Yang belum ada di contoh |
|---|---|---|
| **Judul** | Papan jadwal, latar peron Gotokuji hidup, transisi ke peta paling lama 0,6 detik | Hasil Rute Harian hari ini di barisnya, kode teman yang salah |
| **HP** | Peta dan kartu tujuan bergaya baru | Tidak ada, tinggal dipindah |
| **Layar main** | Karcis tujuan, jam, tenaga, tombol, nama stasiun | Lihat di bawah |
| **Hasil** | Cap dulu, rincian kemudian, tombol utama menurut hasil | Fakta baru di Catatan, selisih dengan teman |

**Layar main perlu disesuaikan, bukan disalin.** Contohnya dibuat sebelum mekanik berubah, jadi masih memuat "ke peron 2" dan "HP tiba 18:05". Keduanya dibuang karena membocorkan jawaban. Panel langkah hanya muncul setelah bertanya ke petugas atau saat pelajaran pertama, seperti sekarang.

Yang dirancang baru dengan gaya yang sama: panel di kereta, minigame melodi, lawan, tombol lompat stasiun, dan analog. Nama stasiun dipindah supaya tidak menutupi papan jadwal aula.

Keputusan untuk layar hasil, kecuali lu bilang lain:

- **Mepet** = tiba kurang dari 3 menit sebelum janji. Tetap menang.
- "8 dari 260 stasiun" pindah ke buku stempel di langkah 5. Sampai itu jadi, tetap di layar hasil.
- Cap di hasil memakai gambar yang sama dengan buku stempel nanti.
- Ada bunyi cap, dibuat kode seperti efek lain.

## Urutan kerja

| # | Pekerjaan | Siapa | Berhenti? |
|---|---|---|---|
| 0 | Simpan pekerjaan sekarang ke git di branch `mekanik` | Gua, kalau lu izinkan | |
| 1 | Unduh rekaman | Lu untuk Freesound, gua untuk itch.io kalau diizinkan | **Ya** |
| 2 | Kunci bersama: warna, huruf, dan bentuk dasar di satu file, plus data baru untuk layar | Gua | |
| 3a | Judul | Paralel | |
| 3b | HP dan peta | Paralel | |
| 3c | Layar main, panel kereta, minigame | Paralel | |
| 3d | Hasil | Paralel | |
| 3e | Potong rekaman dan halaman pilih suara | Paralel | **Ya, lu dengarkan** |
| 4 | Pasang suara pilihan, rapikan CSS lama yang tidak dipakai | Gua | |
| 5 | Tes, review kode, dan penilai yang tidak ikut membuat | | **Ya, lu mainkan** |

Nomor 2 dan 3a-3d tidak menunggu rekaman. Perkiraan 2-3 jam kerja, di luar waktu lu mengunduh dan memilih.

## Selesai kalau

- Judul ke peta tetap satu klik, dan judul bisa dipakai sebelum latar 3D siap.
- Tidak ada rute, peron, atau jam tiba yang bocor di layar mana pun. Ini dijaga tes.
- Teks minimal 18 px di 1080p, kontras minimal 4,5:1, semua layar bisa dipakai dengan keyboard.
- Nama stasiun terpanjang muat di 1024, 1440, dan 1920 piksel. Kontrol sentuh tetap jalan.
- Di aula, peron, dan kereta suaranya berbeda. Jam sibuk jelas lebih ramai daripada malam, dan sambungannya tidak terdengar.
- Pengumuman tetap paling jelas saat jam sibuk.
- Ketiga putaran di bawah 3 MB total. Kalau gagal dimuat, game tetap bersuara.
- Semua tes lolos dan kelancaran tidak turun.

## Risiko

| Risiko | Penanganan |
|---|---|
| Rekaman Stasiun Tokyo penuh pengumuman atau melodi | Ambil potongan pendek dari 10 menit, atau pakai paket itch.io. Kalau semuanya tidak bersih, gua lapor dulu |
| Memori: 40 detik stereo jadi sekitar 15 MB, tiga putaran 46 MB | Kalau terasa berat di laptop biasa, putarannya dipendekkan |
| Putaran pendek terasa berulang | Panjang tiap putaran dibuat beda supaya gabungannya jarang sama |
| Tes browser mencari nama elemen lama | Nama yang dipakai tes dipertahankan kalau masih masuk akal. Sisanya tesnya ikut diperbarui |
| Latar judul berat di grafis bawaan | Pakai pilihan kualitas yang sudah ada |

## Tidak dibuat sekarang

Buku stempel (langkah 5), kereta gaya baru, stasiun lain, suara orang yang berasal dari posisi tertentu, rekaman berbeda untuk tiap stasiun, dan musik menu.
