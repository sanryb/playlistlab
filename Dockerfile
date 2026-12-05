# PlaylistLab: jeden kontener = zbudowany frontend + backend FastAPI pod jednym adresem.
# Budowanie:   docker build -t playlistlab .
# Uruchomienie (lokalnie, do sprawdzenia):
#   docker run -p 8000:8000 -v playlistlab-data:/data playlistlab
# Na serwerze ustaw zmienne z pliku deploy/playlistlab.env.example (HTTPS, adres, poczta).

# --- 1. Frontend (React + Vite) ---
FROM node:22-slim AS frontend
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json vite.config.ts index.html ./
COPY public ./public
COPY src ./src
RUN pnpm build

# --- 2. Backend (FastAPI) ---
FROM python:3.12-slim
# WITH_AUDIO=0 daje mniejszy obraz bez wykrywania BPM (reszta działa normalnie).
ARG WITH_AUDIO=1
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PLAYLISTLAB_DB=/data/playlistlab.db \
    PLAYLISTLAB_STATIC_DIR=/app/dist
WORKDIR /app
COPY backend/requirements.txt backend/requirements-audio.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
 && if [ "$WITH_AUDIO" = "1" ]; then pip install --no-cache-dir -r requirements-audio.txt; fi
COPY backend/app ./app
COPY backend/scripts ./scripts
COPY --from=frontend /app/dist ./dist
RUN useradd --create-home playlistlab && mkdir -p /data && chown playlistlab /data
USER playlistlab
VOLUME ["/data"]
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health')"
# --proxy-headers: serwis za proxy HTTPS (Render, Fly, Railway, nginx) widzi prawdziwy adres klienta.
CMD ["sh", "-c", "uvicorn app.main:create_app --factory --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
