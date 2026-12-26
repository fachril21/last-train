"""Buat semua klip pengumuman ke public/suara/<genap|ganjil>/. Daftar klip dibaca dari src/tokyo/audio/kalimat.ts. Lihat README.md.

  <python kokoro> dev/suara/buat.py --model <folder model>            suara yang dipakai game
  python dev/suara/buat.py --mesin windows --genap "Microsoft Haruka Desktop" --ganjil "Microsoft Haruka Desktop"
  python dev/suara/buat.py --cek                                      ukur berkas yang sudah ada

Mesin baru = satu fungsi (clips, suara, args) -> iterator (id, sampel mono float, laju), didaftarkan di MESIN.
"""
import argparse
import json
import subprocess
import sys
import tempfile
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

from kokoro_kana import kokoro

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "suara"
CAST = ("genap", "ganjil")
RATE, BITRATE = 24000, "32k"
SILENCE = {"jeda": 0.2, "titik": 0.5}  # detik
SPEECH_DB, FLOOR_DB, CEILING, KNEE = -19.0, -60.0, 0.8, 0.5  # FLOOR -42 pernah memakan konsonan awal (hi, tsu)
EDGE = 0.02  # detik yang disisakan di tepi supaya konsonan tidak terpotong

Clips = dict[str, str]
Voiced = Iterator[tuple[str, np.ndarray, int]]

SAPI = r"""
param($in, $out, $voice)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($voice); $s.Rate = -1
$clips = Get-Content -Raw -Encoding UTF8 $in | ConvertFrom-Json
foreach ($c in $clips.PSObject.Properties) { $s.SetOutputToWaveFile((Join-Path $out ($c.Name + '.wav'))); $s.Speak($c.Value) }
$s.Dispose()
"""


def windows(clips: Clips, voice: str, _args: argparse.Namespace) -> Voiced:
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / "klip.json").write_text(json.dumps(clips), encoding="utf-8")
        (folder / "baca.ps1").write_text(SAPI, encoding="utf-8")
        subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(folder / "baca.ps1"),
                        str(folder / "klip.json"), tmp, voice], check=True)
        for name in clips:
            samples, rate = sf.read(folder / f"{name}.wav")
            yield name, samples, rate


MESIN = {"windows": windows, "kokoro": kokoro}


def read_clips() -> Clips:
    code = "import('./src/tokyo/audio/kalimat.ts').then((m) => console.log(JSON.stringify(Object.fromEntries(Object.entries(m.CLIPS).map(([k, c]) => [k, c.kana])))))"
    done = subprocess.run(["node", "-e", code], cwd=ROOT, check=True, capture_output=True, encoding="utf-8")
    return json.loads(done.stdout)


def frames_db(x: np.ndarray, rate: int) -> np.ndarray:
    n = max(1, rate // 200)  # 5 ms
    rows = x[: len(x) // n * n].reshape(-1, n)
    return 10 * np.log10((rows**2).mean(axis=1) + 1e-12)


def trim(x: np.ndarray, rate: int) -> np.ndarray:
    db, n = frames_db(x, rate), max(1, rate // 200)
    loud = np.flatnonzero(db > db.max() + FLOOR_DB)
    edge = int(EDGE * rate)
    y = x[max(0, loud[0] * n - edge): (loud[-1] + 1) * n + edge].copy()
    fade = np.linspace(0, 1, edge // 2)
    y[: len(fade)] *= fade
    y[-len(fade):] *= fade[::-1]
    return y


def station_speaker(x: np.ndarray, rate: int) -> np.ndarray:
    """Warna pengeras suara: potong halus di bawah 220 Hz dan di atas 6 kHz, sedikit terang di 2,5 kHz."""
    f = np.fft.rfftfreq(len(x) + rate, 1 / rate)
    shape = 1 / np.sqrt(1 + (220 / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / 6000) ** 4)
    shape *= 1 + 0.35 * np.exp(-(np.log2(np.maximum(f, 1) / 2500) ** 2))
    return np.fft.irfft(np.fft.rfft(x, len(x) + rate) * shape)[: len(x)]


def level(x: np.ndarray, rate: int) -> np.ndarray:
    db = frames_db(x, rate)
    speech = 10 ** (db[db > db.max() - 25] / 10)
    y = x * 10 ** (SPEECH_DB / 20) / np.sqrt(speech.mean())
    a = np.abs(y)
    return np.where(a < KNEE, y, np.sign(y) * (KNEE + (CEILING - KNEE) * np.tanh((a - KNEE) / (CEILING - KNEE))))


def ffmpeg(args: list[str], data: bytes = b"") -> bytes:
    return subprocess.run(["ffmpeg", "-v", "error", "-y", *args], input=data, check=True, capture_output=True).stdout


def encode(name: str, x: np.ndarray, rate: int) -> tuple[str, float]:
    ffmpeg(["-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-ar", str(RATE), "-c:a", "libmp3lame", "-b:a", BITRATE,
            "-map_metadata", "-1", str(OUT / f"{name}.mp3")], x.astype("<f4").tobytes())
    return name, round(len(x) / rate, 3)


def build(args: argparse.Namespace) -> None:
    clips = read_clips()
    spoken = {k: v for k, v in clips.items() if k not in SILENCE}
    seconds: dict[str, float] = {}
    for role in CAST:
        (OUT / role).mkdir(parents=True, exist_ok=True)
        with ThreadPoolExecutor() as pool:
            jobs = [pool.submit(encode, f"{role}/{k}", np.zeros(int(s * RATE)), RATE) for k, s in SILENCE.items()]
            for name, x, rate in MESIN[args.mesin](spoken, getattr(args, role), args):
                jobs.append(pool.submit(encode, f"{role}/{name}", level(trim(station_speaker(x, rate), rate), rate), rate))
            made = dict(j.result() for j in jobs)
        seconds |= {f"{role}/{k}": made[f"{role}/{k}"] for k in clips}
        for old in (OUT / role).glob("*.mp3"):
            if old.stem not in clips:
                old.unlink()
    manifest = {"mesin": args.mesin, "suara": {role: getattr(args, role) for role in CAST}, "detik": seconds}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n", encoding="utf-8")


def measure(name: str, expected: float) -> dict[str, float]:
    x = np.frombuffer(ffmpeg(["-i", str(OUT / f"{name}.mp3"), "-f", "f32le", "-ac", "1", "-"]), "<f4")
    if Path(name).name in SILENCE:
        return {"detik": len(x) / RATE, "selisih": abs(len(x) / RATE - expected), "puncak": float(np.abs(x).max())}
    db = frames_db(x, RATE)
    loud = np.flatnonzero(db > db.max() + FLOOR_DB)
    speech = db[db > db.max() - 25]
    quiet = np.diff(loud).max(initial=1) * 0.005
    return {"detik": len(x) / RATE, "selisih": abs(len(x) / RATE - expected), "puncak": float(np.abs(x).max()), "ucapan_db": float(10 * np.log10((10 ** (speech / 10)).mean())),
            "awal": loud[0] * 0.005, "akhir": (len(db) - 1 - loud[-1]) * 0.005, "hening_tengah": quiet}


def check() -> None:
    spoken_text = read_clips()
    clips = {f"{role}/{k}": v for role in CAST for k, v in spoken_text.items()}
    manifest = json.loads((OUT / "manifest.json").read_text(encoding="utf-8"))["detik"]
    if clips.keys() != manifest.keys():
        sys.exit("manifest tidak cocok dengan CLIPS; jalankan buat.py lagi")
    with ThreadPoolExecutor() as pool:
        rows = dict(zip(clips, pool.map(measure, clips, manifest.values())))
    spoken = {k: r | {"mora_per_detik": len([c for c in clips[k] if c not in "、。 ゃゅょぁぃぅぇぉャュョァィゥェォ"]) / r["detik"]} for k, r in rows.items() if clips[k]}
    for key in next(iter(spoken.values())):
        order = sorted(spoken, key=lambda k: spoken[k][key])
        print(f"{key:15} min {spoken[order[0]][key]:7.3f} ({order[0]})  tengah {spoken[order[len(order) // 2]][key]:7.3f}  maks {spoken[order[-1]][key]:7.3f} ({order[-1]})")
    files = list(OUT.glob("*/*.mp3"))
    print(f"{len(files)} berkas, {sum(f.stat().st_size for f in files) / 1e6:.2f} MB, {sum(r['detik'] for r in rows.values()):.0f} detik")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mesin", choices=MESIN, default="kokoro")
    parser.add_argument("--genap", default="jf_alpha", help="suara di kereta dan peron genap")
    parser.add_argument("--ganjil", default="jf_tebukuro", help="suara di peron ganjil")
    parser.add_argument("--model", type=Path, help="folder model (kokoro)")
    parser.add_argument("--cek", action="store_true")
    options = parser.parse_args()
    if not options.cek:
        build(options)
    check()
