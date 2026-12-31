# Kontrak gerak (kelompok 0-2)

Rencana dan angka audit: `docs/rencana-gerak.md`. Branch `gerak`. Skrip audit lama: `test-results/gerak/{ukur,gerbang,kamera}.mjs`.

## Aturan semua agen
- Hanya ubah file milikmu. Tanpa git, paket baru, unduhan, atau agen tambahan. Jangan sentuh `AGENTS.md`, `art/`, `dev/seni*`, `dev/gaya*`, `docs/`.
- Perubahan terkecil yang lengkap. Ikuti gaya kode sekitar: komentar pendek berbahasa Indonesia hanya untuk alasan, data tidak diubah di tempat, fungsi < 50 baris, file < 400 baris, tanpa `console.log`.
- Tes dulu, baru kode. Cakupan `src/tokyo/core` minimal 80%.
- Server dev sudah jalan di 5173 (HMR). Jangan menyalakan atau mematikan server. Tiap perintah paling lama 1 menit. Berkas sementara di `test-results/gerak/<bagianmu>/`.
- Kode orang lain sedang berubah: kalau `tsc` atau tes gagal di file yang bukan milikmu, tunggu sebentar lalu ulangi, jangan dibenerin sendiri.

## Yang disepakati
- `RASA` di `src/tokyo/core/rasa.ts` (sudah ada): dibaca setiap langkah, jangan disalin ke konstanta. Boleh menambah angka baru di sana lewat bagian CORE saja.
- `Journey.vel` (sudah ada, masih nol): kecepatan nyata pemain, meter per detik. Diisi CORE untuk jalan manual maupun mengikuti titik yang diklik. Nol saat diam, menempel dinding ke arah itu, atau di kereta. `moving` tetap berarti "pemain bermaksud bergerak"; badan boleh masih meluncur sebentar saat `moving` false.
- Tampilan (TAMPILAN) tidak lagi menebak kecepatan dari posisi: pakai titik di antara langkah sebelumnya dan sekarang, dan arah dari `vel`.

## Pembagian
| Bagian | File |
|---|---|
| CORE | `src/tokyo/core/{move,journey,rasa,bot}.ts`, `src/tokyo/game/session.ts`, `tests/tokyo-gerak.test.ts`, tes lama yang memang terdampak |
| TAMPILAN | `src/tokyo/game/{stage,main,camera}.ts`, file baru `src/tokyo/game/sela.ts`, `tests/tokyo-sela.test.ts` |
| UJI | `dev/gerak.html`, `dev/gerak/**`, `dev/gerak.ukur.mjs` |

# Kelompok 3-5

Aturan di atas tetap berlaku. Setelan kelompok 0-2 sudah disetujui pemilik game ("pas"): jangan ubah rasa jalan, angka lama di `RASA`, atau `src/tokyo/core/{move,journey,bot}.ts`. Angka baru untuk kelompok ini sudah ada di `rasa.ts`. **Server di 5173 sekarang milik pemilik game: pakai saja, jangan dimatikan atau dinyalakan ulang.** `Stage.update` sudah mengirim `vel` ke kerumunan.

| Bagian | File |
|---|---|
| KAMERA | `src/tokyo/game/{camera,stage,main}.ts`, file baru `src/tokyo/game/halangan.ts` bila perlu, material stasiun hanya bila perlu untuk memudar, `tests/tokyo-kamera.test.ts`, `dev/gerak/**` dan `dev/gerak.ukur.mjs` |
| KAKI | `src/tokyo/people/{gait,character}.ts`, rumus langkah di `src/tokyo/people/crowd/material.ts`, `tests/tokyo-kaki.test.ts` |
| ORANG | `src/tokyo/people/crowd/**` kecuali `material.ts`, `tests/tokyo-orang.test.ts`, `tests/tokyo-crowd.test.ts` |
