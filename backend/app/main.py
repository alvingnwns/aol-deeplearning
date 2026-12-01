import sys
from pathlib import Path

import gradio as gr
from fastapi import FastAPI

FOLDER_NOTEBOOKS = Path(__file__).resolve().parents[2] / "notebooks"
sys.path.insert(0, str(FOLDER_NOTEBOOKS))

from halaman import BATAS_UNGGAHAN, demo

app = FastAPI(title="VoiceAttend")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app = gr.mount_gradio_app(app, demo, path="/", max_file_size=BATAS_UNGGAHAN, ssr_mode=False, run_history=False)
