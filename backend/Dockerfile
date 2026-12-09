# Campus Pantry API image, for local development and demos (see docker-compose.yml).
# Python matches CI (.github/workflows/backend-tests.yml).
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Tesseract reads student ID cards (app/services/ocr.py). Same packages as CI, so
# the tests can also be run inside this image.
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Run as a normal user. The upload folder is created here so the named volume
# mounted on it in docker-compose.yml starts out owned by this user.
RUN useradd --create-home --uid 1000 app \
    && mkdir -p /app/private_uploads/id_cards \
    && chown -R app:app /app/private_uploads
USER app

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4).status == 200 else 1)"

# docker-compose.yml overrides this to run `alembic upgrade head` first.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
