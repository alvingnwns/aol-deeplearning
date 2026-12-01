import spaces

import torch

import halaman
import voiceattend_poc as va

DURASI_GPU_DETIK = 10
PERANGKAT = "cuda" if torch.cuda.is_available() else "cpu"

pengenal_gpu = va.PengenalSuara(halaman.FOLDER / "model_ecapa")
pengenal_gpu.pindahkan(PERANGKAT)


@spaces.GPU(duration=DURASI_GPU_DETIK)
def hitung_embedding(suara: torch.Tensor) -> list[float]:
    return pengenal_gpu.embedding(suara).tolist()


class PengenalZeroGPU:
    def embedding(self, suara: torch.Tensor) -> torch.Tensor:
        return torch.tensor(hitung_embedding(suara))


halaman.sistem.pengenal = PengenalZeroGPU()
demo = halaman.demo

if __name__ == "__main__":
    demo.launch(max_file_size=halaman.BATAS_UNGGAHAN, ssr_mode=False)
