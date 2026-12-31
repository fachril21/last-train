"""Daftar semua bagian satu orang dan letaknya di atlas. Dipakai pembuat mesh dan pelukis, jadi UV selalu cocok."""
from tokoh_badan import badan
from tokoh_baju import baju
from tokoh_kepala import kepala
from tokoh_rambut import rambut
from tokoh_sepatu import sepatu
from tokoh_tas import tas
from tokoh_tudung import tudung

SELA = 6


def daftar_bagian(r):
    if r.susunan:
        return r.susunan(r)
    return baju(r) + tudung(r) + tas(r) + sepatu(r) + badan(r) + kepala(r) + rambut(r)


def _coba(kotak, skala, atlas):
    """Garis langit: tiap kotak diletakkan di tempat paling atas yang muat. None bila atlas penuh."""
    langit, letak = [0] * (atlas // 8), {}
    for nama, (w, h) in kotak:
        w, h = int(w * skala) + SELA * 2, int(h * skala) + SELA * 2
        n = -(-w // 8)
        y, i = min((max(langit[i:i + n]), i) for i in range(len(langit) - n + 1))
        if y + h > atlas:
            return None
        letak[nama] = (i * 8 + SELA, y + SELA, w - SELA * 2, h - SELA * 2)
        langit[i:i + n] = [y + h] * n
    return letak


def susun(bagian, atlas):
    """nama -> (x, y, lebar, tinggi) piksel, y dari atas gambar. Skala terbesar yang muat."""
    kotak = sorted(((b.nama, b.px) for b in bagian if b.pakai is None), key=lambda k: (-k[1][1], -k[1][0], k[0]))
    skala = 1.5
    while (letak := _coba(kotak, skala, atlas)) is None:
        skala -= 0.01
    for b in bagian:
        if b.pakai:
            letak[b.nama] = letak[b.pakai]
    return letak, skala
