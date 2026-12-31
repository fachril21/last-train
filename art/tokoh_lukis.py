"""Pelukis tekstur SK_Tokoh: python art/tokoh_lukis.py -> dev/seni/model/T_Tokoh_D.webp dan T_Tokoh_M.webp"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image

from tokoh_atlas import SELA, daftar_bagian, susun
from tokoh_kuas import LEBIH, Kanvas
from tokoh_lukis_baju import PELUKIS as BAJU
from tokoh_lukis_kepala import PELUKIS as KEPALA
from tokoh_lukis_tas import PELUKIS as TAS
from tokoh_rupa import TOKOH

KELUAR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dev", "seni", "model")
PELUKIS = {**BAJU, **TAS, **KEPALA}


def kecilkan(a):
    h, w = a.shape[0] // LEBIH, a.shape[1] // LEBIH
    return a.reshape(h, LEBIH, w, LEBIH, -1).mean((1, 3))


def tempel(atlas, a, x, y):
    """Salin dengan tepi diperlebar supaya mipmap tidak bocor antar kotak."""
    lebar = np.pad(a, ((SELA, SELA), (SELA, SELA), (0, 0)), mode="edge")
    atlas[y - SELA:y - SELA + lebar.shape[0], x - SELA:x - SELA + lebar.shape[1]] = lebar


def lukis(r, pelukis=PELUKIS, masker=True):
    bagian = daftar_bagian(r)
    letak, _ = susun(bagian, r.atlas)
    D, M = np.full((r.atlas, r.atlas, 3), 0.25), np.tile([1.0, 0, 1], (r.atlas, r.atlas, 1))

    def satu(b):
        x, y, w, h = letak[b.nama]
        k = Kanvas(b, w, h, np.ones(3))
        pelukis[b.cat](k, r)
        tempel(D, kecilkan(k.d), x, y)
        tempel(M, kecilkan(np.stack([k.r, k.g, k.t], -1)), x, y)

    with ThreadPoolExecutor(6) as kolam:
        list(kolam.map(satu, [b for b in bagian if b.pakai is None]))
    simpan(D, f"T_{r.nama}_D.webp", 92)
    if masker:
        simpan(M, f"T_{r.nama}_M.webp", 90)


def simpan(a, nama, mutu):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(KELUAR, nama), quality=mutu, method=6)


if __name__ == "__main__":
    lukis(TOKOH)
