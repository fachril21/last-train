# Rencana menu: papan jadwal, karcis, dan buku stempel

Status: langkah 1-3 selesai 1 Januari 2027 di branch `mekanik`. Langkah 4 sedang berjalan, lihat [rencana-langkah-4.md](rencana-langkah-4.md). Gaya HUD dan stasiun ada di [rencana-art.md](rencana-art.md).

## Arah yang disarankan

Menu memakai benda yang memang ada di stasiun. Pemain sudah belajar membaca papan sejak layar pertama.

| Layar | Bendanya | Isinya |
|---|---|---|
| **Judul** | Papan jadwal di peron yang hidup | Tiap mode satu baris keberangkatan |
| **Jeda** | Karcis perjalanan yang sedang berjalan | Tujuan, jam janji, dan pilihan |
| **Hasil** | Karcis yang sama, dicap | Tepat waktu, mepet, atau telat, lalu rinciannya |
| **Koleksi** | Buku stempel | Satu halaman per jalur, bukan 260 kotak sekaligus |

### Judul

| Berangkat | Tujuan | Keterangan |
|---|---|---|
| **Sekarang** | **Perjalanan** | Tujuan baru, sekitar 3-5 menit |
| Hari ini | Rute Harian | "31 Desember", atau hasil lu kalau sudah main |
| Malam | Kereta Terakhir 終電 | Sampai sebelum kereta habis |
| Khusus | Tantang teman | Kolom kode langsung di baris ini |

- Perjalanan paling besar dan langsung terpilih. Satu Enter atau klik untuk mulai.
- Di bawah papan, lebih kecil: Buku stempel dan Pengaturan. Kredit pindah ke Pengaturan.
- Latar: peron Gotokuji dengan gaya art baru, orang lewat, kereta datang dan pergi. Papannya bidang tenang di atasnya, jadi tulisannya tidak bersaing dengan latar.
- Memilih mode menggerakkan dunia: pintu kereta terbuka, lalu peta HP muncul. Paling lama 0,6 detik, bisa dilewati, dan tidak ada saat mengulang.
- Kota malam dari judul sekarang tidak dibuang: tetap menjadi latar peta sebelum berangkat dan peta di layar hasil.

### Jeda (sekarang belum ada)

- Escape membuka jeda. Kalau HP terbuka, Escape pertama menutup HP.
- Jam dan suara berhenti. **Peta ikut tertutup**, kalau tidak jeda jadi cara membaca peta gratis.
- Pindah tab otomatis menjeda.
- Pilihan: Lanjut, Pengaturan, Akhiri perjalanan. "Akhiri" bertanya dulu, dan tombolnya di HP dihapus supaya jalan keluarnya satu.

### Hasil

1. Cap besar di karcis: tepat waktu, mepet, atau telat. Bisa langsung dilewati.
2. Rincian: rute lu dan rute tercepat, menit yang hilang, stempel baru, "Lihat di peta".
3. Tombol utama "Tujuan baru" setelah tepat waktu, "Coba lagi" setelah telat.

Bagian "Ajak teman" dirapatkan jadi satu tombol di belakang karcis.

### Pengaturan

Satu halaman tanpa tab, langsung berlaku dan tersimpan:

- **Suara:** utama, suasana, efek, pengumuman. Sekarang pilihan bisu pun tidak tersimpan.
- **Kontrol:** daftar tombol. WASD, lari, dan memutar kamera belum tertulis di mana pun.
- **Gambar:** otomatis, tajam, ringan, dan "kurangi gerak". Pilihan ini juga dibutuhkan gaya art baru di laptop tanpa kartu grafis.

## Kenapa arah ini

Dari riset tiga agent. Sebagian besar temuan dari artikel dan tangkapan layar, bukan dari memainkan gamenya.

| Temuan | Dipakai jadi |
|---|---|
| [Persona 5](https://www.famitsu.com/news/201711/13145540.html) dan [Persona 3 Reload](https://www.famitsu.com/news/202311/29325647.html): gaya menunya lahir dari tema ceritanya sendiri | Tema kita stasiun, jadi bendanya papan, karcis, stempel |
| [JR East Train Simulator](https://store.steampowered.com/app/2111630/JR_EAST_Train_Simulator/): menunya papan petunjuk dengan satu pilihan dominan | Satu baris besar, sisanya kecil |
| [Hi-Fi Rush](https://www.gameuidatabase.com/gameData.php?id=1678): dunia toon jadi latar menu | Peron hidup di belakang papan |
| [Neon White](https://www.gameuidatabase.com/gameData.php?id=1477): hasil dua tahap, lalu ulang seketika | Cap dulu, rincian kemudian |
| [Wordle](https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success): hasil dibagikan tanpa membocorkan jawaban | Teks bagikan tanpa rute (sudah begitu) |
| [Nielsen Norman Group](https://www.nngroup.com/articles/usability-heuristics-applied-video-games/): jalan keluar jelas dan konfirmasi | Jeda dan konfirmasi "Akhiri" |
| [Xbox Accessibility Guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101): teks minimal 18 px di 1080p | Ukuran teks dinaikkan; sekarang banyak yang 11-14 px |

**Yang sengaja dihindari**

- Merah-hitam-putih dominan, huruf guntingan, tulisan miring acak, siluet berpose: terlalu Persona.
- Pilihan menu sebagai titik di garis jalur: itu ciri [Mini Metro](https://www.killscreen.com/push-pull-yous-long-stretch-good-ui/). Bilah menu kita **sekarang** persis begitu, jadi memang perlu diganti.
- Menu yang harus dijalani dengan tokoh: lambat untuk game web.

**Arah lain yang dipertimbangkan:** peta jaringan sebagai menu (terlalu dekat Mini Metro dan padat), dan poster pengumuman dengan huruf raksasa (energinya paling mirip Persona 5, jadi paling gampang dituduh meniru).

## Urutan kerja

| # | Pekerjaan | Berhenti? |
|---|---|---|
| 1 | Contoh menu yang bisa diklik di `dev/menu.html`: judul, jeda, hasil, buku stempel. Latarnya adegan contoh Gotokuji | **Ya, lu pilih dulu** |
| 2 | Jeda, pengaturan tersimpan, dan konfirmasi keluar, langsung di game | |
| 3 | Stasiun Gotokuji dengan gaya art baru di game | **Ya, lu mainkan dulu** |
| 4 | Judul, HP, HUD, dan hasil dengan gaya baru di game, plus suara stasiun asli: [rencana-langkah-4.md](rencana-langkah-4.md) | **Ya** |
| 5 | Buku stempel | |
| 6 | Uji: keyboard penuh, ukuran teks, kontras, kecepatan buka, tes browser | **Ya** |

Nomor 2 dan 3 bisa dikerjakan bersamaan, karena filenya beda.

## Hasil contoh

- Judul bisa dipakai 0,2 detik setelah halaman dibuka, latar 3D tampil 2-3 detik, klik sampai peta 0,63 detik, latar 155 fps di RTX 3060 (1080p). Belum diukur di grafis bawaan.
- Penilai yang tidak ikut membuat: tidak ada yang terasa menjiplak. Kemiripan Persona 5 3/10, Mini Metro 2/10 di menu dan 4/10 di peta, Google Maps 2/10 dan 4/10. Layar terlemah: Pengaturan.
- Yang dipindahkan ke game nanti: tuas suara dan pilihan gambar baru tersimpan, "Lihat di peta" baru tombol, isi buku masih contoh, nama tujuan yang panjang perlu pengecilan huruf, dan belum ada suara cap.
- Perlu diputuskan: "Kereta Terakhir" dipakai sebagai nama game sekaligus nama mode.

## Selesai kalau

- Dari judul ke peta tetap satu klik, seperti sekarang.
- Judul bisa dipakai sebelum latar 3D selesai dimuat. Sampai itu siap, latarnya gambar diam.
- Semua menu bisa dipakai dengan keyboard saja, dan fokusnya selalu kelihatan.
- Teks menu minimal 18 px di 1080p dengan kontras minimal 4,5:1.
- Jeda tidak bisa dipakai untuk membaca peta atau papan stasiun.
- Penilai yang tidak ikut membuat tidak menyebutnya Persona, Mini Metro, atau aplikasi peta.

## Risiko

| Risiko | Penanganan |
|---|---|
| Papan jadwal terasa seperti tabel kantor | Satu baris jauh lebih besar, latar hidup, dan huruf berganti singkat saat dipilih. Dinilai di contoh |
| Latar peron berat di laptop biasa | Contoh art baru 32-37 fps di grafis AMD. Judul memakai versi ringan atau gambar diam |
| Jeda bocor jadi waktu berpikir gratis | Peta tertutup dan pemandangan diburamkan |
| Transisi membosankan setelah sekian kali | Hanya dari judul, tidak saat mengulang |

## Tidak dibuat sekarang

Ganti tombol keyboard, dukungan gamepad, pilihan bahasa, layar "tekan tombol apa saja", dan musik menu baru.
