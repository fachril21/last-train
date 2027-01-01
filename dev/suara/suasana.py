"""Potong rekaman lapangan jadi putaran suasana yang menyambung.

    python dev/suara/suasana.py <rekaman.wav> <mulai detik> <panjang detik> <hasil.mp3> [--potong-bawah 120]

Ujung disambung ke awal dengan crossfade sama kuat, lalu kerasnya disamakan. Perlu numpy, scipy, soundfile, ffmpeg.
"""
import argparse
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SAMBUNG = 3.0  # detik crossfade
KERAS = -26.0  # dBFS rata-rata; suasana harus jauh di bawah pengumuman
PUNCAK = 0.7  # lonjakan di atas ini dilembutkan


def putaran(y: np.ndarray, sr: int) -> np.ndarray:
    """y lebih panjang SAMBUNG detik dari hasilnya; ekornya dilebur ke awal."""
    f = int(SAMBUNG * sr)
    t = np.linspace(0, np.pi / 2, f)[:, None]
    return np.vstack([y[:f] * np.sin(t) + y[-f:] * np.cos(t), y[f:-f]])


def olah(y: np.ndarray, sr: int, bawah: float) -> np.ndarray:
    y = putaran(sosfilt(butter(2, bawah, "highpass", fs=sr, output="sos"), y, axis=0)[sr:], sr)  # detik pertama: filter belum tenang
    y = y * 10 ** (KERAS / 20) / np.sqrt(np.mean(y**2))
    return np.where(np.abs(y) > PUNCAK, np.sign(y) * (PUNCAK + 0.2 * np.tanh((np.abs(y) - PUNCAK) / 0.2)), y)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("rekaman"), p.add_argument("mulai", type=float), p.add_argument("panjang", type=float), p.add_argument("hasil")
    p.add_argument("--potong-bawah", type=float, default=120, help="Hz; membuang gemuruh angin dan mesin")
    a = p.parse_args()
    sr = sf.info(a.rekaman).samplerate
    y, _ = sf.read(a.rekaman, start=int(a.mulai * sr), frames=int((a.panjang + SAMBUNG + 1) * sr), always_2d=True)
    if len(y) < int((a.panjang + SAMBUNG + 1) * sr):
        raise SystemExit(f"Rekaman habis: perlu {a.panjang + SAMBUNG + 1:.0f} detik sejak {a.mulai:.0f}")
    hasil = olah(y, sr, a.potong_bawah)
    Path(a.hasil).parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        sf.write(f"{d}/x.wav", hasil, sr, subtype="PCM_24")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{d}/x.wav", "-ar", "44100", "-b:a", "112k", "-map_metadata", "-1", a.hasil], check=True)
    loncat = float(np.abs(hasil[0] - hasil[-1]).max())
    print(f"{a.hasil}: {len(hasil) / sr:.1f} dtk, puncak {np.abs(hasil).max():.2f}, loncatan di sambungan {loncat:.3f}, {Path(a.hasil).stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
