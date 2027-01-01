# Kontrak langkah 2 dan 3: jeda, pengaturan, dan Gotokuji bergaya baru

Dasar: `docs/rencana-menu.md`, `docs/rencana-art.md` (tahap 7). Rupa yang dituju: `test-results/menu-latar.png` (adegan contoh, `dev/seni.html`) dan `dev/menu.html`. Rupa game sekarang: `test-results/goto-aula.png`, `goto-peron.png`.

## Aturan semua agen
- Hanya ubah file bagianmu. Jangan commit, stash, ganti branch, tambah dependensi, unduh, atau menjalankan ulang server 5173 (dinyalakan koordinator, Vite memuat ulang sendiri saat file berubah, jadi uji browsermu bisa terputus: ulangi).
- AGENTS.md: perubahan terkecil yang lengkap. File < 400 baris, fungsi < 50 baris, komentar pendek hanya untuk alasan. TypeScript strict, impor `.ts`. Tes untuk logika.
- Tiap perintah di bawah 1 menit kalau bisa; pecah dan jalankan bersamaan. Tes atau `tsc` yang merah karena file agen lain: laporkan, jangan perbaiki.
- **Tidak boleh berubah:** aturan game, denah (`plan`), tabrakan, rasa gerak, kamera, waktu, dan 259 stasiun lain. Rute tidak boleh bocor ke layar.
- Tidak menjiplak Persona, Google, atau merek asli. Semua nama toko dan poster karangan.
- Nilai dari foto, minimal 3 putaran, jujur seperti pengarah seni. Foto ke `test-results/goto/<bagian>/`. Kamera main yang dipakai, bukan sudut bebas.

## Bersama (sudah dipindah koordinator)
- `src/tokyo/seni/`: `toon.ts`, `shader/`, `model.ts`, `tokoh.ts`, `alat.ts` (Tukang, gabung, polos, lukisan, nyala, pijar), `lukis.ts`, `bagian.ts` (kolom, lampuTL, simpul, jendela, tenda...), `papan.ts`, `label.ts`. `dev/seni/**` hanya meneruskan dari sana, dan contoh lama harus tetap jalan. Yang boleh mengubah `src/tokyo/seni/**` hanya bagian A; yang lain mengusulkan.
- Model dan gambar: `public/model/`. Skrip Blender `art/*.py` menulis ke sana.
- `src/tokyo/world/gotokuji/bagian.ts`: antarmuka `Bagian`, `Aset`. Jangan diubah.
- `src/` tidak boleh mengimpor dari `dev/`. Potongan adegan yang berguna (`aula.ts`, `peron.ts`, `isian.ts`, `jalan.ts`, `kota.ts` di `dev/seni/adegan/`) disalin seperlunya ke `world/gotokuji/`.

## Denah Gotokuji (dari `city.plan('gotokuji')`, cek sendiri)
- Aula x 0..44, z 0..14, lantai y 0, plafon `ceilingOf(plan)`. Gerbang tiket di x 6 (barat) dan 37 (timur). Isi `plan.props`: 18 gerbang, 2 petugas, 2 mesin tiket, 2 loker, 2 mesin minuman, 4 pilar.
- Satu tangga x 20..24, z -14..0, naik ke peron y 7. Peron pulau x 18..26, z -84..-14: 4 pilar, 2 bangku, 1 kios, 1 mesin minuman. Rel 1 di x 16,4 (Seijo-Gakuenmae), rel 2 di x 27,6 (Shinjuku). Kereta z -81..-1 (lihat `TRAIN_LENGTH`), juga lewat di atas aula.
- **Benda harus mengisi kotak `plan.props` dan `plan.platforms` dengan tepat,** karena tabrakan, kamera, dan orang memakai denah. Benda tambahan hanya di tempat yang tidak bisa dilewati (menempel dinding < 0,3 m, di luar gerbang, di atas 2,4 m, atau di seberang rel).
- Papan memakai isi dan letak dari `signList`/`drawSign` (`world/station/papan.ts`, `kit.ts`, `art-signs.ts`) supaya huruf jalur, nomor, dan panahnya tetap benar. Rupanya boleh diganti (rangka hijau, badan papan contoh), ukurannya tidak boleh lebih kecil, dan harus terbaca dari jarak yang sama atau lebih jauh. Papan jadwal memakai `createBoards`, panah petugas memakai `createGuide`.

## A. Pondasi (`src/tokyo/seni/**`, `world/gotokuji/index.ts`, `aset.ts`, `suasana.ts`, `game/stage.ts`, `game/place.ts`, `game/main.ts` bagian render saja, `tests/tokyo-goto.test.ts`)
- `index.ts`: `createGotokujiView(plan, aset, { time }): StationView` merakit `buatAula` (`aula.ts`, B), `buatPeron` (`peron.ts`, C), `buatLuar` (`luar.ts`, D), papan, `createBoards`, `createGuide`. Selama bagian lain belum ada, pakai pengganti kosong di file mereka kalau file itu belum dibuat, dan jangan menimpanya sesudah ada.
- `aset.ts`: `muatAset(): Promise<Aset>`, sekali, di belakang layar setelah judul tampil, lewat `import()` supaya bundel awal tidak membesar. Kalau gagal atau belum selesai saat pemain sampai, stasiun lama dipakai. Tidak pernah menunggu di tengah permainan.
- **Tanpa composer dan tanpa tone mapping renderer:** kereta, stasiun lain, dan UI sudah disetel tanpa itu. Olahan warna contoh (ACES, paparan 0.98, kontras, warna bayangan di `dev/seni/adegan/cahaya.ts`) dipindah ke ujung shader toon dan `nyala`/`pijar`, dengan pilihan supaya contoh di `dev/` tetap tampak sama.
- `suasana.ts`: matahari, langit, dan lampu menurut `skyAt(time)`: pagi, siang, sore (seperti contoh), malam dengan lampu stasiun. Bayangan matahari mengikuti pemain, tidak merayap, dan mati di stasiun lain. Menyalakannya tidak boleh mengompilasi ulang shader stasiun lain di tengah jalan.
- Tokoh utama baru (`SK_Tokoh`) dipakai di semua stasiun dan di kereta begitu dimuat, tidak pernah berganti saat sedang terlihat. Bayangan bundar di bawah kakinya tetap ada di stasiun lama.
- `tembus.ts` (lubang titik) tetap bekerja pada bahan toon dan garis tepi.
- Kualitas: `setQuality('otomatis' | 'tajam' | 'ringan')` di `game/kualitas.ts`, dibaca dari `Settings` bagian P. Ringan: rasio piksel 1, bayangan 1024 tanpa gerak halus, tanpa garis tepi pada orang, lebih sedikit orang. Otomatis: turun sendiri kalau lambat (perluas `adapt`).

## B. Aula (`world/gotokuji/aula*.ts`)
Lantai, dinding, plafon, pilar, gerbang tiket, loket petugas (orangnya terlihat), mesin tiket, loker, mesin minuman, poster, mulut tangga, muka luar di balik gerbang barat dan timur. Aula di bawah rel layang: rasa stasiun kecil di pinggir Tokyo, besi hijau dan ubin, ada unsur kucing pembawa rezeki buatan sendiri (Gotokuji terkenal karena itu). `lihat`: plafon dan dinding tidak menghalangi kamera atau tampak dari atas (V); ikuti pola `cull` di `world/station/index.ts`.

## C. Peron dan tangga (`world/gotokuji/peron*.ts`)
Lantai dan tepi peron, ubin pemandu, tanda pintu (sesuai `track.doors`), atap dengan rangka hijau, pilar, bangku, kios, mesin minuman, jam, papan nama stasiun, tangga beserta pagarnya, rel, balas, tiang listrik, dan jembatan rel di atas aula. Kereta game (`createTrainView`) tetap dipakai: pastikan pas dan ikut bayangan. `lihat` seperti di atas; atap tidak boleh menutupi kamera.

## D. Kota di luar (`world/gotokuji/luar*.ts`)
Gedung, toko, jalan, tiang dan kabel, pohon, papan nama, terlihat dari peron layang (y 7), dari balik gerbang aula, dan dari kereta yang datang dan pergi. Menggantikan `createSurroundings` hanya untuk Gotokuji; lihat `game/place.ts` dan `world/city/surroundings.ts` untuk apa saja yang harus tetap ada (`setRiding`, `update`). Jendela dan papan menyala saat malam. Menyambung wajar dengan pemandangan dari kereta.

## E. Orang (`src/tokyo/people/crowd/toon*.ts`, `tests/tokyo-orang-toon.test.ts`)
`createToonCrowd(plan, { count, seed }): Crowd` (antarmuka `Crowd` yang sama), memakai `CrowdSim` yang ada tanpa mengubah aturannya, dengan badan `SK_OrangA/B/C` dan 4 warna masing-masing. Dekat: badan berkulit dengan garis tepi, langkah sesuai kecepatan, antre dan melihat HP seperti sekarang. Jauh: versi hemat. Muncul/hilang (`fade`) dan larut di depan lensa tetap jalan. `muatOrang(): Promise<...>` dimuat bersama `Aset`. Ukur CPU dan GPU untuk 40 dan 120 orang; anggaran 2 ms CPU di RTX laptop. `place.ts` milik A yang memanggilnya.

## P. Jeda, pengaturan, konfirmasi keluar (`ui/jeda.ts`, `ui/pengaturan.ts`, `ui/karcis.css`, `ui/index.ts`, `ui/model.ts`, `ui/play.ts`, `ui/phone.ts`, `ui/title.ts`, `game/setelan.ts`, `game/main.ts` kecuali bagian render, `game/controls.ts`, `audio/**`, `tests/tokyo-setelan.test.ts`, `tests/tokyo-session.test.ts`)
- Pindahkan rupa yang disetujui dari `dev/menu/jeda.*`, `pengaturan.*`, `kerangka.css` ke UI game (awalan kelas `kt-`), dengan data asli: dari, tujuan, janji, sisa, mode, jam berhenti. Nama tujuan panjang mengecil supaya muat.
- Escape: menutup HP dulu, lalu membuka jeda. Juga lewat tombol di layar. Otomatis saat tab disembunyikan atau jendela kehilangan fokus. Jam game, gerak, orang, dan suara berhenti total; lanjut tanpa lompatan waktu. Peta tertutup dan latar buram sampai papan tidak terbaca. Tidak bisa dibuka saat pintu transisi lompat stasiun sedang jalan.
- "Akhiri" bertanya dulu, fokus di Batal. Tombol Akhiri di HP saat main dihapus.
- `game/setelan.ts`: `Settings { utama, suasana, efek, pengumuman (0..100), kualitas: 'otomatis'|'tajam'|'ringan', kurangiGerak: boolean }`, tersimpan di localStorage, setelan rusak diganti bawaan satu per satu, `onSettings(cb)`. Suara: jalur utama, suasana, efek, pengumuman benar-benar terpisah. Tombol bisu di HUD = suara utama 0 dan kembali. "Kurangi gerak" berlaku di kamera, kota, dan CSS bersama `prefers-reduced-motion`.
- Pengaturan bisa dibuka dari judul (tombol kecil, menggantikan baris kredit yang pindah ke dalamnya) dan dari jeda.
- Perubahan `game/main.ts` dipegang dua agen: P menyunting bagian masukan, layar, dan jeda; A menyunting pembuatan renderer, `adapt`, dan pemanggilan `prewarm`. Sunting dengan Edit kecil-kecil dan baca ulang sebelum menyimpan.

## Halaman uji bagian
http://127.0.0.1:5173/dev/goto.html `?bagian=aula|peron|luar` (gabung dengan koma), `&kamera=x,y,z&lihat=x,y,z&jam=16.5&tokoh=x,y,z&kereta&atas`. Tunggu `window.goto?.siap`; `goto.pandang([..],[..])`, `goto.info()`, `goto.waktu`. Milik koordinator, jangan diubah. Sesudah A selesai merakit, uji juga di game: `/?debug&seed=7&level=1`, lalu `kt.choose()` dan `kt.session.journey = { ...kt.session.journey, station: 'gotokuji', time: 16.5 * 3600, pos: { x: 13, z: 7.5 }, path: [] }`.
