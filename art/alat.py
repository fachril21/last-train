"""Alat bersama untuk skrip Blender. Jalankan: blender -b --factory-startup -P art/<aset>.py
Blender: Z ke atas, depan model menghadap -Y, 1 unit = 1 meter. Di browser jadi Y ke atas, depan +Z."""
import os
import shutil
import subprocess
from collections import defaultdict

import bpy
from mathutils import Vector

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KELUAR = os.path.join(AKAR, "dev", "seni", "model")

# Sama dengan BONES di src/tokyo/people/dimas.ts, sudah dalam sumbu Blender (x, -z, y).
TULANG = {
    "hips": (0, 0, 0.9), "chest": (0, 0.005, 1.08), "head": (0, 0, 1.43),
    "armL": (0.185, 0.01, 1.355), "foreL": (0.215, 0.01, 1.1), "armR": (-0.185, 0.01, 1.355), "foreR": (-0.215, 0.01, 1.1),
    "thighL": (0.088, 0, 0.87), "shinL": (0.092, 0, 0.47), "footL": (0.094, 0, 0.08),
    "thighR": (-0.088, 0, 0.87), "shinR": (-0.092, 0, 0.47), "footR": (-0.094, 0, 0.08),
}
INDUK = {"chest": "hips", "head": "chest", "armL": "chest", "foreL": "armL", "armR": "chest", "foreR": "armR",
         "thighL": "hips", "shinL": "thighL", "footL": "shinL", "thighR": "hips", "shinR": "thighR", "footR": "shinR"}


def bersih():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mesh(nama, titik, muka, bahan=None):
    """Objek baru dari daftar titik dan muka."""
    m = bpy.data.meshes.new(nama)
    m.from_pydata(titik, [], muka)
    m.validate()
    o = bpy.data.objects.new(nama, m)
    bpy.context.collection.objects.link(o)
    if bahan:
        m.materials.append(bahan)
    return o


def pilih(*objek):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objek:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objek[0]


def gabung(objek, nama):
    pilih(*objek)
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = nama
    return o


def rangka():
    """Armature dengan nama dan letak tulang yang dipakai game."""
    bpy.ops.object.armature_add()
    a = bpy.context.object
    a.name = "Rangka"
    bpy.ops.object.mode_set(mode="EDIT")
    a.data.edit_bones.remove(a.data.edit_bones[0])
    for n, p in TULANG.items():
        b = a.data.edit_bones.new(n)
        b.head, b.tail = Vector(p), Vector(p) + Vector((0, 0, 0.08))
        if n in INDUK:
            b.parent = a.data.edit_bones[INDUK[n]]
    bpy.ops.object.mode_set(mode="OBJECT")
    return a


def _terapkan(o):
    pilih(o)
    for m in list(o.modifiers):
        if m.type != "ARMATURE":
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.transform_apply(location=o.parent is None, rotation=True, scale=True)


def _tandai(o):
    """_HALUS: normal rata-rata per letak (untuk garis tepi yang tidak pecah). _GARIS: tebal garis 0..1, bawaan 1."""
    me, jumlah = o.data, defaultdict(Vector)
    kunci = [tuple(round(c, 4) for c in v.co) for v in me.vertices]
    for p in me.polygons:
        for i in p.vertices:
            jumlah[kunci[i]] += p.normal * p.area
    h = me.attributes.get("_HALUS") or me.attributes.new("_HALUS", "FLOAT_VECTOR", "POINT")
    for i, k in enumerate(kunci):
        n = jumlah[k].normalized()
        h.data[i].vector = (n.x, n.z, -n.y)  # atribut bebas tidak ikut diputar pengekspor
    if "_GARIS" not in me.attributes:
        g = me.attributes.new("_GARIS", "FLOAT", "POINT")
        g.data.foreach_set("value", [1.0] * len(me.vertices))


def ekspor(objek, nama, rangka_=None):
    """Tulis dev/seni/model/<nama>.glb. Isinya bentuk saja; gambar ada di T_<Nama>_D.webp dan T_<Nama>_M.webp."""
    for o in objek:
        _terapkan(o)
        _tandai(o)
    pilih(*objek, *([rangka_] if rangka_ else []))
    os.makedirs(KELUAR, exist_ok=True)
    jalan = os.path.join(KELUAR, nama + ".glb")
    bpy.ops.export_scene.gltf(filepath=jalan, use_selection=True, export_attributes=True, export_yup=True,
                              export_animations=False, export_skins=rangka_ is not None, export_image_format="NONE")
    segitiga = sum(len(p.vertices) - 2 for o in objek for p in o.data.polygons)
    print(f"ASET {nama}: {segitiga} segitiga, {os.path.getsize(jalan) // 1024} KB")


def lukis(skrip):
    """Tekstur dilukis Python biasa karena Python bawaan Blender tidak punya PIL."""
    python = shutil.which("python")
    if not python:
        raise RuntimeError("python dengan Pillow dan numpy harus ada di PATH")
    bersih = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    subprocess.run([python, os.path.join(os.path.dirname(os.path.abspath(__file__)), skrip)], check=True, env=bersih)
