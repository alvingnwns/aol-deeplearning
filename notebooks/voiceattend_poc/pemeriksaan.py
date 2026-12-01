from dataclasses import dataclass

import torch

from .audio import durasi_detik, volume_db
from .pengaturan import SAMPLE_RATE, Pengaturan

PANJANG_FRAME = SAMPLE_RATE // 40
PUNCAK_PECAH = 0.99
JARAK_UCAPAN_DB = 25.0
LANTAI_UCAPAN_DB = -50.0


@dataclass(frozen=True)
class Pemeriksaan:
    nama: str
    lulus: bool
    keterangan: str


def energi_per_frame_db(suara: torch.Tensor) -> torch.Tensor:
    frame = suara[: suara.numel() // PANJANG_FRAME * PANJANG_FRAME].reshape(-1, PANJANG_FRAME)
    return 10 * torch.log10(frame.pow(2).mean(dim=1) + 1e-12)


def periksa_rekaman(suara: torch.Tensor, pengaturan: Pengaturan) -> list[Pemeriksaan]:
    if suara.numel() < PANJANG_FRAME:
        return [Pemeriksaan("Durasi", False, "rekaman kosong, rekam ulang")]
    durasi = durasi_detik(suara)
    volume = volume_db(suara)
    pecah = float((suara.abs() >= PUNCAK_PECAH).float().mean())
    energi = energi_per_frame_db(suara)
    keras = float(torch.quantile(energi, 0.95))
    rentang = keras - float(torch.quantile(energi, 0.10))
    ucapan = int((energi > max(keras - JARAK_UCAPAN_DB, LANTAI_UCAPAN_DB)).sum()) * PANJANG_FRAME / SAMPLE_RATE
    durasi_sah = pengaturan.durasi_minimal_detik <= durasi <= pengaturan.durasi_maksimal_detik
    batas_durasi = f"{pengaturan.durasi_minimal_detik:.0f}-{pengaturan.durasi_maksimal_detik:.0f} detik"
    hasil = [
        (durasi_sah, "Durasi", f"{durasi:.1f} detik", f"{durasi:.1f} detik, harus {batas_durasi}"),
        (volume >= pengaturan.volume_minimal_db, "Volume", f"{volume:.0f} dB", f"{volume:.0f} dB, terlalu pelan, dekatkan mikrofon"),
        (pecah <= pengaturan.pecah_maksimal, "Tidak pecah", "jernih", "suara pecah, jauhkan mikrofon"),
        (ucapan >= pengaturan.ucapan_minimal_detik, "Ada ucapan", f"{ucapan:.1f} detik", "hampir tidak ada ucapan"),
        (rentang >= pengaturan.rentang_minimal_db, "Tidak bising", f"rentang {rentang:.0f} dB", f"rentang {rentang:.0f} dB, terlalu bising atau bukan ucapan"),
    ]
    return [Pemeriksaan(nama, lulus, baik if lulus else buruk) for lulus, nama, baik, buruk in hasil]
