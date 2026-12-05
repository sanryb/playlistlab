"""Kopia zapasowa bazy PlaylistLab (SQLite), bezpieczna także w trakcie działania serwera.

Użycie:  python scripts/backup.py [ścieżka_do_bazy] [folder_kopii]
Domyślnie baza z PLAYLISTLAB_DB albo backend/data/playlistlab.db, kopie w backend/backups.
Zostawia 14 najnowszych kopii.
"""

import os
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEEP = 14


def backup(db_path: Path, target_dir: Path, keep: int = KEEP) -> Path:
    if not db_path.is_file():
        raise SystemExit(f"Nie ma bazy: {db_path}")
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"playlistlab-{datetime.now():%Y%m%d-%H%M%S}.db"
    source = sqlite3.connect(db_path)
    dest = sqlite3.connect(target)
    with dest:
        source.backup(dest)  # spójna kopia nawet przy otwartych połączeniach
    dest.close()
    source.close()
    for old in sorted(target_dir.glob("playlistlab-*.db"))[:-keep]:
        old.unlink()
    return target


if __name__ == "__main__":
    db = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PLAYLISTLAB_DB", ROOT / "data" / "playlistlab.db"))
    folder = Path(sys.argv[2] if len(sys.argv) > 2 else ROOT / "backups")
    print(f"Zapisano kopię: {backup(db, folder)}")
