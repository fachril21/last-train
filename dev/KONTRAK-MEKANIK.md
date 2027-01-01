# Kontrak mekanik "cari jalan sendiri", tahap 1

Dasar: `docs/rencana-mekanik.md`. Pemain hanya tahu stasiun tujuan dan jam janji. **Tidak boleh ada rute, jalur yang harus dinaiki, peron, atau tempat turun yang muncul di layar tanpa bertanya ke petugas.**

Aturan kerja: ubah hanya file bagianmu. `src/tokyo/ui/model.ts` sudah final, jangan diubah. Jangan commit, jangan ganti branch, jangan stash/checkout file. Jangan sentuh server di port 5173 dan jangan mematikan proses yang bukan kamu jalankan. Tanpa dependensi baru. Perubahan sekecil mungkin (`AGENTS.md`). Tipe yang belum dibuat bagian lain akan membuat `tsc` merah sementara: laporkan saja, jangan perbaiki file orang lain. Komentar dan teks layar bahasa Indonesia, gaya "lu". Rasa gerak, `rasa.ts`, dan kamera tidak berubah.

## A. Aturan (`core/**`, `tests/tokyo-core|walk|gerak`, baru `tests/tokyo-mekanik.test.ts`, `dev/uji-desain.mjs`)

```ts
// trips.ts
export type Level = 1 | 2 | 3;
export const GRACE = 20 * 60;                       // kelonggaran di atas perkiraan tercepat HP
export interface Trip { ...; readonly level: Level } // target = perkiraan HP + GRACE = jam janji
export function levelFor(trips: number, wins: number): Level; // trips < 2 -> 1; wins < 3 -> 2; selain itu 3
export function createTrip(city, mode, seed, level: Level = 3): Trip;
// challenge.ts
export interface Challenge { ...; readonly level: Level } // KT2.<mode>.<level>.<seed>.... ; KT1 -> null
// journey.ts
export const ASK_SECONDS = 180, ASK_RANGE = 2.2;
export function nearStaff(city: City, j: Journey): boolean; // fase station, dalam ASK_RANGE dari tepi loket 'petugas' (y === 0)
// Input.action tambah 'ask': hanya kalau nearStaff, waktu maju ASK_SECONDS. Jauh dari loket: tidak terjadi apa-apa.
```
- Tingkat = jumlah ganti pada rute dengan ruas PALING SEDIKIT: 1 = tanpa ganti; 2 = tepat 1; 3 = 1 atau 2. Tingkat 1-2 tanpa gangguan dan tanpa tangga ditutup. Pasangan langsung cuma 9% dari pasangan acak, jadi untuk tingkat 1 pilih tujuan dari jalur yang lewat asal (jarak boleh 2-12 km). Syarat "2 rute bersaing" tidak berlaku di tingkat 1. Perjalanan harus tetap sama untuk mode+seed+level yang sama.
- Mode `terakhir`: `LAST_SLACK` 30 menit, selalu tingkat 3.
- Sampai = melewati gerbang mana pun di stasiun tujuan (`isOut`), bukan hanya `trip.exit`. `trip.exit` tetap ada untuk hitungan rute dan bot.
- `uji-desain.mjs`: tambah bot "pembaca peta" per tingkat (ruas paling sedikit, santai, berhenti membaca 90 detik game sebelum tiap ruas) dan varian sekali salah arah (naik arah sebaliknya, turun 2 stasiun kemudian, cari lagi). Target: 85% / 70% tepat waktu.

## B. Layar (`ui/**`, `dev/ui.ts`, `dev/ui.check.mjs`, `dev/seni/hp/**`)

- HP: kepala berisi dari/posisi, tujuan + kanji, jam janji, `mood`, batas berangkat kalau ada; sisanya peta. Tombol `Berangkat` (`actions.depart()`) sebelum main, tombol tutup saat main, `Akhiri`. Tanpa kartu rute, tanpa tab. Bekerja di 1440x900, 1024x768, dan 390x844.
- `hereId === null`: tulis "Di dalam kereta", titik posisi tidak digambar, peta tetap di tempat terakhir dan tidak meloncat.
- Peta: `Focus` tanpa `legs`; saat dibuka, posisi dan tujuan sama-sama terlihat dan namanya terbaca. Kartu stasiun (ketuk) menampilkan jalur, dan jalur mana yang kereta cepatnya berhenti di situ (`Line.rapidStops`). Hapus kode rute yang tidak dipakai lagi.
- HUD: `step === null` = papan petunjuk disembunyikan. Tombol "Bantu cari peron" dihapus. Kartu tujuan: nama, kanji, "Janji 09:50", sisa waktu. Tanpa pintu keluar. Lawan: label + status.
- Hasil dan judul: ganti semua "HP tiba", "lebih cepat dari HP" menjadi jam janji (tepat waktu / telat). `won` = tepat waktu. Kedua rute tetap ditampilkan di hasil.
- `dev/seni/hp`: rupa Material tetap, isinya ikut peta saja. Halaman contoh harus tetap jalan.
- Pakai rupa UI game yang sekarang; gaya art baru belum dipasang.

## C. Permainan (`game/**`, `audio/**` kalau perlu, `tests/tokyo-session.test.ts`, `dev/gerak/**`)

```ts
// session.ts
Session.create(city, mode, seed, challenge, level?: Level) // level = argumen ?? challenge?.level ?? (mode 'perjalanan' ? levelFor(trips, wins) : 3)
session.depart(): void            // started = true
session.advance({action:'ask'})   // kalau nearStaff: hitung rute terbaik dari sini (tahu gangguan yang sudah diumumkan dan tangga ditutup), simpan sebagai hint
session.hint: readonly Leg[] | null // hilang saat naik kereta
session.guide(): Guide            // step null, trackId null, exit null kalau tidak ada hint
// guide.ts
guideOf(city, trip, j, legs): Guide // tetap ada; dipakai hint dan uji. Tanpa parameter help
// main.ts, hanya saat ?debug
kt.choose()  -> sama dengan tombol Berangkat (dipakai banyak skrip dev; argumen lama diabaikan)
kt.answer()  -> guideOf dengan rute terbaik; dihitung ulang sekali tiap stasiun baru, rute terakhir dipakai saat di kereta
?level=1|2|3 -> memaksa tingkat
```
- `primary` (E): naik/turun didahulukan; kalau tidak ada dan `nearStaff` serta belum ada hint: label "Tanya petugas (3 menit)", aksi 'ask'. E di peron tetap mengingat tombol naik (`remember`).
- Panah lantai (`stage.ts` highlight) hanya dari `guide()` saat ada hint. Setelah bertanya, jawaban muncul di papan petunjuk.
- Lawan "HP" dihapus; `rivalView` untuk HUD hanya status ("masih di jalan" / "sampai 09:41"). Peta hasil tetap boleh menampilkan posisi.
- `showPhone`: `hereId` null saat di kereta. Peta kota di layar rencana hanya menandai asal dan tujuan, tanpa rute.
- `finish()`: judul, ringkasan, dan teks bagikan memakai jam janji. Teks bagikan tidak membocorkan rute: hapus deretan huruf jalur.
- `PHONE_LAG`, `askPhone`, `routeViews`, `marksOf` dihapus kalau tidak terpakai lagi. `phoneRoutes`/`fareOf` di core dihapus oleh bagian A kalau game dan tes tidak memakainya.

## D. Uji browser (`e2e/tokyo.spec.ts`, `dev/*.mjs` kecuali milik A dan B)

- Tes lama memakai `kt.choose('0')`, `s.guide()`, `s.legs`: ganti dengan `kt.choose()`, `kt.answer()`. Pakai `&level=3` untuk tes yang butuh ganti kereta.
- Tes baru: (1) perjalanan penuh tanpa bertanya, dan di sepanjang jalan HP serta HUD tidak pernah memuat rute, nomor peron, atau suruhan turun (`.kt-step` tersembunyi, `.kt-route` tidak ada); (2) bertanya ke petugas: waktu maju 3 menit, petunjuk dan panah muncul, hilang saat naik; (3) HP di kereta tidak menunjukkan posisi; (4) kode KT1 ditolak dengan pesan.
- Menjalankan: jangan memakai folder kerja langsung saat bagian lain masih mengedit. Koordinator yang menjalankan di akhir.

# Tahap 2: dirapikan

Aturan kerja sama dengan tahap 1. `ui/model.ts` sudah diubah koordinator (LegView tanpa `kind`, `toward`, `trackNumber`): sesuaikan pemakaiannya di file bagianmu.

## 2A. Menit yang hilang (`core/summary.ts`, baru `tests/tokyo-hasil.test.ts`)

`lossesOf(city, trip, j): Loss[]` tetap sama tanda tangannya. Tambah tiga sebab, dalam menit yang benar-benar hilang:
- salah arah: naik jalur yang benar ke arah sebaliknya. "Salah arah di Ueno, naik yang ke Shibuya";
- kelewatan: tetap di kereta melewati stasiun yang seharusnya tempat turun. "Kelewatan Ueno, baru turun di Akihabara";
- turun terlalu cepat: turun lalu naik lagi layanan dan arah yang sama. "Turun terlalu cepat di Inaricho".
Bandingkan perkiraan tiba dari titik keputusan dengan yang terjadi (`findRoute`, BEST_PACE, gangguan yang berlaku). Menunggu dan gerbong akibat kesalahan yang sama tidak dihitung dua kali. Rute lain yang wajar tapi sedikit lebih lambat BUKAN kesalahan: jangan dituduh salah arah. Rute terbaik yang dijalani bot tidak boleh menghasilkan satu pun dari tiga sebab ini di banyak seed. Paling banyak 3 baris seperti sekarang. Perhitungan < 100 ms.

## 2B. Layar hasil dan peta kota (`ui/result.ts`, `ui/ui.css`, `ui/index.ts`, `world/city/**`, `dev/ui.ts`, `dev/ui.check.mjs`, `dev/kota.*`)

- `CityView.showRoute(mine, best?)`: keduanya `readonly { lineId; stops }[] | null`. Rute pemain memakai warna jalur seperti sekarang; rute tercepat dibedakan bukan hanya lewat warna (misalnya garis putus putih di sampingnya). Ruas yang sama tetap terbaca dua-duanya.
- Layar hasil: tombol "Lihat di peta" mengecilkan papan hasil jadi satu bilah bawah (keterangan garis "Rute lu" / "Paling cepat" dan tombol "Kembali ke hasil"), sehingga kota 3D dengan kedua rute terlihat. Escape juga kembali. Fokus keyboard mengikuti. Murni keadaan UI, tanpa Actions baru. Setiap hasil baru mulai dari papan penuh.

## 2C. Pelajaran perjalanan pertama dan sambungan (`game/**`, `ui/phone.ts`, `tests/tokyo-session.test.ts`)

- Baru `game/ajar.ts`: `lessonOf(trip, j, where): Step | null`, murni dari keadaan. Hanya kalau `readProgress().trips === 0` dan `trip.level === 1`. Jawaban petugas (`guide.step`) selalu didahulukan. Dibaca sekali saat sesi dibuat.
- Isi (boleh dirapikan, paling panjang dua baris pendek): aula "Cari huruf jalurnya di papan" / "Lupa jalurnya? Buka peta (M). Bingung? Tanya petugas"; peron "Cek arah keretanya" / "Tujuan akhirnya harus searah tujuan lu di peta"; kereta "Perhatikan stasiun berikutnya" / "Pencet E sebelum stasiun tujuan lu"; stasiun tujuan "Sampai! Keluar lewat gerbang mana saja"; stasiun lain setelah turun "Ini bukan tujuan lu" / "Buka peta (M) dan cari jalan dari sini".
- Tidak boleh menyebut nama jalur, nomor peron, arah, atau stasiun turun. Tes: isi pelajaran tidak berubah kalau tujuan atau rutenya diganti.
- HP saat `firstTime`: ganti kalimatnya dengan cara membaca peta dalam satu kalimat: garis yang lewat posisi dan tujuan, ingat hurufnya dan stasiun ujungnya.
- `finish()` di main.ts: `cityView.showRoute(mine, best)` dan `focus` mencakup kedua rute.
- `views.ts`: LegView tanpa tiga kolom itu.

## 2D. Uji (`e2e/tokyo.spec.ts`, `dev/ui.shot.mjs`, skrip `dev/*.mjs` lain)

- Tes yang memakai `level=1` dengan simpanan kosong sekarang melihat pelajaran di `.kt-step`: sesuaikan (misalnya isi simpanan `trips` lebih dulu) tanpa melemahkan uji kebocoran.
- Tes baru: pelajaran muncul di perjalanan pertama tingkat 1, berganti dari aula ke peron ke kereta, dan tidak ada di perjalanan kedua; "Lihat di peta" menampilkan kota dan kembali lagi lewat tombol dan Escape.
- Hapus selector mati `.kt-phone-list` di `dev/ui.shot.mjs`. Jangan menjalankan Playwright terhadap folder kerja; koordinator yang menjalankan.
