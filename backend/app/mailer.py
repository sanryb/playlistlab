"""Wysyłanie linku do zmiany hasła.

Gdy ustawisz zmienne PLAYLISTLAB_SMTP_* (np. konto pocztowe aplikacji), link
idzie e-mailem. Bez nich — w wersji lokalnej — link pojawia się w oknie backendu,
żeby dało się z niego skorzystać bez konfigurowania poczty.
"""

from __future__ import annotations

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

log = logging.getLogger("playlistlab.mailer")


def smtp_configured() -> bool:
    return bool(os.environ.get("PLAYLISTLAB_SMTP_HOST"))


def _message(to: str, name: str, link: str, minutes: int) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = "PlaylistLab — ustaw nowe hasło"
    msg["From"] = os.environ.get("PLAYLISTLAB_SMTP_FROM") or os.environ.get("PLAYLISTLAB_SMTP_USER", "")
    msg["To"] = to
    msg.set_content(
        f"Cześć {name},\n\n"
        "ktoś (pewnie Ty) poprosił o zmianę hasła do PlaylistLab.\n"
        f"Ustaw nowe hasło tutaj (link działa {minutes} minut i tylko raz):\n\n{link}\n\n"
        "Jeśli to nie Ty, zignoruj tę wiadomość — Twoje hasło się nie zmieni.\n"
    )
    return msg


def send_reset_link(to: str, name: str, link: str, minutes: int) -> None:
    """Wysyła link e-mailem albo wypisuje go w konsoli backendu."""
    if not smtp_configured():
        bar = "=" * 72
        print(
            f"\n{bar}\n  PlaylistLab — reset hasła dla {to}\n"
            f"  (poczta nie jest skonfigurowana, więc link pokazujemy tutaj)\n\n  {link}\n\n"
            f"  Link działa {minutes} minut i tylko raz.\n{bar}\n",
            flush=True,
        )
        return
    host = os.environ["PLAYLISTLAB_SMTP_HOST"]
    port = int(os.environ.get("PLAYLISTLAB_SMTP_PORT", "587"))
    user = os.environ.get("PLAYLISTLAB_SMTP_USER")
    password = os.environ.get("PLAYLISTLAB_SMTP_PASSWORD")
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=20)
        else:
            server = smtplib.SMTP(host, port, timeout=20)
            server.starttls(context=ssl.create_default_context())
        with server:
            if user:
                server.login(user, password or "")
            server.send_message(_message(to, name, link, minutes))
    except (OSError, smtplib.SMTPException):
        # Nie ujawniamy błędu użytkownikowi (nie zdradzamy, czy konto istnieje) — tylko log serwera.
        log.exception("Nie udało się wysłać e-maila z resetem hasła do %s", to)
