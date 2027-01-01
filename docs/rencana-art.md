# Rencana art: model dan gambar yang lebih detail

Status: tahap 0-6 selesai sebagai contoh di `dev/seni.html` (30 Desember 2026), disetujui untuk dicoba di satu stasiun. Tahap 7 belum dimulai. Dasarnya "Brief Art Style Anime Grafis" dan adegan contoh `dev/gaya.html`.

Urutannya mengikuti brief: satu potongan contoh dulu (tahap 0-6), tunjukkan, **berhenti menunggu persetujuan**, baru diterapkan ke game (tahap 7).

## Keputusan utama

| Hal | Keputusan | Alasan |
|---|---|---|
| Renderer | **Tetap WebGL** | WebGPU lebih lambat di adegan kita dan tidak menambah detail. Lihat hasil uji di bawah. |
| Cara membuat model | **Blender 5.2 lewat skrip**, diekspor ke `.glb` | Sudah terpasang dan ekspor otomatisnya sudah dicoba. Lipatan baju, tangan, bevel, UV, dan normal muka sulit dibuat rapi dari kode three.js saja. |
| HUD | **Bentuknya diadaptasi dari Material**, menggantikan karcis | Pemain paling sering melihat peta, dan orang sudah hafal cara membaca aplikasi peta. Yang diambil hanya bentuk dan susunannya. UI miring dan potongan kertas dari brief tetap tidak dipakai. |
| Cahaya | **Tetap netral, sedikit sore** | Sudah disetujui. Merah brief dipakai sebagai aksen, bukan warna seluruh adegan. |
| Target | Desktop saja | Bagian mobile di brief dilewati. |

### Hasil uji WebGPU

Adegan yang sama (stasiun, 17 orang, bayangan 4096), 1920x1080, RTX 3060, Chrome:

| | WebGL | WebGPU |
|---|---|---|
| Waktu per gambar | 6,4 ms | 8,5 ms |
| Beban CPU | 3,4 ms | 3,6 ms |

Di uji ini WebGPU malah bekerja lebih sedikit, karena garis tepi dan cahaya tepi tokoh tidak ikut tergambar: shader yang disisipkan ke material bawaan [tidak didukung](https://threejs.org/manual/en/webgpurenderer.html). Jadi selisih sebenarnya bisa lebih besar. Pindah berarti menulis ulang shader dan efek layar di sekitar 20 file game, dan pemain di [sebagian Linux, Android, serta Mac Intel](https://web.dev/blog/webgpu-supported-major-browsers) tetap butuh jalur cadangan.

Batas uji: satu adegan dan satu laptop. Layak ditinjau lagi kalau nanti kita butuh hitungan massal di GPU, misalnya ribuan orang.

## Hasil contoh

| | Target | Hasil |
|---|---|---|
| RTX 3060, 1080p | minimal 120 fps | 5-6 ms per gambar, sekitar 175-210 fps |
| Grafis bawaan AMD, 1080p | minimal 45 fps | **27-31 ms, sekitar 32-37 fps. Belum tercapai.** Di 720p 21 ms, sekitar 47 fps. |
| Segitiga | - | tokoh 34.800, orang lewat 6.600-7.700, peti 2.960, toko buku 19.924, 0,9-1,5 juta per gambar |
| Draw call | - | 78-302 |
| Tekstur | di bawah 200 MB | **sekitar 300 MB. Belum tercapai**, perlu kompresi saat masuk ke game |
| Ukuran file model | 10 MB | 6 MB |

Sisa pekerjaan yang diketahui: telapak kaki masih bergeser 10-17 cm per langkah (`gait.ts`), orang lewat bisa menembus tokoh, papan kopi dan peti berulang, muka tokoh belum cukup untuk adegan dekat, dan HUD belum tersambung ke permainan.

## Kondisi sebelum contoh

| | Sekarang | Masalah yang terlihat dari dekat |
|---|---|---|
| Tokoh | 8,8 ribu segitiga (17,6 ribu dengan garis tepi) | Baju tanpa lipatan, jahitan, atau kerah. Tangan seperti sarung. Tudung seperti balon. Rambut berbintik putih. |
| Orang lewat | 5,2 ribu segitiga (10,4 ribu dengan garis tepi) | Semua berbadan sama, baju dalam bergerigi, muka hampir kosong. |
| Bayangan tokoh | 3 tingkat | Batasnya masih bercampur gradasi karena normal model belum dirapikan. |
| Barang toko | Kotak dengan gambar | Tumpukan buku dan peti kelihatan sebagai kotak bertempel gambar. |
| Lingkungan | 68 ribu segitiga, material PBR + bump | Cara pantul cahayanya beda dengan tokoh, dan tidak punya garis tepi. |
| Tekstur | 133 buah, 77 megapiksel, kira-kira 410 MB di GPU | Terlalu boros untuk detail yang didapat. |

## Variabel brief dan cara mengerjakannya

| Variabel | Target | Tahap |
|---|---|---|
| Merah `#D7141A` | Hanya tudung tokoh, warna jalur, dan hal penting | 2, 4 |
| Hitam `#0D0D0D` | Garis tepi dan papan petunjuk | 2 |
| Putih `#F5F2EC` | Kereta, gerbang, panel HUD. Diredam sedikit supaya tidak silau. | 5 |
| Bayangan `#4A1F3D` | Tint ungu tua di bayangan **tokoh**. Bayangan lingkungan tetap sejuk netral. | 2 |
| Aksen `#F2C230` | Ubin pemandu dan papan keluar | 5 |
| Proporsi | 7 kepala, ramping, kaki panjang, siluet asimetris | 4 |
| Jumlah segitiga | Tokoh 25-35 ribu, orang lewat 6-10 ribu, properti 300-3.000, semua sebelum garis tepi | 3, 4, 5 |
| Normal muka | Dipindahkan dari bentuk halus dengan Data Transfer di Blender | 4 |
| UV | Seam lurus, padding 8 piksel di 2048, kepadatan sama antar-properti, muka 2x lebih rapat | 3, 4 |
| Warna dasar | Datar, dengan garis, jahitan, dan lipatan dilukis | 3, 4, 5 |
| Warna bayangan | Per material, ditambah masker bayangan tetap di ketiak, bawah dagu, dan lipatan | 2, 4 |
| Kilau | Masker tegas untuk rambut dan logam | 2, 3, 4 |
| Ukuran tekstur | Tokoh 2048, properti 512-1024 dalam atlas | 3, 4, 5 |
| Shader toon | 2 tingkat, tingkat ketiga opsional, ambang, kelembutan, bayangan, kilau, cahaya tepi, garis tepi | 2 |
| Cahaya | Satu matahari penentu bayangan. AO dilukis. SSAO tidak dipakai. | 5 |
| Bloom | Turun ke nol, kecuali terbukti perlu untuk lampu | 5 |
| Garis tepi | Tokoh dan properti dekat saja, menipis lalu hilang di kejauhan | 2 |
| Penamaan | `SK_`, `SM_`, `T_`, `M_` + nama aset, hanya untuk aset Blender. Kode tetap mengikuti gaya project. | 0 |

Catatan: brief menulis "detail sedikit tapi disengaja", sedangkan permintaannya "lebih detail". Tafsir di sini: tambah detail pada **bentuk** (lipatan, jahitan, engsel, tebal papan), kurangi **bintik dan noda** di tekstur.

## Tahap

### 0. Jalur aset (kecil)

- Folder `art/` berisi skrip Blender per aset, hasilnya `.glb` di `public/model/`. Satu perintah membangun ulang semuanya.
- Halaman baru `dev/seni.html`. `dev/gaya.html` tidak disentuh, jadi bisa dibandingkan.
- Pastikan data tambahan ikut terekspor: normal halus untuk garis tepi, masker, dan nomor bagian badan.
- **Selesai kalau:** satu balok uji dengan semua data itu tampil benar di browser, dan ada tes yang memeriksa isi `.glb`.

### 1. HUD dan peta (sedang)

Dikerjakan paling awal karena tidak bergantung pada model 3D dan hasilnya cepat bisa dinilai. Dicoba di halaman contoh dulu, isinya masih contoh.

**Saat berjalan**, susunannya seperti mode navigasi:

| Bagian | Bentuk yang diadaptasi | Isi |
|---|---|---|
| Kiri atas | Panel petunjuk besar dengan lambang di kiri | "Masuk gerbang, ke peron 1", lambang jalur, dan detailnya |
| Menempel di bawahnya | Chip | Tempat sekarang |
| Kiri bawah | Panel ringkasan perjalanan | Tujuan, jam sekarang, HP tiba, sisa menit |
| Kanan | Tombol bulat bertumpuk | Buka HP, lihat dari atas |
| Kanan bawah | Tombol aksi lebar berujung bulat | Masuk gerbang, dengan "Tunggu" di sebelahnya |
| Di atas ringkasan | Batang kemajuan membulat | Tenaga |

**Saat HP dibuka:** kolom asal dan tujuan jadi satu kotak bulat, pilihan rute jadi kartu di panel bawah, label seperti "tercepat" jadi chip, dan tombol peta jadi bulat. Peta jaringan, cara geser, dan cara memilih rute tidak berubah.

**Yang diambil dari Material:** sudut membulat bertingkat (4, 8, 12, 16, sampai bulat penuh), panel bertumpuk, chip, tombol lebar, dan jarak kelipatan 4.

**Supaya tidak plek-plekan:**

- Warnanya biru tua, putih gading, dan warna jalur. Biru, merah, kuning, dan hijau khas Google tidak dipakai sebagai satu set.
- Kedalaman panel memakai tepi bawah tegas dua warna, sama dengan bayangan cel shading di gambar 3D. Tidak memakai bayangan kabur Material.
- Sudut panel dan jendela mengikuti bentuk jendela kereta. Lambang jalur tetap cincin seperti nomor stasiun Jepang.
- Baris menit dari karcis dipertahankan di panel ringkasan: menit yang lewat terisi, sisanya cincin kosong.
- Tidak memakai komponen, font, ikon, logo, atau pin buatan Google. Ikon tetap yang sudah kita gambar sendiri.
- Tidak menambah dependensi. HUD di game sudah dibuat dengan CSS biasa.

**Selesai kalau:** orang yang biasa memakai aplikasi peta langsung tahu harus ke mana, teks terkecil 14 px di 1280x720, kontras minimal 4,5:1, semua tombol bisa dipakai lewat keyboard, dan penilai independen tidak mengira ini aplikasi Google.

### 2. Shader toon (sedang)

- Satu material untuk tokoh dan lingkungan, dengan semua parameter di brief. Panel pengatur hanya ada di halaman contoh.
- Bayangan dari benda lain ikut dipotong tegas, tidak bergradasi.
- Garis tepi memakai normal halus supaya tidak pecah di sudut, dengan tebal yang stabil di layar.
- **Selesai kalau:** bola, balok, dan silinder uji punya batas bayangan bersih, dan garisnya tidak berkedip saat kamera bergerak pelan.

### 3. Properti: peti kayu berangka logam (kecil)

- Papan benar-benar terpisah dan agak melengkung, sudut besi, paku, engsel. Bentuk sedikit dilebihkan. 1-3 ribu segitiga, tekstur 1024.
- Dipasang di depan toko buku, menggantikan kotak kayu yang sekarang.
- **Selesai kalau:** jelas terbaca sebagai peti dari jarak kamera main, bukan hanya dari dekat.

### 4. Tokoh utama dan satu orang lewat (besar, paling berisiko)

- Desain sendiri, meneruskan yang sekarang: tudung merah, ransel hijau tua miring di satu bahu, rambut acak.
- Jaket dengan lipatan di siku dan pinggang, jahitan, ritsleting, manset. Celana berlipat di lutut. Sepatu bersol dan bertali. Tangan lima jari.
- Muka: normal dirapikan, mata dan alis dilukis, bayangan hidung dan leher tegas.
- Memakai tulang dan langkah yang sudah ada, jadi animasi game tetap jalan. Ditambah tulang untuk ransel dan ujung tudung hanya kalau gerakannya terasa kaku.
- Satu orang lewat dibuat dengan cara sama tapi lebih sederhana, sebagai pola untuk yang lain.
- **Selesai kalau:** siluet hitamnya langsung dikenali, muka bersih dari gradasi di delapan arah cahaya, dan sendi tidak penyok saat jalan, lari, serta duduk.

**Risikonya:** badan, baju, dan rambut bisa dibuat baik lewat skrip. Muka anime yang benar-benar cantik lebih sulit. Tokoh kita lebih sering dilihat dari belakang, jadi dicoba dulu dengan skrip. Kalau mukanya kurang, jalan keduanya: lu bikin kepala di VRoid Studio, lalu gua sesuaikan di Blender. Syarat pemakaian VRoid dicek dulu sebelum dipakai.

### 5. Adegan kecil dengan cahaya final (sedang)

- Satu petak: muka toko buku, gerbang tiket, mesin minuman, bangku, papan lipat, dan lantai di sekitarnya.
- Buku jadi benda sungguhan di baris depan, gambar hanya di belakang. Gerbang punya layar, celah, dan pintu. Mesin minuman punya kaca, tombol, dan lubang ambil.
- Semua pindah ke shader toon. Lingkungan dibuat lebih redup daripada tokoh.
- Tekstur digabung ke atlas. Target memori di bawah 200 MB.

### 6. Ukur dan laporkan (kecil)

| Kriteria brief | Cara membuktikan |
|---|---|
| Bayangan tajam, muka bersih | Foto muka dari delapan arah cahaya |
| Tokoh terpisah dari latar | Foto grayscale, dan selisih terang tokoh terhadap latar diukur |
| Bagus dari jarak main | Semua penilaian memakai kamera main, foto dekat hanya tambahan |
| Garis tidak pecah atau berkedip | Rekam kamera bergerak pelan, bandingkan antar-frame |
| Fps sesuai target | RTX 3060 minimal 120 fps dan grafis bawaan AMD minimal 45 fps, di 1080p |
| Tidak menjiplak Persona 5 atau Google Maps | Dinilai agen yang tidak ikut membuat |

Laporannya memuat screenshot, jumlah segitiga, ukuran tekstur, draw call, dan yang belum selesai.

**Berhenti di sini. Tunggu persetujuan.**

### 7. Terapkan ke game (sangat besar)

**Berubah sejak contoh dibuat (31 Desember 2026):** pemain sekarang mencari rute sendiri ([rencana-mekanik.md](rencana-mekanik.md)), dan menu dirombak ([rencana-menu.md](rencana-menu.md)). Akibatnya:

- HP hanya peta, tujuan, dan jam janji. Kartu rute dan panel petunjuk besar di contoh tidak dipakai; panel itu hanya muncul setelah bertanya ke petugas.
- **Papan stasiun jadi yang paling penting.** Nomor peron, huruf jalur, dan arah harus terbaca dari jarak yang sama atau lebih jauh daripada sekarang. Ini syarat lulus stasiun pertama.
- Kaki bergeser dan orang yang menembus tokoh sudah dibereskan di game, jadi model baru memakai gerak dari game.

**Stasiun pertama: Gotokuji.** Selesai kalau bisa dimainkan utuh dari gerbang sampai naik kereta, minimal 120 fps di RTX 3060 dan 45 fps di grafis AMD (dengan pilihan "ringan" kalau perlu), tekstur di bawah 200 MB, lalu berhenti untuk dicoba. Stasiun lain tetap memakai gaya lama sampai itu disetujui.

#### Hasil Gotokuji

| | Target | Hasil (1080p, build produksi) |
|---|---|---|
| RTX 3060 | 120 fps | 1,6-2,4 ms per gambar |
| Grafis bawaan AMD | 45 fps | 14-16 ms, p95 di peron sore 32 ms |
| Memori tekstur | di bawah 200 MB | 205-222 MB, belum tercapai |
| Siap sejak judul | - | 3-5 detik RTX, 27-30 detik AMD. Sebelum siap, stasiun lama yang tampil |

Penilai yang tidak ikut membuat memberi 7/10, kemiripan Persona 5 3/10, tidak ada yang terasa menjiplak.

**Sudah dibereskan dari penilaian:** bayangan kaki tokoh, papan setengah tembus, jam yang menutupi papan, bercak terang di kereta saat malam, orang pucat di kualitas Ringan, dan shader yang baru disiapkan saat naik kereta.

**Belum, urut dari yang paling terasa:**
1. Kereta dan penumpangnya masih gaya lama, berdiri di sebelah tokoh baru.
2. Stasiun lain masih gaya lama, jadi pergantiannya terasa seperti dua game.
3. Di sisi kanan tangga, dinding menutupi sekitar 40% layar. Kameranya sengaja tidak diubah karena rasanya sudah disetujui.
4. Papan jadwal di aula tertutup label nama stasiun (dibereskan bersama HUD baru).
5. Tampilan dari atas: tokoh sulit ditemukan dan nomor peron tidak terlihat.
6. Hanya 12 rupa orang, jadi ada yang kembar berdekatan.

Urutan lengkapnya sesudah itu:

1. **Stasiun:** pembuat stasiun otomatis tetap dipakai, tapi potongannya (tiang, tangga, gerbang, toko, papan) diganti dengan model baru.
2. **Orang ramai:** gerak 260 orang di GPU tetap dipakai, dengan model baru yang punya versi sederhana untuk jarak jauh.
3. **Kereta**, luar dan dalam.
4. **Kota** yang terlihat dari kereta dan dari atas.
5. **HUD dan HP baru** disambungkan ke permainan, termasuk layar judul, panel di kereta, melodi, dan hasil supaya bentuknya seragam. Tombol "V" diganti karena sama dengan huruf jalur.
6. Pilihan kualitas grafis untuk laptop tanpa kartu grafis khusus.

Satu stasiun yang bisa dimainkan dikerjakan lebih dulu, baru sisanya.

## Risiko

| Risiko | Penanganan |
|---|---|
| Muka tokoh kurang bagus | Jalan VRoid di tahap 4 |
| Garis tepi menggandakan beban gambar | Hanya untuk benda dekat, dan jumlahnya diukur di tahap 6 |
| Game jadi lama dibuka karena file model | Batas awal 10 MB untuk satu stasiun, dimuat bertahap |
| Terlalu mirip Persona 5 lagi | Palet merah-hitam-putih tidak mendominasi dan ada penilaian independen |
| HUD terlihat seperti tiruan Google Maps, atau malah seperti aplikasi biasa | Warna sendiri, tepi cel shading, bentuk jendela kereta, dan lambang jalur Jepang |
| Lingkungan ramai menenggelamkan tokoh | Uji grayscale di setiap tahap, bukan hanya di akhir |
