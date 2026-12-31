"""Tokoh utama, SK_Tokoh. Bangun ulang: blender -b --factory-startup -P art/tokoh.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from alat import *
from tokoh_mesh import buat_orang
from tokoh_rupa import TOKOH

if __name__ == "__main__":
    bersih()
    rig = rangka()
    ekspor([buat_orang(TOKOH, rig)], "SK_Tokoh", rig)
    lukis("tokoh_lukis.py")
