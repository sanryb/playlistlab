"""Konta użytkowników i sesje logowania."""

import sqlite3
import threading
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from . import security
from .errors import ServiceError, TooManyRequests, Unauthorized

SESSION_DAYS = 30
RESET_MINUTES = 30  # ważność linku do ustawienia nowego hasła


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def public_user(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "email": row["email"], "name": row["name"], "created_at": row["created_at"]}


class LoginLimiter:
    """Prosta ochrona przed zgadywaniem haseł: max N nieudanych prób na adres w oknie czasowym."""

    def __init__(self, attempts: int = 5, window_seconds: int = 15 * 60, clock=time.monotonic):
        self.attempts, self.window, self.clock = attempts, window_seconds, clock
        self._failures: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str) -> deque:
        q, limit = self._failures[key], self.clock() - self.window
        while q and q[0] < limit:
            q.popleft()
        return q

    def check(self, key: str) -> None:
        with self._lock:
            if len(self._prune(key)) >= self.attempts:
                raise TooManyRequests("Zbyt wiele nieudanych prób logowania. Spróbuj ponownie za kilka minut.")

    def failed(self, key: str) -> None:
        with self._lock:
            self._prune(key).append(self.clock())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def allowed(self, key: str) -> bool:
        """Zlicza próbę i mówi, czy mieści się w limicie (do ograniczania próśb o reset hasła)."""
        with self._lock:
            q = self._prune(key)
            if len(q) >= self.attempts:
                return False
            q.append(self.clock())
            return True


# Data wersji regulaminu i polityki prywatności (musi zgadzać się z frontendem: src/legal.ts).
TERMS_VERSION = "2026-12-05"


def register(conn: sqlite3.Connection, name: str, email: str, password: str) -> dict:
    user_id = str(uuid.uuid4())
    try:
        with conn:
            conn.execute(
                "INSERT INTO users (id, email, name, password_hash, created_at, terms_version)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, email, name, security.hash_password(password), _iso(_now()), TERMS_VERSION),
            )
    except sqlite3.IntegrityError:
        raise ServiceError("Konto z tym adresem e-mail już istnieje.", 409) from None
    return public_user(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def authenticate(conn: sqlite3.Connection, email: str, password: str, limiter: LoginLimiter | None = None) -> dict:
    if limiter:
        limiter.check(email)
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    # Hash liczymy zawsze, także dla nieistniejącego konta (ten sam czas odpowiedzi).
    ok = security.verify_password(password, row["password_hash"] if row else security.DUMMY_HASH)
    if not row or not ok:
        if limiter:
            limiter.failed(email)
        raise Unauthorized("Nieprawidłowy e-mail lub hasło.")
    if limiter:
        limiter.reset(email)
    return public_user(row)


def create_session(conn: sqlite3.Connection, user_id: str) -> str:
    token, now = security.new_session_token(), _now()
    with conn:
        conn.execute("DELETE FROM sessions WHERE expires_at < ?", (_iso(now),))
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (security.token_hash(token), user_id, _iso(now), _iso(now + timedelta(days=SESSION_DAYS))),
        )
    return token


def user_for_token(conn: sqlite3.Connection, token: str | None) -> dict | None:
    if not token or len(token) > 200:
        return None
    row = conn.execute(
        "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
        (security.token_hash(token), _iso(_now())),
    ).fetchone()
    return public_user(row) if row else None


def end_session(conn: sqlite3.Connection, token: str | None) -> None:
    if token:
        with conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (security.token_hash(token),))


def change_password(conn: sqlite3.Connection, user_id: str, current: str, new: str, keep_token: str | None) -> None:
    row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    if not row or not security.verify_password(current, row["password_hash"]):
        raise ServiceError("Obecne hasło jest nieprawidłowe.", 400)
    if current == new:
        raise ServiceError("Nowe hasło musi różnić się od obecnego.", 400)
    keep = security.token_hash(keep_token) if keep_token else ""
    with conn:
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (security.hash_password(new), user_id))
        # Wyloguj wszystkie inne urządzenia — zostaje tylko bieżąca sesja.
        conn.execute("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", (user_id, keep))


def delete_account(conn: sqlite3.Connection, user_id: str, password: str) -> None:
    """Usuwa konto razem z planami i wszystkimi sesjami (RODO: prawo do usunięcia danych)."""
    row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    if not row or not security.verify_password(password, row["password_hash"]):
        raise ServiceError("Hasło jest nieprawidłowe.", 400)
    with conn:
        # Sesje i biblioteka znikają razem z kontem (ON DELETE CASCADE).
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))


def export_data(conn: sqlite3.Connection, user_id: str) -> dict:
    """Wszystkie dane konta w jednym dokumencie (RODO: prawo dostępu i przenoszenia danych)."""
    from . import library

    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    sessions = conn.execute(
        "SELECT created_at, expires_at FROM sessions WHERE user_id = ? ORDER BY created_at", (user_id,)
    ).fetchall()
    lib = library.get_library(conn, user_id)
    return {
        "exported_at": _iso(_now()),
        "account": {
            "email": row["email"],
            "name": row["name"],
            "created_at": row["created_at"],
            "terms_version": row["terms_version"],
        },
        "sessions": [dict(s) for s in sessions],
        "library": {"revision": lib["revision"], "tracks": lib["tracks"], "playlists": lib["playlists"]},
        "note": "Hasło jest przechowywane wyłącznie jako skrót (scrypt) i nie jest eksportowane.",
    }


def update_account(
    conn: sqlite3.Connection, user_id: str, name: str | None, email: str | None, password: str | None
) -> dict:
    """Zmienia imię i/lub e-mail (RODO: sprostowanie danych). Zmiana e-maila wymaga hasła."""
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if not row:
        raise Unauthorized("Zaloguj się ponownie.")
    new_name = name if name is not None else row["name"]
    new_email = email if email is not None else row["email"]
    if new_email.lower() != row["email"].lower():
        if not password or not security.verify_password(password, row["password_hash"]):
            raise ServiceError("Aby zmienić e-mail, podaj poprawne hasło.", 400)
    try:
        with conn:
            conn.execute("UPDATE users SET name = ?, email = ? WHERE id = ?", (new_name, new_email, user_id))
    except sqlite3.IntegrityError:
        raise ServiceError("Konto z tym adresem e-mail już istnieje.", 409) from None
    return public_user(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def create_password_reset(conn: sqlite3.Connection, email: str) -> tuple[dict, str] | None:
    """Tworzy jednorazowy token resetu hasła. Zwraca (użytkownik, token) albo None, gdy konta nie ma.

    W bazie zapisujemy tylko skrót tokenu; starsze, niewykorzystane linki tej osoby przestają działać.
    """
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if not row:
        return None
    token, now = security.new_session_token(), _now()
    with conn:
        conn.execute("DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?", (row["id"], _iso(now)))
        conn.execute(
            "INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            (security.token_hash(token), row["id"], _iso(now), _iso(now + timedelta(minutes=RESET_MINUTES))),
        )
    return public_user(row), token


def reset_password(conn: sqlite3.Connection, token: str, new_password: str) -> dict:
    """Ustawia nowe hasło z linku resetu i wylogowuje wszystkie urządzenia."""
    if not token or len(token) > 200:
        raise ServiceError(RESET_INVALID, 400)
    row = conn.execute(
        "SELECT u.* FROM password_resets r JOIN users u ON u.id = r.user_id"
        " WHERE r.token_hash = ? AND r.expires_at > ?",
        (security.token_hash(token), _iso(_now())),
    ).fetchone()
    if not row:
        raise ServiceError(RESET_INVALID, 400)
    with conn:
        conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (security.hash_password(new_password), row["id"]))
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (row["id"],))
        conn.execute("DELETE FROM password_resets WHERE user_id = ?", (row["id"],))
    return public_user(row)


RESET_INVALID = "Link do zmiany hasła wygasł albo został już użyty. Poproś o nowy."
