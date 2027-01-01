# Rencana mekanik: cari jalan sendiri

Status: tahap 1 dan 2 selesai 31 Desember 2026 di branch `mekanik`, belum dicoba pemilik game.

## Idenya

> "Temui Rin di **Gotokuji** sebelum 09:50."

Pemain cuma tahu stasiun tujuan dan jam janjinya. HP berisi peta jaringan, tanpa pencarian rute. Jalur, arah, peron, tempat ganti, dan kapan turun disimpulkan sendiri.

**Yang diputuskan pemilik game:** tujuan saja yang diberi tahu; peta tetap di HP; tidak ada pencarian rute. Sisanya di dokumen ini adalah usulan.

## Satu perjalanan

1. Muncul tujuan dan jam janji, dengan peta terbuka. Jam baru jalan setelah "Berangkat".
2. Pemain mencari jalur yang lewat tujuan dan tempat gantinya di peta.
3. Di stasiun, huruf jalur dan arah akhir dicocokkan dengan papan.
4. Di kereta, pemain memperhatikan stasiun berikutnya dan memutuskan kapan turun.
5. Kalau salah, buka peta lagi dan cari jalan dari situ. Jam terus jalan selama peta terbuka.
6. Sampai saat melewati gerbang mana pun di stasiun tujuan.
7. Hasil: tepat waktu atau telat, rute sendiri dibanding rute tercepat.

## Yang boleh dan tidak boleh diberi tahu

| Tempat | Sekarang | Nanti |
|---|---|---|
| HP | 3 rute lengkap dengan peron | Peta saja: pin tujuan, titik posisi, tanpa garis rute |
| HP di dalam kereta | Rute dari posisi sekarang | Peta tanpa titik posisi, jadi salah arah harus disadari sendiri |
| Kartu stasiun di peta | Nama, daerah, jalur | Ditambah: jalur mana yang kereta cepatnya berhenti di sini |
| Petunjuk di atas layar | "Naik ini", "Turun di sini" | Kosong, kecuali setelah bertanya ke petugas |
| Lantai stasiun | Panah ke peron | Kosong, kecuali setelah bertanya |
| Panel kereta | Pemberhentian, jam, gerbong dekat tangga | Tetap. Kereta asli juga punya diagram ini, dan gerbongnya hanya muncul kalau sudah pernah dipelajari |
| Tombol E | "Turun di Shibuya" | Tetap, karena itu nama stasiun berikutnya, bukan saran |
| Lawan "Perkiraan HP" | Posisinya terlihat | Hilang, karena membocorkan rute |
| Lawan "Teman" | Posisinya terlihat | Hanya "masih di jalan" atau jam tibanya. Rutenya dibuka di layar hasil |
| Papan, pengumuman, kabar gangguan | Ada | Tetap. Ini sumber informasi utama |

## Petugas

Setiap stasiun sudah punya loket petugas (dicek: 260 dari 260). Dekati, tekan E:

- dapat satu petunjuk: jalur, arah, dan peron untuk ruas berikutnya, plus panah di lantai;
- bayarannya 3 menit jam game;
- petunjuknya hilang begitu naik kereta. Kapan turun tetap urusan pemain.

Panduan dan panah yang sekarang dipakai ulang untuk ini, jadi tidak ada sistem baru. Tombol "Bantu cari peron" dihapus.

## Batas waktu

Diukur di 900 pasangan stasiun acak (2-15 km). "Orang" di sini berjalan santai, memilih ganti kereta paling sedikit, dan berhenti membaca sekitar 90 detik game sebelum tiap peron.

| | Porsi | Sampai dalam HP +10 | HP +20 | HP +20, sekali salah arah |
|---|---|---|---|---|
| Tanpa ganti | 9% | 85% | 95% | 88% |
| Ganti 1 kali | 57% | 65% | 89% | 76% |
| Ganti 2 kali | 34% | 49% | 93% | 73% |

**Mulai dari +20 menit.** Usul +10 yang sebelumnya terlalu ketat: hitungan itu belum memasukkan waktu membaca. Salah arah dihitung menambah 8 menit (median). Ini hitungan, bukan orang sungguhan, jadi angkanya diatur ulang setelah dimainkan. Batasnya satu angka saja supaya gampang digeser.

## Tingkat kesulitan

| Tingkat | Isi | Kapan |
|---|---|---|
| 1 | Tanpa ganti, tanpa gangguan | 2 perjalanan pertama |
| 2 | Ganti sekali, tanpa gangguan | Sampai 3 kali tepat waktu |
| 3 | Ganti 1-2 kali, dengan gangguan dan tangga ditutup | Sesudahnya |

- **Rute Harian** selalu tingkat 3, supaya sama untuk semua orang.
- **Tantang teman** memakai tingkat dari kodenya. Bentuk kode jadi `KT2`; kode lama ditolak dengan pesan yang jelas, karena perjalanannya sudah berbeda.
- **Kereta Terakhir** memakai tingkat 3. Kelonggaran berangkatnya naik dari 10 ke 30 menit, karena 10 menit tidak cukup untuk membaca peta. Kalahnya tetap kehabisan kereta.
- Pemain lama langsung masuk tingkat sesuai simpanannya. Simpanan tidak dihapus.

## Urutan kerja

### Tahap 1: versi kasar yang bisa dimainkan
| # | Pekerjaan | File utama | Selesai kalau |
|---|---|---|---|
| 1.1 | Pembuat perjalanan per tingkat, jam janji, keluar lewat gerbang mana pun, kode `KT2` | `core/trips.ts`, `journey.ts`, `challenge.ts`, `summary.ts` | Tiap tingkat memberi jumlah ganti yang benar di 200 seed |
| 1.2 | HP jadi peta saja | `ui/phone.ts`, `ui/map/`, `ui/model.ts`, `game/main.ts` | Tidak ada nama jalur atau garis rute yang bocor |
| 1.3 | HUD tanpa petunjuk rute; lawan tidak membocorkan posisi | `ui/play.ts`, `game/views.ts`, `game/session.ts` | Layar hanya berisi tujuan, jam, tempat, dan aksi |
| 1.4 | Petugas | `game/guide.ts`, `session.ts`, `stage.ts` | Satu petunjuk, 3 menit, hilang saat naik |

**Berhenti di sini.** Pemilik game mencoba beberapa perjalanan sebelum tahap 2. Kalau membaca peta terasa seperti kerjaan, aturannya diubah dulu.

### Tahap 2: dirapikan
| # | Pekerjaan | File utama |
|---|---|---|
| 2.1 | Perjalanan pertama mengajari: buka peta, cocokkan huruf jalur, perhatikan arah. Muncul sekali | `game/guide.ts` |
| 2.2 | Hasil: kedua rute di peta kota, salah arah dan stasiun kelewatan masuk daftar menit yang hilang | `core/summary.ts`, `ui/result.ts` |
| 2.3 | Kalimat judul, hasil, dan teks bagikan. Semuanya masih bilang "ngalahin HP" | `ui/title.ts`, `game/session.ts` |
| 2.4 | Hapus kode pencarian rute di HP yang tidak dipakai lagi, sesuaikan halaman `dev/` | `core/router.ts`, `dev/ui.ts`, `dev/seni/hp/` |

`dev/seni/hp/` (HP di contoh art) memakai kartu rute dari game. Bentuk Material-nya tetap, tapi isinya jadi peta. Ini harus ikut supaya build tidak rusak.

### Tahap 3: diuji
- **Bot baru, "pembaca peta":** ganti paling sedikit, berhenti membaca, dan kadang salah arah. Target tepat waktu: 85% tanpa salah, 70% dengan sekali salah, di tiap tingkat.
- **Uji kebocoran:** tes memeriksa isi HP dan HUD di sepanjang perjalanan, dan gagal kalau ada rute, peron, atau tempat turun yang muncul tanpa bertanya.
- **Uji browser:** tes yang ada sekarang mengikuti rute HP. Diganti: tes mengambil jawabannya dari `bestFromHere()`, bukan dari layar.
- **Yang tidak boleh berubah:** rasa gerak dan kamera, minigame melodi, stempel, naik dan turun kereta.

## Hasil tahap 1

Bot memainkan 200 perjalanan per baris lewat aturan game yang asli.

| | Pembaca peta | Sekali salah arah |
|---|---|---|
| Target | 85% | 70% |
| Tingkat 1 | 96% | 87% |
| Tingkat 2 | 93% | 71% |
| Tingkat 3 | 97% | **68%** |
| Kereta Terakhir | 96% | 94% |

- Tingkat 3 dengan salah arah kurang 2 poin dari target, dan tidak disetel: tunggu hasil main sungguhan.
- Kereta Terakhir: jam janji dihitung dari batas berangkat, bukan dari jam mulai. Yang menentukan kalah tetap habisnya kereta (21 dari sekitar 600 permainan bot).
- Petunjuk petugas gugur kalau jalurnya kena gangguan baru, dan boleh ditanyakan lagi kalau keretanya sudah habis.
- Stasiun berikutnya selalu disiapkan lengkap dari dalam kereta. Tanpa itu, turun tersendat 180-500 ms; sekarang 32-123 ms (RTX).

## Hasil tahap 2

- **Perjalanan pertama** (tingkat 1 saja): satu kalimat petunjuk per tempat di aula, peron, dan kereta. Isinya tetap, jadi tidak bisa membocorkan rute.
- **Menit yang hilang** menyebut salah arah, kelewatan, dan turun terlalu cepat. Sengaja hati-hati: pada kesalahan buatan bot, 73-92% salah arah dan 59-100% kelewatan yang tertangkap. Sebaliknya, tidak ada tuduhan palsu di ratusan perjalanan yang dijalani dengan benar.
- **Lihat di peta:** rute pemain berwarna, rute tercepat garis putus putih, dengan nama asal dan tujuan.
- "Naik jalur yang terganggu" hanya disebut kalau kabarnya sudah ada saat naik dan rute tercepat menghindarinya.

## Risiko

| Risiko | Penangkal |
|---|---|
| Peta dibuka-tutup terus, jadi mirip mengikuti petunjuk lagi | Jam tetap jalan, posisi tidak terlihat di kereta. Kalau belum cukup: titik posisi dihapus juga di stasiun |
| 260 stasiun terlalu ramai di peta | Tujuan diberi pin dan peta dibuka dengan posisi serta tujuan terlihat. Dicek di tahap 1 |
| Pemain baru menyerah | Tingkat 1 tanpa ganti kereta, dan petugas selalu ada |
| Salah naik kereta cepat dan tujuannya terlewat | Info kereta cepat di kartu stasiun dan papan. Ada 8 jalur yang punya kereta cepat |
| Stasiun asing bikin tersasar di dalam gedung | Papan arah ke tiap jalur sudah ada. Petugas jadi cadangan |

## Sengaja tidak dibuat

Catatan di HP, tujuan berupa teka-teki ("stasiun dekat menara merah"), kuota bertanya, nilai bintang, peta di dinding stasiun, dan percakapan dengan orang lewat. Semuanya baru dipikirkan kalau tahap 1 terbukti seru.
