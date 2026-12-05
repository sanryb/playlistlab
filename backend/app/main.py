"""Aplikacja FastAPI. Uruchomienie: uvicorn app.main:create_app --factory --port 8000"""

import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import db, mailer
from .accounts import LoginLimiter
from .errors import ServiceError
from .routes import analysis, auth, library

DEFAULT_DB = Path(__file__).resolve().parents[1] / "data" / "playlistlab.db"

# Czytelne komunikaty dla najczęstszych błędów walidacji.
FIELD_MESSAGES = {
    "email": "Podaj poprawny adres e-mail.",
    "password": "Hasło musi mieć od 8 do 128 znaków.",
    "new_password": "Nowe hasło musi mieć od 8 do 128 znaków.",
    "current_password": "Wpisz obecne hasło.",
    "name": "Wpisz swoje imię (do 100 znaków).",
    "token": "Link do zmiany hasła jest niepełny. Skopiuj go jeszcze raz.",
}


def validation_message(exc: RequestValidationError) -> str:
    for error in exc.errors():
        field = next((str(part) for part in reversed(error.get("loc", ())) if isinstance(part, str)), "")
        if field in FIELD_MESSAGES and error.get("loc", ("",))[0] == "body" and len(error["loc"]) == 2:
            return FIELD_MESSAGES[field]
        message = str(error.get("msg", ""))
        if message.startswith("Value error, "):
            return message.removeprefix("Value error, ")
    return "Nieprawidłowe dane. Sprawdź formularz i spróbuj ponownie."


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


def create_app(db_path: str | Path | None = None, static_dir: str | Path | None = None) -> FastAPI:
    app = FastAPI(
        title="PlaylistLab API",
        version="0.12.0",
        description="Konta użytkowników oraz zapis playlist i audycji radiowych.",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.state.db_path = str(db_path or os.environ.get("PLAYLISTLAB_DB", DEFAULT_DB))
    app.state.secure_cookies = os.environ.get("PLAYLISTLAB_SECURE_COOKIES") == "1"
    app.state.limiter = LoginLimiter()
    app.state.reset_limiter = LoginLimiter(attempts=3)
    # Adres aplikacji w linkach z e-maili (reset hasła).
    app.state.app_url = os.environ.get("PLAYLISTLAB_APP_URL", "http://127.0.0.1:5175").rstrip("/")
    app.state.send_reset_link = mailer.send_reset_link
    db.connect(app.state.db_path).close()  # utworzenie pliku bazy i tabel przy starcie

    origins = os.environ.get("PLAYLISTLAB_ORIGINS", "http://127.0.0.1:5175,http://localhost:5175")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in origins.split(",") if o.strip()],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH"],
        allow_headers=["Content-Type", "X-PlaylistLab"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        for name, value in SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        if app.state.secure_cookies:
            # Przeglądarka będzie łączyć się z serwisem tylko przez HTTPS.
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        return response

    @app.exception_handler(ServiceError)
    async def service_error(_: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(status_code=exc.status, content={"detail": exc.message})

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": validation_message(exc)})

    @app.get("/api/health", tags=["Serwer"])
    def health() -> dict:
        return {"status": "ok"}

    app.include_router(auth.router)
    app.include_router(library.router)
    app.include_router(analysis.router)

    # Wersja produkcyjna: ten sam serwer podaje zbudowany frontend (folder dist/),
    # więc aplikacja i API mają jeden adres i ciasteczko sesji działa bez CORS.
    static = static_dir or os.environ.get("PLAYLISTLAB_STATIC_DIR")
    if static:
        static_path = Path(static)
        if not (static_path / "index.html").is_file():
            raise RuntimeError(f"Brak zbudowanego frontendu w {static_path} (uruchom pnpm build).")
        app.mount("/", StaticFiles(directory=static_path, html=True), name="frontend")
    return app
