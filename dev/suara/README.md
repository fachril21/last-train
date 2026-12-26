# Suara pengumuman

Semua klip di `public/suara/` dibuat komputer (TTS), bukan rekaman stasiun atau operator mana pun. Kalimatnya disusun di `src/tokyo/audio/kalimat.ts`, cara baca di `src/tokyo/data/bacaan.ts`.

## Kredit

Teks singkat untuk layar kredit:

> Suara pengumuman: Kokoro-82M oleh hexgrad (Apache 2.0), suara jf_alpha dan jf_tebukuro. jf_tebukuro memakai data Koniwa, tebukurowokaini (CC BY): https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__tebukurowokaini.txt

- Model: [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. Kartu modelnya mencantumkan data latih CC BY; nama sumber per suara ada di `VOICES.md` repo itu.
- `genap/` = jf_alpha (di kereta, peron genap, gangguan), `ganjil/` = jf_tebukuro (peron ganjil).
- Suara laki-laki jm_kumo tidak dipakai: pengenal suara Jepang Windows salah dengar 20 dari 66 klip angkanya (jf_tebukuro 7), padahal nomor peron harus jelas.
- Diolah: dipotong, disamakan kerasnya, diberi warna pengeras suara, dijadikan mp3.
- Tabel kana ke fonem mengikuti simbol `misaki` (MIT).

## Membuat ulang

    <python yang punya kokoro> dev/suara/buat.py --model <folder model>
    ... --ganjil jm_kumo          ganti suara
    python dev/suara/buat.py --cek               ukur hasilnya (durasi, puncak, hening)

Perlu Node, ffmpeg, dan paket Python numpy, soundfile, torch, kokoro. Jalankan ulang setiap kali `CLIPS` atau bacaan berubah; tes memeriksa kelengkapan berkasnya, bukan bunyinya.

Mesin `--mesin windows` (Haruka) hanya untuk uji di komputer sendiri; jangan disebarkan, izin suaranya tidak jelas.
