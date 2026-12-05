"""Kopia zapasowa bazy PlaylistLab (SQLite), bezpieczna także w trakcie działania serwera.

Użycie:  python scripts/backup.py [ścieżka_do_bazy] [folder_kopii]
Domyślnie baza z PLAYLISTLAB_DB albo backend/data/playlistlab.db, kopie w backend/backups.
Zostawia 14 najnowszych kopii. Automatyczne kopie raz na dobę: PLAYLISTLAB_BACKUP_DIR.
"""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.backup import KEEP, backup  # noqa: E402

__all__ = ["KEEP", "backup"]

if __name__ == "__main__":
    db = Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PLAYLISTLAB_DB", ROOT / "data" / "playlistlab.db"))
    folder = Path(sys.argv[2] if len(sys.argv) > 2 else ROOT / "backups")
    print(f"Zapisano kopię: {backup(db, folder)}")
