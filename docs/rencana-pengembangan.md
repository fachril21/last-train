# Kereta Terakhir — rencana pengembangan

Versi 0.1, 25 Desember 2026. Dasar keputusannya ada di [riset.md](riset.md).

Angka bertanda **[A]** adalah asumsi awal yang harus dikunci lewat uji main. Status semua fitur: dirancang, belum ada kode game.

## 1. Ringkasan

> Jalur kereta ke rumah lu akan ditutup 30 malam lagi. Tiap malam, sampai rumah sebelum kereta terakhir lewat, dan penuhi buku stempel milik orang yang belum lu kenal.

| | |
|---|---|
| Genre | Puzzle rute 3D berpacu waktu, kamera isometrik |
| Pemain | 13+, suka puzzle santai-tegang, Jepang, atau kereta. Tidak perlu pernah naik kereta Jepang |
| Platform | Demo web gratis, lalu versi penuh di Steam (Windows). HP lewat web |
| Kontrol | WASD atau klik lantai; tap di HP |
| Satu malam | 3–5 menit |
| Satu sesi ideal | 3 malam, sekitar 15 menit |
| Sampai tamat | ±5 jam; buku penuh ±7 jam (hitungan di 3.4) |
| Teknologi | three.js, TypeScript, Vite |
| Bahasa rilis | Indonesia dan Inggris |
| Tim | **[A]** satu orang, 12–15 jam per minggu, dibantu Claude Code |

### Pilar desain

Dipakai untuk memutuskan saat ragu.

1. **Pemain yang makin pintar, bukan karakternya.** Tidak ada upgrade kecepatan atau poin yang bisa dibeli.
2. **Selalu ada dua jawaban yang masuk akal.** Malam dengan satu rute benar tidak boleh rilis, kecuali tutorial.
3. **Ketinggalan kereta itu cerita, bukan hukuman.** Tidak ada layar "GAME OVER".
4. **Tidak ada waktu kosong.** Kalau pemain menunggu lebih dari 5 detik tanpa pilihan, itu bug.
5. **Hangat, bukan horor.** Stasiun malam terasa sepi tapi ramah.

## 2. Cerita dan tujuan

**Dimas**, karyawan baru, ditugaskan ke kantor klien yang berbeda tiap hari. Itu sebabnya titik mulainya berganti, sedangkan rumahnya selalu di Stasiun **Hoshi**.

Malam 1, Dimas ketiduran setelah acara kantor dan nyaris ketinggalan kereta. Di kursi sebelahnya ada **buku stempel 24 halaman yang sudah terisi 4**. Pengumuman berbunyi: Jalur Hoshi berhenti beroperasi 30 malam lagi.

- **Tujuan utama:** kembalikan buku itu ke pemiliknya sebelum kereta yang benar-benar terakhir.
- **Kejutan (malam 12):** keempat stempel lama berasal dari stasiun yang sudah tidak ada.
- **Kejutan (malam 24):** pemiliknya, **Bu Sumire**, adalah suara pengumuman yang didengar pemain sejak malam 1.
- **Malam 30:** semua orang yang pernah dibantu pemain ada di kereta terakhir. Jumlah stempel menentukan siapa yang hadir dan apa yang diceritakan.

Tokoh tetap: **Pak Oda** (petugas yang selalu benar), **Riko** (rekan kantor, si teman mabuk di bab 5), Bu Sumire, dan 8 penumpang langganan yang masing-masing punya satu stempel cerita.

## 3. Cara pemain ditahan sampai tamat

### 3.1 Loop berlapis

| Rentang | Yang dikejar | Yang bikin lanjut |
|---|---|---|
| Detik | Baca papan, lari, pilih gerbong, masuk sebelum pintu tutup | Suara, pintu, napas lega |
| 3–5 menit | Sampai Hoshi | "Tadi harusnya bisa sekalian ambil stempel" |
| 15 menit | 3 malam | Ujung tiap malam menyisakan satu pertanyaan |
| Satu bab | 6 malam, wilayah kota baru | Peta yang tadinya asing jadi hafal |
| Seluruh game | Buku penuh sebelum malam 30 | Hitungan mundur dan nasib Jalur Hoshi |
| Sesudah tamat | Rute Harian, stempel sisa | Tantangan yang sama untuk semua orang |

### 3.2 Keputusan inti tiap malam

```text
Lihat jam dan peta
      |
      +-- Pulang langsung  -> aman, sampai rumah, cerita maju
      |
      +-- Mampir stempel   -> buku terisi, tapi bisa ketinggalan kereta
                                   |
                                   +-- ketinggalan -> malam di luar:
                                       adegan dan petunjuk khusus,
                                       lalu cerita tetap maju
```

### 3.3 Aturan yang menjaga pemain

- Bab terbuka setelah 6 malam dilalui, **menang atau kalah**. Bintang tidak mengunci apa pun.
- Tiap malam bisa diulang dari kalender. Mengulang dari awal malam butuh kurang dari 2 detik.
- Hasil malam menyebut satu sebab yang jelas, misalnya "Naik ekspres, padahal Hana cuma dilewati".
- Dua kali kalah di malam yang sama: Pak Oda menawarkan bantuan (kelonggaran +10 menit). Boleh ditolak.
- Kalau balik setelah 3 hari atau lebih: ringkasan dua kalimat tentang cerita dan tujuan.
- **Tidak dipakai:** energi, hadiah login, streak yang bisa putus, notifikasi memaksa, transaksi dalam game.

### 3.4 Hitungan lama main

| Bagian | Hitungan | Menit |
|---|---|---|
| 30 malam pertama kali | 30 × 5 | 150 |
| Mengulang karena kalah | 40% malam × 5 **[A]** | 60 |
| Adegan dan dialog | 30 × 1,5 | 45 |
| Kembali untuk stempel | 10 × 5 **[A]** | 50 |
| **Sampai tamat** | | **±305 (5 jam)** |
| Memenuhi buku dan adegan malam di luar | | +120 (total ±7 jam) |

Dengan 3 malam per sesi, tamat butuh sekitar 10 sesi. Rute Harian menambah 3–5 menit per hari sesudahnya.

## 4. Mekanik

### 4.1 Waktu

| Kegiatan | Skala (nyata : game) |
|---|---|
| Jalan, buka peta, tanya petugas | 1 : 5 |
| Di dalam kereta | 1 : 20, melambat ke 1 : 5 saat pintu terbuka |
| Duduk di bangku peron | 1 : 20, berhenti otomatis saat kereta masuk |

Kelonggaran waktu (selisih dari jam mulai paling telat yang masih mungkin) adalah **satu-satunya** tombol kesulitan utama:

| | Bab 1 | Bab 2 | Bab 3 | Bab 4 | Bab 5 |
|---|---|---|---|---|---|
| Kelonggaran, menit game **[A]** | 30–25 | 25–20 | 20–15 | 20–15 | 15–10 |
| Target berhasil di percobaan pertama **[A]** | 90% | 85% | 80% | 75% | 65% |

### 4.2 Kereta dan gerbong

- Tiap kereta punya jalur (warna dan huruf), arah, jenis, dan 6 gerbong.
- **Lokal** berhenti di semua stasiun. **Ekspres** melewati stasiun kecil.
- **Pilih gerbong:** tangga di stasiun tujuan dekat gerbong tertentu. Gerbong pas menghemat sampai 2 menit game. Pemain bisa pindah gerbong saat kereta jalan.
- Setelah ditemukan, fakta itu tercatat otomatis di **Catatan Dimas**. Inilah bentuk "naik level" di game ini.
- Salah naik tidak langsung kalah. Turun di stasiun berikutnya dan cari jalan lagi.

### 4.3 Informasi

| Sumber | Biaya | Bisa salah? |
|---|---|---|
| Papan dan peta stasiun | Waktu berhenti untuk membaca | Tidak |
| Pengumuman suara (dengan teks) | Gratis, tapi sebentar | Tidak |
| Aplikasi rute di HP | 4% baterai per pencarian **[A]**, mulai 20% | Tidak tahu gangguan terbaru |
| Pak Oda dan petugas | Antre 2–4 menit game | Tidak pernah |
| Penumpang | 1 menit game | Kadang; gaya bicaranya memberi tanda |

### 4.4 Lari

Bar stamina habis dalam 6 detik dan pulih dalam 10 **[A]**. Berlari di tangga menghabiskan dua kali lipat. **Fitur ini dibuang** kalau di uji M1 pemain hanya menahan tombolnya terus.

### 4.5 Stempel

- 24 halaman = 4 lama + 12 stasiun + 8 cerita. Pemain mengumpulkan 20.
- Meja stempel sengaja diletakkan jauh dari jalur transit, dan butuh 2 menit game.
- Stempel yang didapat **tetap tersimpan walau kemudian ketinggalan kereta**, jadi nekat tidak pernah sia-sia.

### 4.6 Malam di luar

| Pilihan | Yang didapat |
|---|---|
| Warnet | Petunjuk tentang stasiun lama |
| Hotel kapsul | Ngobrol dengan penumpang langganan |
| Jalan kaki | Pemandangan jalur dari luar, jalan pintas baru |

Ada 9 adegan pendek (3 per pilihan). Petunjuk penting juga bisa ditemukan lewat jalur menang, supaya tidak ada yang harus kalah untuk paham cerita.

### 4.7 Bintang

Satu bintang untuk tiap syarat: sisa waktu, ongkos, baterai. Ketiganya sulit diraih bersamaan, dan boleh dikumpulkan di percobaan berbeda.

### 4.8 Rute Harian (terbuka setelah bab 2)

- Satu malam per tanggal, sama untuk semua orang, asal dan tujuan acak.
- Hasil bisa dibagikan sebagai teks tanpa bocoran:

```text
Kereta Terakhir #48
🚶🟦🟦🔁🟩⚡🟩🏠
Sampai 00:21, sisa 6 menit
```

- Kemajuan ditulis "12 dari 31 hari bulan ini". Hari yang terlewat bisa dimainkan kapan saja di bulan itu.
- Tanpa papan peringkat online di versi 1.0: butuh server dan gampang dicurangi.

## 5. Isi game

### 5.1 Kota

12 stasiun dan 4 jalur, sama dengan yang diuji di [simulasi](simulasi/jaringan.mjs).

| Jalur | Stasiun | Ekspres berhenti di |
|---|---|---|
| **H** Hoshi (ditutup) | Kaze, Mori, Chuo, Hana, Kita, Hoshi | Kaze, Chuo, Kita, Hoshi |
| **M** Minato | Umi, Shio, Chuo, Ichi, Take | Umi, Chuo, Take |
| **Y** Yama | Take, Ishi, Kita, Mine | – |
| **K** Kawa | Shio, Mori, Ichi, Ishi, Hana | – |

Tiga ukuran bangunan: kecil (6 stasiun, 1 lantai), sedang (4, 2 lantai), besar (Kita dan Chuo). Semua dirakit dari modul yang sama; pembedanya warna, papan, toko, cuaca, dan satu benda khas per stasiun.

### 5.2 Tiga puluh malam

| Malam | Hal baru | Cerita |
|---|---|---|
| **Bab 1: Karyawan baru** | *Arah dan peron* | |
| 1 | Jalan, papan, naik kereta ke arah yang benar | Buku ditemukan |
| 2 | Dua peron, arah berlawanan | Kenal Pak Oda |
| 3 | Lari dan pintu yang menutup | Pengumuman penutupan |
| 4 | Meja stempel pertama, sejalan dengan rute | Kenapa ada orang mengumpulkan ini? |
| 5 | Pilih gerbong | Penumpang langganan pertama |
| 6 | Mampir berisiko pertama | Nama "S." di sampul |
| **Bab 2: Hafal jalan** | *Transit dan jenis kereta* | |
| 7 | Satu transit | Pindah kantor klien |
| 8 | Lokal vs ekspres | Kakek yang selalu naik lokal |
| 9 | Baterai dan aplikasi rute | Pesan dari Riko |
| 10 | Bertanya ke penumpang | Dua orang memberi jawaban berbeda |
| 11 | Ongkos: murah atau cepat | Gajian masih lama |
| 12 | Gabungan bab 2 | **Stempel lama itu dari stasiun yang sudah tiada** |
| **Bab 3: Bawah tanah** | *Stasiun dua lantai* | |
| 13 | Lantai bawah dan tangga | Chuo di malam hari |
| 14 | Pintu keluar yang salah | Anak dari penjual di kios |
| 15 | Eskalator mati | Petugas kebersihan |
| 16 | Koridor yang tutup jam tertentu | Pintu ke peron lama |
| 17 | Jalan pintas dari catatan sendiri | Foto lama Jalur Hoshi |
| 18 | Gabungan bab 3 | Pegawai yang mengenali tulisan tangan "S." |
| **Bab 4: Gangguan** | *Rencana berubah di tengah jalan* | |
| 19 | Satu jalur terlambat | Hujan pertama |
| 20 | Satu jalur berhenti | Penumpang saling membantu |
| 21 | Ekspres berubah jadi lokal | Riko mau menyerah kerja |
| 22 | Kereta penuh, harus tunggu berikutnya | Festival |
| 23 | HP mati sejak awal | Hanya papan dan suara |
| 24 | Gabungan bab 4, salju | **Bu Sumire adalah suara pengumuman** |
| **Bab 5: Kereta terakhir** | *Semua digabung* | |
| 25 | Menggandeng Riko yang mabuk | Kebalikan malam 1 |
| 26 | Riko dan transit | Riko cerita jujur |
| 27 | Mengantar titipan sebelum pulang | Mengundang orang-orang |
| 28 | Semua ekspres dihapus dari jadwal | Papan mulai diturunkan |
| 29 | Malam tersulit | Mencari Bu Sumire |
| 30 | Kereta yang benar-benar terakhir, kelonggaran 20 | Penutup |

Malam 30 sengaja lebih longgar daripada malam 29: tegangnya datang dari cerita. Kalau tetap ketinggalan, ada adegan khusus dan malam itu bisa langsung diulang.

### 5.3 Tampilan dan suara

- **Warna:** malam biru tua dan lampu hangat. Warna jenuh **hanya** untuk jalur kereta dan hal yang bisa dipakai.
- **Jangan andalkan warna saja:** tiap jalur punya huruf dan pola garis.
- **Papan** dua bahasa: nama Jepang fiktif, dan bahasa pilihan pemain dengan ukuran yang sama jelas.
- **Suara:** tiap stasiun punya nada keberangkatan sendiri, jadi pemain bisa mengenali stasiun lewat telinga. Musik menipis saat waktu hampir habis.
- **Hukum:** jangan memakai nama, logo, desain papan, nada, atau stempel dari operator asli. Semua dibuat sendiri, dan sumber tiap aset dicatat.

### 5.4 Aksesibilitas

Mode **Santai** (jam berhenti saat baca peta atau dialog, kelonggaran +15), ukuran teks 3 tingkat, pola jalur untuk buta warna, teks untuk semua suara, kontrol penuh dengan keyboard atau satu tangan, dan pengurang gerakan kamera. Mode Santai membuka semua cerita dan akhir yang sama.

## 6. Teknis

### 6.1 Struktur

Logika game dipisah total dari three.js supaya bisa dites tanpa browser.

```text
src/
  core/      jam, jadwal, graph, pencari rute, RNG ber-seed, aturan malam
  world/     stasiun modular, kereta, pemain, penumpang, kamera
  ui/        HUD, peta, HP, dialog, buku stempel (HTML/CSS)
  content/   kota.json, malam/*.json, teks id/en
  platform/  simpan data, web, Steam
tools/       pemeriksa malam, pembuat Rute Harian
```

- `core` memakai langkah waktu tetap, tidak bergantung FPS.
- Lantai stasiun memakai grid dan A*, cukup untuk klik-untuk-jalan dan penumpang.
- RNG ditulis sendiri dan ber-seed, supaya Rute Harian sama di semua perangkat.
- Data simpanan punya nomor versi dan jalur migrasi, dan bisa diekspor. Di web pakai `localStorage`, di Steam pakai file dan Steam Cloud.
- Pakai `WebGLRenderer`. Versi three.js dikunci saat proyek dibuat (terbaru saat ini 0.188).

Contoh satu malam:

```json
{
  "id": 8,
  "start": { "station": "Ichi", "time": "23:34" },
  "home": "Hoshi",
  "phoneBattery": 20,
  "stamps": ["Chuo"],
  "disruptions": [],
  "introduces": "express"
}
```

### 6.2 Pemeriksa malam otomatis

Dijalankan tiap ada perubahan. Sebuah malam **ditolak** kalau:

1. tidak bisa diselesaikan;
2. kelonggarannya di luar rentang babnya;
3. mulai malam 7, pilihan jalur awal yang berhasil kurang dari dua;
4. stempelnya tidak mungkin didapat sambil tetap sampai rumah;
5. lama bermain rute terbaiknya di luar 2–5 menit.

Rute Harian dibuat 400 hari ke depan dan disaring dengan aturan yang sama. Pada simulasi awal, separuh malam acak gagal di aturan nomor 3, jadi penyaringnya wajib ada.

### 6.3 Batas performa

| Hal | Batas |
|---|---|
| Unduhan sampai bisa main | ≤10 MB (syarat beranda mobile CrazyGames: 20 MB) |
| Waktu sampai bisa main | ≤10 detik |
| Kecepatan | 60 FPS di laptop biasa, ≥30 FPS di HP menengah |
| Draw call | ≤100 per layar |
| Perangkat minimum | Chromebook RAM 4 GB |

### 6.4 Versi Steam

Web dibungkus jadi aplikasi desktop. Calon utama Electron karena browsernya sama di semua komputer. **Dibuktikan di M3**: overlay, achievement, dan Steam Cloud harus jalan sebelum isi game diperbanyak.

## 7. Jadwal

Asumsi 12–15 jam per minggu. **Setiap tahap punya gerbang: kalau tidak lolos, jangan lanjut.**

| Tahap | Tanggal | Hasil yang bisa dimainkan |
|---|---|---|
| **M0** Persiapan | 28 Des – 3 Jan | Proyek, tes, dan tautan web otomatis |
| **M1** Kotak abu-abu | 4 – 24 Jan | 3 stasiun, 1 malam, karakter kotak, menang dan kalah |
| **M2** Loop seru | 25 Jan – 21 Feb | 6 malam kasar: transit, gerbong, stempel, malam di luar |
| **M3** Potongan jadi | 22 Feb – 11 Apr | Bab 1 dengan kualitas akhir; uji bungkus Steam |
| **Halaman Steam** | kirim ≤12 Apr | Tayang sebelum pendaftaran Next Fest tutup 25 Apr |
| **M3b** Poles demo | 12 Apr – 24 Mei | Demo bab 1 di web dan Steam, masuk review |
| **Next Fest** | 14 – 21 Jun | Ikut hanya kalau gerbang G3 lolos |
| **M4** Produksi isi | 25 Mei – 5 Sep | Bab 2–5, 12 stasiun, Rute Harian |
| **M5** Beta | 6 Sep – 10 Okt | Uji tamat, keseimbangan, bahasa, perbaikan |
| **M6** Rilis | akhir Okt 2027 | Versi 1.0 di Steam |

### 7.1 Gerbang

| Gerbang | Penguji | Lolos kalau | Kalau gagal |
|---|---|---|---|
| **G1** (akhir M1) | 5–8 orang, tanpa penjelasan | ≥80% sampai rumah dalam 3 percobaan **dan** ≥60% mengulang tanpa disuruh | Ubah kontrol, papan, atau waktu; uji lagi maksimal 2 kali. Masih gagal: hentikan atau ganti konsep |
| **G2** (akhir M2) | 8–10 orang baru | ≥60% memilih mampir minimal sekali; ≥70% menyelesaikan 6 malam | Perbaiki dilema sebelum membuat grafik |
| **G3** (akhir M3) | 30+ orang lewat itch.io, lalu CrazyGames | Main rata-rata ≥10 menit; ≥55% yang selesai malam 1 menamatkan bab 1; ≥10% kembali besoknya | Tunda Next Fest; jangan pakai jatah sekali pakainya |
| **G4** (M5) | 15–20 orang main penuh | ≥50% tamat dalam 3 minggu; tidak ada malam dengan >15% orang berhenti | Perbaiki malam yang bermasalah; potong isi |

Penguji di G4 adalah relawan, jadi persentase tamatnya pasti lebih tinggi daripada pemain umum.

### 7.2 Minggu pertama

- [ ] Vite + TypeScript + three.js, Vitest, Playwright, dan tautan web otomatis
- [ ] Pindahkan graph, jadwal, dan pencari rute dari simulasi ke `src/core` beserta tesnya
- [ ] Jam game dengan tiga skala waktu
- [ ] Satu peron abu-abu, karakter kotak bisa jalan dengan WASD dan klik
- [ ] Satu kereta datang, buka pintu, dan berangkat sesuai jadwal

Ini memperluas daftar "Prototipe pertama" di dokumen ide, termasuk tes terpentingnya: *apakah teman bisa paham tanpa dijelasin*.

### 7.3 Urutan potong kalau telat

Potong dari atas, tanpa menunda tanggal:

1. Adegan malam di luar: 9 jadi 3
2. Penumpang cerita: 8 jadi 5
3. Malam: 30 jadi 20 (4 per bab), hitungan mundur di cerita ikut diganti
4. Mekanik menggandeng Riko; Riko cukup muncul di dialog
5. Kontrol HP untuk versi penuh

**Tidak boleh dipotong:** pilihan pulang atau mampir, kalah yang memajukan cerita, tujuan malam terakhir, dan mode Santai.

## 8. Ukuran sukses

Diukur dari pemain yang **mulai malam 1**. Semua target buatan sendiri **[A]**; pembandingnya ada di [riset bagian 2](riset.md#2-kenyataan-soal-retensi).

| Titik | Target |
|---|---|
| Selesai malam 1 | ≥85% |
| Selesai bab 1 (malam 6) | ≥45% |
| Selesai malam 15 | ≥30% |
| **Tamat (malam 30)** | **≥20%** |
| Dari yang tamat, main Rute Harian ≥3 kali | ≥25% |

Yang dicatat: malam mulai dan selesai, sebab kalah, jumlah ulang, mampir atau tidak, dan titik berhenti. Tanpa nama, email, atau lokasi, dan ada tombol untuk mematikannya. Angka terpenting adalah **di malam berapa orang berhenti**, karena itu langsung menunjuk apa yang harus diperbaiki.

## 9. Rilis dan pemasaran

- **Model:** demo gratis (bab 1), versi penuh sekali beli. Harga awal **US$5,99 [A]**, di antara The Exit 8 (US$3,99) dan Mini Metro (US$9,99). Tanpa iklan dan transaksi dalam game.
- **Kalimat jual:** satu gambar harus cukup, yaitu Dimas berlari, pintu menutup, dan jam 00:17.
- **Urutan:** itch.io untuk uji → CrazyGames untuk uji ke orang asing → Steam.
- **Konten rutin mulai M2:** klip 10–15 detik "nyaris ketinggalan", satu per minggu.
- **Nama Inggris** harus diputuskan sebelum halaman Steam dibuat. Jangan "Last Train Home", sudah dipakai.

Syarat sebelum menekan tombol rilis:

- [ ] Semua malam lolos pemeriksa otomatis dan pernah ditamatkan manusia
- [ ] Main dari awal sampai tamat tanpa bug yang menghentikan permainan, 3 kali berturut-turut
- [ ] Data simpanan dari demo dan beta tetap terbaca
- [ ] Teks Inggris diperiksa orang yang fasih; nuansa Jepang diperiksa orang Jepang
- [ ] Lisensi semua aset, font, dan suara tercatat
- [ ] Halaman Steam, trailer berisi gameplay, dan build lolos review
- [ ] Waktu cadangan 2 minggu setelah rilis untuk perbaikan

## 10. Risiko

| Risiko | Tanda awal | Tindakan |
|---|---|---|
| Baca papan sambil dikejar waktu bikin stres | Penguji diam dan tegang, tidak mau mengulang | Longgarkan waktu; jadikan Santai sebagai pilihan di awal |
| Isi terlalu banyak untuk satu orang | Satu malam makan >6 jam kerja di awal M4 | Jalankan urutan potong (7.3) |
| Malam terasa sama | Banyak yang berhenti di malam 8–14 | Majukan bab 3; tambah gangguan ringan |
| Orang asing dengan kereta Jepang bingung | Salah arah lebih dari 2 kali di malam 2 | Tambah petugas dan tanda di lantai |
| Cerita diabaikan | Dialog selalu dilewati | Pindahkan cerita ke pengumuman dan benda |
| Pembungkus Steam bermasalah | Uji M3 gagal | Cari pembungkus lain sebelum M4 |
| Gambaran Jepang terasa klise | Komentar penguji Jepang | Pakai pemeriksa budaya sejak M3, bukan di akhir |

## 11. Keputusan

| ID | Keputusan | Alternatif | Alasan |
|---|---|---|---|
| D-001 | 30 malam di satu kota | 5 level lepas; roguelike penuh | Pengetahuan pemain menumpuk; ada akhir yang jelas |
| D-002 | Jalur ditutup sebagai tenggat cerita | Misteri horor; tanpa tenggat | Tujuan jelas sejak awal, dan beda dari game kereta horor |
| D-003 | Skala waktu berubah sesuai kegiatan | 1:5 terus | Simulasi: 67% waktu pasif turun jadi 33% |
| D-004 | Kalah memajukan cerita | Wajib ulang sampai menang | Tembok kesulitan mendorong pemain berhenti |
| D-005 | Rute Harian tanpa streak | Streak dan hadiah login | Streak yang putus sering membuat orang pergi |
| D-006 | Sekali beli, demo gratis | Gratis dengan iklan | Cocok untuk game yang punya akhir |
| D-007 | Steam versi penuh, web untuk demo | Web saja; aplikasi HP | itch.io HTML hanya menerima donasi; toko HP ditunda |

### Yang perlu lu putuskan

1. **Tim dan waktu.** Jadwal ini mengandaikan satu orang, 12–15 jam per minggu. Kalau berbeda, tanggalnya bergeser.
2. **Arah cerita** "jalur ditutup dan buku stempel". Ini perubahan terbesar dari ide awal.
3. **Berbayar di Steam** atau gratis di web. Harus pasti sebelum M3.
4. **Nama Inggris.** Harus pasti sebelum awal April 2027.

Nomor 1 dan 2 cukup dijawab sebelum M1; M0 bisa jalan sekarang.
