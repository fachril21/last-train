"""Orang lewat: SK_OrangA, SK_OrangB, SK_OrangC beserta semua warnanya. blender -b --factory-startup -P art/orang.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from alat import *
from orang_rupa import SEMUA
from tokoh_mesh import buat_orang

if __name__ == "__main__":
    for r in SEMUA:
        bersih()
        rig = rangka()
        ekspor([buat_orang(r, rig)], f"SK_{r.nama}", rig)
    lukis("orang_lukis.py")
