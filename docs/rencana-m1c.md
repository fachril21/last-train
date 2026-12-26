# Rencana M1c: perjalanan yang terasa nyata

Status: rencana, belum dikerjakan. Dasarnya masukan main 26 Desember 2026 dan pengecekan kode di commit `b7e70f4`.

## Penyebab yang ditemukan

| Masukan | Penyebab di kode |
|---|---|
| Karakter tiba-tiba belok nabrak tembok | **Sudah direproduksi.** `stage.ts` menganggap gerak di atas 20 m/detik sebagai "baru pindah tempat", lalu memutar kamera ke arah tetap. Kecepatannya dihitung per frame, jadi di frame yang sangat singkat satu langkah lari terbaca lebih dari 20. Di tangga arah tetap itu adalah dinding: uji di 240 Hz memutar kamera 90 derajat. Jalan biasa baru kena di 360 Hz. |
| Kereta berangkat dan berhenti terlalu cepat | Gerak masuk/keluar stasiun hanya 95 meter dan diputar 20x. Puncaknya setara ±550 km/jam. |
| Perjalanan terasa diskip | Di luar stasiun, pemandangan pakai kecepatan tetap 94 km/jam yang tidak ada hubungannya dengan jarak atau jam, dan waktunya 26x. Stasiun langsung diganti pemandangan dalam satu frame. |
| Tidak ada animasi naik/turun | Karakter dipindahkan langsung dari peron ke tengah gerbong. |
| Stasiun gampang dihafal | Hanya ada 19 bentuk untuk 260 stasiun, dan 158 stasiun cuma punya satu peron. Semuanya satu aula, tangga lurus, nomor berurutan. Panah di lantai dan nomor peron di layar juga sudah memberi tahu jawabannya. |
| Jam tidak terasa | Keramaian sudah ikut jam, tapi hanya pajangan. Kereta tidak pernah penuh. |

## Tahap 1. Perbaiki belok mendadak (kecil)

- Kamera hanya diarahkan ulang saat stasiunnya berganti atau baru turun dari kereta, bukan dari kecepatan.
- Tes: lari di tangga pada 60, 120, 240, dan 360 Hz tidak mengubah arah kamera.

## Tahap 2. Naik kereta secara nyata (besar, paling berisiko)

**Gerak kereta**
- Satu rumus menghitung posisi dan kecepatan dari jarak antarstasiun dan jadwalnya: melaju, jalan stabil, mengerem.
- Dipakai untuk kereta yang dilihat dari peron maupun dari dalam, jadi keduanya selalu cocok.
- Pergantian stasiun ke pemandangan kota dibuat menyambung. Ini dicoba paling dulu, karena paling mungkin gagal.

**Waktu**
- Di kereta: 1 detik nyata = 1 detik game. Jarak antarstasiun median 115 detik.
- Tombol kecepatan di kereta: **1x, 5x, dan Lompat ke stasiun berikutnya** (layar menggelap sebentar). Pilihan terakhir diingat.
- Satu perjalanan utuh di 1x berarti sekitar **21 menit di dalam kereta** (umumnya 12–30 menit). Jadi tombol percepat harus gampang dijangkau.
- Di stasiun tetap 5x seperti sekarang.

**Naik dan turun**
- Naik: karakter melangkah dari peron lewat pintu ke dalam gerbong, kamera ikut masuk. Turun: kebalikannya. Sekitar 1 detik.
- Aturan gamenya tidak berubah: begitu tombol Naik ditekan saat pintu terbuka, pemain pasti terbawa.

## Tahap 3. Jam sibuk dan kereta penuh (sedang)

- Kepadatan tiap kereta dihitung dari jam, arah, jarak ke pusat kota, dan nomor keretanya. Pagi penuh ke arah pusat, sore penuh ke arah luar, siang lenggang.
- Kepadatan berbeda per gerbong. Yang dekat tangga paling penuh.
- Gerbong penuh tidak bisa dinaiki: lari ke gerbong lain atau tunggu kereta berikutnya. HP tidak tahu soal ini, jadi pemain yang paham jam bisa menang.
- Isi gerbong terlihat sesuai kepadatan, sampai berdesakan. Peron ikut ramai atau sepi.
- Jam mulai diacak dengan porsi seimbang: pagi sibuk, siang, sore sibuk, malam. Layar HP menampilkan keadaannya.
- Penjaga: tidak pernah ada tiga kereta penuh berturut-turut, dan setiap perjalanan tetap bisa dimenangkan. Diperiksa bot lewat `dev/uji-desain.mjs`.

## Tahap 4. Stasiun yang susah dihafal (besar)

**4a. Mencari peron jadi tugas pemain**
- Layar hanya menyebut jalur dan arah, misalnya "Jalur Poros arah Tokyo". Nomor peron dan panah lantai hilang.
- Bantuan muncul kalau diminta atau di perjalanan pertama, supaya pemain baru tidak tersesat.

**4b. Berubah tiap perjalanan**
- Tangga ditutup perbaikan, peron dipindah mendadak lewat pengumuman, toko tutup malam hari, letak benda berganti.
- Tetap sama untuk kode yang sama, supaya Rute Harian dan Tantang teman adil.

**4c. Bentuk stasiun baru**
- Selain bentuk sekarang: stasiun kecil di jalan, dua aula yang disambung lorong panjang, jalur bawah tanah yang lebih dalam dengan dua tingkat tangga, dan stasiun ujung.
- Nomor peron tidak selalu berurutan dari kiri.
- Semua bentuk wajib lolos tes "setiap pintu dan gerbang bisa dicapai" di 260 stasiun.

## Tahap 5. Pengumuman bahasa Jepang (kecil sampai sedang)

- Semua suara memakai bahasa Jepang dengan pola kalimat pengumuman stasiun: kereta datang, pintu menutup, stasiun berikutnya, gangguan, pindah peron. Artinya tetap tampil sebagai teks Indonesia.
- Butuh cara baca (kana) 260 stasiun dan nama Jepang untuk 24 jalur. Ditulis AI, jadi perlu dicek orang yang bisa bahasa Jepang.
- **Rekaman asli tidak dipakai.** Tidak ditemukan rekaman pengumuman dengan izin pakai yang jelas untuk game, dan melodi stasiun [dikenai biaya lagu](https://trafficnews.jp/post/131397). Repo ini publik, jadi risikonya nyata.

| Pilihan suara | Untung | Rugi |
|---|---|---|
| Suara Jepang bawaan perangkat | Langsung bisa, tanpa unduhan | Beda di tiap HP, dan diam kalau suaranya tidak terpasang |
| Suara buatan VOICEVOX yang disimpan di game | Sama untuk semua orang, lebih mirip petugas | Perlu izin mengunduh, [wajib mencantumkan kredit, dan aturan tiap suara harus dicek](https://re-birth-ai.com/voicevox-commercial-use-credit-guide/) |

Usulan: mulai dari suara bawaan perangkat. Kalimatnya sama, jadi nanti tinggal ganti suaranya.

## Urutan dan pengecekan

1 → 2 → 3 → 4a → 4b → 4c → 5. Tiap tahap selesai kalau tes logika, tes browser (desktop dan sentuh), serta build lolos, dan bisa langsung dimainkan.

Tidak dikerjakan sekarang: jarak antarkereta yang berubah menurut jam, bentuk stasiun yang meniru aslinya, dan minigame di dalam kereta.
