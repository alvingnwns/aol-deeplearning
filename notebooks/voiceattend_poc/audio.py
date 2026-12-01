import subprocess
from pathlib import Path

import torch

from .pengaturan import SAMPLE_RATE, Pengaturan


FORMAT_DIIZINKAN = "wav,mp3,mov,mp4,m4a,3gp,ogg,matroska,webm,aac,flac"
DURASI_MAKSIMAL_DETIK = 60
BATAS_WAKTU_FFMPEG_DETIK = 30


def muat_audio(path: Path) -> torch.Tensor:
    perintah = ["ffmpeg", "-nostdin", "-loglevel", "error"]
    perintah += ["-protocol_whitelist", "file,pipe", "-format_whitelist", FORMAT_DIIZINKAN]
    perintah += ["-t", str(DURASI_MAKSIMAL_DETIK), "-i", str(path)]
    perintah += ["-vn", "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "f32le", "-"]
    try:
        hasil = subprocess.run(perintah, capture_output=True, check=True, timeout=BATAS_WAKTU_FFMPEG_DETIK)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as galat:
        raise ValueError(f"{Path(path).name} tidak bisa dibaca sebagai audio") from galat
    if not hasil.stdout:
        raise ValueError(f"{Path(path).name} tidak berisi suara")
    return torch.frombuffer(bytearray(hasil.stdout), dtype=torch.float32)


def durasi_detik(suara: torch.Tensor) -> float:
    return suara.numel() / SAMPLE_RATE


def volume_db(suara: torch.Tensor) -> float:
    return float(20 * torch.log10(suara.pow(2).mean().sqrt() + 1e-12))


def masalah_kualitas(suara: torch.Tensor, pengaturan: Pengaturan) -> str | None:
    if durasi_detik(suara) < pengaturan.durasi_minimal_detik:
        return f"rekaman terlalu pendek ({durasi_detik(suara):.1f} detik)"
    if volume_db(suara) < pengaturan.volume_minimal_db:
        return f"rekaman terlalu pelan ({volume_db(suara):.0f} dB)"
    return None
