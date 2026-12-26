# Kontrak M1c

Baca juga `dev/KONTRAK.md`, `docs/rencana-m1c.md`, `AGENTS.md`, `src/tokyo/types.ts`. Ubah hanya berkas milikmu. Tidak ada git, tidak ada paket baru, tidak menyentuh berkas agen lain.
Bahasa: komentar dan teks layar bahasa Indonesia santai; kode bahasa Inggris. TypeScript ketat, impor berakhiran `.ts`, fungsi < 50 baris, berkas < 400 baris, tanpa innerHTML/console.log.
Server dev proyek hidup di 5173 (jangan dimatikan). Untuk server sendiri: `npx vite --host 127.0.0.1 --port <portmu> --bypass-lock` dengan cacheDir sendiri; matikan setelah selesai. Playwright: `channel:'chrome'`, `--use-angle=d3d11 --ignore-gpu-blocklist`. Tiap perintah < 1 menit.

## JENDELA (port 5191): src/tokyo/world/train/ride/**, src/tokyo/world/city/{surroundings,streetFrame,streetBuildings,streetDetail}.ts, src/tokyo/world/station/tracks.ts, dev/jendela.*
Tujuan: dari dalam kereta, stasiun -> kota -> stasiun berikutnya menyambung tanpa pergantian mendadak.
- `RideState` mendapat `clear: { z0: number; z1: number } | null` (z dunia). Di rentang itu ride view tidak menggambar apa pun kecuali langit; `group.position` = posisi kereta, tetap boleh berubah tiap frame. `travelled` = meter nyata dari rumus gerak.
- `world/train/ride/index.ts` juga mengekspor `clearRange(plan: StationPlan, platform: Platform): { z0: number; z1: number }`: bagian dunia yang sudah digambar stasiun + surroundings di rel itu.
- Stage menampilkan stasiun DAN ride view bersamaan selama ujung stasiun < `HANDOVER` meter dari kereta; ekspor juga `HANDOVER` (jarak saat stasiun muncul/hilang tidak terlihat; sebaiknya <= 600).
- Tinggi rel, bantalan, kabel, tanah harus bertemu di batasnya; juga ke arah aula (rel masuk terowongan di bawah aula) dan untuk jalur bawah tanah.
- Kamera di dalam kereta (y peron + 1.3), melihat ke depan, samping, belakang. far = 1000.

## PETUNJUK (port 5192): src/tokyo/world/station/** kecuali tracks.ts, src/tokyo/game/guide.ts, src/tokyo/game/views.ts, src/tokyo/ui/{play,phone,parts}.ts, dev/petunjuk.*
Tujuan: pemain mencari peron dengan membaca papan seperti di stasiun Jepang sungguhan.
- `guideOf(city, trip, j, legs, help: boolean)`. help=false: teks HUD menyebut jalur, jenis, arah, dan jam, TANPA nomor peron. help=true: seperti sekarang. `trackId`, `exit`, `alightAt` tetap diisi di kedua keadaan (dipakai logika); stage hanya memanggil `highlight` kalau help.
- HP: tanpa nomor peron kecuali `showPhone({... help })`. Tombol "Bantu cari peron" di HUD memanggil `actions.help()`, hanya tampil di aula/peron saat belum aktif (`PlayView.help: boolean`).
- Papan gantung harus cukup untuk menemukan SETIAP peron dari mana pun di aula dan setelah turun kereta, dengan tata cara Jepang: papan arah peron (nomor, huruf jalur, warna, arah, panah), papan pintu keluar kuning, papan kepala tangga, papan jadwal keberangkatan per jalur di aula, nama stasiun di peron. Papan tidak boleh menyebut hal yang salah.

## SUARA (port 5193): src/tokyo/audio/**, src/tokyo/data/bacaan.ts, public/suara/**, dev/suara/**, tests/tokyo-suara.test.ts
Tujuan: semua pengumuman berbahasa Jepang dari berkas audio yang dibuat di komputer ini dengan TTS gratis.
- `src/tokyo/audio/kalimat.ts`: `type Announcement` (di bawah) dan `sentenceOf(a): { clips: readonly string[]; ja: string; id: string }` (murni, teruji). ja = kalimat utuh, id = terjemahan untuk teks layar.
- `GameAudio.announce(a: Announcement): void` menggantikan `announce(text)`. Memutar klip berurutan (fetch + decodeAudioData, disimpan), meredam suasana, menghentikan pengumuman lama saat yang baru mulai. Tidak ada klip = diam, tidak error.
- `bacaan.ts`: cara baca kana untuk 260 stasiun, dan nama Jepang + kana untuk 24 jalur (nama jalur di game ini karangan; jangan pakai nama jalur/operator asli).
