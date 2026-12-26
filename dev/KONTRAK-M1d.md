# Kontrak M1d: stasiun seperti aslinya, jam sibuk, tangga ditutup

Aturan kerja sama dengan `dev/KONTRAK-M1c.md` (bahasa, TypeScript, server sendiri dengan `--bypass-lock`, tanpa git, tanpa paket baru, tiap perintah < 1 menit). Baca juga `docs/rencana-m1c.md` bagian Ronde 2 dan `AGENTS.md`.

## Denah baru (sudah jadi di core, jangan diubah)
`src/tokyo/types.ts`, `core/plan.ts`, `core/walk.ts`, `core/tutup.ts`, `data/kartu.ts`, `core/kepadatan.ts`.
- `Platform.y`: tinggi lantai peron. Negatif = di bawah aula (-4..-13), +7 = layang (relnya lewat di atas plafon aula). **Konstanta PLATFORM_Y, TRACK_BED_Y, STAIR_LENGTH tidak berlaku lagi**: pakai `p.y`, `p.y - 1.2`, `p.stair.z1 - p.stair.z0` (= 2 x |y|). Hapus pemakaiannya di berkasmu.
- `Platform.far`: tangga kedua di ujung peron, ke aula ujung. Bentuknya cermin dari `stair`.
- `StationPlan.halls`: aula utama (z 0..14) lalu aula ujung, semuanya y 0 dan selebar sama. `exitHall`: aula tempat tiap pintu keluar; aula tanpa pintu keluar tidak punya baris gerbang di sisi itu (dindingnya tertutup). Dengan 3 aula, aula utama tidak punya pintu sama sekali.
- `exitNames`: nama pintu, mis. "Marunouchi", dipakai di papan bersama 西口/東口 (barat/timur).
- `enclosed`: aula di bawah tanah. Tanpa jendela, langit, atau kota; plafon rendah, lampu; keluar gerbang = tangga naik ke cahaya jalan.
- `riders`: ribu orang per hari (Shibuya 2898, Mejiro 67). Dipakai untuk toko, hiasan, keramaian.
- Dalam satu sayap semua peron sama tinggi. Sayap selatan z > 14, utara z < 0. `heightAt(plan, z)`.
- `Platform.closed?: 'dekat' | 'jauh'`: tangga itu ditutup (selnya tidak bisa diinjak).
- Nomor peron tidak lagi urut dari kiri. Jarak antarperon 16 m atau lebih.

## STASIUN (port 5194): src/tokyo/world/station/**, tests/tokyo-papan.test.ts, dev/petunjuk.*
Gambar semua bentuk di atas. Rel layang tersambung melewati atas aula (tanpa lubang hitam); rel yang lebih rendah tetap masuk terowongan di bawah tiap aula, termasuk aula ujung. Tangga tertutup: pagar kuning di kedua mulutnya, papan 工事中 / 通行止め, panah ke tangga lain, petugas; papan gantung ke tangga itu diberi silang atau diarahkan ke jalan yang benar. Papan benar di semua 260 stasiun, dari semua aula, dengan dan tanpa penutupan.
Anggaran: Shinjuku <= 60 draw call dan <= 170 ribu segitiga dari kamera pemain; bangun <= 250 ms (stasiun terbesar), median <= 70 ms.

## LINGKUNGAN (port 5195): src/tokyo/world/city/{surroundings,streetFrame,streetBuildings,streetDetail,mask}.ts, src/tokyo/world/train/ride/**, dev/jendela.*, dev/kota.periksa.mjs
Kota di sekitar stasiun dan sambungan dari dalam kereta untuk tiga macam sayap: aula di atas rel (y -5), layang (y +7, tanah setinggi aula), bawah tanah (y -4..-13). `enclosed`: surroundings kosong (grup tanpa isi) tapi tetap mengembalikan objek yang sah. Stasiun campuran: kota hanya dari sayap permukaan. Kota tidak boleh menembus aula ujung, tangga, atau rel layang. `clearRange`, `gapTo`, `HANDOVER` tetap bertanda tangan sama; pertimbangkan aula ujung dan `platform.y` (posisi kereta y = platform.y).

## ORANG (port 5196): src/tokyo/people/**, src/tokyo/world/train/passengers.ts, src/tokyo/world/train/view.ts (hanya setPassengers), tests/tokyo-crowd.test.ts, dev/orang.*
- Kerumunan di semua denah: beberapa aula, dua tangga per peron, tinggi berbeda, pintu keluar di aula yang benar, menghindari tangga tertutup. `createCrowd(plan, { count, seed })` tetap; `update(dt, { player, openTracks, loads? })`, `loads: Readonly<Record<trackId, readonly number[]>>` = kepadatan per gerbong (1 = penuh). Antrean lebih panjang di gerbong dekat tangga; penumpang turun dulu baru yang lain naik; tidak ada yang naik ke gerbong penuh.
- `TrainView.setPassengers(loads: readonly number[])` menggantikan satu angka: 0..1.4 per gerbong, 1 = berdesakan sampai pintu, terlihat dari luar dan dalam. Lorong untuk pemain dan kamera tetap ada walau sempit. Anggaran: kereta penuh dari dalam <= 110 ribu segitiga, dari luar <= 70 ribu.
