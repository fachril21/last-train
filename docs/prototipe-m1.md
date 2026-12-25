# Prototipe M1: apakah ngejar kereta itu seru?

| | |
|---|---|
| Pertanyaan | Apakah orang yang belum pernah lihat game ini paham cara pulang tanpa dijelaskan, dan mau mengulang tanpa disuruh? |
| Aksi inti | Baca papan, pilih peron, naik kereta yang benar |
| Nasib kode | `src/core` dipakai terus. `src/world` cuma kotak abu-abu dan akan diganti |
| Lolos (G1) | 5–8 penguji: ≥80% sampai rumah dalam 3 percobaan **dan** ≥60% mengulang tanpa disuruh |
| Gagal | Tidak lolos setelah dua kali perbaikan |
| **Hasil** | **Sementara, belum ada penguji manusia.** Alur menang, kalah, salah arah, dan ulang sudah jalan di tes otomatis |

## Menjalankan

```powershell
npm install
```

```powershell
npm run dev
```

Buka `http://localhost:5173/malam-1.html`. Tambah `?debug&jam=23:58` untuk mulai lebih telat.

Kontrol: WASD atau klik lantai, Shift lari, E naik/turun/tanya, T duduk (waktu dipercepat), M peta.

## Malamnya

Mulai di Kita jam 23:46, rumah di Hoshi. Kereta 23:49 menuju arah yang salah dan datang duluan. Kereta yang benar jam 23:52, terakhir 00:03. Yang salah naik jam 23:49 masih bisa balik dari Hana jam 00:00.

## Cara menguji ke orang

1. Kasih game-nya, bilang "coba mainin", lalu diam. Jangan bantu.
2. Catat: apa yang pertama dilakukan, kapan bingung, dan apakah menekan "Main lagi" atas kemauan sendiri.
3. Di layar hasil, minta penguji menekan **Salin data uji** dan kirim isinya. `mulai` = berapa kali main, `porsiLari` = seberapa sering lari (dipakai untuk memutuskan nasib stamina).
4. Tanya satu hal saja: "Bagian mana yang bikin kesal?"

## Beda dari rencana

- Pilih gerbong, stempel, dan malam di luar belum ada; itu isi M2.
- Tautan web untuk penguji belum dibuat karena butuh akun hosting.
