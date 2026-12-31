# Rencana gerak: lebih halus dan lebih enak dimainkan

Status: kelompok 0-5 selesai 31 Desember 2026 di branch `gerak`. Kelompok 0-2 sudah disetujui pemilik game, kelompok 3-5 menunggu dicoba. Dasarnya "Brief Physics RPG Third Person" dan kode game (`src/tokyo`), bukan halaman contoh art.

## Hasil audit, urut prioritas

Diukur dengan menjalankan aturan game yang asli di stasiun Shinjuku, Gotokuji, Shibuya, dan Mejiro. Layar laptop ini 155 Hz dan 300 Hz.

| # | Masalah | Angka sekarang | Penyebab |
|---|---|---|---|
| 1 | **Gerak patah-patah di layar cepat** | Lari lurus tampil 4,2 sampai 7,8 m/detik di 155 Hz, padahal seharusnya tetap 6. Riaknya 59%. Di 60 Hz 0%. | Aturan berjalan 60 kali per detik, lalu tampilannya dikejar dengan rumus pelunak (`SMOOTH` di `stage.ts`), bukan ditaksir di antara dua langkah. |
| 2 | **Tersangkut di gerbang tiket** | Dari jalan lurus ke deret gerbang, hanya 22% yang lolos | Badan pemain dihitung sebagai kotak 60 cm, celahnya 1 meter, dan tidak ada bantuan ke arah celah (`slide` di `move.ts`). |
| 3 | **Tidak ada rasa berat** | Dari diam langsung kecepatan penuh dalam satu langkah, berhenti dan berbalik juga seketika | Tidak ada kecepatan yang disimpan. Posisi langsung ditambah (`walk` di `journey.ts`). |
| 4 | **Badan berputar beda di tiap layar** | Putar balik 150 ms di 60 Hz, 63 ms di 144 Hz, 300 ms di 30 Hz | Putaran ditambah 25% per gambar, bukan per detik (`pose` di `stage.ts`). |
| 5 | **Kamera meloncat** | Gotokuji: 12 kali lebih dari 20 cm dalam satu gambar selama 27 detik, terbesar 80 cm | Jarak kamera dicari per 25 cm dan langsung dipasang saat terhalang. |
| 6 | **Pemain tertutup benda** | 21-38% dari titik yang diperiksa | Kamera hanya tahu batas ruangan, tidak tahu tiang, papan, dan perabot. |
| 7 | **Pemain menembus orang** | 6% waktu di stasiun kecil, jarak terdekat 2 cm | Orang menghindar terlalu lambat, dan pemain tidak punya badan bagi mereka. |
| 8 | **Kaki bergeser di lantai** | 10-17 cm per langkah | Ayunan kaki memakai gelombang sinus, sedangkan badan maju dengan kecepatan tetap (`gait.ts`). |
| 9 | **Berhenti sebelum menyentuh dinding** | Rata-rata 5 cm | Langkah yang tidak muat dibatalkan seluruhnya, bukan dipotong. |

Yang sudah baik: tidak ada tembus dinding (langkah terjauh 10 cm, dinding tertipis 1 meter), dan nyangkut di sudut biasa hanya 0,2-0,4%. Beban CPU kecil: tabrakan pemain kurang dari 1 mikrodetik, 260 orang 0,16 ms per langkah.

Batas uji: angka nomor 6 dihitung dengan sinar ke semua benda, termasuk yang tembus pandang, jadi yang terasa pemain bisa lebih kecil. Isinya dirinci lagi sebelum diperbaiki.

## Hasil kelompok 0-2

| | Sebelum | Sesudah |
|---|---|---|
| Riak kecepatan lari, 155 fps | 59% | 0% |
| Putar balik 90%, 30 sampai 300 fps | 300 sampai 63 ms | 135-139 ms |
| Jalan lurus ke deret gerbang | 22% lolos | 100%, di 260 stasiun |
| Celah ke dinding | 5 cm | di bawah 1 cm |
| Diam ke kecepatan penuh / berhenti | seketika | 0,12 / 0,08 detik |
| E dipencet 0,1 detik sebelum pintu buka | hilang | naik |
| Menang bot santai, perjalanan / terakhir | 32% / 35% | 32% / **32%** (batas 2 poin terlewati 1,3 poin) |
| Menang bot rute terbaik | 100% | 100% |

Bot santai di mode terakhir kalah dua perjalanan lebih banyak dari 60, semuanya selisih di bawah 0,3 detik game karena ada akselerasi.

Coba di `dev/gerak.html`, ukur ulang dengan `node dev/gerak.ukur.mjs [stasiun]`.

## Hasil kelompok 3-5

Diukur di Shinjuku, Gotokuji, Mejiro, dan Asakusa.

| | Sebelum | Sesudah |
|---|---|---|
| Loncatan kamera terbesar per gambar, 60 fps | 475 cm | 9 cm saat jalan, 10,5 cm saat lari |
| Kamera di dalam benda | 3-49% gambar | 0 |
| Badan atas pemain terlihat | 89-94% | 100% (95-99,9% tanpa lubang tembus pandang) |
| Pemain hilang dari layar saat turun kereta dan pandangan berputar 180 derajat | 25 dari 72 gambar | 0 |
| Telapak bergeser per langkah, jalan / lari | 55 / 27 cm (seluruh lintasan) | 0,1 cm |
| Bertumpuk dengan orang (< 35 cm) | 1,3-8,4% waktu | paling banyak 0,12% |
| Jarak terdekat ke orang | 1 cm | 28 cm |
| CPU per gambar, Shinjuku jam 8, RTX / AMD | 1,6 / 3,2 ms | 1,7 / 3,4 ms |
| GPU per gambar, Shinjuku jam 8, 720p, RTX / AMD | 3,7 / 5,7 ms | 3,4 / 5,8 ms |

Koreksi audit: loncatan kamera ternyata sampai 4,75 meter (di papan gerbang), dan pemain tertutup benda hanya 6-11%, bukan 21-38%.

Yang masih kurang: badan pemain terlihat lewat lubang di dinding sekitar setengah detik saat masuk tangga dari samping, orang tersentak kalau pemain lari dan berbelok tajam di dekatnya, orang yang minggir belum punya gerakan langkah menyamping, dan kaki di tangga masih menganggap lantainya rata.

## Bagian brief yang dipakai

| Brief | Di game ini |
|---|---|
| Fondasi, pengendali karakter, kamera, performa, scene uji | **Dipakai** |
| Bantuan waktu (coyote time, jump buffer) | **Disesuaikan:** tombol E yang dipencet sedikit terlalu cepat sebelum pintu kereta terbuka tetap diingat 0,15 detik |
| Platform bergerak | **Disesuaikan:** kereta |
| Rambut dan pakaian dengan spring bone | **Ditunda** sampai tokoh baru dari rencana art masuk ke game |
| Lompat, gravitasi, dash, slope | **Tidak dipakai.** Game ini tidak punya lompat. Lantai dan tangga dihitung dari denah, jadi tidak bisa jatuh. |
| Combat, hitbox, proyektil, knockback, ragdoll, benda hancur | **Tidak dipakai.** Tidak ada pertarungan. |
| Mesin fisika | **Tidak ditambah.** Tabrakan memakai denah stasiun sudah cukup dan hampir tanpa beban. |

## Kelompok kerja

Satu kelompok selesai dan diuji dulu, baru lanjut. Semua angka rasa dikumpulkan di satu file, `src/tokyo/core/rasa.ts`, dan bisa digeser langsung di halaman uji.

### 0. Halaman uji (kecil)

- `dev/gerak.html`: lorong, deret gerbang, sudut sempit, tiang, tangga turun dan naik, kerumunan, dan kereta yang datang. Ada slider untuk semua angka rasa, serta pilihan 30, 60, 120, 155, dan 300 fps.
- Skrip ukur dari audit ini dijadikan tes, supaya angkanya tidak mundur lagi.

### 1. Halus di semua layar (kecil, dampak terbesar)

- Simpan posisi langkah sebelumnya dan sekarang, lalu tampilkan titik di antaranya. Pindah tempat (naik kereta, ganti stasiun) tidak ikut dihaluskan.
- Putaran badan dan kamera memakai waktu, bukan jumlah gambar.
- **Selesai kalau:** riak kecepatan di bawah 2% pada 30 sampai 300 fps, dan lama putaran badan selisih paling banyak 5%.

### 2. Pengendali karakter (sedang)

- Kecepatan disimpan: 0,12 detik ke kecepatan penuh, 0,08 detik untuk berhenti, dan berbalik melewati nol dengan cepat. Tetap responsif, hanya tidak kaku.
- Badan pemain jadi lingkaran 30 cm, meluncur di dinding dan membulat di sudut, serta berhenti tepat di dinding.
- Bantuan celah: kalau menahan arah lurus ke celah dan melesetnya kurang dari 55 cm, pemain digeser pelan ke tengah. Berlaku untuk gerbang dan mulut tangga.
- Tombol E diingat 0,15 detik.
- **Selesai kalau:** 95% jalan lurus ke deret gerbang lolos, celah ke dinding di bawah 1 cm, dan tetap tidak ada tembus dinding di 260 stasiun.

**Penjaga keseimbangan:** jarak tempuh berkurang sekitar 20 cm tiap kali mulai jalan. Bot keseimbangan dijalankan ulang. Rute terbaik harus tetap bisa menang 100%, dan peluang menang pemain santai tidak bergeser lebih dari 2 poin.

### 3. Kamera (sedang)

- Jarak kamera dihitung tanpa undakan. Mendekat cepat (sekitar 0,1 detik), menjauh pelan (sekitar 0,6 detik).
- Benda lebar mendorong kamera maju. Tiang dan papan tipis memudar, seperti yang sudah jalan di `dev/seni/adegan/kamera.ts`.
- Kamera melebar sedikit saat lari, bisa dimatikan. Tidak ada guncangan kamera.
- **Selesai kalau:** tidak ada loncatan di atas 10 cm per gambar pada 60 fps, tidak ada kamera di dalam benda, dan badan pemain terlihat di minimal 95% titik.

### 4. Kaki dan badan (sedang)

- Kaki yang menapak bergerak mundur persis secepat badan maju.
- Badan condong sedikit saat mulai, mengerem, dan berbelok. Bunyi langkah tetap jatuh saat telapak mendarat.
- Naik-turun tangga dihaluskan di ujungnya.
- **Selesai kalau:** telapak bergeser di bawah 2 cm per langkah saat jalan dan di bawah 4 cm saat lari.

### 5. Orang di sekitar (kecil)

- Orang mulai menghindar lebih awal, dan badan pemain punya jarak yang tidak bisa ditembus. Pemain tidak diperlambat, supaya keseimbangan tidak berubah.
- Pemain tidak boleh terjepit: kalau terkepung, orang yang mengalah.
- **Selesai kalau:** tumpang tindih di bawah 0,5% waktu di stasiun kecil dan besar.

### 6. Laporan dan dicoba pemilik game

- Tabel sebelum dan sesudah untuk semua angka di atas, waktu CPU, serta semua tes.
- Rasa tidak bisa dinilai dari angka saja, jadi setelan akhirnya diputuskan dari lu main sendiri. Slider di halaman uji dipakai untuk itu.

## Urutan dan titik berhenti

Kelompok 0, 1, 2, lalu **berhenti supaya lu bisa coba**. Setelah rasanya pas, lanjut 3, 4, 5, dan 6.

Kerjanya di branch terpisah, `gerak`. Contoh art belum di-commit, jadi sebaiknya itu di-commit dulu supaya dua pekerjaan ini tidak tercampur.

## Risiko

| Risiko | Penanganan |
|---|---|
| Gerak terasa licin atau lamban | Angkanya kecil sejak awal dan bisa digeser langsung di halaman uji |
| Keseimbangan game berubah | Bot dijalankan sebelum dan sesudah kelompok 2 |
| Bantuan celah terasa seperti ditarik | Hanya aktif saat arah hampir lurus ke celah, dan gesernya pelan |
| Kerja ganda dengan rencana art | Gerak dan kamera masuk ke game dulu, lalu stasiun baru memakainya. Halaman contoh art tidak diubah. |
