import spaces

import torch

import halaman
import voiceattend_poc as va

DURASI_GPU_DETIK = 10
PERANGKAT = "cuda" if torch.cuda.is_available() else "cpu"

pengenal_gpu = va.PengenalSuara(halaman.FOLDER / "model_ecapa")
pengenal_gpu.pindahkan(PERANGKAT)


@spaces.GPU(duration=DURASI_GPU_DETIK)
def hitung_embedding(semua_suara: list[torch.Tensor]) -> list[list[float]]:
    return [embedding.tolist() for embedding in pengenal_gpu.banyak_embedding(semua_suara)]


class PengenalZeroGPU:
    def embedding(self, suara: torch.Tensor) -> torch.Tensor:
        return self.banyak_embedding([suara])[0]

    def banyak_embedding(self, semua_suara: list[torch.Tensor]) -> list[torch.Tensor]:
        return [torch.tensor(embedding) for embedding in hitung_embedding(semua_suara)]


halaman.sistem.pengenal = PengenalZeroGPU()
demo = halaman.demo

if __name__ == "__main__":
    demo.launch(max_file_size=halaman.BATAS_UNGGAHAN, ssr_mode=False, run_history=False)
