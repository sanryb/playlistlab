"""Testy logiki backendu (bez serwera HTTP)."""

import json
import threading
from pathlib import Path

import pytest
from pydantic import ValidationError

from app import accounts, library, security
from app.errors import Conflict, ServiceError, TooManyRequests, Unauthorized
from app.schemas import Credentials, LibraryData, LibraryIn, PasswordChangeIn, RegisterIn

PROFILE = {"kind": "wave", "start": 32, "peak": 82, "end": 42, "lockFirst": True}


def sample_library():
    return {
        "tracks": [
            {"id": "t1", "title": "Midnight Current", "artist": "Nova District", "filename": "", "duration": 272,
             "bpm": 122, "energy": 32, "status": "ready", "size": 0},
            {"id": "t2", "title": "Dobry wieczór", "artist": "", "filename": "", "duration": 60, "bpm": None,
             "energy": None, "status": "ready", "size": 0, "kind": "talk", "note": "Powitanie"},
        ],
        "playlists": [
            {"id": "p1", "title": "Nocne pasmo", "description": "", "trackIds": ["t2", "t1"], "version": 3,
             "updated": "2026-11-30T12:00:00.000Z", "profile": PROFILE, "mode": "radio", "startsAt": "22:00",
             "targetSeconds": 3600},
        ],
    }


# ---------- hasła ----------

def test_password_hash_roundtrip_and_salt():
    h1, h2 = security.hash_password("tajne-hasło-123"), security.hash_password("tajne-hasło-123")
    assert h1 != h2  # losowa sól
    assert h1.startswith("scrypt$") and "tajne" not in h1
    assert security.verify_password("tajne-hasło-123", h1)
    assert not security.verify_password("tajne-haslo-123", h1)
    assert not security.verify_password("x", "uszkodzony-hash")


def test_session_token_is_stored_only_as_hash():
    token = security.new_session_token()
    assert len(token) >= 40 and security.token_hash(token) != token
    assert len(security.token_hash(token)) == 64


# ---------- konta i sesje ----------

def test_register_login_and_session(conn):
    user = accounts.register(conn, "Sandra", "sandra@example.com", "dlugie-haslo")
    assert user["email"] == "sandra@example.com" and "password_hash" not in user
    assert accounts.authenticate(conn, "sandra@example.com", "dlugie-haslo")["id"] == user["id"]
    token = accounts.create_session(conn, user["id"])
    stored = conn.execute("SELECT token_hash FROM sessions").fetchone()["token_hash"]
    assert stored != token
    assert accounts.user_for_token(conn, token)["id"] == user["id"]
    accounts.end_session(conn, token)
    assert accounts.user_for_token(conn, token) is None


def test_duplicate_email_is_rejected_case_insensitively(conn):
    accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    with pytest.raises(ServiceError) as err:
        accounts.register(conn, "B", "ANNA@example.com", "inne-haslo-1")
    assert err.value.status == 409


def test_wrong_password_and_unknown_email_give_same_error(conn):
    accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    with pytest.raises(Unauthorized) as e1:
        accounts.authenticate(conn, "anna@example.com", "zle-haslo")
    with pytest.raises(Unauthorized) as e2:
        accounts.authenticate(conn, "nikt@example.com", "zle-haslo")
    assert e1.value.message == e2.value.message


def test_login_limiter_blocks_after_failures_and_unblocks_later(conn):
    now = [0.0]
    limiter = accounts.LoginLimiter(attempts=3, window_seconds=60, clock=lambda: now[0])
    accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    for _ in range(3):
        with pytest.raises(Unauthorized):
            accounts.authenticate(conn, "anna@example.com", "zle", limiter)
    with pytest.raises(TooManyRequests):  # nawet poprawne hasło jest teraz blokowane
        accounts.authenticate(conn, "anna@example.com", "dlugie-haslo", limiter)
    now[0] = 61
    assert accounts.authenticate(conn, "anna@example.com", "dlugie-haslo", limiter)


def test_expired_and_garbage_tokens_are_rejected(conn):
    user = accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    token = accounts.create_session(conn, user["id"])
    conn.execute("UPDATE sessions SET expires_at = '2000-01-01T00:00:00+00:00'")
    assert accounts.user_for_token(conn, token) is None
    assert accounts.user_for_token(conn, None) is None
    assert accounts.user_for_token(conn, "x" * 500) is None


def test_change_password_keeps_current_session_only(conn):
    user = accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    here, other = accounts.create_session(conn, user["id"]), accounts.create_session(conn, user["id"])
    with pytest.raises(ServiceError):
        accounts.change_password(conn, user["id"], "zle-obecne", "nowe-haslo-1", here)
    with pytest.raises(ServiceError):
        accounts.change_password(conn, user["id"], "dlugie-haslo", "dlugie-haslo", here)
    accounts.change_password(conn, user["id"], "dlugie-haslo", "nowe-haslo-1", here)
    assert accounts.user_for_token(conn, here) and accounts.user_for_token(conn, other) is None
    assert accounts.authenticate(conn, "anna@example.com", "nowe-haslo-1")
    with pytest.raises(Unauthorized):
        accounts.authenticate(conn, "anna@example.com", "dlugie-haslo")


# ---------- biblioteka ----------

def test_library_roundtrip_and_revisions(conn):
    user = accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    assert library.get_library(conn, user["id"]) == {"tracks": [], "playlists": [], "revision": 0}
    data = LibraryData.model_validate(sample_library()).model_dump(exclude_none=True)
    assert library.save_library(conn, user["id"], data, 0) == 1
    got = library.get_library(conn, user["id"])
    assert got["revision"] == 1 and got["playlists"][0]["trackIds"] == ["t2", "t1"]
    assert got["tracks"][1]["note"] == "Powitanie"
    assert library.save_library(conn, user["id"], data, 1) == 2


def test_stale_revision_is_a_conflict(conn):
    user = accounts.register(conn, "A", "anna@example.com", "dlugie-haslo")
    data = LibraryData.model_validate(sample_library()).model_dump()
    library.save_library(conn, user["id"], data, 0)
    with pytest.raises(Conflict):
        library.save_library(conn, user["id"], data, 0)  # ktoś już zapisał wersję 1
    with pytest.raises(Conflict):
        library.save_library(conn, user["id"], data, 7)


def test_concurrent_saves_with_same_revision_only_one_wins(tmp_path):
    from app import db
    path = tmp_path / "t.db"
    setup = db.connect(path)
    user = accounts.register(setup, "A", "anna@example.com", "dlugie-haslo")
    data = LibraryData.model_validate(sample_library()).model_dump()
    library.save_library(setup, user["id"], data, 0)
    results = []

    def worker():
        c = db.connect(path)
        try:
            results.append(library.save_library(c, user["id"], data, 1))
        except Conflict:
            results.append("conflict")
        finally:
            c.close()

    threads = [threading.Thread(target=worker) for _ in range(8)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert results.count(2) == 1 and results.count("conflict") == 7


def test_libraries_are_isolated_between_users(conn):
    a = accounts.register(conn, "A", "a@example.com", "dlugie-haslo")
    b = accounts.register(conn, "B", "b@example.com", "dlugie-haslo")
    library.save_library(conn, a["id"], LibraryData.model_validate(sample_library()).model_dump(), 0)
    assert library.get_library(conn, b["id"])["playlists"] == []


def test_library_size_limit(conn, monkeypatch):
    user = accounts.register(conn, "A", "a@example.com", "dlugie-haslo")
    monkeypatch.setattr(library, "MAX_BYTES", 200)
    with pytest.raises(ServiceError) as err:
        library.save_library(conn, user["id"], LibraryData.model_validate(sample_library()).model_dump(), 0)
    assert err.value.status == 413


def test_deleting_user_removes_sessions_and_library(conn):
    user = accounts.register(conn, "A", "a@example.com", "dlugie-haslo")
    accounts.create_session(conn, user["id"])
    library.save_library(conn, user["id"], LibraryData.model_validate(sample_library()).model_dump(), 0)
    with conn:
        conn.execute("DELETE FROM users WHERE id = ?", (user["id"],))
    assert conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0] == 0
    assert conn.execute("SELECT COUNT(*) FROM libraries").fetchone()[0] == 0


# ---------- walidacja danych wejściowych ----------

def test_email_is_normalized_and_validated():
    assert Credentials(email="  Sandra@Example.COM ", password="x").email == "sandra@example.com"
    for bad in ["", "brak-malpy", "a@b", "a b@c.pl", "a@b.c"]:
        with pytest.raises(ValidationError):
            Credentials(email=bad, password="x")


def test_register_requires_name_and_8_char_password():
    with pytest.raises(ValidationError):
        RegisterIn(name="   ", email="a@b.pl", password="dlugie-haslo", accept_terms=True)
    with pytest.raises(ValidationError):
        RegisterIn(name="A", email="a@b.pl", password="krotkie", accept_terms=True)
    with pytest.raises(ValidationError):
        RegisterIn(name="A", email="a@b.pl", password="dlugie-haslo")  # bez akceptacji regulaminu
    reg = RegisterIn(
        name=" Sandra ", email="a@b.pl", password="dlugie-haslo", library=sample_library(), accept_terms=True
    )
    assert reg.name == "Sandra" and reg.library.playlists[0].title == "Nocne pasmo"
    with pytest.raises(ValidationError):
        PasswordChangeIn(current_password="x", new_password="krotkie")


def test_library_validation_rejects_bad_data():
    good = sample_library()
    LibraryIn(**good, revision=0)
    cases = []
    dup = json.loads(json.dumps(good)); dup["tracks"].append(dict(dup["tracks"][0])); cases.append(dup)
    neg = json.loads(json.dumps(good)); neg["tracks"][0]["duration"] = -5; cases.append(neg)
    energy = json.loads(json.dumps(good)); energy["tracks"][0]["energy"] = 150; cases.append(energy)
    kind = json.loads(json.dumps(good)); kind["tracks"][0]["kind"] = "virus"; cases.append(kind)
    start = json.loads(json.dumps(good)); start["playlists"][0]["startsAt"] = "25:00"; cases.append(start)
    title = json.loads(json.dumps(good)); title["playlists"][0]["title"] = ""; cases.append(title)
    for case in cases:
        with pytest.raises(ValidationError):
            LibraryIn(**case, revision=0)
    with pytest.raises(ValidationError):
        LibraryIn(**good, revision=-1)


def test_unknown_fields_are_ignored_not_stored():
    data = sample_library()
    data["tracks"][0]["embedding"] = [0.1] * 3
    data["tracks"][0]["<script>"] = "x"
    dumped = LibraryData.model_validate(data).model_dump()
    assert "embedding" not in dumped["tracks"][0] and "<script>" not in dumped["tracks"][0]


def test_old_database_gets_terms_column(tmp_path):
    import sqlite3

    from app import db

    path = tmp_path / "old.db"
    old = sqlite3.connect(path)
    old.executescript(
        "CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,"
        " password_hash TEXT NOT NULL, created_at TEXT NOT NULL);"
        "INSERT INTO users VALUES ('u1', 'a@b.pl', 'A', 'x', '2026-11-01T00:00:00+00:00');"
    )
    old.commit()
    old.close()
    conn = db.connect(path)
    row = conn.execute("SELECT email, terms_version FROM users").fetchone()
    assert row["email"] == "a@b.pl" and row["terms_version"] is None


def test_mailer_prints_link_without_smtp(monkeypatch, capsys):
    from app import mailer

    monkeypatch.delenv("PLAYLISTLAB_SMTP_HOST", raising=False)
    mailer.send_reset_link("a@b.pl", "A", "http://x/#/reset?token=abc", 30)
    out = capsys.readouterr().out
    assert "http://x/#/reset?token=abc" in out and "a@b.pl" in out


def test_mailer_builds_polish_message():
    from app import mailer

    msg = mailer._message("a@b.pl", "Sandra", "http://x/#/reset?token=abc", 30)
    assert msg["To"] == "a@b.pl" and "nowe hasło" in msg["Subject"]
    assert "http://x/#/reset?token=abc" in msg.get_content() and "30 minut" in msg.get_content()


def test_backup_keeps_latest_copies(tmp_path):
    import sqlite3
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
    import backup as backup_script

    db_file = tmp_path / "live.db"
    con = sqlite3.connect(db_file)
    con.execute("create table t (x)")
    con.execute("insert into t values (42)")
    con.commit()
    folder = tmp_path / "kopie"
    for i in range(3):
        (folder).mkdir(exist_ok=True)
        (folder / f"playlistlab-2000010{i}-000000.db").write_bytes(b"")
    copy = backup_script.backup(db_file, folder, keep=2)
    con.close()
    assert sqlite3.connect(copy).execute("select x from t").fetchone() == (42,)
    assert len(list(folder.glob("playlistlab-*.db"))) == 2


def test_daily_backup_only_when_due(tmp_path):
    import os
    import sqlite3
    from app import backup

    db_file = tmp_path / "live.db"
    sqlite3.connect(db_file).close()
    folder = tmp_path / "kopie"
    first = backup.backup_if_due(db_file, folder)
    assert first and first.exists()
    assert backup.backup_if_due(db_file, folder) is None  # dziś już była
    old = __import__("time").time() - 25 * 3600
    os.utime(first, (old, old))
    assert backup.backup_if_due(db_file, folder) is not None  # minęła doba
