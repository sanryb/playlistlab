"""Trasa analizy nagrań: przesłany plik → BPM, energia, tonacja. Plik nie jest przechowywany."""

import os
import tempfile
import threading
from pathlib import Path

from fastapi import APIRouter, Depends, File, Request, UploadFile

from .. import analysis
from ..deps import current_user, require_app_header
from ..errors import ServiceError, TooManyRequests
from ..schemas import AnalysisOut, AnalysisStatus

router = APIRouter(prefix="/api/analyze", tags=["Analiza dźwięku"])

MAX_UPLOAD_BYTES = 200 * 1024 * 1024  # jak limit plików we frontendzie
ALLOWED_SUFFIXES = {".mp3", ".wav", ".flac", ".ogg"}
# Analiza mocno obciąża procesor — najwyżej dwie naraz.
_slots = threading.BoundedSemaphore(2)
_version: dict = {}


def _librosa_version() -> str | None:
    if "value" not in _version:  # sprawdzamy raz — import librosa trwa kilka sekund
        _version["value"] = analysis.librosa_version()
    return _version["value"]


@router.get("/status", response_model=AnalysisStatus)
def status():
    version = _librosa_version()
    return {"available": version is not None, "librosa_version": version}


@router.post("", response_model=AnalysisOut, dependencies=[Depends(require_app_header)])
def analyze(
    request: Request,
    file: UploadFile = File(..., description="Nagranie MP3, WAV, FLAC lub OGG"),
    user: dict = Depends(current_user),
):
    """Wykrywa tempo (BPM), energię (0–100) i tonację nagrania. Tylko dla zalogowanych."""
    if not request.app.state.analysis_limiter.allowed(str(user["id"])):
        raise TooManyRequests("Wykorzystano limit analiz na tę godzinę. Spróbuj ponownie później.")
    if _librosa_version() is None:
        raise ServiceError(
            "Analiza dźwięku jest niedostępna: na serwerze nie zainstalowano biblioteki librosa.", 503
        )
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_SUFFIXES:
        raise ServiceError("Obsługiwane formaty: MP3, WAV, FLAC i OGG.", 415)
    if not _slots.acquire(blocking=False):
        raise ServiceError("Serwer analizuje teraz inne nagrania. Spróbuj za chwilę.", 503)
    fd, temp_path = tempfile.mkstemp(prefix="playlistlab-", suffix=suffix)
    try:
        with os.fdopen(fd, "wb") as target:
            copied = 0
            while chunk := file.file.read(1024 * 1024):
                copied += len(chunk)
                if copied > MAX_UPLOAD_BYTES:
                    raise ServiceError("Plik przekracza limit 200 MB.", 413)
                target.write(chunk)
        if copied == 0:
            raise ServiceError("Plik jest pusty.", 400)
        try:
            return analysis.analyze_file(temp_path)
        except ValueError as problem:
            raise ServiceError(str(problem), 422) from None
        except Exception:  # noqa: BLE001 — uszkodzony plik, nieobsługiwany kodek itp.
            raise ServiceError("Nie udało się odczytać nagrania. Sprawdź, czy plik nie jest uszkodzony.", 422) from None
    finally:
        _slots.release()
        try:
            os.unlink(temp_path)  # nagranie nie zostaje na serwerze
        except OSError:
            pass


