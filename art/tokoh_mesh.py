"""Dari daftar Bagian ke satu mesh Blender: sambungan dilebur, normal sendiri, bobot tulang, UV atlas."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from alat import mesh
from tokoh_atlas import daftar_bagian, susun
from tokoh_bentuk import halus, satuan

VOXEL = {"jaket": 0.007, "celana": 0.007}
LEBUR = {"jaket": 0.038, "celana": 0.022}  # jarak dari sambungan yang ikut dilebur
KAIN = {"jaket": 0.16, "lengan": 0.0, "celana": 0.11, "tudung": 0.6}  # kain diratakan normalnya di atas T ini
BATAS = {"jaket": 1.235, "celana": 0.765}  # di bawah tinggi ini lembar berdekatan tapi tidak menyatu


def muka_kisi(ns, nt, balik):
    i, j = np.meshgrid(np.arange(ns - 1), np.arange(nt - 1), indexing="ij")
    a = (j * ns + i).ravel()
    q = np.stack([a, a + 1, a + ns + 1, a + ns], -1)
    return q[:, ::-1] if balik else q


def normal_titik(P, F):
    """Normal rata-rata berbobot luas, dilebur menurut letak supaya jahitan UV tidak terlihat."""
    d1, d2 = P[F[:, 2]] - P[F[:, 0]], P[F[:, 3]] - P[F[:, 1]]
    n = np.cross(d1, d2)
    _, kunci = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    kunci = kunci.ravel()
    jumlah = np.zeros((kunci.max() + 1, 3))
    for k in range(4):
        np.add.at(jumlah, kunci[F[:, k]], n)
    return satuan(jumlah[kunci])


def ratakan(N):
    """Normal kain diratakan ke tetangga kisi supaya lipatan miring tidak bergerigi mengikuti segi."""
    for _ in range(2):
        K = np.concatenate([N[:, -2:-1], N, N[:, 1:2]], 1)
        N = K[:, :-2] + 2 * K[:, 1:-1] + K[:, 2:]
        B = np.concatenate([N[:1], N, N[-1:]], 0)
        N = satuan(B[:-2] + 2 * B[1:-1] + B[2:])
    return N


def bangun(b):
    S, T = np.meshgrid(b.us, b.vs)
    P = b.fn(S, T)
    F = muka_kisi(len(b.us), len(b.vs), False)
    p = P.reshape(-1, 3)
    n = np.cross(p[F[:, 2]] - p[F[:, 0]], p[F[:, 3]] - p[F[:, 1]])
    if b.balik is None:
        # Volume bertanda per ruas: arah muka yang benar menghadap keluar dari garis tengah lembar.
        tengah = P.mean(1, keepdims=True).repeat(P.shape[1], 1).reshape(-1, 3) if len(b.us) > 6 or len(b.vs) > 6 else p.mean(0)[None].repeat(len(p), 0)
        balik = (n * (p[F].mean(1) - tengah[F].mean(1))).sum() < 0
    else:
        balik = b.balik
    return {"b": b, "S": S, "T": T, "P": P, "F": F[:, ::-1] if balik else F}


def pohon(P, F):
    return BVHTree.FromPolygons([tuple(v) for v in P], [tuple(map(int, f)) for f in F])


def _pejal(d):
    """Lembar ditutup di kedua ujung untuk voxel remesh."""
    P, F, ns = d["P"].reshape(-1, 3), d["F"], len(d["b"].us)
    n = len(P)
    P2 = np.vstack([P, P[:ns].mean(0), P[-ns:].mean(0)])
    maju = F[0][1] - F[0][0] == 1
    f = [tuple(map(int, q)) for q in F]
    for k, dasar, arah in ((n, 0, maju), (n + 1, n - ns, not maju)):
        for i in range(ns - 1):
            a, b = dasar + i, dasar + i + 1
            f.append((b, a, k) if arah else (a, b, k))
    return P2, f


def _gabungan(isi, voxel):
    """Gabungan mulus beberapa lembar: voxel remesh lalu dihaluskan."""
    titik, muka, n = [], [], 0
    for d in isi:
        P, f = _pejal(d)
        titik.append(P)
        muka += [tuple(i + n for i in q) for q in f]
        n += len(P)
    o = mesh("gabungan", [tuple(v) for v in np.vstack(titik)], muka)
    bpy.context.view_layer.objects.active = o
    r = o.modifiers.new("r", "REMESH")
    r.mode, r.voxel_size = "VOXEL", voxel
    s = o.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.5, 14
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    P = np.array([v.co[:] for v in me.vertices])
    F = [tuple(p.vertices) for p in me.polygons]
    e.to_mesh_clear()
    bpy.data.objects.remove(o)
    return P, F


def leburkan(isi, nama):
    """Titik di dekat sambungan ditarik ke permukaan gabungan yang mulus, normalnya ikut."""
    voxel, lebar = VOXEL.get(nama, 0.0024), LEBUR.get(nama, 0.0075)
    P, F = _gabungan(isi, voxel)
    halus_ = BVHTree.FromPolygons([tuple(v) for v in P], F)
    lembar = [pohon(*_pejal(d)) for d in isi]
    for k, d in enumerate(isi):
        baru, normal, w = d["P"].reshape(-1, 3).copy(), np.zeros((d["S"].size, 3)), np.zeros(d["S"].size)
        for i, p in enumerate(baru):
            jarak = 9.0
            for m, t in enumerate(lembar):
                if m == k:
                    continue
                q, n, _, j = t.find_nearest(Vector(p))
                jarak = min(jarak, j if (Vector(p) - q).dot(n) > 0 else -j)
            w[i] = 1 - float(halus(0, lebar, jarak)) if jarak > 0 else 1 - float(halus(0, lebar * 0.55, -jarak))
            if nama in BATAS:
                w[i] *= float(halus(BATAS[nama], BATAS[nama] + 0.05, p[2]))
            if w[i] > 0:
                q, n, _, _ = halus_.find_nearest(Vector(p))
                turun = 0.0024 if k == 0 else 0.0005  # lembar pertama sedikit di bawah supaya tidak berkelip
                normal[i] = n
                baru[i] = p * (1 - w[i]) + (np.array(q) - np.array(n) * turun) * w[i]
        d["P"], d["lebur"] = baru.reshape(d["P"].shape), (normal, w)


def bobot(d):
    b, P = d["b"], d["P"]
    if isinstance(b.bobot, str):
        return {b.bobot: np.ones(P.shape[:2])}
    return b.bobot(P, d["S"], d["T"])


def tempelkan(bagian, dasar):
    """Tali bahu mengikuti permukaan jaket: titik yang terlalu dalam didorong keluar searah normal jaket."""
    P, F = _gabungan(dasar, 0.007)
    t = BVHTree.FromPolygons([tuple(v) for v in P], F)
    for d in bagian:
        geser = np.zeros((len(d["P"]), 3))
        for i, c in enumerate(d["P"].mean(1)):
            q, n, _, _ = t.find_nearest(Vector(c))
            jarak = (Vector(c) - q).dot(n)
            if jarak < 0.03 and d["b"].vs[i] > 0.06:
                geser[i] = np.array(n) * (0.0075 - jarak)
        for _ in range(4 if len(geser) > 6 else 0):
            pad = np.vstack([geser[:1], geser, geser[-1:]])
            geser = (pad[:-2] + pad[1:-1] * 2 + pad[2:]) / 4
        d["P"] += geser[:, None]


def buat_orang(r, rig):
    bagian = daftar_bagian(r)
    letak, skala = susun(bagian, r.atlas)
    print(f"ATLAS skala {skala:.2f}")
    isi = [bangun(b) for b in bagian]
    for nama in sorted({b.sambung for b in bagian if b.sambung}):
        leburkan([d for d in isi if d["b"].sambung == nama], nama)
    jaket = [d for d in isi if d["b"].sambung == "jaket"]
    tempelkan([d for d in isi if d["b"].bahan.get("tempel")], jaket)
    return _jadikan_objek(r, isi, letak, rig)


def _jadikan_objek(r, isi, letak, rig):
    titik, muka, uv, normal, garis, n = [], [], [], [], [], 0
    beban = {}
    for d in isi:
        b, P, F = d["b"], d["P"].reshape(-1, 3), d["F"]
        N = normal_titik(P, F)
        if b.cat in KAIN:
            N = np.where(d["T"].reshape(-1, 1) > KAIN[b.cat], ratakan(N.reshape(d["P"].shape)).reshape(-1, 3), N)
        if "lebur" in d:
            ln, w = d["lebur"]
            N = satuan(N * (1 - w[:, None]) + ln * w[:, None] + 1e-9)
        if b.normal:
            N = b.normal(d["P"], d["S"], d["T"], N.reshape(d["P"].shape)).reshape(-1, 3)
        U, V = b.uv(d["S"], d["T"]) if b.uv else (d["S"], d["T"])
        x, y, w, h = letak[b.nama]
        uv.append(np.stack([(x + np.clip(U, 0, 1) * w) / r.atlas, 1 - (y + (1 - np.clip(V, 0, 1)) * h) / r.atlas], -1).reshape(-1, 2))
        g = b.garis(d["P"], d["S"], d["T"]) if callable(b.garis) else np.full(d["S"].shape, b.garis)
        garis.append(g.ravel())
        for tulang, w in bobot(d).items():
            beban.setdefault(tulang, []).append((n, np.asarray(w).ravel()))
        titik.append(P)
        normal.append(N)
        muka.append(F + n)
        n += len(P)
    return _mesh_akhir(r, np.vstack(titik), np.vstack(muka), np.vstack(uv), np.vstack(normal), np.concatenate(garis), beban, rig)


def _mesh_akhir(r, P, F, uv, N, garis, beban, rig):
    # Segi yang mengempis di kutub dibuang sudut kembarnya.
    muka = []
    for f in F:
        f = [int(v) for i, v in enumerate(f) if np.abs(P[v] - P[f[i - 1]]).max() > 1e-6]
        if len(f) >= 3:
            muka.append(tuple(f))
    m = bpy.data.materials.new(f"M_{r.nama}")
    o = mesh(f"SK_{r.nama}", [tuple(v) for v in P], muka, m)
    me = o.data
    lv = np.zeros(len(me.loops), int)
    me.loops.foreach_get("vertex_index", lv)
    me.uv_layers.new(name="UV").data.foreach_set("uv", uv[lv].ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set([tuple(v) for v in N[lv]])
    me.attributes.new("_GARIS", "FLOAT", "POINT").data.foreach_set("value", garis)
    for tulang, bagian in sorted(beban.items()):
        g = o.vertex_groups.new(name=tulang)
        for awal, w in bagian:
            for i in np.nonzero(w > 0.004)[0]:
                g.add([int(awal + i)], float(w[i]), "REPLACE")
    o.parent = rig
    o.modifiers.new("Rangka", "ARMATURE").object = rig
    return o
