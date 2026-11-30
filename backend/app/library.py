"""Biblioteka użytkownika: utwory i plany zapisane jako jeden dokument z numerem wersji."""

import json
import sqlite3
from datetime import datetime, timezone

from .errors import Conflict, ServiceError

MAX_BYTES = 5 * 1024 * 1024  # 5 MB na bibliotekę — z dużym zapasem dla tysięcy pozycji
CONFLICT_MESSAGE = "Plany zmieniły się na innym urządzeniu. Wczytano najnowszą wersję."


def get_library(conn: sqlite3.Connection, user_id: str) -> dict:
    row = conn.execute("SELECT data, revision FROM libraries WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        return {"tracks": [], "playlists": [], "revision": 0}
    data = json.loads(row["data"])
    return {"tracks": data.get("tracks", []), "playlists": data.get("playlists", []), "revision": row["revision"]}


def save_library(conn: sqlite3.Connection, user_id: str, data: dict, base_revision: int) -> int:
    """Zapisuje bibliotekę, jeśli nikt jej w międzyczasie nie zmienił. Zwraca nowy numer wersji."""
    payload = json.dumps({"tracks": data["tracks"], "playlists": data["playlists"]}, ensure_ascii=False, separators=(",", ":"))
    if len(payload.encode("utf-8")) > MAX_BYTES:
        raise ServiceError("Biblioteka jest zbyt duża (limit 5 MB).", 413)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    new_revision = base_revision + 1
    try:
        with conn:
            if base_revision == 0:
                # Pierwszy zapis — wiersz nie może jeszcze istnieć.
                conn.execute(
                    "INSERT INTO libraries (user_id, data, revision, updated_at) VALUES (?, ?, ?, ?)",
                    (user_id, payload, new_revision, now),
                )
            else:
                # Warunkowa aktualizacja: zadziała tylko wtedy, gdy wersja się zgadza (atomowo).
                cursor = conn.execute(
                    "UPDATE libraries SET data = ?, revision = ?, updated_at = ? WHERE user_id = ? AND revision = ?",
                    (payload, new_revision, now, user_id, base_revision),
                )
                if cursor.rowcount != 1:
                    raise Conflict(CONFLICT_MESSAGE)
    except sqlite3.IntegrityError:
        raise Conflict(CONFLICT_MESSAGE) from None
    return new_revision
