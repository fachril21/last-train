"""Kuas untuk melukis atlas: bidang datar dan goresan tegas, tanpa bintik. Dijalankan Python biasa (Pillow, numpy)."""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from properti_atlas import KELUAR

HALUS = 4  # dilukis 4x lebih besar lalu dikecilkan supaya tepinya bersih
BANTAL = 7


def warna(kode):
    return tuple(int(kode[i:i + 2], 16) for i in (1, 3, 5))


def geser(kode, kali):
    """Terang atau gelapkan warna, tetap sebagai tupel."""
    w = warna(kode) if isinstance(kode, str) else kode
    return tuple(max(0, min(255, round(k * kali))) for k in w)


def huruf(berkas, ukuran, tebal):
    f = ImageFont.truetype(os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", berkas), round(ukuran * HALUS))
    f.set_variation_by_axes([tebal])
    return f


class Kain:
    """Satu wilayah atlas. Semua ukuran dalam piksel akhir. Masker: R bayangan tetap, G kilau, B cahaya tepi."""

    def __init__(self, w, h, dasar, kilau=0, tepi=60):
        self.w, self.h, ukuran = w, h, (w * HALUS, h * HALUS)
        self.d = Image.new("RGB", ukuran, warna(dasar) if isinstance(dasar, str) else dasar)
        self.m = [Image.new("L", ukuran, n) for n in (255, kilau, tepi)]

    def _isi(self, titik, isi, kilau, teduh):
        t = [(x * HALUS, y * HALUS) for x, y in titik]
        if isi is not None:
            ImageDraw.Draw(self.d).polygon(t, fill=warna(isi) if isinstance(isi, str) else isi)
        if kilau is not None:
            ImageDraw.Draw(self.m[1]).polygon(t, fill=kilau)
        if teduh is not None:
            ImageDraw.Draw(self.m[0]).polygon(t, fill=teduh)

    def bidang(self, titik, isi=None, kilau=None, teduh=None):
        self._isi(titik, isi, kilau, teduh)

    def kotak(self, x0, y0, x1, y1, isi=None, kilau=None, teduh=None):
        self._isi([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], isi, kilau, teduh)

    def lonjong(self, x, y, rx, ry, isi=None, kilau=None, teduh=None, putar=0.0):
        c, s = math.cos(putar), math.sin(putar)
        lingkar = [(rx * math.cos(a), ry * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
        self._isi([(x + p * c - q * s, y + p * s + q * c) for p, q in lingkar], isi, kilau, teduh)

    def gores(self, titik, lebar, isi=None, kilau=None, teduh=None, lancip=(0.0, 0.0)):
        """Satu tarikan kuas melewati titik, menipis di kedua ujung (lancip = sisa tebal di awal dan akhir)."""
        t = np.array(titik, float)
        jarak = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(t, axis=0).T))])
        s = np.linspace(0, jarak[-1], 40)
        p = np.stack([np.interp(s, jarak, t[:, 0]), np.interp(s, jarak, t[:, 1])], 1)
        for _ in range(16 if len(t) > 2 else 0):
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        g = np.gradient(p, axis=0)
        n = np.stack([-g[:, 1], g[:, 0]], 1) / np.maximum(np.hypot(g[:, 0], g[:, 1]), 1e-6)[:, None]
        k = s / jarak[-1]
        isian = np.minimum(1, lancip[0] + k * 5) * np.minimum(1, lancip[1] + (1 - k) * 3)
        o = n * (isian * lebar / 2)[:, None]
        self._isi([tuple(q) for q in np.concatenate([p + o, (p - o)[::-1]])], isi, kilau, teduh)

    def tulis(self, x, y, teks, font, isi, jangkar="mm"):
        ImageDraw.Draw(self.d).text((x * HALUS, y * HALUS), teks, font=font, fill=warna(isi), anchor=jangkar)

    def sablon(self, gambar_tulisan, isi):
        """Tempel cat lewat topeng yang dilukis fungsi `gambar_tulisan(draw)` pada skala HALUS."""
        t = Image.new("L", self.d.size, 0)
        gambar_tulisan(ImageDraw.Draw(t))
        self.d.paste(Image.new("RGB", self.d.size, warna(isi)), (0, 0), t)

    def kecil(self):
        ukuran = (self.w, self.h)
        return self.d.resize(ukuran, Image.LANCZOS), Image.merge("RGB", self.m).resize(ukuran, Image.LANCZOS)


def papan(k, kotak, rng, dasar, urat=5, mata=0.4, paku=True, cahaya=True):
    """Papan kayu mendatar: bidang rata, beberapa urat panjang yang yakin, satu mata kayu, tepi atas terang."""
    x0, y0, x1, y1 = kotak
    w, h = x1 - x0, y1 - y0
    gelap, terang = geser(dasar, 0.72), geser(dasar, 1.2)
    k.kotak(x0, y0, x1, y1, dasar)
    ada = rng.random() < mata
    mx, my = x0 + w * rng.uniform(0.25, 0.75), y0 + h * rng.uniform(0.4, 0.6)
    for i in range(urat):
        y = y0 + h * (i + 0.75) / (urat + 0.4) + rng.uniform(-1, 1)
        a, b = sorted((rng.uniform(0, 0.55), rng.uniform(0.45, 1)))
        a, b = (0, max(b, 0.5)) if i % 2 else (min(a, 0.5), 1)
        titik = []
        for s in np.linspace(a, b, 14):
            x = x0 + w * s
            minggir = 9 * math.exp(-((x - mx) / 24) ** 2) * (1 if y > my else -1) if ada else 0
            titik.append((x, min(y1 - 5, max(y0 + 5, y + minggir + 1.6 * math.sin(s * 7 + i * 2)))))
        k.gores(titik, rng.uniform(2, 3.6), terang if i == urat // 2 else gelap, lancip=(0.6 if a == 0 else 0, 0.6 if b == 1 else 0))
    if ada:
        k.lonjong(mx, my, 9, 5, gelap)
        k.lonjong(mx + 1, my - 0.5, 4.5, 2.2, geser(dasar, 0.5))
    if cahaya:
        k.kotak(x0, y0, x1, y0 + 4, geser(dasar, 1.36))
        k.kotak(x0, y1 - 4, x1, y1, geser(dasar, 0.6))
    if paku:
        for x in (x0 + 52, x1 - 52):
            k.lonjong(x, (y0 + y1) / 2 + rng.uniform(-6, 6), 4, 4, geser(dasar, 0.36))
            k.lonjong(x - 1, (y0 + y1) / 2 - 1.5, 1.6, 1.4, geser(dasar, 1.3))


def simpan(nama, atlas, lukisan, ukuran=1024):
    """Tempel semua wilayah, tepinya ditarik keluar BANTAL piksel supaya mipmap tidak bocor."""
    if set(atlas) != set(lukisan):
        raise ValueError(f"wilayah tidak cocok: {set(atlas) ^ set(lukisan)}")
    lembar = [np.zeros((ukuran, ukuran, 3), np.uint8) for _ in range(2)]
    terisi = np.zeros((ukuran, ukuran), bool)
    for n, (x, y, w, h) in atlas.items():
        x0, y0, x1, y1 = max(0, x - BANTAL), max(0, y - BANTAL), min(ukuran, x + w + BANTAL), min(ukuran, y + h + BANTAL)
        if terisi[y0:y1, x0:x1].any():
            raise ValueError(f"wilayah {n} bertumpuk")
        terisi[y0:y1, x0:x1] = True
        for tujuan, g in zip(lembar, lukisan[n].kecil()):
            tujuan[y0:y1, x0:x1] = np.pad(np.asarray(g), ((y - y0, y1 - y - h), (x - x0, x1 - x - w), (0, 0)), mode="edge")
    os.makedirs(KELUAR, exist_ok=True)
    Image.fromarray(lembar[0]).save(os.path.join(KELUAR, f"T_{nama}_D.webp"), quality=92, method=6)
    Image.fromarray(lembar[1]).save(os.path.join(KELUAR, f"T_{nama}_M.webp"), quality=90, method=6)
