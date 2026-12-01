FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/* && useradd -m -u 1000 user
WORKDIR /srv
RUN chown user:user /srv
USER user
ENV PATH=/home/user/.local/bin:$PATH PYTHONUNBUFFERED=1 GRADIO_ANALYTICS_ENABLED=False REKAMAN_DIR=/data/rekaman
RUN pip install --no-cache-dir --user torch==2.11.0 torchaudio==2.11.0 --index-url https://download.pytorch.org/whl/cpu
COPY --chown=user backend/app/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --user -r /tmp/requirements.txt
COPY --chown=user notebooks notebooks
RUN cd notebooks && python -c "from pathlib import Path; import voiceattend_poc as va; va.PengenalSuara(Path('model_ecapa'))"
COPY --chown=user backend backend
ENV HF_HUB_OFFLINE=1
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT:-8000}"]
