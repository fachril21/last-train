"""Kanvas atlas untuk pelukis toko, mesin, dan gerbang. Dipakai Python di luar Blender (butuh PIL)."""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont

KELUAR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dev", "seni", "model")
HALUS = 3  # dilukis sekian kali lebih besar lalu dikecilkan supaya garis bersih
HURUF = {"tebal": "BIZ-UDGothicB.ttc", "biasa": "BIZ-UDGothicR.ttc", "buku": "UDDigiKyokashoN-B.ttc", "serif": "BIZ-UDMinchoM.ttc", "latin": "bahnschrift.ttf"}


def campur(a, b, t):
    """Warna di antara a dan b."""
    a, b = (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) for c in (a, b))
    return "#%02x%02x%02x" % tuple(int(round(v)) for v in a + (b - a) * t)


def tua(c, t=0.25):
    return campur(c, "#120f1c", t)


def muda(c, t=0.25):
    return campur(c, "#f5f2ec", t)


class Petak:
    """Satu bagian atlas. Koordinat dalam piksel jadi, dari kiri atas petak. Masker: r bayangan, g kilau, b cahaya tepi."""

    def __init__(self, w, h, dasar, masker=(255, 0, 90)):
        self.w, self.h = w, h
        self.d = Image.new("RGB", (w * HALUS, h * HALUS), dasar)
        self.m = Image.new("RGB", (w * HALUS, h * HALUS), masker)
        self.gd, self.gm = ImageDraw.Draw(self.d), ImageDraw.Draw(self.m)

    @staticmethod
    def _k(titik):
        return [(x * HALUS, y * HALUS) for x, y in titik]

    def _tiap(self, warna, masker):
        return [(g, c) for g, c in ((self.gd, warna), (self.gm, masker)) if c]

    def kotak(self, x, y, w, h, warna=None, masker=None, r=0):
        for g, c in self._tiap(warna, masker):
            g.rounded_rectangle([x * HALUS, y * HALUS, (x + w) * HALUS - 1, (y + h) * HALUS - 1], r * HALUS, fill=c)

    def bingkai(self, x, y, w, h, warna, tebal=1.5, r=0):
        self.gd.rounded_rectangle([x * HALUS, y * HALUS, (x + w) * HALUS - 1, (y + h) * HALUS - 1], r * HALUS, outline=warna, width=round(tebal * HALUS))

    def poli(self, titik, warna=None, masker=None):
        for g, c in self._tiap(warna, masker):
            g.polygon(self._k(titik), fill=c)

    def garis(self, titik, warna, tebal=1.5, masker=None):
        for g, c in self._tiap(warna, masker):
            g.line(self._k(titik), fill=c, width=max(1, round(tebal * HALUS)), joint="curve")

    def bulat(self, x, y, r, warna=None, masker=None, ry=None):
        ry = ry or r
        for g, c in self._tiap(warna, masker):
            g.ellipse([(x - r) * HALUS, (y - ry) * HALUS, (x + r) * HALUS, (y + ry) * HALUS], fill=c)

    def cincin(self, x, y, r, warna, tebal=1.5):
        self.gd.ellipse([(x - r) * HALUS, (y - r) * HALUS, (x + r) * HALUS, (y + r) * HALUS], outline=warna, width=round(tebal * HALUS))

    def teks(self, x, y, isi, ukuran, warna, huruf="tebal", jangkar="mm"):
        f = ImageFont.truetype(HURUF[huruf], round(ukuran * HALUS))
        self.gd.text((x * HALUS, y * HALUS), isi, warna, f, anchor=jangkar)

    def tegak(self, x, y, isi, ukuran, warna, huruf="tebal", jarak=1.08):
        """Tulisan tegak dari atas ke bawah."""
        for i, c in enumerate(isi):
            self.teks(x, y + ukuran * (0.5 + i * jarak), c, ukuran, warna, huruf)

    def urat(self, rng, warna, jumlah, tebal=1.2):
        """Urat kayu: goresan panjang yang tegas dan sedikit, bukan bintik."""
        for _ in range(jumlah):
            x, y, p = rng.uniform(-0.1, 0.9) * self.w, rng.uniform(0.04, 0.96) * self.h, rng.uniform(0.12, 0.45) * self.w
            naik = rng.uniform(-2.5, 2.5)
            self.garis([(x + p * t, y + naik * t * t * 2) for t in (0, 0.25, 0.5, 0.75, 1)], warna, tebal * rng.uniform(0.7, 1.3))


def simpan(nama, lebar, letak, petak):
    """Gabungkan petak ke T_<nama>_D.webp dan T_<nama>_M.webp. Tepi tiap petak dilebarkan supaya mipmap tidak bocor."""
    assert set(letak) == set(petak), f"petak kurang atau lebih: {set(letak) ^ set(petak)}"
    for akhiran, sifat, dasar in (("D", "d", "#808080"), ("M", "m", (255, 0, 90))):
        g = Image.new("RGB", (lebar, lebar), dasar)
        for n, (x, y, w, h) in letak.items():
            isi = np.asarray(getattr(petak[n], sifat).resize((w, h), Image.LANCZOS))
            g.paste(Image.fromarray(np.pad(isi, ((5, 5), (5, 5), (0, 0)), mode="edge")), (x - 5, y - 5))
        if akhiran == "M":  # masker berisi bidang besar, 1024 sudah cukup
            g.thumbnail((1024, 1024))
        g.save(os.path.join(KELUAR, f"T_{nama}_{akhiran}.webp"), quality=90, method=6)
