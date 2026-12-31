"""Pembuat bentuk properti: potongan bersudut tumpul dengan UV yang langsung menunjuk kotak di atlas."""
import math
import os

import bpy
from mathutils import Euler, Matrix, Vector

from alat import lukis, mesh  # noqa: F401

UKURAN = 1024
# Sumbu muka, dengan arah kanan dan atas gambar bila dilihat dari luar. Urutan = prioritas saat muka miring 45 derajat.
SISI = {"depan": ((0, -1, 0), (1, 0, 0), (0, 0, 1)), "atas": ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
        "kiri": ((-1, 0, 0), (0, -1, 0), (0, 0, 1)), "kanan": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
        "belakang": ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), "bawah": ((0, 0, -1), (1, 0, 0), (0, -1, 0))}


def _normal(p):
    n = Vector()
    for a, b in zip(p, p[1:] + p[:1]):
        n += a.cross(b)
    return n.normalized()


def _cincin(ax, by, cz, c):
    """Delapan titik penampang balok, berlawanan jarum jam dilihat dari +X."""
    return [Vector((ax, y, z)) for y, z in ((-by + c, -cz), (by - c, -cz), (by, -cz + c), (by, cz - c),
                                            (by - c, cz), (-by + c, cz), (-by, cz - c), (-by, -cz + c))]


class Bentuk:
    def __init__(self, atlas):
        self.atlas, self.titik, self.muka, self.uv, self.garis = atlas, [], [], [], []

    def di(self, wilayah, u, v):
        """u, v pecahan di dalam wilayah, v = 0 di atas gambar. Wilayah boleh dipersempit: (nama, u0, v0, u1, v1)."""
        nama, u0, v0, u1, v1 = (wilayah, 0, 0, 1, 1) if isinstance(wilayah, str) else wilayah
        x, y, w, h = self.atlas[nama]
        return (x + (u0 + (u1 - u0) * u) * w) / UKURAN, 1 - (y + (v0 + (v1 - v0) * v) * h) / UKURAN

    def tambah(self, titik, muka, uv, garis=1.0):
        n = len(self.titik)
        self.titik += [tuple(t) for t in titik]
        self.muka += [tuple(i + n for i in m) for m in muka]
        self.uv += uv
        self.garis += [garis] * len(titik)

    def _uv_balok(self, titik, muka, setengah, uv):
        hasil = []
        for m in muka:
            n = _normal([titik[i] for i in m])
            nama = max(SISI, key=lambda s: round(n.dot(Vector(SISI[s][0])), 3))
            _, kanan, atas = (Vector(a) for a in SISI[nama])
            a = sum(abs(k) * h for k, h in zip(kanan, setengah))
            b = sum(abs(k) * h for k, h in zip(atas, setengah))
            wilayah = uv.get(nama, uv["*"])
            hasil.append([self.di(wilayah, titik[i].dot(kanan) / a / 2 + 0.5, 0.5 - titik[i].dot(atas) / b / 2) for i in m])
        return hasil

    def balok(self, ukuran, pos, uv, tumpul=0.006, putar=(0, 0, 0), seg=1, lengkung=None, garis=1.0, induk=None):
        """Balok bersudut tumpul. Ruas tambahan ada di sepanjang X, `lengkung(titik)` menggeser titik lokal."""
        a, b, c = (u / 2 for u in ukuran)
        t = tumpul
        ujung = [Vector((0, y, z)) for y, z in ((-b + t, -c + t), (b - t, -c + t), (b - t, c - t), (-b + t, c - t))]
        titik = [v + Vector((-a, 0, 0)) for v in ujung]
        for s in range(seg + 1):
            titik += _cincin((a - t) * (2 * s / seg - 1), b, c, t)
        akhir = len(titik)
        titik += [v + Vector((a, 0, 0)) for v in ujung]
        muka = [(3, 2, 1, 0), (akhir, akhir + 1, akhir + 2, akhir + 3)]
        for s in range(seg):
            r = 4 + 8 * s
            muka += [(r + i, r + (i + 1) % 8, r + 8 + (i + 1) % 8, r + 8 + i) for i in range(8)]
        for i in range(4):
            j, kiri, kanan = (i + 1) % 4, 4, 4 + 8 * seg
            muka += [(i, j, kiri + 2 * i + 1, kiri + 2 * i), (akhir + j, akhir + i, kanan + 2 * i, kanan + 2 * i + 1)]
            muka += [(j, kiri + 2 * j, kiri + 2 * i + 1), (akhir + j, kanan + 2 * i + 1, kanan + (2 * j) % 8)]
        peta = self._uv_balok(titik, muka, (a, b, c), uv)
        m = (induk or Matrix()) @ Matrix.Translation(pos) @ Euler(putar).to_matrix().to_4x4()
        self.tambah([m @ (lengkung(v) if lengkung else v) for v in titik], muka, peta, garis)

    def tabung(self, jalur, r, uv, sisi=6, sambung=False, garis=1.0, induk=None):
        """Pipa mengikuti jalur. `sambung` membuat cincin tertutup."""
        jalur = [Vector(p) for p in jalur]
        n, titik, muka, peta = len(jalur), [], [], []
        acuan = _normal(jalur) if sambung else None
        for i, p in enumerate(jalur):
            depan = jalur[(i + 1) % n] if sambung or i < n - 1 else p
            belakang = jalur[i - 1] if sambung or i > 0 else p
            arah = (depan - belakang).normalized()
            if acuan is None:
                acuan = Vector((0, 0, 1)) if abs(arah.z) < 0.9 else Vector((1, 0, 0))
            a = arah.cross(acuan).normalized()
            b = a.cross(arah)
            acuan = b
            jari = r[i] if isinstance(r, (list, tuple)) else r
            titik += [p + (a * math.cos(2 * math.pi * k / sisi) + b * math.sin(2 * math.pi * k / sisi)) * jari for k in range(sisi)]
        ruas = n if sambung else n - 1
        for i in range(ruas):
            for k in range(sisi):
                i2, k2 = (i + 1) % n, (k + 1) % sisi
                muka.append((i * sisi + k, i2 * sisi + k, i2 * sisi + k2, i * sisi + k2))
                peta.append([self.di(uv, u, v) for u, v in ((k / sisi, i / ruas), (k / sisi, (i + 1) / ruas),
                                                            ((k + 1) / sisi, (i + 1) / ruas), ((k + 1) / sisi, i / ruas))])
        if not sambung:
            muka += [tuple(range(sisi)), tuple((n - 1) * sisi + k for k in reversed(range(sisi)))]
            peta += [[self.di(uv, 0.5, 0.02)] * sisi, [self.di(uv, 0.5, 0.98)] * sisi]
        self.arahkan(titik, muka, peta)
        self.tambah([induk @ t for t in titik] if induk else titik, muka, peta, garis)

    @staticmethod
    def arahkan(titik, muka, peta):
        """Balik semua muka bila volumenya negatif, supaya hull garis tepi tidak terbalik."""
        volume = sum(titik[m[0]].dot(titik[m[i]].cross(titik[m[i + 1]])) for m in muka for i in range(1, len(m) - 1))
        if volume < 0:
            for i in range(len(muka)):
                muka[i], peta[i] = tuple(reversed(muka[i])), list(reversed(peta[i]))

    def putar(self, profil, uv, sisi=16, pos=(0, 0, 0), garis=1.0):
        """Benda bubut tertutup dari daftar (jari-jari, z). uv[i] = wilayah untuk ruas i, v mengikuti panjang ruas."""
        titik, muka, peta = [], [], []
        for r, z in profil:
            titik += [Vector((r * math.cos(2 * math.pi * k / sisi), r * math.sin(2 * math.pi * k / sisi), z)) + Vector(pos) for k in range(sisi)]
        for i in range(len(profil) - 1):
            for k in range(sisi):
                k2 = (k + 1) % sisi
                muka.append((i * sisi + k, i * sisi + k2, (i + 1) * sisi + k2, (i + 1) * sisi + k))
                peta.append([self.di(uv[i], u, v) for u, v in ((k / sisi, 1), ((k + 1) / sisi, 1), ((k + 1) / sisi, 0), (k / sisi, 0))])
        akhir = (len(profil) - 1) * sisi
        muka += [tuple(reversed(range(sisi))), tuple(akhir + k for k in range(sisi))]
        peta += [[self.di(uv[0], 0.5, 0.95)] * sisi, [self.di(uv[-1], 0.5 + 0.45 * math.cos(2 * math.pi * k / sisi), 0.5 + 0.45 * math.sin(2 * math.pi * k / sisi)) for k in range(sisi)]]
        self.arahkan(titik, muka, peta)
        self.tambah(titik, muka, peta, garis)

    def paku(self, pos, arah, r, uv, tinggi=0.6, sisi=6, garis=0.35, induk=None):
        """Kepala paku cembung. Alasnya terbuka karena selalu tertanam di benda lain."""
        m = Matrix.Translation(pos) @ Vector(arah).to_track_quat("Z", "Y").to_matrix().to_4x4()
        titik = [m @ Vector((r * s * math.cos(2 * math.pi * k / sisi), r * s * math.sin(2 * math.pi * k / sisi), z))
                 for s, z in ((1, -0.002), (0.62, r * tinggi)) for k in range(sisi)]
        muka = [(k, (k + 1) % sisi, sisi + (k + 1) % sisi, sisi + k) for k in range(sisi)] + [tuple(sisi + k for k in range(sisi))]
        lokal = [(0.5 + s * math.cos(2 * math.pi * k / sisi), 0.5 - s * math.sin(2 * math.pi * k / sisi)) for s in (0.48, 0.3) for k in range(sisi)]
        self.tambah([induk @ t for t in titik] if induk else titik, muka, [[self.di(uv, *lokal[i]) for i in f] for f in muka], garis)

    def kulit(self, titik, nu, nv, tebal, uv_muka, uv_balik, lubang=(), garis=1.0):
        """Lembaran tebal dari kisi titik (nu+1)x(nv+1). Tepi luar dan tepi `lubang` ditutup."""
        w = nu + 1
        sel = [(i, j) for j in range(nv) for i in range(nu) if (i, j) not in lubang]
        muka = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for i, j in sel]
        normal = [Vector() for _ in titik]
        for m in muka:
            for i in m:
                normal[i] += _normal([titik[k] for k in m])
        n = len(titik)
        balik = [t - k.normalized() * tebal if k.length else t for t, k in zip(titik, normal)]
        tepi = {(a, b) for m in muka for a, b in zip(m, m[1:] + m[:1])}
        rim = [(b, a, a + n, b + n) for a, b in sorted(tepi) if (b, a) not in tepi]
        peta = [[self.di(uv_muka, (i % w) / nu, (i // w) / nv) for i in m] for m in muka]
        peta += [[self.di(uv_balik, (i % w) / nu, (i // w) / nv) for i in reversed(m)] for m in muka]
        peta += [[self.di(uv_muka, (i % n % w) / nu, (i % n // w) / nv) for i in m] for m in rim]
        semua = titik + balik
        muka = muka + [tuple(i + n for i in reversed(m)) for m in muka] + rim
        self.tambah(semua, muka, peta, garis)

    def jadi(self, nama, bahan):
        o = mesh(nama, self.titik, self.muka, bahan)
        me = o.data
        if len(me.polygons) != len(self.muka):
            raise RuntimeError(f"{nama}: ada muka rusak, {len(self.muka)} jadi {len(me.polygons)}")
        lapis = me.uv_layers.new(name="UV")
        for p, uv in zip(me.polygons, self.uv):
            for i, k in zip(p.loop_indices, uv):
                lapis.data[i].uv = k
        me.attributes.new("_GARIS", "FLOAT", "POINT").data.foreach_set("value", self.garis)
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(52))
        o.modifiers.new("Normal", "WEIGHTED_NORMAL").keep_sharp = True
        return o


def bahan(nama):
    return bpy.data.materials.new("M_" + nama)
