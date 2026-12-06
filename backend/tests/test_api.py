"""Testy HTTP całego API (FastAPI + TestClient).

Wymagają: pip install -r requirements-dev.txt
"""

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")

from fastapi.testclient import TestClient  # noqa: E402

from app.main import create_app  # noqa: E402
from tests.test_core import sample_library  # noqa: E402

H = {"X-PlaylistLab": "1"}


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "test.db")) as c:
        yield c


def register(client, email="sandra@example.com", **extra):
    body = {"name": "Sandra", "email": email, "password": "dlugie-haslo", "accept_terms": True, **extra}
    return client.post("/api/auth/register", json=body, headers=H)


def test_health_and_docs(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/docs").status_code == 200
    assert "/api/library" in client.get("/api/openapi.json").json()["paths"]


def test_register_sets_httponly_cookie_and_me_works(client):
    r = register(client)
    assert r.status_code == 201 and r.json()["email"] == "sandra@example.com"
    cookie = r.headers["set-cookie"].lower()
    assert "playlistlab_session=" in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert "password" not in r.text
    assert client.get("/api/auth/me").json()["name"] == "Sandra"


def test_requests_without_app_header_are_rejected(client):
    r = client.post("/api/auth/register", json={"name": "A", "email": "a@b.pl", "password": "dlugie-haslo"})
    assert r.status_code == 403


def test_duplicate_email_and_validation_messages_are_polish(client):
    register(client)
    client.cookies.clear()
    assert register(client).json()["detail"] == "Konto z tym adresem e-mail już istnieje."
    r = client.post("/api/auth/register", json={"name": "A", "email": "zly", "password": "dlugie-haslo"}, headers=H)
    assert r.status_code == 422 and r.json()["detail"] == "Podaj poprawny adres e-mail."
    r = client.post("/api/auth/register", json={"name": "A", "email": "a@b.pl", "password": "krotkie"}, headers=H)
    assert r.json()["detail"] == "Hasło musi mieć od 8 do 128 znaków."


def test_login_logout_flow(client):
    register(client)
    client.post("/api/auth/logout", headers=H)
    assert client.get("/api/auth/me").status_code == 401
    bad = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "zle-haslo"}, headers=H)
    assert bad.status_code == 401 and bad.json()["detail"] == "Nieprawidłowy e-mail lub hasło."
    ok = client.post("/api/auth/login", json={"email": "SANDRA@example.com", "password": "dlugie-haslo"}, headers=H)
    assert ok.status_code == 200 and client.get("/api/auth/me").status_code == 200


def test_login_is_rate_limited(client):
    register(client)
    client.cookies.clear()
    for _ in range(5):
        client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "zle-haslo"}, headers=H)
    r = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "dlugie-haslo"}, headers=H)
    assert r.status_code == 429


def test_library_requires_login(client):
    assert client.get("/api/library").status_code == 401
    assert client.put("/api/library", json={"tracks": [], "playlists": [], "revision": 0}, headers=H).status_code == 401


def test_library_save_load_and_conflict(client):
    register(client)
    assert client.get("/api/library").json() == {"tracks": [], "playlists": [], "revision": 0}
    data = sample_library()
    assert client.put("/api/library", json={**data, "revision": 0}, headers=H).json() == {"revision": 1}
    got = client.get("/api/library").json()
    assert got["revision"] == 1 and got["playlists"][0]["startsAt"] == "22:00"
    stale = client.put("/api/library", json={**data, "revision": 0}, headers=H)
    assert stale.status_code == 409 and stale.json()["library"]["revision"] == 1


def test_register_can_bring_local_library(client):
    r = register(client, library=sample_library())
    assert r.status_code == 201
    assert client.get("/api/library").json()["revision"] == 1


def test_invalid_library_is_rejected(client):
    register(client)
    data = sample_library()
    data["tracks"][0]["duration"] = -1
    assert client.put("/api/library", json={**data, "revision": 0}, headers=H).status_code == 422


def test_password_change_logs_out_other_devices(tmp_path):
    app = create_app(tmp_path / "test.db")
    with TestClient(app) as laptop, TestClient(app) as phone:
        register(laptop)
        phone.post("/api/auth/login", json={"email": "sandra@example.com", "password": "dlugie-haslo"}, headers=H)
        wrong = laptop.post("/api/auth/password", json={"current_password": "x", "new_password": "nowe-haslo-1"}, headers=H)
        assert wrong.status_code == 400
        ok = laptop.post("/api/auth/password", json={"current_password": "dlugie-haslo", "new_password": "nowe-haslo-1"}, headers=H)
        assert ok.status_code == 204
        assert laptop.get("/api/auth/me").status_code == 200
        assert phone.get("/api/auth/me").status_code == 401


def test_users_cannot_see_each_others_plans(tmp_path):
    app = create_app(tmp_path / "test.db")
    with TestClient(app) as anna, TestClient(app) as ola:
        register(anna, "anna@example.com", library=sample_library())
        register(ola, "ola@example.com")
        assert ola.get("/api/library").json()["playlists"] == []


# ---------- analiza nagrań ----------


def test_analysis_status_and_upload(client, monkeypatch, tmp_path):
    from app import analysis
    from app.routes import analysis as route

    route._version.clear()
    monkeypatch.setattr(analysis, "librosa_version", lambda: None)
    assert client.get("/api/analyze/status").json() == {"available": False, "librosa_version": None}
    # Bez konta — odrzucone od razu (przed odebraniem pliku).
    guest = client.post("/api/analyze", files={"file": ("a.mp3", b"ID3xxxx", "audio/mpeg")}, headers=H)
    assert guest.status_code == 401 and "zalogowaniu" in guest.json()["detail"]
    register(client)
    r = client.post("/api/analyze", files={"file": ("a.mp3", b"ID3xxxx", "audio/mpeg")}, headers=H)
    assert r.status_code == 503 and "niedostępne" in r.json()["detail"]

    route._version.clear()
    monkeypatch.setattr(analysis, "librosa_version", lambda: "1.0.0")
    seen = {}

    def fake(path):
        seen["path"] = path
        return {"duration": 200.0, "bpm": 124.0, "energy": 71, "key": "a-moll", "key_confidence": 0.6, "analyzed_seconds": 180.0}

    monkeypatch.setattr(analysis, "analyze_file", fake)
    r = client.post("/api/analyze", files={"file": ("utwor.mp3", b"ID3" + b"x" * 1000, "audio/mpeg")}, headers=H)
    assert r.status_code == 200 and r.json()["bpm"] == 124.0
    import os
    assert not os.path.exists(seen["path"])  # plik tymczasowy usunięty
    assert client.post("/api/analyze", files={"file": ("x.txt", b"abc", "text/plain")}, headers=H).status_code == 415
    assert client.post("/api/analyze", files={"file": ("a.mp3", b"abc", "audio/mpeg")}).status_code == 403


def test_register_requires_terms(client):
    r = client.post(
        "/api/auth/register",
        json={"name": "A", "email": "a@b.pl", "password": "dlugie-haslo"},
        headers=H,
    )
    assert r.status_code == 422 and "regulamin" in r.json()["detail"]


def test_export_contains_account_and_library_without_password(client):
    register(client)
    data = sample_library()
    client.put("/api/library", json={**data, "revision": 0}, headers=H)
    r = client.get("/api/auth/export")
    assert r.status_code == 200 and "attachment" in r.headers["content-disposition"]
    body = r.json()
    assert body["account"]["email"] == "sandra@example.com"
    assert body["account"]["terms_version"]
    assert len(body["library"]["playlists"]) == len(data["playlists"])
    assert "scrypt$" not in r.text and "password_hash" not in r.text


def test_delete_account_needs_password_and_removes_everything(client, tmp_path):
    register(client)
    client.put("/api/library", json={**sample_library(), "revision": 0}, headers=H)
    bad = client.post("/api/auth/delete-account", json={"password": "zle-haslo"}, headers=H)
    assert bad.status_code == 400 and bad.json()["detail"] == "Hasło jest nieprawidłowe."
    assert client.post("/api/auth/delete-account", json={"password": "dlugie-haslo"}).status_code == 403
    ok = client.post("/api/auth/delete-account", json={"password": "dlugie-haslo"}, headers=H)
    assert ok.status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    login = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "dlugie-haslo"}, headers=H)
    assert login.status_code == 401
    # Ten sam adres można zarejestrować ponownie — od zera, bez starych planów.
    assert register(client).status_code == 201
    assert client.get("/api/library").json()["revision"] == 0


def test_update_name_and_email(client):
    register(client)
    r = client.patch("/api/auth/account", json={"name": "  Sandra R. "}, headers=H)
    assert r.status_code == 200 and r.json()["name"] == "Sandra R."
    # zmiana e-maila bez hasła albo ze złym hasłem — odmowa
    assert client.patch("/api/auth/account", json={"email": "nowy@example.com"}, headers=H).status_code == 400
    bad = client.patch("/api/auth/account", json={"email": "nowy@example.com", "password": "zle"}, headers=H)
    assert bad.json()["detail"] == "Aby zmienić e-mail, podaj poprawne hasło."
    ok = client.patch(
        "/api/auth/account", json={"email": " NOWY@example.com ", "password": "dlugie-haslo"}, headers=H
    )
    assert ok.status_code == 200 and ok.json()["email"] == "nowy@example.com"
    assert client.get("/api/auth/me").json()["email"] == "nowy@example.com"
    # logowanie nowym adresem działa, starym nie
    client.post("/api/auth/logout", headers=H)
    old = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "dlugie-haslo"}, headers=H)
    new = client.post("/api/auth/login", json={"email": "nowy@example.com", "password": "dlugie-haslo"}, headers=H)
    assert old.status_code == 401 and new.status_code == 200


def test_update_email_taken_and_validation(client):
    register(client, email="inna@example.com")
    client.post("/api/auth/logout", headers=H)
    register(client)
    taken = client.patch(
        "/api/auth/account", json={"email": "inna@example.com", "password": "dlugie-haslo"}, headers=H
    )
    assert taken.status_code == 409
    assert client.patch("/api/auth/account", json={"email": "zly"}, headers=H).status_code == 422
    assert client.patch("/api/auth/account", json={"name": "   "}, headers=H).status_code == 422
    assert client.patch("/api/auth/account", json={"name": "X"}).status_code == 403


@pytest.fixture
def outbox(client):
    sent = []
    client.app.state.send_reset_link = lambda to, name, link, minutes: sent.append((to, link))
    return sent


def _token(link):
    return link.split("token=", 1)[1]


def test_reset_password_flow(client, outbox):
    register(client)
    client.post("/api/auth/logout", headers=H)
    assert client.get("/api/auth/reset/info").json() == {"email_enabled": False, "local": True}
    r = client.post("/api/auth/reset/request", json={"email": " SANDRA@example.com "}, headers=H)
    assert r.status_code == 204 and len(outbox) == 1
    to, link = outbox[0]
    assert to == "sandra@example.com" and link.startswith("http://127.0.0.1:5175/#/reset?token=")
    short = client.post("/api/auth/reset/confirm", json={"token": _token(link), "new_password": "krotkie"}, headers=H)
    assert short.status_code == 422
    ok = client.post("/api/auth/reset/confirm", json={"token": _token(link), "new_password": "nowe-haslo-9"}, headers=H)
    assert ok.status_code == 204
    again = client.post("/api/auth/reset/confirm", json={"token": _token(link), "new_password": "inne-haslo-9"}, headers=H)
    assert again.status_code == 400 and "wygasł" in again.json()["detail"]
    old = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "dlugie-haslo"}, headers=H)
    new = client.post("/api/auth/login", json={"email": "sandra@example.com", "password": "nowe-haslo-9"}, headers=H)
    assert old.status_code == 401 and new.status_code == 200


def test_reset_does_not_reveal_accounts_and_is_limited(client, outbox):
    r = client.post("/api/auth/reset/request", json={"email": "nikt@example.com"}, headers=H)
    assert r.status_code == 204 and outbox == []  # ta sama odpowiedź, ale nic nie wysłano
    register(client)
    for _ in range(5):
        assert client.post("/api/auth/reset/request", json={"email": "sandra@example.com"}, headers=H).status_code == 204
    assert len(outbox) == 3  # limit 3 próśb na 15 minut
    assert client.post("/api/auth/reset/request", json={"email": "sandra@example.com"}).status_code == 403


def test_new_reset_link_invalidates_old_one_and_logs_out_devices(client, outbox):
    register(client)  # zalogowane urządzenie
    client.post("/api/auth/reset/request", json={"email": "sandra@example.com"}, headers=H)
    client.post("/api/auth/reset/request", json={"email": "sandra@example.com"}, headers=H)
    first, second = _token(outbox[0][1]), _token(outbox[1][1])
    bad = client.post("/api/auth/reset/confirm", json={"token": first, "new_password": "nowe-haslo-9"}, headers=H)
    assert bad.status_code == 400
    assert client.post("/api/auth/reset/confirm", json={"token": second, "new_password": "nowe-haslo-9"}, headers=H).status_code == 204
    assert client.get("/api/auth/me").status_code == 401  # sesja z rejestracji wylogowana


def test_expired_reset_link_is_rejected(client, outbox):
    register(client)
    client.post("/api/auth/reset/request", json={"email": "sandra@example.com"}, headers=H)
    from app import db as dbmod

    conn = dbmod.connect(client.app.state.db_path)
    with conn:
        conn.execute("UPDATE password_resets SET expires_at = '2000-01-01T00:00:00+00:00'")
    conn.close()
    r = client.post("/api/auth/reset/confirm", json={"token": _token(outbox[0][1]), "new_password": "nowe-haslo-9"}, headers=H)
    assert r.status_code == 400


def test_security_headers(client):
    r = client.get("/api/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert "strict-transport-security" not in r.headers  # tylko przy HTTPS


def test_serves_built_frontend(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>PlaylistLab</title>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log(1)", encoding="utf-8")
    with TestClient(create_app(tmp_path / "test.db", static_dir=dist)) as c:
        assert "PlaylistLab" in c.get("/").text
        assert c.get("/assets/app.js").status_code == 200
        assert c.get("/api/health").json() == {"status": "ok"}  # API nadal działa


def test_missing_frontend_build_fails_fast(tmp_path):
    import pytest
    with pytest.raises(RuntimeError, match="pnpm build"):
        create_app(tmp_path / "test.db", static_dir=tmp_path / "nie-ma")


def test_library_keeps_tags_and_templates(client):
    register(client)
    data = sample_library()
    data["tracks"][0]["tags"] = ["house", "wieczór"]
    data["playlists"].append({**data["playlists"][0], "id": "szablon-1", "template": True})
    assert client.put("/api/library", json={**data, "revision": 0}, headers=H).status_code == 200
    got = client.get("/api/library").json()
    assert got["tracks"][0]["tags"] == ["house", "wieczór"]
    assert [p.get("template") for p in got["playlists"]] == [None, True]
    data["tracks"][0]["tags"] = ["x" * 41]
    assert client.put("/api/library", json={**data, "revision": 1}, headers=H).status_code == 422



def test_analysis_limit_per_account(client, monkeypatch):
    from app import analysis
    from app.accounts import LoginLimiter
    from app.routes import analysis as route

    route._version.clear()
    monkeypatch.setattr(analysis, "librosa_version", lambda: "1.0.0")
    monkeypatch.setattr(analysis, "analyze_file", lambda path: {"duration": 1.0, "bpm": 120.0, "energy": 50, "key": "a-moll", "key_confidence": 0.5, "analyzed_seconds": 1.0})
    client.app.state.analysis_limiter = LoginLimiter(attempts=2, window_seconds=3600)
    register(client)
    send = lambda: client.post("/api/analyze", files={"file": ("a.wav", b"RIFF" + b"x" * 100, "audio/wav")}, headers=H)
    assert [send().status_code for _ in range(3)] == [200, 200, 429]


def test_register_limited_per_address(client):
    codes = [register(client, f"osoba{i}@example.com").status_code for i in range(6)]
    assert codes == [201] * 5 + [429]


def test_too_large_requests_rejected_before_reading(client):
    register(client)
    huge = b"x" * (6 * 1024 * 1024 + 10)
    r = client.put("/api/library", content=huge, headers={**H, "Content-Type": "application/json"})
    assert r.status_code == 413 and "limit 6 MB" in r.json()["detail"]
    r = client.post("/api/auth/login", content=b"{}", headers={**H, "Content-Type": "application/json", "Content-Length": "999999999"})
    assert r.status_code == 413
