# Prototipe M1b: kota besar

Pertanyaan yang diuji: **apakah mengalahkan perkiraan HP di kota sebesar Tokyo bikin orang mau main lagi, dan lagi?**

Prototipe satu malam (M1) tetap ada di `/malam-1.html`.

## Menjalankan

```powershell
npm run dev
```

Buka `http://localhost:5173`. Tambah `?debug&seed=7` untuk mengulang perjalanan yang sama terus.

| | Keyboard | Sentuh |
|---|---|---|
| Jalan | WASD / panah, atau klik lantai | analog, muncul di tempat jempol kiri mendarat |
| Lari | Shift | tarik analog melewati lingkaran |
| Putar kamera | seret | seret dengan jempol kanan |
| Naik / turun | E | tombol kuning |
| Menunggu | berdiri diam di peron yang benar, waktu dipercepat sendiri. T = percepat lagi | sama, tombol Percepat |
| Melodi stasiun (saat menunggu) | Spasi atau klik panel | ketuk panel |
| Pindah gerbong | A / D di kereta | panah di panel kereta |
| HP / lihat dari atas | M / V | tombol kanan atas |

## Isinya

- 260 stasiun Tokyo dan 24 jalur, 8 di antaranya punya kereta cepat. Semua kereta jalan menurut jadwal dan semua stasiun bisa didatangi.
- Tiap stasiun dirakit dari data: peron, tangga, aula, gerbang, toko, papan nama, dan kota di sekitarnya.
- HP memberi sampai 3 rute. Perkiraannya aman, jadi bisa dikalahkan dengan lari, memilih gerbong dekat tangga, atau rute yang lebih berani.
- Sebagian perjalanan kena gangguan. HP baru tahu 3 menit setelah pengumuman.
- Mode: Perjalanan, Rute Harian, Kereta Terakhir, Tantang teman (lewat kode, tanpa server).
- Saat menunggu: mainkan melodi khas stasiun itu. Ketukan yang pas mengisi Semangat (tenaga lari ekstra), dan satu putaran yang rapi (60% nada) memberi stempel stasiun. Ada 260 stempel.
- Lawan: perkiraan HP, percobaan lu sebelumnya, dan teman.
- Hasil: rute lu vs rute terbaik, dan di mana waktunya hilang.

## Cara menguji ke orang

Cari 5–8 orang. Kasih gamenya, jangan jelasin apa-apa, jangan bantu. Catat:

1. Berapa perjalanan yang mereka mainkan **tanpa disuruh**?
2. Pernah nggak mereka ninggalin rute saran HP atas kemauan sendiri?
3. Setelah satu perjalanan, tanya: "kenapa tadi menang atau kalah?"

**Lanjut** kalau ≥60% main perjalanan ketiga tanpa disuruh, ≥50% pernah ninggalin saran HP, dan mereka bisa menjelaskan alasannya.
**Berhenti atau ubah** kalau syarat kedua gagal. Memperbesar kota tidak akan menolong.

## Hasil uji dengan bot

60 perjalanan per mode, dijalani lewat aturan yang sama dengan pemain:

| Cara main | Menang di Perjalanan | Menang di Kereta Terakhir |
|---|---|---|
| Jalan santai, nurut HP | 32% | 42% |
| Lari, nurut HP | 65% | 100% |
| Lari, rute terbaik | 100% | 100% |

- Median 2 transit per perjalanan, sekitar 2,5–4 menit main.
- Di 85% perjalanan biasa, rute terbaik beda dari saran HP. Selisihnya sekitar 4,6 menit.
- Di mode Kereta Terakhir, 2 dari 60 perjalanan gagal kalau pemainnya santai dan nurut HP: transitnya terlalu mepet.

Bot tidak bisa membuktikan gamenya seru. Itu cuma bisa dijawab orang.

Ulangi dengan `node dev/uji-desain.mjs`.

## Yang belum benar atau belum terbukti

- **Data jaringan ditulis dari ingatan model AI, bukan data resmi.** Posisi stasiun kira-kira; urutan stasiun belum dicek ke sumber luar. Nama jalur dan warnanya karangan sendiri. Sebelum rilis, ganti dengan data resmi MLIT (CC BY 4.0).
- Jadwal, jarak antarkereta, dan ongkos adalah angka buatan.
- Bentuk dalam stasiun bukan tiruan stasiun aslinya.
- Performa baru diukur di RTX 3060 laptop, belum di HP atau laptop tanpa kartu grafis.
- Suara dibuat dari kode dan belum didengar siapa pun. Pengumuman suara tergantung perangkat.
- Penumpang di kereta diam, eskalator tidak bergerak.
