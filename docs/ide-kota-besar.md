# Ide: kota besar dan rute tercepat

Usulan, 25 Desember 2026. Belum mengubah [rencana pengembangan](rencana-pengembangan.md). Angka bertanda **[A]** masih asumsi.

## 1. Idenya dalam satu kalimat

> HP lu bilang sampai jam 09:52. Buktikan lu bisa lebih cepat.

Pemain dapat titik A dan titik B di kota sebesar Tokyo. Seperti di Google Maps, muncul beberapa rute dengan perkiraan waktu. Pemain memilih satu, menjalaninya sendiri di stasiun 3D, dan boleh berubah pikiran di tengah jalan.

**Kenapa lawannya perkiraan HP?** Kalau aplikasi sudah memberi rute tercepat, pemain cuma disuruh menurut, dan itu membosankan. Jadi HP memberi rute yang *aman*. Ia tidak tahu tiga hal:

| Yang tidak diketahui HP | Yang bisa dilakukan pemain |
|---|---|
| Lu bisa jalan cepat dan memilih gerbong dekat tangga | Mengejar kereta yang menurut HP mustahil |
| Gangguan yang baru saja terjadi | Mendengar pengumuman, lalu ganti rute |
| Jalan pintas dan tata letak stasiun | Memakai yang sudah dihafal dari perjalanan sebelumnya |

## 2. Yang diuji lewat simulasi

Tiga kota acak berbentuk mirip Tokyo (jalur lingkar dan jalur yang menembus pusat), masing-masing 300 perjalanan yang butuh minimal satu transit. Kode: [kota-besar.mjs](simulasi/kota-besar.mjs), hasil: [hasil-kota-besar.txt](simulasi/hasil-kota-besar.txt).

| | Kecil | Sedang | Besar |
|---|---|---|---|
| Stasiun / jalur | 56 / 5 | 146 / 11 | 356 / 20 |
| Pasangan A ke B | 3.080 | 21.170 | 126.380 |
| Punya 2+ rute dengan selisih ≤5 menit | 12% | 33% | 39% |
| Berangkat 7 menit lebih telat, rute terbaik berubah | 9% | 26% | 36% |
| Transit 2x lebih cepat menghemat >2 menit | 44% | 56% | 60% |
| Satu jalur telat 12 menit, ganti rute menghemat >2 menit | 18% | 32% | 35% |
| Lama main, median (menit nyata) | 2,5 | 3,3 | 3,9 |

Artinya:

1. **Idenya jalan.** Di kota besar, A ke B yang sama bisa punya jawaban berbeda hanya karena jam berangkatnya beda.
2. **Besar saja tidak cukup.** Di kota terbesar pun, 61% perjalanan cuma punya satu rute yang masuk akal. Game harus **memilihkan** pasangan A dan B yang menarik, bukan mengacak begitu saja.
3. **Lompatan terbesar ada di kota sedang.** Dari 56 ke 146 stasiun, pilihan rute naik hampir 3 kali. Dari 146 ke 356 cuma naik sedikit. Jadi mulai dari pusat kota, lalu melebar.
4. **Cara menjalani sama pentingnya dengan memilih rute.** Transit cepat paling sering mengubah hasil. Stasiun 3D yang sudah dibuat tetap jadi inti, bukan hiasan.

Batasnya: kota, kecepatan, dan jarak antarkereta di sini buatan. Angkanya perlu diulang dengan bentuk jalur asli.

## 3. Satu perjalanan

```text
Dapat tujuan -> buka HP: 3 rute, waktu, transit, ongkos
     |
     v
Pilih rute -> jalan ke peron -> naik (pilih gerbong)
     ^                              |
     |                              v
     +-- ada kabar baru? ---- transit: lanjut, atau ganti rute
                                    |
                                    v
                    Sampai: selisih dengan HP, rute lu vs rute terbaik
```

Layar akhir adalah pancingan utama untuk main lagi: peta menampilkan rute lu dan rute yang sebenarnya paling cepat, serta **di titik mana lu kehilangan waktu**. Contoh: "Kalah 4 menit di transit kedua: gerbong lu jauh dari tangga."

Saat duduk di kereta, pemain memutuskan hal berikutnya: pindah gerbong, cek ulang rute, atau pasang telinga. Kalau tidak ada yang perlu diputuskan, perjalanan bisa dilewati.

## 4. Kenapa tiap sesi beda

| Bahan | Contoh |
|---|---|
| A dan B | Ribuan pasangan menarik di kota sedang, puluhan ribu di kota besar (perkiraan kasar dari tabel di atas) |
| Jam | Jam sibuk (kereta sering tapi penuh), siang (jarang), malam (kereta terakhir mulai habis) |
| Kejadian | Jalur telat, ekspres dibatalkan, hujan, festival di satu stasiun |
| Tujuan | Paling cepat, paling murah, maksimal satu transit, mampir ke stasiun C dulu |
| Lawan | HP, bayangan sendiri, bayangan teman, pemain lain |

Aturan yang menjaga keadilan: kejadian selalu diumumkan sebelum merugikan, dan semua peserta balapan mendapat kota yang persis sama.

## 5. Mode

| Mode | Isi | Butuh server? |
|---|---|---|
| **Perjalanan** | Inti game. A ke B, kalahkan HP. Bisa pilih kesulitan dan wilayah | Tidak |
| **Rute Harian** | Satu perjalanan per hari, sama untuk semua orang, hasil bisa dibagikan | Tidak |
| **Balap bayangan** | Kirim kode ke teman. Dia melihat bayangan lu berlari di stasiun yang sama | Tidak |
| **Balap langsung** | 2–8 orang, berangkat bareng, boleh beda rute | Ya, dan biayanya rutin |
| **Kereta Terakhir** | Ide awal: malam hari, jalur tutup satu per satu, harus sampai rumah | Tidak |
| **Cerita** | Lihat bagian 6 | Tidak |

**Balapan yang menarik** terjadi karena lawan memilih jalur lain: lu lihat titiknya di peta menyalip, lalu ragu. Mulai dari balap bayangan; balap langsung baru dibuat kalau yang bayangan terbukti dipakai.

## 6. Ide lama tidak dibuang

Kereta terakhir berubah dari *seluruh game* menjadi **puncak setiap hari**:

| Bagian hari | Perjalanan | Rasanya |
|---|---|---|
| Pagi | Kejar janji di kota yang ramai | Cepat, banyak pilihan |
| Siang | Bebas pilih tujuan, bisa mampir stempel | Jelajah |
| Malam | Pulang sebelum kereta terakhir | Tegang, pilihan makin sempit |

Satu hari = tiga perjalanan, sekitar 15 menit **[A]**, pas untuk satu sesi.

- **Tetap:** Dimas, buku stempel, Jalur Hoshi yang akan ditutup, Bu Sumire, kalah tetap memajukan cerita.
- **Berubah:** cerita 30 malam dipadatkan jadi **10 hari** (tetap 30 perjalanan). Hitungan mundurnya jadi 10 hari.
- **Bertambah:** stempel tersebar di kota yang jauh lebih luas, jadi buku itu alasan untuk mendatangi tempat baru.

## 7. Supaya orang bertahan sampai tujuannya tercapai

Dunia luas tanpa tujuan justru bikin orang berhenti. Jadi ada tiga lapis tujuan:

| Lapis | Tujuan | Selesai dalam |
|---|---|---|
| Pendek | Kalahkan HP di perjalanan ini | 3–5 menit |
| Menengah | **Hafal jalur:** tiap jalur punya tingkat. Fakta seperti "gerbong 3 dekat tangga" tercatat otomatis | Beberapa sesi |
| Panjang | Tamatkan 10 hari cerita, lalu lengkapi peta kota | ±5 jam cerita **[A]**, lalu bebas |

Kota terbuka **per wilayah**: mulai dari pusat dengan beberapa jalur, lalu melebar. Pemain baru tidak langsung dilempar ke 356 stasiun. Yang naik tetap pengetahuan pemain, bukan kecepatan karakternya.

## 8. Dunia sebesar itu dibuat dari mana

**Data.** Kementerian transportasi Jepang menyediakan [data jalur dan stasiun seluruh Jepang](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2023.html) berlisensi CC BY 4.0: boleh dipakai komersial dengan mencantumkan sumber. Isinya bentuk jalur, nama stasiun, dan operator. **Jadwal tidak ada**, jadi jadwal kita buat sendiri.

Sebagai gambaran, Tokyo Raya punya [158 jalur dan 2.210 stasiun](https://en.wikipedia.org/wiki/Transport_in_Greater_Tokyo) (data 2014, stasiun dihitung per operator). Target kita bukan semuanya.

**Stasiun 3D.** Ratusan stasiun tidak mungkin dibuat manual oleh satu orang:

| Tingkat | Jumlah [A] | Cara |
|---|---|---|
| Biasa | ±85% | Dirakit otomatis dari data: jumlah jalur, peron, lantai |
| Transit | ±12% | Dirakit otomatis, lalu dirapikan |
| Ikonik | 8–12 | Dibuat khusus, punya benda dan suasana sendiri |

Hanya stasiun tempat pemain berada yang dimuat, jadi ukuran kota tidak memberatkan HP. Yang jadi taruhan: apakah stasiun rakitan otomatis cukup beda satu sama lain.

**Nama asli atau fiktif?**

| Pilihan | Untung | Rugi |
|---|---|---|
| **A. Kota asli, identitas jalur sendiri** (saran) | "Gua pernah ke situ!" Pengetahuan dari game berguna di Jepang | Perlu cek hukum sebelum dijual |
| B. Kota fiktif berbentuk mirip Tokyo | Paling aman, bebas mengatur | Kehilangan daya tarik terbesarnya |

Untuk A: pakai nama tempat dan bentuk jalur, tapi warna, huruf, logo, nada, dan seragam dibuat sendiri. Nama jalur dan operator bisa berstatus merek, jadi periksa ke ahlinya sebelum halaman Steam tayang.

## 9. Pesaing

| Game | Mirip | Beda |
|---|---|---|
| [Geo Racers](https://gigazine.net/gsc_news/en/20260213-geo-racers) | Balapan A ke B naik transportasi umum, lihat papan keberangkatan, atur uang | Antarkota di peta. Ulasannya tidak menyebut jalan di stasiun 3D |
| Mini Metro | Peta jalur | Pemain membangun jalurnya, bukan menaikinya |
| Momotaro Dentetsu | Kereta keliling Jepang; serinya [terjual 20,1 juta](https://www.gematsu.com/2026/06/momotaro-dentetsu-series-sales-top-20-1-million) | Permainan papan soal membeli properti |

Geo Racers paling dekat, dan wajib dimainkan sebelum lanjut. Pembeda kita: **lu sendiri yang lari di stasiunnya**, dalam satu kota yang makin lama makin lu hafal.

## 10. Risiko

| Risiko | Penangkal |
|---|---|
| Peta besar bikin pusing | HP selalu menawarkan maksimal 3 rute; wilayah dibuka bertahap |
| Tinggal ikuti HP | Rute HP selalu aman tapi jarang tercepat. Kalau penguji cuma menurut dan tetap menang, desainnya gagal |
| Semua stasiun terasa sama | Uji 10 stasiun rakitan sebelum membuat ratusan |
| Terlalu besar untuk satu orang | Rilis pertama ±150 stasiun; balap langsung dan wilayah luar menyusul |
| Jadwal rilis Oktober 2027 | Isi berubah besar, jadi jadwal harus dihitung ulang setelah arah ini disetujui |

## 11. Langkah berikutnya: uji dulu, baru besar

**Prototipe M1b**, memakai stasiun dan kereta yang sudah jadi:

- [ ] Kota ±30 stasiun, 6 jalur, dengan stasiun yang dirakit dari data
- [ ] Layar HP: 3 rute, waktu, transit, ongkos
- [ ] Transit antarjalur dan pilih gerbong
- [ ] Satu gangguan di tengah jalan
- [ ] Layar akhir: rute lu vs rute terbaik
- [ ] Bayangan dari percobaan sebelumnya

**Lanjut ke ±150 stasiun kalau**, dari 5–8 penguji tanpa penjelasan **[A]**:

- ≥60% main perjalanan ketiga tanpa disuruh;
- ≥50% pernah meninggalkan rute saran HP atas kemauan sendiri;
- mereka bisa menjelaskan kenapa kalah atau menang.

Kalau syarat kedua gagal, memperbesar kota tidak akan menolong.

## 12. Yang perlu diputuskan

1. **Tokyo asli atau kota fiktif?** Saran: Tokyo asli dengan identitas jalur sendiri.
2. **Cerita dipadatkan jadi 10 hari?** Saran: ya, dan dibuat sesudah mode Perjalanan terbukti seru.
3. **Balapan:** mulai dari bayangan? Saran: ya.
