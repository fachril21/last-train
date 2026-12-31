"""Perakit bentuk untuk toko, mesin, dan gerbang: tiap potongan langsung dapat UV ke atlas.
Kulit = "nama" (skala nyata, serat searah sisi panjang), "=nama" (pas satu petak), atau dict per arah {"-y": .., "*": ..}."""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

from alat import lukis  # noqa: F401

ARAH = {(0, 1): "+x", (0, -1): "-x", (1, 1): "+y", (1, -1): "-y", (2, 1): "+z", (2, -1): "-z"}
# Sumbu gambar ke kanan dan ke atas kalau sisi itu dilihat dari luar, supaya tulisan tidak terbalik.
SUMBU = {"+x": ((1, 1), (2, 1)), "-x": ((1, -1), (2, 1)), "+y": ((0, -1), (2, 1)), "-y": ((0, 1), (2, 1)), "+z": ((0, 1), (1, 1)), "-z": ((0, 1), (1, -1))}


def geser(x=0, y=0, z=0, rx=0, ry=0, rz=0):
    """Matriks letak, putaran dalam derajat."""
    m = Matrix.Translation((x, y, z))
    for a, s in ((rz, "Z"), (ry, "Y"), (rx, "X")):
        if a:
            m = m @ Matrix.Rotation(math.radians(a), 4, s)
    return m


class Rakit:
    def __init__(self, letak, lebar, bahan, rapat=300, bibit=1):
        self.letak, self.lebar, self.bahan, self.rapat = letak, lebar, bahan, rapat
        self.acak = random.Random(bibit)
        self.titik, self.muka, self.uv, self.tipis = [], [], [], []

    def _petak(self, kulit, arah):
        if isinstance(kulit, dict):
            kulit = kulit.get(arah, kulit["*"])
        return kulit.lstrip("="), kulit.startswith("=")

    def _ke_atlas(self, nama, u, v):
        x, y, w, h = self.letak[nama]
        u, v = min(max(u, 0), 1), min(max(v, 0), 1)
        return (x + 1 + u * (w - 2)) / self.lebar, 1 - (y + 1 + (1 - v) * (h - 2)) / self.lebar

    def _uv_muka(self, f, kulit, kecil, besar, geseran):
        n = f.normal
        s = max((1, 0, 2), key=lambda i: round(abs(n[i]), 3))
        arah = ARAH[s, 1 if n[s] > 0 else -1]
        nama, pas = self._petak(kulit, arah)
        (au, su), (av, sv) = SUMBU[arah]
        pu, pv = max(besar[au] - kecil[au], 1e-6), max(besar[av] - kecil[av], 1e-6)
        hasil = {}
        for l in f.loops:
            c = l.vert.co
            u = (c[au] - kecil[au]) if su > 0 else (besar[au] - c[au])
            v = (c[av] - kecil[av]) if sv > 0 else (besar[av] - c[av])
            if pas:
                hasil[l.vert.index] = self._ke_atlas(nama, u / pu, v / pv)
                continue
            a, b, pa, pb = (u, v, pu, pv) if pu >= pv else (v, pu - u, pv, pu)
            _, _, w, h = self.letak[nama]
            sa, sb = min(1, pa * self.rapat / w), min(1, pb * self.rapat / h)
            hasil[l.vert.index] = self._ke_atlas(nama, geseran[0] * (1 - sa) + a / pa * sa, geseran[1] * (1 - sb) + b / pb * sb)
        return hasil

    def tambah(self, titik, muka, kulit, m=None, garis=1.0, tiap=None, uv=None):
        """Satu potongan tertutup. garis 0 untuk bagian yang menonjol kurang dari 3 cm: garisnya cuma jadi titik-titik. tiap = kulit per muka, uv = koordinat 0..1 per titik per muka (selain itu diproyeksikan)."""
        bm = bmesh.new()
        v = [bm.verts.new(p) for p in titik]
        for i, f in enumerate(muka):
            bm.faces.new([v[k] for k in f]).index = i
        bm.verts.index_update()
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        kecil = [min(p[i] for p in titik) for i in range(3)]
        besar = [max(p[i] for p in titik) for i in range(3)]
        geseran, awal = (self.acak.random(), self.acak.random()), len(self.titik)
        m = m or Matrix()
        self.titik += [tuple(m @ Vector(p)) for p in titik]
        self.tipis += garis if isinstance(garis, list) else [garis] * len(titik)
        for i, f in enumerate(bm.faces):
            k = tiap[i] if tiap else kulit
            if uv and uv[i]:
                peta = {j: self._ke_atlas(k.lstrip("="), *t) for j, t in zip(muka[i], uv[i])}
            else:
                peta = self._uv_muka(f, k, kecil, besar, geseran)
            urut = [l.vert.index for l in f.loops]
            self.muka.append([awal + j for j in urut])
            self.uv += [peta[j] for j in urut]
        bm.free()

    def kotak(self, x0, x1, y0, y1, z0, z1, kulit, b=0.0, m=None, garis=1.0):
        """Balok, b = lebar bevel."""
        if not b:
            t = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
            return self.tambah(t, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], kulit, m, garis)
        p, t, nomor = ((x0, x1), (y0, y1), (z0, z1)), [], {}
        for s in range(3):
            for k in range(8):
                i = (k & 1, k >> 1 & 1, k >> 2 & 1)
                nomor[s, i] = len(t)
                t.append(tuple(p[a][i[a]] + (0 if a == s else b * (1 - 2 * i[a])) for a in range(3)))
        muka = []
        for s in range(3):
            a, c = [q for q in range(3) if q != s]
            for e in (0, 1):
                def sudut(ia, ic, s=s, a=a, c=c, e=e):
                    i = [0, 0, 0]
                    i[s], i[a], i[c] = e, ia, ic
                    return tuple(i)
                muka.append([nomor[s, sudut(*q)] for q in ((0, 0), (1, 0), (1, 1), (0, 1))])
                for g in (0, 1):  # rusuk sejajar sumbu s, di antara sisi a dan c
                    i, j = [0, 0, 0], [0, 0, 0]
                    i[s], j[s], i[a], j[a], i[c], j[c] = 0, 1, e, e, g, g
                    muka.append([nomor[a, tuple(i)], nomor[a, tuple(j)], nomor[c, tuple(j)], nomor[c, tuple(i)]])
        muka += [[nomor[s, (k & 1, k >> 1 & 1, k >> 2 & 1)] for s in range(3)] for k in range(8)]
        self.tambah(t, muka, kulit, m, garis)

    def lapis(self, cincin, kulit, sumbu="y", m=None, garis=1.0, tertutup=False, ruas=3):
        """Sambung cincin persegi (a0, a1, b0, b1, dalam[, jari]) berurutan: panel, bingkai, ceruk, badan membulat.
        kulit boleh daftar: satu per sambungan, lalu tutup awal dan tutup akhir. tertutup = profil bingkai tanpa tutup."""
        bulat, t = any(len(c) > 5 for c in cincin), []
        for c in cincin:
            a0, a1, b0, b1, d = c[:5]
            r, pojok = c[5] if len(c) > 5 else 0.0, ((a1, b1, 0), (a0, b1, 90), (a0, b0, 180), (a1, b0, 270))
            for a, b, w in pojok:
                sa, sb = 1 if a == a0 else -1, 1 if b == b0 else -1
                for k in range(ruas + 1 if bulat else 1):
                    s = math.radians(w + 90 * k / ruas)
                    q = (a + sa * r + r * math.cos(s), b + sb * r + r * math.sin(s)) if bulat else (a, b)
                    t.append((q[0], d, q[1]) if sumbu == "y" else (q[0], q[1], d))
        n, j = len(t) // len(cincin), len(cincin)
        muka, tiap = [], []
        for i in range(j if tertutup else j - 1):
            k = (i + 1) % j
            muka += [[i * n + q, i * n + (q + 1) % n, k * n + (q + 1) % n, k * n + q] for q in range(n)]
            tiap += [kulit[i] if isinstance(kulit, list) else kulit] * n
        if not tertutup:
            muka += [list(range(n)), list(range((j - 1) * n, j * n))]
            tiap += kulit[-2:] if isinstance(kulit, list) else [kulit] * 2
        self.tambah(t, muka, None, m, garis, tiap)

    def pigura(self, x0, x1, z0, z1, profil, kulit, m=None, garis=1.0):
        """Bingkai persegi dengan penampang profil [(masuk, y), ...]. garis boleh daftar, satu per titik profil."""
        garis = [g for g in garis for _ in range(4)] if isinstance(garis, list) else garis
        self.lapis([(x0 + i, x1 - i, z0 + i, z1 - i, y) for i, y in profil], kulit, m=m, garis=garis, tertutup=True)

    def ekstrusi(self, poli, x0, x1, kulit, m=None, garis=1.0):
        """Poligon di bidang (y, z) ditarik sepanjang x."""
        n = len(poli)
        t = [(x, y, z) for x in (x0, x1) for y, z in poli]
        muka = [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self.tambah(t, muka, kulit, m, garis)

    def lapis_datar(self, poli, y0, y1, kulit, m=None, garis=1.0):
        """Poligon di bidang (x, z) setebal y0..y1."""
        n = len(poli)
        t = [(x, y, z) for y in (y0, y1) for x, z in poli]
        muka = [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        self.tambah(t, muka, kulit, m, garis)

    def putar(self, profil, n, kulit, m=None, garis=1.0, separuh=False):
        """Benda bubut dari profil [(jari, z), ...]. separuh = hanya sisi depan (-Y) dengan punggung rata.
        kulit boleh daftar per ruas; tanpa "=" yang dipakai cuma warna pojok kiri atas petaknya."""
        busur, kolom = (math.pi, n + 1) if separuh else (2 * math.pi, n)
        t, muka, tiap, uv = [], [], [], []
        for r, z in profil:
            for i in range(kolom):
                s = math.pi + busur * i / n
                t.append((max(r, 1e-4) * math.cos(s), max(r, 1e-4) * math.sin(s), z))
        k = [kulit[i] if isinstance(kulit, list) else kulit for i in range(len(profil) - 1)]
        for j in range(len(profil) - 1):
            for i in range(n):
                a = (i + 1) % kolom
                muka.append([j * kolom + i, j * kolom + a, (j + 1) * kolom + a, (j + 1) * kolom + i])
                uv.append([(i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1)] if k[j][0] == "=" else [(0.03, 0.97)] * 4)
                tiap.append(k[j])
        ujung = [list(range(kolom)), list(range((len(profil) - 1) * kolom, len(profil) * kolom))]
        if separuh:
            ujung.append([j * kolom for j in range(len(profil))] + [j * kolom + n for j in reversed(range(len(profil)))])
        muka += ujung
        tiap += [k[0], k[-1], k[0]][:len(ujung)]
        uv += [None] * len(ujung)
        self.tambah(t, muka, None, m, garis, tiap, uv)

    def pipa(self, a, b, r, kulit, n=8, garis=1.0):
        """Batang lurus dari a ke b."""
        a, b = Vector(a), Vector(b)
        self.putar([(r, 0), (r, (b - a).length)], n, kulit, Matrix.Translation(a) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4(), garis)

    def tulisan(self, isi, berkas, tinggi, tebal, kulit, m, ruas=2):
        """Huruf timbul dari font Windows, berdiri menghadap -Y."""
        c = bpy.data.curves.new("huruf", "FONT")
        c.body, c.size, c.extrude, c.align_x, c.resolution_u = isi, tinggi, tebal / 2, "CENTER", ruas
        c.font = bpy.data.fonts.load(os.path.join(os.environ["WINDIR"], "Fonts", berkas))
        o = bpy.data.objects.new("huruf", c)
        bpy.context.collection.objects.link(o)
        bm = bmesh.new()
        bm.from_mesh(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.verts.index_update()
        self.tambah([(v.co.x, -v.co.z, v.co.y) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], kulit, m, 0)
        bm.free()
        bpy.data.objects.remove(o)

    def jadi(self, nama):
        """Objek jadi: sudut tumpul dihaluskan, sudut tajam tetap tajam."""
        me = bpy.data.meshes.new(nama)
        me.from_pydata(self.titik, [], self.muka)
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", [k for u in self.uv for k in u])
        me.attributes.new("_GARIS", "FLOAT", "POINT").data.foreach_set("value", self.tipis)
        me.materials.append(bpy.data.materials.get(self.bahan) or bpy.data.materials.new(self.bahan))
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(50))
        o = bpy.data.objects.new(nama, me)
        bpy.context.collection.objects.link(o)
        w = o.modifiers.new("normal", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        return o
