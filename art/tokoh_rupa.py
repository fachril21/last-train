"""Keterangan satu orang. Orang lewat memakai fungsi yang sama dengan Rupa lain."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Rupa:
    nama: str
    jaket: str = "#6a6078"
    jaket_gelap: str = "#544a60"
    dalam: str = "#a03c38"
    celana: str = "#6b7897"
    lipat_celana: str = "#8b95ab"
    sepatu: str = "#3d4152"
    sol: str = "#e8e0d2"
    kulit: str = "#f1c3a0"
    rambut: str = "#4d475e"
    kilap: str = "#7a7296"
    mata: str = "#2f6d6a"
    tas: str = "#2d8286"
    tas_gelap: str = "#22666a"
    krem: str = "#ebdfc8"
    kuning: str = "#f2c230"
    logam: str = "#b9b6b4"
    tudung: bool = True
    ransel: bool = True
    gemuk: float = 1.0  # lebar badan dan baju
    benih: int = 7
    atlas: int = 2048  # sisi gambar
    susunan: object = None  # fn(r) -> daftar Bagian; None = susunan tokoh utama


TOKOH = Rupa("Tokoh")
