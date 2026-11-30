"""Zależności FastAPI: połączenie z bazą, zalogowany użytkownik, ochrona przed CSRF."""

from collections.abc import Iterator
import sqlite3

from fastapi import Depends, Header, Request

from . import accounts, db
from .errors import ServiceError, Unauthorized

SESSION_COOKIE = "playlistlab_session"
APP_HEADER = "X-PlaylistLab"


def get_conn(request: Request) -> Iterator[sqlite3.Connection]:
    conn = db.connect(request.app.state.db_path, init=False)
    try:
        yield conn
    finally:
        conn.close()


def require_app_header(x_playlistlab: str | None = Header(default=None)) -> None:
    """Każde żądanie zmieniające dane musi mieć nagłówek X-PlaylistLab.

    Obcej stronie nie wolno dodać własnego nagłówka bez zgody serwera (CORS),
    więc nie może w Twoim imieniu wysłać formularza do API (ochrona przed CSRF).
    """
    if x_playlistlab != "1":
        raise ServiceError("Brak nagłówka X-PlaylistLab.", 403)


def session_token(request: Request) -> str | None:
    return request.cookies.get(SESSION_COOKIE)


def current_user(request: Request, conn: sqlite3.Connection = Depends(get_conn)) -> dict:
    user = accounts.user_for_token(conn, session_token(request))
    if not user:
        raise Unauthorized("Zaloguj się, aby kontynuować.")
    return user
