# Rencana M1c: perjalanan yang terasa nyata

Status: tahap 1, 2, 4a, dan 5 selesai (commit `530bf31`). Sisanya direncanakan ulang di [Ronde 2](#ronde-2-jam-sibuk-bentuk-stasiun-tangga-ditutup), yang menggantikan tahap 3, 4b, dan 4c di bawah.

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

---

# Ronde 2: jam sibuk, bentuk stasiun, tangga ditutup

Status: A, B, dan C selesai dikerjakan (26 Desember 2026), dengan beda berikut dari rencana:
- Ukuran memakai data resmi MLIT tahun 2024 (CC BY 4.0). Versi sampai 2022 berlisensi nonkomersial, jadi tidak dipakai.
- Shibuya punya penumpang lebih banyak dari Shinjuku di data itu, karena penumpang kereta tembusan ikut dihitung. Shinjuku tetap dibuat paling besar: tiga aula dan 18 peron.
- Ciri khas ditulis untuk sekitar 20 stasiun, bukan 40. Isinya jumlah aula, nama pintu, dan jarak antarperon.
- Satu jalur Tokyo yang sangat jauh tidak dibuat, karena jalurnya tidak ada di game.
- Dalam satu sayap semua peron sama dalamnya, mengikuti jalur yang paling dalam.

## Yang ditemukan di kode

- **Tiap peron cuma punya satu tangga.** Menutupnya membuat peron tidak bisa dicapai. Jadi bentuk stasiun dikerjakan sebelum tangga ditutup.
- Tinggi lantai dihitung hanya dari posisi maju-mundur (`heightAt(z)`), dan sekitar 20 berkas bergantung padanya. Bentuk baru dipilih yang tetap cocok dengan aturan itu, supaya tidak menulis ulang semuanya.
- Waktu jalan yang dipakai HP dan rute terbaik (`walkSeconds`) mengandaikan bentuk lama. Harus ikut denah sebenarnya, kalau tidak perkiraan HP jadi salah.
- Dari 120 perjalanan contoh, hampir separuh mulai siang hari. Pagi sibuk 20%, sore sibuk 16%.
- Penumpang di kereta sudah bisa diatur, tapi satu angka untuk semua gerbong dan paling banyak 84 orang berdiri.

## A. Jam sibuk dan kereta penuh (sedang, tidak bergantung pada yang lain)

1. **Rumus kepadatan** (`core/kepadatan.ts`): dari jam, arah terhadap pusat kota, ramainya stasiun, dan nomor kereta. Pagi penuh ke arah pusat, sore penuh ke arah luar, siang lenggang. Selalu sama untuk kereta yang sama, jadi Rute Harian dan Tantang teman adil.
2. **Per gerbong:** yang dekat tangga paling penuh.
3. **Aturan naik:** gerbong penuh tidak bisa dinaiki. Tombolnya berubah jadi "Penuh, coba gerbong lain". Kalau semua gerbong penuh, tunggu kereta berikutnya. Paling banyak dua kereta penuh berturut-turut.
4. **Terlihat:** gerbong penuh berdesakan dan kelihatan dari jendela sebelum berhenti, antrean di pintu lebih panjang, yang turun didahulukan.
5. **HP tidak tahu kereta penuh.** Rute terbaik tahu, jadi pemain yang paham jam dan arah bisa menang.
6. **Jam mulai:** pagi sibuk 30%, siang 25%, sore sibuk 30%, malam 15%. Layar HP menyebut keadaannya, misalnya "Jam berangkat kerja, kereta ke pusat penuh".

## B. Bentuk stasiun mengikuti aslinya (besar, paling berisiko)

Prinsipnya: bentuk, ukuran, dan letak stasiun datang dari stasiun aslinya, bukan dari acakan. Bukan tiruan persis: denah dalamnya tetap dirakit, tapi yang bikin stasiun itu khas harus terasa.

### Keadaan sekarang

| | Di game sekarang | Aslinya |
|---|---|---|
| Stasiun yang semua jalurnya bawah tanah | 129, tapi aulanya berjendela ke kota | Aula juga di bawah tanah, keluar lewat tangga ke jalan |
| Stasiun permukaan saja / campuran | 99 / 32, semuanya aula di atas peron | Sebagian aula di atas rel, sebagian rel layang di atas aula |
| Shinjuku dan Shibuya | Ukurannya sama persis (9 peron, lebar 124 m) | Shinjuku lebih besar |
| Ikebukuro | 7 peron, lebar 92 m | Lebih kecil dari Shinjuku: [penumpang JR 499 ribu lawan 667 ribu per hari](https://tabi-mag.jp/yamanote2025rank/) |

### B1. Kartu stasiun

Tiap stasiun dapat data baru: letak (bawah tanah, aula di atas rel, layang, atau campuran), ukuran, kedalaman tiap jalur, jumlah aula, dan nama pintu keluar.

- **Semua 260 stasiun:** letak dan ukuran.
- **Sekitar 40 stasiun terkenal:** ciri khasnya ditulis satu per satu.

| Stasiun | Ciri khas yang ditiru |
|---|---|
| Shinjuku | Paling besar. Aula terbanyak, transit paling jauh. |
| Ikebukuro | Besar tapi di bawah Shinjuku. Jalur Seibu ada di pintu timur dan jalur Tobu di pintu barat, kebalikan dari arti namanya. |
| Shibuya | Bertumpuk ke atas dan ke bawah: satu jalur di lantai tinggi, jalur lain sangat dalam. |
| Tokyo | Pintu Marunouchi dan Yaesu, dan satu jalur yang jauh sekali dari aula utama. |
| Otemachi | Lima jalur, semuanya bawah tanah, disambung lorong panjang. |
| Nippori, Shinagawa | Aula di atas rel. |
| Akihabara, Yurakucho | Rel layang di atas aula. |
| Stasiun jalur Oedo | Sangat dalam. |

Nama jalur di game tetap karangan. Yang ditiru letaknya, bukan mereknya.

### B2. Bentuk yang dibangun

| Bentuk | Dipakai untuk | Rasanya |
|---|---|---|
| **Bawah tanah penuh** | 129 stasiun | Aula tanpa jendela, plafon rendah, lorong, tangga keluar ke cahaya jalan |
| **Aula di atas rel** | stasiun permukaan biasa | Seperti sekarang |
| **Layang** | stasiun yang relnya di jembatan | Aula di lantai jalan, naik ke peron |
| **Campuran** | 32 stasiun | Jalur atas dan bawah tanah di sisi berbeda, kedalamannya beda |

Ditambah tiga pengatur yang berlaku untuk semua bentuk:
- **Ukuran** dari jumlah penumpang: lebar aula, jumlah toko, panjang lorong, dan ramainya. Shinjuku > Ikebukuro > Ueno > Mejiro.
- **Jumlah aula:** satu, dua, atau tiga. Stasiun besar punya tangga di kedua ujung peron, dan tiap aula punya pintu keluar sendiri.
- **Kedalaman** per jalur: dangkal, biasa, dalam, sangat dalam.

Nomor peron tidak selalu urut dari kiri, tapi papan selalu benar.

### B3. Yang ikut berubah

- `walkSeconds` dihitung dari jalur jalan sebenarnya, supaya perkiraan HP benar di stasiun besar.
- Gerbong terdekat tergantung aula yang dituju.
- Kamera, kerumunan, papan, pemandangan sekitar, dan sambungan dari dalam kereta harus mengenal bentuk baru.
- Tes di 260 stasiun: semua pintu dan gerbang bisa dicapai, semua papan benar, dan urutan ukuran stasiun terkenal sesuai aslinya.

### Urutan di dalam B

1. Kartu stasiun, ukuran, dan aula bawah tanah penuh. Paling terasa bedanya, risikonya kecil.
2. Dua dan tiga aula, kedalaman, nomor tidak urut.
3. Ciri khas 40 stasiun.
4. Rel layang. Paling berisiko karena peron pindah ke atas aula, jadi paling akhir.

### Sumber data

| | Untung | Rugi |
|---|---|---|
| **Data resmi MLIT** untuk jumlah penumpang | Ukuran stasiun benar. [Kementeriannya menyatakan data ini boleh dipakai komersial](https://www.mlit.go.jp/report/press/content/001753283.pdf) | Perlu izin mengunduh. Aturan di halaman unduhannya harus dicek dulu |
| **Ingatan AI** | Tanpa unduhan | Angkanya kira-kira |

Data MLIT tidak memuat letak (bawah tanah atau layang), kedalaman, dan ciri khas. Bagian itu tetap ditulis AI, jadi perlu lu cek: lu pernah ke sana.

Beberapa jalur asli tidak ada di game, jadi stasiunnya bisa kurang lengkap. Contohnya Kita-Senju: di game hanya punya jalur bawah tanah, aslinya juga punya jalur permukaan.

## C. Tangga ditutup (kecil, setelah B)

- Di sebagian perjalanan, satu tangga ditutup di stasiun transit yang disarankan HP. Hanya di stasiun dengan dua aula atau lebih, jadi selalu ada jalan lain.
- Tampak seperti di Jepang: pagar kuning, papan 工事中 dan 通行止め, petugas, serta panah ke tangga pengganti.
- Papan gantung ke tangga itu diberi tanda silang. Pengumuman bahasa Jepang memberi tahu.
- HP tidak tahu, jadi perkiraannya meleset. Sama untuk kode perjalanan yang sama.

## Cara mengerjakan

1. **Kontrak dulu:** fungsi tinggi lantai per denah, isi denah baru, dan rumus kepadatan.
2. **Swarm, 3 agen, berkas tidak saling tumpang:**
   - **STASIUN:** gambar bentuk baru, papan, ciri khas, dan pagar penutup.
   - **ORANG:** kerumunan di denah baru, antrean, dan gerbong berdesakan.
   - **SUARA:** kalimat baru untuk tangga ditutup dan kereta penuh.
   - Aturan inti, rute, kamera, dan penggabungan dikerjakan sendiri.
3. **Tes keseimbangan dengan bot** per jam: rute terbaik harus tetap menang 100%, dan ikut HP sambil jalan santai tidak boleh turun di bawah 20%.
4. Tes logika, tes browser desktop dan sentuh, ukur sendatan, lalu review.

Urutan jadi: A, lalu B, lalu C. A bisa dimainkan duluan tanpa menunggu B.

Pilihan yang lebih kecil: kerjakan A dan langkah 1 dari B dulu (kartu stasiun, ukuran, aula bawah tanah). Dua aula, tangga ditutup, ciri khas, dan rel layang menyusul.

Tidak termasuk: stasiun ujung (peron sejajar aula tanpa tangga), peron dipindah mendadak, jadwal yang lebih rapat saat jam sibuk, dan petugas pendorong penumpang.
