"""Kopie zapasowe bazy SQLite: ręcznie (scripts/backup.py) i automatycznie raz na dobę.

Automatyczne kopie włącza zmienna PLAYLISTLAB_BACKUP_DIR (folder na kopie, najlepiej
na tym samym trwałym dysku co baza). Zostaje 14 najnowszych kopii.
"""

import logging
import sqlite3
import threading
import time
from datetime import datetime
from pathlib import Path

KEEP = 14
DAY = 24 * 60 * 60
log = logging.getLogger("playlistlab.backup")


def backup(db_path: str | Path, target_dir: str | Path, keep: int = KEEP) -> Path:
    db_path, target_dir = Path(db_path), Path(target_dir)
    if not db_path.is_file():
        raise FileNotFoundError(f"Nie ma bazy: {db_path}")
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"playlistlab-{datetime.now():%Y%m%d-%H%M%S}.db"
    source = sqlite3.connect(db_path)
    dest = sqlite3.connect(target)
    try:
        with dest:
            source.backup(dest)  # spójna kopia nawet przy otwartych połączeniach
    finally:
        dest.close()
        source.close()
    for old in sorted(target_dir.glob("playlistlab-*.db"))[:-keep]:
        old.unlink()
    return target


def latest_age(target_dir: str | Path, clock=time.time) -> float | None:
    """Ile sekund temu powstała najnowsza kopia (None — brak kopii)."""
    copies = sorted(Path(target_dir).glob("playlistlab-*.db"))
    return clock() - copies[-1].stat().st_mtime if copies else None


def backup_if_due(db_path: str | Path, target_dir: str | Path, every: float = DAY) -> Path | None:
    age = latest_age(target_dir)
    if age is not None and age < every:
        return None
    return backup(db_path, target_dir)


def start_daily_backups(db_path: str, target_dir: str, check_every: float = 60 * 60) -> threading.Thread:
    """Wątek w tle: co godzinę sprawdza, czy od ostatniej kopii minęła doba."""

    def loop() -> None:
        while True:
            try:
                made = backup_if_due(db_path, target_dir)
                if made:
                    log.warning("Kopia zapasowa bazy: %s", made)
            except Exception as problem:  # noqa: BLE001 — kopia nie może zatrzymać serwera
                log.error("Nie udało się zrobić kopii zapasowej: %s", problem)
            time.sleep(check_every)

    thread = threading.Thread(target=loop, name="playlistlab-backup", daemon=True)
    thread.start()
    return thread
