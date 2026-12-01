import json
import math
import wave
from pathlib import Path

import torch

from .pengaturan import SAMPLE_RATE

DIMENSI_VOICEPRINT = 192


def simpan_pendaftar(folder: Path, nim: str, nama: str, voiceprint: torch.Tensor) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    isi = {"nim": nim, "nama": nama, "voiceprint": voiceprint.tolist()}
    (folder / f"{nim}.json").write_text(json.dumps(isi), encoding="utf-8")


def ke_pcm16(suara: torch.Tensor) -> torch.Tensor:
    return (suara.clamp(-1, 1) * 32767).round().to(torch.int16)


def simpan_rekaman_pendaftar(folder: Path, nim: str, kode: str, suara: torch.Tensor) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    tujuan = folder / f"{nim}_{kode}.wav"
    with tujuan.open("wb") as berkas, wave.open(berkas, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(ke_pcm16(suara).numpy().tobytes())
    return tujuan


def baca_pendaftar(path: Path) -> tuple[str, str, torch.Tensor]:
    isi = json.loads(path.read_text(encoding="utf-8"))
    nilai = isi["voiceprint"]
    if isi["nim"] != path.stem or len(nilai) != DIMENSI_VOICEPRINT or not all(math.isfinite(angka) for angka in nilai):
        raise ValueError("isi file pendaftar tidak sah")
    return isi["nim"], str(isi["nama"]), torch.tensor(nilai)


def muat_pendaftar(folder: Path) -> list[tuple[str, str, torch.Tensor]]:
    pendaftar = []
    for path in sorted(folder.glob("*.json")):
        try:
            pendaftar.append(baca_pendaftar(path))
        except (OSError, ValueError, KeyError, TypeError) as galat:
            print(f"{path.name} dilewati: {galat}")
    return pendaftar
