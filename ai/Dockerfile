FROM python:3.12-slim

# OpenCV (pulled in by MediaPipe) needs these shared libraries at import time.
RUN apt-get update \
    && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MPLCONFIGDIR=/tmp/matplotlib
WORKDIR /srv/ai
RUN useradd --system --no-create-home app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# --chown keeps the files readable by the non-root user even when the
# checkout has restrictive permissions (e.g. umask 077 on the server).
COPY --chown=app:app app ./app
COPY --chown=app:app models ./models

USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health')"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
